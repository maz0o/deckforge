// ==========================================
// DECKFORGE KI-SWIPE-STUDIO (TINDER-STYLE V2 DECK BUILDER)
// Parst KI-Antworten (DeckForge-Block + freie Markdown-Listen),
// lädt fehlende Kartenbilder von Scryfall nach, lässt jeden Vorschlag
// links/rechts swipen und erstellt daraus ein sicheres v2-Deck.
// ==========================================

const aiSwipeState = {
  phase: 'paste', // 'paste' | 'loading' | 'swipe' | 'summary'
  sourceDeckId: null,
  rawText: '',
  items: [], // [{ id, kind: 'swap'|'add'|'cut', cutName, addName, reason, cutCard, addCard, cutInDeck, addInCollection, decision: null|'accept'|'reject' }]
  currentIndex: 0,
  history: [], // Stack von Indizes für Undo
  scryfallCache: new Map(), // nameLower -> cardLikeObj
  v2Name: '',
  cutEvenIfAddMissing: false,
  isAnimating: false
};

// ==========================================
// 1) ROBUSTER MULTI-FORMAT KI-PARSER
// ==========================================
function cleanAiCardName(raw) {
  let s = String(raw || '').trim();
  // Markdown-Formatierung, Aufzählungszeichen, Stückzahlen und Preis-Klammern entfernen
  s = s.replace(/^[-*•–—\d.)\s]+/, '');
  s = s.replace(/\*\*|__|`/g, '');
  s = s.replace(/^\d+\s*[x×]\s+/i, '');
  s = s.replace(/^(?:raus|cut|remove|entfernen|rein|add|in|neu|upgrade|ersatz|stattdessen|want)\s*:\s*/i, '');
  // Trailing Preise / Hinweise in Klammern wie "(2,50 €)" oder "(in Sammlung)" entfernen
  s = s.replace(/\s*\((?:[^)]*(?:€|\$|eur|usd|sammlung|collection|upgrade|want|budget|land|cmc|mana)[^)]*)\)\s*$/i, '');
  s = s.replace(/\s*\[[^\]]+\]\s*$/g, '');
  s = s.replace(/^["'„“‚‘]+|["'„“‚‘.,;:]+$/g, '');
  return s.trim();
}

function normalizeCardLookupKey(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/\/\/.*$/, '') // Split/DFC Vorderseite tolerieren
    .replace(/[’'`]/g, "'")
    .replace(/[^a-z0-9'\s,-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function findCardInCollectionByAiName(name, collection) {
  if (!name || !Array.isArray(collection)) return null;
  const target = normalizeCardLookupKey(name);
  if (!target || target.length < 2) return null;

  // 1) Exakter Match (voll oder Vorderseite bei DFC)
  for (const c of collection) {
    const full = (c.name || '').toLowerCase().trim();
    if (full === name.toLowerCase().trim()) return c;
    if (normalizeCardLookupKey(c.name) === target) return c;
  }
  // 2) Teilmatch (z. B. "Liesa, Forgotten" -> "Liesa, Forgotten Archangel")
  let best = null;
  for (const c of collection) {
    const key = normalizeCardLookupKey(c.name);
    if (key.startsWith(target) || target.startsWith(key)) {
      if (!best || key.length < normalizeCardLookupKey(best.name).length) best = c;
    }
  }
  return best;
}

function isPlaceholderAiCard(name) {
  if (!name || name.length < 2) return true;
  const low = name.toLowerCase();
  return /^(?:keine?|none|n\/a|-|—|alte karte|neue karte|karte aus deck|platzhalter|optional)$/i.test(low) ||
    low.includes('alte karte aus deck') ||
    low.includes('neue karte aus sammlung');
}

function parseAISwipeSuggestions(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return [];

  const results = [];
  const seenKeys = new Set();

  const pushItem = (kind, cutRaw, addRaw, reasonRaw) => {
    const cutName = cleanAiCardName(cutRaw);
    const addName = cleanAiCardName(addRaw);
    const reason = String(reasonRaw || '').replace(/\*\*|__/g, '').trim();

    const validCut = cutName && !isPlaceholderAiCard(cutName) ? cutName : '';
    const validAdd = addName && !isPlaceholderAiCard(addName) ? addName : '';

    let finalKind = kind;
    if (validCut && validAdd) finalKind = 'swap';
    else if (validAdd) finalKind = 'add';
    else if (validCut) finalKind = 'cut';
    else return;

    const dedup = `${finalKind}|${normalizeCardLookupKey(validCut)}|${normalizeCardLookupKey(validAdd)}`;
    if (seenKeys.has(dedup)) return;
    seenKeys.add(dedup);

    results.push({
      id: `sw_${results.length + 1}_${Math.random().toString(36).slice(2, 6)}`,
      kind: finalKind,
      cutName: validCut,
      addName: validAdd,
      reason: reason || (finalKind === 'swap'
        ? 'Direkter Tauschvorschlag der KI zur Verbesserung von Synergie & Kurve.'
        : finalKind === 'add'
          ? 'Empfohlene Ergänzung / Upgrade-Vorschlag der KI.'
          : 'Vorschlag zum Kürzen, um das Deck fokussierter zu machen.')
    });
  };

  // A) Bevorzugt: Strukturierter ```deckforge ... ``` Block oder Pipe-Zeilen
  const blockMatch = text.match(/```(?:deckforge|swaps?|txt)?\s*([\s\S]*?)```/i);
  const scanLines = (blockText) => {
    const lines = blockText.split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#') || line.startsWith('//')) continue;

      // Format 1: SWAP | Cut | Add | Reason
      const pipeSwap = line.match(/^(?:[-*•]\s*)?(?:SWAP|TAUSCH|REPLACE)\s*\|\s*([^|]+)\|\s*([^|]+)(?:\|\s*(.*))?$/i);
      if (pipeSwap) {
        pushItem('swap', pipeSwap[1], pipeSwap[2], pipeSwap[3]);
        continue;
      }
      // Format 2: ADD | Card | Reason
      const pipeAdd = line.match(/^(?:[-*•]\s*)?(?:ADD|REIN|IN|UPGRADE|WANT)\s*\|\s*([^|]+)(?:\|\s*(.*))?$/i);
      if (pipeAdd) {
        pushItem('add', '', pipeAdd[1], pipeAdd[2]);
        continue;
      }
      // Format 3: CUT | Card | Reason
      const pipeCut = line.match(/^(?:[-*•]\s*)?(?:CUT|RAUS|OUT|REMOVE)\s*\|\s*([^|]+)(?:\|\s*(.*))?$/i);
      if (pipeCut) {
        pushItem('cut', pipeCut[1], '', pipeCut[2]);
        continue;
      }
    }
  };

  if (blockMatch) scanLines(blockMatch[1]);
  // Auch außerhalb von Codeblocks nach Pipe-Zeilen scannen, falls KI ohne Backticks antwortet
  if (results.length === 0) scanLines(text);

  // B) JSON-Fallback, falls jemand JSON einfügt
  if (results.length === 0 && (text.startsWith('[') || text.includes('"cut"') || text.includes('"add"'))) {
    try {
      const jsonStr = text.match(/\[[\s\S]*\]/)?.[0];
      if (jsonStr) {
        const parsed = JSON.parse(jsonStr);
        if (Array.isArray(parsed)) {
          parsed.forEach(row => {
            if (!row || typeof row !== 'object') return;
            pushItem(row.kind || 'swap', row.cut || row.out || row.raus, row.add || row.in || row.rein, row.reason || row.grund);
          });
        }
      }
    } catch (e) { /* weiter zum freien Parser */ }
  }

  // C) Toleranter Freitext-/Markdown-Fallback (z. B. "- Raus: A → Rein: B — Grund" oder "- **A** → **B**: Grund")
  if (results.length === 0) {
    const lines = text.split(/\r?\n/);
    let sectionMode = null; // 'cut' | 'add' | 'swap' | null

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;

      if (/^#{1,4}\s|^\*\*(?:cuts?|raus|streichen|swaps?|tausch|upgrades?|wants?|rein)/i.test(line)) {
        const low = line.toLowerCase();
        if (low.includes('swap') || low.includes('tausch')) sectionMode = 'swap';
        else if (low.includes('cut') || low.includes('raus') || low.includes('streich') || low.includes('kürz')) sectionMode = 'cut';
        else if (low.includes('upgrade') || low.includes('want') || low.includes('rein') || low.includes('empfehl')) sectionMode = 'add';
        else sectionMode = null;
        continue;
      }

      // Pfeil-Tausch: "Raus: A -> Rein: B (Grund)" oder "- **A** → **B**: Grund"
      const arrowMatch = line.match(/^(?:[-*•]|\d+[.)])\s*(.+?)\s*(?:->|→|=>|statt|für)\s*(.+)$/);
      if (arrowMatch) {
        const left = arrowMatch[1];
        let right = arrowMatch[2];
        let reason = '';
        const splitReason = right.match(/^(.+?)\s*(?:—|–|:|\s-\s)\s*(.+)$/);
        if (splitReason && splitReason[1].length <= 65) {
          right = splitReason[1];
          reason = splitReason[2];
        } else {
          const parenReason = right.match(/^(.+?)\s*\(([^)]{8,})\)\s*$/);
          if (parenReason) {
            right = parenReason[1];
            reason = parenReason[2];
          }
        }
        pushItem('swap', left, right, reason);
        continue;
      }

      // Explizites Präfix: "- Cut: X — Grund" / "- Add: Y — Grund"
      const prefixCut = line.match(/^(?:[-*•]|\d+[.)])\s*(?:\*\*)?(?:CUT|RAUS|OUT|ENTFERNEN)(?:\*\*)?\s*:\s*([^—–:\n]+)(?:[—–:]\s*(.*))?$/i);
      if (prefixCut) {
        pushItem('cut', prefixCut[1], '', prefixCut[2]);
        continue;
      }
      const prefixAdd = line.match(/^(?:[-*•]|\d+[.)])\s*(?:\*\*)?(?:ADD|REIN|IN|UPGRADE|WANT)(?:\*\*)?\s*:\s*([^—–:\n]+)(?:[—–:]\s*(.*))?$/i);
      if (prefixAdd) {
        pushItem('add', '', prefixAdd[1], prefixAdd[2]);
        continue;
      }

      // Sektions-basierter Bullet: "- **Card Name** — Begründung" unter "## Cuts" oder "## Upgrades"
      if (sectionMode === 'cut' || sectionMode === 'add') {
        const bullet = line.match(/^(?:[-*•]|\d+[.)])\s*\*\*([^*]{2,60})\*\*\s*(?:[—–:\-]\s*(.*))?$/);
        if (bullet) {
          if (sectionMode === 'cut') pushItem('cut', bullet[1], '', bullet[2]);
          else pushItem('add', '', bullet[1], bullet[2]);
        }
      }
    }
  }

  return results;
}

