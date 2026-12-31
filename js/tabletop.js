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

function setDiceStageTheme(themeKey) {
  tabletopState.diceStageTheme = themeKey;
  canvasWorlds.delete('bg-dice');
  renderTabletop();
}

const playerDeltaTimers = [null, null, null, null];
let wakeLockSentinel = null;

// ==========================================
// EPISCHE KOMBINIERBARE MAGIC MANA-LAND PARTIKEL-ENGINE
// ==========================================
let fxRafId = null;
let fxLastTime = 0;
const canvasWorlds = new Map(); // key -> { key, colorsKey, width, height, smoke, bubbles, pops, embers, rays, waves, fireflies, leaves, goldDust, dust }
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
    // B (Sumpf): Rauchschwaden + aufsteigende & platzende Sumpfblasen + lila/giftgrüne Irrlichter
    smoke: [],
    bubbles: [],
    pops: [],
    // R (Gebirge): Feuerfunken + aufsteigende Asche + dunkler Vulkanrauch
    embers: [],
    // W (Ebene): Sonnenstrahlen + Goldstaub
    rays: [],
    goldDust: [],
    // U (Insel): Äther-Wellen + schwebende Mana-Orbs
    orbs: [],
    // G (Wald): Glühwürmchen + treibende Blätter
    fireflies: [],
    leaves: [],
    // Farblos: Kosmischer Staub
    dust: []
  };

  // --- SCHWARZ (SUMPF): Blubbernde Sumpfblasen & lila Rauch ---
  if (has('B')) {
    const smokeN = Math.max(5, Math.round(9 * densityScale));
    for (let i = 0; i < smokeN; i++) {
      world.smoke.push({
        x: Math.random() * w,
        y: h * 0.45 + Math.random() * h * 0.7,
        r: Math.min(w, h) * (0.28 + Math.random() * 0.30),
        vx: (Math.random() - 0.5) * 0.25,
        vy: -(0.14 + Math.random() * 0.22),
        color: i % 3 === 0 ? 'rgba(126, 34, 206, 0.20)' : i % 3 === 1 ? 'rgba(16, 120, 90, 0.14)' : 'rgba(30, 14, 48, 0.28)',
        phase: Math.random() * Math.PI * 2
      });
    }
    const bubN = Math.max(7, Math.round(14 * densityScale));
    for (let i = 0; i < bubN; i++) {
      world.bubbles.push({
        x: Math.random() * w,
        y: h * 0.35 + Math.random() * h * 0.75,
        r: 2.5 + Math.random() * 5.8,
        vy: -(0.28 + Math.random() * 0.45),
        popY: h * (0.18 + Math.random() * 0.45),
        phase: Math.random() * Math.PI * 2,
        hue: i % 3 === 0 ? '#34d399' : '#c084fc'
      });
    }
  }

  // --- ROT (GEBIRGE): Magma-Glut, flackernde Funken & Feuerrauch ---
  if (has('R')) {
    const smokeN = Math.max(4, Math.round(6 * densityScale));
    for (let i = 0; i < smokeN; i++) {
      world.smoke.push({
        x: Math.random() * w,
        y: h * 0.5 + Math.random() * h * 0.6,
        r: Math.min(w, h) * (0.24 + Math.random() * 0.26),
        vx: (Math.random() - 0.5) * 0.35,
        vy: -(0.25 + Math.random() * 0.35),
        color: i % 2 === 0 ? 'rgba(185, 28, 28, 0.17)' : 'rgba(67, 20, 7, 0.24)',
        phase: Math.random() * Math.PI * 2
      });
    }
    const emberN = Math.max(14, Math.round(28 * densityScale));
    for (let i = 0; i < emberN; i++) {
      world.embers.push({
        x: Math.random() * w,
        y: Math.random() * h,
        size: 1.2 + Math.random() * 2.8,
        vy: -(0.75 + Math.random() * 1.45),
        vx: (Math.random() - 0.5) * 0.55,
        phase: Math.random() * Math.PI * 2,
        color: i % 4 === 0 ? '#fef08a' : i % 2 === 0 ? '#fb923c' : '#ef4444'
      });
    }
  }

  // --- WEISS (EBENE): Sonnenstrahlen & Goldstaub ---
  if (has('W')) {
    for (let i = 0; i < 4; i++) {
      world.rays.push({
        x: w * (0.12 + i * 0.26),
        width: w * (0.14 + Math.random() * 0.10),
        phase: Math.random() * Math.PI * 2,
        speed: 0.012 + Math.random() * 0.01
      });
    }
    const dustN = Math.max(12, Math.round(22 * densityScale));
    for (let i = 0; i < dustN; i++) {
      world.goldDust.push({
        x: Math.random() * w,
        y: Math.random() * h,
        size: 1.0 + Math.random() * 2.2,
        vy: -(0.18 + Math.random() * 0.34),
        phase: Math.random() * Math.PI * 2,
        color: i % 3 === 0 ? '#ffffff' : '#fde68a'
      });
    }
  }

  // --- BLAU (INSEL): Arkanes Meer & schwebende Mana-Orbs ---
  if (has('U')) {
    const orbN = Math.max(12, Math.round(20 * densityScale));
    for (let i = 0; i < orbN; i++) {
      world.orbs.push({
        x: Math.random() * w,
        y: Math.random() * h,
        size: 1.3 + Math.random() * 2.8,
        vx: 0.18 + Math.random() * 0.35,
        vy: -(0.15 + Math.random() * 0.32),
        phase: Math.random() * Math.PI * 2,
        color: i % 2 === 0 ? '#38bdf8' : '#93c5fd'
      });
    }
  }

  // --- GRÜN (WALD): Pulsierende Glühwürmchen & treibende Blätter ---
  if (has('G')) {
    const ffN = Math.max(10, Math.round(18 * densityScale));
    for (let i = 0; i < ffN; i++) {
      world.fireflies.push({
        x: Math.random() * w,
        y: Math.random() * h,
        size: 1.4 + Math.random() * 2.4,
        vx: (Math.random() - 0.5) * 0.45,
        vy: -(0.12 + Math.random() * 0.28),
        phase: Math.random() * Math.PI * 2,
        color: i % 2 === 0 ? '#bef264' : '#4ade80'
      });
    }
    const leafN = Math.max(4, Math.round(8 * densityScale));
    for (let i = 0; i < leafN; i++) {
      world.leaves.push({
        x: Math.random() * w,
        y: Math.random() * h,
        size: 4 + Math.random() * 4.5,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.03,
        vy: 0.22 + Math.random() * 0.35,
        phase: Math.random() * Math.PI * 2,
        color: i % 2 === 0 ? 'rgba(74, 222, 128, 0.42)' : 'rgba(163, 230, 53, 0.35)'
      });
    }
  }

  // --- FARBLOS (ÖDNIS) ---
  if (cols.length === 0) {
    for (let i = 0; i < 18; i++) {
      world.dust.push({
        x: Math.random() * w,
        y: Math.random() * h,
        size: 1.2 + Math.random() * 2.0,
        vy: -(0.2 + Math.random() * 0.3),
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

  // 1) WEISS (EBENE): Sanfte goldene Sonnenstrahlen von oben
  if (has('W') && world.rays.length > 0) {
    ctx.save();
    for (const ray of world.rays) {
      ray.phase += ray.speed * dt;
      const alpha = 0.055 + 0.035 * Math.sin(ray.phase);
      const grad = ctx.createLinearGradient(ray.x, 0, ray.x + w * 0.22, h * 0.85);
      grad.addColorStop(0, `rgba(254, 240, 185, ${alpha})`);
      grad.addColorStop(0.65, `rgba(212, 168, 83, ${alpha * 0.45})`);
      grad.addColorStop(1, 'rgba(212, 168, 83, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(ray.x - ray.width * 0.35, 0);
      ctx.lineTo(ray.x + ray.width * 0.35, 0);
      ctx.lineTo(ray.x + ray.width * 0.95 + w * 0.16, h);
      ctx.lineTo(ray.x - ray.width * 0.15 + w * 0.16, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 2) ROT (GEBIRGE): Pulsierendes Magma-Glühen am unteren Horizont
  if (has('R')) {
    const pulse = 0.20 + 0.07 * Math.sin(world.t * 2.4);
    const lava = ctx.createLinearGradient(0, h, 0, h * 0.45);
    lava.addColorStop(0, `rgba(234, 88, 12, ${pulse})`);
    lava.addColorStop(0.45, `rgba(185, 28, 28, ${pulse * 0.55})`);
    lava.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = lava;
    ctx.fillRect(0, h * 0.42, w, h * 0.58);
  }

  // 3) BLAU (INSEL): Sanfte arkan-ozeanische Wellen am Grund
  if (has('U')) {
    for (let layer = 0; layer < 2; layer++) {
      ctx.beginPath();
      const baseY = h * (0.76 + layer * 0.09);
      const amp = 7 + layer * 4;
      const freq = 0.014 - layer * 0.003;
      const speed = (layer === 0 ? 1.4 : -1.0) * world.t;
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 12) {
        const y = baseY + Math.sin(x * freq + speed) * amp;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = layer === 0 ? 'rgba(56, 189, 248, 0.11)' : 'rgba(37, 99, 235, 0.14)';
      ctx.fill();
    }
  }

  // 4) RAUCHSCHWADEN (Sumpf & Gebirge)
  for (const s of world.smoke) {
    s.phase += 0.01 * dt;
    s.x += (s.vx + Math.sin(s.phase) * 0.18) * dt;
    s.y += s.vy * dt;
    if (s.y + s.r < -20) {
      s.y = h + s.r * 0.7;
      s.x = Math.random() * w;
    }
    const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r);
    g.addColorStop(0, s.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5) SCHWARZ (SUMPF): Aufsteigende & platzende Sumpfblasen!
  if (has('B')) {
    for (const b of world.bubbles) {
      b.phase += 0.03 * dt;
      b.y += b.vy * dt;
      b.x += Math.sin(b.phase) * 0.32 * dt;

      if (b.y <= b.popY) {
        world.pops.push({ x: b.x, y: b.y, r: b.r * 0.8, maxR: b.r * 2.4, alpha: 0.75, color: b.hue });
        b.y = h + 10 + Math.random() * 25;
        b.x = Math.random() * w;
        b.popY = h * (0.18 + Math.random() * 0.45);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = 0.58;
      ctx.strokeStyle = b.hue;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.stroke();

      // Innerer Sumpf-Schimmer + Glanzpunkt
      ctx.fillStyle = b.hue === '#34d399' ? 'rgba(52, 211, 153, 0.14)' : 'rgba(168, 85, 247, 0.16)';
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, Math.max(0.8, b.r * 0.24), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Platzende Blasen-Ringe
    for (let i = world.pops.length - 1; i >= 0; i--) {
      const pop = world.pops[i];
      pop.r += 0.45 * dt;
      pop.alpha -= 0.045 * dt;
      if (pop.alpha <= 0) {
        world.pops.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = pop.alpha;
      ctx.strokeStyle = pop.color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(pop.x, pop.y, pop.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 6) ROT (GEBIRGE): Glühende Feuerfunken & Asche
  for (const e of world.embers) {
    e.phase += 0.055 * dt;
    e.y += e.vy * dt;
    e.x += (e.vx + Math.sin(e.phase) * 0.85) * dt;
    if (e.y < -8) {
      e.y = h + 6;
      e.x = Math.random() * w;
    }
    if (e.x < -8) e.x = w + 6;
    if (e.x > w + 8) e.x = -6;

    const flicker = 0.5 + 0.5 * Math.sin(e.phase * 2.3);
    ctx.globalAlpha = 0.45 + 0.55 * flicker;
    ctx.fillStyle = e.color;
    ctx.shadowBlur = 9;
    ctx.shadowColor = e.color;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // 7) WEISS (EBENE): Schwebender Goldstaub
  for (const g of world.goldDust) {
    g.phase += 0.025 * dt;
    g.y += g.vy * dt;
    g.x += Math.sin(g.phase) * 0.25 * dt;
    if (g.y < -6) { g.y = h + 6; g.x = Math.random() * w; }
    ctx.globalAlpha = 0.35 + 0.55 * Math.abs(Math.sin(g.phase));
    ctx.fillStyle = g.color;
    ctx.shadowBlur = 8;
    ctx.shadowColor = '#f5d08a';
    ctx.beginPath();
    ctx.arc(g.x, g.y, g.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // 8) BLAU (INSEL): Arkanes Leuchten / Orbs
  for (const o of world.orbs) {
    o.phase += 0.025 * dt;
    o.x += (o.vx + Math.sin(o.phase) * 0.2) * dt;
    o.y += o.vy * dt;
    if (o.y < -8) { o.y = h + 8; o.x = Math.random() * w; }
    if (o.x > w + 8) o.x = -8;
    ctx.globalAlpha = 0.4 + 0.5 * Math.sin(o.phase * 1.4);
    ctx.fillStyle = o.color;
    ctx.shadowBlur = 10;
    ctx.shadowColor = o.color;
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // 9) GRÜN (WALD): Glühwürmchen & treibende Blätter
  for (const f of world.fireflies) {
    f.phase += 0.035 * dt;
    f.x += (f.vx + Math.sin(f.phase) * 0.55) * dt;
    f.y += (f.vy + Math.cos(f.phase * 0.8) * 0.2) * dt;
    if (f.y < -8) { f.y = h + 8; f.x = Math.random() * w; }
    if (f.x < -8) f.x = w + 8;
    if (f.x > w + 8) f.x = -8;
    ctx.globalAlpha = 0.25 + 0.72 * (0.5 + 0.5 * Math.sin(f.phase * 1.8));
    ctx.fillStyle = f.color;
    ctx.shadowBlur = 10;
    ctx.shadowColor = f.color;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;

  for (const lf of world.leaves) {
    lf.phase += 0.02 * dt;
    lf.rot += lf.rotSpeed * dt;
    lf.y += lf.vy * dt;
    lf.x += Math.sin(lf.phase) * 0.55 * dt;
    if (lf.y > h + 12) { lf.y = -10; lf.x = Math.random() * w; }
    ctx.save();
    ctx.translate(lf.x, lf.y);
    ctx.rotate(lf.rot);
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = lf.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, lf.size, lf.size * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 10) FARBLOS (ÖDNIS)
  for (const d of world.dust) {
    d.phase += 0.02 * dt;
    d.y += d.vy * dt;
    if (d.y < -6) { d.y = h + 6; d.x = Math.random() * w; }
    ctx.globalAlpha = 0.25 + 0.4 * Math.abs(Math.sin(d.phase));
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // 11) Würfel-Burst-Partikel (Nat 20 / Nat 1)
  if (includeBurst && diceBurstParticles.length > 0) {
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
      ctx.shadowBlur = 10;
      ctx.shadowColor = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.size * b.life, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
}

function triggerDiceBurst(color = '#f0cf85', count = 32) {
  const canvas = document.getElementById('tabletop-fx-canvas');
  if (!canvas) return;
  const cx = canvas.width / 2;
  const cy = canvas.height * 0.44;
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3;
    const speed = 2.0 + Math.random() * 4.8;
    diceBurstParticles.push({
      x: cx,
      y: cy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.9,
      size: 2.2 + Math.random() * 3.2,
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
  const w = Math.max(160, Math.round(rect?.width || canvas.width || 320));
  const h = Math.max(160, Math.round(rect?.height || canvas.height || 240));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
    canvasWorlds.delete(key);
  }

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
    // Nur Burst-Partikel zeichnen, Grund-FX ruht
    ctx.clearRect(0, 0, w, h);
    if (diceBurstParticles.length > 0) {
      const emptyWorld = { ...world, colors: [], smoke: [], bubbles: [], pops: [], embers: [], rays: [], goldDust: [], orbs: [], fireflies: [], leaves: [], dust: [] };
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

function closeTabletop() {
  const modal = document.getElementById('tabletop-overlay');
  closeTabletopPlayerModal();
  tabletopState.open = false;
  if (diceAnimRafId) {
    cancelAnimationFrame(diceAnimRafId);
    diceAnimRafId = null;
  }
  tabletopState.diceRolling = false;
  stopTabletopFxLoop();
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
  if (diceAnimRafId) {
    cancelAnimationFrame(diceAnimRafId);
    diceAnimRafId = null;
  }
  tabletopState.diceRolling = false;
  tabletopState.mode = mode === 'dice' ? 'dice' : 'life';
  renderTabletop();
}

function toggleTabletopFx() {
  tabletopState.fxEnabled = !tabletopState.fxEnabled;
  renderTabletop();
}

function setTabletopPlayerCount(count) {
  tabletopState.playerCount = [1, 2, 4].includes(count) ? count : 2;
  tabletopState.expandedPlayerExtras = null;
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
  clearTimeout(playerDeltaTimers[idx]);
  playerDeltaTimers[idx] = setTimeout(() => {
    p.delta = 0;
    if (tabletopState.open && tabletopState.mode === 'life') renderTabletop();
  }, 1500);
  renderTabletop();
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
// 3D-WÜRFEL MIT ECHTER BOUNCE-PHYSIK & WEB-AUDIO-SOUND
// ==========================================
let diceAnimRafId = null;

function setDiceType(type) {
  if (!['d20', 'd6', 'coin'].includes(type)) return;
  if (diceAnimRafId) { cancelAnimationFrame(diceAnimRafId); diceAnimRafId = null; }
  tabletopState.diceRolling = false;
  tabletopState.diceType = type;
  tabletopState.highRollResults = null;
  renderTabletop();
}

function getD6RotationForFace(face) {
  const baseMap = {
    1: { x: 0, y: 0 },
    2: { x: -90, y: 0 },
    3: { x: 0, y: -90 },
    4: { x: 0, y: 90 },
    5: { x: 90, y: 0 },
    6: { x: 180, y: 0 }
  };
  const target = baseMap[face] || baseMap[1];
  const spinsX = (Math.floor(tabletopState.d6Rot.x / 360) + 2 + Math.floor(Math.random() * 2)) * 360;
  const spinsY = (Math.floor(tabletopState.d6Rot.y / 360) + 2 + Math.floor(Math.random() * 2)) * 360;
  return { x: spinsX + target.x, y: spinsY + target.y };
}

function computeBounceArc(p) {
  // Realistische 3-Bogen-Sprungkurve (Wurf hoch -> Aufprall 1 -> Abprall -> Aufprall 2 -> Ausrollen)
  if (p < 0.48) {
    const u = p / 0.48;
    return Math.sin(u * Math.PI) * 58;
  }
  if (p < 0.78) {
    const u = (p - 0.48) / 0.30;
    return Math.sin(u * Math.PI) * 24;
  }
  const u = (p - 0.78) / 0.22;
  return Math.sin(u * Math.PI) * 8;
}

function runPhysicsDiceAnimation({ duration, onFrame, onBounce1, onBounce2, onDone }) {
  if (diceAnimRafId) cancelAnimationFrame(diceAnimRafId);
  const start = performance.now ? performance.now() : Date.now();
  let hit1 = false;
  let hit2 = false;

  const frame = (now) => {
    const elapsed = (now || Date.now()) - start;
    const p = Math.min(1, elapsed / duration);
    const ease = 1 - Math.pow(1 - p, 3);
    const liftY = computeBounceArc(p);

    if (!hit1 && p >= 0.48) { hit1 = true; if (onBounce1) onBounce1(); }
    if (!hit2 && p >= 0.78) { hit2 = true; if (onBounce2) onBounce2(); }

    onFrame(p, ease, liftY);

    if (p < 1 && tabletopState.open && tabletopState.mode === 'dice') {
      diceAnimRafId = requestAnimationFrame(frame);
    } else {
      diceAnimRafId = null;
      if (onDone) onDone();
    }
  };

  diceAnimRafId = requestAnimationFrame(frame);
}

function rollTabletopDice() {
  if (tabletopState.diceRolling) return;
  tabletopState.diceRolling = true;
  tabletopState.highRollResults = null;

  // AudioContext beim User-Tap sofort entsperren
  getAudioContext();

  if (tabletopState.diceType === 'd20') {
    const rolled = 1 + Math.floor(Math.random() * 20);
    tabletopState.diceValue = rolled;
    tabletopState.d20SpinCount += 1;
    renderTabletop();

    playDiceClack(0.55, 1.25);
    const dirX = Math.random() < 0.5 ? 1 : -1;
    const startRotY = (tabletopState.d20SpinCount - 1) * 720;
    const endRotY = startRotY + 720;
    const driftX = (Math.random() - 0.5) * 34;

    runPhysicsDiceAnimation({
      duration: 920,
      onBounce1: () => playDiceClack(0.95, 1.0),
      onBounce2: () => playDiceClack(0.45, 0.9),
      onFrame: (p, ease, liftY) => {
        const el = document.getElementById('df-d20-el');
        const numEl = document.getElementById('df-d20-num');
        const shadowEl = document.getElementById('df-dice-shadow');
        const rotY = startRotY + (endRotY - startRotY) * ease;
        const rotX = Math.sin(p * Math.PI * 3) * 38 * (1 - p) + 8;
        const rotZ = dirX * Math.sin(p * Math.PI * 2) * 26 * (1 - p);
        const tx = Math.sin(p * Math.PI) * driftX;
        const sc = 1 + (liftY / 280);
        if (el) {
          el.style.transform = `translate3d(${tx.toFixed(1)}px, ${(-liftY).toFixed(1)}px, 0) scale(${sc.toFixed(3)}) rotateX(${rotX.toFixed(1)}deg) rotateY(${rotY.toFixed(1)}deg) rotateZ(${rotZ.toFixed(1)}deg)`;
        }
        if (numEl && p < 0.85) {
          numEl.textContent = String(1 + Math.floor(Math.random() * 20));
        } else if (numEl) {
          numEl.textContent = String(rolled);
        }
        if (shadowEl) {
          const sScale = Math.max(0.55, 1 - liftY / 115);
          shadowEl.style.transform = `translateX(${tx.toFixed(1)}px) scale(${sScale.toFixed(2)})`;
          shadowEl.style.opacity = String(Math.max(0.25, 0.9 - liftY / 90).toFixed(2));
        }
      },
      onDone: () => {
        playDiceClack(0.25, 0.85);
        tabletopState.diceRolling = false;
        tabletopState.diceHistory.unshift({ label: 'W20', value: String(rolled), special: rolled === 20 ? 'crit' : rolled === 1 ? 'fail' : '' });
        tabletopState.diceHistory = tabletopState.diceHistory.slice(0, 6);
        if (rolled === 20) {
          triggerDiceBurst('#f0cf85', 42);
          playCritChime();
        } else if (rolled === 1) {
          triggerDiceBurst('#ef4444', 24);
          playFailThud();
        }
        renderTabletop();
      }
    });
  } else if (tabletopState.diceType === 'd6') {
    const rolled = 1 + Math.floor(Math.random() * 6);
    const startRot = { ...tabletopState.d6Rot };
    const endRot = getD6RotationForFace(rolled);
    tabletopState.diceValue = rolled;
    tabletopState.d6Rot = endRot;
    renderTabletop();

    playDiceClack(0.6, 1.2);
    const driftX = (Math.random() - 0.5) * 40;

    runPhysicsDiceAnimation({
      duration: 980,
      onBounce1: () => playDiceClack(1.0, 1.0),
      onBounce2: () => playDiceClack(0.5, 0.92),
      onFrame: (p, ease, liftY) => {
        const cubeEl = document.getElementById('df-d6-el');
        const shadowEl = document.getElementById('df-dice-shadow');
        const rx = startRot.x + (endRot.x - startRot.x) * ease;
        const ry = startRot.y + (endRot.y - startRot.y) * ease;
        const rz = Math.sin(p * Math.PI * 2) * 28 * (1 - p);
        const tx = Math.sin(p * Math.PI) * driftX;
        const sc = 1 + (liftY / 260);
        if (cubeEl) {
          cubeEl.style.transform = `translate3d(${tx.toFixed(1)}px, ${(-liftY).toFixed(1)}px, 0) scale(${sc.toFixed(3)}) rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg) rotateZ(${rz.toFixed(1)}deg)`;
        }
        if (shadowEl) {
          const sScale = Math.max(0.55, 1 - liftY / 110);
          shadowEl.style.transform = `translateX(${tx.toFixed(1)}px) scale(${sScale.toFixed(2)})`;
          shadowEl.style.opacity = String(Math.max(0.25, 0.9 - liftY / 90).toFixed(2));
        }
      },
      onDone: () => {
        playDiceClack(0.28, 0.88);
        tabletopState.diceRolling = false;
        tabletopState.diceHistory.unshift({ label: 'W6', value: String(rolled), special: rolled === 6 ? 'crit' : '' });
        tabletopState.diceHistory = tabletopState.diceHistory.slice(0, 6);
        if (rolled === 6) {
          triggerDiceBurst('#f0cf85', 24);
          playCritChime();
        }
        renderTabletop();
      }
    });
  } else {
    const isHeads = Math.random() < 0.5;
    const prevDeg = tabletopState.coinSpinCount * 1080 + (tabletopState.coinResult === 'Zahl' ? 180 : 0);
    tabletopState.coinResult = isHeads ? 'Kopf' : 'Zahl';
    tabletopState.coinSpinCount += 1;
    const targetDeg = tabletopState.coinSpinCount * 1080 + (isHeads ? 0 : 180);
    renderTabletop();

    playCoinRing();

    runPhysicsDiceAnimation({
      duration: 860,
      onBounce1: () => playDiceClack(0.45, 1.5),
      onBounce2: () => playDiceClack(0.22, 1.4),
      onFrame: (p, ease, liftY) => {
        const coinEl = document.getElementById('df-coin-el');
        const shadowEl = document.getElementById('df-dice-shadow');
        const ry = prevDeg + (targetDeg - prevDeg) * ease;
        const rx = Math.sin(p * Math.PI) * 24;
        if (coinEl) {
          coinEl.style.transform = `translate3d(0, ${(-liftY * 1.15).toFixed(1)}px, 0) rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg)`;
        }
        if (shadowEl) {
          const sScale = Math.max(0.45, 1 - liftY / 95);
          shadowEl.style.transform = `scale(${sScale.toFixed(2)})`;
          shadowEl.style.opacity = String(Math.max(0.2, 0.88 - liftY / 85).toFixed(2));
        }
      },
      onDone: () => {
        tabletopState.diceRolling = false;
        tabletopState.diceHistory.unshift({ label: 'Münze', value: tabletopState.coinResult, special: isHeads ? 'crit' : '' });
        tabletopState.diceHistory = tabletopState.diceHistory.slice(0, 6);
        triggerDiceBurst('#d4a853', 18);
        renderTabletop();
      }
    });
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
  renderTabletop();
}

// ==========================================
// SPIELTISCH RENDERN
// ==========================================
function renderTabletop() {
  const overlay = document.getElementById('tabletop-overlay');
  if (!overlay || !tabletopState.open) return;

  const p0 = tabletopState.players[0];

  // Globaler Hintergrund (primär für 3D-Würfel-Bühne)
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
      ? `3D-Würfelbühne · ${isCommanderTheme ? `${p0.name} (${getColorComboLabel(p0.colors)})` : themeLabel}`
      : 'Tippe auf die Mana-Farben pro Spieler für eigene Land-Effekte';
  }

  document.getElementById('tt-mode-life-btn')?.classList.toggle('active', tabletopState.mode === 'life');
  document.getElementById('tt-mode-dice-btn')?.classList.toggle('active', tabletopState.mode === 'dice');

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
    wakeBtn.textContent = tabletopState.wakeLockEnabled ? 'Wach: An' : 'Wachhalten';
  }

  const content = document.getElementById('tabletop-content');
  if (!content) return;

  if (tabletopState.mode === 'life') {
    const count = tabletopState.playerCount;
    const gridClass = count === 1
      ? 'grid-cols-1'
      : count === 2
        ? 'grid-cols-1 sm:grid-cols-2'
        : 'grid-cols-2';

    const playersHtml = tabletopState.players.slice(0, count).map((p, idx) => {
      const shouldRotate = tabletopState.flipTop && ((count === 2 && idx === 0) || (count === 4 && idx < 2));
      const isExpanded = tabletopState.expandedPlayerExtras === idx;
      const dangerLife = p.life <= 10;
      const dangerCmd = p.cmdDmg >= 15;
      const dangerPoison = p.poison >= 7;
      const safeImg = String(p.commanderImage || '').replace(/'/g, '%27').replace(/"/g, '%22');
      const manaBg = buildPlayerManaBackground(p.colors);
      const landSummary = getColorComboLabel(p.colors);

      return `
        <div class="relative rounded-2xl bg-obsidian-950 border ${dangerLife ? 'border-red-500/55' : 'border-white/15'} flex flex-col justify-between overflow-hidden isolate min-h-[210px] ${count === 1 ? 'min-h-[380px]' : ''} ${shouldRotate ? 'rotate-180' : ''}">
          <!-- Pro-Spieler Commander-Artwork + Mana-Farb-Atmosphäre + eigenes Live-Partikel-Canvas! -->
          ${safeImg ? `<div class="absolute inset-[-18px] bg-cover bg-center pointer-events-none" style="background-image: url('${safeImg}'); filter: blur(22px) brightness(0.32) saturate(1.25); z-index: -4;"></div>` : ''}
          <div class="absolute inset-0 pointer-events-none" style="background: ${manaBg}; z-index: -3;"></div>
          <canvas id="tt-player-canvas-${idx}" class="absolute inset-0 w-full h-full pointer-events-none" style="z-index: -2;"></canvas>
          <div class="absolute inset-0 pointer-events-none" style="background: radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0.08) 0%, rgba(8,9,13,0.62) 100%); z-index: -1;"></div>

          <!-- Tap-Zonen links (-1) / rechts (+1) -->
          <div class="absolute inset-0 grid grid-cols-2 z-0">
            <button onclick="adjustPlayerLife(${idx}, -1)" aria-label="Minus 1 Leben" class="active:bg-red-500/15 transition"></button>
            <button onclick="adjustPlayerLife(${idx}, 1)" aria-label="Plus 1 Leben" class="active:bg-emerald-500/15 transition"></button>
          </div>

          <!-- Header: Spielername + antippbare Mana-Farben/Commander-Konfig + Extras -->
          <div class="relative z-10 flex items-center justify-between gap-1.5 px-3 pt-2.5 pointer-events-none">
            <button onclick="openTabletopPlayerModal(${idx})" class="pointer-events-auto flex items-center gap-1.5 px-2 py-1 rounded-lg bg-black/50 backdrop-blur-md border border-white/15 hover:border-gold-400/50 active:scale-95 transition min-w-0 max-w-[66%]">
              <span class="flex items-center gap-0.5 shrink-0">${renderIdentityPips(p.colors)}</span>
              <span class="text-[11px] font-semibold text-zinc-100 truncate">${escapeHtml(p.name)}</span>
            </button>
            <button onclick="togglePlayerExtras(${idx})" class="pointer-events-auto px-2 py-1 rounded-lg bg-black/50 backdrop-blur-md border border-white/12 text-[10px] font-semibold text-zinc-200 active:scale-95 shrink-0">
              ${p.cmdDmg > 0 || p.poison > 0 || p.tax > 0 ? `CMD ${p.cmdDmg} · G ${p.poison}` : 'Details ▾'}
            </button>
          </div>

          <!-- Zentrale Lebenspunkte -->
          <div class="relative z-10 flex items-center justify-between px-3 py-1 pointer-events-none">
            <button onclick="adjustPlayerLife(${idx}, -5)" class="pointer-events-auto px-2.5 py-2 rounded-xl bg-black/50 backdrop-blur-sm border border-white/12 text-xs font-bold text-zinc-200 active:scale-90">−5</button>
            <div class="text-center">
              <div class="${count === 1 ? 'text-7xl' : count === 4 ? 'text-5xl' : 'text-6xl'} font-extrabold tabular-nums tracking-tight ${dangerLife ? 'text-red-400' : 'text-white'} drop-shadow-[0_3px_14px_rgba(0,0,0,0.85)]">
                ${p.life}
              </div>
              <div class="h-4 text-xs font-bold tabular-nums ${p.delta > 0 ? 'text-emerald-300' : p.delta < 0 ? 'text-red-300' : 'opacity-0'}">
                ${p.delta > 0 ? `+${p.delta}` : p.delta < 0 ? `${p.delta}` : '0'}
              </div>
            </div>
            <button onclick="adjustPlayerLife(${idx}, 5)" class="pointer-events-auto px-2.5 py-2 rounded-xl bg-black/50 backdrop-blur-sm border border-white/12 text-xs font-bold text-zinc-200 active:scale-90">+5</button>
          </div>

          <!-- Footer / Extras -->
          <div class="relative z-10 px-3 pb-2.5">
            ${isExpanded ? `
              <div class="grid grid-cols-3 gap-1.5 pt-2 border-t border-white/12 text-center">
                <div class="rounded-lg bg-black/60 backdrop-blur-sm border ${dangerCmd ? 'border-amber-400/50' : 'border-white/10'} p-1.5 space-y-1">
                  <p class="text-[9px] uppercase tracking-wider text-zinc-400">CMD-Dmg</p>
                  <div class="flex items-center justify-between gap-1">
                    <button onclick="adjustPlayerCounter(${idx}, 'cmdDmg', -1)" class="w-5 h-5 rounded bg-white/10 text-xs font-bold">−</button>
                    <span class="text-xs font-bold tabular-nums ${dangerCmd ? 'text-amber-300' : 'text-zinc-100'}">${p.cmdDmg}</span>
                    <button onclick="adjustPlayerCounter(${idx}, 'cmdDmg', 1)" class="w-5 h-5 rounded bg-white/10 text-xs font-bold">+</button>
                  </div>
                </div>
                <div class="rounded-lg bg-black/60 backdrop-blur-sm border ${dangerPoison ? 'border-emerald-400/50' : 'border-white/10'} p-1.5 space-y-1">
                  <p class="text-[9px] uppercase tracking-wider text-zinc-400">Gift</p>
                  <div class="flex items-center justify-between gap-1">
                    <button onclick="adjustPlayerCounter(${idx}, 'poison', -1)" class="w-5 h-5 rounded bg-white/10 text-xs font-bold">−</button>
                    <span class="text-xs font-bold tabular-nums ${dangerPoison ? 'text-emerald-300' : 'text-zinc-100'}">${p.poison}</span>
                    <button onclick="adjustPlayerCounter(${idx}, 'poison', 1)" class="w-5 h-5 rounded bg-white/10 text-xs font-bold">+</button>
                  </div>
                </div>
                <div class="rounded-lg bg-black/60 backdrop-blur-sm border border-white/10 p-1.5 space-y-1">
                  <p class="text-[9px] uppercase tracking-wider text-zinc-400">Tax</p>
                  <div class="flex items-center justify-between gap-1">
                    <button onclick="adjustPlayerCounter(${idx}, 'tax', -2)" class="w-5 h-5 rounded bg-white/10 text-xs font-bold">−</button>
                    <span class="text-xs font-bold tabular-nums text-gold-300">+${p.tax}</span>
                    <button onclick="adjustPlayerCounter(${idx}, 'tax', 2)" class="w-5 h-5 rounded bg-white/10 text-xs font-bold">+</button>
                  </div>
                </div>
              </div>
            ` : `
              <div class="flex items-center justify-between text-[10px] text-zinc-300/70 pointer-events-none">
                <span>−1</span>
                <span class="truncate px-2 text-zinc-200/75 font-medium">${escapeHtml(landSummary)}</span>
                <span>+1</span>
              </div>
            `}
          </div>
        </div>
      `;
    }).join('');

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
        </div>
      </div>

      <div class="grid ${gridClass} gap-2.5 flex-1">
        ${playersHtml}
      </div>
    `;
  } else {
    // 3D-WÜRFEL & MÜNZWURF ANSICHT (nutzt live die Mana-Land-Effekte von Spieler 1 – per Tap änderbar!)
    const isCrit = tabletopState.diceType === 'd20' && tabletopState.diceValue === 20 && !tabletopState.diceRolling;
    const isFail = tabletopState.diceType === 'd20' && tabletopState.diceValue === 1 && !tabletopState.diceRolling;

    let diceStageHtml = '';
    if (tabletopState.diceType === 'd20') {
      const spinAngle = tabletopState.d20SpinCount * 720;
      const strokeCol = isCrit ? '#fde047' : isFail ? '#f87171' : '#d4a853';
      diceStageHtml = `
        <button onclick="rollTabletopDice()" class="df-dice-arena df-d20-wrap group focus:outline-none">
          <div id="df-d20-el" class="df-d20-crystal ${isCrit ? 'is-crit' : ''} ${isFail ? 'is-fail' : ''}" style="transform: rotateY(${spinAngle}deg) rotateX(8deg);">
            <!-- Hintere 3D-Tiefe-Ebene -->
            <svg class="df-d20-layer-back w-40 h-40" viewBox="0 0 200 200">
              <polygon points="100,10 178,55 178,145 100,190 22,145 22,55" fill="#090a0f" stroke="${strokeCol}" stroke-opacity="0.45" stroke-width="5" stroke-linejoin="round"/>
            </svg>
            <!-- Vordere Facetten-Ebene -->
            <svg class="df-d20-layer-front w-40 h-40" viewBox="0 0 200 200">
              <defs>
                <linearGradient id="d20grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#2e3447"/>
                  <stop offset="48%" stop-color="#141722"/>
                  <stop offset="100%" stop-color="#090a0f"/>
                </linearGradient>
              </defs>
              <polygon points="100,10 178,55 178,145 100,190 22,145 22,55" fill="url(#d20grad)" stroke="${strokeCol}" stroke-width="3.5" stroke-linejoin="round"/>
              <polygon points="100,44 150,132 50,132" fill="rgba(212,168,83,0.12)" stroke="${strokeCol}" stroke-width="2" stroke-linejoin="round"/>
              <line x1="100" y1="10" x2="100" y2="44" stroke="rgba(212,168,83,0.6)" stroke-width="1.8"/>
              <line x1="178" y1="55" x2="100" y2="44" stroke="rgba(212,168,83,0.45)" stroke-width="1.5"/>
              <line x1="22" y1="55" x2="100" y2="44" stroke="rgba(212,168,83,0.45)" stroke-width="1.5"/>
              <line x1="178" y1="55" x2="150" y2="132" stroke="rgba(212,168,83,0.45)" stroke-width="1.5"/>
              <line x1="22" y1="55" x2="50" y2="132" stroke="rgba(212,168,83,0.45)" stroke-width="1.5"/>
              <line x1="178" y1="145" x2="150" y2="132" stroke="rgba(212,168,83,0.5)" stroke-width="1.5"/>
              <line x1="22" y1="145" x2="50" y2="132" stroke="rgba(212,168,83,0.5)" stroke-width="1.5"/>
              <line x1="100" y1="190" x2="150" y2="132" stroke="rgba(212,168,83,0.6)" stroke-width="1.8"/>
              <line x1="100" y1="190" x2="50" y2="132" stroke="rgba(212,168,83,0.6)" stroke-width="1.8"/>
            </svg>
            <span id="df-d20-num" class="df-d20-number ${isCrit ? 'text-gold-300' : isFail ? 'text-red-400' : 'text-white'}">${tabletopState.diceValue}</span>
          </div>
          <div id="df-dice-shadow" class="df-dice-shadow"></div>
          <p class="text-[11px] font-medium ${isCrit ? 'text-gold-300' : isFail ? 'text-red-300' : 'text-zinc-300'} mt-2">
            ${isCrit ? 'Natural 20!' : isFail ? 'Kritische 1!' : 'Zum Würfeln auf den W20 tippen'}
          </p>
        </button>
      `;
    } else if (tabletopState.diceType === 'd6') {
      const pipLayouts = {
        1: [5], 2: [1, 9], 3: [1, 5, 9],
        4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9]
      };
      const renderFace = (n, cls) => {
        const active = new Set(pipLayouts[n]);
        const dots = Array.from({ length: 9 }, (_, i) =>
          `<span class="df-pip ${active.has(i + 1) ? 'opacity-100' : 'opacity-0'}"></span>`
        ).join('');
        return `<div class="df-cube-face ${cls}">${dots}</div>`;
      };
      diceStageHtml = `
        <button onclick="rollTabletopDice()" class="df-dice-arena focus:outline-none">
          <div class="df-cube-scene">
            <div id="df-d6-el" class="df-cube" style="transform: rotateX(${tabletopState.d6Rot.x}deg) rotateY(${tabletopState.d6Rot.y}deg);">
              ${renderFace(1, 'face-1')}
              ${renderFace(2, 'face-2')}
              ${renderFace(3, 'face-3')}
              ${renderFace(4, 'face-4')}
              ${renderFace(5, 'face-5')}
              ${renderFace(6, 'face-6')}
            </div>
          </div>
          <div id="df-dice-shadow" class="df-dice-shadow"></div>
          <p class="text-[11px] font-medium text-zinc-300 mt-2">
            ${tabletopState.diceRolling ? 'Würfelt…' : `Ergebnis: ${tabletopState.diceValue} · Tippen zum Würfeln`}
          </p>
        </button>
      `;
    } else {
      const spinDeg = tabletopState.coinSpinCount * 1080 + (tabletopState.coinResult === 'Zahl' ? 180 : 0);
      diceStageHtml = `
        <button onclick="rollTabletopDice()" class="df-dice-arena focus:outline-none">
          <div class="df-coin-scene">
            <div id="df-coin-el" class="df-coin" style="transform: rotateY(${spinDeg}deg);">
              <div class="df-coin-side df-coin-heads">
                <svg class="w-12 h-12 text-gold-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                  <path d="M12 2L3.5 7v10L12 22l8.5-5V7L12 2z"/>
                  <circle cx="12" cy="12" r="3" fill="currentColor"/>
                </svg>
                <span class="text-[10px] font-bold uppercase tracking-widest text-gold-300 mt-1">Kopf</span>
              </div>
              <div class="df-coin-side df-coin-tails">
                <svg class="w-12 h-12 text-zinc-200" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                  <circle cx="12" cy="12" r="8"/>
                  <path d="M12 7v10M7 12h10"/>
                </svg>
                <span class="text-[10px] font-bold uppercase tracking-widest text-zinc-300 mt-1">Zahl</span>
              </div>
            </div>
          </div>
          <div id="df-dice-shadow" class="df-dice-shadow"></div>
          <p class="text-[11px] font-medium text-zinc-300 mt-2">
            ${tabletopState.diceRolling ? 'Wirft Münze…' : `Ergebnis: ${tabletopState.coinResult} · Tippen zum Werfen`}
          </p>
        </button>
      `;
    }

    const highRollHtml = tabletopState.highRollResults ? `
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

    const historyHtml = tabletopState.diceHistory.length > 0 ? `
      <div class="flex items-center justify-center flex-wrap gap-1.5">
        ${tabletopState.diceHistory.map(h => `
          <span class="px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
            h.special === 'crit'
              ? 'bg-gold-400/15 border-gold-400/35 text-gold-300'
              : h.special === 'fail'
                ? 'bg-red-500/15 border-red-500/35 text-red-300'
                : 'bg-black/45 border-white/10 text-zinc-300'
          }">${h.label}: ${escapeHtml(h.value)}</span>
        `).join('')}
      </div>
    ` : '';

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
            { key: 'd20', label: 'W20' },
            { key: 'd6', label: '3D-W6' },
            { key: 'coin', label: 'Münze' }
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

      <div class="flex-1 flex flex-col items-center justify-center min-h-[250px]">
        ${diceStageHtml}
      </div>

      ${highRollHtml}
      ${historyHtml}

      <div class="flex gap-2">
        <button onclick="rollTabletopDice()" class="flex-1 py-3 rounded-xl bg-zinc-100 text-obsidian-950 text-xs font-bold active:scale-[0.99] transition shadow-lg">
          ${tabletopState.diceType === 'coin' ? 'Münze werfen' : 'Würfeln'}
        </button>
        <button onclick="rollPodStartPlayer()" class="px-3.5 py-3 rounded-xl bg-black/55 border border-gold-400/35 text-gold-300 text-xs font-semibold active:scale-95 transition">
          Wer fängt an?
        </button>
      </div>
    `;
  }
}
