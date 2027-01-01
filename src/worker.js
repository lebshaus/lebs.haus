const SITE_ID = {"name":"life.sand","contact":"you@example.com","house":false,"beta":false,"lowercase":true,"description":"","signin":"","source":"https://github.com/lebshaus/lebs.haus"};   // (made by tools/build.js from site.json)
// LATER: set by the entry for each request. hands a promise to the platform to finish after the answer has been sent (null where there's no way to: then the work is waited for)
let LATER = null;
// the site's settings before the admin changes any (a new copy of the site): smooth card open on, shadows and the rest off
const SITE_DEF = {shadows: false, bg: '#f6f5f3'};   // (the light background too: one of BG_OPTS)
const BG_OPTS = ['#f8f8f8', '#f6f5f3', '#f4f2ee'];
// the site's server (Cloudflare Worker + D1 database bound as DB).
// Files in ./public are served as-is; /api/* lands here.
//
// roles: visitor (not logged in) · user (invited) · admin (the site's owner)
// always private, enforced here: VIN + title (owner only).

// The admin code is stored only as a SHA-256 hash in a Worker secret (ADMIN_CODE_SHA256).
// Set it with: wrangler secret put ADMIN_CODE_SHA256
// (or put ADMIN_CODE_SHA256=<hex> in .dev.vars for local development).
// There is no hardcoded fallback — the site will refuse admin invite codes until the secret is set.
const adminHash = env => env.ADMIN_CODE_SHA256;

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE NOT NULL, pw_hash TEXT NOT NULL, pw_salt TEXT NOT NULL,
     role TEXT NOT NULL DEFAULT 'user', color TEXT UNIQUE NOT NULL, private INTEGER NOT NULL DEFAULT 0, hide_prices INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, created INTEGER NOT NULL, last_seen INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS invites (code TEXT PRIMARY KEY, created INTEGER NOT NULL, reserved_name TEXT, used_by INTEGER, used_at INTEGER)`,
  // group invites (invites.max_uses set): one link for up to that many people; who signed up with it, one row each
  `CREATE TABLE IF NOT EXISTS invite_uses (code TEXT NOT NULL, user_id INTEGER NOT NULL, used_at INTEGER NOT NULL, PRIMARY KEY (code, user_id))`,
  `CREATE TABLE IF NOT EXISTS names (name TEXT PRIMARY KEY, kind TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS vehicles (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, ord REAL, name TEXT NOT NULL, vin TEXT, title TEXT, plate TEXT, state TEXT,
     paint TEXT, plate_style TEXT, reg_expires TEXT, price REAL, bought TEXT, status TEXT NOT NULL DEFAULT 'active', sold_for REAL, updated INTEGER)`,
  `CREATE TABLE IF NOT EXISTS items (id TEXT PRIMARY KEY, vehicle_id TEXT NOT NULL, user_id INTEGER NOT NULL, name TEXT NOT NULL, price REAL, date TEXT, updated INTEGER)`,
  `CREATE TABLE IF NOT EXISTS hits (key TEXT PRIMARY KEY, t INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS views (owner_id INTEGER NOT NULL, visitor TEXT NOT NULL, first INTEGER NOT NULL, PRIMARY KEY (owner_id, visitor))`,   // unique visitors per public garage (counted, not shown yet). a row is kept VIEW_DAYS, then counted into view_totals and deleted (sweep)
  `CREATE TABLE IF NOT EXISTS view_totals (owner_id INTEGER PRIMARY KEY, n INTEGER NOT NULL)`,   // each garage's views older than VIEW_DAYS, as one number
  `CREATE TABLE IF NOT EXISTS feedback (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, msg TEXT NOT NULL, created INTEGER NOT NULL)`,   // "submit feedback" from someone's profile, read in admin tools
  `CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT NOT NULL)`,   // site-wide switches the admin flips
  `CREATE TABLE IF NOT EXISTS logins (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, created INTEGER NOT NULL)`,   // one-time sign-in links the admin makes for someone (the site's address with ?login=...)
  `CREATE TABLE IF NOT EXISTS waitlist (id INTEGER PRIMARY KEY AUTOINCREMENT, ig TEXT NOT NULL, msg TEXT NOT NULL, created INTEGER NOT NULL)`,   // waitlist requests from the sign up page (email: where their invite code is sent)
  `CREATE TABLE IF NOT EXISTS plate_requests (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, state TEXT NOT NULL, name TEXT NOT NULL, created INTEGER NOT NULL)`,   // "request a plate" on /plates: a state and a specialty plate's name (user_id when they were signed in)
  `CREATE TABLE IF NOT EXISTS fails (key TEXT PRIMARY KEY, n INTEGER NOT NULL, t INTEGER NOT NULL)`,   // wrong log in tries per account: how many (n) since the first one of this stretch (t). see failCount
  `CREATE TABLE IF NOT EXISTS gone (id TEXT PRIMARY KEY, t INTEGER NOT NULL)`,   // a deleted vehicle's or item's id and when, nothing else: a save from a device that hasn't heard of the delete can't add it back (applyOps). cleared once no sign-in that old can still save (SESSION_IDLE, sweep)
  `CREATE TABLE IF NOT EXISTS applied (q TEXT NOT NULL, user_id INTEGER NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (user_id, q))`,   // the marks of a day's saved changes, so one sent twice is saved once (applyOps). cleared after a day (sweep)
  `CREATE INDEX IF NOT EXISTS items_vehicle ON items (vehicle_id)`,
  `CREATE INDEX IF NOT EXISTS items_user ON items (user_id)`,   // (a garage's items are read by their owner, garageOf: without it each read went through every garage's items)
  `CREATE INDEX IF NOT EXISTS vehicles_user ON vehicles (user_id)`,
];
// columns added after launch (older databases get them on the next request)
const ADDED = [['vehicles', 'sold_pub', 'REAL'], ['vehicles', 'sold_tag', 'TEXT'], ['applied', 'refused', 'TEXT'], ['vehicles', 'again', 'TEXT'], ['vehicles', 'paint2', 'TEXT'], ['vehicles', 'interior2', 'TEXT'], ['users', 'sample', 'INTEGER'], ['waitlist', 'name', 'TEXT'], ['waitlist', 'color', 'TEXT'], ['vehicles', 'reg_tag', 'TEXT'], ['vehicles', 'accent_kind', 'TEXT'], ['vehicles', 'trim', 'TEXT'], ['vehicles', 'trim_name', 'TEXT'], ['users', 'wide', 'INTEGER'], ['vehicles', 'specs', 'TEXT'], ['items', 'ord', 'INTEGER'], ['invites', 'made_by', 'INTEGER'], ['invites', 'personal', 'INTEGER'], ['invites', 'frozen', 'INTEGER'], ['invites', 'seen_uses', 'INTEGER'], ['users', 'email', 'TEXT'], ['users', 'hide_items', 'INTEGER NOT NULL DEFAULT 0'], ['users', 'hide_plates', 'INTEGER NOT NULL DEFAULT 0'], ['vehicles', 'interior', 'TEXT'], ['vehicles', 'paint_name', 'TEXT'], ['vehicles', 'sold_on', 'TEXT'], ['users', 'hide_owned', 'INTEGER NOT NULL DEFAULT 0'], ['invites', 'color', 'TEXT'], ['users', 'verified', 'INTEGER NOT NULL DEFAULT 0'], ['vehicles', 'accent', 'TEXT'], ['vehicles', 'accent_name', 'TEXT'], ['vehicles', 'interior_name', 'TEXT'], ['users', 'hide_sold', 'INTEGER NOT NULL DEFAULT 1'], ['users', 'rec_seen', 'INTEGER NOT NULL DEFAULT 1'], ['invites', 'max_uses', 'INTEGER'], ['waitlist', 'email', 'TEXT'], ['users', 'dk_salt', 'TEXT'], ['users', 'dk_wrapped', 'TEXT'], ['users', 'dk_rec', 'TEXT'], ['users', 'dk_recx', 'TEXT'], ['vehicles', 'sec', 'TEXT'], ['users', 'kind', 'TEXT'], ['users', 'dealer', 'TEXT'], ['vehicles', 'dealer', 'TEXT'], ['users', 'plain', 'INTEGER NOT NULL DEFAULT 0'], ['sessions', 'label', 'TEXT'], ['sessions', 'name', 'TEXT'], ['users', 'pw_ver', 'INTEGER NOT NULL DEFAULT 1'], ['sessions', 'link_until', 'INTEGER'], ['users', 'hide_was', 'TEXT'], ['vehicles', 'wrap', 'TEXT'], ['vehicles', 'wrap_name', 'TEXT']];   // (pw_ver: how the password's hash was made, 1 or 2: see pwCheck. link_until: until when a login opened by an admin's sign-in link may change the password without the old one. dk_*: the person's data key, wrapped (locked) in their own browser by their password and by their recovery key; the server only ever holds the locked copies. sec: a vehicle's vin, title number, registration date and sold price, locked in their browser with that key)
   // hide_sold starts on for everyone already here (a new account starts with it off: signup). rec_seen: the recovery key copied or shown; on for accounts made before
   // hide_was: a person's own four switches (prices, sold, time owned, items), kept while the admin has the account as a dealer's and put back when it isn't (/api/admin/dealer)
   // sold_pub: a sold price its owner made public, in the clear (a private one stays locked in sec, or in sold_for for an account with no key yet: one or the other, never both).
   // sold_tag: the mark (the page's q) of the change that last changed a vehicle's sold price (public or private) or its locked fields, or took it out of sold; a
   // change to either names the mark it was made from, and is written only while that mark is still the vehicle's (see applyOps). applied.refused: a change whose
   // sold price or locked fields were left out ('stale', 'lock'), so the same change sent again is told so again
// (a site's own extras on the server, filled in by a file of the site's own; all empty in this copy)
const PAGE_HOOKS = [];     // (req, url, env) => a Response for a page of the site's own, or nothing
const USER_DELETES = [];   // (db, id) => a statement deleting that person's rows from a table of the site's own (deleteUser runs them with its own)
const ADMIN_READS = [];    // [key, sql]: rows the admin page gets as `key`, read with the rest of /api/admin
const PROFILE_HOOKS = [];  // {before, extra}: before(name, req, db) => a whole profile for /api/u/<name>, answered before the account is looked up, or nothing; extra(u, name, req, db) => more fields for that person's profile, or nothing
const NEW_TABLES = ['waitlist', 'feedback', 'plate_requests'];   // tables whose new rows (created since the admin last looked) light the admin's red dot
let schemaReady = false, schemaMs = null;   // (schemaMs: what the table check took when this copy of the server started, for /api/health?t)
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

/* ---------- helpers ---------- */
const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const sha256 = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const randHex = n => hex(crypto.getRandomValues(new Uint8Array(n)));
// an invite code is 16 random hex characters (64 bits, out of reach of guessing, and it still fits on one line beside "invite a friend" on a 360px phone); the 10-character codes made before keep working.
// a member's personal code lets PERSONAL_INVITE_MAX people join, then it is full (a bigger group is a group invite from the admin, 2 to 1000);
// the cap is applied here, when the code is used, so codes made before it was set are held to it too
const INVITE_BYTES = 8, PERSONAL_INVITE_MAX = 25;
const inviteMax = inv => inv.personal ? Math.min(inv.max_uses || PERSONAL_INVITE_MAX, PERSONAL_INVITE_MAX) : inv.max_uses;
const now = () => Date.now();
// a lookup table that holds its own entries and nothing else: a plain {} also answers to the names every object carries ("constructor", "__proto__"), which a vehicle's
// name or a color's can be
function dict(o){ return Object.assign(Object.create(null), o); }
// what's typed into a free-text box (engine, transmission, a dealer's own row), as it's kept: lowercased, unless site.json says "lowercase": false (the page's own lc)
const lc = t => SITE_ID.lowercase ? String(t).toLowerCase() : String(t);
// (a header given as a list is sent once per entry: two cookies set in one answer need two set-cookie lines)
const json = (o, status = 200, headers = {}) => { const h = new Headers({ 'content-type': 'application/json', 'cache-control': 'no-store' }); for (const [k, v] of Object.entries(headers)) [].concat(v).forEach((x, i) => i ? h.append(k, x) : h.set(k, x)); return new Response(JSON.stringify(o), { status, headers: h }); };
const err = (msg, status = 400) => json({ ok: false, error: msg }, status);

// a password's hash comes in two versions, kept per account in users.pw_ver.
// version 1: the page sends the password and it is hashed here with PBKDF2-SHA-256 at 100,000 rounds, the most the Workers runtime's WebCrypto accepts (and a good part of
// the processor time a free plan allows one request). every account made before version 2 has this.
// version 2: the page stretches the password itself first (PBKDF2-SHA-256, 600,000 rounds: the current recommendation, six times what this runtime will run) and sends only
// that 64-digit result (px). only a salted SHA-256 of it is kept here, which takes the server almost no processor time. a version 1 account moves to version 2 the next time
// it proves its password from a page that sends both (pwCheck).
async function hashPw(pw, saltHex) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const salt = new Uint8Array(saltHex.match(/../g).map(h => parseInt(h, 16)));
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100000 }, key, 256));
}
const pxIn = s => /^[0-9a-f]{64}$/.test(String(s || '')) ? String(s) : '';
// the words at the start ("lebs.haus password 2:") are a fixed label, not the site's name: they are part of every saved hash, so they stay as they are in a copy, and when a site is renamed
const hashPx = (px, saltHex) => sha256('lebs.haus password 2:' + saltHex + ':' + px);
// is this the account's password? px is the page's stretched value (version 2), raw the password itself (a version 1 account, an older page, or a temporary password an admin
// set). a version 1 account that proves itself with both is moved to version 2 on the spot: only if its hash is still the one just checked, so a change made at the same moment stands
async function pwCheck(db, u, px, raw) {
  px = pxIn(px);
  if (u.pw_ver === 2) return !!px && same(await hashPx(px, u.pw_salt), u.pw_hash);
  raw = String(raw || '');
  if (!raw || !same(await hashPw(raw, u.pw_salt), u.pw_hash)) return false;
  if (px) { const salt = randHex(16); await db.prepare('UPDATE users SET pw_hash = ?, pw_salt = ?, pw_ver = 2 WHERE id = ? AND pw_ver = 1 AND pw_hash = ?').bind(await hashPx(px, salt), salt, u.id, u.pw_hash).run(); }
  return true;
}
function same(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }

const USERNAME_RE = /^[a-z0-9]{3,20}$/;
// the one way past the 3-letter minimum: the admin holds a shorter name (1 or 2 letters or numbers) on an invite, and only that invite's person can sign up with it
const SHORT_RE = /^[a-z0-9]{1,20}$/;
// username subdomains (site.json's "subdomains"; SUB null: off). SUB_SKIP: the subdomains that are never a garage, the site's own "skip" and the ones every site
// keeps. while they're on, none of these can become a username, however an account is made (sign up, the admin's own, a name an invite holds, a short one)
const SUB = SITE_ID.subdomains || null;
const SUB_SKIP = new Set(['www', 'api', 'admin', 'mail', 'dev', 'staging', 'status', 'cdn', 'assets', ...((SUB && SUB.skip) || [])]);
const subTaken = name => !!SUB && SUB_SKIP.has(name);
// the garage a request's host is: null on any host that isn't one of the base's subdomains (the site itself, beta, local work, a copy without them), '' on one that is but
// can't be a garage (more than one level down, anything a username can't be, a kept name), else its username. the base is site.json's, never the request's
const userHost = h => { if (!SUB) return null; h = String(h || '').toLowerCase(); if (!h.endsWith('.' + SUB.base)) return null; const l = h.slice(0, -SUB.base.length - 1); return SHORT_RE.test(l) && !SUB_SKIP.has(l) ? l : ''; };
const OFFICIAL = ['#025', '#123', '#abc'];   // lebs.haus's own colors (the wordmark navy, #123 and the verified-badge #abc): nobody but the admin can take them
// profile colors live on the 4,096-color grid: 3-digit hex like #e52
function snapColor(c) {
  const m = String(c || '').trim().toLowerCase().match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/);
  if (!m) return null;
  let h = m[1];
  if (h.length === 6) h = [0, 2, 4].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) / 17).toString(16)).join('');
  return '#' + h;
}
// which of these 3-character colors nobody has: not a person's, not held by an unused invite, not one of the site's own
async function colorsFree(db, cs){
  cs = [...new Set(cs)].filter(c => !OFFICIAL.includes(c)); if (!cs.length) return [];
  const q = cs.map(() => '?').join(','), r = await db.prepare(`SELECT color FROM users WHERE color IN (${q}) UNION SELECT color FROM invites WHERE used_by IS NULL AND color IN (${q})`).bind(...cs, ...cs).all();
  const taken = new Set(r.results.map(x => x.color)); return cs.filter(c => !taken.has(c));
}
// a new person's color with none held for them: one of the house palette's (the page's HOUSE_PAL, the waitlist's dots) nobody has, else any free one
const HOUSE_PAL = ['#c23', '#b34', '#c33', '#e55', '#e83', '#a52', '#c84', '#eb3', '#ec7', '#ed4', '#ed8', '#ed9', '#eea', '#452', '#683', '#8b3', '#df8', '#ceb', '#394', '#485', '#7b6', '#cdc',
  '#294', '#6ab', '#7cc', '#235', '#47a', '#48c', '#8ad', '#bcd', '#eab', '#b67', '#d67', '#e69', '#a47', '#b6a', '#422', '#a65', '#532', '#542', '#742', '#643', '#975', '#a74', '#b96', '#cb9', '#987'];
async function randomColor(db) {
  { const free = await colorsFree(db, HOUSE_PAL); if (free.length) return free[Math.floor(Math.random() * free.length)]; }
  for (let i = 0; i < 50; i++) {
    const c = '#' + [0, 0, 0].map(() => Math.floor(Math.random() * 16).toString(16)).join('');
    if (!OFFICIAL.includes(c) && !(await db.prepare('SELECT 1 FROM users WHERE color = ?').bind(c).first()) && !(await db.prepare('SELECT 1 FROM invites WHERE color = ? AND used_by IS NULL').bind(c).first())) return c;   // (not one an unused invite is holding either)
  }
  throw new Error('no free colors');
}

/* ---------- sessions ---------- */
// the sign-in cookie is __Host-lh: a browser only takes a cookie by that name from this exact address, over https, for the whole site, so no other address under
// the same domain (a beta, a copy on a subdomain) can set or replace it
const SID = '__Host-lh', SID_OLD = 'lh';
const cookieOf = (req, k) => { const m = (req.headers.get('cookie') || '').match(new RegExp('(?:^|;\\s*)' + k.replace(/[-_]/g, '\\$&') + '=([a-f0-9]{64})')); return m ? m[1] : null; };
// only __Host-lh is read. its older name, lh, was read too when __Host-lh wasn't there, and moved over: a cookie any page on a subdomain can set for the whole
// domain, so it could sign a signed-out visitor in to someone else's account. a device still holding only lh signs in again. log out still clears it (cookieGone)
function cookieToken(req) { return cookieOf(req, SID); }
// a site other sites may show in a frame (site.json's "embed"): a sign-in made inside such a frame (the page says so: x-framed, 06-account.js) gets its cookie marked
// SameSite=None and Partitioned, which a browser keeps for that outer site alone, so the frame signs in and works as the site does (a SameSite=Lax cookie is neither sent nor kept in
// a frame inside another site). a sign-in on the site itself is marked as it always was, and a site with no "embed" never marks one otherwise. logging out clears either kind. a post
// from another site's page is still refused by its origin (10-routes-open.js)
const cookieSet = (t, req) => `${SID}=${t}; Path=/; HttpOnly; Secure; ${SITE_ID.embed && req && req.headers.get('x-framed') === '1' ? 'SameSite=None; Partitioned' : 'SameSite=Lax'}; Max-Age=31536000`;
const oldGone = `${SID_OLD}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
const cookieGone = [`${SID}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`, ...(SITE_ID.embed ? [`${SID}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`] : []), oldGone];
// [estimate] a login's last-used time is written at most this often: every signed-in request used to write it, and each write counts against the database's daily row-write allowance
const SEEN_MS = 10 * 60000;
async function currentUser(req, db) {
  const t = cookieToken(req); if (!t) return null;
  const th = await sha256(t);
  const u = await db.prepare('SELECT u.*, s.label AS s_label, s.last_seen AS s_seen, s.link_until AS s_link FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?').bind(th).first();
  if (u) {
    const lb = devLabel(req), t0 = now();
    if (lb !== u.s_label || !(t0 - u.s_seen < SEEN_MS)) await db.prepare('UPDATE sessions SET last_seen = ?, label = ? WHERE token_hash = ?').bind(t0, lb, th).run();   // (the label kept up to date: a phone updated to a new ios says so)
    u.session = th; u.link_until = u.s_link || 0; delete u.s_label; delete u.s_seen; delete u.s_link;
  }
  return u;
}
// what a login is shown as in profile → devices: the kind of device, its version where the browser says it truthfully, and the browser ("iphone · ios 26 · safari").
// safari on an iphone or ipad says its own version, the same number as ios (Version/26 on ios 26); other browsers there say a frozen os version, so they get none. a mac's
// browsers all say the same frozen mac version, and windows doesn't say one: no version for them. an ipad asking for the desktop site says it's a mac
function devLabel(req){
  const ua = (req && req.headers.get('user-agent')) || '', m = r => (ua.match(r) || [])[1];
  let dev, ver = '', br;
  const ios = /iPhone|iPad|iPod/.test(ua);
  if (ios) { dev = /iPad/.test(ua) ? 'ipad' : 'iphone'; br = /CriOS/.test(ua) ? 'chrome' : /FxiOS/.test(ua) ? 'firefox' : /EdgiOS/.test(ua) ? 'edge' : /Version\/\d+.*Safari/.test(ua) ? 'safari' : 'app';
    if (br === 'safari') ver = 'ios ' + m(/Version\/(\d+)/); }
  else if (/Android/.test(ua)) { dev = 'android'; const v = m(/Android (\d+)/); if (v && v !== '10') dev = 'android ' + v; }   // (chrome freezes it at 10 on newer phones: 10 says nothing)
  else if (/CrOS/.test(ua)) dev = 'chromebook';
  else if (/Macintosh/.test(ua)) dev = 'mac';
  else if (/Windows/.test(ua)) dev = 'windows';
  else if (/Linux/.test(ua)) dev = 'linux';
  else dev = 'device';
  if (!br) br = /Edg\//.test(ua) ? 'edge' : /OPR\//.test(ua) ? 'opera' : /SamsungBrowser/.test(ua) ? 'samsung internet' : /Firefox\//.test(ua) ? 'firefox' : /Chrome\//.test(ua) ? 'chrome' : /Safari\//.test(ua) ? 'safari' : '';
  return [dev, ver, br].filter(Boolean).join(' · ').slice(0, 60);
}
// a login opened by an admin's sign-in link (link true) may set a new password without the old one until link_until, LINK_PW_MS from now: it is how someone who forgot
// their password gets back in. any other login proves the current password to change it
const LINK_PW_MS = 30 * 60000;   // [estimate] long enough to open the link and type a new password twice, short enough that a login left open can't be used for it later
async function startSession(db, userId, req, link) {
  const t = randHex(32);
  await db.prepare('INSERT INTO sessions (token_hash, user_id, created, last_seen, label, link_until) VALUES (?, ?, ?, ?, ?, ?)').bind(await sha256(t), userId, now(), now(), devLabel(req), link ? now() + LINK_PW_MS : null).run();
  return cookieSet(t, req);
}
const me = u => u && { email: u.email || '', username: u.username, role: u.role, color: u.color, verified: !!u.verified, sample: !!u.sample, private: !!u.private, hide_prices: !!u.hide_prices, hide_items: !!u.hide_items, hide_plates: !!u.hide_plates, hide_owned: !!u.hide_owned, hide_sold: !!u.hide_sold, rec_new: u.rec_seen === 0 && !!u.dk_recx, plain: !!u.plain, wide: !!u.wide, kind: isDealer(u) ? 'dealer' : 'person', ...(isDealer(u) ? { dealer: dealerOf(u) } : {}), created: u.created, pv: u.pw_ver === 2 ? 2 : 1, dk: u.dk_wrapped ? { salt: u.dk_salt, wrapped: u.dk_wrapped, rec: u.dk_rec, recx: u.dk_recx || null } : null };
// a member's own invite code, with how many it has brought in: sent with /api/me and with a log in, so the profile shows it from the first page
const myInvite = async (db, id) => { const iv = await db.prepare('SELECT code, frozen, (SELECT COUNT(*) FROM invite_uses x WHERE x.code = invites.code) AS uses FROM invites WHERE made_by = ? AND personal = 1').bind(id).first(); return iv ? { code: iv.code, frozen: !!iv.frozen, uses: iv.uses } : null; };

// site-wide switches everyone's page reads on load
async function siteSettings(db) {
  const rows = (await db.prepare('SELECT k, v FROM settings').all()).results;
  const g = k => (rows.find(r => r.k === k) || {}).v;
  let noplates = []; try { const a = JSON.parse(g('noplates') || '[]'); if (Array.isArray(a)) noplates = a.filter(x => typeof x === 'string').slice(0, 300); } catch (e) {}
  let onplates = []; try { const a = JSON.parse(g('onplates') || '[]'); if (Array.isArray(a)) onplates = a.filter(x => typeof x === 'string').slice(0, 300); } catch (e) {}   // (the plates that are in the random rotation only when put there: the motorcycle plate)
  let homecars = null; try { const a = JSON.parse(g('homecars') || 'null'); if (Array.isArray(a)) homecars = a; } catch (e) {}
  // the named colors the admin has added or corrected: {e: paints and stripes, i: interiors}, each [name, #hex]
  let colors = {e: [], i: []}; try { const o = JSON.parse(g('colors') || 'null'); if (o && Array.isArray(o.e) && Array.isArray(o.i)) colors = {e: o.e, i: o.i}; } catch (e) {}
  // the shared named colors beside the built-in lists (see dcolorRows): paints, interiors and wheel finishes
  let dcolors = {e: [], i: [], w: []}; try { const o = JSON.parse(g('dcolors') || 'null'); if (o && Array.isArray(o.e) && Array.isArray(o.i)) dcolors = dcolorsClean(o); } catch (e) {}
  // the built-in named colors the admin has taken off the lists: {e: names, i: names}
  let coloff = {e: [], i: []}; try { const o = JSON.parse(g('coloff') || 'null'); if (o && Array.isArray(o.e) && Array.isArray(o.i)) coloff = {e: o.e.filter(x => typeof x === 'string').slice(0, 3000), i: o.i.filter(x => typeof x === 'string').slice(0, 3000)}; } catch (e) {}
  return { ...(typeof siteExtra === 'function' ? siteExtra(g) : {}), noplates, onplates, homecars, colors, dcolors, coloff, cardanim: g('cardanim') !== '0', shadows: g('shadows') == null ? SITE_DEF.shadows : g('shadows') !== '0', fulllogo: g('fulllogo') !== '0', corners: ['g1', 'square'].includes(g('corners')) ? g('corners') : 'g2', bg: BG_OPTS.includes(g('bg')) ? g('bg') : SITE_DEF.bg };
}


// wrong log in tries: 10 within 15 minutes from one address (an ipv6 address counts by its /64, the part one connection holds) at one name pause that address's
// tries at that name until the 15 minutes are up, so someone guessing at a name can't lock its owner out from everywhere. a name tried 100 times within the
// 15 minutes, from any addresses at all, pauses for everyone: the most anyone can guess at one account is then 100 tries each 15 minutes. a right password clears both counts.
// a device already logged in isn't affected, and a login link still works
const FAIL_MAX = 10, FAIL_ALL = 100, FAIL_MS = 15 * 60000;
// the admin code, asked again by the few admin actions a sign-in alone mustn't be enough for: nothing when it's right, else the refusal to answer with.
// a try is counted before it's looked at, per admin, as a wrong password is (failTry): past FAIL_MAX within FAIL_MS even the right code is refused until the
// time is up, and a right code clears the count. (the code was compared first and only a wrong one counted, so the right one was let through however many wrong
// tries came before it: a stolen sign-in could guess at it without end)
async function adminCodeNo(db, env, user, code) {
  const key = 'admincode:' + user.id;
  if (await failTry(db, key) > FAIL_MAX) return err('too many tries. wait a few minutes and try again', 429);
  if (typeof code === 'string' && adminHash(env) && same(await sha256(code.trim()), String(adminHash(env)))) { await failClear(db, key); return null; }
  return err('that isn’t the admin code', 403);
}
const LINK_MS = 7 * 864e5;   // a one-time sign-in link works for 7 days after it's made
// an ipv6 address is counted by its /64: its eight groups are written out first (a "::" stands for however many are zero), so two addresses of one /64 always give one key,
// whichever way each is shortened. an ipv4 address, or an ipv4-mapped one (it has no /64 of its own), is its own key
const ipNet = ip => {
  ip = String(ip);
  if (!ip.includes(':') || ip.includes('.')) return ip;
  const [a, b] = ip.split('::'), head = a ? a.split(':') : [], tail = b ? b.split(':') : [];
  const g = b === undefined ? head : [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail];
  return g.slice(0, 4).map(x => x.replace(/^0+(?=.)/, '').toLowerCase()).join(':') + '::/64';
};
// a try is counted before it's looked at, in one statement that hands back its number: tries sent all at once each get their own, so none gets past the limit
// between a count being read and written (it was read, then the password checked, then written). a right password clears the count
async function failTry(db, key) {
  const t = now();
  const r = await db.prepare('INSERT INTO fails (key, n, t) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET n = CASE WHEN ? - t < ? THEN n + 1 ELSE 1 END, t = CASE WHEN ? - t < ? THEN t ELSE ? END RETURNING n')
    .bind(key, t, t, FAIL_MS, t, FAIL_MS, t).first();
  return r ? r.n : 1;
}
const failClear = (db, ...keys) => db.batch(keys.map(k => db.prepare('DELETE FROM fails WHERE key = ?').bind(k)));
// proving it's you once logged in (a password change, a new data key, deleting the account): FAIL_MAX tries within FAIL_MS for an account, each counted before
// it's looked at, as log in tries are. (it was one a second, and only the answer was held back: the password had already been checked, so a right guess always went through)
const proofOver = async (db, user) => await failTry(db, 'proof:' + user.id) > FAIL_MAX;
const PROOF_WAIT = 'too many tries. wait a few minutes and try again';
// simple per-key rate limit: at most one hit per `ms`. (one statement: the hit is written only if the last one is `ms` old, and says whether it was)
async function limited(db, key, ms) {
  const t = now();
  return !(await db.prepare('INSERT INTO hits (key, t) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET t = excluded.t WHERE excluded.t - hits.t >= ? RETURNING t').bind(key, t, ms).first());
}
// housekeeping: rate-limit marks and wrong-try counts older than a day, logins nobody has used in a year (their cookie has expired by then anyway), sign-in links past
// their time, personal invite codes whose maker's account no longer exists (with who joined by them),
// and garage views older than VIEW_DAYS: counted into their garage's total (view_totals) and then deleted. the views table only ever grew: every visitor of every
// day stayed, in every backup, a signed-in visitor's row naming their account. what is kept past VIEW_DAYS is one number per garage
const SWEEP_MS = 36e5;   // (an hour: how often one running copy of the server does the housekeeping. the marks' own age is a day; an hour is how far past it one can get)
const VIEW_DAYS = 30;    // (how long a view's own row is kept: the 30 days a backup is kept, BACKUP_DAYS)
let SWEPT = 0;
// how long a sign-in lasts unused, and so how long a deleted vehicle's or item's id is kept (gone): no device can save with a sign-in older than this
const SESSION_IDLE = 365 * 864e5;
async function sweep(db) {
  const t = now(), cut = t - VIEW_DAYS * 864e5;
  await db.batch([db.prepare('DELETE FROM hits WHERE t < ?').bind(t - 864e5), db.prepare('DELETE FROM fails WHERE t < ?').bind(t - 864e5), db.prepare('DELETE FROM sessions WHERE last_seen < ?').bind(t - SESSION_IDLE), db.prepare('DELETE FROM applied WHERE t < ?').bind(t - 864e5), db.prepare('DELETE FROM gone WHERE t < ?').bind(t - SESSION_IDLE), db.prepare('DELETE FROM logins WHERE created < ?').bind(t - LINK_MS),
    db.prepare('DELETE FROM invite_uses WHERE code IN (SELECT code FROM invites WHERE personal = 1 AND made_by NOT IN (SELECT id FROM users))'),
    db.prepare('DELETE FROM invites WHERE personal = 1 AND made_by NOT IN (SELECT id FROM users)'),
    db.prepare('INSERT INTO view_totals (owner_id, n) SELECT owner_id, COUNT(*) FROM views WHERE first < ?1 GROUP BY owner_id ON CONFLICT(owner_id) DO UPDATE SET n = n + excluded.n').bind(cut),
    db.prepare('DELETE FROM views WHERE first < ?').bind(cut)]).catch(e => console.error('housekeeping failed:', e && e.message));   // (into the worker's own log: it was dropped without a trace, and the night's backup still said all was well)
}
// a post's body is read up to BODY_MAX bytes and no further: the most a save can carry is 100 changes, each a vehicle with every field full (about 6,000 bytes), 600,000 in all
let BODY_MAX = 1e6;   // (let: a site whose own routes carry more sets its own, in a file of its own)
// (three names are left out of a body wherever they come: an object carrying its own "toString" or "valueOf" can't be turned into words or a number, so a field
// sent as {"toString": 1} stopped the request with a server error where it should just have been a wrong value; and "__proto__", which no field is named)
const bodyKey = (k, v) => k === 'toString' || k === 'valueOf' || k === '__proto__' ? undefined : v;
async function readBody(req) {
  if (+req.headers.get('content-length') > BODY_MAX) return null;
  const rd = req.body && req.body.getReader(); if (!rd) return {};
  const parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.byteLength; if (n > BODY_MAX) { try { await rd.cancel(); } catch (e) {} return null; } parts.push(value); }
  try { const u = new Uint8Array(n); let o = 0; for (const p of parts) { u.set(p, o); o += p.byteLength; } const j = JSON.parse(new TextDecoder().decode(u), bodyKey); return j && typeof j === 'object' ? j : {}; } catch (e) { return {}; }
}

