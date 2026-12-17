// sign up's agree line is the terms and privacy notice alone (a site's about page has its own address, and isn't linked from here)
/* ---------- log in / sign up ---------- */
let inviteParam = new URLSearchParams(location.search).get('invite') || '';
// look the invite up once: is it good, and is it holding a username?
let invInfo = null, invChecking = false;
// a code pasted into the sign up box is looked up the moment it lands (typed, once the keys stop for the server's own gap between lookups, 500ms): a good one outlines the box in
// green, fades the check in, turns the code bold, and types in the username it's holding. a changed or emptied code undoes all of it (and clears a name it put there)
const INV_GAP = 500;
// an invite code types out the same way wherever it does: on sign up from an invite link, and in the profile when the code is first made. one letter every
// INV_TYPE ms (60: about a second for a sixteen-letter code; it was the search box's typing pace, 95, which read as slow for a code)
const INV_TYPE = 60;
let invHeld = '', invT = 0, invSeq = 0, invAuto = '', invTypeT = 0, invShown = false, invPlayT = 0, invPlaying = false, invRun = 0, invN = 0;   // (invN: how many letters of the link's code are typed in so far)
// the held username types in a letter at a time at the search box's own pace (PH_TYPE, the "username" / "dude" typing), then the cursor moves to the password box;
// someone typing in the box meanwhile, or a different code, stops it. (reduced motion: it just appears)
// a username the person has typed is theirs: a held name never goes in over it, or after it (auTyped: they typed in the box since sign up opened)
// (typed while the held name was still typing in: the letters of it so far come out, the person's stay, and the typing stops)
let auTyped = false, auPart = '';
document.addEventListener('input', e => { if (!e.target || e.target.id !== 'au') return;
  if (auPart && e.target.value.startsWith(auPart) && e.target.value !== auPart) { clearTimeout(invTypeT); e.target.value = e.target.value.slice(auPart.length); invAuto = ''; }
  auPart = ''; auTyped = !!e.target.value; }, true);
