function userHTML(){
  if (!uView || uView.pending) return '';   // opened from lebs.haus/@name: blank until their garage arrives
  const p = uView.p, back = uFrom === 'admin' && isAdmin() ? `<button class="backrow back" data-view="admin"><span></span>admin</button>`
    : `<button class="backrow back" data-view="search"><span></span>search</button>`;
  const c = p ? p.color : uView.color;
  // tap their dot: their exact 3-digit color fades in right after the name (@name#025), in that color as is. tap again to hide
  const hx = c ? `<span class="uhex ${uView.hex ? 'show' : ''}" style="color:${esc(c)}">${esc(c)}</span>` : '';
  const head = `${back}<header class="top who ${uView.hex ? 'hexon' : ''}">${c ? `<button class="udot" data-act="uhex" aria-label="show their color">${dot(c, 'big', p && p.username)}</button>` : '<i class="pdot big ghost"></i>'}<h1 class="ttl">@${esc(p ? p.username : uView.name)}${vb(p)}${hx}</h1>${p && p.dealer && p.dealer.site ? `<a class="apill dpill" href="${esc(p.dealer.site)}"${dpillStyle(p.dealer.color)} target="_blank" rel="noopener">${esc(p.dealer.label)}</a>` : ''}</header>`;
  if (!p) return head + `<p class="empty">${esc(uView.err || '')}</p>`;
  const fade = 'og';
  if (p.private) return head + `<div class="${fade}"><p class="empty">this garage is private.</p></div>`;
  dlrPlaces = (p.dealer && p.dealer.places) || [];
  const dl = p.dealer, keep = v => !dl || !uFilt || v.state === uFilt, srt = l => dl && uSort ? sortList(l, uSort) : l;
  const dlMax = dl ? (p.vehicles || []).filter(x => !normVeh(x).sold).length : 0;   // (every car they have for sale, whatever the filter: the count's widest number)
  const all = sortVeh((p.vehicles || []).map(x => normVeh(x))).filter(keep), vs = srt(all.filter(v => !v.sold)), sold = srt(all.filter(v => v.sold));   // sold ones only come back when they've turned 'hide sold vehicles' off
  // (the admin alone: a dealer's listings that aren't shown yet, and what each still needs. the server only sends them to the admin)
  const skipHTML = dl && Array.isArray(p.skipped) && p.skipped.length ? `<h2 class="sechead">not shown (only you see this)</h2>${p.skipped.map(x => { const v = normVeh(x); openVeh['u:' + v.id] = true; return vehCard(v, {k: 'u:', hide: p.hide_prices, noItems: p.hide_items, site: SITE_PROFILES.includes(p.username), noBuy: NO_BUY.includes(p.username), places: dl && p.edit_places && isAdmin() && (dl.places || []).length > 1 ? dl.places : null, fix: x.why || []}); }).join('')}` : '';   // (each one its whole card, open, with what it has; its head or its "add ..." pill opens the editor at what's missing)
  // (the admin, on a dealer's page: a private extra's own button under the cards, see dealerAdminHTML)
  const moveHTML = typeof dealerAdminHTML === 'function' ? dealerAdminHTML(p, dl) : '';
  const soldHTML = sold.length ? `<h2 class="sechead soldh">sold</h2><div class="vlist soldlist">${sold.map(v => vehCard(v, {k: 'u:', hide: p.hide_prices, noItems: p.hide_items, site: SITE_PROFILES.includes(p.username), noBuy: NO_BUY.includes(p.username), places: dl && p.edit_places && isAdmin() && (dl.places || []).length > 1 ? dl.places : null})).join('')}</div>` : '';
  if (!vs.length) return head + `<div class="${fade}"><div class="gbar"><p class="gsum">${dl ? dlrCount(dl, 0, dlMax) : vehCount(p.username, 0)}</p>${dl ? dlrTools(dl, dlMax) : ''}</div>${dl ? dlrRows(dl) : ''}${soldHTML}${skipHTML}${moveHTML}</div>`;
  const tot = vs.reduce((t, v) => t + v.total, 0);
  return head + `<div class="${fade}"><div class="gbar"><p class="gsum">${dl ? dlrCount(dl, vs.length, dlMax) : vehCount(p.username, vs.length)}${p.hide_prices || !tot || dl ? '' : ' · ' + fmtP(tot) + ' all in'}</p>${dl ? dlrTools(dl, dlMax) : ''}</div>${dl ? dlrRows(dl) : ''}` + vs.map(v => vehCard(v, {k: 'u:', hide: p.hide_prices, noItems: p.hide_items, site: SITE_PROFILES.includes(p.username), noBuy: NO_BUY.includes(p.username), places: dl && p.edit_places && isAdmin() && (dl.places || []).length > 1 ? dl.places : null})).join('') + soldHTML + skipHTML + moveHTML + '</div>';
}
/* the first time someone's garage opens on a visit, its cards come in as a cascade, and your own garage's do on a load (gWaveNext).
   only the cards: "‹ search", the dot and name and "N vehicles" are there at once (all of it is in hand by then: someone's from the
   search result's tap, which starts their garage loading, yours from the server). the cards wait out of sight until their plate pictures are in
   (PW_MAX at most, the plate gate's own 4s), then come in UW_GAP apart, each over UW_IN, the ones below the screen with the last one showing; the plate
   gate sits that drawing out (waveOn), so the plates come in with their cards. opened again on the same visit, someone's garage shows at once */
