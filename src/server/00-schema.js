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
