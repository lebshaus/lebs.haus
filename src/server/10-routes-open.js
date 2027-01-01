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

