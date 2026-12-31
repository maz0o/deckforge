// ==========================================
// MANABOX / MANASCANNER CSV-PARSER & SMART SYNC
// ==========================================
function parseCSV(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0);
  if (lines.length < 2) return [];

  const splitLine = (line) => {
    const result = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
        else { inQuotes = !inQuotes; }
      } else if (ch === ',' && !inQuotes) {
        result.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    result.push(cur.trim());
    return result;
  };

  const headers = splitLine(lines[0]).map(h => h.toLowerCase());
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const vals = splitLine(lines[i]);
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = vals[idx] || ''; });
    rows.push(obj);
  }
  return rows;
}

// Reine Merge-Funktion für CSV-Imports (duplikatfrei & 100% Deck-schützend)
function mergeImportedCsvCollection(existingCollection, incomingCards, decks, mode = 'sync') {
  const current = (existingCollection || []).map(c => structuredClone(c));
  const byId = new Map(current.map(c => [c.id, c]));
  const byName = new Map(current.map(c => [c.name.trim().toLowerCase(), c]));

  // Welche Karten-IDs sind aktuell in irgendeinem Deck verbaut?
  const usedInDecks = new Set();
  (decks || []).forEach(d => {
    if (d?.commanderId) usedInDecks.add(d.commanderId);
    (d?.cards || []).forEach(e => { if (e?.id) usedInDecks.add(e.id); });
  });

  // Eingehende CSV-Karten intern erst nach ID/Name zusammenfassen (falls CSV mehrere Printings derselben Karte hat)
  const dedupIncoming = [];
  const incByKey = new Map();
  incomingCards.forEach(card => {
    const key = card.id || card.name.trim().toLowerCase();
    const nameKey = card.name.trim().toLowerCase();
    const existingInc = incByKey.get(key) || incByKey.get(nameKey);
    if (existingInc) {
      existingInc.quantity += card.quantity;
    } else {
      const clone = structuredClone(card);
      dedupIncoming.push(clone);
      incByKey.set(key, clone);
      incByKey.set(nameKey, clone);
    }
  });

  const idRemap = new Map();
  let added = 0;
  let updated = 0;

  if (mode === 'add') {
    // MODUS: Nur neue Scans dazumischen (Stückzahlen addieren, Bestand & Decks bleiben unberührt)
    dedupIncoming.forEach(inc => {
      const match = byId.get(inc.id) || byName.get(inc.name.trim().toLowerCase());
      if (match) {
        match.quantity = (match.quantity || 1) + (inc.quantity || 1);
        if (inc.price_eur > 0) match.price_eur = inc.price_eur;
        if (!match.oracle_text && inc.oracle_text) match.oracle_text = inc.oracle_text;
        if (match.power === null && inc.power !== null) { match.power = inc.power; match.toughness = inc.toughness; }
        if (match.loyalty === null && inc.loyalty !== null) match.loyalty = inc.loyalty;
        updated += 1;
      } else {
        current.push(inc);
        byId.set(inc.id, inc);
        byName.set(inc.name.trim().toLowerCase(), inc);
        added += 1;
      }
    });

    return { collection: current, decks, stats: { added, updated, preserved: 0, total: current.length } };
  }

  // MODUS: 'sync' (Gesamt-Export aus ManaBox/ManaScanner abgleichen – KEIN Duplizieren!)
  const nextCollection = [];
  const nextIds = new Set();

  dedupIncoming.forEach(inc => {
    const prevById = byId.get(inc.id);
    const prevByName = byName.get(inc.name.trim().toLowerCase());
    const prev = prevById || prevByName;

    if (prev) {
      // Bestehende Karte behalten (inkl. bisheriger ID, damit alle Deck-Links stabil bleiben!)
      const mergedCard = {
        ...prev,
        ...inc,
        id: prev.id, // stabile ID beibehalten
        quantity: inc.quantity, // exakte Stückzahl aus Gesamt-Export, KEIN Verdoppeln!
        oracle_text: inc.oracle_text || prev.oracle_text,
        image: (inc.image && !inc.image.includes('placehold.co')) ? inc.image : (prev.image || inc.image),
        price_eur: inc.price_eur > 0 ? inc.price_eur : prev.price_eur,
        power: inc.power !== null && inc.power !== undefined ? inc.power : prev.power,
        toughness: inc.toughness !== null && inc.toughness !== undefined ? inc.toughness : prev.toughness,
        loyalty: inc.loyalty !== null && inc.loyalty !== undefined ? inc.loyalty : prev.loyalty
      };
      if (inc.id !== prev.id) idRemap.set(inc.id, prev.id);
      nextCollection.push(mergedCard);
      nextIds.add(mergedCard.id);
      updated += 1;
    } else {
      nextCollection.push(inc);
      nextIds.add(inc.id);
      added += 1;
    }
  });

  // Alle Karten schützen, die in irgendeinem Deck verbaut sind (inkl. virtuelle Standardländer!)
  let preserved = 0;
  current.forEach(oldCard => {
    if (nextIds.has(oldCard.id)) return;
    if (usedInDecks.has(oldCard.id) || oldCard.is_virtual_basic) {
      nextCollection.push(oldCard);
      nextIds.add(oldCard.id);
      preserved += 1;
    }
  });

  return {
    collection: nextCollection,
    decks,
    stats: { added, updated, preserved, total: nextCollection.length }
  };
}

