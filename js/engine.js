// ==========================================
// DECKFORGE SYNERGY & DECK-DOCTOR ENGINE
// ==========================================

const CORE_UTILITY_ROLES = new Set([
  'Ramp',
  'Card Draw',
  'Removal',
  'Boardwipe',
  'Protection',
  'Tutor',
  'Finisher'
]);

const BASIC_LAND_NAMES = new Set([
  'plains', 'island', 'swamp', 'mountain', 'forest', 'wastes',
  'snow-covered plains', 'snow-covered island', 'snow-covered swamp',
  'snow-covered mountain', 'snow-covered forest'
]);

const NON_CREATURE_SUBTYPES = new Set([
  'aura', 'equipment', 'vehicle', 'fortification', 'treasure', 'clue', 'food', 'blood',
  'map', 'powerstone', 'saga', 'shrine', 'class', 'case', 'room', 'curse', 'rune',
  'plains', 'island', 'swamp', 'mountain', 'forest', 'gate', 'desert', 'cave', 'locus',
  'sphere', 'tower', 'mine', 'power-plant', 'urza', 'urza\'s', 'arcane', 'lesson', 'trap',
  'adventure', 'omen', 'battle', 'siege', 'bobblehead', 'attraction', 'contraption'
]);

const COLOR_NAMES_DE = {
  W: 'Weiß',
  U: 'Blau',
  B: 'Schwarz',
  R: 'Rot',
  G: 'Grün'
};

const BASIC_LAND_CATALOG = {
  W: { id: 'basic-plains', name: 'Plains', labelDe: 'Ebene', type_line: 'Basic Land — Plains', oracle_text: '({T}: Add {W}.)', color_identity: ['W'], image: 'https://placehold.co/240x336/27272a/f8f3dc?text=Plains' },
  U: { id: 'basic-island', name: 'Island', labelDe: 'Insel', type_line: 'Basic Land — Island', oracle_text: '({T}: Add {U}.)', color_identity: ['U'], image: 'https://placehold.co/240x336/172554/93c5fd?text=Island' },
  B: { id: 'basic-swamp', name: 'Swamp', labelDe: 'Sumpf', type_line: 'Basic Land — Swamp', oracle_text: '({T}: Add {B}.)', color_identity: ['B'], image: 'https://placehold.co/240x336/18181b/a1a1aa?text=Swamp' },
  R: { id: 'basic-mountain', name: 'Mountain', labelDe: 'Gebirge', type_line: 'Basic Land — Mountain', oracle_text: '({T}: Add {R}.)', color_identity: ['R'], image: 'https://placehold.co/240x336/450a0a/fca5a5?text=Mountain' },
  G: { id: 'basic-forest', name: 'Forest', labelDe: 'Wald', type_line: 'Basic Land — Forest', oracle_text: '({T}: Add {G}.)', color_identity: ['G'], image: 'https://placehold.co/240x336/052e16/86efac?text=Forest' },
  C: { id: 'basic-wastes', name: 'Wastes', labelDe: 'Ödnis', type_line: 'Basic Land', oracle_text: '{T}: Add {C}.', color_identity: [], image: 'https://placehold.co/240x336/27272a/d4d4d8?text=Wastes' }
};

function isLegalCommander(card) {
  if (!card) return false;
  const type = String(card.type_line || '');
  const oracle = String(card.oracle_text || '').toLowerCase();
  return Boolean(card.is_commander) ||
    (type.includes('Legendary') && type.includes('Creature')) ||
    oracle.includes('can be your commander');
}

function isNonCommanderPlaneswalker(card) {
  if (!card) return false;
  const type = String(card.type_line || '');
  return type.includes('Planeswalker') && !isLegalCommander(card);
}

function formatCardStats(card) {
  if (!card) return '';
  if (card.power !== null && card.power !== undefined && card.toughness !== null && card.toughness !== undefined && String(card.power) !== '') {
    return `${card.power}/${card.toughness}`;
  }
  if (card.loyalty !== null && card.loyalty !== undefined && String(card.loyalty) !== '') {
    return `Loyalität ${card.loyalty}`;
  }
  return '';
}

function isColorSubset(cardColors, commanderColors) {
  return (cardColors || []).every(c => (commanderColors || []).includes(c));
}

function getPrimaryType(typeLine) {
  const t = (typeLine || '').toLowerCase();
  if (t.includes('land')) return 'Länder';
  if (t.includes('creature')) return 'Kreaturen';
  if (t.includes('instant') || t.includes('sorcery')) return 'Spontanzauber & Hexereien';
  if (t.includes('artifact') || t.includes('enchantment')) return 'Artefakte & Verzauberungen';
  return 'Sonstige';
}

function isBasicLand(card) {
  if (!card) return false;
  const type = (card.type_line || '').toLowerCase();
  const name = (card.name || '').trim().toLowerCase();
  return type.includes('basic') || BASIC_LAND_NAMES.has(name);
}

function allowsAnyNumber(card) {
  const oracle = (card?.oracle_text || '').toLowerCase();
  return oracle.includes('a deck can have any number of cards named') ||
    oracle.includes('a deck can have up to seven cards named') ||
    oracle.includes('a deck can have up to nine cards named');
}

function getCardSubtypes(card) {
  const typeLine = card?.type_line || '';
  const parts = typeLine.split(/[—–]/);
  if (parts.length < 2) return [];
  const mainType = parts[0].toLowerCase();
  const isCreatureLike = mainType.includes('creature') || mainType.includes('kindred') || mainType.includes('tribal');
  const rawSubtypes = parts.slice(1).join(' ').replace(/\/\//g, ' ').split(/\s+/)
    .map(s => s.trim().toLowerCase())
    .filter(Boolean);
  if (!isCreatureLike) return [];
  return [...new Set(rawSubtypes.filter(s => !NON_CREATURE_SUBTYPES.has(s)))];
}

function detectTribalCare(card) {
  const oracle = (card?.oracle_text || '').toLowerCase();
  const ownSubtypes = getCardSubtypes(card);
  const caredTribes = new Set();

  // Prüfe, ob der Oracle-Text explizit einen eigenen oder bekannten Kreaturentyp nennt
  const commonTribes = [
    ...ownSubtypes,
    'angel', 'vampire', 'zombie', 'elf', 'goblin', 'dragon', 'wizard', 'soldier',
    'knight', 'merfolk', 'sliver', 'dino', 'dinosaur', 'pirate', 'rogue', 'cleric',
    'shaman', 'druid', 'spirit', 'demon', 'cat', 'dog', 'bird', 'rabbit', 'squirrel',
    'rat', 'faerie', 'ninja', 'samurai', 'warrior', 'ally', 'human', 'treefolk',
    'elemental', 'hydra', 'sphinx', 'eldrazi', 'phyrexian', 'skeleton', 'assassin',
    'outlaw', 'lizard', 'mouse', 'otter', 'bat', 'frog'
  ];

  const tribalTriggers = [
    'other ', 'each ', 'another ', 'whenever a ', 'whenever an ', 'whenever one or more ',
    'for each ', 'you control', 'spells you cast', 'creature type', 'changeling'
  ];
  const hasTribalLanguage = tribalTriggers.some(t => oracle.includes(t));

  if (hasTribalLanguage) {
    commonTribes.forEach(tribe => {
      if (!tribe || tribe.length < 3) return;
      const escaped = tribe.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`\\b${escaped}s?\\b`, 'i');
      // Nicht nur den eigenen Kartennamen treffen — wir testen explizit im Oracle-Text
      const oracleWithoutSelfName = oracle.replaceAll((card?.name || '').toLowerCase(), '');
      if (re.test(oracleWithoutSelfName)) {
        caredTribes.add(tribe);
      }
    });
  }

  return {
    subtypes: ownSubtypes,
    caredTribes: [...caredTribes],
    isChangeling: oracle.includes('changeling') || oracle.includes('choose a creature type')
  };
}

// ==========================================
// ==========================================
// UMFASSENDE ROLLEN- & MECHANIK-ANALYSE (MEMOISIERT FÜR 60-FPS-UI)
// ==========================================
const _profileCache = new WeakMap();
const _synergyCache = new Map();

function analyzeCardProfile(card) {
  if (!card) {
    return {
      tags: [],
      mechanics: [],
      roles: [],
      subtypes: [],
      caredTribes: [],
      isLand: false,
      isSacOutlet: false,
      isDeathPayoff: false,
      isTokenMaker: false,
      isTokenPayoff: false,
      isBlink: false,
      isEtbCard: false,
      isCounterMaker: false,
      isCounterPayoff: false,
      isLifegainEnabler: false,
      isLifegainPayoff: false,
      isGraveyardPayoff: false,
      isGraveyardEnabler: false,
      isSpellPayoff: false,
      isCheapSpell: false,
      isArtifactPayoff: false,
      isEnchantmentPayoff: false,
      isVoltronPiece: false,
      isLandfallPayoff: false,
      isLandRamp: false,
      isFetchLand: false
    };
  }

  const fp = `${card.name || ''}|${card.type_line || ''}|${card.oracle_text || ''}|${card.cmc || 0}`;
  const cached = _profileCache.get(card);
  if (cached && cached.fp === fp) return cached.result;
  const result = _analyzeCardProfileUncached(card);
  _profileCache.set(card, { fp, result });
  return result;
}