// unique visitors to a public garage. a signed-in visitor counts once by account; anyone else by a one-way hash of their
// connection and browser, salted with a random secret kept in the database (so no ip address is ever stored and the hash
// can't be traced back). the owner looking at their own garage, bots and link previews don't count
const BOT_UA = /bot|crawl|spider|slurp|preview|headless|facebookexternalhit|embedly|whatsapp|telegram|discord|curl|wget|python|okhttp|go-http|node-fetch|axios/i;
async function countView(db, req, owner, ip) {
  try {
    const ua = req.headers.get('user-agent') || '';
    if (!ua || BOT_UA.test(ua)) return;
    const viewer = await currentUser(req, db);
    if (viewer && viewer.id === owner.id) return;
    let visitor;
    if (viewer) visitor = 'u' + viewer.id;
    else {
      let salt = (await db.prepare("SELECT v FROM settings WHERE k = 'viewsalt'").first() || {}).v;
      if (!salt) {
        const r = new Uint8Array(32); crypto.getRandomValues(r);
        await db.prepare("INSERT OR IGNORE INTO settings (k, v) VALUES ('viewsalt', ?)").bind([...r].map(b => b.toString(16).padStart(2, '0')).join('')).run();
        salt = (await db.prepare("SELECT v FROM settings WHERE k = 'viewsalt'").first()).v;
      }
      visitor = 'a' + (await sha256(salt + '|' + new Date().toISOString().slice(0, 10) + '|' + ip + '|' + ua)).slice(0, 32);   // (the day is in it: a visitor's code is new each day, so one can't be followed from day to day; a visitor counts once a day)
    }
    await db.prepare('INSERT OR IGNORE INTO views (owner_id, visitor, first) VALUES (?, ?, ?)').bind(owner.id, visitor, now()).run();
  } catch (e) {}   // counting must never break the page
}

