// the engine and transmission boxes' examples follow the car's name. a name with a year and "porsche" in it ("2011 porsche 911
// turbo", "2011 porsche 997.2 turbo") loads /specs/porsche.json once (only then: any other make never fetches it) and the boxes show that
// car's own engine and gearbox in grey, which tab fills in as before. the trim typed after the model picks its row (the longest trim that
// fits: "turbo s" over "turbo"); no trim is the year's top trim (rank), its manual where one was offered; a trim that wasn't built that year ("2019 911 r") guesses nothing. a
// generation code ("997.2", "981 cayman", "930") stands for the model in the years it was built. no match: the boxes keep their examples
const SPEC_DEF = {eng: '4.0-liter flat six', trn: '6-speed manual'};
// more makes, each its own file, fetched only when a name has that make and a year: mercedes-benz and bmw (cars and motorcycles) beside porsche.
// SPEC_MAKES: the file's name, and the make as people write it
const SPEC_MAKES = [['porsche', /\bporsche\b/], ['mercedes-benz', /\bmercedes(?:[- ](?:benz|amg|maybach))?\b|\bmaybach\b/], ['bmw', /\bbmw\b/]];
const SPEC_YEAR = /\b(19[5-9]\d|20[0-4]\d)\b/;
// a name's words, for the makes whose badges run letters and numbers together ("g500" is "g 500", "560sl" is "560 sl", "r1200gs" is "r 1200 gs"): letters and
// numbers apart, "amg" left out (it's part of the make as often as of the badge)
const specTok = t => (String(t || '').toLowerCase().replace(/4matic\+?/g, ' fourmatic ').match(/[a-z]+|\d+(?:\.\d+)?|\+/g) || []).filter(w => w !== 'amg');
const SPEC_DRIVE = ['xdrive', 'sdrive', 'fourmatic'], SPEC_BODY = ['coupe', 'cabriolet', 'convertible', 'sedan', 'wagon', 'roadster', 'touring', 'estate', 'limousine'];
const specData = {}, specLoad = {};
function specGet(make){
  make = make || 'porsche';
  if (specData[make]) return Promise.resolve(specData[make]);
  return specLoad[make] || (specLoad[make] = fetch('/specs/' + make + '.json').then(r => r.ok ? r.json() : null).then(d => {
    if (!d) return null;
    const by = new Map(), yr = new Map();   // "year|model" -> its rows; year -> every model's rows
    for (const [y, m, t, e, g, rank] of d.rows) { const k = y + '|' + d.models[m], row = {trim: d.trims[t], engine: d.engines[e], gear: d.gears[g], rank, model: d.models[m], tk: specTok(d.trims[t])}; if (!by.has(k)) by.set(k, []); by.get(k).push(row); if (!yr.has(y)) yr.set(y, []); yr.get(y).push(row); }
    by.forEach(L => L.sort((a, b) => b.trim.length - a.trim.length));
    const models = [...new Set(d.models)].sort((a, b) => b.length - a.length), aliases = d.aliases.slice().sort((a, b) => b[0].length - a[0].length);
    return (specData[make] = {by, yr, models, aliases, mtk: models.map(m => [m, specTok(m)]), atk: aliases.map(a => [a, specTok(a[0])])});
  }).catch(() => { specLoad[make] = null; return null; }));
}
const specMake = name => { const n = String(name || '').toLowerCase(); if (!SPEC_YEAR.test(n)) return null; const m = SPEC_MAKES.find(x => x[1].test(n)); return m ? m[0] : null; };
// the makes after porsche: the badge comes first. the words after the make are read as a chassis code or nickname of that year ("w124", "e46 m3", "gsa"), else as a
// trim of that year whatever its model ("g500", "560 sl", "m3", "r 1200 gs": no year has the same badge on two models), else as a model and then its trim
// ("e-class e 320"); a model alone is its top trim. a badge the year doesn't have guesses nothing
function specFind2(d, make, name){
  const n = String(name || '').toLowerCase().replace(/[,()]/g, ' ').replace(/\s+/g, ' ').trim(), ym = n.match(SPEC_YEAR), mk = SPEC_MAKES.find(x => x[0] === make), mm = mk && mk[1].exec(n);
  if (!ym || !mm) return null;
  const year = +ym[1], all = d.yr.get(year) || []; if (!all.length) return null;
  const T = specTok((/maybach/.test(mm[0]) ? 'maybach ' : '') + n.slice(mm.index + mm[0].length).replace(ym[1], ' '));
  const pre = (a, b) => a.length <= b.length && a.every((w, i) => w === b[i]), less = (L, out) => L.filter(w => !out.includes(w));
  // the longest trim the words begin with; then with the drive words left out of both ("x5 35i" for "x5 xdrive35i"), then the body's words out of what was typed:
  // several rows the same length must agree on the engine and gearbox
  const trimOf = (L, W) => { if (!W.length) return null;
    for (const [f, g] of [[x => x, x => x], [x => less(x, SPEC_DRIVE), x => less(x, SPEC_DRIVE)], [x => less(x, SPEC_DRIVE), x => less(x, SPEC_DRIVE.concat(SPEC_BODY))]]) {
      const w = g(W); let best = [], len = 0;
      for (const r of L) { const k = f(r.tk); if (!k.length || !pre(k, w)) continue; if (k.length > len) { best = [r]; len = k.length; } else if (k.length === len) best.push(r); }
      if (best.length && best.every(r => r.engine === best[0].engine && r.gear === best[0].gear)) return best[0];
      if (best.length) return null;
    }
    return null; };
  const top = (L, deft) => (deft && L.find(r => r.trim === deft)) || L.filter(r => r.rank > 0).sort((a, b) => b.rank - a.rank)[0] || null;
  const out = r => r ? {eng: r.engine, trn: r.gear} : null;
  const al = d.atk.find(([a, k]) => k.length && pre(k, T) && year >= a[2] && year <= a[3]);
  if (al) {
    const rest = T.slice(al[1].length), got = [];
    for (const [a] of d.atk.filter(([a]) => a[0] === al[0][0] && year >= a[2] && year <= a[3])) { const L = d.by.get(year + '|' + a[1]) || []; const r = rest.length ? trimOf(L, T) || trimOf(L, rest) : top(L, a[4]); if (r) got.push(r); }
    if (got.length && got.every(r => r.engine === got[0].engine && r.gear === got[0].gear)) return out(got[0]);
    if (!rest.length) return null;
  }
  const r1 = trimOf(all, T); if (r1) return out(r1);
  const mo = d.mtk.filter(([m, k]) => k.length && pre(k, T)).sort((a, b) => b[1].length - a[1].length)[0];
  if (mo) { const L = d.by.get(year + '|' + mo[0]) || [], rest = T.slice(mo[1].length); return out(rest.length ? trimOf(L, rest) : top(L)); }
  return null;
}
// a motorcycle, by its name: the words after the make begin with a badge the data marks as a motorcycle's ("2019 bmw r 1250 gs adventure", "bmw r1200gs",
// "bmw s1000rr"), or with another name its model goes by ("bmw gs", "bmw motorrad"); "ninet" is read as "nine t". BIKE_NAMES is the data's own list (17w). a
// motorcycle has a seat where a car has an interior: the card's row, the editor's row and its "+" pill say "seat" (intWord); what is saved is the same field
const bikeTok = {}, bikeSeen = new Map(), bikeLead = n => n.trim().replace(/^(?:19|20)\d\d\s+/, '');   // (the name from its make on: a year in front left out)
function isBike(name){
  const n = String(name || '').toLowerCase(); if (bikeSeen.has(n)) return bikeSeen.get(n);
  let is = false;
  // a make that builds only motorcycles is one by its name, written first (after a year, if there is one): "2019 ducati panigale v4", "harley street glide"
  const lead = bikeLead(n), only = lead && Object.keys(BIKE_ONLY).find(k => { const [ws, no] = BIKE_ONLY[k]; return ws.some(w => lead === w || lead.startsWith(w + ' ')) && !(no && new RegExp('\\b(?:' + no + ')\\b').test(lead)); });
  if (only) is = true;
  // a make that builds cars too, by its models: bmw where its name stands anywhere (as its engine data has it), honda, suzuki and triumph written first
  else for (const make of Object.keys(BIKE_NAMES)) { const sm = SPEC_MAKES.find(x => x[0] === make), re = sm ? sm[1] : new RegExp('^' + make + '\\b'), m = re.exec(sm ? n : lead); if (!m) continue;
    const src = sm ? n : lead, T = specTok(src.slice(m.index + m[0].length).replace(/[,()]/g, ' ').replace(SPEC_YEAR, ' ').replace(/\bninet\b/g, 'nine t')), K = bikeTok[make] || (bikeTok[make] = BIKE_NAMES[make].map(specTok));
    is = K.some(k => k.length && k.length <= T.length && k.every((w, i) => w === T[i])); break; }
  if (bikeSeen.size > 2000) bikeSeen.clear();   // (a name box being typed in asks about every letter)
  bikeSeen.set(n, is); return is;
}
// (a vehicle on a motorcycle's own plate is one whatever its name: SEAT_PLATES, a state's looks that only a motorcycle wears. a look cars wear too isn't in it)
const SEAT_PLATES = dict({california: ['camoto']});
const intWord = (name, state, look) => isBike(name) || (SEAT_PLATES[String(state || '').toLowerCase()] || []).includes(String(look || '').toLowerCase()) ? 'seat' : 'interior';
// starts with: the whole text, or the text up to a space
const specAt = (t, w) => t === w || t.startsWith(w + ' ');
function specFind(d, name){
  const n = String(name || '').toLowerCase().replace(/[,()]/g, ' ').replace(/\s+/g, ' ').trim(), ym = n.match(/\b(19[5-9]\d|20[0-4]\d)\b/), at = n.indexOf('porsche');
  if (!ym || at < 0) return null;
  const year = +ym[1]; let t = n.slice(at + 7).replace(ym[1], ' ').replace(/\s+/g, ' ').trim(), model = null, deft = '';
  const al = d.aliases.find(a => specAt(t, a[0]));
  if (al) {
    const hits = d.aliases.filter(a => a[0] === al[0] && year >= a[2] && year <= a[3]); if (!hits.length) return null;
    let rest = t.slice(al[0].length).trim(), h = hits[0];
    if (hits.length > 1) {   // (987, 981, 982, 718: a boxster or a cayman, by the words after it)
      const pick = hits.filter(a => a[1].split(' ').some(w => w.length > 3 && rest.includes(w)) || (/\b(gt4|gt4 rs|r)\b/.test(rest) && /cayman/.test(a[1])) || (/\bspyder\b/.test(rest) && /boxster/.test(a[1])));
      if (pick.length !== 1) return null; h = pick[0];
    }
    model = h[1]; deft = h[4];
    for (const w of model.split(' ')) if (specAt(rest, w)) rest = rest.slice(w.length).trim();   // ("981 cayman s": "cayman" is the model again)
    t = rest;
  } else {
    // (a trim written onto the model, as the badge has it, "911e", "911sc", "912e": the model, then the trim)
    model = d.models.find(m => specAt(t, m)) || null;
    if (!model) { model = d.models.find(m => /^\d+$/.test(m) && new RegExp('^' + m + '[a-z]').test(t)) || null; if (model) t = model + ' ' + t.slice(model.length); }
    if (!model) return null;
    t = t.slice(model.length).trim();
  }
  let L = d.by.get(year + '|' + model);
  if (!L && /^718 /.test(model)) L = d.by.get(year + '|' + model.slice(4));
  if (!L) return null;
  const top = () => (deft && L.find(r => r.trim === deft)) || L.filter(r => r.rank > 0).sort((a, b) => b.rank - a.rank)[0];
  let row = t ? L.find(r => specAt(t, r.trim)) : top();
  // no trim matched: "coupe" is the body, not a trim (unless the year has a trim of that name), so it goes; then a trim the year only has with more after it
  // ("carrera" in 1988 is the carrera 3.2) stands for that one, when every such row agrees on the engine and gearbox
  if (!row && t) {
    const t2 = L.some(r => /\bcoupe\b/.test(r.trim)) ? t : t.replace(/\bcoupe\b/g, ' ').replace(/\s+/g, ' ').trim();
    row = !t2 ? top() : L.find(r => specAt(t2, r.trim));
    if (!row && t2) { const m = L.filter(r => r.trim.startsWith(t2 + ' ')); if (m.length && m.every(r => r.engine === m[0].engine && r.gear === m[0].gear)) row = m[0]; }
    // (a first word that only begins the year's trims, then a trim of its own: "carrera cabriolet" in 1988 is the cabriolet)
    if (!row && t2.includes(' ')) { const w = t2.split(' ')[0], rest = t2.slice(w.length + 1); if (L.some(r => r.trim.startsWith(w + ' '))) row = L.find(r => specAt(rest, r.trim)); }
  }
  return row ? {eng: row.engine, trn: row.gear} : null;
}
// the shorter way to say an engine, where the long one would wrap or not fit: the turbo word goes ("3.8-liter flat six")
const specShort = s => String(s || '').replace(/\b(twin-turbo|turbo) /, '');
let specCv = null;
function specFits(inp, s){
  const cs = getComputedStyle(inp); specCv = specCv || document.createElement('canvas'); const x = specCv.getContext('2d');
  x.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  return x.measureText(s).width <= inp.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
}
// (the box keeps the whole example in data-full, which tab writes in; a box not showing yet has no width to measure, so it shows the whole one)
function specPlace(inp, s){ if (!inp) return; inp.dataset.full = s; inp.placeholder = !inp.clientWidth || specFits(inp, s) ? s : specShort(s); }
// ties a sheet's name box to its engine and transmission boxes
function specHook(nameEl, eng, trn){
  if (!nameEl || (!eng && !trn)) return;
  let n = 0;
  const go = () => { const k = ++n, v = nameEl.value;
    const set = f => { if (k !== n) return; specPlace(eng, f ? f.eng : SPEC_DEF.eng); specPlace(trn, f ? f.trn : SPEC_DEF.trn); };
    const mk = specMake(v); if (!mk) return set(null);
    specGet(mk).then(d => set(d ? (mk === 'porsche' ? specFind(d, v) : specFind2(d, mk, v)) : null)); };
  nameEl.addEventListener('input', go); go();
  [eng, trn].forEach(e => e && e.addEventListener('focus', go));   // (a box shown later, now with its real width)
}
// on the card: an engine that would take two lines is said a shorter way, the longest one that fits on one line. nothing is worked out from letters or the screen's
// width: each way is put in the card and the card's own layout says whether it took two lines (an inline run over two lines has two boxes), so the label, the gaps, the cell
// beside it and the font are all counted. the ways, in order: the whole description; its fuel in a cell of its own, "fuel", where its row's left cell is empty (no brakes, no
// row of the dealer's own:, petrol says nothing); the cylinders' layout short ("inline six" as "i6", "flat six" as "flat-6", "single-cylinder" as "single"); then the
// displacement too ("3.0-liter" as "3.0l", its digits as written). only those words change: a code, a maker's name, "twin-turbo", "supercharged", a motorcycle's cc and
// anything else stay as written. where even the shortest takes two lines, the longest of the ways with the fewest lines shows and wraps. only what is drawn changes: the
// whole description stays in data-eng, is what every fit starts from again (a wider window brings the longer way back), and is what a screen reader says in a shorter one's place.
// a transmission that would take two lines is fitted the same way and has one shorter way, "automatic" as "auto" (data-trn keeps the whole one): nothing else of it changes
const FUEL_END = /\s+(plug-in hybrid|hybrid|diesel|turbodiesel|electric)$/;
const ENG_N = {three: 3, four: 4, five: 5, six: 6, eight: 8, twelve: 12};
const engCyl = s => String(s || '').replace(/\binline[ -](three|four|five|six|eight)\b/gi, (m, n) => 'i' + ENG_N[n.toLowerCase()]).replace(/\bflat[ -](four|six|eight|twelve)\b/gi, (m, n) => 'flat-' + ENG_N[n.toLowerCase()]).replace(/\bsingle-cylinder\b/i, 'single');
const engDisp = s => String(s || '').replace(/\b(\d+(?:\.\d+)?)[ -]lit(?:er|re)\b/gi, '$1l');
const engSteps = s => [s, engCyl(s), engDisp(engCyl(s))].filter((t, i, a) => a.indexOf(t) === i);   // (a description with nothing to shorten is one way only)
const trnSteps = s => [s, String(s || '').replace(/\bautomatic\b/gi, 'auto')].filter((t, i, a) => a.indexOf(t) === i);
const ENG_W = new WeakMap();   // (the room an engine's value had when it was last fitted: the same room again is the same answer, so nothing is written or measured twice)
function specFitCards(root, force){
  const room = el => el.parentElement.getBoundingClientRect().width;   // (a shut card has no engine row on the page, and a row not laid out has no room: neither is touched)
  const todo = [...(root || document).querySelectorAll('.dcell [data-eng], .dcell [data-trn]')].filter(el => { const w = room(el); return w > 0 && (force || ENG_W.get(el) !== w); });
  if (!todo.length) return;
  const lines = el => (el.firstElementChild || el).getClientRects().length;
  const put = o => { const c = o.c[o.i], el = o.el;
    if (o.side && !!c.f !== !!o.side.dataset.fuel) { o.side.querySelector('.k').textContent = c.f ? 'fuel' : ''; o.side.querySelector('.num').textContent = c.f; if (c.f) o.side.dataset.fuel = '1'; else delete o.side.dataset.fuel; }
    if (c.t === c.full) { if (el.firstElementChild || el.textContent !== c.t) el.textContent = c.t; return; }   // (already there: nothing written, so a page whose engines all fit is only ever read)
    const a = document.createElement('span'), b = document.createElement('span'); a.setAttribute('aria-hidden', 'true'); a.textContent = c.t; b.className = 'sronly'; b.style.cssText = 'user-select:none;-webkit-user-select:none'; b.textContent = c.full; el.replaceChildren(a, b); };   // (the whole one is said, never seen, and isn't picked up with the card's words when they're copied)
  let live = todo.map(el => { if (el.dataset.trn != null) return {el, c: trnSteps(el.dataset.trn).map(t => ({t, full: el.dataset.trn, f: ''})), i: 0, n: [], side: null};
    const long = el.dataset.eng, cell = el.closest('.dcell'), side = cell && cell.previousElementSibling, fm = long.match(FUEL_END);
    const free = !!(side && side.classList.contains('dcell') && [...cell.parentElement.children].indexOf(cell) % 2 === 1 && (side.dataset.fuel || !side.textContent.trim()));
    const base = fm && free ? long.slice(0, fm.index) : long, c = engSteps(base).map(t => ({t, full: base, f: fm && free ? fm[1] : ''}));
    if (fm && free) c.unshift({t: long, full: long, f: ''});
    return {el, c, i: 0, n: [], side: free ? side : null}; });
  // (every card's next way is written, then every card is measured: one layout a step for the whole page, not one a card)
  while (live.length) { live.forEach(put);
    live = live.filter(o => { o.n[o.i] = lines(o.el); if (o.n[o.i] < 2) return false; if (++o.i < o.c.length) return true;
      const k = o.n.indexOf(Math.min(...o.n)); if (k !== o.c.length - 1) { o.i = k; put(o); } return false; }); }
  todo.forEach(el => ENG_W.set(el, room(el)));
}
addEventListener('resize', () => specFitCards());
// (the page's own width can change with no resize of the window, as when a scrollbar comes or goes: only a change of width fits again, so a card growing taller never does)
if (window.ResizeObserver) { let w0 = -1; new ResizeObserver(e => { const w = e[0].contentRect.width; if (w === w0) return; w0 = w; specFitCards(); }).observe(main); }
try { document.fonts.ready.then(() => specFitCards(null, true)); document.fonts.addEventListener('loadingdone', () => specFitCards(null, true)); } catch (e) {}   // (letters of another width: every engine fitted again)
