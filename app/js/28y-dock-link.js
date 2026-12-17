// someone's garage opened while signed out (a link shared in a message, most often): the page starts as the garage alone, with no dock. the dock arrives,
// as it does at the garage's first load, once the bottom of the page is reached, as what comes after the cars; a garage short enough to be all on one screen is at its
// bottom already, so it arrives there at once. once it's there it stays for that garage. signed in, or on any other page, the dock is as it always is
let dockFor = null;
function dockLink(){
  // (x's in-app browser, signed out: the landing waits for its dock the same way, so its cards, words and buttons aren't under it in that short window)
  const h = document.documentElement, land = !ME && view === 'garage' && h.classList.contains('xapp'), on = land || (!ME && view === 'user' && !!uView);
  if (!on) { dockFor = null; h.classList.remove('dkwait', 'dkshow'); return; }
  const k = land ? '\u0000landing' : uView.name; if (dockFor === k && h.classList.contains('dkshow')) return;
  if (dockFor !== k) { dockFor = k; h.classList.remove('dkshow'); h.classList.add('dkwait'); dockRise(); }
  requestAnimationFrame(() => requestAnimationFrame(dockCheck));   // (after the cards are laid out)
}
// how far the dock rises: from its place down to 5px over the bottom edge (DOCK_EDGE), measured where it sits at rest
const DOCK_EDGE = 5;
function dockRise(){
  const n = document.querySelector('nav'), h = document.documentElement; if (!n) return;
  const was = n.style.transition; n.style.transition = 'none'; h.style.setProperty('--dkt', '0px');
  const gap = innerHeight - n.getBoundingClientRect().bottom; h.style.setProperty('--dkt', Math.max(0, gap - DOCK_EDGE).toFixed(2) + 'px');
  n.getBoundingClientRect(); n.style.transition = was;
}
function dockCheck(){
  const h = document.documentElement; if (!h.classList.contains('dkwait') || h.classList.contains('dkshow')) return;
  if (view === 'user' && (!uView || uView.pending || (!uView.p && !uView.err))) return;   // (the garage still loading: its bottom isn't where it will be)
  const end = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;   // (2px: the page's height and its scroll are in fractions of a pixel)
  if (end) h.classList.add('dkshow');
}
addEventListener('scroll', dockCheck, {passive: true}); addEventListener('resize', () => { if (document.documentElement.classList.contains('dkwait') && !document.documentElement.classList.contains('dkshow')) dockRise(); dockCheck(); });
