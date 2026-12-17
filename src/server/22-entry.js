const BACKUP_DAYS = 30;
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
    if (url.pathname.startsWith('/api/')) {
      try { return await api(req, env, url); }
      catch (e) { console.error(e && e.stack || e); return err('server error', 500); }   // (what went wrong goes to the server's own log, not out in the answer)
    }
    // the home-screen icon: one flat icon for every iphone. the system adds its own glass to a bookmark's icon where it has one, so an icon with glass drawn into
    // it got the effect twice. it was picked by the version of ios that asked (a glass one for 26, another for 27). iphones fetch this on their own when adding to the
    // home screen (without running the page), and also try this standard address, so it's answered by the server
    if (/^\/apple-touch-icon(-precomposed)?(-180x180)?\.png$/.test(url.pathname) && get) {
      const f = '/icon-180-classic.png';
      let res = await env.ASSETS.fetch(new Request(new URL(f, url), req));
      if (!res.ok) res = await env.ASSETS.fetch(new Request(new URL('/icon-180.png', url), req));   // (a site with one icon has no other versions to pick from)
      const out = new Response(res.body, res);
      out.headers.set('Cache-Control', 'no-cache');
      return out;
    }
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
    if ((url.pathname === '/' || url.pathname === '/index.html') && get) { const r = await shell(); const d = SITE_ID.description;
      return d && r.ok ? new HTMLRewriter().on('head', { element(e) { e.append(`<meta name="description" content="${d.replace(/[&"<>]/g, c => ({'&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;'})[c])}">`, { html: true }); } }).transform(r) : r; }
    const res = await env.ASSETS.fetch(req);
    if (res.status !== 404) return res;
    const nf = await env.ASSETS.fetch(new Request(new URL('/404.html', url), { method: 'GET' }));
    return nf.ok ? new Response(nf.body, { status: 404, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } })
      : new Response('not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
  }
};
export default worker;
