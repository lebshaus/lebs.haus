/* ---------- view state ---------- */
let view = 'garage';
document.addEventListener('visibilitychange', () => { if (document.hidden && saveT) saveNow(); });

const TAB_ICON = {
  garage: '<path d="M3.5 10.5 12 4l8.5 6.5V20h-17z"/><path d="M7.5 20v-6.5h9V20M7.5 16.5h9"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  profile: ''   // drawn as your own color dot
};
const baseTabs = () => ME ? ['search', 'garage', 'profile'] : ['search', 'garage'];
const tabsFor = () => (typeof extraTabs === 'function' && extraTabs()) || baseTabs();   // (extraTabs: a site's own list of tabs, or nothing for the usual ones)
// a username subdomain shows its own garage and nothing else of the site's: a tab, the "search" row, signing in, another garage, any other page, is a page of
// the site itself, opened there (search with ?search, which opens on search). the drawing that was asked for here isn't made
let subGone = false;
const subPage = () => view === 'search' ? '/?search' : view === 'user' && uView && uView.name ? '/@' + uView.name : view === 'admin' ? '/admin' : '/';
function render(){
  if (HOST_USER && !(view === 'user' && uView && uView.name === HOST_USER)) { if (!subGone) { subGone = true; location.assign(SUB_HOME + subPage()); } return; }
  if (view !== 'waitlist') wlDone = false;
  if (view !== 'signup') { invShown = false; invPlaying = false; invN = 0; invRun++; clearTimeout(invPlayT); }
  if (view !== 'signup') wlOpen = false;   // (leaving sign up puts the join waitlist pill back in hiding, so it's tucked away already when you come back)
  requestAnimationFrame(() => { navH(); sboxFit(); centerSrch(); centerAerr(); placeDel(); authFocus(); placeWl(); sMoreWatch(); });   // (measured after each drawing, before it's shown)
  if (!gatePre && !ME) setTimeout(gatePrerender, 0);   // (the logged-out garage's cards, drawn ahead of time)
  applyAccent();
  const tabs = tabsFor();
  // (extraRoute: a site's own say over where this drawing goes: 2 = stop (sent somewhere else), 1 = the view is settled, 0 = the usual check)
  const own = typeof extraRoute === 'function' ? extraRoute(tabs) : 0; if (own === 2) return;
  if (!own && !(tabs.includes(view) || ((view === 'admin' || view === 'homepg') && isAdmin()) || view === 'user' || ((view === 'login' || view === 'signup' || view === 'waitlist') && !ME))) view = 'garage';   // (the garage is the home page: logged in or out, admin or not)
  if (view !== 'garage') inlAbort();   // (the add card in the garage goes at once when the page changes)
  if (ME && view !== 'garage' && !gIntroAt) gIntroOver = true;   // (the garage's welcome is for a page that opens on the garage, at a load, a refresh or a sign in: a visit that opened somewhere else doesn't get it later, when the garage tab is pressed)
  const cur = tabs.includes(view) ? view : view === 'admin' || view === 'homepg' || (view === 'user' && uFrom === 'admin') ? 'profile' : view === 'user' ? 'search' : 'garage';
  document.querySelector('nav').hidden = !tabs.length;
  specFitCards(main); requestAnimationFrame(() => specFitCards(main));   // (an engine that would wrap says it the shorter way; again once the open card has its layout)
  hexFit();   // (the #hex beside or under the name, measured)
  dockLink();   // (a garage opened from a link, signed out: the dock waits for the bottom of the page)
  $('#tabs').innerHTML = tabs.map(t => `<button class="tab ${t === cur ? 'on' : ''}" data-view="${t}"><svg viewBox="0 0 24 24">${t === 'profile' ? `<circle class="tdot" cx="12" cy="12" r="8.5" style="fill:${esc(ME.color)}"/>${ME.waitlist_new || pwFresh() || recNew() || keyMissing() ? '<circle class="tbadge" cx="19.2" cy="4.8" r="3.6"/>' : ''}` : TAB_ICON[t]}</svg>${t}</button>`).join('');
  main.innerHTML = view === 'garage' ? garageHTML() : view === 'search' ? searchHTML() : view === 'profile' ? profilePageHTML() : view === 'user' ? userHTML()
    : view === 'login' || view === 'signup' ? authHTML() : view === 'waitlist' ? waitlistHTML() : view === 'admin' ? adminHTML() : view === 'homepg' ? homepgHTML() : typeof extraPage === 'function' ? extraPage() : '';   // (extraPage: a site's own tabs' pages)
  syncPath();
  // leaving someone's garage for the empty landing page (like '‹ search' from an /@name link): it fades in from blank instead of snapping
  if (lastView === 'user' && view === 'search' && !sRes) { const s = main.querySelector('.srch'); if (s) s.classList.add('fadein'); }
  if (view === 'homepg') homepgBind();
  if (view === 'waitlist') wlBind();   // (the color row: its dots, the box's width, the hover)
  lastView = view;
  if (view === 'user' && waveOn && uView && uView.p) cardWave(waveCards(main), waveAt == null ? 0 : performance.now() - waveAt);   // (someone's garage drawn again mid-cascade: the cascade carries on, see cardWave)
  if (view === 'garage' && waveOn && csvWave && ME) cardWave(waveCards(main), waveAt == null ? 0 : performance.now() - waveAt);   // (the same for your own garage after an import: its save's answer draws the page again mid-cascade)
  hexFit(); dpillFit();   // (the #hex and the visit pill, measured once the page is drawn)
  vedAfter();   // (a vehicle being edited in its card: the editor goes back in)
  iedAfter();   // (an item being added or changed in its card: its row goes back in)
  gripAfter();   // (the keyboard's focus, back on the dots of a card just dropped)
  gIntroFit();   // (the empty garage's intro, if it's playing)
  if (typeof pageExtras === 'function') pageExtras();   // (a site's own extras on every page)
  fitPlates(main);
  if (view === 'admin') ahpFit();   // (admin's home page car: another one if its line would be cut)
  plateGate();
  if (view === 'search') { fitBrand(); keepHouse(); baseHouse(); if (eggDark) sboxMode(true, true); }
  if (view === 'profile') { sizeColorCard(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (view === 'profile') sizeColorCard(); }); }   // (the color card is sized when it's drawn, so nothing moves when it opens)
  gardenLayout();   // (the easter egg's garden only shows on the search page)
  searchAutoFocus();
  main.querySelectorAll('textarea').forEach(autosize);
}
function autosize(t){ t.style.height = 'auto'; t.style.height = Math.max(72, t.scrollHeight) + 'px'; }

