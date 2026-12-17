// the tables are made sure of once per running copy of the server, on its first request. this used to be some 35 trips to the database one after another
// (the tables, then each added column looked up on its own, then the kept names), which a freshly started copy paid in full: seconds, on a site quiet
// enough that most requests meet a fresh copy. now it is one trip: the tables, every table's columns and the kept names together, and a second only
// when a column is really missing
async function ensureSchema(db) {
  if (schemaReady) return;
  // the names this copy keeps (none unless the code adds some) are reserved, and show in admin's names list
  const names = [...SITE_NAMES, ...KEPT_NAMES].map(n => db.prepare("INSERT OR IGNORE INTO names (name, kind) VALUES (?, 'reserved')").bind(n));
  const tables = [...new Set(ADDED.map(a => a[0]))];
  let seed = null;   // (@dude: whether it has been seeded, and whether an account has the name; read with the tables)
  try {
    const res = await db.batch([...SCHEMA.map(s => db.prepare(s)), ...tables.map(t => db.prepare(`PRAGMA table_info(${t})`)), ...names, db.prepare(SEED_ASK)]);
    seed = ((res[res.length - 1] || {}).results || [])[0] || null;
    const have = {}; tables.forEach((t, i) => { have[t] = ((res[SCHEMA.length + i] || {}).results || []).map(r => r.name); });
    const seen = new Set(), add = ADDED.filter(([t, c]) => { const k = t + '.' + c; if (seen.has(k) || have[t].includes(c)) return false; seen.add(k); return true; });
    if (add.length) await db.batch(add.map(([t, c, type]) => db.prepare(`ALTER TABLE ${t} ADD COLUMN ${c} ${type}`)));
  } catch (e) {
    // (anything unexpected, say two fresh copies adding the same column at once: the old way, one step at a time, each column checked just before it's added)
    await db.batch(SCHEMA.map(s => db.prepare(s)));
    for (const [t, c, type] of ADDED) {
      const cols = (await db.prepare(`PRAGMA table_info(${t})`).all()).results.map(r => r.name);
      if (!cols.includes(c)) await db.prepare(`ALTER TABLE ${t} ADD COLUMN ${c} ${type}`).run();
    }
    await db.batch(names);
  }
  await seedDude(db, seed).catch(() => {});   // (never in the way of the site: a seed that failed is tried again by the next fresh copy)
  schemaReady = true;
}
// none are kept by default: a name is reserved from admin's names card
const OWN_PAGES = {};   // pages a site adds of its own: their address → [the page's file in public/, without .html, and its tab's title] (filled in by a site's private file)
const SITE_NAMES = [];   // names kept for the site's own profiles (search lists them only on their exact name; admin's names list shows them as reserved)
const KEPT_NAMES = [];   // names kept too, as reserved: only the admin, or an invite that holds the name, can sign up with one. search treats them like anyone's
// @dude, the garage every copy of the site starts with: made once per database (settings 'dude_seeded'), so an admin who deletes the account doesn't get it back.
// where an account already has the name, nothing is changed and it only counts as seeded. nobody can log in to it: no password hashes to its pw_hash
// (hashPw gives 64 characters, and same() refuses any other length). its ids have a dash, which the app's own ids (newId) never do
const SEED_ASK = "SELECT (SELECT v FROM settings WHERE k = 'dude_seeded') AS seeded, (SELECT id FROM users WHERE username = 'dude') AS id";
async function seedDude(db, seed) {
  if (!seed) seed = await db.prepare(SEED_ASK).first();   // (the tables were made the old way, one step at a time: asked on its own)
  if (!seed || seed.seeded) return;
  const mark = db.prepare("INSERT OR IGNORE INTO settings (k, v) VALUES ('dude_seeded', ?)").bind(String(now()));
  if (seed.id) { await mark.run(); return; }
  // (a profile color is one person's alone: #a88 unless someone, or an unused invite, already has it)
  const taken = await db.prepare("SELECT (SELECT 1 FROM users WHERE color = '#a88') AS u, (SELECT 1 FROM invites WHERE color = '#a88' AND used_by IS NULL) AS i").first();
  const color = taken && (taken.u || taken.i) ? await randomColor(db) : '#a88', t = now(), uid = "(SELECT id FROM users WHERE username = 'dude')";
  const item = (id, name, date, ord) => db.prepare(`INSERT OR IGNORE INTO items (id, vehicle_id, user_id, name, price, date, updated, ord) VALUES (?, 'dude-torino', ${uid}, ?, NULL, ?, ?, ?)`).bind(id, name, date, t, ord);
  await db.batch([
    db.prepare("INSERT OR IGNORE INTO users (username, pw_hash, pw_salt, role, color, private, hide_prices, hide_items, hide_plates, hide_owned, hide_sold, verified, created) VALUES ('dude', '-', '00', 'user', ?, 0, 0, 0, 0, 0, 0, 0, ?)").bind(color, t),
    db.prepare(`INSERT OR IGNORE INTO vehicles (id, user_id, ord, name, plate, state, paint, plate_style, reg_tag, price, bought, status, updated) VALUES ('dude-torino', ${uid}, 1, '1973 ford gran torino', '376 PCE', 'california', '#dbd0a4', 'cablue', '1990-09', NULL, '1990-08-05', 'active', ?)`).bind(t),
    item('dude-item-1', 'tape deck', '1990-08-05', 1), item('dude-item-2', 'creedence tapes', '1990-08-05', 2), item('dude-item-3', 'briefcase', '1990-08-09', 3), mark]);
}