// ==========================================
// 2) LIVE-SCRYFALL-ENRICHMENT FÜR FEHLENDE UPGRADE-KARTEN
// ==========================================
async function fetchMissingAiCardsFromScryfall(names) {
  const unique = [...new Set(names.map(n => n.trim()).filter(Boolean))]
    .filter(n => !aiSwipeState.scryfallCache.has(n.toLowerCase()));
  if (unique.length === 0) return;

  // Scryfall erlaubt bis 75 Identifier pro Batch
  const chunks = [];
  for (let i = 0; i < unique.length; i += 70) chunks.push(unique.slice(i, i + 70));

  for (const chunk of chunks) {
    try {
      const resp = await fetch('https://api.scryfall.com/cards/collection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifiers: chunk.map(name => ({ name })) })
      });
      if (!resp.ok) continue;
      const data = await resp.json();
      (data.data || []).forEach(sc => {
        const cardObj = {
          id: sc.id,
          name: sc.name,
          mana_cost: sc.mana_cost || sc.card_faces?.[0]?.mana_cost || '',
          cmc: sc.cmc ?? 0,
          type_line: sc.type_line || '',
          oracle_text: sc.oracle_text || sc.card_faces?.map(f => f.oracle_text || '').join('\n') || '',
          color_identity: sc.color_identity || [],
          price_eur: parseFloat(sc.prices?.eur || sc.prices?.eur_foil || '0') || 0,
          image: sc.image_uris?.normal || sc.card_faces?.[0]?.image_uris?.normal || ''
        };
        aiSwipeState.scryfallCache.set(sc.name.toLowerCase(), cardObj);
        aiSwipeState.scryfallCache.set(normalizeCardLookupKey(sc.name), cardObj);
      });
    } catch (err) {
      console.warn('Scryfall-Lookup im KI-Swipe fehlgeschlagen:', err);
    }
  }
}