function _analyzeCardProfileUncached(card) {

  const name = (card.name || '').toLowerCase();
  const type = (card.type_line || '').toLowerCase();
  const oracle = (card.oracle_text || '').toLowerCase();
  const text = `${oracle} ${type}`;
  const cmc = Number(card.cmc) || 0;
  const isLand = type.includes('land');
  const isCreature = type.includes('creature');
  const isInstantOrSorcery = type.includes('instant') || type.includes('sorcery');
  const isArtifact = type.includes('artifact');
  const isEnchantment = type.includes('enchantment');
  const isEquipment = type.includes('equipment');
  const isAura = type.includes('aura');

  const roles = new Set();
  const mechanics = new Set();

  // Fetch-Land Erkennung (kein echter Ramp, nur Color-Fixing + Landfall-Trigger!)
  const isFetchLand = isLand && oracle.includes('sacrifice') && oracle.includes('search your library for a');

  // 1) RAMP (sauber getrennt von normalen Ländern & Fetch-Ländern!)
  const isLandRamp = !isLand && (
    /search your library for (?:a|up to \w+) (?:basic )?(?:land|plains|island|swamp|mountain|forest)/.test(oracle) ||
    oracle.includes('put a land card from your hand onto the battlefield') ||
    oracle.includes('you may play an additional land')
  );
  const producesManaNonLand = !isLand && (
    /add \{[wubrgc]/.test(oracle) ||
    oracle.includes('add one mana of any') ||
    oracle.includes('add two mana') ||
    oracle.includes('add three mana') ||
    oracle.includes('add mana') ||
    (oracle.includes('create') && oracle.includes('treasure token'))
  );
  const isCostReducer = !isLand && /spells you cast cost \{\d+\} less|cost \{\d+\} less to cast/.test(oracle);
  const isFastRampLand = isLand && (
    oracle.includes('add {c}{c}') ||
    oracle.includes('add an amount of') ||
    oracle.includes('for each') && oracle.includes('add {')
  );
  if (isLandRamp || producesManaNonLand || isCostReducer || isFastRampLand) {
    roles.add('Ramp');
  }

  // 2) CARD DRAW / CARD ADVANTAGE
  const isCardDraw = (
    /draw (?:a|two|three|four|x|\d+) cards?/.test(oracle) ||
    oracle.includes('draws a card') ||
    oracle.includes('draws two cards') ||
    oracle.includes('draw cards equal to') ||
    (oracle.includes('exile the top') && (oracle.includes('you may play') || oracle.includes('you may cast'))) ||
    oracle.includes('investigate') ||
    oracle.includes('connive') ||
    oracle.includes('monarch')
  );
  if (isCardDraw) roles.add('Card Draw');

  // 3) BOARDWIPE vs. SINGLE REMOVAL
  const isBoardwipe = (
    oracle.includes('destroy all') ||
    oracle.includes('exile all') ||
    oracle.includes('each player sacrifices') ||
    /all creatures get -[x\d]+\/-[x\d]+/.test(oracle) ||
    /deals \d+ damage to each creature/.test(oracle) ||
    oracle.includes('return all creatures to their owners') ||
    oracle.includes('return all nonland permanents to their owners') ||
    oracle.includes('choose one creature, then sacrifice the rest')
  );
  if (isBoardwipe) roles.add('Boardwipe');

  const isSingleRemoval = !isBoardwipe && (
    /destroy target (?:creature|artifact|enchantment|permanent|nonland|planeswalker|land)/.test(oracle) ||
    /exile (?:another )?target (?:creature|artifact|enchantment|permanent|nonland|planeswalker|spell)/.test(oracle) ||
    oracle.includes('counter target') ||
    oracle.includes('loses all abilities') ||
    /target creature gets -[x\d]+\/-[x\d]+/.test(oracle) ||
    /deals (?:\d+|x) damage to (?:any target|target creature)/.test(oracle) ||
    oracle.includes('target player sacrifices') ||
    oracle.includes('each opponent sacrifices') ||
    /return target (?:creature|nonland permanent) to its owner/.test(oracle) ||
    oracle.includes('fight target creature') ||
    oracle.includes('deals damage equal to its power to target creature')
  );
  if (isSingleRemoval) roles.add('Removal');

  // 4) PROTECTION
  const isProtection = (
    oracle.includes('hexproof') ||
    oracle.includes('indestructible') ||
    oracle.includes('shroud') ||
    oracle.includes('phase out') ||
    oracle.includes('phases out') ||
    oracle.includes('protection from') ||
    oracle.includes('counter target spell') ||
    oracle.includes('ward') ||
    oracle.includes('regenerate') ||
    oracle.includes('prevent all combat damage') ||
    oracle.includes('can\'t be countered')
  );
  if (isProtection) roles.add('Protection');

  // 5) TUTOR (nicht nur Land-Suche)
  const isTutor = oracle.includes('search your library for a') &&
    !(/search your library for (?:a|up to \w+) (?:basic )?(?:land|plains|island|swamp|mountain|forest)/.test(oracle));
  if (isTutor) roles.add('Tutor');

  // 6) FINISHER / WINCON
  const isFinisher = (
    oracle.includes('you win the game') ||
    oracle.includes('extra turn') ||
    oracle.includes('additional combat phase') ||
    oracle.includes('each opponent loses') ||
    oracle.includes('double strike') ||
    /creatures you control get \+[x3-9]\d*\/\+[x3-9]\d*/.test(oracle) ||
    (oracle.includes('trample') && (oracle.includes('double the number') || cmc >= 6)) ||
    oracle.includes('lose half their life') ||
    oracle.includes('deals combat damage to a player') && cmc >= 6
  );
  if (isFinisher) roles.add('Finisher');

  // --- ARCHETYP- & SYNERGIE-MECHANIKEN ---

  // 7) ARISTOCRATS: Sac-Outlet vs. Death-Payoff
  const isSacOutlet = !isFetchLand && (
    /sacrifice (?:a|another|x|\d+) (?:creature|permanent|artifact|token)/.test(oracle) ||
    oracle.includes('exploit') ||
    oracle.includes('edict') ||
    oracle.includes('each player sacrifices')
  );
  const isDeathPayoff = (
    /whenever (?:another |a |one or more )?(?:nontoken )?creatures? (?:you control )?dies/.test(oracle) ||
    /when .* dies/.test(oracle) ||
    oracle.includes('if a creature an opponent controls would die') ||
    oracle.includes('whenever you sacrifice') ||
    oracle.includes('morbid')
  );
  if (isSacOutlet || isDeathPayoff) mechanics.add('Opfer / Death');

  // 8) TOKENS
  const isTokenMaker = /create (?:a|two|three|four|x|\d+|that many|a number of) .*token/.test(oracle) ||
    oracle.includes('populate') ||
    oracle.includes('amass') ||
    oracle.includes('offspring') ||
    oracle.includes('mobilize');
  const isTokenPayoff = (
    oracle.includes('creature tokens you control') ||
    oracle.includes('twice that many of those tokens') ||
    oracle.includes('for each creature you control') ||
    oracle.includes('creatures you control get +') ||
    oracle.includes('convoke')
  );
  if (isTokenMaker || isTokenPayoff) mechanics.add('Tokens');

  // 9) FRIEDHOF / REANIMATOR
  const isGraveyardPayoff = (
    /return .* from (?:your|a|any) graveyard to (?:the battlefield|your hand)/.test(oracle) ||
    oracle.includes('from your graveyard onto the battlefield') ||
    oracle.includes('cast .* from your graveyard') ||
    /cast .* from (?:your |a |among cards in )?graveyards?/.test(oracle) ||
    /play lands .* from (?:your |a |among cards in )?graveyards?/.test(oracle) ||
    oracle.includes('creature cards in all graveyards') ||
    oracle.includes('creature cards in your graveyard') ||
    oracle.includes('return that card to its owner\'s hand') ||
    oracle.includes('exile .* from .* graveyard') ||
    oracle.includes('escape') ||
    oracle.includes('flashback') ||
    oracle.includes('unearth') ||
    oracle.includes('embalm') ||
    oracle.includes('delve')
  );
  const isGraveyardEnabler = (
    oracle.includes('mill') ||
    oracle.includes('dredge') ||
    oracle.includes('surveil') ||
    oracle.includes('discard a card') ||
    oracle.includes('entomb') ||
    oracle.includes('into your graveyard')
  );
  if (isGraveyardPayoff || isGraveyardEnabler) mechanics.add('Friedhof');

  // 10) +1/+1 MARKEN
  const isCounterMaker = (
    oracle.includes('+1/+1 counter') ||
    oracle.includes('proliferate') ||
    oracle.includes('bolster') ||
    oracle.includes('support ') ||
    oracle.includes('evolve') ||
    oracle.includes('mentor') ||
    oracle.includes('training')
  );
  const isCounterPayoff = (
    oracle.includes('double the number of +1/+1 counters') ||
    oracle.includes('each creature you control with a +1/+1 counter') ||
    oracle.includes('whenever one or more +1/+1 counters') ||
    oracle.includes('for each +1/+1 counter') ||
    oracle.includes('proliferate')
  );
  if (isCounterMaker || isCounterPayoff) mechanics.add('+1/+1 Marken');

  // 11) LIFEGAIN / DRAIN
  const isLifegainEnabler = oracle.includes('lifelink') || oracle.includes('gain ') && oracle.includes('life') || oracle.includes('extort');
  const isLifegainPayoff = oracle.includes('whenever you gain life') || oracle.includes('if you gained life') || oracle.includes('pay x life') || oracle.includes('pay life');
  if (isLifegainEnabler || isLifegainPayoff) mechanics.add('Lifegain');

  // 12) ETB / BLINK
  const isBlink = (
    /exile .*?(?:creature|permanent).*?return (?:it|them|that card|those cards) to the battlefield/.test(oracle) ||
    oracle.includes('blink') ||
    oracle.includes('triggers an additional time')
  );
  const isEtbCard = isCreature && (
    /when .* enters/.test(oracle) ||
    oracle.includes('whenever another creature enters')
  );
  if (isBlink || (isEtbCard && oracle.includes('whenever another creature enters'))) {
    mechanics.add('ETB / Blink');
  }

  // 13) LANDFALL
  const isLandfallPayoff = oracle.includes('landfall') || oracle.includes('whenever a land you control enters') || oracle.includes('whenever a land enters');
  if (isLandfallPayoff) mechanics.add('Landfall');

  // 14) SPELLSLINGER
  const isSpellPayoff = (
    oracle.includes('whenever you cast an instant or sorcery') ||
    oracle.includes('whenever you cast a noncreature spell') ||
    oracle.includes('instant and sorcery spells you cast') ||
    oracle.includes('magecraft') ||
    oracle.includes('prowess') ||
    oracle.includes('storm') ||
    oracle.includes('copy target instant') ||
    oracle.includes('copy that spell')
  );
  const isCheapSpell = isInstantOrSorcery && cmc <= 2;
  if (isSpellPayoff) mechanics.add('Spellslinger');

  // 15) ARTEFAKTE
  const isArtifactPayoff = (
    oracle.includes('whenever an artifact enters') ||
    oracle.includes('whenever you cast an artifact') ||
    oracle.includes('artifacts you control') ||
    oracle.includes('for each artifact') ||
    oracle.includes('affinity for artifacts') ||
    oracle.includes('improvise') ||
    oracle.includes('metalcraft')
  );
  if (isArtifactPayoff) mechanics.add('Artefakte');

  // 16) VERZAUBERUNGEN
  const isEnchantmentPayoff = (
    oracle.includes('whenever you cast an enchantment') ||
    oracle.includes('whenever an enchantment enters') ||
    oracle.includes('enchantments you control') ||
    oracle.includes('constellation') ||
    oracle.includes('for each enchantment')
  );
  if (isEnchantmentPayoff) mechanics.add('Verzauberungen');

  // 17) VOLTRON / EQUIPMENT / AURAS
  const isVoltronPiece = isEquipment || (isAura && !oracle.includes('loses all abilities') && !oracle.includes('can\'t attack')) ||
    oracle.includes('equipped creature') || oracle.includes('enchanted creature') ||
    oracle.includes('whenever you attach') || oracle.includes('equipment you control');
  if (isVoltronPiece) mechanics.add('Voltron / Equip');

  // 18) FLIEGER / EVASION
  const hasEvasion = oracle.includes('flying') || oracle.includes('can\'t be blocked') || oracle.includes('unblockable') || oracle.includes('shadow');
  if (hasEvasion) mechanics.add('Flieger / Evasion');

  // 19) TRIBAL
  const tribal = detectTribalCare(card);
  if (tribal.caredTribes.length > 0) mechanics.add('Tribal');

  // Kombiniertes Tag-Array (Mechaniken + Rollen)
  const tags = [...new Set([...mechanics, ...roles])];

  return {
    tags,
    mechanics: [...mechanics],
    roles: [...roles],
    subtypes: tribal.subtypes,
    caredTribes: tribal.caredTribes,
    isChangeling: tribal.isChangeling,
    isLand,
    isCreature,
    isArtifact,
    isEnchantment,
    isInstantOrSorcery,
    isSacOutlet,
    isDeathPayoff,
    isTokenMaker,
    isTokenPayoff,
    isBlink,
    isEtbCard,
    isCounterMaker,
    isCounterPayoff,
    isLifegainEnabler,
    isLifegainPayoff,
    isGraveyardPayoff,
    isGraveyardEnabler,
    isSpellPayoff,
    isCheapSpell,
    isArtifactPayoff,
    isEnchantmentPayoff,
    isVoltronPiece,
    isLandfallPayoff,
    isLandRamp,
    isFetchLand,
    hasEvasion
  };
}

function detectCardTags(card) {
  return analyzeCardProfile(card).tags;
}

// ==========================================
// AUSGETÜFTELTE SYNERGIE-BEWERTUNG (MEMOISIERT PRO COMMANDER+KARTE)
// ==========================================
function getSynergyInfo(card, commander) {
  if (!card || !commander || card.id === commander.id) {
    return { score: 0, rawScore: 0, isLegal: true, kind: 'none', reason: '', explanation: '', sharedTags: [] };
  }

  const cacheKey = `${commander.id}|${card.id}|${(card.color_identity || []).join('')}|${(commander.color_identity || []).join('')}|${(card.oracle_text || '').length}|${(commander.oracle_text || '').length}`;
  const hit = _synergyCache.get(cacheKey);
  if (hit) return hit;

  const result = _getSynergyInfoUncached(card, commander);
  if (_synergyCache.size > 12000) _synergyCache.clear();
  _synergyCache.set(cacheKey, result);
  return result;
}

function _getSynergyInfoUncached(card, commander) {
  // STRIKTE FARBIDENTITÄT-PRÜFUNG ZUERST
  if (!isColorSubset(card.color_identity, commander.color_identity)) {
    return { score: 0, rawScore: 0, isLegal: false, kind: 'illegal', reason: '', explanation: '', sharedTags: [] };
  }

  const cmd = analyzeCardProfile(commander);
  const crd = analyzeCardProfile(card);
  const cmdNameShort = commander.name.split(',')[0];
  const sharedTags = crd.tags.filter(t => cmd.tags.includes(t));

  let rawScore = 0;
  let isDirectSynergy = false;
  const matchedReasons = [];
  const explanations = [];

  const addMatch = (pts, reason, explanation, direct = true) => {
    rawScore += pts;
    if (direct) isDirectSynergy = true;
    if (reason && !matchedReasons.includes(reason)) matchedReasons.push(reason);
    if (explanation && !explanations.includes(explanation)) explanations.push(explanation);
  };

  // --- 1) ARISTOCRATS / OPFER / FRIEDHOF ---
  const cmdAristocrats = cmd.isDeathPayoff || cmd.isSacOutlet || cmd.isGraveyardPayoff;
  if (cmdAristocrats) {
    if (crd.roles.includes('Boardwipe')) {
      addMatch(4,
        `Massen-Removal mit starken Triggern für ${cmdNameShort}`,
        `Wenn viele Kreaturen gleichzeitig sterben, löst ${cmdNameShort} direkt mehrere Fähigkeiten auf einmal aus – du räumst das Board ab und baust gleichzeitig massiven Kartenvorteil auf.`
      );
    }
    if (cmd.isDeathPayoff && crd.isSacOutlet) {
      addMatch(4,
        `perfektes Opfer-Outlet für ${cmdNameShort}`,
        `Ein zuverlässiges Opfer-Outlet lässt dich selbst bestimmen, wann Kreaturen sterben – so löst du ${cmdNameShort} auf Befehl aus und schützt deine Kreaturen vor gegnerischem Exile-Removal.`
      );
    } else if (cmd.isSacOutlet && crd.isDeathPayoff) {
      addMatch(4,
        `starker Todes-Payoff für die Opfer-Effekte von ${cmdNameShort}`,
        `Jedes Mal, wenn du für ${cmdNameShort} eine Kreatur opferst, verwandelt diese Karte den Verlust direkt in zusätzlichen Schaden, Karten oder Board-Kontrolle.`
      );
    } else if (crd.isSacOutlet || crd.isDeathPayoff) {
      addMatch(3,
        `verstärkt die Opfer-/Death-Engine von ${cmdNameShort}`,
        `Beide Karten arbeiten über sterbende Kreaturen und sorgen dafür, dass selbst gegnerisches Removal oder Block-Tausche zu deinem Vorteil ausfallen.`
      );
    }
    if (crd.isTokenMaker) {
      addMatch(3,
        `liefert günstiges Opfermaterial für ${cmdNameShort}`,
        `Tokens sind ideales „Futter“ für Opfer-Effekte: Sie blocken Angriffe ab und lösen danach Todes-Trigger bei ${cmdNameShort} aus, ohne echte Handkarten zu verbrauchen.`
      );
    }
    if (crd.isGraveyardPayoff || crd.isGraveyardEnabler) {
      addMatch(3,
        `stärkt die Friedhofs-Schleife rund um ${cmdNameShort}`,
        `Da ${cmdNameShort} Wert aus sterbenden Kreaturen oder dem Friedhof zieht, holst du damit Schlüsselkarten wieder zurück und bleibst im Lategame kaum aufzuhalten.`
      );
    }
  }

  // --- 2) +1/+1 MARKEN ---
  if (cmd.isCounterMaker || cmd.isCounterPayoff) {
    if (crd.isCounterPayoff) {
      addMatch(4,
        `vervielfacht den +1/+1-Marken-Schneeball von ${cmdNameShort}`,
        `Payoffs für +1/+1-Marken machen aus einzelnen Marken blitzschnell spielentscheidenden Druck auf alle Gegner.`
      );
    } else if (crd.isCounterMaker) {
      addMatch(3,
        `füttert ${cmdNameShort} mit zusätzlichen +1/+1-Marken`,
        `Je schneller Marken liegen, desto eher wachsen deine Kreaturen aus kleinem Removal heraus und skalieren mit dem Spielplan von ${cmdNameShort}.`
      );
    }
  } else if (cmdAristocrats && (crd.isCounterMaker || crd.isCounterPayoff)) {
    addMatch(2,
      `skaliert Kreaturen & Death-Impact für ${cmdNameShort}`,
      `Zusätzliche +1/+1-Marken machen deine Kreaturen im Kampf bedrohlicher und erhöhen bei Effekten, die von Stärke abhängen, direkt den Ertrag beim Sterben.`
    );
  }

  // --- 3) TOKENS / GO-WIDE ---
  if (cmd.isTokenMaker || cmd.isTokenPayoff) {
    if (cmd.isTokenMaker && crd.isTokenPayoff) {
      addMatch(4,
        `belohnt dein breites Token-Board von ${cmdNameShort}`,
        `${cmdNameShort} liefert laufend Tokens – diese Karte macht daraus sofort massiven Kampfschaden, Mana oder Karten.`
      );
    } else if (crd.isTokenMaker) {
      addMatch(3,
        `verbreitert dein Token-Board für ${cmdNameShort}`,
        `Mehr Tokens bedeuten stärkere globale Buffs, sichere Blocker und deutlich mehr Druck auf den gesamten Tisch.`
      );
    }
  }

  // --- 4) ETB / BLINK ---
  if (cmd.isBlink && crd.isEtbCard) {
    addMatch(4,
      `starkes Blink-Ziel mit ETB-Effekt für ${cmdNameShort}`,
      `Immer wenn ${cmdNameShort} diese Kreatur blinkt, löst du ihren „Enters“-Effekt erneut aus – wie kostenloses Kartenziehen oder wiederholtes Removal.`
    );
  } else if (cmd.isEtbCard && crd.isBlink) {
    addMatch(4,
      `triggert den ETB-Effekt von ${cmdNameShort} mehrfach`,
      `Blink-Effekte lösen ${cmdNameShort} immer wieder neu aus und retten deinen Commander nebenbei vor gegnerischem Targeted Removal.`
    );
  }

  // --- 5) LANDFALL ---
  if (cmd.isLandfallPayoff) {
    if (crd.isLandRamp || crd.isFetchLand) {
      addMatch(4,
        `mehrfache Landfall-Trigger für ${cmdNameShort}`,
        `Zusätzliche Länder ins Spiel zu bringen (oder ein Fetch-Land zu opfern) löst ${cmdNameShort} zweimal oder öfter pro Zug aus.`
      );
    } else if (crd.isLandfallPayoff) {
      addMatch(3,
        `doppelter Landfall-Payoff neben ${cmdNameShort}`,
        `Jeder Land-Drop belohnt dich doppelt – schon ein einfaches Ramp-Spell erzeugt damit eine starke Kettenreaktion.`
      );
    }
  }

  // --- 6) SPELLSLINGER ---
  if (cmd.isSpellPayoff) {
    if (crd.isSpellPayoff) {
      addMatch(4,
        `verstärkt die Instant-/Sorcery-Engine mit ${cmdNameShort}`,
        `Jeder gespielte Zauber triggert gleich beide Karten und erzeugt eine kaum aufzuhaltende Value-Spirale.`
      );
    } else if (crd.isCheapSpell) {
      addMatch(3,
        `günstiger Zauber (CMC ${card.cmc}) für ${cmdNameShort}-Trigger`,
        `Spontanzauber und Hexereien für 1–2 Mana lassen dich mehrere Zauber pro Zug spielen und ${cmdNameShort} zuverlässig auslösen.`
      );
    }
  }

  // --- 7) ARTEFAKTE / VERZAUBERUNGEN / VOLTRON ---
  if (cmd.isArtifactPayoff && (crd.isArtifactPayoff || (crd.isArtifact && (card.cmc || 0) <= 3))) {
    addMatch(crd.isArtifactPayoff ? 4 : 3,
      `füttert die Artefakt-Synergie von ${cmdNameShort}`,
      `Günstige Artefakte und Artefakt-Payoffs sorgen dafür, dass ${cmdNameShort} ab den ersten Zügen konstant Value erzeugt.`
    );
  }
  if (cmd.isEnchantmentPayoff && (crd.isEnchantmentPayoff || crd.isEnchantment)) {
    addMatch(crd.isEnchantmentPayoff ? 4 : 3,
      `stärkt die Verzauberungs-Engine von ${cmdNameShort}`,
      `Jede Verzauberung löst Synergien rund um ${cmdNameShort} aus und baut ein schwer zu knackendes Board auf.`
    );
  }
  if (cmd.isVoltronPiece && (crd.isVoltronPiece || crd.roles.includes('Protection'))) {
    addMatch(3,
      `schützt oder verstärkt ${cmdNameShort} im Voltron-Spielplan`,
      `Equipment, Auren und Schutz machen ${cmdNameShort} zu einer schnellen Commander-Schadens-Bedrohung, die Gegner kaum entfernen können.`
    );
  }

  // --- 8) LIFEGAIN ---
  if (cmd.isLifegainPayoff && crd.isLifegainEnabler) {
    addMatch(4,
      `löst den Lifegain-Payoff von ${cmdNameShort} zuverlässig aus`,
      `Wiederholter Lifegain füttert die Fähigkeit von ${cmdNameShort} Runde für Runde und hält dich gegen aggressive Tische stabil.`
    );
  } else if (cmd.isLifegainEnabler && crd.isLifegainPayoff) {
    addMatch(3,
      `verwandelt den Lifegain von ${cmdNameShort} in echten Vorteil`,
      `Da ${cmdNameShort} deine Lebenspunkte nach oben treibt, kannst du starke Payoffs oder Lebenszahl-Effekte fast ohne Risiko nutzen.`
    );
  } else if ((cmd.isLifegainEnabler || cmdAristocrats) && crd.isLifegainEnabler) {
    addMatch(2,
      `stabilisiert deine Lebenspunkte rund um ${cmdNameShort}`,
      `Zusätzlicher Lifegain puffert eigene Lebenszahl-Effekte (z. B. schwarzer Card Draw / Boardwipes) ab und gewinnt dir Zeit.`
    );
  }

  // --- 9) TRIBAL-SYNERGIE ---
  const matchingTribeFromCmd = cmd.caredTribes.find(t => crd.subtypes.includes(t) || crd.isChangeling);
  const matchingTribeFromCard = crd.caredTribes.find(t => cmd.subtypes.includes(t));
  if (matchingTribeFromCmd) {
    const label = matchingTribeFromCmd.charAt(0).toUpperCase() + matchingTribeFromCmd.slice(1);
    addMatch(3,
      `passender Kreaturentyp (${label}) für ${cmdNameShort}`,
      `${cmdNameShort} belohnt ${label}-Karten direkt – diese Karte profitiert also von allen Tribal-Buffs und Triggern im Deck.`
    );
  } else if (matchingTribeFromCard) {
    const label = matchingTribeFromCard.charAt(0).toUpperCase() + matchingTribeFromCard.slice(1);
    addMatch(3,
      `Tribal-Support für ${cmdNameShort} (${label})`,
      `Diese Karte verstärkt gezielt ${label}-Kreaturen und wertet ${cmdNameShort} samt passender Unterstützung auf.`
    );
  }

  // --- 10) EVASION / TEMPO ---
  if (cmd.hasEvasion && crd.hasEvasion && rawScore === 0) {
    addMatch(2,
      `überfliegt Blocker gemeinsam mit ${cmdNameShort}`,
      `Evasion sorgt für konstanten Druck aus der Luft – ideal gegen Planeswalker oder den führenden Spieler.`
    );
  }

  // --- 11) ALLGEMEINE STAPLES (klare Trennung zu Commander-Synergie!) ---
  if (crd.roles.includes('Ramp') && (commander.cmc || 0) >= 4) {
    addMatch(rawScore > 0 ? 1 : 2,
      `bringt ${cmdNameShort} (${commander.cmc} Mana) früher ins Spiel`,
      `Weil ${cmdNameShort} ${commander.cmc} Mana kostet, hilft dir früher Ramp enorm, deinen Commander 1–2 Runden schneller auszuspielen und nach Removal sicher nachzucasten.`,
      rawScore > 0
    );
  } else if (crd.roles.includes('Ramp') && rawScore === 0) {
    addMatch(1,
      `solider Mana-Ramp für flüssige Züge`,
      `Beschleunigt dein Mana-Aufbau im Earlygame, damit du früher mehrere Zauber pro Zug spielen kannst.`,
      false
    );
  }

  if (crd.roles.includes('Card Draw') && rawScore === 0) {
    addMatch(1,
      `hält deine Hand rund um ${cmdNameShort} gefüllt`,
      `Card Draw verhindert, dass dir nach Boardwipes oder schnellen Zügen die Puste ausgeht.`,
      false
    );
  }
  if ((crd.roles.includes('Removal') || crd.roles.includes('Boardwipe')) && rawScore === 0) {
    addMatch(1,
      `wichtige Antwort gegen gegnerische Schlüsselkarten`,
      `Gezieltes Removal stoppt gegnerische Kombos und schützt den Spielplan von ${cmdNameShort}.`,
      false
    );
  }
  if (crd.roles.includes('Protection') && rawScore === 0) {
    addMatch(1,
      `schützt ${cmdNameShort} vor gegnerischem Removal`,
      `Commander wie ${cmdNameShort} ziehen viel Aufmerksamkeit auf sich – günstiger Schutz spart dir teure Commander-Tax.`,
      false
    );
  }
  if (crd.roles.includes('Tutor') && rawScore === 0) {
    addMatch(2,
      `sucht dir deine beste Synergie-Karte passend zur Situation`,
      `Tutoren erhöhen die Konstanz deines Decks massiv, weil du jederzeit dein fehlendes Kombo-Stück oder eine Antwort finden kannst.`,
      false
    );
  }

  // Score 0..3 Sterne berechnen
  let score = 0;
  if (rawScore >= 5) score = 3;
  else if (rawScore >= 3) score = 2;
  else if (rawScore >= 1) score = 1;

  if (score === 0) {
    return { score: 0, rawScore: 0, isLegal: true, kind: 'none', reason: '', explanation: '', sharedTags: [] };
  }

  const kind = isDirectSynergy ? 'synergy' : 'staple';
  let reason = matchedReasons.slice(0, 2).join(' · ');
  if (!reason && sharedTags.length > 0) {
    reason = `Passt zu ${cmdNameShort}: teilt ${sharedTags.slice(0, 2).join(' & ')}`;
  } else if (reason) {
    reason = isDirectSynergy ? `Synergie mit ${cmdNameShort}: ${reason}` : `Deck-Staple: ${reason}`;
  }

  const explanation = explanations.length > 0
    ? explanations.slice(0, 2).join(' ')
    : `Unterstützt den Spielplan von ${cmdNameShort} und verbessert die Konstanz deines Decks.`;

  return { score, rawScore, isLegal: true, kind, reason, explanation, sharedTags };
}

function getCommanderGuide(commander) {
  if (!commander) return null;
  const p = analyzeCardProfile(commander);
  const nameShort = commander.name.split(',')[0];
  const powerNum = Number(commander.power) || 0;
  const cmcNum = Number(commander.cmc) || 0;
  const isHardHitter = powerNum >= 5 && (p.hasEvasion || (commander.oracle_text || '').toLowerCase().includes('trample') || (commander.oracle_text || '').toLowerCase().includes('double strike'));

  if ((p.isDeathPayoff || p.isSacOutlet) && (p.isCounterMaker || p.isCounterPayoff)) {
    return {
      archetype: 'Aristocrats & Marken',
      difficulty: 'Mittel',
      speed: 'Ausgewogen (Midrange)',
      plan: `Mach ${nameShort} über +1/+1-Marken und kleine Opfer-Ketten schnell groß. Mit einem günstigen Opfer-Outlet bestimmst du selbst den Zeitpunkt, um das Board zu dominieren.`,
      phases: {
        early: 'Zug 1–3: Länder sichern, günstigen Ramp & frühe Opfer-Kreatur/Token-Produzenten legen.',
        mid: `Zug 4–6: ${nameShort} ausspielen, Marken sammeln und mit günstigen Tauschen/Opfern Value generieren.`,
        late: 'Wincon: Board mit großem Todestrigger, Token-Welle oder Lebensentzug (Drain) beenden.'
      },
      focus: ['Opfer / Death', '+1/+1 Marken', 'Tokens', 'Boardwipe'],
      ratios: ['~36–37 Länder', '~10 Ramp', '~10 Card Draw', '~10 Removal', '~25–30 Synergie'],
      targetLands: [36, 38]
    };
  }
  if (p.isDeathPayoff || p.isSacOutlet || p.isGraveyardPayoff) {
    return {
      archetype: 'Aristocrats / Friedhof',
      difficulty: 'Einsteigerfreundlich',
      speed: 'Ausgewogen (Midrange)',
      plan: `Nutze ${nameShort} als langlebige Value-Engine: Spiele günstige Kreaturen, Token-Produzenten und Opfer-Outlets, tausche aktiv ab und nutze den Friedhof als zweite Hand.`,
      phases: {
        early: 'Zug 1–3: Rampen & erste günstige Kreaturen/Tokens aufs Board bringen.',
        mid: `Zug 4–6: ${nameShort} ins Spiel bringen und über Opfer-Effekte oder gezielte Boardwipes Kartenvorteil erzwingen.`,
        late: 'Wincon: Gegner über wiederholte Friedhofs-Schleifen, Drain-Effekte oder Luftdruck auszehren.'
      },
      focus: ['Opfer / Death', 'Friedhof', 'Tokens', 'Boardwipe'],
      ratios: ['~36–37 Länder', '~10 Ramp', '~10 Card Draw', '~10–12 Removal', '~25 Synergie'],
      targetLands: [36, 38]
    };
  }
  if (p.isLandfallPayoff) {
    return {
      archetype: 'Landfall / Ramp',
      difficulty: 'Einsteigerfreundlich',
      speed: 'Ausgewogen (Midrange)',
      plan: `Priorisiere frühes Land-Ramp und Fetch-Länder, um ${nameShort} mehrfach pro Zug auszulösen. Jeder Land-Drop verwandelt sich direkt in Marken, Tokens oder Karten.`,
      phases: {
        early: 'Zug 1–3: Viele Länder legen und mit Land-Ramp schnell auf 5+ Mana beschleunigen.',
        mid: `Zug 4–6: ${nameShort} ausspielen und sofort 2+ Länder pro Zug für explosive Trigger nachlegen.`,
        late: 'Wincon: Riesige Kreaturen mit Trample oder massive Token-Wellen überrennen den Tisch.'
      },
      focus: ['Landfall', 'Ramp', 'Card Draw', 'Removal'],
      ratios: ['~38–40 Länder', '~12 Ramp', '~10 Card Draw', '~8–10 Removal', '~22–25 Synergie'],
      targetLands: [38, 41]
    };
  }
  if (p.isSpellPayoff) {
    return {
      archetype: 'Spellslinger',
      difficulty: 'Anspruchsvoll',
      speed: 'Schnell (Tempo/Combo)',
      plan: `Halte deine Mana-Kurve niedrig mit vielen 1–2 Mana Spontanzaubern und Hexereien, um ${nameShort} mehrmals pro Zug zu triggern und Gegner mit Tempo zu überrollen.`,
      phases: {
        early: 'Zug 1–3: Mana-Steine, Cost-Reducer & günstige Card-Draw-Cantrips spielen.',
        mid: `Zug 4–6: ${nameShort} mit Schutz ausspielen und pro Zug 2–3 günstige Spells verketten.`,
        late: 'Wincon: Großer Storm-/Burn-Zug, Spell-Kopien oder massive Token-Flut durch Spells.'
      },
      focus: ['Spellslinger', 'Card Draw', 'Removal', 'Protection'],
      ratios: ['~34–36 Länder', '~10 Ramp', '~12 Card Draw', '~10–12 Removal', '~25 Spells'],
      targetLands: [34, 37]
    };
  }
  if (p.isBlink) {
    return {
      archetype: 'Blink / ETB-Value',
      difficulty: 'Mittel',
      speed: 'Langsam (Control/Value)',
      plan: `Pack dein Deck voll mit Kreaturen, die beim Reinkommen Karten ziehen, Ramp liefern oder Bedrohungen entfernen – ${nameShort} verwandelt jede davon in eine wiederholbare Engine.`,
      phases: {
        early: 'Zug 1–3: Frühe ETB-Kreaturen (Ramp/Draw) & Mana-Steine legen.',
        mid: `Zug 4–6: ${nameShort} blinkt deine ETB-Kreaturen jede Runde für kostenlosen Karten- und Boardvorteil.`,
        late: 'Wincon: Gegnerische Boards einfrieren/entfernen und über schieren Kartenvorteil gewinnen.'
      },
      focus: ['ETB / Blink', 'Card Draw', 'Removal', 'Protection'],
      ratios: ['~36–37 Länder', '~10 Ramp', '~10 Card Draw', '~10 Removal', '~25 ETB-Ziele'],
      targetLands: [36, 38]
    };
  }
  if (p.isArtifactPayoff) {
    return {
      archetype: 'Artefakte / Value',
      difficulty: 'Mittel',
      speed: 'Ausgewogen (Midrange)',
      plan: `Nutze günstige Mana-Steine, Utility-Artefakte und Cost-Reducer, um die Artefakt-Engine rund um ${nameShort} explosiv zu beschleunigen.`,
      phases: {
        early: 'Zug 1–3: Günstige Artefakte & Mana-Rocks spammen, um früh massiv Mana zu erzeugen.',
        mid: `Zug 4–6: ${nameShort} und Artefakt-Payoffs verwandeln deine Artefakte in Karten oder Tokens.`,
        late: 'Wincon: Artefakt-Finisher, riesige Konstrukt-Tokens oder Kombo-Finish.'
      },
      focus: ['Artefakte', 'Ramp', 'Card Draw', 'Removal'],
      ratios: ['~35–37 Länder', '~12 Ramp', '~10 Card Draw', '~10 Removal', '~25 Artefakte'],
      targetLands: [35, 38]
    };
  }
  if (p.isEnchantmentPayoff) {
    return {
      archetype: 'Enchantress',
      difficulty: 'Einsteigerfreundlich',
      speed: 'Langsam (Control/Value)',
      plan: `Baue mit günstigen Verzauberungen und Enchantress-Draw-Engines ein widerstandsfähiges Board auf, das dir mit jeder gespielten Verzauberung neue Karten bringt.`,
      phases: {
        early: 'Zug 1–3: Land-Auren (Ramp) und erste Draw-Verzauberungen aufbauen.',
        mid: `Zug 4–6: ${nameShort} sorgt mit jeder Verzauberung für Nachschub und Board-Kontrolle.`,
        late: 'Wincon: Unaufhaltsame Verzauberungs-Festung oder große gebuffte Kreaturen.'
      },
      focus: ['Verzauberungen', 'Card Draw', 'Protection', 'Removal'],
      ratios: ['~36–37 Länder', '~10 Ramp', '~10 Card Draw', '~10 Removal', '~28 Verzauberungen'],
      targetLands: [36, 38]
    };
  }
  if (p.isVoltronPiece || isHardHitter) {
    return {
      archetype: 'Voltron / Commander-Schaden',
      difficulty: 'Einsteigerfreundlich',
      speed: 'Schnell (Aggro/Tempo)',
      plan: `Rüste ${nameShort} früh aus, halte günstigen Schutz (Hexproof/Indestructible) bereit und schalte Gegner gezielt über 21 Commander-Schaden aus.`,
      phases: {
        early: 'Zug 1–3: Ramp und erste günstige Ausrüstungen/Auren oder Schutz-Karten legen.',
        mid: `Zug 4–6: ${nameShort} ausrüsten, vor Removal schützen und früh Druck auf den gefährlichsten Gegner machen.`,
        late: 'Wincon: Mit Double Strike, Evasion oder Extra-Combat 21 Commander-Schaden durchdrücken.'
      },
      focus: ['Voltron / Equip', 'Protection', 'Ramp', 'Flieger / Evasion'],
      ratios: ['~35–37 Länder', '~10 Ramp', '~10 Card Draw', '~8–10 Removal', '~22–26 Buffs & Schutz'],
      targetLands: [35, 37]
    };
  }
  if (p.caredTribes.length > 0) {
    const tribeName = p.caredTribes[0].charAt(0).toUpperCase() + p.caredTribes[0].slice(1);
    return {
      archetype: `Tribal (${tribeName})`,
      difficulty: 'Einsteigerfreundlich',
      speed: 'Schnell (Aggro/Midrange)',
      plan: `Setze auf eine dichte Basis an ${tribeName}-Kreaturen mit niedriger Kurve, kombiniere sie mit Tribal-Buffs und schütze dein Board gegen gegnerische Boardwipes.`,
      phases: {
        early: `Zug 1–3: Günstige ${tribeName}-Kreaturen und Ramp aufs Feld bringen.`,
        mid: `Zug 4–6: ${nameShort} und Tribal-Lords verstärken deine gesamte Armee gleichzeitig.`,
        late: 'Wincon: Mit Überzahl, Evasion oder Team-Buffs alle Gegner überrennen.'
      },
      focus: ['Tribal', 'Card Draw', 'Protection', 'Removal'],
      ratios: ['~36–37 Länder', '~10 Ramp', '~10 Card Draw', '~8–10 Removal', '~28–32 Tribal-Karten'],
      targetLands: [36, 38]
    };
  }
  if (p.isTokenMaker || p.isTokenPayoff) {
    return {
      archetype: 'Tokens / Go-Wide',
      difficulty: 'Einsteigerfreundlich',
      speed: 'Ausgewogen (Midrange)',
      plan: `Bau um ${nameShort} herum eine breite Armee aus Tokens auf und verwandle sie mit Team-Buffs, Schutz vor Boardwipes oder Opfer-Payoffs in den Sieg.`,
      phases: {
        early: 'Zug 1–3: Rampen und erste günstige Token-Produzenten legen.',
        mid: `Zug 4–6: ${nameShort} vervielfacht dein Board – halte Protection gegen Boardwipes bereit.`,
        late: 'Wincon: Globale +X/+X-Buffs oder Mass-Drain über deine riesige Token-Armee.'
      },
      focus: ['Tokens', '+1/+1 Marken', 'Card Draw', 'Protection'],
      ratios: ['~36–38 Länder', '~10 Ramp', '~10 Card Draw', '~8–10 Removal', '~28 Synergie'],
      targetLands: [36, 38]
    };
  }
  if (p.isLifegainEnabler || p.isLifegainPayoff) {
    return {
      archetype: 'Lifegain / Midrange',
      difficulty: 'Einsteigerfreundlich',
      speed: 'Ausgewogen (Midrange)',
      plan: `Nutze das Lebenspolster von ${nameShort}, um frühe Angriffe abzufedern, und baue Payoffs ein, die Lifegain direkt in Marken, Karten oder Schaden umwandeln.`,
      phases: {
        early: 'Zug 1–3: Günstige Lifegain-Quellen und Ramp etablieren.',
        mid: `Zug 4–6: ${nameShort} baut dein Lebenspolster aus und füttert Lifegain-Payoffs.`,
        late: 'Wincon: Übermächtige Kreaturen mit +1/+1-Marken oder Lebensentzug-Finisher.'
      },
      focus: ['Lifegain', '+1/+1 Marken', 'Card Draw', 'Removal'],
      ratios: ['~36–37 Länder', '~10 Ramp', '~10 Card Draw', '~10 Removal', '~25 Synergie'],
      targetLands: [36, 38]
    };
  }
  if (p.hasEvasion) {
    return {
      archetype: 'Tempo / Flieger',
      difficulty: 'Einsteigerfreundlich',
      speed: 'Schnell (Tempo)',
      plan: `Nutze ${nameShort} für zuverlässigen Schaden aus der Luft, halte gefährliche Bedrohungen mit günstigem Removal im Schach und zieh über Evasion nach.`,
      phases: {
        early: 'Zug 1–3: Frühe günstige Flieger/Evasion-Kreaturen und Mana-Steine spielen.',
        mid: `Zug 4–6: Mit ${nameShort} aus der Luft Druck machen und Removal für gegnerische Schlüsselkarten offenhalten.`,
        late: 'Wincon: Unblockbarer Luft-Schaden oder Finisher-Buffs gegen geschwächte Gegner.'
      },
      focus: ['Flieger / Evasion', 'Card Draw', 'Removal', 'Ramp'],
      ratios: ['~36–37 Länder', '~10 Ramp', '~10–12 Card Draw', '~10–12 Removal', '~22–25 Synergie'],
      targetLands: [36, 38]
    };
  }
  return {
    archetype: 'Value / Midrange',
    difficulty: cmcNum <= 4 ? 'Einsteigerfreundlich' : 'Mittel',
    speed: 'Ausgewogen (Midrange)',
    plan: `Baue um ${nameShort} herum eine stabile Basis aus Ramp, Card Draw und Removal auf, damit dein Deck flüssig läuft und du flexibel auf schnelle Gegner reagieren kannst.`,
    phases: {
      early: 'Zug 1–3: Stabil rampen und erste Card-Draw- oder Utility-Karten aufbauen.',
      mid: `Zug 4–6: ${nameShort} ausspielen und über gute Einzelkartenqualität Druck aufbauen.`,
      late: 'Wincon: Starke Lategame-Bedrohungen und rechtzeitiges Removal entscheiden die Partie.'
    },
    focus: ['Ramp', 'Card Draw', 'Removal', 'Boardwipe'],
    ratios: ['~36–38 Länder', '~10 Ramp', '~10 Card Draw', '~10 Removal', '~25 Synergie'],
    targetLands: [36, 38]
  };
}

// ==========================================
// STANDARDLÄNDER-RECHNER
// ==========================================
function computeBasicLandRecommendation(items, commander, targetLands = 37) {
  let currentLands = 0;
  const colorPips = { W: 0, U: 0, B: 0, R: 0, G: 0 };

  (items || []).forEach(({ card, qty }) => {
    if (!card) return;
    if (getPrimaryType(card.type_line) === 'Länder') {
      currentLands += qty;
    } else {
      const matches = (card.mana_cost || '').match(/\{[^}]+\}/g) || [];
      matches.forEach(sym => {
        ['W', 'U', 'B', 'R', 'G'].forEach(c => {
          if (sym.includes(c)) colorPips[c] += qty;
        });
      });
    }
  });

  const needed = Math.max(0, targetLands - currentLands);
  const identityColors = commander
    ? (commander.color_identity || []).filter(c => ['W', 'U', 'B', 'R', 'G'].includes(c))
    : ['W', 'U', 'B', 'R', 'G'].filter(c => colorPips[c] > 0);

  if (needed === 0) {
    return { targetLands, currentLands, needed: 0, lands: [] };
  }

  if (identityColors.length === 0) {
    const info = BASIC_LAND_CATALOG.C;
    return {
      targetLands,
      currentLands,
      needed,
      lands: [{ color: 'C', ...info, qty: needed }]
    };
  }

  const totalPips = identityColors.reduce((acc, c) => acc + (colorPips[c] || 0), 0);
  const rawAlloc = identityColors.map(c => {
    const weight = totalPips > 0 ? (colorPips[c] || 0) / totalPips : 1 / identityColors.length;
    const exact = needed * weight;
    return { color: c, exact, qty: Math.floor(exact), frac: exact - Math.floor(exact) };
  });

  // Mindestens 1 Land pro Commander-Farbe, wenn genug Slots vorhanden
  if (needed >= identityColors.length) {
    rawAlloc.forEach(a => {
      if (a.qty === 0) a.qty = 1;
    });
  }

  let assigned = rawAlloc.reduce((s, a) => s + a.qty, 0);
  while (assigned < needed) {
    rawAlloc.sort((a, b) => b.frac - a.frac);
    rawAlloc[0].qty += 1;
    rawAlloc[0].frac = 0;
    assigned += 1;
  }
  while (assigned > needed) {
    rawAlloc.sort((a, b) => b.qty - a.qty);
    rawAlloc[0].qty -= 1;
    assigned -= 1;
  }

  const lands = rawAlloc
    .filter(a => a.qty > 0)
    .sort((a, b) => b.qty - a.qty)
    .map(a => ({ color: a.color, ...BASIC_LAND_CATALOG[a.color], qty: a.qty }));

  return { targetLands, currentLands, needed, lands };
}

