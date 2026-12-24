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

