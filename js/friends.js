// ==========================================
// DECKFORGE FREUNDE-MODULE:
// 1) Match-Tracker & Freunde-Statistiken (Spiel starten -> speichern -> Winrates)
// 2) Quick-Duell Builder (60-Karten Blitz-Duell & 100-Karten Quick-Commander)
// 3) Streng getrennter Kumpel-Tausch-Binder (eigene localStorage-DB, 0 Vermischung!)
// ==========================================

// ==========================================
// 1) MATCH-TRACKER & FREUNDE-STATISTIKEN
// ==========================================
const matchDraft = {
  playerCount: 2,
  startingLife: 40,
  players: [
    { name: 'Ich', deckName: '', colors: ['W', 'B'] },
    { name: 'Kumpel', deckName: '', colors: ['R'] },
    { name: 'Spieler 3', deckName: '', colors: ['B'] },
    { name: 'Spieler 4', deckName: '', colors: ['U', 'G'] }
  ]
};

function getKnownFriendNames() {
  const counts = new Map();
  (state.matchHistory || []).forEach(m => {
    (m.players || []).forEach(p => {
      const n = String(p.name || '').trim();
      if (!n) return;
      counts.set(n, (counts.get(n) || 0) + 1);
    });
  });
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([n]) => n).slice(0, 8);
}

