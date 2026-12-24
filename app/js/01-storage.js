/* ---------- storage ---------- */
// the home page shown inside one of the site's own pages (?showcase, in a frame): as someone signed out sees it, and it never reads or writes
// this browser's saved copy, so the page around it (or a garage in another tab) is never touched
// copying, for every copy button: the clipboard's own way first, then the page's older one (a hidden box's words copied as a press copies them). inside another site's
// frame a browser refuses the first unless that site's frame allows it; the second still works there, as it does where the first is missing
const copyText = v => (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).catch(() => {
  const ta = document.createElement('textarea'); ta.value = v; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;top:0'; document.body.appendChild(ta); ta.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch (e) {} ta.remove(); if (!ok) throw new Error('no copy'); });
const SHOWCASE = (() => { try { return window.top !== window && new URLSearchParams(location.search).has('showcase'); } catch (e) { return true; } })();
let S = null;
if (!SHOWCASE) try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
if (!S || typeof S !== 'object' || typeof S.meta !== 'object') S = {v: 1, meta: {}};
S.meta = S.meta || {};
// the changes waiting to be sent to the server: kept apart from the saved copy (KEY), for every tab of the site in this browser. each tab used to keep its own
// list inside the saved copy and write the whole copy, so with two tabs open (offline, or one closed before it had sent) the tab that saved last wrote over the other's
// waiting changes, and they were never sent. a change is taken off by its own mark (q) once the server has it, and belongs to the account signed in when it was made:
// read and sent only for that account
// each change is an entry of its own (OPS_PRE and its mark), written once and taken off once: one shared list, read, added to and written back, lost a change
// when two tabs did that at the same moment. a change that can't be written (the browser's storage is full or turned off) stays in this page (OPS_MEM) and is sent from
// there: lost only if the page is closed before it's sent, and the page says so (OPS_FULL, and the garage's line while offline). they're sent in the order they were
// made: by their marks, the time and then a count, which never go back within a page whatever the clock does
const OPS_PRE = KEY + '.op.', OPS_OLD = KEY + '.ops', OPS_MEM = new Map();   // (OPS_OLD: the one shared list an earlier version kept, moved into entries at load)
const OPS_FULL = 'couldn’t save on this device: keep this page open until your changes are sent';
// changes moved out of an older version's list (OPS_OLD, or the saved copy's S.meta.vOps) that couldn't be written as entries of their own (a full storage) stay
// in that list, so closing the page doesn't lose them, until each is sent (oldDone). it was deleted as soon as they were moved, into this page's memory only
// the list keeps only those: the ones written as entries are taken out of it as they're moved. it kept all of them, and only a change that was in no entry took
// itself out once sent, so the rest, sent and taken off as entries, were moved back in from the list the next time the page opened. OLD_LEFT: such a list is still there,
// and every change sent comes out of it, whichever way it was waiting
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
// (an array, not one argument a change: an import can queue tens of thousands, past what a browser takes as arguments to one call)
// a vehicle's change carries the mark of the last change to its sold price or locked fields this page knows of (srev: the server's, or the mark of this page's own
// change still waiting that will leave its mark, tagMoves), taken as the change is made, before it's shown here, and never again: the server writes a change to the sold price or the locked
// fields only while that mark is still the vehicle's (applyOps), so a change made after one the server leaves out is left out too
function vPushAll(ops){ if (SHOWCASE || !S.meta.owner || !ops.length) return; let held = 0;
  const cars = new Map(((S.g && S.g.vehicles) || []).map(v => [v.id, {sold_tag: typeof v.sold_tag === 'string' ? v.sold_tag : '', status: v.status}]));
  for (const op of ops) { op.q = qMark();
    // (private fields locked on this device name the key they were locked with, by the account's own copy of its recovery key, which changes with the key. a change
    // made offline is sent whenever this device is back, and a start fresh on another one may have replaced the key by then: the server leaves those fields out)
    if (op.fields && op.fields.sec && CRY.fit) op.key = CRY.fit;
    // (two changes to one car in one go: the second names the first, and knows whether the first took it out of sold or into it)
    if (op.kind === 'vehicle' && op.op !== 'del' && typeof op.srev !== 'string') { const c = cars.get(op.id) || {sold_tag: '', status: 'active'}; op.srev = c.sold_tag; if (tagMoves(op.fields, c)) c.sold_tag = op.q; if (op.fields && 'status' in op.fields) c.status = op.fields.status; cars.set(op.id, c); }
    const rec = {owner: S.meta.owner, op};
    try { localStorage.setItem(OPS_PRE + op.q, JSON.stringify(rec)); } catch (e) { OPS_MEM.set(op.q, rec); held++; } }
  if (held) toast(OPS_FULL); }
const vPush = o => vPushAll([o]);
function vDone(qs){ for (const q of qs) { OPS_MEM.delete(q); try { localStorage.removeItem(OPS_PRE + q); } catch (e) {} } if (OLD_LEFT) oldDone(qs); }
// sent changes come out of the older list that still holds them; the list goes once it's empty
function oldDone(qs){ const done = new Set(qs), out = l => l.filter(op => !(op && done.has(op.q))); let left = false, old = null;
  try { old = JSON.parse(localStorage.getItem(OPS_OLD)); } catch (e) {}
  if (old && typeof old === 'object' && Array.isArray(old.ops)) { const l = out(old.ops); try { if (l.length) localStorage.setItem(OPS_OLD, JSON.stringify(Object.assign({}, old, {ops: l}))); else localStorage.removeItem(OPS_OLD); } catch (e) {} if (l.length) left = true; }
  if (Array.isArray(S.meta.vOps)) { const l = out(S.meta.vOps); if (l.length) { S.meta.vOps = l; left = true; } else delete S.meta.vOps; save(); }
  OLD_LEFT = left; }
// (dropped on purpose only: a log out or a deleted account (whose changes go with it, as "log out anyway" says): vClear(); and another account signed in here (setMe):
// vClear(that name) keeps that account's own. a tab still open from before a sign in saves its copy too, and never touches these)
function vClear(keep){ for (const [q, o] of OPS_MEM) if (o.owner !== keep) OPS_MEM.delete(q);
  for (const k of opKeys()) { let o = null; try { o = opRead(localStorage.getItem(k)); } catch (e) {} if (!keep || !o || o.owner !== keep) try { localStorage.removeItem(k); } catch (e) {} }
  // (an older list that still holds changes is kept for the account that stays, as its entries are)
  try { const old = JSON.parse(localStorage.getItem(OPS_OLD)); if (!keep || !old || old.owner !== keep) localStorage.removeItem(OPS_OLD); } catch (e) { try { localStorage.removeItem(OPS_OLD); } catch (e2) {} }
  if (S.meta && Array.isArray(S.meta.vOps) && (!keep || S.meta.owner !== keep)) delete S.meta.vOps;
  if (!keep) OLD_LEFT = false; }
try {   // (at load nothing may throw: the page's own script hasn't finished)
  if (!SHOWCASE) {
    // (true once the change is written as its own entry. one that can't be is held in memory to be sent, and stays in the list it came from)
    const put = rec => { try { localStorage.setItem(OPS_PRE + rec.op.q, JSON.stringify(rec)); return true; } catch (e) { OPS_MEM.set(rec.op.q, rec); return false; } };
    // (that shared list: each change into an entry of its own, its mark kept, so two tabs moving it at once write the same entries)
    // (the list is written again with only the changes that couldn't be, or taken away when there are none. if even that can't be written, it stays as it was, and
    // the changes sent come out of it one by one: oldDone)
    let old = null; try { old = JSON.parse(localStorage.getItem(OPS_OLD)); } catch (e) {}
    if (old && typeof old === 'object' && Array.isArray(old.ops)) { const kept = []; if (old.owner) for (const op of old.ops) if (op && typeof op === 'object' && typeof op.q === 'string' && !put({owner: old.owner, op})) kept.push(op);
      try { if (kept.length) localStorage.setItem(OPS_OLD, JSON.stringify(Object.assign({}, old, {ops: kept}))); else localStorage.removeItem(OPS_OLD); } catch (e) {}
      if (kept.length) OLD_LEFT = true; }
    // (the list older versions kept inside the saved copy: moved once; a change already waiting, from another tab that moved it first, isn't added twice)
    // (each keeps the mark it's given here, written into the saved copy with it, so a change that stays there is the same change when it's moved again)
    if (Array.isArray(S.meta.vOps)) { const was = S.meta.vOps.filter(o => o && typeof o === 'object'), kept = [];
      if (S.meta.owner) { const sig = o => JSON.stringify(Object.assign({}, o, {q: 0})), have = new Set(vOps().map(sig)); for (const op of was) if (!have.has(sig(op))) { if (typeof op.q !== 'string') op.q = qMark(); if (!put({owner: S.meta.owner, op})) kept.push(op); } }
      if (kept.length) { S.meta.vOps = kept; OLD_LEFT = true; } else delete S.meta.vOps;
      try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
    // (private fields left waiting by a version whose changes named no key: nothing has been asked of the server yet, so the saved copy still has the account's key as
    // it was when they were locked, and they name that one)
    { const k = S.meta.me && S.meta.me.dk && S.meta.me.dk.recx; if (k) for (const op of vOps()) if (op.fields && op.fields.sec && !op.key) { op.key = k; put({owner: S.meta.owner, op}); } }
  }
  // (what's waiting, shown on the saved garage too: another tab's changes were waiting but not in the copy it saved, when a different tab saved last. applying one twice
  // changes nothing)
  if (S.g && Array.isArray(S.g.vehicles)) for (const o of vOps()) applyLocal(S.g.vehicles, o);
} catch (e) {}
let saveT = null;
function save(){ clearTimeout(saveT); saveT = setTimeout(saveNow, 250); }
// (a site's own extras, here and through the app: a file of the site's own in app/js may define savingExtra, savedExtra, extraTabs, extraRoute, extraPage,
// extraHome, extraClick, signedInExtra, leavingExtra and adminExtraCards; each is called only if it is there, and none is in this copy. saveFailSays: its own words
// for a save that didn't fit on the device)
function persist(){ if (SHOWCASE) return;
  if (typeof savingExtra === 'function') savingExtra();   // (before this device's copy is written)
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { toast(typeof saveFailSays === 'string' ? saveFailSays : 'couldn’t save on this device'); }   // (the browser's storage is full or turned off)
}
function saveNow(){ clearTimeout(saveT); saveT = null; persist(); if (typeof savedExtra === 'function') savedExtra(); }
addEventListener('pagehide', () => { if (saveT) saveNow(); });
try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
