/* ---------- sheets ---------- */
// on a computer every card opens in the middle of the window (rising a little as it fades in); phones keep the card along the bottom
const sheetCtr = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
// the soft fade above a card's save button only shows while the card is too tall to fit and can scroll
const sheetScrolly = () => { const left = sheet.scrollHeight - sheet.clientHeight - sheet.scrollTop;   // (how much of the sheet is still below what's showing)
  sheet.classList.toggle('scrolly', left > 1); sheet.style.setProperty('--sf', Math.max(0, Math.min(1, left / 48)).toFixed(3));
  sheet.classList.toggle('tfade', !!sheetBody.querySelector('.savebar')); sheet.style.setProperty('--spt', getComputedStyle(sheet).paddingTop); sheet.style.setProperty('--st', Math.max(0, Math.min(1, sheet.scrollTop / 48)).toFixed(3)); };   // (and how much is hidden above)
sheet.addEventListener('scroll', sheetScrolly, {passive: true});
if (window.ResizeObserver) { const ro = new ResizeObserver(sheetScrolly); ro.observe(sheet); ro.observe(sheetBody); }
// a card over the page is a dialog to a screen reader (role, aria-modal), named by its own title (sheetTitle: the title's first part, where the title also
// carries a button). the add card laid in the garage itself isn't one: it's part of the page. the name follows the title when the card draws its contents again
const sheetName = () => { const h = sheetBody.querySelector('.sheet-h'), t = h && (h.querySelector(':scope > span') || h);
  if (t && t.id !== 'sheetTitle') { const o = document.getElementById('sheetTitle'); if (o) o.removeAttribute('id'); t.id = 'sheetTitle'; } };
