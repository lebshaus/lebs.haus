/* the garage opens with an intro that builds the page, once per visit (every garage, as a trial; before, it was the empty garage's alone) (GI: when each part starts, in ms):
     0      "welcome to" and the site's name, alone on the blank page: in 1s, there 1s, out 1s
     3000   your dot, twice its size, fades in at the middle of the screen (1s)
     4250   the dot slides left (1.6s: a quick push and a long glide to rest, see the css) as your #color slides out of it to the right, from behind the dot: it sits in a box that starts at
            the dot's middle and moves with the dot, and the dot is drawn over it, so it comes out past the dot's edge (the same time and curve); the pair ends exactly centered
            (the slide is half the gap plus half the whole color's measured width: gIntroFit)
     6250   the pair fades out (1s): four and a quarter seconds from its first fade to its last
     7250   the moment the pair is gone, the tab bar slides up from the bottom as it fades in (1s)
     7850   your dot and name fade in where they live (1s), then "0 vehicles" (8450) and the add vehicle card (9050), .6s each
   a redraw mid-way carries on from where it was. a tap, a click or a key skips it: whatever is showing fades away as the finished page fades in
   (GI_SKIP), never a jump. reduced motion: no intro */
const GI = {dot: 3000, slide: 4250, hold: 6250, nav: 7250, head: 7850, sum: 8450, add: 9050, end: 9650}, GI_SKIP = 600;
// (the quick intro's own times, in the whole intro's ms (it plays them at GI_K): the dot fades in over its full 1s (2000 here), the slide starts the moment
// it's in, and the pair fades out as soon as the slide has landed (no rest), over .5s; then the page as before. its own fade: gdotq in the css)
// (a load or refresh no longer plays GIQ: the page is drawn whole and only its cards cascade (gWaveNext, cardWave). GIQ and the quick intro's code are still here, unused: a load or refresh with cars skips the intro)
const GIQ = {dot: 3000, slide: 5000, hold: 0, nav: 8000, head: 8100, sum: 8200, add: 8300, end: 8800};   // (50ms apart (100 of the whole intro's ms), each still .2s)
// (the dot is for a sign in alone. a load or refresh shows a blank page (the tab bar too) until the server's copy of the garage is here
// (gQWait; at most GI_HOLD_MAX, then whatever this device has), then plays from GIQ.nav: the tab bar, the dot and name, "N vehicles", the cards, 100ms apart,
// each in over .2s. hold 0: nothing left to wait for once it's playing)
// (in the quick one your dot and name, "N vehicles" and the cards all take the same turns and the same fade: GIQ_WAVE apart (head, sum, add), each .6s of
// the whole intro's (.3s at the quick pace; the dot and name were 1s, .5s), the cards' own. html.gq marks the quick one for the css)
const G = () => gQuick ? GIQ : GI;
/* the quick intro's cards come in as a wave: your dot and name, then "N vehicles", then the first card, the second... one after another, GIQ_WAVE apart
   (half the 600 between the page's own parts, so at the quick pace 150ms), each with the parts' own fade. only the cards on the screen take a turn: the ones below it
   (and the sold ones, if they're below) come with the last one that's showing. the intro's end moves out by the wave's length (gWave). the sign-in intro does the same at a
   load's pace (gOff). [estimate] GIQ_WAVE is a chosen value, not measured.
   to feel quicker, the dot and name and "N vehicles" keep their .3s fades 150ms apart; the first card starts 150ms after
   "N vehicles" as before, and the cards now come 100ms apart (GIQ_WAVE 200 of the whole intro's ms), each fading in over .2s (.4s of the whole intro's).
   everything on the same beat: the dot and name, "N vehicles" and each card 100ms apart (head, sum, add 200 apart in GIQ), each fading in over .2s */
const GIQ_WAVE = 100;   // (50ms apart at the quick pace)
// (after a sign in: your dot and name, then "N vehicles", at the intro's own pace, then the cards come in as they do on every load, cardWave's own times:
// UW_GAP apart, each over UW_IN. every card on the screen takes a turn; the ones below it come with the last)
const gOff = n => (gQuick ? GIQ_WAVE : UW_GAP) * n;   // (when the nth one's turn comes, counted from the first's, in the whole intro's ms)
let gWave = 0;
const gEnd = () => G().end + gWave;
function gWaveFit(){
  gWave = 0;
  const lists = [...main.querySelectorAll('.vlist.gi, .sechead.soldh.gi')]; if (!lists.length) return;
  const items = []; lists.forEach(l => { if (l.classList.contains('vlist')) { const d = l.style.animationDelay; l.classList.remove('gi'); l.style.animationDelay = ''; [...l.children].forEach(c => items.push([c, d])); } else items.push([l, l.style.animationDelay]); });
  const nav = document.querySelector('nav'), bottom = innerHeight - (nav ? nav.getBoundingClientRect().height : 0);
  // (each one on the screen takes the next turn; the ones below it share the last one's turn)
  let n = 0; items.forEach(([e, d]) => { const on = e.getBoundingClientRect().top < bottom; e.classList.add('gi'); if (!gQuick) e.style.animationDuration = UW_IN + 'ms'; e.style.animationDelay = (parseFloat(d) + gMs(gOff(on ? n : Math.max(0, n - 1)))) + 'ms'; if (on) n++; });
  gWave = gOff(Math.max(0, n - 1));
}
/* the whole intro, welcome and all, is for a sign in (and a sign-in link). a page opened on a garage that's already signed in (a load, a refresh) plays the quick one:
   from the dot (GI.dot), every time and every animation's length at GI_K of the whole one's, so the dot is in and its color out at once. and it waits for the garage:
   if the server's copy isn't here when the pair has finished its slide and is resting (GI_HOLD, just before it fades), the pair rests on until it is (at most GI_HOLD_MAX),
   so the page is built from the real garage, once. on the live site the garage is usually here long before that moment, so it plays straight through: 3.3s.
   [estimate] GI_K is a chosen value (half the pace), not measured from anything */
