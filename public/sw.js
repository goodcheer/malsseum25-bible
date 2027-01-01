const CACHE_NAME = 'bible25-unified-v35';
const CORE_ASSETS = [
  '/',
  '/index.html',
  '/css/styles.css?v=35',
  '/dist/app.bundle.js?v=35',
  '/data/bible-krv.json',
  '/data/hymns-index.json?v=27',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apk-download-qr.svg',
  '/manifest.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => {})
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
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) {
    return;
  }
  const isStaticData = url.pathname.startsWith('/data/');
  const fetchOpts = isStaticData ? {} : { cache: 'no-cache' };
  event.respondWith(
    fetch(event.request, fetchOpts)
      .then((resp) => {
        if (resp.ok && event.request.method === 'GET') {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, clone)).catch(() => {});
        }
        return resp;
      })
      .catch(() => caches.match(event.request))
  );
});