// ==========================================
// DECK-DOKTOR (AUTO-AUDIT: ZU VIEL / FEHLT / CUTS / UPGRADES — MEMOISIERT!)
// ==========================================
const _auditCache = new Map();

function runDeckAudit(currentState) {
  const collection = currentState.collection || [];
  const deckState = currentState.deck || { commanderId: null, cards: [] };
  const deckKey = (deckState.cards || []).map(e => `${e.id}:${e.qty || 1}:${(e.tags || []).join(',')}`).join(';');
  const colSig = `${collection.length}|${collection[0]?.id || ''}|${collection[collection.length - 1]?.id || ''}`;
  const cacheKey = `${deckState.id || ''}|${deckState.commanderId || ''}|${deckKey}|${colSig}`;
  const hit = _auditCache.get(cacheKey);
  if (hit) return hit;

  const result = _runDeckAuditUncached(currentState);
  if (_auditCache.size > 16) _auditCache.clear();
  _auditCache.set(cacheKey, result);
  return result;
}

function _runDeckAuditUncached(currentState) {
  const collection = currentState.collection || [];
  const deckState = currentState.deck || { commanderId: null, cards: [] };
  const byId = new Map(collection.map(c => [c.id, c]));
  const commander = deckState.commanderId ? byId.get(deckState.commanderId) || null : null;
  const guide = commander ? getCommanderGuide(commander) : null;

  const items = [];
  if (commander) {
    items.push({ card: commander, qty: 1, tags: ['Commander'], isCommander: true });
  }
  (deckState.cards || []).forEach(entry => {
    const card = byId.get(entry.id);
    if (card) {
      items.push({ card, qty: entry.qty || 1, tags: entry.tags || [], isCommander: false });
    }
  });

  const totalCards = items.reduce((acc, it) => acc + it.qty, 0);
  const deckIds = new Set(items.map(it => it.card.id));

  // Basis-Metriken sammeln
  let lands = 0, ramp = 0, draw = 0, singleRemoval = 0, boardwipes = 0, protection = 0, finishers = 0;
  let creatureCount = 0, instantSorceryCount = 0, removalCmcSum = 0;
  let nonLandCount = 0, totalCmc = 0, highCmcCount = 0, lowCmcCount = 0;
  let synergyCardsCount = 0;
  const colorPips = { W: 0, U: 0, B: 0, R: 0, G: 0 };
  const colorLands = { W: 0, U: 0, B: 0, R: 0, G: 0 };
  const cmdProfile = commander ? analyzeCardProfile(commander) : null;

  const illegalCards = [];
  const duplicateViolations = [];
  const antiSynergies = [];
  const cutCandidates = [];

  items.forEach(({ card, qty, tags, isCommander }) => {
    const profile = analyzeCardProfile(card);
    const allTags = new Set([...profile.tags, ...(tags || [])]);
    const pType = getPrimaryType(card.type_line);
    const syn = commander && !isCommander ? getSynergyInfo(card, commander) : { score: 0, isLegal: true, kind: 'none' };

    // Regelverstöße
    if (commander && !isCommander && !syn.isLegal) {
      illegalCards.push({ card, qty, reason: 'Passt nicht zur Farbidentität deines Commanders' });
    }
    if (!isCommander && qty > 1 && !isBasicLand(card) && !allowsAnyNumber(card)) {
      duplicateViolations.push({ card, qty, reason: `Singleton-Regel: ${qty}× im Deck (nur 1× erlaubt)` });
    }

    if (pType === 'Länder') {
      lands += qty;
      const text = `${card.oracle_text || ''} ${card.type_line || ''}`.toLowerCase();
      const produces = new Set(card.color_identity || []);
      if (text.includes('plains')) produces.add('W');
      if (text.includes('island')) produces.add('U');
      if (text.includes('swamp')) produces.add('B');
      if (text.includes('mountain')) produces.add('R');
      if (text.includes('forest')) produces.add('G');
      if (text.includes('any color')) ['W', 'U', 'B', 'R', 'G'].forEach(c => {
        if (!commander || (commander.color_identity || []).includes(c)) produces.add(c);
      });
      produces.forEach(c => { if (colorLands[c] !== undefined) colorLands[c] += qty; });
    } else {
      nonLandCount += qty;
      const cmc = Number(card.cmc) || 0;
      totalCmc += cmc * qty;
      if (cmc >= 5) highCmcCount += qty;
      if (cmc <= 2) lowCmcCount += qty;

      const matches = (card.mana_cost || '').match(/\{[^}]+\}/g) || [];
      matches.forEach(sym => {
        ['W', 'U', 'B', 'R', 'G'].forEach(c => {
          if (sym.includes(c)) colorPips[c] += qty;
        });
      });
    }

    if (allTags.has('Ramp')) ramp += qty;
    if (allTags.has('Card Draw')) draw += qty;
    if (allTags.has('Removal')) {
      singleRemoval += qty;
      removalCmcSum += (Number(card.cmc) || 0) * qty;
    }
    if (allTags.has('Boardwipe')) boardwipes += qty;
    if (allTags.has('Protection')) protection += qty;
    if (allTags.has('Finisher')) finishers += qty;
    if (profile.isCreature) creatureCount += qty;
    if (profile.isInstantOrSorcery) instantSorceryCount += qty;
    if (!isCommander && syn.kind === 'synergy' && syn.score >= 2) synergyCardsCount += qty;

    // Anti-Synergie-Prüfung (z. B. symmetrischer Graveyard-Hate in Friedhofs-/Aristocrats-Decks)
    if (!isCommander && cmdProfile && (cmdProfile.isGraveyardPayoff || cmdProfile.isDeathPayoff)) {
      const oracleLower = (card.oracle_text || '').toLowerCase();
      const hurtsOwnGraveyard = (
        oracleLower.includes('exile all cards from all graveyards') ||
        (oracleLower.includes('if a card or token would be put into a graveyard from anywhere, exile it instead')) ||
        (oracleLower.includes('exile all graveyards') && !oracleLower.includes('opponents\' graveyards'))
      );
      if (hurtsOwnGraveyard) {
        antiSynergies.push({
          card,
          reason: `Exiliert auch deinen eigenen Friedhof – blockiert die Strategie von ${commander.name.split(',')[0]}.`
        });
      }
    }

    // Cut-Kandidaten (nur Nicht-Commander, Nicht-Länder)
    if (!isCommander && pType !== 'Länder') {
      const hasCoreUtility = [...allTags].some(t => CORE_UTILITY_ROLES.has(t));
      const cmc = Number(card.cmc) || 0;

      if (commander && !syn.isLegal) {
        cutCandidates.push({
          card,
          severity: 'high',
          badge: '🚫 Illegal',
          reason: `Falsche Farbidentität für ${commander.name.split(',')[0]} – muss raus.`
        });
      } else if (qty > 1 && !allowsAnyNumber(card)) {
        cutCandidates.push({
          card,
          severity: 'high',
          badge: 'Doppelt',
          reason: `Liegt ${qty}× im Deck – im Commander-Format ist nur 1 Kopie erlaubt.`
        });
      } else if (commander && syn.score === 0 && !hasCoreUtility) {
        const reason = cmc >= 5
          ? `Teuer (${cmc} Mana), keine erkennbare Synergie mit ${commander.name.split(',')[0]} und keine Basis-Rolle (Ramp/Draw/Removal).`
          : `Keine erkennbare Synergie mit ${commander.name.split(',')[0]} und füllt keine Basis-Rolle (Ramp/Draw/Removal).`;
        cutCandidates.push({
          card,
          severity: cmc >= 5 ? 'high' : 'medium',
          badge: cmc >= 5 ? 'Teuer & Off-Theme' : 'Geringe Synergie',
          reason
        });
      } else if (commander && cmc >= 6 && syn.kind !== 'synergy' && !allTags.has('Boardwipe') && !allTags.has('Finisher')) {
        cutCandidates.push({
          card,
          severity: 'low',
          badge: 'Sehr teuer',
          reason: `Kostet ${cmc} Mana ohne direkte Commander-Synergie – prüfe, ob ein günstigerer Slot das Deck runder macht.`
        });
      }
    }
  });

  const avgCmc = nonLandCount > 0 ? totalCmc / nonLandCount : 0;
  const totalRemoval = singleRemoval + boardwipes;

  // Dynamische Zielwerte (leicht an Commander-Archetyp angepasst)
  const [landMin, landMax] = guide?.targetLands || [36, 38];
  const rampTarget = [9, 13];
  const drawTarget = [9, 13];
  const removalTarget = [9, 14];
  const wipeMax = 4;

  // Diagnose-Meldungen (severity: 'error' | 'warn' | 'info' | 'ok')
  const findings = [];

  if (!commander) {
    findings.push({
      severity: 'warn',
      category: 'Commander',
      title: 'Kein Commander gewählt',
      detail: 'Wähle zuerst eine legendäre Kreatur als Commander, damit Synergien, Farbidentität und Cut-Vorschläge präzise berechnet werden.'
    });
  }

  if (illegalCards.length > 0) {
    findings.push({
      severity: 'error',
      category: 'Regelverstoß',
      title: `${illegalCards.length} Karte(n) mit falscher Farbidentität`,
      detail: `Nicht legal mit ${commander.name.split(',')[0]}: ${illegalCards.slice(0, 3).map(x => x.card.name).join(', ')}${illegalCards.length > 3 ? '…' : ''}.`,
      action: 'fixIllegal'
    });
  }

  if (duplicateViolations.length > 0) {
    findings.push({
      severity: 'error',
      category: 'Regelverstoß',
      title: `${duplicateViolations.length} Singleton-Verstoß im Deck`,
      detail: `Im Commander ist jede Nicht-Standardland-Karte nur 1× erlaubt: ${duplicateViolations.map(x => `${x.card.name} (${x.qty}×)`).join(', ')}.`
    });
  }

  // Deckgröße
  if (totalCards > 100) {
    findings.push({
      severity: 'error',
      category: 'Zu viel drin',
      title: `${totalCards - 100} Karten zu viel im Deck (${totalCards}/100)`,
      detail: 'Nutze die Cut-Kandidaten unten, um schwache oder zu teure Karten auf genau 100 zu kürzen.'
    });
  } else if (totalCards > 0 && totalCards < 100) {
    findings.push({
      severity: 'info',
      category: 'Im Aufbau',
      title: `Noch ${100 - totalCards} Karten bis zum fertigen 100-Karten-Deck`,
      detail: 'Die Hinweise unten zeigen dir schon jetzt, welche Rollen dir noch fehlen und was sich aus deiner Sammlung anbietet.'
    });
  }

  // Über- & Unterversorgung nur sinnvoll bewerten, wenn schon Karten drin sind
  if (totalCards >= 15) {
    if (lands > landMax + 3) {
      findings.push({
        severity: 'warn',
        category: 'Zu viel drin',
        title: `Zu viele Länder (${lands}, Ziel: ${landMin}–${landMax})`,
        detail: `Du riskierst Mana-Flood im Mid-/Lategame. Streiche ~${lands - landMax} Länder für mehr Action oder Card Draw.`
      });
    } else if (totalCards >= 60 && lands < landMin - 2) {
      findings.push({
        severity: 'warn',
        category: 'Fehlt noch',
        title: `Zu wenige Länder (${lands}, Ziel: ${landMin}–${landMax})`,
        detail: `Bei ${lands} Ländern verpasst du oft Land-Drops. Ergänze noch ~${landMin - lands} Länder.`
      });
    }

    if (ramp > rampTarget[1] + 3) {
      findings.push({
        severity: 'warn',
        category: 'Zu viel drin',
        title: `Sehr viel Ramp (${ramp}, Ziel: ~10–12)`,
        detail: 'Zu viel Ramp verdrängt Payoffs und Card Draw – du hast viel Mana, aber zu wenig zum Ausspielen.'
      });
    } else if (totalCards >= 50 && ramp < rampTarget[0] - 2) {
      findings.push({
        severity: 'warn',
        category: 'Fehlt noch',
        title: `Wenig Ramp (${ramp}, Ziel: ~10)`,
        detail: 'Dein Deck läuft Gefahr, hinterher zu hängen. Plane günstige Mana-Rocks (Sol Ring, Arcane Signet) oder Land-Ramp ein.'
      });
    }

    if (totalCards >= 50 && draw < drawTarget[0] - 2) {
      findings.push({
        severity: 'warn',
        category: 'Fehlt noch',
        title: `Wenig Card Draw (${draw}, Ziel: ~10)`,
        detail: 'Ohne konstanten Nachschub spielst du ab Zug 5–6 im Topdeck-Modus.'
      });
    }

    if (boardwipes > wipeMax + 1) {
      findings.push({
        severity: 'warn',
        category: 'Zu viel drin',
        title: `Viele Boardwipes (${boardwipes}, Ziel: 2–4)`,
        detail: 'Mehr als 4–5 Boardwipes verlangsamen Partien stark und treffen oft dein eigenes Board mit.'
      });
    } else if (totalCards >= 50 && totalRemoval < removalTarget[0] - 2) {
      findings.push({
        severity: 'warn',
        category: 'Fehlt noch',
        title: `Wenig Interaktion / Removal (${totalRemoval}, Ziel: ~10)`,
        detail: 'Du brauchst günstige Antworten auf gegnerische Commander, Artefakte und Verzauberungen.'
      });
    }

    // Mana-Kurve prüfen
    if (nonLandCount >= 20) {
      const highRatio = highCmcCount / nonLandCount;
      if (avgCmc > 3.65 || highRatio > 0.28) {
        findings.push({
          severity: 'warn',
          category: 'Zu teuer',
          title: `Kurve zu kopflastig (Ø ${avgCmc.toFixed(1).replace('.', ',')} CMC · ${highCmcCount} Karten ≥ 5 Mana)`,
          detail: 'Zu viele teure Karten führen zu langsamen Starthänden. Ersetze 2–4 teure Slots durch 1–3 Mana Plays.'
        });
      }
      if (lowCmcCount < Math.min(12, Math.floor(nonLandCount * 0.22))) {
        findings.push({
          severity: 'info',
          category: 'Kurve',
          title: `Wenig frühe Plays (${lowCmcCount} Karten mit ≤ 2 Mana)`,
          detail: 'Günstige 1–2 Mana Zauber sorgen dafür, dass du in Zug 1–3 aktiv ins Spiel startest.'
        });
      }
    }

    // Mana-Farben-Mismatch prüfen
    const totalPips = Object.values(colorPips).reduce((a, b) => a + b, 0);
    const totalLandSources = Object.values(colorLands).reduce((a, b) => a + b, 0);
    if (totalPips >= 10 && totalLandSources >= 8) {
      ['W', 'U', 'B', 'R', 'G'].forEach(c => {
        if (colorPips[c] === 0) return;
        const pipPct = Math.round((colorPips[c] / totalPips) * 100);
        const landPct = Math.round((colorLands[c] / totalLandSources) * 100);
        if (pipPct - landPct >= 15) {
          findings.push({
            severity: 'warn',
            category: 'Manabase',
            title: `Zu wenig ${COLOR_NAMES_DE[c]}-Mana (${landPct}% Länder vs. ${pipPct}% Pips)`,
            detail: `Viele deiner Zauber verlangen ${COLOR_NAMES_DE[c]}, aber deine Manabase produziert zu wenig davon.`
          });
        }
      });
    }

    // Anti-Synergien, Wincon & Removal-Effizienz
    antiSynergies.forEach(a => {
      findings.push({
        severity: 'warn',
        category: 'Anti-Synergie',
        title: `Gegenläufige Karte: ${a.card.name}`,
        detail: a.reason
      });
    });

    if (creatureCount >= 22 && boardwipes >= 4 && protection < 2) {
      findings.push({
        severity: 'warn',
        category: 'Anti-Synergie',
        title: `${boardwipes} Boardwipes bei ${creatureCount} Kreaturen (kaum Schutz)`,
        detail: 'Du zerstörst damit regelmäßig dein eigenes Kreaturen-Board. Ergänze Schutz (Indestructible/Phase out) oder reduziere Boardwipes.'
      });
    }

    if (cmdProfile?.isSpellPayoff && totalCards >= 50 && instantSorceryCount < 16) {
      findings.push({
        severity: 'warn',
        category: 'Anti-Synergie',
        title: `Nur ${instantSorceryCount} Instants/Sorceries für Spellslinger`,
        detail: 'Ein Spellslinger-Commander braucht meist 22+ Spontanzauber & Hexereien, um zuverlässig zu triggern.'
      });
    }

    if (totalCards >= 50 && finishers < 2) {
      findings.push({
        severity: 'info',
        category: 'Wincon',
        title: 'Kaum klare Finisher erkannt',
        detail: 'Prüfe, womit du Partien sauber beendest (z. B. Team-Buffs/Overrun, Mass-Drain, große Flieger oder Commander-Schaden).'
      });
    }

    if (singleRemoval >= 4 && (removalCmcSum / singleRemoval) > 3.4) {
      findings.push({
        severity: 'info',
        category: 'Effizienz',
        title: `Removal im Schnitt teuer (Ø ${(removalCmcSum / singleRemoval).toFixed(1).replace('.', ',')} Mana)`,
        detail: 'Günstiges 1–2 Mana Removal (z. B. Swords to Plowshares, Path to Exile, Go for the Throat) lässt dir Mana für eigene Züge frei.'
      });
    }
  }

  const targetLandMid = Math.round((landMin + landMax) / 2);
  const basicLandPlan = computeBasicLandRecommendation(items, commander, targetLandMid);
  const matchups = analyzeDeckMatchups(items, commander, {
    totalCards,
    avgCmc,
    lands,
    ramp,
    draw,
    singleRemoval,
    boardwipes,
    totalRemoval,
    protection,
    creatureCount,
    highCmcCount,
    lowCmcCount
  });

  // Sammlungs-Empfehlungen ("Schlummernde Schätze", noch nicht im Deck!)
  const missingRoles = [];
  if (ramp < rampTarget[0]) missingRoles.push('Ramp');
  if (draw < drawTarget[0]) missingRoles.push('Card Draw');
  if (totalRemoval < removalTarget[0]) missingRoles.push('Removal');
  if (boardwipes < 2) missingRoles.push('Boardwipe');
  if (protection < 3) missingRoles.push('Protection');

  const upgradeSuggestions = [];
  if (commander) {
    collection.forEach(card => {
      if (deckIds.has(card.id)) return;
      if (getPrimaryType(card.type_line) === 'Länder') return;
      const syn = getSynergyInfo(card, commander);
      if (!syn.isLegal) return;

      const profile = analyzeCardProfile(card);
      const fillsGap = missingRoles.filter(r => profile.roles.includes(r));
      const priority = (syn.kind === 'synergy' ? syn.rawScore * 3 : syn.rawScore) + fillsGap.length * 4;

      if (priority >= 4) {
        let badge = '';
        let reason = syn.reason;
        if (fillsGap.length > 0 && syn.kind === 'synergy') {
          badge = `✨ Synergie + ${fillsGap[0]}`;
        } else if (fillsGap.length > 0) {
          badge = `🧩 Füllt Lücke: ${fillsGap[0]}`;
          reason = `Hilft bei deiner aktuellen Deck-Lücke (${fillsGap.join(', ')}) und passt farblich zu ${commander.name.split(',')[0]}.`;
        } else {
          badge = `✨ Top Synergie ${'★'.repeat(syn.score)}`;
        }
        upgradeSuggestions.push({ card, priority, badge, reason, syn });
      }
    });
    upgradeSuggestions.sort((a, b) => b.priority - a.priority || (a.card.cmc || 0) - (b.card.cmc || 0));
  }

  // Cut-Kandidaten sortieren (high -> medium -> low, dann teurere zuerst)
  const sevWeight = { high: 3, medium: 2, low: 1 };
  cutCandidates.sort((a, b) => (sevWeight[b.severity] - sevWeight[a.severity]) || ((b.card.cmc || 0) - (a.card.cmc || 0)));

  // Gesundheits-Score (0–100)
  let score = 100;
  if (!commander) score -= 20;
  score -= illegalCards.length * 15;
  score -= duplicateViolations.length * 10;
  findings.forEach(f => {
    if (f.severity === 'error') score -= 12;
    else if (f.severity === 'warn') score -= 8;
    else if (f.severity === 'info') score -= 3;
  });
  if (totalCards === 0) score = 0;
  score = Math.max(0, Math.min(100, score));

  let scoreLabel = 'Noch im Aufbau';
  let scoreTone = 'text-zinc-400';
  if (totalCards === 0) {
    scoreLabel = 'Leer';
  } else if (illegalCards.length > 0 || duplicateViolations.length > 0) {
    scoreLabel = 'Regelverstoß beheben';
    scoreTone = 'text-red-400';
  } else if (totalCards < 60) {
    scoreLabel = 'Im Aufbau';
    scoreTone = 'text-indigo-300';
  } else if (score >= 82) {
    scoreLabel = 'Stark & ausgewogen';
    scoreTone = 'text-emerald-400';
  } else if (score >= 60) {
    scoreLabel = 'Spielbar – Feinschliff lohnt';
    scoreTone = 'text-amber-300';
  } else {
    scoreLabel = 'Unausgewogen';
    scoreTone = 'text-red-300';
  }

  return {
    score,
    scoreLabel,
    scoreTone,
    totalCards,
    avgCmc,
    stats: { lands, ramp, draw, singleRemoval, boardwipes, totalRemoval, protection, finishers, synergyCardsCount, highCmcCount, lowCmcCount },
    targets: { landMin, landMax, rampTarget, drawTarget, removalTarget, wipeMax },
    basicLandPlan,
    matchups,
    illegalCards,
    duplicateViolations,
    antiSynergies,
    findings,
    cutCandidates: cutCandidates.slice(0, 8),
    upgradeSuggestions: upgradeSuggestions.slice(0, 6)
  };
}

