// Offline support. The page itself is fetched fresh whenever you're online (so updates show up right away);
// the saved copy is only used when there's no connection.
const CACHE = 'site-v2009';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png', './favicon-32.png', './favicon-64.png', './fonts/inter.woff2', './built/app-54b6686fc3b3.css', './built/app-c8e5dafad4a3.js'];   // (the build adds the app's own script and styles, public/built/app-<hash>)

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
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/') || /\.(mp3|m4a|ogg|wav)$/.test(url.pathname)) return;   // the server answers these live (a sound file is streamed in pieces, which a cache can't keep)
  const page = url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname;   // each page keeps its own saved copy
  // the app is one page at many addresses (/, /@name, /plates, /style, /admin): one saved copy for all of them, the server marks it (x-app)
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
    if (cached && url.pathname.startsWith('/built/')) return cached;   // (a built file's name is its contents' hash: the saved one can't be out of date)
    const fresh = fetch(req).then(res => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => cached);
    return cached || fresh;
  }));
});