const uSeen = new Set(), UW_GAP = 50, UW_IN = 500, PW_MAX = 4000;   // (50ms apart)   // (each card's fade is .5s (.4s in the version before, .2s earlier), .05 / .5 on every first load, the search's results too (styles.css); the sign in intro keeps its own slower timing: a softer fade, while the cards still go in quickly. still 50ms apart)
let waveOn = false, waveN = 0, waveAt = null, waveAnims = [];   // (waveAt: when the cascade that's running began, null while its plates are still loading. waveAnims: its animations, dropped when another takes over)
const waveCards = root => [...root.querySelectorAll('.vlist > *, .og > .card.veh, .og > .empty, .og > .sechead, .sechead.soldh, .addwrap')];   // (in page order)
// (`el`: the page was drawn again while a cascade was running (signed in, the account's own data arriving redraws it: the cards then just stood there, no cascade
// at all on a dealer's page opened by its link). the new cards pick the cascade up where it was, `el` ms in)
// (`byRow`: items that sit on one line (the same top) come in together, one step for the line, as the plates page's rows do)
function cardWave(items, el, byRow){
  waveAnims.forEach(a => a.cancel()); waveAnims = []; if (!el) waveAt = null;
  const n = ++waveN, nav = document.querySelector('nav'), bottom = innerHeight - (nav ? nav.getBoundingClientRect().height : 0);
  // (every card's place is read first, then the fades are set: one layout for the page. read and set card by card, each fade made the next read lay the page out
  // again, one layout per card, about 130ms for 370 cards on a fast computer)
  const tops = items.map(e => e.getBoundingClientRect().top);
  let k = 0, rowTop = null; const anims = items.map((e, i) => { const top = tops[i], on = top < bottom, same = byRow && on && rowTop !== null && Math.abs(top - rowTop) < 2, d = UW_GAP * (on ? (same ? k - 1 : k) : Math.max(0, k - 1)); if (on && !same) { k++; rowTop = top; }
    const a = e.animate([{opacity: 0}, {opacity: 1}], {duration: UW_IN, delay: d, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'backwards'}); a.pause(); return a; });
  waveAnims = anims;
  const go = () => { if (n !== waveN) return; anims.forEach(a => { a.play(); if (el) a.currentTime = el; }); if (!el) waveAt = performance.now(); setTimeout(() => { if (n === waveN) { waveOn = false; waveAt = null; } }, Math.max(0, UW_GAP * k + UW_IN - (el || 0))); };
  if (!items.length) { waveOn = false; return; }
  if (el) go(); else platesReady(main, PW_MAX).then(() => requestAnimationFrame(go));
}
function uWave(){ cardWave(waveCards(main)); }

// the admin, on a dealer's listing that isn't shown yet: the vehicle editor (a dealer's own, the sheet) opens on it with the cursor where the first missing thing goes
// (wheels: their picker opens). saving sends only what was changed there; the page is read again, and a listing that now has everything is up among the vehicles
function dlrFix(x){
  const v = normVeh(x), d0 = x.dealer || {}, lc = s => String(s || '').toLowerCase(), two = Array.isArray(d0.wheel) && Array.isArray(d0.wheel[0]);
  vehSheet(v, {dlr: {need: x.why || [], save: f => { const d = f.dealer || {}, out = {};
    if (d.wheel && !d.wheel[1]) d.wheel[1] = (EXT_COLORS.find(c => c[1] === lc(d.wheel[0])) || [])[0] || '';   // (a color picked from the dots goes by the dot's name)
    if (f.name !== x.name) out.name = f.name;
    if (lc(f.paint) !== lc(x.paint) || lc(f.paint_name) !== lc(x.paint_name)) { out.paint = f.paint; out.paint_name = f.paint_name || ''; }
    if (lc(f.interior) !== lc(x.interior) || lc(f.interior_name) !== lc(x.interior_name)) { out.interior = f.interior; out.interior_name = f.interior_name || ''; }
    if (lc(f.accent) !== lc(x.accent) || lc(f.accent_name) !== lc(x.accent_name)) { out.accent = f.accent; out.accent_name = f.accent_name || ''; }
    if ((f.price || null) !== (x.price || null)) out.price = f.price;
    if ((d.miles == null ? null : d.miles) !== (d0.miles == null ? null : d0.miles)) out.miles = d.miles;
    if (lc(d.transmission) !== lc(d0.transmission)) out.transmission = d.transmission;
    if (lc(d.brakes) !== lc(d0.brakes)) out.brakes = d.brakes;
    if (!(two && !d.wheel) && JSON.stringify(d.wheel || null) !== JSON.stringify(d0.wheel || null)) out.wheel = d.wheel;   // (a two-tone wheel has no picker here: left as it is unless one color is picked)
    if (!Object.keys(out).length) return;
    if (typeof dealerAdminSave === 'function') dealerAdminSave(x, out); }}});   // (a private extra keeps it; without one there is nowhere for it to go)
}

// a dealer's own color for their website pill, with the words in white or the logo's #123, whichever reads more clearly on it (the higher contrast)
// white words unless the color is too light for them: white's contrast under 3:1 (the least for text this bold, and for a control's parts) takes the logo's ink navy
const dpillStyle = c => { const h = hex6(c); if (!h) return ''; const L = lumOf(h), w = 1.05 / (L + .05); return ` style="background:${h};color:${w >= 3 ? '#fff' : '#123'};--em:${(.1 + .2 * (1 - L)).toFixed(3)}"`; };