// ==========================================
// DYNAMISCHE STÄRKEN / SCHWÄCHEN & MATCHUP-ANALYSE
// ==========================================
function analyzeDeckMatchups(items, commander, stats) {
  const strengths = [];
  const weaknesses = [];

  if (!items || items.length < 4) {
    return {
      ready: false,
      summary: 'Füge erst ein paar Karten ins Deck ein, damit Stärken & Schwächen dynamisch berechnet werden können.',
      strengths,
      weaknesses
    };
  }

  let instantInteraction = 0;
  let nonCreatureRemoval = 0;
  let graveyardHate = 0;
  let bypassesProtectionRemoval = 0;
  let lifegainSources = 0;
  let evasionSources = 0;
  let graveyardReliance = 0;
  let counterspells = 0;
  let recursionSources = 0;

  items.forEach(({ card, qty }) => {
    const type = (card.type_line || '').toLowerCase();
    const oracle = (card.oracle_text || '').toLowerCase();
    const prof = analyzeCardProfile(card);
    const isInstantSpeed = type.includes('instant') || oracle.includes('flash');

    if (isInstantSpeed && (prof.roles.includes('Removal') || prof.roles.includes('Protection') || oracle.includes('counter target'))) {
      instantInteraction += qty;
    }
    if (oracle.includes('counter target')) {
      counterspells += qty;
    }
    if (
      /destroy target (?:artifact|enchantment|permanent|nonland)/.test(oracle) ||
      /exile (?:another )?target (?:artifact|enchantment|permanent|nonland)/.test(oracle) ||
      oracle.includes('destroy all artifacts') ||
      oracle.includes('destroy all enchantments') ||
      oracle.includes('exile all nonland')
    ) {
      nonCreatureRemoval += qty;
    }
    if (
      oracle.includes('exile target card from a graveyard') ||
      oracle.includes('exile all cards from') ||
      oracle.includes('if a creature an opponent controls would die, exile it instead') ||
      oracle.includes('exile target graveyard') ||
      oracle.includes('exile all graveyards')
    ) {
      graveyardHate += qty;
    }
    if (
      oracle.includes('each player sacrifices') ||
      oracle.includes('each opponent sacrifices') ||
      oracle.includes('target player sacrifices') ||
      /all creatures get -[x\d]+\/-[x\d]+/.test(oracle) ||
      /exile (?:another )?target/.test(oracle)
    ) {
      bypassesProtectionRemoval += qty;
    }
    if (prof.isLifegainEnabler) lifegainSources += qty;
    if (prof.hasEvasion) evasionSources += qty;
    if (prof.isGraveyardPayoff || prof.isDeathPayoff) graveyardReliance += qty;
    if (prof.isGraveyardPayoff) recursionSources += qty;
  });

  const cmdColors = commander?.color_identity || [];

  // --- STÄRKEN (aus echten Deck-Daten abgeleitet) ---
  if (stats.boardwipes >= 2) {
    strengths.push({
      target: 'Token- & Go-Wide-Decks',
      reason: `Du spielst ${stats.boardwipes} Boardwipe(s), die breite Kreaturen-Boards zuverlässig zurücksetzen.`
    });
  }
  if (graveyardHate >= 1) {
    strengths.push({
      target: 'Friedhofs- & Reanimator-Decks',
      reason: `Du hast ${graveyardHate} Karte(n) mit Exile-/Friedhofs-Störung, die gegnerische Friedhofs-Strategien stark ausbremsen.`
    });
  }
  if (bypassesProtectionRemoval >= 2) {
    strengths.push({
      target: 'Voltron & schwer zerstörbare Commander',
      reason: `${bypassesProtectionRemoval} Antworten mit Opfer-, Exile- oder -X/-X-Effekten umgehen Indestructible und teils Hexproof.`
    });
  }
  if (lifegainSources >= 3) {
    strengths.push({
      target: 'Aggro- & Burn-Decks',
      reason: `${lifegainSources} Lifegain-Quellen geben dir ein stabiles Lebenspolster gegen frühen Kampfdruck.`
    });
  }
  if (evasionSources >= 5) {
    strengths.push({
      target: 'Bodenlastige Midrange- & Ramp-Decks',
      reason: `${evasionSources} Karten mit Fliegen/Evasion überfliegen große Boden-Blocker und setzen Druck durch.`
    });
  }
  if (counterspells >= 3 || instantInteraction >= 6) {
    strengths.push({
      target: 'Kombo- & Big-Spell-Decks',
      reason: `${instantInteraction} Instant-Speed-Antworten${counterspells > 0 ? ` (inkl. ${counterspells} Counter)` : ''} lassen dich gegnerische Schlüsselzüge im richtigen Moment stoppen.`
    });
  }
  if (stats.avgCmc > 0 && stats.avgCmc <= 2.95 && stats.lowCmcCount >= 12) {
    strengths.push({
      target: 'Langsame Control- & High-CMC-Decks',
      reason: `Deine niedrige Kurve (Ø ${stats.avgCmc.toFixed(1).replace('.', ',')} CMC) bringt dich früh ins Spiel, bevor langsame Decks online sind.`
    });
  }

  // --- SCHWÄCHEN / ANFÄLLIG GEGEN ---
  if (nonCreatureRemoval < 2) {
    const colorHint = (!cmdColors.includes('W') && !cmdColors.includes('G'))
      ? 'Typische Schwäche außerhalb von Weiß/Grün – plane gezielt z. B. Feed the Swarm, Chaos Warp, Bounce oder flexible Zerstörer ein.'
      : 'Ergänze 2–3 flexible Antworten auf Artefakte & Verzauberungen (z. B. Disenchant, Generous Gift, Beast Within).';
    weaknesses.push({
      target: 'Artefakt- & Verzauberungs-Decks (oft W/U/G)',
      reason: `Nur ${nonCreatureRemoval} Antwort(en) auf Artefakte/Verzauberungen im Deck.`,
      tip: colorHint
    });
  }

  if (instantInteraction < 3 && stats.totalCards >= 20) {
    weaknesses.push({
      target: 'Schnelle Kombo- & Instant-Win-Decks',
      reason: `Nur ${instantInteraction} Instant-Speed-Antwort(en) – du kannst in gegnerischen Zügen kaum eingreifen.`,
      tip: 'Tausche 2–3 Sorcery-Removals gegen günstige Spontanzauber (Instant) aus.'
    });
  }

  if (stats.creatureCount >= 18 && stats.protection < 2 && recursionSources < 2) {
    weaknesses.push({
      target: 'Control-Decks mit vielen Boardwipes',
      reason: `Viele Kreaturen (${stats.creatureCount}), aber kaum Schutz (${stats.protection}) oder Friedhofs-Rückholung.`,
      tip: 'Nimm 2–3 Schutz-Karten (Indestructible, Phase out) oder Rekursion rein, damit ein Wipe dich nicht komplett rausnimmt.'
    });
  }

  if (graveyardReliance >= 4) {
    weaknesses.push({
      target: 'Friedhofs-Hate (oft Weiß/Schwarz Exile)',
      reason: `${graveyardReliance} Karten bauen auf Todestriggern oder dem Friedhof auf – Karten wie Rest in Peace oder Bojuka Bog treffen dich hart.`,
      tip: 'Halte Removal für gegnerische Enchantments/Artefakte bereit und spiel nicht dein ganzes Board gleichzeitig aus.'
    });
  }

  if (evasionSources <= 1 && stats.totalCards >= 30 && stats.totalRemoval < 7) {
    weaknesses.push({
      target: 'Flieger- & Drachen-/Engel-Decks',
      reason: 'Kaum eigene Flieger/Reach-Blocker und wenig gezieltes Removal gegen Luftangriffe.',
      tip: 'Ergänze günstiges Single-Removal oder einige Flieger/Reach-Kreaturen.'
    });
  }

  if (stats.avgCmc >= 3.6 && stats.ramp < 8 && stats.totalCards >= 30) {
    weaknesses.push({
      target: 'Schnelle Aggro- & Blaue Tempo-/Konter-Decks',
      reason: `Hohe Kurve (Ø ${stats.avgCmc.toFixed(1).replace('.', ',')} CMC) bei nur ${stats.ramp} Ramp – einzelne Konter oder schneller Druck bremsen dich stark aus.`,
      tip: 'Senke die Kurve mit günstigen 1–2 Mana Ramp- & Draw-Karten.'
    });
  }

  return {
    ready: true,
    summary: `Live berechnet aus ${stats.totalCards} Karten · ${instantInteraction} Instant-Speed · ${nonCreatureRemoval} Non-Creature-Antworten`,
    strengths: strengths.slice(0, 5),
    weaknesses: weaknesses.slice(0, 5)
  };
}