function invType(u, name, seq){
  clearTimeout(invTypeT);
  if (auTyped && u.value) { invAuto = ''; return; }
  const end = () => { const pw = document.getElementById('ap'); if (pw) pw.focus(); };   // (the cursor goes to the password box, the next thing to fill in)
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { u.value = name; end(); return; }
  u.value = ''; let n = 0;
  const step = () => { if (seq !== invSeq || !u.isConnected || u.value !== name.slice(0, n)) { auPart = ''; return; } u.value = auPart = name.slice(0, ++n); if (n < name.length) invTypeT = setTimeout(step, PH_TYPE); else { auPart = ''; end(); } };
  step();
}
// an invite link opens on the home page; tapping sign up shows the code's row empty, the code types in (after INV_GAP, a beat so the empty row is seen first), and then the same thing a pasted code does: the green outline, the bold code and
// the check, the username it holds typed in, and the cursor in the password box (in the username box when the invite holds no name). once played, a redraw of the page keeps it (invShown); leaving sign up resets it
function invPlay(){
  if (!inviteParam || !invInfo || !invInfo.valid || invShown || invPlaying || view !== 'signup') return;
  invPlaying = true; const run = ++invRun, code = inviteParam, reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const live = () => run === invRun && view === 'signup';
  // the code types into its row a letter at a time at the same pace as the username (PH_TYPE); the rest of it is already there, unseen, so the row's text doesn't shift as it fills
  const put = () => { const b = document.getElementById('invc'); if (b) { b.children[0].textContent = code.slice(0, invN); b.children[1].textContent = code.slice(invN); } return !!b; };
  const done = () => {
    if (!live()) { invPlaying = false; return; }
    const row = document.querySelector('.authf .invrow'), u = document.getElementById('au'); if (!row || !u) { invPlaying = false; return; }
    invShown = true; invPlaying = false; const seq = ++invSeq;
    row.classList.add('good');
    if (invInfo.name) { invAuto = invInfo.name; invType(u, invInfo.name, seq); } else u.focus();
  };
  const tick = () => { if (!live()) { invPlaying = false; return; } invN++; put(); if (invN < code.length) invPlayT = setTimeout(tick, INV_TYPE); else invPlayT = setTimeout(done, INV_TYPE); };
  clearTimeout(invPlayT); invN = 0;
  if (reduced) { invN = code.length; put(); done(); } else invPlayT = setTimeout(tick, INV_GAP);
}
function invTyped(e){
  const ac = e.target, row = ac.closest('.invrow'), code = ac.value.trim().toLowerCase(), seq = ++invSeq; clearTimeout(invT);
  const off = () => { row.classList.remove('good'); clearTimeout(invTypeT); const u = document.getElementById('au'); if (invAuto && u && invAuto.startsWith(u.value)) u.value = ''; invAuto = ''; };
  if (!/^[a-z0-9]{4,}$/.test(code)) { off(); return; }
  const go = async (again) => {
    const j = await api('invite/' + encodeURIComponent(code)).catch(() => null);
    if (seq !== invSeq || view !== 'signup' || !ac.isConnected) return;
    if (!j && !again) { invT = setTimeout(() => go(true), INV_GAP); return; }   // (a lookup that came too soon after the last: once more after the gap)
    if (j && j.ok && j.valid) {
      invHeld = j.name || '';   // (the held name of a code typed or pasted, as a link's is in invInfo: a short one is allowed for it)
      row.classList.add('good'); row.classList.remove('bad');
      const u = document.getElementById('au'); if (j.name && u) { u.parentElement.classList.remove('bad'); invAuto = j.name; invType(u, j.name, seq); } else { if (u && invAuto && invAuto.startsWith(u.value)) { clearTimeout(invTypeT); u.value = ''; invAuto = ''; } if (u && !u.value && (document.activeElement === ac || document.activeElement === document.body)) u.focus(); }   // (a name this put there goes when the new code holds none; a good code with no name held moves the cursor to the username box, unless they've already moved on to another box)
    } else { invHeld = ''; off(); }
  };
  if (e.inputType === 'insertFromPaste' || e.inputType === 'insertFromDrop') go(); else invT = setTimeout(go, INV_GAP);
}
document.addEventListener('input', e => { if (e.target.id === 'ac' && e.target.type !== 'hidden') invTyped(e); });
async function checkInvite(){
  if (!inviteParam || invInfo || invChecking) return;
  invChecking = true;
  const j = await api('invite/' + encodeURIComponent(inviteParam)).catch(() => null);
  invChecking = false;
  if (!j || (!j.ok && /slow down/.test(j.error || ''))) { if (view === 'signup') setTimeout(checkInvite, INV_GAP); return; }   // (no answer, or one too soon after the last: asked again after the server's gap. it waited for the next redraw)
  if (j && j.ok) { invInfo = j;
    if (view !== 'signup') return;
    if (j.valid) { invPlay(); return; }   // (a good one plays its animation; a used, full or unknown one shows its message below)
    if (!typingInMain()) return render();
    // (the username box already has the cursor, as it does on a computer: the page isn't redrawn under them, so the held name, the check and any error go in place, and what's typed stays)
    const u = document.getElementById('au'), ok = document.getElementById('invc'), er = document.getElementById('aerr');
    if (u && !u.value && !auTyped && j.name) u.value = j.name;
    if (ok) ok.closest('.invrow').classList.toggle('good', !!j.valid);
    if (er && !j.valid) { er.classList.add('on'); er.textContent = j.used ? 'this invite has already been used.' : j.full ? 'this invite is full. ask for a new one.' : 'this invite link isn’t valid. ask for a new one.'; }
  }
}
// the 'you're on the waitlist' words on sign up: centered between the bottom of the sign up card and the top of the dock (both measured)
function placeWl(){
  const a = document.querySelector('.authc'), m = a && a.querySelector('.wldone.cen'), c = a && a.querySelector('#authf'), d = document.getElementById('tabs');
  if (!m || !c || !d) return;
  const top = c.getBoundingClientRect().bottom, bot = d.getBoundingClientRect().top;
  m.style.top = ((top + bot) / 2 - m.offsetHeight / 2 - a.getBoundingClientRect().top) + 'px';
}
addEventListener('resize', placeWl);
function authHTML(){
  const up = view === 'signup';
  if (up) checkInvite();
  return `<div class="authc"><header class="top who"><h1 class="ttl">${up ? 'sign up' : 'log in'}</h1></header>
  <form class="card authf ${up && inviteParam ? 'inv' : ''}" id="authf">
    ${up ? (inviteParam
      // came from an invite link: the code is shown, locked, with a check once it's confirmed
      ? `<div class="pdate invrow ${invInfo && invInfo.valid && invShown ? 'good' : ''}"><span>invite code</span><span class="ival"><b id="invc">${(c => `<span>${esc(invShown || (invInfo && !invInfo.valid) ? c : c.slice(0, invN))}</span><span class="rest">${esc(invShown || (invInfo && !invInfo.valid) ? '' : c.slice(invN))}</span>`)(inviteParam)}</b></span><input type="hidden" id="ac" value="${esc(inviteParam)}"></div>`
      : `<label class="pdate invrow"><span>invite code</span><input id="ac" class="pin raw" placeholder="paste it here" autocomplete="off" autocapitalize="none" spellcheck="false"></label>`) : ''}
    <div class="atw"><span>@</span><input id="au" placeholder="username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="20" ${up && invInfo && invInfo.valid && invShown && invInfo.name && !auTyped ? `value="${esc(invInfo.name)}"` : ''}></div>
    <div class="pwwrap"><input id="ap" class="field raw" type="password" placeholder="password${up ? ' (8+ characters)' : ''}" autocomplete="${up ? 'new-password' : 'current-password'}"><button type="button" class="pweye" data-act="pweye" aria-label="show password">${EYE_SVG(false)}</button></div>
    <p class="aerr${up && invInfo && !invInfo.valid ? ' on' : ''}" id="aerr">${up && invInfo && !invInfo.valid ? (invInfo.used ? 'this invite has already been used.' : invInfo.full ? 'this invite is full. ask for a new one.' : 'this invite link isn’t valid. ask for a new one.') : ''}</p>
    <button class="primary" type="submit">${up ? 'create account' : 'log in'}</button>
    ${up ? `<p class="hint agree">by signing up, you agree to the <a href="/terms" target="_blank" rel="noopener">terms of service</a> and <a href="/privacy" target="_blank" rel="noopener">privacy notice</a>.</p>` : ''}
    ${up ? '' : `<button type="button" class="linkbtn" data-act="forgotpw">forgot password?</button>`}
  </form>${up && !(inviteParam && (!invInfo || invInfo.valid)) ? `<div class="wlslot${wlOpen && !wlSent ? ' open' : ''}"${wlSent ? ' aria-hidden="true" style="visibility:hidden"' : ''}><button type="button" class="wlpill" data-view="waitlist"${wlSent ? ' tabindex="-1"' : ''}>join waitlist</button></div>${wlSent ? `<p class="hint wldone cen">you’re on the waitlist. you’ll hear back via email at <b>${esc(wlSent)}</b>.</p>` : ''}` : ''}</div>`;
}
/* sign up page: no invite yet? the 'join waitlist' pill under the card opens its own screen, laid out like sign up and log in:
   email, instagram username, why you're interested (the message box's own placeholder), send. it's saved for the admin (admin tab); the invite code comes back by email */
