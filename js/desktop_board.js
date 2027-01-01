// ==========================================
// DECKFORGE DESKTOP STUDIO: VISUAL CARD STACKS, LIVE HOVER PREVIEW & DRAG-AND-DROP
// Archidekt / Moxfield-inspiriertes Desktop-Deckbuilding mit echten Karten-Stapeln,
// Gruppierung nach Typ / Rolle / Mana-Kurve, Live-Karten-Lupe & Drag-and-Drop.
// ==========================================

const desktopBoardState = {
  // 'auto' -> 'board' auf Desktop (>=1024px), 'list' auf Mobile
  viewMode: 'auto', // 'auto' | 'board' | 'list'
  groupBy: 'type', // 'type' | 'role' | 'cmc'
  trayOpen: true,
  trayFilter: 'all', // 'all' | 'synergy' | 'Ramp' | 'Card Draw' | 'Removal' | 'lands'
  trayQuery: '',
  previewCardId: null,
  dragPayload: null // { source: 'deck'|'collection', cardId, fromGroup }
};

function resolveDeckDisplayMode() {
  if (desktopBoardState.viewMode === 'board') return 'board';
  if (desktopBoardState.viewMode === 'list') return 'list';
  return (typeof window !== 'undefined' && window.innerWidth >= 1024) ? 'board' : 'list';
}

function setDeckDisplayMode(mode) {
  desktopBoardState.viewMode = mode === 'board' ? 'board' : 'list';
  renderDeck();
}

function setDeckBoardGroupBy(groupBy) {
  if (!['type', 'role', 'cmc'].includes(groupBy)) return;
  desktopBoardState.groupBy = groupBy;
  renderDeck();
}

function toggleStudioTray() {
  desktopBoardState.trayOpen = !desktopBoardState.trayOpen;
  renderDeck();
}

function setStudioTrayFilter(filter) {
  desktopBoardState.trayFilter = filter || 'all';
  renderStudioCollectionTray();
}

let _studioTraySearchTimer = null;
function handleStudioTraySearch(val) {
  desktopBoardState.trayQuery = String(val || '');
  clearTimeout(_studioTraySearchTimer);
  _studioTraySearchTimer = setTimeout(() => renderStudioCollectionTray(), 90);
}

// ==========================================
// LIVE HOVER PREVIEW (0ms FLACKERFREI, KEIN BOARD-RERENDER!)
// ==========================================
function setStudioPreviewCard(cardId) {
  if (!cardId || desktopBoardState.previewCardId === cardId) return;
  desktopBoardState.previewCardId = cardId;
  renderStudioPreviewPane();
}

