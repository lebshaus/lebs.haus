// a black interior is never in the line under a shut card's name: it is the opened card's interior row, as the plain black dot is. told by its dot, whatever its name ("ebony",
// "nero", "black/black"): every color in it is black. one with a program's pill stays in the line
// [estimate] black: a dot with no two channels over 12 apart (havana's are 14, claret's 27) and none over 42, between the lightest black in use (#191c1d, 29) and the darkest interior
// in the lists that isn't one (truffle brown, 56). a grey lighter than that is black only by its name ("black leather"; not "black cherry", whose dot is red)
const blackAside = v => { const n = v.interiorName, d = n && !v.cxx ? intDot(v) : [];
  const blk = h => { const c = hex6(h) ? [1, 3, 5].map(i => parseInt(hex6(h).slice(i, i + 2), 16)) : [0, 255], hi = Math.max(...c); return hi - Math.min(...c) <= 12 && (hi <= 42 || (d.length < 2 && /^black\b/.test(n))); };
  if (d.length && d.every(blk)) { v.intBasic = n; v.interior = d[0]; v.interiorName = ''; }
  return v; };
// server vehicle (dollars) -> what the cards draw (cents)
function normVeh(x, pend){
  hexWas(x);   // (a basic dot whose color has changed since it was saved reads as today's: see HEX_WAS)
  const sc = secOf(x);   // (the four private fields: opened from the locked blob)
  const v = {id: x.id, name: String(x.name || '').toLowerCase(), label: lc(String(x.name || '')),   // (name: lowercase, for every match against lists; label: as it shows, capitals kept where site.json's "lowercase" is false)
    vin: String(sc.vin || '').toUpperCase(), titleNo: String(sc.title || '').toUpperCase(),
    plate: String(x.plate || '').toUpperCase(), state: String(x.state || '').toLowerCase(), paint: /^#[0-9a-f]{3,8}$/i.test(x.paint || '') ? x.paint : '', paint2: /^#[0-9a-f]{3,8}$/i.test(x.paint || '') ? hex6(x.paint2) : '',   // (a two-tone paint's second color, saved with the car: the bar's and the dot's bottom half)
    interior: /^#[0-9a-f]{3,8}$/i.test(x.interior || '') ? x.interior : '', interior2: /^#[0-9a-f]{3,8}$/i.test(x.interior || '') ? hex6(x.interior2) : '',   // (a two-tone interior's second color, saved with the car: the dot's right half)
    accent: /^#[0-9a-f]{3,8}$/i.test(x.accent || '') ? x.accent : '', trim: /^#[0-9a-f]{6}$/i.test(x.trim || '') ? x.trim : '', trimName: String(x.trim_name || '').toLowerCase(), wrap: /^#[0-9a-f]{6}$/i.test(x.wrap || '') ? x.wrap : '', wrapName: String(x.wrap_name || '').toLowerCase(),   /* (a wrap: its own color and name over the paint, which stays the car's own, see paintLine) */   /* (the stripes' trim: a second color on their outer edges) */ accentName: String(x.accent_name || '').toLowerCase() || (x.dealer ? '' : (EXT_COLORS.find(c => c[1] === String(x.accent || '').toLowerCase()) || [])[0] || ''), strWord: x.dealer ? /\b911 r$/.test(String(x.name || '').toLowerCase()) : x.accent_kind !== 'accent',   /* (a person's accent says "stripes" unless it's a plain accent; one saved before has no kind and keeps the word) */ interiorName: String(x.interior_name || '').toLowerCase().replace(/\s*[\/&]\s*/g, '/'),   // (two colors are always written "black/cohiba brown", however they were typed or the dealer writes them: "black & cohiba brown", "black / cohiba brown")
      // (the card's color line names a color only when it has a name of its own: an exterior or interior picked from the basic dots isn't written in it. stripes are the exception, above: a person's stripes picked from the dots read by the dot's plain name, "green stripes")   // (a person's second color is stripes now: it reads with the word)
    plateStyle: String(x.plate_style || '').toLowerCase(), paintName: String(x.paint_name || '').toLowerCase(), reg: ISO_RE.test(sc.reg_expires || '') ? sc.reg_expires : null, regTag: /^\d{4}-(0[1-9]|1[0-2])$/.test(x.reg_tag || '') ? x.reg_tag : '', price: cents(x.price),
    date: ISO_RE.test(x.bought || '') ? x.bought : null, sold: x.status === 'sold', soldOn: ISO_RE.test(x.sold_on || '') ? x.sold_on : null, soldPub: x.sold_pub != null, soldFor: x.sold_pub != null ? cents(x.sold_pub) : cents(sc.sold_for), order: x.order, raw: x,   /* (soldPub: a sold price its owner made public, the one anyone who sees the car sees; otherwise the owner's own private one, opened from its locked blob) */
    again: typeof x.again === 'string' ? x.again : '',   // (the earlier entry of the same vehicle in this garage, by its id: 17t-again.js)
    pending: !!(pend && pend.has(x.id))};
  // a person's interior that is one of the basic dots under the dot's own name ("saddle", or no name at all, as saved before) is a plain one: it isn't in the color line ("over ● ...");
  // the opened card lists it with the specs instead, as "interior". one given a name of its own, or a color of its own, stays in the color line
  // ("cxx " before an interior's name is the pill beside it, as "pts " is for the paint: a flagged interior keeps its name in the color line)
  { const w = progSplit(v.interiorName, v.name)[0]; if (w) { v.cxx = true; v.cxxW = w; v.interiorName = progStrip(v.interiorName, v.name); } }   // (any program's word: 14p-programs.js)
  if (!x.dealer && v.interior && !v.cxx && !v.interior2) { const d = [...INT_COLORS, ...EXT_COLORS].find(c => c[1] === v.interior.toLowerCase()); if (d && (!v.interiorName || v.interiorName === d[0])) { v.intBasic = d[0]; v.interiorName = ''; } }
  // ("cxx " before the stripes' or accent's name is its pill too, the same way)
  { const w = progSplit(v.accentName, v.name)[0]; if (w) { v.accCxx = true; v.accW = w; v.accentName = progStrip(v.accentName, v.name); } }
  { const w = progSplit(v.paintName, v.name)[0]; if (w) { v.pts = true; v.ptsW = w; v.paintName = progStrip(v.paintName, v.name); } }
  // a paint or an interior named with no color of its own ("black nappa leather", from a csv): the basic dot its color word names, for the card (what's saved stays as it is)
  if (v.interiorName && !v.interior) v.interior = colorWord(v.interiorName, INT_COLORS, EXT_COLORS);
  if (!x.dealer) blackAside(v);
  if (v.paintName && !v.paint) v.paint = colorWord(v.paintName, EXT_COLORS);   // 'pts ' is the pill beside the name, not part of the color's name
  v.parts = (x.items || []).map(i => ({id: i.id, name: String(i.name || '').toLowerCase(), label: lc(String(i.name || '')), price: cents(i.price), date: i.date, ord: i.ord == null ? null : +i.ord, pending: !!(pend && pend.has(i.id))}))
    .sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.ord == null ? 1e9 : a.ord) - (b.ord == null ? 1e9 : b.ord));   // (same date: the saved order, then as they came)   // oldest first, newest at the bottom
  v.total = (v.price || 0) + v.parts.reduce((t, p) => t + (p.price || 0), 0);
  return v;
}
const ordOf = v => v.order == null || isNaN(+v.order) ? 1e9 : +v.order;
const sortVeh = a => a.slice().sort((x, y) => ordOf(x) - ordOf(y) || x.name.localeCompare(y.name));
// a garage's saved order as its page lists it with nothing picked under "sort" (garageHTML): owned and pending vehicles first, then the sold ones in a list of
// their own, each by its place (sortVeh), then its name as the page compares them (lowercase). the owned list and the sold list are numbered apart (a drag numbers its
// own list from 1), so a vehicle's place is only ever read within its list, never against the other's. the order the vehicles arrived in from the server decides only
// between two alike in all of that. vs: the vehicles as saved (S.g.vehicles), returned in that order, the same objects
const garageOrder = vs => { const s = sortVeh((vs || []).map(x => ({x, order: x.order, name: String(x.name || '').toLowerCase()}))).map(v => v.x); return [...s.filter(x => x.status !== 'sold'), ...s.filter(x => x.status === 'sold')]; };

