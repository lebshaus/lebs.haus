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

