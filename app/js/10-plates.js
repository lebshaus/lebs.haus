// the looks whose number sits right of a picture, and the plates cut to a shape (more can be added to both)
const PLATE_RIGHT = ['okmonarch', 'txblack'], PLATE_SHAPED = [];
const YEAR_FILL = .8;   // [estimate] (the digits' share of the sticker's width: picked, not measured)
const TRIM_OK = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('text-box', 'trim-both cap alphabetic');   //
// a plate that is a button has the words on it at the start of its name, then what it does (a screen reader, and a voice command that says what's on the screen, need them there)
function plateLabels(root){
  (root || document).querySelectorAll('.plate[role="button"]').forEach(p => {
    const w = p.dataset.lab == null ? (p.dataset.lab = p.getAttribute('aria-label') || '') : p.dataset.lab;
    const t = [...p.querySelectorAll('small, b')].map(x => x.textContent).join(' ').replace(/\s+/g, ' ').trim().toLowerCase();
    p.setAttribute('aria-label', t ? t + ', ' + w : w);
  });
}
// the unit pill's slash, centered on the digits' ink: the middle of the font's / and of its 0 measured (canvas, at 400px), and the slash moved by their difference, in ems of its own size
function fitUnits(root){
  const u = (root || document).querySelector('.unit .usl'); if (!u) return;
  try { const c = fitPlates.cv || (fitPlates.cv = document.createElement('canvas').getContext('2d')), cs = getComputedStyle(u); c.font = `${cs.fontWeight} 400px ${cs.fontFamily}`;
    const mid = t => { const m = c.measureText(t); return (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2; }, d = (mid('/') - mid('0')) / 400;
    document.documentElement.style.setProperty('--usl', d.toFixed(4) + 'em'); } catch (e) {} }
function fitPlates(root){
  plateLabels(root); fitUnits(root);
  if (typeof ptsSnap === 'function') ptsSnap(root && root.querySelectorAll ? root : document);   // (windows: each "pts" pill set on a whole pixel, wherever the cards have just been drawn or moved: see ptsSnap)
  fitPaint(root);
  (root || document).querySelectorAll('.plate b').forEach(b => {   
    b.style.removeProperty('--px'); b.style.removeProperty('--hx');
    const cs = getComputedStyle(b), sh = PLATE_RIGHT.some(c => b.parentElement.classList.contains(c));
    // (a plate whose number sits right of a picture (PLATE_RIGHT) keeps it there, flush right, so it's the letters' own width that has to fit)
    // (a plate cut to a shape (PLATE_SHAPED): the number has the shape's room, the plate's width less its padding on both sides)
    const pc = PLATE_SHAPED.some(c => b.parentElement.classList.contains(c)) ? getComputedStyle(b.parentElement) : null, shape = pc ? (parseFloat(pc.paddingLeft) || 0) + (parseFloat(pc.paddingRight) || 0) : 0;
    b.style.wordSpacing = '';
    if (!sh && !pc) {
      // a number's ink may reach as near the plate's sides as the top line's ink does (the plate's top padding: the registration plate's month and year sticker sit that far in),
      // measured on the letters' ink, not their boxes. too wide for that: its spaces close up first, to as little as 40% of a space each, and only then is the whole number made smaller
      const pl = b.parentElement, pcs = getComputedStyle(pl), pad = parseFloat(pcs.getPropertyValue('--side')) || parseFloat(pcs.paddingTop) || 0, t = b.textContent.trim();   // (--side: a plate whose top padding isn't the top line's inset says the inset itself. florida's padding also holds its pinned name's line, which took 7px a side from its number's room)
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
    // montana's default sits right of the plate's middle (the state's own center); a number that, moved right, would run past the plate's edge is put on the plate's middle instead, where the room is the same each side
    const pl = b.parentElement; b.style.left = '';
    if (pl.classList.contains('st-montana')) { const r = document.createRange(); r.selectNodeContents(b); if (r.getBoundingClientRect().right > pl.getBoundingClientRect().left + pl.clientLeft + pl.clientWidth + .01) b.style.left = '0'; }
  });
  // california's motorcycle plate: the top line (the month, the year sticker and CAL, all by one scale) grows until its ink is as wide as the number's ink, the gaps staying
  // the real plate's .4em of CAL (ink to ink), and the number goes down by the gap that growth took from between them. a number narrower than the line at its own size leaves the line as it is
  // (it is centered over the number below). measured on the page: the inks from the font (as side() below); the lowering is worked out at the end of this function
  // (a plate that was the motorcycle's and is now another look, as the plate editor's preview is when another style is picked: what was set on it for the
  // motorcycle's layout (its top line's size and place, the number's lowering) is taken off, or the next look was drawn with them)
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
    const nl = f.getBoundingClientRect().left + room(b, txt[0])[0] * px, nr = rc(b).right - room(b, txt.slice(-1))[1] * px;   // (the number's ink, left and right: its last letter's right edge as the whole text's, the text being flush at both ends)
    const mr = rc(mo), cr = rc(nm), lN = room(mo, mo.textContent.trim()[0])[0], rV = room(mo, mo.textContent.trim().slice(-1))[1], lC = room(nm, nm.textContent.trim()[0])[0], rL = room(nm, nm.textContent.trim().slice(-1))[1];
    const e0 = parseFloat(getComputedStyle(nm).fontSize), line = (mr.width - lN - rV) + y.getBoundingClientRect().width + (cr.width - lC - rL) + 2 * .4 * e0, W = nr - nl;
    if (!(line > 0) || !(W > line)) return;
    sm.style.fontSize = (e0 * W / line).toFixed(3) + 'px'; p.dataset.cmE0 = e0;   // (the number is lowered at the end, once the sticker is centered: see below)
  });
  // california's motorcycle plate: CAL ends where the number's last letter ends, ink to ink (the L's right edge over the last letter's, each measured without its own
  // side room). nothing to measure (a blank number, a plate not on the page): the stylesheet's place, the plate's top padding in from the right
  (root || document).querySelectorAll('.plate.camoto').forEach(p => {
    const sm = p.querySelector('small'), b = p.querySelector('b'); if (!sm || !b) return; sm.style.marginRight = '';
    const end = el => { const r = document.createRange(); r.selectNodeContents(el); const q = [...r.getClientRects()].filter(x => x.width > 0); return q.length ? Math.max(...q.map(x => x.right)) : null; };
    const txt = b.textContent.trim(), eb = end(b), es = end(sm); if (!txt || eb == null || es == null) return;
    // (the room each last letter keeps on its right, from the font itself: its advance less its ink; the number's is squeezed with it when it's squeezed)
    const side = (el, ch) => { try { const c = fitPlates.cv || (fitPlates.cv = document.createElement('canvas').getContext('2d')), cs = getComputedStyle(el); c.font = `${cs.fontWeight} 400px ${cs.fontFamily}`; const m = c.measureText(ch); return (m.width - m.actualBoundingBoxRight) * parseFloat(cs.fontSize) / 400; } catch (e) { return 0; } };   // (measured at 400px and scaled down: a browser gives the ink's edge in whole pixels, no use at 7px)
    const px = parseFloat(b.style.getPropertyValue('--px')) || 1, d = (es - side(sm, (sm.querySelector('.crnm') || sm).textContent.trim().slice(-1))) - (eb - side(b, txt.slice(-1)) * px);
    sm.style.marginRight = (parseFloat(getComputedStyle(sm).marginRight) || 0) + d + 'px';
  });
  // the registration stickers centered by ink: the year sticker's middle on the name's capitals' middle (CAL, CALIFORNIA), the year's digits in the middle of
  // their sticker both ways, the month's capitals on the name's. where a text's baseline is comes from the page itself (a 0px box on it); its ink above and below the
  // baseline and either side of its start, from the font (measured at 400px and scaled down, as above)
  (root || document).querySelectorAll('.plate .cmyr').forEach(y => {
    const pl = y.closest('.plate'), i = y.querySelector('i'), nm = pl.querySelector('.crnm'), mo = pl.querySelector('.crmo, .cmmo'); if (!nm || !i) return;
    [y, i, mo].forEach(e => { if (e) e.style.transform = ''; });
    const rw = el => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); };
    // the motorcycle plate's year fills its sticker to YEAR_FILL of its width, by the digits' real width in this font (safari's system digits are narrower than inter's): one size rule for every screen
    i.style.fontSize = ''; if (pl.classList.contains('camoto')) { const fs = parseFloat(getComputedStyle(i).fontSize), w = rw(i).width, yw = y.getBoundingClientRect().width; if (w > 0 && yw > 0) i.style.fontSize = (fs * YEAR_FILL * yw / w).toFixed(2) + 'px'; }
    // the motorcycle plate's top line, by the number under it. the sticker is always in the middle, as far from the month's ink as from CAL's (the gap), .4em of CAL (the real plate's).
    // a number as wide as the line or wider: the line was grown above until its ink is the number's, so the month starts where the number starts and CAL ends where it ends, ink to ink.
    // a narrower one: the three sit centered over it, the line reaching past the number at both ends
    const tg = pl.querySelector('.cmtag'), b = pl.querySelector('b'), sm = pl.querySelector('small');
    if (tg && mo && b) { tg.style.gap = tg.style.marginRight = mo.style.marginRight = '';
      const t = b.firstChild && b.firstChild.nodeType === 3 ? b.firstChild : null, k = t ? t.textContent.search(/\S/) : -1, f = k >= 0 ? document.createRange() : null;
      if (f) { f.setStart(t, k); f.setEnd(t, k + 1); }
      const fr = f && f.getBoundingClientRect(), em = parseFloat(getComputedStyle(nm).fontSize), g0 = parseFloat(getComputedStyle(tg).columnGap) || 0, mr = rw(mo), nr = rw(nm), sw = y.getBoundingClientRect().width;
      // (each letter's own room either side of its ink, from the font: the advance less the ink, as side() above)
      const room = (el, ch) => { try { const c = fitPlates.cv, cs = getComputedStyle(el); c.font = `${cs.fontWeight} 400px ${cs.fontFamily}`; const m = c.measureText(ch), q = parseFloat(cs.fontSize) / 400; return [-m.actualBoundingBoxLeft * q, (m.width - m.actualBoundingBoxRight) * q]; } catch (e) { return [0, 0]; } };
      if (fr && fr.width > 0) { const mt = mo.textContent.trim(), ct = nm.textContent.trim(), px = parseFloat(b.style.getPropertyValue('--px')) || 1;
        const lN = room(mo, mt[0])[0], rV = room(mo, mt.slice(-1))[1], lC = room(nm, ct[0])[0], rL = room(nm, ct.slice(-1))[1], lS = room(b, t.textContent[k])[0] * px;
        // (CAL's ink already ends over the number's last letter's, set above: R. T: where the number's ink starts)
        const R = nr.right - rL, T = fr.left + lS, inks = (mr.width - lN - rV) + sw + (nr.width - lC - rL), need = (R - T - inks) / 2, G = Math.max(g0, need);
        mo.style.marginRight = (G - rV).toFixed(2) + 'px'; tg.style.gap = '0px'; tg.style.marginRight = (G - lC).toFixed(2) + 'px';
        if (need < g0 && sm) sm.style.marginRight = ((parseFloat(getComputedStyle(sm).marginRight) || 0) - (g0 - need)).toFixed(2) + 'px';   // (centered over the number: half the line's extra width goes past each end)
      } }
    // (colorado's month is a number, as large as its year's digits: never made smaller by the room the widest month's letters would need)
    if (mo && mo.classList.contains('crmo') && !pl.classList.contains('coregistration')) {   // (a month too wide for the room left of the name (the widest of the twelve, so every month is the same size): made smaller whole, keeping the motorcycle plate's gap, .4em of the name's size)
      mo.style.fontSize = ''; const cs = getComputedStyle(mo), fs = parseFloat(cs.fontSize), c = fitPlates.cv || (fitPlates.cv = document.createElement('canvas').getContext('2d')); c.font = `${cs.fontWeight} 400px ${cs.fontFamily}`;
      const wide = Math.max(...MONS.map(t => c.measureText(t).width)) * fs / 400, room = nm.getBoundingClientRect().left - mo.getBoundingClientRect().left - .4 * parseFloat(getComputedStyle(nm).fontSize);
      // (and where the month's sticker shows, it is the year's sticker's width: the widest month keeps the white the stylesheet gives a sticker's sides, 1px, 2px on the big plate,
      // so no month's letters reach its edges)
      mo.style.removeProperty('--mp'); let fit = wide > room && room > 0 ? room : wide; if (y && !pl.classList.contains('california') && !pl.classList.contains('capress') && !pl.classList.contains('camoto')) {
        const sw = y.getBoundingClientRect().width - 2 * (parseFloat(getComputedStyle(mo, '::before').right) * -1 || 0); if (sw > 0 && sw < fit) fit = sw; }
      if (fit < wide) mo.style.fontSize = (fs * fit / wide).toFixed(2) + 'px'; }
    // (a text's capitals' middle, from the page itself: a capital H on its line, cut to cap height and baseline (text-box), is as tall as the capitals and sits on the baseline.
    // the digits and the months' letters are capitals' height with nothing below the line. a browser without text-box: the baseline from a 0px box, the capitals' height from the font)
    const ink = el => { try { const pr = document.createElement('span');
      if (TRIM_OK) { pr.style.cssText = 'display:inline-block;width:0;overflow:visible;text-box:trim-both cap alphabetic;vertical-align:baseline'; pr.textContent = 'H'; el.append(pr); const r = pr.getBoundingClientRect(); pr.remove(); return (r.top + r.bottom) / 2; }
      pr.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'; el.append(pr); const base = pr.getBoundingClientRect().top; pr.remove();
      const c = fitPlates.cv || (fitPlates.cv = document.createElement('canvas').getContext('2d')), cs = getComputedStyle(el); c.font = `${cs.fontWeight} 400px ${cs.fontFamily}`; const m = c.measureText('H');
      return base - m.actualBoundingBoxAscent / 2 * parseFloat(cs.fontSize) / 400; } catch (e) { return null; } };
    // the registration plate's year sticker sits on the name's baseline (its bottom edge level with CALIFORNIA's letters' bottom) instead of centered on them. the white to its right
    // is then made the white above it (both measured from the plate's inside edge), which is the distance the sticker went up in the corner it was in; the month goes as far from its edge
    const foot = el => { const pr = document.createElement('span'); pr.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'; el.append(pr); const t = pr.getBoundingClientRect().top; pr.remove(); return t; };
    // (the name's baseline read without putting anything on its line: where its letters' box starts, and how far under a box's start the baseline is, taken from a
    // letter of its own off to one side whose box is cut at the baseline (text-box). a 0px box put on the name's line itself read about 1px high in safari on an iphone, where the
    // name is a part of the line's grid, and the stickers stood that much over the letters' feet. a browser that can't cut a box keeps the 0px box)
    const baseOf = el => { try { if (!TRIM_OK) return null; const r = rw(el); if (!(r.height > 0)) return null;
      const c = document.createElement('span'); c.style.cssText = 'all:unset;display:block;position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap;line-height:1;text-box:trim-both cap alphabetic'; c.textContent = 'H';
      el.parentElement.append(c); const a = c.getBoundingClientRect().bottom - rw(c).top; c.remove(); return a > 0 ? r.top + a : null; } catch (e) { return null; } };
    const n = ink(nm), d = ink(i), yr = y.getBoundingClientRect(); if (n == null || d == null) return;
    let dx = 0, mdx = 0, base = null, yc = null; if (!pl.classList.contains('camoto')) { base = baseOf(nm); if (base == null) base = foot(nm); }
    // (on the big plate california's year sticker stands a fourteenth of its height under the name's baseline, as washington's pair does there; the white to its right and the month's to its left follow)
    if (base != null && pl.classList.contains('big') && !pl.classList.contains('coregistration')) base += yr.height / 14;
    // (a name its plate lifts off its own line, as the 1984 plate's on its band: the stickers stand where the line is, not up in the corner with the name)
    if (base != null) { const cs = getComputedStyle(nm.parentElement), tf = cs.transform && cs.transform !== 'none' ? new DOMMatrix(cs.transform).m42 : 0; base -= (cs.position === 'relative' ? parseFloat(cs.top) || 0 : 0) + tf; }
    // colorado's are in the bottom corners, and its year sticker is centered on COLORADO's capitals (not stood on the baseline, where it rose too far over the name): the white
    // under it, to the plate's inside bottom edge, is then the white to its right, and the month's to its left
    if (pl.classList.contains('coregistration')) { const pb = pl.getBoundingClientRect(), il = pb.left + pl.clientLeft, ir = il + pl.clientWidth, dy = n - (yr.top + yr.height / 2), below = pb.top + pl.clientTop + pl.clientHeight - (yr.bottom + dy);
      dx = (ir - yr.right) - below; if (mo) mdx = below - (mo.getBoundingClientRect().left - il);
      y.style.transform = `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px)`; }
    else if (base != null) { const pb = pl.getBoundingClientRect(), it = pb.top + pl.clientTop, il = pb.left + pl.clientLeft, ir = il + pl.clientWidth, above = yr.top - (yr.bottom - base) - it;
      dx = (ir - yr.right) - above; let up = 0;
      // a wide name (safari's system capitals on a phone) can reach the sticker: it then goes further into its corner, the white above and to its right shrinking together,
      // until it is .4em of the name's size from the name's last letter (the gap the month keeps), but never so far that its corner would cross the plate's rounded inside corner
      // (the white kept is the inside radius less its 45 degree point: r (1 - 1 / sqrt 2)). the month mirrors it on the left
      const em = parseFloat(getComputedStyle(nm).fontSize), ri = Math.max(0, (parseFloat(getComputedStyle(pl).borderTopRightRadius) || 0) - pl.clientLeft), floor = ri * (1 - Math.SQRT1_2);
      // (only when the name would touch it: a name that only comes nearer than .4em leaves the sticker where it belongs. firefox draws CALIFORNIA a little wider at a card's
      // 7px, and the sticker rode up into the corner there)
      const want = -((yr.left + dx) - rw(nm).right); if (want > 0) { up = Math.max(0, Math.min(want, above - floor)); dx += up + Math.max(0, Math.min(1, ir - (yr.right + dx + up))); }   // (and 1px more to the right, short of the plate's inside edge: in its corner it ended against the name's last letter)
      else if (want > -1) dx += Math.max(0, Math.min(1 + want, ir - (yr.right + dx)));   // (a name that ends less than that 1px before the sticker: the sticker goes right until it has the 1px, and stays on the line)
      if (mo) mdx = (above - up) - (mo.getBoundingClientRect().left - il);
      y.style.transform = `translate(${dx.toFixed(2)}px, ${(base - yr.bottom - up).toFixed(2)}px)`; yc = base - up - yr.height / 2; }
    else y.style.transform = `translateY(${(n - (yr.top + yr.height / 2)).toFixed(2)}px)`;
    if (!TRIM_OK) i.style.transform = `translateY(${(yr.top + yr.height / 2 - d).toFixed(2)}px)`;   // (with text-box, the stylesheet cuts the digits' box to them, so the sticker centers them itself)   // (side to side, the digits' own box is centered: their side room is even, and a canvas can't always draw the page's font (safari's system font) to measure it)
    // the month's white sticker is centered on its letters (--my). on a plate that isn't white the sticker shows, so there it is the sticker that mirrors the year's:
    // its edge as far from the plate's as the year's, its middle level with the year's
    // (and there every month's sticker is the year's sticker's width, its letters in its middle, as the real ones are one size: a wide month's no longer reaches further toward
    // the plate's edge than a narrow one's, and with the gaps to the name even, the white to the plate's edge is the year's too)
    if (mo) { mo.style.removeProperty('--mp'); const dark = !pl.classList.contains('california') && !pl.classList.contains('capress') && yc != null, m0 = mo.getBoundingClientRect(),
      own = dark && TRIM_OK && mo.hasAttribute('data-m') && !pl.classList.contains('coregistration'), q = own ? (m0.top + m0.bottom) / 2 : ink(mo);   // (own: the sticker looks' month, whose box the stylesheet cuts to its capitals: its middle is the letters' middle, and the sticker centers on it by itself)
      if (q != null) { const mr = m0; let pad = dark ? Math.max(0, (yr.width - mr.width) / 2) : 0;
      // (on such a plate the two stickers are equally far from the name, not from the plate's edges: the month's sticker is the wider one, so with even edges it stood nearer
      // the name's first letter than the year's stands from its last. it goes left until the two gaps match, never past the white the inside corner keeps)
      let tx = mdx + pad; if (dark) { const nr = rw(nm), gap = (yr.left + dx) - nr.right, pb = pl.getBoundingClientRect(), il = pb.left + pl.clientLeft, ri = Math.max(0, (parseFloat(getComputedStyle(pl).borderTopLeftRadius) || 0) - pl.clientLeft);
        // (where the corner's white stops it short of that, a month narrower than the widest gives up side white, down to the widest month's own, so the sticker ends as far
        // from the name as the year's begins: the widest months stay as they are)
        // (on a card the month's sticker keeps 2px from the name's first letter, where a name that reaches the year's sticker leaves 1px before it: a white sticker 1px from
        // the name's round first letter read as touching it. as far as the corner's white lets it go; the big plate's is as it was)
        if (gap > 0) { const mg = pl.classList.contains('big') ? gap : Math.max(gap, 2), lim = il + ri * (1 - Math.SQRT1_2), fit = (nr.left - mg - lim - mr.width) / 2; if (fit < pad) pad = Math.max(fit, Math.min(pad, pl.classList.contains('big') ? 2 : 1));
          tx = Math.max(lim - (mr.left - pad), nr.left - mg - (mr.right + pad)); } mo.style.setProperty('--mp', pad.toFixed(2) + 'px'); }
      if (own) mo.style.removeProperty('--my'); else mo.style.setProperty('--my', (q - mr.top).toFixed(2) + 'px'); mo.style.transform = `translate(${tx.toFixed(2)}px, ${((dark ? yc : n) - q).toFixed(2)}px)`; } }
    // (on a screen with fewer than two pixels to a px, the sticker's top is put on a whole screen pixel, the month with it: its digits are drawn on whole pixels there,
    // and under a sticker that started part way down one they stood a pixel low)
    const dpr = window.devicePixelRatio || 1; if (dpr < 2 && !pl.classList.contains('camoto')) { const t = y.getBoundingClientRect().top + window.scrollY, sn = Math.round(t * dpr) / dpr - t;
      if (Math.abs(sn) > .01) { y.style.transform += ` translateY(${sn.toFixed(3)}px)`; if (mo && mo.classList.contains('crmo') && mo.style.transform) mo.style.transform += ` translateY(${sn.toFixed(3)}px)`; } }
  });
  // washington's pair of stickers, made smaller whole where the name leaves them less than their own width: the name's ink, then .2em of its size, then the pair
  (root || document).querySelectorAll('.plate .wtag').forEach(tg => { tg.style.transform = '';
    const nm = tg.parentElement.querySelector('.crnm'); if (!nm) return; const r = document.createRange(); r.selectNodeContents(nm);
    // (on a card the pair is as tall as the name's capitals, measured: a letter trimmed to its cap height. where a browser doesn't trim, the pair keeps its own height)
    tg.style.removeProperty('--wh'); const big = !!tg.closest('.plate.big'); if (!big) { const cp = document.createElement('span'); cp.textContent = 'H'; cp.style.cssText = 'display:inline-block;line-height:1;text-box:trim-both cap alphabetic'; nm.append(cp); const ch = cp.offsetHeight ? cp.getBoundingClientRect().height : 0, fs = parseFloat(getComputedStyle(nm).fontSize); cp.remove(); if (ch > 0 && ch < fs * .9) { const w0 = tg.getBoundingClientRect(), rm = w0.right - r.getBoundingClientRect().right - .2 * fs, sc = w0.width > 0 && rm > 0 && rm < w0.width ? rm / w0.width : 1; tg.style.setProperty('--wh', (ch / sc).toFixed(2) + 'px'); } }   // (over the scale the pair is drawn at below, so it's the capitals' height as drawn)
    const tr = tg.getBoundingClientRect(), room = tr.right - r.getBoundingClientRect().right - .2 * parseFloat(getComputedStyle(nm).fontSize);
    // (and stood on the name's baseline, as california's year sticker is: the pair's foot level with the letters' feet)
    const pr = document.createElement('span'); pr.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'; nm.append(pr); const base = pr.getBoundingClientRect().top; pr.remove();
    // (the big plate's pair is its own 14px, taller than the name, a pixel under the baseline: only a card's is the capitals' height) [estimate] (that pixel: by eye)
    tg.style.transform = `translateY(${(base - tr.bottom + (big ? tr.height / 14 : 0)).toFixed(2)}px)` + (tr.width > 0 && room > 0 && room < tr.width ? ` scale(${(room / tr.width).toFixed(4)})` : ''); });
  // the motorcycle plate's number, lowered so the gap between the year sticker's bottom (the line's lowest ink) and the number's top is what it was at the line's own size.
  // everything in the line is in em of CAL's size e (its height, the sticker's place, its centering), so with e0 the size before the growth the line's bottom was (yb - top) * e0 / e
  // below the line's top then, and the number's box top, centered in what the line leaves, (smH - smH * e0 / e) / 2 higher: the gap there less the gap now is the lowering
  (root || document).querySelectorAll('.plate.camoto').forEach(p => {
    const b = p.querySelector('b'), sm = p.querySelector('small'), y = p.querySelector('.cmyr'), nm = p.querySelector('.crnm'); if (!b) return; b.style.removeProperty('--ly');
    const e0 = parseFloat(p.dataset.cmE0); if (!(e0 > 0) || !sm || !y || !nm) return;
    const e = parseFloat(getComputedStyle(nm).fontSize), h = sm.getBoundingClientRect();
    const ty = parseFloat((/-?[\d.]+/.exec(y.style.transform) || [0])[0]) || 0;   // (the sticker's centering nudge is the text's, pixel by pixel: left out, the lowering follows the layout alone)
    if (e > e0) b.style.setProperty('--ly', ((1 - e0 / e) * ((y.getBoundingClientRect().bottom - ty - h.top) - h.height / 2)).toFixed(2) + 'px');
  });
}
// a state's own default plate (picture in /plates/<state>.png, colors in the css), used when the style is default
// (washington's is a picture; the rest are drawn: the plate's color, its lettering, and a small mark where the real one has one)
const STATE_LOOKS = ['washington', 'alaska', 'connecticut', 'delaware', 'kentucky', 'louisiana', 'maine', 'massachusetts', 'michigan', 'new jersey', 'new mexico', 'rhode island', 'tennessee', 'texas', 'vermont', 'virginia', 'west virginia', 'colorado', 'district of columbia', 'georgia', 'illinois', 'kansas', 'maryland', 'mississippi', 'north carolina', 'pennsylvania', 'south carolina', 'alabama', 'arizona', 'arkansas', 'hawaii', 'idaho', 'indiana', 'iowa', 'minnesota', 'missouri', 'nebraska', 'nevada', 'new hampshire', 'new york', 'north dakota', 'ohio', 'oregon', 'south dakota', 'utah', 'wisconsin', 'wyoming', 'montana', 'alberta', 'british columbia', 'manitoba', 'new brunswick', 'newfoundland and labrador', 'northwest territories', 'nova scotia', 'nunavut', 'ontario', 'prince edward island', 'quebec', 'saskatchewan', 'yukon'];
// a mark between the letters and the numbers, like oklahoma's star: alaska's flag, new mexico's zia sun, georgia's peach, mississippi's magnolia,
// maryland's and dc's flags, alberta's wild rose, oklahoma's star (on a 6- or 7-character number: the first 3, the mark, the rest; any other length shows the number alone)
const PLATE_SEP = dict({'st-alaska': 'akflag', 'st-new-mexico': 'zia', 'st-georgia': 'peach', 'st-mississippi': 'magnolia', 'mdshield': 'mdflag', 'st-district-of-columbia': 'dcflag', 'st-oregon': 'fir', 'st-alberta': 'rose', 'okstar': 'okstar'});
// the number as the plate shows it: oklahoma's mark sits in the middle of a 6 or 7 character number (the first 3, the mark, the rest); florida's is as typed, with room for the picture only where spaces are typed
// a ★ typed in a plate number is drawn as a star shape the number's color, about 3/4 as tall as the letters and centered on them
const starify = h => String(h).replace(/ (?![^<]*>)/g, '\u00a0').replace(/★/g, '<i class="pstar" aria-label="star"></i>');   // spaces in the number (outside tags) stay put, even next to a star
const plateNum = (txt, cls) => starify(plateNum0(txt, cls));
// looks that draw their number their own way: each (number, the plate's classes) gives the number's html, or null for the usual
const STACKED = dict({njanimal: 'IM'});
const PLATE_NUMS = [
  // new jersey's animal friendly plate: I stacked over M, then the number (typing IM is optional). STACKED: a look's class and its two letters
  (t, cls) => { const k = Object.keys(STACKED).find(x => new RegExp('\\b' + x + '\\b').test(cls)); if (!k) return null; const [a, b] = STACKED[k];
    return `<span class="nib"><span class="ni" aria-label="${a}${b}"><span>${a}</span><span>${b}</span></span></span>${esc(t.replace(new RegExp('^\\s*' + a + '\\s*' + b + '\\s*', 'i'), ''))}`; },
  // california press plate: the PP-in-a-triangle mark stands in for the letters PP, then the number (typing PP is optional)
  (t, cls) => /\bcapress\b/.test(cls) ? `<i class="ppl" aria-label="PP"></i>${esc(t.replace(/^\s*pp\s*/i, ''))}` : null,
  // california's plate with a star before its number: a ★ typed first, then a space, stands apart at the plate's left and the number keeps the middle, as on the real plate
  // (.far, in the css; the space is kept, the least there is between the two). with no space after it, a ★ stays beside its number as anywhere else
  (t, cls) => { const m = /\bcalifornia\b/.test(cls) && /^(★ +)([^ ].*)$/.exec(t); return m ? `<span class="far">${m[1]}</span>${esc(m[2])}` : null; }
];
const plateNum0 = (txt, cls) => {
  const t = String(txt || '');
  for (const f of PLATE_NUMS) { const h = f(t, cls || ''); if (h != null) return h; }   // (a look that draws its number its own way)
  const sep = Object.keys(PLATE_SEP).find(k => new RegExp('\\b' + k + '\\b').test(cls || ''));
  if (sep) { const u = t.replace(/\s+/g, ''); return (u.length === 6 || u.length === 7) && !/★/.test(u) ? `${esc(u.slice(0, 3))}<i class="psep ${PLATE_SEP[sep]}" aria-hidden="true"></i>${esc(u.slice(3))}` : esc(t) || '&nbsp;'; }
  if (/\bst-washington\b/.test(cls || '') && t.includes('-')) return esc(t).replace(/-/g, '<span class="pdash">-</span>');   // washington's 123-ABC: the dash stands apart, like the real plate's
  return esc(t) || '&nbsp;';
};
// california's, florida's and oklahoma's default is their own named plate (so that plate's chip isn't listed twice for them)
const STATE_OWN = dict({california: 'california', florida: 'florida', oklahoma: 'okstar'});
const STYLE_CLS = dict({caregistration: 'california caregistration', coregistration: 'st-colorado coregistration', coadopt: 'st-colorado cotop coadopt', coski: 'st-colorado cotop coski', ondealer: 'st-ontario ondealer', camoto: 'camoto mc', riwave: 'st-rhode-island riwave', nv2001: 'st-nevada nv2001', nvtahoe: 'st-nevada nvtahoe', mdshield: 'st-maryland mdshield', inblackout: 'st-indiana inblackout', txblackout: 'st-texas txblackout', vascenic: 'st-virginia vascenic',
  scblackout: 'st-scpalmetto scblackout', njanimal: 'st-new-jersey njanimal', cogreen: 'st-colorado cogreen', nmturq: 'st-new-mexico nmturq', deblack: 'blackout', miblack: 'blackout', utblack: 'blackout',
  ohpride: 'st-ohpride', albeach: 'st-albeach', pakeystone: 'st-pakeystone', scpalmetto: 'st-scpalmetto', scliberty: 'st-scliberty', abrose: 'st-abrose',
  cohorseless: 'st-colorado cotop cohorseless', mtvintage: 'st-montana mtvintage', rielectric: 'st-rhode-island rielectric', vablack: 'blackout', wypioneer: 'blackout'});   // (a look that is a variation on its state's own plate; mc: a motorcycle plate's shape, 7 x 4 in, for any state's look to take; a black plate under its state's own name wears "blackout")
