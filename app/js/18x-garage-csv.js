// "download your garage" makes a csv, on this device: the headings in row 1, then a row for each vehicle with its details across. colors are written as
// names (a hex when a color has none). a locked field this device can't open yet says "locked". nothing is asked of the server
// an item is a row of its own, right after its vehicle's: the vehicle's name in "vehicle", the item's own in "item", its date in "bought" and its price in
// "price", nothing more. every row says which vehicle it's about, so the file sorts and filters as one table in a spreadsheet, and no blank rows break it up. ("item" is
// in every file, the template too, so a file read back is never taken for one from before, where an item's name stood in the vehicle column under its car, with
// a blank row between cars: 18y-garage-csv-import.js still reads those)
// "vehicle no.", the last column: each vehicle's number in the file (1, 2, 3 ...) on its own row and on each of its items' rows, so two vehicles of one name (a
// second car of the same model, years apart) keep their own items when the file is sorted by another column before it's added back
// each color has its hex in the column after it, and the plate its style (the name its chip shows: "whale", "legacy blue"), so a file this makes adds back
// exactly what was downloaded: a named color keeps its own hex, not the lists' one for that name. columns that only some garages need (accent, the stripes' trim,
// the registration sticker, a dealer's unit, listing link and stock no., a wrap) are written only when a car has one
const CSV_HEAD = ['vehicle', 'item', 'bought', 'price', 'status', 'sold on', 'sold for', 'sold price public', 'exterior', 'exterior hex', 'wrap', 'wrap hex', 'interior', 'interior hex', 'stripes', 'stripes hex', 'accent', 'accent hex', 'stripe trim', 'stripe trim hex', 'wheels', 'wheels hex', 'brakes', 'brakes hex', 'engine', 'transmission', 'miles', 'vin', 'title no.', 'registration expires', 'registration sticker', 'plate', 'state', 'plate style', 'custom', 'unit', 'listing link', 'stock no.', 'vehicle no.', 'again'];   // (custom: a dealer's own row on a listing, written "label: value")
// ("again": on a vehicle's row, the vehicle no. of the entry before it in this same file, where the vehicle came back to the garage; never on an item's row)
// ("sold price public": "yes" on a vehicle whose sold price is public, the price itself in "sold for". a file without it, or a blank, reads back as private)
const CSV_SOME = ['wrap', 'wrap hex', 'accent', 'accent hex', 'stripe trim', 'stripe trim hex', 'registration sticker', 'unit', 'listing link', 'stock no.', 'again', 'sold price public'];
// a cell: quoted when it holds a comma, quote or line break; text that a spreadsheet would run as a formula gets a ' in front
const csvCell = v => { if (v == null) return ''; if (typeof v === 'number') return String(v); let s = String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
// the columns only a dealer's cars have: its template has them from the start (csvSheet), where anyone else's leaves them out with the rest of CSV_SOME
const CSV_DEALER = ['unit', 'listing link', 'stock no.'];
// the template: every column a file can have for this kind of garage, "sold price public" too, so it's there to fill in (a download writes it only when needed)
const csvTpl = dealer => garageCsv([], [...(dealer ? CSV_DEALER : []), 'sold price public']);
function garageCsv(vs, more){   // (more: columns to write even when no car has one)
  // a dealer's listing link and stock no.: a column each, only when at least one car has one to put in it (and the other columns in CSV_SOME the same way)
  const no = new Map(vs.map((v, k) => [v.id, k + 1])), agNo = v => v.id && v.again && no.has(v.again) ? no.get(v.again) : '';   // (the earlier entry's own number in this file)
  const HEAD = CSV_HEAD.filter(h => !CSV_SOME.includes(h) || (more || []).includes(h) || (h === 'again' ? vs.some(agNo) : vs.some(v => v[{'listing link': 'url', 'stock no.': 'stock', 'sold price public': 'soldPub'}[h] || h])));
  const rows = [HEAD];
  const col = n => HEAD.indexOf(n);
  vs.forEach((v, k) => {
    const r = Array(HEAD.length).fill('');
    Object.entries({ vehicle: v.name, plate: String(v.plate || '').toUpperCase(), state: v.state, vin: v.locked ? 'locked' : String(v.vin || '').toUpperCase(), 'title no.': v.locked ? 'locked' : String(v.title || '').toUpperCase(),
      exterior: v.exterior, interior: v.interior, stripes: v.stripes, wheels: v.wheels, brakes: v.brakes, engine: v.engine, transmission: v.transmission, miles: v.miles, custom: v.custom, 'listing link': v.url, 'stock no.': v.stock,
      'exterior hex': v['exterior hex'], wrap: v.wrap, 'wrap hex': v['wrap hex'], 'interior hex': v['interior hex'], 'stripes hex': v['stripes hex'], accent: v.accent, 'accent hex': v['accent hex'], 'stripe trim': v['stripe trim'], 'stripe trim hex': v['stripe trim hex'],
      'wheels hex': v['wheels hex'], 'brakes hex': v['brakes hex'], 'plate style': v['plate style'], 'registration sticker': v['registration sticker'], unit: v.unit,
      bought: v.bought, price: v.price, status: v.sold ? 'sold' : v.pending ? 'pending' : 'owned', 'sold on': v.soldOn, 'sold for': v.locked && !v.soldPub ? 'locked' : v.soldFor, 'sold price public': v.soldPub ? 'yes' : '', 'registration expires': v.locked ? 'locked' : v.reg, 'vehicle no.': k + 1, again: agNo(v) }).forEach(([h, x]) => { if (col(h) >= 0) r[col(h)] = x; });
    rows.push(r);
    for (const i of v.items) { const q = Array(HEAD.length).fill(''); q[col('vehicle')] = v.name; q[col('item')] = i.name; q[col('bought')] = i.date; q[col('price')] = i.price; q[col('vehicle no.')] = k + 1; rows.push(q); }
  });
  return '\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
// the garage as the download's rows (garageCsv makes the file): its own function so tools/test.js can check it without a browser.
// what's typed into a free-text box (a vehicle's name, an item, engine, transmission) is written as it was saved (lc: lowercased on a site that lowercases, as typed on a
// copy that keeps capitals), so a copy's download carries its capitals into the copy it's added to. a color's name, a state and a plate's look are matched against lists
// and stay lowercase either way (every letter of the file was lowercased before, a copy's capitals too)
function garageVs(){
  const nm = s => String(s == null ? '' : s).toLowerCase(), tx = s => lc(s == null ? '' : s), num = x => x == null || x === '' || isNaN(+x) ? null : +x;
  const pair = (hex, name) => nm(name) || (hex ? nm(hex) : ''), two = x => Array.isArray(x) ? pair(x[0], x[1]) : '';
  // (in the garage's saved order, garageOrder: never the order the server last sent them in, which mixes the sold vehicles in among the owned ones, and never a
  // sort picked on the page. so a vehicle's number doesn't change when it's edited, the page is refreshed, or a list's own numbers are made again by a drag)
  return garageOrder(S.g.vehicles).map(x => {
    // (an account with no data key keeps the four private fields on the car itself: read from there. a dealer's listing keeps its wheels, brakes, engine,
    // transmission, miles and its own row in `dealer`, not in specs: read from there, the brakes by the name the listing shows)
    const sc = x.sec ? SECV.get(x.id) : null, ok = !x.sec || (sc && sc.s === x.sec), d = ok && sc ? sc.d : x.sec ? {} : x, dl = x.dealer && typeof x.dealer === 'object' ? x.dealer : null, sp = dl || (x.specs && typeof x.specs === 'object' ? x.specs : {});
    const dbr = dl ? (dl.brake ? two(dl.brake) : dl.brakes === 's' ? 'red' : nm(dl.brakes)) : null;
    return { id: x.id, again: x.again || '', name: tx(x.name), vin: d.vin || '',   /* (id and again: the earlier entry's number in the file, see garageCsv) */ title: d.title || '', reg: d.reg_expires || '', locked: !ok, plate: x.plate || '', state: nm(x.state), sold: x.status === 'sold', pending: x.status === 'pending',   /* (a dealer's sale under way: "pending", which the import reads back) */ bought: x.bought || '', price: num(x.price),
      soldOn: x.sold_on || '', soldPub: x.sold_pub != null, soldFor: x.sold_pub != null ? num(x.sold_pub) : num(d.sold_for),   /* (a public sold price is in the clear: written even where the locked fields can't be opened) */ exterior: x.paint || x.paint_name ? pair(x.paint, x.paint_name) : '', interior: x.interior || x.interior_name ? pair(x.interior, x.interior_name) : '',   /* (a name with no color yet is written too) */ stripes: x.accent ? pair(x.accent, x.accent_name) : '',
      wheels: Array.isArray(sp.wheel) && Array.isArray(sp.wheel[0]) ? nm(sp.wheel[1]) || sp.wheel[0].join(' ') : two(sp.wheel), brakes: dl ? dbr : two(sp.brake), engine: tx(sp.engine), transmission: tx(sp.transmission), miles: num(sp.miles), custom: dl && Array.isArray(dl.x) ? dl.x[0] + ': ' + dl.x[1] + (hex6(dl.x[2]) ? ' ' + hex6(dl.x[2]) : '') : '',   /* (its color after the value, "bed: oak wood #e2973a") */ url: dl ? dl.url || '' : '', stock: dl ? dl.stock || '' : '',
      items: (x.items || []).map(i => ({ name: tx(i.name), price: num(i.price), date: i.date || '' })), ...csvMore(x, sp, dl) };
  });
}
// a garage with vehicles whose locked fields this device can't open asks first (garageLockedSheet): their vin, title number, registration and sold price would
// go into the file as "locked", and a file someone takes for a whole copy of their garage wasn't one. it was downloaded without a word. all: download without them
const garageLocked = vs => vs.filter(v => v.locked).length;
function garageExport(all){
  if (!S.g || !ME) return;
  const vs = garageVs(), n = garageLocked(vs);
  if (n && !all) return garageLockedSheet(n);
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([garageCsv(vs)], { type: 'text/csv;charset=utf-8' }));
  a.href = url; a.download = `${ME.username}-garage-${todayISO()}.csv`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
// (unlock: the password, or the recovery key where the password was changed since they were locked, then the download. a device that already has the key and still can't
// open some (locked with another key) is told so, and can only download without them)
function garageLockedSheet(n){
  const can = !!ME.dk && CRY.st !== 'open', of = n === 1 ? 'one vehicle' : n.toLocaleString('en-US') + ' vehicles';
  openSheet(`<div class="sheet-h">some details are locked</div>
    <p class="hint asktxt">${can ? `the vin, title number, registration and private sold price of ${of} are locked on this device. unlock them to put them in the file, or download it without them.` : `the vin, title number, registration and private sold price of ${of} can’t be opened on this device, so the file won’t have them.`}</p>
    ${can ? '<button class="primary" id="gunl">unlock</button><button class="secondary" id="gall">download without them</button>' : '<button class="primary" id="gall">download without them</button>'}`, b => {
    const go = () => { if (view === 'profile') render(); garageExport(); };
    if (can) b.querySelector('#gunl').onclick = () => CRY.st === 'lost' ? cryRecoverSheet('', go) : crySheet('unlock', go);
    b.querySelector('#gall').onclick = () => { closeSheet(); garageExport(true); };
  });
}
// what the download adds for each car so an import puts it back as it was: each color's own hex, stripes or accent (accent_kind), the stripes' trim,
// the plate's style by its chip's name ("hidden" for a hidden plate), the registration sticker's month, a dealer's unit
function csvMore(x, sp, dl){
  const nm = s => String(s == null ? '' : s).toLowerCase(), hx = a => Array.isArray(a) ? (Array.isArray(a[0]) ? a[0].map(nm).join(' ') : nm(a[0])) : '';
  const acc = x.accent ? (x.accent_name ? nm(x.accent_name) : nm(x.accent)) : '', isAcc = x.accent && x.accent_kind === 'accent', st = nm(x.state), ps = nm(x.plate_style);
  const look = ps === 'hidden' ? 'hidden' : ps && ps !== 'standard' ? ((PLATE_STYLES_ALL.find(y => y[0] === ps && styleFor(y, st)) || [])[1] || '') : '';
  const brk = dl ? (Array.isArray(dl.brake) ? dl.brake : null) : sp.brake;
  return { 'exterior hex': nm(x.paint) + (x.paint && hex6(x.paint2) ? ' ' + hex6(x.paint2) : ''), wrap: x.wrap ? nm(x.wrap_name) || nm(x.wrap) : '', 'wrap hex': nm(x.wrap), 'interior hex': nm(x.interior) + (x.interior && hex6(x.interior2) ? ' ' + hex6(x.interior2) : ''), stripes: isAcc ? '' : acc, 'stripes hex': isAcc ? '' : nm(x.accent), accent: isAcc ? acc : '', 'accent hex': isAcc ? nm(x.accent) : '',
    'stripe trim': x.trim ? nm(x.trim_name) || nm(x.trim) : '', 'stripe trim hex': nm(x.trim), 'wheels hex': hx(sp.wheel), 'brakes hex': hx(brk), 'plate style': look, 'registration sticker': x.reg_tag || '', unit: dl ? dl.unit || '' : unitFit(sp.unit, x.name) };   // (a person's numbered car has one too)
}
