// editing a vehicle happens in its own card (not for dealer accounts): "edit vehicle" opens the editor inside the opened card, above the card's row of
// "add item" and "edit vehicle", and that row slides down to the bottom of the screen: the card ends as far above the tab bar as the first card sits under the
// "N vehicles" line (measured), and what's in the editor scrolls inside it. the page doesn't darken. the row's "edit vehicle" reads "done" and closes it; a tap anywhere else puts it away too. what's in it saves as it goes (see auto in the editor).
// the editor is one node kept through the garage's redraws (VED.node), put back into the card after each (vedAfter, from render)
// "done" fades in as the row slides down, and out as it slides back up; "edit vehicle" fades in once the row is back (vedBack)
// while it's open, the opened card's details (vin, title, reg, the paint line, the specs, sold, purchase, items) fold away with the same slide, so the editor starts
// right under the card's head: only what the closed card shows stays (vedDet: they're gathered into one .vdet box after each redraw, folded by VED.o)
let VED = null, vedBack = null;   // VED: {id, node, moving, closing, o: how much of "done" shows, and how far the details are folded}; vedBack: {id, t}, the car whose "edit vehicle" is fading back in and since when
const VED_MS = 450;   // (a page moving: .45s on the move curve)
const vedCard = () => VED && view === 'garage' ? [...main.querySelectorAll('.vlist .card.veh')].find(c => c.dataset.id === VED.id) : null;
function vedRoom(card){   // how tall the editor is for the card to reach down to its place over the tab bar
  const first = main.querySelector('.vlist .card.veh'), sum = main.querySelector('.gbar .gsum') || main.querySelector('.gbar'), nav = document.querySelector('nav'); if (!first || !sum || !nav) return 0;
  const top = main.querySelector('.vlist .card.veh, .addwrap') || first;   // (the gap is the one under the "N vehicles" line, to whatever comes first: a garage with only sold cars has the add vehicle card there, and "sold" over its list)
  const ty = VED && VED.ty && top.dataset && top.dataset.id === VED.id ? VED.ty : 0;   // (the edited card itself first, moved by vedTy: its place, not where it's drawn)
  const gap = top.getBoundingClientRect().top - ty - sum.getBoundingClientRect().bottom, y0 = top.getBoundingClientRect().top - ty + scrollY;   // (the first card's place on the screen with the page at its top: the edited card is brought there. a garage of only sold cars: the add vehicle card's place, so a sold car being edited goes up over it and "sold", with all the room any car has)
  const nt = nav.hidden || !nav.getBoundingClientRect().height ? innerHeight : nav.getBoundingClientRect().top;
  const det = card.querySelector('.vdet'), dh = det ? det.getBoundingClientRect().height : 0;   // (the details as they are right now: the room is worked out for them folded away)
  return Math.max(0, nt - gap - y0 - (card.getBoundingClientRect().height - VED.node.getBoundingClientRect().height - dh));
}
// while a car is edited, every other card (the ones above it and under it, "sold" and its list) fades out with the slide and back in as it closes: the card ends a little
// above the tab bar, and the next card's top showed in that gap; the one above showed over it. the editor is all there is (main.vedhide hides, main.vedfade carries the fade both ways)
// and the page doesn't scroll while a car is edited: the editor fills the screen to the tab bar and scrolls inside itself, but the page grew with it and could be
// scrolled into empty room (with a scroll bar that wasn't there before, on windows). it's held still (html.vedlock); a page that had a scroll bar keeps its room (vedgut), so nothing shifts sideways
// only what's on the screen fades out when a car is edited: the cards out of sight are hidden at once, no fade of their own (.vedoff), places read first. a long
// garage made a fade for each of its hundreds of cards; on closing they're back at once too, out of sight, and the ones on screen fade back (vedClose's back)
function vedOff(on){
  const els = [...main.querySelectorAll('.vlist > .card.veh:not(.ved)')];
  if (!on) { els.forEach(e => { if (e.classList.contains('vedoff')) { e.classList.remove('vedoff'); e.style.containIntrinsicSize = ''; } }); return; }
  const rs = els.map(e => e.getBoundingClientRect());
  els.forEach((e, i) => { const off = !(rs[i].bottom > 0 && rs[i].top < innerHeight); if (off) e.style.containIntrinsicSize = rs[i].width.toFixed(2) + 'px ' + rs[i].height.toFixed(2) + 'px'; e.classList.toggle('vedoff', off); });   // (each keeps its own measured size while skipped, so nothing on the page moves)
}
function vedFocus(on, gone){ if (on && !main.classList.contains('vedhide')) vedOff(true); else if (!on) vedOff(false); main.classList.toggle('vedhide', on); if (on) main.classList.remove('gthold'); if (on) main.classList.add('vedfade'); else if (gone) main.classList.remove('vedfade');
  const de = document.documentElement; if (on && !de.classList.contains('vedlock')) { const sbw = innerWidth - de.clientWidth; de.style.setProperty('--sbw', sbw + 'px'); de.classList.toggle('vedgut', sbw > 0); de.classList.add('vedlock'); } else if (!on) { de.classList.remove('vedlock', 'vedgut'); de.style.removeProperty('--sbw'); } }   // (vedgut: the scroll bar's own width kept as room, measured)
