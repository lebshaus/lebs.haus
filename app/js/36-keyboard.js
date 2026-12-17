/* ---------- the keyboard's place ---------- */
// KEYS: the keyboard is what is being used right now (a tab pressed since the last press of the pointer). everything here acts only while it is on, so a
// phone and a mouse see no change. html.keys says so to the styles: a ring that must show for the keyboard alone goes by it, where a browser's own :focus-visible
// can't be the test (one draws its ring after a click, wherever the page moves the focus itself: why the lists' and calendars' buttons have none)
let KEYS = false;
document.addEventListener('keydown', e => { if (e.key === 'Tab' && !KEYS) { KEYS = true; document.documentElement.classList.add('keys'); } }, true);
document.addEventListener('pointerdown', () => { if (KEYS) { KEYS = false; document.documentElement.classList.remove('keys'); kbAt = null; } }, true);

// where a thing is, in words the next drawing of the page can be asked: its tag, then its id, or its data- values (not the ones that change with its state), or its
// first class, and which of the things that match it is. a page drawn again has the same button as a new element: this finds it
const KB_SKIP = ['on', 't', 'full', 'sm', 'tab'];
const kbData = (el, only) => Object.keys(el.dataset).filter(k => only ? only.includes(k) : !KB_SKIP.includes(k)).map(k => '[data-' + k.replace(/[A-Z]/g, c => '-' + c.toLowerCase()) + '="' + CSS.escape(el.dataset[k]) + '"]').join('');
function kbPlace(el){
  if (!el || el.nodeType !== 1 || el === document.body) return null;
  const root = el.closest('#sheet, #side, #sidel, nav, main'); if (!root || root === el) return null;
  const tag = el.tagName.toLowerCase(), d = kbData(el), sel = tag + (el.id ? '#' + CSS.escape(el.id) : d || (el.classList.length ? '.' + CSS.escape(el.classList[0]) : ''));
  const loose = el.dataset.act ? tag + kbData(el, ['act']) : '';   // (the same kind of thing, when one of its values has changed with the press)
  const card = el.closest('.veh[data-id]'), home = card ? '.veh[data-id="' + CSS.escape(card.dataset.id) + '"] .vhead' : '';   // (its car's own top line: where the focus goes when the thing itself is gone for good, as "done" is once pressed)
  return {el, root, sel, n: [...root.querySelectorAll(sel)].indexOf(el), loose, ln: loose ? [...root.querySelectorAll(loose)].indexOf(el) : -1, home};
}
function kbAgain(pl){
  if (!pl) return null; if (pl.el.isConnected) return pl.el; if (!pl.root.isConnected) return null;
  const l = pl.root.querySelectorAll(pl.sel); if (l.length) return l[pl.n] || (l.length === 1 ? l[0] : null);
  const m = pl.loose ? pl.root.querySelectorAll(pl.loose) : []; if (m[pl.ln]) return m[pl.ln];
  if (pl.home) return pl.root.querySelector(pl.home);
  if (pl.root === sheet && scrim.classList.contains('open')) { sheet.tabIndex = -1; return sheet; }   // (in a card over the page: the card itself, so tab carries on inside it)
  return null;
}

// a press that draws the page again (a car opening, a switch in admin, a sort) takes the pressed thing away with the old page, and the focus fell back to the top of the
// page: every press cost a walk back down with tab. the last thing that had the keyboard's focus is remembered as a place, and when it is gone and nothing else has
// the focus, the same thing in the new page gets it (within a few seconds: a page that shows "loading" first is drawn twice)
let kbAt = null;
document.addEventListener('focusin', e => { if (KEYS) kbAt = kbPlace(e.target); }, true);
const kbBack = () => {
  if (!KEYS || !kbAt || kbAt.el.isConnected) return;
  const a = document.activeElement; if (a && a !== document.body) { kbAt = null; return; }
  if (!kbAt.lost) kbAt.lost = performance.now(); else if (performance.now() - kbAt.lost > 4000) { kbAt = null; return; }
  const t = kbAgain(kbAt); if (!t) return;
  t.focus({preventScroll: true}); if (document.activeElement === t && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && /^(text|search|email|password|tel|url)$/.test(t.type)))) { try { t.setSelectionRange(t.value.length, t.value.length); } catch (e) {} }   // (a box: the cursor at the end of what's in it)
};
if (window.MutationObserver) { const mo = new MutationObserver(kbBack); [main, document.querySelector('nav'), sheet].forEach(x => { if (x) mo.observe(x, {childList: true, subtree: true}); }); }

// a card over the page and the keyboard. opened: the focus goes into the card (onto the card itself when nothing in it asked for the cursor), so the next tab is the
// card's first stop and not the darkened page's behind it. open: tab stays in the card, its side cards and an open list or calendar, going round from the last stop to
// the first. closed: the focus goes back to what opened it (found again if the page was drawn meanwhile)
let sheetFrom = null;
function sheetKeysOpen(was){ if (!was) sheetFrom = KEYS ? kbPlace(document.activeElement) || kbAt : null; }   // (was: a card was open already, and this one takes its place: what opened the first is kept. kbAt: the press drew the page before the card opened, and the pressed thing is already gone)
function sheetKeysIn(){ if (KEYS && !sheet.contains(document.activeElement)) { sheet.tabIndex = -1; sheet.focus({preventScroll: true}); } }
function sheetKeysOut(){
  const pl = sheetFrom; sheetFrom = null; if (!pl || !KEYS) return;
  setTimeout(() => { if (scrim.classList.contains('open')) return; const a = document.activeElement, t = kbAgain(pl); if (t && (!a || a === document.body || sheet.contains(a))) t.focus({preventScroll: true}); }, 0);
}
const KB_STOPS = 'button, a[href], input, select, textarea, summary, [tabindex], [contenteditable]';
document.addEventListener('keydown', e => {
  if (e.key !== 'Tab' || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || !scrim.classList.contains('open')) return;
  const stops = [sheet, document.getElementById('side'), document.getElementById('sidel'), ...document.querySelectorAll('.dpop')].filter(Boolean)
    .flatMap(l => [...l.querySelectorAll(KB_STOPS)]).filter(x => x.tabIndex >= 0 && !x.disabled && x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden');
  const at = stops.indexOf(document.activeElement), last = stops.length - 1;
  if (!stops.length) { e.preventDefault(); return; }
  if (at < 0) { e.preventDefault(); stops[e.shiftKey ? last : 0].focus(); }
  else if (!e.shiftKey && at === last) { e.preventDefault(); stops[0].focus(); }
  else if (e.shiftKey && at === 0) { e.preventDefault(); stops[last].focus(); }
});
