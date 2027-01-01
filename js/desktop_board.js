// ==========================================
// DECKFORGE DESKTOP STUDIO: SMOOTH POINTER DRAG-AND-DROP, FREIE STAPEL & MINI-POPUP
// Flüssiges 60fps Karten-Handling wie echte Papierkarten auf dem Tisch:
// frei schieben, eigene Stapel bilden, aus der Sammlung ziehen & sofortige Mini-Vorschau bei Klick.
// ==========================================

const desktopBoardState = {
  viewMode: 'auto', // 'auto' | 'board' | 'list'
  groupBy: 'type', // 'type' (freier Tisch!) | 'cmc' | 'role'
  trayOpen: true,
  trayFilter: 'all', // 'all' | 'synergy' | 'lands'
  trayQuery: '',
  previewCardId: null,
  addingPile: false,
  quickPopoverCardId: null
};

const MANUAL_ROLE_COLUMNS = ['Ramp', 'Card Draw', 'Removal', 'Protection', 'Finisher'];

const DEFAULT_TYPE_LABELS = {
  'Kreaturen': 'Kreaturen',
  'Spontanzauber & Hexereien': 'Zauber',
  'Artefakte & Verzauberungen': 'Artef. & Verz.',
  'Sonstige': 'Sonstige',
  'Länder': 'Länder'
};

function resolveDeckDisplayMode() {
  if (desktopBoardState.viewMode === 'board') return 'board';
  if (desktopBoardState.viewMode === 'list') return 'list';
  return (typeof window !== 'undefined' && window.innerWidth >= 1024) ? 'board' : 'list';
}

function setDeckDisplayMode(mode) {
  desktopBoardState.viewMode = mode === 'board' ? 'board' : 'list';
  closeQuickCardPopover();
  renderDeck();
}

function setDeckBoardGroupBy(groupBy) {
  if (!['type', 'role', 'cmc'].includes(groupBy)) return;
  desktopBoardState.groupBy = groupBy;
  closeQuickCardPopover();
  renderDeck();
}

function toggleStudioTray() {
  desktopBoardState.trayOpen = !desktopBoardState.trayOpen;
  renderDeck();
}

