// ==========================================
// DECKFORGE SPIELTISCH: LIFE COUNTER, 3D-WÜRFEL & MAGIC PARTIKEL-FX
// ==========================================

const TABLETOP_BIOMES = [
  { key: 'auto', label: 'Auto (Commander)' },
  { key: 'swamp', label: 'Sumpf & Rauch' },
  { key: 'ember', label: 'Glut & Asche' },
  { key: 'arcane', label: 'Äther & Arkan' },
  { key: 'forest', label: 'Wald & Sporen' },
  { key: 'radiant', label: 'Sonne & Gold' },
  { key: 'off', label: 'Aus (Ruhig)' }
];

const tabletopState = {
  open: false,
  mode: 'life', // 'life' | 'dice'
  playerCount: 2, // 1 | 2 | 4
  flipTop: true, // im 2P/4P Modus obere Spieler um 180° drehen (für Tisch-Mitte)
  biome: 'auto',
  wakeLockEnabled: false,
  players: [
    { name: 'Du', life: 40, cmdDmg: 0, poison: 0, tax: 0, delta: 0 },
    { name: 'Gegner 2', life: 40, cmdDmg: 0, poison: 0, tax: 0, delta: 0 },
    { name: 'Gegner 3', life: 40, cmdDmg: 0, poison: 0, tax: 0, delta: 0 },
    { name: 'Gegner 4', life: 40, cmdDmg: 0, poison: 0, tax: 0, delta: 0 }
  ],
  expandedPlayerExtras: null, // index oder null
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

const playerDeltaTimers = [null, null, null, null];
let wakeLockSentinel = null;

// ==========================================
// PARTIKEL-CANVAS ENGINE (RAUCH, SUMPF, GLUT, ÄTHER, SPOREN, GOLD)
// ==========================================
let fxRafId = null;
let fxParticles = [];
let fxSmokePuffs = [];
let fxBurstParticles = [];
let fxLastTime = 0;

function resolveActiveBiome() {
  if (tabletopState.biome !== 'auto') return tabletopState.biome;
  const deck = typeof getActiveDeck === 'function' ? getActiveDeck() : null;
  const cmd = deck?.commanderId && typeof getCardById === 'function' ? getCardById(deck.commanderId) : null;
  const colors = cmd?.color_identity || [];
  if (colors.includes('B') && colors.includes('R')) return 'ember';
  if (colors.includes('B')) return 'swamp';
  if (colors.includes('R')) return 'ember';
  if (colors.includes('U')) return 'arcane';
  if (colors.includes('G')) return 'forest';
  if (colors.includes('W')) return 'radiant';
  return 'swamp';
}

function getBiomePalette(biome) {
  switch (biome) {
    case 'swamp':
      return {
        smokeColors: ['rgba(52, 24, 88, 0.13)', 'rgba(20, 62, 52, 0.12)', 'rgba(24, 24, 34, 0.18)'],
        sparkColors: ['#a78bfa', '#34d399', '#c4b5fd'],
        aura: 'radial-gradient(circle at 25% 80%, rgba(76, 29, 149, 0.30) 0%, transparent 55%), radial-gradient(circle at 80% 75%, rgba(16, 125, 92, 0.24) 0%, transparent 55%)',
        speedY: -0.35,
        sway: 0.55
      };
    case 'ember':
      return {
        smokeColors: ['rgba(68, 22, 16, 0.14)', 'rgba(28, 18, 18, 0.18)', 'rgba(120, 38, 14, 0.10)'],
        sparkColors: ['#fb923c', '#f87171', '#fde047'],
        aura: 'radial-gradient(circle at 50% 95%, rgba(220, 56, 38, 0.34) 0%, transparent 60%), radial-gradient(circle at 20% 25%, rgba(234, 88, 12, 0.16) 0%, transparent 50%)',
        speedY: -0.95,
        sway: 0.85
      };
    case 'arcane':
      return {
        smokeColors: ['rgba(29, 78, 216, 0.11)', 'rgba(14, 116, 144, 0.12)', 'rgba(30, 41, 82, 0.15)'],
        sparkColors: ['#60a5fa', '#38bdf8', '#e0f2fe'],
        aura: 'radial-gradient(circle at 50% 20%, rgba(56, 189, 248, 0.26) 0%, transparent 58%), radial-gradient(circle at 75% 80%, rgba(59, 130, 246, 0.22) 0%, transparent 55%)',
        speedY: -0.42,
        sway: 0.4
      };
    case 'forest':
      return {
        smokeColors: ['rgba(20, 83, 45, 0.12)', 'rgba(22, 101, 52, 0.10)', 'rgba(14, 38, 28, 0.16)'],
        sparkColors: ['#86efac', '#bef264', '#fcd34d'],
        aura: 'radial-gradient(circle at 30% 75%, rgba(34, 197, 94, 0.25) 0%, transparent 58%), radial-gradient(circle at 75% 25%, rgba(163, 230, 53, 0.15) 0%, transparent 50%)',
        speedY: -0.30,
        sway: 0.7
      };
    case 'radiant':
      return {
        smokeColors: ['rgba(212, 168, 83, 0.09)', 'rgba(254, 243, 199, 0.07)', 'rgba(140, 108, 48, 0.10)'],
        sparkColors: ['#fde68a', '#f5d08a', '#ffffff'],
        aura: 'radial-gradient(circle at 50% 15%, rgba(212, 168, 83, 0.28) 0%, transparent 60%), radial-gradient(circle at 50% 85%, rgba(245, 208, 138, 0.12) 0%, transparent 55%)',
        speedY: -0.28,
        sway: 0.35
      };
    default:
      return null;
  }
}

function initTabletopParticles(width, height) {
  const biome = resolveActiveBiome();
  const pal = getBiomePalette(biome);
  fxParticles = [];
  fxSmokePuffs = [];
  if (!pal) return;

  // Weiche, langsam treibende Nebel-/Rauch-Schwaden
  for (let i = 0; i < 14; i++) {
    fxSmokePuffs.push({
      x: Math.random() * width,
      y: height * 0.25 + Math.random() * height * 0.9,
      r: 70 + Math.random() * 120,
      vx: (Math.random() - 0.5) * 0.22,
      vy: -(0.12 + Math.random() * 0.22),
      color: pal.smokeColors[i % pal.smokeColors.length],
      phase: Math.random() * Math.PI * 2
    });
  }

  // Feine leuchtende Partikel (Sporen / Funken / Mana-Staub)
  for (let i = 0; i < 42; i++) {
    fxParticles.push({
      x: Math.random() * width,
      y: Math.random() * height,
      size: 1.1 + Math.random() * 2.5,
      vy: pal.speedY * (0.6 + Math.random() * 0.95),
      phase: Math.random() * Math.PI * 2,
      phaseSpeed: 0.012 + Math.random() * 0.024,
      color: pal.sparkColors[i % pal.sparkColors.length],
      alpha: 0.25 + Math.random() * 0.65
    });
  }
}

function triggerDiceBurst(color = '#f0cf85', count = 28) {
  const canvas = document.getElementById('tabletop-fx-canvas');
  if (!canvas) return;
  const cx = canvas.width / 2;
  const cy = canvas.height * 0.42;
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
    const speed = 1.8 + Math.random() * 4.5;
    fxBurstParticles.push({
      x: cx,
      y: cy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.8,
      size: 2 + Math.random() * 3,
      life: 1,
      decay: 0.018 + Math.random() * 0.015,
      color
    });
  }
}

