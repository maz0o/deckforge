// ==========================================
// DECKFORGE UI & INTERACTION LAYER
// ==========================================

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttr(str) {
  return escapeHtml(str).replace(/\\/g, '\\\\');
}

async function copyTextToClipboard(text, successMsg) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      showToast(successMsg);
      return true;
    }
  } catch (e) {
    // Fallback unten
  }

  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.left = '-9999px';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    showToast(successMsg);
    document.body.removeChild(ta);
    return true;
  } catch (e) {
    document.body.removeChild(ta);
    showToast('Kopieren fehlgeschlagen');
    return false;
  }
}

// ==========================================
// SEMANTISCHE ROLLEN-CHIPS & SVG-ICON-SYSTEM
// ==========================================
function getRoleIconSvg(role, sizeClass = '') {
  const r = String(role || '');
  const cls = sizeClass ? ` class="${sizeClass}"` : '';
  const wrap = (inner) => `<svg${cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;

  if (r === 'Ramp') {
    // Mana-Kristall / Diamant
    return wrap('<path d="M12 2l7 10-7 10-7-10z"/>');
  }
  if (r === 'Card Draw' || r === 'Draw') {
    // Karten-Stapel
    return wrap('<rect x="7" y="3.5" width="12" height="15" rx="2"/><path d="M5 7.5v11a2 2 0 002 2h9"/>');
  }
  if (r === 'Removal') {
    // Fadenkreuz
    return wrap('<circle cx="12" cy="12" r="7"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>');
  }
  if (r === 'Boardwipe') {
    // Nova / Welle
    return wrap('<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M4.9 4.9l2.8 2.8M16.3 16.3l2.8 2.8M19.1 4.9l-2.8 2.8M7.7 16.3l-2.8 2.8"/>');
  }
  if (r === 'Protection') {
    // Schild
    return wrap('<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z"/>');
  }
  if (r === 'Finisher' || r.startsWith('Synergie')) {
    // 4-Punkt-Funke / Stern
    return wrap('<path d="M12 2l2.3 6.7L21 11l-6.7 2.3L12 20l-2.3-6.7L3 11l6.7-2.3z"/>');
  }
  if (r === 'Länder' || r === 'Landfall') {
    // Gebirge / Land
    return wrap('<path d="M3 18l6-9 4 6 3-4 5 7H3z"/>');
  }
  if (r === 'Tokens') {
    // Einheiten / Schwarm
    return wrap('<circle cx="9" cy="10" r="3.5"/><circle cx="16" cy="14" r="3.5"/>');
  }
  if (r === 'Opfer / Death') {
    // Flamme / Essenz
    return wrap('<path d="M12 3c2.8 3.2 5 5.8 5 9a5 5 0 01-10 0c0-3.2 2.2-5.8 5-9z"/>');
  }
  if (r === 'Friedhof') {
    // Bogen / Gruft
    return wrap('<path d="M6 20V10a6 6 0 0112 0v10M4 20h16"/>');
  }
  if (r === '+1/+1 Marken') {
    // Plus im Kreis
    return wrap('<circle cx="12" cy="12" r="8"/><path d="M12 8v8M8 12h8"/>');
  }
  if (r === 'Tutor') {
    // Suche
    return wrap('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>');
  }
  if (r === 'Flieger / Evasion') {
    // Schwinge
    return wrap('<path d="M20 4C12 5 6 11 4 20c5-1 9-3 12-7 1.5-2 3-5 4-9z"/>');
  }
  if (r === 'Lifegain') {
    // Herz
    return wrap('<path d="M12 20s-7-4.5-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.5-7 10-7 10z"/>');
  }
  return '';
}

function getRoleChipClass(role) {
  const r = String(role || '');
  if (r === 'Ramp') return 'role-ramp';
  if (r === 'Card Draw') return 'role-draw';
  if (r === 'Removal') return 'role-removal';
  if (r === 'Boardwipe') return 'role-boardwipe';
  if (r === 'Protection') return 'role-protection';
  if (r === 'Finisher') return 'role-finisher';
  if (r.startsWith('Synergie')) return 'role-synergy';
  return 'role-neutral';
}

function getCardDisplayRoles(card, manualTags = [], maxCount = 2) {
  const profile = analyzeCardProfile(card);
  const priorityOrder = ['Boardwipe', 'Removal', 'Ramp', 'Card Draw', 'Protection', 'Finisher', 'Tutor'];
  const combined = [...new Set([...(manualTags || []), ...profile.roles, ...profile.mechanics])];

  const sorted = combined.sort((a, b) => {
    const ia = priorityOrder.indexOf(a);
    const ib = priorityOrder.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return 0;
  });

  return sorted.slice(0, maxCount);
}

function renderRoleChipsHtml(roles) {
  return (roles || []).map(r => {
    const icon = getRoleIconSvg(r);
    return `<span class="role-chip ${getRoleChipClass(r)}">${icon}<span>${escapeHtml(r)}</span></span>`;
  }).join('');
}

// ==========================================
// TOAST & NAVIGATION
// ==========================================
let toastTimer;
let activeDeckSubTab = 'cards';
let activeAnalysisSubTab = 'doctor';
let deckGuideOpen = false;
let currentModalCardId = null;
let deckViewMode = 'auto'; // 'auto' | 'grid' | 'detail'

function showToast(text, icon = '') {
  const toast = document.getElementById('toast');
  if (!toast) return;
  document.getElementById('toast-text').textContent = text;
  const iconEl = document.getElementById('toast-icon');
  if (iconEl) iconEl.textContent = icon || '●';
  toast.classList.remove('opacity-0', 'translate-y-2');
  toast.classList.add('opacity-100', 'translate-y-0');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.add('opacity-0', 'translate-y-2');
    toast.classList.remove('opacity-100', 'translate-y-0');
  }, 2300);
}

let activeTabId = 'collection';
const dirtyViews = new Set();

function switchTab(tabId) {
  const wasSameTab = activeTabId === tabId;
  activeTabId = tabId;
  if (tabId === 'deck' && wasSameTab && resolveDeckViewMode() === 'detail' && state.decks.length > 1) {
    deckViewMode = 'grid';
  }
  document.querySelectorAll('.view-section').forEach(s => s.classList.remove('active'));
  const target = document.getElementById(`tab-${tabId}`);
  if (target) target.classList.add('active');

  document.querySelectorAll('.nav-btn').forEach(btn => {
    const isActive = btn.dataset.tab === tabId;
    btn.classList.toggle('text-zinc-100', isActive);
    btn.classList.toggle('text-zinc-500', !isActive);
  });
  document.querySelectorAll('.df-top-nav-btn').forEach(btn => {
    btn.classList.toggle('is-active', btn.dataset.tab === tabId);
  });

  dirtyViews.delete(tabId);
  if (tabId === 'collection') renderCollection();
  if (tabId === 'deck') renderDeck();
  if (tabId === 'analysis') renderAnalysis();
  if (tabId === 'import') renderSyncStatus();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function setDeckSubTab(sub) {
  activeDeckSubTab = sub === 'wants' ? 'wants' : 'cards';
  document.getElementById('deck-sub-cards')?.classList.toggle('active', activeDeckSubTab === 'cards');
  document.getElementById('deck-sub-wants')?.classList.toggle('active', activeDeckSubTab === 'wants');
  document.getElementById('deck-sub-cards-btn')?.classList.toggle('active', activeDeckSubTab === 'cards');
  document.getElementById('deck-sub-wants-btn')?.classList.toggle('active', activeDeckSubTab === 'wants');
}

function setAnalysisSubTab(sub) {
  activeAnalysisSubTab = ['doctor', 'overview', 'sim'].includes(sub) ? sub : 'doctor';
  ['doctor', 'overview', 'sim'].forEach(key => {
    document.getElementById(`analysis-sub-${key}`)?.classList.toggle('active', activeAnalysisSubTab === key);
    document.getElementById(`analysis-sub-${key}-btn`)?.classList.toggle('active', activeAnalysisSubTab === key);
  });
}

function toggleDeckGuide() {
  deckGuideOpen = !deckGuideOpen;
  renderDeck();
}

function renderAllViews(forceAll = false) {
  invalidateCardIndex();
  updateHeader();
  if (forceAll) {
    dirtyViews.clear();
    renderCollection();
    renderDeck();
    renderAnalysis();
    renderSyncStatus();
  } else {
    // Performance: nur den aktuell sichtbaren Tab sofort rendern, andere als dirty markieren!
    ['collection', 'deck', 'analysis', 'import'].forEach(t => {
      if (t === activeTabId) {
        dirtyViews.delete(t);
        if (t === 'collection') renderCollection();
        else if (t === 'deck') renderDeck();
        else if (t === 'analysis') renderAnalysis();
        else if (t === 'import') renderSyncStatus();
      } else {
        dirtyViews.add(t);
      }
    });
  }
  if (!document.getElementById('deck-picker-modal')?.classList.contains('hidden')) {
    renderDeckPicker();
  }
}

// ==========================================
// HELPER: MANA-SYMBOLE & FORMATIERUNG
// ==========================================
function formatEur(val) {
  const num = Number(val) || 0;
  return num.toFixed(2).replace('.', ',') + ' €';
}

function renderManaPips(manaCost) {
  if (!manaCost) return '';
  const matches = manaCost.match(/\{[^}]+\}/g) || [];
  return matches.map(raw => {
    const sym = raw.replace(/[{}]/g, '').replace('/', '');
    if (['W', 'U', 'B', 'R', 'G'].includes(sym)) {
      return `<span class="mana-pip pip-${sym}">${sym}</span>`;
    }
    return `<span class="mana-pip pip-C">${escapeHtml(sym)}</span>`;
  }).join('');
}

function renderIdentityPips(colors) {
  if (!colors || colors.length === 0) {
    return `<span class="mana-pip pip-C">C</span>`;
  }
  return colors.map(c => `<span class="mana-pip pip-${c}">${c}</span>`).join('');
}

// O(1) Karten-Index statt linearer Array-Suche + WeakMap-Suchindex (kein JSON-Ballast)
let _cardIndexRef = null;
let _cardIndexLen = -1;
let _cardIndexMap = new Map();
const _cardSearchHayCache = new WeakMap();

function getCardSearchHay(card) {
  if (!card) return '';
  let hay = _cardSearchHayCache.get(card);
  if (hay === undefined) {
    hay = `${card.name || ''} ${card.type_line || ''} ${card.oracle_text || ''}`.toLowerCase();
    _cardSearchHayCache.set(card, hay);
  }
  return hay;
}

function invalidateCardIndex() {
  _cardIndexRef = null;
  _cardIndexLen = -1;
}

function getCardById(id) {
  if (!id) return null;
  if (_cardIndexRef !== state.collection || _cardIndexLen !== state.collection.length) {
    _cardIndexMap = new Map();
    for (let i = 0; i < state.collection.length; i++) {
      _cardIndexMap.set(state.collection[i].id, state.collection[i]);
    }
    _cardIndexRef = state.collection;
    _cardIndexLen = state.collection.length;
  }
  return _cardIndexMap.get(id) || null;
}

// Einmalige O(Decks*Cards)-Vorberechnung für blitzschnelle Belegt-Prüfung in Listen
function buildDeckUsageIndex(activeDeckId = state.activeDeckId) {
  const map = new Map();
  const decks = state.decks || [];
  for (let i = 0; i < decks.length; i++) {
    const d = decks[i];
    const isAct = d.id === activeDeckId;
    const bump = (cardId, qty) => {
      let rec = map.get(cardId);
      if (!rec) {
        rec = { usedElsewhere: 0, otherDeckNames: [], usedInActive: 0 };
        map.set(cardId, rec);
      }
      if (isAct) {
        rec.usedInActive += qty;
      } else {
        rec.usedElsewhere += qty;
        if (!rec.otherDeckNames.includes(d.name)) rec.otherDeckNames.push(d.name);
      }
    };
    if (d.commanderId) bump(d.commanderId, 1);
    const cards = d.cards || [];
    for (let j = 0; j < cards.length; j++) {
      bump(cards[j].id, cards[j].qty || 1);
    }
  }
  return map;
}

function getCardDeckUsageFromIndex(card, usageMap) {
  if (!card || isBasicLand(card)) {
    return { usedElsewhere: 0, otherDeckNames: [], usedInActive: 0, freeCopies: 99, allUsedElsewhere: false };
  }
  const rec = usageMap.get(card.id) || { usedElsewhere: 0, otherDeckNames: [], usedInActive: 0 };
  const owned = Math.max(1, card.quantity || 1);
  const freeCopies = Math.max(0, owned - rec.usedElsewhere - rec.usedInActive);
  const allUsedElsewhere = rec.usedElsewhere >= owned && rec.usedInActive === 0;
  return { ...rec, freeCopies, allUsedElsewhere };
}

// Prüft, wie viele Exemplare einer Karte bereits in ANDEREN Decks verbaut sind (für Ausgrauen!)
function getCardDeckUsage(card, activeDeckId = state.activeDeckId) {
  if (!card || isBasicLand(card)) {
    return { usedElsewhere: 0, otherDeckNames: [], usedInActive: 0, freeCopies: 99, allUsedElsewhere: false };
  }
  let usedElsewhere = 0;
  let usedInActive = 0;
  const otherDeckNames = [];

  (state.decks || []).forEach(d => {
    let qtyInDeck = 0;
    if (d.commanderId === card.id) qtyInDeck += 1;
    const entry = (d.cards || []).find(e => e.id === card.id);
    if (entry) qtyInDeck += (entry.qty || 1);

    if (qtyInDeck > 0) {
      if (d.id === activeDeckId) {
        usedInActive += qtyInDeck;
      } else {
        usedElsewhere += qtyInDeck;
        otherDeckNames.push(d.name);
      }
    }
  });

  const owned = Math.max(1, card.quantity || 1);
  const freeCopies = Math.max(0, owned - usedElsewhere - usedInActive);
  const allUsedElsewhere = usedElsewhere >= owned && usedInActive === 0;

  return { usedElsewhere, otherDeckNames, usedInActive, freeCopies, allUsedElsewhere };
}

function getDeckCount(deck = getActiveDeck()) {
  if (!deck) return 0;
  const commanderBonus = deck.commanderId ? 1 : 0;
  const sum = (deck.cards || []).reduce((acc, entry) => acc + (entry.qty || 1), 0);
  return commanderBonus + sum;
}

function getDeckTargetSize(deck = getActiveDeck()) {
  if (!deck) return 100;
  if (deck.commanderId) return 100;
  const count = getDeckCount(deck);
  if (/quick\s*60|\b60\b|duell/i.test(deck.name || '') || (count >= 40 && count <= 64)) return 60;
  return 100;
}

function resolveDeckViewMode() {
  if (deckViewMode === 'grid') return 'grid';
  if (deckViewMode === 'detail') return 'detail';
  return state.decks.length > 1 ? 'grid' : 'detail';
}

function updateHeader() {
  const totalCards = state.collection.reduce((a, c) => a + (c.quantity || 1), 0);
  document.getElementById('header-subtitle').textContent = `${totalCards} Karten · ${state.decks.length} Deck${state.decks.length === 1 ? '' : 's'}`;
  const activeDeck = getActiveDeck();
  const deckCount = getDeckCount(activeDeck);
  const targetSize = getDeckTargetSize(activeDeck);
  document.getElementById('header-deck-count').textContent = `${deckCount} / ${targetSize}`;
  const dot = document.getElementById('header-deck-dot');
  dot.className = 'w-1.5 h-1.5 rounded-full ' + (deckCount === targetSize ? 'bg-emerald-400' : deckCount > 0 ? 'bg-gold-400' : 'bg-zinc-600');
}

// ==========================================
// MULTI-DECK MANAGEMENT (GRID HUB + DETAIL)
// ==========================================
function showDeckHub() {
  deckViewMode = 'grid';
  document.getElementById('deck-actions-menu')?.classList.add('hidden');
  document.getElementById('deck-rename-bar')?.classList.add('hidden');
  renderDeck();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function openDeckDetail(deckId) {
  if (deckId && state.decks.some(d => d.id === deckId)) {
    state.activeDeckId = deckId;
    simLibrary = [];
    simHand = [];
    saveState({ touchData: false });
  }
  deckViewMode = 'detail';
  document.getElementById('deck-actions-menu')?.classList.add('hidden');
  document.getElementById('deck-rename-bar')?.classList.add('hidden');
  renderAllViews();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function toggleDeckActionsMenu() {
  document.getElementById('deck-actions-menu')?.classList.toggle('hidden');
}

function selectDeck(deckId) {
  openDeckDetail(deckId);
}

function createNewDeck(customName = null) {
  const nextNum = state.decks.length + 1;
  const fresh = createEmptyDeck(customName || `Neues Deck ${nextNum}`);
  state.decks.push(fresh);
  state.activeDeckId = fresh.id;
  deckViewMode = 'detail';
  simLibrary = [];
  simHand = [];
  saveState({ touchData: true, touchActiveDeck: true });
  renderAllViews();
  showToast(`„${fresh.name}“ angelegt`);
}

function toggleDeckRenameBar() {
  const bar = document.getElementById('deck-rename-bar');
  const input = document.getElementById('deck-rename-input');
  if (!bar || !input) return;
  const willOpen = bar.classList.contains('hidden');
  bar.classList.toggle('hidden', !willOpen);
  if (willOpen) {
    input.value = getActiveDeck().name;
    input.focus();
  }
}

function saveActiveDeckName() {
  const input = document.getElementById('deck-rename-input');
  const val = (input?.value || '').trim();
  if (!val) return;
  const active = getActiveDeck();
  active.name = val;
  saveState();
  document.getElementById('deck-rename-bar')?.classList.add('hidden');
  renderAllViews();
  showToast(`Umbenannt in „${val}“`);
}

function deleteActiveDeck() {
  if (state.decks.length <= 1) {
    showToast('Mindestens ein Deck muss bestehen bleiben');
    return;
  }
  const active = getActiveDeck();
  const deletedName = active.name;
  state.decks = state.decks.filter(d => d.id !== active.id);
  state.activeDeckId = state.decks[0].id;
  deckViewMode = state.decks.length > 1 ? 'grid' : 'detail';
  simLibrary = [];
  simHand = [];
  saveState({ touchData: true, touchActiveDeck: false });
  renderAllViews();
  showToast(`Deck „${deletedName}“ gelöscht`);
}

function inferDeckColorsFast(deck, cmd) {
  if (cmd && Array.isArray(cmd.color_identity)) return cmd.color_identity;
  const found = new Set();
  const entries = deck.cards || [];
  for (let i = 0; i < entries.length && found.size < 5; i++) {
    const c = getCardById(entries[i].id);
    if (!c || !Array.isArray(c.color_identity)) continue;
    for (const col of c.color_identity) found.add(col);
  }
  return ['W', 'U', 'B', 'R', 'G'].filter(c => found.has(c));
}

function pickDeckArtworkUrl(deck, cmd) {
  const toArt = (url) => {
    if (!url) return '';
    return typeof toScryfallArtCrop === 'function' ? toScryfallArtCrop(url) : url;
  };
  if (cmd?.image) return toArt(cmd.image);
  let best = null;
  let bestScore = -1;
  for (const entry of (deck.cards || [])) {
    const c = getCardById(entry.id);
    if (!c || !c.image) continue;
    const isLand = (c.type_line || '').toLowerCase().includes('land');
    const score = (isLand ? 0 : 100) + (Number(c.price_eur) || 0);
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best ? toArt(best.image) : '';
}

function renderDeckHub() {
  const gridEl = document.getElementById('deck-grid-container');
  const subEl = document.getElementById('deck-hub-subtitle');
  if (!gridEl) return;

  const totalDecks = state.decks.length;
  let grandTotalCards = 0;

  const cardsHtml = state.decks.map(deck => {
    const isActive = deck.id === state.activeDeckId;
    const cmd = deck.commanderId ? getCardById(deck.commanderId) : null;
    const count = getDeckCount(deck);
    grandTotalCards += count;
    const target = getDeckTargetSize(deck);
    const pct = Math.min(100, Math.round((count / Math.max(1, target)) * 100));
    const isComplete = count === target;

    let totalEur = cmd ? (Number(cmd.price_eur) || 0) : 0;
    for (const entry of (deck.cards || [])) {
      const c = getCardById(entry.id);
      if (c) totalEur += (Number(c.price_eur) || 0) * (entry.qty || 1);
    }

    const colors = inferDeckColorsFast(deck, cmd);
    const artUrl = pickDeckArtworkUrl(deck, cmd);
    const safeArt = String(artUrl || '').replace(/'/g, '%27').replace(/"/g, '%22');
    const aura = buildManaAuraGradient(colors);
    const subLabel = cmd
      ? cmd.name.split(',')[0]
      : target === 60
        ? '60-Karten Duell'
        : count === 0
          ? 'Noch leer'
          : 'Kein Commander';

    return `
      <button onclick="openDeckDetail('${escapeAttr(deck.id)}')" class="df-card group relative rounded-2xl overflow-hidden text-left transition active:scale-[0.98] flex flex-col justify-between ${
        isActive ? 'border-gold-400/45' : 'hover:border-white/15'
      }">
        <!-- Artwork-Header -->
        <div class="relative h-28 w-full overflow-hidden bg-obsidian-950">
          ${safeArt
            ? `<div class="absolute inset-0 bg-cover bg-center transition-transform duration-500 group-hover:scale-105" style="background-image:url('${safeArt}'); background-position:center 22%;"></div>`
            : `<div class="absolute inset-0" style="background:${aura}; opacity:0.65;"></div>`}
          <div class="absolute inset-0" style="background:linear-gradient(180deg, rgba(8,9,13,0.18) 0%, rgba(16,18,24,0.42) 58%, #101218 100%);"></div>

          <!-- Top Meta: Mana-Pips links, Karten-Count rechts -->
          <div class="relative z-10 flex items-center justify-between gap-1.5 p-2.5">
            <span class="flex items-center gap-0.5 scale-90 origin-left">${renderIdentityPips(colors)}</span>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums backdrop-blur-md border ${
              isComplete
                ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                : 'bg-obsidian-950/75 border-white/12 text-zinc-200'
            }">${count}/${target}</span>
          </div>
        </div>

        <!-- Body -->
        <div class="px-3 pt-1 pb-3 space-y-1.5 flex-1 flex flex-col justify-between">
          <div class="space-y-0.5">
            <div class="flex items-center gap-1.5">
              ${isActive ? '<span class="w-1.5 h-1.5 rounded-full bg-gold-400 shrink-0"></span>' : ''}
              <p class="text-[13px] font-bold text-zinc-100 leading-snug truncate tracking-[-0.01em]">${escapeHtml(deck.name)}</p>
            </div>
            <p class="text-[11px] text-zinc-400 truncate">${escapeHtml(subLabel)}</p>
          </div>

          <div class="flex items-center justify-between gap-2 pt-1 text-[10px]">
            <span class="text-zinc-300 font-medium tabular-nums">${formatEur(totalEur)}</span>
            <span class="${isComplete ? 'text-emerald-400 font-semibold' : 'text-zinc-500'}">${
              isComplete ? 'Spielbereit' : target === 60 ? 'Duell' : 'Commander'
            }</span>
          </div>
        </div>

        <!-- Dezente Fortschrittslinie unten -->
        <div class="w-full h-[2px] bg-white/[0.06]">
          <div class="h-full ${isComplete ? 'bg-emerald-400' : 'bg-gold-400'} transition-all" style="width:${pct}%"></div>
        </div>
      </button>
    `;
  }).join('');

  const addCardHtml = `
    <button onclick="createNewDeck()" class="rounded-2xl border border-dashed border-white/12 hover:border-gold-400/40 bg-obsidian-900/45 hover:bg-obsidian-900/80 min-h-[196px] p-4 flex flex-col items-center justify-center gap-2 text-center transition active:scale-[0.98]">
      <div class="w-9 h-9 rounded-full bg-white/[0.05] border border-white/10 flex items-center justify-center text-zinc-300">
        <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 5v14M5 12h14"/></svg>
      </div>
      <div>
        <p class="text-xs font-semibold text-zinc-200">Neues Deck</p>
        <p class="text-[10px] text-zinc-500 mt-0.5">Leer starten</p>
      </div>
    </button>
  `;

  if (subEl) {
    subEl.textContent = `${totalDecks} Deck${totalDecks === 1 ? '' : 's'} · ${grandTotalCards} Karten`;
  }
  gridEl.innerHTML = cardsHtml + addCardHtml;
}

function renderDeckSwitcher() {
  const delBtn = document.getElementById('btn-delete-deck');
  if (delBtn) delBtn.classList.toggle('hidden', state.decks.length <= 1);
  if (resolveDeckViewMode() === 'grid') renderDeckHub();
}

// ==========================================
// DEMO-DATEN & RESET
// ==========================================
function loadDemoData() {
  state.collection = structuredClone(DEMO_CARDS);
  const demoDeck = createEmptyDeck('Liesa Aristocrats (Demo)', 'deck-demo-liesa');
  demoDeck.isDemo = true;
  demoDeck.commanderId = 'demo-liesa';
  demoDeck.cards = [
    { id: 'demo-toxic-deluge', qty: 1, tags: [] },
    { id: 'demo-blasphemous-edict', qty: 1, tags: [] },
    { id: 'demo-flooded-strand', qty: 1, tags: [] },
    { id: 'demo-argent-dais', qty: 1, tags: [] },
    { id: 'demo-hare-apparent', qty: 4, tags: [] }
  ];
  state.decks = [demoDeck];
  state.activeDeckId = demoDeck.id;
  saveState();
  renderAllViews();
  showToast('Demo-Sammlung geladen');
  switchTab('deck');
}

function resetApp() {
  state = makeDefaultState();
  simLibrary = [];
  simHand = [];
  saveState({ touchData: false });
  renderAllViews();
  showToast('Alle Daten zurückgesetzt');
}

// ==========================================
// KARTEN-DETAIL MODAL (INKL. MANUELLER ROLLEN-TAGS)
// ==========================================
function openCardModal(cardId, previewCommanderId = null) {
  const card = getCardById(cardId);
  if (!card) return;
  currentModalCardId = cardId;
  const deck = getActiveDeck();
  const modal = document.getElementById('card-modal');
  const activeCommanderId = previewCommanderId || deck.commanderId;
  const commander = activeCommanderId ? getCardById(activeCommanderId) : null;
  const profile = analyzeCardProfile(card);
  const syn = commander ? getSynergyInfo(card, commander) : { score: 0, isLegal: true, kind: 'none', reason: '', explanation: '' };
  const isIllegalColor = commander && !syn.isLegal;

  document.getElementById('modal-img').src = card.image;
  const largeImg = document.getElementById('modal-img-large');
  if (largeImg) largeImg.src = card.image;
  document.getElementById('modal-img-zoom')?.classList.add('hidden');

  // Dezente Karten-Atmosphäre im Modal-Header
  const modalArt = document.getElementById('modal-hero-art');
  const modalAura = document.getElementById('modal-hero-aura');
  if (modalArt) {
    const safeUrl = String(card.image || '').replace(/'/g, '%27').replace(/"/g, '%22');
    modalArt.style.backgroundImage = safeUrl ? `url('${safeUrl}')` : 'none';
  }
  if (modalAura) {
    modalAura.style.background = buildManaAuraGradient(card.color_identity);
  }

  document.getElementById('modal-title').textContent = card.name;
  document.getElementById('modal-type').textContent = card.type_line || '—';
  document.getElementById('modal-mana').innerHTML = renderManaPips(card.mana_cost);
  document.getElementById('modal-price').textContent = `${formatEur(card.price_eur)} · ${card.quantity}× im Bestand${allowsAnyNumber(card) ? ' · ∞ im Deck erlaubt' : ''}`;
  document.getElementById('modal-oracle').textContent = card.oracle_text || 'Kein Kartentext verfügbar.';

  const synBox = document.getElementById('modal-synergy-box');
  const warnBox = document.getElementById('modal-color-warning');
  const synHeading = document.getElementById('modal-synergy-heading');

  if (isIllegalColor) {
    synBox.classList.add('hidden');
    warnBox.classList.remove('hidden');
    document.getElementById('modal-color-warning-text').textContent =
      `Nicht spielbar mit ${commander.name.split(',')[0]}: Die Farbidentität passt nicht zur Farbe deines Commanders.`;
  } else if (commander && syn.score > 0) {
    warnBox.classList.add('hidden');
    synBox.classList.remove('hidden');
    if (synHeading) {
      synHeading.textContent = syn.kind === 'synergy' ? 'Commander-Synergie' : 'Deck-Staple';
    }
    document.getElementById('modal-synergy-stars').textContent = '★'.repeat(syn.score) + '☆'.repeat(3 - syn.score);
    document.getElementById('modal-synergy-reason').textContent = syn.reason;
    document.getElementById('modal-synergy-explanation').textContent = syn.explanation;
  } else {
    warnBox.classList.add('hidden');
    synBox.classList.add('hidden');
  }

  const tagsEl = document.getElementById('modal-tags');
  tagsEl.innerHTML = profile.tags.length > 0
    ? renderRoleChipsHtml(profile.tags)
    : `<span class="text-xs text-zinc-500">Keine spezifische Rolle erkannt.</span>`;

  // Manuelle Rollen-Markierung sauber IM Modal (statt unter jeder Deck-Zeile!)
  const deckEntry = deck.cards.find(e => e.id === card.id);
  const manualWrap = document.getElementById('modal-manual-tags-wrap');
  const manualEl = document.getElementById('modal-manual-tags');
  if (manualWrap && manualEl) {
    if (deckEntry) {
      manualWrap.classList.remove('hidden');
      const safeId = escapeAttr(card.id);
      manualEl.innerHTML = AVAILABLE_TAGS.map(tag => {
        const active = (deckEntry.tags || []).includes(tag);
        return `<button onclick="toggleCardTag('${safeId}', '${escapeAttr(tag)}')" class="px-2.5 py-1 rounded-lg text-[11px] font-medium border transition active:scale-95 ${
          active
            ? 'bg-zinc-100 border-zinc-100 text-obsidian-950 font-semibold'
            : 'bg-obsidian-950 border-white/10 text-zinc-400 hover:text-zinc-200'
        }">${escapeHtml(tag)}</button>`;
      }).join('');
    } else {
      manualWrap.classList.add('hidden');
    }
  }

  const isCmd = deck.commanderId === card.id;
  const inDeck = Boolean(deckEntry);
  const safeId = escapeAttr(card.id);
  const canAddMore = isBasicLand(card) || (allowsAnyNumber(card) && (!deckEntry || deckEntry.qty < (card.quantity || 1))) || !inDeck;

  document.getElementById('modal-actions').innerHTML = `
    ${isLegalCommander(card) && !isCmd
      ? `<button onclick="setCommander('${safeId}'); closeCardModal();" class="flex-1 py-2.5 rounded-xl bg-gold-400/15 border border-gold-400/35 text-gold-300 text-xs font-semibold active:scale-95">Als Commander</button>`
      : ''}
    ${isIllegalColor
      ? `<button disabled class="flex-1 py-2.5 rounded-xl bg-obsidian-850 border border-white/10 text-zinc-500 text-xs font-semibold cursor-not-allowed">Falsche Farbe</button>`
      : isCmd
        ? `<button disabled class="flex-1 py-2.5 rounded-xl bg-obsidian-850 border border-white/10 text-zinc-300 text-xs font-semibold">Aktiver Commander</button>`
        : inDeck && !canAddMore
          ? `<button onclick="removeFromDeck('${safeId}'); closeCardModal();" class="flex-1 py-2.5 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs font-semibold active:scale-95">Aus Deck entfernen</button>`
          : `<button onclick="addToDeck('${safeId}'); closeCardModal();" class="flex-1 py-2.5 rounded-xl bg-zinc-100 text-obsidian-950 text-xs font-bold active:scale-95">
              ${inDeck ? `+1 ins Deck (${deckEntry.qty}/${card.quantity})` : '+ Ins Deck'}
            </button>`}
  `;

  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeCardModal() {
  currentModalCardId = null;
  const modal = document.getElementById('card-modal');
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

function toggleModalCardZoom() {
  document.getElementById('modal-img-zoom')?.classList.toggle('hidden');
}

// ==========================================
// IN-DECK KARTEN-PICKER (KEIN HIN-UND-HER!)
// ==========================================
let pickerRoleFilter = 'all';
let pickerHideUsed = false;

function togglePickerHideUsed() {
  pickerHideUsed = !pickerHideUsed;
  renderDeckPicker();
}

function openDeckPicker(initialRole = 'all') {
  const modal = document.getElementById('deck-picker-modal');
  if (!modal) return;
  pickerRoleFilter = initialRole || 'all';
  const searchEl = document.getElementById('picker-search-input');
  if (searchEl) searchEl.value = '';
  renderDeckPicker();
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeDeckPicker() {
  const modal = document.getElementById('deck-picker-modal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

function setPickerRole(role) {
  pickerRoleFilter = role;
  renderDeckPicker();
}

let _pickerSearchTimer = null;
function debouncedRenderDeckPicker() {
  clearTimeout(_pickerSearchTimer);
  _pickerSearchTimer = setTimeout(() => renderDeckPicker(), 110);
}

let _pickerCandidates = [];
let _pickerRenderedCount = 0;
let _pickerObserver = null;
const PICKER_PAGE_SIZE = 60;

function renderPickerItemHtml(item, deckEntryMap) {
  const { card, syn, usage } = item;
  const entry = deckEntryMap.get(card.id);
  const safeId = escapeAttr(card.id);
  const roles = getCardDisplayRoles(card, entry?.tags || [], 2);
  const maxAllowed = isBasicLand(card) ? 99 : allowsAnyNumber(card) ? (card.quantity || 1) : 1;
  const isFull = Boolean(entry) && entry.qty >= maxAllowed;
  const usedBadge = usage.usedElsewhere > 0
    ? `<span class="role-chip role-neutral">${usage.allUsedElsewhere ? 'Belegt' : `${usage.freeCopies} frei`} · ${escapeHtml(usage.otherDeckNames[0])}</span>`
    : '';

  return `
    <div class="df-list-item df-card-inset rounded-xl p-2.5 flex items-center gap-2.5 ${usage.allUsedElsewhere ? 'opacity-45' : ''}">
      <img src="${escapeAttr(card.image)}" alt="" loading="lazy" decoding="async" onclick="openCardModal('${safeId}')"
        onerror="this.src='https://placehold.co/64x90/13151c/a1a1aa?text=MTG'"
        class="w-10 h-14 rounded-lg object-cover shrink-0 bg-obsidian-950 border border-white/10 cursor-pointer ${usage.allUsedElsewhere ? 'grayscale' : ''}" />
      <div class="min-w-0 flex-1 space-y-1 cursor-pointer" onclick="openCardModal('${safeId}')">
        <div class="flex items-center justify-between gap-2">
          <p class="text-xs font-semibold text-zinc-100 truncate">${escapeHtml(card.name)}</p>
          <div class="flex items-center gap-0.5 shrink-0">${renderManaPips(card.mana_cost)}</div>
        </div>
        <div class="flex items-center flex-wrap gap-1">
          ${usedBadge}
          ${syn.kind === 'synergy' && syn.score > 0 ? `<span class="role-chip role-synergy">${getRoleIconSvg('Synergie')}<span>Synergie ${'★'.repeat(syn.score)}</span></span>` : ''}
          ${renderRoleChipsHtml(roles)}
          ${allowsAnyNumber(card) ? `<span class="text-[10px] text-zinc-400 ml-0.5">∞ (${card.quantity}×)</span>` : ''}
        </div>
      </div>
      <div class="flex items-center gap-1 shrink-0">
        ${entry ? `<button onclick="removeFromDeck('${safeId}')" class="w-7 h-7 rounded-lg bg-obsidian-850 border border-white/10 text-zinc-300 text-xs font-bold active:scale-95">−</button>` : ''}
        ${isFull
          ? `<span class="px-2 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-semibold">Im Deck${entry.qty > 1 ? ` (${entry.qty})` : ''}</span>`
          : `<button onclick="addToDeck('${safeId}')" class="px-2.5 py-1.5 rounded-lg ${usage.allUsedElsewhere ? 'bg-obsidian-850 border border-white/15 text-zinc-300' : 'bg-zinc-100 text-obsidian-950'} text-[11px] font-bold active:scale-95">${entry ? `+1 (${entry.qty})` : '+ Deck'}</button>`}
      </div>
    </div>
  `;
}

function appendMorePickerCards() {
  const listEl = document.getElementById('picker-list-container');
  if (!listEl || _pickerRenderedCount >= _pickerCandidates.length) return;
  const oldSent = document.getElementById('picker-load-more');
  if (oldSent) oldSent.remove();

  const deck = getActiveDeck();
  const deckEntryMap = new Map(deck.cards.map(e => [e.id, e]));
  const slice = _pickerCandidates.slice(_pickerRenderedCount, _pickerRenderedCount + PICKER_PAGE_SIZE);
  _pickerRenderedCount += slice.length;

  listEl.insertAdjacentHTML('beforeend', slice.map(it => renderPickerItemHtml(it, deckEntryMap)).join(''));
  attachPickerSentinel(listEl);
}

function attachPickerSentinel(listEl) {
  if (_pickerObserver) { _pickerObserver.disconnect(); _pickerObserver = null; }
  const remaining = _pickerCandidates.length - _pickerRenderedCount;
  if (remaining <= 0) return;

  listEl.insertAdjacentHTML('beforeend', `
    <div id="picker-load-more" class="pt-1 text-center">
      <button onclick="appendMorePickerCards()" class="px-3.5 py-2 rounded-xl bg-obsidian-950 border border-white/10 text-[11px] font-semibold text-zinc-300 active:scale-95">
        Weitere ${Math.min(PICKER_PAGE_SIZE, remaining)} von ${remaining} Karten laden
      </button>
    </div>
  `);
  const sentinel = document.getElementById('picker-load-more');
  if (sentinel && typeof IntersectionObserver !== 'undefined') {
    _pickerObserver = new IntersectionObserver((entries) => {
      if (entries.some(e => e.isIntersecting)) appendMorePickerCards();
    }, { root: listEl, rootMargin: '180px' });
    _pickerObserver.observe(sentinel);
  }
}

function renderDeckPicker() {
  const listEl = document.getElementById('picker-list-container');
  const filtersEl = document.getElementById('picker-role-filters');
  const subtitleEl = document.getElementById('picker-subtitle');
  if (!listEl || !filtersEl) return;

  const deck = getActiveDeck();
  const commander = deck.commanderId ? getCardById(deck.commanderId) : null;
  const query = (document.getElementById('picker-search-input')?.value || '').trim().toLowerCase();

  if (subtitleEl) {
    subtitleEl.textContent = commander
      ? `Farblegale Karten für ${commander.name.split(',')[0]} · ${getDeckCount(deck)}/100 im Deck`
      : `Alle Karten aus deiner Sammlung · ${getDeckCount(deck)}/100 im Deck`;
  }

  const filterDefs = [
    { key: 'all', label: 'Alle' },
    { key: 'synergy', label: 'Top Synergie' },
    { key: 'Ramp', label: 'Ramp' },
    { key: 'Card Draw', label: 'Card Draw' },
    { key: 'Removal', label: 'Removal' },
    { key: 'lands', label: 'Länder' }
  ];

  filtersEl.innerHTML = filterDefs.map(f => `
    <button onclick="setPickerRole('${f.key}')" class="shrink-0 px-3 py-1.5 rounded-lg text-[11px] font-semibold border transition active:scale-95 ${
      pickerRoleFilter === f.key
        ? 'bg-zinc-100 border-zinc-100 text-obsidian-950'
        : 'bg-obsidian-950 border-white/10 text-zinc-400 hover:text-zinc-200'
    }">${f.label}</button>
  `).join('');

  const hideUsedBtn = document.getElementById('picker-hide-used-btn');
  if (hideUsedBtn) {
    hideUsedBtn.className = `shrink-0 px-2.5 py-1.5 rounded-lg text-[10px] font-semibold border transition active:scale-95 ${
      pickerHideUsed
        ? 'bg-zinc-100 border-zinc-100 text-obsidian-950'
        : 'bg-obsidian-950 border-white/10 text-zinc-400 hover:text-zinc-200'
    }`;
  }

  if (state.collection.length === 0) {
    listEl.innerHTML = `<p class="text-xs text-zinc-400 text-center py-6">Deine Sammlung ist noch leer. Importiere erst eine CSV oder lade die Demo-Daten.</p>`;
    return;
  }

  const usageIndex = buildDeckUsageIndex(deck.id);
  const deckEntryMap = new Map(deck.cards.map(e => [e.id, e]));

  const candidates = state.collection
    .filter(c => c.id !== deck.commanderId)
    .filter(c => !commander || isColorSubset(c.color_identity, commander.color_identity))
    .map(c => {
      const syn = commander ? getSynergyInfo(c, commander) : { score: 0, rawScore: 0, kind: 'none' };
      const profile = analyzeCardProfile(c);
      const usage = getCardDeckUsageFromIndex(c, usageIndex);
      return { card: c, syn, profile, usage };
    })
    .filter(({ card, syn, profile, usage }) => {
      if (pickerHideUsed && usage.allUsedElsewhere) return false;
      if (query) {
        if (!getCardSearchHay(card).includes(query)) return false;
      }
      if (pickerRoleFilter === 'synergy') return syn.kind === 'synergy' && syn.score >= 2;
      if (pickerRoleFilter === 'lands') return getPrimaryType(card.type_line) === 'Länder';
      if (pickerRoleFilter === 'Removal') return profile.roles.includes('Removal') || profile.roles.includes('Boardwipe');
      if (pickerRoleFilter === 'Ramp' || pickerRoleFilter === 'Card Draw') return profile.roles.includes(pickerRoleFilter);
      return true;
    })
    .sort((a, b) => {
      const aEntry = deckEntryMap.get(a.card.id);
      const bEntry = deckEntryMap.get(b.card.id);
      const aFull = Boolean(aEntry) && !isBasicLand(a.card) && !(allowsAnyNumber(a.card) && aEntry.qty < (a.card.quantity || 1));
      const bFull = Boolean(bEntry) && !isBasicLand(b.card) && !(allowsAnyNumber(b.card) && bEntry.qty < (b.card.quantity || 1));
      if (aFull !== bFull) return aFull ? 1 : -1;
      if (a.usage.allUsedElsewhere !== b.usage.allUsedElsewhere) return a.usage.allUsedElsewhere ? 1 : -1;
      if (a.syn.kind !== b.syn.kind) {
        const ord = { synergy: 3, staple: 2, none: 1, illegal: 0 };
        if (ord[b.syn.kind] !== ord[a.syn.kind]) return ord[b.syn.kind] - ord[a.syn.kind];
      }
      return (b.syn.rawScore - a.syn.rawScore) || (a.card.cmc - b.card.cmc);
    });

  if (candidates.length === 0) {
    listEl.innerHTML = `<p class="text-xs text-zinc-400 text-center py-6">Keine farblegalen Karten für diesen Filter in deiner Sammlung.</p>`;
    return;
  }

  _pickerCandidates = candidates;
  _pickerRenderedCount = Math.min(PICKER_PAGE_SIZE, candidates.length);
  listEl.innerHTML = candidates.slice(0, _pickerRenderedCount).map(it => renderPickerItemHtml(it, deckEntryMap)).join('');
  attachPickerSentinel(listEl);
}

// ==========================================
// FILTER & SAMMLUNG RENDERN
// ==========================================
function toggleFilter(key) {
  state.filters[key] = !state.filters[key];
  saveState({ touchData: false });
  renderCollection();
}

function toggleSortBySynergy() {
  state.filters.sortBySynergy = !state.filters.sortBySynergy;
  saveState({ touchData: false });
  renderCollection();
}

function setViewMode(mode) {
  state.viewMode = mode;
  saveState({ touchData: false });
  renderCollection();
}

let _collectionSearchTimer = null;
function debouncedRenderCollection() {
  clearTimeout(_collectionSearchTimer);
  _collectionSearchTimer = setTimeout(() => renderCollection(), 110);
}

let _collectionFiltered = [];
let _collectionRenderedCount = 0;
let _collectionObserver = null;
let _collectionRenderCtx = null;
const COLLECTION_PAGE_SIZE = 60;

function renderCollectionCardHtml(card, ctx) {
  const { activeDeck, commander, deckEntryMap, usageIndex, viewMode } = ctx;
  const deckEntry = deckEntryMap.get(card.id);
  const isCmd = activeDeck.commanderId === card.id;
  const inDeck = isCmd || Boolean(deckEntry);
  const syn = commander ? getSynergyInfo(card, commander) : { score: 0, isLegal: true, kind: 'none' };
  const isIllegal = commander && !syn.isLegal;
  const isDirectSyn = syn.kind === 'synergy' && syn.score > 0;
  const usage = getCardDeckUsageFromIndex(card, usageIndex);
  const isGreyedOut = isIllegal || usage.allUsedElsewhere;
  const safeId = escapeAttr(card.id);
  const safeName = escapeHtml(card.name);

  if (viewMode === 'grid') {
    return `
      <div onclick="openCardModal('${safeId}')" class="df-grid-item cursor-pointer df-card rounded-xl ${isDirectSyn && !usage.allUsedElsewhere ? 'border-gold-400/40' : ''} ${isGreyedOut ? 'opacity-45' : ''} overflow-hidden flex flex-col active:scale-[0.99] transition">
        <div class="relative aspect-[240/336] bg-obsidian-950">
          <img src="${escapeAttr(card.image)}" alt="${safeName}" loading="lazy" decoding="async"
            onerror="this.src='https://placehold.co/240x336/13151c/a1a1aa?text=${encodeURIComponent(card.name)}'"
            class="w-full h-full object-cover ${usage.allUsedElsewhere ? 'grayscale' : ''}" />
          ${isLegalCommander(card) ? `<span class="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-obsidian-950/90 border border-gold-400/40 text-gold-300 text-[9px] font-bold">CMD</span>` : ''}
          ${usage.allUsedElsewhere ? `<span class="absolute bottom-2 left-2 px-1.5 py-0.5 rounded bg-obsidian-950/90 border border-white/15 text-zinc-300 text-[9px] font-semibold max-w-[65%] truncate">In: ${escapeHtml(usage.otherDeckNames[0])}</span>` : ''}
          ${isDirectSyn ? `<span class="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-obsidian-950/90 border border-gold-400/40 text-gold-300 text-[9px] font-bold">${'★'.repeat(syn.score)}</span>` : ''}
          <span class="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-obsidian-950/85 text-zinc-200 text-[10px] font-semibold tabular-nums">${formatEur(card.price_eur)}</span>
        </div>
        <div class="p-2.5 flex-1 flex flex-col justify-between gap-2">
          <div>
            <p class="text-xs font-semibold leading-snug line-clamp-1">${safeName}</p>
            <div class="flex items-center gap-0.5 mt-1">${renderManaPips(card.mana_cost)}</div>
          </div>
          <div class="flex gap-1.5" onclick="event.stopPropagation()">
            ${isIllegal
              ? `<button disabled class="flex-1 py-1.5 rounded-lg bg-obsidian-850 text-zinc-500 text-[10px] font-semibold cursor-not-allowed">Falsche Farbe</button>`
              : `<button onclick="addToDeck('${safeId}')" class="flex-1 py-1.5 rounded-lg ${inDeck ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-300' : 'bg-zinc-100 text-obsidian-950'} text-[10px] font-bold active:scale-95">
                  ${isCmd ? 'Commander' : deckEntry ? `Im Deck (${deckEntry.qty})` : '+ Deck'}
                </button>`}
          </div>
        </div>
      </div>
    `;
  }

  const roles = getCardDisplayRoles(card, deckEntry?.tags || [], 2);
  return `
    <div onclick="openCardModal('${safeId}')" class="df-list-item df-list-row ${isDirectSyn && !usage.allUsedElsewhere ? 'is-synergy' : ''} cursor-pointer ${isGreyedOut ? 'opacity-45' : ''} px-3 py-2.5 flex items-center gap-3">
      <img src="${escapeAttr(card.image)}" alt="${safeName}" loading="lazy" decoding="async"
        onerror="this.src='https://placehold.co/96x134/13151c/a1a1aa?text=MTG'"
        class="w-10 h-[56px] rounded-md object-cover shrink-0 bg-obsidian-950 ring-1 ring-white/10 ${usage.allUsedElsewhere ? 'grayscale' : ''}" />
      <div class="min-w-0 flex-1 space-y-1">
        <div class="flex items-center justify-between gap-2">
          <p class="text-[13px] font-semibold text-zinc-100 truncate tracking-[-0.01em]">${safeName}</p>
          <div class="flex items-center gap-0.5 shrink-0">${renderManaPips(card.mana_cost)}</div>
        </div>
        <p class="text-[11px] text-zinc-500 truncate">${escapeHtml(card.type_line)} · ${card.quantity}× · <span class="text-zinc-300 tabular-nums">${formatEur(card.price_eur)}</span></p>
        <div class="flex items-center flex-wrap gap-1">
          ${usage.usedElsewhere > 0 ? `<span class="role-chip role-neutral">${usage.allUsedElsewhere ? 'Belegt' : `${usage.freeCopies} frei`} · ${escapeHtml(usage.otherDeckNames[0])}</span>` : ''}
          ${isDirectSyn ? `<span class="role-chip role-synergy">${getRoleIconSvg('Synergie')}<span>${'★'.repeat(syn.score)}</span></span>` : ''}
          ${renderRoleChipsHtml(roles)}
          ${isIllegal ? `<span class="role-chip role-removal">Falsche Farbe</span>` : ''}
        </div>
      </div>
      <div class="flex flex-col gap-1 shrink-0" onclick="event.stopPropagation()">
        ${isLegalCommander(card) && !isCmd
          ? `<button onclick="setCommander('${safeId}')" class="px-2.5 py-1 rounded-lg bg-gold-400/12 border border-gold-400/25 text-gold-300 text-[10px] font-semibold active:scale-95">CMD</button>`
          : ''}
        ${isIllegal
          ? `<button disabled class="px-2.5 py-1.5 rounded-lg bg-white/[0.04] text-zinc-500 text-[10px] font-medium cursor-not-allowed">Gesperrt</button>`
          : `<button onclick="addToDeck('${safeId}')" class="px-2.5 py-1.5 rounded-lg ${isCmd || deckEntry ? 'bg-white/[0.07] border border-white/10 text-zinc-200' : 'bg-zinc-100 text-obsidian-950'} text-[10px] font-bold active:scale-95">
              ${isCmd ? 'CMD' : deckEntry ? `${deckEntry.qty}×` : '+ Deck'}
            </button>`}
      </div>
    </div>
  `;
}

function appendMoreCollectionCards() {
  const container = document.getElementById('collection-container');
  if (!container || !_collectionRenderCtx || _collectionRenderedCount >= _collectionFiltered.length) return;
  const oldSent = document.getElementById('collection-load-more');
  if (oldSent) oldSent.remove();

  const slice = _collectionFiltered.slice(_collectionRenderedCount, _collectionRenderedCount + COLLECTION_PAGE_SIZE);
  _collectionRenderedCount += slice.length;
  container.insertAdjacentHTML('beforeend', slice.map(c => renderCollectionCardHtml(c, _collectionRenderCtx)).join(''));
  attachCollectionSentinel(container);
}

function attachCollectionSentinel(container) {
  if (_collectionObserver) { _collectionObserver.disconnect(); _collectionObserver = null; }
  const remaining = _collectionFiltered.length - _collectionRenderedCount;
  if (remaining <= 0) return;

  const spanClass = _collectionRenderCtx?.viewMode === 'grid' ? 'col-span-2 sm:col-span-3' : '';
  container.insertAdjacentHTML('beforeend', `
    <div id="collection-load-more" class="${spanClass} py-2 text-center">
      <button onclick="appendMoreCollectionCards()" class="px-4 py-2 rounded-xl bg-obsidian-900 border border-white/10 text-xs font-semibold text-zinc-300 active:scale-95">
        Weitere ${Math.min(COLLECTION_PAGE_SIZE, remaining)} von ${remaining} Karten laden
      </button>
    </div>
  `);
  const sentinel = document.getElementById('collection-load-more');
  if (sentinel && typeof IntersectionObserver !== 'undefined') {
    _collectionObserver = new IntersectionObserver((entries) => {
      if (entries.some(e => e.isIntersecting)) appendMoreCollectionCards();
    }, { rootMargin: '320px' });
    _collectionObserver.observe(sentinel);
  }
}

function renderCollection() {
  const container = document.getElementById('collection-container');
  const query = (document.getElementById('search-input')?.value || '').trim().toLowerCase();
  const activeDeck = getActiveDeck();
  const commander = activeDeck.commanderId ? getCardById(activeDeck.commanderId) : null;

  const chipStyle = (active) => `shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium border transition active:scale-95 ${
    active ? 'bg-zinc-100 border-zinc-100 text-obsidian-950 font-semibold' : 'bg-obsidian-900 border-white/10 text-zinc-300'
  }`;

  document.getElementById('filter-commander-btn').className = chipStyle(state.filters.onlyCommanders);
  document.getElementById('filter-identity-btn').className = chipStyle(state.filters.matchIdentity);
  const synBtn = document.getElementById('filter-synergy-btn');
  if (synBtn) synBtn.className = chipStyle(state.filters.onlySynergy);
  const sortSynBtn = document.getElementById('sort-synergy-btn');
  if (sortSynBtn) sortSynBtn.className = chipStyle(state.filters.sortBySynergy);

  document.getElementById('view-list-btn').className = `px-2.5 py-2 rounded-lg text-xs font-medium transition ${
    state.viewMode === 'list' ? 'bg-obsidian-800 text-zinc-100' : 'text-zinc-400'
  }`;
  document.getElementById('view-grid-btn').className = `px-2.5 py-2 rounded-lg text-xs font-medium transition ${
    state.viewMode === 'grid' ? 'bg-obsidian-800 text-zinc-100' : 'text-zinc-400'
  }`;

  if (state.collection.length === 0) {
    container.className = 'space-y-2.5';
    container.innerHTML = `
      <div class="df-card rounded-2xl p-8 text-center space-y-3">
        <h3 class="text-sm font-bold">Deine Sammlung ist noch leer</h3>
        <p class="text-xs text-zinc-400 max-w-xs mx-auto leading-relaxed">Importiere deine ManaBox-CSV oder lade die Demo-Sammlung zum Ausprobieren.</p>
        <div class="flex flex-col sm:flex-row gap-2 justify-center pt-1">
          <button onclick="loadDemoData()" class="px-4 py-2.5 rounded-xl bg-zinc-100 text-obsidian-950 text-xs font-bold active:scale-95 transition">Demo-Sammlung laden</button>
          <button onclick="switchTab('import')" class="px-4 py-2.5 rounded-xl bg-obsidian-850 border border-white/10 text-zinc-200 text-xs font-semibold active:scale-95 transition">CSV importieren</button>
        </div>
      </div>
    `;
    document.getElementById('identity-banner').classList.add('hidden');
    return;
  }

  const filtered = state.collection.filter(card => {
    if (state.filters.onlyCommanders && !isLegalCommander(card)) return false;
    if (state.filters.matchIdentity && commander) {
      if (!isColorSubset(card.color_identity, commander.color_identity)) return false;
    }
    if (state.filters.onlySynergy && commander) {
      const syn = getSynergyInfo(card, commander);
      if (!syn.isLegal || syn.score <= 0) return false;
    }
    if (query) {
      if (!getCardSearchHay(card).includes(query)) return false;
    }
    return true;
  });

  if (state.filters.sortBySynergy && commander) {
    const order = { synergy: 3, staple: 2, none: 1, illegal: 0 };
    filtered.sort((a, b) => {
      const synA = getSynergyInfo(a, commander);
      const synB = getSynergyInfo(b, commander);
      if (synA.isLegal !== synB.isLegal) return synA.isLegal ? -1 : 1;
      if (synA.kind !== synB.kind) {
        if (order[synB.kind] !== order[synA.kind]) return order[synB.kind] - order[synA.kind];
      }
      return (synB.rawScore - synA.rawScore) || ((b.price_eur || 0) - (a.price_eur || 0));
    });
  }

  const banner = document.getElementById('identity-banner');
  if (commander) {
    banner.classList.remove('hidden');
    const nameEl = document.getElementById('identity-deck-name');
    if (nameEl) nameEl.textContent = activeDeck.name;
    document.getElementById('identity-pips').innerHTML = renderIdentityPips(commander.color_identity);
    document.getElementById('collection-match-count').textContent = `${filtered.length} Treffer`;
  } else {
    banner.classList.add('hidden');
  }

  if (filtered.length === 0) {
    container.className = 'space-y-2';
    container.innerHTML = `<div class="df-card rounded-2xl p-6 text-center text-xs text-zinc-400">Keine Karten passen zu diesem Filter.</div>`;
    return;
  }

  const usageIndex = buildDeckUsageIndex(activeDeck.id);
  const deckEntryMap = new Map(activeDeck.cards.map(e => [e.id, e]));
  _collectionFiltered = filtered;
  _collectionRenderCtx = { activeDeck, commander, deckEntryMap, usageIndex, viewMode: state.viewMode };
  _collectionRenderedCount = Math.min(COLLECTION_PAGE_SIZE, filtered.length);

  container.className = state.viewMode === 'grid' ? 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3' : 'df-list-group';
  container.innerHTML = filtered.slice(0, _collectionRenderedCount).map(c => renderCollectionCardHtml(c, _collectionRenderCtx)).join('');
  attachCollectionSentinel(container);
}

// ==========================================
// DECK-BUILDER LOGIK (INKL. BESTANDS-LIMIT!)
// ==========================================
function setCommander(cardId) {
  const card = getCardById(cardId);
  if (!card) return;
  const deck = getActiveDeck();
  deck.commanderId = cardId;
  deck.cards = deck.cards.filter(e => e.id !== cardId);
  if (deck.name === 'Mein erstes Deck' || /^Neues Deck \d+$/.test(deck.name)) {
    deck.name = card.name.split(',')[0];
  }
  deckViewMode = 'detail';
  saveState();
  renderAllViews();
  showToast(`${card.name} als Commander gesetzt`);
}

function clearCommander() {
  const deck = getActiveDeck();
  deck.commanderId = null;
  saveState();
  renderAllViews();
  showToast('Commander entfernt');
}

function addToDeck(cardId) {
  const card = getCardById(cardId);
  if (!card) return;
  const deck = getActiveDeck();
  if (deck.commanderId === cardId) {
    showToast('Ist bereits dein Commander');
    return;
  }

  // 1) Strikte Farbidentität
  const commander = deck.commanderId ? getCardById(deck.commanderId) : null;
  if (commander && !isColorSubset(card.color_identity, commander.color_identity)) {
    showToast(`Falsche Farbidentität für ${commander.name.split(',')[0]}`);
    return;
  }

  const existing = deck.cards.find(e => e.id === cardId);
  if (existing) {
    // 2) Singleton-Regel
    if (!isBasicLand(card) && !allowsAnyNumber(card)) {
      showToast(`${card.name} ist schon 1× im Deck (Singleton-Regel)`);
      return;
    }
    // 3) Bestands-Limit für Nicht-Standardländer (z. B. Hare Apparent: max. so viele wie im Bestand!)
    if (!isBasicLand(card) && existing.qty >= (card.quantity || 1)) {
      showToast(`Maximal ${card.quantity}× im Bestand (bereits alle im Deck)`);
      return;
    }
    existing.qty += 1;
  } else {
    deck.cards.push({ id: cardId, qty: 1, tags: [] });
  }
  const usageBefore = getCardDeckUsage(card, deck.id);
  saveState();
  renderAllViews();
  if (usageBefore.allUsedElsewhere) {
    showToast(`${card.name} hinzugefügt (Hinweis: auch in „${usageBefore.otherDeckNames[0]}“)`);
  } else {
    showToast(`${card.name} hinzugefügt`);
  }
}

// ==========================================
// MANABOX DECK-IMPORT MODAL HANDLER
// ==========================================
function openDeckImportModal() {
  const modal = document.getElementById('deck-import-modal');
  if (!modal) return;
  const nameEl = document.getElementById('deck-import-name');
  const taEl = document.getElementById('deck-import-textarea');
  if (nameEl) nameEl.value = '';
  if (taEl) taEl.value = '';
  document.getElementById('deck-import-progress')?.classList.add('hidden');
  setDeckImportTab('csv');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeDeckImportModal() {
  const modal = document.getElementById('deck-import-modal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

function setDeckImportTab(tab) {
  const isCsv = tab !== 'text';
  document.getElementById('deck-imp-csv-btn')?.classList.toggle('active', isCsv);
  document.getElementById('deck-imp-text-btn')?.classList.toggle('active', !isCsv);
  document.getElementById('deck-imp-csv-pane')?.classList.toggle('hidden', !isCsv);
  document.getElementById('deck-imp-text-pane')?.classList.toggle('hidden', isCsv);
}

function updateDeckImportProgress(pct, text) {
  const wrap = document.getElementById('deck-import-progress');
  if (!wrap) return;
  wrap.classList.remove('hidden');
  const bar = document.getElementById('deck-import-bar');
  const pctEl = document.getElementById('deck-import-pct');
  const statusEl = document.getElementById('deck-import-status');
  if (bar) bar.style.width = `${pct}%`;
  if (pctEl) pctEl.textContent = `${pct}%`;
  if (statusEl) statusEl.textContent = text;
}

async function handleDeckCsvImport(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const nameInput = document.getElementById('deck-import-name')?.value?.trim() ||
    file.name.replace(/\.(?:csv|txt|dec|dek|mwdeck)$/i, '').replace(/[_-]+/g, ' ').trim();

  updateDeckImportProgress(10, 'Lese Deck-Datei...');
  try {
    const text = await file.text();
    const entries = parseDeckFileAuto(text);
    const res = await buildAndImportDeckFromEntries(entries, nameInput, updateDeckImportProgress);
    deckViewMode = 'detail';
    updateDeckImportProgress(100, `Deck „${res.deck.name}“ geladen!`);
    renderAllViews();
    closeDeckImportModal();
    switchTab('deck');
    showToast(`Deck „${res.deck.name}“ importiert (${res.totalCards} Karten · ${res.matchedFromCollection} aus Sammlung)`);
  } catch (err) {
    showToast(`Deck-Import fehlgeschlagen: ${err.message || 'Ungültige Datei'}`);
    document.getElementById('deck-import-progress')?.classList.add('hidden');
  } finally {
    event.target.value = '';
  }
}

async function handleDeckTextImport() {
  const text = document.getElementById('deck-import-textarea')?.value || '';
  const nameInput = document.getElementById('deck-import-name')?.value?.trim() || '';
  if (!text.trim()) {
    showToast('Bitte erst eine Deckliste einfügen');
    return;
  }

  updateDeckImportProgress(10, 'Lese Deckliste...');
  try {
    const entries = parsePlainDecklistText(text);
    const res = await buildAndImportDeckFromEntries(entries, nameInput, updateDeckImportProgress);
    deckViewMode = 'detail';
    updateDeckImportProgress(100, `Deck „${res.deck.name}“ geladen!`);
    renderAllViews();
    closeDeckImportModal();
    switchTab('deck');
    showToast(`Deck „${res.deck.name}“ importiert (${res.totalCards} Karten · ${res.matchedFromCollection} aus Sammlung)`);
  } catch (err) {
    showToast(`Deck-Import fehlgeschlagen: ${err.message || 'Ungültige Liste'}`);
    document.getElementById('deck-import-progress')?.classList.add('hidden');
  }
}

function removeFromDeck(cardId) {
  const deck = getActiveDeck();
  const idx = deck.cards.findIndex(e => e.id === cardId);
  if (idx === -1) return;
  if (deck.cards[idx].qty > 1) {
    deck.cards[idx].qty -= 1;
  } else {
    deck.cards.splice(idx, 1);
  }
  saveState();
  renderAllViews();
}

function removeIllegalCardsFromDeck() {
  const deck = getActiveDeck();
  const commander = deck.commanderId ? getCardById(deck.commanderId) : null;
  if (!commander) return;
  const before = deck.cards.length;
  deck.cards = deck.cards.filter(entry => {
    const card = getCardById(entry.id);
    return card && isColorSubset(card.color_identity, commander.color_identity);
  });
  const removed = before - deck.cards.length;
  if (removed > 0) {
    saveState();
    renderAllViews();
    showToast(`${removed} Karte(n) mit falscher Farbe entfernt`);
  }
}

function toggleCardTag(cardId, tag) {
  const deck = getActiveDeck();
  const entry = deck.cards.find(e => e.id === cardId);
  if (!entry) return;
  if (!entry.tags) entry.tags = [];
  if (entry.tags.includes(tag)) {
    entry.tags = entry.tags.filter(t => t !== tag);
  } else {
    entry.tags.push(tag);
  }
  saveState();
  renderAllViews();
  if (currentModalCardId === cardId) {
    openCardModal(cardId);
  }
}

function copyAIPrompt() {
  if (state.collection.length === 0) {
    showToast('Bitte erst Karten importieren oder Demo laden');
    return;
  }
  const prompt = buildAIPrompt(getActiveDeckContext());
  copyTextToClipboard(prompt, 'KI-Prompt kopiert – einfach in den Chat einfügen');
}

function openDeckDoctorFromDeck() {
  setAnalysisSubTab('doctor');
  switchTab('analysis');
}

function renderDeck() {
  const hubView = document.getElementById('deck-hub-view');
  const detailView = document.getElementById('deck-detail-view');
  const delBtn = document.getElementById('btn-delete-deck');
  const diffBtn = document.getElementById('btn-deck-diff');
  if (delBtn) delBtn.classList.toggle('hidden', state.decks.length <= 1);
  if (diffBtn) diffBtn.classList.toggle('hidden', state.decks.length <= 1);

  const mode = resolveDeckViewMode();
  if (hubView && detailView) {
    hubView.classList.toggle('hidden', mode !== 'grid');
    detailView.classList.toggle('hidden', mode === 'grid');
  }

  // Performance: im Deck-Grid kein schweres Deck-Doktor-Audit ausführen!
  if (mode === 'grid') {
    renderDeckHub();
    return;
  }

  const deck = getActiveDeck();
  const cmdContent = document.getElementById('deck-commander-content');
  const clearBtn = document.getElementById('btn-clear-commander');
  const guideWrap = document.getElementById('deck-guide-wrapper');
  const cmd = deck.commanderId ? getCardById(deck.commanderId) : null;
  const audit = runDeckAudit(getActiveDeckContext());
  const targetSize = getDeckTargetSize(deck);
  const colors = inferDeckColorsFast(deck, cmd);

  const heroBackdrop = document.getElementById('deck-hero-backdrop');
  const heroArt = document.getElementById('deck-hero-art');
  const heroAura = document.getElementById('deck-hero-aura');
  const artworkUrl = pickDeckArtworkUrl(deck, cmd);

  if (heroBackdrop && heroArt && heroAura) {
    if (artworkUrl) {
      const safeArt = String(artworkUrl).replace(/'/g, '%27').replace(/"/g, '%22');
      heroArt.style.backgroundImage = `url('${safeArt}')`;
      heroAura.style.background = buildManaAuraGradient(colors);
      heroBackdrop.classList.remove('opacity-0');
      heroBackdrop.classList.add('opacity-100');
    } else {
      heroBackdrop.classList.add('opacity-0');
      heroBackdrop.classList.remove('opacity-100');
    }
  }

  // Einheitlicher Deck-Titel-Header innerhalb der Hero-Karte
  const deckHeaderHtml = `
    <div class="flex items-start justify-between gap-2 pb-2.5 border-b border-white/[0.07]">
      <div class="min-w-0">
        <h2 onclick="toggleDeckRenameBar()" class="font-display text-base font-bold text-zinc-50 leading-tight truncate cursor-pointer hover:text-gold-300 transition">${escapeHtml(deck.name)}</h2>
        <p class="text-[11px] text-zinc-400 mt-0.5">${cmd ? 'Commander-Deck' : targetSize === 60 ? '60-Karten Blitz-Duell' : 'Deck ohne Commander'}</p>
      </div>
      <div class="flex items-center gap-0.5 shrink-0 pt-0.5">${renderIdentityPips(colors)}</div>
    </div>
  `;

  if (cmd) {
    clearBtn?.classList.remove('hidden');
    const statsLabel = formatCardStats(cmd);
    cmdContent.innerHTML = `
      <div class="space-y-3">
        ${deckHeaderHtml}
        <div class="flex items-center gap-3 cursor-pointer" onclick="openCardModal('${escapeAttr(cmd.id)}')">
          <img src="${escapeAttr(cmd.image)}" alt="${escapeHtml(cmd.name)}"
            onerror="this.src='https://placehold.co/120x168/13151c/d4a853?text=CMD'"
            class="w-12 h-[67px] rounded-lg object-cover ring-1 ring-gold-400/40 shrink-0 bg-obsidian-950" />
          <div class="min-w-0 space-y-1">
            <p class="text-[13px] font-bold leading-tight text-zinc-100 truncate">${escapeHtml(cmd.name)}</p>
            <p class="text-[11px] text-zinc-400 truncate">${escapeHtml(cmd.type_line)}</p>
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="flex items-center gap-0.5">${renderManaPips(cmd.mana_cost)}</span>
              ${statsLabel ? `<span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-obsidian-950/90 border border-white/10 text-zinc-300">${escapeHtml(statsLabel)}</span>` : ''}
              <span class="text-[11px] font-medium text-zinc-300 tabular-nums">${formatEur(cmd.price_eur)}</span>
            </div>
          </div>
        </div>
      </div>
    `;

    const guide = getCommanderGuide(cmd);
    if (guide && guideWrap) {
      guideWrap.classList.remove('hidden');
      document.getElementById('deck-guide-archetype').textContent = `${guide.archetype} · ${guide.difficulty}`;
      document.getElementById('deck-guide-chevron').textContent = deckGuideOpen ? 'Weniger ▴' : 'Details ▾';
      const contentEl = document.getElementById('deck-guide-content');
      contentEl.classList.toggle('hidden', !deckGuideOpen);
      contentEl.innerHTML = `
        <p class="text-xs text-zinc-300 leading-relaxed">${escapeHtml(guide.plan)}</p>
        ${guide.phases ? `
          <div class="df-card-inset rounded-xl p-2.5 space-y-1 text-[11px] text-zinc-300">
            <p><strong class="text-zinc-100">Early:</strong> ${escapeHtml(guide.phases.early.replace(/^Zug 1–3:\s*/i, ''))}</p>
            <p><strong class="text-zinc-100">Mid:</strong> ${escapeHtml(guide.phases.mid.replace(/^Zug 4–6:\s*/i, ''))}</p>
            <p><strong class="text-gold-300">Wincon:</strong> ${escapeHtml(guide.phases.late.replace(/^Wincon:\s*/i, ''))}</p>
          </div>
        ` : ''}
        <div class="flex flex-wrap gap-1">
          ${guide.focus.map(f => `<span class="role-chip role-neutral">${escapeHtml(f)}</span>`).join('')}
        </div>
      `;
    }
  } else {
    clearBtn?.classList.add('hidden');
    if (guideWrap) guideWrap.classList.add('hidden');
    cmdContent.innerHTML = `
      <div class="space-y-3">
        ${deckHeaderHtml}
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <p class="text-xs text-zinc-400">Wähle einen Commander oder baue frei weiter.</p>
          <button onclick="openCommanderFinder()" class="px-3 py-1.5 rounded-lg bg-gold-400/15 border border-gold-400/35 text-gold-300 text-xs font-semibold active:scale-95">
            Commander wählen
          </button>
        </div>
      </div>
    `;
  }

  // Fortschritt, Gesamtwert & Health-Pill
  const count = getDeckCount(deck);
  let totalEur = cmd ? (Number(cmd.price_eur) || 0) : 0;
  for (const entry of (deck.cards || [])) {
    const c = getCardById(entry.id);
    if (c) totalEur += (Number(c.price_eur) || 0) * (entry.qty || 1);
  }
  const pct = Math.min(100, Math.round((count / Math.max(1, targetSize)) * 100));
  document.getElementById('deck-progress-text').textContent = `${count} / ${targetSize}`;
  const eurEl = document.getElementById('deck-total-eur');
  if (eurEl) eurEl.textContent = `· ${formatEur(totalEur)}`;
  document.getElementById('deck-progress-bar').style.width = `${pct}%`;

  const healthPill = document.getElementById('deck-health-pill');
  if (healthPill) {
    healthPill.className = `text-[11px] font-semibold hover:underline transition ${audit.scoreTone}`;
    healthPill.textContent = `Doktor: ${audit.score}/100 →`;
  }

  // Illegale Karten Hinweis (nur bei Bedarf)
  const illegalAlert = document.getElementById('deck-illegal-alert');
  const illegalText = document.getElementById('deck-illegal-text');
  if (illegalAlert && illegalText) {
    if (audit.illegalCards.length > 0) {
      illegalAlert.classList.remove('hidden');
      illegalText.textContent = `${audit.illegalCards.length} Karte(n) mit falscher Farbidentität im Deck`;
    } else {
      illegalAlert.classList.add('hidden');
    }
  }

  // Wants Tab Badge
  const wantsBtn = document.getElementById('deck-sub-wants-btn');
  if (wantsBtn) {
    wantsBtn.textContent = deck.wants.length > 0 ? `Merkliste (${deck.wants.length})` : 'Merkliste (Wants)';
  }

  renderDeckChecklistCompact(audit);
  renderDeckBorrowedOverview(deck);
  renderWantsList();

  // Desktop Visual Board Toolbar (Karten-Board vs. Liste + Gruppierung nach Typ / Rolle / Kurve)
  const displayMode = typeof resolveDeckDisplayMode === 'function' ? resolveDeckDisplayMode() : 'list';
  const toolbarEl = document.getElementById('deck-view-toolbar');
  if (toolbarEl && typeof setDeckDisplayMode === 'function') {
    const grp = typeof desktopBoardState !== 'undefined' ? desktopBoardState.groupBy : 'type';
    const trayOn = typeof desktopBoardState !== 'undefined' ? desktopBoardState.trayOpen : true;
    const pill = (active) => `px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
      active ? 'bg-zinc-100 text-obsidian-950' : 'text-zinc-400 hover:text-zinc-200'
    }`;
    toolbarEl.innerHTML = `
      ${displayMode === 'board' ? `
        <div class="inline-flex items-center p-0.5 rounded-xl bg-obsidian-900 border border-white/[0.08]">
          <button onclick="setDeckBoardGroupBy('type')" class="${pill(grp === 'type')}">Typ</button>
          <button onclick="setDeckBoardGroupBy('role')" class="${pill(grp === 'role')}">Rolle</button>
          <button onclick="setDeckBoardGroupBy('cmc')" class="${pill(grp === 'cmc')}">Kurve</button>
        </div>
        <button onclick="toggleStudioTray()" class="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold transition ${
          trayOn ? 'bg-gold-400/12 border-gold-400/35 text-gold-300' : 'bg-obsidian-900 border-white/[0.08] text-zinc-400 hover:text-zinc-200'
        }">
          <span>Sammlung ${trayOn ? 'ausblenden' : 'einblenden'}</span>
        </button>
      ` : ''}
      <div class="inline-flex items-center p-0.5 rounded-xl bg-obsidian-900 border border-white/[0.08]">
        <button onclick="setDeckDisplayMode('board')" class="${pill(displayMode === 'board')}">Karten-Board</button>
        <button onclick="setDeckDisplayMode('list')" class="${pill(displayMode === 'list')}">Liste</button>
      </div>
    `;
  }

  // Wenn Karten-Board aktiv ist -> Archidekt/Moxfield Visual Stacks mit Drag & Drop rendern!
  if (displayMode === 'board' && typeof renderDeckVisualBoard === 'function') {
    renderDeckVisualBoard(deck, cmd);
    return;
  }

  // Gruppierte Deckliste mit ruhigen iOS-Hairline-Listen (.df-list-group / .df-list-row)
  const listContainer = document.getElementById('deck-list-container');
  if (deck.cards.length === 0) {
    listContainer.innerHTML = `
      <div class="df-card rounded-2xl p-6 text-center space-y-2">
        <p class="text-xs text-zinc-400">Noch keine Karten in diesem Deck.</p>
        <p class="text-[11px] text-zinc-500">Tippe oben auf <strong>Karten aus Sammlung hinzufügen</strong> oder eine Kategorie wie Ramp / Removal.</p>
      </div>
    `;
    return;
  }

  const groupOrder = ['Kreaturen', 'Spontanzauber & Hexereien', 'Artefakte & Verzauberungen', 'Sonstige', 'Länder'];
  const groups = new Map(groupOrder.map(g => [g, []]));

  deck.cards.forEach(entry => {
    const card = getCardById(entry.id);
    if (!card) return;
    const g = getPrimaryType(card.type_line);
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push({ entry, card });
  });

  const sectionsHtml = [];
  for (const [groupName, rows] of groups.entries()) {
    if (rows.length === 0) continue;
    rows.sort((a, b) => (a.card.cmc - b.card.cmc) || a.card.name.localeCompare(b.card.name));
    const groupQty = rows.reduce((s, r) => s + r.entry.qty, 0);

    const rowsHtml = rows.map(({ entry, card }) => {
      const safeId = escapeAttr(card.id);
      const isIllegal = cmd && !isColorSubset(card.color_identity, cmd.color_identity);
      const roles = getCardDisplayRoles(card, entry.tags || [], 2);
      const canAddMore = isBasicLand(card) || (allowsAnyNumber(card) && entry.qty < (card.quantity || 1));

      return `
        <div class="df-list-item df-list-row ${isIllegal ? 'bg-red-500/[0.06]' : ''} px-3 py-2 flex items-center gap-2.5">
          <img src="${escapeAttr(card.image)}" alt="" loading="lazy" decoding="async" onclick="openCardModal('${safeId}')"
            onerror="this.src='https://placehold.co/56x78/13151c/a1a1aa?text=MTG'"
            class="w-8 h-11 rounded-md object-cover shrink-0 bg-obsidian-950 ring-1 ring-white/10 cursor-pointer" />
          <div class="w-6 text-center text-xs font-bold tabular-nums text-zinc-300 shrink-0">${entry.qty}×</div>
          <div class="min-w-0 flex-1 space-y-1 cursor-pointer" onclick="openCardModal('${safeId}')">
            <div class="flex items-center justify-between gap-2">
              <p class="text-[12.5px] font-semibold text-zinc-100 truncate tracking-[-0.01em]">${escapeHtml(card.name)}</p>
              <div class="flex items-center gap-0.5 shrink-0">${renderManaPips(card.mana_cost)}</div>
            </div>
            <div class="flex items-center flex-wrap gap-1">
              ${isIllegal ? `<span class="role-chip role-removal">Falsche Farbe</span>` : ''}
              ${renderRoleChipsHtml(roles)}
              ${allowsAnyNumber(card) ? `<span class="text-[10px] text-zinc-500">∞ max ${card.quantity}×</span>` : ''}
              <span class="text-[10px] text-zinc-500 ml-auto tabular-nums">${formatEur(card.price_eur * entry.qty)}</span>
            </div>
          </div>
          <div class="flex items-center gap-1 shrink-0">
            ${canAddMore ? `<button onclick="addToDeck('${safeId}')" class="w-7 h-7 rounded-lg bg-white/[0.05] border border-white/10 text-zinc-200 text-xs font-bold flex items-center justify-center active:scale-95">+</button>` : ''}
            <button onclick="removeFromDeck('${safeId}')" class="w-7 h-7 rounded-lg bg-white/[0.05] border border-white/10 text-zinc-400 hover:text-red-300 text-xs font-bold flex items-center justify-center active:scale-95">−</button>
          </div>
        </div>
      `;
    }).join('');

    sectionsHtml.push(`
      <div class="space-y-1.5">
        <div class="flex items-center justify-between px-1">
          <h3 class="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">${groupName}</h3>
          <span class="text-[11px] text-zinc-500 tabular-nums">${groupQty}</span>
        </div>
        <div class="df-list-group">${rowsHtml}</div>
      </div>
    `);
  }

  listContainer.innerHTML = sectionsHtml.join('');
}

function exportDecklist() {
  const deck = getActiveDeck();
  const lines = [];
  const cmd = deck.commanderId ? getCardById(deck.commanderId) : null;
  if (cmd) lines.push(`1 ${cmd.name} *CMDR*`);
  deck.cards.forEach(entry => {
    const card = getCardById(entry.id);
    if (card) lines.push(`${entry.qty} ${card.name}`);
  });

  if (lines.length === 0) {
    showToast('Deck ist noch leer');
    return;
  }
  copyTextToClipboard(lines.join('\n'), 'Deckliste kopiert');
}

// ==========================================
// INTERAKTIVE STAPLE-LEISTE (TIPP → PICKER!)
// ==========================================
function getDeckItemsWithCommander() {
  const deck = getActiveDeck();
  const items = [];
  if (deck.commanderId) {
    const cmd = getCardById(deck.commanderId);
    if (cmd) items.push({ card: cmd, qty: 1, tags: ['Commander'] });
  }
  deck.cards.forEach(entry => {
    const card = getCardById(entry.id);
    if (card) items.push({ card, qty: entry.qty || 1, tags: entry.tags || [] });
  });
  return items;
}

function computeStapleStats(audit = runDeckAudit(getActiveDeckContext())) {
  const { lands, ramp, draw, totalRemoval } = audit.stats;
  const { landMin, landMax } = audit.targets;
  return [
    { key: 'lands', pickerKey: 'lands', label: 'Länder', current: lands, min: landMin, max: landMax },
    { key: 'ramp', pickerKey: 'Ramp', label: 'Ramp', current: ramp, min: 10, max: 13 },
    { key: 'draw', pickerKey: 'Card Draw', label: 'Draw', current: draw, min: 10, max: 13 },
    { key: 'removal', pickerKey: 'Removal', label: 'Removal', current: totalRemoval, min: 10, max: 14 }
  ];
}

function renderDeckChecklistCompact(audit = runDeckAudit(getActiveDeckContext())) {
  const el = document.getElementById('deck-checklist-compact');
  if (!el) return;
  const stats = computeStapleStats(audit);
  const iconTone = {
    lands: 'text-zinc-400',
    ramp: 'text-emerald-400/80',
    draw: 'text-blue-400/80',
    removal: 'text-red-400/80'
  };
  el.innerHTML = stats.map(s => {
    const tooHigh = s.current > s.max + 2;
    const ok = s.current >= s.min && !tooHigh;
    const toneClass = tooHigh ? 'text-amber-300' : ok ? 'text-emerald-400' : 'text-zinc-200';
    const borderClass = tooHigh ? 'border-amber-400/35' : ok ? 'border-emerald-500/30' : 'border-white/[0.08]';
    const icon = getRoleIconSvg(s.label, `w-3 h-3 shrink-0 ${iconTone[s.key] || 'text-zinc-400'}`);
    return `
      <button onclick="openDeckPicker('${s.pickerKey}')" class="df-card-inset rounded-xl border ${borderClass} px-2 py-2 text-left active:scale-95 transition hover:border-white/20">
        <p class="text-[10px] text-zinc-400 truncate flex items-center gap-1">${icon}<span>${s.label}</span></p>
        <p class="text-xs font-bold tabular-nums ${toneClass} mt-0.5">${s.current}<span class="text-zinc-500 font-normal">/${s.min}</span></p>
      </button>
    `;
  }).join('');
}

// ==========================================
// STARTHAND-SIMULATOR ("TESTZUG")
// ==========================================
function openHandSimulatorFromDeck() {
  setAnalysisSubTab('sim');
  switchTab('analysis');
  drawOpeningHand();
}

function buildShuffledLibrary() {
  const deck = getActiveDeck();
  const lib = [];
  deck.cards.forEach(entry => {
    const card = getCardById(entry.id);
    if (!card) return;
    for (let i = 0; i < (entry.qty || 1); i++) lib.push(card);
  });
  for (let i = lib.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [lib[i], lib[j]] = [lib[j], lib[i]];
  }
  return lib;
}

function drawOpeningHand() {
  simLibrary = buildShuffledLibrary();
  if (simLibrary.length === 0) {
    simHand = [];
    renderHandSimulator();
    showToast('Bitte erst Karten ins Deck legen');
    return;
  }
  const drawCount = Math.min(7, simLibrary.length);
  simHand = simLibrary.splice(0, drawCount);
  renderHandSimulator();
}

function drawOneMoreCard() {
  if (simHand.length === 0) {
    drawOpeningHand();
    return;
  }
  if (simLibrary.length === 0) {
    showToast('Bibliothek ist leer');
    return;
  }
  simHand.push(simLibrary.shift());
  renderHandSimulator();
}

function renderHandSimulator() {
  const container = document.getElementById('hand-cards-container');
  const evalBox = document.getElementById('hand-eval-box');
  if (!container || !evalBox) return;

  if (simHand.length === 0) {
    evalBox.classList.add('hidden');
    container.innerHTML = `<p class="text-xs text-zinc-500 col-span-full">Tippe auf <strong>Neue Hand</strong>, um eine Test-Starthand zu ziehen.</p>`;
    return;
  }

  const lands = simHand.filter(c => getPrimaryType(c.type_line) === 'Länder').length;
  const earlySpells = simHand.filter(c => getPrimaryType(c.type_line) !== 'Länder' && (c.cmc || 0) <= 3).length;

  let tip = 'Solide Starthand';
  let tipClass = 'text-emerald-400';
  if (lands <= 1) {
    tip = 'Zu wenig Länder – Mulligan erwägen';
    tipClass = 'text-red-300';
  } else if (lands >= 5) {
    tip = 'Sehr viele Länder – eventuell zu langsam';
    tipClass = 'text-amber-300';
  } else if (earlySpells === 0) {
    tip = 'Gute Länder, aber keine frühen Plays (≤ 3 Mana)';
    tipClass = 'text-amber-300';
  }

  evalBox.classList.remove('hidden');
  evalBox.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <span><strong>${simHand.length} Karten</strong> · ${lands} Länder · ${earlySpells} Spells (≤3 Mana)</span>
      <span class="font-semibold ${tipClass}">${tip}</span>
    </div>
  `;

  container.innerHTML = simHand.map(card => {
    const isLand = getPrimaryType(card.type_line) === 'Länder';
    const safeId = escapeAttr(card.id);
    return `
      <button onclick="openCardModal('${safeId}')" class="df-card-inset px-2.5 py-2 rounded-xl border ${isLand ? 'border-emerald-500/25' : 'border-white/[0.08]'} text-left flex items-center gap-2.5 active:scale-95 transition">
        <img src="${escapeAttr(card.image)}" alt="" onerror="this.src='https://placehold.co/48x67/13151c/a1a1aa?text=MTG'" class="w-8 h-11 rounded object-cover bg-obsidian-900 shrink-0" />
        <div class="min-w-0">
          <p class="text-xs font-semibold text-zinc-100 truncate">${escapeHtml(card.name)}</p>
          <div class="flex items-center gap-0.5 mt-0.5">${isLand ? '<span class="text-[10px] font-medium text-emerald-400">Land</span>' : renderManaPips(card.mana_cost)}</div>
        </div>
      </button>
    `;
  }).join('');
}

// ==========================================
// MERKLISTE (WANTS)
// ==========================================
function addWantCard() {
  const deck = getActiveDeck();
  const input = document.getElementById('want-input');
  const val = (input?.value || '').trim();
  if (!val) return;
  if (!deck.wants.includes(val)) {
    deck.wants.unshift(val);
    saveState();
    renderDeck();
    showToast(`${val} gemerkt`);
  }
  input.value = '';
}

function removeWantCard(index) {
  const deck = getActiveDeck();
  deck.wants.splice(index, 1);
  saveState();
  renderDeck();
}

function copyWantsList() {
  const deck = getActiveDeck();
  if (!deck.wants || deck.wants.length === 0) {
    showToast('Merkliste ist noch leer');
    return;
  }
  const text = deck.wants.map(w => `1 ${w}`).join('\n');
  copyTextToClipboard(text, 'Merkliste kopiert');
}

const wantsPriceCache = new Map();
let _wantsPriceBusy = false;

function getCardmarketSearchUrl(cardName) {
  return `https://www.cardmarket.com/en/Magic/Products/Search?searchString=${encodeURIComponent(String(cardName || '').trim())}`;
}

function lookupWantPriceEur(name) {
  const key = String(name || '').trim().toLowerCase();
  if (!key) return null;
  if (wantsPriceCache.has(key)) return wantsPriceCache.get(key);
  if (typeof aiSwipeState !== 'undefined' && aiSwipeState.scryfallCache?.has(key)) {
    const p = aiSwipeState.scryfallCache.get(key)?.price_eur;
    if (p > 0) return p;
  }
  const owned = (state.collection || []).find(c => (c.name || '').toLowerCase() === key);
  if (owned && owned.price_eur > 0) return owned.price_eur;
  return null;
}

async function fetchWantsPricesFromScryfall() {
  const deck = getActiveDeck();
  const names = (deck.wants || []).map(w => String(w || '').trim()).filter(Boolean);
  if (names.length === 0) {
    showToast('Merkliste ist noch leer');
    return;
  }
  if (_wantsPriceBusy) return;
  _wantsPriceBusy = true;
  const btn = document.getElementById('btn-wants-prices');
  if (btn) btn.textContent = 'Lädt…';

  try {
    const missing = [...new Set(names)].filter(n => lookupWantPriceEur(n) === null);
    for (let i = 0; i < missing.length; i += 70) {
      const chunk = missing.slice(i, i + 70);
      const resp = await fetch('https://api.scryfall.com/cards/collection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifiers: chunk.map(name => ({ name })) })
      });
      if (!resp.ok) continue;
      const data = await resp.json();
      (data.data || []).forEach(sc => {
        const eur = parseFloat(sc.prices?.eur || sc.prices?.eur_foil || '0') || 0;
        if (eur > 0) wantsPriceCache.set(sc.name.toLowerCase(), eur);
      });
    }
    showToast('Merklisten-Preise aktualisiert');
  } catch (e) {
    showToast('Konnte Preise gerade nicht laden');
  } finally {
    _wantsPriceBusy = false;
    if (btn) btn.textContent = 'Preise';
    renderWantsList();
  }
}

function renderWantsList() {
  const deck = getActiveDeck();
  const container = document.getElementById('wants-list-container');
  const estEl = document.getElementById('wants-total-estimate');
  if (!container) return;

  if (!deck.wants || deck.wants.length === 0) {
    if (estEl) estEl.textContent = 'Vorgemerkte Karten für dieses Deck';
    container.innerHTML = `<p class="text-xs text-zinc-500 py-2">Noch keine Karten für dieses Deck vorgemerkt.</p>`;
    return;
  }

  let knownSum = 0;
  let knownCount = 0;
  const rows = deck.wants.map((name, idx) => {
    const eur = lookupWantPriceEur(name);
    if (eur !== null) {
      knownSum += eur;
      knownCount++;
    }
    const cmUrl = getCardmarketSearchUrl(name);
    return `
      <div class="df-list-row flex items-center justify-between gap-2 px-3 py-2.5">
        <div class="min-w-0 flex-1">
          <p class="text-xs font-medium text-zinc-100 truncate">${escapeHtml(name)}</p>
          ${eur !== null ? `<p class="text-[10px] text-zinc-500 tabular-nums mt-0.5">ca. ${formatEur(eur)}</p>` : ''}
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <a href="${escapeAttr(cmUrl)}" target="_blank" rel="noopener noreferrer" class="px-2 py-1 rounded-md bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-[10px] font-medium text-zinc-300 transition">
            Cardmarket ↗
          </a>
          <button onclick="removeWantCard(${idx})" aria-label="Entfernen" class="w-6 h-6 rounded-md text-zinc-500 hover:text-red-400 text-xs font-bold flex items-center justify-center active:scale-95">✕</button>
        </div>
      </div>
    `;
  }).join('');

  if (estEl) {
    estEl.textContent = knownCount > 0
      ? `${deck.wants.length} Karten · geschätzt ca. ${formatEur(knownSum)}${knownCount < deck.wants.length ? ` (${knownCount}/${deck.wants.length} bepreist)` : ''}`
      : `${deck.wants.length} vorgemerkte Karten · Tippe auf „Preise“ für Wert-Schätzung`;
  }

  container.innerHTML = `<div class="df-list-group">${rows}</div>`;
}

// ==========================================
// AUS ANDEREM DECK LEIHEN-ÜBERSICHT (NUR BEI ÜBERSCHNEIDUNG!)
// ==========================================
function renderDeckBorrowedOverview(deck) {
  const wrap = document.getElementById('deck-borrowed-alert');
  const sumEl = document.getElementById('deck-borrowed-summary');
  const bodyEl = document.getElementById('deck-borrowed-body');
  if (!wrap || !sumEl || !bodyEl) return;

  if (!deck || state.decks.length <= 1) {
    wrap.classList.add('hidden');
    return;
  }

  const usageIndex = buildDeckUsageIndex(deck.id);
  const byOtherDeck = new Map(); // deckName -> [{ card, neededQty }]
  let totalBorrowedCards = 0;

  const checkCard = (card, qtyInThisDeck) => {
    if (!card || isBasicLand(card)) return;
    const usage = getCardDeckUsageFromIndex(card, usageIndex);
    if (usage.usedElsewhere <= 0) return;
    // Nur echte physische Engpässe anzeigen (wenn Besitz < Summe aus diesem Deck + anderen Decks)
    const owned = Math.max(1, card.quantity || 1);
    const shortage = (qtyInThisDeck + usage.usedElsewhere) - owned;
    if (shortage <= 0) return;
    totalBorrowedCards++;
    const sourceName = usage.otherDeckNames[0] || 'Anderes Deck';
    if (!byOtherDeck.has(sourceName)) byOtherDeck.set(sourceName, []);
    byOtherDeck.get(sourceName).push({ card, qty: Math.min(qtyInThisDeck, shortage), allSources: usage.otherDeckNames });
  };

  if (deck.commanderId) checkCard(getCardById(deck.commanderId), 1);
  (deck.cards || []).forEach(e => checkCard(getCardById(e.id), e.qty || 1));

  if (totalBorrowedCards === 0) {
    wrap.classList.add('hidden');
    return;
  }

  wrap.classList.remove('hidden');
  sumEl.textContent = `${totalBorrowedCards} Karte${totalBorrowedCards === 1 ? '' : 'n'} zum Spielen aus anderem Deck umstecken`;

  const sections = [];
  for (const [otherName, list] of byOtherDeck.entries()) {
    list.sort((a, b) => a.card.name.localeCompare(b.card.name));
    sections.push(`
      <div class="space-y-1">
        <p class="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Aus „${escapeHtml(otherName)}“ leihen (${list.length})</p>
        <div class="df-list-group">
          ${list.map(({ card, qty }) => `
            <button onclick="openCardModal('${escapeAttr(card.id)}')" class="df-list-row w-full px-2.5 py-2 flex items-center justify-between gap-2 text-left">
              <span class="text-xs text-zinc-200 truncate"><span class="text-zinc-500 tabular-nums mr-1.5">${qty}×</span>${escapeHtml(card.name)}</span>
              <span class="flex items-center gap-0.5 shrink-0 scale-90">${renderManaPips(card.mana_cost)}</span>
            </button>
          `).join('')}
        </div>
      </div>
    `);
  }
  bodyEl.innerHTML = sections.join('');
}

// ==========================================
// UMBAULISTE (V1 VS. V2 PAPIERKARTEN-DIFF ZUM ABHAKEN!)
// ==========================================
const deckDiffState = {
  baseDeckId: null,
  targetDeckId: null,
  checkedKeys: new Set()
};

function guessComparisonDeckId(activeDeck) {
  const others = (state.decks || []).filter(d => d.id !== activeDeck.id);
  if (others.length === 0) return null;
  const baseStem = String(activeDeck.name || '').replace(/\s+v\d+$/i, '').trim().toLowerCase();
  const sameStem = others.find(d => String(d.name || '').replace(/\s+v\d+$/i, '').trim().toLowerCase() === baseStem);
  if (sameStem) return sameStem.id;
  if (activeDeck.commanderId) {
    const sameCmd = others.find(d => d.commanderId === activeDeck.commanderId);
    if (sameCmd) return sameCmd.id;
  }
  return others[0].id;
}

function openDeckDiffModal(compareDeckId = null) {
  const modal = document.getElementById('deck-diff-modal');
  if (!modal) return;
  if (state.decks.length < 2) {
    showToast('Lege erst ein zweites Deck (z. B. v2) zum Vergleichen an');
    return;
  }
  const active = getActiveDeck();
  deckDiffState.targetDeckId = active.id;
  deckDiffState.baseDeckId = compareDeckId || guessComparisonDeckId(active);
  deckDiffState.checkedKeys.clear();
  renderDeckDiffModal();
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeDeckDiffModal() {
  const modal = document.getElementById('deck-diff-modal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

function selectDeckDiffBase(deckId) {
  deckDiffState.baseDeckId = deckId;
  deckDiffState.checkedKeys.clear();
  renderDeckDiffModal();
}

function swapDeckDiffDirection() {
  const tmp = deckDiffState.baseDeckId;
  deckDiffState.baseDeckId = deckDiffState.targetDeckId;
  deckDiffState.targetDeckId = tmp;
  deckDiffState.checkedKeys.clear();
  renderDeckDiffModal();
}

function toggleDeckDiffCheck(key) {
  if (deckDiffState.checkedKeys.has(key)) deckDiffState.checkedKeys.delete(key);
  else deckDiffState.checkedKeys.add(key);
  renderDeckDiffModal();
}

function resetDeckDiffChecks() {
  deckDiffState.checkedKeys.clear();
  renderDeckDiffModal();
}

function computeDeckDiff(baseDeck, targetDeck) {
  const toMap = (d) => {
    const m = new Map();
    if (d?.commanderId) m.set(d.commanderId, (m.get(d.commanderId) || 0) + 1);
    (d?.cards || []).forEach(e => m.set(e.id, (m.get(e.id) || 0) + (e.qty || 1)));
    return m;
  };
  const baseMap = toMap(baseDeck);
  const targetMap = toMap(targetDeck);
  const allIds = new Set([...baseMap.keys(), ...targetMap.keys()]);

  const takeOut = [];
  const putIn = [];

  allIds.forEach(id => {
    const bQty = baseMap.get(id) || 0;
    const tQty = targetMap.get(id) || 0;
    if (bQty === tQty) return;
    const card = getCardById(id);
    if (!card) return;
    if (bQty > tQty) takeOut.push({ card, qty: bQty - tQty, key: `out:${id}` });
    else putIn.push({ card, qty: tQty - bQty, key: `in:${id}` });
  });

  takeOut.sort((a, b) => a.card.name.localeCompare(b.card.name));
  putIn.sort((a, b) => a.card.name.localeCompare(b.card.name));
  return { takeOut, putIn };
}

function renderDeckDiffModal() {
  const body = document.getElementById('deck-diff-modal-body');
  const sub = document.getElementById('deck-diff-subtitle');
  if (!body) return;

  const baseDeck = state.decks.find(d => d.id === deckDiffState.baseDeckId) || state.decks[0];
  const targetDeck = state.decks.find(d => d.id === deckDiffState.targetDeckId) || getActiveDeck();
  const { takeOut, putIn } = computeDeckDiff(baseDeck, targetDeck);
  const totalSteps = takeOut.length + putIn.length;
  const doneSteps = [...takeOut, ...putIn].filter(x => deckDiffState.checkedKeys.has(x.key)).length;
  const pct = totalSteps > 0 ? Math.round((doneSteps / totalSteps) * 100) : 100;

  // Andere Decks prüfen, falls eine neue Karte physisch woanders steckt
  const otherUsageIndex = buildDeckUsageIndex(targetDeck.id);

  if (sub) sub.textContent = `Umbau von „${baseDeck.name}“ → „${targetDeck.name}“`;

  const otherOptions = state.decks
    .filter(d => d.id !== targetDeck.id)
    .map(d => `<option value="${escapeAttr(d.id)}" ${d.id === baseDeck.id ? 'selected' : ''}>${escapeHtml(d.name)} (${getDeckCount(d)})</option>`)
    .join('');

  const renderRows = (rows, isOut) => {
    if (rows.length === 0) return `<p class="text-[11px] text-zinc-500 px-1">Keine Karten in dieser Liste.</p>`;
    return `
      <div class="df-list-group">
        ${rows.map(({ card, qty, key }) => {
          const checked = deckDiffState.checkedKeys.has(key);
          const usage = !isOut && !isBasicLand(card) ? getCardDeckUsageFromIndex(card, otherUsageIndex) : null;
          const otherDecksWithoutBase = usage ? usage.otherDeckNames.filter(n => n !== baseDeck.name) : [];
          return `
            <button onclick="toggleDeckDiffCheck('${escapeAttr(key)}')" class="df-list-row w-full px-3 py-2.5 flex items-center justify-between gap-2.5 text-left transition ${checked ? 'opacity-45' : ''}">
              <div class="flex items-center gap-2.5 min-w-0">
                <span class="w-5 h-5 rounded-md border flex items-center justify-center text-[11px] font-bold shrink-0 ${
                  checked
                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                    : isOut ? 'border-red-500/35 text-transparent' : 'border-emerald-500/35 text-transparent'
                }">✓</span>
                <div class="min-w-0">
                  <p class="text-xs font-medium text-zinc-100 truncate ${checked ? 'line-through' : ''}">
                    <span class="tabular-nums text-zinc-400 mr-1">${qty}×</span>${escapeHtml(card.name)}
                  </p>
                  ${otherDecksWithoutBase.length > 0 ? `<p class="text-[10px] text-gold-300/85 truncate">Steckt aktuell in „${escapeHtml(otherDecksWithoutBase[0])}“</p>` : ''}
                </div>
              </div>
              <span class="flex items-center gap-0.5 shrink-0 scale-90">${renderManaPips(card.mana_cost)}</span>
            </button>
          `;
        }).join('')}
      </div>
    `;
  };

  body.innerHTML = `
    <div class="df-card-inset rounded-xl p-3 space-y-2">
      <div class="flex items-center gap-2">
        <div class="flex-1 min-w-0">
          <p class="text-[10px] uppercase tracking-wider text-zinc-500 mb-1">Ausgangsdeck (bisher in Hüllen)</p>
          <select onchange="selectDeckDiffBase(this.value)" class="w-full px-2.5 py-1.5 rounded-lg bg-obsidian-950 border border-white/10 text-xs text-zinc-100 focus:outline-none">
            ${otherOptions}
          </select>
        </div>
        <button onclick="swapDeckDiffDirection()" title="Richtung tauschen" class="mt-4 w-8 h-8 rounded-lg bg-obsidian-850 border border-white/10 text-zinc-300 text-xs font-bold shrink-0 active:scale-95">⇄</button>
      </div>
      <p class="text-[11px] text-zinc-400">Zieldeck: <strong class="text-zinc-100">${escapeHtml(targetDeck.name)}</strong></p>
    </div>

    ${totalSteps === 0 ? `
      <div class="df-card-inset rounded-xl p-5 text-center text-xs text-zinc-400">
        Beide Decks enthalten exakt dieselben Karten – kein Umbau nötig.
      </div>
    ` : `
      <div class="space-y-1.5">
        <div class="flex items-center justify-between text-[11px]">
          <span class="text-zinc-300 font-semibold tabular-nums">${doneSteps} / ${totalSteps} erledigt</span>
          ${doneSteps > 0 ? `<button onclick="resetDeckDiffChecks()" class="text-zinc-400 hover:text-zinc-200 underline underline-offset-2">Zurücksetzen</button>` : ''}
        </div>
        <div class="w-full h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
          <div class="h-full ${doneSteps === totalSteps ? 'bg-emerald-400' : 'bg-gold-400'} transition-all duration-300" style="width:${pct}%"></div>
        </div>
      </div>

      <div class="space-y-1.5">
        <h4 class="text-[11px] font-semibold uppercase tracking-wider text-red-300/90 px-0.5">Aus den Hüllen nehmen (${takeOut.reduce((s, r) => s + r.qty, 0)})</h4>
        ${renderRows(takeOut, true)}
      </div>

      <div class="space-y-1.5">
        <h4 class="text-[11px] font-semibold uppercase tracking-wider text-emerald-300/90 px-0.5">Aus dem Ordner holen (${putIn.reduce((s, r) => s + r.qty, 0)})</h4>
        ${renderRows(putIn, false)}
      </div>
    `}
  `;
}

function toggleMatchupPanel() {
  state.matchupExpanded = !state.matchupExpanded;
  saveState({ touchData: false });
  renderAnalysis();
}

// ==========================================
// DECK-DOKTOR & ANALYSE RENDERN
// ==========================================
function renderDeckDoctor(audit) {
  const scoreBadge = document.getElementById('doctor-score-badge');
  const findingsEl = document.getElementById('doctor-findings-container');
  const cutsWrap = document.getElementById('doctor-cuts-section');
  const cutsEl = document.getElementById('doctor-cuts-container');
  const upgWrap = document.getElementById('doctor-upgrades-section');
  const upgEl = document.getElementById('doctor-upgrades-container');
  if (!scoreBadge || !findingsEl) return;

  scoreBadge.className = `shrink-0 px-2.5 py-1 rounded-lg bg-obsidian-950 border border-white/10 text-xs font-bold tabular-nums ${audit.scoreTone}`;
  scoreBadge.textContent = `${audit.score} / 100 · ${audit.scoreLabel}`;

  if (audit.findings.length === 0) {
    findingsEl.innerHTML = `
      <div class="rounded-xl bg-emerald-500/10 border border-emerald-500/25 p-3 text-xs text-emerald-200">
        Keine offensichtlichen Schwachstellen erkannt – dein Deck wirkt rund und ausgewogen.
      </div>
    `;
  } else {
    const styles = {
      error: 'bg-red-500/[0.08] border-red-500/30 text-red-200',
      warn: 'bg-amber-500/[0.08] border-amber-400/30 text-amber-100',
      info: 'bg-white/[0.03] border-white/10 text-zinc-200'
    };

    findingsEl.innerHTML = audit.findings.map(f => `
      <div class="rounded-xl border p-3 space-y-1 ${styles[f.severity] || styles.info}">
        <div class="flex items-start justify-between gap-2">
          <p class="text-xs font-semibold leading-snug">${escapeHtml(f.title)}</p>
          <span class="shrink-0 text-[9px] uppercase tracking-wider font-semibold opacity-70">${escapeHtml(f.category)}</span>
        </div>
        <p class="text-[11px] opacity-80 leading-relaxed">${escapeHtml(f.detail)}</p>
        ${f.action === 'fixIllegal' ? `
          <button onclick="removeIllegalCardsFromDeck()" class="mt-1.5 px-3 py-1.5 rounded-lg bg-red-500/20 border border-red-400/40 text-red-100 text-[11px] font-semibold active:scale-95 transition">
            Alle illegalen Karten entfernen
          </button>
        ` : ''}
      </div>
    `).join('');
  }

  // Cut-Kandidaten
  if (cutsWrap && cutsEl) {
    if (audit.cutCandidates.length === 0) {
      cutsWrap.classList.add('hidden');
    } else {
      cutsWrap.classList.remove('hidden');
      cutsEl.innerHTML = audit.cutCandidates.map(item => {
        const safeId = escapeAttr(item.card.id);
        return `
          <div class="df-card-inset rounded-xl p-2.5 flex items-center gap-2.5">
            <img src="${escapeAttr(item.card.image)}" alt="" onclick="openCardModal('${safeId}')"
              onerror="this.src='https://placehold.co/48x67/13151c/a1a1aa?text=MTG'"
              class="w-9 h-12 rounded-lg object-cover bg-obsidian-900 shrink-0 cursor-pointer" />
            <div class="min-w-0 flex-1 space-y-0.5 cursor-pointer" onclick="openCardModal('${safeId}')">
              <div class="flex items-center gap-1.5 flex-wrap">
                <p class="text-xs font-semibold text-zinc-100 truncate">${escapeHtml(item.card.name)}</p>
                <span class="role-chip role-removal">${escapeHtml(item.badge.replace(/^[^\wÄÖÜäöüß]+/, '').trim())}</span>
              </div>
              <p class="text-[11px] text-zinc-400 leading-snug">${escapeHtml(item.reason)}</p>
            </div>
            <button onclick="removeFromDeck('${safeId}')" class="px-2.5 py-1.5 rounded-lg bg-red-500/15 border border-red-500/30 text-red-300 text-[10px] font-semibold shrink-0 active:scale-95 transition">
              Raus
            </button>
          </div>
        `;
      }).join('');
    }
  }

  // Sammlungs-Empfehlungen
  if (upgWrap && upgEl) {
    if (audit.upgradeSuggestions.length === 0) {
      upgWrap.classList.add('hidden');
    } else {
      upgWrap.classList.remove('hidden');
      upgEl.innerHTML = audit.upgradeSuggestions.map(item => {
        const safeId = escapeAttr(item.card.id);
        return `
          <div class="df-card-inset rounded-xl p-2.5 flex items-center gap-2.5">
            <img src="${escapeAttr(item.card.image)}" alt="" onclick="openCardModal('${safeId}')"
              onerror="this.src='https://placehold.co/48x67/13151c/a1a1aa?text=MTG'"
              class="w-9 h-12 rounded-lg object-cover bg-obsidian-900 shrink-0 cursor-pointer" />
            <div class="min-w-0 flex-1 space-y-0.5 cursor-pointer" onclick="openCardModal('${safeId}')">
              <div class="flex items-center gap-1.5 flex-wrap">
                <p class="text-xs font-semibold text-zinc-100 truncate">${escapeHtml(item.card.name)}</p>
                <span class="role-chip role-ramp">${escapeHtml(item.badge.replace(/^[^\wÄÖÜäöüß]+/, '').trim())}</span>
              </div>
              <p class="text-[11px] text-zinc-400 leading-snug">${escapeHtml(item.reason)}</p>
            </div>
            <button onclick="addToDeck('${safeId}')" class="px-2.5 py-1.5 rounded-lg bg-zinc-100 text-obsidian-950 text-[10px] font-bold shrink-0 active:scale-95 transition">
              + Rein
            </button>
          </div>
        `;
      }).join('');
    }
  }

  // Stärken/Schwächen & Matchup-Profil
  const matchupCounts = document.getElementById('doctor-matchup-counts');
  const matchupChev = document.getElementById('doctor-matchup-chevron');
  const matchupBody = document.getElementById('doctor-matchup-body');
  if (matchupCounts && matchupChev && matchupBody) {
    const m = audit.matchups;
    matchupChev.textContent = state.matchupExpanded ? 'Ausblenden ▴' : 'Anzeigen ▾';
    matchupBody.classList.toggle('hidden', !state.matchupExpanded);

    if (!m || !m.ready) {
      matchupCounts.textContent = 'Zu wenig Karten';
      matchupBody.innerHTML = `<p class="text-[11px] text-zinc-400">${escapeHtml(m?.summary || 'Füge mehr Karten hinzu.')}</p>`;
    } else {
      matchupCounts.textContent = `${m.strengths.length} Stärken · ${m.weaknesses.length} Schwächen`;
      const strengthsHtml = m.strengths.length > 0
        ? m.strengths.map(s => `
            <div class="rounded-xl bg-emerald-500/[0.08] border border-emerald-500/20 p-2.5 space-y-0.5">
              <p class="text-[11px] font-semibold text-emerald-300">Stark gegen: ${escapeHtml(s.target)}</p>
              <p class="text-[11px] text-zinc-300 leading-snug">${escapeHtml(s.reason)}</p>
            </div>
          `).join('')
        : `<p class="text-[11px] text-zinc-500">Noch keine ausgeprägten Matchup-Stärken erkannt.</p>`;

      const weaknessesHtml = m.weaknesses.length > 0
        ? m.weaknesses.map(w => `
            <div class="rounded-xl bg-amber-500/[0.08] border border-amber-400/25 p-2.5 space-y-1">
              <p class="text-[11px] font-semibold text-amber-200">Anfällig gegen: ${escapeHtml(w.target)}</p>
              <p class="text-[11px] text-zinc-300 leading-snug">${escapeHtml(w.reason)}</p>
              <p class="text-[10px] text-zinc-400 leading-snug">Tipp: ${escapeHtml(w.tip)}</p>
            </div>
          `).join('')
        : `<p class="text-[11px] text-emerald-300">Keine groben Matchup-Lücken erkannt.</p>`;

      matchupBody.innerHTML = `
        <p class="text-[10px] text-zinc-500">${escapeHtml(m.summary)}</p>
        <div class="space-y-1.5">${strengthsHtml}</div>
        <div class="space-y-1.5">${weaknessesHtml}</div>
      `;
    }
  }
}

function toggleAnalysisDeckPicker() {
  document.getElementById('analysis-deck-picker-menu')?.classList.toggle('hidden');
}

function selectDeckInAnalysis(deckId) {
  if (!deckId || !state.decks.some(d => d.id === deckId)) return;
  state.activeDeckId = deckId;
  simLibrary = [];
  simHand = [];
  saveState({ touchData: false });
  document.getElementById('analysis-deck-picker-menu')?.classList.add('hidden');
  renderAllViews();
}

function renderAnalysisActiveDeckBar(deck) {
  const bar = document.getElementById('analysis-active-deck-bar');
  if (!bar || !deck) return;

  const cmd = deck.commanderId ? getCardById(deck.commanderId) : null;
  const count = getDeckCount(deck);
  const target = getDeckTargetSize(deck);
  const colors = inferDeckColorsFast(deck, cmd);
  const hasMultiple = state.decks.length > 1;
  const artUrl = pickDeckArtworkUrl(deck, cmd);
  const sub = cmd ? cmd.name.split(',')[0] : target === 60 ? '60-Karten Duell' : 'Kein Commander';

  const menuItems = hasMultiple ? state.decks.map(d => {
    const isAct = d.id === deck.id;
    const dCmd = d.commanderId ? getCardById(d.commanderId) : null;
    const dCount = getDeckCount(d);
    const dTarget = getDeckTargetSize(d);
    const dCols = inferDeckColorsFast(d, dCmd);
    return `
      <button onclick="selectDeckInAnalysis('${escapeAttr(d.id)}')" class="df-list-row w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left transition ${isAct ? 'bg-white/[0.04]' : ''}">
        <div class="flex items-center gap-2 min-w-0">
          <span class="w-1.5 h-1.5 rounded-full shrink-0 ${isAct ? 'bg-gold-400' : 'bg-transparent'}"></span>
          <div class="min-w-0">
            <p class="text-xs font-semibold ${isAct ? 'text-zinc-50' : 'text-zinc-300'} truncate">${escapeHtml(d.name)}</p>
            <p class="text-[10px] text-zinc-500 truncate">${escapeHtml(dCmd ? dCmd.name.split(',')[0] : dTarget === 60 ? '60-Karten Duell' : 'Kein Commander')}</p>
          </div>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <span class="flex items-center gap-0.5 scale-90">${renderIdentityPips(dCols)}</span>
          <span class="text-[11px] text-zinc-400 tabular-nums">${dCount}/${dTarget}</span>
        </div>
      </button>
    `;
  }).join('') : '';

  bar.innerHTML = `
    <div class="space-y-1.5">
      <div ${hasMultiple ? 'onclick="toggleAnalysisDeckPicker()"' : `onclick="openDeckDetail('${escapeAttr(deck.id)}'); switchTab('deck');"`} class="df-card rounded-xl px-3 py-2.5 flex items-center justify-between gap-2.5 cursor-pointer active:scale-[0.99] transition">
        <div class="flex items-center gap-2.5 min-w-0">
          ${artUrl
            ? `<img src="${escapeAttr(artUrl)}" alt="" class="w-9 h-9 rounded-lg object-cover shrink-0 bg-obsidian-950 ring-1 ring-white/10" style="object-position:center 22%;" />`
            : `<div class="w-9 h-9 rounded-lg bg-obsidian-950 border border-white/10 shrink-0 flex items-center justify-center"><span class="flex items-center gap-0.5 scale-75">${renderIdentityPips(colors)}</span></div>`}
          <div class="min-w-0">
            <div class="flex items-center gap-1.5">
              <span class="text-[10px] uppercase tracking-wider font-semibold text-zinc-500">Aktives Deck</span>
              <span class="text-[10px] text-zinc-500 tabular-nums">· ${count}/${target}</span>
            </div>
            <p class="text-[13px] font-bold text-zinc-100 truncate leading-tight">${escapeHtml(deck.name)}</p>
            <p class="text-[11px] text-zinc-400 truncate">${escapeHtml(sub)}</p>
          </div>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <span class="flex items-center gap-0.5 scale-90">${renderIdentityPips(colors)}</span>
          ${hasMultiple ? `
            <span class="px-2 py-1 rounded-lg bg-white/[0.05] border border-white/10 text-[10px] font-semibold text-zinc-300">Wechseln ▾</span>
          ` : ''}
        </div>
      </div>
      ${hasMultiple ? `<div id="analysis-deck-picker-menu" class="hidden df-list-group">${menuItems}</div>` : ''}
    </div>
  `;
}

function renderAnalysis() {
  const deck = getActiveDeck();
  renderAnalysisActiveDeckBar(deck);
  const items = getDeckItemsWithCommander();
  const audit = runDeckAudit(getActiveDeckContext());

  let totalValue = 0;
  let nonLandCount = 0;
  let totalCmc = 0;
  const curve = [0, 0, 0, 0, 0, 0, 0, 0];
  const types = {
    'Kreaturen': 0,
    'Spontanzauber & Hexereien': 0,
    'Artefakte & Verzauberungen': 0,
    'Länder': 0,
    'Sonstige': 0
  };
  const colorPips = { W: 0, U: 0, B: 0, R: 0, G: 0 };
  const colorLands = { W: 0, U: 0, B: 0, R: 0, G: 0 };

  items.forEach(({ card, qty }) => {
    totalValue += (card.price_eur || 0) * qty;
    const pType = getPrimaryType(card.type_line);
    types[pType] = (types[pType] || 0) + qty;

    if (pType !== 'Länder') {
      nonLandCount += qty;
      totalCmc += (card.cmc || 0) * qty;
      const bucket = Math.min(7, Math.max(0, Math.round(card.cmc || 0)));
      curve[bucket] += qty;

      const matches = (card.mana_cost || '').match(/\{[^}]+\}/g) || [];
      matches.forEach(sym => {
        ['W', 'U', 'B', 'R', 'G'].forEach(c => {
          if (sym.includes(c)) colorPips[c] += qty;
        });
      });
    } else {
      const text = `${card.oracle_text || ''} ${card.type_line || ''}`.toLowerCase();
      const produces = new Set(card.color_identity || []);
      if (text.includes('plains')) produces.add('W');
      if (text.includes('island')) produces.add('U');
      if (text.includes('swamp')) produces.add('B');
      if (text.includes('mountain')) produces.add('R');
      if (text.includes('forest')) produces.add('G');
      produces.forEach(c => {
        if (colorLands[c] !== undefined) colorLands[c] += qty;
      });
    }
  });

  document.getElementById('analysis-total-value').textContent = formatEur(totalValue);
  const avgCmc = nonLandCount > 0 ? (totalCmc / nonLandCount) : 0;
  document.getElementById('analysis-avg-cmc').textContent = avgCmc.toFixed(1).replace('.', ',');

  renderDeckDoctor(audit);

  // Ausführliche Staple-Balance
  const checklistEl = document.getElementById('analysis-checklist-container');
  if (checklistEl) {
    const stats = computeStapleStats(audit);
    checklistEl.innerHTML = stats.map(s => {
      const pct = Math.min(100, Math.round((s.current / s.min) * 100));
      const tooHigh = s.current > s.max + 2;
      const ok = s.current >= s.min && !tooHigh;
      const missing = Math.max(0, s.min - s.current);
      const statusMsg = tooHigh
        ? `· ~${s.current - s.max} zu viel`
        : ok
          ? '· Erreicht'
          : `· Noch ~${missing}`;
      return `
        <div class="space-y-1">
          <div class="flex items-center justify-between text-xs">
            <span class="font-medium text-zinc-200">${s.label}</span>
            <span class="tabular-nums ${tooHigh ? 'text-amber-300 font-semibold' : ok ? 'text-emerald-400 font-semibold' : 'text-zinc-400'}">
              ${s.current} / ${s.min}${s.key === 'lands' ? `–${s.max}` : ''} ${statusMsg}
            </span>
          </div>
          <div class="w-full h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
            <div class="h-full ${ok ? 'bg-emerald-400' : 'bg-gold-400'} transition-all duration-300" style="width: ${pct}%"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  // Mana-Farben
  const colorDistEl = document.getElementById('color-distribution-container');
  if (colorDistEl) {
    const totalPips = Object.values(colorPips).reduce((a, b) => a + b, 0);
    const totalLandSources = Object.values(colorLands).reduce((a, b) => a + b, 0);
    const activeColors = ['W', 'U', 'B', 'R', 'G'].filter(c => colorPips[c] > 0 || colorLands[c] > 0);

    if (activeColors.length === 0) {
      colorDistEl.innerHTML = `<p class="text-xs text-zinc-500">Noch keine farbigen Karten oder Länder im Deck.</p>`;
    } else {
      colorDistEl.innerHTML = activeColors.map(c => {
        const pipPct = totalPips > 0 ? Math.round((colorPips[c] / totalPips) * 100) : 0;
        const landPct = totalLandSources > 0 ? Math.round((colorLands[c] / totalLandSources) * 100) : 0;
        return `
          <div class="space-y-1">
            <div class="flex items-center justify-between text-xs">
              <span class="flex items-center gap-1.5 font-medium text-zinc-200">
                <span class="mana-pip pip-${c}">${c}</span> ${COLOR_NAMES_DE[c]}
              </span>
              <span class="text-[11px] text-zinc-400 tabular-nums">${pipPct}% Pips · ${landPct}% Länder</span>
            </div>
            <div class="space-y-1">
              <div class="w-full h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                <div class="h-full bg-blue-400 transition-all duration-300" style="width: ${pipPct}%"></div>
              </div>
              <div class="w-full h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                <div class="h-full bg-emerald-400 transition-all duration-300" style="width: ${landPct}%"></div>
              </div>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  // Standardländer-Rechner
  const basicRecEl = document.getElementById('basic-land-recommendation');
  if (basicRecEl) {
    const plan = audit.basicLandPlan;
    if (plan && plan.needed > 0 && plan.lands.length > 0 && (deck.commanderId || deck.cards.length > 0)) {
      basicRecEl.classList.remove('hidden');
      const chips = plan.lands.map(l => `
        <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-obsidian-950 border border-white/10 text-[11px] font-medium text-zinc-200">
          <span class="mana-pip pip-${l.color}">${l.color}</span>
          <span>${l.qty}× ${escapeHtml(l.labelDe)}</span>
        </span>
      `).join('');
      basicRecEl.innerHTML = `
        <div>
          <p class="text-xs font-semibold text-zinc-200">Standardländer-Empfehlung (Ziel: ${plan.targetLands} Länder)</p>
          <p class="text-[11px] text-zinc-400">Aktuell ${plan.currentLands} Länder · +${plan.needed} passend zu deinen Mana-Pips:</p>
        </div>
        <div class="flex flex-wrap gap-1.5">${chips}</div>
        <button onclick="applyRecommendedBasicLands()" class="w-full py-2 rounded-xl bg-zinc-100 text-obsidian-950 text-xs font-bold active:scale-[0.99] transition">
          +${plan.needed} Standardländer ins Deck legen
        </button>
      `;
    } else {
      basicRecEl.classList.add('hidden');
    }
  }

  // Mana-Kurve
  const maxCurve = Math.max(1, ...curve);
  const curveEl = document.getElementById('mana-curve-container');
  curveEl.innerHTML = curve.map((val, idx) => {
    const hPct = Math.round((val / maxCurve) * 100);
    const label = idx === 7 ? '7+' : `${idx}`;
    return `
      <div class="flex-1 flex flex-col items-center justify-end gap-1.5 h-full">
        <span class="text-[10px] font-semibold text-zinc-400 tabular-nums">${val > 0 ? val : ''}</span>
        <div class="w-full rounded-t-md bg-gold-400 transition-all duration-300 min-h-[4px]" style="height: ${val > 0 ? Math.max(12, hPct) : 4}%; opacity: ${val > 0 ? 0.9 : 0.15}"></div>
        <span class="text-[11px] font-medium text-zinc-400">${label}</span>
      </div>
    `;
  }).join('');

  // Kartentypen
  const totalCards = Math.max(1, items.reduce((a, b) => a + b.qty, 0));
  const typeColors = {
    'Kreaturen': 'bg-emerald-400',
    'Spontanzauber & Hexereien': 'bg-blue-400',
    'Artefakte & Verzauberungen': 'bg-gold-400',
    'Länder': 'bg-zinc-400',
    'Sonstige': 'bg-rose-400'
  };
  document.getElementById('type-breakdown-container').innerHTML = Object.entries(types)
    .filter(([k, v]) => v > 0 || k !== 'Sonstige')
    .map(([label, val]) => {
      const pct = Math.round((val / totalCards) * 100);
      return `
        <div class="space-y-1">
          <div class="flex justify-between text-xs">
            <span class="text-zinc-300 font-medium">${label}</span>
            <span class="text-zinc-400 tabular-nums">${val} (${pct}%)</span>
          </div>
          <div class="w-full h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
            <div class="h-full ${typeColors[label] || 'bg-gold-400'} transition-all duration-300" style="width: ${pct}%"></div>
          </div>
        </div>
      `;
    }).join('');

  // Rollen-Verteilung (Auto + Manuell vereint)
  const roleContainer = document.getElementById('role-breakdown-container');
  if (roleContainer) {
    const trackedRoles = ['Ramp', 'Removal', 'Boardwipe', 'Card Draw', 'Protection', 'Tokens', 'Opfer / Death', 'Friedhof', 'Finisher'];
    const roleCounts = {};
    trackedRoles.forEach(r => roleCounts[r] = 0);
    items.forEach(({ card, qty, tags }) => {
      const combined = new Set([...detectCardTags(card), ...(tags || [])]);
      combined.forEach(t => {
        if (roleCounts[t] !== undefined) roleCounts[t] += qty;
      });
    });
    roleContainer.innerHTML = trackedRoles.map(role => `
      <div class="df-card-inset rounded-xl px-3 py-2 flex items-center justify-between gap-2">
        <span class="text-[11px] font-medium text-zinc-300 truncate flex items-center gap-1.5">
          ${getRoleIconSvg(role, 'w-3 h-3 text-zinc-400 shrink-0')}
          <span class="truncate">${role}</span>
        </span>
        <span class="text-xs font-bold ${roleCounts[role] > 0 ? 'text-zinc-100' : 'text-zinc-600'} tabular-nums">${roleCounts[role]}</span>
      </div>
    `).join('');
  }
}

// ==========================================
// STANDARDLÄNDER-EINFÜGEN & COMMANDER-FINDER UI
// ==========================================
let finderExpandedCommanderId = null;
let finderIncludeBasics = true;
let finderDetailDrawer = { commanderId: null, kind: null }; // kind: 'synergy' | 'staples' | 'legal'
let finderViewMode = 'list'; // 'list' | 'carousel'
let finderCarouselIndex = 0;
let finderCarouselIncludeWeak = false;
let carouselTouchStartX = null;

function setFinderViewMode(mode) {
  finderViewMode = mode === 'carousel' ? 'carousel' : 'list';
  document.getElementById('finder-mode-list-btn')?.classList.toggle('active', finderViewMode === 'list');
  document.getElementById('finder-mode-carousel-btn')?.classList.toggle('active', finderViewMode === 'carousel');
  renderCommanderFinder();
}

function stepFinderCarousel(delta, total) {
  if (!total || total <= 1) return;
  finderCarouselIndex = (finderCarouselIndex + delta + total) % total;
  finderDetailDrawer = { commanderId: null, kind: null };
  finderExpandedCommanderId = null;
  renderCommanderFinder();
}

function jumpFinderCarousel(index, total) {
  if (!total) return;
  finderCarouselIndex = ((index % total) + total) % total;
  finderDetailDrawer = { commanderId: null, kind: null };
  finderExpandedCommanderId = null;
  renderCommanderFinder();
}

function toggleCarouselIncludeWeak() {
  finderCarouselIncludeWeak = !finderCarouselIncludeWeak;
  finderCarouselIndex = 0;
  finderDetailDrawer = { commanderId: null, kind: null };
  finderExpandedCommanderId = null;
  renderCommanderFinder();
}

function handleCarouselTouchStart(event) {
  if (event.touches && event.touches.length === 1) {
    carouselTouchStartX = event.touches[0].clientX;
  }
}

function handleCarouselTouchEnd(event, total) {
  if (carouselTouchStartX === null || !event.changedTouches || event.changedTouches.length === 0) return;
  const dx = event.changedTouches[0].clientX - carouselTouchStartX;
  carouselTouchStartX = null;
  if (Math.abs(dx) >= 36) {
    stepFinderCarousel(dx < 0 ? 1 : -1, total);
  }
}

function buildManaAuraGradient(colors) {
  const palette = {
    W: 'rgba(243, 232, 188, 0.22)',
    U: 'rgba(59, 130, 246, 0.26)',
    B: 'rgba(139, 92, 246, 0.24)',
    R: 'rgba(220, 76, 76, 0.26)',
    G: 'rgba(46, 158, 91, 0.25)',
    C: 'rgba(180, 186, 204, 0.18)'
  };
  const cols = Array.isArray(colors) && colors.length > 0 ? colors : ['C'];
  if (cols.length === 1) {
    const c = palette[cols[0]] || palette.C;
    return `radial-gradient(circle at 50% 32%, ${c} 0%, transparent 68%)`;
  }
  const left = palette[cols[0]] || palette.C;
  const right = palette[cols[cols.length - 1]] || palette.C;
  const mid = cols[1] ? (palette[cols[1]] || left) : left;
  return `radial-gradient(circle at 22% 28%, ${left} 0%, transparent 56%), radial-gradient(circle at 78% 30%, ${right} 0%, transparent 56%), radial-gradient(circle at 50% 62%, ${mid} 0%, transparent 60%)`;
}

function toggleFinderDetail(commanderId, kind) {
  if (finderDetailDrawer.commanderId === commanderId && finderDetailDrawer.kind === kind) {
    finderDetailDrawer = { commanderId: null, kind: null };
  } else {
    finderDetailDrawer = { commanderId, kind };
  }
  renderCommanderFinder();
}

function explainFinderBadge(label) {
  const tips = {
    'Starker Commander': 'Hat eine wiederholbare Engine oder Kartenvorteil im Command Zone + echte Synergien in deiner Sammlung.',
    'Spielbar': 'Guter Commander-Effekt, braucht aber noch ein paar gezielte Synergie-Karten oder Upgrades.',
    'Eher für die 99': 'Als Commander schwach (keine wiederholbare Engine) – meistens stärker als normale Karte im Deck.',
    'Einsteigerfreundlich': 'Geradliniger Spielplan, leicht zu steuern – ideal für die ersten Commander-Runden.',
    'Mittel': 'Etwas mehr Trigger-Timing oder Ressourcen-Management nötig, aber gut lernbar.',
    'Anspruchsvoll': 'Viele Ketten-Trigger oder genaues Mana-Timing – belohnt Übung.'
  };
  showToast(tips[label] || label);
}

function ensureBasicLandCardInCollection(landDef, neededQty) {
  let existing = state.collection.find(c => (c.name || '').trim().toLowerCase() === landDef.name.toLowerCase());
  if (!existing) {
    existing = {
      id: landDef.id,
      name: landDef.name,
      mana_cost: '',
      cmc: 0,
      type_line: landDef.type_line,
      oracle_text: landDef.oracle_text,
      color_identity: [...landDef.color_identity],
      power: null,
      toughness: null,
      loyalty: null,
      price_eur: 0.05,
      quantity: Math.max(neededQty, 20),
      is_commander: false,
      is_virtual_basic: true,
      image: landDef.image
    };
    state.collection.push(existing);
  } else if ((existing.quantity || 1) < neededQty) {
    existing.quantity = neededQty;
  }
  return existing;
}

function applyRecommendedBasicLands() {
  const deck = getActiveDeck();
  const audit = runDeckAudit(getActiveDeckContext());
  const plan = audit.basicLandPlan;
  if (!plan || plan.needed <= 0 || plan.lands.length === 0) {
    showToast('Dein Deck hat bereits genug Länder');
    return;
  }

  plan.lands.forEach(landDef => {
    const card = ensureBasicLandCardInCollection(landDef, landDef.qty);
    const entry = deck.cards.find(e => e.id === card.id);
    if (entry) entry.qty += landDef.qty;
    else deck.cards.push({ id: card.id, qty: landDef.qty, tags: [] });
  });

  saveState();
  renderAllViews();
  showToast(`+${plan.needed} Standardländer hinzugefügt`);
}

function openCommanderFinder() {
  const modal = document.getElementById('commander-finder-modal');
  if (!modal) return;
  renderCommanderFinder();
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeCommanderFinder() {
  const modal = document.getElementById('commander-finder-modal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

function toggleAutoDeckPreview(commanderId) {
  finderExpandedCommanderId = finderExpandedCommanderId === commanderId ? null : commanderId;
  renderCommanderFinder();
}

function toggleAutoDeckIncludeBasics() {
  finderIncludeBasics = !finderIncludeBasics;
  renderCommanderFinder();
}

function applyAutoDeckProposal(commanderId, asNewDeck = true) {
  const proposal = buildAutoDeckForCommander(state.collection, commanderId, { includeBasicLands: finderIncludeBasics });
  if (!proposal) return;

  const currentActive = getActiveDeck();
  const currentIsEmpty = !currentActive.commanderId && currentActive.cards.length === 0;
  let targetDeck = currentActive;

  if (asNewDeck && !currentIsEmpty) {
    const shortName = proposal.commander.name.split(',')[0];
    targetDeck = createEmptyDeck(`${shortName} (${proposal.guide.archetype.split(' ')[0]})`);
    state.decks.push(targetDeck);
    state.activeDeckId = targetDeck.id;
  } else {
    targetDeck.name = `${proposal.commander.name.split(',')[0]} (${proposal.guide.archetype.split(' ')[0]})`;
  }

  targetDeck.commanderId = proposal.commander.id;
  targetDeck.cards = proposal.selectedEntries.map(e => ({ ...e }));

  if (finderIncludeBasics && proposal.basicLandPlan && proposal.basicLandPlan.lands.length > 0) {
    proposal.basicLandPlan.lands.forEach(landDef => {
      const card = ensureBasicLandCardInCollection(landDef, landDef.qty);
      const existing = targetDeck.cards.find(e => e.id === card.id);
      if (existing) existing.qty += landDef.qty;
      else targetDeck.cards.push({ id: card.id, qty: landDef.qty, tags: [] });
    });
  }

  simLibrary = [];
  simHand = [];
  deckViewMode = 'detail';
  saveState();
  renderAllViews();
  closeCommanderFinder();
  switchTab('deck');
  showToast(`Auto-Deck „${targetDeck.name}“ erstellt (${getDeckCount(targetDeck)} Karten)`);
}

function renderCommanderFinder() {
  const body = document.getElementById('commander-finder-body');
  if (!body) return;

  document.getElementById('finder-mode-list-btn')?.classList.toggle('active', finderViewMode === 'list');
  document.getElementById('finder-mode-carousel-btn')?.classList.toggle('active', finderViewMode === 'carousel');

  if (state.collection.length === 0) {
    body.innerHTML = `
      <div class="df-card-inset rounded-xl p-6 text-center space-y-3">
        <p class="text-xs text-zinc-400">Importiere erst deine ManaBox-CSV oder lade die Demo-Sammlung, damit DeckForge deine besten Commander analysieren kann.</p>
        <button onclick="loadDemoData(); closeCommanderFinder();" class="px-4 py-2 rounded-lg bg-zinc-100 text-obsidian-950 text-xs font-bold active:scale-95">Demo-Sammlung laden</button>
      </div>
    `;
    return;
  }

  const { recommendations, weakCommanders, allCommanders, ineligiblePlaneswalkers } = recommendCommandersFromCollection(state.collection);

  if (allCommanders.length === 0) {
    body.innerHTML = `
      <div class="df-card-inset rounded-xl p-5 text-center space-y-2">
        <p class="text-sm font-bold">Kein legaler Commander gefunden</p>
        <p class="text-xs text-zinc-400 leading-relaxed">
          Im Commander-Format darf jede <strong>legendäre Kreatur</strong> oder ein Planeswalker mit dem Text <em>„can be your commander“</em> dein Deck anführen.
        </p>
      </div>
    `;
    return;
  }

  // ==========================================
  // 3D-KARUSSELL-ANSICHT (OPTIONAL)
  // ==========================================
  if (finderViewMode === 'carousel') {
    const pool = (finderCarouselIncludeWeak || recommendations.length === 0)
      ? allCommanders
      : recommendations;
    const total = pool.length;
    if (finderCarouselIndex >= total) finderCarouselIndex = 0;
    const activeRec = pool[finderCarouselIndex];
    const cmd = activeRec.commander;
    const safeId = escapeAttr(cmd.id);
    const isExpanded = finderExpandedCommanderId === cmd.id;
    const activeDrawer = finderDetailDrawer.commanderId === cmd.id ? finderDetailDrawer.kind : null;
    const preview = isExpanded ? buildAutoDeckForCommander(state.collection, cmd.id, { includeBasicLands: finderIncludeBasics }) : null;
    const tierChipClass = activeRec.tier === 'strong'
      ? 'role-synergy'
      : activeRec.tier === 'playable'
        ? 'role-draw'
        : 'role-neutral';

    // Sichtbare 3D-Slides um den aktiven Index (-2, -1, 0, +1, +2)
    const offsets = total === 1 ? [0] : total === 2 ? [0, 1] : total <= 4 ? [-1, 0, 1] : [-2, -1, 0, 1, 2];
    const slidesHtml = offsets.map(off => {
      const idx = (finderCarouselIndex + off + total) % total;
      const item = pool[idx];
      const itemSafeId = escapeAttr(item.commander.id);
      const isCenter = off === 0;
      const tx = off === 0 ? 0 : off === -1 ? -122 : off === 1 ? 122 : off === -2 ? -206 : 206;
      const tz = off === 0 ? 0 : Math.abs(off) === 1 ? -95 : -180;
      const ry = off === 0 ? 0 : off < 0 ? 28 : -28;
      const sc = off === 0 ? 1 : Math.abs(off) === 1 ? 0.82 : 0.68;
      const op = off === 0 ? 1 : Math.abs(off) === 1 ? 0.66 : 0.25;
      const zi = off === 0 ? 30 : Math.abs(off) === 1 ? 20 : 10;
      const clickAction = isCenter
        ? `openCardModal('${itemSafeId}')`
        : `jumpFinderCarousel(${idx}, ${total})`;

      return `
        <div
          onclick="${clickAction}"
          class="df-carousel-card ${isCenter ? 'is-center' : 'is-side'}"
          style="transform: translateX(${tx}px) translateZ(${tz}px) rotateY(${ry}deg) scale(${sc}); opacity: ${op}; z-index: ${zi};"
        >
          <img src="${escapeAttr(item.commander.image)}" alt="${escapeHtml(item.commander.name)}"
            onerror="this.src='https://placehold.co/240x336/13151c/d4a853?text=${encodeURIComponent(item.commander.name)}'" />
        </div>
      `;
    }).join('');

    // Optionaler Detail-Drawer für antippbare Pillen
    let drawerHtml = '';
    if (activeDrawer) {
      let drawerTitle = '';
      let drawerItems = [];
      if (activeDrawer === 'synergy') {
        drawerTitle = `Direkte Synergien für ${cmd.name.split(',')[0]} (${activeRec.directSynergyCards.length})`;
        drawerItems = activeRec.directSynergyCards.map(x => ({
          card: x.card,
          sub: x.syn.reason || 'Passt zur Strategie',
          badge: '★'.repeat(x.syn.score)
        }));
      } else if (activeDrawer === 'staples') {
        drawerTitle = `Ramp, Draw & Removal (${activeRec.stapleCards.length})`;
        drawerItems = activeRec.stapleCards.map(x => ({
          card: x.card,
          sub: x.roles.filter(r => ['Ramp', 'Card Draw', 'Removal', 'Boardwipe'].includes(r)).join(' · '),
          badge: ''
        }));
      } else if (activeDrawer === 'legal') {
        drawerTitle = `Passende Karten (Top ${activeRec.legalCardsPreview.length} von ${activeRec.legalCount})`;
        drawerItems = activeRec.legalCardsPreview.map(c => ({
          card: c,
          sub: c.type_line || '',
          badge: formatEur(c.price_eur)
        }));
      }

      drawerHtml = `
        <div class="rounded-xl bg-obsidian-950/90 border border-white/10 p-2.5 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <p class="text-[11px] font-semibold text-zinc-200">${escapeHtml(drawerTitle)}</p>
            <button onclick="toggleFinderDetail('${safeId}', '${activeDrawer}')" class="text-[10px] text-zinc-400 hover:text-zinc-200 px-1.5 py-0.5">Schließen ✕</button>
          </div>
          ${drawerItems.length === 0
            ? `<p class="text-[11px] text-zinc-500 py-1">Keine passenden Karten in dieser Kategorie gefunden.</p>`
            : `<div class="max-h-52 overflow-y-auto space-y-1.5 pr-0.5">
                ${drawerItems.map(item => `
                  <button onclick="openCardModal('${escapeAttr(item.card.id)}', '${safeId}')" class="w-full text-left rounded-lg bg-obsidian-900 hover:bg-obsidian-850 border border-white/[0.06] px-2.5 py-2 flex items-center gap-2.5 active:scale-[0.99] transition">
                    <img src="${escapeAttr(item.card.image)}" alt="" onerror="this.src='https://placehold.co/44x62/13151c/a1a1aa?text=MTG'" class="w-7 h-10 rounded object-cover shrink-0 bg-obsidian-950" />
                    <div class="min-w-0 flex-1">
                      <div class="flex items-center justify-between gap-2">
                        <p class="text-xs font-semibold text-zinc-100 truncate">${escapeHtml(item.card.name)}</p>
                        <span class="flex items-center gap-0.5 shrink-0">${renderManaPips(item.card.mana_cost)}</span>
                      </div>
                      <p class="text-[10px] text-zinc-400 truncate">${escapeHtml(item.sub)}</p>
                    </div>
                    ${item.badge ? `<span class="text-[10px] font-semibold text-gold-300 shrink-0">${escapeHtml(item.badge)}</span>` : ''}
                  </button>
                `).join('')}
              </div>`}
        </div>
      `;
    }

    const auraBg = buildManaAuraGradient(cmd.color_identity);
    const safeArtUrl = String(cmd.image || '').replace(/'/g, '%27').replace(/"/g, '%22');
    const dotsHtml = total <= 12
      ? `<div class="flex items-center justify-center gap-1.5">
          ${pool.map((_, i) => `<button onclick="jumpFinderCarousel(${i}, ${total})" class="h-1.5 rounded-full transition-all ${i === finderCarouselIndex ? 'w-5 bg-gold-400' : 'w-1.5 bg-white/25 hover:bg-white/45'}"></button>`).join('')}
        </div>`
      : `<p class="text-center text-[10px] text-zinc-400 tabular-nums">${finderCarouselIndex + 1} / ${total}</p>`;

    body.innerHTML = `
      <div class="df-stage">
        <div class="df-stage-art" style="background-image: url('${safeArtUrl}');"></div>
        <div class="df-stage-aura" style="background: ${auraBg};"></div>
        <div class="df-stage-vignette"></div>

        <!-- Stage Top Bar -->
        <div class="relative z-10 flex items-center justify-between gap-2 px-3.5 pt-3">
          <span class="text-[10px] font-semibold uppercase tracking-widest text-zinc-300/80 tabular-nums">${finderCarouselIndex + 1} / ${total}</span>
          ${weakCommanders.length > 0 && recommendations.length > 0 ? `
            <button onclick="toggleCarouselIncludeWeak()" class="px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-md border border-white/15 text-[10px] font-medium text-zinc-200 active:scale-95 transition">
              ${finderCarouselIncludeWeak ? `Nur Top-Commander (${recommendations.length})` : `Alle Legendären (${allCommanders.length})`}
            </button>
          ` : ''}
        </div>

        <!-- 3D Karussell Viewport -->
        <div class="df-carousel-viewport" ontouchstart="handleCarouselTouchStart(event)" ontouchend="handleCarouselTouchEnd(event, ${total})">
          ${total > 1 ? `
            <button onclick="stepFinderCarousel(-1, ${total})" aria-label="Vorheriger Commander" class="df-carousel-nav-btn left-2.5">
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M15 18l-6-6 6-6"/></svg>
            </button>
            <button onclick="stepFinderCarousel(1, ${total})" aria-label="Nächster Commander" class="df-carousel-nav-btn right-2.5">
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M9 18l6-6-6-6"/></svg>
            </button>
          ` : ''}
          ${slidesHtml}
        </div>

        <!-- Dots + Info Dock -->
        <div class="relative z-10 px-4 pb-4 space-y-3">
          ${dotsHtml}

          <div class="text-center space-y-1">
            <div class="flex items-center justify-center gap-1.5 flex-wrap">
              <button onclick="explainFinderBadge('${escapeAttr(activeRec.tierLabel)}')" class="role-chip ${tierChipClass}">${escapeHtml(activeRec.tierLabel)}</button>
              <span class="px-2 py-0.5 rounded-md bg-black/50 border border-white/15 text-zinc-100 text-[10px] font-bold tabular-nums">${activeRec.matchScore}% Match</span>
              <button onclick="explainFinderBadge('${escapeAttr(activeRec.guide.difficulty)}')" class="role-chip role-neutral">${escapeHtml(activeRec.guide.difficulty)}</button>
            </div>
            <h4 onclick="openCardModal('${safeId}')" class="text-base font-bold text-white cursor-pointer hover:text-gold-300 transition">${escapeHtml(cmd.name)}</h4>
            <div class="flex items-center justify-center gap-1.5 text-[11px] text-zinc-300">
              <span class="flex items-center gap-0.5">${renderManaPips(cmd.mana_cost)}</span>
              ${activeRec.statsLabel ? `<span class="text-zinc-400">· ${escapeHtml(activeRec.statsLabel)}</span>` : ''}
              <span class="text-gold-300 font-medium">· ${escapeHtml(activeRec.guide.archetype)}</span>
            </div>
            <p class="text-[11px] text-zinc-300/90 max-w-md mx-auto leading-snug pt-0.5">${escapeHtml(activeRec.verdict)}</p>
          </div>

          <!-- Antippbare Statistik-Pillen -->
          <div class="flex flex-wrap items-center justify-center gap-1.5 text-[10px]">
            <button onclick="toggleFinderDetail('${safeId}', 'legal')" class="role-chip ${activeDrawer === 'legal' ? 'bg-zinc-100 text-obsidian-950 border-zinc-100' : 'bg-black/45 border-white/15 text-zinc-200'} active:scale-95 transition">${activeRec.legalCount} passend ▾</button>
            <button onclick="toggleFinderDetail('${safeId}', 'synergy')" class="role-chip ${activeDrawer === 'synergy' ? 'bg-gold-400 text-obsidian-950 border-gold-400' : 'role-synergy'} active:scale-95 transition">${activeRec.directSynergies} Synergien ▾</button>
            <button onclick="toggleFinderDetail('${safeId}', 'staples')" class="role-chip ${activeDrawer === 'staples' ? 'bg-zinc-100 text-obsidian-950 border-zinc-100' : 'bg-black/45 border-white/15 text-zinc-200'} active:scale-95 transition">Ramp ${activeRec.staples.ramp} · Draw ${activeRec.staples.draw} · Rem ${activeRec.staples.removal} ▾</button>
          </div>

          ${drawerHtml}

          <!-- Aufklappbarer Kartentext + 3-Phasen-Plan -->
          <details class="rounded-xl bg-black/40 backdrop-blur-md border border-white/10 px-3 py-2 group/ctext">
            <summary class="cursor-pointer list-none flex items-center justify-between text-[11px] font-medium text-zinc-300">
              <span>Kartentext & Spielplan</span>
              <span class="text-[10px] text-zinc-400 group-open/ctext:rotate-180 transition-transform">▾</span>
            </summary>
            <div class="pt-2 mt-2 border-t border-white/10 space-y-2 text-[11px] text-zinc-300 leading-relaxed">
              ${cmd.oracle_text ? `<p class="whitespace-pre-line">${escapeHtml(cmd.oracle_text)}</p>` : ''}
              <div class="space-y-1 pt-1 border-t border-white/[0.07]">
                <p><strong class="text-zinc-100">Early:</strong> ${escapeHtml(activeRec.guide.phases.early.replace(/^Zug 1–3:\s*/i, ''))}</p>
                <p><strong class="text-zinc-100">Mid:</strong> ${escapeHtml(activeRec.guide.phases.mid.replace(/^Zug 4–6:\s*/i, ''))}</p>
                <p><strong class="text-gold-300">Wincon:</strong> ${escapeHtml(activeRec.guide.phases.late.replace(/^Wincon:\s*/i, ''))}</p>
              </div>
            </div>
          </details>

          ${activeRec.topHighlights.length > 0 ? `
            <div class="flex flex-wrap items-center justify-center gap-1">
              ${activeRec.topHighlights.map(h => `<button onclick="openCardModal('${escapeAttr(h.card.id)}', '${safeId}')" class="px-2 py-0.5 rounded-md bg-black/45 hover:bg-black/65 border border-white/15 text-zinc-200 text-[10px] active:scale-95 transition">${escapeHtml(h.card.name)} ${'★'.repeat(h.syn.score)}</button>`).join('')}
            </div>
          ` : ''}

          <!-- Hauptaktionen -->
          <div class="flex gap-2 pt-0.5">
            <button onclick="setCommander('${safeId}'); closeCommanderFinder(); switchTab('deck');" class="px-3.5 py-2.5 rounded-xl bg-black/55 border border-white/15 text-zinc-100 text-xs font-semibold active:scale-95 transition">
              Nur wählen
            </button>
            <button onclick="toggleAutoDeckPreview('${safeId}')" class="flex-1 py-2.5 rounded-xl bg-zinc-100 text-obsidian-950 text-xs font-bold active:scale-95 transition shadow-lg">
              ${isExpanded ? 'Vorschau schließen ▴' : 'Auto-Deck vorschlagen ▾'}
            </button>
          </div>

          ${preview ? `
            <div class="rounded-xl bg-obsidian-950/90 border border-gold-400/30 p-3 space-y-2.5">
              <div class="flex items-center justify-between gap-2">
                <p class="text-xs font-bold text-zinc-100">Auto-Deck-Entwurf (${preview.stats.totalCards} / 100)</p>
                <span class="text-[10px] text-zinc-400 tabular-nums">Ø ${preview.stats.avgCmc.toFixed(1).replace('.', ',')} CMC</span>
              </div>
              <div class="grid grid-cols-2 gap-1.5 text-[11px]">
                <div class="df-card-inset rounded-lg px-2.5 py-1.5">
                  <p class="text-[10px] text-zinc-400">Aus Sammlung</p>
                  <p class="font-semibold text-zinc-100 tabular-nums">${preview.stats.collectionCards} Karten (${preview.stats.synergyCount} Synergien)</p>
                </div>
                <div class="df-card-inset rounded-lg px-2.5 py-1.5">
                  <p class="text-[10px] text-zinc-400">Standardländer</p>
                  <p class="font-semibold text-emerald-400 tabular-nums">+${preview.stats.basicLandsAdded} Länder</p>
                </div>
              </div>
              ${preview.basicLandPlan.lands.length > 0 ? `
                <div class="flex flex-wrap gap-1.5">
                  ${preview.basicLandPlan.lands.map(l => `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-obsidian-900 border border-white/10 text-[10px] text-zinc-200"><span class="mana-pip pip-${l.color}">${l.color}</span> ${l.qty}× ${escapeHtml(l.labelDe)}</span>`).join('')}
                </div>
              ` : ''}
              <label class="flex items-center gap-2 text-[11px] text-zinc-300 cursor-pointer select-none">
                <input type="checkbox" ${finderIncludeBasics ? 'checked' : ''} onchange="toggleAutoDeckIncludeBasics()" class="rounded accent-gold-400" />
                <span>Berechnete Standardländer automatisch einfügen</span>
              </label>
              <div class="flex gap-2">
                <button onclick="applyAutoDeckProposal('${safeId}', true)" class="flex-1 py-2.5 rounded-xl bg-zinc-100 text-obsidian-950 text-xs font-bold active:scale-[0.99] transition">
                  Als neues Deck anlegen
                </button>
                <button onclick="applyAutoDeckProposal('${safeId}', false)" class="px-3 py-2.5 rounded-xl bg-obsidian-850 border border-white/10 text-zinc-200 text-xs font-semibold active:scale-95 transition">
                  Aktuelles ersetzen
                </button>
              </div>
            </div>
          ` : ''}
        </div>
      </div>
    `;
    return;
  }

  const renderCommanderCard = (rec, idx, isWeak = false) => {
    const cmd = rec.commander;
    const safeId = escapeAttr(cmd.id);
    const isExpanded = finderExpandedCommanderId === cmd.id;
    const activeDrawer = finderDetailDrawer.commanderId === cmd.id ? finderDetailDrawer.kind : null;
    const preview = isExpanded ? buildAutoDeckForCommander(state.collection, cmd.id, { includeBasicLands: finderIncludeBasics }) : null;
    const tierChipClass = rec.tier === 'strong'
      ? 'role-synergy'
      : rec.tier === 'playable'
        ? 'role-draw'
        : 'role-neutral';

    let drawerHtml = '';
    if (activeDrawer) {
      let drawerTitle = '';
      let drawerItems = [];
      if (activeDrawer === 'synergy') {
        drawerTitle = `Direkte Synergien für ${cmd.name.split(',')[0]} (${rec.directSynergyCards.length})`;
        drawerItems = rec.directSynergyCards.map(x => ({
          card: x.card,
          sub: x.syn.reason || 'Passt zur Strategie',
          badge: '★'.repeat(x.syn.score)
        }));
      } else if (activeDrawer === 'staples') {
        drawerTitle = `Ramp, Draw & Removal in diesen Farben (${rec.stapleCards.length}${rec.staples.ramp + rec.staples.draw + rec.staples.removal > 40 ? '+' : ''})`;
        drawerItems = rec.stapleCards.map(x => ({
          card: x.card,
          sub: x.roles.filter(r => ['Ramp', 'Card Draw', 'Removal', 'Boardwipe'].includes(r)).join(' · '),
          badge: ''
        }));
      } else if (activeDrawer === 'legal') {
        drawerTitle = `Passende Karten in deiner Sammlung (Top ${rec.legalCardsPreview.length} von ${rec.legalCount})`;
        drawerItems = rec.legalCardsPreview.map(c => ({
          card: c,
          sub: c.type_line || '',
          badge: formatEur(c.price_eur)
        }));
      }

      drawerHtml = `
        <div class="rounded-xl bg-obsidian-950 border border-white/10 p-2.5 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <p class="text-[11px] font-semibold text-zinc-200">${escapeHtml(drawerTitle)}</p>
            <button onclick="toggleFinderDetail('${safeId}', '${activeDrawer}')" class="text-[10px] text-zinc-400 hover:text-zinc-200 px-1.5 py-0.5">Schließen ✕</button>
          </div>
          ${drawerItems.length === 0
            ? `<p class="text-[11px] text-zinc-500 py-1">Keine passenden Karten in dieser Kategorie gefunden.</p>`
            : `<div class="max-h-56 overflow-y-auto space-y-1.5 pr-0.5">
                ${drawerItems.map(item => `
                  <button onclick="openCardModal('${escapeAttr(item.card.id)}', '${safeId}')" class="w-full text-left rounded-lg bg-obsidian-900 hover:bg-obsidian-850 border border-white/[0.06] px-2.5 py-2 flex items-center gap-2.5 active:scale-[0.99] transition">
                    <img src="${escapeAttr(item.card.image)}" alt="" onerror="this.src='https://placehold.co/44x62/13151c/a1a1aa?text=MTG'" class="w-7 h-10 rounded object-cover shrink-0 bg-obsidian-950" />
                    <div class="min-w-0 flex-1">
                      <div class="flex items-center justify-between gap-2">
                        <p class="text-xs font-semibold text-zinc-100 truncate">${escapeHtml(item.card.name)}</p>
                        <span class="flex items-center gap-0.5 shrink-0">${renderManaPips(item.card.mana_cost)}</span>
                      </div>
                      <p class="text-[10px] text-zinc-400 truncate">${escapeHtml(item.sub)}</p>
                    </div>
                    ${item.badge ? `<span class="text-[10px] font-semibold text-gold-300 shrink-0">${escapeHtml(item.badge)}</span>` : ''}
                  </button>
                `).join('')}
              </div>`}
        </div>
      `;
    }

    return `
      <div class="df-card-inset rounded-2xl border ${rec.tier === 'strong' && idx === 0 ? 'border-gold-400/40' : 'border-white/[0.08]'} ${isWeak ? 'opacity-85' : ''} p-3.5 space-y-3">
        <div class="flex items-start gap-3 cursor-pointer" onclick="openCardModal('${safeId}')">
          <img src="${escapeAttr(cmd.image)}" alt="${escapeHtml(cmd.name)}"
            onerror="this.src='https://placehold.co/96x134/13151c/d4a853?text=CMD'"
            class="w-14 h-[78px] rounded-xl object-cover border ${rec.tier === 'strong' ? 'border-gold-400/35' : 'border-white/10'} shrink-0 bg-obsidian-900" />
          <div class="min-w-0 flex-1 space-y-1">
            <div class="flex items-center justify-between gap-2" onclick="event.stopPropagation()">
              <button onclick="explainFinderBadge('${escapeAttr(rec.tierLabel)}')" class="role-chip ${tierChipClass} active:scale-95 transition">${escapeHtml(rec.tierLabel)}</button>
              <span class="px-2 py-0.5 rounded-md bg-obsidian-900 border border-white/10 text-zinc-100 text-[10px] font-bold tabular-nums">${rec.matchScore}% Match</span>
            </div>
            <p class="text-sm font-bold leading-tight truncate">${escapeHtml(cmd.name)}</p>
            <div class="flex items-center flex-wrap gap-1.5 text-[11px] text-zinc-400">
              <span class="flex items-center gap-0.5">${renderManaPips(cmd.mana_cost)}</span>
              ${rec.statsLabel ? `<span class="px-1.5 py-0.5 rounded bg-obsidian-900 border border-white/10 text-zinc-200 text-[10px] font-semibold">${escapeHtml(rec.statsLabel)}</span>` : ''}
              <button onclick="event.stopPropagation(); explainFinderBadge('${escapeAttr(rec.guide.difficulty)}')" class="role-chip role-neutral active:scale-95 transition">${escapeHtml(rec.guide.difficulty)}</button>
            </div>
            <p class="text-[11px] font-medium ${rec.tier === 'strong' ? 'text-gold-300' : 'text-zinc-300'}">${escapeHtml(rec.guide.archetype)} · <span class="text-zinc-400 font-normal">${escapeHtml(rec.guide.speed)}</span></p>
          </div>
        </div>

        ${cmd.oracle_text ? `
          <details class="rounded-xl bg-obsidian-950/75 border border-white/[0.06] px-2.5 py-2 group/text">
            <summary class="cursor-pointer list-none flex items-center justify-between text-[11px] font-medium text-zinc-400 hover:text-zinc-200">
              <span>Kartentext anzeigen</span>
              <span class="text-[10px] text-zinc-500 group-open/text:rotate-180 transition-transform">▾</span>
            </summary>
            <p class="text-[11px] text-zinc-300 leading-relaxed whitespace-pre-line pt-2 mt-1.5 border-t border-white/[0.06]">${escapeHtml(cmd.oracle_text)}</p>
          </details>
        ` : ''}

        <p class="text-[11px] ${isWeak ? 'text-amber-200/85' : 'text-zinc-300'} leading-snug">${escapeHtml(rec.verdict)}</p>

        ${!isWeak ? `
          <div class="rounded-xl bg-obsidian-900/90 border border-white/[0.06] p-2.5 space-y-1 text-[11px] text-zinc-300 leading-snug">
            <p><strong class="text-zinc-100">Early:</strong> ${escapeHtml(rec.guide.phases.early.replace(/^Zug 1–3:\s*/i, ''))}</p>
            <p><strong class="text-zinc-100">Mid:</strong> ${escapeHtml(rec.guide.phases.mid.replace(/^Zug 4–6:\s*/i, ''))}</p>
            <p><strong class="text-gold-300">Wincon:</strong> ${escapeHtml(rec.guide.phases.late.replace(/^Wincon:\s*/i, ''))}</p>
          </div>
        ` : ''}

        <div class="flex flex-wrap gap-1.5 text-[10px]">
          <button onclick="toggleFinderDetail('${safeId}', 'legal')" class="role-chip ${activeDrawer === 'legal' ? 'bg-zinc-100 text-obsidian-950 border-zinc-100' : 'role-neutral hover:border-white/25'} active:scale-95 transition">${rec.legalCount} passende Karten ▾</button>
          <button onclick="toggleFinderDetail('${safeId}', 'synergy')" class="role-chip ${activeDrawer === 'synergy' ? 'bg-gold-400 text-obsidian-950 border-gold-400' : (rec.directSynergies > 0 ? 'role-synergy hover:border-gold-400/60' : 'role-neutral')} active:scale-95 transition">${rec.directSynergies} direkte Synergien ▾</button>
          <button onclick="toggleFinderDetail('${safeId}', 'staples')" class="role-chip ${activeDrawer === 'staples' ? 'bg-zinc-100 text-obsidian-950 border-zinc-100' : 'role-neutral hover:border-white/25'} active:scale-95 transition">Ramp ${rec.staples.ramp} · Draw ${rec.staples.draw} · Removal ${rec.staples.removal} ▾</button>
        </div>

        ${drawerHtml}

        ${rec.topHighlights.length > 0 && !isWeak ? `
          <div class="flex flex-wrap gap-1">
            ${rec.topHighlights.map(h => `<button onclick="openCardModal('${escapeAttr(h.card.id)}', '${safeId}')" class="px-2 py-0.5 rounded-md bg-obsidian-900 hover:bg-obsidian-800 border border-white/[0.12] text-zinc-200 text-[10px] active:scale-95 transition">${escapeHtml(h.card.name)} ${'★'.repeat(h.syn.score)}</button>`).join('')}
          </div>
        ` : ''}

        <div class="flex gap-2">
          <button onclick="setCommander('${safeId}'); closeCommanderFinder(); switchTab('deck');" class="px-3 py-2 rounded-xl bg-obsidian-900 border border-white/10 text-zinc-200 text-xs font-semibold active:scale-95 transition">
            Nur wählen
          </button>
          <button onclick="toggleAutoDeckPreview('${safeId}')" class="flex-1 py-2 rounded-xl ${isWeak ? 'bg-obsidian-850 border border-white/15 text-zinc-200' : 'bg-zinc-100 text-obsidian-950'} text-xs font-bold active:scale-95 transition">
            ${isExpanded ? 'Vorschau schließen ▴' : 'Auto-Deck vorschlagen ▾'}
          </button>
        </div>

        ${preview ? `
          <div class="rounded-xl bg-obsidian-900 border border-gold-400/25 p-3 space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <p class="text-xs font-bold text-zinc-100">Auto-Deck-Entwurf (${preview.stats.totalCards} / 100)</p>
              <span class="text-[10px] text-zinc-400 tabular-nums">Ø ${preview.stats.avgCmc.toFixed(1).replace('.', ',')} CMC</span>
            </div>
            <div class="grid grid-cols-2 gap-1.5 text-[11px]">
              <div class="df-card-inset rounded-lg px-2.5 py-1.5">
                <p class="text-[10px] text-zinc-400">Aus Sammlung</p>
                <p class="font-semibold text-zinc-100 tabular-nums">${preview.stats.collectionCards} Karten (${preview.stats.synergyCount} Synergien)</p>
              </div>
              <div class="df-card-inset rounded-lg px-2.5 py-1.5">
                <p class="text-[10px] text-zinc-400">Standardländer</p>
                <p class="font-semibold text-emerald-400 tabular-nums">+${preview.stats.basicLandsAdded} Länder</p>
              </div>
            </div>
            ${preview.basicLandPlan.lands.length > 0 ? `
              <div class="flex flex-wrap gap-1.5">
                ${preview.basicLandPlan.lands.map(l => `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-obsidian-950 border border-white/10 text-[10px] text-zinc-200"><span class="mana-pip pip-${l.color}">${l.color}</span> ${l.qty}× ${escapeHtml(l.labelDe)}</span>`).join('')}
              </div>
            ` : ''}
            ${preview.stats.missingTo100 > 0 ? `
              <p class="text-[11px] text-zinc-400 leading-snug">
                Deine Sammlung deckt aktuell ${preview.stats.totalCards} von 100 Karten ab – es bleiben <strong>${preview.stats.missingTo100} freie Slots</strong> für Upgrades.
              </p>
            ` : ''}
            <label class="flex items-center gap-2 text-[11px] text-zinc-300 cursor-pointer select-none">
              <input type="checkbox" ${finderIncludeBasics ? 'checked' : ''} onchange="toggleAutoDeckIncludeBasics()" class="rounded accent-gold-400" />
              <span>Berechnete Standardländer automatisch einfügen</span>
            </label>
            <div class="flex gap-2">
              <button onclick="applyAutoDeckProposal('${safeId}', true)" class="flex-1 py-2.5 rounded-xl bg-zinc-100 text-obsidian-950 text-xs font-bold active:scale-[0.99] transition">
                Als neues Deck anlegen
              </button>
              <button onclick="applyAutoDeckProposal('${safeId}', false)" class="px-3 py-2.5 rounded-xl bg-obsidian-850 border border-white/10 text-zinc-200 text-xs font-semibold active:scale-95 transition">
                Aktuelles ersetzen
              </button>
            </div>
          </div>
        ` : ''}
      </div>
    `;
  };

  const mainHtml = recommendations.length > 0
    ? recommendations.map((rec, idx) => renderCommanderCard(rec, idx, false)).join('')
    : `
      <div class="df-card-inset rounded-xl p-4 space-y-1.5">
        <p class="text-xs font-semibold text-zinc-200">Noch kein starker Build-Around-Commander gefunden</p>
        <p class="text-[11px] text-zinc-400 leading-relaxed">
          Deine legendären Kreaturen haben aktuell eher unterstützende Effekte für die 99 Karten oder noch zu wenig direkte Synergien in deiner Sammlung. Unten kannst du sie trotzdem einsehen.
        </p>
      </div>
    `;

  const weakHtml = weakCommanders.length > 0 ? `
    <details class="df-card-inset rounded-2xl p-3.5 group">
      <summary class="cursor-pointer list-none flex items-center justify-between text-xs font-semibold text-zinc-400 hover:text-zinc-200">
        <span>Weitere legendäre Karten – eher für die 99 (${weakCommanders.length})</span>
        <span class="text-zinc-500 group-open:rotate-180 transition-transform">▾</span>
      </summary>
      <p class="text-[11px] text-zinc-500 mt-2 mb-3 leading-relaxed">
        Regeltechnisch legal als Commander, aber ohne echte wiederholbare Engine oder mit zu wenig Support in deiner Sammlung – meistens deutlich stärker als normale Karte im Deck.
      </p>
      <div class="space-y-2.5">
        ${weakCommanders.map((rec, idx) => renderCommanderCard(rec, idx, true)).join('')}
      </div>
    </details>
  ` : '';

  const pwHintHtml = ineligiblePlaneswalkers.length > 0 ? `
    <div class="df-card-inset rounded-xl p-3 space-y-1">
      <p class="text-[11px] font-semibold text-zinc-300">Hinweis zu Planeswalkern</p>
      <p class="text-[11px] text-zinc-400 leading-relaxed">
        <strong>${ineligiblePlaneswalkers.slice(0, 3).map(p => escapeHtml(p.name)).join(', ')}</strong>${ineligiblePlaneswalkers.length > 3 ? ` (+${ineligiblePlaneswalkers.length - 3} weitere)` : ''} ${ineligiblePlaneswalkers.length === 1 ? 'ist ein regulärer Planeswalker' : 'sind reguläre Planeswalker'}. Im Commander-Format dürfen Planeswalker nur Commander sein, wenn explizit <em>„can be your commander“</em> auf der Karte steht – sie können aber regulär in den 99 Karten mitspielen.
      </p>
    </div>
  ` : '';

  body.innerHTML = mainHtml + weakHtml + pwHintHtml;
}

// Tastatur-Navigation für das 3D-Karussell (← / →)
window.addEventListener('keydown', (e) => {
  const finderModal = document.getElementById('commander-finder-modal');
  const cardModal = document.getElementById('card-modal');
  if (!finderModal || finderModal.classList.contains('hidden')) return;
  if (cardModal && !cardModal.classList.contains('hidden')) return;
  if (finderViewMode !== 'carousel') return;

  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    const { recommendations, allCommanders } = recommendCommandersFromCollection(state.collection);
    const pool = (finderCarouselIncludeWeak || recommendations.length === 0) ? allCommanders : recommendations;
    if (pool.length > 1) {
      e.preventDefault();
      stepFinderCarousel(e.key === 'ArrowRight' ? 1 : -1, pool.length);
    }
  }
});

// Init
window.addEventListener('DOMContentLoaded', () => {
  renderAllViews();
  if (typeof renderTradeSummaryCard === 'function') renderTradeSummaryCard();
  syncFromRemoteDataJson({ manual: false });

  // Service Worker nur über http(s) registrieren (nicht bei lokalem file://)
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
});
