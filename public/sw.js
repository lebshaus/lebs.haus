const CACHE = 'site-v2074';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png', './favicon-32.png', './favicon-64.png', './fonts/inter.woff2', './built/app-bc40b8f9e006.css', './built/app-c77cd5de6c03.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/') || /\.(mp3|m4a|ogg|wav)$/.test(url.pathname)) return;
  const page = url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname;
  const appPath = /^\/((@|%40)[^/]+|plates|style|admin)?\/?$/i.test(url.pathname);
  const isPage = req.mode === 'navigate' || req.destination === 'document';
  e.respondWith(caches.open(CACHE).then(async cache => {
    if (isPage) {
      try {
        const res = await fetch(req, {cache: 'no-store'});
        if (res.ok) cache.put(res.headers.get('x-app') ? '/index.html' : page, res.clone());
        return res;
      } catch (err) {
        return (await cache.match(page)) || (appPath && ((await cache.match('/index.html')) || (await cache.match('./')))) || Response.error();
      }
    }
    const cached = await cache.match(req, {ignoreSearch: true});
    if (cached && url.pathname.startsWith('/built/')) return cached;
    const fresh = fetch(req).then(res => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => cached);
    return cached || fresh;
  }));
});
