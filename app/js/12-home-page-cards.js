// the three cards at the start: the cars in slots 1 and 2, then the one in slot 3 (with its price and items; with several in slot 3, a random one of them).
// if there are none of those, the next cars in the list fill in. the top two are picked again until their card fits this screen
function gateFromSite(){
  const hc = homeCars(); if (!hc || !hc.length) return [];
  const items = hc.map(hcItem), third = gpick(items.filter(x => hcThird(x.c))) || null, top = items.filter(x => hcStart(x.c) && x !== third).sort((a, b) => hcSlot(a.c) - hcSlot(b.c));
  for (const x of items) { if (top.length >= (third ? 2 : 3)) break; if (!top.includes(x) && x !== third && !hcLead(x.c)) top.push(x); }
  for (const x of items) { if (top.length >= (third ? 2 : 3)) break; if (!top.includes(x) && x !== third) top.push(x); }
  const m = document.querySelector('main'), cs = m && getComputedStyle(m), w = m ? m.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) : 0;
  const used = new Set(), ok = (v, x) => !used.has(gatePk(v)) && (!(w > 0) || gateFits(document.body, v, x, w));
  const out = top.slice(0, third ? 2 : 3).map(x => { let v = x.make(); for (let i = 0; i < 20 && !ok(v, x); i++) v = x.make(); used.add(gatePk(v)); return v; });
  if (third) {   // (the third card fits the screen as the top two must: of the cars in slot 3, one whose card fits, in random order; else the one drawn)
    const all = items.filter(x => hcThird(x.c)), order = [third, ...all.filter(x => x !== third)];
    let v3 = null; for (const x of order) { for (let i = 0; i < 20 && !v3; i++) { const v = x.make(); if (ok(v, x)) v3 = {...v, ...hcBought(x.c), ...hcFull(v)}; } if (v3) break; }
    out.push(v3 || (v => ({...v, ...hcBought(third.c), ...hcFull(v)}))(third.make()));
  }
  return out;
}
const gateDemo = () => GATE_DEMO || (GATE_SIG = homeSig(), GATE_DEMO = gateFromSite());
// (a pale paint picked in dark mode doesn't stay if the phone turns to light mode: the cards are picked again)
DARK.addEventListener('change', e => { if (!e.matches && GATE_DEMO && GATE_DEMO.some(v => paleP(v.paint))) { GATE_DEMO = null; if (view === 'garage' && !ME) render(); } });
// the dream garage: ten seconds after the cards have landed, one of the top two (50/50) slides off to the left or the right (50/50) as it fades, and a new card slides in
// behind it, the same way, as it fades in, taking its place. the first one is the car in "first in"; after that a random one of the cars in
// "rotation" (never one already showing), every ten seconds on the clock (a touch, a key or a scroll doesn't matter), only ever in the top two places (the third card stays).
// each time the screen is shown it starts over. the slide and the fade take 2s, as slow as the words and buttons drifting in, with the cards' own easing
const GATE_IDLE_MS = 10000;
const yr = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
// a car with no plate chosen gets any look its state has (default, basic, the state's own art, its variations), not just the default
const looksOf = st => ['standard'].concat(PLATE_STYLES_ALL.filter(x => x[0] !== STATE_OWN[st] && x[0] !== 'standard' && !RETIRED.includes(x[0]) && styleFor(x, st) && (x[0] !== 'california' || st === 'california') && !(ADMIN_ONLY[st] || []).includes(x[0])).map(x => x[0]));
const plateKey = (st, l) => st + '|' + l;   // ('' is a state's default look)
// (these plates are in the random rotation only when the admin has checked them: the motorcycle's, and oklahoma's basic look, which is otherwise left out of every state's list;
// and the ones a state gives old cars, off-road or electric vehicles alone, wrong on most cars)
const OPT_IN = ['california|camoto', 'oklahoma|basic', 'arizona|azcopper', 'california|cahorseless', 'colorado|cohorseless', 'florida|flantique', 'florida|flhorseless', 'illinois|ilantique', 'illinois|ilexpanded',
  'montana|mtvintage', 'oregon|orgold', 'rhode island|rielectric', 'utah|utohv', 'virginia|vablack', 'virginia|vayellow', 'wisconsin|wicollector', 'wisconsin|wihobbyist', 'wyoming|wypioneer'];
const allPlates = bikes => STATES.concat(PROVINCES.map(p => p[0])).flatMap(st =>   // (canada's provinces and territories after the states, as on /plates) (bikes: the motorcycle plates too, for admin's list, where one can be put on a vehicle by hand)
  looksOf(st).filter(l => (l !== 'basic' || OPT_IN.includes(plateKey(st, l))) && (bikes || !OPT_IN.includes(plateKey(st, l)))).map(l => [st, l === 'standard' ? '' : l]));
