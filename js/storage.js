// ==========================================
// STATE, MULTI-DECK, LOCALSTORAGE & DATA.JSON SYNC
// ==========================================
const STORAGE_KEY = 'deckforge_state_v1';
const DATA_JSON_URL = './data.json';
const GH_SYNC_KEY = 'deckforge_gh_sync_v1'; // NUR lokal pro Gerät – wird NIE in data.json exportiert!
const DATA_SCHEMA_VERSION = 2;
const AVAILABLE_TAGS = ['Removal', 'Ramp', 'Card Draw', 'Finisher', 'Protection'];

function createEmptyDeck(name = 'Mein erstes Deck', id = null) {
  const now = new Date().toISOString();
  return {
    id: id || `deck-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    commanderId: null,
    cards: [], // Array of { id, qty, tags: [] }
    wants: [], // Array of strings (pro Deck)
    createdAt: now,
    updatedAt: now
  };
}

function makeDefaultState() {
  const firstDeck = createEmptyDeck('Mein erstes Deck', 'deck-default');
  return {
    collection: [], // Array of card objects
    decks: [firstDeck],
    activeDeckId: firstDeck.id,
    matchHistory: [], // Array of played tabletop matches for friend stats
    meta: {
      updatedAt: null,
      lastSyncedAt: null,
      dirty: false
    },
    filters: {
      onlyCommanders: false,
      matchIdentity: false,
      onlySynergy: false,
      sortBySynergy: false
    },
    viewMode: 'list', // 'list' | 'grid'
    guideExpanded: false,
    matchupExpanded: false,
    csvImportMode: 'sync', // 'sync' (Gesamt-Export abgleichen) | 'add' (Nur neue Scans addieren)
    jsonImportMode: 'merge' // 'merge' (Smart-Merge, schützt Decks) | 'replace' (1:1 Restore)
  };
}

// Demo-Daten (kuratiert aus den Nutzer-Pulls)
const DEMO_CARDS = [
  {
    id: 'demo-liesa',
    name: 'Liesa, Forgotten Archangel',
    mana_cost: '{2}{W}{W}{B}',
    cmc: 5,
    type_line: 'Legendary Creature — Angel',
    oracle_text: 'Flying, lifelink. Whenever another nontoken creature you control dies, return that card to its owner\'s hand at the beginning of the next end step. If a creature an opponent controls would die, exile it instead.',
    color_identity: ['W', 'B'],
    power: '4',
    toughness: '5',
    loyalty: null,
    price_eur: 4.50,
    quantity: 1,
    is_commander: true,
    image: 'https://placehold.co/240x336/18181b/f8f3dc?text=Liesa%2C+Forgotten+Archangel'
  },
  {
    id: 'demo-toxic-deluge',
    name: 'Toxic Deluge',
    mana_cost: '{2}{B}',
    cmc: 3,
    type_line: 'Sorcery',
    oracle_text: 'As an additional cost to cast this spell, pay X life. All creatures get -X/-X until end of turn.',
    color_identity: ['B'],
    price_eur: 7.04,
    quantity: 1,
    is_commander: false,
    image: 'https://placehold.co/240x336/18181b/a1a1aa?text=Toxic+Deluge'
  },
  {
    id: 'demo-blasphemous-edict',
    name: 'Blasphemous Edict',
    mana_cost: '{3}{B}{B}',
    cmc: 5,
    type_line: 'Sorcery',
    oracle_text: 'You may pay {B} rather than pay this spell\'s mana cost if there are thirteen or more creatures on the battlefield. Each player sacrifices thirteen creatures.',
    color_identity: ['B'],
    price_eur: 5.31,
    quantity: 1,
    is_commander: false,
    image: 'https://placehold.co/240x336/18181b/e4e4e7?text=Blasphemous+Edict'
  },
  {
    id: 'demo-flooded-strand',
    name: 'Flooded Strand',
    mana_cost: '',
    cmc: 0,
    type_line: 'Land',
    oracle_text: '{T}, Pay 1 life, Sacrifice Flooded Strand: Search your library for a Plains or Island card, put it onto the battlefield, then shuffle.',
    color_identity: [],
    price_eur: 15.87,
    quantity: 1,
    is_commander: false,
    image: 'https://placehold.co/240x336/1e293b/bae6fd?text=Flooded+Strand'
  },
  {
    id: 'demo-mossborn-hydra',
    name: 'Mossborn Hydra',
    mana_cost: '{2}{G}',
    cmc: 3,
    type_line: 'Creature — Elemental Hydra',
    oracle_text: 'Trample. Mossborn Hydra enters with a +1/+1 counter on it. Landfall — Whenever a land you control enters, double the number of +1/+1 counters on Mossborn Hydra.',
    color_identity: ['G'],
    power: '0',
    toughness: '0',
    loyalty: null,
    price_eur: 11.08,
    quantity: 1,
    is_commander: false,
    image: 'https://placehold.co/240x336/052e16/86efac?text=Mossborn+Hydra'
  },
  {
    id: 'demo-sapphire-medallion',
    name: 'Sapphire Medallion',
    mana_cost: '{2}',
    cmc: 2,
    type_line: 'Artifact',
    oracle_text: 'Blue spells you cast cost {1} less to cast.',
    color_identity: [],
    price_eur: 7.08,
    quantity: 1,
    is_commander: false,
    image: 'https://placehold.co/240x336/1e3a8a/93c5fd?text=Sapphire+Medallion'
  },
  {
    id: 'demo-hare-apparent',
    name: 'Hare Apparent',
    mana_cost: '{1}{W}',
    cmc: 2,
    type_line: 'Creature — Rabbit Noble',
    oracle_text: 'When Hare Apparent enters, create a number of 1/1 white Rabbit creature tokens equal to the number of other creatures you control named Hare Apparent. A deck can have any number of cards named Hare Apparent.',
    color_identity: ['W'],
    power: '2',
    toughness: '2',
    loyalty: null,
    price_eur: 1.77,
    quantity: 4,
    is_commander: false,
    image: 'https://placehold.co/240x336/27272a/fef3c7?text=Hare+Apparent'
  },
  {
    id: 'demo-sphinx-ambassador',
    name: 'Sphinx Ambassador',
    mana_cost: '{5}{U}{U}',
    cmc: 7,
    type_line: 'Creature — Sphinx',
    oracle_text: 'Flying. Whenever Sphinx Ambassador deals combat damage to a player, search that player\'s library for a card, then that player names a card. If you searched for a creature card that isn\'t the named card, you may put it onto the battlefield under your control.',
    color_identity: ['U'],
    power: '5',
    toughness: '5',
    loyalty: null,
    price_eur: 1.50,
    quantity: 1,
    is_commander: false,
    image: 'https://placehold.co/240x336/172554/60a5fa?text=Sphinx+Ambassador'
  },
  {
    id: 'demo-leyline-axe',
    name: 'Leyline Axe',
    mana_cost: '{4}',
    cmc: 4,
    type_line: 'Artifact — Equipment',
    oracle_text: 'If this card is in your opening hand, you may begin the game with it on the battlefield. Equipped creature gets +1/+1 and has double strike and trample. Equip {3}',
    color_identity: [],
    price_eur: 3.52,
    quantity: 2,
    is_commander: false,
    image: 'https://placehold.co/240x336/27272a/93c5fd?text=Leyline+Axe'
  },
  {
    id: 'demo-sundering-eruption',
    name: 'Sundering Eruption',
    mana_cost: '{2}{R}',
    cmc: 3,
    type_line: 'Sorcery',
    oracle_text: 'Destroy target land. Its controller may search their library for a basic land card, put it onto the battlefield tapped, then shuffle. Creatures without flying can\'t block this turn.',
    color_identity: ['R'],
    price_eur: 1.53,
    quantity: 1,
    is_commander: false,
    image: 'https://placehold.co/240x336/450a0a/fca5a5?text=Sundering+Eruption'
  },
  {
    id: 'demo-kaito',
    name: 'Kaito, Cunning Infiltrator',
    mana_cost: '{1}{U}{U}',
    cmc: 3,
    type_line: 'Legendary Planeswalker — Kaito',
    oracle_text: '+1: Up to one target creature you control can\'t be blocked this turn. Draw a card, then discard a card. -2: Create a 2/1 blue Ninja creature token.',
    color_identity: ['U'],
    power: null,
    toughness: null,
    loyalty: '4',
    price_eur: 2.15,
    quantity: 1,
    is_commander: false,
    image: 'https://placehold.co/240x336/172554/bfdbfe?text=Kaito'
  },
  {
    id: 'demo-amphibian-downpour',
    name: 'Amphibian Downpour',
    mana_cost: '{2}{U}',
    cmc: 3,
    type_line: 'Enchantment — Aura',
    oracle_text: 'Flash, Storm. Enchant creature. Enchanted creature loses all abilities and is a blue Frog creature with base power and toughness 1/1.',
    color_identity: ['U'],
    price_eur: 1.83,
    quantity: 1,
    is_commander: false,
    image: 'https://placehold.co/240x336/1e3a8a/bfdbfe?text=Amphibian+Downpour'
  },
  {
    id: 'demo-argent-dais',
    name: 'Argent Dais',
    mana_cost: '{1}{W}',
    cmc: 2,
    type_line: 'Artifact',
    oracle_text: 'Whenever two or more creatures attack, put an oil counter on Argent Dais. {2}, {T}, Remove two oil counters from Argent Dais: Exile another target nonland permanent. Its controller draws two cards.',
    color_identity: ['W'],
    price_eur: 0.79,
    quantity: 1,
    is_commander: false,
    image: 'https://placehold.co/240x336/27272a/f8f3dc?text=Argent+Dais'
  }
];

function normalizeCardObject(c) {
  const typeLine = String(c.type_line || '');
  const oracleText = String(c.oracle_text || '');
  return {
    id: String(c.id),
    name: String(c.name || 'Unbekannte Karte'),
    mana_cost: String(c.mana_cost || ''),
    cmc: Number(c.cmc) || 0,
    type_line: typeLine,
    oracle_text: oracleText,
    color_identity: Array.isArray(c.color_identity) ? c.color_identity.filter(Boolean) : [],
    power: c.power ?? null,
    toughness: c.toughness ?? null,
    loyalty: c.loyalty ?? null,
    rarity: c.rarity || null,
    price_eur: Number(c.price_eur) || 0,
    quantity: Math.max(1, parseInt(c.quantity, 10) || 1),
    is_commander: Boolean(c.is_commander) ||
      (typeLine.includes('Legendary') && typeLine.includes('Creature')) ||
      oracleText.toLowerCase().includes('can be your commander'),
    is_virtual_basic: Boolean(c.is_virtual_basic),
    image: String(c.image || `https://placehold.co/240x336/18181b/e4e4e7?text=${encodeURIComponent(c.name || 'MTG')}`)
  };
}