function openStartMatchModal() {
  const modal = document.getElementById('match-modal');
  if (!modal) return;

  // Aktuelle Tabletop-Spieler als Startwerte übernehmen
  const activeDeck = typeof getActiveDeck === 'function' ? getActiveDeck() : null;
  matchDraft.playerCount = typeof tabletopState !== 'undefined' ? tabletopState.playerCount : 2;
  if (matchDraft.playerCount < 2) matchDraft.playerCount = 2;
  matchDraft.startingLife = (typeof tabletopState !== 'undefined' && tabletopState.startingLife) || 40;

  if (typeof tabletopState !== 'undefined') {
    for (let i = 0; i < 4; i++) {
      const tp = tabletopState.players[i];
      matchDraft.players[i] = {
        name: tp.name || (i === 0 ? 'Ich' : `Spieler ${i + 1}`),
        deckName: tp.deckName || (i === 0 && activeDeck ? activeDeck.name : tp.commanderName || ''),
        colors: Array.isArray(tp.colors) ? [...tp.colors] : []
      };
    }
  }

  renderStartMatchModal();
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeMatchModal() {
  const modal = document.getElementById('match-modal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

function setMatchDraftCount(count) {
  matchDraft.playerCount = [2, 4].includes(count) ? count : 2;
  renderStartMatchModal();
}

function setMatchDraftLife(life) {
  matchDraft.startingLife = life === 20 ? 20 : 40;
  renderStartMatchModal();
}

function updateMatchDraftField(idx, field, val) {
  if (!matchDraft.players[idx]) return;
  matchDraft.players[idx][field] = String(val || '');
}

function applyKnownFriendName(idx, name) {
  if (!matchDraft.players[idx]) return;
  matchDraft.players[idx].name = name;
  // Letzte gespielte Farben/Deck dieses Freundes als Komfort-Vorschlag übernehmen
  const lastMatch = (state.matchHistory || []).find(m =>
    (m.players || []).some(p => p.name.toLowerCase() === name.toLowerCase())
  );
  if (lastMatch) {
    const found = lastMatch.players.find(p => p.name.toLowerCase() === name.toLowerCase());
    if (found) {
      if (!matchDraft.players[idx].deckName && found.deckName) matchDraft.players[idx].deckName = found.deckName;
      if (Array.isArray(found.colors) && found.colors.length > 0) matchDraft.players[idx].colors = [...found.colors];
    }
  }
  renderStartMatchModal();
}

function toggleMatchDraftColor(idx, color) {
  const p = matchDraft.players[idx];
  if (!p) return;
  const order = ['W', 'U', 'B', 'R', 'G'];
  if (p.colors.includes(color)) {
    p.colors = p.colors.filter(c => c !== color);
  } else {
    p.colors = order.filter(c => c === color || p.colors.includes(c));
  }
  renderStartMatchModal();
}

function renderStartMatchModal() {
  const titleEl = document.getElementById('match-modal-title');
  const subEl = document.getElementById('match-modal-subtitle');
  const body = document.getElementById('match-modal-body');
  if (!body) return;

  if (titleEl) titleEl.textContent = 'Neues Spiel starten';
  if (subEl) subEl.textContent = 'Namen, Decks & Farben wählen – Ergebnis wird für eure Statistik gespeichert';

  const knownFriends = getKnownFriendNames();

  const playerRows = matchDraft.players.slice(0, matchDraft.playerCount).map((p, idx) => `
    <div class="df-card-inset rounded-xl p-3 space-y-2">
      <div class="flex items-center justify-between gap-2">
        <span class="text-[10px] font-bold uppercase tracking-wider text-gold-300">Spieler ${idx + 1}</span>
        <div class="flex items-center gap-1">
          ${['W', 'U', 'B', 'R', 'G'].map(c => `
            <button onclick="toggleMatchDraftColor(${idx}, '${c}')" class="w-6 h-6 rounded-full flex items-center justify-center transition active:scale-90 ${
              p.colors.includes(c) ? 'ring-2 ring-gold-400 scale-105' : 'opacity-35 hover:opacity-75'
            }"><span class="mana-pip pip-${c}">${c}</span></button>
          `).join('')}
        </div>
      </div>
      <div class="grid grid-cols-2 gap-2">
        <input
          type="text"
          value="${escapeAttr(p.name)}"
          oninput="updateMatchDraftField(${idx}, 'name', this.value)"
          placeholder="Spielername..."
          class="px-2.5 py-2 rounded-lg bg-obsidian-950 border border-white/10 text-xs text-zinc-100 focus:outline-none focus:border-gold-400/60"
        />
        <input
          type="text"
          value="${escapeAttr(p.deckName)}"
          oninput="updateMatchDraftField(${idx}, 'deckName', this.value)"
          placeholder="Deck / Commander..."
          class="px-2.5 py-2 rounded-lg bg-obsidian-950 border border-white/10 text-xs text-zinc-100 focus:outline-none focus:border-gold-400/60"
        />
      </div>
      ${knownFriends.length > 0 ? `
        <div class="flex items-center gap-1 overflow-x-auto no-scrollbar">
          ${knownFriends.map(fn => `
            <button onclick="applyKnownFriendName(${idx}, '${escapeAttr(fn)}')" class="shrink-0 px-2 py-0.5 rounded-md bg-obsidian-950 border border-white/10 text-[10px] text-zinc-300 hover:border-gold-400/40 active:scale-95">
              ${escapeHtml(fn)}
            </button>
          `).join('')}
        </div>
      ` : ''}
    </div>
  `).join('');

  body.innerHTML = `
    <div class="grid grid-cols-2 gap-2">
      <div class="df-segmented grid-cols-2">
        <button onclick="setMatchDraftCount(2)" class="df-seg-btn ${matchDraft.playerCount === 2 ? 'active' : ''}">2 Spieler</button>
        <button onclick="setMatchDraftCount(4)" class="df-seg-btn ${matchDraft.playerCount === 4 ? 'active' : ''}">4 Spieler</button>
      </div>
      <div class="df-segmented grid-cols-2">
        <button onclick="setMatchDraftLife(40)" class="df-seg-btn ${matchDraft.startingLife === 40 ? 'active' : ''}">40 Leben</button>
        <button onclick="setMatchDraftLife(20)" class="df-seg-btn ${matchDraft.startingLife === 20 ? 'active' : ''}">20 Leben</button>
      </div>
    </div>

    <div class="space-y-2">${playerRows}</div>

    <div class="flex gap-2 pt-1">
      <button onclick="startTrackedMatch(false)" class="flex-1 py-2.5 rounded-xl bg-obsidian-850 border border-white/12 text-xs font-semibold text-zinc-100 active:scale-95">
        Starten
      </button>
      <button onclick="startTrackedMatch(true)" class="flex-1 py-2.5 rounded-xl bg-zinc-100 text-obsidian-950 text-xs font-bold active:scale-95">
        Im Vollbild starten
      </button>
    </div>
  `;
}

function startTrackedMatch(enterFullscreen = false) {
  if (typeof tabletopState === 'undefined') return;
  tabletopState.playerCount = matchDraft.playerCount;
  tabletopState.startingLife = matchDraft.startingLife;

  for (let i = 0; i < matchDraft.playerCount; i++) {
    const src = matchDraft.players[i];
    const tp = tabletopState.players[i];
    tp.name = String(src.name || '').trim() || `Spieler ${i + 1}`;
    tp.deckName = String(src.deckName || '').trim();
    tp.colors = Array.isArray(src.colors) ? [...src.colors] : [];
    tp.life = matchDraft.startingLife;
    tp.cmdDmg = 0;
    tp.cmdFrom = [0, 0, 0, 0];
    tp.poison = 0;
    tp.tax = 0;
    tp.delta = 0;
    tp.lifeHistory = [];
    if (typeof canvasWorlds !== 'undefined') canvasWorlds.delete(`player-${i}`);
  }

  tabletopState.activeMatch = {
    startedAt: new Date().toISOString(),
    startingLife: matchDraft.startingLife,
    format: matchDraft.startingLife === 20 ? 'Blitz-Duell (20)' : 'Commander (40)',
    playerCount: matchDraft.playerCount
  };
  tabletopState.expandedPlayerExtras = null;
  tabletopState.fullscreenMenuOpen = false;
  tabletopState.mode = 'life';
  if (enterFullscreen) tabletopState.fullscreen = true;

  closeMatchModal();
  if (!tabletopState.open && typeof openTabletop === 'function') {
    openTabletop('life');
  } else if (typeof renderTabletop === 'function') {
    renderTabletop();
  }
  showToast(`Partie gestartet (${matchDraft.startingLife} Leben) – viel Spaß!`);
}

function openFinishMatchModal() {
  const modal = document.getElementById('match-modal');
  const titleEl = document.getElementById('match-modal-title');
  const subEl = document.getElementById('match-modal-subtitle');
  const body = document.getElementById('match-modal-body');
  if (!modal || !body || typeof tabletopState === 'undefined') return;

  if (titleEl) titleEl.textContent = 'Partie beenden & speichern';
  if (subEl) subEl.textContent = 'Wer hat gewonnen? Wird direkt in eurer Freunde-Statistik gespeichert';

  const count = Math.max(2, tabletopState.playerCount);
  const players = tabletopState.players.slice(0, count);
  // Höchstes Restleben als Vorschlag hervorheben
  const maxLife = Math.max(...players.map(p => p.life));

  body.innerHTML = `
    <div class="space-y-2">
      ${players.map((p, idx) => {
        const isLeader = p.life === maxLife && p.life > 0;
        return `
          <button onclick="saveFinishedMatch(${idx})" class="w-full text-left rounded-xl p-3 border flex items-center justify-between gap-3 active:scale-[0.99] transition ${
            isLeader
              ? 'bg-gold-400/15 border-gold-400/50 text-white'
              : 'bg-obsidian-950 border-white/10 text-zinc-200 hover:border-white/25'
          }">
            <div class="min-w-0">
              <div class="flex items-center gap-1.5">
                <span class="flex items-center gap-0.5">${renderIdentityPips(p.colors)}</span>
                <span class="text-sm font-bold truncate">${escapeHtml(p.name)}</span>
                ${isLeader ? '<span class="px-1.5 py-0.5 rounded bg-gold-400/20 text-gold-300 text-[9px] font-bold">Führt</span>' : ''}
              </div>
              <p class="text-[11px] text-zinc-400 truncate mt-0.5">${escapeHtml(p.deckName || p.commanderName || getColorComboLabel(p.colors))}</p>
            </div>
            <div class="text-right shrink-0">
              <p class="text-sm font-extrabold tabular-nums ${p.life <= 0 ? 'text-red-400' : 'text-zinc-100'}">${p.life} LP</p>
              <p class="text-[10px] text-gold-300 font-semibold">Sieger →</p>
            </div>
          </button>
        `;
      }).join('')}
    </div>

    <div class="flex gap-2 pt-1">
      <button onclick="saveFinishedMatch(-1)" class="flex-1 py-2.5 rounded-xl bg-obsidian-950 border border-white/12 text-xs font-semibold text-zinc-300 active:scale-95">
        Unentschieden speichern
      </button>
      <button onclick="discardActiveMatch()" class="px-3.5 py-2.5 rounded-xl bg-red-500/10 border border-red-500/25 text-xs font-semibold text-red-300 active:scale-95">
        Verwerfen
      </button>
    </div>
  `;

  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function discardActiveMatch() {
  if (typeof tabletopState !== 'undefined') tabletopState.activeMatch = null;
  closeMatchModal();
  if (typeof renderTabletop === 'function') renderTabletop();
  showToast('Laufende Partie verworfen');
}

function saveFinishedMatch(winnerIdx) {
  if (typeof tabletopState === 'undefined') return;
  const count = Math.max(2, tabletopState.playerCount);
  const active = tabletopState.activeMatch;
  const now = new Date();
  const startedMs = active?.startedAt ? Date.parse(active.startedAt) : now.getTime();
  const durationMin = Math.max(1, Math.round((now.getTime() - startedMs) / 60000));

  const players = tabletopState.players.slice(0, count).map(p => ({
    name: p.name,
    deckName: p.deckName || p.commanderName || '',
    colors: Array.isArray(p.colors) ? [...p.colors] : [],
    finalLife: p.life
  }));

  const winnerName = winnerIdx >= 0 && players[winnerIdx] ? players[winnerIdx].name : 'Unentschieden';
  const entry = {
    id: `match-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    date: now.toISOString(),
    durationMin,
    format: active?.format || (tabletopState.startingLife === 20 ? 'Blitz-Duell (20)' : 'Commander (40)'),
    startingLife: active?.startingLife || tabletopState.startingLife || 40,
    winnerName,
    players
  };

  if (!Array.isArray(state.matchHistory)) state.matchHistory = [];
  state.matchHistory.unshift(entry);
  tabletopState.activeMatch = null;
  saveState({ touchData: true, touchActiveDeck: false });
  if (typeof renderTabletop === 'function') renderTabletop();

  showToast(`Partie gespeichert! Sieger: ${winnerName}`);
  openStatsModal();
}

function deleteMatchEntry(matchId) {
  state.matchHistory = (state.matchHistory || []).filter(m => m.id !== matchId);
  saveState({ touchData: true, touchActiveDeck: false });
  renderStatsModal();
  showToast('Partie entfernt');
}

function openStatsModal() {
  const modal = document.getElementById('match-modal');
  if (!modal) return;
  renderStatsModal();
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function computeMatchStatistics(history = state.matchHistory || []) {
  const byPlayer = new Map();
  const byColorCombo = new Map();
  const byDeck = new Map();
  const headToHead = new Map();

  for (const m of history) {
    const players = Array.isArray(m.players) ? m.players : [];
    const winner = String(m.winnerName || '');

    for (const p of players) {
      const name = String(p.name || '').trim() || 'Unbekannt';
      const isWin = winner && winner !== 'Unentschieden' && winner.toLowerCase() === name.toLowerCase();

      // Spieler-Gesamt
      const pr = byPlayer.get(name) || { name, games: 0, wins: 0 };
      pr.games += 1;
      if (isWin) pr.wins += 1;
      byPlayer.set(name, pr);

      // Farben-Statistik
      const colorKey = ['W', 'U', 'B', 'R', 'G'].filter(c => (p.colors || []).includes(c)).join('');
      const colorLabel = typeof getColorComboLabel === 'function' ? getColorComboLabel(p.colors) : (colorKey || 'Farblos');
      const cr = byColorCombo.get(colorKey) || { key: colorKey, label: colorLabel, colors: colorKey.split(''), games: 0, wins: 0 };
      cr.games += 1;
      if (isWin) cr.wins += 1;
      byColorCombo.set(colorKey, cr);

      // Deck-Statistik
      const deckLabel = String(p.deckName || '').trim();
      if (deckLabel) {
        const dr = byDeck.get(deckLabel) || { name: deckLabel, colors: p.colors || [], games: 0, wins: 0 };
        dr.games += 1;
        if (isWin) dr.wins += 1;
        byDeck.set(deckLabel, dr);
      }
    }

    // Paarungen (wer hat wie oft gegen wen gespielt)
    for (let i = 0; i < players.length; i++) {
      for (let j = i + 1; j < players.length; j++) {
        const a = players[i].name;
        const b = players[j].name;
        const pair = [a, b].sort((x, y) => x.localeCompare(y));
        const key = `${pair[0]} ↔ ${pair[1]}`;
        const rec = headToHead.get(key) || { p1: pair[0], p2: pair[1], games: 0, p1Wins: 0, p2Wins: 0 };
        rec.games += 1;
        if (winner.toLowerCase() === pair[0].toLowerCase()) rec.p1Wins += 1;
        if (winner.toLowerCase() === pair[1].toLowerCase()) rec.p2Wins += 1;
        headToHead.set(key, rec);
      }
    }
  }

  return {
    totalMatches: history.length,
    players: [...byPlayer.values()].sort((a, b) => (b.wins - a.wins) || (b.games - a.games)),
    colorCombos: [...byColorCombo.values()].sort((a, b) => b.games - a.games),
    decks: [...byDeck.values()].sort((a, b) => b.games - a.games),
    headToHead: [...headToHead.values()].sort((a, b) => b.games - a.games)
  };
}

function renderStatsModal() {
  const titleEl = document.getElementById('match-modal-title');
  const subEl = document.getElementById('match-modal-subtitle');
  const body = document.getElementById('match-modal-body');
  if (!body) return;

  const history = state.matchHistory || [];
  const stats = computeMatchStatistics(history);

  if (titleEl) titleEl.textContent = 'Freunde-Statistiken';
  if (subEl) subEl.textContent = `${stats.totalMatches} gespielte ${stats.totalMatches === 1 ? 'Partie' : 'Partien'} · Head-to-Head, Farben & Decks`;

  if (stats.totalMatches === 0) {
    body.innerHTML = `
      <div class="df-card-inset rounded-2xl p-6 text-center space-y-3">
        <p class="text-xs font-semibold text-zinc-200">Noch keine Partien gespeichert</p>
        <p class="text-[11px] text-zinc-400 leading-relaxed">
          Starte einfach über <strong>„Spiel starten“</strong> eine Runde mit Namen, Farben & Decks. Am Ende tippst du auf den Sieger und eure gemeinsame Statistik wächst automatisch mit!
        </p>
        <button onclick="openStartMatchModal()" class="px-4 py-2 rounded-xl bg-zinc-100 text-obsidian-950 text-xs font-bold active:scale-95">
          Erstes Spiel starten
        </button>
      </div>
    `;
    return;
  }

  const playersHtml = stats.players.map(p => {
    const wr = Math.round((p.wins / Math.max(1, p.games)) * 100);
    return `
      <div class="df-card-inset rounded-xl px-3 py-2 flex items-center justify-between gap-2">
        <div class="min-w-0">
          <p class="text-xs font-bold text-zinc-100 truncate">${escapeHtml(p.name)}</p>
          <p class="text-[10px] text-zinc-400">${p.games} ${p.games === 1 ? 'Partie' : 'Partien'} · ${p.wins} ${p.wins === 1 ? 'Sieg' : 'Siege'}</p>
        </div>
        <span class="px-2 py-0.5 rounded-md bg-gold-400/15 border border-gold-400/35 text-gold-300 text-[11px] font-bold tabular-nums">${wr}% WR</span>
      </div>
    `;
  }).join('');

  const h2hHtml = stats.headToHead.length > 0 ? `
    <div class="space-y-1.5">
      <p class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Direktvergleich (Head-to-Head)</p>
      ${stats.headToHead.slice(0, 6).map(h => `
        <div class="df-card-inset rounded-xl px-3 py-2 flex items-center justify-between text-xs">
          <span class="font-semibold text-zinc-200 truncate">${escapeHtml(h.p1)} <span class="text-zinc-500">vs.</span> ${escapeHtml(h.p2)}</span>
          <span class="text-[11px] font-bold text-gold-300 tabular-nums shrink-0">${h.p1Wins} : ${h.p2Wins} <span class="text-zinc-500 font-normal">(${h.games}×)</span></span>
        </div>
      `).join('')}
    </div>
  ` : '';

  const colorsHtml = stats.colorCombos.length > 0 ? `
    <div class="space-y-1.5">
      <p class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Gespielte Farben & Winrates</p>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        ${stats.colorCombos.slice(0, 8).map(c => {
          const wr = Math.round((c.wins / Math.max(1, c.games)) * 100);
          return `
            <div class="df-card-inset rounded-xl px-2.5 py-2 flex items-center justify-between gap-2">
              <div class="flex items-center gap-1.5 min-w-0">
                <span class="flex items-center gap-0.5 shrink-0">${renderIdentityPips(c.colors)}</span>
                <span class="text-[11px] font-medium text-zinc-200 truncate">${escapeHtml(c.label)}</span>
              </div>
              <span class="text-[10px] text-zinc-400 tabular-nums shrink-0">${c.games}× · <strong class="text-gold-300">${wr}%</strong></span>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  ` : '';

  const decksHtml = stats.decks.length > 0 ? `
    <div class="space-y-1.5">
      <p class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Decks & Commander</p>
      <div class="space-y-1.5">
        ${stats.decks.slice(0, 8).map(d => {
          const wr = Math.round((d.wins / Math.max(1, d.games)) * 100);
          return `
            <div class="df-card-inset rounded-xl px-3 py-2 flex items-center justify-between gap-2">
              <div class="flex items-center gap-1.5 min-w-0">
                <span class="flex items-center gap-0.5 shrink-0">${renderIdentityPips(d.colors)}</span>
                <span class="text-xs font-semibold text-zinc-200 truncate">${escapeHtml(d.name)}</span>
              </div>
              <span class="text-[10px] text-zinc-400 tabular-nums shrink-0">${d.games}× · <strong class="text-emerald-300">${d.wins} Siege (${wr}%)</strong></span>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  ` : '';

  const historyHtml = `
    <div class="space-y-1.5">
      <p class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Letzte Partien</p>
      <div class="space-y-1.5 max-h-52 overflow-y-auto pr-0.5">
        ${history.slice(0, 15).map(m => `
          <div class="df-card-inset rounded-xl p-2.5 space-y-1">
            <div class="flex items-center justify-between gap-2">
              <span class="text-[11px] font-bold text-gold-300">Sieger: ${escapeHtml(m.winnerName)}</span>
              <div class="flex items-center gap-2">
                <span class="text-[10px] text-zinc-500">${formatDateTime(m.date)} · ${m.durationMin || 1} Min.</span>
                <button onclick="deleteMatchEntry('${escapeAttr(m.id)}')" class="text-[10px] text-zinc-500 hover:text-red-400">✕</button>
              </div>
            </div>
            <div class="flex flex-wrap gap-1.5">
              ${(m.players || []).map(p => `
                <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-obsidian-950 border border-white/10 text-[10px] text-zinc-300">
                  ${renderIdentityPips(p.colors)}
                  <span>${escapeHtml(p.name)}${p.deckName ? ` (${escapeHtml(p.deckName)})` : ''}</span>
                </span>
              `).join('')}
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  body.innerHTML = `
    <div class="space-y-4">
      <div class="space-y-1.5">
        <p class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Spieler-Rangliste</p>
        <div class="space-y-1.5">${playersHtml}</div>
      </div>
      ${h2hHtml}
      ${colorsHtml}
      ${decksHtml}
      ${historyHtml}
      <button onclick="openStartMatchModal()" class="w-full py-2.5 rounded-xl bg-zinc-100 text-obsidian-950 text-xs font-bold active:scale-[0.99]">
        Neues Spiel starten
      </button>
    </div>
  `;
}

// ==========================================
// 2) QUICK-DUELL BUILDER (SCHNELLER 60er BLITZ-DUELL ODER 100er QUICK-COMMANDER)
// ==========================================
const quickDuelState = {
  sourceId: 'own', // 'own' | <friend.id>
  format: 'duel60', // 'duel60' | 'cmd100'
  colors: ['B', 'R'],
  style: 'balanced', // 'aggro' | 'balanced' | 'control'
  avoidUsed: true,
  friendResult: null // Temporäre Vorschau für Kumpel-Quick-Decks (NIEMALS in state.decks!)
};

function openQuickDuelModal() {
  const modal = document.getElementById('quick-duel-modal');
  if (!modal) return;
  if (quickDuelState.sourceId !== 'own' && !(friendBindersState.friends || []).some(f => f.id === quickDuelState.sourceId)) {
    quickDuelState.sourceId = 'own';
  }
  quickDuelState.friendResult = null;
  renderQuickDuelModal();
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeQuickDuelModal() {
  const modal = document.getElementById('quick-duel-modal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

function setQuickDuelSource(sourceId) {
  quickDuelState.sourceId = sourceId || 'own';
  quickDuelState.friendResult = null;
  renderQuickDuelModal();
}

function setQuickDuelFormat(fmt) {
  quickDuelState.format = fmt === 'cmd100' ? 'cmd100' : 'duel60';
  quickDuelState.friendResult = null;
  renderQuickDuelModal();
}

function setQuickDuelStyle(style) {
  quickDuelState.style = ['aggro', 'balanced', 'control'].includes(style) ? style : 'balanced';
  renderQuickDuelModal();
}

function toggleQuickDuelColor(c) {
  const order = ['W', 'U', 'B', 'R', 'G'];
  if (quickDuelState.colors.includes(c)) {
    if (quickDuelState.colors.length > 1) {
      quickDuelState.colors = quickDuelState.colors.filter(x => x !== c);
    }
  } else if (quickDuelState.colors.length < 3) {
    quickDuelState.colors = order.filter(x => x === c || quickDuelState.colors.includes(x));
  } else {
    showToast('Maximal 3 Farben für stabile Quick-Duell-Mana');
  }
  renderQuickDuelModal();
}

function toggleQuickDuelAvoidUsed() {
  quickDuelState.avoidUsed = !quickDuelState.avoidUsed;
  renderQuickDuelModal();
}

function randomizeQuickDuelColors() {
  const all = ['W', 'U', 'B', 'R', 'G'];
  const shuffled = [...all].sort(() => Math.random() - 0.5);
  const count = Math.random() < 0.25 ? 1 : 2;
  const picked = shuffled.slice(0, count);
  quickDuelState.colors = all.filter(c => picked.includes(c));
  renderQuickDuelModal();
}

function getQuickDuelSourceInfo() {
  if (quickDuelState.sourceId !== 'own') {
    const friend = (friendBindersState.friends || []).find(f => f.id === quickDuelState.sourceId);
    if (friend) {
      return { isFriend: true, friend, label: friend.ownerName, rawCards: friend.cards || [] };
    }
  }
  return { isFriend: false, friend: null, label: 'Meine Sammlung', rawCards: state.collection || [] };
}

function getQuickDuelFilteredPool(sourceInfo, colors) {
  const usageIndex = !sourceInfo.isFriend && typeof buildDeckUsageIndex === 'function'
    ? buildDeckUsageIndex('__none__')
    : new Map();

  return sourceInfo.rawCards.filter(c => {
    if (!c || c.is_virtual_basic) return false;
    if (!isColorSubset(c.color_identity, colors)) return false;
    if (quickDuelState.avoidUsed) {
      if (sourceInfo.isFriend) {
        if ((c.freeQty ?? c.quantity ?? 1) <= 0) return false;
      } else if (typeof getCardDeckUsageFromIndex === 'function') {
        if (getCardDeckUsageFromIndex(c, usageIndex).allUsedElsewhere) return false;
      }
    }
    return true;
  });
}

function copyFriendQuickDeckList() {
  const res = quickDuelState.friendResult;
  if (!res) return;
  const lines = [
    `// ${res.deckName} (${res.ownerName})`,
    ...(res.commander ? [`// COMMANDER`, `1 ${res.commander.name}`, ''] : []),
    ...res.cards.map(c => `${c.qty} ${c.name}`)
  ];
  copyTextToClipboard(lines.join('\n'), `Deckliste für ${res.ownerName} kopiert!`);
}

function launchFriendQuickDeckInMatch() {
  const res = quickDuelState.friendResult;
  if (!res) return;
  if (typeof tabletopState !== 'undefined') {
    tabletopState.startingLife = res.format === 'duel60' ? 20 : 40;
    tabletopState.playerCount = Math.max(2, tabletopState.playerCount || 2);
    const p2 = tabletopState.players[1];
    p2.name = res.ownerName;
    p2.deckName = res.deckName;
    p2.colors = [...res.colors];
    if (res.commander) {
      p2.commanderId = res.commander.id || null;
      p2.commanderName = res.commander.name;
      p2.commanderImage = typeof toScryfallArtCrop === 'function' ? toScryfallArtCrop(res.commander.image || '') : (res.commander.image || '');
    }
    tabletopState.players.forEach(p => { p.life = tabletopState.startingLife; });
  }
  closeQuickDuelModal();
  openStartMatchModal();
}

function clearFriendQuickDeckResult() {
  quickDuelState.friendResult = null;
  renderQuickDuelModal();
}

function renderQuickDuelModal() {
  const body = document.getElementById('quick-duel-body');
  if (!body) return;

  // Falls gerade ein Kumpel-Quick-Deck gebaut wurde -> saubere isolierte Deck-Vorschau anzeigen!
  if (quickDuelState.friendResult) {
    const res = quickDuelState.friendResult;
    const lands = res.cards.filter(c => c.isLand);
    const spells = res.cards.filter(c => !c.isLand);
    const landTotal = lands.reduce((a, c) => a + c.qty, 0);
    const spellTotal = spells.reduce((a, c) => a + c.qty, 0);

    body.innerHTML = `
      <div class="df-card-inset rounded-xl p-3 space-y-2 border border-gold-400/30">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <span class="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[9px] font-bold uppercase tracking-wider">Getrennte Kumpel-Vorschau</span>
            <h4 class="text-sm font-bold text-white truncate mt-1">${escapeHtml(res.deckName)}</h4>
            <p class="text-[11px] text-zinc-400">Aus ${escapeHtml(res.ownerName)}s Binder · ${res.totalCards} Karten (${spellTotal} Spells · ${landTotal} Länder)</p>
          </div>
          <div class="flex items-center gap-0.5 shrink-0">${renderIdentityPips(res.colors)}</div>
        </div>
        ${res.commander ? `
          <div class="flex items-center gap-2 pt-1.5 border-t border-white/[0.08]">
            <img src="${escapeAttr(res.commander.image || '')}" alt="" onerror="this.style.display='none'" class="w-8 h-11 rounded object-cover bg-obsidian-950 shrink-0" />
            <div class="min-w-0">
              <p class="text-[10px] font-semibold uppercase tracking-wider text-gold-300">Commander</p>
              <p class="text-xs font-bold text-zinc-100 truncate">${escapeHtml(res.commander.name)}</p>
            </div>
          </div>
        ` : ''}
      </div>

      <div class="space-y-1 max-h-60 overflow-y-auto pr-0.5">
        ${res.cards.map(c => `
          <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-obsidian-950 border border-white/[0.06] text-xs">
            <div class="flex items-center gap-2 min-w-0">
              <span class="text-gold-300 font-bold tabular-nums w-6 shrink-0">${c.qty}×</span>
              <span class="text-zinc-200 truncate">${escapeHtml(c.name)}</span>
            </div>
            <div class="flex items-center gap-0.5 shrink-0">${renderManaPips(c.mana_cost)}</div>
          </div>
        `).join('')}
      </div>

      <div class="grid grid-cols-2 gap-2">
        <button onclick="copyFriendQuickDeckList()" class="py-2.5 rounded-xl bg-obsidian-850 border border-white/12 text-xs font-semibold text-zinc-100 active:scale-95">
          Liste kopieren
        </button>
        <button onclick="launchFriendQuickDeckInMatch()" class="py-2.5 rounded-xl bg-zinc-100 text-obsidian-950 text-xs font-bold active:scale-95">
          Als Spieler 2 starten →
        </button>
      </div>
      <button onclick="clearFriendQuickDeckResult()" class="w-full py-2 rounded-xl bg-obsidian-950 border border-white/10 text-[11px] font-semibold text-zinc-400 hover:text-zinc-200">
        ← Zurück / anderes Quick-Deck bauen
      </button>
    `;
    return;
  }

  const friends = friendBindersState.friends || [];
  const sourceInfo = getQuickDuelSourceInfo();
  const matchingPool = getQuickDuelFilteredPool(sourceInfo, quickDuelState.colors);
  const matchingCmds = matchingPool.filter(c => isLegalCommander(c));
  const comboLabel = typeof getColorComboLabel === 'function' ? getColorComboLabel(quickDuelState.colors) : quickDuelState.colors.join('/');

  body.innerHTML = `
    <div class="space-y-2">
      <div class="flex items-center justify-between gap-2">
        <span class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Karten-Datenbank</span>
        ${friends.length === 0 ? `<button onclick="closeQuickDuelModal(); openTradeModal();" class="text-[10px] font-semibold text-gold-300 hover:text-gold-200">+ Kumpel laden</button>` : ''}
      </div>
      <div class="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
        <button onclick="setQuickDuelSource('own')" class="shrink-0 px-3 py-1.5 rounded-lg border text-[11px] font-semibold active:scale-95 transition ${
          quickDuelState.sourceId === 'own' ? 'bg-zinc-100 border-zinc-100 text-obsidian-950' : 'bg-obsidian-950 border-white/10 text-zinc-300'
        }">Meine Sammlung (${(state.collection || []).filter(c => !c.is_virtual_basic).length})</button>
        ${friends.map(f => `
          <button onclick="setQuickDuelSource('${escapeAttr(f.id)}')" class="shrink-0 px-3 py-1.5 rounded-lg border text-[11px] font-semibold active:scale-95 transition ${
            quickDuelState.sourceId === f.id ? 'bg-gold-400/25 border-gold-400/60 text-gold-200' : 'bg-obsidian-950 border-white/10 text-zinc-300'
          }">Kumpel: ${escapeHtml(f.ownerName)} (${(f.cards || []).length})</button>
        `).join('')}
      </div>
      ${sourceInfo.isFriend ? `<p class="text-[10px] text-emerald-300/90">Streng getrennt: Das Deck für ${escapeHtml(sourceInfo.label)} wird nur als Vorschau gebaut und nie in deine eigene Sammlung gemischt.</p>` : ''}
    </div>

    <div class="space-y-2">
      <label class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Duell-Format</label>
      <div class="df-segmented grid-cols-2">
        <button onclick="setQuickDuelFormat('duel60')" class="df-seg-btn ${quickDuelState.format === 'duel60' ? 'active' : ''}">60er Blitz-Duell (20 LP)</button>
        <button onclick="setQuickDuelFormat('cmd100')" class="df-seg-btn ${quickDuelState.format === 'cmd100' ? 'active' : ''}">100er Quick-Commander</button>
      </div>
    </div>

    <div class="space-y-2">
      <div class="flex items-center justify-between gap-2">
        <span class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Farben (${escapeHtml(comboLabel)})</span>
        <button onclick="randomizeQuickDuelColors()" class="px-2.5 py-1 rounded-md bg-white/[0.06] border border-white/10 text-[10px] font-semibold text-zinc-200 active:scale-95">Zufall</button>
      </div>
      <div class="grid grid-cols-5 gap-1.5">
        ${['W', 'U', 'B', 'R', 'G'].map(c => {
          const active = quickDuelState.colors.includes(c);
          return `
            <button onclick="toggleQuickDuelColor('${c}')" class="flex flex-col items-center gap-1 py-2 rounded-xl border transition active:scale-95 ${
              active ? 'bg-obsidian-800 border-gold-400/70 text-white' : 'bg-obsidian-950 border-white/10 text-zinc-500 opacity-65'
            }">
              <span class="mana-pip pip-${c} scale-110">${c}</span>
              <span class="text-[10px] font-semibold">${MANA_LAND_META?.[c]?.name || c}</span>
            </button>
          `;
        }).join('')}
      </div>
    </div>

    <div class="space-y-2">
      <label class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Spielstil</label>
      <div class="df-segmented grid-cols-3">
        <button onclick="setQuickDuelStyle('aggro')" class="df-seg-btn ${quickDuelState.style === 'aggro' ? 'active' : ''}">Aggro</button>
        <button onclick="setQuickDuelStyle('balanced')" class="df-seg-btn ${quickDuelState.style === 'balanced' ? 'active' : ''}">Ausgewogen</button>
        <button onclick="setQuickDuelStyle('control')" class="df-seg-btn ${quickDuelState.style === 'control' ? 'active' : ''}">Control</button>
      </div>
    </div>

    <button onclick="toggleQuickDuelAvoidUsed()" class="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-xs text-zinc-200 active:scale-[0.99]">
      <span>${sourceInfo.isFriend ? `Nur freie (unverbaute) Karten von ${escapeHtml(sourceInfo.label)}` : 'Bereits in anderen Decks belegte Karten meiden'}</span>
      <span class="px-2 py-0.5 rounded-md text-[10px] font-bold ${quickDuelState.avoidUsed ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/10 text-zinc-400'}">
        ${quickDuelState.avoidUsed ? 'An' : 'Aus'}
      </span>
    </button>

    <div class="df-card-inset rounded-xl p-3 flex items-center justify-between text-[11px]">
      <span class="text-zinc-400">Kartenpool (${escapeHtml(sourceInfo.label)})</span>
      <span class="font-bold text-zinc-100 tabular-nums">${matchingPool.length} Karten${quickDuelState.format === 'cmd100' ? ` · ${matchingCmds.length} CMD` : ''}</span>
    </div>

    ${sourceInfo.isFriend ? `
      <button onclick="buildQuickDuelDeck(false)" class="w-full py-2.5 rounded-xl bg-zinc-100 text-obsidian-950 text-xs font-bold active:scale-95">
        Quick-Deck für ${escapeHtml(sourceInfo.label)} generieren →
      </button>
    ` : `
      <div class="flex gap-2 pt-1">
        <button onclick="buildQuickDuelDeck(false)" class="flex-1 py-2.5 rounded-xl bg-obsidian-850 border border-white/12 text-xs font-semibold text-zinc-100 active:scale-95">
          Quick-Deck erstellen
        </button>
        <button onclick="buildQuickDuelDeck(true)" class="flex-1 py-2.5 rounded-xl bg-zinc-100 text-obsidian-950 text-xs font-bold active:scale-95">
          Erstellen & Spielen →
        </button>
      </div>
    `}
  `;
}

function buildQuickDuelDeck(openTabletopAfter = false) {
  const colors = [...quickDuelState.colors];
  const sourceInfo = getQuickDuelSourceInfo();
  const usageIndex = !sourceInfo.isFriend && typeof buildDeckUsageIndex === 'function'
    ? buildDeckUsageIndex('__none__')
    : new Map();
  const pool = getQuickDuelFilteredPool(sourceInfo, colors);
  const poolById = new Map(pool.map(c => [c.id, c]));

  if (pool.length < 15) {
    showToast(`Zu wenige freie Karten bei ${sourceInfo.label} in diesen Farben – probiere andere Farben oder deaktiviere den Filter`);
    return;
  }

  const comboLabel = typeof getColorComboLabel === 'function' ? getColorComboLabel(colors).split(' ')[0] : colors.join('');
  const styleLabel = quickDuelState.style === 'aggro' ? 'Aggro' : quickDuelState.style === 'control' ? 'Control' : 'Midrange';

  // Gemeinsame Berechnungs-Ergebnisse: commanderCard, deckName, listItems [{ id, name, qty, mana_cost, type_line, isLand, basicCol }]
  let commanderCard = null;
  let deckName = '';
  const listItems = [];

  if (quickDuelState.format === 'cmd100') {
    const cmds = pool.filter(c => isLegalCommander(c));
    if (cmds.length === 0) {
      showToast(`Kein freier legaler Commander bei ${sourceInfo.label} in diesen Farben – wechsle auf 60er Blitz-Duell oder wähle andere Farben`);
      return;
    }
    const ranked = cmds
      .map(c => ({ card: c, score: (typeof evaluateCommanderQuality === 'function' ? evaluateCommanderQuality(c, pool).score : 50) }))
      .sort((a, b) => b.score - a.score);
    commanderCard = ranked[0].card;
    const suggestion = buildAutoDeckForCommander(pool, commanderCard.id, { includeBasicLands: true });
    deckName = sourceInfo.isFriend
      ? `${sourceInfo.label} · Quick CMD (${commanderCard.name.split(',')[0]})`
      : `Quick CMD · ${commanderCard.name.split(',')[0]}`;

    (suggestion?.deckCards || []).forEach(e => {
      const card = poolById.get(e.id);
      if (!card) return;
      listItems.push({
        id: card.id,
        name: card.name,
        qty: e.qty,
        mana_cost: card.mana_cost || '',
        type_line: card.type_line || '',
        isLand: getPrimaryType(card.type_line) === 'Länder',
        tags: e.tags || []
      });
    });

    const addBasicCount = (col, add) => {
      if (add <= 0) return;
      const def = typeof BASIC_LAND_CATALOG !== 'undefined' ? (BASIC_LAND_CATALOG[col] || BASIC_LAND_CATALOG.C) : null;
      if (!def) return;
      const existing = listItems.find(x => x.basicCol === col || x.name.toLowerCase() === def.name.toLowerCase());
      if (existing) existing.qty += add;
      else listItems.push({ id: def.id, name: def.name, qty: add, mana_cost: '', type_line: def.type_line, isLand: true, basicCol: col, basicDef: def, tags: [] });
    };

    (suggestion?.basicLandPlan?.lands || []).forEach(landDef => addBasicCount(landDef.color || 'C', landDef.qty));

    const curCount = 1 + listItems.reduce((a, e) => a + e.qty, 0);
    const needExtra = Math.max(0, 100 - curCount);
    if (needExtra > 0) {
      const cmdCols = (commanderCard.color_identity || []).length > 0 ? commanderCard.color_identity : ['C'];
      const perCol = Math.floor(needExtra / cmdCols.length);
      let rem = needExtra - perCol * cmdCols.length;
      cmdCols.forEach(col => {
        const add = perCol + (rem > 0 ? 1 : 0);
        if (rem > 0) rem--;
        addBasicCount(col, add);
      });
    }
  } else {
    const nonLands = pool.filter(c => getPrimaryType(c.type_line) !== 'Länder');
    const nonBasicLands = pool.filter(c => getPrimaryType(c.type_line) === 'Länder' && !isBasicLand(c));

    const scoreCard = (c) => {
      const p = analyzeCardProfile(c);
      const cmc = Number(c.cmc) || 0;
      let sc = 10 + Math.min(6, (c.price_eur || 0) * 0.4);
      if (quickDuelState.style === 'aggro') {
        if (cmc <= 2) sc += 14;
        else if (cmc === 3) sc += 8;
        else if (cmc >= 5) sc -= 8;
        if (p.isCreature) sc += 8;
        if (p.hasEvasion) sc += 4;
      } else if (quickDuelState.style === 'control') {
        if (p.roles.includes('Removal') || p.roles.includes('Boardwipe')) sc += 15;
        if (p.roles.includes('Card Draw')) sc += 12;
        if (p.roles.includes('Ramp')) sc += 6;
        if (cmc >= 3 && cmc <= 5) sc += 4;
      } else {
        if (cmc >= 2 && cmc <= 4) sc += 9;
        if (p.isCreature) sc += 6;
        if (p.roles.includes('Removal') || p.roles.includes('Card Draw') || p.roles.includes('Ramp')) sc += 9;
      }
      return sc;
    };

    const rankedSpells = [...nonLands].sort((a, b) => scoreCard(b) - scoreCard(a));
    let spellTotal = 0;
    for (const c of rankedSpells) {
      if (spellTotal >= 36) break;
      const ownedFree = sourceInfo.isFriend
        ? Math.max(1, quickDuelState.avoidUsed ? (c.freeQty ?? c.quantity ?? 1) : (c.quantity || 1))
        : (quickDuelState.avoidUsed && typeof getCardDeckUsageFromIndex === 'function'
            ? Math.max(1, getCardDeckUsageFromIndex(c, usageIndex).freeCopies)
            : Math.max(1, c.quantity || 1));
      const take = Math.min(4, ownedFree, 36 - spellTotal);
      listItems.push({
        id: c.id,
        name: c.name,
        qty: take,
        mana_cost: c.mana_cost || '',
        type_line: c.type_line || '',
        isLand: false,
        tags: []
      });
      spellTotal += take;
    }

    let landTotal = 0;
    for (const l of nonBasicLands.slice(0, 8)) {
      if (landTotal >= 8) break;
      listItems.push({ id: l.id, name: l.name, qty: 1, mana_cost: '', type_line: l.type_line || 'Land', isLand: true, tags: [] });
      landTotal += 1;
    }

    const pipCounts = { W: 0, U: 0, B: 0, R: 0, G: 0 };
    listItems.forEach(e => {
      const cost = String(e.mana_cost || '');
      colors.forEach(col => {
        const m = cost.match(new RegExp(`\\{${col}\\}`, 'g'));
        if (m) pipCounts[col] += m.length * e.qty;
      });
    });
    const totalPips = colors.reduce((a, col) => a + pipCounts[col], 0);
    const basicsNeeded = Math.max(0, 60 - spellTotal - landTotal);
    let allocated = 0;
    colors.forEach((col, i) => {
      const share = i === colors.length - 1
        ? (basicsNeeded - allocated)
        : Math.max(1, Math.round((totalPips > 0 ? pipCounts[col] / totalPips : 1 / colors.length) * basicsNeeded));
      const add = Math.max(0, Math.min(basicsNeeded - allocated, share));
      allocated += add;
      const def = typeof BASIC_LAND_CATALOG !== 'undefined' ? BASIC_LAND_CATALOG[col] : null;
      if (add > 0 && def) {
        const existing = listItems.find(x => x.basicCol === col || x.name.toLowerCase() === def.name.toLowerCase());
        if (existing) existing.qty += add;
        else listItems.push({ id: def.id, name: def.name, qty: add, mana_cost: '', type_line: def.type_line, isLand: true, basicCol: col, basicDef: def, tags: [] });
      }
    });

    deckName = sourceInfo.isFriend
      ? `${sourceInfo.label} · Quick 60 (${comboLabel} ${styleLabel})`
      : `Quick 60 · ${comboLabel} ${styleLabel}`;
  }

  // FALL A: KUMPEL-DATENBANK -> STRENG GETRENNT! Nur als Vorschau anzeigen, NIE in state.collection/state.decks schreiben!
  if (sourceInfo.isFriend) {
    const totalCards = (commanderCard ? 1 : 0) + listItems.reduce((a, x) => a + x.qty, 0);
    quickDuelState.friendResult = {
      ownerName: sourceInfo.label,
      deckName,
      format: quickDuelState.format,
      colors: commanderCard && (commanderCard.color_identity || []).length > 0 ? [...commanderCard.color_identity] : colors,
      commander: commanderCard,
      cards: listItems,
      totalCards
    };
    renderQuickDuelModal();
    showToast(`Quick-Deck für ${sourceInfo.label} generiert (${totalCards} Karten – streng getrennt!)`);
    return;
  }

  // FALL B: EIGENE SAMMLUNG -> als neues Deck in state.decks speichern
  const newDeck = createEmptyDeck(deckName);
  newDeck.commanderId = commanderCard ? commanderCard.id : null;
  newDeck.cards = [];
  listItems.forEach(item => {
    let cardId = item.id;
    if (item.basicDef && typeof ensureBasicLandCardInCollection === 'function') {
      const basic = ensureBasicLandCardInCollection(item.basicDef, item.qty);
      cardId = basic.id;
    }
    const existing = newDeck.cards.find(e => e.id === cardId);
    if (existing) existing.qty += item.qty;
    else newDeck.cards.push({ id: cardId, qty: item.qty, tags: item.tags || [] });
  });

  state.decks.push(newDeck);
  state.activeDeckId = newDeck.id;
  if (typeof deckViewMode !== 'undefined') deckViewMode = 'detail';
  simLibrary = [];
  simHand = [];
  saveState({ touchData: true, touchActiveDeck: true });
  closeQuickDuelModal();
  renderAllViews(true);
  switchTab('deck');

  const count = getDeckCount(newDeck);
  showToast(`„${newDeck.name}“ gebaut (${count} Karten)!`);

  if (openTabletopAfter && typeof openTabletop === 'function') {
    if (typeof tabletopState !== 'undefined') {
      tabletopState.startingLife = quickDuelState.format === 'duel60' ? 20 : 40;
      tabletopState.players[0].colors = [...colors];
      tabletopState.players[0].deckName = newDeck.name;
      tabletopState.players.forEach(p => { p.life = tabletopState.startingLife; });
    }
    openStartMatchModal();
  }
}

// ==========================================
// 3) STRENG GETRENNTER KUMPEL-TAUSCH-BINDER (SEPARATE DATENBANK!)
//    Speichert NUR in 'deckforge_friend_binders_v1' — NEVER in state.collection!
// ==========================================
const FRIEND_STORAGE_KEY = 'deckforge_friend_binders_v1';

let friendBindersState = loadFriendBinders();
let collectionScope = 'own'; // 'own' | 'friends'
const tradeUiState = {
  filter: 'all', // 'all' | 'missing' | 'synergy' | 'wants' | 'iOffer'
  colorFilter: '', // '' | 'W' | 'U' | 'B' | 'R' | 'G'
  onlyFree: false,
  sortBy: 'price', // 'price' | 'synergy' | 'name'
  search: '',
  ioOpen: false,
  limit: 60,
  giveIds: new Set(), // eigene Karten-IDs im Tausch-Rechner
  getIds: new Set()   // Kumpel-Karten-IDs im Tausch-Rechner
};

function updateCollectionScopeButtons() {
  const ownBtn = document.getElementById('scope-own-btn');
  const frBtn = document.getElementById('scope-friends-btn');
  const ownPane = document.getElementById('own-collection-pane');
  const frPane = document.getElementById('friends-collection-pane');
  const frCount = (friendBindersState.friends || []).length;

  if (ownBtn) ownBtn.classList.toggle('active', collectionScope === 'own');
  if (frBtn) {
    frBtn.classList.toggle('active', collectionScope === 'friends');
    frBtn.textContent = frCount > 0 ? `Freunde & Tausch (${frCount})` : 'Freunde & Tausch';
  }
  if (ownPane) ownPane.classList.toggle('hidden', collectionScope !== 'own');
  if (frPane) frPane.classList.toggle('hidden', collectionScope !== 'friends');
}

function setCollectionScope(scope) {
  collectionScope = scope === 'friends' ? 'friends' : 'own';
  updateCollectionScopeButtons();
  if (collectionScope === 'friends') {
    renderFriendsExplorer();
  } else if (typeof renderCollection === 'function') {
    renderCollection();
  }
}

function loadFriendBinders() {
  try {
    const raw = localStorage.getItem(FRIEND_STORAGE_KEY);
    if (!raw) return { activeFriendId: null, friends: [] };
    const parsed = JSON.parse(raw);
    const friends = Array.isArray(parsed.friends) ? parsed.friends : [];
    const activeFriendId = friends.some(f => f.id === parsed.activeFriendId)
      ? parsed.activeFriendId
      : (friends[0]?.id || null);
    return { activeFriendId, friends };
  } catch (_) {
    return { activeFriendId: null, friends: [] };
  }
}

function saveFriendBinders() {
  try {
    localStorage.setItem(FRIEND_STORAGE_KEY, JSON.stringify(friendBindersState));
  } catch (_) {
    showToast('Kumpel-Binder konnte nicht gespeichert werden (Speicher voll)');
  }
}

function getActiveFriendBinder() {
  if (!friendBindersState.friends.length) return null;
  return friendBindersState.friends.find(f => f.id === friendBindersState.activeFriendId) || friendBindersState.friends[0];
}

function buildTradeExportPayload(ownerName = 'Mein Binder', onlyFree = false) {
  const usageIndex = typeof buildDeckUsageIndex === 'function' ? buildDeckUsageIndex('__none__') : new Map();
  const allWants = [...new Set((state.decks || []).flatMap(d => d.wants || []).map(w => String(w).trim()).filter(Boolean))];

  const cards = (state.collection || [])
    .filter(c => !c.is_virtual_basic && !isDemoCard(c))
    .map(c => {
      const rec = usageIndex.get(c.id) || { usedElsewhere: 0, usedInActive: 0 };
      const usedInDecks = (rec.usedElsewhere || 0) + (rec.usedInActive || 0);
      const owned = Math.max(1, c.quantity || 1);
      const freeQty = isBasicLand(c) ? owned : Math.max(0, owned - usedInDecks);
      return {
        id: c.id,
        name: c.name,
        mana_cost: c.mana_cost || '',
        cmc: c.cmc ?? 0,
        type_line: c.type_line || '',
        oracle_text: c.oracle_text || '',
        color_identity: Array.isArray(c.color_identity) ? c.color_identity : [],
        price_eur: Number(c.price_eur) || 0,
        image: c.image || '',
        quantity: owned,
        freeQty,
        usedInDecks
      };
    })
    .filter(c => !onlyFree || c.freeQty > 0);

  return {
    format: 'deckforge-trade-v1',
    app: 'DeckForge',
    ownerName: String(ownerName || 'Mein Binder').trim() || 'Mein Binder',
    exportedAt: new Date().toISOString(),
    wants: allWants,
    cards
  };
}

function exportTradeFileForFriend(onlyFree = false) {
  const nameInput = document.getElementById('trade-my-name-input')?.value?.trim() || 'Marco';
  const payload = buildTradeExportPayload(nameInput, onlyFree);
  if (payload.cards.length === 0) {
    showToast(onlyFree ? 'Keine freien (unverbauten) Karten zum Exportieren gefunden' : 'Deine Sammlung ist noch leer');
    return;
  }

  const slug = payload.ownerName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'binder';
  const filename = `deckforge-trade-${slug}${onlyFree ? '-frei' : ''}.json`;
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  showToast(`Tausch-Datei für Kumpel exportiert (${payload.cards.length} Karten · ${payload.wants.length} Wants)`);
}

async function handleFriendFileImport(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  const fallbackName = document.getElementById('trade-friend-name-input')?.value?.trim() ||
    file.name.replace(/^deckforge-trade-/i, '').replace(/\.(?:json|csv)$/i, '').replace(/[_-]+/g, ' ').trim() ||
    'Kumpel';

  try {
    const text = await file.text();
    let ownerName = fallbackName;
    let wants = [];
    let cards = [];

    if (file.name.toLowerCase().endsWith('.csv') || (!text.trim().startsWith('{') && text.includes(','))) {
      // ManaBox-CSV eines Kumpels (wird NUR in der getrennten Kumpel-DB gespeichert!)
      const rows = parseCSV(text);
      const grouped = new Map();
      for (const r of rows) {
        const name = (r['name'] || '').trim();
        if (!name) continue;
        const setType = (r['set type'] || '').toLowerCase();
        if (setType.includes('token') || setType.includes('memorabilia')) continue;
        const key = name.toLowerCase();
        const qty = Math.max(1, parseInt(r['quantity'] || '1', 10) || 1);
        const price = parseFloat(String(r['purchase price'] || '0').replace(',', '.')) || 0;
        const id = (r['scryfall id'] || `friend-${key}`).trim();
        if (grouped.has(key)) {
          grouped.get(key).quantity += qty;
          grouped.get(key).freeQty += qty;
        } else {
          grouped.set(key, {
            id,
            name,
            mana_cost: '',
            cmc: 0,
            type_line: '',
            oracle_text: '',
            color_identity: [],
            price_eur: price,
            image: `https://placehold.co/96x134/13151c/a1a1aa?text=${encodeURIComponent(name.slice(0, 12))}`,
            quantity: qty,
            freeQty: qty,
            usedInDecks: 0
          });
        }
      }
      cards = [...grouped.values()];
      // Metadaten aus eigener Sammlung wiederverwenden (0 Duplikate, blitzschnell!)
      const ownByName = new Map((state.collection || []).map(c => [c.name.trim().toLowerCase(), c]));
      cards.forEach(fc => {
        const local = ownByName.get(fc.name.toLowerCase());
        if (local) {
          fc.mana_cost = local.mana_cost || '';
          fc.cmc = local.cmc ?? 0;
          fc.type_line = local.type_line || '';
          fc.oracle_text = local.oracle_text || '';
          fc.color_identity = local.color_identity || [];
          fc.price_eur = local.price_eur || fc.price_eur;
          fc.image = local.image || fc.image;
        }
      });
    } else {
      const parsed = JSON.parse(text);
      if (parsed.format === 'deckforge-trade-v1' && Array.isArray(parsed.cards)) {
        ownerName = document.getElementById('trade-friend-name-input')?.value?.trim() || parsed.ownerName || fallbackName;
        wants = Array.isArray(parsed.wants) ? parsed.wants : [];
        cards = parsed.cards.map(c => ({
          id: String(c.id || `fr-${c.name}`),
          name: String(c.name || '').trim(),
          mana_cost: c.mana_cost || '',
          cmc: Number(c.cmc) || 0,
          type_line: c.type_line || '',
          oracle_text: c.oracle_text || '',
          color_identity: Array.isArray(c.color_identity) ? c.color_identity : [],
          price_eur: Number(c.price_eur) || 0,
          image: c.image || '',
          quantity: Math.max(1, parseInt(c.quantity, 10) || 1),
          freeQty: c.freeQty !== undefined ? Math.max(0, parseInt(c.freeQty, 10) || 0) : Math.max(1, parseInt(c.quantity, 10) || 1),
          usedInDecks: Math.max(0, parseInt(c.usedInDecks, 10) || 0)
        })).filter(c => c.name);
      } else if (Array.isArray(parsed.collection)) {
        // Normale data.json eines Kumpels -> sicher in den GETRENNTEN Kumpel-Binder importieren!
        ownerName = document.getElementById('trade-friend-name-input')?.value?.trim() || fallbackName;
        wants = [...new Set((parsed.decks || []).flatMap(d => d.wants || []))];
        const usedMap = new Map();
        (parsed.decks || []).forEach(d => {
          if (d.commanderId) usedMap.set(d.commanderId, (usedMap.get(d.commanderId) || 0) + 1);
          (d.cards || []).forEach(e => usedMap.set(e.id, (usedMap.get(e.id) || 0) + (e.qty || 1)));
        });
        cards = parsed.collection.filter(c => c && c.name && !c.is_virtual_basic).map(c => {
          const owned = Math.max(1, parseInt(c.quantity, 10) || 1);
          const used = usedMap.get(c.id) || 0;
          return {
            id: c.id,
            name: c.name,
            mana_cost: c.mana_cost || '',
            cmc: Number(c.cmc) || 0,
            type_line: c.type_line || '',
            oracle_text: c.oracle_text || '',
            color_identity: Array.isArray(c.color_identity) ? c.color_identity : [],
            price_eur: Number(c.price_eur) || 0,
            image: c.image || '',
            quantity: owned,
            freeQty: isBasicLand(c) ? owned : Math.max(0, owned - used),
            usedInDecks: used
          };
        });
      } else {
        throw new Error('Datei ist weder eine DeckForge Tausch-JSON noch eine ManaBox-CSV');
      }
    }

    if (cards.length === 0) throw new Error('Keine Karten in der Datei gefunden');

    const existingIdx = friendBindersState.friends.findIndex(f => f.ownerName.toLowerCase() === ownerName.toLowerCase());
    const friendRecord = {
      id: existingIdx >= 0 ? friendBindersState.friends[existingIdx].id : `friend-${Date.now()}`,
      ownerName,
      importedAt: new Date().toISOString(),
      wants,
      cards
    };

    if (existingIdx >= 0) {
      friendBindersState.friends[existingIdx] = friendRecord;
    } else {
      friendBindersState.friends.push(friendRecord);
    }
    friendBindersState.activeFriendId = friendRecord.id;
    tradeUiState.giveIds.clear();
    tradeUiState.getIds.clear();
    tradeUiState.ioOpen = false;
    tradeUiState.limit = 60;
    saveFriendBinders();

    renderTradeSummaryCard();
    updateCollectionScopeButtons();
    renderFriendsExplorer();
    showToast(`Kumpel-Binder „${ownerName}“ getrennt geladen (${cards.length} Karten – deine Sammlung unberührt!)`);
  } catch (err) {
    showToast(`Kumpel-Import fehlgeschlagen: ${err.message || 'Ungültige Datei'}`);
  } finally {
    event.target.value = '';
  }
}

function selectFriendBinder(friendId) {
  friendBindersState.activeFriendId = friendId;
  tradeUiState.giveIds.clear();
  tradeUiState.getIds.clear();
  tradeUiState.limit = 60;
  saveFriendBinders();
  renderTradeSummaryCard();
  renderFriendsExplorer();
}

function deleteActiveFriendBinder() {
  const active = getActiveFriendBinder();
  if (!active) return;
  const name = active.ownerName;
  friendBindersState.friends = friendBindersState.friends.filter(f => f.id !== active.id);
  friendBindersState.activeFriendId = friendBindersState.friends[0]?.id || null;
  tradeUiState.giveIds.clear();
  tradeUiState.getIds.clear();
  saveFriendBinders();
  renderTradeSummaryCard();
  updateCollectionScopeButtons();
  renderFriendsExplorer();
  showToast(`Kumpel-Binder „${name}“ gelöscht`);
}

function openTradeModal() {
  // Öffnet direkt den vollflächigen Freunde & Tausch Explorer im Sammlung-Tab!
  closeTradeModal();
  if (typeof switchTab === 'function') switchTab('collection');
  setCollectionScope('friends');
}

function closeTradeModal() {
  const modal = document.getElementById('trade-modal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

function toggleFriendIoPanel() {
  tradeUiState.ioOpen = !tradeUiState.ioOpen;
  renderFriendsExplorer();
}

function setFriendFilter(filter) {
  tradeUiState.filter = ['all', 'missing', 'synergy', 'wants', 'iOffer'].includes(filter) ? filter : 'all';
  tradeUiState.limit = 60;
  renderFriendsExplorer();
}

function toggleFriendColorFilter(c) {
  tradeUiState.colorFilter = tradeUiState.colorFilter === c ? '' : c;
  tradeUiState.limit = 60;
  renderFriendsExplorer();
}

function toggleFriendOnlyFree() {
  tradeUiState.onlyFree = !tradeUiState.onlyFree;
  tradeUiState.limit = 60;
  renderFriendsExplorer();
}

function cycleFriendSort() {
  const order = ['price', 'synergy', 'name'];
  const next = order[(order.indexOf(tradeUiState.sortBy) + 1) % order.length];
  tradeUiState.sortBy = next;
  tradeUiState.limit = 60;
  renderFriendsExplorer();
}

let _friendSearchTimer = null;
function handleFriendSearchInput(val) {
  tradeUiState.search = String(val || '');
  tradeUiState.limit = 60;
  clearTimeout(_friendSearchTimer);
  _friendSearchTimer = setTimeout(() => renderFriendsCardListOnly(), 100);
}

function loadMoreFriendCards() {
  tradeUiState.limit += 60;
  renderFriendsCardListOnly();
}

function toggleTradeCart(side, cardId) {
  const set = side === 'give' ? tradeUiState.giveIds : tradeUiState.getIds;
  if (set.has(cardId)) set.delete(cardId);
  else set.add(cardId);
  renderFriendsCardListOnly();
  renderFriendsTradeBar();
  if (!document.getElementById('friend-card-modal')?.classList.contains('hidden')) {
    const curId = document.getElementById('friend-card-modal')?.dataset?.cardId;
    if (curId) openFriendCardModal(curId);
  }
}

function clearTradeCart() {
  tradeUiState.giveIds.clear();
  tradeUiState.getIds.clear();
  renderFriendsCardListOnly();
  renderFriendsTradeBar();
}

function addFriendCardToMyWants(cardName) {
  const name = String(cardName || '').trim();
  if (!name) return;
  const deck = typeof getActiveDeck === 'function' ? getActiveDeck() : null;
  if (!deck) return;
  if (!Array.isArray(deck.wants)) deck.wants = [];
  if (deck.wants.some(w => w.toLowerCase() === name.toLowerCase())) {
    showToast(`„${name}“ ist schon auf deiner Wants-Liste`);
    return;
  }
  deck.wants.push(name);
  saveState({ touchData: true, touchActiveDeck: true });
  showToast(`„${name}“ auf deine Wants-Liste gesetzt`);
  renderFriendsCardListOnly();
}

function openFriendCardModal(cardId) {
  const friend = getActiveFriendBinder();
  const modal = document.getElementById('friend-card-modal');
  const body = document.getElementById('friend-card-modal-body');
  if (!friend || !modal || !body) return;

  const fc = (friend.cards || []).find(c => c.id === cardId);
  if (!fc) return;
  modal.dataset.cardId = cardId;

  const ownCard = (state.collection || []).find(c => !c.is_virtual_basic && c.name.trim().toLowerCase() === fc.name.trim().toLowerCase());
  const activeDeck = typeof getActiveDeck === 'function' ? getActiveDeck() : null;
  const activeCmd = activeDeck?.commanderId && typeof getCardById === 'function' ? getCardById(activeDeck.commanderId) : null;
  const syn = activeCmd && fc.oracle_text ? getSynergyInfo(fc, activeCmd) : null;
  const inCart = tradeUiState.getIds.has(fc.id);

  body.innerHTML = `
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <span class="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/35 text-[10px] font-bold text-emerald-300">
          Kumpel-Binder: ${escapeHtml(friend.ownerName)} (Nur Ansicht)
        </span>
        <h3 class="text-base font-bold text-white mt-1.5 leading-snug">${escapeHtml(fc.name)}</h3>
        <p class="text-xs text-zinc-400">${escapeHtml(fc.type_line || 'Magic-Karte')}</p>
      </div>
      <button onclick="closeFriendCardModal()" class="w-8 h-8 rounded-lg bg-obsidian-850 text-zinc-400 hover:text-zinc-100 flex items-center justify-center shrink-0 active:scale-95">✕</button>
    </div>

    <div class="flex gap-3.5 items-start">
      <img src="${escapeAttr(fc.image || 'https://placehold.co/240x336/13151c/a1a1aa?text=MTG')}" alt="${escapeAttr(fc.name)}"
        onerror="this.src='https://placehold.co/240x336/13151c/a1a1aa?text=MTG'"
        class="w-28 rounded-xl border border-white/15 bg-obsidian-950 shrink-0 shadow-lg" />
      <div class="flex-1 min-w-0 space-y-2 text-xs">
        <div class="flex items-center gap-1">${renderManaPips(fc.mana_cost)}</div>
        <div class="df-card-inset rounded-xl p-2.5 space-y-1">
          <div class="flex justify-between"><span class="text-zinc-400">Richtpreis</span><strong class="text-emerald-300 tabular-nums">${formatEur(fc.price_eur)}</strong></div>
          <div class="flex justify-between"><span class="text-zinc-400">${escapeHtml(friend.ownerName)}</span><strong class="text-zinc-100">${fc.quantity}× (${fc.freeQty} frei)</strong></div>
          <div class="flex justify-between"><span class="text-zinc-400">Dein Bestand</span><strong class="${ownCard ? 'text-zinc-200' : 'text-gold-300'}">${ownCard ? `${ownCard.quantity}×` : '0× (Fehlt dir!)'}</strong></div>
        </div>
      </div>
    </div>

    ${fc.oracle_text ? `
      <div class="df-card-inset rounded-xl p-3 text-xs text-zinc-200 leading-relaxed whitespace-pre-line">
        ${escapeHtml(fc.oracle_text)}
      </div>
    ` : ''}

    ${syn && syn.isLegal && syn.score > 0 ? `
      <div class="rounded-xl bg-gold-400/10 border border-gold-400/30 p-3 space-y-1">
        <p class="text-[11px] font-bold text-gold-300">Passt zu ${escapeHtml(activeCmd.name.split(',')[0])} (${'★'.repeat(syn.score)})</p>
        <p class="text-[11px] text-zinc-300 leading-relaxed">${escapeHtml(syn.explanation || syn.reason)}</p>
      </div>
    ` : ''}

    <div class="grid grid-cols-2 gap-2 pt-1">
      <button onclick="toggleTradeCart('get', '${escapeAttr(fc.id)}')" class="py-2.5 rounded-xl text-xs font-bold active:scale-95 transition ${
        inCart ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200' : 'bg-zinc-100 text-obsidian-950'
      }">${inCart ? '✓ Im Tausch-Korb' : '+ Zum Tausch merken'}</button>
      <button onclick="addFriendCardToMyWants('${escapeAttr(fc.name)}')" class="py-2.5 rounded-xl bg-obsidian-850 border border-white/12 text-xs font-semibold text-zinc-200 active:scale-95">
        + Auf Wants-Liste
      </button>
    </div>
  `;

  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeFriendCardModal() {
  const modal = document.getElementById('friend-card-modal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

function copyTradeProposal() {
  const friend = getActiveFriendBinder();
  if (!friend) return;
  const ownMap = new Map((state.collection || []).map(c => [c.id, c]));
  const frMap = new Map((friend.cards || []).map(c => [c.id, c]));

  const giveCards = [...tradeUiState.giveIds].map(id => ownMap.get(id)).filter(Boolean);
  const getCards = [...tradeUiState.getIds].map(id => frMap.get(id)).filter(Boolean);
  const giveSum = giveCards.reduce((a, c) => a + (Number(c.price_eur) || 0), 0);
  const getSum = getCards.reduce((a, c) => a + (Number(c.price_eur) || 0), 0);

  const lines = [
    `MTG Tausch-Vorschlag (${friend.ownerName})`,
    '',
    `Ich gebe (${formatEur(giveSum)}):`,
    ...(giveCards.length ? giveCards.map(c => `- 1× ${c.name} (${formatEur(c.price_eur)})`) : ['- (noch nichts gewählt)']),
    '',
    `Du gibst (${formatEur(getSum)}):`,
    ...(getCards.length ? getCards.map(c => `- 1× ${c.name} (${formatEur(c.price_eur)})`) : ['- (noch nichts gewählt)'])
  ];
  copyTextToClipboard(lines.join('\n'), 'Tausch-Vorschlag kopiert!');
}

function renderTradeSummaryCard() {
  updateCollectionScopeButtons();
  const statusEl = document.getElementById('trade-summary-status');
  if (!statusEl) return;
  const count = friendBindersState.friends.length;
  if (count === 0) {
    statusEl.textContent = 'Noch kein Kumpel-Binder geladen · Eigene Datenbank bleibt zu 100 % unberührt';
  } else {
    const names = friendBindersState.friends.map(f => `${f.ownerName} (${f.cards.length})`).join(' · ');
    statusEl.textContent = `Getrennte Kumpel-Binder: ${names}`;
  }
}

function renderFriendsTradeBar() {
  const barWrap = document.getElementById('friends-trade-bar-wrap');
  const friend = getActiveFriendBinder();
  if (!barWrap || !friend) return;

  const hasCart = tradeUiState.giveIds.size > 0 || tradeUiState.getIds.size > 0;
  if (!hasCart) {
    barWrap.innerHTML = '';
    return;
  }

  const ownMap = new Map((state.collection || []).map(c => [c.id, c]));
  const frMap = new Map((friend.cards || []).map(c => [c.id, c]));
  const giveSum = [...tradeUiState.giveIds].reduce((a, id) => a + (Number(ownMap.get(id)?.price_eur) || 0), 0);
  const getSum = [...tradeUiState.getIds].reduce((a, id) => a + (Number(frMap.get(id)?.price_eur) || 0), 0);
  const diff = getSum - giveSum;

  barWrap.innerHTML = `
    <div class="rounded-2xl bg-obsidian-900/95 border border-gold-400/45 p-3 space-y-2 shadow-xl backdrop-blur-md">
      <div class="flex items-center justify-between text-xs">
        <span class="text-zinc-300">Du gibst (${tradeUiState.giveIds.size}): <strong class="text-gold-300 tabular-nums">${formatEur(giveSum)}</strong></span>
        <span class="text-zinc-300">${escapeHtml(friend.ownerName)} (${tradeUiState.getIds.size}): <strong class="text-emerald-300 tabular-nums">${formatEur(getSum)}</strong></span>
      </div>
      <div class="flex items-center justify-between gap-2">
        <span class="text-[11px] font-semibold ${Math.abs(diff) <= 1 ? 'text-emerald-300' : 'text-zinc-300'}">
          ${Math.abs(diff) <= 1 ? 'Sehr fairer Tausch!' : `Differenz: ${diff > 0 ? '+' : ''}${formatEur(diff)}`}
        </span>
        <div class="flex gap-1.5">
          <button onclick="clearTradeCart()" class="px-2.5 py-1.5 rounded-lg bg-white/10 text-[10px] font-semibold text-zinc-300 active:scale-95">Reset</button>
          <button onclick="copyTradeProposal()" class="px-3 py-1.5 rounded-lg bg-zinc-100 text-obsidian-950 text-[11px] font-bold active:scale-95">Vorschlag kopieren</button>
        </div>
      </div>
    </div>
  `;
}

function renderFriendsCardListOnly() {
  const listWrap = document.getElementById('friends-results-wrap');
  const countEl = document.getElementById('friends-match-count');
  const friend = getActiveFriendBinder();
  if (!listWrap || !friend) return;

  const activeDeck = typeof getActiveDeck === 'function' ? getActiveDeck() : null;
  const activeCmd = activeDeck?.commanderId && typeof getCardById === 'function' ? getCardById(activeDeck.commanderId) : null;
  const ownByName = new Map((state.collection || []).filter(c => !c.is_virtual_basic).map(c => [c.name.trim().toLowerCase(), c]));
  const friendByName = new Map((friend.cards || []).map(c => [c.name.trim().toLowerCase(), c]));
  const myWants = new Set((state.decks || []).flatMap(d => d.wants || []).map(w => String(w).trim().toLowerCase()));
  const friendWants = new Set((friend.wants || []).map(w => String(w).trim().toLowerCase()));
  const q = tradeUiState.search.trim().toLowerCase();

  // Sonderansicht: Was ICH meinem Kumpel frei anbieten kann
  if (tradeUiState.filter === 'iOffer') {
    const usageIndex = typeof buildDeckUsageIndex === 'function' ? buildDeckUsageIndex('__none__') : new Map();
    const myOffers = (state.collection || [])
      .filter(c => !c.is_virtual_basic && !isBasicLand(c) && !isDemoCard(c))
      .map(c => {
        const rec = usageIndex.get(c.id) || { usedElsewhere: 0, usedInActive: 0 };
        const freeQty = Math.max(0, (c.quantity || 1) - (rec.usedElsewhere || 0) - (rec.usedInActive || 0));
        const onFriendWants = friendWants.has(c.name.trim().toLowerCase());
        const friendMissing = !friendByName.has(c.name.trim().toLowerCase());
        return { card: c, freeQty, onFriendWants, friendMissing };
      })
      .filter(x => x.freeQty > 0 && (x.onFriendWants || x.friendMissing))
      .filter(({ card }) => {
        if (tradeUiState.colorFilter && !(card.color_identity || []).includes(tradeUiState.colorFilter)) return false;
        if (q) {
          const hay = `${card.name} ${card.type_line || ''} ${card.oracle_text || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.onFriendWants !== b.onFriendWants) return a.onFriendWants ? -1 : 1;
        if (tradeUiState.sortBy === 'name') return a.card.name.localeCompare(b.card.name);
        return (b.card.price_eur || 0) - (a.card.price_eur || 0);
      });

    if (countEl) countEl.textContent = `${myOffers.length} Angebote`;
    if (myOffers.length === 0) {
      listWrap.innerHTML = `<div class="df-card rounded-2xl p-6 text-center text-xs text-zinc-400">Keine passenden freien Karten von dir gefunden.</div>`;
      return;
    }

    const slice = myOffers.slice(0, tradeUiState.limit);
    listWrap.className = 'df-list-group';
    listWrap.innerHTML = slice.map(item => {
      const c = item.card;
      const inCart = tradeUiState.giveIds.has(c.id);
      const safeId = escapeAttr(c.id);
      return `
        <div onclick="openCardModal('${safeId}')" class="df-list-item df-list-row ${item.onFriendWants ? 'is-synergy' : ''} cursor-pointer px-3 py-2.5 flex items-center gap-3">
          <img src="${escapeAttr(c.image || 'https://placehold.co/96x134/13151c/a1a1aa?text=MTG')}" alt="" loading="lazy" decoding="async"
            onerror="this.src='https://placehold.co/96x134/13151c/a1a1aa?text=MTG'"
            class="w-10 h-[56px] rounded-md object-cover shrink-0 bg-obsidian-950 ring-1 ring-white/10" />
          <div class="min-w-0 flex-1 space-y-1">
            <div class="flex items-center justify-between gap-2">
              <p class="text-[13px] font-semibold text-zinc-100 truncate tracking-[-0.01em]">${escapeHtml(c.name)}</p>
              <div class="flex items-center gap-0.5 shrink-0">${renderManaPips(c.mana_cost)}</div>
            </div>
            <p class="text-[11px] text-zinc-500 truncate">Du: ${item.freeQty}× frei · <span class="text-zinc-300 tabular-nums">${formatEur(c.price_eur)}</span></p>
            <div class="flex items-center flex-wrap gap-1">
              ${item.onFriendWants ? `<span class="role-chip role-synergy">Auf ${escapeHtml(friend.ownerName)}s Wants</span>` : `<span class="role-chip role-neutral">Fehlt ${escapeHtml(friend.ownerName)}</span>`}
            </div>
          </div>
          <button onclick="event.stopPropagation(); toggleTradeCart('give', '${safeId}')" class="shrink-0 px-2.5 py-1.5 rounded-lg text-[10px] font-bold active:scale-95 ${
            inCart ? 'bg-gold-400/18 border border-gold-400/40 text-gold-300' : 'bg-white/[0.06] border border-white/10 text-zinc-200'
          }">${inCart ? 'Gebe ich' : '+ Geben'}</button>
        </div>
      `;
    }).join('') + (myOffers.length > tradeUiState.limit ? `
      <div class="p-2.5 text-center border-t border-white/[0.05]">
        <button onclick="loadMoreFriendCards()" class="px-4 py-1.5 rounded-lg bg-white/[0.05] text-xs font-medium text-zinc-300 active:scale-95">
          Weitere ${Math.min(60, myOffers.length - tradeUiState.limit)} laden
        </button>
      </div>
    ` : '');
    return;
  }

  // Standard: Kumpel-Karten frei durchsuchen, filtern & inspizieren!
  const filtered = (friend.cards || [])
    .map(fc => {
      const own = ownByName.get(fc.name.trim().toLowerCase());
      const onMyWants = myWants.has(fc.name.trim().toLowerCase());
      const syn = activeCmd && fc.oracle_text ? getSynergyInfo(fc, activeCmd) : { score: 0, rawScore: 0, kind: 'none', isLegal: true };
      return { card: fc, own, onMyWants, syn };
    })
    .filter(({ card, own, onMyWants, syn }) => {
      if (tradeUiState.onlyFree && card.freeQty <= 0) return false;
      if (tradeUiState.colorFilter && !(card.color_identity || []).includes(tradeUiState.colorFilter)) return false;
      if (tradeUiState.filter === 'missing' && (own || isBasicLand(card))) return false;
      if (tradeUiState.filter === 'wants' && !onMyWants) return false;
      if (tradeUiState.filter === 'synergy' && !(syn.isLegal && syn.kind === 'synergy' && syn.score >= 2)) return false;
      if (q) {
        const hay = `${card.name} ${card.type_line || ''} ${card.oracle_text || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (tradeUiState.sortBy === 'name') return a.card.name.localeCompare(b.card.name);
      if (tradeUiState.sortBy === 'synergy') {
        return (b.syn.rawScore - a.syn.rawScore) || ((b.card.price_eur || 0) - (a.card.price_eur || 0));
      }
      return (Number(b.onMyWants) - Number(a.onMyWants)) || ((b.card.price_eur || 0) - (a.card.price_eur || 0)) || a.card.name.localeCompare(b.card.name);
    });

  if (countEl) countEl.textContent = `${filtered.length} Treffer`;

  if (filtered.length === 0) {
    listWrap.innerHTML = `<div class="df-card rounded-2xl p-6 text-center text-xs text-zinc-400">Keine Karten bei ${escapeHtml(friend.ownerName)} passen zu deiner Suche oder deinem Filter.</div>`;
    return;
  }

  const slice = filtered.slice(0, tradeUiState.limit);
  listWrap.className = 'df-list-group';
  listWrap.innerHTML = slice.map(({ card: fc, own, onMyWants, syn }) => {
    const inCart = tradeUiState.getIds.has(fc.id);
    const safeId = escapeAttr(fc.id);
    const isDirectSyn = syn.isLegal && syn.kind === 'synergy' && syn.score > 0;

    return `
      <div onclick="openFriendCardModal('${safeId}')" class="df-list-item df-list-row ${onMyWants || isDirectSyn ? 'is-synergy' : ''} cursor-pointer px-3 py-2.5 flex items-center gap-3">
        <img src="${escapeAttr(fc.image || 'https://placehold.co/96x134/13151c/a1a1aa?text=MTG')}" alt="${escapeAttr(fc.name)}" loading="lazy" decoding="async"
          onerror="this.src='https://placehold.co/96x134/13151c/a1a1aa?text=MTG'"
          class="w-10 h-[56px] rounded-md object-cover shrink-0 bg-obsidian-950 ring-1 ring-white/10" />
        <div class="min-w-0 flex-1 space-y-1">
          <div class="flex items-center justify-between gap-2">
            <p class="text-[13px] font-semibold text-zinc-100 truncate tracking-[-0.01em]">${escapeHtml(fc.name)}</p>
            <div class="flex items-center gap-0.5 shrink-0">${renderManaPips(fc.mana_cost)}</div>
          </div>
          <p class="text-[11px] text-zinc-500 truncate">${escapeHtml(fc.type_line || 'Karte')} · ${fc.freeQty}/${fc.quantity} frei · <span class="text-zinc-300 tabular-nums">${formatEur(fc.price_eur)}</span></p>
          <div class="flex items-center flex-wrap gap-1">
            ${onMyWants ? `<span class="role-chip role-synergy">Deine Wants</span>` : ''}
            ${!own ? `<span class="role-chip role-ramp">Fehlt dir</span>` : `<span class="role-chip role-neutral">Du hast ${own.quantity}×</span>`}
            ${isDirectSyn ? `<span class="role-chip role-synergy">${getRoleIconSvg('Synergie')}<span>${'★'.repeat(syn.score)}</span></span>` : ''}
          </div>
        </div>
        <button onclick="event.stopPropagation(); toggleTradeCart('get', '${safeId}')" class="shrink-0 px-2.5 py-1.5 rounded-lg text-[10px] font-bold active:scale-95 ${
          inCart ? 'bg-gold-400/18 border border-gold-400/40 text-gold-300' : 'bg-white/[0.06] border border-white/10 text-zinc-200'
        }">${inCart ? 'Gemerkt' : '+ Tausch'}</button>
      </div>
    `;
  }).join('') + (filtered.length > tradeUiState.limit ? `
    <div class="p-2.5 text-center border-t border-white/[0.05]">
      <button onclick="loadMoreFriendCards()" class="px-4 py-1.5 rounded-lg bg-white/[0.05] text-xs font-medium text-zinc-300 active:scale-95">
        Weitere ${Math.min(60, filtered.length - tradeUiState.limit)} laden
      </button>
    </div>
  ` : '');
}

function renderFriendsExplorer() {
  const pane = document.getElementById('friends-collection-pane');
  if (!pane) return;

  const friend = getActiveFriendBinder();
  const friends = friendBindersState.friends || [];
  const showIo = !friend || tradeUiState.ioOpen;

  const ioBoxHtml = showIo ? `
    <div class="df-card rounded-2xl p-3.5 space-y-3 border border-emerald-400/25">
      <div class="flex items-center justify-between gap-2">
        <div>
          <p class="text-xs font-bold text-zinc-100">Tausch-Dateien teilen & laden</p>
          <p class="text-[11px] text-zinc-400">100 % getrennt von deiner eigenen Sammlung</p>
        </div>
        ${friend ? `<button onclick="toggleFriendIoPanel()" class="text-[11px] text-zinc-400 hover:text-zinc-200 px-2 py-1 rounded-lg bg-white/5">Fertig</button>` : ''}
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div class="df-card-inset rounded-xl p-2.5 space-y-2">
          <p class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">1. Deine Karten für Kumpel</p>
          <input id="trade-my-name-input" type="text" placeholder="Dein Name (z. B. Marco)" value="Marco"
            class="w-full px-2.5 py-1.5 rounded-lg bg-obsidian-950 border border-white/10 text-xs text-zinc-100 focus:outline-none focus:border-gold-400/60" />
          <div class="flex gap-1.5">
            <button onclick="exportTradeFileForFriend(true)" class="flex-1 py-1.5 rounded-lg bg-zinc-100 text-obsidian-950 text-[11px] font-bold active:scale-95">Nur freie exportieren</button>
            <button onclick="exportTradeFileForFriend(false)" class="px-2.5 py-1.5 rounded-lg bg-obsidian-850 border border-white/12 text-zinc-200 text-[11px] font-semibold active:scale-95">Alle</button>
          </div>
        </div>
        <div class="df-card-inset rounded-xl p-2.5 space-y-2">
          <p class="text-[10px] font-semibold uppercase tracking-wider text-emerald-300">2. Kumpel-Binder einlesen</p>
          <input id="trade-friend-name-input" type="text" placeholder="Name deines Kumpels (optional)"
            class="w-full px-2.5 py-1.5 rounded-lg bg-obsidian-950 border border-white/10 text-xs text-zinc-100 focus:outline-none focus:border-emerald-400/60" />
          <label class="block w-full text-center py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 text-[11px] font-bold cursor-pointer active:scale-95">
            <input type="file" accept=".json,.csv,application/json,text/csv" class="hidden" onchange="handleFriendFileImport(event)" />
            Kumpel-Datei wählen (.json / .csv)
          </label>
        </div>
      </div>
      ${friend ? `
        <div class="flex justify-end pt-1 border-t border-white/[0.06]">
          <button onclick="deleteActiveFriendBinder()" class="text-[11px] font-semibold text-red-300 hover:text-red-200">
            Binder „${escapeHtml(friend.ownerName)}“ entfernen
          </button>
        </div>
      ` : ''}
    </div>
  ` : '';

  const backBarHtml = `
    <div class="flex items-center justify-between gap-2 pb-1">
      <button onclick="setCollectionScope('own')" class="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-obsidian-900 border border-white/[0.08] text-xs font-semibold text-zinc-200 active:scale-95 transition">
        <svg class="w-3.5 h-3.5 text-zinc-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
        <span>Meine Sammlung</span>
      </button>
      <span class="text-xs font-semibold text-emerald-300/90">Freunde & Tausch (getrennt)</span>
    </div>
  `;

  if (!friend) {
    pane.innerHTML = `
      ${backBarHtml}
      ${ioBoxHtml}
      <div class="df-card rounded-2xl p-6 text-center space-y-2">
        <p class="text-sm font-bold text-zinc-100">Noch kein Kumpel-Binder geladen</p>
        <p class="text-xs text-zinc-400 max-w-sm mx-auto leading-relaxed">
          Sobald du die Tausch-JSON oder ManaBox-CSV eines Freundes lädst, kannst du seine Sammlung hier genauso frei durchsuchen, nach Farben & Synergien filtern und direkt Tausch-Vorschläge zusammenstellen.
        </p>
      </div>
    `;
    return;
  }

  const sortLabel = tradeUiState.sortBy === 'synergy' ? 'Sort: Synergie' : tradeUiState.sortBy === 'name' ? 'Sort: A–Z' : 'Sort: Preis €';
  const chipCls = (active) => `shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium border transition active:scale-95 ${
    active ? 'bg-emerald-400/20 border-emerald-400/55 text-emerald-200 font-semibold' : 'bg-obsidian-900 border-white/10 text-zinc-300'
  }`;

  pane.innerHTML = `
    ${backBarHtml}
    <!-- Kumpel-Auswahl & Getrennt-Badge -->
    <div class="flex items-center justify-between gap-2">
      <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar flex-1">
        ${friends.map(f => `
          <button onclick="selectFriendBinder('${escapeAttr(f.id)}')" class="shrink-0 px-3 py-1.5 rounded-xl border text-xs font-semibold active:scale-95 transition ${
            f.id === friend.id
              ? 'bg-emerald-500/20 border-emerald-400/55 text-emerald-200'
              : 'bg-obsidian-900 border-white/10 text-zinc-300'
          }">${escapeHtml(f.ownerName)} <span class="opacity-70 font-normal">(${f.cards.length})</span></button>
        `).join('')}
      </div>
      <button onclick="toggleFriendIoPanel()" class="shrink-0 px-2.5 py-1.5 rounded-xl bg-obsidian-900 border border-white/12 text-[11px] font-semibold text-zinc-200 active:scale-95">
        ${showIo ? 'Schließen' : '+ Import / Export'}
      </button>
    </div>

    ${ioBoxHtml}

    <!-- IMMER SICHTBARE SUCHE (Name, Kartentyp, Effekt-Text!) -->
    <div class="relative">
      <svg class="w-4 h-4 text-emerald-400/70 absolute left-3.5 top-1/2 -translate-y-1/2" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
      </svg>
      <input
        id="friends-search-input"
        type="text"
        value="${escapeAttr(tradeUiState.search)}"
        oninput="handleFriendSearchInput(this.value)"
        placeholder="In ${escapeAttr(friend.ownerName)}s Karten, Typ oder Effekt suchen..."
        class="w-full pl-10 pr-4 py-2.5 rounded-xl bg-obsidian-900 border border-emerald-400/25 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-emerald-400/65 transition"
      />
    </div>

    <!-- Filter-Chips & Farben -->
    <div class="space-y-2">
      <div class="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
        <button onclick="setFriendFilter('all')" class="${chipCls(tradeUiState.filter === 'all')}">Alle</button>
        <button onclick="setFriendFilter('missing')" class="${chipCls(tradeUiState.filter === 'missing')}">Fehlt mir</button>
        <button onclick="setFriendFilter('synergy')" class="${chipCls(tradeUiState.filter === 'synergy')}">Top für mein Deck</button>
        <button onclick="setFriendFilter('wants')" class="${chipCls(tradeUiState.filter === 'wants')}">Wants-Treffer</button>
        <button onclick="setFriendFilter('iOffer')" class="${chipCls(tradeUiState.filter === 'iOffer')}">Ich kann bieten</button>
      </div>

      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="flex items-center gap-1.5">
          ${['W', 'U', 'B', 'R', 'G'].map(c => `
            <button onclick="toggleFriendColorFilter('${c}')" class="w-7 h-7 rounded-full flex items-center justify-center transition active:scale-90 ${
              tradeUiState.colorFilter === c ? 'ring-2 ring-emerald-400 scale-110' : 'opacity-45 hover:opacity-85'
            }"><span class="mana-pip pip-${c}">${c}</span></button>
          `).join('')}
        </div>
        <div class="flex items-center gap-1.5">
          <button onclick="toggleFriendOnlyFree()" class="px-2.5 py-1 rounded-lg border text-[11px] font-semibold active:scale-95 ${
            tradeUiState.onlyFree ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200' : 'bg-obsidian-900 border-white/10 text-zinc-400'
          }">Nur frei</button>
          <button onclick="cycleFriendSort()" class="px-2.5 py-1 rounded-lg bg-obsidian-900 border border-white/10 text-[11px] font-semibold text-zinc-300 active:scale-95">${sortLabel}</button>
        </div>
      </div>
    </div>

    <!-- Ruhige Status-Zeile -->
    <div class="px-3 py-1.5 rounded-xl bg-emerald-500/[0.08] border border-emerald-400/20 flex items-center justify-between text-[11px]">
      <span class="text-emerald-200/90 font-medium truncate">Getrennte DB: <strong>${escapeHtml(friend.ownerName)}</strong> · Antippen für Details</span>
      <span id="friends-match-count" class="text-emerald-300 font-semibold tabular-nums shrink-0">0 Treffer</span>
    </div>

    <!-- Live Tausch-Rechner Balken (erscheint nur wenn Karten gemerkt sind) -->
    <div id="friends-trade-bar-wrap"></div>

    <!-- Vollflächige Kartenliste -->
    <div id="friends-results-wrap" class="space-y-2"></div>
  `;

  renderFriendsTradeBar();
  renderFriendsCardListOnly();
}

// Kompatibilitäts-Alias
function renderTradeModal() {
  renderFriendsExplorer();
}