// changes are applied here right away and queued; flushG sends them and takes the server's copy back
// whether a change to a vehicle leaves its own mark as the vehicle's sold price mark, by the server's own rule (applyOps): it changes the sold price (this page
// sends sold_pub with each change it makes to it, public or private), the locked fields or a clear sold price, or the vehicle stops being sold (its public price, if any,
// goes). the server leaves it only when it writes the change; the page counts on it either way, so its next change names a mark the server has only if this one was written.
// x: the vehicle as this page has it before the change. a status that isn't sold leaves a mark only on a vehicle that was sold: the editor sent the status with
// every save, and a save of an unsold car left one, so the same car's locked fields changed next on another device were turned away
const tagMoves = (f, x) => !!f && ('sold_pub' in f || 'sec' in f || 'sold_for' in f || ('status' in f && f.status !== 'sold' && !!x && x.status === 'sold'));
// a change's fields as they go over a vehicle: of the specs, and a dealer's listing details, it names only the ones it changes, as on the server. (needs: what the
// server last said a listing is missing. the change may have just filled it, so it's empty until the server answers)
const vOver = (x, f) => Object.assign({}, f, f.specs && {specs: Object.assign({}, x.specs, f.specs)}, f.dealer && {dealer: Object.assign({}, x.dealer, {needs: []}, f.dealer)});
// what a save from the editor sends: only what was changed in it. now: all the editor holds. was: the same as it opened, or as it last saved. it sent everything, so a
// page left open since before another device's change took that change back with its next save, whatever it was for. what says one thing goes together (a color, its name and
// its second color; the status and the sold date); each spec and each of a dealer's listing details goes on its own, but its brakes, kept in two parts (a dot's word, or a color
// of their own), go together. two devices changing the same thing: the last save stands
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
    if (o.op === 'del') { if (i >= 0) list.splice(i, 1); for (const x of list) if (x.again === o.id) x.again = null; return; }   // (a vehicle deleted: the entry after it is linked to nothing, as the server does)
    const moves = tagMoves(o.fields, i >= 0 ? list[i] : null);
    if (i >= 0) Object.assign(list[i], vOver(list[i], o.fields)); else list.push(Object.assign({id: o.id, status: 'active', items: []}, o.fields));
    // (the server's rules for a sold price, here too: only a sold vehicle keeps a public price, and a public price takes the place of a clear private one.
    // a change that leaves its mark leaves it here too, so the next change made here names it)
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
  persist(); if (!(view === 'garage' && ((VED && vedPatch()) || (IED && iedPatch())))) render(); flushG();   // (an item's open row the same way, iedPatch)   // (a car being edited: only its own card is drawn again, the editor left where it is, see vedPatch)
}
// (the color lists' arrow-key walkers sit on the document, one per list. they used to go only at the next key pressed after their editor closed, so an editor
// opened and shut without typing left its six behind, each holding the whole closed editor: 770 nodes and 280 listeners more for every car edited. now each new
// editor, before its lists are made, and every editor closing take away those whose list has left the page)
// (never as each list is added: an editor's lists are made before it is on the page, so each one took away the ones before it, and the arrows worked in its last part alone)
let WALKS = [];
function walkPrune(){ WALKS = WALKS.filter(w => w.nl.isConnected || (document.removeEventListener('keydown', w.f), false)); }
function walkAdd(nl, f){ WALKS.push({nl, f}); document.addEventListener('keydown', f); }
let gBusy = false, gAgain = false;
// what a log out forgets on this device beyond the saved copy: the locked fields' key kept here, and the admin code if it was typed. also when it is the server
// that says the sign-in is over (this device signed out from another one, or the sign-in ran out): the key stayed on the device then. called while the name is
// still signed in on the page: the key is kept, and forgotten, by that name
function forgetHere(){ Promise.resolve(cryOff()).catch(() => {}); ADMIN_CODE = ''; A = null; }
async function flushG(){
  if (!ME) return;
  if (gBusy) { gAgain = true; return; }
  gBusy = true; gAgain = false;
  // one tab sends at a time (a lock every tab of the site shares, where the browser has one), and the list is read inside it: two tabs sending at once sent the
  // same changes twice. what the server took is taken off the list by its marks, so a change another tab added meanwhile stays for the next send
  // a save names the account its changes were made for (as): a tab still showing one account, after another signed in from another tab, sent its changes
  // into the account the browser now had. the server refuses that (409), and this tab stops as at a sign-in that's over
  let sent = [];
  const sendOne = async () => {
    const ops = sent = vOps().slice(0, 100);   // (the most the server takes in one save: the rest go in the next, straight after. a reorder of a long garage sends one for each card that moved, and past 100 they were dropped)
    const j = ops.length ? await api('garage', {ops, as: S.meta.owner}) : await api('garage');
    if (j.ok && ops.length) vDone(ops.map(o => o.q));
    return j; };
  try {
    const j = navigator.locks && navigator.locks.request ? await navigator.locks.request(OPS_PRE, sendOne) : await sendOne();
    if (j.status === 401 || j.status === 409) { if (j.status === 409) toast('another account is signed in on this browser now'); forgetHere(); setMe(null); return; }   // (forgetHere first: it forgets the key by the name still signed in)
    if (!j.ok) throw new Error(j.error || 'couldn’t save');
    // what the server left out of this save, which was taken as done: a change to something deleted on another device, or a car or item past the garage's limits
    // one change left out is named (the server sends back the marks of what it left out)
    // (an item left out because the garage holds 10,000 in all, the server's ITEMS_ALL, says so, not that its vehicle is full)
    if (j.skipped) { const g = j.skipped.gone | 0, f = j.skipped.full | 0, by = q => sent.find(o => o.q === q), go = g === 1 && by((j.skipped.goneQ || [])[0]), fo = f === 1 && by((j.skipped.fullQ || [])[0]);
      const gn = go ? opName(go) : '', fn = fo ? opName(fo) : '';
      // (a link to an earlier entry the server refused: the entry changed on another device first (no longer sold, deleted, or another vehicle linked to it). the
      // vehicles it sends back have the link it kept, so the page shows that one, and says so)
      const a = j.skipped.again | 0, ao = a === 1 && by((j.skipped.againQ || [])[0]), an = ao ? opName(ao) : '';
      // (a change to a sold price or the private fields made where the price had since changed (on another device, or a page from before public prices): left out,
      // and the vehicles sent back have the server's, which the page shows. a price made public over a locked blob this device couldn't lock again: left out too)
      const sl = j.skipped.stale | 0, so = sl === 1 && by((j.skipped.staleQ || [])[0]), sn = so ? opName(so) : '', lk = j.skipped.lock | 0, lo = lk === 1 && by((j.skipped.lockQ || [])[0]), ln = lo ? opName(lo) : '';
      toast([g ? (gn ? 'a change to ' + gn + ' wasn’t saved: it was deleted on another device' : g === 1 ? 'a change wasn’t saved: it was to something deleted on another device' : g + ' changes weren’t saved: they were to things deleted on another device') : '',
        f ? (fn ? fn + ' wasn’t added: ' + (fo.kind === 'item' ? (((j.vehicles || []).find(v => v.id === (fo.fields || {}).vehicle) || {items: []}).items || []).length >= 1000 ? 'its vehicle holds 1,000 items' : 'your garage holds 10,000 items' : 'your garage holds 1,000 vehicles') : f === 1 ? '1 wasn’t added: your garage is full' : f + ' weren’t added: your garage is full') : '',
        a ? (an ? an + ' wasn’t linked to its earlier entry: that entry changed on another device' : a === 1 ? 'a link to an earlier entry wasn’t saved: that entry changed on another device' : a + ' links to earlier entries weren’t saved: those entries changed on another device') : '',
        sl ? (sn ? 'the sold price or private fields on ' + sn + ' weren’t saved: they changed elsewhere' : sl === 1 ? 'a sold price or private fields weren’t saved: they changed elsewhere' : sl + ' changes to sold prices or private fields weren’t saved: they changed elsewhere') : '',
        lk ? (ln ? 'the sold price on ' + ln + ' wasn’t made public: unlock its private fields first' : 'a sold price wasn’t made public: unlock its private fields first') : ''].filter(Boolean).join('. ')); }
    const left = vOps(), list = j.vehicles || [];
    left.forEach(o => applyLocal(list, o));
    S.g = {user: ME.username, vehicles: list};
    // (who is signed in comes first, and the key this page holds is checked against the account's: one replaced on another device is let go here, before the editor
    // below sends again what was refused. it was locked with that key again, under the vehicle's new mark, and nothing could ever open it)
    if (j.user) { const w = ME && ME.waitlist_new, iv = ME && ME.invite; ME = S.meta.me = j.user; if (w !== undefined && ME.waitlist_new === undefined) ME.waitlist_new = w; if (iv !== undefined && ME.invite === undefined) ME.invite = iv; await cryRefit(); }   // keep the admin's waitlist count
    await cryDecryptAll();   // (the four private fields opened before anything draws)
    if (j.skipped && j.skipped.again && VED && VED.node && VED.node._agFix) VED.node._agFix();   // (an editor open on a link the server refused: it shows the one kept)
    // (and on a sold price it refused: the server's, in the box and the pill. the changes it refused, for an editor open on one of their vehicles)
    if (j.skipped && (j.skipped.stale || j.skipped.lock) && VED && VED.node && VED.node._spFix) VED.node._spFix([...(j.skipped.staleQ || []), ...(j.skipped.lockQ || [])].map(q => sent.find(o => o.q === q)).filter(Boolean));
    gErr = ''; persist(); if (CRY.key) cryMigrate();
    if (left.length) gAgain = true;
  } catch (e) {
    gErr = navigator.onLine ? (e && e.message || NO_REACH) : OPS_MEM.size ? 'offline · this device couldn’t keep your changes: keep this page open until you’re back online' : 'offline · changes save when you’re back online';   // (OPS_MEM: changes only this page holds)
  } finally {
    gBusy = false; gFresh = true;   // (before the redraw: a load's blank page draws its intro from this)
    if (view === 'garage' && Date.now() < gDelHold) { clearTimeout(gDelT); gDelT = setTimeout(() => { if (view === 'garage' && !typingInMain() && !sheet.classList.contains('open')) render(); }, gDelHold - Date.now()); }   // (a deleted car's gap closing: the server's answer redraws the page once it has, not in the middle of it)
    else if (view === 'garage' && ((VED && vedPatch()) || (IED && iedPatch()))) {}   // (a car being edited, its saves coming back: its card alone, the editor and its cursor untouched)
    else if ((view === 'garage' || view === 'login' || view === 'signup' || view === 'waitlist') && !typingInMain() && !gripKb && !sheet.classList.contains('open')) render();   // (not while a card is lifted by the keyboard: drawing the page again would put it down)
    // (not redrawn because someone's typing, as in the editor that opens right after adding, its cursor in the price: a car that has saved still loses its
    // dimmed "saving" look, so it doesn't sit greyed out until the next redraw)
    else if (view === 'garage') { const left = new Set(vOps().map(o => o.id)); main.querySelectorAll('.card.veh.pending').forEach(c => { if (!left.has(c.dataset.id)) c.classList.remove('pending'); }); }
    if (gSkipGo) gSkipGo(); if (gHoldAt) gHoldEnd();   // (an intro waiting for the garage: on it goes)   // (a skipped intro was waiting for this: 13-garage-page.js)
    if (gAgain) flushG();
  }
}
// back online: what waited is sent then (the page said it would be: "changes save when you're back online", and nothing sent it until the next change or load)
addEventListener('online', () => { if (ME && vOps().length) flushG(); });
// a change made in another tab: shown here too, so this tab's garage (and the copy it saves) has it. not while a car or item is open in the editor here: the next
// drawing shows it. each change comes as an entry of its own; the page is drawn again once a frame, not once a change (another tab's import adds thousands)
let opsDraw = 0;
addEventListener('storage', e => {
  if (!e.key || !e.key.startsWith(OPS_PRE) || e.newValue == null || e.oldValue != null || !ME || !S.g || !Array.isArray(S.g.vehicles)) return;
  const o = opRead(e.newValue); if (!o || o.owner !== S.meta.owner) return;
  applyLocal(S.g.vehicles, o.op);
  if (!opsDraw) opsDraw = requestAnimationFrame(() => { opsDraw = 0; if (!VED && !IED) redrawGarage(); });
});
// what a change was to, for the line that says it wasn't saved: its own name, or the car's or item's as this page still has it
const opName = o => { const f = o && o.fields || {}, vs = S.g && Array.isArray(S.g.vehicles) ? S.g.vehicles : []; let n = f.name;
  if (!n && o.kind === 'vehicle') n = (vs.find(v => v.id === o.id) || {}).name;
  if (!n && o.kind === 'item') for (const v of vs) { const i = (v.items || []).find(x => x.id === o.id); if (i) { n = i.name; break; } }
  n = lc(String(n || '')).trim(); return n ? '“' + (n.length > 40 ? n.slice(0, 39) + '…' : n) + '”' : ''; };