async function handleCSVUpload(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  const progressWrap = document.getElementById('import-progress');
  const statusText = document.getElementById('import-status-text');
  const statusCount = document.getElementById('import-status-count');
  const progressBar = document.getElementById('import-progress-bar');

  progressWrap.classList.remove('hidden');
  statusText.textContent = 'Lese CSV-Datei...';
  progressBar.style.width = '10%';
  statusCount.textContent = '10%';

  try {
    const text = await file.text();
    const rows = parseCSV(text);
    if (rows.length === 0) {
      showToast('CSV scheint leer zu sein', '⚠️');
      progressWrap.classList.add('hidden');
      return;
    }

    const mappedRows = rows.map((r, idx) => ({
      id: r['scryfall id'] || `csv-${idx}-${Date.now()}`,
      scryfallId: r['scryfall id'] || '',
      name: r['name'] || 'Unbekannte Karte',
      setCode: (r['set code'] || '').toLowerCase(),
      collectorNumber: r['collector number'] || '',
      quantity: parseInt(r['quantity'] || '1', 10) || 1
    }));

    // Lokaler Cache aus bestehender Sammlung, damit Re-Imports blitzschnell laufen
    const localCacheById = new Map(state.collection.map(c => [c.id, c]));
    const localCacheByName = new Map(state.collection.map(c => [c.name.trim().toLowerCase(), c]));

    const rowsNeedingFetch = mappedRows.filter(row => {
      const cached = (row.scryfallId && localCacheById.get(row.scryfallId)) || localCacheByName.get(row.name.trim().toLowerCase());
      // Nachladen, wenn noch nicht vorhanden oder noch ohne Oracle-Text / echte Bilder
      return !cached || !cached.oracle_text || (cached.image && cached.image.includes('placehold.co'));
    });

    const chunks = [];
    for (let i = 0; i < rowsNeedingFetch.length; i += 75) {
      chunks.push(rowsNeedingFetch.slice(i, i + 75));
    }

    const fetchedMap = new Map();

    for (let cIdx = 0; cIdx < chunks.length; cIdx++) {
      const chunk = chunks[cIdx];
      const identifiers = chunk.map(row => {
        if (row.scryfallId) return { id: row.scryfallId };
        if (row.setCode && row.collectorNumber) return { set: row.setCode, collector_number: row.collectorNumber };
        return { name: row.name };
      });

      statusText.textContent = `Lade neue Scryfall-Daten (${cIdx + 1}/${chunks.length})...`;
      const pct = Math.round(15 + ((cIdx + 1) / Math.max(1, chunks.length)) * 80);
      progressBar.style.width = `${pct}%`;
      statusCount.textContent = `${pct}%`;

      try {
        const resp = await fetch('https://api.scryfall.com/cards/collection', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ identifiers })
        });
        if (resp.ok) {
          const data = await resp.json();
          (data.data || []).forEach(card => {
            fetchedMap.set(card.id, card);
            fetchedMap.set(card.name.toLowerCase(), card);
          });
        }
      } catch (netErr) {
        console.warn('Scryfall Batch fehlgeschlagen, nutze Fallback', netErr);
      }

      if (cIdx < chunks.length - 1) {
        await new Promise(res => setTimeout(res, 120));
      }
    }

    const incomingCards = [];
    mappedRows.forEach(row => {
      const sc = fetchedMap.get(row.scryfallId) || fetchedMap.get(row.name.toLowerCase());
      const cached = (row.scryfallId && localCacheById.get(row.scryfallId)) || localCacheByName.get(row.name.trim().toLowerCase());

      if (sc) {
        const typeLine = sc.type_line || '';
        const layout = (sc.layout || '').toLowerCase();
        // Tokens, Emblems & Art-Series-Karten nicht als spielbare Deck-Karten importieren
        if (
          layout === 'token' ||
          layout === 'double_faced_token' ||
          layout === 'emblem' ||
          layout === 'art_series' ||
          /^token\b/i.test(typeLine) ||
          /^emblem\b/i.test(typeLine)
        ) {
          return;
        }

        const oracleText = sc.oracle_text || sc.card_faces?.map(f => f.oracle_text || '').join('\n') || '';
        const image = sc.image_uris?.normal || sc.card_faces?.[0]?.image_uris?.normal ||
          `https://placehold.co/240x336/18181b/e4e4e7?text=${encodeURIComponent(row.name)}`;
        const priceEur = parseFloat(sc.prices?.eur || sc.prices?.eur_foil || '0') || 0;
        const isCommander = (typeLine.includes('Legendary') && typeLine.includes('Creature')) ||
          oracleText.toLowerCase().includes('can be your commander');

        incomingCards.push({
          id: sc.id,
          name: sc.name || row.name,
          mana_cost: sc.mana_cost || sc.card_faces?.[0]?.mana_cost || '',
          cmc: sc.cmc ?? 0,
          type_line: typeLine,
          oracle_text: oracleText,
          color_identity: sc.color_identity || [],
          power: sc.power ?? sc.card_faces?.[0]?.power ?? null,
          toughness: sc.toughness ?? sc.card_faces?.[0]?.toughness ?? null,
          loyalty: sc.loyalty ?? sc.card_faces?.[0]?.loyalty ?? null,
          rarity: sc.rarity || null,
          price_eur: priceEur,
          quantity: row.quantity,
          is_commander: isCommander,
          image
        });
        return;
      }

      if (cached) {
        incomingCards.push({ ...cached, quantity: row.quantity });
        return;
      }

      incomingCards.push({
        id: row.id,
        name: row.name,
        mana_cost: '',
        cmc: 0,
        type_line: '',
        oracle_text: '',
        color_identity: [],
        power: null,
        toughness: null,
        loyalty: null,
        rarity: null,
        price_eur: 0,
        quantity: row.quantity,
        is_commander: false,
        image: `https://placehold.co/240x336/18181b/e4e4e7?text=${encodeURIComponent(row.name)}`
      });
    });

    // Demo-Daten vor dem ersten echten CSV-Import komplett entfernen!
    if (typeof purgeDemoDataFromState === 'function') {
      purgeDemoDataFromState();
    }

    const mode = state.csvImportMode === 'add' ? 'add' : 'sync';
    const merged = mergeImportedCsvCollection(state.collection, incomingCards, state.decks, mode);
    state.collection = merged.collection;
    saveState({ touchData: true, touchActiveDeck: false });
    renderAllViews();

    progressBar.style.width = '100%';
    statusCount.textContent = '100%';
    const modeLabel = mode === 'add' ? 'hinzugefügt' : 'abgeglichen';
    statusText.textContent = `+${merged.stats.added} neu · ${merged.stats.updated} aktualisiert (${merged.stats.total} gesamt)`;
    showToast(`Sammlung ${modeLabel}: +${merged.stats.added} neu, ${merged.stats.updated} abgeglichen (Decks geschützt!)`, '✅');
    setTimeout(() => switchTab('collection'), 700);
  } catch (err) {
    showToast('Fehler beim Lesen der CSV', '⚠️');
    progressWrap.classList.add('hidden');
  } finally {
    event.target.value = '';
  }
}