function renderStudioPreviewPane() {
  const pane = document.getElementById('studio-card-preview');
  if (!pane) return;

  const deck = getActiveDeck();
  const commander = deck.commanderId ? getCardById(deck.commanderId) : null;
  let card = desktopBoardState.previewCardId ? getCardById(desktopBoardState.previewCardId) : null;
  if (!card) card = commander || (deck.cards[0] ? getCardById(deck.cards[0].id) : null);

  if (!card) {
    pane.innerHTML = `
      <div class="df-card rounded-2xl p-5 text-center space-y-2">
        <div class="w-12 h-16 rounded-lg border border-dashed border-white/15 mx-auto flex items-center justify-center text-zinc-600 text-xs">MTG</div>
        <p class="text-xs text-zinc-400">Fahre über eine Karte, um sie hier groß zu sehen.</p>
      </div>
    `;
    return;
  }

  const safeId = escapeAttr(card.id);
  const syn = commander && card.id !== commander.id ? getSynergyInfo(card, commander) : null;
  const entry = deck.cards.find(e => e.id === card.id);
  const isCmd = deck.commanderId === card.id;
  const roles = getCardDisplayRoles(card, entry?.tags || [], 3);

  pane.innerHTML = `
    <div class="df-card rounded-2xl p-2.5 space-y-2">
      <div onclick="openCardModal('${safeId}')" class="relative aspect-[5/7] w-full max-w-[218px] mx-auto rounded-xl overflow-hidden bg-obsidian-950 ring-1 ring-white/12 cursor-pointer group">
        <img src="${escapeAttr(card.image)}" alt="${escapeHtml(card.name)}"
          onerror="this.src='https://placehold.co/320x448/101218/d4af64?text=${encodeURIComponent(card.name)}'"
          class="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]" />
      </div>

      <div class="space-y-1">
        <div class="flex items-start justify-between gap-2">
          <p class="text-xs font-bold text-zinc-100 leading-tight truncate">${escapeHtml(card.name)}</p>
          <span class="text-[11px] font-semibold text-zinc-300 tabular-nums shrink-0">${formatEur(card.price_eur)}</span>
        </div>
        <div class="flex items-center justify-between gap-2">
          <span class="text-[10px] text-zinc-500 truncate">${escapeHtml(card.type_line || '')}</span>
          <span class="flex items-center gap-0.5 shrink-0 scale-90 origin-right">${renderManaPips(card.mana_cost)}</span>
        </div>
        <div class="flex items-center flex-wrap gap-1">
          ${isCmd ? '<span class="role-chip role-synergy">Commander</span>' : entry ? `<span class="role-chip role-neutral">${entry.qty}× im Deck</span>` : ''}
          ${syn && syn.kind === 'synergy' && syn.score > 0 ? `<span class="role-chip role-synergy">${getRoleIconSvg('Synergie')}<span>${'★'.repeat(syn.score)}</span></span>` : ''}
          ${renderRoleChipsHtml(roles)}
        </div>
        ${syn && syn.reason && syn.score > 0 ? `<p class="text-[10.5px] text-zinc-400 leading-snug line-clamp-2">${escapeHtml(syn.reason)}</p>` : ''}
      </div>
    </div>
  `;
}

// ==========================================
// DRAG-AND-DROP ENGINE (SAMMLUNG → BOARD, SPALTE → SPALTE, BOARD → ENTFERNEN)
// ==========================================
const MANUAL_ROLE_COLUMNS = ['Ramp', 'Card Draw', 'Removal', 'Protection', 'Finisher'];

function handleStudioDragStart(event, source, cardId, fromGroup = '') {
  desktopBoardState.dragPayload = { source, cardId, fromGroup };
  setStudioPreviewCard(cardId);
  try {
    event.dataTransfer.effectAllowed = source === 'collection' ? 'copy' : 'move';
    event.dataTransfer.setData('text/plain', JSON.stringify(desktopBoardState.dragPayload));
  } catch (_) {}

  document.body.classList.add('df-is-dragging');
  if (source === 'deck') {
    document.getElementById('studio-remove-zone')?.classList.remove('hidden');
  }
}

function handleStudioDragEnd() {
  desktopBoardState.dragPayload = null;
  document.body.classList.remove('df-is-dragging');
  document.getElementById('studio-remove-zone')?.classList.add('hidden');
  document.querySelectorAll('.df-stack-col.is-drop-target, #studio-remove-zone.is-drop-target').forEach(el => {
    el.classList.remove('is-drop-target');
  });
}

function handleStudioColumnDragOver(event, colEl) {
  if (!desktopBoardState.dragPayload) return;
  event.preventDefault();
  if (colEl) colEl.classList.add('is-drop-target');
}

function handleStudioColumnDragLeave(event, colEl) {
  if (!colEl) return;
  if (!colEl.contains(event.relatedTarget)) {
    colEl.classList.remove('is-drop-target');
  }
}

