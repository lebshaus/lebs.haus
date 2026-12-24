// a color's name in the lists: a program's word as its pill, as the card has it
const hpNameHTML = (x, car) => { const [w, n] = progSplit(x[0], car.n); if (!w) return esc(x[0]); const h = hex6(x[1]), l = h ? pillLight(h) : true;
  return `<span class="hpnm"><span class="ptsp cxxp${l ? '' : ' lt'}" style="background:${esc(h || 'var(--fill)')};color:${l ? '#000' : '#fff'}"><b>${esc(w)}</b></span>${esc(n)}</span>`; };
// a home page color added with its picker's pill on: kept as "pts maritime blue", the way a car saves it (the name alone goes to the site's named colors)
const hpWord = (g, nm) => nm && g.flagOn && g.flagOn() ? g.flagWord() + ' ' + nm : nm;
function homepgHTML(){
  const cars = hpCars(), sel = Math.min(HP.sel, cars.length - 1), car = cars[sel], mine = new Set((car ? car.p : []).map(x => plateKey(x[0], x[1])));
  const cdot = (n, h) => `<i class="pdot" style="background:${esc(h || hpHex(n))}" title="${esc(n)}"></i>`;
  const plate = (st, l) => plateHTML({id: 'hp', sample: true, state: st, plate: sampleFor(l), plateStyle: l}, false);
  const strip = c => { const l = hpList(c); return c.c === 'pts' || !l.length ? '<small>any exterior color</small>' : `<span class="hc-dots">${l.slice(0, 14).map(x => cdot(x[0], x[1])).join('')}</span>${l.length > 14 ? `<small>+${l.length - 14}</small>` : ''}`; };
  // (under the selected vehicle, where the three columns are stacked: a chip that goes to its settings, which start under the whole list there)
  // the cars are the real garage card (vehCard), its paint the car's first color and its plate the first one given; tap one to select it, 'edit car' on the right changes it
  const mid = cars.map((c, i) => { const l = hpList(c), p0 = c.p[0];
    const il = Array.isArray(c.i) ? c.i : [];
    const v = {id: 'hp' + i, sample: true, name: hpName(c), paint: c.c === 'pts' || !l.length ? '' : l[0][1], paintName: (c.c === 'pts' ? 'any exterior color' : l.length > 1 ? l.length + ' colors' : l.length ? l[0][0] : ''), ...(il.length ? {interior: il[0][1], interiorName: il.length > 1 ? il.length + ' ' + intWord(hpName(c)) + 's' : intWord(hpName(c)) === 'seat' ? '1 seat' : il[0][0]} : {}), ...(Array.isArray(c.s) && c.s.length ? {accent: c.s[0][1], accentName: c.s[0][0], stripes: HC_TWO.test(c.n), accentDots: c.s.map(x => x[1])} : {}), plate: p0 ? sampleFor(p0[1]) : '', state: p0 ? p0[0] : '', plateStyle: p0 ? p0[1] : '', parts: []}; progCard(v);
    return `<div class="hpw ${i === sel ? 'sel' : ''}" data-act="hpsel" data-i="${i}" role="button" tabindex="0" aria-pressed="${i === sel}">${vehCard(v, {k: 'hp', still: true})}</div>${i === sel ? `<div class="hpjump"><button class="chip" data-act="hpjump">${esc(hpName(c))} settings</button></div>` : ''}`; }).join('') + `<div class="addwrap"><button class="addveh" data-act="hpnew"><span>${PLUS}add vehicle</span></button></div><p class="hint hpmid">press the selected vehicle again to rename it or delete it.</p>${hpMergeHTML()}`;
  const cl = car ? hpList(car) : [];
  // each color's percent pill: what's typed for it, or (as its hint) the share it comes to; the stripes' and interiors' the same
  const co = car && Array.isArray(car.c) && Array.isArray(car.o) && car.o.length === cl.length ? car.o : null, csh = car ? hcShares(cl.length, co) : null, cbad = !!co && hpBad(cl.length, co);
  const il = car && Array.isArray(car.i) ? car.i : [], io = Array.isArray(car && car.io) && car.io.length === il.length ? car.io : null, ish = hcShares(il.length, io), ibad = !!io && hpBad(il.length, io);
  const sl = car && Array.isArray(car.s) ? car.s : [], so = Array.isArray(car && car.so) && car.so.length === sl.length ? car.so : null, ssh = hpStripeShares(sl, so), sbad = !!so && hpStripeBad(sl, so);
  // accent and interior start folded, as "+ accent" and "+ interior" under the colors, so the plates are nearer: a car that has some, or one opened, shows its card
  const anyX = !!car && car.c === 'pts';   // ("any exterior color": the car's own list and its add a color are put away until "selected colors")
  const showS = !!car && (sl.length > 0 || !!HP.open.s), showI = !!car && (il.length > 0 || !!HP.open.i), iw = car ? intWord(hpName(car)) : 'interior';   // (iw: "seat" for a motorcycle)
  const right = car ? `<section class="card"><h2>${esc(hpName(car))} · slot</h2>
    <div class="arow">${HC_WHEN.map(([w, t]) => `<button class="chip ${car.w === w ? 'on' : ''}${t.length === 1 ? ' hcn' : ''}" data-act="hpwhen" data-w="${esc(w)}" aria-pressed="${car.w === w}">${t}</button>`).join('')}</div>
    <p class="hint">1 and 2: on the page when it opens.<br>3 · items: the card under them, with a price and items.<br>first in: the first to take a place after ten seconds.<br>rotation: the rest, in random order.<br>1, 2, 3 and first in are one vehicle each; an empty one is filled from rotation.</p>
  </section>
  <section class="card"><h2>${esc(hpName(car))} · colors</h2>
    ${anyX ? '' : `<p class="hint">${car.note ? esc(car.note) + '. ' : ''}tap a color to give it its own years, or a name of its own on the card.</p>`}
    <div class="arow"><button class="chip ${anyX ? '' : 'on'}" data-act="hplist" aria-pressed="${!anyX}">selected colors</button><button class="chip ${anyX ? 'on' : ''}" data-act="hppts" aria-pressed="${anyX}">any exterior color</button></div>
    <ul class="list alist hclist">${car.c === 'pts' ? `<li class="ai"><small>any of the ${PTS.length} exterior colors</small></li>` : cl.map((x, k) => `<li class="ai">${cdot(x[0], x[1])}<span class="t hctap" data-act="hpcx" data-k="${k}" role="button" tabindex="0" aria-expanded="${HP.cx === k}"><b>${hpNameHTML(x, car)}</b><small data-sm="${k}">${hpColorSm(x)}</small></span>${hpPill('c', k, co ? co[k] : null, csh ? csh[k] : null, cbad)}<button class="xdel" data-act="hpdel" data-k="${k}" aria-label="remove ${esc(x[0])}">${XSVG}</button></li>${HP.cx === k ? hpColorSub(car, x, k) : ''}`).join('') || '<li class="ai"><small>no colors</small></li>'}</ul>
    ${anyX ? '' : `${pickHTML('hpp', 'add a color', [], '', '', '', true, progFor(hpName(car), 'paint'), false, hpName(car))}<div class="arow"><button class="chip go" data-act="hpadd">add color</button></div>`}
    ${showS && showI ? '' : `<div class="pchips onechips hpmore">${showS ? '' : '<button type="button" class="pchip plus" data-act="hpmore" data-k="s"><span class="chov" data-t="+ accent">+ accent</span></button>'}${showI ? '' : `<button type="button" class="pchip plus" data-act="hpmore" data-k="i"><span class="chov" data-t="+ ${iw}">+ ${iw}</span></button>`}</div>`}
  </section>
  ${showS ? `  <section class="card"><h2>${esc(hpName(car))} · accent</h2>
    <p class="hint">the accents this vehicle's cards can come with, by their odds among the ones that go with the color drawn. tap one to say which color it goes with. an accent is one stripe (a 911 r's is two). with none, its cards show no accent.</p>
    <ul class="list alist hclist">${sl.map((x, k) => `<li class="ai">${cdot(x[0], x[1])}<span class="t hctap" data-act="hpsx" data-k="${k}" role="button" tabindex="0" aria-expanded="${HP.sx === k}"><b>${hpNameHTML(x, car)}</b><small>${x[2] ? 'with ' + esc(x[2]) : 'with any color'}</small></span>${hpPill('s', k, so ? so[k] : null, ssh[k], sbad)}<button class="xdel" data-act="hpsdel" data-k="${k}" aria-label="remove ${esc(x[0])}">${XSVG}</button></li>${HP.sx === k ? hpStripeSub(car, x, k) : ''}`).join('') || '<li class="ai"><small>no accent</small></li>'}</ul>
    ${pickHTML('hps', 'add an accent', [], '', '', '', true, progFor(hpName(car), 'int'), false, hpName(car))}<div class="arow"><button class="chip go" data-act="hpsadd">add accent</button></div>
  </section>` : ''}
  ${hcThird(car) ? hpThirdHTML(car) : ''}
  ${showI ? `  <section class="card"><h2>${esc(hpName(car))} · ${iw}</h2>
    <p class="hint">the ${iw}s this vehicle's cards can come with, each drawn by its own odds among the ones that go with the color drawn. with none, its cards show no ${iw}.</p>
    <ul class="list alist hclist">${il.map((x, k) => `<li class="ai">${cdot(x[0], x[1])}<span class="t"><b>${hpNameHTML(x, car)}</b>${x[2] ? `<small>with ${esc(x[2])}${x[3] ? ', ' + x[3] + ' – ' + x[4] : ''}</small>` : ''}</span>${hpPill('i', k, io ? io[k] : null, ish[k], ibad)}<button class="xdel" data-act="hpidel" data-k="${k}" aria-label="remove ${esc(x[0])}">${XSVG}</button></li>`).join('') || '<li class="ai"><small>no interior</small></li>'}</ul>
    ${pickHTML('hpi', iw === 'seat' ? 'add a seat' : 'add an interior', [], '', '', '', true, progFor(hpName(car), 'int'), false, hpName(car))}<div class="arow"><button class="chip go" data-act="hpiadd">add ${iw}</button></div>
  </section>` : ''}
  <section class="card"><h2>${esc(hpName(car))} · plates</h2>
    <p class="hint">tap a plate in the list on the left to give it to this vehicle, or take it away. with none, the vehicle wears any checked plate.</p>
    <ul class="list alist hclist">${car.p.map(([st, l], k) => `<li class="ai"><span class="plw">${plate(st, l)}</span><span class="t"><b>${esc(st)}</b><small>${esc(hpLook(l))}</small></span><button class="xdel" data-act="hpplx" data-k="${k}" aria-label="remove plate">${XSVG}</button></li>`).join('') || '<li class="ai"><small>any checked plate</small></li>'}</ul>
  </section>` : '';
  const left = `<section class="card"><h2>plates in rotation (<span id="plcount">${plateCount()}</span> of ${allPlates(true).length})</h2>
    <ul class="list alist plist">${allPlates(true).map(([st, l]) => { const k = plateKey(st, l), on = plateOn(k); return `<li class="ai"><span class="plw ${mine.has(k) ? 'worn' : ''}" data-act="hpplate" data-st="${esc(st)}" data-l="${esc(l)}" role="button" tabindex="0" aria-pressed="${mine.has(k)}" aria-label="${esc(st)}${l ? ', ' + esc(hpLook(l)) : ''}: on the selected vehicle">${plate(st, l)}</span><span class="t"><b>${esc(st)}</b><small>${l ? esc(hpLook(l)) : 'default'}</small></span><button class="cbox ${on ? 'on' : ''}" data-act="plk" data-k="${esc(k)}" role="checkbox" aria-checked="${on}" aria-label="random rotation"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5.5 10.5 3 3 6-7"/></svg></button></li>`; }).join('')}</ul>
  </section>`;
  return `<header class="top"><button class="icon" data-view="admin" aria-label="back"><i class="chv" aria-hidden="true"></i></button><h1 class="ttl">home page</h1></header><div class="acols hpc"><div class="amid">${mid}</div><div class="aside ar">${right}</div><div class="aside al">${left}</div></div>`;
}
// (the picker's own add button: a color from the site's list or one made by hex, with the name it was given)
// a vehicle given more than one plate: the next ones stack behind its first, each peeking out 5px to the left, as many as fit before its name (HP_STACK at most)
const HP_STACK = 4, HP_PEEK = 5;
function hpStacks(){
  const cars = hpCars(), mid = main.querySelector('.hpc .amid'), ws = [...main.querySelectorAll('.hpc .amid .hpw')].filter(w => { const c = cars[+w.dataset.i]; return c && c.p.length > 1 && !w.querySelector('.hpst'); });
  // the count first: last on the colors' line ("2 colors with white over black · 5 plates"); with no "with", or the colors stacked a line each, it goes with the first color's name
  ws.forEach(w => { const pl = w.querySelector('.vpaint .pline'); if (pl) pl.insertAdjacentHTML('beforeend', `<span class="hpnp">&nbsp;· ${cars[+w.dataset.i].p.length} plates</span>`); });
  fitPlates(mid);
  ws.forEach(w => { const pl = w.querySelector('.vpaint .pline'), np = pl && pl.querySelector('.hpnp'), pn = pl && pl.querySelector('.ptsname'); if (np && pn && (pl.classList.contains('stack') || !pl.querySelector('.pwith'))) { const tx = pn.lastChild; if (tx && tx.nodeType === 3) { tx.textContent += np.textContent; np.remove(); } else pn.append(np); } });   // (into the name's own words, so the dot's 6px gap doesn't come before it)
  ws.forEach(w => { const c = cars[+w.dataset.i], pl = w.querySelector('.vhead .plate'); if (!pl) return;
    const st = document.createElement('span'); st.className = 'hpst'; pl.replaceWith(st); st.append(pl);
    // the words' own ink: each text node's boxes (a block's box spans the whole row, so it isn't counted)
    const name = w.querySelector('.vmid'), r = document.createRange(); let end = 0;
    if (name) { const tw = document.createTreeWalker(name, NodeFilter.SHOW_TEXT); for (let t = tw.nextNode(); t; t = tw.nextNode()) { r.selectNodeContents(t); for (const q of r.getClientRects()) if (q.width > 0) end = Math.max(end, q.right); } }
    const room = pl.getBoundingClientRect().left - end;   // (the room between the words' own ends (the name, its colors) and the plate: a peek more is drawn only where it fits)
    const n = Math.min(HP_STACK, c.p.length) - 1, fit = Math.max(0, Math.min(n, Math.floor((room - 16) / HP_PEEK)));   // (16px kept clear, the card's own padding)
    for (let j = fit; j >= 1; j--) { const [s, l] = c.p[j], t = document.createElement('span'); t.innerHTML = plateHTML({id: 'hpst', sample: true, state: s, plate: sampleFor(l), plateStyle: l}, false); const b = t.firstElementChild; if (!b) continue;
      b.classList.add('hpback'); b.style.setProperty('--k', j); b.setAttribute('aria-hidden', 'true'); st.prepend(b); }
  });
  fitPlates(mid);
}
function homepgBind(){
  hpStacks();
  { const c0 = hpCars()[HP.sel]; colorMake = carMake(c0 ? c0.n : ''); }   // (the pickers list this car's make's own colors, as a car's editor does)
  const root = main.querySelector('#hpp'); if (root) { const car = hpCars()[HP.sel]; root._block = n => !!car && noColor(car.n, n); main._hpGet = bindPick(main, 'hpp'); }
  const ip = main.querySelector('#hpi'); if (ip) { ip._names = intAll(); main._hpiGet = bindPick(main, 'hpi'); }   // (the interior's picker searches and lists the interior's own names, as in a car's editor)
  if (main.querySelector('#hps')) main._hpsGet = bindPick(main, 'hps');
  main.querySelectorAll('.hcf[data-f="lo"], .hcf[data-f="hi"], .hcf[data-f="ip"]').forEach(x => commaInput(x, '$'));
  deskControls(main);
}
// a stripe's share, as its pill's hint: among the stripes that can come with the same color (the ones that go with its color, and the ones that go with any); a stripe that goes with any color: among them all
const hpStripeShares = (sl, so) => sl.map((x, k) => { const ix = sl.map((y, j) => j).filter(j => !x[2] || !sl[j][2] || sl[j][2] === x[2]), sh = hcShares(ix.length, ix.map(j => so ? so[j] : null)); return sh[ix.indexOf(k)]; });
const hpStripeBad = (sl, so) => sl.some((x, k) => { const ix = sl.map((y, j) => j).filter(j => !x[2] || !sl[j][2] || sl[j][2] === x[2]); return x[2] && hpBad(ix.length, ix.map(j => so[j])); }) || (!sl.some(x => x[2]) && hpBad(sl.length, so));
// the line under a color's name: its own years and the name it puts on the card, when it has them
const hpColorSm = x => [x[2] && x[3] ? x[2] + ' – ' + x[3] : '', x[4] ? 'shows as ' + esc(x[4]) : ''].filter(Boolean).join(' · ');
// a color opened (tap its name): its years (both, or neither: the car's own) and the name it puts on the card (blank: the car's name)
// a color opened: a chip for its program's word (a porsche's "pts"), on when the name starts with it. pressing it puts the word before the name or takes it off, so a color
// already in the list needn't be removed and added again with the picker's pill on
const hpProgChip = (car, x, k) => { const w = progFor(hpName(car), 'paint'), on = progSplit(x[0], car.n)[0] === w; return `<button class="chip ${on ? 'on' : ''}" data-act="hpprog" data-k="${k}" aria-pressed="${on}">${esc(w)}</button>`; };
const hpColorSub = (car, x, k) => `<li class="ai hcsub"><div class="hc-row"><small>years</small>${hpYear(k, 0, x[2], car.y[0], hpYearsBad(x))}<small>–</small>${hpYear(k, 1, x[3], car.y[1], hpYearsBad(x))}${hpProgChip(car, x, k)}</div>
  <input class="field hcf" data-f="mn" data-k="${k}" placeholder="name on the card (${esc(car.n)})" value="${esc(x[4] || '')}" autocomplete="off" autocapitalize="none" spellcheck="false" aria-label="name on the card with this color"></li>`;
const hpYearsBad = x => (!!x[2] !== !!x[3]) || (!!x[2] && !!x[3] && x[2] > x[3]);   // (as saved: one year without the other, or the first after the last; the page drawn again keeps the outline)
const hpYear = (k, e, v, ph, bad) => `<label class="icol hcy${bad ? ' bad' : ''}"><input class="hcyx hcf" data-f="y${e}" data-k="${k}" inputmode="numeric" maxlength="4" autocomplete="off" value="${v || ''}" placeholder="${ph}" aria-label="${e ? 'last' : 'first'} year"></label>`;
// a stripe opened: the color it goes with (any, or one of the car's colors)
const hpStripeSub = (car, x, k) => `<li class="ai hcsub"><label class="pdate"><span>goes with</span><select class="hcsw" data-k="${k}"><option value="">any color</option>${hpList(car).map(c => `<option value="${esc(c[0])}" ${x[2] === c[0] ? 'selected' : ''}>${esc(c[0])}</option>`).join('')}${x[2] && !hpList(car).some(c => c[0] === x[2]) ? `<option value="${esc(x[2])}" selected>${esc(x[2])}</option>` : ''}</select></label></li>`;
// the third card: its price range, the first day it can have been bought, its items
const hpMoney = c => c ? '$' + Math.round(c / 100).toLocaleString('en-US') : '';
function hpThirdHTML(car){
  const t = {...HC_T0, ...(car.t || {})}, items = Array.isArray(t.items) ? t.items : [];
  return `<section class="card"><h2>${esc(hpName(car))} · price and items</h2>
    <div class="hc-two"><input class="field hcf" data-f="lo" inputmode="decimal" value="${hpMoney(t.lo)}" placeholder="lowest price" aria-label="lowest price" autocomplete="off"><input class="field hcf" data-f="hi" inputmode="decimal" value="${hpMoney(t.hi)}" placeholder="highest price" aria-label="highest price" autocomplete="off"></div>
    <label class="pdate hcsince"><span>bought after</span><input type="date" class="hcf" data-f="since" value="${esc(t.since)}"></label>
    <ul class="list alist hclist">${items.map((x, k) => `<li class="ai hcitem"><div class="hc-it">
      <input class="field hcf" data-f="in" data-k="${k}" value="${esc(x.n || '')}" placeholder="what was it" aria-label="item" autocomplete="off" autocapitalize="none">
      <input class="field hcf" data-f="is" data-k="${k}" value="${esc((x.s || []).join(' / '))}" placeholder="shorter, for a phone (split by /)" aria-label="shorter wordings" autocomplete="off" autocapitalize="none">
      <input class="field hcf" data-f="ip" data-k="${k}" inputmode="decimal" value="${hpMoney(x.p)}" placeholder="price" aria-label="price" autocomplete="off"></div>
      <button class="xdel" data-act="hptdel" data-k="${k}" aria-label="remove ${esc(x.n || 'item')}">${XSVG}</button></li>`).join('') || '<li class="ai"><small>no items</small></li>'}</ul>
    <div class="arow"><button class="chip go" data-act="hptadd">add item</button></div>
  </section>`;
}
// a color's years, checked as a box is left: a year that isn't four digits, one of the two without the other, or the first after the last: both boxes outlined
function hpYearCheck(k){
  const ys = [...main.querySelectorAll(`.hcf[data-f^="y"][data-k="${k}"]`)]; if (ys.length !== 2) return;
  if (ys.includes(document.activeElement)) return;   // (going from the first year to the last: checked once both are left)
  const [a, b] = ys.map(y => y.value), bad = [a, b].some(v => v && v.length !== 4) || (!!a !== !!b) || (a.length === 4 && b.length === 4 && +a > +b);
  ys.forEach(y => y.closest('.hcy').classList.toggle('bad', bad));
}
// a box on the home page page typed in: years and the name on the card (a color), the third card's prices, date and items. saved as it's typed, without drawing the page again (the cursor stays)
function hpFieldInput(inp){
  const car = hpCars()[HP.sel]; if (!car) return; const f = inp.dataset.f, k = +inp.dataset.k;
  if (f === 'y0' || f === 'y1' || f === 'mn') {
    hpOwn(car); const x = car.c[k]; if (!x) return;
    if (f === 'mn') { const v = inp.value.toLowerCase(); if (v !== inp.value) inp.value = v; x[4] = v.trim() || undefined; }
    else { const d = inp.value.replace(/[^0-9]/g, '').slice(0, 4); if (d !== inp.value) inp.value = d; x[f === 'y0' ? 2 : 3] = d.length === 4 ? +d : 0; inp.closest('.hcy').classList.remove('bad'); }   // (no outline while typing: it's checked when the box is left, hpYearCheck)
    while (x.length < 5) x.push(undefined); if (!x[4]) { x.length = 4; if (!x[2] && !x[3]) x.length = 2; }
    const sm = main.querySelector(`[data-sm="${k}"]`); if (sm) sm.innerHTML = hpColorSm(x);
  } else {
    const t = car.t = {...HC_T0, ...(car.t || {})}; t.items = Array.isArray(t.items) ? t.items : [];
    const cents = () => { const v = parseFloat(inp.value.replace(/[^0-9.]/g, '')); return isFinite(v) ? Math.round(v * 100) : 0; };
    if (f === 'lo' || f === 'hi') t[f] = cents();
    else if (f === 'since') { if (/^\d{4}-\d\d-\d\d$/.test(inp.value)) t.since = inp.value; }
    else { const it = t.items[k]; if (!it) return; if (f === 'in') { const v = inp.value.toLowerCase(); if (v !== inp.value) inp.value = v; it.n = v.trim(); } else if (f === 'is') { const v = inp.value.toLowerCase(); if (v !== inp.value) inp.value = v; it.s = v.split('/').map(w => w.trim()).filter(Boolean); } else if (f === 'ip') it.p = cents(); }
  }
  hpSave();
}
// a percent typed on a pill: kept as typed (blank = shares what's left), saved, and the other pills' hints and red outlines brought up to date in place (no redraw: the cursor stays)
function hpPctInput(inp){
  const car = hpCars()[HP.sel]; if (!car) return; const w = inp.dataset.w, k = +inp.dataset.k;
  const d = inp.value.replace(/[^0-9]/g, '').slice(0, 3); if (d !== inp.value) inp.value = d; const v = d === '' ? null : Math.min(100, +d); if (v === 100 && d !== '100') inp.value = '100';
  let list, o;
  if (w === 'c') { hpOwn(car); list = car.c; o = car.o; } else { const ok = w + 'o'; list = car[w] || []; if (!Array.isArray(car[ok]) || car[ok].length !== list.length) car[ok] = list.map(() => null); o = car[ok]; }
  if (k < 0 || k >= list.length) return; o[k] = v; hpSave();
  const sh = w === 's' ? hpStripeShares(list, o) : hcShares(list.length, o), bad = w === 's' ? hpStripeBad(list, o) : hpBad(list.length, o);
  main.querySelectorAll(`.hcpx[data-w="${w}"]`).forEach(x => { const i = +x.dataset.k; x.placeholder = hpPct(sh[i]); if (x !== inp) x.value = o[i] == null ? '' : o[i]; x.closest('.hcp').classList.toggle('bad', bad); });
}


// ⓧ next to a person: the first tap arms it (turns red, and the line under their name says what happens), the second deletes
const XSVG = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.2"/><path d="m7 7 6 6M13 7l-6 6"/></svg>';
function invDelTap(btn){
  const c = btn.dataset.c;
  armX(btn, btn.dataset.group ? 'tap × again to delete this group invite. its link stops working; everyone who joined keeps their account.' : btn.dataset.gone ? 'tap × again to clear this invite.' : 'tap × again to delete this invite. its link stops working.', () => adminDo('admin/invite/delete', {code: c}));
}
// the round ⓧ in admin lists: the first tap arms it (red, and the line under the name says what happens), the second does it
function armX(btn, note, go){
  const li = btn.closest('li');   // (admin lists: the line under the name; today: the label)
  if (btn.classList.contains('armed')) { if (Date.now() - btn._armedAt < 350) return; btn.disabled = true; go(); return; }   // a quick double tap can't remove by accident
  btn.classList.add('armed'); li.classList.add('arming'); btn._armedAt = Date.now();
  // (no note: the red circle with the white × says it all)
  const calm = () => { btn.classList.remove('armed'); li.classList.remove('arming'); document.removeEventListener('pointerdown', away, true); };
  const away = e => { if (!btn.contains(e.target)) calm(); };
  setTimeout(() => document.addEventListener('pointerdown', away, true), 0);
  setTimeout(() => { if (btn.isConnected && btn.classList.contains('armed')) calm(); }, 4000);
}
function delUserTap(btn){
  const u = btn.dataset.u;
  armX(btn, 'tap × again to delete @' + u + ' and their garage. can’t be undone.', () => adminCoded('admin/deluser', {username: u}));
}
function fbDelTap(btn){
  armX(btn, 'tap × again to remove this feedback.', () => adminDo('admin/feedback/delete', {id: +btn.dataset.id}));
}
function prDelTap(btn){
  armX(btn, 'tap × again to remove this request.', () => adminDo('admin/plates/delete', {id: +btn.dataset.id}));
}
function wlDelTap(btn){
  const ig = btn.dataset.ig;
  armX(btn, 'tap × again to remove @' + ig + ' from the waitlist.', () => adminDo('admin/waitlist/delete', {id: +btn.dataset.id}));
}
// deleting an account, a sign-in link and a password reset send the admin code too. it's asked for once each time the page is opened, checked, and kept
// only in this variable (never saved); a refusal forgets it, so the next press asks again, and so does a log out (forgetHere)
let ADMIN_CODE = '';
async function adminCoded(path, body){
  if (!ADMIN_CODE) {
    const c = await askSheet({title: 'admin code', text: 'deleting an account, a sign-in link and a password reset ask for it, once each time the site is opened.', secret: 'admin code', yes: 'continue'});
    if (!c) return null;
    const k = await api('admin/code', {code: c}).catch(() => ({ok: false, error: NO_REACH}));
    if (!k.ok) { toast(k.error || 'didn’t work'); return null; }
    ADMIN_CODE = c;
  }
  const t0 = ADMIN_CODE, j = await api(path, Object.assign({code: t0}, body)).catch(() => ({ok: false, error: NO_REACH}));
  if (!j.ok) { if (j.status === 403 || /admin code/.test(j.error || '')) ADMIN_CODE = ''; toast(j.error || 'didn’t work'); return null; }
  await loadAdmin(); return j;
}
async function adminDo(path, body, minMs){   // (minMs: a switch that was tapped gets to finish sliding before the page is drawn again)
  const t0 = performance.now();
  const j = await api(path, body).catch(() => ({ok: false, error: NO_REACH}));
  if (!j.ok) { toast(j.error || 'didn’t work'); return null; }
  const w = minMs ? minMs - (performance.now() - t0) : 0; if (w > 0) await new Promise(r => setTimeout(r, w));
  await loadAdmin(); return j;
}



// "update from the built-in list": a site whose list was saved a while ago gets what the code's own list (HOME_CARS) has since gained. a car there with the
// same name as a saved one replaces it, in its place; one the saved list doesn't have is added at the end; a saved car the built-in list doesn't have is kept
// as it is, with its slot (a built-in car that wants a one-car slot a kept car holds goes to rotation). the first press says what would happen, the second does it
const hpMergePlan = () => { const cur = hpCars(), def = hpDefault(), by = n => def.find(d => d.n === n);
  const same = (a, b) => JSON.stringify(hpClean([{...a, w: ''}])) === JSON.stringify(hpClean([{...b, w: ''}]));   // (its slot aside: a slot changed here is this site's own choice)
  return {rep: cur.filter(c => by(c.n) && !same(c, by(c.n))).map(c => c.n), add: def.filter(d => !cur.some(c => c.n === d.n)).map(d => d.n), keep: cur.filter(c => !by(c.n)).map(c => c.n)}; };
function hpMergeHTML(){
  const p = hpMergePlan(); if (!p.rep.length && !p.add.length) return '';
  const line = [p.rep.length ? 'replaces ' + p.rep.join(', ') : '', p.add.length ? 'adds ' + p.add.join(', ') : '', p.keep.length ? 'keeps ' + p.keep.join(', ') : ''].filter(Boolean).join(' · ');
  return `<div class="arow hpmg"><button class="chip ${HP.mg ? 'go' : ''}" data-act="hpmerge">${HP.mg ? 'confirm update' : 'update from the built-in list'}</button></div>${HP.mg ? `<p class="hint hpmid">${esc(line)}.</p>` : ''}`;
}
function hpMerge(){
  if (!HP.mg) { HP.mg = true; render(); return; }
  const cur = hpCars(), def = hpDefault(), kept = cur.filter(c => !def.some(d => d.n === c.n)), one = w => w === 'slot 1' || w === 'slot 2' || w === 'first in';
  const fit = d => { if (one(d.w) && kept.some(c => c.w === d.w)) d.w = 'rotation'; return d; };
  const out = cur.map(c => { const d = def.find(x => x.n === c.n); return d ? fit(d) : c; });
  def.forEach(d => { if (!cur.some(c => c.n === d.n)) out.push(fit(d)); });
  hcSlots(out); HP.cars = out; HP.mg = false; HP.sel = Math.min(HP.sel || 0, out.length - 1); hpSave(); render();
}
