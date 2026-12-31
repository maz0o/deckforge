// ==========================================
// MANABOX / MANASCANNER CSV-PARSER & SMART SYNC
// ==========================================
function parseCSV(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0);
  if (lines.length < 2) return [];

  const splitLine = (line) => {
    const result = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
        else { inQuotes = !inQuotes; }
      } else if (ch === ',' && !inQuotes) {
        result.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    result.push(cur.trim());
    return result;
  };

  const headers = splitLine(lines[0]).map(h => h.toLowerCase());
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const vals = splitLine(lines[i]);
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = vals[idx] || ''; });
    rows.push(obj);
  }
  return rows;
}

// Reine Merge-Funktion für CSV-Imports (duplikatfrei & 100% Deck-schützend)
function mergeImportedCsvCollection(existingCollection, incomingCards, decks, mode = 'sync') {
  const current = (existingCollection || []).map(c => structuredClone(c));
  const byId = new Map(current.map(c => [c.id, c]));
  const byName = new Map(current.map(c => [c.name.trim().toLowerCase(), c]));

  // Welche Karten-IDs sind aktuell in irgendeinem Deck verbaut?
  const usedInDecks = new Set();
  (decks || []).forEach(d => {
    if (d?.commanderId) usedInDecks.add(d.commanderId);
    (d?.cards || []).forEach(e => { if (e?.id) usedInDecks.add(e.id); });
  });

  // Eingehende CSV-Karten intern erst nach ID/Name zusammenfassen (falls CSV mehrere Printings derselben Karte hat)
  const dedupIncoming = [];
  const incByKey = new Map();
  incomingCards.forEach(card => {
    const key = card.id || card.name.trim().toLowerCase();
    const nameKey = card.name.trim().toLowerCase();
    const existingInc = incByKey.get(key) || incByKey.get(nameKey);
    if (existingInc) {
      existingInc.quantity += card.quantity;
    } else {
      const clone = structuredClone(card);
      dedupIncoming.push(clone);
      incByKey.set(key, clone);
      incByKey.set(nameKey, clone);
    }
  });

  const idRemap = new Map();
  let added = 0;
  let updated = 0;

  if (mode === 'add') {
    // MODUS: Nur neue Scans dazumischen (Stückzahlen addieren, Bestand & Decks bleiben unberührt)
    dedupIncoming.forEach(inc => {
      const match = byId.get(inc.id) || byName.get(inc.name.trim().toLowerCase());
      if (match) {
        match.quantity = (match.quantity || 1) + (inc.quantity || 1);
        if (inc.price_eur > 0) match.price_eur = inc.price_eur;
        if (!match.oracle_text && inc.oracle_text) match.oracle_text = inc.oracle_text;
        if (match.power === null && inc.power !== null) { match.power = inc.power; match.toughness = inc.toughness; }
        if (match.loyalty === null && inc.loyalty !== null) match.loyalty = inc.loyalty;
        updated += 1;
      } else {
        current.push(inc);
        byId.set(inc.id, inc);
        byName.set(inc.name.trim().toLowerCase(), inc);
        added += 1;
      }
    });

    return { collection: current, decks, stats: { added, updated, preserved: 0, total: current.length } };
  }

  // MODUS: 'sync' (Gesamt-Export aus ManaBox/ManaScanner abgleichen – KEIN Duplizieren!)
  const nextCollection = [];
  const nextIds = new Set();

  dedupIncoming.forEach(inc => {
    const prevById = byId.get(inc.id);
    const prevByName = byName.get(inc.name.trim().toLowerCase());
    const prev = prevById || prevByName;

    if (prev) {
      // Bestehende Karte behalten (inkl. bisheriger ID, damit alle Deck-Links stabil bleiben!)
      const mergedCard = {
        ...prev,
        ...inc,
        id: prev.id, // stabile ID beibehalten
        quantity: inc.quantity, // exakte Stückzahl aus Gesamt-Export, KEIN Verdoppeln!
        oracle_text: inc.oracle_text || prev.oracle_text,
        image: (inc.image && !inc.image.includes('placehold.co')) ? inc.image : (prev.image || inc.image),
        price_eur: inc.price_eur > 0 ? inc.price_eur : prev.price_eur,
        power: inc.power !== null && inc.power !== undefined ? inc.power : prev.power,
        toughness: inc.toughness !== null && inc.toughness !== undefined ? inc.toughness : prev.toughness,
        loyalty: inc.loyalty !== null && inc.loyalty !== undefined ? inc.loyalty : prev.loyalty
      };
      if (inc.id !== prev.id) idRemap.set(inc.id, prev.id);
      nextCollection.push(mergedCard);
      nextIds.add(mergedCard.id);
      updated += 1;
    } else {
      nextCollection.push(inc);
      nextIds.add(inc.id);
      added += 1;
    }
  });

  // Alle Karten schützen, die in irgendeinem Deck verbaut sind (inkl. virtuelle Standardländer!)
  let preserved = 0;
  current.forEach(oldCard => {
    if (nextIds.has(oldCard.id)) return;
    if (usedInDecks.has(oldCard.id) || oldCard.is_virtual_basic) {
      nextCollection.push(oldCard);
      nextIds.add(oldCard.id);
      preserved += 1;
    }
  });

  return {
    collection: nextCollection,
    decks,
    stats: { added, updated, preserved, total: nextCollection.length }
  };
}

