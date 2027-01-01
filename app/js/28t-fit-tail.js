// the room kept under the page for the dock (the body's bottom padding) made a page that already fits scroll by a few pixels of nothing:
// when everything on the page ends at least 12px (the gap between cards) above the dock without scrolling, the padding gives up just the
// pixels that were over, so there's nothing to scroll; anything longer keeps the whole padding and scrolls as before. measured again whenever
// the page's content changes size (a card opening or closing, the sold fold) and on resize.
// and one pixel more than was over: a browser tells both heights in whole pixels, so on a sharp screen a page half a pixel too tall counted as one that fits, and a
// computer's scroll bar came back for a moment as a card closed, or stayed
const TAIL_GAP = 12;
let tailBusy = false;
function fitTail(){
  if (tailBusy) return; tailBusy = true;
  const b = document.body, n = document.querySelector('nav'); b.style.paddingBottom = '';
  const over = document.documentElement.scrollHeight - innerHeight + 1;
  if (n && n.getClientRects().length) {
    const kids = [...main.children].filter(e => e.getClientRects().length), last = kids.length ? Math.max(...kids.map(e => e.getBoundingClientRect().bottom)) + scrollY : 0;
    const navTop = n.getBoundingClientRect().top;   // (fixed: where it sits on the screen)
    if (last + TAIL_GAP <= navTop) b.style.paddingBottom = Math.max(0, parseFloat(getComputedStyle(b).paddingBottom) - over).toFixed(2) + 'px';
  }
  requestAnimationFrame(() => { tailBusy = false; });
}
if (window.ResizeObserver) new ResizeObserver(() => fitTail()).observe(main);
addEventListener('resize', fitTail);
