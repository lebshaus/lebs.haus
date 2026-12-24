/* ---------- search ---------- */
// type a name, get a card for everyone whose username starts with it; tap a card for their garage
let sq = '', sRes = null, sLast = 0, sBusy = false, sTop = false;   // (sTop: the box was emptied by deleting up top: the screen stays put; the clear button goes straight home)
const sCache = new Map(), S_KEEP = 120000;   // (a name searched in the last 2 minutes comes straight back: nothing asked of the server, so no one-a-second wait either, the same keep time as someone's garage)
let eggDark = false;   // the egg's dark search box is up: a redraw of the page keeps it (no flash of the white one)
function searchHTML(){
  return `<div class="srch ${sRes || sTop ? 'has' : ''} ${eggDark && !sRes && !sTop ? 'dark' : ''} ${pgFade && !sRes && !sTop ? 'in' : ''}">
    <div class="brand hbase${SITE_ID.house ? '' : ' nohouse'} ${altOn() ? 'alt' : ''}" data-t="${SITE_ID.name}" aria-hidden="${sRes || sTop ? 'true' : 'false'}"><span class="bwrap"><span class="bmark" data-t="${SITE_ID.name}">${NAME_CH.map((ch, i) => { ch = ch === ' ' ? '\u00a0' : ch; return `<span class="c${i}" data-c="${ch}">${ch}</span>`; }).join('')}</span>${SITE_ID.beta ? `<span class="bver" data-act="bver"><span class="vn" data-v="v${APP_VER}"></span></span>` : ''}<span class="bhouse" aria-hidden="true"><i class="bwall"><i class="bsh"><i></i></i></i><i class="broof"></i></span></span></div>
    <form id="sf" class="sbox ${sq || sTop ? 'filled' : ''} ${sq === '*' ? 'star' : ''}" autocomplete="off" role="search"><span>@</span><i class="sst" aria-hidden="true"></i><input id="sq" type="search" value="${esc(sq)}" placeholder="username" autocapitalize="none" autocomplete="off" spellcheck="false" enterkeyhint="search" maxlength="20" aria-label="search usernames"><button type="button" class="sclr" data-act="sclr" aria-label="clear search" tabindex="-1">clear</button></form>
    ${typeof searchExtraHTML === 'function' ? searchExtraHTML() : ''}
    <div id="sres" class="${sRes ? 'show' : ''}">${sResHTML()}</div></div>`;
}
function sResHTML(){
  if (!sRes || sRes.loading) return '';   // (loading: the page has already risen, the results fade in when they arrive)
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
// the page rises (or comes back down) in one layout change, and the slide itself is drawn by transforms, which run on the graphics chip at the screen's full rate (120hz on a
// phone that has it). before, the page's top padding and the wordmark box's height were animated, which re-lays-out the whole page on every frame, and the wordmark was put back
// frame by frame from script: about 20 frames a second on a phone. now: the new layout is set at once, the box (and the results under it) start where they were and glide to
// where they belong over the same .45s ease, and the wordmark is put back exactly where it sat, once (measured, not predicted, so it holds in every browser)
let brandGen = 0;
const SRCH_MS = 450;
function holdBrand(box, on){
  if (!box) return;
  const w = box.querySelector('.brand .bwrap');
  if (!w || box.classList.contains('has') === on) { box.classList.toggle('has', on); return; }
  const kids = [...box.children].filter(e => !e.classList.contains('brand'));
  const y0 = w.getBoundingClientRect().top + scrollY, s0 = kids.map(e => e.getBoundingClientRect().top);   // (where everything is on screen right now, mid-slide or not)
  kids.concat(box.querySelector('.brand') || [], w).forEach(e => (e.getAnimations ? e.getAnimations() : []).forEach(a => { if (a.id === 'srise') a.cancel(); }));
  const gen = ++brandGen;
  box.classList.add('snox');   // (the cursor is hidden first, and has been drawn hidden, before the layout changes: it was flashing at the new place for a frame)
  const go = () => {
  if (gen !== brandGen || !w.isConnected) return;
  box.classList.toggle('has', on);
  w.style.transform = 'none';
  const y = w.getBoundingClientRect().top + scrollY; w.style.transform = `translateY(${y0 - y}px)`;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // coming back down: the wordmark is only in view above the bar's top edge, so it appears as the bar slides down past it (the box is full height at once, so without this
  // the wordmark showed up at its spot while the bar was still up at the top, and the bar then slid over it). same .45s ease as the bar, so the edge it's cut at is the bar's own (only the bottom is cut: the roof above the box and the side labels stay)
  const mv = kids.findIndex((e, i) => Math.abs(s0[i] - e.getBoundingClientRect().top) >= .5);
  // (both ways use the bar's curtain: an animated clip with negative insets is ignored by safari, which then cut the roof off at the box's top on the way back down)
  // going up is the same thing backwards: the wordmark stays in view above the bar's top edge, and the bar sweeps it away as it rises (it used to vanish the instant the box shrank).
  // the bar carries a curtain in the page's color behind it, from its top edge down (css .rise): it rides the bar's own slide, so the edge it hides the wordmark at is the bar's
  // by construction. (an animated clip with negative insets did this in chrome but not on an iphone, where the wordmark stayed in view until the end)
  let cur = null;
  if (!still && mv >= 0) {
    box.classList.add('rise');
    cur = document.createElement('i'); cur.className = 'scurt'; cur.setAttribute('aria-hidden', 'true');
    cur.style.top = (kids[mv].getBoundingClientRect().top - box.getBoundingClientRect().top) + 'px'; cur.style.height = Math.abs(s0[mv] - kids[mv].getBoundingClientRect().top) + 'px'; box.insertBefore(cur, kids[mv]);   // (as tall as the bar travels: the wordmark never reaches further from the bar's top edge than that, and a taller curtain made the page scroll mid-slide)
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
// box emptied: drop the results and bring the start screen back
function clearSearch(home){
  sRes = null; if (home) sTop = false; sMoreWatch();
  holdBrand(main.querySelector('.srch'), sTop);
  const out = document.getElementById('sres');
  if (out) { out.classList.remove('show'); afterTrans(out, 'opacity', () => { if (!sRes) out.innerHTML = ''; }); }   // fade, then empty
}
/* the dark box is secretly a door: '@ username' turns into a lock and 'password'. type an invite code and press enter:
   a good one gets a green check and goes straight to sign up (/?invite=code); anything else gives the box a little shake */
const EYE_SVG = on => `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M1.8 10S5 4.5 10 4.5 18.2 10 18.2 10 15 15.5 10 15.5 1.8 10 1.8 10z"/><circle cx="10" cy="10" r="2.6"/>${on ? '' : '<path d="M3.5 3.5l13 13"/>'}</svg>`;
// the eye on the right shows or hides what's typed (pressing it keeps the cursor in the box)
function eyeBtn(f, q){
  const b = document.createElement('button'); b.type = 'button'; b.className = 'seye'; b.setAttribute('aria-label', 'show password'); b.innerHTML = EYE_SVG(false);
  b.addEventListener('pointerdown', e => e.preventDefault());
  b.addEventListener('mousedown', e => e.preventDefault());
  b.addEventListener('click', e => { e.preventDefault(); const show = !q.classList.contains('shown'); q.classList.toggle('shown', show); b.innerHTML = EYE_SVG(show); b.setAttribute('aria-label', show ? 'hide password' : 'show password'); q.focus({preventScroll: true}); });
  return b;
}
const LOCK_SVG = '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3.5" y="9" width="13" height="9" rx="2.2"/><path d="M6.5 9V6.6a3.5 3.5 0 0 1 7 0V9"/></svg>';
function sboxMode(pw, now){   // (now: at once, no fade: the page was just redrawn while the egg is on)
  const f = document.getElementById('sf'), q = document.getElementById('sq'); if (!f || !q) return;
  if ((f.dataset.pw === '1') === pw) return;
  f.dataset.pw = pw ? '1' : '0';
  if (typeof searchExtraSync === 'function') searchExtraSync();   // (a site's own extras under the box come and go with the egg)
  const at = f.querySelector('span'); if (!now) f.classList.add('swap'); clearTimeout(f._sw);
  // fade the old words out, swap them, fade the new ones in (half a second each way, inside the box's own one-second fade)
  const go = () => {
    if (pw) at.style.width = at.getBoundingClientRect().width + 'px'; else at.style.width = '';   // the lock takes exactly the @'s spot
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
// coming back with the browser's back button: the page returns exactly as it was left (faded out, the check showing, busy),
// so put the door back the way it was before the key was tried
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
    const eye = f.querySelector('.seye'); if (eye) eye.remove();   // the check takes the eye's place
    if (!f.querySelector('.sok')) f.insertAdjacentHTML('beforeend', '<i class="sok" aria-hidden="true">✓</i>');
    setTimeout(() => location.assign('/?invite=' + encodeURIComponent(code)), 900);
  } else { f.classList.remove('nope'); void f.offsetWidth; f.classList.add('nope'); }
}
async function doSearch(){
  { const f = document.getElementById('sf'); if (f && f.dataset.pw === '1') return tryInviteKey(); }
  const q = sq.trim().toLowerCase();
  if (!q || sBusy) return;
  sBusy = true;
  // the page rises the instant a name is sent, the results fade in when they arrive (nothing waits on the network before it moves)
  const mine = sRes = {q, loading: true}, t0 = performance.now(), y0 = (() => { const b = main.querySelector('.srch .sbox'); return b ? b.getBoundingClientRect().top : 0; })();
  if (view === 'search') {
    holdBrand(main.querySelector('.srch'), true);
    const inp = document.getElementById('sq'); if (inp) inp.blur();
    // iphone scrolls the page up to make room for the keyboard and doesn't always come back once it closes;
    // glide back to the top as the keyboard goes away (and once more after, in case it was still settling)
    [60, 400].forEach(ms => setTimeout(() => { if (view === 'search' && scrollY > 0) scrollTo({top: 0, behavior: 'smooth'}); }, ms));
  }
  let j; const hit = sCache.get(q);
  if (hit && Date.now() - hit.t < S_KEEP) j = hit.j;
  else {
    const wait = 1000 - (Date.now() - sLast);   // one search a second
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    sLast = Date.now();
    j = await api('search?q=' + encodeURIComponent(q)).catch(() => ({ok: false, error: NO_REACH}));
    if (j.ok) sCache.set(q, {t: Date.now(), j});
  }
  sBusy = false;
  if (sRes !== mine) return;   // (the box was cleared while it loaded: the start screen stays)
  // the results wait only until the box has stopped moving (watched frame by frame: it moved, then held still for two frames), so nothing is ever seen sliding
  // and nothing waits on the slide's slow last sub-pixel tail. if it never moves (already at the top), they go at once. 600ms at most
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
  if (out) {   // fade in, one card after another from the top
    out.classList.remove('show', 'stag'); out.innerHTML = sResHTML();
    out.querySelectorAll('.ucard, .empty').forEach((e, i) => e.style.animationDelay = (i * .05) + 's');   // (the garages' beat: 50ms apart)
    out.getBoundingClientRect(); out.classList.add('stag', 'show');
  }
  sMoreWatch();
}
// "*" (every public garage, for someone signed in) comes 20 at a time. the next 20 are asked for when the last card comes within 300px of the screen's foot,
// a second or more after the last ask (the server takes one search a second), and fade in under the others on the same beat. the whole list so far is what's kept
// for two minutes, so coming back to the page shows it as it was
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
  if (!j.ok) { addEventListener('scroll', sMoreWatch, {once: true, passive: true}); return; }   // (the ones that came stay; the next scroll asks again)
  const got = j.results || [], n0 = mine.list.length; mine.list.push(...got); mine.next = j.next || '';
  sCache.set(mine.q, {t: Date.now(), j: {ok: true, results: mine.list, next: mine.next}});
  const out = view === 'search' ? document.getElementById('sres') : null;
  if (out && got.length) { const box = document.createElement('div'); box.innerHTML = sCards(mine.list.slice(n0)); [...box.children].forEach((e, i) => { e.style.animationDelay = (i * .05) + 's'; out.appendChild(e); }); }
  if (!got.length && mine.next) return sMore();   // (a stretch of private garages: nothing to show from it, on to the next)
  sMoreWatch();
}
// someone else's garage, view only
let uView = null;
// opening someone's garage: the switch is instant and the page is whole when it appears (no pieces arriving later).
// to make that feel immediate, their garage starts loading the moment a finger (or mouse button) goes down on the card,
// which is usually enough time for it to arrive before the tap lands. garages you just looked at are kept for 2 minutes.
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
// a garage being opened (lebs.haus/@name, a garage's own address, a search result) that the server turned away for coming too soon after another garage from
// the same address (429: one a half second, 10-routes-open.js; several opened at once, or many people behind one shared address) is asked for once more, after
// U_AGAIN and up to U_SPREAD more at random, so garages opened together don't ask again together. the page stays as it was while it loaded. never more than once, and not
// at all if the visitor has gone somewhere else by then (still: the opener's say, before the wait and after it). the server's limit is the same: a garage asked for again
// is let through only where any request would be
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
// the search tab keeps its place like an iphone app's tabs: leave from someone's garage and come back, you're still there
// (same scroll); tap search again while in a garage to go back to the results; tap it on search itself and nothing happens
let searchMem = null;
// computers: the search page is ready to type on as soon as it shows. phones wait for a tap, so the keyboard doesn't pop up uninvited
function searchAutoFocus(){
  if (view !== 'search' || sRes || !DESK()) return;
  const q = document.getElementById('sq'); if (q && document.activeElement !== q) q.focus({preventScroll: true});
}
function searchTab(to){
  if (view === 'search' || view === 'user') searchMem = {v: view, y: scrollY};
  if (to !== 'search') return false;
  if (view === 'user') { view = 'search'; render(); scrollTo(0, 0); return true; }
  if (view === 'search') { if (!sRes) { const q = document.getElementById('sq'); if (sTop) { sq = ''; if (q) q.value = ''; const f = document.getElementById('sf'); if (f) f.classList.remove('filled'); clearSearch(true); } if (q) q.focus(); } return true; }   // on the search page: the tab puts you in the box (phones open the keyboard)
  if (searchMem) { view = searchMem.v === 'user' && uView ? 'user' : 'search'; render(); scrollTo(0, searchMem.y); if (view === 'search') sqOpenOut(); return true; }   // (logged out too: every tap on the dock's search icon, not only the first, which is the one that doesn't come through here)
  return false;
}
// the address bar follows along: someone's garage lives at lebs.haus/@name (shareable, and the back button works)
let lastView = '';
const curPath = () => { try { return decodeURIComponent(location.pathname).replace(/\/$/, '') || '/'; } catch (e) { return location.pathname; } };
const UROUTE = HOST_USER || (curPath().match(/^\/@([a-z0-9]{1,20})$/i) || [])[1];   // (on a username subdomain: its garage)
function syncPath(){
  const raw = location.pathname, here = curPath(), want = view === 'user' && uView ? '/@' + uView.name : view === 'admin' ? '/admin' : '/';   // (admin has an address of its own)
  // the tab says whose garage this is, as its shared link's preview does (the server titles /@name the same way); anywhere else, the site's name
  if (!document.documentElement.classList.contains('platespage')) document.title = view === 'user' && uView ? '@' + uView.name + ' on ' + SITE_ID.name : view === 'admin' ? 'admin' : SITE_ID.name;
  if (HOST_USER) return;   // (a username subdomain's address is the garage's own: it stays as it is)
  if (here === want) { if (raw !== want) history.replaceState(null, '', want + location.search); return; }   // tidy /%40name into /@name
  if (here !== '/' && here !== '/admin' && !here.startsWith('/@')) return;
  if (want === '/' || want === '/admin') history.replaceState(null, '', want + location.search);   // (admin's address replaces the page's, as / does: the back button isn't asked to step between them)
  else history.pushState(null, '', want);
}
addEventListener('popstate', () => {
  if (HOST_USER) return;   // (one garage, one address: nothing to step between)
  const m = curPath().match(/^\/@([a-z0-9]{1,20})$/i);
  if (m) { const n = m[1].toLowerCase(); if (!(view === 'user' && uView && uView.name === n)) { view = 'search'; openUser(n); } }
  else if (view === 'user') { view = 'search'; render(); scrollTo(0, 0); }
});
let uFrom = '';   // 'admin' when a garage was opened from admin's people list: its back button returns there
async function openUser(name){
  if (uOpening === name) return;   // a second tap while it's on its way does nothing
  uOpening = name;
  const hit = uCache.get(name), cached = hit && Date.now() - hit.t < U_KEEP;
  const j = await userGet(name, () => uOpening === name && (view === 'search' || (view === 'user' && uView && uView.pending === name)));   // (still wanted: the same two checks as here, under)
  if (uOpening !== name) return;   // they tapped someone else while it loaded
  uOpening = '';
  if (view !== 'search' && !(view === 'user' && uView && uView.pending === name)) return;   // or left search (an /@name link waits on a blank page instead)
  uView = {name, color: '', p: j.ok ? j.profile : null, err: j.ok ? '' : (j.status === 404 ? 'no one goes by @' + name : j.error)};
  const first = j.ok && !uSeen.has(name); uSeen.add(name);
  const wave = first && !matchMedia('(prefers-reduced-motion: reduce)').matches; if (wave) waveOn = true;
  view = 'user'; render(); scrollTo(0, 0);
  if (wave) uWave();
  // shown from the saved copy: check for changes behind the scenes and redraw only if something really changed
  if (cached) {
    const was = JSON.stringify(j), nj = await fetchUser(name, true);
    if (view === 'user' && uView && uView.name === name && nj.ok && JSON.stringify(nj) !== was) { uView.p = nj.profile; render(); }
  }
}
// a dealer's profile: sort (custom is the dealer's own order; year and price, tap again to flip) and a filter by where the car is.
// both are the garage's sort row: words that fade up from under the count and go bold when picked. one row open at a time
let uSort = null, uFilt = '', uRow = '', dplOpen = '';   // (dplOpen: the dealer card whose places are showing under its plate, by card key)
const DOWN = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5.5 8 10.5 13 5.5"/></svg>';
// (n: how many cars they have for sale. sort is offered from two up: one car, or none, has nothing to sort)
const dlrTools = (dl, n) => `<span class="gtools">${(dl.places || []).length < 2 ? '' : `<button class="gadd ufl ${uRow === 'filt' || uFilt ? 'on' : ''}" data-act="urow" data-k="filt" aria-label="filter by location">${DOWN}</button>`}${n >= 2 ? `<button class="sorttog ${uRow === 'sort' ? 'on' : ''}" data-act="urow" data-k="sort">sort</button>` : ''}</span>`;
// a filtered dealer's count says where: "3 vehicles at" and the place's name and state
// a dealer's count, built so as little as possible changes when the filter does: the number sits in a box as wide as the dealer's biggest count (max: every car for sale,
// drawn unseen under it; tabular digits, right-aligned against the word), so "vehicle" never moves; only the parts whose words changed fade in (the brand's "things arriving" .6s)
let uCntFade = false, uCntLast = null;
const dlrCount = (dl, n, max) => { const pl = uFilt ? (dl.places || []).find(x => x[0] === uFilt) : null, parts = [String(n), ' vehicle', n === 1 ? '' : 's', pl ? ' at ' + pl[1] + ', ' + pl[0] : ''];
  const last = uCntLast; uCntLast = parts;
  return parts.map((t, i) => { const f = uCntFade && last && last[i] !== t ? 'cfade' : ''; return i === 0 ? `<span class="cn"><i aria-hidden="true">${Math.max(max || 0, n)}</i><b class="${f}">${t}</b></span>` : !t ? '' : i === 1 ? t : `<span class="${f}">${esc(t)}</span>`; }).join(''); };
// brake calipers by name (lebs.haus's hexes): their dot is the left half of a circle
// miles as an odometer: a pill of six square boxes always showing, the number's digits filling them from the right
const ODO_N = 6;
const odoHTML = mi => { const d = String(Math.max(0, Math.round(+mi || 0))), n = Math.max(ODO_N, d.length), pad = Array(n - d.length).fill('');
  return `<span class="odo" aria-label="${Number(mi).toLocaleString('en-US')} miles">${[...pad, ...d].map(x => `<i>${x}</i>`).join('')}</span>`; };
const BRAKE_COLORS = dict({pccb: '#ffdd52', s: '#e73432', ...Object.fromEntries(BRK_COLORS.filter(c => !['pccb', 'red'].includes(c[0])))}), BRAKE_WORDS = dict({s: 'red'});   // (a dealer's calipers can be any of the picker's own, black, silver, gunmetal, yellow, pscb, by name)   // (s reads "red": "s" alone is too short)
const DLR_ORDER = 'featured';   // (the dealer's own order: the word isn't settled; "inventory" and "new arrivals" were the others)
const dlrRows = dl => `<div class="gsortrow ${uRow === 'sort' ? 'open' : ''}" data-r="sort">${[['year', 'year'], ['price', 'price'], ['custom', DLR_ORDER]].map(([k, t]) => { const on = (uSort ? uSort.by : 'custom') === k; return `<button class="${on ? 'on' : ''}" data-act="usort" data-k="${k}">${t}${on && k !== 'custom' ? `<i>${uSort.asc ? '↑' : '↓'}</i>` : ''}</button>`; }).join('')}</div>
  ${(dl.places || []).length < 2 ? '' : `<div class="gsortrow ${uRow === 'filt' ? 'open' : ''}" data-r="filt">${[...dl.places, ['', 'all']].map(([k, t]) => `<button class="${uFilt === k ? 'on' : ''}" data-act="ufilt" data-k="${esc(k)}">${esc(t)}</button>`).join('')}</div>`}`;
// "pts" in its pill: the letters' real ink (the t's top to the p's tail), measured in the page's own font, set to the pill's exact middle
// the search bar: the typed name (and the placeholder) has its tall letters (their tops to the baseline) on the bar's exact middle, and the @ its whole ink (moved down with the name, see below),
// measured on this very browser (on windows the name sat high next to the @). the baselines come from the page's own layout (a zero-height box on the line:
// in the @ itself, and in a copy of the box's line, which the browser lays out the same way), the ink from the letters drawn 16x
function inkRows(font, ch){   // a letter's ink, in px above (negative) / below the baseline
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
    // the box's line: a copy with the same font and line height, its baseline measured from its top, then centered as the box centers its line
    const ci = getComputedStyle(inp), cp = document.createElement('span'), mk = document.createElement('span');
    cp.style.cssText = `position:absolute;left:-9999px;top:0;display:inline-block;font:${ci.fontWeight} ${ci.fontSize} ${ci.fontFamily};line-height:${ci.lineHeight};letter-spacing:${ci.letterSpacing};white-space:pre`;
    mk.style.cssText = 'display:inline-block;width:0;height:0'; cp.textContent = 'x'; cp.appendChild(mk); document.body.appendChild(cp);
    const cr = cp.getBoundingClientRect(), b = mk.getBoundingClientRect().bottom - cr.top, ir = inp.getBoundingClientRect(); cp.remove();
    const pt = parseFloat(ci.paddingTop) || 0, pb = parseFloat(ci.paddingBottom) || 0, ch = ir.height - pt - pb - (parseFloat(ci.borderTopWidth) || 0) - (parseFloat(ci.borderBottomWidth) || 0);
    const base = ir.top + (parseFloat(ci.borderTopWidth) || 0) + pt + (ch - cr.height) / 2 + b, xi = inkRows(fontOf(inp), 'h');   // (the name is centered on its tall letters, from their tops to the line they sit on: centered on the small letters' bodies alone it read as too high)
    if (xi) R.setProperty('--sqy', (mid - (base + (xi[0] + xi[1]) / 2)).toFixed(2) + 'px');
    if (at && !at.classList.contains('lk') && at.textContent.trim() === '@') {
      const m2 = document.createElement('span'); m2.style.cssText = 'display:inline-block;width:0;height:0'; at.appendChild(m2);
      const ab = m2.getBoundingClientRect().bottom; m2.remove(); const ai = inkRows(fontOf(at), '@');
      const xx = inkRows(fontOf(inp), 'x'), down = xi && xx ? (xx[0] + xx[1]) / 2 - (xi[0] + xi[1]) / 2 : 0;   // (how far centering on the tall letters brought the name down from centering on the small ones)
      if (ai) R.setProperty('--say', (mid - (ab + (ai[0] + ai[1]) / 2) + down).toFixed(2) + 'px');   // (the @: its ink on the middle, then down with the name by that same amount, so the two stay as they were to each other)
    }
    // the "*" is drawn as a hidden vin's star is (.vst): a figure's width of the box's own font, its middle a figure's half in from where the words start, on the
    // bar's middle. the typed "*" is kept, unseen, spaced out to that same figure's width so the cursor stands after the star as after a letter
    const fig = document.createElement('span'); fig.style.cssText = `position:absolute;left:-9999px;top:0;font:${ci.fontWeight} ${ci.fontSize} ${ci.fontFamily};font-variant-numeric:tabular-nums;white-space:pre`;
    fig.textContent = '0'; document.body.appendChild(fig); const fw = fig.getBoundingClientRect().width; fig.textContent = '*'; const aw = fig.getBoundingClientRect().width; fig.remove();
    const x0 = ir.left - br.left - (parseFloat(getComputedStyle(sb).borderLeftWidth) || 0) + (parseFloat(ci.borderLeftWidth) || 0) + (parseFloat(ci.paddingLeft) || 0);
    R.setProperty('--ssw', fw.toFixed(2) + 'px'); R.setProperty('--ssx', (x0 + fw / 2).toFixed(2) + 'px'); R.setProperty('--sls', Math.max(0, fw - aw).toFixed(2) + 'px');
  } catch (e) {}
}
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => sboxFit());
// windows draws light letters on a dark fill heavier than dark letters on a light one (its text smoothing), so a white "pts" on a dark paint looked bigger than a black one beside it
// (seen in chrome on windows). there, the light pill's letters are set a step lighter to come out the same: see .win .ptsp.lt in the css
if (/Win/.test(navigator.platform || '')) document.documentElement.classList.add('win');
// the shift (px) that puts the body of the letters (the s: x-height to baseline) in the middle of b's pill, at the pill's own size, measured on this very browser:
// the baseline from the page's own layout (a zero-height inline box in the word), the s's real ink from a picture of it drawn 16x. (the p's tail and the t's top aren't counted: they'd pull the word up)
// (the letters' ink rows for a font size are the same every time, so each size is drawn and read once: that picture, 320 x 480 pixels read back, took most of the time a card swap or a redraw spent on a slow phone. kept only once the font is in, so a stand-in's letters are never remembered)
const PTS_INK = new Map();
const ptsFontIn = () => !document.fonts || [...document.fonts].every(f => !/Inter/.test(f.family) || f.status === 'loaded');   // (the font's file is in: not fonts.check, which says yes while the file is still on its way)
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
  const K = ink.K, inkTop = base - (20 * K - ink.top) / K, inkBot = base - (20 * K - ink.bot) / K;   // in px from the pill's top
  return { px: ph / 2 - (inkTop + inkBot) / 2, fs };
}
// (each size of pill is measured on its own: the cxx pill's 9px letters sit .5px differently from 12px ones scaled down, because a browser rounds a font's ascent and descent to whole pixels. a pill that is showing is measured, or else a hidden one of the same size: with no car's pts pill on the page the pills at the name boxes were left on the css's starting value, .7px higher than measured here)
function ptsFit(){
  const VARS = ['--ptsy', '--ptsye', '--ptsyp', '--ptsyx', '--ptsyo', '--ptsyc'], root = document.documentElement.style, keep = VARS.map(k => root.getPropertyValue(k)), hidden = [];
  const showing = sel => [...document.querySelectorAll(sel)].find(x => x.getClientRects().length);
  // (what is measured depends only on the font, the screen's pixel density, the page's width and the size of the pts pill showing (none: a hidden one), so once the font is in, the same four things mean the same answer and the measuring, which puts a dozen pills and probes in and out of the page, is left out. a redraw, a card swap or a drop used to pay for it every time)
  const sp0 = showing('.vn .ptsp:not(.cxxl) b'), key = [devicePixelRatio, innerWidth, sp0 ? getComputedStyle(sp0.parentNode).fontSize : '', ptsSnapOn() ? 'w' : ''].join('|');
  if (ptsFit.key === key && ptsFontIn()) { ptsSnap(); return; }
  ptsFit.key = null;
  const hide = (cls, word, fs) => { const h = document.createElement('div'); h.setAttribute('aria-hidden', 'true'); h.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;pointer-events:none;font-size:' + (fs || 12) + 'px'; h.innerHTML = `<span class="ptsp ${cls}"><b>${word || (cls ? 'cxx' : 'pts')}</b></span>`; document.body.appendChild(h); hidden.push(h); return h.querySelector('b'); };
  try {
    root.setProperty('--ptsy', '0px'); root.setProperty('--ptsye', '0em'); root.setProperty('--ptsyp', '0em'); root.setProperty('--ptsyx', '0px'); root.setProperty('--ptsyo', '0px'); root.setProperty('--ptsyc', '0px');   // (measured with no shift on the letters)
    const a = ptsShift(showing('.vn .ptsp:not(.cxxl) b') || hide('')), c = ptsShift(hide('cxxp'));   // (the 9px cxx pill of a 12px color line: measured on a hidden one, since a showing one may be in the open card's 16px row, with 12px letters)
    // (the pills a card has besides the pts one at a dealer's name: the color line's "pts" at its 12px line (9px letters), a dealer's large "cxx" (12px letters, as the pts pill's), and both in the open card's 14px color row (10.5px letters). each size and word on its own: see above)
    const set = (v, m, em) => { if (m) root.setProperty(v, em ? (ptsQ(m.px) / m.fs).toFixed(4) + 'em' : ptsQ(m.px).toFixed(3) + 'px');   // (an em shift snapped to the screen's pixels too, at the pill's own size: unsnapped, windows set the small pills' letters a pixel high)
    else { const k = keep[VARS.indexOf(v)]; k ? root.setProperty(v, k) : root.removeProperty(v); } };
    const m = [ptsShift(hide('cxxp isp', 'pts')), ptsShift(hide('cxxl', 'cxx')), ptsShift(hide('cxxp isp', 'pts', 14)), ptsShift(hide('cxxp', 'cxx', 14))];   // (all four measured before any is set: a set one would shift the next probe)
    set('--ptsyp', m[0], true); set('--ptsyx', m[1]); set('--ptsyo', m[2]); set('--ptsyc', m[3]);
    if (a) root.setProperty('--ptsy', ptsQ(a.px).toFixed(3) + 'px'); else keep[0] ? root.setProperty('--ptsy', keep[0]) : root.removeProperty('--ptsy');
    const e = c || a;   // (the same shift in the letters' own size, for a pill set smaller than the pts one: the cxx pill in a color line)
    if (e) root.setProperty('--ptsye', (ptsQ(e.px) / e.fs).toFixed(4) + 'em'); else keep[1] ? root.setProperty('--ptsye', keep[1]) : root.removeProperty('--ptsye');
    if (ptsFontIn()) ptsFit.key = key;
  } catch (err) { keep.forEach((v, i) => v ? root.setProperty(VARS[i], v) : root.removeProperty(VARS[i])); } finally { hidden.forEach(h => h.remove()); }
  ptsSnap();
}
// windows (the s/t's pill still looked uncentered): measured, the letters sat 1 screen pixel higher in one pill than in the next. the pills
// are the same, but each card starts at a fraction of a pixel, and the browser sets letters on whole pixels while it draws a pill's edge at the fraction, so the letters land a
// pixel up or down from pill to pill. there, each pill is moved the fraction that puts its top on a whole screen pixel, and the letters' shift is a whole number of them, so
// every pill draws the same. (other devices, where a pixel is too fine to see this, are left exactly as they were)
const ptsWin = () => document.documentElement.classList.contains('win');
// a mac's chrome does the same at 2x: a pill's letters were one screen pixel high against its edges. snapped there too (a phone or tablet is left as it was)
const ptsMac = /Mac/.test(navigator.platform || '') && !(navigator.maxTouchPoints > 1);
const ptsSnapOn = () => ptsWin() || ptsMac;
const ptsQ = v => { const d = devicePixelRatio || 1; return ptsSnapOn() ? Math.round(v * d) / d : v; };
// a word with tall letters and none that hang below the line (individual, exclusive, manufaktur) reads high when its small letters are centered: its ink reaches
// up and not down. such a pill's word sits lower by half of what the tall letters add (inter's l is .7275em tall, its x .5459em: half the difference, .0908em),
// which puts the word's whole ink in the middle. a word with a hanging letter (pts, designo) or none of either (cxx, mso) is balanced already
const PTS_ASC = .0908;
function ptsAsc(root){ (root || document).querySelectorAll('.ptsp > b').forEach(b => { const t = b.textContent, p = b.parentNode, on = ptsSnapOn() && /[bdfhklt]/.test(t) && !/[gjpqy]/.test(t);   // (only where the pills are snapped to screen pixels, a computer: on a phone's finer screen the small letters' centering already reads centered, and the lowered word read low)
  p.classList.toggle('asc', on); if (on) { const fs = parseFloat(getComputedStyle(p).fontSize); p.style.setProperty('--ptsa', ptsQ(PTS_ASC * fs).toFixed(3) + 'px'); } }); }
function ptsSnap(root){ ptsAsc(root); if (!ptsSnapOn()) return; const d = devicePixelRatio || 1;
  (root || document).querySelectorAll('.ptsp').forEach(p => { p.style.transform = ''; const t = p.getBoundingClientRect().top; p.style.transform = `translateY(${(Math.round(t * d) / d - t).toFixed(3)}px)`; }); }
// (the pill is always inter, so it is measured in inter, once the font is really in: before that the css's own -1.45px, inter's measured value, holds)
if (document.fonts && document.fonts.load) document.fonts.load('650 12px Inter').then(() => ptsFit()).catch(() => {});
function uRowSet(k){
  uRow = uRow === k ? '' : k;
  main.querySelectorAll('.gsortrow[data-r]').forEach(row => {
    const t = row.style.transition; row.style.transition = 'none'; row.style.maxHeight = 'none';   // its real height, measured unseen (as toggleSort does)
    const h = row.getBoundingClientRect().height; row.style.maxHeight = ''; row.getBoundingClientRect(); row.style.transition = t;
    document.documentElement.style.setProperty('--sorth', h + 'px'); row.classList.toggle('open', row.dataset.r === uRow);
  });
  const sb = main.querySelector('.sorttog[data-act="urow"]'), fb = main.querySelector('.gadd.ufl');
  if (sb) sb.classList.toggle('on', uRow === 'sort'); if (fb) fb.classList.toggle('on', uRow === 'filt' || !!uFilt);
}