/* ---------- dealers ---------- */
// a dealer is an account like anyone's (made from an invite), turned into a dealer by the admin (admin → people → dealer). its profile is drawn as a dealer's:
// the listing card (miles, transmission, wheels, brakes, price, view listing), sort and a filter by location. its settings (users.dealer, json): the website
// (the "visit" pill) and its locations (a plate state and the place's name; a car's plate state says which location it's at). a car's listing details
// (vehicles.dealer, json): miles, stock no., transmission, the listing's link (the only link a dealer's car has: no buy buttons), wheels [hex, name] and brakes (pccb or s)
const isDealer = u => !!u && u.kind === 'dealer';
const jsonOf = t => { try { const o = JSON.parse(t || 'null'); return o && typeof o === 'object' ? o : null; } catch (e) { return null; } };
const urlOk = v => { const t = String(v || '').trim().slice(0, 300); if (!t) return ''; try { const x = new URL(/^https?:\/\//i.test(t) ? t : 'https://' + t); return /^https?:$/.test(x.protocol) && x.hostname.includes('.') ? x.href : ''; } catch (e) { return ''; } };
const hostOf = h => { try { return new URL(h).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
const phoneOk = v => { const t = String(v || '').trim().slice(0, 24); return /^[0-9+().\- ]{7,24}$/.test(t) ? t : ''; };   // (a dealer's phone number: a listing with no price says "call for price" and shows it when tapped)
// (miles, transmission and brakes are no longer needed: an electric car has no transmission to name, a new one may list no miles, and not every listing names its brakes; the card leaves out a row it has nothing for)
// a dealer's car for sale is shown to others only with everything a listing needs: its paint, interior and wheels.
// the dealer still sees every car in their own garage; a sold car shows as it is
const dealerNeeds = v => { const d = jsonOf(v.dealer) || {}; return [!v.paint && 'paint', !(v.interior && v.interior_name) && 'interior', !(Array.isArray(d.wheel) && d.wheel[0]) && 'wheels'].filter(Boolean); };
function dealerOf(u){
  const d = jsonOf(u.dealer) || {}, site = urlOk(d.site);
  return { site, label: site ? 'visit ' + hostOf(site) : '', phone: phoneOk(d.phone), color: dcolorOk(d.color), places: Array.isArray(d.places) ? d.places.filter(x => Array.isArray(x) && x[0] && x[1]).map(x => [String(x[0]), String(x[1])]) : [] };
}
// the dealer's website pill's color: a hex, three digits made six; anything else, none
const dcolorOk = c => { const t = String(c || '').trim().toLowerCase(), m = t.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/); return m ? '#' + (m[1].length === 3 ? m[1].split('').map(x => x + x).join('') : m[1]) : ''; };
const dealerIn = d => {   // (a dealer's settings, from their profile: cleaned before they're kept)
  d = d && typeof d === 'object' ? d : {};
  const places = (Array.isArray(d.places) ? d.places : []).slice(0, 12).map(x => Array.isArray(x) ? [String(x[0] || '').trim().toLowerCase().slice(0, 30), String(x[1] || '').trim().toLowerCase().slice(0, 40)] : null).filter(x => x && x[0] && x[1]);
  return JSON.stringify({ site: urlOk(d.site), places, phone: phoneOk(d.phone), color: dcolorOk(d.color) });
};
const HEX_RE = /^#[0-9a-f]{6}$/i;
const DEALER_BRAKES = ['pccb', 's', 'pscb', 'black', 'gunmetal', 'silver', 'yellow'];   // ('s' is red; the rest are the picker's caliper colors by name)
// a car's build number, off its plaque: "076/600", or the number alone where the run isn't known, "621"
const unitOk = v => { const m = String(v || '').replace(/\s+/g, '').match(/^(\d{1,4})(?:\/(\d{1,5}))?$/); return m ? m[1] + (m[2] ? '/' + m[2] : '') : ''; };
// (the longest engine, transmission or color name kept: 60 letters, the boxes stop there too. at 40 a long engine was cut mid-word after saving)
const TXT_MAX = 60;
const vdealerIn = d => {   // (a car's listing details, from the vehicle card)
  if (!d || typeof d !== 'object') return null;
  const wn = String((d.wheel || [])[1] || '').trim().toLowerCase().slice(0, TXT_MAX), w0 = Array.isArray(d.wheel) ? d.wheel[0] : null;
  // (a wheel: one hex, or two for a two-tone wheel)
  const mi = numOrNull(d.miles), w = HEX_RE.test(String(w0 || '')) ? [String(w0).toLowerCase(), wn] : Array.isArray(w0) && w0.length === 2 && w0.every(x => HEX_RE.test(String(x || ''))) ? [w0.map(x => String(x).toLowerCase()), wn] : wn ? ['', wn] : null;   // (a wheel known only by its name: kept, with no color, until one is picked)
  const o = { miles: mi == null || mi < 0 ? null : Math.min(Math.round(mi), 9999999), stock: String(d.stock || '').trim().slice(0, 20), transmission: lc(String(d.transmission || '').trim()).slice(0, TXT_MAX),
    url: urlOk(d.url), wheel: w, brakes: DEALER_BRAKES.includes(d.brakes) || /^pccb (black|red|silver|gunmetal|yellow)$/.test(String(d.brakes || '')) ? d.brakes : '',   /* ("pccb black": ceramics with calipers in that color) */ engine: lc(String(d.engine || '').trim()).slice(0, TXT_MAX), unit: unitOk(d.unit),
    brake: Array.isArray(d.brake) && HEX_RE.test(String(d.brake[0] || '')) ? [String(d.brake[0]).toLowerCase(), String(d.brake[1] || '').trim().toLowerCase().slice(0, TXT_MAX)] : null,
    x: Array.isArray(d.x) && String(d.x[0] || '').trim() && String(d.x[1] || '').trim() ? [lc(String(d.x[0]).trim()).slice(0, 12), lc(String(d.x[1]).trim()).slice(0, TXT_MAX), ...(typeof d.x[2] === 'string' && /^#[0-9a-f]{6}$/i.test(d.x[2]) ? [d.x[2].toLowerCase()] : [])] : null };   // (the row's own color, a third part, where it has one: that car's alone, never a color for the lists)   // (a row of the dealer's own naming, [label, value], in the brakes' place on the card)   // (calipers in a color of their own: [hex, name])
  return JSON.stringify(o);
};
// any car's own details, from its card (json in vehicles.specs): transmission, engine, and the wheels' and brakes' colors, each [hex, name]. miles: always null
// (a dealer's listing alone has miles, in vehicles.dealer)
const vspecsIn = d => {
  if (!d || typeof d !== 'object') return null;
  const col = x => Array.isArray(x) && HEX_RE.test(String(x[0] || '')) ? [String(x[0]).toLowerCase(), String(x[1] || '').trim().toLowerCase().slice(0, TXT_MAX)] : null;
  const o = { miles: null, transmission: lc(String(d.transmission || '').trim()).slice(0, TXT_MAX), engine: lc(String(d.engine || '').trim()).slice(0, TXT_MAX), wheel: col(d.wheel) || (Array.isArray(d.wheel) && Array.isArray(d.wheel[0]) && d.wheel[0].length === 2 && d.wheel[0].every(x => HEX_RE.test(String(x || ''))) ? [d.wheel[0].map(x => String(x).toLowerCase()), String(d.wheel[1] || '').trim().toLowerCase().slice(0, TXT_MAX)] : null), brake: col(d.brake), unit: unitOk(d.unit) };   // (unit: a numbered car's build number, "076/600"; the page offers it only for the cars it knows are numbered)   // (two-color wheels: [[hex, hex], name], as a dealer's)
  return !o.transmission && !o.engine && !o.wheel && !o.brake && !o.unit ? null : JSON.stringify(o);
};
const vdealerOut = (v) => { const o = Object.assign({ miles: null, stock: '', transmission: '', url: '', wheel: null, brakes: '', brake: null }, jsonOf(v.dealer) || {}, { sold: v.status === 'sold', pending: v.status === 'pending' }); delete o.buy; return o; };   // (pending: a sale under way. the listing stays with the cars for sale; its price isn't sent to anyone but the dealer, see garageOf)
//   // (a buy link saved by an earlier version is never sent)


// the site's shared named colors beside the built-in lists: settings `dcolors`, {e: paints and stripes, i: interiors, w: wheel finishes}, each [name, #rrggbb] or
// [name, #rrggbb, make], a name once per list and make. a color gets there only when the admin approves it (/api/admin/colors/add): saving, importing or deleting a
// vehicle never changes these lists, a dealer's too. the colors on a dealer's cars are read only when the admin asks to review them (/api/admin/colors/new), and
// nothing of that review is kept but what was approved (`dcolors`) and what was dismissed (`colno`).
// e and i also hold what dealers' cars brought before that, kept as they are: wheels saved then are in e, with the paints, and stay there.
// a color belongs to the car's make. the lists are porsche's, the main list every make uses; a color of another make's car is kept as [name, #rrggbb, make]: the page
// lists it for every make while no list has such a name, and where one does, the make's own hex is used for that make's cars only (two makes' "carmine red")
const MAKE_SAME = dict({ 'mercedes-benz': 'mercedes', benz: 'mercedes', vw: 'volkswagen', chevy: 'chevrolet' });
// a car's make from its name: the first word after the year ("2011 porsche 911" porsche, "2001 mercedes-benz sl500" mercedes). '' for porsche and for a name that starts
// with a model number ("2019 911 r"): the main list
const carMake = n => { const w = String(n || '').toLowerCase().replace(/\b(19|20)\d\d\b/g, ' ').trim().split(/\s+/)[0] || '', m = MAKE_SAME[w] || w; return !m || m === 'porsche' || /^\d/.test(m) || /^(boxster|cayman|cayenne|panamera|macan|taycan|carrera)$/.test(m) ? '' : m.slice(0, 24); };
// a maker's program word typed before a color's name ("pts", "designo", "individual"...) is the pill drawn beside it, not part of the name: the page's own
// list (PROG_WORDS in app/js/14p-programs.js, longest first), so a color is kept here under the same name the page lists it by. (only "pts" and "cxx" were taken off)
const PROG_WORDS = ['q by aston martin', 'sv bespoke', 'tailor made', 'ad personam', 'sonderwunsch', 'manufaktur', 'individual', 'fuoriserie', 'exclusive', 'mulliner', 'designo', 'bespoke', 'pts', 'cxx', 'mso', 'svo'];
const PROG_LEAD = new RegExp('^((' + PROG_WORDS.map(w => w.replace(/ /g, '\\s+')).join('|') + ')\\s+(?=\\S))+');
const progOff = n => String(n || '').replace(PROG_LEAD, '');
// a dealer's car's named colors, each [list, make, name, #rrggbb]: its paint (e), its interior (i) and its wheels' finish (w). only a name with a color of its own: no
// color without a name, no name that is a hex or several colors' names ("black/machined"), and never a two-tone wheel (its name is the pair's, not one color's).
// a stripes' or trim's name is that car's own, not a color for the lists
const dcolorRows = v => { const d = jsonOf(v.dealer) || {}, out = [], mk = carMake(v.name), one = (l, n, h) => { n = progOff(String(n || '').trim().toLowerCase()); h = String(h || '').toLowerCase(); if (n && n[0] !== '#' && !/[\/|]/.test(n) && n.length <= 56 && /^#[0-9a-f]{6}$/.test(h)) out.push([l, mk, n, h]); };
  if (!v.paint2) one('e', v.paint_name, v.paint); if (!v.interior2 && !/&/.test(String(v.interior_name || ''))) one('i', v.interior_name, v.interior);   // (a two-tone interior, two colors saved or two names joined, is that car's own) (a two-tone paint with two colors saved too)
  if (Array.isArray(d.wheel) && typeof d.wheel[0] === 'string') one('w', d.wheel[1], d.wheel[0]);
  return out; };
// a color sent by the admin to approve or dismiss: {l: list, mk: make ('' for the main list), n: name, h: #rrggbb}, or null when any part isn't right
const COL_LISTS = ['e', 'i', 'w'], COL_MAX = 1500, COLNO_MAX = 3000;
const colorIn = c => { if (!c || typeof c !== 'object' || !COL_LISTS.includes(c.l) || typeof c.mk !== 'string' || typeof c.n !== 'string' || typeof c.h !== 'string') return null;
  const mk = c.mk.trim().toLowerCase(), n = progOff(c.n.trim().toLowerCase()), h = c.h.toLowerCase();
  return mk.length <= 24 && !/[\s|\/]/.test(mk) && n && n.length <= 56 && n[0] !== '#' && !/[\/|]/.test(n) && /^#[0-9a-f]{6}$/.test(h) ? { l: c.l, mk, n, h } : null; };
const colorKey = c => c.l + '|' + c.mk + '|' + c.n + '|' + c.h;
const jsonList = t => { try { const a = JSON.parse(t || '[]'); return Array.isArray(a) ? a.filter(x => typeof x === 'string') : []; } catch (e) { return []; } };
// a settings value read, changed and written back only if no other request has written it in between; tried again on the newer value when one has. (two requests
// changing one list at the same moment would otherwise each write the list it read, and the first one's change would be gone.) `fn`: the old text → the new, or null
// for no change. false when it never got through
async function settingChange(db, k, fn) {
  for (let n = 0; n < 40; n++) {
    if (n) await new Promise(r => setTimeout(r, Math.random() * 15 * Math.min(n, 8)));   // (a short wait of an uneven length, longer each time: several at once don't keep meeting)
    const row = await db.prepare('SELECT v FROM settings WHERE k = ?').bind(k).first(), nv = fn(row ? row.v : null);
    if (nv == null || (row && nv === row.v)) return true;
    const r = row ? await db.prepare('UPDATE settings SET v = ? WHERE k = ? AND v IS ?').bind(nv, k, row.v).run() : await db.prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO NOTHING').bind(k, nv).run();
    if (r.meta && r.meta.changes) return true;
  }
  return false;
}
// a color the admin dismissed, kept in settings `colno` (COLNO_MAX of them at most: the oldest goes when a new one comes to a full list)
const colorNo = (db, c) => settingChange(db, 'colno', old => { const o = jsonList(old), k = colorKey(c); return o.includes(k) ? null : JSON.stringify(o.concat(k).slice(-COLNO_MAX)); });
// the kept dealer colors without what shouldn't be there: a name with a program's word before it ("pts ", "cxx ", "designo "...: the pill's word, not the color's), and a name that is several
// colors' names ("blue/yellow", a two-tone or outlined wheel's "black/machined"); a name kept twice (for the same make), once.
const dcolorsClean = o => { const out = { e: [], i: [], w: [] }; for (const k of COL_LISTS) for (const x of (o && Array.isArray(o[k]) ? o[k] : [])) { if (!Array.isArray(x)) continue;
  const n = progOff(String(x[0] || '').trim().toLowerCase()), mk = typeof x[2] === 'string' && x[2] ? x[2].slice(0, 24) : ''; if (!n || n.includes('/') || out[k].some(y => y[0] === n && (y[2] || '') === mk)) continue; out[k].push(mk ? [n, x[1], mk] : [n, x[1]]); } return out; };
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

/* ---------- routes ---------- */
async function api(req, env, url) {
  const db = env.DB;
  const s0 = Date.now(), cold = !schemaReady; await ensureSchema(db); if (cold) schemaMs = Date.now() - s0;
  const path = url.pathname.replace(/\/+$/, ''), method = req.method;
  // a post sent by another site's page is refused: a browser says where a post comes from (origin), and it has to be this site. (anything that isn't a browser sends none)
  if (method === 'POST') { const o = req.headers.get('origin'); if (o && o !== url.origin) return err('not allowed', 403); }
  const body = method === 'POST' ? await readBody(req) : {};
  if (!body) return err('that’s too much at once', 413);
  const ip = req.headers.get('cf-connecting-ip') || 'x', ipk = ipNet(ip);   // (ipk: what the limits count by. an ipv6 address by its /64, the part one connection holds, or each of its 2^64 addresses had a limit of its own)

  // /api/health?t: how long the database takes from here, to tell a slow site from a slow connection. three small reads one after another (a save makes six to ten),
  // where the database answered from and whether from its main copy, which cloudflare building took the request, and what the table check cost this copy of the server when it started
  // (the admin's alone: where the database runs and how fast it answers is nobody else's to read)
  if (path === '/api/health' && url.searchParams.has('t')) {
    const hu = await currentUser(req, db); if (!hu || hu.role !== 'admin') return json({ ok: true, db: true });
    const ms = [], sql = []; let meta = {};
    for (let i = 0; i < 3; i++) { const t = Date.now(), r = await db.prepare('SELECT 1 AS x').all(); ms.push(Date.now() - t); meta = r.meta || {}; sql.push(meta.duration == null ? null : +(+meta.duration).toFixed(2)); }
    return json({ ok: true, db: true, taken_by: (req.cf && req.cf.colo) || null, db_region: meta.served_by_region || null, db_main_copy: meta.served_by_primary == null ? null : !!meta.served_by_primary, read_ms: ms, sql_ms: sql, started_just_now: cold, table_check_ms: schemaMs });
  }
  if (path === '/api/health') return json({ ok: true, db: true });

  // housekeeping, automatic and invisible (sweep, below the limits). it ran on about one request in 200, picked at random, so on a quiet site a mark could stay
  // far past the day the privacy notice gives it. now each running copy of the server does it on its first request and then once an hour, after the answer has left
  // (SWEEP_MS), and the nightly job does it too
  if (now() - SWEPT > SWEEP_MS) { SWEPT = now(); const p = sweep(db); if (LATER) LATER(p); else await p; }

  if (path === '/api/me') {
    const u = await currentUser(req, db), out = me(u);
    if (u && u.link_until > now()) out.link = u.link_until - now();   // (milliseconds left to change the password without the old one: only a login a sign-in link opened has any)
    // the admin's profile dot gets a red badge while there are waitlist requests they haven't seen yet
    if (u && u.role === 'admin') {
      const st = Object.fromEntries((await db.prepare("SELECT k, v FROM settings WHERE k IN ('waitlist_seen', 'backup_key', 'backup_last', 'backup_cloud_last')").all()).results.map(r => [r.k, r.v]));
      const seen = +st.waitlist_seen || 0;
      out.waitlist_new = (await db.prepare('SELECT ' + NEW_TABLES.map(t => `(SELECT COUNT(*) FROM ${t} WHERE created > ?1)`).join(' + ') + ' AS n').bind(seen).first()).n;   // (new feedback and requests light it too: NEW_TABLES)
      const late = backupLate(st, env); if (late.key || late.cloud) out.waitlist_new = (out.waitlist_new || 0) + 1;   // (and a backup that has stopped, until a copy is made again: looking at admin doesn't put this one out)
    }
    if (u && u.role === 'admin') {
      // ...and while someone's personal invite code has been used more than 5 times since the admin last looked (a check for abuse)
      const hot = await db.prepare('SELECT 1 FROM invites i WHERE i.personal = 1 AND (SELECT COUNT(*) FROM invite_uses x WHERE x.code = i.code) > 5 AND (SELECT COUNT(*) FROM invite_uses x WHERE x.code = i.code) > COALESCE(i.seen_uses, 0) LIMIT 1').first();
      if (hot) out.waitlist_new = (out.waitlist_new || 0) + 1;
    }
    if (u) out.invite = await myInvite(db, u.id);
    return json({ ok: true, user: out, site: await siteSettings(db) });
  }

  if (path === '/api/signup' && method === 'POST') {
    if (await limited(db, 'signup:' + ipk, 2000)) return err('slow down a second and try again', 429);
    const username = String(body.username || '').trim().toLowerCase(), pw = String(body.password || ''), px = pxIn(body.px), code = String(body.code || '').trim();
    const heldName = ((await db.prepare('SELECT reserved_name FROM invites WHERE code = ?').bind(code).first()) || {}).reserved_name;
    if (!USERNAME_RE.test(username) && !(SHORT_RE.test(username) && heldName === username)) return err('usernames are 3–20 lowercase letters and numbers');
    if (subTaken(username)) return err('that username isn’t available');   // (a name kept for the site's own addresses: no one, the admin included)
    if (!px && pw.length < 8) return err('passwords need at least 8 characters');   // (a page that sends the stretched password (px) can't have its length checked here: the page does)
    const isAdmin = same(await sha256(code), String(adminHash(env) || ''));
    let invite = null;
    if (isAdmin) {
      if (await db.prepare("SELECT 1 FROM users WHERE role = 'admin'").first()) return err('that invite code isn’t valid');   // (the answer a wrong code gets: it no longer says the admin code was the right one)
    } else {
      invite = await db.prepare('SELECT * FROM invites WHERE code = ?').bind(code).first();
      if (!invite || invite.used_by) return err('that invite code isn’t valid');
      if (invite.personal && !(await db.prepare('SELECT 1 FROM users WHERE id = ?').bind(invite.made_by).first())) return err('that invite code isn’t valid');   // (a personal code outlives nothing: its maker's account is gone)
      if (invite.frozen) return err('this invite is paused right now');
      if (inviteMax(invite) && (await db.prepare('SELECT COUNT(*) AS n FROM invite_uses WHERE code = ?').bind(code).first()).n >= inviteMax(invite)) return err('this invite is full');
    }
    if (invite && invite.reserved_name && invite.reserved_name !== username) return err('this invite is for @' + invite.reserved_name);   // (an invite holding a name is for that name alone)
    if (await db.prepare('SELECT 1 FROM users WHERE username = ?').bind(username).first()) return err('that username is taken');
    const nm = await db.prepare('SELECT kind FROM names WHERE name = ?').bind(username).first();
    if (nm && nm.kind === 'blocked') return err('that username isn’t available');
    if (nm && nm.kind === 'reserved' && !(invite && invite.reserved_name === username) && !isAdmin) return err('that username isn’t available');
    // an invite can come with a color picked for that person (if nobody has taken it since)
    const held = invite && invite.color && !(await db.prepare('SELECT 1 FROM users WHERE color = ?').bind(invite.color).first()) ? invite.color : null;
    const salt = randHex(16), color = held || await randomColor(db);
    // new garages start with prices hidden (shared from the profile's privacy switches); everything else as before
    // (two sign ups for one name, or one color, at the same moment: the second hits the table's own uniqueness. a taken name says so; anything else is a real error)
    let r;
    try {
      // a new garage starts public with its prices hidden, and nothing else: sold vehicles show (with when they sold, never what for) until hide sold vehicles is on
      r = await db.prepare('INSERT INTO users (username, pw_hash, pw_salt, pw_ver, role, color, created, hide_prices, hide_sold, rec_seen) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 0, 0)')   // (rec_seen 0: the profile's red dot until the recovery key is copied or shown)
        .bind(username, px ? await hashPx(px, salt) : await hashPw(pw, salt), salt, px ? 2 : 1, isAdmin ? 'admin' : 'user', color, now()).run();
    } catch (e) {
      if (await db.prepare('SELECT 1 FROM users WHERE username = ?').bind(username).first()) return err('that username is taken');
      throw e;
    }
    const uid = r.meta.last_row_id;
    if (invite && inviteMax(invite)) {
      // a group invite (or a member's personal code, which has its own cap): take one of its places, only if one is still free (one statement, so sign ups racing for the last place
      // can't both get it). it's never marked used by anyone: it isn't one person's code, so it can't stand in for their password
      const claim = await db.prepare('INSERT INTO invite_uses (code, user_id, used_at) SELECT ?, ?, ? WHERE (SELECT COUNT(*) FROM invite_uses WHERE code = ?) < ?').bind(code, uid, now(), code, inviteMax(invite)).run();
      if (!claim.meta.changes) { await db.prepare('DELETE FROM users WHERE id = ?').bind(uid).run(); return err('this invite is full'); }
    } else if (invite) {
      // claim the invite only if it's still unused, so two sign ups racing on one code can't both get in
      const claim = await db.prepare('UPDATE invites SET used_by = ?, used_at = ? WHERE code = ? AND used_by IS NULL').bind(uid, now(), code).run();
      if (!claim.meta.changes) { await db.prepare('DELETE FROM users WHERE id = ?').bind(uid).run(); return err('that invite code isn’t valid'); }
    }
    const u = await db.prepare('SELECT * FROM users WHERE id = ?').bind(uid).first();
    return json({ ok: true, user: me(u) }, 200, { 'set-cookie': await startSession(db, uid, req) });
  }

  if (path === '/api/login' && method === 'POST') {
    const username = String(body.username || '').trim().toLowerCase(), pw = String(body.password || ''), px = pxIn(body.px);
    // nothing here answers differently for a name that exists and one that doesn't, before a try is counted:
    // a request with no proof (a copy of the page from before the second hash version) is told to reload, whatever the name;
    // an account still on the first hash version needs the password itself once (it moves to the second as it is proved): the page is told to send it. that answer has a
    // one-a-second limit of its own for the address, so the page's second try, a moment later, isn't held back by the log in's limit, and names can't be tried any faster than passwords
    if (!px) return err('this page is out of date. reload it and try again', 409);
    if (SHORT_RE.test(username) && !pw) {
      const u0 = await db.prepare('SELECT pw_ver FROM users WHERE username = ?').bind(username).first();
      if (u0 && u0.pw_ver !== 2) return (await limited(db, 'loginraw:' + ipk, 1000)) ? err('slow down a second and try again', 429) : json({ ok: false, error: 'wrong username or password', need: 'raw' }, 401);
    }
    if (await limited(db, 'login:' + ipk, 1000)) return err('slow down a second and try again', 429);
    if (!SHORT_RE.test(username)) return err('wrong username or password', 401);   // (not a name anyone could have: nothing to look up or count)
    const fk = 'login:' + ipk + ':' + username, fa = 'login:' + username;   // (wrong tries are counted for this address and this name together, and for the name from every address: see FAIL_MAX)
    // (the try is counted first, for the address and, only if the address isn't paused, for the name: see failTry)
    if (await failTry(db, fk) > FAIL_MAX || await failTry(db, fa) > FAIL_ALL) return err('too many tries. wait a few minutes and try again', 429);
    let u = await db.prepare('SELECT * FROM users WHERE username = ?').bind(username).first();
    if (!u || !(await pwCheck(db, u, px, pw))) return err('wrong username or password', 401);   // (counted for names that don't exist too, so the answer never says which names do)
    await failClear(db, fk, fa);
    if (u.pw_ver !== 2 && px) u = await db.prepare('SELECT * FROM users WHERE id = ?').bind(u.id).first();   // (moved to the second version just now: the page is told)
    return json({ ok: true, user: Object.assign(me(u), { invite: await myInvite(db, u.id) }) }, 200, { 'set-cookie': await startSession(db, u.id, req) });   // (their invite code comes with the log in, as /api/me sends it: the profile showed a plus to make one until the page was loaded again)
  }

  // a one-time sign-in link: opens the account it was made for (once, and within LINK_MS of being made). the login it opens may change the password without
  // the old one for LINK_PW_MS (the answer says how long)
  if (path === '/api/claim' && method === 'POST') {
    if (await limited(db, 'claim:' + ipk, 1000)) return err('slow down a second', 429);
    const th = await sha256(String(body.token || ''));
    const row = await db.prepare('DELETE FROM logins WHERE token_hash = ? RETURNING *').bind(th).first();   // used up, whatever happens next. (read and deleted in one statement: two requests sent with one link at the same moment can't both be let in)
    if (row && now() - row.created > LINK_MS) return err('this link has expired. ask for a new one', 410);
    const u = row && await db.prepare('SELECT * FROM users WHERE id = ?').bind(row.user_id).first();
    if (!u) return err('this link has already been used', 404);
    return json({ ok: true, user: Object.assign(me(u), { invite: await myInvite(db, u.id) }), link: LINK_PW_MS, site: await siteSettings(db) }, 200, { 'set-cookie': await startSession(db, u.id, req, true) });   // (site: this path never asks /api/me, so the settings (shadows, background, ...) come with it)
  }

  if (path === '/api/logout' && method === 'POST') {
    const t = cookieToken(req); if (t) await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(t)).run();
    return json({ ok: true }, 200, { 'set-cookie': cookieGone });
  }

  // search: exact username, anyone can use it, one lookup per second per connection
  let m = path.match(/^\/api\/u\/([^/]+)$/);
  if (m && method === 'GET') {
    if (await limited(db, 'garage:' + ipk, 500)) return err('slow down a second', 429);
    let name; try { name = decodeURIComponent(m[1]).trim().toLowerCase().replace(/^@/, ''); } catch (e) { return err('no one by that name', 404); }   // (a half-written %-escape is no name, not a server error)
    // (a private extra may answer for a name of its own before the account is looked up: PROFILE_HOOKS)
    for (const h of PROFILE_HOOKS) { const p = h.before && await h.before(name, req, db); if (p) return json({ ok: true, profile: p }); }
    const u = SHORT_RE.test(name) && await db.prepare('SELECT * FROM users WHERE username = ?').bind(name).first();
    if (!u) return err('no one by that name', 404);
    // everyone gets the public view here, the owner included: it's how you check what others see. your full garage is /api/garage
    const owner = false;
    if (u.private && !owner) return json({ ok: true, profile: { username: u.username, color: u.color, verified: !!u.verified, sample: !!u.sample, private: true } });
    await countView(db, req, u, ip);
    // (the private extras' own fields for this profile: PROFILE_HOOKS)
    const more = {}; for (const h of PROFILE_HOOKS) if (h.extra) Object.assign(more, await h.extra(u, name, req, db));
    const hide = { hidePrices: !owner && !!u.hide_prices, hideItems: !owner && !!u.hide_items, hidePlates: !owner && !!u.hide_plates, hideOwned: !owner && !!u.hide_owned, hideSold: !owner && !!u.hide_sold };
    return json({ ok: true, profile: { username: u.username, color: u.color, verified: !!u.verified, sample: !!u.sample, private: false, hide_prices: hide.hidePrices, hide_items: hide.hideItems, hide_plates: hide.hidePlates, hide_owned: hide.hideOwned,
      ...(isDealer(u) ? { dealer: dealerOf(u) } : {}), ...more, vehicles: await garageOf(db, u.id, { owner: false, tag: u.username, dealer: isDealer(u), phone: isDealer(u) ? dealerOf(u).phone : '', ...hide }) } });
  }

  // waitlist: an instagram username, an email and a short message, saved for the admin (bottom of the admin tab)
  if (path === '/api/waitlist' && method === 'POST') {
    if (body.website) return json({ ok: true });   // a hidden field only bots fill in
    const ig = String(body.ig || '').trim().toLowerCase().replace(/^@+/, ''), email = String(body.email || '').trim().toLowerCase(), msg = String(body.msg || '').trim();
    if (!/^[a-z0-9._]{1,30}$/.test(ig)) return err('type your instagram username (letters, numbers, . and _)');
    // (an address and nothing more: the admin's page draws it as a mailto: link, where "?cc=...&body=..." after the address would fill in the rest of the message)
    if (!/^[^\s@?&#%<>"`\\]+@[^\s@?&#%<>"`\\]+\.[^\s@?&#%<>"`\\]+$/.test(email) || email.length > 120) return err('add an email we can reach you at');
    if (msg.length < 2) return err('add a short message');
    if (msg.length > 1000) return err('keep the message under 1,000 characters');
    // the username and color they'd like, both optional: checked as sign up and the profile check them, so the admin sees only ones that can be given.
    // nothing is held for them: an invite made for them can hold the name and the color (admin → invites)
    const name = String(body.name || '').trim().toLowerCase().replace(/^@+/, ''), color = String(body.color || '').trim().toLowerCase();
    if (name && !USERNAME_RE.test(name)) return err('a username is 3 to 20 letters and numbers');
    if (name && subTaken(name)) return err('that username is taken', 409);   // (kept for the site's own addresses)
    if (color && !/^#[0-9a-f]{3}$/.test(color)) return err('a color is three characters, 0 to 9 and a to f');
    if (name && (await db.prepare("SELECT 1 FROM users WHERE username = ?1 UNION ALL SELECT 1 FROM names WHERE name = ?1 UNION ALL SELECT 1 FROM invites WHERE reserved_name = ?1 AND used_by IS NULL").bind(name).first())) return err('that username is taken', 409);
    if (color && !(await colorsFree(db, [color])).length) return err(color + ' is taken', 409);
    if (await limited(db, 'waitlist:' + ipk, 30000)) return err('already sent, give it a moment', 429);
    await db.prepare('INSERT INTO waitlist (ig, email, msg, name, color, created) VALUES (?, ?, ?, ?, ?, ?)').bind(ig, email, msg, name || null, color || null, now()).run();
    return json({ ok: true });
  }
  // the waitlist's color dots: which of the colors the page picked are still free (nobody's color, no unused invite's, not one of the site's own).
  // only yes or no for each color asked about; whose it is, never
  if (path === '/api/waitlist/colors' && method === 'POST') {
    const cs = (Array.isArray(body.c) ? body.c : []).slice(0, 60).map(c => String(c).toLowerCase()).filter(c => /^#[0-9a-f]{3}$/.test(c));
    if (await limited(db, 'wlcolors:' + ipk, 1000)) return err('slow down', 429);
    return json({ ok: true, free: await colorsFree(db, cs) });
  }

  // lebs.haus/plates' "request a plate": a state and the specialty plate's name, saved for the admin (admin tab, under feedback). anyone can send one, signed in or not
  if (path === '/api/platereq' && method === 'POST') {
    const state = String(body.state || '').trim().toLowerCase(), name = String(body.name || '').trim().replace(/\s+/g, ' ').toLowerCase();
    if (!/^[a-z][a-z .]{2,29}$/.test(state)) return err('pick a state');
    if (name.length < 2 || name.length > 80) return err('add the plate’s name');
    if (await limited(db, 'platereq:' + ipk, 20000)) return err('just sent one, give it a moment', 429);
    const u = await currentUser(req, db);
    await db.prepare('INSERT INTO plate_requests (user_id, state, name, created) VALUES (?, ?, ?, ?)').bind(u ? u.id : null, state, name, now()).run();
    return json({ ok: true });
  }

  // invite links: is this code good, and does it hold a username? (used on the sign up page)
  m = path.match(/^\/api\/invite\/([a-z0-9]{1,40})$/i);
  if (m && method === 'GET') {
    if (await limited(db, 'invite:' + ipk, 500)) return err('slow down a second', 429);
    const inv = await db.prepare('SELECT used_by, reserved_name, max_uses, personal, frozen, (personal = 1 AND NOT EXISTS (SELECT 1 FROM users WHERE id = invites.made_by)) AS orphan, (SELECT COUNT(*) FROM invite_uses WHERE code = invites.code) AS uses FROM invites WHERE code = ?').bind(m[1]).first();   // (orphan: a personal code whose maker's account is gone, which signup refuses too)
    const full = !!(inv && inviteMax(inv) && inv.uses >= inviteMax(inv));
    return json({ ok: true, valid: !!inv && !inv.used_by && !full && !inv.frozen && !inv.orphan, frozen: !!(inv && inv.frozen), used: !!(inv && inv.used_by), full, name: inv && !inv.used_by ? inv.reserved_name : null });
  }

  // search list: usernames starting with what was typed. each card shows dot, name, vehicle count and total.
  // private garages only show up on an exact match, and never with counts.
  // "*" lists every public garage, a to z, 20 at a time, to someone signed in (to anyone else it finds nothing, as any other symbol). the same rows as a
  // name's, under the same rules: a private garage is never on it (it has no exact name to match), nor are the site's own profiles. `after` is the last name the
  // list before it looked at; `next`, when there is one, is where the following 20 start
  if (path === '/api/search' && method === 'GET') {
    if (await limited(db, 'search:' + ipk, 1000)) return err('one search per second', 429);
    const q = String(url.searchParams.get('q') || '').trim().toLowerCase().replace(/^@/, ''), all = q === '*';
    if (all ? !(await currentUser(req, db)) : !/^[a-z0-9]{1,20}$/.test(q)) return json({ ok: true, results: [] });
    const results = [];
    // a look's names are sorted first (no reads), then the public ones' numbers come together (garageSums), and the rows are made in the names' order
    const look = async (rows, each) => {
      const pub = rows.filter(u => !(SITE_NAMES.includes(u.username) && u.username !== q) && !u.private), sums = await garageSums(db, pub);   // lebs.haus's own profiles only come up on their exact name (abc, not a or ab)
      for (const u of rows) { if (each) each(u);
        if (SITE_NAMES.includes(u.username) && u.username !== q) continue;
        if (u.private) { if (u.username === q) results.push({ username: u.username, color: u.color, verified: !!u.verified, sample: !!u.sample, private: true }); }   // search shows you exactly what it shows everyone else
        else { const n = sums.get(u.id);   // counts and totals: current vehicles only (a dealer's count is of the listings its page shows)
          results.push({ username: u.username, color: u.color, verified: !!u.verified, sample: !!u.sample, private: false, vehicles: n.vehicles, total: u.hide_prices || isDealer(u) ? null : n.cents, dealer: isDealer(u) }); }   // (a dealer's stock isn't an "all in" total)
        if (results.length >= 20) break; }
    };
    if (all) {
      let from = String(url.searchParams.get('after') || '').toLowerCase(), more = true; if (!/^[a-z0-9]{0,20}$/.test(from)) from = '';
      for (let n = 0; n < 8 && more && results.length < 20; n++) {   // (25 names a look, 8 looks at most: a long run of private garages can't make one search read the whole table)
        const rows = (await db.prepare("SELECT * FROM users WHERE username > ? ORDER BY username LIMIT 25").bind(from).all()).results;
        await look(rows, u => { from = u.username; });
        if (rows.length < 25 && results.length < 20) more = false;
      }
      return json({ ok: true, results, next: more ? from : '' });
    }
    const rows = (await db.prepare("SELECT * FROM users WHERE username >= ? AND username < ? ORDER BY username LIMIT 25").bind(q, q + '{').all()).results;   // (a to z; an exact name still comes first, since nothing sorts ahead of it)
    await look(rows);
    return json({ ok: true, results });
  }

  // everything below needs a logged-in user
  // backup: the whole database as one gzipped JSON file (sealed with the admin's public key once they've set one). the admin downloads it from admin tools, or a script on their computer
  // fetches it nightly with the download key (Authorization: Bearer …; only its hash is stored). left out: passwords (hash + salt),
  // sign-in sessions and one-time login links (secrets, and short-lived), rate-limit marks, and the download key itself
  if (path === '/api/backup' && method === 'GET') {
    const auth = req.headers.get('authorization') || '', key = /^Bearer\s+/i.test(auth) ? auth.replace(/^Bearer\s+/i, '').trim() : '';
    let viaKey = false;
    if (key) {
      const r = await db.prepare("SELECT v FROM settings WHERE k = 'backup_key'").first();
      if (!r || !r.v || !same(await sha256(key), String(r.v))) return err('not allowed', 403);
      viaKey = true;
    } else {
      const u = await currentUser(req, db);
      if (!u || u.role !== 'admin') return err('not allowed', 403);
    }
    const f = await backupFile(db);
    if (viaKey) await db.batch([['backup_last', String(now())], ['backup_size', String(f.body.byteLength)]].map(([k, v]) => db.prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind(k, v)));
    // sealed once the admin has set a public key (see 21-backup): x-backup-encrypted says which one this is, so the scripts that save it name and check it right
    return new Response(f.body, { headers: { 'content-type': f.type, 'content-disposition': `attachment; filename="${backupName(url.searchParams.get('d'), f.ext)}"`, 'x-backup-encrypted': f.enc ? '1' : '0', 'cache-control': 'no-store' } });
  }

  const user = await currentUser(req, db);
  if (!user) return err('log in first', 401);
  // every admin path is refused here, by its name, before any route is looked at: the gate further down (14-routes-admin-gate) covers what is joined after
  // it, which is only true while the files keep their order
  if ((path === '/api/admin' || path.startsWith('/api/admin/')) && user.role !== 'admin') return err('not allowed', 403);

  // profile → devices: every login this account has, the one asking first; a name the owner gave one; log out one, or all but this one
  if (path === '/api/devices' && method === 'GET') {
    const rows = (await db.prepare('SELECT token_hash, label, name, last_seen FROM sessions WHERE user_id = ? ORDER BY last_seen DESC').bind(user.id).all()).results;
    const id = th => th.slice(0, 16);   // (a short piece of the stored hash names a login here: it can't be used to log in)
    return json({ ok: true, devices: rows.map(r => ({ id: id(r.token_hash), label: r.label || 'device', name: r.name || '', used: r.last_seen, me: r.token_hash === user.session })).sort((a, b) => b.me - a.me) });
  }
  if (path === '/api/devices/name' && method === 'POST') {
    const id = String(body.id || '').replace(/[^0-9a-f]/g, '').slice(0, 16), name = String(body.name || '').toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 30);
    if (id.length !== 16) return err('no such device', 404);
    const r = await db.prepare("UPDATE sessions SET name = ? WHERE user_id = ? AND substr(token_hash, 1, 16) = ?").bind(name || null, user.id, id).run();
    return r.meta.changes ? json({ ok: true }) : err('no such device', 404);
  }
  if (path === '/api/devices/logout' && method === 'POST') {
    if (body.others) { await db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?').bind(user.id, user.session).run(); return json({ ok: true }); }
    const id = String(body.id || '').replace(/[^0-9a-f]/g, '').slice(0, 16);
    if (id.length !== 16 || user.session.startsWith(id)) return err('no such device', 404);   // (this device logs out with log out)
    await db.prepare("DELETE FROM sessions WHERE user_id = ? AND substr(token_hash, 1, 16) = ?").bind(user.id, id).run();
    return json({ ok: true });
  }

  // invite a friend: everyone gets one personal invite code, good for PERSONAL_INVITE_MAX people (the admin sees how many it's
  // brought in, and can pause it). asking again just returns the same code
  if (path === '/api/myinvite' && method === 'POST') {
    let iv = await db.prepare('SELECT code, frozen FROM invites WHERE made_by = ? AND personal = 1').bind(user.id).first();
    if (!iv) {
      if (await limited(db, 'mkinv:' + user.id, 3000)) return err('slow down a second', 429);
      iv = { code: randHex(INVITE_BYTES), frozen: 0 };
      await db.prepare('INSERT INTO invites (code, created, made_by, personal, max_uses) VALUES (?, ?, ?, 1, ?)').bind(iv.code, now(), user.id, PERSONAL_INVITE_MAX).run();
    }
    const uses = (await db.prepare('SELECT COUNT(*) AS n FROM invite_uses WHERE code = ?').bind(iv.code).first()).n;
    return json({ ok: true, invite: { code: iv.code, frozen: !!iv.frozen, uses } });
  }
  // (reading a garage changes nothing in it. a dealer account's first read used to delete its vin, title, registration and locked blobs: see /api/admin/dealer)
  if (path === '/api/garage' && method === 'GET') return json({ ok: true, user: me(user), vehicles: await garageOf(db, user.id, { owner: true, dealer: isDealer(user), phone: isDealer(user) ? dealerOf(user).phone : '' }) });
  if (path === '/api/garage' && method === 'POST') {
    // a save names the account its changes were made for (as): a tab still showing one account, after another signed in on the same browser, sent its changes
    // into the account the browser had then. a save made for someone else is refused, and nothing in it is kept
    if (typeof body.as === 'string' && body.as && body.as !== user.username) return err('signed in as someone else', 409);
    const skip = await applyOps(db, user.id, Array.isArray(body.ops) ? body.ops : []);   // (what was left out, for the page to say: a full garage, or a car deleted meanwhile)
    return json({ ok: true, user: me(user), vehicles: await garageOf(db, user.id, { owner: true, dealer: isDealer(user), phone: isDealer(user) ? dealerOf(user).phone : '' }), ...(skip.full || skip.gone || skip.again || skip.stale || skip.lock ? { skipped: skip } : {}) });
  }

  // the person's data key (made and locked in their own browser; the server only keeps the locked copies): set the first time, or replaced
  // after a recovery or a start-fresh. it needs their password (so a stolen login alone can't swap it), and a replace names the copy it replaces
  if (path === '/api/keys' && method === 'POST') {
    if (await limited(db, 'keys:' + user.id, 1000)) return err('slow down a second and try again', 429);
    if (await proofOver(db, user)) return err(PROOF_WAIT, 429);
    if (!(await pwCheck(db, user, body.px, body.password))) return err('that isn’t your password', 403);
    await failClear(db, 'proof:' + user.id);
    const dk = dkOk(body.dk); if (!dk) return err('that key isn’t valid');
    if (user.dk_wrapped && !body.reset && body.old !== user.dk_wrapped) return err('your key changed somewhere else. try again', 409);
    const stmts = [db.prepare('UPDATE users SET dk_salt = ?, dk_wrapped = ?, dk_rec = ?, dk_recx = ? WHERE id = ?').bind(dk.salt, dk.wrapped, dk.rec, dk.recx, user.id)];
    // (start fresh: what was locked under the old key can't be opened, so it goes. a public sold price isn't locked and stays. the count of each car's sold price
    // changes goes up, so a change still waiting on another device, locked with the old key, is left out rather than saved where nothing can open it)
    // (a start fresh changes every vehicle's private sold price, so each takes a new sold price mark: the page's own, which it puts on its copies too, else one made here)
    if (body.reset) stmts.push(db.prepare('UPDATE vehicles SET sec = NULL, vin = NULL, title = NULL, reg_expires = NULL, sold_for = NULL, sold_tag = ? WHERE user_id = ?').bind(typeof body.tag === 'string' && /^[\w.-]{1,40}$/.test(body.tag) ? body.tag : 's.' + crypto.randomUUID(), user.id));
    await db.batch(stmts);
    return json({ ok: true, user: me(await db.prepare('SELECT * FROM users WHERE id = ?').bind(user.id).first()) });
  }

  if (path === '/api/feedback' && method === 'POST') {
    const msg = String(body.msg || '').trim();
    if (msg.length < 2) return err('type a little feedback first');
    if (msg.length > 2000) return err('keep it under 2,000 characters');
    if (await limited(db, 'feedback:' + user.id, 20000)) return err('just sent one, give it a moment', 429);
    await db.prepare('INSERT INTO feedback (user_id, msg, created) VALUES (?, ?, ?)').bind(user.id, msg, now()).run();
    return json({ ok: true });
  }
  if (path === '/api/profile' && method === 'POST') {
    if ('color' in body) {
      const c = snapColor(body.color);
      if (!c) return err('pick a color');
      const taken = await db.prepare('SELECT id FROM users WHERE color = ?').bind(c).first();
      if (taken && taken.id !== user.id) return err(`${c} is taken, try a nearby shade`, 409);
      if (OFFICIAL.includes(c) && user.role !== 'admin') return err(`${c} is ${SITE_ID.name}’s own color, try a nearby shade`, 409);
      await db.prepare('UPDATE users SET color = ? WHERE id = ?').bind(c, user.id).run();
    }
    if ('email' in body) {   // optional and private: never shown to anyone else; for help getting back in (a forgotten password)
      const e = String(body.email || '').trim().toLowerCase();
      if (e && (e.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))) return err('that doesn’t look like an email');
      // (the answer below says whether an address has an account: an account gets one try every 2 seconds, sign-up's own pace for the same kind of question about a name)
      if (e && e !== (user.email || '') && await limited(db, 'email:' + user.id, 2000)) return err('slow down a second and try again', 429);
      if (e) { const t = await db.prepare('SELECT id FROM users WHERE email = ? AND id != ?').bind(e, user.id).first(); if (t) return err('that email is on another account', 409); }
      await db.prepare('UPDATE users SET email = ? WHERE id = ?').bind(e || null, user.id).run();
    }
    if ('dealer' in body && isDealer(user)) await db.prepare('UPDATE users SET dealer = ? WHERE id = ?').bind(dealerIn(body.dealer), user.id).run();   // (a dealer's website and locations)
    if ('private' in body) await db.prepare('UPDATE users SET private = ? WHERE id = ?').bind(body.private ? 1 : 0, user.id).run();
    if (body.rec_seen) await db.prepare('UPDATE users SET rec_seen = 1 WHERE id = ?').bind(user.id).run();   // (only ever turned on)
    for (const f of ['hide_prices', 'hide_owned', 'hide_items', 'hide_plates', 'hide_sold', 'plain', 'wide'])   // (plain: the site in the default accents, not their color)
      if (f in body) await db.prepare(`UPDATE users SET ${f} = ? WHERE id = ?`).bind(body[f] ? 1 : 0, user.id).run();
    if (body.password || body.npx) {
      // the new password comes as its stretched value (npx, a version 2 hash) or, from an older page, as itself (password, a version 1 hash)
      const npx = pxIn(body.npx), rawNew = String(body.password || '');
      if (!npx && rawNew.length < 8) return err('passwords need at least 8 characters');
      // prove it's you: the current password (cpx, and current for an account still on version 1; the admin can use the admin code), or, for LINK_PW_MS after an admin's
      // sign-in link opened this login, nothing: it is how someone who forgot their password gets back in. an invite code is not a password
      if (!(user.link_until > now())) {
        const cur = String(body.current || '');
        if (!cur && !body.cpx) return err(body.link ? 'the time to change it with the link is up. type your current password, or ask for a new link' : 'type your current password', 403);
        if (await proofOver(db, user)) return err(PROOF_WAIT, 429);
        const okAdm = user.role === 'admin' && !!cur && same(await sha256(cur.trim()), String(adminHash(env) || ''));
        if (!okAdm && !(await pwCheck(db, user, body.cpx, cur))) return err('that isn’t your current password', 403);
        await failClear(db, 'proof:' + user.id);
      }
      const salt = randHex(16);
      // new password, and every other device is logged out (this one stays in)
      const t = cookieToken(req), keep = t ? await sha256(t) : '';
      const dk = body.dk ? dkOk(body.dk) : null;   // (the data key locked again by the new password, made in their browser: it changes together with the password)
      // which key goes with the new password: a first one (the account had none), or the same key locked by the new password, opened with the current one. a
      // password set through a sign-in link can't open the old key, so it stays, and the locked fields wait for the recovery key, with one exception: a sample account (one
      // the admin made to hand to someone) with nothing locked at all gets a key of its own and a new recovery key, so whoever it was handed to never needs the admin's.
      // checked in the write itself: still a sample, its key still the one the page replaced (old), and not one vehicle with a locked blob. otherwise the old key stays
      const viaLink = user.link_until > now(), dkSet = !dk ? [] : !user.dk_wrapped || !viaLink ? [db.prepare('UPDATE users SET dk_salt = ?, dk_wrapped = ?, dk_rec = ?, dk_recx = ? WHERE id = ?').bind(dk.salt, dk.wrapped, dk.rec, dk.recx, user.id)]
        : body.fresh && user.sample && typeof body.old === 'string' ? [db.prepare('UPDATE users SET dk_salt = ?1, dk_wrapped = ?2, dk_rec = ?3, dk_recx = ?4, rec_seen = 0 WHERE id = ?5 AND sample = 1 AND dk_wrapped = ?6 AND NOT EXISTS (SELECT 1 FROM vehicles WHERE user_id = ?5 AND sec IS NOT NULL)').bind(dk.salt, dk.wrapped, dk.rec, dk.recx, user.id, body.old)] : [];
      // the key that comes locked by the new password has to be the one the account has now. a page open since before the key changed on another device (a start fresh, or
      // the account's first key) put its old one back, and whatever was locked since could never be opened. nothing is changed then, and the page reads the new one
      if (dk && user.dk_wrapped && !viaLink && (dk.recx || '') !== (user.dk_recx || '')) return err('your key changed somewhere else. try again', 409);
      await db.batch([db.prepare('UPDATE users SET pw_hash = ?, pw_salt = ?, pw_ver = ? WHERE id = ?').bind(npx ? await hashPx(npx, salt) : await hashPw(rawNew, salt), salt, npx ? 2 : 1, user.id),
        db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?').bind(user.id, keep),
        db.prepare('UPDATE sessions SET link_until = NULL WHERE user_id = ?').bind(user.id),   // (the link's time is used up)
        ...dkSet,
        // the admin's new password cancels the backup download key too: the key is made with an admin's sign-in alone, and lasts until another is made, so one made
        // from a sign-in that wasn't the admin's kept downloading every copy after the password that let it in had been changed. the computer that fetches the copies
        // nightly is given a new one (admin, then "make download key")
        ...(user.role === 'admin' ? [db.prepare("DELETE FROM settings WHERE k = 'backup_key'")] : [])]);
    }
    return json({ ok: true, user: me(await db.prepare('SELECT * FROM users WHERE id = ?').bind(user.id).first()) });
  }

  // delete my account: proved with the password (px, and password for an account still on version 1), never the admin's own
  if (path === '/api/account/delete' && method === 'POST') {
    if (user.role === 'admin') return err('the admin account can’t be deleted here', 400);
    const cur = String(body.password || ''), has = !!cur || !!pxIn(body.px);
    if (has && await proofOver(db, user)) return err(PROOF_WAIT, 429);
    if (!has || !(await pwCheck(db, user, body.px, cur))) return err('that isn’t your password', 403);
    await deleteUser(db, user.id);
    return json({ ok: true }, 200, { 'set-cookie': cookieGone });
  }

  // ----- admin only from here -----
  if (user.role !== 'admin') return err('not allowed', 403);

  if (path === '/api/admin' && method === 'GET') {
    // every read goes out in one batch (one round trip to the database, not twelve in a row), and so do the two writes after it
    const q = x => db.prepare(x);
    const [rInv, rNames, rUsers, rWait, rFeed, rPlates, rSeen, rHot, rBk, ...rX] = await db.batch([
      q('SELECT i.code, i.created, i.reserved_name, i.color, i.used_at, (i.used_by IS NOT NULL) AS used, u.username AS used_by, (SELECT username FROM users WHERE id = i.made_by) AS made_by, i.max_uses, (SELECT COUNT(*) FROM invite_uses x WHERE x.code = i.code) AS uses FROM invites i LEFT JOIN users u ON u.id = i.used_by WHERE COALESCE(i.personal, 0) = 0 ORDER BY i.created DESC'),
      q('SELECT name, kind FROM names ORDER BY kind, name'),
      q('SELECT u.username, u.role, u.color, u.verified, u.sample, u.kind, u.created, i.code AS inv_code, i.frozen AS inv_frozen, (SELECT COUNT(*) FROM invite_uses x WHERE x.code = i.code) AS inv_uses FROM users u LEFT JOIN invites i ON i.made_by = u.id AND i.personal = 1 AND u.role != \'admin\' ORDER BY (u.role = \'admin\') DESC, (u.username = \'dude\') DESC, u.created'),   // (the admin's own row first, then the garage a site starts with, then everyone in the order they joined: the starting garage is made before the admin signs up, and was first) (an admin invites from this page, so their own row has no invite: none to count, none to pause)
      q('SELECT id, ig, email, msg, name, color, created FROM waitlist ORDER BY created DESC'),
      q('SELECT f.id, f.msg, f.created, u.username, u.color FROM feedback f LEFT JOIN users u ON u.id = f.user_id ORDER BY f.created DESC'),
      q('SELECT p.id, p.state, p.name, p.created, u.username, u.color FROM plate_requests p LEFT JOIN users u ON u.id = p.user_id ORDER BY p.created DESC'),
      q("SELECT v FROM settings WHERE k = 'waitlist_seen'"),
      q('SELECT u.username FROM invites i JOIN users u ON u.id = i.made_by WHERE i.personal = 1 AND (SELECT COUNT(*) FROM invite_uses x WHERE x.code = i.code) > 5 AND (SELECT COUNT(*) FROM invite_uses x WHERE x.code = i.code) > COALESCE(i.seen_uses, 0)'),
      q("SELECT k, v FROM settings WHERE k IN ('backup_key', 'backup_last', 'backup_size', 'backup_kid', 'backup_pq', 'backup_cloud_last', 'backup_cloud_size')"), ...ADMIN_READS.map(r => q(r[1]))]);
    const invites = rInv.results, names = rNames.results, users = rUsers.results, waitlist = rWait.results, feedback = rFeed.results, plates = rPlates.results;
    // what was new since the admin last looked, read above before it is marked seen below: the time they last looked (each card with something newer wears a red dot),
    // and the people whose personal code has gone past 5 uses since then (the same test /api/me lights the badge with)
    const seen = +((rSeen.results[0]) || {}).v || 0;
    const hot = rHot.results.map(r => r.username);
    // opening the admin tab counts as seeing them (and seeing how far each personal invite code has gone)
    await db.batch([
      q('UPDATE invites SET seen_uses = (SELECT COUNT(*) FROM invite_uses x WHERE x.code = invites.code) WHERE personal = 1'),
      q("INSERT INTO settings (k, v) VALUES ('waitlist_seen', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(String(now()))]);
    const bk = Object.fromEntries(rBk.results.map(r => [r.k, r.v]));
    // (cloud: when the nightly copy was last saved into the storage bucket, and its size; null where the site has no bucket. the nightly job has always kept
    // the two, but nothing showed them: admin's "last copy" is the last one fetched with the download key, so a nightly job that had stopped working showed nowhere)
    const late = backupLate(bk, env);
    const backup = { key: !!bk.backup_key, last: bk.backup_last ? +bk.backup_last : null, late: late.key, size: bk.backup_size ? +bk.backup_size : null, kid: bk.backup_kid || null, pq: !!bk.backup_pq,
      cloud: env.BACKUPS ? { last: bk.backup_cloud_last ? +bk.backup_cloud_last : null, size: bk.backup_cloud_size ? +bk.backup_cloud_size : null, late: late.cloud } : null };
    return json({ ok: true, invites, names, users, waitlist, feedback, plates, ...Object.fromEntries(ADMIN_READS.map((r, i) => [r[0], rX[i].results])), backup, seen, hot, site: await siteSettings(db) });   // (ADMIN_READS: a site's own rows)
  }
  if (path === '/api/admin/site' && method === 'POST') {
    if (typeof siteExtraSet === 'function') { const e = await siteExtraSet(body, db); if (e) return e; }   // (a site's own extra settings)
    if ('cardanim' in body) await db.prepare("INSERT INTO settings (k, v) VALUES ('cardanim', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(body.cardanim ? '1' : '0').run();
    if ('bg' in body) await db.prepare("INSERT INTO settings (k, v) VALUES ('bg', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(BG_OPTS.includes(body.bg) ? body.bg : SITE_DEF.bg).run();   // light background: #f8f8f8, the earlier warm #f4f2ee, or #f6f5f3 halfway between
    if ('fulllogo' in body) await db.prepare("INSERT INTO settings (k, v) VALUES ('fulllogo', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(body.fulllogo ? '1' : '0').run();   // the house on the wordmark, always (on) or only for the easter egg (off)
    if ('shadows' in body) await db.prepare("INSERT INTO settings (k, v) VALUES ('shadows', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(body.shadows ? '1' : '0').run();
    if ('corners' in body) await db.prepare("INSERT INTO settings (k, v) VALUES ('corners', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(['g1', 'square'].includes(body.corners) ? body.corners : 'g2').run();   // every rounded box's corners: g2 (the default), g1 or square
    if ('noplates' in body) {   // the plates (state|look, lowercase) left out of the logged-out page's random rotation; the rest stay in
      const a = body.noplates;
      if (!Array.isArray(a) || a.length > 300 || a.some(x => typeof x !== 'string' || !/^[a-z ]{1,40}\|[a-z0-9]{0,30}$/.test(x))) return err('that plate list isn’t right');
      await db.prepare("INSERT INTO settings (k, v) VALUES ('noplates', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(JSON.stringify([...new Set(a)])).run();
    }
    if ('onplates' in body) {   // the plates (state|look, lowercase) in the logged-out page's random rotation only when listed here (the motorcycle plate; the rest are in unless they're in noplates)
      const a = body.onplates;
      if (!Array.isArray(a) || a.length > 300 || a.some(x => typeof x !== 'string' || !/^[a-z ]{1,40}\|[a-z0-9]{0,30}$/.test(x))) return err('that plate list isn’t right');
      await db.prepare("INSERT INTO settings (k, v) VALUES ('onplates', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(JSON.stringify([...new Set(a)])).run();
    }
    if ('homecars' in body) {   // the home page's cars: name, years, where it shows, colors ('pts', or [name, #hex or '' (paint to sample), first year, last year, the name on the card]), plates [state, look], stripes, interiors, the third card's price and items
      const yr = n => n === null || n === undefined || n === 0 || (Number.isInteger(n) && n > 1880 && n < 2100), str = (v, n) => typeof v === 'string' && v.length <= n, hex = v => /^#[0-9a-f]{6}$/.test(v || '');
      const color = x => Array.isArray(x) && x.length >= 2 && x.length <= 5 && str(x[0], 60) && (hex(x[1]) || x[1] === '') && yr(x[2]) && yr(x[3]) && (!x[2] || !x[3] || x[2] <= x[3]) && (x[4] === undefined || x[4] === null || str(x[4], 80));
      const colors = v => v === undefined || ['p911', 'pts', 'f650', 'r911'].includes(v) || (Array.isArray(v) && v.length <= 800 && v.every(color));   // (the three old preset names: a list saved before they were made the cars' own)
      const odds = o => o === undefined || (Array.isArray(o) && o.length <= 800 && o.every(x => x === null || (Number.isInteger(x) && x >= 0 && x <= 100)));
      const cents = n => Number.isInteger(n) && n >= 0 && n <= 1e10;
      const third = t => t === undefined || (t && typeof t === 'object' && cents(t.lo) && cents(t.hi) && /^\d{4}-\d\d-\d\d$/.test(t.since || '') && Array.isArray(t.items) && t.items.length <= 10
        && t.items.every(x => x && str(x.n, 80) && Array.isArray(x.s) && x.s.length <= 5 && x.s.every(w => str(w, 80)) && cents(x.p)));
      const a = body.homecars, ok = Array.isArray(a) && a.length >= 1 && a.length <= 40 && a.every(c => c && str(c.n, 80) && Array.isArray(c.y) && c.y.length === 2 && c.y.every(n => Number.isInteger(n) && n > 1880 && n < 2100)
        && str(c.w, 80) && str(c.note, 200) && c.c !== undefined && colors(c.c) && colors(c.b)
        && (c.fx === undefined || [1, 2, 3].includes(c.fx)) && (c.m === undefined || ['', 'per', 'pts'].includes(c.m))
        && [c.o, c.ob, c.io, c.so].every(odds)   // (odds: a percent or nothing per choice)
        && (c.i === undefined || (Array.isArray(c.i) && c.i.length <= 200 && c.i.every(x => Array.isArray(x) && (x.length === 2 || x.length === 3 || x.length === 5) && str(x[0], 60) && hex(x[1]) && (x.length < 3 || str(x[2], 60)) && (x.length < 5 || (yr(x[3]) && yr(x[4]))))))   // (its interiors: [name, #hex], maybe the color it goes with and that color's years)
        && (c.sd === undefined || typeof c.sd === 'boolean')   // (its accents only where the color line fits them)
        && (c.s === undefined || (Array.isArray(c.s) && c.s.length <= 50 && c.s.every(x => Array.isArray(x) && x.length === 3 && str(x[0], 60) && hex(x[1]) && str(x[2], 60))))   // (its stripes: [name, #hex, the color it goes with or ''])
        && third(c.t)
        && Array.isArray(c.p) && c.p.length <= 30 && c.p.every(x => Array.isArray(x) && x.length === 2 && /^[a-z ]{1,40}$/.test(x[0]) && /^[a-z0-9]{0,30}$/.test(x[1])));
      if (!ok) return err('that vehicle list isn’t right');
      await db.prepare("INSERT INTO settings (k, v) VALUES ('homecars', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(JSON.stringify(a)).run();
    }
    if ('colors' in body) {   // the admin's named colors: {e, i}, each a list of [name (lowercase, not a hex), #rrggbb], a name once per list
      const o = body.colors, okList = a => Array.isArray(a) && a.length <= 1500 && a.every(x => Array.isArray(x) && x.length === 2 && typeof x[0] === 'string' && x[0].length >= 1 && x[0].length <= 56 && x[0] === x[0].toLowerCase().trim() && x[0][0] !== '#' && typeof x[1] === 'string' && /^#[0-9a-f]{6}$/.test(x[1])) && new Set(a.map(x => x[0])).size === a.length;
      if (!o || typeof o !== 'object' || !okList(o.e) || !okList(o.i)) return err('that color list isn’t right');
      await db.prepare("INSERT INTO settings (k, v) VALUES ('colors', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(JSON.stringify({e: o.e, i: o.i})).run();
    }
    if ('dcolordel' in body) {   // a color taken off the lists: a saved one (the shared lists' and the admin's) by list, name and make ('' for the main list) is deleted; a built-in one (`builtin`) goes in `coloff`, which the lists skip. cars keep their own hex
      const d = body.dcolordel || {}, l = COL_LISTS.includes(d.l) ? d.l : 'e', n = String(d.n || '').toLowerCase().trim(), mk = String(d.mk || '').toLowerCase().trim();
      if (!n) return err('which color?');
      const less = old => { let o = null; try { o = JSON.parse(old || 'null'); } catch (e) {} if (!o || !Array.isArray(o[l])) return null;
        const keep = o[l].filter(x => !(Array.isArray(x) && x[0] === n && (x[2] || '') === mk)); if (keep.length === o[l].length) return null; o[l] = keep; return JSON.stringify(o); };
      await settingChange(db, 'dcolors', less); if (l !== 'w') await settingChange(db, 'colors', less);
      // (kept in `coldel`, "list|make|name": a removed color is never offered for review again from a car that still has it)
      await settingChange(db, 'coldel', old => { const o = jsonList(old), dk = l + '|' + mk + '|' + n; return o.includes(dk) || o.length >= 3000 ? null : JSON.stringify(o.concat(dk)); });
      if (d.builtin && !mk && l !== 'w') await settingChange(db, 'coloff', old => { let o = null; try { o = JSON.parse(old || 'null'); } catch (e) {} if (!o || !Array.isArray(o.e) || !Array.isArray(o.i)) o = {e: [], i: []};
        if (o[l].includes(n) || o[l].length >= 3000) return null; o[l].push(n); return JSON.stringify(o); });
    }
    return json({ ok: true, site: await siteSettings(db) });
  }
  // the named colors on dealers' cars that the shared lists don't have as they are, for the admin to review: read only when asked for, never as admin opens.
  // each is [list, make, name, #rrggbb] and nothing else (no vehicle, no account), once however many cars have it. left out here: one dismissed before (`colno`), a
  // name taken off the lists (`coldel`, `coloff`), and one the shared lists already hold with that hex. the page leaves out the rest (the built-in lists are the page's)
  if (path === '/api/admin/colors/new' && method === 'GET') {
    const [rv, rs] = await db.batch([db.prepare("SELECT v.name, v.paint, v.paint2, v.paint_name, v.interior, v.interior2, v.interior_name, v.dealer FROM vehicles v JOIN users u ON u.id = v.user_id WHERE u.kind = 'dealer'"),
      db.prepare("SELECT k, v FROM settings WHERE k IN ('dcolors', 'colors', 'colno', 'coldel', 'coloff')")]);
    const g = k => ((rs.results || []).find(r => r.k === k) || {}).v, obj = k => { try { const o = JSON.parse(g(k) || 'null'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } };
    const dc = dcolorsClean(obj('dcolors')), adm = obj('colors'), off = obj('coloff'), no = new Set(jsonList(g('colno'))), del = new Set(jsonList(g('coldel')));
    const has = new Set(); for (const l of COL_LISTS) for (const x of dc[l]) has.add(l + '|' + (x[2] || '') + '|' + x[0] + '|' + String(x[1]).toLowerCase());
    for (const l of ['e', 'i']) for (const x of (Array.isArray(adm[l]) ? adm[l] : [])) if (Array.isArray(x)) has.add(l + '||' + x[0] + '|' + String(x[1]).toLowerCase());
    const seen = new Set(), rows = [];
    for (const v of rv.results || []) for (const x of dcolorRows(v)) {
      const [l, mk, n, h] = x, k = l + '|' + mk + '|' + n + '|' + h, pl = l === 'w' ? 'e' : l;   // (a wheel's name the paints' list had taken off stays off: wheels were kept with the paints before)
      if (seen.has(k)) continue; seen.add(k);
      if (no.has(k) || has.has(k) || del.has(l + '|' + mk + '|' + n) || del.has(pl + '|' + mk + '|' + n) || (Array.isArray(off[pl]) && off[pl].includes(n))) continue;
      if (rows.length < 2000) rows.push(x);
    }
    return json({ ok: true, rows });
  }
  // a color approved: added to the shared list of its kind for its make, or its hex replaced there. cars keep the hex they were saved with. `of`: [name, hex] as it was on
  // the car, when the admin changed either before approving, so the one on the car isn't offered again
  if (path === '/api/admin/colors/add' && method === 'POST') {
    const c = colorIn(body); if (!c) return err('that color isn’t right');
    const was = Array.isArray(body.of) ? colorIn({ l: c.l, mk: c.mk, n: String(body.of[0] || ''), h: String(body.of[1] || '') }) : null;
    { const off = await db.prepare("SELECT v FROM settings WHERE k = 'coloff'").first(); let o = null; try { o = JSON.parse((off || {}).v || 'null'); } catch (e) {}
      const pl = c.l === 'w' ? 'e' : c.l; if (o && Array.isArray(o[pl]) && o[pl].includes(c.n)) return err('“' + c.n + '” was taken off the lists'); }
    let out = null, full = false;
    const done = await settingChange(db, 'dcolors', old => { let o = null; try { o = JSON.parse(old || 'null'); } catch (e) {} o = dcolorsClean(o); out = o; full = false;
      const x = c.mk ? [c.n, c.h, c.mk] : [c.n, c.h], j = o[c.l].findIndex(y => y[0] === c.n && (y[2] || '') === c.mk);
      if (j >= 0) { if (String(o[c.l][j][1]).toLowerCase() === c.h) return null; o[c.l][j] = x; } else { if (o[c.l].length >= COL_MAX) { full = true; return null; } o[c.l].push(x); }
      return JSON.stringify(o); });
    if (full) return err('that list is full');
    if (!done) return err('couldn’t save that. try again', 409);
    if (was && colorKey(was) !== colorKey(c)) await colorNo(db, was);
    return json({ ok: true, dcolors: out });
  }
  // a color dismissed: kept by its list, make, name and hex, so that one isn't offered again (the same name with another hex is). the car isn't touched
  if (path === '/api/admin/colors/no' && method === 'POST') {
    const c = colorIn(body); if (!c) return err('that color isn’t right');
    return (await colorNo(db, c)) ? json({ ok: true }) : err('couldn’t save that. try again', 409);
  }
  if (path === '/api/admin/backupkey' && method === 'POST') {   // a new download key (the one the nightly script on the admin's computer fetches the copies with), shown once; the old one stops working
    const key = randHex(32);
    await db.prepare("INSERT INTO settings (k, v) VALUES ('backup_key', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(await sha256(key)).run();
    return json({ ok: true, key });
  }
  // the public half of the key the admin made in their browser: from then on every backup is sealed with it (see 21-backup). the answer carries a short sealed sample,
  // so the page can open it with the private key it still holds and be sure this server's sealing and the page's key agree before it lets go of the key. {off: true} undoes it
  if (path === '/api/admin/backuppub' && method === 'POST') {
    const put = (k, v) => v == null ? db.prepare('DELETE FROM settings WHERE k = ?').bind(k) : db.prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind(k, v);
    // once a key is set, changing it or turning encryption off takes the admin code as well as the admin's sign-in: with only a stolen sign-in, the next backup
    // could otherwise be had unsealed, or sealed to someone else's key. the one exception: switching off the key set in the last BACKUP_UNDO ms (the page does that by itself when
    // the server's sealed sample doesn't open with the key just checked)
    const had = await db.prepare("SELECT k, v FROM settings WHERE k IN ('backup_kid', 'backup_at')").all(), hv = k => (had.results.find(r => r.k === k) || {}).v;
    const fresh = body.off === true && hv('backup_kid') && now() - (+hv('backup_at') || 0) < BACKUP_UNDO;
    if (hv('backup_kid') && !fresh) { const no = await adminCodeNo(db, env, user, body.code); if (no) return no; }
    if (body.check === true) return json({ ok: true });   // (the page asks first whether the code is right, before a new key is made)
    if (body.off === true) { await db.batch([put('backup_pub', null), put('backup_pq', null), put('backup_kid', null), put('backup_at', null), put('backup_new', null)]); return json({ ok: true, kid: null }); }
    // a new key is set in two steps. first its two public halves (from tools/backup/key.js): they're kept aside (backup_new) and a short check file is sealed with
    // them, holding a random code. second, the code: only someone holding the private key can read it, so nothing is turned on until the key is shown to open what the server
    // seals. the check is good for an hour, and the admin code is needed at the first step (when a key is already set), so a stolen sign-in alone can't swap the key
    if (typeof body.confirm === 'string') {
      const row = await db.prepare("SELECT v FROM settings WHERE k = 'backup_new'").first(); let n = null; try { n = JSON.parse((row || {}).v || 'null'); } catch (e) {}
      if (!n || now() - n.at > 3600000) return err('that check has run out. start again', 410);
      if (await failTry(db, 'bkcheck:' + user.id) > FAIL_MAX) return err('too many tries. wait a few minutes and try again', 429);
      if (!same(await sha256(body.confirm.trim().toLowerCase()), n.chk)) return err('that isn’t the code in the check file', 403);
      await db.batch([put('backup_pub', n.pub), put('backup_pq', n.pq), put('backup_kid', n.kid), put('backup_at', String(now())), put('backup_new', null)]);
      return json({ ok: true, kid: n.kid });
    }
    let spki, pq;
    try { spki = unb64(body.pub); pq = unb64(body.pq); } catch (e) { return err('that isn’t a key'); }
    let key; try { key = await crypto.subtle.importKey('spki', spki, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']); await crypto.subtle.importKey('spki', pq, PQ_ALG, false, ['encapsulateBits']); } catch (e) { return err('that isn’t a key'); }
    if (!(key.algorithm.modulusLength >= BACKUP_BITS && key.algorithm.modulusLength <= 8192)) return err('that key is the wrong size');
    const kid = hex(await pqKid(spki, pq)), code = [...crypto.getRandomValues(new Uint8Array(8))].map(x => 'abcdefghjkmnpqrstuvwxyz'[x % 23]).join('');
    const sample = await sealBackup2(spki, pq, enc.encode('backup key check ' + kid + ' ' + code));
    await db.prepare("INSERT INTO settings (k, v) VALUES ('backup_new', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(JSON.stringify({ pub: b64(spki), pq: b64(pq), kid, chk: await sha256(code), at: now() })).run();
    return json({ ok: true, kid, sample: b64(new Uint8Array(sample)) });
  }
  if (path === '/api/admin/invite' && method === 'POST') {
    const code = randHex(INVITE_BYTES), rn = String(body.reserved_name || '').trim().toLowerCase() || null;
    if (rn && !SHORT_RE.test(rn)) return err('held names are 1–20 lowercase letters and numbers');   // (the admin's own invite may hold a name shorter than the 3-letter minimum)
    if (rn && subTaken(rn)) return err('that name is kept for the site’s own addresses');   // (an invite can't hold what no account can be)
    // a group invite: one link for up to max_uses people (2 to 1000); it can't hold a name (that's one person's)
    const max = body.max_uses == null ? null : Math.round(Number(body.max_uses));
    if (max != null && !(max >= 2 && max <= 1000)) return err('a group invite is for 2 to 1000 people');
    if (max != null && rn) return err('a group invite can’t hold a name');
    await db.prepare('INSERT INTO invites (code, created, reserved_name, max_uses) VALUES (?, ?, ?, ?)').bind(code, now(), rn, max).run();
    return json({ ok: true, code });
  }
  if (path === '/api/admin/invitefreeze' && method === 'POST') {   // pause (or unpause) someone's personal invite code
    const u = await db.prepare('SELECT id FROM users WHERE username = ?').bind(String(body.username || '').toLowerCase()).first();
    if (!u) return err('no one goes by that name', 404);
    const r = await db.prepare('UPDATE invites SET frozen = ? WHERE made_by = ? AND personal = 1').bind(body.on ? 1 : 0, u.id).run();
    if (!r.meta.changes) return err('they haven’t made an invite code yet', 404);
    return json({ ok: true });
  }
  // the admin adding cars to someone's garage from a csv: what's there (for the preview to leave out what's already in it), then the cars, a save at a time.
  // only new vehicles and their items, never a change or a delete; the vin, title, registration date and sold price are dropped (they lock with the owner's key,
  // which no one else has: the person adds those themselves)
  // "only new" is checked here, not left to the page: a vehicle or item whose id is already in the database is left out (it was saved over: a member's car
  // could be renamed through this route), and an item goes in only with its own new vehicle, in the same request (so nothing is ever added to a car that was there).
  // a request holds whole cars, ADMIN_ADD_MAX changes at most: a car and up to ADMIN_ADD_MAX - 1 of its items
  if (path === '/api/admin/garage' && method === 'GET') {
    const u = await db.prepare('SELECT id, kind, dealer FROM users WHERE username = ?').bind(String(url.searchParams.get('u') || '')).first();
    if (!u) return err('no such user', 404);
    const vs = (await db.prepare('SELECT name, bought, price, ord FROM vehicles WHERE user_id = ?').bind(u.id).all()).results;
    // (order: each one's place, so the cars added go after the garage's last, in the file's order, as an import into your own garage does)
    // (places: a dealer's own, as their garage's page has them: a listing with no plate and no state is counted on the first, so a file's units are read there)
    return json({ ok: true, kind: isDealer(u) ? 'dealer' : 'person', places: isDealer(u) ? dealerOf(u).places : [], vehicles: vs.map(v => ({ name: v.name, bought: v.bought, price: v.price, order: v.ord })) });
  }
  if (path === '/api/admin/garage' && method === 'POST') {
    const u = await db.prepare('SELECT id FROM users WHERE username = ?').bind(String(body.username || '')).first();
    if (!u) return err('no such user', 404);
    const all = (Array.isArray(body.ops) ? body.ops : []).slice(0, ADMIN_ADD_MAX).filter(o => o && (o.kind === 'vehicle' || o.kind === 'item') && !o.op && o.fields && typeof o.fields === 'object' && clip(o.id, 40))
      .map(o => { const f = ownFields(o.fields); if (o.kind === 'vehicle') for (const k of ['vin', 'title', 'reg_expires', 'sold_for', 'sec']) delete f[k]; return { kind: o.kind, id: clip(o.id, 40), fields: f, ...(o.kind === 'vehicle' ? { srev: '' } : {}) }; });   // (a public sold price is kept: it isn't locked. every one is a new car, so its sold price has no changes yet: srev '')
    const ids = k => all.filter(o => o.kind === k).map(o => o.id);
    const have = new Set([...(await inRows(db, 'SELECT id FROM vehicles WHERE id IN (?*)', ids('vehicle'))).map(r => 'v:' + r.id), ...(await inRows(db, 'SELECT id FROM items WHERE id IN (?*)', ids('item'))).map(r => 'i:' + r.id)]);
    const fresh = new Set(), ops = [];
    for (const o of all) { const key = (o.kind === 'vehicle' ? 'v:' : 'i:') + o.id; if (have.has(key)) continue; have.add(key);   // (already there, or twice in this request: the first one only)
      if (o.kind === 'vehicle') fresh.add(o.id); else if (!fresh.has(clip(o.fields.vehicle, 40))) continue;
      ops.push(o); }
    const n = () => db.prepare('SELECT COUNT(*) AS n FROM vehicles WHERE user_id = ?').bind(u.id).first().then(r => r.n), before = await n();
    await applyOps(db, u.id, ops, ADMIN_ADD_MAX);   // (the owner's own checks and limits: a car over VEH_MAX is skipped, so "added" can be fewer than sent)
    return json({ ok: true, added: (await n()) - before });
  }
  if (path === '/api/admin/dealer' && method === 'POST') {   // a dealer account: its garage is drawn as listings (see dealerOf). its cars keep their listing details if it's turned off and on again
    // (turned on: prices and sold cars show, which a person's new account hides by default; time owned is hidden, it means nothing for stock. they can change these in their profile)
    // the switch can be pressed back with nothing lost. turned on, the person's own four switches (prices, sold, time owned, items) are kept aside in
    // users.hide_was; turned off, they come back as they were (an account made a dealer before they were kept gets a person's defaults: prices hidden, the rest shown).
    // nothing of the person's is deleted either way: their vin, title, registration and sold price stay in their locked blobs, unseen while the account is a dealer's
    // (a clean-up used to delete them the first time a dealer account's garage was read, so one press on the wrong person cost them those for good, and pressing it
    // back left their sold cars, time owned and items showing whatever they had chosen). a press that changes nothing (already a dealer, or not one) is answered
    // and nothing more: it used to set the switches again and copy each car's details over newer ones
    const who = await db.prepare("SELECT id, kind, hide_prices, hide_sold, hide_owned, hide_items, hide_was FROM users WHERE username = ? AND role != 'admin'").bind(String(body.username || '').toLowerCase()).first();
    if (!who) return err('no one goes by that name', 404);
    if (isDealer(who) === !!body.on) return json({ ok: true });
    // the switch and every vehicle's details are one batch, at the end: the database takes them all or none, and cloudflare counts a batch as one query. they went one
    // query a vehicle, past the 50 a request may make on its free plan, so a large garage stopped part way with the account already switched, and another press did nothing more
    const sets = [];
    if (body.on) sets.push(db.prepare("UPDATE users SET kind = 'dealer', hide_was = ?, hide_prices = 0, hide_sold = 0, hide_owned = 1 WHERE id = ?").bind(JSON.stringify([who.hide_prices, who.hide_sold, who.hide_owned, who.hide_items].map(x => x ? 1 : 0)), who.id));
    else { const a = jsonOf(who.hide_was), w = Array.isArray(a) && a.length === 4 ? a.map(x => x ? 1 : 0) : [1, 0, 0, 0];
      sets.push(db.prepare('UPDATE users SET kind = NULL, hide_was = NULL, hide_prices = ?, hide_sold = ?, hide_owned = ?, hide_items = ? WHERE id = ?').bind(w[0], w[1], w[2], w[3], who.id)); }
    // a dealer's wheels, brakes, engine and transmission live in its listing (vehicles.dealer), a person's in specs (vehicles.specs): each car's are copied into the
    // kind it is becoming, the kind it was being the newer (what was last edited); where it had none, the other's stay. both are kept. a wheel or brakes that are the same
    // either way (a two-tone wheel's first color, ceramics' caliper color) keep the listing's fuller one
    const ow = who;
    const cars = (await db.prepare('SELECT id, dealer, specs FROM vehicles WHERE user_id = ?').bind(ow.id).all()).results || [];
    const BRK = dict({ pscb: '#fdfdfd', pccb: '#ffdd52', black: '#111111', gunmetal: '#55595e', silver: '#dfdfdf', red: '#e73432', yellow: '#fae826' });   // (the caliper picker's colors, BRK_COLORS on the page)
    for (const c of cars) {
      const d = jsonOf(c.dealer) || {}, sp = jsonOf(c.specs) || {};
      if (body.on) {
        const b = Array.isArray(sp.brake) ? String(sp.brake[1] || '') : '', brakes = b === 'red' ? 's' : DEALER_BRAKES.includes(b) || /^pccb (black|red|silver|gunmetal|yellow)$/.test(b) ? b : '';
        const dw = Array.isArray(d.wheel) ? (Array.isArray(d.wheel[0]) ? d.wheel[0][0] : d.wheel[0]) : null, same = sp.wheel && dw === sp.wheel[0] && String(d.wheel[1] || '') === String(sp.wheel[1] || '');
        const dbk = String(d.brakes || ''), dpm = dbk.match(/^pccb ([a-z]+)$/), sameB = brakes && (brakes === dbk || (b === dbk && dpm));
        const nd = Object.assign({}, d, { wheel: same ? d.wheel : sp.wheel || d.wheel || null, brakes: sameB ? dbk : brakes || dbk, brake: !brakes && Array.isArray(sp.brake) && sp.brake[0] ? sp.brake : d.brake || null,   /* (a caliper color the fixed choices don't have) */ engine: sp.engine || d.engine || '', transmission: sp.transmission || d.transmission || '', unit: sp.unit || d.unit || '' });   // (a build number goes with them, both ways)
        const out = vdealerIn(nd); if (out !== c.dealer) sets.push(db.prepare('UPDATE vehicles SET dealer = ? WHERE id = ? AND user_id = ?').bind(out, c.id, ow.id));
      } else {
        const w = Array.isArray(d.wheel) ? d.wheel.slice(0, 2) : null;   // (a two-tone wheel stays two-tone: a person's wheel can be one too. it was cut to its first color here, so a person's own two-tone wheel lost its second color when the switch was pressed and pressed back)
        const pm = String(d.brakes || '').match(/^pccb ([a-z]+)$/), bk = d.brakes === 's' ? 'red' : d.brakes || '', brake = Array.isArray(d.brake) && d.brake[0] ? d.brake : pm ? [BRK[pm[1]], d.brakes] : BRK[bk] ? [BRK[bk], bk] : null;   // (a color of their own first)
        const out = vspecsIn({ transmission: d.transmission || sp.transmission, engine: d.engine || sp.engine, wheel: w || sp.wheel, brake: brake || sp.brake, unit: d.unit || sp.unit });
        if (out !== (c.specs || null)) sets.push(db.prepare('UPDATE vehicles SET specs = ? WHERE id = ? AND user_id = ?').bind(out, c.id, ow.id));
      }
    }
    await db.batch(sets);
    return json({ ok: true });
  }
  if (path === '/api/admin/sample' && method === 'POST') {   // the sample badge: a garage the admin made to show someone what theirs could look like. it says so beside the name, in the verified badge's place
    const r = await db.prepare('UPDATE users SET sample = ? WHERE username = ?').bind(body.on ? 1 : 0, String(body.username || '').toLowerCase()).run();
    if (!r.meta.changes) return err('no one goes by that name', 404);
    return json({ ok: true });
  }
  if (path === '/api/admin/verify' && method === 'POST') {   // the verified badge: lebs.haus vouches that a garage is real
    const r = await db.prepare('UPDATE users SET verified = ? WHERE username = ?').bind(body.on ? 1 : 0, String(body.username || '').toLowerCase()).run();
    if (!r.meta.changes) return err('no one goes by that name', 404);
    return json({ ok: true });
  }
  if (path === '/api/admin/invite/color' && method === 'POST') {   // pick the color someone gets when they use this invite (blank clears it)
    const inv = await db.prepare('SELECT used_by, reserved_name, max_uses FROM invites WHERE code = ?').bind(String(body.code || '')).first();
    if (!inv || inv.used_by) return err('that invite is already used');
    if (inv.max_uses) return err('a group invite can’t hold a color');
    const raw = String(body.color || '').trim();
    const c = raw ? snapColor(raw) : null;
    if (raw && !c) return err('colors are hex, like #090');
    // lebs.haus's own colors only go to their own profiles: an invite holding @abc can carry #abc (same for @123 and @025)
    if (OFFICIAL.includes(c) && c !== '#' + inv.reserved_name) return err(`${c} is ${SITE_ID.name}’s own color`, 409);
    if (c && await db.prepare('SELECT 1 FROM users WHERE color = ?').bind(c).first()) return err(`${c} is already someone’s color`, 409);
    if (c && await db.prepare('SELECT 1 FROM invites WHERE color = ? AND used_by IS NULL AND code != ?').bind(c, String(body.code)).first()) return err(`${c} is held by another invite`, 409);
    await db.prepare('UPDATE invites SET color = ? WHERE code = ?').bind(c, String(body.code)).run();
    return json({ ok: true, color: c });
  }
  if (path === '/api/admin/feedback/delete' && method === 'POST') {
    await db.prepare('DELETE FROM feedback WHERE id = ?').bind(+body.id || 0).run();
    return json({ ok: true });
  }
  if (path === '/api/admin/plates/delete' && method === 'POST') {
    await db.prepare('DELETE FROM plate_requests WHERE id = ?').bind(+body.id || 0).run();
    return json({ ok: true });
  }
  if (path === '/api/admin/waitlist/delete' && method === 'POST') {
    await db.prepare('DELETE FROM waitlist WHERE id = ?').bind(+body.id || 0).run();
    return json({ ok: true });
  }
  if (path === '/api/admin/invite/delete' && method === 'POST') {
    // unused invites, and ones used by an account that's since been deleted (invites of current members stay as a record)
    // (a group invite can always go: its link stops working, and the people who joined with it keep their accounts)
    const c = String(body.code || '');
    await db.batch([
      db.prepare('DELETE FROM invite_uses WHERE code = ? AND code IN (SELECT code FROM invites WHERE max_uses IS NOT NULL)').bind(c),
      db.prepare('DELETE FROM invites WHERE code = ? AND (used_by IS NULL OR used_by NOT IN (SELECT id FROM users))').bind(c)]);
    return json({ ok: true });
  }
  if (path === '/api/admin/names' && method === 'POST') {
    const name = String(body.name || '').trim().toLowerCase().replace(/^@/, '');
    if (!SHORT_RE.test(name)) return err('names are 1–20 lowercase letters and numbers');   // (admin only: a held name can be shorter than the 3-letter minimum)
    if (body.remove) await db.prepare('DELETE FROM names WHERE name = ?').bind(name).run();
    else await db.prepare('INSERT INTO names (name, kind) VALUES (?, ?) ON CONFLICT(name) DO UPDATE SET kind = excluded.kind').bind(name, body.kind === 'blocked' ? 'blocked' : 'reserved').run();
    return json({ ok: true });
  }
  // the newest version of the code this site is built from: read from the repository site.json's "source" names (a github.com one: the version's own line in its
  // app/js/05x-version-and-names.js), for admin's settings to show beside this site's. asked only when the admin page is open, kept an hour, and nothing about the site or its
  // people goes with the request. no "source", or one that isn't on github.com: no answer, and nothing is fetched
  if (path === '/api/admin/latest' && method === 'GET') {
    const m = /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+?)\/?$/i.exec(SITE_ID.source || ''); if (!m) return json({ ok: true });
    // (what's kept names the repository it was read from, so a changed "source" isn't answered with the old one's version; an answer that couldn't be read again
    // is given for a day at most; only the file's first 4,000 bytes are read, and the version is its own line's, never a note's)
    const src = (m[1] + '/' + m[2]).toLowerCase();
    let c = null; try { c = JSON.parse(((await db.prepare("SELECT v FROM settings WHERE k = 'src_latest'").first()) || {}).v || 'null'); } catch (e) {}
    if (!c || c.src !== src || !c.v || !(Date.now() - c.at < 864e5)) c = null;
    if (c && Date.now() - c.at < 3600e3) return json({ ok: true, v: c.v });
    try {
      const r = await fetch(`https://raw.githubusercontent.com/${m[1]}/${m[2]}/HEAD/app/js/05x-version-and-names.js`, { signal: AbortSignal.timeout(4000) });
      let t = ''; if (r.ok && r.body) { const rd = r.body.getReader(), dec = new TextDecoder(); let n = 0; while (n < 4000) { const { done, value } = await rd.read(); if (done) break; n += value.length; t += dec.decode(value, { stream: true }); } try { await rd.cancel(); } catch (e) {} }
      const v = (/^const APP_VER = '(\d{1,3}\.\d{1,4})'/m.exec(t.slice(0, 4000)) || [])[1];
      if (v) { await db.prepare("INSERT INTO settings (k, v) VALUES ('src_latest', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(JSON.stringify({ v, at: Date.now(), src })).run(); return json({ ok: true, v }); }
    } catch (e) {}
    return json({ ok: true, ...(c ? { v: c.v } : {}) });
  }
  // delete someone's account for good: their vehicles, items, sessions and the account itself (admins can't be deleted here)
  // deleting an account, a sign-in link and a password reset take the admin code as well as the admin's sign-in: each one takes over or ends someone's
  // account, and a stolen sign-in alone mustn't be enough for that. the page asks for the code once each time it's opened (/api/admin/code says whether it's right)
  if (path === '/api/admin/code' && method === 'POST') { const no = await adminCodeNo(db, env, user, body.code); return no || json({ ok: true }); }
  if (path === '/api/admin/deluser' && method === 'POST') {
    { const no = await adminCodeNo(db, env, user, body.code); if (no) return no; }
    const u = await db.prepare('SELECT id, role FROM users WHERE username = ?').bind(String(body.username || '').toLowerCase()).first();
    if (!u) return err('no one by that name', 404);
    if (u.role === 'admin') return err('admins can’t be deleted', 400);
    await deleteUser(db, u.id);
    return json({ ok: true });
  }
  // a one-time sign-in link for someone (a new one replaces any they had)
  if (path === '/api/admin/loginlink' && method === 'POST') {
    { const no = await adminCodeNo(db, env, user, body.code); if (no) return no; }
    const u = await db.prepare('SELECT id, role FROM users WHERE username = ?').bind(String(body.username || '').toLowerCase()).first();
    if (!u) return err('no one by that name', 404);
    if (u.role === 'admin') return err('not for the admin account');
    const t = randHex(16);
    await db.batch([db.prepare('DELETE FROM logins WHERE user_id = ?').bind(u.id), db.prepare('INSERT INTO logins (token_hash, user_id, created) VALUES (?, ?, ?)').bind(await sha256(t), u.id, now())]);
    return json({ ok: true, token: t });
  }
  if (path === '/api/admin/reset' && method === 'POST') {
    { const no = await adminCodeNo(db, env, user, body.code); if (no) return no; }
    const u = await db.prepare('SELECT id, role FROM users WHERE username = ?').bind(String(body.username || '').toLowerCase()).first();
    if (!u) return err('no one by that name', 404);
    if (u.role === 'admin') return err('not for the admin account');   // (as the sign-in link and the delete: an answer lost on the way would leave the admin signed out everywhere with a password nobody saw. the admin changes their own in profile, where the admin code stands in for the current one)
    const temp = randHex(8), salt = randHex(16);   // (16 characters, 64 bits: it is a real password until they change it. a first version hash: the person's page sends it once and it moves to the second)
    await db.batch([db.prepare('UPDATE users SET pw_hash = ?, pw_salt = ?, pw_ver = 1 WHERE id = ?').bind(await hashPw(temp, salt), salt, u.id),
      db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(u.id)]);
    return json({ ok: true, temp });
  }
  return err('not found', 404);
}

// what every answer carries. a page (html) also gets a content-security-policy: scripts run only from this site's own files or with this answer's nonce
// (put on the page's own <script> tags here), so text that ever got into a page unescaped could not run as a script, load one from elsewhere, or send anything to another site.
// styles may be inline (the app styles elements directly); only the site's own pages may frame it (a page showing the home page inside a phone), never another site. a 304 (not modified) is passed on untouched: the browser keeps the page and the policy it already has, which match
// besides the sites site.json's "embed" names (plain https addresses, checked by tools/build.js), if any: their pages may frame this site's pages too. x-frame-options can
// only say "this site", so a page goes without it then (a browser that reads frame-ancestors ignores it anyway). everything else keeps it, and the api's json is never framed
const FRAMERS = ["'self'", ...(SITE_ID.embed || [])].join(' ');
const SEC_HEADERS = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'x-frame-options': 'SAMEORIGIN',
  'strict-transport-security': 'max-age=31536000', 'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=()', 'cross-origin-opener-policy': 'same-origin' };
function harden(res) {
  if (!res || res.status === 304 || res.status === 101) return res;
  const type = res.headers.get('content-type') || '', html = /^text\/html/i.test(type) && res.body;
  let out = res, nonce = '';
  if (html) {
    const r = new Uint8Array(16); crypto.getRandomValues(r); nonce = btoa(String.fromCharCode(...r));
    out = new HTMLRewriter().on('script', { element(e) { e.setAttribute('nonce', nonce); } }).transform(res);
  }
  out = new Response(out.body, out);
  for (const [k, v] of Object.entries(SEC_HEADERS)) out.headers.set(k, v);
  if (html && SITE_ID.embed) out.headers.delete('x-frame-options');
  // (only pages and the api's json get a policy: one on sw.js would govern the service worker itself and stop its fetches)
  if (html) out.headers.set('content-security-policy', `default-src 'self'; script-src 'self' 'nonce-${nonce}'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; media-src 'self'; manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors ${FRAMERS}`);
  else if (/json/i.test(type)) out.headers.set('content-security-policy', `default-src 'none'; frame-ancestors 'none'`);
  if (html) { out.headers.delete('etag'); out.headers.set('cache-control', 'no-cache'); }   // (the page differs by its nonce each time: never reuse one without asking)
  return out;
}

// the backup file: every table as one gzipped JSON file (what /api/backup sends and what the nightly cloud copy saves)
async function makeBackup(db){
  const SKIP_T = ['sessions', 'logins', 'hits', 'fails', 'applied'], SKIP_C = { users: ['pw_hash', 'pw_salt'] }, SKIP_SET = ['backup_key', 'backup_new'];
  const tables = (await db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name NOT LIKE 'd1_%' ORDER BY name").all()).results.map(r => r.name).filter(t => !SKIP_T.includes(t));
  const out = { app: SITE_ID.name, format: 1, made: new Date().toISOString(), left_out: 'passwords, sign-in sessions, login links, rate-limit marks, the download key', tables: {} };
  // the tables are read one after another, so a car deleted while the copy was being made left its items in the file without it (and a person deleted, their
  // cars). they're read child first now (items, then vehicles, then the rest, people last), and a row whose car or person isn't in the copy is left out of it, as
  // deleting them leaves nothing (backupTrim): what goes while the copy is made goes whole. what comes meanwhile can come without its newest items, as it was when its
  // table was read. the file still lists the tables by name
  const at = t => t === 'items' ? 0 : t === 'vehicles' ? 1 : t === 'users' ? 3 : 2;
  for (const t of tables.slice().sort((a, b) => at(a) - at(b) || (a < b ? -1 : 1))) {
    const cols = (await db.prepare(`PRAGMA table_info("${t}")`).all()).results.map(c => c.name).filter(c => !(SKIP_C[t] || []).includes(c));
    const rows = [];
    // read in pages of 5,000 after the last row read (rowid > the last one), not by place (OFFSET): a row deleted while it was being read moved every row after it
    // up a place, so the next page started one row late and a row still there was left out
    for (let after = Number.MIN_SAFE_INTEGER; ;) {
      const page = (await db.prepare(`SELECT rowid, ${cols.map(c => `"${c}"`).join(', ')} FROM "${t}" WHERE rowid > ? ORDER BY rowid LIMIT 5000`).bind(after).raw());
      for (const r of page) { after = r[0]; const row = r.slice(1); if (!(t === 'settings' && SKIP_SET.includes(row[0]))) rows.push(row); }
      if (page.length < 5000) break;
    }
    out.tables[t] = { columns: cols, rows };
  }
  { const sorted = {}; for (const t of tables) sorted[t] = out.tables[t]; out.tables = sorted; const n = backupTrim(out.tables); if (n) out.trimmed = n; }
  return await new Response(new Blob([JSON.stringify(out)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
}
// what a backup leaves out because it was deleted while the copy was being made: rows whose person or car isn't in the copy, the way deleting an account (deleteUser)
// or a car leaves them. {table: how many}, or null when nothing was. a site's own tables aren't looked at
function backupTrim(T){
  const col = (t, c) => T[t] ? T[t].columns.indexOf(c) : -1, out = {}, keep = (t, ok) => { if (!T[t]) return; const n = T[t].rows.length; T[t].rows = T[t].rows.filter(ok); if (n - T[t].rows.length) out[t] = (out[t] || 0) + n - T[t].rows.length; };
  if (!T.users || col('users', 'id') < 0) return null;
  const ui = col('users', 'id'), ppl = new Set(T.users.rows.map(r => r[ui])), of = (t, c) => { const i = col(t, c); return i < 0 ? null : i; };
  { const i = of('vehicles', 'user_id'); if (i != null) keep('vehicles', r => ppl.has(r[i])); }
  { const vi = of('vehicles', 'id'), vu = of('vehicles', 'user_id'), cars = new Map(vi == null || vu == null ? [] : T.vehicles.rows.map(r => [r[vi], r[vu]])), iv = of('items', 'vehicle_id'), iu = of('items', 'user_id');
    if (iv != null && iu != null) keep('items', r => cars.has(r[iv]) && cars.get(r[iv]) === r[iu]); }
  for (const [t, c] of [['feedback', 'user_id'], ['invite_uses', 'user_id'], ['view_totals', 'owner_id']]) { const i = of(t, c); if (i != null) keep(t, r => ppl.has(r[i])); }
  { const o = of('views', 'owner_id'), v = of('views', 'visitor'); if (o != null) keep('views', r => ppl.has(r[o]) && !(v != null && /^u\d+$/.test(String(r[v])) && !ppl.has(+String(r[v]).slice(1)))); }
  { const i = of('invites', 'made_by'), p = of('invites', 'personal'), c = of('invites', 'code'), gone = new Set();   // (a person's own invite code goes with them, and who joined with it)
    if (i != null && p != null) keep('invites', r => { const out = r[p] === 1 && r[i] != null && !ppl.has(r[i]); if (out && c != null) gone.add(r[c]); return !out; });
    const uc = of('invite_uses', 'code'); if (gone.size && uc != null) keep('invite_uses', r => !gone.has(r[uc])); }
  { const i = of('plate_requests', 'user_id'); if (i != null) for (const r of T.plate_requests.rows) if (r[i] != null && !ppl.has(r[i])) r[i] = null; }   // (the request stays, without its name)
  return Object.keys(out).length ? out : null;
}
// the file's name carries a date: the nightly copy's is the day it runs, in utc. a download can say the day it is on the device that wants it (?d=, from the admin's
// own device), taken only when it's the utc day or the one either side of it (no place on earth is further off), so the name is that day exactly. (it was utc less five hours)
let BACKUP_PRE = 'backup';   // (the start of every backup's file name; let: a second site kept in the same account names its own)
const backupName = (d, ext = '.json.gz') => { const t = Date.now(), ok = [-1, 0, 1].map(k => new Date(t + k * 864e5).toISOString().slice(0, 10)); return `${BACKUP_PRE}-${ok.includes(d) ? d : ok[1]}${ext}`; };
// sealed backups. the admin makes an RSA key pair in the browser and keeps the private half; the server only ever holds the public half (settings backup_pub, and
// backup_kid, its short id). once one is set, every backup (the nightly copy and every download) leaves the server sealed: a fresh AES-256-GCM key encrypts the compressed
// file and the public key wraps that AES key. the file is
//   "LBK1" | key id (8 bytes) | wrapped key's length (2 bytes) | wrapped key (RSA-OAEP, SHA-256) | iv (12 bytes) | AES-GCM ciphertext and its 16-byte tag
// everything before the iv is also authenticated, so a header can't be swapped for another. tools/backup/decrypt.js opens one with the private key.
// [estimate] how long after a key is set the page may switch it back off without the admin code: the page does it straight after the answer that set it, so one minute is a slow connection's round trip with room to spare
const BACKUP_UNDO = 60000;
const BACKUP_BITS = 3072;   // the smallest RSA key the server accepts (about 128 bits of strength, the same as the AES key it wraps)
const unb64 = s => Uint8Array.from(atob(String(s)), c => c.charCodeAt(0));
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
async function sealBackup(spki, data){
  const kid = new Uint8Array(await crypto.subtle.digest('SHA-256', spki)).slice(0, 8);
  const pub = await crypto.subtle.importKey('spki', spki, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']);
  const aes = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
  const wrapped = new Uint8Array(await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, pub, await crypto.subtle.exportKey('raw', aes)));
  const head = new Uint8Array(14 + wrapped.length); head.set([0x4c, 0x42, 0x4b, 0x31], 0); head.set(kid, 4); head[12] = wrapped.length >> 8; head[13] = wrapped.length & 255; head.set(wrapped, 14);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: head }, aes, data));
  const out = new Uint8Array(head.length + 12 + ct.length); out.set(head, 0); out.set(iv, head.length); out.set(ct, head.length + 12);
  return out.buffer;
}
// a backup that has stopped, for the admin's red dot: its last copy is over two days old, so a night went by without one. key: the copies a computer fetches with the download
// key, which have also stopped as soon as that key is gone (a new admin password cancels it). past the days copies are kept (BACKUP_DAYS) it was given up, and stops asking.
// cloud: the nightly copy in the storage bucket. one that has never been made isn't late
const backupLate = (bk, env) => { const age = t => t ? now() - t : 0, k = age(+bk.backup_last), two = 2 * 864e5;
  return { key: k > 0 && k < BACKUP_DAYS * 864e5 && (!bk.backup_key || k > two), cloud: !!env.BACKUPS && age(+bk.backup_cloud_last) > two }; };
// post-quantum sealed backups (hybrid). the admin's key is two key pairs made by tools/backup/key.js on the admin's own computer: RSA-3072 (OAEP, SHA-256) and
// ML-KEM-1024 (FIPS 203, the NSA's CNSA 2.0 choice); the server holds only the two public halves (settings backup_pub and backup_pq). each backup gets a random 32 bytes
// wrapped with RSA and a 32-byte secret from ML-KEM, and its AES-256-GCM key is HKDF-SHA-384 of the two together, so it stays sealed while either of the two holds. the file is
//   "LBK2" | key id (8 bytes) | RSA part's length (2 bytes) | RSA part | ML-KEM part's length (2 bytes) | ML-KEM part | iv (12 bytes) | AES-GCM ciphertext and its 16-byte tag
// everything before the iv is authenticated too. the key id is the first 8 bytes of SHA-256 over the two public halves (RSA's spki, then ML-KEM's). tools/backup/decrypt.js opens it
const PQ_ALG = { name: 'ML-KEM-1024' };
const pqKid = async (spki, pq) => { const both = new Uint8Array(spki.length + pq.length); both.set(spki, 0); both.set(pq, spki.length); return new Uint8Array(await crypto.subtle.digest('SHA-256', both)).slice(0, 8); };
async function sealBackup2(spki, pq, data){
  const kid = await pqKid(spki, pq);
  const rsa = await crypto.subtle.importKey('spki', spki, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']), ml = await crypto.subtle.importKey('spki', pq, PQ_ALG, false, ['encapsulateBits']);
  const s1 = crypto.getRandomValues(new Uint8Array(32)), w1 = new Uint8Array(await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, rsa, s1));
  const e = await crypto.subtle.encapsulateBits(PQ_ALG, ml), s2 = new Uint8Array(e.sharedKey), c2 = new Uint8Array(e.ciphertext);
  const ikm = new Uint8Array(64); ikm.set(s1, 0); ikm.set(s2, 32);
  const base = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveKey']);
  const aes = await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-384', salt: kid, info: enc.encode('LBK2') }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const head = new Uint8Array(16 + w1.length + c2.length); head.set([0x4c, 0x42, 0x4b, 0x32], 0); head.set(kid, 4);
  head[12] = w1.length >> 8; head[13] = w1.length & 255; head.set(w1, 14); const o = 14 + w1.length; head[o] = c2.length >> 8; head[o + 1] = c2.length & 255; head.set(c2, o + 2);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: head }, aes, data));
  const out = new Uint8Array(head.length + 12 + ct.length); out.set(head, 0); out.set(iv, head.length); out.set(ct, head.length + 12);
  return out.buffer;
}
// the backup as it leaves the server: sealed once the admin has set a public key, else the plain gzip. a key that is set is never skipped: if it can't be used the backup fails
// (and says so in the log) rather than quietly leaving the server unsealed
async function backupFile(db){
  const gz = await makeBackup(db), ks = (await db.prepare("SELECT k, v FROM settings WHERE k IN ('backup_pub', 'backup_pq')").all()).results, kv = k => (ks.find(r => r.k === k) || {}).v;
  if (!kv('backup_pub')) return { body: gz, ext: '.json.gz', type: 'application/gzip', enc: false };
  return { body: kv('backup_pq') ? await sealBackup2(unb64(kv('backup_pub')), unb64(kv('backup_pq')), gz) : await sealBackup(unb64(kv('backup_pub')), gz), ext: '.json.gz.enc', type: 'application/octet-stream', enc: true };   // (an RSA-only key, set before the post-quantum kind was made, still seals as LBK1 until it's replaced)
}
const BACKUP_DAYS = 30;
// a username subdomain (site.json's "subdomains"): name.example.com is @name's garage, the page example.com/@name is, as anyone signed out sees it, and nothing else.
// its page and title are /@name's, with the site's own /@name as the canonical address; its api is the two things that page asks as a signed-out visitor (/api/me, answered
// signed out whatever cookie comes, and /api/u/<this name>); every other page goes to the site itself. no cookie is read or set here, and only get and head are answered.
// a subdomain that can't be a garage (more than one level, a kept name) is not found, www the site itself. every address made here is from site.json's base. answers
// null for what the site answers the same way on every host (its icons)
async function userSite(req, env, url, name, shell, titled) {
  const home = 'https://' + SUB.base, label = url.hostname.toLowerCase().slice(0, -SUB.base.length - 1);
  if (!name) return label === 'www' ? Response.redirect(home + url.pathname + url.search, 301) : homeLinks(await notFound(env, url), home);
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, { status: 405, headers: { allow: 'GET, HEAD' } });
  // asked over plain http: the same address over https, made from the checked name and site.json's base (cloudflare sets x-forwarded-proto to the scheme the
  // visitor used, over anything the visitor sent; a local dev server sends none). a kept or impossible name stays a 404 above, never sent to an address with no certificate
  if (url.protocol === 'http:' && req.headers.get('x-forwarded-proto') === 'http') return Response.redirect('https://' + name + '.' + SUB.base + url.pathname + url.search, 301);
  if (/^\/apple-touch-icon(-precomposed)?(-180x180)?\.png$/.test(url.pathname) || url.pathname === '/favicon.ico') return null;
  const bare = r => { const o = new Response(r.body, r); o.headers.delete('set-cookie'); return o; };
  if (url.pathname.startsWith('/api/')) {
    const p = url.pathname.replace(/\/+$/, '');
    if (p !== '/api/me' && p !== '/api/u/' + name) return err('not found', 404);
    const h = new Headers(req.headers); h.delete('cookie');
    try { return bare(await api(new Request(req, { headers: h }), env, url)); }
    catch (e) { console.error(e && e.stack || e); return err('server error', 500); }
  }
  if (url.pathname === '/' || url.pathname === '/index.html') {
    const page = await shell();
    let who = null; try { who = await env.DB.prepare('SELECT username FROM users WHERE username = ?').bind(name).first(); } catch (e) {}
    if (!who || !page.ok) return bare(page);   // (no such garage: the page says so, as /@name does)
    const at = home + '/@' + who.username;
    return bare(new HTMLRewriter().on('head', { element(e) { e.append(`<link rel="canonical" href="${at}">`, { html: true }); } }).transform(titled(page, '@' + who.username + ' on ' + SITE_ID.name)));
  }
  return Response.redirect(home + url.pathname + url.search, 302);
}
// the not found page on a subdomain that is no garage (a kept name, or one a username can't be): its links back (the site's name, top left) go to the site
// itself, at site.json's base, not to that same address, whose own front page is this page again. still a 404; anywhere else the page is as it was
const homeLinks = (res, home) => new HTMLRewriter().on('a[href^="/"]', { element(e) { const h = e.getAttribute('href') || '/'; if (!h.startsWith('//')) e.setAttribute('href', home + h); } }).transform(res);
// the site's own "not found" page, with a 404
async function notFound(env, url) {
  const nf = await env.ASSETS.fetch(new Request(new URL('/404.html', url), { method: 'GET' }));
  return nf.ok ? new Response(nf.body, { status: 404, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } })
    : new Response('not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
}
const worker = {
  // the nightly cloud copy (the cron in wrangler.jsonc): the same backup file, saved into the BACKUPS bucket under its date.
  // the last 30 days' copies are kept and older ones deleted (BACKUP_DAYS); a second run on the same day replaces that day's file. the time and size are kept for admin tools
  // (30 copies: the one from 30 days back goes that night; "before the cut" kept 31)
  async scheduled(event, env, ctx) {
    // (the housekeeping first, whether or not there is a bucket for backups: what is past its time is gone before the night's copy is made)
    try { await ensureSchema(env.DB); await sweep(env.DB); } catch (e) { console.error('nightly housekeeping failed:', e && e.message); }   // (into the worker's own log)
    if (!env.BACKUPS) return;
    const f = await backupFile(env.DB);
    await env.BACKUPS.put(backupName(undefined, f.ext), f.body, { httpMetadata: { contentType: f.type } });
    // once the copies are sealed (the admin has set a key), the plain ones made before it are deleted as soon as a sealed one is safely saved, whatever their date
    { const cut = new Date(Date.now() - BACKUP_DAYS * 864e5).toISOString().slice(0, 10); let cur;   // (by the date in each file's name; a file named any other way is left alone)
      do { const l = await env.BACKUPS.list({ prefix: BACKUP_PRE + '-', cursor: cur }); const old = l.objects.map(o => o.key).filter(k => { const m = k.startsWith(BACKUP_PRE + '-') && /^(\d{4}-\d\d-\d\d)\.json\.gz(\.enc)?$/.exec(k.slice(BACKUP_PRE.length + 1)); return m && (m[1] <= cut || (f.enc && !m[2])); });
        if (old.length) await env.BACKUPS.delete(old); cur = l.truncated ? l.cursor : null; } while (cur); }
    await env.DB.batch([['backup_cloud_last', String(now())], ['backup_cloud_size', String(f.body.byteLength)]].map(([k, v]) => env.DB.prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind(k, v)));
  },
  // every answer leaves through harden(): the security headers, and for a page a content-security-policy whose scripts must carry that answer's own nonce
  async fetch(req, env, ctx) {
    LATER = ctx && ctx.waitUntil ? p => ctx.waitUntil(p) : null;   // (work that goes on after the answer has left: see 00-schema)
    const res = harden(await worker.route(req, env));
    if (env.BETA) { try { res.headers.set('x-robots-tag', 'noindex, nofollow'); } catch (e) {} }   // (the beta site, see wrangler.jsonc: search engines leave it alone)
    return res;
  },
  async route(req, env) {
    // a page's title, in its tab and in the preview a shared link shows (og:title): what the tab says, nothing more
    const titled = (res, t) => !res.ok ? res : new HTMLRewriter().on('title', { element(e) { e.setInnerContent(t); } }).on('meta[property="og:title"]', { element(e) { e.setAttribute('content', t); } }).transform(res);
    const url = new URL(req.url);
    const get = req.method === 'GET' || req.method === 'HEAD';   // (a HEAD asks what a GET would answer, without the page itself: a link checker's HEAD to /@name, /plates, /style or /admin got "not found" where the page is there)
    // the app's page, whatever address it's asked at, marked so the offline copy keeps one of it for all of them (sw.js)
    const shell = async () => { const r = await env.ASSETS.fetch(new Request(new URL('/', url), req)); if (!r.ok) return r; const o = new Response(r.body, r); o.headers.set('x-app', '1'); return o; };
    // (a username subdomain answers from here: userSite)
    { const uh = userHost(url.hostname); if (uh !== null) { const r = await userSite(req, env, url, uh, shell, titled); if (r) return r; } }
    if (url.pathname.startsWith('/api/')) {
      try { return await api(req, env, url); }
      catch (e) { console.error(e && e.stack || e); return err('server error', 500); }   // (what went wrong goes to the server's own log, not out in the answer)
    }
    // the home screen icon: one flat icon for every phone, which adds its own glass where it has any. phones fetch it on their own, without running the page, when adding
    // to the home screen, and also try these standard addresses, so they're answered by the server
    // one file, and its answer passed on as it is: a phone asking again is told "not changed" (a 304), which was taken for a missing file and answered with another icon
    if (/^\/apple-touch-icon(-precomposed)?(-180x180)?\.png$/.test(url.pathname) && get) return env.ASSETS.fetch(new Request(new URL('/icon-180.png', url), req));
    // lebs.haus/plates is the page of every plate: the app itself, which draws it
    if (/^\/plates\/$/i.test(url.pathname)) return Response.redirect(new URL('/plates', url), 301);   // (the page's pictures are found relative to /plates)
    if (/^\/plates$/i.test(url.pathname) && get)
      return titled(await shell(), 'plates');
    // lebs.haus/style is the style guide page, drawn by the app the same way
    if (/^\/style\/$/i.test(url.pathname)) return Response.redirect(new URL('/style', url), 301);
    if (/^\/style$/i.test(url.pathname) && get)
      return titled(await shell(), 'style');
    // lebs.haus/admin: the app itself, which opens admin for the admin (anyone else lands on their own first page; admin's data is the server's to refuse)
    if (/^\/admin\/?$/i.test(url.pathname) && get) return titled(await shell(), 'admin');
    for (const h of PAGE_HOOKS) { const r = await h(req, url, env); if (r) return r; }   // (a site's own pages)
    // a page of the site's own (OWN_PAGES), with its title
    { const op = OWN_PAGES[url.pathname.toLowerCase().replace(/(.)\/$/, '$1')]; if (op && get) return titled(await env.ASSETS.fetch(new Request(new URL(op[0], url), req)), op[1]); }
    // lebs.haus/@name is someone's garage: serve the app itself (no redirect), and it opens that garage. its tab and its shared link's
    // preview say "@name on lebs.haus" when there is such a garage (the page's own title, set again by the app as it opens it)
    const um = /^\/(?:@|%40)([a-z0-9]{1,20})\/?$/i.exec(url.pathname);
    if (um && get) {
      const page = await shell();
      let who = null; try { who = await env.DB.prepare('SELECT username FROM users WHERE username = ?').bind(um[1].toLowerCase()).first(); } catch (e) {}
      return who ? titled(page, '@' + who.username + ' on ' + SITE_ID.name) : page;
    }
    // the favicon's standard address (browsers and link previews ask for it by themselves): the site's 32px icon
    if (url.pathname === '/favicon.ico' && get) return env.ASSETS.fetch(new Request(new URL('/favicon-32.png', url), req));
    // a path that's nothing: the site's own "not found" page, with a 404
    // the home page's line under it in a search engine (site.json's "description"): a meta description only, read by search engines; a shared link's
    // preview reads og: tags, which stay the name alone
    // and the page's own words are kept out of that line: a short description left room, which was filled from the tab bar and the words a screen reader says for moving
    // a car. the box around them is only on this address (a garage keeps its words) and only with a description to show; display:contents, so nothing is laid out differently
    if ((url.pathname === '/' || url.pathname === '/index.html') && get) { const r = await shell(); const d = SITE_ID.description;
      return d && r.ok ? new HTMLRewriter().on('head', { element(e) { e.append(`<meta name="description" content="${d.replace(/[&"<>]/g, c => ({'&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;'})[c])}">`, { html: true }); } })
        .on('main#main', { element(e) { e.before('<div data-nosnippet style="display:contents">', { html: true }); } }).on('#gripLive', { element(e) { e.after('</div>', { html: true }); } }).transform(r) : r; }
    const res = await env.ASSETS.fetch(req);
    if (res.status !== 404) return res;
    return notFound(env, url);
  }
};
export default worker;
