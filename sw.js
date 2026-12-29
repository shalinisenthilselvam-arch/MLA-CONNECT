// ============================================================================
// MLA CONNECT — Service Worker (Phase 6: Offline App Shell & PWA)
// Caches core local assets for fast repeat loads and offline fallback.
// Never caches Firebase API calls or user private data.
// ============================================================================

const CACHE_NAME = 'mla-connect-shell-v2';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './assets/icon.svg',
  './css/style.css',
  './js/app.js',
  './js/i18n.js',
  './js/firebase-config.js',
  './js/auth.js',
  './js/complaints.js',
  './js/content.js',
  './js/assistant.js',
  './js/admin.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => undefined)
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Skip cross-origin requests (Firebase API, CDN, Google Fonts)
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match('./index.html'));
    })
  );
});
