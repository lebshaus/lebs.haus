// the tabs' exact height (it varies with the phone's home-bar space), for anything that sits right on top of them
// the screen's height as css sees it (100dvh) against the window's real one (innerHeight). a browser inside another app can open the page in a shorter window and
// still give 100dvh the whole phone's height: everything centered by it then sits too low, its end under the tab bar. when 100dvh is the taller of the two, --vh is the
// window's height and the css centers by it (var(--vh, 100dvh)); where the two agree (safari, chrome, the home screen app) --vh isn't set and nothing changes
let vhProbe = null;
function vhFit(){ const h = document.documentElement; if (!document.body || !CSS.supports('height', '100dvh')) return;
  if (!vhProbe) { vhProbe = document.createElement('div'); vhProbe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100dvh;visibility:hidden;pointer-events:none'; vhProbe.setAttribute('aria-hidden', 'true'); document.body.appendChild(vhProbe);
    // (the probe is the window's own height, so its size changing is the window's: x's in-app browser opens the page in a tall window and shrinks it to
    // its real height without the page hearing a resize, which left every measure from the tall moment (the tab bar 1,050px below the window's bottom). measured again then)
    if (window.ResizeObserver) { let last = -1; new ResizeObserver(e => { const hh = e[0].contentRect.height; if (Math.abs(hh - last) < .5) return; const first = last < 0; last = hh; if (!first) winSized(); }).observe(vhProbe); } }
  const d = vhProbe.getBoundingClientRect().height; if (d - innerHeight > 1) h.style.setProperty('--vh', innerHeight + 'px'); else h.style.removeProperty('--vh'); }
// the tab bar's top at rest, for both measures below: the room it takes (--navh) was read with the arrival's transform still in it, so while the bar waited under
// the edge (the sign-in intro) it counted as its own height shorter, and the intro's dot and color code sat that half lower than the middle of the screen over the bar
const navTop = n => { const tf = getComputedStyle(n).transform; return n.getBoundingClientRect().top - (tf && tf !== 'none' ? new DOMMatrix(tf).m42 : 0); };
function navH(){ vhFit(); const n = document.querySelector('nav'), bd = document.body; if (bd) { const cs = getComputedStyle(bd); document.documentElement.style.setProperty('--pt', (parseFloat(cs.paddingTop) || 0) + 'px'); const mn = document.querySelector('main'), cut = bd.style.paddingBottom; bd.style.paddingBottom = ''; const pb = parseFloat(cs.paddingBottom) || 0; bd.style.paddingBottom = cut;   /* (what fitTail took off for the page before isn't this one's: with it, the landing and log in ended that much under the window, and a computer's scroll bar came for it) */ document.documentElement.style.setProperty('--pb', (pb + (mn ? parseFloat(getComputedStyle(mn).paddingBottom) || 0 : 0)) + 'px');   /* (the page's and main's bottom padding, so the gate ends exactly at the tab bar) */ }   /* (the page's top padding; the gate pulls up by it so it fills the screen) */ if (n && !n.getClientRects().length) document.documentElement.style.setProperty('--navh', '0px');   /* (no tab bar drawn: none to leave room for. its top read 0, the whole screen, and log in lost its centering) */ else if (n && navTop(n) <= document.documentElement.clientHeight) document.documentElement.style.setProperty('--navh', (document.documentElement.clientHeight - navTop(n)) + 'px');   /* (not while the bar is below the window's bottom: a window still changing size) */
  // the tab bar's top, measured, for the landing's and log in's room (the screen below the notch to the tab bar). the tab bar is pinned to the window's real
  // bottom, so this is right in any browser, where 100dvh and innerHeight can both be the whole phone's height (x's in-app browser) and left the block too low. with no
  // tab bar on screen --ntop isn't set and the css's own sum is used
  // (its place at rest: the transform its arrival animates (gnavin, dkwait: up from under the edge) is taken back out, so a measure while the page loads
  // isn't too low; the translate it keeps, iphone safari's 7px, stays in)
  { const de = document.documentElement, t = n && n.getClientRects().length ? navTop(n) : 0;
    if (t > de.clientHeight) {}   // (below the window's bottom: a window still changing size; the last good measure stays)
    else if (t > 0) de.style.setProperty('--ntop', t.toFixed(2) + 'px'); else de.style.removeProperty('--ntop'); }   /* (from the nav's top to the bottom of the screen: the floating pill on phones has a gap under it) */ }