function openDeckPickerOrTray() {
  if (typeof window !== 'undefined' && window.innerWidth >= 1024 && resolveDeckDisplayMode() === 'board') {
    toggleStudioTray();
  } else {
    openDeckPicker('all');
  }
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
// EIGENE STAPEL AUF DEM TISCH (+ NEUER STAPEL)
// ==========================================
function toggleAddPileForm(show) {
  desktopBoardState.addingPile = show === undefined ? !desktopBoardState.addingPile : Boolean(show);
  renderDeck();
  if (desktopBoardState.addingPile) {
    setTimeout(() => document.getElementById('new-pile-input')?.focus(), 20);
  }
}

function createCustomBoardPile() {
  const input = document.getElementById('new-pile-input');
  const name = (input?.value || '').trim();
  if (!name) return;
  const deck = getActiveDeck();
  if (!Array.isArray(deck.customPiles)) deck.customPiles = [];
  if (!deck.customPiles.some(p => p.toLowerCase() === name.toLowerCase())) {
    deck.customPiles.push(name);
  }
  desktopBoardState.addingPile = false;
  desktopBoardState.groupBy = 'type';
  saveState();
  renderDeck();
  showToast(`Stapel „${name}“ angelegt – zieh einfach Karten rein`);
}

function removeCustomBoardPile(pileName) {
  const deck = getActiveDeck();
  if (!deck) return;
  if (Array.isArray(deck.customPiles)) {
    deck.customPiles = deck.customPiles.filter(p => p !== pileName);
  }
  // Karten aus gelöschtem Stapel fallen sauber zurück in ihren Standard-Typ
  (deck.cards || []).forEach(e => {
    if (e.pile === pileName) delete e.pile;
  });
  saveState();
  renderDeck();
  showToast(`Stapel „${pileName}“ aufgelöst`);
}

// ==========================================
// LIVE HOVER PREVIEW (0ms FLACKERFREI IN DER SIDEBAR)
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
        <p class="text-xs text-zinc-400">Fahre über eine Karte für die Großansicht.</p>
      </div>
    `;
    return;
  }

  const safeId = escapeAttr(card.id);
  pane.innerHTML = `
    <div class="space-y-1.5">
      <div onclick="openQuickCardPopover('${safeId}', this)" class="relative aspect-[5/7] w-full max-w-[238px] mx-auto rounded-xl overflow-hidden bg-obsidian-950 shadow-2xl ring-1 ring-white/12 cursor-pointer group">
        <img src="${escapeAttr(card.image)}" alt="${escapeHtml(card.name)}" draggable="false"
          onerror="this.src='https://placehold.co/320x448/101218/d4af64?text=${encodeURIComponent(card.name)}'"
          class="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.02]" />
      </div>
      <div class="px-1 flex items-center justify-between gap-2">
        <p class="text-xs font-semibold text-zinc-200 truncate">${escapeHtml(card.name)}</p>
        <span class="text-xs text-zinc-400 tabular-nums shrink-0">${formatEur(card.price_eur)}</span>
      </div>
    </div>
  `;
}

// ==========================================
// MINI-POPUP-VORSCHAU BEI KLICK (FEDERLEICHT, KEIN SCHWERES MODAL!)
// ==========================================
function closeQuickCardPopover() {
  desktopBoardState.quickPopoverCardId = null;
  const pop = document.getElementById('quick-card-popover');
  const backdrop = document.getElementById('quick-card-popover-backdrop');
  if (pop) pop.classList.add('hidden');
  if (backdrop) backdrop.classList.add('hidden');
}

function openQuickCardPopover(cardId, anchorEl = null) {
  const card = getCardById(cardId);
  const pop = document.getElementById('quick-card-popover');
  const backdrop = document.getElementById('quick-card-popover-backdrop');
  if (!card || !pop) {
    if (card && typeof openCardModal === 'function') openCardModal(cardId);
    return;
  }

  desktopBoardState.quickPopoverCardId = cardId;
  setStudioPreviewCard(cardId);

  const deck = getActiveDeck();
  const commander = deck.commanderId ? getCardById(deck.commanderId) : null;
  const entry = deck.cards.find(e => e.id === card.id);
  const isCmd = deck.commanderId === card.id;
  const inDeck = isCmd || Boolean(entry);
  const syn = commander && card.id !== commander.id ? getSynergyInfo(card, commander) : null;
  const isIllegal = Boolean(commander && !isColorSubset(card.color_identity, commander.color_identity));
  const canAddMore = !isIllegal && (isBasicLand(card) || (allowsAnyNumber(card) && (!entry || entry.qty < (card.quantity || 1))) || !inDeck);
  const safeId = escapeAttr(card.id);

  pop.innerHTML = `
    <div class="flex gap-3.5 items-start">
      <div class="w-[144px] sm:w-[162px] aspect-[5/7] rounded-xl overflow-hidden bg-obsidian-950 ring-1 ring-white/15 shrink-0 shadow-2xl cursor-pointer" onclick="closeQuickCardPopover(); openCardModal('${safeId}')">
        <img src="${escapeAttr(card.image)}" alt="${escapeHtml(card.name)}"
          onerror="this.src='https://placehold.co/240x336/101218/d4af64?text=${encodeURIComponent(card.name)}'"
          class="w-full h-full object-cover" />
      </div>
      <div class="min-w-0 flex-1 flex flex-col justify-between self-stretch gap-2.5">
        <div class="space-y-1.5">
          <div class="flex items-start justify-between gap-2">
            <h4 class="text-sm font-bold text-zinc-50 leading-snug">${escapeHtml(card.name)}</h4>
            <button onclick="closeQuickCardPopover()" aria-label="Schließen" class="w-6 h-6 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-zinc-400 hover:text-zinc-100 text-xs flex items-center justify-center shrink-0">✕</button>
          </div>
          <div class="flex items-center gap-1.5 flex-wrap text-[11px] text-zinc-400">
            <span class="flex items-center gap-0.5 scale-90 origin-left">${renderManaPips(card.mana_cost)}</span>
            <span class="tabular-nums text-zinc-300 font-medium">${formatEur(card.price_eur)}</span>
            <span>· ${card.quantity}× Bestand</span>
          </div>
          ${isIllegal ? `<p class="text-[11px] text-red-300 font-medium">Passt nicht zur Commander-Farbe</p>` : ''}
          ${!isIllegal && syn && syn.score > 0 ? `
            <p class="text-[11px] text-gold-300/95 leading-snug">
              <span class="font-bold">${'★'.repeat(syn.score)}</span> ${escapeHtml(syn.reason || '')}
            </p>
          ` : ''}
          ${card.oracle_text ? `<p class="text-[11px] text-zinc-400 leading-relaxed line-clamp-4">${escapeHtml(card.oracle_text)}</p>` : ''}
        </div>

        <div class="space-y-1.5 pt-1">
          <div class="flex items-center gap-1.5">
            ${inDeck && !isCmd ? `
              <button onclick="removeFromDeck('${safeId}'); refreshQuickPopoverIfOpen('${safeId}');" class="px-3 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-200 text-xs font-bold active:scale-95 transition">
                −1
              </button>
            ` : ''}
            ${canAddMore ? `
              <button onclick="addToDeck('${safeId}'); refreshQuickPopoverIfOpen('${safeId}');" class="flex-1 py-1.5 px-3 rounded-lg bg-zinc-100 hover:bg-white text-obsidian-950 text-xs font-bold active:scale-95 transition">
                ${inDeck ? `+1 (${entry.qty}×)` : '+ Ins Deck'}
              </button>
            ` : isCmd ? `
              <span class="flex-1 py-1.5 px-3 rounded-lg bg-gold-400/12 border border-gold-400/35 text-gold-300 text-xs font-semibold text-center">Aktiver Commander</span>
            ` : ''}
          </div>
          <div class="flex items-center gap-1.5">
            ${isLegalCommander(card) && !isCmd ? `
              <button onclick="setCommander('${safeId}'); closeQuickCardPopover();" class="flex-1 py-1.5 px-2.5 rounded-lg bg-gold-400/12 hover:bg-gold-400/20 border border-gold-400/30 text-gold-300 text-[11px] font-semibold active:scale-95 transition">
                Als Commander
              </button>
            ` : ''}
            <button onclick="closeQuickCardPopover(); openCardModal('${safeId}');" class="flex-1 py-1.5 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] text-zinc-200 text-[11px] font-medium active:scale-95 transition">
              Alle Details
            </button>
          </div>
        </div>
      </div>
    </div>
  `;

  if (backdrop) backdrop.classList.remove('hidden');
  pop.classList.remove('hidden');

  // Smart neben dem angeklickten Element positionieren (immer voll im Viewport!)
  if (typeof window !== 'undefined') {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const popW = Math.min(390, vw - 24);
    const popH = Math.min(300, pop.offsetHeight || 260);
    pop.style.width = `${popW}px`;

    if (anchorEl && typeof anchorEl.getBoundingClientRect === 'function' && vw >= 640) {
      const r = anchorEl.getBoundingClientRect();
      let left = r.right + 14;
      if (left + popW > vw - 16) left = r.left - popW - 14;
      if (left < 16) left = Math.max(16, Math.min(vw - popW - 16, r.left + (r.width - popW) / 2));
      let top = r.top - 10;
      if (top + popH > vh - 16) top = vh - popH - 16;
      if (top < 72) top = 72;
      pop.style.left = `${Math.round(left)}px`;
      pop.style.top = `${Math.round(top)}px`;
      pop.style.transform = 'none';
    } else {
      // Mobile: zentriert
      pop.style.left = '50%';
      pop.style.top = '50%';
      pop.style.transform = 'translate(-50%, -50%)';
    }
  }
}

function refreshQuickPopoverIfOpen(cardId) {
  if (desktopBoardState.quickPopoverCardId === cardId) {
    const pop = document.getElementById('quick-card-popover');
    if (pop && !pop.classList.contains('hidden')) {
      // Inhalt ohne Sprung aktualisieren
      const prevLeft = pop.style.left;
      const prevTop = pop.style.top;
      const prevTrans = pop.style.transform;
      openQuickCardPopover(cardId, null);
      pop.style.left = prevLeft;
      pop.style.top = prevTop;
      pop.style.transform = prevTrans;
    }
  }
}

// ==========================================
// 60FPS POINTER-PHYSIK DRAG-AND-DROP (ECHTE SCHWEBENDE KARTE!)
// ==========================================
let _activePointerDrag = null;

function startBoardPointerDrag(event, source, cardId, fromPile = '') {
  // Nur primärer Klick / Touch; Klicks auf kleine Action-Buttons (+ / −) direkt durchlassen!
  if (event.button !== undefined && event.button !== 0) return;
  if (event.target && event.target.closest && event.target.closest('button')) return;

  const card = getCardById(cardId);
  if (!card) return;
  const originEl = event.currentTarget;

  const drag = {
    source, // 'deck' | 'collection'
    cardId,
    fromPile,
    card,
    originEl,
    startX: event.clientX,
    startY: event.clientY,
    lastX: event.clientX,
    isDragging: false,
    floater: null,
    targetPile: null,
    targetBeforeCardId: null,
    overTrash: false
  };
  _activePointerDrag = drag;

  const clearHighlights = () => {
    document.querySelectorAll('.df-stack-col.is-drop-target').forEach(el => el.classList.remove('is-drop-target'));
    document.querySelectorAll('.df-stack-card.is-drop-before').forEach(el => el.classList.remove('is-drop-before'));
    document.getElementById('studio-remove-zone')?.classList.remove('is-drop-target');
  };

  const onMove = (e) => {
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;

    if (!drag.isDragging) {
      if (Math.hypot(dx, dy) < 6) return;
      drag.isDragging = true;
      closeQuickCardPopover();
      document.body.classList.add('df-is-dragging');
      if (originEl) originEl.classList.add('is-dragging-source');
      if (drag.source === 'deck') {
        document.getElementById('studio-remove-zone')?.classList.remove('hidden');
      }

      // Echte schwebende Karte erstellen
      const fl = document.createElement('div');
      fl.className = 'df-drag-floater';
      fl.innerHTML = `<img src="${escapeAttr(card.image)}" alt="" draggable="false" />`;
      document.body.appendChild(fl);
      drag.floater = fl;
    }

    e.preventDefault();
    const vx = Math.max(-18, Math.min(18, e.clientX - drag.lastX));
    drag.lastX = e.clientX;
    const tilt = Math.max(-10, Math.min(10, vx * 0.55));
    if (drag.floater) {
      drag.floater.style.transform = `translate3d(${e.clientX - 74}px, ${e.clientY - 96}px, 0) rotate(${tilt.toFixed(1)}deg)`;
    }

    // Hit-Testing unter der schwebenden Karte
    clearHighlights();
    drag.targetPile = null;
    drag.targetBeforeCardId = null;
    drag.overTrash = false;

    const hit = document.elementFromPoint(e.clientX, e.clientY);
    if (!hit) return;

    const trashEl = hit.closest('#studio-remove-zone');
    if (trashEl && drag.source === 'deck') {
      drag.overTrash = true;
      trashEl.classList.add('is-drop-target');
      return;
    }

    const colEl = hit.closest('.df-stack-col[data-pile]');
    if (colEl) {
      drag.targetPile = colEl.dataset.pile;
      colEl.classList.add('is-drop-target');
      const cardHit = hit.closest('.df-stack-card[data-card-id]');
      if (cardHit && cardHit.dataset.cardId !== drag.cardId) {
        drag.targetBeforeCardId = cardHit.dataset.cardId;
        cardHit.classList.add('is-drop-before');
      }
    }
  };

  const cleanup = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    clearHighlights();
    document.body.classList.remove('df-is-dragging');
    document.getElementById('studio-remove-zone')?.classList.add('hidden');
    if (drag.originEl) drag.originEl.classList.remove('is-dragging-source');
    if (drag.floater) drag.floater.remove();
    _activePointerDrag = null;
  };

  const onUp = () => {
    const wasDragging = drag.isDragging;
    const { overTrash, targetPile, targetBeforeCardId } = drag;
    cleanup();

    if (!wasDragging) {
      // Schneller Klick -> Mini-Popup-Vorschau direkt an der Karte!
      openQuickCardPopover(cardId, originEl);
      return;
    }

    applyBoardDropAction(drag.source, drag.cardId, drag.fromPile, targetPile, targetBeforeCardId, overTrash);
  };

  window.addEventListener('pointermove', onMove, { passive: false });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
}

function applyBoardDropAction(source, cardId, fromPile, targetPile, targetBeforeCardId, overTrash) {
  const deck = getActiveDeck();
  const card = getCardById(cardId);
  if (!deck || !card) return;

  // 1) In Entfernen-Zone geworfen
  if (overTrash && source === 'deck') {
    if (deck.commanderId === cardId) clearCommander();
    else {
      removeFromDeck(cardId);
      showToast(`${card.name} entfernt`);
    }
    return;
  }

  if (!targetPile) return;

  // 2) Auf Commander-Stapel gezogen
  if (targetPile === 'Commander') {
    if (isLegalCommander(card)) setCommander(card.id);
    else showToast(`${card.name} ist kein legaler Commander`);
    return;
  }

  // 3) Aus Sammlung ins Deck gezogen
  if (source === 'collection') {
    const beforeCount = getDeckCount(deck);
    addToDeck(card.id);
    const updatedDeck = getActiveDeck();
    const entry = updatedDeck.cards.find(e => e.id === card.id);
    if (entry && getDeckCount(updatedDeck) >= beforeCount) {
      if (desktopBoardState.groupBy === 'type') {
        entry.pile = targetPile;
      } else if (desktopBoardState.groupBy === 'role' && MANUAL_ROLE_COLUMNS.includes(targetPile)) {
        entry.tags = [...new Set([...(entry.tags || []), targetPile])];
      }
      if (targetBeforeCardId) reorderDeckCardBefore(updatedDeck, card.id, targetBeforeCardId);
      saveState();
      renderAllViews();
    }
    return;
  }

  // 4) Innerhalb des Decks verschoben (frei zwischen Stapeln ODER innerhalb eines Stapels!)
  if (source === 'deck') {
    if (deck.commanderId === cardId) {
      showToast('Der Commander bleibt oben in seinem Slot');
      return;
    }
    const entry = deck.cards.find(e => e.id === cardId);
    if (!entry) return;

    if (desktopBoardState.groupBy === 'type') {
      const changedPile = fromPile !== targetPile;
      entry.pile = targetPile;
      if (targetBeforeCardId) reorderDeckCardBefore(deck, cardId, targetBeforeCardId);
      saveState();
      renderAllViews();
      if (changedPile) showToast(`${card.name} → ${DEFAULT_TYPE_LABELS[targetPile] || targetPile}`);
      return;
    }

    if (desktopBoardState.groupBy === 'role') {
      const cleaned = (entry.tags || []).filter(t => !MANUAL_ROLE_COLUMNS.includes(t));
      if (MANUAL_ROLE_COLUMNS.includes(targetPile)) {
        cleaned.push(targetPile);
        entry.tags = cleaned;
        if (targetBeforeCardId) reorderDeckCardBefore(deck, cardId, targetBeforeCardId);
        saveState();
        renderAllViews();
        showToast(`${card.name} → ${targetPile}`);
      } else if (targetPile === 'Sonstige') {
        entry.tags = cleaned;
        saveState();
        renderAllViews();
      }
      return;
    }

    // Im Kurven-Modus: Reihenfolge innerhalb der Kurve anpassen
    if (targetBeforeCardId) {
      reorderDeckCardBefore(deck, cardId, targetBeforeCardId);
      saveState();
      renderAllViews();
    }
  }
}

function reorderDeckCardBefore(deck, movingId, beforeId) {
  const fromIdx = deck.cards.findIndex(e => e.id === movingId);
  const toIdx = deck.cards.findIndex(e => e.id === beforeId);
  if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return;
  const [moved] = deck.cards.splice(fromIdx, 1);
  const insertAt = deck.cards.findIndex(e => e.id === beforeId);
  if (insertAt === -1) deck.cards.push(moved);
  else deck.cards.splice(insertAt, 0, moved);
}

// ==========================================
// GRUPPIERUNG FÜR VISUAL CARD STACKS (FREIER TISCH / KURVE / ROLLE)
// ==========================================
function buildVisualBoardColumns(deck, cmd) {
  const cols = new Map();
  const ensureCol = (key, label, isCustom = false) => {
    if (!cols.has(key)) cols.set(key, { key, label, isCustom, items: [] });
    return cols.get(key);
  };

  if (desktopBoardState.groupBy === 'type') {
    ensureCol('Commander', 'Commander');
    if (cmd) cols.get('Commander').items.push({ card: cmd, qty: 1, isCommander: true, tags: ['Commander'] });

    Object.entries(DEFAULT_TYPE_LABELS).forEach(([k, lbl]) => ensureCol(k, lbl));
    (deck.customPiles || []).forEach(p => ensureCol(p, p, true));

    (deck.cards || []).forEach(entry => {
      const card = getCardById(entry.id);
      if (!card) return;
      const pileKey = entry.pile || getPrimaryType(card.type_line);
      const isCustom = !DEFAULT_TYPE_LABELS[pileKey] && pileKey !== 'Commander';
      ensureCol(pileKey, DEFAULT_TYPE_LABELS[pileKey] || pileKey, isCustom)
        .items.push({ card, qty: entry.qty || 1, isCommander: false, tags: entry.tags || [] });
    });
  } else if (desktopBoardState.groupBy === 'role') {
    ensureCol('Commander', 'Commander');
    if (cmd) cols.get('Commander').items.push({ card: cmd, qty: 1, isCommander: true, tags: ['Commander'] });
    ['Ramp', 'Card Draw', 'Removal', 'Protection', 'Finisher', 'Synergie', 'Länder', 'Sonstige'].forEach(r => ensureCol(r, r));

    (deck.cards || []).forEach(entry => {
      const card = getCardById(entry.id);
      if (!card) return;
      const manual = (entry.tags || []).find(t => MANUAL_ROLE_COLUMNS.includes(t));
      let bucket = manual;
      if (!bucket) {
        if (getPrimaryType(card.type_line) === 'Länder') bucket = 'Länder';
        else {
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

  const result = [];
  for (const col of cols.values()) {
    // Im freien Tisch-Modus bleibt deine manuelle Reihenfolge erhalten; bei CMC/Rolle nach CMC sortieren
    if (desktopBoardState.groupBy !== 'type') {
      col.items.sort((a, b) => (a.card.cmc - b.card.cmc) || a.card.name.localeCompare(b.card.name));
    }
    col.totalQty = col.items.reduce((s, x) => s + x.qty, 0);
    const keepEmpty = col.key === 'Commander' || col.isCustom || (desktopBoardState.groupBy === 'role' && MANUAL_ROLE_COLUMNS.includes(col.key));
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
            onpointerdown="startBoardPointerDrag(event, 'collection', '${safeId}', '')"
            onmouseenter="setStudioPreviewCard('${safeId}')"
            class="df-list-row px-2.5 py-2 flex items-center gap-2 cursor-grab active:cursor-grabbing select-none"
          >
            <img src="${escapeAttr(card.image)}" alt="" loading="lazy" decoding="async" draggable="false"
              onerror="this.src='https://placehold.co/44x62/101218/a1a1aa?text=MTG'"
              class="w-7 h-10 rounded object-cover shrink-0 bg-obsidian-950 ring-1 ring-white/10 pointer-events-none" />
            <div class="min-w-0 flex-1 pointer-events-none">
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
        <h3 class="text-xs font-semibold text-zinc-200">Sammlung <span class="text-zinc-500 font-normal">(${pool.length})</span></h3>
        <span class="text-[10px] text-zinc-500">Ziehen oder +</span>
      </div>

      <input
        type="text"
        value="${escapeAttr(desktopBoardState.trayQuery)}"
        oninput="handleStudioTraySearch(this.value)"
        placeholder="Karte suchen..."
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
// HAUPT-RENDERER: DESKTOP DECK-TISCH
// ==========================================
function renderDeckVisualBoard(deck, cmd) {
  const container = document.getElementById('deck-list-container');
  if (!container) return;

  const columns = buildVisualBoardColumns(deck, cmd);

  const columnsHtml = columns.map(col => {
    const safeColKey = escapeAttr(col.key);
    const cardsHtml = col.items.length === 0
      ? `
        <div class="rounded-xl border border-dashed border-white/10 bg-obsidian-950/35 px-3 py-8 text-center">
          <p class="text-[11px] text-zinc-500">${col.key === 'Commander' ? 'Commander hier ablegen' : 'Karten hierher ziehen'}</p>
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
                data-card-id="${safeId}"
                onpointerdown="startBoardPointerDrag(event, 'deck', '${safeId}', '${safeColKey}')"
                onmouseenter="setStudioPreviewCard('${safeId}')"
                class="df-stack-card ${isLast ? 'is-last' : ''} ${isIllegal ? 'is-illegal' : ''} ${isCommander ? 'is-commander' : ''}"
              >
                <img src="${escapeAttr(card.image)}" alt="${escapeHtml(card.name)}" loading="lazy" decoding="async" draggable="false"
                  onerror="this.src='https://placehold.co/240x336/101218/d4af64?text=${encodeURIComponent(card.name)}'"
                  class="w-full h-full object-cover rounded-[11px] block pointer-events-none" />

                ${qty > 1 ? `<span class="df-stack-qty">${qty}×</span>` : ''}
                ${isIllegal ? `<span class="df-stack-illegal">Falsche Farbe</span>` : ''}

                <div class="df-stack-actions">
                  ${canAddMore ? `<button onclick="addToDeck('${safeId}')" title="+1 Kopie" class="df-stack-act-btn">+</button>` : ''}
                  ${!isCommander ? `<button onclick="removeFromDeck('${safeId}')" title="Aus Deck entfernen" class="df-stack-act-btn is-danger">−</button>` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;

    return `
      <div class="df-stack-col" data-pile="${safeColKey}">
        <div class="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-white/[0.08]">
          <h3 class="text-xs font-semibold text-zinc-200 truncate tracking-tight">${escapeHtml(col.label)}</h3>
          <div class="flex items-center gap-1.5 shrink-0">
            <span class="text-xs font-semibold text-zinc-500 tabular-nums">${col.totalQty}</span>
            ${col.isCustom ? `<button onclick="removeCustomBoardPile('${safeColKey}')" title="Stapel auflösen" class="text-[10px] text-zinc-600 hover:text-red-300">✕</button>` : ''}
          </div>
        </div>
        ${cardsHtml}
      </div>
    `;
  }).join('');

  // "+ Neuer Stapel" Spalte im freien Tisch-Modus
  const addPileColHtml = desktopBoardState.groupBy === 'type' ? `
    <div class="p-1.5">
      ${desktopBoardState.addingPile ? `
        <div class="df-card rounded-xl p-2.5 space-y-2">
          <input id="new-pile-input" type="text" placeholder="z. B. Kombo, Test, Raus?"
            onkeydown="if(event.key==='Enter') createCustomBoardPile(); if(event.key==='Escape') toggleAddPileForm(false);"
            class="w-full px-2.5 py-1.5 rounded-lg bg-obsidian-950 border border-white/15 text-xs text-zinc-100 focus:outline-none focus:border-gold-400/60" />
          <div class="flex gap-1.5">
            <button onclick="createCustomBoardPile()" class="flex-1 py-1.5 rounded-lg bg-zinc-100 text-obsidian-950 text-[11px] font-bold">Anlegen</button>
            <button onclick="toggleAddPileForm(false)" class="px-2 py-1.5 rounded-lg bg-white/[0.06] text-zinc-400 text-[11px]">✕</button>
          </div>
        </div>
      ` : `
        <button onclick="toggleAddPileForm(true)" class="w-full rounded-xl border border-dashed border-white/[0.09] hover:border-gold-400/40 bg-transparent hover:bg-white/[0.02] py-5 px-3 text-center transition text-xs font-medium text-zinc-500 hover:text-zinc-200">
          + Eigener Stapel
        </button>
      `}
    </div>
  ` : '';

  container.innerHTML = `
    <div id="deck-studio-workspace" class="grid grid-cols-1 ${desktopBoardState.trayOpen ? 'lg:grid-cols-[268px_1fr] xl:grid-cols-[276px_1fr]' : ''} gap-4 items-start">
      ${desktopBoardState.trayOpen ? `
        <aside class="hidden lg:flex lg:flex-col lg:sticky lg:top-[74px] lg:max-h-[calc(100vh-5.4rem)] gap-3">
          <div id="studio-card-preview" class="shrink-0"></div>
          <div id="studio-collection-tray" class="flex-1 min-h-0 flex flex-col"></div>
        </aside>
      ` : ''}

      <div class="min-w-0">
        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 ${desktopBoardState.trayOpen ? 'xl:grid-cols-5' : 'xl:grid-cols-5 2xl:grid-cols-6'} gap-3 items-start">
          ${columnsHtml}
          ${addPileColHtml}
        </div>
      </div>
    </div>

    <!-- Schwebende Entfernen-Zone (erscheint nur beim Ziehen einer Deck-Karte!) -->
    <div id="studio-remove-zone" class="hidden fixed bottom-6 left-1/2 -translate-x-1/2 z-[75] px-6 py-3.5 rounded-2xl border-2 border-dashed border-red-400/60 bg-obsidian-950/92 backdrop-blur-md text-xs font-bold text-red-200 shadow-2xl transition">
      Hier loslassen, um die Karte aus dem Deck zu entfernen
    </div>
  `;

  if (desktopBoardState.trayOpen) {
    renderStudioPreviewPane();
    renderStudioCollectionTray();
  }
}

// Escape schließt Mini-Popup-Vorschau
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && desktopBoardState.quickPopoverCardId) {
    closeQuickCardPopover();
  }
});