// ==========================================
// COMMANDER-EIGENQUALITÄT & COMMANDER-FINDER
// ==========================================
function evaluateCommanderQuality(cmd) {
  const oracle = String(cmd?.oracle_text || '').toLowerCase();
  const type = String(cmd?.type_line || '').toLowerCase();
  const cmc = Number(cmd?.cmc) || 0;
  const profile = analyzeCardProfile(cmd);
  const colors = (cmd?.color_identity || []).length;

  let quality = 15; // Basis für legale legendäre Karte
  const strengths = [];
  const drawbacks = [];

  const hasRepeatableTrigger = /whenever |at the beginning of (?:each |your )/.test(oracle);
  const hasActivatedEngine = /\{[^}]+\}:|sacrifice [^:]*:|remove [^:]*counter[^:]*:/.test(oracle) || type.includes('planeswalker');
  const hasCardAdvantage = (
    profile.roles.includes('Card Draw') ||
    oracle.includes('return that card to its owner\'s hand') ||
    oracle.includes('from your graveyard onto the battlefield') ||
    oracle.includes('from your graveyard to your hand') ||
    oracle.includes('cascade') ||
    oracle.includes('discover') ||
    oracle.includes('look at the top') && oracle.includes('into your hand')
  );
  const hasManaEngine = profile.roles.includes('Ramp');
  const hasCostReduction = /costs? \{[^}]+\} less|affinity|delve|convoke|emerge/.test(oracle);
  const hasProtection = profile.roles.includes('Protection');
  const hasBuildAroundTheme = (
    profile.isDeathPayoff || profile.isSacOutlet || profile.isGraveyardPayoff ||
    profile.isTokenMaker || profile.isTokenPayoff ||
    profile.isCounterMaker || profile.isCounterPayoff ||
    profile.isLandfallPayoff || profile.isSpellPayoff ||
    profile.isBlink || profile.isArtifactPayoff || profile.isEnchantmentPayoff ||
    profile.isVoltronPiece || profile.caredTribes.length > 0 || profile.isLifegainPayoff
  );

  if (hasRepeatableTrigger) {
    quality += 14;
    strengths.push('Wiederholbarer Trigger');
  } else if (hasActivatedEngine) {
    quality += 9;
    strengths.push('Wiederholbare Fähigkeit');
  }

  if (hasCardAdvantage) {
    quality += 10;
    strengths.push('Kartenvorteil im Command Zone');
  }
  if (hasManaEngine) {
    quality += 6;
    strengths.push('Mana-Vorteil');
  }
  if (hasBuildAroundTheme) {
    quality += 10;
    strengths.push('Klarer Deck-Archetyp');
  }
  if (hasProtection) {
    quality += 4;
    strengths.push('Eingebauter Schutz');
  }
  if (colors === 2 || colors === 3) {
    quality += 4;
  } else if (colors >= 4) {
    quality += 2;
  }

  // Abzüge für "whack" / Draft-Chaff / 99er-Füller Legendaries
  const isVanillaOrChaff = !hasRepeatableTrigger && !hasActivatedEngine && !hasBuildAroundTheme;
  if (isVanillaOrChaff) {
    quality -= 26;
    drawbacks.push('Keine wiederholbare Engine oder klare Deck-Strategie – besser als normale Karte in den 99.');
  } else if (oracle.trim().length < 65 && !hasCardAdvantage && !hasRepeatableTrigger) {
    quality -= 18;
    drawbacks.push('Sehr schlichter Effekt ohne echte Build-Around-Tiefe.');
  }

  if (cmc >= 7 && !hasCostReduction) {
    quality -= 14;
    drawbacks.push(`Sehr hohe Manakosten (CMC ${cmc}) – kommt oft erst spät ins Spiel.`);
  } else if (cmc === 6 && !hasCostReduction && !hasCardAdvantage) {
    quality -= 6;
    drawbacks.push('Relativ hohe Manakosten (CMC 6) – braucht guten Ramp.');
  }

  if (cmd?.rarity === 'uncommon' && !hasCardAdvantage && !hasRepeatableTrigger) {
    quality -= 8;
  }

  quality = Math.max(0, Math.min(50, quality));

  return {
    quality, // 0..50
    isWeakCommander: isVanillaOrChaff || quality < 22,
    hasCardAdvantage,
    hasRepeatableTrigger,
    hasBuildAroundTheme,
    strengths,
    drawbacks
  };
}

