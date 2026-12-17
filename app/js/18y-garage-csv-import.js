// "add from a csv": a spreadsheet of cars read on this device, shown first, then added to the garage in one go. for every account, as "download your
// garage" is: the row only ever hid it (the cars save as ones typed by hand do, under the same limits), and the file the download makes is one it reads.
// it reads the file "download your garage" makes (its columns, each item a row of its own that names its vehicle), the ones it made before, and plainer sheets too: one
// car a row, with a year, make and model in their own columns or the whole name in one, colors by name (looked up in the site's lists) or by hex, a state by name or postal code.
// nothing is sent until "add" is pressed; the cars then save as any change does, 100 changes a request (flushG)
const CSV_COLS = dict({   // a column's heading, lowercased, with its spaces, dots, dashes and underscores made one space → what it holds
  'vehicle': 'name', 'name': 'name', 'item': 'item', 'year': 'year', 'make': 'make', 'model': 'model',
  'bought': 'bought', 'date purchased': 'bought', 'purchase date': 'bought', 'purchased': 'bought',
  'price': 'price', 'purchase price': 'price', 'status': 'status', 'sold on': 'sold_on', 'sold date': 'sold_on', 'sold for': 'sold_for', 'sold price': 'sold_for',
  'exterior': 'ext', 'paint': 'ext', 'color': 'ext', 'exterior hex': 'exth', 'paint hex': 'exth', 'interior': 'int', 'interior hex': 'inth', 'wrap': 'wrp', 'wrap hex': 'wrph',
  'stripes': 'acc', 'stripes hex': 'acch', 'accent': 'acc2', 'accent hex': 'acc2h', 'stripe trim': 'trm', 'stripe trim hex': 'trmh', 'wheels': 'whl', 'wheel': 'whl', 'wheels hex': 'whlh', 'wheel hex': 'whlh', 'brakes': 'brk', 'calipers': 'brk', 'brakes hex': 'brkh',
  'engine': 'eng', 'transmission': 'trn', 'gearbox': 'trn', 'vin': 'vin', 'title': 'title', 'title no': 'title', 'title number': 'title',
  'registration expires': 'reg', 'registration': 'reg', 'miles': 'miles', 'mileage': 'miles', 'odometer': 'miles', 'custom': 'custom', 'detail': 'custom', 'listing': 'url', 'listing url': 'url', 'listing link': 'url', 'link': 'url', 'url': 'url', 'vehicle no': 'vno', 'stock': 'stock', 'stock no': 'stock', 'stock number': 'stock', 'plate': 'plate', 'plate number': 'plate', 'license plate': 'plate', 'state': 'state', 'plate state': 'state', 'plate style': 'look', 'registration sticker': 'tag', 'unit': 'unit'
});
// rows and cells, as a spreadsheet writes them: quoted cells may hold commas, quotes ("") and line breaks
function csvRows(t){
  t = String(t).replace(/^﻿/, ''); const rows = []; let row = [], cell = '', q = false, qRow = 0;
  for (let i = 0; i < t.length; i++) { const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; continue; }
    if (c === '"') { q = true; qRow = rows.length + 1; } else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; } else cell += c; }
  // a quote never closed swallows every row after it into one cell: the file is refused, saying the row it opened in, rather than read wrong
  if (q) throw Object.assign(new Error('a quote is never closed'), {row: qRow});
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.map(r => r.map(x => x.trim().replace(/^'(?=[=+\-@])/, '')));   // (the ' "download your garage" puts before text a spreadsheet would run)
}
const csvKey = h => String(h || '').toLowerCase().replace(/[\s._\-]+/g, ' ').replace(/[^a-z0-9 ]/g, '').trim();
const csvMoney = x => { const s = String(x || '').replace(/[$,\s]/g, ''); return /^\d+(\.\d+)?$/.test(s) ? Math.min(+s, PRICE_MAX_UI) : null; };
const PRICE_MAX_UI = 999999999;   // (the server's PRICE_MAX: nine digits, the most the page's price boxes take)
const csvDate = x => dParse(String(x || '').trim());
// a name cut to n characters, never through the middle of one written as two (an emoji: half of it is no character at all)
const csvCut = (s, n) => { s = String(s); if (s.length > n) { const c = s.charCodeAt(n - 1); s = s.slice(0, c >= 0xd800 && c <= 0xdbff ? n - 1 : n); } return s.trim(); };
// a "vehicle no." cell as one number, however a spreadsheet wrote it back ("7", "07", "7.0")
const csvNo = x => { const s = String(x || '').trim(); return /^\d+(\.0+)?$/.test(s) ? String(parseInt(s, 10)) : s; };
// row numbers as the preview says them: "row 8", "rows 8 and 14", "rows 8, 14, 22, 30, 41 and 3 more"
const csvRowsSay = a => { const s = a.slice(0, 5), more = a.length - s.length; return (a.length === 1 ? 'row ' : 'rows ') + (more ? s.join(', ') + ' and ' + more + ' more' : s.length > 1 ? s.slice(0, -1).join(', ') + ' and ' + s[s.length - 1] : s[0]); };   // (a day the calendar has, in any form dParse reads: "2023-02-29" was taken as written, and the server then dropped it)
// a color cell (a name, or a hex) and its hex column, against the lists the editor offers: [hex, name], or null when there's neither a hex nor a name the lists know
function csvColor(cell, hexCell, lists, car){
  const n = String(cell || '').trim().toLowerCase(), h = String(hexCell || '').trim().toLowerCase(), hx = v => /^#?[0-9a-f]{6}$/.test(v) ? (v[0] === '#' ? v : '#' + v) : /^#[0-9a-f]{3}$/.test(v) ? v : '';
  if (hx(h)) return [hx(h), n && !hx(n) ? n : ''];
  if (hx(n)) return [hx(n), ''];
  if (!n) return null;
  const n2 = progStrip(n, car);   // (looked up without its program's word: "black designo nappa leather" is the name "black nappa leather")
  for (const L of lists) { const c = L.find(x => x[0] === n || x[0] === n2); if (c && c[1]) return [c[1], n]; }
  // a name the lists don't have: kept, with the basic dot its color word names ("black" in "black nappa leather"), or none when no word is a color
  return [colorWord(n2, ...lists.filter(L => L === INT_COLORS), EXT_COLORS), n];
}
// the file → {cars, items, skipped}: each car its fields for the server, its private ones apart (sc), and its items
function csvGarage(text){
  const rows = csvRows(text); if (!rows.length) return {cars: [], items: 0, skipped: 0, unread: [], bad: [], lost: []};
  const head = rows[0].map(h => CSV_COLS[csvKey(h)] || ''), at = k => head.indexOf(k), got = (r, k) => { const i = at(k); return i < 0 ? '' : r[i] || ''; };
  // (the whole name first, then the length for what the row is: a car's 80, an item's 200 as the server keeps it. it was cut to 80 before, items too)
  const fullOf = r => lc((got(r, 'name') || [got(r, 'year'), got(r, 'make'), got(r, 'model')].filter(Boolean).join(' ')).replace(/\s+/g, ' ').trim());
  // a file with an "item" column, as the download writes it: a row is an item when its item cell has something, and it belongs to the vehicle its own "vehicle"
  // cell names (the nearest row of that name above it, else the first below), or to the vehicle above it when that cell is empty, so the rows can be in any order.
  // read this way only when at least one row is a vehicle (a name and no item): a sheet whose every row has something under "item" (an inventory's "item #") is one
  // car a row, and that column isn't read
  const ic = at('item'), itemCol = ic >= 0 && rows.slice(1).some(r => !String(r[ic] || '').trim() && !!fullOf(r));
  const unread = rows[0].filter((h, i) => h && (!head[i] || (i === ic && !itemCol)) && rows.slice(1).some(r => r[i])).map(h => h.toLowerCase().slice(0, 30));   // (columns with something in them that nothing here reads: named in the preview)
  if (at('name') < 0 && at('model') < 0) return null;   // (no column for the car's name: not a garage)
  // a car's items are read from "download your garage"'s own file only: its first four columns are vehicle, bought, price and status, and every car's row has a
  // status, so a row there with only a name, a date and a price is an item of the car above it. any other sheet is one car a row, blank lines or not. (items were read from
  // any file with a blank row in it: a one-car download has none, and came back as two cars; a sheet of cars with a blank line in it made the cars under a car its items)
  // which of its rows are items: the download writes "item" in an item row's status, and in a file that has one, a row is an item when its status says so. a file
  // from before has no such word: there an item is a row with only a name, a date and a price, right under a car that has a status (every car the download writes has one)
  // or under another of its items, with no blank row between. (the template is the download's own columns, and filled in with names alone, blank rows or not, it read as
  // one car and the rest its items)
  // (both are for files from before the item column: one that has it is never read by them)
  const ours = !itemCol && ['vehicle', 'bought', 'price', 'status'].every((h, i) => csvKey(rows[0][i]) === h), cars = [], bad = [], held = [], lost = [], over = []; let skipped = 0, items = 0, under = false, locked = 0;
  const st = at('status'), marked = ours && st >= 0 && rows.slice(1).some(r => /^item$/i.test(r[st] || ''));
  // a date written but not one the calendar has is left out, and its row named in the preview (it read as if the cell were empty)
  const day = (r, k, n) => { const v = got(r, k), d = csvDate(v); if (v && !d && !bad.includes(n)) bad.push(n); return d; };
  for (const [i, r] of rows.slice(1).entries()) { const n = i + 2;   // (n: the row's number in a spreadsheet, the headings being row 1)
    if (r.every(x => !x)) { under = false; continue; }
    const full = fullOf(r);
    if (itemCol && String(r[ic] || '').trim()) { held.push([r, n, full]); continue; }   // (read once every vehicle has been: its vehicle may come after it)
    const only = head.every((k, i) => !r[i] || ['name', 'bought', 'price'].includes(k));
    if (marked ? /^item$/i.test(got(r, 'status')) : ours && under && only) { const c = cars[cars.length - 1]; if (!c) { skipped++; continue; }
      if (full && c.items.length < 1000) { c.items.push({name: csvCut(full, 200), date: day(r, 'bought', n) || null, price: csvMoney(got(r, 'price'))}); items++; } else if (full && !over.includes(c)) over.push(c); continue; }
    const name = csvCut(full, 80);
    if (!name) { skipped++; under = false; continue; }
    under = ours && !!got(r, 'status');
    const mk = carMake(name), f = {name, status: /^sold$/i.test(got(r, 'status')) ? 'sold' : 'active'}, sc = {};
    const ext = csvColor(got(r, 'ext'), got(r, 'exth'), [ptsAll(mk), EXT_COLORS], name); if (ext) { if (ext[0]) f.paint = ext[0]; if (ext[1]) f.paint_name = ext[1].slice(0, 60); }
    { const w = csvColor(got(r, 'wrp'), got(r, 'wrph'), [ptsAll(mk), EXT_COLORS]); if (w && /^#[0-9a-f]{6}$/.test(w[0])) { f.wrap = w[0]; if (w[1]) f.wrap_name = w[1].slice(0, 60); } }   // (a wrap: a color it can draw, and its name)
    const int = csvColor(got(r, 'int'), got(r, 'inth'), [intAll(mk), INT_COLORS], name); if (int) { if (int[0]) f.interior = int[0]; if (int[1]) f.interior_name = int[1].slice(0, 60); }
    // (the stripes column, or the accent column: the same saved color, its kind told apart; the stripes' trim beside them)
    const isAcc = !got(r, 'acc') && !!got(r, 'acc2'), acc = isAcc ? csvColor(got(r, 'acc2'), got(r, 'acc2h'), [ptsAll(mk), EXT_COLORS]) : csvColor(got(r, 'acc'), got(r, 'acch'), [ptsAll(mk), EXT_COLORS]);
    if (acc && acc[0]) { f.accent = acc[0]; if (acc[1]) f.accent_name = acc[1].slice(0, 60); f.accent_kind = isAcc ? 'accent' : 'stripes';
      const trm = csvColor(got(r, 'trm'), got(r, 'trmh'), [ptsAll(mk), EXT_COLORS]); if (!isAcc && trm && /^#[0-9a-f]{6}$/.test(trm[0])) { f.trim = trm[0]; if (trm[1]) f.trim_name = trm[1].slice(0, 60); } }
    // (a wheel is its finish, a color: words the lists don't have ("14\" steel") have none to draw, so a "wheels hex" column gives it, as stripes have. a size
    // in front of a finish the lists do have ("19\" anthracite") takes that finish's color and keeps the words)
    const whlT = got(r, 'whl'), whlS = String(whlT || '').trim().toLowerCase().replace(/^\d{2}(\.\d)?\s*("|”|″|''|in\.?|inch)?\s+/, '');
    let whl = csvColor(whlT, got(r, 'whlh'), [WHEEL_PTS, EXT_COLORS]); if (whl && !whl[0]) { const w2 = csvColor(whlS, '', [WHEEL_PTS, EXT_COLORS]); if (w2 && w2[0]) whl = [w2[0], whl[1]]; }
    const two = /^#?([0-9a-f]{6})\s+#?([0-9a-f]{6})$/.exec(String(got(r, 'whlh')).trim().toLowerCase());   // (a two-tone wheel: its two hexes in the one cell)
    if (two) whl = [['#' + two[1], '#' + two[2]], (whlT && !/^#/.test(whlT.trim()) ? lc(whlT.trim()) : '').slice(0, 60)];
    const brk = csvColor(got(r, 'brk'), got(r, 'brkh'), [BRK_COLORS, EXT_COLORS]);
    const eng = lc(got(r, 'eng')).slice(0, 60), trn = lc(got(r, 'trn')).slice(0, 60);
    // (the details are kept apart (x) and made the car's specs, or a dealer's listing, when the account's kind is known: csvFields. a "label: value" in the
    // custom column, or in the brakes column where it names no color, is a dealer's own row)
    const pairOf = t => { const m = /^([^:]{1,12}):\s*(.+)$/.exec(lc(String(t || '').trim())); return m && m[1].trim() ? [m[1].trim(), m[2].trim().slice(0, 60)] : null; };
    const brkRaw = lc(got(r, 'brk').trim()), mi = String(got(r, 'miles')).replace(/[,\s]|mi(les)?$|km$/gi, ''), miU = /km\s*$/i.test(got(r, 'miles')) ? 'km' : /mi(les)?\s*$/i.test(got(r, 'miles')) ? 'mi' : '';
    // (a dealer's listing link and stock number, from their own columns; a wheel named with no hex is kept by its name, with no dot, as a paint or an interior is)
    const url = String(got(r, 'url') || '').trim(), stock = String(got(r, 'stock') || '').trim().slice(0, 20);
    const x = {unit: String(got(r, 'unit') || '').replace(/\s+/g, '').slice(0, 20), url: /^https?:\/\/\S+$/i.test(url) ? url.slice(0, 500) : /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(url) ? 'https://' + url.slice(0, 492) : '', stock, whl: whl && (whl[0] || whl[1]) ? whl : null, brk: brk && brk[0] ? brk : null, brkRaw, eng, trn, miles: /^\d+$/.test(mi) ? Math.min(+mi, 9999999) : null, miU, custom: pairOf(got(r, 'custom')) || (!(brk && brk[0]) ? pairOf(brkRaw) : null),
      whlLost: false, noDot: [ext, int, whl].filter(c => c && !c[0]).length + (brk && !brk[0] && !pairOf(brkRaw) ? 1 : 0), accLost: !!(acc && !acc[0])};
    const price = csvMoney(got(r, 'price')); if (price != null) f.price = price;
    const bought = day(r, 'bought', n); if (bought) f.bought = bought;
    if (f.status === 'sold') { const so = day(r, 'sold_on', n); if (so) f.sold_on = so; const sf = csvMoney(got(r, 'sold_for')); if (sf != null) sc.sold_for = sf; }
    else if (/^pending$/i.test(got(r, 'status'))) x.pending = true;
    const plate = got(r, 'plate').toUpperCase().replace(/[^A-Z0-9 \-·.]/g, '').trim().slice(0, 8), st0 = got(r, 'state').toLowerCase().trim();
    const st = STATES.includes(st0) || isCA(st0) ? st0 : STATES[STATE_AB.indexOf(st0)] || (PROVINCES[PROV_AB.indexOf(st0)] || [])[0] || '';
    if (plate) { f.plate = plate; if (st) f.state = st;
      // (the plate's style by its chip's name for that state, or its own word; "hidden" hides the plate; the sticker's month, as the plate sheet saves it)
      const lk = got(r, 'look').trim().toLowerCase(), sty = lk === 'hidden' ? 'hidden' : lk && lk !== 'default' ? (PLATE_STYLES_ALL.find(y => styleFor(y, st) && (y[1] === lk || y[0] === lk)) || [])[0] : '';
      if (sty) f.plate_style = sty; const tag = String(got(r, 'tag')).trim(); if (/^\d{4}-(0[1-9]|1[0-2])$/.test(tag)) f.reg_tag = tag; }
    // "locked" in these: a download made on a device that couldn't open them. read as empty and counted, for the preview to say so (a registration's "locked" was
    // named as a date that couldn't be read)
    const isL = k => /^locked$/i.test(String(got(r, k)).trim()); if (['vin', 'title', 'reg', 'sold_for'].some(isL)) locked++;
    const vin = got(r, 'vin').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 17), title = got(r, 'title').toUpperCase().slice(0, 40), reg = isL('reg') ? null : day(r, 'reg', n);
    if (vin && vin !== 'LOCKED') sc.vin = vin; if (title && title !== 'LOCKED') sc.title = title; if (reg) sc.reg_expires = reg;
    cars.push({f, sc, x, items: [], n, no: csvNo(got(r, 'vno'))});   // (n: its row, for the items that name no vehicle and belong to the one above them; no: its "vehicle no.")
  }
  // a file with an item column: each item on its vehicle. one whose vehicle isn't in the file is left out, its row named in the preview
  // its "vehicle no." first (the download writes one on every row: two vehicles of one name stay apart in a sorted file), then its vehicle's name, then the vehicle
  // above it; of several, the nearest above, else the first below. the vehicles are looked up by number and by name once, not searched for each item (a full garage's
  // file is 11,000 rows)
  const byNo = new Map(), byName = new Map(), add = (m, k, c) => { if (k) { if (!m.has(k)) m.set(k, []); m.get(k).push(c); } };
  for (const c of cars) { add(byNo, c.no, c); add(byName, c.f.name.toLowerCase(), c); }
  const above = (list, n) => { let lo = 0, hi = list.length; while (lo < hi) { const m = (lo + hi) >> 1; if (list[m].n < n) lo = m + 1; else hi = m; } return lo ? list[lo - 1] : null; };   // (the last one before row n: the lists are in row order)
  // a number given has to be one of the file's vehicles: an item whose vehicle's row was taken out of the file (filtered away in a spreadsheet) is left out and named.
  // it was looked up by its name next, and went onto another vehicle of that name. the name only chooses between vehicles of one number (two downloads joined into one
  // file), and is used alone where the row has no number (a file from before the column, an item added by hand)
  for (const [r, n, full] of held) {
    const no = csvNo(got(r, 'vno')), vn = csvCut(full, 80).toLowerCase(), byN = no ? byNo.get(no) || [] : null, nm = byN && vn && byN.length > 1 ? byN.filter(c => c.f.name.toLowerCase() === vn) : [];
    const list = byN ? (nm.length ? nm : byN) : vn ? byName.get(vn) : cars, c = list && (above(list, n) || (no || vn ? list[0] : null));
    if (!c) { lost.push(n); continue; }
    if (c.items.length < 1000) { c.items.push({name: csvCut(lc(String(r[ic]).replace(/\s+/g, ' ').trim()), 200), date: day(r, 'bought', n) || null, price: csvMoney(got(r, 'price'))}); items++; }
    else if (!over.includes(c)) over.push(c);   // (a vehicle holds 1,000 items: the rest are named in the preview)
  }
  bad.sort((a, b) => a - b);
  return {cars, items, skipped, unread, bad, lost, over: over.length, locked};
}
// a car's fields as they are saved, for a person's car (its details in specs, never miles or a custom row) or a dealer's listing (they are the listing's, kept
// in `dealer` with its miles and its own row; brakes by the picker's name where it is one, red as 's', as the editor writes them)
function csvFields(c, dlr){
  const f = Object.assign({}, c.f), x = c.x;
  if (!dlr) { if ((x.whl && x.whl[0]) || x.brk || x.eng || x.trn) f.specs = {engine: x.eng, transmission: x.trn, wheel: x.whl && x.whl[0] ? x.whl : null, brake: x.brk, miles: null}; return f; }
  // (a listing's miles are in the unit its plate's place uses, km on a canadian plate: a cell that names the other unit is turned into it, a mile being 1.609344 km.
  // "10000 km" on a us plate was shown as 10,000 miles)
  let miles = x.miles; if (miles != null && x.miU && (x.miU === 'km') !== isCA(f.state)) miles = Math.min(Math.round(x.miU === 'km' ? miles / 1.609344 : miles * 1.609344), 9999999);
  const dot = x.brk && BRK_COLORS.find(b => b[0] === x.brk[1] && b[1] === x.brk[0]), pc = /^pccb (black|red|silver|gunmetal|yellow)$/.test(x.brkRaw) ? x.brkRaw : '';
  f.dealer = {miles, stock: x.stock || '', unit: x.unit || '', url: x.url || '', transmission: x.trn, engine: x.eng, wheel: x.whl, brakes: pc || (dot ? (dot[0] === 'red' ? 's' : dot[0]) : ''), brake: !pc && !dot && x.brk ? x.brk : null, x: x.custom};
  if (x.pending) f.status = 'pending';
  return f;
}
// the file's vehicles with their items cut to the room a garage holding haveI items has left (the server's ITEMS_ALL, 10,000), in the file's order: {cars, cut}
const CSV_ITEMS_ALL = 10000;
function csvFit(cars, haveI){ let room = Math.max(0, CSV_ITEMS_ALL - haveI); const out = cars.map(c => { const k = Math.min(c.items.length, room); room -= k; return k < c.items.length ? Object.assign({}, c, {items: c.items.slice(0, k)}) : c; });
  return {cars: out, cut: cars.reduce((t, c) => t + c.items.length, 0) - out.reduce((t, c) => t + c.items.length, 0)}; }
// a car already in the garage: the same name, purchase date and price
const csvSame = (f, v) => lc(v.name) === f.name && (v.bought || '') === (f.bought || '') && (v.price == null ? null : +v.price) === (f.price == null ? null : f.price);
// the page's view of a car, for the preview cards (drawn as the garage draws them: vehCard)
// a dealer's car for sale is shown to others only once it has its paint, interior and wheels (the server's dealerNeeds): the preview says how many
// of the file's cars won't be, and what each is missing
function csvNeeds(cars){
  const m = {paint: 0, interior: 0, wheels: 0}; let n = 0;
  for (const c of cars) { const f = csvFields(c, true); if (f.status === 'sold') continue;
    const need = [!f.paint && 'paint', !(f.interior && f.interior_name) && 'interior', !(f.dealer && Array.isArray(f.dealer.wheel) && f.dealer.wheel[0]) && 'wheels'].filter(Boolean);
    if (need.length) n++; for (const k of need) m[k]++; }
  return n ? `${n.toLocaleString('en-US')} won’t be shown to others until filled in: ` + Object.entries(m).filter(([, q]) => q).map(([k, q]) => `${k} on ${q.toLocaleString('en-US')}`).join(', ') : '';
}
const csvView = (c, i, dlr) => normVeh(Object.assign({id: 'csv' + i, items: c.items.map((x, j) => Object.assign({id: 'csvi' + i + '-' + j}, x))}, csvFields(c, dlr)), new Set());
// the admin's import into someone else's garage (admin → a person → "add from a csv"): CSV_FOR holds whose, their kind and what they have. null: your own
let CSV_FOR = null;
let csvWave = false;   // (an import's cascade has been started on this visit: a drawing of the garage while it runs carries it on)
async function csvFor(u){
  const j = await api('admin/garage?u=' + encodeURIComponent(u)).catch(() => ({ok: false, error: NO_REACH}));
  if (!j.ok) { toast(j.error || 'didn’t work'); return; }
  CSV_FOR = {u, kind: j.kind, vehicles: j.vehicles.map(v => ({name: v.name, bought: v.bought, price: v.price}))}; csvImport(true);
}
// the imports still in the garage, found from the cars themselves: a car's id begins with the time it was made (newId), and an import makes all its cars in one go,
// so cars made less than a second apart, two or more, are one import. (it was a list kept on the device that imported, of its last import only: another device, or a second
// import, lost the first.) the five newest, each with its time and its cars
const CSV_FOR_MAX = 300;   // (the most changes one request into someone else's garage holds: the server's ADMIN_ADD_MAX)
function csvImports(){
  const at = v => { const t = parseInt(String(v.id || '').slice(1, -4), 36); return t > 1.6e12 && t < 4e12 ? t : 0; };
  const cars = (S.g && S.g.vehicles || []).map(v => [at(v), v.id]).filter(x => x[0]).sort((a, b) => a[0] - b[0]), out = [];
  let g = null;
  for (const [t, id] of cars) { if (g && t - g.end < 1000) { g.ids.push(id); g.end = t; } else { if (g && g.ids.length > 1) out.push(g); g = {t, end: t, ids: [id]}; } }
  if (g && g.ids.length > 1) out.push(g);
  return out.reverse().slice(0, 5).map(g => ({ids: g.ids, when: new Date(g.t).toLocaleString('en-US', {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'}).toLowerCase().replace(' am', 'am').replace(' pm', 'pm')}));
}
// the first card: what the file should look like, the template to fill in (the columns "download your garage" writes, with no rows), then the file
function csvImport(keep){
  if (!keep) CSV_FOR = null;
  const imps = CSV_FOR ? [] : csvImports();
  openSheet(`<div class="sheet-h">add from a csv${CSV_FOR ? ' for @' + esc(CSV_FOR.u) : ''}</div>
    <p class="hint asktxt">${CSV_FOR ? 'their vin, title, registration and sold prices aren’t added: those lock with their own key. ' : ''}one vehicle a row, in the template’s columns. only “vehicle” is needed. an item is a row of its own: its vehicle, then the item under “item”. colors by name or hex, dates like 2024-05-01. a file from “download your garage” works as it is.</p>
    <button class="secondary" id="ctpl">download the template</button>
    <button class="primary" id="cpick">choose a file</button>${imps.map((g, i) => `<button type="button" class="dellink" data-imp="${i}">remove the import of ${esc(g.when)} · ${g.ids.length.toLocaleString('en-US')} vehicles</button>`).join('')}`, b => {
    // the last import's cars that are still in the garage can be taken out again in one go (asked twice, as every delete is), items and all
    // every import still in the garage, from any device, newest first (csvImports): each one can be taken out on its own
    for (const btn of b.querySelectorAll('[data-imp]')) { const ids = imps[+btn.dataset.imp].ids;
      armDelete(btn, 'this can’t be undone.', () => { closeSheet(); const os = ids.map(id => ({kind: 'vehicle', id, op: 'del'})); vPushAll(os); for (const o of os) applyLocal(S.g.vehicles, o); persist(); render(); flushG(); }); }
    b.querySelector('#ctpl').onclick = () => { const btn = b.querySelector('#ctpl'), a = document.createElement('a'), url = URL.createObjectURL(new Blob([garageCsv([], (CSV_FOR ? CSV_FOR.kind : ME && ME.kind) === 'dealer' ? CSV_DEALER : [])], {type: 'text/csv;charset=utf-8'}));
      a.href = url; a.download = `${SITE_ID.name.replace(/ /g, '-')}-template.csv`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); btnSay(btn, 'download the template', '✓ downloaded'); };
    b.querySelector('#cpick').onclick = csvPick;
  });
}
// the largest file read, in bytes: past the largest download a garage can make, 16.7 mb (1,000 vehicles and 10,000 items, every text at the length the server
// keeps, in letters of three bytes each, as most letters outside the latin alphabet are; tools/test.js makes that file and checks it still fits). it was 5 mb, which a
// full garage's own download could pass, and read back it was refused
const CSV_BYTES = 20e6;
function csvPick(){
  const pick = document.createElement('input'); pick.type = 'file'; pick.accept = '.csv,text/csv';
  pick.onchange = () => { const file = pick.files && pick.files[0]; if (!file) return; if (file.size > CSV_BYTES) { toast(`that file is too big (${CSV_BYTES / 1e6}mb at most)`); return; }
    const rd = new FileReader(); rd.onload = () => { let g; try { g = csvGarage(rd.result); } catch (e) { toast(e && e.row ? `couldn’t read that file: a quote in row ${e.row} is never closed` : 'couldn’t read that file'); return; } csvSheet(g); }; rd.onerror = () => toast('couldn’t read that file'); rd.readAsText(file); };
  pick.click();
}
function csvSheet(g, all){
  if (!g || !g.cars.length) { toast(g ? 'no vehicles found in that file' : 'that file has no column for the vehicle'); return; }
  // cars already in the garage (csvSame) are left out unless asked for: a file read twice doesn't double the garage
  const tg = CSV_FOR, mine = tg ? tg.vehicles : S.g && S.g.vehicles || [], dupN = g.cars.filter(c => mine.some(v => csvSame(c.f, v))).length, pool = all ? g.cars : g.cars.filter(c => !mine.some(v => csvSame(c.f, v)));
  if (!pool.length) { csvSheet(g, true); return; }   // (every car is one already there: shown, with the count, for the owner to decide)
  const have = mine.length, room = Math.max(0, 1000 - have), cars0 = pool.slice(0, room);   // (1000: the server's VEH_MAX)
  if (!cars0.length) { toast('your garage is full (1,000 vehicles)'); return; }
  // (into someone else's garage a vehicle brings CSV_FOR_MAX - 1 items at most: the rest are left out here, so the preview's cards, its count and what is sent all agree)
  const overN = tg ? cars0.filter(c => c.items.length > CSV_FOR_MAX - 1).length : 0, cars1 = overN ? cars0.map(c => c.items.length > CSV_FOR_MAX - 1 ? Object.assign({}, c, {items: c.items.slice(0, CSV_FOR_MAX - 1)}) : c) : cars0;
  // a garage holds 10,000 items in all (the server's ITEMS_ALL): the file's items past the room this garage has are left out here, in the file's order, and said
  // so before anything is sent (into someone else's garage the room isn't known here: only the file's own past 10,000, and the server keeps to the rest)
  const fit = csvFit(cars1, tg ? 0 : mine.reduce((t, v) => t + ((v.items || []).length), 0)), cars = fit.cars, cutI = fit.cut;
  const priv = cars.some(c => Object.keys(c.sc).some(k => k !== 'sold_for')), sold = cars.some(c => c.sc.sold_for != null), canSeal = !tg && !!CRY.key, clear = !tg && CRY.st === 'none' && !ME.dk, dlr = tg ? tg.kind === 'dealer' : ME.kind === 'dealer';
  const lose = (dlr ? sold : priv || sold) && !(canSeal || clear), whose = tg ? '@' + tg.u + '’s' : 'your';   // (private fields that can't be kept: a key this device doesn't have can't lock them. a dealer's sold price is locked as anyone's is, the editor's way)
  const n = cars.length, ni = cars.reduce((t, c) => t + c.items.length, 0), show = cars.slice(0, 100);   // (100: a save's own size, flushG)
  const cnt = (k, t) => { const q = cars.filter(k).length; return q ? t.replace('#', q.toLocaleString('en-US')) : ''; };
  const line = [n.toLocaleString('en-US') + (n === 1 ? ' vehicle' : ' vehicles'), ni ? ni.toLocaleString('en-US') + (ni === 1 ? ' item' : ' items') : ''].filter(Boolean).join(' · ');
  // what is left out, and why: one line each
  const notes = [dupN && !all ? `${dupN.toLocaleString('en-US')} already in ${whose} garage, left out` : dupN ? `${dupN.toLocaleString('en-US')} of these are already in ${whose} garage` : '',
    g.skipped ? g.skipped + ' rows with no name left out' : '', pool.length > n ? (pool.length - n).toLocaleString('en-US') + ' over the 1,000 left out' : '',
    g.over ? `items past 1,000 left out on ${g.over.toLocaleString('en-US')} ${g.over === 1 ? 'vehicle' : 'vehicles'}: a vehicle holds 1,000` : '',
    cutI ? `${cutI.toLocaleString('en-US')} ${cutI === 1 ? 'item' : 'items'} left out: ${whose} garage holds 10,000 in all` : '',
    dlr && priv ? 'vin, title and registration aren’t kept on a dealer’s cars' : '', lose ? (dlr ? 'sold prices' : 'vin, title, registration and sold price') + (tg ? ' left out: they lock with ' + whose + ' own key' : ' left out: unlock them on this device first') : '',
    overN ? `items past ${CSV_FOR_MAX - 1} left out on ${overN.toLocaleString('en-US')}: the most one vehicle brings into someone else’s garage` : '',
    !dlr ? cnt(c => c.x.miles != null, 'miles left out on #: only a dealer’s listing has them') : '', !dlr ? cnt(c => c.x.custom, 'custom details left out on #: only a dealer’s listing has them') : '',
    cnt(c => c.x.noDot, '# with a color name the lists don’t have: kept by name where it can be, with no dot'),
    cnt(c => c.x.whlLost, 'wheels left out on #: a finish the lists don’t have (a “wheels hex” column keeps it)'),
    cnt(c => c.x.accLost, 'stripes left out on #: a color name the lists don’t have (a “stripes hex” column keeps it)'),
    dlr ? csvNeeds(cars) : '',
    g.bad && g.bad.length ? 'dates that couldn’t be read left out on ' + csvRowsSay(g.bad) : '',
    g.lost && g.lost.length ? 'items whose vehicle isn’t in the file left out on ' + csvRowsSay(g.lost) : '',
    g.locked ? `vin, title, registration and sold price aren’t in the file for ${g.locked.toLocaleString('en-US')} ${g.locked === 1 ? 'vehicle' : 'vehicles'}: they were locked where it was downloaded` : '',
    g.unread.length ? 'columns not read: ' + g.unread.join(', ') : ''].filter(Boolean);
  openSheet(`<div class="sheet-h">add from a csv</div><p class="hint csvline">${esc(line)}</p>${notes.map(t => `<p class="hint csvline csvnote">${esc(t)}</p>`).join('')}
    <div class="vlist csvprev">${show.map((c, i) => vehCard(csvView(c, i, dlr), {k: 'csv:'})).join('')}</div>${n > show.length ? `<p class="hint csvmore">and ${(n - show.length).toLocaleString('en-US')} more</p>` : ''}
    <button class="primary" id="ok">add ${n.toLocaleString('en-US')} ${n === 1 ? 'vehicle' : 'vehicles'}</button>${dupN && !all && pool.length < g.cars.length ? `<button class="secondary" id="okall">show all ${g.cars.length.toLocaleString('en-US')}, with the ones already there</button>` : ''}`, b => {
    specFitCards(b);
    if (b.querySelector('#okall')) b.querySelector('#okall').onclick = () => csvSheet(g, true);
    let reqs = null, sent = 0, added = 0;   // (an import into someone's garage: its requests made once, and the ones that went through not sent again)
    b.querySelector('#ok').onclick = async () => { const ok = b.querySelector('#ok'); ok.disabled = true;
      if (tg) {   // (into their garage: their order after their cars, no locked fields)
        // each request holds whole cars: the server takes an item only together with its own new car, so nothing can be added to a car that was already there.
        // a save's size (100) where the cars fit; a car with more items than that goes alone, up to CSV_FOR_MAX changes (its items past that were left out above)
        // made the first time only, ids and all: a request that fails leaves the button to press again, which sends that one and the rest, not the ones that went
        // through (they were made again with new ids, and added a second time)
        if (!reqs) { reqs = [[]]; cars.forEach((c, i) => { const id = newId('v'), one = [{kind: 'vehicle', id, fields: Object.assign(csvFields(c, dlr), {order: 1e6 + i})}].concat(c.items.map(x => ({kind: 'item', id: newId('i'), fields: Object.assign({vehicle: id}, x)})));
          const last = reqs[reqs.length - 1]; if (last.length && last.length + one.length > 100) reqs.push(one); else last.push(...one); }); }
        for (; sent < reqs.length; sent++) { const j = await api('admin/garage', {username: tg.u, ops: reqs[sent]}).catch(() => ({ok: false, error: NO_REACH})); if (!j.ok) { ok.disabled = false; toast(j.error || 'didn’t work'); return; } added += j.added; }
        if (added < n) toast(`${(n - added).toLocaleString('en-US')} weren’t added: their garage is full`);
        closeSheet(); loadAdmin(); return; }
      const base = Math.max(0, ...(S.g.vehicles || []).map(x => ordOf(x) < 1e9 ? ordOf(x) : 0));
      const ops = [], ids = [];
      for (const [i, c] of cars.entries()) { const id = newId('v'), f = Object.assign(csvFields(c, dlr), {order: base + i + 1}); ids.push(id);
        const sc = dlr ? (c.sc.sold_for != null ? {sold_for: c.sc.sold_for} : {}) : c.sc;   // (a dealer's car keeps no vin, title or registration)
        if (Object.keys(sc).length) {
          // (a lock that fails stops the import before anything is added, as the editor's save does: those fields were dropped and the car saved without them)
          if (canSeal) { try { f.sec = await cSeal(CRY.key, cEnc.encode(JSON.stringify(sc)), 'veh:' + id); SECV.set(id, {s: f.sec, d: sc}); }
            catch (e) { ok.disabled = false; toast('couldn’t lock the vin, title and registration of ' + c.f.name + ': nothing was added'); return; } }
          else if (clear) Object.assign(f, sc); }
        ops.push({kind: 'vehicle', id, fields: f});
        c.items.forEach(x => ops.push({kind: 'item', id: newId('i'), fields: Object.assign({vehicle: id}, x)})); }
      vPushAll(ops); for (const o of ops) applyLocal(S.g.vehicles, o);
      // (an import ends on the garage, its cards coming in as they do on a load: from the profile, the sheet shut and the page looked as it had, with nothing to say the vehicles were in)
      persist(); closeSheet(); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { gWaveNext = true; waveOn = csvWave = true; } view = 'garage'; delMode = false; render(); scrollTo(0, 0); flushG(); };
  });
}
