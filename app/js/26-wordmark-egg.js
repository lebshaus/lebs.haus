/* ---------- wordmark highlight: every letter gets its own random 3-digit color each time you select it ----------
   picked so white letters stay readable on top (contrast at least 3:1) and neighbors don't look alike */
// the egg's color rules, shared with the waitlist's color dots: a 3-character color's luminance, its hue (-1 for a grey), and whether it is one of the
// egg's colors. muted, not neon: like #54a, #278, #d76 or #a62. in hsl terms, saturation at most 55%, lightness 32-65%, enough color that it isn't grey,
// and white text reads clearly on it (contrast at least 3:1)
const eggLum = h => { const c = [1, 2, 3].map(i => parseInt(h[i] + h[i], 16) / 255).map(v => v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4)); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const eggHue = h => { const [r, g, b] = [1, 2, 3].map(i => parseInt(h[i], 16) / 15), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return -1; const x = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return (x * 60 + 360) % 360; };
const eggCalm = h => { const v = [1, 2, 3].map(i => parseInt(h[i], 16) / 15), mx = Math.max(...v), mn = Math.min(...v), c = mx - mn, l = (mx + mn) / 2;
  return c >= .27 && l >= .32 && l <= .65 && c / (1 - Math.abs(2 * l - 1)) <= .55; };
const eggHueGap = (a, b) => Math.min(Math.abs(eggHue(a) - eggHue(b)), 360 - Math.abs(eggHue(a) - eggHue(b)));
// the house goes with any name in two parts around one dot ("lebs.haus"), the egg with any name at all: the gable over the first part, the roof
// from the gable's middle to the end. a site.json "house" of false has no house at all, the egg's included (its letters still take their colors)
const HOUSE_DOT = (() => { const n = NAME_CH, d = n.indexOf('.'); return d > 0 && d < n.length - 1 && n.indexOf('.', d + 1) < 0 && !/\s/.test(SITE_ID.name) ? d : -1; })();
// the letters' colors are the house palette's (no plain random ones any more). a letter's words are white, or the site's ink
// on a light color (luminance over .45, the rule a person's own color has)
const eggInk = h => eggLum(h) > .45 ? '#1c1b19' : '#fff';
const eggHousePool = () => eggHouses || (eggHouses = Object.values(HOUSE_PAL).flat());   // (the house palette, HOUSE_PAL: the waitlist's dots)
let eggHouses = null;
// the gable's color and the roof's behind it, from the palette, for a name that becomes one color: each is clearly another color than the name's, and the roof than the
// gable. apart in hue, and at least as far apart as a street house's door is from its wall (cdist)
const eggRoofs = one => { const pool = eggHousePool(), far = (a, b, deg) => eggHueGap(a, b) >= deg && cdist(a, b) > 60, gable = gpick(pool.filter(h => far(h, one, 30)));
  return [gable, gpick(pool.filter(h => far(h, one, 25) && far(h, gable, 60)))]; };
function selColors(){
  const n = NAME_CH.length, out = [], lum = eggLum, hue = eggHue, pool = eggHousePool();
  for (let i = 0; i < n; i++) {
    for (let t = 0; t < 400; t++) {
      const h = pool[Math.floor(Math.random() * pool.length)];   // (every letter from the house palette: the muted random half is gone)
      const prev = out[i - 1]; if (prev && Math.min(Math.abs(hue(h) - hue(prev)), 360 - Math.abs(hue(h) - hue(prev))) < 45) continue;   // next to each other, clearly different
      out.push(h); break;
    }
    if (!out[i]) out.push('#357');
  }
  let st = document.getElementById('selcss'); if (!st) { st = document.createElement('style'); st.id = 'selcss'; document.head.appendChild(st); }
  selOut = out;
  st.textContent = out.map((c, i) => `.bmark .c${i}::selection{background:${c};color:${eggInk(c)}}`).join('\n');
  const [roof, wall] = eggRoofs(out[Math.max(0, HOUSE_DOT)]);   // (against the dot's color: the one the whole name becomes, see eggWipe)
  document.documentElement.style.setProperty('--roof', roof);
  document.documentElement.style.setProperty('--wallc', wall);
}
/* easter egg: highlight the whole wordmark (on a touch screen, hold a finger on it) and a house appears on top of it. a roof (a triangle as wide as the
   'lebs' blocks) and, behind it, a navy wall running from the roof's middle to the end of the last s */
/* the full order, counted from the moment the whole wordmark is highlighted (and the mouse or finger has let go):
     0       one letter's color spreads to both ends (1s), as the gable and roof take their colors (1s)
     0.5s   the roof and wall fade in (1s), and each letter's color settles in under the highlight
     0.7s   the search box fades to dark grey with white @ and text (1s)
     2.5s   the highlight lets go and the cursor lands in the search box (not when a finger started it: a phone's keyboard would come up over what's under the box)
   it all lets go when you leave the box (or press anywhere else while the cursor isn't in it) */
