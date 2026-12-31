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
  flipTop: true,
  fxEnabled: true,
  soundEnabled: true,
  diceStageTheme: 'commander',
  wakeLockEnabled: false,
  editingPlayerIdx: null,
  player1SyncedFromDeck: false,
  players: [
    { name: 'Du', colors: ['W', 'B'], commanderId: null, commanderName: '', commanderImage: '', life: 40, cmdDmg: 0, poison: 0, tax: 0, delta: 0 },
    { name: 'Spieler 2', colors: ['R'], commanderId: null, commanderName: '', commanderImage: '', life: 40, cmdDmg: 0, poison: 0, tax: 0, delta: 0 },
    { name: 'Spieler 3', colors: ['B'], commanderId: null, commanderName: '', commanderImage: '', life: 40, cmdDmg: 0, poison: 0, tax: 0, delta: 0 },
    { name: 'Spieler 4', colors: ['U', 'G'], commanderId: null, commanderName: '', commanderImage: '', life: 40, cmdDmg: 0, poison: 0, tax: 0, delta: 0 }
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
    // Mehrschichtiger volumetrischer Nebel & Rauch
    smoke: [],
    // B (Sumpf): Realistische zähflüssige Sumpfblasen + Doppel-Ringe + Spritzer + Irrlichter
    bubbles: [],
    pops: [],
    splashes: [],
    wisps: [],
    // R (Gebirge): Glühende Lava-Risse + Kometen-Feuerfunken + glimmende Asche
    cracks: [],
    embers: [],
    ashes: [],
    // W (Ebene): Kathedralen-Sonnenstrahlen + weiches Gold-Bokeh + 4-Zack-Lichtsterne
    rays: [],
    goldDust: [],
    // U (Insel): Lichtbrechungs-Kaustiken + arkaner Runenring + aufsteigende Luftblasen
    caustics: [],
    orbs: [],
    runes: [],
    // G (Wald): Blätterdach-Sonnenstrahlen + wandernde Glühwürmchen + 3D-taumelnde Blätter
    canopyRays: [],
    fireflies: [],
    leaves: [],
    // Farblos: Kristallsplitter
    dust: [],
    // Interaktive Lebens-Tap-Impulse
    impulses: []
  };

  // --- SCHWARZ (SUMPF): Volumetrischer Sumpfnebel, glänzende Gasblasen & Irrlichter ---
  if (has('B')) {
    const smokeN = Math.max(7, Math.round(12 * densityScale));
    for (let i = 0; i < smokeN; i++) {
      const layer = i % 3;
      world.smoke.push({
        x: Math.random() * w,
        y: h * (0.45 + Math.random() * 0.68),
        rx: Math.min(w, h) * (0.34 + Math.random() * 0.36),
        ry: Math.min(w, h) * (0.18 + Math.random() * 0.22),
        vx: (Math.random() - 0.5) * (0.18 + layer * 0.12),
        vy: -(0.08 + Math.random() * 0.18),
        color: layer === 0
          ? 'rgba(88, 28, 135, 0.26)'
          : layer === 1
            ? 'rgba(13, 148, 136, 0.14)'
            : 'rgba(24, 12, 42, 0.34)',
        phase: Math.random() * Math.PI * 2
      });
    }
    const bubN = Math.max(9, Math.round(17 * densityScale));
    for (let i = 0; i < bubN; i++) {
      world.bubbles.push({
        x: Math.random() * w,
        y: h * 0.38 + Math.random() * h * 0.72,
        r: 3.0 + Math.random() * 7.2,
        vy: -(0.24 + Math.random() * 0.46),
        popY: h * (0.16 + Math.random() * 0.48),
        phase: Math.random() * Math.PI * 2,
        wobbleSpeed: 0.04 + Math.random() * 0.04,
        hue: i % 3 === 0 ? '#2dd4bf' : i % 3 === 1 ? '#c084fc' : '#a855f7'
      });
    }
    const wispN = Math.max(5, Math.round(10 * densityScale));
    for (let i = 0; i < wispN; i++) {
      world.wisps.push({
        x: Math.random() * w,
        y: Math.random() * h,
        size: 1.5 + Math.random() * 2.5,
        vy: -(0.16 + Math.random() * 0.28),
        phase: Math.random() * Math.PI * 2,
        color: i % 2 === 0 ? '#c084fc' : '#34d399'
      });
    }
  }

  // --- ROT (GEBIRGE / VULKAN): Glühende Lava-Risse, Funken-Schweife & Vulkanasche ---
  if (has('R')) {
    const crackCount = Math.max(3, Math.round(5 * densityScale));
    for (let i = 0; i < crackCount; i++) {
      const pts = [];
      let cx = w * (0.08 + (i / crackCount) * 0.84 + (Math.random() - 0.5) * 0.08);
      let cy = h;
      pts.push({ x: cx, y: cy });
      const segs = 4 + Math.floor(Math.random() * 3);
      for (let s = 1; s <= segs; s++) {
        cx += (Math.random() - 0.5) * 34;
        cy -= (h * 0.24) / segs + Math.random() * 8;
        pts.push({ x: cx, y: cy });
      }
      world.cracks.push({ pts, phase: Math.random() * Math.PI * 2, width: 1.2 + Math.random() * 1.4 });
    }
    const smokeN = Math.max(5, Math.round(8 * densityScale));
    for (let i = 0; i < smokeN; i++) {
      world.smoke.push({
        x: Math.random() * w,
        y: h * 0.45 + Math.random() * h * 0.65,
        rx: Math.min(w, h) * (0.28 + Math.random() * 0.30),
        ry: Math.min(w, h) * (0.20 + Math.random() * 0.20),
        vx: (Math.random() - 0.5) * 0.35,
        vy: -(0.22 + Math.random() * 0.35),
        color: i % 2 === 0 ? 'rgba(185, 28, 28, 0.20)' : 'rgba(28, 12, 8, 0.34)',
        phase: Math.random() * Math.PI * 2
      });
    }
    const emberN = Math.max(18, Math.round(36 * densityScale));
    for (let i = 0; i < emberN; i++) {
      world.embers.push({
        x: Math.random() * w,
        y: Math.random() * h,
        size: 1.1 + Math.random() * 2.4,
        vy: -(0.95 + Math.random() * 2.1),
        vx: (Math.random() - 0.5) * 0.75,
        phase: Math.random() * Math.PI * 2,
        curl: 0.04 + Math.random() * 0.05,
        hot: i % 3 === 0
      });
    }
    const ashN = Math.max(8, Math.round(14 * densityScale));
    for (let i = 0; i < ashN; i++) {
      world.ashes.push({
        x: Math.random() * w,
        y: Math.random() * h,
        size: 1.4 + Math.random() * 2.6,
        vy: -(0.25 + Math.random() * 0.45),
        vx: (Math.random() - 0.5) * 0.4,
        rot: Math.random() * Math.PI * 2,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  // --- WEISS (EBENE / SONNENTEMPEL): Kathedralen-Strahlen, Gold-Bokeh & Lichtsterne ---
  if (has('W')) {
    for (let i = 0; i < 5; i++) {
      world.rays.push({
        x: w * (0.04 + i * 0.22),
        width: w * (0.11 + Math.random() * 0.11),
        phase: Math.random() * Math.PI * 2,
        speed: 0.010 + Math.random() * 0.010,
        tilt: w * (0.14 + Math.random() * 0.10)
      });
    }
    const dustN = Math.max(16, Math.round(28 * densityScale));
    for (let i = 0; i < dustN; i++) {
      world.goldDust.push({
        x: Math.random() * w,
        y: Math.random() * h,
        size: i % 5 === 0 ? 4.5 + Math.random() * 5.5 : 1.0 + Math.random() * 2.2,
        bokeh: i % 5 === 0,
        star: i % 4 === 1,
        vy: -(0.14 + Math.random() * 0.34),
        phase: Math.random() * Math.PI * 2,
        color: i % 3 === 0 ? '#ffffff' : '#fde68a'
      });
    }
  }

  // --- BLAU (INSEL / ARKANES MEER): Realistische Wasser-Kaustiken, Wellen & Runen ---
  if (has('U')) {
    const caustN = Math.max(4, Math.round(7 * densityScale));
    for (let i = 0; i < caustN; i++) {
      world.caustics.push({
        x: Math.random() * w,
        y: h * (0.12 + Math.random() * 0.72),
        rx: w * (0.16 + Math.random() * 0.18),
        ry: h * (0.05 + Math.random() * 0.07),
        phase: Math.random() * Math.PI * 2,
        speed: 0.015 + Math.random() * 0.015
      });
    }
    const orbN = Math.max(14, Math.round(24 * densityScale));
    for (let i = 0; i < orbN; i++) {
      world.orbs.push({
        x: Math.random() * w,
        y: Math.random() * h,
        size: 1.4 + Math.random() * 3.6,
        isBubble: i % 2 === 0,
        vx: (Math.random() - 0.3) * 0.32,
        vy: -(0.20 + Math.random() * 0.44),
        phase: Math.random() * Math.PI * 2,
        color: i % 2 === 0 ? '#38bdf8' : '#7dd3fc'
      });
    }
    world.runes.push({
      x: w * 0.5,
      y: h * 0.5,
      r: Math.min(w, h) * 0.34,
      rot: Math.random() * Math.PI * 2
    });
  }

  // --- GRÜN (WALD / URWALD): Blätterdach-Licht, echte Glühwürmchen & 3D-Blätter ---
  if (has('G')) {
    for (let i = 0; i < 3; i++) {
      world.canopyRays.push({
        x: w * (0.15 + i * 0.32),
        width: w * (0.13 + Math.random() * 0.08),
        phase: Math.random() * Math.PI * 2
      });
    }
    const ffN = Math.max(14, Math.round(24 * densityScale));
    for (let i = 0; i < ffN; i++) {
      world.fireflies.push({
        x: Math.random() * w,
        y: Math.random() * h,
        size: 1.3 + Math.random() * 2.2,
        angle: Math.random() * Math.PI * 2,
        speed: 0.28 + Math.random() * 0.45,
        phase: Math.random() * Math.PI * 2,
        pulseSpeed: 0.025 + Math.random() * 0.03,
        color: i % 2 === 0 ? '#d9f99d' : '#4ade80'
      });
    }
    const leafN = Math.max(6, Math.round(11 * densityScale));
    for (let i = 0; i < leafN; i++) {
      world.leaves.push({
        x: Math.random() * w,
        y: Math.random() * h,
        size: 5.5 + Math.random() * 5.5,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.025,
        tumble: Math.random() * Math.PI * 2,
        tumbleSpeed: 0.03 + Math.random() * 0.03,
        vy: 0.22 + Math.random() * 0.38,
        phase: Math.random() * Math.PI * 2,
        color: i % 3 === 0 ? '#4ade80' : i % 3 === 1 ? '#84cc16' : '#22c55e'
      });
    }
  }

  // --- FARBLOS (ÖDNIS): Kristalline Splitter ---
  if (cols.length === 0) {
    for (let i = 0; i < 22; i++) {
      world.dust.push({
        x: Math.random() * w,
        y: Math.random() * h,
        size: 1.5 + Math.random() * 3.0,
        vy: -(0.18 + Math.random() * 0.32),
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.03,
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

  const has = (c) => world.colors.includes(c);

  // 1) WEISS (EBENE): Kathedralen-Sonnenstrahlen (additiv weich)
  if (has('W') && world.rays.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const crown = ctx.createRadialGradient(w * 0.5, 0, 0, w * 0.5, 0, h * 0.65);
    crown.addColorStop(0, 'rgba(254, 243, 199, 0.16)');
    crown.addColorStop(0.5, 'rgba(212, 168, 83, 0.06)');
    crown.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = crown;
    ctx.fillRect(0, 0, w, h * 0.65);

    for (const ray of world.rays) {
      ray.phase += ray.speed * dt;
      const sway = Math.sin(ray.phase * 0.7) * 18;
      const alpha = 0.05 + 0.045 * (0.5 + 0.5 * Math.sin(ray.phase));
      const grad = ctx.createLinearGradient(ray.x + sway, 0, ray.x + ray.tilt + sway, h * 0.92);
      grad.addColorStop(0, `rgba(254, 249, 195, ${alpha})`);
      grad.addColorStop(0.55, `rgba(245, 208, 138, ${alpha * 0.42})`);
      grad.addColorStop(1, 'rgba(212, 168, 83, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(ray.x - ray.width * 0.32 + sway, 0);
      ctx.lineTo(ray.x + ray.width * 0.32 + sway, 0);
      ctx.lineTo(ray.x + ray.width * 0.95 + ray.tilt + sway, h);
      ctx.lineTo(ray.x - ray.width * 0.15 + ray.tilt + sway, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 2) GRÜN (WALD): Sanfte Smaragd-Lichtstrahlen durchs Blätterdach
  if (has('G') && world.canopyRays.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const ray of world.canopyRays) {
      ray.phase += 0.009 * dt;
      const alpha = 0.035 + 0.03 * (0.5 + 0.5 * Math.sin(ray.phase));
      const grad = ctx.createLinearGradient(ray.x, 0, ray.x + w * 0.12, h * 0.85);
      grad.addColorStop(0, `rgba(163, 230, 53, ${alpha})`);
      grad.addColorStop(0.6, `rgba(34, 197, 94, ${alpha * 0.4})`);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(ray.x - ray.width * 0.25, 0);
      ctx.lineTo(ray.x + ray.width * 0.25, 0);
      ctx.lineTo(ray.x + ray.width * 0.8 + w * 0.1, h);
      ctx.lineTo(ray.x - ray.width * 0.1 + w * 0.1, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 3) BLAU (INSEL): Realistische Unterwasser-Kaustiken + schäumende Wellen + Runenring
  if (has('U')) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const c of world.caustics) {
      c.phase += c.speed * dt;
      const cx = c.x + Math.sin(c.phase) * 26;
      const cy = c.y + Math.cos(c.phase * 0.8) * 12;
      const alpha = 0.05 + 0.05 * (0.5 + 0.5 * Math.sin(c.phase * 1.4));
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, c.ry / c.rx);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, c.rx);
      g.addColorStop(0, `rgba(125, 211, 252, ${alpha})`);
      g.addColorStop(0.6, `rgba(56, 189, 248, ${alpha * 0.4})`);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, c.rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Feiner rotierender arkaner Runenring
    for (const rune of world.runes) {
      rune.rot += 0.0028 * dt;
      const pulse = 0.07 + 0.04 * Math.sin(world.t * 1.6);
      ctx.save();
      ctx.translate(rune.x, rune.y);
      ctx.rotate(rune.rot);
      ctx.strokeStyle = `rgba(125, 211, 252, ${pulse})`;
      ctx.lineWidth = 1;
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
    ctx.restore();

    // Mehrschichtige Ozeanwellen mit leuchtendem Wellenkamm
    for (let layer = 0; layer < 3; layer++) {
      const baseY = h * (0.74 + layer * 0.08);
      const amp = 6 + layer * 3.5;
      const freq = 0.015 - layer * 0.003;
      const speed = (layer % 2 === 0 ? 1.35 : -0.95) * world.t;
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
        ? 'rgba(56, 189, 248, 0.09)'
        : layer === 1
          ? 'rgba(37, 99, 235, 0.13)'
          : 'rgba(14, 116, 144, 0.16)';
      ctx.fill();

      // Glänzender Wellenkamm
      ctx.beginPath();
      crestPts.forEach(([x, y], idx) => idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
      ctx.strokeStyle = layer === 0 ? 'rgba(186, 230, 253, 0.28)' : 'rgba(125, 211, 252, 0.18)';
      ctx.lineWidth = layer === 0 ? 1.4 : 1;
      ctx.stroke();
    }
  }

  // 4) SCHWARZ (SUMPF): Tiefes giftiges Moor-Leuchten am Boden
  if (has('B')) {
    const bogPulse = 0.18 + 0.06 * Math.sin(world.t * 1.7);
    const bog = ctx.createLinearGradient(0, h, 0, h * 0.52);
    bog.addColorStop(0, `rgba(107, 33, 168, ${bogPulse})`);
    bog.addColorStop(0.45, `rgba(13, 148, 136, ${bogPulse * 0.42})`);
    bog.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = bog;
    ctx.fillRect(0, h * 0.5, w, h * 0.5);
  }

  // 5) ROT (GEBIRGE): Lebendiges Magma-Glühen + pulsierende Lava-Risse am Boden
  if (has('R')) {
    const pulse = 0.26 + 0.09 * Math.sin(world.t * 2.5);
    const lava = ctx.createLinearGradient(0, h, 0, h * 0.42);
    lava.addColorStop(0, `rgba(249, 115, 22, ${pulse})`);
    lava.addColorStop(0.28, `rgba(220, 38, 38, ${pulse * 0.65})`);
    lava.addColorStop(0.65, `rgba(127, 29, 29, ${pulse * 0.28})`);
    lava.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = lava;
    ctx.fillRect(0, h * 0.40, w, h * 0.60);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const crack of world.cracks) {
      const glow = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(world.t * 2.8 + crack.phase));
      ctx.beginPath();
      crack.pts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
      ctx.strokeStyle = `rgba(251, 146, 60, ${glow * 0.55})`;
      ctx.lineWidth = crack.width * 3.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();

      ctx.strokeStyle = `rgba(254, 240, 138, ${glow * 0.85})`;
      ctx.lineWidth = crack.width;
      ctx.stroke();
    }
    ctx.restore();
  }

  // 6) VOLUMETRISCHER RAUCH & NEBELSCHWADEN (Sumpf & Gebirge)
  for (const s of world.smoke) {
    s.phase += 0.011 * dt;
    s.x += (s.vx + Math.sin(s.phase) * 0.22) * dt;
    s.y += s.vy * dt;
    if (s.y + s.ry < -30) {
      s.y = h + s.ry * 0.85;
      s.x = Math.random() * w;
    }
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.scale(1, s.ry / s.rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s.rx);
    g.addColorStop(0, s.color);
    g.addColorStop(0.55, s.color.replace(/[\d.]+\)$/, '0.07)'));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, s.rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 7) SCHWARZ (SUMPF): Realistische glänzende Sumpfblasen + Doppel-Ringe + Spritzer + Irrlichter
  if (has('B')) {
    for (const b of world.bubbles) {
      b.phase += b.wobbleSpeed * dt;
      b.y += b.vy * dt;
      b.x += Math.sin(b.phase) * 0.36 * dt;

      if (b.y <= b.popY) {
        // Doppelter Aufplatz-Ring + kleine Spritzer
        world.pops.push({ x: b.x, y: b.y, r: b.r * 0.85, alpha: 0.85, color: b.hue, speed: 0.55 });
        world.pops.push({ x: b.x, y: b.y, r: b.r * 0.4, alpha: 0.55, color: '#ffffff', speed: 0.32 });
        const dropCount = 4 + Math.floor(Math.random() * 3);
        for (let d = 0; d < dropCount; d++) {
          const a = (Math.PI * 2 * d) / dropCount + Math.random() * 0.4;
          const sp = 0.7 + Math.random() * 1.4;
          world.splashes.push({
            x: b.x, y: b.y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp - 0.6,
            r: 0.9 + Math.random() * 1.3,
            life: 1,
            color: b.hue
          });
        }
        b.y = h + 14 + Math.random() * 30;
        b.x = Math.random() * w;
        b.popY = h * (0.16 + Math.random() * 0.48);
        continue;
      }

      const squish = 1 + Math.sin(b.phase * 2.1) * 0.09;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(squish, 1 / squish);

      // Durchscheinender Blasen-Körper mit Rand-Schimmer
      const bg = ctx.createRadialGradient(-b.r * 0.25, -b.r * 0.25, b.r * 0.1, 0, 0, b.r);
      bg.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
      bg.addColorStop(0.55, 'rgba(15, 10, 26, 0.30)');
      bg.addColorStop(0.86, b.hue === '#2dd4bf' ? 'rgba(45, 212, 191, 0.46)' : 'rgba(192, 132, 252, 0.48)');
      bg.addColorStop(1, 'rgba(255, 255, 255, 0.18)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, Math.PI * 2);
      ctx.fill();

      // Gebogener Glanz-Reflex (Halbmond oben links)
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = Math.max(0.9, b.r * 0.16);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, b.r * 0.68, Math.PI * 1.12, Math.PI * 1.48);
      ctx.stroke();

      // Kleiner Gegenlicht-Reflex unten rechts
      ctx.fillStyle = b.hue;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.arc(b.r * 0.36, b.r * 0.36, Math.max(0.7, b.r * 0.16), 0, Math.PI * 2);
      ctx.fill();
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
      ctx.lineWidth = 1.1;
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
      sp.life -= 0.045 * dt;
      if (sp.life <= 0) { world.splashes.splice(i, 1); continue; }
      ctx.globalAlpha = sp.life * 0.8;
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r * sp.life, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const wp of world.wisps) {
      wp.phase += 0.03 * dt;
      wp.y += wp.vy * dt;
      wp.x += Math.sin(wp.phase) * 0.5 * dt;
      if (wp.y < -12) { wp.y = h + 12; wp.x = Math.random() * w; }
      const g = ctx.createRadialGradient(wp.x, wp.y, 0, wp.x, wp.y, wp.size * 5);
      g.addColorStop(0, wp.color);
      g.addColorStop(0.35, wp.color === '#34d399' ? 'rgba(52, 211, 153, 0.32)' : 'rgba(192, 132, 252, 0.32)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.45 + 0.45 * Math.sin(wp.phase * 1.5);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(wp.x, wp.y, wp.size * 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 8) ROT (GEBIRGE): Realistische Kometen-Feuerfunken (additiv) & glimmende Asche
  if (has('R')) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const e of world.embers) {
      e.phase += e.curl * dt;
      const swayX = Math.sin(e.phase) * 1.25 + Math.cos(e.phase * 0.5) * 0.5;
      const vxStep = (e.vx + swayX) * dt;
      const vyStep = e.vy * dt;
      e.x += vxStep;
      e.y += vyStep;
      if (e.y < -14) { e.y = h + 8; e.x = Math.random() * w; }
      if (e.x < -14) e.x = w + 8;
      if (e.x > w + 14) e.x = -8;

      const flicker = 0.48 + 0.52 * Math.sin(e.phase * 2.8);
      const tailX = e.x - vxStep * 4.2;
      const tailY = e.y - vyStep * 4.2;

      // Glühender Funkenschweif
      const grad = ctx.createLinearGradient(e.x, e.y, tailX, tailY);
      grad.addColorStop(0, e.hot ? `rgba(254, 249, 195, ${flicker})` : `rgba(251, 146, 60, ${flicker})`);
      grad.addColorStop(0.45, `rgba(239, 68, 68, ${flicker * 0.65})`);
      grad.addColorStop(1, 'rgba(185, 28, 28, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = e.size * 1.15;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();

      // Heißer Funken-Kern
      ctx.fillStyle = e.hot ? '#ffffff' : '#fde047';
      ctx.globalAlpha = flicker;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.size * 0.62, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    for (const a of world.ashes) {
      a.phase += 0.025 * dt;
      a.rot += 0.03 * dt;
      a.x += (a.vx + Math.sin(a.phase) * 0.45) * dt;
      a.y += a.vy * dt;
      if (a.y < -8) { a.y = h + 8; a.x = Math.random() * w; }
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(a.rot);
      ctx.globalAlpha = 0.38;
      ctx.fillStyle = '#451a03';
      ctx.fillRect(-a.size * 0.5, -a.size * 0.25, a.size, a.size * 0.5);
      ctx.restore();
    }
  }

  // 9) WEISS (EBENE): Weiches Gold-Bokeh & funkelnde 4-Zack-Lichtsterne
  if (has('W')) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const g of world.goldDust) {
      g.phase += 0.028 * dt;
      g.y += g.vy * dt;
      g.x += Math.sin(g.phase) * 0.28 * dt;
      if (g.y < -12) { g.y = h + 10; g.x = Math.random() * w; }
      const twinkle = 0.30 + 0.70 * Math.abs(Math.sin(g.phase));

      if (g.bokeh) {
        const bg = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, g.size);
        bg.addColorStop(0, `rgba(254, 243, 199, ${twinkle * 0.30})`);
        bg.addColorStop(0.7, `rgba(212, 168, 83, ${twinkle * 0.14})`);
        bg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(g.x, g.y, g.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (g.star) {
        const arm = g.size * 3.1 * twinkle;
        ctx.strokeStyle = `rgba(255, 251, 235, ${twinkle * 0.85})`;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(g.x - arm, g.y); ctx.lineTo(g.x + arm, g.y);
        ctx.moveTo(g.x, g.y - arm); ctx.lineTo(g.x, g.y + arm);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = twinkle;
        ctx.beginPath();
        ctx.arc(g.x, g.y, g.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = twinkle * 0.85;
        ctx.fillStyle = g.color;
        ctx.beginPath();
        ctx.arc(g.x, g.y, g.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // 10) BLAU (INSEL): Glänzende Luft-/Mana-Blasen & leuchtende Äther-Orbs
  if (has('U')) {
    for (const o of world.orbs) {
      o.phase += 0.03 * dt;
      o.x += (o.vx + Math.sin(o.phase) * 0.25) * dt;
      o.y += o.vy * dt;
      if (o.y < -10) { o.y = h + 10; o.x = Math.random() * w; }
      if (o.x > w + 10) o.x = -10;
      if (o.x < -10) o.x = w + 10;

      if (o.isBubble) {
        ctx.save();
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.size, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(o.x - o.size * 0.3, o.y - o.size * 0.3, Math.max(0.6, o.size * 0.25), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const glow = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(o.phase * 1.5));
        const g = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.size * 3.5);
        g.addColorStop(0, `rgba(224, 242, 254, ${glow})`);
        g.addColorStop(0.4, `rgba(56, 189, 248, ${glow * 0.45})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.size * 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // 11) GRÜN (WALD): Organisch wandernde Glühwürmchen & 3D-taumelnde Blätter
  if (has('G')) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const f of world.fireflies) {
      f.phase += f.pulseSpeed * dt;
      f.angle += Math.sin(f.phase * 0.9) * 0.055 * dt;
      f.x += Math.cos(f.angle) * f.speed * dt;
      f.y += (Math.sin(f.angle) * f.speed - 0.08) * dt;
      if (f.y < -10) f.y = h + 10;
      if (f.y > h + 10) f.y = -10;
      if (f.x < -10) f.x = w + 10;
      if (f.x > w + 10) f.x = -10;

      const glow = 0.18 + 0.82 * Math.pow(0.5 + 0.5 * Math.sin(f.phase * 1.8), 1.6);
      const rad = f.size * (3.2 + glow * 2.4);
      const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, rad);
      g.addColorStop(0, `rgba(255, 255, 240, ${glow})`);
      g.addColorStop(0.32, f.color === '#d9f99d' ? `rgba(217, 249, 157, ${glow * 0.65})` : `rgba(74, 222, 128, ${glow * 0.55})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(f.x, f.y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    for (const lf of world.leaves) {
      lf.phase += 0.024 * dt;
      lf.rot += lf.rotSpeed * dt;
      lf.tumble += lf.tumbleSpeed * dt;
      lf.y += lf.vy * dt;
      lf.x += Math.sin(lf.phase) * 0.72 * dt;
      if (lf.y > h + 16) { lf.y = -14; lf.x = Math.random() * w; }

      const scaleY = 0.28 + 0.72 * Math.abs(Math.cos(lf.tumble));
      ctx.save();
      ctx.translate(lf.x, lf.y);
      ctx.rotate(lf.rot);
      ctx.scale(1, scaleY);
      ctx.globalAlpha = 0.62;
      ctx.fillStyle = lf.color;
      ctx.beginPath();
      ctx.moveTo(-lf.size, 0);
      ctx.quadraticCurveTo(0, -lf.size * 0.7, lf.size, 0);
      ctx.quadraticCurveTo(0, lf.size * 0.7, -lf.size, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(220, 252, 231, 0.55)';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(-lf.size * 0.85, 0);
      ctx.lineTo(lf.size * 0.85, 0);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 12) FARBLOS (ÖDNIS): Kristalline Splitter
  for (const d of world.dust) {
    d.phase += 0.024 * dt;
    d.rot += d.rotSpeed * dt;
    d.y += d.vy * dt;
    if (d.y < -10) { d.y = h + 10; d.x = Math.random() * w; }
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.rot);
    ctx.globalAlpha = 0.28 + 0.45 * Math.abs(Math.sin(d.phase));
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
      imp.vx *= 0.96;
      imp.vy *= 0.96;
      imp.life -= imp.decay * dt;
      if (imp.life <= 0) { world.impulses.splice(i, 1); continue; }
      const g = ctx.createRadialGradient(imp.x, imp.y, 0, imp.x, imp.y, imp.size * 3);
      g.addColorStop(0, imp.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = Math.max(0, imp.life);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(imp.x, imp.y, imp.size * 3, 0, Math.PI * 2);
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
  const world = canvasWorlds.get(`player-${idx}`);
  if (!world) return;
  const originX = delta > 0 ? world.width * 0.78 : world.width * 0.22;
  const originY = world.height * 0.5;
  const color = delta > 0 ? '#6ee7b7' : '#f87171';
  const count = Math.abs(delta) >= 5 ? 16 : 9;
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 1.2 + Math.random() * 3.2;
    world.impulses.push({
      x: originX + (Math.random() - 0.5) * 28,
      y: originY + (Math.random() - 0.5) * 44,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      size: 2.0 + Math.random() * 2.6,
      life: 0.9,
      decay: 0.032 + Math.random() * 0.02,
      color
    });
  }
}

function triggerDiceBurst(color = '#f0cf85', count = 36) {
  const canvas = document.getElementById('tabletop-fx-canvas');
  if (!canvas) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cx = (canvas.width / dpr) / 2;
  const cy = (canvas.height / dpr) * 0.44;
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3;
    const speed = 2.0 + Math.random() * 4.8;
    diceBurstParticles.push({
      x: cx,
      y: cy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.9,
      size: 2.4 + Math.random() * 3.4,
      life: 1,
      decay: 0.017 + Math.random() * 0.015,
      color
    });
  }
}

function syncAndDrawCanvas(canvas, key, colors, dt, includeBurst = false) {
  if (!canvas) return;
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
        ...world, colors: [], smoke: [], bubbles: [], pops: [], splashes: [], wisps: [],
        cracks: [], embers: [], ashes: [], rays: [], goldDust: [], caustics: [], orbs: [], runes: [],
        canopyRays: [], fireflies: [], leaves: [], dust: [], impulses: []
      };
      drawManaWorld(ctx, emptyWorld, dt, true);
    }
    return;
  }

  drawManaWorld(ctx, world, dt, includeBurst);
}

function startTabletopFxLoop() {
  stopTabletopFxLoop();
  fxLastTime = 0;

  const tick = (ts) => {
    if (!tabletopState.open) return;
    const dt = fxLastTime ? Math.min(2, (ts - fxLastTime) / 16.67) : 1;
    fxLastTime = ts;

    // Hintergrund-Canvas (im Würfel-Modus: volle Magic-Land-FX des gewählten Würfel-Themes)
    const bgCanvas = document.getElementById('tabletop-fx-canvas');
    if (bgCanvas) {
      if (tabletopState.mode === 'dice') {
        syncAndDrawCanvas(bgCanvas, 'bg-dice', getDiceStageColors(), dt, true);
      } else {
        const ctx = bgCanvas.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);
      }
    }

    // Im Lebenspunkte-Modus: Jeder Spieler bekommt SEINE EIGENE lebendige Mana-Land-Welt!
    if (tabletopState.mode === 'life') {
      for (let i = 0; i < tabletopState.playerCount; i++) {
        const pCanvas = document.getElementById(`tt-player-canvas-${i}`);
        if (pCanvas) {
          syncAndDrawCanvas(pCanvas, `player-${i}`, tabletopState.players[i].colors, dt, false);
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
    tabletopState.players[0].commanderImage = cmd.image || '';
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
    p.delta = 0;
    const dEl = document.getElementById(`tt-life-delta-${idx}`);
    if (dEl) {
      dEl.textContent = '';
      dEl.className = 'h-5 text-sm font-bold tabular-nums opacity-0';
    }
  }, 1500);
}

function adjustPlayerCounter(idx, field, delta) {
  const p = tabletopState.players[idx];
  if (!p) return;
  p[field] = Math.max(0, (p[field] || 0) + delta);
  renderTabletop();
}

function togglePlayerExtras(idx) {
  tabletopState.expandedPlayerExtras = tabletopState.expandedPlayerExtras === idx ? null : idx;
  renderTabletop();
}

function resetTabletopGame() {
  tabletopState.players.forEach((p, i) => {
    p.life = 40;
    p.cmdDmg = 0;
    p.poison = 0;
    p.tax = 0;
    p.delta = 0;
    clearTimeout(playerDeltaTimers[i]);
  });
  tabletopState.expandedPlayerExtras = null;
  tabletopState.highRollResults = null;
  renderTabletop();
  showToast('Alle Spieler auf 40 Leben zurückgesetzt');
}

// ==========================================
// SPIELER-SETUP-SHEET (FARBEN & OPTIONALER COMMANDER PRO SPIELER)
// ==========================================
function openTabletopPlayerModal(idx) {
  const modal = document.getElementById('tabletop-player-modal');
  if (!modal || !tabletopState.players[idx]) return;
  tabletopState.editingPlayerIdx = idx;
  renderTabletopPlayerModal();
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeTabletopPlayerModal() {
  tabletopState.editingPlayerIdx = null;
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

function selectTabletopPlayerCommander(cardId) {
  const idx = tabletopState.editingPlayerIdx;
  const p = tabletopState.players[idx];
  if (!p) return;

  if (!cardId) {
    p.commanderId = null;
    p.commanderName = '';
    p.commanderImage = '';
    renderTabletopPlayerModal();
    renderTabletop();
    return;
  }

  const card = typeof getCardById === 'function' ? getCardById(cardId) : null;
  if (!card) return;
  p.commanderId = card.id;
  p.commanderName = card.name;
  p.commanderImage = card.image || '';
  p.name = card.name.split(',')[0];
  p.colors = Array.isArray(card.color_identity) ? [...card.color_identity] : [];
  canvasWorlds.delete(`player-${idx}`);
  if (idx === 0) canvasWorlds.delete('bg-dice');
  renderTabletopPlayerModal();
  renderTabletop();
}

function renderTabletopPlayerModal() {
  const idx = tabletopState.editingPlayerIdx;
  const p = tabletopState.players[idx];
  const body = document.getElementById('tabletop-player-modal-body');
  if (!p || !body) return;

  const comboLabel = getColorComboLabel(p.colors);
  const allCmds = (typeof state !== 'undefined' && Array.isArray(state.collection))
    ? state.collection.filter(c => typeof isLegalCommander === 'function' && isLegalCommander(c))
        .sort((a, b) => a.name.localeCompare(b.name))
    : [];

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
        Wähle eine oder mehrere Farben – die Effekte mischen sich live (z. B. Sumpf-Blasen + Gebirgs-Funken oder Ebene-Sonnenstrahlen + Feuer).
      </p>
    </div>

    <div class="space-y-2 pt-2 border-t border-white/[0.08]">
      <div class="flex items-center justify-between">
        <span class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Commander (optional)</span>
        ${p.commanderId ? `<button onclick="selectTabletopPlayerCommander(null)" class="text-[10px] text-zinc-400 hover:text-zinc-200">Entfernen</button>` : ''}
      </div>
      ${allCmds.length === 0
        ? `<p class="text-[11px] text-zinc-500">Keine legendären Kreaturen in deiner Sammlung geladen.</p>`
        : `<div class="max-h-44 overflow-y-auto space-y-1.5 pr-0.5">
            ${allCmds.map(cmd => {
              const selected = p.commanderId === cmd.id;
              return `
                <button onclick="selectTabletopPlayerCommander('${escapeAttr(cmd.id)}')" class="w-full text-left rounded-xl px-2.5 py-2 border flex items-center gap-2.5 active:scale-[0.99] transition ${
                  selected ? 'bg-gold-400/15 border-gold-400/50 text-white' : 'bg-obsidian-950 border-white/[0.08] text-zinc-200 hover:border-white/20'
                }">
                  <img src="${escapeAttr(cmd.image)}" alt="" onerror="this.src='https://placehold.co/44x62/13151c/a1a1aa?text=CMD'" class="w-7 h-10 rounded object-cover shrink-0 bg-obsidian-900" />
                  <div class="min-w-0 flex-1">
                    <p class="text-xs font-semibold truncate">${escapeHtml(cmd.name)}</p>
                    <div class="flex items-center gap-1 mt-0.5">${renderIdentityPips(cmd.color_identity)}</div>
                  </div>
                  ${selected ? '<span class="text-[10px] font-bold text-gold-300 shrink-0">Aktiv</span>' : ''}
                </button>
              `;
            }).join('')}
          </div>`}
    </div>

    <button onclick="closeTabletopPlayerModal()" class="w-full py-2.5 rounded-xl bg-zinc-100 text-obsidian-950 text-xs font-bold active:scale-[0.99] transition">
      Fertig
    </button>
  `;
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
    const safeUrl = String(p0.commanderImage || '').replace(/'/g, '%27').replace(/"/g, '%22');
    artEl.style.backgroundImage = tabletopState.mode === 'dice' && isCommanderTheme && safeUrl ? `url('${safeUrl}')` : 'none';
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
      const dangerLife = p.life <= 10;
      const dangerCmd = p.cmdDmg >= 15;
      const dangerPoison = p.poison >= 7;
      const safeImg = String(p.commanderImage || '').replace(/'/g, '%27').replace(/"/g, '%22');
      const manaBg = buildPlayerManaBackground(p.colors);
      const landSummary = getColorComboLabel(p.colors);

      const tapVariant = isFs ? (count === 4 ? 'is-compact' : 'is-fullscreen') : (count === 4 ? 'is-compact' : '');
      const lifeSizeClass = isFs
        ? (count === 1 ? 'text-[116px] sm:text-[138px]' : count === 2 ? 'text-[92px] sm:text-[112px]' : 'text-[66px] sm:text-[78px]')
        : (count === 1 ? 'text-8xl' : count === 4 ? 'text-5xl' : 'text-7xl');

      return `
        <div id="tt-player-card-${idx}" class="relative ${isFs ? 'rounded-none border-0 h-full min-h-0' : `rounded-2xl border ${dangerLife ? 'border-red-500/55' : 'border-white/15'} min-h-[225px] ${count === 1 ? 'min-h-[410px]' : ''}`} bg-obsidian-950 flex flex-col justify-between overflow-hidden isolate ${shouldRotate ? 'rotate-180' : ''}">
          <!-- Pro-Spieler Commander-Artwork + Mana-Farb-Atmosphäre + HiDPI Shader-Canvas -->
          ${safeImg ? `<div class="absolute inset-[-18px] bg-cover bg-center pointer-events-none" style="background-image: url('${safeImg}'); filter: blur(22px) brightness(0.30) saturate(1.25); z-index: -4;"></div>` : ''}
          <div class="absolute inset-0 pointer-events-none" style="background: ${manaBg}; z-index: -3;"></div>
          <canvas id="tt-player-canvas-${idx}" class="absolute inset-0 w-full h-full pointer-events-none" style="z-index: -2;"></canvas>
          <div class="absolute inset-0 pointer-events-none" style="background: radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0.06) 0%, rgba(6,8,12,0.58) 100%); z-index: -1;"></div>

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
            <button onclick="openTabletopPlayerModal(${idx})" class="pointer-events-auto flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-black/50 backdrop-blur-md border border-white/15 hover:border-gold-400/50 active:scale-95 transition min-w-0 max-w-[66%]">
              <span class="flex items-center gap-0.5 shrink-0">${renderIdentityPips(p.colors)}</span>
              <span class="text-xs font-semibold text-zinc-100 truncate">${escapeHtml(p.name)}</span>
            </button>
            <button onclick="togglePlayerExtras(${idx})" class="pointer-events-auto px-2.5 py-1.5 rounded-xl bg-black/50 backdrop-blur-md border border-white/12 text-[11px] font-semibold text-zinc-200 active:scale-95 shrink-0">
              ${p.cmdDmg > 0 || p.poison > 0 || p.tax > 0 ? `CMD ${p.cmdDmg} · G ${p.poison}` : 'Details ▾'}
            </button>
          </div>

          <!-- Zentrale riesige Lebenspunkte (klickdurchlässig auf die großen -/+ Hälften!) -->
          <div class="relative z-10 flex flex-col items-center justify-center pointer-events-none my-auto py-2">
            <div id="tt-life-val-${idx}" class="df-life-total ${lifeSizeClass} font-extrabold ${dangerLife ? 'text-red-400' : 'text-white'}">
              ${p.life}
            </div>
            <div id="tt-life-delta-${idx}" class="h-5 text-sm font-bold tabular-nums mt-1 ${p.delta > 0 ? 'text-emerald-300 opacity-100' : p.delta < 0 ? 'text-red-300 opacity-100' : 'opacity-0'}">
              ${p.delta > 0 ? `+${p.delta}` : p.delta < 0 ? `${p.delta}` : ''}
            </div>
          </div>

          <!-- Footer: saubere -5 / +5 Schnell-Pills & Land-Label (oder CMD/Gift/Tax Extras) -->
          <div class="relative z-10 ${isFs ? 'px-4 pb-4' : 'px-3 pb-2.5'} pointer-events-none">
            ${isExpanded ? `
              <div class="pointer-events-auto grid grid-cols-3 gap-1.5 pt-2 border-t border-white/12 text-center">
                <div class="rounded-lg bg-black/65 backdrop-blur-sm border ${dangerCmd ? 'border-amber-400/50' : 'border-white/10'} p-1.5 space-y-1">
                  <p class="text-[9px] uppercase tracking-wider text-zinc-400">CMD-Dmg</p>
                  <div class="flex items-center justify-between gap-1">
                    <button onclick="adjustPlayerCounter(${idx}, 'cmdDmg', -1)" class="w-6 h-6 rounded bg-white/10 text-xs font-bold">−</button>
                    <span class="text-xs font-bold tabular-nums ${dangerCmd ? 'text-amber-300' : 'text-zinc-100'}">${p.cmdDmg}</span>
                    <button onclick="adjustPlayerCounter(${idx}, 'cmdDmg', 1)" class="w-6 h-6 rounded bg-white/10 text-xs font-bold">+</button>
                  </div>
                </div>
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
      // Edge-to-Edge Vollbild mit zentralem schwebenden DeckForge Hub-Orb
      const hubPos = count === 1 ? 'bottom-6 left-1/2 -translate-x-1/2' : 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2';
      const hubMenuHtml = tabletopState.fullscreenMenuOpen ? `
        <div class="fixed inset-0 z-30 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4" onclick="if(event.target===this) toggleFullscreenHub()">
          <div class="w-full max-w-xs rounded-2xl bg-obsidian-900/95 border border-gold-400/35 p-4 space-y-3 shadow-2xl">
            <div class="flex items-center justify-between">
              <p class="text-xs font-bold text-gold-300 uppercase tracking-wider">Spieltisch-Menü</p>
              <button onclick="toggleFullscreenHub()" class="w-7 h-7 rounded-lg bg-white/10 text-zinc-200 text-xs">✕</button>
            </div>
            <div class="grid grid-cols-3 gap-1.5">
              ${[1, 2, 4].map(n => `
                <button onclick="setTabletopPlayerCount(${n})" class="py-2 rounded-xl border text-xs font-semibold ${
                  count === n ? 'bg-zinc-100 border-zinc-100 text-obsidian-950' : 'bg-black/45 border-white/12 text-zinc-200'
                }">${n === 1 ? 'Solo' : `${n} Sp.`}</button>
              `).join('')}
            </div>
            <div class="grid grid-cols-2 gap-1.5">
              <button onclick="resetTabletopGame(); toggleFullscreenHub();" class="py-2 rounded-xl bg-black/50 border border-white/12 text-xs font-semibold text-zinc-100 active:scale-95">Reset 40</button>
              <button onclick="setTabletopMode('dice')" class="py-2 rounded-xl bg-gold-400/18 border border-gold-400/45 text-xs font-semibold text-gold-200 active:scale-95">3D-Würfel</button>
              <button onclick="toggleTabletopFlip()" class="py-2 rounded-xl bg-black/50 border border-white/12 text-xs font-semibold text-zinc-200 active:scale-95">↻ Gegenüber: ${tabletopState.flipTop ? 'An' : 'Aus'}</button>
              <button onclick="toggleTabletopFx()" class="py-2 rounded-xl bg-black/50 border border-white/12 text-xs font-semibold text-zinc-200 active:scale-95">FX: ${tabletopState.fxEnabled ? 'An' : 'Aus'}</button>
              <button onclick="toggleTabletopSound()" class="py-2 rounded-xl bg-black/50 border border-white/12 text-xs font-semibold text-zinc-200 active:scale-95">Ton: ${tabletopState.soundEnabled ? 'An' : 'Aus'}</button>
              <button onclick="toggleTabletopWakeLock()" class="py-2 rounded-xl bg-black/50 border border-white/12 text-xs font-semibold text-zinc-200 active:scale-95">Wach: ${tabletopState.wakeLockEnabled ? 'An' : 'Aus'}</button>
            </div>
            <button onclick="toggleTabletopFullscreen()" class="w-full py-2.5 rounded-xl bg-zinc-100 text-obsidian-950 text-xs font-bold active:scale-[0.99]">
              Vollbild beenden
            </button>
          </div>
        </div>
      ` : '';

      content.innerHTML = `
        <div class="grid ${gridClass} gap-[2px] bg-black/90 flex-1 h-full w-full">
          ${playersHtml}
        </div>
        <button onclick="toggleFullscreenHub()" aria-label="Spieltisch-Menü" class="df-fs-orb absolute ${hubPos} z-20">
          <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 2L3.5 7v10L12 22l8.5-5V7L12 2z"/>
            <circle cx="12" cy="12" r="2.6" fill="currentColor"/>
          </svg>
        </button>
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
          <div class="flex items-center gap-1.5">
            ${count > 1 ? `
              <button onclick="toggleTabletopFlip()" class="px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition ${
                tabletopState.flipTop ? 'bg-gold-400/20 border-gold-400/40 text-gold-300' : 'bg-black/45 border-white/15 text-zinc-300'
              }">↻ Gegenüber</button>
            ` : ''}
            <button onclick="resetTabletopGame()" class="px-2.5 py-1 rounded-lg bg-black/45 border border-white/15 text-[11px] font-semibold text-zinc-200 active:scale-95">Reset 40</button>
            <button onclick="toggleTabletopFullscreen()" class="px-2.5 py-1 rounded-lg bg-gold-400/20 border border-gold-400/45 text-[11px] font-semibold text-gold-200 active:scale-95">⛶ Vollbild</button>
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