// (an opt-in plate is in the rotation only once it's checked: its key is then in `onplates`; every other plate is in unless its key is in `noplates`)
const plateOn = (k, s) => { s = s || (typeof SITE !== 'undefined' && SITE) || {}; return OPT_IN.includes(k) ? (s.onplates || []).includes(k) : !(s.noplates || []).includes(k); };
const anyPlate = () => { const all = allPlates(), on = allPlates(true).filter(([st, l]) => plateOn(plateKey(st, l))); return gpick(on.length ? on : all); };   // (the admin's random plates list: any left unchecked is skipped; none checked at all counts as all)   // every state and look is one plate, as likely as any other (so a state with many looks shows up more); the plain basic look is never picked
let gateIdleT = 0, gateSwapN = 0, gateOpenT = 0;
// the cars that have rotated in since the last time every one of them had: a car isn't shown a second time until all the others have been shown once (then it starts over)
const gateSeen = new Set();
// the home page's cars arrive with the first answer from the server (boot). the cards wait for it before they come down (no longer than the plate pictures are waited for, 1.5s),
// and if the saved cars aren't the ones the cards were drawn from (a first visit, or a change since the last one), they are drawn again first, while still out of sight
let siteFresh; const SITE_FRESH = new Promise(r => { siteFresh = r; });
function gateFresh(){
  const d = document.querySelector('main .gdemo');
  if (!ME && GATE_DEMO && GATE_SIG !== homeSig() && !(d && d.classList.contains('go'))) { GATE_DEMO = null; GATE_TWO = false; if (view === 'garage') render(); }
  siteFresh();
}
function gateIdleArm(){ clearTimeout(gateIdleT); gateIdleT = setTimeout(gateSwap, GATE_IDLE_MS); }
// the third card opens by itself on a computer, the moment it has landed (its .15s wait + .6s slide = .75s after the cards start down), as slowly as the words and
// buttons drift in (1.5s, the same soft easing); then those fade in last, 2.25s after the cards start down (css .autoopen). only when it has room to open (the same test as a click), and only once
const GATE_DESK = () => matchMedia('(hover:hover) and (pointer:fine)').matches;   // (a computer: a mouse that hovers; a phone or tablet is not)
const GATE_OPEN_MS = 750, GATE_SLOW = 1500, GATE_SLOW_EASE = 'cubic-bezier(.45,0,.25,1)';
function gateAutoOpen(){
  gateOpenT = 0;
  if (ME || !GATE_DESK() || gateTight) return;   // (in a short window it opens over the buttons, so only when it's clicked)
  const head = document.querySelector('main .gdc[data-gk="third"] .vhead[data-act]'); if (!head || head.closest('.gdc.open')) return;
  gateBmw(head, GATE_SLOW);
}
// does this car's card fit the screen: the name on one line (the short name, "cab", counts) and the paint on one line, its words ending at least the card's own padding (16px,
// the room the plate keeps to the card's edge) before the plate? measured on a hidden copy at the cards' real width. a car with an interior that doesn't fit that way
// drops the interior (the exterior alone, never a second line); only when the exterior alone doesn't fit either is it picked again
function gateFits(d, v, it, w){
  // an accent shown only where it fits (accFit): drawn out of sight shut and opened at this width; where either card's color line would leave it off, the car has
  // no accent on this screen at all, so its bar has no stripe its words don't name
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
      ok = plate.getBoundingClientRect().left - end >= pad; }   // (the head's own 16px padding, the card's padding)
    t.remove(); return ok;
  };
  if (try1(v)) return true;
  if (!v.interiorName) return false;
  const ext = {...v}; delete ext.interior; delete ext.interiorName;
  if (!try1(ext)) return false;
  delete v.interior; delete v.interiorName; return true;   // (the car keeps its exterior and loses the interior for this screen)
}
// (a swipe on a phone calls it too, with `sw`: the card touched, the finger's offset as it moves, and a promise for the moment it lifts. the ten seconds then
// start over from the end of that swap)
async function gateSwap(sw){
  if (sw) clearTimeout(gateIdleT); else gateIdleArm();   // (the next one is already on the clock: every ten seconds from this one's start)
  const d = document.querySelector('main .gdemo.go'); if (!d || ME || d.querySelector('.gswap')) { clearTimeout(gateIdleT); return; }
  const cards = [...d.querySelectorAll('.gdc')]; if (cards.length < 2 || gate3Busy) return;
  if (!sw && gateSwapN > 0 && gate3Ok(d) && Math.random() < 1 / 3) return gateSwap3(d);   // (with several cars in slot 3, a third of the turns are the third card's)
  const shown = cards.slice(0, 2).map(c => c.dataset.gk);
  const pos = sw ? sw.pos : gateSwapN === 0 ? Math.max(0, shown.indexOf(gateDemo()[0].key)) : Math.random() < .5 ? 0 : 1, dir =   /* (the first card always goes first, so the second stays for at least one swap) */  gateSwapN === 0 ? -1 : Math.random() < .5 ? -1 : 1   /* (the first swap always comes in from the right and slides left; after that either way) */, old = cards[pos];
  const gap = parseFloat(getComputedStyle(old).marginBottom) || 0, w = old.getBoundingClientRect().width;
  // only a car whose card fits on this screen is shown: its name on one line and its paint on one line (a phone drops the long ones, a wide screen keeps them all).
  // the car in "first in" goes first, then the rest in random order; a random paint is tried again until it fits
  // (never a car already showing, by its card or by its name, so two cars with the same name in different years are never up together)
  const hc = homeCars(), hci = hc.map(hcItem), lead = hci.find(x => hcLead(x.c)) || null, names = gateDemo().concat(cards.slice(0, 2).map(c => ({key: c.dataset.gk, hn: (hc[+(c.dataset.gk.match(/^hc(\d+)$/) || [])[1]] || {}).n}))).filter(v => shown.includes(v.key)).map(v => v.hn);
  const rest = hci.filter(x => !hcStart(x.c) && !hcThird(x.c) && !names.includes(x.c.n)).filter(x => !shown.includes(x.key) && x !== lead).map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  let item = null, car = null;
  // (the cars that haven't had their turn yet go first; when none of those is left, or none of them fits this screen, every car is in again)
  const first = gateSwapN++ === 0 && lead && !shown.includes(lead.key), pks = gatePks(d, old), tryAll = list => { for (const it of list) { for (let i = 0; i < 12 && !car; i++) { const v = it.make(); if (v && !pks.has(gatePk(v)) && gateFits(d, v, it, w)) car = v; } if (car) { item = it; break; } } };
  tryAll((first ? [lead] : []).concat(rest.filter(x => !gateSeen.has(x.key))));
  if (!item) { gateSeen.clear(); tryAll(rest); }
  if (item) gateSeen.add(item.key);
  if (!item) return;
  // the new card's plate art is loaded first, drawn out of sight, so it's all there when the card slides in
  { const t = document.createElement('div'); t.setAttribute('aria-hidden', 'true'); t.style.cssText = `position:fixed;left:-10000px;top:0;width:${w}px;opacity:0;pointer-events:none`; t.innerHTML = gateCard(car, pos); document.body.appendChild(t); await platesReady(t); t.remove(); }
  if (ME || !d.isConnected || d.querySelector('.gswap') || !old.isConnected) return;
  // they travel as a pair, one card's width plus the gap between cards (the same gap there is above and below a card): the old one goes out one
  // side as the new one comes in from the other, the same distance in the same time, so there's always exactly that gap between them and they never overlap
  const dx = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : dir * (w + gap);
  const nw = document.createElement('div'); nw.innerHTML = gateCard(car, pos); const n = nw.firstElementChild;
  n.classList.remove('gdc' + pos); n.classList.add('gswap'); n.style.top = old.style.top; n.style.left = old.style.left;   // (the same whole-pixel place as the card it covers)
  const h = old.getBoundingClientRect().height;
  const mbOld = parseFloat(getComputedStyle(old).marginBottom) || 0;   // (the bottom card has none: with the new card after it, it would gain the card gap and everything below would drop for the slide, so its own margin is held as it is)
  const mb0 = old.style.marginBottom; old.style.marginBottom = mbOld + 'px'; n.style.marginTop = -(h + mbOld) + 'px';   // (the new card sits right on the old one until that one is gone)
  old.after(n); fitPlates(d);
  if (item.short) { const vn = n.querySelector('.vn'), full = vn.textContent, hf = n.getBoundingClientRect().height; vn.textContent = item.short(full); if (n.getBoundingClientRect().height > hf - .5) vn.textContent = full; }   // (the short name only if it saves a line)
  const h2 = n.getBoundingClientRect().height;   // (the new card's own height: a longer name wraps to two lines)
  main.style.overflowX = 'clip';   // (a card sliding off the side must not widen the page: main (the screen's width) clips it, for just the slide)
  if (sw) {
    // a swipe: the pair follows the finger, the same pair as the timed slide (the new card one card's width plus the gap behind the old one, on the side the old one
    // is leaving from, each as faint or as solid as it is far along). lifted past a quarter of the card's width, or flicked that way, the pair finishes the
    // slide; otherwise it goes back and the car that was picked keeps its turn
    const D = w + gap, tall = Math.abs(h2 - h) > .5, tx = x => `translateX(${x}px)`, sg = x => x < 0 ? -1 : 1, pOf = x => Math.min(1, Math.abs(x) / D);
    old.style.transition = n.style.transition = 'none';   // (the cards' own .6s arrival would trail the finger)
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
    void keep.offsetWidth; keep.style.transition = '';   // (in its place before its own transition is back, so nothing drifts)
    gateText(); return;
  }
  const o = {duration: 2000, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'both'};   // (2s, the same slow drift as the words and buttons fading in; the cards' own soft easing)
  const a = old.animate([{opacity: 1, transform: 'none'}, {opacity: 0, transform: `translateX(${dx}px)`}], o);
  const b = n.animate([{opacity: 0, transform: `translateX(${-dx}px)`}, {opacity: 1, transform: 'none'}], o);
  // when the new card is a different height (a name that wraps), the two cards grow or shrink to it together over the same 2s, so the others ease to their new
  // places instead of jumping, and the words and buttons keep their place between the third card and the dock as it happens
  const tall = Math.abs(h2 - h) > .5, hh = tall ? [{height: h + 'px'}, {height: h2 + 'px'}] : null, grow = tall ? [old.animate(hh, o), n.animate(hh, o)] : [];
  let live = true; const tick = () => { if (!live) return; gateText(); requestAnimationFrame(tick); }; if (tall) tick();
  Promise.all([a.finished, b.finished, ...grow.map(g => g.finished)]).then(() => { live = false; grow.forEach(g => g.cancel()); main.style.overflowX = ''; b.cancel(); old.remove(); n.style.marginTop = ''; n.classList.remove('gswap'); n.classList.add('gdc' + pos); gateText(); }).catch(() => {});
}
// the third card's turn, when slot 3 has more than one car: an open card closes first (the same slow close as its open on the page's start, 1.5s), then
// slides off as the next car slides in, the way the top two swap (2s), and opens again the same slow way if it was open. a phone's open third card (the words
// and buttons faded out for it) is left alone, so its turn goes to the top two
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
    gateBusy = true;   // (no click opens it while it slides)
    const gap = parseFloat(getComputedStyle(d.querySelector('.gdc')).marginBottom) || 0, dir = Math.random() < .5 ? -1 : 1;
    const dx = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : dir * (w + gap);
    const nw = document.createElement('div'); nw.innerHTML = gateCard(car, pos); const n = nw.firstElementChild;
    n.classList.remove('gdc' + pos); n.classList.add('gswap'); n.style.top = old.style.top; n.style.left = old.style.left;
    const h = old.getBoundingClientRect().height, mbOld = parseFloat(getComputedStyle(old).marginBottom) || 0;
    old.style.marginBottom = mbOld + 'px'; n.style.marginTop = -(h + mbOld) + 'px'; n.style.marginBottom = mbOld + 'px';
    old.after(n); fitPlates(d); fitPaint(d.parentNode);
    const h2 = n.getBoundingClientRect().height;
    main.style.overflowX = 'clip';
    const o = {duration: 2000, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'both'};   // (the top two's slide: 2s, the cards' own soft easing)
    const a = old.animate([{opacity: 1, transform: 'none'}, {opacity: 0, transform: `translateX(${dx}px)`}], o);
    const b = n.animate([{opacity: 0, transform: `translateX(${-dx}px)`}, {opacity: 1, transform: 'none'}], o);
    const tall = Math.abs(h2 - h) > .5, hh = tall ? [{height: h + 'px'}, {height: h2 + 'px'}] : null, grow = tall ? [old.animate(hh, o), n.animate(hh, o)] : [];
    let live = true; const tick = () => { if (!live) return; gateText(); requestAnimationFrame(tick); }; if (tall) tick();
    await Promise.all([a.finished, b.finished, ...grow.map(g => g.finished)]).catch(() => {});
    live = false; grow.forEach(g => g.cancel()); main.style.overflowX = ''; b.cancel(); old.remove();
    n.style.marginTop = ''; n.classList.remove('gswap'); n.classList.add('gdc' + pos);
    const i = GATE_DEMO ? GATE_DEMO.findIndex(x => x.key === 'third') : -1; if (i >= 0) GATE_DEMO[i] = car;   // (the card's own open and close read the car from here)
    gateBusy = false; gateFit(); gateText(); gateBmwArm();
    if (wasOpen && GATE_DESK() && !gateTight) { const head = n.querySelector('.vhead[data-act]'); if (head) await new Promise(r => gateBmw(head, GATE_SLOW, r)); }
  } finally { gate3Busy = false; gateBusy = false; }
}
// a phone's swipe: a finger dragged sideways on one of the top two cards brings the next car in from the list, as the timed swap does. it counts as a swipe once the
// finger has moved 8px, more sideways than up or down (the cards have touch-action: pan-y, so the page still scrolls under an up or down drag)
const GATE_SWIPE_MS = 450, GATE_FLICK = .3;   // (.45s: a page moving. a flick: .3px a millisecond over the finger's last 100ms)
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
    s.on = true; s.off = dx; s.end = new Promise(r => { s.fin = r; });   // (the card starts from where the finger is now: no jump)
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
// every plate picture a drawn card uses (the art on the plate and its pieces), loaded and decoded before the card comes on screen, so none of them draws in during the slide.
// (it waits at most 1.5s, so a slow connection never holds the page back)
const PLATE_PIC = new Map();   // every plate picture that's loaded and decoded, kept (so the browser keeps it ready to draw)
const plateUrls = (root, sel) => { const urls = new Set();
  root.querySelectorAll(sel || '.plate, .plate *').forEach(e => ['', '::before', '::after'].forEach(ps => { const cs = getComputedStyle(e, ps || null);
    [cs.backgroundImage, cs.maskImage || cs.webkitMaskImage].forEach(v => ((v || '').match(/url\((['"]?)(.*?)\1\)/g) || []).forEach(u => urls.add(u.replace(/^url\((['"]?)|(['"]?)\)$/g, '')))); }));   // (the art on the plate, and the marks drawn as masks: the press plate's PP)
  return [...urls]; };