function startTabletopFxLoop() {
  stopTabletopFxLoop();
  const canvas = document.getElementById('tabletop-fx-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const resize = () => {
    const rect = canvas.parentElement?.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect?.width || window.innerWidth || 390));
    const h = Math.max(480, Math.round(rect?.height || window.innerHeight || 844));
    canvas.width = w;
    canvas.height = h;
    initTabletopParticles(w, h);
  };
  resize();

  const step = (ts) => {
    if (!tabletopState.open) return;
    const dt = fxLastTime ? Math.min(2, (ts - fxLastTime) / 16.67) : 1;
    fxLastTime = ts;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const biome = resolveActiveBiome();
    const pal = getBiomePalette(biome);

    if (pal) {
      // 1) Rauch- / Sumpf-Nebel-Schwaden
      for (const puff of fxSmokePuffs) {
        puff.phase += 0.008 * dt;
        puff.x += (puff.vx + Math.sin(puff.phase) * 0.15) * dt;
        puff.y += puff.vy * dt;
        if (puff.y + puff.r < -40) {
          puff.y = h + puff.r * 0.8;
          puff.x = Math.random() * w;
        }
        const grad = ctx.createRadialGradient(puff.x, puff.y, 0, puff.x, puff.y, puff.r);
        grad.addColorStop(0, puff.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(puff.x, puff.y, puff.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2) Leuchtende Partikel (Funken / Waldsporen / Goldstaub / Irrlichter)
      for (const p of fxParticles) {
        p.phase += p.phaseSpeed * dt;
        p.y += p.vy * dt;
        p.x += Math.sin(p.phase) * pal.sway * dt;
        if (p.y < -10) {
          p.y = h + 10;
          p.x = Math.random() * w;
        }
        if (p.x < -10) p.x = w + 10;
        if (p.x > w + 10) p.x = -10;

        const twinkle = 0.55 + 0.45 * Math.sin(p.phase * 1.7);
        ctx.globalAlpha = p.alpha * twinkle;
        ctx.fillStyle = p.color;
        ctx.shadowBlur = 8;
        ctx.shadowColor = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }

    // 3) Nat-20 / Würfel-Burst-Partikel (auch sichtbar wenn Grund-FX aus ist)
    for (let i = fxBurstParticles.length - 1; i >= 0; i--) {
      const b = fxBurstParticles[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 0.05 * dt;
      b.life -= b.decay * dt;
      if (b.life <= 0) {
        fxBurstParticles.splice(i, 1);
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
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;

    fxRafId = requestAnimationFrame(step);
  };

  fxLastTime = 0;
  fxRafId = requestAnimationFrame(step);
}

function stopTabletopFxLoop() {
  if (fxRafId !== null) {
    cancelAnimationFrame(fxRafId);
    fxRafId = null;
  }
}

// ==========================================
// WAKE LOCK (DISPLAY WACHHALTEN AM TISCH)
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

// ==========================================
// SPIELTISCH ÖFFNEN / SCHLIESSEN / STEUERN
// ==========================================
function openTabletop(initialMode = 'life') {
  const modal = document.getElementById('tabletop-overlay');
  if (!modal) return;
  tabletopState.open = true;
  tabletopState.mode = initialMode === 'dice' ? 'dice' : 'life';
  modal.classList.remove('hidden');
  modal.classList.add('flex');
  renderTabletop();
  startTabletopFxLoop();
}

function closeTabletop() {
  const modal = document.getElementById('tabletop-overlay');
  tabletopState.open = false;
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
  tabletopState.mode = mode === 'dice' ? 'dice' : 'life';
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

function setTabletopBiome(biomeKey) {
  tabletopState.biome = biomeKey;
  const canvas = document.getElementById('tabletop-fx-canvas');
  if (canvas) initTabletopParticles(canvas.width, canvas.height);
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
// 3D-WÜRFEL (W20, ECHTER 3D-W6 & 3D-MÜNZE)
// ==========================================
function setDiceType(type) {
  if (!['d20', 'd6', 'coin'].includes(type)) return;
  tabletopState.diceType = type;
  tabletopState.highRollResults = null;
  renderTabletop();
}

function getD6RotationForFace(face) {
  // Exakte 3D-Zielrotation für die 6 Würfelflächen
  const baseMap = {
    1: { x: 0, y: 0 },
    2: { x: -90, y: 0 },
    3: { x: 0, y: -90 },
    4: { x: 0, y: 90 },
    5: { x: 90, y: 0 },
    6: { x: 180, y: 0 }
  };
  const target = baseMap[face] || baseMap[1];
  // Mehrfache volle Drehungen addieren für sattes 3D-Roll-Gefühl
  const spinsX = (Math.floor(tabletopState.d6Rot.x / 360) + 2 + Math.floor(Math.random() * 2)) * 360;
  const spinsY = (Math.floor(tabletopState.d6Rot.y / 360) + 2 + Math.floor(Math.random() * 2)) * 360;
  return { x: spinsX + target.x, y: spinsY + target.y };
}

function rollTabletopDice() {
  if (tabletopState.diceRolling) return;
  tabletopState.diceRolling = true;
  tabletopState.highRollResults = null;

  if (tabletopState.diceType === 'd20') {
    const rolled = 1 + Math.floor(Math.random() * 20);
    tabletopState.diceValue = rolled;
    tabletopState.d20SpinCount += 1;
    renderTabletop();

    setTimeout(() => {
      tabletopState.diceRolling = false;
      tabletopState.diceHistory.unshift({ label: 'W20', value: String(rolled), special: rolled === 20 ? 'crit' : rolled === 1 ? 'fail' : '' });
      tabletopState.diceHistory = tabletopState.diceHistory.slice(0, 6);
      if (rolled === 20) triggerDiceBurst('#f0cf85', 36);
      else if (rolled === 1) triggerDiceBurst('#ef4444', 20);
      renderTabletop();
    }, 620);
  } else if (tabletopState.diceType === 'd6') {
    const rolled = 1 + Math.floor(Math.random() * 6);
    tabletopState.diceValue = rolled;
    tabletopState.d6Rot = getD6RotationForFace(rolled);
    renderTabletop();

    setTimeout(() => {
      tabletopState.diceRolling = false;
      tabletopState.diceHistory.unshift({ label: 'W6', value: String(rolled), special: rolled === 6 ? 'crit' : '' });
      tabletopState.diceHistory = tabletopState.diceHistory.slice(0, 6);
      if (rolled === 6) triggerDiceBurst('#f0cf85', 22);
      renderTabletop();
    }, 760);
  } else {
    const isHeads = Math.random() < 0.5;
    tabletopState.coinResult = isHeads ? 'Kopf' : 'Zahl';
    tabletopState.coinSpinCount += 1;
    renderTabletop();

    setTimeout(() => {
      tabletopState.diceRolling = false;
      tabletopState.diceHistory.unshift({ label: 'Münze', value: tabletopState.coinResult, special: isHeads ? 'crit' : '' });
      tabletopState.diceHistory = tabletopState.diceHistory.slice(0, 6);
      triggerDiceBurst('#d4a853', 16);
      renderTabletop();
    }, 700);
  }
}

function rollPodStartPlayer() {
  const count = Math.max(2, tabletopState.playerCount);
  let rolls = [];
  let winnerIdx = 0;

  // Gleichstand sauber auflösen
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
  renderTabletop();
}

// ==========================================
// SPIELTISCH RENDERN
// ==========================================
function renderTabletop() {
  const overlay = document.getElementById('tabletop-overlay');
  if (!overlay || !tabletopState.open) return;

  const deck = typeof getActiveDeck === 'function' ? getActiveDeck() : null;
  const cmd = deck?.commanderId && typeof getCardById === 'function' ? getCardById(deck.commanderId) : null;
  const activeBiome = resolveActiveBiome();
  const pal = getBiomePalette(activeBiome);

  // Hintergrund-Artwork & Biom-Aura aktualisieren
  const artEl = document.getElementById('tabletop-bg-art');
  const auraEl = document.getElementById('tabletop-bg-aura');
  const subtitleEl = document.getElementById('tabletop-commander-label');
  if (artEl) {
    const safeUrl = String(cmd?.image || '').replace(/'/g, '%27').replace(/"/g, '%22');
    artEl.style.backgroundImage = safeUrl ? `url('${safeUrl}')` : 'none';
  }
  if (auraEl) {
    const cmdAura = cmd && typeof buildManaAuraGradient === 'function' ? buildManaAuraGradient(cmd.color_identity) : '';
    auraEl.style.background = pal ? pal.aura : cmdAura;
  }
  if (subtitleEl) {
    subtitleEl.textContent = cmd ? `${cmd.name.split(',')[0]} · ${TABLETOP_BIOMES.find(b => b.key === tabletopState.biome)?.label || 'Auto'}` : 'Magic Spieltisch';
  }

  // Mode-Buttons & Wake-Lock
  document.getElementById('tt-mode-life-btn')?.classList.toggle('active', tabletopState.mode === 'life');
  document.getElementById('tt-mode-dice-btn')?.classList.toggle('active', tabletopState.mode === 'dice');
  const wakeBtn = document.getElementById('tt-wake-btn');
  if (wakeBtn) {
    wakeBtn.className = `px-2.5 py-1 rounded-lg border text-[10px] font-semibold transition active:scale-95 ${
      tabletopState.wakeLockEnabled
        ? 'bg-gold-400/20 border-gold-400/45 text-gold-300'
        : 'bg-black/45 border-white/15 text-zinc-300'
    }`;
    wakeBtn.textContent = tabletopState.wakeLockEnabled ? 'Wach: An' : 'Wachhalten';
  }

  // Biom-Auswahlleiste
  const biomeBar = document.getElementById('tabletop-biome-bar');
  if (biomeBar) {
    biomeBar.innerHTML = TABLETOP_BIOMES.map(b => `
      <button onclick="setTabletopBiome('${b.key}')" class="shrink-0 px-2.5 py-1 rounded-lg border text-[10px] font-semibold transition active:scale-95 ${
        tabletopState.biome === b.key
          ? 'bg-zinc-100 border-zinc-100 text-obsidian-950'
          : 'bg-black/45 border-white/10 text-zinc-300 hover:border-white/25'
      }">${escapeHtml(b.label)}</button>
    `).join('');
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

      return `
        <div class="relative rounded-2xl bg-black/50 backdrop-blur-md border ${dangerLife ? 'border-red-500/45' : 'border-white/12'} flex flex-col justify-between overflow-hidden min-h-[195px] ${count === 1 ? 'min-h-[320px]' : ''} ${shouldRotate ? 'rotate-180' : ''}">
          <!-- Tap-Zonen links (-1) / rechts (+1) -->
          <div class="absolute inset-0 grid grid-cols-2 z-0">
            <button onclick="adjustPlayerLife(${idx}, -1)" aria-label="Minus 1 Leben" class="active:bg-red-500/15 transition"></button>
            <button onclick="adjustPlayerLife(${idx}, 1)" aria-label="Plus 1 Leben" class="active:bg-emerald-500/15 transition"></button>
          </div>

          <!-- Header -->
          <div class="relative z-10 flex items-center justify-between px-3 pt-2.5 pointer-events-none">
            <span class="text-[11px] font-semibold text-zinc-300">${idx === 0 && cmd ? escapeHtml(cmd.name.split(',')[0]) : escapeHtml(p.name)}</span>
            <button onclick="togglePlayerExtras(${idx})" class="pointer-events-auto px-2 py-0.5 rounded-md bg-white/[0.08] border border-white/10 text-[10px] font-semibold text-zinc-200 active:scale-95">
              ${p.cmdDmg > 0 || p.poison > 0 || p.tax > 0 ? `CMD ${p.cmdDmg} · Gift ${p.poison}` : 'Details ▾'}
            </button>
          </div>

          <!-- Zentrale Lebenspunkte -->
          <div class="relative z-10 flex items-center justify-between px-3 py-2 pointer-events-none">
            <button onclick="adjustPlayerLife(${idx}, -5)" class="pointer-events-auto px-2.5 py-2 rounded-xl bg-black/45 border border-white/10 text-xs font-bold text-zinc-300 active:scale-90">−5</button>
            <div class="text-center">
              <div class="text-5xl ${count === 1 ? 'text-7xl' : count === 4 ? 'text-4xl' : 'text-6xl'} font-extrabold tabular-nums tracking-tight ${dangerLife ? 'text-red-400' : 'text-white'} drop-shadow">
                ${p.life}
              </div>
              <div class="h-4 text-xs font-bold tabular-nums ${p.delta > 0 ? 'text-emerald-400' : p.delta < 0 ? 'text-red-400' : 'opacity-0'}">
                ${p.delta > 0 ? `+${p.delta}` : p.delta < 0 ? `${p.delta}` : '0'}
              </div>
            </div>
            <button onclick="adjustPlayerLife(${idx}, 5)" class="pointer-events-auto px-2.5 py-2 rounded-xl bg-black/45 border border-white/10 text-xs font-bold text-zinc-300 active:scale-90">+5</button>
          </div>

          <!-- Footer / Extras (Commander-Schaden, Gift, Steuer) -->
          <div class="relative z-10 px-3 pb-2.5">
            ${isExpanded ? `
              <div class="grid grid-cols-3 gap-1.5 pt-2 border-t border-white/10 text-center">
                <div class="rounded-lg bg-black/55 border ${dangerCmd ? 'border-amber-400/50' : 'border-white/10'} p-1.5 space-y-1">
                  <p class="text-[9px] uppercase tracking-wider text-zinc-400">CMD-Dmg</p>
                  <div class="flex items-center justify-between gap-1">
                    <button onclick="adjustPlayerCounter(${idx}, 'cmdDmg', -1)" class="w-5 h-5 rounded bg-white/10 text-xs font-bold">−</button>
                    <span class="text-xs font-bold tabular-nums ${dangerCmd ? 'text-amber-300' : 'text-zinc-100'}">${p.cmdDmg}</span>
                    <button onclick="adjustPlayerCounter(${idx}, 'cmdDmg', 1)" class="w-5 h-5 rounded bg-white/10 text-xs font-bold">+</button>
                  </div>
                </div>
                <div class="rounded-lg bg-black/55 border ${dangerPoison ? 'border-emerald-400/50' : 'border-white/10'} p-1.5 space-y-1">
                  <p class="text-[9px] uppercase tracking-wider text-zinc-400">Gift</p>
                  <div class="flex items-center justify-between gap-1">
                    <button onclick="adjustPlayerCounter(${idx}, 'poison', -1)" class="w-5 h-5 rounded bg-white/10 text-xs font-bold">−</button>
                    <span class="text-xs font-bold tabular-nums ${dangerPoison ? 'text-emerald-300' : 'text-zinc-100'}">${p.poison}</span>
                    <button onclick="adjustPlayerCounter(${idx}, 'poison', 1)" class="w-5 h-5 rounded bg-white/10 text-xs font-bold">+</button>
                  </div>
                </div>
                <div class="rounded-lg bg-black/55 border border-white/10 p-1.5 space-y-1">
                  <p class="text-[9px] uppercase tracking-wider text-zinc-400">Tax</p>
                  <div class="flex items-center justify-between gap-1">
                    <button onclick="adjustPlayerCounter(${idx}, 'tax', -2)" class="w-5 h-5 rounded bg-white/10 text-xs font-bold">−</button>
                    <span class="text-xs font-bold tabular-nums text-gold-300">+${p.tax}</span>
                    <button onclick="adjustPlayerCounter(${idx}, 'tax', 2)" class="w-5 h-5 rounded bg-white/10 text-xs font-bold">+</button>
                  </div>
                </div>
              </div>
            ` : `
              <div class="flex items-center justify-between text-[10px] text-zinc-500 pointer-events-none">
                <span>−1 links tippen</span>
                <span>+1 rechts tippen</span>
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
    // 3D-WÜRFEL & MÜNZWURF ANSICHT
    const isCrit = tabletopState.diceType === 'd20' && tabletopState.diceValue === 20 && !tabletopState.diceRolling;
    const isFail = tabletopState.diceType === 'd20' && tabletopState.diceValue === 1 && !tabletopState.diceRolling;

    let diceStageHtml = '';
    if (tabletopState.diceType === 'd20') {
      const spinAngle = tabletopState.d20SpinCount * 720;
      diceStageHtml = `
        <button onclick="rollTabletopDice()" class="df-d20-wrap group focus:outline-none">
          <div class="df-d20-crystal ${tabletopState.diceRolling ? 'is-rolling' : ''} ${isCrit ? 'is-crit' : ''} ${isFail ? 'is-fail' : ''}" style="transform: rotateY(${spinAngle}deg) rotateX(${tabletopState.diceRolling ? 32 : 8}deg);">
            <svg class="w-40 h-40" viewBox="0 0 200 200">
              <defs>
                <linearGradient id="d20grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#272b3b"/>
                  <stop offset="50%" stop-color="#141720"/>
                  <stop offset="100%" stop-color="#0b0c10"/>
                </linearGradient>
              </defs>
              <!-- Außen-Ikosaeder -->
              <polygon points="100,10 178,55 178,145 100,190 22,145 22,55" fill="url(#d20grad)" stroke="${isCrit ? '#fde047' : isFail ? '#f87171' : '#d4a853'}" stroke-width="3.5" stroke-linejoin="round"/>
              <!-- Innere Facetten -->
              <polygon points="100,44 150,132 50,132" fill="rgba(212,168,83,0.10)" stroke="${isCrit ? '#fde047' : '#d4a853'}" stroke-width="2" stroke-linejoin="round"/>
              <line x1="100" y1="10" x2="100" y2="44" stroke="rgba(212,168,83,0.55)" stroke-width="1.8"/>
              <line x1="178" y1="55" x2="100" y2="44" stroke="rgba(212,168,83,0.4)" stroke-width="1.5"/>
              <line x1="22" y1="55" x2="100" y2="44" stroke="rgba(212,168,83,0.4)" stroke-width="1.5"/>
              <line x1="178" y1="55" x2="150" y2="132" stroke="rgba(212,168,83,0.45)" stroke-width="1.5"/>
              <line x1="22" y1="55" x2="50" y2="132" stroke="rgba(212,168,83,0.45)" stroke-width="1.5"/>
              <line x1="178" y1="145" x2="150" y2="132" stroke="rgba(212,168,83,0.5)" stroke-width="1.5"/>
              <line x1="22" y1="145" x2="50" y2="132" stroke="rgba(212,168,83,0.5)" stroke-width="1.5"/>
              <line x1="100" y1="190" x2="150" y2="132" stroke="rgba(212,168,83,0.55)" stroke-width="1.8"/>
              <line x1="100" y1="190" x2="50" y2="132" stroke="rgba(212,168,83,0.55)" stroke-width="1.8"/>
            </svg>
            <span class="df-d20-number ${isCrit ? 'text-gold-300' : isFail ? 'text-red-400' : 'text-white'}">${tabletopState.diceRolling ? '…' : tabletopState.diceValue}</span>
          </div>
          <p class="text-[11px] font-medium ${isCrit ? 'text-gold-300' : isFail ? 'text-red-300' : 'text-zinc-400'} mt-3">
            ${isCrit ? 'Natural 20!' : isFail ? 'Kritische 1!' : 'Zum Würfeln auf den W20 tippen'}
          </p>
        </button>
      `;
    } else if (tabletopState.diceType === 'd6') {
      const pipLayouts = {
        1: [5],
        2: [1, 9],
        3: [1, 5, 9],
        4: [1, 3, 7, 9],
        5: [1, 3, 5, 7, 9],
        6: [1, 3, 4, 6, 7, 9]
      };
      const renderFace = (n, cls) => {
        const active = new Set(pipLayouts[n]);
        const dots = Array.from({ length: 9 }, (_, i) =>
          `<span class="df-pip ${active.has(i + 1) ? 'opacity-100' : 'opacity-0'}"></span>`
        ).join('');
        return `<div class="df-cube-face ${cls}">${dots}</div>`;
      };
      diceStageHtml = `
        <button onclick="rollTabletopDice()" class="flex flex-col items-center focus:outline-none py-4">
          <div class="df-cube-scene">
            <div class="df-cube" style="transform: rotateX(${tabletopState.d6Rot.x}deg) rotateY(${tabletopState.d6Rot.y}deg);">
              ${renderFace(1, 'face-1')}
              ${renderFace(2, 'face-2')}
              ${renderFace(3, 'face-3')}
              ${renderFace(4, 'face-4')}
              ${renderFace(5, 'face-5')}
              ${renderFace(6, 'face-6')}
            </div>
          </div>
          <p class="text-[11px] font-medium text-zinc-300 mt-7">
            ${tabletopState.diceRolling ? 'Würfelt…' : `Ergebnis: ${tabletopState.diceValue} · Tippen zum Würfeln`}
          </p>
        </button>
      `;
    } else {
      const spinDeg = tabletopState.coinSpinCount * 1080 + (tabletopState.coinResult === 'Zahl' ? 180 : 0);
      diceStageHtml = `
        <button onclick="rollTabletopDice()" class="flex flex-col items-center focus:outline-none py-3">
          <div class="df-coin-scene">
            <div class="df-coin" style="transform: rotateY(${spinDeg}deg);">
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
          <p class="text-[11px] font-medium text-zinc-300 mt-5">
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

    content.innerHTML = `
      <div class="flex items-center justify-center gap-1.5">
        ${[
          { key: 'd20', label: 'W20' },
          { key: 'd6', label: '3D-W6' },
          { key: 'coin', label: 'Münze' }
        ].map(d => `
          <button onclick="setDiceType('${d.key}')" class="px-3.5 py-1.5 rounded-lg border text-xs font-semibold transition active:scale-95 ${
            tabletopState.diceType === d.key ? 'bg-zinc-100 border-zinc-100 text-obsidian-950' : 'bg-black/45 border-white/15 text-zinc-300'
          }">${d.label}</button>
        `).join('')}
      </div>

      <div class="flex-1 flex flex-col items-center justify-center min-h-[260px]">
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
