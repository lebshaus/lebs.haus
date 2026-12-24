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