const GI_K = .5, GI_HOLD_MAX = 8000;
// a load or refresh: blank until the server's garage is here, so the cascade is built from it and never from this device's last saved copy (or GI_HOLD_MAX passes: offline)
// (the plates are waited for by the cards' own cascade, cardWave: the dot and name and "N vehicles" don't wait for them)
let gQCapped = false, gQCapT = null, gWaveNext = false;
const gQWait = () => { if (!gQuick || gQCapped || gIntroAt || gIntroOver || matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  if (!gQCapT) gQCapT = setTimeout(() => { const held = !!main.querySelector('.ghold'); gQCapped = true; if (view === 'garage' && held) render(); }, GI_HOLD_MAX);   // (only a page still blank is drawn: it used to draw the garage again 8s after every load, taking the cursor out of an editor)
  return !gFresh; };
let gQuick = true, gHeld = 0, gHoldAt = 0, gHoldT = null, gHoldCap = null;
const gK = () => gQuick ? GI_K : 1;
const gT = () => { const real = (gHoldAt || Date.now()) - gIntroAt - gHeld; return gQuick ? GIQ.nav + real / GI_K : real; };   // (where the intro is, in the whole intro's own ms; stopped while it waits)
const gMs = ms => Math.round(ms * gK());   // (the whole intro's ms, as this one plays them)
const gPause = on => document.getAnimations().forEach(a => { const t = a.effect && a.effect.target, nav = document.querySelector('nav'); if (t && a.id !== 'gskip' && (main.contains(t) || t === nav)) on ? a.pause() : a.play(); });
function gHoldStart(){ if (gFresh || gIntroOver || gIntroSkipping || gHoldAt || !gIntroAt) return; gHoldAt = Date.now(); clearTimeout(gIntroT); gPause(true); clearTimeout(gHoldCap); gHoldCap = setTimeout(gHoldEnd, GI_HOLD_MAX); }
function gHoldEnd(){ clearTimeout(gHoldT); clearTimeout(gHoldCap); if (!gHoldAt) return; gHeld += Date.now() - gHoldAt; gHoldAt = 0; gPause(false);
  clearTimeout(gIntroT); gIntroT = setTimeout(gIntroEnd, Math.max(0, gMs(gEnd() - gT()))); }
const gIntroOn = () => !!gIntroAt && !gIntroOver;
function gIntroNow(){   // ms into the intro for this drawing, or -1 when there's none (any more)
  if (gIntroOver || matchMedia('(prefers-reduced-motion: reduce)').matches) return -1;
  if (!gIntroAt) gIntroAt = Date.now();
  const t = gIntroSkipping ? gSkipT : gT();   // (skipped: stopped at that moment)
  if (t >= gEnd()) { gIntroOver = true; return -1; }
  return t;
}
function gIntroHTML(t){
  if (gQuick) return '';   // (the quick one has no dot)
  return `${t < GI.dot ? `<p class="gwelcome" style="animation-delay:${-t}ms"><span>welcome to ${SITE_ID.name}</span></p>` : ''}
    <div class="gdot${gQuick ? ' gq' : ''}" style="animation-delay:${gMs(GI.dot - t)}ms" aria-hidden="true"><span class="gdrow" style="animation-delay:${gMs(G().slide - t)}ms">${dot(ME.color, 'big', ME.username)}<span class="gdclip"><b class="gdhex" style="color:${esc(ME.color)};animation-delay:${gMs(G().slide - t)}ms">${esc(ME.color)}</b></span></span></div>`;
}
// after each drawing: the slide measured from the color's real width (and the pair made smaller if a narrow screen can't hold it at twice),
// the tab bar kept out until the name arrives, and the end of the intro booked
function gIntroFit(){
  if (gWaveNext && view === 'garage') { gWaveNext = false; cardWave(waveCards(main)); }
  const g = main.querySelector('.gdot'), on = (!!g || (gQuick && !!main.querySelector('header.top.who.gi'))) && view === 'garage' && gIntroOn(), de = document.documentElement;
  const was = de.classList.contains('gintro');
  de.classList.toggle('gintro', on); de.classList.toggle('ghold', view === 'garage' && !!main.querySelector('.ghold'));
  if (!on) { de.style.removeProperty('--gnd'); de.style.removeProperty('--gk'); de.classList.remove('gq'); return; }
  de.style.setProperty('--gk', gK()); de.classList.toggle('gq', gQuick);   // (every intro animation's length is its own times this: the css)
  // (the tab bar isn't redrawn, so its animation starts once: its delay is set then and left alone. changing it on a later drawing
  // would count the shorter delay from that first start, and bring the bar up early by however long ago that was)
  if (!was) de.style.setProperty('--gnd', gMs(G().nav - (gIntroSkipping ? gSkipT : gT())) + 'ms');
  const fit = () => { if (!g.isConnected) return;
    { const w = main.querySelector('.gwelcome span'); if (w) { w.style.fontSize = ''; const ww = w.getBoundingClientRect().width, wr = innerWidth - 32; if (ww > wr) w.style.fontSize = (parseFloat(getComputedStyle(w).fontSize) * wr / ww).toFixed(3) + 'px'; } }   // (the welcome line: its own size, less only to stay inside the page's 16px edges)
    const hx = g.querySelector('.gdhex'), d = g.querySelector('.pdot'), room = innerWidth - 32;
    const GS = 2;   // (twice the header's size, on every screen)
    g.style.setProperty('--gs', GS);
    const W = e => e.getBoundingClientRect().width; const GAP = e => parseFloat(getComputedStyle(e).fontSize) * .12; let dw = W(d), hw = W(hx), gap = GAP(hx);   // (.12em: the gap the header keeps before a color code, as in the css)
    if (dw + gap + hw > room) { g.style.setProperty('--gs', (GS * room / (dw + gap + hw)).toFixed(4)); dw = W(d); hw = W(hx); gap = GAP(hx); }
    g.style.setProperty('--gsh', ((gap + hw) / 2).toFixed(2) + 'px');
    // the color's way out of the dot: it starts its whole width behind the dot's middle (--gdx to the left of where it ends), inside a box that begins at that middle and shows nothing left of it
    g.style.setProperty('--gdx', (hw + gap + dw / 2).toFixed(2) + 'px'); };
  if (g) { fit(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit); }   // (the quick one has no dot to fit)
  gWaveFit();
  if (gIntroSkipping) { gSkipApply(); return; }   // (redrawn while a skip is fading: the same stopped moment, the fade carried on)
  if (gHoldAt) { gPause(true); return; }   // (redrawn while it waits for the garage: the new drawing waits at the same moment)
  clearTimeout(gIntroT); gIntroT = setTimeout(gIntroEnd, Math.max(0, gMs(gEnd() - gT())));
  clearTimeout(gHoldT); if (!gFresh && gT() < G().hold) gHoldT = setTimeout(gHoldStart, gMs(G().hold - gT()));
}
function gIntroEnd(){
  if (gIntroOver && !document.documentElement.classList.contains('gintro')) return;
  gIntroOver = true; clearTimeout(gIntroT); clearTimeout(gHoldT); clearTimeout(gHoldCap); gHoldAt = 0; document.documentElement.classList.remove('gintro', 'gq'); document.documentElement.style.removeProperty('--gnd'); document.documentElement.style.removeProperty('--gk');
  { const n = document.querySelector('nav'); if (n) ['animation', 'opacity', 'transform', 'transition'].forEach(k => n.style.removeProperty(k)); }
  if (view === 'garage') render();
}
// skipped: the intro stops where it is (every part's animation paused, so nothing that hadn't arrived yet starts to), and then one of two things:
// - something of the intro's own is showing (the welcome line, or the dot and its color): only that fades out, over GI_SKIP; once it's gone the
//   finished page and the tab bar fade in, over GI_SKIP again (the tab bar rising, as it does in the intro)
// - the page's own parts are already arriving (from GI.nav on): they carry on from where they are to all there, over GI_SKIP
// both on the site's arriving curve. the page can be touched once it's all there. (a redraw in the middle draws the same stopped moment: gIntroFit)
let gSkipAt = 0, gSkipT = 0, gSkipOut = false, gSkipT2 = null;
let gSkipGo = null, gSkipT3 = null;   // a skip that's waiting for the garage to arrive: what finishes it, and its latest moment
function gSkipApply(){
  const nav = document.querySelector('nav'), el = Date.now() - gSkipAt, opt = {duration: GI_SKIP, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'forwards', id: 'gskip'};
  document.getAnimations().forEach(a => { const t = a.effect && a.effect.target; if (t && a.id !== 'gskip' && (main.contains(t) || t === nav)) a.pause(); });
  const outs = [...main.querySelectorAll('.gwelcome, .gdot')], parts = [...main.querySelectorAll('.gi'), nav].filter(Boolean);
  if (!gSkipT2) gSkipOut = outs.some(e => +getComputedStyle(e).opacity > .005);
  const go = (e, to) => { e.getAnimations().forEach(a => { if (a.id === 'gskip') a.cancel(); }); const c = getComputedStyle(e), from = {opacity: c.opacity};
    if (e === nav) { from.transform = c.transform; to.transform = 'none'; } e.animate([from, to], opt).currentTime = el; };
  if (gSkipOut) outs.forEach(e => go(e, {opacity: 0})); else parts.forEach(e => go(e, {opacity: 1}));
  if (gSkipT2) return;
  gSkipT2 = setTimeout(() => {
    // (the garage's own copy from the server isn't here yet, a slow connection: the page would fade in from what this device last saved and then change under
    // the eye when the real one lands. so the page waits, blank, and fades in once, whole, when it's here (flushG calls gSkipGo))
    if (!gFresh) { gSkipGo = () => { clearTimeout(gSkipT3); gSkipGo = null; done(); }; gSkipT3 = setTimeout(gSkipGo, Math.max(0, GI_HOLD_MAX - (Date.now() - gSkipAt))); return; }   // (at the latest GI_HOLD_MAX after the skip, as long as the quick intro's own wait can be)
    done();
  }, Math.max(0, GI_SKIP - el));
  const done = () => {
    const out = gSkipOut; gSkipT2 = null; gIntroSkipping = false;
    if (nav) nav.getAnimations().forEach(a => a.cancel());
    gIntroEnd();
    if (!out) return;
    gIntroFading = true; setTimeout(() => { gIntroFading = false; }, GI_SKIP);
    const o = {duration: GI_SKIP, easing: opt.easing};
    main.animate([{opacity: 0}, {opacity: 1}], o); if (nav) nav.animate([{opacity: 0, transform: 'translateY(100%)'}, {opacity: 1, transform: 'none'}], o);
  };
}
function gIntroSkipNow(){
  if (gIntroSkipping || gIntroOver) return;
  gSkipT = gT(); gSkipAt = Date.now(); gIntroSkipping = true; clearTimeout(gIntroT); clearTimeout(gHoldT); clearTimeout(gHoldCap); if (gHoldAt) { gHeld += Date.now() - gHoldAt; gHoldAt = 0; }   // (a skip while it waits: the skip takes over, still waiting for the garage itself)
  gSkipApply();
}
let gIntroFading = false;
let gIntroSkipping = false;
// a tap, a click or a key during the intro skips to the finished page (and does nothing else)
// except a tap on another tab: the intro ends at once and that page opens (the tab bar takes no taps while it arrives, so the tab is found by where the
// tap was). the tap only skipped, and the garage stayed: up to the intro's whole length, and as long as it waits for the garage, before a tab could be pressed
let gTabSwallow = false;
const gTabAt = e => { const n = document.querySelector('nav'); if (!n || e.clientX == null) return null;
  return [...n.querySelectorAll('.tab[data-view]')].find(t => { const r = t.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; }) || null; };
['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, e => {
  if (!document.documentElement.classList.contains('gintro')) return;
  e.preventDefault(); e.stopPropagation();
  const tab = ev === 'pointerdown' && gTabAt(e);
  if (tab && tab.dataset.view !== view) { gTabSwallow = true; setTimeout(() => { gTabSwallow = false; }, 600); gIntroSkipping = false; clearTimeout(gSkipT2); gSkipT2 = null; gIntroEnd(); view = tab.dataset.view; delMode = false; render(); scrollTo(0, 0); return; }
  gIntroSkipNow();
}, true));
document.addEventListener('click', e => { if (gTabSwallow) { gTabSwallow = false; e.preventDefault(); e.stopPropagation(); } }, true);   // (the click that follows that tap: the page is already open)
document.addEventListener('click', e => { if (gIntroSkipping || gIntroFading) { e.preventDefault(); e.stopPropagation(); } }, true);   // (the click that follows the skipping tap, and any other while the page fades in)
// a browser may offer to save the password right after a sign in, in a sheet over the page (safari does): the intro would play behind it.
// the page can't ask whether that sheet is up, but it does lose the keyboard's attention while it is. so after a password sign in the page
// stays blank (gWait) and the intro starts: when that attention comes back after having gone, or at a tap or a key (the sheet is surely gone),
// or after GW_NONE with it never having gone (no sheet came)
const GW_NONE = 1000;
let gwT = null, gwPoll = null, gwBlur = false;
function gwOnBlur(){ if (!gwBlur) { gwBlur = true; clearTimeout(gwT); } }
function gwOnFocus(){ if (gwBlur) gwGo(); }
function gwOnTap(){ gwGo(); }
function gWaitStart(){
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;   // (no intro to keep clear)
  gWait = true; gwBlur = false;
  addEventListener('blur', gwOnBlur); addEventListener('focus', gwOnFocus);
  ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, gwOnTap, true));
  if (!document.hasFocus()) gwOnBlur();
  gwPoll = setInterval(() => { if (!gwBlur && !document.hasFocus()) gwOnBlur(); else if (gwBlur && document.hasFocus()) gwGo(); }, 100);   // (in case a browser sends no blur or focus for its sheet)
  gwT = setTimeout(() => { if (!gwBlur) gwGo(); }, GW_NONE);
}
function gwGo(){
  if (!gWait) return; gWait = false; clearTimeout(gwT); clearInterval(gwPoll);
  removeEventListener('blur', gwOnBlur); removeEventListener('focus', gwOnFocus);
  ['pointerdown', 'keydown'].forEach(ev => document.removeEventListener(ev, gwOnTap, true));
  if (view === 'garage') render();
}
let gEmptyFade = 0;   // when the garage's last vehicle went (the add vehicle card fades back in from then)
// a car that was just added is first in the list while its editor is open, in the add card's place (it grows out of that card): with a car already there it used to be drawn in its
// sorted place, under the others, and the page jumped and scrolled to it. it takes its own place when the editor closes (vedClose slides the cards there)
const gOrder = l => { if (!(VED && VED.top)) return l; const i = l.findIndex(v => v.id === VED.id); return i > 0 ? [l[i], ...l.slice(0, i), ...l.slice(i + 1)] : l; };
// a long garage, as the page loads: the first GLAZY_N cards are drawn with the page and the rest join the list straight after, GLAZY_STEP at a time, one step a
// frame, so the first screen is up without waiting for every card (at 376 cars the load's drawing was one 500ms freeze on a slower phone, 120ms on a fast computer).
// only while the page is loading, before anything has been pressed or scrolled, at the top of the page, so nothing can be waiting on a card that isn't drawn yet
// (the editor, a new car, a drag); a page drawn again then starts its list again the same way. from the first press, key, wheel or touch on, every card is drawn at once, as before
const GLAZY_N = 24, GLAZY_STEP = 30;
let gLazyOK = true, gLazyRun = 0;
['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach(t => addEventListener(t, () => { gLazyOK = false; }, {capture: true, passive: true, once: true}));
function gLazyList(list, o){
  const run = ++gLazyRun, lazy = gLazyOK && list.length > GLAZY_N * 2 && scrollY < 1 && !VED && !IED && !dragMode() && !delMode;
  if (!lazy) return list.map(v => vehCard(v, o)).join('');
  let at = GLAZY_N;
  const step = () => { if (run !== gLazyRun || view !== 'garage') return;
    const l = main.querySelector('.vlist:not(.soldlist)'); if (!l) return;
    const t = document.createElement('template'); t.innerHTML = list.slice(at, at + GLAZY_STEP).map(v => vehCard(v, o)).join(''); at += GLAZY_STEP;
    const add = [...t.content.children]; l.append(t.content);
    // (the step's cards measured together, as one root: card by card, each one's measuring laid the page out again, five times the cost)
    const r = {querySelectorAll: q => add.flatMap(e => [...e.querySelectorAll(q)]), querySelector: q => { for (const e of add) { const x = e.querySelector(q); if (x) return x; } return null; }};
    specFitCards(r); fitPlates(r);
    if (at < list.length) requestAnimationFrame(step); };
  requestAnimationFrame(() => requestAnimationFrame(step));   // (after the first screen has been drawn)
  return list.slice(0, GLAZY_N).map(v => vehCard(v, o)).join(''); }
// the garage’s line when a save didn’t go through fades in when it comes and out when it goes (.25s, as an error's outline comes): it was there or gone at
// once. the page is drawn again many times while it shows, so each drawing starts the fade where the clock says it is (a drawing after the fade is over shows no motion);
// going, the line stays for its fade, unseen after
const GERR_MS = 250; let gErrSeen = '', gErrIn = 0, gErrOut = 0, gErrLast = '';
function gErrHTML(){
  const now = Date.now();
  if (gErr !== gErrSeen) { if (gErr && !gErrSeen) gErrIn = now; if (!gErr && gErrSeen) { gErrOut = now; gErrLast = gErrSeen; } gErrSeen = gErr; }
  if (gErr) return `<p class="gerr gin" style="animation-delay:-${Math.min(GERR_MS, now - gErrIn)}ms">${esc(gErr)}</p>`;
  if (now - gErrOut < GERR_MS) return `<p class="gerr gout" style="animation-delay:-${now - gErrOut}ms" aria-hidden="true">${esc(gErrLast)}</p>`;
  return '';
}
function garageHTML(){
  if (!ME) return gateHTML();
  const all = myVehicles();
  if (all || gErr) gHold = false;
  if (gHold || gWait || gQWait()) return '<i class="ghold" hidden></i>';
  // (a load or refresh: no intro of its own any more. the page is drawn whole at once and only the cards come in, as a cascade, see cardWave)
  // (a garage with no vehicles plays "welcome to" the site's name and the color dot animation until its first vehicle is added: a load or refresh of a
  // garage with no vehicles at all (a garage of only sold ones skips it) plays the whole intro, as a sign in does, every time, until there's one)
  if (gQuick && all && !gIntroOver && !gIntroAt && !matchMedia('(prefers-reduced-motion: reduce)').matches) { if (!all.length) gQuick = false; else { gIntroOver = true; gWaveNext = true; waveOn = true; } }   // (right after signing in: blank, tab bar too, until the garage is known. empty: the intro starts from this blank page)
  const act = all ? all.filter(v => !v.sold) : [], sold = all ? all.filter(v => v.sold) : [];
  if (all) { if (gPrevN === 0 && act.length === 1) gaddFade = Date.now(); if (gPrevN > 0 && act.length === 0) gEmptyFade = Date.now(); gPrevN = act.length; }
  // (a trial: the intro plays for every garage, not only an empty one, each time the page is loaded or refreshed on it and at each sign in: once, then never again that visit.
  // a garage with cars: they arrive with the add vehicle card's own start, GI.add)
  const it = all ? gIntroNow() : -1, gi = ms => it < 0 ? ['', ''] : [' gi', ` style="animation-delay:${gMs(ms - it)}ms"`];   // (the intro, see GI: each part's class and its start)
  // tap your dot to fade your #hex in beside your name (same as on someone else's garage)
  return `<header class="top who${gi(G().head)[0]}${it < 0 ? '' : ' gi1'}"${gi(G().head)[1]}><button class="udot" data-act="mhex" aria-label="show your color">${dot(ME.color, 'big', ME.username)}</button><h1 class="ttl">@${esc(ME.username)}${vb(ME)}<span class="uhex ${myHex ? 'show' : ''}" style="color:${esc(ME.color)}">${esc(ME.color)}</span></h1>${gErrHTML()}</header>
    ${!all ? `<p class="empty">loading your garage…</p>` : `<div class="gbar${gi(G().sum)[0]}"${gi(G().sum)[1]}><p class="gsum">${gSum(act)}</p><span class="gtools">${act.length ? `<button class="gadd ${Date.now() - gaddFade < 450 ? 'fadein' : ''}" style="animation-delay:-${Math.min(450, Date.now() - gaddFade)}ms" data-act="addveh" aria-label="add vehicle">${PLUS}</button>` : ''}${act.length > 1 || sold.length > 1 ? `<button class="sorttog ${sortOpen ? 'on' : ''}" data-act="sorttog">sort</button>` : ''}</span></div>
      ${act.length > 1 || sold.length > 1 ? sortHTML() : ''}
      <div class="vlist ${dragMode() ? 'dragmode' : ''} ${delMode ? 'delmode' : ''}${gi(G().add)[0]}"${gi(G().add)[1]}>${gLazyList(gOrder(sortVehBy(act)), {own: true, grip: act.length > 1, site: SITE_PROFILES.includes(ME.username), noBuy: NO_BUY.includes(ME.username)})}</div>`}
    ${all && !act.length ? `<div class="addwrap${gi(G().add)[0]}${it < 0 && Date.now() - gEmptyFade < 600 ? ' gain' : ''}"${it < 0 && Date.now() - gEmptyFade < 600 ? ` style="animation-delay:-${Date.now() - gEmptyFade}ms"` : gi(G().add)[1]}><button class="addveh" data-act="addveh"><span>${PLUS}add vehicle</span></button></div>` : ''}
    ${it >= 0 ? gIntroHTML(it) : ''}
    ${sold.length ? `<h2 class="sechead soldh${soldShut ? ' shut' : ''}${gi(G().add)[0]}"${gi(G().add)[1]}><button class="soldtap" data-act="soldtap" aria-expanded="${!soldShut}">sold<span class="schv"><i class="chv r" aria-hidden="true"></i></span></button></h2><div class="vlist soldlist ${soldShut ? 'shut' : ''} ${dragMode() ? 'dragmode' : ''} ${delMode ? 'delmode' : ''}${gi(G().add)[0]}"${gi(G().add)[1]}>${sortVehBy(sold).map(v => vehCard(v, {own: true, grip: sold.length > 1, site: SITE_PROFILES.includes(ME.username), noBuy: NO_BUY.includes(ME.username)})).join('')}</div>` : ''}
`;
}
// garage sort (remembered on this device). "sort" opens a row: year, time owned, price, custom.
// tap year / time owned / price again to flip it. custom is your own order: with the row open, drag the dots on each card.
const SORTS = [['year', 'year'], ['owned', 'time owned'], ['price', 'price'], ['custom', 'custom']];
// (a dealer's own garage can also be sorted by location, right after year: by the place's name for each car's plate state (the state itself where the dealer has named no place), a to z or z to a by the arrow)
// (only where there is something to sort: two or more places among the dealer's cars, by their named places or, where none is named, their plates' states)
const locOn = () => !!(ME && ME.kind === 'dealer') && new Set((myVehicles() || []).map(placeOf).filter(Boolean)).size > 1;
const sortsNow = () => locOn() ? [SORTS[0], ['loc', 'location'], ...SORTS.slice(1)] : SORTS;
const placeOf = v => { const st = String(v.state || '').toLowerCase(), pl = ((ME && ME.dealer && ME.dealer.places) || []).find(x => x[0] === st); return (pl ? pl[1] : st) || null; };
let sortOpen = false;
// one screen pixel, in px, for the sort row's whole-pixel steps (a zoom changes it and fires a resize)
const dpSet = () => document.documentElement.style.setProperty('--dp', 1 / (devicePixelRatio || 1) + 'px');
dpSet(); addEventListener('resize', dpSet);
function toggleSort(){
  const was = dragMode(); sortOpen = !sortOpen; if (sortOpen && delMode) setDel(false);
  const row = main.querySelector('.gsortrow'), btn = main.querySelector('.sorttog'), lists = main.querySelectorAll('.vlist');   // your vehicles and sold (each drags on its own)
  // open to the row's real height (not a guess), so the growing and the gap around it finish at the same moment
  if (row) {
    const t = row.style.transition; row.style.transition = 'none'; row.style.maxHeight = 'none';   // measure, unseen
    const h = row.getBoundingClientRect().height; row.style.maxHeight = ''; row.getBoundingClientRect(); row.style.transition = t;
    document.documentElement.style.setProperty('--sorth', h + 'px'); row.classList.toggle('open', sortOpen);   // kept on the page, so a redraw keeps it
  }
  if (btn) btn.classList.toggle('on', sortOpen);
  if (was !== dragMode()) { dragShift(lists, dragMode()); gripsSync(); }   // (sorted by anything but custom there are no dots, so no card changes)
  if (dragMode()) collapseForDrag();
}
// adding a vehicle, editing one or opening an item puts the sort row away, as a press on "sort" does; the order picked stays. left open on custom, a car just added was
// edited with the dots at its side: a press on them dragged the card, editor and all, off its place and saved a new order. and the row's room was lost to the editor twice, over it and under it
const sortShut = () => { if (sortOpen) toggleSort(); };
// (what the row takes of the page right now, so a card's place can be worked out as it will be with the row gone)
const sortRoom = () => { const r = main.querySelector('.gsortrow'); if (!r) return 0; const c = getComputedStyle(r); return r.getBoundingClientRect().height + parseFloat(c.marginTop) + parseFloat(c.marginBottom); };
// on a computer the dots take 28px from each card (the plate slides left), so a line of colors can wrap or unwrap. where one does, the line under the name grows or shrinks to its new, measured height on the padding's clock (.25s) and fades out while the words move: out for the first half, the words placed at their end width while unseen, back in for the second half. lines that don't wrap are left alone
const SHIFT_MS = 250, SHIFT_HALF = SHIFT_MS / 2;
function dragShift(lists, on){
  const cards = [...lists].flatMap(l => [...l.querySelectorAll(':scope > .veh.gripped')]);
  if (!cards.length || main.classList.contains('ghosted') || SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches) { lists.forEach(l => l.classList.toggle('dragmode', on)); return; }   // (ghosted: the cards are away behind the add card, with no slide to see)
  const lines = cards.map(c => c.querySelector('.vhead .vs')), box = el => el ? el.getBoundingClientRect() : null;
  const b0 = lines.map(box);
  cards.forEach(c => { c.style.transition = 'none'; });   // the end, measured unseen
  lists.forEach(l => l.classList.toggle('dragmode', on));
  const b1 = lines.map(box);
  lists.forEach(l => l.classList.toggle('dragmode', !on));
  cards.forEach(c => { c.getBoundingClientRect(); c.style.transition = ''; });
  const moved = lines.map((el, i) => el && b0[i] && b1[i] && Math.abs(b0[i].height - b1[i].height) > .5 ? [el, b0[i], b1[i]] : null).filter(Boolean);
  moved.forEach(([el, a, b]) => {
    el.style.width = a.width + 'px'; el.style.height = a.height + 'px'; el.style.overflow = 'visible'; el.getBoundingClientRect();
    el.style.transition = `height ${SHIFT_MS}ms ${EASE}, opacity ${SHIFT_HALF}ms ease`;
    el.style.height = b.height + 'px'; el.style.opacity = '0';
  });
  lists.forEach(l => l.classList.toggle('dragmode', on));
  if (!moved.length) return;
  setTimeout(() => moved.forEach(([el, , b]) => { el.style.width = b.width + 'px'; el.style.opacity = ''; }), SHIFT_HALF);
  setTimeout(() => moved.forEach(([el]) => { ['width', 'height', 'overflow', 'transition', 'opacity'].forEach(k => { el.style[k] = ''; }); }), SHIFT_MS + 20);
}
// custom order: open cards are too tall to shuffle, so they fold closed when drag mode starts and stay closed until it ends
function collapseForDrag(){
  const open = [...main.querySelectorAll('.vlist .veh.open')]; if (!open.length) return;
  open.forEach(c => {
    const body = c.querySelector('.vbody'), h0 = c.getBoundingClientRect().height; if (!body) return;
    body.classList.add('vout'); c.style.height = h0 + 'px'; c.getBoundingClientRect();
    c.style.transition = `height ${VEH_MS}ms ${VEH_EASE}`; c.style.height = (h0 - body.getBoundingClientRect().height) + 'px';
  });
  setTimeout(() => {
    open.forEach(c => { const b = c.querySelector('.vhead[data-k]'); if (b) openVeh[b.dataset.k] = false; });
    render();
  }, VEH_MS + 20);
}
const sortBy = () => (b => b === 'loc' && !locOn() ? 'custom' : b)((S.meta.gsort && S.meta.gsort.by) || 'custom');   // (a location sort with nothing to sort by: the saved order)
const dragMode = () => sortOpen && sortBy() === 'custom';
const modelYear = v => { const m = v.name.match(/^\s*((?:19|20)\d\d)\b/); return m ? +m[1] : null; };
function sortVehBy(list){ return sortList(list, S.meta.gsort); }
function sortList(list, g){
  if (!g || !g.by || g.by === 'custom' || (g.by === 'loc' && !locOn())) return list;   // custom = saved order
  const key = g.by === 'year' ? modelYear : g.by === 'owned' ? (v => !v.date || (v.sold && !v.soldOn) ? null : fromISO(v.sold ? v.soldOn : todayISO()) - fromISO(v.date)) : (v => v.total || null);
  const dir = g.asc ? 1 : -1;
  if (g.by === 'loc') return list.map((v, i) => [v, i, placeOf(v)]).sort((a, b) => (a[2] == null) - (b[2] == null) || (a[2] == null ? 0 : a[2].localeCompare(b[2]) * -dir) || a[1] - b[1]).map(x => x[0]);   // (the down arrow, the first press, is a to z)
  return list.map((v, i) => [v, i, key(v)]).sort((a, b) => (a[2] == null) - (b[2] == null) || (a[2] == null ? 0 : (a[2] - b[2]) * dir) || a[1] - b[1]).map(x => x[0]);
}
function sortHTML(){
  const g = S.meta.gsort || {}, by = sortBy();
  return `<div class="gsortrow ${sortOpen ? 'open' : ''}">${sortsNow().map(([k, t]) => `<button class="${by === k ? 'on' : ''}" data-act="gsort" data-k="${k}">${t}${by === k && k !== 'custom' ? `<i>${g.asc ? '↑' : '↓'}</i>` : ''}</button>`).join('')}</div>`;
}
// custom order: drag a card by its dots; the new order saves when you let go
// (held near the top or the bottom of the screen the page scrolls, see startDrag; the dots are also a button for the keyboard, see gripKey)
// where a card sits in the layout, ignoring any slide animation in progress
const dragSlot = el => { const t = el.style.transform; el.style.transform = 'none'; const r = el.getBoundingClientRect(); el.style.transform = t; return r; };
// cards that make room glide from their old spot to the new one
const VEH_PAD = 'padding .25s var(--ease)';   // (the card's own padding transition, .veh.gripped in the css: kept while a card's inline transition stands in for its class's)
const dragGlide = (el, before, at = dragSlot) => {
  const d = before - at(el).top; if (!d) return;
  el.style.transition = 'none'; el.style.transform = `translateY(${d}px)`;
  el.getBoundingClientRect();
  el.style.transition = 'transform .25s cubic-bezier(.2,.8,.2,1), ' + VEH_PAD; el.style.transform = '';
  const n = el._glide = (el._glide || 0) + 1;   // (the glide's inline transition goes once it has run, unless another glide has started: left on, it stood in for the card's own padding transition, and a shuffle that ended in the order it began (nothing to save, no redraw) left cards whose plates jumped when the sort row closed while the others' slid)
  setTimeout(() => { if (el._glide === n && !el.classList.contains('dragging')) el.style.transition = ''; }, DRAG_GLIDE_MS + 40);
};
// where a card sits in the layout whatever its slide has reached: the slide is a translateY, so it comes off the measured box (the keyboard's steps can follow each other inside one slide)
const dragLayout = el => { const r = el.getBoundingClientRect(), m = new DOMMatrixReadOnly(getComputedStyle(el).transform); return {top: r.top - m.m42, bottom: r.bottom - m.m42}; };
// (a browser that keeps the page still when things above the screen move (scroll anchoring) took about half of an upward scroll away, each card hopping over another counting as such a move: it's off while a card is held)
const dragAnchor = on => { document.documentElement.style.overflowAnchor = on ? 'none' : ''; };
const DRAG_GLIDE_MS = 250;   // (the glide's own .25s)
// the screen's room for cards: from below the notch to the top of the tab bar
function dragBand(){ const n = document.querySelector('nav'); return [inlSafe(), n && n.getClientRects().length ? n.getBoundingClientRect().top : innerHeight]; }
// the order the cards are in now, saved (only the cards that moved); false when none did
function saveOrder(list){
  const ids = [...list.querySelectorAll('.veh')].map(x => x.dataset.id);
  // (nothing moved, nothing saved: a press on the dots that let go where it was numbered the whole list again from 1, which changed nothing on the page but the
  // saved numbers, and with them where an owned car fell among the sold ones in the order the server sends)
  { const was = garageOrder((S.g && S.g.vehicles) || []).map(v => v.id).filter(id => ids.includes(id)); if (was.length === ids.length && was.every((id, i) => id === ids[i])) return false; }
  const byId = dict(Object.fromEntries((S.g ? S.g.vehicles : []).map(v => [v.id, v])));
  const ops = ids.map((id, i) => ({kind: 'vehicle', id, fields: {order: i + 1}})).filter(o => byId[o.id] && +byId[o.id].order !== o.fields.order);
  if (!ops.length) return false;
  vPushAll(ops); for (const o of ops) applyLocal(S.g.vehicles, o);
  persist(); render(); flushG(); return true;
}
function startDrag(grip, e){
  if (gripKb) gripEnd(false);
  const card = grip.closest('.veh'), list = card.parentNode, startY = e.clientY, base = card.getBoundingClientRect().top;
  e.preventDefault(); card.classList.add('dragging');   // listen on the window: moving the card in the page drops pointer capture
  dragAnchor(true);
  // (the zone that scrolls the page is the held card's own height from the top of the room for cards and from the tab bar; at the very edge the page goes a card's height and gap in the time a card takes to glide aside, so each step brings one more card into reach as fast as the cards make room)
  const band = dragBand(), zone = card.offsetHeight, rate = (zone + (parseFloat(getComputedStyle(card).marginBottom) || 0)) / DRAG_GLIDE_MS;   // (px per ms)
  let y = startY, sy = scrollY, acc = 0, last = 0, raf = 0;
  // the card follows the pointer and the cards it passes make room (its place on the screen is the pointer's own, so a scroll doesn't move it)
  const place = () => {
    let sib = card.previousElementSibling;
    while (sib && y < dragSlot(sib).top + sib.offsetHeight / 2) { const b4 = sib.getBoundingClientRect().top; list.insertBefore(card, sib); dragGlide(sib, b4); sib = card.previousElementSibling; }
    sib = card.nextElementSibling;
    while (sib && y > dragSlot(sib).top + sib.offsetHeight / 2) { const b4 = sib.getBoundingClientRect().top; list.insertBefore(sib, card); dragGlide(sib, b4); sib = card.nextElementSibling; }
    const nat = dragSlot(card).top;
    card.style.transform = `translateY(${y - startY - (nat - base)}px)`;
  };
  const move = ev => { y = ev.clientY; place(); };
  // [estimate] (the speed rises evenly from nothing at the zone's inner edge to full at the screen's edge: the shape is a choice, not measured. a direction only scrolls once the pointer has moved that way from where it picked the card up)
  const tick = t => {
    raf = requestAnimationFrame(tick);
    const dt = last ? Math.min(t - last, 50) : 0; last = t;
    const up = y < startY && y - band[0] < zone, down = y > startY && band[1] - y < zone;
    const f = up ? Math.min(1, (zone - (y - band[0])) / zone) : down ? Math.min(1, (zone - (band[1] - y)) / zone) : 0;
    if (f && dt) { acc += (up ? -1 : 1) * f * rate * dt; const d = Math.trunc(acc); acc -= d; if (d) scrollBy(0, d); }   // (whole pixels: a slow scroll would otherwise round to nothing)
    if (scrollY !== sy) { sy = scrollY; place(); }   // (the cards under the pointer change with the page, a wheel or a trackpad as well)
  };
  raf = requestAnimationFrame(tick);
  const end = () => {
    cancelAnimationFrame(raf); dragAnchor(false);
    removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
    // the dragged card settles into its new place, then the order saves
    card.style.transition = 'transform .15s cubic-bezier(.2,.8,.2,1), ' + VEH_PAD; card.style.transform = '';
    setTimeout(() => {
      card.classList.remove('dragging'); card.style.transition = '';
      saveOrder(list);
    }, DRAG_GLIDE_MS);
  };
  addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
}
// the dots for the keyboard (they're a button while the cards are in custom order): space or return lifts the card, up and down move it a place, space or return drops it and the order saves, escape puts it back. leaving the dots drops nothing: it puts the card back. each step is said to a screen reader (gripSay)
let gripKb = null;
const gripSay = t => { const l = document.getElementById('gripLive'); if (!l) return; l.textContent = ''; setTimeout(() => { l.textContent = t; }, 60); };
const gripWhere = c => { const all = [...c.parentNode.querySelectorAll(':scope > .veh')]; return `position ${all.indexOf(c) + 1} of ${all.length}`; };
const gripName = c => { const v = findVeh(c.dataset.id); return (v && v.name) || 'vehicle'; };
// the dots can be reached only while the cards are in custom order: tabbing skips them (and a screen reader hides them) otherwise
const gripsSync = () => main.querySelectorAll('.grip').forEach(g => { const on = dragMode(); g.tabIndex = on ? 0 : -1; if (on) g.removeAttribute('aria-hidden'); else g.setAttribute('aria-hidden', 'true'); });
// saving draws the page twice (as the card is dropped, and again when the server answers), and each drawing takes the keyboard's focus with it: for a while after a drop the dots get it back (gripAfter, at the end of each drawing), until the pointer or the focus goes somewhere else
let gripBack = null;
const gripAfter = () => { if (gripKb && !gripKb.card.isConnected) { gripKb = null; dragAnchor(false); } if (gripBack && Date.now() < gripBack.until && (!document.activeElement || document.activeElement === document.body)) gripFocus(gripBack.id); };
addEventListener('pointerdown', () => { gripBack = null; }, true);
addEventListener('focusin', e => { if (gripBack && !(e.target.closest && e.target.closest('.grip'))) gripBack = null; });
const gripFocus = id => { const g = main.querySelector(`.veh[data-id="${CSS.escape(id)}"] .grip`); if (g) g.focus({preventScroll: true}); };
// a card moved by the keyboard stays inside the room for cards, a gap (the space between cards) from its edges
function gripInView(card){
  const [top, bot] = dragBand(), r = dragLayout(card), gap = parseFloat(getComputedStyle(card).marginBottom) || 0;
  if (r.top < top + gap) scrollBy(0, r.top - top - gap); else if (r.bottom > bot - gap) scrollBy(0, r.bottom - bot + gap);
}
function gripEnd(commit){
  const s = gripKb; if (!s) return; gripKb = null; dragAnchor(false);
  const {card, list} = s; if (!card.isConnected) return;
  const id = card.dataset.id, name = gripName(card), g = card.querySelector('.grip');
  if (g) g.setAttribute('aria-pressed', 'false');
  card.classList.remove('dragging'); card.style.transition = ''; card.style.transform = '';
  if (commit) {
    const where = gripWhere(card); gripBack = {id, until: Date.now() + 8000};
    saveOrder(list);   // (draws the page again where something moved, and gripAfter gives the dots the focus back)
    gripSay(`dropped ${name}, ${where}`);
  } else {
    // back where it was, the cards in between gliding
    const cards = [...list.querySelectorAll(':scope > .veh')], tops = new Map(cards.map(c => [c, c.getBoundingClientRect().top]));
    list.insertBefore(card, s.next);
    if (g) g.focus({preventScroll: true});   // (moved in the page, the dots lost the focus)
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) cards.forEach(c => dragGlide(c, tops.get(c), dragLayout));
    gripSay(`cancelled, ${name} is back at ${gripWhere(card)}`);
  }
}
function gripKey(e){
  const g = e.target.closest && e.target.closest('.grip'); if (!g || e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
  if (gripKb && !gripKb.card.isConnected) { gripKb = null; dragAnchor(false); }   // (the page was drawn again while it was lifted)
  const card = g.closest('.veh'), list = card.parentNode, k = e.key, name = gripName(card);
  if (!gripKb) {
    if (k !== ' ' && k !== 'Enter') return;
    e.preventDefault();
    gripKb = {card, list, next: card.nextElementSibling};
    card.classList.add('dragging'); g.setAttribute('aria-pressed', 'true'); dragAnchor(true);
    gripSay(`picked up ${name}, ${gripWhere(card)}. the up and down arrows move it, space drops it, escape cancels.`); return;
  }
  if (k === ' ' || k === 'Enter') { e.preventDefault(); gripEnd(true); }
  else if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); gripEnd(false); }
  else if (k === 'ArrowUp' || k === 'ArrowDown') {
    e.preventDefault();
    const up = k === 'ArrowUp', sib = up ? card.previousElementSibling : card.nextElementSibling;
    if (!sib || !sib.classList.contains('veh')) { gripSay(`${name}, ${gripWhere(card)}, the ${up ? 'first' : 'last'} place`); return; }
    const cb = card.getBoundingClientRect().top, sb = sib.getBoundingClientRect().top;
    list.insertBefore(sib, up ? card.nextElementSibling : card);   // (the neighbor moves past the card, never the card itself: a card moved in the page loses the keyboard's focus)
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { dragGlide(sib, sb, dragLayout); dragGlide(card, cb, dragLayout); }
    gripInView(card);
    gripSay(`${name}, ${gripWhere(card)}`);
  }
}
main.addEventListener('keydown', gripKey);
main.addEventListener('focusout', e => { if (gripKb && e.target.closest && e.target.closest('.grip')) gripEnd(false); });
// hold a card (touch only) for half a second to bring up the delete circles. moving more than a few pixels (a scroll) or lifting early cancels it,
// so a tap still opens the card. the tap that ends a hold, and the one that ends delete mode, are swallowed so no card opens under them
const HOLD_MS = 500, HOLD_SLOP = 10;   // (ios's own long press: half a second held, and 10 points of movement before it's given up. both are its defaults for a long press gesture)
let hold = null, swallowClick = false;
function placeDel(fade){   // (a circle per card, set in the list beside them at each card's top; redone after every drawing and resize)
  main.querySelectorAll('.vlist').forEach(l => {
    l.querySelectorAll(':scope > .vdel').forEach(b => b.remove());
    l.classList.toggle('delmode', delMode); if (!delMode) return;
    l.querySelectorAll(':scope > .veh').forEach(c => { const y = c.offsetTop - 8;
      l.insertAdjacentHTML('beforeend', `<button class="vdel ${fade ? '' : 'on'}" data-act="vdel" data-car="${esc(c.dataset.id)}" style="top:${y}px" aria-label="delete" tabindex="-1"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7 7 6 6M13 7l-6 6"/></svg><span class="vdt"></span></button>`); });
    if (fade) requestAnimationFrame(() => requestAnimationFrame(() => l.querySelectorAll(':scope > .vdel').forEach(b => b.classList.add('on'))));
  });}