async function handleCSVUpload(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  const progressWrap = document.getElementById('import-progress');
  const statusText = document.getElementById('import-status-text');
  const statusCount = document.getElementById('import-status-count');
  const progressBar = document.getElementById('import-progress-bar');

  progressWrap.classList.remove('hidden');
  statusText.textContent = 'Lese CSV-Datei...';
  progressBar.style.width = '10%';
  statusCount.textContent = '10%';

  try {
    const text = await file.text();
    const rows = parseCSV(text);
    if (rows.length === 0) {
      showToast('CSV scheint leer zu sein', '⚠️');
      progressWrap.classList.add('hidden');
      return;
    }

    const mappedRows = rows.map((r, idx) => ({
      id: r['scryfall id'] || `csv-${idx}-${Date.now()}`,
      scryfallId: r['scryfall id'] || '',
      name: r['name'] || 'Unbekannte Karte',
      setCode: (r['set code'] || '').toLowerCase(),
      collectorNumber: r['collector number'] || '',
      quantity: parseInt(r['quantity'] || '1', 10) || 1
    }));

    // Lokaler Cache aus bestehender Sammlung, damit Re-Imports blitzschnell laufen
    const localCacheById = new Map(state.collection.map(c => [c.id, c]));
    const localCacheByName = new Map(state.collection.map(c => [c.name.trim().toLowerCase(), c]));

    const rowsNeedingFetch = mappedRows.filter(row => {
      const cached = (row.scryfallId && localCacheById.get(row.scryfallId)) || localCacheByName.get(row.name.trim().toLowerCase());
      // Nachladen, wenn noch nicht vorhanden oder noch ohne Oracle-Text / echte Bilder
      return !cached || !cached.oracle_text || (cached.image && cached.image.includes('placehold.co'));
    });

    const chunks = [];
    for (let i = 0; i < rowsNeedingFetch.length; i += 75) {
      chunks.push(rowsNeedingFetch.slice(i, i + 75));
    }

    const fetchedMap = new Map();

    for (let cIdx = 0; cIdx < chunks.length; cIdx++) {
      const chunk = chunks[cIdx];
      const identifiers = chunk.map(row => {
        if (row.scryfallId) return { id: row.scryfallId };
        if (row.setCode && row.collectorNumber) return { set: row.setCode, collector_number: row.collectorNumber };
        return { name: row.name };
      });

      statusText.textContent = `Lade neue Scryfall-Daten (${cIdx + 1}/${chunks.length})...`;
      const pct = Math.round(15 + ((cIdx + 1) / Math.max(1, chunks.length)) * 80);
      progressBar.style.width = `${pct}%`;
      statusCount.textContent = `${pct}%`;

      try {
        const resp = await fetch('https://api.scryfall.com/cards/collection', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ identifiers })
        });
        if (resp.ok) {
          const data = await resp.json();
          (data.data || []).forEach(card => {
            fetchedMap.set(card.id, card);
            fetchedMap.set(card.name.toLowerCase(), card);
          });
        }
      } catch (netErr) {
        console.warn('Scryfall Batch fehlgeschlagen, nutze Fallback', netErr);
      }

      if (cIdx < chunks.length - 1) {
        await new Promise(res => setTimeout(res, 120));
      }
    }

    const incomingCards = [];
    mappedRows.forEach(row => {
      const sc = fetchedMap.get(row.scryfallId) || fetchedMap.get(row.name.toLowerCase());
      const cached = (row.scryfallId && localCacheById.get(row.scryfallId)) || localCacheByName.get(row.name.trim().toLowerCase());

      if (sc) {
        const typeLine = sc.type_line || '';
        const layout = (sc.layout || '').toLowerCase();
        // Tokens, Emblems & Art-Series-Karten nicht als spielbare Deck-Karten importieren
        if (
          layout === 'token' ||
          layout === 'double_faced_token' ||
          layout === 'emblem' ||
          layout === 'art_series' ||
          /^token\b/i.test(typeLine) ||
          /^emblem\b/i.test(typeLine)
        ) {
          return;
        }

        const oracleText = sc.oracle_text || sc.card_faces?.map(f => f.oracle_text || '').join('\n') || '';
        const image = sc.image_uris?.normal || sc.card_faces?.[0]?.image_uris?.normal ||
          `https://placehold.co/240x336/18181b/e4e4e7?text=${encodeURIComponent(row.name)}`;
        const priceEur = parseFloat(sc.prices?.eur || sc.prices?.eur_foil || '0') || 0;
        const isCommander = (typeLine.includes('Legendary') && typeLine.includes('Creature')) ||
          oracleText.toLowerCase().includes('can be your commander');

        incomingCards.push({
          id: sc.id,
          name: sc.name || row.name,
          mana_cost: sc.mana_cost || sc.card_faces?.[0]?.mana_cost || '',
          cmc: sc.cmc ?? 0,
          type_line: typeLine,
          oracle_text: oracleText,
          color_identity: sc.color_identity || [],
          power: sc.power ?? sc.card_faces?.[0]?.power ?? null,
          toughness: sc.toughness ?? sc.card_faces?.[0]?.toughness ?? null,
          loyalty: sc.loyalty ?? sc.card_faces?.[0]?.loyalty ?? null,
          rarity: sc.rarity || null,
          price_eur: priceEur,
          quantity: row.quantity,
          is_commander: isCommander,
          image
        });
        return;
      }

      if (cached) {
        incomingCards.push({ ...cached, quantity: row.quantity });
        return;
      }

      incomingCards.push({
        id: row.id,
        name: row.name,
        mana_cost: '',
        cmc: 0,
        type_line: '',
        oracle_text: '',
        color_identity: [],
        power: null,
        toughness: null,
        loyalty: null,
        rarity: null,
        price_eur: 0,
        quantity: row.quantity,
        is_commander: false,
        image: `https://placehold.co/240x336/18181b/e4e4e7?text=${encodeURIComponent(row.name)}`
      });
    });

    // Demo-Daten vor dem ersten echten CSV-Import komplett entfernen!
    if (typeof purgeDemoDataFromState === 'function') {
      purgeDemoDataFromState();
    }

    const mode = state.csvImportMode === 'add' ? 'add' : 'sync';
    const merged = mergeImportedCsvCollection(state.collection, incomingCards, state.decks, mode);
    state.collection = merged.collection;
    saveState({ touchData: true, touchActiveDeck: false });
    renderAllViews();

    progressBar.style.width = '100%';
    statusCount.textContent = '100%';
    const modeLabel = mode === 'add' ? 'hinzugefügt' : 'abgeglichen';
    statusText.textContent = `+${merged.stats.added} neu · ${merged.stats.updated} aktualisiert (${merged.stats.total} gesamt)`;
    showToast(`Sammlung ${modeLabel}: +${merged.stats.added} neu, ${merged.stats.updated} abgeglichen (Decks geschützt!)`, '✅');
    setTimeout(() => switchTab('collection'), 700);
  } catch (err) {
    showToast('Fehler beim Lesen der CSV', '⚠️');
    progressWrap.classList.add('hidden');
  } finally {
    event.target.value = '';
  }
}
