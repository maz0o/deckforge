// ==========================================
// DECKFORGE SPIELTISCH: MAGIC MANA-LAND FX, LIFE COUNTER & 3D-WÜRFEL
// ==========================================

const MANA_LAND_META = {
  W: { name: 'Ebene', short: 'Weiß', hex: '#f5d08a', glow: 'rgba(248, 224, 160, 0.28)' },
  U: { name: 'Insel', short: 'Blau', hex: '#38bdf8', glow: 'rgba(56, 189, 248, 0.28)' },
  B: { name: 'Sumpf', short: 'Schwarz', hex: '#a855f7', glow: 'rgba(139, 92, 246, 0.32)' },
  R: { name: 'Gebirge', short: 'Rot', hex: '#f97316', glow: 'rgba(239, 68, 68, 0.34)' },
  G: { name: 'Wald', short: 'Grün', hex: '#4ade80', glow: 'rgba(34, 197, 94, 0.28)' }
};

const GUILD_NAMES = {
  '': 'Ödnis (Farblos)',
  W: 'Ebene (Mono-Weiß)',
  U: 'Insel (Mono-Blau)',
  B: 'Sumpf (Mono-Schwarz)',
  R: 'Gebirge (Mono-Rot)',
  G: 'Wald (Mono-Grün)',
  WU: 'Azorius (Weiß-Blau)',
  WB: 'Orzhov (Weiß-Schwarz)',
  WR: 'Boros (Rot-Weiß)',
  WG: 'Selesnya (Grün-Weiß)',
  UB: 'Dimir (Blau-Schwarz)',
  UR: 'Izzet (Blau-Rot)',
  UG: 'Simic (Blau-Grün)',
  BR: 'Rakdos (Schwarz-Rot)',
  BG: 'Golgari (Schwarz-Grün)',
  RG: 'Gruul (Rot-Grün)',
  WUB: 'Esper',
  WUR: 'Jeskai',
  WUG: 'Bant',
  WBR: 'Mardu',
  WBG: 'Abzan',
  WRG: 'Naya',
  UBR: 'Grixis',
  UBG: 'Sultai',
  URG: 'Temur',
  BRG: 'Jund',
  WUBRG: '5-Farbig'
};

function toScryfallArtCrop(url) {
  const s = String(url || '').trim();
  if (!s) return '';
  if (s.includes('cards.scryfall.io/')) {
    return s.replace(/\/(?:small|normal|large|png|border_crop)\//, '/art_crop/');
  }
  return s;
}

function getColorComboLabel(colors) {
  const order = ['W', 'U', 'B', 'R', 'G'];
  const key = order.filter(c => (colors || []).includes(c)).join('');
  if (GUILD_NAMES[key]) return GUILD_NAMES[key];
  return key.split('').map(c => MANA_LAND_META[c]?.name).filter(Boolean).join(' · ') || 'Ödnis';
}

function buildPlayerManaBackground(colors) {
  const cols = (colors || []).filter(c => MANA_LAND_META[c]);
  if (cols.length === 0) {
    return 'radial-gradient(circle at 50% 45%, rgba(160, 170, 190, 0.16) 0%, rgba(11, 12, 16, 0.92) 72%)';
  }
  const positions = [
    '22% 78%',
    '78% 24%',
    '76% 80%',
    '24% 22%',
    '50% 50%'
  ];
  const layers = cols.map((c, i) => {
    const pos = cols.length === 1 ? (c === 'R' || c === 'B' ? '50% 88%' : c === 'W' ? '50% 15%' : '50% 60%') : positions[i % positions.length];
    return `radial-gradient(circle at ${pos}, ${MANA_LAND_META[c].glow} 0%, transparent 64%)`;
  });
  return layers.join(', ');
}

const DICE_STAGE_THEMES = [
  { key: 'commander', label: 'Mein Commander', colors: null },
  { key: 'swamp', label: 'Sumpf', colors: ['B'] },
  { key: 'mountain', label: 'Vulkan', colors: ['R'] },
  { key: 'island', label: 'Arkanes Meer', colors: ['U'] },
  { key: 'forest', label: 'Urwald', colors: ['G'] },
  { key: 'plains', label: 'Sonnentempel', colors: ['W'] },
  { key: 'wubrg', label: '5-Farben Mana', colors: ['W', 'U', 'B', 'R', 'G'] }
];

function getDiceStageColors() {
  const theme = DICE_STAGE_THEMES.find(t => t.key === tabletopState.diceStageTheme);
  if (theme && Array.isArray(theme.colors)) return theme.colors;
  return tabletopState.players[0].colors;
}

const tabletopState = {
  open: false,
  mode: 'life', // 'life' | 'dice'
  fullscreen: false,
  fullscreenMenuOpen: false,
  playerCount: 2, // 1 | 2 | 4
  startingLife: 40, // 40 (Commander) | 20 (Blitz-Duell)
  activeMatch: null,
  flipTop: true,
  fxEnabled: true,
  soundEnabled: true,
  diceStageTheme: 'commander',
  wakeLockEnabled: false,
  editingPlayerIdx: null,
  player1SyncedFromDeck: false,
  monarchIdx: null, // null | 0..3
  dayNight: null, // null | 'day' | 'night'
  players: [
    { name: 'Du', deckName: '', colors: ['W', 'B'], commanderId: null, commanderName: '', commanderImage: '', life: 40, cmdDmg: 0, cmdFrom: [0, 0, 0, 0], poison: 0, tax: 0, delta: 0, lifeHistory: [] },
    { name: 'Spieler 2', deckName: '', colors: ['R'], commanderId: null, commanderName: '', commanderImage: '', life: 40, cmdDmg: 0, cmdFrom: [0, 0, 0, 0], poison: 0, tax: 0, delta: 0, lifeHistory: [] },
    { name: 'Spieler 3', deckName: '', colors: ['B'], commanderId: null, commanderName: '', commanderImage: '', life: 40, cmdDmg: 0, cmdFrom: [0, 0, 0, 0], poison: 0, tax: 0, delta: 0, lifeHistory: [] },
    { name: 'Spieler 4', deckName: '', colors: ['U', 'G'], commanderId: null, commanderName: '', commanderImage: '', life: 40, cmdDmg: 0, cmdFrom: [0, 0, 0, 0], poison: 0, tax: 0, delta: 0, lifeHistory: [] }
  ],
  expandedPlayerExtras: null,
  diceType: 'd20', // 'd20' | 'd6' | 'coin'
  diceRolling: false,
  diceValue: 20,
  coinResult: 'Kopf',
  diceHistory: [],
  highRollResults: null,
  d6Rot: { x: -20, y: 28 },
  d20SpinCount: 0,
  coinSpinCount: 0
};

// ==========================================
// WEB AUDIO SYNTHESIZER (ECHTES WÜRFEL-KLACKERN, MÜNZE, CRIT-CHIME)
// ==========================================
let audioCtx = null;

function getAudioContext() {
  if (!tabletopState.soundEnabled) return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playDiceClack(intensity = 0.85, pitchShift = 1) {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  // 1) Kurzer Holz-/Tisch-Aufprall-Körper
  const osc = ctx.createOscillator();
  const oscGain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime((340 + Math.random() * 140) * pitchShift, now);
  osc.frequency.exponentialRampToValueAtTime(110, now + 0.045);
  oscGain.gain.setValueAtTime(0.18 * intensity, now);
  oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
  osc.connect(oscGain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.055);

  // 2) Knackiges Würfel-Klackern (gefiltertes Rauschen)
  const sampleCount = Math.floor(ctx.sampleRate * 0.032);
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleCount * 0.28));
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = (1900 + Math.random() * 900) * pitchShift;
  filter.Q.value = 2.4;

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.32 * intensity, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);

  noise.connect(filter).connect(noiseGain).connect(ctx.destination);
  noise.start(now);
}

function playCoinRing() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  [2960, 4440].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(i === 0 ? 0.11 : 0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.55);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.58);
  });
}

function playCritChime() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const t0 = now + i * 0.055;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.001, t0);
    gain.gain.linearRampToValueAtTime(0.09, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.65);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + 0.68);
  });
}

function playFailThud() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(115, now);
  osc.frequency.exponentialRampToValueAtTime(42, now + 0.32);

  const lpf = ctx.createBiquadFilter();
  lpf.type = 'lowpass';
  lpf.frequency.value = 260;

  gain.gain.setValueAtTime(0.16, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
  osc.connect(lpf).connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.36);
}

function toggleTabletopSound() {
  tabletopState.soundEnabled = !tabletopState.soundEnabled;
  if (tabletopState.soundEnabled) playDiceClack(0.55, 1.15);
  renderTabletop();
}

function playLifeTick(delta) {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  const baseFreq = delta > 0 ? (Math.abs(delta) >= 5 ? 620 : 520) : (Math.abs(delta) >= 5 ? 240 : 310);
  osc.frequency.setValueAtTime(baseFreq, now);
  osc.frequency.exponentialRampToValueAtTime(delta > 0 ? baseFreq * 1.18 : baseFreq * 0.78, now + 0.045);
  gain.gain.setValueAtTime(0.06, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.055);
}

function setDiceStageTheme(themeKey) {
  tabletopState.diceStageTheme = themeKey;
  canvasWorlds.delete('bg-dice');
  renderTabletop();
}

const playerDeltaTimers = [null, null, null, null];
const playerFlashTimers = [null, null, null, null];
let wakeLockSentinel = null;

// ==========================================
// PROCEDURALE KINO-VFX SPRITE-TEXTUREN (RAUCH, FEUER, BLOOM — EINMALIG GEBACKEN)
// ==========================================
let vfxSprites = null;

