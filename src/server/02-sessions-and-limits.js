/* ---------- sessions ---------- */
// the sign-in cookie is __Host-lh: a browser only takes a cookie by that name from this exact address, over https, for the whole site, so no other address under
// the same domain (a beta, a copy on a subdomain) can set or replace it. a cookie still under the old name, lh, is read too, and moved to the new one on the next /api/me
const SID = '__Host-lh', SID_OLD = 'lh';
const cookieOf = (req, k) => { const m = (req.headers.get('cookie') || '').match(new RegExp('(?:^|;\\s*)' + k.replace(/[-_]/g, '\\$&') + '=([a-f0-9]{64})')); return m ? m[1] : null; };
function cookieToken(req) { return cookieOf(req, SID) || cookieOf(req, SID_OLD); }
// a site other sites may show in a frame (site.json's "embed"): a sign-in made inside such a frame (the page says so: x-framed, 06-account.js) gets its cookie marked
// SameSite=None and Partitioned, which a browser keeps for that outer site alone, so the frame signs in and works as the site does (a SameSite=Lax cookie is neither sent nor kept in
// a frame inside another site). a sign-in on the site itself is marked as it always was, and a site with no "embed" never marks one otherwise. logging out clears either kind. a post
// from another site's page is still refused by its origin (10-routes-open.js)
const cookieSet = (t, req) => `${SID}=${t}; Path=/; HttpOnly; Secure; ${SITE_ID.embed && req && req.headers.get('x-framed') === '1' ? 'SameSite=None; Partitioned' : 'SameSite=Lax'}; Max-Age=31536000`;
const oldGone = `${SID_OLD}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
const cookieGone = [`${SID}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`, ...(SITE_ID.embed ? [`${SID}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`] : []), oldGone];
// (an old-name cookie with a live login: the same token under the new name, the old one cleared)
const cookieMove = (req, u) => { const t = u && !cookieOf(req, SID) && cookieOf(req, SID_OLD); return t ? { 'set-cookie': [cookieSet(t, req), oldGone] } : {}; };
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
const me = u => u && { email: u.email || '', username: u.username, role: u.role, color: u.color, verified: !!u.verified, private: !!u.private, hide_prices: !!u.hide_prices, hide_items: !!u.hide_items, hide_plates: !!u.hide_plates, hide_owned: !!u.hide_owned, hide_sold: !!u.hide_sold, rec_new: u.rec_seen === 0 && !!u.dk_recx, plain: !!u.plain, wide: !!u.wide, kind: isDealer(u) ? 'dealer' : 'person', ...(isDealer(u) ? { dealer: dealerOf(u) } : {}), created: u.created, pv: u.pw_ver === 2 ? 2 : 1, dk: u.dk_wrapped ? { salt: u.dk_salt, wrapped: u.dk_wrapped, rec: u.dk_rec, recx: u.dk_recx || null } : null };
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
  // the named colors dealers' cars have brought (see dcolorsAdd), added to the lists only where they have no such name
  let dcolors = {e: [], i: []}; try { const o = JSON.parse(g('dcolors') || 'null'); if (o && Array.isArray(o.e) && Array.isArray(o.i)) dcolors = dcolorsClean(o); } catch (e) {}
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

