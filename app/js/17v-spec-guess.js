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
// on the card: an engine that would wrap onto a second line says it the shorter way
// an engine that still wraps and ends in its fuel ("... inline five diesel") gives the fuel a cell of its own, "fuel", where its row's
// left cell is empty (no brakes, no row of the dealer's own): overflow only, there's no fuel box to fill in. petrol says nothing, as before
const FUEL_END = /\s+(plug-in hybrid|hybrid|diesel|turbodiesel|electric)$/;
function specFitCards(root){
  (root || document).querySelectorAll('.dcell [data-eng]').forEach(el => {
    const long = el.dataset.eng, cell = el.closest('.dcell'), side = cell && cell.previousElementSibling, fm = long.match(FUEL_END);
    const free = side && side.classList.contains('dcell') && [...cell.parentElement.children].indexOf(cell) % 2 === 1 && (side.dataset.fuel || !side.textContent.trim());
    if (side && side.dataset.fuel) { side.querySelector('.k').textContent = ''; side.querySelector('.num').textContent = ''; delete side.dataset.fuel; }
    el.textContent = long;
    if (el.getClientRects().length < 2) return;   // (an inline run over two lines has two boxes)
    if (fm && free) { side.dataset.fuel = '1'; side.querySelector('.k').textContent = 'fuel'; side.querySelector('.num').textContent = fm[1]; el.textContent = long.slice(0, fm.index); if (el.getClientRects().length < 2) return; }
    el.textContent = el.textContent.replace(/\bsingle-cylinder\b/, 'single'); if (el.getClientRects().length < 2) return;   // ("652cc single-cylinder" says "652cc single" before anything else is left out)
    el.textContent = specShort(el.textContent);
  });
}
addEventListener('resize', () => specFitCards());