const plateLoad = u => { if (PLATE_PIC.has(u)) return null; const i = new Image(); i.src = u; if (i.complete && i.naturalWidth) { PLATE_PIC.set(u, i); return null; }   // (already in: nothing to wait for)
  return i.decode().then(() => { PLATE_PIC.set(u, i); }).catch(() => {}); };
function platesReady(root, ms){
  const all = Promise.all(plateUrls(root).map(plateLoad));
  return Promise.race([all, new Promise(r => setTimeout(r, ms || 1500))]);
}
// a garage (yours or someone's): if any plate picture isn't in yet, every plate stays out of sight until they all are, then they fade in together, like the plates page (4s at most)
let plateGateN = 0, plateGateT = 0;
function plateGate(){
  if (waveOn) { ++plateGateN; main.classList.remove('pwait', 'pfin'); return; }   // (a garage's cards coming in as a cascade wait for their plates themselves: cardWave)
  const n = ++plateGateN, wait = plateUrls(main, '.vlist .plate, .vlist .plate *').map(plateLoad).filter(Boolean);
  if (!wait.length) { main.classList.remove('pwait'); return; }
  clearTimeout(plateGateT); main.classList.remove('pfin'); main.classList.add('pwait');
  Promise.race([Promise.all(wait), new Promise(r => setTimeout(r, 4000))]).then(() => requestAnimationFrame(() => { if (n !== plateGateN) return;
    main.classList.add('pfin'); main.classList.remove('pwait'); plateGateT = setTimeout(() => main.classList.remove('pfin'), 450); }));
}
// a card's plate look (its state and look): no two cards on the home page ever show the same one at once. a car is drawn again (its plate is one of
// its own plates, at random) until its look isn't one on screen, or another car is tried, the way a card that doesn't fit the screen is
const gatePk = v => (v && v.state || '') + '|' + (v && v.plateStyle || '');
const gatePks = (d, but) => new Set([...d.querySelectorAll('.gdc')].filter(c => c !== but).map(c => c.dataset.pk));
const gateCard = (v, pos) => vehCard(Object.assign({id: 'gate' + pos, parts: []}, v), {k: 'gate', still: v.key !== 'third', demo: v.key === 'third'}).replace('<section class="card veh ', `<section data-gk="${v.key || ''}" data-pk="${esc(gatePk(v))}" class="card veh gdc gdc${pos} `);   // (the same card as in any garage)
// drawn once, out of sight, as soon as the app starts: the plate pictures and the layout are ready before garage is tapped
let gatePre = false;
function gatePrerender(){
  if (gatePre || ME) return; gatePre = true;
  const d = document.createElement('div'); d.setAttribute('aria-hidden', 'true'); d.setAttribute('data-nosnippet', '');   // (as gateHTML's: its words are the sample garage's)
  d.style.cssText = 'position:fixed;left:-10000px;top:0;width:560px;opacity:0;pointer-events:none;contain:strict;height:400px';
  d.innerHTML = `<div class="gdemo">${gateList().map(gateCard).join('')}</div>`; document.body.appendChild(d); fitPlates(d);
  setTimeout(() => d.remove(), 10000);
}
// the cards start one place up: how far that is, is measured from where the cards really sit (the distance from one card's top to the
// next one's), so each slides down exactly one card and its gap
function gatePlace(){
  const d = document.querySelector('main .gdemo.pre'); if (!d) return;
  const c = [...d.querySelectorAll('.gdc')], r = c.map(e => e.getBoundingClientRect());
  // each card comes to rest on a whole pixel (measured from where it really sits: the page's centering and the cards' own heights leave
  // them a fraction of a pixel off). a card that's sliding is drawn rounded to whole pixels, card and plate each on their own, while a
  // still one is rounded once, all together: on a fraction the two disagree by a pixel, and the plate would shift as the card lands
  const top = r.map(q => Math.round(q.top)), step = top.length > 1 ? top[1] - top[0] : Math.round(r[0].height);
  c.forEach((e, i) => { e.style.top = (top[i] - r[i].top) + 'px'; e.style.left = (Math.round(r[i].left) - r[i].left) + 'px'; e.style.setProperty('--gf', `translateY(${-step}px)`); });
  fitPaint(d.parentNode);   // (the invite line settles on one sentence or two before the room is measured)
  const cb = top[top.length - 1] + r[r.length - 1].height;
  // no room for three: drawn again with two. on a phone that's when the page would scroll. on a computer the three shut cards stay whenever the words fit under them with a card
  // gap above and below (the letters' own ink to the bottom card and to the dock); the third card then only opens if there's room for that too, otherwise it's a still card
  if (c.length > 2 && !GATE_TWO && !document.documentElement.classList.contains('xapp')) {   // (x's in-app browser keeps all three: its dock waits below them)
    const g = document.querySelector('main .gate2'), n = document.querySelector('nav'), lead = g && g.querySelector('.glead'), fine = g && g.querySelector('.gfine');
    const gap = parseFloat(getComputedStyle(c[0]).marginBottom) || 0;
    const two = n && lead && fine ? n.getBoundingClientRect().top - cb < inkOf(fine).bottom - inkOf(lead).top + 2 * gap : gateSpare(cb) <= 0;   // (a phone too: three whenever the words fit between the cards and the dock with a card gap above and below; before, a phone needed them to fit where they'd naturally fall, which left the third card out with room to spare in x's browser)
    if (two) { GATE_TWO = true; GATE_3H = c[2].getBoundingClientRect().height + gap; render(); return; }
  }
  // a computer's short window, where the third card opens over the words: if even that space (down to a card gap above the dock) is too small for the open card, it's drawn again with
  // one item fewer (the oil change goes first, then the tires), its total with it, until it fits or there are none left
  if (GATE_DESK() && !GATE_TWO) {
    const sec = d.querySelector('.gdc[data-gk="third"]'), v = sec && gateDemo().find(x => x.key === 'third'), g = document.querySelector('main .gate2'), n = document.querySelector('nav'), lead = g && g.querySelector('.glead'), fine = g && g.querySelector('.gfine');
    if (sec && v) gateFullFit(d, sec, v, cb);
    if (sec && v && n && lead && fine && v.parts && v.parts.length) {
      const gap = parseFloat(getComputedStyle(c[0]).marginBottom) || 0, room = n.getBoundingClientRect().top - cb, more = gateMore(d, sec, v);
      if (room - more < inkOf(fine).bottom - inkOf(lead).top && room - more < gap) { const x = v.parts.pop(); v.total -= x.price; render(); return; }
    }
  }
  gateFit(cb, top[0]);   // (on a computer, the room for the third card to open is made first: the cards up, the words down)
  gateText(cb);   // (the words and buttons take their place under where the bottom card comes to rest)
  gateBmwArm(cb - gateUp);
  if (GATE_DESK() && !gateTight && d.querySelector('.gdc[data-gk="third"] .vhead[data-act]')) d.parentNode.classList.add('autoopen');
  d.classList.remove('pre'); d.getBoundingClientRect();   // (their starting places are set first...)
  Promise.all([platesReady(d), Promise.race([SITE_FRESH, new Promise(r => setTimeout(r, 1500))])]).then(() => requestAnimationFrame(() => requestAnimationFrame(() => { if (!d.isConnected) return; d.classList.add('go'); d.parentNode.classList.add('landed'); gateLanded(d); gateIdleArm(); clearTimeout(gateOpenT); gateOpenT = setTimeout(gateAutoOpen, GATE_OPEN_MS); })));   // (...then they come down, as the words and buttons under them fade in)
}
// the words, the two buttons and the invite line sit exactly in the middle of the space under the cards: as far from the bottom card
// down to the top of "your vehicles…" as from the bottom of the invite line down to the dock. measured each time from what's really
// there (the bottom card's edge, the letters' own ink, the dock's top edge), so it holds on any screen. when there's no spare space
// (a short screen, where the page scrolls) they stay where they naturally fall, right under the cards
const inkOf = el => {   // the top of the first line's letters and the bottom of the last line's, on screen
  const cs = getComputedStyle(el), cx = document.createElement('canvas').getContext('2d'); cx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const m = cx.measureText(el.textContent), mk = () => { const i = document.createElement('i'); i.style.cssText = 'display:inline-block;width:0;height:0'; return i; }, a = mk(), b = mk();
  el.prepend(a); el.append(b); const o = {top: a.getBoundingClientRect().bottom - m.actualBoundingBoxAscent, bottom: b.getBoundingClientRect().bottom + m.actualBoundingBoxDescent}; a.remove(); b.remove(); return o;
};
// the room left over once the cards are down (the same number gateText splits in half): zero or less means the page would scroll
// once the cards have come to rest the room is measured again, in case the screen changed while they were sliding (nothing is moved during the slide)
function gateLanded(d){
  const as = [...d.querySelectorAll('.gdc')].flatMap(c => c.getAnimations ? c.getAnimations() : []);
  Promise.all(as.map(a => a.finished.catch(() => {}))).then(() => requestAnimationFrame(() => { if (d.isConnected && !ME && view === 'garage') { gateFit(); gateText(); gateBmwArm(); } }));
}
// the floor the words are centered over and the third card opens down to: the dock's top. in x's in-app browser the dock is out of sight until the page's end
// (dockLink), so there it's the window's bottom, the space under the cards that's really on screen
const gateFloor = n => document.documentElement.classList.contains('xapp') ? document.documentElement.clientHeight : n.getBoundingClientRect().top;
function gateSpare(cardBottom){
  const g = document.querySelector('main .gate2'), n = document.querySelector('nav'), lead = g && g.querySelector('.glead'), fine = g && g.querySelector('.gfine'); if (!lead || !fine || !n) return 1;
  return Math.round(((gateFloor(n) - inkOf(fine).bottom) - (inkOf(lead).top - cardBottom)) / 2);
}
let gateTight = false;   // (a computer whose window has no room for the third card to open above the words: it opens the phone's way, the words and buttons fading out to make its room)
let gateUp = 0, gateDown = 0;   // (computer only: how far the cards sit higher and the words and buttons lower than centered, so the third card has room to open; see gateFit)
function gateText(cardBottom){
  const g = document.querySelector('main .gate2'), n = document.querySelector('nav'); if (!g || !n) return;
  const lead = g.querySelector('.glead'), fine = g.querySelector('.gfine'), last = g.querySelector('.gdc:last-child'), els = [...g.children].filter(e => !e.classList.contains('gdemo') && !e.matches('.gdhead, .gbar'));
  if (!lead || !fine || !last || g.querySelector('.gdc.open, .gdc.bopen')) return;   // (the third card open: nothing re-centers)
  if (cardBottom == null && last.getAnimations && last.getAnimations().length) return;   // (while the cards are still sliding, the place worked out before they started stands. this has to be decided before anything is touched: it used to come after the words had been put back where they naturally fall, so a screen change in that second, as a phone's bars settle after a log out, left them there, up against the bottom card, until the next one)
  els.forEach(e => { e.style.position = 'relative'; e.style.top = '0px'; });
  if (cardBottom == null) cardBottom = last.getBoundingClientRect().bottom + gateUp;   // (the cards' own lift is added back, the words are centered as if they hadn't moved)
  const above = inkOf(lead).top - cardBottom, below = gateFloor(n) - inkOf(fine).bottom, d = Math.round((below - above) / 2);
  // (the words also come up to the middle when they'd naturally fall lower, as long as they fit between the cards and the dock; on a page that scrolls they stay where they fall)
  const dd = d < 0 && !(above + below >= 0) ? 0 : d, end = els[els.length - 1];
  // on a short screen the centered room can come out smaller than the room between "your vehicles…" and the buttons, which leaves the words up against the cards with a wider gap
  // under them. then the three gaps (cards to the words, the words to the buttons, the invite line to the dock) are made equal: the words move down on their own, the buttons and the
  // invite line together, all three measured from the letters' ink
  const btn = lead.nextElementSibling, mid = btn ? btn.getBoundingClientRect().top - inkOf(lead).bottom : 0, eq = dd === d && btn && above + dd < mid ? (above + below + mid) / 3 : null;
  const up = eq == null ? dd : Math.round(eq - above), rest = eq == null ? dd : Math.round(below - eq);
  els.forEach(e => e.style.top = ((e === lead ? up : rest) + gateDown) + 'px');
  // (moved up, the room they left under themselves is given back, and so is whatever of the page's own bottom padding still reaches past the dock's top: measured, or the page would scroll by that much)
  if (end) { end.style.marginBottom = rest < 0 ? rest + 'px' : ''; if (rest < 0) { const over = g.getBoundingClientRect().bottom - gateFloor(n); if (over > 0) end.style.marginBottom = (rest - over) + 'px'; } }
}
// how much taller the third card is open than shut: the open card drawn out of sight at the cards' own width
function gateProbe(d, sec, v){
  const k = 'gate' + 'gate' + (sec.className.match(/gdc(\d)/) || [])[1], was = openVeh[k]; openVeh[k] = true;
  const t = document.createElement('div'); t.setAttribute('aria-hidden', 'true'); t.style.cssText = `position:fixed;left:-10000px;top:0;width:${d.getBoundingClientRect().width}px;opacity:0;pointer-events:none`;
  t.innerHTML = `<div class="gdemo go">${gateCard(v, (sec.className.match(/gdc(\d)/) || [])[1])}</div>`; document.body.appendChild(t); fitPlates(t); fitPaint(t);
  const h1 = t.querySelector('.gdc').getBoundingClientRect().height;
  // (a detail on two lines: its words' own boxes sit at more than one height; a dot beside them doesn't count)
  const wrap = [...t.querySelectorAll('.dspecs .dcell .num')].some(e => { const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), r = document.createRange(); let n, lines = 0;
    while ((n = w.nextNode())) { r.selectNodeContents(n); lines += new Set([...r.getClientRects()].filter(q => q.width > 0).map(q => Math.round(q.top))).size; } return lines > 1; });
  t.remove(); openVeh[k] = was;
  return {more: h1 - sec.getBoundingClientRect().height, wrap};
}
const gateMore = (d, sec, v) => gateProbe(d, sec, v).more;
// whether the third card opens with its details (hcFull): on a computer, where the opened card with them still leaves the words their room under it (gateFit's own
// measure with twice its room, so the card never opens over the words, or tight against them, because of them) and no detail takes two lines. anywhere else it opens as it always has, its purchase and its items
function gateFullFit(d, sec, v, cb){
  if (!v || !v.fullData) return;
  const g = document.querySelector('main .gate2'), n = document.querySelector('nav'), lead = g && g.querySelector('.glead'), fine = g && g.querySelector('.gfine');
  hcFullSet(v, GATE_DESK() && !!n && !!lead && !!fine); if (!v.full) return;
  const gap = parseFloat(getComputedStyle(d.querySelector('.gdc')).marginBottom) || 0, p = gateProbe(d, sec, v), W = inkOf(fine).bottom - inkOf(lead).top, S = n.getBoundingClientRect().top - (cb + p.more);
  if (p.wrap || S < W + 4 * gap) hcFullSet(v, false);   // [estimate] (two card gaps over the words and two under them: twice the least the card needs to open at all, so the details never crowd the words)
}
// on a computer the third card has to be able to open on any screen, and the words and buttons sit where they belong once it has: centered in the space under the open card, so they're
// moved down to there from the start and the card grows into the space above them. the cards lift only as far as it takes to leave a card gap on both sides of the words
// (at most to 16px from the top, the page's own edge room). (cb and top are the shut cards' bottom and the first card's top when they're already known, before any move; otherwise
// they're measured again from scratch)
function gateFit(cb, top){
  const d = document.querySelector('main .gdemo'), g = document.querySelector('main .gate2'), n = document.querySelector('nav'), m = document.querySelector('main');
  if (!d || !g || !n || !m || !GATE_DESK() || g.querySelector('.gdc.open, .gdc.bopen')) return;
  if (cb == null && !g.classList.contains('landed')) return;   // (before the cards land, gatePlace does the first fit; a resize in that time must not move anything it's about to measure)
  const sec = d.querySelector('.gdc[data-gk="third"]'), lead = g.querySelector('.glead'), fine = g.querySelector('.gfine'), v = sec && gateDemo().find(x => x.key === 'third'); if (!sec || !lead || !fine || !v) return;
  const cards = [...d.querySelectorAll('.gdc')], last = cards[cards.length - 1];
  gateUp = 0; gateDown = 0; d.style.position = 'relative'; d.style.top = '0px';
  if (cb == null) { if (cards.some(c => c.getAnimations && c.getAnimations().length)) return; gateText(); cb = last.getBoundingClientRect().bottom; top = cards[0].getBoundingClientRect().top; }
  gateText(cb);   // (the words, centered under the cards where they sit, with no move yet)
  // where the words go: centered in the space under the third card as it is when open (the open card's bottom down to the dock, the same ink-to-ink measure as always, so as far
  // below the card as above the dock). the cards lift only when that space is too small to leave a card gap on both sides
  gateFullFit(d, sec, v, cb);
  const gap = parseFloat(getComputedStyle(d.querySelector('.gdc')).marginBottom) || 0, more = gateMore(d, sec, v), L0 = inkOf(lead).top, W = inkOf(fine).bottom - L0, N = n.getBoundingClientRect().top;
  const S = N - (cb + more), up = 0;   // (the cards stay where a real garage's start, right under the name and count; only the words move)
  gateTight = S < W + 2 * gap + 2;   // (the same test the card's own arming uses below: the words must stay a card gap clear of the open card, plus a pixel for rounding. with less than that the card would sit still while the words were already pushed down for it)
  if (gateTight) { d.style.top = '0px'; gateText(cb); return; }   // (no room for the third card to open: nothing moves down for it, the words sit centered under the shut cards)
  gateUp = Math.round(Math.min(up, Math.max(0, Math.ceil(2 * gap + W - S))));
  gateDown = Math.max(0, Math.round(cb - gateUp + more + (S + gateUp - W) / 2 - L0));
  d.style.top = -gateUp + 'px'; gateText(cb);
}
addEventListener('resize', () => { gateFit(); gateText(); gateBmwArm(); });
// the logged-out third card opens like any card (purchase and color) when the page has room for it: the room left between the card and the words, plus the room
// under the buttons (the same total the three-cards test uses), minus how much taller the open card is, must still be above zero. measured by drawing the open
// card out of sight at the card's own width. with no room it's an ordinary still card, not clickable
function gateBmwArm(cb){
  const d = document.querySelector('main .gdemo'), g = document.querySelector('main .gate2'), n = document.querySelector('nav'); if (!d || !g || !n) return;
  const sec = d.querySelector('.gdc[data-gk="third"]'), head = sec && sec.querySelector('.vhead'), lead = g.querySelector('.glead'), fine = g.querySelector('.gfine'), v = sec && gateDemo().find(x => x.key === 'third'); if (!head || !lead || !fine || !v) return;
  let ok = sec.classList.contains('open');
  if (!ok) {
    if (cb == null) { if (sec.getAnimations && sec.getAnimations().length) return; cb = sec.getBoundingClientRect().bottom; }
    const k = 'gate' + 'gate' + (sec.className.match(/gdc(\d)/) || [])[1], was = openVeh[k]; openVeh[k] = true;
    // the open card drawn out of sight at the cards' width. on a phone each item has to stay on one line: if a name wraps, the next shorter wording is tried (the items only show when open)
    let h1;
    for (let tries = 0; tries < 4; tries++) {
      const t = document.createElement('div'); t.setAttribute('aria-hidden', 'true'); t.style.cssText = `position:fixed;left:-10000px;top:0;width:${d.getBoundingClientRect().width}px;opacity:0;pointer-events:none`;
      t.innerHTML = `<div class="gdemo go">${gateCard(v, (sec.className.match(/gdc(\d)/) || [])[1])}</div>`; document.body.appendChild(t); fitPlates(t); fitPaint(t);
      h1 = t.querySelector('.gdc').getBoundingClientRect().height;
      // (on a phone) the items whose name wraps: each goes to its next shorter wording
      const bad = GATE_DESK() ? [] : (v.parts || []).filter(x => x.alts && [...t.querySelectorAll('.prow .pn')].some(e => e.textContent.trim() === x.name && e.getBoundingClientRect().height > 2 * parseFloat(getComputedStyle(e).fontSize)));
      t.remove(); openVeh[k] = was;
      const next = bad.filter(x => x.alts.indexOf(x.name) + 1 < x.alts.length);
      if (!next.length) break;
      next.forEach(x => { x.name = x.alts[x.alts.indexOf(x.name) + 1]; }); openVeh[k] = true;
    }
    const more = h1 - sec.getBoundingClientRect().height, gap = parseFloat(getComputedStyle(d.querySelector('.gdc')).marginBottom) || 0;
    // a computer: it grows down into the space above the words and stops a card-gap short of them; the words never move. a phone: the words and buttons fade out first, so it
    // grows into their space instead, down to a card-gap above the dock
    ok = GATE_DESK() && !gateTight ? true : gateFloor(n) - cb - more >= gap;   // (a computer that isn't tight: gateFit already measured the room, and put the words below it; the same decision, not measured a second time)
  }
  head.classList.toggle('still', !ok); if (ok) head.setAttribute('data-act', 'veh'); else { head.removeAttribute('data-act'); head.setAttribute('tabindex', '-1'); }
}
let gateBusy = false, gateMobT = 0;
// [estimate] (the third card pressed open or shut takes 800ms, on every screen, on the same soft easing as when it opens by itself: that one's 1.5s is too slow for a press, a
// garage's own .25s too quick. on a phone, or in a window too short for the open card and the words together, the words and buttons fade out as it starts and come back over 1s once it has shut)
const GATE_TAP_MS = 800;
// the third card grows down into the space above the words and nothing else moves: while it grows, its bottom margin shrinks by the same amount, so the page's layout height never changes.
// (`ms`: how long it takes, GATE_SLOW by itself, GATE_TAP_MS when it's pressed. always on the slow easing, never a garage card's own quick one)
function gateBmw(el, ms, done){
  const sec = el.closest('.veh'), v = gateDemo().find(x => x.key === 'third'); if (!sec || !v || gateBusy) return;
  const pos = (sec.className.match(/gdc(\d)/) || [])[1], k = 'gate' + 'gate' + pos, on = !openVeh[k], h0 = sec.getBoundingClientRect().height, m0 = parseFloat(getComputedStyle(sec).marginBottom) || 0;
  const swap = (mb) => { openVeh[k] = on; const w = document.createElement('div'); w.innerHTML = gateCard(v, pos); const c = w.firstElementChild; c.style.cssText = sec.style.cssText; c.style.marginBottom = mb == null ? '' : mb + 'px'; sec.replaceWith(c); const d = document.querySelector('main .gdemo'); fitPlates(d); fitPaint(d.parentNode); return c; };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || SITE.cardanim === false;
  const run = (c, h, mb, after) => {   // c grows from its height to h, its bottom margin from m to mb
    gateBusy = true; const from = on ? h0 : c.getBoundingClientRect().height, m = on ? m0 : parseFloat(getComputedStyle(c).marginBottom) || 0;
    const a = still ? null : c.animate([{height: from + 'px', marginBottom: m + 'px'}, {height: h + 'px', marginBottom: mb + 'px'}], {duration: ms, easing: GATE_SLOW_EASE});
    const end = () => { if (!gateBusy) return; gateBusy = false; after(); gateBmwArm(); if (done) done(); };
    if (a) a.finished.then(end).catch(end); else end();
  };
  if (on) { const c = swap(-0), h1 = c.getBoundingClientRect().height, b = c.querySelector('.vbody'); c.style.marginBottom = m0 + 'px'; if (b) { b.style.setProperty('--vin', ms + 'ms'); b.classList.add('vin', 'slow'); } run(c, h1, m0 - (h1 - h0), () => { c.style.marginBottom = (m0 - (h1 - h0)) + 'px'; }); }
  else { const b = sec.querySelector('.vbody'), hb = b ? b.getBoundingClientRect().height : 0; if (b) { b.style.setProperty('--vout', ms + 'ms'); b.classList.add('vout'); } run(sec, h0 - hb, m0 + hb, () => { swap(null); }); }
}
// (data-nosnippet: a search engine's result takes none of the sample garage's words, so it shows the page's description instead)
function gateHTML(){
  for (const kk in openVeh) if (kk.startsWith('gategate')) delete openVeh[kk];
  gateSwapN = 0; gateSeen.clear(); clearTimeout(gateIdleT); gateIdleT = 0; clearTimeout(gateOpenT); gateOpenT = 0; gateUp = 0; gateDown = 0; gateTight = false;
  requestAnimationFrame(gatePlace);   // (measured right after the page is drawn, before it's shown)
  const gu = gateUser();
  return `<div class="gate2" data-nosnippet>
    <header class="top who gdhead"><button class="udot" data-act="mhex" aria-label="show the color">${dot(gu, 'big', 'username')}</button><h1 class="ttl">@username<span class="uhex" style="color:${gu}">${gu}</span></h1></header>
    <div class="gbar"><p class="gsum">${vehCount('', gateList().length)}</p></div>
    <div class="gdemo pre" aria-hidden="true">${gateList().map(gateCard).join('')}</div>
    <p class="glead">your vehicles, all in one place.</p>
    <div class="row2"><button class="secondary" data-view="login">log in</button><button class="primary" data-view="signup">sign up</button></div>
    <p class="gfine">${SITE_ID.name} is invite only for now.</p></div>`;
}
// copying a highlighted card: the invisible spaces between its pieces keep it readable everywhere, and here the line
// breaks some browsers add between a card's parts fold back into one line per card (name · details · STATE NUMBER)
document.addEventListener('copy', e => {
  const sel = getSelection(); if (!sel || !sel.rangeCount || !e.clipboardData) return;
  const n = sel.getRangeAt(0).commonAncestorContainer, el = n.nodeType === 1 ? n : n.parentElement;
  if (!el || !(el.closest('.veh') || el.querySelector('.veh'))) return;
  const t = sel.toString().replace(/[ \t]*\n+[ \t]*·[ \t]*\n+[ \t]*/g, ' · ').replace(/\n+ \n+/g, ' ').replace(/(\d)\n+-\n+([A-Z])/g, '$1-$2').replace(/\n{3,}/g, '\n\n').trim();
  e.clipboardData.setData('text/plain', t); e.preventDefault();
});