function handleStudioColumnDrop(event, targetGroupKey, colEl) {
  event.preventDefault();
  if (colEl) colEl.classList.remove('is-drop-target');

  let payload = desktopBoardState.dragPayload;
  if (!payload) {
    try { payload = JSON.parse(event.dataTransfer.getData('text/plain')); } catch (_) {}
  }
  handleStudioDragEnd();
  if (!payload || !payload.cardId) return;

  const deck = getActiveDeck();
  const card = getCardById(payload.cardId);
  if (!card) return;

  // Fall 1: Auf die Commander-Spalte gezogen
  if (targetGroupKey === 'Commander') {
    if (isLegalCommander(card)) {
      setCommander(card.id);
    } else {
      showToast(`${card.name} ist kein legaler Commander`);
    }
    return;
  }

  // Fall 2: Aus der Sammlung ins Deck gezogen
  if (payload.source === 'collection') {
    const beforeCount = getDeckCount(deck);
    addToDeck(card.id);
    // Wenn im Rollen-Modus direkt in eine Rollen-Spalte gezogen -> manuelles Tag direkt mitsetzen!
    if (desktopBoardState.groupBy === 'role' && MANUAL_ROLE_COLUMNS.includes(targetGroupKey)) {
      const entry = getActiveDeck().cards.find(e => e.id === card.id);
      if (entry && getDeckCount(getActiveDeck()) >= beforeCount) {
        entry.tags = [...new Set([...(entry.tags || []), targetGroupKey])];
        saveState();
        renderAllViews();
      }
    }
    return;
  }

  // Fall 3: Innerhalb des Decks von Spalte zu Spalte gezogen (Rollen-Umsortierung!)
  if (payload.source === 'deck') {
    if (desktopBoardState.groupBy !== 'role') {
      showToast('Tipp: Schalte auf „Rolle“ um, um Karten frei zwischen Kategorien umzusortieren');
      return;
    }
    if (payload.fromGroup === targetGroupKey) return;
    if (deck.commanderId === card.id) {
      showToast('Der Commander bleibt immer in der Commander-Spalte');
      return;
    }
    const entry = deck.cards.find(e => e.id === card.id);
    if (!entry) return;

    // Vorherige manuelle Rollen bereinigen und neue Ziel-Rolle setzen
    const cleaned = (entry.tags || []).filter(t => !MANUAL_ROLE_COLUMNS.includes(t));
    if (MANUAL_ROLE_COLUMNS.includes(targetGroupKey)) {
      cleaned.push(targetGroupKey);
      entry.tags = cleaned;
      saveState();
      renderAllViews();
      showToast(`${card.name} → ${targetGroupKey}`);
    } else if (targetGroupKey === 'Sonstige') {
      entry.tags = cleaned;
      saveState();
      renderAllViews();
      showToast(`Manuelle Rolle von ${card.name} entfernt`);
    } else {
      showToast(`Verschieben in „${targetGroupKey}“ erfolgt automatisch anhand des Kartentyps`);
    }
  }
}

function handleStudioTrashDrop(event, zoneEl) {
  event.preventDefault();
  if (zoneEl) zoneEl.classList.remove('is-drop-target');

  let payload = desktopBoardState.dragPayload;
  if (!payload) {
    try { payload = JSON.parse(event.dataTransfer.getData('text/plain')); } catch (_) {}
  }
  handleStudioDragEnd();
  if (!payload || payload.source !== 'deck' || !payload.cardId) return;

  const deck = getActiveDeck();
  const card = getCardById(payload.cardId);
  if (deck.commanderId === payload.cardId) {
    clearCommander();
  } else {
    removeFromDeck(payload.cardId);
    if (card) showToast(`${card.name} aus dem Deck entfernt`);
  }
}

