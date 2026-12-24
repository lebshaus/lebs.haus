const VEH_FIELDS = { order: 'ord', name: 'name', vin: 'vin', title: 'title', plate: 'plate', state: 'state', paint: 'paint', paint2: 'paint2', paint_name: 'paint_name', accent: 'accent', accent_name: 'accent_name', accent_kind: 'accent_kind', trim: 'trim', trim_name: 'trim_name', wrap: 'wrap', wrap_name: 'wrap_name', interior: 'interior', interior2: 'interior2', interior_name: 'interior_name', plate_style: 'plate_style',
  sec: 'sec', reg_expires: 'reg_expires', reg_tag: 'reg_tag', price: 'price', bought: 'bought', status: 'status', sold_on: 'sold_on', sold_for: 'sold_for', sold_pub: 'sold_pub' };
// the most one account can hold: VEH_MAX vehicles, ITEM_MAX items on each. far over any real garage; they keep one account from filling the database
const VEH_MAX = 1000, ITEM_MAX = 1000;
// an account's items in all: a car's 1,000 times a garage's 1,000 cars let one account hold a million rows, and the nightly backup, made whole in the server's
// memory, would no longer fit in it, for every account on the site. one account's whole share of a backup now stays a few megabytes
const ITEMS_ALL = 10000;
const ADMIN_ADD_MAX = 300;   // (the most changes one request of the admin's "add from a csv" may hold: see /api/admin/garage)
const clip = (v, n = 200) => v == null ? null : String(v).slice(0, n);
const ID_RE = /^[A-Za-z0-9_-]{1,40}$/;   // what a new vehicle's or item's id may be (the app's own ids are letters and digits, the sample garage's have dashes). only checked when one is made: a record already there is found by its id as it is
// (and never a name every javascript object carries, "constructor" or "__proto__": a page that keeps its cards in a table by id would find the language's own value there)
const idOk = id => ID_RE.test(id) && !(id in Object.prototype);
const numOrNull = v => v === '' || v == null || isNaN(+v) ? null : +v;
// a price: never under zero, never past PRICE_MAX dollars (nine digits, the most the page's price boxes take), to the cent
const PRICE_MAX = 999999999;
const priceOrNull = v => { const n = numOrNull(v); return n == null || !isFinite(n) ? null : Math.round(Math.min(PRICE_MAX, Math.max(0, n)) * 100) / 100; };
// a date: yyyy-mm-dd, and a day the calendar has ("2024-13-45" and "2023-02-29" are refused)
const dateOrNull = v => { const s = typeof v === 'string' ? v : '', m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s); if (!m) return null; const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? s : null; };
const SEC_RE = /^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{22,2000}$/;   // (a locked blob: v1, a 12 byte iv, the locked bytes; all base64url)
const SEC_FIELDS = ['vin', 'title', 'reg_expires', 'sold_for'];
// reg_tag: a registration's month and year (2027-08), in the clear, only when the owner has turned on "show registration stickers": what the plate's own stickers
// show anyone who sees the car. the full expiry date stays locked (reg_expires, in sec)
const B64U = /^[A-Za-z0-9_-]+$/;
const dkOk = d => d && typeof d === 'object' && B64U.test(String(d.salt || '')) && String(d.salt).length === 22 && SEC_RE.test(String(d.wrapped || '')) && String(d.wrapped).length < 200 && (d.rec == null || (SEC_RE.test(String(d.rec)) && String(d.rec).length < 200)) && (d.recx == null || (SEC_RE.test(String(d.recx)) && String(d.recx).length < 200)) ? { salt: String(d.salt), wrapped: String(d.wrapped), rec: d.rec == null ? null : String(d.rec), recx: d.recx == null ? null : String(d.recx) } : null;   // (recx: the recovery key locked by the data key, so the profile can show it)
// an account and everything of it, for good (the admin's delete and a person's own): their garage, items, sign-ins, feedback, their place on a group invite
async function deleteUser(db, id) {
  const u = { id };
  await db.batch([
      ...USER_DELETES.map(f => f(db, u.id)),   // (a site's own tables)
      db.prepare('DELETE FROM items WHERE user_id = ?').bind(u.id),
      db.prepare('DELETE FROM views WHERE owner_id = ? OR visitor = ?').bind(u.id, 'u' + u.id),
      db.prepare('DELETE FROM view_totals WHERE owner_id = ?').bind(u.id),
      db.prepare('DELETE FROM vehicles WHERE user_id = ?').bind(u.id),
      db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(u.id),
      db.prepare('DELETE FROM logins WHERE user_id = ?').bind(u.id),
      db.prepare('DELETE FROM feedback WHERE user_id = ?').bind(u.id),
      db.prepare('DELETE FROM applied WHERE user_id = ?').bind(u.id),   //
      db.prepare('UPDATE plate_requests SET user_id = NULL WHERE user_id = ?').bind(u.id),   // (the request stays; it just loses its name)
      db.prepare('DELETE FROM invite_uses WHERE user_id = ?').bind(u.id),   // (frees their place on a group invite)
      // the personal invite code they made goes with them, and the record of who joined with it: left behind it kept working, and nothing in admin lists it
      db.prepare('DELETE FROM invite_uses WHERE code IN (SELECT code FROM invites WHERE made_by = ? AND personal = 1)').bind(u.id),
      db.prepare('DELETE FROM invites WHERE made_by = ? AND personal = 1').bind(u.id),
      db.prepare('DELETE FROM invites WHERE used_by = ?').bind(u.id),   // (the single-use invite they joined with: it held their account's id and the time, and can't be used again either way)
      db.prepare('DELETE FROM users WHERE id = ?').bind(u.id)]);
}
// a save's changes: who owns each car and item, and how many there are, read first in a few queries; then every write in one batch, in order, as one transaction.
// (it was three or four queries for each change, one after another: a hundred changes, as a reorder of a long garage sends, took hundreds of round trips, each change waiting
// on the last, and went past the 50 queries a worker may make on cloudflare's free plan, so the rest of the save failed)
// a change's fields, as its own plain keys. a json body can carry a key named "__proto__": copied with Object.assign it became the copy's prototype, and the
// fields nested in it were then found by `in` and missed by `delete`, so a vin sent that way got past the refusal below and was kept in the clear on a locked account
const ownFields = x => { const o = {}; if (x && typeof x === 'object' && !Array.isArray(x)) for (const k of Object.keys(x)) if (k !== '__proto__') o[k] = x[k]; return o; };
const inRows = async (db, sql, ids) => { const out = []; for (let i = 0; i < ids.length; i += 90) { const part = ids.slice(i, i + 90); if (part.length) out.push(...(await db.prepare(sql.replace('?*', part.map(() => '?').join(','))).bind(...part).all()).results); } return out; };   // (90 a query: d1 binds at most 100)
// again: a vehicle that came back to the garage it was sold from is an entry of its own, linked to the entry before it (vehicles.again: that entry's id). a link
// is set at the end of a save, after every other change in it (so the earlier entry may be added, or marked sold, in the same save), and only when it keeps to the rules:
// the earlier entry is in the same garage and sold, it isn't the vehicle itself, no other vehicle already comes after it, the link makes no loop (a chain is followed back
// through its earlier entries, 1,000 at most), and where both keep their vin in the clear, the two vins aren't two different whole ones. a locked vin can't be read here:
// it counts as none. a link that breaks a rule is left as it was and said in the answer (skipped.again), so the page shows the link the server kept
const AGAIN_SET = `UPDATE vehicles SET again = ?1, updated = ?4 WHERE id = ?2 AND user_id = ?3 AND ?1 <> ?2
  AND EXISTS (SELECT 1 FROM vehicles p WHERE p.id = ?1 AND p.user_id = ?3 AND p.status = 'sold' AND NOT (length(COALESCE(p.vin, '')) = 17 AND length(COALESCE(vehicles.vin, '')) = 17 AND upper(p.vin) <> upper(vehicles.vin)))
  AND NOT EXISTS (SELECT 1 FROM vehicles s WHERE s.user_id = ?3 AND s.again = ?1 AND s.id <> ?2)
  AND NOT EXISTS (WITH RECURSIVE up(id, n) AS (SELECT ?1, 0 UNION ALL SELECT v.again, up.n + 1 FROM vehicles v JOIN up ON v.id = up.id WHERE v.user_id = ?3 AND v.again IS NOT NULL AND up.n < 1000) SELECT 1 FROM up WHERE up.id = ?2)`;
