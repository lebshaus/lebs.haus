/* ---------- garage (lebs.haus server) ---------- */
let pgFade = false;   // (true for the one drawing a dock tap makes: that page fades in)
let openVeh = dict({}), gErr = '', delMode = false;   // (delMode: a card was held, so every card of yours shows its red delete circle)
// tapping a vehicle card: it grows or shrinks smoothly and the cards below glide along (the page just follows its height).
// opening redraws first and grows into the new size; closing shrinks the card as it is, then redraws.
const VEH_MS = 250, VEH_EASE = 'cubic-bezier(.2,.7,.2,1)';
// run fn when el's own `prop` transition finishes (its real duration + delay read from the computed style, as the fallback in case it never reports back)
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
// whatever wants to know that a vehicle card was tapped open or shut: each is called with the card's key and whether it is opening
const CARD_TAPS = [];
function toggleVeh(el){
  if (el.closest('.gdemo')) {
    if (GATE_DESK() && !gateTight) return gateBmw(el);
    // a phone (and a computer's window too short for the open card and the words together): the words and buttons fade out first (.5s), then the card opens; when it has closed again they fade back in
    const g = el.closest('.gate2') || document.querySelector('main .gate2'); if (!g || gateBusy || gateMobT) return;
    g.classList.add('gmob');
    if (!g.classList.contains('gx')) { g.classList.add('gx'); gateBmw(el, GATE_MOB_MS); }   // (the card starts growing at the tap; the words and buttons are already fading)
    else gateBmw(el, GATE_MOB_MS, () => g.classList.remove('gx'));
    return;
  }   // (the logged-out garage's third card: opens in place, no redraw)
  if (el.closest('.vlist.dragmode')) return;   // no opening cards while reordering
  const k = el.dataset.k; let sec = el.closest('.veh');
  // (the press that shuts a card first closes an item open in it, which draws the page again: the card pressed is then a copy no longer on the page, and it was the
  // copy that folded, unseen, while the real card stood open and then cut shut. the card on the page is the one to fold, as the item's row folds away inside it: one motion)
  if (!el.isConnected) { const live = [...main.querySelectorAll('.vhead[data-k]')].find(h => h.dataset.k === k); if (live) sec = live.closest('.veh'); }   // (found by the top line's own key: the pressed one may have been taken out of its card, or its whole card off the page)
  if (vehBusy === k) return;
  for (const f of CARD_TAPS) f(k, !openVeh[k]);   // (told in the tap itself, before anything is drawn: sound a phone only lets start from a tap can start here)
  const done = () => { openVeh[k] = !openVeh[k]; const cur = sec && main.querySelector(`.veh[data-id="${CSS.escape(sec.dataset.id || '')}"]`); if (!cardRedraw(k, cur || sec)) render(); };   // (the one card, not the page: cardRedraw)   // (the one card, not the page: cardRedraw)
  if (!sec || SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches) return done();
  const id = sec.dataset.id, h0 = sec.getBoundingClientRect().height, find = () => main.querySelector(`.veh[data-id="${CSS.escape(id)}"]`);
  const grow = (c, from, to, after) => {
    vehBusy = k;
    c.style.height = from + 'px'; c.getBoundingClientRect();
    c.style.transition = `height ${VEH_MS}ms ${VEH_EASE}`; c.style.height = to + 'px';
    let fin = false;
    const end = () => { if (fin) return; fin = true; vehBusy = null; c.style.height = c.style.transition = ''; if (after) after(); };
    c.addEventListener('transitionend', e => { if (e.target === c && e.propertyName === 'height') end(); });
    setTimeout(end, VEH_MS + 80);   // in case the transition never reports back
  };
  if (!openVeh[k]) {   // opening
    done();
    const c = find(); if (!c) return;
    const h1 = c.getBoundingClientRect().height, body = c.querySelector('.vbody');
    if (body) body.classList.add('vin');
    grow(c, h0, h1);
  } else {             // closing
    const body = sec.querySelector('.vbody');
    if (!body) return done();
    body.classList.add('vout');
    grow(sec, h0, h0 - body.getBoundingClientRect().height, done);
  }
}
const cents = v => v == null || v === '' || isNaN(+v) ? null : Math.round(+v * 100);
const agoTxt = t => !t || t === 'not yet' ? t : t === '0d' ? 'today' : t + ' ago';   // "3y 4m" → "3y 4m ago"
function ageOf(k, end){   // end: a day to count to (a sold vehicle's sold date); today if left out
  if (!k) return {txt: '', y: 0};
  const a = fromISO(k), b = fromISO(end || todayISO());
  let y = b.getFullYear() - a.getFullYear(), m = b.getMonth() - a.getMonth(), d = b.getDate() - a.getDate();
  if (d < 0) { m--; d += new Date(b.getFullYear(), b.getMonth(), 0).getDate(); }
  if (m < 0) { y--; m += 12; }
  if (y < 0) return {txt: 'not yet', y: 0};
  const txt = y ? y + 'y' + (m ? ' ' + m + 'm' : '') : m ? m + 'm' + (d ? ' ' + d + 'd' : '') : d + 'd';
  return {txt, y: y + m / 12};
}
// how long a switch takes to slide (its css transition), so a redraw waits for it
const SW_MS = 250;
// the invite bubble's copied look, the vin's: the copy symbol shrinks away as a check draws itself in its place (the css, .ok), and "copied"
// comes in before it, where the line has room for it. the bubble keeps its width, so a right-aligned bubble never moves (on = false: back)
// (the symbol is left of the bubble now, not in it: "copied", the symbol, the bubble)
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
      const im = ix && getComputedStyle(ix), ixw = ix ? ix.getBoundingClientRect().width + gap + (parseFloat(im.marginLeft) || 0) + (parseFloat(im.marginRight) || 0) : 0;   // (the symbol and one more gap, less what its own margins take back from the gaps on its two sides)
      if (row.clientWidth - kw - el.getBoundingClientRect().width - cw - 2 * gap - ixw >= 0) row.insertBefore(cp2, ix || el);   // (the row's width less the label's own words, the bubble, the symbol, "copied" and the gaps)
    }
  }
}
// the exterior as words: its dot and name, then "with" and the accent's dot and name when there is one
// the colors by name: one with no name (just picked by hex) isn't listed, its color only shows on the card's swatch
// the interior's color for its "cxx" pill: a color by its name (the interior's names, the paint list, the basic dots; "gt silver" is the paint list's "gt silver metallic"). a two-tone interior ("black/carmine red", "cohiba brown & black") gives its
// second color, or the first when the second is black; the 911 r's cloth gives gt silver. `base`: the interior's own color, for a name that isn't known
const intHex = (t, mk) => { const f = n => (intAll(mk).find(p => p[0] === n) || ptsAll(mk).find(p => p[0] === n) || [...INT_COLORS, ...EXT_COLORS].find(p => p[0] === n) || [])[1] || ''; return f(t) || f(t + ' metallic'); };
const cxxHexOf = (name, base, mk) => {
  const a = String(name || '').split(/\s*[\/&]\s*/);
  if (a.length === 2 && a[0] && a[1]) { const blk = t => /\bblack\b/.test(t), k1 = intHex(a[0], mk), c1 = k1 || base, c2 = intHex(a[1], mk) || (k1 && hex6(base) && hex6(base) !== hex6(k1) ? base : ''); return hex6(c2 && (blk(a[0]) || !blk(a[1])) ? c2 : c1) || hex6(base); }   // (a half named in words, "gray" or "black leather": its color word's basic dot) (a second half that isn't a known name is the saved hex, as on the dot)
  return hex6(base);
};
const cxxHex = v => v.intPat ? RS40C(PTS, 'gt silver metallic') : cxxHexOf(v.interiorName, v.interior, v.mk || '');   // (v.mk: the car's make, for its make's own colors)
// a two-tone paint: two named colors written with a "/" ("obsidian black/manufaktur silver"), each found by its name (the car's make's paints, the paint list,
// then a color word's basic dot). both must be found and differ, else it is one paint as before. the first is the top half, the second the bottom (the card's bar, the dot)
const paintTwo = v => { const a = String(v && v.paintName || '').split(/\s*\/\s*/); if (a.length !== 2 || !a[0] || !a[1]) return null;
  const hx = t => hex6(((ptsAll(v.mk || '').find(p => p[0] === t) || EXT_COLORS.find(p => p[0] === t) || [])[1]) || colorWord(t, EXT_COLORS) || ''), c1 = hx(a[0]), c2 = hx(a[1]);
  return c1 && c2 && c1 !== c2 ? [c1, c2] : null; };