let selOut = [], houseLock = false, houseT = 0, ptrDown = false, houseSeq = [], houseKeep = null, houseGen = 0;
// while it is held (eggHeld, a site's own extra) the colorful house stays, even after clicking away or switching tabs
const eggKept = () => typeof eggHeld === 'function' && eggHeld();   // (a site's own extra can hold the egg where it is: none here, so it never is)
// the 5c strength for a house's rectangle, from its color (the color dots' own rule); the logo's own #123 when the color can't be read
const houseEm = c => { try { const v = csEm(String(c).trim()); return isFinite(v) ? v : .3; } catch (e) { return .3; } };
function placeHouse(br, k){
  if (HOUSE_DOT < 0) return;   // (a name without its two parts has nothing to place the house on)
  const ch = [...br.querySelectorAll('.bmark > span')], h = br.querySelector('.bhouse'), mk = br.querySelector('.bmark');
  // measured to the fraction of a pixel (offsetLeft/offsetWidth round to whole pixels, which left slivers at high zoom),
  // relative to the house's own positioned parent so the roof and wall land exactly on the letters' edges
  // then snapped to the screen's real pixel grid (windows scaling like 125% or 150% puts edges between pixels, which the
  // browser blurs into a faint lighter line; the letter blocks themselves are drawn snapped, so the house has to match them)
  // everything is measured from the block and the letters themselves (not from the box around them, which browsers lay out
  // a pixel or two differently: safari put the block lower in it than chrome does, so the roof sat low and too wide)
  const dpr = window.devicePixelRatio || 1, snap = v => Math.round(v * dpr) / dpr;
  const wr = h.parentElement.getBoundingClientRect(), r = i => ch[i].getBoundingClientRect(), mr = mk.getBoundingClientRect();
  const x0 = snap(r(0).left) - wr.left, x3 = snap(r(HOUSE_DOT - 1).right) - wr.left, x8 = snap(r(ch.length - 1).right) - wr.left;   // (x3: the end of the first part, x8: of the name)
  // the roof and wall stand on the top of the wordmark's box (as an earlier version did, which lined up in safari on a mac), nudged onto a
  // whole screen pixel so windows scaling can't leave a faint seam
  const top = snap(wr.top) - wr.top;
  const H = mr.height;   // the roof is as tall as the block (the wall is shorter, see css)
  // --rd: how far the roof's slope travels sideways in 1px of height (the roof reaches 1px down behind the block, see css)
  h.style.cssText = `--w:${x3 - x0}px;--wall:${x8 - (x0 + x3) / 2}px;--h:${H}px;--rd:${(x3 - x0) / 2 / H}px;left:${x0}px;top:${top - H}px;bottom:auto;--roof:${k.roof};--wallc:${k.wall};--bem:${houseEm(k.wall)};--bes:${Math.min(1, H * 140 / 167 / 60).toFixed(3)}`;   // (--bem, --bes: the roof's emboss on the rectangle, by the rectangle's color and its height against the 60px the emboss was measured at)
}
// the house is always on the wordmark in lebs.haus's own colors: (dark mode) #abc triangle, #123 rectangle, on the #025 block. the easter egg
// recolors all three, and when it lets go they ease back to these
const HOUSE_BASE0 = {roof: '#abc', wall: '#123'};   // (dark mode: #abc triangle, #123 rectangle, #025 block)
// light mode: #123 letters on a white block, the same #abc roof, the wall #123. dark mode keeps the original (#123 block,
// #025 wall): the white block was too bright there
const altOn = () => !darkTheme();
const baseKit = () => altOn() ? {roof: '#abc', wall: '#123'} : HOUSE_BASE0;
function baseHouse(){
  const br = document.querySelector('.srch .brand'); if (!br || houseKeep) return;
  br.classList.toggle('alt', altOn());
  placeHouse(br, baseKit()); br.classList.add('hbase');
}
function houseColors(br, k){ br.querySelectorAll('.bmark > span').forEach((s, i) => { if (k.c[i]) { s.style.setProperty('--bgt', k.c[i]); s.style.setProperty('--fgt', eggInk(k.c[i])); } else { s.style.removeProperty('--bgt'); s.style.removeProperty('--fgt'); } }); }
// very narrow phones: if the beta label and version would hang past the edge, nudge the wordmark left by exactly the overhang
function fitBrand(){
  const br = main.querySelector('.srch .brand'), bw = br && br.querySelector('.bwrap'), v = br && br.querySelector('.bver');
  if (!bw || !v) return;
  bw.style.left = '';
  const over = v.getBoundingClientRect().right - br.getBoundingClientRect().right;
  if (over > 0) bw.style.left = -Math.ceil(over) + 'px';
}
addEventListener('resize', () => { if (view === 'search') { fitBrand(); if (!houseKeep) baseHouse(); else { const br = document.querySelector('.srch .brand'); if (br) placeHouse(br, houseKeep); } } if (garden) { gardenPlant(); gardenLayout(); } });   // (the street last: its houses take the logo's own roof, as it is by then)
try { document.fonts.ready.then(() => { if (view === 'search') baseHouse(); }); } catch (e) {}
try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (view === 'search') baseHouse(); }); } catch (e) {}   // (light ↔ dark: the logo switches with the theme)
// after a redraw of the search page: put the kept house straight back (no fade)
function keepHouse(){
  const br = document.querySelector('.srch .brand');
  if (!br || !houseKeep || !eggKept() || br.classList.contains('lock')) return;
  br.classList.remove('settle'); br.classList.add('nofade', 'lock', 'house'); placeHouse(br, houseKeep); houseColors(br, houseKeep); houseLock = true; gardenKeep();
  requestAnimationFrame(() => requestAnimationFrame(() => br.classList.remove('nofade')));
}
// no longer held: the house goes and the wordmark is navy again
function dropHouse(){
  eggWipeOff();
  houseKeep = null; houseSeq.forEach(clearTimeout); houseSeq = []; houseLock = false; gardenOut();
  const br = document.querySelector('.srch .brand');
  if (br) {
    // fade the house out whole (it stays unclipped until the fade is done), then let go of the locked state
    br.classList.add('unwind', 'settle'); br.classList.remove('house'); br.querySelectorAll('.bmark > span').forEach(s => { s.style.removeProperty('--bgt'); s.style.removeProperty('--fgt'); });   // (alt logo: the letters fade to #123 as their colors go)
    placeHouse(br, baseKit());   // the roof and wall ease back to #abc and #123 (the house itself stays)
    const gen = ++houseGen; setTimeout(() => { if (gen === houseGen) br.classList.remove('lock', 'unwind', 'settle'); }, 1100);
  }
}
function fullySelected(br){
  const sl = getSelection(), ch = [...br.querySelectorAll('.bmark > span')];
  if (!sl || sl.isCollapsed || !sl.rangeCount) return false;   // every name has the egg; the house comes with it only for a two-part name with "house" on
  // checked with the range's own start and end points: safari's containsNode is stricter than chrome's
  const r = sl.getRangeAt(0), a = ch[0].firstChild, z = ch[ch.length - 1].firstChild;
  try { return r.comparePoint(a, 0) === 0 && r.comparePoint(z, z.length) === 0 && !r.collapsed; } catch (e) { return false; }
}
function brandHouse(){
  const br = document.querySelector('.srch .brand');
  if (houseLock && !document.querySelector('.brand.lock')) { houseSeq.forEach(clearTimeout); houseSeq = []; houseLock = false; }   // page redrawn underneath it
  if (!br || houseLock) return;
  clearTimeout(houseT);
  if (fullySelected(br) && !ptrDown) houseT = setTimeout(startHouse, 120);   // a beat for the highlight to settle
}
/* the easter egg's garden (after the roof takes its random colors): a light blue sky slides down from the top of the page to
   the exact bottom of the wordmark, and a medium green ground slides up from the bottom to meet it (1s, both at once). then
   dark green stems rise from behind the ground, as tall as "beta" (3 to 25 of them, spaced at random, never touching, on
   either side of the wordmark), and a flower opens on each: a half circle, flat across the top, its round bottom on the stem,
   any color at all. letting go of the egg fades the whole garden out at once. it's one layer behind the search page, placed
   from the wordmark's own position every frame it's up (so it follows the wordmark wherever it goes) */