let centerT = 0;
const winSized = () => { navH(); fitPaint(); clearTimeout(centerT); centerT = setTimeout(centerSrch, 300); };
addEventListener('resize', winSized);   // (recentered once the screen has stopped changing: while a keyboard slides away the screen's height changes step by step, and measuring in the middle left the block too high)
// the landing page: the wordmark and the search box are centered between the top of the screen and the tab bar, measured
// (the block's height and the bar's both change with the screen, so a fixed guess left it a little low)
const sqKeys = () => { const q = document.getElementById('sq'); return !!q && document.activeElement === q && matchMedia('(hover: none)').matches; };   // (a phone's keyboard is up for the search box)
// on a phone, logged in or out, the dock's search tab puts the cursor in the box and the page stays put (it's centered first, measured with no keyboard); the keyboard comes up a beat
// after the box starts to fade in (logged out: 1.05s after the tap, the css .srch.in .sbox delay) plus SQ_KB_LAG, half a second. logged in the page has no build (the box is just there), so the keyboard comes up at once.
// a phone only lets a focus happen during the tap itself, so the box takes the cursor right then, with its keyboard turned off (inputmode none) and its cursor invisible; when
// the box starts fading in the keyboard is turned back on and the cursor shown. [estimate] whether a phone brings the keyboard up for that change is not verified (iphone safari
// untested). from anywhere that has no build, the box takes the cursor at once
const SQ_KB_LAG = 500;
function sqOpenOut(){
  if (!matchMedia('(hover: none)').matches) return;
  const q = document.getElementById('sq'); if (!q || document.querySelector('main .srch.has')) return;
  navH(); centerSrch();
  // no build on this page (logged in, or reduced motion: the box isn't fading in): the keyboard comes up at once, in the tap itself (it waited for an animation that wasn't there)
  const sb = document.querySelector('main .srch .sbox'), built = !!sb && !!sb.closest('.srch.in') && sb.getAnimations().some(a => a.playState !== 'finished');
  if (!built) { q.focus({preventScroll: true}); return; }
  // the fade's own delay, read from the page's css on a throwaway copy
  const pr = document.createElement('div'); pr.className = 'srch in'; pr.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none'; pr.innerHTML = '<div class="sbox"></div>'; document.body.appendChild(pr);
  const kbAt = Math.max(0, parseFloat(getComputedStyle(pr.firstChild).animationDelay) * 1000 || 0) + SQ_KB_LAG; pr.remove();
  q.dataset.kbhold = '1'; q.setAttribute('inputmode', 'none'); q.style.caretColor = 'transparent'; q.focus({preventScroll: true});
  setTimeout(() => { const r = document.getElementById('sq'); if (!r) return; delete r.dataset.kbhold; r.removeAttribute('inputmode'); r.style.caretColor = ''; if (view === 'search' && !(document.querySelector('main .srch.has')) && document.activeElement !== r) r.focus({preventScroll: true}); }, kbAt);
}
// how tall the keyboard + its bar is on THIS phone: measured the first time the box is tapped (the page's resting height minus the visible height) and remembered. it differs a lot:
// 330 on one iphone (safari), 396 on a phone with the newer bar. [estimate] before the first measurement it's half the screen (396/793 and 330/695 both sit under that), an estimate
let kbMeasured = 0, restH = 0, kbNew = false;
try { kbMeasured = +localStorage.getItem('kbh') || 0; } catch (e) {}
// (earlier versions added 58px here for ios's up / down / check bar in the home screen app and app browsers. it was a wrong read: the box sat low because the roof was
// measured from every part of the logo, since fixed in roofOver, not because the bar was missing from the measure. the visible height already ends above the bar there,
// as in x's browser (?kb: vv bottom 343 with the bar's top at 353), so the extra 58 put the box 68px too high in the home screen app. it was taken out)
const kbTall = () => kbMeasured || Math.round(innerHeight * .5);
function kbMeasure(){
  const vv = window.visualViewport; if (!vv || !restH || !sqKeys()) return;
  const kb = Math.round(restH - vv.height); if (kb < 150 || kb > 600 || Math.abs(kb - kbMeasured) < 3) return;
  kbMeasured = kb; kbNew = true; try { localStorage.setItem('kbh', String(kb)); } catch (e) {}
}
let sqBase = null, sqT = 0, sqTries = 0;
// (the box's resting bottom edge is measured once, as the cursor lands, in page coordinates, so it can't be thrown off by the slide itself or by the browser scrolling the page;
// the earlier version re-measured the box while it was still sliding and added the slide again, so it climbed higher each time the screen changed)
function sqLift(){
  const s = document.querySelector('main .srch');
  // the browser likes to scroll the page itself to put a clicked box in the middle of what's left above the keyboard (Chrome did it by 160px, measured): the
  // block then sits far above where it should. on this start screen it's put back at the top
  if (s && !s.classList.contains('has') && sqKeys() && scrollY > 0 && sqTries++ < 4) { scrollTo(0, 0); clearTimeout(sqT); sqT = setTimeout(sqLift, 250); return; }
}
// while the box is focused on the start screen the page can't scroll at all, so the browser has nothing to scroll into view (the snap-back stays as a backup)
const sqLock = on => { const h = document.documentElement.style; if (on) { h.overflow = 'hidden'; h.overscrollBehavior = 'none'; } else { h.removeProperty('overflow'); h.removeProperty('overscroll-behavior'); } };
const sqLockIf = () => { const s = document.querySelector('main .srch'); if (s && !s.classList.contains('has') && matchMedia('(hover: none)').matches) sqLock(true); };
document.addEventListener('pointerdown', e => { if (e.target.id === 'sq') sqLockIf(); }, true);
document.addEventListener('focusin', e => {
  if (e.target.id === 'sq') sqLockIf();
  // experiment: iOS draws its up / down / check bar above the keyboard for any web input; briefly marking the box inputmode=none as it takes focus
  // is a reported way to suppress it (not guaranteed). the box gets its normal keyboard back 100ms later
  if (e.target.id === 'sq' && !e.target.dataset.kbhold && matchMedia('(hover: none)').matches) { const t = e.target; t.setAttribute('inputmode', 'none'); setTimeout(() => t.removeAttribute('inputmode'), 100); }
  if (e.target.id === 'sq') { const vv = window.visualViewport; if (!vv || vv.height >= innerHeight - 50) restH = innerHeight; kbNew = false; }
  if (e.target.id !== 'sq') return;
  const s = document.querySelector('main .srch'); if (!s) return;
  Promise.allSettled(s.getAnimations().map(a => a.finished)).then(() => {   // (after any slide still coming back down has finished)
    const x = s.querySelector('.sbox'); if (!x || document.activeElement !== e.target) return;
    sqTries = 0; sqSnap = 0;
    sqBase = x.getBoundingClientRect().bottom + scrollY; clearTimeout(sqT); sqT = setTimeout(sqLift, 200);
  });
});
document.addEventListener('focusout', e => { if (e.target.id === 'sq') { sqLock(false); if (kbNew) { kbNew = false; setTimeout(centerSrch, 450); } sqBase = null; sqTries = 0; sqSnap = 0; const s = document.querySelector('main .srch'); if (s) s.style.removeProperty('padding-top'); } });
// put the page back the instant the browser scrolls it (not 200ms later) so the hop never shows; capped so it can't fight the browser forever
let sqSnap = 0;
const sqHold = () => { const s = document.querySelector('main .srch'); if (sqBase !== null && scrollY > 0 && s && !s.classList.contains('has') && sqKeys() && sqSnap++ < 20) scrollTo(0, 0); };
addEventListener('scroll', () => { sqHold(); if (sqBase !== null && scrollY > 0) { clearTimeout(sqT); sqT = setTimeout(sqLift, 200); } }, {passive:true});
if (window.visualViewport) visualViewport.addEventListener('scroll', sqHold);
// with the keyboard up, the box must sit 12px above what's still visible (the visual viewport's bottom). when the resting place
// didn't allow for this keyboard (x's browser: the box sat 25px under the visible bottom while the saved keyboard said it shouldn't, seen with ?kb), the block glides up by what's
// missing, with the page's own .45s ease (.srch's padding transition). never with the roof past the top of the screen
// how far the logo's roof sticks up above the logo's own box: the roof and the wall, measured (only those two: every other part of the logo sits inside its box)
const roofOver = b => { const bt = b.getBoundingClientRect().top; let o = 0; b.querySelectorAll('.broof, .bwall').forEach(e => { const r = e.getBoundingClientRect(); if (r.height) o = Math.max(o, bt - r.top); }); return o; };
function sqFit(){
  const s = document.querySelector('main .srch'), vv = window.visualViewport; if (!s || !vv || s.classList.contains('has') || !sqKeys()) return;
  const x = s.querySelector('.sbox'), b = s.querySelector('.brand'); if (!x || !b) return;
  const over = x.getBoundingClientRect().bottom - (vv.offsetTop + vv.height - 12); if (over < .5) return;
  const top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sat')) || 0, bt = b.getBoundingClientRect().top, roof = roofOver(b);
  const up = Math.min(over, Math.max(0, bt - roof - top)); if (up < .5) return;
  const de = document.documentElement; de.style.setProperty('--spx', (parseFloat(getComputedStyle(s).paddingTop) - up).toFixed(2) + 'px'); de.classList.add('spm');
}
if (window.visualViewport) ['resize', 'scroll'].forEach(t => visualViewport.addEventListener(t, () => { clearTimeout(sqT); sqT = setTimeout(() => { kbMeasure(); sqLift(); sqFit(); }, 200); }));   // (read once the screen has stopped moving, not in the middle of the keyboard sliding up)
function centerSrch(){
  const s = document.querySelector('main .srch'); if (!s || s.classList.contains('has') || scrollY || sqKeys()) return;   // (with the keyboard up on a phone it stays exactly where it was)
  const b = s.querySelector('.brand'), x = s.querySelector('.sbox'), n = document.querySelector('nav'); if (!b || !x || !n) return;
  const top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sat')) || 0, bt = b.getBoundingClientRect().top, h = x.getBoundingClientRect().bottom - bt;   // (from the top of the screen, below the notch)
  let want = top + (n.getBoundingClientRect().top - top - h) / 2; const de = document.documentElement;
  // on a phone the block rests high enough that the keyboard (and its bar) always comes up below it, so nothing ever has to slide: its bottom edge + 12 stays above KB_TALL
  // from the bottom of the screen (kbTall: measured on this phone the first time it opens, see above)
  // (never with the roof above the top of the screen: on a very short phone, like a first-gen se, there isn't room for both, and a cut-off logo is worse than a box the keyboard's bar sits against)
  if (matchMedia('(hover: none)').matches) {
    const over = roofOver(b);   // (how far the roof sticks up above the logo's own box: measured)
    want = Math.max(top + over, Math.min(want, innerHeight - kbTall() - 12 - h));
  }
  if (Math.abs(want - bt) < .25) { de.style.setProperty('--spx', parseFloat(getComputedStyle(s).paddingTop).toFixed(2) + 'px'); de.classList.add('spm'); return; }   // (already centered: pin that spot, so the keyboard can't move it)
  de.classList.add('spfix');
  de.style.setProperty('--spx', (parseFloat(getComputedStyle(s).paddingTop) + want - bt).toFixed(2) + 'px'); de.classList.add('spm');
  s.getBoundingClientRect(); requestAnimationFrame(() => requestAnimationFrame(() => de.classList.remove('spfix')));
}