// ==========================================
// MANABOX DECK-IMPORT (CSV & TEXT-DECKLISTE)
// ==========================================
function parsePlainDecklistText(text) {
  const lines = String(text || '').split(/\r?\n/);
  const entries = [];
  let section = 'main'; // 'commander' | 'main' | 'sideboard'
  let sawCommanderCard = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      // Nach einer Leerzeile hinter dem Commander-Block beginnt in ManaBox-TXT-Exports das Mainboard
      if (section === 'commander' && sawCommanderCard) section = 'main';
      continue;
    }

    // Section-Header erkennen (auch "// COMMANDER", "# COMMANDER", "[Commander]", "Sideboard:")
    const headerCandidate = line.replace(/^(?:\/\/+|#+)\s*/, '').replace(/^\[|\]$/g, '').replace(/:$/, '').trim().toLowerCase();
    const isCommentLine = line.startsWith('//') || line.startsWith('#');
    if (/^commander(?:s)?$/.test(headerCandidate)) {
      section = 'commander';
      sawCommanderCard = false;
      continue;
    }
    if (/^(?:sideboard|maybeboard|considering|tokens?|acquireboard)$/.test(headerCandidate)) {
      section = 'sideboard';
      continue;
    }
    if (/^(?:mainboard|deck|main|creatures?|instants?|sorceries|artifacts?|enchantments?|planeswalkers?|lands?|battles?|other)$/.test(headerCandidate)) {
      section = 'main';
      continue;
    }
    if (isCommentLine) continue;
    if (section === 'sideboard') continue;

    const isCmdMarker = /\*cmdr\*/i.test(line) || section === 'commander';
    let cleaned = line.replace(/\*cmdr\*/ig, '').trim();

    // Format: "1 Card Name (SET) 123 *F*" oder "1x Card Name"
    const qtyMatch = cleaned.match(/^(\d+)\s*x?\s+(.+)$/i);
    if (!qtyMatch) continue;
    const quantity = Math.max(1, parseInt(qtyMatch[1], 10) || 1);
    let rest = qtyMatch[2].trim();

    // Optionales Set/Collector/Foil am Ende entfernen: "(MID) 232 *F*" oder "(PLST) MH1-123"
    let setCode = '';
    let collectorNumber = '';
    const setMatch = rest.match(/^(.*?)\s+\(([A-Za-z0-9]{2,6})\)\s*([A-Za-z0-9★\-]+)?(?:\s+\*[A-Z]+\*)?$/);
    if (setMatch) {
      rest = setMatch[1].trim();
      setCode = setMatch[2].toLowerCase();
      collectorNumber = (setMatch[3] || '').trim();
    } else {
      rest = rest.replace(/\s+\*[A-Z]+\*$/g, '').trim();
    }

    if (!rest) continue;
    if (section === 'commander') sawCommanderCard = true;
    entries.push({
      name: rest,
      scryfallId: '',
      setCode,
      collectorNumber,
      quantity,
      isCommanderSlot: isCmdMarker
    });
  }
  return entries;
}