new MutationObserver(sheetName).observe(sheetBody, {childList: true});
function sheetRole(on){ if (on) { sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-labelledby', 'sheetTitle'); } else for (const a of ['role', 'aria-modal', 'aria-labelledby']) sheet.removeAttribute(a); }
function openSheet(html, mount){
  { const t = $('#toast'); if (t.classList.contains('show')) { clearTimeout(toastT); t.style.transition = 'none'; t.classList.remove('show'); t.offsetHeight; t.style.transition = ''; } }
  sideClose(true);   // (a vehicle card's side cards belong to it alone)
  const inl = sheetInl; sheetInl = null;
  if (!inl && sheet.classList.contains('inl')) { document.querySelectorAll('.ighost').forEach(g => g.remove()); main.classList.remove('ghosted', 'inlmode', 'inlx', 'bodyoff'); main.style.minHeight = ''; inlBusy = false; }   // (another card over the garage's own: the cars come back as they are)
  if (inl || sheet.classList.contains('inl')) inlReset();
  clearTimeout(closeSheet.t); sheetBody.innerHTML = html;
  if (inl) {   // add vehicle in the garage itself: the card is laid in the page where the cars were, and the cars merge into it (inlMerge)
    sheet.style.transition = 'none'; sheet.classList.remove('center', 'open'); sheet.classList.add('inl'); sheetRole(false);
    Object.assign(sheet.style, {left: inl.left + 'px', top: inl.top + 'px', width: inl.width + 'px'}); sheet.offsetHeight; sheet.style.transition = '';
    { const gs = main.querySelector('.gbar .gsum'); sheet._top0 = inl.top; sheet._sy0 = scrollY; sheet._gap = gs ? sheet.getBoundingClientRect().top - gs.getBoundingClientRect().bottom : 0; }   // (its own place and its gap under the "N vehicles" line: a phone's card goes up from here, see inlPlace)
    if (mount) mount(sheetBody);
    fitPlates(sheetBody); deskControls(sheetBody);
    inlMerge(inl); return;
  }
  sheetKeysOpen(sheet.classList.contains('open'));   // (what had the keyboard's focus, to give it back when the card closes: 36-keyboard.js)
  if (!sheet.classList.contains('open')) sheetAt = {y: scrollY, v: view};   // (where the page was when the sheet opened)
  const sheetCenter = sheetCtr();
  if (!sheet.classList.contains('open') && sheet.classList.contains('center') !== sheetCenter) { sheet.style.transition = 'none'; sheet.classList.toggle('center', sheetCenter); sheet.offsetHeight; sheet.style.transition = ''; } else sheet.classList.toggle('center', sheetCenter);   // (set up in place with no transition, so it can't slide from where the bottom card sits)
  scrim.classList.toggle('ctr', sheetCenter);
  sheet.classList.add('open'); scrim.classList.add('open'); sheetRole(true);
  sheet.scrollTop = 0;
  if (mount) mount(sheetBody);
  fitPlates(sheetBody);
  deskControls(sheetBody);   // computers: the site's own dropdowns and calendars in place of the browser's
  sheetScrolly();
  sheetKeysIn();
}
let sheetAt = null;
function closeSheet(){
  if (sheet.classList.contains('inl')) {
    sideClose(); dClose();
    if (document.activeElement && sheet.contains(document.activeElement)) document.activeElement.blur();
    inlSplit();
    if (sheetOnClose) { const f = sheetOnClose; sheetOnClose = null; f(); }
    return;
  }
  sideClose();
  sheet.classList.remove('open'); scrim.classList.remove('open'); sheetRole(false);
  // the page goes back to where it was when the sheet opened (on a phone, the keyboard scrolls the page underneath down to
  // the bottom; adding a charge left you there). only on the same page: a sheet that sends you somewhere else scrolls itself
  { const at = sheetAt; sheetAt = null; if (at) { const back = () => { if (view === at.v && Math.abs(scrollY - at.y) > 1) scrollTo(0, at.y); }; requestAnimationFrame(back); [120, 350].forEach(ms => setTimeout(back, ms)); } }
  clearTimeout(closeSheet.t); closeSheet.t = setTimeout(() => { if (!sheet.classList.contains('open')) sheetBody.innerHTML = ''; }, sheet.classList.contains('center') ? 480 : 260);   /* (once it has slid away (or faded, on the centered card), nothing of the last sheet stays behind) */
  dClose();
  if (sheetOnClose) { const f = sheetOnClose; sheetOnClose = null; f(); }
  if (document.activeElement && sheet.contains(document.activeElement)) document.activeElement.blur();
  sheetKeysOut();
}
scrim.onclick = closeSheet;
// esc closes a card over the page, as a click outside it does (what was typed in it goes with it, the same). an open list or calendar and a box being edited take the key first: they stop it, or mark it handled
document.addEventListener('keydown', e => { if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing || !scrim.classList.contains('open')) return; e.preventDefault(); closeSheet(); });
// a centered card (computers) holds the scrolling: while it is up, the wheel and the scroll keys only move what's inside the card (or an open dropdown), never the darkened page behind it
const sheetHolds = () => sheet.classList.contains('open') && sheet.classList.contains('center');
addEventListener('wheel', e => {
  if (!sheetHolds() || e.ctrlKey) return;   // (ctrl + wheel is the browser's zoom)
  const root = e.target.closest && (e.target.closest('.dpop') || e.target.closest('#sheet') || e.target.closest('#side') || e.target.closest('#sidel'));
  for (let el = root ? e.target : null; el; el = el === root ? null : el.parentElement) {
    if (el.scrollHeight <= el.clientHeight + 1 || !/auto|scroll/.test(getComputedStyle(el).overflowY)) continue;
    if (e.deltaY < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1) return;   // (something in the card can still scroll that way: let it)
  }
  e.preventDefault();
}, {passive: false, capture: true});
addEventListener('keydown', e => {
  if (!sheetHolds() || !['PageUp', 'PageDown', 'Home', 'End', ' ', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
  if (e.target === document.body || e.target === document.documentElement) e.preventDefault();   // (keys typed into the card's own boxes and dropdowns are theirs)
});
if (window.visualViewport) {
  const kbf = document.getElementById('kbfill');
  const fit = () => { const vv = visualViewport, kb = Math.max(0, innerHeight - vv.height - vv.offsetTop); sheet.style.bottom = sheet.classList.contains('inl') ? '' : kb + 'px'; kbf.style.height = sheet.classList.contains('inl') ? '0px' : kb + 'px'; };
  visualViewport.addEventListener('resize', fit); visualViewport.addEventListener('scroll', fit);
}

function parseAmt(s){
  s = String(s || '').replace(/[$,\s]/g, '');
  if (!/^(\d+\.?\d*|\.\d+)$/.test(s)) return null;
  const n = parseFloat(s);
  return n > 0 ? Math.round(n * 100) : null;
}
