const VEH_FIELDS = { order: 'ord', name: 'name', vin: 'vin', title: 'title', plate: 'plate', state: 'state', paint: 'paint', paint_name: 'paint_name', accent: 'accent', accent_name: 'accent_name', accent_kind: 'accent_kind', trim: 'trim', trim_name: 'trim_name', wrap: 'wrap', wrap_name: 'wrap_name', interior: 'interior', interior_name: 'interior_name', plate_style: 'plate_style',
  sec: 'sec', reg_expires: 'reg_expires', reg_tag: 'reg_tag', price: 'price', bought: 'bought', status: 'status', sold_on: 'sold_on', sold_for: 'sold_for' };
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
async function applyOps(db, userId, ops, max = 100) {
  const urow = await db.prepare('SELECT dk_wrapped, kind FROM users WHERE id = ?').bind(userId).first() || {}, locked = !!urow.dk_wrapped, dlrAcct = isDealer(urow);
  const dcol = [], dlrF = new Map();   // (a dealer's cars' named colors, for the site's lists: dcolorsAdd)   // (an account with a data key never stores those four in the clear: an old copy of the app that still sends them has them dropped)
  ops = ops.slice(0, max).filter(o => o && typeof o === 'object' && clip(o.id, 40));
  // a change sent twice is saved once: each carries its page's mark (q), and the marks of the last day's saves are kept with the account (applied). two tabs
  // handing the sending over could both send the same changes (one tab's storage shows another's removals a moment late), and a save whose answer was lost is sent again
  const qOf = o => typeof o.q === 'string' && o.q && o.q.length <= 40 ? o.q : '';
  { const qs = [...new Set(ops.map(qOf).filter(Boolean))], seen = new Set(qs.length ? (await inRows(db, 'SELECT q FROM applied WHERE user_id = ' + Number(userId) + ' AND q IN (?*)', qs)).map(r => r.q) : []);
    if (seen.size) ops = ops.filter(o => !seen.has(qOf(o))); }
  const vIds = [...new Set(ops.flatMap(o => o.kind === 'vehicle' ? [clip(o.id, 40)] : o.kind === 'item' && o.fields && o.fields.vehicle ? [clip(o.fields.vehicle, 40)] : []))];
  const iIds = [...new Set(ops.filter(o => o.kind === 'item').map(o => clip(o.id, 40)))];
  const vOwn = new Map((await inRows(db, 'SELECT id, user_id FROM vehicles WHERE id IN (?*)', vIds)).map(r => [r.id, r.user_id]));
  const iRows = await inRows(db, 'SELECT id, user_id, vehicle_id FROM items WHERE id IN (?*)', iIds), iOwn = new Map(iRows.map(r => [r.id, r.user_id])), iVeh = new Map(iRows.map(r => [r.id, r.vehicle_id]));   // (iVeh: an item's car, so deleting it makes room on that car in the same save)
  const iCount = new Map((await inRows(db, 'SELECT vehicle_id, COUNT(*) AS n FROM items WHERE vehicle_id IN (?*) GROUP BY vehicle_id', vIds)).map(r => [r.vehicle_id, r.n]));
  // a vehicle or item that was deleted can't be added back: a change from a device that hadn't heard of the delete (its saved copy still had the car) looked like a
  // new car, and brought it back with only the fields that change carried. its id is kept in gone when it's deleted, and an add with that id is skipped. skip counts what was
  // left out (a full garage or a deleted id), for the page to say so: it took the whole save as done
  const fresh = [...vIds.filter(i => !vOwn.has(i)), ...iIds.filter(i => !iOwn.has(i))];
  const goneIds = new Set(fresh.length ? (await inRows(db, 'SELECT id FROM gone WHERE id IN (?*)', fresh)).map(r => r.id) : []), skip = { full: 0, gone: 0, fullQ: [], goneQ: [] };
  // and the marks of what was left out (a change's q, from the page), so the page can say which
  const left = (k, o) => { skip[k]++; if (skip[k + 'Q'].length < 100) skip[k + 'Q'].push(typeof o.q === 'string' ? o.q.slice(0, 40) : ''); };
  // vGone: this save's deletes of cars before the count is read. they run with the rest of the batch, after the count, so the count still has them: a full
  // garage's car deleted and another added in one save was refused (the vehicle side of what the item count got in the same save)
  let vCount = null, vGone = 0;   // (read only when a car is added)
  let iAll = null, iGone = 0;   // (the account's items in all, read only when an item is added; iGone: this save's own deleted items before then, as vGone)
  const w = [];
  for (const o of ops) {
    const id = clip(o.id, 40);
    if (o.kind === 'vehicle') {
      const own = vOwn.get(id);
      if (own != null && own !== userId) continue;
      if (o.op === 'del') { if (own != null) { w.push(db.prepare('DELETE FROM items WHERE vehicle_id = ? AND user_id = ?').bind(id, userId), db.prepare('DELETE FROM vehicles WHERE id = ? AND user_id = ?').bind(id, userId), goneAdd(db, id)); goneIds.add(id); vOwn.delete(id); { const n = iCount.get(id) || 0; if (iAll != null) iAll -= n; else iGone += n; for (const [ii, iv] of iVeh) if (iv === id) iOwn.delete(ii); } iCount.set(id, 0); if (vCount != null) vCount--; else vGone++; dlrF.delete(id); } continue; }
      const f = ownFields(o.fields), vals = {};
      if ('sec' in f && f.sec != null && !SEC_RE.test(String(f.sec))) delete f.sec;
      if (dlrAcct) { delete f.vin; delete f.title; delete f.reg_expires; delete f.reg_tag; }   // (a dealer's car keeps no vin, title or registration: they're the dealer's own records, not a personal car's)
      if (locked || ('sec' in f && f.sec != null)) for (const k of SEC_FIELDS) delete f[k];
      if ('sec' in f && f.sec != null) for (const k of SEC_FIELDS) vals[VEH_FIELDS[k]] = null;   // (locked into sec: the clear copies go)
      for (const [k, col] of Object.entries(VEH_FIELDS)) if (k in f) {
        vals[col] = ['price', 'sold_for'].includes(k) ? priceOrNull(f[k]) : k === 'order' ? numOrNull(f[k]) : ['bought', 'reg_expires', 'sold_on'].includes(k) ? dateOrNull(f[k])
          : k === 'sec' ? (f[k] == null ? null : String(f[k])) : (k === 'paint' || k === 'interior' || k === 'accent' || k === 'trim' || k === 'wrap') ? (typeof f[k] === 'string' && /^#[0-9a-f]{3,8}$/i.test(f[k]) ? f[k] : null) : k === 'reg_tag' ? (typeof f[k] === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(f[k]) ? f[k] : null) : k === 'status' ? (f[k] === 'sold' ? 'sold' : f[k] === 'pending' ? 'pending' : 'active') : k === 'accent_kind' ? (f[k] === 'accent' || f[k] === 'stripes' ? f[k] : null) : clip(f[k], k === 'paint_name' || k === 'accent_name' || k === 'interior_name' || k === 'wrap_name' ? 60 : 200);
      }
      if ('name' in vals && !vals.name) delete vals.name;   // (a name sent empty isn't a change: the column can't be empty, and the refusal took the whole save down with it)
      if ('dealer' in f) vals.dealer = dlrAcct ? vdealerIn(f.dealer) : null;   // (listing details: dealers only)
      if ('specs' in f) vals.specs = vspecsIn(f.specs);   // (wheels, brakes, transmission and miles: anyone's car)
      if (own == null) {
        if (goneIds.has(id)) { left('gone', o); continue; }   // (any change to it, a name or not)
        if (!vals.name || !idOk(id)) continue;
        if (vCount == null) vCount = (await db.prepare('SELECT COUNT(*) AS n FROM vehicles WHERE user_id = ?').bind(userId).first()).n - vGone;
        if (vCount >= VEH_MAX) { left('full', o); continue; }
        const cols = ['id', 'user_id', 'updated', ...Object.keys(vals)];
        w.push(db.prepare(`INSERT INTO vehicles (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`).bind(id, userId, now(), ...Object.values(vals)));
        vOwn.set(id, userId); vCount++;
      } else if (Object.keys(vals).length) {
        w.push(db.prepare(`UPDATE vehicles SET ${Object.keys(vals).map(c => c + ' = ?').join(', ')}, updated = ? WHERE id = ? AND user_id = ?`).bind(...Object.values(vals), now(), id, userId));
      }
      if (dlrAcct) dlrF.set(id, Object.assign(dlrF.get(id) || {}, f));   // (its colors are read once the batch has saved it, below)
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
        // (ord: the item's place among the ones with its date; left as it was when the edit doesn't send one)
        w.push(db.prepare('UPDATE items SET name = COALESCE(?, name), price = ?, date = COALESCE(?, date), ord = COALESCE(?, ord), updated = ? WHERE id = ? AND user_id = ?')
          .bind(f.name ? clip(f.name) : null, priceOrNull(f.price), dateOrNull(f.date), Number.isInteger(f.ord) && f.ord >= 0 && f.ord < 100000 ? f.ord : null, now(), id, userId));
      }
    }
  }
  { const qs = [...new Set(ops.map(qOf).filter(Boolean))], t = now();   // (in the same batch as the changes: kept only when they are)
    for (let i = 0; i < qs.length; i += 30) { const part = qs.slice(i, i + 30); w.push(db.prepare('INSERT OR IGNORE INTO applied (q, user_id, t) VALUES ' + part.map(() => '(?, ?, ?)').join(', ')).bind(...part.flatMap(q => [q, userId, t]))); } }
  if (w.length) await db.batch(w);
  if (dlrF.size) for (const v of await inRows(db, 'SELECT id, name, paint, paint_name, accent, accent_name, trim, trim_name, interior, interior_name, dealer FROM vehicles WHERE user_id = ' + Number(userId) + ' AND id IN (?*)', [...dlrF.keys()])) dcol.push(dcolorRows(v, dlrF.get(v.id)));
  await dcolorsAdd(db, dcol);
  return skip;
}
const goneAdd = (db, id) => db.prepare('INSERT OR IGNORE INTO gone (id, t) VALUES (?, ?)').bind(id, now());