async function applyOps(db, userId, ops, max = 100) {
  const urow = await db.prepare('SELECT dk_wrapped, dk_recx, kind FROM users WHERE id = ?').bind(userId).first() || {}, locked = !!urow.dk_wrapped, dlrAcct = isDealer(urow);
  // (an account with a data key never stores those four in the clear: an old copy of the app that still sends them has them dropped)
  ops = ops.slice(0, max).filter(o => o && typeof o === 'object' && clip(o.id, 40));
  // a change sent twice is saved once: each carries its page's mark (q), and the marks of the last day's saves are kept with the account (applied). two tabs
  // handing the sending over could both send the same changes (one tab's storage shows another's removals a moment late), and a save whose answer was lost is sent again
  const qOf = o => typeof o.q === 'string' && o.q && o.q.length <= 40 ? o.q : '';
  // skip counts what was left out (a full garage, a deleted id, and the rest below), for the page to say so: it took the whole save as done.
  // and the marks of what was left out (a change's q, from the page), so the page can say which
  const skip = { full: 0, gone: 0, again: 0, stale: 0, lock: 0, fullQ: [], goneQ: [], againQ: [], staleQ: [], lockQ: [] };
  const left = (k, o) => { skip[k]++; if (skip[k + 'Q'].length < 100) skip[k + 'Q'].push(typeof o.q === 'string' ? o.q.slice(0, 40) : ''); };
  // a change sent again whose sold price or locked fields were left out the first time (applied.refused: 'stale' or 'lock') is said to be left out again. its
  // first answer may never have come back, and taken as saved, its page showed a price made private that the server still had public, or a vin it never kept
  { const qs = [...new Set(ops.map(qOf).filter(Boolean))], seen = new Map(qs.length ? (await inRows(db, 'SELECT q, refused FROM applied WHERE user_id = ' + Number(userId) + ' AND q IN (?*)', qs)).map(r => [r.q, r.refused]) : []);
    if (seen.size) ops = ops.filter(o => { const q = qOf(o); if (!seen.has(q)) return true; const k = seen.get(q); if (k === 'stale' || k === 'lock') left(k, o); return false; }); }
  const vIds = [...new Set(ops.flatMap(o => o.kind === 'vehicle' ? [clip(o.id, 40)] : o.kind === 'item' && o.fields && o.fields.vehicle ? [clip(o.fields.vehicle, 40)] : []))];
  const iIds = [...new Set(ops.filter(o => o.kind === 'item').map(o => clip(o.id, 40)))];
  const vRows = await inRows(db, 'SELECT id, user_id, sold_pub, sec IS NOT NULL AS hs, specs, dealer FROM vehicles WHERE id IN (?*)', vIds), vOwn = new Map(vRows.map(r => [r.id, r.user_id]));
  // each vehicle's specs and listing details as saved, kept up with this save's own changes: a change is laid over them (over, below)
  const had = new Map(vRows.map(r => [r.id, { specs: r.specs, dealer: r.dealer }]));
  // each vehicle's public price and whether it has a locked blob, as the save goes, change by change. a vehicle not here yet starts with neither. only to
  // name why a price made public is left out (skipped.lock): what is written is checked by the writes themselves, below
  const sp = new Map(vRows.filter(r => r.user_id === userId).map(r => [r.id, { pub: r.sold_pub == null ? null : r.sold_pub, hs: !!r.hs }]));
  const iRows = await inRows(db, 'SELECT id, user_id, vehicle_id FROM items WHERE id IN (?*)', iIds), iOwn = new Map(iRows.map(r => [r.id, r.user_id])), iVeh = new Map(iRows.map(r => [r.id, r.vehicle_id]));   // (iVeh: an item's car, so deleting it makes room on that car in the same save)
  const iCount = new Map((await inRows(db, 'SELECT vehicle_id, COUNT(*) AS n FROM items WHERE vehicle_id IN (?*) GROUP BY vehicle_id', vIds)).map(r => [r.vehicle_id, r.n]));
  // a vehicle or item that was deleted can't be added back: a change from a device that hadn't heard of the delete (its saved copy still had the car) looked like a
  // new car, and brought it back with only the fields that change carried. its id is kept in gone when it's deleted, and an add with that id is skipped
  const fresh = [...vIds.filter(i => !vOwn.has(i)), ...iIds.filter(i => !iOwn.has(i))];
  const goneIds = new Set(fresh.length ? (await inRows(db, 'SELECT id FROM gone WHERE id IN (?*)', fresh)).map(r => r.id) : []);
  // vGone: this save's deletes of cars before the count is read. they run with the rest of the batch, after the count, so the count still has them: a full
  // garage's car deleted and another added in one save was refused (the vehicle side of what the item count got in the same save)
  let vCount = null, vGone = 0;   // (read only when a car is added)
  let iAll = null, iGone = 0;   // (the account's items in all, read only when an item is added; iGone: this save's own deleted items before then, as vGone)
  const w = [], links = [], checked = [], lockQ = new Set();   // (links: each one asked for, set after the rest of the save)   // (checked: each write of a sold price or locked fields, by its place in the batch)   // (lockQ: the marks of changes whose public price was left out, skipped.lock, kept with them in applied)
  for (const o of ops) {
    const id = clip(o.id, 40);
    if (o.kind === 'vehicle') {
      const own = vOwn.get(id);
      if (own != null && own !== userId) continue;
      // (a vehicle deleted: the entry after it, if one links to it, is linked to nothing, never to the one before it, and nothing else of it changes)
      if (o.op === 'del') { if (own != null) { w.push(db.prepare('DELETE FROM items WHERE vehicle_id = ? AND user_id = ?').bind(id, userId), db.prepare('UPDATE vehicles SET again = NULL, updated = ? WHERE user_id = ? AND again = ?').bind(now(), userId, id), db.prepare('DELETE FROM vehicles WHERE id = ? AND user_id = ?').bind(id, userId), goneAdd(db, id)); goneIds.add(id); vOwn.delete(id); sp.delete(id); { const n = iCount.get(id) || 0; if (iAll != null) iAll -= n; else iGone += n; for (const [ii, iv] of iVeh) if (iv === id) iOwn.delete(ii); } iCount.set(id, 0); if (vCount != null) vCount--; else vGone++; } continue; }
      const f = ownFields(o.fields), vals = {};
      if ('sec' in f && f.sec != null && !SEC_RE.test(String(f.sec))) delete f.sec;
      // the sold price is public (sold_pub) or private (locked in sec, or sold_for in the clear for an account with no key yet): one or the other.
      // a page that knows of public prices sends with each change the mark of the vehicle's last change to those it knows of (srev, '' for none: its own changes
      // still waiting count). what a change writes of the sold price, the locked blob or a clear sold price is written by a statement of its own, and only while that mark is
      // still the vehicle's: the write itself checks it, so two saves at once can't both pass (each read the vehicle first and wrote after, and the second wrote over what the
      // first had just made private). such a write leaves the change's own mark (its q), which the page's next change to that vehicle names: a change made after one that was
      // left out is left out too, whatever another device did meanwhile (a count went back to a number the server had reached another way), and a locked blob made from an
      // older copy never takes the place of a newer one (a price made public there, a vin changed). what is left out is said (skipped.stale) and the page shows the server's;
      // the change's other fields are written anyway. a change from a page that doesn't know of public prices (no mark) never sets one, and writes the locked blob or a clear
      // sold price only where the vehicle has no public price, since either could hold a second one
      const s0 = sp.get(id) || { pub: null, hs: false }, tagged = typeof o.srev === 'string', srev = tagged ? String(o.srev).slice(0, 60) : '', mark = qOf(o) || 's.' + crypto.randomUUID();
      if (!tagged) delete f.sold_pub;
      // (a price made public on a car with a locked blob only with the blob locked again in the same save: a device that can't open it can't know whether it holds a price)
      if (f.sold_pub != null && s0.pub == null && s0.hs && !('sec' in f)) { delete f.sold_pub; left('lock', o); if (qOf(o)) lockQ.add(qOf(o)); }
      if (dlrAcct) { delete f.vin; delete f.title; delete f.reg_expires; delete f.reg_tag; }   // (a dealer's car keeps no vin, title or registration: they're the dealer's own records, not a personal car's)
      if (locked || ('sec' in f && f.sec != null)) for (const k of SEC_FIELDS) delete f[k];
      if ('sec' in f && f.sec != null) for (const k of SEC_FIELDS) vals[VEH_FIELDS[k]] = null;   // (locked into sec: the clear copies go)
      for (const [k, col] of Object.entries(VEH_FIELDS)) if (k in f) {
        vals[col] = ['price', 'sold_for', 'sold_pub'].includes(k) ? priceOrNull(f[k]) : k === 'order' ? numOrNull(f[k]) : ['bought', 'reg_expires', 'sold_on'].includes(k) ? dateOrNull(f[k])
          : k === 'sec' ? (f[k] == null ? null : String(f[k])) : (k === 'paint' || k === 'interior' || k === 'accent' || k === 'trim' || k === 'wrap') ? (typeof f[k] === 'string' && /^#[0-9a-f]{3,8}$/i.test(f[k]) ? f[k] : null) : k === 'interior2' || k === 'paint2' ? (typeof f[k] === 'string' && /^#[0-9a-f]{6}$/i.test(f[k]) ? f[k].toLowerCase() : null) : k === 'reg_tag' ? (typeof f[k] === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(f[k]) ? f[k] : null) : k === 'status' ? (f[k] === 'sold' ? 'sold' : f[k] === 'pending' ? 'pending' : 'active') : k === 'accent_kind' ? (f[k] === 'accent' || f[k] === 'stripes' ? f[k] : null) : clip(f[k], k === 'paint_name' || k === 'accent_name' || k === 'interior_name' || k === 'wrap_name' ? 60 : 200);
      }
      if ('name' in vals && !vals.name) delete vals.name;
      // a public sold price only on a sold car, and never beside a private one: a vehicle no longer sold loses its public price, and a price made public takes the
      // place of a clear private one (a locked one leaves the blob, which the page locks again in the same save). the sold price, the locked blob and a clear sold
      // price (with the clear copies a locked blob takes the place of) are kept apart (sv), to be written under the check above. a vehicle no longer sold loses its public
      // price whatever else the change says, unchecked (taking a price off public view is never a conflict). its mark is set below (raw.sold_tag), never here: set
      // with the rest of the change, it was the change's own even where its locked fields had just been left out, so its page's next change passed the check
      const sv = {};
      for (const c of ['sold_pub', 'sold_for', 'sec', ...('sec' in vals ? ['vin', 'title', 'reg_expires'] : [])]) if (c in vals) { sv[c] = vals[c]; delete vals[c]; }
      const off = 'status' in vals && vals.status !== 'sold';
      if (off) { delete sv.sold_pub; vals.sold_pub = null; }
      if (sv.sold_pub != null) sv.sold_for = null;
      if (Object.keys(sv).length) sv.sold_tag = mark;
      // a locked blob names the key it was locked with (key: the account's copy of its recovery key, locked by that key). where the account has another key by now (a start
      // fresh on another device, after a change made offline or on a page left open) nothing could ever open it: it's left out, with the sold price that goes with it, and said
      // (skipped.stale). the rest of the change is written
      const deadKey = sv.sec != null && typeof o.key === 'string' && o.key !== urow.dk_recx;
      const spNow = () => sp.set(id, { pub: off ? null : 'sold_pub' in sv ? sv.sold_pub : s0.pub, hs: 'sec' in sv ? sv.sec != null : s0.hs });
      // (again sent empty takes the link off, at once: anything else but an id is left out. an id is set at the end of the save, under its rules)
      const ag = !('again' in f) ? undefined : f.again == null || f.again === '' ? null : typeof f.again === 'string' ? clip(f.again, 40) : undefined;
      if (ag === null) vals.again = null;   // (a name sent empty isn't a change: the column can't be empty, and the refusal took the whole save down with it)
      // an interior's second color (interior2, a two-tone interior's right half) is changed only by a save that names it: sent empty it is cleared, left out it
      // stays. it never outlives its interior: an interior taken off takes it too, and a save from a page that doesn't know of it (no interior2 at all) keeps it only
      // while the interior's own color and name are the ones saved. `raw`: a column set by an expression over the saved row, with its own values
      const raw = {};
      // a vehicle taken out of sold changes what its sold price is (a public one goes), so its mark moves: to this change's own only while the vehicle's mark is the
      // one the change names, or its own checked write above just made it so; else to a new one, so neither this page's next change (made after one left out) nor another
      // device's older copy passes the check. a vehicle that wasn't sold keeps its mark (an older page sends the status with every save: a save of an unsold car on one device
      // moved it, and turned away the next change of its locked fields made on another). the status read is the one from before this change (sql reads the row as it was)
      if (off && own != null) raw.sold_tag = tagged ? ["CASE WHEN status <> 'sold' THEN sold_tag WHEN COALESCE(sold_tag, '') IN (?, ?) THEN ? ELSE ? END", [srev, mark, mark, 's.' + crypto.randomUUID()]]
        : ["CASE WHEN status <> 'sold' THEN sold_tag ELSE ? END", [mark]];   // (a page from before public prices names no mark: its change is never one after another left out)
      if ('interior' in vals && vals.interior == null) vals.interior2 = null;
      // (the interior's name too: an older page making "black/red" into "black/white" on the same first color has changed the interior, and the red goes)
      else if (('interior' in vals || 'interior_name' in vals) && !('interior2' in f) && own != null) { const same = ['interior', 'interior_name'].filter(c => c in vals);
        raw.interior2 = ['CASE WHEN ' + same.map(c => c + ' IS ?').join(' AND ') + ' THEN interior2 ELSE NULL END', same.map(c => vals[c])]; }
      // a two-tone paint's second color (paint2, the bar's and the dot's bottom half) is kept by the same rules: changed only by a save that names it, gone with
      // its paint, and kept from a page that doesn't know of it only while the paint's color and name are the ones saved
      if ('paint' in vals && vals.paint == null) vals.paint2 = null;
      else if (('paint' in vals || 'paint_name' in vals) && !('paint2' in f) && own != null) { const same = ['paint', 'paint_name'].filter(c => c in vals);
        raw.paint2 = ['CASE WHEN ' + same.map(c => c + ' IS ?').join(' AND ') + ' THEN paint2 ELSE NULL END', same.map(c => vals[c])]; }
      // of the specs, and a dealer's listing details, a change names only the ones it changes, and the rest stay as they were saved. sent whole, an engine typed on a
      // page open since before another device changed the wheels took those back too
      const over = (k, clean) => { const h = had.get(id) || {}, x = f[k]; h[k] = clean(x && typeof x === 'object' ? Object.assign({}, jsonOf(h[k]), x) : x); had.set(id, h); return h[k]; };
      if ('dealer' in f) vals.dealer = dlrAcct ? over('dealer', vdealerIn) : null;   // (listing details: dealers only)
      // (a custom row's color is its third part. this page always sends three, the color or ''; a row of two is from a page that doesn't know of the color: where its
      // label and value are the saved ones, the saved color stays)
      if (vals.dealer && own != null && f.dealer && Array.isArray(f.dealer.x) && f.dealer.x.length === 2) { const nx = (jsonOf(vals.dealer) || {}).x;
        if (Array.isArray(nx)) { raw.dealer = ["CASE WHEN json_valid(dealer) AND json_extract(dealer, '$.x[0]') IS ? AND json_extract(dealer, '$.x[1]') IS ? AND json_extract(dealer, '$.x[2]') IS NOT NULL THEN json_set(?, '$.x[#]', json_extract(dealer, '$.x[2]')) ELSE ? END", [nx[0], nx[1], vals.dealer, vals.dealer]]; delete vals.dealer; } }
      // (wheels, brakes, transmission and engine: anyone's car. and a build number: specs with no unit at all are from a page that doesn't know of it, and the saved one
      // stays, also where that page has emptied every spec it knows, which comes as no specs)
      if ('specs' in f) { if (!f.specs) f.specs = { transmission: '', engine: '', wheel: null, brake: null }; vals.specs = over('specs', vspecsIn); }
      if (own == null) {
        if (goneIds.has(id)) { left('gone', o); continue; }   // (any change to it, a name or not)
        if (!vals.name || !idOk(id)) continue;
        if (vCount == null) vCount = (await db.prepare('SELECT COUNT(*) AS n FROM vehicles WHERE user_id = ?').bind(userId).first()).n - vGone;
        if (vCount >= VEH_MAX) { left('full', o); continue; }
        if (deadKey) { for (const c of Object.keys(sv)) delete sv[c]; left('stale', o); }
        Object.assign(vals, sv); if (vals.status !== 'sold' && vals.sold_pub != null) vals.sold_pub = null;   // (a new vehicle: nothing to check. its status is 'active' unless the change says)
        const cols = ['id', 'user_id', 'updated', ...Object.keys(vals)];
        w.push(db.prepare(`INSERT INTO vehicles (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`).bind(id, userId, now(), ...Object.values(vals)));
        vOwn.set(id, userId); vCount++; spNow();
      } else {
        // the checked part first, so the mark it checks is the one from before this change. a price made public also needs, at that moment, the vehicle sold (or made
        // sold by this change) and either already public or with no locked blob, unless the blob comes locked again with it (the check of skipped.lock, made by the write too)
        const sk = Object.keys(sv);
        if (sk.length) {
          let cond = tagged ? "COALESCE(sold_tag, '') = ?" : 'sold_pub IS NULL';
          if (deadKey) cond += ' AND 0';
          if (sv.sold_pub != null) { if (!('status' in vals)) cond += " AND status = 'sold'"; if (!('sec' in sv)) cond += ' AND (sold_pub IS NOT NULL OR sec IS NULL)'; }
          // (its refusal, kept with the change's mark: the same check, read just before the write, in the same transaction. a change sent again is told it again)
          if (qOf(o)) w.push(db.prepare(`INSERT OR IGNORE INTO applied (q, user_id, t, refused) SELECT ?, ?, ?, 'stale' WHERE NOT EXISTS (SELECT 1 FROM vehicles WHERE id = ? AND user_id = ? AND ${cond})`).bind(qOf(o), userId, now(), id, userId, ...(tagged ? [srev] : [])));
          w.push(db.prepare(`UPDATE vehicles SET ${sk.map(c => c + ' = ?').join(', ')}, updated = ? WHERE id = ? AND user_id = ? AND ${cond}`).bind(...sk.map(c => sv[c]), now(), id, userId, ...(tagged ? [srev] : [])));
          checked.push([w.length - 1, o]);
        }
        if (Object.keys(vals).length || Object.keys(raw).length)
          w.push(db.prepare(`UPDATE vehicles SET ${[...Object.keys(vals).map(c => c + ' = ?'), ...Object.entries(raw).map(([c, x]) => c + ' = ' + x[0])].join(', ')}, updated = ? WHERE id = ? AND user_id = ?`).bind(...Object.values(vals), ...Object.values(raw).flatMap(x => x[1]), now(), id, userId));
        spNow();
      }
      if (typeof ag === 'string') links.push([id, ag, o]);
    } else if (o.kind === 'item') {
      const own = iOwn.get(id);
      if (own != null && own !== userId) continue;
      if (o.op === 'del') { if (own != null) { w.push(db.prepare('DELETE FROM items WHERE id = ? AND user_id = ?').bind(id, userId), goneAdd(db, id)); iOwn.delete(id); goneIds.add(id); const pv = iVeh.get(id); if (iCount.has(pv)) iCount.set(pv, Math.max(0, iCount.get(pv) - 1)); if (iAll != null) iAll--; else iGone++; } continue; }
      const f = ownFields(o.fields);
      if (own == null) {
        const vid = clip(f.vehicle, 40);
        if (goneIds.has(id) || goneIds.has(vid)) { left('gone', o); continue; }   // (the item deleted, or its car)
        if (vOwn.get(vid) !== userId || !f.name || !idOk(id)) continue;
        if ((iCount.get(vid) || 0) >= ITEM_MAX) { left('full', o); continue; }
        if (iAll == null) iAll = (await db.prepare('SELECT COUNT(*) AS n FROM items WHERE user_id = ?').bind(userId).first()).n - iGone;
        if (iAll >= ITEMS_ALL) { left('full', o); continue; }
        w.push(db.prepare('INSERT INTO items (id, vehicle_id, user_id, name, price, date, updated) VALUES (?, ?, ?, ?, ?, ?, ?)')
          .bind(id, vid, userId, clip(f.name), priceOrNull(f.price), dateOrNull(f.date), now()));
        iOwn.set(id, userId); iVeh.set(id, vid); iCount.set(vid, (iCount.get(vid) || 0) + 1); iAll++;
      } else {
        // (ord: the item's place among the ones with its date. whatever the edit doesn't send is left as it was, the price too: sent empty, it's taken off)
        w.push(db.prepare('UPDATE items SET name = COALESCE(?, name), price = CASE WHEN ? THEN ? ELSE price END, date = COALESCE(?, date), ord = COALESCE(?, ord), updated = ? WHERE id = ? AND user_id = ?')
          .bind(f.name ? clip(f.name) : null, 'price' in f ? 1 : 0, priceOrNull(f.price), dateOrNull(f.date), Number.isInteger(f.ord) && f.ord >= 0 && f.ord < 100000 ? f.ord : null, now(), id, userId));
      }
    }
  }
  const linkAt = links.map(([id, prev, o]) => { w.push(db.prepare(AGAIN_SET).bind(prev, id, userId, now())); return [w.length - 1, o]; });
  { const qs = [...new Set(ops.map(qOf).filter(Boolean))], t = now();   // (in the same batch as the changes: kept only when they are)
    // (25 a statement: four values each, and d1 binds at most 100 to one statement. at 30, a save of more than 25 changes failed whole)
    for (let i = 0; i < qs.length; i += 25) { const part = qs.slice(i, i + 25); w.push(db.prepare('INSERT OR IGNORE INTO applied (q, user_id, t, refused) VALUES ' + part.map(() => '(?, ?, ?, ?)').join(', ')).bind(...part.flatMap(q => [q, userId, t, lockQ.has(q) ? 'lock' : null]))); } }
  const done = w.length ? await db.batch(w) : [];
  for (const [i, o] of linkAt) if (!(done[i] && done[i].meta && done[i].meta.changes)) left('again', o);   // (a link the rules refused: the save took everything else)
  for (const [i, o] of checked) if (!(done[i] && done[i].meta && done[i].meta.changes)) left('stale', o);   // (a sold price or locked fields whose check failed: the rest of the change is kept)
  return skip;
}
const goneAdd = (db, id) => db.prepare('INSERT OR IGNORE INTO gone (id, t) VALUES (?, ?)').bind(id, now());

