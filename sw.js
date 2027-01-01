// DeckForge Network-First Service Worker
// Holt online immer sofort die neueste Version (ideal nach git push)
// und fällt offline sauber auf den Cache zurück. data.json & Scryfall bleiben immer live.

const CACHE_NAME = 'deckforge-shell-v16';
const APP_SHELL = [
  './',
  './index.html',
  './css/styles.css',
  './js/engine.js',
  './js/storage.js',
  './js/scryfall.js',
  './js/dice3d.js',
  './js/manafx.js',
  './js/tabletop.js',
  './js/friends.js',
  './js/aiswipe.js',
  './js/desktop_board.js',
  './js/app.js',
  './manifest.webmanifest',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Externe APIs & data.json immer direkt über Netzwerk laden (nie aus SW-Cache ausliefern!)
  if (url.origin !== self.location.origin || url.pathname.endsWith('/data.json') || url.pathname === '/data.json') {
    return;
  }

  // Network-First für alle eigenen App-Dateien (HTML, CSS, JS, Icons)
  event.respondWith(
    fetch(req)
      .then((resp) => {
        if (resp && resp.status === 200 && resp.type === 'basic') {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return resp;
      })
      .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
  );
});
