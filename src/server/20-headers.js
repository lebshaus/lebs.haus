// what every answer carries. a page (html) also gets a content-security-policy: scripts run only from this site's own files or with this answer's nonce
// (put on the page's own <script> tags here), so text that ever got into a page unescaped could not run as a script, load one from elsewhere, or send anything to another site.
// styles may be inline (the app styles elements directly); only the site's own pages may frame it (a page showing the home page inside a phone), never another site. a 304 (not modified) is passed on untouched: the browser keeps the page and the policy it already has, which match
// besides the sites site.json's "embed" names (plain https addresses, checked by tools/build.js), if any: their pages may frame this site's pages too. x-frame-options can
// only say "this site", so a page goes without it then (a browser that reads frame-ancestors ignores it anyway). everything else keeps it, and the api's json is never framed
const FRAMERS = ["'self'", ...(SITE_ID.embed || [])].join(' ');
const SEC_HEADERS = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'x-frame-options': 'SAMEORIGIN',
  'strict-transport-security': 'max-age=31536000', 'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=()', 'cross-origin-opener-policy': 'same-origin' };
function harden(res) {
  if (!res || res.status === 304 || res.status === 101) return res;
  const type = res.headers.get('content-type') || '', html = /^text\/html/i.test(type) && res.body;
  let out = res, nonce = '';
  if (html) {
    const r = new Uint8Array(16); crypto.getRandomValues(r); nonce = btoa(String.fromCharCode(...r));
    out = new HTMLRewriter().on('script', { element(e) { e.setAttribute('nonce', nonce); } }).transform(res);
  }
  out = new Response(out.body, out);
  for (const [k, v] of Object.entries(SEC_HEADERS)) out.headers.set(k, v);
  if (html && SITE_ID.embed) out.headers.delete('x-frame-options');
  // (only pages and the api's json get a policy: one on sw.js would govern the service worker itself and stop its fetches)
  if (html) out.headers.set('content-security-policy', `default-src 'self'; script-src 'self' 'nonce-${nonce}'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; media-src 'self'; manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors ${FRAMERS}`);
  else if (/json/i.test(type)) out.headers.set('content-security-policy', `default-src 'none'; frame-ancestors 'none'`);
  if (html) { out.headers.delete('etag'); out.headers.set('cache-control', 'no-cache'); }   // (the page differs by its nonce each time: never reuse one without asking)
  return out;
}