let _cmdRecCacheKey = '';
let _cmdRecCacheVal = null;

function recommendCommandersFromCollection(collection) {
  const cards = Array.isArray(collection) ? collection : [];
  const cacheKey = `${cards.length}|${cards[0]?.id || ''}|${cards[cards.length - 1]?.id || ''}`;
  if (_cmdRecCacheVal && _cmdRecCacheKey === cacheKey) return _cmdRecCacheVal;

  const result = _recommendCommandersFromCollectionUncached(cards);
  _cmdRecCacheKey = cacheKey;
  _cmdRecCacheVal = result;
  return result;
}

function _recommendCommandersFromCollectionUncached(cards) {
  const legalCommanders = cards.filter(isLegalCommander);
  const ineligiblePlaneswalkers = cards.filter(isNonCommanderPlaneswalker);

  const allEvaluated = legalCommanders.map(cmd => {
    const guide = getCommanderGuide(cmd);
    const cmdEval = evaluateCommanderQuality(cmd);
    const legalPool = cards.filter(c => c.id !== cmd.id && isColorSubset(c.color_identity, cmd.color_identity));
    const nonLandPool = legalPool.filter(c => getPrimaryType(c.type_line) !== 'Länder');
    const landPool = legalPool.filter(c => getPrimaryType(c.type_line) === 'Länder');

    let directSynergies = 0;
    let strongSynergies = 0;
    let rampCount = 0;
    let drawCount = 0;
    let removalCount = 0;
    const scoredHighlights = [];
    const directSynergyCards = [];
    const stapleCards = [];

    nonLandPool.forEach(card => {
      const syn = getSynergyInfo(card, cmd);
      const prof = analyzeCardProfile(card);
      const isRamp = prof.roles.includes('Ramp');
      const isDraw = prof.roles.includes('Card Draw');
      const isRem = prof.roles.includes('Removal') || prof.roles.includes('Boardwipe');
      if (isRamp) rampCount += 1;
      if (isDraw) drawCount += 1;
      if (isRem) removalCount += 1;
      if (isRamp || isDraw || isRem) {
        stapleCards.push({ card, syn, roles: prof.roles });
      }
      if (syn.kind === 'synergy' && syn.score >= 2) {
        directSynergies += 1;
        directSynergyCards.push({ card, syn });
      }
      if (syn.kind === 'synergy' && syn.score === 3) strongSynergies += 1;
      if (syn.score > 0) {
        scoredHighlights.push({ card, syn });
      }
    });

    directSynergyCards.sort((a, b) => (b.syn.rawScore - a.syn.rawScore) || ((b.card.price_eur || 0) - (a.card.price_eur || 0)));
    stapleCards.sort((a, b) => (b.syn.rawScore - a.syn.rawScore) || (a.card.cmc - b.card.cmc));
    const legalCardsPreview = [...legalPool]
      .sort((a, b) => {
        const sA = getSynergyInfo(a, cmd).rawScore;
        const sB = getSynergyInfo(b, cmd).rawScore;
        return (sB - sA) || ((b.price_eur || 0) - (a.price_eur || 0));
      })
      .slice(0, 40);

    scoredHighlights.sort((a, b) => {
      if (a.syn.kind !== b.syn.kind) return a.syn.kind === 'synergy' ? -1 : 1;
      return (b.syn.rawScore - a.syn.rawScore) || ((b.card.price_eur || 0) - (a.card.price_eur || 0));
    });

    // Realistisches Scoring: Eigenqualität (bis 45) + Echte Synergien (bis 35) + Sammlungsbasis (bis 20)
    const qualityScore = Math.round((cmdEval.quality / 50) * 45);
    const synScore = Math.min(35, directSynergies * 5 + strongSynergies * 3);
    const poolTarget = Math.min(50, Math.max(15, Math.round(cards.length * 0.35)));
    const poolScore = Math.min(10, Math.round((nonLandPool.length / poolTarget) * 10));
    const stapleCoverage = (Math.min(5, rampCount) + Math.min(5, drawCount) + Math.min(5, removalCount)) / 15;
    const stapleScore = Math.round(stapleCoverage * 10);

    let matchScore = qualityScore + synScore + poolScore + stapleScore;

    // Deckel für schwache / 99er-Füller Legendaries oder 0 direkte Synergien
    if (cmdEval.isWeakCommander) {
      matchScore = Math.min(38, matchScore);
    } else if (directSynergies === 0) {
      matchScore = Math.min(48, matchScore);
    }
    matchScore = Math.max(5, Math.min(100, matchScore));

    // Ehrliche Eignungs-Stufe
    let tier = 'ninetyNine'; // 'strong' | 'playable' | 'ninetyNine'
    let tierLabel = 'Eher für die 99';
    let verdict = cmdEval.drawbacks[0] || 'Zu wenig echte Synergien in deiner Sammlung für ein eigenes Deck.';

    if (!cmdEval.isWeakCommander && matchScore >= 60 && directSynergies >= 2) {
      tier = 'strong';
      tierLabel = 'Starker Commander';
      verdict = cmdEval.strengths.slice(0, 2).join(' · ') || 'Starker Build-Around mit guter Sammlungs-Basis.';
    } else if (!cmdEval.isWeakCommander && matchScore >= 42) {
      tier = 'playable';
      tierLabel = 'Spielbar';
      verdict = directSynergies < 2
        ? 'Guter Commander-Text, aber noch wenig direkte Synergien in deiner Sammlung.'
        : (cmdEval.drawbacks[0] || 'Solide Basis – lässt sich mit gezielten Upgrades ausbauen.');
    }

    return {
      commander: cmd,
      guide,
      cmdEval,
      tier,
      tierLabel,
      verdict,
      statsLabel: formatCardStats(cmd),
      matchScore,
      legalCount: legalPool.length,
      nonLandCount: nonLandPool.length,
      landCount: landPool.length,
      directSynergies,
      strongSynergies,
      staples: { ramp: rampCount, draw: drawCount, removal: removalCount },
      topHighlights: scoredHighlights.slice(0, 4),
      directSynergyCards,
      stapleCards: stapleCards.slice(0, 40),
      legalCardsPreview
    };
  });

  const tierOrder = { strong: 3, playable: 2, ninetyNine: 1 };
  allEvaluated.sort((a, b) =>
    (tierOrder[b.tier] - tierOrder[a.tier]) ||
    (b.matchScore - a.matchScore) ||
    (b.directSynergies - a.directSynergies)
  );

  const recommendations = allEvaluated.filter(r => r.tier !== 'ninetyNine');
  const weakCommanders = allEvaluated.filter(r => r.tier === 'ninetyNine');

  return {
    recommendations,
    weakCommanders,
    allCommanders: allEvaluated,
    ineligiblePlaneswalkers
  };
}