const plateCls = (style, st) => STYLE_CLS[style] ? STYLE_CLS[style] : style && style !== 'standard' ? style : STATE_OWN[st] || (STATE_LOOKS.includes(st) ? 'st-' + st.replace(/ /g, '-') : '');
// california's motorcycle plate wears its registration stickers left of CAL, as the real one does: the month in the month sticker's blue, then the year on the year sticker.
// with a registration date saved, its month and year; without one (and on a sample plate), this month and year
// the year sticker's color goes round five years, as california's do (2024 blue, 2025 yellow, 2026 red, 2027 green, 2028 orange, then blue again): each the median of
// that sticker's fill from six real plates, the red lifted (same hue and saturation) to 4.5:1 against the year's #1c1b19, the others already past it
const YEAR_TAGS = ['#2499e1', '#deb828', '#e54e48', '#1daa7e', '#dd7e23'];
const MONS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
// the month and year the stickers show: the car's reg_tag, which is only there when its owner picked a look with stickers and has a registration date (the same for everyone who
// sees the car, signed in or not), or this month and year on a sample plate. anything else: no stickers, never a made-up date
const regTag = v => { const t = v && v.regTag, d = new Date(); return t ? [MONS[+t.slice(5, 7) - 1], +t.slice(0, 4)] : v && v.sample ? [MONS[d.getMonth()], d.getFullYear()] : null; };
// a year whose own sticker has been measured (OLD_TAGS) is drawn as that sticker was, a small CA and two digits.
// [estimate] 1990's green is the #4d8761 of a photo of a real sticker, made a little brighter by eye (hsl 141, 27%, 42% to 141, 35%, 47%) to stand out on the blue plate
const OLD_TAGS = {1990: '#4ea26b'};
const yearTag = yr => OLD_TAGS[yr] ? `<span class="cmyr" style="background:${OLD_TAGS[yr]}"><i class="cmold"><u>CA</u><b>${String(yr).slice(-2)}</b></i></span>` : `<span class="cmyr" style="background:${YEAR_TAGS[((yr - 2024) % 5 + 5) % 5]}"><i>${yr}</i></span>`;
// colorado's "registration" plate: the month in the bottom left corner, as its number (1 to 12, in california's month's blue and size), and the year in the bottom right, on COLORADO's line, as its tabs sit on the real plate. its year
// sticker shows two digits ("26"), at twice california's size (two digits in the room four take there), and goes round four colors (2024 green, 2025 orange, 2026 yellow, 2027 red, then green again).
// [estimate] the four fills are california's own green, orange, yellow and red (YEAR_TAGS), and the month its blue: colorado's own stickers haven't been measured
// washington's stickers. the month's color goes by quarter (january to march black, then blue, red, green) and the year's round five years (2020 white, then blue, red,
// green, black; 2025 white, 2026 blue). the red, green and blue are the medians of those stickers in photos of real plates; a white year is the plate's own white.
// [estimate] the black is the site's ink, not measured; a blue month, and the years but 2025 and 2026, follow the published order and weren't seen on a plate
const WA_MONTHS = ['#1c1b19', '#0364cc', '#dc2e2e', '#008274'], WA_YEARS = ['#fff', '#0364cc', '#dc2e2e', '#008274', '#1c1b19'];
const CO_YEAR_TAGS = [YEAR_TAGS[3], YEAR_TAGS[4], YEAR_TAGS[1], YEAR_TAGS[2]];
const coYearTag = yr => `<span class="cmyr" style="background:${CO_YEAR_TAGS[((yr - 2024) % 4 + 4) % 4]}"><i>${String(yr).slice(-2)}</i></span>`;
// the motorcycle plate shows its month and year sticker only with a saved registration date (or on a sample plate); without one it is the right-aligned name alone
// california's "registration" plate wears them, with the saved registration date or, without one, this month and year (the default plate is plain again):
// the month in the left corner and the year sticker in the right, on the name's line. the name is its own span (crnm) on both, for the stickers' centering (fitPlates)
const plateTop = (st, pc, v) => {
  const name = `<span class="crnm">${esc(plateState(st, pc))}</span>`;
  if (/\bcamoto\b/.test(pc || '')) { const rt = regTag(v); if (!rt) return name; const [m, y] = rt; return `<span class="cmtag" aria-hidden="true"><span class="cmmo">${m}</span>${yearTag(y)}</span>${name}`; }
  // (every california look wears them with a saved month and year, which a car has only while its stickers are switched on: never on a sample, but the registration look's)
  if (st === 'california' && (/\bcaregistration\b/.test(pc || '') ? regTag(v) : /(^| )(california|cablue|cablack|cagolden|cawhale|caolympic|capress)( |$)/.test(pc || '') && v && v.regTag)) { const [m, y] = regTag(v); return `<span class="crmo" aria-hidden="true" data-m="${m}">${m}</span>${name}<span class="crtag" aria-hidden="true">${yearTag(y)}</span>`; }
  if (st === 'colorado' && /\bcoregistration\b/.test(pc || '') && regTag(v)) { const [m, y] = regTag(v); return `<span class="crmo" aria-hidden="true">${MONS.indexOf(m) + 1}</span>${name}<span class="crtag" aria-hidden="true">${coYearTag(y)}</span>`; }
  if (st === 'washington' && /(^| )st-washington( |$)/.test(pc || '') && v && v.regTag) { const [m, y] = regTag(v), mo = MONS.indexOf(m), yc = WA_YEARS[((y - 2020) % 5 + 5) % 5];
    return `${name}<span class="wtag" aria-hidden="true"><span class="wmo" style="background:${WA_MONTHS[Math.floor(mo / 3)]};color:#fff"><i>${mo + 1}</i></span><span class="wyr" style="background:${yc};color:${yc === '#fff' ? '#1c1b19' : '#fff'}"><i>${y}</i></span></span>`; }
  return esc(plateState(st, pc));
};
// a car with no plate can have its empty plate put away: held down for HOLD_MS (the same long press as holding a card, 13-garage-page.js) it fades out, and a tap where it was brings it back.
// kept as the plate style "hidden" on a car with no plate (the style field is already saved and synced, so no new column); only its owner ever sees an empty plate, so nobody else is affected.
// the plate keeps its room and stays tappable at no opacity, so the card doesn't move. PLATE_FADE is the css's .25s: the change is saved once the fade has run, and plateAway holds the new
// state meanwhile so a redraw in between agrees with it
const PLATE_FADE = 250;
const plateAway = dict({});
const plateIsHidden = v => v.id in plateAway ? plateAway[v.id] : v.plateStyle === 'hidden';
function plateHide(v, el, hide){
  plateAway[v.id] = hide;
  if (!hide && el.matches(':hover')) { plateRest(v.id); el.style.transition = 'none'; el.classList.add('nohov'); el.offsetWidth; el.style.transition = ''; }   // (white at once, with no fade from the hover grey, while it fades back in)
  el.classList.toggle('hid', hide);
  // (a hidden plate's sticker month goes too: nothing of the plate is left for others to read)
  setTimeout(() => { delete plateAway[v.id]; gOp({kind: 'vehicle', id: v.id, fields: hide ? {plate_style: 'hidden', reg_tag: null} : {plate_style: ''}}); }, PLATE_FADE);
}
// a plate brought back with the pointer still on it comes back white and stays white (no hover colors) until the pointer has left it: the saving redraws the card, and a plate
// drawn afresh is not under the pointer until the browser next works out what is (a frame or two), so it would come up white and then fade to its hover grey. plateQuiet is the id of
// such a plate: it is drawn with .nohov from its first frame, and the pointer's next move off it (or out of the page) hands it back to the real hover, which greys it when the pointer is on it again
let plateQuiet = null;
function plateRest(id){ plateQuiet = id; addEventListener('pointermove', plateRestEnd, true); document.documentElement.addEventListener('mouseleave', plateRestEnd); }
function plateRestEnd(e){
  const p = e.target.closest && e.target.closest('.plate.blank'); if (p && p.dataset.car === plateQuiet) return;
  plateQuiet = null; removeEventListener('pointermove', plateRestEnd, true); document.documentElement.removeEventListener('mouseleave', plateRestEnd); document.querySelectorAll('.plate.nohov').forEach(x => x.classList.remove('nohov'));
}
function plateHTML(v, own, place){
  // a european plate, drawn only where a sample car is given one (v.euro: its country's letters; admin's "home page" card): not a look a car can be given
  if (v.euro && v.plate) return `<span class="plate euro"><span class="cps"> · </span><small>${esc(v.euro)}</small><span class="cps"> </span><b>${plateNum(v.plate, 'euro')}</b></span>`;
  // (`place`: a dealer's plate the admin can tap to say which of the dealer's places the car is at; its card's key)
  const tap = own ? ` data-act="plate" data-car="${esc(v.id)}" role="button" tabindex="0" aria-label="license plate"` : place ? ` data-act="dplate" data-k="${esc(place)}" role="button" tabindex="0" aria-label="where this vehicle is"` : '';   // (a tab stop: the plate's card could only be opened with the pointer)
  // a plate saved without a state (only possible from an old record or a sheet's import: the plate card needs one) isn't drawn: a plate always says its state.
  // its owner has the empty plate, whose card opens with the number already in it
  if (v.plate && v.state) { const pc = plateCls(PLATE_STYLES.includes(v.plateStyle) ? v.plateStyle : '', v.state);
    return `<span class="plate ${pc} ${v.plate.replace(/\s/g, '').length >= 8 ? 'p8' : ''}"${tap}><span class="cps"> · </span><small>${plateTop(v.state, pc, v)}</small><span class="cps"> </span><b>${plateNum(v.plate, pc)}</b></span>`; }
  return own ? `<span class="plate blank ${plateSel === v.id ? 'sel' : ''}${plateIsHidden(v) ? ' hid' : ''}${plateQuiet === v.id ? ' nohov' : ''}"${tap}>${PLUS}</span>` : '';
}