// ==========================================
// GRUPPIERUNG FÜR VISUAL CARD STACKS (TYP / ROLLE / MANA-KURVE)
// ==========================================
function buildVisualBoardColumns(deck, cmd) {
  const cols = new Map();
  const ensureCol = (key, label, hint = '') => {
    if (!cols.has(key)) cols.set(key, { key, label, hint, items: [] });
    return cols.get(key);
  };

  if (desktopBoardState.groupBy === 'type') {
    if (cmd) {
      ensureCol('Commander', 'Commander', 'Leader').items.push({ card: cmd, qty: 1, isCommander: true, tags: ['Commander'] });
    } else {
      ensureCol('Commander', 'Commander', 'Hierher ziehen');
    }
    const typeLabels = {
      'Kreaturen': 'Kreaturen',
      'Spontanzauber & Hexereien': 'Zauber',
      'Artefakte & Verzauberungen': 'Artef. & Verz.',
      'Sonstige': 'Sonstige',
      'Länder': 'Länder'
    };
    Object.entries(typeLabels).forEach(([k, lbl]) => {
      ensureCol(k, lbl);
    });
    (deck.cards || []).forEach(entry => {
      const card = getCardById(entry.id);
      if (!card) return;
      const g = getPrimaryType(card.type_line);
      ensureCol(g, typeLabels[g] || g).items.push({ card, qty: entry.qty || 1, isCommander: false, tags: entry.tags || [] });
    });
  } else if (desktopBoardState.groupBy === 'role') {
    ensureCol('Commander', 'Commander', 'Leader');
    if (cmd) cols.get('Commander').items.push({ card: cmd, qty: 1, isCommander: true, tags: ['Commander'] });

    // Immer alle Drop-Rollen sichtbar halten, damit man Karten frei reinziehen kann!
    ensureCol('Ramp', 'Ramp', 'Drop-Ziel');
    ensureCol('Card Draw', 'Card Draw', 'Drop-Ziel');
    ensureCol('Removal', 'Removal', 'Drop-Ziel');
    ensureCol('Protection', 'Protection', 'Drop-Ziel');
    ensureCol('Finisher', 'Finisher', 'Drop-Ziel');
    ensureCol('Synergie', 'Synergie');
    ensureCol('Länder', 'Länder');
    ensureCol('Sonstige', 'Sonstige');

    (deck.cards || []).forEach(entry => {
      const card = getCardById(entry.id);
      if (!card) return;
      const manual = (entry.tags || []).find(t => MANUAL_ROLE_COLUMNS.includes(t));
      let bucket = manual;
      if (!bucket) {
        if (getPrimaryType(card.type_line) === 'Länder') {
          bucket = 'Länder';
        } else {
          const prof = analyzeCardProfile(card);
          if (prof.roles.includes('Removal') || prof.roles.includes('Boardwipe')) bucket = 'Removal';
          else if (prof.roles.includes('Ramp')) bucket = 'Ramp';
          else if (prof.roles.includes('Card Draw')) bucket = 'Card Draw';
          else if (prof.roles.includes('Protection')) bucket = 'Protection';
          else if (prof.roles.includes('Finisher')) bucket = 'Finisher';
          else if (cmd && getSynergyInfo(card, cmd).kind === 'synergy' && getSynergyInfo(card, cmd).score >= 2) bucket = 'Synergie';
          else bucket = 'Sonstige';
        }
      }
      ensureCol(bucket, bucket).items.push({ card, qty: entry.qty || 1, isCommander: false, tags: entry.tags || [] });
    });
  } else {
    // Mana-Kurve (CMC 0-1, 2, 3, 4, 5, 6+, Länder)
    if (cmd) ensureCol('Commander', 'Commander').items.push({ card: cmd, qty: 1, isCommander: true, tags: ['Commander'] });
    ['CMC 0–1', 'CMC 2', 'CMC 3', 'CMC 4', 'CMC 5', 'CMC 6+', 'Länder'].forEach(g => ensureCol(g, g));
    (deck.cards || []).forEach(entry => {
      const card = getCardById(entry.id);
      if (!card) return;
      let bucket = 'Länder';
      if (getPrimaryType(card.type_line) !== 'Länder') {
        const cmc = Math.round(Number(card.cmc) || 0);
        if (cmc <= 1) bucket = 'CMC 0–1';
        else if (cmc === 2) bucket = 'CMC 2';
        else if (cmc === 3) bucket = 'CMC 3';
        else if (cmc === 4) bucket = 'CMC 4';
        else if (cmc === 5) bucket = 'CMC 5';
        else bucket = 'CMC 6+';
      }
      ensureCol(bucket, bucket).items.push({ card, qty: entry.qty || 1, isCommander: false, tags: entry.tags || [] });
    });
  }

  // Sortiere Karten innerhalb jeder Spalte nach CMC -> Name
  const result = [];
  for (const col of cols.values()) {
    col.items.sort((a, b) => (a.card.cmc - b.card.cmc) || a.card.name.localeCompare(b.card.name));
    col.totalQty = col.items.reduce((s, x) => s + x.qty, 0);
    // Leere Spalten bei Typ/CMC ausblenden (außer Commander & im Rollen-Modus Drop-Ziele!)
    const keepEmpty = col.key === 'Commander' || (desktopBoardState.groupBy === 'role' && MANUAL_ROLE_COLUMNS.includes(col.key));
    if (col.items.length > 0 || keepEmpty) result.push(col);
  }
  return result;
}