function normalizeDeckObject(rawDeck, validIds, fallbackName = 'Deck') {
  const now = new Date().toISOString();
  const commanderId = typeof rawDeck?.commanderId === 'string' && (!validIds || validIds.has(rawDeck.commanderId))
    ? rawDeck.commanderId
    : null;

  const cards = Array.isArray(rawDeck?.cards)
    ? rawDeck.cards
        .filter(e => e && typeof e.id === 'string' && (!validIds || validIds.has(e.id)) && e.id !== commanderId)
        .map(e => ({
          id: e.id,
          qty: Math.max(1, parseInt(e.qty, 10) || 1),
          tags: Array.isArray(e.tags) ? e.tags.filter(t => typeof t === 'string') : [],
          ...(typeof e.pile === 'string' && e.pile.trim() ? { pile: e.pile.trim() } : {})
        }))
    : [];

  const customPiles = Array.isArray(rawDeck?.customPiles)
    ? [...new Set(rawDeck.customPiles.map(p => String(p || '').trim()).filter(Boolean))]
    : [];

  const wants = Array.isArray(rawDeck?.wants)
    ? rawDeck.wants.map(w => String(w || '').trim()).filter(Boolean)
    : [];

  return {
    id: typeof rawDeck?.id === 'string' && rawDeck.id.trim()
      ? rawDeck.id.trim()
      : `deck-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: String(rawDeck?.name || fallbackName).trim() || fallbackName,
    commanderId,
    cards,
    ...(customPiles.length > 0 ? { customPiles } : {}),
    wants,
    isDemo: Boolean(rawDeck?.isDemo) || rawDeck?.id === 'deck-demo-liesa',
    createdAt: typeof rawDeck?.createdAt === 'string' ? rawDeck.createdAt : now,
    updatedAt: typeof rawDeck?.updatedAt === 'string' ? rawDeck.updatedAt : now
  };
}

function isDemoCard(card) {
  return Boolean(card && typeof card.id === 'string' && card.id.startsWith('demo-'));
}

function isDemoDeck(deck) {
  if (!deck) return false;
  if (deck.isDemo || deck.id === 'deck-demo-liesa') return true;
  if (deck.commanderId && deck.commanderId.startsWith('demo-')) return true;
  return Array.isArray(deck.cards) && deck.cards.length > 0 && deck.cards.every(e => String(e.id || '').startsWith('demo-'));
}

// Entfernt alle Demo-Karten und Demo-Decks sauber, sobald echte Nutzerdaten geladen werden
function purgeDemoDataFromState() {
  const hadDemoCards = state.collection.some(isDemoCard);
  const hadDemoDecks = state.decks.some(isDemoDeck);
  if (!hadDemoCards && !hadDemoDecks) return false;

  state.collection = state.collection.filter(c => !isDemoCard(c));

  const realDecks = state.decks
    .filter(d => !isDemoDeck(d))
    .map(d => ({
      ...d,
      commanderId: d.commanderId && !d.commanderId.startsWith('demo-') ? d.commanderId : null,
      cards: (d.cards || []).filter(e => !String(e.id || '').startsWith('demo-'))
    }));

  if (realDecks.length === 0) {
    const fresh = createEmptyDeck('Mein erstes Deck', 'deck-default');
    state.decks = [fresh];
    state.activeDeckId = fresh.id;
  } else {
    state.decks = realDecks;
    if (!realDecks.some(d => d.id === state.activeDeckId)) {
      state.activeDeckId = realDecks[0].id;
    }
  }
  return true;
}

function getActiveDeck(st = state) {
  if (!st) return createEmptyDeck();
  if (!Array.isArray(st.decks) || st.decks.length === 0) {
    const fresh = createEmptyDeck('Mein erstes Deck', 'deck-default');
    st.decks = [fresh];
    st.activeDeckId = fresh.id;
  }
  let active = st.decks.find(d => d.id === st.activeDeckId);
  if (!active) {
    active = st.decks[0];
    st.activeDeckId = active.id;
  }
  return active;
}

// Liefert ein kompaktes State-View-Objekt für Engine-Funktionen (collection + aktives deck + wants)
function getActiveDeckContext(st = state) {
  const active = getActiveDeck(st);
  return {
    collection: st.collection || [],
    deck: active,
    wants: active.wants || []
  };
}

let state = loadState();
let simLibrary = [];
let simHand = [];
let remoteSyncInfo = {
  status: 'checking', // 'checking' | 'available' | 'empty' | 'unavailable'
  updatedAt: null,
  count: 0,
  deckCount: 0,
  payload: null
};
let pendingRemotePayload = null;

function loadState() {
  const defaults = makeDefaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);

    let collection = Array.isArray(parsed.collection)
      ? parsed.collection.filter(c => c && typeof c.id === 'string').map(normalizeCardObject)
      : [];

    // Falls Demo- und echte Karten aus einem früheren Test gemischt vorliegen: Demo-Reste automatisch entfernen
    const hasDemoCards = collection.some(isDemoCard);
    const hasRealCards = collection.some(c => !isDemoCard(c) && !c.is_virtual_basic);
    if (hasDemoCards && hasRealCards) {
      collection = collection.filter(c => !isDemoCard(c));
    }

    const validIds = new Set(collection.map(c => c.id));

    let decks = [];
    if (Array.isArray(parsed.decks) && parsed.decks.length > 0) {
      decks = parsed.decks
        .filter(d => !(hasDemoCards && hasRealCards && isDemoDeck(d)))
        .map((d, idx) => normalizeDeckObject(d, validIds, `Deck ${idx + 1}`));
      if (decks.length === 0) decks = defaults.decks;
    } else if (parsed.deck || Array.isArray(parsed.wants)) {
      // Automatische Migration v1 -> v2 (verlustfrei!)
      const migrated = normalizeDeckObject({
        id: 'deck-default',
        name: 'Mein erstes Deck',
        commanderId: parsed.deck?.commanderId || null,
        cards: parsed.deck?.cards || [],
        wants: Array.isArray(parsed.wants) ? parsed.wants : []
      }, validIds, 'Mein erstes Deck');
      decks = [migrated];
    } else {
      decks = defaults.decks;
    }

    const activeDeckId = decks.some(d => d.id === parsed.activeDeckId) ? parsed.activeDeckId : decks[0].id;

    return {
      ...defaults,
      ...parsed,
      collection,
      decks,
      activeDeckId,
      matchHistory: Array.isArray(parsed.matchHistory) ? parsed.matchHistory : [],
      meta: { ...defaults.meta, ...(parsed.meta || {}) },
      filters: { ...defaults.filters, ...(parsed.filters || {}) },
      csvImportMode: parsed.csvImportMode === 'add' ? 'add' : 'sync',
      jsonImportMode: parsed.jsonImportMode === 'replace' ? 'replace' : 'merge'
    };
  } catch (e) {
    return defaults;
  }
}

function saveState({ touchData = true, touchActiveDeck = true } = {}) {
  const now = new Date().toISOString();
  if (touchData) {
    state.meta = {
      ...(state.meta || makeDefaultState().meta),
      updatedAt: now,
      dirty: true
    };
    if (touchActiveDeck) {
      const active = getActiveDeck(state);
      if (active) active.updatedAt = now;
    }
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    if (typeof showToast === 'function') {
      showToast('Speicher voll – bitte weniger Daten speichern');
    }
  }
  if (touchData && typeof renderSyncStatus === 'function' && document.getElementById('sync-status-badge')) {
    renderSyncStatus();
  }
}

function hasUserData(data) {
  if (!data || typeof data !== 'object') return false;
  if (Array.isArray(data.collection) && data.collection.length > 0) return true;
  if (Array.isArray(data.decks)) {
    return data.decks.some(d =>
      Boolean(d?.commanderId) ||
      (Array.isArray(d?.cards) && d.cards.length > 0) ||
      (Array.isArray(d?.wants) && d.wants.length > 0)
    );
  }
  return (
    (Array.isArray(data.wants) && data.wants.length > 0) ||
    Boolean(data.deck?.commanderId) ||
    (Array.isArray(data.deck?.cards) && data.deck.cards.length > 0)
  );
}

function parseTimestamp(iso) {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? 0 : ms;
}

function formatDateTime(iso) {
  const ms = parseTimestamp(iso);
  if (!ms) return '—';
  try {
    return new Intl.DateTimeFormat('de-DE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(ms));
  } catch (e) {
    return iso;
  }
}

function buildExportPayload(updatedAt = state.meta?.updatedAt || new Date().toISOString()) {
  const active = getActiveDeck(state);
  return {
    schemaVersion: DATA_SCHEMA_VERSION,
    app: 'DeckForge',
    updatedAt,
    activeDeckId: active.id,
    collection: state.collection,
    decks: state.decks,
    matchHistory: Array.isArray(state.matchHistory) ? state.matchHistory : []
  };
}

function validateAndNormalizeDataPayload(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Ungültiges JSON-Format');
  }
  if (!Array.isArray(raw.collection)) {
    throw new Error('Feld "collection" fehlt oder ist ungültig');
  }

  const seenIds = new Set();
  const collection = [];
  raw.collection
    .filter(c => c && typeof c === 'object' && typeof c.id === 'string' && c.id.trim().length > 0)
    .forEach(c => {
      const norm = normalizeCardObject(c);
      if (seenIds.has(norm.id)) {
        const existing = collection.find(x => x.id === norm.id);
        if (existing) existing.quantity = Math.max(existing.quantity, norm.quantity);
        return;
      }
      seenIds.add(norm.id);
      collection.push(norm);
    });

  const validIds = new Set(collection.map(c => c.id));
  let decks = [];

  if (Array.isArray(raw.decks) && raw.decks.length > 0) {
    decks = raw.decks.map((d, idx) => normalizeDeckObject(d, validIds, `Deck ${idx + 1}`));
  } else if (raw.deck || Array.isArray(raw.wants)) {
    // Abwärtskompatibilität für schemaVersion 1
    decks = [
      normalizeDeckObject({
        id: 'deck-default',
        name: 'Mein erstes Deck',
        commanderId: raw.deck?.commanderId || null,
        cards: raw.deck?.cards || [],
        wants: Array.isArray(raw.wants) ? raw.wants : []
      }, validIds, 'Mein erstes Deck')
    ];
  }

  const activeDeckId = typeof raw.activeDeckId === 'string' && decks.some(d => d.id === raw.activeDeckId)
    ? raw.activeDeckId
    : (decks[0]?.id || null);

  const updatedAt = typeof raw.updatedAt === 'string' && parseTimestamp(raw.updatedAt) > 0
    ? raw.updatedAt
    : null;

  return {
    schemaVersion: Number(raw.schemaVersion) || DATA_SCHEMA_VERSION,
    updatedAt,
    activeDeckId,
    collection,
    decks,
    matchHistory: Array.isArray(raw.matchHistory) ? raw.matchHistory : []
  };
}

// ==========================================
// SMART-MERGE FÜR JSON (KEIN DUPLIZIEREN, KEIN DECK-VERLUST!)
// ==========================================
function mergeImportedDataIntoState(normalized, { markClean = false } = {}) {
  // Demo-Daten bereinigen, sobald echte (nicht-Demo) JSON-Daten importiert werden
  const incomingIsReal = normalized.collection.some(c => !isDemoCard(c));
  if (incomingIsReal) {
    purgeDemoDataFromState();
  }

  const byId = new Map(state.collection.map(c => [c.id, c]));
  const byName = new Map(state.collection.map(c => [c.name.trim().toLowerCase(), c]));
  const idRemap = new Map(); // falls Karte unter anderem Printing/ID schon lokal existiert

  let addedCards = 0;
  let updatedCards = 0;

  normalized.collection.forEach(inc => {
    const exactMatch = byId.get(inc.id);
    if (exactMatch) {
      // Kein blindes Verdoppeln! Stückzahl auf Maximum angleichen, bessere Metadaten übernehmen
      const nextQty = Math.max(exactMatch.quantity || 1, inc.quantity || 1);
      if (nextQty !== exactMatch.quantity) updatedCards += 1;
      exactMatch.quantity = nextQty;
      if (!exactMatch.oracle_text && inc.oracle_text) exactMatch.oracle_text = inc.oracle_text;
      if (!exactMatch.power && inc.power) { exactMatch.power = inc.power; exactMatch.toughness = inc.toughness; }
      if (!exactMatch.loyalty && inc.loyalty) exactMatch.loyalty = inc.loyalty;
      if ((!exactMatch.price_eur || exactMatch.price_eur === 0) && inc.price_eur > 0) exactMatch.price_eur = inc.price_eur;
      return;
    }

    const nameKey = inc.name.trim().toLowerCase();
    const sameName = byName.get(nameKey);
    if (sameName && !inc.is_virtual_basic) {
      // Gleiche Karte (anderes Printing): nicht duplizieren, ID für eingehende Decks ummappen
      sameName.quantity = Math.max(sameName.quantity || 1, inc.quantity || 1);
      idRemap.set(inc.id, sameName.id);
      updatedCards += 1;
      return;
    }

    const clone = structuredClone(inc);
    state.collection.push(clone);
    byId.set(clone.id, clone);
    byName.set(nameKey, clone);
    addedCards += 1;
  });

  // Decks mergen: bestehende Decks bleiben ALLE erhalten!
  const localDecksById = new Map(state.decks.map(d => [d.id, d]));
  let addedDecks = 0;
  let updatedDecks = 0;

  const remapDeck = (deck) => {
    const mapId = (id) => idRemap.get(id) || id;
    const remappedCommander = deck.commanderId ? mapId(deck.commanderId) : null;
    const mergedCardsMap = new Map();
    (deck.cards || []).forEach(entry => {
      const targetId = mapId(entry.id);
      if (targetId === remappedCommander) return;
      if (mergedCardsMap.has(targetId)) {
        const prev = mergedCardsMap.get(targetId);
        prev.qty = Math.max(prev.qty, entry.qty);
        prev.tags = [...new Set([...(prev.tags || []), ...(entry.tags || [])])];
      } else {
        mergedCardsMap.set(targetId, { id: targetId, qty: entry.qty, tags: [...(entry.tags || [])] });
      }
    });
    return {
      ...deck,
      commanderId: remappedCommander,
      cards: [...mergedCardsMap.values()]
    };
  };

  (normalized.decks || []).forEach(incDeckRaw => {
    const incDeck = remapDeck(incDeckRaw);
    const incHasContent = Boolean(incDeck.commanderId) || incDeck.cards.length > 0 || incDeck.wants.length > 0;
    if (!incHasContent) return;

    const existing = localDecksById.get(incDeck.id);
    if (!existing) {
      // Falls lokales Standard-Deck komplett leer ist, dieses sauber befüllen statt leeres Dummy-Deck stehenzulassen
      if (state.decks.length === 1 && !state.decks[0].commanderId && state.decks[0].cards.length === 0 && state.decks[0].wants.length === 0) {
        state.decks = [incDeck];
        state.activeDeckId = incDeck.id;
        localDecksById.clear();
        localDecksById.set(incDeck.id, incDeck);
        addedDecks += 1;
      } else {
        state.decks.push(incDeck);
        localDecksById.set(incDeck.id, incDeck);
        addedDecks += 1;
      }
      return;
    }

    // Gleiche Deck-ID: prüfen ob lokal leer oder eingehend neuer
    const existingEmpty = !existing.commanderId && existing.cards.length === 0 && existing.wants.length === 0;
    const incNewer = parseTimestamp(incDeck.updatedAt) > parseTimestamp(existing.updatedAt);
    if (existingEmpty || incNewer) {
      const idx = state.decks.findIndex(d => d.id === existing.id);
      if (idx !== -1) {
        // Wants aus beiden vereinen, damit nichts verloren geht
        incDeck.wants = [...new Set([...(incDeck.wants || []), ...(existing.wants || [])])];
        state.decks[idx] = incDeck;
        updatedDecks += 1;
      }
    }
  });

  if (!state.decks.some(d => d.id === state.activeDeckId) && state.decks.length > 0) {
    state.activeDeckId = state.decks[0].id;
  }

  // Match-Historie duplikatfrei vereinen
  if (Array.isArray(normalized.matchHistory) && normalized.matchHistory.length > 0) {
    const existingIds = new Set((state.matchHistory || []).map(m => m.id));
    state.matchHistory = [
      ...(state.matchHistory || []),
      ...normalized.matchHistory.filter(m => m && m.id && !existingIds.has(m.id))
    ].sort((a, b) => parseTimestamp(b.date) - parseTimestamp(a.date));
  }

  simLibrary = [];
  simHand = [];

  const now = new Date().toISOString();
  state.meta = {
    updatedAt: now,
    lastSyncedAt: markClean ? (normalized.updatedAt || now) : (state.meta?.lastSyncedAt || null),
    dirty: !markClean
  };

  saveState({ touchData: false });
  pendingRemotePayload = null;
  document.getElementById('sync-conflict-banner')?.classList.add('hidden');

  if (typeof renderAllViews === 'function') renderAllViews();
  return { addedCards, updatedCards, addedDecks, updatedDecks };
}

function applyImportedData(normalized, { markClean = true } = {}) {
  state.collection = normalized.collection;
  state.decks = normalized.decks.length > 0
    ? normalized.decks
    : [createEmptyDeck('Mein erstes Deck', 'deck-default')];
  state.activeDeckId = normalized.activeDeckId && state.decks.some(d => d.id === normalized.activeDeckId)
    ? normalized.activeDeckId
    : state.decks[0].id;
  state.matchHistory = Array.isArray(normalized.matchHistory) ? normalized.matchHistory : [];
  simLibrary = [];
  simHand = [];

  const ts = normalized.updatedAt || new Date().toISOString();
  state.meta = {
    updatedAt: ts,
    lastSyncedAt: markClean ? ts : (state.meta?.lastSyncedAt || null),
    dirty: !markClean
  };

  saveState({ touchData: false });
  pendingRemotePayload = null;
  document.getElementById('sync-conflict-banner')?.classList.add('hidden');

  if (typeof renderAllViews === 'function') {
    renderAllViews();
  }
}

function setCsvImportMode(mode) {
  state.csvImportMode = mode === 'add' ? 'add' : 'sync';
  saveState({ touchData: false });
  if (typeof renderSyncStatus === 'function') renderSyncStatus();
}

function setJsonImportMode(mode) {
  state.jsonImportMode = mode === 'replace' ? 'replace' : 'merge';
  saveState({ touchData: false });
  if (typeof renderSyncStatus === 'function') renderSyncStatus();
}

function getCollectionTotalCopies(collection) {
  return (collection || []).reduce((sum, c) => sum + (c.quantity || 1), 0);
}

function exportDataJson() {
  const now = new Date().toISOString();
  state.meta = {
    updatedAt: now,
    lastSyncedAt: now,
    dirty: false
  };
  saveState({ touchData: false });

  const payload = buildExportPayload(now);
  const jsonString = JSON.stringify(payload, null, 2) + '\n';
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = 'data.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  if (typeof renderSyncStatus === 'function') renderSyncStatus();
  if (typeof showToast === 'function') {
    const totalCopies = getCollectionTotalCopies(state.collection);
    showToast(`data.json exportiert (${totalCopies} Karten · ${state.decks.length} Decks)`);
  }
}

async function handleDataJsonUpload(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const normalized = validateAndNormalizeDataPayload(parsed);

    if (state.jsonImportMode === 'replace' || !hasUserData(state)) {
      applyImportedData(normalized, { markClean: true });
      showToast(`data.json wiederhergestellt (${normalized.collection.length} Karten · ${state.decks.length} Decks)`);
    } else {
      const res = mergeImportedDataIntoState(normalized, { markClean: false });
      showToast(`Smart-Merge: +${res.addedCards} Karten, +${res.addedDecks} Decks (Decks geschützt)`);
    }
    switchTab('collection');
  } catch (err) {
    showToast(`Ungültige data.json: ${err.message || 'Fehler beim Lesen'}`);
  } finally {
    event.target.value = '';
  }
}

function showSyncConflictBanner(remoteNormalized, customMessage) {
  pendingRemotePayload = remoteNormalized;
  const banner = document.getElementById('sync-conflict-banner');
  const textEl = document.getElementById('sync-conflict-text');
  if (!banner || !textEl) return;
  textEl.textContent = customMessage ||
    `Server-Stand vom ${formatDateTime(remoteNormalized.updatedAt)} (${remoteNormalized.collection.length} Karten · ${remoteNormalized.decks.length} Deck(s)). Wähle Smart-Merge (schützt deine lokalen Decks) oder 1:1 übernehmen.`;
  banner.classList.remove('hidden');
}

function mergePendingRemoteData() {
  if (!pendingRemotePayload) return;
  const res = mergeImportedDataIntoState(pendingRemotePayload, { markClean: false });
  showToast(`Server-Stand gemergt (+${res.addedCards} Karten, +${res.addedDecks} Decks)`);
}

function applyPendingRemoteData() {
  if (!pendingRemotePayload) return;
  const count = pendingRemotePayload.collection.length;
  applyImportedData(pendingRemotePayload, { markClean: true });
  showToast(`Server-Stand übernommen (${count} Karten)`);
}

function dismissSyncConflict() {
  pendingRemotePayload = null;
  document.getElementById('sync-conflict-banner')?.classList.add('hidden');
}

async function syncFromRemoteDataJson({ manual = false } = {}) {
  remoteSyncInfo.status = 'checking';
  if (typeof renderSyncStatus === 'function') renderSyncStatus();

  try {
    const resp = await fetch(DATA_JSON_URL, { cache: 'no-store' });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const raw = await resp.json();
    const normalized = validateAndNormalizeDataPayload(raw);

    if (!hasUserData(normalized)) {
      remoteSyncInfo = {
        status: 'empty',
        updatedAt: normalized.updatedAt,
        count: 0,
        deckCount: 0,
        payload: normalized
      };
      if (typeof renderSyncStatus === 'function') renderSyncStatus();
      if (manual) showToast('data.json auf dem Server ist noch leer');
      return;
    }

    remoteSyncInfo = {
      status: 'available',
      updatedAt: normalized.updatedAt,
      count: getCollectionTotalCopies(normalized.collection),
      uniqueCount: normalized.collection.length,
      deckCount: normalized.decks.length,
      payload: normalized
    };

    const localHasData = hasUserData(state);
    const localTs = parseTimestamp(state.meta?.updatedAt);
    const remoteTs = parseTimestamp(normalized.updatedAt);
    const isDirty = Boolean(state.meta?.dirty);
    const remoteTotal = getCollectionTotalCopies(normalized.collection);

    if (!localHasData) {
      applyImportedData(normalized, { markClean: true });
      showToast(`Aus data.json geladen (${remoteTotal} Karten)`);
      return;
    }

    if (manual) {
      if (remoteTs > 0 && remoteTs === localTs && !isDirty) {
        renderSyncStatus();
        showToast('Bereits auf dem Stand von data.json');
        return;
      }
      if (isDirty) {
        renderSyncStatus();
        showSyncConflictBanner(
          normalized,
          `Du hast lokale Änderungen. Server-Stand: ${remoteTotal} Karten · ${normalized.decks.length} Deck(s) (${formatDateTime(normalized.updatedAt)}).`
        );
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      applyImportedData(normalized, { markClean: true });
      showToast(`Aus data.json aktualisiert (${remoteTotal} Karten)`);
      return;
    }

    if (remoteTs > localTs) {
      if (!isDirty) {
        applyImportedData(normalized, { markClean: true });
        showToast(`Neuer Stand aus data.json geladen (${remoteTotal} Karten)`);
      } else {
        renderSyncStatus();
        showSyncConflictBanner(normalized);
      }
      return;
    }

    if (typeof renderSyncStatus === 'function') renderSyncStatus();
  } catch (err) {
    remoteSyncInfo = {
      status: 'unavailable',
      updatedAt: null,
      count: 0,
      deckCount: 0,
      payload: null
    };
    if (typeof renderSyncStatus === 'function') renderSyncStatus();
    if (manual) {
      showToast('Keine ./data.json erreichbar (nur über Server/GitHub verfügbar)');
    }
  }
}

function renderSyncStatus() {
  const badge = document.getElementById('sync-status-badge');
  const localEl = document.getElementById('sync-local-meta');
  const remoteEl = document.getElementById('sync-remote-meta');
  if (badge && localEl && remoteEl) {
    const localHasData = hasUserData(state);
    const isDirty = Boolean(state.meta?.dirty);
    const localTs = state.meta?.updatedAt;

    if (!localHasData) {
      localEl.textContent = 'Leer (0 Karten)';
    } else {
      const totalCopies = getCollectionTotalCopies(state.collection);
      localEl.textContent = `${totalCopies} Karten (${state.collection.length} versch.) · ${formatDateTime(localTs)}`;
    }

    if (remoteSyncInfo.status === 'checking') {
      remoteEl.textContent = 'Prüfe ./data.json...';
    } else if (remoteSyncInfo.status === 'available') {
      remoteEl.textContent = `${remoteSyncInfo.count} Karten (${remoteSyncInfo.uniqueCount || remoteSyncInfo.count} versch.) · ${formatDateTime(remoteSyncInfo.updatedAt)}`;
    } else if (remoteSyncInfo.status === 'empty') {
      remoteEl.textContent = 'Vorhanden (noch leer)';
    } else {
      remoteEl.textContent = 'Nicht erreichbar (Offline / Lokal)';
    }

    if (isDirty && localHasData) {
      badge.className = 'shrink-0 px-2.5 py-1 rounded-md text-[10px] font-semibold bg-amber-500/15 border border-amber-400/35 text-amber-200';
      badge.textContent = 'Export offen';
    } else if (localHasData && state.meta?.lastSyncedAt) {
      badge.className = 'shrink-0 px-2.5 py-1 rounded-md text-[10px] font-semibold bg-emerald-500/15 border border-emerald-400/35 text-emerald-300';
      badge.textContent = 'Synchron';
    } else {
      badge.className = 'shrink-0 px-2.5 py-1 rounded-md text-[10px] font-semibold bg-obsidian-850 border border-white/10 text-zinc-300';
      badge.textContent = 'Lokal';
    }
  }

  // Import-Modus-Toggles aktualisieren
  const csvSyncBtn = document.getElementById('csv-mode-sync-btn');
  const csvAddBtn = document.getElementById('csv-mode-add-btn');
  if (csvSyncBtn && csvAddBtn) {
    const isSync = state.csvImportMode !== 'add';
    csvSyncBtn.className = `flex-1 py-2 px-2.5 rounded-lg text-[11px] font-semibold border transition ${
      isSync ? 'bg-zinc-100 border-zinc-100 text-obsidian-950' : 'bg-obsidian-950 border-white/10 text-zinc-400'
    }`;
    csvAddBtn.className = `flex-1 py-2 px-2.5 rounded-lg text-[11px] font-semibold border transition ${
      !isSync ? 'bg-zinc-100 border-zinc-100 text-obsidian-950' : 'bg-obsidian-950 border-white/10 text-zinc-400'
    }`;
  }

  const jsonMergeBtn = document.getElementById('json-mode-merge-btn');
  const jsonReplaceBtn = document.getElementById('json-mode-replace-btn');
  if (jsonMergeBtn && jsonReplaceBtn) {
    const isMerge = state.jsonImportMode !== 'replace';
    jsonMergeBtn.className = `flex-1 py-2 px-2.5 rounded-lg text-[11px] font-semibold border transition ${
      isMerge ? 'bg-zinc-100 border-zinc-100 text-obsidian-950' : 'bg-obsidian-950 border-white/10 text-zinc-400'
    }`;
    jsonReplaceBtn.className = `flex-1 py-2 px-2.5 rounded-lg text-[11px] font-semibold border transition ${
      !isMerge ? 'bg-amber-500/20 border-amber-400/40 text-amber-200' : 'bg-obsidian-950 border-white/10 text-zinc-400'
    }`;
  }

  renderGitHubSyncControls();
}

// ==========================================
// 1-KLICK GITHUB CLOUD-SYNC (DIREKT VOM IPHONE IN DATA.JSON!)
// ==========================================
function loadGitHubSyncConfig() {
  try {
    const raw = localStorage.getItem(GH_SYNC_KEY);
    if (!raw) return { repo: 'maz0o/deckforge', branch: 'main', path: 'data.json', token: '' };
    const p = JSON.parse(raw);
    return {
      repo: String(p.repo || 'maz0o/deckforge').trim(),
      branch: String(p.branch || 'main').trim(),
      path: String(p.path || 'data.json').trim().replace(/^\/+/, ''),
      token: String(p.token || '').trim()
    };
  } catch (e) {
    return { repo: 'maz0o/deckforge', branch: 'main', path: 'data.json', token: '' };
  }
}

function saveGitHubSyncConfig() {
  const repo = (document.getElementById('gh-sync-repo')?.value || 'maz0o/deckforge').trim();
  const branch = (document.getElementById('gh-sync-branch')?.value || 'main').trim();
  const token = (document.getElementById('gh-sync-token')?.value || '').trim();

  if (!/^[^/\s]+\/[^/\s]+$/.test(repo)) {
    showToast('Bitte Repo im Format „benutzer/repo“ eingeben');
    return;
  }
  const cfg = { repo, branch: branch || 'main', path: 'data.json', token };
  localStorage.setItem(GH_SYNC_KEY, JSON.stringify(cfg));
  renderGitHubSyncControls();
  showToast(token ? 'GitHub 1-Klick-Sync gespeichert (nur lokal auf diesem Gerät)' : 'GitHub-Token entfernt');
}

function clearGitHubSyncToken() {
  const cfg = loadGitHubSyncConfig();
  cfg.token = '';
  localStorage.setItem(GH_SYNC_KEY, JSON.stringify(cfg));
  const input = document.getElementById('gh-sync-token');
  if (input) input.value = '';
  renderGitHubSyncControls();
  showToast('GitHub-Token gelöscht');
}

function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

let _ghPushBusy = false;

function renderGitHubSyncControls() {
  const cfg = loadGitHubSyncConfig();
  const hasToken = Boolean(cfg.token);
  const pushBtn = document.getElementById('gh-push-btn');
  const statusEl = document.getElementById('gh-sync-status-pill');
  const repoEl = document.getElementById('gh-sync-repo');
  const branchEl = document.getElementById('gh-sync-branch');
  const tokenEl = document.getElementById('gh-sync-token');

  if (repoEl && !repoEl.value) repoEl.value = cfg.repo;
  if (branchEl && !branchEl.value) branchEl.value = cfg.branch;
  if (tokenEl && document.activeElement !== tokenEl) tokenEl.value = cfg.token;

  if (pushBtn) {
    pushBtn.classList.toggle('hidden', !hasToken);
    pushBtn.disabled = _ghPushBusy;
    pushBtn.textContent = _ghPushBusy
      ? 'Speichere auf GitHub…'
      : `Auf GitHub speichern (${cfg.repo})`;
  }
  if (statusEl) {
    statusEl.textContent = hasToken ? 'Verbunden' : 'Nicht eingerichtet';
    statusEl.className = hasToken
      ? 'text-[10px] font-semibold text-emerald-400'
      : 'text-[10px] text-zinc-500';
  }
}

async function pushDataJsonToGitHub() {
  if (_ghPushBusy) return;
  const cfg = loadGitHubSyncConfig();
  if (!cfg.token) {
    showToast('Bitte zuerst deinen GitHub-Token unter „GitHub 1-Klick-Sync“ eintragen');
    return;
  }

  _ghPushBusy = true;
  renderGitHubSyncControls();

  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${cfg.token}`,
    'X-GitHub-Api-Version': '2022-11-28'
  };
  const apiUrl = `https://api.github.com/repos/${cfg.repo}/contents/${cfg.path}`;

  try {
    // 1) Aktuelle Datei-SHA abrufen (falls data.json bereits existiert)
    let currentSha = null;
    const getResp = await fetch(`${apiUrl}?ref=${encodeURIComponent(cfg.branch)}`, { headers, cache: 'no-store' });
    if (getResp.ok) {
      const meta = await getResp.json();
      currentSha = meta.sha || null;
    } else if (getResp.status !== 404) {
      const errJson = await getResp.json().catch(() => ({}));
      throw new Error(errJson.message || `HTTP ${getResp.status}`);
    }

    // 2) Sauberes data.json-Payload bauen (enthält KEIN Token!)
    const nowIso = new Date().toISOString();
    state.meta.updatedAt = nowIso;
    const payload = buildExportPayload();
    const jsonString = JSON.stringify(payload, null, 2) + '\n';
    const contentB64 = utf8ToBase64(jsonString);
    const totalCopies = getCollectionTotalCopies(state.collection);

    const putBody = {
      message: `Sync DeckForge data.json (${totalCopies} Karten, ${state.decks.length} Decks)`,
      content: contentB64,
      branch: cfg.branch
    };
    if (currentSha) putBody.sha = currentSha;

    const putResp = await fetch(apiUrl, {
      method: 'PUT',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify(putBody)
    });

    if (!putResp.ok) {
      const errJson = await putResp.json().catch(() => ({}));
      throw new Error(errJson.message || `HTTP ${putResp.status}`);
    }

    state.meta.dirty = false;
    state.meta.lastSyncedAt = nowIso;
    remoteSyncInfo = {
      status: 'available',
      updatedAt: nowIso,
      count: totalCopies,
      uniqueCount: state.collection.length,
      deckCount: state.decks.length,
      payload
    };
    saveState({ touchData: false });
    showToast('data.json direkt auf GitHub gespeichert! (GitHub Pages aktualisiert gleich)');
  } catch (err) {
    showToast(`GitHub-Sync fehlgeschlagen: ${err.message || 'Token/Rechte prüfen'}`);
  } finally {
    _ghPushBusy = false;
    renderSyncStatus();
  }
}