function parseDeckFileAuto(text) {
  const firstNonEmpty = String(text || '').split(/\r?\n/).map(l => l.trim()).find(Boolean) || '';
  const looksLikeCsv = firstNonEmpty.includes(',') && /(?:^|,)\s*"?name"?\s*(?:,|$)/i.test(firstNonEmpty);
  if (looksLikeCsv) {
    const csvEntries = parseDeckCsvEntries(text);
    if (csvEntries.length > 0) return csvEntries;
  }
  return parsePlainDecklistText(text);
}

function parseDeckCsvEntries(csvText) {
  const rows = parseCSV(csvText);
  const entries = [];
  for (const r of rows) {
    const name = (r['name'] || '').trim();
    if (!name) continue;
    const zoneRaw = String(r['section'] || r['zone'] || r['category'] || r['binder type'] || r['binder name'] || '').toLowerCase();
    if (zoneRaw.includes('sideboard') || zoneRaw.includes('maybeboard') || zoneRaw.includes('considering')) {
      continue;
    }
    entries.push({
      name,
      scryfallId: (r['scryfall id'] || '').trim(),
      setCode: (r['set code'] || '').trim().toLowerCase(),
      collectorNumber: (r['collector number'] || '').trim(),
      quantity: Math.max(1, parseInt(r['quantity'] || '1', 10) || 1),
      isCommanderSlot: zoneRaw.includes('commander') || zoneRaw.includes('cmdr')
    });
  }
  return entries;
}