// ==========================================
// SAMMLUNGS-DRAG-SIDEBAR RENDERN
// ==========================================
function renderStudioCollectionTray() {
  const wrap = document.getElementById('studio-collection-tray');
  if (!wrap) return;

  const deck = getActiveDeck();
  const cmd = deck.commanderId ? getCardById(deck.commanderId) : null;
  const deckEntryMap = new Map((deck.cards || []).map(e => [e.id, e]));
  const query = desktopBoardState.trayQuery.trim().toLowerCase();
  const filter = desktopBoardState.trayFilter;

  const filterBtns = [
    { key: 'all', label: 'Alle' },
    { key: 'synergy', label: 'Synergie' },
    { key: 'Ramp', label: 'Ramp' },
    { key: 'Card Draw', label: 'Draw' },
    { key: 'Removal', label: 'Removal' },
    { key: 'lands', label: 'Länder' }
  ];

  const pool = (state.collection || [])
    .filter(c => c.id !== deck.commanderId)
    .filter(c => !cmd || isColorSubset(c.color_identity, cmd.color_identity))
    .filter(c => {
      const entry = deckEntryMap.get(c.id);
      if (entry && !isBasicLand(c) && !(allowsAnyNumber(c) && entry.qty < (c.quantity || 1))) return false;
      if (query && !getCardSearchHay(c).includes(query)) return false;
      if (filter === 'lands') return getPrimaryType(c.type_line) === 'Länder';
      if (filter === 'synergy') return cmd ? (getSynergyInfo(c, cmd).kind === 'synergy' && getSynergyInfo(c, cmd).score >= 2) : true;
      if (filter === 'Removal') {
        const r = analyzeCardProfile(c).roles;
        return r.includes('Removal') || r.includes('Boardwipe');
      }
      if (filter === 'Ramp' || filter === 'Card Draw') {
        return analyzeCardProfile(c).roles.includes(filter);
      }
      return true;
    })
    .map(c => ({ card: c, syn: cmd ? getSynergyInfo(c, cmd) : { score: 0, rawScore: 0, kind: 'none' } }))
    .sort((a, b) => (b.syn.rawScore - a.syn.rawScore) || (a.card.cmc - b.card.cmc) || a.card.name.localeCompare(b.card.name));

  const visible = pool.slice(0, 80);

  const listHtml = visible.length === 0
    ? `<p class="text-[11px] text-zinc-500 text-center py-6">Keine passenden freien Karten.</p>`
    : visible.map(({ card, syn }) => {
        const safeId = escapeAttr(card.id);
        return `
          <div
            draggable="true"
            ondragstart="handleStudioDragStart(event, 'collection', '${safeId}', '')"
            ondragend="handleStudioDragEnd()"
            onmouseenter="setStudioPreviewCard('${safeId}')"
            class="df-list-row px-2.5 py-2 flex items-center gap-2 cursor-grab active:cursor-grabbing group"
          >
            <img src="${escapeAttr(card.image)}" alt="" loading="lazy" decoding="async" draggable="false"
              onerror="this.src='https://placehold.co/44x62/101218/a1a1aa?text=MTG'"
              class="w-7 h-10 rounded object-cover shrink-0 bg-obsidian-950 ring-1 ring-white/10" />
            <div class="min-w-0 flex-1" onclick="openCardModal('${safeId}')">
              <div class="flex items-center justify-between gap-1">
                <p class="text-[11.5px] font-semibold text-zinc-100 truncate">${escapeHtml(card.name)}</p>
                <span class="flex items-center gap-0.5 scale-75 origin-right shrink-0">${renderManaPips(card.mana_cost)}</span>
              </div>
              <div class="flex items-center gap-1.5 text-[10px] text-zinc-500">
                ${syn.kind === 'synergy' && syn.score > 0 ? `<span class="text-gold-300 font-semibold">${'★'.repeat(syn.score)}</span>` : ''}
                <span class="truncate">${escapeHtml(getPrimaryType(card.type_line))}</span>
                <span class="ml-auto tabular-nums">${formatEur(card.price_eur)}</span>
              </div>
            </div>
            <button onclick="addToDeck('${safeId}')" title="Ins Deck legen" class="w-6 h-6 rounded-md bg-white/[0.06] hover:bg-zinc-100 hover:text-obsidian-950 text-zinc-200 text-xs font-bold flex items-center justify-center shrink-0 transition active:scale-90">+</button>
          </div>
        `;
      }).join('');

  wrap.innerHTML = `
    <div class="df-card rounded-2xl p-2.5 flex flex-col gap-2 min-h-0 flex-1 overflow-hidden">
      <div class="flex items-center justify-between gap-2 shrink-0">
        <div>
          <h3 class="text-xs font-bold text-zinc-100">Sammlung ziehen</h3>
          <p class="text-[10px] text-zinc-500">Drag & Drop aufs Board (${pool.length})</p>
        </div>
      </div>

      <input
        type="text"
        value="${escapeAttr(desktopBoardState.trayQuery)}"
        oninput="handleStudioTraySearch(this.value)"
        placeholder="Reserve durchsuchen..."
        class="w-full px-2.5 py-1.5 rounded-lg bg-obsidian-950 border border-white/10 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-gold-400/60 shrink-0"
      />

      <div class="flex flex-wrap gap-1 shrink-0">
        ${filterBtns.map(b => `
          <button onclick="setStudioTrayFilter('${b.key}')" class="px-2 py-1 rounded-md text-[10px] font-semibold border transition ${
            filter === b.key
              ? 'bg-zinc-100 border-zinc-100 text-obsidian-950'
              : 'bg-obsidian-950 border-white/10 text-zinc-400 hover:text-zinc-200'
          }">${b.label}</button>
        `).join('')}
      </div>

      <div class="df-list-group flex-1 min-h-[140px] overflow-y-auto">${listHtml}</div>
    </div>
  `;
}

