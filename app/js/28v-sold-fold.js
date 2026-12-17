// tapping your "sold" heading folds your sold cards away, and tapping it again brings them back (remembered on this device).
// it moves as a card opening and closing does: the list's height closes to nothing (or opens to its measured height) over
// VEH_MS on VEH_EASE while its cards fade, all at once. reduced motion: at once.
// folding moves the page with it, in the same motion: a page that then fits on the screen goes to its top (the whole garage, the
// name included); a longer one keeps the view where it is, the "sold" heading coming to the bottom of the screen (no trip to the top)
let soldShut = false; try { soldShut = localStorage.getItem('lebs.soldshut') === '1'; } catch (e) {}
let soldAnims = [];
function soldFold(){
  const list = main.querySelector('.vlist.soldlist'), btn = main.querySelector('.soldtap'); if (!list) return;
  soldShut = !soldShut; try { localStorage.setItem('lebs.soldshut', soldShut ? '1' : '0'); } catch (e) {}
  if (btn) btn.setAttribute('aria-expanded', String(!soldShut));
  soldAnims.forEach(a => a.cancel()); soldAnims = [];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (still) { list.classList.toggle('shut', soldShut); const hd = main.querySelector('.sechead.soldh'); if (hd) hd.classList.toggle('shut', soldShut); if (!soldShut) fitPaint(list); return; }
  list.classList.remove('shut'); fitPaint(list);   // (its cards' one line is fitted once they can be measured: shut, they were skipped)
  const head = main.querySelector('.sechead.soldh');
  if (head) head.classList.remove('shut');
  const gap = head ? parseFloat(getComputedStyle(head).marginBottom) || 0 : 0;   // (the heading's 8px over its cards, which goes too when folded)
  const h = list.getBoundingClientRect().height, cards = [...list.children];
  const span = VEH_MS;   // (a card's own open and close: VEH_MS on VEH_EASE, all the cards at once)
  list.style.overflow = 'clip';
  const fold = list.animate(soldShut ? [{height: h + 'px'}, {height: '0px'}] : [{height: '0px'}, {height: h + 'px'}], {duration: span, easing: VEH_EASE});
  soldAnims.push(fold);
  if (head && gap) soldAnims.push(head.animate(soldShut ? [{marginBottom: gap + 'px'}, {marginBottom: '0px'}] : [{marginBottom: '0px'}, {marginBottom: gap + 'px'}], {duration: span, easing: VEH_EASE}));
  if (soldShut) {
    const y0 = scrollY, endH = document.documentElement.scrollHeight - h - gap, y1 = endH <= innerHeight ? 0 : Math.min(y0, endH - innerHeight);
    if (y1 !== y0) { const step = () => { if (fold.playState !== 'running') return; const p = 1 - list.getBoundingClientRect().height / h; scrollTo(0, y0 + (y1 - y0) * p); requestAnimationFrame(step); }; requestAnimationFrame(step); fold.finished.then(() => scrollTo(0, y1)).catch(() => {}); }
  }
  for (const c of cards) soldAnims.push(c.animate(soldShut ? [{opacity: 1}, {opacity: 0}] : [{opacity: 0}, {opacity: 1}], {duration: span, easing: VEH_EASE, fill: 'both'}));
  fold.finished.then(() => {
    list.style.overflow = ''; list.classList.toggle('shut', soldShut); if (head) head.classList.toggle('shut', soldShut);
    soldAnims.forEach(a => a.cancel()); soldAnims = [];
  }).catch(() => {});
}