const setDel = on => {
  delMode = on; if (on) return placeDel(true);
  main.querySelectorAll('.vdel.armed').forEach(calmDel);
  main.querySelectorAll('.vdel').forEach(b => b.classList.remove('on'));   // (they fade out, then go: the same .2s as the fade in)
  setTimeout(() => { if (!delMode) placeDel(); }, 220);
};
addEventListener('resize', () => placeDel());
const cancelHold = () => { if (hold) { clearTimeout(hold.t); hold = null; } };
main.addEventListener('pointerdown', e => {
  swallowClick = false; cancelHold();
  if (e.pointerType !== 'touch' || delMode || dragMode()) return;
  const h = e.target.closest('.vlist .veh .vhead'); if (!h) return;
  hold = {x: e.clientX, y: e.clientY, t: setTimeout(() => { hold = null; swallowClick = true; setDel(true); }, HOLD_MS)};
});
main.addEventListener('pointermove', e => { if (hold && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > HOLD_SLOP) cancelHold(); });
['pointerup', 'pointercancel'].forEach(t => main.addEventListener(t, cancelHold));
main.addEventListener('contextmenu', e => { if (matchMedia('(pointer:coarse)').matches && e.target.closest('.vlist .veh .vhead, .srch .brand')) e.preventDefault(); });
document.addEventListener('click', e => {
  if (swallowClick) { swallowClick = false; e.stopPropagation(); e.preventDefault(); return; }
  if (!delMode || (e.target.closest && e.target.closest('.vdel'))) return;
  const armed = main.querySelector('.vdel.armed');
  if (armed) calmDel(armed); else setDel(false);   // (a tap anywhere else calms an armed circle first, then ends delete mode)
  if (e.target.closest && e.target.closest('.vlist .veh')) { e.stopPropagation(); e.preventDefault(); }
}, true);
function calmDel(b){ clearTimeout(b._t); if (b._armed) { b.classList.add('calmd'); clearTimeout(b._ct); b._ct = setTimeout(() => b.classList.remove('calmd'), 300); } b._armed = 0; b.classList.remove('armed'); b.style.width = ''; }   // (`.calmd`: the × fades back in as the circle closes)
function delTap(b){
  const v = findVeh(b.dataset.car); if (!v) return;
  if (b._armed) {
    if (Date.now() - b._armed < 350) return;   // (a quick double tap can't delete, same as the other delete buttons)
    calmDel(b); if ((myVehicles() || []).length <= 1) delMode = false;
    gOp({kind: 'vehicle', id: v.id, op: 'del'}); return;
  }
  const n = v.parts.length, t = b.querySelector('.vdt'); t.textContent = n ? `confirm delete · ${n} item${n === 1 ? '' : 's'}` : 'confirm delete';
  b.classList.add('armed'); b.style.width = 'auto'; const wa = b.offsetWidth; b.classList.remove('armed'); b.style.width = '30px'; b.getBoundingClientRect();
  b.classList.add('armed'); b.style.width = wa + 'px'; b._armed = Date.now(); b._t = setTimeout(() => calmDel(b), 4000);
}
main.addEventListener('pointerdown', e => { const g = e.target.closest('.grip'); if (g) startDrag(g, e); });
function findVeh(id){ return (myVehicles() || []).find(v => v.id === id); }