function vedDet(card){   // the details gathered into one box over the editor, folded as far as VED.o says (0: all there, 1: gone)
  const body = card.querySelector('.vbody'); if (!body) return null;
  let det = body.querySelector(':scope > .vdet');
  if (!det) { const els = [...body.children].filter(e => e !== VED.node && !e.matches('.vacts:last-child')); if (!els.length) return null;
    det = document.createElement('div'); det.className = 'vdet'; els[0].before(det); els.forEach(e => det.append(e)); }
  // (and while the card folds shut (VED.saved), they stay folded: a car that had none when it opened, now with some (marked sold: its sold row), had them unfold
  // as the editor went, the card stopping 35px tall with them in it)
  const f = VED.cross || (VED.saved && VED.closing) ? 1 : VED.o == null ? 1 : VED.o;   // (VED.cross: folded away at once; a copy fades out where they were: vedCross)
  if (f >= 1) { det.style.height = '0px'; det.style.opacity = 0; }
  else if (f <= 0) { det.style.height = ''; det.style.opacity = ''; }
  else { det.style.height = ''; const h = det.getBoundingClientRect().height; det.style.height = h * (1 - f) + 'px'; det.style.opacity = 1 - f; }
  return det;
}
function vedAfter(){   // after a redraw: the editor goes back into its card (or is dropped, if the card isn't there or isn't open any more)
  if (!VED) return;
  const card = vedCard(), body = card && card.querySelector('.vbody'), acts = body && body.querySelector('.vacts:last-child');
  if (!acts) { VED = null; vedFocus(false, true); return; }
  card.classList.add('ved'); card.classList.toggle('vlh', !!VED.lh); acts.before(VED.node); vedDet(card);
  // (a car just added from the add card: its head, color strip and editor fade in over the add card's fading copy, on one clock, so a redraw in the middle (the
  // save's answer) carries on from where it was instead of showing them at once)
  if (VED.fadeAt) { const el = performance.now() - VED.fadeAt; if (el < INL_FADE) [...card.children].forEach(e => e.animate([{opacity: 0}, {opacity: 1}], {duration: INL_FADE, delay: -el, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'backwards'})); else VED.fadeAt = 0; }   // (vlh: the row's line held back while the editor comes, see vedRun)
  // ("delete vehicle" sits in the row itself, at the left where "add item" is otherwise (hidden while editing), so it's there without scrolling the editor: the editor's own button, moved)
  const del = VED.del || (VED.del = VED.node.querySelector('#del')); if (del) { acts.lastElementChild.before(del); del.style.opacity = VED.o == null ? 1 : VED.o; }
  // ("mark as sold" too, now the editor has no "edit vehicle" line to sit on: in the row, just left of "save")
  const sold = VED.sold || (VED.sold = VED.node.querySelector('#sold')); if (sold) { acts.lastElementChild.before(sold); sold.style.opacity = VED.o == null ? 1 : VED.o; }
  const pend = VED.pend || (VED.pend = VED.node.querySelector('#pend')); if (pend && sold) { sold.before(pend); pend.style.opacity = VED.o == null ? 1 : VED.o; }   // (a dealer's "pending", just left of it)
  if (VED.ty) vedTy(card);   // (moved up to the first card's place: see vedSlide)
  if (!VED.closing && !VED.moving) VED.node.style.height = vedRoom(card) + 'px';   // (while it's sliding, vedRun sets its height each frame)
}
// the slide, both ways: the editor's height and its fade (and "done"'s fade with it) are set frame by frame on the page-moving curve (.45s ease), not left to a css transition:
// the garage is redrawn while it runs (a save coming back), and a node put back into the page would lose a transition part way and jump
const vedEase = easeAt;   // (the page's move curve, --ease: the same one the css parts of this slide are on)
// the opened card's details and the editor trade places without either moving: the details fade out as a copy where they are while the editor, already in
// its final place right under the card's line, fades in and grows down from their height (closing: the editor fades out and folds up to their height, then they fade
// back in where they were). before, the details folded up as the editor grew, so the year make model box and the lines under it rode up 34px into place, and the
// details' line jumped 4px as the card's line lost its padding
function vedCross(card){   // the details' height, and (opening) their fading copy
  const det = card && card.querySelector('.vdet'); if (!det) return 0;
  const was = det.style.height; det.style.height = ''; const r = det.getBoundingClientRect(), hd = r.height; det.style.height = was;
  if (!VED.cross && hd && det.getClientRects().length) { const body = det.parentElement, br = body.getBoundingClientRect(), gh = det.cloneNode(true);
    gh.removeAttribute('id'); gh.querySelectorAll('[id]').forEach(x => x.removeAttribute('id'));
    if (getComputedStyle(body).position === 'static') body.style.position = 'relative';
    Object.assign(gh.style, {position: 'absolute', left: r.left - br.left - body.clientLeft + 'px', top: r.top - br.top - body.clientTop + 'px', width: r.width + 'px', height: hd + 'px', margin: 0, opacity: 1, pointerEvents: 'none', zIndex: 2});
    body.appendChild(gh); gh.animate([{opacity: 1}, {opacity: 0}], {duration: VED_MS, easing: EASE, fill: 'forwards'}).onfinish = () => gh.remove(); }
  VED.cross = true; vedDet(card); return hd; }
