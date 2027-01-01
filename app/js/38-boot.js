async function boot(){
  if (SHOWCASE) { view = 'garage'; render(); const j = await api('me').catch(() => null); if (j && j.site) setSite(j.site); gateFresh(); return; }   // (signed out, whoever is signed in: only the site's settings are taken)
  // a sign-in link or an invite opened on a username subdomain: they're the site's own, opened there
  if (HOST_USER && /[?&](login|invite)=/.test(location.search)) { location.replace(SUB_HOME + '/' + location.search); return; }
  if (curPath() === '/plates') { platesPage(); return; }
  if (curPath() === '/style') { stylePage(); return; }
  // a one-time sign-in link (lebs.haus/?login=...): sign in as that account and land in its garage; for a short time "change password" then asks for only the new one.
  // someone else signed in on this device gets swapped out (their saved data cleared first)
  const loginTok = new URLSearchParams(location.search).get('login');
  if (loginTok) {
    history.replaceState(null, '', location.pathname);
    const j = await api('claim', {token: loginTok}).catch(() => null);
    if (j && j.ok) {
      outSet(false);   // (a sign in: nothing is owed from a log out before it)
      if (ME && ME.username !== j.user.username) S = {v: 1, meta: {}};
      setMe(j.user); gQuick = false; S.meta.linkUntil = Date.now() + (j.link || 0); persist(); pwFreshEnd();   // (a sign-in link is a sign in: the whole intro)
      if (j.site) setSite(j.site);   // (the site's own settings (shadows, background ...) before the first drawing: this path never reaches the /api/me below, and a new device had none saved)
      view = 'garage'; render(); cryBoot().then(() => flushG());
      return;
    }
    toast((j && j.error) || 'that link didn’t work');
  }
  // lebs.haus/?search opens on search (a username subdomain's search tab and "search" row come here)
  const toSearch = !UROUTE && new URLSearchParams(location.search).has('search');
  if (toSearch) history.replaceState(null, '', location.pathname);
  // opened at lebs.haus/@name: a blank page (never the landing page) until their garage arrives
  if (UROUTE) { uView = {name: UROUTE.toLowerCase(), pending: UROUTE.toLowerCase()}; view = 'user'; }
  else view = toSearch ? 'search' : curPath() === '/admin' && isAdmin() ? 'admin' : homeView();   // (lebs.haus/admin: admin, for the admin)
  render();
  if (UROUTE) openUser(UROUTE.toLowerCase());
  if (ME) cryBoot();   // (this device's copy of the key, for who was signed in)
  const owed = outOwed() && !(await outSend());   // a log out this device still owes the server goes first. while it can't be sent, the old sign-in isn't read back: the page stays logged out
  const j = await api('me').catch(() => null);
  if (j && j.ok && owed) j.user = null;
  if (j && j.ok) {
    const was = ME ? ME.username + ':' + ME.role : '';
    if (ME && !j.user) forgetHere();   // (this device was signed in and the server says it no longer is: signed out from another device, or the sign-in ran out. what a log out forgets is forgotten, before the name is)
    setMe(j.user); noteLink(j.user);
    if (j.site) setSite(j.site);
    const changed = (ME ? ME.username + ':' + ME.role : '') !== was;
    if (changed && !(UROUTE && view === 'user') && !(toSearch && view === 'search')) view = curPath() === '/admin' && isAdmin() ? 'admin' : homeView();
    if (changed || (!typingInMain() && !(view === 'garage' && !ME))) render();   // who you are changed: always redraw (even if the search box already has the cursor)
  }
  if (inviteParam && !ME) checkInvite();   // (looked up now, so by the time they tap sign up it is ready to play)
  gateFresh();   // (the logged out page's cards can come down now: the home page's saved cars are here, or the server couldn't be reached)
  if (ME) { await cryBoot(); flushG(); if (typeof signedInExtra === 'function') signedInExtra(true); }
}
// admin: coming back to the app checks for new waitlist requests and for a stopped backup (the red badge on the profile dot). with admin itself open, the page is read again, so its own dots and dates agree with the badge
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || !isAdmin()) return;
  const j = await api('me').catch(() => null);
  if (j && j.ok && j.user && (j.user.waitlist_new || 0) !== (ME.waitlist_new || 0)) { setMe(j.user); if (view === 'admin') loadAdmin(); else if (!typingInMain()) render(); }
});
// offline: the service worker keeps a copy of the app's files (public/sw.js)
// (not on a username subdomain: one garage to look at, and nothing to keep for later on a host of its own)
if (!SHOWCASE && !HOST_USER && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('/sw.js').catch(() => {});
boot();
