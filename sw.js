// Service worker: app shell is cached on install; each manual is cached the first time it is opened.
const SHELL_CACHE = 'audi-shell-76b7cdc9bf';
const MANUALS = 'audi-manuals-v1';
const SHELL = ['./', 'index.html', 'app.js', 'data.bin', 'key.json', 'manifest.webmanifest',
  'pdfjs/pdf.min.mjs', 'pdfjs/pdf.worker.min.mjs', 'icons/icon-192.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL_CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('audi-shell-') && k !== SHELL_CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.includes('/manuals/')) {
    // cache-first, store full responses only
    e.respondWith(caches.open(MANUALS).then(async c => {
      const hit = await c.match(req.url);
      if (hit) return hit;
      const res = await fetch(req.url);
      if (res.ok && res.status === 200) await c.put(req.url, res.clone());
      return res;
    }));
    return;
  }
  // app shell & pdf.js assets: network first (fresh when online), cache fallback (offline)
  e.respondWith((async () => {
    const c = await caches.open(SHELL_CACHE);
    try {
      const res = await fetch(req);
      if (res.ok && res.status === 200) c.put(req, res.clone());
      return res;
    } catch (err) {
      const hit = await c.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' && await c.match('index.html'));
      if (hit) return hit;
      throw err;
    }
  })());
});
