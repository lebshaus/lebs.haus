/* ---------- account ---------- */
let ME = S.meta.me || null;   // {username, role, color, private, hide_prices}
const isAdmin = () => !!(ME && ME.role === 'admin');
// the page is shown in a frame on another site (another site's page around it): a sign-in made here tells the server, which marks its cookie for that site alone
// (02-sessions-and-limits.js). a frame on this site's own pages isn't another site
const FRAMED = (() => { try { return window.top !== window && window.top.location.origin !== location.origin; } catch (e) { return true; } })();
async function api(path, body){
  const res = await fetch('/api/' + path, body === undefined ? {credentials: 'same-origin', cache: 'no-store'}
    : {method: 'POST', credentials: 'same-origin', headers: Object.assign({'Content-Type': 'application/json'}, FRAMED ? {'x-framed': '1'} : {}), body: JSON.stringify(body)});
  let j; try { j = await res.json(); } catch (e) { j = {ok: false, error: 'the server sent something odd (' + res.status + ')'}; }
  j.status = res.status;
  return j;
}
var gFresh = false;   // the garage has come back from the server (or couldn't be reached) since this page loaded or this account signed in
var gHold = false;   // signed in a moment ago and the garage isn't loaded yet
var outP = null;   // a log out the server hasn't answered yet: a sign in waits for it
// a log out the server never heard (no connection when it was pressed): the sign-in cookie is the browser's, a page can't take it away, and the next load with a
// connection was signed in again. the device now remembers that it owes the server a log out (OUT_KEY: kept outside the saved copy, which a log out empties) and sends it
// before the old sign-in can be used again: when the connection comes back, first thing at the next load, and before a new sign in. a new sign in clears it (its cookie
// takes the old one's place)
const OUT_KEY = KEY + '.out';
const outOwed = () => { try { return localStorage.getItem(OUT_KEY) === '1'; } catch (e) { return false; } };
const outSet = on => { try { if (on) localStorage.setItem(OUT_KEY, '1'); else localStorage.removeItem(OUT_KEY); } catch (e) {} };
// tells the server; true once it has answered. a sign in started meanwhile waits for it (outP): the answer's "logged out" cookie mustn't land on top of the new sign-in
function outSend(){ const p = outP = api('logout', {}).then(j => { if (j && j.ok) outSet(false); return !!(j && j.ok); }).catch(() => false).then(r => { if (outP === p) outP = null; return r; }); return p; }
addEventListener('online', () => { if (outOwed() && !ME && !outP) outSend(); });
var gWait = false;   // signed in with a password a moment ago: the browser may be asking to save it, over the page (gWaitStart)
var gIntroAt = 0, gIntroOver = false, gIntroT = null;   // the empty garage's intro: when it began, whether it has played (13-garage-page.js)
function setMe(u){
  const was = ME && ME.username;
  if ((u && u.username) !== was) myHex = false;   // (a new person signed in, or signed out: the hex starts hidden. the home page's sample dot shares the same switch, so a hex shown there stayed shown after signing up)
  // only /api/me carries the admin's waitlist count; other answers (garage, profile) keep the one already here
  if (u && ME && u.username === ME.username && u.waitlist_new === undefined && ME.waitlist_new !== undefined) u = Object.assign({}, u, {waitlist_new: ME.waitlist_new});
  if (u && ME && u.username === ME.username && u.invite === undefined && ME.invite !== undefined) u = Object.assign({}, u, {invite: ME.invite});   // (only /api/me carries the invite code)
  ME = u || null; S.meta.me = ME;
  try { cryRefit(); } catch (e) {}   // (the account's key changed elsewhere: the one this page holds is checked against it, see 08-locked-fields.js)
  if (ME) {
    if (S.meta.owner && S.meta.owner !== ME.username) S = {v: 1, meta: {me: ME}};   // someone else's data on this device
    S.meta.owner = ME.username;
    vClear(ME.username);   // (and the changes still waiting for anyone else, with it: the server says this browser is this account's now)
  }
  if ((ME && ME.username) !== was) { S.g = null; gHold = !!ME; gFresh = false; gHeld = 0; gHoldAt = 0; gIntroAt = 0; gIntroOver = false; clearTimeout(gIntroT); }   // (just signed in: the garage page stays blank until its vehicles are here, see garageHTML. a different account is a new visit: its intro plays even if one played on this page before)
  persist();
}
// the app's accent (switches, buttons, the selected tab…) is your own color once you're logged in.
// too light or too dark to see against the background? it's shifted lighter or darker (same hue) just enough
// to stand out; pure white / black become the lightest / darkest grey that works. your dot keeps the exact color.
const lumOf = h => { const l = [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * l[0] + .7152 * l[1] + .0722 * l[2]; };
// a white (or nearly white) paint bar would melt into the white card, so it gets a hairline on its right edge
const paleP = c => { const h = hex6(c); return !!h && lumOf(h) > .9; };
// [estimate] (a program's pill has black letters on a light color and white on a darker one. a color is light from .4: a pick, just over the lightest orange of the
// paint list (signal orange, .394), so every orange and the greens as dark as rs green have white letters. it was .35 for every color, where three oranges and rs green fell a
// hair on the black side. a grey or a beige keeps .35, white letters being weak on one: a color with under .15 between its strongest and weakest channel, a pick in the gap
// the paint list has there, its greys and beiges of that lightness all under .12 and its colors all .2 and over)
const pillLight = h => { const L = lumOf(h), c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255); return L >= .4 || (L >= .35 && Math.max(...c) - Math.min(...c) < .15); };
// (the card's paint bar gets its hairline from a lighter grey down: any paint lighter than the site's own light grey, --fill #edecea. a very pale white, #f2f2f0, was just under paleP's line and its bar all but vanished into the card)
const paleBar = c => { const h = hex6(c); return !!h && lumOf(h) > lumOf('#edecea'); };
// a web address or phone number as the server will take it (src/server/03-dealers.js: urlOk, phoneOk), so a box can be outlined before it is sent and dropped
const webOk = v => { const t = String(v || '').trim().slice(0, 300); try { const x = new URL(/^https?:\/\//i.test(t) ? t : 'https://' + t); return /^https?:$/.test(x.protocol) && x.hostname.includes('.') && !/\s/.test(t); } catch (e) { return false; } };
const telOk = v => /^[0-9+().\- ]{7,24}$/.test(String(v || '').trim());
const contrast = (a, b) => { const x = lumOf(a), y = lumOf(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
function toHsl(h){
  let [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let hh = 0, s = 0; if (d) { s = d / (1 - Math.abs(2 * l - 1)); hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh *= 60; if (hh < 0) hh += 360; }
  return [hh, s * 100, l * 100];
}
const darkTheme = () => window.THEME ? window.THEME === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;   // ?light / ?dark links
function readableAccent(c){
  const dark = darkTheme(), backs = dark ? ['#121211', '#1c1b19'] : [siteBg(), '#ffffff'];
  const ok = x => backs.every(bg => contrast(x, bg) >= 3);
  if (ok(c)) return c;
  let [h, s, l] = toHsl(c);
  for (let i = 0; i < 100; i++) { l += dark ? 1 : -1; if (l < 0 || l > 100) break; const x = hslHex(h, s, l); if (ok(x)) return x; }
  return dark ? '#9a958c' : '#7a756c';
}
// accents in your color: off (ME.plain) keeps the site in its default accents. not offered yet (ACC_OPT): a bright color already gets a readable, darker accent (readableAccent),
// and if it's offered later it should sit somewhere quieter than a row under "your color". while it's off, a saved plain is ignored, so no one is left without their color
const ACC_OPT = false;
// WIDE_OPT: the extended width is hidden from both dealer and user accounts for now, to be offered again later:
// off, the row isn't in the profile and a saved setting is ignored, so every account is at the usual width; the setting itself is kept for when it comes back
const WIDE_OPT = false;
// (on again: a dealer can list work done on a car, a service, as its items)
// DLR_ITEMS: off, a dealer account has no items: no "+ add item" on its cars and no "hide items" switch (or "items" in the privacy notes) in its
// profile. one switch for both, so they come back together
const DLR_ITEMS = true, itemsOn = () => DLR_ITEMS || !(ME && ME.kind === 'dealer');
// "extended" page width on a computer, a profile setting (ME.wide): as wide as the longest color name in the pickers' lists needs to sit on one
// line. measured here, in the page's own font, once its fonts are in: every name in the named paints (PTS) and the interiors' (INT_PTS), in a list row's own type
// at its heaviest (650, the picked name's in the side card), plus the row's padding, gap and 16px dot and the list's 1px borders. the editor's picker gives the list
// (w - 79) / 2 of its w until the square reaches its most (318), then the rest (twoUp); and the page is 82px wider than the picker inside a car's card (measured:
// 592 to 510; the add card's is 64). the default stays 592 (560px cards)
let WIDE_W = 0;
function wideW(){
  if (WIDE_W) return WIDE_W;
  const b = document.createElement('button'); b.className = 'ptsopt'; b.style.cssText = 'position:absolute;left:-9999px;top:0;width:auto;visibility:hidden;font-weight:650';
  const sp = document.createElement('span'); sp.style.whiteSpace = 'nowrap'; b.append(sp); document.body.append(b);
  let mx = 0; for (const [n] of [...PTS, ...INT_PTS]) { sp.textContent = n; mx = Math.max(mx, sp.getBoundingClientRect().width); }
  const cs = getComputedStyle(b), row = mx + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + 16 + (parseFloat(cs.columnGap) || 0) + 2; b.remove();
  let w = 2 * row + 79; if ((w - 79) / 2 > 318) w = row + 318 + 79;
  return Math.ceil(w + 82);
}
function applyWide(){
  const de = document.documentElement, on = WIDE_OPT && !!(ME && ME.wide); de.classList.toggle('wide', on);
  if (on) de.style.setProperty('--widew', wideW() + 'px');
}
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { WIDE_W = 0; if (ME && ME.wide) applyWide(); });   // (measured again once the fonts are in)
function applyAccent(){
  applyWide();
  const st = document.documentElement.style, raw = ME && !(ACC_OPT && ME.plain) && hex6(ME.color);   // (plain: they turned "accents in your color" off; the site keeps its default accents, #025 / dark #abc. their dot stays their color)
  if (!raw) { ['--accent', '--accent-ink', '--soft', '--accent-em'].forEach(k => st.removeProperty(k)); return; }
  const c = readableAccent(raw);
  st.setProperty('--accent', c);
  st.setProperty('--accent-em', (.1 + .2 * (1 - lumOf(c))).toFixed(3));   // (its 5c press strength, the dots' rule)
  st.setProperty('--accent-ink', lumOf(c) > .45 ? '#1c1b19' : '#ffffff');   // text on top of your color stays readable
  st.setProperty('--soft', 'color-mix(in srgb, ' + c + ' 16%, var(--card))');
}
try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyAccent); } catch (e) {}
// verified badge: a #abc circle with a white check, right after the name (admin gives it to garages vouched for as real)
const VBADGE = '<svg class="vbadge" viewBox="0 0 20 20" role="img" aria-label="verified"><circle cx="10" cy="10" r="10" fill="#abc"/><path d="M5.8 10.3l2.8 2.8 5.6-5.8" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
// sample badge: a #abc pill that says "sample", in the verified badge's place and never beside it (a sample isn't vouched for). the admin gives it to a garage made
// to show someone what theirs could look like, so nobody takes it for that person's or dealer's own
const SBADGE = '<span class="ptsp sbadge"><b>sample</b></span>';
const vb = u => u && u.sample ? SBADGE : u && u.verified ? VBADGE : '';
// @abc's dot is a triangle (a triangle's sides are a, b and c, same as the wordmark's #abc roof); everyone else's is a circle
const TRI_NAMES = ['abc'];
const SQ_NAMES = ['123', '025'];   // ...and @123 and @025 get a square
const dot = (c, cls, name) => `<i class="pdot ${cls || ''}${TRI_NAMES.includes(String(name || '').toLowerCase()) ? ' tri' : SQ_NAMES.includes(String(name || '').toLowerCase()) ? ' sq' : ''}" style="background:${esc(c || 'var(--line)')}"></i>`;
const hex6 = c => { const m = String(c || '').match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i); if (!m) return ''; const h = m[1]; return '#' + (h.length === 3 ? h.split('').map(x => x + x).join('') : h).toLowerCase(); };
const snap = c => { const h = hex6(c); return h ? '#' + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) / 17).toString(16)).join('') : ''; };
// an id: its kind's letter, the time in base 36, four random characters. a csv import makes a thousand within a millisecond or two, where the four characters
// alone came out the same twice often enough to matter (the second car took the first one's place, with both cars' items). one this page has already made is drawn again
const ID_MADE = new Set();
const newId = p => { for (;;) { const id = p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6).padEnd(4, '0'); if (!ID_MADE.has(id)) { ID_MADE.add(id); return id; } } };
const typingInMain = () => { const a = document.activeElement; return a && main.contains(a) && /^(INPUT|TEXTAREA)$/.test(a.tagName); };

