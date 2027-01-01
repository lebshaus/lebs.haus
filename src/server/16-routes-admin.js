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