// (`dlr`: a dealer's listing; its pts and cxx pills are here too, in place of the dots, the same as anyone's)
// (a flagged color has its pill where the dot would be, the dot's own ring on it (css .ptsp), and no dot)
const paintLine = (v, dlr) => {
  const one = (c, inner, pill) => `<span class="ptsname">${pill || (c ? `<i style="background:${esc(c)}"></i>` : '')}${inner}</span>`;   // (a name with no color yet: its words, no dot)
  const pl = v.pts && v.paintName ? `<span class="ptsp cxxp isp${hex6(v.paint) && lumOf(hex6(v.paint)) >= .35 ? '' : ' lt'}" style="background:${esc(v.paint || 'var(--fill)')};color:${hex6(v.paint) && lumOf(hex6(v.paint)) >= .35 ? '#000' : '#fff'}"><b>${esc(v.ptsW || 'pts')}</b></span>` : '';   // (the pts pill: the paint's color, its words black or white by how light the paint is, as beside a dealer's name; the stripes' color has no part in it)
  // a wrapped car: the wrap's dot and "<name> wrap" in the paint's place (the paint itself is a row of the opened card)
  const wv = v.wrap ? {mk: v.mk, paint: v.wrap, paintName: v.wrapName} : null, p2 = paintTwo(wv || v), wn = wv ? (wv.paintName ? `<span>${esc(wv.paintName)} wrap</span>` : 'wrap') : '';
  // (a basic color is saved with no name, and a card with nothing but one says nothing of it: its bar shows it. with an accent or stripes the line would name only them,
  // as if they were the paint, so there the basic color's own name comes first: "white with brown")
  const bn = !wv && !v.paintName && v.accent && v.accentName && hex6(v.paint) ? (EXT_COLORS.find(c => hex6(c[1]) === hex6(v.paint)) || [])[0] || '' : '';
  const ext = wv ? one(p2 ? `linear-gradient(${p2[0]} 50%, ${p2[1]} 50%)` : wv.paint, wn) : v.paintName ? one(p2 ? `linear-gradient(${p2[0]} 50%, ${p2[1]} 50%)` : v.paint, esc(v.paintName), pl) : bn ? one(v.paint, esc(bn)) : '';   // (a two-tone's dot: half and half, top and bottom, as its bar)
  // stripes read "with ● lava orange stripes" (the word is the card's own: a name that already ends in it doesn't get it twice); an interior reads "over ● tan"
  const sn = v.accentName ? v.accentName.replace(/\s*stripes?\s*$/, '') : '', sw = (v.stripes || v.strWord) && !!sn;
  // (a card that stands for a list of stripe colors (the admin's home page cars): every color of the list as a dot, then "stripes", in place of the first one's name)
  // (flagged stripes or a flagged accent: "cxx" in a pill where the dot would be, in their own color, as the interior's is)
  const ah = hex6(v.accent), al = ah ? lumOf(ah) >= .35 : true, ax = v.accCxx && ah ? `<span class="ptsp cxxp${al ? '' : ' lt'}" style="background:${ah};color:${al ? '#000' : '#fff'}"><b>${esc(v.accW || 'cxx')}</b></span>` : '';
  const sd = Array.isArray(v.accentDots) && v.accentDots.length > 1 ? v.accentDots : null;
  const str = sd ? `<span class="ptsname"><span class="pdots">${sd.map(c => `<i style="background:${esc(c || '')}"></i>`).join('')}</span><span class="pstr">stripes</span></span>` : v.accent && v.accentName ? one(v.accent, sw ? `<span>${esc(sn)}<span class="pstr"> stripes</span></span>` : esc(v.accentName), ax) : '';
  // (a two-tone cloth, the 911 r's black / gt silver: a 5x5 check of two greys instead of one flat color)
  // a split interior, two colors in one name ("black/carmine red", "black & cohiba brown": both ways of writing it): its dot is half and half, left and right, like a two-tone wheel's.
  // each half is looked up by its name (the interior's names, the paint list, then the basic dots). a second color that isn't known leaves the whole dot the first color; a first that isn't known is the saved color
  const half = n => { const a = String(n || '').split(/\s*[\/&]\s*/); if (a.length !== 2 || !a[0] || !a[1]) return '';
    const hx = t => ((intAll(v.mk || '').find(p => p[0] === t) || ptsAll(v.mk || '').find(p => p[0] === t) || [...INT_COLORS, ...EXT_COLORS].find(p => p[0] === t) || [])[1]) || colorWord(t, INT_COLORS, EXT_COLORS), k1 = hx(a[0]), c1 = k1 || v.interior, c2 = hx(a[1]) || (k1 && hex6(v.interior) && hex6(v.interior) !== hex6(k1) ? v.interior : '');   // (a second half that isn't a known name, "grey/my own color", is the saved hex, the first half its name's color)
    return c2 ? `linear-gradient(to right, ${c1} 50%, ${c2} 50%)` : c1; };
  // (a flagged interior: "cxx" in a pill after its name, the interior's color with black or white words by how light it is, as the exterior's "pts" pill is drawn beside the car's name)
  const ch = cxxHex(v), cl = v.cxx && ch ? lumOf(ch) >= .35 : true, cx = v.cxx ? `<span class="ptsp cxxp${cl ? '' : ' lt'}" style="background:${esc(ch || 'var(--fill)')};color:${cl ? '#000' : '#fff'}"><b>${esc(v.cxxW || 'cxx')}</b></span>` : '';
  // a motorcycle's interior is its seat: "titan silver with ● yellow seat" ("and" after an accent: "desert blue with ● aura white and ● yellow seat"), never "over"
  const seat = !!v.name && intWord(v.name, v.state, v.plateStyle) === 'seat', sname = v.interiorName && seat && !/\bseats?$/.test(v.interiorName) ? `<span>${esc(v.interiorName)}<span class="pstr"> seat</span></span>` : esc(v.interiorName || '');
  const int = v.interiorName ? one(v.intPat ? 'repeating-conic-gradient(#595959 0 25%, #ebebeb 0 50%) 0 0/40% 40%' : half(v.interiorName) || v.interior, sname, cx) : '';
  // (an accent that shows only where it fits, v.accFit: "with" and the accent marked, fitPaint takes them off a line they would wrap)
  // (every accent after a paint is marked: a card's one line under its name gives it up before it cuts its paint, see fitPaint. .pfit is still only the ones shown only where they fit)
  const ac = !!str && !!ext, af = !!v.accFit && ac, stA = ac ? str.replace('class="ptsname', 'class="ptsname pacc') : str;
  return `<span class="pline${af ? ' pfit' : ''}">${ext}${str ? (ext ? `<span class="pwith${ac ? ' pacc' : ''}">with</span>` : '') + stA : ''}${int ? (ext || str ? `<span class="pwith pover">${seat ? (str ? 'and' : 'with') : 'over'}</span>` : '') + int : ''}</span>`;
};
// an age that can flip to its date (tap the purchase row): "owned 3y 5m" ⇄ "5/29/25", crossfading in place, right edge fixed
const mdy = iso => ISO_RE.test(iso || '') ? +iso.slice(5, 7) + '/' + +iso.slice(8, 10) + '/' + iso.slice(2, 4) : '';   // 5/29/25, 11/2/25 (no leading zeros)
const ageSw = (txt, iso) => { const d = mdy(iso); return d && txt ? `<span class="agx"><span class="a1">${txt}</span><span class="a2">${d}</span></span>` : txt; };
const cfpOn = dict({});   // dealer cards showing the phone number instead of "call for price" (by card key)
let ageDates = dict({});   // cards showing dates instead of ages (by card key)