let garden = null, gardenT = [], gardenRaf = 0;
const gardenRand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
// the flowers: [name, color, tall]. each one is as likely as any other, so tall ones (5 of 21) come up less often
function gardenEl(){
  let g = document.getElementById('garden');
  if (!g) { g = document.createElement('div'); g.id = 'garden'; g.setAttribute('aria-hidden', 'true'); g.innerHTML = '<div class="gstems"></div>'; document.body.appendChild(g); }
  return g;
}
// the street: little houses drawn like the logo, standing on the wordmark's line. each is a wall as tall as the wordmark's
// block, with a roof above it as tall again: a plain gable, or the logo's own (a gable at one end, the roof running flat to
// the other). no chimneys and no windows: a door half as tall as the wall, and one digit, 1 to 9 (never 0), in the
// wordmark's own font, weight and size. the colors: bright and earthy, with some soft pale warm yellows
// the street's own colors again (bright and earthy, with the soft pale warm yellows a third of the walls): the whole house palette made the yellows rare
const H_WALLS = ['#3f86c8', '#c7232e', '#c98a4b', '#2f9a48', '#e9a3b6', '#9c7550', '#8db53b', '#8ea4d8', '#e6c22e', '#6ba5bd', '#e9525c', '#4b2124', '#f3dd8e', '#f6e6ac', '#edd27b', '#f1d9a0', '#112233'];
const H_ROOFS = ['#4e2f22', '#c43a2c', '#9b8674', '#23913f', '#6b4a35', '#4178ae', '#6a8a33'];
const pick = a => a[Math.floor(Math.random() * a.length)];
const cdist = (a, b) => { const p = x => [1, 3, 5].map(i => parseInt(hex6(x).slice(i, i + 2), 16)); const [x, y] = [p(a), p(b)]; return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
const pale = c => lumOf(hex6(c)) > .55;
let houseN = 0;
function houseSVG(w, h, m, n, wall, one){   // (one: every house the same but for its colors, see gardenPlant: the gable on the left, as the logo's, the door under it)
  const roofs = H_ROOFS.filter(c => cdist(c, wall) > 60), roof = pick(roofs), R = m.roofH, L = one || Math.random() < .5;   // (the roof exactly as tall as the logo's, measured from it, and never a color like its wall's)
  // the roof: a gable across the whole house, or the logo's (a gable at one end, flat to the other)
  const gw = Math.min(w, m.gableW), rt = R - m.flatH;   // (the logo's own peak width and flat roof's height, measured)
  // (every roof piece runs on below the eaves, under the wall, by as much as the logo's roof runs under its block: where two
  // shapes only meet, the screen blends both edges with the page behind and a faint line shows between them)
  const B2 = R + m.lap;
  const roofS = (one ? w <= gw : w < gw + h * .5)   // (too short for a flat part that reads as one)
    ? `<polygon points="0,${R} ${w / 2},0 ${w},${R} ${w},${B2} 0,${B2}" fill="${roof}"/>`
    : (() => {   // (the logo's roof: the flat part, the gable's emboss on it (sideways, away from the gable: see .bsh), then the gable in front)
        const rx = L ? gw / 2 : 0, rw = w - gw / 2, pts = L ? `0,${R} ${gw / 2},0 ${gw},${R} ${gw},${B2} 0,${B2}` : `${w - gw},${R} ${w - gw / 2},0 ${w},${R} ${w},${B2} ${w - gw},${B2}`;
        const id = 'he' + (++houseN), es = Math.min(1, m.flatH / 60);
        return `<rect x="${rx}" y="${rt}" width="${rw}" height="${B2 - rt}" fill="${roof}"/>` +
          `<clipPath id="${id}c"><rect x="${rx}" y="${rt}" width="${rw}" height="${B2 - rt}"/></clipPath><filter id="${id}f" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${(4 * es).toFixed(3)}"/></filter>` +
          `<g class="hemb" clip-path="url(#${id}c)"><polygon points="${pts}" fill="#000" opacity="${houseEm(roof)}" filter="url(#${id}f)" transform="translate(${((L ? 3 : -3) * es).toFixed(3)},0)"/></g>` +
          `<polygon points="${pts}" fill="${pick(roofs.filter(c => c !== roof))}"/>`; })();
  const dLeft = one || Math.random() < .5, pad = Math.round(h * .22);
  // the door: a plain one, exactly half as tall as the wall, in one of the roof colors
  const dh = h / 2, dw = Math.round(dh * .62), door = pick(roofs);
  const dx = dLeft ? pad : w - pad - dw, nx = dLeft ? (dx + dw + w) / 2 : dx / 2;   // (the digit centered in the wall beside the door)
  const ink = pale(wall) ? '#33302e' : '#fff';
  return `<svg viewBox="0 0 ${w} ${R + h}" width="${w}" height="${R + h}">${roofS}<rect x="0" y="${R}" width="${w}" height="${h}" fill="${wall}"/>` +
    `<rect x="${dx}" y="${R + h - dh}" width="${dw}" height="${dh}" fill="${door}"/>` +
    `<text class="hnum" fill="${ink}" x="${nx}" y="${R + m.base}" text-anchor="middle" font-family="${esc(m.family)}" font-weight="${m.weight}" font-size="${m.size}">${n}</text></svg>`;
}
// the wordmark's type: its font, where its baseline sits in the block, and how tall its small letters are
function brandType(mk){
  const cs = getComputedStyle(mk), c = document.createElement('canvas').getContext('2d');
  c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const mark = Object.assign(document.createElement('span'), {className: 'bp'}); mark.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
  mk.appendChild(mark); const base = mark.getBoundingClientRect().bottom - mk.getBoundingClientRect().top; mark.remove();
  // the logo's own roof, measured: the peak's height above the block, the flat part's, and the peak's width
  const hr = mk.getBoundingClientRect(), rf = document.querySelector('.srch .bhouse .broof'), wl = document.querySelector('.srch .bhouse .bwall');
  const f = rf && rf.getBoundingClientRect(), g = wl && wl.getBoundingClientRect(), hh = hr.height;
  const lap = f && f.height ? Math.max(1, f.bottom - hr.top) : 1.5;   // (how far the logo's roof runs on under its block)
  // a logo with no house (none to measure): lebs.haus's own, measured against its block's height (1280 wide, inter): the peak 1, the flat part .8386, the gable 1.653
  const roofH = f && f.height ? hr.top - f.top : hh, flatH = g && g.height ? hr.top - g.top : hh * .8386, gableW = f && f.width ? f.width : hh * 1.653;
  return {roofH, flatH, gableW, lap, ctx: c, family: cs.fontFamily, weight: cs.fontWeight, size: parseFloat(cs.fontSize), base, xh: c.measureText('x').actualBoundingBoxAscent || parseFloat(cs.fontSize) * .5};
}
// a site's own extras can have a part in the street: numbers that always have a house (streetMust), where those stand when they don't all fit beside the wordmark
// (streetRow: a phone has no street otherwise), and what to do once it's drawn (streetExtra)
const streetNeeds = () => typeof streetMust === 'function' ? streetMust() : [];
function gardenPlant(){
  const g = document.getElementById('garden'), mk = document.querySelector('.srch .bmark'), v = document.querySelector('.srch .bver');
  if (!g || !garden || !mk) return;
  const must = streetNeeds();
  const W = document.documentElement.clientWidth, r = mk.getBoundingClientRect(), vr = v ? v.getBoundingClientRect() : r;
  const one = () => garden.low || !DESK();   // (on a touch screen, and in a row anywhere, the houses are one size and one drawing, in clearly different colors, and their numbers go up from left to right: none is more than another)
  const h = r.height, gap = Math.max(6, Math.round(h * .25));   // (the wall: exactly the logo block's height, not rounded)
  const ex0 = r.left - gap, ex1 = Math.max(r.right, vr.right) + gap, spans = [[10, ex0], [ex1, W - 10]].filter(([a, b]) => b > a);
  // how many fit at most, then any number from one up to that; placed at random, never overlapping
  const fit = Math.max(1, spans.reduce((t, [a, b]) => t + Math.floor((b - a + gap) / (h * 1.35 + gap)), 0));
  // at least three, and at least one for every number that must be there (fewer only on a screen with no room for them), up to as many as fit. picked again once a window
  // that was too narrow for those is wide enough
  const least = Math.max(1, must.length); if (!(garden.n >= least)) garden.n = gardenRand(Math.min(Math.max(3, least), fit), fit);
  // the street's houses (kept): a third of them a plain gable and two thirds the logo's roof, counted out exactly (a third of the street, rounded) and
  // shuffled, so the share is the same on every street. picking each at random gave fewer logo houses than that: a long house was the one left out when the
  // room ran out (12 streets measured: 56% logo). a plain gable is exactly the logo's own: as wide as the logo's gable, measured, so the triangle is
  // the same one. a logo house's width is at random, but always with room for its door and its digit side by side
  const kinds = n => { const m = brandType(mk), min = Math.ceil(h * .22 + m.size * .7 + m.size * .62 * 1.8), ks = Array.from({length: n}, (_, i) => i < Math.round(n / 3) ? 'gable' : 'logo');
    for (let i = ks.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ks[i], ks[j]] = [ks[j], ks[i]]; }
    garden.ws = ks.map(k => !DESK() ? Math.max(min, Math.round(h * 2.7)) : k === 'gable' ? m.gableW : Math.max(min, Math.round(h * (2.3 + Math.random() * .8)))); garden.svgs = null; };   // (2.7: the middle of a logo house's widths)
  // every house of the street placed, or none: a street that doesn't fit (a narrower window) is counted out again one house shorter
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
    for (let t = 0; t < 9 && !placed && must.length; t++) { kinds(least); placed = place(); }   // (as few as there may be: a few more tries, their widths being at random)
  }
  if (!placed && row) [garden.ws, garden.svgs, garden.nums] = row;   // (still no room beside the wordmark: the row is kept as it was drawn, so its colors don't change with every step of a window's edge)
  garden.low = 0; if (!placed && must.length) placed = streetRow(must.length, h);   // (low: how far under the search bar the row's foot is)
  placed = (placed || []).sort((a, b) => a.x - b.x);
  if (!garden.svgs || garden.h !== h) { const m = brandType(mk); // their digits: the ones that must be there, then the rest of 1 to 9 (none twice until all of them are up), shuffled along the street
    const rest = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(x => !must.includes(x)).sort(() => Math.random() - .5), d = garden.ws.map((_, i) => i < must.length ? must[i] : rest[(i - must.length) % rest.length]);
    for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
    let walls = [...H_WALLS].sort(() => Math.random() - .5);   // (no two houses of a street the same color)
    if (one()) walls = [...new Set([...walls.reduce((o, c) => o.every(x => cdist(x, c) > 110) ? [...o, c] : o, []), ...walls])];   // (first the ones clearly unlike each other: two reds, two blues, two greens are closer than 110)
    garden.svgs = garden.ws.map((w, j) => houseSVG(w, h, m, '{n}', walls[j % walls.length], one())); garden.nums = d; garden.h = h; }   // (each house's drawing kept with its own width, j, wherever it's placed)
  const nums = placed.map(o => garden.nums[o.j]); if (one()) nums.sort((a, b) => a - b);   // (each house has its own number)
  g.style.setProperty('--hh', Math.ceil(h * 2) + 'px');
  g.querySelector('.gstems').innerHTML = placed.map((o, i) => `<i class="ghouse" data-n="${nums[i]}" style="left:${o.x}px;--gd:${(Math.random() * .4).toFixed(2)}s">${garden.svgs[o.j].replace('{n}', nums[i])}</i>`).join('');
  if (typeof streetExtra === 'function') streetExtra(g);
}
// the horizon, and how much of the street shows, from where the wordmark and the search bar are right now. on another page it's gone with the search page, and there again
// with it, at once. a search: the bar sweeps the street away with the wordmark as it rises, and uncovers both as it comes back down (.away: the street ends at the bar's top edge, and
// the bar's curtain is over it. a row under the bar has nothing sweeping it: it rides along with the bar and fades)
function gardenLayout(){
  const g = document.getElementById('garden'), s = document.querySelector('.srch'), on = !!s; if (!g) return;
  if (g.hidden === on) { g.hidden = !on; ['in', 'fadein'].forEach(c => g.classList.toggle(c, on && s.classList.contains(c))); }   // (a start screen that builds its logo again, for someone signed out, or fades in after someone's garage: the street comes in with it)
  document.body.classList.toggle('gardening', on && !!garden); if (!on || !garden) return;
  const b = document.getElementById('sf').getBoundingClientRect(), up = s.matches(garden.low ? '.has' : '.has,.rise');
  g.classList.toggle('away', up); g.style.height = (up && !garden.low ? b.top + scrollY : document.body.getBoundingClientRect().height) + 'px';   // (otherwise as tall as the page is without it: measured with it in, it held the page as long as a search had made it, and a computer's scroll bar stayed)
  g.style.setProperty('--hz', (garden.low ? b.bottom + garden.low : s.querySelector('.bmark').getBoundingClientRect().bottom) + scrollY + 'px');
}
function gardenLoop(){ cancelAnimationFrame(gardenRaf); const tick = now => { if (!garden) return; gardenLayout(); gardenRaf = requestAnimationFrame(tick); }; gardenRaf = requestAnimationFrame(tick); }
// in: the sky and ground now, the stems a second later, the flowers once the stems are up
function gardenStart(){
  gardenT.forEach(clearTimeout); gardenT = [];
  const g = gardenEl(); g.className = ''; void g.offsetWidth;
  garden = {n: 0, stage: 1};   // (how many houses: worked out from the room there is, see gardenPlant)
  gardenPlant(); gardenLayout(); gardenLoop();
  requestAnimationFrame(() => requestAnimationFrame(() => g.classList.add('gin')));
  gardenT.push(setTimeout(() => { if (garden) { garden.stage = 2; g.classList.add('grow'); } }, 300));
}
// back on the search page while the egg is still on (the page was redrawn): the garden as it was, no animation
function gardenKeep(){
  if (!garden) return;
  const g = gardenEl(); if (g.classList.contains('gin')) { gardenLayout(); return; }
  g.className = 'still'; gardenPlant(); gardenLayout();
  g.classList.add('gin'); if (garden.stage > 1) g.classList.add('grow'); if (garden.stage > 2) g.classList.add('bloom');
  requestAnimationFrame(() => requestAnimationFrame(() => g.classList.remove('still'))); gardenLoop();
}
// letting go: everything fades out together
function gardenOut(){
  gardenT.forEach(clearTimeout); gardenT = []; garden = null; cancelAnimationFrame(gardenRaf);
  document.body.classList.remove('gardening');
  const g = document.getElementById('garden'); if (!g) return;
  g.classList.add('gout'); const me = g;
  setTimeout(() => { if (!garden && me.isConnected) me.remove(); }, 1050);
}
function startHouse(held){   // (held: a finger on the wordmark started it, nothing is highlighted)
  const br = document.querySelector('.srch .brand'), sq = document.getElementById('sq');
  if (!br || !sq || houseLock || !held && (ptrDown || !fullySelected(br))) return;
  if (held) sq.blur();   // (a phone's keyboard, up since the search tab was pressed, goes down)
  houseGen++; houseLock = true; br.classList.remove('unwind', 'settle'); br.classList.add('lock');
  { const s = br.closest('.srch'); if (s) s.classList.remove('unwind'); }
  const rs = document.documentElement.style;
  houseKeep = {c: selOut.slice(), roof: rs.getPropertyValue('--roof') || '#a64', wall: rs.getPropertyValue('--wallc') || '#476'};
  placeHouse(br, houseKeep);
  eggWipe(br);   // (with the gable and roof taking their colors: the same 1s, the same ease)
  const at = (ms, f) => houseSeq.push(setTimeout(f, ms));
  at(500, () => { br.classList.add('house'); houseColors(br, houseKeep); });
  at(700, () => { const s = br.closest('.srch'); eggDark = true; if (s) s.classList.add('dark'); sboxMode(true); if (DESK() || streetNeeds().length) gardenStart(); });   // (a computer: the street of houses comes up beside the wordmark)   // (right after the roof takes its colors: the garden starts with the box going dark)
  // one letter's color spreads to both ends (eggWipe, from the start), so the whole wordmark is that one color, as each house of the street is
  at(2500, () => {
    houseSeq = [];
    const sl = getSelection(); if (sl) sl.removeAllRanges();
    if (!held) sq.focus({preventScroll: true});
  });
}
// the spread: a block of one letter's color grows out of that letter's middle across each letter in turn, both ways, and reaches the two ends together: from
// the egg's first moment, over the 1s on the plain ease the house's gable and roof take their colors on, so the three move as one. the letter is the dot of a
// two-part name ("lebs.haus"), otherwise the one at the wordmark's middle ("untitled": the one its middle falls in). then the letters are that color for good (the
// house kept says so, for a redrawn page)
// each letter's new color is a copy of the letter over it (::after, its words plain text as the letter's own are, so nothing is drawn differently when it
// starts or ends), cut to the part the spread has reached frame by frame. a letter's words drawn through its background (background-clip: text, before) were drawn
// thinner on windows from the first frame to the last
const cssEase = (() => { const B = (a, b, t) => 3 * a * t * (1 - t) * (1 - t) + 3 * b * t * t * (1 - t) + t * t * t;   // (the browser's own "ease", cubic-bezier(.25, .1, .25, 1))
  return x => { let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (B(.25, .25, m) < x) lo = m; else hi = m; } return B(.1, 1, (lo + hi) / 2); }; })();