// (the editor reaches 4px back up over the card's body (.card.veh.ved .vedit, margin-top -4px), so it takes 4px less room than its height. its slide
// starts and ends that much taller than the details it stands in for: before, the line under the details (over "add item" / "delete vehicle") jumped 4px up the first
// frame it opened and 4px down the last frame it closed, and sat 4px off the editor's own divider fading in under it)
const vedLap = () => VED && VED.node ? Math.max(0, -parseFloat(getComputedStyle(VED.node).marginTop) || 0) : 0;
// (two dividers showed at once: the line over the card's bottom row ("add item" / "delete vehicle") rode down with the editor's edge as it
// opened, past the editor's own dividers fading in, and back up as it closed. now it doesn't move: a copy of it fades out where it was, the row slides without it, and it
// fades back in where the row lands. a save folds the row away instead, see vedClose)
function vedLine(copy){   // (copy: closing, the line is there to start with and fades where it is; opening, the row's line only comes with the editor, so it just waits to fade in where the row lands)
  const c = vedCard(), a = c && c.querySelector('.vbody > .vacts:last-child'); if (!a || VED.saved) return () => {};
  const cs = getComputedStyle(a), w = parseFloat(cs.borderTopWidth) || 0; if (!w) return () => {};
  const cr = c.getBoundingClientRect(), ar = a.getBoundingClientRect(), ln = document.createElement('i');
  Object.assign(ln.style, {position: 'absolute', left: ar.left - cr.left - c.clientLeft + 'px', top: ar.top - cr.top - c.clientTop + 'px', width: ar.width + 'px', height: w + 'px', background: cs.borderTopColor, pointerEvents: 'none', zIndex: 2});
  if (copy) { c.append(ln); ln.animate([{opacity: 1}, {opacity: 0}], {duration: INL_FADE, easing: EASE, fill: 'forwards'}).onfinish = () => ln.remove(); }
  const col = cs.borderTopColor; a.style.borderTopColor = 'transparent';
  return () => { const a2 = vedCard() && vedCard().querySelector('.vbody > .vacts:last-child'); if (!a2) return; a2.style.borderTopColor = '';
    a2.animate([{borderTopColor: 'transparent'}, {borderTopColor: col}], {duration: INL_FADE, easing: 'cubic-bezier(.45,0,.25,1)'}); };
}
function vedRun(h0, h1, show, fin, solid){   // (solid: the editor's words don't fade, only its height moves)
  const node = VED.node, t0 = performance.now(); VED.moving = true; node.style.overflow = 'hidden';
  // (opening, the row's line is held back (.vlh) from the moment the card is being edited, through its slide up to the first slot too: the editor going in
  // before the row gave the row its line at once, a second line under the card's own for the whole slide)
  // (the line fades in with the row's words, through the whole slide (set, below): the row stays where it ends, so its line can come with it. it used to wait
  // and fade in after; and the rule that held it back missed the row while the card's details stood after it, so the line showed through the slide, cut out, then faded in)
  const back = show ? () => { VED.lh = false; const c = vedCard(), a = c && [...c.querySelectorAll('.vbody > .vacts')].pop(); if (!c) return; c.classList.remove('vlh'); if (a) a.style.borderTopColor = ''; }
    : (VED.saved ? () => {} : (vedLine(true), () => {})); const fin0 = fin; fin = () => { if (show) back(); fin0(); };   // (closing, the line comes back with the details, in end2)
  // nothing in the card moves while the editor comes or goes: the words only fade, and the white card (which clips what's in it) is all that grows or shrinks.
  // the row under the editor (delete vehicle, mark as sold, done) stays where it ends (opening) or where it started (closing) by the editor's height change taken back off it;
  // a save folds the card shut by its own height, the editor and the row keeping their height and place (before, the body's padding and the row folded, and the year make model box rode up 5px)
  // (the height on the way is kept on whole screen pixels: the row below is held in place by the height's change taken back off it, and with the height between
  // pixels the browser rounded where the row is laid out but not how far it's moved back, so the row's words shook by a pixel as the editor opened. seen at a screen scale of 1)
  const px = devicePixelRatio || 1, set = e => { const cur = e >= 1 ? h1 : e <= 0 ? h0 : Math.round((h0 + (h1 - h0) * e) * px) / px, f = VED.fold; node.style.height = (f ? h0 : cur) + 'px'; VED.o = show ? (solid ? 1 : e) : 1 - e; node.style.opacity = VED.o;
    const c = vedCard(), b = c && c.querySelector('[data-act="veddone"]'); if (b) b.style.opacity = VED.o; if (VED.del) VED.del.style.opacity = VED.o; if (VED.sold) VED.sold.style.opacity = VED.o; if (VED.pend) VED.pend.style.opacity = VED.o; if (c) vedDet(c);
    const vb = c && c.querySelector('.vbody'), a = vb && [...vb.children].reverse().find(x => x.matches('.vacts'));
    if (a && !f) a.style.transform = `translateY(${(show ? h1 : h0) - cur}px)`;
    if (a && show && !f) a.style.borderTopColor = `color-mix(in srgb, var(--line) ${(e * 100).toFixed(1)}%, transparent)`;
    if (f && vb) { c.style.height = f.closed + (f.cH - f.closed) * (1 - e) + 'px'; vb.style.opacity = 1 - e; } };   // (the bar's stripes are a share of the bar: they follow the card's height by themselves, so nothing is set for them here)
  const step = now => { if (!VED || VED.node !== node) return; const p = Math.min(1, Math.max(0, (now - t0) / VED_MS)); set(vedEase(p)); if (p < 1) requestAnimationFrame(step); else { VED.moving = false; node.style.overflow = ''; const c = vedCard(), a = c && [...c.querySelectorAll('.vbody > .vacts')].pop(); if (a) a.style.transform = ''; fin(); } };
  set(0); requestAnimationFrame(step);
}
// the card being edited first moves up to the first card's place (the "first slot", under "N vehicles" with the page at its top), and the editor opens down from
// there, so it's always in the same place on the screen; the page itself doesn't scroll down to it any more. the move is a transform (VED.ty), kept through redraws
// (vedAfter); if the page was scrolled, it goes back to its top in step with the move, so the card glides straight from where it was to the slot. on closing, the editor
// folds first, then the card slides back down to its own place as the other cards fade back in under it. (a page moving: .45s ease, each)
const vedTy = c => { c.style.transform = VED && VED.ty ? `translateY(${VED.ty}px)` : ''; c.style.position = VED && VED.ty ? 'relative' : ''; c.style.zIndex = VED && VED.ty ? 3 : ''; };
function vedSlide(from, to, sy0, fin, sy1){   // (sy1: the page scrolls from the top back down to sy1 as it goes: closing, see vedClose)
  const t0 = performance.now(); VED.sliding = true;
  const set = e => { VED.ty = from + (to - from) * e; if (sy1) scrollTo(0, sy1 * e); else if (sy0) scrollTo(0, sy0 * (1 - e)); const c = vedCard(); if (c) vedTy(c); };
  const step = now => { if (!VED) return; const p = Math.min(1, Math.max(0, (now - t0) / VED_MS)); set(vedEase(p)); if (p < 1) requestAnimationFrame(step); else { VED.sliding = false; fin(); } };
  set(0); requestAnimationFrame(step);
}
function vedOpen(v, auto, from, up){   // (from: the add card's place, when the new car's card grows out of it. up: how far a phone's add card was over its own place, see inlPlace)
  if (VED) return;
  vedOff(true);   // (first, while the page is still as it was: every step after this skips the cards out of sight)
  const still = SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const node = document.createElement('div'); node.className = 'vedit';
  VED = {id: v.id, node, sold0: !!v.sold, moving: !still, o: still ? 1 : 0, top: false, lh: !still, fadeAt: from && !still ? performance.now() : 0}; openVeh[v.id] = true;   // (fadeAt: grown from the add card, the card's insides fade in, see vedAfter)   // (top: a car just added is drawn first in the list while its editor is open, where the add card was: see gOrder)
  if (!still) { node.style.height = '0px'; node.style.opacity = 0; }
  vehSheet(v, {host: node, close: vedClose, auto: !!auto});
  if (from || !vedCardOnly(v.id)) render(); else vedAfter(); main.getBoundingClientRect(); vedFocus(true);   // (the one card, unless it grows out of the add card: vedCardOnly)   // (drawn first, then put away: the other cards and the "+" / "sort" over them fade out from what's on the page. put away before the redraw, the redrawn ones were simply gone (measured: 0 at the first frame))
  const card = vedCard(); if (!card || !node.isConnected) { VED = null; vedFocus(false, true); return; }
  VED.topHTML = (() => { const t = document.createElement('template'); t.innerHTML = vedCardHTML(v); const nc = t.content.querySelector('.card.veh'); return nc ? vedTop(nc) : ''; })();   // (the card's top as it's drawn now: only drawn again when a save changes it, see vedPatch)
  if (node._secFit) node._secFit();   // (style and details both open when they fit the editor's room, measured now that it's in the card)
  const land = () => { node.style.opacity = ''; const c = vedCard(); if (!c || !VED || VED.closing) return; node.style.height = vedRoom(c) + 'px';
    const cal = node.querySelector('.dinl'); if (cal && cal._lock && cal.getBoundingClientRect().height) cal._lock();
    const first = main.querySelector('.vlist .card.veh, .addwrap'), to = c.getBoundingClientRect().top - first.getBoundingClientRect().top;   // (brought to where the first card sits, or the add vehicle card in a garage of only sold cars)
    // (the page is made tall enough to be scrolled that far: with nothing under the card (a garage of only sold cars) it used to stop short, the card left low and the editor cramped)
    if (to > 1) { main.style.minHeight = ''; const short = to + innerHeight - document.documentElement.scrollHeight; if (short > 0) main.style.minHeight = main.getBoundingClientRect().height + short + 'px'; }
    if (Math.abs(to) > 1) scrollTo({top: Math.max(0, to), behavior: still ? 'auto' : 'smooth'}); };
  // (grown from the add card: the editor starts at the height that makes the card as tall as the add card was, and is there at once rather than fading in)
  const h0 = from && !still ? Math.max(0, from.height - (card.getBoundingClientRect().height - node.getBoundingClientRect().height)) : 0;
  // (where the first slot is, in the page: the card goes there; a car just added is drawn first already, and a card grown from the add card stays where it is)
  const slot = main.querySelector('.vlist .card.veh, .addwrap'), sy0 = scrollY, shift = !from && slot ? slot.getBoundingClientRect().top - card.getBoundingClientRect().top : 0;
  // (on a phone the add card can be up in the header's place (the keyboard, or its picker): the new car's card is drawn where the add card was and grows
  // there, as on a computer, then goes down to the first slot (.45s ease, vedSlide) as the username and the "N vehicles" line fade back; kbfade is set again as it goes, the
  // add card's own reset having taken it away)
  // (closing the editor of a car just added, by a press off it or "done", made the card jump to the bottom, where a car
  // already in the garage slides back to its place. a car just added was drawn first in the list while its editor was open, and on closing it faded out there and in at
  // its own place, at the bottom. now it's in its own place in the list from the start, moved up to where the add card was (vedTy), exactly as a car opened from the
  // garage is moved to the first slot: closing, it folds and slides down to its place, the same as any other)
  if (from) { const cy = card.getBoundingClientRect().top, base = slot ? slot.getBoundingClientRect().top - cy : 0;
    VED.ty = still ? base : from.top - cy; vedTy(card); if (still) { land(); return; }
    const hd = vedCross(card), room = vedRoom(card);
    vedRun(h0 + hd + vedLap(), room, true, () => { if (!VED || VED.closing) return;
      if (up > .5) { main.classList.add('kbfade'); main.getBoundingClientRect(); main.classList.remove('kbup'); setTimeout(() => { if (!main.classList.contains('kbup')) main.classList.remove('kbfade'); }, 350); }
      if (Math.abs(VED.ty - base) > .5) vedSlide(VED.ty, base, 0, () => { if (!VED) return; VED.ty = base; const c = vedCard(); if (c) vedTy(c); land(); }); else land(); }, true); return; }
  if (up > .5) { main.classList.remove('kbup', 'kbfade'); }
  if (Math.abs(shift) < .5 && sy0 < .5) { if (still) land(); else { const hd = vedCross(card); vedRun(h0 + hd + vedLap(), vedRoom(card), true, land, !!from); } return; }
  if (still) { VED.ty = shift; VED.sy0 = sy0; scrollTo(0, 0); vedTy(card); land(); return; }
  VED.moving = true; VED.sy0 = sy0; vedSlide(0, shift, sy0, () => { if (!VED || VED.closing) return; const c = vedCard() || card, hd = vedCross(c); vedRun(h0 + hd + vedLap(), vedRoom(c), true, land, !!from); });
}
function vedClose(){   // the editor folds away to nothing and the row comes back up under the card's own lines; "done" fades out with it, then "edit vehicle" fades in
  if (!VED || VED.closing) return; VED.closing = true; dClose(); clearTimeout(VED.panTo); (VED.pan || []).forEach(a => { try { a.finish(); } catch (e) {} });   // (a top still changing height: there at once, the fold is measured from it)
  // (a car edited in the first slot, which doesn't move, let the others and the "+" / "sort" over them start back at the press, while its editor still covered the
  // cards: only the "+" and "sort" were seen coming back early. now they wait for the fold, as they do under a car that slides back: drawn again, then faded in (back))
  const moved = !!VED.ty, back = () => { const c = main.querySelector(`.vlist .card.veh[data-id="${CSS.escape(id)}"]`);
    // (only what's on the screen fades back: places read first, then the fades set. a long garage made a fade for each of its hundreds of cards, out of sight too)
    const els = [...main.querySelectorAll('.vlist > .card.veh, .sechead.soldh, .addwrap, .gbar .gtools')].filter(e => e !== c), rs = els.map(e => e.getBoundingClientRect());
    els.forEach((e, i) => { if (rs[i].bottom > 0 && rs[i].top < innerHeight) e.animate([{opacity: 0}, {opacity: 1}], {duration: VED_MS, easing: EASE, fill: 'backwards'}); }); };
  // (a car just added was held first in the list (VED.top): once its editor is away it goes to its own place in the order, and every card that moves slides there from where it
  // was, measured before and after the redraw, with the cards' own time and curve)
  // (after a save the card closes all the way, its row of "add item" / "edit vehicle" too, with the card's own close; a tap off the card leaves it open, as it was before editing)
  const saved = !!VED.saved, after = VED.after;   // (after: what follows once the editor is away and the page is drawn again: a delete, see gDelete)
  const node = VED.node, id = VED.id, end = () => { const still = SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const was = VED.top && !still ? new Map([...main.querySelectorAll('.vlist .card.veh')].map(c => [c.dataset.id, c.getBoundingClientRect().top])) : null;
    // (a car just added doesn't slide over the others from the first slot to its own: a copy of it fades out where it is while it fades in at its own place,
    // and the cards between slide to theirs: it's saved in its own place, never covering the car in the first slot)
    const c0 = was && vedCard(), gr = c0 && c0.getBoundingClientRect(), gh = c0 && c0.cloneNode(true);
    if (gh) { gh.removeAttribute('id'); gh.querySelectorAll('[id], .vedit').forEach(x => x.id ? x.removeAttribute('id') : x.remove()); }
    if (saved) openVeh[id] = false;   // (saved, the card was folded all the way while it closed: it's drawn closed, nothing left to close)
    VED = null; node.remove(); vedBack = {id, t: Date.now()}; main.style.minHeight = ''; vedFocus(false, true); if (was || !vedCardOnly(id)) render(); walkPrune();   // (the one card when the order stays: vedCardOnly)
    if (was) main.querySelectorAll('.vlist .card.veh').forEach(c => { if (c.dataset.id === id && gh) { c.animate([{opacity: 0}, {opacity: 1}], {duration: INL_FADE, easing: 'cubic-bezier(.45,0,.25,1)'}); return; }
      const t0 = was.get(c.dataset.id); if (t0 == null) return; const dy = t0 - c.getBoundingClientRect().top; if (Math.abs(dy) > .5) { c.style.zIndex = 1; c.animate([{transform: `translateY(${dy}px)`}, {transform: 'none'}], {duration: VEH_MS, easing: VEH_EASE}).onfinish = () => { c.style.zIndex = ''; }; } });
    if (gh) { const list = main.querySelector('.vlist:not(.soldlist)'); if (list) { if (getComputedStyle(list).position === 'static') list.style.position = 'relative'; const lr = list.getBoundingClientRect();
      Object.assign(gh.style, {position: 'absolute', left: gr.left - lr.left + 'px', top: gr.top - lr.top + 'px', width: gr.width + 'px', height: gr.height + 'px', margin: 0, zIndex: 0, pointerEvents: 'none', transform: ''});
      list.append(gh); gh.animate([{opacity: 1}, {opacity: 0}], {duration: INL_FADE, easing: EASE, fill: 'forwards'}).onfinish = () => gh.remove(); } }
    if (after) after(); };
  // (a car edited from further down the page comes back to where it was: the page went to the top with it as its editor opened, and closing, it slides back down
  // to its place while the page scrolls back to where it had been, so the card ends where it was tapped. it used to land in its place with the page left at the top:
  // in a long garage, a few hundred cards away from it)
  const sy0 = VED.sy0 || 0;
  if (SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches || !node.isConnected) { if (sy0) scrollTo(0, sy0); end(); vedBack = null; return; }
  // (moved up to the first slot: fold, then slide back down to its place as the others fade in under it)
  // (the editor folds to the details' height, not to nothing: when it's gone they're drawn back at that same height and fade in, so the card's bottom never jumps)
  // (a car edited and saved closes fully, with no "add item" / "edit vehicle" row showing on the way: saved, the
  // editor, the row under it and the line over them all fold to nothing together, the card closing to its name with the editor's own fold, and it's drawn closed
  // after; before, it folded to the details, drew the open card with "add item" / "edit vehicle" and only then closed it)
  // (am: the row's own margin, -4px on a car with nothing else in its body)
  // (set each frame by vedRun from what's measured here, on whatever the card is drawn as by then: a save redraws the page while it folds)
  if (saved) { const c = vedCard(), vb = c && c.querySelector('.vbody'), acts = vb && [...vb.children].reverse().find(x => x.matches('.vacts'));
    if (vb) VED.fold = {cH: c.getBoundingClientRect().height, closed: c.getBoundingClientRect().height - vb.getBoundingClientRect().height};
    // (marked sold, the card slid back to its place among the cars and then jumped down to the sold list. a card whose place has changed (sold, or
    // back from sold) goes from where it folded straight to its new place once the page is drawn: measured before and after, a page's own move, .45s ease)
    const nv = findVeh(id), swap = !!nv && !!nv.sold !== !!VED.sold0;
    const flip = () => { const c0 = vedCard(), y0 = c0 ? c0.getBoundingClientRect().top : null; end(); const c = main.querySelector(`.vlist .card.veh[data-id="${CSS.escape(id)}"]`);
      // (the other cards, put away while it was edited, are drawn new by then: they fade back in with the move, as they do when a card slides back to its old place)
      main.querySelectorAll('.vlist > .card.veh, .sechead.soldh, .addwrap, .gbar .gtools').forEach(e => { if (e !== c) e.animate([{opacity: 0}, {opacity: 1}], {duration: VED_MS, easing: EASE, fill: 'backwards'}); });
      if (c && y0 != null) { const dy = y0 - c.getBoundingClientRect().top; if (Math.abs(dy) > .5) { c.style.position = 'relative'; c.style.zIndex = 3; c.animate([{transform: `translateY(${dy}px)`}, {transform: 'none'}], {duration: VED_MS, easing: EASE}).onfinish = () => { c.style.zIndex = ''; c.style.position = ''; }; } } };
    vedRun(node.getBoundingClientRect().height, 0, false, swap ? flip : moved ? () => { vedFocus(false); vedSlide(VED.ty, 0, 0, end, VED.sy0); } : () => { end(); back(); }); return; }
  const hd = VED.cross ? vedCross(vedCard()) : 0, end2 = () => { end(); if (!hd) return; const c = main.querySelector(`.vlist .card.veh[data-id="${CSS.escape(id)}"] .vbody`);
    if (c) [...c.children].filter(e => !e.matches('.vacts:last-child')).forEach(e => e.animate([{opacity: 0}, {opacity: 1}], {duration: INL_FADE, easing: 'cubic-bezier(.45,0,.25,1)'}));
    const a = c && c.querySelector(':scope > .vacts:last-child'); if (a) a.animate([{borderTopColor: 'transparent'}, {borderTopColor: getComputedStyle(a).borderTopColor}], {duration: INL_FADE, easing: 'cubic-bezier(.45,0,.25,1)'}); };
  vedRun(node.getBoundingClientRect().height, hd ? hd + vedLap() : 0, false, moved ? () => { vedFocus(false); vedSlide(VED.ty, 0, 0, end2, VED.sy0); } : () => { end2(); back(); });
}
// a deleted car never shows its "add item" row: a car deleted from its
// editor goes from where it is, in one step. it was: the editor closing (the card back with its "add item" row), the card sliding back to its place, then fading
// while the gap closed: three moves for something that's going. now a copy of the card, editor and all, fades out where it is (INL_FADE) and the page is drawn
// without it at once; the other cards, faded out while it was edited, fade back in already in their new places once it's gone (their own .45s, as when an editor closes). the cards
// were out of sight, so there's no gap left to see closing
function vedDelete(id){
  const card = vedCard(), node = VED.node, still = SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
  VED.closing = true; dClose();
  const r = card && card.getBoundingClientRect(), gh = card && !still ? card.cloneNode(true) : null;
  if (gh) { gh.removeAttribute('id'); gh.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')); }
  VED = null; node.remove(); main.style.minHeight = ''; vedFocus(false, true); walkPrune();
  gDelHold = Date.now() + INL_FADE + VED_MS + 50; gOp({kind: 'vehicle', id, op: 'del'});
  // (the add vehicle card, back after the last car went, flashed: it had two fades at once, its own arrival (.gain, .6s from the redraw) and the
  // fade below (after the copy, .3s later). a browser that doesn't hold the second one's start at 0 while it waits (safari's) showed the first fading in, then dropped
  // it back to nothing when the second began. it takes the one below alone)
  gEmptyFade = 0; main.querySelectorAll('.addwrap.gain').forEach(a => { a.classList.remove('gain'); a.style.animationDelay = ''; });
  if (still) return;
  const list = main.querySelector('.vlist:not(.soldlist)') || main.querySelector('.vlist');
  if (gh && list) { if (getComputedStyle(list).position === 'static') list.style.position = 'relative'; const lr = list.getBoundingClientRect();
    Object.assign(gh.style, {position: 'absolute', left: r.left - lr.left + 'px', top: r.top - lr.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: 0, transform: '', zIndex: 2, pointerEvents: 'none'});
    list.append(gh); gh.animate([{opacity: 1}, {opacity: 0}], {duration: INL_FADE, easing: EASE, fill: 'forwards'}).onfinish = () => gh.remove(); }
  // (the others wait for the copy to be gone: it's over the first slot, where they'd arrive under it)
  main.querySelectorAll('.vlist > .card.veh, .sechead.soldh, .addwrap').forEach(e => { if (e !== gh) e.animate([{opacity: 0}, {opacity: 1}], {duration: VED_MS, delay: gh ? INL_FADE : 0, easing: EASE, fill: 'backwards'}); });
}
// a tap anywhere outside the card being edited (and its dropdowns) puts the editor away, as a tap on the darkened page used to
// (what's in it is saved first, so a press off the card loses nothing. after a press off the card or a save it always closes fully and then
// moves to its place: the card folds shut with the editor, as "done" does, then goes to its place. it used to stay open, its "add item" / "edit vehicle" row showing)
addEventListener('pointerdown', e => {
  if (!VED || VED.closing || sheet.classList.contains('open')) return;
  if (e.target.closest('nav')) { if (VED.node._flush) VED.node._flush(); return; }   // (off to another page: the editor goes with this one, what it held saved)
  if (e.target.closest('.card.veh.ved, .dpop, .toast')) return;
  vedDone(true);
}, true);
// the editor closing by something other than its "done" pill: what it holds unsaved is saved first (the editor's own _flush; a box that's wrong, the name empty, keeps
// the last good save), then it closes. shut: the card folds shut with it, as "done" does (the card's head pressed); otherwise the card is left open
// (a sold price the editor holds, not saved anywhere (it couldn't be locked): asked first, and "keep editing" leaves the editor open)
function vedDone(shut){ if (!VED || VED.closing || VED.going) return; const V = VED, go = () => { if (VED !== V || V.closing) return; if (shut) V.saved = true; vedClose(); };
  const held = () => V.node._held && V.node._held() ? V.node._heldAsk().then(y => { if (y) go(); else V.going = false; }) : go();
  if (V.node._flush) { V.going = true; V.node._flush().then(held, held); } else go(); }
// (and the page closing or reloading with it: the browser's own question)
addEventListener('beforeunload', e => { if (VED && VED.node && VED.node._held && VED.node._held()) { e.preventDefault(); e.returnValue = ''; } });
// a save while the editor is open: the page isn't drawn again, which would take the editor out of the page and put it back (the cursor lost, a phone's keyboard
// down, what's sliding in it cut short). only the car's own card is: its top (the color strip, the name, the line under it, the plate) when what it shows has changed,
// and its folded details, from what was just saved. the top can change height (a first price takes a line the paint name didn't): the top goes from its old height
// to its new one and the editor gives up or takes the same room, with the cards' own time and curve, so the card's bottom stays where it is. false: not done, draw the page
const vedCardHTML = v => { const n = (myVehicles() || []).filter(x => !!x.sold === !!v.sold).length; return vehCard(v, {own: true, grip: n > 1, site: SITE_PROFILES.includes(ME.username), noBuy: NO_BUY.includes(ME.username)}); };
// the edited card drawn again alone, in its place, when nothing else on the page changes: opening the editor or closing it used to draw the whole garage again,
// about 190ms for 370 cars, more with every car. the whole page is still drawn when the cards' order or the active / sold split would change (a sort by price after a
// new price, a car marked sold), or when the card isn't on the page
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
  { const sum = main.querySelector('.gbar .gsum'), act = (myVehicles() || []).filter(x => !x.sold), tot = act.reduce((t, x) => t + x.total, 0); if (sum) sum.innerHTML = vehCount(ME.username, act.length) + (tot && ME.kind !== 'dealer' ? ' · ' + fmtP(tot) + ' all in' : ''); }   // (the line over the cards, as the garage draws it)
  return nc;
}
const vedTop = nc => [...nc.children].filter(e => !e.matches('.vbody')).map(e => e.outerHTML).join('');
function vedPatch(){
  // (a save coming back while the editor folds shut (its last save, "mark as sold"'s on closing) waits: the card is drawn fresh once the fold is done. drawn in
  // the middle of it, the page's redraw put the card's details back unfolded under the folding editor, 34px of them with "add item" under: the card stopped 33px tall)
  if (VED.closing) return true;
  const card = vedCard(); if (!card || VED.moving || !VED.node.isConnected) return false;
  // (the top still on its way to a new height, from the save before: this one waits for it, nothing can be measured until it's there)
  if (VED.panT && performance.now() < VED.panT) { clearTimeout(VED.panTo); const V = VED; VED.panTo = setTimeout(() => { if (VED === V && view === 'garage') vedPatch(); }, VED.panT - performance.now() + 20); return true; }
  const v = findVeh(VED.id), body = card.querySelector(':scope > .vbody'), acts = body && body.querySelector(':scope > .vacts:last-child'); if (!v || !acts) return false;
  const t = document.createElement('template'); t.innerHTML = vedCardHTML(v);
  const nc = t.content.querySelector('.card.veh'), nb = nc && nc.querySelector(':scope > .vbody'); if (!nb) return false;
  const still = SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
  // (measured before anything changes: the top's height, the editor's, and the row's own margin, which is -4px only while the card has no details)
  const mt = e => e ? parseFloat(getComputedStyle(e).marginTop) || 0 : 0, hd0 = card.querySelector(':scope > .vhead'), h0 = hd0 ? hd0.getBoundingClientRect().height : 0, n0 = VED.node.getBoundingClientRect().height, a0 = mt(acts), vs0 = hd0 && hd0.querySelector('.vs') ? hd0.querySelector('.vs').innerHTML : '', vnTop = h => { const n = h && h.querySelector('.vn'); return n ? n.getBoundingClientRect().top - h.getBoundingClientRect().top : null; }, y0 = vnTop(hd0);
  const cl = nc.className; card.className = cl; card.classList.add('ved'); card.classList.toggle('vlh', !!VED.lh);
  // the folded details, as they are now (what the editor folds back to when it closes)
  [...body.children].forEach(e => { if (e !== VED.node && e !== acts) e.remove(); });
  [...nb.children].forEach(e => { if (!e.matches('.vacts:last-child')) VED.node.before(e); }); vedDet(card);
  const top = vedTop(nc), same = top === VED.topHTML; VED.topHTML = top;
  // (and the line over the cards, "N vehicles · $ all in", as the garage draws it)
  { const sum = main.querySelector('.gbar .gsum'), act = (myVehicles() || []).filter(x => !x.sold), tot = act.reduce((t, x) => t + x.total, 0); if (sum) sum.innerHTML = vehCount(ME.username, act.length) + (tot && ME.kind !== 'dealer' ? ' · ' + fmtP(tot) + ' all in' : ''); }
  if (!same) { [...card.children].forEach(e => { if (e !== body) e.remove(); }); [...nc.children].forEach(e => { if (e !== nb) body.before(e); }); fitPlates(card); }
  const hd = card.querySelector(':scope > .vhead'), h1 = hd ? hd.getBoundingClientRect().height : 0, n1 = vedRoom(card), a1 = mt(acts); VED.node.style.height = n1 + 'px';
  if (!still && hd) { const o = {duration: VEH_MS, easing: VEH_EASE}, pan = VED.pan = [];
    if (Math.abs(h1 - h0) > .5 && h0) { const y1 = vnTop(hd); hd.style.overflow = 'hidden'; const a = hd.animate([{height: h0 + 'px'}, {height: h1 + 'px'}], o); a.onfinish = () => { hd.style.overflow = ''; }; pan.push(a);
      // (the nudge: the top is drawn at its new size at once and only its height runs, so the name, centered in a top still at its old height, jumped (4.4px up for a
      // first price: measured 16 to 11.6 and back) before easing home. the name and the line under it are carried with the height: they go straight from where they were to
      // where they'll be. at each moment they sit half of what's left of the height off their place, so that and the name's own move, running out together, cancel it)
      const mid = hd.querySelector('.vmid'), k = y0 != null && y1 != null ? (y0 - y1) + (h1 - h0) / 2 : 0;
      if (mid && Math.abs(k) > .1) pan.push(mid.animate([{transform: `translateY(${k}px)`}, {transform: 'none'}], o)); }
    if (Math.abs(a1 - a0) > .1) pan.push(acts.animate([{marginTop: a0 + 'px'}, {marginTop: a1 + 'px'}], o));
    if (Math.abs(n1 - n0) > .5) pan.push(VED.node.animate([{height: n0 + 'px'}, {height: n1 + 'px'}], o));
    if (pan.length) VED.panT = performance.now() + VEH_MS;
    // (a new purchase date faded the whole line under the name in from nothing, the price that hadn't changed with it: a white flash on every save.
    // what was there and changed (a price, a time owned, a count) just reads its new value; only a piece that wasn't there before (a first price where the paint name was)
    // fades in)
    const vs = hd.querySelector('.vs'); if (!same && vs && vs.innerHTML !== vs0) { const was = new Set([...(new DOMParser().parseFromString('<div>' + vs0 + '</div>', 'text/html').body.firstChild.children)].map(e => e.tagName + '.' + e.className));
      [...vs.children].forEach(e => { if (!was.has(e.tagName + '.' + e.className)) e.animate([{opacity: 0}, {opacity: 1}], o); }); } }
  return true;
}
addEventListener('resize', () => { const c = vedCard(); if (c && !VED.closing && !VED.moving) VED.node.style.height = vedRoom(c) + 'px'; });
// (while a car's editor is still opening, taps on that card wait: a tap on its name went to "done" and folded it again, and one on a box landed on a field still
// moving into place. the card takes taps again as soon as it has landed, .45s; the rest of the page is untouched)
['pointerdown', 'click'].forEach(t => document.addEventListener(t, e => {
  if (!VED || VED.closing || !VED.moving) return; const c = vedCard();
  if (c && c.contains(e.target)) { e.preventDefault(); e.stopPropagation(); }
}, true));
