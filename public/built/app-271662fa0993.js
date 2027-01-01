(function(){
'use strict';
const SITE_ID = {"name":"life.sand","contact":"you@example.com","house":false,"beta":false,"lowercase":true,"description":"","signin":"","source":"https://github.com/lebshaus/lebs.haus"};
window.__appOK = 1;
const lc = t => SITE_ID.lowercase ? String(t).toLowerCase() : String(t);
function dict(o){ return Object.assign(Object.create(null), o); }
const KEY = 'lebs.v2';
const SUB_HOME = SITE_ID.subdomains ? 'https://' + SITE_ID.subdomains.base : '';
const HOST_USER = (() => { const s = SITE_ID.subdomains, h = String(location.hostname || '').toLowerCase(); if (!s || !h.endsWith('.' + s.base)) return ''; const l = h.slice(0, -s.base.length - 1); return /^[a-z0-9]{1,20}$/.test(l) ? l : ''; })();
const MON = ['january','february','march','april','may','june','july','august','september','october','november','december'];

const $ = s => document.querySelector(s);
const main = $('#main'), sheet = $('#sheet'), sheetBody = $('#sheetBody'), scrim = $('#scrim');
const pad = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const todayISO = () => iso(new Date());
const fromISO = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt$0 = c => '$' + Math.round(c / 100).toLocaleString('en-US');
const short = k => { const d = fromISO(k); return MON[d.getMonth()].slice(0, 3) + ' ' + d.getDate(); };
const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

const EASE = (getComputedStyle(document.documentElement).getPropertyValue('--ease') || '').trim() || 'ease';
const easeAt = (() => {
  const m = /cubic-bezier\(([^)]*)\)/.exec(EASE), [x1, y1, x2, y2] = m ? m[1].split(',').map(Number) : [.25, .1, .25, 1];
  const B = (a, b, t) => 3 * a * t * (1 - t) * (1 - t) + 3 * b * t * t * (1 - t) + t * t * t;
  return x => { let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (B(x1, x2, mid) < x) lo = mid; else hi = mid; } return B(y1, y2, (lo + hi) / 2); };
})();
const copyText = v => (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).catch(() => {
  const ta = document.createElement('textarea'); ta.value = v; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;top:0'; document.body.appendChild(ta); ta.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch (e) {} ta.remove(); if (!ok) throw new Error('no copy'); });
const SHOWCASE = (() => { try { return window.top !== window && new URLSearchParams(location.search).has('showcase'); } catch (e) { return true; } })();
let S = null;
if (!SHOWCASE) try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
if (!S || typeof S !== 'object' || typeof S.meta !== 'object') S = {v: 1, meta: {}};
S.meta = S.meta || {};
const OPS_PRE = KEY + '.op.', OPS_OLD = KEY + '.ops', OPS_MEM = new Map();
const OPS_FULL = 'couldn’t save on this device: keep this page open until your changes are sent';
let OLD_LEFT = false;
let qN = 0, qT = 0;
const qMark = () => { qT = Math.max(Date.now(), qT); return qT.toString(36) + '.' + (qN++).toString(36) + '.' + Math.random().toString(36).slice(2, 8); };
const qAt = q => String(q || '').split('.').slice(0, 2).map(x => parseInt(x, 36) || 0);
const qCmp = (a, b) => { const x = qAt(a.q), y = qAt(b.q); return x[0] - y[0] || x[1] - y[1] || (a.q < b.q ? -1 : a.q > b.q ? 1 : 0); };
const opRead = v => { try { const o = JSON.parse(v); return o && typeof o === 'object' && o.op && typeof o.op === 'object' && typeof o.op.q === 'string' ? o : null; } catch (e) { return null; } };
function opKeys(){ const out = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(OPS_PRE)) out.push(k); } } catch (e) {} return out; }
function vOps(){ if (SHOWCASE || !S.meta.owner) return []; const out = [], seen = new Set();
  for (const k of opKeys()) { let o = null; try { o = opRead(localStorage.getItem(k)); } catch (e) {} if (o && o.owner === S.meta.owner && !seen.has(o.op.q)) { seen.add(o.op.q); out.push(o.op); } }
  for (const o of OPS_MEM.values()) if (o.owner === S.meta.owner && !seen.has(o.op.q)) { seen.add(o.op.q); out.push(o.op); }
  return out.sort(qCmp); }
function vPushAll(ops){ if (SHOWCASE || !S.meta.owner || !ops.length) return; let held = 0;
  const cars = new Map(((S.g && S.g.vehicles) || []).map(v => [v.id, {sold_tag: typeof v.sold_tag === 'string' ? v.sold_tag : '', status: v.status}]));
  for (const op of ops) { op.q = qMark();
    if (op.fields && op.fields.sec && CRY.fit) op.key = CRY.fit;
    if (op.kind === 'vehicle' && op.op !== 'del' && typeof op.srev !== 'string') { const c = cars.get(op.id) || {sold_tag: '', status: 'active'}; op.srev = c.sold_tag; if (tagMoves(op.fields, c)) c.sold_tag = op.q; if (op.fields && 'status' in op.fields) c.status = op.fields.status; cars.set(op.id, c); }
    const rec = {owner: S.meta.owner, op};
    try { localStorage.setItem(OPS_PRE + op.q, JSON.stringify(rec)); } catch (e) { OPS_MEM.set(op.q, rec); held++; } }
  if (held) toast(OPS_FULL); }
const vPush = o => vPushAll([o]);
function vDone(qs){ for (const q of qs) { OPS_MEM.delete(q); try { localStorage.removeItem(OPS_PRE + q); } catch (e) {} } if (OLD_LEFT) oldDone(qs); }
function oldDone(qs){ const done = new Set(qs), out = l => l.filter(op => !(op && done.has(op.q))); let left = false, old = null;
  try { old = JSON.parse(localStorage.getItem(OPS_OLD)); } catch (e) {}
  if (old && typeof old === 'object' && Array.isArray(old.ops)) { const l = out(old.ops); try { if (l.length) localStorage.setItem(OPS_OLD, JSON.stringify(Object.assign({}, old, {ops: l}))); else localStorage.removeItem(OPS_OLD); } catch (e) {} if (l.length) left = true; }
  if (Array.isArray(S.meta.vOps)) { const l = out(S.meta.vOps); if (l.length) { S.meta.vOps = l; left = true; } else delete S.meta.vOps; save(); }
  OLD_LEFT = left; }
function vClear(keep){ for (const [q, o] of OPS_MEM) if (o.owner !== keep) OPS_MEM.delete(q);
  for (const k of opKeys()) { let o = null; try { o = opRead(localStorage.getItem(k)); } catch (e) {} if (!keep || !o || o.owner !== keep) try { localStorage.removeItem(k); } catch (e) {} }
  try { const old = JSON.parse(localStorage.getItem(OPS_OLD)); if (!keep || !old || old.owner !== keep) localStorage.removeItem(OPS_OLD); } catch (e) { try { localStorage.removeItem(OPS_OLD); } catch (e2) {} }
  if (S.meta && Array.isArray(S.meta.vOps) && (!keep || S.meta.owner !== keep)) delete S.meta.vOps;
  if (!keep) OLD_LEFT = false; }
try {
  if (!SHOWCASE) {
    const put = rec => { try { localStorage.setItem(OPS_PRE + rec.op.q, JSON.stringify(rec)); return true; } catch (e) { OPS_MEM.set(rec.op.q, rec); return false; } };
    let old = null; try { old = JSON.parse(localStorage.getItem(OPS_OLD)); } catch (e) {}
    if (old && typeof old === 'object' && Array.isArray(old.ops)) { const kept = []; if (old.owner) for (const op of old.ops) if (op && typeof op === 'object' && typeof op.q === 'string' && !put({owner: old.owner, op})) kept.push(op);
      try { if (kept.length) localStorage.setItem(OPS_OLD, JSON.stringify(Object.assign({}, old, {ops: kept}))); else localStorage.removeItem(OPS_OLD); } catch (e) {}
      if (kept.length) OLD_LEFT = true; }
    if (Array.isArray(S.meta.vOps)) { const was = S.meta.vOps.filter(o => o && typeof o === 'object'), kept = [];
      if (S.meta.owner) { const sig = o => JSON.stringify(Object.assign({}, o, {q: 0})), have = new Set(vOps().map(sig)); for (const op of was) if (!have.has(sig(op))) { if (typeof op.q !== 'string') op.q = qMark(); if (!put({owner: S.meta.owner, op})) kept.push(op); } }
      if (kept.length) { S.meta.vOps = kept; OLD_LEFT = true; } else delete S.meta.vOps;
      try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
    { const k = S.meta.me && S.meta.me.dk && S.meta.me.dk.recx; if (k) for (const op of vOps()) if (op.fields && op.fields.sec && !op.key) { op.key = k; put({owner: S.meta.owner, op}); } }
  }
  if (S.g && Array.isArray(S.g.vehicles)) for (const o of vOps()) applyLocal(S.g.vehicles, o);
} catch (e) {}
let saveT = null;
function save(){ clearTimeout(saveT); saveT = setTimeout(saveNow, 250); }
function persist(){ if (SHOWCASE) return;
  if (typeof savingExtra === 'function') savingExtra();
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { toast(typeof saveFailSays === 'string' ? saveFailSays : 'couldn’t save on this device'); }
}
function saveNow(){ clearTimeout(saveT); saveT = null; persist(); if (typeof savedExtra === 'function') savedExtra(); }
addEventListener('pagehide', () => { if (saveT) saveNow(); });
try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
let view = 'garage';
document.addEventListener('visibilitychange', () => { if (document.hidden && saveT) saveNow(); });

const TAB_ICON = {
  garage: '<path d="M3.5 10.5 12 4l8.5 6.5V20h-17z"/><path d="M7.5 20v-6.5h9V20M7.5 16.5h9"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  profile: ''
};
const baseTabs = () => ME ? ['search', 'garage', 'profile'] : ['search', 'garage'];
const tabsFor = () => (typeof extraTabs === 'function' && extraTabs()) || baseTabs();
let subGone = false;
const subPage = () => view === 'search' ? '/?search' : view === 'user' && uView && uView.name ? '/@' + uView.name : view === 'admin' ? '/admin' : '/';
function render(){
  if (HOST_USER && !(view === 'user' && uView && uView.name === HOST_USER)) { if (!subGone) { subGone = true; location.assign(SUB_HOME + subPage()); } return; }
  if (view !== 'waitlist') wlDone = false;
  if (view !== 'signup') { invShown = false; invPlaying = false; invN = 0; invRun++; clearTimeout(invPlayT); }
  if (view !== 'signup') wlOpen = false;
  requestAnimationFrame(() => { navH(); sboxFit(); centerSrch(); centerAerr(); placeDel(); authFocus(); placeWl(); sMoreWatch(); });
  if (!gatePre && !ME) setTimeout(gatePrerender, 0);
  applyAccent();
  const tabs = tabsFor();
  const own = typeof extraRoute === 'function' ? extraRoute(tabs) : 0; if (own === 2) return;
  if (!own && !(tabs.includes(view) || ((view === 'admin' || view === 'homepg') && isAdmin()) || view === 'user' || ((view === 'login' || view === 'signup' || view === 'waitlist') && !ME))) view = 'garage';
  if (view !== 'garage') inlAbort();
  if (ME && view !== 'garage' && !gIntroAt) gIntroOver = true;
  const cur = tabs.includes(view) ? view : view === 'admin' || view === 'homepg' || (view === 'user' && uFrom === 'admin') ? 'profile' : view === 'user' ? 'search' : 'garage';
  document.querySelector('nav').hidden = !tabs.length;
  specFitCards(main); requestAnimationFrame(() => specFitCards(main));
  hexFit();
  dockLink();
  $('#tabs').innerHTML = tabs.map(t => `<button class="tab ${t === cur ? 'on' : ''}" data-view="${t}"><svg viewBox="0 0 24 24">${t === 'profile' ? `<circle class="tdot" cx="12" cy="12" r="8.5" style="fill:${esc(ME.color)}"/>${ME.waitlist_new || pwFresh() || recNew() || keyMissing() ? '<circle class="tbadge" cx="19.2" cy="4.8" r="3.6"/>' : ''}` : TAB_ICON[t]}</svg>${t}</button>`).join('');
  main.innerHTML = view === 'garage' ? garageHTML() : view === 'search' ? searchHTML() : view === 'profile' ? profilePageHTML() : view === 'user' ? userHTML()
    : view === 'login' || view === 'signup' ? authHTML() : view === 'waitlist' ? waitlistHTML() : view === 'admin' ? adminHTML() : view === 'homepg' ? homepgHTML() : typeof extraPage === 'function' ? extraPage() : '';
  syncPath();
  if (lastView === 'user' && view === 'search' && !sRes) { const s = main.querySelector('.srch'); if (s) s.classList.add('fadein'); }
  if (view === 'homepg') homepgBind();
  if (view === 'waitlist') wlBind();
  lastView = view;
  if (view === 'user' && waveOn && uView && uView.p) cardWave(waveCards(main), waveAt == null ? 0 : performance.now() - waveAt);
  if (view === 'garage' && waveOn && csvWave && ME) cardWave(waveCards(main), waveAt == null ? 0 : performance.now() - waveAt);
  hexFit(); dpillFit();
  vedAfter();
  iedAfter();
  gripAfter();
  gIntroFit();
  if (typeof pageExtras === 'function') pageExtras();
  fitPlates(main);
  if (view === 'admin') ahpFit();
  plateGate();
  if (view === 'search') { fitBrand(); keepHouse(); baseHouse(); if (eggDark) sboxMode(true, true); }
  if (view === 'profile') { sizeColorCard(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (view === 'profile') sizeColorCard(); }); }
  gardenLayout();
  searchAutoFocus();
  main.querySelectorAll('textarea').forEach(autosize);
}
function autosize(t){ t.style.height = 'auto'; t.style.height = Math.max(72, t.scrollHeight) + 'px'; }

const APP_VER = '3.382';
const NAME_CH = [...SITE_ID.name].reduce((a, c) => { if (/[\ufe00-\ufe0f]/.test(c) && a.length) a[a.length - 1] += c; else a.push(c); return a; }, []);
const NO_REACH = 'couldn’t reach ' + SITE_ID.name;
const SITE_DEF = {shadows: false, bg: '#f6f5f3'};
const SITE_PROFILES = typeof SITE_OWN_PROFILES !== 'undefined' ? SITE_OWN_PROFILES : [];
const NO_BUY = ['dude'];
const vehCount = (user, n) => SITE_PROFILES.includes(user) ? 'a ' + SITE_ID.name + ' color' : n + ' vehicle' + (n === 1 ? '' : 's') + (user === 'dude' && n === 1 ? ' (burned)' : '');
const allIn = vs => vs.filter(v => v.price).length * 2 > vs.length ? ' · ' + fmtP(vs.reduce((t, v) => t + v.total, 0)) + ' all in' : '';
const gSum = act => vehCount(ME.username, act.length) + (ME.kind !== 'dealer' ? allIn(act) : '');
const gSumNow = () => { const sum = main.querySelector('.gbar .gsum'); if (sum) sum.innerHTML = gSum((myVehicles() || []).filter(x => !x.sold)); };
const DEALER_HINT = {site: 'your website (example.com)', place: 'location (seattle)'};
const fmtP = (c, ca) => (c > 0 && c < 100 ? '$0.' + String(c).padStart(2, '0') : fmt$0(c)) + (ca ? ' <span class="cad">CAD</span>' : '');
let ME = S.meta.me || null;
const isAdmin = () => !!(ME && ME.role === 'admin');
const FRAMED = (() => { try { return window.top !== window && window.top.location.origin !== location.origin; } catch (e) { return true; } })();
async function api(path, body){
  const res = await fetch('/api/' + path, body === undefined ? {credentials: 'same-origin', cache: 'no-store'}
    : {method: 'POST', credentials: 'same-origin', headers: Object.assign({'Content-Type': 'application/json'}, FRAMED ? {'x-framed': '1'} : {}), body: JSON.stringify(body)});
  let j; try { j = await res.json(); } catch (e) { j = {ok: false, error: 'the server sent something odd (' + res.status + ')'}; }
  j.status = res.status;
  return j;
}
var gFresh = false;
var gHold = false;
var outP = null;
const OUT_KEY = KEY + '.out';
const outOwed = () => { try { return localStorage.getItem(OUT_KEY) === '1'; } catch (e) { return false; } };
const outSet = on => { try { if (on) localStorage.setItem(OUT_KEY, '1'); else localStorage.removeItem(OUT_KEY); } catch (e) {} };
function outSend(){ const p = outP = api('logout', {}).then(j => { if (j && j.ok) outSet(false); return !!(j && j.ok); }).catch(() => false).then(r => { if (outP === p) outP = null; return r; }); return p; }
addEventListener('online', () => { if (outOwed() && !ME && !outP) outSend(); });
var gWait = false;
var gIntroAt = 0, gIntroOver = false, gIntroT = null;
function setMe(u){
  const was = ME && ME.username;
  if ((u && u.username) !== was) myHex = false;
  if (u && ME && u.username === ME.username && u.waitlist_new === undefined && ME.waitlist_new !== undefined) u = Object.assign({}, u, {waitlist_new: ME.waitlist_new});
  if (u && ME && u.username === ME.username && u.invite === undefined && ME.invite !== undefined) u = Object.assign({}, u, {invite: ME.invite});
  ME = u || null; S.meta.me = ME;
  try { cryRefit(); } catch (e) {}
  if (ME) {
    if (S.meta.owner && S.meta.owner !== ME.username) S = {v: 1, meta: {me: ME}};
    S.meta.owner = ME.username;
    vClear(ME.username);
  }
  if ((ME && ME.username) !== was) { S.g = null; gHold = !!ME; gFresh = false; gHeld = 0; gHoldAt = 0; gIntroAt = 0; gIntroOver = false; clearTimeout(gIntroT); }
  persist();
}
const lumOf = h => { const l = [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * l[0] + .7152 * l[1] + .0722 * l[2]; };
const paleP = c => { const h = hex6(c); return !!h && lumOf(h) > .9; };
const pillLight = h => { const L = lumOf(h), c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255); return L >= .4 || (L >= .35 && Math.max(...c) - Math.min(...c) < .15); };
const paleBar = c => { const h = hex6(c); return !!h && lumOf(h) > lumOf('#edecea'); };
const webOk = v => { const t = String(v || '').trim().slice(0, 300); try { const x = new URL(/^https?:\/\//i.test(t) ? t : 'https://' + t); return /^https?:$/.test(x.protocol) && x.hostname.includes('.') && !/\s/.test(t); } catch (e) { return false; } };
const telOk = v => /^[0-9+().\- ]{7,24}$/.test(String(v || '').trim());
const contrast = (a, b) => { const x = lumOf(a), y = lumOf(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
function toHsl(h){
  let [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let hh = 0, s = 0; if (d) { s = d / (1 - Math.abs(2 * l - 1)); hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh *= 60; if (hh < 0) hh += 360; }
  return [hh, s * 100, l * 100];
}
const darkTheme = () => window.THEME ? window.THEME === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
function readableAccent(c){
  const dark = darkTheme(), backs = dark ? ['#121211', '#1c1b19'] : [siteBg(), '#ffffff'];
  const ok = x => backs.every(bg => contrast(x, bg) >= 3);
  if (ok(c)) return c;
  let [h, s, l] = toHsl(c);
  for (let i = 0; i < 100; i++) { l += dark ? 1 : -1; if (l < 0 || l > 100) break; const x = hslHex(h, s, l); if (ok(x)) return x; }
  return dark ? '#9a958c' : '#7a756c';
}
const ACC_OPT = false;
const WIDE_OPT = false;
const DLR_ITEMS = true, itemsOn = () => DLR_ITEMS || !(ME && ME.kind === 'dealer');
let WIDE_W = 0;
function wideW(){
  if (WIDE_W) return WIDE_W;
  const b = document.createElement('button'); b.className = 'ptsopt'; b.style.cssText = 'position:absolute;left:-9999px;top:0;width:auto;visibility:hidden;font-weight:650';
  const sp = document.createElement('span'); sp.style.whiteSpace = 'nowrap'; b.append(sp); document.body.append(b);
  let mx = 0; for (const [n] of [...PTS, ...INT_PTS]) { sp.textContent = n; mx = Math.max(mx, sp.getBoundingClientRect().width); }
  const cs = getComputedStyle(b), row = mx + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + 16 + (parseFloat(cs.columnGap) || 0) + 2; b.remove();
  let w = 2 * row + 79; if ((w - 79) / 2 > 318) w = row + 318 + 79;
  return Math.ceil(w + 82);
}
function applyWide(){
  const de = document.documentElement, on = WIDE_OPT && !!(ME && ME.wide); de.classList.toggle('wide', on);
  if (on) de.style.setProperty('--widew', wideW() + 'px');
}
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { WIDE_W = 0; if (ME && ME.wide) applyWide(); });
function applyAccent(){
  applyWide();
  const st = document.documentElement.style, raw = ME && !(ACC_OPT && ME.plain) && hex6(ME.color);
  if (!raw) { ['--accent', '--accent-ink', '--soft', '--accent-em'].forEach(k => st.removeProperty(k)); return; }
  const c = readableAccent(raw);
  st.setProperty('--accent', c);
  st.setProperty('--accent-em', (.1 + .2 * (1 - lumOf(c))).toFixed(3));
  st.setProperty('--accent-ink', lumOf(c) > .45 ? '#1c1b19' : '#ffffff');
  st.setProperty('--soft', 'color-mix(in srgb, ' + c + ' 16%, var(--card))');
}
try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyAccent); } catch (e) {}
const VBADGE = '<svg class="vbadge" viewBox="0 0 20 20" role="img" aria-label="verified"><circle cx="10" cy="10" r="10" fill="#abc"/><path d="M5.8 10.3l2.8 2.8 5.6-5.8" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const SBADGE = '<span class="ptsp sbadge"><b>sample</b></span>';
const vb = u => u && u.sample ? SBADGE : u && u.verified ? VBADGE : '';
const TRI_NAMES = ['abc'];
const SQ_NAMES = ['123', '025'];
const dot = (c, cls, name) => `<i class="pdot ${cls || ''}${TRI_NAMES.includes(String(name || '').toLowerCase()) ? ' tri' : SQ_NAMES.includes(String(name || '').toLowerCase()) ? ' sq' : ''}" style="background:${esc(c || 'var(--line)')}"></i>`;
const hex6 = c => { const m = String(c || '').match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i); if (!m) return ''; const h = m[1]; return '#' + (h.length === 3 ? h.split('').map(x => x + x).join('') : h).toLowerCase(); };
const snap = c => { const h = hex6(c); return h ? '#' + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) / 17).toString(16)).join('') : ''; };
const ID_MADE = new Set();
const newId = p => { for (;;) { const id = p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6).padEnd(4, '0'); if (!ID_MADE.has(id)) { ID_MADE.add(id); return id; } } };
const typingInMain = () => { const a = document.activeElement; return a && main.contains(a) && /^(INPUT|TEXTAREA)$/.test(a.tagName); };

let pgFade = false;
let openVeh = dict({}), gErr = '', delMode = false;
const VEH_MS = 250, VEH_EASE = 'cubic-bezier(.2,.7,.2,1)';
function afterTrans(el, prop, fn){
  const cs = getComputedStyle(el), ps = cs.transitionProperty.split(','), ds = cs.transitionDuration.split(','), dl = cs.transitionDelay.split(',');
  const i = Math.max(0, ps.findIndex(x => x.trim() === prop || x.trim() === 'all')), sec = x => parseFloat(x) * (/ms/.test(x) ? 1 : 1000);
  const ms = sec(ds[i % ds.length]) + sec(dl[i % dl.length]);
  let done = false; const go = () => { if (done) return; done = true; el.removeEventListener('transitionend', te); clearTimeout(el._at); fn(); };
  const te = e => { if (e.target === el && e.propertyName === prop) go(); };
  el.removeEventListener('transitionend', el._ate || (() => {})); clearTimeout(el._at);
  el._ate = te; el.addEventListener('transitionend', te); el._at = setTimeout(go, ms + 50);
}
let vehBusy = null;
const anchorOff = ms => { const r = [document.documentElement, document.body]; r.forEach(e => { e.style.overflowAnchor = 'none'; }); clearTimeout(anchorOff.t); anchorOff.t = setTimeout(() => r.forEach(e => { e.style.overflowAnchor = ''; }), ms); };
const CARD_TAPS = [];
function toggleVeh(el){
  if (el.closest('.gdemo')) {
    if (GATE_DESK() && !gateTight) return gateBmw(el, GATE_TAP_MS);
    const g = el.closest('.gate2') || document.querySelector('main .gate2'); if (!g || gateBusy || gateMobT) return;
    g.classList.add('gmob');
    if (!g.classList.contains('gx')) { g.classList.add('gx'); gateBmw(el, GATE_TAP_MS); }
    else gateBmw(el, GATE_TAP_MS, () => g.classList.remove('gx'));
    return;
  }
  if (el.closest('.vlist.dragmode')) return;
  const k = el.dataset.k; let sec = el.closest('.veh');
  if (!el.isConnected) { const live = [...main.querySelectorAll('.vhead[data-k]')].find(h => h.dataset.k === k); if (live) sec = live.closest('.veh'); }
  if (vehBusy === k) return;
  anchorOff(VEH_MS + 200);
  for (const f of CARD_TAPS) f(k, !openVeh[k]);
  const done = () => { openVeh[k] = !openVeh[k]; const cur = sec && main.querySelector(`.veh[data-id="${CSS.escape(sec.dataset.id || '')}"]`); if (!cardRedraw(k, cur || sec)) render(); };
  if (!sec || SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches) return done();
  const id = sec.dataset.id, h0 = sec.getBoundingClientRect().height, find = () => main.querySelector(`.veh[data-id="${CSS.escape(id)}"]`);
  const grow = (c, from, to, after) => {
    vehBusy = k;
    c.style.height = from + 'px'; c.getBoundingClientRect();
    c.style.transition = `height ${VEH_MS}ms ${VEH_EASE}`; c.style.height = to + 'px';
    let fin = false;
    const end = () => { if (fin) return; fin = true; vehBusy = null; c.style.height = c.style.transition = ''; if (after) after(); };
    c.addEventListener('transitionend', e => { if (e.target === c && e.propertyName === 'height') end(); });
    setTimeout(end, VEH_MS + 80);
  };
  if (!openVeh[k]) {
    done();
    const c = find(); if (!c) return;
    const h1 = c.getBoundingClientRect().height, body = c.querySelector('.vbody');
    if (body) body.classList.add('vin');
    grow(c, h0, h1);
  } else {
    const body = sec.querySelector('.vbody');
    if (!body) return done();
    body.classList.add('vout');
    grow(sec, h0, h0 - body.getBoundingClientRect().height, done);
  }
}
const cents = v => v == null || v === '' || isNaN(+v) ? null : Math.round(+v * 100);
const agoTxt = t => !t || t === 'not yet' ? t : t === '0d' ? 'today' : t + ' ago';
function ageOf(k, end){
  if (!k) return {txt: '', y: 0};
  const a = fromISO(k), b = fromISO(end || todayISO());
  let y = b.getFullYear() - a.getFullYear(), m = b.getMonth() - a.getMonth(), d = b.getDate() - a.getDate();
  if (d < 0) { m--; d += new Date(b.getFullYear(), b.getMonth(), 0).getDate(); }
  if (m < 0) { y--; m += 12; }
  if (y < 0) return {txt: 'not yet', y: 0};
  const txt = y ? y + 'y' + (m ? ' ' + m + 'm' : '') : m ? m + 'm' + (d ? ' ' + d + 'd' : '') : d + 'd';
  return {txt, y: y + m / 12};
}
const SW_MS = 250;
function ivOk(el, on){
  if (!el.isConnected || el.classList.contains('ok') === on) return;
  const row = el.parentNode; el.classList.toggle('ok', on);
  const old = row.querySelector('.ivcp');
  if (!on && old) { old.classList.add('out'); setTimeout(() => old.remove(), 150); }
  if (on && !old) {
    const k = row.querySelector('.k'), cp2 = document.createElement('span'); cp2.className = 'ivcp'; cp2.textContent = 'copied';
    if (k) {
      cp2.style.cssText = 'position:absolute;visibility:hidden;animation:none'; row.appendChild(cp2); const cw = cp2.getBoundingClientRect().width; cp2.remove(); cp2.style.cssText = '';
      const rg = document.createRange(); rg.selectNodeContents(k);
      const kw = rg.getBoundingClientRect().width, gap = parseFloat(getComputedStyle(row).columnGap) || 0, ix = row.querySelector('.ivx');
      const im = ix && getComputedStyle(ix), ixw = ix ? ix.getBoundingClientRect().width + gap + (parseFloat(im.marginLeft) || 0) + (parseFloat(im.marginRight) || 0) : 0;
      if (row.clientWidth - kw - el.getBoundingClientRect().width - cw - 2 * gap - ixw >= 0) row.insertBefore(cp2, ix || el);
    }
  }
}
const intHex = (t, mk) => { const f = n => (intAll(mk).find(p => p[0] === n) || ptsAll(mk).find(p => p[0] === n) || [...INT_COLORS, ...EXT_COLORS].find(p => p[0] === n) || [])[1] || ''; return f(t) || f(t + ' metallic'); };
const cxxHexOf = (name, base, mk) => {
  const a = String(name || '').split(/\s*[\/&]\s*/);
  if (a.length === 2 && a[0] && a[1]) { const blk = t => /\bblack\b/.test(t), k1 = intHex(a[0], mk), c1 = k1 || base, c2 = intHex(a[1], mk) || (k1 && hex6(base) && hex6(base) !== hex6(k1) ? base : ''); return hex6(c2 && (blk(a[0]) || !blk(a[1])) ? c2 : c1) || hex6(base); }
  return hex6(base);
};
const cxxHex = v => v.intPat ? RS40C(PTS, 'gt silver metallic') : v.interior && hex6(v.interior2) ? (a => a.length === 2 && /\bblack\b/.test(a[1]) && !/\bblack\b/.test(a[0]) ? hex6(v.interior) : hex6(v.interior2))(String(v.interiorName || '').split(/\s*[\/&]\s*/)) : cxxHexOf(v.interiorName, v.interior, v.mk || '');
const paintTwoName = n => { const a = String(n || '').split(/\s*\/\s*/); return a.length === 2 && !!a[0] && !!a[1] ? a : null; };
const paintTwo = v => { const a = paintTwoName(v && v.paintName); if (!a) return null;
  const p1 = hex6(v.paint), p2 = hex6(v.paint2); if (p1 && p2 && p1 !== p2) return [p1, p2];
  const hx = t => hex6(((ptsAll(v.mk || '').find(p => p[0] === t) || EXT_COLORS.find(p => p[0] === t) || [])[1]) || colorWord(t, EXT_COLORS) || ''), k1 = hx(a[0]);
  const own = p1 && p1 !== hex6(colorWord(v.paintName, EXT_COLORS)) ? p1 : '', c1 = k1 || own, c2 = p2 || hx(a[1]) || (k1 && own && own !== k1 ? own : '');
  return c1 && c2 && c1 !== c2 ? [c1, c2] : null; };
const intDot = v => { if (v.interior && hex6(v.interior2)) return [v.interior, hex6(v.interior2)]; const mk = v.mk === undefined ? carMake(v.name || '') : v.mk, a = String(v.interiorName || '').split(/\s*[\/&]\s*/); if (a.length !== 2 || !a[0] || !a[1]) return [v.interior || ''];
  const hx = t => ((intAll(mk || '').find(p => p[0] === t) || ptsAll(mk || '').find(p => p[0] === t) || [...INT_COLORS, ...EXT_COLORS].find(p => p[0] === t) || [])[1]) || colorWord(t, INT_COLORS, EXT_COLORS), k1 = hx(a[0]), c2 = hx(a[1]) || (k1 && hex6(v.interior) && hex6(v.interior) !== hex6(k1) ? v.interior : '');
  return [k1 || v.interior || '', c2].filter((c, i) => !i || c); };
const paintLine = (v, dlr) => {
  const one = (c, inner, pill) => `<span class="ptsname">${pill || (c ? `<i style="background:${esc(c)}"></i>` : '')}${inner}</span>`;
  const pl = v.pts && v.paintName ? `<span class="ptsp cxxp isp${hex6(v.paint) && pillLight(hex6(v.paint)) ? '' : ' lt'}" style="background:${esc(v.paint || 'var(--fill)')};color:${hex6(v.paint) && pillLight(hex6(v.paint)) ? '#000' : '#fff'}"><b>${esc(v.ptsW || 'pts')}</b></span>` : '';
  const wv = v.wrap ? {mk: v.mk, paint: v.wrap, paintName: v.wrapName} : null, p2 = paintTwo(wv || v), wn = wv ? (wv.paintName ? `<span>${esc(wv.paintName)} wrap</span>` : 'wrap') : '';
  const bn = !wv && !v.paintName && v.accent && v.accentName && hex6(v.paint) ? (EXT_COLORS.find(c => hex6(c[1]) === hex6(v.paint)) || [])[0] || '' : '';
  const ext = wv ? one(p2 ? `linear-gradient(${p2[0]} 50%, ${p2[1]} 50%)` : wv.paint, wn) : v.paintName ? one(p2 ? `linear-gradient(${p2[0]} 50%, ${p2[1]} 50%)` : v.paint, esc(v.paintName), pl) : bn ? one(v.paint, esc(bn)) : '';
  const sn = v.accentName ? v.accentName.replace(/\s*stripes?\s*$/, '') : '', sw = (v.stripes || v.strWord) && !!sn;
  const ah = hex6(v.accent), al = ah ? pillLight(ah) : true, ax = v.accCxx && ah ? `<span class="ptsp cxxp${al ? '' : ' lt'}" style="background:${ah};color:${al ? '#000' : '#fff'}"><b>${esc(v.accW || 'cxx')}</b></span>` : '';
  const sd = Array.isArray(v.accentDots) && v.accentDots.length > 1 ? v.accentDots : null;
  const str = sd ? `<span class="ptsname"><span class="pdots">${sd.map(c => `<i style="background:${esc(c || '')}"></i>`).join('')}</span><span class="pstr">stripes</span></span>` : v.accent && v.accentName ? one(v.accent, sw ? `<span>${esc(sn)}<span class="pstr"> stripes</span></span>` : esc(v.accentName), ax) : '';
  const ch = cxxHex(v), cl = v.cxx && ch ? pillLight(ch) : true, cx = v.cxx ? `<span class="ptsp cxxp${cl ? '' : ' lt'}" style="background:${esc(ch || 'var(--fill)')};color:${cl ? '#000' : '#fff'}"><b>${esc(v.cxxW || 'cxx')}</b></span>` : '';
  const seat = !!v.name && intWord(v.name, v.state, v.plateStyle) === 'seat', sname = v.interiorName && seat && !/\bseats?$/.test(v.interiorName) ? `<span>${esc(v.interiorName)}<span class="pstr"> seat</span></span>` : esc(v.interiorName || '');
  const int = v.interiorName ? one(v.intPat ? 'repeating-conic-gradient(#595959 0 25%, #ebebeb 0 50%) 0 0/40% 40%' : (d => d[1] ? `linear-gradient(to right, ${d[0]} 50%, ${d[1]} 50%)` : d[0])(intDot(v)), sname, cx) : '';
  const ac = !!str && !!ext, af = !!v.accFit && ac, stA = ac ? str.replace('class="ptsname', 'class="ptsname pacc') : str;
  return `<span class="pline${af ? ' pfit' : ''}">${ext}${str ? (ext ? `<span class="pwith${ac ? ' pacc' : ''}">with</span>` : '') + stA : ''}${int ? (ext || str ? `<span class="pwith pover">${seat ? (str ? 'and' : 'with') : 'over'}</span>` : '') + int : ''}</span>`;
};
const mdy = iso => ISO_RE.test(iso || '') ? +iso.slice(5, 7) + '/' + +iso.slice(8, 10) + '/' + iso.slice(2, 4) : '';
const ageSw = (txt, iso) => { const d = mdy(iso); return d && txt ? `<span class="agx"><span class="a1">${txt}</span><span class="a2">${d}</span></span>` : txt; };
const cfpOn = dict({});
let ageDates = dict({});
const CRY = {key: null, st: 'none'};
const SECV = new Map();
const cEnc = new TextEncoder(), cDec = new TextDecoder(), C_ITER = 600000;
const cB64 = u => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const cUn = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const cRnd = n => crypto.getRandomValues(new Uint8Array(n));
async function cKek(pw, salt, asTyped){
  const base = await crypto.subtle.importKey('raw', cEnc.encode(asTyped ? String(pw) : String(pw).normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({name: 'PBKDF2', hash: 'SHA-256', salt: cUn(salt), iterations: C_ITER}, base, {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']);
}
async function cOpenPw(pw, dk){
  try { return await cOpen(await cKek(pw, dk.salt), dk.wrapped, 'key'); }
  catch (e) { if (String(pw).normalize('NFKC') === String(pw)) throw e; return await cOpen(await cKek(pw, dk.salt, true), dk.wrapped, 'key'); }
}
async function pwX(pw, name){
  const base = await crypto.subtle.importKey('raw', cEnc.encode(String(pw).normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt: cEnc.encode((SITE_ID.signin || location.hostname + ' sign-in:') + String(name).trim().toLowerCase()), iterations: C_ITER}, base, 256);
  return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function pwSend(pw, name){ const o = {px: await pwX(pw, name || (ME && ME.username))}; if (!ME || ME.pv !== 2) o.password = pw; return o; }
const REC_ABC = 'abcdefghijkmnpqrstuvwxyz23456789';
const cRecNew = () => { const r = cRnd(25); let s = ''; for (let i = 0; i < 25; i++) s += REC_ABC[r[i] & 31] + (i % 5 === 4 && i < 24 ? '-' : ''); return s; };
const cRecKey = async rec => crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', cEnc.encode(String(rec).toLowerCase().replace(/[^a-z0-9]/g, ''))), 'AES-GCM', false, ['encrypt', 'decrypt']);
async function cSeal(key, bytes, aad){ const iv = cRnd(12); return 'v1.' + cB64(iv) + '.' + cB64(await crypto.subtle.encrypt({name: 'AES-GCM', iv, additionalData: cEnc.encode(aad)}, key, bytes)); }
async function cOpen(key, s, aad){ const [v, iv, ct] = String(s).split('.'); if (v !== 'v1' || !iv || !ct) throw new Error('bad'); return new Uint8Array(await crypto.subtle.decrypt({name: 'AES-GCM', iv: cUn(iv), additionalData: cEnc.encode(aad)}, key, cUn(ct))); }
const cIdb = () => new Promise((res, rej) => { const r = indexedDB.open('lebs.keys', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const cIdbDo = (mode, f) => cIdb().then(db => new Promise((res, rej) => { const t = db.transaction('k', mode), q = f(t.objectStore('k')); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }));
const cKeep = (name, key) => cIdbDo('readwrite', st => st.put(key, name)).catch(() => {});
const cLoad = name => cIdbDo('readonly', st => st.get(name)).catch(() => null);
const cForget = name => cIdbDo('readwrite', st => st.delete(name)).catch(() => {});
async function cryUse(raw){
  CRY.key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']); CRY.st = 'open'; CRY.fit = ME && ME.dk ? ME.dk.recx || '' : '';
  if (ME) cKeep(ME.username, CRY.key);
}
async function cRecPair(raw, rec){
  const k = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
  return {rec: await cSeal(await cRecKey(rec), raw, 'rec'), recx: await cSeal(k, cEnc.encode(rec), 'recx')};
}
async function cryMake(pw){
  const salt = cB64(cRnd(16)), raw = cRnd(32), rec = cRecNew();
  return {raw, rec, dk: {salt, wrapped: await cSeal(await cKek(pw, salt), raw, 'key'), ...(await cRecPair(raw, rec))}};
}
const secOf = x => { if (!x) return {}; if (!x.sec) return {vin: x.vin, title: x.title, reg_expires: x.reg_expires, sold_for: x.sold_for}; const c = SECV.get(x.id); return c && c.s === x.sec ? c.d : {}; };
const secEmpty = d => !d || (!d.vin && !d.title && !d.reg_expires && d.sold_for == null);
const secLocked = x => !!(x && x.sec && !(SECV.get(x.id) && SECV.get(x.id).s === x.sec));
const secSame = (d, x) => !!x && !x.vin && !x.title && !x.reg_expires && x.sold_for == null && (x.sec ? !secLocked(x) && ['vin', 'title', 'reg_expires'].every(k => (d[k] || '') === (secOf(x)[k] || '')) && cents(d.sold_for) === cents(secOf(x).sold_for) : secEmpty(d));
async function cryDecryptAll(){
  const list = (S.g && S.g.vehicles) || []; let changed = false;
  for (const x of list) {
    if (!x.sec) { if (SECV.delete(x.id)) changed = true; continue; }
    const c = SECV.get(x.id); if (c && c.s === x.sec) continue;
    if (!CRY.key) continue;
    try { SECV.set(x.id, {s: x.sec, d: JSON.parse(cDec.decode(await cOpen(CRY.key, x.sec, 'veh:' + x.id)))}); changed = true; } catch (e) { SECV.delete(x.id); }
  }
  return changed;
}
async function cryBoot(){
  if (!ME) { CRY.key = null; CRY.st = 'none'; SECV.clear(); return; }
  const who = ME.username; let k = await cLoad(who);
  if (k && ME && ME.username === who && ME.dk && ME.dk.recx && !(await cryFits(k, ME.dk.recx))) { cForget(who); k = null; }
  if (!ME || ME.username !== who) { CRY.key = null; CRY.st = 'none'; SECV.clear(); return; }
  CRY.key = k || null; CRY.st = !ME.dk ? 'none' : k ? 'open' : 'locked'; if (k && ME.dk) CRY.fit = ME.dk.recx || '';
  if (view === 'profile' && !sheet.classList.contains('open') && !typingInMain()) render();
  if (await cryDecryptAll()) redrawGarage();
}
const redrawGarage = () => { if ((view === 'garage' || view === 'profile') && !typingInMain() && !sheet.classList.contains('open')) render(); };
async function cryMigrate(){
  if (!CRY.key || !S.g) return;
  { const blank = S.g.vehicles.filter(x => x.sec && SECV.get(x.id) && SECV.get(x.id).s === x.sec && secEmpty(SECV.get(x.id).d)).slice(0, 50);
    if (blank.length) { const os = blank.map(x => ({kind: 'vehicle', id: x.id, fields: {sec: null}})); vPushAll(os); for (const o of os) { SECV.delete(o.id); applyLocal(S.g.vehicles, o); } persist(); flushG(); } }
  const todo = S.g.vehicles.filter(x => !x.sec && (x.vin || x.title || x.reg_expires || x.sold_for != null)).slice(0, 50); if (!todo.length) return;
  for (const x of todo) {
    const d = {vin: x.vin || null, title: x.title || null, reg_expires: x.reg_expires || null, sold_for: x.sold_for == null ? null : x.sold_for};
    const sec = await cSeal(CRY.key, cEnc.encode(JSON.stringify(d)), 'veh:' + x.id), o = {kind: 'vehicle', id: x.id, fields: {sec, vin: null, title: null, reg_expires: null, sold_for: null}};
    vPush(o); applyLocal(S.g.vehicles, o); SECV.set(x.id, {s: sec, d});
  }
  persist(); flushG();
}
async function cryAfterAuth(pw){
  CRY.key = null; CRY.st = 'none'; SECV.clear();
  if (!ME) return;
  try {
    if (!ME.dk) { await crySetup(pw); return; }
    let raw; try { raw = await cOpenPw(pw, ME.dk); }
    catch (e) { await cForget(ME.username); CRY.st = 'lost'; return; }
    await cryUse(raw); await cryDecryptAll(); cryMigrate(); redrawGarage();
    if (!ME.dk.recx) {
      const j = await api('keys', {...(await pwSend(pw)), dk: {salt: ME.dk.salt, wrapped: ME.dk.wrapped, ...(await cRecPair(raw, cRecNew()))}, old: ME.dk.wrapped}).catch(() => null);
      if (j && j.ok) setMe(j.user);
    }
    if (view === 'profile' && !sheet.classList.contains('open') && !typingInMain()) render();
  } catch (e) {}
}
async function crySetup(pw, reset){
  let m; try { m = await cryMake(pw); } catch (e) { toast('couldn’t lock them on this device'); return 'fail'; }
  const tag = reset ? qMark() : undefined;
  const j = await api('keys', {...(await pwSend(pw)), dk: m.dk, old: ME && ME.dk ? ME.dk.wrapped : undefined, reset: !!reset, tag}).catch(() => ({ok: false, error: NO_REACH}));
  if (!j.ok) { if (j.status === 403) return 'bad'; toast(j.error || 'couldn’t save'); return 'fail'; }
  setMe(j.user); await cryUse(m.raw);
  if (reset && S.g) { S.g.vehicles.forEach(x => { x.sec = null; x.vin = x.title = x.reg_expires = x.sold_for = null; x.sold_tag = tag; }); SECV.clear(); persist(); }
  await cryDecryptAll(); await cryMigrate(); redrawGarage();
  return {rec: m.rec};
}
async function cryUnlock(pw){
  const dk = ME && ME.dk; if (!dk) return 'fail';
  let raw; try { raw = await cOpenPw(pw, dk); } catch (e) { return 'bad'; }
  await cryUse(raw); await cryDecryptAll(); await cryMigrate(); redrawGarage(); return 'ok';
}
const cryOff = () => { const n = ME && ME.username; CRY.key = null; CRY.st = 'none'; SECV.clear(); return n ? cForget(n) : null; };
const keyMissing = () => !!(ME && !ME.dk) && !pwFresh();
const cryFits = (k, recx) => cOpen(k, recx, 'recx').then(() => true, () => false);
function cryRefit(){ if (!ME || !ME.dk || !ME.dk.recx || !CRY.key || CRY.fit === ME.dk.recx) return; const who = ME.username, k = CRY.key, r = ME.dk.recx;
  return cryFits(k, r).then(ok => { if (!ME || ME.username !== who || CRY.key !== k) return; if (ok) { CRY.fit = r; return; } CRY.key = null; CRY.st = 'locked'; SECV.clear(); cForget(who); redrawGarage(); }); }
const freshKeyOk = () => !!(ME && ME.dk && ME.sample && pwFresh() && S.g && S.g.user === ME.username && Array.isArray(S.g.vehicles) && S.g.vehicles.every(x => !x.sec) && !vOps().some(o => o.fields && o.fields.sec));
const recNew = () => !!(ME && ME.rec_new && ME.dk && ME.dk.recx && CRY.st === 'open');
const cryRowHTML = () => ME && ME.dk && ME.dk.recx && CRY.st === 'open' ? `<div class="row"><button class="rowbtn" data-act="reckey">recovery key${ME.rec_new ? '<i class="rdot" aria-label="not saved yet"></i>' : ''}</button></div>` : '';
function recSeen(){ if (!ME || !ME.rec_new) return; ME.rec_new = false; persist(); render(); api('profile', {rec_seen: true}).catch(() => {}); }
async function cryRecShow(){
  if (CRY.st === 'lost') return cryRecoverSheet();
  if (CRY.st !== 'open') return crySheet('unlock');
  let rec; try { rec = cDec.decode(await cOpen(CRY.key, ME.dk.recx, 'recx')); } catch (e) { toast('couldn’t open it'); return; }
  cryRecSheet(rec);
}
function crySheet(mode, then){
  if (mode === 'add' && freshKeyOk()) return pwSheet(then || null);
  const lock = mode === 'lock', add = mode === 'add';
  openSheet(`<div class="sheet-h">${lock ? 'lock your private fields' : add ? 'add private fields' : 'unlock your private fields'}</div>
    <p class="hint asktxt">${lock ? 'your vin, title numbers, registration dates and private sold prices get locked in your browser with your password, so ' + SITE_ID.name + ' only ever holds scrambled text for them. type your password to turn it on.' : add ? 'your vin, title numbers, registration dates and private sold prices are locked with your password before they leave this device. type it once here to add them.' : 'your vin, title numbers, registration dates and private sold prices are locked on this device. type your password to open them.'}</p>
    <input id="cp" class="field raw" type="password" placeholder="password" autocomplete="current-password" autocapitalize="none" spellcheck="false">
    <button class="primary" id="ok">${lock ? 'lock them' : add ? 'continue' : 'unlock'}</button>${lock ? '' : '<button class="ghostbtn" id="rk">use my recovery key</button>'}<button class="ghostbtn" id="no">not now</button>`, b => {
    const p = b.querySelector('#cp'), ok = b.querySelector('#ok'); p.focus();
    p.addEventListener('input', () => p.classList.remove('bad'));
    p.addEventListener('keydown', e => { if (e.key === 'Enter') ok.click(); });
    b.querySelector('#no').onclick = closeSheet;
    if (!lock) b.querySelector('#rk').onclick = () => cryRecoverSheet(undefined, then);
    ok.onclick = async () => {
      if (!p.value) { p.classList.add('bad'); p.focus(); return; }
      ok.disabled = true; const r = await (lock ? crySetup(p.value) : cryUnlock(p.value)); ok.disabled = false;
      if (r === 'bad') { p.classList.add('bad'); p.focus(); return; }
      if (r === 'fail') return;
      closeSheet(); if (then) then(); else if (view === 'profile' || view === 'garage') render();
    };
  });
}
function cryRecSheet(rec){
  openSheet(`<div class="sheet-h">your recovery key</div>
    <div class="pwwrap"><input id="sv" class="field raw mono secretv" type="password" readonly value="${esc(rec)}" aria-label="your recovery key" autocomplete="off"><button type="button" class="pweye" aria-label="show your recovery key">${EYE_SVG(false)}</button></div>
    <p class="hint asktxt">save this somewhere safe, like a password manager. if you ever forget your password, or it gets reset, this key is the only way to get your vin, title numbers, registration dates and private sold prices back. ${SITE_ID.name} can’t read it. you can see it here any time, on a device where your private fields are unlocked.</p>
    <button class="primary cpbtn" id="scopy">${cpBtn('copy')}</button><button class="ghostbtn" id="sdone">done</button>`, b => {
    const v = b.querySelector('#sv'), eye = b.querySelector('.pweye'); v.onfocus = () => v.select();
    eye.onclick = () => { const show = v.type === 'password'; if (show) recSeen(); v.type = show ? 'text' : 'password'; eye.innerHTML = EYE_SVG(show); eye.setAttribute('aria-label', show ? 'hide your recovery key' : 'show your recovery key'); };
    b.querySelector('#scopy').onclick = () => copyText(rec).then(() => { cpSay(b.querySelector('#scopy'), 'copy'); recSeen(); }, () => { recSeen(); if (v.type === 'password') b.querySelector('.pweye').click(); v.focus(); v.select(); toast('select it and copy'); });
    b.querySelector('#sdone').onclick = closeSheet;
  });
}
function cryRecoverSheet(pw0, then){
  openSheet(`<div class="sheet-h">use your recovery key</div>
    <p class="hint asktxt">your password was changed since your private fields were locked, so they need your recovery key to open.</p>
    <input id="rk" class="field raw mono" placeholder="recovery key" autocomplete="off" autocapitalize="none" spellcheck="false">
    ${pw0 ? '' : '<input id="cp" class="field raw" type="password" placeholder="password" autocomplete="current-password" autocapitalize="none" spellcheck="false">'}
    <button class="primary" id="ok">open them</button><button class="ghostbtn" id="fresh">i don’t have it: start fresh</button><button class="ghostbtn" id="no">not now</button>`, b => {
    const rk = b.querySelector('#rk'), cp = b.querySelector('#cp'), ok = b.querySelector('#ok'); rk.focus();
    [rk, cp].forEach(e => e && e.addEventListener('input', () => e.classList.remove('bad')));
    b.querySelector('#no').onclick = closeSheet;
    const pwv = () => pw0 || (cp && cp.value);
    ok.onclick = async () => {
      const pw = pwv(); rk.classList.toggle('bad', !rk.value.trim()); if (cp) cp.classList.toggle('bad', !pw); if (!rk.value.trim()) { rk.focus(); return; } if (!pw) { cp.focus(); return; }
      ok.disabled = true;
      try {
        let raw; try { raw = await cOpen(await cRecKey(rk.value), ME.dk.rec, 'rec'); } catch (e) { rk.classList.add('bad'); rk.focus(); return; }
        const salt = cB64(cRnd(16)), wrapped = await cSeal(await cKek(pw, salt), raw, 'key');
        const j = await api('keys', {...(await pwSend(pw)), dk: {salt, wrapped, rec: ME.dk.rec, recx: ME.dk.recx}, old: ME.dk.wrapped}).catch(() => ({ok: false, error: NO_REACH}));
        if (!j.ok) { if (j.status === 403 && cp) { cp.classList.add('bad'); cp.focus(); } else toast(j.error || 'couldn’t save'); return; }
        setMe(j.user); await cryUse(raw); await cryDecryptAll(); await cryMigrate(); closeSheet(); redrawGarage(); if (view === 'profile') render(); if (then) then();
      } finally { ok.disabled = false; }
    };
    b.querySelector('#fresh').onclick = async () => {
      const pw = pwv(); if (cp) cp.classList.toggle('bad', !pw); if (!pw) { cp.focus(); return; }
      if (!(await askSheet({title: 'start fresh?', text: 'this clears your vins, title numbers, registration dates and private sold prices, which can’t be opened without the recovery key. the rest of your garage stays, public sold prices too. you’ll get a new recovery key.', yes: 'clear them and start fresh', danger: true}))) return;
      const r = await crySetup(pw, true);
      if (r === 'bad') { cp.classList.add('bad'); cp.focus(); return; }
      if (r && r.rec) { closeSheet(); if (view === 'profile') render(); }
    };
  });
}
const blackAside = v => { const n = v.interiorName, d = n && !v.cxx ? intDot(v) : [];
  const blk = h => { const c = hex6(h) ? [1, 3, 5].map(i => parseInt(hex6(h).slice(i, i + 2), 16)) : [0, 255], hi = Math.max(...c); return hi - Math.min(...c) <= 12 && (hi <= 42 || (d.length < 2 && /^black\b/.test(n))); };
  if (d.length && d.every(blk)) { v.intBasic = n; v.interior = d[0]; v.interiorName = ''; }
  return v; };
function normVeh(x, pend){
  hexWas(x);
  const sc = secOf(x);
  const v = {id: x.id, name: String(x.name || '').toLowerCase(), label: lc(String(x.name || '')),
    vin: String(sc.vin || '').toUpperCase(), titleNo: String(sc.title || '').toUpperCase(),
    plate: String(x.plate || '').toUpperCase(), state: String(x.state || '').toLowerCase(), paint: /^#[0-9a-f]{3,8}$/i.test(x.paint || '') ? x.paint : '', paint2: /^#[0-9a-f]{3,8}$/i.test(x.paint || '') ? hex6(x.paint2) : '',
    interior: /^#[0-9a-f]{3,8}$/i.test(x.interior || '') ? x.interior : '', interior2: /^#[0-9a-f]{3,8}$/i.test(x.interior || '') ? hex6(x.interior2) : '',
    accent: /^#[0-9a-f]{3,8}$/i.test(x.accent || '') ? x.accent : '', trim: /^#[0-9a-f]{6}$/i.test(x.trim || '') ? x.trim : '', trimName: String(x.trim_name || '').toLowerCase(), wrap: /^#[0-9a-f]{6}$/i.test(x.wrap || '') ? x.wrap : '', wrapName: String(x.wrap_name || '').toLowerCase(), accentName: String(x.accent_name || '').toLowerCase() || (x.dealer ? '' : (EXT_COLORS.find(c => c[1] === String(x.accent || '').toLowerCase()) || [])[0] || ''), strWord: x.dealer ? /\b911 r$/.test(String(x.name || '').toLowerCase()) : x.accent_kind !== 'accent', interiorName: String(x.interior_name || '').toLowerCase().replace(/\s*[\/&]\s*/g, '/'),
    plateStyle: String(x.plate_style || '').toLowerCase(), paintName: String(x.paint_name || '').toLowerCase(), reg: ISO_RE.test(sc.reg_expires || '') ? sc.reg_expires : null, regTag: /^\d{4}-(0[1-9]|1[0-2])$/.test(x.reg_tag || '') ? x.reg_tag : '', price: cents(x.price),
    date: ISO_RE.test(x.bought || '') ? x.bought : null, sold: x.status === 'sold', soldOn: ISO_RE.test(x.sold_on || '') ? x.sold_on : null, soldPub: x.sold_pub != null, soldFor: x.sold_pub != null ? cents(x.sold_pub) : cents(sc.sold_for), order: x.order, raw: x,
    again: typeof x.again === 'string' ? x.again : '',
    pending: !!(pend && pend.has(x.id))};
  { const w = progSplit(v.interiorName, v.name)[0]; if (w) { v.cxx = true; v.cxxW = w; v.interiorName = progStrip(v.interiorName, v.name); } }
  if (!x.dealer && v.interior && !v.cxx && !v.interior2) { const d = [...INT_COLORS, ...EXT_COLORS].find(c => c[1] === v.interior.toLowerCase()); if (d && (!v.interiorName || v.interiorName === d[0])) { v.intBasic = d[0]; v.interiorName = ''; } }
  { const w = progSplit(v.accentName, v.name)[0]; if (w) { v.accCxx = true; v.accW = w; v.accentName = progStrip(v.accentName, v.name); } }
  { const w = progSplit(v.paintName, v.name)[0]; if (w) { v.pts = true; v.ptsW = w; v.paintName = progStrip(v.paintName, v.name); } }
  if (v.interiorName && !v.interior) v.interior = colorWord(v.interiorName, INT_COLORS, EXT_COLORS);
  if (!x.dealer) blackAside(v);
  if (v.paintName && !v.paint) v.paint = colorWord(v.paintName, EXT_COLORS);
  v.parts = (x.items || []).map(i => ({id: i.id, name: String(i.name || '').toLowerCase(), label: lc(String(i.name || '')), price: cents(i.price), date: i.date, ord: i.ord == null ? null : +i.ord, pending: !!(pend && pend.has(i.id))}))
    .sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.ord == null ? 1e9 : a.ord) - (b.ord == null ? 1e9 : b.ord));
  v.total = (v.price || 0) + v.parts.reduce((t, p) => t + (p.price || 0), 0);
  return v;
}
const ordOf = v => v.order == null || isNaN(+v.order) ? 1e9 : +v.order;
const sortVeh = a => a.slice().sort((x, y) => ordOf(x) - ordOf(y) || x.name.localeCompare(y.name));
const garageOrder = vs => { const s = sortVeh((vs || []).map(x => ({x, order: x.order, name: String(x.name || '').toLowerCase()}))).map(v => v.x); return [...s.filter(x => x.status !== 'sold'), ...s.filter(x => x.status === 'sold')]; };

const tagMoves = (f, x) => !!f && ('sold_pub' in f || 'sec' in f || 'sold_for' in f || ('status' in f && f.status !== 'sold' && !!x && x.status === 'sold'));
const vOver = (x, f) => Object.assign({}, f, f.specs && {specs: Object.assign({}, x.specs, f.specs)}, f.dealer && {dealer: Object.assign({}, x.dealer, {needs: []}, f.dealer)});
const V_SETS = [['name'], ['paint', 'paint_name', 'paint2'], ['accent', 'accent_name', 'accent_kind', 'trim', 'trim_name'], ['wrap', 'wrap_name'], ['interior', 'interior_name', 'interior2'], ['status', 'sold_on'], ['price'], ['bought'], ['reg_tag']];
function vChanged(now, was){
  const f = Object.assign({}, now), as = x => JSON.stringify(x == null || x === '' ? null : x), same = (a, b) => as(a) === as(b); if (!was) return f;
  for (const set of V_SETS) if (set.every(k => same(now[k], was[k]))) for (const k of set) delete f[k];
  for (const k of ['specs', 'dealer']) if (k in f) { const a = now[k] || {}, b = was[k] || {}, o = {};
    for (const x of Object.keys(Object.assign({}, b, a))) if (!same(a[x], b[x]) || (/^brakes?$/.test(x) && !(same(a.brake, b.brake) && same(a.brakes, b.brakes)))) o[x] = a[x] == null ? null : a[x];
    if (Object.keys(o).length) f[k] = o; else delete f[k]; }
  return f;
}
function applyLocal(list, o){
  if (o.kind === 'vehicle') {
    const i = list.findIndex(v => v.id === o.id);
    if (o.op === 'del') { if (i >= 0) list.splice(i, 1); for (const x of list) if (x.again === o.id) x.again = null; return; }
    const moves = tagMoves(o.fields, i >= 0 ? list[i] : null);
    if (i >= 0) Object.assign(list[i], vOver(list[i], o.fields)); else list.push(Object.assign({id: o.id, status: 'active', items: []}, o.fields));
    { const x = i >= 0 ? list[i] : list[list.length - 1]; if (x.status !== 'sold') x.sold_pub = null; if (x.sold_pub != null) x.sold_for = null; if (moves && o.q) x.sold_tag = o.q; }
    return;
  }
  for (const v of list) {
    const k = (v.items || []).findIndex(x => x.id === o.id);
    if (k >= 0) { if (o.op === 'del') v.items.splice(k, 1); else Object.assign(v.items[k], o.fields); return; }
  }
  if (o.op === 'del') return;
  const v = list.find(x => x.id === o.fields.vehicle);
  if (v) (v.items = v.items || []).push(Object.assign({id: o.id}, o.fields));
}
function gOp(o){
  vPush(o);
  if (S.g) applyLocal(S.g.vehicles, o);
  persist(); if (!(view === 'garage' && ((VED && vedPatch()) || (IED && iedPatch())))) render(); flushG();
}
let WALKS = [];
function walkPrune(){ WALKS = WALKS.filter(w => w.nl.isConnected || (document.removeEventListener('keydown', w.f), false)); }
function walkAdd(nl, f){ WALKS.push({nl, f}); document.addEventListener('keydown', f); }
let gBusy = false, gAgain = false;
function forgetHere(){ Promise.resolve(cryOff()).catch(() => {}); ADMIN_CODE = ''; A = null; }
async function flushG(){
  if (!ME) return;
  if (gBusy) { gAgain = true; return; }
  gBusy = true; gAgain = false;
  let sent = [];
  const sendOne = async () => {
    const ops = sent = vOps().slice(0, 100);
    const j = ops.length ? await api('garage', {ops, as: S.meta.owner}) : await api('garage');
    if (j.ok && ops.length) vDone(ops.map(o => o.q));
    return j; };
  try {
    const j = navigator.locks && navigator.locks.request ? await navigator.locks.request(OPS_PRE, sendOne) : await sendOne();
    if (j.status === 401 || j.status === 409) { if (j.status === 409) toast('another account is signed in on this browser now'); forgetHere(); setMe(null); return; }
    if (!j.ok) throw new Error(j.error || 'couldn’t save');
    if (j.skipped) { const g = j.skipped.gone | 0, f = j.skipped.full | 0, by = q => sent.find(o => o.q === q), go = g === 1 && by((j.skipped.goneQ || [])[0]), fo = f === 1 && by((j.skipped.fullQ || [])[0]);
      const gn = go ? opName(go) : '', fn = fo ? opName(fo) : '';
      const a = j.skipped.again | 0, ao = a === 1 && by((j.skipped.againQ || [])[0]), an = ao ? opName(ao) : '';
      const sl = j.skipped.stale | 0, so = sl === 1 && by((j.skipped.staleQ || [])[0]), sn = so ? opName(so) : '', lk = j.skipped.lock | 0, lo = lk === 1 && by((j.skipped.lockQ || [])[0]), ln = lo ? opName(lo) : '';
      toast([g ? (gn ? 'a change to ' + gn + ' wasn’t saved: it was deleted on another device' : g === 1 ? 'a change wasn’t saved: it was to something deleted on another device' : g + ' changes weren’t saved: they were to things deleted on another device') : '',
        f ? (fn ? fn + ' wasn’t added: ' + (fo.kind === 'item' ? (((j.vehicles || []).find(v => v.id === (fo.fields || {}).vehicle) || {items: []}).items || []).length >= 1000 ? 'its vehicle holds 1,000 items' : 'your garage holds 10,000 items' : 'your garage holds 1,000 vehicles') : f === 1 ? '1 wasn’t added: your garage is full' : f + ' weren’t added: your garage is full') : '',
        a ? (an ? an + ' wasn’t linked to its earlier entry: that entry changed on another device' : a === 1 ? 'a link to an earlier entry wasn’t saved: that entry changed on another device' : a + ' links to earlier entries weren’t saved: those entries changed on another device') : '',
        sl ? (sn ? 'the sold price or private fields on ' + sn + ' weren’t saved: they changed elsewhere' : sl === 1 ? 'a sold price or private fields weren’t saved: they changed elsewhere' : sl + ' changes to sold prices or private fields weren’t saved: they changed elsewhere') : '',
        lk ? (ln ? 'the sold price on ' + ln + ' wasn’t made public: unlock its private fields first' : 'a sold price wasn’t made public: unlock its private fields first') : ''].filter(Boolean).join('. ')); }
    const left = vOps(), list = j.vehicles || [];
    left.forEach(o => applyLocal(list, o));
    S.g = {user: ME.username, vehicles: list};
    if (j.user) { const w = ME && ME.waitlist_new, iv = ME && ME.invite; ME = S.meta.me = j.user; if (w !== undefined && ME.waitlist_new === undefined) ME.waitlist_new = w; if (iv !== undefined && ME.invite === undefined) ME.invite = iv; await cryRefit(); }
    await cryDecryptAll();
    if (j.skipped && j.skipped.again && VED && VED.node && VED.node._agFix) VED.node._agFix();
    if (j.skipped && (j.skipped.stale || j.skipped.lock) && VED && VED.node && VED.node._spFix) VED.node._spFix([...(j.skipped.staleQ || []), ...(j.skipped.lockQ || [])].map(q => sent.find(o => o.q === q)).filter(Boolean));
    gErr = ''; persist(); if (CRY.key) cryMigrate();
    if (left.length) gAgain = true;
  } catch (e) {
    gErr = navigator.onLine ? (e && e.message || NO_REACH) : OPS_MEM.size ? 'offline · this device couldn’t keep your changes: keep this page open until you’re back online' : 'offline · changes save when you’re back online';
  } finally {
    gBusy = false; gFresh = true;
    if (view === 'garage' && Date.now() < gDelHold) { clearTimeout(gDelT); gDelT = setTimeout(() => { if (view === 'garage' && !typingInMain() && !sheet.classList.contains('open')) render(); }, gDelHold - Date.now()); }
    else if (view === 'garage' && ((VED && vedPatch()) || (IED && iedPatch()))) {}
    else if ((view === 'garage' || view === 'login' || view === 'signup' || view === 'waitlist') && !typingInMain() && !gripKb && !sheet.classList.contains('open')) render();
    else if (view === 'garage') { const left = new Set(vOps().map(o => o.id)); main.querySelectorAll('.card.veh.pending').forEach(c => { if (!left.has(c.dataset.id)) c.classList.remove('pending'); }); }
    if (gSkipGo) gSkipGo(); if (gHoldAt) gHoldEnd();
    if (gAgain) flushG();
  }
}
addEventListener('online', () => { if (ME && vOps().length) flushG(); });
let opsDraw = 0;
addEventListener('storage', e => {
  if (!e.key || !e.key.startsWith(OPS_PRE) || e.newValue == null || e.oldValue != null || !ME || !S.g || !Array.isArray(S.g.vehicles)) return;
  const o = opRead(e.newValue); if (!o || o.owner !== S.meta.owner) return;
  applyLocal(S.g.vehicles, o.op);
  if (!opsDraw) opsDraw = requestAnimationFrame(() => { opsDraw = 0; if (!VED && !IED) redrawGarage(); });
});
const opName = o => { const f = o && o.fields || {}, vs = S.g && Array.isArray(S.g.vehicles) ? S.g.vehicles : []; let n = f.name;
  if (!n && o.kind === 'vehicle') n = (vs.find(v => v.id === o.id) || {}).name;
  if (!n && o.kind === 'item') for (const v of vs) { const i = (v.items || []).find(x => x.id === o.id); if (i) { n = i.name; break; } }
  n = lc(String(n || '')).trim(); return n ? '“' + (n.length > 40 ? n.slice(0, 39) + '…' : n) + '”' : ''; };

const CP = `<svg class="cp" viewBox="0 0 24 24" aria-label="copy"><g class="cpg"><rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/></g><path class="cpk" pathLength="1" d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
const PLUS = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5.5v13M5.5 12h13"/></svg>`;
const PLATE_SHORT = dict({'district of columbia': 'WASHINGTON, DC', 'newfoundland and labrador': 'NEWFOUNDLAND', 'northwest territories': 'NWT', 'prince edward island': 'PRINCE EDWARD'});
const plateState = (st, cls) => /\bcamoto\b/.test(cls || '') ? 'CAL' : PLATE_SHORT[st] || String(st || '').toUpperCase();
let plateSel = null, sheetOnClose = null;
function fitFilt(root){
  const row = (root || document).querySelector('.gsortrow[data-r="filt"]'), ch = (root || document).querySelector('.gadd.ufl svg'); if (!row || !ch) return;
  const c = ch.getBoundingClientRect(), r = row.getBoundingClientRect();
  row.style.boxSizing = 'border-box'; row.style.paddingRight = '0px';
  const last = row.lastElementChild, lw = last ? last.getBoundingClientRect().width : 0;
  row.style.paddingRight = Math.max(0, row.getBoundingClientRect().right - (c.left + c.width / 2) - lw / 2) + 'px';
}
const gsaName = s => /\bbmw\b/.test(s) ? s.replace(/(\d\s?gs)\s+adventure\b/, '$1a') : s;
function fitNames(root){
  (root && root.querySelectorAll ? root : document).querySelectorAll('.veh b.vn').forEach(n => {
    const now = n.textContent, full = n.dataset.full != null && now === gsaName(n.dataset.full) ? n.dataset.full : now, short = gsaName(full); if (short === full) { delete n.dataset.full; return; }
    n.dataset.full = full; if (n.textContent !== full) n.textContent = full;
    if (!n.getClientRects().length) return;
    const r = document.createRange(); r.selectNodeContents(n); const tops = new Set([...r.getClientRects()].map(x => Math.round(x.top)));
    if (tops.size > 1) n.textContent = short; });
}
function fitPaint(root){
  fitNames(root); fitFilt(root); ptsFit();
  (root || document).querySelectorAll('.vs > .vone').forEach(sm => { const vs = sm.parentNode, pl = sm.querySelector('.pline'); if (!pl) return;
    vs.classList.remove('noit', 'noown', 'noint', 'cut', 'clip', 'two'); pl.classList.remove('nowith', 'nostr', 'stack', 'stackp', 'split', 'noacc');
    if (!vs.getClientRects().length) return;
    const over = () => vs.scrollWidth > vs.clientWidth + 1, int = !!pl.querySelector('.pover + .ptsname');
    if (pl.querySelector('.pover + .ptsname .ptsp')) { for (const step of [() => { if (pl.classList.contains('pfit')) pl.classList.add('noacc'); }, () => { if (vs.querySelector('.vsi')) vs.classList.add('noit'); }, () => { if (vs.querySelector('.vbsep')) vs.classList.add('noown'); }, () => vs.classList.add('two')]) { if (!over()) break; step(); } }
    else {
    const steps = [() => { if (pl.classList.contains('pfit')) pl.classList.add('noacc'); }, () => { if (pl.querySelector('.pwith')) pl.classList.add('nowith'); },
      () => { if (vs.querySelector('.vsi')) vs.classList.add('noit'); }, () => { if (vs.querySelector('.vbsep')) vs.classList.add('noown'); },
      () => { if (pl.querySelector('.pstr')) pl.classList.add('nostr'); }, () => { if (pl.querySelector('.pacc')) pl.classList.add('noacc'); }, () => { if (int) vs.classList.add('noint'); }, () => vs.classList.add('clip')];
    for (const step of steps) { if (!over()) break; step(); }
    if (!vs.classList.contains('clip')) [[pl, 'noacc'], [pl, 'nostr'], [pl, 'nowith'], [vs, 'noown'], [vs, 'noit']].forEach(([el, k]) => { if (!el.classList.contains(k)) return; el.classList.remove(k); if (over()) el.classList.add(k); });
    vs.classList.toggle('cut', vs.classList.contains('noint') || vs.classList.contains('clip') || (pl.classList.contains('noacc') && !pl.classList.contains('pfit')));
    }
    const card = vs.closest('.veh'), pd = card && card.querySelector('.vbody > .pdup'), cut = vs.classList.contains('cut');
    if (pd && !cut) { vs._pd = {n: pd, at: pd.nextSibling, in: pd.parentNode}; pd.remove(); }
    else if (!pd && cut && vs._pd && vs._pd.in.isConnected) { const k = vs._pd; k.in.insertBefore(k.n, k.at && k.at.parentNode === k.in ? k.at : null); }
  });
  (root || document).querySelectorAll('.vs').forEach(vs => { if (!vs.querySelector(':scope > .agp') || vs.querySelector(':scope > .vone')) return; vs.classList.remove('noown'); if (vs.getClientRects().length && vs.scrollWidth > vs.clientWidth + 1) vs.classList.add('noown'); });
  (root || document).querySelectorAll('.gfine').forEach(f => {
    const full = f.dataset.full || (f.dataset.full = f.textContent), i = full.indexOf('. ');
    f.textContent = full; const r = document.createRange(); r.selectNodeContents(f);
    if (i > 0 && new Set([...r.getClientRects()].map(q => Math.round(q.top))).size > 1) f.textContent = full.slice(0, i + 1);
  });
  (root || document).querySelectorAll('.gdc .vn, .gswap .vn').forEach(vn => {
    const full = vn.dataset.full || (vn.dataset.full = vn.textContent), m = /^(.* porsche 911) turbo$/.exec(full); if (!m) return;
    vn.textContent = full; const r = document.createRange(); r.selectNodeContents(vn);
    if (new Set([...r.getClientRects()].map(q => Math.round(q.top))).size > 1) vn.textContent = m[1];
  });
  (root || document).querySelectorAll('.pline').forEach(pl => {
    if (pl.closest('.vone') && !pl.closest('.vs.two')) return;
    const pn = pl.querySelector('.ptsname'); if (!pn || !(pl.querySelector('.pwith') || pl.querySelector('.pstr'))) return;
    pl.classList.remove('nowith', 'nostr', 'stack', 'stackp', 'split', 'noacc');
    const wraps = () => pl.getBoundingClientRect().height > pn.getBoundingClientRect().height * 1.6;
    if (!wraps()) return;
    if (pl.classList.contains('pfit')) { pl.classList.add('noacc'); if (!wraps()) return; }
    if (pl.querySelector('.ptsp')) {
      const kids = [...pl.children].filter(e => e.classList.contains('ptsname')), sn = pl.querySelector('.pwith:not(.pover) + .ptsname'), inn = pl.querySelector('.pover + .ptsname');
      if (sn && inn && kids[0] !== sn) {
        const a = kids[0].getBoundingClientRect(), b = sn.getBoundingClientRect(), one = inn.getBoundingClientRect().height * 1.6;
        if (Math.abs(a.top - b.top) < 2 && a.height < one && b.height < one) { pl.classList.add('split', 'stackp'); return; }
      }
      pl.classList.add('nowith', 'stack', 'stackp'); return;
    }
    pl.classList.add('nowith');
    if (!wraps()) return; pl.classList.add('nostr');
    if (wraps()) { pl.classList.add('stack'); pl.classList.remove('nostr'); }
  });
}
const SAMPLE_FOR = dict({capress: '1234', njanimal: '1234'});
const sampleFor = style => SAMPLE_FOR[style] || 'SAMPLE';
const PLATE_RIGHT = ['okmonarch', 'txblack'], PLATE_SHAPED = [];
const YEAR_FILL = .8;
const TRIM_OK = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('text-box', 'trim-both cap alphabetic');
function plateLabels(root){
  (root || document).querySelectorAll('.plate[role="button"]').forEach(p => {
    const w = p.dataset.lab == null ? (p.dataset.lab = p.getAttribute('aria-label') || '') : p.dataset.lab;
    const t = [...p.querySelectorAll('small, b')].map(x => x.textContent).join(' ').replace(/\s+/g, ' ').trim().toLowerCase();
    p.setAttribute('aria-label', t ? t + ', ' + w : w);
  });
}
function fitUnits(root){
  const u = (root || document).querySelector('.unit .usl'); if (!u) return;
  try { const c = fitPlates.cv || (fitPlates.cv = document.createElement('canvas').getContext('2d')), cs = getComputedStyle(u); c.font = `${cs.fontWeight} 400px ${cs.fontFamily}`;
    const mid = t => { const m = c.measureText(t); return (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2; }, d = (mid('/') - mid('0')) / 400;
    document.documentElement.style.setProperty('--usl', d.toFixed(4) + 'em'); } catch (e) {} }
function fitPlates(root){
  plateLabels(root); fitUnits(root);
  if (typeof ptsSnap === 'function') ptsSnap(root && root.querySelectorAll ? root : document);
  fitPaint(root);
  (root || document).querySelectorAll('.plate b').forEach(b => {   
    b.style.removeProperty('--px'); b.style.removeProperty('--hx');
    const cs = getComputedStyle(b), sh = PLATE_RIGHT.some(c => b.parentElement.classList.contains(c));
    const pc = PLATE_SHAPED.some(c => b.parentElement.classList.contains(c)) ? getComputedStyle(b.parentElement) : null, shape = pc ? (parseFloat(pc.paddingLeft) || 0) + (parseFloat(pc.paddingRight) || 0) : 0;
    b.style.wordSpacing = '';
    if (!sh && !pc) {
      const pl = b.parentElement, pcs = getComputedStyle(pl), pad = parseFloat(pcs.getPropertyValue('--side')) || parseFloat(pcs.paddingTop) || 0, t = b.textContent.trim();
      const rg = document.createRange(); rg.selectNodeContents(b); const bw = rg.getBoundingClientRect().width;
      let inkW = bw; try { const cv = fitPlates.cv || (fitPlates.cv = document.createElement('canvas').getContext('2d')); cv.font = `${cs.fontWeight} 400px ${cs.fontFamily}`; const q = parseFloat(cs.fontSize) / 400;
        const a = cv.measureText(t[0] || ' '), z = cv.measureText(t.slice(-1) || ' '); inkW = bw + a.actualBoundingBoxLeft * q - (z.width - z.actualBoundingBoxRight) * q;
        const room = pl.clientWidth - 2 * pad - (parseFloat(cs.marginLeft) || 0), n = (t.match(/[ \u00a0]/g) || []).length;
        if (inkW > room && room > 0) { const sw = cv.measureText(' ').width * q, cut = Math.min(inkW - room, n * sw * .6);
          if (cut > 0) b.style.wordSpacing = (-cut / n).toFixed(2) + 'px';
          if (inkW - cut > room) b.style.setProperty('--px', (room / (inkW - cut)).toFixed(3)); } } catch (e) {}
    } else {
    const room = b.parentElement.clientWidth - shape - (sh ? 0 : 6) - (parseFloat(cs.marginLeft) || 0) - (sh ? parseFloat(cs.paddingRight) || 0 : 0);
    const w = sh ? (() => { const r = document.createRange(); r.selectNodeContents(b); return r.getBoundingClientRect().width; })() : b.scrollWidth;
    if (w > room && room > 0) b.style.setProperty('--px', (room / w).toFixed(3));
    }
    const pl = b.parentElement; b.style.left = '';
    if (pl.classList.contains('st-montana')) { const r = document.createRange(); r.selectNodeContents(b); if (r.getBoundingClientRect().right > pl.getBoundingClientRect().left + pl.clientLeft + pl.clientWidth + .01) b.style.left = '0'; }
  });
  (root || document).querySelectorAll('.plate:not(.camoto)').forEach(p => { const sm = p.querySelector('small'), b = p.querySelector('b'); if (p.dataset.cmE0 == null && !(sm && (sm.style.fontSize || sm.style.marginRight)) && !(b && b.style.getPropertyValue('--ly'))) return;
    delete p.dataset.cmE0; if (sm) { sm.style.fontSize = ''; sm.style.marginRight = ''; } if (b) b.style.removeProperty('--ly'); });
  (root || document).querySelectorAll('.plate.camoto').forEach(p => {
    const sm = p.querySelector('small'), b = p.querySelector('b'), mo = p.querySelector('.cmmo'), nm = p.querySelector('.crnm'), y = p.querySelector('.cmyr'); if (!sm || !b || !mo || !nm || !y) return;
    sm.style.fontSize = ''; b.style.removeProperty('--ly'); delete p.dataset.cmE0;
    const t = b.firstChild && b.firstChild.nodeType === 3 ? b.firstChild : null, k = t ? t.textContent.search(/\S/) : -1; if (k < 0) return;
    const cv = fitPlates.cv || (fitPlates.cv = document.createElement('canvas').getContext('2d')), rc = el => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); };
    const room = (el, ch) => { try { const cs = getComputedStyle(el); cv.font = `${cs.fontWeight} 400px ${cs.fontFamily}`; const m = cv.measureText(ch), q = parseFloat(cs.fontSize) / 400; return [-m.actualBoundingBoxLeft * q, (m.width - m.actualBoundingBoxRight) * q]; } catch (e) { return [0, 0]; } };
    const f = document.createRange(); f.setStart(t, k); f.setEnd(t, k + 1);
    const px = parseFloat(b.style.getPropertyValue('--px')) || 1, txt = t.textContent.trim();
    const nl = f.getBoundingClientRect().left + room(b, txt[0])[0] * px, nr = rc(b).right - room(b, txt.slice(-1))[1] * px;
    const mr = rc(mo), cr = rc(nm), lN = room(mo, mo.textContent.trim()[0])[0], rV = room(mo, mo.textContent.trim().slice(-1))[1], lC = room(nm, nm.textContent.trim()[0])[0], rL = room(nm, nm.textContent.trim().slice(-1))[1];
    const e0 = parseFloat(getComputedStyle(nm).fontSize), line = (mr.width - lN - rV) + y.getBoundingClientRect().width + (cr.width - lC - rL) + 2 * .4 * e0, W = nr - nl;
    if (!(line > 0) || !(W > line)) return;
    sm.style.fontSize = (e0 * W / line).toFixed(3) + 'px'; p.dataset.cmE0 = e0;
  });
  (root || document).querySelectorAll('.plate.camoto').forEach(p => {
    const sm = p.querySelector('small'), b = p.querySelector('b'); if (!sm || !b) return; sm.style.marginRight = '';
    const end = el => { const r = document.createRange(); r.selectNodeContents(el); const q = [...r.getClientRects()].filter(x => x.width > 0); return q.length ? Math.max(...q.map(x => x.right)) : null; };
    const txt = b.textContent.trim(), eb = end(b), es = end(sm); if (!txt || eb == null || es == null) return;
    const side = (el, ch) => { try { const c = fitPlates.cv || (fitPlates.cv = document.createElement('canvas').getContext('2d')), cs = getComputedStyle(el); c.font = `${cs.fontWeight} 400px ${cs.fontFamily}`; const m = c.measureText(ch); return (m.width - m.actualBoundingBoxRight) * parseFloat(cs.fontSize) / 400; } catch (e) { return 0; } };
    const px = parseFloat(b.style.getPropertyValue('--px')) || 1, d = (es - side(sm, (sm.querySelector('.crnm') || sm).textContent.trim().slice(-1))) - (eb - side(b, txt.slice(-1)) * px);
    sm.style.marginRight = (parseFloat(getComputedStyle(sm).marginRight) || 0) + d + 'px';
  });
  (root || document).querySelectorAll('.plate .cmyr').forEach(y => {
    const pl = y.closest('.plate'), i = y.querySelector('i'), nm = pl.querySelector('.crnm'), mo = pl.querySelector('.crmo, .cmmo'); if (!nm || !i) return;
    [y, i, mo].forEach(e => { if (e) e.style.transform = ''; });
    const rw = el => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); };
    i.style.fontSize = ''; if (pl.classList.contains('camoto')) { const fs = parseFloat(getComputedStyle(i).fontSize), w = rw(i).width, yw = y.getBoundingClientRect().width; if (w > 0 && yw > 0) i.style.fontSize = (fs * YEAR_FILL * yw / w).toFixed(2) + 'px'; }
    const tg = pl.querySelector('.cmtag'), b = pl.querySelector('b'), sm = pl.querySelector('small');
    if (tg && mo && b) { tg.style.gap = tg.style.marginRight = mo.style.marginRight = '';
      const t = b.firstChild && b.firstChild.nodeType === 3 ? b.firstChild : null, k = t ? t.textContent.search(/\S/) : -1, f = k >= 0 ? document.createRange() : null;
      if (f) { f.setStart(t, k); f.setEnd(t, k + 1); }
      const fr = f && f.getBoundingClientRect(), em = parseFloat(getComputedStyle(nm).fontSize), g0 = parseFloat(getComputedStyle(tg).columnGap) || 0, mr = rw(mo), nr = rw(nm), sw = y.getBoundingClientRect().width;
      const room = (el, ch) => { try { const c = fitPlates.cv, cs = getComputedStyle(el); c.font = `${cs.fontWeight} 400px ${cs.fontFamily}`; const m = c.measureText(ch), q = parseFloat(cs.fontSize) / 400; return [-m.actualBoundingBoxLeft * q, (m.width - m.actualBoundingBoxRight) * q]; } catch (e) { return [0, 0]; } };
      if (fr && fr.width > 0) { const mt = mo.textContent.trim(), ct = nm.textContent.trim(), px = parseFloat(b.style.getPropertyValue('--px')) || 1;
        const lN = room(mo, mt[0])[0], rV = room(mo, mt.slice(-1))[1], lC = room(nm, ct[0])[0], rL = room(nm, ct.slice(-1))[1], lS = room(b, t.textContent[k])[0] * px;
        const R = nr.right - rL, T = fr.left + lS, inks = (mr.width - lN - rV) + sw + (nr.width - lC - rL), need = (R - T - inks) / 2, G = Math.max(g0, need);
        mo.style.marginRight = (G - rV).toFixed(2) + 'px'; tg.style.gap = '0px'; tg.style.marginRight = (G - lC).toFixed(2) + 'px';
        if (need < g0 && sm) sm.style.marginRight = ((parseFloat(getComputedStyle(sm).marginRight) || 0) - (g0 - need)).toFixed(2) + 'px';
      } }
    if (mo && mo.classList.contains('crmo') && !pl.classList.contains('coregistration')) {
      mo.style.fontSize = ''; const cs = getComputedStyle(mo), fs = parseFloat(cs.fontSize), c = fitPlates.cv || (fitPlates.cv = document.createElement('canvas').getContext('2d')); c.font = `${cs.fontWeight} 400px ${cs.fontFamily}`;
      const wide = Math.max(...MONS.map(t => c.measureText(t).width)) * fs / 400, room = nm.getBoundingClientRect().left - mo.getBoundingClientRect().left - .4 * parseFloat(getComputedStyle(nm).fontSize);
      mo.style.removeProperty('--mp'); let fit = wide > room && room > 0 ? room : wide; if (y && !pl.classList.contains('california') && !pl.classList.contains('capress') && !pl.classList.contains('camoto')) {
        const sw = y.getBoundingClientRect().width - 2 * (parseFloat(getComputedStyle(mo, '::before').right) * -1 || 0); if (sw > 0 && sw < fit) fit = sw; }
      if (fit < wide) mo.style.fontSize = (fs * fit / wide).toFixed(2) + 'px'; }
    const ink = el => { try { const pr = document.createElement('span');
      if (TRIM_OK) { pr.style.cssText = 'display:inline-block;width:0;overflow:visible;text-box:trim-both cap alphabetic;vertical-align:baseline'; pr.textContent = 'H'; el.append(pr); const r = pr.getBoundingClientRect(); pr.remove(); return (r.top + r.bottom) / 2; }
      pr.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'; el.append(pr); const base = pr.getBoundingClientRect().top; pr.remove();
      const c = fitPlates.cv || (fitPlates.cv = document.createElement('canvas').getContext('2d')), cs = getComputedStyle(el); c.font = `${cs.fontWeight} 400px ${cs.fontFamily}`; const m = c.measureText('H');
      return base - m.actualBoundingBoxAscent / 2 * parseFloat(cs.fontSize) / 400; } catch (e) { return null; } };
    const foot = el => { const pr = document.createElement('span'); pr.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'; el.append(pr); const t = pr.getBoundingClientRect().top; pr.remove(); return t; };
    const baseOf = el => { try { if (!TRIM_OK) return null; const r = rw(el); if (!(r.height > 0)) return null;
      const c = document.createElement('span'); c.style.cssText = 'all:unset;display:block;position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap;line-height:1;text-box:trim-both cap alphabetic'; c.textContent = 'H';
      el.parentElement.append(c); const a = c.getBoundingClientRect().bottom - rw(c).top; c.remove(); return a > 0 ? r.top + a : null; } catch (e) { return null; } };
    const n = ink(nm), d = ink(i), yr = y.getBoundingClientRect(); if (n == null || d == null) return;
    let dx = 0, mdx = 0, base = null, yc = null; if (!pl.classList.contains('camoto')) { base = baseOf(nm); if (base == null) base = foot(nm); }
    if (base != null && pl.classList.contains('big') && !pl.classList.contains('coregistration')) base += yr.height / 14;
    if (base != null) { const cs = getComputedStyle(nm.parentElement), tf = cs.transform && cs.transform !== 'none' ? new DOMMatrix(cs.transform).m42 : 0; base -= (cs.position === 'relative' ? parseFloat(cs.top) || 0 : 0) + tf; }
    if (pl.classList.contains('coregistration')) { const pb = pl.getBoundingClientRect(), il = pb.left + pl.clientLeft, ir = il + pl.clientWidth, dy = n - (yr.top + yr.height / 2), below = pb.top + pl.clientTop + pl.clientHeight - (yr.bottom + dy);
      dx = (ir - yr.right) - below; if (mo) mdx = below - (mo.getBoundingClientRect().left - il);
      y.style.transform = `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px)`; }
    else if (base != null) { const pb = pl.getBoundingClientRect(), it = pb.top + pl.clientTop, il = pb.left + pl.clientLeft, ir = il + pl.clientWidth, above = yr.top - (yr.bottom - base) - it;
      dx = (ir - yr.right) - above; let up = 0;
      const em = parseFloat(getComputedStyle(nm).fontSize), ri = Math.max(0, (parseFloat(getComputedStyle(pl).borderTopRightRadius) || 0) - pl.clientLeft), floor = ri * (1 - Math.SQRT1_2);
      const want = -((yr.left + dx) - rw(nm).right); if (want > 0) { up = Math.max(0, Math.min(want, above - floor)); dx += up + Math.max(0, Math.min(1, ir - (yr.right + dx + up))); }
      else if (want > -1) dx += Math.max(0, Math.min(1 + want, ir - (yr.right + dx)));
      if (mo) mdx = (above - up) - (mo.getBoundingClientRect().left - il);
      y.style.transform = `translate(${dx.toFixed(2)}px, ${(base - yr.bottom - up).toFixed(2)}px)`; yc = base - up - yr.height / 2; }
    else y.style.transform = `translateY(${(n - (yr.top + yr.height / 2)).toFixed(2)}px)`;
    if (!TRIM_OK) i.style.transform = `translateY(${(yr.top + yr.height / 2 - d).toFixed(2)}px)`;
    if (mo) { mo.style.removeProperty('--mp'); const dark = !pl.classList.contains('california') && !pl.classList.contains('capress') && yc != null, m0 = mo.getBoundingClientRect(),
      own = dark && TRIM_OK && mo.hasAttribute('data-m') && !pl.classList.contains('coregistration'), q = own ? (m0.top + m0.bottom) / 2 : ink(mo);
      if (q != null) { const mr = m0; let pad = dark ? Math.max(0, (yr.width - mr.width) / 2) : 0;
      let tx = mdx + pad; if (dark) { const nr = rw(nm), gap = (yr.left + dx) - nr.right, pb = pl.getBoundingClientRect(), il = pb.left + pl.clientLeft, ri = Math.max(0, (parseFloat(getComputedStyle(pl).borderTopLeftRadius) || 0) - pl.clientLeft);
        if (gap > 0) { const mg = pl.classList.contains('big') ? gap : Math.max(gap, 2), lim = il + ri * (1 - Math.SQRT1_2), fit = (nr.left - mg - lim - mr.width) / 2; if (fit < pad) pad = Math.max(fit, Math.min(pad, pl.classList.contains('big') ? 2 : 1));
          tx = Math.max(lim - (mr.left - pad), nr.left - mg - (mr.right + pad)); } mo.style.setProperty('--mp', pad.toFixed(2) + 'px'); }
      if (own) mo.style.removeProperty('--my'); else mo.style.setProperty('--my', (q - mr.top).toFixed(2) + 'px'); mo.style.transform = `translate(${tx.toFixed(2)}px, ${((dark ? yc : n) - q).toFixed(2)}px)`; } }
    const dpr = window.devicePixelRatio || 1; if (dpr < 2 && !pl.classList.contains('camoto')) { const t = y.getBoundingClientRect().top + window.scrollY, sn = Math.round(t * dpr) / dpr - t;
      if (Math.abs(sn) > .01) { y.style.transform += ` translateY(${sn.toFixed(3)}px)`; if (mo && mo.classList.contains('crmo') && mo.style.transform) mo.style.transform += ` translateY(${sn.toFixed(3)}px)`; } }
  });
  (root || document).querySelectorAll('.plate .wtag').forEach(tg => { tg.style.transform = '';
    const nm = tg.parentElement.querySelector('.crnm'); if (!nm) return; const r = document.createRange(); r.selectNodeContents(nm);
    tg.style.removeProperty('--wh'); const big = !!tg.closest('.plate.big'); if (!big) { const cp = document.createElement('span'); cp.textContent = 'H'; cp.style.cssText = 'display:inline-block;line-height:1;text-box:trim-both cap alphabetic'; nm.append(cp); const ch = cp.offsetHeight ? cp.getBoundingClientRect().height : 0, fs = parseFloat(getComputedStyle(nm).fontSize); cp.remove(); if (ch > 0 && ch < fs * .9) { const w0 = tg.getBoundingClientRect(), rm = w0.right - r.getBoundingClientRect().right - .2 * fs, sc = w0.width > 0 && rm > 0 && rm < w0.width ? rm / w0.width : 1; tg.style.setProperty('--wh', (ch / sc).toFixed(2) + 'px'); } }
    const tr = tg.getBoundingClientRect(), room = tr.right - r.getBoundingClientRect().right - .2 * parseFloat(getComputedStyle(nm).fontSize);
    const pr = document.createElement('span'); pr.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'; nm.append(pr); const base = pr.getBoundingClientRect().top; pr.remove();
    tg.style.transform = `translateY(${(base - tr.bottom + (big ? tr.height / 14 : 0)).toFixed(2)}px)` + (tr.width > 0 && room > 0 && room < tr.width ? ` scale(${(room / tr.width).toFixed(4)})` : ''); });
  (root || document).querySelectorAll('.plate.camoto').forEach(p => {
    const b = p.querySelector('b'), sm = p.querySelector('small'), y = p.querySelector('.cmyr'), nm = p.querySelector('.crnm'); if (!b) return; b.style.removeProperty('--ly');
    const e0 = parseFloat(p.dataset.cmE0); if (!(e0 > 0) || !sm || !y || !nm) return;
    const e = parseFloat(getComputedStyle(nm).fontSize), h = sm.getBoundingClientRect();
    const ty = parseFloat((/-?[\d.]+/.exec(y.style.transform) || [0])[0]) || 0;
    if (e > e0) b.style.setProperty('--ly', ((1 - e0 / e) * ((y.getBoundingClientRect().bottom - ty - h.top) - h.height / 2)).toFixed(2) + 'px');
  });
}
const STATE_LOOKS = ['washington', 'alaska', 'connecticut', 'delaware', 'kentucky', 'louisiana', 'maine', 'massachusetts', 'michigan', 'new jersey', 'new mexico', 'rhode island', 'tennessee', 'texas', 'vermont', 'virginia', 'west virginia', 'colorado', 'district of columbia', 'georgia', 'illinois', 'kansas', 'maryland', 'mississippi', 'north carolina', 'pennsylvania', 'south carolina', 'alabama', 'arizona', 'arkansas', 'hawaii', 'idaho', 'indiana', 'iowa', 'minnesota', 'missouri', 'nebraska', 'nevada', 'new hampshire', 'new york', 'north dakota', 'ohio', 'oregon', 'south dakota', 'utah', 'wisconsin', 'wyoming', 'montana', 'alberta', 'british columbia', 'manitoba', 'new brunswick', 'newfoundland and labrador', 'northwest territories', 'nova scotia', 'nunavut', 'ontario', 'prince edward island', 'quebec', 'saskatchewan', 'yukon'];
const PLATE_SEP = dict({'st-alaska': 'akflag', 'st-new-mexico': 'zia', 'st-georgia': 'peach', 'st-mississippi': 'magnolia', 'mdshield': 'mdflag', 'st-district-of-columbia': 'dcflag', 'st-oregon': 'fir', 'st-alberta': 'rose', 'okstar': 'okstar'});
const starify = h => String(h).replace(/ (?![^<]*>)/g, '\u00a0').replace(/★/g, '<i class="pstar" aria-label="star"></i>');
const plateNum = (txt, cls) => starify(plateNum0(txt, cls));
const STACKED = dict({njanimal: 'IM'});
const PLATE_NUMS = [
  (t, cls) => { const k = Object.keys(STACKED).find(x => new RegExp('\\b' + x + '\\b').test(cls)); if (!k) return null; const [a, b] = STACKED[k];
    return `<span class="nib"><span class="ni" aria-label="${a}${b}"><span>${a}</span><span>${b}</span></span></span>${esc(t.replace(new RegExp('^\\s*' + a + '\\s*' + b + '\\s*', 'i'), ''))}`; },
  (t, cls) => /\bcapress\b/.test(cls) ? `<i class="ppl" aria-label="PP"></i>${esc(t.replace(/^\s*pp\s*/i, ''))}` : null,
  (t, cls) => { const m = /\bcalifornia\b/.test(cls) && /^(★ +)([^ ].*)$/.exec(t); return m ? `<span class="far">${m[1]}</span>${esc(m[2])}` : null; }
];
const plateNum0 = (txt, cls) => {
  const t = String(txt || '');
  for (const f of PLATE_NUMS) { const h = f(t, cls || ''); if (h != null) return h; }
  const sep = Object.keys(PLATE_SEP).find(k => new RegExp('\\b' + k + '\\b').test(cls || ''));
  if (sep) { const u = t.replace(/\s+/g, ''); return (u.length === 6 || u.length === 7) && !/★/.test(u) ? `${esc(u.slice(0, 3))}<i class="psep ${PLATE_SEP[sep]}" aria-hidden="true"></i>${esc(u.slice(3))}` : esc(t) || '&nbsp;'; }
  if (/\bst-washington\b/.test(cls || '') && t.includes('-')) return esc(t).replace(/-/g, '<span class="pdash">-</span>');
  return esc(t) || '&nbsp;';
};
const STATE_OWN = dict({california: 'california', florida: 'florida', oklahoma: 'okstar'});
const STYLE_CLS = dict({caregistration: 'california caregistration', coregistration: 'st-colorado coregistration', coadopt: 'st-colorado cotop coadopt', coski: 'st-colorado cotop coski', ondealer: 'st-ontario ondealer', camoto: 'camoto mc', riwave: 'st-rhode-island riwave', nv2001: 'st-nevada nv2001', nvtahoe: 'st-nevada nvtahoe', mdshield: 'st-maryland mdshield', inblackout: 'st-indiana inblackout', txblackout: 'st-texas txblackout', vascenic: 'st-virginia vascenic',
  scblackout: 'st-scpalmetto scblackout', njanimal: 'st-new-jersey njanimal', cogreen: 'st-colorado cogreen', nmturq: 'st-new-mexico nmturq', deblack: 'blackout', miblack: 'blackout', utblack: 'blackout',
  ohpride: 'st-ohpride', albeach: 'st-albeach', pakeystone: 'st-pakeystone', scpalmetto: 'st-scpalmetto', scliberty: 'st-scliberty', abrose: 'st-abrose',
  cohorseless: 'st-colorado cotop cohorseless', mtvintage: 'st-montana mtvintage', rielectric: 'st-rhode-island rielectric', vablack: 'blackout', wypioneer: 'blackout'});
const plateCls = (style, st) => STYLE_CLS[style] ? STYLE_CLS[style] : style && style !== 'standard' ? style : STATE_OWN[st] || (STATE_LOOKS.includes(st) ? 'st-' + st.replace(/ /g, '-') : '');
const YEAR_TAGS = ['#2499e1', '#deb828', '#e54e48', '#1daa7e', '#dd7e23'];
const MONS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const regTag = v => { const t = v && v.regTag, d = new Date(); return t ? [MONS[+t.slice(5, 7) - 1], +t.slice(0, 4)] : v && v.sample ? [MONS[d.getMonth()], d.getFullYear()] : null; };
const OLD_TAGS = {1990: '#4ea26b'};
const yearTag = yr => OLD_TAGS[yr] ? `<span class="cmyr" style="background:${OLD_TAGS[yr]}"><i class="cmold"><u>CA</u><b>${String(yr).slice(-2)}</b></i></span>` : `<span class="cmyr" style="background:${YEAR_TAGS[((yr - 2024) % 5 + 5) % 5]}"><i>${yr}</i></span>`;
const WA_MONTHS = ['#1c1b19', '#0364cc', '#dc2e2e', '#008274'], WA_YEARS = ['#fff', '#0364cc', '#dc2e2e', '#008274', '#1c1b19'];
const CO_YEAR_TAGS = [YEAR_TAGS[3], YEAR_TAGS[4], YEAR_TAGS[1], YEAR_TAGS[2]];
const coYearTag = yr => `<span class="cmyr" style="background:${CO_YEAR_TAGS[((yr - 2024) % 4 + 4) % 4]}"><i>${String(yr).slice(-2)}</i></span>`;
const plateTop = (st, pc, v) => {
  const name = `<span class="crnm">${esc(plateState(st, pc))}</span>`;
  if (/\bcamoto\b/.test(pc || '')) { const rt = regTag(v); if (!rt) return name; const [m, y] = rt; return `<span class="cmtag" aria-hidden="true"><span class="cmmo">${m}</span>${yearTag(y)}</span>${name}`; }
  if (st === 'california' && (/\bcaregistration\b/.test(pc || '') ? regTag(v) : /(^| )(california|cablue|cablack|cagolden|cawhale|caolympic|capress)( |$)/.test(pc || '') && v && v.regTag)) { const [m, y] = regTag(v); return `<span class="crmo" aria-hidden="true" data-m="${m}">${m}</span>${name}<span class="crtag" aria-hidden="true">${yearTag(y)}</span>`; }
  if (st === 'colorado' && /\bcoregistration\b/.test(pc || '') && regTag(v)) { const [m, y] = regTag(v); return `<span class="crmo" aria-hidden="true">${MONS.indexOf(m) + 1}</span>${name}<span class="crtag" aria-hidden="true">${coYearTag(y)}</span>`; }
  if (st === 'washington' && /(^| )st-washington( |$)/.test(pc || '') && v && v.regTag) { const [m, y] = regTag(v), mo = MONS.indexOf(m), yc = WA_YEARS[((y - 2020) % 5 + 5) % 5];
    return `${name}<span class="wtag" aria-hidden="true"><span class="wmo" style="background:${WA_MONTHS[Math.floor(mo / 3)]};color:#fff"><i>${mo + 1}</i></span><span class="wyr" style="background:${yc};color:${yc === '#fff' ? '#1c1b19' : '#fff'}"><i>${y}</i></span></span>`; }
  return esc(plateState(st, pc));
};
const PLATE_FADE = 250;
const plateAway = dict({});
const plateIsHidden = v => v.id in plateAway ? plateAway[v.id] : v.plateStyle === 'hidden';
function plateHide(v, el, hide){
  plateAway[v.id] = hide;
  if (!hide && el.matches(':hover')) { plateRest(v.id); el.style.transition = 'none'; el.classList.add('nohov'); el.offsetWidth; el.style.transition = ''; }
  el.classList.toggle('hid', hide);
  setTimeout(() => { delete plateAway[v.id]; gOp({kind: 'vehicle', id: v.id, fields: hide ? {plate_style: 'hidden', reg_tag: null} : {plate_style: ''}}); }, PLATE_FADE);
}
let plateQuiet = null;
function plateRest(id){ plateQuiet = id; addEventListener('pointermove', plateRestEnd, true); document.documentElement.addEventListener('mouseleave', plateRestEnd); }
function plateRestEnd(e){
  const p = e.target.closest && e.target.closest('.plate.blank'); if (p && p.dataset.car === plateQuiet) return;
  plateQuiet = null; removeEventListener('pointermove', plateRestEnd, true); document.documentElement.removeEventListener('mouseleave', plateRestEnd); document.querySelectorAll('.plate.nohov').forEach(x => x.classList.remove('nohov'));
}
function plateHTML(v, own, place){
  if (v.euro && v.plate) return `<span class="plate euro"><span class="cps"> · </span><small>${esc(v.euro)}</small><span class="cps"> </span><b>${plateNum(v.plate, 'euro')}</b></span>`;
  const tap = own ? ` data-act="plate" data-car="${esc(v.id)}" role="button" tabindex="0" aria-label="license plate"` : place ? ` data-act="dplate" data-k="${esc(place)}" role="button" tabindex="0" aria-label="where this vehicle is"` : '';
  if (v.plate && v.state) { const pc = plateCls(PLATE_STYLES.includes(v.plateStyle) ? v.plateStyle : '', v.state);
    return `<span class="plate ${pc} ${v.plate.replace(/\s/g, '').length >= 8 ? 'p8' : ''}"${tap}><span class="cps"> · </span><small>${plateTop(v.state, pc, v)}</small><span class="cps"> </span><b>${plateNum(v.plate, pc)}</b></span>`; }
  return own ? `<span class="plate blank ${plateSel === v.id ? 'sel' : ''}${plateIsHidden(v) ? ' hid' : ''}${plateQuiet === v.id ? ' nohov' : ''}"${tap}>${PLUS}</span>` : '';
}
const RENEW = dict({
  alabama: "https://www.revenue.alabama.gov/motor-vehicle/vehicle-licensing-offices/",
  alaska: "https://dmv.alaska.gov/vehicle-services/renew-vehicle-registration/",
  arizona: "https://azdot.gov/mvd/services/vehicle-renewal-services",
  arkansas: "https://www.arstar.arkansas.gov/",
  california: "https://www.dmv.ca.gov/portal/vehicle-registration/vehicle-registration-renewal/",
  colorado: "https://dmv.colorado.gov/renew-vehicle-registration",
  connecticut: "https://portal.ct.gov/dmv/vehicle-services/renew-vehicle-registration",
  delaware: "https://dmv.de.gov/mydmv.ejs",
  "district of columbia": "https://dmv.dc.gov/service/vehicle-registration-renewals",
  florida: "https://mydmvportal.flhsmv.gov/Home/en/ExpressRenew/Landing",
  georgia: "https://dor.georgia.gov/motor-vehicles/vehicle-registration-license-plates/renew-vehicle-registration",
  hawaii: "https://portal.ehawaii.gov/residents/transportation-and-vehicles/",
  idaho: "https://itd.idaho.gov/dmv/registrations-plates-titles/",
  illinois: "https://apps.ilsos.gov/LicenseRenewal/",
  indiana: "https://www.in.gov/bmv/registration-plates/vehicle-registrations/",
  iowa: "https://iowadot.gov/registration-plates",
  kansas: "https://ikan.ks.gov/",
  kentucky: "https://drive.ky.gov/Pages/Online-Registration-Renewal.aspx",
  louisiana: "https://expresslane.la.gov/vehicleregistration",
  maine: "https://apps1.web.maine.gov/online/bmv/rapid-renewal/",
  maryland: "https://mva.maryland.gov/title-registration/renew-registration",
  massachusetts: "https://www.mass.gov/how-to/renew-your-vehicle-or-trailer-registration",
  michigan: "https://michigan.gov/sos/all-services/tab-and-plate-renewal",
  minnesota: "https://dps.mn.gov/divisions/dvs/vehicle/vehicle-registration/vehicle-registration-renewal",
  mississippi: "https://www.dor.ms.gov/motor-vehicle/motor-vehicle-online-tag-renewal",
  missouri: "https://dor.mo.gov/motor-vehicle/plates/renewal.html",
  montana: "https://cars.dojmt.gov/app/_/",
  nebraska: "https://dmv.nebraska.gov/dvr/reg/vehicle-registration",
  nevada: "https://dmv.nv.gov/regrenewal.htm",
  "new hampshire": "https://dmv.nh.gov/vehicles-boats-or-titles/registration-renewal",
  "new jersey": "https://www.nj.gov/mvc/vehicles/regrenew.htm",
  "new mexico": "https://www.mvd.newmexico.gov/vehicles/vehicle-registration/renew-a-vehicle-registration/",
  "new york": "https://dmv.ny.gov/registration/renew-registration",
  "north carolina": "https://www.ncdot.gov/dmv/offices-services/online/Pages/my-ncdmv-registration-renewal.aspx",
  "north dakota": "https://apps.nd.gov/dot/mv/mvrenewal/renewal.htm",
  ohio: "https://bmvonline.dps.ohio.gov/bmvonline/oplates",
  oklahoma: "https://navigate.ok.gov/web/?Link=VehicleRenewal",
  oregon: "https://www.oregon.gov/odot/DMV/Pages/Vehicle/Registration.aspx",
  pennsylvania: "https://www.pa.gov/services/dmv/renew-vehicle-registration.html",
  "rhode island": "https://dmv.ri.gov/registrations-plates-titles/registration/registration-renewal",
  "south carolina": "https://www.dmv.sc.gov/Vehicle-Owners/Registration/Renew-My-Registration",
  "south dakota": "https://my605drive.sd.gov/TAP/eServices/_/",
  tennessee: "https://www.tn.gov/revenue/title-and-registration/renewals.html",
  texas: "https://www.txdmv.gov/motorists/register-your-vehicle",
  utah: "https://dmv.utah.gov/register/renewal/",
  vermont: "https://dmv.vermont.gov/registrations/renew",
  virginia: "https://www.dmv.virginia.gov/vehicles/registration",
  washington: "https://dol.wa.gov/vehicles-and-boats/vehicles/renew-or-replace-vehicle-tabs",
  "west virginia": "https://apps.wv.gov/DMV/SelfService/VehicleRenewal",
  wisconsin: "https://wisconsindot.gov/Pages/online-srvcs/renew-licens/plate-default.aspx",
  wyoming: "https://www.dot.state.wy.us/home/titles_plates_registration.html",
  "alberta": "https://eservices.alberta.ca/vehicle-registration-renewals",
  "british columbia": "https://www.icbc.com/insurance/buy-renew-cancel",
  "new brunswick": "https://www.gnb.ca/en/topic/driving-transportation/registration-inspection/motor-vehicle-registration.html",
  "newfoundland and labrador": "https://www.gov.nl.ca/motorregistration/vehicle-ownership/",
  "northwest territories": "https://www.idmv.inf.gov.nt.ca/Vehicles/Registration/Renew-or-cancel-a-vehicle-registration",
  "nova scotia": "https://novascotia.ca/sns/services/help/vehicle-plate-renewal/",
  "nunavut": "https://www.gov.nu.ca/en/service-nunavut/private-vehicle-registration-nunavut",
  "ontario": "https://services.ontario.ca/web/licence-plate-renewal/information",
  "prince edward island": "https://www.princeedwardisland.ca/en/service/renew-your-vehicle-registration",
  "quebec": "https://saaq.gouv.qc.ca/en/vehicle-registration/renewal-vehicle-registration",
  "saskatchewan": "https://www.mysgi.ca/",
  "yukon": "https://yukon.ca/en/renew-vehicle-registration"
});
const starsHTML = n => `<i class="vst" style="--n:${Math.max(1, n)}" aria-hidden="true">${'<b></b>'.repeat(Math.max(1, n))}\u200b</i>`;
const PNONE = '<span class="pp pnone">-</span>';
const RS40C = (list, n) => hex6((list.find(x => x[0] === n) || [])[1] || '');
const RS40 = v => /^2011 porsche 911 gt3 ?rs 4[.,]0\b/.test(String(v.name || '').toLowerCase().replace(/[\s\u00a0]+/g, ' ').trim());
const unitHTML = u => { const m = String(u || '').match(/^(\d{1,4})(?:\/(\d{1,5}))?$/); return m ? `<span class="unit" aria-label="unit ${m[1]}${m[2] ? ' of ' + m[2] : ''}"><b>${m[1]}</b>${m[2] ? `<i><span class="usl">/</span>${m[2]}</i>` : ''}</span>` : ''; };
const MARKET_FLAGS = dict({ poland: 'linear-gradient(#fff 50%, #dc143c 50%)', italy: 'linear-gradient(to right, #008c45 33.333%, #f4f9ff 33.333% 66.667%, #cd212a 66.667%)' });
const keepParens = h => h.replace(/\([^()]{1,24}\)/g, m => `<span class="nwr">${m}</span>`);
let dlrPlaces = [];
const CARD_LAST = dict({});
function cardRedraw(k, sec){
  const c = CARD_LAST[k]; if (!c || !sec || !sec.isConnected || VED || IED || (view !== 'garage' && view !== 'user')) return false;
  const v = (c[1].own && findVeh(c[0].id)) || c[0], t = document.createElement('template'); t.innerHTML = vehCard(v, c[1]);
  const nc = t.content.querySelector('.card.veh'); if (!nc) return false;
  sec.replaceWith(nc); specFitCards(nc); requestAnimationFrame(() => specFitCards(nc)); fitPlates(nc);
  return true;
}
function vehCard(v, o){
  if (v && v.mk === undefined) v.mk = carMake(v.name);
  const sw = (t, d) => ageSw(t, d).replace('<span class="agx">', `<span class="agx" data-act="agetog" data-k="${esc((o.k || '') + v.id)}">`);
  CARD_LAST[(o.k || '') + v.id] = [v, o];
  const bv = v.wrap ? {...v, paint: v.wrap, paint2: '', paintName: v.wrapName} : v, p2 = paintTwo(bv);
  const key = (o.k || '') + v.id, open = !!openVeh[key], own = v.sold ? (v.soldOn ? ageOf(v.date, v.soldOn) : {txt: ''}) : ageOf(v.date), parts = v.parts, hp = !!o.hide;
  const soldRow = v.sold;
  const spShow = soldRow && v.soldFor > 0 && (!hp || v.soldPub), pHid = hp && spShow ? '<span class="pp"></span>' : PNONE;
  const ha = (hp && !spShow) || (!(v.price > 0) && parts.every(x => !(x.price > 0)) && !spShow);
  const ownTxt = own.txt === 'not yet' ? '' : own.txt === '0d' ? (v.sold ? '' : 'today') : own.txt;
  const boughtTxt = !ownTxt ? '' : v.sold ? agoTxt(ageOf(v.date).txt) : 'owned ' + ownTxt;
  const subOwn = ownTxt && !o.noBuy ? 'owned ' + ownTxt : '', subItems = o.noItems || !parts.length ? '' : parts.length + ' item' + (parts.length === 1 ? '' : 's');
  const sub = [subOwn, subItems].filter(Boolean).join(' · ');
  const baseRow = !o.noBuy && !(v.raw && v.raw.dealer) && (parts.length > 0 || o.demo) && !!(ownTxt || (v.price && !hp));
  const paintBeside = !(v.raw && v.raw.dealer) && !!sub && (hp || !v.total) && !!(v.paintName || v.wrap || v.accentName || v.interiorName);
  const paintInHead = paintBeside || (!!(v.raw && v.raw.dealer) || (!sub && (hp || !v.total))) && !!(v.paintName || v.wrap || v.accentName || v.interiorName);
  const PL = o.places || (o.own && v.raw && v.raw.dealer && ME && ME.dealer && (ME.dealer.places || []).length > 1 ? ME.dealer.places : null);
  const CA = isCA(v.raw && v.raw.dealer && !v.sample ? unitPlace(v.state, v.plate, true, o.own ? ME && ME.dealer && ME.dealer.places : dlrPlaces) : v.state);
  const plated = !!(v.plate && v.state), placeName = PL && v.state ? (PL.find(x => x[0] === v.state) || [])[1] || v.state : '';
  const dlr = v.raw && v.raw.dealer, lurl = dlr && /^https?:\/\//i.test(String(dlr.url || '')) ? dlr.url : '';
  const spc = dlr ? null : v.raw && v.raw.specs && typeof v.raw.specs === 'object' ? v.raw.specs : v.intBasic || (v.wrap && v.paintName) ? {} : null;
  const canOpen = !o.still && (!!dlr || !!spc || o.demo ||o.own || (!o.noItems && parts.length > 0) || (v.sold && !!v.soldOn) || spShow || (!!(v.paintName || v.wrap || v.accentName || v.interiorName) && !paintInHead));
  const reg = () => { const n = Math.round((fromISO(v.reg) - fromISO(todayISO())) / 864e5), d = fromISO(v.reg);
    const ru = n < 30 && v.state ? RENEW[String(v.state).toLowerCase()] : '', renew = ru ? `<a class="vrenew" href="${esc(ru)}" target="_blank" rel="noopener noreferrer">renew online</a>` : '';
    const date = `${MON[d.getMonth()].slice(0, 3)} ${d.getDate()}, ${d.getFullYear()}`, left = `<span class="left ${n < 30 ? 'soon' : ''}">${n < 0 ? 'expired ' + -n + ' day' + (n === -1 ? '' : 's') + ' ago' : n === 0 ? 'expires today' : n + ' day' + (n === 1 ? '' : 's') + ' left'}</span>`;
    return side => side ? `<div class="vregs"><div class="vrow vreg1"><span class="k"><span class="rl">registration</span><span class="rs">reg</span></span><span class="num">${date}</span></div><div class="vrow vreg2">${left}</div>${renew}</div>`
      : `<div class="vrow vregrow"><span class="k">reg</span><span class="regv"><span class="num">${date}</span>${left}${renew}</span></div>`; };
  const numRow = (k, x) => `<button class="vrow" data-act="copy" data-v="${esc(x)}"><span class="k">${k}</span><span class="num cap vmask" data-full="${esc(String(x).toUpperCase())}" aria-label="${k} hidden. press to show">${starsHTML(String(x).length)}</span>${CP}</button>`;
  const ownRows = () => !o.own || (dlr && !secLocked(v.raw) && !v.vin && !v.titleNo && !v.reg) ? '' : `${secLocked(v.raw) ? `<button class="vrow vlock" data-act="unl"><span class="lkp">${SLOCK_SVG}locked</span><span class="num">vin, title<span class="rl"> and registration</span><span class="rs">, reg</span></span><span class="left">unlock</span></button>` : ''}${(nums => v.reg && !v.sold ? (nums ? `<div class="vnums">${nums}${reg()(true)}</div>` : reg()(false)) : nums)((v.vin ? numRow('vin', v.vin) : '') + (v.titleNo && !v.sold ? numRow(titleWord(v.state), v.titleNo) : ''))}`;
  const dIntFace = false;
  const pRow = (v.paintName || v.wrap || v.accent || v.interiorName) && !paintInHead ? `<li class="prow base ppaint">${paintLine(v, dlr)}</li>` : '';
  const pDup = !dlr && paintInHead && !!(v.interiorName || v.accentName) && !!(v.paintName || v.wrap || v.accentName) ? `<ul class="list parts pdup"><li class="prow base ppaint">${paintLine(v)}</li></ul>` : '';
  return `<section class="card veh ${dlr ? 'dlrc' : ''} ${open ? 'open' : ''} ${v.pending ? 'pending' : ''} ${SHOW_INTERIOR && v.interior ? 'has-int' : ''} ${o.grip ? 'gripped' : ''}${ageDates[key] ? ' dates' : ''}${o.site ? ' solid' + (hex6(v.paint) && lumOf(hex6(v.paint)) < .35 ? ' dk' : '') : ''}" ${o.site && v.paint ? `style="--sc:${esc(v.paint)}"` : ''} data-id="${esc(v.id)}">
    ${o.grip ? `<span class="grip" role="button" tabindex="${dragMode() ? 0 : -1}"${dragMode() ? '' : ' aria-hidden="true"'} aria-pressed="false" aria-describedby="gripHelp" aria-label="move ${esc(v.name || 'vehicle')}"><i></i><i></i><i></i></span>` : ''}
    <i class="paint ${(p2 ? p2.some(paleBar) : paleBar(bv.paint)) ? 'pw' : ''}${p2 ? ' two' : ''} ${RS40(v) ? 'acc acc40' : v.accent ? (v.stripes || String(v.name || '').trim().toLowerCase() === '2016 porsche 911 r' ? 'acc acc2' : /\bgt3 rs\b/.test(v.name) ? 'acc accb' : 'acc') + (v.trim ? ' trm' : '') : ''}" style="${p2 ? '--pc:' + p2[0] + ';--pc2:' + p2[1] : bv.paint ? '--pc:' + bv.paint + ';background:' + bv.paint : ''}${RS40(v) ? ';--ac:' + RS40C(PTS, 'gt silver metallic') + ';--ac2:' + RS40C(P911, 'guards red') : v.accent ? ';--ac:' + v.accent + (v.trim ? ';--tr:' + v.trim : '') : ''}"></i>${SHOW_INTERIOR && v.interior ? `<i class="intr" style="background:${v.interior}"></i>` : ''}
    <button class="vhead ${canOpen ? '' : 'still'}" ${o.fix ? `data-act="dfix" data-car="${esc(v.id)}"` : canOpen ? `data-act="veh" data-k="${esc(key)}"` : 'tabindex="-1"'}>
      <span class="vmid">${(() => {
          return `<b class="vn">${o.site ? '' : esc(v.label || v.name)}</b>`; })()}<span class="cps"> · </span>
        <span class="vs">${dlr ? (v.paintName || v.wrap || v.accentName || dIntFace ? `<small class="vpaint">${paintLine(dIntFace ? v : {...v, interior: '', interiorName: ''}, dlr)}</small>` : '') + (dlr.pending && !dlr.sold ? '<span class="dpendp"><b>pending</b></span>' : '') : hp || !v.total ? '' : `<span class="vc">${fmtP(v.total, CA)}</span>`}${dlr ? '' : sub ? `${hp || !v.total ? '' : '<span class="cps"> · </span>'}${paintBeside ? `<small class="vpaint vbes vone">${paintLine(v)}</small><small class="vbsep" aria-hidden="true">·</small>` : ''}<small${paintBeside && !subOwn ? ' class="vsi"' : ''}>${paintBeside && subOwn && subItems ? `${subOwn}<span class="vsi"> · ${subItems}</span>` : sub}</small>`
          : !dlr && (hp || !v.total) && (v.paintName || v.wrap || v.accentName || v.interiorName) ? `<small class="vpaint vone">${paintLine(v)}</small>` : ''}${agChip(v, o, dlr)}</span></span>
      ${PL && !plated ? `<span class="dplat" data-act="dplate" data-k="${esc(key)}" role="button" tabindex="0"${v.state ? ' aria-label="location: ' + esc(placeName) + '"' : ''}>${esc(placeName || 'select location')}</span>`
        : (PL && placeName ? `<span class="dplcur ${dplOpen === key ? 'on' : ''}">${esc(placeName)}</span>` : '') + plateHTML(v, o.own && !PL, PL ? key : '')}
    </button>
    ${PL ? `<div class="dplrow ${plated ? '' : 'np'} ${dplOpen === key ? 'open' : ''}" data-k="${esc(key)}">${PL.filter(([st]) => st !== v.state).map(([st, pl]) => `<button class="dplalt" data-act="dplset" data-car="${esc(v.id)}" data-st="${esc(st)}"><span>${esc(pl)}</span>${plated ? plateHTML({...v, state: st, plateStyle: ''}) : ''}</button>`).join('')}${!o.own || !v.state ? '' : plated
        ? `<button class="dplalt" data-act="plate" data-car="${esc(v.id)}">edit plate</button><button class="dellink" data-act="dpldel" data-car="${esc(v.id)}">remove plate</button>`
        : `<button class="dplalt" data-act="plate" data-car="${esc(v.id)}">add plate</button><button class="dplalt" data-act="dplset" data-car="${esc(v.id)}" data-st="">no location</button>`}</div>` : ''}   ${'' }
    ${open && canOpen ? `<div class="vbody">
      ${dlr ? (() => { const dn = (c, name, half, ring) => `<small class="vpaint"><span class="pline"><span class="ptsname">${c ? `<i class="${half ? 'half' : ''}" style="background:${esc(c)}${ring ? ';box-shadow:inset 0 0 0 1px ' + esc(ring) : ''}">${half ? '<svg viewBox="0 0 6 12" width="6" height="12" aria-hidden="true"><path d="M6 0A6 6 0 0 0 6 12Z"/></svg>' : ''}</i>` : ''}${esc(name)}</span></span></small>`;
        const HX = /^#[0-9a-f]{3,8}$/i, wc = Array.isArray(dlr.wheel) ? dlr.wheel[0] : null, bk = String(dlr.brakes || '').toLowerCase(), pm = bk.match(/^pccb ([a-z]+)$/), cb = Array.isArray(dlr.brake) && HX.test(String(dlr.brake[0] || '')) ? dlr.brake : null, bc = cb ? cb[0] : BRAKE_COLORS[pm ? (pm[1] === 'red' ? 's' : pm[1]) : bk], bword = cb ? String(cb[1] || '') || hexName(cb[0]) : pm ? 'pccb · ' + pm[1] : BRAKE_WORDS[bk] || bk;
        const wbg = typeof wc === 'string' && HX.test(wc) ? wc : Array.isArray(wc) && wc.length === 2 && wc.every(x => HX.test(x)) ? `linear-gradient(to right, ${wc[0]} 50%, ${wc[1]} 50%)` : '', wh = wbg || (Array.isArray(dlr.wheel) && dlr.wheel[1]) ? [wbg, dlr.wheel[1]] : null;
        const L = [v.wrap && v.paintName ? ['exterior', `<small class="vpaint">${paintLine({paint: v.paint, paint2: v.paint2, paintName: v.paintName, pts: v.pts, ptsW: v.ptsW, mk: v.mk}, dlr)}</small>`] : null , v.interiorName && !dIntFace ? [intWord(v.name, v.state, v.plateStyle), `<small class="vpaint">${paintLine({interior: v.interior, interior2: v.interior2, interiorName: v.interiorName, cxx: v.cxx, cxxW: v.cxxW, mk: v.mk}, dlr)}</small>`] : null, wh ? ['wheels', dn(wh[0], wheelName(dlr.wheel.slice(0, 2)) || String(wh[1] || '').toLowerCase())] : null , bc ? ['brakes', dn(bc, bword, true)] : Array.isArray(dlr.x) && dlr.x[0] && dlr.x[1] ? [esc(dlr.x[0]), dlr.x[0] === 'market' && MARKET_FLAGS[dlr.x[1]] ? dn(MARKET_FLAGS[dlr.x[1]], dlr.x[1]) : (xc => xc ? dn(xc, dlr.x[1]) : esc(dlr.x[1]))(hex6(dlr.x[2]) || xHex(dlr.x[1], v.name))] : null].filter(Boolean),
          R = [dlr.miles != null ? [CA ? 'km' : 'miles', odoHTML(dlr.miles)] : null, !unitHTML(dlr.unit) && dlr.engine ? ['engine', `<span data-eng="${esc(dlr.engine)}">${esc(dlr.engine)}</span>`] : null, dlr.transmission ? ['trans', `<span data-trn="${esc(dlr.transmission)}">${esc(dlr.transmission)}</span>`] : null, unitHTML(dlr.unit) ? ['unit', unitHTML(dlr.unit)] : null].filter(Boolean);
        if (!L.length) L.push(...R.splice(0));
        const n = Math.max(L.length, R.length);
        const cell = c => c ? `<div class="dcell"><span class="k">${c[0]}</span><span class="num">${c[1]}</span></div>` : '<div class="dcell"><span class="k"></span><span class="num"></span></div>';
        return n ? `<div class="dspecs">${Array.from({length: n}, (_, i) => cell(L[i]) + cell(R[i])).join('')}</div>` : ''; })() : ''}
      ${dlr ? '' : ownRows() + (pRow ? `<ul class="list parts">${pRow}</ul>` : '') + pDup}
      ${spc ? (() => {
        const HX = /^#[0-9a-f]{3,8}$/i, dn = (c, name, half) => `<small class="vpaint"><span class="pline"><span class="ptsname"><i class="${half ? 'half' : ''}" style="background:${esc(c)}">${half ? '<svg viewBox="0 0 6 12" width="6" height="12" aria-hidden="true"><path d="M6 0A6 6 0 0 0 6 12Z"/></svg>' : ''}</i>${esc(name || c)}</span></span></small>`, col = x => Array.isArray(x) && HX.test(String(x[0] || '')) ? x : null, w2 = Array.isArray(spc.wheel) && Array.isArray(spc.wheel[0]) && spc.wheel[0].length === 2 && spc.wheel[0].every(x => HX.test(String(x))) ? spc.wheel : null, wh = w2 ? [`linear-gradient(to right, ${w2[0][0]} 50%, ${w2[0][1]} 50%)`, wheelName(w2)] : col(spc.wheel), bk = col(spc.brake);
        const L = [v.wrap && v.paintName ? ['exterior', `<small class="vpaint">${paintLine({paint: v.paint, paint2: v.paint2, paintName: v.paintName, pts: v.pts, ptsW: v.ptsW, mk: v.mk})}</small>`] : null,
          v.intBasic ? [intWord(v.name, v.state, v.plateStyle), dn(v.interior, v.intBasic)] : null, wh ? ['wheels', dn(wh[0], wh[1])] : null, bk ? ['brakes', dn(bk[0], bk[1], true)] : null].filter(Boolean), R = [spc.engine ? ['engine', `<span data-eng="${esc(spc.engine)}">${esc(spc.engine)}</span>`] : null, spc.transmission ? ['trans', `<span data-trn="${esc(spc.transmission)}">${esc(spc.transmission)}</span>`] : null, (u => u ? ['unit', unitHTML(u)] : null)(unitFit(spc.unit, v.name))].filter(Boolean);
        if (!L.length) L.push(...R.splice(0));
        const n = Math.max(L.length, R.length), cell = c => c ? `<div class="dcell"><span class="k">${c[0]}</span><span class="num">${c[1]}</span></div>` : '<div class="dcell"><span class="k"></span><span class="num"></span></div>';
        return n ? `<div class="dspecs">${Array.from({length: n}, (_, i) => cell(L[i]) + cell(R[i])).join('')}</div>` : ''; })() : ''}
      ${dlr && !dlr.sold ? `<ul class="list parts"><li class="prow base dprice"><span class="pn">price</span><span class="pa"></span><span class="pp${dlr.pending ? ' dpend' : ''}">${dlr.pending ? '<span class="dpendq">sale pending</span>' : v.price ? fmtP(v.price, CA) : dlr.phone ? `<span class="agx cfp ${cfpOn[key] ? 'on' : ''}" data-act="cfp" data-k="${esc(key)}"><span class="a1">call for price</span><span class="a2">${esc(dlr.phone)}</span></span>` : 'call for price'}</span></li></ul>` : ''}   ${'' }
      ${dlr ? ownRows() : ''}
      ${(() => { const sAge = soldRow && v.soldOn ? sw(agoTxt(ageOf(v.soldOn).txt), v.soldOn) : '', sd = soldRow && v.soldOn ? fromISO(v.soldOn) : null;
        const sRow = soldRow ? `<li class="prow base psold"><span class="pn"><b>sold</b>${sd ? `<span class="son">on ${MON[sd.getMonth()].slice(0, 3)} ${sd.getDate()}, ${sd.getFullYear()}</span>` : ''}</span>${ha || (!spShow && !(!o.noItems && parts.some(x => x.price > 0))) ? `<span class="pp age">${sAge}</span>` : `<span class="pa">${sAge}</span>${spShow ? `<span class="pp">${fmtP(v.soldFor, CA)}</span>` : PNONE}`}</li>` : '';
        const rows = `${sRow}${dlr ? pRow : ''}${baseRow ? `<li class="prow base ${v.date && ownTxt ? 'agetap' : ''}" ${v.date && ownTxt ? `data-act="agetog" data-k="${esc(key)}" tabindex="0"` : ''}><span class="pn">purchase</span>${ha ? `<span class="pp age">${sw(boughtTxt, v.date)}</span>` : `<span class="pa">${sw(boughtTxt, v.date)}</span>${v.price ? `<span class="pp">${fmtP(v.price, CA)}</span>` : pHid}`}</li>` : ''}
        ${parts.map(x => { const age = sw(agoTxt(ageOf(x.date).txt), x.date);
          const inner = `<span class="pn">${keepParens(esc(x.label || x.name))}</span>${dlr && !(x.price > 0) ? (x.date ? `<span class="pp age">${age}</span>` : '') : ha ? `<span class="pp age">${age}</span>` : `<span class="pa">${age}</span>${x.price != null ? `<span class="pp">${fmtP(x.price, CA)}</span>` : pHid}`}`;
          return `<li class="prow ${x.pending ? 'pending' : ''}">${o.own ? `<button class="ptap" data-act="editpart" data-car="${esc(v.id)}" data-p="${esc(x.id)}">${inner}</button>` : inner}</li>`; }).join('')}`.trim(); return rows ? `<ul class="list parts">${rows}</ul>` : ''; })()}
      ${dlr && lurl && !o.own ? `<div class="vacts"><a class="addpart" href="${esc(lurl)}" target="_blank" rel="noopener">view listing</a>${o.fix ? `<button class="editveh dneed" data-act="dfix" data-car="${esc(v.id)}">add ${esc(o.fix.map(x => x.replace(/ \(.*$/, '')).join(', '))}</button>` : ''}</div>` : ''}
      ${'' }${o.own ? `<div class="vacts">${dlr && !DLR_ITEMS ? (lurl ? `<a class="addpart${vedBack && vedBack.id === v.id && !o.k && Date.now() - vedBack.t < VED_MS ? ' vfin" style="animation-delay:-' + (Date.now() - vedBack.t) + 'ms' : ''}" href="${esc(lurl)}" target="_blank" rel="noopener">view listing</a>` : '') : `<button class="addpart plus${vedBack && vedBack.id === v.id && !o.k && Date.now() - vedBack.t < VED_MS ? ' vfin" style="animation-delay:-' + (Date.now() - vedBack.t) + 'ms' : ''}" data-act="addpart" data-car="${esc(v.id)}">${PLUS}<span>add item</span></button>`}${VED && VED.id === v.id && !o.k ? `<button class="editveh" data-act="veddone" style="opacity:${VED.o == null ? 1 : VED.o}">done</button>` : `${dlr && (dlr.needs || []).length ? `<span class="dnote${vedBack && vedBack.id === v.id && !o.k && Date.now() - vedBack.t < VED_MS ? ' vfin" style="animation-delay:-' + (Date.now() - vedBack.t) + 'ms' : ''}" title="others don’t see this vehicle until it has these">needs ${esc(dlr.needs.join(', '))}</span>` : ''}<button class="editveh${vedBack && vedBack.id === v.id && !o.k && Date.now() - vedBack.t < VED_MS ? ' vfin" style="animation-delay:-' + (Date.now() - vedBack.t) + 'ms' : ''}" data-act="editveh" data-car="${esc(v.id)}">edit vehicle</button>`}</div>` : ''}
      </div>` : ''}
  </section>`;
}
function myVehicles(){
  if (!ME || !S.g || S.g.user !== ME.username) return null;
  const quiet = o => o.kind === 'vehicle' && !o.op && o.fields && Object.keys(o.fields).every(k => k === 'order');
  const pend = new Set(vOps().filter(o => !quiet(o)).map(o => o.id));
  return sortVeh(S.g.vehicles.map(x => normVeh(x, pend)));
}
const gpick = a => a[Math.floor(Math.random() * a.length)];
const P911 = [['black', '#080808'], ['arctic silver metallic', '#dce2f0'], ['gt silver metallic', '#c6cad0'], ['carrara white', '#edeef0'],
  ['basalt black metallic', '#35332f'], ['meteor grey metallic', '#a6a8a8'], ['slate grey metallic', '#75899b'], ['guards red', '#df021b'],
  ['atlas grey metallic', '#62656f'], ['midnight blue metallic', '#123d6a'], ['speed yellow', '#ffdd52'], ['cobalt blue metallic', '#2c56bc'],
  ['paint to sample metallic', ''], ['lapis blue metallic', '#2c5ea8'], ['paint to sample non-metallic', ''], ['macadamia metallic', '#493322'],
  ['carmona red metallic', '#713d4a'], ['creme white', '#e8eade'], ['ruby red metallic', '#8c1b2e'], ['dark olive metallic', '#3e493f'],
  ['aqua blue metallic', '#214fbd'], ['forest green metallic', '#29522b'], ['porsche racing green metallic', '#2e695c'], ['dark teal metallic', '#1d5162'],
  ['malachite green metallic', '#518080'], ['nordic gold metallic', '#c36513']];
const NO_COLOR = [[/\b911 s\/t\b/, /^shore blue( metallic)?$/], [/\b911 r$/, /^white$/]];
const noColor = (car, n) => NO_COLOR.some(([c, x]) => c.test(String(car || '').toLowerCase()) && x.test(String(n || '').toLowerCase()));
const DARK = matchMedia('(prefers-color-scheme: dark)');
const hcPtsOf = n => /non-metallic/.test(n) ? gpick(PTS.filter(x => !/metallic/.test(x[0]))) : /metallic/.test(n) ? gpick(PTS.filter(x => /metallic/.test(x[0]))) : gpick(PTS);
const HC_T0 = {lo: 350000, hi: 650000, since: '2023-01-01', items: []};
function hcBought(c){
  const t = {...HC_T0, ...(c && c.t || {})}, lo = Math.min(t.lo, t.hi), hi = Math.max(t.lo, t.hi), price = lo + 5000 * Math.floor(Math.random() * (Math.floor((hi - lo) / 5000) + 1));
  const day = d => iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + (d.getHours() >= 12 ? 1 : 0)));
  const a = fromISO(/^\d{4}-\d\d-\d\d$/.test(t.since || '') ? t.since : HC_T0.since), now = fromISO(todayISO()), n = Math.max(0, Math.round((now - a) / 864e5) - 1);
  const bought = new Date(a.getFullYear(), a.getMonth(), a.getDate() + Math.floor(Math.random() * (n + 1)));
  const items = (Array.isArray(t.items) ? t.items : []).filter(x => x && x.n), ds = [];
  let top = now;
  for (let k = items.length - 1; k >= 0; k--) {
    const yr1 = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate() + 1), from = k === items.length - 1 ? new Date(Math.max(bought, Math.min(yr1, top))) : bought;
    const d = new Date(+from + Math.floor(Math.random() * (Math.max(0, Math.round((top - from) / 864e5)) + 1)) * 864e5); ds[k] = d; top = d;
  }
  const parts = items.map((x, k) => { const alts = (Array.isArray(x.s) ? x.s : []).filter(Boolean), p = Math.max(0, Math.round(+x.p || 0));
    return {id: 'gate-' + k, name: GATE_DESK() || !alts.length ? x.n : alts[0], alts: alts.length ? alts : [x.n], price: p, date: day(ds[k])}; });
  return {price, total: price + parts.reduce((s, x) => s + x.price, 0), date: day(bought), parts};
}
const HC_FULL = {'bmw f650gs': ['silver', '19"/17" spoke', '652cc single-cylinder', '5-speed manual'], 'bmw f650gs dakar': ['silver', '21"/17" spoke', '652cc single-cylinder', '5-speed manual'],
  'bmw f800gs adventure': ['black', '21"/17" spoke', '798cc parallel twin', '6-speed manual'], 'bmw r1200gs adventure': ['black', '19"/17" tubeless spoke', '1170cc air/oil-cooled boxer twin', '6-speed manual']};
function hcFull(v){
  const f = HC_FULL[String(v.name || '').replace(/^\d{4}(?: – \d{4})? /, '')]; if (!f) return {};
  const hx = n => (EXT_COLORS.find(x => x[0] === n) || [0, ''])[1];
  return {fullData: {raw: {specs: {wheel: [hx(f[0]), f[1]], brake: [hx('charcoal'), 'brembo'], engine: f[2], transmission: f[3]}}, ...(v.interiorName || v.intBasic ? {} : {interior: (INT_COLORS.find(x => x[0] === 'black') || [0, '#111111'])[1], intBasic: 'black'})}};
}
function hcFullSet(v, on){
  if (!v || !v.fullData) return;
  if (on) Object.assign(v, v.fullData, {full: true}); else { Object.keys(v.fullData).forEach(k => delete v[k]); v.full = false; }
}
let GATE_DEMO = null;
let GATE_USER = null;
const gateUser = () => GATE_USER || (GATE_USER = gpick(Object.values(HOUSE_PAL).flat()));
let GATE_TWO = false, GATE_3H = 0;
function gateRecheck(){
  if (!GATE_TWO || !GATE_3H || ME || view !== 'garage' || GATE_DESK()) return;
  const g = document.querySelector('main .gate2'), d = g && g.querySelector('.gdemo'), n = document.querySelector('nav'), lead = g && g.querySelector('.glead'), fine = g && g.querySelector('.gfine');
  if (!d || !n || !lead || !fine || d.classList.contains('pre') || g.querySelector('.gdc.open, .gdc.bopen') || (typeof gateBusy !== 'undefined' && gateBusy)) return;
  const last = d.querySelector('.gdc:last-child'); if (!last || (last.getAnimations && last.getAnimations().length)) return;
  const els = [...g.children].filter(e => !e.classList.contains('gdemo') && !e.matches('.gdhead, .gbar')), was = els.map(e => [e.style.top, e.style.marginBottom]);
  els.forEach(e => { e.style.top = '0px'; e.style.marginBottom = ''; });
  const cb = last.getBoundingClientRect().bottom - (parseFloat(d.style.top) || 0), W = inkOf(fine).bottom - inkOf(lead).top, gap = parseFloat(getComputedStyle(d.querySelector('.gdc')).marginBottom) || 0;
  els.forEach((e, i) => { e.style.top = was[i][0]; e.style.marginBottom = was[i][1]; });
  if (n.getBoundingClientRect().top - (cb + GATE_3H) >= W + 2 * gap) { GATE_TWO = false; render(); }
}
let gateRecheckT = 0;
const gateRecheckSoon = () => { clearTimeout(gateRecheckT); gateRecheckT = setTimeout(gateRecheck, 300); };
addEventListener('resize', gateRecheckSoon);
if (window.visualViewport) visualViewport.addEventListener('resize', gateRecheckSoon);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(gateRecheckSoon);
const gateList = () => GATE_TWO ? gateDemo().slice(0, 2) : gateDemo();
let GATE_SIG = null;
const homeOwn = () => typeof HOME_OWN !== 'undefined' ? HOME_OWN : null;
const homeSaved = () => typeof SITE !== 'undefined' && SITE && Array.isArray(SITE.homecars) && SITE.homecars.length ? SITE.homecars : null;
let HC_UP = null, HC_UP_REF, HC_DEF = null;
const homeCars = () => { const s = homeSaved(); if (!s) return HC_DEF || (HC_DEF = (d => (hcSlots(d), d))(hpDefault())); if (HC_UP && HC_UP_REF === s) return HC_UP;
  const o = homeOwn(); HC_UP_REF = s; const up = s.map(c => { const x = JSON.parse(JSON.stringify(c)); if (o && o.up) o.up(x); return x; }); hcSlots(up); return HC_UP = up; };
const homeSig = () => JSON.stringify(homeCars());
const HC_WHEN = [['slot 1', '1'], ['slot 2', '2'], ['slot 3', '3 · items'], ['first in', 'first in'], ['rotation', 'rotation']];
const hcSlot = c => /^slot ([12])$/.test(c.w) ? +RegExp.$1 : 0;
const hcStart = c => hcSlot(c) > 0, hcThird = c => c.w === 'slot 3', hcLead = c => c.w === 'first in';
const hcSlots = cars => { let ch = false, n = 0;
  for (const c of cars) { const w = c.w;
    if (/always third/.test(w)) c.w = 'slot 3'; else if (/^on the page from the start/.test(w)) c.w = ++n <= 2 ? 'slot ' + n : 'rotation'; else if (/first to rotate/.test(w)) c.w = 'first in';
    if (c.w !== w) ch = true; }
  return ch; };
const hcShares = (n, o) => { const t = Array.isArray(o) && o.length === n ? o.map(x => typeof x === 'number' && x >= 0 && x <= 100 ? x : null) : Array(n).fill(null);
  const sum = t.reduce((a, x) => a + (x || 0), 0), blanks = t.filter(x => x == null).length;
  if (!blanks) return sum > 0 ? t.map(x => x * 100 / sum) : t.map(() => 100 / (n || 1));
  const each = Math.max(0, 100 - sum) / blanks, tot = sum + each * blanks; return t.map(x => (x == null ? each : x) * 100 / (tot || 1)); };
const hcPickW = (list, o, keep) => { const sh = hcShares(list.length, o); let ix = list.map((x, i) => i).filter(i => !keep || keep(list[i], i)); if (!ix.length) ix = list.map((x, i) => i);
  const tot = ix.reduce((a, i) => a + sh[i], 0); if (!(tot > 0)) return list[gpick(ix)];
  let r = Math.random() * tot; for (const i of ix) { r -= sh[i]; if (r < 0) return list[i]; } return list[ix[ix.length - 1]]; };
const HC_TWO = /\b911 r$/;
function hcMake(c, key){
  const span = x => x && x[2] && x[3] ? [Math.max(c.y[0], x[2]), Math.min(c.y[1], x[3])] : c.y, fits = x => span(x)[0] <= span(x)[1];
  const list = Array.isArray(c.c) ? c.c : [], lite = !darkTheme();
  let col, ys = c.y, name = c.n, pick = null;
  if (!list.length) col = gpick(PTS.filter(x => !(lite && paleP(x[1])) && !noColor(c.n, x[0])));
  else { pick = hcPickW(list, c.o, x => fits(x) && !(lite && x[1] && paleP(x[1])) && !noColor(c.n, progStrip(x[0], c.n))); if (fits(pick)) ys = span(pick); if (pick[4]) name = pick[4]; col = pick[1] ? [pick[0], pick[1]] : hcPtsOf(progStrip(pick[0], c.n));
    if (!pick[1] && PROG_WORDS.includes(pick[0])) { const a = (MAKE_PTS[mkKey(carMake(c.n))] || []).filter(x => x[2] === pick[0] && x[1]), b = a.filter(x => !(lite && paleP(x[1])));
      if (a.length) { const x = gpick(b.length ? b : a); col = [pick[0] + ' ' + x[0], x[1]]; } }
    else if (!pick[1]) { const w = progFor(`${ys[0]} ${c.n}`, 'paint'); if (w && !progSplit(col[0], c.n)[0]) col = [w + ' ' + col[0], col[1]]; } }
  const sl = Array.isArray(c.s) ? c.s : [], goes = x => !x[2] || (pick && x[2] === pick[0]);
  const stripe = sl.some(goes) ? hcPickW(sl, c.so, goes) : null;
  const [st, l] = c.p.length ? gpick(c.p) : anyPlate();
  const gi = x => !x[2] || (!!pick && x[2] === pick[0] && (!x[3] || (pick[2] === x[3] && pick[3] === x[4])));
  const inr = Array.isArray(c.i) && c.i.some(gi) ? hcPickW(c.i, c.io, gi) : null;
  return blackAside(progCard({key, hn: c.n, sample: true, name: `${yr(ys[0], ys[1])} ${name}`, paint: col[1], paintName: col[0], ...(stripe ? {accent: stripe[1], accentName: stripe[0], stripes: HC_TWO.test(c.n), ...(c.sd ? {accFit: true} : {})} : {}), ...(inr ? {interior: inr[1], interiorName: inr[0]} : {}), plate: sampleFor(l), state: st, plateStyle: l}));
}
const hcItem = (c, i) => ({c, key: hcThird(c) ? 'third' : 'hc' + i, make: () => hcMake(c, hcThird(c) ? 'third' : 'hc' + i), ...(/cabriolet/.test(c.n) ? {short: t => t.replace('cabriolet', 'cab')} : {})});
function gateFromSite(){
  const hc = homeCars(); if (!hc || !hc.length) return [];
  const items = hc.map(hcItem), third = gpick(items.filter(x => hcThird(x.c))) || null, top = items.filter(x => hcStart(x.c) && x !== third).sort((a, b) => hcSlot(a.c) - hcSlot(b.c));
  for (const x of items) { if (top.length >= (third ? 2 : 3)) break; if (!top.includes(x) && x !== third && !hcLead(x.c)) top.push(x); }
  for (const x of items) { if (top.length >= (third ? 2 : 3)) break; if (!top.includes(x) && x !== third) top.push(x); }
  const m = document.querySelector('main'), cs = m && getComputedStyle(m), w = m ? m.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) : 0;
  const used = new Set(), ok = (v, x) => !used.has(gatePk(v)) && (!(w > 0) || gateFits(document.body, v, x, w));
  const out = top.slice(0, third ? 2 : 3).map(x => { let v = x.make(); for (let i = 0; i < 20 && !ok(v, x); i++) v = x.make(); used.add(gatePk(v)); return v; });
  if (third) {
    const all = items.filter(x => hcThird(x.c)), order = [third, ...all.filter(x => x !== third)];
    let v3 = null; for (const x of order) { for (let i = 0; i < 20 && !v3; i++) { const v = x.make(); if (ok(v, x)) v3 = {...v, ...hcBought(x.c), ...hcFull(v)}; } if (v3) break; }
    out.push(v3 || (v => ({...v, ...hcBought(third.c), ...hcFull(v)}))(third.make()));
  }
  return out;
}
const gateDemo = () => GATE_DEMO || (GATE_SIG = homeSig(), GATE_DEMO = gateFromSite());
DARK.addEventListener('change', e => { if (!e.matches && GATE_DEMO && GATE_DEMO.some(v => paleP(v.paint))) { GATE_DEMO = null; if (view === 'garage' && !ME) render(); } });
const GATE_IDLE_MS = 10000;
const yr = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const looksOf = st => ['standard'].concat(PLATE_STYLES_ALL.filter(x => x[0] !== STATE_OWN[st] && x[0] !== 'standard' && !RETIRED.includes(x[0]) && styleFor(x, st) && (x[0] !== 'california' || st === 'california') && !(ADMIN_ONLY[st] || []).includes(x[0])).map(x => x[0]));
const plateKey = (st, l) => st + '|' + l;
const OPT_IN = ['california|camoto', 'oklahoma|basic', 'arizona|azcopper', 'california|cahorseless', 'colorado|cohorseless', 'florida|flantique', 'florida|flhorseless', 'illinois|ilantique', 'illinois|ilexpanded',
  'montana|mtvintage', 'oregon|orgold', 'rhode island|rielectric', 'utah|utohv', 'virginia|vablack', 'virginia|vayellow', 'wisconsin|wicollector', 'wisconsin|wihobbyist', 'wyoming|wypioneer'];
const allPlates = bikes => STATES.concat(PROVINCES.map(p => p[0])).flatMap(st =>
  looksOf(st).filter(l => (l !== 'basic' || OPT_IN.includes(plateKey(st, l))) && (bikes || !OPT_IN.includes(plateKey(st, l)))).map(l => [st, l === 'standard' ? '' : l]));
const plateOn = (k, s) => { s = s || (typeof SITE !== 'undefined' && SITE) || {}; return OPT_IN.includes(k) ? (s.onplates || []).includes(k) : !(s.noplates || []).includes(k); };
const anyPlate = () => { const all = allPlates(), on = allPlates(true).filter(([st, l]) => plateOn(plateKey(st, l))); return gpick(on.length ? on : all); };
let gateIdleT = 0, gateSwapN = 0, gateOpenT = 0;
const gateSeen = new Set();
let siteFresh; const SITE_FRESH = new Promise(r => { siteFresh = r; });
function gateFresh(){
  const d = document.querySelector('main .gdemo');
  if (!ME && GATE_DEMO && GATE_SIG !== homeSig() && !(d && d.classList.contains('go'))) { GATE_DEMO = null; GATE_TWO = false; if (view === 'garage') render(); }
  siteFresh();
}
function gateIdleArm(){ clearTimeout(gateIdleT); gateIdleT = setTimeout(gateSwap, GATE_IDLE_MS); }
const GATE_DESK = () => matchMedia('(hover:hover) and (pointer:fine)').matches;
const GATE_OPEN_MS = 750, GATE_SLOW = 1500, GATE_SLOW_EASE = 'cubic-bezier(.45,0,.25,1)';
function gateAutoOpen(){
  gateOpenT = 0;
  if (ME || !GATE_DESK() || gateTight) return;
  const head = document.querySelector('main .gdc[data-gk="third"] .vhead[data-act]'); if (!head || head.closest('.gdc.open')) return;
  gateBmw(head, GATE_SLOW);
}
function gateFits(d, v, it, w){
  if (v.accFit && v.accentName) { const k = 'gate' + 'gfprobe', was = openVeh[k];
    const off = [false, true].some(op => { if (op) openVeh[k] = true; else delete openVeh[k];
      const t = document.createElement('div'); t.style.cssText = `position:absolute;left:0;top:0;width:${w}px;visibility:hidden;pointer-events:none`;
      t.innerHTML = vehCard(Object.assign({parts: []}, v, it && it.c && hcThird(it.c) ? hcBought(it.c) : {}, {id: 'gfprobe'}), {k: 'gate', demo: !!(it && it.c && hcThird(it.c))}); d.appendChild(t); fitPaint(t);
      const no = !!t.querySelector('.pline.pfit.noacc'); t.remove(); return no; });
    if (was) openVeh[k] = was; else delete openVeh[k];
    if (off) ['accent', 'accentName', 'stripes', 'accFit', 'accCxx', 'accW'].forEach(f => delete v[f]); }
  const try1 = x => {
    const t = document.createElement('div'); t.style.cssText = `position:absolute;left:0;top:0;width:${w}px;visibility:hidden;pointer-events:none`;
    t.innerHTML = gateCard(x, 0); d.appendChild(t);
    fitPaint(t);
    const vn = t.querySelector('.vn'), pl = t.querySelector('.vpaint .pline'), pn = pl && pl.querySelector('.ptsname'), mid = t.querySelector('.vhead > .vmid'), plate = mid && mid.nextElementSibling;
    const one = el => { const r = document.createRange(); r.selectNodeContents(el); return new Set([...r.getClientRects()].map(q => Math.round(q.top))).size <= 1; };
    let ok = !!vn && one(vn);
    if (vn && !ok && it.short) { vn.textContent = it.short(vn.textContent); ok = one(vn); }
    if (ok && pl && pn) ok = pl.getBoundingClientRect().height < pn.getBoundingClientRect().height * 1.6;
    if (ok && pl && plate) { const r = document.createRange(); r.selectNodeContents(pl); const end = Math.max(...[...r.getClientRects()].map(q => q.right)), pad = parseFloat(getComputedStyle(t.querySelector('.vhead')).paddingTop) || 16;
      ok = plate.getBoundingClientRect().left - end >= pad; }
    t.remove(); return ok;
  };
  if (try1(v)) return true;
  if (!v.interiorName) return false;
  const ext = {...v}; delete ext.interior; delete ext.interiorName;
  if (!try1(ext)) return false;
  delete v.interior; delete v.interiorName; return true;
}
async function gateSwap(sw){
  if (sw) clearTimeout(gateIdleT); else gateIdleArm();
  const d = document.querySelector('main .gdemo.go'); if (!d || ME || d.querySelector('.gswap')) { clearTimeout(gateIdleT); return; }
  const cards = [...d.querySelectorAll('.gdc')]; if (cards.length < 2 || gate3Busy) return;
  if (!sw && gateSwapN > 0 && gate3Ok(d) && Math.random() < 1 / 3) return gateSwap3(d);
  const shown = cards.slice(0, 2).map(c => c.dataset.gk);
  const pos = sw ? sw.pos : gateSwapN === 0 ? Math.max(0, shown.indexOf(gateDemo()[0].key)) : Math.random() < .5 ? 0 : 1, dir = gateSwapN === 0 ? -1 : Math.random() < .5 ? -1 : 1 , old = cards[pos];
  const gap = parseFloat(getComputedStyle(old).marginBottom) || 0, w = old.getBoundingClientRect().width;
  const hc = homeCars(), hci = hc.map(hcItem), lead = hci.find(x => hcLead(x.c)) || null, names = gateDemo().concat(cards.slice(0, 2).map(c => ({key: c.dataset.gk, hn: (hc[+(c.dataset.gk.match(/^hc(\d+)$/) || [])[1]] || {}).n}))).filter(v => shown.includes(v.key)).map(v => v.hn);
  const rest = hci.filter(x => !hcStart(x.c) && !hcThird(x.c) && !names.includes(x.c.n)).filter(x => !shown.includes(x.key) && x !== lead).map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  let item = null, car = null;
  const first = gateSwapN++ === 0 && lead && !shown.includes(lead.key), pks = gatePks(d, old), tryAll = list => { for (const it of list) { for (let i = 0; i < 12 && !car; i++) { const v = it.make(); if (v && !pks.has(gatePk(v)) && gateFits(d, v, it, w)) car = v; } if (car) { item = it; break; } } };
  tryAll((first ? [lead] : []).concat(rest.filter(x => !gateSeen.has(x.key))));
  if (!item) { gateSeen.clear(); tryAll(rest); }
  if (item) gateSeen.add(item.key);
  if (!item) return;
  { const t = document.createElement('div'); t.setAttribute('aria-hidden', 'true'); t.style.cssText = `position:fixed;left:-10000px;top:0;width:${w}px;opacity:0;pointer-events:none`; t.innerHTML = gateCard(car, pos); document.body.appendChild(t); await platesReady(t); t.remove(); }
  if (ME || !d.isConnected || d.querySelector('.gswap') || !old.isConnected) return;
  const dx = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : dir * (w + gap);
  const nw = document.createElement('div'); nw.innerHTML = gateCard(car, pos); const n = nw.firstElementChild;
  n.classList.remove('gdc' + pos); n.classList.add('gswap'); n.style.top = old.style.top; n.style.left = old.style.left;
  const h = old.getBoundingClientRect().height;
  const mbOld = parseFloat(getComputedStyle(old).marginBottom) || 0;
  const mb0 = old.style.marginBottom; old.style.marginBottom = mbOld + 'px'; n.style.marginTop = -(h + mbOld) + 'px';
  old.after(n); fitPlates(d);
  if (item.short) { const vn = n.querySelector('.vn'), full = vn.textContent, hf = n.getBoundingClientRect().height; vn.textContent = item.short(full); if (n.getBoundingClientRect().height > hf - .5) vn.textContent = full; }
  const h2 = n.getBoundingClientRect().height;
  main.style.overflowX = 'clip';
  if (sw) {
    const D = w + gap, tall = Math.abs(h2 - h) > .5, tx = x => `translateX(${x}px)`, sg = x => x < 0 ? -1 : 1, pOf = x => Math.min(1, Math.abs(x) / D);
    old.style.transition = n.style.transition = 'none';
    const set = x => { const q = pOf(x); old.style.opacity = 1 - q; old.style.transform = tx(x); n.style.opacity = q; n.style.transform = tx(x - sg(x) * D);
      if (tall) { old.style.height = n.style.height = h + (h2 - h) * q + 'px'; gateText(); } };
    set(sw.x); sw.move = set;
    const f = await sw.end; sw.move = null;
    const x0 = f.x, s = sg(x0), p0 = pOf(x0), go = !f.cancel && x0 !== 0 && (Math.abs(x0) > w / 4 || (Math.abs(f.v) > GATE_FLICK && sg(f.v) === s)), x1 = go ? s * D : 0, p1 = go ? 1 : 0;
    const o = {duration: GATE_SWIPE_MS, easing: 'ease-out', fill: 'both'};
    const anis = [old.animate([{opacity: 1 - p0, transform: tx(x0)}, {opacity: 1 - p1, transform: tx(x1)}], o), n.animate([{opacity: p0, transform: tx(x0 - s * D)}, {opacity: p1, transform: tx(x1 - s * D)}], o)];
    if (tall) { const hh = [{height: h + (h2 - h) * p0 + 'px'}, {height: h + (h2 - h) * p1 + 'px'}]; anis.push(old.animate(hh, o), n.animate(hh, o)); }
    let live = tall; const tick = () => { if (!live) return; gateText(); requestAnimationFrame(tick); }; tick();
    await Promise.all(anis.map(a => a.finished)).catch(() => {});
    live = false; main.style.overflowX = '';
    const keep = go ? n : old; (go ? old : n).remove();
    ['opacity', 'transform', 'height'].forEach(k => { keep.style[k] = ''; }); anis.forEach(a => a.cancel());
    if (go) { n.style.marginTop = ''; n.classList.remove('gswap'); n.classList.add('gdc' + pos); }
    else { old.style.marginBottom = mb0; gateSeen.delete(item.key); if (first) gateSwapN--; }
    void keep.offsetWidth; keep.style.transition = '';
    gateText(); return;
  }
  const o = {duration: 2000, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'both'};
  const a = old.animate([{opacity: 1, transform: 'none'}, {opacity: 0, transform: `translateX(${dx}px)`}], o);
  const b = n.animate([{opacity: 0, transform: `translateX(${-dx}px)`}, {opacity: 1, transform: 'none'}], o);
  const tall = Math.abs(h2 - h) > .5, hh = tall ? [{height: h + 'px'}, {height: h2 + 'px'}] : null, grow = tall ? [old.animate(hh, o), n.animate(hh, o)] : [];
  let live = true; const tick = () => { if (!live) return; gateText(); requestAnimationFrame(tick); }; if (tall) tick();
  Promise.all([a.finished, b.finished, ...grow.map(g => g.finished)]).then(() => { live = false; grow.forEach(g => g.cancel()); main.style.overflowX = ''; b.cancel(); old.remove(); n.style.marginTop = ''; n.classList.remove('gswap'); n.classList.add('gdc' + pos); gateText(); }).catch(() => {});
}
let gate3Busy = false;
const gate3List = () => (homeCars() || []).map(hcItem).filter(x => hcThird(x.c));
function gate3Ok(d){
  const sec = d.querySelector('.gdc[data-gk="third"]');
  return !!sec && !gateBusy && !gate3Busy && gate3List().length > 1 && (GATE_DESK() || !sec.matches('.open, .bopen'));
}
async function gateSwap3(d){
  const cur = gateDemo().find(x => x.key === 'third'), w = d.querySelector('.gdc[data-gk="third"]').getBoundingClientRect().width;
  const list = gate3List().filter(x => !cur || x.c.n !== cur.hn).map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  let car = null;
  const pks = gatePks(d, d.querySelector('.gdc[data-gk="third"]'));
  for (const it of list) { for (let i = 0; i < 12 && !car; i++) { const v = it.make(); if (v && !pks.has(gatePk(v)) && gateFits(d, v, it, w)) car = {...v, ...hcBought(it.c), ...hcFull(v)}; } if (car) break; }
  if (!car) return;
  gate3Busy = true;
  try {
    let old = d.querySelector('.gdc[data-gk="third"]'); const wasOpen = old.classList.contains('open');
    if (wasOpen) { const head = old.querySelector('.vhead'); await new Promise(r => gateBmw(head, GATE_SLOW, r)); old = d.querySelector('.gdc[data-gk="third"]'); }
    if (ME || !d.isConnected || !old) return;
    const pos = (old.className.match(/gdc(\d)/) || [])[1];
    { const t = document.createElement('div'); t.setAttribute('aria-hidden', 'true'); t.style.cssText = `position:fixed;left:-10000px;top:0;width:${w}px;opacity:0;pointer-events:none`; t.innerHTML = gateCard(car, pos); document.body.appendChild(t); await platesReady(t); t.remove(); }
    if (ME || !d.isConnected || !old.isConnected) return;
    gateBusy = true;
    const gap = parseFloat(getComputedStyle(d.querySelector('.gdc')).marginBottom) || 0, dir = Math.random() < .5 ? -1 : 1;
    const dx = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : dir * (w + gap);
    const nw = document.createElement('div'); nw.innerHTML = gateCard(car, pos); const n = nw.firstElementChild;
    n.classList.remove('gdc' + pos); n.classList.add('gswap'); n.style.top = old.style.top; n.style.left = old.style.left;
    const h = old.getBoundingClientRect().height, mbOld = parseFloat(getComputedStyle(old).marginBottom) || 0;
    old.style.marginBottom = mbOld + 'px'; n.style.marginTop = -(h + mbOld) + 'px'; n.style.marginBottom = mbOld + 'px';
    old.after(n); fitPlates(d); fitPaint(d.parentNode);
    const h2 = n.getBoundingClientRect().height;
    main.style.overflowX = 'clip';
    const o = {duration: 2000, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'both'};
    const a = old.animate([{opacity: 1, transform: 'none'}, {opacity: 0, transform: `translateX(${dx}px)`}], o);
    const b = n.animate([{opacity: 0, transform: `translateX(${-dx}px)`}, {opacity: 1, transform: 'none'}], o);
    const tall = Math.abs(h2 - h) > .5, hh = tall ? [{height: h + 'px'}, {height: h2 + 'px'}] : null, grow = tall ? [old.animate(hh, o), n.animate(hh, o)] : [];
    let live = true; const tick = () => { if (!live) return; gateText(); requestAnimationFrame(tick); }; if (tall) tick();
    await Promise.all([a.finished, b.finished, ...grow.map(g => g.finished)]).catch(() => {});
    live = false; grow.forEach(g => g.cancel()); main.style.overflowX = ''; b.cancel(); old.remove();
    n.style.marginTop = ''; n.classList.remove('gswap'); n.classList.add('gdc' + pos);
    const i = GATE_DEMO ? GATE_DEMO.findIndex(x => x.key === 'third') : -1; if (i >= 0) GATE_DEMO[i] = car;
    gateBusy = false; gateFit(); gateText(); gateBmwArm();
    if (wasOpen && GATE_DESK() && !gateTight) { const head = n.querySelector('.vhead[data-act]'); if (head) await new Promise(r => gateBmw(head, GATE_SLOW, r)); }
  } finally { gate3Busy = false; gateBusy = false; }
}
const GATE_SWIPE_MS = 450, GATE_FLICK = .3;
let gateSw = null;
main.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch' || !e.isPrimary || ME || gateSw) return;
  const d = document.querySelector('main .gdemo.go'), c = d && e.target.closest && e.target.closest('.gdc'); if (!c || c.dataset.gk === 'third' || d.querySelector('.gswap')) return;
  const pos = [...d.querySelectorAll('.gdc')].indexOf(c); if (pos < 0 || pos > 1) return;
  gateSw = {id: e.pointerId, pos, x0: e.clientX, y0: e.clientY, x: 0, on: false, pts: []};
});
document.addEventListener('pointermove', e => {
  const s = gateSw; if (!s || e.pointerId !== s.id || s.done) return;
  const dx = e.clientX - s.x0, dy = e.clientY - s.y0;
  if (!s.on) {
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
    if (Math.abs(dy) >= Math.abs(dx)) { gateSw = null; return; }
    s.on = true; s.off = dx; s.end = new Promise(r => { s.fin = r; });
    gateSwap(s).catch(() => {}).then(() => { if (gateSw === s) gateSw = null; gateIdleArm(); });
  }
  s.x = dx - s.off; s.pts.push([e.timeStamp, s.x]); if (s.pts.length > 12) s.pts.shift();
  if (s.move) s.move(s.x);
});
['pointerup', 'pointercancel'].forEach(ev => document.addEventListener(ev, e => {
  const s = gateSw; if (!s || e.pointerId !== s.id || s.done) return;
  if (!s.on) { gateSw = null; return; }
  const a = s.pts.find(q => e.timeStamp - q[0] <= 100) || s.pts[s.pts.length - 1], dt = a ? e.timeStamp - a[0] : 0;
  s.done = true; s.fin({x: s.x, v: dt > 0 ? (s.x - a[1]) / dt : 0, cancel: ev === 'pointercancel'});
}));
const PLATE_PIC = new Map();
const plateUrls = (root, sel) => { const urls = new Set();
  root.querySelectorAll(sel || '.plate, .plate *').forEach(e => ['', '::before', '::after'].forEach(ps => { const cs = getComputedStyle(e, ps || null);
    [cs.backgroundImage, cs.maskImage || cs.webkitMaskImage].forEach(v => ((v || '').match(/url\((['"]?)(.*?)\1\)/g) || []).forEach(u => urls.add(u.replace(/^url\((['"]?)|(['"]?)\)$/g, '')))); }));
  return [...urls]; };
const plateLoad = u => { if (PLATE_PIC.has(u)) return null; const i = new Image(); i.src = u; if (i.complete && i.naturalWidth) { PLATE_PIC.set(u, i); return null; }
  return i.decode().then(() => { PLATE_PIC.set(u, i); }).catch(() => {}); };
function platesReady(root, ms){
  const all = Promise.all(plateUrls(root).map(plateLoad));
  return Promise.race([all, new Promise(r => setTimeout(r, ms || 1500))]);
}
let plateGateN = 0, plateGateT = 0;
function plateGate(){
  if (waveOn) { ++plateGateN; main.classList.remove('pwait', 'pfin'); return; }
  const n = ++plateGateN, wait = plateUrls(main, '.vlist .plate, .vlist .plate *').map(plateLoad).filter(Boolean);
  if (!wait.length) { main.classList.remove('pwait'); return; }
  clearTimeout(plateGateT); main.classList.remove('pfin'); main.classList.add('pwait');
  Promise.race([Promise.all(wait), new Promise(r => setTimeout(r, 4000))]).then(() => requestAnimationFrame(() => { if (n !== plateGateN) return;
    main.classList.add('pfin'); main.classList.remove('pwait'); plateGateT = setTimeout(() => main.classList.remove('pfin'), 450); }));
}
const gatePk = v => (v && v.state || '') + '|' + (v && v.plateStyle || '');
const gatePks = (d, but) => new Set([...d.querySelectorAll('.gdc')].filter(c => c !== but).map(c => c.dataset.pk));
const gateCard = (v, pos) => vehCard(Object.assign({id: 'gate' + pos, parts: []}, v), {k: 'gate', still: v.key !== 'third', demo: v.key === 'third'}).replace('<section class="card veh ', `<section data-gk="${v.key || ''}" data-pk="${esc(gatePk(v))}" class="card veh gdc gdc${pos} `);
let gatePre = false;
function gatePrerender(){
  if (gatePre || ME) return; gatePre = true;
  const d = document.createElement('div'); d.setAttribute('aria-hidden', 'true'); d.setAttribute('data-nosnippet', '');
  d.style.cssText = 'position:fixed;left:-10000px;top:0;width:560px;opacity:0;pointer-events:none;contain:strict;height:400px';
  d.innerHTML = `<div class="gdemo">${gateList().map(gateCard).join('')}</div>`; document.body.appendChild(d); fitPlates(d);
  setTimeout(() => d.remove(), 10000);
}
function gatePlace(){
  const d = document.querySelector('main .gdemo.pre'); if (!d) return;
  const c = [...d.querySelectorAll('.gdc')], r = c.map(e => e.getBoundingClientRect());
  const top = r.map(q => Math.round(q.top)), step = top.length > 1 ? top[1] - top[0] : Math.round(r[0].height);
  c.forEach((e, i) => { e.style.top = (top[i] - r[i].top) + 'px'; e.style.left = (Math.round(r[i].left) - r[i].left) + 'px'; e.style.setProperty('--gf', `translateY(${-step}px)`); });
  fitPaint(d.parentNode);
  const cb = top[top.length - 1] + r[r.length - 1].height;
  if (c.length > 2 && !GATE_TWO && !document.documentElement.classList.contains('xapp')) {
    const g = document.querySelector('main .gate2'), n = document.querySelector('nav'), lead = g && g.querySelector('.glead'), fine = g && g.querySelector('.gfine');
    const gap = parseFloat(getComputedStyle(c[0]).marginBottom) || 0;
    const two = n && lead && fine ? n.getBoundingClientRect().top - cb < inkOf(fine).bottom - inkOf(lead).top + 2 * gap : gateSpare(cb) <= 0;
    if (two) { GATE_TWO = true; GATE_3H = c[2].getBoundingClientRect().height + gap; render(); return; }
  }
  if (GATE_DESK() && !GATE_TWO) {
    const sec = d.querySelector('.gdc[data-gk="third"]'), v = sec && gateDemo().find(x => x.key === 'third'), g = document.querySelector('main .gate2'), n = document.querySelector('nav'), lead = g && g.querySelector('.glead'), fine = g && g.querySelector('.gfine');
    if (sec && v) gateFullFit(d, sec, v, cb);
    if (sec && v && n && lead && fine && v.parts && v.parts.length) {
      const gap = parseFloat(getComputedStyle(c[0]).marginBottom) || 0, room = n.getBoundingClientRect().top - cb, more = gateMore(d, sec, v);
      if (room - more < inkOf(fine).bottom - inkOf(lead).top && room - more < gap) { const x = v.parts.pop(); v.total -= x.price; render(); return; }
    }
  }
  gateFit(cb, top[0]);
  gateText(cb);
  gateBmwArm(cb - gateUp);
  if (GATE_DESK() && !gateTight && d.querySelector('.gdc[data-gk="third"] .vhead[data-act]')) d.parentNode.classList.add('autoopen');
  d.classList.remove('pre'); d.getBoundingClientRect();
  Promise.all([platesReady(d), Promise.race([SITE_FRESH, new Promise(r => setTimeout(r, 1500))])]).then(() => requestAnimationFrame(() => requestAnimationFrame(() => { if (!d.isConnected) return; d.classList.add('go'); d.parentNode.classList.add('landed'); gateLanded(d); gateIdleArm(); clearTimeout(gateOpenT); gateOpenT = setTimeout(gateAutoOpen, GATE_OPEN_MS); })));
}
const inkOf = el => {
  const cs = getComputedStyle(el), cx = document.createElement('canvas').getContext('2d'); cx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const m = cx.measureText(el.textContent), mk = () => { const i = document.createElement('i'); i.style.cssText = 'display:inline-block;width:0;height:0'; return i; }, a = mk(), b = mk();
  el.prepend(a); el.append(b); const o = {top: a.getBoundingClientRect().bottom - m.actualBoundingBoxAscent, bottom: b.getBoundingClientRect().bottom + m.actualBoundingBoxDescent}; a.remove(); b.remove(); return o;
};
function gateLanded(d){
  const as = [...d.querySelectorAll('.gdc')].flatMap(c => c.getAnimations ? c.getAnimations() : []);
  Promise.all(as.map(a => a.finished.catch(() => {}))).then(() => requestAnimationFrame(() => { if (d.isConnected && !ME && view === 'garage') { gateFit(); gateText(); gateBmwArm(); } }));
}
const gateFloor = n => document.documentElement.classList.contains('xapp') ? document.documentElement.clientHeight : n.getBoundingClientRect().top;
function gateSpare(cardBottom){
  const g = document.querySelector('main .gate2'), n = document.querySelector('nav'), lead = g && g.querySelector('.glead'), fine = g && g.querySelector('.gfine'); if (!lead || !fine || !n) return 1;
  return Math.round(((gateFloor(n) - inkOf(fine).bottom) - (inkOf(lead).top - cardBottom)) / 2);
}
let gateTight = false;
let gateUp = 0, gateDown = 0;
function gateText(cardBottom){
  const g = document.querySelector('main .gate2'), n = document.querySelector('nav'); if (!g || !n) return;
  const lead = g.querySelector('.glead'), fine = g.querySelector('.gfine'), last = g.querySelector('.gdc:last-child'), els = [...g.children].filter(e => !e.classList.contains('gdemo') && !e.matches('.gdhead, .gbar'));
  if (!lead || !fine || !last || g.querySelector('.gdc.open, .gdc.bopen')) return;
  if (cardBottom == null && last.getAnimations && last.getAnimations().length) return;
  els.forEach(e => { e.style.position = 'relative'; e.style.top = '0px'; });
  if (cardBottom == null) cardBottom = last.getBoundingClientRect().bottom + gateUp;
  const above = inkOf(lead).top - cardBottom, below = gateFloor(n) - inkOf(fine).bottom, d = Math.round((below - above) / 2);
  const dd = d < 0 && !(above + below >= 0) ? 0 : d, end = els[els.length - 1];
  const btn = lead.nextElementSibling, mid = btn ? btn.getBoundingClientRect().top - inkOf(lead).bottom : 0, eq = dd === d && btn && above + dd < mid ? (above + below + mid) / 3 : null;
  const up = eq == null ? dd : Math.round(eq - above), rest = eq == null ? dd : Math.round(below - eq);
  els.forEach(e => e.style.top = ((e === lead ? up : rest) + gateDown) + 'px');
  if (end) { end.style.marginBottom = rest < 0 ? rest + 'px' : ''; if (rest < 0) { const over = g.getBoundingClientRect().bottom - gateFloor(n); if (over > 0) end.style.marginBottom = (rest - over) + 'px'; } }
}
function gateProbe(d, sec, v){
  const k = 'gate' + 'gate' + (sec.className.match(/gdc(\d)/) || [])[1], was = openVeh[k]; openVeh[k] = true;
  const t = document.createElement('div'); t.setAttribute('aria-hidden', 'true'); t.style.cssText = `position:fixed;left:-10000px;top:0;width:${d.getBoundingClientRect().width}px;opacity:0;pointer-events:none`;
  t.innerHTML = `<div class="gdemo go">${gateCard(v, (sec.className.match(/gdc(\d)/) || [])[1])}</div>`; document.body.appendChild(t); fitPlates(t); fitPaint(t);
  const h1 = t.querySelector('.gdc').getBoundingClientRect().height;
  const wrap = [...t.querySelectorAll('.dspecs .dcell .num')].some(e => { const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), r = document.createRange(); let n, lines = 0;
    while ((n = w.nextNode())) { r.selectNodeContents(n); lines += new Set([...r.getClientRects()].filter(q => q.width > 0).map(q => Math.round(q.top))).size; } return lines > 1; });
  t.remove(); openVeh[k] = was;
  return {more: h1 - sec.getBoundingClientRect().height, wrap};
}
const gateMore = (d, sec, v) => gateProbe(d, sec, v).more;
function gateFullFit(d, sec, v, cb){
  if (!v || !v.fullData) return;
  const g = document.querySelector('main .gate2'), n = document.querySelector('nav'), lead = g && g.querySelector('.glead'), fine = g && g.querySelector('.gfine');
  hcFullSet(v, GATE_DESK() && !!n && !!lead && !!fine); if (!v.full) return;
  const gap = parseFloat(getComputedStyle(d.querySelector('.gdc')).marginBottom) || 0, p = gateProbe(d, sec, v), W = inkOf(fine).bottom - inkOf(lead).top, S = n.getBoundingClientRect().top - (cb + p.more);
  if (p.wrap || S < W + 4 * gap) hcFullSet(v, false);
}
function gateFit(cb, top){
  const d = document.querySelector('main .gdemo'), g = document.querySelector('main .gate2'), n = document.querySelector('nav'), m = document.querySelector('main');
  if (!d || !g || !n || !m || !GATE_DESK() || g.querySelector('.gdc.open, .gdc.bopen')) return;
  if (cb == null && !g.classList.contains('landed')) return;
  const sec = d.querySelector('.gdc[data-gk="third"]'), lead = g.querySelector('.glead'), fine = g.querySelector('.gfine'), v = sec && gateDemo().find(x => x.key === 'third'); if (!sec || !lead || !fine || !v) return;
  const cards = [...d.querySelectorAll('.gdc')], last = cards[cards.length - 1];
  gateUp = 0; gateDown = 0; d.style.position = 'relative'; d.style.top = '0px';
  if (cb == null) { if (cards.some(c => c.getAnimations && c.getAnimations().length)) return; gateText(); cb = last.getBoundingClientRect().bottom; top = cards[0].getBoundingClientRect().top; }
  gateText(cb);
  gateFullFit(d, sec, v, cb);
  const gap = parseFloat(getComputedStyle(d.querySelector('.gdc')).marginBottom) || 0, more = gateMore(d, sec, v), L0 = inkOf(lead).top, W = inkOf(fine).bottom - L0, N = n.getBoundingClientRect().top;
  const S = N - (cb + more), up = 0;
  gateTight = S < W + 2 * gap + 2;
  if (gateTight) { d.style.top = '0px'; gateText(cb); return; }
  gateUp = Math.round(Math.min(up, Math.max(0, Math.ceil(2 * gap + W - S))));
  gateDown = Math.max(0, Math.round(cb - gateUp + more + (S + gateUp - W) / 2 - L0));
  d.style.top = -gateUp + 'px'; gateText(cb);
}
addEventListener('resize', () => { gateFit(); gateText(); gateBmwArm(); });
function gateBmwArm(cb){
  const d = document.querySelector('main .gdemo'), g = document.querySelector('main .gate2'), n = document.querySelector('nav'); if (!d || !g || !n) return;
  const sec = d.querySelector('.gdc[data-gk="third"]'), head = sec && sec.querySelector('.vhead'), lead = g.querySelector('.glead'), fine = g.querySelector('.gfine'), v = sec && gateDemo().find(x => x.key === 'third'); if (!head || !lead || !fine || !v) return;
  let ok = sec.classList.contains('open');
  if (!ok) {
    if (cb == null) { if (sec.getAnimations && sec.getAnimations().length) return; cb = sec.getBoundingClientRect().bottom; }
    const k = 'gate' + 'gate' + (sec.className.match(/gdc(\d)/) || [])[1], was = openVeh[k]; openVeh[k] = true;
    let h1;
    for (let tries = 0; tries < 4; tries++) {
      const t = document.createElement('div'); t.setAttribute('aria-hidden', 'true'); t.style.cssText = `position:fixed;left:-10000px;top:0;width:${d.getBoundingClientRect().width}px;opacity:0;pointer-events:none`;
      t.innerHTML = `<div class="gdemo go">${gateCard(v, (sec.className.match(/gdc(\d)/) || [])[1])}</div>`; document.body.appendChild(t); fitPlates(t); fitPaint(t);
      h1 = t.querySelector('.gdc').getBoundingClientRect().height;
      const bad = GATE_DESK() ? [] : (v.parts || []).filter(x => x.alts && [...t.querySelectorAll('.prow .pn')].some(e => e.textContent.trim() === x.name && e.getBoundingClientRect().height > 2 * parseFloat(getComputedStyle(e).fontSize)));
      t.remove(); openVeh[k] = was;
      const next = bad.filter(x => x.alts.indexOf(x.name) + 1 < x.alts.length);
      if (!next.length) break;
      next.forEach(x => { x.name = x.alts[x.alts.indexOf(x.name) + 1]; }); openVeh[k] = true;
    }
    const more = h1 - sec.getBoundingClientRect().height, gap = parseFloat(getComputedStyle(d.querySelector('.gdc')).marginBottom) || 0;
    ok = GATE_DESK() && !gateTight ? true : gateFloor(n) - cb - more >= gap;
  }
  head.classList.toggle('still', !ok); if (ok) head.setAttribute('data-act', 'veh'); else { head.removeAttribute('data-act'); head.setAttribute('tabindex', '-1'); }
}
let gateBusy = false, gateMobT = 0;
const GATE_TAP_MS = 800;
function gateBmw(el, ms, done){
  const sec = el.closest('.veh'), v = gateDemo().find(x => x.key === 'third'); if (!sec || !v || gateBusy) return;
  const pos = (sec.className.match(/gdc(\d)/) || [])[1], k = 'gate' + 'gate' + pos, on = !openVeh[k], h0 = sec.getBoundingClientRect().height, m0 = parseFloat(getComputedStyle(sec).marginBottom) || 0;
  const swap = (mb) => { openVeh[k] = on; const w = document.createElement('div'); w.innerHTML = gateCard(v, pos); const c = w.firstElementChild; c.style.cssText = sec.style.cssText; c.style.marginBottom = mb == null ? '' : mb + 'px'; sec.replaceWith(c); const d = document.querySelector('main .gdemo'); fitPlates(d); fitPaint(d.parentNode); return c; };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || SITE.cardanim === false;
  const run = (c, h, mb, after) => {
    gateBusy = true; const from = on ? h0 : c.getBoundingClientRect().height, m = on ? m0 : parseFloat(getComputedStyle(c).marginBottom) || 0;
    const a = still ? null : c.animate([{height: from + 'px', marginBottom: m + 'px'}, {height: h + 'px', marginBottom: mb + 'px'}], {duration: ms, easing: GATE_SLOW_EASE});
    const end = () => { if (!gateBusy) return; gateBusy = false; after(); gateBmwArm(); if (done) done(); };
    if (a) a.finished.then(end).catch(end); else end();
  };
  if (on) { const c = swap(-0), h1 = c.getBoundingClientRect().height, b = c.querySelector('.vbody'); c.style.marginBottom = m0 + 'px'; if (b) { b.style.setProperty('--vin', ms + 'ms'); b.classList.add('vin', 'slow'); } run(c, h1, m0 - (h1 - h0), () => { c.style.marginBottom = (m0 - (h1 - h0)) + 'px'; }); }
  else { const b = sec.querySelector('.vbody'), hb = b ? b.getBoundingClientRect().height : 0; if (b) { b.style.setProperty('--vout', ms + 'ms'); b.classList.add('vout'); } run(sec, h0 - hb, m0 + hb, () => { swap(null); }); }
}
function gateHTML(){
  for (const kk in openVeh) if (kk.startsWith('gategate')) delete openVeh[kk];
  gateSwapN = 0; gateSeen.clear(); clearTimeout(gateIdleT); gateIdleT = 0; clearTimeout(gateOpenT); gateOpenT = 0; gateUp = 0; gateDown = 0; gateTight = false;
  requestAnimationFrame(gatePlace);
  const gu = gateUser();
  return `<div class="gate2" data-nosnippet>
    <header class="top who gdhead"><button class="udot" data-act="mhex" aria-label="show the color">${dot(gu, 'big', 'username')}</button><h1 class="ttl">@username<span class="uhex" style="color:${gu}">${gu}</span></h1></header>
    <div class="gbar"><p class="gsum">${vehCount('', gateList().length)}</p></div>
    <div class="gdemo pre" aria-hidden="true">${gateList().map(gateCard).join('')}</div>
    <p class="glead">your vehicles, all in one place.</p>
    <div class="row2"><button class="secondary" data-view="login">log in</button><button class="primary" data-view="signup">sign up</button></div>
    <p class="gfine">${SITE_ID.name} is invite only for now.</p></div>`;
}
document.addEventListener('copy', e => {
  const sel = getSelection(); if (!sel || !sel.rangeCount || !e.clipboardData) return;
  const n = sel.getRangeAt(0).commonAncestorContainer, el = n.nodeType === 1 ? n : n.parentElement;
  if (!el || !(el.closest('.veh') || el.querySelector('.veh'))) return;
  const t = sel.toString().replace(/[ \t]*\n+[ \t]*·[ \t]*\n+[ \t]*/g, ' · ').replace(/\n+ \n+/g, ' ').replace(/(\d)\n+-\n+([A-Z])/g, '$1-$2').replace(/\n{3,}/g, '\n\n').trim();
  e.clipboardData.setData('text/plain', t); e.preventDefault();
});
const GI = {dot: 3000, slide: 4250, hold: 6250, nav: 7250, head: 7850, sum: 8450, add: 9050, end: 9650}, GI_SKIP = 600;
const GIQ = {dot: 3000, slide: 5000, hold: 0, nav: 8000, head: 8100, sum: 8200, add: 8300, end: 8800};
const G = () => gQuick ? GIQ : GI;
const GIQ_WAVE = 100;
const gOff = n => (gQuick ? GIQ_WAVE : UW_GAP) * n;
let gWave = 0;
const gEnd = () => G().end + gWave;
function gWaveFit(){
  gWave = 0;
  const lists = [...main.querySelectorAll('.vlist.gi, .sechead.soldh.gi')]; if (!lists.length) return;
  const items = []; lists.forEach(l => { if (l.classList.contains('vlist')) { const d = l.style.animationDelay; l.classList.remove('gi'); l.style.animationDelay = ''; [...l.children].forEach(c => items.push([c, d])); } else items.push([l, l.style.animationDelay]); });
  const nav = document.querySelector('nav'), bottom = innerHeight - (nav ? nav.getBoundingClientRect().height : 0);
  let n = 0; items.forEach(([e, d]) => { const on = e.getBoundingClientRect().top < bottom; e.classList.add('gi'); if (!gQuick) e.style.animationDuration = UW_IN + 'ms'; e.style.animationDelay = (parseFloat(d) + gMs(gOff(on ? n : Math.max(0, n - 1)))) + 'ms'; if (on) n++; });
  gWave = gOff(Math.max(0, n - 1));
}
const GI_K = .5, GI_HOLD_MAX = 8000;
let gQCapped = false, gQCapT = null, gWaveNext = false;
const gQWait = () => { if (!gQuick || gQCapped || gIntroAt || gIntroOver || matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  if (!gQCapT) gQCapT = setTimeout(() => { const held = !!main.querySelector('.ghold'); gQCapped = true; if (view === 'garage' && held) render(); }, GI_HOLD_MAX);
  return !gFresh; };
let gQuick = true, gHeld = 0, gHoldAt = 0, gHoldT = null, gHoldCap = null;
const gK = () => gQuick ? GI_K : 1;
const gT = () => { const real = (gHoldAt || Date.now()) - gIntroAt - gHeld; return gQuick ? GIQ.nav + real / GI_K : real; };
const gMs = ms => Math.round(ms * gK());
const gPause = on => document.getAnimations().forEach(a => { const t = a.effect && a.effect.target, nav = document.querySelector('nav'); if (t && a.id !== 'gskip' && (main.contains(t) || t === nav)) on ? a.pause() : a.play(); });
function gHoldStart(){ if (gFresh || gIntroOver || gIntroSkipping || gHoldAt || !gIntroAt) return; gHoldAt = Date.now(); clearTimeout(gIntroT); gPause(true); clearTimeout(gHoldCap); gHoldCap = setTimeout(gHoldEnd, GI_HOLD_MAX); }
function gHoldEnd(){ clearTimeout(gHoldT); clearTimeout(gHoldCap); if (!gHoldAt) return; gHeld += Date.now() - gHoldAt; gHoldAt = 0; gPause(false);
  clearTimeout(gIntroT); gIntroT = setTimeout(gIntroEnd, Math.max(0, gMs(gEnd() - gT()))); }
const gIntroOn = () => !!gIntroAt && !gIntroOver;
function gIntroNow(){
  if (gIntroOver || matchMedia('(prefers-reduced-motion: reduce)').matches) return -1;
  if (!gIntroAt) gIntroAt = Date.now();
  const t = gIntroSkipping ? gSkipT : gT();
  if (t >= gEnd()) { gIntroOver = true; return -1; }
  return t;
}
function gIntroHTML(t){
  if (gQuick) return '';
  return `${t < GI.dot ? `<p class="gwelcome" style="animation-delay:${-t}ms"><span>welcome to ${SITE_ID.name}</span></p>` : ''}
    <div class="gdot${gQuick ? ' gq' : ''}" style="animation-delay:${gMs(GI.dot - t)}ms" aria-hidden="true"><span class="gdrow" style="animation-delay:${gMs(G().slide - t)}ms">${dot(ME.color, 'big', ME.username)}<span class="gdclip"><b class="gdhex" style="color:${esc(ME.color)};animation-delay:${gMs(G().slide - t)}ms">${esc(ME.color)}</b></span></span></div>`;
}
function gIntroFit(){
  if (gWaveNext && view === 'garage') { gWaveNext = false; cardWave(waveCards(main)); }
  const g = main.querySelector('.gdot'), on = (!!g || (gQuick && !!main.querySelector('header.top.who.gi'))) && view === 'garage' && gIntroOn(), de = document.documentElement;
  const was = de.classList.contains('gintro');
  de.classList.toggle('gintro', on); de.classList.toggle('ghold', view === 'garage' && !!main.querySelector('.ghold'));
  if (!on) { de.style.removeProperty('--gnd'); de.style.removeProperty('--gk'); de.classList.remove('gq'); return; }
  de.style.setProperty('--gk', gK()); de.classList.toggle('gq', gQuick);
  if (!was) de.style.setProperty('--gnd', gMs(G().nav - (gIntroSkipping ? gSkipT : gT())) + 'ms');
  const fit = () => { if (!g.isConnected) return;
    { const w = main.querySelector('.gwelcome span'); if (w) { w.style.fontSize = ''; const ww = w.getBoundingClientRect().width, wr = innerWidth - 32; if (ww > wr) w.style.fontSize = (parseFloat(getComputedStyle(w).fontSize) * wr / ww).toFixed(3) + 'px'; } }
    const hx = g.querySelector('.gdhex'), d = g.querySelector('.pdot'), room = innerWidth - 32;
    const GS = 2;
    g.style.setProperty('--gs', GS);
    const W = e => e.getBoundingClientRect().width; const GAP = e => parseFloat(getComputedStyle(e).fontSize) * .12; let dw = W(d), hw = W(hx), gap = GAP(hx);
    if (dw + gap + hw > room) { g.style.setProperty('--gs', (GS * room / (dw + gap + hw)).toFixed(4)); dw = W(d); hw = W(hx); gap = GAP(hx); }
    g.style.setProperty('--gsh', ((gap + hw) / 2).toFixed(2) + 'px');
    g.style.setProperty('--gdx', (hw + gap + dw / 2).toFixed(2) + 'px'); };
  if (g) { fit(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit); }
  gWaveFit();
  if (gIntroSkipping) { gSkipApply(); return; }
  if (gHoldAt) { gPause(true); return; }
  clearTimeout(gIntroT); gIntroT = setTimeout(gIntroEnd, Math.max(0, gMs(gEnd() - gT())));
  clearTimeout(gHoldT); if (!gFresh && gT() < G().hold) gHoldT = setTimeout(gHoldStart, gMs(G().hold - gT()));
}
function gIntroEnd(){
  if (gIntroOver && !document.documentElement.classList.contains('gintro')) return;
  gIntroOver = true; clearTimeout(gIntroT); clearTimeout(gHoldT); clearTimeout(gHoldCap); gHoldAt = 0; document.documentElement.classList.remove('gintro', 'gq'); document.documentElement.style.removeProperty('--gnd'); document.documentElement.style.removeProperty('--gk');
  { const n = document.querySelector('nav'); if (n) ['animation', 'opacity', 'transform', 'transition'].forEach(k => n.style.removeProperty(k)); }
  if (view === 'garage') render();
}
let gSkipAt = 0, gSkipT = 0, gSkipOut = false, gSkipT2 = null;
let gSkipGo = null, gSkipT3 = null;
function gSkipApply(){
  const nav = document.querySelector('nav'), el = Date.now() - gSkipAt, opt = {duration: GI_SKIP, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'forwards', id: 'gskip'};
  document.getAnimations().forEach(a => { const t = a.effect && a.effect.target; if (t && a.id !== 'gskip' && (main.contains(t) || t === nav)) a.pause(); });
  const outs = [...main.querySelectorAll('.gwelcome, .gdot')], parts = [...main.querySelectorAll('.gi'), nav].filter(Boolean);
  if (!gSkipT2) gSkipOut = outs.some(e => +getComputedStyle(e).opacity > .005);
  const go = (e, to) => { e.getAnimations().forEach(a => { if (a.id === 'gskip') a.cancel(); }); const c = getComputedStyle(e), from = {opacity: c.opacity};
    if (e === nav) { from.transform = c.transform; to.transform = 'none'; } e.animate([from, to], opt).currentTime = el; };
  if (gSkipOut) outs.forEach(e => go(e, {opacity: 0})); else parts.forEach(e => go(e, {opacity: 1}));
  if (gSkipT2) return;
  gSkipT2 = setTimeout(() => {
    if (!gFresh) { gSkipGo = () => { clearTimeout(gSkipT3); gSkipGo = null; done(); }; gSkipT3 = setTimeout(gSkipGo, Math.max(0, GI_HOLD_MAX - (Date.now() - gSkipAt))); return; }
    done();
  }, Math.max(0, GI_SKIP - el));
  const done = () => {
    const out = gSkipOut; gSkipT2 = null; gIntroSkipping = false;
    if (nav) nav.getAnimations().forEach(a => a.cancel());
    gIntroEnd();
    if (!out) return;
    gIntroFading = true; setTimeout(() => { gIntroFading = false; }, GI_SKIP);
    const o = {duration: GI_SKIP, easing: opt.easing};
    main.animate([{opacity: 0}, {opacity: 1}], o); if (nav) nav.animate([{opacity: 0, transform: 'translateY(100%)'}, {opacity: 1, transform: 'none'}], o);
  };
}
function gIntroSkipNow(){
  if (gIntroSkipping || gIntroOver) return;
  gSkipT = gT(); gSkipAt = Date.now(); gIntroSkipping = true; clearTimeout(gIntroT); clearTimeout(gHoldT); clearTimeout(gHoldCap); if (gHoldAt) { gHeld += Date.now() - gHoldAt; gHoldAt = 0; }
  gSkipApply();
}
let gIntroFading = false;
let gIntroSkipping = false;
let gTabSwallow = false;
const gTabAt = e => { const n = document.querySelector('nav'); if (!n || e.clientX == null) return null;
  return [...n.querySelectorAll('.tab[data-view]')].find(t => { const r = t.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; }) || null; };
['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, e => {
  if (!document.documentElement.classList.contains('gintro')) return;
  e.preventDefault(); e.stopPropagation();
  const tab = ev === 'pointerdown' && gTabAt(e);
  if (tab && tab.dataset.view !== view) { gTabSwallow = true; setTimeout(() => { gTabSwallow = false; }, 600); gIntroSkipping = false; clearTimeout(gSkipT2); gSkipT2 = null; gIntroEnd(); view = tab.dataset.view; delMode = false; render(); scrollTo(0, 0); return; }
  gIntroSkipNow();
}, true));
document.addEventListener('click', e => { if (gTabSwallow) { gTabSwallow = false; e.preventDefault(); e.stopPropagation(); } }, true);
document.addEventListener('click', e => { if (gIntroSkipping || gIntroFading) { e.preventDefault(); e.stopPropagation(); } }, true);
const GW_NONE = 1000;
let gwT = null, gwPoll = null, gwBlur = false;
function gwOnBlur(){ if (!gwBlur) { gwBlur = true; clearTimeout(gwT); } }
function gwOnFocus(){ if (gwBlur) gwGo(); }
function gwOnTap(){ gwGo(); }
function gWaitStart(){
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  gWait = true; gwBlur = false;
  addEventListener('blur', gwOnBlur); addEventListener('focus', gwOnFocus);
  ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, gwOnTap, true));
  if (!document.hasFocus()) gwOnBlur();
  gwPoll = setInterval(() => { if (!gwBlur && !document.hasFocus()) gwOnBlur(); else if (gwBlur && document.hasFocus()) gwGo(); }, 100);
  gwT = setTimeout(() => { if (!gwBlur) gwGo(); }, GW_NONE);
}
function gwGo(){
  if (!gWait) return; gWait = false; clearTimeout(gwT); clearInterval(gwPoll);
  removeEventListener('blur', gwOnBlur); removeEventListener('focus', gwOnFocus);
  ['pointerdown', 'keydown'].forEach(ev => document.removeEventListener(ev, gwOnTap, true));
  if (view === 'garage') render();
}
let gEmptyFade = 0;
const gOrder = l => { if (!(VED && VED.top)) return l; const i = l.findIndex(v => v.id === VED.id); return i > 0 ? [l[i], ...l.slice(0, i), ...l.slice(i + 1)] : l; };
const GLAZY_N = 24, GLAZY_STEP = 30;
let gLazyOK = true, gLazyRun = 0;
['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach(t => addEventListener(t, () => { gLazyOK = false; }, {capture: true, passive: true, once: true}));
function gLazyList(list, o){
  const run = ++gLazyRun, lazy = gLazyOK && list.length > GLAZY_N * 2 && scrollY < 1 && !VED && !IED && !dragMode() && !delMode;
  if (!lazy) return list.map(v => vehCard(v, o)).join('');
  let at = GLAZY_N;
  const step = () => { if (run !== gLazyRun || view !== 'garage') return;
    const l = main.querySelector('.vlist:not(.soldlist)'); if (!l) return;
    const t = document.createElement('template'); t.innerHTML = list.slice(at, at + GLAZY_STEP).map(v => vehCard(v, o)).join(''); at += GLAZY_STEP;
    const add = [...t.content.children]; l.append(t.content);
    const r = {querySelectorAll: q => add.flatMap(e => [...e.querySelectorAll(q)]), querySelector: q => { for (const e of add) { const x = e.querySelector(q); if (x) return x; } return null; }};
    specFitCards(r); fitPlates(r);
    if (at < list.length) requestAnimationFrame(step); };
  requestAnimationFrame(() => requestAnimationFrame(step));
  return list.slice(0, GLAZY_N).map(v => vehCard(v, o)).join(''); }
const GERR_MS = 250; let gErrSeen = '', gErrIn = 0, gErrOut = 0, gErrLast = '';
function gErrHTML(){
  const now = Date.now();
  if (gErr !== gErrSeen) { if (gErr && !gErrSeen) gErrIn = now; if (!gErr && gErrSeen) { gErrOut = now; gErrLast = gErrSeen; } gErrSeen = gErr; }
  if (gErr) return `<p class="gerr gin" style="animation-delay:-${Math.min(GERR_MS, now - gErrIn)}ms">${esc(gErr)}</p>`;
  if (now - gErrOut < GERR_MS) return `<p class="gerr gout" style="animation-delay:-${now - gErrOut}ms" aria-hidden="true">${esc(gErrLast)}</p>`;
  return '';
}
function garageHTML(){
  if (!ME) return gateHTML();
  const all = myVehicles();
  if (all || gErr) gHold = false;
  if (gHold || gWait || gQWait()) return '<i class="ghold" hidden></i>';
  if (gQuick && all && !gIntroOver && !gIntroAt && !matchMedia('(prefers-reduced-motion: reduce)').matches) { if (!all.length) gQuick = false; else { gIntroOver = true; gWaveNext = true; waveOn = true; } }
  const act = all ? all.filter(v => !v.sold) : [], sold = all ? all.filter(v => v.sold) : [];
  if (all) { if (gPrevN === 0 && act.length === 1) gaddFade = Date.now(); if (gPrevN > 0 && act.length === 0) gEmptyFade = Date.now(); gPrevN = act.length; }
  const it = all ? gIntroNow() : -1, gi = ms => it < 0 ? ['', ''] : [' gi', ` style="animation-delay:${gMs(ms - it)}ms"`];
  return `<header class="top who${gi(G().head)[0]}${it < 0 ? '' : ' gi1'}"${gi(G().head)[1]}><button class="udot" data-act="mhex" aria-label="show your color">${dot(ME.color, 'big', ME.username)}</button><h1 class="ttl">@${esc(ME.username)}${vb(ME)}<span class="uhex ${myHex ? 'show' : ''}" style="color:${esc(ME.color)}">${esc(ME.color)}</span></h1>${gErrHTML()}</header>
    ${!all ? `<p class="empty">loading your garage…</p>` : `<div class="gbar${gi(G().sum)[0]}"${gi(G().sum)[1]}><p class="gsum">${gSum(act)}</p><span class="gtools">${act.length ? `<button class="gadd ${Date.now() - gaddFade < 450 ? 'fadein' : ''}" style="animation-delay:-${Math.min(450, Date.now() - gaddFade)}ms" data-act="addveh" aria-label="add vehicle">${PLUS}</button>` : ''}${act.length > 1 || sold.length > 1 ? `<button class="sorttog ${sortOpen ? 'on' : ''}" data-act="sorttog">sort</button>` : ''}</span></div>
      ${act.length > 1 || sold.length > 1 ? sortHTML() : ''}
      <div class="vlist ${dragMode() ? 'dragmode' : ''} ${delMode ? 'delmode' : ''}${gi(G().add)[0]}"${gi(G().add)[1]}>${gLazyList(gOrder(sortVehBy(act)), {own: true, grip: act.length > 1, site: SITE_PROFILES.includes(ME.username), noBuy: NO_BUY.includes(ME.username)})}</div>`}
    ${all && !act.length ? `<div class="addwrap${gi(G().add)[0]}${it < 0 && Date.now() - gEmptyFade < 600 ? ' gain' : ''}"${it < 0 && Date.now() - gEmptyFade < 600 ? ` style="animation-delay:-${Date.now() - gEmptyFade}ms"` : gi(G().add)[1]}><button class="addveh" data-act="addveh"><span>${PLUS}add vehicle</span></button></div>` : ''}
    ${it >= 0 ? gIntroHTML(it) : ''}
    ${sold.length ? `<h2 class="sechead soldh${soldShut ? ' shut' : ''}${gi(G().add)[0]}"${gi(G().add)[1]}><button class="soldtap" data-act="soldtap" aria-expanded="${!soldShut}">sold<span class="schv"><i class="chv r" aria-hidden="true"></i></span></button></h2><div class="vlist soldlist ${soldShut ? 'shut' : ''} ${dragMode() ? 'dragmode' : ''} ${delMode ? 'delmode' : ''}${gi(G().add)[0]}"${gi(G().add)[1]}>${sortVehBy(sold).map(v => vehCard(v, {own: true, grip: sold.length > 1, site: SITE_PROFILES.includes(ME.username), noBuy: NO_BUY.includes(ME.username)})).join('')}</div>` : ''}
`;
}
const SORTS = [['year', 'year'], ['owned', 'time owned'], ['price', 'price'], ['custom', 'custom']];
const locOn = () => !!(ME && ME.kind === 'dealer') && new Set((myVehicles() || []).map(placeOf).filter(Boolean)).size > 1;
const sortsNow = () => locOn() ? [SORTS[0], ['loc', 'location'], ...SORTS.slice(1)] : SORTS;
const placeOf = v => { const st = String(v.state || '').toLowerCase(), pl = ((ME && ME.dealer && ME.dealer.places) || []).find(x => x[0] === st); return (pl ? pl[1] : st) || null; };
let sortOpen = false;
const dpSet = () => document.documentElement.style.setProperty('--dp', 1 / (devicePixelRatio || 1) + 'px');
dpSet(); addEventListener('resize', dpSet);
function toggleSort(){
  const was = dragMode(); sortOpen = !sortOpen; if (sortOpen && delMode) setDel(false);
  const row = main.querySelector('.gsortrow'), btn = main.querySelector('.sorttog'), lists = main.querySelectorAll('.vlist');
  if (row) {
    const t = row.style.transition; row.style.transition = 'none'; row.style.maxHeight = 'none';
    const h = row.getBoundingClientRect().height; row.style.maxHeight = ''; row.getBoundingClientRect(); row.style.transition = t;
    document.documentElement.style.setProperty('--sorth', h + 'px'); row.classList.toggle('open', sortOpen);
  }
  if (btn) btn.classList.toggle('on', sortOpen);
  if (was !== dragMode()) { dragShift(lists, dragMode()); gripsSync(); }
  if (dragMode()) collapseForDrag();
}
const sortShut = () => { if (sortOpen) toggleSort(); };
const sortRoom = () => { const r = main.querySelector('.gsortrow'); if (!r) return 0; const c = getComputedStyle(r); return r.getBoundingClientRect().height + parseFloat(c.marginTop) + parseFloat(c.marginBottom); };
const SHIFT_MS = 250, SHIFT_HALF = SHIFT_MS / 2;
function dragShift(lists, on){
  const cards = [...lists].flatMap(l => [...l.querySelectorAll(':scope > .veh.gripped')]);
  if (!cards.length || main.classList.contains('ghosted') || SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches) { lists.forEach(l => l.classList.toggle('dragmode', on)); return; }
  const lines = cards.map(c => c.querySelector('.vhead .vs')), box = el => el ? el.getBoundingClientRect() : null;
  const b0 = lines.map(box);
  cards.forEach(c => { c.style.transition = 'none'; });
  lists.forEach(l => l.classList.toggle('dragmode', on));
  const b1 = lines.map(box);
  lists.forEach(l => l.classList.toggle('dragmode', !on));
  cards.forEach(c => { c.getBoundingClientRect(); c.style.transition = ''; });
  const moved = lines.map((el, i) => el && b0[i] && b1[i] && Math.abs(b0[i].height - b1[i].height) > .5 ? [el, b0[i], b1[i]] : null).filter(Boolean);
  moved.forEach(([el, a, b]) => {
    el.style.width = a.width + 'px'; el.style.height = a.height + 'px'; el.style.overflow = 'visible'; el.getBoundingClientRect();
    el.style.transition = `height ${SHIFT_MS}ms ${EASE}, opacity ${SHIFT_HALF}ms ease`;
    el.style.height = b.height + 'px'; el.style.opacity = '0';
  });
  lists.forEach(l => l.classList.toggle('dragmode', on));
  if (!moved.length) return;
  setTimeout(() => moved.forEach(([el, , b]) => { el.style.width = b.width + 'px'; el.style.opacity = ''; }), SHIFT_HALF);
  setTimeout(() => moved.forEach(([el]) => { ['width', 'height', 'overflow', 'transition', 'opacity'].forEach(k => { el.style[k] = ''; }); }), SHIFT_MS + 20);
}
function collapseForDrag(){
  const open = [...main.querySelectorAll('.vlist .veh.open')]; if (!open.length) return;
  open.forEach(c => {
    const body = c.querySelector('.vbody'), h0 = c.getBoundingClientRect().height; if (!body) return;
    body.classList.add('vout'); c.style.height = h0 + 'px'; c.getBoundingClientRect();
    c.style.transition = `height ${VEH_MS}ms ${VEH_EASE}`; c.style.height = (h0 - body.getBoundingClientRect().height) + 'px';
  });
  setTimeout(() => {
    open.forEach(c => { const b = c.querySelector('.vhead[data-k]'); if (b) openVeh[b.dataset.k] = false; });
    render();
  }, VEH_MS + 20);
}
const sortBy = () => (b => b === 'loc' && !locOn() ? 'custom' : b)((S.meta.gsort && S.meta.gsort.by) || 'custom');
const dragMode = () => sortOpen && sortBy() === 'custom';
const modelYear = v => { const m = v.name.match(/^\s*((?:19|20)\d\d)\b/); return m ? +m[1] : null; };
function sortVehBy(list){ return sortList(list, S.meta.gsort); }
function sortList(list, g){
  if (!g || !g.by || g.by === 'custom' || (g.by === 'loc' && !locOn())) return list;
  const key = g.by === 'year' ? modelYear : g.by === 'owned' ? (v => !v.date || (v.sold && !v.soldOn) ? null : fromISO(v.sold ? v.soldOn : todayISO()) - fromISO(v.date)) : (v => v.total || null);
  const dir = g.asc ? 1 : -1;
  if (g.by === 'loc') return list.map((v, i) => [v, i, placeOf(v)]).sort((a, b) => (a[2] == null) - (b[2] == null) || (a[2] == null ? 0 : a[2].localeCompare(b[2]) * -dir) || a[1] - b[1]).map(x => x[0]);
  return list.map((v, i) => [v, i, key(v)]).sort((a, b) => (a[2] == null) - (b[2] == null) || (a[2] == null ? 0 : (a[2] - b[2]) * dir) || a[1] - b[1]).map(x => x[0]);
}
function sortHTML(){
  const g = S.meta.gsort || {}, by = sortBy();
  return `<div class="gsortrow ${sortOpen ? 'open' : ''}">${sortsNow().map(([k, t]) => `<button class="${by === k ? 'on' : ''}" data-act="gsort" data-k="${k}">${t}${by === k && k !== 'custom' ? `<i>${g.asc ? '↑' : '↓'}</i>` : ''}</button>`).join('')}</div>`;
}
const dragSlot = el => { const t = el.style.transform; el.style.transform = 'none'; const r = el.getBoundingClientRect(); el.style.transform = t; return r; };
const VEH_PAD = 'padding .25s var(--ease)';
const dragGlide = (el, before, at = dragSlot) => {
  const d = before - at(el).top; if (!d) return;
  el.style.transition = 'none'; el.style.transform = `translateY(${d}px)`;
  el.getBoundingClientRect();
  el.style.transition = 'transform .25s cubic-bezier(.2,.8,.2,1), ' + VEH_PAD; el.style.transform = '';
  const n = el._glide = (el._glide || 0) + 1;
  setTimeout(() => { if (el._glide === n && !el.classList.contains('dragging')) el.style.transition = ''; }, DRAG_GLIDE_MS + 40);
};
const dragLayout = el => { const r = el.getBoundingClientRect(), m = new DOMMatrixReadOnly(getComputedStyle(el).transform); return {top: r.top - m.m42, bottom: r.bottom - m.m42}; };
const dragAnchor = on => { document.documentElement.style.overflowAnchor = on ? 'none' : ''; };
const DRAG_GLIDE_MS = 250;
function dragBand(){ const n = document.querySelector('nav'); return [inlSafe(), n && n.getClientRects().length ? n.getBoundingClientRect().top : innerHeight]; }
function saveOrder(list){
  const ids = [...list.querySelectorAll('.veh')].map(x => x.dataset.id);
  { const was = garageOrder((S.g && S.g.vehicles) || []).map(v => v.id).filter(id => ids.includes(id)); if (was.length === ids.length && was.every((id, i) => id === ids[i])) return false; }
  const byId = dict(Object.fromEntries((S.g ? S.g.vehicles : []).map(v => [v.id, v])));
  const ops = ids.map((id, i) => ({kind: 'vehicle', id, fields: {order: i + 1}})).filter(o => byId[o.id] && +byId[o.id].order !== o.fields.order);
  if (!ops.length) return false;
  vPushAll(ops); for (const o of ops) applyLocal(S.g.vehicles, o);
  persist(); render(); flushG(); return true;
}
function startDrag(grip, e){
  if (gripKb) gripEnd(false);
  const card = grip.closest('.veh'), list = card.parentNode, startY = e.clientY, base = card.getBoundingClientRect().top;
  e.preventDefault(); card.classList.add('dragging');
  dragAnchor(true);
  const band = dragBand(), zone = card.offsetHeight, rate = (zone + (parseFloat(getComputedStyle(card).marginBottom) || 0)) / DRAG_GLIDE_MS;
  let y = startY, sy = scrollY, acc = 0, last = 0, raf = 0;
  const place = () => {
    let sib = card.previousElementSibling;
    while (sib && y < dragSlot(sib).top + sib.offsetHeight / 2) { const b4 = sib.getBoundingClientRect().top; list.insertBefore(card, sib); dragGlide(sib, b4); sib = card.previousElementSibling; }
    sib = card.nextElementSibling;
    while (sib && y > dragSlot(sib).top + sib.offsetHeight / 2) { const b4 = sib.getBoundingClientRect().top; list.insertBefore(sib, card); dragGlide(sib, b4); sib = card.nextElementSibling; }
    const nat = dragSlot(card).top;
    card.style.transform = `translateY(${y - startY - (nat - base)}px)`;
  };
  const move = ev => { y = ev.clientY; place(); };
  const tick = t => {
    raf = requestAnimationFrame(tick);
    const dt = last ? Math.min(t - last, 50) : 0; last = t;
    const up = y < startY && y - band[0] < zone, down = y > startY && band[1] - y < zone;
    const f = up ? Math.min(1, (zone - (y - band[0])) / zone) : down ? Math.min(1, (zone - (band[1] - y)) / zone) : 0;
    if (f && dt) { acc += (up ? -1 : 1) * f * rate * dt; const d = Math.trunc(acc); acc -= d; if (d) scrollBy(0, d); }
    if (scrollY !== sy) { sy = scrollY; place(); }
  };
  raf = requestAnimationFrame(tick);
  const end = () => {
    cancelAnimationFrame(raf); dragAnchor(false);
    removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
    card.style.transition = 'transform .15s cubic-bezier(.2,.8,.2,1), ' + VEH_PAD; card.style.transform = '';
    setTimeout(() => {
      card.classList.remove('dragging'); card.style.transition = '';
      saveOrder(list);
    }, DRAG_GLIDE_MS);
  };
  addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
}
let gripKb = null;
const gripSay = t => { const l = document.getElementById('gripLive'); if (!l) return; l.textContent = ''; setTimeout(() => { l.textContent = t; }, 60); };
const gripWhere = c => { const all = [...c.parentNode.querySelectorAll(':scope > .veh')]; return `position ${all.indexOf(c) + 1} of ${all.length}`; };
const gripName = c => { const v = findVeh(c.dataset.id); return (v && v.name) || 'vehicle'; };
const gripsSync = () => main.querySelectorAll('.grip').forEach(g => { const on = dragMode(); g.tabIndex = on ? 0 : -1; if (on) g.removeAttribute('aria-hidden'); else g.setAttribute('aria-hidden', 'true'); });
let gripBack = null;
const gripAfter = () => { if (gripKb && !gripKb.card.isConnected) { gripKb = null; dragAnchor(false); } if (gripBack && Date.now() < gripBack.until && (!document.activeElement || document.activeElement === document.body)) gripFocus(gripBack.id); };
addEventListener('pointerdown', () => { gripBack = null; }, true);
addEventListener('focusin', e => { if (gripBack && !(e.target.closest && e.target.closest('.grip'))) gripBack = null; });
const gripFocus = id => { const g = main.querySelector(`.veh[data-id="${CSS.escape(id)}"] .grip`); if (g) g.focus({preventScroll: true}); };
function gripInView(card){
  const [top, bot] = dragBand(), r = dragLayout(card), gap = parseFloat(getComputedStyle(card).marginBottom) || 0;
  if (r.top < top + gap) scrollBy(0, r.top - top - gap); else if (r.bottom > bot - gap) scrollBy(0, r.bottom - bot + gap);
}
function gripEnd(commit){
  const s = gripKb; if (!s) return; gripKb = null; dragAnchor(false);
  const {card, list} = s; if (!card.isConnected) return;
  const id = card.dataset.id, name = gripName(card), g = card.querySelector('.grip');
  if (g) g.setAttribute('aria-pressed', 'false');
  card.classList.remove('dragging'); card.style.transition = ''; card.style.transform = '';
  if (commit) {
    const where = gripWhere(card); gripBack = {id, until: Date.now() + 8000};
    saveOrder(list);
    gripSay(`dropped ${name}, ${where}`);
  } else {
    const cards = [...list.querySelectorAll(':scope > .veh')], tops = new Map(cards.map(c => [c, c.getBoundingClientRect().top]));
    list.insertBefore(card, s.next);
    if (g) g.focus({preventScroll: true});
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) cards.forEach(c => dragGlide(c, tops.get(c), dragLayout));
    gripSay(`cancelled, ${name} is back at ${gripWhere(card)}`);
  }
}
function gripKey(e){
  const g = e.target.closest && e.target.closest('.grip'); if (!g || e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
  if (gripKb && !gripKb.card.isConnected) { gripKb = null; dragAnchor(false); }
  const card = g.closest('.veh'), list = card.parentNode, k = e.key, name = gripName(card);
  if (!gripKb) {
    if (k !== ' ' && k !== 'Enter') return;
    e.preventDefault();
    gripKb = {card, list, next: card.nextElementSibling};
    card.classList.add('dragging'); g.setAttribute('aria-pressed', 'true'); dragAnchor(true);
    gripSay(`picked up ${name}, ${gripWhere(card)}. the up and down arrows move it, space drops it, escape cancels.`); return;
  }
  if (k === ' ' || k === 'Enter') { e.preventDefault(); gripEnd(true); }
  else if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); gripEnd(false); }
  else if (k === 'ArrowUp' || k === 'ArrowDown') {
    e.preventDefault();
    const up = k === 'ArrowUp', sib = up ? card.previousElementSibling : card.nextElementSibling;
    if (!sib || !sib.classList.contains('veh')) { gripSay(`${name}, ${gripWhere(card)}, the ${up ? 'first' : 'last'} place`); return; }
    const cb = card.getBoundingClientRect().top, sb = sib.getBoundingClientRect().top;
    list.insertBefore(sib, up ? card.nextElementSibling : card);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { dragGlide(sib, sb, dragLayout); dragGlide(card, cb, dragLayout); }
    gripInView(card);
    gripSay(`${name}, ${gripWhere(card)}`);
  }
}
main.addEventListener('keydown', gripKey);
main.addEventListener('focusout', e => { if (gripKb && e.target.closest && e.target.closest('.grip')) gripEnd(false); });
const HOLD_MS = 500, HOLD_SLOP = 10;
let hold = null, swallowClick = false;
function placeDel(fade){
  main.querySelectorAll('.vlist').forEach(l => {
    l.querySelectorAll(':scope > .vdel').forEach(b => b.remove());
    l.classList.toggle('delmode', delMode); if (!delMode) return;
    l.querySelectorAll(':scope > .veh').forEach(c => { const y = c.offsetTop - 8;
      l.insertAdjacentHTML('beforeend', `<button class="vdel ${fade ? '' : 'on'}" data-act="vdel" data-car="${esc(c.dataset.id)}" style="top:${y}px" aria-label="delete" tabindex="-1"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7 7 6 6M13 7l-6 6"/></svg><span class="vdt"></span></button>`); });
    if (fade) requestAnimationFrame(() => requestAnimationFrame(() => l.querySelectorAll(':scope > .vdel').forEach(b => b.classList.add('on'))));
  });}
const setDel = on => {
  delMode = on; if (on) return placeDel(true);
  main.querySelectorAll('.vdel.armed').forEach(calmDel);
  main.querySelectorAll('.vdel').forEach(b => b.classList.remove('on'));
  setTimeout(() => { if (!delMode) placeDel(); }, 220);
};
addEventListener('resize', () => placeDel());
const cancelHold = () => { if (hold) { clearTimeout(hold.t); hold = null; } };
main.addEventListener('pointerdown', e => {
  swallowClick = false; cancelHold();
  if (e.pointerType !== 'touch' || delMode || dragMode()) return;
  const h = e.target.closest('.vlist .veh .vhead'); if (!h) return;
  hold = {x: e.clientX, y: e.clientY, t: setTimeout(() => { hold = null; swallowClick = true; setDel(true); }, HOLD_MS)};
});
main.addEventListener('pointermove', e => { if (hold && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > HOLD_SLOP) cancelHold(); });
['pointerup', 'pointercancel'].forEach(t => main.addEventListener(t, cancelHold));
main.addEventListener('contextmenu', e => { if (matchMedia('(pointer:coarse)').matches && e.target.closest('.vlist .veh .vhead, .srch .brand')) e.preventDefault(); });
document.addEventListener('click', e => {
  if (swallowClick) { swallowClick = false; e.stopPropagation(); e.preventDefault(); return; }
  if (!delMode || (e.target.closest && e.target.closest('.vdel'))) return;
  const armed = main.querySelector('.vdel.armed');
  if (armed) calmDel(armed); else setDel(false);
  if (e.target.closest && e.target.closest('.vlist .veh')) { e.stopPropagation(); e.preventDefault(); }
}, true);
function calmDel(b){ clearTimeout(b._t); if (b._armed) { b.classList.add('calmd'); clearTimeout(b._ct); b._ct = setTimeout(() => b.classList.remove('calmd'), 300); } b._armed = 0; b.classList.remove('armed'); b.style.width = ''; }
function delTap(b){
  const v = findVeh(b.dataset.car); if (!v) return;
  if (b._armed) {
    if (Date.now() - b._armed < 350) return;
    calmDel(b); if ((myVehicles() || []).length <= 1) delMode = false;
    gOp({kind: 'vehicle', id: v.id, op: 'del'}); return;
  }
  const n = v.parts.length, t = b.querySelector('.vdt'); t.textContent = n ? `confirm delete · ${n} item${n === 1 ? '' : 's'}` : 'confirm delete';
  b.classList.add('armed'); b.style.width = 'auto'; const wa = b.offsetWidth; b.classList.remove('armed'); b.style.width = '30px'; b.getBoundingClientRect();
  b.classList.add('armed'); b.style.width = wa + 'px'; b._armed = Date.now(); b._t = setTimeout(() => calmDel(b), 4000);
}
main.addEventListener('pointerdown', e => { const g = e.target.closest('.grip'); if (g) startDrag(g, e); });
function findVeh(id){ return (myVehicles() || []).find(v => v.id === id); }

const moneyTxt = n => n == null || n === '' ? '' : (+n).toLocaleString('en-US', {minimumFractionDigits: +n % 1 ? 2 : 0, maximumFractionDigits: 2});
function commaInput(inp, pre = ''){
  inp.addEventListener('input', () => {
    const v = inp.value, at = inp.selectionStart ?? v.length;
    const digitsBefore = v.slice(0, at).replace(/[^\d.]/g, '').length;
    let raw = v.replace(/[^\d.]/g, '');
    const dot = raw.indexOf('.');
    if (dot >= 0) raw = raw.slice(0, dot + 1) + raw.slice(dot + 1).replace(/\./g, '').slice(0, 2);
    let [whole, frac] = raw.split('.'); if (whole.length > 9) whole = whole.slice(0, 9);
    let out = (whole ? (+whole).toLocaleString('en-US') : (frac != null ? '0' : '')) + (frac != null ? '.' + frac : '');
    if (out) out = pre + out;
    if (out === v) return;
    inp.value = out;
    let i = 0, seen = 0; while (i < out.length && seen < digitsBefore + (whole || frac == null ? 0 : 1)) { if (/[\d.]/.test(out[i])) seen++; i++; }
    try { inp.setSelectionRange(i, i); } catch (e) {}
  });
}
const sameDay = (car, part) => { const v = (myVehicles() || []).find(x => x.id === car); return v ? v.parts.filter(x => (x.date || '') === (part.date || '')) : []; };
function partSheet(car, carName, part){
  const t = todayISO(), ed = !!part;
  openSheet(`
    <div class="sheet-h ${ed && sameDay(car, part).length > 1 ? 'mvh' : ''}"><span>${ed ? 'edit item' : 'add item'} · ${esc(carName)}</span>${ed && sameDay(car, part).length > 1 ? `<span class="mvbtns"><button type="button" class="dnav" id="mvu" aria-label="move up" title="move up"><svg viewBox="0 0 10 7" aria-hidden="true"><path d="M1 6l4-4.5L9 6"/></svg></button><button type="button" class="dnav" id="mvd" aria-label="move down" title="move down"><svg viewBox="0 0 10 7" aria-hidden="true"><path d="M1 1l4 4.5L9 1"/></svg></button></span>` : ''}</div>
    <input id="pn" class="field" placeholder="what was it? (tires, oil change, etc)" autocomplete="off" autocapitalize="none" enterkeyhint="next" value="${ed ? esc(part.label || part.name) : ''}">
    <div class="amt-wrap gp"><span>$</span><input id="pa" inputmode="decimal" placeholder="0.00" autocomplete="off" enterkeyhint="done" value="${ed && part.price != null ? moneyTxt(part.price / 100) : ''}"></div>
    ${ME && (ME.hide_prices || ME.private) ? `<p class="pnote"><i class="vis r"></i><span>only you see prices. you can share them in <button type="button" class="tolink" id="toprof">profile</button>.</span></p>` : ''}
    <label class="pdate"><span>date</span><input id="pd" type="date" value="${ed ? esc(part.date || '') : t}" max="${t}"></label>
    <button class="primary" id="ok">${ed ? 'save' : 'add'}</button>
    ${ed ? `<button type="button" class="dellink" id="del">delete item</button>` : ''}`, b => {
    const pn = b.querySelector('#pn'), pa = b.querySelector('#pa'), pd = b.querySelector('#pd');
    commaInput(pa);
    if (!ed) pn.focus();
    const go = () => {
      const nm = lc(pn.value.trim()), raw = pa.value.replace(/[$,\s]/g, ''), c = raw === '' || /^0*\.?0*$/.test(raw) ? null : parseAmt(raw), d = ISO_RE.test(pd.value) ? pd.value : ed && !part.date ? null : t;
      if (!nm) { pn.classList.add('bad'); pn.focus(); return; }
      if (raw !== '' && c == null && !/^0*\.?0*$/.test(raw)) { pa.classList.add('bad'); pa.focus(); return; }
      closeSheet();
      const f = {vehicle: car, name: nm, price: c == null ? null : c / 100, date: d};
      if (ed) for (const [k, x] of [['name', part.label || part.name], ['price', part.price == null ? null : part.price / 100], ['date', part.date]]) if (f[k] === x) delete f[k];
      gOp({kind: 'item', id: ed ? part.id : newId('i'), fields: f});
    };
    b.querySelector('#ok').onclick = go;
    if (ed && b.querySelector('#mvu')) {
      const mv = d => {
        const row = sameDay(car, part), i = row.findIndex(x => x.id === part.id), j = i + d; if (i < 0 || j < 0 || j >= row.length) return;
        row.splice(j, 0, row.splice(i, 1)[0]);
        row.forEach((x, k) => { if (x.ord === k + 1) return; gOp({kind: 'item', id: x.id, fields: {vehicle: car, ord: k + 1}}); });
        place();
      };
      const place = () => { const row = sameDay(car, part), i = row.findIndex(x => x.id === part.id); b.querySelector('#mvu').disabled = i <= 0; b.querySelector('#mvd').disabled = i < 0 || i >= row.length - 1; };
      b.querySelector('#mvu').onclick = () => mv(-1); b.querySelector('#mvd').onclick = () => mv(1); place();
    }
    if (b.querySelector('#toprof')) b.querySelector('#toprof').onclick = () => { closeSheet(); view = 'profile'; render(); scrollTo(0, 0); flashSwitch(ME && ME.private ? 'private' : 'hide_prices'); };
    if (ed) armDelete(b.querySelector('#del'), 'this can’t be undone.', () => { closeSheet(); gOp({kind: 'item', id: part.id, op: 'del'}); });
    pn.oninput = () => pn.classList.remove('bad'); pa.oninput = () => pa.classList.remove('bad');
    pn.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); pa.focus(); } };
    pa.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
  });
}
const DEL_MS = 450;
let gDelHold = 0, gDelT = null;
function gDelete(id){
  const op = () => gOp({kind: 'vehicle', id, op: 'del'});
  const card = view === 'garage' && main.querySelector(`.vlist .card.veh[data-id="${CSS.escape(id)}"]`);
  if (!card || SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches) return op();
  const key = e => e.dataset.id ? 'c:' + e.dataset.id : e.matches('.sechead.soldh') ? 'sold' : e.matches('.addwrap') ? 'add' : '';
  const parts = () => [...main.querySelectorAll('.vlist > .card.veh, .sechead.soldh, .addwrap')];
  const before = new Map(); parts().forEach(e => { const k = key(e); if (k && e !== card) before.set(k, e.getBoundingClientRect().top); });
  const r = card.getBoundingClientRect(), gh = card.cloneNode(true), inSold = !!card.closest('.soldlist');
  gh.removeAttribute('id'); gh.querySelectorAll('[id]').forEach(x => x.removeAttribute('id'));
  gDelHold = Date.now() + DEL_MS + 50; op();
  const list = main.querySelector(inSold ? '.vlist.soldlist' : '.vlist:not(.soldlist)') || main.querySelector('.vlist');
  if (list) { if (getComputedStyle(list).position === 'static') list.style.position = 'relative'; const lr = list.getBoundingClientRect();
    Object.assign(gh.style, {position: 'absolute', left: r.left - lr.left + 'px', top: r.top - lr.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: 0, zIndex: 0, pointerEvents: 'none'});
    list.append(gh); gh.animate([{opacity: 1}, {opacity: 0}], {duration: INL_FADE, easing: EASE, fill: 'forwards'}).onfinish = () => gh.remove(); }
  parts().forEach(e => { if (e === gh) return; const t0 = before.get(key(e)); if (t0 == null) return; const dy = t0 - e.getBoundingClientRect().top; if (Math.abs(dy) < .5) return;
    e.style.position = e.style.position || 'relative'; e.style.zIndex = 1;
    e.animate([{transform: `translateY(${dy}px)`}, {transform: 'none'}], {duration: DEL_MS, easing: EASE}).onfinish = () => { e.style.zIndex = ''; }; });
}
function delGhost(gh, x, y, w){
  gh.removeAttribute('id'); gh.setAttribute('aria-hidden', 'true'); gh.tabIndex = -1; gh.querySelectorAll('*').forEach(e => { e.style.animation = 'none'; });
  Object.assign(gh.style, {position: 'absolute', left: x + 'px', top: y + 'px', width: w + 'px', margin: 0, pointerEvents: 'none', transition: 'none', animation: 'none'});
}
function armDelete(btn, note, go, ask){
  if (!btn) return;
  const label = btn.textContent, n = document.createElement('p');
  const inb = btn.classList.contains('dellink');
  if (!inb) { n.className = 'delnote'; n.textContent = note; btn.after(n); }
  let armed = 0, t = null;
  const calm = slow => { const was = armed, row = btn.closest('.vacts, .iedacts'); let wait = false; armed = 0; clearTimeout(t);
    const soft = was && btn.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (soft && row) { const rr = row.getBoundingClientRect(), br = btn.getBoundingClientRect(), gh = btn.cloneNode(true);
      gh.removeAttribute('id'); gh.classList.add('dgone'); gh.querySelectorAll('*').forEach(x => { x.style.animation = 'none'; });
      if (getComputedStyle(row).position === 'static') row.style.position = 'relative';
      Object.assign(gh.style, {position: 'absolute', left: br.left - rr.left - row.clientLeft + 'px', top: br.top - rr.top - row.clientTop + 'px', width: br.width + 'px', margin: 0, pointerEvents: 'none', transition: 'none'});
      row.append(gh); gh.animate([{opacity: 1}, {opacity: 0}], {duration: slow === true ? 450 : 250, easing: 'ease', fill: 'forwards'}).onfinish = () => gh.remove(); wait = true; }
    else if (soft && inb) { const gh = btn.cloneNode(true); delGhost(gh, btn.offsetLeft, btn.offsetTop, btn.getBoundingClientRect().width); gh.classList.add('dgone'); btn.after(gh);
      gh.animate([{opacity: 1}, {opacity: 0}], {duration: slow === true ? 450 : 250, easing: 'ease', fill: 'forwards'}).onfinish = () => gh.remove();
      btn.classList.add('dout'); clearTimeout(btn._dq); btn._dq = setTimeout(() => btn.classList.remove('dout'), slow === true ? 960 : 560); wait = true; }
    if (was && row) { row.classList.remove('dback', 'dslow', 'dwait'); row.offsetWidth; row.classList.add('dback'); if (wait) row.classList.add('dwait'); if (slow === true) row.classList.add('dslow'); clearTimeout(row._dt); row._dt = setTimeout(() => row.classList.remove('dback', 'dslow', 'dwait'), wait ? (slow === true ? 960 : 560) : 510); } if (inb && slow === true) { btn.classList.add('slow'); clearTimeout(btn._st); btn._st = setTimeout(() => btn.classList.remove('slow'), wait ? 960 : 510); } btn.classList.remove('armed', 'din'); n.classList.remove('show'); swap(label);
    document.removeEventListener('pointerdown', away, true); };
  const away = e => { if (!btn.contains(e.target)) calm(); };
  const swap = txt => {
    const html = `<span class="dtxt">${esc(txt)}</span>${inb && armed ? `<span class="dnote">${esc(note)}</span>` : ''}`;
    if (!inb) { btn.innerHTML = html; return; }
    if (btn.closest('.vacts, .iedacts') || btn.classList.contains('dout')) { btn.style.width = ''; btn.innerHTML = html; return; }
    const w0 = btn.getBoundingClientRect().width;
    btn.style.transitionProperty = '--bgt,color'; btn.style.width = ''; btn.innerHTML = html;
    const w1 = btn.getBoundingClientRect().width;
    btn.style.width = w0 + 'px'; btn.offsetWidth; btn.style.transitionProperty = ''; btn.style.width = w1 + 'px';
    clearTimeout(btn._wt); btn._wt = setTimeout(() => { btn.style.width = ''; }, btn.classList.contains('din') ? 540 : btn.classList.contains('slow') ? 490 : 290);
  };
  btn.onclick = () => {
    if (armed && Date.now() - armed > 350) { calm(); go(); return; }
    if (armed) return;
    const row = inb && btn.closest('.vacts, .iedacts'), soft = inb && btn.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const olds = !soft ? [] : !row ? [btn] : [...row.children].filter(e => e === btn || (!e.classList.contains('dwas') && !e.classList.contains('dgone') && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden'));
    const rr = row && row.getBoundingClientRect(), at = olds.map(e => { const r = e.getBoundingClientRect(); return row ? [r.left - rr.left - row.clientLeft, r.top - rr.top - row.clientTop, r.width] : [e.offsetLeft, e.offsetTop, r.width]; });
    const ghs = olds.map(e => e.cloneNode(true));
    btn.classList.remove('dout'); armed = Date.now(); btn.classList.add('armed'); if (soft) btn.classList.add('din'); n.classList.add('show'); swap(ask || 'confirm delete');
    if (row && ghs.length && getComputedStyle(row).position === 'static') row.style.position = 'relative';
    ghs.forEach((gh, i) => { delGhost(gh, at[i][0], at[i][1], at[i][2]); gh.classList.add('dwas'); if (row) row.append(gh); else btn.after(gh);
      gh.animate([{opacity: 1}, {opacity: 0}], {duration: 250, easing: 'ease', fill: 'forwards'}).onfinish = () => gh.remove(); });
    document.addEventListener('pointerdown', away, true);
    t = setTimeout(() => calm(true), 4000);
  };
}
const SHOW_INTERIOR = false;
const EXT_COLORS = [['white', '#f4f4f1'], ['pearl', '#e9e4d8'], ['silver', '#dfdfdf'], ['grey', '#8e9297'], ['gunmetal', '#55595e'], ['charcoal', '#34363a'],
  ['black', '#111111'], ['red', '#b3171f'], ['maroon', '#6b1a20'], ['orange', '#e2621b'], ['yellow', '#f2c230'], ['champagne', '#cdbb94'],
  ['tan', '#b89a6e'], ['brown', '#5b3a29'], ['bronze', '#876b42'], ['olive', '#5b6338'], ['green', '#2e6b3a'], ['dark green', '#1f3d2b'],
  ['teal', '#1f7a7a'], ['light blue', '#6fa3d8'], ['blue', '#2f5ccb'], ['navy', '#1c2a4a'], ['purple', '#5a3a7a']];
const BRK_COLORS = [['pscb', '#fdfdfd'], ['pccb', '#ffdd52'], ['black', '#111111'], ['gunmetal', '#55595e'], ['silver', '#dfdfdf'], ['red', '#e73432'], ['yellow', '#fae826']];
const HEX_WAS = dict({'#c3c6c9': ['silver', '#dfdfdf'], '#ffde00': ['speed yellow', '#ffdd52'], '#f4c13e': ['speed yellow', '#ffdd52'], '#fdcb1d': ['speed yellow', '#ffdd52'], '#eaeaea': ['carrara white', '#edeef0']}), BRK_WAS = dict({'#ffde00': ['pccb', '#ffdd52'], '#fdcb1d': ['pccb', '#ffdd52'], '#c3c6c9': ['silver', '#dfdfdf'], '#fee205': ['yellow', '#fae826'], '#fffc00': ['yellow', '#fae826'], '#eaeaea': ['white', '#f4f4f1']});
const hexName = h => { h = hex6(h); return h ? ([...EXT_COLORS, ...WHEEL_PTS, ...ptsAll(''), ...P911].find(c => hex6(c[1]) === h) || [])[0] || '' : ''; };
const wheelName = w => { if (!Array.isArray(w)) return ''; const t = String(w[1] || '').toLowerCase(), ns = [...(Array.isArray(w[0]) ? w[0] : [w[0]]), w[2]].filter(Boolean).map(hexName).filter(Boolean);
  return !t || [1, 2, 3].some(n => ns.slice(0, n).join('/') === t) ? ns.join('/') || t : t; };
const namedHex = (n, mk = '') => { n = progStrip(String(n || '').toLowerCase()).trim(); const p = n && [...EXT_COLORS, ...ptsAll(mk), ...P911].find(x => x[0] === n); return p ? hex6(p[1]) : ''; };
function hexWas(x){
  if (x && x.dealer && !hex6(x.paint)) { const h = namedHex(x.paint_name, carMake(x.name)); if (h) x.paint = h; }
  if (!x || x.dealer) return x;
  ['paint', 'accent', 'interior'].forEach(k => { const w = HEX_WAS[String(x[k] || '').toLowerCase()], n = String(x[k + '_name'] || '').toLowerCase(); if (w && (!n || n === w[0])) x[k] = w[1]; });
  const sp = x.specs && typeof x.specs === 'object' ? x.specs : null;
  if (sp) [['wheel', HEX_WAS], ['brake', BRK_WAS]].forEach(([k, m]) => { const c = sp[k], w = Array.isArray(c) && m[String(c[0] || '').toLowerCase()]; if (w && (!c[1] || c[1] === w[0])) c[0] = w[1]; });
  return x;
}
const INT_COLORS = [['white', '#f4f4f4'], ['light grey', '#c9c9c9'], ['grey', '#8a8a8a'], ['cream', '#efe6d2'], ['beige', '#d9c9a8'],
  ['tan', '#b8935f'], ['saddle', '#8b5a2b'], ['brown', '#4e3423'], ['black', '#151515'], ['red', '#8e1b1b'], ['blue', '#2c3e66']];
const colorWord = (n, ...lists) => { const t = ' ' + String(n || '').toLowerCase().replace(/\bgray\b/g, 'grey').replace(/[^a-z0-9]+/g, ' ') + ' ';
  let best = null; for (const L of lists) for (const [w, h] of L) { const i = t.indexOf(' ' + w + ' '); if (i >= 0 && (!best || i < best[0] || (i === best[0] && w.length > best[1].length))) best = [i, w, h]; }
  return best ? best[2] : ''; };
function hslHex(h, s, l){
  s /= 100; l /= 100;
  const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = n => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))))).toString(16).padStart(2, '0');
  return '#' + f(0) + f(8) + f(4);
}
function hsvHex(h, s, v){
  const f = n => { const k = (n + h / 60) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, '0'); };
  return '#' + f(5) + f(3) + f(1);
}
function hexHsv(c){
  const n = parseInt(c.slice(1), 16), r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), d = mx - Math.min(r, g, b);
  const h = !d ? 0 : mx === r ? 60 * (((g - b) / d + 6) % 6) : mx === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
  return {h, s: mx ? d / mx : 0, v: mx};
}
const PTS = [["absolute red","#cc0000"],["acid green","#d4ec53"],["adria blue","#6797bf"],["adriatic blue","#1b96ec"],["aetna blue","#74a1ad"],["aga blue","#216ca5"],["agate grey metallic","#8793a1"],["alaska blue metallic","#017cb0"],["albert blue","#0e407f"],["alex grey","#b2b2b2"],["algarve blue metallic","#446daa"],["almond beige metallic","#c8b08e"],["alpine white","#edefec"],["amaranth red metallic","#ae2e43"],["amaranth violet","#6557a6"],["amazon green metallic","#005086"],["amazonas green metallic","#244e65"],["amethyst metallic","#483a5c"],["amethyst pearl","#441426"],["ancona blue metallic","#5d70b3"],["andorra red metallic","#5a3132"],["anthracite brown metallic","#574b41"],["anthracite metallic","#5a606e"],["apple green","#a1d433"],["apricot beige","#edcda7"],["aqua blue metallic","#214fbd"],["aquamarine","#446c9d"],["aquamarine blue","#1c4394"],["aquamarine metallic","#6595bd"],["arctic grey","#a8b2be"],["arctic silver metallic","#dce2f0"],["arena red metallic","#70293b"],["argus brown metallic","#857a73"],["arlo green metallic","#2c525c"],["arrow blue","#0093fd"],["arrow grey metallic","#92989e"],["ascari blue metallic","#14529b"],["ascot green","#51e051"],["ash gold metallic","#c9a35a"],["ashley green","#618653"],["atacama yellow","#e0a126"],["atlas grey metallic","#62656f"],["atoll blue metallic","#2888b5"],["aubergine","#631443"],["audrain green metallic","#3b6955"],["auratium green","#5ba989"],["avalon green metallic","#4e5d66"],["aventurine green metallic","#3d4c45"],["avocado green metallic","#355041"],["aztec silver","#d8d4d1"],["azure blue","#2e3a4c"],["azure metallic","#2c7abe"],["azurite blue","#233758"],["azzuro thetys metallic","#b1cee3"],["azzurro california metallic","#abcde9"],["bahama blue","#0857cd"],["bahama yellow","#ffa519"],["bahia red","#c42d4d"],["bali blue","#1f3d87"],["baltic blue metallic","#39568e"],["bamboo beige","#f7de9b"],["bamboo metallic","#d0cdc4"],["barents blue metallic","#12486e"],["barnato green","#313a3a"],["basalt black metallic","#35332f"],["beige grey","#e2e1d0"],["beluga brown metallic","#5f5049"],["berber yellow","#dfc413"],["beryll metallic","#3acac8"],["biarritz white","#eff4ee"],["birch green","#dbff4e"],["biscay blue metallic","#6e829d"],["bitter chocolate","#a3580d"],["black","#080808"],["black metallic","#1b1c1f"],["black olive","#434a3a"],["black pearl","#232325"],["black sapphire metallic","#1f2022"],["black stone","#1a1a1a"],["blood orange","#f43705"],["blue metallic","#1c4e97"],["blue turquoise","#0394eb"],["brewster green","#06371c"],["brilliant black","#112325"],["brilliant turquoise metallic","#1b4e5f"],["british racing green","#05520e"],["british racing green metallic","#2e5b53"],["brocade red","#5b2028"],["brown metallic","#573830"],["burgundy red","#551932"],["burgundy red metallic","#270c10"],["bush green","#699f5e"],["byzantine gold","#dd874a"],["camouflage green metallic","#5c696c"],["caramel brown","#e17041"],["carbon black metallic","#323749"],["carbon grey metallic","#666062"],["carbon steel grey metallic","#6e7985"],["carmine red","#bc020f"],["carmona red metallic","#713d4a"],["carrara white","#edeef0"],["carrara white metallic","#f6f8f7"],["cartagena yellow","#e6f1a5"],["casablanca beige metallic","#d8bc96"],["cashmere beige","#f4bc7f"],["cashmere grey metallic","#b2a7a4"],["cassis red metallic","#bc7f7a"],["centenaire silver","#d7d7d7"],["ceramic beige","#deb28a"],["chalk","#c7cbce"],["champagne yellow","#e5ce99"],["cherry black metallic","#060603"],["cherry metallic","#a12336"],["cherry red","#cb1a43"],["chestnut brown metallic","#86766a"],["chiffon white","#eaece4"],["china grey","#bdbdbd"],["chrome yellow","#f3ee48"],["classic red","#e31c23"],["classic silver metallic","#ece9e9"],["club blau","#0075e1"],["cobalt blue metallic","#2c56bc"],["coffee brown","#412810"],["coffee beige metallic","#ecdbc1"],["coffee black","#3c3733"],["cognac brown metallic","#a8715d"],["cognac metallic","#8b736a"],["colibri green metallic","#4f756d"],["colorado beige","#d0ccc2"],["conda green","#00a263"],["condor yellow","#f3db98"],["connaught green","#2e473e"],["continental orange","#fb5906"],["copenhagen blue","#024985"],["coppa florio blue","#a6e0f4"],["copper bronze metallic","#675348"],["copper brown metallic","#9e7966"],["copper metallic","#d1723a"],["copper ruby metallic","#490f1b"],["coral metallic","#b2786c"],["coral red metallic","#f95c53"],["cosmos blue metallic","#1e394a"],["creme white","#e8eade"],["crystal blue","#68b8cd"],["crystal green metallic","#91a499"],["crystal green pearl","#b8cfa8"],["crystal silver","#dfe5ea"],["crystal silver metallic","#dcdfe8"],["cuvée silver metallic","#e4e1d9"],["dalmatian blue","#212188"],["dark blue","#2a3856"],["dark blue metallic","#2b3d49"],["dark burgundy metallic","#453c3f"],["dark meteor grey metallic","#9e9d9f"],["dark night blue metallic","#31344a"],["dark olive metallic","#3e493f"],["dark sapphire metallic","#160e5d"],["dark sea blue","#101537"],["dark teal metallic","#1d5162"],["dawn blue metallic","#305a85"],["deep black","#141617"],["deep blue","#082848"],["deep blue metallic","#24324d"],["deep green metallic","#344943"],["delphi green metallic","#b9a427"],["desert beige metallic","#d5c18e"],["desert blue","#0849db"],["diamond beige metallic","#d5ccbd"],["diamond black metallic","#383a43"],["diamond blue metallic","#c3d2ef"],["diamond silver metallic","#a5c0de"],["dolomite grey metallic","#878d9f"],["dolomite silver metallic","#aabaca"],["dolphin grey","#e2e2d5"],["dove blue metallic","#526284"],["eberle green","#016838"],["eisblau","#71819e"],["electric silver metallic","#d6d5cc"],["elfenbein","#e1d19f"],["emerald green metallic","#04ab7f"],["espresso brown metallic","#6c6253"],["essmann green","#4d7a4b"],["estoril blue metallic","#6194b0"],["explosive gold chromaflair","#ddac2c"],["fashion gray","#cdd0d1"],["fashion grey","#c9d6df"],["fayence yellow","#fae635"],["felsengruen metallic","#a9b3ae"],["fern green","#01ce93"],["ferrari yellow","#f5d509"],["fire red","#e5091c"],["fish silver grey","#cdccd4"],["fish silver grey metallic","#c8c8c8"],["fjord green","#024642"],["flamingo metallic","#ece8de"],["flash green metallic","#77bfcf"],["forest green metallic","#29522b"],["fountain blue metallic","#bbcffa"],["fresco green metallic","#c8ded1"],["frozen berry metallic","#ccafb3"],["frozen blue metallic","#a2bbd2"],["gabon grey","#d9dade"],["gambia red","#c13349"],["garnet red metallic","#9c393c"],["gazelle metallic","#d2a379"],["gemini blue metallic","#75aef5"],["gemini grey metallic","#becad6"],["gentian blue metallic","#0438a1"],["geyser grey","#e8e5e0"],["geyser grey metallic","#c7bea2"],["glacier blue","#06bdeb"],["glacier metallic","#a7bdd4"],["glacier white","#d5e4be"],["glacier white metallic","#f0ece0"],["gold bronze metallic","#d0c8a8"],["gold metallic","#ffc046"],["golden green","#cebf62"],["golden yellow metallic","#fdb024"],["golf blue","#2971d5"],["gomera metallic","#094f4e"],["goodman grey","#656a6b"],["goodwood green metallic","#0b3c06"],["grand prix white","#f0f1eb"],["granite green metallic","#bbc9d8"],["graphite blue metallic","#6e94b9"],["graphite gray metallic","#3f3f3f"],["graphite green metallic","#6c706d"],["graphite grey","#454341"],["graphite grey metallic","#7c96a7"],["graphite metallic","#465165"],["green","#04d767"],["green yellow","#90df7a"],["grey black","#313743"],["grey blue metallic","#545d65"],["grigio campovolo","#d0d0d0"],["grigio granito metallic","#36343e"],["grigio telesto","#404a51"],["grigio telesto metallic","#404a51"],["grigio telesto pearl","#b1aea5"],["gt silver metallic","#c6cad0"],["gts red","#bd274a"],["guards red","#df021b"],["gulf blue","#96d0e5"],["gulf orange","#fb8943"],["havana black metallic","#3d3a3b"],["hellbronze metallic","#c1a573"],["heron grey","#e5e7e4"],["horizon blue metallic","#8fb1e1"],["hurricane grey metallic","#555555"],["ice green metallic","#d0dcd9"],["ice blue metallic","#789bc3"],["ice grey metallic","#d3dddf"],["ice white","#f8f8f8"],["iceberg silver metallic","#c8d2de"],["imola yellow","#e8d784"],["impulse red metallic","#ca6474"],["inari silver","#c2cbbb"],["indiana red metallic","#d95260"],["ipanema blue","#16adc8"],["ipanema blue metallic","#16adc8"],["ipanema brown metallic","#b26b30"],["iris blue metallic","#789eba"],["irish green","#0b430e"],["ivory","#efeeda"],["jade green","#01d8b9"],["java brown metallic","#745f51"],["java green metallic","#aedf5a"],["java pearl","#8e6a48"],["jazz brown metallic","#6c5644"],["jet black metallic","#040507"],["jet green metallic","#005150"],["kalahari beige metallic","#dccfbc"],["kalamata metallic matte","#6b5a32"],["kasbek green","#1f4b3a"],["kiln red metallic","#cb4238"],["lagoon green metallic","#abbdb2"],["laguna blue","#65c8f1"],["lapis blue","#192965"],["lapis blue metallic","#2c5ea8"],["lava grey metallic","#373737"],["lava orange","#ff4200"],["lava sand metallic","#c9a87a"],["lemon yellow","#fef56a"],["lhasa green metallic","#547a9e"],["lido gold","#ecf5e2"],["light blue metallic","#c6e7f7"],["light bronze metallic","#d1cdc2"],["light green","#d8e774"],["light ivory","#fefbe2"],["light oak green metallic","#757566"],["light oxford grey","#a9a9a9"],["light red","#fc034d"],["light yellow","#f3e898"],["lighter green","#36b98b"],["lime green","#88e816"],["lime gold metallic","#ede7c3"],["linden green","#d1d027"],["linen grey","#f8e5c4"],["liquid metal chrome blue","#bbc7d5"],["liquid metal silver","#9dadb9"],["lizard green","#01b520"],["lugano blue","#3682fb"],["lunar gold metallic","#d6b070"],["luxor beige metallic","#a9a095"],["macadamia metallic","#493322"],["magenta","#fa0d81"],["magic blue metallic","#172448"],["magma red","#cc0000"],["mahogany brown metallic","#a16f5f"],["mahogany metallic","#502f37"],["malachite green metallic","#518080"],["mamba black metallic","#393b44"],["mamba green metallic","#428031"],["manaus blue","#013576"],["maraschino red metallic","#47262a"],["marble grey","#d2e4f2"],["marine blue metallic","#516192"],["maritime blue","#4874e1"],["maroon","#7a242f"],["mars red","#b63122"],["marsalla metallic","#6f4b5b"],["mauritius blue","#132c4b"],["maya yellow pearl","#e8c200"],["medium grey","#adb9c5"],["medium ivory","#edeae5"],["meissen blue","#bfd7e2"],["merlin purple metallic","#533c67"],["metallic blue","#4689d7"],["metallic dark green","#2b3b39"],["metallic dark red","#771d40"],["metallic green","#5aa377"],["metallic red","#bb393c"],["meteor grey metallic","#a6a8a8"],["meteor metallic","#9fafc6"],["mexico blue","#0582e1"],["miami blue","#1bbfe8"],["midnight blue","#081832"],["midnight blue metallic","#123d6a"],["minerva blue metallic","#2a9be0"],["mint green","#6ef5e4"],["mistral green metallic","#3e6b50"],["mode grau","#cdd0d1"],["monaco blue","#78abec"],["monsoon grey metallic","#aeb3b8"],["montego blue metallic","#057d9c"],["moon gem","#d6ced9"],["moondust metallic","#bec4c8"],["moonlight blue metallic","#567096"],["moonshine blue metallic","#3d4b5b"],["moonstone","#e9e0ea"],["morning dew green metallic","#b2d2d4"],["moss green metallic","#416166"],["mugello blue metallic","#334779"],["murano green","#4a93b4"],["mystic silver metallic","#acb2c3"],["mystic stone metallic","#839c96"],["napali blue metallic","#4a83cb"],["nardo grey","#8a8f91"],["nashy blue","#45719b"],["mandarin yellow","#fcbf3f"],["nato olive","#5a5a3c"],["nato olive green","#707850"],["nepal orange","#f47838"],["neptune blue","#015fa0"],["night blue metallic","#3b5993"],["nile green metallic","#5f8588"],["nimbus grey metallic","#6d7175"],["nogaro blue metallic","#2e4a9c"],["nordic gold metallic","#c36513"],["north dakota grey metallic","#8e887c"],["northern lights blue metallic","#4c5158"],["nougat brown metallic","#c69e92"],["oak green metallic","#3b4a34"],["oak green metallic neo","#4f6f61"],["ocean blue","#1c4d8d"],["ocean blue metallic","#1c4d8d"],["ocean jade metallic","#3f9faf"],["olive green","#658441"],["olive neo","#a6a056"],["olympic blue","#48c7e8"],["opal metallic","#cdc6b4"],["orange","#fd793f"],["orange pearl","#ef740d"],["orient red metallic","#ca273a"],["oryx white pearl","#e3e3e1"],["oslo blue","#0078a9"],["ossi blue","#3b75f3"],["oxley green","#b0ccb6"],["palace blue metallic","#2c3a5b"],["palladium metallic","#c3b9b3"],["palm green","#3c665a"],["palma green metallic","#47a06e"],["panther black metallic","#453d44"],["pantone 296c","#003b5c"],["papaya metallic","#d14a32"],["parliament grey metallic","#616161"],["pascha red","#772539"],["passion red","#d9011f"],["pastel beige","#f3ebd6"],["pastel blue","#41a6ed"],["pastel orange","#fd7d01"],["pastel yellow","#fbea8b"],["pearl grey","#d6d3ce"],["pearl white metallic","#ebebe9"],["pebble grey metallic","#cccfbe"],["peridot metallic","#8aa748"],["peru red","#e45a54"],["petrol blue metallic","#1a6b8f"],["pewter metallic","#ebecdf"],["phoenix red","#cf4331"],["piedmont red metallic","#651f24"],["pine green metallic","#06363e"],["platinum silver metallic","#b5b6be"],["polar blue metallic","#cad4de"],["polar silver metallic","#bcbcbc"],["polo red","#f6232c"],["polyantha red","#8f2122"],["porsche racing green metallic","#2e695c"],["prussian blue","#4f6a92"],["pure blue","#0e88d8"],["pure green","#06a72c"],["pure orange","#fa6b03"],["pure red","#f70724"],["pure white","#ffffff"],["purple sky metallic","#8c3ffd"],["purpurit metallic","#20036b"],["purpurite metallic","#5e5e73"],["python green","#0da070"],["python green chromaflair","#a5b13a"],["quartz grey metallic","#a5a3a7"],["quartzite grey metallic","#787879"],["quercus verde","#3d4536"],["racing green metallic","#2c5d5a"],["racing red","#a61f1e"],["racing yellow","#fee205"],["radium green","#bbbfb1"],["rainforest green metallic","#043d28"],["raspberry red metallic","#c65050"],["ravenna green","#c4d226"],["reseda green metallic","#97b575"],["rhodamine red metallic","#9e4344"],["rhodium silver metallic","#e8eef7"],["ristretto brown metallic","#7b5e4c"],["riviera blue","#2d8bc5"],["rolex green","#3d684c"],["rose red","#d03c7a"],["rosewood metallic","#694e4e"],["rosso scuderia","#f30222"],["royal blue","#3180c5"],["royal blue metallic","#5c7a99"],["royal purple","#5d3f6c"],["rs green","#16bb66"],["rubin red","#ea264d"],["ruby red","#e41e30"],["ruby red metallic","#8c1b2e"],["ruby star","#d70769"],["ruby star neo","#ce2f81"],["rubystone red","#cd2761"],["sable brown metallic","#876857"],["saddle brown metallic","#393131"],["saffron yellow metallic","#f3c25b"],["sahara beige","#e1c881"],["salmon metallic","#da6a44"],["san marino blue","#010392"],["san marino blue metallic","#010392"],["sand beige","#e4caa9"],["sand beige metallic","#f3d9b2"],["sand grey","#bdb8b4"],["sand white","#dee4e2"],["sand yellow","#ffe497"],["santorin blue metallic","#1f3263"],["sapphire blue metallic","#0258bc"],["saturn metallic","#957465"],["saturn yellow","#bac181"],["scarab green metallic","#2e5c42"],["scarlet red","#e01f24"],["scuba blue metallic","#234071"],["sea foam green metallic","#587a95"],["sea green","#6bafa2"],["seal grey metallic","#a4a09d"],["sean peach","#ffcba4"],["seashell metallic","#e4d4be"],["sepang blue metallic","#355699"],["sepia brown","#945532"],["seville red metallic","#493133"],["shade green metallic","#bfdddd"],["shark blue","#0172ff"],["shiraz red metallic","#5f3a42"],["sholar blue","#2369ec"],["shore blue","#9abbcd"],["shore blue metallic","#8da9bf"],["siam beige metallic","#aaa49c"],["sienna metallic","#9f374e"],["sienna red metallic","#8b372d"],["signal green","#04e47b"],["signal orange","#ff8a00"],["signal red","#e60102"],["signal yellow","#ffb400"],["silver metallic","#c2cedc"],["silver rose","#d2d0d3"],["sky blue","#51acf2"],["slate blue metallic","#9cafc7"],["slate grey","#626f75"],["slate grey 6601","#4b4c49"],["slate grey 7015","#606168"],["slate grey metallic","#75899b"],["slate grey neo","#8f9ea9"],["smoke grey metallic matte","#919693"],["smyrna green","#4a9c8e"],["soho brown metallic","#7c7872"],["sonic blue metallic","#0054aa"],["south sea blue metallic","#2e87e2"],["speed yellow","#ffdd52"],["speedster blue","#0a6ea6"],["sport classic grey","#969e9d"],["sports classic grey","#adc2d7"],["steel blue metallic","#93bcdc"],["stone grey","#d2cbae"],["stone grey metallic","#959ead"],["strawberry red","#f10b46"],["summer yellow","#e7f667"],["sunflower yellow","#ffdc66"],["superior red metallic","#1e0606"],["surinam red metallic","#a54958"],["suzuka grey metallic","#c4c8cb"],["tactic green metallic","#676048"],["tahoe blue metallic","#298ece"],["talbot yellow","#fed855"],["tangerine","#fe6233"],["teak brown metallic","#6d5f55"],["teal blue metallic","#507dd2"],["terra cotta","#c69574"],["terra grey metallic","#a0a0a0"],["tin metallic","#e5e5e5"],["titan metallic","#5c7089"],["titan silver","#c5d1dd"],["titanium grey metallic","#6b6e70"],["titanium silver metallic","#9da29c"],["tobacco metallic","#755c39"],["togo brown","#885e48"],["topaz brown metallic","#8e8566"],["tornado grey metallic","#c6c9d2"],["tourmaline green metallic","#2d8092"],["triton blue metallic","#526268"],["truffle brown metallic","#715f55"],["turkish red","#63141b"],["turquoise blue","#0e81c9"],["ultra blue","#3454a1"],["ultraviolet","#61416b"],["umbra","#6d5644"],["underberg green","#2d4636"],["urban bamboo chromaflair","#97afbb"],["utopia blue metallic","#688097"],["vanadium grey metallic","#b5c0c6"],["velvet purple metallic","#352547"],["velvet red metallic","#ab2a49"],["venetian blue metallic","#286697"],["venetian red pearl","#942e40"],["venetian violet metallic","#3b2c50"],["verde british racing green","#004225"],["verde zeltweg metallic","#1e3a1e"],["vesuvio metallic","#686786"],["vesuvius grey metallic","#6d6c65"],["viola metallic","#48407c"],["viola purple metallic","#9181c3"],["violet blue metallic","#a8a2ea"],["viper green","#01cc5f"],["viper green metallic","#33db89"],["viridian snow metallic","#bdedd3"],["volcano grey metallic","#656969"],["voodoo blue","#295ca2"],["white","#fefefc"],["white gold metallic","#e0d6ca"],["willow green","#aad375"],["willow green metallic","#b0c09e"],["wimbledon green metallic","#49b9c1"],["wine red metallic","#9a1234"],["x blue","#333638"],["yachting blue metallic","#5a799a"],["yellow","#ffdd52"],["zambezi green","#4b5320"],["zanzibar red","#d9432c"],["zenith blue metallic","#2e3a78"],["zermatt silver","#d7d7d9"],["zyclam red pearl effect","#7d0e2e"]];
const INT_PTS = [["pure black","#000000"],["black","#111111"],["marine blue","#1a3a5c"],["cedar green","#3d5c3a"],["champagne","#e8d5b5"],["agate","#6b6b6b"],["agate grey","#7a7a78"],["mahogany","#6b3a2a"],["lobster","#c45c4a"],["pigskin tan","#c4a882"],["dark blue","#1e2a4a"],["cashmere beige","#c8b89a"],["metropol blue","#2a4a6b"],["cinnamon","#a86a4a"],["natural brown","#8b6b4a"],["red","#a02020"],["iceland green","#a09b82"],["buckskin","#c4a070"],["chestnut","#6b4a30"],["linen","#e8e0d0"],["gray beige","#b8b0a0"],["dark brown","#4a3220"],["cobalt blue","#1a3a8b"],["burgundy","#6b1a2a"],["midnight blue","#0f1a3a"],["terracotta","#b86a4a"],["luxor beige","#d8c8a8"],["carrera red","#b02030"],["havanna","#6b4a30"],["mohave","#c4a070"],["mojave beige","#c3a886"],["palomino","#e0c8a0"],["hannibal","#a07050"],["cork","#c4a070"],["brown","#6b4a30"],["can can red","#c04040"],["silver","#c0c0c0"],["classic gray","#6b6b6b"],["raspberry","#a04060"],["savanna","#d8c0a0"],["savanna beige","#d8c0a0"],["boxster red","#c03030"],["sand beige","#ca956d"],["cocoa","#4a3220"],["espresso","#5c3a28"],["cocoa brown","#4a3220"],["pebble","#a8a098"],["graphite blue","#2a3a4a"],["chalk","#cfd1cf"],["crayon","#f5f0e0"],["bamboo","#c4a070"],["biscuit","#e0c8a0"],["navy blue","#1a2a4a"],["pearl white","#f8f8f0"],["magenta","#a04060"],["light tartufo","#c4a070"],["marble gray","#b0b0a8"],["graphite","#4a4a4a"],["space gray","#6b6b70"],["stone gray","#8a8a80"],["platinum","#c0c0c0"],["grey beige","#b8b0a0"],["cream","#f0e8d0"],["crema","#f0e8d0"],["bordeaux","#6b1a2a"],["bordeaux red","#782f2f"],["cohiba brown","#b96a4b"],["cognac","#c47a3a"],["cognac heritage","#8a4b25"],["classic cognac","#d4783a"],["truffle brown","#38261e"],["basalt black","#0a0a0a"],["agave green","#39392a"],["slate grey","#485257"],["slate grey neo",""],["limestone beige","#e0d0b0"],["atacama beige","#d8c8a8"],["atacama","#d5743c"],["island green","#3a5a3a"],["night green","#3a5a3a"],["mamba green","#408848"],["riviera blue",""],["aquamarine blue",""],["guards red","#bd2436"],["acid green","#7cba3a"],["anthrazit","#4a4a4a"],["apricot","#e8a060"],["armagnac","#a06030"],["ascot brown","#8b5a2b"],["bernstein orange","#e07030"],["blau","#1a3a6b"],["abyss blue","#0a2a4a"],["caramel","#c48a50"],["carrera grey","#6b6b70"],["flamenco red","#c04040"],["graphite grey","#4a4a4a"],["graffiti grey","#5a5a5a"],["himbeerrot","#a04060"],["kaschnmir beige","#c8b89a"],["kastanienbraun","#6b4a30"],["kieselgrau","#a8a098"],["kiwi","#6b8a3a"],["klassikgrau","#6b6b6b"],["kobaltblau","#1a3a8b"],["kreide","#f0f0e8"],["leinen","#e8e0d0"],["lichtgrau","#c0c0c0"],["lime gold","#c0d060"],["luxorbeige","#d8c8a8"],["mahagoni","#6b3a2a"],["marmorgrau","#b0b0a8"],["matador red","#a02020"],["moosgrün","#4a6b4a"],["nachtblau","#0f1a3a"],["natur grau","#8a8a80"],["nephritgrün","#3a5a3a"],["palmgrün","#4a6b4a"],["perlgrau","#c0c0c0"],["perlweiss","#f8f8f0"],["platingrau","#c0c0c0"],["provenceblau","#3a6a9a"],["rubicongrau","#6b6b70"],["samtrot","#a02030"],["sattelbraun","#8b5a2b"],["schiefergrau","#5a5a5a"],["seeblau","#2a5a8a"],["spacegrau","#6b6b70"],["stahlgrau","#5a5a5a"],["steingrau","#8a8a80"],["tarpan brown","#64473c"],["tartufo","#c4a070"],["titan blue","#2a4a6b"],["titan grey","#6b6b70"],["umbra","#5c3a28"],["venetian blue","#1a4a8a"],["weinrot","#6b1a2a"],["yachting blue","#2a5a8a"],["zeder","#3d5c3a"],["zimtbraun","#a86a4a"],["gt silver","#dadada"],["carmine red",""],["shark blue",""],["racing yellow","#fee205"],["lava orange","#d7361c"],["lugano blue",""],["python green",""],["gentian blue",""],["aventurine green",""],["white",""],["carrara white",""],["speed blue","#2491e4"],["kalahari grey","#d5d4b6"],["magnesium grey","#c6c9c1"],["lavender","#8b6f7a"],["blackberry","#5d4e64"],["lizard green","#80be41"],["orange","#ff7a14"],["speed yellow","#ffdd52"],["pebble grey","#dbdbdb"],["saffron","#d3ba9d"]].map(([n, h]) => [n, h || (PTS.find(p => p[0] === n) || PTS.find(p => p[0] === n + ' metallic') || [])[1] || '']).filter(p => p[1]).sort((a, b) => a[0] < b[0] ? -1 : 1);
const WHEEL_TWO = [['fuchs', '#34363a', '#dfdfdf']];
const ptsDot = p => esc(p[2] ? `linear-gradient(to right, ${p[1]} 50%, ${p[2]} 50%)` : p[1]);
const WHEEL_PTS = [['titanium grey', '#504f4f'], ['anthracite', '#535149'], ['platinum satin', '#c0c0c0'], ['machined', '#d5dadd'], ['polished', '#ece7e3']];
let WHEEL_ALL = null, WHEEL_REF, WHEEL_DC;
const wheelOwn = (mk = colorMake) => { const w = dealerColors().w; if (!Array.isArray(w) || !w.length) return []; const m = new Map(); for (const x of w) if (!x[2]) m.set(x[0], x[1]); if (mk) for (const x of w) if (x[2] === mk) m.set(x[0], x[1]); return [...m]; };
const wheelPts = (mk = colorMake) => { const all = ptsAll(mk), dc = dealerColors(); if (WHEEL_ALL && WHEEL_REF === all && WHEEL_DC === dc) return WHEEL_ALL;
  const mine = wheelOwn(mk), fix = new Map(mine), top = WHEEL_PTS.map(x => fix.has(x[0]) ? [x[0], fix.get(x[0])] : x), own = new Set(WHEEL_PTS.map(x => x[0])), more = mine.filter(x => !own.has(x[0]));
  WHEEL_REF = all; WHEEL_DC = dc; WHEEL_ALL = WHEEL_TWO.concat(top, more, all.filter(x => !own.has(x[0]) && !fix.has(x[0]))); WHEEL_ALL._top = WHEEL_TWO.length + top.length + more.length; return WHEEL_ALL; };
const WHEEL_SIZE = /^\d{2}(\.\d)?\s*("|”|″|''|in\.?|inch)?\s+/;
function nameHex(l, n, car){
  n = String(n || '').trim().toLowerCase(); if (!n || n[0] === '#') return '';
  const mk = carMake(car), n2 = progStrip(n, car), lists = l === 'i' ? [intAll(mk), INT_COLORS] : l === 'w' ? [wheelOwn(mk), WHEEL_PTS, EXT_COLORS] : [ptsAll(mk), EXT_COLORS];
  for (const t of l === 'w' ? [[n, n2], [n.replace(WHEEL_SIZE, '')]] : [[n, n2]]) for (const L of lists) { const c = L.find(x => t.includes(x[0])); if (c && hex6(c[1])) return hex6(c[1]); }
  return '';
}
const xHex = (val, car) => { const n = String(val || '').trim().toLowerCase().replace(/\s+/g, ' ');
  for (const t of new Set([n, n.replace(/\bgray\b/g, 'grey'), n.replace(/\bgrey\b/g, 'gray')])) { const b = EXT_COLORS.find(x => x[0] === t); if (b) return b[1]; }
  for (const t of new Set([n, n.replace(/\bgray\b/g, 'grey'), n.replace(/\bgrey\b/g, 'gray')])) { const h = t ? nameHex('e', t, car) : ''; if (h) return h; }
  return ''; };
const NO_COLORS = {e: [], i: []};
const siteColors = () => typeof SITE !== 'undefined' && SITE && SITE.colors && Array.isArray(SITE.colors.e) && Array.isArray(SITE.colors.i) ? SITE.colors : NO_COLORS;
const dealerColors = () => typeof SITE !== 'undefined' && SITE && SITE.dcolors && Array.isArray(SITE.dcolors.e) && Array.isArray(SITE.dcolors.i) ? SITE.dcolors : NO_COLORS;
const MAKE_SAME = dict({ 'mercedes-benz': 'mercedes', benz: 'mercedes', vw: 'volkswagen', chevy: 'chevrolet' });
const carMake = n => { const w = String(n || '').toLowerCase().replace(/\b(19|20)\d\d\b|–/g, ' ').trim().split(/\s+/)[0] || '', m = MAKE_SAME[w] || w; return !m || m === 'porsche' || /^\d/.test(m) || /^(boxster|cayman|cayenne|panamera|macan|taycan|carrera)$/.test(m) ? '' : m.slice(0, 24); };
let colorMake = '';
const colorsOver = (base, own, rows, skip) => {
  const have = new Set(base.map(x => x[0])), fix = new Map(own.map(x => [x[0], x[1]])), more = [...fix].filter(([n]) => !have.has(n)).map(([n, h]) => [n, h]);
  for (const x of more) have.add(x[0]);
  for (const x of rows) { const n = String(x[0] || '').toLowerCase(), h = hex6(x[1]); if (!n || n[0] === '#' || !h || x[4] || have.has(n) || skip.has(n)) continue; have.add(n); more.push([n, h]); }
  if (!more.length && !base.some(p => fix.has(p[0]) && fix.get(p[0]) !== p[1])) return base;
  return base.map(p => fix.has(p[0]) && fix.get(p[0]) !== p[1] ? [p[0], fix.get(p[0])] : p).concat(more);
};
const colOff = () => typeof SITE !== 'undefined' && SITE && SITE.coloff && Array.isArray(SITE.coloff.e) && Array.isArray(SITE.coloff.i) ? SITE.coloff : NO_COLORS;
const offOut = (L, off) => off.length ? L.filter(x => !off.includes(x[0])) : L;
let PTS_ALL = new Map(), PTS_REF, PTS_REF2, PTS_REF3;
const MK_KEY = dict({land: 'range', rolls: 'rolls-royce', 'mercedes-amg': 'mercedes', amg: 'mercedes', maybach: 'mercedes', 'mercedes-maybach': 'mercedes'});
const mkKey = mk => MK_KEY[mk] || mk || '';
const makeOwn = mk => (MAKE_PTS[mkKey(mk)] || []).filter(x => x[1]).map(x => [x[0], x[1]]);
const makeCodes = mk => { const m = new Map(Object.entries(PTS_CODES)); for (const x of MAKE_PTS[mkKey(mk)] || []) m.set(x[0], x[3]); return m; };
const codeKey = c => String(c || '').toUpperCase().replace(/\s+/g, '');
const dcMain = (l, base, mk, own = []) => { const have = new Set(base.map(x => x[0]).concat(l.filter(x => !x[2] || x[2] === mk).map(x => x[0]))), mine = new Set(own.map(x => x[0])), out = [];
  for (const x of l) { if (x[2] ? have.has(x[0]) : mine.has(x[0])) continue; if (x[2]) have.add(x[0]); out.push([x[0], x[1]]); } return out; };
const dcOf = (l, mk) => mk ? l.filter(x => x[2] === mk).map(x => [x[0], x[1]]) : [];
const hpBare = (x, c) => { const n = progStrip(x[0], c.n); return n === x[0] ? x : [n, ...x.slice(1)]; };
function ptsAll(mk = colorMake){
  const hc = homeCars(), sc = siteColors(), dc = dealerColors();
  if (PTS_REF !== hc || PTS_REF2 !== sc || PTS_REF3 !== dc || PTS_ALL._off !== colOff()) { PTS_ALL = new Map(); PTS_ALL._off = colOff(); PTS_REF = hc; PTS_REF2 = sc; PTS_REF3 = dc; }
  if (PTS_ALL.has(mk)) return PTS_ALL.get(mk);
  const basic = new Set(EXT_COLORS.map(x => x[0])), mo = makeOwn(mk), own = mo.concat(sc.e, dcMain(dc.e, PTS.concat(mo, sc.e), mk, mo).filter(x => !basic.has(x[0])), dcOf(dc.e, mk).filter(x => !basic.has(x[0])));
  const all = offOut(colorsOver(PTS, own, hc.flatMap(c => hpList(c).concat(Array.isArray(c.s) ? c.s : []).map(x => hpBare(x, c))), basic), colOff().e);
  const codes = makeCodes(mk);
  const out = (all === PTS ? PTS : all.slice().sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).map(p => { const c = codes.get(p[0]); return c ? [p[0], p[1], p[2], c] : p; }); PTS_ALL.set(mk, out); return out;
}
let INT_ALL = new Map(), INT_REF, INT_REF2, INT_REF3;
function intAll(mk = colorMake){
  const hc = homeCars(), sc = siteColors(), dc = dealerColors();
  if (INT_REF !== hc || INT_REF2 !== sc || INT_REF3 !== dc || INT_ALL._off !== colOff()) { INT_ALL = new Map(); INT_ALL._off = colOff(); INT_REF = hc; INT_REF2 = sc; INT_REF3 = dc; }
  if (INT_ALL.has(mk)) return INT_ALL.get(mk);
  const out = offOut(colorsOver(INT_PTS, sc.i.concat(dcMain(dc.i, INT_PTS.concat(sc.i), mk), dcOf(dc.i, mk)), hc.flatMap(c => (Array.isArray(c.i) ? c.i : []).map(x => hpBare(x, c))), new Set()), colOff().i); INT_ALL.set(mk, out); return out;
}
let PTS_HUE = null, PTS_HUE_REF;
function ptsHue(list){
  if (list) return list._hue || (list._hue = list._top ? list.slice(0, list._top).concat(ptsHue._sort(list.slice(list._top))) : ptsHue._sort(list));
  const all = ptsAll(); if (PTS_HUE && PTS_HUE_REF === all) return PTS_HUE;
  PTS_HUE_REF = all;
  return PTS_HUE = ptsHue._sort(all);
}
const nearName = c => { const h = hex6(c); if (!h) return ''; const three = /^#[0-9a-f]{3}$/i.test(String(c || '').trim()), ch = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16)), t = ch(h);
  let best = '', bd = Infinity;
  for (const p of [...P911, ...PTS]) { const x = hex6(p[1]); if (!x) continue; const q = ch(x);
    if (three ? !q.every((v, i) => Math.round(v / 17) * 17 === t[i]) : x !== h) continue;
    const d = q.reduce((s, v, i) => s + (v - t[i]) * (v - t[i]), 0); if (d < bd) { bd = d; best = p[0]; } }
  return best; };
const okLC = hex => { const f = i => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); }, r = f(1), g = f(3), b = f(5);
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  const L = .2104542553 * l + .7936177850 * m - .0040720468 * s, A = 1.9779984951 * l - 2.4285922050 * m + .4505937099 * s, B = .0259040371 * l + .7827717662 * m - .8086757660 * s; return [L, Math.hypot(A, B)]; };
const okGrey = hex => { const [L, C] = okLC(hex); return C < .02 + .08 * Math.max(0, .25 - L); };
ptsHue._sort = all => all.map(p => { const h = hex6(p[1]), x = hexHsv(p[1]), g = !x.s || okGrey(h); return [p, g ? 1 : 0, g ? 0 : -Math.min(11, Math.floor(x.h / 30)), g ? -okLC(h)[0] : -lumOf(h)]; }).sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[3] - b[3]).map(x => x[0]);
function ptsMatch(q, all, list){
  q = q.trim().toLowerCase().replace(/\s+/g, ' '); if (q.length < 2) return [];
  const a = [], b = [], c = [];
  const qc = codeKey(q), isCode = p => !!p[3] && (codeKey(p[3]) === qc || codeKey(p[3]).replace(/^(F14|MCL\/)/, '') === qc), k0 = [];
  const L = list || ptsAll();
  for (const p of L) { const n = p[0]; if (isCode(p)) k0.push(p); else if (n.startsWith(q)) a.push(p); else if ((' ' + n).includes(' ' + q)) b.push(p); else if (n.includes(q)) c.push(p); }
  if (!list) { const have = new Set(L.map(p => p[0])), k = mkKey(colorMake);
    for (const [mk, rows] of Object.entries(MAKE_PTS)) { if (mk === k) continue; for (const x of rows) { if (!x[1] || have.has(x[0])) continue; const p = [x[0], x[1], undefined, x[3]], n = x[0];
      if (isCode(p)) { k0.push(p); have.add(n); } else if (n.startsWith(q) || (' ' + n).includes(' ' + q) || n.includes(q)) { c.push(p); have.add(n); } } } }
  return all ? [...k0, ...a, ...b, ...c] : [...k0, ...a, ...b, ...c].slice(0, 6);
}
function ptsSlide(pl, h0, show){
  clearTimeout(pl._t); clearTimeout(pl._at); if (pl._ate) pl.removeEventListener('transitionend', pl._ate);
  const still = SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (show) pl.hidden = false;
  const h1 = show ? (pl.style.height = 'auto', pl.getBoundingClientRect().height) : 0;
  const reset = () => { pl.style.transition = ''; pl.style.height = ''; pl.style.opacity = ''; pl.style.paddingTop = ''; pl.style.paddingBottom = ''; pl.style.marginTop = ''; pl.style.overflowY = ''; };
  if (still || h0 === h1) { reset(); if (!show) pl.hidden = true; return; }
  const cs = getComputedStyle(pl), pt = cs.paddingTop, pb = cs.paddingBottom, padded = parseFloat(pt) || parseFloat(pb);
  const fade = !h0 || !h1;
  pl.style.overflowY = 'hidden'; pl.style.transition = 'none'; pl.style.height = h0 + 'px'; if (fade) pl.style.opacity = h0 ? 1 : 0;
  if (fade && padded) { pl.style.boxSizing = 'border-box'; pl.style.paddingTop = h0 ? pt : '0px'; pl.style.paddingBottom = h0 ? pb : '0px'; }
  let mt = '', dm = 0;
  if (fade) {
    const after = () => { for (let e = pl; e && e !== document.body; e = e.parentElement) for (let n = e.nextElementSibling; n; n = n.nextElementSibling) { const r = n.getBoundingClientRect(); if (r.height || r.width) return r.top; } return null; };
    const sv = [pl.style.height, pl.style.paddingTop, pl.style.paddingBottom, pl.style.boxSizing, pl.style.marginTop];
    pl.style.marginTop = ''; mt = cs.marginTop; pl.style.height = '0px'; if (padded) { pl.style.boxSizing = 'border-box'; pl.style.paddingTop = pl.style.paddingBottom = '0px'; }
    const y0 = after(); pl.hidden = true; const y1 = after(); pl.hidden = false;
    [pl.style.height, pl.style.paddingTop, pl.style.paddingBottom, pl.style.boxSizing, pl.style.marginTop] = sv;
    if (y0 != null && y1 != null) dm = y0 - y1;
    if (Math.abs(dm) > .01) { pl.style.marginTop = h0 ? mt : `calc(${mt} - ${dm}px)`; }
    else dm = 0;
  }
  pl.getBoundingClientRect();
  pl.style.transition = `height ${VEH_MS}ms ${VEH_EASE}` + (fade ? `, opacity ${VEH_MS}ms var(--ease)` : '') + (fade && padded ? `, padding ${VEH_MS}ms ${VEH_EASE}` : '') + (dm ? `, margin-top ${VEH_MS}ms ${VEH_EASE}` : ''); pl.style.height = h1 + 'px'; if (fade) pl.style.opacity = h1 ? 1 : 0;
  if (fade && padded) { pl.style.paddingTop = h1 ? pt : '0px'; pl.style.paddingBottom = h1 ? pb : '0px'; }
  if (dm) pl.style.marginTop = h1 ? mt : `calc(${mt} - ${dm}px)`;
  afterTrans(pl, 'height', () => { reset(); if (!show) pl.hidden = true; });
}
const csEm = h => +(.1 + .2 * (1 - lumOf(hex6(h)))).toFixed(3);
function bubSay(b, html){
  if (b._say === html) return; const was = b._say; b._say = html;
  const still = SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (was == null || still || b.hidden || !b.getClientRects().length) { b.innerHTML = html; return; }
  const w0 = b.getBoundingClientRect().width; b.style.transition = 'none'; b.style.width = ''; b.innerHTML = `<span class="bsay">${html}</span>`;
  const w1 = b.getBoundingClientRect().width; b.style.width = w0 + 'px'; b.offsetWidth;
  b.style.transition = 'width .25s var(--ease)'; b.style.width = w1 + 'px';
  clearTimeout(b._sayT); b._sayT = setTimeout(() => { b.style.transition = ''; b.style.width = ''; }, 270);
}
function btnSay(b, back, html){ if (!b) return; bubSay(b, html); clearTimeout(b._back); b._back = setTimeout(() => bubSay(b, back), 2500); }
const cpBtn = w => `<span class="cpw">${w}</span>${CP}`;
function cpSay(b, back){ if (!b) return; clearTimeout(b._back);
  const set = (on, txt) => { const w = b.querySelector('.cpw'); if (!w || w.textContent === txt) { b.classList.toggle('ok', on); return; }
    const still = SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const n = document.createElement('span'); n.className = 'cpw' + (still ? '' : ' bsay'); n.textContent = txt;
    if (still) { b.classList.toggle('ok', on); w.replaceWith(n); return; }
    const w0 = b.getBoundingClientRect().width, gh = b.cloneNode(true); gh.style.cssText = 'position:absolute;visibility:hidden;width:auto;transition:none';
    b.parentNode.appendChild(gh); const wNow = gh.getBoundingClientRect().width; gh.querySelector('.cpw').textContent = txt; const w1 = gh.getBoundingClientRect().width; gh.remove();
    const swap = () => { b.classList.toggle('ok', on); const c = b.querySelector('.cpw'); if (c) c.replaceWith(n); };
    if (Math.abs(w1 - w0) < .5 || (!b.style.width && Math.abs(wNow - w0) > .5)) { swap(); return; }
    if (w1 < w0) swap();
    b.style.transition = 'none'; b.style.width = w0 + 'px'; b.offsetWidth; b.style.transition = 'width .25s var(--ease)'; b.style.width = w1 + 'px';
    clearTimeout(b._sayT); b._sayT = setTimeout(() => { if (w1 > w0) swap(); b.style.transition = ''; b.style.width = ''; }, 250); };
  set(true, 'copied'); b._back = setTimeout(() => set(false, back), 2500); }
const EXT_XS = new Set(['pearl', 'gunmetal', 'champagne', 'bronze', 'olive', 'dark green', 'teal', 'light blue']);
function pickHTML(id, label, list, cur, hint, pts, named, flag, flagOn, car){
  const c = hex6(cur), known = list.some(x => x[1] === c);
  return `<div class="pick${named ? ' named' : ''}" id="${id}" data-v="${c}" data-pts="${esc(pts || '')}" data-ptsx="${pts ? c : ''}" data-flag="${flag || ''}" data-flagon="${flag && flagOn ? '1' : ''}"${car ? ` data-car="${esc(car)}"` : ''}>
    <div class="pick-h">${label}${hint ? `<small>${hint}</small>` : ''}</div>
    <div class="cswatch">${list.map(([n, h]) => `<button type="button" class="cs ${c === h ? 'on' : ''}${list === EXT_COLORS && EXT_XS.has(n) ? ' xs' : ''}" data-c="${h}" style="background:${h};--em:${csEm(h)}" title="${n}" aria-label="${n}"></button>`).join('')}
      <button type="button" class="cs add ${c && !known ? 'on filled' : ''}" data-c="+" style="${c && !known ? 'background:' + c : ''}" aria-label="any color">${PLUS}</button></div>
    <div class="cust"${named ? '' : ' hidden'}><div class="custin"><div class="svpick"><div class="svbox"><i class="svdot"></i></div><div class="hue"><i class="huebar"></i></div></div>
      <div class="hexrow"><span>#</span><input class="hexin raw" maxlength="7" placeholder="hex, like 2f5ccb" autocomplete="off" autocapitalize="none" spellcheck="false" value="${c && !known ? c.slice(1) : ''}"><i class="hexsw" style="background:${c || 'transparent'}"></i></div>${pts !== undefined ? `
      <div class="ptsrow"><div class="ptsbox"><input class="ptsin" placeholder="search color or name your own" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="60" value="${esc(pts || '')}" aria-label="paint name">${flag ? `<button type="button" class="ptsp ptsflag" hidden aria-pressed="${!!flagOn}" aria-label="${esc(flag)}"${flagOn ? '' : ' data-sug="1"'}><b>${esc(flag)}</b></button>` : ''}</div><div class="ptswrap" hidden><div class="ptslist"></div></div></div>` : ''}</div></div>
  </div>`;
}
const ONE_LINE = matchMedia('(hover: hover) and (pointer: fine) and (min-width: 560px)');
function bindPick(root, id){
  const el = root.querySelector('#' + id), add = el.querySelector('.cs.add'), cust = el.querySelector('.cust'), hin = el.querySelector('.hexin'), hsw = el.querySelector('.hexsw');
  const pin = el.querySelector('.ptsin'), plist = el.querySelector('.ptslist'), pwrap = el.querySelector('.ptswrap');
  if (pin && el.closest('.sheet') && ONE_LINE.matches) hin.placeholder = 'hex';
  const pslide = show => ptsSlide(pwrap, pwrap.hidden ? 0 : pwrap.getBoundingClientRect().height, show);
  const svbox = el.querySelector('.svbox'), sdot = el.querySelector('.svdot'), hue = el.querySelector('.hue'), hbar = el.querySelector('.huebar');
  const mine = ME && hex6(ME.color);
  let hsv = el.dataset.v ? hexHsv(el.dataset.v) : mine ? hexHsv(mine) : {h: 0, s: 1, v: 1};
  const paint = () => {
    const pure = hsvHex(hsv.h, 1, 1);
    svbox.style.setProperty('--hue', pure); hbar.style.background = pure; hue.style.setProperty('--hy', 1 - hsv.h / 360);
    svbox.style.setProperty('--sx', hsv.s); svbox.style.setProperty('--sy', 1 - hsv.v); sdot.style.background = hsvHex(hsv.h, hsv.s, hsv.v);
  };
  paint();
  const nameable = () => {
    if (!pin) return false;
    const t = pin.value.trim().toLowerCase(), c = el.dataset.v || '', fromList = ((el._names || ptsAll()).find(p => p[0] === t) || [])[1] === c, done = !!t && el.dataset.pts === t && el.dataset.ptsx === c;
    return (t.length > 1 && !done && !!c) || (done && !fromList);
  };
  const named = () => flagPaint();
  const set = (c, fromList, src) => {
    el.dataset.v = c; el.classList.remove('bad');
    if (el.dataset.pts && el.dataset.ptsx !== c && !fromList) el.dataset.ptsx = c;
    if (fromList && pin) { pin.value = ''; el.dataset.pts = ''; el.dataset.flagon = ''; }
    el.querySelectorAll('.cs').forEach(b => b.classList.toggle('on', fromList ? b.dataset.c === c : b === add));
    add.style.background = fromList ? '' : c; if (fromList) add.style.removeProperty('--em'); else add.style.setProperty('--em', csEm(c)); add.classList.toggle('filled', !fromList);
    hsw.style.background = c; if (!fromList && (src === 'pick' || document.activeElement !== hin)) hin.value = c.slice(1);
    if (pin && !pin.value.trim() && el._relist) el._relist();
    if (src !== 'pick') { const x = hexHsv(c); if (!x.s || !x.v) x.h = hsv.h; if (!x.v) x.s = hsv.s; hsv = x; paint(); }
    named();
  };
  el.querySelector('.cswatch').onclick = e => {
    const b = e.target.closest('.cs'); if (!b) return;
    const h0 = cust.hidden ? 0 : cust.getBoundingClientRect().height, on = el._slide ? el._slide.on() : !cust.hidden, slide = show => el._slide ? el._slide(show) : ptsSlide(cust, h0, show);
    if (b.dataset.c === '+') { slide(!on); return; }
    if (on) slide(false);
    el.dataset.mine = ''; set(b.dataset.c, true);
  };
  const drag = (box, fn) => {
    const at = e => { const r = box.getBoundingClientRect(); if (!r.width || !r.height) return; const p = parseFloat(getComputedStyle(box).getPropertyValue('--pad')) || 0;
      fn(Math.max(0, Math.min(1, (e.clientX - r.left - p) / Math.max(1, r.width - 2 * p))), Math.max(0, Math.min(1, (e.clientY - r.top - p) / Math.max(1, r.height - 2 * p)))); };
    box.onpointerdown = e => {
      if (e.button) return;
      try { box.setPointerCapture(e.pointerId); } catch (x) {}
      const end = x => { removeEventListener('pointermove', at, true); removeEventListener('pointerup', end, true); removeEventListener('pointercancel', end, true); if (x && x.type === 'pointerup') at(x); };
      addEventListener('pointermove', at, true); addEventListener('pointerup', end, true); addEventListener('pointercancel', end, true);
      at(e); e.preventDefault();
    };
  };
  drag(svbox, (x, y) => { hsv.s = x; hsv.v = 1 - y; paint(); el.dataset.mine = '1'; set(hsvHex(hsv.h, hsv.s, hsv.v), false, 'pick'); });
  drag(hue, (x, y) => { hsv.h = Math.min(359.9, (1 - y) * 360); paint(); el.dataset.mine = '1'; set(hsvHex(hsv.h, hsv.s, hsv.v), false, 'pick'); });
  hin.oninput = () => {
    const v = hin.value, x = v.replace(/[#\s]/g, '').slice(0, 6);
    if (x !== v) { const at = hin.selectionStart ?? v.length, cut = v.slice(0, at).replace(/[#\s]/g, '').length; hin.value = x; try { hin.setSelectionRange(cut, cut); } catch (e) {} }
    const c = hex6('#' + x); if (c) { el.dataset.mine = '1'; set(c, false); }
  };
  if (pin) {
    const blk = n => !!(el._block && el._block(String(n || '').trim().toLowerCase()));
    const choose = p => { if (blk(p[0])) return; if (el.dataset.mine === '1' && el.dataset.v) { pin.value = p[0]; el.dataset.pts = p[0]; el.dataset.ptsx = el.dataset.v; named(); pslide(false); return; }
      el.dataset.mine = ''; pin.value = p[0]; el.dataset.pts = p[0]; el.dataset.ptsx = p[1]; set(p[1], false); hin.value = p[1].slice(1); named(); pslide(false); if (p[2] && el._two) el._two(p[2]); };
    const own = () => { const t = pin.value.trim().toLowerCase(); if (t.length < 2 || !el.dataset.v || blk(t)) return; el.dataset.pts = t; el.dataset.ptsx = el.dataset.v; named(); pslide(false); };
    const rowSave = () => { const t = pin.value.trim().toLowerCase(), c = el.dataset.v; if (!c) return; if (t.length > 1 && el.dataset.pts !== t) { el.dataset.pts = t; el.dataset.ptsx = c; }
      named(); pslide(false); el._row.save(); };
    const list = () => {
      const q = pin.value, m = ptsMatch(q, el.classList.contains('named') || !!el._list, el._names);
      if (el.dataset.pts && el.dataset.pts !== q.trim().toLowerCase()) el.dataset.pts = '';
      if (el._list && el._list(q, m)) { plist._m = m; if (!pwrap.hidden) pslide(false); named(); return; }
      const h0 = pwrap.hidden ? 0 : pwrap.getBoundingClientRect().height;
      plist.innerHTML = m.map((p, i) => blk(p[0]) ? `<button type="button" class="ptsopt pblk" data-i="${i}" disabled><i style="background:${ptsDot(p)}"></i><s>${esc(p[0])}</s><span class="pbw">blocked</span></button>` : `<button type="button" class="ptsopt" data-i="${i}"><i style="background:${ptsDot(p)}"></i>${esc(p[0])}</button>`).join('') || (q.trim().length > 1 ? '<p class="ptsnone">not on our list. you can still name it</p>' : '');
      plist._m = m; ptsSlide(pwrap, h0, !!plist.innerHTML); named();
    };
    pin.oninput = () => { const vn0 = document.getElementById('vn'), [w, rest] = progSplit(pin.value, el.dataset.car || (vn0 ? vn0.value : undefined));
      if (w && el._flagBtns && el._flagBtns.length) { pin.value = rest; for (const b of el._flagBtns) { b.innerHTML = '<b>' + esc(w) + '</b>'; b.setAttribute('aria-label', w); delete b.dataset.sug; } el.dataset.flagon = '1'; flagPaint(); if (el._flagChange) el._flagChange(); }
      list(); }; el._choose = choose; el._relist = list; pin.addEventListener('focus', () => { if (el._list && el._list.on()) list(); });
    pin.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault();
      if (el._row) { const t = pin.value.trim().toLowerCase(), c = el.dataset.v, m0 = plist._m && plist._m[0] && (!pwrap.hidden || (el._list && el._list.on())) ? plist._m[0] : null;
        if (c && ((t && el.dataset.pts === t) || el.dataset.mine === '1' || !m0)) rowSave(); else if (m0) choose(m0); return; }
      const m1 = plist._m && plist._m.find(p => !blk(p[0])); if (el.dataset.mine === '1' && nameable()) own(); else if (m1 && (!pwrap.hidden || (el._list && el._list.on()))) choose(m1); else if (nameable()) own(); } };
    plist.addEventListener('pointerdown', e => e.preventDefault());
    plist.onclick = e => { const b = e.target.closest('.ptsopt'); if (b && !b.disabled) choose(plist._m[+b.dataset.i]); };
    pin.onblur = () => setTimeout(() => pslide(false), 150);
  }
  const get = () => el.dataset.v || '';
  get.pts = () => { const t = pin ? pin.value.trim().toLowerCase() : ''; return el.dataset.pts || (t.length > 1 && el.dataset.v ? t : ''); };
  get.clear = () => { el.dataset.v = el.dataset.pts = el.dataset.ptsx = el.dataset.mine = el.dataset.flagon = ''; el.querySelectorAll('.cs').forEach(x => x.classList.remove('on'));
    add.style.background = ''; add.style.removeProperty('--em'); add.classList.remove('filled'); hin.value = ''; hsw.style.background = 'transparent'; if (pin) pin.value = '';
    if (el._slide && el._slide.on()) el._slide(false); named(); };
  get.named = () => named();
  el._flagBtns = [];
  get.flagOn = () => el.dataset.flagon === '1';
  function flagPaint(){
    const on = el.dataset.flagon === '1', c = (el._flagHex && el._flagHex()) || hex6(el.dataset.v), light = !!c && pillLight(c);
    for (const b of el._flagBtns) {
      const show = !!c && !!b._show(); b.hidden = !show; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
      if (on) { b.style.setProperty('--bgt', c); b.style.backgroundColor = 'var(--bgt)'; } else { b.style.removeProperty('--bgt'); b.style.backgroundColor = ''; } b.style.color = on ? (light ? '#000' : '#fff') : ''; b.classList.toggle('lt', on && !light);
    }
  }
  get.flagPaint = flagPaint;
  get.flagWord = () => { const b = el._flagBtns && el._flagBtns[0]; return (b && b.textContent.trim()) || el.dataset.flag || ''; };
  get.flagBtn = (b, show) => {
    b._show = show; el._flagBtns.push(b);
    if (el.id === 'pint') el._flagHex = () => cxxHexOf([...el.querySelectorAll('.ptsin')].map(x => x.value).find(x => x.trim()) || '', el.dataset.v);
    b.addEventListener('pointerdown', e => e.preventDefault());
    b.onclick = () => { el.dataset.flagon = el.dataset.flagon === '1' ? '' : '1'; b.classList.add('tg'); clearTimeout(b._tg); b._tg = setTimeout(() => b.classList.remove('tg'), 270); flagPaint(); if (el._flagChange) el._flagChange(); };
  };
  { const fb = el.querySelector('.ptsflag'); if (fb && pin) get.flagBtn(fb, () => pin.value.trim().length > 1); }
  named();
  return get;
}
const MAKE_PTS = dict({
  "aston": [["1959 racing green", "#527364", "", ""], ["aegean jade", "#068089", "q by aston martin", ""], ["aluminite silver", "#8c959e", "", ""], ["andromeda red", "#3c233f", "q by aston martin", ""], ["antares orange", "#b9311d", "", ""], ["apex grey", "#838995", "", ""], ["arden green", "#595a52", "", ""], ["aston martin racing green", "#11696d", "", ""], ["aura green", "#8c9b9a", "q by aston martin", ""], ["black pearl", "#202328", "", ""], ["bronze flare", "#a1a6a8", "q by aston martin", ""], ["buckinghamshire green", "#26493f", "", ""], ["california sage", "#6a786a", "", ""], ["caribbean blue pearl", "", "", ""], ["caribbean blue pearl 2", "#6e9eb0", "", ""], ["casino royale", "#434651", "", ""], ["cetus blue", "#0673aa", "", ""], ["chiltern green", "#3f5655", "", ""], ["chimera blue", "#15244a", "", ""], ["china grey", "#6b6f7a", "", ""], ["concours blue", "#5a6b81", "", ""], ["cosmopolitan yellow", "", "q by aston martin", ""], ["cosmos orange", "#d05e4a", "q by aston martin", ""], ["cumberland grey", "#424547", "", ""], ["digital violet", "#7f3ca9", "q by aston martin", ""], ["dubonnet rosso", "", "", ""], ["elwood blue", "#3992bb", "", ""], ["emerald night", "#19262b", "", ""], ["epsilon black", "#303441", "q by aston martin", ""], ["ghillies green", "#1a2a22", "", ""], ["helios yellow", "#cca801", "q by aston martin", ""], ["hyper red", "#921727", "", ""], ["ion blue", "#123571", "q by aston martin", ""], ["iridescent emerald", "#54735a", "q by aston martin", ""], ["iridescent sapphire", "#497e93", "q by aston martin", ""], ["jet black", "#181b1f", "", ""], ["kermit green", "", "", ""], ["lightning silver", "#adb6c1", "", ""], ["lime essence", "#c1d261", "", ""], ["liquid crimson", "#601822", "", ""], ["lunar white", "#c1c8d0", "", ""], ["magnetic silver", "#5f6770", "", ""], ["magneto bronze", "#674c43", "", ""], ["mako blue", "#8594a1", "", ""], ["malachite green", "#114945", "", ""], ["midnight blue", "#182338", "", ""], ["minotaur green", "#242b28", "", ""], ["neutron white", "#bfc4cd", "q by aston martin", ""], ["oberon black", "#1d2025", "q by aston martin", ""], ["onyx black", "#39393f", "", ""], ["phoenix black", "#22252a", "q by aston martin", ""], ["photon lime", "", "", ""], ["plasma blue", "#2e699b", "", ""], ["podium green", "#097672", "", ""], ["quantum silver", "#474b54", "", ""], ["quasar blue", "", "", ""], ["satin aluminite silver", "#828c96", "q by aston martin", ""], ["satin antares orange", "#cb5b57", "", ""], ["satin apex grey", "#808893", "", ""], ["satin arden green", "#656763", "q by aston martin", ""], ["satin aston martin racing green", "#4d7177", "q by aston martin", ""], ["satin bronze flare", "#b0b6b8", "", ""], ["satin cetus blue", "#158fbf", "", ""], ["satin chimera blue", "#424e64", "q by aston martin", ""], ["satin cosmos orange", "#d57459", "", ""], ["satin digital violet", "#9757bc", "", ""], ["satin epsilon black", "#424856", "", ""], ["satin ion blue", "#1b5399", "", ""], ["satin iridescent emerald", "#70907a", "", ""], ["satin iridescent sapphire", "#537388", "q by aston martin", ""], ["satin lime essence", "#bdce7e", "", ""], ["satin lunar white", "#c0c7cf", "q by aston martin", ""], ["satin neutron white", "#c5cad2", "", ""], ["satin onyx black", "#434449", "q by aston martin", ""], ["satin podium green", "#0ba1a3", "", ""], ["satin spirit green", "", "", ""], ["satin spirit silver", "#b2b7c2", "", ""], ["satin sprint green", "#28a572", "", ""], ["satin synapse orange", "#ea654b", "", ""], ["satin titanium grey", "#787d77", "q by aston martin", ""], ["satin titanium silver", "#a6b8c5", "", ""], ["satin trophy green", "#347683", "q by aston martin", ""], ["satin ultra yellow", "#d3bf49", "", ""], ["satin xenon grey", "#5e6570", "q by aston martin", ""], ["scorpus red", "#b51b1e", "", ""], ["seychelles blue", "#223459", "", ""], ["silver birch provenance", "#939a99", "", ""], ["spectral silver", "", "", ""], ["spectre silver", "", "", ""], ["spirit silver", "#a5a9b5", "q by aston martin", ""], ["sprint green", "#05823b", "", ""], ["storm purple", "#47174a", "", ""], ["stratus white", "", "", ""], ["supernova red", "#87171f", "q by aston martin", ""], ["synapse orange", "#e05839", "", ""], ["titanium grey", "#7d807a", "", ""], ["titanium silver", "#8b9eac", "q by aston martin", ""], ["trophy green", "#0d4f5b", "", ""], ["tungsten silver", "#888d98", "", ""], ["ultra yellow", "#d2c301", "", ""], ["ultramarine black", "#171b24", "", ""], ["veles white", "#c5c9d2", "q by aston martin", ""], ["verdant jade", "#7e9286", "q by aston martin", ""], ["volans black", "#1f1b2b", "", ""], ["volcano red", "#891d29", "", ""], ["white stone", "", "", ""], ["xenon grey", "#48525b", "", ""], ["zenith white", "#c5c9d2", "", ""]],
  "audi": [["absolute red", "", "", "LY3F"], ["aero blue metallic", "", "", "L96Z"], ["agate brown", "", "", "L86Z"], ["agate brown metallic", "", "", "L95Y"], ["akoya silver metallic", "", "", "LY7H"], ["alaska blue metallic", "", "", "L96B"], ["almond beige metallic", "", "", "LY1Y"], ["alpaka beige metallic", "", "", "LY1W"], ["alpine white", "", "", "L90E"], ["aluminum silver metallic", "", "", "LY7M"], ["aluoptik", "", "", "L3HB"], ["amarena pearl", "", "", "LZ8U"], ["amazon blue metallic", "", "", "LY5Y"], ["amethyst", "", "", "LY4A"], ["amethyst gray metallic", "", "", "LZ4X"], ["amethyst gray pearl", "", "", "LZ4V"], ["amulet red", "", "", "LY3C"], ["andora red pearl", "", "", "LZ8N"], ["andorra blue", "", "", "L56Y"], ["antiqua blue metallic", "", "", "LV5S"], ["antique blue", "", "", "L54Y"], ["apollo silver metallic", "", "", "LY38"], ["apple green", "", "", "L64M"], ["aqua blue metallic", "", "", "LY5X"], ["aqua green metallic", "", "", "LY6M"], ["aquamarine blue metallic", "", "", "LY5S"], ["aquamarine metallic", "", "", "LY6T"], ["aquarius green metallic", "", "", "LY6X"], ["arcona white", "", "", "L582"], ["arctic silver metallic", "", "", "LX7S"], ["arctic white", "", "", "LY9D"], ["argus brown metallic", "", "", "LY8S"], ["arkona white", "", "", "Y9L/Z9"], ["arrow gray pearl effect", "#7f8993", "", "Z7W"], ["aruba blue", "", "", "LX5V"], ["ascari blue metallic", "#2f466a", "", "X5F"], ["atlas gray metallic", "", "", "LY7Q"], ["atlas white", "", "", "L91Z"], ["atoll blue metallic", "", "", "LZ5Z"], ["aurora violet", "", "", "LZ4T"], ["aurum beige metallic", "", "", "LZ1N"], ["autumn red metallic", "", "", "LY3Z"], ["ava blue metallic", "", "", "LX5J"], ["avalon green metallic", "", "", "LX6P"], ["aventurine blue metallic", "", "", "LX5S"], ["aviator blue pearl", "", "", "LX5N"], ["aviator gray metallic", "", "", "LZ7U"], ["aviator gray pearl", "", "", "LZ7W"], ["avocado green pearl effect", "#537458", "exclusive", "Z6R"], ["avus silver metallic", "", "", "LY7J"], ["azores blue metallic", "", "", "LA5V"], ["azores green metallic", "", "", "LX6S"], ["azurite blue", "", "", "LY5D"], ["bahama blue metallic", "", "", "L99F"], ["bahia beige", "", "", "LY1M"], ["bahia beige metallic", "", "", "LX1Z"], ["bahia blue", "", "", "L50A"], ["bali green", "", "", "L62M"], ["bambus metallic", "", "", "LY1Z"], ["barcellona brown", "", "", "LY8A"], ["barrel brown metallic", "", "", "LM8Y"], ["beat blue", "", "", "L51M"], ["bedford green", "", "", "LX6E"], ["beluga brown pearl", "", "", "LY8U"], ["bermuda green", "", "", "L64Z"], ["biscay blue", "", "", "L52B"], ["black", "", "", "L041"], ["bright yellow", "", "", "L11C"], ["brilliant black", "", "", "LY9B"], ["brilliant blue", "", "", "LY5K"], ["brilliant red", "", "", "LY3J"], ["brilliant white", "", "", "LY9F"], ["brilliant yellow", "", "", "LY1B"], ["brocade red", "", "", "L32A"], ["brown metallic", "", "", "L98D"], ["burgundy red pearl", "", "", "LZ3K"], ["byzanz metallic", "", "", "LY4N"], ["cactus green pearl", "", "", "LZ6L"], ["cambridge green pearl", "", "", "LZ6E"], ["camouflage green metallic", "#4a5757", "exclusive", "X6T"], ["campanella white", "", "", "LR9A"], ["canary yellow", "", "", "L11E"], ["candy white", "", "", "LB9A"], ["canvas beige metallic", "", "", "LY1X"], ["canyon red pearl", "", "", "LZ3G"], ["carat beige metallic", "", "", "LZ1U"], ["caribic blue pearl", "", "", "LZ5G"], ["carmine red", "", "", "LM3C"], ["carolina green", "", "", "L62D"], ["casablanca white", "", "", "LY9G"], ["cashmere pearl", "", "", "LZ1T"], ["castle yellow", "", "", "L12Y"], ["catalunya red metallic", "", "", "LY3T"], ["cayenne mica metallic", "", "", "LZ3Z"], ["cerise metallic", "", "", "LY3Y"], ["ceylon beige", "", "", "L13H"], ["cherry black pearl", "", "", "LZ9X"], ["chili red metallic", "", "", ""], ["chilli red", "", "", "LS3M"], ["chinchilla", "", "", "L70F"], ["chronos gray metallic", "", "", "X7G/Z7"], ["citrus yellow", "#fefe79", "exclusive", "Y1G"], ["clementine orange", "", "", "L20D"], ["cloud white", "", "", "L581"], ["cobalt blue", "", "", "L630"], ["cobalt blue metallic", "", "", "LZ5Q"], ["cobra beige", "", "", "LC1Y"], ["codiz orange", "", "", "L21C"], ["colibri green metallic", "", "", "L99Y"], ["colorado beige", "", "", "LA1M"], ["colorado red metallic", "", "", "L97D"], ["condor gray metallic", "", "", "LY7E"], ["cooler gray", "", "", "LMX3"], ["copenhagen blue", "", "", "LY5B"], ["copper metallic", "", "", "L95F"], ["coralle", "", "", "L32Z"], ["corona yellow", "", "", "L10Z"], ["cosmic yellow metallic", "", "", "LY1S"], ["cosmos blue metallic", "", "", "LX5E"], ["cosmos silver metallic", "", "", "LK5Y"], ["cricket green pearl", "", "", "LZ6N"], ["crimson red pearl effect", "", "", "LZ3H"], ["crystal blue metallic", "", "", "LY7R"], ["crystal silver metallic", "", "", "LY7T"], ["cumulus blue", "#adc7e0", "exclusive", "X5A"], ["cumulus white", "", "", "L680"], ["cuvee silver metallic", "", "", "LX1Y"], ["dakar beige metallic", "", "", "LY1Q"], ["dakota beige", "", "", "L13A"], ["dakota gray metallic", "", "", "LY1P"], ["dark green", "", "", "LY6R"], ["daytona gray pearl effect", "", "", "LZ7S/6Y"], ["deep black pearl", "", "", "LC9X"], ["deep green pearl effect", "#313735", "exclusive", "Z6E"], ["deep sea blue pearl", "", "", "LZ5A"], ["deep sea green", "", "", "L66B"], ["delphi blue", "", "", "L55Z"], ["denim blue pearl", "", "", "LZ5W"], ["desert green pearl", "", "", "LZ6W"], ["dew silver metallic", "", "", "LX7E"], ["diamond beige metallic", "#c8c5bf", "exclusive", "Z1U"], ["diamond silver metallic", "", "", "L97A"], ["district green metallic", "", "", "X6M/M4"], ["district green pearl", "", "", "LX6M"], ["dolomite gray metallic", "", "", "LY7V"], ["dolomite gray pearl", "", "", "LZ7J"], ["dolphin gray metallic", "", "", "LX7Z"], ["dove blue", "", "", "LL31"], ["dragon orange metallic", "", "", "LY2Y"], ["dynamite red", "", "", "LY3N"], ["ebony pearl", "", "", "LZ9W"], ["elm green", "", "", "L60D"], ["emerald black pearl", "", "", "LY9W"], ["emerald green", "", "", "L60Z"], ["emerald pearl", "", "", "LZ6U"], ["enzian blue", "", "", "L51B"], ["espresso brown pearl", "", "", "LZ8X"], ["estoril blue metallic", "", "", "LX5P"], ["fein beige", "", "", "LX1U"], ["firmament blue metallic", "", "", "X5B/5U"], ["floret silver metallic", "", "", "Z7G/L5"], ["future sage", "", "", "LU7Z"], ["gabun gray", "", "", "LY7A"], ["galaxy blue metallic", "", "", "LV5Z"], ["gambia red", "", "", "LA3B"], ["garnet red metallic", "", "", "LZ3F"], ["garnet red pearl effect", "#b53a40", "exclusive", "Z3F"], ["gavial green metallic", "", "", "LX6N"], ["gemini blue metallic", "", "", "L96E"], ["gemini gray metallic", "", "", "LZ7Z"], ["ginster yellow", "", "", "LY1A"], ["glacier blue metallic", "", "", "LY5U"], ["glacier white metallic", "", "", ""], ["glacier white pearl", "", "", "LS9R"], ["glazed graphit", "", "", "LJ7W"], ["gobi metallic", "", "", "LY1V"], ["gomera pearl", "", "", "LZ6P"], ["goodwood green pearl effect", "#404b47", "exclusive", "Z6X"], ["gotland green metallic", "", "", "LX6W"], ["graphite black metallic", "", "", "LB7V"], ["graphite gray metallic", "", "", "LM7W"], ["green metallic", "", "", "L97P"], ["grenadine red metallic", "", "", "U3H/S5"], ["grigio telesto", "", "", "LQ7A"], ["haina blue effect", "", "", "LX5K"], ["harvest gold metallic", "", "", "L98C"], ["havana brown", "", "", "LD8A"], ["havanna black metallic", "#3e3b35", "exclusive", "Y8X"], ["helios blue metallic", "", "", "LA5Y"], ["hibiscus red pearl metallic", "", "", "LZ3L"], ["highland green metallic", "", "", "LY6J"], ["hippy green", "", "", "L63M"], ["horizon blue", "", "", "LQ5E"], ["iberian red", "", "", "L31F"], ["ibis white", "", "", "LY9C"], ["ibiza red", "", "", "L31M"], ["ice silver metallic", "", "", "LX7W"], ["imola yellow", "", "", "LY1C"], ["inari silver metallic", "", "", "L94A"], ["indiana red metallic", "", "", "LA3V"], ["indigo pearl", "", "", "LZ5U"], ["ipanema brown metallic", "#a36e45", "exclusive", "Y8Y"], ["irish green", "", "", "L61Z"], ["irish green pearl", "", "", "LZ6G"], ["island green", "", "", "L13Y"], ["jade green", "", "", "L60Y"], ["jaipur red pearl", "", "", "LZ3S"], ["jasper green metallic", "", "", "LX6V"], ["java brown metallic", "", "", "LY8Z"], ["java green", "", "", "LY6W"], ["jet blue metallic", "", "", "LX5W"], ["kalahari beige metallic", "", "", "LA1Y"], ["kansas beige", "", "", "L91D"], ["kansas red", "", "", "L30B"], ["kemora gray pearl", "", "", "LX7F"], ["khaki brown", "", "", "LQ6U"], ["kyalami green", "", "", "Z6A/7R"], ["lago metallic", "", "", "LY6Z"], ["lake green", "", "", "LQ6A"], ["lake silver metallic", "", "", "LY7W"], ["laser red", "", "", "LY3H"], ["lava gray pearl effect", "", "", "LZ7L"], ["lemon yellow", "", "", "L15M"], ["lhasa green metallic", "", "", "LA6V"], ["light ivory", "", "", "LO7Q"], ["light silver metallic", "", "", "LY7W"], ["lilac gray", "", "", "LQ7B"], ["lime green metallic", "", "", "L96H"], ["liquid blue metallic", "", "", "LY5J"], ["lotus gray metallic", "", "", "LX7Q"], ["macaw blue effect", "", "", "LX5J"], ["madeira brown metallic", "", "", "Z8S/9E"], ["magnet gray", "", "", ""], ["mahogany brown metallic", "", "", "LB8Z"], ["malaga red", "", "", "L30C"], ["malpelo blue metallic", "", "", ""], ["mandalore silver", "", "", "LU7U"], ["mandarin", "", "", "L27H"], ["manhattan gray metallic", "", "", "LX7L"], ["manilla green", "", "", "L63Y"], ["maraschino red metallic", "", "", "LY3V"], ["marina blue", "", "", "L54D"], ["mariner blue metallic", "", "", "L98Y"], ["maroon", "", "", "L87Z"], ["mars red", "", "", "LA3A"], ["matador red pearl", "", "", "LY3S"], ["mauve red", "", "", "LY3E"], ["maya brown metallic", "", "", "LY8T"], ["mayan green", "", "", "L11D"], ["maybe mushroom", "", "", "LY9M"], ["melange beige metallic", "", "", "LY1T"], ["merian brown", "", "", "LA6A"], ["merion brown", "", "", "LA8A"], ["merlin purple pearl effect", "#3d3655", "exclusive", "Z3W"], ["meteor gray metallic", "", "", "LZ7H"], ["mexico beige", "", "", "LE1M"], ["miami blue", "", "", "L51C"], ["midnight blue", "", "", "LE5Z"], ["midnight green metallic", "", "", ""], ["minerva pearl", "", "", "LZ5N"], ["ming blue pearl", "", "", "LZ5L"], ["misano red pearl effect", "#ce2a31", "exclusive", "Z3M"], ["misano red pri metallic", "", "", "LZ3M"], ["mist blue", "", "", "LQ5J"], ["moisette metallic", "", "", "L89P"], ["monaco blue", "", "", "LA5D"], ["monsoon gray metallic", "", "", "LX7R"], ["montego black metallic", "", "", "LY9V"], ["monza silver metallic", "", "", "LX7V"], ["monza yellow", "", "", "L12Z"], ["moonlight blue pearl", "", "", "LX5R"], ["moonstone gray", "", "", "LA7C"], ["morning dew green pearl effect", "#bde1df", "exclusive", "Q85"], ["moro blue pearl", "", "", "LZ5J"], ["moss green", "", "", "LQ6V"], ["mouse gray", "", "", "L325"], ["mugello blue pearl", "", "", "LZ5E"], ["murano green pearl effect", "", "", "LZ6Q"], ["mythos black metallic", "", "", "Y9T/OE"], ["nano gray effect", "", "", "LX7M"], ["nardo gray", "#646971", "", "Y7C"], ["nautical blue metallic", "", "", "LY5Z"], ["navarra blue metallic", "", "", "X5H/2D"], ["nepal orange", "", "", "L20C"], ["nero blue pearl", "", "", "LZ5S"], ["nevada beige", "", "", "LAIN"], ["nickel beige", "", "", "LQ6D"], ["night blue metallic", "", "", "LH5X"], ["night blue pearl effect", "#2d313d", "exclusive", "Z5D"], ["nile green metallic", "", "", "LY6Y"], ["nimbus grey pearl effect", "#474b4d", "exclusive", "Z7X"], ["nogaro blue pearl effect", "#3e57ab", "exclusive", "Z5M"], ["northern blue pearl", "", "", "LZ7R"], ["novis red", "", "", "L33Y"], ["ocean blue metallic", "", "", "LZ5C"], ["oceanic blue metallic", "", "", "LY6V"], ["onyx green metallic", "", "", "LD6V"], ["onyx white pearl", "", "", "L0K1"], ["oolong gray pearl", "", "", "LX7U"], ["opal pearl", "", "", "LZ7M"], ["orange fluorescent", "", "", "L20E"], ["orange metallic", "", "", "L96G"], ["oregon beige", "", "", "L81D"], ["oyster gray metallic", "", "", "LZ7Q"], ["pacific blue", "", "", "L55G"], ["pale blue", "", "", "L289"], ["palma green metallic", "", "", "L95K"], ["panama yellow", "", "", "L11Y"], ["panther black crystal effect", "#2f2c33", "exclusive", "Z9Z"], ["panther black crystal pearl", "", "", "LZ9Z"], ["panther black metallic", "", "", "LY9Z"], ["papaya orange metallic", "", "", "LY2B"], ["papyrus metallic", "", "", "LY6U"], ["pastel blue", "", "", "L52E"], ["pastel white", "", "", "L90D"], ["pearl effect blue pearl", "", "", "LZ5T"], ["pearl white", "", "", "LL87"], ["pearl white metallic", "", "", "L0A9"], ["pearl white metallic tri-coat", "", "", "LOA9"], ["pebble gray", "", "", "LA7C"], ["pelican blue metallic", "", "", "LY5T"], ["phantom black pearl", "", "", "LZ9Y"], ["plasma blue metallic", "", "", "Z5Y"], ["platinum beige pearl effect", "", "", "LZ1Z"], ["platinum gray metallic", "", "", "LD7X"], ["polar white", "", "", "LY9H"], ["pop lila", "", "", "L40M"], ["port rose metallic", "", "", "LY4Y"], ["prism silver pearl", "", "", "LX7T"], ["progressive red metallic", "", "", ""], ["pulse orange", "", "", "LY2H"], ["pure white", "", "", "LC9A"], ["python yellow metallic", "", "", "X1W/R1"], ["quantum grey", "#5b6064", "exclusive", "X7B"], ["quartz gray metallic", "", "", "LY7G"], ["quartz metallic", "", "", "L99E"], ["racing green pearl", "", "", "LZ6H"], ["ragusa metallic", "", "", "LY6P"], ["rallye gold", "", "", "L10A"], ["raven black pearl", "", "", "LZ9V"], ["red", "", "", "LY3Q"], ["red metallic", "", "", "LZ3Q"], ["reseda green metallic", "", "", "L95E"], ["river blue", "", "", "L50Y"], ["roast tea", "", "", "LX6H"], ["royal red", "", "", "L30A"], ["ruby red pearl", "", "", "LZ3N"], ["sable brown metallic", "", "", "LY8V"], ["sable brown pearl metallic", "", "", "LZ8P"], ["saddle brown pearl", "", "", "LQ84"], ["sage green metallic", "", "", "LX6Z"], ["sahara beige", "", "", "L80Z"], ["sahara silver metallic", "", "", "LX7X"], ["sakhir gold metallic", "", "", "X1V/2Z"], ["samoa orange pearl", "", "", "LX2U"], ["samurai gray metallic", "", "", "LM7Q"], ["sand beige pearl effect", "#ded3c0", "exclusive", "Y1R"], ["sand dust gold metallic", "", "", "LC1Y"], ["santorin blue pearl", "", "", "LZ5K"], ["sapphire blue", "", "", "L50D"], ["sapphire metallic", "", "", "LY5V"], ["satellite silver effect", "", "", "LM7P"], ["satin black metallic", "", "", "LY9Y"], ["saturn red metallic", "", "", "LY4V"], ["saturn yellow metallic", "", "", "L99A"], ["savanna beige", "", "", "L620"], ["savannah beige metallic", "", "", "LZ1Y"], ["savannah beige pearl", "", "", "LZ1Y"], ["scuba blue metallic", "", "", "LX5Q"], ["sea sand", "", "", "L568"], ["sebring black crystal effect", "", "", "Y9U/R5"], ["sebring black pearl", "", "", "LY9U"], ["senegal red", "", "", "L31A"], ["sepang blue metallic", "", "", "LY5Q"], ["sepang blue pearl effect", "#4069c4", "exclusive", "Y5Q"], ["sevilla red metallic", "#3e2c32", "exclusive", "Z3C"], ["sevilla red pearl", "", "", "LZ3C"], ["shantung yellow", "", "", "L12D"], ["shiraz red pearl", "", "", "LY4S"], ["siam beige metallic", "#c3beb0", "", "Z1W"], ["sienna metallic", "", "", "L97Y"], ["sierra beige", "", "", "L490"], ["signal green", "", "", "L62Y"], ["silver gray", "", "", "L62F"], ["silver metallic", "", "", "L96D"], ["silverstone gray", "", "", "LP7D"], ["smoke blue", "", "", "L51Z"], ["smoke gray", "", "", "L594"], ["soho brown metallic", "#7b7472", "exclusive", "Y8R"], ["solar orange", "", "", "LY2G"], ["soneira red", "", "", "LY3P"], ["sonoma green metallic", "", "", "LX6R"], ["spanish green", "", "", "L63Z"], ["sphere blue metallic", "", "", "LX5X"], ["sprint blue pearl", "", "", "LZ5F"], ["stone gray metallic", "", "", "LY7U"], ["stonewashed blue", "", "", "LD5H"], ["stratus blue metallic", "", "", "LZ5B"], ["sunshine yellow", "", "", "L11E"], ["surinam red metallic", "", "", "LA3Y"], ["suzuka gray metallic", "", "", "LY7F"], ["sycamore green metallic", "", "", "LX6Y"], ["tactical green metallic", "#b79c72", "exclusive", "X6C"], ["tactical green pearl", "", "", "LX6C"], ["tamarind brown effect", "", "", "LD8S"], ["tambora gray metallic", "", "", "Z7C/N7"], ["tango red effect", "", "", "LY3U"], ["taupe metallic", "", "", "LY4Z"], ["teak brown metallic", "#483e37", "exclusive", "Z8W"], ["teak brown pearl", "", "", "LZ8W"], ["tent brown", "", "", "LZ8B"], ["terra grey metallic", "#5f5b5a", "exclusive", "X7H"], ["tibetan orange", "", "", "L21Z"], ["timeless taupe", "", "", "LY8E"], ["titanium", "", "", "L8AU"], ["titanium gray metallic", "", "", "LY7P"], ["titian red metallic", "", "", "LB3V"], ["tomato red", "", "", "L30M"], ["topaz metallic", "", "", "L99D"], ["tornado gray pearl", "", "", "LX7P"], ["tornado red", "", "", "LY3D"], ["triton blue metallic", "", "", "LV5X"], ["tropic green metallic", "", "", "LY6L"], ["tropical green", "", "", "L60A"], ["tundra brown metallic", "", "", "LW8Z"], ["tunis yellow", "", "", "L16M"], ["turbo blue", "", "", "LV5C"], ["turquoise metallic", "", "", "L96Y"], ["typhoon gray metallic", "", "", "Z7F/2L"], ["ultra blue metallic", "", "", ""], ["ultra blue pearl", "", "", "LG5C"], ["utopia blue metallic", "", "", "LX5L"], ["vegas yellow", "#fee837", "exclusive", "Z1A"], ["velvet purple pearl effect", "#38355a", "exclusive", "Q87"], ["venetian violet pearl effect", "", "", "LZ3W"], ["vesuvius grey metallic", "#4e5355", "exclusive", "X7J"], ["vicuna beige metallic", "", "", "LL1X"], ["viper green metallic", "", "", "L98B"], ["volcano black pearl", "", "", "LZ9U"], ["volcano red pearl", "", "", "LY3M"], ["waitomo blue", "", "", "LJ5L"], ["waitomo effect", "", "", "LJ5L"], ["white metallic", "", "", "2Y2Y"], ["white pearl tri-coat", "", "", "LOB9"], ["yosemite yellow", "", "", "L62H"], ["yukon yellow", "", "", "L19K"], ["zenith blue", "", "", "L639"], ["zermatt silver metallic", "", "", "LY7Y"], ["zyclam red pearl", "", "", "LZ3T"]],
  "bentley": [["alpine green", "#888d6d", "mulliner", ""], ["alpine green satin", "#8e9274", "mulliner", ""], ["anthracite", "#4e514f", "mulliner", ""], ["anthracite satin", "#555756", "mulliner", ""], ["apple green", "#6ab045", "", ""], ["arabica", "#726054", "", ""], ["arctica", "#c4c6c5", "mulliner", ""], ["arctica satin", "#cacccb", "mulliner", ""], ["barnato", "#071712", "", ""], ["beluga", "#040605", "", ""], ["bentayga bronze", "#a17545", "", ""], ["black crystal", "#080808", "", ""], ["black crystal over cricket ball", "", "mulliner", ""], ["black crystal over ice", "", "mulliner", ""], ["black sapphire", "#061121", "", ""], ["black sapphire over sequin blue", "", "mulliner", ""], ["black velvet", "#190c13", "", ""], ["blue crystal", "#4b768e", "", ""], ["breeze", "#999f9c", "mulliner", ""], ["british racing green 4", "#19210c", "mulliner", ""], ["british racing green 4 satin", "#1a220f", "mulliner", ""], ["brodgar", "#645d54", "", ""], ["brodgar over pale brodgar", "", "mulliner", ""], ["bronze", "#5a3929", "", ""], ["burgundy", "#2e0b0d", "", ""], ["cambrian grey", "#3e403f", "", ""], ["camel", "#8a7046", "mulliner", ""], ["candy red", "#7b0003", "mulliner", ""], ["candy red satin", "#7d0911", "mulliner", ""], ["claret", "#270c15", "mulliner", ""], ["cricket ball", "#420c0c", "mulliner", ""], ["cricket ball over black crystal", "", "mulliner", ""], ["cricket ball satin", "#481716", "mulliner", ""], ["cumbrian green", "#0f1d13", "", ""], ["damson", "#261623", "", ""], ["damson over silver storm", "", "mulliner", ""], ["dark cashmere", "#8e7862", "", ""], ["dark sapphire", "#08172d", "", ""], ["dark teal", "#042632", "", ""], ["dove grey", "#938a83", "", ""], ["dragon red ii", "#7b0005", "", ""], ["extreme silver", "#b1b1ae", "mulliner", ""], ["extreme silver over spectre", "", "mulliner", ""], ["extreme silver satin", "#b5b5b2", "mulliner", ""], ["ghost white pearlescent", "#b1b2a9", "mulliner", ""], ["glacier white", "#c8c8c2", "", ""], ["granite", "#6f706a", "", ""], ["gravity grey", "#413e39", "", ""], ["grey violet", "#394a61", "mulliner", ""], ["hallmark", "#a8a9a7", "", ""], ["havana", "#281c1a", "", ""], ["ice", "#adb0b0", "", ""], ["ice over black crystal", "", "mulliner", ""], ["jetstream ii", "#8da1af", "", ""], ["julep", "#afa864", "mulliner", ""], ["khamun", "#9e932f", "mulliner", ""], ["kingfisher", "#05949c", "mulliner", ""], ["light emerald", "#1f462b", "", ""], ["light emerald legacy", "#1f462b", "", ""], ["light gazelle", "#978c7a", "mulliner", ""], ["light grey satin", "#acacaa", "mulliner", ""], ["light onyx", "#2b3d45", "", ""], ["light onyx legacy", "#2b3c44", "", ""], ["light sapphire", "#003468", "mulliner", ""], ["light sapphire satin", "#05396b", "mulliner", ""], ["light windsor blue", "#438c9b", "mulliner", ""], ["light windsor blue over windsor blue", "", "mulliner", ""], ["magenta", "#62093b", "", ""], ["magnetic", "#5e605f", "", ""], ["magnetic over rose gold", "", "mulliner", ""], ["magnolia", "#bdb3a1", "", ""], ["magnolia over orange flame", "", "mulliner", ""], ["marlin", "#003a5d", "", ""], ["meteor", "#304a61", "", ""], ["midnight emerald", "#0c160e", "", ""], ["monaco yellow", "#d8a326", "mulliner", ""], ["moonbeam", "#a9a9a7", "", ""], ["moonbeam over moroccan blue", "", "mulliner", ""], ["moroccan blue", "#003689", "", ""], ["moroccan blue over moonbeam", "", "mulliner", ""], ["neptune", "#2273a2", "", ""], ["obsidian crystal", "#0e0d09", "mulliner", ""], ["old english white", "#cec7b5", "mulliner", ""], ["old english white satin", "#cec7b5", "mulliner", ""], ["onyx", "#0d0e13", "", ""], ["onyx over orange flame", "", "mulliner", ""], ["opalite", "#838477", "", ""], ["orange flame", "#a73c10", "mulliner", ""], ["orange flame over magnolia", "", "mulliner", ""], ["orange flame over onyx", "", "mulliner", ""], ["orange flame satin", "#ac451a", "mulliner", ""], ["oxford blue", "#001226", "mulliner", ""], ["pale brodgar", "#97928c", "", ""], ["pale brodgar over brodgar", "", "mulliner", ""], ["patina", "#a29f8f", "", ""], ["peacock", "#021838", "", ""], ["porcelain", "#9b9484", "", ""], ["porcelain legacy", "#9b9484", "", ""], ["portofino", "#4c88a7", "", ""], ["quartzite", "#5d5d58", "", ""], ["quartzite legacy", "#5d5d58", "", ""], ["radium", "#988e1c", "mulliner", ""], ["rose gold", "#8d7a6c", "", ""], ["rose gold over magnetic", "", "mulliner", ""], ["royal ebony", "#1d1f1f", "mulliner", ""], ["royal ebony satin", "#252626", "mulliner", ""], ["rubino red", "#710212", "", ""], ["rubino red legacy", "#710112", "", ""], ["sequin blue", "#00367e", "", ""], ["sequin blue over black sapphire", "", "mulliner", ""], ["sequin blue satin", "#023776", "mulliner", ""], ["silver frost", "#8c9598", "mulliner", ""], ["silver storm", "#a8a9a5", "mulliner", ""], ["silver storm over damson", "", "mulliner", ""], ["silver tempest", "#a8a8a6", "", ""], ["silverlake", "#7e989d", "", ""], ["snow quartz pearlescent", "#c0c0be", "mulliner", ""], ["special magnolia pearlescent", "#b1aa82", "mulliner", ""], ["spectre", "#3b3326", "", ""], ["spectre over extreme silver", "", "mulliner", ""], ["st james red", "#88000c", "", ""], ["st james red pearlescent", "#8f131b", "mulliner", ""], ["storm grey", "#3d494d", "mulliner", ""], ["storm grey satin", "#434e52", "mulliner", ""], ["sunburst gold", "#a2752a", "mulliner", ""], ["tanzanite purple", "#111f63", "", ""], ["tanzanite purple satin", "#1e2867", "mulliner", ""], ["thunder", "#45565d", "", ""], ["titan grey", "#212223", "", ""], ["topaz blue", "#06a5ac", "mulliner", ""], ["topaz blue satin", "#15aab0", "mulliner", ""], ["tourmaline green", "#979b4b", "mulliner", ""], ["tourmaline green satin", "#9b9f51", "mulliner", ""], ["tungsten", "#838c89", "", ""], ["verdant", "#1b4a35", "", ""], ["verdant over white sand", "", "mulliner", ""], ["viridian", "#002114", "mulliner", ""], ["white sand", "#abaaa1", "mulliner", ""], ["white sand over verdant", "", "mulliner", ""], ["windsor blue", "#002a37", "", ""], ["windsor blue over light windsor blue", "", "mulliner", ""]],
  "bmw": [["acid orange", "", "", "C2T"], ["aegean blue", "#1a6676", "individual", "336"], ["aegean metallic", "", "", "336"], ["agate green metallic", "", "", "177"], ["agave green", "", "", "071"], ["alaska blue metallic", "", "", "367"], ["almandine brown pearl", "", "individual", "X14"], ["alpina blue metallic", "", "", "X06"], ["alpina green ii metallic", "", "individual", "X09"], ["alpine white", "#f3f3f3", "", "300"], ["alpine white ii", "", "", "218"], ["amazon green", "", "", "076"], ["amazonite silver metallic", "", "individual", "X07"], ["amethyst grey metallic", "", "", "A09"], ["amethyst pearl effect", "#35282f", "individual", "W68"], ["ametrin metallic", "", "individual", "X1B"], ["andesite silver", "", "", "B92"], ["anglesey green", "", "individual", "P7T"], ["anglesey green metallic", "#0e573f", "", "P9R"], ["anthracite grey metallic", "", "", "055"], ["anthracite metallic", "", "", "397"], ["apricot metallic", "", "", "433"], ["aqua metallic", "", "", "451"], ["arctic", "#6c9ec0", "individual", "A34"], ["arctic blue metallic", "", "", "045"], ["arctic grey effect", "", "", "C27"], ["arctic grey metallic", "", "", "269"], ["arctic race blue metallic", "", "", "C4F"], ["arctic silver metallic", "", "", "309"], ["ascot green metallic", "", "", "353"], ["ascot grey metallic", "", "", "151"], ["aspen silver metallic", "", "", "339"], ["atacama yellow", "#f3a816", "", "B21"], ["atlanta blue metallic", "", "", "306"], ["atlantic blue", "", "", "041"], ["atlantic blue metallic", "", "", "A13"], ["atlantis", "#269ec8", "individual", "399"], ["atlas cedar metallic", "", "", "C2P"], ["aubergine", "", "", "348"], ["aura white", "#f2efed", "", ""], ["austin yellow metallic", "", "", "B67"], ["aventurin red metallic", "#671b1f", "individual", "C57"], ["aventurine red", "", "individual", "X15"], ["aventurine red pearl", "", "individual", "X1C"], ["aventurine silver metallic", "#b8c3c0", "individual", "S58"], ["avus blue metallic", "#2d5272", "individual", "276"], ["azure blue metallic", "", "", "294"], ["azurite black metallic", "#000628", "individual", "S34"], ["bahama metallic", "", "", "170"], ["baikal metallic", "", "", "588"], ["baltic blue metallic", "", "", "178"], ["barbera red", "#3d0010", "individual", "A39"], ["barcelona blue metallic", "", "", "C38"], ["barrique red metallic", "#5e2534", "", "A41"], ["belladonna purple", "", "individual", "R95"], ["bernina grey amber effect metallic", "#75746d", "", "C3E"], ["biarritz blue metallic", "", "", "363"], ["biscay blue", "", "", "140"], ["black", "", "", "086"], ["black blue", "#111425", "individual", "W32"], ["black sapphire metallic", "#282828", "", "475"], ["blue bay lagoon effect", "", "", "C5L"], ["blue onyx", "#0c1b32", "individual", "S11"], ["blue ridge mountain metallic", "#7e908f", "", "C35"], ["blue water metallic", "#8d9eaa", "", "896"], ["bluestone metallic", "", "", "C2Y"], ["bordeaux red", "", "", "053"], ["borusan turkish blue", "", "individual", "P9E"], ["boston green", "#195f69", "individual", "275"], ["brands hatch grey metallic", "", "", "C17"], ["brazil brown metallic", "", "", "154"], ["brewster green", "#224622", "individual", "T42"], ["brick red", "", "", "365"], ["bright red", "#a70026", "", "314"], ["bright red ii", "", "", "415"], ["brilliant white", "#e0e6eb", "individual", "U21"], ["bristol grey", "", "", "058"], ["british racing green", "#2a322e", "individual", "312"], ["brocade red pearl", "", "", "259"], ["bronzit beige metallic", "", "", "139"], ["brooklyn grey metallic", "#aab1b1", "", "C4P"], ["burgundy metallic", "", "", "199"], ["burgundy red pearl effect metallic", "#582228", "", "P78"], ["byzanz", "#9d5942", "individual", "355"], ["calypso red pearl", "", "", "252"], ["canyon red metallic", "", "", "343"], ["cape york green metallic", "#5a6d66", "", "C5Y"], ["capparis white", "", "", "B85"], ["carbon black metallic", "#161718", "", "416"], ["cashmere beige metallic", "", "", "301"], ["cashmere metallic", "", "", "143"], ["cashmere silver metallic", "", "", "A72"], ["ceylon gold metallic", "", "", "008"], ["chalk", "", "individual", "P7B"], ["chamonix white", "", "", "085"], ["champagne quartz metallic", "", "individual", "X08"], ["chestnut bronze effect", "", "", "C29"], ["chestnut brown", "#4d2a28", "individual", "W90"], ["chestnut red metallic", "", "", "155"], ["chiaretto red", "#680020", "individual", "894"], ["chili red", "", "", "851"], ["cinnabar", "", "", "138"], ["cinnabar metallic", "#860a12", "", "138"], ["cirrus blue metallic", "", "", "189"], ["citrin black metallic", "#151515", "", "C49"], ["citrin black pearl", "", "individual", "X02"], ["cognac", "#896956", "individual", "W98"], ["colorado yellow", "", "", "002"], ["condor yellow", "", "", "003"], ["copper metallic", "", "", "A06"], ["coral", "", "", "020"], ["cordoba red metallic", "", "", "286"], ["corona yellow", "", "", "148"], ["cosmos black", "#333333", "individual", "303"], ["cosmos blue metallic", "", "", "185"], ["cream white", "#f7e7c6", "individual", "W43"], ["crimson red", "#9f1324", "", "A61"], ["criollo metallic", "", "", "446"], ["crystal casserit black", "#362e2f", "individual", "W03"], ["crystal white", "", "", "C02"], ["crystal white pearl", "", "", "B96"], ["cypress green metallic", "", "", "152"], ["dakar yellow", "", "", "267"], ["dakar yellow ii", "#f1e281", "individual", "337"], ["damast red metallic", "", "", "B03"], ["dark blue", "", "", "263"], ["dark emerald", "", "individual", "P9H"], ["dark graphite metallic", "#3e4042", "", "A90"], ["dark green ii", "", "", "307"], ["daytona violet pearl metallic", "", "", "283"], ["deep green metallic", "", "", "A43"], ["deep sea blue metallic", "", "individual", "W44"], ["deep sea blue pearl", "#004268", "", "A76"], ["delphin metallic", "", "", "184"], ["diamond black metallic", "", "", "181"], ["diamond ii", "#cbc7bd", "individual", "A10"], ["diamond metallic", "", "", "A10"], ["dravit grey metallic", "#515355", "individual", "C36"], ["dravite grey", "", "", "C36"], ["dune grey metallic", "", "", "C7A"], ["electric red", "#a70b1b", "", "438"], ["enzian blue", "#308ac6", "individual", "W37"], ["estoril blue ii", "#3d7baf", "individual", "B45"], ["estoril blue metallic", "", "", "335"], ["eucalyptus green metallic", "#69706f", "", "C7V"], ["evergreen", "", "", "358"], ["fame green", "", "", "L38"], ["fashion grey", "", "individual", "P6H"], ["fern green metallic", "", "", "386"], ["ferrari red", "#cc0002", "individual", "U90"], ["ferric grey", "", "", "A80"], ["fiji green", "", "", "413"], ["fir green", "#0b2f21", "individual", "454"], ["fire orange", "#e66900", "individual", "U94"], ["fire orange iii", "", "individual", "P7E"], ["fire red", "", "", "C68"], ["fire red ii", "#c10424", "individual", "375"], ["fjord blue metallic", "", "", "037"], ["fjord grey pearl", "", "", "310"], ["flamenco red metallic", "#830032", "", "470"], ["flamenco red pearl", "", "", "C06"], ["florida", "", "", "066"], ["fluid black", "", "", "C2W"], ["frozen arctic grey", "", "individual", "P6X"], ["frozen black brown", "", "individual", "C5C"], ["frozen black metallic", "#000000", "individual", "U91"], ["frozen blue metallic", "#416398", "individual", "W91"], ["frozen bluestone metallic", "", "individual", "X1D"], ["frozen brilliant white metallic", "#eae9e5", "individual", "X16"], ["frozen bronze metallic", "#574d41", "individual", "X11"], ["frozen brooklyn grey metallic", "#abb2b2", "individual", "P8X"], ["frozen cashmere silver metallic", "#bab5b3", "individual", "P63"], ["frozen dark blue metallic", "#011f42", "individual", "W44"], ["frozen dark brown", "", "individual", "P6A"], ["frozen dark silver", "", "individual", "P67"], ["frozen deep green", "", "individual", "P80"], ["frozen deep grey", "#525152", "individual", "C64"], ["frozen grey", "", "individual", "P6N"], ["frozen grey ii metallic", "", "individual", "C37"], ["frozen grey metallic", "#707477", "individual", "U83"], ["frozen marina bay blue", "", "individual", "P5T"], ["frozen nomad blue", "", "individual", "C9K"], ["frozen portimao blue ii metallic", "", "individual", "C6R"], ["frozen portimao blue metallic", "#3b4a75", "individual", "X1E"], ["frozen preciosa red", "", "individual", "P9C"], ["frozen pure grey ii metallic", "#a6afb0", "individual", "X1F"], ["frozen pure grey metallic", "#888f8f", "individual", "C5A"], ["frozen purple", "", "individual", "P9A"], ["frozen red metallic", "#c43a32", "individual", "P53"], ["frozen silver metallic", "#c3cad2", "individual", "W07"], ["frozen solid white", "", "individual", "P91"], ["frozen space silver metallic", "#939791", "individual", "C7W"], ["frozen tanzanite blue iii metallic", "#25325e", "", "C7Y"], ["frozen tanzanite blue metallic", "#2c3865", "individual", "X1G"], ["frozen urban green", "", "individual", "P9Y"], ["galvanic gold metallic", "", "", "C1P"], ["gazelle beige", "", "", "128"], ["glacier blue metallic", "", "", "280"], ["glacier green metallic", "", "", "334"], ["glacier silver metallic", "#aab2b2", "", "A83"], ["golf", "", "", "070"], ["goodwood green pearl effect", "#263d34", "individual", "W67"], ["granite metallic", "", "", "025"], ["granite silver metallic", "", "", "237"], ["graphite blue metallic", "", "", "B07"], ["graphite metallic", "", "", "087"], ["green", "", "", "141"], ["grey", "", "", "C28"], ["grey black", "#303030", "individual", "P60"], ["grey green metallic", "", "", "442"], ["grey pine metallic", "#757874", "", "C8A"], ["gunmetal", "", "individual", "W24"], ["havanna metallic", "", "", "A17"], ["henna red", "", "", "052"], ["highland green", "#4b7358", "individual", "A11"], ["iberian red", "", "", "016"], ["imola red", "", "", "366"], ["imola red ii", "#9a0000", "individual", "405"], ["impala brown metallic", "", "", "418"], ["imperial blue pearl", "#002239", "", "A89"], ["indianapolis red", "#6c1013", "individual", "A31"], ["inka", "", "", "022"], ["interlogos blue pearl", "", "", "A30"], ["ionic silver metallic", "", "", "B72"], ["ipanema brown", "#703e1e", "individual", "W86"], ["irish green", "", "individual", "P7G"], ["island green metallic", "", "", "273"], ["isle of man green metallic", "#095740", "", "C4G"], ["ivory ii", "#e3e5d7", "individual", "382"], ["jade green", "", "", "078"], ["japan red", "#a32b21", "individual", "438"], ["jatoba brown metallic", "", "", "B65"], ["java green", "#58b333", "individual", "W14"], ["java green ii", "", "individual", "P7V"], ["jerez black pearl", "", "", "A73"], ["jet black", "#000000", "", "668"], ["jubilee silver", "#b8bcba", "individual", "R37"], ["jucaro beige metallic", "", "", "C2S"], ["kalahari beige metallic", "", "", "481"], ["kallisto grey metallic", "", "", "B64"], ["kiruna violet metallic", "", "", "398"], ["laguna green pearl metallic", "", "", "266"], ["laguna seca blue", "#00a0c4", "individual", "448"], ["lapis blue", "", "", "173"], ["lava grey", "#444242", "individual", "P08"], ["le castellet blue metallic", "#15418b", "", "C89"], ["le mans blue metallic", "#024073", "", "381"], ["light red", "#c8341d", "individual", "314"], ["light yellow", "#ac946f", "individual", "376"], ["lime rock grey metallic", "", "", "C39"], ["lime yellow", "#c8ba6c", "individual", "W94"], ["lipstick", "#b84637", "individual", "W88"], ["liquid blue metallic", "#677e8e", "", "B40"], ["long beach blue metallic", "", "", "C16"], ["luxor beige metallic", "", "", "219"], ["macadamia", "#4e3e34", "individual", "U80"], ["macao blue", "#21202c", "individual", "250"], ["madeira", "", "", "027"], ["madeira red", "", "individual", "R20"], ["madeira violet pearl", "", "", "302"], ["magellan grey effect", "", "", "C26"], ["magic violet metallic", "", "", "260"], ["mahagoni ii", "", "individual", "P7U"], ["mahogany metallic", "", "", "436"], ["malachite green (dark)", "#1e3a2e", "individual", "S10"], ["malachite green metallic", "", "", "205"], ["malaga red", "", "", "021"], ["maldives blue ii", "#32527a", "individual", "A15"], ["maldives blue metallic", "#548498", "", "A15"], ["malediven blue metallic", "", "", "290"], ["mandarin ii", "#e4961b", "individual", "B59"], ["manhattan green metallic", "#767260", "", "C3D"], ["marina bay blue metallic", "#2a438a", "", "C1K"], ["maroon", "", "individual", "P71"], ["marrakesh brown metallic", "#664317", "", "B09"], ["mauritius blue", "#20538c", "individual", "287"], ["mediterranean blue effect", "", "", "C10"], ["medium blue", "", "", "207"], ["melbourne red pearl", "#900d18", "", "A75"], ["merlot red metallic", "", "", "A02"], ["messing", "#7c725e", "individual", "621"], ["metropolitan blue", "#476e96", "individual", "R36"], ["mexico blue", "", "individual", "P5A"], ["miami blue", "", "individual", "P5W"], ["michigan blue metallic", "", "", "A38"], ["midnight blue metallic", "#103a45", "", "B38"], ["midnight sapphire ii", "", "individual", "R71"], ["milano beige metallic", "", "", "A84"], ["mineral green metallic", "", "", "A70"], ["mineral grey", "#465053", "", "B39"], ["mineral silver metallic", "", "", "A14"], ["mineral white metallic", "#eae8e8", "", "A96"], ["mint green", "#8adada", "individual", "W97"], ["misano blue metallic", "", "", "C1D"], ["mistral blue", "#2170b1", "individual", "U85"], ["mocca brown", "#72564a", "individual", "891"], ["mocha brown metallic", "", "", "891"], ["mojave brown metallic", "", "", "331"], ["monaco blue metallic", "#0c273a", "", "A35"], ["monte carlo blue metallic", "", "", "B05"], ["montego blue metallic", "#263466", "", "A51"], ["montreal blue pearl", "", "", "297"], ["moonlight silver metallic", "", "", "B66"], ["moonstone pearl", "", "individual", "X04"], ["mora", "#5a1531", "individual", "359"], ["morea green metallic", "", "", "288"], ["motegi red metallic", "", "", "C3K"], ["mugello red", "", "", "274"], ["mystic blue metallic", "", "", "A07"], ["nardo grey", "", "individual", "P6K"], ["nautica blue metallic", "", "", "A21"], ["nautical green", "", "", "322"], ["navarra violet metallic", "", "", "346"], ["neon yellow", "", "", "427"], ["neptune blue metallic", "#415a5e", "", "A85"], ["nero fuoco", "", "individual", "U86"], ["new polaris metallic", "", "", "060"], ["night blue", "#172435", "individual", "453"], ["night blue metallic", "", "", "040"], ["night dusk blue metallic", "", "", "C7R"], ["nogaro silver metallic", "", "", "243"], ["ocean blue", "", "", "054"], ["ocean wave blue metallic", "#394359", "", "C7U"], ["olive metallic", "", "", "349"], ["opal green metallic", "", "", "171"], ["orient blue", "#1b184f", "individual", "317"], ["orinoco pearl effect metallic", "#3c464e", "individual", "406"], ["orion silver metallic", "#c4b6aa", "", "A92"], ["oxford green", "#343f35", "individual", "430"], ["oxford green pearl metallic", "", "", "324"], ["oxide grey metallic", "#b5b4ab", "", "C4A"], ["pacific blue", "", "", "500"], ["patagonia green metallic", "", "", "A71"], ["pearl beige metallic", "", "", "411"], ["pearl silver pearl", "", "individual", "X01"], ["pepper white", "#e3e2d3", "individual", "850"], ["petrol mica", "#1e2b3c", "individual", "305"], ["petrol mica metallic", "#21333b", "", "P9M"], ["pewter", "", "", "B79"], ["pewter grey", "", "", "490"], ["phoenix orange", "", "", "028"], ["phoenix yellow", "#d8c226", "individual", "445"], ["phytonic blue metallic", "#3c5775", "", "C1M"], ["piano black", "#000000", "individual", ""], ["piemont red metallic", "", "", "C3C"], ["pistachio green metallic", "", "", "468"], ["platinum bronze", "#d8d6c6", "individual", "A53"], ["platinum bronze metallic", "#ab9f90", "", "A53"], ["platinum grey pearl", "", "", "A68"], ["platinum silver", "", "", "C2U"], ["platinum silver effect", "", "", "C08"], ["polar white", "", "", "083"], ["polarized grey metallic", "#3d4046", "", "C7T"], ["portimao blue metallic", "#3b578d", "", "C31"], ["protonic blue metallic", "", "", "C01"], ["pure blue", "#137bba", "individual", "W87"], ["pure metal silver", "#c3c7c7", "individual", "P13"], ["purple silk", "#453452", "individual", "R61"], ["pyrite brown metallic", "", "individual", "X13"], ["quartz blue metallic", "", "", "A18"], ["reseda green metallic", "", "", "075"], ["rhodonite silver metallic", "", "individual", "X17"], ["riverside blue metallic", "", "", "C3W"], ["riviera blue", "", "", "036"], ["romantic red", "", "", "369"], ["rose quartz", "#9d7f8a", "individual", "T35"], ["rosso corsa", "", "individual", "P7K"], ["royal blue metallic", "", "", "198"], ["royal burgundy red pearl", "", "", "C25"], ["royal red metallic", "", "", "390"], ["ruby black metallic", "#22191a", "individual", "X03"], ["ruby red ii pearl effect", "#8d2228", "individual", "S03"], ["ruby red metallic", "", "", "018"], ["sable brown metallic", "", "", "196"], ["safari beige", "", "", "147"], ["sahara", "", "", "006"], ["sahara beige metallic", "", "", "443"], ["sakhir orange ii metallic", "", "", "C1H"], ["sakhir orange iii metallic", "#9c3509", "", "P93"], ["sakhir orange metallic", "", "", "B50"], ["salmon silver metallic", "", "", "203"], ["samoa blue metallic", "", "", "295"], ["san francisco red pearl", "", "", "C34"], ["san marino blue", "#3c29ad", "individual", "B51"], ["san remo green metallic", "", "", "C4E"], ["sanremo green pearl", "", "", "C4E"], ["santorini blue ii", "#328ada", "individual", "327"], ["sao paulo yellow", "#bbbf42", "", "C4H"], ["sapphire blue metallic", "", "", "149"], ["saturn blue", "", "", "176"], ["savannah beige", "", "", "187"], ["savannah beige metallic", "", "", "282"], ["sea green metallic", "", "", "393"], ["seaside blue metallic", "", "", "C1R"], ["sedona red metallic", "", "", "A79"], ["sepang bronze", "#5b4c41", "individual", "A32"], ["sepang silver metallic", "", "", "A32"], ["sepia brown", "", "", "142"], ["sepia iii metallic", "#5b5656", "", "S0N"], ["sepia violet", "#443d51", "individual", "474"], ["siena red ii", "#5f0000", "individual", "362"], ["sienna brown metallic", "", "", "009"], ["sienna red pearl metallic", "", "", "281"], ["sierra beige", "", "", "012"], ["sierra red metallic", "", "", "357"], ["signal green", "#16c073", "individual", "P56"], ["silver blue", "", "", "C33"], ["silver grey metallic", "", "", "A08"], ["silver stone ii metallic", "", "", "A29"], ["silverlake", "#9faebf", "individual", "T61"], ["silverstone metallic", "", "", "425"], ["singapore grey metallic", "", "", "B41"], ["skyscraper grey metallic", "#888e8e", "", "C4W"], ["slate green metallic", "", "", "449"], ["smoked topaz pearl", "", "individual", "X12"], ["smokey green", "", "", "C71"], ["snapper rocks blue metallic", "", "", "C1G"], ["solar orange metallic", "", "", "B78"], ["sonic speed blue metallic", "", "", "C1A"], ["sonora metallic", "#7e6e54", "", "A23"], ["sophisto grey ii pearl", "", "", "B90"], ["sophisto grey metallic", "", "", "C22"], ["sophisto grey pearl", "", "", "A90"], ["sorrent blue metallic", "", "", "360"], ["space grey metallic", "#76787b", "", "A52"], ["space silver metallic", "#aaada5", "", "C67"], ["sparkling bronze metallic", "", "", "B06"], ["sparkling brown pearl metallic", "", "", "B53"], ["sparkling copper metallic", "#757983", "", "C55"], ["sparkling graphite", "#454442", "individual", "A22"], ["sparkling storm metallic", "", "", "C07"], ["speed yellow", "#edb43d", "individual", "U96"], ["st. james red", "#d11e25", "individual", "W65"], ["stato blue", "", "", "044"], ["steel blue metallic", "", "", "372"], ["steel grey pearl effect", "#373d4e", "individual", "400"], ["sterling pearl grey metallic", "", "", "472"], ["sterling silver metallic", "", "", "244"], ["sternrubin", "", "individual", "P9L"], ["storm bay metallic", "#6c767f", "", "C3N"], ["strato blue metallic", "", "", "150"], ["stratus grey", "#4b5157", "individual", "440"], ["sunburst gold", "#d69410", "individual", "P66"], ["sunset orange metallic", "", "", "C1X"], ["sunstone metallic", "", "", "C1N"], ["suzuka grey", "#e1e2e7", "individual", "W31"], ["tahiti green", "#04727e", "individual", "A78"], ["taiga metallic", "", "", "072"], ["tanzanite blue ii metallic", "#294774", "individual", "C3Z"], ["tanzanite blue pearl metallic", "", "individual", "X10"], ["tasman green metallic", "", "", "A81"], ["techno violet pearl", "", "", "299"], ["terra brown pearl", "", "", "C1L"], ["thunder", "", "individual", "P6L"], ["thundernight metallic", "", "", "C56"], ["titan silver metallic", "", "", "354"], ["titanium grey metallic", "", "", "A36"], ["tobago blue", "#10326a", "individual", "256"], ["toledo blue metallic", "", "", "482"], ["topaz blue metallic", "", "", "364"], ["topaz brown metallic", "", "", "013"], ["topaz gold", "#a6891e", "individual", "W02"], ["toronto red metallic", "#c73023", "", "C3G"], ["tourmaline violet metallic", "", "", "897"], ["tramonto bordeaux", "#3d0a09", "individual", "P44"], ["tundra green metallic", "", "", "068"], ["turquoise green", "", "", "326"], ["turquoise metallic", "", "", "065"], ["twilight purple", "", "individual", "P28"], ["urban green", "#557543", "individual", "A04"], ["utah orange effect", "", "", "C66"], ["valencia orange metallic", "#c94f26", "", "B44"], ["vancouver green metallic", "#2b453d", "", "C84"], ["vegas red metallic", "#7d272a", "", "C68"], ["velvet blue", "", "", "379"], ["velvet orchid", "", "", "L74"], ["velvet violet pearl effect", "#211e53", "individual", "379"], ["verdant green", "", "individual", "P75"], ["verde british racing", "", "individual", "P6E"], ["verde mantis", "", "individual", "P5N"], ["vermillion red metallic", "", "", "A82"], ["vermont bronze metallic", "", "", "C1Z"], ["vermont green metallic", "", "", "356"], ["verona red", "", "", "024"], ["vert green", "#222b21", "individual", "W23"], ["violet black", "", "", "304"], ["violet blue", "#776ef2", "individual", "435"], ["violet red", "", "", "316"], ["violet red ii", "", "", "328"], ["volcano grey", "", "", "329"], ["voodoo blue", "", "individual", "P5C"], ["white aluminum matte metallic", "#f1f5f7", "", ""], ["wildberry", "#482a2f", "individual", "T09"], ["yas marina blue", "", "", "B68"], ["zandvoort blue", "", "", "C6E"], ["zanzibar ii", "", "individual", "P7W"]],
  "ferrari": [["argento nürburgring", "#b8b9ae", "", "101/C"], ["argento siracusa", "", "tailor made", ""], ["bianco artico", "#b8b8b6", "", "PPG 205002"], ["bianco avus", "#bdbdb3", "", "100"], ["bianco cervino", "#cbccca", "", "PPG205001"], ["bianco courmayeur", "", "tailor made", ""], ["bianco king", "", "tailor made", ""], ["blu capri", "", "tailor made", ""], ["blu corsa", "#377996", "", ""], ["blu genziana", "", "tailor made", ""], ["blu notte", "", "tailor made", ""], ["blu pozzi", "#0c0e13", "", "520"], ["blu roma", "#56616a", "", "QAO16028"], ["blu scozia", "#333747", "", "593"], ["blu swaters", "#202b3d", "", "513/C"], ["blu tour de france", "#121b34", "", ""], ["canna di fucile", "#424442", "", ""], ["celeste trevi", "#808e8d", "", ""], ["giallo modena", "#bfa025", "", "DS 4305"], ["giallo montecarlo", "#e2ce75", "", ""], ["giallo triplo strato", "", "", ""], ["grigio alloy", "#a2a79f", "", "750"], ["grigio scuro", "#42423f", "", "792"], ["grigio silverstone", "#575851", "", ""], ["grigio silverstone opaco", "", "", ""], ["grigio titanio metallic", "#8a928d", "", "FQ 3238"], ["nero", "#121210", "", "DS 1250"], ["nero daytona", "#222220", "", "508"], ["nero purosangue", "#171717", "", ""], ["rosso 70 anni", "", "", ""], ["rosso corsa", "#9d1f10", "", "DS 322"], ["rosso dino", "#b7471d", "", ""], ["rosso ferrari f1-75 opaco", "", "", ""], ["rosso fx", "", "", ""], ["rosso imola", "#e45041", "", ""], ["rosso magma", "", "", ""], ["rosso mugello", "#63211f", "", "325"], ["rosso portofino", "", "", ""], ["rosso racing 2025 opaco", "#5b1e1e", "", ""], ["rosso scuderia", "#b83822", "", ""], ["rosso taormina", "", "tailor made", ""], ["verde british racing", "#24392c", "", ""], ["verde nürburgring", "", "", ""], ["verde toscana", "#81856b", "", ""], ["verde volterra", "", "tailor made", ""], ["viola hong kong", "", "", ""]],
  "lamborghini": [["amaranto", "#561721", "ad personam", "F14 7058"], ["arancio", "#d44500", "", "F14 7057"], ["arancio anthaeus", "#f16319", "", "F14 Q0L4"], ["arancio anthaeus matt", "#f16319", "", ""], ["arancio anthaeus shiny", "#f16319", "ad personam", "F14 7130"], ["arancio apodis", "#fe5900", "ad personam", "F14 7108"], ["arancio argos", "#d33407", "ad personam", "F14 Q0D5"], ["arancio borealis", "#e07832", "", "F14 C5C5"], ["arancio bruciato", "#b03800", "", "F14 7036"], ["arancio bruciato matt", "#b03800", "", "F14 7037"], ["arancio california", "", "ad personam", ""], ["arancio dac", "#cc2723", "ad personam", "F14 7063"], ["arancio dac lucido", "#cd0200", "ad personam", "F14 7086"], ["arancio dac matt", "#cc2723", "ad personam", ""], ["arancio eclipse", "#974a0b", "", "F14 7128"], ["arancio eclipse matt", "#974a0b", "", "F14 7129"], ["arancio egon", "#f13f05", "", "F14 7141"], ["arancio livrea", "#ff7400", "ad personam", "F14 7062"], ["arancio livrea lucido", "#f87000", "ad personam", "F14 7087"], ["arancio livrea matt", "#ff7400", "ad personam", ""], ["arancio xanto", "#f34412", "ad personam", "F14 Q0M8"], ["arancio xanto matt", "#f34412", "ad personam", "F14 7033"], ["azzurro thetys", "#adbec7", "ad personam", "F14 Q0C7"], ["balloon white", "#d2d3c8", "ad personam", "F14 Q0D8"], ["bianco asopo", "#e7e7e2", "", "F14 7034"], ["bianco asopo matt", "#e7e7e2", "", "F14 7071"], ["bianco canopus", "#d2d3c8", "", "F14 Q0C1"], ["bianco canopus matt", "#d2d3c8", "", ""], ["bianco comes", "#d5ccd4", "", "F14 7044"], ["bianco icarus", "#d1d4d6", "", "F14 2Y2Y"], ["bianco monocerus", "#e5e7e7", "", "F14 T9T9"], ["bianco monocerus matt", "#e5e7e7", "", "7113"], ["bianco phanes", "#e9edea", "", "F14 Q0L7"], ["bianco phanes matt", "#e9edea", "", ""], ["bianco sapphirus", "#bbcde4", "", "F14 7131"], ["bianco siderale", "#bcc0d0", "", "F14 7110"], ["bianco siderale matt", "#c9d1e1", "", "F14 7121"], ["blu aegeus", "#165882", "", "F14 Q0M5"], ["blu aegeus matt", "#165882", "", ""], ["blu aegir", "#5395b3", "", "F14 Q0M2"], ["blu amnis", "#005da0", "ad personam", "F14 7075"], ["blu amnis matt", "#005da0", "ad personam", ""], ["blu arione", "#5395b3", "", "F14 7038"], ["blu arione matt", "#5395b3", "", ""], ["blu astraeus", "#021e3f", "", "F14 2D2D"], ["blu astraeus matt", "#021e3f", "", "7112"], ["blu caelum", "#295482", "ad personam", "F14 E9E9"], ["blu cepheus", "#62afdd", "ad personam", "F14 Q0C9"], ["blu eleos", "#2c6abc", "", "F14 K6K6"], ["blu eleos matt", "#07467c", "", "7114"], ["blu eliadi", "#004b98", "ad personam", "F14 7088"], ["blu eliadi matt", "#004b98", "ad personam", "F14 7109"], ["blu glauco", "#2ea4a0", "ad personam", "F14 Q0C8"], ["blu grifo", "#18223a", "", "F14 Q0G8"], ["blu grifo matt", "#18223a", "ad personam", "Q0G8"], ["blu grifo shiny", "#142441", "ad personam", "F14 7135"], ["blu inaco matt", "", "ad personam", ""], ["blu lacus", "#0d1622", "ad personam", "F14 7104"], ["blu lacus matt", "#0d1622", "ad personam", "F14 7118"], ["blu le mans", "#005da0", "", "F14 Q0G7"], ["blu marinus matt", "#23435a", "", "F14 7146"], ["blu mehit", "#165570", "", "F14 7027"], ["blu mehit matt", "#165570", "", ""], ["blu nethuns", "#004ea5", "ad personam", "F14 Q0D7"], ["blu notte", "#274063", "", "F14 7051"], ["blu okeanos", "#0b1b2b", "ad personam", "F14 7105"], ["blu okeanos matt", "#0b1b2b", "ad personam", "F14 7119"], ["blu sagari", "#00285e", "ad personam", "F14 7089"], ["blu seiler", "#3a9fec", "", "F14 7068"], ["blu seiler matt", "#3a9fec", "ad personam", "7068"], ["blu sideris", "", "ad personam", ""], ["blu uranus", "#006a85", "ad personam", "F14 7046"], ["blu uranus matt", "#006a85", "ad personam", "F14 7020"], ["bronzo hypnos", "#9b7655", "ad personam", "F14 7065"], ["bronzo oreadi", "#9b826a", "ad personam", "F14 7090"], ["bronzo serse", "#8b745a", "ad personam", "F14 7091"], ["bronzo serse matt", "#8b745a", "ad personam", ""], ["bronzo zante", "#bd9067", "", "F14 7039"], ["bronzo zenas", "#b6916e", "", "F14 7016"], ["bronzo zenas matt", "#b6916e", "", ""], ["celeste fedra", "#74c7cc", "ad personam", "F14 7064"], ["giallo", "#ffb800", "", "F14 7116"], ["giallo auge", "#f9b80c", "", "F14 L1L1"], ["giallo belenus", "#d3b813", "", "F14 Q0N4"], ["giallo crius", "", "ad personam", "F14 7152"], ["giallo fides", "#d3b813", "", "F14 7035"], ["giallo fides matt", "#d3b813", "", ""], ["giallo inti", "#fec00d", "", "F14 2I2I"], ["giallo telemaco", "#e9ae00", "", "F14 7069"], ["giallo telemaco matt", "#e9ae00", "", ""], ["giallo tenerife", "#eed800", "ad personam", "F14 Q0A6"], ["grigio acheso", "#6e7176", "ad personam", "F14 7015"], ["grigio acheso matt", "#6e7176", "ad personam", "7015"], ["grigio acheso shiny", "#6e7176", "ad personam", "F14 7122"], ["grigio adamas", "#d5d3c9", "ad personam", "F14 Q0E6"], ["grigio adamas matt", "#d5d3c9", "ad personam", ""], ["grigio antares", "#aaa7a1", "", "F14 Q0B2"], ["grigio artis", "#bbb7b0", "ad personam", "F14 Q0P2"], ["grigio artis lucido", "#bbb7b0", "", "F14 7047"], ["grigio artis matt", "#bbb7b0", "", "Q0P2"], ["grigio china", "#545455", "", "F14 7106"], ["grigio china matt", "#545455", "ad personam", ""], ["grigio china shiny", "#545455", "ad personam", "F14 7123"], ["grigio crater", "#35383b", "ad personam", "F14 7136"], ["grigio crater matt", "#35383b", "ad personam", "F14 7137"], ["grigio hati", "#919595", "ad personam", "F14 7022"], ["grigio keres", "#504e4d", "", "F14 N0N0"], ["grigio keres matt", "#504e4d", "", "F14 7111"], ["grigio liqueo", "#d5d0cb", "ad personam", "F14 Q0E4"], ["grigio lynx", "#535455", "", "F14 6Y6Y"], ["grigio nimbus", "#adafb1", "", "F14 L5L5"], ["grigio nimbus matt", "#adafb1", "", "7115"], ["grigio telesto", "#42474a", "ad personam", "F14 6Z6Z"], ["grigio telesto matt", "#42474a", "ad personam", "F14 7117"], ["grigio titans", "#6e6d6a", "ad personam", "F14 Q0D4"], ["grigio titans matt", "#6e6d6a", "ad personam", "Q0D4"], ["grigio vulcano", "#545757", "ad personam", "F14 7120"], ["grigio vulcano matt", "#545757", "ad personam", ""], ["marrone alcestis", "#38281b", "", "F14 0Y0Y"], ["marrone apus matt", "", "ad personam", ""], ["marrone eklipsis", "#270901", "", "F14 7067"], ["nero granatus", "#140200", "", "F14 Q0P0"], ["nero helene", "#040508", "", "F14 0E0E"], ["nero nemesis", "#121314", "", "F14 Q0B9"], ["nero nemesis matt", "#121314", "ad personam", "Q0B9"], ["nero noctis", "#151515", "", "F14 A2A2"], ["oro elios", "#b4976a", "ad personam", "F14 Q0D1"], ["oro elios matt", "#c39a63", "ad personam", "F14 7048"], ["rosso anteros", "#8e0017", "", "F14 Y1Y1"], ["rosso arancio", "#b22a1a", "", "F14 7052"], ["rosso bia", "#90000c", "ad personam", "F14 Q0E1"], ["rosso efesto", "#a00a00", "", "F14 Q0A5"], ["rosso mars", "#af000d", "", "F14 N9N9"], ["rosso mimir", "#af000d", "ad personam", "F14 Q0N7"], ["rosso mimir matt", "#af000d", "ad personam", "Q0N7"], ["rosso pyra", "#951f25", "", "F14 7041"], ["rosso pyra matt", "#951f25", "", ""], ["verde aiace", "#b1c912", "ad personam", "F14 7125"], ["verde aiace matt", "#b1c912", "ad personam", ""], ["verde alceo", "#88b31b", "", "F14 Q0M4"], ["verde alceo matt", "#88b31b", "ad personam", "Q0M4"], ["verde campus", "", "ad personam", "F14 7163"], ["verde campus matt", "", "ad personam", "F14 7164"], ["verde citrea", "#abb612", "", "F14 7054"], ["verde citrea matt", "#abb612", "", "F14 7055"], ["verde copreo", "#73b425", "ad personam", "F14 7093"], ["verde copreo matt", "#73b425", "ad personam", "7093"], ["verde egeria", "#5bc43d", "ad personam", "F14 7025"], ["verde ermes", "#1f3c1b", "", "F14 Q0B5"], ["verde ermes matt", "#707869", "", "F14 7134"], ["verde gea", "#6d6341", "", "F14 7042"], ["verde gea lucido", "#6d623d", "ad personam", "F14 7043"], ["verde gea matt", "#6d6341", "ad personam", "7042"], ["verde hydra", "#2b1c46", "ad personam", "F14 7021"], ["verde hydra matt", "#0c2820", "ad personam", "F14 7124"], ["verde lares", "#e07832", "", "F14 Q6Q6"], ["verde mantis", "#73b425", "", "F14 A3A3"], ["verde mercurius", "#038a31", "", "F14 7143"], ["verde metallic", "#467e43", "", "F14 7059"], ["verde scandal", "#b1c912", "ad personam", "F14 Q0D2"], ["verde selvans", "#88b31b", "", "F14 Q0N2"], ["verde turbine", "#565341", "", "F14 Q0G9"], ["verde turbine lucido", "#565341", "ad personam", "F14 7107"], ["verde turbine matt", "#565341", "ad personam", "Q0G9"], ["verde viper", "#127c34", "ad personam", "F14 7103"], ["viola 30th", "#945c83", "", "F14 Q0L6"], ["viola 30th matt", "#945c83", "ad personam", "F14 7076"], ["viola 30°", "#945c83", "", "F14 Q0L6"], ["viola aletheia", "#000035", "ad personam", "F14 Q0P1"], ["viola bast", "#af0e6f", "", "F14 7050"], ["viola galaxias", "#1a1421", "ad personam", "F14 7139"], ["viola galaxias matt", "#1a1421", "ad personam", "F14 7140"], ["viola mel", "#2b1c46", "ad personam", "F14 7023"], ["viola mel matt", "#2b1c46", "ad personam", ""], ["viola mithras", "#4938aa", "ad personam", "F14 7066"], ["viola nebula", "#6a1de7", "", "F14 7031"], ["viola nebula matt", "#6a1de7", "ad personam", "7031"], ["viola pasifae", "#7816bc", "ad personam", "F14 Q0M3"], ["viola rubus", "#761569", "", "F14 7053"], ["viola rubus matt", "#761569", "", ""]],
  "maserati": [["acquamarina", "#78a1a5", "fuoriserie", ""], ["ai aqua rainbow", "#4a9eb9", "fuoriserie", ""], ["ai aqua rainbow matte", "#4a92aa", "fuoriserie", ""], ["azzurro astro glossy", "#5d7392", "fuoriserie", ""], ["azzurro astro matte", "#7781a2", "fuoriserie", ""], ["azzurro aureo", "#64a495", "fuoriserie", ""], ["bianco", "#dfdedc", "", ""], ["bianco alabastro", "#cabfb3", "fuoriserie", ""], ["bianco astro", "#b3b4b6", "", ""], ["bianco astro metallic", "#b4b5b7", "", ""], ["bianco audace matte", "#dae1eb", "", ""], ["bianco pastello", "", "", ""], ["blu atmosfera", "", "", ""], ["blu corse", "#6593c8", "fuoriserie", ""], ["blu corse matte", "#393d87", "fuoriserie", ""], ["blu denim", "#4a656e", "fuoriserie", ""], ["blu emozione", "#14186b", "", ""], ["blu graphite", "#4b4f5d", "fuoriserie", ""], ["blu graphite texturized", "#4b4f5d", "fuoriserie", ""], ["blu inchiostro", "#02067f", "fuoriserie", ""], ["blu infinito", "#1555ef", "", ""], ["blu intenso", "#26458a", "", ""], ["blu intenso metallic", "#284a8f", "", ""], ["blu maserati", "#061425", "fuoriserie", ""], ["blu modena", "#131b28", "", ""], ["blu nobile", "", "fuoriserie", ""], ["blu nobile tri-coat", "#1c2834", "fuoriserie", ""], ["blu pastello", "#0a427f", "fuoriserie", ""], ["blu royale", "#08182d", "fuoriserie", ""], ["blu sofisticato", "#213043", "fuoriserie", ""], ["blu victory", "#132946", "fuoriserie", ""], ["bordeaux pontevecchio", "#562f30", "fuoriserie", ""], ["bronzo", "#564436", "fuoriserie", ""], ["bronzo opaco", "#503b37", "fuoriserie", ""], ["dark aurora boreale", "#3e9aa1", "fuoriserie", ""], ["devil orange", "#d7432a", "", ""], ["digital aurora", "#295590", "fuoriserie", ""], ["digital mint", "#8caab4", "fuoriserie", ""], ["digital mint matte", "#91b1b8", "fuoriserie", ""], ["galactic orange", "", "fuoriserie", ""], ["giallo corse", "", "fuoriserie", ""], ["giallo corse quad-coat", "#f3d18e", "fuoriserie", ""], ["giallo genio", "#e4d7ae", "fuoriserie", ""], ["giallo genio matte", "#ebd8a0", "fuoriserie", ""], ["giallo modenese", "#ebb63d", "", ""], ["gold venus", "", "fuoriserie", ""], ["green jupiter", "#66795a", "fuoriserie", ""], ["grigio cangiante", "", "fuoriserie", ""], ["grigio cangiante tri-coat", "#d0c0b0", "fuoriserie", ""], ["grigio incognito", "#c1c5cc", "", ""], ["grigio lamiera glossy", "#c7cbcf", "fuoriserie", ""], ["grigio lamiera matte", "#a9bac4", "fuoriserie", ""], ["grigio lava", "#76716d", "", ""], ["grigio lava metallic", "#7c7671", "", ""], ["grigio lava opaco", "#878582", "fuoriserie", ""], ["grigio maratea", "#555451", "", ""], ["grigio maratea matte", "#6a6967", "", ""], ["grigio mistero", "#aab1b2", "", ""], ["hypergreen", "#b7d407", "fuoriserie", ""], ["liquid metal matte", "#909598", "fuoriserie", ""], ["military teal matte", "", "fuoriserie", ""], ["nero assoluto", "#242222", "", ""], ["nero cometa glossy", "#101510", "fuoriserie", ""], ["nero essenza", "#040505", "", ""], ["nero tempesta", "#494844", "", ""], ["nero tempesta metallic", "#4c4c48", "", ""], ["night interaction", "#39353c", "", ""], ["orange glow", "#ed4a00", "fuoriserie", ""], ["orange zest", "#b73f19", "fuoriserie", ""], ["oro lirico", "#ddb4a3", "fuoriserie", ""], ["powder nude texturized", "", "fuoriserie", ""], ["rame folgore", "#5e575e", "", ""], ["rame folgore matte", "#5c565c", "", ""], ["rose gold liquid metal", "#b47c5f", "fuoriserie", ""], ["rosso granturismo", "#b80022", "fuoriserie", ""], ["rosso granturismo metallic", "#c20125", "fuoriserie", ""], ["rosso velluto", "#5f1619", "fuoriserie", ""], ["rosso vincente", "#be0109", "", ""], ["urban green", "#6a7b09", "fuoriserie", ""], ["verde giada", "#39443c", "", ""], ["verde royale", "#62715b", "fuoriserie", ""], ["verde smeraldo", "#265641", "fuoriserie", ""], ["verde terra", "#4a4e42", "fuoriserie", ""], ["vintage ochre", "#db912f", "fuoriserie", ""]],
  "mclaren": [["abetone green", "", "mso", "MCL/59684"], ["abu dhabi blue", "", "mso", "MCL/696250"], ["abyss black", "#181c26", "mso", "MC0005E"], ["acid", "#d9e354", "mso", "MCL/59680"], ["acid yellow", "", "mso", "MCL/29610"], ["agera blue", "", "mso", "MCL/696128"], ["agrigan", "", "mso", "MCL/99556"], ["alaskan diamond white", "#dae1e3", "mso", "MCL/19616"], ["alchemist white", "", "mso", "MCL/19659"], ["aletheia pearl", "", "mso", "MCL/496109"], ["amalfi green", "", "mso", "MCL/55687"], ["amaranth red", "#63071d", "", "PC0152"], ["amazon colourstream", "", "mso", "MCL/59637"], ["amber black", "", "mso", "MCL/7957"], ["ambit blue", "", "mso", "MCL/646145"], ["amethyst black", "#170a1f", "mso", "MC0011E"], ["anatahan quartz", "", "mso", "MCL/09636"], ["anniversary orange", "#f8ac30", "mso", "MCL/39538"], ["anniversary white", "", "mso", "MCL/19635"], ["anthracite", "#585c63", "", "PC0145"], ["apex grey", "", "mso", "MCL/896102"], ["arbor", "", "mso", "MCL/59691"], ["ardennes", "#019170", "", "PC0149"], ["argon", "", "mso", "MCL/84663"], ["arques blue", "", "mso", "MCL/696205"], ["atacama yellow", "", "mso", "MCL/29623"], ["athea grey", "", "mso", "MCL/89694"], ["atlantic alchemist b", "", "mso", "MCL/696189"], ["atlantic blue", "", "mso", "MCL/696130"], ["atlantic colourstream", "", "mso", "MCL/59638"], ["aubergine", "", "mso", "MCL/49625"], ["aubergine metallic", "", "mso", "MCL/496105"], ["aurora blue", "#080b4e", "", ""], ["aurum silver", "", "mso", "MCL/09640"], ["azores", "", "mso", "MCL/34529"], ["aztec gold", "", "mso", "MCL/04523"], ["azure blue", "", "mso", "MCL/6211"], ["balearic blue", "", "mso", "MCL/69672"], ["baltic blue", "", "mso", "MCL/69652"], ["belize blue", "#34767f", "", "EC0039E"], ["black gold", "", "mso", "MCL/99560"], ["black ingot", "", "mso", "MCL/94666"], ["blade silver", "", "", "MCL/0259"], ["blue", "", "mso", "MCL/6111"], ["borealis", "#201c19", "mso", "MC0018E"], ["bourbon", "", "mso", "MCL/7351"], ["british racing green", "", "mso", "MCL/59663"], ["burnished copper", "", "mso", "MCL/04524"], ["burton blue", "#1a0473", "mso", ""], ["caesium bronze", "", "mso", "MCL/79612"], ["calendula black", "", "mso", "MCL/99599"], ["caliber black", "", "mso", "MCL/94562"], ["camo green", "", "mso", "MCL/59631"], ["canopus white", "", "mso", "MCL/19641"], ["carbon black", "", "mso", "MCL/9211"], ["carlyle grey c", "", "mso", "MCL/896106"], ["casa blue", "", "mso", "MCL/696151"], ["casino black", "", "mso", "MCL/99638"], ["celestial blue", "", "mso", "MCL/696149"], ["cepheus blue", "", "mso", "MCL/6195"], ["ceramic grey", "#6d717a", "mso", "MC0009E"], ["cerberus pearl", "", "mso", "MCL/49634"], ["cerulean blue", "", "mso", "MCL/69618"], ["chalk grey", "", "mso", "MCL/896116"], ["cherry black", "", "mso", "MCL/96665"], ["chicane effect", "#65686b", "mso", "MCL/84574"], ["chicane grey", "", "mso", "MCL/84546"], ["chiltern green", "", "mso", "MCL/59646"], ["cirrus grey", "#a7aaaa", "mso", "PC0003"], ["classic bronze", "", "mso", "MCL/7970"], ["classic dark bronze", "", "mso", "MCL/7971"], ["cobalt violet", "", "mso", "MCL/42527"], ["colorado gold", "", "mso", "MCL/0967"], ["colourstream", "", "mso", "MCL/696109"], ["cool grey", "", "mso", "MCL/89685"], ["corsa red", "", "mso", "MCL/4913"], ["cosmos", "#070706", "", "EC0023E"], ["costume blue metallic", "", "mso", "MCL/696136"], ["crystal blue", "", "mso", "MCL/696186"], ["curacao blue", "#6ebbd4", "mso", "MCL/62532"], ["dark burnished copper", "", "mso", "MCL/09634"], ["dark hulk green", "", "mso", "MCL/596119"], ["dark sapphire blue", "", "mso", "MCL/696206"], ["dark victory grey", "", "mso", "MCL/89697"], ["delta red", "#f93e23", "mso", "MCL/44554"], ["diamond black", "", "mso", "MCL/99652"], ["divine red", "", "mso", "MCL/496121"], ["dove grey", "#7e807d", "mso", "MCL/89667"], ["dove spark", "", "mso", "MCL/896117"], ["dragon green", "", "mso", "MCL/59651"], ["electric blue", "", "mso", "MCL/69648"], ["ember orange", "#ae460b", "", "EC0044E"], ["equinox purple", "", "mso", "MCL/496106"], ["etna orange", "", "mso", "MCL/39572"], ["fijian green", "", "mso", "MCL/59613"], ["fire black", "", "mso", "MCL/7311"], ["fistral blue", "", "mso", "MCL/69649"], ["flintgrau metallic", "", "mso", "MCL/89627"], ["flux green", "#797d1b", "", ""], ["flux green ii", "#c6d200", "", "PC0142"], ["francesca", "", "mso", "MCL/59699"], ["french racing blue", "", "mso", "MCL/69111"], ["frost blue", "", "mso", "MCL/696188"], ["frost blue pearl", "", "mso", "MCL/696135"], ["fuji white", "", "mso", "MCL/19614"], ["galaxit black", "", "mso", "MCL/99628"], ["gallica red", "", "mso", "MCL/49687"], ["gem stone black", "", "mso", "MCL/99695"], ["gemini purple", "", "mso", "MCL/49677"], ["glacier pearl white", "", "mso", "MCL/1966"], ["glacier white", "#cdd2d6", "", ""], ["gotham black", "", "mso", "MCL/99642"], ["graphite grey", "", "mso", "MCL/8212"], ["grauschwartz grey", "", "mso", "MCL/89621"], ["green ivy", "", "mso", "MCL/59661"], ["grigio medio", "", "mso", "MCL/89634"], ["gt silver", "", "mso", "MCL/09622"], ["helios orange", "#e57a34", "mso", "MC0019E"], ["hello green", "", "mso", "MCL/59650"], ["heritage green", "", "mso", "MCL/59629"], ["horsell green", "", "mso", "MCL/59692"], ["huntingdon blue a", "", "mso", "MCL/696166"], ["ice silver", "#adb1b2", "", "EC0003E"], ["ice white", "#f8f8f3", "", "PC0151"], ["interstella grey", "", "mso", "MCL/89661"], ["iridium blue", "", "mso", "MCL/69619"], ["jet white", "", "mso", "MCL/19654"], ["juniper black", "", "mso", "MCL/99680"], ["keswick green", "", "mso", "MCL/596114"], ["khaki pearl", "", "mso", "MCL/59698"], ["kielder green", "", "mso", "MCL/59670"], ["kilo grey", "", "mso", "MCL/89645"], ["kingfisher blue", "", "mso", "MCL/69656"], ["kyanos blue", "", "mso", "MCL/645121"], ["laguna blue colourstream", "", "mso", ""], ["lantana purple", "#1f0447", "mso", "MC0007E"], ["lapis metallic", "", "mso", "MCL/696180"], ["laurel green", "", "mso", "MCL/59654"], ["lava grey", "#2a2d2a", "", "PC0140"], ["le mans blue", "", "mso", "MCL/696201"], ["liege green", "", "mso", "MCL/55686"], ["lime green", "#bdd12f", "mso", "MCL/54562"], ["liquid alloy", "", "mso", "MCL/09624"], ["liquid argentum", "", "mso", "MCL/09635"], ["liquid blue", "", "mso", "MCL/696187"], ["liquid celeste", "", "mso", "MCL/09638"], ["liquid silver", "", "mso", "MCL/0917"], ["ludus blue", "#089fba", "mso", "PC0004"], ["luminaire", "#3d9878", "mso", "MCL/54547"], ["lunar white", "", "mso", "MCL/19621"], ["magenta sorbet", "", "mso", "MCL/49671"], ["magnesium silver", "", "mso", "MCL/09610"], ["mantis green", "#28bb0f", "", "MCL/5469"], ["mariana blue", "", "mso", "MCL/696177"], ["maritime blue", "", "mso", "MCL/696117"], ["mars red", "", "mso", "MCL/49655"], ["mauve thirty", "", "mso", "MCL/49685"], ["mauveine", "", "mso", "MCL/49632"], ["mauvine blue", "", "mso", "MCL/49636"], ["mclaren orange", "#fa7600", "", "PC0128"], ["mclaren white", "", "mso", "MCL/19618"], ["memphis red", "", "mso", "MCL/44574"], ["metallic frost white", "", "mso", "MCL/19633"], ["metallicized blue", "", "mso", "MCL/696164"], ["meteorite grey", "", "mso", "MCL/89690"], ["mexico blue", "", "mso", "MCL/69110"], ["mexico green", "", "mso", "MCL/596109"], ["miami blue", "", "mso", "MCL/696254"], ["midas fire grey", "", "mso", "MCL/89677"], ["midnight purple", "", "mso", "MCL/496138"], ["military green", "", "mso", "MCL/596113"], ["mira orange", "", "mso", "MCL/34635"], ["monaco blue", "", "mso", "MCL/696181"], ["morpheus black", "", "mso", "MCL/99685"], ["mulberry metallic", "", "mso", "MCL/49678"], ["muriwai white", "", "mso", "MCL/19537"], ["myan orange", "#fba25b", "mso", "MCL/39617"], ["mystic blue", "", "mso", "MCL/69623"], ["namaka blue", "#202c3f", "", "MCL/646146"], ["napier green", "#c8f92e", "mso", "MCL/24517"], ["nardo grey", "", "mso", "MCL/89678"], ["nardo orange", "#f3785b", "mso", "MCL/34652"], ["nerello red", "", "mso", "MCL/94564"], ["nostromo black", "", "mso", "MCL/99684"], ["oak green", "", "mso", "MCL/59671"], ["obsidian black", "", "mso", "MCL/99670"], ["olive green", "", "mso", "MCL/59682"], ["olive spark", "", "mso", "MCL/55688"], ["onyx black", "#1f1b1c", "", "PC0118"], ["orion purple", "", "mso", "MCL/49682"], ["orion silver", "", "mso", "MCL/09633"], ["ornate rose", "", "mso", "MCL/496107"], ["pacific", "", "mso", "MCL/62531"], ["pacific colourstream", "", "mso", "MCL/62676"], ["pacific pearl white", "", "mso", ""], ["papaya spark", "#ea9925", "mso", "PC0146"], ["paris blue", "#053562", "mso", "PC0158"], ["parsifae purple", "", "mso", "MCL/496137"], ["pearl mirage white", "", "mso", "MCL/19632"], ["pearl white", "", "mso", "MCL/1312"], ["petrol green", "", "mso", "MCL/5416"], ["pink guava pearl", "", "mso", "MCL/496132"], ["pink magic", "", "mso", "MCL/696236"], ["plateaux", "#282d29", "", "PC0159"], ["plateaux grey", "#2c3132", "", ""], ["polaris blue", "", "mso", "MCL/89658"], ["professor blue 2", "", "mso", "MCL/69671"], ["psycho purple", "", "mso", "MCL/49684"], ["pure black", "", "mso", "MCL/9914"], ["pure white", "", "mso", "MCL/14539"], ["quartz", "", "mso", "MCL/44575"], ["racing green", "", "mso", "MCL/5211"], ["root beer a", "", "mso", "MCL/79616"], ["rosso", "", "mso", "MCL/494108"], ["rubine red", "", "mso", "MCL/496115"], ["sandstone black", "", "mso", "MCL/99696"], ["sapphire black", "", "mso", "MCL/9212"], ["sarigan quartz", "", "mso", "MCL/09612"], ["saros", "#3c4648", "", "EC0024E"], ["sarthe grey", "#3a4143", "mso", ""], ["seca blue", "", "mso", "MCL/69633"], ["serpentine", "#071718", "", "PC0153"], ["shadow black", "", "mso", "MCL/99681"], ["shadow black 4", "", "mso", "MCL/99692"], ["shark teal", "", "mso", "MCL/696134"], ["sherwood black", "", "mso", "MCL/99669"], ["shibuya spirit", "#3f132b", "", "PC0144"], ["sicilian yellow", "#eaec7b", "mso", "MCL/24520"], ["sienna black", "", "mso", "MCL/99679"], ["signal pearl b", "", "mso", "MCL/59665"], ["silica white", "#dddddd", "", "PC0155"], ["silver", "#91918d", "mso", "MCL/0111"], ["sky blue", "", "mso", "MCL/696174"], ["smoked white", "#b3b4a8", "", "MCL/14541"], ["solar yellow", "#fbbd17", "mso", "MCL/2968"], ["solis", "", "mso", "MCL/04520"], ["solstice black", "", "mso", "MCL/99641"], ["sorrento green", "", "mso", "MCL/696207"], ["speedtail silver", "", "mso", ""], ["stealth grey", "", "mso", "MCL/99616"], ["steel blue", "", "mso", "MCL/696142"], ["stellar blue", "", "mso", "MCL/69683"], ["steppe green", "", "mso", "MCL/59690"], ["storm grey", "#3e3d42", "", ""], ["strawberry milkshake a", "", "mso", "MCL/496127"], ["sunburst orange", "", "mso", "MCL/39649"], ["supernova silver", "#bfbfbf", "", "EC0002E"], ["surrey green", "", "mso", "MCL/59697"], ["synergised green", "", "mso", "MCL/596118"], ["tanzanite blue", "#141775", "", "PC0135"], ["tarmac black", "", "mso", "MCL/99636"], ["tarocco orange", "", "mso", "MCL/3464"], ["tempest blue", "#1f3e48", "", "PC0143"], ["titanium chrome", "", "mso", "MCL/89151"], ["titanium silver", "", "mso", "MCL/8211"], ["tokyo cyan", "#08a698", "mso", "PC0115"], ["tokyo pearl", "#27aa9e", "mso", "MCL/696238"], ["tour de france blue", "", "mso", "MCL/69692"], ["trinity black", "", "mso", "MCL/99690"], ["tuscan blue", "", "mso", "MCL/696211"], ["tuscan silver", "", "mso", "MCL/696210"], ["ueno grey", "", "mso", "MCL/89666"], ["ultramarine black", "", "mso", "MCL/99676"], ["urban green", "", "mso", "MCL/59645"], ["valentina violet", "", "mso", "MCL/496102"], ["vega blue", "#02377f", "", ""], ["ventura orange", "#fb8700", "", "MCL/39621"], ["verde hydra", "", "mso", "MCL/59666"], ["vermillion pearl", "", "mso", "MCL/496118"], ["vermillion red", "#a70202", "", ""], ["victory grey", "", "mso", "MCL/85472"], ["viper blue", "", "mso", "MCL/696139"], ["viridian", "#374138", "", "MCL/54578"], ["viridian snow", "", "mso", "MCL/596107"], ["vivid lime", "", "mso", "MCL/59673"], ["volcano blue", "#042e5a", "mso", "PC0008"], ["volcano orange", "", "mso", "MCL/3322"], ["volcano red", "", "mso", "MCL/4322"], ["volcano yellow", "#bc9301", "", "EC0007E"], ["volt", "#b5a724", "", "PC0148"], ["voodoo blue", "", "mso", "MCL/695106"], ["vulcan green 2", "", "mso", "MCL/596112"], ["white", "#cfced2", "mso", "MCL/1111"], ["white gold", "", "mso", "MCL/1968"], ["white gold shade 4", "", "mso", "MCL/19627"], ["white gold shade 5", "", "mso", "MCL/19628"], ["white spark", "", "mso", "MCL/19650"], ["xenon pearl white", "", "mso", "MCL/19643"], ["xp green", "", "mso", "MCL/59635"], ["xp special", "", "mso", "MCL/596101"], ["zenith black", "", "mso", "MCL/99653"]],
  "mercedes": [["aegean blue metallic", "", "", "946"], ["agate green", "", "", "815"], ["alabandine grey metallic", "", "", "779"], ["alabaster white", "", "", "960"], ["alexandrite green", "#015861", "designo", ""], ["alien green", "", "", "166"], ["allanite green metallic", "#26332e", "manufaktur", "008"], ["almandine black metallic", "", "", "182"], ["almandine red metallic", "", "", "512"], ["alpine grey", "#bfbfc0", "manufaktur", "956"], ["alpine rain metallic", "", "", "349"], ["alubeam grey metallic", "", "", "047"], ["amazon green metallic", "", "", "272"], ["amethyst violet metallic", "", "", "994"], ["amg green hell magno", "#42a039", "", "376"], ["amg performance green metallic", "#42a039", "", "376"], ["andorite grey metallic", "", "", "370"], ["anthracite blue metallic", "#2d3239", "manufaktur", "998"], ["anthracite grey metallic", "", "", "172"], ["apricot orange", "", "", "482"], ["aqua blue", "", "", "917"], ["aqua green", "", "", "830"], ["aqua mint", "#bacac7", "", "341"], ["aquamarine metallic", "", "", "341"], ["arabian grey", "#bbbcb7", "manufaktur", "124"], ["aragonite silver metallic", "#9d9a90", "", "296"], ["arctic white", "", "", "147"], ["ascot blue", "", "", "751"], ["ascot grey", "", "", "751"], ["aspen green metallic", "", "", "891"], ["astro silver metallic", "", "", "735"], ["atlantis blue", "", "", "373"], ["atoll blue", "", "", "375"], ["azur light blue", "#9babba", "", "385"], ["azure blue pearl metallic", "", "", "366"], ["bahama blue pearl", "", "", "352"], ["barolo red metallic", "#58282a", "manufaktur", "544"], ["beige", "", "", "412"], ["beige grey", "", "", "181"], ["beige grey metallic", "#938c84", "manufaktur", "728"], ["biscayne blue", "", "", "312"], ["bison brown metallic", "", "", "432"], ["black", "#232323", "", "040"], ["black blue", "", "", "524"], ["black diamond metallic", "", "", "025"], ["black opal pearl", "", "", "189"], ["black pearl metallic", "", "", "199"], ["black sparkling", "#262626", "manufaktur", "944"], ["blue", "", "", "903"], ["blue green", "", "", "268"], ["blue grey", "", "", "162"], ["blue light", "", "", "339"], ["blue metallic", "", "", "396"], ["bordeaux red metallic", "#6c1a20", "", "567"], ["bornit pearl metallic", "", "", "481"], ["bourbon metallic", "", "", "486"], ["brilliant blue magno (matte)", "#122651", "manufaktur", "644"], ["brilliant blue metallic", "#10325d", "", "896"], ["brilliant emerald pearl", "", "", "269"], ["brilliant red metallic", "", "", "525"], ["brilliant silver metallic", "", "", "744"], ["byzantine gold metallic", "", "", "422"], ["cabernet red metallic", "", "", "587"], ["cactus green", "", "", "880"], ["calcite white", "", "", "650"], ["calcite yellow", "", "", "243"], ["caledonia green", "", "", "867"], ["calypso green metallic", "", "", "279"], ["canyon beige metallic", "", "", "895"], ["canyon brown metallic", "", "", "485"], ["capri blue metallic", "", "", "359"], ["carbon black metallic", "", "", "154"], ["cardinal red magno (matte)", "#b4212d", "manufaktur", "823"], ["cardinal red metallic", "#a61d28", "manufaktur", "996"], ["carnelian red", "", "", "514"], ["carneol red metallic", "#58282a", "manufaktur", "544"], ["cashmere pearl", "", "", "036"], ["cashmere white magno", "#d6d6d4", "designo", "049"], ["caspian blue metallic", "", "", "950"], ["cavansite blue metallic", "#414e66", "", "890"], ["cayenne orange", "", "", "406"], ["cement grey", "", "", "186"], ["chablis metallic", "", "", "043"], ["champagne metallic", "", "", "473"], ["cherry red", "", "", "554"], ["china blue", "#9ebdcb", "manufaktur", "934"], ["chromaflair i pearl", "", "", "031"], ["chromite black metallic", "", "", "112"], ["cinnabar red pearl", "", "", "151"], ["circon green pearl", "", "", "257"], ["cirrus silver magno (matte)", "#bbc2c8", "manufaktur", "734"], ["cirrus silver metallic", "#b2b9c0", "", "922"], ["citrine brown metallic", "#54483d", "", "796"], ["citron green metallic", "", "", "800"], ["citrus green metallic", "", "", "874"], ["classic green", "#3f634d", "manufaktur", "825"], ["classic white", "", "", "737"], ["cocoa brown", "", "", "990"], ["colorado beige", "#d8c4ae", "manufaktur", "470"], ["columbite black pearl", "", "", "170"], ["comet grey metallic", "", "", "748"], ["copper", "", "", "463"], ["copper orange magno (matte)", "#e05221", "manufaktur", "658"], ["copper pearl", "", "", "020"], ["cornetitie blue metallic", "", "", "228"], ["cosmos black metallic", "#292f33", "", "191"], ["covelline blue metallic", "", "", "585"], ["cream", "", "", "439"], ["crystal green metallic", "", "", "256"], ["crystal silver metallic", "", "", "745"], ["crystal silver pearl metallic", "", "", "058"], ["cuprite brown metallic", "", "", "497"], ["cypress green metallic", "", "", "876"], ["côte d'azur dark blue metallic", "#212d42", "manufaktur", "947"], ["côte d'azur light blue metallic", "#9babba", "manufaktur", "385"], ["dakota brown magno (matte)", "#4c433c", "manufaktur", "271"], ["dakota brown metallic", "#55483d", "manufaktur", "796"], ["danburite gold metallic", "", "", "157"], ["dark blue", "", "", "904"], ["dark bordeaux red", "", "", "573"], ["dark bronze metallic", "", "", "461"], ["dark green", "", "", "221"], ["dark green metallic", "", "", "254"], ["dark maroon", "", "", "460"], ["dark olive green", "#496149", "manufaktur", "291"], ["dark olive green magno (matte)", "#918e86", "manufaktur", "164"], ["dark petrol", "#4d665f", "", "489"], ["dark red", "", "", "542"], ["dark violet", "", "", "513"], ["deep blue", "", "", "900"], ["deep green", "#3f634d", "manufaktur", "825"], ["deep sea blue metallic", "", "", "377"], ["delta green metallic", "", "", "478"], ["denim blue", "#3d454f", "", "667"], ["desert red metallic", "", "", "540"], ["desert sand", "#d7c8aa", "manufaktur", "464"], ["desert silver metallic", "#b7b0a8", "manufaktur", "693"], ["desert tan", "", "", "690"], ["design blue metallic", "", "", "012"], ["design red pearl", "", "", "019"], ["diamond black metallic", "", "", "768"], ["diamond blue metallic", "", "", "355"], ["diamond silver metallic", "", "", "762"], ["diamond white", "#dcdcda", "", "799"], ["digital white", "#e5e5e5", "", "144"], ["dolomite brown metallic", "#53453c", "manufaktur", "526"], ["dolphin blue", "", "", "380"], ["dune beige metallic", "", "", "791"], ["dune silver metallic", "#9d9a90", "manufaktur", "296"], ["electric green pearl", "", "", "024"], ["electricbeam", "", "", "127"], ["ember red", "", "", "594"], ["emerald green metallic", "#142020", "", "989"], ["english red", "", "", "504"], ["espresso pearl", "", "", "022"], ["everest green metallic", "", "", "816"], ["fantasy yellow", "", "", "653"], ["fire engine red", "", "", "534"], ["firemist red metallic", "", "", "548"], ["flame red", "", "", "432"], ["flint grey metallic", "#5d6568", "manufaktur", "368"], ["forest green", "", "", "259"], ["g manufaktur dark olive green magno", "", "", "164"], ["galacticbeam metallic", "", "", "171"], ["galaxy black metallic", "#1e2120", "manufaktur", "971"], ["galaxy blue pearl", "#404aaf", "", "813"], ["galenite silver metallic", "", "", "967"], ["garnet red metallic", "#d62032", "manufaktur", "393"], ["glacier white", "", "", "143"], ["glazing maroon", "", "", "567"], ["gold beige", "#bfb6a2", "", "802"], ["gold beige magno", "#c8bfad", "", "677"], ["gold metallic", "", "", "030"], ["golden brown", "", "", "476"], ["granite grey metallic", "", "", "747"], ["graphite grey", "", "", "190"], ["graphite grey magno (matte)", "#484848", "manufaktur", "818"], ["graphite grey metallic", "#373a39", "", "831"], ["graphite metallic", "#555958", "manufaktur", "041"], ["graphite metallic", "#555958", "designo", "041"], ["green", "", "", "860"], ["green hell magno (matte)", "#419f39", "manufaktur", "376"], ["green hell magno pearl satin", "#42a039", "", "376"], ["green metallic", "", "designo", "252"], ["grey", "", "", "112"], ["grey beige", "", "", "726"], ["grey blue metallic", "", "", "906"], ["grey pearl metallic", "", "", "122"], ["grey white", "", "", "136"], ["hansa blue", "#467f9f", "manufaktur", "940"], ["harvest beige", "", "", "430"], ["havanna brown", "", "", "408"], ["havanna metallic", "", "", "042"], ["hibiscus red", "", "", "967"], ["high-tech silver metallic", "#b2b9c0", "", "922"], ["himalayas mid grey metallic", "#a6a6a6", "manufaktur", "756"], ["horizon blue", "", "", "304"], ["horizon blue metallic", "", "", "347"], ["hyper blue magno (matte)", "#05809a", "manufaktur", "964"], ["hyper blue metallic", "#03708a", "manufaktur", "888"], ["ice blue metallic", "", "", "348"], ["ikon gold metallic", "", "", "419"], ["imola grey", "", "", "756"], ["imperial red", "", "", "582"], ["inca red metallic", "", "", "581"], ["indigolite blue metallic", "", "", "230"], ["indium grey metallic", "#52504c", "", "963"], ["iolite blue metallic", "", "", "357"], ["ireland dark green metallic", "#2d4438", "manufaktur", "808"], ["ireland mid green magno (matte)", "#678f77", "manufaktur", "599"], ["ireland mid green metallic", "#5b7664", "manufaktur", "886"], ["iridium silver magno", "#a5aeb5", "", "982"], ["iridium silver metallic", "#c4c9cc", "", "775"], ["ivory", "", "", "608"], ["jade green metallic", "#2a423d", "manufaktur", "300"], ["jungle green metallic", "", "", "282"], ["jupiter red", "#da2929", "", "589"], ["kalahari gold magno (matte)", "#c8bfad", "manufaktur", "677"], ["kalahari gold metallic", "#c0b5a2", "manufaktur", "802"], ["kallait blue metallic", "", "", "997"], ["kiesel grey", "", "", "701"], ["kryptonite green metallic", "#4b7b34", "manufaktur", "175"], ["laguna green metallic", "", "", "810"], ["lapis blue metallic", "", "", "932"], ["lavender silver", "", "", "689"], ["lcp metallic", "", "designo", "021"], ["lemans red pearl", "", "", "434"], ["light beige", "", "", "453"], ["light beige metallic", "", "", "441"], ["light blue", "", "", "334"], ["light fawn", "", "", "441"], ["light green", "", "", "274"], ["light grey", "", "", "140"], ["light ivory", "#cfc7b6", "manufaktur", "623"], ["light moss green", "#89a39a", "manufaktur", "226"], ["light red", "", "", "519"], ["light yellow", "", "", "691"], ["liquid crystal green", "#bacac7", "", "341"], ["lotus blue metallic", "", "", "240"], ["lunar blue metallic", "#404e67", "manufaktur", "890"], ["luzonite grey metallic", "", "", "986"], ["magma red", "", "", "586"], ["magnetite black metallic", "#2b3033", "", "183"], ["magnetite blue metallic", "", "", "931"], ["magno alanite grey", "", "designo", "044"], ["majestic black metallic", "#293038", "manufaktur", "112"], ["malachite green metallic", "#39483c", "designo", ""], ["manganese brown metallic", "", "", "480"], ["mango green", "", "", "875"], ["mangrove green", "", "", "801"], ["manila beige", "", "", "681"], ["maple yellow", "", "", "606"], ["marine blue", "", "", "940"], ["maroon", "", "", "501"], ["mars red", "", "", "590"], ["mauritius blue metallic", "", "", "039"], ["medium blue", "", "", "350"], ["medium brown", "", "", "442"], ["medium green", "", "", "229"], ["medium grey", "", "", "178"], ["medium red", "", "", "516"], ["melanite black pearl metallic", "", "", "185"], ["mercedes blue", "", "", "335"], ["mercedes red", "", "", "526"], ["mesa red", "", "", "585"], ["meteor grey", "", "", "195"], ["midnight blue", "#2c4057", "manufaktur", "904"], ["milan brown metallic", "", "", "404"], ["mimosa yellow", "", "", "618"], ["mineral green metallic", "", "", "814"], ["mocca", "", "", "459"], ["mocha", "", "", "459"], ["mocha black metallic", "#292726", "manufaktur", "033"], ["mojave silver metallic", "#8d8b8a", "", "859"], ["monolith grey metallic", "", "", "893"], ["monza grey magno (matte)", "#4f4841", "manufaktur", "054"], ["moonlight silver metallic", "", "", "706"], ["moonlight white magno (matte)", "#dadbdd", "manufaktur", "659"], ["moonlight white metallic", "#dadcde", "manufaktur", "885"], ["moonstone grey metallic", "", "", "721"], ["moss green metallic", "", "", "834"], ["mountain crystal white metallic", "", "", "134"], ["mountain grey magno", "#969696", "manufaktur", "662"], ["mountain grey metallic", "#68696c", "", "787"], ["mystic blue metallic", "#131e41", "manufaktur", "032"], ["mystic brown pearl metallic", "#6c544e", "", "052"], ["mystic green metallic", "", "", "247"], ["mystic red pearl metallic", "", "", "037"], ["mystic white metallic", "", "", "048"], ["mystic white pearl", "", "", "038"], ["nautical blue", "#192032", "", "595"], ["nautical blue metallic", "#192032", "", "595"], ["navy blue", "", "", "610"], ["nickel green", "", "", "870"], ["night black", "#1f2428", "", "696"], ["night black magno", "#1a1d1c", "designo", "056"], ["night black magno (matte)", "#1a1d1c", "manufaktur", "056"], ["northern lights violet metallic", "#251e23", "manufaktur", "592"], ["obsidian black metallic", "#1b1b1b", "", "197"], ["olive", "", "", "298"], ["olive magno", "", "designo", "739"], ["olive magno (matte)", "#27301e", "manufaktur", "739"], ["olive metallic", "#333d29", "manufaktur", "255"], ["olive metallic", "#333d29", "designo", "255"], ["onyx black metallic", "#1f1b15", "", "346"], ["opal white", "#dadcde", "", "885"], ["orange flame metallic", "#cb641f", "manufaktur", "379"], ["orangeflame", "#cb641f", "", "379"], ["orion blue metallic", "", "", "345"], ["pacific blue", "", "", "342"], ["palladium silver metallic", "", "", "792"], ["paprika metallic", "", "", "487"], ["papyrus white", "", "", "717"], ["pastel beige", "", "", "684"], ["pastel blue", "", "", "922"], ["pastel grey", "", "", "740"], ["pastel white", "", "", "131"], ["patagonia red metallic", "#97242e", "manufaktur", "993"], ["pearl beige metallic", "", "", "794"], ["pearl green", "", "", "213"], ["pearl grey", "", "", "125"], ["pearl silver metallic", "", "", "764"], ["periclase green metallic", "#2a423d", "", "300"], ["petrol blue green metallic", "", "", "877"], ["pewter silver metallic", "#c3c1af", "", "723"], ["phantom grey", "", "", "733"], ["piedmont red", "", "", "636"], ["platinum black metallic", "#2b2b2b", "designo", "046"], ["platinum magno", "#898b8f", "designo", "051"], ["platinum magno (matte)", "#898b8f", "manufaktur", "051"], ["polar silver metallic", "", "", "761"], ["polar white", "#e1e3e4", "", "149"], ["prehnite green metallic", "", "", "430"], ["pueblo beige", "", "", "651"], ["purple metallic", "", "designo", "015"], ["quartz blue metallic", "#6c92a8", "manufaktur", "230"], ["red", "", "", "576"], ["red metallic", "#9f2a2f", "manufaktur", "019"], ["reddish brown", "", "", "506"], ["rocky mountain dark brown metallic", "#3f322b", "manufaktur", "491"], ["rosé gold metallic", "#ac8f83", "manufaktur", "817"], ["royal indigo metallic", "", "", "339"], ["rubellite red metallic", "#301b1b", "", "660"], ["ruby black metallic", "#211714", "manufaktur", "897"], ["ruby pearl metallic", "", "", "572"], ["russet brown", "", "", "427"], ["rutil brown metallic", "", "", "492"], ["sahara yellow", "", "", "673"], ["sand beige", "", "", "444"], ["sandy beige metallic", "", "", "467"], ["sanidine beige metallic", "#8f877c", "manufaktur", "798"], ["saphirschwartz", "", "", "009"], ["sapphire blue metallic", "", "", "372"], ["saturn red pearl metallic", "", "", "597"], ["sea blue metallic", "#113d4a", "manufaktur", "026"], ["seafoam green metallic", "", "", "261"], ["seagull grey metallic", "#938c84", "manufaktur", "728"], ["selenite grey", "#7e8285", "designo", "297"], ["selenite grey magno (matte)", "#727878", "manufaktur", "297"], ["selenite grey metallic", "#686e6e", "", "992"], ["sepang brown metallic", "", "", "491"], ["sierra brown pearl metallic", "", "", "475"], ["signal red", "", "", "568"], ["silicon grey", "#79807f", "manufaktur", "190"], ["silver blue metallic", "", "", "930"], ["silver green metallic", "", "", "861"], ["silver grey", "", "", "180"], ["silver metallic", "#aaa89e", "manufaktur", "029"], ["sintered bronze magno (matte)", "#8e897d", "manufaktur", "795"], ["sky blue metallic", "#2c8dc8", "", "809"], ["slate blue pearl", "", "", "023"], ["smoke silver metallic", "#b1adae", "", "702"], ["snow white", "", "", "153"], ["sodalite blue", "#384963", "", "842"], ["sodalite blue pearl", "#384963", "", "842"], ["solar yellow", "#e5ce54", "", "914"], ["solarbeam yellow", "#e3aa42", "", "278"], ["sonora brown", "", "", "529"], ["sonoran brown metallic", "#80746b", "", "771"], ["south sea blue magno", "#046595", "", "591"], ["south sea blue metallic", "#035c8a", "manufaktur", "162"], ["sparkling 9040", "", "", "944"], ["spectral blue metallic", "#08467b", "", "970"], ["spruce green metallic", "", "", "249"], ["stannite grey metallic", "", "", "786"], ["starling blue magno (matte)", "#094a87", "manufaktur", "593"], ["starling blue metallic", "#08467b", "", "970"], ["steel blue", "#385d82", "manufaktur", "389"], ["steel grey metallic", "", "", "755"], ["steppen brown metallic", "", "", "490"], ["stone grey", "", "", "160"], ["stone grey light", "", "", "169"], ["stone pine green metallic", "", "", "862"], ["storm red metallic", "", "", "541"], ["strawberry red", "", "", "543"], ["sun yellow", "#e5ce53", "", "914"], ["sunbeam yellow", "#ebc921", "manufaktur", "685"], ["sunburst yellow", "#edce91", "manufaktur", "685"], ["sunsetbeam pearl", "", "", "173"], ["surf blue", "#02547f", "manufaktur", "900"], ["teal blue metallic", "", "", "888"], ["tealite blue metallic", "", "", "353"], ["tectite grey metallic", "", "", "753"], ["teide light grey metallic", "#807d75", "manufaktur", "773"], ["thistle green metallic", "", "", "881"], ["thulite red metallic", "", "", "541"], ["titanium grey metallic", "", "", "494"], ["tobacco brown", "", "", "423"], ["tomato red", "", "", "150"], ["topaz brown", "", "", "424"], ["traffic red", "", "", "620"], ["tundra green", "", "", "278"], ["tunis beige metallic", "", "", "462"], ["twilight blue metallic", "#384963", "", "842"], ["ultra silver metallic", "", "", "777"], ["universe blue metallic", "", "", "894"], ["vanda blue", "", "", "957"], ["vari-color iii pearl", "", "designo", "034"], ["varicolor i metallic", "", "designo", "017"], ["velvet brown pearl", "", "", "771"], ["velvet red", "", "", "583"], ["verde brook metallic", "", "", "474"], ["verde silver magno (matte)", "#738c8a", "manufaktur", "378"], ["verde silver metallic", "#627879", "", "188"], ["volcano red", "", "", "483"], ["walnut brown", "", "", "479"], ["warm grey", "#8c8686", "", "715"], ["wedgewood blue metallic", "", "", "941"], ["white", "", "", "050"], ["white bright", "#dadcde", "", "885"], ["white grey", "", "", "158"], ["yellow", "", "", "624"], ["yellow olive", "", "", "671"], ["zircon blue", "", "", "555"], ["zircon red pearl", "", "", "057"]],
  "range": [["amethyst grey purple", "#3a384a", "svo", "1FN"], ["arroios grey", "#88908e", "", "1FU"], ["batumi gold", "#7a7267", "", "1DM"], ["belgravia green", "#282c2b", "", "1DV"], ["blue nebula matte", "#525a67", "svo", ""], ["borasco grey", "#767471", "", "1CN"], ["british racing green", "#003019", "svo", "1DQ"], ["british racing green satin", "#002d18", "svo", "1EV"], ["carpathian grey", "#1a1a1a", "", "1AU"], ["charente grey", "#3c3638", "", "1DN"], ["constellation blue", "#1a2c3a", "svo", "1FB"], ["corinthian bronze", "#ac8c76", "", ""], ["eiger grey", "#5c5c5d", "", "1DF"], ["eiger grey satin", "#5c5c5c", "svo", ""], ["ethereal frost silver", "#d5d9d8", "svo", "1EY"], ["ethereal frost silver satin", "#d5d9d8", "svo", "1FD"], ["firenze red", "#c01028", "", "1AF"], ["flux silver", "#77726f", "svo", "1EW"], ["flux silver satin", "#77726f", "svo", "1EX"], ["fuji white", "#e3e6e5", "", "1AA"], ["giola green", "#353a3d", "", "1EF"], ["hakuba silver", "#757575", "", "1DU"], ["icy white", "#cecece", "svo", "1FG"], ["icy white satin", "#cecece", "svo", "1FH"], ["ionian silver", "#afb7c1", "svo", "1FJ"], ["ionian silver satin", "#aeb7c1", "svo", "1FM"], ["ligurian black", "#2a3239", "svo", "1ET"], ["ligurian black satin", "", "svo", "1EU"], ["marl grey", "#b0a89d", "", ""], ["narvik black", "#0f0f11", "", ""], ["obsidian black", "#161b26", "svo", "1MK"], ["obsidian black satin", "#161b26", "svo", "1GH"], ["ostuni pearl white", "#c8c8ca", "", "1EJ"], ["petrolix blue", "#185a7c", "svo", "1FP"], ["sanguinello orange", "", "svo", "1FT"], ["santorini black", "#120d0d", "", "1AG"], ["senja green", "", "", ""], ["seoul pearl silver", "#a49f9c", "", ""], ["sunrise copper", "#552621", "svo", "1GA"], ["sunrise copper satin", "#552621", "svo", "1GB"], ["sunset gold", "#5c584f", "svo", "1FL"], ["sunset gold satin", "#5c584f", "svo", "1FL"], ["titan silver", "", "svo", ""], ["tourmaline brown", "#423e38", "svo", "1FR"], ["tourmaline brown satin", "#423e38", "svo", "1FS"], ["tribeca blue", "#425d6e", "", ""], ["twilight mauve", "#8d7487", "svo", "1MS"], ["varesine blue", "#25292c", "", "1EH"], ["velocity blue", "#00568f", "svo", "1EZ"], ["velocity blue satin", "#00568f", "svo", "1FC"], ["zadar grey", "#7e8c8d", "", "1DT"]],
  "rolls-royce": [["adriatic blue", "#387173", "bespoke", "KRP"], ["anthracite", "#8d8986", "", "W70"], ["arctic white", "#dedede", "bespoke", "R29"], ["arizona sun", "#d9a737", "bespoke", "L44"], ["autumn mystery black", "#262223", "bespoke", "KM2"], ["belladonna purple", "#5e535b", "bespoke", "R95"], ["berwick bronze", "#252423", "bespoke", "L23"], ["black", "#222222", "bespoke", "R01"], ["black diamond", "#444444", "", "R32"], ["black ember", "#403a3b", "bespoke", "W83"], ["black green", "#333534", "bespoke", "R92"], ["black kirsch", "", "bespoke", ""], ["blue velvet", "#2b2d37", "bespoke", "R80"], ["bohemian red", "#534245", "", "R98"], ["boracai blue", "", "bespoke", ""], ["bronze", "#a67353", "bespoke", "S33"], ["brooklands green", "#4d8770", "bespoke", "K2D"], ["burnout grey", "#979b9d", "bespoke", "R9M"], ["chartreuse", "#9f9555", "bespoke", "R9G"], ["crystal over arctic white", "#d7d7d7", "bespoke", "KAM"], ["crystal over black", "#393939", "bespoke", "KAV"], ["crystal over black diamond", "", "bespoke", "KPL"], ["crystal over fame green", "#4fcaa2", "bespoke", "KF2"], ["crystal over gunmetal", "", "bespoke", "KBK"], ["crystal over magma red", "#bb2423", "bespoke", "KEZ"], ["crystal over midnight sapphire", "#4f6680", "bespoke", "KL2"], ["crystal over orange metallic", "#e98333", "bespoke", "KF6"], ["crystal over salamanca blue", "#2c388c", "bespoke", "KF3"], ["crystal over selby grey", "#a9aaa6", "bespoke", "KAR"], ["crystal over twilight purple", "#835a7e", "bespoke", "KF1"], ["crystal over vapour violet", "", "bespoke", "T8Z"], ["dark emerald", "#384742", "", "R94"], ["dark indigo", "", "bespoke", ""], ["darkest tungsten", "#404044", "", "R31"], ["duck egg blue", "", "bespoke", ""], ["emperador truffle", "#978c84", "bespoke", "R9K"], ["english white", "#e1e1df", "", "R33"], ["ethereal blue", "#b6bcb6", "bespoke", "R9P"], ["galileo blue", "#32a6d4", "bespoke", "R9N"], ["graphite", "", "bespoke", ""], ["gunmetal", "#565555", "bespoke", "W24"], ["iguazu blue", "#6a7989", "", "R93"], ["imperial jade", "#467367", "bespoke", "R99"], ["infinity black", "", "bespoke", ""], ["iridium", "#c7c5bf", "bespoke", "L36"], ["jubilee silver", "#a4a6a7", "", "R37"], ["lyrical copper", "#4f3e3c", "bespoke", "K6W"], ["madeira red", "#4f3c3e", "bespoke", "R20"], ["magma red", "#b7312d", "bespoke", "R91"], ["melanite", "#393939", "bespoke", "P26"], ["midnight blue", "#27323f", "bespoke", "R35"], ["midnight sapphire", "#374152", "", "R71"], ["monteverde", "#95a3a2", "bespoke", "R9D"], ["moonstone pearl", "#cdcdcb", "bespoke", "T15"], ["morganite", "#a5818c", "bespoke", "R9F"], ["mustique blue", "#608b99", "", "R9L"], ["obsidian", "#6e6b67", "bespoke", "KHE"], ["olivin", "#5b5142", "bespoke", "R9E"], ["platinum", "#b6b8b3", "bespoke", "KPS"], ["purple silk", "#876588", "bespoke", "R76"], ["rose quartz", "#b7b1b1", "bespoke", "L92"], ["salamanca blue", "#344694", "", "R84"], ["sapphire black", "#3a3d48", "bespoke", "L48"], ["sapphire gunmetal", "#454545", "bespoke", "KNB"], ["scala red", "", "", ""], ["semaphore yellow", "", "bespoke", ""], ["silver", "#c7c9c8", "bespoke", "R86"], ["silver haze", "#b3b1b0", "bespoke", "W78"], ["silversand", "#bebebe", "bespoke", "KN0"], ["sterling grey", "#a9a9a9", "bespoke", "P23"], ["stone grey", "#a1a1a1", "bespoke", "R87"], ["tempest grey", "#928e8f", "", "R9B"], ["titanium", "#bbbaae", "bespoke", "L42"], ["tungsten", "#6d747d", "bespoke", "L33"], ["twilight purple", "#803e82", "bespoke", "K9C"], ["valdivian lime", "", "bespoke", ""], ["vapour violet", "#694093", "bespoke", "R9H"], ["velvet orchid", "", "bespoke", ""], ["wildberry", "#884352", "bespoke", "L50"], ["wittering blue", "#919aa7", "bespoke", "R9C"]],
});
const PTS_CODES = {"89 atoll blue metallic": "Z5Z", "89 avalon green metallic": "X6P", "89 cobalt blue metallic": "Z5Q", "89 cosmos blue metallic": "X5E", "89 jazz brown metallic": "Y8W", "89 monsoon grey metallic": "X7R", "89 moonshine blue metallic": "X5R", "89 mugello blue metallic": "Z5E", "89 northern lights blue metallic": "Z7R", "89 soho brown metallic": "Y8R", "89 tornado grey metallic": "X7P", "89 triton blue metallic": "V5X", "89 venetian violet metallic": "Z4Z", "914 olympic blue": "Z16", "944 cobalt blue metallic": "3C8", "964 polar silver metallic": "92M", "absolute red": "Y3F", "acid green": "2M8", "aetna blue": "Y31", "agate grey metallic": "M7S", "albert blue": "325", "alex grey": "Z58", "amazonas green metallic": "6TN", "amethyst metallic": "M4Z", "andorra red metallic": "Z8N", "anthracite brown metallic": "M8S", "aqua blue metallic": "M5R", "arctic grey": "M7K", "arena red metallic": "84S", "argus brown metallic": "Y8S", "arlo green metallic": "6OA", "arrow blue": "305", "arrow grey metallic": "Z7W", "ascari blue metallic": "X5F", "ashley green": "6IL", "atacama yellow": "Y30", "aubergine": "4AI", "audrain green metallic": "6RY", "auratium green": "6AU", "aventurine green metallic": "M6T", "avocado green metallic": "Z6R", "azure blue 356": "5ZA", "bahama yellow": "Z14", "bali blue": "5IE", "barnato green": "K6A", "basalt black metallic": "C9Z", "beige grey": "7VR", "beluga brown metallic": "Y8U", "black olive": "2A7", "brewster green": "22B", "brilliant turquoise metallic": "V5Z", "british racing green": "GB0", "british racing green metallic": "895", "burgundy red metallic": "Z3K", "cadmium orange": "24O", "camouflage green metallic": "X6T", "carbon black metallic": "416", "carbon grey metallic": "M9Z", "carbon steel grey metallic": "A9W", "carrara white metallic": "Z98", "cashmere grey metallic": "Z1T", "centenaire silver": "7SD", "chalk": "M9A", "cherry black metallic": "Z9X", "chestnut brown metallic": "H8Z", "china grey": "W43", "chromite black metallic": "Y9T", "club blau": "W60", "coffee black": "9MU", "cream white": "51A", "cuvée silver metallic": "X1Y", "dani blue": "5RU", "dark blue metallic": "M5X", "dark burgundy metallic": "C3U", "dark meteor grey metallic": "Z7H", "dark night blue metallic": "Z5D", "dark olive metallic": "M6X", "dark sapphire metallic": "Y96", "dark sea blue": "A5G", "deep green metallic": "Z6E", "diamond beige metallic": "Z1U", "diamond black metallic": "Y74", "dolomite grey metallic": "Z65", "dolomite silver metallic": "M7P", "dolphin grey": "W07", "eberle green": "6JE", "elfenbein": "Z55", "emerald green metallic": "2G6", "espresso brown metallic": "Z8X", "essmann green": "24C", "felsengrün metallic": "699", "fish silver grey metallic": "7FF", "fjord green": "R705", "fountain blue metallic": "5FK", "frozen berry metallic": "M4T", "frozen blue metallic": "K5J", "garnet red metallic": "Z3F", "gentian blue metallic": "M5D", "geyser grey metallic": "9G5", "gold bronze metallic": "Z52", "golf blue": "W91", "gomera metallic": "Z6P", "goodman grey": "7II", "goodwood green metallic": "Z6X", "graphite blue metallic": "M5G", "graphite grey": "7B2", "green": "2D8", "green yellow": "137", "grey black": "7GS", "grey blue metallic": "X5N", "grigio campovolo": "Y99", "grigio granito metallic": "W49", "grigio scuro": "7IJ", "grigio telesto metallic": "Z69", "gt silver metallic": "M7Z", "gts red": "M3E", "guards red": "84A", "gulf blue": "328", "gulf orange": "2G0", "havana black metallic": "Y8X", "ice grey metallic": "M7N", "ice silver metallic": "X7W", "ipanema blue metallic": "3S2", "ipanema brown metallic": "Y8Y", "iris blue metallic": "39V", "irish green": "Y79", "java brown metallic": "Y8Z", "java green metallic": "Y6W", "jebsen blue": "5PO", "jet black metallic": "C9X", "jet green metallic": "Z6H", "lago green metallic": "M6W", "lava grey metallic": "Z7L", "lava orange": "M2A", "light green": "253", "light oak green metallic": "Q82", "light oxford grey": "Y62", "lighter green": "227", "linden green": "226", "lizard green": "M6B", "loretta purple": "4LY", "lugano blue": "Q5G", "macadamia metallic": "M8W", "madeira gold metallic": "M1F", "mahogany metallic": "M8Y", "malachite green metallic": "2B5", "mamba black metallic": "Y9X", "manaus blue": "W50", "maritime blue": "38B", "meissen blue": "Z54", "merlin purple metallic": "Z3W", "meteor grey metallic": "M7W", "mexico blue": "336", "miami blue": "M5C", "mint green": "22R", "mode grau": "61H", "monteverde metallic": "X6G", "moonlight blue metallic": "C5M", "moonstone": "4OS", "morning dew green metallic": "Q85", "mystic green metallic": "M6G", "nantucket red": "3NT", "nardo grey": "Y7C", "nashy blue": "5NY", "nato olive": "L6H", "neptune blue": "R5E", "night blue metallic": "39C", "nimbus grey metallic": "Z7X", "nogaro blue metallic": "Z5M", "nordic gold metallic": "M2Z", "north dakota grey metallic": "Y1P", "oak green metallic": "22L", "ocean blue metallic": "3AZ", "olive green": "274", "oslo blue": "Z77", "palace blue metallic": "Q83", "pale blue metallic": "R5H", "palladium metallic": "C1Y", "panther black metallic": "Z9Z", "parliament grey metallic": "W65", "pastel orange": "Z17", "peridot metallic": "2S1", "peru red": "042", "petrol blue metallic": "X5Z", "piedmont red metallic": "Z3H", "pine green metallic": "6IN", "porsche racing green metallic": "22G", "provence": "M4C", "pure green": "Y56", "pure white": "C9A", "purple sky metallic": "M4D", "purpurit metallic": "M4W", "python green": "M6C", "quartz grey metallic": "Y7G", "quercus verde": "6QG", "racing red": "Y81", "riviera blue": "39E", "rose red": "3RR", "ruby red metallic": "8A7", "rubystar": "82N", "saddle brown metallic": "Q84", "san marino blue metallic": "B51", "sand beige metallic": "Y1R", "santorin blue metallic": "Z5K", "sapphire blue metallic": "M5J", "scuba blue metallic": "X5Q", "sean peach": "22I", "sepang blue metallic": "Y5Q", "sepia brown": "415", "seville red metallic": "Z3C", "shade green metallic": "M6F", "shark blue": "D5C", "shiraz red metallic": "Y4S", "siam beige metallic": "Z1W", "signal green": "22S", "signal orange": "2SW", "signal yellow": "114", "slate grey 6601": "615", "slate grey 7015": "Y97", "smyrna green": "Z33", "soler yellow metallic": "1I9", "south sea blue metallic": "5SO", "speed yellow": "12H", "sport classic grey": "63A", "stone grey": "Z67", "stone grey metallic": "Y7U", "superior red metallic": "W10", "suzuka grey metallic": "Y7F", "tactic green metallic": "X6C", "tannen green metallic": "2B4", "teak brown metallic": "Z8W", "terra grey metallic": "X7H", "turquoise blue": "5TD", "ultraviolet": "M4A", "underberg green": "P6G", "utopia blue metallic": "X5L", "velvet purple metallic": "Q87", "verde british racing green": "611", "verde ermes metallic": "6VN", "verde zeltweg metallic": "6VZ", "vesuvius grey metallic": "X7J", "viola metallic": "3AE", "viola purple metallic": "W85", "viper green": "225", "viridian snow metallic": "6VO", "volcano grey metallic": "M7R", "voodoo blue": "5VL", "willow green": "Y83", "x blue": "Z91", "yachting blue metallic": "M5S"};
const PROG_WORDS = ['q by aston martin', 'sv bespoke', 'tailor made', 'ad personam', 'sonderwunsch', 'manufaktur', 'individual', 'fuoriserie', 'exclusive', 'mulliner', 'designo', 'bespoke', 'pts', 'cxx', 'mso', 'svo'];
const PROG_RE = new RegExp('^(' + PROG_WORDS.map(w => w.replace(/ /g, '\\s+')).join('|') + ')\\s+(?=\\S)', 'i');
const progOk = (w, car) => { if (!w || car === undefined || w === 'pts' || w === 'cxx') return !!w; const mk = carMake(car);
  if (/^(mercedes|mercedes-amg|amg|maybach|mercedes-maybach)$/.test(mk)) return w === 'manufaktur' || w === 'designo';
  if (mk === 'range' || mk === 'land') return w === 'svo' || w === 'sv bespoke';
  return PROG_MAKES[mk] === w; };
const PROG_MID = new RegExp('(^|\\s)(' + PROG_WORDS.map(w => w.replace(/ /g, '\\s+')).join('|') + ')\\s+(?=\\S)', 'gi');
const progSplit = (n, car) => { const s = String(n || ''), m = s.match(PROG_RE), w = m ? m[1].toLowerCase().replace(/\s+/g, ' ') : ''; if (w && progOk(w, car)) return [w, s.slice(m[0].length)];
  if (car !== undefined) for (const x of s.matchAll(PROG_MID)) { const v = x[2].toLowerCase().replace(/\s+/g, ' '); if (x.index && progOk(v, car)) return [v, (s.slice(0, x.index) + ' ' + s.slice(x.index + x[0].length)).replace(/\s+/g, ' ').trim()]; }
  return ['', s]; };
const progStrip = (n, car) => { let s = String(n || ''), p; while ((p = progSplit(s, car))[0]) s = p[1]; return s; };
const PROG_MAKES = dict({bmw: 'individual', audi: 'exclusive', ferrari: 'tailor made', lamborghini: 'ad personam', mclaren: 'mso', aston: 'q by aston martin', bentley: 'mulliner', 'rolls-royce': 'bespoke', rolls: 'bespoke', maserati: 'fuoriserie', range: 'svo', land: 'svo'});
function progCard(v){ const car = v.name || '';
  { const w = progSplit(v.paintName, car)[0]; if (w) { v.pts = true; v.ptsW = w; v.paintName = progStrip(v.paintName, car); } }
  { const w = progSplit(v.interiorName, car)[0]; if (w) { v.cxx = true; v.cxxW = w; v.interiorName = progStrip(v.interiorName, car); } }
  { const w = progSplit(v.accentName, car)[0]; if (w) { v.accCxx = true; v.accW = w; v.accentName = progStrip(v.accentName, car); } }
  return v; }
function progFor(name, slot){
  const mk = carMake(name), y = +((String(name || '').match(/\b(19|20)\d\d\b/) || [])[0] || 0);
  if (/^(mercedes|mercedes-amg|amg|maybach|mercedes-maybach)$/.test(mk)) return y >= 2022 ? 'manufaktur' : 'designo';
  return PROG_MAKES[mk] || (slot === 'paint' ? 'pts' : 'cxx');
}
const STATES = ['alabama', 'alaska', 'arizona', 'arkansas', 'california', 'colorado', 'connecticut', 'delaware', 'district of columbia', 'florida', 'georgia', 'hawaii',
  'idaho', 'illinois', 'indiana', 'iowa', 'kansas', 'kentucky', 'louisiana', 'maine', 'maryland', 'massachusetts', 'michigan', 'minnesota', 'mississippi', 'missouri',
  'montana', 'nebraska', 'nevada', 'new hampshire', 'new jersey', 'new mexico', 'new york', 'north carolina', 'north dakota', 'ohio', 'oklahoma', 'oregon',
  'pennsylvania', 'rhode island', 'south carolina', 'south dakota', 'tennessee', 'texas', 'utah', 'vermont', 'virginia', 'washington', 'west virginia', 'wisconsin', 'wyoming'];
const PROVINCES = [['alberta', 'certificate'], ['british columbia', 'certificate'], ['manitoba', 'certificate'], ['new brunswick', 'certificate'], ['newfoundland and labrador', 'permit'],
  ['northwest territories', 'certificate'], ['nova scotia', 'permit'], ['nunavut', 'certificate'], ['ontario', 'permit'], ['prince edward island', 'certificate'], ['quebec', 'certificate'],
  ['saskatchewan', 'certificate'], ['yukon', 'certificate']];
const PROV = dict(Object.fromEntries(PROVINCES)), isCA = st => !!PROV[String(st || '').toLowerCase()], titleWord = st => PROV[String(st || '').toLowerCase()] || 'title';
const unitPlace = (st, plate, dlr, places) => String(st || '') || (dlr && !plate ? String(((places || []).find(x => x && x[0]) || [])[0] || '') : '');
const STATE_AB = 'al ak az ar ca co ct de dc fl ga hi id il in ia ks ky la me md ma mi mn ms mo mt ne nv nh nj nm ny nc nd oh ok or pa ri sc sd tn tx ut vt va wa wv wi wy'.split(' ');
const PROV_AB = 'ab bc mb nb nl nt ns nu on pe qc sk yt'.split(' ');
const stateOpts = cur => STATES.map((s, i) => `<option value="${s}" data-ab="${STATE_AB[i]}" ${s === cur ? 'selected' : ''}>${s}</option>`).join('') + `<optgroup label="canada">${PROVINCES.map(([s], i) => `<option value="${s}" data-ab="${PROV_AB[i]}" ${s === cur ? 'selected' : ''}>${s}</option>`).join('')}</optgroup>`;
const PLATE_NO_STATE = 'STATE';
const PLATE_STYLES_ALL = [['standard', 'default'], ['basic', 'basic'], ['california', 'california', ['oklahoma', 'california']], ['sand', 'sand', 'oklahoma'], ['okstar', 'oklahoma', 'oklahoma'], ['okbird', 'scissortail', 'oklahoma'], ['okmonarch', 'monarch', 'oklahoma'], ['montana', 'centennial', 'montana'], ['florida', 'florida', 'florida'], ['caregistration', 'registration', 'california'], ['coregistration', 'registration', 'colorado'], ['coadopt', 'adopt', 'colorado'], ['coski', 'ski country', 'colorado'], ['ondealer', 'dealer', 'ontario'], ['cablack', 'legacy black', 'california'], ['cablue', 'legacy blue', 'california'], ['orpacific', 'pacific wonderland', 'oregon'], ['capress', 'press', 'california'], ['caolympic', '1984', 'california'], ['njanimal', 'animal friendly', 'new jersey'], ['riwave', 'wave', 'rhode island'], ['nv2001', '2001 - 2016', 'nevada'], ['mdshield', 'shield', 'maryland'], ['inblackout', 'blackout', 'indiana'], ['vascenic', 'scenic', 'virginia'], ['cawhale', 'whale', 'california'], ['cagolden', 'golden state', 'california'], ['camoto', 'motorcycle', 'california'], ['txblack', 'black', 'texas'], ['txblackout', 'blackout', 'texas'], ['nvtahoe', 'lake tahoe', 'nevada'],
  ['ohpride', 'pride', 'ohio'], ['albeach', 'beach', 'alabama'], ['pakeystone', 'keystone', 'pennsylvania'], ['scpalmetto', 'palmetto', 'south carolina'], ['scliberty', 'liberty', 'south carolina'], ['abrose', 'wild rose country', 'alberta'],
  ['blackout', 'blackout', ['alabama', 'colorado', 'iowa', 'kansas', 'minnesota', 'mississippi', 'nebraska', 'north dakota', 'wisconsin']], ['scblackout', 'blackout', 'south carolina'],
  ['coblue', 'blue', 'colorado'], ['cored', 'red', 'colorado'], ['cogreen', 'green', 'colorado'], ['deblack', 'black and white', 'delaware'],
  ['miblack', 'legacy black', 'michigan'], ['miblue', 'legacy blue', 'michigan'], ['miwater', 'water wonderland', 'michigan'], ['miwinter', 'water-winter wonderland', 'michigan'],
  ['nv1982', 'circa 1982', 'nevada'], ['nmturq', 'turquoise', 'new mexico'], ['okblue', 'blue', 'oklahoma'], ['okgray', 'gray', 'oklahoma'], ['okpink', 'pink', 'oklahoma'],
  ['okyellow', 'yellow', 'oklahoma'], ['utblack', 'black and white', 'utah'], ['wiretro', 'retro yellow', 'wisconsin'],
  ['neblue', 'blue', 'nebraska'], ['negreen', 'green', 'nebraska'], ['nescarlet', 'scarlet and cream', 'nebraska'], ['magreen', 'green', 'massachusetts'], ['nyempire', 'empire', 'new york'], ['nygold', 'empire gold', 'new york'],
  ['azcopper', 'copper', 'arizona'], ['cahorseless', 'horseless carriage', 'california'], ['cohorseless', 'horseless carriage', 'colorado'], ['flantique', 'antique', 'florida'], ['flhorseless', 'horseless carriage', 'florida'],
  ['ilantique', 'antique', 'illinois'], ['ilexpanded', 'expanded-use antique', 'illinois'], ['mtvintage', 'vintage', 'montana'], ['orgold', 'gold', 'oregon'], ['rielectric', 'electric / hybrid', 'rhode island'],
  ['utohv', 'off-highway vehicle', 'utah'], ['vablack', 'antique black', 'virginia'], ['vayellow', 'antique yellow', 'virginia'], ['wicollector', 'collector', 'wisconsin'], ['wihobbyist', 'hobbyist', 'wisconsin'], ['wypioneer', 'pioneer', 'wyoming']];
const PLATE_STYLES = PLATE_STYLES_ALL.map(x => x[0]);
const REG_CHIP = dict({california: ['standard', 'cablack', 'cablue', 'cagolden', 'cawhale', 'caolympic', 'capress'], washington: ['standard']});
const regChip = (st, style) => (REG_CHIP[st] || []).includes(style);
const REG_LOOKS = ['caregistration', 'coregistration', 'camoto'];
const styleFor = (x, st) => !x[2] || [].concat(x[2]).includes(st);
const CHIP_ORDER = dict({california: ['standard', 'basic', 'cablack', 'cablue', 'cagolden', 'cawhale', 'caolympic', 'capress', 'camoto'], oklahoma: ['standard', 'basic', 'okbird', 'okmonarch', 'sand', 'okblue', 'okgray', 'okpink', 'okyellow', 'california'], montana: ['standard', 'basic', 'montana', 'california']});
const ADMIN_ONLY = dict({oklahoma: ['california']});
const RETIRED = [];
const chipRank = (st, s) => { const o = CHIP_ORDER[st] || [], i = o.indexOf(s); return i < 0 ? o.length + PLATE_STYLES.indexOf(s) : i; };
const plateChips = (st, style) => PLATE_STYLES_ALL.filter(x => styleFor(x, st) && x[0] !== STATE_OWN[st] && x[0] !== 'caregistration' && (!RETIRED.includes(x[0]) || style === x[0]) && (isAdmin() || !(ADMIN_ONLY[st] || []).includes(x[0]))).sort((a, b) => chipRank(st, a[0]) - chipRank(st, b[0])).map(([s, t]) => `<button class="chip ${style === s ? 'on' : ''}" data-s="${s}">${t}</button>`).join('');
function plateSheet(v){
  const r = v.raw, has = !!r.plate;
  const st0 = STATES.includes(r.state) || isCA(r.state) ? r.state : '';
  let style = PLATE_STYLES.includes(r.plate_style) ? r.plate_style : 'standard';
  { const f = PLATE_STYLES_ALL.find(x => x[0] === style); if (f && !styleFor(f, st0)) style = 'standard'; }
  if (style === STATE_OWN[st0]) style = 'standard';
  let stk = !!r.reg_tag || REG_LOOKS.includes(style); if (style === 'caregistration') style = 'standard';
  plateSel = v.id; render();
  sheetOnClose = () => { plateSel = null; render(); };
  const tagOf = v.reg ? v.reg.slice(0, 7) : v.regTag || '', dlrCar = !!r.dealer;
  const stkNow = st => !dlrCar && (REG_LOOKS.includes(style) || (stk && regChip(st, style))), stkRow = st => tagOf && !dlrCar && regChip(st, style);
  const pvV = st => Object.assign({}, v, {regTag: stkNow(st) ? tagOf : ''});
  openSheet(`
    <div class="sheet-h">license plate · ${esc(v.name)}</div>
    <div class="pprev"><span class="plate big ${plateCls(style, st0)} ${(r.plate || '').replace(/\s/g, '').length >= 8 ? 'p8' : ''}" id="pv"><small class="${st0 ? '' : 'ph'}">${st0 ? plateTop(st0, plateCls(style, st0), pvV(st0)) : esc(PLATE_NO_STATE || '\u00a0')}</small><b>${plateNum((r.plate || '').toUpperCase(), plateCls(style, st0))}</b></span></div>
    <label class="pdate"><span>state</span><select id="pst"><option value="" ${st0 ? '' : 'selected'} disabled>pick one</option>${stateOpts(st0)}</select></label>
    <label class="pdate"><span>plate number</span><input id="pnum" class="pin" placeholder="abc123" value="${esc((r.plate || '').toLowerCase())}" maxlength="8" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="done"></label>
    <div class="pgh"><b>style</b></div>
    <div class="chips" id="psty">${plateChips(st0, style)}</div>
    <div id="pstk" ${stkRow(st0) ? '' : 'hidden'}><div class="pgh"><b>registration</b></div><div class="chips"><button type="button" class="chip ${stk ? 'on' : ''}" id="pstkc" aria-pressed="${stk}">stickers</button></div></div>
    <button class="primary" id="ok">save plate</button>
    ${has ? `<button type="button" class="dellink" id="del">remove plate</button>` : ''}`, b => {
    const g = id => b.querySelector(id), pv = g('#pv');
    const draw = () => { pv.className = 'plate big ' + plateCls(style, g('#pst').value) + (g('#pnum').value.replace(/\s/g, '').length >= 8 ? ' p8' : '')   ; const sm = pv.querySelector('small'); sm.innerHTML = g('#pst').value ? plateTop(g('#pst').value, plateCls(style, g('#pst').value), pvV(g('#pst').value)) : esc(PLATE_NO_STATE || '\u00a0'); sm.classList.toggle('ph', !g('#pst').value); g('#pstk').hidden = !stkRow(g('#pst').value); pv.querySelector('b').innerHTML = plateNum(g('#pnum').value.trim().toUpperCase(), pv.className); fitPlates(pv.parentElement); };
    if (!has && DESK()) g('#pnum').focus();
    g('#pnum').oninput = () => { const x = g('#pnum').value.toLowerCase().replace(/[☆⭐✭✮✯✰★]/g, '★').replace(/[^a-z0-9 \-★#]/g, ''); if (x !== g('#pnum').value) g('#pnum').value = x; g('#pnum').closest('.pdate').classList.remove('bad'); draw(); };
    g('#pst').onchange = () => {
      g('#pst').closest('.pdate').classList.remove('bad');
      const st = g('#pst').value, f = PLATE_STYLES_ALL.find(x => x[0] === style);
      if ((f && !styleFor(f, st)) || style === STATE_OWN[st]) style = 'standard';
      g('#psty').innerHTML = plateChips(st, style); draw();
    };
    g('#psty').onclick = e => { const c = e.target.closest('.chip'); if (!c) return; style = c.dataset.s; b.querySelectorAll('#psty .chip').forEach(x => x.classList.toggle('on', x === c)); draw(); };
    g('#pstkc').onclick = () => { stk = !stk; g('#pstkc').classList.toggle('on', stk); g('#pstkc').setAttribute('aria-pressed', stk); draw(); };
    const go = () => {
      const n = g('#pnum').value.trim().toUpperCase();
      if (!g('#pst').value) { g('#pst').closest('.pdate').classList.add('bad'); return; }
      if (!n) { g('#pnum').closest('.pdate').classList.add('bad'); g('#pnum').focus(); return; }
      closeSheet(); gOp({kind: 'vehicle', id: v.id, fields: {plate: n, state: g('#pst').value, plate_style: style, ...(dlrCar ? {} : {reg_tag: stkNow(g('#pst').value) && tagOf ? tagOf : null})}});
    };
    g('#ok').onclick = go;
    g('#pnum').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
    if (has) armDelete(g('#del'), 'the plate number, state and style all go.', () => { closeSheet(); gOp({kind: 'vehicle', id: v.id, fields: {plate: '', state: '', plate_style: '', reg_tag: null}}); }, 'confirm remove');
  });
}
function flashSwitch(p){
  const s = main.querySelector(`.switch[data-act=ptog][data-p=${p}]`); if (!s) return;
  const row = s.closest('.row'); row.scrollIntoView({block: 'center', behavior: 'smooth'});
  if (ME && ME.color) s.style.setProperty('--fc', ACC_OPT && ME.plain ? 'var(--accent)' : ME.color);
  s.classList.remove('flash'); void s.offsetWidth; s.classList.add('flash');
  setTimeout(() => s.classList.remove('flash'), 2000);
}
const VEH_WIP = true;
const SIDE_MIN = 360, SIDE_MAX = 390, SIDE_T = '.6s cubic-bezier(.45,0,.25,1)';
let sideRO = null;
function sideRoom(){ const r = sheet.getBoundingClientRect(); return Math.min(SIDE_MAX, r.left - 12 - 16); }
function sidePos(){
  const sd = document.getElementById('side'); if (!sd || !sd.classList.contains('live')) return;
  const r = sheet.getBoundingClientRect(), w = Math.max(SIDE_MIN, sideRoom());
  const nv = document.querySelector('nav'), nb = nv && nv.getBoundingClientRect().height ? nv.getBoundingClientRect().top - 12 : innerHeight - 32;
  const inl = sheet.classList.contains('inl'); sd.classList.toggle('pg', inl);
  const dx = inl ? scrollX : 0, dy = inl ? scrollY : 0;
  Object.assign(sd.style, {left: r.right + dx + 'px', top: r.top + dy + 'px', width: w + 12 + 'px', maxHeight: inl ? 'none' : Math.max(0, innerHeight - 32 - r.top) + 'px'});
  sd.querySelectorAll('.scard').forEach(c => { c.style.paddingTop = getComputedStyle(sheet).paddingTop; });
  const sl = document.getElementById('sidel'); if (sl && sl.classList.contains('live')) {
    const bot = inl ? nb : innerHeight - 32; sl.classList.toggle('pg', inl);
    Object.assign(sl.style, {left: r.left - w - 12 + dx + 'px', top: r.top + dy + 'px', width: w + 12 + 'px', height: Math.max(inl ? r.height : 0, bot - r.top) + 'px'});
    sl.querySelectorAll('.scard').forEach(c => { c.style.paddingTop = getComputedStyle(sheet).paddingTop; });
  }
}
function sideAnim(w, show, axis){
  sidePos(); const c = w.firstElementChild, still = SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
  clearTimeout(w._t); if (show) w.hidden = false;
  const done = () => { w.style.transition = w.style.height = c.style.transition = c.style.transform = ''; if (!show) w.hidden = true; if (sheet.classList.contains('inl')) inlFit(); };
  if (still) { done(); return; }
  const r = c.getBoundingClientRect(), h = w.getBoundingClientRect().height || r.height + 12;
  const off = axis === 'x' ? `translateX(${-(r.width + 12)}px)` : axis === 'xl' ? `translateX(${r.width + 12}px)` : `translateY(${-(r.height + 12)}px)`;
  const tall = axis === 'y';
  w.style.transition = c.style.transition = 'none';
  if (tall) w.style.height = (show ? 0 : h) + 'px'; c.style.transform = show ? off : 'none';
  w.getBoundingClientRect();
  w.style.transition = tall ? 'height ' + SIDE_T : ''; c.style.transition = 'transform ' + SIDE_T;
  if (tall) w.style.height = (show ? h : 0) + 'px'; c.style.transform = show ? 'none' : off;
  w._t = setTimeout(done, 600);
}
function sideSetup(b, pe, cust, chips, fold, on, sync, any){
  const S = {on: false, ext: false, w: {}};
  if (!VEH_WIP || !(sheet.classList.contains('center') || sheet.classList.contains('inl')) || !DESK() || sideRoom() < SIDE_MIN) return S;
  let sd = document.getElementById('side'); if (!sd) { sd = document.createElement('div'); sd.id = 'side'; document.body.appendChild(sd); }
  clearTimeout(sd._t); sd.innerHTML = ''; sd.className = 'live';
  const wrap = cls => { const w = document.createElement('div'); w.className = 'sdw ' + cls; w.innerHTML = '<div class="scard"></div>'; sd.appendChild(w); return w; };
  S.wrap = wrap;
  const swatch = pe.querySelector('.cswatch');
  pe._slide = Object.assign(show => {
    if (!show || S.ext) return;
    S.ext = true; sheet.classList.add('sidemode');
    ptsSlide(swatch, swatch.getBoundingClientRect().height, false); ptsSlide(cust, 0, true);
    tgt = pe; draw('', []); sideAnim(S.w.left, true, 'xl');
  }, {on: () => S.ext});
  let sl = document.getElementById('sidel'); if (!sl) { sl = document.createElement('div'); sl.id = 'sidel'; document.body.appendChild(sl); }
  clearTimeout(sl._t); sl.className = 'live'; sl.innerHTML = `<div class="sdw sl" hidden><div class="scard"><div class="sheet-h">named colors<span class="ncount">${ptsAll().length.toLocaleString('en-US')}+ colors</span></div><div class="nlist"></div></div></div>`;
  const nl = sl.querySelector('.nlist'); S.w.left = sl.firstChild;
  let tgt = pe;
  const draw = (q, m) => { const all = (q || '').trim().length > 1 ? m : ptsAll(), cur = tgt.dataset.pts || '';
    nl._m = all; nl.innerHTML = all.map((p, i) => `<button type="button" class="ptsopt${p[0] === cur ? ' on' : ''}" data-i="${i}"><i style="background:${ptsDot(p)}"></i>${esc(p[0])}</button>`).join('') || '<p class="ptsnone">not on our list. you can still name it</p>'; };
  nl.addEventListener('pointerdown', e => e.preventDefault());
  nl.onclick = e => { const b = e.target.closest('.ptsopt'); if (!b || !tgt._choose) return; tgt._choose(nl._m[+b.dataset.i]); draw('', []); };
  const lists = k => Object.assign((q, m) => { if (!S.ext) return false; tgt = k; draw(q, m); return true; }, {on: () => S.ext});
  [pe, fold('str').querySelector('.pick'), fold('int').querySelector('.pick')].forEach(p => { if (p) p._list = lists(p); });
  draw('', []);
  sidePos();
  if (sideRO) sideRO.disconnect(); sideRO = new ResizeObserver(sidePos); sideRO.observe(sheet);
  requestAnimationFrame(() => { sd.classList.add('on'); sl.classList.add('on'); });
  return S;
}
function sideClose(now){
  const sd = document.getElementById('side'); if (!sd || !sd.classList.contains('live')) return;
  if (sideRO) { sideRO.disconnect(); sideRO = null; }
  sheet.classList.remove('sidemode');
  sd.classList.remove('on'); clearTimeout(sd._t);
  const sl = document.getElementById('sidel'); if (sl) { sl.classList.remove('on'); clearTimeout(sl._t); }
  const fin = () => { sd.className = ''; sd.innerHTML = ''; if (sl) { sl.className = ''; sl.innerHTML = ''; } };
  if (now) fin(); else sd._t = setTimeout(fin, 450);
}
addEventListener('resize', sidePos); addEventListener('scroll', () => { if (!sheet.classList.contains('inl')) sidePos(); }, {passive: true});
const INL_FADE = 250, INL_MOVE = 450, INL_IN = 500;
const INL_XF_MIN = 100, INL_XF_MAX = 140, INL_SPLIT = 40, INL_LEFT = 2;
const INL_SEE = .1;
const INL_LEAD = (() => {
  const B = (a, b, t) => 3 * a * t * (1 - t) * (1 - t) + 3 * b * t * t * (1 - t) + t * t * t; let lo = 0, hi = 1;
  for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (B(0, 1, m) < INL_SEE) lo = m; else hi = m; }
  return Math.round(B(.45, .25, (lo + hi) / 2) * INL_IN);
})();
function inlLand(far){
  if (far <= INL_LEFT) return 0;
  let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if ((1 - easeAt(m)) * far > INL_LEFT) lo = m; else hi = m; }
  return Math.max(0, Math.round(hi * INL_MOVE) - INL_LEAD);
}
const inlEdge = (a, b) => Math.max(Math.abs(a.left - b.left), Math.abs(a.top - b.top), Math.abs(a.right - b.right), Math.abs(a.bottom - b.bottom));
let inlShowQ = [];
let sheetInl = null, inlBusy = false, inlRO = null, inlRun = 0;
const inlCards = () => [...main.querySelectorAll('.vlist:not(.soldlist) .card.veh')].filter(c => { const r = c.getBoundingClientRect(); return r.height && r.bottom > 0 && r.top < innerHeight; });
const inlMark = cs => main.querySelectorAll('.vlist .card.veh').forEach(c => c.classList.toggle('imerge', cs.includes(c)));
function inlTarget(){
  if (view !== 'garage' || !ME || !main.querySelector('.gbar')) return null;
  const cs = inlCards(), ref = cs[0] || main.querySelector('.vlist:not(.soldlist) .card.veh') || main.querySelector('.gwelcome') || main.querySelector('.addwrap'); if (!ref) return null;
  const list = cs[0] ? cs[0].closest('.vlist') : ref, lr = list.getBoundingClientRect(), rr = ref.getBoundingClientRect();
  return {left: lr.left + scrollX, top: rr.top + scrollY - sortRoom(), width: lr.width};
}
function inlGhost(r, card, op){
  const g = document.createElement('div'); g.className = 'ighost vlist' + (dragMode() ? ' dragmode' : '');
  Object.assign(g.style, {left: r.left + scrollX + 'px', top: r.top + scrollY + 'px', width: r.width + 'px', height: r.height + 'px'});
  if (card) { const c = card.cloneNode(true); c.removeAttribute('id'); c.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')); c.classList.add('igc');
    Object.assign(c.style, {width: card.getBoundingClientRect().width + 'px', opacity: op}); g.appendChild(c); }
  document.body.appendChild(g); return g;
}
const inlMove = (g, l, t, w, h) => Object.assign(g.style, {left: l + 'px', top: t + 'px', width: w + 'px', height: h + 'px'});
function inlFit(){
  if (!sheet.classList.contains('inl')) return;
  const mt = main.getBoundingClientRect().top + scrollY, b = Math.max(...['#sheet', '#side.pg', '#sidel.pg'].map(q => { const e = document.querySelector(q); return e ? e.getBoundingClientRect().bottom : 0; })) + scrollY;
  main.style.minHeight = Math.ceil(b - mt + parseFloat(getComputedStyle(main).paddingBottom)) + 'px';
}
function inlMerge(t){
  inlBusy = true; const run = ++inlRun, live = () => run === inlRun; const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cs = inlCards(), rs = cs.map(c => c.getBoundingClientRect()); inlMark(cs);
  main.classList.add('inlx'); main.offsetHeight; main.classList.add('inlmode', 'bodyoff');
  if (inlRO) inlRO.disconnect(); inlRO = new ResizeObserver(inlFit); inlRO.observe(sheet); inlFit();
  const h = sheet.getBoundingClientRect().height;
  if (still || !cs.length) { main.classList.add('ghosted'); sheet.classList.add('open'); const q = inlShowQ; inlShowQ = []; setTimeout(() => q.forEach(f => f()), INL_MOVE); setTimeout(() => { if (live()) { inlBusy = false; sortShut(); } }, INL_FADE); return; }
  const gs = [], ts = []; cs.map((c, i) => i).slice(1).concat(0).forEach(i => { gs[i] = inlGhost(rs[i]); ts[i] = inlGhost(rs[i], cs[i], 1); ts[i].classList.add('itxt'); });
  main.classList.add('ghosted'); gs.concat(ts).forEach(g => g.getBoundingClientRect());
  const to = t.top - inlUp, far = Math.max(1, ...rs.map(r => r.top - rs[0].top));
  gs.forEach((g, i) => {
    const d = Math.round(INL_XF_MAX - (INL_XF_MAX - INL_XF_MIN) * (rs[i].top - rs[0].top) / far);
    Object.assign(ts[i].firstChild.style, {transition: `opacity ${d}ms ease-out`, opacity: 0}); g.classList.add('mv'); inlMove(g, t.left, to, t.width, h); });
  const dest = {left: t.left - scrollX, top: to - scrollY, right: t.left - scrollX + t.width, bottom: to - scrollY + h}, show = inlLand(Math.max(...rs.map(r => inlEdge(r, dest)))), q = inlShowQ; inlShowQ = [];
  setTimeout(() => { if (!live() || !sheet.classList.contains('inl')) return; sheet.classList.add('bare', 'open'); q.forEach(f => f()); }, show);
  setTimeout(() => { if (!live()) return; sheet.classList.remove('bare'); document.querySelectorAll('.ighost').forEach(g => g.remove()); inlBusy = false; sortShut(); }, show + INL_IN + 20);
}
function inlSplit(){
  inlBusy = true; const run = ++inlRun, live = () => run === inlRun; const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const r = sheet.getBoundingClientRect(), g0 = inlGhost(r);
  sheet.classList.add('bare'); sheet.classList.remove('open'); main.classList.remove('kbup'); document.documentElement.classList.remove('inllock');
  const end = () => { document.querySelectorAll('.ighost').forEach(g => g.remove()); main.classList.remove('ghosted', 'inlmode', 'bodyoff'); main.style.minHeight = '';
    setTimeout(() => { if (!live()) return; main.classList.remove('inlx'); inlBusy = false; }, 600); inlReset(); };
  if (still) { end(); return; }
  setTimeout(() => {
    if (!live()) return;
    if (view !== 'garage') { end(); return; }
    const cs = inlCards(); inlMark(cs); main.classList.remove('bodyoff');
    const rs = cs.map(c => c.getBoundingClientRect());
    if (!rs.length) { g0.classList.add('mv', 'out'); setTimeout(() => { if (live()) end(); }, INL_FADE); return; }
    const gs = cs.map((c, i) => inlGhost(r, c, 0)); g0.remove(); gs.forEach(g => g.getBoundingClientRect());
    gs.forEach((g, i) => { g.classList.add('mv'); inlMove(g, rs[i].left + scrollX, rs[i].top + scrollY, rs[i].width, rs[i].height); });
    main.style.minHeight = '';
    const land = inlLand(Math.max(...rs.map(x => inlEdge(r, x))));
    setTimeout(() => { if (!live()) return; gs.forEach(g => { g.firstChild.style.transition = `opacity ${INL_IN}ms cubic-bezier(.45,0,.25,1)`; g.firstChild.style.opacity = 1; }); main.classList.add('inlin'); main.classList.remove('inlmode'); }, land);
    setTimeout(() => { if (!live()) return; document.querySelectorAll('.ighost').forEach(g => g.remove()); main.classList.remove('ghosted'); main.style.minHeight = ''; setTimeout(() => { if (!live()) return; main.classList.remove('inlx', 'inlin'); inlBusy = false; }, 50); inlReset(); }, land + INL_IN);
  }, INL_SPLIT);
}
let inlUp = 0, inlUpT = 0, inlMoreT = 0, inlKb = false, inlX = 0;
const inlSafe = () => { const p = document.createElement('i'); p.style.cssText = 'position:fixed;top:0;left:0;width:0;height:env(safe-area-inset-top,0px);visibility:hidden'; document.body.append(p); const h = p.getBoundingClientRect().height; p.remove(); return h; };
const inlGap = () => { if (sheet._top0 != null) return sheet._gap || 0; const gs = main.querySelector('.gbar .gsum'); return gs ? sheet.getBoundingClientRect().top - gs.getBoundingClientRect().bottom : 0; };
const inlSy = () => sheet._sy0 != null ? sheet._sy0 : scrollY;
const inlRoom = h => { const nav = document.querySelector('nav'), gap = inlGap(), baseY = (sheet._top0 != null ? sheet._top0 : parseFloat(sheet.style.top) || 0) - inlSy(), navY = nav && !nav.hidden && nav.getBoundingClientRect().height ? nav.getBoundingClientRect().top : innerHeight;
  return {baseY, gap, cap: Math.max(0, baseY - inlSafe() - gap), need: baseY + h + gap - navY}; };
const inlOver = h => { const m = inlRoom(h); return DESK() ? m.need : m.need - m.cap; };
function inlPlace(hFinal, now){
  if (!sheet.classList.contains('inl') || DESK() || sheet._top0 == null) return;
  const hd = main.querySelector('header.top'); if (!hd) return;
  const m = inlRoom(hFinal || sheet.offsetHeight), ht = hd.getBoundingClientRect().top + scrollY - inlSy(), hdY = Math.max(ht, ht + inlSy());
  if (!inlKb) inlX = 0;
  const fit = Math.max(0, Math.min(m.need, m.cap)), kb = inlKb ? Math.min(m.cap, Math.max(0, m.baseY - hdY) + inlX) : 0, up = Math.max(fit, kb);
  { const lock = m.need <= m.cap + .5, de = document.documentElement; if (lock && !de.classList.contains('inllock') && Math.abs(scrollY - inlSy()) > .5) scrollTo({top: inlSy(), behavior: 'smooth'}); de.classList.toggle('inllock', lock); }
  if (up > .5) main.classList.add('kbfade', 'kbup'); else main.classList.remove('kbup');
  const nt = sheet._top0 - up, ct = parseFloat(sheet.style.top), left = (sheet._mvEnd || 0) - performance.now();
  if (!now && isFinite(ct) && Math.abs(nt - ct) < 1) { inlUp = up; clearTimeout(sheet._fixT); const fix = () => { if (!sheet.classList.contains('inl')) return; sheet.classList.remove('kbmv', 'kbfit'); sheet.style.top = nt + 'px'; };
    if (left > 0) sheet._fixT = setTimeout(fix, left + 20); else fix(); if (inlKb) inlMore(); return; }
  const fitMv = !!hFinal && !inlKb; clearTimeout(sheet._fixT);
  sheet.classList.toggle('kbmv', !now && !fitMv); sheet.classList.toggle('kbfit', !now && fitMv); inlUp = up; sheet._mvEnd = now ? 0 : performance.now() + (fitMv ? VEH_MS : 450); sheet.style.top = nt + 'px';
  if (inlKb) inlMore();
}
const inlMore = () => { clearTimeout(inlMoreT); inlMoreT = setTimeout(() => { const vv = window.visualViewport; if (!vv || !inlKb || !sheet.classList.contains('inl') || !sheet.classList.contains('open')) return;
  const r = sheet.getBoundingClientRect(), gap = inlGap(), need = r.bottom + gap - (vv.offsetTop + vv.height); if (need <= .5) return;
  const x = Math.min(need, r.top - vv.offsetTop - inlSafe() - gap); if (x > .5) { inlX += x; inlUp += x; sheet.classList.remove('kbfit'); sheet.classList.add('kbmv'); sheet.style.top = sheet._top0 - inlUp + 'px'; } }, 500); };
document.addEventListener('focusin', e => { if (DESK() || !sheet.classList.contains('inl') || !sheet.contains(e.target) || !e.target.matches || !e.target.matches('input, textarea') || e.target.type === 'date') return; clearTimeout(inlUpT); if (!inlKb) { inlKb = true; inlPlace(); } });
let inlPressT = -1e9;
document.addEventListener('pointerdown', e => { if (e.target.closest && sheet.contains(e.target) && e.target.closest('button, a, [role="button"], [data-c], [data-act], .cs')) inlPressT = performance.now(); }, true);
document.addEventListener('focusout', e => { if (!inlKb || !sheet.contains(e.target)) return; clearTimeout(inlUpT);
  if (performance.now() - inlPressT < 1000) return;
  inlUpT = setTimeout(() => { inlKb = false; if (inlBusy || !sheet.classList.contains('open')) { main.classList.remove('kbup'); return; } inlPlace(); }, 150); });
if (window.visualViewport) visualViewport.addEventListener('resize', () => { if (inlKb) inlMore(); });
function inlReset(){
  if (inlRO) { inlRO.disconnect(); inlRO = null; }
  clearTimeout(inlUpT); clearTimeout(inlMoreT); inlUp = 0; inlKb = false; inlX = 0; sheet._top0 = null; sheet._sy0 = null; document.documentElement.classList.remove('inllock'); sheet.classList.remove('kbmv', 'kbfit'); clearTimeout(sheet._fixT); sheet._mvEnd = 0; if (main.classList.contains('kbfade')) { main.classList.remove('kbup'); setTimeout(() => { if (!inlUp) main.classList.remove('kbfade'); }, 350); }
  if (!sheet.classList.contains('inl')) return;
  sheet.style.transition = 'none'; sheet.classList.remove('inl', 'open', 'bare'); sheet.style.left = sheet.style.top = sheet.style.width = ''; sheet.offsetHeight; sheet.style.transition = '';
  if (!sheet.classList.contains('open')) sheetBody.innerHTML = '';
}
function inlAbort(){
  if (!sheet.classList.contains('inl') && !inlBusy && !document.querySelector('.ighost')) return;
  inlRun++; sideClose(); dClose();
  if (document.activeElement && sheet.contains(document.activeElement)) document.activeElement.blur();
  document.querySelectorAll('.ighost').forEach(g => g.remove());
  main.classList.remove('ghosted', 'inlmode', 'inlx', 'inlin', 'bodyoff', 'kbup'); main.style.minHeight = '';
  inlBusy = false; inlReset();
}
addEventListener('pointerdown', e => {
  if (!sheet.classList.contains('inl') || !sheet.classList.contains('open') || inlBusy) return;
  if (e.target.closest('#sheet, #side, #sidel, .dpop, .toast, [data-act="addveh"]')) return;
  const go = e.target.closest('[data-view]'); if (go && go.dataset.view !== view) return;
  closeSheet();
}, true);
function vehSheet(v, o){
  const FIX = o && o.dlr || null;
  const DLR = !!(ME && ME.kind === 'dealer') || !!FIX;
  const whNamed = h => ([...WHEEL_PTS, ...ptsAll(), ...P911, ...EXT_COLORS].find(c => hex6(c[1]) === h) || [])[0] || '';
  const OLD = DLR && (!VEH_WIP || !!FIX);
  const ONE = VEH_WIP && !OLD, FRESH = ONE && !!v && !!(o && o.fresh), AUTO = ONE && !!v && !!(o && o.auto),
     BAS = '<button type="button" class="accx pkb" hidden>basic colors</button>';
  if (!v && VEH_WIP) { if (inlBusy || sheet.classList.contains('inl')) return; sheetInl = inlTarget(); }
  const ed = !!v, r = ed ? Object.assign({}, v.raw, secOf(v.raw)) : {}, t = todayISO();
  const KM = isCA(unitPlace(r.state, r.plate, DLR, FIX ? dlrPlaces : ME && ME.dealer && ME.dealer.places));
  const slk = CRY.st === 'lost' || (ed ? secLocked(v.raw) : CRY.st === 'locked');
  const keyAsk = go => () => { if (CRY.st === 'locked' && ME && ME.dk && !CRY.key) crySheet('add', go); else go(); };
  const keyFor = go => () => { if (CRY.key || !(ME && ME.dk)) go(); else if (CRY.st === 'lost') cryRecoverSheet(undefined, go); else crySheet(ed && secLocked(v.raw) ? 'unlock' : 'add', go); };
  let sold = r.status === 'sold', pend = r.status === 'pending';
  const dateUp = ed;
  const priv = !!(ME && ME.private), vdot = red => `<i class="vis ${red ? 'r' : 'g'}" title="${red ? 'only you' : 'others see it'}"></i>`;
  const priceRed = priv || !!(ME && ME.hide_prices), dateRed = priv || !!(ME && ME.hide_owned), soldRed = dateRed || !!(ME && ME.hide_sold);
  const spPub0 = r.sold_pub != null, spAmt0 = spPub0 ? r.sold_pub : r.sold_for, spRed = pub => !pub || priv || !!(ME && ME.hide_sold);
  const vbRow = `<label class="pdate vbup"><span>${vdot(dateRed)}purchase date</span><input id="vb" type="date" value="${esc(r.bought || '')}" max="${t}" data-clear="1"></label>`;
  const pubLine = `<div class="pgh st vleg"><b class="vhd">more details</b><span><i class="vis g"></i>others see it</span><span><i class="vis r"></i>only you</span></div>`;
  const priceRow = OLD ? '' : `<label class="pdate"><span>${vdot(priceRed)}${DLR ? 'price' : 'purchase price'}</span><input id="vpr" class="pin" inputmode="decimal" placeholder="$0" autocomplete="off" value="${r.price ? '$' + moneyTxt(r.price) : ''}"></label>`;
  const pW0 = ONE ? progSplit(r.paint_name, r.name)[0] : '', aW0 = ONE ? progSplit(r.accent_name, r.name)[0] : '', iW0 = ONE ? progSplit(r.interior_name, r.name)[0] : '';
  const pW = pW0 || progFor(r.name, 'paint'), aW = aW0 || progFor(r.name, 'int'), iW = iW0 || progFor(r.name, 'int');
  const ptsF = !!pW0, pname = ONE ? progStrip(r.paint_name || '', r.name) : r.paint_name || '';
  const accF = !!aW0, aname = ONE ? progStrip(r.accent_name || '', r.name) : r.accent_name || '';
  const cxxF = !!iW0, iname = ONE ? progStrip(r.interior_name || '', r.name) : r.interior_name || '';
    let privHTML0 = [];
    const privHTML = (() => {
    const fs = [['vin', r.vin, `<label class="pdate"><span>${vdot(true)}vin</span><input id="vvin" class="pin up" placeholder="only you see this" value="${esc(r.vin || '')}" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>`],
      ['title no', r.title, `<label class="pdate"><span>${vdot(true)}title no</span><input id="vt" class="pin up" placeholder="only you see this" value="${esc(String(r.title || '').toUpperCase())}" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>`],
      ['registration expires', r.reg_expires, `<label class="pdate"><span>${vdot(true)}registration<span class="rx"> expires</span></span><input id="vr" type="date" value="${esc(r.reg_expires || '')}" data-clear="1"></label>`]];
    privHTML0 = fs.map(x => x[2]);
    const chips = fs.map(([n, v], i) => v || ONE ? '' : `<button type="button" class="pchip plus" data-i="${i}">+ ${n}</button>`).join('');
    if (slk) return `<div class="privbox"><div class="pchips"><button type="button" class="pchip" id="unl"${ed ? '' : ' data-add="1"'}>${ed ? 'unlock' : 'add'} vin, title no and registration</button></div></div>`;
    return `<div class="privbox">${fs.map(([n, v, h], i) => `<div class="pfold" data-i="${i}" ${v || ONE ? '' : 'hidden'}>${h}</div>`).join('')}${chips ? `<div class="pchips">${chips}</div>` : ''}</div>`; })();
  const oneHTML = !ONE ? '' : (() => {
    const dd = DLR ? r.dealer || {} : null, dpm = dd ? String(dd.brakes || '').match(/^pccb ([a-z]+)$/) : null, dbk = dd && dd.brakes ? BRK_COLORS.find(c => c[0] === (dpm ? dpm[1] : dd.brakes === 's' ? 'red' : dd.brakes)) : null;
    const w0 = dd ? dd.wheel : (r.specs || {}).wheel, tw = Array.isArray(w0) && Array.isArray(w0[0]) ? w0 : null, wh2v = tw ? hex6(tw[0][1]) : '';
    const whRow = (x, t, cur, plain) => `<div class="wh2row" data-x="${x}" data-v="${cur}" ${cur ? '' : 'hidden'}><div class="wh2h">${t}<button type="button" class="accx whxrm">remove</button></div><div class="whin"><i class="cs whsw" style="${cur ? 'background:' + cur : ''}"></i><input class="field" placeholder="hex or color name" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="60" value="${esc(cur ? (plain ? '' : whNamed(cur)) || cur : '')}" aria-label="${t}: a hex or a color's name"></div><div class="pchips whm" hidden></div></div>`;
    const wh2HTML = `<div class="wh2">${whRow('2', 'second color', wh2v)}<div class="pchips wh2chips" ${wh2v ? 'hidden' : ''}><button type="button" class="pchip plus" data-x="2">+ second color</button></div></div>`;
    const i2v = r.interior ? hex6(r.interior2) : '', xcv = dd && Array.isArray(dd.x) ? hex6(dd.x[2]) : '';
    const e2v = r.paint ? hex6(r.paint2) : '';
    const twoHTML = (t, cur) => `<div class="wh2">${whRow('2', t === 'color' ? 'color' : 'second color', cur, true)}<div class="pchips wh2chips" ${cur ? 'hidden' : ''}><button type="button" class="pchip plus" data-x="2">+ ${t}</button></div></div>`;
    const sp = dd ? {miles: dd.miles, transmission: dd.transmission, engine: dd.engine, wheel: tw ? [tw[0][0], tw[1]] : dd.wheel, brake: Array.isArray(dd.brake) && typeof dd.brake[0] === 'string' ? dd.brake : dbk ? [dbk[1], dbk[0]] : null} : (s => s.wheel && Array.isArray(s.wheel[0]) ? {...s, wheel: [s.wheel[0][0], s.wheel[1]]} : s)(r.specs || {}) , col = x => Array.isArray(x) && typeof x[0] === 'string' ? x : null, wh = col(sp.wheel), bk = col(sp.brake);
    const rm = k => `<button type="button" class="accx" data-r="${k}">remove</button>`, bas = BAS;
    const DOT = {ppr: vdot(priceRed), pdt: vdot(dateRed), mil: vdot(priv), unt: DLR ? vdot(priv) : '', stk: vdot(true), lnk: vdot(priv), vin: vdot(true), tit: vdot(true), reg: vdot(true), prv: vdot(true), agn: vdot(priv || !!(ME && ME.hide_sold))};
    const part = (k, t, h) => `<button type="button" class="rowbtn onerow" data-k="${k}" aria-expanded="false"><span>${DOT[k] || ''}${t}</span><span class="orv"><i hidden></i><small></small></span></button><div class="onep" data-k="${k}" hidden>${h}</div>`;
    const P = {ext: ['exterior', ed ? twoHTML('second color', e2v).replace('class="wh2"', 'class="wh2 ext2"') : ''],
      int: [intWord(r.name, r.state, r.plate_style), pickHTML('pint', bas + rm('int'), INT_COLORS, r.interior, '', iname, undefined, iW, cxxF) + twoHTML('second color', i2v)], str: [r.accent && r.accent_kind !== 'accent' ? 'stripes' : 'accent', pickHTML('pacc', bas + rm('str'), EXT_COLORS, r.accent, '', aname, undefined, aW, accF) + '<div class="pchips acck"><button type="button" class="pchip" data-ak="accent">accent</button><button type="button" class="pchip" data-ak="stripes">stripes</button></div>'],
      whl: ['wheels', pickHTML('pswh', bas + rm('whl'), EXT_COLORS, wh ? wh[0] : '', '', wh ? wh[1] || '' : '') + wh2HTML], brk: ['brakes', pickHTML('psbk', bas + rm('brk'), BRK_COLORS, bk ? bk[0] : '', '', bk ? bk[1] || '' : '')],
      trm: ['stripe trim', pickHTML('ptrm', bas + rm('trm'), EXT_COLORS, r.trim || '', '', r.trim_name || '')],
      wrp: ['wrap', pickHTML('pwrp', bas + rm('wrp'), EXT_COLORS, r.wrap || '', '', r.wrap_name || '')],
      cus: ['custom', `<label class="pdate"><span>label</span><input id="vdxk" class="pin" placeholder="market" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="12" value="${esc(dd && Array.isArray(dd.x) ? dd.x[0] || '' : '')}"></label><label class="pdate"><span>value</span><input id="vdxv" class="pin" placeholder="jdm" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="60" value="${esc(dd && Array.isArray(dd.x) ? dd.x[1] || '' : '')}"></label>${twoHTML('color', xcv)}`],
      ppr: [DLR ? 'price' : 'purchase price', priceRow],
      stk: ['stock no.', `<label class="pdate"><span>stock no.</span><input id="vdst" class="pin" placeholder="optional" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="20" value="${esc(dd ? dd.stock || '' : '')}"></label>`],
      unt: ['unit', `<label class="pdate"><span>unit</span><input id="vdun" class="pin" inputmode="numeric" placeholder="${DLR ? '076/600' : unitEg(r.name)}" autocomplete="off" spellcheck="false" maxlength="10" value="${esc(dd ? dd.unit || '' : sp.unit || '')}"></label>`],
      lnk: ['listing link', `<label class="pdate"><span>listing link</span><input id="vdu" class="pin" inputmode="url" placeholder="https://" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="300" value="${esc(dd ? dd.url || '' : '')}"></label>`], pdt: ['purchase date', vbRow],
      mil: [KM ? 'km' : 'mileage', `<label class="pdate"><span>${DOT.mil}${KM ? 'km' : 'mileage'}</span><input id="vsm" class="pin" inputmode="numeric" placeholder="0" autocomplete="off" value="${sp.miles != null ? Number(sp.miles).toLocaleString('en-US') : ''}"></label>`],
      eng: ['engine', `<label class="pdate"><span>engine</span><input id="vse" class="pin" placeholder="4.0-liter flat six" data-tab autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="60" value="${esc(sp.engine || '')}"></label>`],
      trn: ['transmission', `<label class="pdate"><span>transmission</span><input id="vst" class="pin" placeholder="6-speed manual" data-tab autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="60" value="${esc(sp.transmission || '')}"></label>`],
      prv: ['vin, title, reg<span class="rgx">istration</span>', privHTML],
      agn: [agWord(DLR), `<label class="pdate"><span>${DOT.agn}${agWord(DLR)}</span><select id="vag"><option value="">none</option></select></label>`]};
    if (!slk) { delete P.prv; const [fv, ft, fr] = privHTML0; P.vin = ['vin', fv]; P.tit = [titleWord(r.state), ft.replace('title no</span>', titleWord(r.state) + '</span>')]; P.reg = ['registration', fr]; }
    const PRV = DLR ? [] : slk ? ['prv'] : ['vin', 'tit', 'reg'],
          LST = DLR ? ['mil', 'unt', 'stk', 'lnk'] : [];
    const list = (t, ks, opt, pills) => `<div class="pgh oneh" data-sec="${t}" role="button" tabindex="0" aria-expanded="true">${t}${opt ? '<span class="oopt">optional</span>' : ''}${t === 'details' ? '<span class="okey"><span><i class="vis g"></i>others see</span><span><i class="vis r"></i>only you see</span></span>' : ''}<small class="ohp" aria-hidden="true">+</small></div><div class="onelist">${ks.map(k => part(k, P[k][0], P[k][1])).join('')}${pills ? `<div class="pchips onechips" hidden>${pills.filter(k => ks.includes(k)).map(k => `<button type="button" class="pchip plus" data-pk="${k}" hidden><span class="chov" data-t="+ ${P[k][0].replace(/<[^>]*>/g, '')}">+ ${P[k][0]}</span></button>`).join('')}</div>` : ''}</div>`;
    if (!ed) return P.ext[1];
    const CUS = DLR ? ['cus'] : []; if (!DLR) delete P.cus;
    const UNT = DLR ? [] : ['unt'];
    return list('spec', FRESH ? ['wrp', 'str', 'trm', 'int', 'whl', 'brk', ...CUS, 'eng', 'trn', ...UNT] : ['ext', 'wrp', 'str', 'trm', 'int', 'whl', 'brk', ...CUS, 'eng', 'trn', ...UNT], false, FRESH ? ['wrp', 'str', 'trm', 'int', 'whl', 'brk', ...CUS, 'eng', 'trn', ...UNT] : ['trm', 'int', 'whl', 'brk', ...CUS, 'eng', 'trn', ...UNT]) + list('details', ['ppr', 'pdt', ...LST, ...PRV, 'agn'], false, [...(DLR ? ['ppr', 'pdt'] : []), ...LST, ...PRV, 'agn']); })();
  const HOST = o && o.host, shut = o && o.close ? o.close : closeSheet;
  (HOST ? (html, mount) => { HOST.classList.toggle('vauto', AUTO); HOST.innerHTML = html; if (AUTO) { const h = HOST.querySelector('.oneh'); if (h) h.classList.add('otop'); } mount(HOST); fitPlates(HOST); deskControls(HOST); } : openSheet)(`
    <div class="sheet-h ${ed && !FRESH ? 'shrow' : ''}">${FRESH ? 'add details<span class="oopt">optional</span>' : ed && FIX ? 'edit vehicle' : ed ? `edit vehicle${'' }${DLR ? `<button type="button" class="soldbtn pendbtn dpill ${pend ? 'on' : ''}" id="pend" aria-pressed="${pend}" aria-label="mark as pending"><span class="s0">pending</span><span class="s1">pending</span></button>` : ''}<button type="button" class="soldbtn ${DLR ? 'dpill' : ''} ${sold ? 'on' : ''}" id="sold" aria-pressed="${sold}" aria-label="mark as sold"><span class="s0">${DLR ? 'sold' : 'mark as sold'}</span><span class="s1">sold</span></button>` : 'add vehicle'}</div>
    <div class="${FRESH ? 'frhide' : ONE && !ed ? 'onep addp' : 'vtop'}" ${FRESH ? 'hidden' : ''}><input id="vn" class="field" placeholder="year make model (2009 porsche 911 turbo)" value="${esc(r.name || '')}" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="80">
    ${pickHTML('pext', ONE && ed ? BAS : 'exterior' + (ONE ? BAS : ''), EXT_COLORS, r.paint, '', pname, undefined, ONE ? pW : '', ptsF)}</div>
    ${ONE ? '' : `<div class="pchips accchips" hidden><button type="button" class="pchip plus" data-f="int" ${r.interior ? 'hidden' : ''}>+ ${intWord(r.name, r.state, r.plate_style)}</button><button type="button" class="pchip plus" data-f="str" ${r.accent ? 'hidden' : ''}>+ stripes</button></div>
    <div class="accfold" data-f="str" ${r.accent ? '' : 'hidden'}>${pickHTML('pacc', 'stripes<button type="button" class="accx" data-f="str">remove</button>', EXT_COLORS, r.accent, '', r.accent_name || '')}</div>
    <div class="accfold" data-f="int" ${r.interior ? '' : 'hidden'}>${pickHTML('pint', intWord(r.name, r.state, r.plate_style) + '<button type="button" class="accx" data-f="int">remove</button>', INT_COLORS, r.interior, '', iname)}</div>`}
    ${OLD ? (() => {
      const dd = r.dealer || {}, wh = Array.isArray(dd.wheel) && typeof dd.wheel[0] === 'string' ? dd.wheel : null, row = (id, t, val, ph, im) => `<label class="pdate"><span>${t}</span><input id="${id}" class="pin" ${im ? `inputmode="${im}"` : ''} placeholder="${ph}" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(val)}"></label>`;
      return `<div class="pgh apriv dlrh">listing</div><div class="pgrid">${row('vdp', 'price', r.price ? '$' + moneyTxt(r.price) : '', '$0', 'decimal')}${row('vdm', KM ? 'km' : 'miles', dd.miles != null ? Number(dd.miles).toLocaleString('en-US') : '', '0', 'numeric')}${row('vds', 'stock no.', dd.stock || '', 'optional')}${row('vdt', 'transmission', dd.transmission || '', '6-speed manual')}
        <label class="pdate"><span>brakes</span><select id="vdk">${[['', 'standard'], ['pccb', 'pccb'], ['s', 'red'], ...BRK_COLORS.filter(c => !['pccb', 'red'].includes(c[0])).map(c => [c[0], c[0]])].map(([k, t]) => `<option value="${k}" ${(dd.brakes || '') === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        ${row('vdu', 'listing link', dd.url || '', 'https://', 'url')}</div>
        <div class="pchips dwchips"><button type="button" class="pchip plus" id="dwadd" ${wh ? 'hidden' : ''}>+ wheels</button></div>
        <div class="accfold" data-f="whl" ${wh ? '' : 'hidden'}>${pickHTML('pwhl', 'wheels<button type="button" class="accx" data-f="whl">remove</button>', EXT_COLORS, wh ? wh[0] : '', '', wh ? wh[1] || '' : '')}</div>`; })() : ''}
    ${ed && !FIX ? `${ONE ? '' : pubLine + '<div class="pgrid">' + (sold ? vbRow + priceRow : priceRow + vbRow) + '</div>'}
    <div class="soldfold" ${sold ? '' : 'hidden'}><div class="pgrid">   ${'' }
      <label class="pdate"><span>${vdot(soldRed)}sold date</span><input id="vso" type="date" value="${esc(r.sold_on || '')}" max="${t}" data-clear="1"></label>${slk && !spPub0 ? '' : `<div class="pdate spbox"><label for="vsp">${vdot(spRed(spPub0))}<span class="spw">sold </span>price</label><button type="button" class="ptsp ptsflag spflag${spPub0 ? ' on' : ''}" aria-pressed="${spPub0}" aria-label="sold price public"><b>public</b></button><input id="vsp" class="pin" inputmode="decimal" placeholder="$0" autocomplete="off" value="${spAmt0 ? '$' + moneyTxt(spAmt0) : ''}"></div>`}</div></div>` : dateUp && !FIX ? vbRow : ''}
    ${OLD || ONE ? '' : (() => {
      const sp = r.specs || {}, col = x => Array.isArray(x) && typeof x[0] === 'string' ? x : null, wh = col(sp.wheel), bk = col(sp.brake), rm = k => `<button type="button" class="accx spx" data-s="${k}">remove</button>`;
      const parts = [['whl', 'wheels', !!wh, pickHTML('pswh', 'wheels' + rm('whl'), EXT_COLORS, wh ? wh[0] : '', '', wh ? wh[1] || '' : '')], ['brk', 'brakes', !!bk, pickHTML('psbk', 'brakes' + rm('brk'), EXT_COLORS, bk ? bk[0] : '', '', bk ? bk[1] || '' : '')],
        ['trn', 'transmission', !!sp.transmission, `<div class="pgh sph">transmission${rm('trn')}</div><label class="pdate"><span>transmission</span><input id="vst" class="pin" placeholder="6-speed manual" data-tab autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="60" value="${esc(sp.transmission || '')}"></label>`]];
      return `<div class="pchips spchips">${parts.map(([k, t, on]) => `<button type="button" class="pchip plus" data-s="${k}" ${on ? 'hidden' : ''}>+ ${t}</button>`).join('')}</div>${parts.map(([k, t, on, h]) => `<div class="accfold spfold" data-s="${k}" ${on ? '' : 'hidden'}>${h}</div>`).join('')}`; })()}
    ${FIX ? '' : oneHTML}
    <div class="savebar">${ed ? `<button class="primary" id="ok">${FRESH ? 'done' : 'save'}</button>` : `<button class="primary" id="ok">add to garage</button>`}</div>
    ${ed && !FRESH && !FIX ? `<button type="button" class="dellink" id="del">delete</button>` : ''}`, b => {
    const bp = id => b.querySelector('#' + id) ? bindPick(b, id) : Object.assign(() => '', {pts: () => '', flagOn: () => false, flagPaint(){}, clear(){}});
    const g = id => b.querySelector(id) || document.querySelector('#side ' + id), ext = bindPick(b, 'pext'),
     int = bp('pint'), acc = bp('pacc'), whl = OLD ? bindPick(b, 'pwhl') : null;
    ['#pswh', '#pwhl'].forEach(id => { const w = g(id); if (w) w._names = wheelPts(); });
    if (!ONE) { const chips = g('.accchips'), fold = k => b.querySelector(`.accfold[data-f="${k}"]`) || document.querySelector(`#side .accfold[data-f="${k}"]`), on = {str: !fold('str').hidden, int: !fold('int').hidden};
      const sync = () => chips.querySelectorAll('.pchip').forEach(c => { c.hidden = on[c.dataset.f]; }), any = () => !(on.str && on.int);
      chips.onclick = e => { const c = e.target.closest('.pchip'); if (!c) return; const k = c.dataset.f, h = chips.getBoundingClientRect().height;
        on[k] = true; foldSlide(k, true);
        if (any()) sync(); else ptsSlide(chips, h, false); };
      b.querySelectorAll('.accx:not([data-f="whl"]):not(.spx)').forEach(x => x.onclick = e => { e.preventDefault(); const k = x.dataset.f, f = fold(k), h = f.getBoundingClientRect().height;
        on[k] = false;
        if (custOn()) { const was = chips.hidden; sync(); if (was) ptsSlide(chips, 0, true); }
        foldSlide(k, false, h); });
      const pe = g('#pext'), cust = pe.querySelector('.cust'), custOn = () => SIDE.on ? SIDE.ext : !cust.hidden;
      const SIDE = sideSetup(b, pe, cust, chips, fold, on, sync, any); b._side = SIDE;
      const foldSlide = (k, show, h) => SIDE.on ? sideAnim(SIDE.w[k], show, 'y') : ptsSlide(fold(k), show ? 0 : h, show);
      pe.addEventListener('click', e => {
        if (SIDE.on) return;
        const s = e.target.closest('.cs'); if (!s) return;
        const was = !cust.hidden, open = s.dataset.c === '+' ? !was : false;
        if (!any() || open === !chips.hidden) return;
        if (open) sync();
        ptsSlide(chips, chips.hidden ? 0 : chips.getBoundingClientRect().height, open);
      }, true);
      ext.addOn = k => on[k]; }
    if (!ed) { const inl = sheet.classList.contains('inl'); if (inl && DESK()) inlShowQ.push(() => { let n = 30; const go = () => { if (!sheet.classList.contains('inl') || !b.isConnected) return; const e = g('#vn'), a = document.activeElement; if (a && a !== e && sheet.contains(a)) return; e.focus({preventScroll: true}); if (document.activeElement !== e && n-- > 0) requestAnimationFrame(go); }; requestAnimationFrame(go); });
      else if (inl) { inlKb = true; inlPlace(0, true);
        const r = sheet.getBoundingClientRect(), k = document.createElement('input'); k.setAttribute('aria-hidden', 'true'); k.tabIndex = -1; k.autocapitalize = 'none';
        Object.assign(k.style, {position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: '1px', height: '1px', opacity: 0, border: 0, padding: 0, fontSize: '16px', pointerEvents: 'none'});
        document.body.append(k); k.focus({preventScroll: true});
        inlShowQ.push(() => setTimeout(() => { const e = g('#vn'), a = document.activeElement; if (sheet.classList.contains('inl') && b.isConnected && (a === k || a === document.body)) e.focus({preventScroll: true}); k.remove(); }, 20)); }
      else g('#vn').focus(); }
    if (g('#vpr')) commaInput(g('#vpr'), '$');
    if (g('#vsm')) commaInput(g('#vsm'));
    if (OLD) {
      commaInput(g('#vdp'), '$'); commaInput(g('#vdm'));
      const wf = b.querySelector('.accfold[data-f="whl"]'), wa = g('#dwadd');
      wa.onclick = () => { wa.hidden = true; ptsSlide(wf, 0, true); };
      wf.querySelector('.accx').onclick = e => { e.preventDefault(); const h = wf.getBoundingClientRect().height; ptsSlide(wf, h, false); wa.hidden = false; };
    }
    const swh = OLD ? null : bp('pswh'), sbk = OLD ? null : bp('psbk'), strm = bp('ptrm'), swrp = bp('pwrp'), spOn = {};
    if (!OLD && !ONE) {
      const chips = b.querySelector('.spchips'), SIDE = b._side, sf = k => b.querySelector(`.spfold[data-s="${k}"]`) || document.querySelector(`#side .spfold[data-s="${k}"]`), cards = {};
      const show = (k, anim) => { const f = sf(k); spOn[k] = true; chips.querySelector(`[data-s="${k}"]`).hidden = true;
        if (SIDE && SIDE.wrap) { const w = cards[k] || (cards[k] = SIDE.wrap('sspec')); f.hidden = false; w.firstChild.append(f); if (anim) { w.hidden = true; sideAnim(w, true, 'x'); } else w.hidden = false; }
        else if (anim) ptsSlide(f, 0, true); else f.hidden = false;
        if (anim) { const i = f.querySelector('.pin, .ptsin'); if (i && !f.querySelector('.cswatch')) setTimeout(() => i.focus({preventScroll: true}), 60); } };
      const hide = k => { const f = sf(k); spOn[k] = false; chips.querySelector(`[data-s="${k}"]`).hidden = false;
        if (cards[k] && cards[k].contains(f)) sideAnim(cards[k], false, 'x'); else ptsSlide(f, f.getBoundingClientRect().height, false); };
      [...b.querySelectorAll('.spx')].forEach(x => x.onclick = e => { e.preventDefault(); hide(x.dataset.s); });
      ['whl', 'brk', 'trn'].forEach(k => { if (!sf(k).hidden) show(k, false); });
      chips.onclick = e => { const c = e.target.closest('.pchip'); if (c) show(c.dataset.s, true); };
    }
    let agSel = () => null, agReset = null, agSentV = '';
    let int2 = () => '', cus2 = () => '', ext2 = () => '';
    let wh2 = () => '', wh2Name = () => '', whOut = () => '';
    let autoSoon = () => {};
    let noExt = null, accKind = r.accent && r.accent_kind !== 'accent' ? 'stripes' : 'accent';
    if (ONE) {
      const pe = g('#pext'), cust = pe.querySelector('.cust'), P = {}, on = {str: true, int: true};
      b.querySelectorAll('.onep[data-k]').forEach(p => { P[p.dataset.k] = p; });
      const xc = b.querySelector('.extchips');
      const own = () => { const h = hex6(ext() || ''); return !!h && !EXT_COLORS.some(c => hex6(c[1]) === h); };
      let dots = !P.ext && !AUTO;
      if (P.ext) { P.ext.prepend(pe); const ac = document.createElement('div'); ac.className = 'pchips onechips accadd'; ac.hidden = true;
        ac.innerHTML = '<button type="button" class="pchip plus" data-pk="str" hidden><span class="chov" data-t="+ accent">+ accent</span></button><button type="button" class="pchip plus" data-pk="wrp" hidden><span class="chov" data-t="+ wrap">+ wrap</span></button>'; P.ext.append(ac); }
      else if (xc) cust.querySelector('.custin').after(xc);
      if (ed) { ['whl', 'brk', 'trn', 'eng'].forEach(k => { spOn[k] = true; }); } ext.addOn = k => on[k];
      specHook(g('#vn'), g('#vse'), g('#vst'));
      { const nm = g('#vn'), say = () => { const w = intWord(nm.value, r.state, r.plate_style), row = b.querySelector('.onerow[data-k="int"] > span'), pill = b.querySelector('.pchip[data-pk="int"] .chov'), box = b.querySelector('.onep[data-k="int"] .dotn .ptsin');
          b.querySelectorAll('.ptsflag[data-sug]').forEach(f => { if (f.classList.contains('on')) return; const pw = progFor(nm.value, f.closest('#pext') ? 'paint' : 'int'); if (f.textContent.trim() !== pw) { f.innerHTML = '<b>' + esc(pw) + '</b>'; f.setAttribute('aria-label', pw); } });
          if (row && row.textContent !== w) row.textContent = w; if (pill && pill.dataset.t !== '+ ' + w) { pill.dataset.t = '+ ' + w; pill.textContent = '+ ' + w; } if (box) box.setAttribute('aria-label', w + ' name'); };
        if (nm) nm.addEventListener('input', say); }
      if (!DLR && g('#vdun')) { const nm = g('#vn'), ub = g('#vdun'), bad = () => { const t = nm ? nm.value : r.name, v = ub.value.trim(); ub.closest('.pdate').classList.toggle('bad', !!v && !!unitOf(t) && !unitFit(v, t)); };
        ub.addEventListener('input', bad); if (nm) nm.addEventListener('input', () => { ub.placeholder = unitEg(nm.value); bad(); purEval(); sync(); }); }
      { const vn = g('#vn'); colorMake = carMake(vn ? vn.value : r.name); if (vn) vn.addEventListener('input', () => { colorMake = carMake(vn.value); }); }
      { const ip = g('#pint'); if (ip) ip._names = intAll(); }
      let cur = ''; const NB = {};
      const chip = k => b.querySelector(`.onerow[data-k="${k}"]`), txt = id => { const e = g(id); return e ? e.value.trim() : ''; }, val = id => { const e = g(id); return !!(e && e.value.trim()); };
      const PID = {ppr: '#vpr', pdt: '#vb', mil: '#vsm', unt: '#vdun', stk: '#vdst', lnk: '#vdu', trn: '#vst', eng: '#vse', vin: '#vvin', tit: '#vt', reg: '#vr', agn: '#vag'}, PUR = {}, PIN = DLR ? {} : {ppr: 1, pdt: 1};
      const pinK = k => !!(HOST && ed && PIN[k] && P[k]) && !val(PID[k]);
      const unOff = () => !DLR && !unitOf(g('#vn') ? g('#vn').value : r.name);
      const purEval = () => { for (const k in PID) PUR[k] = !!P[k] && (HOST && ed ? pinK(k) || cur === k : cur === k); if (PUR.unt && unOff()) PUR.unt = false; };
      const oafter = () => b.querySelectorAll('.onelist').forEach(l => { let prev = null; [...l.children].forEach(e => { if (e.hidden || e.classList.contains('mghost')) return; e.classList.toggle('oafter', !!prev && e.classList.contains('onep') && prev.classList.contains('onep') && !!PID[e.dataset.k] && !!PID[prev.dataset.k]);
        if (e.classList.contains('onechips')) e.classList.toggle('pbox', !!prev && (prev.classList.contains('onep') || prev.classList.contains('onerow')) && !!PID[prev.dataset.k]); prev = e; }); });
      const agBox = g('#vag'), ag0 = typeof r.again === 'string' ? r.again : ''; let agAll = false, agK = '', agL = [], agV = ag0;
      const agCur = () => { const nm = g('#vn') ? g('#vn').value : r.name || '', vb = g('#vb') ? g('#vb').value : r.bought || '', mt = DLR && g('#vsm') ? parseAmt(g('#vsm').value) : null;
        return {id: v.id, name: nm, dlr: DLR, ext: agColorKey(agNamed(ext.pts(), ext(), [EXT_COLORS], nm.toLowerCase())), int: agColorKey(agNamed(int.pts(), int(), [INT_COLORS, EXT_COLORS], nm.toLowerCase())),
          trn: agKey(g('#vst') ? g('#vst').value : ''), mi: mt == null ? null : Math.round(mt / 100), bought: ISO_RE.test(vb) ? vb : '', vin: agVinOf(g('#vvin') ? g('#vvin').value : r.vin)}; };
      const agFill = () => { if (!agBox) return [];
        const c = agCur(), nk = agKey(c.name), list = agCands(c, agAll), have = new Set(list.map(x => x.id)), vs = (S.g && S.g.vehicles) || [];
        const keep = [...new Set([agV, ag0])].filter(id => id && !have.has(id)).map(id => vs.find(x => x.id === id)).filter(Boolean), all = [...keep, ...list];
        const t = all.map(x => [x.id, agText(x, nk)]), k = JSON.stringify(t);
        const fresh = k !== agK; if (fresh) { agK = k; agBox.innerHTML = '<option value="">none</option>' + t.map(([id, w]) => `<option value="${esc(id)}">${esc(w)}</option>`).join(''); }
        const want = all.some(x => x.id === agV) ? agV : ''; if (fresh || agBox.value !== want) { agBox.value = want; if (agBox._show) agBox._show(); }
        return agL = list; };
      const agStale = () => { const id = agBox ? agV : '', x = id && ((S.g && S.g.vehicles) || []).find(y => y.id === id); return !!x && x.status !== 'sold'; };
      if (agBox) { agSel = () => agV; agReset = id => { agV = id; agK = ''; sync(); };
        const nm = g('#vn'), vb = g('#vb'), vv = g('#vvin'); if (nm) nm.addEventListener('input', () => sync()); if (vv) vv.addEventListener('input', () => sync()); if (vb) vb.addEventListener('change', () => sync());
        agBox.addEventListener('change', () => { agV = agBox.value; sync(); autoSoon(); }); }
      const agFlip = () => { if (!agBox || (agAll ? cur === 'agn' || !!agV : !agCands(agCur(), true).length)) return; morph(() => { agAll = !agAll; agK = ''; }); };
      const sync = () => { if (!HOST && !pe.isConnected) return;
        agFill();
        for (const k in PID) { const r = chip(k); if (!P[k] || !r) continue; P[k].hidden = !PUR[k]; r.hidden = !!PUR[k]; r.classList.toggle('on', !!PUR[k]); }
        const c = {ext: ext(), wrp: swrp ? swrp() : '', int: int(), str: acc(), trm: strm(), whl: swh(), brk: sbk()}, has = Object.assign({ppr: val('#vpr'), pdt: val('#vb'), mil: val('#vsm'), unt: val('#vdun'), stk: val('#vdst'), lnk: val('#vdu'), trn: val('#vst'), eng: val('#vse'), cus: val('#vdxk') && val('#vdxv'), prv: val('#vvin') || val('#vt') || val('#vr'), vin: val('#vvin'), tit: val('#vt'), reg: val('#vr'), agn: !!agBox && !!agV}, c);
        if (!c.int && int && int.pts()) has.int = true; if (!c.whl && swh && swh.pts()) has.whl = true;
        const dotN = h => ([...EXT_COLORS, ...BRK_COLORS].find(x => x[1] === hex6(h)) || [])[0] || '';
        const says = {ext: ed ? (own() ? ext.pts() || hex6(ext()) : ext.pts() || dotN(ext())) : '', int: c.int || has.int ? int.pts() : '', str: c.str ? acc.pts() || dotN(c.str) : '', trm: c.trm ? strm.pts() || dotN(c.trm) : '', wrp: c.wrp ? swrp.pts() || dotN(c.wrp) : '', whl: c.whl ? (wh2() || whOut() ? wh2Name() : swh.pts() || dotN(c.whl)) : has.whl ? swh.pts() : '', brk: c.brk ? (pm => pm && dotN(c.brk) === pm[1] ? 'pccb · ' + pm[1] : sbk.pts() || dotN(c.brk))(DLR ? String((r.dealer || {}).brakes || '').match(/^pccb ([a-z]+)$/) : null) : '', ppr: txt('#vpr'), pdt: ISO_RE.test(txt('#vb')) ? dFmt(txt('#vb')) : '', mil: txt('#vsm') && KM ? txt('#vsm') + ' km' : txt('#vsm'), trn: txt('#vst').toLowerCase(), eng: txt('#vse').toLowerCase(), cus: txt('#vdxk') && txt('#vdxv') ? (txt('#vdxk') + ' · ' + txt('#vdxv')).toLowerCase() : '', unt: DLR ? txt('#vdun') : unitFit(txt('#vdun'), g('#vn') ? g('#vn').value : r.name) || txt('#vdun'), stk: txt('#vdst'), lnk: txt('#vdu').replace(/^https?:\/\/(www\.)?/i, '').split('/')[0].toLowerCase(),
          prv: [txt('#vvin'), txt('#vt')].filter(Boolean).map(x => '<span class="cap">*' + esc(x.toUpperCase().slice(-4)) + '</span>').concat(ISO_RE.test(txt('#vr')) ? [dFmt(txt('#vr'))] : []).join(' · '),
          vin: txt('#vvin') ? '<span class="cap">*' + esc(txt('#vvin').toUpperCase().slice(-4)) + '</span>' : '', tit: txt('#vt') ? '<span class="cap">*' + esc(txt('#vt').toUpperCase().slice(-4)) + '</span>' : '', reg: ISO_RE.test(txt('#vr')) ? dFmt(txt('#vr')) : '',
          agn: agBox && agV && agBox.value === agV ? (agBox.options[agBox.selectedIndex] || {}).text || '' : ''};
        for (const k in has) { const ch = chip(k); if (!ch) continue; const d = ch.querySelector('.orv i'); ch.classList.toggle('has', !!has[k]); d.hidden = !c[k]; if (c[k]) d.style.background = k === 'whl' && wh2() ? `linear-gradient(to right, ${c[k]} 50%, ${wh2()} 50%)` : k === 'int' && int2() ? `linear-gradient(to right, ${c[k]} 50%, ${int2()} 50%)` : k === 'ext' ? (t2 => t2 ? `linear-gradient(${t2[0]} 50%, ${t2[1]} 50%)` : c[k])(paintTwo({mk: colorMake, paint: c[k], paint2: ext2(), paintName: progStrip(ext.pts() || '', g('#vn') ? g('#vn').value : r.name)})) : c[k]; if (k === 'cus') { const h = has.cus ? cus2() : ''; d.hidden = !h; if (h) d.style.background = h; } if (k === 'whl') d.style.boxShadow = c[k] && whOut() ? `inset 0 0 0 1px ${whOut()}` : ''; const sm = ch.querySelector('small'); if (k === 'vin' || k === 'tit') sm.innerHTML = says[k] || (has[k] || cur === k ? '' : '+'); else if (k === 'prv') { sm.innerHTML = says[k] || (has[k] || cur === k ? '' : '+');
            prvFit(); } else sm.textContent = says[k] || (has[k] || cur === k ? '' : '+');
          const rmb = P[k] && P[k].querySelector('[data-r]'); if (rmb) rmb.hidden = !has[k]; }
        { const bd = chip('brk') && chip('brk').querySelector('.orv i'); if (bd && !bd.firstChild) { bd.classList.add('half'); bd.innerHTML = '<svg viewBox="0 0 8 16" width="8" height="16" aria-hidden="true"><path d="M8 0A8 8 0 0 0 8 16Z"/></svg>'; } }
        b.querySelectorAll('.onechips').forEach(pills => { let n = 0; pills.querySelectorAll('.pchip').forEach(x => { const k = x.dataset.pk, row = chip(k), isRow = !!has[k] || cur === k, off = (k === 'trm' && (!c.str || accKind !== 'stripes')) || (k === 'cus' && !!has.brk) || (k === 'brk' && DLR && !!has.cus) || (k === 'unt' && unOff()) || (k === 'agn' && !agL.length && !has.agn);
          if (row) row.hidden = !isRow || !!PUR[k] || off; x.hidden = isRow || off; if (!isRow && !off) n++; }); pills.hidden = !n; });
        for (const k in NB) { NB[k].box.hidden = !!(NB[k].el._slide && NB[k].el._slide.on()); NB[k].paint(); }
        { const w = P.ext && P.ext.querySelector('.wh2.ext2'); if (w) w.hidden = !paintTwoName(ext.pts()); }
        if (agBox) { const bad = agStale(), ch = chip('agn'); if (ch) ch.classList.toggle('agbad', bad); agBox.closest('.pdate').classList.toggle('bad', bad); }
        ext.flagPaint(); int.flagPaint();
        if (ext()) b.querySelectorAll('.hexrow.bad').forEach(x => x.classList.remove('bad'));
        b.querySelectorAll('.onelist .onep').forEach(pp => { const ph = pp.querySelector('.pick-h'), row = chip(pp.dataset.k), nm = row && row.firstElementChild;
          const on = !!(ph && nm && pp.dataset.k === cur && !pp.hidden && [...ph.querySelectorAll('.accx')].some(a => !a.hidden)); pp.classList.toggle('phrow', on);
          { const kb = ph && ph.querySelector('.pkb'); if (row) row.classList.toggle('vpk', on && !!kb && !kb.hidden); }
          if (!on || !ph) return;
          const op = ph.offsetParent || pp, o = op.getBoundingClientRect(), n = nm.getBoundingClientRect();
          ph.style.left = n.right - o.left + 12 + 'px'; ph.style.top = '';
          const rt = Math.max(...[...pp.children].filter(e => e !== ph && e.getClientRects().length).map(e => e.getBoundingClientRect().right)); if (isFinite(rt)) ph.style.right = o.right - rt + 2 + 'px';
          });
        if (HOST) { const pid = {ext: 'pext', wrp: 'pwrp', int: 'pint', str: 'pacc', trm: 'ptrm', whl: 'pswh', brk: 'psbk'}[cur], pk = pid && g('#' + pid), fk = pk && pk._slide && pk._slide.on() ? cur : '';
          HOST.classList.toggle('vfocus', !!fk && !DESK()); HOST.classList.toggle('vfd', false);
          b.querySelectorAll('.onerow, .onep').forEach(x => x.classList.toggle('vfk', !!fk && x.dataset.k === fk)); }
        oafter(); };
      const prvFit = () => { const ch = chip('prv'), sm = ch && ch.querySelector('small'); if (!sm || !sm.getClientRects().length) return; ch.classList.remove('short'); if (sm.scrollWidth > sm.clientWidth) ch.classList.add('short'); };
      if (chip('prv') && window.ResizeObserver) new ResizeObserver(prvFit).observe(chip('prv'));
      const akSync = () => { b.querySelectorAll('[data-ak]').forEach(x => { x.classList.toggle('on', x.dataset.ak === accKind); x.setAttribute('aria-pressed', x.dataset.ak === accKind); }); const row = chip('str'); if (row) row.firstElementChild.textContent = accKind; };
      b.querySelectorAll('[data-ak]').forEach(x => { x.onclick = () => { accKind = x.dataset.ak; akSync(); }; }); akSync();
      const tick = () => requestAnimationFrame(sync);
      [b, ...Object.values(P)].forEach(n => ['click', 'input', 'change', 'pointerup', 'keyup'].forEach(t => n.addEventListener(t, tick)));
      const twoUp = (el, at) => { at = at || el; const ci = at.querySelector('.custin'), hin = at.querySelector('.hexin'), sq = at.querySelector('.svbox'); if (!ci || !at.querySelector('.ptsrow')) return () => {};
        const nl = document.createElement('div'); nl.className = 'nlist'; nl.hidden = true; ci.append(nl);
        const draw = (q, m) => { const t = (q || '').trim().toLowerCase(), cur = el.dataset.pts || '', own = t === cur && ptsHue(el._names).some(p => p[0] === t), all = t.length > 1 && !own ? m : ptsHue(el._names); nl._m = all; nl.scrollTop = 0;
          nl.innerHTML = all.map((p, i) => `<button type="button" class="ptsopt${p[0] === cur ? ' on' : ''}" data-i="${i}"><i style="background:${ptsDot(p)}"></i>${esc(p[0])}</button>`).join('') || '<p class="ptsnone">not on our list. you can still name it</p>'; mid(); };
        const rows = sv => { const inner = sv - 2, k = 2 * Math.floor((inner / 37 - 1) / 2) + 1, odd = k > 0 && inner / k <= 37 * 7 / 5 ? k : 0;
          if (odd) { nl._n = odd; nl.style.setProperty('--nr', Math.ceil((inner + 1) / odd) + 'px'); return; }
          const n = Math.max(1, Math.round(inner / 42 - .5)); nl._n = n; nl.style.setProperty('--nr', Math.round(inner / (n + .5)) + 'px'); };
        const mid = () => { const on = nl.querySelector('.ptsopt.on'); if (!on || !nl.clientHeight) return; const top = nl.children[Math.max(0, +on.dataset.i - Math.floor((nl._n || 1) / 2))]; nl.scrollTop = top.offsetTop + (top.previousElementSibling ? 1 : 0); };
        nl.addEventListener('pointerdown', e => e.preventDefault());
        const walk = e => { if (!nl.isConnected) return document.removeEventListener('keydown', walk);
          if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || e.altKey || e.metaKey || e.ctrlKey || nl.hidden || !nl.getClientRects().length || dPop || !el._choose) return;
          const a = document.activeElement; if (a && a !== document.body && !at.contains(a)) return;
          const l = nl._m || [], on = nl.querySelector('.ptsopt.on'); if (!l.length) return; e.preventDefault();
          const i = on ? +on.dataset.i : -1, ni = i < 0 ? (e.key === 'ArrowDown' ? 0 : l.length - 1) : Math.max(0, Math.min(l.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)));
          if (ni === i) return; el._choose(l[ni]); if (on) on.classList.remove('on'); const nx = nl.children[ni]; if (nx) nx.classList.add('on'); nl.classList.add('kb'); mid(); };
        walkAdd(nl, walk);
        nl.addEventListener('pointermove', () => nl.classList.remove('kb'));
        nl.onclick = e => { const x = e.target.closest('.ptsopt'); if (!x || !el._choose) return; el._choose(nl._m[+x.dataset.i]); draw('', []); };
        const bk = el.querySelector('.pkb'), pkl = document.createElement('button'), svp = at.querySelector('.svpick'); pkl.type = 'button'; pkl.className = 'accx pkl'; pkl.hidden = true; if (bk) bk.before(pkl);
        const pin0 = at.querySelector('.ptsin'), ph0 = pin0 ? pin0.placeholder : '';
        const setL = (on, quiet) => { ci._swl = on; ci.classList.toggle('tk1l', on); nl.hidden = !on; pkl.textContent = on ? 'custom' : 'names'; if (pin0) pin0.placeholder = on ? 'search color' : 'name your own'; if (on) { if (!nl.firstChild) draw('', []); mid(); }
          if (!quiet && !(SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches)) (on ? nl : svp).animate([{opacity: 0}, {opacity: 1}], {duration: VEH_MS, easing: EASE}); };
        pkl.onclick = e => { e.stopPropagation(); setL(!ci._swl); };
        const swFit = (w, shrink) => { let h = Math.min(SV_MAX, w - 42.5);
          const cs = el.querySelector('.cswatch'), ch = cs && cs.hidden, aa = HOST && HOST.contains(el) ? ci.closest('.onep').querySelector('.accadd') : null, ah = aa && aa.hidden; if (cs) cs.hidden = true; if (aa) aa.hidden = true;
          ci.classList.add('tk1'); ci.classList.remove('tk1l'); nl.hidden = true; ci.style.setProperty('--sv', h + 'px');
          const inl = sheet.classList.contains('inl') && sheet.contains(el); let over = 0;
          const apx = inl ? (ap => ap && ap.classList.contains('pkopen') ? parseFloat(getComputedStyle(ap).marginBottom) - 12 : 0)(el.closest('.onep.addp')) : 0;
          if (inl) over = inlOver(sheet.offsetHeight - apx);
          else if (HOST && HOST.contains(el)) { const pp = ci.closest('.onep'), row = pp && chip(pp.dataset.k); const mg = e => { if (!e) return 0; const c = getComputedStyle(e); return e.getBoundingClientRect().height + (parseFloat(c.marginTop) || 0) + (parseFloat(c.marginBottom) || 0); }; if (pp) over = mg(pp) + mg(row) + SW_PAD - HOST.clientHeight; }
          if (over > 0) { h = Math.max(SW_MIN, h - over); ci.style.setProperty('--sv', h + 'px'); }
          { const hx = at.querySelector('.hexrow'); if (hx && hx.getClientRects().length && svp.getClientRects().length) ci._hx = svp.getBoundingClientRect().top - hx.getBoundingClientRect().top; }
          const hl = h + (ci._hx || 0); ci.style.setProperty('--svl', hl + 'px');
          const fh = inl ? sheet.offsetHeight - apx : 0;
          if (cs) cs.hidden = ch; if (aa) aa.hidden = ah;
          if (inl && shrink) inlPlace(fh);
          ci.style.setProperty('--sqw', Math.floor(w - 67.5) + 'px');
          rows(hl); if (!nl.firstChild) draw('', []);
          setL(ci._swl == null ? !(el.dataset.v && !el.dataset.pts && !el.querySelector('.cs.on:not(.add)')) : ci._swl, true);
          el._list = Object.assign((q, m) => { if (ci._swl) draw(q, m); return true; }, {on: () => true}); };
        return shrink => { const w = ci.getBoundingClientRect().width; let sv = Math.min(SV_MAX, (w - 79) / 2);
          const two = ONE_LINE.matches && sv >= SV_MIN;
          el._sw = !two; if (!two) { ci.classList.remove('two'); swFit(w, shrink); return; } ci.classList.remove('tk1', 'tk1l'); if (pin0) pin0.placeholder = ph0;
          if (two && shrink && sheet.classList.contains('inl') && sheet.contains(el)) {
            const nav = document.querySelector('nav'), gs = main.querySelector('.gbar .gsum'), over = sheet.getBoundingClientRect().bottom - (nav.getBoundingClientRect().top - (gs ? sheet.getBoundingClientRect().top - gs.getBoundingClientRect().bottom : 0));
            if (over > 0) sv = Math.max(SV_MIN, sq.getBoundingClientRect().width + 25 - over); else return; }
          ci.classList.toggle('two', two); nl.hidden = !two; el._list = two ? Object.assign((q, m) => { draw(q, m); return true; }, {on: () => true}) : null;
          if (two) { ci.style.setProperty('--sv', sv + 'px'); hin.placeholder = 'hex'; rows(sv); if (!nl.firstChild) draw('', []); mid(); } }; };
      const SW_MIN = 128, SW_PAD = 9;
      const SV_MAX = 318, SV_MIN = 168;
      const fitExt = null;
      if (fitExt && window.ResizeObserver) { const ci0 = cust.querySelector('.custin'); let w0 = -1; if (ci0) new ResizeObserver(() => { const w = ci0.getBoundingClientRect().width; if (w > 0 && Math.abs(w - w0) > .5 && cur === 'ext') { w0 = w; fitExt(); } }).observe(ci0); }
      const showP = k => ptsSlide(P[k], 0, true), hideP = k => ptsSlide(P[k], P[k].getBoundingClientRect().height, false);
      const morph = fn => {
        const still = SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches; if (still) { fn(); return; }
        const root = HOST || b, items = () => [...root.querySelectorAll(':scope > *:not(.onelist), .onelist > *')].filter(e => !e.classList.contains('mghost'));
        const before = new Map(); items().forEach(e => { if (e.getClientRects().length) before.set(e, e.getBoundingClientRect()); });
        const pills0 = new Set([...root.querySelectorAll('.onechips > .pchip')].filter(x => x.getClientRects().length));
        const snap = new Map(); before.forEach((r, e) => snap.set(e, e.cloneNode(true)));
        const ca = SITE.cardanim; SITE.cardanim = false; try { fn(); sync(); } finally { SITE.cardanim = ca; }
        const rr = root.getBoundingClientRect(), st = root.scrollTop; if (getComputedStyle(root).position === 'static') root.style.position = 'relative';
        const T = `${VEH_MS}ms ${VEH_EASE}`, after = new Set();
        items().forEach(e => { if (!e.getClientRects().length) return; after.add(e); const r1 = e.getBoundingClientRect(), r0 = before.get(e);
          if (!r0) { e.animate([{opacity: 0}, {opacity: 1}], {duration: VEH_MS, easing: EASE}); return; }
          const dy = r0.top - r1.top; if (Math.abs(dy) > .5) e.animate([{transform: `translateY(${dy}px)`}, {transform: 'none'}], {duration: VEH_MS, easing: VEH_EASE}); });
        root.querySelectorAll('.onechips > .pchip').forEach(x => { if (x.getClientRects().length && !pills0.has(x)) x.animate([{opacity: 0}, {opacity: 1}], {duration: VEH_MS, easing: EASE}); });
        let wrap = null; const holder = e => { if (e.parentElement === root || !e.parentElement) return root;
          if (!wrap) { wrap = document.createElement('div'); wrap.className = e.parentElement.className + ' mghost'; Object.assign(wrap.style, {position: 'absolute', left: '0', top: '0', width: root.clientWidth + 'px', height: '0', margin: '0', padding: '0', pointerEvents: 'none', overflow: 'visible', zIndex: 0}); root.append(wrap);
            setTimeout(() => wrap.remove(), VEH_MS + 50); } return wrap; };
        before.forEach((r0, e) => { if (after.has(e)) return;
          const gh = snap.get(e); gh.classList.add('mghost'); gh.removeAttribute('id'); gh.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')); gh.hidden = false;
          Object.assign(gh.style, {position: 'absolute', left: r0.left - rr.left + 'px', top: r0.top - rr.top + st + 'px', width: r0.width + 'px', height: r0.height + 'px', margin: '0', pointerEvents: 'none', overflow: 'hidden', zIndex: 0});
          holder(e).append(gh); gh.animate([{opacity: 1}, {opacity: 0}], {duration: VEH_MS, easing: EASE, fill: 'forwards'}).onfinish = () => gh.remove(); });
      };
      const open = (k, quiet, still) => morph(() => open0(k, quiet, still));
      const ROWCAL = k => (k === 'reg' || k === 'pdt' || k === 'agn') && !!P[k] && !!P[k].querySelector('.dbtn'); let calBusy = false;
      const rowCal = k => { const d = P[k].querySelector('.dbtn'); d._at = null; d._shut = () => { if (!calBusy && cur === k) morph(() => open0(k, true, true)); };
        requestAnimationFrame(() => requestAnimationFrame(() => { if (cur === k && d.isConnected && d.getAttribute('aria-expanded') !== 'true') d.click(); })); };
      const open0 = (k, quiet, still) => { let kbPut = null; const was = cur; cur = was === k ? '' : k; calBusy = true; dClose(); calBusy = false;
        if (was) { if (!PID[was] && !ROWCAL(was)) hideP(was); chip(was).classList.remove('on'); chip(was).setAttribute('aria-expanded', 'false'); }
        { const pid = {ext: 'pext', wrp: 'pwrp', int: 'pint', str: 'pacc', trm: 'ptrm', whl: 'pswh', brk: 'psbk'}[cur], el = pid ? g('#' + pid) : null, ad = el && el.querySelector('.cs.add:not(.pcadd)');
          if (el && el._slide && !el._slide.on() && ad && ad.classList.contains('on')) { const ca = SITE.cardanim; SITE.cardanim = false; P[cur].hidden = false; try { el._slide(true); } finally { P[cur].hidden = true; SITE.cardanim = ca; } } }
        purEval();
        if (cur) { const rc = ROWCAL(cur); if (!PID[cur] && !rc && P[cur].hidden) showP(cur); chip(cur).classList.toggle('on', !rc); chip(cur).setAttribute('aria-expanded', 'true'); }
        if (cur === 'pdt') { const c = P.pdt.querySelector('.dinl'); if (c && c._lock) c._lock(); }
        const f = {ppr: '#vpr', mil: '#vsm', unt: '#vdun', stk: '#vdst', lnk: '#vdu', trn: '#vst', eng: '#vse', cus: '#vdxk', vin: '#vvin', tit: '#vt'}[cur]; if (f && !quiet) { const put = () => { const e = g(f); if (!e || cur !== k || document.activeElement === e) return; e.focus({preventScroll: DESK()}); try { const n = e.value.length; e.setSelectionRange(n, n); } catch (x) {}
            if (!DESK()) setTimeout(() => { const vv = window.visualViewport; if (!vv || cur !== k || document.activeElement !== e) return; const r = e.getBoundingClientRect(); if (r.bottom > vv.offsetTop + vv.height || r.top < vv.offsetTop) e.scrollIntoView({block: 'center', behavior: 'smooth'}); }, 450); }; kbPut = put; setTimeout(put, 60); }
        if (cur && !still && !ROWCAL(cur)) setTimeout(() => { if (cur !== k || !P[k].isConnected) return; if (!HOST) { P[k].scrollIntoView({block: 'nearest', behavior: 'smooth'}); return; }
          const over = P[k].getBoundingClientRect().bottom - HOST.getBoundingClientRect().bottom; if (over > 0) HOST.scrollBy({top: over, behavior: 'smooth'}); }, VEH_MS + 20);
        if (cur) sec = secOf(cur);
        sync(); secSync();
        if (kbPut) kbPut();
        if (cur && ROWCAL(cur)) rowCal(cur);
        if (was) autoSoon(); };
      const secOf = k => ['ext', 'wrp', 'int', 'str', 'trm', 'whl', 'brk', 'cus', 'trn', 'eng', ...(DLR ? [] : ['unt'])].includes(k) ? 'spec' : 'details'; let sec = '';
      const secSync = () => { if (!HOST || !ed) return; const hs = [...b.querySelectorAll('.pgh.oneh[data-sec]')];
        const apply = s => hs.forEach((h, i) => { const shut = !!s && h.dataset.sec !== s, l = h.nextElementSibling; h.classList.toggle('shut', shut); h.classList.toggle('shutlast', shut && i === hs.length - 1); h.setAttribute('aria-expanded', !shut); if (l && l.classList.contains('onelist')) l.hidden = shut; });
        let s = sec; apply(''); const card = HOST.closest('.card.veh'), room = card && typeof vedRoom === 'function' ? vedRoom(card) : 0;
        if (room) s = HOST.scrollHeight <= room + .5 ? '' : s || 'spec';
        apply(s); };
      if (HOST && ed) HOST._secFit = secSync;
      if (HOST && ed) b.querySelectorAll('.pgh.oneh[data-sec]').forEach(h => { const go = () => { if (!h.classList.contains('shut')) { if (h.dataset.sec === 'details') agFlip(); return; } morph(() => { if (cur) open0(cur, true, true); sec = h.dataset.sec; secSync(); }); };
        h.onclick = go; h.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }; });
      b.querySelectorAll('.onerow').forEach(x => { x.onclick = () => open(x.dataset.k); });
      b.querySelectorAll('.onechips .pchip').forEach(x => { const k = x.dataset.pk, go = () => open(k); x.onclick = ['vin', 'tit', 'reg'].includes(k) ? keyAsk(go) : go; });
      { const w = P.whl ? P.whl.querySelector('.wh2') : null; if (w) { const chips = w.querySelector('.wh2chips'), rowOf = x => w.querySelector(`.wh2row[data-x="${x}"]`), val = x => { const r = rowOf(x); return !r.hidden && swh() ? r.dataset.v || '' : ''; };
        wh2 = () => val('2');
        { const pk = P.whl.querySelector('#pswh'); if (pk) pk._two = h => { const r2 = rowOf('2'); morph(() => { r2.hidden = false; set('2', h); r2.querySelector('.whin input').value = whNamed(h) || h; pills(); sync(); }); autoSoon(); }; }
        const dn = h => (EXT_COLORS.find(c => c[1] === hex6(h)) || [])[0] || whNamed(hex6(h)); wh2Name = () => { const t = (swh.pts() || '').toLowerCase(), ns = [swh(), wh2(), whOut()].filter(Boolean).map(dn).filter(Boolean), auto = [1, 2, 3].map(n => ns.slice(0, n).join('/'));
          return t && !auto.includes(t) ? t : ns.join('/'); };
        const set = (x, h) => { const r = rowOf(x); r.dataset.v = h; r.querySelector('.whsw').style.background = h || ''; };
        const pills = () => { let n = 0; chips.querySelectorAll('.pchip').forEach(c => { c.hidden = !rowOf(c.dataset.x).hidden; if (!c.hidden) n++; }); chips.hidden = !n; };
        chips.onclick = e => { const c = e.target.closest('.pchip'); if (c) morph(() => { rowOf(c.dataset.x).hidden = false; pills(); }); };
        w.querySelectorAll('.wh2row').forEach(r => { const x = r.dataset.x;
          r.querySelector('.whxrm').onclick = e => { e.preventDefault(); const auto = [swh(), wh2(), whOut()].filter(Boolean).map(dn).filter(Boolean).join('/');
            morph(() => { if ((swh.pts() || '').toLowerCase() === auto && NB.whl) NB.whl.clear(); set(x, ''); r.hidden = true; pills(); sync(); }); autoSoon(); };
          const inp = r.querySelector('.whin input'), m = r.querySelector('.whm'), all = [...wheelPts(), ...P911];
          inp.oninput = () => { const t = inp.value.trim().toLowerCase(), h = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/.test(t) ? hex6(t[0] === '#' ? t : '#' + t) : '';
            if (h) { m.hidden = true; m.innerHTML = ''; set(x, h); sync(); autoSoon(); return; }
            const seen = new Set(), hits = t.length < 2 ? [] : [...all.filter(c => c[0].startsWith(t)), ...all.filter(c => c[0].includes(t))].filter(c => !seen.has(c[0]) && seen.add(c[0])).slice(0, 6);
            m.innerHTML = hits.map(c => `<button type="button" class="pchip" data-c="${hex6(c[1])}" data-n="${esc(c[0])}"><i style="background:${hex6(c[1])}"></i>${esc(c[0])}</button>`).join(''); m.hidden = !hits.length; };
          m.onclick = e => { const c = e.target.closest('.pchip'); if (!c) return; inp.value = c.dataset.n; m.hidden = true; m.innerHTML = ''; set(x, c.dataset.c); sync(); autoSoon(); };
          r.querySelector('.whxrm').addEventListener('click', () => { inp.value = ''; m.hidden = true; m.innerHTML = ''; }); }); } }
      { const second = (w, on, pool) => { if (!w) return () => ''; const chips = w.querySelector('.wh2chips'), row = w.querySelector('.wh2row'), inp = row.querySelector('.whin input'), m = row.querySelector('.whm');
          const set = h => { row.dataset.v = h; row.querySelector('.whsw').style.background = h || ''; }, pills = () => { chips.hidden = !row.hidden; chips.querySelector('.pchip').hidden = !row.hidden; };
          chips.onclick = e => { if (e.target.closest('.pchip')) morph(() => { row.hidden = false; pills(); }); };
          row.querySelector('.whxrm').onclick = e => { e.preventDefault(); morph(() => { set(''); row.hidden = true; inp.value = ''; m.hidden = true; m.innerHTML = ''; pills(); sync(); }); autoSoon(); };
          inp.oninput = () => { const t = inp.value.trim().toLowerCase(), h = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/.test(t) ? hex6(t[0] === '#' ? t : '#' + t) : '';
            if (h) { m.hidden = true; m.innerHTML = ''; set(h); sync(); autoSoon(); return; }
            const all = pool(), seen = new Set(), hits = t.length < 2 ? [] : [...all.filter(c => c[0].startsWith(t)), ...all.filter(c => c[0].includes(t))].filter(c => hex6(c[1]) && !seen.has(c[0]) && seen.add(c[0])).slice(0, 6);
            m.innerHTML = hits.map(c => `<button type="button" class="pchip" data-c="${hex6(c[1])}" data-n="${esc(c[0])}"><i style="background:${hex6(c[1])}"></i>${esc(c[0])}</button>`).join(''); m.hidden = !hits.length; };
          m.onclick = e => { const c = e.target.closest('.pchip'); if (!c) return; inp.value = c.dataset.n; m.hidden = true; m.innerHTML = ''; set(c.dataset.c); sync(); autoSoon(); };
          return () => !row.hidden && on() ? row.dataset.v || '' : ''; };
        int2 = second(P.int && P.int.querySelector('.wh2'), () => !!int(), () => [...intAll(), ...INT_COLORS, ...ptsAll(), ...EXT_COLORS]);
        cus2 = second(P.cus && P.cus.querySelector('.wh2'), () => !!(g('#vdxk') && g('#vdxk').value.trim() && g('#vdxv').value.trim()), () => [...ptsAll(), ...EXT_COLORS, ...intAll()]);
        ext2 = second(P.ext && P.ext.querySelector('.wh2.ext2'), () => !!ext() && !!paintTwoName(ext.pts()), () => [...ptsAll(), ...EXT_COLORS]); }
      if (HOST && ed && DLR) { const k = {wheels: 'whl', brakes: 'brk', interior: 'int', transmission: 'trn', miles: 'mil', paint: 'ext'}[((r.dealer || {}).needs || [])[0]];
        if (k && P[k]) { open(k, !DESK(), !DESK()); requestAnimationFrame(() => { if (cur === k) sync(); }); setTimeout(() => { if (cur === k) sync(); }, VEH_MS + 60); }
        else morph(() => { sec = 'spec'; secSync(); }); }
      if (HOST && ed && (pinK('ppr') || pinK('pdt'))) { if (pinK('ppr')) open('ppr', !DESK(), !AUTO); else morph(() => { sec = 'details'; purEval(); secSync(); }); }
      { const lk = g('#vdu'); if (lk) { const lb = lk.closest('.pdate') || lk; lk.addEventListener('change', () => lb.classList.toggle('bad', !!lk.value.trim() && !webOk(lk.value))); lk.addEventListener('input', () => lb.classList.remove('bad')); } }
      if (HOST && ed) [['mil', '#vsm'], ['unt', '#vdun'], ['stk', '#vdst'], ['lnk', '#vdu'], ['trn', '#vst'], ['eng', '#vse'], ['cus', '#vdxv'], ['vin', '#vvin'], ['tit', '#vt']].forEach(([k, id]) => { const e = g(id); if (e) e.addEventListener('keydown', ev => { if (ev.key !== 'Enter' || ev.isComposing) return; ev.preventDefault(); e.blur(); if (cur === k) open(k, true, true); }); });
      { const vb = g('#vb'); if (vb && HOST && ed) { const fold = () => morph(() => { if (cur === 'pdt' || (cur === 'ppr' && val('#vpr'))) open0(cur, true, true); else { purEval(); sync(); } });
        const own = () => !!(P.pdt && P.pdt.querySelector('.dbtn'));
        vb.addEventListener('change', () => { if (val('#vb') && (own() || val('#vpr'))) fold(); });
        vb.addEventListener('blur', () => { if (!own() && val('#vb') && (PUR.pdt || cur === 'pdt')) fold(); }); } }
      { const pr = g('#vpr'); if (pr && HOST && ed) pr.addEventListener('keydown', e => { if (e.key !== 'Tab' || e.shiftKey || !P.pdt) return;
        const cal = () => { const d = P.pdt.querySelector('.dbtn'); if (d && d.getClientRects().length) { d.focus({preventScroll: true}); if (d.getAttribute('aria-expanded') !== 'true') d.click(); } };
        if (!P.pdt.hidden) { if (!P.pdt.querySelector('.dbtn')) return; e.preventDefault(); cal(); }
        else if (chip('pdt') && !chip('pdt').hidden && g('#vb')) { e.preventDefault(); open('pdt', true); setTimeout(cal, 60); } }); }
      { const pr = g('#vpr'); if (pr && HOST && ed) pr.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); pr.blur(); morph(() => { if (cur === 'ppr') open0('ppr', true, true); else purEval(); }); }); }
      walkPrune();
      ['pext', 'pwrp', 'pacc', 'ptrm', 'pint', 'pswh', 'psbk'].filter(id => g('#' + id)).forEach(id => { const el = g('#' + id), s = el.querySelector('.cswatch'), c = el.querySelector('.cust'), bk = el.querySelector('.pkb'); let adv = false;
        const fit = twoUp(el);
        const go = show => { if (show === adv) return; adv = show; bk.hidden = !show;
          { const ap = el.closest('.onep.addp'); if (ap) ap.classList.toggle('pkopen', show); }
          if (show) { const sh = s.hidden; c.hidden = false; fit();
            if (id === 'pext') { s.hidden = true; fit(true); s.hidden = sh; }
            c.hidden = true; }
          { const kl = el.querySelector('.pkl'); if (kl) kl.hidden = !show || !el._sw; }
          if (!show && sheet.classList.contains('inl') && sheet.contains(el)) setTimeout(() => inlPlace(), Math.max(INL_FADE, VEH_MS) + 60);
          { const out = show ? s : c, inn = show ? c : s, h0 = out.getBoundingClientRect().height;
            const still = SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
            let gh = null;
            if (!still && h0 && out.getClientRects().length) { const op = out.parentElement, pos0 = op.style.position; op.style.position = 'relative'; const orr = op.getBoundingClientRect(), r = out.getBoundingClientRect(); gh = out.cloneNode(true);
              gh.removeAttribute('id'); gh.querySelectorAll('[id]').forEach(x => x.removeAttribute('id'));
              setTimeout(() => { if (!op.querySelector(':scope > [style*="absolute"]')) op.style.position = pos0; }, Math.max(INL_FADE, VEH_MS) + 60);
              Object.assign(gh.style, {position: 'absolute', left: r.left - orr.left - op.clientLeft + 'px', top: r.top - orr.top - op.clientTop + 'px', width: r.width + 'px', height: r.height + 'px', margin: 0, zIndex: 5, pointerEvents: 'none'});
              out.after(gh); const l0 = out.querySelector('.nlist'), l1 = gh.querySelector('.nlist'); if (l0 && l1) l1.scrollTop = l0.scrollTop;
              gh.animate([{opacity: 1}, {opacity: 0}], {duration: INL_FADE, easing: EASE, fill: 'forwards'}).onfinish = () => gh.remove(); }
            out.hidden = true;
            if (!still && !show) { clearTimeout(inn._swap); inn.hidden = false; inn.style.height = 'auto'; const h1 = inn.getBoundingClientRect().height; inn.style.height = '';
              inn.style.alignContent = 'start'; ptsSlide(inn, h0, true); if (h0 >= h1) inn.style.overflowY = 'visible'; inn.animate([{opacity: 0}, {opacity: 1}], {duration: VEH_MS, easing: 'cubic-bezier(.45,0,.25,1)'});
              inn._swap = setTimeout(() => { inn.style.alignContent = ''; }, VEH_MS + 80);
              if (gh) { gh.style.overflow = 'hidden'; gh.animate([{height: h0 + 'px'}, {height: h1 + 'px'}], {duration: VEH_MS, easing: VEH_EASE, fill: 'forwards'}); } }
            else { clearTimeout(inn._swap); ptsSlide(inn, h0, true); if (!still) inn.animate([{opacity: 0}, {opacity: 1}], {duration: VEH_MS, easing: 'cubic-bezier(.45,0,.25,1)'}); } }
          if (show && id === 'pext') setTimeout(() => { if (adv) fit(true); }, VEH_MS + 40);
          if (show && id === 'pext' && DESK()) { const nb = c.querySelector('.ptsin'); if (nb) { nb.focus({preventScroll: true}); nb.setSelectionRange(nb.value.length, nb.value.length); } }
          if (show && HOST) setTimeout(() => { const over = c.getBoundingClientRect().bottom - HOST.getBoundingClientRect().bottom; if (adv && over > 0) HOST.scrollBy({top: over, behavior: 'smooth'}); }, VEH_MS + 20); };
        el._slide = Object.assign(go, {on: () => adv}); bk.onclick = e => { e.preventDefault(); go(false); }; });
      [['int', 'pint', int, INT_COLORS], ['str', 'pacc', acc, EXT_COLORS], ['trm', 'ptrm', strm, EXT_COLORS], ['wrp', 'pwrp', swrp, EXT_COLORS], ['whl', 'pswh', swh, EXT_COLORS], ['brk', 'psbk', sbk, BRK_COLORS]].forEach(([k, id, pkr, dots]) => { const el = g('#' + id); if (!el || !pkr) return;
        if (k === 'brk') { const sw = el.querySelector('.cswatch'), ds = sw ? [...sw.querySelectorAll('.cs:not(.add)')] : [], add0 = sw && sw.querySelector('.cs.add'); if (ds[1] && add0 && !sw.querySelector('.csdiv')) {
          ds[0].insertAdjacentHTML('afterend', '<i class="csdiv" aria-hidden="true"></i>'); ds[1].insertAdjacentHTML('afterend', '<i class="csdiv" aria-hidden="true"></i>');
          ds.slice(2).concat(add0).forEach(d => d.classList.add('brk2')); ds.slice(0, 2).forEach(d => d.classList.add('brk0'));
          sw.insertAdjacentHTML('beforeend', `<small class="csl" aria-hidden="true">${esc(ds[0].title)}</small><small class="csl csl2" aria-hidden="true">${esc(ds[1].title)}</small>`);
          const vn = g('#vn'), own = () => el.classList.toggle('nopc', !!carMake(vn ? vn.value : r.name) && !sw.querySelector('.brk0.on')); own(); if (vn) vn.addEventListener('input', own); } }
        const what = {int: intWord((g('#vn') || {}).value, r.state, r.plate_style), str: 'accent', trm: 'stripe trim', wrp: 'wrap', whl: 'wheels', brk: 'brakes'}[k] + ' name', dot = h => dots.find(c => c[1] === h), box = document.createElement('div'); box.className = 'ptsbox dotn';
        box.innerHTML = `<input class="ptsin" placeholder="" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="60" aria-label="${what}">${k === 'int' || k === 'str' ? `<button type="button" class="ptsp ptsflag" hidden aria-label="${esc(k === 'int' ? iW : aW)}"${(k === 'int' ? iW0 : aW0) ? '' : ' data-sug="1"'}><b>${esc(k === 'int' ? iW : aW)}</b></button>` : ''}`;
        el.querySelector('.cswatch').after(box);
        const inp = box.firstChild, old = pkr.pts, val = () => inp.value.trim().toLowerCase(), basic = () => !el._slide.on() && !!dot(pkr());
        const paint = () => pkr.flagPaint();
        const fin = () => { if (!basic()) return; if (!val()) inp.value = dot(pkr())[0]; paint(); sync(); if (cur === k) open(k); };
        { const d = dot(pkr()); if (d) inp.value = old() || d[0]; else if (!pkr() && old()) inp.value = old(); }
        { const fb = box.querySelector('.ptsflag'); if (fb) pkr.flagBtn(fb, () => basic() && val().length > 1); }
        el.querySelectorAll('.cswatch .cs[title]').forEach(x => x.removeAttribute('title'));
        el.querySelector('.cswatch').addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const x = e.target.closest('.cs:not(.add)'), d = x && dot(x.dataset.c); if (!d || inp.value) return; inp.placeholder = d[0]; inp.classList.add('dnh'); });
        el.querySelector('.cswatch').addEventListener('pointerout', e => { const x = e.target.closest('.cs:not(.add)'); if (x && !x.contains(e.relatedTarget)) inp.classList.remove('dnh'); });
        el.querySelector('.cswatch').addEventListener('click', e => { const x = e.target.closest('.cs:not(.add)'), d = x && dot(x.dataset.c); if (!d) return;
          inp.classList.remove('dnh'); if (!inp.value || inp.classList.contains('dnfresh')) { inp.classList.add('dnfresh'); inp.getBoundingClientRect(); requestAnimationFrame(() => requestAnimationFrame(() => inp.classList.remove('dnfresh'))); }
          inp.value = d[0]; paint();
          if (DESK()) { inp.focus({preventScroll: true}); inp.setSelectionRange(inp.value.length, inp.value.length); } });
        const sug = document.createElement('div'); sug.className = 'pchips whm dotsug'; sug.hidden = true; box.after(sug);
        const pool = () => k === 'int' ? intAll() : k === 'whl' ? wheelPts() : ptsAll();
        const offer = () => { const t = val(), hits = t.length < 2 || dots.some(c => c[0] === t) ? [] : ptsMatch(t, false, pool());
          sug.innerHTML = hits.map(c => `<button type="button" class="pchip" data-c="${hex6(c[1])}" data-c2="${c[2] ? hex6(c[2]) : ''}" data-n="${esc(c[0])}"><i style="background:${c[2] ? `linear-gradient(to right, ${hex6(c[1])} 50%, ${hex6(c[2])} 50%)` : hex6(c[1])}"></i>${esc(c[0])}</button>`).join(''); sug.hidden = !hits.length; };
        sug.addEventListener('pointerdown', e => e.preventDefault());
        sug.onclick = e => { const c = e.target.closest('.pchip'); if (!c) return; const n = c.dataset.n, h = c.dataset.c; sug.hidden = true; sug.innerHTML = '';
          morph(() => { if (el._choose) el._choose(c.dataset.c2 ? [n, h, c.dataset.c2] : [n, h]); inp.value = n; paint(); sync(); }); autoSoon(); };
        inp.addEventListener('input', () => { paint(); offer(); }); inp.addEventListener('blur', () => setTimeout(() => { sug.hidden = true; }, 150));
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const f = sug.querySelector('.pchip'); if (f && !sug.hidden) f.click(); else fin(); } });
        pkr.pts = () => basic() ? val() || dot(pkr())[0] : old();
        NB[k] = {el, box, paint, clear(){ inp.value = ''; paint(); }}; });
      [['ext', ed ? pe : null, ext], ['int', g('#pint'), int], ['str', g('#pacc'), acc], ['trm', g('#ptrm'), strm], ['wrp', g('#pwrp'), swrp], ['whl', g('#pswh'), swh], ['brk', g('#psbk'), sbk]].forEach(([k, el, pkr]) => { if (!el || !pkr || !pkr.named) return;
        el._row = {save: () => { sync(); if (cur === k) open(k); }}; pkr.named(); });
      const pk = {str: acc, trm: strm, wrp: swrp, int, whl: swh, brk: sbk};
      b.querySelectorAll('.onep [data-r]').forEach(x => { x.onclick = e => { e.preventDefault(); const k = x.dataset.r; morph(() => { pk[k].clear(); if (NB[k]) NB[k].clear(); if (cur === k) open0(k); }); autoSoon(); }; });
      pe._flagChange = () => { sync(); autoSoon(); }; if (g('#pint')) g('#pint')._flagChange = pe._flagChange; if (g('#pacc')) g('#pacc')._flagChange = pe._flagChange;
      noExt = () => { if (pe._slide && pe._slide.on()) (P.ext || pe).querySelector('.hexrow').classList.add('bad'); else { pe.classList.add('bad'); pe.scrollIntoView({block: 'center', behavior: 'smooth'}); } };
      sync();
    }
    if (g('#vsp')) commaInput(g('#vsp'), '$');
    if (!ONE && ed && g('#vpr') && !g('#vpr').value && matchMedia('(hover: hover) and (pointer: fine)').matches) setTimeout(() => g('#vpr').focus(), 250);
    g('#vn').oninput = () => g('#vn').classList.remove('bad');
    { const vn = g('#vn'), TRY = ['year make model (2009 porsche 911 turbo)', 'year make model (1988 bmw m3)', '1988 bmw m3'];
      const fit = () => { const cs = getComputedStyle(vn), room = vn.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); if (!(room > 0)) return;
        const m = document.createElement('span'); Object.assign(m.style, {position: 'absolute', visibility: 'hidden', whiteSpace: 'pre', font: cs.font, letterSpacing: cs.letterSpacing}); document.body.append(m);
        const ph = TRY.find(t => { m.textContent = t; return m.getBoundingClientRect().width <= room; }) || TRY[TRY.length - 1]; m.remove(); if (vn.placeholder !== ph) vn.placeholder = ph; };
      if (window.ResizeObserver) new ResizeObserver(fit).observe(vn); else fit(); }
    if (!ed) { const vn = g('#vn'), hint = () => { vn.enterKeyHint = ext() ? 'go' : 'done'; }; hint(); vn.addEventListener('focus', hint);
      vn.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.isComposing || ext()) return; e.preventDefault(); vn.blur(); }); }
    if (HOST && ed) g('#vn').addEventListener('keydown', e => { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); const vn = g('#vn'), name = lc(vn.value.trim());
      if (!name) { vn.classList.add('bad'); return; }
      vn.blur(); });
    if (HOST && ed) g('#vn').addEventListener('blur', () => { if (!g('#vn').value.trim()) g('#vn').classList.add('bad'); else autoSoon(); });
    const wasSold = sold, rawNow = () => ed ? ((HOST && findVeh(v.id)) || v).raw : null;
    const B = {tag: ed ? v.raw.sold_tag || '' : '', pub: spPub0, amt: spAmt0 == null ? null : spAmt0, vin: String(r.vin || '').trim().toUpperCase(), title: String(r.title || '').toUpperCase(), reg: r.reg_expires || ''};
    const spPub = () => !!(g('.spflag') && g('.spflag').classList.contains('on'));
    const spSet = (on, quiet) => { const pb = g('.spflag'); if (!pb) return; if (!quiet) { pb.classList.add('tg'); clearTimeout(pb._tg); pb._tg = setTimeout(() => pb.classList.remove('tg'), 270); }
      pb.classList.toggle('on', on); pb.setAttribute('aria-pressed', on); const d = g('#vsp') && g('#vsp').closest('.pdate').querySelector('.vis'), red = spRed(on); if (d) { d.classList.toggle('r', red); d.classList.toggle('g', !red); d.title = red ? 'only you' : 'others see it'; } };
    const gather = (quiet, fin, open) => {
      const name = lc(g('#vn').value.trim());
      if (!name) { g('#vn').classList.add('bad'); if (!quiet) g('#vn').focus(); return null; }
      const extFill = !ext() && DLR ? nameHex('e', ext.pts(), name) : '';
      if (!ext() && !extFill && !open) {
        if (quiet) return null;
        if (noExt) { noExt(); return null; }
        const hr = sheet.classList.contains('sidemode') && document.querySelector('#side .sx .hexrow');
        if (hr) { hr.classList.add('bad'); return null; }
        g('#pext').classList.add('bad'); g('#pext').scrollIntoView({block: 'center', behavior: 'smooth'}); return null; }
      const f = {name, paint: ext() || extFill, paint_name: ext.pts() ? (n => (w => w ? w + ' ' + n.slice(0, 59 - w.length) : n)(ext.flagOn() ? ext.flagWord() : progSplit(ext.pts(), name)[0]))(progStrip(ext.pts(), name)) : null};
      { const on = ext.addOn('str') && !!acc(); f.accent = on ? acc() : null; f.accent_name = on && acc.pts() ? (n => (w => w ? w + ' ' + n.slice(0, 59 - w.length) : n)(acc.flagOn() ? acc.flagWord() : progSplit(acc.pts(), name)[0]))(progStrip(acc.pts(), name)) : null; f.accent_kind = on ? accKind : null;
        const t = on && accKind === 'stripes' && strm() ? strm() : null; f.trim = t; f.trim_name = t ? (strm.pts() || (EXT_COLORS.find(c => c[1] === t.toLowerCase()) || [])[0] || '').toLowerCase() || null : null; }
      if (ONE && g('#pwrp')) { const w = swrp() || null; f.wrap = w; f.wrap_name = w ? (swrp.pts() || (EXT_COLORS.find(c => c[1] === w.toLowerCase()) || [])[0] || '').toLowerCase().slice(0, 60) || null : null; }
      { const on = ext.addOn('int') && (!!int() || (DLR && !!int.pts())); f.interior = on ? int() || (DLR ? nameHex('i', int.pts(), name) : '') || colorWord(progStrip(int.pts(), name), INT_COLORS, EXT_COLORS) || null : null; f.interior_name = on && int.pts() ? (n => (w => w ? w + ' ' + n.slice(0, 59 - w.length) : n)(int.flagOn() ? int.flagWord() : progSplit(int.pts(), name)[0]))(progStrip(int.pts(), name)) : null;
        f.interior2 = on && int() && int2() ? int2() : null; }
      if (b.querySelector('.wh2.ext2')) f.paint2 = f.paint && paintTwoName(ext.pts()) && ext2() ? ext2() : null;
      if (ed) { f.status = sold ? 'sold' : pend ? 'pending' : 'active'; f.sold_on = !sold ? null : g('#vso').value || null; }
      const sc = {}, sa = {};
      let spS = null, spTo;
      if (sold && g('#vsp')) { const sp = parseAmt(g('#vsp').value), val = sp == null ? null : sp / 100, pub = spPub() && val != null; spS = [pub, val]; sa.sold_for = pub ? null : val;
        if (pub !== B.pub || cents(val) !== cents(B.amt)) { spTo = pub ? val : null; sc.sold_for = sa.sold_for; } }
      if (!fin && ed && sold !== wasSold) { const R = rawNow(); f.status = wasSold ? 'sold' : pend ? 'pending' : 'active'; f.sold_on = wasSold ? R.sold_on || null : null; delete sc.sold_for; delete sa.sold_for; spS = null; spTo = undefined; }
      if (OLD) {
        const pr = parseAmt(g('#vdp').value), mi = parseAmt(g('#vdm').value), wf = b.querySelector('.accfold[data-f="whl"]'), wc = !wf.hidden && whl() ? whl() : '';
        f.price = pr == null ? null : pr / 100;
        f.dealer = {miles: mi == null ? null : Math.round(mi / 100), stock: g('#vds').value.trim(), transmission: lc(g('#vdt').value.trim()), url: g('#vdu').value.trim(),
          brakes: g('#vdk').value, wheel: wc ? [wc, (whl.pts() || '').toLowerCase()] : null};
      }
      if (!OLD) {
        const pc = (on, pk, l) => on && (pk() || (DLR && pk.pts())) ? [pk() || (l && DLR ? nameHex(l, pk.pts(), name) : '') || '', (pk.pts() || (EXT_COLORS.find(c => c[1] === (pk() || '').toLowerCase()) || [])[0] || '').toLowerCase()] : null,
           mi = null, tr = spOn.trn ? lc(g('#vst').value.trim()) : '', en = spOn.eng && g('#vse') ? lc(g('#vse').value.trim()) : '';
        const un0 = ed && rawNow().specs ? String(rawNow().specs.unit || '') : '', ut = unitOf(name), ub = !DLR && g('#vdun') ? g('#vdun').value.trim() : null,
           un = ub == null || !ut ? un0 : ub ? unitFit(ub, name) || un0 : '';
        const sp = {miles: null, transmission: tr, engine: en, unit: un,
           wheel: pc(spOn.whl, swh, 'w'), brake: pc(spOn.brk, sbk)};
        const none = !sp.transmission && !sp.engine && !sp.wheel && !sp.brake && !sp.unit;
        if (DLR) {
          const R = ed ? rawNow().dealer || {} : {}, m = g('#vsm') ? parseAmt(g('#vsm').value) : null, bd = sp.brake ? BRK_COLORS.find(c => c[1] === String(sp.brake[0]).toLowerCase()) : null, bn = bd ? bd[0] : '';
          f.dealer = {miles: g('#vsm') ? (m == null ? null : Math.round(m / 100)) : R.miles == null ? null : R.miles, stock: g('#vdst') ? g('#vdst').value.trim() : R.stock || '', unit: g('#vdun') ? g('#vdun').value.replace(/\s+/g, '') : R.unit || '', transmission: tr, engine: en,
            x: g('#vdxk') ? (([a, b]) => a && b ? [a, b, cus2()] : null)([lc(g('#vdxk').value.trim()), lc(g('#vdxv').value.trim())]) : R.x || null,
            ...(cb => ({brake: cb ? [String(sp.brake[0]).toLowerCase(), String(sp.brake[1] || '').toLowerCase()] : null}))(sp.brake && (!bd || (sp.brake[1] && sp.brake[1] !== bd[0] && !/^pccb\b/.test(sp.brake[1])))),
            url: g('#vdu') ? g('#vdu').value.trim() : R.url || '', brakes: sp.brake && (!bd || (sp.brake[1] && sp.brake[1] !== bd[0] && !/^pccb\b/.test(sp.brake[1]))) ? '' : (pm => pm && bn === pm[1] ? R.brakes : bn === 'red' ? 's' : bn)(String(R.brakes || '').match(/^pccb ([a-z]+)$/)),
            wheel: sp.wheel && wh2() ? [[sp.wheel[0], wh2()], wh2Name()] : sp.wheel};
        } else { if (sp.wheel && wh2()) sp.wheel = [[sp.wheel[0], wh2()], wh2Name()]; if (!none || (ed && rawNow().specs)) f.specs = none ? null : sp; }
      }
      if (g('#vpr')) {
        const pr = parseAmt(g('#vpr').value); f.price = pr == null ? null : pr / 100;
        if (g('#vr')) Object.assign(sa, {reg_expires: g('#vr').value || null, vin: g('#vvin').value.trim().toUpperCase(), title: g('#vt').value.trim().toUpperCase()});
        if (g('#vr') && ed && !r.dealer && (rawNow().reg_tag || REG_LOOKS.includes(rawNow().plate_style))) f.reg_tag = sa.reg_expires ? sa.reg_expires.slice(0, 7) : null;
        else if (DLR && g('#vvin')) sa.vin = g('#vvin').value.trim().toUpperCase();
        for (const [k, b] of [['vin', 'vin'], ['title', 'title'], ['reg_expires', 'reg']]) if (k in sa && (sa[k] || '') !== (B[b] || '')) sc[k] = sa[k];
      }
      f.bought = g('#vb') ? g('#vb').value || null : null;
      { const a = agSel(); if (a !== null && ed && a !== ((rawNow() || {}).again || '')) f.again = a || null; }
      const sig = JSON.stringify([f, sa, spS]); if (spTo !== undefined) f.sold_pub = spTo;
      return {f, sc, sig, spS};
    };
    let spHeld = null;
    const spHold = (f, sc, vid, R, nokey) => {
      if (!(R && R.sold_pub != null && 'sold_pub' in f && f.sold_pub == null && sc.sold_for != null)) return false;
      spHeld = sc.sold_for; { const k = Object.assign({}, f, {sold_pub: null}); delete k.reg_tag; const o = {kind: 'vehicle', id: vid, fields: k, srev: B.tag}; gOp(o); bTag(o); B.pub = false; B.amt = null; }
      const bx = g('#vsp') && g('#vsp').closest('.pdate'); if (bx) bx.classList.add('bad');
      toast(nokey ? 'the sold price isn’t saved yet' : 'the sold price isn’t saved yet: try again');
      if (nokey) keyFor(() => flush(false))();
      return true;
    };
    const spDone = () => { if (spHeld == null) return; spHeld = null; const bx = g('#vsp') && g('#vsp').closest('.pdate'); if (bx) bx.classList.remove('bad'); };
    const spWhat = () => { const d = {vin: g('#vvin') ? g('#vvin').value.trim().toUpperCase() : B.vin, title: g('#vt') ? g('#vt').value.trim().toUpperCase() : B.title, reg: g('#vr') ? g('#vr').value || '' : B.reg};
      return ['sold price', ...[['vin', 'vin'], ['title', 'title number'], ['reg', 'registration date']].filter(([k]) => (d[k] || '') !== (B[k] || '')).map(([, n]) => n)]; };
    const spOff = () => (rawNow() || {}).sold_pub == null && !vOps().some(o => o.kind === 'vehicle' && o.id === v.id && o.fields && 'sold_pub' in o.fields);
    const spAsk = () => { const w = spWhat(), one = w.length === 1, list = w.length > 2 ? w.slice(0, -1).join(', ') + ' and ' + w[w.length - 1] : w.join(' and '), off = spOff();
      return askSheet({title: one ? 'the sold price isn’t saved' : 'the ' + list + ' aren’t saved',
        text: (one ? (off ? 'it’s off public view, but it couldn’t be locked on this device, so it isn’t saved anywhere' : 'it couldn’t be locked on this device, so it isn’t saved anywhere, and it’s still public until this change reaches ' + SITE_ID.name)
          : 'they couldn’t be locked on this device, so they aren’t saved anywhere' + (off ? '. the sold price is off public view' : ', and the sold price is still public until this change reaches ' + SITE_ID.name)) + '. keep editing to try again, or close without ' + (one ? 'it.' : 'them.'),
        yes: one ? 'close without it' : 'close without them', no: 'keep editing', danger: true}).then(y => { if (y) spDone(); return !!y; }); };
    const seal = async (f, sc, vid, fin) => {
      if (Object.keys(sc).length) {
        const R = rawNow();
        if (CRY.key && !(ed && secLocked(R))) {
          const d = Object.assign({}, secOf(R), sc);
          if (!(ed && secSame(d, R))) {
            if (secEmpty(d)) { f.sec = null; SECV.delete(vid); }
            else { try { f.sec = await cSeal(CRY.key, cEnc.encode(JSON.stringify(d)), 'veh:' + vid); } catch (e) { if (!spHold(f, sc, vid, R)) toast('couldn’t lock them'); return false; } SECV.set(vid, {s: f.sec, d}); }
            Object.assign(f, {vin: null, title: null, reg_expires: null, sold_for: null}); }
        } else if (CRY.st === 'none' && !ME.dk) Object.assign(f, sc);
        else if (sc.sold_for != null || sc.vin || sc.title || sc.reg_expires) {
          if (!spHold(f, sc, vid, R, true)) { if (CRY.key) toast('couldn’t lock them'); else { toast(sc.sold_for != null ? 'unlock to save the sold price' : 'unlock to save your changes'); keyFor(() => flush(false, fin))(); } } return false; }
      }
      return true;
    };
    const AUTOSV = !!(HOST && ed); let lastSig = null, lastF = null, autoQ = Promise.resolve(), autoT = 0;
    const flush = (quiet, fin) => autoQ = autoQ.then(async () => { clearTimeout(autoT); const c = gather(quiet, fin); if (!c) return false; if (c.sig === lastSig) return true;
      const all = c.f; c.f = vChanged(all, lastF); if (!await seal(c.f, c.sc, v.id, fin)) return false; lastSig = c.sig; lastF = all; if ('again' in c.f) agSentV = c.f.again || ''; if (Object.keys(c.f).length) sendB(c); spDone(); return true; }).catch(() => false);
    const mineQ = new Map();
    const bTag = o => { const x = ((S.g && S.g.vehicles) || []).find(y => y.id === v.id); if (o.q && x && x.sold_tag === o.q) B.tag = o.q; };
    function sendB(c){ const o = {kind: 'vehicle', id: v.id, fields: c.f, srev: B.tag}; gOp(o); bTag(o);
      if ('sold_pub' in c.f && c.spS) { B.pub = c.spS[0]; B.amt = c.spS[1]; } const ks = [];
      for (const [k, b] of [['vin', 'vin'], ['title', 'title'], ['reg_expires', 'reg']]) if (k in c.sc) { B[b] = c.sc[k] || ''; ks.push(b); } if (o.q && ks.length) mineQ.set(o.q, ks); }
    const auto = () => { if (AUTOSV && typeof VED !== 'undefined' && VED && VED.node === HOST && !VED.closing) flush(true); };
    autoSoon = () => { if (!AUTOSV) return; clearTimeout(autoT); autoT = setTimeout(auto, VEH_MS + 60); };
    if (AUTOSV) { { const c = gather(true, false, true); g('#vn').classList.remove('bad'); lastSig = c && c.sig; lastF = c && c.f;
        if (lastF) { const x = v.raw, d = x.dealer || {}; if (!x.paint || (d.needs || []).includes('paint')) lastF.paint = null; if (!x.interior) lastF.interior = null; if (d.wheel && !d.wheel[0]) lastF.dealer = Object.assign({}, lastF.dealer, {wheel: d.wheel}); } }
      HOST.addEventListener('focusout', e => { if (e.target.matches && e.target.matches('#vpr, #vst, #vse, #vvin, #vt, #vsp, #vsm, #vdst, #vdu, #vdun, #vdxk, #vdxv')) autoSoon(); });
      HOST.addEventListener('change', e => { if (e.target.matches && e.target.matches('#vb, #vr, #vso')) autoSoon(); });
      HOST._flush = () => flush(true, true);
      HOST._held = () => spHeld != null; HOST._heldAsk = spAsk;
      HOST._spFix = ops => { const own = (ops || []).filter(o => o.id === v.id); if (!own.length) return; const sp = g('#vsp'), R = rawNow() || {}, s = secOf(R);
        if (spHeld != null) { if (R.sold_pub == null) return; spDone(); }
        const now = {vin: String(s.vin || '').trim().toUpperCase(), title: String(s.title || '').toUpperCase(), reg: s.reg_expires || ''}; let redo = false;
        for (const o of own) for (const k of mineQ.get(o.q) || []) { B[k] = now[k]; redo = true; }
        const pub = R.sold_pub != null, amt = pub ? R.sold_pub : s.sold_for;
        if (sp) { sp.value = amt ? '$' + moneyTxt(amt) : ''; spSet(pub, true); }
        Object.assign(B, {tag: R.sold_tag || '', pub, amt: amt == null ? null : amt}); if (redo) lastSig = null; flush(true); };
      HOST._agFix = () => { if (!agReset) return; const was = (rawNow() || {}).again || '', now = agSel(); if (now === was || now !== agSentV) return; agReset(was); agSentV = was; const c = gather(true); if (c) lastSig = c.sig; }; }
    const save = async () => {
      if (FIX) { const c = gather(false); if (!c) return; shut(); FIX.save(c.f); return; }
      if (AUTOSV) { const c = gather(false, true); if (!c) return; await flush(false, true); if (spHeld != null && !(await spAsk())) return; if (typeof VED !== 'undefined' && VED && VED.node === HOST) VED.saved = true; shut(); return; }
      const c = gather(false); if (!c) return; const f = c.f, sc = c.sc;
      if (!ed) f.order = Math.max(0, ...(myVehicles() || []).map(x => ordOf(x) < 1e9 ? ordOf(x) : 0)) + 1;
      const vid = ed ? v.id : newId('v');
      if (!await seal(f, sc, vid)) return;
      const wasInl = sheet.classList.contains('inl');
      const grow = !ed && ONE && wasInl && !HOST, from = grow ? sheet.getBoundingClientRect() : null;
      const wasUp = grow && inlUp > 0 ? inlUp : 0;
      if (grow && !(SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches)) { const gh = sheet.cloneNode(true); gh.removeAttribute('id');
        gh.style.pointerEvents = 'none'; sheet.after(gh); gh.animate([{opacity: 1}, {opacity: 0}], {duration: INL_FADE, easing: EASE, fill: 'forwards'}).onfinish = () => gh.remove(); }
      if (grow) { sideClose(true); dClose(); if (document.activeElement && sheet.contains(document.activeElement)) document.activeElement.blur();
        document.querySelectorAll('.ighost').forEach(x => x.remove()); main.classList.add('gthold'); main.classList.remove('ghosted', 'inlmode', 'inlx', 'bodyoff'); main.style.minHeight = ''; inlBusy = false; inlReset(); if (wasUp) main.classList.add('kbfade', 'kbup'); }
      else if (!HOST) shut();
      if (ed) sendB(c); else gOp({kind: 'vehicle', id: vid, fields: f});
      if (HOST) { if (VED) VED.saved = true; shut(); }
      if (grow) { const nv = findVeh(vid); if (nv && view === 'garage') { vedOpen(nv, true, from, wasUp); if (!VED) main.classList.remove('gthold'); return; } main.classList.remove('gthold'); if (wasUp) main.classList.remove('kbup', 'kbfade'); }
      if (!ed && ONE) setTimeout(() => { const nv = findVeh(vid); if (nv && view === 'garage' && !sheet.classList.contains('open') && !inlBusy) vedOpen(nv, true); }, wasInl ? 1100 : 320);
    };
    g('#ok').onclick = save;
    if (FIX) setTimeout(() => { const n = FIX.need.join(' '), w = g('#dwadd');
      if (/wheels/.test(n) && w && !w.hidden) { w.click(); setTimeout(() => { const f = b.querySelector('.accfold[data-f="whl"]'); if (f) f.scrollIntoView({block: 'center', behavior: 'smooth'}); }, VEH_MS + 60); } else { const t = /brakes/.test(n) ? g('#vdk') : /transmission/.test(n) ? g('#vdt') : /miles/.test(n) ? g('#vdm') : null; if (t) t.focus(); } }, 350);
    { const u = b.querySelector('#unl'); if (u) u.onclick = () => CRY.st === 'lost' ? cryRecoverSheet() : crySheet(u.dataset.add ? 'add' : 'unlock'); }
    b.querySelectorAll('.privbox .pchip:not(#unl)').forEach(c => c.onclick = keyAsk(() => {
      const f = b.querySelector(`.pfold[data-i="${c.dataset.i}"]`), row = c.parentElement;
      c.remove(); if (!row.children.length) row.remove();
      ptsSlide(f, 0, true);
      const inp = f.querySelector('input');
      if (inp.type === 'date' || inp.dataset.dd) setTimeout(() => f.querySelector('label').click(), 60); else inp.focus({preventScroll: true});
    }));
    { const sp = g('#vsp'); if (sp) sp.addEventListener('focus', () => { if (!spPub()) keyAsk(() => sp.focus())(); }); }
    { const pb = g('.spflag'); if (pb) { pb.addEventListener('pointerdown', e => e.preventDefault());
      pb.onclick = () => { const on = !spPub(), go = () => { spSet(on); autoSoon(); };
        if (ME && ME.dk && !CRY.key && (!on || !!(rawNow() || {}).sec)) keyFor(go)(); else go(); }; } }
    { const pb = g('#pend'); if (pb) pb.onclick = () => { const w0 = pb.getBoundingClientRect().width; pend = !pend; pb.classList.toggle('on', pend); pb.setAttribute('aria-pressed', pend);
      if (pb.closest('.vacts') && pb.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) { const w1 = pb.getBoundingClientRect().width; if (Math.abs(w1 - w0) > .5) pb.animate([{width: w0 + 'px'}, {width: w1 + 'px'}], {duration: 250, easing: EASE}); } }; }
    { const sb = g('#sold'); if (sb) sb.onclick = () => {
      const w0 = sb.getBoundingClientRect().width;
      sold = !sold; sb.classList.toggle('on', sold); sb.setAttribute('aria-pressed', sold);
      if (!sold && ed) { const nx = agNext(v.id); if (nx) toast('“' + lc(String(nx.name || '')) + '” still links back to this one as ' + agWord(DLR)); }
      if (sb.closest('.vacts') && sb.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) { const w1 = sb.getBoundingClientRect().width; if (Math.abs(w1 - w0) > .5) sb.animate([{width: w0 + 'px'}, {width: w1 + 'px'}], {duration: 250, easing: EASE}); }
      const f = g('.soldfold'); if (!f) return;
      if (sold && !g('#vso').value) { const d = g('#vso'); d.value = t; d.dispatchEvent(new Event('input', {bubbles: true})); d.dispatchEvent(new Event('change', {bubbles: true})); }
      ptsSlide(f, sold ? 0 : f.getBoundingClientRect().height, sold);
      if (sold && DESK() && g('#vsp')) g('#vsp').focus({preventScroll: true});
    }; }
    if (ed && !FRESH && !FIX) armDelete(g('#del'), v.parts.length ? `this also deletes its ${v.parts.length} item${v.parts.length === 1 ? '' : 's'}. it can’t be undone.` : 'this can’t be undone.',
      () => { const id = v.id; if (HOST && VED) vedDelete(id); else { shut(); gDelete(id); } });
  });
}

const agWord = dlr => dlr ? 'alumni' : 'again';
const AG_K = new Map();
const agKey = s => { s = String(s || ''); let k = AG_K.get(s); if (k === undefined) { k = s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ''); if (AG_K.size > 5000) AG_K.clear(); AG_K.set(s, k); } return k; };
const agColorKey = s => agKey(String(s || '').toLowerCase().replace(/\s+with\s.*\bppf\s*$/, '').replace(/gray/g, 'grey'));
const agNamed = (n, hex, lists, car) => { const t = progStrip(String(n || '').toLowerCase(), car).trim(); if (t) return t; const h = hex6(hex || ''); if (h) for (const L of lists) { const c = L.find(x => hex6(x[1]) === h); if (c) return c[0]; } return ''; };
const agExtName = x => agNamed(x.paint_name, x.paint, [EXT_COLORS], String(x.name || '').toLowerCase());
const agIntName = x => agNamed(x.interior_name, x.interior, [INT_COLORS, EXT_COLORS], String(x.name || '').toLowerCase());
const agTrn = x => agKey((x.dealer && x.dealer.transmission) || (x.specs && x.specs.transmission) || '');
const agMi = x => x.dealer && x.dealer.miles != null && x.dealer.miles !== '' && isFinite(+x.dealer.miles) ? +x.dealer.miles : null;
const agVinOf = v => { v = String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return v.length === 17 ? v : ''; };
const agVin = x => { if (!x.sec) return agVinOf(x.vin); const sc = SECV.get(x.id); return sc && sc.s === x.sec ? agVinOf(sc.d && sc.d.vin) : ''; };
function agCands(cur, all){
  const vs = S.g && Array.isArray(S.g.vehicles) ? S.g.vehicles : [], by = new Map(vs.map(x => [x.id, x])), next = new Map();
  for (const x of vs) if (x.again && x.id !== cur.id) next.set(x.again, x.id);
  const loops = x => { for (let y = by.get(x.again), n = 0; y && n <= vs.length; y = by.get(y.again), n++) if (y.id === cur.id) return true; return false; };
  const nk = agKey(cur.name), out = [];
  for (const x of vs) {
    if (x.id === cur.id || x.status !== 'sold' || (next.has(x.id) && next.get(x.id) !== cur.id)) continue;
    const xv = cur.vin ? agVin(x) : '', vin = !!xv && xv === cur.vin; if (xv && !vin) continue;
    const e = !!cur.ext && agColorKey(agExtName(x)) === cur.ext, i = !!cur.int && agColorKey(agIntName(x)) === cur.int;
    const likely = (vin || (!!nk && agKey(x.name) === nk && (!cur.dlr || e || i))) && !(cur.bought && ISO_RE.test(x.bought || '') && x.bought > cur.bought);
    if (!likely && !all) continue;
    if (loops(x)) continue;
    const mi = agMi(x);
    out.push({x, likely, rank: [likely, vin, e && i, e, i, !!cur.trn && agTrn(x) === cur.trn, cur.mi != null && mi != null && mi < cur.mi]}); }
  const sold = c => c.x.sold_on || '';
  return out.sort((a, b) => { for (let k = 0; k < a.rank.length; k++) if (a.rank[k] !== b.rank[k]) return a.rank[k] ? -1 : 1; return sold(b).localeCompare(sold(a)) || String(a.x.name).localeCompare(String(b.x.name)); }).map(c => c.x);
}
function agText(x, nk){
  const mo = d => ISO_RE.test(d || '') ? DMON[+d.slice(5, 7) - 1].slice(0, 3) + ' ' + d.slice(0, 4) : '', b = mo(x.bought), s = x.status === 'sold' ? mo(x.sold_on) : '', mi = agMi(x);
  const t = [agKey(x.name) !== nk ? lc(String(x.name || '')) : '', agExtName(x), agIntName(x), mi != null ? mi.toLocaleString('en-US') + (isCA(unitPlace(x.state, x.plate, !!x.dealer, ME && ME.dealer && ME.dealer.places)) ? ' km' : ' mi') : '',
    b && s ? b + ' – ' + s : s ? 'sold ' + s : b ? 'bought ' + b : '', x.status !== 'sold' ? 'not sold' : ''].filter(Boolean).join(' · ');
  return t || lc(String(x.name || ''));
}
const agNext = id => ((S.g && S.g.vehicles) || []).find(x => x.again === id && x.id !== id) || null;
function agChip(v, o, dlr){
  if (!v.again) return '';
  const k = o.k || '', w = agWord(!!dlr);
  if (k === 'csv:') return `<span class="agp"><b>${w}</b></span>`;
  const list = k === 'u:' ? (uView && uView.p && uView.p.vehicles) || [] : o.own ? (S.g && S.g.vehicles) || [] : null;
  if (!list || !list.some(x => x.id === v.again)) return '';
  return `<span class="agp" data-act="again" data-car="${esc(v.again)}" data-k="${esc(k)}" role="button" tabindex="0" aria-label="${w}: the earlier entry"><b>${w}</b></span>`;
}
function agGo(id, k){
  if (typeof VED !== 'undefined' && VED && !VED.closing) { vedDone(true); setTimeout(() => agGo(id, k), VEH_MS * 2 + 60); return; }
  const list = k === 'u:' ? (uView && uView.p && uView.p.vehicles) || [] : (S.g && S.g.vehicles) || [], x = list.find(v => v.id === id); if (!x) return;
  if (k === 'u:') { if (uFilt && String(x.state || '').toLowerCase() !== uFilt) uFilt = ''; }
  else if (x.status === 'sold' && soldShut) { soldShut = false; try { localStorage.setItem('lebs.soldshut', '0'); } catch (e) {} }
  openVeh[k + id] = true; render();
  const c = main.querySelector(`.veh[data-id="${CSS.escape(id)}"]`); if (!c) return;
  c.scrollIntoView({block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
  if (KEYS) { const h = c.querySelector('.vhead'); if (h) h.focus({preventScroll: true}); }
}
const NUMBERED = [
  { make: 'porsche', years: [2010, 2012], model: ['911 gt2 rs', '997 gt2 rs'], built: 500 },
  { make: 'porsche', years: [2011, 2012], model: ['911 gt3 rs 4.0', '997 gt3 rs 4.0'], built: 600 },
  { make: 'porsche', years: [2016, 2016], model: ['911 r'], built: 991 },
  { make: 'porsche', years: [2010, 2010], model: ['911 sport classic', '997 sport classic'], built: 250, zero: true },
  { make: 'porsche', years: [2022, 2023], model: ['911 sport classic', '992 sport classic'], built: 1250 },
  { make: 'porsche', years: [2011, 2012], model: ['911 speedster', '997 speedster'], built: 356 },
  { make: 'porsche', years: [2019, 2019], model: ['911 speedster', '991 speedster'], built: 1948 },
  { make: 'porsche', years: [2023, 2025], model: ['911 s/t', '992 s/t'], built: 1963 }
];
function unitRow(name){
  const m = String(name || '').toLowerCase().replace(/[\s\u00a0]+/g, ' ').trim().replace(/(\d),(\d)/g, '$1.$2').replace(/\b(gt\d)rs\b/g, '$1 rs').match(/^(\d{4}) (\S+) (.+)$/); if (!m) return null;
  const y = +m[1], rest = m[3];
  return NUMBERED.find(x => x.make === m[2] && y >= x.years[0] && y <= x.years[1] && x.model.some(w => rest === w || rest.startsWith(w + ' '))) || null;
}
const unitOf = name => (unitRow(name) || { built: 0 }).built;
const unitFit = (u, name) => { const r = unitRow(name), m = String(u || '').replace(/\s+/g, '').match(/^(\d{1,4})(?:\/\d{1,5})?$/);
  return r && m && +m[1] <= r.built && (+m[1] > 0 || !!r.zero) && m[1].length <= String(r.built).length ? m[1] + '/' + r.built : ''; };
const unitEg = name => { const n = unitOf(name); return n ? String(1).padStart(String(n).length, '0') + '/' + n : ''; };
const SPEC_DEF = {eng: '4.0-liter flat six', trn: '6-speed manual'};
const SPEC_MAKES = [['porsche', /\bporsche\b/], ['mercedes-benz', /\bmercedes(?:[- ](?:benz|amg|maybach))?\b|\bmaybach\b/], ['bmw', /\bbmw\b/]];
const SPEC_YEAR = /\b(19[5-9]\d|20[0-4]\d)\b/;
const specTok = t => (String(t || '').toLowerCase().replace(/4matic\+?/g, ' fourmatic ').match(/[a-z]+|\d+(?:\.\d+)?|\+/g) || []).filter(w => w !== 'amg');
const SPEC_DRIVE = ['xdrive', 'sdrive', 'fourmatic'], SPEC_BODY = ['coupe', 'cabriolet', 'convertible', 'sedan', 'wagon', 'roadster', 'touring', 'estate', 'limousine'];
const specData = {}, specLoad = {};
function specGet(make){
  make = make || 'porsche';
  if (specData[make]) return Promise.resolve(specData[make]);
  return specLoad[make] || (specLoad[make] = fetch('/specs/' + make + '.json').then(r => r.ok ? r.json() : null).then(d => {
    if (!d) return null;
    const by = new Map(), yr = new Map();
    for (const [y, m, t, e, g, rank] of d.rows) { const k = y + '|' + d.models[m], row = {trim: d.trims[t], engine: d.engines[e], gear: d.gears[g], rank, model: d.models[m], tk: specTok(d.trims[t])}; if (!by.has(k)) by.set(k, []); by.get(k).push(row); if (!yr.has(y)) yr.set(y, []); yr.get(y).push(row); }
    by.forEach(L => L.sort((a, b) => b.trim.length - a.trim.length));
    const models = [...new Set(d.models)].sort((a, b) => b.length - a.length), aliases = d.aliases.slice().sort((a, b) => b[0].length - a[0].length);
    return (specData[make] = {by, yr, models, aliases, mtk: models.map(m => [m, specTok(m)]), atk: aliases.map(a => [a, specTok(a[0])])});
  }).catch(() => { specLoad[make] = null; return null; }));
}
const specMake = name => { const n = String(name || '').toLowerCase(); if (!SPEC_YEAR.test(n)) return null; const m = SPEC_MAKES.find(x => x[1].test(n)); return m ? m[0] : null; };
function specFind2(d, make, name){
  const n = String(name || '').toLowerCase().replace(/[,()]/g, ' ').replace(/\s+/g, ' ').trim(), ym = n.match(SPEC_YEAR), mk = SPEC_MAKES.find(x => x[0] === make), mm = mk && mk[1].exec(n);
  if (!ym || !mm) return null;
  const year = +ym[1], all = d.yr.get(year) || []; if (!all.length) return null;
  const T = specTok((/maybach/.test(mm[0]) ? 'maybach ' : '') + n.slice(mm.index + mm[0].length).replace(ym[1], ' '));
  const pre = (a, b) => a.length <= b.length && a.every((w, i) => w === b[i]), less = (L, out) => L.filter(w => !out.includes(w));
  const trimOf = (L, W) => { if (!W.length) return null;
    for (const [f, g] of [[x => x, x => x], [x => less(x, SPEC_DRIVE), x => less(x, SPEC_DRIVE)], [x => less(x, SPEC_DRIVE), x => less(x, SPEC_DRIVE.concat(SPEC_BODY))]]) {
      const w = g(W); let best = [], len = 0;
      for (const r of L) { const k = f(r.tk); if (!k.length || !pre(k, w)) continue; if (k.length > len) { best = [r]; len = k.length; } else if (k.length === len) best.push(r); }
      if (best.length && best.every(r => r.engine === best[0].engine && r.gear === best[0].gear)) return best[0];
      if (best.length) return null;
    }
    return null; };
  const top = (L, deft) => (deft && L.find(r => r.trim === deft)) || L.filter(r => r.rank > 0).sort((a, b) => b.rank - a.rank)[0] || null;
  const out = r => r ? {eng: r.engine, trn: r.gear} : null;
  const al = d.atk.find(([a, k]) => k.length && pre(k, T) && year >= a[2] && year <= a[3]);
  if (al) {
    const rest = T.slice(al[1].length), got = [];
    for (const [a] of d.atk.filter(([a]) => a[0] === al[0][0] && year >= a[2] && year <= a[3])) { const L = d.by.get(year + '|' + a[1]) || []; const r = rest.length ? trimOf(L, T) || trimOf(L, rest) : top(L, a[4]); if (r) got.push(r); }
    if (got.length && got.every(r => r.engine === got[0].engine && r.gear === got[0].gear)) return out(got[0]);
    if (!rest.length) return null;
  }
  const r1 = trimOf(all, T); if (r1) return out(r1);
  const mo = d.mtk.filter(([m, k]) => k.length && pre(k, T)).sort((a, b) => b[1].length - a[1].length)[0];
  if (mo) { const L = d.by.get(year + '|' + mo[0]) || [], rest = T.slice(mo[1].length); return out(rest.length ? trimOf(L, rest) : top(L)); }
  return null;
}
const bikeTok = {}, bikeSeen = new Map(), bikeLead = n => n.trim().replace(/^(?:19|20)\d\d\s+/, '');
function isBike(name){
  const n = String(name || '').toLowerCase(); if (bikeSeen.has(n)) return bikeSeen.get(n);
  let is = false;
  const lead = bikeLead(n), only = lead && Object.keys(BIKE_ONLY).find(k => { const [ws, no] = BIKE_ONLY[k]; return ws.some(w => lead === w || lead.startsWith(w + ' ')) && !(no && new RegExp('\\b(?:' + no + ')\\b').test(lead)); });
  if (only) is = true;
  else for (const make of Object.keys(BIKE_NAMES)) { const sm = SPEC_MAKES.find(x => x[0] === make), re = sm ? sm[1] : new RegExp('^' + make + '\\b'), m = re.exec(sm ? n : lead); if (!m) continue;
    const src = sm ? n : lead, T = specTok(src.slice(m.index + m[0].length).replace(/[,()]/g, ' ').replace(SPEC_YEAR, ' ').replace(/\bninet\b/g, 'nine t')), K = bikeTok[make] || (bikeTok[make] = BIKE_NAMES[make].map(specTok));
    is = K.some(k => k.length && k.length <= T.length && k.every((w, i) => w === T[i])); break; }
  if (bikeSeen.size > 2000) bikeSeen.clear();
  bikeSeen.set(n, is); return is;
}
const SEAT_PLATES = dict({california: ['camoto']});
const intWord = (name, state, look) => isBike(name) || (SEAT_PLATES[String(state || '').toLowerCase()] || []).includes(String(look || '').toLowerCase()) ? 'seat' : 'interior';
const specAt = (t, w) => t === w || t.startsWith(w + ' ');
function specFind(d, name){
  const n = String(name || '').toLowerCase().replace(/[,()]/g, ' ').replace(/\s+/g, ' ').trim(), ym = n.match(/\b(19[5-9]\d|20[0-4]\d)\b/), at = n.indexOf('porsche');
  if (!ym || at < 0) return null;
  const year = +ym[1]; let t = n.slice(at + 7).replace(ym[1], ' ').replace(/\s+/g, ' ').trim(), model = null, deft = '';
  const al = d.aliases.find(a => specAt(t, a[0]));
  if (al) {
    const hits = d.aliases.filter(a => a[0] === al[0] && year >= a[2] && year <= a[3]); if (!hits.length) return null;
    let rest = t.slice(al[0].length).trim(), h = hits[0];
    if (hits.length > 1) {
      const pick = hits.filter(a => a[1].split(' ').some(w => w.length > 3 && rest.includes(w)) || (/\b(gt4|gt4 rs|r)\b/.test(rest) && /cayman/.test(a[1])) || (/\bspyder\b/.test(rest) && /boxster/.test(a[1])));
      if (pick.length !== 1) return null; h = pick[0];
    }
    model = h[1]; deft = h[4];
    for (const w of model.split(' ')) if (specAt(rest, w)) rest = rest.slice(w.length).trim();
    t = rest;
  } else {
    model = d.models.find(m => specAt(t, m)) || null;
    if (!model) { model = d.models.find(m => /^\d+$/.test(m) && new RegExp('^' + m + '[a-z]').test(t)) || null; if (model) t = model + ' ' + t.slice(model.length); }
    if (!model) return null;
    t = t.slice(model.length).trim();
  }
  let L = d.by.get(year + '|' + model);
  if (!L && /^718 /.test(model)) L = d.by.get(year + '|' + model.slice(4));
  if (!L) return null;
  const top = () => (deft && L.find(r => r.trim === deft)) || L.filter(r => r.rank > 0).sort((a, b) => b.rank - a.rank)[0];
  let row = t ? L.find(r => specAt(t, r.trim)) : top();
  if (!row && t) {
    const t2 = L.some(r => /\bcoupe\b/.test(r.trim)) ? t : t.replace(/\bcoupe\b/g, ' ').replace(/\s+/g, ' ').trim();
    row = !t2 ? top() : L.find(r => specAt(t2, r.trim));
    if (!row && t2) { const m = L.filter(r => r.trim.startsWith(t2 + ' ')); if (m.length && m.every(r => r.engine === m[0].engine && r.gear === m[0].gear)) row = m[0]; }
    if (!row && t2.includes(' ')) { const w = t2.split(' ')[0], rest = t2.slice(w.length + 1); if (L.some(r => r.trim.startsWith(w + ' '))) row = L.find(r => specAt(rest, r.trim)); }
  }
  return row ? {eng: row.engine, trn: row.gear} : null;
}
const specShort = s => String(s || '').replace(/\b(twin-turbo|turbo) /, '');
let specCv = null;
function specFits(inp, s){
  const cs = getComputedStyle(inp); specCv = specCv || document.createElement('canvas'); const x = specCv.getContext('2d');
  x.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  return x.measureText(s).width <= inp.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
}
function specPlace(inp, s){ if (!inp) return; inp.dataset.full = s; inp.placeholder = !inp.clientWidth || specFits(inp, s) ? s : specShort(s); }
function specHook(nameEl, eng, trn){
  if (!nameEl || (!eng && !trn)) return;
  let n = 0;
  const go = () => { const k = ++n, v = nameEl.value;
    const set = f => { if (k !== n) return; specPlace(eng, f ? f.eng : SPEC_DEF.eng); specPlace(trn, f ? f.trn : SPEC_DEF.trn); };
    const mk = specMake(v); if (!mk) return set(null);
    specGet(mk).then(d => set(d ? (mk === 'porsche' ? specFind(d, v) : specFind2(d, mk, v)) : null)); };
  nameEl.addEventListener('input', go); go();
  [eng, trn].forEach(e => e && e.addEventListener('focus', go));
}
const FUEL_END = /\s+(plug-in hybrid|hybrid|diesel|turbodiesel|electric)$/;
const ENG_N = {three: 3, four: 4, five: 5, six: 6, eight: 8, twelve: 12};
const engCyl = s => String(s || '').replace(/\binline[ -](three|four|five|six|eight)\b/gi, (m, n) => 'i' + ENG_N[n.toLowerCase()]).replace(/\bflat[ -](four|six|eight|twelve)\b/gi, (m, n) => 'flat-' + ENG_N[n.toLowerCase()]).replace(/\bsingle-cylinder\b/i, 'single');
const engDisp = s => String(s || '').replace(/\b(\d+(?:\.\d+)?)[ -]lit(?:er|re)\b/gi, '$1l');
const engSteps = s => [s, engCyl(s), engDisp(engCyl(s))].filter((t, i, a) => a.indexOf(t) === i);
const trnSteps = s => [s, String(s || '').replace(/\bautomatic\b/gi, 'auto')].filter((t, i, a) => a.indexOf(t) === i);
const ENG_W = new WeakMap();
function specFitCards(root, force){
  const room = el => el.parentElement.getBoundingClientRect().width;
  const todo = [...(root || document).querySelectorAll('.dcell [data-eng], .dcell [data-trn]')].filter(el => { const w = room(el); return w > 0 && (force || ENG_W.get(el) !== w); });
  if (!todo.length) return;
  const lines = el => (el.firstElementChild || el).getClientRects().length;
  const put = o => { const c = o.c[o.i], el = o.el;
    if (o.side && !!c.f !== !!o.side.dataset.fuel) { o.side.querySelector('.k').textContent = c.f ? 'fuel' : ''; o.side.querySelector('.num').textContent = c.f; if (c.f) o.side.dataset.fuel = '1'; else delete o.side.dataset.fuel; }
    if (c.t === c.full) { if (el.firstElementChild || el.textContent !== c.t) el.textContent = c.t; return; }
    const a = document.createElement('span'), b = document.createElement('span'); a.setAttribute('aria-hidden', 'true'); a.textContent = c.t; b.className = 'sronly'; b.style.cssText = 'user-select:none;-webkit-user-select:none'; b.textContent = c.full; el.replaceChildren(a, b); };
  let live = todo.map(el => { if (el.dataset.trn != null) return {el, c: trnSteps(el.dataset.trn).map(t => ({t, full: el.dataset.trn, f: ''})), i: 0, n: [], side: null};
    const long = el.dataset.eng, cell = el.closest('.dcell'), side = cell && cell.previousElementSibling, fm = long.match(FUEL_END);
    const free = !!(side && side.classList.contains('dcell') && [...cell.parentElement.children].indexOf(cell) % 2 === 1 && (side.dataset.fuel || !side.textContent.trim()));
    const base = fm && free ? long.slice(0, fm.index) : long, c = engSteps(base).map(t => ({t, full: base, f: fm && free ? fm[1] : ''}));
    if (fm && free) c.unshift({t: long, full: long, f: ''});
    return {el, c, i: 0, n: [], side: free ? side : null}; });
  while (live.length) { live.forEach(put);
    live = live.filter(o => { o.n[o.i] = lines(o.el); if (o.n[o.i] < 2) return false; if (++o.i < o.c.length) return true;
      const k = o.n.indexOf(Math.min(...o.n)); if (k !== o.c.length - 1) { o.i = k; put(o); } return false; }); }
  todo.forEach(el => ENG_W.set(el, room(el)));
}
addEventListener('resize', () => specFitCards());
if (window.ResizeObserver) { let w0 = -1; new ResizeObserver(e => { const w = e[0].contentRect.width; if (w === w0) return; w0 = w; specFitCards(); }).observe(main); }
try { document.fonts.ready.then(() => specFitCards(null, true)); document.fonts.addEventListener('loadingdone', () => specFitCards(null, true)); } catch (e) {}
const BIKE_NAMES = {"bmw":["1200gs lc","adv","adventure","c 400 gt","c 400 x","c 600","c 650","c 650 gt","c evolution","ce 02","ce 04","f 450 gs","f 650","f 650 cs","f 650 gs","f 650 gs dakar","f 650 s","f 700 gs","f 750 gs","f 800 gs","f 800 gs adventure","f 800 gt","f 800 r","f 800 s","f 800 st","f 850 gs","f 850 gs adventure","f 900","f 900 gs","f 900 gs adventure","f 900 gs-p","f 900 r","f 900 xr","g 310 gs","g 310 r","g 450 x","g 650","g 650 gs","g 650 gs sertao","gs","gs adventure","gs lc","gsa","hp2","hp2 enduro","hp4","k 100 lt","k 100 rs","k 100 rt","k 1100 lt","k 1100 rs","k 1200 gt","k 1200 lt","k 1200 r","k 1200 rs","k 1200 s","k 1300 gt","k 1300 r","k 1300 s","k 1600 b","k 1600 grand america","k 1600 gt","k 1600 gtl","k1","k100","k75","k75rt","k75s","m 1000","m 1000 r","m 1000 rr","m 1000 rs","m 1000 xr","motorrad","r 100","r 100 cs","r 100 gs","r 100 gs paris-dakar","r 100 gspd","r 100 r","r 100 rs","r 100 rt","r 1100 gs","r 1100 r","r 1100 rs","r 1100 rt","r 1100 s","r 1150 gs","r 1150 gs adventure","r 1150 r","r 1150 rs","r 1150 rt","r 12","r 12 g/s","r 12 nine t","r 12 ninet","r 12 s","r 1200 c","r 1200 cl","r 1200 gs","r 1200 gs adventure","r 1200 r","r 1200 rs","r 1200 rt","r 1200 s","r 1200 st","r 1250 gs","r 1250 gs adventure","r 1250 r","r 1250 rs","r 1250 rt","r 1300 gs","r 1300 gs adventure","r 1300 r","r 1300 rs","r 1300 rt","r 18","r 18 b","r 18 classic","r 18 roctane","r 18 transcontinental","r 65","r 65 gs","r 65 ls","r 80","r 80 g/s","r 80 gs","r 80 rt","r 80 st","r 850 gs","r 850 r","r 900 rt","r nine t","r nine t pure","r nine t scrambler","r nine t urban g/s","r ninet","r1200gs lc","rs","rt","s 1000 r","s 1000 rr","s 1000 xr"],"honda":["599","919","adv150","adv160","aero 50","aero 80","africa twin","africa twin adventure sports","ascot","atc250","atc350x","big red","big ruckus","cb-1","cb1000 hornet","cb1000f","cb1000r","cb1100","cb125","cb300f","cb300r","cb450","cb500 hornet","cb500f","cb500x","cb50r","cb550","cb599","cb650f","cb650r","cb750 hornet e-clutch","cb900","cbf1000","cbf300","cbf300n","cbf600","cbr1000f","cbr1000rr","cbr1100x","cbr125r","cbr250r","cbr300r","cbr500r","cbr600f","cbr600rr","cbr650f","cbr650r","cbr900rr","cbr929rr","cbr954rr","cbx","cg150","cm250c","cm400","cm450","cota 300rr","cota 310rr","cota 4rt 260","cota 4rt 260r","cota 4rt 301rr","cr125r","cr250r","cr500r","cr80r","cr85r","crf100f","crf110f","crf125f","crf150f","crf150r","crf230f","crf230l","crf230m","crf250f","crf250l","crf250r","crf250rx","crf250x","crf300f","crf300l","crf450l","crf450r","crf450rl","crf450rx","crf450x","crf50f","crf70f","crf80f","crosstourer","ctx1300","ctx700","ctx700n","cx500","cx650","dax 125","dn-01","elite 110","elite 125","elite 150","elite 250","elite 50","elite 80","express","ez90","fireblade","foreman","foreman rubicon","forza","fourtrax","fourtrax foreman","fourtrax foreman rubicon","fourtrax rancher","fourtrax recon","fourtrax rincon","fourtrax rubicon","fury","giorno","gold wing","gold wing aspencade","gold wing interstate","gold wing tour","grom","gyro","gyro s","hawk gt","helix","interceptor","interceptor 1000","interceptor 1200","interceptor 250","interceptor 500","interceptor 700","interceptor 750","interceptor 800","interstate","magna v30","magna v42","magna v45","magna v65","metropolitan","metropolitan ii","monkey","navi","nb50","nb50 (aero 50)","nc50","nc50 (express)","nc700jd","nc700jd (nm4)","nc700s","nc700x","nc750jd","nc750jd (nm4)","nc750s","nc750x","nh80","nh80 (aero 80)","nighthawk 250","nighthawk 650","nighthawk 750","nighthawk s","nm4","nn50","nn50 (gyro)","nps50","nps50 (ruckus)","nq50","nq50 (spree)","ns50f","nsr50min","nss250","nss250 (reflex)","nss300","nss300 (forza)","nt1100","nt700v","nu50","nu50 (urban express)","nx125","nx250","nx500","nx650","pacific coast","pcx","pcx125","pcx150","pioneer 1000","pioneer 500","pioneer 520","pioneer 700","rancher","rc213v","rc30","rc45","rc51","rebel 1100","rebel 250","rebel 300","rebel 450","rebel 500","recon","reflex","rincon","rubicon","ruckus","rvt1000r","rvt1000r (rc51)","sabre","sabre v42","sabre v45","sabre v65","sb50p","scl500","se50h","se50ph","se50pi","sh150i","shadow","shadow 1100","shadow 500","shadow 700","shadow 800","shadow ace","shadow ace 750","shadow ace tourer","shadow aero","shadow aero 750","shadow phantom 750","shadow rs 750","shadow sabre","shadow spirit 1100","shadow spirit 750","shadow tourer","shadow vlx","shadow vlx deluxe","silver wing","silverwing","sportrax","spree","st1100","st1100p","st1300","st1300pa","stateline","super cub c125","super hawk","sxs1000m","sxs1000m (pioneer 1000)","sxs1000s","sxs1000s (talon 1000)","sxs500m","sxs500m (pioneer 500)","sxs520m","sxs520m (pioneer 520)","sxs5m2","sxs5m2 (pioneer 520)","sxs700m","sxs700m (pioneer 700)","talon 1000","tg50","tg50 (gyro s)","tlr200","tourist trophy","trail 70","trail125","transalp","trx200d","trx200dn","trx250","trx250x","trx300","trx300ex","trx300exn","trx300fw","trx300fwn","trx300n","trx300x","trx350fe","trx350fm","trx350te","trx350tm","trx400ex","trx400fa","trx400fga","trx400fw","trx400fwn","trx400x","trx420","trx450er","trx450es","trx450fm","trx450r","trx450s","trx500","trx500 (rubicon)","trx680","trx680 (rincon)","trx700ex","trx700xx","trx90x","twinstar","urban express","valkyrie","valkyrie interstate","valkyrie rune","valkyrie tourer","varadero","vf1000f","vf1000f (interceptor 1000)","vf1000r","vf1100","vf1100 (magna v65)","vf1100 (sabre v65)","vf500","vf500 (interceptor 500)","vf500 (magna v30)","vf700","vf700 (interceptor 700)","vf700 (magna v42)","vf700 (sabre v42)","vf750","vf750 (interceptor 750)","vf750 (magna v45)","vf750 (sabre v45)","vfr1200f","vfr1200f (interceptor 1200)","vfr1200x","vfr1200x (crosstourer)","vfr750f","vfr750f (interceptor)","vfr800","vfr800 (interceptor 800)","vt1100","vt1100 (shadow 1100)","vt1100 (shadow ace tourer)","vt1100 (shadow ace)","vt1100 (shadow aero)","vt1100 (shadow sabre)","vt1100 (shadow spirit 1100)","vt1300","vt1300 (fury)","vt1300 (interstate)","vt1300 (sabre)","vt1300 (stateline)","vt500","vt500 (ascot)","vt500 (shadow 500)","vt600","vt600 (shadow vlx deluxe)","vt600 (shadow vlx)","vt700","vt700 (shadow 700)","vt750","vt750 (shadow ace 750)","vt750 (shadow aero 750)","vt750 (shadow phantom 750)","vt750 (shadow rs 750)","vt750 (shadow spirit 750)","vt750 (shadow tourer)","vt800","vt800 (shadow 800)","vtr1000f","vtr1000f (super hawk)","vtr250","vtr250 (interceptor 250)","vtx1300","vtx1800","xl100s","xl125","xl200r","xl250r","xl350r","xl500s","xl600r","xl600v","xl80","xr100r","xr150l","xr200","xr200r","xr250l","xr250r","xr350r","xr400r","xr500r","xr50r","xr600r","xr650l","xr650ll","xr650r","xr70r","xr80r","z50r"],"suzuki":["address v125","b-king","bandit 1200","bandit 1200s","bandit 1250f","bandit 1250s","bandit 400","bandit 600","bandit 600s","bandit 650","bandit 650s","boulevard","boulevard c109r","boulevard c109r/c109rt","boulevard c50","boulevard c50/c50t","boulevard c50t","boulevard c90","boulevard c90 b.o.s.s.","boulevard c90 b.o.s.s./boulevard c90t","boulevard c90/c90t","boulevard c90/c90t, c90 b.o.s.s./c90t b.o.s.s.","boulevard c90t","boulevard m109","boulevard m109r","boulevard m109r b.o.s.s.","boulevard m50","boulevard m90","boulevard m95","boulevard s40","boulevard s50","boulevard s83","burgman 200","burgman 400","burgman 650","c109rt","c50t","c90 b.o.s.s.","c90t","c90t b.o.s.s.","cavalcade","dr-z110","dr-z125","dr-z125l","dr-z250","dr-z400","dr-z400s","dr-z400sm","dr-z4s","dr-z4sm","dr-z50","dr-z70","dr125s","dr200s","dr250f","dr250s","dr350","dr350s","dr650s","ds80","eiger 400","gladius 650","gn125","gs1150","gs450","gs500","gs500f","gs550l","gs700e","gs750","gsx-8r","gsx-8s","gsx-8t","gsx-8tt","gsx-r1000","gsx-r1000r","gsx-r1100","gsx-r600","gsx-r750","gsx-s1000","gsx-s1000f","gsx-s1000gt","gsx-s1000gt+","gsx-s1000gt/gsx-s1000gt+","gsx-s1000gx","gsx-s750","gsx1100","gsx1100g","gsx250r","gsx650f","gw250","hayabusa","intruder 1400","intruder 1500 lc","intruder 750","intruder 800","jr50","jr80","katana 1000","katana 600","katana 750","kingquad 280","kingquad 300","kingquad 400 asi","kingquad 400 fsi","kingquad 450 axi","kingquad 500 axi","kingquad 700 axi","kingquad 750 axi","madura","marauder 1600","marauder 250","marauder 800","ozark 250","quadmaster 50","quadmaster 500","quadracer 450","quadrunner 160","quadrunner 250","quadrunner 500","quadsport 50","quadsport 80","quadsport z250","quadsport z400","quadsport z50","quadsport z90","quv620f","rf600r","rf900r","rm-z250","rm-z450","rm-z450l","rm100","rm125","rm250","rm60","rm65","rm80","rm85","rmx250","rmx450","rmx450z","savage","sp200","sp600","sv1000s","sv650","tl1000r","tl1000s","tu250x","twin peaks 700","v-strom 1000","v-strom 1000xt","v-strom 1050","v-strom 1050xt","v-strom 650","v-strom 650xt","v-strom 800","v-strom 800de","vanvan 200","vinson 500","vs700"],"triumph":["adventurer","america","bobber tfc","bonneville","bonneville bobber","bonneville speedmaster","bonneville t100","bonneville t120","daytona","daytona 1200","daytona 600","daytona 650","daytona 660","daytona 675","daytona 675 r","daytona 900","daytona moto2 765","daytona super iii","explorer","legend 750","legend tt","rocket 3","rocket 3 gt","rocket 3 r","rocket 3 r/gt","rocket 3 storm r/gt","rocket iii","scrambler","scrambler 1200 x","scrambler 1200 xc","scrambler 1200 xe","scrambler 400 x","scrambler 400xc","scrambler 900","speed 400","speed four","speed triple","speed triple 1050","speed triple 1050r","speed triple 1200 rr","speed triple 1200 rs","speed triple 1200 rx","speed triple r","speed triple rs","speed triple s","speed twin","speed twin 1200","speed twin 900","speedmaster","speedmaster 900","sprint","sprint rs","sprint st","street cup","street scrambler","street triple","street triple moto2 edition","street triple moto2tm edition","street triple r","street triple rs","street triple s","street twin","street twin 900","tf250-x","tf450-rc edition","thruxton","thruxton 1200","thruxton 1200r","thruxton 400","thruxton r","thruxton rs","thunderbird","thunderbird commander","thunderbird lt","thunderbird storm","tiger","tiger 1200","tiger 1200 gt","tiger 1200 rally","tiger 800","tiger 850 sport","tiger 900","tiger 900 gt","tiger 900 rally","tiger sport","tiger sport 660","tiger sport 800","tracker 400","trident","trident 660","trident 750","trident 800","trident 900","trophy","trophy 1200","trophy 900","tt600"]};
const BIKE_ONLY = {"aprilia":[["aprilia"],""],"benelli":[["benelli"],""],"buell":[["buell"],""],"can-am":[["can-am","can am","canam"],""],"cfmoto":[["cfmoto","cf moto","cf-moto"],""],"ducati":[["ducati"],""],"gasgas":[["gasgas","gas gas"],""],"harley-davidson":[["harley-davidson","harley davidson","harley","h-d"],""],"husqvarna":[["husqvarna"],""],"indian":[["indian"],""],"kawasaki":[["kawasaki"],""],"ktm":[["ktm"],"x-?bow"],"kymco":[["kymco"],""],"livewire":[["livewire"],""],"moto guzzi":[["moto guzzi","guzzi"],""],"mv agusta":[["mv agusta"],""],"piaggio":[["piaggio"],"porter|ape"],"royal enfield":[["royal enfield","enfield"],""],"vespa":[["vespa"],""],"victory":[["victory"],""],"yamaha":[["yamaha"],""],"zero":[["zero"],""]};
let VED = null, vedBack = null;
const VED_MS = 450;
const vedCard = () => VED && view === 'garage' ? [...main.querySelectorAll('.vlist .card.veh')].find(c => c.dataset.id === VED.id) : null;
function vedRoom(card){
  const first = main.querySelector('.vlist .card.veh'), sum = main.querySelector('.gbar .gsum') || main.querySelector('.gbar'), nav = document.querySelector('nav'); if (!first || !sum || !nav) return 0;
  const top = main.querySelector('.vlist .card.veh, .addwrap') || first;
  const ty = (VED && VED.ty && top.dataset && top.dataset.id === VED.id ? VED.ty : 0) + sortRoom();
  const gap = top.getBoundingClientRect().top - ty - sum.getBoundingClientRect().bottom, y0 = top.getBoundingClientRect().top - ty + scrollY;
  const nt = nav.hidden || !nav.getBoundingClientRect().height ? innerHeight : nav.getBoundingClientRect().top;
  const det = card.querySelector('.vdet'), dh = det ? det.getBoundingClientRect().height : 0;
  return Math.max(0, nt - gap - y0 - (card.getBoundingClientRect().height - VED.node.getBoundingClientRect().height - dh));
}
function vedOff(on){
  const els = [...main.querySelectorAll('.vlist > .card.veh:not(.ved)')];
  if (!on) { els.forEach(e => { if (e.classList.contains('vedoff')) { e.classList.remove('vedoff'); e.style.containIntrinsicSize = ''; } }); return; }
  const rs = els.map(e => e.getBoundingClientRect());
  els.forEach((e, i) => { const off = !(rs[i].bottom > 0 && rs[i].top < innerHeight); if (off) e.style.containIntrinsicSize = rs[i].width.toFixed(2) + 'px ' + rs[i].height.toFixed(2) + 'px'; e.classList.toggle('vedoff', off); });
}
function vedFocus(on, gone){ if (on && !main.classList.contains('vedhide')) vedOff(true); else if (!on) vedOff(false); main.classList.toggle('vedhide', on); if (on) main.classList.remove('gthold'); if (on) main.classList.add('vedfade'); else if (gone) main.classList.remove('vedfade');
  const de = document.documentElement; if (on && !de.classList.contains('vedlock')) { const sbw = innerWidth - de.clientWidth; de.style.setProperty('--sbw', sbw + 'px'); de.classList.toggle('vedgut', sbw > 0); de.classList.add('vedlock'); } else if (!on) { de.classList.remove('vedlock', 'vedgut'); de.style.removeProperty('--sbw'); } }
function vedDet(card){
  const body = card.querySelector('.vbody'); if (!body) return null;
  let det = body.querySelector(':scope > .vdet');
  if (!det) { const els = [...body.children].filter(e => e !== VED.node && !e.matches('.vacts:last-child')); if (!els.length) return null;
    det = document.createElement('div'); det.className = 'vdet'; els[0].before(det); els.forEach(e => det.append(e)); }
  const f = VED.cross || (VED.saved && VED.closing) ? 1 : VED.o == null ? 1 : VED.o;
  if (f >= 1) { det.style.height = '0px'; det.style.opacity = 0; }
  else if (f <= 0) { det.style.height = ''; det.style.opacity = ''; }
  else { det.style.height = ''; const h = det.getBoundingClientRect().height; det.style.height = h * (1 - f) + 'px'; det.style.opacity = 1 - f; }
  return det;
}
function vedAfter(){
  if (!VED) return;
  const card = vedCard(), body = card && card.querySelector('.vbody'), acts = body && body.querySelector('.vacts:last-child');
  if (!acts) { VED = null; vedFocus(false, true); return; }
  card.classList.add('ved'); card.classList.toggle('vlh', !!VED.lh); acts.before(VED.node); vedDet(card);
  if (VED.fadeAt) { const el = performance.now() - VED.fadeAt; if (el < INL_FADE) [...card.children].forEach(e => e.animate([{opacity: 0}, {opacity: 1}], {duration: INL_FADE, delay: -el, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'backwards'})); else VED.fadeAt = 0; }
  const del = VED.del || (VED.del = VED.node.querySelector('#del')); if (del) { acts.lastElementChild.before(del); del.style.opacity = VED.o == null ? 1 : VED.o; }
  const sold = VED.sold || (VED.sold = VED.node.querySelector('#sold')); if (sold) { acts.lastElementChild.before(sold); sold.style.opacity = VED.o == null ? 1 : VED.o; }
  const pend = VED.pend || (VED.pend = VED.node.querySelector('#pend')); if (pend && sold) { sold.before(pend); pend.style.opacity = VED.o == null ? 1 : VED.o; }
  if (VED.ty) vedTy(card);
  if (!VED.closing && !VED.moving) VED.node.style.height = vedRoom(card) + 'px';
}
const vedEase = easeAt;
function vedCross(card){
  const det = card && card.querySelector('.vdet'); if (!det) return 0;
  const was = det.style.height; det.style.height = ''; const r = det.getBoundingClientRect(), hd = r.height; det.style.height = was;
  if (!VED.cross && hd && det.getClientRects().length) { const body = det.parentElement, br = body.getBoundingClientRect(), gh = det.cloneNode(true);
    gh.removeAttribute('id'); gh.querySelectorAll('[id]').forEach(x => x.removeAttribute('id'));
    if (getComputedStyle(body).position === 'static') body.style.position = 'relative';
    Object.assign(gh.style, {position: 'absolute', left: r.left - br.left - body.clientLeft + 'px', top: r.top - br.top - body.clientTop + 'px', width: r.width + 'px', height: hd + 'px', margin: 0, opacity: 1, pointerEvents: 'none', zIndex: 2});
    body.appendChild(gh); gh.animate([{opacity: 1}, {opacity: 0}], {duration: VED_MS, easing: EASE, fill: 'forwards'}).onfinish = () => gh.remove(); }
  VED.cross = true; vedDet(card); return hd; }
const vedLap = () => VED && VED.node ? Math.max(0, -parseFloat(getComputedStyle(VED.node).marginTop) || 0) : 0;
function vedLine(copy){
  const c = vedCard(), a = c && c.querySelector('.vbody > .vacts:last-child'); if (!a || VED.saved) return () => {};
  const cs = getComputedStyle(a), w = parseFloat(cs.borderTopWidth) || 0; if (!w) return () => {};
  const cr = c.getBoundingClientRect(), ar = a.getBoundingClientRect(), ln = document.createElement('i');
  Object.assign(ln.style, {position: 'absolute', left: ar.left - cr.left - c.clientLeft + 'px', top: ar.top - cr.top - c.clientTop + 'px', width: ar.width + 'px', height: w + 'px', background: cs.borderTopColor, pointerEvents: 'none', zIndex: 2});
  if (copy) { c.append(ln); ln.animate([{opacity: 1}, {opacity: 0}], {duration: INL_FADE, easing: EASE, fill: 'forwards'}).onfinish = () => ln.remove(); }
  const col = cs.borderTopColor; a.style.borderTopColor = 'transparent';
  return () => { const a2 = vedCard() && vedCard().querySelector('.vbody > .vacts:last-child'); if (!a2) return; a2.style.borderTopColor = '';
    a2.animate([{borderTopColor: 'transparent'}, {borderTopColor: col}], {duration: INL_FADE, easing: 'cubic-bezier(.45,0,.25,1)'}); };
}
function vedRun(h0, h1, show, fin, solid){
  const node = VED.node, t0 = performance.now(); VED.moving = true; node.style.overflow = 'hidden';
  const back = show ? () => { VED.lh = false; const c = vedCard(), a = c && [...c.querySelectorAll('.vbody > .vacts')].pop(); if (!c) return; c.classList.remove('vlh'); if (a) a.style.borderTopColor = ''; }
    : (VED.saved ? () => {} : (vedLine(true), () => {})); const fin0 = fin; fin = () => { if (show) back(); fin0(); };
  const px = devicePixelRatio || 1, set = e => { const cur = e >= 1 ? h1 : e <= 0 ? h0 : Math.round((h0 + (h1 - h0) * e) * px) / px, f = VED.fold; node.style.height = (f ? h0 : cur) + 'px'; VED.o = show ? (solid ? 1 : e) : 1 - e; node.style.opacity = VED.o;
    const c = vedCard(), b = c && c.querySelector('[data-act="veddone"]'); if (b) b.style.opacity = VED.o; if (VED.del) VED.del.style.opacity = VED.o; if (VED.sold) VED.sold.style.opacity = VED.o; if (VED.pend) VED.pend.style.opacity = VED.o; if (c) vedDet(c);
    const vb = c && c.querySelector('.vbody'), a = vb && [...vb.children].reverse().find(x => x.matches('.vacts'));
    if (a && !f) a.style.transform = `translateY(${(show ? h1 : h0) - cur}px)`;
    if (a && show && !f) a.style.borderTopColor = `color-mix(in srgb, var(--line) ${(e * 100).toFixed(1)}%, transparent)`;
    if (f && vb) { c.style.height = f.closed + (f.cH - f.closed) * (1 - e) + 'px'; vb.style.opacity = 1 - e; } };
  const step = now => { if (!VED || VED.node !== node) return; const p = Math.min(1, Math.max(0, (now - t0) / VED_MS)); set(vedEase(p)); if (p < 1) requestAnimationFrame(step); else { VED.moving = false; node.style.overflow = ''; const c = vedCard(), a = c && [...c.querySelectorAll('.vbody > .vacts')].pop(); if (a) a.style.transform = ''; fin(); } };
  set(0); requestAnimationFrame(step);
}
const vedTy = c => { c.style.transform = VED && VED.ty ? `translateY(${VED.ty}px)` : ''; c.style.position = VED && VED.ty ? 'relative' : ''; c.style.zIndex = VED && VED.ty ? 3 : ''; };
function vedSlide(from, to, sy0, fin, sy1){
  const t0 = performance.now(); VED.sliding = true;
  const set = e => { VED.ty = from + (to - from) * e; if (sy1) scrollTo(0, sy1 * e); else if (sy0) scrollTo(0, sy0 * (1 - e)); const c = vedCard(); if (c) vedTy(c); };
  const step = now => { if (!VED) return; const p = Math.min(1, Math.max(0, (now - t0) / VED_MS)); set(vedEase(p)); if (p < 1) requestAnimationFrame(step); else { VED.sliding = false; fin(); } };
  set(0); requestAnimationFrame(step);
}
function vedOpen(v, auto, from, up){
  if (VED) return;
  vedOff(true);
  const still = SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const node = document.createElement('div'); node.className = 'vedit';
  VED = {id: v.id, node, sold0: !!v.sold, moving: !still, o: still ? 1 : 0, top: false, lh: !still, fadeAt: from && !still ? performance.now() : 0}; openVeh[v.id] = true;
  if (!still) { node.style.height = '0px'; node.style.opacity = 0; }
  vehSheet(v, {host: node, close: vedClose, auto: !!auto});
  if (from || !vedCardOnly(v.id)) render(); else vedAfter(); main.getBoundingClientRect(); vedFocus(true);
  const card = vedCard(); if (!card || !node.isConnected) { VED = null; vedFocus(false, true); return; }
  VED.topHTML = (() => { const t = document.createElement('template'); t.innerHTML = vedCardHTML(v); const nc = t.content.querySelector('.card.veh'); return nc ? vedTop(nc) : ''; })();
  if (node._secFit) node._secFit();
  const land = () => { node.style.opacity = ''; const c = vedCard(); if (!c || !VED || VED.closing) return; node.style.height = vedRoom(c) + 'px';
    const cal = node.querySelector('.dinl'); if (cal && cal._lock && cal.getBoundingClientRect().height) cal._lock();
    const first = main.querySelector('.vlist .card.veh, .addwrap'), to = c.getBoundingClientRect().top - first.getBoundingClientRect().top;
    if (to > 1) { main.style.minHeight = ''; const short = to + innerHeight - document.documentElement.scrollHeight; if (short > 0) main.style.minHeight = main.getBoundingClientRect().height + short + 'px'; }
    if (Math.abs(to) > 1) scrollTo({top: Math.max(0, to), behavior: still ? 'auto' : 'smooth'}); };
  const h0 = from && !still ? Math.max(0, from.height - (card.getBoundingClientRect().height - node.getBoundingClientRect().height)) : 0;
  const slot = main.querySelector('.vlist .card.veh, .addwrap'), sy0 = scrollY, shift = !from && slot ? slot.getBoundingClientRect().top - card.getBoundingClientRect().top : 0, back = Math.max(0, sy0 - sortRoom());
  sortShut();
  if (from) { const cy = card.getBoundingClientRect().top, base = slot ? slot.getBoundingClientRect().top - cy : 0;
    VED.ty = still ? base : from.top - cy; vedTy(card); if (still) { land(); return; }
    const hd = vedCross(card), room = vedRoom(card);
    vedRun(h0 + hd + vedLap(), room, true, () => { if (!VED || VED.closing) return;
      if (up > .5) { main.classList.add('kbfade'); main.getBoundingClientRect(); main.classList.remove('kbup'); setTimeout(() => { if (!main.classList.contains('kbup')) main.classList.remove('kbfade'); }, 350); }
      if (Math.abs(VED.ty - base) > .5) vedSlide(VED.ty, base, 0, () => { if (!VED) return; VED.ty = base; const c = vedCard(); if (c) vedTy(c); land(); }); else land(); }, true); return; }
  if (up > .5) { main.classList.remove('kbup', 'kbfade'); }
  if (Math.abs(shift) < .5 && sy0 < .5) { if (still) land(); else { const hd = vedCross(card); vedRun(h0 + hd + vedLap(), vedRoom(card), true, land, !!from); } return; }
  if (still) { VED.ty = shift; VED.sy0 = back; scrollTo(0, 0); vedTy(card); land(); return; }
  VED.moving = true; VED.sy0 = back; vedSlide(0, shift, sy0, () => { if (!VED || VED.closing) return; const c = vedCard() || card, hd = vedCross(c); vedRun(h0 + hd + vedLap(), vedRoom(c), true, land, !!from); });
}
function vedClose(){
  if (!VED || VED.closing) return; VED.closing = true; dClose(); clearTimeout(VED.panTo); (VED.pan || []).forEach(a => { try { a.finish(); } catch (e) {} });
  const moved = !!VED.ty, back = () => { const c = main.querySelector(`.vlist .card.veh[data-id="${CSS.escape(id)}"]`);
    const els = [...main.querySelectorAll('.vlist > .card.veh, .sechead.soldh, .addwrap, .gbar .gtools')].filter(e => e !== c), rs = els.map(e => e.getBoundingClientRect());
    els.forEach((e, i) => { if (rs[i].bottom > 0 && rs[i].top < innerHeight) e.animate([{opacity: 0}, {opacity: 1}], {duration: VED_MS, easing: EASE, fill: 'backwards'}); }); };
  const saved = !!VED.saved, after = VED.after;
  const node = VED.node, id = VED.id, end = () => { const still = SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const was = VED.top && !still ? new Map([...main.querySelectorAll('.vlist .card.veh')].map(c => [c.dataset.id, c.getBoundingClientRect().top])) : null;
    const c0 = was && vedCard(), gr = c0 && c0.getBoundingClientRect(), gh = c0 && c0.cloneNode(true);
    if (gh) { gh.removeAttribute('id'); gh.querySelectorAll('[id], .vedit').forEach(x => x.id ? x.removeAttribute('id') : x.remove()); }
    if (saved) openVeh[id] = false;
    VED = null; node.remove(); vedBack = {id, t: Date.now()}; main.style.minHeight = ''; vedFocus(false, true); if (was || !vedCardOnly(id)) render(); walkPrune();
    if (was) main.querySelectorAll('.vlist .card.veh').forEach(c => { if (c.dataset.id === id && gh) { c.animate([{opacity: 0}, {opacity: 1}], {duration: INL_FADE, easing: 'cubic-bezier(.45,0,.25,1)'}); return; }
      const t0 = was.get(c.dataset.id); if (t0 == null) return; const dy = t0 - c.getBoundingClientRect().top; if (Math.abs(dy) > .5) { c.style.zIndex = 1; c.animate([{transform: `translateY(${dy}px)`}, {transform: 'none'}], {duration: VEH_MS, easing: VEH_EASE}).onfinish = () => { c.style.zIndex = ''; }; } });
    if (gh) { const list = main.querySelector('.vlist:not(.soldlist)'); if (list) { if (getComputedStyle(list).position === 'static') list.style.position = 'relative'; const lr = list.getBoundingClientRect();
      Object.assign(gh.style, {position: 'absolute', left: gr.left - lr.left + 'px', top: gr.top - lr.top + 'px', width: gr.width + 'px', height: gr.height + 'px', margin: 0, zIndex: 0, pointerEvents: 'none', transform: ''});
      list.append(gh); gh.animate([{opacity: 1}, {opacity: 0}], {duration: INL_FADE, easing: EASE, fill: 'forwards'}).onfinish = () => gh.remove(); } }
    if (after) after(); };
  const sy0 = VED.sy0 || 0;
  if (SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches || !node.isConnected) { if (sy0) scrollTo(0, sy0); end(); vedBack = null; return; }
  if (saved) { const c = vedCard(), vb = c && c.querySelector('.vbody'), acts = vb && [...vb.children].reverse().find(x => x.matches('.vacts'));
    if (vb) VED.fold = {cH: c.getBoundingClientRect().height, closed: c.getBoundingClientRect().height - vb.getBoundingClientRect().height};
    const nv = findVeh(id), swap = !!nv && !!nv.sold !== !!VED.sold0;
    const flip = () => { const c0 = vedCard(), y0 = c0 ? c0.getBoundingClientRect().top : null; end(); const c = main.querySelector(`.vlist .card.veh[data-id="${CSS.escape(id)}"]`);
      main.querySelectorAll('.vlist > .card.veh, .sechead.soldh, .addwrap, .gbar .gtools').forEach(e => { if (e !== c) e.animate([{opacity: 0}, {opacity: 1}], {duration: VED_MS, easing: EASE, fill: 'backwards'}); });
      if (c && y0 != null) { const dy = y0 - c.getBoundingClientRect().top; if (Math.abs(dy) > .5) { c.style.position = 'relative'; c.style.zIndex = 3; c.animate([{transform: `translateY(${dy}px)`}, {transform: 'none'}], {duration: VED_MS, easing: EASE}).onfinish = () => { c.style.zIndex = ''; c.style.position = ''; }; } } };
    vedRun(node.getBoundingClientRect().height, 0, false, swap ? flip : moved ? () => { vedFocus(false); vedSlide(VED.ty, 0, 0, end, VED.sy0); } : () => { end(); back(); }); return; }
  const hd = VED.cross ? vedCross(vedCard()) : 0, end2 = () => { end(); if (!hd) return; const c = main.querySelector(`.vlist .card.veh[data-id="${CSS.escape(id)}"] .vbody`);
    if (c) [...c.children].filter(e => !e.matches('.vacts:last-child')).forEach(e => e.animate([{opacity: 0}, {opacity: 1}], {duration: INL_FADE, easing: 'cubic-bezier(.45,0,.25,1)'}));
    const a = c && c.querySelector(':scope > .vacts:last-child'); if (a) a.animate([{borderTopColor: 'transparent'}, {borderTopColor: getComputedStyle(a).borderTopColor}], {duration: INL_FADE, easing: 'cubic-bezier(.45,0,.25,1)'}); };
  vedRun(node.getBoundingClientRect().height, hd ? hd + vedLap() : 0, false, moved ? () => { vedFocus(false); vedSlide(VED.ty, 0, 0, end2, VED.sy0); } : () => { end2(); back(); });
}
function vedDelete(id){
  const card = vedCard(), node = VED.node, still = SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
  VED.closing = true; dClose();
  const r = card && card.getBoundingClientRect(), gh = card && !still ? card.cloneNode(true) : null;
  if (gh) { gh.removeAttribute('id'); gh.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')); }
  VED = null; node.remove(); main.style.minHeight = ''; vedFocus(false, true); walkPrune();
  gDelHold = Date.now() + INL_FADE + VED_MS + 50; gOp({kind: 'vehicle', id, op: 'del'});
  gEmptyFade = 0; main.querySelectorAll('.addwrap.gain').forEach(a => { a.classList.remove('gain'); a.style.animationDelay = ''; });
  if (still) return;
  const list = main.querySelector('.vlist:not(.soldlist)') || main.querySelector('.vlist');
  if (gh && list) { if (getComputedStyle(list).position === 'static') list.style.position = 'relative'; const lr = list.getBoundingClientRect();
    Object.assign(gh.style, {position: 'absolute', left: r.left - lr.left + 'px', top: r.top - lr.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: 0, transform: '', zIndex: 2, pointerEvents: 'none'});
    list.append(gh); gh.animate([{opacity: 1}, {opacity: 0}], {duration: INL_FADE, easing: EASE, fill: 'forwards'}).onfinish = () => gh.remove(); }
  main.querySelectorAll('.vlist > .card.veh, .sechead.soldh, .addwrap').forEach(e => { if (e !== gh) e.animate([{opacity: 0}, {opacity: 1}], {duration: VED_MS, delay: gh ? INL_FADE : 0, easing: EASE, fill: 'backwards'}); });
}
addEventListener('pointerdown', e => {
  if (!VED || VED.closing || sheet.classList.contains('open')) return;
  if (e.target.closest('nav')) { if (VED.node._flush) VED.node._flush(); return; }
  if (e.target.closest('.card.veh.ved, .dpop, .toast')) return;
  vedDone(true);
}, true);
function vedDone(shut){ if (!VED || VED.closing || VED.going) return; const V = VED, go = () => { if (VED !== V || V.closing) return; if (shut) V.saved = true; vedClose(); };
  const held = () => V.node._held && V.node._held() ? V.node._heldAsk().then(y => { if (y) go(); else V.going = false; }) : go();
  if (V.node._flush) { V.going = true; V.node._flush().then(held, held); } else go(); }
addEventListener('beforeunload', e => { if (VED && VED.node && VED.node._held && VED.node._held()) { e.preventDefault(); e.returnValue = ''; } });
const vedCardHTML = v => { const n = (myVehicles() || []).filter(x => !!x.sold === !!v.sold).length; return vehCard(v, {own: true, grip: n > 1, site: SITE_PROFILES.includes(ME.username), noBuy: NO_BUY.includes(ME.username)}); };
function vedOrderSame(){
  const all = myVehicles() || [], act = all.filter(v => !v.sold), sold = all.filter(v => v.sold);
  const want = gOrder(sortVehBy(act)).map(v => v.id).join(' ') + ' | ' + sortVehBy(sold).map(v => v.id).join(' ');
  const have = [...main.querySelectorAll('.vlist:not(.soldlist) > .card.veh')].map(c => c.dataset.id).join(' ') + ' | ' + [...main.querySelectorAll('.vlist.soldlist > .card.veh')].map(c => c.dataset.id).join(' ');
  return want === have;
}
function vedCardOnly(id){
  if (view !== 'garage') return null;
  const old = main.querySelector(`.vlist .card.veh[data-id="${CSS.escape(id)}"]`), v = findVeh(id); if (!old || !v || !vedOrderSame()) return null;
  const t = document.createElement('template'); t.innerHTML = vedCardHTML(v); const nc = t.content.querySelector('.card.veh'); if (!nc) return null;
  old.replaceWith(nc); specFitCards(nc); requestAnimationFrame(() => specFitCards(nc)); fitPlates(nc);
  gSumNow();
  return nc;
}
const vedTop = nc => [...nc.children].filter(e => !e.matches('.vbody')).map(e => e.outerHTML).join('');
function vedPatch(){
  if (VED.closing) return true;
  const card = vedCard(); if (!card || VED.moving || !VED.node.isConnected) return false;
  if (VED.panT && performance.now() < VED.panT) { clearTimeout(VED.panTo); const V = VED; VED.panTo = setTimeout(() => { if (VED === V && view === 'garage') vedPatch(); }, VED.panT - performance.now() + 20); return true; }
  const v = findVeh(VED.id), body = card.querySelector(':scope > .vbody'), acts = body && body.querySelector(':scope > .vacts:last-child'); if (!v || !acts) return false;
  const t = document.createElement('template'); t.innerHTML = vedCardHTML(v);
  const nc = t.content.querySelector('.card.veh'), nb = nc && nc.querySelector(':scope > .vbody'); if (!nb) return false;
  const still = SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mt = e => e ? parseFloat(getComputedStyle(e).marginTop) || 0 : 0, hd0 = card.querySelector(':scope > .vhead'), h0 = hd0 ? hd0.getBoundingClientRect().height : 0, n0 = VED.node.getBoundingClientRect().height, a0 = mt(acts), vs0 = hd0 && hd0.querySelector('.vs') ? hd0.querySelector('.vs').innerHTML : '', vnTop = h => { const n = h && h.querySelector('.vn'); return n ? n.getBoundingClientRect().top - h.getBoundingClientRect().top : null; }, y0 = vnTop(hd0);
  const cl = nc.className; card.className = cl; card.classList.add('ved'); card.classList.toggle('vlh', !!VED.lh);
  [...body.children].forEach(e => { if (e !== VED.node && e !== acts) e.remove(); });
  [...nb.children].forEach(e => { if (!e.matches('.vacts:last-child')) VED.node.before(e); }); vedDet(card);
  const top = vedTop(nc), same = top === VED.topHTML; VED.topHTML = top;
  gSumNow();
  if (!same) { [...card.children].forEach(e => { if (e !== body) e.remove(); }); [...nc.children].forEach(e => { if (e !== nb) body.before(e); }); fitPlates(card); }
  const hd = card.querySelector(':scope > .vhead'), h1 = hd ? hd.getBoundingClientRect().height : 0, n1 = vedRoom(card), a1 = mt(acts); VED.node.style.height = n1 + 'px';
  if (!still && hd) { const o = {duration: VEH_MS, easing: VEH_EASE}, pan = VED.pan = [];
    if (Math.abs(h1 - h0) > .5 && h0) { const y1 = vnTop(hd); hd.style.overflow = 'hidden'; const a = hd.animate([{height: h0 + 'px'}, {height: h1 + 'px'}], o); a.onfinish = () => { hd.style.overflow = ''; }; pan.push(a);
      const mid = hd.querySelector('.vmid'), k = y0 != null && y1 != null ? (y0 - y1) + (h1 - h0) / 2 : 0;
      if (mid && Math.abs(k) > .1) pan.push(mid.animate([{transform: `translateY(${k}px)`}, {transform: 'none'}], o)); }
    if (Math.abs(a1 - a0) > .1) pan.push(acts.animate([{marginTop: a0 + 'px'}, {marginTop: a1 + 'px'}], o));
    if (Math.abs(n1 - n0) > .5) pan.push(VED.node.animate([{height: n0 + 'px'}, {height: n1 + 'px'}], o));
    if (pan.length) VED.panT = performance.now() + VEH_MS;
    const vs = hd.querySelector('.vs'); if (!same && vs && vs.innerHTML !== vs0) { const was = new Set([...(new DOMParser().parseFromString('<div>' + vs0 + '</div>', 'text/html').body.firstChild.children)].map(e => e.tagName + '.' + e.className));
      [...vs.children].forEach(e => { if (!was.has(e.tagName + '.' + e.className)) e.animate([{opacity: 0}, {opacity: 1}], o); }); } }
  return true;
}
addEventListener('resize', () => { const c = vedCard(); if (c && !VED.closing && !VED.moving) VED.node.style.height = vedRoom(c) + 'px'; });
['pointerdown', 'click'].forEach(t => document.addEventListener(t, e => {
  if (!VED || VED.closing || !VED.moving) return; const c = vedCard();
  if (c && c.contains(e.target)) { e.preventDefault(); e.stopPropagation(); }
}, true));
let IED = null;
const iedCard = () => IED && view === 'garage' ? main.querySelector(`.vlist .card.veh[data-id="${CSS.escape(IED.car)}"]`) : null;
const iedStill = () => SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
const iedUls = root => [...root.querySelectorAll(':scope > ul.list.parts')].filter(u => !(u.children.length === 1 && u.firstElementChild.classList.contains('ppaint')));
function iedPlace(card){
  const body = card.querySelector(':scope > .vbody'), acts = body && body.querySelector(':scope > .vacts:last-child'); if (!acts) return false;
  const own = IED.id && body.querySelector(`.ptap[data-p="${CSS.escape(IED.id)}"]`), row = own && own.closest('li');
  if (row) { row.after(IED.li); row.remove(); }
  else { let ul = iedUls(body).pop(); if (!ul) { ul = document.createElement('ul'); ul.className = 'list parts'; acts.before(ul); } ul.append(IED.li); }
  if (IED.ok) acts.append(IED.ok);
  card.classList.add('iedon'); return true;
}
function iedAfter(){
  if (!IED) return; const card = iedCard();
  if (!card || !card.classList.contains('open') || !iedPlace(card)) { IED = null; }
}
function iedPatch(){
  const card = iedCard(), v = IED && findVeh(IED.car); if (!card || !v || !IED.li.isConnected) return false;
  const t = document.createElement('template'); t.innerHTML = vedCardHTML(v);
  const nc = t.content.querySelector('.card.veh'), body = card.querySelector(':scope > .vbody'), nb = nc && nc.querySelector(':scope > .vbody'), ul = IED.li.parentElement; if (!nb || !body || !ul) return false;
  card.className = nc.className; card.classList.add('iedon');
  [...card.children].forEach(e => { if (e !== body) e.remove(); }); [...nc.children].forEach(e => { if (e !== nb) body.before(e); });
  const nul = iedUls(nb).pop();
  [...ul.children].forEach(e => { if (e !== IED.li) e.remove(); });
  if (nul) { const rows = [...nul.children], at = IED.id ? rows.findIndex(r => r.querySelector(`.ptap[data-p="${CSS.escape(IED.id)}"]`)) : -1;
    rows.forEach((r, i) => { if (i === at) return; if (at < 0 || i < at) IED.li.before(r); else ul.append(r); }); }
  [...body.children].forEach(e => { if (e !== ul) e.remove(); });
  let past = false; [...nb.children].forEach(e => { if (e === nul) { past = true; return; } if (past) body.append(e); else ul.before(e); });
  if (!nul && !body.querySelector(':scope > .vacts:last-child')) return false;
  if (!nul) { const acts = body.querySelector(':scope > .vacts:last-child'); acts.before(ul); }
  gSumNow();
  { const acts = body.querySelector(':scope > .vacts:last-child'); if (IED.ok && acts && IED.ok.parentElement !== acts) acts.append(IED.ok); }
  fitPlates(card); return true;
}
function iedVals(){
  const li = IED.li, name = lc(li.querySelector('.ien').value.trim()), raw = li.querySelector('.iepa').value.replace(/[$,\s]/g, ''), d = li.querySelector('.iepd').value;
  const c = raw === '' || /^0*\.?0*$/.test(raw) ? null : parseAmt(raw);
  return {name, price: c == null ? null : c / 100, bad: raw !== '' && c == null && !/^0*\.?0*$/.test(raw), date: ISO_RE.test(d) ? d : IED.undated ? null : todayISO()};
}
function iedSave(quiet){
  if (!IED) return; const x = iedVals(), li = IED.li;
  if (!x.name) { if (IED.id && !quiet) li.querySelector('.ien').classList.add('bad'); return; }
  if (x.bad) { li.querySelector('.iepa').classList.add('bad'); return; }
  const f = {vehicle: IED.car, name: x.name, price: x.price, date: x.date}, sig = JSON.stringify(f); if (sig === IED.sig) return;
  if (!IED.id) IED.id = newId('i');
  else { const was = JSON.parse(IED.sig); for (const k of ['name', 'price', 'date']) if (f[k] === was[k]) delete f[k]; }
  IED.sig = sig; gOp({kind: 'item', id: IED.id, fields: f});
}
function iedTools(show){ const g = main.querySelector('.gbar .gtools'); if (!g || iedStill()) return;
  g.animate(show ? [{opacity: 0}, {opacity: 1}] : [{opacity: 1, visibility: 'visible'}, {opacity: 0, visibility: 'visible'}], {duration: VED_MS, easing: EASE}); }
function iedOpen(car, pid){
  if (VED) return;
  const swap = !!IED;
  if (IED) { if (IED.car === car && IED.id === pid) return; iedClose(false, true); }
  const v = findVeh(car); if (!v) return; const part = pid ? v.parts.find(p => p.id === pid) : null; if (pid && !part) return;
  const t = todayISO(), undated = !!part && !part.date, card0 = main.querySelector(`.vlist .card.veh[data-id="${CSS.escape(car)}"]`), row0 = pid && card0 && card0.querySelector(`.ptap[data-p="${CSS.escape(pid)}"]`);
  const h0 = row0 ? row0.closest('li').getBoundingClientRect().height : 0;
  const li = document.createElement('li'); li.className = 'iedli';
  li.innerHTML = `<input class="field ien" placeholder="what was it? (tires, oil change, etc)" autocomplete="off" autocapitalize="none" enterkeyhint="next" maxlength="80" value="${part ? esc(part.label || part.name) : ''}" aria-label="what was it">
    <div class="iedrow"><label class="pdate nol"><span>price</span><input class="iepa" inputmode="decimal" placeholder="${matchMedia('(max-width: 600px)').matches ? 'price' : '$0'}" autocomplete="off" enterkeyhint="done" value="${part && part.price != null ? '$' + moneyTxt(part.price / 100) : ''}" aria-label="price"></label>
      <label class="pdate nol"><span>date</span><input class="iepd" type="date" value="${undated ? '' : part ? esc(part.date) : t}" max="${t}" aria-label="date"></label></div>`;
  const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'ieddone'; ok.textContent = 'done';
  let del = null; if (part) { del = document.createElement('button'); del.type = 'button'; del.className = 'dellink iedel'; del.textContent = 'delete item'; const da = document.createElement('div'); da.className = 'iedacts'; da.append(del); li.append(da); }
  IED = {car, id: pid || null, li, del, ok, undated, sig: part ? JSON.stringify({vehicle: car, name: part.label || part.name, price: part.price == null ? null : part.price / 100, date: part.date}) : null};
  openVeh[car] = true; render();
  const card = iedCard(); if (!card || !li.isConnected) { IED = null; return; }
  if (!swap) { iedTools(false); sortShut(); }
  deskControls(li); commaInput(li.querySelector('.iepa'), '$');
  const nm = li.querySelector('.ien'), pa = li.querySelector('.iepa'), pd = li.querySelector('.iepd');
  nm.addEventListener('input', () => nm.classList.remove('bad')); pa.addEventListener('input', () => pa.classList.remove('bad'));
  nm.addEventListener('blur', () => { if (!iedOff && !iedOwn) iedSave(); }); pa.addEventListener('blur', () => { if (!iedOff && !iedOwn) iedSave(); }); pd.addEventListener('change', () => iedSave());
  nm.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); pa.focus(); });
  pa.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); iedClose(); });
  pa.addEventListener('keydown', e => { if (e.key !== 'Tab' || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return; const db = li.querySelector('.pdate .dbtn'); if (!db) return; e.preventDefault(); db.focus({preventScroll: true}); db.click(); });
  ok.onclick = () => iedClose();
  { const d = del; if (d) armDelete(d, 'this can’t be undone.', () => { const id = IED && IED.id; if (!id) return;
    const car = IED.car, nx = IED.li.nextElementSibling, np = nx && nx.querySelector('.ptap'), nid = np ? np.dataset.p : null;
    const cardOf = () => main.querySelector(`.vlist .card.veh[data-id="${CSS.escape(car)}"]`), rowB = () => { const c = cardOf(), a = c && c.querySelector('.vbody > .vacts:last-child'); return a ? a.getBoundingClientRect().bottom - c.getBoundingClientRect().top : null; }, b0 = rowB();
    iedClose(true, true); gDelHold = Date.now() + VEH_MS + VED_MS + 50; gOp({kind: 'item', id, op: 'del'});
    const c = cardOf(), acts = c && c.querySelector('.vbody > .vacts:last-child'), b1 = rowB(); if (!acts || iedStill()) return;
    const nr = nid && c.querySelector(`.ptap[data-p="${CSS.escape(nid)}"]`), t = (nr && nr.closest('li')) || acts, d = b0 != null && b1 != null ? b0 - b1 : 0, m = parseFloat(getComputedStyle(t).marginTop) || 0;
    if (Math.abs(d) > .5) t.animate([{marginTop: m + d + 'px'}, {marginTop: m + 'px'}], {duration: VEH_MS, easing: VEH_EASE});
    acts.querySelectorAll(':scope > :is(.addpart, .editveh)').forEach(e => e.animate([{opacity: 0}, {opacity: 1}], {delay: VEH_MS, duration: VED_MS, easing: EASE, fill: 'backwards'}));
    iedTools(true); }); }
  if (!iedStill()) { const h1 = li.getBoundingClientRect().height; li.style.overflow = 'hidden';
    li.animate([{height: h0 + 'px'}, {height: h1 + 'px'}], {duration: VEH_MS, easing: VEH_EASE}).onfinish = () => { li.style.overflow = ''; };
    [...li.children].forEach(e => e.animate([{opacity: 0}, {opacity: 1}], {duration: VEH_MS, easing: VEH_EASE})); }
  if (!part || DESK()) { nm.focus({preventScroll: true}); nm.setSelectionRange(nm.value.length, nm.value.length); }
  if (!DESK()) setTimeout(() => { if (IED && IED.li === li) li.scrollIntoView({block: 'nearest', behavior: 'smooth'}); }, 350);
}
function iedClose(gone, swap){
  if (!IED || IED.done) return; IED.done = true; dClose();
  if (!gone) iedSave(true);
  if (!swap && !iedStill()) gDelHold = Math.max(gDelHold || 0, Date.now() + VEH_MS + VED_MS + 50);
  const li = IED.li, id = gone ? null : IED.id, h0 = li.isConnected ? li.getBoundingClientRect().height : 0, car = IED.car;
  const rowB = () => { const c = main.querySelector(`.vlist .card.veh[data-id="${CSS.escape(car)}"]`), a = c && c.querySelector('.vbody > .vacts:last-child'); return a ? a.getBoundingClientRect().bottom - c.getBoundingClientRect().top : null; }, b0 = rowB();
  if (document.activeElement && li.contains(document.activeElement)) document.activeElement.blur();
  IED = null; render(); if (!swap) iedTools(true);
  const card = main.querySelector(`.vlist .card.veh[data-id="${CSS.escape(car)}"]`); if (!card || iedStill() || !h0) return;
  if (!swap) card.querySelectorAll('.vbody > .vacts:last-child > :is(.addpart, .editveh)').forEach(e => e.animate([{opacity: 0}, {opacity: 1}], {delay: VEH_MS, duration: VED_MS, easing: EASE, fill: 'backwards'}));
  const row = id && card.querySelector(`.ptap[data-p="${CSS.escape(id)}"]`), r = row && row.closest('li');
  if (r) { const h1 = r.getBoundingClientRect().height; r.style.overflow = 'hidden'; r.animate([{height: h0 + 'px'}, {height: h1 + 'px'}], {duration: VEH_MS, easing: VEH_EASE}).onfinish = () => { r.style.overflow = ''; };
    row.animate([{opacity: 0}, {opacity: 1}], {duration: VEH_MS, easing: VEH_EASE}); return; }
  const acts = card.querySelector('.vbody > .vacts:last-child'); if (!acts) return;
  const b1 = rowB(), d = b0 != null && b1 != null ? b0 - b1 : h0, m = parseFloat(getComputedStyle(acts).marginTop) || 0;
  if (Math.abs(d) > .5) acts.animate([{marginTop: m + d + 'px'}, {marginTop: m + 'px'}], {duration: VEH_MS, easing: VEH_EASE});
}
let iedOff = false;
let iedOwn = false;
addEventListener('pointerdown', e => { iedOff = false; iedOwn = !!(IED && !IED.done && ((IED.ok && IED.ok.contains(e.target)) || (IED.del && IED.del.contains(e.target)))); if (!IED || IED.done) return; if (IED.li.contains(e.target) || (IED.del && IED.del.contains(e.target)) || (IED.ok && IED.ok.contains(e.target)) || e.target.closest('.dpop, .toast')) return; iedOff = true; }, true);
addEventListener('click', () => { if (iedOff) { iedOff = false; iedClose(); } }, true);
['pointerup', 'pointercancel'].forEach(t => addEventListener(t, () => { if (iedOff) setTimeout(() => { if (iedOff) { iedOff = false; iedClose(); } }, 0); }, true));
const THEME_KEY = 'lebs.v2.theme';
const THEME_ICONS = {'': '<rect x="3.5" y="5" width="17" height="11.5" rx="2"/><path d="M9 20h6M12 16.5V20"/>', light: '<circle cx="12" cy="12" r="3.6"/><path d="M12 3.2v2.2M12 18.6v2.2M3.2 12h2.2M18.6 12h2.2M5.8 5.8l1.5 1.5M16.7 16.7l1.5 1.5M5.8 18.2l1.5-1.5M16.7 7.3l1.5-1.5"/>', dark: '<path d="M19.6 14.4A8 8 0 0 1 9.6 4.4a8 8 0 1 0 10 10z"/>'};
const themeNow = () => { try { const t = localStorage.getItem(THEME_KEY); return t === 'light' || t === 'dark' ? t : ''; } catch (e) { return ''; } };
const themeHTML = () => { const now = themeNow(); return `<div class="thm" role="group" aria-label="the site's look on this device">${[['', 'this device’s own'], ['light', 'light'], ['dark', 'dark']].map(([t, l]) => `<button class="${t === now ? 'on' : ''}" data-act="theme" data-t="${t}" aria-pressed="${t === now}" aria-label="${l}"><svg viewBox="0 0 24 24" aria-hidden="true">${THEME_ICONS[t]}</svg></button>`).join('')}</div>`; };
function themePick(t){
  try { if (t) localStorage.setItem(THEME_KEY, t); else localStorage.removeItem(THEME_KEY); } catch (e) {}
  if (window.themeSet) window.themeSet(t || null);
  applyAccent(); render();
}
function profilePageHTML(){
  if (!ME) return '';
  return `<header class="top who">${dot(ME.color, 'big', ME.username)}<h1 class="ttl">@${esc(ME.username)}${vb(ME)}</h1></header>${ME.created || isAdmin() ? `<div class="gbar"><p class="gsum">${ME.created ? `joined ${MON[new Date(ME.created).getMonth()]} ${new Date(ME.created).getFullYear()}` : ''}</p>${isAdmin() ? `<button class="apill" data-view="admin">admin${ME.waitlist_new ? '<i class="abadge" aria-label="needs attention"></i>' : ''}</button>` : ''}</div>` : ''}${profileHTML()}`;
}
function profileHTML(){
  return `${colorCardHTML()}
  ${ME.kind === 'dealer' ? `<h2 class="sechead">dealer</h2><section class="card prof"><div class="row"><button class="rowbtn" data-act="dlrset">website and locations</button></div></section>` : ''}
  <h2 class="sechead">privacy<span class="pstat" id="pstat">${privStat(ME.private)}</span></h2>
  <section class="card prof">
    <div class="row"><span class="k wide strong">private garage</span><button class="switch ${ME.private ? 'on' : ''}" data-act="ptog" data-p="private" aria-label="private garage"><i></i></button></div>
    ${[['hide_prices', 'hide prices'], ['hide_owned', 'hide time owned'], ['hide_items', 'hide items'], ['hide_plates', 'hide plates'], ['hide_sold', 'hide sold vehicles']].filter(x => x[0] !== 'hide_items' || itemsOn()).map(([p, t]) =>
      `<div class="row"><span class="k wide">${t}</span><button class="switch ${ME[p] || ME.private ? 'on' : ''} ${ME.private ? 'locked' : ''}" data-act="ptog" data-p="${p}" aria-label="${t}" ${ME.private ? 'aria-disabled="true"' : ''}><i></i></button></div>`).join('')}
    <p class="hint" id="privhint">${privHint(ME.private)}</p>
  </section>
  <section class="card prof">
    <div class="row"><div class="rowbtn emrow" data-act="emedit" role="button" tabindex="0"><span class="eml">${ME.email ? 'email' : 'add email'}</span><span class="emb${ME.email ? '' : ' noem'}"><span class="emv">${esc(ME.email || '')}</span>${ME.email ? '' : PEN_SVG}</span></div></div>
    <div class="row"><button class="rowbtn" data-act="pw">${pwFresh() ? 'set password<i class="rdot" aria-label="not set yet"></i>' : 'change password' + (keyMissing() ? '<i class="rdot" aria-label="your private fields aren’t locked yet"></i>' : '')}</button></div>
    <div class="row"><button class="rowbtn" data-act="devices">devices</button></div>
    <div class="row"><span class="k wide uvk">appearance</span>${themeHTML()}</div>
    ${cryRowHTML()}
    <div class="row"><button class="rowbtn" data-act="export">download your garage</button></div>${typeof profileExtraRows === 'function' ? profileExtraRows() : ''}
    <div class="row"><button class="rowbtn" data-act="csvimp">add from a csv</button></div>
    ${isAdmin() ? `<div class="row tap ivr" data-act="ivmake"><span class="k wide uvk">invite<span class="ivf"> a friend</span></span>${IV_GEN}</div>`
      : `<div class="row ivr ${ME.invite ? '' : 'tap'}" ${ME.invite ? '' : 'data-act="ivmake"'}><span class="k wide uvk">invite<span class="ivf"> a friend</span></span>${ME.invite ? '' : IV_GEN}${ME.invite ? `${IV_CP}<button class="ivcode mono ${ME.invite.frozen ? 'off' : ''}" data-act="ivcode" aria-label="copy your invite link"><span class="ivt">${esc(ME.invite.code)}</span></button>` : ''}</div>`}
    <div class="row"><button class="rowbtn" data-act="feedback">submit feedback</button></div>
    <div class="row"><button class="rowbtn out" data-act="logout">log out</button></div>
    ${isAdmin() ? '' : '<div class="row"><button class="rowbtn dim" data-act="delacct">delete account</button></div>'}
  </section>`;
}
let gaddFade = 0, gPrevN = null;
const GLOBE_SVG = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.6"/><ellipse cx="10" cy="10" rx="3.3" ry="7.6"/><path d="M2.4 10h15.2"/></svg>';
const SLOCK_SVG = '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3.5" y="8.6" width="13" height="9" rx="2.2"/><path d="M6.5 8.6V5.9a3.5 3.5 0 0 1 7 0V8.6"/></svg>';
const privStat = on => `status: <b class="${on ? 'priv' : 'pub'}">${on ? 'private' : 'public'}<i class="sti">${on ? SLOCK_SVG : GLOBE_SVG}</i></b>`;
const pwWord = (list, k, w, i) => `<span class="pw ${w.wl ? 'wl' : ''}" data-k="${list}:${k}#${i}">${w.t}</span>`;
const pwList = (list, a) => a.map(([k, words], n) => {
  const ws = words || k.split(' ').map(t => ({t}));
  const sep = n < a.length - 2 ? ',' : n === a.length - 2 ? '&nbsp;and' : '';
  let g = ws.length - 1; if (sep) while (g > 0 && ws[g].wl) g--; else g = 0;
  const piece = (w, i) => (i ? `<span class="${w.wl ? 'wl' : ''}"> </span>` : '') + pwWord(list, k, w, i);
  const free = ws.slice(0, g).map(piece).join(''), glued = ws.slice(g).map((w, j) => piece(w, g + j)).join('');
  return free + (sep || glued ? `<span class="pwg">${glued}${sep ? `<span class="pw psep" data-k="${list}:${sep === ',' ? k + '~' : '&and'}">${sep}</span>` : ''}</span>` : '') + (n < a.length - 1 ? ' ' : '');
}).join('');
const privHint = on => {
  const parts = [['vehicles', true], ['prices', !ME.hide_prices], ['time owned', !ME.hide_owned], ['items', !ME.hide_items], ['plates', !ME.hide_plates], ['sold vehicles', !ME.hide_sold]].filter(x => x[0] !== 'items' || itemsOn());
  if (on) return `<span class="pl"><i class="vis g"></i>others see:</span> your color and username only`;
  const shown = parts.filter(x => x[1]).map(x => [x[0]]), hidden = parts.filter(x => !x[1]).map(x => [x[0]]);
  if (!ME.hide_sold) shown.push(['public sold prices']);
  return `<span class="pl"><i class="vis g"></i>others see:</span> your ${pwList('s', shown)}`
    + `<br><br><span class="pl"><i class="vis r"></i>only you see:</span> your ${pwList('h', [...hidden, ['sold prices', [{t: 'private'}, {t: 'sold'}, {t: 'prices'}]], ['vin'], ['title', [{t: 'title'}, {t: 'no', wl: 1}]], ['reg', [{t: 'registration'}, {t: 'expiration', wl: 1}, {t: 'date'}]]])}`;
};
function hintFlip(hint, html){
  const still = SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (still || !hint) { if (hint) hint.innerHTML = html; return; }
  const old = new Map([...hint.querySelectorAll('[data-k]')].map(e => [e.dataset.k, {r: e.getBoundingClientRect(), h: e.innerHTML}]));
  const h0 = hint.getBoundingClientRect().height;
  hint.innerHTML = html;
  const box = hint.getBoundingClientRect(), h1 = box.height;
  const ease = `${VEH_MS + 60}ms ${VEH_EASE}`;
  hint.querySelectorAll('[data-k]').forEach(e => {
    const o = old.get(e.dataset.k), n = e.getBoundingClientRect();
    if (o && o.h === e.innerHTML) { e.style.transition = 'none'; e.style.transform = `translate(${o.r.left - n.left}px,${o.r.top - n.top}px)`; }
    else { e.style.transition = 'none'; e.style.opacity = '0'; }
  });
  old.forEach((o, k) => {
    const now = hint.querySelector(`[data-k="${k}"]`); if (now && now.innerHTML === o.h) return;
    const g = document.createElement('span'); g.className = 'pw pghost'; g.innerHTML = o.h;
    g.style.left = (o.r.left - box.left) + 'px'; g.style.top = (o.r.top - box.top) + 'px';
    hint.appendChild(g); g.getBoundingClientRect();
    g.style.transition = 'opacity .15s var(--ease)'; g.style.opacity = '0'; setTimeout(() => g.remove(), 150);
  });
  if (h0 !== h1) { hint.style.height = h0 + 'px'; hint.style.overflow = 'hidden'; }
  hint.getBoundingClientRect();
  hint.querySelectorAll('[data-k]').forEach(e => {
    if (e.style.opacity === '0') { e.style.transition = 'opacity .25s var(--ease) .15s'; e.style.opacity = ''; }
    else { e.style.transition = `transform ${ease}`; e.style.transform = ''; }
  });
  if (h0 !== h1) { hint.style.transition = `height ${ease}`; hint.style.height = h1 + 'px'; }
  setTimeout(() => { hint.style.height = ''; hint.style.overflow = ''; hint.style.transition = ''; hint.querySelectorAll('[data-k]').forEach(e => { e.style.transition = ''; e.style.transform = ''; e.style.opacity = ''; }); }, VEH_MS + 480);
}
async function privTog(el){
  const on = !ME.private, sec = el.closest('section');
  el.classList.toggle('on', on);
  const subs = [...sec.querySelectorAll('[data-act=ptog]:not([data-p=private])')], hint = sec.querySelector('#privhint');
  subs.forEach((b, i) => setTimeout(() => { b.classList.toggle('on', on || !!ME[b.dataset.p]); b.classList.toggle('locked', on); }, 140 + i * 70));
  if (hint) { hint.classList.add('hfade'); afterTrans(hint, 'opacity', () => {
    const h0 = hint.getBoundingClientRect().height; hint.innerHTML = privHint(on); const h1 = hint.getBoundingClientRect().height;
    if (Math.abs(h1 - h0) > .01 && !(SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      hint.style.overflow = 'hidden'; hint.style.height = h0 + 'px'; hint.getBoundingClientRect();
      hint.style.transition = `opacity .15s var(--ease), height ${VEH_MS}ms ${VEH_EASE}`; hint.style.height = h1 + 'px';
      afterTrans(hint, 'height', () => { hint.style.height = hint.style.overflow = hint.style.transition = ''; });
    }
    hint.classList.remove('hfade');
  }); }
  const st = document.getElementById('pstat'); if (st) { st.classList.add('hfade'); afterTrans(st, 'opacity', () => { st.innerHTML = privStat(on); st.classList.remove('hfade'); }); }
  const [j] = await Promise.all([api('profile', {private: on}).catch(() => ({ok: false, error: NO_REACH})), new Promise(r => setTimeout(r, 150 + VEH_MS + 80))]);
  if (j.ok) setMe(j.user); else toast(j.error || 'couldn’t save');
  render();
}
async function setProfile(body, okMsg, quiet, minMs){
  const t0 = performance.now();
  const j = await api('profile', body).catch(() => ({ok: false, error: NO_REACH}));
  if (j.ok) setMe(j.user); else toast(j.error || 'couldn’t save');
  if (!(quiet && j.ok)) { const w = minMs ? minMs - (performance.now() - t0) : 0; if (w > 0) setTimeout(render, w); else render(); }
  return j.ok;
}
let colorOpen = false, myHex = false;
function colorCardHTML(){
  const more = `${ACC_OPT ? `<div class="row"><span class="k wide">accents in your color</span><button class="switch ${ME.plain ? '' : 'on'}" data-act="acctog" aria-label="accents in your color"><i></i></button></div>` : ''}
    ${!WIDE_OPT ? '' : `<div class="row wrow"><span class="k wide">extended width</span><button class="switch ${ME.wide ? 'on' : ''}" data-act="widetog" aria-label="extended width"><i></i></button></div>`}`;
  const two = more.replace(/<!--[\s\S]*?-->/g, '').trim() !== '';
  return `<section class="card prof pcard ${two ? 'join' : ''} ${colorOpen ? 'open' : ''}">
    <div class="row"><span class="k wide">your color</span><button class="pc" data-act="pcolor" aria-label="change color" aria-expanded="${colorOpen}"><span class="pcn" style="color:${esc(hex6(ME.color))}">${esc(nearName(ME.color))}</span>${dot(ME.color, '', ME.username)}<span class="hx">${esc(ME.color)}</span></button></div>
    <div class="pcx">
      <label class="row pcin"><span class="k wide">new color<button type="button" class="pcinfo" data-act="pcinfo" aria-label="what the three characters mean" aria-expanded="false"><i>i</i></button></span><span class="pc"><span class="pcn" id="pcn2"></span><i class="pdot pnew" id="pcdot"></i><span class="hx">#<input id="pcx" maxlength="7" autocomplete="off" autocapitalize="none" spellcheck="false" aria-label="new color, 3 characters"></span></span></label>
      <p class="pcnote" id="pcnote">the three characters are red, green and blue.<br>each one runs 0 to 9, then a to f: 0 is none of that color, f is all of it.</p>   ${'' }
      <div class="pcbtns"><span class="pcerr" id="pcerr"></span><button data-act="pcclear">clear</button><button class="b" data-act="pcsave">save</button></div>
    </div>
  </section>${two ? `<section class="card prof pcard2">${more}</section>` : ''}`;
}
function pcNoteLift(card, n){
  const mark = (el, before) => { const m = document.createElement('span'); m.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'; el.insertBefore(m, before); const y = m.getBoundingClientRect().bottom; m.remove(); return y; };
  const k = card.querySelector('.pcin .k'); if (!k) return 0;
  const off = -(parseFloat(n.style.marginTop) || 0);
  const base0 = mark(k, k.querySelector('.pcinfo')), first = mark(n, n.firstChild) + off, last = mark(n, null) + off;
  const cs = getComputedStyle(n), cx = document.createElement('canvas').getContext('2d'); cx.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
  const top = first - cx.measureText((n.firstChild && n.firstChild.textContent) || '').actualBoundingBoxAscent;
  const nt = n.getBoundingClientRect().top + off, gapTop = top - base0, gapBot = nt + n.scrollHeight - last;
  return Math.max(0, Math.round((gapTop - gapBot) * 100) / 100);
}
function fitHex(inp){
  const m = document.createElement('span'), cs = getComputedStyle(inp);
  m.textContent = inp.value; m.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font:' + cs.font + ';letter-spacing:' + cs.letterSpacing + ';text-transform:lowercase';
  inp.parentNode.appendChild(m); inp.style.width = Math.max(2, m.getBoundingClientRect().width) + 'px'; m.remove();
}
const hexTo3 = six => six.match(/../g).map(p => Math.round(parseInt(p, 16) / 17).toString(16)).join('');
let hexMorphT = null;
function hexMorph(inp, six, o){
  o = o || {}; six = six.toLowerCase(); const three = hexTo3(six), hx = o.box || inp.closest('.hx'), fin = () => o.done ? o.done(three) : colorInput(inp);
  if (!hx) { inp.value = three; return fin(); }
  clearTimeout(hexMorphT); hx.querySelectorAll('.hxm').forEach(x => x.remove()); hx.style.width = o.w || '';
  const ov = document.createElement('span'); ov.className = 'hxm';
  ov.innerHTML = six.match(/../g).map((p, i) => `<span class="hk${p[0] === three[i] ? '' : ' sw'}">${p[0]}</span><span class="hd">${p[1]}</span>`).join('');
  inp.value = ''; inp.style.flex = '0 0 0px'; inp.parentNode.insertBefore(ov, inp);
  const adv = str => { const m = document.createElement('span'); m.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;left:0;top:0'; m.className = 'hxm'; m.textContent = str; inp.parentNode.appendChild(m);
    const tn = m.firstChild, rg = document.createRange(), xs = []; for (let i = 0; i < str.length; i++) { rg.setStart(tn, i); rg.setEnd(tn, i + 1); const q = rg.getBoundingClientRect(); xs.push(q.left); if (i === str.length - 1) xs.push(q.right); }
    m.remove(); return xs.slice(1).map((x, i) => x - xs[i]); };
  const a6 = adv(six), a3 = adv(three), sp = [...ov.children];
  sp.forEach((e, j) => { e.style.width = a6[j] + 'px'; });
  const openW = Math.ceil(Math.max(o.min || 0, ov.getBoundingClientRect().right - hx.getBoundingClientRect().left + 1 + (o.pad || 0))) + 'px';
  if (o.ease) hx.style.width = openW;
  else { hx.style.transition = 'none'; hx.style.width = openW; void hx.offsetWidth; hx.style.transition = ''; }
  if (o.start) o.start(six);
  else { const d = document.getElementById('pcdot'); if (d) { d.style.setProperty('--bgt', '#' + six); d.classList.add('set'); }
    const err = document.getElementById('pcerr'); if (err) err.textContent = ''; }
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  hexMorphT = setTimeout(() => {
    ov.classList.add('go'); sp.forEach((e, j) => { e.style.width = (j % 2 ? 0 : a3[j / 2]) + 'px'; }); hx.style.width = o.w || ''; if (o.closing) o.closing();
    ov.querySelectorAll('.hk.sw').forEach((k, j) => setTimeout(() => { k.textContent = three[[...ov.querySelectorAll('.hk')].indexOf(k)]; k.classList.add('in'); }, 140));
    hexMorphT = setTimeout(() => { ov.textContent = three; requestAnimationFrame(() => { ov.remove(); inp.style.flex = ''; inp.value = three; fin(); try { inp.setSelectionRange(3, 3); } catch (e) {} }); }, 420);
  }, still ? 0 : 380);
}
document.addEventListener('paste', e => {
  const inp = e.target; if (!inp || (inp.id !== 'pcx' && inp.id !== 'wlhx')) return;
  const t = ((e.clipboardData && e.clipboardData.getData('text')) || '').trim().replace(/^#/, '').toLowerCase();
  if (inp.id === 'wlhx') { if (/^[0-9a-f]{6}$/.test(t)) { e.preventDefault(); wlMorph(t); } else if (/^[0-9a-f]{3}$/.test(t)) { e.preventDefault(); inp.value = t; wlHex(t); } return; }
  if (/^[0-9a-f]{6}$/.test(t)) { e.preventDefault(); hexMorph(inp, t); }
  else if (/^[0-9a-f]{3}$/.test(t)) { e.preventDefault(); inp.value = t; colorInput(inp); }
});
function colorInput(inp){
  const raw = inp.value.toLowerCase().replace(/[^0-9a-f]/g, '');
  if (raw.length === 6 && inp.value.length >= 6) return hexMorph(inp, raw);
  const v = raw.slice(0, 3);
  if (v !== inp.value) inp.value = v;
  fitHex(inp);
  const d = document.getElementById('pcdot'), err = document.getElementById('pcerr'); if (err) err.textContent = '';
  if (d) { if (v.length === 3) d.style.setProperty('--bgt', '#' + v); else d.style.removeProperty('--bgt'); d.classList.toggle('set', v.length === 3); }
  { const n = document.getElementById('pcn2'), nm = v.length === 3 ? nearName('#' + v) : ''; if (n) { if (nm) { n.textContent = nm; n.style.color = hex6('#' + v); } n.classList.toggle('on', !!nm); } }
  const hx = inp.closest('.hx'); if (hx) { if (v.length === 3) hx.style.setProperty('--boxc', readableAccent(hex6('#' + v))); else hx.style.removeProperty('--boxc'); }
}
function fitHexBox(card){
  const inp = card.querySelector('#pcx'), hx = inp && inp.closest('.hx'); if (!hx) return;
  const P = 7, cx = document.createElement('canvas').getContext('2d'); cx.font = getComputedStyle(inp).font;
  let adv = 0, asc = 0, desc = 0;
  for (const ch of '0123456789abcdef#') { const m = cx.measureText(ch); if (ch !== '#') adv = Math.max(adv, m.width); asc = Math.max(asc, m.actualBoundingBoxAscent); desc = Math.max(desc, m.actualBoundingBoxDescent); }
  const f = cx.measureText('0'), lh = hx.getBoundingClientRect().height, base = (lh - (f.fontBoundingBoxAscent + f.fontBoundingBoxDescent)) / 2 + f.fontBoundingBoxAscent;
  const st = document.documentElement.style;
  let wide = cx.measureText('#').width + 3 * adv; { const m = document.createElement('span'); m.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font:' + getComputedStyle(inp).font + ';letter-spacing:' + getComputedStyle(inp).letterSpacing;
    hx.appendChild(m); for (const ch of '0123456789abcdef') { m.textContent = '#' + ch + ch + ch; wide = Math.max(wide, m.getBoundingClientRect().width); } m.remove(); }
  st.setProperty('--hxw', Math.ceil(wide + 1) + 'px');
  st.setProperty('--bp', P + 'px');
  st.setProperty('--bt', (base - asc - P).toFixed(1) + 'px');
  st.setProperty('--bb', (lh - base - desc - P).toFixed(1) + 'px');
}
function sizeColorCard(){
  const card = main.querySelector('.pcard'); if (!card) return;
  const nb = card.querySelector('.pcin .hx'); if (nb) nb.style.transition = 'none';
  fitHexBox(card);
  if (nb) { void nb.offsetWidth; nb.style.transition = ''; }
}
function toggleColor(){
  colorOpen = !colorOpen;
  const card = main.querySelector('.pcard'); if (!card) return;
  const nb = card.querySelector('.pcin .hx'); if (nb) nb.style.transition = 'none';
  fitHexBox(card);
  if (nb) { void nb.offsetWidth; nb.style.transition = ''; }
  const x = card.querySelector('.pcx');
  if (x) { x.style.transition = 'none'; x.style.maxHeight = 'none'; }
  const h0 = x ? x.getBoundingClientRect().height : 0;
  card.classList.toggle('open', colorOpen);
  if (x) {
    const h1 = x.getBoundingClientRect().height;
    x.style.maxHeight = colorOpen ? '0px' : h0 + 'px'; x.getBoundingClientRect(); x.style.transition = '';
    x.style.maxHeight = colorOpen ? h1 + 'px' : '0px';
  }
  const btn = card.querySelector('[data-act=pcolor]'); if (btn) btn.setAttribute('aria-expanded', colorOpen);
  const inp = document.getElementById('pcx');
  if (colorOpen) setTimeout(() => inp && inp.focus(), 200);
  else { if (inp) { inp.value = ''; colorInput(inp); } inp && inp.blur(); }
}
async function saveColor(){
  const inp = document.getElementById('pcx'), v = inp ? inp.value : '';
  const err = document.getElementById('pcerr');
  if (v.length !== 3) { if (err) err.textContent = 'type 3 letters or numbers (0–9, a–f)'; inp && inp.focus(); return; }
  if ('#' + v === ME.color) { toggleColor(); return; }
  const j = await api('profile', {color: '#' + v}).catch(() => ({ok: false, error: NO_REACH}));
  if (!j.ok) {
    if (err) { if (j.status === 409) err.innerHTML = `#${esc(v)} is taken<span class="pclong">, try a nearby shade</span>`; else err.textContent = j.error || 'couldn’t save'; }
    return;
  }
  setMe(j.user); colorOpen = false; render();
}
const IV_GEN = '<button class="ivcode ivgen" data-act="ivmake" aria-label="make an invite code"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>';
const IV_CP = CP.replace('class="cp"', 'class="cp ivx" data-act="ivcode"').replace('aria-label="copy"', 'aria-hidden="true"');
const PEN_SVG = '<svg class="pen" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19.5 8.5a2.12 2.12 0 0 0-4-4L4 16z"/><path d="M14 6l4 4"/></svg>';
function emailEdit(row){
  const ed = row.querySelector('.emv'), pill = row.querySelector('.emb'), lab = row.querySelector('.eml');
  if (!ed || ed.isContentEditable) return;
  const old = ME.email || '', ac = new AbortController(), on = {signal: ac.signal}; let busy = false, cancel = false;
  const cs = getComputedStyle(pill), gapRow = parseFloat(getComputedStyle(row).columnGap) || 0;
  const pen = pill.querySelector('.pen'), gap = parseFloat(cs.columnGap) || 0;
  const restW = pill.getBoundingClientRect().width;
  const mz = document.createElement('span'); mz.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font:inherit'; pill.appendChild(mz);
  const wOf = t => { mz.textContent = t; return mz.getBoundingClientRect().width; };
  lab.style.flex = '0 0 auto'; const labW = lab.offsetWidth; lab.style.flex = '';
  const maxW = () => row.clientWidth - labW - gapRow;
  const toggleW = (document.querySelector('.prof .switch') || pill).offsetWidth, pad = 2 * parseFloat(cs.paddingLeft);
  const natural = () => restW;
  const size = () => { const w = pad + wOf(ed.textContent), cap = maxW(); ed.style.overflow = w > cap ? 'hidden' : 'clip'; if (w <= cap) ed.scrollLeft = 0; return Math.max(toggleW, Math.min(cap, w)); };
  pill.style.width = restW + 'px'; pill.offsetWidth;
  if (pen) { pen.style.width = '0'; pen.style.opacity = '0'; pen.style.marginLeft = -gap + 'px'; }
  ed.contentEditable = 'plaintext-only'; if (ed.contentEditable !== 'plaintext-only') ed.contentEditable = 'true';
  ['autocapitalize', 'autocorrect'].forEach(a => ed.setAttribute(a, 'none')); ed.setAttribute('spellcheck', 'false'); ed.setAttribute('inputmode', 'email'); ed.setAttribute('enterkeyhint', 'done');
  pill.classList.add('edit'); pill.style.width = size() + 'px'; ed.focus();
  { const r = document.createRange(); r.selectNodeContents(ed); r.collapse(false); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); }
  const clean = t => t.toLowerCase().replace(/\s+/g, '');
  const close = () => {
    ac.abort(); ed.contentEditable = 'false'; ed.style.overflow = ''; pill.classList.remove('edit', 'bad'); ed.textContent = ME.email || '';
    if (pen) { pen.style.width = pen.style.opacity = pen.style.marginLeft = ''; }
    ed.style.textOverflow = 'clip'; pill.style.width = natural() + 'px'; mz.remove(); setTimeout(() => { pill.style.width = ''; ed.style.textOverflow = ''; }, 260);
  };
  ed.addEventListener('beforeinput', e => {
    if (e.inputType === 'insertParagraph' || e.inputType === 'insertLineBreak') { e.preventDefault(); commit(false); return; }
    if (!e.inputType.startsWith('insert')) return;
    const t = e.data != null ? e.data : (e.dataTransfer ? e.dataTransfer.getData('text') : '');
    const c = clean(t), sel = getSelection(), over = sel.rangeCount && ed.contains(sel.anchorNode) ? String(sel).length : 0;
    e.preventDefault();
    const room = 254 - (ed.textContent.length - over);
    if (c && room > 0) document.execCommand('insertText', false, c.slice(0, room));
  }, on);
  const keepCaret = () => {
    const sel = getSelection(); if (!sel.rangeCount || !ed.contains(sel.anchorNode)) return;
    const r = sel.getRangeAt(0).cloneRange(); r.collapse(false);
    const cr = r.getBoundingClientRect(), er = ed.getBoundingClientRect();
    if (cr.right > er.right) ed.scrollLeft += cr.right - er.right + 2; else if (cr.left < er.left && cr.width === 0) ed.scrollLeft -= er.left - cr.left + 2;
  };
  ed.addEventListener('input', () => { pill.classList.remove('bad'); pill.style.width = size() + 'px'; keepCaret(); }, on);
  ed.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); cancel = true; ed.blur(); } }, on);
  ed.addEventListener('blur', () => { if (!busy) commit(true); }, on);
  async function commit(fromBlur){
    const v = clean(ed.textContent);
    if (cancel || v === old || (!v && fromBlur)) { close(); return; }
    if (v && (v.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))) { if (fromBlur) close(); else pill.classList.add('bad'); return; }
    busy = true;
    const j = await api('profile', {email: v}).catch(() => ({ok: false, error: NO_REACH}));
    busy = false;
    if (j.ok) {
      ac.abort(); ed.contentEditable = 'false'; ed.style.overflow = ''; ed.style.textOverflow = 'clip'; setMe(j.user);
      const w = v ? Math.min(maxW(), Math.ceil(2 * parseFloat(cs.paddingLeft) + wOf(v))) : toggleW;
      mz.remove();
      lab.style.transition = 'opacity .15s var(--ease)'; lab.style.opacity = '0';
      setTimeout(() => { lab.textContent = v ? 'email' : 'add email'; lab.style.opacity = '1'; }, 150);
      pill.classList.remove('edit', 'bad'); if (v) pill.classList.remove('noem');
      pill.style.width = w + 'px';
      if (!v) {
        ed.style.transition = 'opacity .15s var(--ease)'; ed.style.opacity = '0';
        setTimeout(() => {
          pill.classList.add('noem'); ed.textContent = ''; ed.style.opacity = '';
          if (!pill.querySelector('.pen')) { pill.insertAdjacentHTML('beforeend', PEN_SVG); const q = pill.querySelector('.pen'); q.style.opacity = '0'; q.offsetWidth; q.style.opacity = ''; }
        }, 150);
      }
      setTimeout(render, 250);
    }
    else { pill.classList.add('bad'); toast(j.error || 'couldn’t save'); if (!fromBlur) ed.focus(); }
  }
}
function askSheet(o){
  return new Promise(res => {
    let done = false; const fin = v => { if (!done) { done = true; res(v); } };
    openSheet(`<div class="sheet-h">${esc(o.title)}</div>${o.text ? `<p class="hint asktxt">${esc(o.text)}</p>` : ''}
      ${o.secret ? `<input id="asec" class="field raw asec" type="text" placeholder="${esc(o.secret)}" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" data-1p-ignore data-lpignore="true">` : ''}
      <button class="primary ${o.danger ? 'askdanger' : view === 'admin' ? 'apc' : ''}" id="ayes">${esc(o.yes || 'ok')}</button><button class="ghostbtn" id="ano">${esc(o.no || 'cancel')}</button>`, b => {
      const sec = b.querySelector('#asec');
      if (sec) { sec.focus(); sec.addEventListener('input', () => sec.classList.remove('bad')); sec.addEventListener('keydown', e => { if (e.key === 'Enter') b.querySelector('#ayes').click(); }); }
      b.querySelector('#ayes').onclick = () => { if (sec && !sec.value.trim()) { sec.classList.add('bad'); sec.focus(); return; } fin(sec ? sec.value.trim() : true); closeSheet(); };
      b.querySelector('#ano').onclick = () => { fin(false); closeSheet(); };
      sheetOnClose = () => fin(false);
    });
  });
}
function secretSheet(title, value, note){
  openSheet(`<div class="sheet-h">${esc(title)}</div>
    <input id="sv" class="field raw mono secretv" readonly value="${esc(value)}" aria-label="${esc(title)}">
    ${note ? `<p class="hint asktxt">${esc(note)}</p>` : ''}
    <button class="primary cpbtn ${view === 'admin' ? 'apc' : ''}" id="scopy">${cpBtn('copy')}</button><button class="ghostbtn" id="sdone">done</button>`, b => {
    const v = b.querySelector('#sv'); v.onfocus = () => v.select();
    b.querySelector('#scopy').onclick = () => copyText(value).then(() => cpSay(b.querySelector('#scopy'), 'copy'), () => { v.focus(); v.select(); toast('select it and copy'); });
    b.querySelector('#sdone').onclick = closeSheet;
  });
}
function feedbackSheet(){
  openSheet(`<div class="sheet-h">submit feedback</div>
    <textarea id="fbm" class="field wmsg fbm" placeholder="what’s working, what’s not, what you’d like to see" maxlength="2000" aria-label="your feedback"></textarea>
    <button class="primary" id="ok">send</button>`, b => {
    const t = b.querySelector('#fbm'); t.focus(); t.addEventListener('input', () => t.classList.remove('bad'));
    b.querySelector('#ok').onclick = async () => {
      const msg = t.value.trim();
      if (msg.length < 2) { t.classList.add('bad'); t.focus(); return; }
      const ok = b.querySelector('#ok'); ok.disabled = true;
      const j = await api('feedback', {msg}).catch(() => ({ok: false, error: NO_REACH}));
      ok.disabled = false;
      if (j.ok) { ok.disabled = true; bubSay(ok, '✓ sent'); setTimeout(closeSheet, 250 + 300); } else toast(j.error || 'couldn’t send');
    };
  });
}
function dealerSheet(){
  const d = ME.dealer || {site: '', places: []};
  const locRow = (st, pl) => `<div class="dloc"><input class="field" placeholder="${DEALER_HINT.place}" maxlength="40" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(pl || '')}" aria-label="location name"><label class="pdate"><select aria-label="state">${!st ? '<option value="" selected disabled>state</option>' : ''}${stateOpts(st)}</select></label><button type="button" class="xdel" aria-label="remove this location">${XSVG}</button></div>`;
  openSheet(`<div class="sheet-h">website and locations</div>
    <div class="dsrow"><input id="dsite" class="field" placeholder="${DEALER_HINT.site}" inputmode="url" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(String(d.site || '').replace(/^https:\/\//, '').replace(/\/$/, ''))}" aria-label="website"><div class="hexrow dhex"><span>#</span><input id="dhex" class="hexin raw" maxlength="7" placeholder="color" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(String(d.color || '').replace('#', ''))}" aria-label="the website pill's color, a hex"><i class="hexsw" style="background:${d.color || 'transparent'}"></i></div></div>
    <input id="dphone" class="field" placeholder="phone (shown for “call for price”)" inputmode="tel" autocomplete="off" maxlength="24" value="${esc(d.phone || '')}" aria-label="phone number">
    <div class="pgh apriv">locations</div>
    <div id="dlocs">${(d.places || []).map(([st, pl]) => locRow(st, pl)).join('')}</div>
    <div class="pchips"><button type="button" class="pchip plus" id="dladd">+ location</button></div>
    <p class="hint dlhint">a vehicle’s plate state says which location it’s at. with two or more, your profile gets a filter.</p>
    <button class="primary" id="ok">save</button>`, b => {
    const box = b.querySelector('#dlocs');
    const fit = () => { const bs = [...box.querySelectorAll('.dbtn')]; box.classList.toggle('fit', !!bs.length); if (!bs.length) return;
      const m = document.createElement('span'); m.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font:' + getComputedStyle(bs[0]).font + ';letter-spacing:' + getComputedStyle(bs[0]).letterSpacing; box.appendChild(m);
      let w = 0; bs.forEach(x => { m.textContent = x.textContent; w = Math.max(w, m.getBoundingClientRect().width); }); m.remove();
      const af = getComputedStyle(bs[0], '::after'); box.style.setProperty('--dstw', Math.ceil(w + parseFloat(af.width) + parseFloat(af.marginLeft)) + 'px'); };
    setTimeout(fit, 0); box.addEventListener('change', () => setTimeout(fit, 0));
    b.querySelector('#dladd').onclick = () => { box.insertAdjacentHTML('beforeend', locRow('', '')); const r = box.lastElementChild; if (DESK()) r.querySelectorAll('select').forEach(dSelect); r.querySelector('input').focus(); fit(); };
    box.addEventListener('click', e => { const x = e.target.closest('.xdel'); if (x) { x.closest('.dloc').remove(); fit(); } });
    box.addEventListener('input', e => e.target.classList.remove('bad'));
    ['#dsite', '#dphone'].forEach(id => b.querySelector(id).addEventListener('input', e => e.target.classList.remove('bad')));
    { const hx = b.querySelector('#dhex'), sq = b.querySelector('.dhex .hexsw'); hx.addEventListener('input', () => { hx.closest('.hexrow').classList.remove('bad'); const h = hex6('#' + hx.value.replace(/[#\s]/g, '')); sq.style.background = h || 'transparent'; }); }
    box.addEventListener('change', e => { const l = e.target.closest('.pdate'); if (l) l.classList.remove('bad'); });
    b.querySelector('#ok').onclick = async () => {
      const rows = [...box.querySelectorAll('.dloc')].map(r => ({st: r.querySelector('select'), pl: r.querySelector('input')}));
      let bad = false;
      rows.forEach(({st, pl}) => { const e1 = !st.value, e2 = !pl.value.trim(); if (e1 && e2) return; st.closest('.pdate').classList.toggle('bad', e1); pl.classList.toggle('bad', e2); bad = bad || e1 || e2; });
      if (bad) return;
      const places = rows.filter(r => r.st.value && r.pl.value.trim()).map(r => [r.st.value, r.pl.value.trim().toLowerCase()]);
      const site = b.querySelector('#dsite').value.trim();
      { const se = b.querySelector('#dsite'), pe = b.querySelector('#dphone'), b1 = !!site && !webOk(site), b2 = !!pe.value.trim() && !telOk(pe.value); se.classList.toggle('bad', b1); pe.classList.toggle('bad', b2); if (b1 || b2) { (b1 ? se : pe).focus(); return; } }
      const hv = b.querySelector('#dhex').value.replace(/[#\s]/g, ''), color = hv ? hex6('#' + hv) : '';
      if (hv && !color) { b.querySelector('.dhex').classList.add('bad'); b.querySelector('#dhex').focus(); return; }
      if (await setProfile({dealer: {site, places, phone: b.querySelector('#dphone').value.trim(), color}}, 'saved')) closeSheet();
    };
  });
}
function plateReqSheet(){
  openSheet(`<div class="sheet-h">request a plate</div>
    <label class="pdate"><span>state</span><select id="rqst"><option value="" selected disabled>pick one</option>${stateOpts('')}</select></label>
    <input id="rqn" class="field" placeholder="specialty plate name" maxlength="80" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="send" aria-label="specialty plate name">
    <button class="primary" id="ok">send</button>`, b => {
    const st = b.querySelector('#rqst'), nm = b.querySelector('#rqn'), ok = b.querySelector('#ok');
    st.addEventListener('change', () => st.closest('.pdate').classList.remove('bad')); nm.addEventListener('input', () => nm.classList.remove('bad'));
    nm.addEventListener('keydown', e => { if (e.key === 'Enter') ok.click(); });
    ok.onclick = async () => {
      const name = nm.value.trim();
      st.closest('.pdate').classList.toggle('bad', !st.value); nm.classList.toggle('bad', name.length < 2);
      if (!st.value) return; if (name.length < 2) { nm.focus(); return; }
      ok.disabled = true;
      const j = await api('platereq', {state: st.value, name}).catch(() => ({ok: false, error: NO_REACH}));
      ok.disabled = false;
      if (j.ok) { ok.disabled = true; bubSay(ok, '✓ sent'); setTimeout(closeSheet, 250 + 300); } else toast(j.error || 'couldn’t send');
    };
  });
}
function pwSheet(then){
  const viaLink = pwFresh(), fresh = viaLink && freshKeyOk();
  openSheet(`<div class="sheet-h">${viaLink ? 'set password' : 'change password'}</div>
    ${viaLink ? '' : '<input id="p0" class="field raw" type="password" placeholder="current password" autocomplete="current-password" autocapitalize="none" spellcheck="false">'}
    <input id="p1" class="field raw" type="password" placeholder="new password (8+ characters)" autocomplete="new-password">
    <input id="p2" class="field raw" type="password" placeholder="new password again" autocomplete="new-password">
    <p class="hint pwnote">${then ? 'your private details are locked with your password, so set one first. ' : ''}changing it logs you out on your other devices.${viaLink && ME.dk && !fresh ? ' your vin, title, registration and private sold prices stay locked until you enter your recovery key.' : ''}</p>
    <button class="primary" id="ok">save</button>`, b => {
    b.querySelector(viaLink ? '#p1' : '#p0').focus();
    b.querySelector('#ok').onclick = async () => {
      const cur = viaLink ? '' : b.querySelector('#p0').value, a = b.querySelector('#p1').value, c = b.querySelector('#p2').value;
      if (!viaLink && !cur) { b.querySelector('#p0').classList.add('bad'); b.querySelector('#p0').focus(); return; }
      if (a.length < 8) { b.querySelector('#p1').classList.add('bad'); b.querySelector('#p1').focus(); return; }
      if (a !== c) { b.querySelector('#p2').classList.add('bad'); b.querySelector('#p2').focus(); return; }
      const ok2 = b.querySelector('#ok'); ok2.disabled = true;
      let dk = null, made = null, reopen = false; const old = ME.dk ? ME.dk.wrapped : null;
      try {
        if (!ME.dk || fresh) { made = await cryMake(a); dk = made.dk; }
        else if (viaLink) reopen = true;
        else { const raw = await cOpenPw(cur, ME.dk), salt = cB64(cRnd(16)); dk = {salt, wrapped: await cSeal(await cKek(a, salt), raw, 'key'), rec: ME.dk.rec, recx: ME.dk.recx}; }
      } catch (e) { dk = null; made = null; reopen = !!ME.dk; }
      let body;
      try { body = {npx: await pwX(a, ME.username), dk, ...(fresh && made ? {fresh: 1, old} : {}), ...(viaLink ? {link: 1} : {cpx: await pwX(cur, ME.username), ...(ME.pv !== 2 || isAdmin() ? {current: cur} : {})})}; }
      catch (e) { ok2.disabled = false; toast('couldn’t lock your password on this device'); return; }
      const saved = await setProfile(body, 'password changed');
      ok2.disabled = false;
      if (saved) {
        delete S.meta.linkUntil; persist(); closeSheet();
        if (made && ME.dk && ME.dk.wrapped === made.dk.wrapped) { await cryUse(made.raw); await cryDecryptAll(); cryMigrate(); }
        else if (reopen || made) { await cForget(ME.username); CRY.key = null; CRY.st = ME.dk ? 'lost' : 'none'; }
        if (view === 'profile') render();
        if (then && CRY.key) then();
      } else { const m = await api('me').catch(() => null); if (m && m.ok && m.user) { if (viaLink) { noteLink(m.user); persist(); } else setMe(m.user); } }
    };
  });
}
function noteLink(u){ if (u && u.link > 0) S.meta.linkUntil = Date.now() + u.link; else delete S.meta.linkUntil; pwFreshEnd(); }
function pwFresh(){ return (S.meta.linkUntil || 0) > Date.now(); }
let pwFreshT = 0;
function pwFreshEnd(){ clearTimeout(pwFreshT); const left = (S.meta.linkUntil || 0) - Date.now(); if (left > 0) pwFreshT = setTimeout(() => { if (!typingInMain()) render(); }, left + 50); }
function delAcctSheet(){
  const n = (S.g && S.g.vehicles || []).length;
  openSheet(`<div class="sheet-h">delete your account?</div>
    <p class="hint asktxt">this deletes @${esc(ME.username)}${n ? `, your ${n === 1 ? 'vehicle' : n + ' vehicles'} and every item on ${n === 1 ? 'it' : 'them'}` : ''} and your sign-ins, for good. it can’t be undone. your username and color are freed for someone else.</p>
    <input id="dpw" class="field raw" type="password" placeholder="password" autocomplete="current-password" autocapitalize="none" spellcheck="false">
    <button class="primary askdanger" id="dok">delete my account</button><button class="ghostbtn" id="dno">cancel</button>`, b => {
    const p = b.querySelector('#dpw'), ok = b.querySelector('#dok'); p.focus();
    p.addEventListener('input', () => p.classList.remove('bad'));
    p.addEventListener('keydown', e => { if (e.key === 'Enter') ok.click(); });
    b.querySelector('#dno').onclick = closeSheet;
    ok.onclick = async () => {
      if (!p.value) { p.classList.add('bad'); p.focus(); return; }
      ok.disabled = true;
      const j = await pwSend(p.value).then(o => api('account/delete', o)).catch(() => ({ok: false, error: NO_REACH}));
      ok.disabled = false;
      if (!j.ok) { if (j.status === 403) { p.classList.add('bad'); p.focus(); } else toast(j.error || 'couldn’t delete it'); return; }
      closeSheet(); await cryOff(); forgetHere();
      S = {v: 1, meta: {}}; ME = null; A = null; persist(); vClear();
      view = 'garage'; render(); scrollTo(0, 0);
    };
  });
}
async function logout(){
  if (typeof leavingExtra === 'function' && !(await leavingExtra())) return;
  if (vOps().length && !(await askSheet({title: 'log out anyway?', text: 'some garage changes haven’t saved yet.', yes: 'log out anyway', danger: true}))) return;
  outSet(true); outSend();
  forgetHere();
  S = {v: 1, meta: {}}; ME = null; A = null; persist(); vClear();
  view = 'garage'; render(); scrollTo(0, 0);
}



const devAgo = t => { const s = (Date.now() - t) / 1000, n = (x, w) => Math.floor(x) + ' ' + w + (Math.floor(x) === 1 ? '' : 's') + ' ago';
  return s < 120 ? 'just now' : s < 3600 ? n(s / 60, 'minute') : s < 86400 ? n(s / 3600, 'hour') : s < 30 * 86400 ? n(s / 86400, 'day') : new Date(t).toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'}).toLowerCase(); };
async function devSheet(){
  const j = await api('devices').catch(() => null);
  if (!j || !j.ok) { toast((j && j.error) || NO_REACH); return; }
  const row = d => `<li class="dvr" data-id="${esc(d.id)}"><span class="dvt"><button type="button" class="dvn" data-act="dvname" aria-label="rename ${esc(d.name || d.label)}">${esc(d.name || d.label)}</button><span class="dvu">used ${esc(devAgo(d.used))}</span></span>${d.me ? '<span class="dvme">this device</span>' : `<button type="button" class="dvout" data-act="dvout">log out</button>`}</li>`;
  const draw = list => `<div class="sheet-h">devices</div><ul class="dvlist">${list.map(row).join('')}</ul>${list.length > 1 ? '<button class="rowbtn out dvall" data-act="dvall">log out of all other devices</button>' : ''}<p class="hint">press a name to rename it. names are only shown here.</p>`;
  let list = j.devices;
  openSheet(draw(list), b => {
    const redo = () => { b.innerHTML = draw(list); };
    b.addEventListener('click', async e => {
      const el = e.target.closest('[data-act]'); if (!el || !b.contains(el)) return;
      const li = el.closest('.dvr'), id = li && li.dataset.id, d = list.find(x => x.id === id);
      if (el.dataset.act === 'dvname' && d) {
        const inp = document.createElement('input'); inp.className = 'dvin'; inp.value = d.name; inp.placeholder = d.label; inp.maxLength = 30; inp.autocapitalize = 'none'; inp.spellcheck = false; inp.setAttribute('aria-label', 'name for ' + d.label);
        el.replaceWith(inp); inp.focus();
        const done = async keep => { if (inp._done) return; inp._done = true; const v = inp.value.toLowerCase().replace(/\s+/g, ' ').trim();
          if (keep && v !== d.name) { const r = await api('devices/name', {id, name: v}).catch(() => null); if (r && r.ok) d.name = v; else toast((r && r.error) || NO_REACH); }
          redo(); };
        inp.onkeydown = k => { if (k.key === 'Enter') { k.preventDefault(); done(true); } else if (k.key === 'Escape') { k.preventDefault(); k.stopPropagation(); done(false); } };
        inp.oninput = () => { const v = inp.value.toLowerCase(); if (v !== inp.value) inp.value = v; };
        inp.onblur = () => done(true);
      } else if (el.dataset.act === 'dvout' && d) {
        el.disabled = true; const r = await api('devices/logout', {id}).catch(() => null);
        if (r && r.ok) { list = list.filter(x => x !== d); redo(); } else { el.disabled = false; toast((r && r.error) || NO_REACH); }
      } else if (el.dataset.act === 'dvall') {
        el.disabled = true; const r = await api('devices/logout', {others: true}).catch(() => null);
        if (r && r.ok) { list = list.filter(x => x.me); redo(); } else { el.disabled = false; toast((r && r.error) || NO_REACH); }
      }
    });
  });
}
const CSV_HEAD = ['vehicle', 'item', 'bought', 'price', 'status', 'sold on', 'sold for', 'sold price public', 'exterior', 'exterior hex', 'wrap', 'wrap hex', 'interior', 'interior hex', 'stripes', 'stripes hex', 'accent', 'accent hex', 'stripe trim', 'stripe trim hex', 'wheels', 'wheels hex', 'brakes', 'brakes hex', 'engine', 'transmission', 'miles', 'vin', 'title no.', 'registration expires', 'registration sticker', 'plate', 'state', 'plate style', 'custom', 'unit', 'listing link', 'stock no.', 'vehicle no.', 'again'];
const CSV_SOME = ['wrap', 'wrap hex', 'accent', 'accent hex', 'stripe trim', 'stripe trim hex', 'registration sticker', 'unit', 'listing link', 'stock no.', 'again', 'sold price public'];
const csvCell = v => { if (v == null) return ''; if (typeof v === 'number') return String(v); let s = String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const CSV_DEALER = ['unit', 'listing link', 'stock no.'];
const csvTpl = dealer => garageCsv([], [...(dealer ? CSV_DEALER : []), 'sold price public']);
function garageCsv(vs, more){
  const no = new Map(vs.map((v, k) => [v.id, k + 1])), agNo = v => v.id && v.again && no.has(v.again) ? no.get(v.again) : '';
  const HEAD = CSV_HEAD.filter(h => !CSV_SOME.includes(h) || (more || []).includes(h) || (h === 'again' ? vs.some(agNo) : vs.some(v => v[{'listing link': 'url', 'stock no.': 'stock', 'sold price public': 'soldPub'}[h] || h])));
  const rows = [HEAD];
  const col = n => HEAD.indexOf(n);
  vs.forEach((v, k) => {
    const r = Array(HEAD.length).fill('');
    Object.entries({ vehicle: v.name, plate: String(v.plate || '').toUpperCase(), state: v.state, vin: v.locked ? 'locked' : String(v.vin || '').toUpperCase(), 'title no.': v.locked ? 'locked' : String(v.title || '').toUpperCase(),
      exterior: v.exterior, interior: v.interior, stripes: v.stripes, wheels: v.wheels, brakes: v.brakes, engine: v.engine, transmission: v.transmission, miles: v.miles, custom: v.custom, 'listing link': v.url, 'stock no.': v.stock,
      'exterior hex': v['exterior hex'], wrap: v.wrap, 'wrap hex': v['wrap hex'], 'interior hex': v['interior hex'], 'stripes hex': v['stripes hex'], accent: v.accent, 'accent hex': v['accent hex'], 'stripe trim': v['stripe trim'], 'stripe trim hex': v['stripe trim hex'],
      'wheels hex': v['wheels hex'], 'brakes hex': v['brakes hex'], 'plate style': v['plate style'], 'registration sticker': v['registration sticker'], unit: v.unit,
      bought: v.bought, price: v.price, status: v.sold ? 'sold' : v.pending ? 'pending' : 'owned', 'sold on': v.soldOn, 'sold for': v.locked && !v.soldPub ? 'locked' : v.soldFor, 'sold price public': v.soldPub ? 'yes' : '', 'registration expires': v.locked ? 'locked' : v.reg, 'vehicle no.': k + 1, again: agNo(v) }).forEach(([h, x]) => { if (col(h) >= 0) r[col(h)] = x; });
    rows.push(r);
    for (const i of v.items) { const q = Array(HEAD.length).fill(''); q[col('vehicle')] = v.name; q[col('item')] = i.name; q[col('bought')] = i.date; q[col('price')] = i.price; q[col('vehicle no.')] = k + 1; rows.push(q); }
  });
  return '\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
function garageVs(){
  const nm = s => String(s == null ? '' : s).toLowerCase(), tx = s => lc(s == null ? '' : s), num = x => x == null || x === '' || isNaN(+x) ? null : +x;
  const pair = (hex, name) => nm(name) || (hex ? nm(hex) : ''), two = x => Array.isArray(x) ? pair(x[0], x[1]) : '';
  return garageOrder(S.g.vehicles).map(x => {
    const sc = x.sec ? SECV.get(x.id) : null, ok = !x.sec || (sc && sc.s === x.sec), d = ok && sc ? sc.d : x.sec ? {} : x, dl = x.dealer && typeof x.dealer === 'object' ? x.dealer : null, sp = dl || (x.specs && typeof x.specs === 'object' ? x.specs : {});
    const dbr = dl ? (dl.brake ? two(dl.brake) : dl.brakes === 's' ? 'red' : nm(dl.brakes)) : null;
    return { id: x.id, again: x.again || '', name: tx(x.name), vin: d.vin || '', title: d.title || '', reg: d.reg_expires || '', locked: !ok, plate: x.plate || '', state: nm(x.state), sold: x.status === 'sold', pending: x.status === 'pending', bought: x.bought || '', price: num(x.price),
      soldOn: x.sold_on || '', soldPub: x.sold_pub != null, soldFor: x.sold_pub != null ? num(x.sold_pub) : num(d.sold_for), exterior: x.paint || x.paint_name ? pair(x.paint, x.paint_name) : '', interior: x.interior || x.interior_name ? pair(x.interior, x.interior_name) : '', stripes: x.accent ? pair(x.accent, x.accent_name) : '',
      wheels: Array.isArray(sp.wheel) && Array.isArray(sp.wheel[0]) ? nm(sp.wheel[1]) || sp.wheel[0].join(' ') : two(sp.wheel), brakes: dl ? dbr : two(sp.brake), engine: tx(sp.engine), transmission: tx(sp.transmission), miles: num(sp.miles), custom: dl && Array.isArray(dl.x) ? dl.x[0] + ': ' + dl.x[1] + (hex6(dl.x[2]) ? ' ' + hex6(dl.x[2]) : '') : '', url: dl ? dl.url || '' : '', stock: dl ? dl.stock || '' : '',
      items: (x.items || []).map(i => ({ name: tx(i.name), price: num(i.price), date: i.date || '' })), ...csvMore(x, sp, dl) };
  });
}
const garageLocked = vs => vs.filter(v => v.locked).length;
function garageExport(all){
  if (!S.g || !ME) return;
  const vs = garageVs(), n = garageLocked(vs);
  if (n && !all) return garageLockedSheet(n);
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([garageCsv(vs)], { type: 'text/csv;charset=utf-8' }));
  a.href = url; a.download = `${ME.username}-garage-${todayISO()}.csv`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function garageLockedSheet(n){
  const can = !!ME.dk && CRY.st !== 'open', of = n === 1 ? 'one vehicle' : n.toLocaleString('en-US') + ' vehicles';
  openSheet(`<div class="sheet-h">some details are locked</div>
    <p class="hint asktxt">${can ? `the vin, title number, registration and private sold price of ${of} are locked on this device. unlock them to put them in the file, or download it without them.` : `the vin, title number, registration and private sold price of ${of} can’t be opened on this device, so the file won’t have them.`}</p>
    ${can ? '<button class="primary" id="gunl">unlock</button><button class="secondary" id="gall">download without them</button>' : '<button class="primary" id="gall">download without them</button>'}`, b => {
    const go = () => { if (view === 'profile') render(); garageExport(); };
    if (can) b.querySelector('#gunl').onclick = () => CRY.st === 'lost' ? cryRecoverSheet('', go) : crySheet('unlock', go);
    b.querySelector('#gall').onclick = () => { closeSheet(); garageExport(true); };
  });
}
function csvMore(x, sp, dl){
  const nm = s => String(s == null ? '' : s).toLowerCase(), hx = a => Array.isArray(a) ? (Array.isArray(a[0]) ? a[0].map(nm).join(' ') : nm(a[0])) : '';
  const acc = x.accent ? (x.accent_name ? nm(x.accent_name) : nm(x.accent)) : '', isAcc = x.accent && x.accent_kind === 'accent', st = nm(x.state), ps = nm(x.plate_style);
  const look = ps === 'hidden' ? 'hidden' : ps && ps !== 'standard' ? ((PLATE_STYLES_ALL.find(y => y[0] === ps && styleFor(y, st)) || [])[1] || '') : '';
  const brk = dl ? (Array.isArray(dl.brake) ? dl.brake : null) : sp.brake;
  return { 'exterior hex': nm(x.paint) + (x.paint && hex6(x.paint2) ? ' ' + hex6(x.paint2) : ''), wrap: x.wrap ? nm(x.wrap_name) || nm(x.wrap) : '', 'wrap hex': nm(x.wrap), 'interior hex': nm(x.interior) + (x.interior && hex6(x.interior2) ? ' ' + hex6(x.interior2) : ''), stripes: isAcc ? '' : acc, 'stripes hex': isAcc ? '' : nm(x.accent), accent: isAcc ? acc : '', 'accent hex': isAcc ? nm(x.accent) : '',
    'stripe trim': x.trim ? nm(x.trim_name) || nm(x.trim) : '', 'stripe trim hex': nm(x.trim), 'wheels hex': hx(sp.wheel), 'brakes hex': hx(brk), 'plate style': look, 'registration sticker': x.reg_tag || '', unit: dl ? dl.unit || '' : unitFit(sp.unit, x.name) };
}
const CSV_COLS = dict({
  'vehicle': 'name', 'name': 'name', 'item': 'item', 'year': 'year', 'make': 'make', 'model': 'model',
  'bought': 'bought', 'date purchased': 'bought', 'purchase date': 'bought', 'purchased': 'bought',
  'price': 'price', 'purchase price': 'price', 'status': 'status', 'sold on': 'sold_on', 'sold date': 'sold_on', 'sold for': 'sold_for', 'sold price': 'sold_for', 'sold price public': 'spub', 'public sold price': 'spub', 'sold for public': 'spub',
  'exterior': 'ext', 'paint': 'ext', 'color': 'ext', 'exterior hex': 'exth', 'paint hex': 'exth', 'interior': 'int', 'interior hex': 'inth', 'wrap': 'wrp', 'wrap hex': 'wrph',
  'stripes': 'acc', 'stripes hex': 'acch', 'accent': 'acc2', 'accent hex': 'acc2h', 'stripe trim': 'trm', 'stripe trim hex': 'trmh', 'wheels': 'whl', 'wheel': 'whl', 'wheels hex': 'whlh', 'wheel hex': 'whlh', 'brakes': 'brk', 'calipers': 'brk', 'brakes hex': 'brkh',
  'engine': 'eng', 'transmission': 'trn', 'gearbox': 'trn', 'vin': 'vin', 'title': 'title', 'title no': 'title', 'title number': 'title',
  'registration expires': 'reg', 'registration': 'reg', 'miles': 'miles', 'mileage': 'miles', 'odometer': 'miles', 'custom': 'custom', 'detail': 'custom', 'listing': 'url', 'listing url': 'url', 'listing link': 'url', 'link': 'url', 'url': 'url', 'vehicle no': 'vno', 'stock': 'stock', 'stock no': 'stock', 'stock number': 'stock', 'plate': 'plate', 'plate number': 'plate', 'license plate': 'plate', 'state': 'state', 'plate state': 'state', 'plate style': 'look', 'registration sticker': 'tag', 'unit': 'unit', 'again': 'again'
});
function csvRows(t){
  t = String(t).replace(/^﻿/, ''); const rows = []; let row = [], cell = '', q = false, qRow = 0;
  for (let i = 0; i < t.length; i++) { const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; continue; }
    if (c === '"') { q = true; qRow = rows.length + 1; } else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; } else cell += c; }
  if (q) throw Object.assign(new Error('a quote is never closed'), {row: qRow});
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.map(r => r.map(x => x.trim().replace(/^'(?=[=+\-@])/, '')));
}
const csvKey = h => String(h || '').toLowerCase().replace(/[\s._\-]+/g, ' ').replace(/[^a-z0-9 ]/g, '').trim();
const csvMoney = x => { const s = String(x || '').trim().replace(/^\$\s*|\s*\$$/g, ''), n = +s.replace(/[,\s]/g, '');
  return /^(\d+|[1-9]\d{0,2}((,\d{3})+|(\s\d{3})+))(\.\d+)?$/.test(s) && !/^\d{1,3}\.\d{3}$/.test(s) && n <= PRICE_MAX_UI ? n : null; };
const PRICE_MAX_UI = 999999999;
const csvDate = x => dParse(String(x || '').trim());
const csvCut = (s, n) => { s = String(s); if (s.length > n) { const c = s.charCodeAt(n - 1); s = s.slice(0, c >= 0xd800 && c <= 0xdbff ? n - 1 : n); } return s.trim(); };
const csvNo = x => { const s = String(x || '').trim(); return /^\d+(\.0+)?$/.test(s) ? String(parseInt(s, 10)) : s; };
const csvRowsSay = a => { const s = a.slice(0, 5), more = a.length - s.length; return (a.length === 1 ? 'row ' : 'rows ') + (more ? s.join(', ') + ' and ' + more + ' more' : s.length > 1 ? s.slice(0, -1).join(', ') + ' and ' + s[s.length - 1] : s[0]); };
function csvColor(cell, hexCell, lists, car){
  const n = String(cell || '').trim().toLowerCase(), h = String(hexCell || '').trim().toLowerCase(), hx = v => /^#?[0-9a-f]{6}$/.test(v) ? (v[0] === '#' ? v : '#' + v) : /^#[0-9a-f]{3}$/.test(v) ? v : '';
  if (hx(h)) return [hx(h), n && !hx(n) ? n : ''];
  if (hx(n)) return [hx(n), ''];
  if (!n) return null;
  const n2 = progStrip(n, car);
  for (const L of lists) { const c = L.find(x => x[0] === n || x[0] === n2); if (c && c[1]) return [c[1], n]; }
  return [colorWord(n2, ...lists.filter(L => L === INT_COLORS), EXT_COLORS), n];
}
function csvGarage(text){
  const rows = csvRows(text); if (!rows.length) return {cars: [], items: 0, skipped: 0, unread: [], bad: [], unpriced: [], lost: []};
  const head = rows[0].map(h => CSV_COLS[csvKey(h)] || ''), at = k => head.indexOf(k), got = (r, k) => { const i = at(k); return i < 0 ? '' : r[i] || ''; };
  const fullOf = r => lc((got(r, 'name') || [got(r, 'year'), got(r, 'make'), got(r, 'model')].filter(Boolean).join(' ')).replace(/\s+/g, ' ').trim());
  const ic = at('item'), itemCol = ic >= 0 && rows.slice(1).some(r => !String(r[ic] || '').trim() && !!fullOf(r));
  const unread = rows[0].filter((h, i) => h && (!head[i] || (i === ic && !itemCol)) && rows.slice(1).some(r => r[i])).map(h => h.toLowerCase().slice(0, 30));
  if (at('name') < 0 && at('model') < 0) return null;
  const ours = !itemCol && ['vehicle', 'bought', 'price', 'status'].every((h, i) => csvKey(rows[0][i]) === h), cars = [], bad = [], unpriced = [], held = [], lost = [], over = []; let skipped = 0, items = 0, under = false, locked = 0;
  const st = at('status'), marked = ours && st >= 0 && rows.slice(1).some(r => /^item$/i.test(r[st] || ''));
  const day = (r, k, n) => { const v = got(r, k), d = csvDate(v); if (v && !d && !bad.includes(n)) bad.push(n); return d; };
  const money = (r, k, n) => { const v = got(r, k), p = csvMoney(v); if (p == null && /\d/.test(v) && !unpriced.includes(n)) unpriced.push(n); return p; };
  for (const [i, r] of rows.slice(1).entries()) { const n = i + 2;
    if (r.every(x => !x)) { under = false; continue; }
    const full = fullOf(r);
    if (itemCol && String(r[ic] || '').trim()) { held.push([r, n, full]); continue; }
    const only = head.every((k, i) => !r[i] || ['name', 'bought', 'price'].includes(k));
    if (marked ? /^item$/i.test(got(r, 'status')) : ours && under && only) { const c = cars[cars.length - 1]; if (!c) { skipped++; continue; }
      if (full && c.items.length < 1000) { c.items.push({name: csvCut(full, 200), date: day(r, 'bought', n) || null, price: money(r, 'price', n)}); items++; } else if (full && !over.includes(c)) over.push(c); continue; }
    const name = csvCut(full, 80);
    if (!name) { skipped++; under = false; continue; }
    under = ours && !!got(r, 'status');
    const mk = carMake(name), f = {name, status: /^sold$/i.test(got(r, 'status')) ? 'sold' : 'active'}, sc = {};
    const ext2 = /^#?([0-9a-f]{6})\s+#?([0-9a-f]{6})$/.exec(String(got(r, 'exth')).trim().toLowerCase());
    if (ext2) { f.paint = '#' + ext2[1]; f.paint2 = '#' + ext2[2]; const n = String(got(r, 'ext') || '').trim().toLowerCase(); if (n && !/^#?[0-9a-f]{6}$/.test(n)) f.paint_name = n.slice(0, 60); }
    const ext = ext2 ? null : csvColor(got(r, 'ext'), got(r, 'exth'), [ptsAll(mk), EXT_COLORS], name); if (ext) { if (ext[0]) f.paint = ext[0]; if (ext[1]) f.paint_name = ext[1].slice(0, 60); }
    { const w = csvColor(got(r, 'wrp'), got(r, 'wrph'), [ptsAll(mk), EXT_COLORS]); if (w && /^#[0-9a-f]{6}$/.test(w[0])) { f.wrap = w[0]; if (w[1]) f.wrap_name = w[1].slice(0, 60); } }
    const int2 = /^#?([0-9a-f]{6})\s+#?([0-9a-f]{6})$/.exec(String(got(r, 'inth')).trim().toLowerCase());
    if (int2) { f.interior = '#' + int2[1]; f.interior2 = '#' + int2[2]; const n = String(got(r, 'int') || '').trim().toLowerCase(); if (n && !/^#?[0-9a-f]{6}$/.test(n)) f.interior_name = n.slice(0, 60); }
    const int = int2 ? null : csvColor(got(r, 'int'), got(r, 'inth'), [intAll(mk), INT_COLORS], name); if (int) { if (int[0]) f.interior = int[0]; if (int[1]) f.interior_name = int[1].slice(0, 60); }
    const isAcc = !got(r, 'acc') && !!got(r, 'acc2'), acc = isAcc ? csvColor(got(r, 'acc2'), got(r, 'acc2h'), [ptsAll(mk), EXT_COLORS]) : csvColor(got(r, 'acc'), got(r, 'acch'), [ptsAll(mk), EXT_COLORS]);
    if (acc && acc[0]) { f.accent = acc[0]; if (acc[1]) f.accent_name = acc[1].slice(0, 60); f.accent_kind = isAcc ? 'accent' : 'stripes';
      const trm = csvColor(got(r, 'trm'), got(r, 'trmh'), [ptsAll(mk), EXT_COLORS]); if (!isAcc && trm && /^#[0-9a-f]{6}$/.test(trm[0])) { f.trim = trm[0]; if (trm[1]) f.trim_name = trm[1].slice(0, 60); } }
    const whlT = got(r, 'whl'), whlS = String(whlT || '').trim().toLowerCase().replace(/^\d{2}(\.\d)?\s*("|”|″|''|in\.?|inch)?\s+/, '');
    const whlL = [wheelOwn(mk), WHEEL_PTS, EXT_COLORS];
    let whl = csvColor(whlT, got(r, 'whlh'), whlL); if (whl && !whl[0]) { const w2 = csvColor(whlS, '', whlL); if (w2 && w2[0]) whl = [w2[0], whl[1]]; }
    const two = /^#?([0-9a-f]{6})\s+#?([0-9a-f]{6})$/.exec(String(got(r, 'whlh')).trim().toLowerCase());
    if (two) whl = [['#' + two[1], '#' + two[2]], (whlT && !/^#/.test(whlT.trim()) ? lc(whlT.trim()) : '').slice(0, 60)];
    const brk = csvColor(got(r, 'brk'), got(r, 'brkh'), [BRK_COLORS, EXT_COLORS]);
    const eng = lc(got(r, 'eng')).slice(0, 60), trn = lc(got(r, 'trn')).slice(0, 60);
    const pairOf = t => { const m = /^([^:]{1,12}):\s*(.+)$/.exec(lc(String(t || '').trim())); if (!m || !m[1].trim()) return null; const h = /^(.*\S)\s+(#[0-9a-f]{6})$/i.exec(m[2].trim());
      return h ? [m[1].trim(), h[1].trim().slice(0, 60), h[2].toLowerCase()] : [m[1].trim(), m[2].trim().slice(0, 60), '']; };
    const brkRaw = lc(got(r, 'brk').trim()), mi = String(got(r, 'miles')).replace(/[,\s]|mi(les)?$|km$/gi, ''), miU = /km\s*$/i.test(got(r, 'miles')) ? 'km' : /mi(les)?\s*$/i.test(got(r, 'miles')) ? 'mi' : '';
    const url = String(got(r, 'url') || '').trim(), stock = String(got(r, 'stock') || '').trim().slice(0, 20);
    const x = {unit: String(got(r, 'unit') || '').replace(/\s+/g, '').slice(0, 20), url: /^https?:\/\/\S+$/i.test(url) ? url.slice(0, 500) : /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(url) ? 'https://' + url.slice(0, 492) : '', stock, whl: whl && (whl[0] || whl[1]) ? whl : null, brk: brk && brk[0] ? brk : null, brkRaw, eng, trn, miles: /^\d+$/.test(mi) ? Math.min(+mi, 9999999) : null, miU, custom: pairOf(got(r, 'custom')) || (!(brk && brk[0]) ? pairOf(brkRaw) : null),
      whlLost: false, noDot: [ext, int, whl].filter(c => c && !c[0]).length + (brk && !brk[0] && !pairOf(brkRaw) ? 1 : 0), accLost: !!(acc && !acc[0])};
    const price = money(r, 'price', n); if (price != null) f.price = price;
    const bought = day(r, 'bought', n); if (bought) f.bought = bought;
    const spv = String(got(r, 'spub')).trim().toLowerCase(), spYes = /^(yes|true)$/.test(spv); if (spv && !spYes && !/^(no|false)$/.test(spv)) x.spBad = true;
    if (f.status === 'sold') { const so = day(r, 'sold_on', n); if (so) f.sold_on = so; const sf = money(r, 'sold_for', n); if (sf != null && spYes) f.sold_pub = sf; else if (sf != null) sc.sold_for = sf; else if (spYes) x.spNone = true; }
    else { if (/^pending$/i.test(got(r, 'status'))) x.pending = true; if (spYes) x.spNone = true; }
    const plate = got(r, 'plate').toUpperCase().replace(/[^A-Z0-9 \-·.]/g, '').trim().slice(0, 8), st0 = got(r, 'state').toLowerCase().trim();
    const st = STATES.includes(st0) || isCA(st0) ? st0 : STATES[STATE_AB.indexOf(st0)] || (PROVINCES[PROV_AB.indexOf(st0)] || [])[0] || '';
    x.st = st;
    if (plate) { f.plate = plate; if (st) f.state = st;
      const lk = got(r, 'look').trim().toLowerCase(), sty = lk === 'hidden' ? 'hidden' : lk && lk !== 'default' ? (PLATE_STYLES_ALL.find(y => styleFor(y, st) && (y[1] === lk || y[0] === lk)) || [])[0] : '';
      if (sty) f.plate_style = sty; const tag = String(got(r, 'tag')).trim(); if (/^\d{4}-(0[1-9]|1[0-2])$/.test(tag)) f.reg_tag = tag; }
    const isL = k => /^locked$/i.test(String(got(r, k)).trim()); if (['vin', 'title', 'reg', 'sold_for'].some(isL)) locked++;
    const vin = got(r, 'vin').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 17), title = got(r, 'title').toUpperCase().slice(0, 40), reg = isL('reg') ? null : day(r, 'reg', n);
    if (vin && vin !== 'LOCKED') sc.vin = vin; if (title && title !== 'LOCKED') sc.title = title; if (reg) sc.reg_expires = reg;
    cars.push({f, sc, x, items: [], n, no: csvNo(got(r, 'vno')), ag: csvNo(got(r, 'again'))});
  }
  const byNo = new Map(), byName = new Map(), add = (m, k, c) => { if (k) { if (!m.has(k)) m.set(k, []); m.get(k).push(c); } };
  for (const c of cars) { add(byNo, c.no, c); add(byName, c.f.name.toLowerCase(), c); }
  const above = (list, n) => { let lo = 0, hi = list.length; while (lo < hi) { const m = (lo + hi) >> 1; if (list[m].n < n) lo = m + 1; else hi = m; } return lo ? list[lo - 1] : null; };
  for (const [r, n, full] of held) {
    const no = csvNo(got(r, 'vno')), vn = csvCut(full, 80).toLowerCase(), byN = no ? byNo.get(no) || [] : null, nm = byN && vn && byN.length > 1 ? byN.filter(c => c.f.name.toLowerCase() === vn) : [];
    const list = byN ? (nm.length ? nm : byN) : vn ? byName.get(vn) : cars, c = list && (above(list, n) || (no || vn ? list[0] : null));
    if (!c) { lost.push(n); continue; }
    if (c.items.length < 1000) { c.items.push({name: csvCut(lc(String(r[ic]).replace(/\s+/g, ' ').trim()), 200), date: day(r, 'bought', n) || null, price: money(r, 'price', n)}); items++; }
    else if (!over.includes(c)) over.push(c);
  }
  bad.sort((a, b) => a - b); unpriced.sort((a, b) => a - b);
  return {cars, items, skipped, unread, bad, unpriced, lost, over: over.length, locked};
}
function csvLinks(all, add){
  const byNo = new Map(); for (const c of all) if (c.no) { if (!byNo.has(c.no)) byNo.set(c.no, []); byNo.get(c.no).push(c); }
  const inAdd = new Set(add), link = new Map(), why = {}, no = (k, c) => { (why[k] = why[k] || []).push(c.n); link.delete(c); };
  for (const c of add) { if (!c.ag) continue; const t = byNo.get(c.ag) || [], p = t.length === 1 ? t[0] : null, v1 = agVinOf(c.sc.vin), v2 = p ? agVinOf(p.sc.vin) : '';
    if (!p) no('none', c); else if (p === c) no('loop', c); else if (!inAdd.has(p)) no('out', c); else if (p.f.status !== 'sold') no('sold', c); else if (v1 && v2 && v1 !== v2) no('vin', c); else link.set(c, p); }
  const named = new Map(); for (const p of link.values()) named.set(p, (named.get(p) || 0) + 1);
  for (const [c, p] of [...link]) if (named.get(p) > 1) no('two', c);
  for (const c of [...link.keys()]) { if (!link.has(c)) continue; const seen = [c]; let x = link.get(c); while (x && link.has(x) && !seen.includes(x)) { seen.push(x); x = link.get(x); } if (x === c) for (const y of seen) no('loop', y); }
  for (const k in why) why[k].sort((a, b) => a - b);
  return {link, why};
}
const CSV_AG_WHY = {none: 'no one vehicle in the file has the vehicle no. it names', out: 'the vehicle it names isn’t being added', sold: 'the vehicle it names isn’t sold', vin: 'their two vins differ', two: 'two vehicles name the same earlier one', loop: 'the links would go round in a circle'};
const csvOrder = (cars, link) => { const d = new Map(), dep = c => { if (d.has(c)) return d.get(c); d.set(c, 0); const p = link.get(c), n = p ? dep(p) + 1 : 0; d.set(c, n); return n; };
  return cars.map((c, i) => [c, i, dep(c)]).sort((a, b) => a[2] - b[2] || a[1] - b[1]); };
function csvFields(c, dlr, places){
  const f = Object.assign({}, c.f), x = c.x;
  if (!dlr) { const un = unitFit(x.unit, f.name);
    if ((x.whl && x.whl[0]) || x.brk || x.eng || x.trn || un) f.specs = {engine: x.eng, transmission: x.trn, wheel: x.whl && x.whl[0] ? x.whl : null, brake: x.brk, miles: null, unit: un}; return f; }
  if (x.st) f.state = x.st;
  let miles = x.miles; if (miles != null && x.miU && (x.miU === 'km') !== isCA(unitPlace(f.state, f.plate, true, places))) miles = Math.min(Math.round(x.miU === 'km' ? miles / 1.609344 : miles * 1.609344), 9999999);
  const dot = x.brk && BRK_COLORS.find(b => b[0] === x.brk[1] && b[1] === x.brk[0]), pc = /^pccb (black|red|silver|gunmetal|yellow)$/.test(x.brkRaw) ? x.brkRaw : '';
  f.dealer = {miles, stock: x.stock || '', unit: x.unit || '', url: x.url || '', transmission: x.trn, engine: x.eng, wheel: x.whl, brakes: pc || (dot ? (dot[0] === 'red' ? 's' : dot[0]) : ''), brake: !pc && !dot && x.brk ? x.brk : null, x: x.custom};
  if (x.pending) f.status = 'pending';
  return f;
}
const CSV_ITEMS_ALL = 10000;
function csvFit(cars, haveI){ let room = Math.max(0, CSV_ITEMS_ALL - haveI); const out = cars.map(c => { const k = Math.min(c.items.length, room); room -= k; return k < c.items.length ? Object.assign({}, c, {items: c.items.slice(0, k)}) : c; });
  return {cars: out, cut: cars.reduce((t, c) => t + c.items.length, 0) - out.reduce((t, c) => t + c.items.length, 0)}; }
const csvSame = (f, v) => lc(v.name) === f.name && (v.bought || '') === (f.bought || '') && (v.price == null ? null : +v.price) === (f.price == null ? null : f.price);
function csvNeeds(cars){
  const m = {paint: 0, interior: 0, wheels: 0}; let n = 0;
  for (const c of cars) { const f = csvFields(c, true); if (f.status === 'sold') continue;
    const need = [!f.paint && 'paint', !(f.interior && f.interior_name) && 'interior', !(f.dealer && Array.isArray(f.dealer.wheel) && f.dealer.wheel[0]) && 'wheels'].filter(Boolean);
    if (need.length) n++; for (const k of need) m[k]++; }
  return n ? `${n.toLocaleString('en-US')} won’t be shown to others until filled in: ` + Object.entries(m).filter(([, q]) => q).map(([k, q]) => `${k} on ${q.toLocaleString('en-US')}`).join(', ') : '';
}
const csvView = (c, i, dlr, ag, places) => { const f = csvFields(c, dlr, places), hs = dlr && !f.plate ? unitPlace(f.state, '', true, places) : '';
  return normVeh(Object.assign({id: 'csv' + i, again: ag || '', items: c.items.map((x, j) => Object.assign({id: 'csvi' + i + '-' + j}, x))}, f, hs ? {state: hs} : {}), new Set()); };
let CSV_FOR = null;
let csvWave = false;
async function csvFor(u){
  const j = await api('admin/garage?u=' + encodeURIComponent(u)).catch(() => ({ok: false, error: NO_REACH}));
  if (!j.ok) { toast(j.error || 'didn’t work'); return; }
  CSV_FOR = {u, kind: j.kind, places: Array.isArray(j.places) ? j.places : [], vehicles: j.vehicles.map(v => ({name: v.name, bought: v.bought, price: v.price, order: v.order}))}; csvImport(true);
}
const CSV_FOR_MAX = 300;
function csvImports(){
  const at = v => { const t = parseInt(String(v.id || '').slice(1, -4), 36); return t > 1.6e12 && t < 4e12 ? t : 0; };
  const cars = (S.g && S.g.vehicles || []).map(v => [at(v), v.id]).filter(x => x[0]).sort((a, b) => a[0] - b[0]), out = [];
  let g = null;
  for (const [t, id] of cars) { if (g && t - g.end < 1000) { g.ids.push(id); g.end = t; } else { if (g && g.ids.length > 1) out.push(g); g = {t, end: t, ids: [id]}; } }
  if (g && g.ids.length > 1) out.push(g);
  return out.reverse().slice(0, 5).map(g => ({ids: g.ids, when: new Date(g.t).toLocaleString('en-US', {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'}).toLowerCase().replace(' am', 'am').replace(' pm', 'pm')}));
}
function csvImport(keep){
  if (!keep) CSV_FOR = null;
  const imps = CSV_FOR ? [] : csvImports();
  openSheet(`<div class="sheet-h">add from a csv${CSV_FOR ? ' for @' + esc(CSV_FOR.u) : ''}</div>
    <p class="hint asktxt">${CSV_FOR ? 'their vin, title, registration and private sold prices aren’t added: those lock with their own key. a sold price marked “yes” under “sold price public” is. ' : ''}one vehicle a row, in the template’s columns. only “vehicle” is needed. an item is a row of its own: its vehicle, then the item under “item”. colors by name or hex, dates like 2024-05-01. a file from “download your garage” works as it is.</p>
    <button class="secondary" id="ctpl">download the template</button>
    <button class="primary" id="cpick">choose a file</button>${imps.map((g, i) => `<button type="button" class="dellink" data-imp="${i}">remove the import of ${esc(g.when)} · ${g.ids.length.toLocaleString('en-US')} vehicles</button>`).join('')}`, b => {
    for (const btn of b.querySelectorAll('[data-imp]')) { const ids = imps[+btn.dataset.imp].ids;
      armDelete(btn, 'this can’t be undone.', () => { closeSheet(); const os = ids.map(id => ({kind: 'vehicle', id, op: 'del'})); vPushAll(os); for (const o of os) applyLocal(S.g.vehicles, o); persist(); render(); flushG(); }); }
    b.querySelector('#ctpl').onclick = () => { const btn = b.querySelector('#ctpl'), a = document.createElement('a'), url = URL.createObjectURL(new Blob([csvTpl((CSV_FOR ? CSV_FOR.kind : ME && ME.kind) === 'dealer')], {type: 'text/csv;charset=utf-8'}));
      a.href = url; a.download = `${SITE_ID.name.replace(/ /g, '-')}-template.csv`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); btnSay(btn, 'download the template', '✓ downloaded'); };
    b.querySelector('#cpick').onclick = csvPick;
  });
}
const CSV_BYTES = 20e6;
function csvPick(){
  const pick = document.createElement('input'); pick.type = 'file'; pick.accept = '.csv,text/csv';
  pick.onchange = () => { const file = pick.files && pick.files[0]; if (!file) return; if (file.size > CSV_BYTES) { toast(`that file is too big (${CSV_BYTES / 1e6}mb at most)`); return; }
    const rd = new FileReader(); rd.onload = () => { let g; try { g = csvGarage(rd.result); } catch (e) { toast(e && e.row ? `couldn’t read that file: a quote in row ${e.row} is never closed` : 'couldn’t read that file'); return; } csvSheet(g); }; rd.onerror = () => toast('couldn’t read that file'); rd.readAsText(file); };
  pick.click();
}
function csvSheet(g, all){
  if (!g || !g.cars.length) { toast(g ? 'no vehicles found in that file' : 'that file has no column for the vehicle'); return; }
  const tg = CSV_FOR, mine = tg ? tg.vehicles : S.g && S.g.vehicles || [], dupN = g.cars.filter(c => mine.some(v => csvSame(c.f, v))).length, pool = all ? g.cars : g.cars.filter(c => !mine.some(v => csvSame(c.f, v)));
  if (!pool.length) { csvSheet(g, true); return; }
  const have = mine.length, room = Math.max(0, 1000 - have), cars0 = pool.slice(0, room);
  if (!cars0.length) { toast('your garage is full (1,000 vehicles)'); return; }
  const overN = tg ? cars0.filter(c => c.items.length > CSV_FOR_MAX - 1).length : 0, cars1 = overN ? cars0.map(c => c.items.length > CSV_FOR_MAX - 1 ? Object.assign({}, c, {items: c.items.slice(0, CSV_FOR_MAX - 1)}) : c) : cars0;
  const fit = csvFit(cars1, tg ? 0 : mine.reduce((t, v) => t + ((v.items || []).length), 0)), cars = fit.cars, cutI = fit.cut;
  const priv = cars.some(c => Object.keys(c.sc).some(k => k !== 'sold_for')), sold = cars.some(c => c.sc.sold_for != null), canSeal = !tg && !!CRY.key, clear = !tg && CRY.st === 'none' && !ME.dk, dlr = tg ? tg.kind === 'dealer' : ME.kind === 'dealer';
  const places = dlr ? (tg ? tg.places : ME.dealer && ME.dealer.places) || [] : [];
  const lose = (dlr ? sold : priv || sold) && !(canSeal || clear), whose = tg ? '@' + tg.u + '’s' : 'your';
  const n = cars.length, ni = cars.reduce((t, c) => t + c.items.length, 0), show = cars.slice(0, 100);
  const lk = csvLinks(g.cars, cars), at = new Map(cars.map((c, i) => [c, i]));
  const cnt = (k, t) => { const q = cars.filter(k).length; return q ? t.replace('#', q.toLocaleString('en-US')) : ''; };
  const line = [n.toLocaleString('en-US') + (n === 1 ? ' vehicle' : ' vehicles'), ni ? ni.toLocaleString('en-US') + (ni === 1 ? ' item' : ' items') : ''].filter(Boolean).join(' · ');
  const notes = [dupN && !all ? `${dupN.toLocaleString('en-US')} already in ${whose} garage, left out` : dupN ? `${dupN.toLocaleString('en-US')} of these are already in ${whose} garage` : '',
    g.skipped ? g.skipped + ' rows with no name left out' : '', pool.length > n ? (pool.length - n).toLocaleString('en-US') + ' over the 1,000 left out' : '',
    g.over ? `items past 1,000 left out on ${g.over.toLocaleString('en-US')} ${g.over === 1 ? 'vehicle' : 'vehicles'}: a vehicle holds 1,000` : '',
    cutI ? `${cutI.toLocaleString('en-US')} ${cutI === 1 ? 'item' : 'items'} left out: ${whose} garage holds 10,000 in all` : '',
    dlr && priv ? 'vin, title and registration aren’t kept on a dealer’s cars' : '', lose ? (dlr ? 'private sold prices' : 'vin, title, registration and private sold price') + (tg ? ' left out: they lock with ' + whose + ' own key' : ' left out: unlock them on this device first') : '',
    cnt(c => c.f.sold_pub != null, '# with a public sold price: anyone who can see the vehicle sees it'),
    (r => r.length ? '“sold price public” not read on ' + csvRowsSay(r) + ': only yes or no is, so ' + (r.length === 1 ? 'that sold price is' : 'those sold prices are') + ' read as private' : '')(cars.filter(c => c.x.spBad).map(c => c.n).sort((a, b) => a - b)),
    (r => r.length ? '“sold price public” left out on ' + csvRowsSay(r) + ': no sold price there to make public' : '')(cars.filter(c => c.x.spNone).map(c => c.n).sort((a, b) => a - b)),
    overN ? `items past ${CSV_FOR_MAX - 1} left out on ${overN.toLocaleString('en-US')}: the most one vehicle brings into someone else’s garage` : '',
    !dlr ? cnt(c => c.x.miles != null, 'miles left out on #: only a dealer’s listing has them') : '', !dlr ? cnt(c => c.x.custom, 'custom details left out on #: only a dealer’s listing has them') : '', !dlr ? cnt(c => c.x.unit && !unitFit(c.x.unit, c.f.name), 'unit left out on #: only a numbered car has one') : '',
    cnt(c => c.x.noDot, '# with a color name the lists don’t have: kept by name where it can be, with no dot'),
    cnt(c => c.x.whlLost, 'wheels left out on #: a finish the lists don’t have (a “wheels hex” column keeps it)'),
    cnt(c => c.x.accLost, 'stripes left out on #: a color name the lists don’t have (a “stripes hex” column keeps it)'),
    dlr ? csvNeeds(cars) : '',
    g.unpriced && g.unpriced.length ? 'prices that couldn’t be read left out on ' + csvRowsSay(g.unpriced) + ': write them like 45,000' : '',
    g.bad && g.bad.length ? 'dates that couldn’t be read left out on ' + csvRowsSay(g.bad) : '',
    g.lost && g.lost.length ? 'items whose vehicle isn’t in the file left out on ' + csvRowsSay(g.lost) : '',
    g.locked ? `vin, title, registration and private sold price aren’t in the file for ${g.locked.toLocaleString('en-US')} ${g.locked === 1 ? 'vehicle' : 'vehicles'}: they were locked where it was downloaded` : '',
    ...Object.entries(lk.why).map(([k, rows]) => 'again left out on ' + csvRowsSay(rows) + ': ' + CSV_AG_WHY[k]),
    g.unread.length ? 'columns not read: ' + g.unread.join(', ') : ''].filter(Boolean);
  openSheet(`<div class="sheet-h">add from a csv</div><p class="hint csvline">${esc(line)}</p>${notes.map(t => `<p class="hint csvline csvnote">${esc(t)}</p>`).join('')}
    <div class="vlist csvprev">${show.map((c, i) => vehCard(csvView(c, i, dlr, lk.link.has(c) ? 'csv' + at.get(lk.link.get(c)) : '', places), {k: 'csv:'})).join('')}</div>${n > show.length ? `<p class="hint csvmore">and ${(n - show.length).toLocaleString('en-US')} more</p>` : ''}
    <button class="primary" id="ok">add ${n.toLocaleString('en-US')} ${n === 1 ? 'vehicle' : 'vehicles'}</button>${dupN && !all && pool.length < g.cars.length ? `<button class="secondary" id="okall">show all ${g.cars.length.toLocaleString('en-US')}, with the ones already there</button>` : ''}`, b => {
    specFitCards(b);
    if (b.querySelector('#okall')) b.querySelector('#okall').onclick = () => csvSheet(g, true);
    let reqs = null, sent = 0, added = 0;
    b.querySelector('#ok').onclick = async () => { const ok = b.querySelector('#ok'); ok.disabled = true;
      if (tg) {
        if (!reqs) { reqs = [[]]; const ids = new Map(cars.map(c => [c, newId('v')])), tb = Math.max(0, ...tg.vehicles.map(x => ordOf(x) < 1e9 ? ordOf(x) : 0)); csvOrder(cars, lk.link).forEach(([c, i]) => { const id = ids.get(c), one = [{kind: 'vehicle', id, fields: Object.assign(csvFields(c, dlr, places), {order: tb + i + 1}, lk.link.has(c) ? {again: ids.get(lk.link.get(c))} : {})}].concat(c.items.map(x => ({kind: 'item', id: newId('i'), fields: Object.assign({vehicle: id}, x)})));
          const last = reqs[reqs.length - 1]; if (last.length && last.length + one.length > 100) reqs.push(one); else last.push(...one); }); }
        for (; sent < reqs.length; sent++) { const j = await api('admin/garage', {username: tg.u, ops: reqs[sent]}).catch(() => ({ok: false, error: NO_REACH})); if (!j.ok) { ok.disabled = false; toast(j.error || 'didn’t work'); return; } added += j.added; }
        if (added < n) toast(`${(n - added).toLocaleString('en-US')} weren’t added: their garage is full`);
        closeSheet(); loadAdmin(); return; }
      const base = Math.max(0, ...(S.g.vehicles || []).map(x => ordOf(x) < 1e9 ? ordOf(x) : 0));
      const ops = [], ids = new Map(cars.map(c => [c, newId('v')]));
      for (const [c, i] of csvOrder(cars, lk.link)) { const id = ids.get(c), f = Object.assign(csvFields(c, dlr, places), {order: base + i + 1}, lk.link.has(c) ? {again: ids.get(lk.link.get(c))} : {});
        const sc = dlr ? (c.sc.sold_for != null ? {sold_for: c.sc.sold_for} : {}) : c.sc;
        if (Object.keys(sc).length) {
          if (canSeal) { try { f.sec = await cSeal(CRY.key, cEnc.encode(JSON.stringify(sc)), 'veh:' + id); SECV.set(id, {s: f.sec, d: sc}); }
            catch (e) { ok.disabled = false; toast('couldn’t lock the vin, title and registration of ' + c.f.name + ': nothing was added'); return; } }
          else if (clear) Object.assign(f, sc); }
        ops.push({kind: 'vehicle', id, fields: f});
        c.items.forEach(x => ops.push({kind: 'item', id: newId('i'), fields: Object.assign({vehicle: id}, x)})); }
      vPushAll(ops); for (const o of ops) applyLocal(S.g.vehicles, o);
      persist(); closeSheet(); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { gWaveNext = true; waveOn = csvWave = true; } view = 'garage'; delMode = false; render(); scrollTo(0, 0); flushG(); };
  });
}
let inviteParam = new URLSearchParams(location.search).get('invite') || '';
let invInfo = null, invChecking = false;
const INV_GAP = 500;
const INV_TYPE = 60;
let invHeld = '', invT = 0, invSeq = 0, invAuto = '', invTypeT = 0, invShown = false, invPlayT = 0, invPlaying = false, invRun = 0, invN = 0;
let auTyped = false, auPart = '';
document.addEventListener('input', e => { if (!e.target || e.target.id !== 'au') return;
  if (auPart && e.target.value.startsWith(auPart) && e.target.value !== auPart) { clearTimeout(invTypeT); e.target.value = e.target.value.slice(auPart.length); invAuto = ''; }
  auPart = ''; auTyped = !!e.target.value; }, true);
function invType(u, name, seq){
  clearTimeout(invTypeT);
  if (auTyped && u.value) { invAuto = ''; return; }
  const end = () => { const pw = document.getElementById('ap'); if (pw) pw.focus(); };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { u.value = name; end(); return; }
  u.value = ''; let n = 0;
  const step = () => { if (seq !== invSeq || !u.isConnected || u.value !== name.slice(0, n)) { auPart = ''; return; } u.value = auPart = name.slice(0, ++n); if (n < name.length) invTypeT = setTimeout(step, PH_TYPE); else { auPart = ''; end(); } };
  step();
}
function invPlay(){
  if (!inviteParam || !invInfo || !invInfo.valid || invShown || invPlaying || view !== 'signup') return;
  invPlaying = true; const run = ++invRun, code = inviteParam, reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const live = () => run === invRun && view === 'signup';
  const put = () => { const b = document.getElementById('invc'); if (b) { b.children[0].textContent = code.slice(0, invN); b.children[1].textContent = code.slice(invN); } return !!b; };
  const done = () => {
    if (!live()) { invPlaying = false; return; }
    const row = document.querySelector('.authf .invrow'), u = document.getElementById('au'); if (!row || !u) { invPlaying = false; return; }
    invShown = true; invPlaying = false; const seq = ++invSeq;
    row.classList.add('good');
    if (invInfo.name) { invAuto = invInfo.name; invType(u, invInfo.name, seq); } else u.focus();
  };
  const tick = () => { if (!live()) { invPlaying = false; return; } invN++; put(); if (invN < code.length) invPlayT = setTimeout(tick, INV_TYPE); else invPlayT = setTimeout(done, INV_TYPE); };
  clearTimeout(invPlayT); invN = 0;
  if (reduced) { invN = code.length; put(); done(); } else invPlayT = setTimeout(tick, INV_GAP);
}
function invTyped(e){
  const ac = e.target, row = ac.closest('.invrow'), code = ac.value.trim().toLowerCase(), seq = ++invSeq; clearTimeout(invT);
  const off = () => { row.classList.remove('good'); clearTimeout(invTypeT); const u = document.getElementById('au'); if (invAuto && u && invAuto.startsWith(u.value)) u.value = ''; invAuto = ''; };
  if (!/^[a-z0-9]{4,}$/.test(code)) { off(); return; }
  const go = async (again) => {
    const j = await api('invite/' + encodeURIComponent(code)).catch(() => null);
    if (seq !== invSeq || view !== 'signup' || !ac.isConnected) return;
    if (!j && !again) { invT = setTimeout(() => go(true), INV_GAP); return; }
    if (j && j.ok && j.valid) {
      invHeld = j.name || '';
      row.classList.add('good'); row.classList.remove('bad');
      const u = document.getElementById('au'); if (j.name && u) { u.parentElement.classList.remove('bad'); invAuto = j.name; invType(u, j.name, seq); } else { if (u && invAuto && invAuto.startsWith(u.value)) { clearTimeout(invTypeT); u.value = ''; invAuto = ''; } if (u && !u.value && (document.activeElement === ac || document.activeElement === document.body)) u.focus(); }
    } else { invHeld = ''; off(); }
  };
  if (e.inputType === 'insertFromPaste' || e.inputType === 'insertFromDrop') go(); else invT = setTimeout(go, INV_GAP);
}
document.addEventListener('input', e => { if (e.target.id === 'ac' && e.target.type !== 'hidden') invTyped(e); });
async function checkInvite(){
  if (!inviteParam || invInfo || invChecking) return;
  invChecking = true;
  const j = await api('invite/' + encodeURIComponent(inviteParam)).catch(() => null);
  invChecking = false;
  if (!j || (!j.ok && /slow down/.test(j.error || ''))) { if (view === 'signup') setTimeout(checkInvite, INV_GAP); return; }
  if (j && j.ok) { invInfo = j;
    if (view !== 'signup') return;
    if (j.valid) { invPlay(); return; }
    if (!typingInMain()) return render();
    const u = document.getElementById('au'), ok = document.getElementById('invc'), er = document.getElementById('aerr');
    if (u && !u.value && !auTyped && j.name) u.value = j.name;
    if (ok) ok.closest('.invrow').classList.toggle('good', !!j.valid);
    if (er && !j.valid) { er.classList.add('on'); er.textContent = j.used ? 'this invite has already been used.' : j.full ? 'this invite is full. ask for a new one.' : 'this invite link isn’t valid. ask for a new one.'; }
  }
}
function placeWl(){
  const a = document.querySelector('.authc'), m = a && a.querySelector('.wldone.cen'), c = a && a.querySelector('#authf'), d = document.getElementById('tabs');
  if (!m || !c || !d) return;
  const top = c.getBoundingClientRect().bottom, bot = d.getBoundingClientRect().top;
  m.style.top = ((top + bot) / 2 - m.offsetHeight / 2 - a.getBoundingClientRect().top) + 'px';
}
addEventListener('resize', placeWl);
function authHTML(){
  const up = view === 'signup';
  if (up) checkInvite();
  return `<div class="authc"><header class="top who"><h1 class="ttl">${up ? 'sign up' : 'log in'}</h1></header>
  <form class="card authf ${up && inviteParam ? 'inv' : ''}" id="authf">
    ${up ? (inviteParam
      ? `<div class="pdate invrow ${invInfo && invInfo.valid && invShown ? 'good' : ''}"><span>invite code</span><span class="ival"><b id="invc">${(c => `<span>${esc(invShown || (invInfo && !invInfo.valid) ? c : c.slice(0, invN))}</span><span class="rest">${esc(invShown || (invInfo && !invInfo.valid) ? '' : c.slice(invN))}</span>`)(inviteParam)}</b></span><input type="hidden" id="ac" value="${esc(inviteParam)}"></div>`
      : `<label class="pdate invrow"><span>invite code</span><input id="ac" class="pin raw" placeholder="paste it here" autocomplete="off" autocapitalize="none" spellcheck="false"></label>`) : ''}
    <div class="atw"><span>@</span><input id="au" placeholder="username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="20" ${up && invInfo && invInfo.valid && invShown && invInfo.name && !auTyped ? `value="${esc(invInfo.name)}"` : ''}></div>
    <div class="pwwrap"><input id="ap" class="field raw" type="password" placeholder="password${up ? ' (8+ characters)' : ''}" autocomplete="${up ? 'new-password' : 'current-password'}"><button type="button" class="pweye" data-act="pweye" aria-label="show password">${EYE_SVG(false)}</button></div>
    <p class="aerr${up && invInfo && !invInfo.valid ? ' on' : ''}" id="aerr">${up && invInfo && !invInfo.valid ? (invInfo.used ? 'this invite has already been used.' : invInfo.full ? 'this invite is full. ask for a new one.' : 'this invite link isn’t valid. ask for a new one.') : ''}</p>
    <button class="primary" type="submit">${up ? 'create account' : 'log in'}</button>
    ${up ? `<p class="hint agree">by signing up, you agree to the <a href="/terms" target="_blank" rel="noopener">terms of service</a> and <a href="/privacy" target="_blank" rel="noopener">privacy notice</a>.</p>` : ''}
    ${up ? '' : `<button type="button" class="linkbtn" data-act="forgotpw">forgot password?</button>`}
  </form>${up && !(inviteParam && (!invInfo || invInfo.valid)) ? `<div class="wlslot${wlOpen && !wlSent ? ' open' : ''}"${wlSent ? ' aria-hidden="true" style="visibility:hidden"' : ''}><button type="button" class="wlpill" data-view="waitlist"${wlSent ? ' tabindex="-1"' : ''}>join waitlist</button></div>${wlSent ? `<p class="hint wldone cen">you’re on the waitlist. you’ll hear back via email at <b>${esc(wlSent)}</b>.</p>` : ''}` : ''}</div>`;
}
let wlSent = '', wlDone = false;
const wlDraft = {ig: '', em: '', msg: '', un: '', hx: ''};
function waitlistHTML(){
  const d = wlDraft;
  return `<div class="authc"><header class="top who"><h1 class="ttl">join waitlist</h1></header>
  <div class="wlwrap">${wlDone ? `<p class="hint wldone ov"><span>you’re on the waitlist. you’ll hear back via email at <b>${esc(wlSent)}</b>.</span></p>` : ''}
  <div class="card wlpick" id="wlpick"${wlDone ? ' style="visibility:hidden" aria-hidden="true"' : ''}>
    <div class="atw"><span>@</span><input id="wun" placeholder="username" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="20" enterkeyhint="next" aria-label="username you'd like (optional)" value="${esc(d.un)}"></div>
    <div class="wlcol"><div class="wlhxs" id="wlhxs"><label class="atw wlhx" id="wlhxb"><span>#</span><span class="wlhxi"><input id="wlhx" placeholder="${wlPh()}" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="3" enterkeyhint="next" aria-label="color you'd like, 3 characters (optional)" value="${esc(d.hx)}"><i class="wlgh" id="wlgh" aria-hidden="true"></i></span></label></div><div class="wldots" id="wldots" role="group" aria-label="colors you could pick"></div></div>
  </div>
  <form class="card authf wlf" id="wlf" novalidate${wlDone ? ' style="visibility:hidden" aria-hidden="true"' : ''}>
    <input id="wem" class="field raw" type="email" inputmode="email" placeholder="email" autocomplete="email" autocapitalize="none" spellcheck="false" maxlength="120" enterkeyhint="next" aria-label="email" value="${esc(d.em)}">
    <div class="atw"><span>@</span><input id="wig" placeholder="instagram" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="31" enterkeyhint="next" aria-label="instagram" value="${esc(d.ig)}"></div>
    <textarea id="wmsg" class="field wmsg" placeholder="why are you interested?" maxlength="1000" aria-label="why are you interested">${esc(d.msg)}</textarea>
    <input id="whp" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
    <button class="primary wlsend${/^[0-9a-f]{3}$/.test(d.hx) ? ' own' : ''}" type="submit"${/^[0-9a-f]{3}$/.test(d.hx) ? ` style="${wlBtn(d.hx)}"` : ''}>send</button>
  </form></div><p class="wlfine" id="wlfine"${wlDone ? ' style="visibility:hidden"' : ''}>usernames and colors aren’t guaranteed.</p></div>`;
}
let wlPal = null, wlPalAsked = false;
const wlBtn = h => { const c = '#' + h, L = lumOf(hex6(c)); return `--bgt:${c};color:${L > .45 ? '#1c1b19' : '#ffffff'};--em:${csEm(c)}`; };
const HOUSE_PAL = {red: ['#c23', '#b34', '#c33', '#e55'], orange: ['#e83', '#a52', '#c84'], yellow: ['#eb3', '#ec7', '#ed4', '#ed8', '#ed9', '#eea'],
  green: ['#452', '#683', '#8b3', '#df8', '#ceb', '#394', '#485', '#7b6', '#cdc', '#294'], blue: ['#6ab', '#7cc', '#235', '#47a', '#48c', '#8ad', '#bcd'],
  pink: ['#eab', '#b67', '#d67', '#e69', '#a47', '#b6a'], brown: ['#422', '#a65', '#532', '#542', '#742', '#643', '#975', '#a74', '#b96', '#cb9', '#987']};
const wlFamOf = {};
function wlCands(){
  const out = []; for (const f in HOUSE_PAL) for (const h of HOUSE_PAL[f]) { out.push(h); wlFamOf[h] = f; }
  return out.sort(() => Math.random() - .5);
}
const wlSteps = (a, b) => [1, 2, 3].reduce((s, i) => s + Math.abs(parseInt(a[i], 16) - parseInt(b[i], 16)), 0), wlLike = (a, b) => wlFamOf[a] === wlFamOf[b] || wlSteps(a, b) <= 4;
const wlRows = {};
function wlRow(n){
  if (wlRows[n]) return wlRows[n];
  const pal = wlPal || [], shuf = a => a.slice().sort(() => Math.random() - .5), fams = shuf([...new Set(pal.map(h => wlFamOf[h]))]), pick = [];
  for (const f of fams.slice(0, n)) pick.push(shuf(pal.filter(h => wlFamOf[h] === f))[0]);
  for (const h of shuf(pal)) { if (pick.length >= n) break; if (!pick.some(x => wlSteps(x, h) <= 4)) pick.push(h); }
  let best = pick, bestBad = 1e9;
  for (let t = 0; t < 400 && bestBad; t++) { const o = shuf(pick), bad = o.slice(1).filter((h, i) => wlLike(h, o[i])).length; if (bad < bestBad) { best = o; bestBad = bad; } }
  return wlRows[n] = best;
}
function wlFit(over){
  const box = document.getElementById('wlhxb'), dots = document.getElementById('wldots'); if (!box || !dots) return;
  const cs = getComputedStyle(box.querySelector('input')), hs = getComputedStyle(box.querySelector('span')), cx = wlFit.c || (wlFit.c = document.createElement('canvas').getContext('2d'));
  const fnt = s => `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`, ls = s => parseFloat(s.letterSpacing) || 0;
  cx.font = fnt(cs); const ch = Math.max(...'0123456789abcdef'.split('').map(c => cx.measureText(c).width)) + ls(cs);
  cx.font = fnt(hs); const hw = cx.measureText('#').width + ls(hs);
  const bw = Math.ceil(14 + hw + 2 + 3 * ch + 14) + 'px', slot = document.getElementById('wlhxs'), un = document.getElementById('wun');
  if (!box.querySelector('.hxm')) box.style.width = bw;
  if (slot) { slot.style.width = bw; slot.style.height = un.parentElement.getBoundingClientRect().height + 'px'; }
  const D = 34, G = 9, W = dots.getBoundingClientRect().width, n = Math.max(0, Math.floor((W + G) / (D + G)));
  const cur = over || (document.getElementById('wlhx') || {}).value || '', want = wlRow(n).slice();
  if (/^[0-9a-f]{3}$/.test(cur) && want.length && !want.includes('#' + cur)) want[0] = '#' + cur;
  if (dots.dataset.k === want.join() + '|' + cur) return; dots.dataset.k = want.join() + '|' + cur;
  dots.style.gap = n > 1 ? ((W - n * D) / (n - 1)) + 'px' : '';
  const have = [...dots.children];
  if (have.length === want.length) { have.forEach((x, i) => { const h = want[i]; x.dataset.h = h.slice(1); x.style.background = h; x.style.setProperty('--em', csEm(h)); x.setAttribute('aria-label', h); x.classList.toggle('on', h.slice(1) === cur); }); return; }
  dots.innerHTML = want.map(h => `<button type="button" class="cs${h.slice(1) === cur ? ' on' : ''}" data-h="${h.slice(1)}" style="background:${h};--em:${csEm(h)}" aria-label="${h}"></button>`).join('');
}
async function wlColors(){
  if (!wlPal) wlPal = wlCands();
  if (wlPalAsked) return; wlPalAsked = true;
  const j = await api('waitlist/colors', {c: wlPal}).catch(() => null);
  if (j && j.ok && Array.isArray(j.free)) { const free = j.free.filter(h => wlPal.includes(h));
    for (const k in wlRows) { const row = wlRows[k];
      row.forEach((h, i) => { if (free.includes(h)) return; const open = free.filter(x => !row.includes(x)).sort(() => Math.random() - .5);
        const near = x => [row[i - 1], row[i + 1]].some(y => y && y !== h && wlLike(x, y)), nx = open.find(x => wlFamOf[x] === wlFamOf[h] && !near(x)) || open.find(x => !near(x)) || open[0];
        if (nx) row[i] = nx; else row.splice(i, 1, null); });
      wlRows[k] = row.filter(Boolean); }
    wlPal = free; if (view === 'waitlist') wlFit(); }
  else wlPalAsked = false;
}
function wlMorph(six){
  const inp = document.getElementById('wlhx'), box = document.getElementById('wlhxb'); if (!inp || !box) return;
  inp.classList.remove('dnh'); box.classList.remove('bad');
  const d0 = main.querySelector('#wldots .cs'), min = d0 ? d0.getBoundingClientRect().right + 4 - box.getBoundingClientRect().left : 0;
  hexMorph(inp, six, {box, w: box.style.width, pad: 14, min, ease: true, start: s => {
      setTimeout(() => { const ds = main.querySelectorAll('#wldots .cs'); ds.forEach(x => x.style.transition = 'none'); wlFit(hexTo3(s)); void (ds[0] && ds[0].offsetWidth); ds.forEach(x => x.style.transition = '');
        const b = main.querySelector('.wlsend'); if (b) { b.classList.add('own'); b.setAttribute('style', wlBtn(hexTo3(s))); } }, 250); },
    done: three => { inp.value = three; wlHex(three); }});
}
function wlHex(v){
  wlDraft.hx = v; const b = main.querySelector('.wlsend'), ok = /^[0-9a-f]{3}$/.test(v);
  if (b) { b.classList.toggle('own', ok); if (ok) b.setAttribute('style', wlBtn(v)); else b.removeAttribute('style'); }
  wlFit();
}
const wlDarkQ = matchMedia('(prefers-color-scheme: dark)'), wlPh = () => darkTheme() ? '123' : 'abc';
wlDarkQ.addEventListener('change', () => { const i = document.getElementById('wlhx'); if (i) i.placeholder = wlPh(); });
function wlBind(){
  const dots = document.getElementById('wldots'), inp = document.getElementById('wlhx'), gh = document.getElementById('wlgh'); if (!dots || !inp) return;
  wlColors(); wlFit();
  dots.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const x = e.target.closest('.cs'); if (!x || inp.value) return; gh.textContent = x.dataset.h; inp.classList.add('dnh'); });
  dots.addEventListener('pointerleave', () => inp.classList.remove('dnh'));
  dots.addEventListener('mousedown', e => { if (e.target.closest('.cs')) e.preventDefault(); });
  dots.addEventListener('click', e => { const x = e.target.closest('.cs'); if (!x) return;
    inp.classList.remove('dnh'); if (!inp.value || inp.classList.contains('dnfresh')) { inp.classList.add('dnfresh'); inp.getBoundingClientRect(); requestAnimationFrame(() => requestAnimationFrame(() => inp.classList.remove('dnfresh'))); }
    inp.value = x.dataset.h; inp.closest('.atw').classList.remove('bad'); wlHex(inp.value);
    if (DESK()) { inp.focus({preventScroll: true}); inp.setSelectionRange(3, 3); } });
}
addEventListener('resize', () => { if (view === 'waitlist') wlFit(); });
document.addEventListener('mousedown', e => {
  const a = e.target.closest && e.target.closest('.atw'); if (!a || e.button || e.target.tagName === 'INPUT') return;
  const i = a.querySelector('input'); if (!i || i.disabled) return;
  e.preventDefault(); i.focus({preventScroll: true}); try { const n = i.value.length; i.setSelectionRange(n, n); } catch (x) {}
});
async function waitlistSend(){
  const g = id => document.getElementById(id), btn = main.querySelector('#wlf .wlsend');
  const box = {em: g('wem'), ig: g('wig').parentElement, un: g('wun').parentElement, hx: g('wlhxb'), msg: g('wmsg')}, inner = {ig: 'wig', un: 'wun', hx: 'wlhx'}, mark = bad => { for (const k in box) box[k].classList.toggle('bad', bad.includes(k)); if (bad.length) (inner[bad[0]] ? g(inner[bad[0]]) : box[bad[0]]).focus(); };
  const email = g('wem').value.trim().toLowerCase(), ig = g('wig').value.trim().toLowerCase().replace(/^@+/, ''), msg = g('wmsg').value.trim(), name = g('wun').value.trim(), hx = g('wlhx').value.trim();
  const bad = [];
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) bad.push('em');
  if (!/^[a-z0-9._]{1,30}$/.test(ig)) bad.push('ig');
  if (name && !/^[a-z0-9]{3,20}$/.test(name)) bad.push('un');
  if (hx && !/^[0-9a-f]{3}$/.test(hx)) bad.push('hx');
  if (msg.length < 2) bad.push('msg');
  mark(bad); if (bad.length) return;
  btn.disabled = true; btn.textContent = 'sending…';
  const j = await api('waitlist', {ig, email, msg, name, color: hx ? '#' + hx : '', website: g('whp').value}).catch(() => ({ok: false, error: NO_REACH}));
  if (!j.ok) {
    btn.disabled = false; btn.textContent = 'send';
    const e = j.error || '', sb = /instagram/.test(e) ? ['ig'] : /email/.test(e) ? ['em'] : /message/.test(e) ? ['msg'] : /username/.test(e) ? ['un'] : /color|^#/.test(e) ? ['hx'] : [];
    if (sb.length) mark(sb);
    if (!sb.length || j.status === 409) toast(e || 'didn’t send, try again');
    if (j.status === 409 && sb[0] === 'hx' && wlPal) { wlPal = wlPal.filter(h => h !== '#' + hx); for (const k in wlRows) delete wlRows[k]; wlFit(); }
    return;
  }
  wlSent = email; Object.assign(wlDraft, {ig: '', em: '', msg: '', un: '', hx: ''});
  const fade = (el, a, b, ms) => el && el.animate ? el.animate([{opacity: a}, {opacity: b}], {duration: ms, easing: EASE, fill: 'both'}).finished.catch(() => {}) : Promise.resolve();
  await Promise.all([fade(g('wlf'), 1, 0, 350), fade(g('wlpick'), 1, 0, 350)]);
  if (view !== 'waitlist') return;
  wlDone = true; render(); const msgEl = main.querySelector('.wldone'); fade(msgEl, 0, 1, 450);
  setTimeout(async () => {
    if (view !== 'waitlist' || !wlDone) return;
    await fade(main.querySelector('.authc'), 1, 0, 450);
    if (view !== 'waitlist' || !wlDone) return;
    view = 'signup'; render(); scrollTo(0, 0); fade(main.querySelector('.authc'), 0, 1, 600);
  }, 6000);
}
document.addEventListener('pointerdown', e => { const b = e.target.closest && e.target.closest('.pweye'); if (b) b.dataset.f = document.activeElement === b.parentElement.querySelector('input') ? '1' : ''; }, true);
document.addEventListener('mousedown', e => { if (e.target.closest && e.target.closest('.pweye')) e.preventDefault(); }, true);
let afKey = '', wlOpen = false;
document.addEventListener('mouseover', e => { if (wlOpen || !e.target.closest) return; const pl = e.target.closest('.wlpill'); if (pl) { wlOpen = true; pl.parentNode.classList.add('open'); } }, {passive: true});
function authFocus(){
  if (!(view === 'login' || view === 'signup' || view === 'waitlist')) { afKey = ''; return; }
  const k = view + '|' + inviteParam; if (afKey === k) return; afKey = k; wlOpen = false; if (view === 'signup') invPlay(); { const sl = document.querySelector('.wlslot'); if (sl) sl.classList.remove('open'); }
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const f = view === 'waitlist' ? document.getElementById('wem') : view === 'signup' && document.querySelector('#ac.pin') ? document.getElementById('ac') : document.getElementById('au');
  if (f) f.focus({preventScroll: true});
}
function centerAerr(){
  const er = document.getElementById('aerr'); if (!er) return;
  er.style.top = '';
  const txt = er.textContent, above = document.getElementById('ap'), below = er.nextElementSibling;
  if (!txt || !above || !below) return;
  const cs = getComputedStyle(er), cx = document.createElement('canvas').getContext('2d');
  cx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const m = cx.measureText(txt);
  const mk = () => { const i = document.createElement('i'); i.style.cssText = 'display:inline-block;width:0;height:0'; return i; }, a = mk(), b = mk();
  er.prepend(a); er.append(b);
  const inkTop = a.getBoundingClientRect().bottom - m.actualBoundingBoxAscent, inkBot = b.getBoundingClientRect().bottom + m.actualBoundingBoxDescent;
  a.remove(); b.remove();
  const gapAbove = inkTop - above.getBoundingClientRect().bottom, gapBelow = below.getBoundingClientRect().top - inkBot;
  er.style.top = (gapBelow - gapAbove) / 2 + 'px';
}
function setAerr(text){
  const er = document.getElementById('aerr'); if (!er) return;
  const cur = er.getBoundingClientRect().height;
  if (text) {
    er.textContent = text;
    er.style.transition = 'none'; er.classList.add('on'); er.style.height = 'auto';
    centerAerr();
    const h = er.getBoundingClientRect().height;
    if (!cur) er.classList.remove('on');
    er.style.height = cur + 'px'; er.getBoundingClientRect(); er.style.transition = '';
    er.classList.add('on'); er.style.height = h + 'px';
    afterTrans(er, 'height', () => { if (er.classList.contains('on')) er.style.height = ''; });
  } else if (er.classList.contains('on')) {
    er.style.height = cur + 'px'; er.getBoundingClientRect();
    er.classList.remove('on'); er.style.height = '0px';
    afterTrans(er, 'height', () => { if (!er.classList.contains('on')) { er.textContent = ''; er.style.height = ''; } });
  }
}
async function doAuth(){
  const up = view === 'signup', g = id => document.getElementById(id), btn = main.querySelector('#authf .primary');
  const body = {username: g('au').value.trim().toLowerCase()}, pw = g('ap').value;
  if (up) body.code = g('ac').value.trim();
  const box = {ac: up ? g('ac').closest('.invrow') : null, au: g('au').parentElement, ap: g('ap')};
  const mark = bad => { for (const k in box) if (box[k]) box[k].classList.toggle('bad', bad.includes(k)); const f = bad[0] && g(bad[0]); if (f && f.type !== 'hidden') f.focus(); };
  const bad = [];
  if (up && !body.code) bad.push('ac');
  const held = (invInfo && invInfo.name) || invHeld;
  if (up ? !(/^[a-z0-9]{3,20}$/.test(body.username) || (held && held === body.username && /^[a-z0-9]{1,20}$/.test(body.username))) : !body.username) bad.push('au');
  if (up ? pw.length < 8 : !pw) bad.push('ap');
  mark(bad); if (bad.length) { setAerr(up && bad.includes('au') && body.username ? (held && held !== body.username ? `this invite is for @${held}` : 'usernames are 3–20 lowercase letters and numbers') : ''); return; }
  btn.disabled = true; btn.textContent = up ? 'creating…' : 'logging in…';
  if (outOwed() && !outP) outSend();
  if (outP) await outP;
  let j;
  try { body.px = await pwX(pw, body.username); } catch (e) { btn.disabled = false; btn.textContent = up ? 'create account' : 'log in'; toast('couldn’t lock your password on this device'); return; }
  j = await api(up ? 'signup' : 'login', body).catch(() => ({ok: false, error: NO_REACH}));
  if (!up && j.need === 'raw') j = await api('login', {...body, password: pw}).catch(() => ({ok: false, error: NO_REACH}));
  if (!j.ok) {
    btn.disabled = false; btn.textContent = up ? 'create account' : 'log in';
    const e = j.error || 'something went wrong';
    const only = /^wrong username or password/.test(e) ? ['au', 'ap'] : /^passwords need/.test(e) ? ['ap'] : null;
    setAerr(only ? '' : e); mark(only || (/username/.test(e) ? ['au'] : /invite|code/.test(e) ? ['ac'] : []));
    return;
  }
  inviteParam = ''; if (location.search) history.replaceState(null, '', location.pathname);
  outSet(false);
  setMe(j.user); gQuick = false; sortOpen = false; gWaitStart();
  if (up) S.g = {user: ME.username, vehicles: []};
  view = 'garage'; render(); scrollTo(0, 0);
  cryAfterAuth(pw); flushG(); if (typeof signedInExtra === 'function') signedInExtra(false);
}
document.addEventListener('input', e => { if (e.target && e.target.id === 'ac') { const m = e.target.value.match(/[?&]invite=([a-z0-9]+)/i); if (m) e.target.value = m[1]; } }, true);
let sq = '', sRes = null, sLast = 0, sBusy = false, sTop = false;
const sCache = new Map(), S_KEEP = 120000;
let eggDark = false;
function searchHTML(){
  return `<div class="srch ${sRes || sTop ? 'has' : ''} ${eggDark && !sRes && !sTop ? 'dark' : ''} ${pgFade && !sRes && !sTop ? 'in' : ''}">
    <div class="brand hbase${SITE_ID.house ? '' : ' nohouse'} ${altOn() ? 'alt' : ''}" data-t="${SITE_ID.name}" aria-hidden="${sRes || sTop ? 'true' : 'false'}"><span class="bwrap"><span class="bmark" data-t="${SITE_ID.name}">${NAME_CH.map((ch, i) => { ch = ch === ' ' ? '\u00a0' : ch; return `<span class="c${i}">${ch}</span>`; }).join('')}</span>${SITE_ID.beta ? `<span class="bver" data-act="bver"><span class="vn" data-v="v${APP_VER}"></span></span>` : ''}<span class="bhouse" aria-hidden="true"><i class="bwall"><i class="bsh"><i></i></i></i><i class="broof"></i></span></span></div>
    <form id="sf" class="sbox ${sq || sTop ? 'filled' : ''} ${sq === '*' ? 'star' : ''}" autocomplete="off" role="search"><span>@</span><i class="sst" aria-hidden="true"></i><input id="sq" type="search" value="${esc(sq)}" placeholder="username" autocapitalize="none" autocomplete="off" spellcheck="false" enterkeyhint="search" maxlength="20" aria-label="search usernames"><button type="button" class="sclr" data-act="sclr" aria-label="clear search" tabindex="-1">clear</button></form>
    ${typeof searchExtraHTML === 'function' ? searchExtraHTML() : ''}
    <div id="sres" class="${sRes ? 'show' : ''}">${sResHTML()}</div></div>`;
}
function sResHTML(){
  if (!sRes || sRes.loading) return '';
  if (sRes.err) return `<p class="empty">${esc(sRes.err)}</p>`;
  if (!sRes.list.length) return `<p class="empty">${sRes.q === '*' ? 'no public garages yet' : 'no one goes by @' + esc(sRes.q)}</p>`;
  return sCards(sRes.list);
}
function sCards(list){
  return list.map(u => `<button class="card ucard" data-act="user" data-u="${esc(u.username)}">
      ${dot(u.color, 'big', u.username)}<span class="ut"><b>@${esc(u.username)}${vb(u)}${u.dealer ? '<small>dealer</small>' : ''}${ME && ME.username === u.username ? '<small>you</small>' : ''}</b>
      <small>${u.private ? 'private garage' : vehCount(u.username, u.vehicles) + (u.total ? ' · ' + fmtP(u.total) + ' all in' : '')}</small></span>
      ${u.private ? '' : '<span class="chev"><i class="chv r" aria-hidden="true"></i></span>'}</button>`).join('');
}
let brandGen = 0;
const SRCH_MS = 450;
function holdBrand(box, on){
  if (!box) return;
  const w = box.querySelector('.brand .bwrap');
  if (!w || box.classList.contains('has') === on) { box.classList.toggle('has', on); return; }
  const kids = [...box.children].filter(e => !e.classList.contains('brand'));
  const y0 = w.getBoundingClientRect().top + scrollY, s0 = kids.map(e => e.getBoundingClientRect().top);
  kids.concat(box.querySelector('.brand') || [], w).forEach(e => (e.getAnimations ? e.getAnimations() : []).forEach(a => { if (a.id === 'srise') a.cancel(); }));
  const gen = ++brandGen;
  box.classList.add('snox');
  const go = () => {
  if (gen !== brandGen || !w.isConnected) return;
  box.classList.toggle('has', on);
  w.style.transform = 'none';
  const y = w.getBoundingClientRect().top + scrollY; w.style.transform = `translateY(${y0 - y}px)`;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mv = kids.findIndex((e, i) => Math.abs(s0[i] - e.getBoundingClientRect().top) >= .5);
  let cur = null;
  if (!still && mv >= 0) {
    box.classList.add('rise');
    cur = document.createElement('i'); cur.className = 'scurt'; cur.setAttribute('aria-hidden', 'true');
    cur.style.top = (kids[mv].getBoundingClientRect().top - box.getBoundingClientRect().top) + 'px'; cur.style.height = Math.abs(s0[mv] - kids[mv].getBoundingClientRect().top) + 'px'; box.insertBefore(cur, kids[mv]);
    if (cur.animate) cur.animate([{transform: `translateY(${s0[mv] - kids[mv].getBoundingClientRect().top}px)`}, {transform: 'none'}], {duration: SRCH_MS, easing: 'ease', id: 'srise'});
  }
  if (!still && kids[0] && kids[0].animate) kids.forEach((e, i) => {
    const d = s0[i] - e.getBoundingClientRect().top; if (Math.abs(d) < .5) return;
    e.animate([{transform: `translateY(${d}px)`}, {transform: 'none'}], {duration: SRCH_MS, easing: 'ease', id: 'srise'});
  });
  setTimeout(() => { if (gen !== brandGen || !w.isConnected) return; box.classList.remove('snox', 'rise'); if (cur) cur.remove(); w.style.transform = ''; }, SRCH_MS + 30);
  };
  requestAnimationFrame(() => requestAnimationFrame(go));
}
function clearSearch(home){
  sRes = null; if (home) sTop = false; sMoreWatch();
  holdBrand(main.querySelector('.srch'), sTop);
  const out = document.getElementById('sres');
  if (out) { out.classList.remove('show'); afterTrans(out, 'opacity', () => { if (!sRes) out.innerHTML = ''; }); }
}
const EYE_SVG = on => `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M1.8 10S5 4.5 10 4.5 18.2 10 18.2 10 15 15.5 10 15.5 1.8 10 1.8 10z"/><circle cx="10" cy="10" r="2.6"/>${on ? '' : '<path d="M3.5 3.5l13 13"/>'}</svg>`;
function eyeBtn(f, q){
  const b = document.createElement('button'); b.type = 'button'; b.className = 'seye'; b.setAttribute('aria-label', 'show password'); b.innerHTML = EYE_SVG(false);
  b.addEventListener('pointerdown', e => e.preventDefault());
  b.addEventListener('mousedown', e => e.preventDefault());
  b.addEventListener('click', e => { e.preventDefault(); const show = !q.classList.contains('shown'); q.classList.toggle('shown', show); b.innerHTML = EYE_SVG(show); b.setAttribute('aria-label', show ? 'hide password' : 'show password'); q.focus({preventScroll: true}); });
  return b;
}
const LOCK_SVG = '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3.5" y="9" width="13" height="9" rx="2.2"/><path d="M6.5 9V6.6a3.5 3.5 0 0 1 7 0V9"/></svg>';
function sboxMode(pw, now){
  const f = document.getElementById('sf'), q = document.getElementById('sq'); if (!f || !q) return;
  if ((f.dataset.pw === '1') === pw) return;
  f.dataset.pw = pw ? '1' : '0';
  const at = f.querySelector('span'); if (!now) f.classList.add('swap'); clearTimeout(f._sw);
  const go = () => {
    if (pw) at.style.width = at.getBoundingClientRect().width + 'px'; else at.style.width = '';
    at.innerHTML = pw ? LOCK_SVG : '@'; at.classList.toggle('lk', pw);
    q.placeholder = pw ? 'password' : 'username'; q.classList.toggle('pw', pw);
    q.setAttribute('aria-label', pw ? 'invite code' : 'search usernames');
    if (!pw) { q.value = ''; sq = ''; f.classList.remove('filled'); q.classList.remove('shown'); f.querySelectorAll('.sok,.seye').forEach(x => x.remove()); }
    else if (!f.querySelector('.seye')) f.appendChild(eyeBtn(f, q));
    f.classList.remove('swap');
  };
  if (now) go(); else f._sw = setTimeout(go, 450);
}
let invBusy = false;
addEventListener('pageshow', e => {
  if (!e.persisted) return;
  invBusy = false;
  const f = document.getElementById('sf'), q = document.getElementById('sq');
  if (f) { f.querySelectorAll('.sok').forEach(x => x.remove()); if (f.dataset.pw === '1' && q && !f.querySelector('.seye')) f.appendChild(eyeBtn(f, q)); }
});
async function tryInviteKey(){
  const f = document.getElementById('sf'), q = document.getElementById('sq'), code = q ? q.value.trim().toLowerCase() : '';
  if (!code || invBusy) return;
  invBusy = true;
  const j = await api('invite/' + encodeURIComponent(code)).catch(() => null);
  invBusy = false;
  if (j && j.valid) {
    const eye = f.querySelector('.seye'); if (eye) eye.remove();
    if (!f.querySelector('.sok')) f.insertAdjacentHTML('beforeend', '<i class="sok" aria-hidden="true">✓</i>');
    setTimeout(() => location.assign('/?invite=' + encodeURIComponent(code)), 900);
  } else { f.classList.remove('nope'); void f.offsetWidth; f.classList.add('nope'); }
}
async function doSearch(){
  { const f = document.getElementById('sf'); if (f && f.dataset.pw === '1') return tryInviteKey(); }
  const q = sq.trim().toLowerCase();
  if (!q || sBusy) return;
  sBusy = true;
  const mine = sRes = {q, loading: true}, t0 = performance.now(), y0 = (() => { const b = main.querySelector('.srch .sbox'); return b ? b.getBoundingClientRect().top : 0; })();
  if (view === 'search') {
    holdBrand(main.querySelector('.srch'), true);
    const inp = document.getElementById('sq'); if (inp) inp.blur();
    [60, 400].forEach(ms => setTimeout(() => { if (view === 'search' && scrollY > 0) scrollTo({top: 0, behavior: 'smooth'}); }, ms));
  }
  let j; const hit = sCache.get(q);
  if (hit && Date.now() - hit.t < S_KEEP) j = hit.j;
  else {
    const wait = 1000 - (Date.now() - sLast);
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    sLast = Date.now();
    j = await api('search?q=' + encodeURIComponent(q)).catch(() => ({ok: false, error: NO_REACH}));
    if (j.ok) sCache.set(q, {t: Date.now(), j});
  }
  sBusy = false;
  if (sRes !== mine) return;
  await new Promise(done => {
    const bx = main.querySelector('.srch .sbox'); if (!bx) return done();
    let last = y0, moved = false, still = 0;
    const f = () => {
      const y = bx.isConnected ? bx.getBoundingClientRect().top : last, d = Math.abs(y - last); last = y;
      if (Math.abs(y - y0) > 2) moved = true;
      still = d < .5 ? still + 1 : 0;
      if ((moved && still >= 2) || (!moved && performance.now() - t0 > 80) || performance.now() - t0 > 600) return done();
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
  if (sRes !== mine) return;
  sRes = j.ok ? {q, list: j.results || [], next: j.next || ''} : {err: j.error};
  if (view !== 'search') return;
  const out = document.getElementById('sres');
  if (out) {
    out.classList.remove('show', 'stag'); out.innerHTML = sResHTML();
    out.querySelectorAll('.ucard, .empty').forEach((e, i) => e.style.animationDelay = (i * .05) + 's');
    out.getBoundingClientRect(); out.classList.add('stag', 'show');
  }
  sMoreWatch();
}
let sMoreIO = null;
function sMoreWatch(){
  if (sMoreIO) { sMoreIO.disconnect(); sMoreIO = null; }
  const out = document.getElementById('sres'), cards = out ? out.querySelectorAll('.ucard') : [], last = cards[cards.length - 1];
  if (view !== 'search' || !last || !sRes || !sRes.next || sRes.more || !window.IntersectionObserver) return;
  sMoreIO = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) sMore(); }, {rootMargin: '0px 0px 300px 0px'});
  sMoreIO.observe(last);
}
async function sMore(){
  const mine = sRes; if (!mine || !mine.next || mine.more) return;
  mine.more = true; if (sMoreIO) { sMoreIO.disconnect(); sMoreIO = null; }
  const wait = 1000 - (Date.now() - sLast); if (wait > 0) await new Promise(r => setTimeout(r, wait));
  sLast = Date.now();
  const j = await api('search?q=' + encodeURIComponent(mine.q) + '&after=' + encodeURIComponent(mine.next)).catch(() => ({ok: false}));
  mine.more = false; if (sRes !== mine) return;
  if (!j.ok) { addEventListener('scroll', sMoreWatch, {once: true, passive: true}); return; }
  const got = j.results || [], n0 = mine.list.length; mine.list.push(...got); mine.next = j.next || '';
  sCache.set(mine.q, {t: Date.now(), j: {ok: true, results: mine.list, next: mine.next}});
  const out = view === 'search' ? document.getElementById('sres') : null;
  if (out && got.length) { const box = document.createElement('div'); box.innerHTML = sCards(mine.list.slice(n0)); [...box.children].forEach((e, i) => { e.style.animationDelay = (i * .05) + 's'; out.appendChild(e); }); }
  if (!got.length && mine.next) return sMore();
  sMoreWatch();
}
let uView = null;
const uCache = new Map(), uPend = new Map(), U_KEEP = 120000;
function fetchUser(name, fresh){
  const hit = uCache.get(name);
  if (!fresh && hit && Date.now() - hit.t < U_KEEP) return Promise.resolve(hit.j);
  if (uPend.has(name)) return uPend.get(name);
  const pr = api('u/' + encodeURIComponent(name)).catch(() => ({ok: false, error: NO_REACH}))
    .then(j => { uPend.delete(name); if (j.ok) uCache.set(name, {t: Date.now(), j}); return j; });
  uPend.set(name, pr); return pr;
}
document.addEventListener('pointerdown', e => { const c = e.target.closest && e.target.closest('.ucard[data-u]'); if (c) fetchUser(c.dataset.u); }, true);
const U_AGAIN = 600, U_SPREAD = 500;
async function userGet(name, still){
  let j = await fetchUser(name);
  if (j && j.status === 429 && still()) {
    await new Promise(r => setTimeout(r, U_AGAIN + Math.random() * U_SPREAD));
    if (still()) j = await fetchUser(name);
  }
  return j;
}
let uOpening = '';
let searchMem = null;
function searchAutoFocus(){
  if (view !== 'search' || sRes || !DESK()) return;
  const q = document.getElementById('sq'); if (q && document.activeElement !== q) q.focus({preventScroll: true});
}
function searchTab(to){
  if (view === 'search' || view === 'user') searchMem = {v: view, y: scrollY};
  if (to !== 'search') return false;
  if (view === 'user') { view = 'search'; render(); scrollTo(0, 0); return true; }
  if (view === 'search') { if (!sRes) { const q = document.getElementById('sq'); if (sTop) { sq = ''; if (q) q.value = ''; const f = document.getElementById('sf'); if (f) f.classList.remove('filled'); clearSearch(true); } if (q) q.focus(); } return true; }
  if (searchMem) { view = searchMem.v === 'user' && uView ? 'user' : 'search'; render(); scrollTo(0, searchMem.y); if (view === 'search') sqOpenOut(); return true; }
  return false;
}
let lastView = '';
const curPath = () => { try { return decodeURIComponent(location.pathname).replace(/\/$/, '') || '/'; } catch (e) { return location.pathname; } };
const UROUTE = HOST_USER || (curPath().match(/^\/@([a-z0-9]{1,20})$/i) || [])[1];
function syncPath(){
  const raw = location.pathname, here = curPath(), want = view === 'user' && uView ? '/@' + uView.name : view === 'admin' ? '/admin' : '/';
  if (!document.documentElement.classList.contains('platespage')) document.title = view === 'user' && uView ? '@' + uView.name + ' on ' + SITE_ID.name : view === 'admin' ? 'admin' : SITE_ID.name;
  if (HOST_USER) return;
  if (here === want) { if (raw !== want) history.replaceState(null, '', want + location.search); return; }
  if (here !== '/' && here !== '/admin' && !here.startsWith('/@')) return;
  if (want === '/' || want === '/admin') history.replaceState(null, '', want + location.search);
  else history.pushState(null, '', want);
}
addEventListener('popstate', () => {
  if (HOST_USER) return;
  const m = curPath().match(/^\/@([a-z0-9]{1,20})$/i);
  if (m) { const n = m[1].toLowerCase(); if (!(view === 'user' && uView && uView.name === n)) { view = 'search'; openUser(n); } }
  else if (view === 'user') { view = 'search'; render(); scrollTo(0, 0); }
});
let uFrom = '';
async function openUser(name){
  if (uOpening === name) return;
  uOpening = name;
  const hit = uCache.get(name), cached = hit && Date.now() - hit.t < U_KEEP;
  const j = await userGet(name, () => uOpening === name && (view === 'search' || (view === 'user' && uView && uView.pending === name)));
  if (uOpening !== name) return;
  uOpening = '';
  if (view !== 'search' && !(view === 'user' && uView && uView.pending === name)) return;
  uView = {name, color: '', p: j.ok ? j.profile : null, err: j.ok ? '' : (j.status === 404 ? 'no one goes by @' + name : j.error)};
  const first = j.ok && !uSeen.has(name); uSeen.add(name);
  const wave = first && !matchMedia('(prefers-reduced-motion: reduce)').matches; if (wave) waveOn = true;
  view = 'user'; render(); scrollTo(0, 0);
  if (wave) uWave();
  if (cached) {
    const was = JSON.stringify(j), nj = await fetchUser(name, true);
    if (view === 'user' && uView && uView.name === name && nj.ok && JSON.stringify(nj) !== was) { uView.p = nj.profile; render(); }
  }
}
let uSort = null, uFilt = '', uRow = '', dplOpen = '';
const DOWN = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5.5 8 10.5 13 5.5"/></svg>';
const dlrTools = (dl, n) => `<span class="gtools">${(dl.places || []).length < 2 ? '' : `<button class="gadd ufl ${uRow === 'filt' || uFilt ? 'on' : ''}" data-act="urow" data-k="filt" aria-label="filter by location">${DOWN}</button>`}${n >= 2 ? `<button class="sorttog ${uRow === 'sort' ? 'on' : ''}" data-act="urow" data-k="sort">sort</button>` : ''}</span>`;
let uCntFade = false, uCntLast = null;
const dlrCount = (dl, n, max) => { const pl = uFilt ? (dl.places || []).find(x => x[0] === uFilt) : null, parts = [String(n), ' vehicle', n === 1 ? '' : 's', pl ? ' at ' + pl[1] + ', ' + pl[0] : ''];
  const last = uCntLast; uCntLast = parts;
  return parts.map((t, i) => { const f = uCntFade && last && last[i] !== t ? 'cfade' : ''; return i === 0 ? `<span class="cn"><i aria-hidden="true">${Math.max(max || 0, n)}</i><b class="${f}">${t}</b></span>` : !t ? '' : i === 1 ? t : `<span class="${f}">${esc(t)}</span>`; }).join(''); };
const ODO_N = 6;
const odoHTML = mi => { const d = String(Math.max(0, Math.round(+mi || 0))), n = Math.max(ODO_N, d.length), pad = Array(n - d.length).fill('');
  return `<span class="odo" aria-label="${Number(mi).toLocaleString('en-US')} miles">${[...pad, ...d].map(x => `<i>${x}</i>`).join('')}</span>`; };
const BRAKE_COLORS = dict({pccb: '#ffdd52', s: '#e73432', ...Object.fromEntries(BRK_COLORS.filter(c => !['pccb', 'red'].includes(c[0])))}), BRAKE_WORDS = dict({s: 'red'});
const DLR_ORDER = 'featured';
const dlrRows = dl => `<div class="gsortrow ${uRow === 'sort' ? 'open' : ''}" data-r="sort">${[['year', 'year'], ['price', 'price'], ['custom', DLR_ORDER]].map(([k, t]) => { const on = (uSort ? uSort.by : 'custom') === k; return `<button class="${on ? 'on' : ''}" data-act="usort" data-k="${k}">${t}${on && k !== 'custom' ? `<i>${uSort.asc ? '↑' : '↓'}</i>` : ''}</button>`; }).join('')}</div>
  ${(dl.places || []).length < 2 ? '' : `<div class="gsortrow ${uRow === 'filt' ? 'open' : ''}" data-r="filt">${[...dl.places, ['', 'all']].map(([k, t]) => `<button class="${uFilt === k ? 'on' : ''}" data-act="ufilt" data-k="${esc(k)}">${esc(t)}</button>`).join('')}</div>`}`;
function inkRows(font, ch){
  const K = 16, cv = document.createElement('canvas'); cv.width = 40 * K; cv.height = 50 * K; const x = cv.getContext('2d');
  x.font = font.replace(/(\d+(?:\.\d+)?)px/, (m, n) => (n * K) + 'px'); x.textBaseline = 'alphabetic'; x.fillStyle = '#000'; x.fillText(ch, 4 * K, 35 * K);
  const d = x.getImageData(0, 0, cv.width, cv.height).data; let top = -1, bot = -1;
  for (let r = 0; r < cv.height; r++) { let ink = false; for (let c = 0; c < cv.width; c++) if (d[(r * cv.width + c) * 4 + 3] > 127) { ink = true; break; } if (ink) { if (top < 0) top = r; bot = r + 1; } }
  return top < 0 ? null : [(top - 35 * K) / K, (bot - 35 * K) / K];
}
function sboxFit(){
  try {
    const sb = document.getElementById('sf'), inp = sb && sb.querySelector('input'), at = sb && sb.querySelector(':scope > span'); if (!inp) return;
    const R = document.documentElement.style; R.setProperty('--sqy', '0px'); R.setProperty('--say', '0px');
    const br = sb.getBoundingClientRect(), mid = br.top + br.height / 2, fontOf = el => { const c = getComputedStyle(el); return `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`; };
    const ci = getComputedStyle(inp), cp = document.createElement('span'), mk = document.createElement('span');
    cp.style.cssText = `position:absolute;left:-9999px;top:0;display:inline-block;font:${ci.fontWeight} ${ci.fontSize} ${ci.fontFamily};line-height:${ci.lineHeight};letter-spacing:${ci.letterSpacing};white-space:pre`;
    mk.style.cssText = 'display:inline-block;width:0;height:0'; cp.textContent = 'x'; cp.appendChild(mk); document.body.appendChild(cp);
    const cr = cp.getBoundingClientRect(), b = mk.getBoundingClientRect().bottom - cr.top, ir = inp.getBoundingClientRect(); cp.remove();
    const pt = parseFloat(ci.paddingTop) || 0, pb = parseFloat(ci.paddingBottom) || 0, ch = ir.height - pt - pb - (parseFloat(ci.borderTopWidth) || 0) - (parseFloat(ci.borderBottomWidth) || 0);
    const base = ir.top + (parseFloat(ci.borderTopWidth) || 0) + pt + (ch - cr.height) / 2 + b, xi = inkRows(fontOf(inp), 'h');
    if (xi) R.setProperty('--sqy', (mid - (base + (xi[0] + xi[1]) / 2)).toFixed(2) + 'px');
    if (at && !at.classList.contains('lk') && at.textContent.trim() === '@') {
      const m2 = document.createElement('span'); m2.style.cssText = 'display:inline-block;width:0;height:0'; at.appendChild(m2);
      const ab = m2.getBoundingClientRect().bottom; m2.remove(); const ai = inkRows(fontOf(at), '@');
      const xx = inkRows(fontOf(inp), 'x'), down = xi && xx ? (xx[0] + xx[1]) / 2 - (xi[0] + xi[1]) / 2 : 0;
      if (ai) R.setProperty('--say', (mid - (ab + (ai[0] + ai[1]) / 2) + down).toFixed(2) + 'px');
    }
    const fig = document.createElement('span'); fig.style.cssText = `position:absolute;left:-9999px;top:0;font:${ci.fontWeight} ${ci.fontSize} ${ci.fontFamily};font-variant-numeric:tabular-nums;white-space:pre`;
    fig.textContent = '0'; document.body.appendChild(fig); const fw = fig.getBoundingClientRect().width; fig.textContent = '*'; const aw = fig.getBoundingClientRect().width; fig.remove();
    const x0 = ir.left - br.left - (parseFloat(getComputedStyle(sb).borderLeftWidth) || 0) + (parseFloat(ci.borderLeftWidth) || 0) + (parseFloat(ci.paddingLeft) || 0);
    R.setProperty('--ssw', fw.toFixed(2) + 'px'); R.setProperty('--ssx', (x0 + fw / 2).toFixed(2) + 'px'); R.setProperty('--sls', Math.max(0, fw - aw).toFixed(2) + 'px');
  } catch (e) {}
}
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => sboxFit());
if (/Win/.test(navigator.platform || '')) document.documentElement.classList.add('win');
const PTS_INK = new Map();
const ptsFontIn = () => !document.fonts || [...document.fonts].every(f => !/Inter/.test(f.family) || f.status === 'loaded');
function ptsInk(fs){
  const live = ptsFontIn();
  if (live && PTS_INK.has(fs)) return PTS_INK.get(fs);
  const K = 16, cv = document.createElement('canvas'); cv.width = 20 * K; cv.height = 30 * K; const x = cv.getContext('2d');
  x.font = `650 ${fs * K}px Inter`; x.textBaseline = 'alphabetic'; x.fillStyle = '#000'; x.fillText('s', 2 * K, 20 * K);
  const d = x.getImageData(0, 0, cv.width, cv.height).data; let top = -1, bot = -1;
  for (let r = 0; r < cv.height; r++) { let ink = false; for (let c = 0; c < cv.width; c++) if (d[(r * cv.width + c) * 4 + 3] > 127) { ink = true; break; } if (ink) { if (top < 0) top = r; bot = r + 1; } }
  const ink = top < 0 ? null : {top, bot, K}; if (live) PTS_INK.set(fs, ink); return ink;
}
function ptsShift(b) {
  const pill = b.parentNode, fs = parseFloat(getComputedStyle(pill).fontSize);
  const probe = document.createElement('span'); probe.style.cssText = 'display:inline-block;width:0;height:0'; b.appendChild(probe);
  const base = probe.getBoundingClientRect().bottom - pill.getBoundingClientRect().top, ph = pill.getBoundingClientRect().height; probe.remove();
  const ink = ptsInk(fs); if (!ink) return null;
  const K = ink.K, inkTop = base - (20 * K - ink.top) / K, inkBot = base - (20 * K - ink.bot) / K;
  return { px: ph / 2 - (inkTop + inkBot) / 2, fs };
}
function ptsFit(){
  const VARS = ['--ptsy', '--ptsye', '--ptsyp', '--ptsyx', '--ptsyo', '--ptsyc'], root = document.documentElement.style, keep = VARS.map(k => root.getPropertyValue(k)), hidden = [];
  const showing = sel => [...document.querySelectorAll(sel)].find(x => x.getClientRects().length);
  const sp0 = showing('.vn .ptsp:not(.cxxl) b'), key = [devicePixelRatio, innerWidth, sp0 ? getComputedStyle(sp0.parentNode).fontSize : '', ptsSnapOn() ? 'w' : ''].join('|');
  if (ptsFit.key === key && ptsFontIn()) { ptsSnap(); return; }
  ptsFit.key = null;
  const hide = (cls, word, fs) => { const h = document.createElement('div'); h.setAttribute('aria-hidden', 'true'); h.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;pointer-events:none;font-size:' + (fs || 12) + 'px'; h.innerHTML = `<span class="ptsp ${cls}"><b>${word || (cls ? 'cxx' : 'pts')}</b></span>`; document.body.appendChild(h); hidden.push(h); return h.querySelector('b'); };
  try {
    root.setProperty('--ptsy', '0px'); root.setProperty('--ptsye', '0em'); root.setProperty('--ptsyp', '0em'); root.setProperty('--ptsyx', '0px'); root.setProperty('--ptsyo', '0px'); root.setProperty('--ptsyc', '0px');
    const a = ptsShift(showing('.vn .ptsp:not(.cxxl) b') || hide('')), c = ptsShift(hide('cxxp'));
    const set = (v, m, em) => { if (m) root.setProperty(v, em ? (ptsQ(m.px) / m.fs).toFixed(4) + 'em' : ptsQ(m.px).toFixed(3) + 'px');
    else { const k = keep[VARS.indexOf(v)]; k ? root.setProperty(v, k) : root.removeProperty(v); } };
    const m = [ptsShift(hide('cxxp isp', 'pts')), ptsShift(hide('cxxl', 'cxx')), ptsShift(hide('cxxp isp', 'pts', 14)), ptsShift(hide('cxxp', 'cxx', 14))];
    set('--ptsyp', m[0], true); set('--ptsyx', m[1]); set('--ptsyo', m[2]); set('--ptsyc', m[3]);
    if (a) root.setProperty('--ptsy', ptsQ(a.px).toFixed(3) + 'px'); else keep[0] ? root.setProperty('--ptsy', keep[0]) : root.removeProperty('--ptsy');
    const e = c || a;
    if (e) root.setProperty('--ptsye', (ptsQ(e.px) / e.fs).toFixed(4) + 'em'); else keep[1] ? root.setProperty('--ptsye', keep[1]) : root.removeProperty('--ptsye');
    if (ptsFontIn()) ptsFit.key = key;
  } catch (err) { keep.forEach((v, i) => v ? root.setProperty(VARS[i], v) : root.removeProperty(VARS[i])); } finally { hidden.forEach(h => h.remove()); }
  ptsSnap();
}
const ptsWin = () => document.documentElement.classList.contains('win');
const ptsMac = /Mac/.test(navigator.platform || '') && !(navigator.maxTouchPoints > 1);
const ptsSnapOn = () => ptsWin() || ptsMac;
const ptsQ = v => { const d = devicePixelRatio || 1; return ptsSnapOn() ? Math.round(v * d) / d : v; };
const PTS_ASC = .0908;
function ptsAsc(root){ (root || document).querySelectorAll('.ptsp > b').forEach(b => { const t = b.textContent, p = b.parentNode, on = ptsSnapOn() && /[bdfhklt]/.test(t) && !/[gjpqy]/.test(t);
  p.classList.toggle('asc', on); if (on) { const fs = parseFloat(getComputedStyle(p).fontSize); p.style.setProperty('--ptsa', ptsQ(PTS_ASC * fs).toFixed(3) + 'px'); } }); }
function ptsSnap(root){ ptsAsc(root); if (!ptsSnapOn()) return; const d = devicePixelRatio || 1;
  (root || document).querySelectorAll('.ptsp').forEach(p => { p.style.transform = ''; const t = p.getBoundingClientRect().top; p.style.transform = `translateY(${(Math.round(t * d) / d - t).toFixed(3)}px)`; }); }
if (document.fonts && document.fonts.load) document.fonts.load('650 12px Inter').then(() => ptsFit()).catch(() => {});
function uRowSet(k){
  uRow = uRow === k ? '' : k;
  main.querySelectorAll('.gsortrow[data-r]').forEach(row => {
    const t = row.style.transition; row.style.transition = 'none'; row.style.maxHeight = 'none';
    const h = row.getBoundingClientRect().height; row.style.maxHeight = ''; row.getBoundingClientRect(); row.style.transition = t;
    document.documentElement.style.setProperty('--sorth', h + 'px'); row.classList.toggle('open', row.dataset.r === uRow);
  });
  const sb = main.querySelector('.sorttog[data-act="urow"]'), fb = main.querySelector('.gadd.ufl');
  if (sb) sb.classList.toggle('on', uRow === 'sort'); if (fb) fb.classList.toggle('on', uRow === 'filt' || !!uFilt);
}
function userHTML(){
  if (!uView || uView.pending) return '';
  const p = uView.p, back = uFrom === 'admin' && isAdmin() ? `<button class="backrow back" data-view="admin"><span></span>admin</button>`
    : `<button class="backrow back" data-view="search"><span></span>search</button>`;
  const c = p ? p.color : uView.color;
  const hx = c ? `<span class="uhex ${uView.hex ? 'show' : ''}" style="color:${esc(c)}">${esc(c)}</span>` : '';
  const head = `${back}<header class="top who ${uView.hex ? 'hexon' : ''}">${c ? `<button class="udot" data-act="uhex" aria-label="show their color">${dot(c, 'big', p && p.username)}</button>` : '<i class="pdot big ghost"></i>'}<h1 class="ttl">@${esc(p ? p.username : uView.name)}${vb(p)}${hx}</h1>${p && p.dealer && p.dealer.site ? `<a class="apill dpill" href="${esc(p.dealer.site)}"${dpillStyle(p.dealer.color)} target="_blank" rel="noopener">${esc(p.dealer.label)}</a>` : ''}</header>`;
  if (!p) return head + `<p class="empty">${esc(uView.err || '')}</p>`;
  const fade = 'og';
  if (p.private) return head + `<div class="${fade}"><p class="empty">this garage is private.</p></div>`;
  dlrPlaces = (p.dealer && p.dealer.places) || [];
  const dl = p.dealer, keep = v => !dl || !uFilt || v.state === uFilt, srt = l => dl && uSort ? sortList(l, uSort) : l;
  const dlMax = dl ? (p.vehicles || []).filter(x => !normVeh(x).sold).length : 0;
  const all = sortVeh((p.vehicles || []).map(x => normVeh(x))).filter(keep), vs = srt(all.filter(v => !v.sold)), sold = srt(all.filter(v => v.sold));
  const skipHTML = dl && Array.isArray(p.skipped) && p.skipped.length ? `<h2 class="sechead">not shown (only you see this)</h2>${p.skipped.map(x => { const v = normVeh(x); openVeh['u:' + v.id] = true; return vehCard(v, {k: 'u:', hide: p.hide_prices, noItems: p.hide_items, site: SITE_PROFILES.includes(p.username), noBuy: NO_BUY.includes(p.username), places: dl && p.edit_places && isAdmin() && (dl.places || []).length > 1 ? dl.places : null, fix: x.why || []}); }).join('')}` : '';
  const moveHTML = typeof dealerAdminHTML === 'function' ? dealerAdminHTML(p, dl) : '';
  const soldHTML = sold.length ? `<h2 class="sechead soldh">sold</h2><div class="vlist soldlist">${sold.map(v => vehCard(v, {k: 'u:', hide: p.hide_prices, noItems: p.hide_items, site: SITE_PROFILES.includes(p.username), noBuy: NO_BUY.includes(p.username), places: dl && p.edit_places && isAdmin() && (dl.places || []).length > 1 ? dl.places : null})).join('')}</div>` : '';
  if (!vs.length) return head + `<div class="${fade}"><div class="gbar"><p class="gsum">${dl ? dlrCount(dl, 0, dlMax) : vehCount(p.username, 0)}</p>${dl ? dlrTools(dl, dlMax) : ''}</div>${dl ? dlrRows(dl) : ''}${soldHTML}${skipHTML}${moveHTML}</div>`;
  return head + `<div class="${fade}"><div class="gbar"><p class="gsum">${dl ? dlrCount(dl, vs.length, dlMax) : vehCount(p.username, vs.length)}${p.hide_prices || dl ? '' : allIn(vs)}</p>${dl ? dlrTools(dl, dlMax) : ''}</div>${dl ? dlrRows(dl) : ''}` + vs.map(v => vehCard(v, {k: 'u:', hide: p.hide_prices, noItems: p.hide_items, site: SITE_PROFILES.includes(p.username), noBuy: NO_BUY.includes(p.username), places: dl && p.edit_places && isAdmin() && (dl.places || []).length > 1 ? dl.places : null})).join('') + soldHTML + skipHTML + moveHTML + '</div>';
}
const uSeen = new Set(), UW_GAP = 50, UW_IN = 500, PW_MAX = 4000;
let waveOn = false, waveN = 0, waveAt = null, waveAnims = [];
const waveCards = root => [...root.querySelectorAll('.vlist > *, .og > .card.veh, .og > .empty, .og > .sechead, .sechead.soldh, .addwrap')];
function cardWave(items, el, byRow){
  waveAnims.forEach(a => a.cancel()); waveAnims = []; if (!el) waveAt = null;
  const n = ++waveN, nav = document.querySelector('nav'), bottom = innerHeight - (nav ? nav.getBoundingClientRect().height : 0);
  const tops = items.map(e => e.getBoundingClientRect().top);
  let k = 0, rowTop = null; const anims = items.map((e, i) => { const top = tops[i], on = top < bottom, same = byRow && on && rowTop !== null && Math.abs(top - rowTop) < 2, d = UW_GAP * (on ? (same ? k - 1 : k) : Math.max(0, k - 1)); if (on && !same) { k++; rowTop = top; }
    const a = e.animate([{opacity: 0}, {opacity: 1}], {duration: UW_IN, delay: d, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'backwards'}); a.pause(); return a; });
  waveAnims = anims;
  const go = () => { if (n !== waveN) return; anims.forEach(a => { a.play(); if (el) a.currentTime = el; }); if (!el) waveAt = performance.now(); setTimeout(() => { if (n === waveN) { waveOn = false; waveAt = null; } }, Math.max(0, UW_GAP * k + UW_IN - (el || 0))); };
  if (!items.length) { waveOn = false; return; }
  if (el) go(); else platesReady(main, PW_MAX).then(() => requestAnimationFrame(go));
}
function uWave(){ cardWave(waveCards(main)); }

function dlrFix(x){
  const v = normVeh(x), d0 = x.dealer || {}, lc = s => String(s || '').toLowerCase(), two = Array.isArray(d0.wheel) && Array.isArray(d0.wheel[0]);
  vehSheet(v, {dlr: {need: x.why || [], save: f => { const d = f.dealer || {}, out = {};
    if (d.wheel && !d.wheel[1]) d.wheel[1] = (EXT_COLORS.find(c => c[1] === lc(d.wheel[0])) || [])[0] || '';
    if (f.name !== x.name) out.name = f.name;
    if (lc(f.paint) !== lc(x.paint) || lc(f.paint_name) !== lc(x.paint_name)) { out.paint = f.paint; out.paint_name = f.paint_name || ''; }
    if (lc(f.interior) !== lc(x.interior) || lc(f.interior_name) !== lc(x.interior_name)) { out.interior = f.interior; out.interior_name = f.interior_name || ''; }
    if (lc(f.accent) !== lc(x.accent) || lc(f.accent_name) !== lc(x.accent_name)) { out.accent = f.accent; out.accent_name = f.accent_name || ''; }
    if ((f.price || null) !== (x.price || null)) out.price = f.price;
    if ((d.miles == null ? null : d.miles) !== (d0.miles == null ? null : d0.miles)) out.miles = d.miles;
    if (lc(d.transmission) !== lc(d0.transmission)) out.transmission = d.transmission;
    if (lc(d.brakes) !== lc(d0.brakes)) out.brakes = d.brakes;
    if (!(two && !d.wheel) && JSON.stringify(d.wheel || null) !== JSON.stringify(d0.wheel || null)) out.wheel = d.wheel;
    if (!Object.keys(out).length) return;
    if (typeof dealerAdminSave === 'function') dealerAdminSave(x, out); }}});
}

const dpillStyle = c => { const h = hex6(c); if (!h) return ''; const L = lumOf(h), w = 1.05 / (L + .05); return ` style="background:${h};color:${w >= 3 ? '#fff' : '#123'};--em:${(.1 + .2 * (1 - L)).toFixed(3)}"`; };
const MAIL_OK = /^[^\s@?&#%<>"`\\]+@[^\s@?&#%<>"`\\]+\.[^\s@?&#%<>"`\\]+$/;
let A = null, aBusy = false;
let AN = null;
const bkLate = () => { const b = A && A.backup; return !!b && !!(b.late || b.cloud && b.cloud.late); };
const aNew = k => k === 'backup' ? bkLate() : !!AN && (k === 'people' ? (A.users || []).some(u => AN.hot.has(u.username)) : (A[k] || []).some(x => x.created > AN.seen));
const aHead = (k, t) => aNew(k) ? `<h2 class="hnew">${t}<i class="mudot" aria-label="${k === 'backup' ? 'needs attention' : 'new'}"></i></h2>` : `<h2>${t}</h2>`;
let aAgain = false, aVer = 0;
async function invNew(body){
  const j = await api('admin/invite', body).catch(() => ({ok: false, error: NO_REACH}));
  if (!j.ok) { toast(j.error || 'didn’t work'); return; }
  if (A && view === 'admin') { A.invites.unshift({code: j.code, created: Date.now(), reserved_name: body.reserved_name || null, color: null, used: 0, used_by: null, made_by: null, max_uses: body.max_uses || null, uses: 0}); render(); }
  loadAdmin();
}
async function loadAdmin(){
  if (aBusy) { aAgain = true; return; } aBusy = true;
  const j = await api('admin').catch(() => ({ok: false, error: NO_REACH}));
  aBusy = false;
  if (aAgain) { aAgain = false; return loadAdmin(); }
  if (j.ok) { A = j; aVer++; srcAsk(); if (typeof j.seen === 'number') { if (!AN) AN = {seen: j.seen, hot: new Set()}; (j.hot || []).forEach(u => AN.hot.add(u)); } const w = bkLate() ? 1 : 0; if (ME && (ME.waitlist_new || 0) !== w) setMe(Object.assign({}, ME, {waitlist_new: w})); if (view === 'admin' && !typingInMain()) render(); } else toast(j.error || 'couldn’t load');
}
setInterval(async () => {
  if (view !== 'admin' || document.hidden || !A) return;
  const v0 = aVer, j = await api('admin').catch(() => null);
  if (!j || !j.ok || view !== 'admin' || v0 !== aVer || aBusy) return;
  const grew = j.users.length !== A.users.length || j.invites.length !== A.invites.length;
  A = j; if (AN) (j.hot || []).forEach(u => AN.hot.add(u));
  const el = document.getElementById('pcount'); if (el) el.textContent = j.users.length;
  if (grew && !typingInMain()) render();
}, 15000);
let aColQ = '';
const aColAll = () => { const dc = dealerColors(), built = new Set(PTS.map(x => 'e|' + x[0]).concat(INT_PTS.map(x => 'i|' + x[0]))), seen = new Set(), out = [];
  const add = (l, x, mk) => { const k = l + '|' + x[0] + '|' + (mk || ''); if (seen.has(k)) return; seen.add(k); out.push({l, n: x[0], h: hex6(x[1]), mk: mk || '', b: !mk && built.has(l + '|' + x[0])}); };
  const mainE = new Set(PTS.map(x => x[0]).concat(siteColors().e.map(x => x[0]), dc.e.filter(x => !x[2]).map(x => x[0]), EXT_COLORS.map(x => x[0]))), mainI = new Set(INT_PTS.map(x => x[0]).concat(siteColors().i.map(x => x[0]), dc.i.filter(x => !x[2]).map(x => x[0])));
  ptsAll('').forEach(x => { if (mainE.has(x[0]) || !dc.e.some(y => y[2] && y[0] === x[0])) add('e', x); }); intAll('').forEach(x => { if (mainI.has(x[0]) || !dc.i.some(y => y[2] && y[0] === x[0])) add('i', x); }); dc.e.filter(x => x[2]).forEach(x => add('e', x, x[2])); dc.i.filter(x => x[2]).forEach(x => add('i', x, x[2]));
  (Array.isArray(dc.w) ? dc.w : []).forEach(x => add('w', x, x[2]));
  return out; };
const aColFind = q => { q = String(q || '').trim().toLowerCase(); if (q.length < 1) return []; const all = aColAll(), a = all.filter(c => c.n.startsWith(q)), b = all.filter(c => !c.n.startsWith(q) && (c.n.includes(q) || c.mk.startsWith(q))); return a.concat(b).slice(0, 40); };
const aColNew = q => { q = String(q || '').trim().toLowerCase().slice(0, 56); return q.length >= 2 && q[0] !== '#' && !aColAll().some(c => c.l === 'e' && !c.mk && c.n === q) ? q : ''; };
const aColAddHTML = q => { const n = aColNew(q); return n ? `<span class="acadd"><label class="icol"><i class="pdot icol0"></i><input class="achex mono" placeholder="hex" maxlength="7" autocomplete="off" autocapitalize="none" spellcheck="false" aria-label="hex for ${esc(n)}"></label><button class="chip" data-act="cadd" data-n="${esc(n)}">add ${esc(n)}</button></span>` : ''; };
const aColHex = v => { v = String(v || '').trim().toLowerCase().replace(/^#/, ''); return /^([0-9a-f]{3}|[0-9a-f]{6})$/.test(v) ? '#' + (v.length === 3 ? [...v].map(x => x + x).join('') : v) : ''; };
const aColHTML = q => aColAddOn(q, aColFind(q).map(c => `<button class="chip" data-act="cdel" data-l="${c.l}" data-n="${esc(c.n)}" data-mk="${esc(c.mk)}" data-b="${c.b ? 1 : ''}" aria-label="${esc(c.n)}${c.mk ? ', ' + esc(c.mk) : ''}. remove"><i class="cdot" style="background:${esc(c.h)}"></i>${esc(c.n)}${c.mk ? ` <small class="cmk">${esc(c.mk)}</small>` : ''}${c.l === 'i' ? ' <small class="cmk">interior</small>' : c.l === 'w' ? ' <small class="cmk">wheels</small>' : ''}<small>×</small></button>`).join(''));
function aColAddOn(q, found){ return found || aColAddHTML(q); }
const aSug = {open: false, rows: null, busy: false, edit: ''};
const SUG_KIND = {e: 'paint', i: 'interior', w: 'wheels'};
function sugOf(r){
  const [l, mk, n, h] = r, list = l === 'i' ? intAll(mk) : l === 'w' ? wheelPts(mk) : ptsAll(mk), basics = l === 'i' ? [...INT_COLORS, ...EXT_COLORS] : EXT_COLORS;
  const at = t => hex6((list.find(p => p[0] === t) || basics.find(p => p[0] === t) || [])[1]);
  if (basics.some(c => c[0] === n)) return null;
  const cur = at(n); if (cur === h) return null;
  if (hex6(l === 'i' ? colorWord(n, INT_COLORS, EXT_COLORS) : colorWord(n, EXT_COLORS)) === h) return null;
  for (const t of [progStrip(n, mk || 'porsche'), l === 'w' ? n.replace(WHEEL_SIZE, '') : n]) if (t !== n && at(t) === h) return null;
  return {l, mk, n, h, cur, k: r.join('|')};
}
const sugList = () => (aSug.rows || []).map(sugOf).filter(Boolean).sort((a, b) => a.mk < b.mk ? -1 : a.mk > b.mk ? 1 : a.l < b.l ? -1 : a.l > b.l ? 1 : a.n < b.n ? -1 : a.n > b.n ? 1 : 0);
const sugDot = h => `<i class="cdot" style="background:${esc(h)}"></i>`;
function sugRow(c){
  const ed = aSug.edit === c.k, was = c.cur ? `${sugDot(c.cur)}${esc(c.cur)}<i class="sgar" aria-label="to">→</i>` : '';
  return `<li class="ai sg" data-k="${esc(c.k)}"><span class="t">${ed ? `<span class="atw sm"><input class="sgn" value="${esc(c.n)}" maxlength="56" autocapitalize="none" autocomplete="off" spellcheck="false" aria-label="name"></span>` : `<b>${esc(c.n)}</b>`}<small>${esc(c.mk || 'main list')} · ${SUG_KIND[c.l]}${c.cur ? '' : ' · new'}</small>
    <span class="sgc mono">${was}${ed ? `<label class="icol"><i class="pdot" style="background:${esc(c.h)}"></i><input class="achex mono" value="${esc(c.h)}" placeholder="hex" maxlength="7" autocomplete="off" autocapitalize="none" spellcheck="false" aria-label="hex"></label>` : sugDot(c.h) + esc(c.h)}</span></span>
    <span class="sgb"><button class="chip" data-act="sgok">approve</button>${ed ? `<button class="chip" data-act="sgcancel">cancel</button>` : `<button class="chip" data-act="sgedit">edit</button><button class="chip" data-act="sgno">dismiss</button>`}</span></li>`;
}
function sugHTML(){
  const t = (aSug.open ? 'hide' : 'show') + ' suggested colors', head = `<button class="rowbtn nshow" data-act="sgshow" aria-expanded="${aSug.open}"><span class="chov" data-t="${t}">${t}</span></button>`;
  if (!aSug.open) return head;
  const all = aSug.rows ? sugList() : null;
  return head + `<div class="sgs"><div class="arow"><button class="chip" data-act="sgcheck"${aSug.busy ? ' disabled' : ''}>${aSug.busy ? 'checking' : 'check for new colors'}</button></div>
    <p class="hint">named colors on dealers’ cars that the lists don’t have, or have with another hex. approving one puts it on the list for its make and kind. cars keep their own color either way.</p>
    ${all ? all.length ? `<ul class="list alist">${all.map(sugRow).join('')}</ul>` : `<p class="hint">nothing new.</p>` : ''}</div>`;
}
function sugDraw(){ const w = main.querySelector('.sgw'); if (w) w.innerHTML = sugHTML(); }
async function sugCheck(){
  if (aSug.busy) return; aSug.busy = true; sugDraw();
  const j = await api('admin/colors/new').catch(() => ({ok: false, error: NO_REACH})); aSug.busy = false;
  if (j.ok && Array.isArray(j.rows)) { aSug.rows = j.rows.filter(r => Array.isArray(r) && r.length === 4 && r.every(x => typeof x === 'string')); aSug.edit = ''; } else toast(j.error || 'didn’t work');
  sugDraw();
}
async function sugDo(li, yes){
  const c = sugList().find(x => x.k === li.dataset.k); if (!c || li.classList.contains('busy')) return;
  const send = {l: c.l, mk: c.mk, n: c.n, h: c.h};
  if (yes && aSug.edit === c.k) { const ni = li.querySelector('.sgn'), box = li.querySelector('.icol'), n = ni.value.trim().toLowerCase(), h = aColHex(box.querySelector('.achex').value);
    if (!n || n[0] === '#' || /[\/|]/.test(n)) { ni.parentElement.classList.add('bad'); ni.focus(); return; } if (!h) { box.classList.add('bad'); box.querySelector('.achex').focus(); return; }
    if (n !== c.n || h !== c.h) { send.n = n; send.h = h; send.of = [c.n, c.h]; } }
  li.classList.add('busy');
  const j = await api(yes ? 'admin/colors/add' : 'admin/colors/no', send).catch(() => ({ok: false, error: NO_REACH}));
  if (!j.ok) { li.classList.remove('busy'); toast(j.error || 'didn’t work'); return; }
  if (yes && j.dcolors) setSite({...SITE, dcolors: j.dcolors});
  aSug.rows = (aSug.rows || []).filter(r => r.join('|') !== c.k); aSug.edit = ''; sugDraw();
  const q = main.querySelector('#acq'); if (q) q.placeholder = 'search ' + aColAll().length.toLocaleString('en-US') + ' colors';
}
let aNames = false;
const pplOpen = new Set();
function pplTog(li){
  const c = li.querySelector('.achips'), u = li.dataset.u, on = !li.classList.contains('open'); if (!c) return;
  if (on) pplOpen.add(u); else pplOpen.delete(u);
  li.setAttribute('aria-expanded', on); anchorOff(VEH_MS + 200);
  const h0 = li.getBoundingClientRect().height;
  const end = () => { li.classList.remove('hold'); c.classList.remove('pin', 'pout'); li.removeAttribute('style'); };
  end(); li.classList.toggle('open', on);
  if (SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const h1 = li.getBoundingClientRect().height;
  if (on) c.classList.add('pin'); else { li.classList.add('hold'); c.classList.add('pout'); }
  li.style.overflow = 'hidden'; li.style.height = `calc(${h0}px + round(var(--so) * ${h1 - h0}px, var(--dp)))`; li.getBoundingClientRect();
  li.style.transition = `--so ${VEH_MS}ms ${VEH_EASE}`; li.style.setProperty('--so', 1);
  afterTrans(li, '--so', end);
}
const BKDOT = '<i class="rdot" aria-label="needs attention"></i>';
const bkWhen = t => { const d = new Date(t); return (d.getMonth() + 1) + '/' + d.getDate() + ', ' + d.toLocaleTimeString('en-US', {hour: 'numeric', minute: '2-digit'}).toLowerCase(); };
let AHP = null, AHP_SIG = '';
const AHP_PHONE = matchMedia('(max-width: 600px)');
const ahpMake = c => ({...hcMake(c, 'ahp'), id: 'ahp', parts: [], plate: 'HOME PAGE', state: '', plateStyle: '', euro: 'D'});
function ahpCard(){
  const cars = homeCars(), sig = homeSig();
  if (!AHP || AHP_SIG !== sig) { AHP_SIG = sig; AHP = cars.length ? ahpMake(gpick(cars)) : null; }
  if (!AHP) return `<section class="card prof a-hp"><div class="row"><button class="rowbtn" data-view="homepg">home page</button></div></section>`;
  const eu = plateHTML(AHP), ca = plateHTML({...AHP, euro: '', plate: 'HOME', state: 'california', plateStyle: ''});
  return `<div class="hpw a-hp" data-view="homepg" role="button" tabindex="0" aria-label="home page">${vehCard(AHP, {k: 'ahp', still: true}).replace(eu, () => eu + ca)}</div>`;
}
AHP_PHONE.addEventListener('change', () => { const w = view === 'admin' && main.querySelector('.a-hp'); if (w) { fitPlates(w); ahpFit(); } });
function ahpFit(){
  const cars = homeCars(), tried = new Set(); let w;
  while ((w = main.querySelector('.a-hp')) && w.querySelector('.vs.clip') && AHP) {
    tried.add(AHP.hn); const left = cars.filter(c => !tried.has(c.n)); if (!left.length) return;
    AHP = ahpMake(gpick(left)); w.outerHTML = ahpCard(); fitPlates(main.querySelector('.a-hp'));
  }
}
let SRC_V = '';
function srcNewer(v){ const a = String(v).split('.').map(Number), b = APP_VER.split('.').map(Number); return a.length === 2 && a.every(Number.isFinite) && (a[0] - b[0] || a[1] - b[1]) > 0; }
function srcRows(){
  if (!SITE_ID.source || !SRC_V || !srcNewer(SRC_V)) return '';
  return `<div class="row"><a class="rowbtn srcrow" href="${esc(SITE_ID.source)}" target="_blank" rel="noopener noreferrer"><span>update on ${/^https:\/\/github\.com\//i.test(SITE_ID.source) ? 'github' : 'its site'}</span><span class="srcp">v${APP_VER} → v${esc(SRC_V)}</span></a></div>`;
}
function srcAsk(){ if (!SITE_ID.source) return; api('admin/latest').then(j => { const v = j && j.ok !== false && typeof j.v === 'string' ? j.v : ''; if (v === SRC_V) return; SRC_V = v; if (view === 'admin' && A && !typingInMain()) render(); }).catch(() => {}); }
function adminHTML(){
  if (!A) { AHP = null; loadAdmin(); return `<header class="top"><button class="icon" data-view="profile" aria-label="back"><i class="chv" aria-hidden="true"></i></button><h1 class="ttl">admin</h1></header><p class="empty">loading…</p>`; }
  return `<header class="top"><button class="icon" data-view="profile" aria-label="back"><i class="chv" aria-hidden="true"></i></button><h1 class="ttl">admin</h1></header><div class="acols apc"><div class="amid">${typeof adminExtraCards === 'function' ? adminExtraCards() : ''}
  <section class="card a-inv"><h2>invites</h2>
    <div class="arow"><div class="atw sm"><span>@</span><input id="irn" placeholder="hold a name (optional)" autocapitalize="none" autocomplete="off" spellcheck="false" maxlength="20"></div><button class="chip go" data-act="inv">new invite</button></div>
    <div class="arow"><div class="atw sm"><span>up to</span><span class="icol"><input class="icolx" id="imax" inputmode="numeric" value="100" maxlength="4" autocomplete="off" aria-label="how many people"></span><span>people</span></div><button class="chip go" data-act="ginv">new group invite</button></div>
    <ul class="list alist">${A.invites.filter(i => i.max_uses ? i.uses < i.max_uses : !i.used).map(i => i.max_uses ? `<li class="ai"><span class="t"><b class="mono">${esc(i.code)}</b><small>group invite · ${i.uses} of ${i.max_uses} joined${i.uses >= i.max_uses ? ' · full' : ''}</small></span>${i.uses < i.max_uses ? `<button class="chip cpbtn" data-act="icopy" data-c="${esc(i.code)}">${cpBtn('copy link')}</button>` : ''}<button class="xdel" data-act="idel" data-c="${esc(i.code)}" data-group="1" aria-label="delete invite ${esc(i.code)}">${XSVG}</button></li>` : `<li class="ai"><span class="t"><b class="mono">${esc(i.code)}</b><small>${i.made_by ? 'from @' + esc(i.made_by) + ' · ' : ''}${i.reserved_name ? 'for @' + esc(i.reserved_name) + ' · ' : ''}${i.used ? (i.used_by ? 'used by @' + esc(i.used_by) : 'used by a deleted account') : 'not used yet'}</small></span>${i.used ? '' : `<label class="icol">${i.color ? dot(i.color) : '<i class="pdot icol0"></i>'}<input class="icolx mono" data-c="${esc(i.code)}" value="${esc(i.color || '')}" placeholder="color" maxlength="4" autocomplete="off" autocapitalize="none" spellcheck="false" aria-label="color for this invite"></label><button class="chip cpbtn" data-act="icopy" data-c="${esc(i.code)}">${cpBtn('copy link')}</button>`}${!i.used || !i.used_by ? `<button class="xdel" data-act="idel" data-c="${esc(i.code)}" data-gone="${i.used ? 1 : ''}" aria-label="delete invite ${esc(i.code)}">${XSVG}</button>` : ''}</li>`).join('') || `<li class="hint">${A.invites.length ? 'no active invites.' : 'no invites yet.'}</li>`}</ul>
  </section>
  <section class="card prof a-set"><h2 class="sechead">settings</h2>${typeof adminExtraRows === 'function' ? adminExtraRows() : ''}${srcRows()}<div class="row"><span class="k wide">smooth card open</span><button class="switch ${A.site && A.site.cardanim === false ? '' : 'on'}" data-act="animtog" aria-label="smooth card open"><i></i></button></div><div class="row"><span class="k wide">shadows</span><button class="switch ${A.site && A.site.shadows === false ? '' : 'on'}" data-act="shadowtog" aria-label="shadows"><i></i></button></div><div class="row bgrow"><span class="k wide">corners</span><span class="bgopts">${[['g1', 'g1 curve'], ['g2', 'g2 curve'], ['square', 'square']].map(([k, t]) => `<button class="bgopt cnopt cn-${k} ${((A.site && A.site.corners) || 'g2') === k ? 'on' : ''}" data-act="cnset" data-c="${k}" aria-pressed="${((A.site && A.site.corners) || 'g2') === k}">${t}</button>`).join('')}</span></div><div class="row bgrow"><span class="k wide">background</span><span class="bgopts">${['#f4f2ee', '#f6f5f3', '#f8f8f8'].map(c => `<button class="bgopt ${((A.site && A.site.bg) || SITE_DEF.bg) === c ? 'on' : ''}" data-act="bgset" data-c="${c}" aria-pressed="${((A.site && A.site.bg) || SITE_DEF.bg) === c}" style="background:${c}">${c}</button>`).join('')}</span></div></section>
  <section class="card a-nm"><h2>reserved &amp; blocked usernames</h2>
    <div class="arow"><div class="atw sm"><span>@</span><input id="nn" placeholder="username" autocapitalize="none" autocomplete="off" spellcheck="false" maxlength="20"></div><button class="chip" data-act="nadd" data-k="reserved">reserve</button><button class="chip blocked" data-act="nadd" data-k="blocked">block</button></div>
    <p class="hint">reserved names can only be taken with an invite that holds them. blocked names can’t be taken at all.</p>
    ${(ns => ns.length ? `<button class="rowbtn nshow" data-act="nshow" aria-expanded="${aNames}"><span class="chov" data-t="${aNames ? 'hide' : 'show'} ${ns.length} names">${aNames ? 'hide' : 'show'} ${ns.length} names</span></button>${aNames ? `<div class="chips">${ns.map(n => `<button class="chip ${n.kind}" data-act="ndel" data-n="${esc(n.name)}" aria-label="@${esc(n.name)}, ${n.kind}. remove">@${esc(n.name)}<small>×</small></button>`).join('')}</div>` : ''}` : '')(A.names.filter(n => !(n.kind === 'reserved' && A.users.some(u => u.username === n.name))))}
  </section>
  <section class="card a-col"><h2>named colors</h2><div class="arow"><div class="atw sm acs"><input id="acq" placeholder="search ${aColAll().length.toLocaleString('en-US')} colors" autocapitalize="none" autocomplete="off" spellcheck="false" maxlength="40"></div></div><p class="hint">every name the color pickers offer: paints, stripes and wheels, then interiors. a make after a name is that make's own. × takes it off the lists (cars saved with it keep their color). a name that matches nothing can be added with its hex.</p><div class="chips acres"></div><div class="sgw">${sugHTML()}</div></section>   ${'' }
  </div><div class="aside ar">
  <section class="card a-ppl">${aHead('people', `people (<span id="pcount">${A.users.length}</span>)`)}<ul class="list alist">${A.users.map(u => `<li class="ai ${pplOpen.has(u.username) ? 'open' : ''}" data-act="ppl" data-u="${esc(u.username)}" tabindex="0" aria-expanded="${pplOpen.has(u.username)}">${dot(u.color, '', u.username)}<span class="t"><b><a class="ulink" href="/@${esc(u.username)}" data-act="auser" data-u="${esc(u.username)}">@${esc(u.username)}</a>${vb(u)}</b><small>${u.role === 'admin' ? 'admin · ' : ''}joined ${short(iso(new Date(u.created)))}, ${new Date(u.created).getFullYear()}${u.inv_code ? ` · <span class="${u.inv_uses > 5 ? 'ivhot' : ''}">invited ${u.inv_uses}</span>${u.inv_frozen ? ' · paused' : ''}` : ''}</small></span><i class="aarr" aria-hidden="true"></i><span class="achips">${u.inv_code ? `<button class="chip ${u.inv_frozen ? 'on' : ''}" data-act="ivfreeze" data-u="${esc(u.username)}" data-on="${u.inv_frozen ? 1 : 0}" aria-pressed="${!!u.inv_frozen}">${u.inv_frozen ? 'unpause invite' : 'pause invite'}</button>` : ''}<button class="chip vchip ${u.verified ? 'on' : ''}" data-act="verify" data-u="${esc(u.username)}" aria-pressed="${!!u.verified}">${u.verified ? 'verified' : 'verify'}</button>${u.role === 'admin' ? '' : `<button class="chip ${u.sample ? 'on' : ''}" data-act="sample" data-u="${esc(u.username)}" aria-pressed="${!!u.sample}">${u.sample ? 'sample' : 'make sample'}</button>`}${u.role === 'admin' ? '' : `<button class="chip ${u.kind === 'dealer' ? 'on' : ''}" data-act="dealer" data-u="${esc(u.username)}" aria-pressed="${u.kind === 'dealer'}">${u.kind === 'dealer' ? 'dealer' : 'make dealer'}</button>`}${u.role === 'admin' ? '' : `<button class="chip" data-act="loginlink" data-u="${esc(u.username)}">login link</button><button class="chip" data-act="reset" data-u="${esc(u.username)}">reset password</button><button class="chip" data-act="acsv" data-u="${esc(u.username)}">add from a csv</button>`}</span>${u.role === 'admin' ? '' : `<button class="xdel" data-act="deluser" data-u="${esc(u.username)}" aria-label="delete @${esc(u.username)}">${XSVG}</button>`}</li>`).join('')}</ul></section>
  </div><div class="aside al">
  ${ahpCard()}   ${'' }
  <section class="card a-wl">${aHead('waitlist', `waitlist (${(A.waitlist || []).length})`)}${(A.waitlist || []).length ? `<ul class="list alist">${A.waitlist.map(w => `<li class="ai wli"><span class="t"><b><a href="https://instagram.com/${encodeURIComponent(w.ig)}" target="_blank" rel="noopener">@${esc(w.ig)}</a></b><small>${short(iso(new Date(w.created)))}, ${new Date(w.created).getFullYear()}${w.email ? (MAIL_OK.test(w.email) ? ` · <a class="wlem" href="mailto:${esc(w.email)}">${esc(w.email)}</a>` : ' · ' + esc(w.email)) : ''}</small>${w.name || w.color ? `<span class="wlwant">${w.color && /^#[0-9a-f]{3}$/.test(w.color) ? `<i class="wlwd" style="background:${w.color}"></i>${esc(w.color)}` : ''}${w.name && w.color ? ' · ' : ''}${w.name ? 'wants @' + esc(w.name) : ''}</span>` : ''}<span class="wlmsg">${esc(w.msg)}</span></span><button class="xdel" data-act="wldel" data-id="${w.id}" data-ig="${esc(w.ig)}" aria-label="remove @${esc(w.ig)} from the waitlist">${XSVG}</button></li>`).join('')}</ul>` : '<p class="hint">no requests right now. they show up here when someone joins from the sign up page.</p>'}</section>
  <section class="card a-fb">${aHead('feedback', `feedback (${(A.feedback || []).length})`)}${(A.feedback || []).length ? `<ul class="list alist">${A.feedback.map(f => `<li class="ai wli">${f.username ? dot(f.color, '', f.username) : ''}<span class="t"><b>${f.username ? `<a class="ulink" href="/@${esc(f.username)}" data-act="auser" data-u="${esc(f.username)}">@${esc(f.username)}</a>` : 'a deleted account'}</b><small>${short(iso(new Date(f.created)))}, ${new Date(f.created).getFullYear()}</small><span class="wlmsg">${esc(f.msg)}</span></span><button class="xdel" data-act="fbdel" data-id="${f.id}" aria-label="remove this feedback">${XSVG}</button></li>`).join('')}</ul>` : '<p class="hint">nothing yet. it shows up here when someone taps “submit feedback” on their profile.</p>'}</section>
  <section class="card a-pr">${aHead('plates', `plate requests (${(A.plates || []).length})`)}${(A.plates || []).length ? `<ul class="list alist">${A.plates.map(r => `<li class="ai wli">${r.username ? dot(r.color, '', r.username) : ''}<span class="t"><b>${esc(r.state)}</b><small>${short(iso(new Date(r.created)))}, ${new Date(r.created).getFullYear()}${r.username ? ` · <a class="ulink" href="/@${esc(r.username)}" data-act="auser" data-u="${esc(r.username)}">@${esc(r.username)}</a>` : ''}</small><span class="wlmsg">${esc(r.name)}</span></span><button class="xdel" data-act="prdel" data-id="${r.id}" aria-label="remove this plate request">${XSVG}</button></li>`).join('')}</ul>` : '<p class="hint">no requests right now. they show up here from “request a plate” on the plates page.</p>'}</section>   ${'' }
  <section class="card prof vers bk a-bk">${aHead('backup', 'backup')}
    <div class="row"><button class="rowbtn" data-act="bdl">download backup now</button></div>
    ${A.backup && (A.backup.key || A.backup.last) ? `<div class="row"><span class="k wide">last download with key${A.backup.late && A.backup.key ? BKDOT : ''}</span><span class="v">${A.backup.last ? bkWhen(A.backup.last) : 'none yet'}</span></div>` : ''}${A.backup && A.backup.size ? `
    <div class="row"><span class="k wide">size</span><span class="v">${A.backup.size < 1048576 ? Math.max(1, Math.round(A.backup.size / 1024)) + ' kb' : (A.backup.size / 1048576).toFixed(1) + ' mb'}</span></div>` : ''}${A.backup && A.backup.cloud ? `
    <div class="row"><span class="k wide">cloud copy${A.backup.cloud.late ? BKDOT : ''}</span><span class="v">${A.backup.cloud.last ? bkWhen(A.backup.cloud.last) : 'none yet'}</span></div>` : ''}
    <div class="row"><span class="k wide">encryption</span><span class="v">${A.backup && A.backup.kid ? (A.backup.pq ? 'on · post-quantum' : 'on · rsa only') : 'off'}</span></div>${A.backup && A.backup.kid ? `<div class="row"><span class="k wide">key</span><span class="v">${esc(A.backup.kid.slice(0, 8))}</span></div>` : ''}
    <div class="row"><button class="rowbtn" data-act="benc">${A.backup && A.backup.kid ? 'make a new encryption key' : 'turn on encryption'}</button></div>
    <div class="row"><button class="rowbtn" data-act="bkey">${A.backup && A.backup.key ? 'replace download key' : 'make download key' + (A.backup && A.backup.late ? BKDOT : '')}</button></div>
  </section>
  </div></div>`;
}
const plateCount = s => allPlates(true).filter(([st, l]) => plateOn(plateKey(st, l), s)).length;
const HOME_CARS = [
  ['2007 – 2009 porsche 911 turbo', 'slot 1', P911.map(x => [x[0], x[1]]), [['california', '']]],
  ['2004 – 2007 volvo s60r', 'slot 2', [['titanium grey metallic', '#6b6e70', 2004, 2007], ['mystic silver metallic', '#acb2c3', 2004, 2005], ['black sapphire metallic', '#1f2022', 2004, 2007], ['passion red', '#d9011f', 2004, 2007], ['flash green metallic', '#77bfcf', 2004, 2005], ['magic blue metallic', '#172448', 2005, 2007], ['electric silver metallic', '#d6d5cc', 2006, 2007], ['sonic blue metallic', '#0054aa', 2006, 2007],
    ['titanium grey metallic', '#6b6e70', 2004, 2007, 'volvo v70r'], ['mystic silver metallic', '#acb2c3', 2004, 2005, 'volvo v70r'], ['black sapphire metallic', '#1f2022', 2004, 2007, 'volvo v70r'], ['passion red', '#d9011f', 2004, 2007, 'volvo v70r'], ['flash green metallic', '#77bfcf', 2004, 2005, 'volvo v70r'], ['magic blue metallic', '#172448', 2005, 2007, 'volvo v70r'], ['electric silver metallic', '#d6d5cc', 2006, 2007, 'volvo v70r'], ['sonic blue metallic', '#0054aa', 2006, 2007, 'volvo v70r']], [['washington', '']],
    {o: [7, 7, 1, 7, 7, 7, 7, 7, 7, 7, 1, 7, 7, 7, 7, 7], note: 'the s60r and the v70r 50% each: every color 7% a model, black sapphire metallic 1% (the rarest), in a year that color was sold',
     i: [['atacama', '#d5743c'], ['nordkap', '#32425b'], ['gobi', '#ddd6bc']], io: [null, null, null]}],
  ['2000 – 2007 bmw f650gs', 'slot 3', [['yellow', '#ffdd52', 2000, 2007], ['titan silver', '#c5d1dd', 2000, 2003], ['deep black', '#141617', 2000, 2003], ['avus blue metallic', '#2d5272', 2000, 2003], ['iceberg silver metallic', '#c8d2de', 2004, 2007], ['deep black', '#141617', 2004, 2007],
    ['desert blue', '#0849db', 2000, 2003, 'bmw f650gs dakar'], ['blue metallic', '#1c4e97', 2004, 2007, 'bmw f650gs dakar']], [['california', 'camoto'], ['oklahoma', 'basic'], ['washington', '']],
    {o: [20, 15, 5, 15, 20, 5, 10, 10], note: 'yellow and iceberg silver 20% each, titan silver and avus blue 15%, each dakar blue 10%, each deep black 5% (the rarest), in a year that color was sold',
     i: [['yellow', '#e4ba32', 'titan silver', 2000, 2003], ['yellow', '#e4ba32', 'deep black', 2000, 2003], ['orange', '#e37d5b', 'iceberg silver metallic', 2004, 2007], ['orange', '#e37d5b', 'deep black', 2004, 2007]],
     t: {lo: 350000, hi: 650000, since: '2023-01-01', items: [{n: 'michelin anakee adventure 2 tires', s: ['michelin tires + tubes', 'michelin tires'], p: 45000}, {n: 'bmw 15w-50 oil + oil filter (5,000 miles)', s: ['oil change (5,000 miles)', 'oil change'], p: 9500}]}}],
  ['2016 porsche 911 r', 'first in', [['gt silver metallic', '#c6cad0'], ['lava orange', '#ff4200'], ['pts meissen blue', '#bfd7e2'], ['pts dark sea blue', '#101537']], [['colorado', ''], ['new york', '']],
    {o: [70, 20, 5, 5], note: 'gt silver metallic 70% with green, red, cxx blue or cxx yellow stripes (a quarter each), lava orange 20% with cxx orange stripes, pts meissen blue 5% with cxx black, pts dark sea blue 5% with cxx white',
     s: [['green', '#03c363', 'gt silver metallic'], ['red', '#f32320', 'gt silver metallic'], ['cxx blue', '#264493', 'gt silver metallic'], ['cxx yellow', '#fff004', 'gt silver metallic'], ['cxx orange', '#feaf4e', 'lava orange'],
       ['cxx black', '#111111', 'pts meissen blue'], ['cxx white', '#f4f4f1', 'pts dark sea blue']], so: [null, null, null, null, null, null, null]}],
  ['1999 mercedes-benz g500 cabriolet', 'rotation', [['bordeaux red metallic', '#6c1a20'], 'designo'], [], {o: [50, 50]}],
  ['1969 – 1973 porsche 911s', 'rotation', ['sand beige', 'aubergine', 'tangerine', 'irish green'], [['california', 'cablack'], ['california', 'cablue'], ['california', 'cagolden']]],
  ['2011 porsche 911 gt3 rs 4.0', 'rotation', ['pts azzurro california metallic', 'pts linden green', 'pts essmann green', 'pts maritime blue', 'pts pastel orange'], []],
  ['2010 – 2013 bmw r1200gs adventure', 'slot 3', [['magma red', '#cc0000'], ['smoke grey metallic matte', '#919693'], 'individual'], [['california', 'camoto'], ['oklahoma', 'basic'], ['washington', '']],
    {t: {lo: 700000, hi: 950000, since: '2023-01-01', items: [{n: 'michelin anakee adventure 2 tires', s: ['michelin tires'], p: 45000}, {n: 'bmw 15w-50 oil + oil filter (5,000 miles)', s: ['oil change (5,000 miles)', 'oil change'], p: 9500}]}}],
  ['2015 bmw f800gs adventure', 'slot 3', [['kalamata metallic matte', '#6b5a32'], 'individual'], [['california', 'camoto'], ['oklahoma', 'basic'], ['washington', '']],
    {o: [50, 50], t: {lo: 700000, hi: 850000, since: '2023-01-01', items: [{n: 'michelin anakee adventure 2 tires', s: ['michelin tires + tubes', 'michelin tires'], p: 45000}, {n: 'bmw 15w-50 oil + oil filter (5,000 miles)', s: ['oil change (5,000 miles)', 'oil change'], p: 9500}]}}]
];
const hpHex = n => { const b = progStrip(n, ''); return ([...EXT_COLORS, ...P911, ...PTS].find(x => x[0] === b && x[1]) || [n, ''])[1]; };
const hpRow = x => Array.isArray(x) ? x.slice() : [x, hpHex(x)];
const hpDefault = () => (homeOwn() && homeOwn().cars || HOME_CARS).map(([name, when, c, ps, more]) => { const m = /^(\d{4})(?: – (\d{4}))? (.+)$/.exec(name);
  const car = {n: m[3], y: [+m[1], +(m[2] || m[1])], w: when, note: '', c: Array.isArray(c) ? c.map(hpRow) : c, p: ps.map(x => x.slice()), ...(more ? JSON.parse(JSON.stringify(more)) : {})};
  const o = homeOwn(); if (o && o.up) o.up(car); return car; });
let HP = {sel: 0, cars: null, t: 0, cx: -1, sx: -1, open: {}};
const hpKept = () => { try { const d = JSON.parse(localStorage.getItem(HP_DRAFT) || 'null'); return Array.isArray(d) && d.length ? d : null; } catch (e) { return null; } };
const hpCars = () => {
  if (HP.cars) return HP.cars;
  const up = cars => { const o = homeOwn(); let ch = false; if (o && o.up) cars.forEach(c => { if (o.up(c)) ch = true; }); return ch; };
  const kept = hpKept();
  if (kept) { HP.cars = kept; up(HP.cars); hcSlots(HP.cars); hpSave(); return HP.cars; }
  if (homeSaved()) { HP.cars = JSON.parse(JSON.stringify(homeSaved())); if (up(HP.cars) | hcSlots(HP.cars) | !!hpColors(HP.cars)) hpSave(); return HP.cars; }
  return HP.cars = hpDefault();
};
const hpLook = l => l ? (PLATE_STYLES_ALL.find(x => x[0] === l) || [0, l])[1] : 'default';
const hpList = c => Array.isArray(c.c) ? c.c : [];
const hpOwn = car => { if (!Array.isArray(car.c) || car.m) { car.c = hpList(car).map(x => x.slice()); if (!Array.isArray(car.o) || car.o.length !== car.c.length) car.o = car.c.map(() => null); delete car.m; delete car.b; delete car.ob; }
  if (!Array.isArray(car.o) || car.o.length !== car.c.length) car.o = car.c.map(() => null);
  return car; };
const hpPct = x => String(Math.round(x));
const hpPill = (w, k, v, share, bad) => `<label class="icol hcp${bad ? ' bad' : ''}"><input class="icolx hcpx" data-w="${w}" data-k="${k}" inputmode="numeric" maxlength="3" autocomplete="off" value="${v == null ? '' : v}" placeholder="${share == null ? '' : hpPct(share)}" aria-label="percent"><span>%</span></label>`;
const hpBad = (n, o) => { const t = Array.isArray(o) && o.length === n ? o : [], typed = t.filter(x => typeof x === 'number'), sum = typed.reduce((a, x) => a + x, 0); return sum > 100 || (n > 0 && typed.length === n && sum !== 100); };
const HP_DRAFT = 'lebs.hpdraft';
const hpDraft = (v) => { try { if (v) localStorage.setItem(HP_DRAFT, v); else localStorage.removeItem(HP_DRAFT); } catch (e) {} };
const hpClean = cars => cars.map(c => !Array.isArray(c.c) ? c : {...c, c: c.c.map(x => x[2] && x[3] && x[2] <= x[3] ? x : x[4] ? [x[0], x[1], 0, 0, x[4]] : [x[0], x[1]])});
const hpColors = (cars, over) => {
  const cur = siteColors(), e = cur.e.map(x => x.slice()), i = cur.i.map(x => x.slice()), basic = new Set(EXT_COLORS.map(x => x[0])); let ch = false;
  const put = (list, base, name, hex, force) => { const n = String(name || '').toLowerCase().trim(), h = hex6(hex); if (!n || n[0] === '#' || n.length > 56 || !h) return;
    const k = list.findIndex(x => x[0] === n), known = k >= 0 ? list[k][1] : (base.find(x => x[0] === n) || [])[1];
    if (known === h || (known && !force)) return; if (k >= 0) list[k][1] = h; else list.push([n, h]); ch = true; };
  for (const c of cars) { for (const x of hpList(c).concat(Array.isArray(c.s) ? c.s : [])) { const n = progStrip(x[0], c.n); if (!x[4] && !basic.has(String(n || '').toLowerCase())) put(e, PTS, n, x[1]); } for (const x of Array.isArray(c.i) ? c.i : []) put(i, INT_PTS, progStrip(x[0], c.n), x[1]); }
  for (const [l, n, h] of over || []) if (l === 'i' || !basic.has(String(n || '').toLowerCase())) put(l === 'i' ? i : e, l === 'i' ? INT_PTS : PTS, n, h, true);
  return ch ? {e, i} : null; };
const hpSave = () => { const body = JSON.stringify(HP.cars); hpDraft(body); clearTimeout(HP.t); HP.t = setTimeout(() => { const over = HP.over || [], colors = hpColors(HP.cars, over); return api('admin/site', colors ? {homecars: hpClean(HP.cars), colors} : {homecars: hpClean(HP.cars)}).catch(() => ({ok: false, error: NO_REACH})).then(j => { if (j.ok) { if (HP.over) HP.over = HP.over.filter(x => !over.includes(x)); if (JSON.stringify(HP.cars) === body) hpDraft(''); if (A) A.site = j.site; setSite(j.site); } else toast((j.error || 'didn’t save') + '. your vehicles are kept here and will save next time'); }); }, 500); };
const hpName = c => (c.y[0] === c.y[1] ? c.y[0] : c.y[0] + ' – ' + c.y[1]) + ' ' + c.n;
const hpParse = t => { const m = /^\s*(\d{4})(?:\s*[–-]\s*(\d{4}))?\s+(\S.*?)\s*$/.exec(t); if (!m) return null; const a = +m[1], b = m[2] ? +m[2] : a; return b < a ? null : {y: [a, b], n: m[3].toLowerCase()}; };
function hpSheet(i){
  const cars = hpCars(), ed = i != null, c = ed ? cars[i] : null;
  openSheet(`<div class="sheet-h">${ed ? 'edit vehicle' : 'add vehicle'}</div>
    <input id="hpn" class="field" placeholder="year make model (2009 porsche 911 turbo)" value="${ed ? esc(hpName(c)) : ''}" autocomplete="off" autocapitalize="none" spellcheck="false">
    <div class="savebar"><button class="primary hpc" id="ok">${ed ? 'save' : 'add vehicle'}</button></div>
    ${ed && cars.length > 1 ? '<button type="button" class="dellink" id="del">delete vehicle</button>' : ''}`, b => {
    const f = b.querySelector('#hpn'); f.oninput = () => f.classList.remove('bad');
    b.querySelector('#ok').onclick = () => {
      const r = hpParse(f.value); if (!r) { f.classList.add('bad'); f.focus(); return; }
      if (ed) { c.y = r.y; c.n = r.n; } else { cars.push({n: r.n, y: r.y, w: 'rotation', note: '', c: 'pts', m: 'pts', p: [], fx: 2}); HP.sel = cars.length - 1; }
      hpSave(); closeSheet(); render();
    };
    if (ed && cars.length > 1) armDelete(b.querySelector('#del'), 'this can’t be undone.', () => { cars.splice(i, 1); HP.sel = Math.max(0, Math.min(HP.sel, cars.length - 1)); hpSave(); closeSheet(); render(); });
  });
}
const bkUn = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
function bkSetup(code){
  const apc = view === 'admin' ? 'apc' : '', w = b => code ? {...b, code} : b;
  openSheet(`<div class="sheet-h">encrypted backups</div>
    <p class="hint asktxt">the key is made on your computer, so ${esc(SITE_ID.name)} never sees it. with node 24.7 or newer, run <span class="raw">node tools/backup/key.js</span> from the site’s code: it saves the private key as a file (keep it somewhere safe, like a password manager: only it opens the backups) and prints a public key. paste the public key here.</p>
    <textarea id="kpub" class="field raw wmsg fbm" placeholder="lbk2 …" aria-label="the public key" spellcheck="false" autocapitalize="none" autocomplete="off"></textarea>
    <button class="primary ${apc}" id="knext">next</button>`, b => {
    const t = b.querySelector('#kpub'), nx = b.querySelector('#knext');
    t.addEventListener('input', () => t.classList.remove('bad'));
    nx.onclick = async () => {
      const m = /^\s*lbk2\s+([A-Za-z0-9+/=]+)\s+([A-Za-z0-9+/=]+)\s*$/.exec(t.value);
      if (!m) { t.classList.add('bad'); t.focus(); return; }
      nx.disabled = true;
      const j = await adminDo('admin/backuppub', w({pub: m[1], pq: m[2]}));
      if (!j) { nx.disabled = false; t.classList.add('bad'); return; }
      const name = `${SITE_ID.name.replace(/ /g, '-')}-key-check-${j.kid.slice(0, 8)}.enc`;
      b.innerHTML = `<div class="sheet-h">check your key</div>
        <p class="hint asktxt">download the check file and open it with the key you saved: <span class="raw">node tools/backup/decrypt.js</span> then your key file, then the check file. it shows a code: type it here. nothing is turned on until it matches.</p>
        <button class="secondary ${apc}" id="kdl">download the check file</button>
        <input id="kcode" class="field raw" placeholder="the code" aria-label="the code from the check file" spellcheck="false" autocapitalize="none" autocomplete="off" maxlength="20">
        <button class="primary ${apc}" id="kon">turn on</button>`;
      const c = b.querySelector('#kcode'), on = b.querySelector('#kon');
      c.addEventListener('input', () => c.classList.remove('bad'));
      b.querySelector('#kdl').onclick = () => {
        const a = document.createElement('a'), url = URL.createObjectURL(new Blob([bkUn(j.sample)], {type: 'application/octet-stream'}));
        a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      };
      on.onclick = async () => {
        const v = c.value.trim().toLowerCase(); if (!/^[a-z]{8}$/.test(v)) { c.classList.add('bad'); c.focus(); return; }
        on.disabled = true;
        const k = await adminDo('admin/backuppub', w({confirm: v}));
        if (!k) { on.disabled = false; c.classList.add('bad'); return; }
        closeSheet();
      };
    };
    t.focus();
  });
}
const hpNameHTML = (x, car) => { const [w, n] = progSplit(x[0], car.n); if (!w) return esc(x[0]); const h = hex6(x[1]), l = h ? pillLight(h) : true;
  return `<span class="hpnm"><span class="ptsp cxxp${l ? '' : ' lt'}" style="background:${esc(h || 'var(--fill)')};color:${l ? '#000' : '#fff'}"><b>${esc(w)}</b></span>${esc(n)}</span>`; };
const hpWord = (g, nm) => nm && g.flagOn && g.flagOn() ? g.flagWord() + ' ' + nm : nm;
function homepgHTML(){
  const cars = hpCars(), sel = Math.min(HP.sel, cars.length - 1), car = cars[sel], mine = new Set((car ? car.p : []).map(x => plateKey(x[0], x[1])));
  const cdot = (n, h) => `<i class="pdot" style="background:${esc(h || hpHex(n))}" title="${esc(n)}"></i>`;
  const plate = (st, l) => plateHTML({id: 'hp', sample: true, state: st, plate: sampleFor(l), plateStyle: l}, false);
  const strip = c => { const l = hpList(c); return c.c === 'pts' || !l.length ? '<small>any exterior color</small>' : `<span class="hc-dots">${l.slice(0, 14).map(x => cdot(x[0], x[1])).join('')}</span>${l.length > 14 ? `<small>+${l.length - 14}</small>` : ''}`; };
  const mid = cars.map((c, i) => { const l = hpList(c), p0 = c.p[0];
    const il = Array.isArray(c.i) ? c.i : [];
    const v = {id: 'hp' + i, sample: true, name: hpName(c), paint: c.c === 'pts' || !l.length ? '' : l[0][1], paintName: (c.c === 'pts' ? 'any exterior color' : l.length > 1 ? l.length + ' colors' : l.length ? l[0][0] : ''), ...(il.length ? {interior: il[0][1], interiorName: il.length > 1 ? il.length + ' ' + intWord(hpName(c)) + 's' : intWord(hpName(c)) === 'seat' ? '1 seat' : il[0][0]} : {}), ...(Array.isArray(c.s) && c.s.length ? {accent: c.s[0][1], accentName: c.s[0][0], stripes: HC_TWO.test(c.n), accentDots: c.s.map(x => x[1])} : {}), plate: p0 ? sampleFor(p0[1]) : '', state: p0 ? p0[0] : '', plateStyle: p0 ? p0[1] : '', parts: []}; progCard(v);
    return `<div class="hpw ${i === sel ? 'sel' : ''}" data-act="hpsel" data-i="${i}" role="button" tabindex="0" aria-pressed="${i === sel}">${vehCard(v, {k: 'hp', still: true})}</div>${i === sel ? `<div class="hpjump"><button class="chip" data-act="hpjump">${esc(hpName(c))} settings</button></div>` : ''}`; }).join('') + `<div class="addwrap"><button class="addveh" data-act="hpnew"><span>${PLUS}add vehicle</span></button></div><p class="hint hpmid">press the selected vehicle again to rename it or delete it.</p>${hpMergeHTML()}`;
  const cl = car ? hpList(car) : [];
  const co = car && Array.isArray(car.c) && Array.isArray(car.o) && car.o.length === cl.length ? car.o : null, csh = car ? hcShares(cl.length, co) : null, cbad = !!co && hpBad(cl.length, co);
  const il = car && Array.isArray(car.i) ? car.i : [], io = Array.isArray(car && car.io) && car.io.length === il.length ? car.io : null, ish = hcShares(il.length, io), ibad = !!io && hpBad(il.length, io);
  const sl = car && Array.isArray(car.s) ? car.s : [], so = Array.isArray(car && car.so) && car.so.length === sl.length ? car.so : null, ssh = hpStripeShares(sl, so), sbad = !!so && hpStripeBad(sl, so);
  const anyX = !!car && car.c === 'pts';
  const showS = !!car && (sl.length > 0 || !!HP.open.s), showI = !!car && (il.length > 0 || !!HP.open.i), iw = car ? intWord(hpName(car)) : 'interior';
  const right = car ? `<section class="card"><h2>${esc(hpName(car))} · slot</h2>
    <div class="arow">${HC_WHEN.map(([w, t]) => `<button class="chip ${car.w === w ? 'on' : ''}${t.length === 1 ? ' hcn' : ''}" data-act="hpwhen" data-w="${esc(w)}" aria-pressed="${car.w === w}">${t}</button>`).join('')}</div>
    <p class="hint">1 and 2: on the page when it opens.<br>3 · items: the card under them, with a price and items.<br>first in: the first to take a place after ten seconds.<br>rotation: the rest, in random order.<br>1, 2, 3 and first in are one vehicle each; an empty one is filled from rotation.</p>
  </section>
  <section class="card"><h2>${esc(hpName(car))} · colors</h2>
    ${anyX ? '' : `<p class="hint">${car.note ? esc(car.note) + '. ' : ''}tap a color to give it its own years, or a name of its own on the card.</p>`}
    <div class="arow"><button class="chip ${anyX ? '' : 'on'}" data-act="hplist" aria-pressed="${!anyX}">selected colors</button><button class="chip ${anyX ? 'on' : ''}" data-act="hppts" aria-pressed="${anyX}">any exterior color</button></div>
    <ul class="list alist hclist">${car.c === 'pts' ? `<li class="ai"><small>any of the ${PTS.length} exterior colors</small></li>` : cl.map((x, k) => `<li class="ai">${cdot(x[0], x[1])}<span class="t hctap" data-act="hpcx" data-k="${k}" role="button" tabindex="0" aria-expanded="${HP.cx === k}"><b>${hpNameHTML(x, car)}</b><small data-sm="${k}">${hpColorSm(x)}</small></span>${hpPill('c', k, co ? co[k] : null, csh ? csh[k] : null, cbad)}<button class="xdel" data-act="hpdel" data-k="${k}" aria-label="remove ${esc(x[0])}">${XSVG}</button></li>${HP.cx === k ? hpColorSub(car, x, k) : ''}`).join('') || '<li class="ai"><small>no colors</small></li>'}</ul>
    ${anyX ? '' : `${pickHTML('hpp', 'add a color', [], '', '', '', true, progFor(hpName(car), 'paint'), false, hpName(car))}<div class="arow"><button class="chip go" data-act="hpadd">add color</button></div>`}
    ${showS && showI ? '' : `<div class="pchips onechips hpmore">${showS ? '' : '<button type="button" class="pchip plus" data-act="hpmore" data-k="s"><span class="chov" data-t="+ accent">+ accent</span></button>'}${showI ? '' : `<button type="button" class="pchip plus" data-act="hpmore" data-k="i"><span class="chov" data-t="+ ${iw}">+ ${iw}</span></button>`}</div>`}
  </section>
  ${showS ? `  <section class="card"><h2>${esc(hpName(car))} · accent</h2>
    <p class="hint">the accents this vehicle's cards can come with, by their odds among the ones that go with the color drawn. tap one to say which color it goes with. an accent is one stripe (a 911 r's is two). with none, its cards show no accent.</p>
    <ul class="list alist hclist">${sl.map((x, k) => `<li class="ai">${cdot(x[0], x[1])}<span class="t hctap" data-act="hpsx" data-k="${k}" role="button" tabindex="0" aria-expanded="${HP.sx === k}"><b>${hpNameHTML(x, car)}</b><small>${x[2] ? 'with ' + esc(x[2]) : 'with any color'}</small></span>${hpPill('s', k, so ? so[k] : null, ssh[k], sbad)}<button class="xdel" data-act="hpsdel" data-k="${k}" aria-label="remove ${esc(x[0])}">${XSVG}</button></li>${HP.sx === k ? hpStripeSub(car, x, k) : ''}`).join('') || '<li class="ai"><small>no accent</small></li>'}</ul>
    ${pickHTML('hps', 'add an accent', [], '', '', '', true, progFor(hpName(car), 'int'), false, hpName(car))}<div class="arow"><button class="chip go" data-act="hpsadd">add accent</button></div>
  </section>` : ''}
  ${hcThird(car) ? hpThirdHTML(car) : ''}
  ${showI ? `  <section class="card"><h2>${esc(hpName(car))} · ${iw}</h2>
    <p class="hint">the ${iw}s this vehicle's cards can come with, each drawn by its own odds among the ones that go with the color drawn. with none, its cards show no ${iw}.</p>
    <ul class="list alist hclist">${il.map((x, k) => `<li class="ai">${cdot(x[0], x[1])}<span class="t"><b>${hpNameHTML(x, car)}</b>${x[2] ? `<small>with ${esc(x[2])}${x[3] ? ', ' + x[3] + ' – ' + x[4] : ''}</small>` : ''}</span>${hpPill('i', k, io ? io[k] : null, ish[k], ibad)}<button class="xdel" data-act="hpidel" data-k="${k}" aria-label="remove ${esc(x[0])}">${XSVG}</button></li>`).join('') || '<li class="ai"><small>no interior</small></li>'}</ul>
    ${pickHTML('hpi', iw === 'seat' ? 'add a seat' : 'add an interior', [], '', '', '', true, progFor(hpName(car), 'int'), false, hpName(car))}<div class="arow"><button class="chip go" data-act="hpiadd">add ${iw}</button></div>
  </section>` : ''}
  <section class="card"><h2>${esc(hpName(car))} · plates</h2>
    <p class="hint">tap a plate in the list on the left to give it to this vehicle, or take it away. with none, the vehicle wears any checked plate.</p>
    <ul class="list alist hclist">${car.p.map(([st, l], k) => `<li class="ai"><span class="plw">${plate(st, l)}</span><span class="t"><b>${esc(st)}</b><small>${esc(hpLook(l))}</small></span><button class="xdel" data-act="hpplx" data-k="${k}" aria-label="remove plate">${XSVG}</button></li>`).join('') || '<li class="ai"><small>any checked plate</small></li>'}</ul>
  </section>` : '';
  const left = `<section class="card"><h2>plates in rotation (<span id="plcount">${plateCount()}</span> of ${allPlates(true).length})</h2>
    <ul class="list alist plist">${allPlates(true).map(([st, l]) => { const k = plateKey(st, l), on = plateOn(k); return `<li class="ai"><span class="plw ${mine.has(k) ? 'worn' : ''}" data-act="hpplate" data-st="${esc(st)}" data-l="${esc(l)}" role="button" tabindex="0" aria-pressed="${mine.has(k)}" aria-label="${esc(st)}${l ? ', ' + esc(hpLook(l)) : ''}: on the selected vehicle">${plate(st, l)}</span><span class="t"><b>${esc(st)}</b><small>${l ? esc(hpLook(l)) : 'default'}</small></span><button class="cbox ${on ? 'on' : ''}" data-act="plk" data-k="${esc(k)}" role="checkbox" aria-checked="${on}" aria-label="random rotation"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5.5 10.5 3 3 6-7"/></svg></button></li>`; }).join('')}</ul>
  </section>`;
  return `<header class="top"><button class="icon" data-view="admin" aria-label="back"><i class="chv" aria-hidden="true"></i></button><h1 class="ttl">home page</h1></header><div class="acols hpc"><div class="amid">${mid}</div><div class="aside ar">${right}</div><div class="aside al">${left}</div></div>`;
}
const HP_STACK = 4, HP_PEEK = 5;
function hpStacks(){
  const cars = hpCars(), mid = main.querySelector('.hpc .amid'), ws = [...main.querySelectorAll('.hpc .amid .hpw')].filter(w => { const c = cars[+w.dataset.i]; return c && c.p.length > 1 && !w.querySelector('.hpst'); });
  ws.forEach(w => { const pl = w.querySelector('.vpaint .pline'); if (pl) pl.insertAdjacentHTML('beforeend', `<span class="hpnp">&nbsp;· ${cars[+w.dataset.i].p.length} plates</span>`); });
  fitPlates(mid);
  ws.forEach(w => { const pl = w.querySelector('.vpaint .pline'), np = pl && pl.querySelector('.hpnp'), pn = pl && pl.querySelector('.ptsname'); if (np && pn && (pl.classList.contains('stack') || !pl.querySelector('.pwith'))) { const tx = pn.lastChild; if (tx && tx.nodeType === 3) { tx.textContent += np.textContent; np.remove(); } else pn.append(np); } });
  ws.forEach(w => { const c = cars[+w.dataset.i], pl = w.querySelector('.vhead .plate'); if (!pl) return;
    const st = document.createElement('span'); st.className = 'hpst'; pl.replaceWith(st); st.append(pl);
    const name = w.querySelector('.vmid'), r = document.createRange(); let end = 0;
    if (name) { const tw = document.createTreeWalker(name, NodeFilter.SHOW_TEXT); for (let t = tw.nextNode(); t; t = tw.nextNode()) { r.selectNodeContents(t); for (const q of r.getClientRects()) if (q.width > 0) end = Math.max(end, q.right); } }
    const room = pl.getBoundingClientRect().left - end;
    const n = Math.min(HP_STACK, c.p.length) - 1, fit = Math.max(0, Math.min(n, Math.floor((room - 16) / HP_PEEK)));
    for (let j = fit; j >= 1; j--) { const [s, l] = c.p[j], t = document.createElement('span'); t.innerHTML = plateHTML({id: 'hpst', sample: true, state: s, plate: sampleFor(l), plateStyle: l}, false); const b = t.firstElementChild; if (!b) continue;
      b.classList.add('hpback'); b.style.setProperty('--k', j); b.setAttribute('aria-hidden', 'true'); st.prepend(b); }
  });
  fitPlates(mid);
}
function homepgBind(){
  hpStacks();
  { const c0 = hpCars()[HP.sel]; colorMake = carMake(c0 ? c0.n : ''); }
  const root = main.querySelector('#hpp'); if (root) { const car = hpCars()[HP.sel]; root._block = n => !!car && noColor(car.n, n); main._hpGet = bindPick(main, 'hpp'); }
  const ip = main.querySelector('#hpi'); if (ip) { ip._names = intAll(); main._hpiGet = bindPick(main, 'hpi'); }
  if (main.querySelector('#hps')) main._hpsGet = bindPick(main, 'hps');
  main.querySelectorAll('.hcf[data-f="lo"], .hcf[data-f="hi"], .hcf[data-f="ip"]').forEach(x => commaInput(x, '$'));
  deskControls(main);
}
const hpStripeShares = (sl, so) => sl.map((x, k) => { const ix = sl.map((y, j) => j).filter(j => !x[2] || !sl[j][2] || sl[j][2] === x[2]), sh = hcShares(ix.length, ix.map(j => so ? so[j] : null)); return sh[ix.indexOf(k)]; });
const hpStripeBad = (sl, so) => sl.some((x, k) => { const ix = sl.map((y, j) => j).filter(j => !x[2] || !sl[j][2] || sl[j][2] === x[2]); return x[2] && hpBad(ix.length, ix.map(j => so[j])); }) || (!sl.some(x => x[2]) && hpBad(sl.length, so));
const hpColorSm = x => [x[2] && x[3] ? x[2] + ' – ' + x[3] : '', x[4] ? 'shows as ' + esc(x[4]) : ''].filter(Boolean).join(' · ');
const hpProgChip = (car, x, k) => { const w = progFor(hpName(car), 'paint'), on = progSplit(x[0], car.n)[0] === w; return `<button class="chip ${on ? 'on' : ''}" data-act="hpprog" data-k="${k}" aria-pressed="${on}">${esc(w)}</button>`; };
const hpColorSub = (car, x, k) => `<li class="ai hcsub"><div class="hc-row"><small>years</small>${hpYear(k, 0, x[2], car.y[0], hpYearsBad(x))}<small>–</small>${hpYear(k, 1, x[3], car.y[1], hpYearsBad(x))}${hpProgChip(car, x, k)}</div>
  <input class="field hcf" data-f="mn" data-k="${k}" placeholder="name on the card (${esc(car.n)})" value="${esc(x[4] || '')}" autocomplete="off" autocapitalize="none" spellcheck="false" aria-label="name on the card with this color"></li>`;
const hpYearsBad = x => (!!x[2] !== !!x[3]) || (!!x[2] && !!x[3] && x[2] > x[3]);
const hpYear = (k, e, v, ph, bad) => `<label class="icol hcy${bad ? ' bad' : ''}"><input class="hcyx hcf" data-f="y${e}" data-k="${k}" inputmode="numeric" maxlength="4" autocomplete="off" value="${v || ''}" placeholder="${ph}" aria-label="${e ? 'last' : 'first'} year"></label>`;
const hpStripeSub = (car, x, k) => `<li class="ai hcsub"><label class="pdate"><span>goes with</span><select class="hcsw" data-k="${k}"><option value="">any color</option>${hpList(car).map(c => `<option value="${esc(c[0])}" ${x[2] === c[0] ? 'selected' : ''}>${esc(c[0])}</option>`).join('')}${x[2] && !hpList(car).some(c => c[0] === x[2]) ? `<option value="${esc(x[2])}" selected>${esc(x[2])}</option>` : ''}</select></label></li>`;
const hpMoney = c => c ? '$' + Math.round(c / 100).toLocaleString('en-US') : '';
function hpThirdHTML(car){
  const t = {...HC_T0, ...(car.t || {})}, items = Array.isArray(t.items) ? t.items : [];
  return `<section class="card"><h2>${esc(hpName(car))} · price and items</h2>
    <div class="hc-two"><input class="field hcf" data-f="lo" inputmode="decimal" value="${hpMoney(t.lo)}" placeholder="lowest price" aria-label="lowest price" autocomplete="off"><input class="field hcf" data-f="hi" inputmode="decimal" value="${hpMoney(t.hi)}" placeholder="highest price" aria-label="highest price" autocomplete="off"></div>
    <label class="pdate hcsince"><span>bought after</span><input type="date" class="hcf" data-f="since" value="${esc(t.since)}"></label>
    <ul class="list alist hclist">${items.map((x, k) => `<li class="ai hcitem"><div class="hc-it">
      <input class="field hcf" data-f="in" data-k="${k}" value="${esc(x.n || '')}" placeholder="what was it" aria-label="item" autocomplete="off" autocapitalize="none">
      <input class="field hcf" data-f="is" data-k="${k}" value="${esc((x.s || []).join(' / '))}" placeholder="shorter, for a phone (split by /)" aria-label="shorter wordings" autocomplete="off" autocapitalize="none">
      <input class="field hcf" data-f="ip" data-k="${k}" inputmode="decimal" value="${hpMoney(x.p)}" placeholder="price" aria-label="price" autocomplete="off"></div>
      <button class="xdel" data-act="hptdel" data-k="${k}" aria-label="remove ${esc(x.n || 'item')}">${XSVG}</button></li>`).join('') || '<li class="ai"><small>no items</small></li>'}</ul>
    <div class="arow"><button class="chip go" data-act="hptadd">add item</button></div>
  </section>`;
}
function hpYearCheck(k){
  const ys = [...main.querySelectorAll(`.hcf[data-f^="y"][data-k="${k}"]`)]; if (ys.length !== 2) return;
  if (ys.includes(document.activeElement)) return;
  const [a, b] = ys.map(y => y.value), bad = [a, b].some(v => v && v.length !== 4) || (!!a !== !!b) || (a.length === 4 && b.length === 4 && +a > +b);
  ys.forEach(y => y.closest('.hcy').classList.toggle('bad', bad));
}
function hpFieldInput(inp){
  const car = hpCars()[HP.sel]; if (!car) return; const f = inp.dataset.f, k = +inp.dataset.k;
  if (f === 'y0' || f === 'y1' || f === 'mn') {
    hpOwn(car); const x = car.c[k]; if (!x) return;
    if (f === 'mn') { const v = inp.value.toLowerCase(); if (v !== inp.value) inp.value = v; x[4] = v.trim() || undefined; }
    else { const d = inp.value.replace(/[^0-9]/g, '').slice(0, 4); if (d !== inp.value) inp.value = d; x[f === 'y0' ? 2 : 3] = d.length === 4 ? +d : 0; inp.closest('.hcy').classList.remove('bad'); }
    while (x.length < 5) x.push(undefined); if (!x[4]) { x.length = 4; if (!x[2] && !x[3]) x.length = 2; }
    const sm = main.querySelector(`[data-sm="${k}"]`); if (sm) sm.innerHTML = hpColorSm(x);
  } else {
    const t = car.t = {...HC_T0, ...(car.t || {})}; t.items = Array.isArray(t.items) ? t.items : [];
    const cents = () => { const v = parseFloat(inp.value.replace(/[^0-9.]/g, '')); return isFinite(v) ? Math.round(v * 100) : 0; };
    if (f === 'lo' || f === 'hi') t[f] = cents();
    else if (f === 'since') { if (/^\d{4}-\d\d-\d\d$/.test(inp.value)) t.since = inp.value; }
    else { const it = t.items[k]; if (!it) return; if (f === 'in') { const v = inp.value.toLowerCase(); if (v !== inp.value) inp.value = v; it.n = v.trim(); } else if (f === 'is') { const v = inp.value.toLowerCase(); if (v !== inp.value) inp.value = v; it.s = v.split('/').map(w => w.trim()).filter(Boolean); } else if (f === 'ip') it.p = cents(); }
  }
  hpSave();
}
function hpPctInput(inp){
  const car = hpCars()[HP.sel]; if (!car) return; const w = inp.dataset.w, k = +inp.dataset.k;
  const d = inp.value.replace(/[^0-9]/g, '').slice(0, 3); if (d !== inp.value) inp.value = d; const v = d === '' ? null : Math.min(100, +d); if (v === 100 && d !== '100') inp.value = '100';
  let list, o;
  if (w === 'c') { hpOwn(car); list = car.c; o = car.o; } else { const ok = w + 'o'; list = car[w] || []; if (!Array.isArray(car[ok]) || car[ok].length !== list.length) car[ok] = list.map(() => null); o = car[ok]; }
  if (k < 0 || k >= list.length) return; o[k] = v; hpSave();
  const sh = w === 's' ? hpStripeShares(list, o) : hcShares(list.length, o), bad = w === 's' ? hpStripeBad(list, o) : hpBad(list.length, o);
  main.querySelectorAll(`.hcpx[data-w="${w}"]`).forEach(x => { const i = +x.dataset.k; x.placeholder = hpPct(sh[i]); if (x !== inp) x.value = o[i] == null ? '' : o[i]; x.closest('.hcp').classList.toggle('bad', bad); });
}


const XSVG = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.2"/><path d="m7 7 6 6M13 7l-6 6"/></svg>';
function invDelTap(btn){
  const c = btn.dataset.c;
  armX(btn, btn.dataset.group ? 'tap × again to delete this group invite. its link stops working; everyone who joined keeps their account.' : btn.dataset.gone ? 'tap × again to clear this invite.' : 'tap × again to delete this invite. its link stops working.', () => adminDo('admin/invite/delete', {code: c}));
}
function armX(btn, note, go){
  const li = btn.closest('li');
  if (btn.classList.contains('armed')) { if (Date.now() - btn._armedAt < 350) return; btn.disabled = true; go(); return; }
  btn.classList.add('armed'); li.classList.add('arming'); btn._armedAt = Date.now();
  const calm = () => { btn.classList.remove('armed'); li.classList.remove('arming'); document.removeEventListener('pointerdown', away, true); };
  const away = e => { if (!btn.contains(e.target)) calm(); };
  setTimeout(() => document.addEventListener('pointerdown', away, true), 0);
  setTimeout(() => { if (btn.isConnected && btn.classList.contains('armed')) calm(); }, 4000);
}
function delUserTap(btn){
  const u = btn.dataset.u;
  armX(btn, 'tap × again to delete @' + u + ' and their garage. can’t be undone.', () => adminCoded('admin/deluser', {username: u}));
}
function fbDelTap(btn){
  armX(btn, 'tap × again to remove this feedback.', () => adminDo('admin/feedback/delete', {id: +btn.dataset.id}));
}
function prDelTap(btn){
  armX(btn, 'tap × again to remove this request.', () => adminDo('admin/plates/delete', {id: +btn.dataset.id}));
}
function wlDelTap(btn){
  const ig = btn.dataset.ig;
  armX(btn, 'tap × again to remove @' + ig + ' from the waitlist.', () => adminDo('admin/waitlist/delete', {id: +btn.dataset.id}));
}
let ADMIN_CODE = '';
async function adminCoded(path, body){
  if (!ADMIN_CODE) {
    const c = await askSheet({title: 'admin code', text: 'deleting an account, a sign-in link and a password reset ask for it, once each time the site is opened.', secret: 'admin code', yes: 'continue'});
    if (!c) return null;
    const k = await api('admin/code', {code: c}).catch(() => ({ok: false, error: NO_REACH}));
    if (!k.ok) { toast(k.error || 'didn’t work'); return null; }
    ADMIN_CODE = c;
  }
  const t0 = ADMIN_CODE, j = await api(path, Object.assign({code: t0}, body)).catch(() => ({ok: false, error: NO_REACH}));
  if (!j.ok) { if (j.status === 403 || /admin code/.test(j.error || '')) ADMIN_CODE = ''; toast(j.error || 'didn’t work'); return null; }
  await loadAdmin(); return j;
}
async function adminDo(path, body, minMs){
  const t0 = performance.now();
  const j = await api(path, body).catch(() => ({ok: false, error: NO_REACH}));
  if (!j.ok) { toast(j.error || 'didn’t work'); return null; }
  const w = minMs ? minMs - (performance.now() - t0) : 0; if (w > 0) await new Promise(r => setTimeout(r, w));
  await loadAdmin(); return j;
}



const hpMergePlan = () => { const cur = hpCars(), def = hpDefault(), by = n => def.find(d => d.n === n);
  const same = (a, b) => JSON.stringify(hpClean([{...a, w: ''}])) === JSON.stringify(hpClean([{...b, w: ''}]));
  return {rep: cur.filter(c => by(c.n) && !same(c, by(c.n))).map(c => c.n), add: def.filter(d => !cur.some(c => c.n === d.n)).map(d => d.n), keep: cur.filter(c => !by(c.n)).map(c => c.n)}; };
function hpMergeHTML(){
  const p = hpMergePlan(); if (!p.rep.length && !p.add.length) return '';
  const line = [p.rep.length ? 'replaces ' + p.rep.join(', ') : '', p.add.length ? 'adds ' + p.add.join(', ') : '', p.keep.length ? 'keeps ' + p.keep.join(', ') : ''].filter(Boolean).join(' · ');
  return `<div class="arow hpmg"><button class="chip ${HP.mg ? 'go' : ''}" data-act="hpmerge">${HP.mg ? 'confirm update' : 'update from the built-in list'}</button></div>${HP.mg ? `<p class="hint hpmid">${esc(line)}.</p>` : ''}`;
}
function hpMerge(){
  if (!HP.mg) { HP.mg = true; render(); return; }
  const cur = hpCars(), def = hpDefault(), kept = cur.filter(c => !def.some(d => d.n === c.n)), one = w => w === 'slot 1' || w === 'slot 2' || w === 'first in';
  const fit = d => { if (one(d.w) && kept.some(c => c.w === d.w)) d.w = 'rotation'; return d; };
  const out = cur.map(c => { const d = def.find(x => x.n === c.n); return d ? fit(d) : c; });
  def.forEach(d => { if (!cur.some(c => c.n === d.n)) out.push(fit(d)); });
  hcSlots(out); HP.cars = out; HP.mg = false; HP.sel = Math.min(HP.sel || 0, out.length - 1); hpSave(); render();
}
function siteShadows(){
  { const c = SITE.corners; document.documentElement.classList.toggle('cg1', c === 'g1'); document.documentElement.classList.toggle('csq', c === 'square'); }
  document.documentElement.classList.toggle('noshadow', (SITE.shadows == null ? SITE_DEF.shadows : SITE.shadows) === false); document.documentElement.classList.toggle('bgwarm', siteBg() === '#f4f2ee'); document.documentElement.classList.toggle('bgmid', siteBg() === '#f6f5f3'); document.documentElement.classList.toggle('bgcool', siteBg() === '#f8f8f8'); const m = document.querySelector('meta[name=theme-color][media*=light]'); if (m) m.content = siteBg(); }
function siteBg(){ return typeof SITE !== 'undefined' && SITE && ['#f8f8f8', '#f4f2ee', '#f6f5f3'].includes(SITE.bg) ? SITE.bg : SITE_DEF.bg; }
var SITE = S.meta.site || {};
siteShadows();
function setSite(s){
  SITE = s || {}; S.meta.site = SITE; persist(); siteShadows(); if (view === 'search') baseHouse();
  if (typeof siteExtras === 'function') siteExtras();
}
const DESK = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
let dPop = null;
function dClose(){ if (dPop) { const p = dPop; dPop = null; p.close(); } }
function dPlace(pop, btn){
  const r = (btn._at || btn.closest('.pdate') || btn).getBoundingClientRect(), vh = innerHeight, w = +pop.dataset.w, cap = +(pop.dataset.cap || 9999);
  const box = pop.classList.contains('dcal') && !btn._at && btn.closest('.pdate'), inn = box && box.closest('.vedit, .vbody, .sheet, .card'), il = inn ? inn.getBoundingClientRect().left : -1e9;
  pop.style.width = w + 'px'; pop.style.left = Math.max(8, Math.min(box && r.right - w < il ? r.left : r.right - w, innerWidth - w - 8)) + 'px';
  const h = pop.offsetHeight, below = vh - r.bottom - 8, above = r.top - 8;
  const up = () => { const on = parseFloat(pop.style.top) < r.top; if (pop.classList.contains('up') === on) return; pop.style.transition = 'none'; pop.classList.toggle('up', on); pop.offsetWidth; pop.style.transition = ''; };
  if (pop.classList.contains('dcal')) {
    pop.style.maxHeight = 'none'; const t0 = 8 + inlSafe();
    pop.style.top = (h + 6 <= below ? r.bottom + 6 : h + 6 <= above ? r.top - 6 - h : Math.max(t0, Math.min(below >= above ? r.bottom + 6 : r.top - 6 - h, vh - 8 - h))) + 'px';
    if (parseFloat(pop.style.top) < t0) pop.style.top = t0 + 'px'; up(); return;
  }
  if (Math.min(h, cap) <= below || below >= above) { pop.style.maxHeight = Math.min(cap, Math.max(160, below - 6)) + 'px'; pop.style.top = (r.bottom + 6) + 'px'; }
  else { const mh = Math.min(cap, Math.max(160, above - 6)); pop.style.maxHeight = mh + 'px'; pop.style.top = Math.max(8, r.top - 6 - Math.min(h, mh)) + 'px'; }
  up();
}
function dOpen(btn, pop, onKey){
  dClose();
  document.body.appendChild(pop); dPlace(pop, btn); btn.setAttribute('aria-expanded', 'true'); btn.classList.add('open');
  requestAnimationFrame(() => pop.classList.add('in'));
  let late = null;
  const outside = e => { if (pop.contains(e.target) || e.target === pop._tb || e.target === btn || btn.contains(e.target) || (btn._at && btn._at.contains(e.target))) return;
    if (e.pointerType !== 'touch') { dClose(); return; }
    if (late) return;
    const fin = () => { if (!late) return; document.removeEventListener('click', late.c, true); document.removeEventListener('pointerup', late.u, true); document.removeEventListener('pointercancel', fin, true); late = null; if (dPop && dPop.el === pop) dClose(); };
    late = {c: () => setTimeout(fin, 0), u: () => setTimeout(fin, VEH_MS)};
    document.addEventListener('click', late.c, true); document.addEventListener('pointerup', late.u, true); document.addEventListener('pointercancel', fin, true); };
  const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); dClose(); btn.focus(); } else if (onKey) onKey(e); };
  const away = () => dClose();
  document.addEventListener('pointerdown', outside, true); document.addEventListener('keydown', key, true);
  const scrolled = e => { if (!pop.contains(e.target)) dClose(); };
  sheet.addEventListener('scroll', away); addEventListener('resize', away); document.addEventListener('scroll', scrolled, true);
  dPop = {el: pop, owner: btn, close(){
    document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', key, true);
    sheet.removeEventListener('scroll', away); removeEventListener('resize', away); document.removeEventListener('scroll', scrolled, true);
    btn.setAttribute('aria-expanded', 'false'); btn.classList.remove('open'); pop.remove(); if (pop._off) pop._off(); if (btn._shut) btn._shut();
  }};
}
function deskControls(root){
  if (DESK()) root.querySelectorAll('select:not(.dkeep)').forEach(dSelect);
  root.querySelectorAll('input[type=date]').forEach(dDate);
  root.querySelectorAll('.dhide').forEach(h => {
    const l = h.closest('label'), b = h.nextElementSibling;
    if (!l || !b || !b.classList.contains('dbtn') || l.dataset.dl) return;
    l.dataset.dl = '1';
    l.addEventListener('click', e => { if (b.contains(e.target) || e.target.classList.contains('dtype')) return; e.preventDefault(); b.click(); });
  });
}

function dSelect(sel){
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'dbtn'; btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false');
  sel.classList.add('dhide'); sel.tabIndex = -1; sel.after(btn);
  const opts = () => [...sel.options].filter(o => !o.disabled);
  const show = () => { const o = sel.options[sel.selectedIndex]; const real = o && !o.disabled && o.value !== ''; btn.textContent = real ? o.text : (o ? o.text : 'pick one'); btn.classList.toggle('ph', !real); };
  const pick = o => { if (sel.value !== o.value) { sel.value = o.value; sel.dispatchEvent(new Event('change', {bubbles: true})); } show(); };
  show(); sel._show = show;
  let buf = '', bufT = 0;
  const typeJump = (k, list) => { clearTimeout(bufT); buf += k.toLowerCase(); bufT = setTimeout(() => buf = '', 700); const sq = t => t.toLowerCase().replace(/\s+/g, '');
    const ab = buf.length === 2 ? list.findIndex(o => o.dataset.ab === buf) : -1; return ab >= 0 ? ab : list.findIndex(o => sq(o.text).startsWith(buf)); };
  const open = () => {
    const list = opts(), pop = document.createElement('div');
    pop.className = 'dpop dlist'; pop.setAttribute('role', 'listbox'); pop.dataset.w = 240; pop.dataset.cap = 320;
    pop.innerHTML = list.map((o, i) => { const gp = o.parentElement && o.parentElement.tagName === 'OPTGROUP' ? o.parentElement : null, first = gp && list[i - 1] && list[i - 1].parentElement === gp ? null : gp;
      return `${first ? `<div class="dgrp" role="presentation">${esc(first.label)}</div>` : ''}<div class="dopt ${o.value === sel.value ? 'sel' : ''}" role="option" aria-selected="${o.value === sel.value}" data-i="${i}">${esc(o.text)}</div>`; }).join('');
    const dopts = () => pop.querySelectorAll('.dopt');
    let act = Math.max(0, list.findIndex(o => o.value === sel.value));
    const mark = (i, scroll) => { act = Math.max(0, Math.min(list.length - 1, i)); pop.querySelectorAll('.dopt').forEach((d, j) => d.classList.toggle('act', j === act)); if (scroll) { const d = dopts()[act]; if (d) d.scrollIntoView({block: 'nearest'}); } };
    pop.addEventListener('pointermove', e => { const d = e.target.closest('.dopt'); if (d) mark(+d.dataset.i); });
    pop.addEventListener('click', e => { const d = e.target.closest('.dopt'); if (d) { pick(list[+d.dataset.i]); dClose(); btn.focus(); } });
    dOpen(btn, pop, e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); mark(act + (e.key === 'ArrowDown' ? 1 : -1), true); }
      else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); mark(e.key === 'Home' ? 0 : list.length - 1, true); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(list[act]); dClose(); btn.focus(); }
      else if (e.key === 'Tab') dClose();
      else if (e.key.length === 1 && /\S/.test(e.key)) { const i = typeJump(e.key, list); if (i >= 0) mark(i, true); }
    });
    mark(act); const cur = dopts()[act]; if (cur) pop.scrollTop = cur.offsetTop - pop.clientHeight / 2 + cur.offsetHeight / 2;
  };
  btn.addEventListener('click', () => dPop && dPop.owner === btn ? dClose() : open());
  btn.addEventListener('keydown', e => {
    if (e.defaultPrevented || (dPop && dPop.owner === btn)) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
    else if (e.key.length === 1 && /\S/.test(e.key)) { const list = opts(), i = typeJump(e.key, list); if (i >= 0) pick(list[i]); }
  });
}

const DMON = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const dFmt = iso => { const [y, m, d] = iso.split('-').map(Number); return `${DMON[m - 1].slice(0, 3)} ${d}, ${y}`; };
function dParse(t){
  t = String(t || '').trim().toLowerCase().replace(/(\d)(?:st|nd|rd|th)(?=,? )/, '$1'); let y, m, d, x;
  if ((x = t.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4}|\d{2})$/))) { m = +x[1]; d = +x[2]; y = +x[3]; if (y < 100) y += y > 50 ? 1900 : 2000; }
  else if ((x = t.match(/^(\d{4})[\/.\-](\d{1,2})[\/.\-](\d{1,2})$/))) { y = +x[1]; m = +x[2]; d = +x[3]; }
  else if ((x = t.match(/^([a-z]{3,9})\.? (\d{1,2}),? (\d{4})$/))) { m = DMON.findIndex(n => n.startsWith(x[1].slice(0, 3))) + 1; d = +x[2]; y = +x[3]; }
  else return '';
  const dt = new Date(y, m - 1, d);
  return m >= 1 && dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d ? dIso(y, m - 1, d) : '';
}
const dIso = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
function dDate(inp){
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'dbtn'; btn.setAttribute('aria-haspopup', 'dialog'); btn.setAttribute('aria-expanded', 'false');
  inp.classList.add('dhide'); inp.tabIndex = -1; inp.after(btn);
  const show = () => { const v = ISO_RE.test(inp.value) ? inp.value : ''; btn.textContent = v ? dFmt(v) : (inp.dataset.ph || 'pick a date'); btn.classList.toggle('ph', !v); };
  const set = v => { if (inp.value !== v) { inp.value = v; inp.dispatchEvent(new Event('input', {bubbles: true})); inp.dispatchEvent(new Event('change', {bubbles: true})); } show(); };
  show(); inp.addEventListener('input', show);
  const ok = iso => (!inp.min || iso >= inp.min) && (!inp.max || iso <= inp.max);
  const mOk = (yy, mm) => ok(dIso(yy, mm, 1)) || ok(dIso(yy, mm, new Date(yy, mm + 1, 0).getDate())) || (inp.min && inp.max && dIso(yy, mm, 1) < inp.min && dIso(yy, mm, 28) > inp.max);
  const yOk = yy => (!inp.min || yy >= +inp.min.slice(0, 4)) && (!inp.max || yy <= +inp.max.slice(0, 4));
  const inl = !!inp.dataset.inline;
  const open = () => {
    const today = todayISO(), cur = ISO_RE.test(inp.value) ? inp.value : (ok(today) ? today : (inp.max || inp.min || today));
    let [y, m, d] = cur.split('-').map(Number); m--;
    let mode = 'day', focus = dIso(y, m, d), yPage = y - (y % 12);
    const pop = document.createElement('div');
    pop.className = inl ? 'dcal dinl' : 'dpop dcal'; if (!inl) { pop.setAttribute('role', 'dialog'); pop.dataset.w = 300; }
    const tb = inl ? null : document.createElement('input'), body = inl ? pop : document.createElement('div');
    const row = inl ? null : btn.closest('.pdate'), tbBad = on => (row || tb).classList.toggle('bad', on);
    if (tb) { tb.className = row ? 'pin dtype' : 'field dtype'; tb.type = 'text'; tb.autocomplete = 'off'; tb.spellcheck = false; tb.placeholder = 'type or paste a date'; tb.setAttribute('aria-label', 'type a date'); body.className = 'dbody';
      if (row) { pop.append(body); pop._tb = tb; if (ISO_RE.test(inp.value)) tb.value = dFmt(inp.value); btn.before(tb); btn.classList.add('typing'); pop._off = () => { tb.remove(); btn.classList.remove('typing'); row.classList.remove('bad'); }; }
      else pop.append(tb, body); }
    const fin = () => { if (inl) draw(); else { dClose(); btn.focus(); } };
    const draw = () => {
      const [fy, fm] = focus.split('-').map(Number);
      if (mode === 'day') {
        const first = new Date(fy, fm - 1, 1).getDay(), cells = [];
        for (let i = 0; i < 42; i++) {
          const dt = new Date(fy, fm - 1, 1 - first + i), iso = dIso(dt.getFullYear(), dt.getMonth(), dt.getDate()), out = dt.getMonth() !== fm - 1;
          cells.push(`<button type="button" class="dday ${out ? 'out' : ''} ${iso === inp.value ? 'sel' : ''} ${iso === today ? 'now' : ''}" data-d="${iso}" ${ok(iso) ? '' : 'disabled'} tabindex="-1">${dt.getDate()}</button>`);
        }
        body.innerHTML = `<div class="dhead"><button type="button" class="dnav" data-n="-1" aria-label="previous month"><i class="chv" aria-hidden="true"></i></button><button type="button" class="dttl" data-mode="month">${DMON[fm - 1]} ${fy}</button><button type="button" class="dnav" data-n="1" aria-label="next month"><i class="chv r" aria-hidden="true"></i></button></div>
          <div class="dwk">${['s', 'm', 't', 'w', 't', 'f', 's'].map(x => `<span>${x}</span>`).join('')}</div><div class="dgrid">${cells.join('')}</div>
          <div class="dfoot">${ok(today) ? '<button type="button" class="dlink" data-today="1">today</button>' : '<span></span>'}${inp.dataset.clear ? '<button type="button" class="dlink" data-clear="1">clear</button>' : ''}</div>`;
      } else if (mode === 'month') {
        body.innerHTML = `<div class="dhead"><button type="button" class="dnav" data-y="-1" aria-label="previous year"><i class="chv" aria-hidden="true"></i></button><button type="button" class="dttl" data-mode="year">${fy}</button><button type="button" class="dnav" data-y="1" aria-label="next year"><i class="chv r" aria-hidden="true"></i></button></div>
          <div class="dmgrid">${DMON.map((mn, i) => `<button type="button" class="dmon ${i === fm - 1 ? 'act' : ''}" data-m="${i}" ${mOk(fy, i) ? '' : 'disabled'}>${mn.slice(0, 3)}</button>`).join('')}</div>`;
      } else {
        body.innerHTML = `<div class="dhead"><button type="button" class="dnav" data-p="-1" aria-label="earlier years"><i class="chv" aria-hidden="true"></i></button><span class="dttl">${yPage} – ${yPage + 11}</span><button type="button" class="dnav" data-p="1" aria-label="later years"><i class="chv r" aria-hidden="true"></i></button></div>
          <div class="dmgrid">${Array.from({length: 12}, (_, i) => yPage + i).map(yy => `<button type="button" class="dmon ${yy === fy ? 'act' : ''}" data-yy="${yy}" ${yOk(yy) ? '' : 'disabled'}>${yy}</button>`).join('')}</div>`;
      }
    };
    const move = (dy, dm, dd) => {
      const [fy, fm, fd] = focus.split('-').map(Number), t = new Date(fy + dy, fm - 1 + dm, 1);
      const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
      const nd = new Date(t.getFullYear(), t.getMonth(), Math.min(fd, last) + dd);
      focus = dIso(nd.getFullYear(), nd.getMonth(), nd.getDate()); draw();
    };
    const typed = t => { t = String(t || '').trim().toLowerCase(); let x, iso = dParse(t);
      if (!iso && (x = t.match(/^(\d{1,2})[\/.\-](\d{1,2})$/))) iso = dParse(t + '/' + new Date().getFullYear());
      if (iso) return {iso};
      if ((x = t.match(/^(\d{4})$/)) && +x[1] >= 1886) return {y: +x[1], m: +focus.slice(5, 7) - 1};
      if ((x = t.match(/^(\d{1,2})[\/.\-](\d{4})$/)) && +x[1] >= 1 && +x[1] <= 12) return {y: +x[2], m: +x[1] - 1};
      if ((x = t.match(/^([a-z]{3,9})\.?,? (\d{4})$/))) { const m = DMON.findIndex(n => n.startsWith(x[1].slice(0, 3))); if (m >= 0) return {y: +x[2], m}; }
      return null; };
    if (tb) {
      tb.addEventListener('input', () => { tbBad(false); const r = typed(tb.value); if (!r) return;
        const f = r.iso || dIso(r.y, r.m, 1); if (f.slice(0, 7) !== focus.slice(0, 7) || mode !== 'day') { focus = f; mode = 'day'; draw(); } else focus = f; });
      tb.addEventListener('paste', e => e.stopPropagation(), true);
    }
    pop.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      if (b.dataset.d) { set(b.dataset.d); focus = b.dataset.d; fin(); }
      else if (b.dataset.n) move(0, +b.dataset.n, 0);
      else if (b.dataset.y) move(+b.dataset.y, 0, 0);
      else if (b.dataset.p) { yPage += 12 * +b.dataset.p; draw(); }
      else if (b.dataset.mode) { mode = b.dataset.mode; const fy = +focus.slice(0, 4); yPage = fy - (fy % 12); draw(); }
      else if (b.dataset.m) { focus = dIso(+focus.slice(0, 4), +b.dataset.m, 1); mode = 'day'; draw(); }
      else if (b.dataset.yy) { focus = dIso(+b.dataset.yy, +focus.slice(5, 7) - 1, 1); mode = 'month'; draw(); }
      else if (b.dataset.today) { set(today); focus = today; fin(); }
      else if (b.dataset.clear) { set(''); fin(); }
      if (!inl) dPlace(pop, btn);
    });
    draw();
    if (inl) {
      btn.classList.add('dstat'); btn.tabIndex = -1; inp.closest('label').after(pop);
      pop._lock = () => { if (mode === 'day' && !pop.style.height && pop.getBoundingClientRect().height) pop.style.height = pop.getBoundingClientRect().height + 'px'; };
      inp.addEventListener('input', () => { if (ISO_RE.test(inp.value)) focus = inp.value; draw(); }); return; }
    const take = t => { const iso = dParse(t); if (!iso || !ok(iso)) return false; set(iso); dClose(); btn.focus(); return true; };
    let pasted = false;
    const onPaste = e => { if (!(dPop && dPop.owner === btn)) return document.removeEventListener('paste', onPaste, true); pasted = true; if (e.target === tb) return; if (take((e.clipboardData || window.clipboardData).getData('text'))) e.preventDefault(); };
    document.addEventListener('paste', onPaste, true);
    dOpen(btn, pop, e => {
      const inTb = tb && document.activeElement === tb;
      if (inTb && e.key === 'Enter') { e.preventDefault(); const r = typed(tb.value);
        if (r && r.iso && ok(r.iso)) { set(r.iso); dClose(); btn.focus(); } else if (tb.value.trim() && !(r && !r.iso)) tbBad(true);
        else if (ISO_RE.test(inp.value)) { dClose(); btn.focus(); } return; }
      if (inTb && tb.value && e.key !== 'Tab' && !/^(ArrowUp|ArrowDown|PageUp|PageDown)$/.test(e.key)) return;
      if (inTb && (e.key === ' ' || e.key === 'Backspace' || e.key.length === 1)) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'v') { if (inTb) return;
        pasted = false; setTimeout(() => { if (!pasted && navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then(take).catch(() => {}); }, 60); return;
      }
      if (mode !== 'day') return;
      const k = e.key, step = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7}[k];
      const pickNow = () => { if (ok(focus)) { set(focus); draw(); } };
      if (step) { e.preventDefault(); move(0, 0, step); pickNow(); }
      else if (k === 'PageUp' || k === 'PageDown') { e.preventDefault(); move(0, k === 'PageUp' ? -1 : 1, 0); pickNow(); }
      else if (k === 'Enter' || k === ' ') { e.preventDefault(); if (ISO_RE.test(inp.value)) { dClose(); btn.focus(); } }
      else if (k === 'Tab') dClose();
    });
    pop.style.height = pop.getBoundingClientRect().height + 'px';
    if (tb && DESK()) { tb.focus({preventScroll: true}); tb.select(); tb.classList.add('dq'); const dq = () => tb.classList.remove('dq'); tb.addEventListener('pointerdown', dq, {once: true}); tb.addEventListener('keydown', dq, {once: true}); }
  };
  if (inl) { open(); return; }
  btn.addEventListener('click', () => dPop && dPop.owner === btn ? dClose() : open());
  btn.addEventListener('keydown', e => { if (!e.defaultPrevented && !(dPop && dPop.owner === btn) && (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(); } });
}

const eggLum = h => { const c = [1, 2, 3].map(i => parseInt(h[i] + h[i], 16) / 255).map(v => v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4)); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const eggHue = h => { const [r, g, b] = [1, 2, 3].map(i => parseInt(h[i], 16) / 15), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return -1; const x = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return (x * 60 + 360) % 360; };
const eggCalm = h => { const v = [1, 2, 3].map(i => parseInt(h[i], 16) / 15), mx = Math.max(...v), mn = Math.min(...v), c = mx - mn, l = (mx + mn) / 2;
  return c >= .27 && l >= .32 && l <= .65 && c / (1 - Math.abs(2 * l - 1)) <= .55; };
const eggHueGap = (a, b) => Math.min(Math.abs(eggHue(a) - eggHue(b)), 360 - Math.abs(eggHue(a) - eggHue(b)));
const HOUSE_DOT = (() => { const n = NAME_CH, d = n.indexOf('.'); return d > 0 && d < n.length - 1 && n.indexOf('.', d + 1) < 0 && !/\s/.test(SITE_ID.name) ? d : -1; })();
const eggInk = h => eggLum(h) > .45 ? '#1c1b19' : '#fff';
const eggHousePool = () => eggHouses || (eggHouses = Object.values(HOUSE_PAL).flat());
let eggHouses = null;
const eggRoofs = one => { const pool = eggHousePool(), far = (a, b, deg) => eggHueGap(a, b) >= deg && cdist(a, b) > 60, gable = gpick(pool.filter(h => far(h, one, 30)));
  return [gable, gpick(pool.filter(h => far(h, one, 25) && far(h, gable, 60)))]; };
function selColors(){
  const n = NAME_CH.length, out = [], lum = eggLum, hue = eggHue, pool = eggHousePool();
  for (let i = 0; i < n; i++) {
    for (let t = 0; t < 400; t++) {
      const h = pool[Math.floor(Math.random() * pool.length)];
      const prev = out[i - 1]; if (prev && Math.min(Math.abs(hue(h) - hue(prev)), 360 - Math.abs(hue(h) - hue(prev))) < 45) continue;
      out.push(h); break;
    }
    if (!out[i]) out.push('#357');
  }
  let st = document.getElementById('selcss'); if (!st) { st = document.createElement('style'); st.id = 'selcss'; document.head.appendChild(st); }
  selOut = out;
  st.textContent = out.map((c, i) => `.bmark .c${i}::selection{background:${c};color:${eggInk(c)}}`).join('\n');
  const [roof, wall] = eggRoofs(out[Math.max(0, HOUSE_DOT)]);
  document.documentElement.style.setProperty('--roof', roof);
  document.documentElement.style.setProperty('--wallc', wall);
}
let selOut = [], houseLock = false, houseT = 0, ptrDown = false, houseSeq = [], houseKeep = null, houseGen = 0;
const eggKept = () => typeof eggHeld === 'function' && eggHeld();
const houseEm = c => { try { const v = csEm(String(c).trim()); return isFinite(v) ? v : .3; } catch (e) { return .3; } };
function placeHouse(br, k){
  if (HOUSE_DOT < 0) return;
  const ch = [...br.querySelectorAll('.bmark > span')], h = br.querySelector('.bhouse'), mk = br.querySelector('.bmark');
  const dpr = window.devicePixelRatio || 1, snap = v => Math.round(v * dpr) / dpr;
  const wr = h.parentElement.getBoundingClientRect(), r = i => ch[i].getBoundingClientRect(), mr = mk.getBoundingClientRect();
  const x0 = snap(r(0).left) - wr.left, x3 = snap(r(HOUSE_DOT - 1).right) - wr.left, x8 = snap(r(ch.length - 1).right) - wr.left;
  const top = snap(wr.top) - wr.top;
  const H = mr.height;
  h.style.cssText = `--w:${x3 - x0}px;--wall:${x8 - (x0 + x3) / 2}px;--h:${H}px;--rd:${(x3 - x0) / 2 / H}px;left:${x0}px;top:${top - H}px;bottom:auto;--roof:${k.roof};--wallc:${k.wall};--bem:${houseEm(k.wall)};--bes:${Math.min(1, H * 140 / 167 / 60).toFixed(3)}`;
}
const HOUSE_BASE0 = {roof: '#abc', wall: '#123'};
const altOn = () => !darkTheme();
const baseKit = () => altOn() ? {roof: '#abc', wall: '#123'} : HOUSE_BASE0;
function baseHouse(){
  const br = document.querySelector('.srch .brand'); if (!br || houseKeep) return;
  br.classList.toggle('alt', altOn());
  placeHouse(br, baseKit()); br.classList.add('hbase');
}
function houseColors(br, k){ br.querySelectorAll('.bmark > span').forEach((s, i) => { if (k.c[i]) { s.style.setProperty('--bgt', k.c[i]); s.style.setProperty('--fgt', eggInk(k.c[i])); } else { s.style.removeProperty('--bgt'); s.style.removeProperty('--fgt'); } }); }
function fitBrand(){
  const br = main.querySelector('.srch .brand'), bw = br && br.querySelector('.bwrap'), v = br && br.querySelector('.bver');
  if (!bw || !v) return;
  bw.style.left = '';
  const over = v.getBoundingClientRect().right - br.getBoundingClientRect().right;
  if (over > 0) bw.style.left = -Math.ceil(over) + 'px';
}
addEventListener('resize', () => { if (view === 'search') { fitBrand(); if (!houseKeep) baseHouse(); else { const br = document.querySelector('.srch .brand'); if (br) placeHouse(br, houseKeep); } } if (garden) { gardenPlant(); gardenLayout(); } });
try { document.fonts.ready.then(() => { if (view === 'search') baseHouse(); }); } catch (e) {}
try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (view === 'search') baseHouse(); }); } catch (e) {}
function keepHouse(){
  const br = document.querySelector('.srch .brand');
  if (!br || !houseKeep || !eggKept() || br.classList.contains('lock')) return;
  br.classList.remove('settle'); br.classList.add('nofade', 'lock', 'house'); placeHouse(br, houseKeep); houseColors(br, houseKeep); houseLock = true; gardenKeep();
  requestAnimationFrame(() => requestAnimationFrame(() => br.classList.remove('nofade')));
}
function dropHouse(){
  eggWipeOff();
  houseKeep = null; houseSeq.forEach(clearTimeout); houseSeq = []; houseLock = false; gardenOut();
  const br = document.querySelector('.srch .brand');
  if (br) {
    br.classList.add('unwind', 'settle'); br.classList.remove('house'); br.querySelectorAll('.bmark > span').forEach(s => { s.style.removeProperty('--bgt'); s.style.removeProperty('--fgt'); });
    placeHouse(br, baseKit());
    const gen = ++houseGen; setTimeout(() => { if (gen === houseGen) br.classList.remove('lock', 'unwind', 'settle'); }, 1100);
  }
}
function fullySelected(br){
  const sl = getSelection(), ch = [...br.querySelectorAll('.bmark > span')];
  if (!sl || sl.isCollapsed || !sl.rangeCount) return false;
  const r = sl.getRangeAt(0), a = ch[0].firstChild, z = ch[ch.length - 1].firstChild;
  try { return r.comparePoint(a, 0) === 0 && r.comparePoint(z, z.length) === 0 && !r.collapsed; } catch (e) { return false; }
}
function brandHouse(){
  const br = document.querySelector('.srch .brand');
  if (houseLock && !document.querySelector('.brand.lock')) { houseSeq.forEach(clearTimeout); houseSeq = []; houseLock = false; }
  if (!br || houseLock) return;
  clearTimeout(houseT);
  if (fullySelected(br) && !ptrDown) houseT = setTimeout(startHouse, 120);
}
let garden = null, gardenT = [], gardenRaf = 0;
const gardenRand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
function gardenEl(){
  let g = document.getElementById('garden');
  if (!g) { g = document.createElement('div'); g.id = 'garden'; g.setAttribute('aria-hidden', 'true'); g.innerHTML = '<div class="gstems"></div>'; document.body.appendChild(g); }
  return g;
}
const H_WALLS = ['#3f86c8', '#c7232e', '#c98a4b', '#2f9a48', '#e9a3b6', '#9c7550', '#8db53b', '#8ea4d8', '#e6c22e', '#6ba5bd', '#e9525c', '#4b2124', '#f3dd8e', '#f6e6ac', '#edd27b', '#f1d9a0', '#112233'];
const H_ROOFS = ['#4e2f22', '#c43a2c', '#9b8674', '#23913f', '#6b4a35', '#4178ae', '#6a8a33'];
const pick = a => a[Math.floor(Math.random() * a.length)];
const cdist = (a, b) => { const p = x => [1, 3, 5].map(i => parseInt(hex6(x).slice(i, i + 2), 16)); const [x, y] = [p(a), p(b)]; return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
const pale = c => lumOf(hex6(c)) > .55;
let houseN = 0;
function houseSVG(w, h, m, n, wall, one){
  const roofs = H_ROOFS.filter(c => cdist(c, wall) > 60), roof = pick(roofs), R = m.roofH, L = one || Math.random() < .5;
  const gw = Math.min(w, m.gableW), rt = R - m.flatH;
  const B2 = R + m.lap;
  const roofS = (one ? w <= gw : w < gw + h * .5)
    ? `<polygon points="0,${R} ${w / 2},0 ${w},${R} ${w},${B2} 0,${B2}" fill="${roof}"/>`
    : (() => {
        const rx = L ? gw / 2 : 0, rw = w - gw / 2, pts = L ? `0,${R} ${gw / 2},0 ${gw},${R} ${gw},${B2} 0,${B2}` : `${w - gw},${R} ${w - gw / 2},0 ${w},${R} ${w},${B2} ${w - gw},${B2}`;
        const id = 'he' + (++houseN), es = Math.min(1, m.flatH / 60);
        return `<rect x="${rx}" y="${rt}" width="${rw}" height="${B2 - rt}" fill="${roof}"/>` +
          `<clipPath id="${id}c"><rect x="${rx}" y="${rt}" width="${rw}" height="${B2 - rt}"/></clipPath><filter id="${id}f" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${(4 * es).toFixed(3)}"/></filter>` +
          `<g class="hemb" clip-path="url(#${id}c)"><polygon points="${pts}" fill="#000" opacity="${houseEm(roof)}" filter="url(#${id}f)" transform="translate(${((L ? 3 : -3) * es).toFixed(3)},0)"/></g>` +
          `<polygon points="${pts}" fill="${pick(roofs.filter(c => c !== roof))}"/>`; })();
  const dLeft = one || Math.random() < .5, pad = Math.round(h * .22);
  const dh = h / 2, dw = Math.round(dh * .62), door = pick(roofs);
  const dx = dLeft ? pad : w - pad - dw, nx = dLeft ? (dx + dw + w) / 2 : dx / 2;
  const ink = pale(wall) ? '#33302e' : '#fff';
  return `<svg viewBox="0 0 ${w} ${R + h}" width="${w}" height="${R + h}">${roofS}<rect x="0" y="${R}" width="${w}" height="${h}" fill="${wall}"/>` +
    `<rect x="${dx}" y="${R + h - dh}" width="${dw}" height="${dh}" fill="${door}"/>` +
    `<text class="hnum" fill="${ink}" x="${nx}" y="${R + m.base}" text-anchor="middle" font-family="${esc(m.family)}" font-weight="${m.weight}" font-size="${m.size}">${n}</text></svg>`;
}
function brandType(mk){
  const cs = getComputedStyle(mk), c = document.createElement('canvas').getContext('2d');
  c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const mark = Object.assign(document.createElement('span'), {className: 'bp'}); mark.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
  mk.appendChild(mark); const base = mark.getBoundingClientRect().bottom - mk.getBoundingClientRect().top; mark.remove();
  const hr = mk.getBoundingClientRect(), rf = document.querySelector('.srch .bhouse .broof'), wl = document.querySelector('.srch .bhouse .bwall');
  const f = rf && rf.getBoundingClientRect(), g = wl && wl.getBoundingClientRect(), hh = hr.height;
  const lap = f && f.height ? Math.max(1, f.bottom - hr.top) : 1.5;
  const roofH = f && f.height ? hr.top - f.top : hh, flatH = g && g.height ? hr.top - g.top : hh * .8386, gableW = f && f.width ? f.width : hh * 1.653;
  return {roofH, flatH, gableW, lap, ctx: c, family: cs.fontFamily, weight: cs.fontWeight, size: parseFloat(cs.fontSize), base, xh: c.measureText('x').actualBoundingBoxAscent || parseFloat(cs.fontSize) * .5};
}
const streetNeeds = () => typeof streetMust === 'function' ? streetMust() : [];
function gardenPlant(){
  const g = document.getElementById('garden'), mk = document.querySelector('.srch .bmark'), v = document.querySelector('.srch .bver');
  if (!g || !garden || !mk) return;
  const must = streetNeeds();
  const W = document.documentElement.clientWidth, r = mk.getBoundingClientRect(), vr = v ? v.getBoundingClientRect() : r;
  const one = () => garden.low || !DESK();
  const h = r.height, gap = Math.max(6, Math.round(h * .25));
  const ex0 = r.left - gap, ex1 = Math.max(r.right, vr.right) + gap, spans = [[10, ex0], [ex1, W - 10]].filter(([a, b]) => b > a);
  const fit = Math.max(1, spans.reduce((t, [a, b]) => t + Math.floor((b - a + gap) / (h * 1.35 + gap)), 0));
  const least = Math.max(1, must.length); if (!(garden.n >= least)) garden.n = gardenRand(Math.min(Math.max(3, least), fit), fit);
  const kinds = n => { const m = brandType(mk), min = Math.ceil(h * .22 + m.size * .7 + m.size * .62 * 1.8), ks = Array.from({length: n}, (_, i) => i < Math.round(n / 3) ? 'gable' : 'logo');
    for (let i = ks.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ks[i], ks[j]] = [ks[j], ks[i]]; }
    garden.ws = ks.map(k => !DESK() ? Math.max(min, Math.round(h * 2.7)) : k === 'gable' ? m.gableW : Math.max(min, Math.round(h * (2.3 + Math.random() * .8)))); garden.svgs = null; };
  const place = () => { const out = [];
    for (let j = 0, tries = 0; j < garden.ws.length && tries < 2000; tries++) {
      const w = garden.ws[j], sp = spans.filter(([a, b]) => b - a >= w); if (!sp.length) return null;
      const tot = sp.reduce((t, [a, b]) => t + b - a - w, 0); let p = Math.random() * tot, x = 0;
      for (const [a, b] of sp) { if (p <= b - a - w) { x = a + p; break; } p -= b - a - w; }
      if (out.every(o => x + w + gap <= o.x || o.x + o.w + gap <= x)) { out.push({x: Math.round(x), w, j}); j++; }
    }
    return out.length === garden.ws.length ? out : null; };
  const row = garden.low && [garden.ws, garden.svgs, garden.nums]; let placed = null;
  if (fit >= least) {
    if (!garden.ws || garden.low || garden.ws.length > garden.n) kinds(garden.n);
    placed = place();
    while (!placed && garden.ws.length > least) { kinds(garden.ws.length - 1); placed = place(); }
    for (let t = 0; t < 9 && !placed && must.length; t++) { kinds(least); placed = place(); }
  }
  if (!placed && row) [garden.ws, garden.svgs, garden.nums] = row;
  garden.low = 0; if (!placed && must.length) placed = streetRow(must.length, h);
  placed = (placed || []).sort((a, b) => a.x - b.x);
  if (!garden.svgs || garden.h !== h) { const m = brandType(mk);
    const rest = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(x => !must.includes(x)).sort(() => Math.random() - .5), d = garden.ws.map((_, i) => i < must.length ? must[i] : rest[(i - must.length) % rest.length]);
    for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
    let walls = [...H_WALLS].sort(() => Math.random() - .5);
    if (one()) walls = [...new Set([...walls.reduce((o, c) => o.every(x => cdist(x, c) > 110) ? [...o, c] : o, []), ...walls])];
    garden.svgs = garden.ws.map((w, j) => houseSVG(w, h, m, '{n}', walls[j % walls.length], one())); garden.nums = d; garden.h = h; }
  const nums = placed.map(o => garden.nums[o.j]); if (one()) nums.sort((a, b) => a - b);
  g.style.setProperty('--hh', Math.ceil(h * 2) + 'px');
  g.querySelector('.gstems').innerHTML = placed.map((o, i) => `<i class="ghouse" data-n="${nums[i]}" style="left:${o.x}px;--gd:${(Math.random() * .4).toFixed(2)}s">${garden.svgs[o.j].replace('{n}', nums[i])}</i>`).join('');
  if (typeof streetExtra === 'function') streetExtra(g);
}
function gardenLayout(){
  const g = document.getElementById('garden'), s = document.querySelector('.srch'), on = !!s; if (!g) return;
  if (g.hidden === on) { g.hidden = !on; ['in', 'fadein'].forEach(c => g.classList.toggle(c, on && s.classList.contains(c))); }
  document.body.classList.toggle('gardening', on && !!garden); if (!on || !garden) return;
  const b = document.getElementById('sf').getBoundingClientRect(), up = s.matches(garden.low ? '.has' : '.has,.rise');
  g.classList.toggle('away', up); g.style.height = (up && !garden.low ? b.top + scrollY : document.body.getBoundingClientRect().height) + 'px';
  g.style.setProperty('--hz', (garden.low ? b.bottom + garden.low : s.querySelector('.bmark').getBoundingClientRect().bottom) + scrollY + 'px');
}
function gardenLoop(){ cancelAnimationFrame(gardenRaf); const tick = now => { if (!garden) return; gardenLayout(); gardenRaf = requestAnimationFrame(tick); }; gardenRaf = requestAnimationFrame(tick); }
function gardenStart(){
  gardenT.forEach(clearTimeout); gardenT = [];
  const g = gardenEl(); g.className = ''; void g.offsetWidth;
  garden = {n: 0, stage: 1};
  gardenPlant(); gardenLayout(); gardenLoop();
  requestAnimationFrame(() => requestAnimationFrame(() => g.classList.add('gin')));
  gardenT.push(setTimeout(() => { if (garden) { garden.stage = 2; g.classList.add('grow'); } }, 300));
}
function gardenKeep(){
  if (!garden) return;
  const g = gardenEl(); if (g.classList.contains('gin')) { gardenLayout(); return; }
  g.className = 'still'; gardenPlant(); gardenLayout();
  g.classList.add('gin'); if (garden.stage > 1) g.classList.add('grow'); if (garden.stage > 2) g.classList.add('bloom');
  requestAnimationFrame(() => requestAnimationFrame(() => g.classList.remove('still'))); gardenLoop();
}
function gardenOut(){
  gardenT.forEach(clearTimeout); gardenT = []; garden = null; cancelAnimationFrame(gardenRaf);
  document.body.classList.remove('gardening');
  const g = document.getElementById('garden'); if (!g) return;
  g.classList.add('gout'); const me = g;
  setTimeout(() => { if (!garden && me.isConnected) me.remove(); }, 1050);
}
function startHouse(held){
  const br = document.querySelector('.srch .brand'), sq = document.getElementById('sq');
  if (!br || !sq || houseLock || !held && (ptrDown || !fullySelected(br))) return;
  if (held) sq.blur();
  houseGen++; houseLock = true; br.classList.remove('unwind', 'settle'); br.classList.add('lock');
  { const s = br.closest('.srch'); if (s) s.classList.remove('unwind'); }
  const rs = document.documentElement.style;
  houseKeep = {c: selOut.slice(), roof: rs.getPropertyValue('--roof') || '#a64', wall: rs.getPropertyValue('--wallc') || '#476'};
  placeHouse(br, houseKeep);
  eggWipe(br);
  const at = (ms, f) => houseSeq.push(setTimeout(f, ms));
  at(500, () => { br.classList.add('house'); houseColors(br, houseKeep); });
  at(700, () => { const s = br.closest('.srch'); eggDark = true; if (s) s.classList.add('dark'); sboxMode(true); if (DESK() || streetNeeds().length) gardenStart(); });
  at(2500, () => {
    houseSeq = [];
    const sl = getSelection(); if (sl) sl.removeAllRanges();
    if (!held) sq.focus({preventScroll: true});
  });
}
const cssEase = (() => { const B = (a, b, t) => 3 * a * t * (1 - t) * (1 - t) + 3 * b * t * t * (1 - t) + t * t * t;
  return x => { let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (B(.25, .25, m) < x) lo = m; else hi = m; } return B(.1, 1, (lo + hi) / 2); }; })();
let eggWipeRaf = 0;
function eggWipeOff(br){ cancelAnimationFrame(eggWipeRaf); eggWipeRaf = 0; (br || document).querySelectorAll('.bmark > span.ew').forEach(s => { s.classList.remove('ew'); ['--ewc', '--ewi', '--ewl', '--ewr'].forEach(v => s.style.removeProperty(v)); }); }
function eggWipe(br){
  const ch = [...br.querySelectorAll('.bmark > span')]; if (!ch.length || !houseKeep) return;
  const R = ch.map(s => s.getBoundingClientRect()), mid = (R[0].left + R[R.length - 1].right) / 2;
  const k = HOUSE_DOT >= 0 ? HOUSE_DOT : Math.max(0, R.findIndex(r => r.right >= mid)), c = houseKeep.c[k] || selOut[k]; if (!c) return;
  const ink = eggInk(c), gen = houseGen;
  const done = () => { eggWipeOff(br); const sl = getSelection(); if (sl) sl.removeAllRanges();
    ch.forEach(s => { s.style.transition = 'none'; s.style.setProperty('--bgt', c); s.style.setProperty('--fgt', ink); });
    void br.offsetWidth; ch.forEach(s => { s.style.transition = ''; }); houseKeep.c = ch.map(() => c); };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return done();
  const o = (R[k].left + R[k].right) / 2, dl = o - R[0].left, dr = R[R.length - 1].right - o, T = 1000;
  const step = t => { const e = cssEase(Math.min(1, t)), L = o - dl * e, Rr = o + dr * e;
    ch.forEach((s, i) => { const a = R[i].left, b = R[i].right, w = b - a;
      s.style.setProperty('--ewl', Math.min(w + 1, Math.max(-1, L - a)) + 'px'); s.style.setProperty('--ewr', Math.min(w + 1, Math.max(-1, b - Rr)) + 'px'); }); };
  eggWipeOff(br); step(0);
  ch.forEach(s => { s.dataset.ch = s.textContent; s.style.setProperty('--ewc', c); s.style.setProperty('--ewi', ink); s.classList.add('ew'); });
  let t0 = 0;
  const tick = now => { if (gen !== houseGen || !houseKeep || !br.isConnected) return eggWipeOff(br);
    if (!t0) t0 = now; const t = (now - t0) / T; if (t >= 1) return done(); step(t); eggWipeRaf = requestAnimationFrame(tick); };
  eggWipeRaf = requestAnimationFrame(tick);
}
function unlockHouse(){
  houseSeq.forEach(clearTimeout); houseSeq = [];
  const s = document.querySelector('.srch');
  eggDark = false;
  if (s && s.classList.contains('dark')) { s.classList.add('unwind'); s.classList.remove('dark'); sboxMode(false); setTimeout(() => { if (!houseKeep || !s.isConnected) s.classList.remove('unwind'); }, 1100); }
  const br = document.querySelector('.srch .brand');
  if (houseKeep && eggKept()) {
    if (br) { br.classList.remove('settle'); br.classList.add('lock', 'house'); houseColors(br, houseKeep); }
    return;
  }
  dropHouse();
}
let lit = null;
const unlight = () => { if (!lit) return; clearInterval(lit.t); if (!houseLock) houseColors(lit.br, {c: []}); lit = null; };
document.addEventListener('pointerdown', e => { ptrDown = true; clearTimeout(houseT); unlight();
  const on = s => e.target && e.target.closest && e.target.closest(s);
  if ((houseSeq.length ? !on('.srch .brand') : eggDark && document.activeElement !== document.getElementById('sq') && !on('#sf')) && !(typeof eggPress === 'function' && eggPress(e.target))) return unlockHouse();
  const s = !houseLock && (e.pointerType === 'touch' || matchMedia('(pointer:coarse)').matches) && on('.srch:not(.has) .bmark, .srch:not(.has) .bhouse'); if (!s) return;
  const br = s.closest('.brand'), R = [...br.querySelectorAll('.bmark > span')].map(c => c.getBoundingClientRect()), n = R.length, t0 = performance.now(); selColors();
  let k = R.findIndex(r => r.right > e.clientX); if (k < 0) k = n - 1;
  const at = R.map((r, i) => { if (i === k) return 0; const a = i < k ? R[k].left : R[k].right, z = i < k ? R[0].left : R[n - 1].right; return ((r.left + r.right) / 2 - a) / (z - a); });
  const step = () => { const t = (performance.now() - t0) / HOLD_MS; houseColors(br, {c: selOut.map((c, i) => at[i] <= t ? c : '')}); if (t >= 1) { startHouse(true); unlight(); } };
  lit = {br, x: e.clientX, y: e.clientY, t: setInterval(step, 16)}; step(); }, true);
document.addEventListener('pointermove', e => { if (lit && Math.hypot(e.clientX - lit.x, e.clientY - lit.y) > HOLD_SLOP) unlight(); });
['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, () => { ptrDown = false; unlight(); brandHouse(); }, true));
document.addEventListener('focusout', e => { if (e.target.id === 'sq' && eggDark && !houseSeq.length) unlockHouse(); });
let selWasEmpty = true;
document.addEventListener('selectionchange', () => {
  const sl = getSelection(), empty = !sl || sl.isCollapsed;
  if (empty) { selWasEmpty = true; brandHouse(); return; }
  if (selWasEmpty) { selWasEmpty = false; selColors(); }
  brandHouse();
});
selColors();

try { document.fonts.ready.then(() => fitPlates()); } catch (e) {}

document.addEventListener('change', e => {
  const t = e.target; if (!t.classList || !t.classList.contains('icolx') || !t.dataset.c) return;
  adminDo('admin/invite/color', {code: t.dataset.c, color: t.value.trim()}).then(j => { if (j) render(); });
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('icolx') && e.target.dataset.c) e.target.blur(); });
document.addEventListener('keydown', e => {
  const t = e.target; if (e.key !== 'Enter' || e.defaultPrevented || e.isComposing || !t || t.tagName !== 'INPUT' || /^(button|checkbox|radio|submit|range|file)$/.test(t.type)) return;
  const b = t.id === 'pcx' ? document.querySelector('[data-act="pcsave"]') : sheet.contains(t) ? sheetBody.querySelector('#ok') : null;
  if (b && !b.disabled && b.offsetParent) { e.preventDefault(); b.click(); }
});
document.addEventListener('paste', e => {
  const t = e.target; if (!t.classList || !t.classList.contains('icolx') || !t.dataset.c) return;
  const v = ((e.clipboardData && e.clipboardData.getData('text')) || '').trim().replace(/^#/, '').toLowerCase();
  if (/^[0-9a-f]{6}$/.test(v)) { e.preventDefault(); t.value = '#' + hexTo3(v); t.dispatchEvent(new Event('change', {bubbles: true})); }
});
document.addEventListener('input', e => {
  const t = e.target; if (!t.classList || !t.classList.contains('icolx') || !t.dataset.c) return;
  const m = t.value.toLowerCase().match(/^(#?)([0-9a-f]*)/), v = m[1] + m[2].slice(0, 3); if (v !== t.value) t.value = v;
});

['pointerdown', 'mousedown'].forEach(t => document.addEventListener(t, e => { if (e.target.closest && e.target.closest('.sclr')) e.preventDefault(); }));
document.addEventListener('keydown', e => {
  if (e.key !== 'Backspace' || e.repeat || !e.target || e.target.id !== 'sq' || e.target.value || !sTop) return;
  const f = document.getElementById('sf'); sq = ''; clearSearch(true); if (f) f.classList.toggle('filled', sTop);
});

const PH_NAMES = ['dude'];
let phIdx = 0, phBusy = false, phStamp = Date.now();
const PH_BASE = 'username', PH_DEL = 55, PH_TYPE = 95, PH_HOLD = 3000, PH_IDLE = 5000;
const phDoor = () => { const f = document.getElementById('sf'); return !!(f && f.dataset.pw === '1'); };
const phInput = () => { const i = document.getElementById('sq'); return i && view === 'search' && !i.value && !phDoor() ? i : null; };
function phSet(t){ const i = document.getElementById('sq'); if (i) i.placeholder = t; }
function phStep(steps, done){
  const go = k => {
    if (k >= steps.length) return done();
    if (!phInput()) { if (!phDoor()) phSet(PH_BASE); phBusy = false; return; }
    phSet(steps[k][0]); setTimeout(() => go(k + 1), steps[k][1]);
  };
  go(0);
}
function phRun(){
  if (phBusy || !phInput() || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  phBusy = true;
  const name = PH_NAMES[phIdx++ % PH_NAMES.length], steps = [];
  for (let n = PH_BASE.length - 1; n >= 0; n--) steps.push([PH_BASE.slice(0, n), PH_DEL]);
  for (let n = 1; n <= name.length; n++) steps.push([name.slice(0, n), n === name.length ? PH_HOLD : PH_TYPE]);
  for (let n = name.length - 1; n >= 0; n--) steps.push([name.slice(0, n), PH_DEL]);
  for (let n = 1; n <= PH_BASE.length; n++) steps.push([PH_BASE.slice(0, n), PH_TYPE]);
  phStep(steps, () => { phBusy = false; phStamp = Date.now(); });
}
['pointerdown', 'keydown', 'input', 'wheel', 'touchstart'].forEach(t => addEventListener(t, () => { phStamp = Date.now(); }, {capture: true, passive: true}));
setInterval(() => { if (!phBusy && Date.now() - phStamp >= PH_IDLE && phInput()) phRun(); else if (!phInput() && !phBusy) phStamp = Date.now(); }, 250);
let vhProbe = null;
function vhFit(){ const h = document.documentElement; if (!document.body || !CSS.supports('height', '100dvh')) return;
  if (!vhProbe) { vhProbe = document.createElement('div'); vhProbe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100dvh;visibility:hidden;pointer-events:none'; vhProbe.setAttribute('aria-hidden', 'true'); document.body.appendChild(vhProbe);
    if (window.ResizeObserver) { let last = -1; new ResizeObserver(e => { const hh = e[0].contentRect.height; if (Math.abs(hh - last) < .5) return; const first = last < 0; last = hh; if (!first) winSized(); }).observe(vhProbe); } }
  const d = vhProbe.getBoundingClientRect().height; if (d - innerHeight > 1) h.style.setProperty('--vh', innerHeight + 'px'); else h.style.removeProperty('--vh'); }
const navTop = n => { const tf = getComputedStyle(n).transform; return n.getBoundingClientRect().top - (tf && tf !== 'none' ? new DOMMatrix(tf).m42 : 0); };
function navH(){ vhFit(); const n = document.querySelector('nav'), bd = document.body; if (bd) { const cs = getComputedStyle(bd); document.documentElement.style.setProperty('--pt', (parseFloat(cs.paddingTop) || 0) + 'px'); const mn = document.querySelector('main'), cut = bd.style.paddingBottom; bd.style.paddingBottom = ''; const pb = parseFloat(cs.paddingBottom) || 0; bd.style.paddingBottom = cut; document.documentElement.style.setProperty('--pb', (pb + (mn ? parseFloat(getComputedStyle(mn).paddingBottom) || 0 : 0)) + 'px'); } if (n && !n.getClientRects().length) document.documentElement.style.setProperty('--navh', '0px'); else if (n && navTop(n) <= document.documentElement.clientHeight) document.documentElement.style.setProperty('--navh', (document.documentElement.clientHeight - navTop(n)) + 'px');
  { const de = document.documentElement, t = n && n.getClientRects().length ? navTop(n) : 0;
    if (t > de.clientHeight) {}
    else if (t > 0) de.style.setProperty('--ntop', t.toFixed(2) + 'px'); else de.style.removeProperty('--ntop'); } }
let centerT = 0;
const winSized = () => { navH(); fitPaint(); clearTimeout(centerT); centerT = setTimeout(centerSrch, 300); };
addEventListener('resize', winSized);
const sqKeys = () => { const q = document.getElementById('sq'); return !!q && document.activeElement === q && matchMedia('(hover: none)').matches; };
const SQ_KB_LAG = 500;
function sqOpenOut(){
  if (!matchMedia('(hover: none)').matches) return;
  const q = document.getElementById('sq'); if (!q || document.querySelector('main .srch.has')) return;
  navH(); centerSrch();
  const sb = document.querySelector('main .srch .sbox'), built = !!sb && !!sb.closest('.srch.in') && sb.getAnimations().some(a => a.playState !== 'finished');
  if (!built) { q.focus({preventScroll: true}); return; }
  const pr = document.createElement('div'); pr.className = 'srch in'; pr.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none'; pr.innerHTML = '<div class="sbox"></div>'; document.body.appendChild(pr);
  const kbAt = Math.max(0, parseFloat(getComputedStyle(pr.firstChild).animationDelay) * 1000 || 0) + SQ_KB_LAG; pr.remove();
  q.dataset.kbhold = '1'; q.setAttribute('inputmode', 'none'); q.style.caretColor = 'transparent'; q.focus({preventScroll: true});
  setTimeout(() => { const r = document.getElementById('sq'); if (!r) return; delete r.dataset.kbhold; r.removeAttribute('inputmode'); r.style.caretColor = ''; if (view === 'search' && !(document.querySelector('main .srch.has')) && document.activeElement !== r) r.focus({preventScroll: true}); }, kbAt);
}
let kbMeasured = 0, restH = 0, kbNew = false;
try { kbMeasured = +localStorage.getItem('kbh') || 0; } catch (e) {}
const kbTall = () => kbMeasured || Math.round(innerHeight * .5);
function kbMeasure(){
  const vv = window.visualViewport; if (!vv || !restH || !sqKeys()) return;
  const kb = Math.round(restH - vv.height); if (kb < 150 || kb > 600 || Math.abs(kb - kbMeasured) < 3) return;
  kbMeasured = kb; kbNew = true; try { localStorage.setItem('kbh', String(kb)); } catch (e) {}
}
let sqBase = null, sqT = 0, sqTries = 0;
function sqLift(){
  const s = document.querySelector('main .srch');
  if (s && !s.classList.contains('has') && sqKeys() && scrollY > 0 && sqTries++ < 4) { scrollTo(0, 0); clearTimeout(sqT); sqT = setTimeout(sqLift, 250); return; }
}
const sqLock = on => { const h = document.documentElement.style; if (on) { h.overflow = 'hidden'; h.overscrollBehavior = 'none'; } else { h.removeProperty('overflow'); h.removeProperty('overscroll-behavior'); } };
const sqLockIf = () => { const s = document.querySelector('main .srch'); if (s && !s.classList.contains('has') && matchMedia('(hover: none)').matches) sqLock(true); };
document.addEventListener('pointerdown', e => { if (e.target.id === 'sq') sqLockIf(); }, true);
document.addEventListener('focusin', e => {
  if (e.target.id === 'sq') sqLockIf();
  if (e.target.id === 'sq' && !e.target.dataset.kbhold && matchMedia('(hover: none)').matches) { const t = e.target; t.setAttribute('inputmode', 'none'); setTimeout(() => t.removeAttribute('inputmode'), 100); }
  if (e.target.id === 'sq') { const vv = window.visualViewport; if (!vv || vv.height >= innerHeight - 50) restH = innerHeight; kbNew = false; }
  if (e.target.id !== 'sq') return;
  const s = document.querySelector('main .srch'); if (!s) return;
  Promise.allSettled(s.getAnimations().map(a => a.finished)).then(() => {
    const x = s.querySelector('.sbox'); if (!x || document.activeElement !== e.target) return;
    sqTries = 0; sqSnap = 0;
    sqBase = x.getBoundingClientRect().bottom + scrollY; clearTimeout(sqT); sqT = setTimeout(sqLift, 200);
  });
});
document.addEventListener('focusout', e => { if (e.target.id === 'sq') { sqLock(false); if (kbNew) { kbNew = false; setTimeout(centerSrch, 450); } sqBase = null; sqTries = 0; sqSnap = 0; const s = document.querySelector('main .srch'); if (s) s.style.removeProperty('padding-top'); } });
let sqSnap = 0;
const sqHold = () => { const s = document.querySelector('main .srch'); if (sqBase !== null && scrollY > 0 && s && !s.classList.contains('has') && sqKeys() && sqSnap++ < 20) scrollTo(0, 0); };
addEventListener('scroll', () => { sqHold(); if (sqBase !== null && scrollY > 0) { clearTimeout(sqT); sqT = setTimeout(sqLift, 200); } }, {passive:true});
if (window.visualViewport) visualViewport.addEventListener('scroll', sqHold);
const roofOver = b => { const bt = b.getBoundingClientRect().top; let o = 0; b.querySelectorAll('.broof, .bwall').forEach(e => { const r = e.getBoundingClientRect(); if (r.height) o = Math.max(o, bt - r.top); }); return o; };
function sqFit(){
  const s = document.querySelector('main .srch'), vv = window.visualViewport; if (!s || !vv || s.classList.contains('has') || !sqKeys()) return;
  const x = s.querySelector('.sbox'), b = s.querySelector('.brand'); if (!x || !b) return;
  const over = x.getBoundingClientRect().bottom - (vv.offsetTop + vv.height - 12); if (over < .5) return;
  const top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sat')) || 0, bt = b.getBoundingClientRect().top, roof = roofOver(b);
  const up = Math.min(over, Math.max(0, bt - roof - top)); if (up < .5) return;
  const de = document.documentElement; de.style.setProperty('--spx', (parseFloat(getComputedStyle(s).paddingTop) - up).toFixed(2) + 'px'); de.classList.add('spm');
}
if (window.visualViewport) ['resize', 'scroll'].forEach(t => visualViewport.addEventListener(t, () => { clearTimeout(sqT); sqT = setTimeout(() => { kbMeasure(); sqLift(); sqFit(); }, 200); }));
function centerSrch(){
  const s = document.querySelector('main .srch'); if (!s || s.classList.contains('has') || scrollY || sqKeys()) return;
  const b = s.querySelector('.brand'), x = s.querySelector('.sbox'), n = document.querySelector('nav'); if (!b || !x || !n) return;
  const top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sat')) || 0, bt = b.getBoundingClientRect().top, h = x.getBoundingClientRect().bottom - bt;
  let want = top + (n.getBoundingClientRect().top - top - h) / 2; const de = document.documentElement;
  if (matchMedia('(hover: none)').matches) {
    const over = roofOver(b);
    want = Math.max(top + over, Math.min(want, innerHeight - kbTall() - 12 - h));
  }
  if (Math.abs(want - bt) < .25) { de.style.setProperty('--spx', parseFloat(getComputedStyle(s).paddingTop).toFixed(2) + 'px'); de.classList.add('spm'); return; }
  de.classList.add('spfix');
  de.style.setProperty('--spx', (parseFloat(getComputedStyle(s).paddingTop) + want - bt).toFixed(2) + 'px'); de.classList.add('spm');
  s.getBoundingClientRect(); requestAnimationFrame(() => requestAnimationFrame(() => de.classList.remove('spfix')));
}
const TAIL_GAP = 12;
let tailBusy = false;
function fitTail(){
  if (tailBusy) return; tailBusy = true;
  const b = document.body, n = document.querySelector('nav'); b.style.paddingBottom = '';
  const over = document.documentElement.scrollHeight - innerHeight + 1;
  if (n && n.getClientRects().length) {
    const kids = [...main.children].filter(e => e.getClientRects().length), last = kids.length ? Math.max(...kids.map(e => e.getBoundingClientRect().bottom)) + scrollY : 0;
    const navTop = n.getBoundingClientRect().top;
    if (last + TAIL_GAP <= navTop) b.style.paddingBottom = Math.max(0, parseFloat(getComputedStyle(b).paddingBottom) - over).toFixed(2) + 'px';
  }
  requestAnimationFrame(() => { tailBusy = false; });
}
if (window.ResizeObserver) new ResizeObserver(() => fitTail()).observe(main);
addEventListener('resize', fitTail);
let freshTag = null;
const freshAsk = () => fetch('/sw.js', {method: 'HEAD', cache: 'no-store'}).then(r => r.ok ? r.headers.get('etag') : null).catch(() => null);
const freshBusy = () => sheet.classList.contains('open') || !!VED || !!IED || !!houseKeep || !!(document.activeElement && document.activeElement.matches('input, textarea, select, [contenteditable]'));
freshAsk().then(t => { freshTag = t; });
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || !freshTag) return;
  const t = await freshAsk(); if (t && t !== freshTag && !freshBusy()) location.reload();
});
let soldShut = false; try { soldShut = localStorage.getItem('lebs.soldshut') === '1'; } catch (e) {}
let soldAnims = [];
function soldFold(){
  const list = main.querySelector('.vlist.soldlist'), btn = main.querySelector('.soldtap'); if (!list) return;
  soldShut = !soldShut; try { localStorage.setItem('lebs.soldshut', soldShut ? '1' : '0'); } catch (e) {}
  if (btn) btn.setAttribute('aria-expanded', String(!soldShut));
  soldAnims.forEach(a => a.cancel()); soldAnims = [];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (still) { list.classList.toggle('shut', soldShut); const hd = main.querySelector('.sechead.soldh'); if (hd) hd.classList.toggle('shut', soldShut); if (!soldShut) fitPaint(list); return; }
  list.classList.remove('shut'); fitPaint(list);
  const head = main.querySelector('.sechead.soldh');
  if (head) head.classList.remove('shut');
  const gap = head ? parseFloat(getComputedStyle(head).marginBottom) || 0 : 0;
  const h = list.getBoundingClientRect().height, cards = [...list.children];
  const span = VEH_MS;
  list.style.overflow = 'clip';
  const fold = list.animate(soldShut ? [{height: h + 'px'}, {height: '0px'}] : [{height: '0px'}, {height: h + 'px'}], {duration: span, easing: VEH_EASE});
  soldAnims.push(fold);
  if (head && gap) soldAnims.push(head.animate(soldShut ? [{marginBottom: gap + 'px'}, {marginBottom: '0px'}] : [{marginBottom: '0px'}, {marginBottom: gap + 'px'}], {duration: span, easing: VEH_EASE}));
  if (soldShut) {
    const y0 = scrollY, endH = document.documentElement.scrollHeight - h - gap, y1 = endH <= innerHeight ? 0 : Math.min(y0, endH - innerHeight);
    if (y1 !== y0) { const step = () => { if (fold.playState !== 'running') return; const p = 1 - list.getBoundingClientRect().height / h; scrollTo(0, y0 + (y1 - y0) * p); requestAnimationFrame(step); }; requestAnimationFrame(step); fold.finished.then(() => scrollTo(0, y1)).catch(() => {}); }
  }
  for (const c of cards) soldAnims.push(c.animate(soldShut ? [{opacity: 1}, {opacity: 0}] : [{opacity: 0}, {opacity: 1}], {duration: span, easing: VEH_EASE, fill: 'both'}));
  fold.finished.then(() => {
    list.style.overflow = ''; list.classList.toggle('shut', soldShut); if (head) head.classList.toggle('shut', soldShut);
    soldAnims.forEach(a => a.cancel()); soldAnims = [];
  }).catch(() => {});
}
let dockFor = null;
function dockLink(){
  const h = document.documentElement, land = !ME && view === 'garage' && h.classList.contains('xapp'), on = land || (!ME && view === 'user' && !!uView);
  if (!on) { dockFor = null; h.classList.remove('dkwait', 'dkshow'); return; }
  const k = land ? '\u0000landing' : uView.name; if (dockFor === k && h.classList.contains('dkshow')) return;
  if (dockFor !== k) { dockFor = k; h.classList.remove('dkshow'); h.classList.add('dkwait'); dockRise(); }
  requestAnimationFrame(() => requestAnimationFrame(dockCheck));
}
const DOCK_EDGE = 5;
function dockRise(){
  const n = document.querySelector('nav'), h = document.documentElement; if (!n) return;
  const was = n.style.transition; n.style.transition = 'none'; h.style.setProperty('--dkt', '0px');
  const gap = innerHeight - n.getBoundingClientRect().bottom; h.style.setProperty('--dkt', Math.max(0, gap - DOCK_EDGE).toFixed(2) + 'px');
  n.getBoundingClientRect(); n.style.transition = was;
}
function dockCheck(){
  const h = document.documentElement; if (!h.classList.contains('dkwait') || h.classList.contains('dkshow')) return;
  if (view === 'user' && (!uView || uView.pending || (!uView.p && !uView.err))) return;
  const end = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
  if (end) h.classList.add('dkshow');
}
addEventListener('scroll', dockCheck, {passive: true}); addEventListener('resize', () => { if (document.documentElement.classList.contains('dkwait') && !document.documentElement.classList.contains('dkshow')) dockRise(); dockCheck(); });
const HEX_GAP = 12;
let hexCv = null;
function hexInk(el, txt){
  const cs = getComputedStyle(el); hexCv = hexCv || document.createElement('canvas'); const x = hexCv.getContext('2d');
  x.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; const m = x.measureText(txt);
  return {fa: m.fontBoundingBoxAscent, fd: m.fontBoundingBoxDescent, ia: m.actualBoundingBoxAscent, id: m.actualBoundingBoxDescent};
}
function hexPlace(t, h){
  h.classList.remove('wrap'); h.style.marginTop = '';
  if (!h.classList.contains('show') && !h.classList.contains('hold')) return;
  const r = document.createRange(); r.selectNodeContents(t); const first = r.getClientRects()[0];
  if (!first || h.getBoundingClientRect().top < first.bottom - 1) return;
  h.classList.add('wrap');
  const name = [...t.childNodes].filter(n => n !== h).map(n => n.textContent).join('');
  const lh = parseFloat(getComputedStyle(t).lineHeight), n = hexInk(t, name), k = hexInk(h, h.textContent);
  const nameBase = (lh - n.fa - n.fd) / 2 + n.fa;
  const hexInkTop = (lh - k.fa - k.fd) / 2 + k.fa - k.ia;
  h.style.marginTop = (nameBase + HEX_GAP - lh - hexInkTop).toFixed(2) + 'px';
}
function hexFit(){ const t = main.querySelector('.top.who .ttl'), h = t && t.querySelector('.uhex'); if (h && !t.style.height) hexPlace(t, h); }
function hexSlide(on){
  const t = main.querySelector('.top.who .ttl'), h = t && t.querySelector('.uhex'); if (!h) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  clearTimeout(t._hx); t.style.transition = ''; t.style.height = '';
  const a = t.getBoundingClientRect().height;
  h.classList.toggle('show', on); h.classList.remove('hold'); hexPlace(t, h);
  const b = t.getBoundingClientRect().height;
  if (!on) { h.classList.add('hold'); hexPlace(t, h); }
  if (still || Math.abs(a - b) < .5) { if (!on) t._hx = setTimeout(() => { h.classList.remove('hold'); hexPlace(t, h); }, still ? 0 : 500); return; }
  t.style.height = a + 'px'; t.getBoundingClientRect();
  t.style.transition = 'height .45s var(--ease)'; t.style.height = b + 'px';
  t._hx = setTimeout(() => { t.style.transition = ''; t.style.height = ''; if (!on) { h.classList.remove('hold'); hexPlace(t, h); } }, 500);
}
addEventListener('resize', hexFit);
function dpillFit(){
  const top = main.querySelector('.top.who'), a = top && top.querySelector('.dpill'), t = top && top.querySelector('.ttl'); if (!a || !t) return;
  top.classList.remove('dwrap'); a.style.marginTop = ''; a.style.marginLeft = ''; t.style.flexBasis = ''; top.style.removeProperty('--dpl');
  const h = t.querySelector('.uhex'), name = [...t.childNodes].filter(n => n !== h).map(n => n.textContent).join('');
  const cs = getComputedStyle(t); hexCv = hexCv || document.createElement('canvas'); const x = hexCv.getContext('2d'); x.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  if (!a.dataset.full) a.dataset.full = a.textContent; a.textContent = a.dataset.full;
  const need = x.measureText(name).width, fits = () => need <= a.getBoundingClientRect().left - parseFloat(getComputedStyle(top).columnGap || 10) - t.getBoundingClientRect().left + .5;
  if (fits()) return;
  a.textContent = 'visit site'; if (fits()) return;
  a.textContent = a.dataset.full;
  const dl = t.getBoundingClientRect().left - top.getBoundingClientRect().left; top.classList.add('dwrap'); a.style.marginLeft = dl.toFixed(2) + 'px'; top.style.setProperty('--dpl', dl.toFixed(2) + 'px');
  t.style.flexBasis = (top.clientWidth - dl).toFixed(2) + 'px';
  const wr = h && h.classList.contains('wrap') && (h.classList.contains('show') || h.classList.contains('hold')), el = wr ? h : t, txt = wr ? h.textContent : name;
  const lh = parseFloat(getComputedStyle(el).lineHeight), m = hexInk(el, txt), base = (lh - m.fa - m.fd) / 2 + m.fa;
  a.style.marginTop = (base + HEX_GAP - lh).toFixed(2) + 'px';
}
addEventListener('resize', dpillFit);
const sheetCtr = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
const sheetScrolly = () => { const left = sheet.scrollHeight - sheet.clientHeight - sheet.scrollTop;
  sheet.classList.toggle('scrolly', left > 1); sheet.style.setProperty('--sf', Math.max(0, Math.min(1, left / 48)).toFixed(3));
  sheet.classList.toggle('tfade', !!sheetBody.querySelector('.savebar')); sheet.style.setProperty('--spt', getComputedStyle(sheet).paddingTop); sheet.style.setProperty('--st', Math.max(0, Math.min(1, sheet.scrollTop / 48)).toFixed(3)); };
sheet.addEventListener('scroll', sheetScrolly, {passive: true});
if (window.ResizeObserver) { const ro = new ResizeObserver(sheetScrolly); ro.observe(sheet); ro.observe(sheetBody); }
const sheetName = () => { const h = sheetBody.querySelector('.sheet-h'), t = h && (h.querySelector(':scope > span') || h);
  if (t && t.id !== 'sheetTitle') { const o = document.getElementById('sheetTitle'); if (o) o.removeAttribute('id'); t.id = 'sheetTitle'; } };
new MutationObserver(sheetName).observe(sheetBody, {childList: true});
function sheetRole(on){ if (on) { sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-labelledby', 'sheetTitle'); } else for (const a of ['role', 'aria-modal', 'aria-labelledby']) sheet.removeAttribute(a); }
function openSheet(html, mount){
  { const t = $('#toast'); if (t.classList.contains('show')) { clearTimeout(toastT); t.style.transition = 'none'; t.classList.remove('show'); t.offsetHeight; t.style.transition = ''; } }
  sideClose(true);
  const inl = sheetInl; sheetInl = null;
  if (!inl && sheet.classList.contains('inl')) { document.querySelectorAll('.ighost').forEach(g => g.remove()); main.classList.remove('ghosted', 'inlmode', 'inlx', 'bodyoff'); main.style.minHeight = ''; inlBusy = false; }
  if (inl || sheet.classList.contains('inl')) inlReset();
  clearTimeout(closeSheet.t); sheetBody.innerHTML = html;
  if (inl) {
    sheet.style.transition = 'none'; sheet.classList.remove('center', 'open'); sheet.classList.add('inl'); sheetRole(false);
    Object.assign(sheet.style, {left: inl.left + 'px', top: inl.top + 'px', width: inl.width + 'px'}); sheet.offsetHeight; sheet.style.transition = '';
    { const gs = main.querySelector('.gbar .gsum'); sheet._top0 = inl.top; sheet._sy0 = scrollY; sheet._gap = gs ? sheet.getBoundingClientRect().top - gs.getBoundingClientRect().bottom : 0; }
    if (mount) mount(sheetBody);
    fitPlates(sheetBody); deskControls(sheetBody);
    inlMerge(inl); return;
  }
  sheetKeysOpen(sheet.classList.contains('open'));
  if (!sheet.classList.contains('open')) sheetAt = {y: scrollY, v: view};
  const sheetCenter = sheetCtr();
  if (!sheet.classList.contains('open') && sheet.classList.contains('center') !== sheetCenter) { sheet.style.transition = 'none'; sheet.classList.toggle('center', sheetCenter); sheet.offsetHeight; sheet.style.transition = ''; } else sheet.classList.toggle('center', sheetCenter);
  scrim.classList.toggle('ctr', sheetCenter);
  sheet.classList.add('open'); scrim.classList.add('open'); sheetRole(true);
  sheet.scrollTop = 0;
  if (mount) mount(sheetBody);
  fitPlates(sheetBody);
  deskControls(sheetBody);
  sheetScrolly();
  sheetKeysIn();
}
let sheetAt = null;
function closeSheet(){
  if (sheet.classList.contains('inl')) {
    sideClose(); dClose();
    if (document.activeElement && sheet.contains(document.activeElement)) document.activeElement.blur();
    inlSplit();
    if (sheetOnClose) { const f = sheetOnClose; sheetOnClose = null; f(); }
    return;
  }
  sideClose();
  sheet.classList.remove('open'); scrim.classList.remove('open'); sheetRole(false);
  { const at = sheetAt; sheetAt = null; if (at) { const back = () => { if (view === at.v && Math.abs(scrollY - at.y) > 1) scrollTo(0, at.y); }; requestAnimationFrame(back); [120, 350].forEach(ms => setTimeout(back, ms)); } }
  clearTimeout(closeSheet.t); closeSheet.t = setTimeout(() => { if (!sheet.classList.contains('open')) sheetBody.innerHTML = ''; }, sheet.classList.contains('center') ? 480 : 260);
  dClose();
  if (sheetOnClose) { const f = sheetOnClose; sheetOnClose = null; f(); }
  if (document.activeElement && sheet.contains(document.activeElement)) document.activeElement.blur();
  sheetKeysOut();
}
scrim.onclick = closeSheet;
document.addEventListener('keydown', e => { if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing || !scrim.classList.contains('open')) return; e.preventDefault(); closeSheet(); });
const sheetHolds = () => sheet.classList.contains('open') && sheet.classList.contains('center');
addEventListener('wheel', e => {
  if (!sheetHolds() || e.ctrlKey) return;
  const root = e.target.closest && (e.target.closest('.dpop') || e.target.closest('#sheet') || e.target.closest('#side') || e.target.closest('#sidel'));
  for (let el = root ? e.target : null; el; el = el === root ? null : el.parentElement) {
    if (el.scrollHeight <= el.clientHeight + 1 || !/auto|scroll/.test(getComputedStyle(el).overflowY)) continue;
    if (e.deltaY < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1) return;
  }
  e.preventDefault();
}, {passive: false, capture: true});
addEventListener('keydown', e => {
  if (!sheetHolds() || !['PageUp', 'PageDown', 'Home', 'End', ' ', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
  if (e.target === document.body || e.target === document.documentElement) e.preventDefault();
});
if (window.visualViewport) {
  const kbf = document.getElementById('kbfill');
  const fit = () => { const vv = visualViewport, kb = Math.max(0, innerHeight - vv.height - vv.offsetTop); sheet.style.bottom = sheet.classList.contains('inl') ? '' : kb + 'px'; kbf.style.height = sheet.classList.contains('inl') ? '0px' : kb + 'px'; };
  visualViewport.addEventListener('resize', fit); visualViewport.addEventListener('scroll', fit);
}

function parseAmt(s){
  s = String(s || '').replace(/[$,\s]/g, '');
  if (!/^(\d+\.?\d*|\.\d+)$/.test(s)) return null;
  const n = parseFloat(s);
  return n > 0 ? Math.round(n * 100) : null;
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act],[data-view]'); if (!el || sheet.contains(el)) return;
  if (typeof extraClick === 'function' && extraClick(el)) return;
  if (el.dataset.view) {
    if (el.dataset.view !== view && VED && VED.node && VED.node._held && VED.node._held()) { VED.node._heldAsk().then(y => { if (y) el.click(); }); return; }
    if (el.classList.contains('tab') && !ME && el.dataset.view !== view && (el.dataset.view === 'search' || el.dataset.view === 'garage') && (view === 'search' || view === 'garage')) { pgFade = true; setTimeout(() => { pgFade = false; }, 0); }
    if (el.classList.contains('tab') && el.dataset.view === 'garage' && view === 'garage' && !ME) return;
    if (el.classList.contains('tab') && searchTab(el.dataset.view)) return;
    view = el.dataset.view; delMode = false;
    if (view === 'admin') { A = null; AN = null; }
    render(); scrollTo(0, 0); if (view === 'search' && el.classList.contains('tab')) sqOpenOut(); return;
  }
  const act = el.dataset.act, t = todayISO();
  if (act === 'addpart' || act === 'editpart') {
    const v = findVeh(el.dataset.car);
    if (v && view === 'garage' && VEH_WIP && !(ME && ME.kind === 'dealer')) iedOpen(v.id, act === 'editpart' ? el.dataset.p : null);
    else if (v) partSheet(v.id, v.name, act === 'editpart' ? v.parts.find(p => p.id === el.dataset.p) : null);
  }
  else if (act === 'addveh') vehSheet(null);
  else if (act === 'vdel') delTap(el);
  else if (act === 'editveh') { const v = findVeh(el.dataset.car); if (v) { if (VEH_WIP) vedOpen(v); else vehSheet(v); } }
  else if (act === 'veddone') { const b = VED && VED.node.querySelector('#ok'); if (b) b.click(); }
  else if (act === 'soldtap') soldFold();
  else if (act === 'again') agGo(el.dataset.car, el.dataset.k || '');
  else if (act === 'sorttog') toggleSort();
  else if (act === 'urow') uRowSet(el.dataset.k);
  else if (act === 'usort') { const k = el.dataset.k; uSort = k === 'custom' ? null : !uSort || uSort.by !== k ? {by: k, asc: false} : {by: k, asc: !uSort.asc}; render(); }
  else if (act === 'ufilt') { const k = el.dataset.k || ''; uCntFade = k !== uFilt; uFilt = k; render(); uCntFade = false; }
  else if (act === 'gsort') {
    const k = el.dataset.k, g = S.meta.gsort || {}, was = dragMode();
    S.meta.gsort = k === 'custom' ? null : g.by !== k ? {by: k, asc: false} : {by: k, asc: !g.asc}; persist(); render();
    const lists = main.querySelectorAll('.vlist');
    if (was !== dragMode()) { lists.forEach(list => list.classList.toggle('dragmode', was)); dragShift(lists, dragMode()); }
    if (dragMode()) collapseForDrag();
  }
  else if (act === 'widetog') { const wide = !ME.wide; el.classList.toggle('on', wide); ME = Object.assign({}, ME, {wide}); applyWide();
    setProfile({wide}, '', true).then(ok => { if (!ok) { ME = Object.assign({}, ME, {wide: !wide}); applyWide(); render(); } }); }
  else if (act === 'acctog') { const plain = !ME.plain; el.classList.toggle('on', !plain); ME = Object.assign({}, ME, {plain}); applyAccent();
    setProfile({plain}, '', true).then(ok => { if (!ok) { ME = Object.assign({}, ME, {plain: !plain}); applyAccent(); render(); } }); }
  else if (act === 'ptog' && el.classList.contains('locked')) toast('private already hides everything');
  else if (act === 'ptog' && el.dataset.p === 'private') privTog(el);
  else if (act === 'ptog') { const p = el.dataset.p, on = !ME[p], w = {hide_prices: 'prices', hide_owned: 'time owned', hide_items: 'items', hide_plates: 'plates', hide_sold: 'sold vehicles'}[p] || 'that'; el.classList.toggle('on');
    ME = Object.assign({}, ME, {[p]: on}); hintFlip(document.getElementById('privhint'), privHint(false));
    setProfile({[p]: on}, w + (on ? ' hidden' : ' showing'), true).then(ok => { if (!ok) { ME = Object.assign({}, ME, {[p]: !on}); render(); } }); }
  else if (act === 'plate') { const v = findVeh(el.dataset.car); if (v) { if (el.closest('.dplrow')) dplOpen = ''; if (el.classList.contains('hid')) plateHide(v, el, false); else plateSheet(v); } }
  else if (act === 'pw') pwSheet();
  else if (act === 'export') garageExport();
  else if (act === 'csvimp') csvImport();
  else if (act === 'devices') devSheet();
  else if (act === 'reckey') cryRecShow();
  else if (act === 'unl') { if (CRY.st === 'lost') cryRecoverSheet(); else crySheet('unlock'); }
  else if (act === 'emedit') emailEdit(el);
  else if (typeof extraAct === 'function' && extraAct(act, el)) {}
  else if (act === 'bgset') { const c = el.dataset.c; document.querySelectorAll('.bgopt').forEach(b => { b.classList.toggle('on', b === el); b.setAttribute('aria-pressed', b === el); }); adminDo('admin/site', {bg: c}).then(j => { if (j) { setSite(j.site); } }); }
  else if (act === 'cnset') { const c = el.dataset.c; el.parentElement.querySelectorAll('.bgopt').forEach(b => { b.classList.toggle('on', b === el); b.setAttribute('aria-pressed', b === el); }); adminDo('admin/site', {corners: c}).then(j => { if (j) { setSite(j.site); if (A) A.site = j.site; } }); }
  else if (act === 'hpwhen') { const cars = hpCars(), car = cars[HP.sel], w = el.dataset.w; if (car && car.w !== w) {
      if (w !== 'rotation' && w !== 'slot 3') cars.forEach(c => { if (c !== car && c.w === w) c.w = 'rotation'; });
      car.w = w; hpSave(); render(); } }
  else if (act === 'hpcx') { const k = +el.dataset.k; HP.cx = HP.cx === k ? -1 : k; render(); }
  else if (act === 'hpsx') { const k = +el.dataset.k; HP.sx = HP.sx === k ? -1 : k; render(); }
  else if (act === 'hpsadd') { const car = hpCars()[HP.sel], g = main._hpsGet; if (car && g) { const hx = g(), nm = g.pts() || (ptsAll().find(x => x[1] === hx) || [])[0], box = main.querySelector('#hps'); if (!hx) { box && box.classList.add('bad'); }
    else { const l = Array.isArray(car.s) ? car.s : (car.s = []); if (!Array.isArray(car.so) || car.so.length !== l.length) car.so = l.map(() => null); const sn = hpWord(g, nm); if (!l.some(x => x[1] === hx && x[0] === (sn || hx))) { l.push([sn || hx, hx, '']); car.so.push(null); } if (nm) (HP.over = HP.over || []).push(['e', nm, hx]); hpSave(); render(); } } }
  else if (act === 'hpsdel') { const car = hpCars()[HP.sel]; if (car && Array.isArray(car.s)) { const k = +el.dataset.k; car.s.splice(k, 1); if (Array.isArray(car.so)) car.so.splice(k, 1); if (!car.s.length) { delete car.s; delete car.so; } HP.sx = -1; hpSave(); render(); } }
  else if (act === 'hptadd') { const car = hpCars()[HP.sel]; if (car) { const t = car.t = {...HC_T0, ...(car.t || {})}; t.items = (Array.isArray(t.items) ? t.items : []).concat([{n: '', s: [], p: 0}]); hpSave(); render(); const b = main.querySelectorAll('.hcf[data-f="in"]'); if (b.length) b[b.length - 1].focus(); } }
  else if (act === 'hptdel') { const car = hpCars()[HP.sel]; if (car && car.t && Array.isArray(car.t.items)) { car.t.items.splice(+el.dataset.k, 1); hpSave(); render(); } }
  else if (act === 'hpnew') hpSheet(null);
  else if (act === 'hpmerge') hpMerge();
  else if (act === 'theme') themePick(el.dataset.t);
  else if (act === 'hpprog') { const car = hpCars()[HP.sel], k = +el.dataset.k; if (car) { hpOwn(car); const x = car.c[k]; if (x) { const w = progFor(hpName(car), 'paint'), was = x[0], bare = progStrip(was, car.n), now = progSplit(was, car.n)[0] === w ? bare : w + ' ' + bare;
      x[0] = now; [car.s, car.i].forEach(l => { if (Array.isArray(l)) l.forEach(y => { if (y[2] === was) y[2] = now; }); });
      hpSave(); render(); } } }
  else if (act === 'hpjump') { const r = main.querySelector('.hpc .ar'); if (r) r.scrollIntoView({block: 'start'}); }
  else if (act === 'hpsel') { const i = +el.dataset.i; if (i === HP.sel) { hpSheet(i); return; } HP.sel = i; HP.cx = HP.sx = -1; HP.open = {}; render(); }
  else if (act === 'hplist') { const car = hpCars()[HP.sel]; if (car && car.c === 'pts') { car.c = Array.isArray(car.b) ? car.b : []; delete car.m; delete car.b; if (car.ob) { car.o = car.ob; delete car.ob; } hpSave(); render(); } }
  else if (act === 'hpmore') { HP.open[el.dataset.k] = true; render(); const f = main.querySelector(el.dataset.k === 's' ? '#hps .hexin' : '#hpi .hexin'); if (f) f.focus(); }
  else if (act === 'hpplate') { const car = hpCars()[HP.sel]; if (car) { const st = el.dataset.st, l = el.dataset.l, k = car.p.findIndex(x => x[0] === st && x[1] === l); if (k < 0) car.p.push([st, l]); else car.p.splice(k, 1); hpSave(); render(); } }
  else if (act === 'hpplx') { const car = hpCars()[HP.sel]; if (car) { car.p.splice(+el.dataset.k, 1); hpSave(); render(); } }
  else if (act === 'hpdel') { const car = hpCars()[HP.sel]; if (car) { hpOwn(car); HP.cx = -1; car.c.splice(+el.dataset.k, 1); car.o.splice(+el.dataset.k, 1); hpSave(); render(); } }
  else if (act === 'hpidel') { const car = hpCars()[HP.sel]; if (car && Array.isArray(car.i)) { const k = +el.dataset.k; car.i.splice(k, 1); if (Array.isArray(car.io)) car.io.splice(k, 1); if (!car.i.length) { delete car.i; delete car.io; } hpSave(); render(); } }
  else if (act === 'hpiadd') { const car = hpCars()[HP.sel], g = main._hpiGet; if (car && g) { const hx = g(), nm = g.pts() || (intAll().find(x => x[1] === hx) || [])[0], box = main.querySelector('#hpi'); if (!hx) { box && box.classList.add('bad'); }
    else { const l = Array.isArray(car.i) ? car.i : (car.i = []); if (!Array.isArray(car.io) || car.io.length !== l.length) car.io = l.map(() => null); const sn = hpWord(g, nm); if (!l.some(x => x[1] === hx && x[0] === (sn || hx))) { l.push([sn || hx, hx]); car.io.push(null); } if (nm) (HP.over = HP.over || []).push(['i', nm, hx]); hpSave(); render(); } } }
  else if (act === 'hppts') {
    const car = hpCars()[HP.sel]; if (car && car.c !== 'pts') {
      if (!car.m) { car.b = car.c; if (car.o) car.ob = car.o; } delete car.o;
      car.c = 'pts'; car.m = 'pts'; HP.cx = -1; hpSave(); render();
    }
  }
  else if (act === 'hpadd') { const car = hpCars()[HP.sel], g = main._hpGet; if (car && g) { const hx = g(), nm = g.pts() || (ptsAll().find(x => x[1] === hx) || [])[0]; const box = main.querySelector('#hpp'); if (!hx || noColor(car.n, nm)) { box && box.classList.add('bad'); } else { hpOwn(car); const sn = hpWord(g, nm); if (!car.c.some(x => x[1] === hx && x[0] === (sn || hx))) { car.c.push([sn || hx, hx]); car.o.push(null); } if (nm) (HP.over = HP.over || []).push(['e', nm, hx]);
      hpSave(); render(); } } }
  else if (act === 'plk') {
    const k = el.dataset.k, bike = OPT_IN.includes(k), f = bike ? 'onplates' : 'noplates', cur = (SITE[f] || []).slice(), has = cur.includes(k), next = has ? cur.filter(x => x !== k) : cur.concat(k), nowOn = bike ? !has : has;
    el.classList.toggle('on', nowOn); el.setAttribute('aria-checked', nowOn);
    const c = document.getElementById('plcount'); if (c) c.textContent = plateCount(Object.assign({}, SITE, {[f]: next}));
    api('admin/site', {[f]: next}).catch(() => ({ok: false, error: NO_REACH})).then(j => { if (j.ok) { if (A) A.site = j.site; setSite(j.site); } else { toast(j.error || 'didn’t work'); el.classList.toggle('on', !nowOn); el.setAttribute('aria-checked', !nowOn); if (c) c.textContent = plateCount(); } });
  }
  else if (act === 'nshow') { aNames = !aNames; render(); }
  else if (act === 'sgshow') { aSug.open = !aSug.open; sugDraw(); const b = main.querySelector('[data-act=sgshow]'); if (b && KEYS) b.focus(); }
  else if (act === 'sgcheck') sugCheck();
  else if (act === 'sgok' || act === 'sgno') sugDo(el.closest('.sg'), act === 'sgok');
  else if (act === 'sgedit' || act === 'sgcancel') { const k = el.closest('.sg').dataset.k; aSug.edit = act === 'sgedit' ? k : ''; sugDraw(); if (act === 'sgedit') { const i = [...main.querySelectorAll('.sg')].find(x => x.dataset.k === k); if (i && DESK()) i.querySelector('.sgn').focus(); } }
  else if (act === 'cadd') { const n = el.dataset.n, box = el.parentElement.querySelector('.icol'), hx = aColHex(box.querySelector('.achex').value); if (!hx) { box.classList.add('bad'); box.querySelector('.achex').focus(); return; }
    const sc = siteColors(); adminDo('admin/site', {colors: {e: sc.e.filter(x => x[0] !== n).concat([[n, hx]]), i: sc.i}}).then(j => { if (j && j.site) setSite(j.site); const q = main.querySelector('#acq'), r = main.querySelector('.acres'); if (q && r) { q.value = aColQ; r.innerHTML = aColHTML(aColQ); } }); }
  else if (act === 'cdel') { const l = el.dataset.l, n = el.dataset.n, mk = el.dataset.mk || ''; askSheet({title: 'take “' + n + '” off the color lists?', text: (mk ? 'only ' + mk + '’s “' + n + '” goes. ' : '') + 'cars already saved with it keep their color.', yes: 'remove ' + n}).then(y => { if (y) adminDo('admin/site', {dcolordel: {l, n, mk, builtin: !!el.dataset.b}}).then(j => { if (j && j.site) setSite(j.site); const q = main.querySelector('#acq'), r = main.querySelector('.acres'); if (q && r) { q.value = aColQ; r.innerHTML = aColHTML(aColQ); } }); }); }
  else if (act === 'shadowtog') { const on = !(A && A.site && A.site.shadows !== false); el.classList.toggle('on', on); adminDo('admin/site', {shadows: on}).then(j => { if (j) { setSite(j.site); } }); }
  else if (act === 'bver') { el.classList.toggle('show'); }
  else if (act === 'dplate') { e.preventDefault(); const k = el.dataset.k; dplOpen = dplOpen === k ? '' : k;
    document.querySelectorAll('.dplrow').forEach(r => { const on = r.dataset.k === dplOpen; r.style.maxHeight = on ? r.scrollHeight + 'px' : ''; r.classList.toggle('open', on);
      const c = r.closest('.veh'), cur = c && c.querySelector('.dplcur'), mid = c && c.querySelector('.vhead > .vmid'); if (!cur) return;
      let fits = false; if (on && mid) { const tw = document.createTreeWalker(mid, NodeFilter.SHOW_TEXT), rg = document.createRange(); let end = 0;
        for (let n = tw.nextNode(); n; n = tw.nextNode()) { if (!n.nodeValue.trim()) continue; rg.selectNodeContents(n); for (const q of rg.getClientRects()) if (q.width > 0 && q.right > end) end = q.right; } fits = cur.getBoundingClientRect().left - end >= 16; }
      cur.classList.toggle('on', on && fits); }); }
  else if (act === 'dpldel') { if (el.onclick) return;
    armDelete(el, 'location goes too', () => dplSoft(el, () => gOp({kind: 'vehicle', id: el.dataset.car, fields: {plate: '', state: '', plate_style: '', reg_tag: null}})), 'confirm remove'); el.onclick(); }
  else if (act === 'dplset' && view === 'garage') { const v = findVeh(el.dataset.car), st = el.dataset.st; if (v && v.state !== st) dplSoft(el, () => gOp({kind: 'vehicle', id: v.id, fields: {state: st}})); else { dplOpen = ''; render(); } }
  else if (act === 'dplset') { const id = el.dataset.car, st = el.dataset.st, v = uView && uView.p && [...(uView.p.vehicles || []), ...(uView.p.skipped || [])].find(x => x.id === id); if (!v || v.state === st) { dplOpen = ''; render(); return; }
    dplSoft(el, () => { render(); if (typeof dealerAdminState === 'function') dealerAdminState(id, st, v); }); }
  else if (typeof dealerAdminAct === 'function' && dealerAdminAct(act, el)) {}
  else if (act === 'dfix') { const x = uView && uView.p && (uView.p.skipped || []).find(q => q.id === el.dataset.car); if (x) dlrFix(x); }
  else if (act === 'cfp') { const k = el.dataset.k; cfpOn[k] = !cfpOn[k]; el.classList.toggle('on', cfpOn[k]); }
  else if (act === 'agetog') { const k = el.dataset.k, on = !ageDates[k]; ageDates[k] = on; const s = el.closest('.veh'); if (s) s.classList.toggle('dates', on); }
  else if (act === 'sclr') {
    const q = document.getElementById('sq'), f = document.getElementById('sf');
    if (q) q.value = ''; sq = '';
    if (sRes || sTop) clearSearch(true);
    if (f) { f.classList.toggle('filled', sTop); f.classList.remove('star'); }
    if (q) q.focus({preventScroll: true});
  }
  else if (act === 'animtog') { const on = A && A.site && A.site.cardanim === false; el.classList.toggle('on', on); adminDo('admin/site', {cardanim: on}, SW_MS).then(j => { if (j) { setSite(j.site); } }); }
  else if (act === 'pcolor') toggleColor();
  else if (act === 'pcinfo') { const card = el.closest('.pcard'), x = card && card.querySelector('.pcx'), n = card && card.querySelector('.pcnote'); if (!n) return;
    const on = el.getAttribute('aria-expanded') !== 'true'; el.setAttribute('aria-expanded', on); x.style.maxHeight = 'none';
    clearTimeout(n._pt); const d = on ? pcNoteLift(card, n) : (parseFloat(n.style.marginTop) || 0) * -1;
    if (on) { n.style.transition = 'none'; n.style.marginTop = -d + 'px'; n.style.maxHeight = d + 'px'; n.getBoundingClientRect(); n.style.transition = ''; n.style.maxHeight = n.scrollHeight + 'px'; }
    else { n.style.maxHeight = n.scrollHeight + 'px'; n.getBoundingClientRect(); n.style.maxHeight = d + 'px'; n._pt = setTimeout(() => { n.style.transition = 'none'; n.style.marginTop = ''; n.style.maxHeight = ''; n.getBoundingClientRect(); n.style.transition = ''; }, 300); }
    n.classList.toggle('on', on); }
  else if (act === 'pcclear') { const i = document.getElementById('pcx'); if (i) { i.value = ''; colorInput(i); i.focus(); } }
  else if (act === 'pcsave') saveColor();
  else if (act === 'user') { uFrom = ''; openUser(el.dataset.u); }
  else if (act === 'ppl') pplTog(el);
  else if (act === 'acsv') csvFor(el.dataset.u);
  else if (act === 'auser') { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); uFrom = 'admin'; view = 'search'; openUser(el.dataset.u); }
  else if (act === 'logout') logout();
  else if (act === 'delacct') delAcctSheet();
  else if (act === 'inv') {
    const rn = (document.getElementById('irn').value || '').trim().toLowerCase();
    (async () => { if (rn) { const r = await api('admin/names', {name: rn, kind: 'reserved'}).catch(() => ({ok: false, error: NO_REACH})); if (!r.ok) { toast(r.error || 'didn’t work'); return; } } invNew({reserved_name: rn}); })();
  }
  else if (act === 'ginv') {
    const n = parseInt((document.getElementById('imax').value || '').trim(), 10);
    if (!(n >= 2 && n <= 1000)) { const w = document.getElementById('imax'); w.closest('.atw').classList.add('bad'); w.focus(); return; }
    invNew({max_uses: n});
  }
  else if (act === 'icopy') { const link = location.origin + location.pathname.replace(/[^/]*$/, '') + '?invite=' + el.dataset.c; copyText(link).then(() => cpSay(el, 'copy link'), () => secretSheet('invite link', link, '')); }
  else if (act === 'idel') invDelTap(el);
  else if (act === 'nadd') { const n = (document.getElementById('nn').value || '').trim().toLowerCase(); if (n) adminDo('admin/names', {name: n, kind: el.dataset.k}); }
  else if (act === 'ndel') { const n = el.dataset.n; askSheet({title: 'take @' + n + ' off the list?', text: 'anyone could sign up with it after this.', yes: 'remove @' + n}).then(y => { if (y) adminDo('admin/names', {name: n, remove: true}); }); }
  else if (act === 'deluser') delUserTap(el);
  else if (act === 'pweye') { const i = el.parentElement.querySelector('input'), show = i.type === 'password'; i.type = show ? 'text' : 'password'; el.innerHTML = EYE_SVG(show); el.setAttribute('aria-label', show ? 'hide password' : 'show password'); if (el.dataset.f) i.focus({preventScroll: true}); }
  else if (act === 'forgotpw') {
    const M = `<a href="mailto:${SITE_ID.contact}?subject=forgot%20password">${SITE_ID.contact}</a>`;
    const p = document.createElement('p'); p.className = 'linkbtn fpw'; p.innerHTML = `email ${M} your username`;
    p.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;display:inline-block;width:auto'; el.parentNode.appendChild(p);
    const room = el.parentNode.clientWidth - parseFloat(getComputedStyle(el.parentNode).paddingLeft) - parseFloat(getComputedStyle(el.parentNode).paddingRight);
    for (const t of [`email ${M} for recovery`, `email ${M}`]) { if (p.getBoundingClientRect().width <= room) break; p.innerHTML = t; }
    p.style.cssText = ''; p.remove(); el.removeAttribute('data-act');
    el.style.opacity = 0; setTimeout(() => { el.replaceWith(p); p.classList.add('in'); }, 250);
  }
  else if (act === 'wldel') wlDelTap(el);
  else if (act === 'fbdel') fbDelTap(el);
  else if (act === 'prdel') prDelTap(el);
  else if (act === 'feedback') feedbackSheet();
  else if (act === 'dlrset') dealerSheet();
  else if (act === 'ivmake' || (act === 'ivcode' && isAdmin())) {
    const row = el.closest('.row'); if (row.dataset.busy) return;
    const old = row.querySelector('.ivcode:not(.ivgen)');
    if (old && isAdmin() && !old.classList.contains('ok')) { ivOk(old, true); return; }
    if (old) { if (!isAdmin()) return; row.dataset.busy = '1'; cancelAnimationFrame(old._raf); clearTimeout(old._ok); old.classList.add('out'); row.querySelectorAll('.ivcp, .ivx').forEach(cw => { cw.classList.remove('in'); cw.classList.add('out'); setTimeout(() => cw.remove(), 150); });
      setTimeout(() => { old.remove(); delete row.dataset.busy; row.insertAdjacentHTML('beforeend', IV_GEN); row.querySelector('.ivgen').classList.add('in'); }, 200); return; }
    row.dataset.busy = '1';
    const room = bt => { bt.insertAdjacentHTML('beforebegin', IV_CP); bt.previousElementSibling.style.visibility = 'hidden'; };
    const sym = bt => { const cp = bt.isConnected && row.querySelector('.ivx'); if (!cp) return; cp.style.visibility = ''; cp.classList.add('in'); };
    const play = code => {
      const gen = row.querySelector('.ivgen');
      if (gen) {
        const w0 = gen.getBoundingClientRect().width + 'px'; gen.style.width = w0; gen.querySelector('svg').style.opacity = '0';
        setTimeout(() => {
          gen.classList.remove('ivgen', 'in'); gen.classList.add('mono'); gen.dataset.act = 'ivcode'; gen.setAttribute('aria-label', isAdmin() ? 'hide' : 'copy your invite link');
          const t = document.createElement('span'); t.className = 'ivt'; gen.replaceChildren(t); room(gen);
          t.textContent = code; gen.style.transition = 'none'; gen.style.width = ''; const w = gen.getBoundingClientRect().width; t.textContent = ''; gen.style.width = w0; gen.offsetWidth; gen.style.transition = ''; gen.style.width = w + 'px';
          let i = 0;
          const tick = () => { if (!gen.isConnected) return;
            t.textContent = code.slice(0, ++i);
            if (i < code.length) setTimeout(tick, INV_TYPE); else { gen.style.width = ''; delete row.dataset.busy; sym(gen); } };
          setTimeout(tick, 250);
        }, 150);
        return;
      }
      const bt = document.createElement('button'); bt.className = 'ivcode mono in'; bt.dataset.act = 'ivcode'; bt.setAttribute('aria-label', isAdmin() ? 'hide' : 'copy your invite link');
      const t = document.createElement('span'); t.className = 'ivt'; t.textContent = code; bt.appendChild(t); row.appendChild(bt); room(bt);
      const r0 = bt.getBoundingClientRect(); bt.style.width = r0.width + 'px'; bt.style.height = r0.height + 'px'; t.textContent = '';
      let i = 0;
      const tick = () => { if (!bt.isConnected) return;
        t.textContent = code.slice(0, ++i);
        if (i < code.length) setTimeout(tick, INV_TYPE); else { bt.style.width = bt.style.height = ''; delete row.dataset.busy; sym(bt); } };
      setTimeout(tick, 250);
    };
    if (isAdmin()) { play(Array.from({length: 16}, () => '0123456789abcdef'[Math.random() * 16 | 0]).join('')); return; }
    api('myinvite', {}).then(j => { if (!j.ok) { delete row.dataset.busy; toast(j.error || 'couldn’t make a code'); return; }
      ME.invite = j.invite; S.meta.me = ME; persist(); row.removeAttribute('data-act'); row.classList.remove('tap');
      play(j.invite.code); if (j.invite.frozen) row.querySelector('.ivcode').classList.add('off'); },
      () => { delete row.dataset.busy; toast(NO_REACH); });
  }
  else if (act === 'ivcode') {
    if (!ME.invite || el.closest('.row').dataset.busy) return;
    const bub = el.closest('.row').querySelector('.ivcode') || el;
    if (ME.invite.frozen) { toast('your invite code is paused for now'); return; }
    const u = location.origin + '/?invite=' + ME.invite.code;
    const done = () => { ivOk(bub, true); clearTimeout(bub._ok); bub._ok = setTimeout(() => ivOk(bub, false), 2500); };
    copyText(u).then(done, () => toast('couldn’t copy. your code is ' + ME.invite.code));
  }
  else if (act === 'ivfreeze') { const on = el.dataset.on !== '1'; api('admin/invitefreeze', {username: el.dataset.u, on}).then(j => { if (!j.ok) { toast(j.error || 'couldn’t change it'); return; } loadAdmin(); }); }
  else if (act === 'dealer' || act === 'verify' || act === 'sample') { const u = el.dataset.u, on = !el.classList.contains('on'), x = A && A.users.find(y => y.username === u), k = act === 'dealer' ? 'kind' : act === 'sample' ? 'sample' : 'verified', was = x ? x[k] : null, mine = act !== 'dealer' && ME && ME.username === u;
    if (x) { x[k] = act === 'dealer' ? (on ? 'dealer' : null) : on; if (mine) ME[k] = on; render(); }
    adminDo('admin/' + act, {username: u, on}).then(j => { if (!j && x) { x[k] = was; if (mine) ME[k] = !!was; render(); } }); }
  else if (act === 'mhex') { myHex = !myHex; hexSlide(myHex); }
  else if (act === 'uhex') { if (uView) uView.hex = !uView.hex; hexSlide(!!(uView && uView.hex)); dpillFit(); const hd = main.querySelector('header.top.who'); if (hd) hd.classList.toggle('hexon', !!(uView && uView.hex)); }
  else if (act === 'bdl') location.href = '/api/backup?d=' + todayISO();
  else if (act === 'benc') (A && A.backup && A.backup.kid ? askSheet({title: 'make a new encryption key?', text: 'new backups are locked with the new key. the key you have now is still needed to open the backups already made with it, so keep it until those are older than 30 days.', secret: 'admin code', yes: 'make a new key'}).then(async c => c && (await adminDo('admin/backuppub', {check: true, code: c})) ? c : false) : Promise.resolve(true)).then(y => { if (y) bkSetup(y === true ? '' : y); });
  else if (act === 'bkey') (A && A.backup && A.backup.key ? askSheet({title: 'make a new download key?', text: 'the old one stops working, so the nightly script on your computer needs the new one.', yes: 'make a new key'}) : Promise.resolve(true)).then(y => {
    if (y) adminDo('admin/backupkey', {}).then(j => { if (j) secretSheet('download key', j.key, 'shown once. it lets your computer download the nightly copies: paste it into the backup installer, and keep it private.'); }); });
  else if (act === 'loginlink') { const u = el.dataset.u; adminCoded('admin/loginlink', {username: u}).then(j => { if (j) secretSheet('login link for @' + u, location.origin + '/?login=' + j.token, 'works once, for 7 days. send it to them, and don’t open it yourself.'); }); }
  else if (act === 'reset') { const u = el.dataset.u; askSheet({title: 'reset @' + u + '’s password?', text: 'they’ll be logged out everywhere, and you’ll get a temporary password to send them. their vin, title numbers, registration dates and private sold prices stay locked until they enter their recovery key; without it, those four are gone.', yes: 'reset password', danger: true}).then(y => { if (y) adminCoded('admin/reset', {username: u}).then(j => { if (j) secretSheet('temporary password for @' + u, j.temp, 'send it to them, then they can change it from their profile.'); }); }); }
  else if (act === 'veh') { const c = el.closest('.card.veh'); if (VED && !VED.closing && c && c.classList.contains('ved')) vedDone(true); else toggleVeh(el); }
  else if (act === 'copy' && e.target.closest('.vmask')) { const m = e.target.closest('.vmask'), on = !m.classList.contains('shown'); m.classList.toggle('shown', on); if (on) m.textContent = m.dataset.full; else m.innerHTML = starsHTML(m.dataset.full.length); m.setAttribute('aria-label', (m.getAttribute('aria-label') || '').replace(/ (hidden|showing)\. press to (show|hide)$/, on ? ' showing. press to hide' : ' hidden. press to show')); }
  else if (act === 'copy') { if (el.classList.contains('ok')) return;
    const v = el.dataset.v; copyText(v).then(() => vrowOk(el), () => toast('couldn’t copy')); }
});
document.addEventListener('keydown', e => {
  if ((e.key !== 'Enter' && e.key !== ' ') || e.defaultPrevented || e.isComposing) return;
  const t = e.target; if (!t || !t.matches || !t.matches(':is([data-act], [data-view]):is([role="button"], li[tabindex]):not(button)')) return;
  const pl = kbPlace(t); e.preventDefault(); t.click();
  if (!t.isConnected && (!document.activeElement || document.activeElement === document.body)) { const n = kbAgain(pl); if (n) n.focus({preventScroll: true}); }
});
main.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.id === 'authf') doAuth(); else if (e.target.id === 'wlf') waitlistSend(); else if (e.target.id === 'sf') doSearch();
});
main.addEventListener('change', e => {
  if (typeof extraInput === 'function' && extraInput(e.target, true)) return;
  if (e.target.classList.contains('hcsw')) { const car = hpCars()[HP.sel], x = car && car.s && car.s[+e.target.dataset.k]; if (x) { x[2] = e.target.value; hpSave(); render(); } return; }
  if (e.target.classList.contains('hcf') && e.target.dataset.f === 'since') { hpFieldInput(e.target); return; }
  if (e.target.classList.contains('hcyx')) { const k = e.target.dataset.k; setTimeout(() => hpYearCheck(k), 0); return; }
  if (e.target.id === 'pcol') { const c = snap(e.target.value); if (c && c !== ME.color) setProfile({color: c}, 'color is now ' + c); }
});
main.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('achex')) { e.preventDefault(); const w = e.target.closest('.acadd, .sg'), b = w && w.querySelector('[data-act=cadd], [data-act=sgok]'); if (b) b.click(); } });
main.addEventListener('input', e => { if (e.target.classList && e.target.classList.contains('sgn')) { e.target.parentElement.classList.remove('bad'); return; }
  if (e.target.classList && e.target.classList.contains('achex')) { const box = e.target.closest('.icol'), hx = aColHex(e.target.value), d = box.querySelector('.pdot'); box.classList.remove('bad'); d.classList.toggle('icol0', !hx); d.style.background = hx; return; }
  if (e.target.id === 'acq') { aColQ = e.target.value; const r = main.querySelector('.acres'); if (r) r.innerHTML = aColHTML(aColQ); return; } });
main.addEventListener('input', e => { if (e.target.id === 'imax') e.target.closest('.atw').classList.remove('bad'); if (e.target.classList && e.target.classList.contains('hcf')) { hpFieldInput(e.target); return; } if (e.target.classList && e.target.classList.contains('hcpx')) { hpPctInput(e.target); return; } const k = {wig: 'ig', wem: 'em', wmsg: 'msg', wun: 'un', wlhx: 'hx'}[e.target.id]; if (k) { wlDraft[k] = e.target.value; (k === 'ig' || k === 'un' ? e.target.parentElement : k === 'hx' ? e.target.closest('.atw') : e.target).classList.remove('bad'); }
  const ab = {au: '.atw', ap: '.field', ac: '.invrow'}[e.target.id]; if (ab) e.target.closest(ab).classList.remove('bad'); });
main.addEventListener('input', e => {
  const tg = e.target;
  if (tg.id === 'pcx') { colorInput(tg); return; }
  if (typeof extraInput === 'function' && extraInput(tg, false)) return;
  if (tg.id === 'wun') { const v = tg.value.toLowerCase().replace(/^@+/, '').replace(/[^a-z0-9]/g, '').slice(0, 20); if (v !== tg.value) tg.value = v; wlDraft.un = v; return; }
  if (tg.id === 'wlhx') { const raw = tg.value.toLowerCase().replace(/[^0-9a-f]/g, ''); if (raw.length === 6) { wlMorph(raw); return; }
    const v = raw.slice(0, 3); if (v !== tg.value) tg.value = v; tg.classList.remove('dnh'); wlHex(v); return; }
  if (tg.id === 'wig') { const v = tg.value.toLowerCase().replace(/^@+/, '').replace(/[^a-z0-9._]/g, '').slice(0, 30); if (v !== tg.value) tg.value = v; const e = document.getElementById('wlerr'); if (e) e.textContent = ''; return; }
  if (tg.id === 'imax') { const v = tg.value.replace(/[^0-9]/g, '').slice(0, 4); if (v !== tg.value) tg.value = v; return; }
  if (['au', 'sq', 'irn', 'nn'].includes(tg.id)) { const star = tg.id === 'sq' && ME && tg.value.replace(/^@/, '').startsWith('*') && !(tg.form && tg.form.dataset.pw === '1');
    const v = star ? '*' : tg.value.toLowerCase().replace(/^@/, '').replace(/[^a-z0-9]/g, '').slice(0, 20); if (v !== tg.value) tg.value = v; if (tg.id === 'sq') { sq = v; const f = document.getElementById('sf'); if (!v && sRes) { sTop = true; clearSearch(); } if (f) { f.classList.toggle('filled', !!v || sTop); f.classList.toggle('star', v === '*'); } } return; }
});

let toastT;
function vrowOff(r){ clearTimeout(r._ok); r.classList.remove('ok'); r.querySelectorAll('.cpd:not(.out)').forEach(w => { w.classList.add('out'); setTimeout(() => w.remove(), 150); }); }
function vrowOk(el){
  document.querySelectorAll('.vrow.ok').forEach(r => { if (r !== el) vrowOff(r); });
  clearTimeout(el._ok); el.querySelectorAll('.cpd').forEach(w => w.remove());
  const ic = el.querySelector('.cp'), cs = getComputedStyle(el), room = el.getBoundingClientRect().right - ic.getBoundingClientRect().right - (parseFloat(cs.columnGap) || 0) - (parseFloat(getComputedStyle(ic).marginRight) || 0);
  const c = document.createElement('span'); c.className = 'cpd'; c.textContent = 'copied'; c.style.cssText = 'position:absolute;visibility:hidden;animation:none'; el.appendChild(c);
  const fits = c.getBoundingClientRect().width - 4 <= room; c.style.cssText = ''; if (!fits) c.remove();
  el.classList.add('ok');
  el._ok = setTimeout(() => vrowOff(el), 2500);
}
function dplSoft(el, apply){
  const sec = el.closest('.veh'), head = sec && sec.querySelector('[data-act=veh]'), k = head && head.dataset.k, row = el.closest('.dplrow');
  const fin = () => { if (k) openVeh[k] = false; apply(); };
  dplOpen = '';
  if (!sec || SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches) return fin();
  const h0 = sec.getBoundingClientRect().height, body = k && openVeh[k] ? sec.querySelector('.vbody') : null, rh = row ? row.getBoundingClientRect().height : 0;
  const h1 = h0 - (body ? body.getBoundingClientRect().height : 0) - rh;
  if (row) { row.style.maxHeight = '0px'; row.classList.remove('open'); }
  const cur = sec.querySelector('.dplcur'); if (cur) cur.classList.remove('on');
  if (body) body.classList.add('vout');
  sec.style.height = h0 + 'px'; sec.getBoundingClientRect();
  sec.style.transition = `height ${VEH_MS}ms ${VEH_EASE}`; sec.style.height = h1 + 'px';
  let done = false; const end = () => { if (done) return; done = true; fin(); };
  sec.addEventListener('transitionend', e => { if (e.target === sec && e.propertyName === 'height') end(); });
  setTimeout(end, VEH_MS + 80);
}
function toast(msg){ const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1800); }

{
  let plateHold = null, swallow = 0;
  const stop = () => { if (plateHold) { clearTimeout(plateHold.t); plateHold = null; } };
  document.addEventListener('pointerdown', e => {
    stop(); swallow = 0;
    if (e.pointerType === 'mouse' && e.button) return;
    const el = e.target.closest && e.target.closest('.plate.blank[data-act="plate"]:not(.hid)'); if (!el) return;
    cancelHold();
    plateHold = {x: e.clientX, y: e.clientY, t: setTimeout(() => {
      plateHold = null; const v = findVeh(el.dataset.car); if (!v || !el.isConnected || el.classList.contains('hid')) return;
      swallow = Infinity; plateHide(v, el, true);
    }, HOLD_MS)};
  });
  document.addEventListener('pointermove', e => { if (plateHold && Math.hypot(e.clientX - plateHold.x, e.clientY - plateHold.y) > HOLD_SLOP) stop(); });
  const up = () => { stop(); if (swallow === Infinity) swallow = performance.now() + 150; };
  document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
  document.addEventListener('click', e => { if (swallow && performance.now() < swallow) { e.stopPropagation(); e.preventDefault(); swallow = 0; } }, true);
  document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('.plate.blank')) e.preventDefault(); });
}

document.addEventListener('keydown', e => {
  const t = e.target; if (e.key !== 'Tab' || e.shiftKey || e.altKey || e.metaKey || e.ctrlKey || !t || !t.matches || !t.matches('input[data-tab]')) return;
  const ex = t.dataset.full || t.placeholder || '', v = t.value;
  if (!ex || v === ex || !ex.startsWith(v.toLowerCase())) return;
  e.preventDefault(); t.value = ex; t.setSelectionRange(ex.length, ex.length); t.dispatchEvent(new Event('input', {bubbles: true}));
}, true);
document.addEventListener('paste', e => {
  const t = e.target; if (!(t instanceof HTMLInputElement) || !(t.maxLength > 0)) return;
  if (t.id === 'wlhx' && /^#?[0-9a-f]{6}$/i.test(((e.clipboardData || window.clipboardData).getData('text') || '').trim())) return;
  const add = ((e.clipboardData || window.clipboardData).getData('text') || '').length, sel = (t.selectionEnd || 0) - (t.selectionStart || 0);
  if (t.value.length - sel + add <= t.maxLength) return;
  const box = t.closest('.pdate, .field, .atw') || t;
  setTimeout(() => { box.classList.add('bad'); const off = () => { box.classList.remove('bad'); t.removeEventListener('input', off); }; t.addEventListener('input', off); }, 0);
}, true);
let KEYS = false;
document.addEventListener('keydown', e => { if (e.key === 'Tab' && !KEYS) { KEYS = true; document.documentElement.classList.add('keys'); } }, true);
document.addEventListener('pointerdown', () => { if (KEYS) { KEYS = false; document.documentElement.classList.remove('keys'); kbAt = null; } }, true);

const KB_SKIP = ['on', 't', 'full', 'sm', 'tab'];
const kbData = (el, only) => Object.keys(el.dataset).filter(k => only ? only.includes(k) : !KB_SKIP.includes(k)).map(k => '[data-' + k.replace(/[A-Z]/g, c => '-' + c.toLowerCase()) + '="' + CSS.escape(el.dataset[k]) + '"]').join('');
function kbPlace(el){
  if (!el || el.nodeType !== 1 || el === document.body) return null;
  const root = el.closest('#sheet, #side, #sidel, nav, main'); if (!root || root === el) return null;
  const tag = el.tagName.toLowerCase(), d = kbData(el), sel = tag + (el.id ? '#' + CSS.escape(el.id) : d || (el.classList.length ? '.' + CSS.escape(el.classList[0]) : ''));
  const loose = el.dataset.act ? tag + kbData(el, ['act']) : '';
  const card = el.closest('.veh[data-id]'), home = card ? '.veh[data-id="' + CSS.escape(card.dataset.id) + '"] .vhead' : '';
  return {el, root, sel, n: [...root.querySelectorAll(sel)].indexOf(el), loose, ln: loose ? [...root.querySelectorAll(loose)].indexOf(el) : -1, home};
}
function kbAgain(pl){
  if (!pl) return null; if (pl.el.isConnected) return pl.el; if (!pl.root.isConnected) return null;
  const l = pl.root.querySelectorAll(pl.sel); if (l.length) return l[pl.n] || (l.length === 1 ? l[0] : null);
  const m = pl.loose ? pl.root.querySelectorAll(pl.loose) : []; if (m[pl.ln]) return m[pl.ln];
  if (pl.home) return pl.root.querySelector(pl.home);
  if (pl.root === sheet && scrim.classList.contains('open')) { sheet.tabIndex = -1; return sheet; }
  return null;
}

let kbAt = null;
document.addEventListener('focusin', e => { if (KEYS) kbAt = kbPlace(e.target); }, true);
const kbBack = () => {
  if (!KEYS || !kbAt || kbAt.el.isConnected) return;
  const a = document.activeElement; if (a && a !== document.body) { kbAt = null; return; }
  if (!kbAt.lost) kbAt.lost = performance.now(); else if (performance.now() - kbAt.lost > 4000) { kbAt = null; return; }
  const t = kbAgain(kbAt); if (!t) return;
  t.focus({preventScroll: true}); if (document.activeElement === t && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && /^(text|search|email|password|tel|url)$/.test(t.type)))) { try { t.setSelectionRange(t.value.length, t.value.length); } catch (e) {} }
};
if (window.MutationObserver) { const mo = new MutationObserver(kbBack); [main, document.querySelector('nav'), sheet].forEach(x => { if (x) mo.observe(x, {childList: true, subtree: true}); }); }

let sheetFrom = null;
function sheetKeysOpen(was){ if (!was) sheetFrom = KEYS ? kbPlace(document.activeElement) || kbAt : null; }
function sheetKeysIn(){ if (KEYS && !sheet.contains(document.activeElement)) { sheet.tabIndex = -1; sheet.focus({preventScroll: true}); } }
function sheetKeysOut(){
  const pl = sheetFrom; sheetFrom = null; if (!pl || !KEYS) return;
  setTimeout(() => { if (scrim.classList.contains('open')) return; const a = document.activeElement, t = kbAgain(pl); if (t && (!a || a === document.body || sheet.contains(a))) t.focus({preventScroll: true}); }, 0);
}
const KB_STOPS = 'button, a[href], input, select, textarea, summary, [tabindex], [contenteditable]';
document.addEventListener('keydown', e => {
  if (e.key !== 'Tab' || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || !scrim.classList.contains('open')) return;
  const stops = [sheet, document.getElementById('side'), document.getElementById('sidel'), ...document.querySelectorAll('.dpop')].filter(Boolean)
    .flatMap(l => [...l.querySelectorAll(KB_STOPS)]).filter(x => x.tabIndex >= 0 && !x.disabled && x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden');
  const at = stops.indexOf(document.activeElement), last = stops.length - 1;
  if (!stops.length) { e.preventDefault(); return; }
  if (at < 0) { e.preventDefault(); stops[e.shiftKey ? last : 0].focus(); }
  else if (!e.shiftKey && at === last) { e.preventDefault(); stops[0].focus(); }
  else if (e.shiftKey && at === 0) { e.preventDefault(); stops[last].focus(); }
});
function platesPage(){
  document.documentElement.classList.add('platespage'); document.title = 'plates';
  const looks = st => [['standard', 'default']].concat(PLATE_STYLES_ALL.filter(x => !['standard', 'basic'].includes(x[0]) && !RETIRED.includes(x[0]) && styleFor(x, st) && x[0] !== STATE_OWN[st] && (x[0] !== 'california' || st === 'california') && !(ADMIN_ONLY[st] || []).includes(x[0])).sort((a, b) => chipRank(st, a[0]) - chipRank(st, b[0])).map(x => [x[0], x[1]]));
  const d0 = new Date(), tag0 = `${d0.getFullYear()}-${String(d0.getMonth() + 1).padStart(2, '0')}`, stk = st => st !== 'california' && regChip(st, 'standard');
  let n = 0;
  const figs = STATES.concat(PROVINCES.map(p => p[0])).flatMap(st =>
    looks(st).flatMap(x => x[0] === 'standard' && stk(st) ? [x, ['standard', 'registration', tag0]] : [x]).map(([s, t, tag]) => { n++; return `<figure>${plateHTML({id: 'pg', sample: true, state: st, plate: sampleFor(s), plateStyle: s === 'standard' ? '' : s, regTag: tag || ''}, false).replace('class="plate ', 'class="plate big ')}<figcaption>${esc(st)}${s === 'standard' && !tag ? '' : ' · ' + esc(t)}</figcaption></figure>`; })).join('');
  main.innerHTML = `<header class="pg-h wait"><a class="pg-back" href="/"><span><i class="chv" aria-hidden="true"></i></span>${SITE_ID.name}</a><h1 class="ttl">plates</h1><p class="pg-sub">${n} plates<button class="pg-req" type="button">request a plate</button></p></header><div class="pg-grid wait">${figs}</div><p class="bg-by">designed by lebs.haus in oklahoma city</p>`;
  fitPlates(main); if (document.fonts) document.fonts.ready.then(() => fitPlates(main));
  const grid = main.querySelector('.pg-grid');
  main.querySelector('.pg-req').onclick = plateReqSheet;
  Promise.all([platesReady(main, 4000), document.fonts ? Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 4000))]) : null]).then(() => requestAnimationFrame(() => {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) cardWave([...main.querySelectorAll('.pg-h > *'), ...grid.querySelectorAll('figure')], 0, true); grid.classList.remove('wait'); main.querySelector('.pg-h').classList.remove('wait'); }));
}
function stylePage(){
  document.documentElement.classList.add('platespage'); document.title = 'style';
  const N = SITE_ID.name, cv = k => getComputedStyle(document.documentElement).getPropertyValue(k).trim();
  const c = t => `<code>${t}</code>`;
  const sw = (hex, name, use, ink) => `<div class="bg-sw" style="background:${hex};color:${ink}"><b>${hex}</b><span>${name}</span><small>${use}</small></div>`;
  const row = (k, v) => `<li><span>${k}</span><b>${v}</b></li>`;
  const list = (...r) => `<ul class="bg-list">${r.join('')}</ul>`;
  const P = t => `<p class="bg-p">${t}</p>`;
  const sec = (id, h, body) => `<section class="card bg-sec" id="s-${id}"><h2>${h}</h2>${body}</section>`;
  const pl = (st, style, plate, x) => plateHTML(Object.assign({id: 'bg', state: st, plate, plateStyle: style}, x), false).replace('class="plate ', 'class="plate big ');
  const dark = darkTheme(), shNow = document.documentElement.classList.contains('noshadow') ? 'off' : 'on';
  const car = vehCard(normVeh({id: 'style1', name: '2016 porsche 911 r', paint: '#ff4200', paint_name: 'lava orange', accent: '#ee7a3b', accent_name: 'orange', stripes: 1, state: 'washington', plate: 'SAMPLE', plate_style: '', price: 0}), {k: 'style:', still: true});
  const SO = typeof STYLE_OWN !== 'undefined' ? STYLE_OWN : {};
  const any = a => a[Math.floor(Math.random() * a.length)];
  const progs = [['pts', PTS], ['cxx', intAll('porsche')], ['sonderwunsch', PTS], ['designo', makeOwn('mercedes')], ['manufaktur', makeOwn('mercedes')], ...Object.entries(PROG_MAKES).filter(([mk]) => mk !== 'rolls' && mk !== 'land').map(([mk, w]) => [w, makeOwn(mk)])]
    .filter(x => x[1] && x[1].length).map(([w, l]) => { const p = any(l); return `<small class="vpaint">${paintLine({paint: p[1], paintName: p[0], pts: true, ptsW: w})}</small>`; }).join('');
  const dots = [any(PTS)].map(p => `<small class="vpaint">${paintLine({paint: p[1], paintName: p[0]})}</small>`).join('');
  const OC = (() => { const d = new Date(Date.now() + 29 * 864e5), iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, blk = (INT_COLORS.find(x => x[0] === 'black') || [0, '#111111'])[1];
    const ph = matchMedia('(max-width:600px)').matches;
    const [name, paint, wn, wc, price] = any([['2006 bmw f650gs', 'titan silver', '19"/17" spoke', 'silver', 4500], ['2006 bmw f650gs dakar', 'blue metallic', '21"/17" spoke', 'silver', 5500], ['2015 bmw f800gs adventure', 'kalamata metallic matte', '21"/17" spoke', 'black', 7800]].filter(x => !ph || !/dakar/.test(x[0])));
    const [state, style, plate] = any([['california', 'camoto', '21A4567'], ['oklahoma', 'basic', 'SAMPLE'], ['washington', '', '4A1234']]), hx = n => (EXT_COLORS.find(x => x[0] === n) || [0, ''])[1];
    return {id: 'style2', name, paint: hpHex(paint), paint_name: paint, interior: blk, interior_name: 'black', state, plate, plate_style: style, reg_expires: iso, reg_tag: iso.slice(0, 7), vin: 'WB10SAMPLE0000001', title: 'SAMPLE1234', bought: '2023-06-01', price, status: 'active',
      specs: {wheel: [hx(wc), wn], brake: [hx('charcoal'), 'brembo']}, items: [{id: 'style2a', name: ph ? 'michelin tires' : 'michelin anakee adventure 2 tires', price: 450, date: '2026-04-11', ord: 1}, {id: 'style2b', name: ph ? 'oil change' : 'bmw 15w-50 oil + oil filter (5,000 miles)', price: 95, date: '2026-09-02', ord: 2}]}; })();
  const openCard = sp => { if (sp) Object.assign(OC.specs, {engine: sp.eng, transmission: sp.trn}); openVeh['style:style2'] = true; return vehCard(normVeh(OC), {k: 'style:', own: true}); };
  const openStill = b => { b.querySelectorAll('[data-act="veh"], [data-act="plate"], [data-act="editpart"], [data-act="addpart"], [data-act="editveh"]').forEach(e => { if (e.dataset.act === 'editpart' && e.querySelector('[data-act="agetog"]')) { e.removeAttribute('data-act'); e.removeAttribute('tabindex'); e.removeAttribute('role'); e.style.cursor = 'default'; } else if (e.dataset.act === 'addpart' || e.dataset.act === 'editveh') e.removeAttribute('data-act'); else e.inert = true; }); };
  const tagNow = (d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)(new Date());
  const toc = [['start', 'start here'], ['rules', 'the rules'], ['color', 'color'], ['logo', 'the logo'], ['type', 'type'], ['space', 'space and shape'], ['parts', 'the parts'], ['cards', 'vehicle cards'], ['plates', 'plates'], ['light', 'shadows and the emboss'], ['motion', 'motion'], ['words', 'words'], ['pages', 'pages and titles'], ['admin', 'admin settings'], ['code', 'notes in the code'], ['check', 'before you ship']];
  main.innerHTML = `<header class="pg-h"><a class="pg-back" href="/"><span><i class="chv" aria-hidden="true"></i></span>${N}</a><h1 class="ttl">style</h1><p class="pg-sub">how the site looks, behaves, and stays consistent</p></header><div class="bg-page">
  ${sec('start', 'start here', P(`this is the design and development reference for ${N}. use it when adding a page, component or feature, or changing an existing one.`) + P("the examples on this page use the site's own components, styles and rendering functions. the admin settings show the site's current configuration.")
    + list(row('the stylesheet', c('app/css/styles.css')), row('the scripts', c('app/js/*.js') + ', joined in filename order into a single scope'), row('the pages', c('app/pages/*') + ': terms, privacy and not found'), row('the build', c('node tools/build.js') + ' generates ' + c('public/index.html') + ', the scripts and styles in ' + c('public/built/') + ', the pages in ' + c('public/') + ', and ' + c('src/worker.js') + '. never edit generated files directly'), row('the name', c('site.json') + ' defines the name, contact, house and lowercase settings. referenced in code as ' + c('SITE_ID')), row('on this page', `<span class="bg-toc">${toc.slice(1).map(([k, t]) => `<a href="#s-${k}">${t}</a>`).join('')}</span>`)))}
  ${sec('rules', 'the rules', list(
      row('lowercase', 'all titles, buttons, labels, messages and names. the only exceptions are government-issued identifiers: plates, states, vins and title numbers. the rule is for the words people read, not for code: code names, file names and literal code keep their own case'),
      row('no guesses', 'every size, gap, offset and timing should be measured or derived from an existing element, a real measurement or a known value. when a value cannot be measured, its code comment begins with ' + c('[estimate]')),
      row('match the neighbors', 'a new component inherits the dimensions, spacing, weight and behavior of similar components around it'),
      row('size decides shape', 'large, full-width elements are rounded rectangles. small, inline elements are pills. elements serving the same purpose in a row use the same shape'),
      row('show only what exists', 'vehicle cards hide empty fields. missing information can be added through the editor. an expanded card also allows items to be added directly'),
      row('errors are outlines', 'invalid or required empty fields receive a red outline over .25s. the outline clears when typing resumes. use a written message only when an outline cannot explain the problem, such as an unavailable username or a failed connection'),
      row('toasts are for problems', 'do not confirm an action the interface already acknowledges. a send button becomes "✓ sent". a copy icon becomes a checkmark with "copied"'),
      row('examples use real components', 'vehicle previews and demonstrations are rendered by ' + c('vehCard') + '. never recreate an existing component solely for a demonstration'),
      row('both themes', 'check every visual change in light and dark mode, at 320 px, on a 390 px phone and on a desktop')))}
  ${sec('color', 'color', `<div class="bg-sws">${sw('#025', 'cliché navy', 'buttons, links, default accents, the app icon background and ajay mitchell', '#fff')}${sw('#123', 'ink navy', (SO.roofUse || '') + "text on pills and the logo's letters in light mode", '#fff')}${sw('#abc', 'haze', (SO.gableUse || '') + 'pills and the default dark mode accent', '#123')}</div>`
    + P('the three brand colors use three-digit hex values. the rest of the interface palette is white, greys and one red.')
    + P(c('--accent') + ' is #025 in light mode and #abc in dark mode. ' + c('--accent-ink') + " defines the text color over the accent. when signed in, a person's profile color replaces the default accent on their buttons.")
    + list(row('light', `background ${dark ? '#f6f5f3 by default' : cv('--bg') + ' (current admin setting)'}, cards #fff, ink #1c1b19, muted #7a756c`), row('dark', 'background #121211, cards #1c1b19, ink #eeebe5, muted #9a958c'), row('greys', c('--muted') + ' for secondary text, ' + c('--line') + ' for dividers, ' + c('--fill') + ' for fields, secondary buttons and quiet pills'), row('black', 'the darkest standard text color is #1c1b19. pure black is not used as a page or interface color'))
    + `<div class="bg-sws">${sw('#ac1e23', 'red, light', "taken from oklahoma's license plate", '#fff')}${sw('#e25a5f', 'red, dark', 'hsl 358, 70%, lightness raised to 62%', '#fff')}</div>`
    + P('the light mode red has a contrast ratio of about 2.4:1 against a dark card. the dark mode red raises this to about 4.8:1.')
    + P(c('--danger') + ' is used for log out, private, removal controls, error outlines and toasts. no additional interface reds.')
    + list(row('profile colors', 'three-digit hex values, such as #54a or #d76. 4,096 possible colors, short enough to remember'), row('vehicle colors', 'six-digit hex values, such as #fd7d01, for accurate paint, stripe and interior colors'), row('the sample garage', 'the garage shown to signed-out visitors on the home page. its profile color is randomly selected from <button type="button" class="bg-pal" id="bgpal" aria-pressed="false">the house palette</button>, also used by the waitlist'), row('color dots', '16 px diameter, fully round. outline: ' + c('inset 0 0 0 1px rgba(0,0,0,.12)') + `<span class="bg-show">${dots}</span>`), row('manufacturer programs', "colors from a manufacturer's paint program replace the color dot with a pill bearing the program's name. the pill uses the paint's hex value, with black or white text determined by its lightness" + `<span class="bg-show one">${progs}</span>`), row('pale paint bars', 'paint lighter than #edecea receives the same inset outline as a color dot, around the entire paint bar')))}
  ${sec('logo', 'the logo', `<div class="bg-marks"><div class="bg-mark lt"><span>${N}</span><small>light</small></div><div class="bg-mark dk"><span>${N}</span><small>dark</small></div></div>`
    + list(row('the letters', 'weight 100, 44 px on the search page (38 px on screens 600 px wide and under), with -.01em tracking'), row('light', '#123 letters on a white block'), row('dark', 'white letters on a #025 block'), row('the block', 'exactly the size of the name when its text is highlighted: as wide as the letters and as tall as their line, with no padding added'))
    + (SO.logoRows ? SO.logoRows(list, row, P, c) : '')
    + P('the logo has no tagline. shared links display the page title alone.'))}
  ${sec('type', 'type', list(row('font', 'the system font on apple devices, inter everywhere else. inter uses its own -.011em tracking for 16 px text (' + c('html.ni') + ')'), row('weights', '400, 550, 650, 700 and 750. 350 for written pages, such as terms and privacy. 300 for quiet controls, such as "+ interior" and single-word links at rest. 100 is reserved for the logo'), row('body', '16 px / 400, line height 1.4'), row('written pages', '15 px / 350, line height 1.55'), row('page title', '28 px / 750, with -.02em tracking (' + c('.ttl') + ')'), row('card heading', '13 px / 650, in the muted text color'), row('vehicle name', '16 px / 700'), row('search field', '18 px / 550'), row('button', '16 px / 650'), row('pill', '13 px'), row('chip', '14 px'), row('manufacturer program', "12 px / 650. program labels, including pts and cxx, always use inter, centered using the font's measured ink bounds")))}
  ${sec('space', 'space and shape', list(row('page edge', '16 px'), row('card padding', '16 px'), row('between cards', '12 px'), row('between fields and buttons', '12 px, side by side or stacked'), row('between a button and its text below', '12 px'), row('between pills', '8 px'), row('labels', 'sit 12 px above their fields, measured from the bottom of the letters'), row('rows', '50 px tall, including the 1 px divider. text, switches and pills are vertically centered in the remaining 49 px'), row('the bottom of a card', '16 px below the last field or pill. when the card ends with text, the distance from the visible text to the edge is 20 px, matching the space above the card heading'), row('overlay cards', '18 px corners, 16 px padding, 18 px at the top. a list or calendar opened from a grey box hangs from the box\'s edge, 6 px under it. title: 17 px / 700, with 12 px between the title and the first field. close with esc or a click outside'), row('layout or ink', "a measurement is either a layout size (a box, or the gap between two boxes) or the visible ink (the letters or the drawing themselves). say which one a number is: a label's 12 px and a card's closing 20 px are measured from the ink"), row('card corners', '18 px'), row('button corners', '14 px'), row('field corners', '12 px'), row('small controls', '8 px: checkboxes, calendar days and small square elements'), row('pills', 'fully round'), row('search', "52 px tall, fully round. the search bar is the only exception to the standard shape rule. its shape is part of the site's identity"), row('centering', 'center elements within the visible space between the top safe area and the top of the dock')))}
  ${sec('parts', 'the parts', `<input class="field" value="a field (.field)" aria-label="a sample field" readonly><input class="field bad" value="an invalid field (.field.bad)" aria-label="a sample invalid field" readonly><div class="row2"><button class="secondary" type="button">secondary</button><button class="primary" type="button">primary</button></div><div class="pchips bg-pills"><button class="pchip plus" type="button">+ a chip</button><button class="pchip" type="button">another</button></div>`
    + list(row('fields', c('.field') + ': background ' + c('--fill') + ', radius 12 px, padding 12 px 14 px'), row('focused fields', 'inset shadow ' + c('0 2px 3px') + ", using the fill's emboss strength (.132 in light mode, .296 in dark mode), over .15s. the emboss indicates keyboard input focus. it remains beneath an error outline when both are present"), row('invalid fields', c('.bad') + ': ' + c('inset 0 0 0 1.5px var(--badc)') + ', using the ' + c('badin') + ' animation over .25s ease. applied immediately with reduced motion'), row('buttons', c('.primary') + ' uses the accent. ' + c('.secondary') + ' uses ' + c('--fill') + '. full width, 14 px radius, 14 px padding, weight 650'), row('pills', 'standard pill padding: 5 px 13 px 6 px. chip (' + c('.pchip') + ") padding: 7 px 13 px. a pill that starts with a \"+\" (" + c('.plus') + ') has 10.5 px at that end, so the + looks as far from the edge as the last letter does from the other'), row('pill interaction', 'text only at rest. ' + c('--fill') + ' on hover over .25s. emboss while pressed'), row('single-word links', c('.chov') + ': on hover, weight increases by 150 and color darkens by 40% over .25s. a hidden copy of the heavier text reserves its width, preventing layout shifts'), row('chevrons', 'use ' + c('.chv') + ' and ' + c('.chv.r') + ' for all directional chevrons. never substitute the ‹ or › characters')))}
  ${sec('cards', 'vehicle cards', `<div class="bg-car">${car}</div><div class="bg-car bg-open" id="bgopen">${openCard()}</div>`
    + list(row('rendering', c('vehCard(v, o)') + ' in ' + c('11-vehicle-card.js')), row('the two examples', 'the first is a closed garage card. the second is an expanded owner card, demonstrating the available fields using a randomly selected motorcycle from the home page'), row('vin and title', 'visible to the owner only. masked until pressed. the copy control copies the value and becomes a checkmark'), row('registration', 'displays the expiration date and days remaining. under 30 days, the text becomes red and "renew online" appears, linking directly to the state\'s renewal website. the example card always has 29 days remaining. registration stickers appear on supported plates when enabled'), row('specifications', "two columns beneath the color line. left: interior (seat for motorcycles), wheels and brakes, with color dots where applicable. right: engine and transmission. the editor suggests engine and transmission values from the site's own vehicle data. the example card uses these suggested values"), row('purchase and items', 'each entry occupies a row containing its name, age and price. pressing the age reveals the date. the total includes the purchase price and all items. a garage\'s own total, "all in", shows only when more than half of its current vehicles have a purchase price'), row('owner controls', 'the last row contains "+ add item" and "edit vehicle"'), row('paint bar', "12 px wide, along the left edge of the card. uses the vehicle's exterior hex value and includes stripes where applicable"), row('wraps', "the wrap's color replaces the paint bar. its name appears in the card's color line, followed by \"over\" and the interior. the original paint remains visible in the expanded card, alongside wheels and brakes"), row('two-tone paint', 'two colors’ names separated by a slash, without spaces. example: obsidian black/mojave silver. any mix of the lists’ colors and the car’s own works: a name the lists don’t have is drawn in a color of the car’s own, set in the exterior’s part (its color, and a second color for the other half). the first color occupies the top half of the bar, the second the bottom half. the color dot uses the same vertical split. stripes are rendered as they would be on a single-color bar'), row('stripes', "stripe dimensions are proportional to the closed card's 77.58 px height. single stripe: 20 px (25.8%). 911 r: two 10 px stripes with 20 px between them. gt3 rs: stripe positioned 18 px from the bottom. these proportions are retained on expanded cards and across all garages"), row('expansion', 'a card animates to its measured content height'), row('secondary line', "displays the vehicle's colors and dots, or its price and time owned"), row('one line when closed', 'the line under a closed card\'s name never wraps. a black interior is not on it: the expanded card lists it. this goes by the color of its dot, so ebony and nero count as black. when the line does not fit, parts are left out in this order: an accent that only shows where it fits, the words "with" and "over", the item count, time owned, the word "stripes", any interior. the line is then cut. the expanded card shows the full color line whenever the closed one left a color out. one exception: an interior with a program pill may take a second line'), row('again', 'a vehicle that comes back to a garage after being sold is a new entry of its own, linked to the entry before it. a small "again" chip ("alumni" on a dealer\'s card) ends the line under its name, in the pending chip\'s size and the neutral fill, and the words beside it give way first. pressing it opens the earlier entry. it shows only where the earlier entry can be seen too')))}
  ${sec('plates', 'plates', `<div class="bg-plates">${pl('oklahoma', 'okstar', 'SAMPLE')}${pl('washington', '', 'SAMPLE', {sample: true, regTag: tagNow})}${pl('california', 'caregistration', 'SAMPLE', {sample: true})}${pl('new york', '', 'SAMPLE')}</div>`
    + P('plates are rendered, not displayed as photographs. they use the brand font, measured colors and simplified artwork traced from real plates. the same rules apply across states, provinces, territories and plate designs.')
    + list(row('dimensions', '82 × 42 px on vehicle cards. 164 × 84 px in the large format (' + c('.plate') + ' / ' + c('.plate.big') + '). all plates use these dimensions regardless of their physical proportions'),
      row('state names', 'the brand font, uppercase, with consistent size and weight. only the color varies by state'),
      `<li><span>california motorcycle plates</span><div class="bg-plates in">${pl('california', 'camoto', 'SAMPLE', {sample: true})}</div><b>${c('camoto') + " is the exception. the top line (month, year sticker and <span class='bg-cap'>CAL</span>) scales uniformly until its visible width matches the number's visible width. spacing remains .4em relative to <span class='bg-cap'>CAL</span>, matching the real plate. the number moves down to accommodate the scaled line. when the number is narrower than the top line, the top line retains its original size and is centered above it"}</b></li>`,
      row('plate numbers', 'the brand font, weight 800, uppercase, preserving the entered characters'),
      row('scaling', 'plate artwork is never distorted. when a number exceeds the available width, reduce its overall font size rather than compressing it horizontally. eight-character plates (' + c('.p8') + ') are the exception and may be narrowed after reducing their size'),
      row('number proportions', "plate numbers are rendered 12% taller than their font's original proportions (" + c('scale(1, 1.12)') + "). this is an intentional part of the site's plate design"),
      row('artwork', 'trace the real plate. sample its colors directly. prefer flat colors and simple shapes. use illustrations only when needed to distinguish the design. legibility takes priority over exact reproduction. avoid thin lines, except for 1 px dividers'),
      row('white outlines', "use oregon's mountain outline as the reference. " + c('stroke-width="1.8"') + ' on a 200 × 100 plate drawing, equivalent to 0.9% of its width. round caps and joins'),
      row('nothing added', 'do not add text that does not appear on the real plate, such as "mc" or "ride safe". no custom state fonts or title-case state names'),
      row('motorcycle plates', 'include a separate motorcycle design only when it differs visually from the corresponding car plate'),
      row('which plates to include', 'include visually distinct designs. a plate that differs only by a slogan, caption or legend uses the existing design. a plain white plate is "basic". do not include plates carrying third-party names, logos or artwork'),
      row('replaced plates', "when a state replaces its plate, the new design becomes the default. the previous design stays as a look to pick, under the state's own name for it or a short one for what it shows"),
      row('plain plates', "a single background color and lettering. sample the background from the issuing state's own plate image. if no reliable image is available, leave the plate unimplemented. dark plates extend to their edges in their own color. pale plates retain their outline"),
      row('blackout', "white lettering on #1e1e1e, sampled from california's legacy black plate. the dark mode outline is #3a3a3a. reuse this design for states with equivalent black plates and state names along the top. use each state's own name for the design when available"),
      row('registration stickers', "width: 15.8% of the plate. height: 16.7% of the plate. year: the corresponding year's sticker color. month: the month sticker's blue. on california's plates they sit in the corners, aligned with the state name. wider state names move the stickers outward, but never beyond the plate's rounded edge. washington's sit side by side after the state name: on a card the pair is exactly as tall as the name's capitals and stands where they stand, and on the large plate it is larger than the name. a plate never wears stickers without a saved month and year. on a california plate that is not white, the month sticker is as wide as the year sticker with its letters centered, and both sit the same distance from the state name. the months share one letter size: the size at which the widest month keeps white at the sticker's sides, 1 px on a card and 2 px on the large plate")))}
  ${sec('light', 'shadows and the emboss', list(row('shadows', `current setting: ${shNow}. when enabled, vehicle and profile cards use two shadow layers in light mode, a tight edge shadow over a softer surrounding shadow: ${c('0 1px 2px rgba(0,0,0,.04), 0 2px 10px rgba(0,0,0,.04)')}. no card shadows in dark mode. ${c('html.noshadow')} disables shadows. a new site starts with them off`), row('the emboss', 'inset shadow: ' + c('0 2px 3px') + ". opacity is derived from the luminance of the element's fill: " + c('.1 + .2 × (1 − luminance)') + '. used on search bars, focused fields, and pressed buttons and pills. desktop hover uses half strength. do not apply it to color dots, except exterior vehicle color dots, or to small "+" pills')))}
  ${sec('motion', 'motion', list(row('page transitions', '.45s, ' + c('--ease') + ': ' + c('cubic-bezier(.23, 1, .32, 1)')), row('entrance', '.6s, ' + c('cubic-bezier(.45, 0, .25, 1)')), row('hover', '.25s ease'), row('press', '.15s ease'), row('consistency', 'new animations reuse these timings. combine existing transitions when multiple steps are needed. do not introduce arbitrary durations'), row('card expansion', "animate to the card's measured height, not an estimated or fixed height"), row('deleting', 'every delete takes two presses, and both fade the same way. the plain word fades out over .25s, then the red confirm pill and its note fade in over .25s, on a plain ease. cancelling runs the same two steps in reverse'), row('reduced motion', "respect the device's reduced motion preference. skip builds, slides and animated changes in size. opacity fades stay")))}
  ${sec('words', 'words', list(row('voice', 'plain, short and lowercase'), row('messages', 'explain only what the interface cannot communicate visually'), row('buttons', 'describe the action directly: "copy", "done", "mark as sold"'), row('dates and ages', 'use compact values where appropriate: 6d, 1m, 3y')))}
  ${sec('pages', 'pages and titles', list(row('browser titles', 'one or two words describing the page: "style", "plates", "terms", "privacy", "not found". garage titles use "@name on ' + N + '". all other pages use "' + N + '"'), row('shared links', 'the preview contains only the page title: ' + c('og:title') + ', without a description'), row('pages outside the app', "terms, privacy and not found inherit the admin's background, shadow and corner settings through " + c('look.js') + ' and ' + c('look.css') + '. their cards follow the same dimensions as the app: 18 px corners, 12 px gaps and 16 px padding'), row('new pages', 'add each new page path to ' + c('assets.run_worker_first') + ' so the worker applies its security headers'), row('scripts', 'no inline ' + c('on…=') + ' event handlers. the content security policy blocks them')))}
  ${sec('admin', 'admin settings', P('three settings control the appearance of every page for every visitor.') + list(row('background', `light mode page background: #f8f8f8, #f4f2ee or #f6f5f3 (default). current setting: ${dark ? 'light mode only' : cv('--bg')}`), row('shadows', `on or off. off by default. current setting: ${shNow}`), row('corners', `g2 (default), g1 or square. square removes rounding from boxes only. pills, switches, dots and plates retain their shapes. current setting: ${SITE.corners || 'g2'}`)) + P('settings are stored locally on each device to prevent a flash of the previous or default appearance when a page loads.'))}
  ${sec('code', 'notes in the code', list(row('comments', 'explain what the code does and why. do not include requests, conversations or the name of the person who requested a change'), row('estimates', 'begin comments containing unmeasured values with ' + c('[estimate]') + '. these comments serve as a searchable list of values that still need to be measured')))}
  ${sec('check', 'before you ship', list(row('1', 'run ' + c('node tools/build.js') + ' and verify the generated files with ' + c('node tools/build.js --check')), row('2', 'check phone layouts at 320 px and 390 px and a desktop layout, light and dark mode, and shadows on and off'), row('3', 'verify every new measurement. derive it from an existing value or mark it ' + c('[estimate]')), row('4', 'check lowercase, shape rules, spacing and consistency with neighboring components'), row('5', 'test reduced motion. nothing slides or grows with reduced motion enabled. fades are permitted'), row('6', "test with a keyboard alone. tab reaches every interactive element, focus remains visible, esc closes overlay cards, and focus is preserved after an action. the focus ring is 2 px wide, offset by 3 px, in the person's profile color"), row('7', 'test by touch on a phone. every control answers a tap, and nothing depends on a pointer hovering')))}
  </div><p class="bg-by">designed by lebs.haus in oklahoma city</p>`;
  specGet('bmw').then(d => { const sp = d && specFind2(d, 'bmw', OC.name), b = main.querySelector('#bgopen'); if (sp && b) { b.innerHTML = openCard(sp); openStill(b); fitPlates(b); ptsSnap(b); specFitCards(b); fitNames(b); } }).catch(() => {});
  { const b = main.querySelector('#bgopen'); if (b) openStill(b); }
  const markFit = () => main.querySelectorAll('.bg-mark span').forEach(e => { e.style.fontSize = ''; const w = e.getBoundingClientRect().width, cs = getComputedStyle(e.closest('.bg-mark')), room = e.closest('.bg-mark').clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); if (w > room && room > 0) e.style.fontSize = (parseFloat(getComputedStyle(e).fontSize) * room / w).toFixed(2) + 'px'; });
  { const after = () => { markFit(); if (SO.marks) SO.marks(main); ptsFit(); ptsSnap(main); }; if (document.fonts && document.fonts.ready) document.fonts.ready.then(after); else after(); }
  { const b = main.querySelector('#bgpal'); if (b) b.onclick = () => palDots(b); }
  fitPlates(main); if (document.fonts) document.fonts.ready.then(() => fitPlates(main));
}
const homeView = () => (typeof extraHome === 'function' && extraHome()) || 'garage';
function palDots(btn){
  const old = document.querySelectorAll('.bg-dots'); btn = btn || document.querySelector('#bgpal');
  if (old.length) { old.forEach(d => { d.classList.remove('on'); setTimeout(() => d.remove(), 250); }); if (btn) btn.setAttribute('aria-pressed', 'false'); window.removeEventListener('resize', palDots.again); return; }
  const pg = document.querySelector('.bg-page'); if (!pg) return;
  const all = Object.values(HOUSE_PAL).flat(); for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  const r = pg.getBoundingClientRect(), H = window.innerHeight, half = Math.ceil(all.length / 2), Wl = r.left, cols0 = Math.max(1, Math.round(Math.sqrt(half * Wl / H))), need = 2 * cols0 * Math.ceil(half / cols0);
  while (all.length < need) { const c = all[Math.floor(Math.random() * all.length)]; if (c !== all[all.length - 1]) all.push(c); }
  const per = need / 2;
  [[0, r.left, all.slice(0, per)], [r.right, document.documentElement.clientWidth - r.right, all.slice(per, need)]].forEach(([x, W, cs]) => {
    const cols = cols0, rows = per / cols, cell = Math.min(W / cols, H / rows); if (cell < 32) return;
    const d = document.createElement('div'); d.className = 'bg-dots'; d.setAttribute('aria-hidden', 'true'); d.style.cssText = `left:${x + (W - cols * cell) / 2}px;top:${(H - rows * cell) / 2}px;width:${cols * cell}px;height:${rows * cell}px`;
    d.innerHTML = cs.map((c, i) => `<i style="left:${(i % cols + .25) * cell}px;top:${(Math.floor(i / cols) + .25) * cell}px;width:${cell / 2}px;height:${cell / 2}px;background:${c}"></i>`).join('');
    document.body.append(d); requestAnimationFrame(() => d.classList.add('on')); });
  if (btn) btn.setAttribute('aria-pressed', 'true');
  palDots.again = () => { document.querySelectorAll('.bg-dots').forEach(d => d.remove()); palDots(); }; window.addEventListener('resize', palDots.again);
}
async function boot(){
  if (SHOWCASE) { view = 'garage'; render(); const j = await api('me').catch(() => null); if (j && j.site) setSite(j.site); gateFresh(); return; }
  if (HOST_USER && /[?&](login|invite)=/.test(location.search)) { location.replace(SUB_HOME + '/' + location.search); return; }
  if (curPath() === '/plates') { platesPage(); return; }
  if (curPath() === '/style') { stylePage(); return; }
  const loginTok = new URLSearchParams(location.search).get('login');
  if (loginTok) {
    history.replaceState(null, '', location.pathname);
    const j = await api('claim', {token: loginTok}).catch(() => null);
    if (j && j.ok) {
      outSet(false);
      if (ME && ME.username !== j.user.username) S = {v: 1, meta: {}};
      setMe(j.user); gQuick = false; S.meta.linkUntil = Date.now() + (j.link || 0); persist(); pwFreshEnd();
      if (j.site) setSite(j.site);
      view = 'garage'; render(); cryBoot().then(() => flushG());
      return;
    }
    toast((j && j.error) || 'that link didn’t work');
  }
  const toSearch = !UROUTE && new URLSearchParams(location.search).has('search');
  if (toSearch) history.replaceState(null, '', location.pathname);
  if (UROUTE) { uView = {name: UROUTE.toLowerCase(), pending: UROUTE.toLowerCase()}; view = 'user'; }
  else view = toSearch ? 'search' : curPath() === '/admin' && isAdmin() ? 'admin' : homeView();
  render();
  if (UROUTE) openUser(UROUTE.toLowerCase());
  if (ME) cryBoot();
  const owed = outOwed() && !(await outSend());
  const j = await api('me').catch(() => null);
  if (j && j.ok && owed) j.user = null;
  if (j && j.ok) {
    const was = ME ? ME.username + ':' + ME.role : '';
    if (ME && !j.user) forgetHere();
    setMe(j.user); noteLink(j.user);
    if (j.site) setSite(j.site);
    const changed = (ME ? ME.username + ':' + ME.role : '') !== was;
    if (changed && !(UROUTE && view === 'user') && !(toSearch && view === 'search')) view = curPath() === '/admin' && isAdmin() ? 'admin' : homeView();
    if (changed || (!typingInMain() && !(view === 'garage' && !ME))) render();
  }
  if (inviteParam && !ME) checkInvite();
  gateFresh();
  if (ME) { await cryBoot(); flushG(); if (typeof signedInExtra === 'function') signedInExtra(true); }
}
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || !isAdmin()) return;
  const j = await api('me').catch(() => null);
  if (j && j.ok && j.user && (j.user.waitlist_new || 0) !== (ME.waitlist_new || 0)) { setMe(j.user); if (view === 'admin') loadAdmin(); else if (!typingInMain()) render(); }
});
if (!SHOWCASE && !HOST_USER && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('/sw.js').catch(() => {});
boot();
})();
