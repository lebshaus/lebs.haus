// the move curve of the page's own parts is set once, in the stylesheet (--ease). what the scripts animate reads it here: EASE for the web animations api and for inline transitions
// (var(--ease) in a style string), easeAt for the two that follow it frame by frame. the browser's "ease", cubic-bezier(.25, .1, .25, 1), is what they fall back to if the stylesheet has none
const EASE = (getComputedStyle(document.documentElement).getPropertyValue('--ease') || '').trim() || 'ease';
const easeAt = (() => {
  const m = /cubic-bezier\(([^)]*)\)/.exec(EASE), [x1, y1, x2, y2] = m ? m[1].split(',').map(Number) : [.25, .1, .25, 1];
  const B = (a, b, t) => 3 * a * t * (1 - t) * (1 - t) + 3 * b * t * t * (1 - t) + t * t * t;
  return x => { let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (B(x1, x2, mid) < x) lo = mid; else hi = mid; } return B(y1, y2, (lo + hi) / 2); };
})();
