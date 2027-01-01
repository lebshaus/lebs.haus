/* ---------- admin tools ---------- */
// an email address the admin's page may draw as a mailto: link: an address alone (the server's own check for a new one). one saved before with "?cc=...&body=..."
// after it is shown as words, not a link that would open a message already filled in
const MAIL_OK = /^[^\s@?&#%<>"`\\]+@[^\s@?&#%<>"`\\]+\.[^\s@?&#%<>"`\\]+$/;
let A = null, aBusy = false;
// the red dot's last stop: the badge on the profile tab and on the admin pill say "something is new", and the card it is in wears the dot on its heading.
// opening admin marks everything seen on the server, so the answer carries when the admin last looked (seen) and whose invite code has run hot since (hot);
// AN keeps the first of those for this visit to admin (a reload after a tap would otherwise clear the dots at once). a card's dot goes when its new rows are deleted, or on the next visit
let AN = null;
const bkLate = () => { const b = A && A.backup; return !!b && !!(b.late || b.cloud && b.cloud.late); };   // (a backup that has stopped: the server says so, backupLate)
const aNew = k => k === 'backup' ? bkLate() : !!AN && (k === 'people' ? (A.users || []).some(u => AN.hot.has(u.username)) : (A[k] || []).some(x => x.created > AN.seen));
const aHead = (k, t) => aNew(k) ? `<h2 class="hnew">${t}<i class="mudot" aria-label="${k === 'backup' ? 'needs attention' : 'new'}"></i></h2>` : `<h2>${t}</h2>`;
let aAgain = false, aVer = 0;
// a new invite is in the list as soon as the server has made it (at the top, where the list puts the newest), then admin is read again behind it: it waited
// for that whole read, a few seconds (and a held name's invite for two saves and two reads)
async function invNew(body){
  const j = await api('admin/invite', body).catch(() => ({ok: false, error: NO_REACH}));
  if (!j.ok) { toast(j.error || 'didn’t work'); return; }
  if (A && view === 'admin') { A.invites.unshift({code: j.code, created: Date.now(), reserved_name: body.reserved_name || null, color: null, used: 0, used_by: null, made_by: null, max_uses: body.max_uses || null, uses: 0}); render(); }
  loadAdmin();
}
async function loadAdmin(){
  if (aBusy) { aAgain = true; return; } aBusy = true;   // (asked again while one is out, e.g. right after making an invite: it goes again as soon as that one is back, or the new row waited for a refresh)
  const j = await api('admin').catch(() => ({ok: false, error: NO_REACH}));
  aBusy = false;
  if (aAgain) { aAgain = false; return loadAdmin(); }
  // opening admin counts as seeing new waitlist requests, so the red badge on your profile dot goes away (all but a stopped backup's, which stays until a copy is made)
  if (j.ok) { A = j; aVer++; srcAsk(); if (typeof j.seen === 'number') { if (!AN) AN = {seen: j.seen, hot: new Set()}; (j.hot || []).forEach(u => AN.hot.add(u)); } const w = bkLate() ? 1 : 0; if (ME && (ME.waitlist_new || 0) !== w) setMe(Object.assign({}, ME, {waitlist_new: w})); if (view === 'admin' && !typingInMain()) render(); } else toast(j.error || 'couldn’t load');
}
// keep the people count current while admin tools are open
setInterval(async () => {
  if (view !== 'admin' || document.hidden || !A) return;
  const v0 = aVer, j = await api('admin').catch(() => null);
  if (!j || !j.ok || view !== 'admin' || v0 !== aVer || aBusy) return;   // (a fuller load came in meanwhile, e.g. a new invite: this older answer would put it back)
  const grew = j.users.length !== A.users.length || j.invites.length !== A.invites.length;
  A = j; if (AN) (j.hot || []).forEach(u => AN.hot.add(u));
  const el = document.getElementById('pcount'); if (el) el.textContent = j.users.length;
  if (grew && !typingInMain()) render();
}, 15000);
// every named color the pickers offer, for the admin's search: the main lists (with the built-in names taken off left out), then each make's own
let aColQ = '';
const aColAll = () => { const dc = dealerColors(), built = new Set(PTS.map(x => 'e|' + x[0]).concat(INT_PTS.map(x => 'i|' + x[0]))), seen = new Set(), out = [];
  const add = (l, x, mk) => { const k = l + '|' + x[0] + '|' + (mk || ''); if (seen.has(k)) return; seen.add(k); out.push({l, n: x[0], h: hex6(x[1]), mk: mk || '', b: !mk && built.has(l + '|' + x[0])}); };
  // (a name the main list shows only because one make brought it is listed once, as that make's)
  const mainE = new Set(PTS.map(x => x[0]).concat(siteColors().e.map(x => x[0]), dc.e.filter(x => !x[2]).map(x => x[0]), EXT_COLORS.map(x => x[0]))), mainI = new Set(INT_PTS.map(x => x[0]).concat(siteColors().i.map(x => x[0]), dc.i.filter(x => !x[2]).map(x => x[0])));
  ptsAll('').forEach(x => { if (mainE.has(x[0]) || !dc.e.some(y => y[2] && y[0] === x[0])) add('e', x); }); intAll('').forEach(x => { if (mainI.has(x[0]) || !dc.i.some(y => y[2] && y[0] === x[0])) add('i', x); }); dc.e.filter(x => x[2]).forEach(x => add('e', x, x[2])); dc.i.filter(x => x[2]).forEach(x => add('i', x, x[2]));
  (Array.isArray(dc.w) ? dc.w : []).forEach(x => add('w', x, x[2]));   // (the shared wheel finishes, each its own entry: a wheel's "silver" beside the paint's)
  return out; };
const aColFind = q => { q = String(q || '').trim().toLowerCase(); if (q.length < 1) return []; const all = aColAll(), a = all.filter(c => c.n.startsWith(q)), b = all.filter(c => !c.n.startsWith(q) && (c.n.includes(q) || c.mk.startsWith(q))); return a.concat(b).slice(0, 40); };
// a name no paint has yet can be added from here: a hex box and "add", after whatever the search found. it goes on the paints' list (the one stripes and wheels
// read too), not the interiors'
const aColNew = q => { q = String(q || '').trim().toLowerCase().slice(0, 56); return q.length >= 2 && q[0] !== '#' && !aColAll().some(c => c.l === 'e' && !c.mk && c.n === q) ? q : ''; };
const aColAddHTML = q => { const n = aColNew(q); return n ? `<span class="acadd"><label class="icol"><i class="pdot icol0"></i><input class="achex mono" placeholder="hex" maxlength="7" autocomplete="off" autocapitalize="none" spellcheck="false" aria-label="hex for ${esc(n)}"></label><button class="chip" data-act="cadd" data-n="${esc(n)}">add ${esc(n)}</button></span>` : ''; };
const aColHex = v => { v = String(v || '').trim().toLowerCase().replace(/^#/, ''); return /^([0-9a-f]{3}|[0-9a-f]{6})$/.test(v) ? '#' + (v.length === 3 ? [...v].map(x => x + x).join('') : v) : ''; };
const aColHTML = q => aColAddOn(q, aColFind(q).map(c => `<button class="chip" data-act="cdel" data-l="${c.l}" data-n="${esc(c.n)}" data-mk="${esc(c.mk)}" data-b="${c.b ? 1 : ''}" aria-label="${esc(c.n)}${c.mk ? ', ' + esc(c.mk) : ''}. remove"><i class="cdot" style="background:${esc(c.h)}"></i>${esc(c.n)}${c.mk ? ` <small class="cmk">${esc(c.mk)}</small>` : ''}${c.l === 'i' ? ' <small class="cmk">interior</small>' : c.l === 'w' ? ' <small class="cmk">wheels</small>' : ''}<small>×</small></button>`).join(''));
function aColAddOn(q, found){ return found || aColAddHTML(q); }   // (the add option only when the typed name matches nothing: with any match showing, the name may already be there under a longer one)
// suggested colors: the named colors on dealers' cars that the lists don't have as they are, for the admin to approve, change or dismiss. folded away until
// opened, and nothing is read until "check for new colors" is pressed: the server sends each color once ([list, make, name, hex], nothing of the car or its owner), and
// what the lists already answer is left out here, where the lists are (sugOf). nothing is kept of a check but what is approved or dismissed
const aSug = {open: false, rows: null, busy: false, edit: ''};
const SUG_KIND = {e: 'paint', i: 'interior', w: 'wheels'};
// one of the server's rows against what the pickers offer a car of that make for that kind of color: null when there is nothing to review, else the color with the
// hex the lists give that name now (`cur`, '' for a name they don't have). left out: the same hex as the lists'; a hex that is only the basic dot of a color word in the
// name ("arena red" saved as plain red: what an import gives a name it doesn't know, not a color someone chose); a hex the lists give the name without its program's
// word or its wheel size (how an import looks a name up); and a name that is a basic color word alone ("silver" wheels, a "black" interior), which names no one color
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
// approve (with the name and hex as changed, while a row is being edited), or dismiss: the row goes, and the lists on this page are the server's new ones at once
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
let aNames = false;   // (the reserved and blocked names: folded away until opened, a count and "show")
// the people whose rows are open (their buttons showing): kept while the page is redrawn, as after a button is pressed
const pplOpen = new Set();
// a person's row opens and shuts as a vehicle card does: the row itself grows or shrinks to its measured height (open or shut, measured with nothing set) on the
// cards' own timing (VEH_MS, VEH_EASE), its overflow hidden while it moves, so the buttons stand where they will be and the row's moving edge uncovers or covers them (when open,
// the row's own 10px of padding is under them: the last of the move uncovers only that). opening, they fade in as an opening card's insides do (.pin: gfade, .25s); shutting, they
// are held in place (.hold) and fade evenly over the whole move (.pout), so they are gone exactly as the row is shut. (their own box grew before, its overflow hidden and its edge
// on the buttons' feet: on the strong ease-out the buttons' last pixel came over the move's last 150ms, and they slid down 8px as they came)
// the row grows by whole screen pixels, as the sort row does (--so and --dp, and a line of buttons is a whole number of them: styles.css), and the browser doesn't hold
// the page to what is under it, as for a card (anchorOff). moved by part of a pixel, every row under it rounded its words and its dot on their own, and the words shifted
function pplTog(li){
  const c = li.querySelector('.achips'), u = li.dataset.u, on = !li.classList.contains('open'); if (!c) return;
  if (on) pplOpen.add(u); else pplOpen.delete(u);
  li.setAttribute('aria-expanded', on); anchorOff(VEH_MS + 200);
  const h0 = li.getBoundingClientRect().height;   // (where the row is now: mid-move too, when pressed again)
  const end = () => { li.classList.remove('hold'); c.classList.remove('pin', 'pout'); li.removeAttribute('style'); };
  end(); li.classList.toggle('open', on);
  if (SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const h1 = li.getBoundingClientRect().height;
  if (on) c.classList.add('pin'); else { li.classList.add('hold'); c.classList.add('pout'); }
  li.style.overflow = 'hidden'; li.style.height = `calc(${h0}px + round(var(--so) * ${h1 - h0}px, var(--dp)))`; li.getBoundingClientRect();   // (a browser without round() opens it at once)
  li.style.transition = `--so ${VEH_MS}ms ${VEH_EASE}`; li.style.setProperty('--so', 1);
  afterTrans(li, '--so', end);
}
const BKDOT = '<i class="rdot" aria-label="needs attention"></i>';   // (beside the line that needs the admin: the copy that is late, or the button that makes the key it is missing)
// when a backup was made, as the backup card says it: "12/7, 3:17 am"
const bkWhen = t => { const d = new Date(t); return (d.getMonth() + 1) + '/' + d.getDate() + ', ' + d.toLocaleTimeString('en-US', {hour: 'numeric', minute: '2-digit'}).toLowerCase(); };
// (the backup card's "cloud copy" row: when the nightly copy was last saved into the site's storage bucket, on a site that has one. "last download with key" is the last one
// fetched with the download key, by the script on the admin's computer: with only that row, a nightly job that had stopped showed nowhere)
// ("last download with key" shows only once a download key has been made: it never counts "download backup now", so on a site with no key it said "none yet" after a download that worked)
// admin's way into the home page page: one of the home page's cars, from any slot, drawn as its real card the way the home page draws it (hcMake, vehCard), on a european
// plate that reads HOME PAGE (plateHTML's v.euro). pressing it, or enter, opens the home page page. a new car each time admin is opened (admin's data is fetched again then, A is null),
// the same one while admin is drawn again, and a new one if the list has changed. with no cars on the list, the plain "home page" row
// a phone's card (600px and narrower, the site's phone width) is too narrow for the wider plate beside a car's name: there a california default plate reading HOME stands in
// its place. both are drawn, the european one first, and the css shows one (AHP_PHONE); crossing that width, the card's line is fitted again for the plate it now has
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
// the plate is wider than a garage plate, so on a narrow card a car's paint can be too long for its line even alone (fitPaint cuts it at its end, .clip): such a car is swapped
// for another from the list, each car tried once, when admin is drawn
function ahpFit(){
  const cars = homeCars(), tried = new Set(); let w;
  while ((w = main.querySelector('.a-hp')) && w.querySelector('.vs.clip') && AHP) {
    tried.add(AHP.hn); const left = cars.filter(c => !tried.has(c.n)); if (!left.length) return;
    AHP = ahpMake(gpick(left)); w.outerHTML = ahpCard(); fitPlates(main.querySelector('.a-hp'));
  }
}
// the settings card's row on the code this site is built from, on a site whose site.json has a "source": shown only once the server has read a newer
// version in that repository than this site runs (SRC_V: asked each time admin's data is, the server keeps its answer an hour), a link row to it, with a pill at its right saying this site's version and the newer one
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
  <section class="card a-col"><h2>named colors</h2><div class="arow"><div class="atw sm acs"><input id="acq" placeholder="search ${aColAll().length.toLocaleString('en-US')} colors" autocapitalize="none" autocomplete="off" spellcheck="false" maxlength="40"></div></div><p class="hint">every name the color pickers offer: paints, stripes and wheels, then interiors. a make after a name is that make's own. × takes it off the lists (cars saved with it keep their color). a name that matches nothing can be added with its hex.</p><div class="chips acres"></div><div class="sgw">${sugHTML()}</div></section>   ${''/* (the named colors, searched, each removable after a yes) */}
  </div><div class="aside ar">
  <section class="card a-ppl">${aHead('people', `people (<span id="pcount">${A.users.length}</span>)`)}<ul class="list alist">${A.users.map(u => `<li class="ai ${pplOpen.has(u.username) ? 'open' : ''}" data-act="ppl" data-u="${esc(u.username)}" tabindex="0" aria-expanded="${pplOpen.has(u.username)}">${dot(u.color, '', u.username)}<span class="t"><b><a class="ulink" href="/@${esc(u.username)}" data-act="auser" data-u="${esc(u.username)}">@${esc(u.username)}</a>${vb(u)}</b><small>${u.role === 'admin' ? 'admin · ' : ''}joined ${short(iso(new Date(u.created)))}, ${new Date(u.created).getFullYear()}${u.inv_code ? ` · <span class="${u.inv_uses > 5 ? 'ivhot' : ''}">invited ${u.inv_uses}</span>${u.inv_frozen ? ' · paused' : ''}` : ''}</small></span><i class="aarr" aria-hidden="true"></i><span class="achips">${u.inv_code ? `<button class="chip ${u.inv_frozen ? 'on' : ''}" data-act="ivfreeze" data-u="${esc(u.username)}" data-on="${u.inv_frozen ? 1 : 0}" aria-pressed="${!!u.inv_frozen}">${u.inv_frozen ? 'unpause invite' : 'pause invite'}</button>` : ''}<button class="chip vchip ${u.verified ? 'on' : ''}" data-act="verify" data-u="${esc(u.username)}" aria-pressed="${!!u.verified}">${u.verified ? 'verified' : 'verify'}</button>${u.role === 'admin' ? '' : `<button class="chip ${u.sample ? 'on' : ''}" data-act="sample" data-u="${esc(u.username)}" aria-pressed="${!!u.sample}">${u.sample ? 'sample' : 'make sample'}</button>`}${u.role === 'admin' ? '' : `<button class="chip ${u.kind === 'dealer' ? 'on' : ''}" data-act="dealer" data-u="${esc(u.username)}" aria-pressed="${u.kind === 'dealer'}">${u.kind === 'dealer' ? 'dealer' : 'make dealer'}</button>`}${u.role === 'admin' ? '' : `<button class="chip" data-act="loginlink" data-u="${esc(u.username)}">login link</button><button class="chip" data-act="reset" data-u="${esc(u.username)}">reset password</button><button class="chip" data-act="acsv" data-u="${esc(u.username)}">add from a csv</button>`}</span>${u.role === 'admin' ? '' : `<button class="xdel" data-act="deluser" data-u="${esc(u.username)}" aria-label="delete @${esc(u.username)}">${XSVG}</button>`}</li>`).join('')}</ul></section>
  </div><div class="aside al">
  ${ahpCard()}   ${''/* (the home page editor's way in: the top of the left column, first on a phone. in the settings card it was a link row among switch rows, a size bigger than their words) */}
  <section class="card a-wl">${aHead('waitlist', `waitlist (${(A.waitlist || []).length})`)}${(A.waitlist || []).length ? `<ul class="list alist">${A.waitlist.map(w => `<li class="ai wli"><span class="t"><b><a href="https://instagram.com/${encodeURIComponent(w.ig)}" target="_blank" rel="noopener">@${esc(w.ig)}</a></b><small>${short(iso(new Date(w.created)))}, ${new Date(w.created).getFullYear()}${w.email ? (MAIL_OK.test(w.email) ? ` · <a class="wlem" href="mailto:${esc(w.email)}">${esc(w.email)}</a>` : ' · ' + esc(w.email)) : ''}</small>${w.name || w.color ? `<span class="wlwant">${w.color && /^#[0-9a-f]{3}$/.test(w.color) ? `<i class="wlwd" style="background:${w.color}"></i>${esc(w.color)}` : ''}${w.name && w.color ? ' · ' : ''}${w.name ? 'wants @' + esc(w.name) : ''}</span>` : ''}<span class="wlmsg">${esc(w.msg)}</span></span><button class="xdel" data-act="wldel" data-id="${w.id}" data-ig="${esc(w.ig)}" aria-label="remove @${esc(w.ig)} from the waitlist">${XSVG}</button></li>`).join('')}</ul>` : '<p class="hint">no requests right now. they show up here when someone joins from the sign up page.</p>'}</section>
  <section class="card a-fb">${aHead('feedback', `feedback (${(A.feedback || []).length})`)}${(A.feedback || []).length ? `<ul class="list alist">${A.feedback.map(f => `<li class="ai wli">${f.username ? dot(f.color, '', f.username) : ''}<span class="t"><b>${f.username ? `<a class="ulink" href="/@${esc(f.username)}" data-act="auser" data-u="${esc(f.username)}">@${esc(f.username)}</a>` : 'a deleted account'}</b><small>${short(iso(new Date(f.created)))}, ${new Date(f.created).getFullYear()}</small><span class="wlmsg">${esc(f.msg)}</span></span><button class="xdel" data-act="fbdel" data-id="${f.id}" aria-label="remove this feedback">${XSVG}</button></li>`).join('')}</ul>` : '<p class="hint">nothing yet. it shows up here when someone taps “submit feedback” on their profile.</p>'}</section>
  <section class="card a-pr">${aHead('plates', `plate requests (${(A.plates || []).length})`)}${(A.plates || []).length ? `<ul class="list alist">${A.plates.map(r => `<li class="ai wli">${r.username ? dot(r.color, '', r.username) : ''}<span class="t"><b>${esc(r.state)}</b><small>${short(iso(new Date(r.created)))}, ${new Date(r.created).getFullYear()}${r.username ? ` · <a class="ulink" href="/@${esc(r.username)}" data-act="auser" data-u="${esc(r.username)}">@${esc(r.username)}</a>` : ''}</small><span class="wlmsg">${esc(r.name)}</span></span><button class="xdel" data-act="prdel" data-id="${r.id}" aria-label="remove this plate request">${XSVG}</button></li>`).join('')}</ul>` : '<p class="hint">no requests right now. they show up here from “request a plate” on the plates page.</p>'}</section>   ${''/* (always there, as the waitlist and feedback are: an empty one says where its rows come from) */}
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
// the admin's "home page" page (admin → "home page", the top of the left column): what the logged out home page draws from, three columns like admin: the cars in the middle, the selected car's
// settings on the right, every plate on the left (tap a plate's picture to give it to, or take it from, the selected car; the box on its right keeps it in or out of the random rotation).
// HOME_CARS is where the cars start: eight (slots 1 to 3, the first in, four in rotation); once anything is changed the list is saved to the site (settings 'homecars'), that list is what this
// page shows, and the logged out page draws its cards from it (gateFromSite, hcMake and gateSwap). a car's slot (w) gives it its place there.
// (a color's name may start with its program's word, "pts maritime blue": the card draws it as the pill beside the name)
// each: [name, its slot, colors ('pts' = any exterior color, or a list: a color's name, or [name, hex, first year, last year, the name on the card with that color]),
// plates ([state, look] pairs; none = any checked plate), more (o: the colors' odds, s / so: stripes [name, hex, the color it goes with] and their odds, i / io: interiors [name, hex, and maybe the
// color it goes with and that color's years, for a color named twice with different years], sd: its accents only where the color line fits them (on a computer only before), t: the third card's price and items)]
const HOME_CARS = [
  ['2007 – 2009 porsche 911 turbo', 'slot 1', P911.map(x => [x[0], x[1]]), [['california', '']]],
  // (the sedan and its wagon, half each: each color in the north american years it was sold; black sapphire metallic the rarest, 1% a model, the rest 7%; the three
  // interiors a third each with any color)
  ['2004 – 2007 volvo s60r', 'slot 2', [['titanium grey metallic', '#6b6e70', 2004, 2007], ['mystic silver metallic', '#acb2c3', 2004, 2005], ['black sapphire metallic', '#1f2022', 2004, 2007], ['passion red', '#d9011f', 2004, 2007], ['flash green metallic', '#77bfcf', 2004, 2005], ['magic blue metallic', '#172448', 2005, 2007], ['electric silver metallic', '#d6d5cc', 2006, 2007], ['sonic blue metallic', '#0054aa', 2006, 2007],
    ['titanium grey metallic', '#6b6e70', 2004, 2007, 'volvo v70r'], ['mystic silver metallic', '#acb2c3', 2004, 2005, 'volvo v70r'], ['black sapphire metallic', '#1f2022', 2004, 2007, 'volvo v70r'], ['passion red', '#d9011f', 2004, 2007, 'volvo v70r'], ['flash green metallic', '#77bfcf', 2004, 2005, 'volvo v70r'], ['magic blue metallic', '#172448', 2005, 2007, 'volvo v70r'], ['electric silver metallic', '#d6d5cc', 2006, 2007, 'volvo v70r'], ['sonic blue metallic', '#0054aa', 2006, 2007, 'volvo v70r']], [['washington', '']],
    {o: [7, 7, 1, 7, 7, 7, 7, 7, 7, 7, 1, 7, 7, 7, 7, 7], note: 'the s60r and the v70r 50% each: every color 7% a model, black sapphire metallic 1% (the rarest), in a year that color was sold',
     i: [['atacama', '#d5743c'], ['nordkap', '#32425b'], ['gobi', '#ddd6bc']], io: [null, null, null]}],
  // (the bike: each color in the years it was sold. the early ones (2000 to 2003) in titan silver or deep black have a yellow seat, the later ones (2004 to 2007) in iceberg silver or deep
  // black an orange one; yellow and avus blue metallic (its hex the bmw paint's, #2d5272) have the plain black seat, so none shown. the dakar, under its own model name, is one of two blues with a white accent (aura white early, white aluminum matte metallic later),
  // only where the line has room for it (sd), and no colored seat)
  ['2000 – 2007 bmw f650gs', 'slot 3', [['yellow', '#ffdd52', 2000, 2007], ['titan silver', '#c5d1dd', 2000, 2003], ['deep black', '#141617', 2000, 2003], ['avus blue metallic', '#2d5272', 2000, 2003], ['iceberg silver metallic', '#c8d2de', 2004, 2007], ['deep black', '#141617', 2004, 2007],
    ['desert blue', '#0849db', 2000, 2003, 'bmw f650gs dakar'], ['blue metallic', '#1c4e97', 2004, 2007, 'bmw f650gs dakar']], [['california', 'camoto'], ['oklahoma', 'basic'], ['washington', '']],
    {o: [20, 15, 5, 15, 20, 5, 10, 10], note: 'yellow and iceberg silver 20% each, titan silver and avus blue 15%, each dakar blue 10%, each deep black 5% (the rarest), in a year that color was sold',
     i: [['yellow', '#e4ba32', 'titan silver', 2000, 2003], ['yellow', '#e4ba32', 'deep black', 2000, 2003], ['orange', '#e37d5b', 'iceberg silver metallic', 2004, 2007], ['orange', '#e37d5b', 'deep black', 2004, 2007]],
     t: {lo: 350000, hi: 650000, since: '2023-01-01', items: [{n: 'michelin anakee adventure 2 tires', s: ['michelin tires + tubes', 'michelin tires'], p: 45000}, {n: 'bmw 15w-50 oil + oil filter (5,000 miles)', s: ['oil change (5,000 miles)', 'oil change'], p: 9500}]}}],
  ['2016 porsche 911 r', 'first in', [['gt silver metallic', '#c6cad0'], ['lava orange', '#ff4200'], ['pts meissen blue', '#bfd7e2'], ['pts dark sea blue', '#101537']], [['colorado', ''], ['new york', '']],
    {o: [70, 20, 5, 5], note: 'gt silver metallic 70% with green, red, cxx blue or cxx yellow stripes (a quarter each), lava orange 20% with cxx orange stripes, pts meissen blue 5% with cxx black, pts dark sea blue 5% with cxx white',
     s: [['green', '#03c363', 'gt silver metallic'], ['red', '#f32320', 'gt silver metallic'], ['cxx blue', '#264493', 'gt silver metallic'], ['cxx yellow', '#fff004', 'gt silver metallic'], ['cxx orange', '#feaf4e', 'lava orange'],
       ['cxx black', '#111111', 'pts meissen blue'], ['cxx white', '#f4f4f1', 'pts dark sea blue']], so: [null, null, null, null, null, null, null]}],
  // (half the time its own bordeaux red metallic, half any of mercedes's designo paints that have a hex)
  ['1999 mercedes-benz g500 cabriolet', 'rotation', [['bordeaux red metallic', '#6c1a20'], 'designo'], [], {o: [50, 50]}],
  ['1969 – 1973 porsche 911s', 'rotation', ['sand beige', 'aubergine', 'tangerine', 'irish green'], [['california', 'cablack'], ['california', 'cablue'], ['california', 'cagolden']]],
  ['2011 porsche 911 gt3 rs 4.0', 'rotation', ['pts azzurro california metallic', 'pts linden green', 'pts essmann green', 'pts maritime blue', 'pts pastel orange'], []],
  // (slot 3 holds three bikes that take turns, each with the same two items (the r1200gs's tires have no tubes), each on california's motorcycle plate, oklahoma's basic or washington's, a third each)
  ['2010 – 2013 bmw r1200gs adventure', 'slot 3', [['magma red', '#cc0000'], ['smoke grey metallic matte', '#919693'], 'individual'], [['california', 'camoto'], ['oklahoma', 'basic'], ['washington', '']],
    {t: {lo: 700000, hi: 950000, since: '2023-01-01', items: [{n: 'michelin anakee adventure 2 tires', s: ['michelin tires'], p: 45000}, {n: 'bmw 15w-50 oil + oil filter (5,000 miles)', s: ['oil change (5,000 miles)', 'oil change'], p: 9500}]}}],
  ['2015 bmw f800gs adventure', 'slot 3', [['kalamata metallic matte', '#6b5a32'], 'individual'], [['california', 'camoto'], ['oklahoma', 'basic'], ['washington', '']],
    {o: [50, 50], t: {lo: 700000, hi: 850000, since: '2023-01-01', items: [{n: 'michelin anakee adventure 2 tires', s: ['michelin tires + tubes', 'michelin tires'], p: 45000}, {n: 'bmw 15w-50 oil + oil filter (5,000 miles)', s: ['oil change (5,000 miles)', 'oil change'], p: 9500}]}}]
];
// a color's hex by its name, from the site's lists (an unknown name has none)
const hpHex = n => { const b = progStrip(n, ''); return ([...EXT_COLORS, ...P911, ...PTS].find(x => x[0] === b && x[1]) || [n, ''])[1]; };   // (a program's word before the name isn't part of it)
const hpRow = x => Array.isArray(x) ? x.slice() : [x, hpHex(x)];
const hpDefault = () => (homeOwn() && homeOwn().cars || HOME_CARS).map(([name, when, c, ps, more]) => { const m = /^(\d{4})(?: – (\d{4}))? (.+)$/.exec(name);
  const car = {n: m[3], y: [+m[1], +(m[2] || m[1])], w: when, note: '', c: Array.isArray(c) ? c.map(hpRow) : c, p: ps.map(x => x.slice()), ...(more ? JSON.parse(JSON.stringify(more)) : {})};
  const o = homeOwn(); if (o && o.up) o.up(car); return car; });
let HP = {sel: 0, cars: null, t: 0, cx: -1, sx: -1, open: {}};
const hpKept = () => { try { const d = JSON.parse(localStorage.getItem(HP_DRAFT) || 'null'); return Array.isArray(d) && d.length ? d : null; } catch (e) { return null; } };
const hpCars = () => {
  if (HP.cars) return HP.cars;
  const up = cars => { const o = homeOwn(); let ch = false; if (o && o.up) cars.forEach(c => { if (o.up(c)) ch = true; }); return ch; };   // (a list saved in an older shape is brought up to this one, and saved)
  const kept = hpKept();
  if (kept) { HP.cars = kept; up(HP.cars); hcSlots(HP.cars); hpSave(); return HP.cars; }   // (what this browser still had waiting for the server)
  if (homeSaved()) { HP.cars = JSON.parse(JSON.stringify(homeSaved())); if (up(HP.cars) | hcSlots(HP.cars) | !!hpColors(HP.cars)) hpSave(); return HP.cars; }   // (or its cars have a named color the site hasn't kept yet)
  return HP.cars = hpDefault();
};
const hpLook = l => l ? (PLATE_STYLES_ALL.find(x => x[0] === l) || [0, l])[1] : 'default';
// a car's colors as a list ('pts' = any exterior color = an empty list)
const hpList = c => Array.isArray(c.c) ? c.c : [];
// a car's colors made its own list (out of "any exterior color": the list shown is kept), with an odds list beside it (o: a percent or null per color)
const hpOwn = car => { if (!Array.isArray(car.c) || car.m) { car.c = hpList(car).map(x => x.slice()); if (!Array.isArray(car.o) || car.o.length !== car.c.length) car.o = car.c.map(() => null); delete car.m; delete car.b; delete car.ob; }
  if (!Array.isArray(car.o) || car.o.length !== car.c.length) car.o = car.c.map(() => null);
  return car; };
const hpPct = x => String(Math.round(x));   // (whole percents: a pill is as wide as "100%")
// the percent pill of one choice: k its place, w which list ('c' the colors, 'i' the interiors), v what's typed (or null), share what it comes to. all typed and not adding to 100, or typed past 100: the pills are outlined red
const hpPill = (w, k, v, share, bad) => `<label class="icol hcp${bad ? ' bad' : ''}"><input class="icolx hcpx" data-w="${w}" data-k="${k}" inputmode="numeric" maxlength="3" autocomplete="off" value="${v == null ? '' : v}" placeholder="${share == null ? '' : hpPct(share)}" aria-label="percent"><span>%</span></label>`;
const hpBad = (n, o) => { const t = Array.isArray(o) && o.length === n ? o : [], typed = t.filter(x => typeof x === 'number'), sum = typed.reduce((a, x) => a + x, 0); return sum > 100 || (n > 0 && typed.length === n && sum !== 100); };
// every change is also kept in this browser until the server has taken it (a save that fails, or a tab closed too soon, no longer loses the cars: the next time this page opens, the kept list is used and saved again)
const HP_DRAFT = 'lebs.hpdraft';
const hpDraft = (v) => { try { if (v) localStorage.setItem(HP_DRAFT, v); else localStorage.removeItem(HP_DRAFT); } catch (e) {} };
// what's sent: a color's years only as a whole pair, first no later than last (one being typed, or the wrong way round, waits on the page with its outline)
const hpClean = cars => cars.map(c => !Array.isArray(c.c) ? c : {...c, c: c.c.map(x => x[2] && x[3] && x[2] <= x[3] ? x : x[4] ? [x[0], x[1], 0, 0, x[4]] : [x[0], x[1]])});
// the site's named colors with the home page cars' colors folded in: a name no list has yet is added (so it stays when its car is deleted); a name a list already has
// keeps that list's hex, unless it is in `over` ([list, name, hex]: a color the admin just added by hand, which is a correction). null when nothing changes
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
// "2009 porsche 911 turbo" or "2007 – 2009 porsche 911 turbo" (a hyphen works too) -> years and name; null when it doesn't read that way
const hpParse = t => { const m = /^\s*(\d{4})(?:\s*[–-]\s*(\d{4}))?\s+(\S.*?)\s*$/.exec(t); if (!m) return null; const a = +m[1], b = m[2] ? +m[2] : a; return b < a ? null : {y: [a, b], n: m[3].toLowerCase()}; };
// the same sheet as add / edit vehicle: the name field (year make model), save, and a red delete link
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