// ==========================================
// HAUPT-RENDERER: DESKTOP VISUAL BOARD
// ==========================================
function renderDeckVisualBoard(deck, cmd) {
  const container = document.getElementById('deck-list-container');
  if (!container) return;

  const columns = buildVisualBoardColumns(deck, cmd);

  const columnsHtml = columns.map(col => {
    const safeColKey = escapeAttr(col.key);
    const cardsHtml = col.items.length === 0
      ? `
        <div class="rounded-xl border border-dashed border-white/10 bg-obsidian-950/40 px-3 py-8 text-center">
          <p class="text-[11px] text-zinc-500">${col.key === 'Commander' ? 'Commander hierher ziehen' : 'Karte hier ablegen'}</p>
        </div>
      `
      : `
        <div class="df-stack-list">
          ${col.items.map(({ card, qty, isCommander }, idx) => {
            const safeId = escapeAttr(card.id);
            const isIllegal = !isCommander && cmd && !isColorSubset(card.color_identity, cmd.color_identity);
            const canAddMore = !isCommander && (isBasicLand(card) || (allowsAnyNumber(card) && qty < (card.quantity || 1)));
            const isLast = idx === col.items.length - 1;
            return `
              <div
                draggable="true"
                ondragstart="handleStudioDragStart(event, 'deck', '${safeId}', '${safeColKey}')"
                ondragend="handleStudioDragEnd()"
                onmouseenter="setStudioPreviewCard('${safeId}')"
                onclick="openCardModal('${safeId}')"
                class="df-stack-card ${isLast ? 'is-last' : ''} ${isIllegal ? 'is-illegal' : ''} ${isCommander ? 'is-commander' : ''}"
              >
                <img src="${escapeAttr(card.image)}" alt="${escapeHtml(card.name)}" loading="lazy" decoding="async" draggable="false"
                  onerror="this.src='https://placehold.co/240x336/101218/d4af64?text=${encodeURIComponent(card.name)}'"
                  class="w-full h-full object-cover rounded-[11px] block" />

                ${qty > 1 ? `<span class="df-stack-qty">${qty}×</span>` : ''}
                ${isIllegal ? `<span class="df-stack-illegal">Falsche Farbe</span>` : ''}

                <!-- Schnelle Hover-Aktionen (Maus-Komfort wie Moxfield/Archidekt) -->
                <div class="df-stack-actions" onclick="event.stopPropagation()">
                  ${canAddMore ? `<button onclick="addToDeck('${safeId}')" title="+1 Kopie" class="df-stack-act-btn">+</button>` : ''}
                  ${!isCommander ? `<button onclick="removeFromDeck('${safeId}')" title="Aus Deck entfernen" class="df-stack-act-btn is-danger">−</button>` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;

    return `
      <div
        class="df-stack-col"
        ondragover="handleStudioColumnDragOver(event, this)"
        ondragleave="handleStudioColumnDragLeave(event, this)"
        ondrop="handleStudioColumnDrop(event, '${safeColKey}', this)"
      >
        <div class="flex items-center justify-between gap-2 px-1 pb-2">
          <div class="flex items-center gap-1.5 min-w-0">
            ${getRoleIconSvg(col.key, 'w-3.5 h-3.5 text-zinc-400 shrink-0')}
            <h3 class="text-xs font-bold text-zinc-200 truncate">${escapeHtml(col.label)}</h3>
          </div>
          <span class="px-1.5 py-0.5 rounded-md bg-white/[0.05] text-[10px] font-bold text-zinc-400 tabular-nums shrink-0">${col.totalQty}</span>
        </div>
        ${cardsHtml}
      </div>
    `;
  }).join('');

  container.innerHTML = `
    <div id="deck-studio-workspace" class="grid grid-cols-1 ${desktopBoardState.trayOpen ? 'lg:grid-cols-[268px_1fr] xl:grid-cols-[276px_1fr]' : ''} gap-4 items-start">
      ${desktopBoardState.trayOpen ? `
        <aside class="hidden lg:flex lg:flex-col lg:sticky lg:top-[74px] lg:max-h-[calc(100vh-5.4rem)] gap-3">
          <div id="studio-card-preview" class="shrink-0"></div>
          <div id="studio-collection-tray" class="flex-1 min-h-0 flex flex-col"></div>
        </aside>
      ` : ''}

      <div class="min-w-0 space-y-3">
        <!-- Drop-Zone zum schnellen Entfernen beim Ziehen einer Deck-Karte -->
        <div
          id="studio-remove-zone"
          ondragover="event.preventDefault(); this.classList.add('is-drop-target');"
          ondragleave="this.classList.remove('is-drop-target');"
          ondrop="handleStudioTrashDrop(event, this)"
          class="hidden rounded-2xl border-2 border-dashed border-red-500/45 bg-red-500/[0.08] py-3.5 px-4 text-center text-xs font-semibold text-red-200 transition"
        >
          Hier loslassen, um die Karte aus dem Deck zu entfernen
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 ${desktopBoardState.trayOpen ? 'xl:grid-cols-5' : 'xl:grid-cols-5 2xl:grid-cols-6'} gap-3 items-start">
          ${columnsHtml}
        </div>
      </div>
    </div>
  `;

  if (desktopBoardState.trayOpen) {
    renderStudioPreviewPane();
    renderStudioCollectionTray();
  }
}