function buildAutoDeckForCommander(collection, commanderId, { includeBasicLands = true } = {}) {
  const cards = Array.isArray(collection) ? collection : [];
  const commander = cards.find(c => c.id === commanderId);
  if (!commander) return null;

  const guide = getCommanderGuide(commander);
  const targetLands = Math.round(((guide?.targetLands?.[0] || 36) + (guide?.targetLands?.[1] || 38)) / 2);
  const maxNonLands = 99 - targetLands;

  const legalPool = cards.filter(c => c.id !== commander.id && isColorSubset(c.color_identity, commander.color_identity));
  const legalLands = legalPool.filter(c => getPrimaryType(c.type_line) === 'Länder');
  const legalNonLands = legalPool.filter(c => getPrimaryType(c.type_line) !== 'Länder');

  const selectedEntries = [];
  const usedIds = new Set();
  let nonLandSlotsUsed = 0;
  let highCmcUsed = 0;
  let synergyUsed = 0;

  const addEntry = (card, qty = 1) => {
    if (usedIds.has(card.id)) return false;
    const profile = analyzeCardProfile(card);
    const autoTags = profile.roles.filter(r => ['Removal', 'Ramp', 'Card Draw', 'Finisher', 'Protection'].includes(r));
    selectedEntries.push({ id: card.id, qty, tags: autoTags, card });
    usedIds.add(card.id);
    return true;
  };

  // 1) Erst farblegale Nicht-Standardländer aus der Sammlung (bis max targetLands - 10)
  const nonBasicLands = legalLands
    .filter(c => !isBasicLand(c))
    .sort((a, b) => (b.price_eur || 0) - (a.price_eur || 0));
  const maxNonBasic = Math.max(0, targetLands - 10);
  nonBasicLands.slice(0, maxNonBasic).forEach(land => addEntry(land, 1));

  // 2) Alle Nicht-Land-Karten bewerten
  const evaluated = legalNonLands.map(card => {
    const syn = getSynergyInfo(card, commander);
    const profile = analyzeCardProfile(card);
    const cmc = Number(card.cmc) || 0;
    const cmcPenalty = cmc >= 6 ? -2.5 : cmc === 5 ? -1 : cmc <= 2 ? 0.8 : 0;
    const basePriority = (syn.kind === 'synergy' ? syn.rawScore * 3.5 : syn.rawScore * 1.6) + cmcPenalty;
    return { card, syn, profile, cmc, basePriority };
  });

  // 3) Kern-Staples gezielt füllen (bevorzugt solche, die AUCH Commander-Synergie haben)
  const roleQuotas = [
    { role: 'Ramp', max: 10 },
    { role: 'Card Draw', max: 10 },
    { role: 'Removal', max: 8 },
    { role: 'Boardwipe', max: 3 },
    { role: 'Protection', max: 4 }
  ];

  roleQuotas.forEach(({ role, max }) => {
    const candidates = evaluated
      .filter(e => !usedIds.has(e.card.id) && e.profile.roles.includes(role))
      .sort((a, b) => (b.basePriority - a.basePriority) || (a.cmc - b.cmc));

    let picked = 0;
    for (const cand of candidates) {
      if (picked >= max || nonLandSlotsUsed >= maxNonLands) break;
      if (cand.cmc >= 5 && highCmcUsed >= 11) continue;
      if (addEntry(cand.card, 1)) {
        picked += 1;
        nonLandSlotsUsed += 1;
        if (cand.cmc >= 5) highCmcUsed += 1;
        if (cand.syn.kind === 'synergy' && cand.syn.score >= 2) synergyUsed += 1;
      }
    }
  });

  // 4) Restliche Nicht-Land-Slots mit den stärksten Synergie- & Qualitätskarten auffüllen
  const remaining = evaluated
    .filter(e => !usedIds.has(e.card.id))
    .sort((a, b) => (b.basePriority - a.basePriority) || ((b.card.price_eur || 0) - (a.card.price_eur || 0)));

  for (const cand of remaining) {
    if (nonLandSlotsUsed >= maxNonLands) break;
    if (cand.cmc >= 5 && highCmcUsed >= 12) continue;

    // Falls Karte beliebig oft erlaubt ist (z. B. Hare Apparent) und Synergie hat: mehrere Kopien nutzen
    const desiredQty = allowsAnyNumber(cand.card) && cand.syn.score >= 2
      ? Math.min(cand.card.quantity || 1, maxNonLands - nonLandSlotsUsed)
      : 1;

    if (desiredQty > 0 && addEntry(cand.card, desiredQty)) {
      nonLandSlotsUsed += desiredQty;
      if (cand.cmc >= 5) highCmcUsed += desiredQty;
      if (cand.syn.kind === 'synergy' && cand.syn.score >= 2) synergyUsed += desiredQty;
    }
  }

  // 5) Standardländer passend zu den Mana-Pips des gebauten Decks berechnen
  const itemsForLands = [
    { card: commander, qty: 1 },
    ...selectedEntries.map(e => ({ card: e.card, qty: e.qty }))
  ];
  const basicLandPlan = computeBasicLandRecommendation(itemsForLands, commander, targetLands);
  const collectionCount = 1 + selectedEntries.reduce((s, e) => s + e.qty, 0);
  const basicLandTotal = includeBasicLands ? basicLandPlan.needed : 0;
  const totalWithBasics = Math.min(100, collectionCount + basicLandTotal);
  const missingTo100 = Math.max(0, 100 - totalWithBasics);

  // Avg CMC berechnen
  let cmcSum = Number(commander.cmc) || 0;
  let nonLandTotal = 1;
  selectedEntries.forEach(e => {
    if (getPrimaryType(e.card.type_line) !== 'Länder') {
      cmcSum += (Number(e.card.cmc) || 0) * e.qty;
      nonLandTotal += e.qty;
    }
  });

  return {
    commander,
    guide,
    selectedEntries: selectedEntries.map(({ id, qty, tags }) => ({ id, qty, tags })),
    basicLandPlan,
    includeBasicLands,
    stats: {
      collectionCards: collectionCount,
      basicLandsAdded: basicLandTotal,
      totalCards: totalWithBasics,
      missingTo100,
      synergyCount: synergyUsed,
      avgCmc: nonLandTotal > 0 ? cmcSum / nonLandTotal : 0
    }
  };
}