// Reine Matching- & Deck-Erstellungsfunktion (keine Duplikate in state.collection!)
async function buildAndImportDeckFromEntries(entries, deckNameInput = '', onProgress = null) {
  if (!Array.isArray(entries) || entries.length === 0) {
    throw new Error('Keine gültigen Kartenzeilen gefunden');
  }

  if (typeof purgeDemoDataFromState === 'function') {
    purgeDemoDataFromState();
  }

  const byId = new Map(state.collection.map(c => [c.id, c]));
  const byName = new Map();
  state.collection.forEach(c => {
    const full = c.name.trim().toLowerCase();
    byName.set(full, c);
    if (full.includes(' // ')) {
      const front = full.split(' // ')[0].trim();
      if (!byName.has(front)) byName.set(front, c);
    }
  });

  // Nur Karten nachladen, die noch NICHT in deiner Sammlung existieren!
  const missingEntries = entries.filter(e => {
    const found = (e.scryfallId && byId.get(e.scryfallId)) || byName.get(e.name.trim().toLowerCase());
    return !found;
  });

  const fetchedMap = new Map();
  const uniqueMissing = [];
  const seenMissing = new Set();
  missingEntries.forEach(e => {
    const key = e.scryfallId || e.name.trim().toLowerCase();
    if (seenMissing.has(key)) return;
    seenMissing.add(key);
    uniqueMissing.push(e);
  });

  const chunks = [];
  for (let i = 0; i < uniqueMissing.length; i += 75) chunks.push(uniqueMissing.slice(i, i + 75));

  for (let i = 0; i < chunks.length; i++) {
    if (onProgress) onProgress(Math.round(15 + ((i + 1) / Math.max(1, chunks.length)) * 75), `Lade fehlende Karten (${i + 1}/${chunks.length})...`);
    const identifiers = chunks[i].map(e => {
      if (e.scryfallId) return { id: e.scryfallId };
      if (e.setCode && e.collectorNumber) return { set: e.setCode, collector_number: e.collectorNumber };
      return { name: e.name };
    });
    try {
      const resp = await fetch('https://api.scryfall.com/cards/collection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifiers })
      });
      if (resp.ok) {
        const data = await resp.json();
        (data.data || []).forEach(sc => {
          fetchedMap.set(sc.id, sc);
          fetchedMap.set(sc.name.toLowerCase(), sc);
          // Auch Front-Face-Name für DFCs wie "Sundering Eruption // Volcanic Fissure"
          if (sc.name.includes(' // ')) {
            fetchedMap.set(sc.name.split(' // ')[0].trim().toLowerCase(), sc);
          }
        });
      }
    } catch (err) {
      console.warn('Scryfall Deck-Import Batch fehlgeschlagen', err);
    }
    if (i < chunks.length - 1) await new Promise(r => setTimeout(r, 110));
  }

  let commanderId = null;
  const deckCardsMap = new Map();
  let matchedFromCollection = 0;
  let addedToCollection = 0;

  for (const entry of entries) {
    const nameKey = entry.name.trim().toLowerCase();
    let card = (entry.scryfallId && byId.get(entry.scryfallId)) || byName.get(nameKey);

    if (card) {
      matchedFromCollection += 1;
      if (!isBasicLand(card) && (card.quantity || 1) < entry.quantity) {
        card.quantity = entry.quantity;
      }
    } else {
      const sc = (entry.scryfallId && fetchedMap.get(entry.scryfallId)) || fetchedMap.get(nameKey);
      if (sc) {
        const typeLine = sc.type_line || '';
        const layout = (sc.layout || '').toLowerCase();
        if (layout === 'token' || layout === 'double_faced_token' || layout === 'emblem' || layout === 'art_series' || /^token\b/i.test(typeLine)) {
          continue;
        }
        const oracleText = sc.oracle_text || sc.card_faces?.map(f => f.oracle_text || '').join('\n') || '';
        const image = sc.image_uris?.normal || sc.card_faces?.[0]?.image_uris?.normal ||
          `https://placehold.co/240x336/13151c/a1a1aa?text=${encodeURIComponent(sc.name)}`;
        const priceEur = parseFloat(sc.prices?.eur || sc.prices?.eur_foil || '0') || 0;
        const isCmd = (typeLine.includes('Legendary') && typeLine.includes('Creature')) ||
          oracleText.toLowerCase().includes('can be your commander');

        card = {
          id: sc.id,
          name: sc.name,
          mana_cost: sc.mana_cost || sc.card_faces?.[0]?.mana_cost || '',
          cmc: sc.cmc ?? 0,
          type_line: typeLine,
          oracle_text: oracleText,
          color_identity: sc.color_identity || [],
          power: sc.power ?? sc.card_faces?.[0]?.power ?? null,
          toughness: sc.toughness ?? sc.card_faces?.[0]?.toughness ?? null,
          loyalty: sc.loyalty ?? sc.card_faces?.[0]?.loyalty ?? null,
          rarity: sc.rarity || null,
          price_eur: priceEur,
          quantity: entry.quantity,
          is_commander: isCmd,
          is_virtual_basic: isBasicLand({ name: sc.name, type_line: typeLine }),
          image
        };
      } else {
        card = {
          id: entry.scryfallId || `deckimp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: entry.name,
          mana_cost: '',
          cmc: 0,
          type_line: '',
          oracle_text: '',
          color_identity: [],
          power: null,
          toughness: null,
          loyalty: null,
          rarity: null,
          price_eur: 0,
          quantity: entry.quantity,
          is_commander: false,
          image: `https://placehold.co/240x336/13151c/a1a1aa?text=${encodeURIComponent(entry.name)}`
        };
      }
      state.collection.push(card);
      byId.set(card.id, card);
      byName.set(card.name.trim().toLowerCase(), card);
      addedToCollection += 1;
    }

    if (entry.isCommanderSlot && !commanderId && isLegalCommander(card)) {
      commanderId = card.id;
      continue;
    }

    if (deckCardsMap.has(card.id)) {
      deckCardsMap.get(card.id).qty += entry.quantity;
    } else {
      deckCardsMap.set(card.id, { id: card.id, qty: entry.quantity, tags: [] });
    }
  }

  // Falls kein Commander explizit markiert war: besten legalen Commander im Deck wählen, dessen Farben das Deck abdecken
  if (!commanderId) {
    const deckCards = [...deckCardsMap.values()].map(e => byId.get(e.id)).filter(Boolean);
    const deckColors = new Set();
    deckCards.forEach(c => (c.color_identity || []).forEach(col => deckColors.add(col)));
    const legalCmds = deckCards.filter(c =>
      isLegalCommander(c) && [...deckColors].every(col => (c.color_identity || []).includes(col))
    );
    if (legalCmds.length > 0) {
      legalCmds.sort((a, b) => evaluateCommanderQuality(b).quality - evaluateCommanderQuality(a).quality);
      commanderId = legalCmds[0].id;
      const entry = deckCardsMap.get(commanderId);
      if (entry) {
        if (entry.qty > 1) entry.qty -= 1;
        else deckCardsMap.delete(commanderId);
      }
    }
  }

  const cmdCard = commanderId ? byId.get(commanderId) : null;
  const finalName = (deckNameInput || '').trim() || (cmdCard ? cmdCard.name.split(',')[0] : `Importiertes Deck ${state.decks.length + 1}`);
  const currentActive = getActiveDeck();
  const currentIsEmpty = !currentActive.commanderId && currentActive.cards.length === 0 && (!currentActive.wants || currentActive.wants.length === 0);

  let targetDeck = currentActive;
  if (!currentIsEmpty) {
    targetDeck = createEmptyDeck(finalName);
    state.decks.push(targetDeck);
    state.activeDeckId = targetDeck.id;
  } else {
    targetDeck.name = finalName;
  }

  targetDeck.commanderId = commanderId;
  targetDeck.cards = [...deckCardsMap.values()].filter(e => e.id !== commanderId);

  saveState({ touchData: true, touchActiveDeck: true });
  return {
    deck: targetDeck,
    totalCards: (commanderId ? 1 : 0) + targetDeck.cards.reduce((s, e) => s + e.qty, 0),
    matchedFromCollection,
    addedToCollection
  };
}