let wlSent = '', wlDone = false;   // (wlDone: the 'you're on the waitlist' words are showing in the form's place, before it eases back to sign up)
const wlDraft = {ig: '', em: '', msg: '', un: '', hx: ''};   // what's been typed so far, so a redraw of the page (or a look at another tab) doesn't lose it
function waitlistHTML(){
  const d = wlDraft;
  return `<div class="authc"><header class="top who"><h1 class="ttl">join waitlist</h1></header>
  <div class="wlwrap">${wlDone ? `<p class="hint wldone ov"><span>you’re on the waitlist. you’ll hear back via email at <b>${esc(wlSent)}</b>.</span></p>` : ''}
  <div class="card wlpick" id="wlpick"${wlDone ? ' style="visibility:hidden" aria-hidden="true"' : ''}>
    <div class="atw"><span>@</span><input id="wun" placeholder="username" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="20" enterkeyhint="next" aria-label="username you'd like (optional)" value="${esc(d.un)}"></div>
    <div class="wlcol"><div class="wlhxs" id="wlhxs"><label class="atw wlhx" id="wlhxb"><span>#</span><span class="wlhxi"><input id="wlhx" placeholder="${wlPh()}" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="3" enterkeyhint="next" aria-label="color you'd like, 3 characters (optional)" value="${esc(d.hx)}"><i class="wlgh" id="wlgh" aria-hidden="true"></i></span></label></div><div class="wldots" id="wldots" role="group" aria-label="colors you could pick"></div></div>
  </div>
  <form class="card authf wlf" id="wlf" novalidate${wlDone ? ' style="visibility:hidden" aria-hidden="true"' : ''}>
    <input id="wem" class="field raw" type="email" inputmode="email" placeholder="email" autocomplete="email" autocapitalize="none" spellcheck="false" maxlength="120" enterkeyhint="next" aria-label="email" value="${esc(d.em)}">
    <div class="atw"><span>@</span><input id="wig" placeholder="instagram" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="31" enterkeyhint="next" aria-label="instagram" value="${esc(d.ig)}"></div>
    <textarea id="wmsg" class="field wmsg" placeholder="why are you interested?" maxlength="1000" aria-label="why are you interested">${esc(d.msg)}</textarea>
    <input id="whp" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
    <button class="primary wlsend${/^[0-9a-f]{3}$/.test(d.hx) ? ' own' : ''}" type="submit"${/^[0-9a-f]{3}$/.test(d.hx) ? ` style="${wlBtn(d.hx)}"` : ''}>send</button>
  </form></div><p class="wlfine" id="wlfine"${wlDone ? ' style="visibility:hidden"' : ''}>usernames and colors aren’t guaranteed.</p></div>`;
}
/* the username and color they'd like, both optional. the color row: the #hex box at its right, as wide as "#" and three characters with the box's own
   14px either side (measured: wlFit), and the rest of the row 5c color dots, as many as fit at the editor's 34px with at least its 9px between them. the dots are
   the easter egg's colors (eggCalm: muted, white reads on them, neighbors clearly apart) that nobody has (asked of the server once a visit). a dot under the
   pointer shows its three characters in the empty box in grey, as the vehicle editor shows a color's name; pressing it fills the box. the typed or picked color
   is the send button's, with its words and its 5c press by the color, as a person's own color is (setAccent) */