function resolveAiCardDisplay(name, collection) {
  if (!name) return { card: null, inCollection: false };
  const owned = findCardInCollectionByAiName(name, collection);
  if (owned) return { card: owned, inCollection: true };

  const cached = aiSwipeState.scryfallCache.get(name.toLowerCase()) ||
    aiSwipeState.scryfallCache.get(normalizeCardLookupKey(name));
  if (cached) return { card: cached, inCollection: false };

  return {
    card: {
      id: null,
      name,
      mana_cost: '',
      cmc: 0,
      type_line: 'Magic-Karte',
      oracle_text: '',
      color_identity: [],
      price_eur: 0,
      image: `https://placehold.co/240x336/101218/d4af64?text=${encodeURIComponent(name)}`
    },
    inCollection: false
  };
}

function buildNextV2DeckName(baseName) {
  const cleanBase = String(baseName || 'Mein Deck').replace(/\s+v\d+$/i, '').trim();
  const existingNames = new Set((state.decks || []).map(d => (d.name || '').toLowerCase()));
  let version = 2;
  while (existingNames.has(`${cleanBase} v${version}`.toLowerCase()) && version < 99) {
    version++;
  }
  return `${cleanBase} v${version}`;
}

// ==========================================
// 3) MODAL-STEUERUNG & SESSION-START
// ==========================================
function openAISwipeModal() {
  const modal = document.getElementById('ai-swipe-modal');
  if (!modal) return;
  const deck = getActiveDeck();
  aiSwipeState.sourceDeckId = deck.id;
  aiSwipeState.phase = 'paste';
  aiSwipeState.items = [];
  aiSwipeState.currentIndex = 0;
  aiSwipeState.history = [];
  aiSwipeState.v2Name = buildNextV2DeckName(deck.name);
  aiSwipeState.isAnimating = false;

  renderAISwipeModal();
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeAISwipeModal() {
  const modal = document.getElementById('ai-swipe-modal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

async function pasteClipboardIntoAISwipe() {
  const ta = document.getElementById('ai-swipe-textarea');
  if (!ta) return;
  try {
    if (navigator.clipboard && navigator.clipboard.readText) {
      const clip = await navigator.clipboard.readText();
      if (clip && clip.trim()) {
        ta.value = clip;
        aiSwipeState.rawText = clip;
        showToast('KI-Antwort aus Zwischenablage eingefügt');
        return;
      }
    }
  } catch (e) { /* iOS benötigt manchmal manuelles Einfügen */ }
  ta.focus();
  showToast('Tippe ins Textfeld und wähle „Einsetzen“');
}

function loadDemoAISwipeExample() {
  const deck = getActiveDeck();
  const cmd = deck.commanderId ? getCardById(deck.commanderId) : null;
  const deckCards = (deck.cards || []).map(e => getCardById(e.id)).filter(Boolean);
  const deckIds = new Set((deck.cards || []).map(e => e.id));
  if (cmd) deckIds.add(cmd.id);

  const reserve = (state.collection || [])
    .filter(c => !deckIds.has(c.id) && (!cmd || isColorSubset(c.color_identity, cmd.color_identity)))
    .filter(c => getPrimaryType(c.type_line) !== 'Länder');

  const cut1 = deckCards.find(c => getPrimaryType(c.type_line) !== 'Länder')?.name || 'Mind Stone';
  const cut2 = deckCards.filter(c => getPrimaryType(c.type_line) !== 'Länder')[1]?.name || 'Commander\'s Sphere';
  const add1 = reserve[0]?.name || 'Sol Ring';
  const add2 = reserve[1]?.name || 'Arcane Signet';

  const sample = [
    'Hier sind meine konkreten Verbesserungsvorschläge für dein Deck:',
    '',
    '```deckforge',
    `SWAP | ${cut1} | ${add1} | Senkt deine Mana-Kurve und passt deutlich besser zum Spielplan deines Commanders.`,
    `SWAP | ${cut2} | ${add2} | Mehr Tempo im Early-Game und stabilerer Kartenfluss ab Zug 3.`,
    'ADD | Swords to Plowshares | Eines der effizientesten 1-Mana-Removals im gesamten Commander-Format.',
    '```'
  ].join('\n');

  const ta = document.getElementById('ai-swipe-textarea');
  if (ta) ta.value = sample;
  aiSwipeState.rawText = sample;
  showToast('Beispiel geladen – tippe auf „Vorschläge swipen“');
}

async function startAISwipeFromInput() {
  const ta = document.getElementById('ai-swipe-textarea');
  const raw = (ta ? ta.value : aiSwipeState.rawText || '').trim();
  aiSwipeState.rawText = raw;

  if (!raw) {
    showToast('Bitte erst die KI-Antwort einfügen');
    return;
  }

  const parsed = parseAISwipeSuggestions(raw);
  if (parsed.length === 0) {
    showToast('Keine Tausch-Vorschläge erkannt – nutze den DeckForge KI-Prompt oder das Format „SWAP | Alt | Neu | Grund“');
    return;
  }

  const deck = state.decks.find(d => d.id === aiSwipeState.sourceDeckId) || getActiveDeck();
  const deckCardIds = new Set((deck.cards || []).map(e => e.id));

  // Unbekannte Namen für Scryfall-Bild-Lookup einsammeln
  const missingNames = [];
  parsed.forEach(item => {
    if (item.cutName && !findCardInCollectionByAiName(item.cutName, state.collection)) missingNames.push(item.cutName);
    if (item.addName && !findCardInCollectionByAiName(item.addName, state.collection)) missingNames.push(item.addName);
  });

  if (missingNames.length > 0 && typeof fetch === 'function') {
    aiSwipeState.phase = 'loading';
    renderAISwipeModal();
    await fetchMissingAiCardsFromScryfall(missingNames);
  }

  // Vorschläge mit Sammlungs- & Deck-Status anreichern
  aiSwipeState.items = parsed.map(item => {
    const cutRes = resolveAiCardDisplay(item.cutName, state.collection);
    const addRes = resolveAiCardDisplay(item.addName, state.collection);
    const cutInDeck = Boolean(cutRes.card?.id && deckCardIds.has(cutRes.card.id));
    return {
      ...item,
      cutCard: cutRes.card,
      addCard: addRes.card,
      cutInDeck,
      addInCollection: addRes.inCollection,
      decision: null
    };
  });

  aiSwipeState.currentIndex = 0;
  aiSwipeState.history = [];
  aiSwipeState.v2Name = buildNextV2DeckName(deck.name);
  aiSwipeState.phase = 'swipe';
  renderAISwipeModal();
}

// ==========================================
// 4) SWIPE-LOGIK & TOUCH/POINTER-GESTEN
// ==========================================
function decideCurrentAISwipe(decision, fromGesture = false) {
  if (aiSwipeState.phase !== 'swipe' || aiSwipeState.isAnimating) return;
  const item = aiSwipeState.items[aiSwipeState.currentIndex];
  if (!item) return;

  const commit = () => {
    item.decision = decision;
    aiSwipeState.history.push(aiSwipeState.currentIndex);
    aiSwipeState.currentIndex += 1;
    aiSwipeState.isAnimating = false;
    if (aiSwipeState.currentIndex >= aiSwipeState.items.length) {
      aiSwipeState.phase = 'summary';
    }
    renderAISwipeModal();
  };

  const cardEl = document.getElementById('ai-swipe-active-card');
  if (cardEl && !fromGesture) {
    aiSwipeState.isAnimating = true;
    const dir = decision === 'accept' ? 1 : -1;
    cardEl.style.transition = 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.22s ease';
    cardEl.style.transform = `translate3d(${dir * 420}px, -18px, 0) rotate(${dir * 16}deg)`;
    cardEl.style.opacity = '0';
    setTimeout(commit, 210);
  } else {
    commit();
  }
}

function undoLastAISwipe() {
  if (aiSwipeState.history.length === 0) return;
  const prevIdx = aiSwipeState.history.pop();
  if (aiSwipeState.items[prevIdx]) {
    aiSwipeState.items[prevIdx].decision = null;
  }
  aiSwipeState.currentIndex = prevIdx;
  aiSwipeState.phase = 'swipe';
  renderAISwipeModal();
}

function toggleAISummaryItem(idx) {
  const item = aiSwipeState.items[idx];
  if (!item) return;
  item.decision = item.decision === 'accept' ? 'reject' : 'accept';
  renderAISwipeModal();
}

function toggleAICutMissingOption() {
  aiSwipeState.cutEvenIfAddMissing = !aiSwipeState.cutEvenIfAddMissing;
  renderAISwipeModal();
}

function updateAIV2Name(val) {
  aiSwipeState.v2Name = val;
}

function jumpToAISwipeSummary() {
  aiSwipeState.phase = 'summary';
  renderAISwipeModal();
}

function attachAISwipeDragHandlers() {
  const card = document.getElementById('ai-swipe-active-card');
  if (!card) return;

  const stampYes = document.getElementById('ai-swipe-stamp-yes');
  const stampNo = document.getElementById('ai-swipe-stamp-no');

  let startX = 0;
  let startY = 0;
  let dx = 0;
  let dy = 0;
  let dragging = false;
  let lockedAxis = null; // 'x' | 'y' | null

  const onDown = (e) => {
    if (aiSwipeState.isAnimating) return;
    if (e.target.closest('button, details, summary, a')) return;
    dragging = true;
    lockedAxis = null;
    startX = e.clientX;
    startY = e.clientY;
    dx = 0;
    dy = 0;
    card.style.transition = 'none';
    if (card.setPointerCapture) {
      try { card.setPointerCapture(e.pointerId); } catch (_) {}
    }
  };

  const onMove = (e) => {
    if (!dragging) return;
    dx = e.clientX - startX;
    dy = e.clientY - startY;

    if (!lockedAxis && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
      lockedAxis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
    }
    if (lockedAxis !== 'x') return;

    const rot = Math.max(-18, Math.min(18, dx * 0.055));
    card.style.transform = `translate3d(${dx}px, ${dy * 0.14}px, 0) rotate(${rot}deg)`;

    const ratio = Math.min(1, Math.max(0, (Math.abs(dx) - 22) / 76));
    if (stampYes) stampYes.style.opacity = dx > 0 ? String(ratio) : '0';
    if (stampNo) stampNo.style.opacity = dx < 0 ? String(ratio) : '0';
  };

  const onUp = () => {
    if (!dragging) return;
    dragging = false;

    if (lockedAxis === 'x' && Math.abs(dx) >= 84) {
      const decision = dx > 0 ? 'accept' : 'reject';
      const dir = dx > 0 ? 1 : -1;
      aiSwipeState.isAnimating = true;
      card.style.transition = 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease';
      card.style.transform = `translate3d(${dir * 460}px, ${dy * 0.2}px, 0) rotate(${dir * 18}deg)`;
      card.style.opacity = '0';
      setTimeout(() => decideCurrentAISwipe(decision, true), 190);
      return;
    }

    // Zurückfedern
    card.style.transition = 'transform 0.26s cubic-bezier(0.2, 0.9, 0.3, 1.15)';
    card.style.transform = 'translate3d(0, 0, 0) rotate(0deg)';
    if (stampYes) stampYes.style.opacity = '0';
    if (stampNo) stampNo.style.opacity = '0';
  };

  card.addEventListener('pointerdown', onDown);
  card.addEventListener('pointermove', onMove);
  card.addEventListener('pointerup', onUp);
  card.addEventListener('pointercancel', onUp);
}

// ==========================================
// 5) V2-DECK SICHER ANLEGEN (ORIGINAL BLEIBT UNBERÜHRT!)
// ==========================================
function createV2DeckFromAISwipes() {
  const sourceDeck = state.decks.find(d => d.id === aiSwipeState.sourceDeckId) || getActiveDeck();
  const accepted = aiSwipeState.items.filter(it => it.decision === 'accept');

  if (accepted.length === 0) {
    showToast('Keine Vorschläge ausgewählt – markiere mindestens 1 Tausch');
    return;
  }

  const finalName = (aiSwipeState.v2Name || '').trim() || buildNextV2DeckName(sourceDeck.name);
  const v2Deck = createEmptyDeck(finalName);
  v2Deck.commanderId = sourceDeck.commanderId;
  v2Deck.cards = (sourceDeck.cards || []).map(e => ({ id: e.id, qty: e.qty || 1, tags: [...(e.tags || [])] }));
  v2Deck.wants = [...(sourceDeck.wants || [])];

  const cmd = v2Deck.commanderId ? getCardById(v2Deck.commanderId) : null;
  let swappedIn = 0;
  let cutCount = 0;
  let addedWants = 0;

  const removeCardById = (cardId) => {
    const idx = v2Deck.cards.findIndex(e => e.id === cardId);
    if (idx === -1) return false;
    if ((v2Deck.cards[idx].qty || 1) > 1) v2Deck.cards[idx].qty -= 1;
    else v2Deck.cards.splice(idx, 1);
    return true;
  };

  const addOwnedCard = (card) => {
    if (!card || !card.id) return false;
    if (v2Deck.commanderId === card.id) return false;
    if (cmd && !isColorSubset(card.color_identity, cmd.color_identity)) return false;

    const existing = v2Deck.cards.find(e => e.id === card.id);
    if (existing) {
      if (isBasicLand(card) || (allowsAnyNumber(card) && existing.qty < (card.quantity || 1))) {
        existing.qty += 1;
        return true;
      }
      return false;
    }
    v2Deck.cards.push({ id: card.id, qty: 1, tags: [] });
    return true;
  };

  accepted.forEach(item => {
    const shouldCut = Boolean(
      item.cutCard?.id &&
      (item.kind === 'cut' || item.addInCollection || aiSwipeState.cutEvenIfAddMissing)
    );

    if (shouldCut && removeCardById(item.cutCard.id)) {
      cutCount++;
    }

    if (item.addName) {
      if (item.addInCollection && item.addCard?.id) {
        if (addOwnedCard(item.addCard)) swappedIn++;
      } else {
        // Noch nicht in der Sammlung -> sauber auf die Merkliste (Wants) des v2-Decks!
        const wantName = item.addCard?.name || item.addName;
        if (!v2Deck.wants.some(w => w.toLowerCase() === wantName.toLowerCase())) {
          v2Deck.wants.unshift(wantName);
          addedWants++;
        }
      }
    }
  });

  state.decks.push(v2Deck);
  state.activeDeckId = v2Deck.id;
  if (typeof deckViewMode !== 'undefined') deckViewMode = 'detail';
  simLibrary = [];
  simHand = [];
  saveState({ touchData: true, touchActiveDeck: true });
  closeAISwipeModal();
  renderAllViews(true);
  switchTab('deck');

  const parts = [];
  if (swappedIn > 0) parts.push(`+${swappedIn} aus Sammlung`);
  if (cutCount > 0) parts.push(`−${cutCount} raus`);
  if (addedWants > 0) parts.push(`${addedWants} auf Merkliste`);
  showToast(`„${v2Deck.name}“ erstellt (${parts.join(' · ') || 'Kopie angelegt'})`);
}

// ==========================================
// 6) UI-RENDERER FÜR ALLE 3 PHASEN
// ==========================================
function renderAISwipeCardPreview(card, role, badgeText, badgeTone) {
  const isOut = role === 'cut';
  const safeImg = escapeAttr(card?.image || `https://placehold.co/240x336/101218/a1a1aa?text=${encodeURIComponent(card?.name || 'MTG')}`);
  const safeName = escapeHtml(card?.name || 'Unbekannte Karte');
  const price = card?.price_eur > 0 ? formatEur(card.price_eur) : '';

  return `
    <div class="rounded-xl bg-obsidian-950/90 border ${isOut ? 'border-red-500/25' : 'border-emerald-500/25'} p-2.5 flex flex-col gap-2 min-w-0">
      <div class="flex items-center justify-between gap-1">
        <span class="text-[9px] font-bold uppercase tracking-wider ${isOut ? 'text-red-300' : 'text-emerald-300'}">${isOut ? 'RAUS (Cut)' : 'REIN (Add)'}</span>
        ${badgeText ? `<span class="px-1.5 py-0.5 rounded text-[9px] font-semibold ${badgeTone}">${escapeHtml(badgeText)}</span>` : ''}
      </div>
      <div class="relative aspect-[5/7] w-full rounded-lg overflow-hidden bg-obsidian-900 ring-1 ring-white/10">
        <img src="${safeImg}" alt="${safeName}" draggable="false"
          onerror="this.src='https://placehold.co/240x336/101218/d4af64?text=${encodeURIComponent(card?.name || 'MTG')}'"
          class="w-full h-full object-cover select-none" />
      </div>
      <div class="space-y-0.5 min-w-0">
        <p class="text-xs font-bold text-zinc-100 leading-tight truncate">${safeName}</p>
        <div class="flex items-center justify-between gap-1">
          <span class="flex items-center gap-0.5 scale-90 origin-left">${renderManaPips(card?.mana_cost || '')}</span>
          ${price ? `<span class="text-[10px] text-zinc-400 tabular-nums">${price}</span>` : ''}
        </div>
      </div>
    </div>
  `;
}

function renderAISwipeModal() {
  const body = document.getElementById('ai-swipe-modal-body');
  const subtitle = document.getElementById('ai-swipe-subtitle');
  if (!body) return;

  const sourceDeck = state.decks.find(d => d.id === aiSwipeState.sourceDeckId) || getActiveDeck();
  const deckCount = getDeckCount(sourceDeck);
  const deckTarget = getDeckTargetSize(sourceDeck);

  // PHASE 1: EINFÜGEN
  if (aiSwipeState.phase === 'paste') {
    if (subtitle) subtitle.textContent = `Basis: ${sourceDeck.name} (${deckCount}/${deckTarget}) · Original bleibt sicher erhalten`;
    body.innerHTML = `
      <div class="space-y-3">
        <div class="df-card-inset rounded-xl p-3 flex items-center justify-between gap-2">
          <div class="min-w-0">
            <p class="text-xs font-semibold text-zinc-200">1. Prompt in ChatGPT / Claude / Gemini schicken</p>
            <p class="text-[11px] text-zinc-400">Der Prompt enthält jetzt automatisch das Swipe-Format.</p>
          </div>
          <button onclick="copyAIPrompt()" class="shrink-0 px-2.5 py-1.5 rounded-lg bg-obsidian-850 border border-white/15 text-[11px] font-semibold text-zinc-100 active:scale-95">
            Prompt kopieren
          </button>
        </div>

        <div class="space-y-1.5">
          <div class="flex items-center justify-between">
            <label class="text-[11px] font-semibold text-zinc-300">2. Komplette KI-Antwort hier einfügen</label>
            <button onclick="pasteClipboardIntoAISwipe()" class="text-[11px] font-semibold text-gold-300 hover:underline active:scale-95">
              Einfügen
            </button>
          </div>
          <textarea
            id="ai-swipe-textarea"
            rows="7"
            oninput="aiSwipeState.rawText = this.value"
            placeholder="Füge hier einfach die ganze Antwort der KI ein – DeckForge erkennt den deckforge-Block und auch normale Raus → Rein Listen automatisch..."
            class="w-full p-3 rounded-xl bg-obsidian-950 border border-white/12 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-gold-400/60 resize-none leading-relaxed"
          >${escapeHtml(aiSwipeState.rawText || '')}</textarea>
        </div>

        <div class="flex items-center justify-between gap-2">
          <button onclick="loadDemoAISwipeExample()" class="text-[11px] text-zinc-400 hover:text-zinc-200 underline underline-offset-2">
            Beispiel laden
          </button>
          <button onclick="startAISwipeFromInput()" class="px-4 py-2.5 rounded-xl bg-zinc-100 hover:bg-white text-obsidian-950 text-xs font-bold active:scale-95 transition">
            Vorschläge swipen →
          </button>
        </div>
      </div>
    `;
    return;
  }

  // PHASE 1.5: SCRYFALL-BILDER LADEN
  if (aiSwipeState.phase === 'loading') {
    if (subtitle) subtitle.textContent = 'Lade Kartenbilder & Preise von Scryfall...';
    body.innerHTML = `
      <div class="py-12 text-center space-y-3">
        <div class="w-8 h-8 rounded-full border-2 border-gold-400/30 border-t-gold-400 animate-spin mx-auto"></div>
        <p class="text-xs text-zinc-300 font-medium">Gleiche Vorschläge mit Sammlung & Scryfall ab…</p>
      </div>
    `;
    return;
  }

  // PHASE 2: TINDER-SWIPE-DECK
  if (aiSwipeState.phase === 'swipe') {
    const total = aiSwipeState.items.length;
    const idx = aiSwipeState.currentIndex;
    const item = aiSwipeState.items[idx];
    const nextItem = aiSwipeState.items[idx + 1];
    const acceptedCount = aiSwipeState.items.filter(x => x.decision === 'accept').length;
    const rejectedCount = aiSwipeState.items.filter(x => x.decision === 'reject').length;
    const pct = Math.round((idx / Math.max(1, total)) * 100);

    if (subtitle) subtitle.textContent = `Links = Überspringen · Rechts = In v2 übernehmen`;

    const buildCardBody = (it) => {
      if (it.kind === 'swap') {
        const cutBadge = it.cutInDeck ? 'Im Deck' : 'Nicht im Deck';
        const cutTone = it.cutInDeck ? 'bg-white/[0.06] text-zinc-300' : 'bg-amber-500/15 text-amber-300';
        const addBadge = it.addInCollection ? 'In Sammlung' : 'Merkliste';
        const addTone = it.addInCollection ? 'bg-emerald-500/15 text-emerald-300' : 'bg-gold-400/15 text-gold-300';
        return `
          <div class="grid grid-cols-2 gap-2.5 items-stretch">
            ${renderAISwipeCardPreview(it.cutCard, 'cut', cutBadge, cutTone)}
            ${renderAISwipeCardPreview(it.addCard, 'add', addBadge, addTone)}
          </div>
        `;
      }
      if (it.kind === 'add') {
        const addBadge = it.addInCollection ? 'In Sammlung' : 'Neu → Merkliste';
        const addTone = it.addInCollection ? 'bg-emerald-500/15 text-emerald-300' : 'bg-gold-400/15 text-gold-300';
        return `
          <div class="max-w-[210px] mx-auto">
            ${renderAISwipeCardPreview(it.addCard, 'add', addBadge, addTone)}
          </div>
        `;
      }
      const cutBadge = it.cutInDeck ? 'Im Deck' : 'Nicht im Deck';
      const cutTone = it.cutInDeck ? 'bg-white/[0.06] text-zinc-300' : 'bg-amber-500/15 text-amber-300';
      return `
        <div class="max-w-[210px] mx-auto">
          ${renderAISwipeCardPreview(it.cutCard, 'cut', cutBadge, cutTone)}
        </div>
      `;
    };

    const inspectCard = item.addCard || item.cutCard;
    const oracleText = inspectCard?.oracle_text || '';

    body.innerHTML = `
      <div class="space-y-3.5 select-none">
        <!-- Fortschritt & Zähler -->
        <div class="space-y-1.5">
          <div class="flex items-center justify-between text-[11px]">
            <span class="font-semibold text-zinc-300 tabular-nums">Vorschlag ${idx + 1} / ${total}</span>
            <div class="flex items-center gap-2.5 tabular-nums">
              <span class="text-emerald-400 font-semibold">✓ ${acceptedCount}</span>
              <span class="text-zinc-500">✕ ${rejectedCount}</span>
              ${acceptedCount > 0 ? `<button onclick="jumpToAISwipeSummary()" class="text-gold-300 font-semibold hover:underline">Fertig →</button>` : ''}
            </div>
          </div>
          <div class="w-full h-1 rounded-full bg-white/[0.07] overflow-hidden">
            <div class="h-full bg-gold-400 transition-all duration-300" style="width:${pct}%"></div>
          </div>
        </div>

        <!-- Gestapelter Swipe-Stack -->
        <div class="relative pt-1 pb-2 overflow-hidden">
          ${nextItem ? `
            <div class="absolute inset-x-3 top-3 bottom-1 rounded-2xl bg-obsidian-950/70 border border-white/[0.06] scale-[0.96] opacity-55 pointer-events-none"></div>
          ` : ''}

          <div id="ai-swipe-active-card" class="df-swipe-card relative z-10 rounded-2xl bg-obsidian-900 border border-white/12 p-3.5 space-y-3 shadow-2xl">
            <!-- Dynamische Swipe-Stempel -->
            <div id="ai-swipe-stamp-yes" style="opacity:0" class="pointer-events-none absolute top-4 left-4 z-20 px-3 py-1 rounded-lg border-2 border-emerald-400 bg-emerald-950/85 text-emerald-300 text-xs font-extrabold tracking-widest uppercase -rotate-12">
              ÜBERNEHMEN
            </div>
            <div id="ai-swipe-stamp-no" style="opacity:0" class="pointer-events-none absolute top-4 right-4 z-20 px-3 py-1 rounded-lg border-2 border-red-400 bg-red-950/85 text-red-300 text-xs font-extrabold tracking-widest uppercase rotate-12">
              ÜBERSPRINGEN
            </div>

            ${buildCardBody(item)}

            <!-- Begründung der KI -->
            <div class="df-card-inset rounded-xl p-2.5 space-y-1">
              <p class="text-[10px] font-semibold uppercase tracking-wider text-gold-300/90">KI-Begründung</p>
              <p class="text-xs text-zinc-200 leading-relaxed">${escapeHtml(item.reason)}</p>
            </div>

            ${oracleText ? `
              <details class="rounded-xl bg-obsidian-950/75 border border-white/[0.06] px-2.5 py-2 group/aitxt">
                <summary class="cursor-pointer list-none flex items-center justify-between text-[11px] font-medium text-zinc-400 hover:text-zinc-200">
                  <span>Kartentext: ${escapeHtml(inspectCard.name)}</span>
                  <span class="text-[10px] group-open/aitxt:rotate-180 transition-transform">▾</span>
                </summary>
                <p class="text-[11px] text-zinc-300 leading-relaxed whitespace-pre-line pt-2 mt-1.5 border-t border-white/[0.06]">${escapeHtml(oracleText)}</p>
              </details>
            ` : ''}
          </div>
        </div>

        <!-- Taktische Swipe-Buttons -->
        <div class="flex items-center justify-center gap-5 pt-0.5">
          <button onclick="decideCurrentAISwipe('reject')" aria-label="Überspringen" class="w-14 h-14 rounded-full bg-obsidian-950 border border-red-500/35 hover:border-red-400 text-red-300 flex items-center justify-center shadow-lg active:scale-90 transition">
            <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
          </button>
          <button onclick="undoLastAISwipe()" ${aiSwipeState.history.length === 0 ? 'disabled' : ''} aria-label="Zurück" class="w-11 h-11 rounded-full bg-obsidian-950 border border-white/12 text-zinc-300 disabled:opacity-30 flex items-center justify-center active:scale-90 transition">
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7v6h6"/><path d="M21 17a9 9 0 00-9-9 9 9 0 00-6 2.3L3 13"/></svg>
          </button>
          <button onclick="decideCurrentAISwipe('accept')" aria-label="Übernehmen" class="w-14 h-14 rounded-full bg-emerald-500/15 border border-emerald-400/50 hover:bg-emerald-500/25 text-emerald-300 flex items-center justify-center shadow-lg active:scale-90 transition">
            <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
          </button>
        </div>
      </div>
    `;

    attachAISwipeDragHandlers();
    return;
  }

  // PHASE 3: ZUSAMMENFASSUNG & V2-DECK ANLEGEN
  const accepted = aiSwipeState.items.filter(it => it.decision === 'accept');
  const hasMissingUpgrades = accepted.some(it => it.kind === 'swap' && !it.addInCollection && it.cutInDeck);
  if (subtitle) subtitle.textContent = `${accepted.length} von ${aiSwipeState.items.length} Vorschlägen ausgewählt`;

  const rowsHtml = aiSwipeState.items.map((it, idx) => {
    const isAcc = it.decision === 'accept';
    const label = it.kind === 'swap'
      ? `<span class="text-red-300/90 line-through">${escapeHtml(it.cutCard?.name || it.cutName)}</span> <span class="text-zinc-500">→</span> <span class="text-emerald-300 font-semibold">${escapeHtml(it.addCard?.name || it.addName)}</span>`
      : it.kind === 'add'
        ? `<span class="text-emerald-300 font-semibold">+ ${escapeHtml(it.addCard?.name || it.addName)}</span>`
        : `<span class="text-red-300 font-semibold">− ${escapeHtml(it.cutCard?.name || it.cutName)}</span>`;
    const meta = it.addName
      ? (it.addInCollection ? 'Direkt aus Sammlung' : 'Kommt auf Merkliste (Wants)')
      : 'Wird aus v2 entfernt';

    return `
      <button onclick="toggleAISummaryItem(${idx})" class="df-list-row w-full px-3 py-2.5 flex items-center justify-between gap-2.5 text-left transition ${isAcc ? '' : 'opacity-45'}">
        <div class="min-w-0 space-y-0.5">
          <p class="text-xs leading-snug truncate">${label}</p>
          <p class="text-[10px] text-zinc-500">${escapeHtml(meta)}</p>
        </div>
        <span class="shrink-0 w-6 h-6 rounded-full border flex items-center justify-center text-[11px] font-bold ${
          isAcc ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300' : 'bg-obsidian-950 border-white/12 text-zinc-500'
        }">${isAcc ? '✓' : '✕'}</span>
      </button>
    `;
  }).join('');

  body.innerHTML = `
    <div class="space-y-3.5">
      <div class="space-y-1.5">
        <label class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Name für dein neues Deck</label>
        <input
          type="text"
          value="${escapeAttr(aiSwipeState.v2Name)}"
          oninput="updateAIV2Name(this.value)"
          class="w-full px-3 py-2.5 rounded-xl bg-obsidian-950 border border-white/12 text-xs font-semibold text-zinc-100 focus:outline-none focus:border-gold-400/60"
        />
        <p class="text-[10px] text-zinc-500">Dein bisheriges Deck „${escapeHtml(sourceDeck.name)}“ bleibt unverändert erhalten.</p>
      </div>

      ${hasMissingUpgrades ? `
        <label class="df-card-inset rounded-xl p-2.5 flex items-start gap-2.5 cursor-pointer select-none">
          <input type="checkbox" ${aiSwipeState.cutEvenIfAddMissing ? 'checked' : ''} onchange="toggleAICutMissingOption()" class="mt-0.5 rounded accent-gold-400" />
          <span class="text-[11px] text-zinc-300 leading-snug">
            Bei noch fehlenden Upgrade-Karten die alte Karte trotzdem schon aus v2 entfernen <span class="text-zinc-500">(Standard: alte Karte bleibt als Platzhalter im Deck, Upgrade landet auf der Merkliste)</span>
          </span>
        </label>
      ` : ''}

      <div class="space-y-1.5">
        <div class="flex items-center justify-between px-0.5">
          <span class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Ausgewählte Änderungen (antippen zum Umschalten)</span>
          <span class="text-[10px] text-zinc-400 tabular-nums">${accepted.length} aktiv</span>
        </div>
        <div class="df-list-group max-h-56 overflow-y-auto">${rowsHtml}</div>
      </div>

      <div class="flex gap-2 pt-1">
        <button onclick="undoLastAISwipe()" class="px-3.5 py-2.5 rounded-xl bg-obsidian-850 border border-white/12 text-xs font-semibold text-zinc-200 active:scale-95">
          ← Zurück
        </button>
        <button onclick="createV2DeckFromAISwipes()" ${accepted.length === 0 ? 'disabled' : ''} class="flex-1 py-2.5 rounded-xl bg-zinc-100 hover:bg-white disabled:opacity-40 text-obsidian-950 text-xs font-bold active:scale-[0.99] transition">
          Neues Deck „${escapeHtml(aiSwipeState.v2Name || 'v2')}“ anlegen →
        </button>
      </div>
    </div>
  `;
}

// Tastatur-Support am Desktop (← Überspringen, → Übernehmen, Z Zurück)
window.addEventListener('keydown', (e) => {
  const modal = document.getElementById('ai-swipe-modal');
  if (!modal || modal.classList.contains('hidden') || aiSwipeState.phase !== 'swipe') return;
  if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;

  if (e.key === 'ArrowRight') {
    e.preventDefault();
    decideCurrentAISwipe('accept');
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault();
    decideCurrentAISwipe('reject');
  } else if (e.key.toLowerCase() === 'z' || e.key === 'Backspace') {
    e.preventDefault();
    undoLastAISwipe();
  }
});