// ==========================================
// KI-PROMPT-GENERATOR (ZUM KOPIEREN)
// ==========================================
function buildAIPrompt(currentState) {
  const collection = currentState.collection || [];
  const deckState = currentState.deck || { commanderId: null, cards: [] };
  const byId = new Map(collection.map(c => [c.id, c]));
  const commander = deckState.commanderId ? byId.get(deckState.commanderId) || null : null;
  const audit = runDeckAudit(currentState);
  const guide = commander ? getCommanderGuide(commander) : null;

  const deckIds = new Set(deckState.cards.map(e => e.id));
  if (commander) deckIds.add(commander.id);

  const lines = [];
  lines.push('Du bist ein erfahrener Magic: The Gathering Commander (EDH) Deckbau-Coach.');
  lines.push('Bitte analysiere mein aktuelles Deck und meine verfügbare Sammlung auf echte Kombos, versteckte Synergien, unnötige Karten (Cuts) und sinnvolle Upgrades.');
  lines.push('');

  if (commander) {
    lines.push(`## Commander`);
    lines.push(`- **${commander.name}** (${commander.mana_cost || '0'}, Farbidentität: ${(commander.color_identity || []).join('') || 'C'}, Typ: ${commander.type_line})`);
    if (commander.oracle_text) lines.push(`- Text: ${commander.oracle_text.replace(/\n+/g, ' / ')}`);
    if (guide) lines.push(`- Erkannter Archetyp: ${guide.archetype}`);
  } else {
    lines.push('## Commander');
    lines.push('- Noch kein Commander gewählt – bitte schlage mir die stärksten Commander-Optionen aus meiner Sammlung vor!');
  }

  lines.push('');
  lines.push(`## Aktueller Deck-Status (${audit.totalCards}/100 Karten)`);
  lines.push(`- Ø Mana-Wert (ohne Länder): ${audit.avgCmc.toFixed(2)}`);
  lines.push(`- Länder: ${audit.stats.lands} | Ramp: ${audit.stats.ramp} | Card Draw: ${audit.stats.draw} | Single Removal: ${audit.stats.singleRemoval} | Boardwipes: ${audit.stats.boardwipes} | Protection: ${audit.stats.protection}`);

  if (audit.findings.length > 0) {
    lines.push(`- Auto-Diagnose-Hinweise: ${audit.findings.map(f => f.title).join('; ')}`);
  }

  lines.push('');
  lines.push(`## Aktuelle Deckliste (${deckState.cards.length} verschiedene Karten ohne Commander)`);
  if (deckState.cards.length === 0) {
    lines.push('- (noch leer)');
  } else {
    deckState.cards.forEach(entry => {
      const card = byId.get(entry.id);
      if (!card) return;
      const roles = detectCardTags(card).slice(0, 3).join(', ');
      lines.push(`- ${entry.qty}x ${card.name} (${card.mana_cost || 'Land'}${roles ? ' · ' + roles : ''})`);
    });
  }

  // Farblegale Reserve-Karten aus der Sammlung (nach Synergie vorsortiert, max. 100 damit der Prompt knackig bleibt)
  const reserve = collection
    .filter(c => !deckIds.has(c.id))
    .filter(c => !commander || isColorSubset(c.color_identity, commander.color_identity))
    .map(c => ({
      card: c,
      syn: commander ? getSynergyInfo(c, commander) : { score: 0, rawScore: 0 }
    }))
    .sort((a, b) => (b.syn.rawScore - a.syn.rawScore) || ((b.card.price_eur || 0) - (a.card.price_eur || 0)));

  lines.push('');
  lines.push(`## Weitere farblegale Karten in meiner Sammlung (${reserve.length} verfügbar${reserve.length > 100 ? ', Top 100 gelistet' : ''})`);
  if (reserve.length === 0) {
    lines.push('- (keine weiteren farblegalen Karten)');
  } else {
    reserve.slice(0, 100).forEach(({ card }) => {
      lines.push(`- ${card.quantity}x ${card.name} (${card.mana_cost || 'Land'} · ${card.type_line})`);
    });
  }

  if (Array.isArray(currentState.wants) && currentState.wants.length > 0) {
    lines.push('');
    lines.push('## Meine aktuelle Merkliste (Wants)');
    currentState.wants.forEach(w => lines.push(`- ${w}`));
  }

  lines.push('');
  lines.push('## Bitte antworte konkret auf Deutsch mit:');
  lines.push('1. **Versteckte Kombos & Top-Synergien** zwischen meinem Commander und meinen vorhandenen Karten.');
  lines.push('2. **Konkrete Cuts:** Welche Karten sind im Deck zu viel, zu langsam oder passen nicht zum Spielplan?');
  lines.push('3. **Direkte Swaps aus meiner Sammlung:** Welche Karten aus meiner Sammlung sollte ich stattdessen reinnehmen?');
  lines.push('4. **Top 5–8 günstige Upgrades (Wants)**, die dem Deck den größten Sprung geben.');
  lines.push('');
  lines.push('## WICHTIG – DeckForge-Import-Block (ganz am Ende deiner Antwort)');
  lines.push('Füge ganz am Ende zusätzlich einen Codeblock genau in diesem Format an, damit ich deine Vorschläge in DeckForge direkt per Swipe prüfen und als v2-Deck übernehmen kann (bitte exakte englische Kartennamen ohne Stückzahl):');
  lines.push('```deckforge');
  lines.push('SWAP | Alte Karte aus Deck | Neue Karte aus Sammlung oder Upgrade | Kurze Begründung auf Deutsch');
  lines.push('ADD | Neue Karte | Kurze Begründung auf Deutsch');
  lines.push('CUT | Karte aus Deck | Kurze Begründung auf Deutsch');
  lines.push('```');

  return lines.join('\n');
}
