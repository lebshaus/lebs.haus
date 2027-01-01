// a computer with room beside the vehicle card: the middle card keeps its own color picker; tapping the exterior's +
// swaps the dots for the custom picker (square, hex, name, as before) in place, and the named colors card slides out on the left.
// "add more details" puts purchase price and date in a card that slides out on the right
function sideSetup(b, pe, cust, chips, fold, on, sync, any){
  const S = {on: false, ext: false, w: {}};   // (on stays false: the custom panel, stripes and interior all stay in the middle card)
  if (!VEH_WIP || !(sheet.classList.contains('center') || sheet.classList.contains('inl')) || !DESK() || sideRoom() < SIDE_MIN) return S;
  let sd = document.getElementById('side'); if (!sd) { sd = document.createElement('div'); sd.id = 'side'; document.body.appendChild(sd); }
  clearTimeout(sd._t); sd.innerHTML = ''; sd.className = 'live';
  const wrap = cls => { const w = document.createElement('div'); w.className = 'sdw ' + cls; w.innerHTML = '<div class="scard"></div>'; sd.appendChild(w); return w; };
  S.wrap = wrap;   // (wrap: a new white card in the right column, for whoever asks: the specs below)
  const swatch = pe.querySelector('.cswatch');
  pe._slide = Object.assign(show => {
    if (!show || S.ext) return;   // (once open it stays: the dots are gone, the named colors are on the left)
    S.ext = true; sheet.classList.add('sidemode');
    ptsSlide(swatch, swatch.getBoundingClientRect().height, false); ptsSlide(cust, 0, true);
    tgt = pe; draw('', []); sideAnim(S.w.left, true, 'xl');
  }, {on: () => S.ext});
  // the left: every named color, as a card from the main card's top down to just above the tab bar. the name box being typed in filters it,
  // and a tap on a color picks it for that box's picker (the exterior's, or stripes' / interior's when one of theirs was last typed in)
  let sl = document.getElementById('sidel'); if (!sl) { sl = document.createElement('div'); sl.id = 'sidel'; document.body.appendChild(sl); }
  clearTimeout(sl._t); sl.className = 'live'; sl.innerHTML = `<div class="sdw sl" hidden><div class="scard"><div class="sheet-h">named colors<span class="ncount">${ptsAll().length.toLocaleString('en-US')}+ colors</span></div><div class="nlist"></div></div></div>`;   // (the count is the list's own, counted when it opens: it grows as named colors are added)
  const nl = sl.querySelector('.nlist'); S.w.left = sl.firstChild;
  let tgt = pe;
  const draw = (q, m) => { const all = (q || '').trim().length > 1 ? m : ptsAll(), cur = tgt.dataset.pts || '';
    nl._m = all; nl.innerHTML = all.map((p, i) => `<button type="button" class="ptsopt${p[0] === cur ? ' on' : ''}" data-i="${i}"><i style="background:${ptsDot(p)}"></i>${esc(p[0])}</button>`).join('') || '<p class="ptsnone">not on our list. you can still name it</p>'; };
  nl.addEventListener('pointerdown', e => e.preventDefault());   // (the cursor stays in the name box)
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
  if (now) fin(); else sd._t = setTimeout(fin, 450);   // (fades with the main card's own .45s)
}
addEventListener('resize', sidePos); addEventListener('scroll', () => { if (!sheet.classList.contains('inl')) sidePos(); }, {passive: true});   // (in the garage the main card scrolls with the page)
// add vehicle in the garage itself (every screen): the cars' insides fade out, leaving white cards; the white cards slide together into one,
// the size of the add vehicle card, where the first car was; the card's insides fade in. closing runs it backwards: the card empties to white
// and splits back into the cars (a new one included), whose insides fade back in. no darkened page and no card over the page
const INL_FADE = 250, INL_MOVE = 450, INL_IN = 500;   // (insides: the panels' .25s fade; the cards moving: a page moving, .45s ease)
// [estimate] opening and closing start the slide at the tap. opening: the first car's white copy grows into the card while the others' copies rise under it, and every car's words fade where they are, in INL_XF_MIN to INL_XF_MAX ms (the lower the car, the quicker), and the card's own words arrive over INL_IN ms once the copies have landed. closing: the card's words are gone in .12s (the sheet's rule in the css) and the copies leave INL_SPLIT ms after the tap
const INL_XF_MIN = 100, INL_XF_MAX = 140, INL_SPLIT = 40, INL_LEFT = 2;   // (the card's words start to arrive when the copies land, as the cars' words do when closing, on the same .5s curve: open and close take the same time)
// [estimate] the words of the card (opening) and of the cars (closing) start to arrive a little before the copies have landed, so that the first words anyone can see arrive as they do. landed is worked out from the move's own curve (easeAt) and how far the farthest copy has to go: the time it is within INL_LEFT px of its place, the shadow's own 2px offset (a sliver that thin under a card is its shadow). the words' lead is the time the arriving curve (cubic-bezier(.45, 0, .25, 1) over INL_IN, the same as the css and the closing's) takes to get to INL_SEE of its way, the faintest share taken as seen
const INL_SEE = .1;
const INL_LEAD = (() => {
  const B = (a, b, t) => 3 * a * t * (1 - t) * (1 - t) + 3 * b * t * t * (1 - t) + t * t * t; let lo = 0, hi = 1;
  for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (B(0, 1, m) < INL_SEE) lo = m; else hi = m; }
  return Math.round(B(.45, .25, (lo + hi) / 2) * INL_IN);
})();
function inlLand(far){   // ms after the slide starts when the words start to arrive
  if (far <= INL_LEFT) return 0;
  let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if ((1 - easeAt(m)) * far > INL_LEFT) lo = m; else hi = m; }
  return Math.max(0, Math.round(hi * INL_MOVE) - INL_LEAD);
}
const inlEdge = (a, b) => Math.max(Math.abs(a.left - b.left), Math.abs(a.top - b.top), Math.abs(a.right - b.right), Math.abs(a.bottom - b.bottom));   // (the most any one edge of a copy has to move)
let inlShowQ = [];   // (what the add card's sheet wants run when its words start to arrive, in inlMerge: the cursor going into the name box)
let sheetInl = null, inlBusy = false, inlRO = null, inlRun = 0;   // (inlRun: which opening or closing is current; a later one, or inlAbort, ends the earlier one's timers)
// only the cars on screen take part (the active ones: sold cars and the sold heading just fade); the rest simply fade away and back
const inlCards = () => [...main.querySelectorAll('.vlist:not(.soldlist) .card.veh')].filter(c => { const r = c.getBoundingClientRect(); return r.height && r.bottom > 0 && r.top < innerHeight; });
const inlMark = cs => main.querySelectorAll('.vlist .card.veh').forEach(c => c.classList.toggle('imerge', cs.includes(c)));
function inlTarget(){
  if (view !== 'garage' || !ME || !main.querySelector('.gbar')) return null;
  const cs = inlCards(), ref = cs[0] || main.querySelector('.vlist:not(.soldlist) .card.veh') || main.querySelector('.gwelcome') || main.querySelector('.addwrap'); if (!ref) return null;
  const list = cs[0] ? cs[0].closest('.vlist') : ref, lr = list.getBoundingClientRect(), rr = ref.getBoundingClientRect();
  return {left: lr.left + scrollX, top: rr.top + scrollY - sortRoom(), width: lr.width};   // (where the first car is with the sort row gone: it goes once the card is up, inlMerge)
}
function inlGhost(r, card, op){   // a car's white card (its background, corners and shadow) at a place on the page; with a car, a copy of the car's insides in it too, which fade on their own
  const g = document.createElement('div'); g.className = 'ighost vlist' + (dragMode() ? ' dragmode' : '');   // (a copy of a card with its dots has them too: its plate hopped to the side and the dots cut out as the copy came)
  Object.assign(g.style, {left: r.left + scrollX + 'px', top: r.top + scrollY + 'px', width: r.width + 'px', height: r.height + 'px'});
  if (card) { const c = card.cloneNode(true); c.removeAttribute('id'); c.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')); c.classList.add('igc');
    Object.assign(c.style, {width: card.getBoundingClientRect().width + 'px', opacity: op}); g.appendChild(c); }
  document.body.appendChild(g); return g;
}
const inlMove = (g, l, t, w, h) => Object.assign(g.style, {left: l + 'px', top: t + 'px', width: w + 'px', height: h + 'px'});
function inlFit(){   // the page is at least as long as the card (it may be taller than the cars it took the place of)
  if (!sheet.classList.contains('inl')) return;
  const mt = main.getBoundingClientRect().top + scrollY, b = Math.max(...['#sheet', '#side.pg', '#sidel.pg'].map(q => { const e = document.querySelector(q); return e ? e.getBoundingClientRect().bottom : 0; })) + scrollY;   // (the side cards too)
  main.style.minHeight = Math.ceil(b - mt + parseFloat(getComputedStyle(main).paddingBottom)) + 'px';
}
// opening: the first car's white copy grows into the card (.45s) while the other cars' copies rise under it; their words fade where they are (the lowest quickest); the card's insides fade in on top (.5s, the arriving curve) once the copies have landed, and the card's own white takes over from the copies at the end
function inlMerge(t){
  inlBusy = true; const run = ++inlRun, live = () => run === inlRun; const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cs = inlCards(), rs = cs.map(c => c.getBoundingClientRect()); inlMark(cs);
  main.classList.add('inlx'); main.offsetHeight; main.classList.add('inlmode', 'bodyoff');   // (the cars' insides and everything under them fade; the cars that don't merge go whole)
  if (inlRO) inlRO.disconnect(); inlRO = new ResizeObserver(inlFit); inlRO.observe(sheet); inlFit();
  const h = sheet.getBoundingClientRect().height;
  if (still || !cs.length) { main.classList.add('ghosted'); sheet.classList.add('open'); const q = inlShowQ; inlShowQ = []; setTimeout(() => q.forEach(f => f()), INL_MOVE); setTimeout(() => { if (live()) { inlBusy = false; sortShut(); } }, INL_FADE); return; }
  // (the card grows down out of the first car while the cars below rise into it: every car's white copy goes to the card's place at the tap, the first car's drawn last, on top, so
  // the card is its growth and the others rise up under it. each car's words are their own layer just over its own copy and under the next car's: they stay where they are and fade there, and a copy
  // rising from below covers the words it passes; nothing of one car draws over another)
  const gs = [], ts = []; cs.map((c, i) => i).slice(1).concat(0).forEach(i => { gs[i] = inlGhost(rs[i]); ts[i] = inlGhost(rs[i], cs[i], 1); ts[i].classList.add('itxt'); });
  main.classList.add('ghosted'); gs.concat(ts).forEach(g => g.getBoundingClientRect());
  const to = t.top - inlUp, far = Math.max(1, ...rs.map(r => r.top - rs[0].top));   // (inlUp: a phone's card is up in the header's place from the start, see inlLift) (far: how far below the first car the lowest is)
  gs.forEach((g, i) => {   // (the slide starts now; a car's words go in INL_XF_MIN to INL_XF_MAX ms by how far below the first car it is: the first the most, the lowest the least; ease-out. the first car's strip of paint colour is in them, and left on its own it looks like a nail on the growing card)
    const d = Math.round(INL_XF_MAX - (INL_XF_MAX - INL_XF_MIN) * (rs[i].top - rs[0].top) / far);
    Object.assign(ts[i].firstChild.style, {transition: `opacity ${d}ms ease-out`, opacity: 0}); g.classList.add('mv'); inlMove(g, t.left, to, t.width, h); });
  const dest = {left: t.left - scrollX, top: to - scrollY, right: t.left - scrollX + t.width, bottom: to - scrollY + h}, show = inlLand(Math.max(...rs.map(r => inlEdge(r, dest)))), q = inlShowQ; inlShowQ = [];
  setTimeout(() => { if (!live() || !sheet.classList.contains('inl')) return; sheet.classList.add('bare', 'open'); q.forEach(f => f()); }, show);   // (its insides only: the copies under it are its white for now; the moment the words start, a little before they have landed)
  setTimeout(() => { if (!live()) return; sheet.classList.remove('bare'); document.querySelectorAll('.ighost').forEach(g => g.remove()); inlBusy = false; sortShut(); }, show + INL_IN + 20);   // (the sort row's words faded with everything over the cards; the row itself goes now, unseen)
}
// closing: the card's insides fade (.3s); two-thirds in, empty white copies of the cars slide out of it to their places (.45s); once they're there, everything on
// each car (its paint strip, name, plate, all the closed card shows) fades in where it is, together, over INL_IN (.5s, the arriving curve), with every other car's words;
// the real cars take over when that's done. nothing on a car slides; .5s was chosen over .3s and .6s
function inlSplit(){
  inlBusy = true; const run = ++inlRun, live = () => run === inlRun; const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const r = sheet.getBoundingClientRect(), g0 = inlGhost(r);   // (the card's white, under its insides while they fade)
  sheet.classList.add('bare'); sheet.classList.remove('open'); main.classList.remove('kbup'); document.documentElement.classList.remove('inllock');   // (a phone's card that was up: the header comes back as the cars do, and the page is free again)
  const end = () => { document.querySelectorAll('.ighost').forEach(g => g.remove()); main.classList.remove('ghosted', 'inlmode', 'bodyoff'); main.style.minHeight = '';
    setTimeout(() => { if (!live()) return; main.classList.remove('inlx'); inlBusy = false; }, 600); inlReset(); };
  if (still) { end(); return; }
  setTimeout(() => {
    if (!live()) return;
    if (view !== 'garage') { end(); return; }
    const cs = inlCards(); inlMark(cs); main.classList.remove('bodyoff');   // (measured now: a car just added is one of them; the cars that don't merge come back whole as these move)
    const rs = cs.map(c => c.getBoundingClientRect());
    if (!rs.length) { g0.classList.add('mv', 'out'); setTimeout(() => { if (live()) end(); }, INL_FADE); return; }
    const gs = cs.map((c, i) => inlGhost(r, c, 0)); g0.remove(); gs.forEach(g => g.getBoundingClientRect());
    gs.forEach((g, i) => { g.classList.add('mv'); inlMove(g, rs[i].left + scrollX, rs[i].top + scrollY, rs[i].width, rs[i].height); });
    main.style.minHeight = '';
    const land = inlLand(Math.max(...rs.map(x => inlEdge(r, x))));   // (when the words start, a little before the copies have landed: inlLand)
    setTimeout(() => { if (!live()) return; gs.forEach(g => { g.firstChild.style.transition = `opacity ${INL_IN}ms cubic-bezier(.45,0,.25,1)`; g.firstChild.style.opacity = 1; }); main.classList.add('inlin'); main.classList.remove('inlmode'); }, land);   // (landed: every car's insides and every other car's words, together)
    setTimeout(() => { if (!live()) return; document.querySelectorAll('.ighost').forEach(g => g.remove()); main.classList.remove('ghosted'); main.style.minHeight = ''; setTimeout(() => { if (!live()) return; main.classList.remove('inlx', 'inlin'); inlBusy = false; }, 50); inlReset(); }, land + INL_IN);
  }, INL_SPLIT);
}
// a phone's add card and the room it has. the card's own place is where the first car was (sheet._top0). it goes up from there, the username and the
// "N vehicles" line fading out under it (.3s) as it moves (.45s ease, a page moving), for two reasons:
// - the keyboard (on an iphone the keyboard and the bar over it covered "add to garage"): while a box of the card has the cursor,
//   the card sits at the header's own top; if it still reaches under the keyboard (the screen's visible part, visualViewport) it goes up by what's left (inlMore)
// - its own height: taller than the room between its place and the tab bar (the colors' picker open), it goes up by what it's over, as far as its own gap
//   under the top of the screen (the safe area's edge). before, the page was moved instead, and the page could be dragged a long way into empty room
// and the page is held still while the card is up (html.inllock), as it is while a car is edited; only a card that
// can't fit even at the top (a very short phone) leaves the page free, or "add to garage" couldn't be reached
let inlUp = 0, inlUpT = 0, inlMoreT = 0, inlKb = false, inlX = 0;
const inlSafe = () => { const p = document.createElement('i'); p.style.cssText = 'position:fixed;top:0;left:0;width:0;height:env(safe-area-inset-top,0px);visibility:hidden'; document.body.append(p); const h = p.getBoundingClientRect().height; p.remove(); return h; };
const inlGap = () => { if (sheet._top0 != null) return sheet._gap || 0; const gs = main.querySelector('.gbar .gsum'); return gs ? sheet.getBoundingClientRect().top - gs.getBoundingClientRect().bottom : 0; };
// (the card's place on the screen, the most it can go up, and how far a card h tall reaches past its room over the tab bar from that place)
// (inlSy: where the page was when the card opened. the page is held there; a short phone's page, left free, is brought back to it when the card fits again)
const inlSy = () => sheet._sy0 != null ? sheet._sy0 : scrollY;
const inlRoom = h => { const nav = document.querySelector('nav'), gap = inlGap(), baseY = (sheet._top0 != null ? sheet._top0 : parseFloat(sheet.style.top) || 0) - inlSy(), navY = nav && !nav.hidden && nav.getBoundingClientRect().height ? nav.getBoundingClientRect().top : innerHeight;
  return {baseY, gap, cap: Math.max(0, baseY - inlSafe() - gap), need: baseY + h + gap - navY}; };