let wlPal = null, wlPalAsked = false;
const wlBtn = h => { const c = '#' + h, L = lumOf(hex6(c)); return `--bgt:${c};color:${L > .45 ? '#1c1b19' : '#ffffff'};--em:${csEm(c)}`; };
// the dots' colors are the house palette (HOUSE_PAL, also the easter egg's letters): the house colors joined with colors measured from a collection
// of favorite images (each picture's most common colors, greys left out, binned to three hex digits; a measured color within 12, cie lab distance, of one
// already in the list is left out), shuffled each visit. each belongs to one of seven families, and a row has one of every family when it has room for them
// (a phone's five: five different ones), the rest of the row random; no two like colors side by side (the same family, or within 4 steps over the three characters)
const HOUSE_PAL = {red: ['#c23', '#b34', '#c33', '#e55'], orange: ['#e83', '#a52', '#c84'], yellow: ['#eb3', '#ec7', '#ed4', '#ed8', '#ed9', '#eea'],
  green: ['#452', '#683', '#8b3', '#df8', '#ceb', '#394', '#485', '#7b6', '#cdc', '#294'], blue: ['#6ab', '#7cc', '#235', '#47a', '#48c', '#8ad', '#bcd'],
  pink: ['#eab', '#b67', '#d67', '#e69', '#a47', '#b6a'], brown: ['#422', '#a65', '#532', '#542', '#742', '#643', '#975', '#a74', '#b96', '#cb9', '#987']};