function createOffscreenCanvas(w, h) {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function bakeSmokePuffSprite(coreRgb, midRgb, opacity = 0.85, seed = 1) {
  const size = 160;
  const c = createOffscreenCanvas(size, size);
  if (!c) return null;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  let s = seed * 9301 + 49297;
  const rand = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };

  // 22 überlappende turbulente Rauch-Lappen ergeben eine echte volumetrische Wolken-Textur!
  for (let i = 0; i < 22; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = Math.pow(rand(), 0.8) * size * 0.24;
    const lx = size * 0.5 + Math.cos(angle) * dist;
    const ly = size * 0.5 + Math.sin(angle) * dist;
    const lr = size * (0.14 + rand() * 0.19);
    const a = (0.09 + rand() * 0.11) * opacity;
    const useCore = i % 3 === 0;
    const rgb = useCore ? coreRgb : midRgb;

    const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr);
    g.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${a})`);
    g.addColorStop(0.55, `rgba(${midRgb[0]}, ${midRgb[1]}, ${midRgb[2]}, ${a * 0.48})`);
    g.addColorStop(1, `rgba(${midRgb[0]}, ${midRgb[1]}, ${midRgb[2]}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lx, ly, lr, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

function bakeFlameSprite() {
  const w = 96, h = 160;
  const c = createOffscreenCanvas(w, h);
  if (!c) return null;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  // Realistische geschichtete Feuerzunge (heißer Kern -> Orange -> Glutrot)
  const layers = [
    { x: w * 0.5, y: h * 0.72, rx: w * 0.46, ry: h * 0.58, stops: [[0, 'rgba(239,68,68,0.65)'], [0.55, 'rgba(185,28,28,0.28)'], [1, 'rgba(0,0,0,0)']] },
    { x: w * 0.5, y: h * 0.76, rx: w * 0.34, ry: h * 0.44, stops: [[0, 'rgba(251,146,60,0.85)'], [0.6, 'rgba(234,88,12,0.35)'], [1, 'rgba(0,0,0,0)']] },
    { x: w * 0.5, y: h * 0.82, rx: w * 0.20, ry: h * 0.28, stops: [[0, 'rgba(254,249,195,0.95)'], [0.55, 'rgba(253,224,71,0.5)'], [1, 'rgba(0,0,0,0)']] }
  ];
  for (const L of layers) {
    ctx.save();
    ctx.translate(L.x, L.y);
    ctx.scale(1, L.ry / L.rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, L.rx);
    L.stops.forEach(([off, col]) => g.addColorStop(off, col));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, L.rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  return c;
}

function bakeGlowSprite(rgb) {
  const size = 64;
  const c = createOffscreenCanvas(size, size);
  if (!c) return null;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  g.addColorStop(0.22, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.78)`);
  g.addColorStop(0.55, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.22)`);
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function ensureVfxSprites() {
  if (vfxSprites) return vfxSprites;
  vfxSprites = {
    swampPurple: bakeSmokePuffSprite([147, 51, 234], [59, 7, 100], 1.15, 11),
    swampTeal: bakeSmokePuffSprite([45, 212, 191], [15, 118, 110], 0.95, 23),
    swampDark: bakeSmokePuffSprite([28, 12, 46], [10, 6, 18], 1.25, 37),
    volcanoSmoke: bakeSmokePuffSprite([75, 22, 12], [22, 10, 8], 1.15, 41),
    volcanoGlow: bakeSmokePuffSprite([249, 115, 22], [185, 28, 28], 1.0, 53),
    seaMist: bakeSmokePuffSprite([125, 211, 252], [14, 116, 144], 0.95, 67),
    forestMist: bakeSmokePuffSprite([74, 222, 128], [20, 83, 45], 0.85, 79),
    holyHaze: bakeSmokePuffSprite([254, 240, 185], [212, 168, 83], 0.9, 89),
    voidMist: bakeSmokePuffSprite([148, 163, 184], [51, 65, 85], 0.85, 97),
    flame: bakeFlameSprite(),
    glowFire: bakeGlowSprite([251, 146, 60]),
    glowPurple: bakeGlowSprite([192, 132, 252]),
    glowTeal: bakeGlowSprite([45, 212, 191]),
    glowCyan: bakeGlowSprite([56, 189, 248]),
    glowGold: bakeGlowSprite([253, 224, 71]),
    glowGreen: bakeGlowSprite([163, 230, 53])
  };
  return vfxSprites;
}

function generateLightningPath(x1, y1, x2, y2, displace, depth) {
  if (depth === 0) return [[x1, y1], [x2, y2]];
  const mx = (x1 + x2) * 0.5 + (Math.random() - 0.5) * displace;
  const my = (y1 + y2) * 0.5 + (Math.random() - 0.5) * displace;
  const left = generateLightningPath(x1, y1, mx, my, displace * 0.55, depth - 1);
  const right = generateLightningPath(mx, my, x2, y2, displace * 0.55, depth - 1);
  return left.concat(right.slice(1));
}

// ==========================================
// REALISTISCHE HIDPI MAGIC MANA-LAND PARTIKEL- & SHADER-ENGINE
// ==========================================
let fxRafId = null;
let fxLastTime = 0;
const canvasWorlds = new Map();
let diceBurstParticles = [];

function createManaWorld(colors, w, h) {
  const cols = (colors || []).filter(c => MANA_LAND_META[c]);
  const has = (c) => cols.includes(c);
  const densityScale = cols.length >= 3 ? 0.65 : cols.length === 2 ? 0.82 : 1;

  const world = {
    colorsKey: cols.join(''),
    colors: cols,
    width: w,
    height: h,
    t: Math.random() * 100,
    // Mehrschichtige rotierende Rauch-/Nebelwolken (Sprites!)
    smoke: [],
    // B (Sumpf): Große 3D-Gasblasen + Doppel-Ringe + Spritzer + Gas-Puffs + Seelen-Irrlichter
    bubbles: [],
    pops: [],
    splashes: [],
    gasPuffs: [],
    wisps: [],
    // R (Gebirge): Lodernde Flammenzungen + Lava-Risse + Funkensturm + glimmende Asche
    flames: [],
    cracks: [],
    embers: [],
    ashes: [],
    // W (Ebene): Kathedralen-Sonnenstrahlen + Gold-Bokeh + Lichtsterne + Engelsfedern
    rays: [],
    goldDust: [],
    feathers: [],
    // U (Insel): Kaustiken + knisternde Arkan-Blitze + Runenring + Wasserblasen
    caustics: [],
    bolts: [],
    nextBoltIn: 0.7 + Math.random() * 1.4,
    orbs: [],
    runes: [],
    // G (Wald): Blätterdach-Strahlen + Glühwürmchen mit Leuchtspur + 3D-Blätter
    canopyRays: [],
    fireflies: [],
    leaves: [],
    // Farblos: Kristallsplitter
    dust: [],
    // Interaktive Lebens-Tap-Impulse
    impulses: []
  };

  const addSmoke = (spriteKey, count, speedMul = 1, additive = false, yMin = 0.35, sizeMul = 1) => {
    for (let i = 0; i < count; i++) {
      world.smoke.push({
        spriteKey,
        additive,
        x: Math.random() * w,
        y: h * yMin + Math.random() * h * (1.15 - yMin),
        size: Math.min(w, h) * (0.42 + Math.random() * 0.44) * sizeMul,
        vx: (Math.random() - 0.5) * 0.38 * speedMul,
        vy: -(0.16 + Math.random() * 0.32) * speedMul,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.008 * speedMul,
        alpha: 0.42 + Math.random() * 0.34,
        phase: Math.random() * Math.PI * 2
      });
    }
  };

  // --- SCHWARZ (SUMPF): Schwerer, langsamer Schatten-Nebel & geisterhafte Seelen-Irrlichter (keine Cartoon-Blasen!) ---
  if (has('B')) {
    addSmoke('swampDark', Math.max(5, Math.round(7 * densityScale)), 0.45, false, 0.42, 1.15);
    addSmoke('swampPurple', Math.max(6, Math.round(10 * densityScale)), 0.50, true, 0.35, 1.05);
    addSmoke('swampTeal', Math.max(4, Math.round(6 * densityScale)), 0.52, true, 0.55, 0.85);

    const wispN = Math.max(6, Math.round(11 * densityScale));
    for (let i = 0; i < wispN; i++) {
      world.wisps.push({
        x: Math.random() * w,
        y: Math.random() * h,
        size: 1.8 + Math.random() * 2.4,
        vy: -(0.12 + Math.random() * 0.22),
        phase: Math.random() * Math.PI * 2,
        trail: [],
        spriteKey: i % 2 === 0 ? 'glowPurple' : 'glowTeal'
      });
    }
  }

  // --- ROT (GEBIRGE / VULKAN): Lodernde Flammen, dichter Vulkanrauch & wilder Funkensturm ---
  if (has('R')) {
    addSmoke('volcanoSmoke', Math.max(5, Math.round(8 * densityScale)), 1.15, false, 0.40, 1.05);
    addSmoke('volcanoGlow', Math.max(5, Math.round(8 * densityScale)), 1.3, true, 0.55, 0.95);

    const flameN = Math.max(8, Math.round(14 * densityScale));
    for (let i = 0; i < flameN; i++) {
      world.flames.push({
        x: (w / flameN) * (i + 0.5) + (Math.random() - 0.5) * 26,
        width: (w / flameN) * (1.8 + Math.random() * 1.1),
        height: h * (0.24 + Math.random() * 0.22),
        phase: Math.random() * Math.PI * 2,
        speed: 0.07 + Math.random() * 0.06
      });
    }
    const crackCount = Math.max(4, Math.round(6 * densityScale));
    for (let i = 0; i < crackCount; i++) {
      const pts = [];
      let cx = w * (0.06 + (i / crackCount) * 0.88 + (Math.random() - 0.5) * 0.08);
      let cy = h;
      pts.push({ x: cx, y: cy });
      const segs = 5 + Math.floor(Math.random() * 3);
      for (let s = 1; s <= segs; s++) {
        cx += (Math.random() - 0.5) * 40;
        cy -= (h * 0.28) / segs + Math.random() * 9;
        pts.push({ x: cx, y: cy });
      }
      world.cracks.push({ pts, phase: Math.random() * Math.PI * 2, width: 1.5 + Math.random() * 1.6 });
    }
    const emberN = Math.max(26, Math.round(52 * densityScale));
    for (let i = 0; i < emberN; i++) {
      world.embers.push({
        x: Math.random() * w,
        y: Math.random() * h,
        size: 1.4 + Math.random() * 3.0,
        vy: -(1.25 + Math.random() * 2.8),
        vx: (Math.random() - 0.4) * 1.15,
        phase: Math.random() * Math.PI * 2,
        curl: 0.045 + Math.random() * 0.055,
        hot: i % 3 === 0
      });
    }
    const ashN = Math.max(10, Math.round(18 * densityScale));
    for (let i = 0; i < ashN; i++) {
      world.ashes.push({
        x: Math.random() * w,
        y: Math.random() * h,
        size: 1.8 + Math.random() * 3.2,
        vy: -(0.35 + Math.random() * 0.55),
        vx: (Math.random() - 0.4) * 0.6,
        rot: Math.random() * Math.PI * 2,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  // --- WEISS (EBENE / SONNENTEMPEL): Dramatische Kathedralen-Strahlen, Lichtstaub & Engelsfedern ---
  if (has('W')) {
    addSmoke('holyHaze', Math.max(4, Math.round(6 * densityScale)), 0.65, true, 0.05, 1.1);
    for (let i = 0; i < 6; i++) {
      world.rays.push({
        x: w * (0.02 + i * 0.19),
        width: w * (0.12 + Math.random() * 0.11),
        phase: Math.random() * Math.PI * 2,
        speed: 0.012 + Math.random() * 0.011,
        tilt: w * (0.16 + Math.random() * 0.12)
      });
    }
    const dustN = Math.max(22, Math.round(38 * densityScale));
    for (let i = 0; i < dustN; i++) {
      world.goldDust.push({
        x: Math.random() * w,
        y: Math.random() * h,
        size: i % 5 === 0 ? 6 + Math.random() * 7 : 1.3 + Math.random() * 2.5,
        bokeh: i % 5 === 0,
        star: i % 3 === 1,
        vy: -(0.20 + Math.random() * 0.44),
        phase: Math.random() * Math.PI * 2,
        color: i % 3 === 0 ? '#ffffff' : '#fde68a'
      });
    }
    const featherN = Math.max(4, Math.round(7 * densityScale));
    for (let i = 0; i < featherN; i++) {
      world.feathers.push({
        x: Math.random() * w,
        y: Math.random() * h,
        size: 7 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        vy: 0.18 + Math.random() * 0.28,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  // --- BLAU (INSEL / ARKANES MEER): Knisternde Arkan-Blitze, Kaustiken, Meer-Nebel & Runen ---
  if (has('U')) {
    addSmoke('seaMist', Math.max(5, Math.round(8 * densityScale)), 0.85, true, 0.30, 1.0);
    const caustN = Math.max(5, Math.round(9 * densityScale));
    for (let i = 0; i < caustN; i++) {
      world.caustics.push({
        x: Math.random() * w,
        y: h * (0.10 + Math.random() * 0.78),
        rx: w * (0.18 + Math.random() * 0.20),
        ry: h * (0.05 + Math.random() * 0.08),
        phase: Math.random() * Math.PI * 2,
        speed: 0.018 + Math.random() * 0.018
      });
    }
    const orbN = Math.max(18, Math.round(32 * densityScale));
    for (let i = 0; i < orbN; i++) {
      world.orbs.push({
        x: Math.random() * w,
        y: Math.random() * h,
        size: 1.8 + Math.random() * 4.4,
        isBubble: i % 2 === 0,
        vx: (Math.random() - 0.3) * 0.42,
        vy: -(0.28 + Math.random() * 0.56),
        phase: Math.random() * Math.PI * 2,
        color: i % 2 === 0 ? '#38bdf8' : '#7dd3fc'
      });
    }
    world.runes.push({
      x: w * 0.5,
      y: h * 0.5,
      r: Math.min(w, h) * 0.37,
      rot: Math.random() * Math.PI * 2
    });
  }

  // --- GRÜN (WALD / URWALD): Smaragd-Nebel, Glühwürmchen-Schwarm mit Spur & 3D-Blätter ---
  if (has('G')) {
    addSmoke('forestMist', Math.max(4, Math.round(7 * densityScale)), 0.7, true, 0.35, 1.05);
    for (let i = 0; i < 4; i++) {
      world.canopyRays.push({
        x: w * (0.10 + i * 0.26),
        width: w * (0.14 + Math.random() * 0.09),
        phase: Math.random() * Math.PI * 2
      });
    }
    const ffN = Math.max(18, Math.round(32 * densityScale));
    for (let i = 0; i < ffN; i++) {
      world.fireflies.push({
        x: Math.random() * w,
        y: Math.random() * h,
        size: 1.6 + Math.random() * 2.5,
        angle: Math.random() * Math.PI * 2,
        speed: 0.35 + Math.random() * 0.58,
        phase: Math.random() * Math.PI * 2,
        pulseSpeed: 0.03 + Math.random() * 0.035,
        trail: [],
        color: i % 2 === 0 ? '#d9f99d' : '#4ade80'
      });
    }
    const leafN = Math.max(8, Math.round(15 * densityScale));
    for (let i = 0; i < leafN; i++) {
      world.leaves.push({
        x: Math.random() * w,
        y: Math.random() * h,
        size: 6.5 + Math.random() * 6.5,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.03,
        tumble: Math.random() * Math.PI * 2,
        tumbleSpeed: 0.035 + Math.random() * 0.035,
        vy: 0.28 + Math.random() * 0.45,
        phase: Math.random() * Math.PI * 2,
        color: i % 3 === 0 ? '#4ade80' : i % 3 === 1 ? '#a3e635' : '#16a34a'
      });
    }
  }

  // --- FARBLOS (ÖDNIS): Kosmischer Nebel & Kristallsplitter ---
  if (cols.length === 0) {
    addSmoke('voidMist', 6, 0.7, true, 0.25, 1.0);
    for (let i = 0; i < 28; i++) {
      world.dust.push({
        x: Math.random() * w,
        y: Math.random() * h,
        size: 2.0 + Math.random() * 3.8,
        vy: -(0.24 + Math.random() * 0.40),
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.035,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  return world;
}

function drawManaWorld(ctx, world, dt, includeBurst = false) {
  const w = world.width;
  const h = world.height;
  world.t += 0.016 * dt;
  ctx.clearRect(0, 0, w, h);

  const sprites = ensureVfxSprites();
  const has = (c) => world.colors.includes(c);

  // 1) WEISS (EBENE): Kathedralen-Sonnenstrahlen & goldene Lichtkrone
  if (has('W') && world.rays.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const crown = ctx.createRadialGradient(w * 0.5, -h * 0.05, 0, w * 0.5, 0, h * 0.78);
    crown.addColorStop(0, 'rgba(254, 249, 195, 0.34)');
    crown.addColorStop(0.45, 'rgba(212, 168, 83, 0.14)');
    crown.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = crown;
    ctx.fillRect(0, 0, w, h * 0.78);

    for (const ray of world.rays) {
      ray.phase += ray.speed * dt;
      const sway = Math.sin(ray.phase * 0.7) * 24;
      const alpha = 0.09 + 0.08 * (0.5 + 0.5 * Math.sin(ray.phase));
      const grad = ctx.createLinearGradient(ray.x + sway, 0, ray.x + ray.tilt + sway, h);
      grad.addColorStop(0, `rgba(254, 249, 195, ${alpha})`);
      grad.addColorStop(0.55, `rgba(245, 208, 138, ${alpha * 0.48})`);
      grad.addColorStop(1, 'rgba(212, 168, 83, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(ray.x - ray.width * 0.34 + sway, 0);
      ctx.lineTo(ray.x + ray.width * 0.34 + sway, 0);
      ctx.lineTo(ray.x + ray.width * 1.05 + ray.tilt + sway, h);
      ctx.lineTo(ray.x - ray.width * 0.18 + ray.tilt + sway, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 2) GRÜN (WALD): Smaragd-Lichtstrahlen durchs Blätterdach
  if (has('G') && world.canopyRays.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const ray of world.canopyRays) {
      ray.phase += 0.011 * dt;
      const alpha = 0.065 + 0.055 * (0.5 + 0.5 * Math.sin(ray.phase));
      const grad = ctx.createLinearGradient(ray.x, 0, ray.x + w * 0.14, h * 0.9);
      grad.addColorStop(0, `rgba(163, 230, 53, ${alpha})`);
      grad.addColorStop(0.55, `rgba(34, 197, 94, ${alpha * 0.45})`);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(ray.x - ray.width * 0.28, 0);
      ctx.lineTo(ray.x + ray.width * 0.28, 0);
      ctx.lineTo(ray.x + ray.width * 0.85 + w * 0.12, h);
      ctx.lineTo(ray.x - ray.width * 0.12 + w * 0.12, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 3) BLAU (INSEL): Unterwasser-Kaustiken, Ozeanwellen, Runenring & KNISTERNDE ARKAN-BLITZE
  if (has('U')) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const c of world.caustics) {
      c.phase += c.speed * dt;
      const cx = c.x + Math.sin(c.phase) * 32;
      const cy = c.y + Math.cos(c.phase * 0.8) * 14;
      const alpha = 0.09 + 0.09 * (0.5 + 0.5 * Math.sin(c.phase * 1.4));
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, c.ry / c.rx);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, c.rx);
      g.addColorStop(0, `rgba(125, 211, 252, ${alpha})`);
      g.addColorStop(0.6, `rgba(56, 189, 248, ${alpha * 0.45})`);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, c.rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Rotierendes arkanes Sigil
    for (const rune of world.runes) {
      rune.rot += 0.004 * dt;
      const pulse = 0.14 + 0.08 * Math.sin(world.t * 1.8);
      ctx.save();
      ctx.translate(rune.x, rune.y);
      ctx.rotate(rune.rot);
      ctx.strokeStyle = `rgba(125, 211, 252, ${pulse})`;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(0, 0, rune.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, rune.r * 0.84, 0, Math.PI * 2);
      ctx.stroke();
      for (let k = 0; k < 12; k++) {
        const a = (Math.PI * 2 * k) / 12;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * rune.r * 0.84, Math.sin(a) * rune.r * 0.84);
        ctx.lineTo(Math.cos(a) * rune.r, Math.sin(a) * rune.r);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Knisternde Arkan-Blitze!
    world.nextBoltIn -= 0.016 * dt;
    if (world.nextBoltIn <= 0) {
      world.nextBoltIn = 1.1 + Math.random() * 2.1;
      const startX = Math.random() * w;
      const startY = Math.random() * h * 0.35;
      const endX = startX + (Math.random() - 0.5) * w * 0.7;
      const endY = startY + h * (0.35 + Math.random() * 0.45);
      world.bolts.push({
        pts: generateLightningPath(startX, startY, endX, endY, 54, 4),
        life: 1
      });
    }
    for (let i = world.bolts.length - 1; i >= 0; i--) {
      const bolt = world.bolts[i];
      bolt.life -= 0.065 * dt;
      if (bolt.life <= 0) { world.bolts.splice(i, 1); continue; }
      ctx.beginPath();
      bolt.pts.forEach(([x, y], idx) => idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
      ctx.strokeStyle = `rgba(56, 189, 248, ${bolt.life * 0.55})`;
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.strokeStyle = `rgba(224, 242, 254, ${bolt.life * 0.95})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.restore();

    // Mehrschichtige Ozeanwellen mit leuchtendem Schaumkamm
    for (let layer = 0; layer < 3; layer++) {
      const baseY = h * (0.72 + layer * 0.08);
      const amp = 7 + layer * 4;
      const freq = 0.015 - layer * 0.003;
      const speed = (layer % 2 === 0 ? 1.5 : -1.05) * world.t;
      ctx.beginPath();
      ctx.moveTo(0, h);
      const crestPts = [];
      for (let x = 0; x <= w; x += 10) {
        const y = baseY + Math.sin(x * freq + speed) * amp + Math.cos(x * freq * 1.7 - speed * 0.6) * (amp * 0.35);
        ctx.lineTo(x, y);
        crestPts.push([x, y]);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = layer === 0
        ? 'rgba(56, 189, 248, 0.14)'
        : layer === 1
          ? 'rgba(37, 99, 235, 0.18)'
          : 'rgba(14, 116, 144, 0.22)';
      ctx.fill();

      ctx.beginPath();
      crestPts.forEach(([x, y], idx) => idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
      ctx.strokeStyle = layer === 0 ? 'rgba(224, 242, 254, 0.45)' : 'rgba(125, 211, 252, 0.26)';
      ctx.lineWidth = layer === 0 ? 1.8 : 1.1;
      ctx.stroke();
    }
  }

  // 4) SCHWARZ (SUMPF): Brodelndes giftig-violettes Moor am Boden
  if (has('B')) {
    const bogPulse = 0.30 + 0.10 * Math.sin(world.t * 1.9);
    const bog = ctx.createLinearGradient(0, h, 0, h * 0.46);
    bog.addColorStop(0, `rgba(126, 34, 206, ${bogPulse})`);
    bog.addColorStop(0.38, `rgba(13, 148, 136, ${bogPulse * 0.55})`);
    bog.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = bog;
    ctx.fillRect(0, h * 0.44, w, h * 0.56);
  }

  // 5) ROT (GEBIRGE): Loderndes Feuer, Magma-Glut & glühende Lava-Risse!
  if (has('R')) {
    const pulse = 0.36 + 0.12 * Math.sin(world.t * 2.8);
    const lava = ctx.createLinearGradient(0, h, 0, h * 0.38);
    lava.addColorStop(0, `rgba(251, 146, 60, ${pulse})`);
    lava.addColorStop(0.26, `rgba(220, 38, 38, ${pulse * 0.72})`);
    lava.addColorStop(0.65, `rgba(127, 29, 29, ${pulse * 0.32})`);
    lava.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = lava;
    ctx.fillRect(0, h * 0.36, w, h * 0.64);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // Lodernde Flammenzungen am unteren Rand (Sprite-basiert!)
    if (sprites.flame) {
      for (const fl of world.flames) {
        fl.phase += fl.speed * dt;
        const flickH = fl.height * (0.78 + 0.35 * Math.sin(fl.phase) + 0.15 * Math.cos(fl.phase * 2.3));
        const swayX = Math.sin(fl.phase * 0.9) * 10;
        ctx.globalAlpha = 0.42 + 0.25 * Math.sin(fl.phase * 1.4);
        ctx.drawImage(sprites.flame, fl.x - fl.width * 0.5 + swayX, h - flickH + 18, fl.width, flickH);
      }
    }
    ctx.globalAlpha = 1;

    // Glühende Lava-Risse
    for (const crack of world.cracks) {
      const glow = 0.48 + 0.48 * (0.5 + 0.5 * Math.sin(world.t * 3.1 + crack.phase));
      ctx.beginPath();
      crack.pts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
      ctx.strokeStyle = `rgba(249, 115, 22, ${glow * 0.65})`;
      ctx.lineWidth = crack.width * 3.8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.strokeStyle = `rgba(254, 249, 195, ${glow * 0.95})`;
      ctx.lineWidth = crack.width * 1.15;
      ctx.stroke();
    }
    ctx.restore();
  }

  // 6) VOLUMETRISCHE ROTIERENDE RAUCH- & NEBELWOLKEN (ECHTE SPRITE-TEXTUREN!)
  for (const s of world.smoke) {
    s.phase += 0.014 * dt;
    s.rot += s.rotSpeed * dt;
    s.x += (s.vx + Math.sin(s.phase) * 0.35) * dt;
    s.y += s.vy * dt;
    if (s.y + s.size * 0.5 < -20) {
      s.y = h + s.size * 0.45;
      s.x = Math.random() * w;
    }
    const sprite = sprites[s.spriteKey];
    if (!sprite) continue;

    // Rauch dehnt sich beim Aufsteigen aus und verblasst weich oben
    const heightRatio = Math.max(0, Math.min(1, s.y / h));
    const scaleGrow = 1.25 - heightRatio * 0.35;
    const edgeFade = Math.min(1, heightRatio * 2.2) * Math.min(1, (1.15 - heightRatio) * 3.0);

    ctx.save();
    if (s.additive) ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = s.alpha * Math.max(0.08, edgeFade);
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rot);
    const drawSize = s.size * scaleGrow;
    ctx.drawImage(sprite, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
    ctx.restore();
  }

  // 7) SCHWARZ (SUMPF): Große 3D-Sumpfblasen + Gas-Puffs beim Platzen + Seelen-Irrlichter
  if (has('B')) {
    for (const b of world.bubbles) {
      b.phase += b.wobbleSpeed * dt;
      b.y += b.vy * dt;
      b.x += Math.sin(b.phase) * 0.48 * dt;

      if (b.y <= b.popY) {
        world.pops.push({ x: b.x, y: b.y, r: b.r * 0.9, alpha: 0.95, color: b.hue, speed: 0.65 });
        world.pops.push({ x: b.x, y: b.y, r: b.r * 0.45, alpha: 0.72, color: '#ffffff', speed: 0.38 });
        // Kleiner giftiger Gas-Puff beim Platzen!
        world.gasPuffs.push({
          x: b.x, y: b.y, size: b.r * 3.2, life: 0.9,
          spriteKey: b.hue === '#2dd4bf' ? 'swampTeal' : 'swampPurple'
        });
        const dropCount = 5 + Math.floor(Math.random() * 4);
        for (let d = 0; d < dropCount; d++) {
          const a = (Math.PI * 2 * d) / dropCount + Math.random() * 0.4;
          const sp = 0.9 + Math.random() * 1.8;
          world.splashes.push({
            x: b.x, y: b.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.85,
            r: 1.1 + Math.random() * 1.6, life: 1, color: b.hue
          });
        }
        b.y = h + 16 + Math.random() * 36;
        b.x = Math.random() * w;
        b.popY = h * (0.14 + Math.random() * 0.52);
        continue;
      }

      const squish = 1 + Math.sin(b.phase * 2.2) * 0.11;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(squish, 1 / squish);

      const bg = ctx.createRadialGradient(-b.r * 0.25, -b.r * 0.25, b.r * 0.08, 0, 0, b.r);
      bg.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
      bg.addColorStop(0.50, 'rgba(18, 10, 32, 0.36)');
      bg.addColorStop(0.84, b.hue === '#2dd4bf' ? 'rgba(45, 212, 191, 0.68)' : 'rgba(192, 132, 252, 0.70)');
      bg.addColorStop(1, 'rgba(255, 255, 255, 0.30)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.lineWidth = Math.max(1.1, b.r * 0.17);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, b.r * 0.68, Math.PI * 1.12, Math.PI * 1.48);
      ctx.stroke();

      ctx.fillStyle = b.hue;
      ctx.globalAlpha = 0.62;
      ctx.beginPath();
      ctx.arc(b.r * 0.36, b.r * 0.36, Math.max(0.8, b.r * 0.18), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (let i = world.gasPuffs.length - 1; i >= 0; i--) {
      const gp = world.gasPuffs[i];
      gp.y -= 0.45 * dt;
      gp.size += 1.4 * dt;
      gp.life -= 0.032 * dt;
      if (gp.life <= 0) { world.gasPuffs.splice(i, 1); continue; }
      const sp = sprites[gp.spriteKey];
      if (!sp) continue;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = gp.life * 0.65;
      ctx.drawImage(sp, gp.x - gp.size * 0.5, gp.y - gp.size * 0.5, gp.size, gp.size);
      ctx.restore();
    }

    for (let i = world.pops.length - 1; i >= 0; i--) {
      const pop = world.pops[i];
      pop.r += pop.speed * dt;
      pop.alpha -= 0.042 * dt;
      if (pop.alpha <= 0) { world.pops.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = pop.alpha;
      ctx.strokeStyle = pop.color;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(pop.x, pop.y, pop.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (let i = world.splashes.length - 1; i >= 0; i--) {
      const sp = world.splashes[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 0.09 * dt;
      sp.life -= 0.042 * dt;
      if (sp.life <= 0) { world.splashes.splice(i, 1); continue; }
      ctx.globalAlpha = sp.life * 0.9;
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r * sp.life, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const wp of world.wisps) {
      wp.phase += 0.038 * dt;
      wp.y += wp.vy * dt;
      wp.x += Math.sin(wp.phase) * 0.85 * dt;
      if (wp.y < -16) { wp.y = h + 16; wp.x = Math.random() * w; wp.trail = []; }
      wp.trail.push([wp.x, wp.y]);
      if (wp.trail.length > 7) wp.trail.shift();

      const sp = sprites[wp.spriteKey];
      if (sp) {
        const rad = wp.size * 7.5;
        ctx.globalAlpha = 0.52 + 0.42 * Math.sin(wp.phase * 1.5);
        ctx.drawImage(sp, wp.x - rad * 0.5, wp.y - rad * 0.5, rad, rad);
      }
      if (wp.trail.length > 2) {
        ctx.beginPath();
        wp.trail.forEach(([tx, ty], idx) => idx === 0 ? ctx.moveTo(tx, ty) : ctx.lineTo(tx, ty));
        ctx.strokeStyle = wp.spriteKey === 'glowTeal' ? 'rgba(45, 212, 191, 0.35)' : 'rgba(192, 132, 252, 0.38)';
        ctx.lineWidth = wp.size * 0.6;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 8) ROT (GEBIRGE): Wilder Funkensturm mit Kometen-Schweifen + Bloom-Sprite + Asche
  if (has('R')) {
    const windGust = Math.sin(world.t * 1.3) * 0.75;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const e of world.embers) {
      e.phase += e.curl * dt;
      const swayX = Math.sin(e.phase) * 1.5 + windGust;
      const vxStep = (e.vx + swayX) * dt;
      const vyStep = e.vy * dt;
      e.x += vxStep;
      e.y += vyStep;
      if (e.y < -18) { e.y = h + 10; e.x = Math.random() * w; }
      if (e.x < -18) e.x = w + 10;
      if (e.x > w + 18) e.x = -10;

      const flicker = 0.55 + 0.45 * Math.sin(e.phase * 3.1);
      const tailX = e.x - vxStep * 5.2;
      const tailY = e.y - vyStep * 5.2;

      const grad = ctx.createLinearGradient(e.x, e.y, tailX, tailY);
      grad.addColorStop(0, e.hot ? `rgba(255, 255, 235, ${flicker})` : `rgba(253, 186, 116, ${flicker})`);
      grad.addColorStop(0.4, `rgba(249, 115, 22, ${flicker * 0.78})`);
      grad.addColorStop(1, 'rgba(185, 28, 28, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = e.size * 1.25;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();

      if (sprites.glowFire) {
        const gs = e.size * (e.hot ? 7.5 : 5.5);
        ctx.globalAlpha = flicker * 0.85;
        ctx.drawImage(sprites.glowFire, e.x - gs * 0.5, e.y - gs * 0.5, gs, gs);
      }
    }
    ctx.restore();

    for (const a of world.ashes) {
      a.phase += 0.025 * dt;
      a.rot += 0.035 * dt;
      a.x += (a.vx + Math.sin(a.phase) * 0.55 + windGust * 0.4) * dt;
      a.y += a.vy * dt;
      if (a.y < -8) { a.y = h + 8; a.x = Math.random() * w; }
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(a.rot);
      ctx.globalAlpha = 0.48;
      ctx.fillStyle = '#290f04';
      ctx.fillRect(-a.size * 0.5, -a.size * 0.25, a.size, a.size * 0.5);
      ctx.restore();
    }
  }

  // 9) WEISS (EBENE): Funkelnde 4-Zack-Lens-Flares, Gold-Bokeh & Engelsfedern
  if (has('W')) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const g of world.goldDust) {
      g.phase += 0.032 * dt;
      g.y += g.vy * dt;
      g.x += Math.sin(g.phase) * 0.34 * dt;
      if (g.y < -16) { g.y = h + 14; g.x = Math.random() * w; }
      const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(g.phase));

      if (g.bokeh && sprites.glowGold) {
        const gs = g.size * 3.8;
        ctx.globalAlpha = twinkle * 0.48;
        ctx.drawImage(sprites.glowGold, g.x - gs * 0.5, g.y - gs * 0.5, gs, gs);
      } else if (g.star) {
        const arm = g.size * 4.4 * twinkle;
        ctx.strokeStyle = `rgba(255, 251, 235, ${twinkle * 0.92})`;
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.moveTo(g.x - arm, g.y); ctx.lineTo(g.x + arm, g.y);
        ctx.moveTo(g.x, g.y - arm); ctx.lineTo(g.x, g.y + arm);
        ctx.stroke();
        if (sprites.glowGold) {
          const gs = g.size * 5.2;
          ctx.globalAlpha = twinkle * 0.85;
          ctx.drawImage(sprites.glowGold, g.x - gs * 0.5, g.y - gs * 0.5, gs, gs);
        }
      } else {
        ctx.globalAlpha = twinkle * 0.9;
        ctx.fillStyle = g.color;
        ctx.beginPath();
        ctx.arc(g.x, g.y, g.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Schwebende leuchtende Engelsfedern
    for (const ft of world.feathers) {
      ft.phase += 0.024 * dt;
      ft.y += ft.vy * dt;
      ft.x += Math.sin(ft.phase) * 0.85 * dt;
      if (ft.y > h + 18) { ft.y = -16; ft.x = Math.random() * w; }
      ctx.save();
      ctx.translate(ft.x, ft.y);
      ctx.rotate(Math.sin(ft.phase) * 0.55 + ft.rot * 0.1);
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.moveTo(-ft.size, 0);
      ctx.quadraticCurveTo(0, -ft.size * 0.38, ft.size, 0);
      ctx.quadraticCurveTo(0, ft.size * 0.25, -ft.size, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // 10) BLAU (INSEL): Glänzende Luftblasen & leuchtende Äther-Orbs
  if (has('U')) {
    for (const o of world.orbs) {
      o.phase += 0.032 * dt;
      o.x += (o.vx + Math.sin(o.phase) * 0.3) * dt;
      o.y += o.vy * dt;
      if (o.y < -12) { o.y = h + 12; o.x = Math.random() * w; }
      if (o.x > w + 12) o.x = -12;
      if (o.x < -12) o.x = w + 12;

      if (o.isBubble) {
        ctx.save();
        ctx.globalAlpha = 0.68;
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.size, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(o.x - o.size * 0.3, o.y - o.size * 0.3, Math.max(0.7, o.size * 0.28), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (sprites.glowCyan) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const glow = 0.45 + 0.50 * (0.5 + 0.5 * Math.sin(o.phase * 1.5));
        const gs = o.size * 6.5;
        ctx.globalAlpha = glow;
        ctx.drawImage(sprites.glowCyan, o.x - gs * 0.5, o.y - gs * 0.5, gs, gs);
        ctx.restore();
      }
    }
  }

  // 11) GRÜN (WALD): Glühwürmchen-Schwarm mit Leuchtspur & 3D-taumelnde Blätter
  if (has('G')) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const f of world.fireflies) {
      f.phase += f.pulseSpeed * dt;
      f.angle += Math.sin(f.phase * 0.9) * 0.065 * dt;
      f.x += Math.cos(f.angle) * f.speed * dt;
      f.y += (Math.sin(f.angle) * f.speed - 0.1) * dt;
      if (f.y < -12) { f.y = h + 12; f.trail = []; }
      if (f.y > h + 12) { f.y = -12; f.trail = []; }
      if (f.x < -12) { f.x = w + 12; f.trail = []; }
      if (f.x > w + 12) { f.x = -12; f.trail = []; }
      f.trail.push([f.x, f.y]);
      if (f.trail.length > 6) f.trail.shift();

      const glow = 0.22 + 0.78 * Math.pow(0.5 + 0.5 * Math.sin(f.phase * 1.9), 1.5);
      if (f.trail.length > 2) {
        ctx.beginPath();
        f.trail.forEach(([tx, ty], idx) => idx === 0 ? ctx.moveTo(tx, ty) : ctx.lineTo(tx, ty));
        ctx.strokeStyle = `rgba(190, 242, 100, ${glow * 0.35})`;
        ctx.lineWidth = 1.4;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
      if (sprites.glowGreen) {
        const gs = f.size * (6.5 + glow * 4.5);
        ctx.globalAlpha = glow;
        ctx.drawImage(sprites.glowGreen, f.x - gs * 0.5, f.y - gs * 0.5, gs, gs);
      }
    }
    ctx.restore();

    const breeze = Math.sin(world.t * 0.9) * 0.65;
    for (const lf of world.leaves) {
      lf.phase += 0.026 * dt;
      lf.rot += lf.rotSpeed * dt;
      lf.tumble += lf.tumbleSpeed * dt;
      lf.y += lf.vy * dt;
      lf.x += (Math.sin(lf.phase) * 0.9 + breeze) * dt;
      if (lf.y > h + 18) { lf.y = -16; lf.x = Math.random() * w; }
      if (lf.x > w + 18) lf.x = -16;
      if (lf.x < -18) lf.x = w + 16;

      const scaleY = 0.25 + 0.75 * Math.abs(Math.cos(lf.tumble));
      ctx.save();
      ctx.translate(lf.x, lf.y);
      ctx.rotate(lf.rot);
      ctx.scale(1, scaleY);
      ctx.globalAlpha = 0.78;
      ctx.fillStyle = lf.color;
      ctx.beginPath();
      ctx.moveTo(-lf.size, 0);
      ctx.quadraticCurveTo(0, -lf.size * 0.72, lf.size, 0);
      ctx.quadraticCurveTo(0, lf.size * 0.72, -lf.size, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(236, 253, 245, 0.65)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-lf.size * 0.85, 0);
      ctx.lineTo(lf.size * 0.85, 0);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 12) FARBLOS (ÖDNIS): Kristallsplitter
  for (const d of world.dust) {
    d.phase += 0.026 * dt;
    d.rot += d.rotSpeed * dt;
    d.y += d.vy * dt;
    if (d.y < -10) { d.y = h + 10; d.x = Math.random() * w; }
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.rot);
    ctx.globalAlpha = 0.38 + 0.50 * Math.abs(Math.sin(d.phase));
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(0, -d.size);
    ctx.lineTo(d.size * 0.55, 0);
    ctx.lineTo(0, d.size);
    ctx.lineTo(-d.size * 0.55, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 13) INTERAKTIVE LEBENS-TAP-IMPULSE IM SPIELER-CANVAS
  if (world.impulses && world.impulses.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = world.impulses.length - 1; i >= 0; i--) {
      const imp = world.impulses[i];
      imp.x += imp.vx * dt;
      imp.y += imp.vy * dt;
      imp.vx *= 0.95;
      imp.vy *= 0.95;
      imp.life -= imp.decay * dt;
      if (imp.life <= 0) { world.impulses.splice(i, 1); continue; }
      const g = ctx.createRadialGradient(imp.x, imp.y, 0, imp.x, imp.y, imp.size * 3.5);
      g.addColorStop(0, imp.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = Math.max(0, imp.life);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(imp.x, imp.y, imp.size * 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 14) WÜRFEL-BURST-PARTIKEL (Nat 20 / Nat 1)
  if (includeBurst && diceBurstParticles.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = diceBurstParticles.length - 1; i >= 0; i--) {
      const b = diceBurstParticles[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 0.055 * dt;
      b.life -= b.decay * dt;
      if (b.life <= 0) {
        diceBurstParticles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = Math.max(0, b.life);
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.size * b.life, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.globalAlpha = 1;
}

function triggerPlayerLifeImpulse(idx, delta) {
  if (typeof ManaFX !== 'undefined') {
    ManaFX.pulse(`player-${idx}`, delta);
  }
  const world = canvasWorlds.get(`player-${idx}`);
  if (!world) return;
  const originX = delta > 0 ? world.width * 0.78 : world.width * 0.22;
  const originY = world.height * 0.5;
  const color = delta > 0 ? '#6ee7b7' : '#f87171';
  const count = Math.abs(delta) >= 5 ? 14 : 8;
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 0.8 + Math.random() * 2.0;
    world.impulses.push({
      x: originX + (Math.random() - 0.5) * 28,
      y: originY + (Math.random() - 0.5) * 44,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      size: 2.0 + Math.random() * 2.6,
      life: 0.9,
      decay: 0.025 + Math.random() * 0.015,
      color
    });
  }
}

function triggerDiceBurst(color = '#f0cf85', count = 36) {
  const canvas = document.getElementById('tabletop-fx-canvas');
  if (!canvas) return;
  if (typeof ManaFX !== 'undefined') {
    ManaFX.pulse('bg-dice', color === '#ef4444' ? -1 : 1);
  }
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cx = (canvas.width / dpr) / 2;
  const cy = (canvas.height / dpr) * 0.44;
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3;
    const speed = 1.4 + Math.random() * 3.4;
    diceBurstParticles.push({
      x: cx,
      y: cy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.6,
      size: 2.2 + Math.random() * 3.0,
      life: 1,
      decay: 0.015 + Math.random() * 0.012,
      color
    });
  }
}

function syncAndDrawCanvas(canvas, key, colors, dt, includeBurst = false, timeSec = 0, hasArt = false) {
  if (!canvas) return;

  // Primär: Realistische GPU WebGL GLSL Dark-Fantasy Shader (Domain-Warped Rauch, Magma, Kaustiken, Licht)
  if (typeof ManaFX !== 'undefined') {
    if (!tabletopState.fxEnabled) {
      ManaFX.clear(canvas, key);
      return;
    }
    const ok = ManaFX.render(canvas, key, colors, timeSec, dt, hasArt);
    if (ok) return;
  }

  // Fallback (falls ein Gerät kein WebGL hat): ruhige 2D-Sprite-Variante
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const rect = canvas.parentElement?.getBoundingClientRect();
  const w = Math.max(160, Math.round(rect?.width || 320));
  const h = Math.max(160, Math.round(rect?.height || 240));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const targetW = Math.round(w * dpr);
  const targetH = Math.round(h * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
    canvasWorlds.delete(key);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  if (!tabletopState.fxEnabled && !includeBurst) {
    ctx.clearRect(0, 0, w, h);
    return;
  }

  const colorsKey = (colors || []).filter(c => MANA_LAND_META[c]).join('');
  let world = canvasWorlds.get(key);
  if (!world || world.colorsKey !== colorsKey || world.width !== w || world.height !== h) {
    world = createManaWorld(colors, w, h);
    canvasWorlds.set(key, world);
  }

  if (!tabletopState.fxEnabled && includeBurst) {
    ctx.clearRect(0, 0, w, h);
    if (diceBurstParticles.length > 0) {
      const emptyWorld = {
        ...world, colors: [], smoke: [], bubbles: [], pops: [], splashes: [], gasPuffs: [], wisps: [],
        flames: [], cracks: [], embers: [], ashes: [], rays: [], goldDust: [], feathers: [],
        caustics: [], bolts: [], orbs: [], runes: [], canopyRays: [], fireflies: [], leaves: [], dust: [], impulses: []
      };
      drawManaWorld(ctx, emptyWorld, dt * 0.45, true);
    }
    return;
  }

  drawManaWorld(ctx, world, dt * 0.42, includeBurst);
}

function startTabletopFxLoop() {
  stopTabletopFxLoop();
  fxLastTime = 0;

  const tick = (ts) => {
    if (!tabletopState.open) return;
    const dt = fxLastTime ? Math.min(2, (ts - fxLastTime) / 16.67) : 1;
    fxLastTime = ts;
    const timeSec = (ts || Date.now()) * 0.001;

    // Hintergrund-Canvas (im Würfel-Modus: volle GPU-Shader des gewählten Würfel-Themes)
    const bgCanvas = document.getElementById('tabletop-fx-canvas');
    if (bgCanvas) {
      if (tabletopState.mode === 'dice') {
        const hasDiceArt = tabletopState.diceStageTheme === 'commander' && Boolean(tabletopState.players[0].commanderImage);
        syncAndDrawCanvas(bgCanvas, 'bg-dice', getDiceStageColors(), dt, true, timeSec, hasDiceArt);
      } else {
        if (typeof ManaFX !== 'undefined') ManaFX.clear(bgCanvas, 'bg-dice');
        const ctx = bgCanvas.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);
      }
    }

    // Im Lebenspunkte-Modus: Jeder Spieler bekommt SEINEN EIGENEN realistischen GPU-Mana-Shader!
    if (tabletopState.mode === 'life') {
      for (let i = 0; i < tabletopState.playerCount; i++) {
        const pCanvas = document.getElementById(`tt-player-canvas-${i}`);
        if (pCanvas) {
          const p = tabletopState.players[i];
          syncAndDrawCanvas(pCanvas, `player-${i}`, p.colors, dt, false, timeSec, Boolean(p.commanderImage));
        }
      }
    }

    fxRafId = requestAnimationFrame(tick);
  };

  fxRafId = requestAnimationFrame(tick);
}

function stopTabletopFxLoop() {
  if (fxRafId !== null) {
    cancelAnimationFrame(fxRafId);
    fxRafId = null;
  }
}

// ==========================================
// WAKE LOCK & SPIELTISCH ÖFFNEN / STEUERN
// ==========================================
async function toggleTabletopWakeLock() {
  if (!('wakeLock' in navigator)) {
    showToast('Wake-Lock wird von diesem Browser nicht unterstützt');
    return;
  }
  if (tabletopState.wakeLockEnabled) {
    try { await wakeLockSentinel?.release(); } catch (e) {}
    wakeLockSentinel = null;
    tabletopState.wakeLockEnabled = false;
    renderTabletop();
    showToast('Bildschirm-Wachhalten aus');
  } else {
    try {
      wakeLockSentinel = await navigator.wakeLock.request('screen');
      tabletopState.wakeLockEnabled = true;
      renderTabletop();
      showToast('Bildschirm bleibt beim Spielen wach');
    } catch (e) {
      showToast('Wake-Lock konnte nicht aktiviert werden');
    }
  }
}

function syncPlayer1WithActiveDeck() {
  const deck = typeof getActiveDeck === 'function' ? getActiveDeck() : null;
  const cmd = deck?.commanderId && typeof getCardById === 'function' ? getCardById(deck.commanderId) : null;
  if (cmd && !tabletopState.player1SyncedFromDeck) {
    tabletopState.players[0].commanderId = cmd.id;
    tabletopState.players[0].commanderName = cmd.name;
    tabletopState.players[0].commanderImage = toScryfallArtCrop(cmd.image || '');
    tabletopState.players[0].colors = Array.isArray(cmd.color_identity) ? [...cmd.color_identity] : [];
    tabletopState.players[0].name = cmd.name.split(',')[0];
    tabletopState.player1SyncedFromDeck = true;
  }
}

function openTabletop(initialMode = 'life') {
  const modal = document.getElementById('tabletop-overlay');
  if (!modal) return;
  syncPlayer1WithActiveDeck();
  tabletopState.open = true;
  tabletopState.mode = initialMode === 'dice' ? 'dice' : 'life';
  modal.classList.remove('hidden');
  modal.classList.add('flex');
  renderTabletop();
  startTabletopFxLoop();
}

function toggleTabletopFullscreen() {
  tabletopState.fullscreen = !tabletopState.fullscreen;
  tabletopState.fullscreenMenuOpen = false;
  if (tabletopState.fullscreen) {
    tabletopState.mode = 'life';
    try {
      if (document.documentElement?.requestFullscreen && !document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } catch (_) {}
  } else {
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    } catch (_) {}
  }
  renderTabletop();
}

function exitTabletopFullscreen() {
  tabletopState.fullscreen = false;
  tabletopState.fullscreenMenuOpen = false;
  try {
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  } catch (_) {}
  renderTabletop();
}

if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && tabletopState.fullscreen && tabletopState.open) {
      tabletopState.fullscreen = false;
      tabletopState.fullscreenMenuOpen = false;
      renderTabletop();
    }
  });
  // Akku- & GPU-Schoner: WebGL- & 3D-Loops pausieren, wenn Tab/App im Hintergrund liegt
  document.addEventListener('visibilitychange', () => {
    if (!tabletopState.open) return;
    if (document.hidden) {
      stopTabletopFxLoop();
      if (typeof Dice3D !== 'undefined') Dice3D.detach();
    } else {
      startTabletopFxLoop();
      if (tabletopState.mode === 'dice') {
        const diceCanvas = document.getElementById('df-dice3d-canvas');
        if (diceCanvas && typeof Dice3D !== 'undefined') {
          Dice3D.attach(diceCanvas, () => rollTabletopDice());
        }
      }
    }
  });
}

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && tabletopState.open && tabletopState.fullscreen) {
      exitTabletopFullscreen();
    }
  });
}

function toggleFullscreenHub() {
  tabletopState.fullscreenMenuOpen = !tabletopState.fullscreenMenuOpen;
  renderTabletop();
}

function closeTabletop() {
  const modal = document.getElementById('tabletop-overlay');
  closeTabletopPlayerModal();
  tabletopState.open = false;
  tabletopState.fullscreen = false;
  tabletopState.fullscreenMenuOpen = false;
  if (typeof Dice3D !== 'undefined') Dice3D.detach();
  if (typeof ManaFX !== 'undefined') ManaFX.dropAll();
  tabletopState.diceRolling = false;
  stopTabletopFxLoop();
  try {
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  } catch (_) {}
  if (wakeLockSentinel) {
    wakeLockSentinel.release().catch(() => {});
    wakeLockSentinel = null;
    tabletopState.wakeLockEnabled = false;
  }
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

function setTabletopMode(mode) {
  if (typeof Dice3D !== 'undefined') Dice3D.detach();
  tabletopState.diceRolling = false;
  tabletopState.fullscreenMenuOpen = false;
  tabletopState.mode = mode === 'dice' ? 'dice' : 'life';
  if (tabletopState.mode === 'dice') tabletopState.fullscreen = false;
  renderTabletop();
}

function toggleTabletopFx() {
  tabletopState.fxEnabled = !tabletopState.fxEnabled;
  renderTabletop();
}

function setTabletopPlayerCount(count) {
  tabletopState.playerCount = [1, 2, 4].includes(count) ? count : 2;
  tabletopState.expandedPlayerExtras = null;
  tabletopState.fullscreenMenuOpen = false;
  renderTabletop();
}

function toggleTabletopFlip() {
  tabletopState.flipTop = !tabletopState.flipTop;
  renderTabletop();
}

function adjustPlayerLife(idx, delta) {
  const p = tabletopState.players[idx];
  if (!p) return;
  p.life += delta;
  p.delta += delta;

  // Subtiles Audio-Feedback, Haptik & Canvas-Impuls ohne DOM-Neuaufbau (0 Flackern!)
  playLifeTick(delta);
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try { navigator.vibrate(8); } catch (_) {}
  }
  triggerPlayerLifeImpulse(idx, delta);

  const valEl = document.getElementById(`tt-life-val-${idx}`);
  const deltaEl = document.getElementById(`tt-life-delta-${idx}`);
  const cardEl = document.getElementById(`tt-player-card-${idx}`);
  const flashEl = document.getElementById(`tt-life-flash-${idx}`);

  if (valEl) {
    valEl.textContent = String(p.life);
    const dangerLife = p.life <= 10;
    valEl.classList.toggle('text-red-400', dangerLife);
    valEl.classList.toggle('text-white', !dangerLife);
    valEl.classList.remove('is-pop');
    void valEl.offsetWidth;
    valEl.classList.add('is-pop');
    setTimeout(() => valEl.classList.remove('is-pop'), 150);
  }
  if (cardEl && !tabletopState.fullscreen) {
    cardEl.classList.toggle('border-red-500/55', p.life <= 10);
    cardEl.classList.toggle('border-white/15', p.life > 10);
  }
  if (deltaEl) {
    deltaEl.textContent = p.delta > 0 ? `+${p.delta}` : p.delta < 0 ? `${p.delta}` : '';
    deltaEl.className = `h-5 text-sm font-bold tabular-nums transition-opacity ${
      p.delta > 0 ? 'text-emerald-300 opacity-100' : p.delta < 0 ? 'text-red-300 opacity-100' : 'opacity-0'
    }`;
  }
  if (flashEl) {
    flashEl.classList.remove('flash-minus', 'flash-plus');
    void flashEl.offsetWidth;
    flashEl.classList.add(delta < 0 ? 'flash-minus' : 'flash-plus');
    clearTimeout(playerFlashTimers[idx]);
    playerFlashTimers[idx] = setTimeout(() => {
      flashEl.classList.remove('flash-minus', 'flash-plus');
    }, 220);
  }

  clearTimeout(playerDeltaTimers[idx]);
  playerDeltaTimers[idx] = setTimeout(() => {
    const settled = p.delta;
    p.delta = 0;
    if (settled !== 0) {
      if (!Array.isArray(p.lifeHistory)) p.lifeHistory = [];
      p.lifeHistory.push(settled);
      if (p.lifeHistory.length > 5) p.lifeHistory = p.lifeHistory.slice(-5);
      const hEl = document.getElementById(`tt-life-history-${idx}`);
      if (hEl) {
        hEl.innerHTML = renderPlayerLifeHistoryHtml(p.lifeHistory);
        hEl.classList.remove('opacity-0');
        hEl.classList.add('opacity-100');
      }
    }
    const dEl = document.getElementById(`tt-life-delta-${idx}`);
    if (dEl) {
      dEl.textContent = '';
      dEl.className = 'h-5 text-sm font-bold tabular-nums opacity-0';
    }
  }, 1500);
}

function renderPlayerLifeHistoryHtml(history) {
  if (!Array.isArray(history) || history.length === 0) return '';
  return history.map((v, i) => {
    const isLatest = i === history.length - 1;
    const tone = v > 0
      ? (isLatest ? 'text-emerald-300' : 'text-emerald-300/65')
      : (isLatest ? 'text-red-300' : 'text-red-300/65');
    return `<span class="${tone}">${v > 0 ? `+${v}` : v}</span>`;
  }).join('<span class="text-white/25 mx-1">·</span>');
}

function adjustPlayerCounter(idx, field, delta) {
  const p = tabletopState.players[idx];
  if (!p) return;
  p[field] = Math.max(0, (p[field] || 0) + delta);
  renderTabletop();
}

function adjustPlayerCmdDmgFrom(targetIdx, sourceIdx, delta) {
  const p = tabletopState.players[targetIdx];
  if (!p) return;
  if (!Array.isArray(p.cmdFrom) || p.cmdFrom.length < 4) p.cmdFrom = [0, 0, 0, 0];
  p.cmdFrom[sourceIdx] = Math.max(0, (p.cmdFrom[sourceIdx] || 0) + delta);
  p.cmdDmg = Math.max(...p.cmdFrom);
  renderTabletop();
}

function togglePlayerMonarch(idx) {
  tabletopState.monarchIdx = tabletopState.monarchIdx === idx ? null : idx;
  renderTabletop();
}

function cycleTabletopDayNight() {
  if (tabletopState.dayNight === null) tabletopState.dayNight = 'day';
  else if (tabletopState.dayNight === 'day') tabletopState.dayNight = 'night';
  else tabletopState.dayNight = null;
  renderTabletop();
}

function togglePlayerExtras(idx) {
  tabletopState.expandedPlayerExtras = tabletopState.expandedPlayerExtras === idx ? null : idx;
  renderTabletop();
}

function resetTabletopGame() {
  const startLp = tabletopState.startingLife || 40;
  tabletopState.players.forEach((p, i) => {
    p.life = startLp;
    p.cmdDmg = 0;
    p.cmdFrom = [0, 0, 0, 0];
    p.poison = 0;
    p.tax = 0;
    p.delta = 0;
    p.lifeHistory = [];
    clearTimeout(playerDeltaTimers[i]);
  });
  tabletopState.monarchIdx = null;
  tabletopState.dayNight = null;
  tabletopState.expandedPlayerExtras = null;
  tabletopState.highRollResults = null;
  renderTabletop();
  showToast(`Alle Spieler auf ${startLp} Leben zurückgesetzt`);
}

// ==========================================
// SPIELER-SETUP-SHEET (FARBEN & OPTIONALER COMMANDER PRO SPIELER + SCRYFALL-SUCHE)
// ==========================================
let tabletopCmdSearchQuery = '';
let tabletopCmdRemoteResults = [];
let tabletopCmdSearching = false;
let tabletopCmdSearchTimer = null;

function openTabletopPlayerModal(idx) {
  const modal = document.getElementById('tabletop-player-modal');
  if (!modal || !tabletopState.players[idx]) return;
  tabletopState.editingPlayerIdx = idx;
  tabletopCmdSearchQuery = '';
  tabletopCmdRemoteResults = [];
  tabletopCmdSearching = false;
  renderTabletopPlayerModal();
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeTabletopPlayerModal() {
  tabletopState.editingPlayerIdx = null;
  clearTimeout(tabletopCmdSearchTimer);
  const modal = document.getElementById('tabletop-player-modal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

function toggleTabletopPlayerColor(color) {
  const idx = tabletopState.editingPlayerIdx;
  const p = tabletopState.players[idx];
  if (!p || !MANA_LAND_META[color]) return;
  if (p.colors.includes(color)) {
    p.colors = p.colors.filter(c => c !== color);
  } else {
    const order = ['W', 'U', 'B', 'R', 'G'];
    p.colors = order.filter(c => c === color || p.colors.includes(c));
  }
  canvasWorlds.delete(`player-${idx}`);
  if (idx === 0) canvasWorlds.delete('bg-dice');
  renderTabletopPlayerModal();
  renderTabletop();
}

function setTabletopPlayerName(val) {
  const idx = tabletopState.editingPlayerIdx;
  const p = tabletopState.players[idx];
  if (!p) return;
  p.name = String(val || '').trim() || `Spieler ${idx + 1}`;
  renderTabletop();
}

function applyCommanderToEditingPlayer(cmd) {
  const idx = tabletopState.editingPlayerIdx;
  const p = tabletopState.players[idx];
  if (!p) return;

  if (!cmd) {
    p.commanderId = null;
    p.commanderName = '';
    p.commanderImage = '';
    renderTabletopPlayerModal();
    renderTabletop();
    return;
  }

  p.commanderId = cmd.id;
  p.commanderName = cmd.name;
  p.commanderImage = toScryfallArtCrop(cmd.art_crop || cmd.image || '');
  p.name = cmd.name.split(',')[0];
  p.colors = Array.isArray(cmd.color_identity) ? [...cmd.color_identity] : [];
  canvasWorlds.delete(`player-${idx}`);
  if (idx === 0) canvasWorlds.delete('bg-dice');
  renderTabletopPlayerModal();
  renderTabletop();
}

function selectTabletopPlayerCommander(cardId) {
  if (!cardId) {
    applyCommanderToEditingPlayer(null);
    return;
  }
  const card = typeof getCardById === 'function' ? getCardById(cardId) : null;
  if (card) applyCommanderToEditingPlayer(card);
}

function selectTabletopRemoteCommander(remoteIdx) {
  const cmd = tabletopCmdRemoteResults[remoteIdx];
  if (cmd) applyCommanderToEditingPlayer(cmd);
}

function handleTabletopCommanderSearch(val) {
  tabletopCmdSearchQuery = String(val || '');
  clearTimeout(tabletopCmdSearchTimer);
  const q = tabletopCmdSearchQuery.trim();
  if (q.length < 2) {
    tabletopCmdRemoteResults = [];
    tabletopCmdSearching = false;
    renderTabletopCommanderListOnly();
    return;
  }
  tabletopCmdSearching = true;
  renderTabletopCommanderListOnly();
  tabletopCmdSearchTimer = setTimeout(() => searchScryfallCommanders(q), 280);
}

async function searchScryfallCommanders(query) {
  const q = String(query || '').trim();
  if (!q) return;
  tabletopCmdSearching = true;
  renderTabletopCommanderListOnly();
  try {
    const url = `https://api.scryfall.com/cards/search?q=${encodeURIComponent(`is:commander ${q}`)}&order=edhrec`;
    const resp = await fetch(url);
    if (!resp.ok) {
      tabletopCmdRemoteResults = [];
    } else {
      const data = await resp.json();
      tabletopCmdRemoteResults = (data.data || []).slice(0, 14).map(sc => ({
        id: sc.id,
        name: sc.name,
        color_identity: sc.color_identity || [],
        art_crop: sc.image_uris?.art_crop || sc.card_faces?.[0]?.image_uris?.art_crop || sc.image_uris?.normal || ''
      }));
    }
  } catch (_) {
    tabletopCmdRemoteResults = [];
  } finally {
    tabletopCmdSearching = false;
    if (tabletopState.editingPlayerIdx !== null) renderTabletopCommanderListOnly();
  }
}

function quickSearchTabletopCommander(name) {
  tabletopCmdSearchQuery = name;
  const inputEl = document.getElementById('tt-cmd-search-input');
  if (inputEl) inputEl.value = name;
  searchScryfallCommanders(name);
}

function renderTabletopCommanderListOnly() {
  const listWrap = document.getElementById('tt-cmd-results-list');
  const idx = tabletopState.editingPlayerIdx;
  const p = tabletopState.players[idx];
  if (!listWrap || !p) return;

  const q = tabletopCmdSearchQuery.trim().toLowerCase();
  const localCmds = (typeof state !== 'undefined' && Array.isArray(state.collection))
    ? state.collection
        .filter(c => typeof isLegalCommander === 'function' && isLegalCommander(c))
        .filter(c => !q || c.name.toLowerCase().includes(q))
        .sort((a, b) => a.name.localeCompare(b.name))
    : [];

  const localNames = new Set(localCmds.map(c => c.name.toLowerCase()));
  const remoteOnly = tabletopCmdRemoteResults.filter(r => !localNames.has(r.name.toLowerCase()));

  const localHtml = localCmds.length > 0 ? `
    <p class="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 pt-1">Aus deiner Sammlung (${localCmds.length})</p>
    ${localCmds.slice(0, 24).map(cmd => {
      const selected = p.commanderId === cmd.id;
      const thumb = toScryfallArtCrop(cmd.image);
      return `
        <button onclick="selectTabletopPlayerCommander('${escapeAttr(cmd.id)}')" class="w-full text-left rounded-xl px-2.5 py-2 border flex items-center gap-2.5 active:scale-[0.99] transition ${
          selected ? 'bg-gold-400/15 border-gold-400/50 text-white' : 'bg-obsidian-950 border-white/[0.08] text-zinc-200 hover:border-white/20'
        }">
          <img src="${escapeAttr(thumb)}" alt="" loading="lazy" onerror="this.src='${escapeAttr(cmd.image)}'" class="w-12 h-9 rounded-lg object-cover shrink-0 bg-obsidian-900 border border-white/10" />
          <div class="min-w-0 flex-1">
            <p class="text-xs font-semibold truncate">${escapeHtml(cmd.name)}</p>
            <div class="flex items-center gap-1 mt-0.5">${renderIdentityPips(cmd.color_identity)}</div>
          </div>
          ${selected ? '<span class="text-[10px] font-bold text-gold-300 shrink-0">Aktiv</span>' : ''}
        </button>
      `;
    }).join('')}
  ` : '';

  const remoteHtml = tabletopCmdSearching
    ? `<p class="text-[11px] text-gold-300/90 py-2 text-center">Suche weltweit auf Scryfall…</p>`
    : remoteOnly.length > 0
      ? `
        <p class="text-[10px] font-semibold uppercase tracking-wider text-gold-300/80 pt-1.5">Alle MTG-Commander (Scryfall)</p>
        ${remoteOnly.map((cmd) => {
          const origIdx = tabletopCmdRemoteResults.indexOf(cmd);
          const selected = p.commanderId === cmd.id;
          return `
            <button onclick="selectTabletopRemoteCommander(${origIdx})" class="w-full text-left rounded-xl px-2.5 py-2 border flex items-center gap-2.5 active:scale-[0.99] transition ${
              selected ? 'bg-gold-400/15 border-gold-400/50 text-white' : 'bg-obsidian-950 border-white/[0.08] text-zinc-200 hover:border-white/20'
            }">
              <img src="${escapeAttr(cmd.art_crop)}" alt="" loading="lazy" class="w-12 h-9 rounded-lg object-cover shrink-0 bg-obsidian-900 border border-white/10" />
              <div class="min-w-0 flex-1">
                <p class="text-xs font-semibold truncate">${escapeHtml(cmd.name)}</p>
                <div class="flex items-center gap-1 mt-0.5">${renderIdentityPips(cmd.color_identity)}</div>
              </div>
              ${selected ? '<span class="text-[10px] font-bold text-gold-300 shrink-0">Aktiv</span>' : ''}
            </button>
          `;
        }).join('')}
      `
      : (q.length >= 2 && localCmds.length === 0 ? `<p class="text-[11px] text-zinc-500 py-2 text-center">Kein Commander für „${escapeHtml(tabletopCmdSearchQuery)}“ gefunden.</p>` : '');

  listWrap.innerHTML = (localHtml + remoteHtml) || `<p class="text-[11px] text-zinc-500 py-2">Tippe oben einen Commander-Namen ein (z. B. Ur-Dragon, Atraxa, Krenko).</p>`;
}

function renderTabletopPlayerModal() {
  const idx = tabletopState.editingPlayerIdx;
  const p = tabletopState.players[idx];
  const body = document.getElementById('tabletop-player-modal-body');
  if (!p || !body) return;

  const comboLabel = getColorComboLabel(p.colors);

  const colorButtons = ['W', 'U', 'B', 'R', 'G'].map(c => {
    const active = p.colors.includes(c);
    const meta = MANA_LAND_META[c];
    return `
      <button onclick="toggleTabletopPlayerColor('${c}')" class="flex flex-col items-center gap-1 py-2.5 px-2 rounded-xl border transition active:scale-95 ${
        active
          ? 'bg-obsidian-800 border-gold-400/70 text-white shadow-lg'
          : 'bg-obsidian-950 border-white/10 text-zinc-400 opacity-70 hover:opacity-100'
      }">
        <span class="mana-pip pip-${c} scale-125">${c}</span>
        <span class="text-[10px] font-semibold mt-0.5">${meta.name}</span>
      </button>
    `;
  }).join('');

  const quickPicks = ['The Ur-Dragon', 'Atraxa', 'Krenko', 'Edgar Markov', 'Yuriko', 'Meren'];

  body.innerHTML = `
    <div class="space-y-2">
      <label class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Spielername</label>
      <input
        type="text"
        value="${escapeAttr(p.name)}"
        oninput="setTabletopPlayerName(this.value)"
        placeholder="Name eingeben..."
        class="w-full px-3 py-2 rounded-xl bg-obsidian-950 border border-white/10 text-xs text-zinc-100 focus:outline-none focus:border-gold-400/60"
      />
    </div>

    <div class="space-y-2">
      <div class="flex items-center justify-between gap-2">
        <span class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Mana-Farben & Land-Effekte</span>
        <span class="text-[11px] font-semibold text-gold-300">${escapeHtml(comboLabel)}</span>
      </div>
      <div class="grid grid-cols-5 gap-1.5">${colorButtons}</div>
      <p class="text-[11px] text-zinc-400 leading-snug">
        GPU-Shader mischen sich live (z. B. Sumpf-Schattenrauch + Vulkan-Magma + Tiefsee-Kaustiken + Kathedralen-Licht).
      </p>
    </div>

    <div class="space-y-2 pt-2 border-t border-white/[0.08]">
      <div class="flex items-center justify-between gap-2">
        <span class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Commander-Hintergrund (optional)</span>
        ${p.commanderImage ? `<button onclick="selectTabletopPlayerCommander(null)" class="text-[10px] font-semibold text-red-300 hover:text-red-200">Hintergrund entfernen</button>` : ''}
      </div>

      ${p.commanderImage ? `
        <div class="relative rounded-xl overflow-hidden border border-gold-400/40 h-20 flex items-end p-2.5">
          <div class="absolute inset-0 bg-cover bg-center" style="background-image: url('${escapeAttr(toScryfallArtCrop(p.commanderImage))}'); background-position: center 22%; filter: brightness(0.68);"></div>
          <div class="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent"></div>
          <div class="relative z-10 flex items-center justify-between w-full gap-2">
            <span class="text-xs font-bold text-white truncate">${escapeHtml(p.commanderName || p.name)}</span>
            <span class="text-[10px] font-semibold text-gold-300 shrink-0">Aktiv</span>
          </div>
        </div>
      ` : ''}

      <input
        id="tt-cmd-search-input"
        type="text"
        value="${escapeAttr(tabletopCmdSearchQuery)}"
        oninput="handleTabletopCommanderSearch(this.value)"
        placeholder="Jeden MTG-Commander suchen (z. B. Ur-Dragon, Atraxa, Liesa)..."
        class="w-full px-3 py-2 rounded-xl bg-obsidian-950 border border-white/10 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-gold-400/60"
      />

      <div class="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
        ${quickPicks.map(name => `
          <button onclick="quickSearchTabletopCommander('${escapeAttr(name)}')" class="shrink-0 px-2 py-1 rounded-lg bg-obsidian-950 border border-white/10 text-[10px] font-medium text-zinc-300 hover:border-gold-400/40 active:scale-95">
            ${escapeHtml(name)}
          </button>
        `).join('')}
      </div>

      <div id="tt-cmd-results-list" class="max-h-44 overflow-y-auto space-y-1.5 pr-0.5"></div>
    </div>

    <button onclick="closeTabletopPlayerModal()" class="w-full py-2.5 rounded-xl bg-zinc-100 text-obsidian-950 text-xs font-bold active:scale-[0.99] transition">
      Fertig
    </button>
  `;

  renderTabletopCommanderListOnly();
}

// ==========================================
// ECHTER 3D-WÜRFEL (ICOSAHEDRON W20, W6, DICKE MÜNZE) + BOUNCE-PHYSIK & SOUND
// ==========================================
function getDiceRimHex() {
  const cols = getDiceStageColors();
  if (cols && cols.length > 0 && MANA_LAND_META[cols[0]]) {
    return MANA_LAND_META[cols[0]].hex;
  }
  return '#d4a853';
}

function setDiceType(type) {
  if (!['d20', 'd6', 'coin'].includes(type)) return;
  tabletopState.diceRolling = false;
  tabletopState.diceType = type;
  tabletopState.highRollResults = null;
  if (typeof Dice3D !== 'undefined') {
    Dice3D.setMode(type, type === 'coin' ? tabletopState.coinResult : tabletopState.diceValue);
    Dice3D.setRimColor(getDiceRimHex());
  }
  renderTabletop();
}

function updateDiceStatusDom() {
  const statusEl = document.getElementById('df-dice-status');
  const histEl = document.getElementById('df-dice-history');
  const highEl = document.getElementById('df-dice-highroll');
  const isCrit = tabletopState.diceType === 'd20' && tabletopState.diceValue === 20 && !tabletopState.diceRolling;
  const isFail = tabletopState.diceType === 'd20' && tabletopState.diceValue === 1 && !tabletopState.diceRolling;

  if (statusEl) {
    statusEl.className = `text-xs font-semibold text-center ${
      isCrit ? 'text-gold-300' : isFail ? 'text-red-300' : 'text-zinc-300'
    }`;
    if (tabletopState.diceRolling) {
      statusEl.textContent = tabletopState.diceType === 'coin' ? 'Wirft 3D-Münze…' : 'Würfel rollt in 3D…';
    } else if (isCrit) {
      statusEl.textContent = 'Natural 20! · Tippen zum Würfeln oder mit Finger drehen';
    } else if (isFail) {
      statusEl.textContent = 'Kritische 1! · Tippen zum Würfeln oder mit Finger drehen';
    } else if (tabletopState.diceType === 'coin') {
      statusEl.textContent = `Ergebnis: ${tabletopState.coinResult} · Tippen zum Werfen oder drehen`;
    } else {
      statusEl.textContent = `Ergebnis: ${tabletopState.diceValue} · Tippen zum Würfeln oder mit Finger drehen`;
    }
  }

  if (histEl) {
    histEl.innerHTML = tabletopState.diceHistory.map(h => `
      <span class="px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
        h.special === 'crit'
          ? 'bg-gold-400/15 border-gold-400/35 text-gold-300'
          : h.special === 'fail'
            ? 'bg-red-500/15 border-red-500/35 text-red-300'
            : 'bg-black/45 border-white/10 text-zinc-300'
      }">${h.label}: ${escapeHtml(h.value)}</span>
    `).join('');
  }

  if (highEl) {
    highEl.innerHTML = tabletopState.highRollResults ? `
      <div class="rounded-xl bg-black/55 border border-gold-400/35 p-3 space-y-2">
        <p class="text-[11px] font-bold text-gold-300 text-center">
          Startspieler: ${escapeHtml(tabletopState.highRollResults.rolls[tabletopState.highRollResults.winnerIdx].name)} beginnt!
        </p>
        <div class="grid grid-cols-2 gap-1.5">
          ${tabletopState.highRollResults.rolls.map((r, i) => `
            <div class="rounded-lg px-2.5 py-1.5 flex items-center justify-between text-xs border ${
              i === tabletopState.highRollResults.winnerIdx
                ? 'bg-gold-400/15 border-gold-400/45 text-gold-200 font-bold'
                : 'bg-black/40 border-white/10 text-zinc-300'
            }">
              <span>${escapeHtml(r.name)}</span>
              <span class="tabular-nums">${r.roll}</span>
            </div>
          `).join('')}
        </div>
      </div>
    ` : '';
  }
}

function rollTabletopDice() {
  if (tabletopState.diceRolling) return;
  tabletopState.diceRolling = true;
  tabletopState.highRollResults = null;

  // AudioContext beim User-Tap sofort entsperren (wichtig für iOS Safari)
  getAudioContext();

  const mode = tabletopState.diceType;
  let targetValue;
  if (mode === 'd20') {
    targetValue = 1 + Math.floor(Math.random() * 20);
    tabletopState.diceValue = targetValue;
    playDiceClack(0.55, 1.25);
  } else if (mode === 'd6') {
    targetValue = 1 + Math.floor(Math.random() * 6);
    tabletopState.diceValue = targetValue;
    playDiceClack(0.6, 1.2);
  } else {
    targetValue = Math.random() < 0.5 ? 'Kopf' : 'Zahl';
    tabletopState.coinResult = targetValue;
    playCoinRing();
  }

  updateDiceStatusDom();

  const finishRoll = () => {
    tabletopState.diceRolling = false;
    if (mode === 'd20') {
      playDiceClack(0.25, 0.85);
      const spec = targetValue === 20 ? 'crit' : targetValue === 1 ? 'fail' : '';
      tabletopState.diceHistory.unshift({ label: 'W20', value: String(targetValue), special: spec });
      if (typeof Dice3D !== 'undefined') Dice3D.setHighlight(spec);
      if (targetValue === 20) {
        triggerDiceBurst('#f0cf85', 44);
        playCritChime();
      } else if (targetValue === 1) {
        triggerDiceBurst('#ef4444', 26);
        playFailThud();
      }
    } else if (mode === 'd6') {
      playDiceClack(0.28, 0.88);
      const spec = targetValue === 6 ? 'crit' : '';
      tabletopState.diceHistory.unshift({ label: 'W6', value: String(targetValue), special: spec });
      if (typeof Dice3D !== 'undefined') Dice3D.setHighlight(spec);
      if (targetValue === 6) {
        triggerDiceBurst('#f0cf85', 26);
        playCritChime();
      }
    } else {
      const spec = targetValue === 'Kopf' ? 'crit' : '';
      tabletopState.diceHistory.unshift({ label: 'Münze', value: targetValue, special: spec });
      if (typeof Dice3D !== 'undefined') Dice3D.setHighlight(spec);
      triggerDiceBurst('#d4a853', 20);
    }
    tabletopState.diceHistory = tabletopState.diceHistory.slice(0, 6);
    updateDiceStatusDom();
  };

  if (typeof Dice3D !== 'undefined') {
    Dice3D.setRimColor(getDiceRimHex());
    Dice3D.startRoll({
      mode,
      targetValue,
      duration: mode === 'coin' ? 920 : 1080,
      onBounce1: () => playDiceClack(mode === 'coin' ? 0.45 : 0.95, mode === 'coin' ? 1.5 : 1.0),
      onBounce2: () => playDiceClack(mode === 'coin' ? 0.22 : 0.48, mode === 'coin' ? 1.4 : 0.9),
      onDone: finishRoll
    });
  } else {
    finishRoll();
  }
}

function rollPodStartPlayer() {
  getAudioContext();
  playDiceClack(0.8, 1.1);
  setTimeout(() => playDiceClack(0.55, 0.95), 110);

  const count = Math.max(2, tabletopState.playerCount);
  let rolls = [];
  let winnerIdx = 0;

  for (let attempt = 0; attempt < 10; attempt++) {
    rolls = Array.from({ length: count }, (_, idx) => ({
      name: tabletopState.players[idx].name,
      roll: 1 + Math.floor(Math.random() * 20)
    }));
    const maxVal = Math.max(...rolls.map(r => r.roll));
    const winners = rolls.filter(r => r.roll === maxVal);
    if (winners.length === 1) {
      winnerIdx = rolls.findIndex(r => r.roll === maxVal);
      break;
    }
  }

  tabletopState.highRollResults = { rolls, winnerIdx };
  triggerDiceBurst('#f0cf85', 28);
  setTimeout(() => playCritChime(), 160);
  updateDiceStatusDom();
}

// ==========================================
// SPIELTISCH RENDERN (INKL. EDGE-TO-EDGE VOLLBILD & ECHTEM 3D-WÜRFEL)
// ==========================================
function renderTabletop() {
  const overlay = document.getElementById('tabletop-overlay');
  if (!overlay || !tabletopState.open) return;

  const isFs = tabletopState.fullscreen && tabletopState.mode === 'life';
  const innerEl = document.getElementById('tabletop-inner');
  const headerEl = document.getElementById('tabletop-header');
  const modeBarEl = document.getElementById('tabletop-mode-bar');
  const content = document.getElementById('tabletop-content');

  if (innerEl) {
    innerEl.className = isFs
      ? 'relative z-10 flex flex-col h-full w-full max-w-none p-0 gap-0'
      : 'relative z-10 flex flex-col h-full max-w-3xl w-full mx-auto px-3.5 pt-safe pb-safe-nav gap-2.5';
  }
  if (headerEl) headerEl.classList.toggle('hidden', isFs);
  if (modeBarEl) modeBarEl.classList.toggle('hidden', isFs);
  if (content) {
    content.className = isFs
      ? 'relative flex-1 flex flex-col overflow-hidden h-full w-full'
      : 'flex-1 flex flex-col gap-2.5 overflow-y-auto pb-2';
  }

  const p0 = tabletopState.players[0];

  const artEl = document.getElementById('tabletop-bg-art');
  const auraEl = document.getElementById('tabletop-bg-aura');
  const subtitleEl = document.getElementById('tabletop-commander-label');
  const diceColors = getDiceStageColors();
  const isCommanderTheme = tabletopState.diceStageTheme === 'commander';
  if (artEl) {
    const artCropUrl = toScryfallArtCrop(p0.commanderImage || '');
    const safeUrl = artCropUrl.replace(/'/g, '%27').replace(/"/g, '%22');
    artEl.style.backgroundImage = tabletopState.mode === 'dice' && isCommanderTheme && safeUrl ? `url('${safeUrl}')` : 'none';
    artEl.style.filter = 'brightness(0.46) contrast(1.12) saturate(1.18)';
    artEl.style.transform = 'scale(1.03)';
    artEl.style.backgroundPosition = 'center 22%';
  }
  if (auraEl) {
    auraEl.style.background = tabletopState.mode === 'dice' ? buildPlayerManaBackground(diceColors) : 'none';
  }
  if (subtitleEl) {
    const themeLabel = DICE_STAGE_THEMES.find(t => t.key === tabletopState.diceStageTheme)?.label || 'Commander';
    subtitleEl.textContent = tabletopState.mode === 'dice'
      ? `Echter 3D-Würfel · ${isCommanderTheme ? `${p0.name} (${getColorComboLabel(p0.colors)})` : themeLabel}`
      : 'Tippe auf die Mana-Farben pro Spieler für realistische Land-Effekte';
  }

  document.getElementById('tt-mode-life-btn')?.classList.toggle('active', tabletopState.mode === 'life');
  document.getElementById('tt-mode-dice-btn')?.classList.toggle('active', tabletopState.mode === 'dice');

  const fsBtn = document.getElementById('tt-fs-btn');
  if (fsBtn) {
    fsBtn.classList.toggle('hidden', tabletopState.mode !== 'life');
  }

  const fxBtn = document.getElementById('tt-fx-btn');
  if (fxBtn) {
    fxBtn.className = `px-2.5 py-1 rounded-lg border text-[10px] font-semibold transition active:scale-95 ${
      tabletopState.fxEnabled
        ? 'bg-gold-400/20 border-gold-400/45 text-gold-300'
        : 'bg-black/45 border-white/15 text-zinc-400'
    }`;
    fxBtn.textContent = tabletopState.fxEnabled ? 'Effekte: An' : 'Effekte: Aus';
  }

  const wakeBtn = document.getElementById('tt-wake-btn');
  if (wakeBtn) {
    wakeBtn.className = `px-2.5 py-1 rounded-lg border text-[10px] font-semibold transition active:scale-95 ${
      tabletopState.wakeLockEnabled
        ? 'bg-gold-400/20 border-gold-400/45 text-gold-300'
        : 'bg-black/45 border-white/15 text-zinc-300'
    }`;
    wakeBtn.textContent = tabletopState.wakeLockEnabled ? 'Wach: An' : 'Wach';
  }

  if (!content) return;

  if (tabletopState.mode === 'life') {
    if (typeof Dice3D !== 'undefined') Dice3D.detach();
    const count = tabletopState.playerCount;
    const gridClass = count === 1
      ? 'grid-cols-1 grid-rows-1'
      : count === 2
        ? (isFs ? 'grid-cols-1 grid-rows-2 sm:grid-cols-2 sm:grid-rows-1' : 'grid-cols-1 sm:grid-cols-2')
        : 'grid-cols-2 grid-rows-2';

    const playersHtml = tabletopState.players.slice(0, count).map((p, idx) => {
      const shouldRotate = tabletopState.flipTop && ((count === 2 && idx === 0) || (count === 4 && idx < 2));
      const isExpanded = tabletopState.expandedPlayerExtras === idx;
      const isMonarch = tabletopState.monarchIdx === idx;
      const cmdFromArr = Array.isArray(p.cmdFrom) && p.cmdFrom.length === 4 ? p.cmdFrom : [0, 0, 0, 0];
      const maxCmdDmg = count === 4 ? Math.max(p.cmdDmg || 0, ...cmdFromArr) : (p.cmdDmg || 0);
      const dangerLife = p.life <= 10;
      const dangerCmd = maxCmdDmg >= 15;
      const lethalCmd = maxCmdDmg >= 21;
      const dangerPoison = p.poison >= 7;
      const safeImg = toScryfallArtCrop(p.commanderImage || '').replace(/'/g, '%27').replace(/"/g, '%22');
      const manaBg = buildPlayerManaBackground(p.colors);
      const landSummary = getColorComboLabel(p.colors);
      const historyHtml = renderPlayerLifeHistoryHtml(p.lifeHistory);
      const crownSvg = '<svg class="w-3 h-3 text-gold-300 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-label="Monarch"><path d="M3 17l2-9 5 4 2-6 2 6 5-4 2 9H3zm1 3h16v-1.5H4V20z"/></svg>';

      const tapVariant = isFs ? (count === 4 ? 'is-compact' : 'is-fullscreen') : (count === 4 ? 'is-compact' : '');
      const lifeSizeClass = isFs
        ? (count === 1 ? 'text-[116px] sm:text-[138px]' : count === 2 ? 'text-[92px] sm:text-[112px]' : 'text-[66px] sm:text-[78px]')
        : (count === 1 ? 'text-8xl' : count === 4 ? 'text-5xl' : 'text-7xl');

      const opponentCmdRowsHtml = count === 4
        ? tabletopState.players.slice(0, 4).map((opp, oIdx) => {
            if (oIdx === idx) return '';
            const val = cmdFromArr[oIdx] || 0;
            const oppTone = val >= 21 ? 'border-red-500/60 text-red-300' : val >= 15 ? 'border-amber-400/50 text-amber-300' : 'border-white/10 text-zinc-100';
            return `
              <div class="rounded-lg bg-black/70 border ${oppTone} px-1.5 py-1 flex items-center justify-between gap-1">
                <span class="text-[9px] text-zinc-300 truncate max-w-[44px]">${escapeHtml((opp.name || `S${oIdx + 1}`).split(' ')[0])}</span>
                <div class="flex items-center gap-1 shrink-0">
                  <button onclick="adjustPlayerCmdDmgFrom(${idx}, ${oIdx}, -1)" class="w-5 h-5 rounded bg-white/10 text-[11px] font-bold">−</button>
                  <span class="text-[11px] font-bold tabular-nums w-4 text-center">${val}</span>
                  <button onclick="adjustPlayerCmdDmgFrom(${idx}, ${oIdx}, 1)" class="w-5 h-5 rounded bg-white/10 text-[11px] font-bold">+</button>
                </div>
              </div>
            `;
          }).join('')
        : '';

      return `
        <div id="tt-player-card-${idx}" class="relative ${isFs ? 'rounded-none border-0 h-full min-h-0' : `rounded-2xl border ${dangerLife ? 'border-red-500/55' : 'border-white/15'} min-h-[225px] ${count === 1 ? 'min-h-[410px]' : ''}`} bg-obsidian-950 flex flex-col justify-between overflow-hidden isolate ${shouldRotate ? 'rotate-180' : ''}">
          <!-- 1) Scharfes Full-Bleed Commander-Artwork (art_crop!) -->
          ${safeImg ? `<div class="absolute inset-0 bg-cover pointer-events-none" style="background-image: url('${safeImg}'); background-position: center 22%; filter: brightness(0.62) contrast(1.10) saturate(1.18); z-index: -4;"></div>` : ''}
          <!-- 2) Mana-Farben-Atmosphäre + sanfte Rand-Vignette für Lesbarkeit -->
          <div class="absolute inset-0 pointer-events-none" style="background: ${manaBg}; opacity: ${safeImg ? '0.82' : '1'}; z-index: -3;"></div>
          <div class="absolute inset-0 pointer-events-none" style="background: linear-gradient(to bottom, rgba(6,8,12,0.52) 0%, rgba(6,8,12,0.14) 45%, rgba(6,8,12,0.62) 100%); z-index: -2;"></div>
          <!-- 3) Realistische Kino-VFX (Rauch, Flammen, Blasen, Funken, Blitze) LIVE VOR DEM ARTWORK! -->
          <canvas id="tt-player-canvas-${idx}" class="absolute inset-0 w-full h-full pointer-events-none" style="z-index: -1;"></canvas>

          <!-- Instant Tap-Flash Overlay -->
          <div id="tt-life-flash-${idx}" class="df-life-flash z-0"></div>

          <!-- RIESIGE 50/50 Tap-Hälften links (−1) & rechts (+1) mit klaren großen Glyphen -->
          <div class="absolute inset-0 grid grid-cols-2 z-[1]">
            <button onclick="adjustPlayerLife(${idx}, -1)" aria-label="Minus 1 Leben" class="df-life-tap-half is-minus ${tapVariant}">
              <span class="df-life-glyph">−</span>
            </button>
            <button onclick="adjustPlayerLife(${idx}, 1)" aria-label="Plus 1 Leben" class="df-life-tap-half is-plus ${tapVariant}">
              <span class="df-life-glyph">+</span>
            </button>
          </div>

          <!-- Header: Spielername + antippbare Mana-Farben/Commander-Konfig + Extras -->
          <div class="relative z-10 flex items-center justify-between gap-1.5 ${isFs ? 'px-4 pt-safe' : 'px-3 pt-2.5'} pointer-events-none">
            <button onclick="openTabletopPlayerModal(${idx})" class="pointer-events-auto flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-black/55 backdrop-blur-md border ${isMonarch ? 'border-gold-400/60' : 'border-white/18'} hover:border-gold-400/50 active:scale-95 transition min-w-0 max-w-[66%]">
              <span class="flex items-center gap-0.5 shrink-0">${renderIdentityPips(p.colors)}</span>
              ${isMonarch ? crownSvg : ''}
              <span class="text-xs font-semibold text-zinc-100 truncate">${escapeHtml(p.name)}</span>
              <span class="text-[10px] text-gold-300/85 shrink-0">${p.commanderImage ? '▾' : '· CMD ▾'}</span>
            </button>
            <button onclick="togglePlayerExtras(${idx})" class="pointer-events-auto px-2.5 py-1.5 rounded-xl bg-black/50 backdrop-blur-md border ${lethalCmd ? 'border-red-500/60 text-red-200' : dangerCmd ? 'border-amber-400/45 text-amber-200' : 'border-white/12 text-zinc-200'} text-[11px] font-semibold active:scale-95 shrink-0">
              ${maxCmdDmg > 0 || p.poison > 0 || p.tax > 0 ? `CMD ${maxCmdDmg}${p.poison > 0 ? ` · G ${p.poison}` : ''}` : 'Details ▾'}
            </button>
          </div>

          <!-- Zentrale riesige Lebenspunkte + ruhiger Lebens-Verlauf -->
          <div class="relative z-10 flex flex-col items-center justify-center pointer-events-none my-auto py-1">
            <div id="tt-life-val-${idx}" class="df-life-total ${lifeSizeClass} font-extrabold ${dangerLife ? 'text-red-400' : 'text-white'}">
              ${p.life}
            </div>
            <div id="tt-life-delta-${idx}" class="h-5 text-sm font-bold tabular-nums mt-0.5 ${p.delta > 0 ? 'text-emerald-300 opacity-100' : p.delta < 0 ? 'text-red-300 opacity-100' : 'opacity-0'}">
              ${p.delta > 0 ? `+${p.delta}` : p.delta < 0 ? `${p.delta}` : ''}
            </div>
            <div id="tt-life-history-${idx}" class="h-4 text-[10px] font-semibold tabular-nums tracking-tight transition-opacity ${historyHtml ? 'opacity-100' : 'opacity-0'}">
              ${historyHtml}
            </div>
          </div>

          <!-- Footer: saubere -5 / +5 Schnell-Pills & Land-Label (oder CMD/Gift/Tax/Monarch Extras) -->
          <div class="relative z-10 ${isFs ? 'px-4 pb-4' : 'px-3 pb-2.5'} pointer-events-none">
            ${isExpanded ? `
              <div class="pointer-events-auto space-y-1.5 pt-2 border-t border-white/12">
                ${count === 4 ? `
                  <div class="space-y-1">
                    <p class="text-[9px] uppercase tracking-wider text-zinc-400 text-left px-0.5">CMD-Schaden pro Gegner (21 = raus)</p>
                    <div class="grid grid-cols-1 gap-1">${opponentCmdRowsHtml}</div>
                  </div>
                ` : ''}
                <div class="grid ${count === 4 ? 'grid-cols-3' : 'grid-cols-4'} gap-1.5 text-center">
                  ${count !== 4 ? `
                    <div class="rounded-lg bg-black/65 backdrop-blur-sm border ${dangerCmd ? 'border-amber-400/50' : 'border-white/10'} p-1.5 space-y-1">
                      <p class="text-[9px] uppercase tracking-wider text-zinc-400">CMD-Dmg</p>
                      <div class="flex items-center justify-between gap-1">
                        <button onclick="adjustPlayerCounter(${idx}, 'cmdDmg', -1)" class="w-6 h-6 rounded bg-white/10 text-xs font-bold">−</button>
                        <span class="text-xs font-bold tabular-nums ${dangerCmd ? 'text-amber-300' : 'text-zinc-100'}">${p.cmdDmg}</span>
                        <button onclick="adjustPlayerCounter(${idx}, 'cmdDmg', 1)" class="w-6 h-6 rounded bg-white/10 text-xs font-bold">+</button>
                      </div>
                    </div>
                  ` : ''}
                  <div class="rounded-lg bg-black/65 backdrop-blur-sm border ${dangerPoison ? 'border-emerald-400/50' : 'border-white/10'} p-1.5 space-y-1">
                    <p class="text-[9px] uppercase tracking-wider text-zinc-400">Gift</p>
                    <div class="flex items-center justify-between gap-1">
                      <button onclick="adjustPlayerCounter(${idx}, 'poison', -1)" class="w-6 h-6 rounded bg-white/10 text-xs font-bold">−</button>
                      <span class="text-xs font-bold tabular-nums ${dangerPoison ? 'text-emerald-300' : 'text-zinc-100'}">${p.poison}</span>
                      <button onclick="adjustPlayerCounter(${idx}, 'poison', 1)" class="w-6 h-6 rounded bg-white/10 text-xs font-bold">+</button>
                    </div>
                  </div>
                  <div class="rounded-lg bg-black/65 backdrop-blur-sm border border-white/10 p-1.5 space-y-1">
                    <p class="text-[9px] uppercase tracking-wider text-zinc-400">Tax</p>
                    <div class="flex items-center justify-between gap-1">
                      <button onclick="adjustPlayerCounter(${idx}, 'tax', -2)" class="w-6 h-6 rounded bg-white/10 text-xs font-bold">−</button>
                      <span class="text-xs font-bold tabular-nums text-gold-300">+${p.tax}</span>
                      <button onclick="adjustPlayerCounter(${idx}, 'tax', 2)" class="w-6 h-6 rounded bg-white/10 text-xs font-bold">+</button>
                    </div>
                  </div>
                  <button onclick="togglePlayerMonarch(${idx})" class="rounded-lg backdrop-blur-sm border p-1.5 flex flex-col items-center justify-center gap-0.5 active:scale-95 transition ${
                    isMonarch ? 'bg-gold-400/20 border-gold-400/55 text-gold-200' : 'bg-black/65 border-white/10 text-zinc-400 hover:text-zinc-200'
                  }">
                    ${crownSvg}
                    <span class="text-[9px] font-semibold uppercase tracking-wider">${isMonarch ? 'Monarch' : 'Krone'}</span>
                  </button>
                </div>
              </div>
            ` : `
              <div class="flex items-center justify-between gap-2">
                <button onclick="adjustPlayerLife(${idx}, -5)" class="pointer-events-auto px-3 py-1.5 rounded-xl bg-black/48 backdrop-blur-md border border-white/14 text-xs font-bold text-zinc-200 active:scale-90 transition">−5</button>
                <span class="truncate px-2 text-[11px] text-zinc-200/75 font-medium">${escapeHtml(landSummary)}</span>
                <button onclick="adjustPlayerLife(${idx}, 5)" class="pointer-events-auto px-3 py-1.5 rounded-xl bg-black/48 backdrop-blur-md border border-white/14 text-xs font-bold text-zinc-200 active:scale-90 transition">+5</button>
              </div>
            `}
          </div>
        </div>
      `;
    }).join('');

    if (isFs) {
      // Edge-to-Edge Vollbild mit zuverlässiger schwebender Steuer-Pill (1-Tap Menü + 1-Tap Beenden!)
      const hubPos = count === 1
        ? 'bottom-5 left-1/2 -translate-x-1/2'
        : 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2';
      const hubMenuHtml = tabletopState.fullscreenMenuOpen ? `
        <div class="fixed inset-0 z-[62] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onclick="if(event.target===this) toggleFullscreenHub()">
          <div class="w-full max-w-xs rounded-2xl bg-obsidian-900/95 border border-gold-400/35 p-4 space-y-3 shadow-2xl">
            <div class="flex items-center justify-between">
              <p class="text-xs font-bold text-gold-300 uppercase tracking-wider">Spieltisch-Menü</p>
              <button onclick="toggleFullscreenHub()" class="w-8 h-8 rounded-lg bg-white/10 text-zinc-200 text-xs">✕</button>
            </div>
            <div class="grid grid-cols-3 gap-1.5">
              ${[1, 2, 4].map(n => `
                <button onclick="setTabletopPlayerCount(${n})" class="py-2 rounded-xl border text-xs font-semibold ${
                  count === n ? 'bg-zinc-100 border-zinc-100 text-obsidian-950' : 'bg-black/45 border-white/12 text-zinc-200'
                }">${n === 1 ? 'Solo' : `${n} Sp.`}</button>
              `).join('')}
            </div>
            <div class="grid grid-cols-2 gap-1.5">
              ${tabletopState.activeMatch
                ? `<button onclick="toggleFullscreenHub(); openFinishMatchModal();" class="col-span-2 py-2.5 rounded-xl bg-emerald-500/18 border border-emerald-400/40 text-xs font-bold text-emerald-200 active:scale-95">Partie beenden & Sieger speichern</button>`
                : `<button onclick="toggleFullscreenHub(); openStartMatchModal();" class="col-span-2 py-2.5 rounded-xl bg-gold-400/18 border border-gold-400/40 text-xs font-bold text-gold-200 active:scale-95">Spiel starten (Statistik)</button>`}
              <button onclick="toggleFullscreenHub(); openStatsModal();" class="py-2 rounded-xl bg-black/50 border border-white/12 text-xs font-semibold text-zinc-100 active:scale-95">Statistik</button>
              <button onclick="setTabletopMode('dice')" class="py-2 rounded-xl bg-gold-400/18 border border-gold-400/45 text-xs font-semibold text-gold-200 active:scale-95">3D-Würfel</button>
              <button onclick="resetTabletopGame(); toggleFullscreenHub();" class="py-2 rounded-xl bg-black/50 border border-white/12 text-xs font-semibold text-zinc-100 active:scale-95">Reset ${tabletopState.startingLife || 40}</button>
              <button onclick="toggleTabletopFlip()" class="py-2 rounded-xl bg-black/50 border border-white/12 text-xs font-semibold text-zinc-200 active:scale-95">↻ Gegenüber: ${tabletopState.flipTop ? 'An' : 'Aus'}</button>
              <button onclick="toggleTabletopFx()" class="py-2 rounded-xl bg-black/50 border border-white/12 text-xs font-semibold text-zinc-200 active:scale-95">FX: ${tabletopState.fxEnabled ? 'An' : 'Aus'}</button>
              <button onclick="toggleTabletopSound()" class="py-2 rounded-xl bg-black/50 border border-white/12 text-xs font-semibold text-zinc-200 active:scale-95">Ton: ${tabletopState.soundEnabled ? 'An' : 'Aus'}</button>
              <button onclick="cycleTabletopDayNight()" class="col-span-2 py-2 rounded-xl bg-black/50 border ${tabletopState.dayNight ? 'border-gold-400/45 text-gold-200' : 'border-white/12 text-zinc-300'} text-xs font-semibold active:scale-95">
                Tag / Nacht: ${tabletopState.dayNight === 'day' ? 'Tag' : tabletopState.dayNight === 'night' ? 'Nacht' : 'Aus'}
              </button>
            </div>
            <div class="grid grid-cols-2 gap-1.5 pt-1">
              <button onclick="exitTabletopFullscreen()" class="py-2.5 rounded-xl bg-zinc-100 text-obsidian-950 text-xs font-bold active:scale-[0.99]">
                Vollbild aus
              </button>
              <button onclick="closeTabletop()" class="py-2.5 rounded-xl bg-red-500/15 border border-red-500/35 text-red-200 text-xs font-bold active:scale-[0.99]">
                Spieltisch zu
              </button>
            </div>
          </div>
        </div>
      ` : '';

      content.innerHTML = `
        <div class="grid ${gridClass} gap-[2px] bg-black/90 flex-1 h-full w-full">
          ${playersHtml}
        </div>
        <div class="fixed ${hubPos} z-[60]">
          <div class="df-fs-pill">
            ${tabletopState.dayNight ? `
              <button onclick="cycleTabletopDayNight()" class="df-fs-pill-btn text-gold-300 bg-gold-400/15 px-2.5 text-[10px]">
                ${tabletopState.dayNight === 'day' ? 'Tag' : 'Nacht'}
              </button>
            ` : ''}
            <button onclick="toggleFullscreenHub()" aria-label="Spieltisch-Menü" class="df-fs-pill-btn text-gold-300 bg-white/[0.06]">
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M12 2L3.5 7v10L12 22l8.5-5V7L12 2z"/>
                <circle cx="12" cy="12" r="2.6" fill="currentColor"/>
              </svg>
              <span>Menü</span>
            </button>
            <button onclick="exitTabletopFullscreen()" aria-label="Vollbild beenden" class="df-fs-pill-btn text-zinc-100 bg-white/[0.12] px-3">
              ✕
            </button>
          </div>
        </div>
        ${hubMenuHtml}
      `;
    } else {
      content.innerHTML = `
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-1">
            ${[1, 2, 4].map(n => `
              <button onclick="setTabletopPlayerCount(${n})" class="px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition ${
                count === n ? 'bg-zinc-100 border-zinc-100 text-obsidian-950' : 'bg-black/45 border-white/15 text-zinc-300'
              }">${n === 1 ? 'Solo' : `${n} Spieler`}</button>
            `).join('')}
          </div>
          <div class="flex items-center gap-1.5 flex-wrap">
            ${tabletopState.activeMatch
              ? `<button onclick="openFinishMatchModal()" class="px-2.5 py-1 rounded-lg bg-emerald-500/18 border border-emerald-400/40 text-[11px] font-bold text-emerald-200 active:scale-95">Beenden</button>`
              : `<button onclick="openStartMatchModal()" class="px-2.5 py-1 rounded-lg bg-gold-400/16 border border-gold-400/35 text-[11px] font-semibold text-gold-200 active:scale-95">Spiel starten</button>`}
            <button onclick="openStatsModal()" class="px-2.5 py-1 rounded-lg bg-black/45 border border-white/15 text-[11px] font-semibold text-zinc-200 active:scale-95">Statistik</button>
            ${count > 1 ? `
              <button onclick="toggleTabletopFlip()" class="px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition ${
                tabletopState.flipTop ? 'bg-gold-400/20 border-gold-400/40 text-gold-300' : 'bg-black/45 border-white/15 text-zinc-300'
              }">↻</button>
            ` : ''}
            <button onclick="cycleTabletopDayNight()" class="px-2.5 py-1 rounded-lg border text-[11px] font-semibold active:scale-95 transition ${
              tabletopState.dayNight ? 'bg-gold-400/18 border-gold-400/45 text-gold-200' : 'bg-black/45 border-white/15 text-zinc-400'
            }">${tabletopState.dayNight === 'day' ? 'Tag' : tabletopState.dayNight === 'night' ? 'Nacht' : 'Tag/Nacht'}</button>
            <button onclick="resetTabletopGame()" class="px-2.5 py-1 rounded-lg bg-black/45 border border-white/15 text-[11px] font-semibold text-zinc-200 active:scale-95">Reset ${tabletopState.startingLife || 40}</button>
            <button onclick="toggleTabletopFullscreen()" class="px-2.5 py-1 rounded-lg bg-zinc-100 text-obsidian-950 text-[11px] font-bold active:scale-95">Vollbild</button>
          </div>
        </div>

        <div class="grid ${gridClass} gap-2.5 flex-1">
          ${playersHtml}
        </div>
      `;
    }
  } else {
    // ECHTER 3D-WÜRFEL & MÜNZE (HiDPI 3D-Mesh Renderer mit Finger-Drehen & Bounce-Physik)
    const stageThemeBarHtml = `
      <div class="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
        ${DICE_STAGE_THEMES.map(t => `
          <button onclick="setDiceStageTheme('${t.key}')" class="shrink-0 px-2.5 py-1 rounded-lg border text-[10px] font-semibold transition active:scale-95 ${
            tabletopState.diceStageTheme === t.key
              ? 'bg-gold-400/20 border-gold-400/50 text-gold-200'
              : 'bg-black/45 border-white/12 text-zinc-300 hover:border-white/25'
          }">${escapeHtml(t.label)}</button>
        `).join('')}
      </div>
    `;

    content.innerHTML = `
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="flex items-center gap-1.5">
          ${[
            { key: 'd20', label: '3D-W20' },
            { key: 'd6', label: '3D-W6' },
            { key: 'coin', label: '3D-Münze' }
          ].map(d => `
            <button onclick="setDiceType('${d.key}')" class="px-3 py-1.5 rounded-lg border text-xs font-semibold transition active:scale-95 ${
              tabletopState.diceType === d.key ? 'bg-zinc-100 border-zinc-100 text-obsidian-950' : 'bg-black/45 border-white/15 text-zinc-300'
            }">${d.label}</button>
          `).join('')}
        </div>
        <button onclick="toggleTabletopSound()" class="px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition active:scale-95 ${
          tabletopState.soundEnabled
            ? 'bg-gold-400/18 border-gold-400/45 text-gold-200'
            : 'bg-black/45 border-white/15 text-zinc-400'
        }">
          ${tabletopState.soundEnabled ? 'Ton: An' : 'Ton: Aus'}
        </button>
      </div>

      ${stageThemeBarHtml}

      <div class="flex-1 flex flex-col items-center justify-center min-h-[260px] gap-2">
        <canvas id="df-dice3d-canvas" class="w-full max-w-[340px] h-[250px] sm:h-[280px] touch-none cursor-grab active:cursor-grabbing"></canvas>
        <p id="df-dice-status" class="text-xs font-semibold text-zinc-300 text-center"></p>
      </div>

      <div id="df-dice-highroll"></div>
      <div id="df-dice-history" class="flex items-center justify-center flex-wrap gap-1.5"></div>

      <div class="flex gap-2">
        <button onclick="rollTabletopDice()" class="flex-1 py-3 rounded-xl bg-zinc-100 text-obsidian-950 text-xs font-bold active:scale-[0.99] transition shadow-lg">
          ${tabletopState.diceType === 'coin' ? 'Münze werfen' : '3D-Würfel werfen'}
        </button>
        <button onclick="rollPodStartPlayer()" class="px-3.5 py-3 rounded-xl bg-black/55 border border-gold-400/35 text-gold-300 text-xs font-semibold active:scale-95 transition">
          Wer fängt an?
        </button>
      </div>
    `;

    updateDiceStatusDom();
    const diceCanvas = document.getElementById('df-dice3d-canvas');
    if (diceCanvas && typeof Dice3D !== 'undefined') {
      Dice3D.setMode(tabletopState.diceType, tabletopState.diceType === 'coin' ? tabletopState.coinResult : tabletopState.diceValue);
      Dice3D.setRimColor(getDiceRimHex());
      Dice3D.attach(diceCanvas, () => rollTabletopDice());
    }
  }
}