let eggWipeRaf = 0;
function eggWipeOff(br){ cancelAnimationFrame(eggWipeRaf); eggWipeRaf = 0; (br || document).querySelectorAll('.bmark > span.ew').forEach(s => { s.classList.remove('ew'); ['--ewc', '--ewi', '--ewl', '--ewr'].forEach(v => s.style.removeProperty(v)); }); }
function eggWipe(br){
  const ch = [...br.querySelectorAll('.bmark > span')]; if (!ch.length || !houseKeep) return;
  const R = ch.map(s => s.getBoundingClientRect()), mid = (R[0].left + R[R.length - 1].right) / 2;
  const k = HOUSE_DOT >= 0 ? HOUSE_DOT : Math.max(0, R.findIndex(r => r.right >= mid)), c = houseKeep.c[k] || selOut[k]; if (!c) return;
  const ink = eggInk(c), gen = houseGen;
  const done = () => { eggWipeOff(br); const sl = getSelection(); if (sl) sl.removeAllRanges();   // (the highlight under the copies goes in the same frame as them)
    ch.forEach(s => { s.style.transition = 'none'; s.style.setProperty('--bgt', c); s.style.setProperty('--fgt', ink); });
    void br.offsetWidth; ch.forEach(s => { s.style.transition = ''; }); houseKeep.c = ch.map(() => c); };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return done();
  const o = (R[k].left + R[k].right) / 2, dl = o - R[0].left, dr = R[R.length - 1].right - o, T = 1000;
  // (each copy reaches 1px past its letter on both sides, so two covered letters side by side show no hairline of the old colors where they meet at a part of a pixel;
  // it is cut at the spread's edge all the same, so it never runs ahead of it)
  const step = t => { const e = cssEase(Math.min(1, t)), L = o - dl * e, Rr = o + dr * e;
    ch.forEach((s, i) => { const a = R[i].left, b = R[i].right, w = b - a;   // (a cut's inset runs to -1px: the shadow's pixel past each side)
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
  // the dark box always eases back to white over a second
  const s = document.querySelector('.srch');
  eggDark = false;
  if (s && s.classList.contains('dark')) { s.classList.add('unwind'); s.classList.remove('dark'); sboxMode(false); setTimeout(() => { if (!houseKeep || !s.isConnected) s.classList.remove('unwind'); }, 1100); }
  const br = document.querySelector('.srch .brand');
  if (houseKeep && eggKept()) {   // held: the colorful house stays put
    if (br) { br.classList.remove('settle'); br.classList.add('lock', 'house'); houseColors(br, houseKeep); }
    return;
  }
  dropHouse();
}
// a press while the egg is starting lets it go, except a press on the wordmark itself: that's the same selection's next click (a triple-click, or a
// double-click that already selected the whole wordmark, as safari's does), and letting go there turned the box back toward white and the roof back to its colors
// for a moment, then started the egg over with new ones
// nor a press on one of a site's own extras that come up with the egg (eggPress), before the egg has settled at 2.5s: that press let the egg go, and as the
// wordmark was still selected the egg started over when the press ended, the extras redrawn under the click
// once it has settled, the box losing the cursor lets it go; and while the cursor isn't in it (a finger started the egg), a press anywhere but the box does
// a touch screen's way in: a finger held on the wordmark or its house, as long as a card is held (HOLD_MS, HOLD_SLOP). its letters take their colors one after another
// meanwhile, as a highlight drawn over them gives them theirs, and then the egg starts. let go or moved before that: they go back. (highlighting them there took a
// long press, two handles and the phone's own menu over the house, so on a touch screen the wordmark can't be highlighted any more)
let lit = null;
const unlight = () => { if (!lit) return; clearInterval(lit.t); if (!houseLock) houseColors(lit.br, {c: []}); lit = null; };
document.addEventListener('pointerdown', e => { ptrDown = true; clearTimeout(houseT); unlight();
  const on = s => e.target && e.target.closest && e.target.closest(s);
  if ((houseSeq.length ? !on('.srch .brand') : eggDark && document.activeElement !== document.getElementById('sq') && !on('#sf')) && !(typeof eggPress === 'function' && eggPress(e.target))) return unlockHouse();
  const s = !houseLock && (e.pointerType === 'touch' || matchMedia('(pointer:coarse)').matches) && on('.srch:not(.has) .bmark, .srch:not(.has) .bhouse'); if (!s) return;
  // from the letter under the finger outward, both ways, reaching the two ends together as the egg's own color does from the dot (eggWipe); a letter takes its color as the spread passes its middle
  const br = s.closest('.brand'), R = [...br.querySelectorAll('.bmark > span')].map(c => c.getBoundingClientRect()), n = R.length, t0 = performance.now(); selColors();
  let k = R.findIndex(r => r.right > e.clientX); if (k < 0) k = n - 1;
  const at = R.map((r, i) => { if (i === k) return 0; const a = i < k ? R[k].left : R[k].right, z = i < k ? R[0].left : R[n - 1].right; return ((r.left + r.right) / 2 - a) / (z - a); });   // (when: 0 to 1 of the hold)
  const step = () => { const t = (performance.now() - t0) / HOLD_MS; houseColors(br, {c: selOut.map((c, i) => at[i] <= t ? c : '')}); if (t >= 1) { startHouse(true); unlight(); } };
  lit = {br, x: e.clientX, y: e.clientY, t: setInterval(step, 16)}; step(); }, true);
document.addEventListener('pointermove', e => { if (lit && Math.hypot(e.clientX - lit.x, e.clientY - lit.y) > HOLD_SLOP) unlight(); });
['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, () => { ptrDown = false; unlight(); brandHouse(); }, true));
document.addEventListener('focusout', e => { if (e.target.id === 'sq' && eggDark && !houseSeq.length) unlockHouse(); });
// new colors at the start of each new selection (when it goes from nothing selected to something)
let selWasEmpty = true;
document.addEventListener('selectionchange', () => {
  const sl = getSelection(), empty = !sl || sl.isCollapsed;
  if (empty) { selWasEmpty = true; brandHouse(); return; }
  if (selWasEmpty) { selWasEmpty = false; selColors(); }
  brandHouse();
});
selColors();

// once inter has loaded, re-measure the things sized from the font (plate numbers)
try { document.fonts.ready.then(() => fitPlates()); } catch (e) {}

// admin: an unused invite's color (what the person gets when they sign up); saves on enter or leaving the box
document.addEventListener('change', e => {
  const t = e.target; if (!t.classList || !t.classList.contains('icolx') || !t.dataset.c) return;   // (an invite's color box only: it carries its invite's code. the home page page's pills share the pill's look, not this)
  adminDo('admin/invite/color', {code: t.dataset.c, color: t.value.trim()}).then(j => { if (j) render(); });
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('icolx') && e.target.dataset.c) e.target.blur(); });
// return saves: in any sheet it presses the sheet's main button (save, add, send...), and in the profile's new color box its save. a box with its own return (the paint search, the plate number...) keeps it
document.addEventListener('keydown', e => {
  const t = e.target; if (e.key !== 'Enter' || e.defaultPrevented || e.isComposing || !t || t.tagName !== 'INPUT' || /^(button|checkbox|radio|submit|range|file)$/.test(t.type)) return;
  const b = t.id === 'pcx' ? document.querySelector('[data-act="pcsave"]') : sheet.contains(t) ? sheetBody.querySelector('#ok') : null;
  if (b && !b.disabled && b.offsetParent) { e.preventDefault(); b.click(); }
});
// at most # + 3 characters; a pasted 6-character hex (#009b01) is rounded to its 3-character color (#090) first
document.addEventListener('paste', e => {
  const t = e.target; if (!t.classList || !t.classList.contains('icolx') || !t.dataset.c) return;
  const v = ((e.clipboardData && e.clipboardData.getData('text')) || '').trim().replace(/^#/, '').toLowerCase();
  if (/^[0-9a-f]{6}$/.test(v)) { e.preventDefault(); t.value = '#' + hexTo3(v); t.dispatchEvent(new Event('change', {bubbles: true})); }   // (setting the value from code fires no change, so without this a pasted color never saved)
});
document.addEventListener('input', e => {
  const t = e.target; if (!t.classList || !t.classList.contains('icolx') || !t.dataset.c) return;
  const m = t.value.toLowerCase().match(/^(#?)([0-9a-f]*)/), v = m[1] + m[2].slice(0, 3); if (v !== t.value) t.value = v;
});

// pressing clear doesn't take the cursor out of the box (if you were typing, the keyboard stays up)
['pointerdown', 'mousedown'].forEach(t => document.addEventListener(t, e => { if (e.target.closest && e.target.closest('.sclr')) e.preventDefault(); }));
// backspace in the search box when it's already empty up top (the screen stayed after its last letter was deleted): back to the centered logo screen
// (a held key doesn't count: deleting the last letter by holding it stops there)
document.addEventListener('keydown', e => {
  if (e.key !== 'Backspace' || e.repeat || !e.target || e.target.id !== 'sq' || e.target.value || !sTop) return;
  const f = document.getElementById('sf'); sq = ''; clearSearch(true); if (f) f.classList.toggle('filled', sTop);
});

