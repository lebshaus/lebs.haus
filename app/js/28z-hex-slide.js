// the #hex after an @name. beside the name when it fits; when it doesn't, it sits on its own line right under the name,
// the top of its ink HEX_GAP below the name's baseline (measured from the fonts, not the line boxes, so every name's hex sits the same
// distance under it whatever letters it has), and the header slides to its new
// measured height (.45s, a page moving) while the hex fades, so what's under it moves instead of jumping.
const HEX_GAP = 12;   // (the 12px between a line of text and what's under it, as in a card, from the name's baseline)
let hexCv = null;
function hexInk(el, txt){
  const cs = getComputedStyle(el); hexCv = hexCv || document.createElement('canvas'); const x = hexCv.getContext('2d');
  x.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; const m = x.measureText(txt);
  return {fa: m.fontBoundingBoxAscent, fd: m.fontBoundingBoxDescent, ia: m.actualBoundingBoxAscent, id: m.actualBoundingBoxDescent};
}
// puts the hex beside the name, or under it (.wrap, with its margin measured). layout only, no motion
function hexPlace(t, h){
  h.classList.remove('wrap'); h.style.marginTop = '';
  if (!h.classList.contains('show') && !h.classList.contains('hold')) return;
  const r = document.createRange(); r.selectNodeContents(t); const first = r.getClientRects()[0];
  if (!first || h.getBoundingClientRect().top < first.bottom - 1) return;   // (beside the name: nothing to do)
  h.classList.add('wrap');
  const name = [...t.childNodes].filter(n => n !== h).map(n => n.textContent).join('');
  const lh = parseFloat(getComputedStyle(t).lineHeight), n = hexInk(t, name), k = hexInk(h, h.textContent);
  const nameBase = (lh - n.fa - n.fd) / 2 + n.fa;   // (the name's baseline, from the top of its line)
  const hexInkTop = (lh - k.fa - k.fd) / 2 + k.fa - k.ia;  // (the hex's ink top, from the top of its own line)
  h.style.marginTop = (nameBase + HEX_GAP - lh - hexInkTop).toFixed(2) + 'px';
}
function hexFit(){ const t = main.querySelector('.top.who .ttl'), h = t && t.querySelector('.uhex'); if (h && !t.style.height) hexPlace(t, h); }
function hexSlide(on){
  const t = main.querySelector('.top.who .ttl'), h = t && t.querySelector('.uhex'); if (!h) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  clearTimeout(t._hx); t.style.transition = ''; t.style.height = '';
  const a = t.getBoundingClientRect().height;
  h.classList.toggle('show', on); h.classList.remove('hold'); hexPlace(t, h);
  const b = t.getBoundingClientRect().height;
  if (!on) { h.classList.add('hold'); hexPlace(t, h); }   // (fading out, it keeps its place until the slide ends)
  if (still || Math.abs(a - b) < .5) { if (!on) t._hx = setTimeout(() => { h.classList.remove('hold'); hexPlace(t, h); }, still ? 0 : 500); return; }
  t.style.height = a + 'px'; t.getBoundingClientRect();
  t.style.transition = 'height .45s var(--ease)'; t.style.height = b + 'px';
  t._hx = setTimeout(() => { t.style.transition = ''; t.style.height = ''; if (!on) { h.classList.remove('hold'); hexPlace(t, h); } }, 500);
}
addEventListener('resize', hexFit);
// a dealer's "visit" pill beside the name when the whole name fits on one line next to it; when it doesn't, even as "visit site",
// the pill goes on its own line under the name, its left edge on the name's, its top HEX_GAP under the last line's baseline, so the
// name is never broken to make room
function dpillFit(){
  const top = main.querySelector('.top.who'), a = top && top.querySelector('.dpill'), t = top && top.querySelector('.ttl'); if (!a || !t) return;
  top.classList.remove('dwrap'); a.style.marginTop = ''; a.style.marginLeft = ''; t.style.flexBasis = ''; top.style.removeProperty('--dpl');
  const h = t.querySelector('.uhex'), name = [...t.childNodes].filter(n => n !== h).map(n => n.textContent).join('');
  const cs = getComputedStyle(t); hexCv = hexCv || document.createElement('canvas'); const x = hexCv.getContext('2d'); x.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  // a website too long to sit beside the name says "visit site" instead; only a name too long even for that puts the pill under it, with the whole address
  if (!a.dataset.full) a.dataset.full = a.textContent; a.textContent = a.dataset.full;
  const need = x.measureText(name).width, fits = () => need <= a.getBoundingClientRect().left - parseFloat(getComputedStyle(top).columnGap || 10) - t.getBoundingClientRect().left + .5;
  if (fits()) return;
  a.textContent = 'visit site'; if (fits()) return;
  a.textContent = a.dataset.full;
  const dl = t.getBoundingClientRect().left - top.getBoundingClientRect().left; top.classList.add('dwrap'); a.style.marginLeft = dl.toFixed(2) + 'px'; top.style.setProperty('--dpl', dl.toFixed(2) + 'px');
  t.style.flexBasis = (top.clientWidth - dl).toFixed(2) + 'px';   // (the name takes the rest of its line, so the pill wraps)
  const wr = h && h.classList.contains('wrap') && (h.classList.contains('show') || h.classList.contains('hold')), el = wr ? h : t, txt = wr ? h.textContent : name;
  const lh = parseFloat(getComputedStyle(el).lineHeight), m = hexInk(el, txt), base = (lh - m.fa - m.fd) / 2 + m.fa;   // (the last line's baseline, from its top)
  a.style.marginTop = (base + HEX_GAP - lh).toFixed(2) + 'px';
}
addEventListener('resize', dpillFit);
