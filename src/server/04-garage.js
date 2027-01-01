/* ---------- garage ---------- */
async function garageOf(db, userId, opts) {
  const vs = (await db.prepare('SELECT * FROM vehicles WHERE user_id = ? ORDER BY COALESCE(ord, 1e9), name, id').bind(userId).all()).results;   // (id: the last word between two alike in place and name, which sql otherwise leaves open)
  // the items are read only when they'll be shown, and sorted into one list per vehicle in a single pass (they were filtered out of the whole list once per vehicle: vehicles x items steps)
  const its = opts.hideItems ? [] : (await db.prepare('SELECT * FROM items WHERE user_id = ? ORDER BY date, COALESCE(ord, 1000000000), id').bind(userId).all()).results;
  const byVeh = new Map();
  for (const i of its) { const a = byVeh.get(i.vehicle_id); if (a) a.push(i); else byVeh.set(i.vehicle_id, [i]); }
  // anyone but the owner gets a stand-in for each id: whose garage it is and the vehicle's place in the list, then the item's place on its vehicle. a real id
  // carries the moment it was made (the page's newId), so it told every visitor when a car or an item was added, whatever "hide time owned" said. the stand-ins stay the
  // same while the garage does (a page showing a saved copy compares it with a new one), and differ from garage to garage (a page keeps its open cards by id)
  const n4 = n => String(n + 1).padStart(4, '0'), alias = n => (opts.tag || 'x') + '-' + n4(n);
  const shown = vs.filter(v => opts.owner || (!opts.hideSold && !opts.noSold) || v.status !== 'sold').filter(v => opts.owner || !opts.dealer || v.status === 'sold' || !dealerNeeds(v).length);   // sold vehicles: the owner, or others when 'hide sold vehicles' is off
  const at = new Map(shown.map((v, n) => [v.id, n]));   // (each shown vehicle's place: a link to an earlier entry is given only where that entry is shown too)
  return shown.map((v, n) => {
    const o = { id: v.id, order: v.ord, name: v.name, plate: v.plate, state: v.state, paint: v.paint, paint2: v.paint && v.paint2 ? v.paint2 : null, paint_name: v.paint_name, accent: v.accent, accent_name: v.accent_name, accent_kind: v.accent_kind || null, trim: v.trim || null, trim_name: v.trim_name || null, wrap: v.wrap || null, wrap_name: v.wrap_name || null, interior: v.interior, interior2: v.interior && v.interior2 ? v.interior2 : null, interior_name: v.interior_name, plate_style: v.plate_style, reg_tag: v.reg_tag || null,
      bought: v.bought, status: v.status, price: v.price };
    if (v.specs && jsonOf(v.specs)) { o.specs = jsonOf(v.specs); o.specs.miles = null; }   // (wheels, brakes and transmission, where the owner has filled any in: shown to anyone who can see the car. never miles: a dealer's alone)
    if (opts.dealer && !opts.owner && v.status === 'pending') o.price = null;   // (a dealer's pending sale: its card says "pending" where the price was)
    if (opts.dealer) { o.dealer = vdealerOut(v); if (!opts.owner) delete o.dealer.stock;   /* (the dealer's own reference: no card shows it) */ if (opts.phone) o.dealer.phone = opts.phone; if (opts.owner) o.dealer.needs = v.status === 'sold' ? [] : dealerNeeds(v); }   // (a dealer's car: its listing details, drawn as a listing card)
    if (opts.owner) Object.assign(o, { vin: v.vin, title: v.title, reg_expires: v.reg_expires, sold_on: v.sold_on, sold_for: v.sold_for, sold_pub: v.sold_pub == null ? null : v.sold_pub, sold_tag: v.sold_tag || '', sec: v.sec });   // (vin, title, reg_expires and sold_for are null once locked into sec; they only still hold a value for an account that hasn't locked them yet)
    // others see when it sold, and its sold price only where its owner made it public (sold_pub): never a private one (sold_for, or inside sec). a garage's "hide
    // prices" hides purchase and item prices, not a price made public car by car; "hide time owned" takes the date, not the price (below)
    else if (v.status === 'sold') { o.sold_on = v.sold_on; if (v.sold_pub != null) o.sold_pub = v.sold_pub; }
    o.items = opts.hideItems ? [] : (byVeh.get(v.id) || []).map((i, k) => ({ id: opts.owner ? i.id : alias(n) + '-' + n4(k), name: i.name, date: i.date, price: i.price, ord: i.ord }));
    if (!opts.owner) o.id = alias(n);
    // again: the earlier entry of the same vehicle, by its id (a visitor's stand-in for it), only when that entry is shown in this same answer. one that isn't
    // (a sold car where sold cars are hidden, a dealer's listing not yet shown) isn't named, so a link never tells anyone it is there
    o.again = v.again && at.has(v.again) ? (opts.owner ? v.again : alias(at.get(v.again))) : null;
    if (opts.hidePrices) { delete o.price; o.items.forEach(i => delete i.price); }
    if (opts.hidePlates) { delete o.plate; delete o.state; delete o.plate_style; delete o.reg_tag; }
    if (opts.hideOwned) { delete o.bought; delete o.sold_on; if (!opts.dealer) o.items.forEach(i => delete i.date); }   // (a dealer's items keep their dates: a listing's service history is part of the sale, and its purchase date stays hidden)   // time owned hidden: no purchase or item dates either (they'd give it away); items keep their order
    return o;
  });
}
// search's numbers for a list of public accounts in two reads, however many accounts: each one's count of current vehicles and, where its prices show, their total
// in cents (prices and items; 0 unless more than half of those vehicles have a purchase price, as on the garage's own page: allIn). the rules are garageOf's for a visitor (never a sold car; a dealer's car only once it has what a listing needs; no items where they're
// hidden). a read per account was two queries each: a full list of 20 came to the 50 queries one request may make on the free plan
async function garageSums(db, users) {
  const out = new Map(users.map(u => [u.id, { vehicles: 0, priced: 0, cents: 0 }])); if (!users.length) return out;
  const marks = a => a.map(() => '?').join(','), ids = users.map(u => u.id), by = new Map(users.map(u => [u.id, u])), kept = new Set();
  const vs = (await db.prepare(`SELECT * FROM vehicles WHERE user_id IN (${marks(ids)})`).bind(...ids).all()).results;
  for (const v of vs) { const u = by.get(v.user_id); if (v.status === 'sold' || (isDealer(u) && dealerNeeds(v).length)) continue;
    const o = out.get(v.user_id); o.vehicles++; if (v.price > 0) o.priced++; o.cents += Math.round((v.price || 0) * 100); kept.add(v.id); }
  for (const o of out.values()) if (o.priced * 2 <= o.vehicles) o.cents = 0;
  const want = users.filter(u => !u.hide_prices && !u.hide_items && !isDealer(u) && out.get(u.id).cents).map(u => u.id);   // (items only count toward a total that will be shown)
  if (want.length) for (const i of (await db.prepare(`SELECT vehicle_id, user_id, price FROM items WHERE user_id IN (${marks(want)})`).bind(...want).all()).results)
    if (kept.has(i.vehicle_id)) out.get(i.user_id).cents += Math.round((i.price || 0) * 100);
  return out;
}
