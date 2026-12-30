/* متجر جوجل — service worker */
const V = 'joojle-store-v5';
const SHELL = [
  './',
  'index.html',
  'import.html',
  'assets/style.css',
  'assets/fonts.css',
  'assets/catalog.js',
  'assets/app.js',
  'assets/logo-header.webp',
  'assets/fonts/kufi-arabic.woff2',
  'assets/fonts/kufi-latin.woff2',
  'assets/fonts/naskh-arabic.woff2',
  'assets/fonts/naskh-latin.woff2',
  'icons/program/icon-192.png',
  'icons/program/icon-512.png',
  'icons/program/icon-maskable-512.png',
  'icons/program/favicon-48.png',
  'manifest.webmanifest'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== V).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // بيانات الأصناف: الشبكة الأول، والكاش لو مفيش نت
  if (url.pathname.endsWith('/data/items.json') || url.pathname.endsWith('/assets/catalog.js')) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(V).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || new Response('{"items":[]}', { headers: { 'Content-Type': 'application/json' } })))
    );
    return;
  }

  // الباقي: الكاش فورًا مع تحديث في الخلفية (stale-while-revalidate)
  e.respondWith(
    caches.match(req).then((hit) => {
      const fresh = fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(V).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => null);
      return hit || fresh || caches.match('index.html');
    })
  );
});