// (for whoever sizes what's in the card: how much shorter a card h tall must be to fit. a phone's card can go up first; a computer's stays where it is)
const inlOver = h => { const m = inlRoom(h); return DESK() ? m.need : m.need - m.cap; };
function inlPlace(hFinal, now){
  if (!sheet.classList.contains('inl') || DESK() || sheet._top0 == null) return;
  const hd = main.querySelector('header.top'); if (!hd) return;
  const m = inlRoom(hFinal || sheet.offsetHeight), ht = hd.getBoundingClientRect().top + scrollY - inlSy(), hdY = Math.max(ht, ht + inlSy());   // (the header's top on the screen, or where it sits with the page at its top when the page is scrolled past it)
  if (!inlKb) inlX = 0;
  const fit = Math.max(0, Math.min(m.need, m.cap)), kb = inlKb ? Math.min(m.cap, Math.max(0, m.baseY - hdY) + inlX) : 0, up = Math.max(fit, kb);
  { const lock = m.need <= m.cap + .5, de = document.documentElement; if (lock && !de.classList.contains('inllock') && Math.abs(scrollY - inlSy()) > .5) scrollTo({top: inlSy(), behavior: 'smooth'}); de.classList.toggle('inllock', lock); }
  if (up > .5) main.classList.add('kbfade', 'kbup'); else main.classList.remove('kbup');
  // (a small nudge up at the end, a few pixels: the picker was measured twice, as it opened and once it was open, 552.0 then 552.3px tall, and
  // the second, 0.2px from the first, started the .45s move over again from wherever the card was, 12px short: it drifted up the rest after it seemed done. now a move
  // that's under way to within a pixel of the new place carries on, and the last fraction is set when it lands, with no move of its own)
  const nt = sheet._top0 - up, ct = parseFloat(sheet.style.top), left = (sheet._mvEnd || 0) - performance.now();
  if (!now && isFinite(ct) && Math.abs(nt - ct) < 1) { inlUp = up; clearTimeout(sheet._fixT); const fix = () => { if (!sheet.classList.contains('inl')) return; sheet.classList.remove('kbmv', 'kbfit'); sheet.style.top = nt + 'px'; };
    if (left > 0) sheet._fixT = setTimeout(fix, left + 20); else fix(); if (inlKb) inlMore(); return; }   // (landed already: the fraction is set at once)
  // (a raise for the picker's own height moves with the picker: its .24s and curve, so the card's bottom stays over the tab bar as the box under it grows (at the .45s the
  // keyboard's raise takes, it went 44px under the tab bar halfway and came back); the keyboard's raise keeps .45s ease, a page moving)
  const fitMv = !!hFinal && !inlKb; clearTimeout(sheet._fixT);
  sheet.classList.toggle('kbmv', !now && !fitMv); sheet.classList.toggle('kbfit', !now && fitMv); inlUp = up; sheet._mvEnd = now ? 0 : performance.now() + (fitMv ? VEH_MS : 450); sheet.style.top = nt + 'px';
  if (inlKb) inlMore();
}
const inlMore = () => { clearTimeout(inlMoreT); inlMoreT = setTimeout(() => { const vv = window.visualViewport; if (!vv || !inlKb || !sheet.classList.contains('inl') || !sheet.classList.contains('open')) return;
  const r = sheet.getBoundingClientRect(), gap = inlGap(), need = r.bottom + gap - (vv.offsetTop + vv.height); if (need <= .5) return;
  const x = Math.min(need, r.top - vv.offsetTop - inlSafe() - gap); if (x > .5) { inlX += x; inlUp += x; sheet.classList.remove('kbfit'); sheet.classList.add('kbmv'); sheet.style.top = sheet._top0 - inlUp + 'px'; } }, 500); };   // (500: once the card's own .45s is done, and the keyboard is up)
