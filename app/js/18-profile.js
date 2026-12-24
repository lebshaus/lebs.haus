// the look of the site on this device: the device's own (light or dark as it is set), light, or dark. three pressed-or-not buttons in one pill at the right of the profile's "appearance" row,
// under "devices": it is this device's, as that list is, and not part of the color others see. the pick is this device's alone (lebs.v2.theme), put on by the shell's themeSet before the page draws
const THEME_KEY = 'lebs.v2.theme';
const THEME_ICONS = {'': '<rect x="3.5" y="5" width="17" height="11.5" rx="2"/><path d="M9 20h6M12 16.5V20"/>', light: '<circle cx="12" cy="12" r="3.6"/><path d="M12 3.2v2.2M12 18.6v2.2M3.2 12h2.2M18.6 12h2.2M5.8 5.8l1.5 1.5M16.7 16.7l1.5 1.5M5.8 18.2l1.5-1.5M16.7 7.3l1.5-1.5"/>', dark: '<path d="M19.6 14.4A8 8 0 0 1 9.6 4.4a8 8 0 1 0 10 10z"/>'};
const themeNow = () => { try { const t = localStorage.getItem(THEME_KEY); return t === 'light' || t === 'dark' ? t : ''; } catch (e) { return ''; } };
const themeHTML = () => { const now = themeNow(); return `<div class="thm" role="group" aria-label="the site's look on this device">${[['', 'this device’s own'], ['light', 'light'], ['dark', 'dark']].map(([t, l]) => `<button class="${t === now ? 'on' : ''}" data-act="theme" data-t="${t}" aria-pressed="${t === now}" aria-label="${l}"><svg viewBox="0 0 24 24" aria-hidden="true">${THEME_ICONS[t]}</svg></button>`).join('')}</div>`; };
function themePick(t){
  try { if (t) localStorage.setItem(THEME_KEY, t); else localStorage.removeItem(THEME_KEY); } catch (e) {}
  if (window.themeSet) window.themeSet(t || null);
  applyAccent(); render();
}
/* ---------- profile ---------- */
function profilePageHTML(){
  if (!ME) return '';
  // the admin's way into admin tools: an orange "admin" pill at the right of the "joined" line, lower and easier to reach (a red
  // dot on it: new waitlist requests or feedback)
  return `<header class="top who">${dot(ME.color, 'big', ME.username)}<h1 class="ttl">@${esc(ME.username)}${vb(ME)}</h1></header>${ME.created || isAdmin() ? `<div class="gbar"><p class="gsum">${ME.created ? `joined ${MON[new Date(ME.created).getMonth()]} ${new Date(ME.created).getFullYear()}` : ''}</p>${isAdmin() ? `<button class="apill" data-view="admin">admin${ME.waitlist_new ? '<i class="abadge" aria-label="new waitlist requests or feedback"></i>' : ''}</button>` : ''}</div>` : ''}${profileHTML()}`;
}
function profileHTML(){
  return `${colorCardHTML()}
  ${ME.kind === 'dealer' ? `<h2 class="sechead">dealer</h2><section class="card prof"><div class="row"><button class="rowbtn" data-act="dlrset">website and locations</button></div></section>` : ''}
  <h2 class="sechead">privacy<span class="pstat" id="pstat">${privStat(ME.private)}</span></h2>
  <section class="card prof">
    <div class="row"><span class="k wide strong">private garage</span><button class="switch ${ME.private ? 'on' : ''}" data-act="ptog" data-p="private" aria-label="private garage"><i></i></button></div>
    ${[['hide_prices', 'hide prices'], ['hide_owned', 'hide time owned'], ['hide_items', 'hide items'], ['hide_plates', 'hide plates'], ['hide_sold', 'hide sold vehicles']].filter(x => x[0] !== 'hide_items' || itemsOn()).map(([p, t]) =>
      `<div class="row"><span class="k wide">${t}</span><button class="switch ${ME[p] || ME.private ? 'on' : ''} ${ME.private ? 'locked' : ''}" data-act="ptog" data-p="${p}" aria-label="${t}" ${ME.private ? 'aria-disabled="true"' : ''}><i></i></button></div>`).join('')}
    <p class="hint" id="privhint">${privHint(ME.private)}</p>
  </section>
  <section class="card prof">
    <div class="row"><div class="rowbtn emrow" data-act="emedit" role="button" tabindex="0"><span class="eml">${ME.email ? 'email' : 'add email'}</span><span class="emb${ME.email ? '' : ' noem'}"><span class="emv">${esc(ME.email || '')}</span>${ME.email ? '' : PEN_SVG}</span></div></div>
    <div class="row"><button class="rowbtn" data-act="pw">${pwFresh() ? 'set password<i class="rdot" aria-label="not set yet"></i>' : 'change password' + (keyMissing() ? '<i class="rdot" aria-label="your private fields aren’t locked yet"></i>' : '')}</button></div>
    <div class="row"><button class="rowbtn" data-act="devices">devices</button></div>
    <div class="row"><span class="k wide uvk">appearance</span>${themeHTML()}</div>
    ${cryRowHTML()}
    <div class="row"><button class="rowbtn" data-act="export">download your garage</button></div>${typeof profileExtraRows === 'function' ? profileExtraRows() : ''}
    <div class="row"><button class="rowbtn" data-act="csvimp">add from a csv</button></div>
    ${isAdmin() ? `<div class="row tap ivr" data-act="ivmake"><span class="k wide uvk">invite<span class="ivf"> a friend</span></span>${IV_GEN}</div>`   // (admin: no real code; a tap plays the animation, another hides it)
      : `<div class="row ivr ${ME.invite ? '' : 'tap'}" ${ME.invite ? '' : 'data-act="ivmake"'}><span class="k wide uvk">invite<span class="ivf"> a friend</span></span>${ME.invite ? '' : IV_GEN}${ME.invite ? `${IV_CP}<button class="ivcode mono ${ME.invite.frozen ? 'off' : ''}" data-act="ivcode" aria-label="copy your invite link"><span class="ivt">${esc(ME.invite.code)}</span></button>` : ''}</div>`}
    <div class="row"><button class="rowbtn" data-act="feedback">submit feedback</button></div>
    <div class="row"><button class="rowbtn out" data-act="logout">log out</button></div>
    ${isAdmin() ? '' : '<div class="row"><button class="rowbtn dim" data-act="delacct">delete account</button></div>'}
  </section>`;
}
// the add vehicle card only shows with zero vehicles; once the first one is added the small + up top fades in
let gaddFade = 0, gPrevN = null;
const GLOBE_SVG = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.6"/><ellipse cx="10" cy="10" rx="3.3" ry="7.6"/><path d="M2.4 10h15.2"/></svg>';
// the status lock is drawn to the globe's exact height (2.4 to 17.6), so switching never changes how tall the icon reads
const SLOCK_SVG = '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3.5" y="8.6" width="13" height="9" rx="2.2"/><path d="M6.5 8.6V5.9a3.5 3.5 0 0 1 7 0V8.6"/></svg>';
const privStat = on => `status: <b class="${on ? 'priv' : 'pub'}">${on ? 'private' : 'public'}<i class="sti">${on ? SLOCK_SVG : GLOBE_SVG}</i></b>`;
// the note under the privacy switches: two plain lists, what other people can see and what only you can see.
// the status above already says public or private, so this just spells out exactly where everything stands
// longer, exact names on wider screens; phones keep the short ones so the note stays tidy
// each word in the two lists is its own piece (keyed by list + name), so flipping a switch can slide them around (hintFlip)
// every word is its own piece, so a long item ("registration expiration date") wraps between its words instead of jumping to a new line whole.
// words marked wl only show on wider screens (phones say "title" and "registration")
const pwWord = (list, k, w, i) => `<span class="pw ${w.wl ? 'wl' : ''}" data-k="${list}:${k}#${i}">${w.t}</span>`;
// the comma (or "and") after an item sticks to its last word (a line can only break after it) and has its own key: it slides with the word,
// and fades only when it changes. a comma is keyed by the item it follows; the list's one "and" has a key of its own, so when an item comes or goes
// the "and" slides to its new place instead of fading out and back in: only the words and commas that really change fade
const pwList = (list, a) => a.map(([k, words], n) => {
  const ws = words || k.split(' ').map(t => ({t}));
  const sep = n < a.length - 2 ? ',' : n === a.length - 2 ? '&nbsp;and' : '';
  // the words from the last one every screen shows (phones hide "no" in "title no") through the comma can't be split across lines
  let g = ws.length - 1; if (sep) while (g > 0 && ws[g].wl) g--; else g = ws.length;
  const piece = (w, i) => (i ? `<span class="${w.wl ? 'wl' : ''}"> </span>` : '') + pwWord(list, k, w, i);
  const free = ws.slice(0, g).map(piece).join(''), glued = ws.slice(g).map((w, j) => piece(w, g + j)).join('');
  return free + (sep || glued ? `<span class="pwg">${glued}${sep ? `<span class="pw psep" data-k="${list}:${sep === ',' ? k + '~' : '&and'}">${sep}</span>` : ''}</span>` : '') + (n < a.length - 1 ? ' ' : '');
}).join('');
const privHint = on => {
  // same order as the switches: prices, time owned, items, plates, sold vehicles
  const parts = [['vehicles', true], ['prices', !ME.hide_prices], ['time owned', !ME.hide_owned], ['items', !ME.hide_items], ['plates', !ME.hide_plates], ['sold vehicles', !ME.hide_sold]].filter(x => x[0] !== 'items' || itemsOn());
  // private: just the one line, what everyone else can still see
  if (on) return `<span class="pl"><i class="vis g"></i>others see:</span> your color and username only`;   // no periods in the note
  const shown = parts.filter(x => x[1]).map(x => [x[0]]), hidden = parts.filter(x => !x[1]).map(x => [x[0]]);
  return `<span class="pl"><i class="vis g"></i>others see:</span> your ${pwList('s', shown)}`
    + `<br><br><span class="pl"><i class="vis r"></i>only you see:</span> your ${pwList('h', [...hidden, ['sold prices', [{t: 'private'}, {t: 'sold'}, {t: 'prices'}]], ['vin'], ['title', [{t: 'title'}, {t: 'no', wl: 1}]], ['reg', [{t: 'registration'}, {t: 'expiration', wl: 1}, {t: 'date', wl: 1}]]])}`
    // (a sold price made public in its vehicle's editor isn't one of the prices "hide prices" hides: said here, where those switches are)
    + `<br><br>hide prices covers purchase and item prices: a sold price you make public still shows with its sold vehicle`
    // (the one thing a plate can say of the registration: its stickers, a chip on the looks that wear them, show the month and the year and never the day)
    + `<br><br>optional registration stickers can be turned on for certain plates: they show the month and year, never the date`;
};
// a switch flipped: the word that's hidden (or shown) fades out of one list, the words after it slide over to close the gap,
// the other list's words slide right to make room, and the word fades in right after "your"
function hintFlip(hint, html){
  const still = SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (still || !hint) { if (hint) hint.innerHTML = html; return; }
  const old = new Map([...hint.querySelectorAll('[data-k]')].map(e => [e.dataset.k, {r: e.getBoundingClientRect(), h: e.innerHTML}]));
  const h0 = hint.getBoundingClientRect().height;
  hint.innerHTML = html;
  const box = hint.getBoundingClientRect(), h1 = box.height;
  const ease = `${VEH_MS + 60}ms ${VEH_EASE}`;
  hint.querySelectorAll('[data-k]').forEach(e => {
    const o = old.get(e.dataset.k), n = e.getBoundingClientRect();
    if (o && o.h === e.innerHTML) { e.style.transition = 'none'; e.style.transform = `translate(${o.r.left - n.left}px,${o.r.top - n.top}px)`; }
    else { e.style.transition = 'none'; e.style.opacity = '0'; }
  });
  // the word leaving: a copy where it was, fading out
  old.forEach((o, k) => {
    const now = hint.querySelector(`[data-k="${k}"]`); if (now && now.innerHTML === o.h) return;
    const g = document.createElement('span'); g.className = 'pw pghost'; g.innerHTML = o.h;
    g.style.left = (o.r.left - box.left) + 'px'; g.style.top = (o.r.top - box.top) + 'px';
    hint.appendChild(g); g.getBoundingClientRect();
    g.style.transition = 'opacity .15s var(--ease)'; g.style.opacity = '0'; setTimeout(() => g.remove(), 150);
  });
  if (h0 !== h1) { hint.style.height = h0 + 'px'; hint.style.overflow = 'hidden'; }
  hint.getBoundingClientRect();
  hint.querySelectorAll('[data-k]').forEach(e => {
    if (e.style.opacity === '0') { e.style.transition = 'opacity .25s var(--ease) .15s'; e.style.opacity = ''; }
    else { e.style.transition = `transform ${ease}`; e.style.transform = ''; }
  });
  if (h0 !== h1) { hint.style.transition = `height ${ease}`; hint.style.height = h1 + 'px'; }
  setTimeout(() => { hint.style.height = ''; hint.style.overflow = ''; hint.style.transition = ''; hint.querySelectorAll('[data-k]').forEach(e => { e.style.transition = ''; e.style.transform = ''; e.style.opacity = ''; }); }, VEH_MS + 480);
}
// private garage switch: the three below follow a beat later, one after another, and the note under them cross-fades.
// the save happens alongside; the page only redraws once the motion is done so nothing snaps
async function privTog(el){
  const on = !ME.private, sec = el.closest('section');
  el.classList.toggle('on', on);
  const subs = [...sec.querySelectorAll('[data-act=ptog]:not([data-p=private])')], hint = sec.querySelector('#privhint');
  subs.forEach((b, i) => setTimeout(() => { b.classList.toggle('on', on || !!ME[b.dataset.p]); b.classList.toggle('locked', on); }, 140 + i * 70));
  // the note fades all the way out, swaps, and slides to its new height as it fades back in (so the page below eases up or down rather than jumping)
  if (hint) { hint.classList.add('hfade'); afterTrans(hint, 'opacity', () => {
    const h0 = hint.getBoundingClientRect().height; hint.innerHTML = privHint(on); const h1 = hint.getBoundingClientRect().height;
    if (Math.abs(h1 - h0) > .01 && !(SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      hint.style.overflow = 'hidden'; hint.style.height = h0 + 'px'; hint.getBoundingClientRect();
      hint.style.transition = `opacity .15s var(--ease), height ${VEH_MS}ms ${VEH_EASE}`; hint.style.height = h1 + 'px';
      afterTrans(hint, 'height', () => { hint.style.height = hint.style.overflow = hint.style.transition = ''; });
    }
    hint.classList.remove('hfade');
  }); }
  const st = document.getElementById('pstat'); if (st) { st.classList.add('hfade'); afterTrans(st, 'opacity', () => { st.innerHTML = privStat(on); st.classList.remove('hfade'); }); }
  const [j] = await Promise.all([api('profile', {private: on}).catch(() => ({ok: false, error: NO_REACH})), new Promise(r => setTimeout(r, 150 + VEH_MS + 80))]);   // (the redraw waits for the note: 150ms fade out, then its slide)
  if (j.ok) setMe(j.user); else toast(j.error || 'couldn’t save');
  render();
}
async function setProfile(body, okMsg, quiet, minMs){
  const t0 = performance.now();
  const j = await api('profile', body).catch(() => ({ok: false, error: NO_REACH}));
  if (j.ok) setMe(j.user); else toast(j.error || 'couldn’t save');
  if (!(quiet && j.ok)) { const w = minMs ? minMs - (performance.now() - t0) : 0; if (w > 0) setTimeout(render, w); else render(); }   // (minMs: a switch that was tapped gets to finish sliding first) quiet: the page already shows the change (the privacy note is mid-slide); redraw only if it failed
  return j.ok;
}
// color: tap your dot to open a row where you type a new 3-digit hex; a preview dot shows under yours, then clear / save
let colorOpen = false, myHex = false;
function colorCardHTML(){
  // (the rows under the color row (style, and the others when they are on) are a second card: at rest the two read as one, and while the color is changed they part)
  const more = `${ACC_OPT ? `<div class="row"><span class="k wide">accents in your color</span><button class="switch ${ME.plain ? '' : 'on'}" data-act="acctog" aria-label="accents in your color"><i></i></button></div>` : ''}
    ${!WIDE_OPT ? '' : `<div class="row wrow"><span class="k wide">extended width</span><button class="switch ${ME.wide ? 'on' : ''}" data-act="widetog" aria-label="extended width"><i></i></button></div>`}`;
  const two = more.replace(/<!--[\s\S]*?-->/g, '').trim() !== '';
  return `<section class="card prof pcard ${two ? 'join' : ''} ${colorOpen ? 'open' : ''}">
    <div class="row"><span class="k wide">your color</span><button class="pc" data-act="pcolor" aria-label="change color" aria-expanded="${colorOpen}"><span class="pcn" style="color:${esc(hex6(ME.color))}">${esc(nearName(ME.color))}</span>${dot(ME.color, '', ME.username)}<span class="hx">${esc(ME.color)}</span></button></div>
    <div class="pcx">
      <label class="row pcin"><span class="k wide">new color<button type="button" class="pcinfo" data-act="pcinfo" aria-label="what the three characters mean" aria-expanded="false"><i>i</i></button></span><span class="pc"><span class="pcn" id="pcn2"></span><i class="pdot pnew" id="pcdot"></i><span class="hx">#<input id="pcx" maxlength="7" autocomplete="off" autocapitalize="none" spellcheck="false" aria-label="new color, 3 characters"></span></span></label>
      <p class="pcnote" id="pcnote">the three characters are red, green and blue.<br>each one runs 0 to 9, then a to f: 0 is none of that color, f is all of it.</p>   ${''/* (an i in a circle after "new color"; pressed, what the three characters are fades in under that row, above the line, without the person's own color read out) */}
      <div class="pcbtns"><span class="pcerr" id="pcerr"></span><button data-act="pcclear">clear</button><button class="b" data-act="pcsave">save</button></div>
    </div>
  </section>${two ? `<section class="card prof pcard2">${more}</section>` : ''}`;
}
// how much higher the color card's note goes: the gap from "new color"'s baseline to the top of the note's first letters, less the gap from its last line's baseline to the line under it (each read off the page: baselines from a mark set on them, the letters' tops from the font's own outline)
function pcNoteLift(card, n){
  const mark = (el, before) => { const m = document.createElement('span'); m.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'; el.insertBefore(m, before); const y = m.getBoundingClientRect().bottom; m.remove(); return y; };
  const k = card.querySelector('.pcin .k'); if (!k) return 0;
  const off = -(parseFloat(n.style.marginTop) || 0);   // (pressed again while shutting, it's still moved up: read it where it sits shut)
  const base0 = mark(k, k.querySelector('.pcinfo')), first = mark(n, n.firstChild) + off, last = mark(n, null) + off;
  const cs = getComputedStyle(n), cx = document.createElement('canvas').getContext('2d'); cx.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
  const top = first - cx.measureText((n.firstChild && n.firstChild.textContent) || '').actualBoundingBoxAscent;
  const nt = n.getBoundingClientRect().top + off, gapTop = top - base0, gapBot = nt + n.scrollHeight - last;
  return Math.max(0, Math.round((gapTop - gapBot) * 100) / 100);
}
// the typed hex hugs the right edge like the one above, so the input is sized to its text
function fitHex(inp){
  // measure with a hidden copy of the text in the same font, then size the box to it
  const m = document.createElement('span'), cs = getComputedStyle(inp);
  m.textContent = inp.value; m.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font:' + cs.font + ';letter-spacing:' + cs.letterSpacing + ';text-transform:lowercase';
  inp.parentNode.appendChild(m); inp.style.width = Math.max(2, m.getBoundingClientRect().width) + 'px'; m.remove();
}
// a pasted 6-character hex (#16bb66) snaps to the nearest 3-character color (#1b6): each pair rounds to one digit
const hexTo3 = six => six.match(/../g).map(p => Math.round(parseInt(p, 16) / 17).toString(16)).join('');
let hexMorphT = null;
// o (the waitlist's #hex box): box, the box that opens up; w, its own width to go back to; pad, its padding right of the letters; start(six), done(three)
function hexMorph(inp, six, o){
  o = o || {}; six = six.toLowerCase(); const three = hexTo3(six), hx = o.box || inp.closest('.hx'), fin = () => o.done ? o.done(three) : colorInput(inp);
  if (!hx) { inp.value = three; return fin(); }
  clearTimeout(hexMorphT); hx.querySelectorAll('.hxm').forEach(x => x.remove()); hx.style.width = o.w || '';
  // show all six for a beat, then each pair's second character folds away and the first becomes the rounded digit
  const ov = document.createElement('span'); ov.className = 'hxm';
  ov.innerHTML = six.match(/../g).map((p, i) => `<span class="hk${p[0] === three[i] ? '' : ' sw'}">${p[0]}</span><span class="hd">${p[1]}</span>`).join('');
  inp.value = ''; inp.style.flex = '0 0 0px'; inp.parentNode.insertBefore(ov, inp);   // (the letters stay against the # all the way, where the box's own text sits: typed text there is set from the left. they used to keep to the right end, so the three ended a few px off the # and jumped back to it)
  // (a pasted 6-digit hex folding to 3 digits used to nudge sometimes. two things moved without being measured: a first digit that changes to the rounded one
  // (16 to 1 is the same 1, but bb to c isn't) was swapped mid-fold for a letter of another width, and the three left at the end were handed to the real box, whose text is laid
  // out as one word, at whatever the six separate letters added up to. now every letter's room is measured as the browser lays the word out, kerning and all: the six as pasted,
  // and the three they end as. each letter starts at its own room in the six, the folding ones go to 0 and the kept ones to their room in the three over the same .32s, so the
  // row ends exactly where the box's own text sits)
  // measured where the letters are drawn (in the overlay's own place, beside the box), so they take the same styles as the overlay and the box's text
  const adv = str => { const m = document.createElement('span'); m.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;left:0;top:0'; m.className = 'hxm'; m.textContent = str; inp.parentNode.appendChild(m);
    const tn = m.firstChild, rg = document.createRange(), xs = []; for (let i = 0; i < str.length; i++) { rg.setStart(tn, i); rg.setEnd(tn, i + 1); const q = rg.getBoundingClientRect(); xs.push(q.left); if (i === str.length - 1) xs.push(q.right); }
    m.remove(); return xs.slice(1).map((x, i) => x - xs[i]); };
  const a6 = adv(six), a3 = adv(three), sp = [...ov.children];
  sp.forEach((e, j) => { e.style.width = a6[j] + 'px'; });
  const openW = Math.ceil(Math.max(o.min || 0, ov.getBoundingClientRect().right - hx.getBoundingClientRect().left + 1 + (o.pad || 0))) + 'px';   // (o.min: at least this wide)
  if (o.ease) hx.style.width = openW;   // (o.ease: the box opens over its own .25s, the letters showing as it does)
  else { hx.style.transition = 'none'; hx.style.width = openW; void hx.offsetWidth; hx.style.transition = ''; }   // the box opens up to fit all six, then closes back as they fold
  if (o.start) o.start(six);
  else { const d = document.getElementById('pcdot'); if (d) { d.style.setProperty('--bgt', '#' + six); d.classList.add('set'); }
    const err = document.getElementById('pcerr'); if (err) err.textContent = ''; }
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  hexMorphT = setTimeout(() => {
    ov.classList.add('go'); sp.forEach((e, j) => { e.style.width = (j % 2 ? 0 : a3[j / 2]) + 'px'; }); hx.style.width = o.w || ''; if (o.closing) o.closing();
    ov.querySelectorAll('.hk.sw').forEach((k, j) => setTimeout(() => { k.textContent = three[[...ov.querySelectorAll('.hk')].indexOf(k)]; k.classList.add('in'); }, 140));
    // the hand-over: the three become one plain line of text first (the way the box lays its own text out, no separately placed letters), and only on the
    // next frame does the box's own text take their place, with the cursor
    hexMorphT = setTimeout(() => { ov.textContent = three; requestAnimationFrame(() => { ov.remove(); inp.style.flex = ''; inp.value = three; fin(); try { inp.setSelectionRange(3, 3); } catch (e) {} }); }, 420);
  }, still ? 0 : 380);
}
document.addEventListener('paste', e => {
  const inp = e.target; if (!inp || (inp.id !== 'pcx' && inp.id !== 'wlhx')) return;
  const t = ((e.clipboardData && e.clipboardData.getData('text')) || '').trim().replace(/^#/, '').toLowerCase();
  if (inp.id === 'wlhx') { if (/^[0-9a-f]{6}$/.test(t)) { e.preventDefault(); wlMorph(t); } else if (/^[0-9a-f]{3}$/.test(t)) { e.preventDefault(); inp.value = t; wlHex(t); } return; }   // (the waitlist's box: the same fold to three)
  if (/^[0-9a-f]{6}$/.test(t)) { e.preventDefault(); hexMorph(inp, t); }
  else if (/^[0-9a-f]{3}$/.test(t)) { e.preventDefault(); inp.value = t; colorInput(inp); }
});
function colorInput(inp){
  const raw = inp.value.toLowerCase().replace(/[^0-9a-f]/g, '');
  if (raw.length === 6 && inp.value.length >= 6) return hexMorph(inp, raw);   // autofill or a paste the paste handler missed
  const v = raw.slice(0, 3);
  if (v !== inp.value) inp.value = v;
  fitHex(inp);
  const d = document.getElementById('pcdot'), err = document.getElementById('pcerr'); if (err) err.textContent = '';
  if (d) { if (v.length === 3) d.style.setProperty('--bgt', '#' + v); else d.style.removeProperty('--bgt'); d.classList.toggle('set', v.length === 3); }   // fades from white to the new color
  { const n = document.getElementById('pcn2'), nm = v.length === 3 ? nearName('#' + v) : ''; if (n) { if (nm) { n.textContent = nm; n.style.color = hex6('#' + v); } n.classList.toggle('on', !!nm); } }   // (its name, when it's a named paint's nearest three digits, fades in left of the dot in the color itself; its words stay while it fades back out)
  // the box's outline previews the accent this color would give the site (adjusted for contrast, same as the real thing)
  const hx = inp.closest('.hx'); if (hx) { if (v.length === 3) hx.style.setProperty('--boxc', readableAccent(hex6('#' + v))); else hx.style.removeProperty('--boxc'); }
}
// size the new-color box from the font actually in use: exactly '#' + 3 of the widest hex characters,
// with the same gap (P) on all four sides measured to the letters themselves, not the line they sit on
function fitHexBox(card){
  const inp = card.querySelector('#pcx'), hx = inp && inp.closest('.hx'); if (!hx) return;
  const P = 7, cx = document.createElement('canvas').getContext('2d'); cx.font = getComputedStyle(inp).font;
  let adv = 0, asc = 0, desc = 0;
  for (const ch of '0123456789abcdef#') { const m = cx.measureText(ch); if (ch !== '#') adv = Math.max(adv, m.width); asc = Math.max(asc, m.actualBoundingBoxAscent); desc = Math.max(desc, m.actualBoundingBoxDescent); }
  const f = cx.measureText('0'), lh = hx.getBoundingClientRect().height, base = (lh - (f.fontBoundingBoxAscent + f.fontBoundingBoxDescent)) / 2 + f.fontBoundingBoxAscent;
  const st = document.documentElement.style;   // kept on the page so a redraw while it's open keeps the size
  // [estimate] (999 typed into the new color box used to clip over the #: the box was sized from a canvas's measure of the widest digit, which on a mac came out
  // narrower than the page draws 999 in the system font, so the box squeezed the digits onto the #. now measured on the page itself, in the box's own place and font: the widest
  // of "#000" to "#fff" as laid out there, each digit three times, plus 1px for the cursor (chromium's is 1px wide at any screen density, measured from a picture of the page; safari's isn't measured))
  let wide = cx.measureText('#').width + 3 * adv; { const m = document.createElement('span'); m.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font:' + getComputedStyle(inp).font + ';letter-spacing:' + getComputedStyle(inp).letterSpacing;
    hx.appendChild(m); for (const ch of '0123456789abcdef') { m.textContent = '#' + ch + ch + ch; wide = Math.max(wide, m.getBoundingClientRect().width); } m.remove(); }
  st.setProperty('--hxw', Math.ceil(wide + 1) + 'px');
  st.setProperty('--bp', P + 'px');
  st.setProperty('--bt', (base - asc - P).toFixed(1) + 'px');
  st.setProperty('--bb', (lh - base - desc - P).toFixed(1) + 'px');
}
// the color card's hex boxes get their real size (and 'save' its spot) as soon as the card is drawn, not on the first tap, so the current hex
// is already at the far right when it opens; the new color box's width transition is held off so this never shows as movement
function sizeColorCard(){
  const card = main.querySelector('.pcard'); if (!card) return;
  const nb = card.querySelector('.pcin .hx'); if (nb) nb.style.transition = 'none';
  fitHexBox(card);
  if (nb) { void nb.offsetWidth; nb.style.transition = ''; }
}
function toggleColor(){
  colorOpen = !colorOpen;
  const card = main.querySelector('.pcard'); if (!card) return;
  // the first time, the box's real size replaces the stylesheet's stand-in width: put it there at once, not eased (the width transition is for the six-character fold), so the dot and box are already in their spot as the card opens
  const nb = card.querySelector('.pcin .hx'); if (nb) nb.style.transition = 'none';
  fitHexBox(card);
  if (nb) { void nb.offsetWidth; nb.style.transition = ''; }
  // the drawer slides to its real height (not a guess), so it neither stops short nor waits before closing
  const x = card.querySelector('.pcx');
  if (x) { x.style.transition = 'none'; x.style.maxHeight = 'none'; }
  const h0 = x ? x.getBoundingClientRect().height : 0;          // as it is now (open, when closing)
  card.classList.toggle('open', colorOpen);
  if (x) {
    const h1 = x.getBoundingClientRect().height;                 // fully open, measured with the open styling
    x.style.maxHeight = colorOpen ? '0px' : h0 + 'px'; x.getBoundingClientRect(); x.style.transition = '';
    x.style.maxHeight = colorOpen ? h1 + 'px' : '0px';
  }
  const btn = card.querySelector('[data-act=pcolor]'); if (btn) btn.setAttribute('aria-expanded', colorOpen);
  const inp = document.getElementById('pcx');
  if (colorOpen) setTimeout(() => inp && inp.focus(), 200);
  else { if (inp) { inp.value = ''; colorInput(inp); } inp && inp.blur(); }
}
async function saveColor(){
  const inp = document.getElementById('pcx'), v = inp ? inp.value : '';
  const err = document.getElementById('pcerr');
  if (v.length !== 3) { if (err) err.textContent = 'type 3 letters or numbers (0–9, a–f)'; inp && inp.focus(); return; }
  if ('#' + v === ME.color) { toggleColor(); return; }
  const j = await api('profile', {color: '#' + v}).catch(() => ({ok: false, error: NO_REACH}));
  if (!j.ok) {
    // phones get the short version: "#e52 is taken"
    if (err) { if (j.status === 409) err.innerHTML = `#${esc(v)} is taken<span class="pclong">, try a nearby shade</span>`; else err.textContent = j.error || 'couldn’t save'; }
    return;
  }
  setMe(j.user); colorOpen = false; render();
}
// changing your password needs proof it's you: your current password, or a sign-in link from the admin opened a moment ago (pwSheet). an invite code is never a password
const IV_GEN = '<button class="ivcode ivgen" data-act="ivmake" aria-label="make an invite code"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>';   // (invite a friend before there is a code. the plus is the button, for the keyboard too: it was taken out of the tab order while the row around it, which a tap anywhere on also presses, could not be reached by it either)
// the code's copy symbol stands outside its bubble, on the left (where "copied" comes in, the mirror of a vin's number, symbol, "copied"), and a press on it copies as a
// press on the bubble does. a new code's symbol fades in once the whole code has landed: inside the bubble it rode along behind the letters as they scrambled in
const IV_CP = CP.replace('class="cp"', 'class="cp ivx" data-act="ivcode"').replace('aria-label="copy"', 'aria-hidden="true"');   // (the bubble beside it is the button and has the name)
const PEN_SVG = '<svg class="pen" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19.5 8.5a2.12 2.12 0 0 0-4-4L4 16z"/><path d="M14 6l4 4"/></svg>';
// email: optional and private (never on your garage). it's there so a forgotten password can be sorted out
// email, edited right in its row: the light grey pill (the email and a pencil) grows to the left when tapped, with the cursor in it.
// it fits "thislongemail@example.org" at least and keeps growing as you type; return saves (empty removes it), tapping away saves a
// good change, escape puts the old one back. it's editable text, not a text box, so the phone never offers saved passwords for it
function emailEdit(row){
  const ed = row.querySelector('.emv'), pill = row.querySelector('.emb'), lab = row.querySelector('.eml');
  if (!ed || ed.isContentEditable) return;
  const old = ME.email || '', ac = new AbortController(), on = {signal: ac.signal}; let busy = false, cancel = false;
  const cs = getComputedStyle(pill), gapRow = parseFloat(getComputedStyle(row).columnGap) || 0;
  const pen = pill.querySelector('.pen'), gap = parseFloat(cs.columnGap) || 0;
  const restW = pill.getBoundingClientRect().width;   // (its resting width: the email's, or the toggle's when it's just the pencil. not offsetWidth, which rounds: a pill a fraction too narrow for its text shows the ellipsis)
  const mz = document.createElement('span'); mz.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font:inherit'; pill.appendChild(mz);
  const wOf = t => { mz.textContent = t; return mz.getBoundingClientRect().width; };
  lab.style.flex = '0 0 auto'; const labW = lab.offsetWidth; lab.style.flex = '';   // (the label's own width: it stretches to fill the row, the pill grows into that space)
  const maxW = () => row.clientWidth - labW - gapRow;
  // while it's open the pill stays the size of what's typed, its right edge where it was: it slides left as letters go in and back right as they come out (the width transition
  // on .emb does the sliding, and the text is clipped to the pill so a new letter is revealed as it opens: the padding on the right stays what it is on the left). it is never
  // narrower than the toggle's size (the pencil's pill), and no wider than the row has room for: past that the text scrolls (keepCaret)
  const toggleW = (document.querySelector('.prof .switch') || pill).offsetWidth, pad = 2 * parseFloat(cs.paddingLeft);
  const natural = () => restW;
  // (while the text fits, the box is clipped, not scrollable: a letter just typed is past its edge until the pill has opened, and the browser would scroll the text to bring the cursor into view,
  // knocking the left padding out. once the text is longer than the row has room for, it is a scrolling box again, and keepCaret follows the cursor)
  const size = () => { const w = pad + wOf(ed.textContent), cap = maxW(); ed.style.overflow = w > cap ? 'hidden' : 'clip'; if (w <= cap) ed.scrollLeft = 0; return Math.max(toggleW, Math.min(cap, w)); };
  pill.style.width = restW + 'px'; pill.offsetWidth;   // (start from where it is, so it can grow)
  if (pen) { pen.style.width = '0'; pen.style.opacity = '0'; pen.style.marginLeft = -gap + 'px'; }   // (the pencil fades out and gives its room back)
  ed.contentEditable = 'plaintext-only'; if (ed.contentEditable !== 'plaintext-only') ed.contentEditable = 'true';
  ['autocapitalize', 'autocorrect'].forEach(a => ed.setAttribute(a, 'none')); ed.setAttribute('spellcheck', 'false'); ed.setAttribute('inputmode', 'email'); ed.setAttribute('enterkeyhint', 'done');
  pill.classList.add('edit'); pill.style.width = size() + 'px'; ed.focus();
  { const r = document.createRange(); r.selectNodeContents(ed); r.collapse(false); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); }   // (cursor at the end)
  const clean = t => t.toLowerCase().replace(/\s+/g, '');
  const close = () => {   // (back to the resting pill, shrinking to its text)
    ac.abort(); ed.contentEditable = 'false'; ed.style.overflow = ''; pill.classList.remove('edit', 'bad'); ed.textContent = ME.email || '';
    if (pen) { pen.style.width = pen.style.opacity = pen.style.marginLeft = ''; }
    // (the text is clipped, not ellipsized, until the pill has settled: while it glides back, the text can be a hair wider than its box, and the last letter flashed into the three dots)
    ed.style.textOverflow = 'clip'; pill.style.width = natural() + 'px'; mz.remove(); setTimeout(() => { pill.style.width = ''; ed.style.textOverflow = ''; }, 260);
  };
  ed.addEventListener('beforeinput', e => {
    if (e.inputType === 'insertParagraph' || e.inputType === 'insertLineBreak') { e.preventDefault(); commit(false); return; }
    if (!e.inputType.startsWith('insert')) return;
    const t = e.data != null ? e.data : (e.dataTransfer ? e.dataTransfer.getData('text') : '');
    const c = clean(t), sel = getSelection(), over = sel.rangeCount && ed.contains(sel.anchorNode) ? String(sel).length : 0;
    e.preventDefault();
    const room = 254 - (ed.textContent.length - over);
    if (c && room > 0) document.execCommand('insertText', false, c.slice(0, room));
  }, on);
  const keepCaret = () => {   // (once the pill is as wide as the row, the text scrolls so the cursor stays in view)
    const sel = getSelection(); if (!sel.rangeCount || !ed.contains(sel.anchorNode)) return;
    const r = sel.getRangeAt(0).cloneRange(); r.collapse(false);
    const cr = r.getBoundingClientRect(), er = ed.getBoundingClientRect();
    if (cr.right > er.right) ed.scrollLeft += cr.right - er.right + 2; else if (cr.left < er.left && cr.width === 0) ed.scrollLeft -= er.left - cr.left + 2;
  };
  ed.addEventListener('input', () => { pill.classList.remove('bad'); pill.style.width = size() + 'px'; keepCaret(); }, on);
  ed.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); cancel = true; ed.blur(); } }, on);
  ed.addEventListener('blur', () => { if (!busy) commit(true); }, on);
  async function commit(fromBlur){
    const v = clean(ed.textContent);
    if (cancel || v === old || (!v && fromBlur)) { close(); return; }
    if (v && (v.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))) { if (fromBlur) close(); else pill.classList.add('bad'); return; }
    busy = true;
    const j = await api('profile', {email: v}).catch(() => ({ok: false, error: NO_REACH}));
    busy = false;
    if (j.ok) {
      // everything glides to its saved state, then the row is drawn again: the label's words cross-fade, and the pill goes to the email's width
      // (adding) or back to the toggle's size, the email fading out and the pencil fading in (removing)
      ac.abort(); ed.contentEditable = 'false'; ed.style.overflow = ''; ed.style.textOverflow = 'clip'; setMe(j.user);
      const w = v ? Math.min(maxW(), Math.ceil(2 * parseFloat(cs.paddingLeft) + wOf(v))) : toggleW;
      mz.remove();
      lab.style.transition = 'opacity .15s var(--ease)'; lab.style.opacity = '0';
      setTimeout(() => { lab.textContent = v ? 'email' : 'add email'; lab.style.opacity = '1'; }, 150);
      pill.classList.remove('edit', 'bad'); if (v) pill.classList.remove('noem');
      pill.style.width = w + 'px';
      if (!v) {
        ed.style.transition = 'opacity .15s var(--ease)'; ed.style.opacity = '0';
        setTimeout(() => {
          pill.classList.add('noem'); ed.textContent = ''; ed.style.opacity = '';
          if (!pill.querySelector('.pen')) { pill.insertAdjacentHTML('beforeend', PEN_SVG); const q = pill.querySelector('.pen'); q.style.opacity = '0'; q.offsetWidth; q.style.opacity = ''; }
        }, 150);
      }
      setTimeout(render, 250);
    }
    else { pill.classList.add('bad'); toast(j.error || 'couldn’t save'); if (!fromBlur) ed.focus(); }
  }
}
// feedback: anyone signed in can send the admin a note; it lands in admin tools (with who sent it, so the admin can reply)
// the site's own ask box, in place of the browser's confirm(): the question, the action, and "cancel" (or tap outside)
function askSheet(o){
  return new Promise(res => {
    let done = false; const fin = v => { if (!done) { done = true; res(v); } };
    openSheet(`<div class="sheet-h">${esc(o.title)}</div>${o.text ? `<p class="hint asktxt">${esc(o.text)}</p>` : ''}
      ${o.secret ? `<input id="asec" class="field raw asec" type="text" placeholder="${esc(o.secret)}" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" data-1p-ignore data-lpignore="true">` : ''}
      <button class="primary ${o.danger ? 'askdanger' : view === 'admin' ? 'apc' : ''}" id="ayes">${esc(o.yes || 'ok')}</button><button class="ghostbtn" id="ano">${esc(o.no || 'cancel')}</button>`, b => {
      // (`secret`: a box to type something secret in, its placeholder; the answer is then what was typed, and an empty box gets the red outline)
      // (the box is a text box whose letters are drawn as dots, not a password box: a browser fills a password box with the account's saved password, and would offer to save what is typed there as the account's)
      const sec = b.querySelector('#asec');
      if (sec) { sec.focus(); sec.addEventListener('input', () => sec.classList.remove('bad')); sec.addEventListener('keydown', e => { if (e.key === 'Enter') b.querySelector('#ayes').click(); }); }
      b.querySelector('#ayes').onclick = () => { if (sec && !sec.value.trim()) { sec.classList.add('bad'); sec.focus(); return; } fin(sec ? sec.value.trim() : true); closeSheet(); };
      b.querySelector('#ano').onclick = () => { fin(false); closeSheet(); };
      sheetOnClose = () => fin(false);
    });
  });
}
// something shown once (a key, a link, a temporary password): in a box you can select, with a copy button, in place of prompt()
function secretSheet(title, value, note){
  openSheet(`<div class="sheet-h">${esc(title)}</div>
    <input id="sv" class="field raw mono secretv" readonly value="${esc(value)}" aria-label="${esc(title)}">
    ${note ? `<p class="hint asktxt">${esc(note)}</p>` : ''}
    <button class="primary cpbtn ${view === 'admin' ? 'apc' : ''}" id="scopy">${cpBtn('copy')}</button><button class="ghostbtn" id="sdone">done</button>`, b => {
    const v = b.querySelector('#sv'); v.onfocus = () => v.select();
    b.querySelector('#scopy').onclick = () => copyText(value).then(() => cpSay(b.querySelector('#scopy'), 'copy'), () => { v.focus(); v.select(); toast('select it and copy'); });
    b.querySelector('#sdone').onclick = closeSheet;
  });
}
function feedbackSheet(){
  openSheet(`<div class="sheet-h">submit feedback</div>
    <textarea id="fbm" class="field wmsg fbm" placeholder="what’s working, what’s not, what you’d like to see" maxlength="2000" aria-label="your feedback"></textarea>
    <button class="primary" id="ok">send</button>`, b => {
    const t = b.querySelector('#fbm'); t.focus(); t.addEventListener('input', () => t.classList.remove('bad'));
    b.querySelector('#ok').onclick = async () => {
      const msg = t.value.trim();
      if (msg.length < 2) { t.classList.add('bad'); t.focus(); return; }
      const ok = b.querySelector('#ok'); ok.disabled = true;
      const j = await api('feedback', {msg}).catch(() => ({ok: false, error: NO_REACH}));
      ok.disabled = false;
      if (j.ok) { ok.disabled = true; bubSay(ok, '✓ sent'); setTimeout(closeSheet, 250 + 300); } else toast(j.error || 'couldn’t send');   // (the button says it, then the sheet goes: its words' .25s fade, then the 300ms hold a named color gets, NAMED_MS)
    };
  });
}
// "request a plate" on lebs.haus/plates: a state (the plate sheet's own state box) and the specialty plate's name. it lands in admin, under feedback
// a dealer's settings: the website (the "visit" pill by their name) and their locations: a state and the place's name. a car's plate state says
// which location it's at, so the filter on their profile reads the place's name for that state's plates. (two locations in one state can't be told apart: one place per state)
function dealerSheet(){
  const d = ME.dealer || {site: '', places: []};
  const locRow = (st, pl) => `<div class="dloc"><input class="field" placeholder="${DEALER_HINT.place}" maxlength="40" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(pl || '')}" aria-label="location name"><label class="pdate"><select aria-label="state">${!st ? '<option value="" selected disabled>state</option>' : ''}${stateOpts(st)}</select></label><button type="button" class="xdel" aria-label="remove this location">${XSVG}</button></div>`;
  openSheet(`<div class="sheet-h">website and locations</div>
    <div class="dsrow"><input id="dsite" class="field" placeholder="${DEALER_HINT.site}" inputmode="url" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(String(d.site || '').replace(/^https:\/\//, '').replace(/\/$/, ''))}" aria-label="website"><div class="hexrow dhex"><span>#</span><input id="dhex" class="hexin raw" maxlength="7" placeholder="color" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(String(d.color || '').replace('#', ''))}" aria-label="the website pill's color, a hex"><i class="hexsw" style="background:${d.color || 'transparent'}"></i></div></div>
    <input id="dphone" class="field" placeholder="phone (shown for “call for price”)" inputmode="tel" autocomplete="off" maxlength="24" value="${esc(d.phone || '')}" aria-label="phone number">
    <div class="pgh apriv">locations</div>
    <div id="dlocs">${(d.places || []).map(([st, pl]) => locRow(st, pl)).join('')}</div>
    <div class="pchips"><button type="button" class="pchip plus" id="dladd">+ location</button></div>
    <p class="hint dlhint">a vehicle’s plate state says which location it’s at. with two or more, your profile gets a filter.</p>
    <button class="primary" id="ok">save</button>`, b => {
    const box = b.querySelector('#dlocs');
    // (on a computer the state box is only as wide as it needs: the widest state picked in these rows (or "state", in a new row), its arrow after it, every row
    // the same; the place takes the rest. measured in the box's own font, again whenever a state is picked or a row comes or goes. a phone keeps its own menu's box)
    const fit = () => { const bs = [...box.querySelectorAll('.dbtn')]; box.classList.toggle('fit', !!bs.length); if (!bs.length) return;
      const m = document.createElement('span'); m.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font:' + getComputedStyle(bs[0]).font + ';letter-spacing:' + getComputedStyle(bs[0]).letterSpacing; box.appendChild(m);
      let w = 0; bs.forEach(x => { m.textContent = x.textContent; w = Math.max(w, m.getBoundingClientRect().width); }); m.remove();
      const af = getComputedStyle(bs[0], '::after'); box.style.setProperty('--dstw', Math.ceil(w + parseFloat(af.width) + parseFloat(af.marginLeft)) + 'px'); };
    setTimeout(fit, 0); box.addEventListener('change', () => setTimeout(fit, 0));
    b.querySelector('#dladd').onclick = () => { box.insertAdjacentHTML('beforeend', locRow('', '')); const r = box.lastElementChild; if (DESK()) r.querySelectorAll('select').forEach(dSelect); r.querySelector('input').focus(); fit(); };   // (a computer: the new row gets our dropdown too)
    box.addEventListener('click', e => { const x = e.target.closest('.xdel'); if (x) { x.closest('.dloc').remove(); fit(); } });
    box.addEventListener('input', e => e.target.classList.remove('bad'));
    ['#dsite', '#dphone'].forEach(id => b.querySelector(id).addEventListener('input', e => e.target.classList.remove('bad')));
    // the website pill's color: a hex beside the website (three or six digits, the # optional), its square showing it as it's typed
    { const hx = b.querySelector('#dhex'), sq = b.querySelector('.dhex .hexsw'); hx.addEventListener('input', () => { hx.closest('.hexrow').classList.remove('bad'); const h = hex6('#' + hx.value.replace(/[#\s]/g, '')); sq.style.background = h || 'transparent'; }); }
    box.addEventListener('change', e => { const l = e.target.closest('.pdate'); if (l) l.classList.remove('bad'); });
    b.querySelector('#ok').onclick = async () => {
      const rows = [...box.querySelectorAll('.dloc')].map(r => ({st: r.querySelector('select'), pl: r.querySelector('input')}));
      let bad = false;
      rows.forEach(({st, pl}) => { const e1 = !st.value, e2 = !pl.value.trim(); if (e1 && e2) return; st.closest('.pdate').classList.toggle('bad', e1); pl.classList.toggle('bad', e2); bad = bad || e1 || e2; });   // (an empty row is just left out)
      if (bad) return;
      const places = rows.filter(r => r.st.value && r.pl.value.trim()).map(r => [r.st.value, r.pl.value.trim().toLowerCase()]);
      const site = b.querySelector('#dsite').value.trim();
      // (a website or phone number the server would drop is outlined, and nothing is saved until it is fixed or emptied)
      { const se = b.querySelector('#dsite'), pe = b.querySelector('#dphone'), b1 = !!site && !webOk(site), b2 = !!pe.value.trim() && !telOk(pe.value); se.classList.toggle('bad', b1); pe.classList.toggle('bad', b2); if (b1 || b2) { (b1 ? se : pe).focus(); return; } }
      const hv = b.querySelector('#dhex').value.replace(/[#\s]/g, ''), color = hv ? hex6('#' + hv) : '';
      if (hv && !color) { b.querySelector('.dhex').classList.add('bad'); b.querySelector('#dhex').focus(); return; }
      if (await setProfile({dealer: {site, places, phone: b.querySelector('#dphone').value.trim(), color}}, 'saved')) closeSheet();
    };
  });
}
function plateReqSheet(){
  openSheet(`<div class="sheet-h">request a plate</div>
    <label class="pdate"><span>state</span><select id="rqst"><option value="" selected disabled>pick one</option>${stateOpts('')}</select></label>
    <input id="rqn" class="field" placeholder="specialty plate name" maxlength="80" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="send" aria-label="specialty plate name">
    <button class="primary" id="ok">send</button>`, b => {
    const st = b.querySelector('#rqst'), nm = b.querySelector('#rqn'), ok = b.querySelector('#ok');
    st.addEventListener('change', () => st.closest('.pdate').classList.remove('bad')); nm.addEventListener('input', () => nm.classList.remove('bad'));
    nm.addEventListener('keydown', e => { if (e.key === 'Enter') ok.click(); });
    ok.onclick = async () => {
      const name = nm.value.trim();
      st.closest('.pdate').classList.toggle('bad', !st.value); nm.classList.toggle('bad', name.length < 2);   // (an empty box gets the red outline, no message)
      if (!st.value) return; if (name.length < 2) { nm.focus(); return; }
      ok.disabled = true;
      const j = await api('platereq', {state: st.value, name}).catch(() => ({ok: false, error: NO_REACH}));
      ok.disabled = false;
      if (j.ok) { ok.disabled = true; bubSay(ok, '✓ sent'); setTimeout(closeSheet, 250 + 300); } else toast(j.error || 'couldn’t send');   // (the button says it, then the sheet goes: its words' .25s fade, then the 300ms hold a named color gets, NAMED_MS)
    };
  });
}
function pwSheet(then){   // (then: what to do once the password is set and the key is here, for the private details that asked for it)
  // signed in with a link from the admin a moment ago (the server allows it for a short time, and says how long): there is no current password to type, only the new one
  // (fresh: a sample account handed over with nothing locked, whose new password makes it a key of its own: freshKeyOk)
  const viaLink = pwFresh(), fresh = viaLink && freshKeyOk();
  openSheet(`<div class="sheet-h">${viaLink ? 'set password' : 'change password'}</div>
    ${viaLink ? '' : '<input id="p0" class="field raw" type="password" placeholder="current password" autocomplete="current-password" autocapitalize="none" spellcheck="false">'}
    <input id="p1" class="field raw" type="password" placeholder="new password (8+ characters)" autocomplete="new-password">
    <input id="p2" class="field raw" type="password" placeholder="new password again" autocomplete="new-password">
    <p class="hint pwnote">${then ? 'your private details are locked with your password, so set one first. ' : ''}changing it logs you out on your other devices.${viaLink && ME.dk && !fresh ? ' your vin, title, registration and private sold prices stay locked until you enter your recovery key.' : ''}</p>
    <button class="primary" id="ok">save</button>`, b => {
    b.querySelector(viaLink ? '#p1' : '#p0').focus();
    b.querySelector('#ok').onclick = async () => {
      const cur = viaLink ? '' : b.querySelector('#p0').value, a = b.querySelector('#p1').value, c = b.querySelector('#p2').value;
      if (!viaLink && !cur) { b.querySelector('#p0').classList.add('bad'); b.querySelector('#p0').focus(); return; }
      if (a.length < 8) { b.querySelector('#p1').classList.add('bad'); b.querySelector('#p1').focus(); return; }
      if (a !== c) { b.querySelector('#p2').classList.add('bad'); b.querySelector('#p2').focus(); return; }
      // the data key moves to the new password together with it (made here, in the browser): opened with the current password, made new when there isn't one yet, and left
      // locked when there was no current password to open it with (a sign-in link): the password still changes and the recovery key is what opens them after
      const ok2 = b.querySelector('#ok'); ok2.disabled = true;
      let dk = null, made = null, reopen = false; const old = ME.dk ? ME.dk.wrapped : null;
      try {
        if (!ME.dk || fresh) { made = await cryMake(a); dk = made.dk; }
        else if (viaLink) reopen = true;
        else { const raw = await cOpenPw(cur, ME.dk), salt = cB64(cRnd(16)); dk = {salt, wrapped: await cSeal(await cKek(a, salt), raw, 'key'), rec: ME.dk.rec, recx: ME.dk.recx}; }
      } catch (e) { dk = null; made = null; reopen = !!ME.dk; }
      // (the new password and the current one go as their stretched values, see pwX. the current one also goes as itself while the account's hash is still the first version,
      // and for the admin, whose admin code can stand in for it)
      let body;
      try { body = {npx: await pwX(a, ME.username), dk, ...(fresh && made ? {fresh: 1, old} : {}), ...(viaLink ? {link: 1} : {cpx: await pwX(cur, ME.username), ...(ME.pv !== 2 || isAdmin() ? {current: cur} : {})})}; }
      catch (e) { ok2.disabled = false; toast('couldn’t lock your password on this device'); return; }
      const saved = await setProfile(body, 'password changed');
      ok2.disabled = false;
      if (saved) {
        delete S.meta.linkUntil; persist(); closeSheet();
        // (no sheets: the recovery key is in the profile, and "unlock private fields" there takes the recovery key. a key made here is used only once the
        // server has taken it: a sample's own key it didn't take (something was locked meanwhile, or it's no longer a sample) leaves the old one, as a link's password does)
        if (made && ME.dk && ME.dk.wrapped === made.dk.wrapped) { await cryUse(made.raw); await cryDecryptAll(); cryMigrate(); }
        else if (reopen || made) { await cForget(ME.username); CRY.key = null; CRY.st = ME.dk ? 'lost' : 'none'; }
        if (view === 'profile') render();
        if (then && CRY.key) then();
      } else { const m = await api('me').catch(() => null); if (m && m.ok && m.user) { if (viaLink) { noteLink(m.user); persist(); } else setMe(m.user); } }   // (the link's time may be up: the page asks. or the account's key changed on another device: it's read again, so saving once more locks the right one)
    };
  });
}
// how long this login can still change its password without the old one (only one a sign-in link opened can), as the server says it
function noteLink(u){ if (u && u.link > 0) S.meta.linkUntil = Date.now() + u.link; else delete S.meta.linkUntil; pwFreshEnd(); }
// signed in with a sign-in link a moment ago: the password was the admin's, never set by them. the profile's row says "set password" with the site red's dot, and the
// profile's tab has the same dot, until it's set or the link's time to set it without the old one runs out (then the page is drawn again without them)
function pwFresh(){ return (S.meta.linkUntil || 0) > Date.now(); }
let pwFreshT = 0;
function pwFreshEnd(){ clearTimeout(pwFreshT); const left = (S.meta.linkUntil || 0) - Date.now(); if (left > 0) pwFreshT = setTimeout(() => { if (!typingInMain()) render(); }, left + 50); }
// delete my account: says what goes, asks for the password, then the red button. everything is gone for good
function delAcctSheet(){
  const n = (S.g && S.g.vehicles || []).length;
  openSheet(`<div class="sheet-h">delete your account?</div>
    <p class="hint asktxt">this deletes @${esc(ME.username)}${n ? `, your ${n === 1 ? 'vehicle' : n + ' vehicles'} and every item on ${n === 1 ? 'it' : 'them'}` : ''} and your sign-ins, for good. it can’t be undone. your username and color are freed for someone else.</p>
    <input id="dpw" class="field raw" type="password" placeholder="password" autocomplete="current-password" autocapitalize="none" spellcheck="false">
    <button class="primary askdanger" id="dok">delete my account</button><button class="ghostbtn" id="dno">cancel</button>`, b => {
    const p = b.querySelector('#dpw'), ok = b.querySelector('#dok'); p.focus();
    p.addEventListener('input', () => p.classList.remove('bad'));
    p.addEventListener('keydown', e => { if (e.key === 'Enter') ok.click(); });
    b.querySelector('#dno').onclick = closeSheet;
    ok.onclick = async () => {
      if (!p.value) { p.classList.add('bad'); p.focus(); return; }   // (an empty box: the red outline, no message)
      ok.disabled = true;
      const j = await pwSend(p.value).then(o => api('account/delete', o)).catch(() => ({ok: false, error: NO_REACH}));
      ok.disabled = false;
      if (!j.ok) { if (j.status === 403) { p.classList.add('bad'); p.focus(); } else toast(j.error || 'couldn’t delete it'); return; }   // (a wrong password: the outline says it)
      closeSheet(); await cryOff(); forgetHere();
      S = {v: 1, meta: {}}; ME = null; A = null; persist(); vClear();
      view = 'garage'; render(); scrollTo(0, 0);
    };
  });
}
async function logout(){
  if (typeof leavingExtra === 'function' && !(await leavingExtra())) return;   // (a site's own extras may have something unsaved to ask about)
  if (vOps().length && !(await askSheet({title: 'log out anyway?', text: 'some garage changes haven’t saved yet.', yes: 'log out anyway', danger: true}))) return;
  // the page is logged out at once; telling the server and forgetting this device's key carry on behind it (either can take seconds on a slow
  // connection or a phone's storage), and a sign in started meanwhile waits for the server's part (outP), so it can't be undone
  outSet(true); outSend();   // (owed until the server answers: with no connection it is sent again later, see outSend. a sign in waits for the server's answer only: its late "logged out" cookie would undo the new one. the device's storage keeps its own order, so a sign in needn't wait for the key's forgetting)
  forgetHere();
  S = {v: 1, meta: {}}; ME = null; A = null; persist(); vClear();
  view = 'garage'; render(); scrollTo(0, 0);
}



// profile → devices: each device logged in to this account, this one first. a row is its name (what the owner named it, or what its browser says it is:
// "iphone · ios 26 · safari"), when it was last used right after it, and at the end "this device" or a "log out" pill. pressing a name renames it, in place
const devAgo = t => { const s = (Date.now() - t) / 1000, n = (x, w) => Math.floor(x) + ' ' + w + (Math.floor(x) === 1 ? '' : 's') + ' ago';
  return s < 120 ? 'just now' : s < 3600 ? n(s / 60, 'minute') : s < 86400 ? n(s / 3600, 'hour') : s < 30 * 86400 ? n(s / 86400, 'day') : new Date(t).toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'}).toLowerCase(); };
async function devSheet(){
  const j = await api('devices').catch(() => null);
  if (!j || !j.ok) { toast((j && j.error) || NO_REACH); return; }
  const row = d => `<li class="dvr" data-id="${esc(d.id)}"><span class="dvt"><button type="button" class="dvn" data-act="dvname" aria-label="rename ${esc(d.name || d.label)}">${esc(d.name || d.label)}</button><span class="dvu">used ${esc(devAgo(d.used))}</span></span>${d.me ? '<span class="dvme">this device</span>' : `<button type="button" class="dvout" data-act="dvout">log out</button>`}</li>`;
  const draw = list => `<div class="sheet-h">devices</div><ul class="dvlist">${list.map(row).join('')}</ul>${list.length > 1 ? '<button class="rowbtn out dvall" data-act="dvall">log out of all other devices</button>' : ''}<p class="hint">press a name to rename it. names are only shown here.</p>`;
  let list = j.devices;
  openSheet(draw(list), b => {
    const redo = () => { b.innerHTML = draw(list); };
    b.addEventListener('click', async e => {
      const el = e.target.closest('[data-act]'); if (!el || !b.contains(el)) return;
      const li = el.closest('.dvr'), id = li && li.dataset.id, d = list.find(x => x.id === id);
      if (el.dataset.act === 'dvname' && d) {
        const inp = document.createElement('input'); inp.className = 'dvin'; inp.value = d.name; inp.placeholder = d.label; inp.maxLength = 30; inp.autocapitalize = 'none'; inp.spellcheck = false; inp.setAttribute('aria-label', 'name for ' + d.label);
        el.replaceWith(inp); inp.focus();
        const done = async keep => { if (inp._done) return; inp._done = true; const v = inp.value.toLowerCase().replace(/\s+/g, ' ').trim();
          if (keep && v !== d.name) { const r = await api('devices/name', {id, name: v}).catch(() => null); if (r && r.ok) d.name = v; else toast((r && r.error) || NO_REACH); }
          redo(); };
        inp.onkeydown = k => { if (k.key === 'Enter') { k.preventDefault(); done(true); } else if (k.key === 'Escape') { k.preventDefault(); k.stopPropagation(); done(false); } };
        inp.oninput = () => { const v = inp.value.toLowerCase(); if (v !== inp.value) inp.value = v; };
        inp.onblur = () => done(true);
      } else if (el.dataset.act === 'dvout' && d) {
        el.disabled = true; const r = await api('devices/logout', {id}).catch(() => null);
        if (r && r.ok) { list = list.filter(x => x !== d); redo(); } else { el.disabled = false; toast((r && r.error) || NO_REACH); }
      } else if (el.dataset.act === 'dvall') {
        el.disabled = true; const r = await api('devices/logout', {others: true}).catch(() => null);
        if (r && r.ok) { list = list.filter(x => x.me); redo(); } else { el.disabled = false; toast((r && r.error) || NO_REACH); }
      }
    });
  });
}