// money fields: 150000 shows as 150,000 (cents only when there are any), and commas go in as you type
const moneyTxt = n => n == null || n === '' ? '' : (+n).toLocaleString('en-US', {minimumFractionDigits: +n % 1 ? 2 : 0, maximumFractionDigits: 2});
function commaInput(inp, pre = ''){
  inp.addEventListener('input', () => {
    const v = inp.value, at = inp.selectionStart ?? v.length;
    const digitsBefore = v.slice(0, at).replace(/[^\d.]/g, '').length;
    let raw = v.replace(/[^\d.]/g, '');
    const dot = raw.indexOf('.');
    if (dot >= 0) raw = raw.slice(0, dot + 1) + raw.slice(dot + 1).replace(/\./g, '').slice(0, 2);
    let [whole, frac] = raw.split('.'); if (whole.length > 9) whole = whole.slice(0, 9);   // (nine digits of dollars at most, the server's own limit: a tenth digit isn't taken)
    let out = (whole ? (+whole).toLocaleString('en-US') : (frac != null ? '0' : '')) + (frac != null ? '.' + frac : '');
    if (out) out = pre + out;
    if (out === v) return;
    inp.value = out;
    let i = 0, seen = 0; while (i < out.length && seen < digitsBefore + (whole || frac == null ? 0 : 1)) { if (/[\d.]/.test(out[i])) seen++; i++; }
    try { inp.setSelectionRange(i, i); } catch (e) {}
  });
}
// add a new item, or edit / delete one (part = the existing item)
// the items on one car with the same date as this one, in their order (what "move up / down" shuffles)
const sameDay = (car, part) => { const v = (myVehicles() || []).find(x => x.id === car); return v ? v.parts.filter(x => (x.date || '') === (part.date || '')) : []; };
function partSheet(car, carName, part){
  const t = todayISO(), ed = !!part;
  openSheet(`
    <div class="sheet-h ${ed && sameDay(car, part).length > 1 ? 'mvh' : ''}"><span>${ed ? 'edit item' : 'add item'} · ${esc(carName)}</span>${ed && sameDay(car, part).length > 1 ? `<span class="mvbtns"><button type="button" class="dnav" id="mvu" aria-label="move up" title="move up"><svg viewBox="0 0 10 7" aria-hidden="true"><path d="M1 6l4-4.5L9 6"/></svg></button><button type="button" class="dnav" id="mvd" aria-label="move down" title="move down"><svg viewBox="0 0 10 7" aria-hidden="true"><path d="M1 1l4 4.5L9 1"/></svg></button></span>` : ''}</div>
    <input id="pn" class="field" placeholder="what was it? (tires, oil change, etc)" autocomplete="off" autocapitalize="none" enterkeyhint="next" value="${ed ? esc(part.label || part.name) : ''}">
    <div class="amt-wrap gp"><span>$</span><input id="pa" inputmode="decimal" placeholder="0.00" autocomplete="off" enterkeyhint="done" value="${ed && part.price != null ? moneyTxt(part.price / 100) : ''}"></div>
    ${ME && (ME.hide_prices || ME.private) ? `<p class="pnote"><i class="vis r"></i><span>only you see prices. you can share them in <button type="button" class="tolink" id="toprof">profile</button>.</span></p>` : ''}
    <label class="pdate"><span>date</span><input id="pd" type="date" value="${ed ? esc(part.date || '') : t}" max="${t}"></label>
    <button class="primary" id="ok">${ed ? 'save' : 'add'}</button>
    ${ed ? `<button type="button" class="dellink" id="del">delete item</button>` : ''}`, b => {
    const pn = b.querySelector('#pn'), pa = b.querySelector('#pa'), pd = b.querySelector('#pd');
    commaInput(pa);
    if (!ed) pn.focus();
    const go = () => {
      // price is optional (a job you did yourself): blank or $0 saves with no price
      const nm = lc(pn.value.trim()), raw = pa.value.replace(/[$,\s]/g, ''), c = raw === '' || /^0*\.?0*$/.test(raw) ? null : parseAmt(raw), d = ISO_RE.test(pd.value) ? pd.value : ed && !part.date ? null : t;   // (an item saved with no date keeps none until one is picked)
      if (!nm) { pn.classList.add('bad'); pn.focus(); return; }
      if (raw !== '' && c == null && !/^0*\.?0*$/.test(raw)) { pa.classList.add('bad'); pa.focus(); return; }
      closeSheet();
      const f = {vehicle: car, name: nm, price: c == null ? null : c / 100, date: d};
      if (ed) for (const [k, x] of [['name', part.label || part.name], ['price', part.price == null ? null : part.price / 100], ['date', part.date]]) if (f[k] === x) delete f[k];   // (only what was changed here)
      gOp({kind: 'item', id: ed ? part.id : newId('i'), fields: f});
    };
    b.querySelector('#ok').onclick = go;
    // same-date items: move this one up or down among them (saved at once; the list behind redraws)
    if (ed && b.querySelector('#mvu')) {
      const mv = d => {
        const row = sameDay(car, part), i = row.findIndex(x => x.id === part.id), j = i + d; if (i < 0 || j < 0 || j >= row.length) return;
        row.splice(j, 0, row.splice(i, 1)[0]);
        row.forEach((x, k) => { if (x.ord === k + 1) return; gOp({kind: 'item', id: x.id, fields: {vehicle: car, ord: k + 1}}); });
        place();
      };
      const place = () => { const row = sameDay(car, part), i = row.findIndex(x => x.id === part.id); b.querySelector('#mvu').disabled = i <= 0; b.querySelector('#mvd').disabled = i < 0 || i >= row.length - 1; };
      b.querySelector('#mvu').onclick = () => mv(-1); b.querySelector('#mvd').onclick = () => mv(1); place();
    }
    // "profile" in the prices note: to the switch it's talking about, flashing in your color
    if (b.querySelector('#toprof')) b.querySelector('#toprof').onclick = () => { closeSheet(); view = 'profile'; render(); scrollTo(0, 0); flashSwitch(ME && ME.private ? 'private' : 'hide_prices'); };
    if (ed) armDelete(b.querySelector('#del'), 'this can’t be undone.', () => { closeSheet(); gOp({kind: 'item', id: part.id, op: 'del'}); });
    pn.oninput = () => pn.classList.remove('bad'); pa.oninput = () => pa.classList.remove('bad');
    pn.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); pa.focus(); } };
    pa.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
  });
}
// delete buttons ask twice without a pop-up: the first tap turns the button red ('confirm delete') with a note under it,
// the second tap deletes. it calms back down after a few seconds, or if you tap anywhere else.
// a tap within a moment of arming doesn't count, so a quick double tap can't delete by accident
// a car deleted, so that the cards slide smoothly to fill the gap where it was (only the vehicles below it
// slide up, gently; the ones above stay): the page is drawn without it at once, a copy of the card fades out where it was (INL_FADE), and
// everything under it ("sold" and its cards too, or the add vehicle card) slides up from where it was to its new place, with a page's own move (.45s ease). the
// cards above don't move. measured before and after the redraw, by each card's id
const DEL_MS = 450;
let gDelHold = 0, gDelT = null;
function gDelete(id){
  const op = () => gOp({kind: 'vehicle', id, op: 'del'});
  const card = view === 'garage' && main.querySelector(`.vlist .card.veh[data-id="${CSS.escape(id)}"]`);
  if (!card || SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches) return op();
  const key = e => e.dataset.id ? 'c:' + e.dataset.id : e.matches('.sechead.soldh') ? 'sold' : e.matches('.addwrap') ? 'add' : '';
  const parts = () => [...main.querySelectorAll('.vlist > .card.veh, .sechead.soldh, .addwrap')];
  const before = new Map(); parts().forEach(e => { const k = key(e); if (k && e !== card) before.set(k, e.getBoundingClientRect().top); });
  const r = card.getBoundingClientRect(), gh = card.cloneNode(true), inSold = !!card.closest('.soldlist');
  gh.removeAttribute('id'); gh.querySelectorAll('[id]').forEach(x => x.removeAttribute('id'));
  gDelHold = Date.now() + DEL_MS + 50; op();
  // (the copy goes in the same list it was in, so every rule that draws a card still draws it; under the cards that slide over it)
  const list = main.querySelector(inSold ? '.vlist.soldlist' : '.vlist:not(.soldlist)') || main.querySelector('.vlist');
  if (list) { if (getComputedStyle(list).position === 'static') list.style.position = 'relative'; const lr = list.getBoundingClientRect();
    Object.assign(gh.style, {position: 'absolute', left: r.left - lr.left + 'px', top: r.top - lr.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: 0, zIndex: 0, pointerEvents: 'none'});
    list.append(gh); gh.animate([{opacity: 1}, {opacity: 0}], {duration: INL_FADE, easing: EASE, fill: 'forwards'}).onfinish = () => gh.remove(); }
  parts().forEach(e => { if (e === gh) return; const t0 = before.get(key(e)); if (t0 == null) return; const dy = t0 - e.getBoundingClientRect().top; if (Math.abs(dy) < .5) return;
    e.style.position = e.style.position || 'relative'; e.style.zIndex = 1;
    e.animate([{transform: `translateY(${dy}px)`}, {transform: 'none'}], {duration: DEL_MS, easing: EASE}).onfinish = () => { e.style.zIndex = ''; }; });
}
// a copy of something on its way out, set where the thing itself was: it is only looked at, and whoever makes it fades it and takes it away
function delGhost(gh, x, y, w){
  gh.removeAttribute('id'); gh.setAttribute('aria-hidden', 'true'); gh.tabIndex = -1; gh.querySelectorAll('*').forEach(e => { e.style.animation = 'none'; });
  Object.assign(gh.style, {position: 'absolute', left: x + 'px', top: y + 'px', width: w + 'px', margin: 0, pointerEvents: 'none', transition: 'none', animation: 'none'});
}
function armDelete(btn, note, go, ask){
  if (!btn) return;
  const label = btn.textContent, n = document.createElement('p');
  const inb = btn.classList.contains('dellink');   // (the red links under save: the note sits inside the red bubble, on its line, so there's no separate line to leave space for)
  if (!inb) { n.className = 'delnote'; n.textContent = note; btn.after(n); }
  let armed = 0, t = null;
  const calm = slow => { const was = armed, row = btn.closest('.vacts, .iedacts'); let wait = false; armed = 0; clearTimeout(t);
    // (in a car's edit row the others were put away while it was armed: they fade back in with "delete vehicle", over the same time, .3s or the time-out's .5s)
    // (and the red "confirm delete" with its note doesn't cut out: a copy of it fades out where it was over that same time, a crossfade with what comes back)
    const soft = was && btn.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (soft && row) { const rr = row.getBoundingClientRect(), br = btn.getBoundingClientRect(), gh = btn.cloneNode(true);
      gh.removeAttribute('id'); gh.classList.add('dgone'); gh.querySelectorAll('*').forEach(x => { x.style.animation = 'none'; });
      if (getComputedStyle(row).position === 'static') row.style.position = 'relative';
      Object.assign(gh.style, {position: 'absolute', left: br.left - rr.left - row.clientLeft + 'px', top: br.top - rr.top - row.clientTop + 'px', width: br.width + 'px', margin: 0, pointerEvents: 'none', transition: 'none'});
      row.append(gh); gh.animate([{opacity: 1}, {opacity: 0}], {duration: slow === true ? 450 : 250, easing: 'ease', fill: 'forwards'}).onfinish = () => gh.remove(); wait = true; }
    // (a red bubble on a card leaves the same way: a copy of it, words and note, fades out where it was, and the plain words fade in after it. `.dout`: the link under the copy is plain at once, with no width to run)
    else if (soft && inb) { const gh = btn.cloneNode(true); delGhost(gh, btn.offsetLeft, btn.offsetTop, btn.getBoundingClientRect().width); gh.classList.add('dgone'); btn.after(gh);
      gh.animate([{opacity: 1}, {opacity: 0}], {duration: slow === true ? 450 : 250, easing: 'ease', fill: 'forwards'}).onfinish = () => gh.remove();
      btn.classList.add('dout'); clearTimeout(btn._dq); btn._dq = setTimeout(() => btn.classList.remove('dout'), slow === true ? 960 : 560); wait = true; }
    if (was && row) { row.classList.remove('dback', 'dslow', 'dwait'); row.offsetWidth; row.classList.add('dback'); if (wait) row.classList.add('dwait'); if (slow === true) row.classList.add('dslow'); clearTimeout(row._dt); row._dt = setTimeout(() => row.classList.remove('dback', 'dslow', 'dwait'), wait ? (slow === true ? 960 : 560) : 510); }   /* (dwait: what comes back waits for the red copy to be gone, .3s or .5s, then takes its own .3s / .5s: no overlap) */ if (inb && slow === true) { btn.classList.add('slow'); clearTimeout(btn._st); btn._st = setTimeout(() => btn.classList.remove('slow'), wait ? 960 : 510); } btn.classList.remove('armed', 'din'); n.classList.remove('show'); swap(label);   // (timing out: the red bubble fades back to the plain link over half a second)
    document.removeEventListener('pointerdown', away, true); };
  const away = e => { if (!btn.contains(e.target)) calm(); };
  const swap = txt => {
    const html = `<span class="dtxt">${esc(txt)}</span>${inb && armed ? `<span class="dnote">${esc(note)}</span>` : ''}`;
    if (!inb) { btn.innerHTML = html; return; }
    // (in a car's or an item's edit row there is no width to run, armed or not: the red bubble there is the words' own, and the link around it is as wide as its words.
    // run from "delete"'s width, the note beside the bubble wrapped onto five lines on the way and the card grew and shrank under it)
    if (btn.closest('.vacts, .iedacts') || btn.classList.contains('dout')) { btn.style.width = ''; btn.innerHTML = html; return; }
    // the red bubble grows (and shrinks back) smoothly: its width runs from the old text's width to the new, and the words fade in
    const w0 = btn.getBoundingClientRect().width;
    btn.style.transitionProperty = '--bgt,color'; btn.style.width = ''; btn.innerHTML = html;   // (only the width is held still while measuring: the red fades on its own, and it is `--bgt` that carries it)
    const w1 = btn.getBoundingClientRect().width;
    btn.style.width = w0 + 'px'; btn.offsetWidth; btn.style.transitionProperty = ''; btn.style.width = w1 + 'px';
    clearTimeout(btn._wt); btn._wt = setTimeout(() => { btn.style.width = ''; }, btn.classList.contains('din') ? 540 : btn.classList.contains('slow') ? 490 : 290);   // (`.din`: the bubble's own .25s starts after the plain words' .25s)
  };
  btn.onclick = () => {
    if (armed && Date.now() - armed > 350) { calm(); go(); return; }
    if (armed) return;
    // (the plain words don't cut to the red "confirm delete": a copy of them fades out where they were over .25s, and the red, its words and its note fade in after it (`.din`), the way back's own two steps in the other order)
    // (so does a red bubble on a card, and in an edit row the pills the note takes the place of fade out with the words, as copies: `.dwas`)
    const row = inb && btn.closest('.vacts, .iedacts'), soft = inb && btn.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const olds = !soft ? [] : !row ? [btn] : [...row.children].filter(e => e === btn || (!e.classList.contains('dwas') && !e.classList.contains('dgone') && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden'));
    const rr = row && row.getBoundingClientRect(), at = olds.map(e => { const r = e.getBoundingClientRect(); return row ? [r.left - rr.left - row.clientLeft, r.top - rr.top - row.clientTop, r.width] : [e.offsetLeft, e.offsetTop, r.width]; });
    const ghs = olds.map(e => e.cloneNode(true));
    btn.classList.remove('dout'); armed = Date.now(); btn.classList.add('armed'); if (soft) btn.classList.add('din'); n.classList.add('show'); swap(ask || 'confirm delete');
    if (row && ghs.length && getComputedStyle(row).position === 'static') row.style.position = 'relative';
    ghs.forEach((gh, i) => { delGhost(gh, at[i][0], at[i][1], at[i][2]); gh.classList.add('dwas'); if (row) row.append(gh); else btn.after(gh);
      gh.animate([{opacity: 1}, {opacity: 0}], {duration: 250, easing: 'ease', fill: 'forwards'}).onfinish = () => gh.remove(); });
    document.addEventListener('pointerdown', away, true);
    t = setTimeout(() => calm(true), 4000);
  };
}
const SHOW_INTERIOR = false;   // the interior's own bar beside the paint bar stays off: the card's left color is meant to be the exterior and stripes only (the interior is read out on the exterior line)