document.addEventListener('focusin', e => { if (DESK() || !sheet.classList.contains('inl') || !sheet.contains(e.target) || !e.target.matches || !e.target.matches('input, textarea') || e.target.type === 'date') return; clearTimeout(inlUpT); if (!inlKb) { inlKb = true; inlPlace(); } });
// a press on a control of the card (the colors' round +, a color, a chip) takes the cursor out of the box that had it and the keyboard goes: the card stays where it is
// (it used to go back down to its own place, 30px, as the picker opened under it). only the return key, or a tap that isn't on a control, lets it down again
let inlPressT = -1e9;
document.addEventListener('pointerdown', e => { if (e.target.closest && sheet.contains(e.target) && e.target.closest('button, a, [role="button"], [data-c], [data-act], .cs')) inlPressT = performance.now(); }, true);
document.addEventListener('focusout', e => { if (!inlKb || !sheet.contains(e.target)) return; clearTimeout(inlUpT);   // (150ms: the cursor going from one box to the next isn't the keyboard going)
  if (performance.now() - inlPressT < 1000) return;   // (the cursor left because a control was pressed: see above)
  inlUpT = setTimeout(() => { inlKb = false; if (inlBusy || !sheet.classList.contains('open')) { main.classList.remove('kbup'); return; } inlPlace(); }, 150); });   // (closing: it goes from where it is, only the header comes back)