const wlFamOf = {};   // (a dot's color → its family)
function wlCands(){
  const out = []; for (const f in HOUSE_PAL) for (const h of HOUSE_PAL[f]) { out.push(h); wlFamOf[h] = f; }
  return out.sort(() => Math.random() - .5);
}
const wlSteps = (a, b) => [1, 2, 3].reduce((s, i) => s + Math.abs(parseInt(a[i], 16) - parseInt(b[i], 16)), 0), wlLike = (a, b) => wlFamOf[a] === wlFamOf[b] || wlSteps(a, b) <= 4;
const wlRows = {};   // (the row made for each number of dots, kept for the visit: a resize to the same width gets the same row)
function wlRow(n){
  if (wlRows[n]) return wlRows[n];
  const pal = wlPal || [], shuf = a => a.slice().sort(() => Math.random() - .5), fams = shuf([...new Set(pal.map(h => wlFamOf[h]))]), pick = [];
  for (const f of fams.slice(0, n)) pick.push(shuf(pal.filter(h => wlFamOf[h] === f))[0]);   // (one of each family, as many families as there's room for)
  for (const h of shuf(pal)) { if (pick.length >= n) break; if (!pick.some(x => wlSteps(x, h) <= 4)) pick.push(h); }   // (the rest random, none a near copy of one already in)
  // an order with no two like colors side by side: shuffled until one is found (a few tries at most for ten dots and seven families); if none, the one with the fewest
  let best = pick, bestBad = 1e9;
  for (let t = 0; t < 400 && bestBad; t++) { const o = shuf(pick), bad = o.slice(1).filter((h, i) => wlLike(h, o[i])).length; if (bad < bestBad) { best = o; bestBad = bad; } }
  return wlRows[n] = best;
}
function wlFit(over){   // (over: the color to show before it is in the box, a pasted six's three while it folds)
  const box = document.getElementById('wlhxb'), dots = document.getElementById('wldots'); if (!box || !dots) return;
  // the box: "#" in its own weight, then three of the widest hex character in the input's font, 14px in from each side as the box's own padding
  const cs = getComputedStyle(box.querySelector('input')), hs = getComputedStyle(box.querySelector('span')), cx = wlFit.c || (wlFit.c = document.createElement('canvas').getContext('2d'));
  const fnt = s => `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`, ls = s => parseFloat(s.letterSpacing) || 0;
  cx.font = fnt(cs); const ch = Math.max(...'0123456789abcdef'.split('').map(c => cx.measureText(c).width)) + ls(cs);
  cx.font = fnt(hs); const hw = cx.measureText('#').width + ls(hs);
  const bw = Math.ceil(14 + hw + 2 + 3 * ch + 14) + 'px', slot = document.getElementById('wlhxs'), un = document.getElementById('wun');
  if (!box.querySelector('.hxm')) box.style.width = bw;   // (not while a pasted six is folding: the box is open for it)
  if (slot) { slot.style.width = bw; slot.style.height = un.parentElement.getBoundingClientRect().height + 'px'; }   // (the box sits in a slot its own size, so opening up for a pasted six goes over the dots, not pushing them)
  // the dots: as many as the rest of the row holds at 34px, 9px apart at the least, 12px clear of the box (the gap between bubbles), spread to fill it from the box to the card's edge
  const D = 34, G = 9, W = dots.getBoundingClientRect().width, n = Math.max(0, Math.floor((W + G) / (D + G)));
  const cur = over || (document.getElementById('wlhx') || {}).value || '', want = wlRow(n).slice();
  // a color typed in the box that isn't one of the dots takes the first dot's place (beside the box), ringed as a picked dot is; emptied, that dot's own color comes back
  if (/^[0-9a-f]{3}$/.test(cur) && want.length && !want.includes('#' + cur)) want[0] = '#' + cur;
  if (dots.dataset.k === want.join() + '|' + cur) return; dots.dataset.k = want.join() + '|' + cur;
  dots.style.gap = n > 1 ? ((W - n * D) / (n - 1)) + 'px' : '';   // (a set gap, not space-between: the box opening up for a pasted six covers the last dot instead of squeezing them all)
  const have = [...dots.children];
  if (have.length === want.length) { have.forEach((x, i) => { const h = want[i]; x.dataset.h = h.slice(1); x.style.background = h; x.style.setProperty('--em', csEm(h)); x.setAttribute('aria-label', h); x.classList.toggle('on', h.slice(1) === cur); }); return; }   // (the same dots, changed in place: a color changing fades)
  dots.innerHTML = want.map(h => `<button type="button" class="cs${h.slice(1) === cur ? ' on' : ''}" data-h="${h.slice(1)}" style="background:${h};--em:${csEm(h)}" aria-label="${h}"></button>`).join('');
}
async function wlColors(){
  if (!wlPal) wlPal = wlCands();
  if (wlPalAsked) return; wlPalAsked = true;
  const j = await api('waitlist/colors', {c: wlPal}).catch(() => null);
  // the dots already showing stay where they are: only one whose color turned out to be taken is swapped, for a free color of its own family (else any free one
  // not like its neighbors). the whole row was drawn again from the answer, so on a slow connection every dot changed a second after it appeared
  if (j && j.ok && Array.isArray(j.free)) { const free = j.free.filter(h => wlPal.includes(h));
    for (const k in wlRows) { const row = wlRows[k];
      row.forEach((h, i) => { if (free.includes(h)) return; const open = free.filter(x => !row.includes(x)).sort(() => Math.random() - .5);
        const near = x => [row[i - 1], row[i + 1]].some(y => y && y !== h && wlLike(x, y)), nx = open.find(x => wlFamOf[x] === wlFamOf[h] && !near(x)) || open.find(x => !near(x)) || open[0];
        if (nx) row[i] = nx; else row.splice(i, 1, null); });
      wlRows[k] = row.filter(Boolean); }
    wlPal = free; if (view === 'waitlist') wlFit(); }
  else wlPalAsked = false;   // (not reached: the dots stay as picked, and the server checks the color itself on send)
}
function wlMorph(six){   // a pasted 6-character hex folds to its three, as the profile's color box does (hexMorph): the box opens up for the six, then closes back
  const inp = document.getElementById('wlhx'), box = document.getElementById('wlhxb'); if (!inp || !box) return;
  inp.classList.remove('dnh'); box.classList.remove('bad');
  // a curtain: the box opens far enough to cover the first dot and its ring (4px) whole, the dot changes to the new color while it is hidden (once the box
  // is fully open, its .25s), and the box closing shows it already changed
  const d0 = main.querySelector('#wldots .cs'), min = d0 ? d0.getBoundingClientRect().right + 4 - box.getBoundingClientRect().left : 0;
  // the send button changes at that same moment, fading from its color to the new one over its own .25s (to the three the six fold to, so it changes once)
  hexMorph(inp, six, {box, w: box.style.width, pad: 14, min, ease: true, start: s => {
      setTimeout(() => { const ds = main.querySelectorAll('#wldots .cs'); ds.forEach(x => x.style.transition = 'none'); wlFit(hexTo3(s)); void (ds[0] && ds[0].offsetWidth); ds.forEach(x => x.style.transition = '');
        const b = main.querySelector('.wlsend'); if (b) { b.classList.add('own'); b.setAttribute('style', wlBtn(hexTo3(s))); } }, 250); },
    done: three => { inp.value = three; wlHex(three); }});
}
function wlHex(v){   // the box's value: the dots' ring and the send button's color follow it
  wlDraft.hx = v; const b = main.querySelector('.wlsend'), ok = /^[0-9a-f]{3}$/.test(v);
  if (b) { b.classList.toggle('own', ok); if (ok) b.setAttribute('style', wlBtn(v)); else b.removeAttribute('style'); }
  wlFit();   // (the dots' ring, and the typed color's dot)
}
// the box's placeholder is the send button's own color with no color picked: abc (#abc), 123 in dark mode (#123)
const wlDarkQ = matchMedia('(prefers-color-scheme: dark)'), wlPh = () => darkTheme() ? '123' : 'abc';
wlDarkQ.addEventListener('change', () => { const i = document.getElementById('wlhx'); if (i) i.placeholder = wlPh(); });
function wlBind(){
  const dots = document.getElementById('wldots'), inp = document.getElementById('wlhx'), gh = document.getElementById('wlgh'); if (!dots || !inp) return;
  wlColors(); wlFit();
  dots.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const x = e.target.closest('.cs'); if (!x || inp.value) return; gh.textContent = x.dataset.h; inp.classList.add('dnh'); });
  // a hovered dot's three stay in the box until another dot is hovered (the gaps between dots change nothing), and go once the pointer leaves the row of dots
  dots.addEventListener('pointerleave', () => inp.classList.remove('dnh'));
  dots.addEventListener('mousedown', e => { if (e.target.closest('.cs')) e.preventDefault(); });   // (pressing a dot leaves the cursor where it is: going from dot to dot, the box keeps its focus and its 5c instead of losing it each press)
  dots.addEventListener('click', e => { const x = e.target.closest('.cs'); if (!x) return;
    inp.classList.remove('dnh'); if (!inp.value || inp.classList.contains('dnfresh')) { inp.classList.add('dnfresh'); inp.getBoundingClientRect(); requestAnimationFrame(() => requestAnimationFrame(() => inp.classList.remove('dnfresh'))); }
    inp.value = x.dataset.h; inp.closest('.atw').classList.remove('bad'); wlHex(inp.value);
    if (DESK()) { inp.focus({preventScroll: true}); inp.setSelectionRange(3, 3); } });
}
addEventListener('resize', () => { if (view === 'waitlist') wlFit(); });
// a press anywhere in an "@" or "#" box but its words (the @, the #, the padding) puts the cursor in the box at the end, and selects nothing: a double
// press on the # had selected it and left the box without the cursor
document.addEventListener('mousedown', e => {
  const a = e.target.closest && e.target.closest('.atw'); if (!a || e.button || e.target.tagName === 'INPUT') return;
  const i = a.querySelector('input'); if (!i || i.disabled) return;
  e.preventDefault(); i.focus({preventScroll: true}); try { const n = i.value.length; i.setSelectionRange(n, n); } catch (x) {}
});
// nothing is spelled out when a box is empty or wrong: the box (or boxes) gets the red outline, which clears as soon as it's typed in.
// only what no box can show (no connection, sent a moment ago) is said, in a toast
async function waitlistSend(){
  const g = id => document.getElementById(id), btn = main.querySelector('#wlf .wlsend');
  const box = {em: g('wem'), ig: g('wig').parentElement, un: g('wun').parentElement, hx: g('wlhxb'), msg: g('wmsg')}, inner = {ig: 'wig', un: 'wun', hx: 'wlhx'}, mark = bad => { for (const k in box) box[k].classList.toggle('bad', bad.includes(k)); if (bad.length) (inner[bad[0]] ? g(inner[bad[0]]) : box[bad[0]]).focus(); };
  const email = g('wem').value.trim().toLowerCase(), ig = g('wig').value.trim().toLowerCase().replace(/^@+/, ''), msg = g('wmsg').value.trim(), name = g('wun').value.trim(), hx = g('wlhx').value.trim();
  const bad = [];
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) bad.push('em');
  if (!/^[a-z0-9._]{1,30}$/.test(ig)) bad.push('ig');
  if (name && !/^[a-z0-9]{3,20}$/.test(name)) bad.push('un');   // (both optional: a name, if given, as sign up takes one; a color three characters)
  if (hx && !/^[0-9a-f]{3}$/.test(hx)) bad.push('hx');
  if (msg.length < 2) bad.push('msg');
  mark(bad); if (bad.length) return;
  btn.disabled = true; btn.textContent = 'sending…';
  const j = await api('waitlist', {ig, email, msg, name, color: hx ? '#' + hx : '', website: g('whp').value}).catch(() => ({ok: false, error: NO_REACH}));
  if (!j.ok) {
    btn.disabled = false; btn.textContent = 'send';
    const e = j.error || '', sb = /instagram/.test(e) ? ['ig'] : /email/.test(e) ? ['em'] : /message/.test(e) ? ['msg'] : /username/.test(e) ? ['un'] : /color|^#/.test(e) ? ['hx'] : [];   // (the server turned a box down)
    if (sb.length) mark(sb);
    if (!sb.length || j.status === 409) toast(e || 'didn’t send, try again');   // (taken: the outline can't say that on its own)
    if (j.status === 409 && sb[0] === 'hx' && wlPal) { wlPal = wlPal.filter(h => h !== '#' + hx); for (const k in wlRows) delete wlRows[k]; wlFit(); }
    return;
  }
  // sent: back to sign up, where the pill's place now says so
  // the form fades out and the words fade in where it was (nothing around it moves), they stay a moment, then the whole page fades out and sign up fades in
  wlSent = email; Object.assign(wlDraft, {ig: '', em: '', msg: '', un: '', hx: ''});
  const fade = (el, a, b, ms) => el && el.animate ? el.animate([{opacity: a}, {opacity: b}], {duration: ms, easing: EASE, fill: 'both'}).finished.catch(() => {}) : Promise.resolve();
  await Promise.all([fade(g('wlf'), 1, 0, 350), fade(g('wlpick'), 1, 0, 350)]);
  if (view !== 'waitlist') return;
  wlDone = true; render(); const msgEl = main.querySelector('.wldone'); fade(msgEl, 0, 1, 450);
  setTimeout(async () => {
    if (view !== 'waitlist' || !wlDone) return;
    await fade(main.querySelector('.authc'), 1, 0, 450);
    if (view !== 'waitlist' || !wlDone) return;
    view = 'signup'; render(); scrollTo(0, 0); fade(main.querySelector('.authc'), 0, 1, 600);
  }, 6000);
}
// the password eye keeps the cursor in the box: computers never leave it, phones get it put straight back
document.addEventListener('pointerdown', e => { const b = e.target.closest && e.target.closest('.pweye'); if (b) b.dataset.f = document.activeElement === b.parentElement.querySelector('input') ? '1' : ''; }, true);
document.addEventListener('mousedown', e => { if (e.target.closest && e.target.closest('.pweye')) e.preventDefault(); }, true);
// an empty or wrong box gets the red outline and no message (it clears once the box is typed in). what an outline can't say on its own
// (that username is taken, this invite is full, slow down) keeps its line of text, with the box it's about outlined too
// the line of text between the password box and the button (that username is taken, this invite is full…) sits exactly in the middle
// of that white space: as far from the box above to the top of its letters as from the bottom of its letters to the button below.
// measured from the words' own ink (how tall these letters really are, and how far any of them hang below the line), nothing assumed
// on a computer, log in / sign up / join waitlist open with the cursor in their first box (invite code, email, username) so a paste or typing can start right away. once per
// visit to the screen: a redraw while you're there never moves the cursor. phones stay as they are (a focused box would open the keyboard)
let afKey = '', wlOpen = false;   // (wlOpen: the join waitlist pill has been pointed at on this visit to sign up, so it stays out)
document.addEventListener('mouseover', e => { if (wlOpen || !e.target.closest) return; const pl = e.target.closest('.wlpill'); if (pl) { wlOpen = true; pl.parentNode.classList.add('open'); } }, {passive: true});
function authFocus(){
  if (!(view === 'login' || view === 'signup' || view === 'waitlist')) { afKey = ''; return; }
  const k = view + '|' + inviteParam; if (afKey === k) return; afKey = k; wlOpen = false; if (view === 'signup') invPlay(); { const sl = document.querySelector('.wlslot'); if (sl) sl.classList.remove('open'); }
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const f = view === 'waitlist' ? document.getElementById('wem') : view === 'signup' && document.querySelector('#ac.pin') ? document.getElementById('ac') : document.getElementById('au');
  if (f) f.focus({preventScroll: true});
}
function centerAerr(){
  const er = document.getElementById('aerr'); if (!er) return;
  er.style.top = '';
  const txt = er.textContent, above = document.getElementById('ap'), below = er.nextElementSibling;   // (the password box itself: its wrapper also holds the 12px under it)
  if (!txt || !above || !below) return;
  const cs = getComputedStyle(er), cx = document.createElement('canvas').getContext('2d');
  cx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const m = cx.measureText(txt);
  // where the first and last lines' baselines are: a zero-size mark at each end of the words
  const mk = () => { const i = document.createElement('i'); i.style.cssText = 'display:inline-block;width:0;height:0'; return i; }, a = mk(), b = mk();
  er.prepend(a); er.append(b);
  const inkTop = a.getBoundingClientRect().bottom - m.actualBoundingBoxAscent, inkBot = b.getBoundingClientRect().bottom + m.actualBoundingBoxDescent;
  a.remove(); b.remove();
  const gapAbove = inkTop - above.getBoundingClientRect().bottom, gapBelow = below.getBoundingClientRect().top - inkBot;
  er.style.top = (gapBelow - gapAbove) / 2 + 'px';
}
// show a message there (or, with nothing to say, put it away): the card slides open to make room and the words fade in; slides shut
// and they fade out. where the words sit is measured in their final place first, so they don't move while the card opens
function setAerr(text){
  const er = document.getElementById('aerr'); if (!er) return;
  const cur = er.getBoundingClientRect().height;
  if (text) {
    er.textContent = text;
    er.style.transition = 'none'; er.classList.add('on'); er.style.height = 'auto';
    centerAerr();
    const h = er.getBoundingClientRect().height;
    if (!cur) er.classList.remove('on');
    er.style.height = cur + 'px'; er.getBoundingClientRect(); er.style.transition = '';
    er.classList.add('on'); er.style.height = h + 'px';
    afterTrans(er, 'height', () => { if (er.classList.contains('on')) er.style.height = ''; });
  } else if (er.classList.contains('on')) {
    er.style.height = cur + 'px'; er.getBoundingClientRect();
    er.classList.remove('on'); er.style.height = '0px';
    afterTrans(er, 'height', () => { if (!er.classList.contains('on')) { er.textContent = ''; er.style.height = ''; } });
  }
}
async function doAuth(){
  const up = view === 'signup', g = id => document.getElementById(id), btn = main.querySelector('#authf .primary');
  const body = {username: g('au').value.trim().toLowerCase()}, pw = g('ap').value;   // (the password itself goes to the server only as the stretched value, pwX: see below)
  if (up) body.code = g('ac').value.trim();
  const box = {ac: up ? g('ac').closest('.invrow') : null, au: g('au').parentElement, ap: g('ap')};
  const mark = bad => { for (const k in box) if (box[k]) box[k].classList.toggle('bad', bad.includes(k)); const f = bad[0] && g(bad[0]); if (f && f.type !== 'hidden') f.focus(); };
  const bad = [];
  if (up && !body.code) bad.push('ac');
  const held = (invInfo && invInfo.name) || invHeld;   // (a name the invite holds may be shorter than 3)
  if (up ? !(/^[a-z0-9]{3,20}$/.test(body.username) || (held && held === body.username && /^[a-z0-9]{1,20}$/.test(body.username))) : !body.username) bad.push('au');
  if (up ? pw.length < 8 : !pw) bad.push('ap');
  // a name of one or two letters, or with other characters, says why: the outline alone can't tell a short name from a wrong one
  mark(bad); if (bad.length) { setAerr(up && bad.includes('au') && body.username ? (held && held !== body.username ? `this invite is for @${held}` : 'usernames are 3–20 lowercase letters and numbers') : ''); return; }
  btn.disabled = true; btn.textContent = up ? 'creating…' : 'logging in…';
  if (outOwed() && !outP) outSend();   // (a log out this device still owes the server goes before the sign in)
  if (outP) await outP;   // (a log out is still finishing behind the page: it mustn't land on top of this sign in)
  // the password is stretched here first (pwX, a moment on a phone). an account still on the first hash version answers "need: raw" once, and gets the password itself with it
  let j;
  try { body.px = await pwX(pw, body.username); } catch (e) { btn.disabled = false; btn.textContent = up ? 'create account' : 'log in'; toast('couldn’t lock your password on this device'); return; }
  j = await api(up ? 'signup' : 'login', body).catch(() => ({ok: false, error: NO_REACH}));
  if (!up && j.need === 'raw') j = await api('login', {...body, password: pw}).catch(() => ({ok: false, error: NO_REACH}));
  if (!j.ok) {
    btn.disabled = false; btn.textContent = up ? 'create account' : 'log in';
    const e = j.error || 'something went wrong';
    const only = /^wrong username or password/.test(e) ? ['au', 'ap'] : /^passwords need/.test(e) ? ['ap'] : null;   // (said by the outline alone)
    setAerr(only ? '' : e); mark(only || (/username/.test(e) ? ['au'] : /invite|code/.test(e) ? ['ac'] : []));
    return;
  }
  inviteParam = ''; if (location.search) history.replaceState(null, '', location.pathname);
  outSet(false);   // (signed in: this sign-in's cookie has taken the old one's place, so nothing is owed)
  setMe(j.user); gQuick = false; sortOpen = false; gWaitStart();   // (signed in or up just now: the whole intro, welcome first) (and the garage's sort row shut: one left open when the last person logged out was showing from the first moment of the intro)
  if (up) S.g = {user: ME.username, vehicles: []};   // (a new account's garage is empty: its intro starts at once)
  view = 'garage'; render(); scrollTo(0, 0);
  cryAfterAuth(pw); flushG(); if (typeof signedInExtra === 'function') signedInExtra(false);
}
// sign up's invite box: a pasted invite link becomes just its code (this was the page's one inline handler; the site's content-security-policy allows none)
document.addEventListener('input', e => { if (e.target && e.target.id === 'ac') { const m = e.target.value.match(/[?&]invite=([a-z0-9]+)/i); if (m) e.target.value = m[1]; } }, true);