const CP = `<svg class="cp" viewBox="0 0 24 24" aria-label="copy"><g class="cpg"><rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/></g><path class="cpk" pathLength="1" d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
const PLUS = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5.5v13M5.5 12h13"/></svg>`;
// what the top of the plate says (dc plates read WASHINGTON, DC)
// (three of canada's names are wider than the plate's line at its one size: the short forms people write them in. the widest us state, massachusetts, is 120px of a 160px plate;
// newfoundland and labrador would be 223, the northwest territories 174, prince edward island 161)
const PLATE_SHORT = dict({'district of columbia': 'WASHINGTON, DC', 'newfoundland and labrador': 'NEWFOUNDLAND', 'northwest territories': 'NWT', 'prince edward island': 'PRINCE EDWARD'});
// (california's motorcycle plate says CAL, as the real one does; cls is the plate's look when the caller has it)
const plateState = (st, cls) => /\bcamoto\b/.test(cls || '') ? 'CAL' : PLATE_SHORT[st] || String(st || '').toUpperCase();
// own: tapping the plate opens the plate card; no plate yet shows a blank one with a plus
let plateSel = null, sheetOnClose = null;
// plate numbers that are too wide for the plate (8 wide letters, like wwwwwwww) get squeezed sideways to fit exactly, measured
// the filter row: its last word's middle is exactly under the middle of the chevron above it (measured from the page, not guessed)
function fitFilt(root){
  const row = (root || document).querySelector('.gsortrow[data-r="filt"]'), ch = (root || document).querySelector('.gadd.ufl svg'); if (!row || !ch) return;
  const c = ch.getBoundingClientRect(), r = row.getBoundingClientRect();
  row.style.boxSizing = 'border-box'; row.style.paddingRight = '0px';
  const last = row.lastElementChild, lw = last ? last.getBoundingClientRect().width : 0;   // (the last word's middle, not its end, sits under the chevron's middle)
  row.style.paddingRight = Math.max(0, row.getBoundingClientRect().right - (c.left + c.width / 2) - lw / 2) + 'px';
}
// a bmw adventure's name is written the short way, "f800gsa" for "f800gs adventure", on a card where the whole name takes two lines; where it fits on one, it stays whole
const gsaName = s => /\bbmw\b/.test(s) ? s.replace(/(\d\s?gs)\s+adventure\b/, '$1a') : s;
function fitNames(root){
  (root && root.querySelectorAll ? root : document).querySelectorAll('.veh b.vn').forEach(n => {
    const now = n.textContent, full = n.dataset.full != null && now === gsaName(n.dataset.full) ? n.dataset.full : now, short = gsaName(full); if (short === full) { delete n.dataset.full; return; }   // (a name changed since, as one being typed in the editor, is read again)
    n.dataset.full = full; if (n.textContent !== full) n.textContent = full;
    if (!n.getClientRects().length) return;
    const r = document.createRange(); r.selectNodeContents(n); const tops = new Set([...r.getClientRects()].map(x => Math.round(x.top)));
    if (tops.size > 1) n.textContent = short; });
}
function fitPaint(root){
  fitNames(root); fitFilt(root); ptsFit();
  // the line under a card's name is one line, always, on a phone and a computer: its colors, then the time owned, then the item count. where it doesn't all fit, things
  // are left out in this order until it does: an accent shown only where it fits; the words between the colors ("with", "over"); the item count; the time owned;
  // the word "stripes"; any accent (its color and name: the bar shows it); an interior of any color; and past that the line is cut at its end (.clip). .cut: a color was left out, so the opened card says the colors in full (.pdup)
  // (and sent the time owned to a second line instead: no card's line does that now)
  // the one line that may still take two: an interior with a program's pill (cxx). once the count and the time have gone and it still doesn't fit, the interior takes the next line as it
  // always has (, .two: the color lines' own fitting below does it)
  (root || document).querySelectorAll('.vs > .vone').forEach(sm => { const vs = sm.parentNode, pl = sm.querySelector('.pline'); if (!pl) return;
    vs.classList.remove('noit', 'noown', 'noint', 'cut', 'clip', 'two'); pl.classList.remove('nowith', 'nostr', 'stack', 'stackp', 'split', 'noacc');
    if (!vs.getClientRects().length) return;
    const over = () => vs.scrollWidth > vs.clientWidth + 1, int = !!pl.querySelector('.pover + .ptsname');
    // (the cxx line's own steps, then on to the rows below as any line: it returned here, so an opened cxx card kept its hidden row of the whole color line, and its two lines)
    if (pl.querySelector('.pover + .ptsname .ptsp')) { for (const step of [() => { if (pl.classList.contains('pfit')) pl.classList.add('noacc'); }, () => { if (vs.querySelector('.vsi')) vs.classList.add('noit'); }, () => { if (vs.querySelector('.vbsep')) vs.classList.add('noown'); }, () => vs.classList.add('two')]) { if (!over()) break; step(); } }
    else {
    const steps = [() => { if (pl.classList.contains('pfit')) pl.classList.add('noacc'); }, () => { if (pl.querySelector('.pwith')) pl.classList.add('nowith'); },
      () => { if (vs.querySelector('.vsi')) vs.classList.add('noit'); }, () => { if (vs.querySelector('.vbsep')) vs.classList.add('noown'); },
      () => { if (pl.querySelector('.pstr')) pl.classList.add('nostr'); }, () => { if (pl.querySelector('.pacc')) pl.classList.add('noacc'); }, () => { if (int) vs.classList.add('noint'); }, () => vs.classList.add('clip')];   // (the accent, its color and "with", goes before the interior: the bar shows the stripes)
    for (const step of steps) { if (!over()) break; step(); }
    // (then what was left out early comes back where the later cuts made room: "stripes", the words between the colors, the time owned, the item count)
    // (not once the line is cut at its end: cut, it can't overflow, so everything would come back into the cut line, "lava orange with cxx o")
    if (!vs.classList.contains('clip')) [[pl, 'noacc'], [pl, 'nostr'], [pl, 'nowith'], [vs, 'noown'], [vs, 'noit']].forEach(([el, k]) => { if (!el.classList.contains(k)) return; el.classList.remove(k); if (over()) el.classList.add(k); });
    // (.cut, worked out once it has all settled: an interior, an accent (but one shown only where it fits, as on the home page) or the line's end left out)
    vs.classList.toggle('cut', vs.classList.contains('noint') || vs.classList.contains('clip') || (pl.classList.contains('noacc') && !pl.classList.contains('pfit')));
    }
    // (the opened card's whole color line is in the body only while this line leaves a color out: hidden, it still stood first in the body, and the rows after it
    // took it for their first row (the specs drew a line under the body's own, two lines). kept aside, and put back where it was if a later fit leaves a color out)
    const card = vs.closest('.veh'), pd = card && card.querySelector('.vbody > .pdup'), cut = vs.classList.contains('cut');
    if (pd && !cut) { vs._pd = {n: pd, at: pd.nextSibling, in: pd.parentNode}; pd.remove(); }
    else if (!pd && cut && vs._pd && vs._pd.in.isConnected) { const k = vs._pd; k.in.insertBefore(k.n, k.at && k.at.parentNode === k.in ? k.at : null); }
  });
  // (a line with an again chip and no colors in it, a price and the time owned: one line too. the time owned and items are left out where the chip doesn't fit beside them)
  (root || document).querySelectorAll('.vs').forEach(vs => { if (!vs.querySelector(':scope > .agp') || vs.querySelector(':scope > .vone')) return; vs.classList.remove('noown'); if (vs.getClientRects().length && vs.scrollWidth > vs.clientWidth + 1) vs.classList.add('noown'); });
  // the invite line under the gate's buttons keeps only its first sentence where both wouldn't fit on one line
  (root || document).querySelectorAll('.gfine').forEach(f => {
    const full = f.dataset.full || (f.dataset.full = f.textContent), i = full.indexOf('. ');
    f.textContent = full; const r = document.createRange(); r.selectNodeContents(f);
    if (i > 0 && new Set([...r.getClientRects()].map(q => Math.round(q.top))).size > 1) f.textContent = full.slice(0, i + 1);
  });
  // the logged-out garage's "2009 porsche 911 turbo" drops "turbo" where the full name would wrap to a second line (a narrow phone); the full name comes back when there's room
  (root || document).querySelectorAll('.gdc .vn, .gswap .vn').forEach(vn => {
    const full = vn.dataset.full || (vn.dataset.full = vn.textContent), m = /^(.* porsche 911) turbo$/.exec(full); if (!m) return;
    vn.textContent = full; const r = document.createRange(); r.selectNodeContents(vn);
    if (new Set([...r.getClientRects()].map(q => Math.round(q.top))).size > 1) vn.textContent = m[1];
  });
  (root || document).querySelectorAll('.pline').forEach(pl => {
    if (pl.closest('.vone') && !pl.closest('.vs.two')) return;   // (a card's one line under its name: fitted above, never onto a second line, but for .two)
    const pn = pl.querySelector('.ptsname'); if (!pn || !(pl.querySelector('.pwith') || pl.querySelector('.pstr'))) return;
    pl.classList.remove('nowith', 'nostr', 'stack', 'stackp', 'split', 'noacc');
    const wraps = () => pl.getBoundingClientRect().height > pn.getBoundingClientRect().height * 1.6;
    if (!wraps()) return;
    if (pl.classList.contains('pfit')) { pl.classList.add('noacc'); if (!wraps()) return; }   // (an accent shown only where it fits: off first, before anything else gives way)
    if (pl.querySelector('.ptsp')) {
      // a color line with a pts or cxx pill that doesn't fit on one line: the stripes (or accent) stay on the exterior's line and the interior takes the next one ("over" dropped);
      // where the exterior and its stripes don't fit together either, every color has a row of its own and "with" is dropped too, so the pills line up
      const kids = [...pl.children].filter(e => e.classList.contains('ptsname')), sn = pl.querySelector('.pwith:not(.pover) + .ptsname'), inn = pl.querySelector('.pover + .ptsname');
      if (sn && inn && kids[0] !== sn) {
        // (measured on the line as it wraps by itself: the stripes on the exterior's row, neither name broken over two lines, means the two fit together)
        const a = kids[0].getBoundingClientRect(), b = sn.getBoundingClientRect(), one = inn.getBoundingClientRect().height * 1.6;
        if (Math.abs(a.top - b.top) < 2 && a.height < one && b.height < one) { pl.classList.add('split', 'stackp'); return; }
      }
      pl.classList.add('nowith', 'stack', 'stackp'); return;
    }
    pl.classList.add('nowith');
    if (!wraps()) return; pl.classList.add('nostr');
    if (wraps()) { pl.classList.add('stack'); pl.classList.remove('nostr'); }   // (stacked, each color has a line to itself: its "stripes" comes back)
  });
}
// a plate whose lettering has to squeeze to fit SAMPLE shows another sample instead (1234, or a shorter one): SAMPLE_FOR, by look
const SAMPLE_FOR = dict({capress: '1234', njanimal: '1234'});
const sampleFor = style => SAMPLE_FOR[style] || 'SAMPLE';