if (window.visualViewport) visualViewport.addEventListener('resize', () => { if (inlKb) inlMore(); });
function inlReset(){   // the card leaves the page: back to an ordinary (closed) sheet
  if (inlRO) { inlRO.disconnect(); inlRO = null; }
  clearTimeout(inlUpT); clearTimeout(inlMoreT); inlUp = 0; inlKb = false; inlX = 0; sheet._top0 = null; sheet._sy0 = null; document.documentElement.classList.remove('inllock'); sheet.classList.remove('kbmv', 'kbfit'); clearTimeout(sheet._fixT); sheet._mvEnd = 0; if (main.classList.contains('kbfade')) { main.classList.remove('kbup'); setTimeout(() => { if (!inlUp) main.classList.remove('kbfade'); }, 350); }
  if (!sheet.classList.contains('inl')) return;
  sheet.style.transition = 'none'; sheet.classList.remove('inl', 'open', 'bare'); sheet.style.left = sheet.style.top = sheet.style.width = ''; sheet.offsetHeight; sheet.style.transition = '';
  if (!sheet.classList.contains('open')) sheetBody.innerHTML = '';
}
// the page is leaving the garage (a tab, a link, the back button) while the card is out, or on its way in or out: the card and its copies go at once and
// the timers of the opening or closing are ended, so none of it is drawn over the next page or left standing on it
function inlAbort(){
  if (!sheet.classList.contains('inl') && !inlBusy && !document.querySelector('.ighost')) return;
  inlRun++; sideClose(); dClose();
  if (document.activeElement && sheet.contains(document.activeElement)) document.activeElement.blur();
  document.querySelectorAll('.ighost').forEach(g => g.remove());
  main.classList.remove('ghosted', 'inlmode', 'inlx', 'inlin', 'bodyoff', 'kbup'); main.style.minHeight = '';
  inlBusy = false; inlReset();
}
// a tap anywhere outside the card (and its side cards and dropdowns) puts it away, as the darkened page used to
addEventListener('pointerdown', e => {
  if (!sheet.classList.contains('inl') || !sheet.classList.contains('open') || inlBusy) return;
  if (e.target.closest('#sheet, #side, #sidel, .dpop, .toast, [data-act="addveh"]')) return;
  const go = e.target.closest('[data-view]'); if (go && go.dataset.view !== view) return;   // (a press on a tab or link to another page leaves the card as it is: the page changes when the press ends, and inlAbort clears the card then)
  closeSheet();
}, true);
