/* ---------- events ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act],[data-view]'); if (!el || sheet.contains(el)) return;
  if (typeof extraClick === 'function' && extraClick(el)) return;   // (a site's own pages' buttons, before the app's)
  if (el.dataset.view) {
    // (off to another page with a sold price the editor holds, not saved anywhere: asked first)
    if (el.dataset.view !== view && VED && VED.node && VED.node._held && VED.node._held()) { VED.node._heldAsk().then(y => { if (y) el.click(); }); return; }
    if (el.classList.contains('tab') && !ME && el.dataset.view !== view && (el.dataset.view === 'search' || el.dataset.view === 'garage') && (view === 'search' || view === 'garage')) { pgFade = true; setTimeout(() => { pgFade = false; }, 0); }   // (only logged out, going between search and garage: that tap's drawing is animated. every other page change is instant)
    if (el.classList.contains('tab') && el.dataset.view === 'garage' && view === 'garage' && !ME) return;   // (the logged-out garage's tab does nothing while you're on it, like search: pressing it no longer restarts the animation)
    if (el.classList.contains('tab') && searchTab(el.dataset.view)) return;
    view = el.dataset.view; delMode = false;
    if (view === 'admin') { A = null; AN = null; }
    render(); scrollTo(0, 0); if (view === 'search' && el.classList.contains('tab')) sqOpenOut(); return;
  }
  const act = el.dataset.act, t = todayISO();
  if (act === 'addpart' || act === 'editpart') {
    const v = findVeh(el.dataset.car);
    // (in the car's own card, not a sheet over the page (a dealer's cars keep the sheet))
    if (v && view === 'garage' && VEH_WIP && !(ME && ME.kind === 'dealer')) iedOpen(v.id, act === 'editpart' ? el.dataset.p : null);
    else if (v) partSheet(v.id, v.name, act === 'editpart' ? v.parts.find(p => p.id === el.dataset.p) : null);
  }
  else if (act === 'addveh') vehSheet(null);
  else if (act === 'vdel') delTap(el);
  else if (act === 'editveh') { const v = findVeh(el.dataset.car); if (v) { if (VEH_WIP) vedOpen(v); else vehSheet(v); } }   // (a dealer's own cars too)   // (in its own card; a dealer's car keeps the card over the page)
  else if (act === 'veddone') { const b = VED && VED.node.querySelector('#ok'); if (b) b.click(); }
  else if (act === 'soldtap') soldFold();
  else if (act === 'again') agGo(el.dataset.car, el.dataset.k || '');   // (a card's "again" or "alumni" chip: the earlier entry, opened: 17t-again.js)
  else if (act === 'sorttog') toggleSort();
  else if (act === 'urow') uRowSet(el.dataset.k);
  else if (act === 'usort') { const k = el.dataset.k; uSort = k === 'custom' ? null : !uSort || uSort.by !== k ? {by: k, asc: false} : {by: k, asc: !uSort.asc}; render(); }
  else if (act === 'ufilt') { const k = el.dataset.k || ''; uCntFade = k !== uFilt; uFilt = k; render(); uCntFade = false; }
  else if (act === 'gsort') {
    const k = el.dataset.k, g = S.meta.gsort || {}, was = dragMode();
    S.meta.gsort = k === 'custom' ? null : g.by !== k ? {by: k, asc: false} : {by: k, asc: !g.asc}; persist(); render();
    // switching to or from custom: draw the old layout first, then let the plates slide like the sort button does
    const lists = main.querySelectorAll('.vlist');   // your vehicles and sold
    if (was !== dragMode()) { lists.forEach(list => list.classList.toggle('dragmode', was)); dragShift(lists, dragMode()); }
    if (dragMode()) collapseForDrag();
  }
  else if (act === 'widetog') { const wide = !ME.wide; el.classList.toggle('on', wide); ME = Object.assign({}, ME, {wide}); applyWide();   // (extended width, a computer's: see wideW)
    setProfile({wide}, '', true).then(ok => { if (!ok) { ME = Object.assign({}, ME, {wide: !wide}); applyWide(); render(); } }); }
  else if (act === 'acctog') { const plain = !ME.plain; el.classList.toggle('on', !plain); ME = Object.assign({}, ME, {plain}); applyAccent();   // (the switch is "accents in your color": on = their color, off = the default accents)
    setProfile({plain}, '', true).then(ok => { if (!ok) { ME = Object.assign({}, ME, {plain: !plain}); applyAccent(); render(); } }); }
  else if (act === 'ptog' && el.classList.contains('locked')) toast('private already hides everything');
  else if (act === 'ptog' && el.dataset.p === 'private') privTog(el);
  else if (act === 'ptog') { const p = el.dataset.p, on = !ME[p], w = {hide_prices: 'prices', hide_owned: 'time owned', hide_items: 'items', hide_plates: 'plates', hide_sold: 'sold vehicles'}[p] || 'that'; el.classList.toggle('on');
    ME = Object.assign({}, ME, {[p]: on}); hintFlip(document.getElementById('privhint'), privHint(false));   // the note slides to its new lists right away
    setProfile({[p]: on}, w + (on ? ' hidden' : ' showing'), true).then(ok => { if (!ok) { ME = Object.assign({}, ME, {[p]: !on}); render(); } }); }   // didn't save: back as it was
  else if (act === 'plate') { const v = findVeh(el.dataset.car); if (v) { if (el.closest('.dplrow')) dplOpen = ''; if (el.classList.contains('hid')) plateHide(v, el, false); else plateSheet(v); } }   // (a hidden plate: a tap brings it back)
  else if (act === 'pw') pwSheet();
  else if (act === 'export') garageExport();
  else if (act === 'csvimp') csvImport();   //
  else if (act === 'devices') devSheet();
  else if (act === 'reckey') cryRecShow();
  else if (act === 'unl') { if (CRY.st === 'lost') cryRecoverSheet(); else crySheet('unlock'); }   // (a card's locked row: the private fields are locked on this device)
  else if (act === 'emedit') emailEdit(el);
  else if (typeof extraAct === 'function' && extraAct(act, el)) {}   // (a site's own extras' buttons)
  else if (act === 'bgset') { const c = el.dataset.c; document.querySelectorAll('.bgopt').forEach(b => { b.classList.toggle('on', b === el); b.setAttribute('aria-pressed', b === el); }); adminDo('admin/site', {bg: c}).then(j => { if (j) { setSite(j.site); } }); }
  else if (act === 'cnset') { const c = el.dataset.c; el.parentElement.querySelectorAll('.bgopt').forEach(b => { b.classList.toggle('on', b === el); b.setAttribute('aria-pressed', b === el); }); adminDo('admin/site', {corners: c}).then(j => { if (j) { setSite(j.site); if (A) A.site = j.site; } }); }   // (the admin's corners: g1, g2 or square, for everyone)
  else if (act === 'hpwhen') { const cars = hpCars(), car = cars[HP.sel], w = el.dataset.w; if (car && car.w !== w) {   // a car's slot. 1, 2 and first in are one car each: the car that had it goes to rotation
      if (w !== 'rotation' && w !== 'slot 3') cars.forEach(c => { if (c !== car && c.w === w) c.w = 'rotation'; });   // (slot 3 may hold several: the home page shows one, and they take turns)
      car.w = w; hpSave(); render(); } }
  else if (act === 'hpcx') { const k = +el.dataset.k; HP.cx = HP.cx === k ? -1 : k; render(); }
  else if (act === 'hpsx') { const k = +el.dataset.k; HP.sx = HP.sx === k ? -1 : k; render(); }
  else if (act === 'hpsadd') { const car = hpCars()[HP.sel], g = main._hpsGet; if (car && g) { const hx = g(), nm = g.pts() || (ptsAll().find(x => x[1] === hx) || [])[0], box = main.querySelector('#hps'); if (!hx) { box && box.classList.add('bad'); }
    else { const l = Array.isArray(car.s) ? car.s : (car.s = []); if (!Array.isArray(car.so) || car.so.length !== l.length) car.so = l.map(() => null); const sn = hpWord(g, nm); if (!l.some(x => x[1] === hx && x[0] === (sn || hx))) { l.push([sn || hx, hx, '']); car.so.push(null); } if (nm) (HP.over = HP.over || []).push(['e', nm, hx]); hpSave(); render(); } } }
  else if (act === 'hpsdel') { const car = hpCars()[HP.sel]; if (car && Array.isArray(car.s)) { const k = +el.dataset.k; car.s.splice(k, 1); if (Array.isArray(car.so)) car.so.splice(k, 1); if (!car.s.length) { delete car.s; delete car.so; } HP.sx = -1; hpSave(); render(); } }
  else if (act === 'hptadd') { const car = hpCars()[HP.sel]; if (car) { const t = car.t = {...HC_T0, ...(car.t || {})}; t.items = (Array.isArray(t.items) ? t.items : []).concat([{n: '', s: [], p: 0}]); hpSave(); render(); const b = main.querySelectorAll('.hcf[data-f="in"]'); if (b.length) b[b.length - 1].focus(); } }
  else if (act === 'hptdel') { const car = hpCars()[HP.sel]; if (car && car.t && Array.isArray(car.t.items)) { car.t.items.splice(+el.dataset.k, 1); hpSave(); render(); } }
  else if (act === 'hpnew') hpSheet(null);
  else if (act === 'hpmerge') hpMerge();
  else if (act === 'theme') themePick(el.dataset.t);
  else if (act === 'hpprog') { const car = hpCars()[HP.sel], k = +el.dataset.k; if (car) { hpOwn(car); const x = car.c[k]; if (x) { const w = progFor(hpName(car), 'paint'), was = x[0], bare = progStrip(was, car.n), now = progSplit(was, car.n)[0] === w ? bare : w + ' ' + bare;
      x[0] = now; [car.s, car.i].forEach(l => { if (Array.isArray(l)) l.forEach(y => { if (y[2] === was) y[2] = now; }); });   // (the accents and interiors that go with this color follow its name)
      hpSave(); render(); } } }
  else if (act === 'hpjump') { const r = main.querySelector('.hpc .ar'); if (r) r.scrollIntoView({block: 'start'}); }
  else if (act === 'hpsel') { const i = +el.dataset.i; if (i === HP.sel) { hpSheet(i); return; } HP.sel = i; HP.cx = HP.sx = -1; HP.open = {}; render(); }   // (the selected vehicle pressed again: its name, years and delete, in the edit vehicle sheet)
  else if (act === 'hplist') { const car = hpCars()[HP.sel]; if (car && car.c === 'pts') { car.c = Array.isArray(car.b) ? car.b : []; delete car.m; delete car.b; if (car.ob) { car.o = car.ob; delete car.ob; } hpSave(); render(); } }   // ("selected colors": back to the vehicle's own list, with the odds it had)
  else if (act === 'hpmore') { HP.open[el.dataset.k] = true; render(); const f = main.querySelector(el.dataset.k === 's' ? '#hps .hexin' : '#hpi .hexin'); if (f) f.focus(); }   // ("+ accent" / "+ interior": its card opens, its hex box ready)
  else if (act === 'hpplate') { const car = hpCars()[HP.sel]; if (car) { const st = el.dataset.st, l = el.dataset.l, k = car.p.findIndex(x => x[0] === st && x[1] === l); if (k < 0) car.p.push([st, l]); else car.p.splice(k, 1); hpSave(); render(); } }
  else if (act === 'hpplx') { const car = hpCars()[HP.sel]; if (car) { car.p.splice(+el.dataset.k, 1); hpSave(); render(); } }
  else if (act === 'hpdel') { const car = hpCars()[HP.sel]; if (car) { hpOwn(car); HP.cx = -1; car.c.splice(+el.dataset.k, 1); car.o.splice(+el.dataset.k, 1); hpSave(); render(); } }
  else if (act === 'hpidel') { const car = hpCars()[HP.sel]; if (car && Array.isArray(car.i)) { const k = +el.dataset.k; car.i.splice(k, 1); if (Array.isArray(car.io)) car.io.splice(k, 1); if (!car.i.length) { delete car.i; delete car.io; } hpSave(); render(); } }
  else if (act === 'hpiadd') { const car = hpCars()[HP.sel], g = main._hpiGet; if (car && g) { const hx = g(), nm = g.pts() || (intAll().find(x => x[1] === hx) || [])[0], box = main.querySelector('#hpi'); if (!hx) { box && box.classList.add('bad'); }
    else { const l = Array.isArray(car.i) ? car.i : (car.i = []); if (!Array.isArray(car.io) || car.io.length !== l.length) car.io = l.map(() => null); const sn = hpWord(g, nm); if (!l.some(x => x[1] === hx && x[0] === (sn || hx))) { l.push([sn || hx, hx]); car.io.push(null); } if (nm) (HP.over = HP.over || []).push(['i', nm, hx]); hpSave(); render(); } } }
  else if (act === 'hppts') {   // "any exterior color": the vehicle's own list (and its odds) is kept aside, for "selected colors" to bring back
    const car = hpCars()[HP.sel]; if (car && car.c !== 'pts') {
      if (!car.m) { car.b = car.c; if (car.o) car.ob = car.o; } delete car.o;
      car.c = 'pts'; car.m = 'pts'; HP.cx = -1; hpSave(); render();
    }
  }
  else if (act === 'hpadd') { const car = hpCars()[HP.sel], g = main._hpGet; if (car && g) { const hx = g(), nm = g.pts() || (ptsAll().find(x => x[1] === hx) || [])[0]; const box = main.querySelector('#hpp'); if (!hx || noColor(car.n, nm)) { box && box.classList.add('bad'); } else { hpOwn(car); const sn = hpWord(g, nm); if (!car.c.some(x => x[1] === hx && x[0] === (sn || hx))) { car.c.push([sn || hx, hx]); car.o.push(null); } if (nm) (HP.over = HP.over || []).push(['e', nm, hx]);   // (a color added by hand, by name: the site's named colors take this hex for it)
      hpSave(); render(); } } }
  else if (act === 'plk') {   // a plate in or out of the random rotation (no page redraw: the list keeps its place)
    // (a plate is out when its key is in `noplates`; a motorcycle plate is in when its key is in `onplates`)
    const k = el.dataset.k, bike = OPT_IN.includes(k), f = bike ? 'onplates' : 'noplates', cur = (SITE[f] || []).slice(), has = cur.includes(k), next = has ? cur.filter(x => x !== k) : cur.concat(k), nowOn = bike ? !has : has;
    el.classList.toggle('on', nowOn); el.setAttribute('aria-checked', nowOn);
    const c = document.getElementById('plcount'); if (c) c.textContent = plateCount(Object.assign({}, SITE, {[f]: next}));
    api('admin/site', {[f]: next}).catch(() => ({ok: false, error: NO_REACH})).then(j => { if (j.ok) { if (A) A.site = j.site; setSite(j.site); } else { toast(j.error || 'didn’t work'); el.classList.toggle('on', !nowOn); el.setAttribute('aria-checked', !nowOn); if (c) c.textContent = plateCount(); } });
  }
  else if (act === 'nshow') { aNames = !aNames; render(); }
  else if (act === 'sgshow') { aSug.open = !aSug.open; sugDraw(); const b = main.querySelector('[data-act=sgshow]'); if (b && KEYS) b.focus(); }   // (admin's suggested colors: opened and shut in place)
  else if (act === 'sgcheck') sugCheck();
  else if (act === 'sgok' || act === 'sgno') sugDo(el.closest('.sg'), act === 'sgok');
  else if (act === 'sgedit' || act === 'sgcancel') { const k = el.closest('.sg').dataset.k; aSug.edit = act === 'sgedit' ? k : ''; sugDraw(); if (act === 'sgedit') { const i = [...main.querySelectorAll('.sg')].find(x => x.dataset.k === k); if (i && DESK()) i.querySelector('.sgn').focus(); } }
  else if (act === 'cadd') { const n = el.dataset.n, box = el.parentElement.querySelector('.icol'), hx = aColHex(box.querySelector('.achex').value); if (!hx) { box.classList.add('bad'); box.querySelector('.achex').focus(); return; }
    const sc = siteColors(); adminDo('admin/site', {colors: {e: sc.e.filter(x => x[0] !== n).concat([[n, hx]]), i: sc.i}}).then(j => { if (j && j.site) setSite(j.site); const q = main.querySelector('#acq'), r = main.querySelector('.acres'); if (q && r) { q.value = aColQ; r.innerHTML = aColHTML(aColQ); } }); }
  else if (act === 'cdel') { const l = el.dataset.l, n = el.dataset.n, mk = el.dataset.mk || ''; askSheet({title: 'take “' + n + '” off the color lists?', text: (mk ? 'only ' + mk + '’s “' + n + '” goes. ' : '') + 'cars already saved with it keep their color.', yes: 'remove ' + n}).then(y => { if (y) adminDo('admin/site', {dcolordel: {l, n, mk, builtin: !!el.dataset.b}}).then(j => { if (j && j.site) setSite(j.site); const q = main.querySelector('#acq'), r = main.querySelector('.acres'); if (q && r) { q.value = aColQ; r.innerHTML = aColHTML(aColQ); } }); }); }
  else if (act === 'shadowtog') { const on = !(A && A.site && A.site.shadows !== false); el.classList.toggle('on', on); adminDo('admin/site', {shadows: on}).then(j => { if (j) { setSite(j.site); } }); }
  else if (act === 'bver') { el.classList.toggle('show'); }
  else if (act === 'dplate') { e.preventDefault(); const k = el.dataset.k; dplOpen = dplOpen === k ? '' : k;   // a dealer's plate, the admin: its places open under it (to their real height) or close
    document.querySelectorAll('.dplrow').forEach(r => { const on = r.dataset.k === dplOpen; r.style.maxHeight = on ? r.scrollHeight + 'px' : ''; r.classList.toggle('open', on);
      // (the place the car is at now, left of its own plate, wherever it fits: its words 12px before the plate, and the card's 16px clear of the name and paint's own words)
      const c = r.closest('.veh'), cur = c && c.querySelector('.dplcur'), mid = c && c.querySelector('.vhead > .vmid'); if (!cur) return;
      let fits = false; if (on && mid) { const tw = document.createTreeWalker(mid, NodeFilter.SHOW_TEXT), rg = document.createRange(); let end = 0;   // (the words themselves, each run of text: a box around them would be as wide as the card)
        for (let n = tw.nextNode(); n; n = tw.nextNode()) { if (!n.nodeValue.trim()) continue; rg.selectNodeContents(n); for (const q of rg.getClientRects()) if (q.width > 0 && q.right > end) end = q.right; } fits = cur.getBoundingClientRect().left - end >= 16; }
      cur.classList.toggle('on', on && fits); }); }
  else if (act === 'dpldel') { if (el.onclick) return;   // (a dealer's plate taken off, two presses as every delete: the first one here, the second is armDelete's own. as "remove plate" on the plate's card, its location goes with it)
    armDelete(el, 'location goes too', () => dplSoft(el, () => gOp({kind: 'vehicle', id: el.dataset.car, fields: {plate: '', state: '', plate_style: '', reg_tag: null}})), 'confirm remove'); el.onclick(); }
  else if (act === 'dplset' && view === 'garage') { const v = findVeh(el.dataset.car), st = el.dataset.st; if (v && v.state !== st) dplSoft(el, () => gOp({kind: 'vehicle', id: v.id, fields: {state: st}})); else { dplOpen = ''; render(); } }   // (a dealer's own car: moved to their other place, saved like any change to it)
  else if (act === 'dplset') { const id = el.dataset.car, st = el.dataset.st, v = uView && uView.p && [...(uView.p.vehicles || []), ...(uView.p.skipped || [])].find(x => x.id === id); if (!v || v.state === st) { dplOpen = ''; render(); return; }
    dplSoft(el, () => { render(); if (typeof dealerAdminState === 'function') dealerAdminState(id, st, v); }); }   // (the admin moving a listing kept by a private extra; without one the places just close)
  else if (typeof dealerAdminAct === 'function' && dealerAdminAct(act, el)) {}   // (a private extra's own buttons on a dealer's page)
  else if (act === 'dfix') { const x = uView && uView.p && (uView.p.skipped || []).find(q => q.id === el.dataset.car); if (x) dlrFix(x); }   // a dealer's listing that isn't shown yet, the admin: the editor, at what it still needs
  else if (act === 'cfp') { const k = el.dataset.k; cfpOn[k] = !cfpOn[k]; el.classList.toggle('on', cfpOn[k]); }   // a dealer's "call for price" ⇄ their phone number
  else if (act === 'agetog') { const k = el.dataset.k, on = !ageDates[k]; ageDates[k] = on; const s = el.closest('.veh'); if (s) s.classList.toggle('dates', on); }   // the purchase row: ages ⇄ dates on this card
  else if (act === 'sclr') {
    const q = document.getElementById('sq'), f = document.getElementById('sf');
    if (q) q.value = ''; sq = '';
    if (sRes || sTop) clearSearch(true);   // clear goes straight back to the centered logo screen
    if (f) { f.classList.toggle('filled', sTop); f.classList.remove('star'); }   // (the drawn "*" goes with the text: left on, its spacing and hidden ink stayed on the empty box)
    if (q) q.focus({preventScroll: true});   // (the cursor goes back in the box, ready to type)
  }   // the search box's clear
  else if (act === 'animtog') { const on = A && A.site && A.site.cardanim === false; el.classList.toggle('on', on); adminDo('admin/site', {cardanim: on}, SW_MS).then(j => { if (j) { setSite(j.site); } }); }
  else if (act === 'pcolor') toggleColor();
  else if (act === 'pcinfo') { const card = el.closest('.pcard'), x = card && card.querySelector('.pcx'), n = card && card.querySelector('.pcnote'); if (!n) return;   // the color card's note: opens to its measured height and fades in, or back
    const on = el.getAttribute('aria-expanded') !== 'true'; el.setAttribute('aria-expanded', on); x.style.maxHeight = 'none';   // (the drawer was held at its measured height: it follows the note now)
    clearTimeout(n._pt); const d = on ? pcNoteLift(card, n) : (parseFloat(n.style.marginTop) || 0) * -1;   // (the words sit as far under "new color" as the line is under them: d is the measured difference, taken off the top)
    if (on) { n.style.transition = 'none'; n.style.marginTop = -d + 'px'; n.style.maxHeight = d + 'px'; n.getBoundingClientRect(); n.style.transition = ''; n.style.maxHeight = n.scrollHeight + 'px'; }   // (the note moves up d and starts d tall, so nothing under it moves; then it opens)
    else { n.style.maxHeight = n.scrollHeight + 'px'; n.getBoundingClientRect(); n.style.maxHeight = d + 'px'; n._pt = setTimeout(() => { n.style.transition = 'none'; n.style.marginTop = ''; n.style.maxHeight = ''; n.getBoundingClientRect(); n.style.transition = ''; }, 300); }   // (shut: back to d tall, then to the stylesheet's own height, where the line was)
    n.classList.toggle('on', on); }
  else if (act === 'pcclear') { const i = document.getElementById('pcx'); if (i) { i.value = ''; colorInput(i); i.focus(); } }
  else if (act === 'pcsave') saveColor();
  else if (act === 'user') { uFrom = ''; openUser(el.dataset.u); }
  // admin's people list: @name opens their garage here (cmd/ctrl-click still opens lebs.haus/@name in a new tab)
  else if (act === 'ppl') pplTog(el);
  else if (act === 'acsv') csvFor(el.dataset.u);
  else if (act === 'auser') { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); uFrom = 'admin'; view = 'search'; openUser(el.dataset.u); }
  else if (act === 'logout') logout();
  else if (act === 'delacct') delAcctSheet();
  else if (act === 'inv') {
    const rn = (document.getElementById('irn').value || '').trim().toLowerCase();
    (async () => { if (rn) { const r = await api('admin/names', {name: rn, kind: 'reserved'}).catch(() => ({ok: false, error: NO_REACH})); if (!r.ok) { toast(r.error || 'didn’t work'); return; } } invNew({reserved_name: rn}); })();   // (the new invite shows in the list)
  }
  else if (act === 'ginv') {   // a group invite: one link for up to that many people
    const n = parseInt((document.getElementById('imax').value || '').trim(), 10);
    if (!(n >= 2 && n <= 1000)) { const w = document.getElementById('imax'); w.closest('.atw').classList.add('bad'); w.focus(); return; }
    invNew({max_uses: n});
  }
  else if (act === 'icopy') { const link = location.origin + location.pathname.replace(/[^/]*$/, '') + '?invite=' + el.dataset.c; copyText(link).then(() => cpSay(el, 'copy link'), () => secretSheet('invite link', link, '')); }
  else if (act === 'idel') invDelTap(el);
  else if (act === 'nadd') { const n = (document.getElementById('nn').value || '').trim().toLowerCase(); if (n) adminDo('admin/names', {name: n, kind: el.dataset.k}); }
  else if (act === 'ndel') { const n = el.dataset.n; askSheet({title: 'take @' + n + ' off the list?', text: 'anyone could sign up with it after this.', yes: 'remove @' + n}).then(y => { if (y) adminDo('admin/names', {name: n, remove: true}); }); }
  else if (act === 'deluser') delUserTap(el);
  else if (act === 'pweye') { const i = el.parentElement.querySelector('input'), show = i.type === 'password'; i.type = show ? 'text' : 'password'; el.innerHTML = EYE_SVG(show); el.setAttribute('aria-label', show ? 'hide password' : 'show password'); if (el.dataset.f) i.focus({preventScroll: true}); }
  else if (act === 'forgotpw') {
    // forgot password: the link fades into how to get back in, as much of it as fits on one line
    const M = `<a href="mailto:${SITE_ID.contact}?subject=forgot%20password">${SITE_ID.contact}</a>`;
    const p = document.createElement('p'); p.className = 'linkbtn fpw'; p.innerHTML = `email ${M} your username`;
    p.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;display:inline-block;width:auto'; el.parentNode.appendChild(p);
    const room = el.parentNode.clientWidth - parseFloat(getComputedStyle(el.parentNode).paddingLeft) - parseFloat(getComputedStyle(el.parentNode).paddingRight);
    // the longest that fits on one line: the whole line, then "… for recovery", then just the address
    for (const t of [`email ${M} for recovery`, `email ${M}`]) { if (p.getBoundingClientRect().width <= room) break; p.innerHTML = t; }
    p.style.cssText = ''; p.remove(); el.removeAttribute('data-act');
    el.style.opacity = 0; setTimeout(() => { el.replaceWith(p); p.classList.add('in'); }, 250);
  }
  else if (act === 'wldel') wlDelTap(el);
  else if (act === 'fbdel') fbDelTap(el);
  else if (act === 'prdel') prDelTap(el);
  else if (act === 'feedback') feedbackSheet();
  else if (act === 'dlrset') dealerSheet();
  else if (act === 'ivmake' || (act === 'ivcode' && isAdmin())) {
    // tapping the invite line the first time: the grey bubble fades in, then your code types out one character at a time,
    // each one flicking through random letters and numbers before it lands. (admin: a made-up code, and a tap hides it again)
    // the copy symbol isn't in the bubble: it fades in on the bubble's left once the last character has landed (sym), so nothing but the code moves while it types
    const row = el.closest('.row'); if (row.dataset.busy) return;
    const old = row.querySelector('.ivcode:not(.ivgen)');   // (the plus pill before there's a code isn't a code)
    if (old && isAdmin() && !old.classList.contains('ok')) { ivOk(old, true); return; }   // (admin: a tap shows the copied look, without copying)
    if (old) { if (!isAdmin()) return; row.dataset.busy = '1'; cancelAnimationFrame(old._raf); clearTimeout(old._ok); old.classList.add('out'); row.querySelectorAll('.ivcp, .ivx').forEach(cw => { cw.classList.remove('in'); cw.classList.add('out'); setTimeout(() => cw.remove(), 150); });
      setTimeout(() => { old.remove(); delete row.dataset.busy; row.insertAdjacentHTML('beforeend', IV_GEN); row.querySelector('.ivgen').classList.add('in'); }, 200); return; }
    row.dataset.busy = '1';
    // (the symbol has its room from the start, unseen, and is only shown at the end, so nothing on the line is laid out again when the code finishes)
    const room = bt => { bt.insertAdjacentHTML('beforebegin', IV_CP); bt.previousElementSibling.style.visibility = 'hidden'; };
    const sym = bt => { const cp = bt.isConnected && row.querySelector('.ivx'); if (!cp) return; cp.style.visibility = ''; cp.classList.add('in'); };   // (the copy symbol, once the whole code is there: it fades in left of the bubble)
    const play = code => {
      const gen = row.querySelector('.ivgen');
      if (gen) {   // the generator pill turns into the code's bubble: the plus fades, the pill widens to fit the code, then the code types out
        const w0 = gen.getBoundingClientRect().width + 'px'; gen.style.width = w0; gen.querySelector('svg').style.opacity = '0';
        setTimeout(() => {
          gen.classList.remove('ivgen', 'in'); gen.classList.add('mono'); gen.dataset.act = 'ivcode'; gen.setAttribute('aria-label', isAdmin() ? 'hide' : 'copy your invite link');
          const t = document.createElement('span'); t.className = 'ivt'; gen.replaceChildren(t); room(gen);
          // (the pill itself, holding the whole code, says how wide it ends, so letting its width go at the end changes nothing)
          t.textContent = code; gen.style.transition = 'none'; gen.style.width = ''; const w = gen.getBoundingClientRect().width; t.textContent = ''; gen.style.width = w0; gen.offsetWidth; gen.style.transition = ''; gen.style.width = w + 'px';
          // (the code types in a letter at a time, sign up's own animation and pace (INV_TYPE): no random letters first)
          let i = 0;
          const tick = () => { if (!gen.isConnected) return;
            t.textContent = code.slice(0, ++i);
            if (i < code.length) setTimeout(tick, INV_TYPE); else { gen.style.width = ''; delete row.dataset.busy; sym(gen); } };
          setTimeout(tick, 250);   // starts once the pill has widened
        }, 150);
        return;
      }
      const bt = document.createElement('button'); bt.className = 'ivcode mono in'; bt.dataset.act = 'ivcode'; bt.setAttribute('aria-label', isAdmin() ? 'hide' : 'copy your invite link');
      const t = document.createElement('span'); t.className = 'ivt'; t.textContent = code; bt.appendChild(t); row.appendChild(bt); room(bt);
      const r0 = bt.getBoundingClientRect(); bt.style.width = r0.width + 'px'; bt.style.height = r0.height + 'px'; t.textContent = '';   // (the bubble is already its final size while it fills)
      let i = 0;
      const tick = () => { if (!bt.isConnected) return;
        t.textContent = code.slice(0, ++i);   // (typed in, as above)
        if (i < code.length) setTimeout(tick, INV_TYPE); else { bt.style.width = bt.style.height = ''; delete row.dataset.busy; sym(bt); } };
      setTimeout(tick, 250);   // starts once the fade is done
    };
    if (isAdmin()) { play(Array.from({length: 16}, () => '0123456789abcdef'[Math.random() * 16 | 0]).join('')); return; }   // (the made-up code is a real one's size and letters, 16 of 0 to f (the server's 8 random bytes), so the line the admin sees is as wide as a member's)
    api('myinvite', {}).then(j => { if (!j.ok) { delete row.dataset.busy; toast(j.error || 'couldn’t make a code'); return; }
      ME.invite = j.invite; S.meta.me = ME; persist(); row.removeAttribute('data-act'); row.classList.remove('tap');
      play(j.invite.code); if (j.invite.frozen) row.querySelector('.ivcode').classList.add('off'); },
      () => { delete row.dataset.busy; toast(NO_REACH); });
  }
  else if (act === 'ivcode') {
    // your invite code: a tap copies your invite link (anyone can join with it); its copy symbol turns into a check for a moment (ivOk)
    if (!ME.invite || el.closest('.row').dataset.busy) return;
    const bub = el.closest('.row').querySelector('.ivcode') || el;   // (a press on the symbol beside the bubble is a press on the bubble)
    if (ME.invite.frozen) { toast('your invite code is paused for now'); return; }
    const u = location.origin + '/?invite=' + ME.invite.code;
    const done = () => { ivOk(bub, true); clearTimeout(bub._ok); bub._ok = setTimeout(() => ivOk(bub, false), 2500); };   // (back after 2.5s)
    copyText(u).then(done, () => toast('couldn’t copy. your code is ' + ME.invite.code));
  }
  else if (act === 'ivfreeze') { const on = el.dataset.on !== '1'; api('admin/invitefreeze', {username: el.dataset.u, on}).then(j => { if (!j.ok) { toast(j.error || 'couldn’t change it'); return; } loadAdmin(); }); }
  // verify and dealer change on the press (the chip and the person's row in A), then are saved; a refusal puts them back. they waited for the save and admin's reload
  else if (act === 'dealer' || act === 'verify' || act === 'sample') { const u = el.dataset.u, on = !el.classList.contains('on'), x = A && A.users.find(y => y.username === u), k = act === 'dealer' ? 'kind' : act === 'sample' ? 'sample' : 'verified', was = x ? x[k] : null, mine = act !== 'dealer' && ME && ME.username === u;
    if (x) { x[k] = act === 'dealer' ? (on ? 'dealer' : null) : on; if (mine) ME[k] = on; render(); }
    adminDo('admin/' + act, {username: u, on}).then(j => { if (!j && x) { x[k] = was; if (mine) ME[k] = !!was; render(); } }); }
  else if (act === 'mhex') { myHex = !myHex; hexSlide(myHex); }
  else if (act === 'uhex') { if (uView) uView.hex = !uView.hex; hexSlide(!!(uView && uView.hex)); dpillFit(); const hd = main.querySelector('header.top.who'); if (hd) hd.classList.toggle('hexon', !!(uView && uView.hex)); }   // (the share button comes and goes with the color code)
  // admin: a one-time sign-in link for someone (copied, and shown in case copying isn't allowed)
  // admin: backup. download now (signed in as the admin), or a key for the nightly script on your computer (shown once; a new one replaces the old)
  else if (act === 'bdl') location.href = '/api/backup?d=' + todayISO();   // (the day here, for the file's name)
  else if (act === 'benc') (A && A.backup && A.backup.kid ? askSheet({title: 'make a new encryption key?', text: 'new backups are locked with the new key. the key you have now is still needed to open the backups already made with it, so keep it until those are older than 30 days.', secret: 'admin code', yes: 'make a new key'}).then(async c => c && (await adminDo('admin/backuppub', {check: true, code: c})) ? c : false) : Promise.resolve(true)).then(y => { if (y) bkSetup(y === true ? '' : y); });   // (a key already set: the admin code is asked for, and checked, before a new one is made)
  else if (act === 'bkey') (A && A.backup && A.backup.key ? askSheet({title: 'make a new download key?', text: 'the old one stops working, so the nightly script on your computer needs the new one.', yes: 'make a new key'}) : Promise.resolve(true)).then(y => {
    if (y) adminDo('admin/backupkey', {}).then(j => { if (j) secretSheet('download key', j.key, 'shown once. it lets your computer download the nightly copies: paste it into the backup installer, and keep it private.'); }); });
  else if (act === 'loginlink') { const u = el.dataset.u; adminCoded('admin/loginlink', {username: u}).then(j => { if (j) secretSheet('login link for @' + u, location.origin + '/?login=' + j.token, 'works once, for 7 days. send it to them, and don’t open it yourself.'); }); }
  else if (act === 'reset') { const u = el.dataset.u; askSheet({title: 'reset @' + u + '’s password?', text: 'they’ll be logged out everywhere, and you’ll get a temporary password to send them. their vin, title numbers, registration dates and private sold prices stay locked until they enter their recovery key; without it, those four are gone.', yes: 'reset password', danger: true}).then(y => { if (y) adminCoded('admin/reset', {username: u}).then(j => { if (j) secretSheet('temporary password for @' + u, j.temp, 'send it to them, then they can change it from their profile.'); }); }); }
  else if (act === 'veh') { const c = el.closest('.card.veh'); if (VED && !VED.closing && c && c.classList.contains('ved')) vedDone(true); else toggleVeh(el); }   // (and what's unsaved in it is saved first, see vedDone)   // (the head of a car being edited folds the editor and the card shut together, as a save does (VED.saved only picks that fold; nothing is saved), instead of dropping the editor and closing the card in one jump)
  else if (act === 'copy' && e.target.closest('.vmask')) { const m = e.target.closest('.vmask'), on = !m.classList.contains('shown'); m.classList.toggle('shown', on); if (on) m.textContent = m.dataset.full; else m.innerHTML = starsHTML(m.dataset.full.length); m.setAttribute('aria-label', (m.getAttribute('aria-label') || '').replace(/ (hidden|showing)\. press to (show|hide)$/, on ? ' showing. press to hide' : ' hidden. press to show')); }   // (no hover note; screen readers hear which it is)   // (the pill: shows the whole number, or masks it again. no copy)
  else if (act === 'copy') { if (el.classList.contains('ok')) return;   // (already copied, check and "copied" showing: nothing to do again)
    const v = el.dataset.v; copyText(v).then(() => vrowOk(el), () => toast('couldn’t copy')); }
});
// a tap target that is not a real button (the email row, a plate) answers the keyboard as one: return or space on it is a press
document.addEventListener('keydown', e => {
  if ((e.key !== 'Enter' && e.key !== ' ') || e.defaultPrevented || e.isComposing) return;
  const t = e.target; if (!t || !t.matches || !t.matches(':is([data-act], [data-view]):is([role="button"], li[tabindex]):not(button)')) return;   // (and a list's row that opens, as the admin's people) (and a box that opens a page: admin's home page car)
  const pl = kbPlace(t); e.preventDefault(); t.click();
  // a press that draws the page again takes the pressed thing with it: the same one in the new page gets the keyboard's place back (kbPlace / kbAgain, 36-keyboard.js)
  if (!t.isConnected && (!document.activeElement || document.activeElement === document.body)) { const n = kbAgain(pl); if (n) n.focus({preventScroll: true}); }   // (only when nothing took the focus: a card that opened over the page has it)
});
main.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.id === 'authf') doAuth(); else if (e.target.id === 'wlf') waitlistSend(); else if (e.target.id === 'sf') doSearch();
});
main.addEventListener('change', e => {
  if (typeof extraInput === 'function' && extraInput(e.target, true)) return;
  if (e.target.classList.contains('hcsw')) { const car = hpCars()[HP.sel], x = car && car.s && car.s[+e.target.dataset.k]; if (x) { x[2] = e.target.value; hpSave(); render(); } return; }   // (a stripe's color it goes with)
  if (e.target.classList.contains('hcf') && e.target.dataset.f === 'since') { hpFieldInput(e.target); return; }
  if (e.target.classList.contains('hcyx')) { const k = e.target.dataset.k; setTimeout(() => hpYearCheck(k), 0); return; }   // (after the focus has moved: see hpYearCheck)
  if (e.target.id === 'pcol') { const c = snap(e.target.value); if (c && c !== ME.color) setProfile({color: c}, 'color is now ' + c); }
});
main.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('achex')) { e.preventDefault(); const w = e.target.closest('.acadd, .sg'), b = w && w.querySelector('[data-act=cadd], [data-act=sgok]'); if (b) b.click(); } });   // (return in the new color's hex box adds it)
main.addEventListener('input', e => { if (e.target.classList && e.target.classList.contains('sgn')) { e.target.parentElement.classList.remove('bad'); return; }
  if (e.target.classList && e.target.classList.contains('achex')) { const box = e.target.closest('.icol'), hx = aColHex(e.target.value), d = box.querySelector('.pdot'); box.classList.remove('bad'); d.classList.toggle('icol0', !hx); d.style.background = hx; return; }   // (the new color's hex: its dot shows it as it's typed)
  if (e.target.id === 'acq') { aColQ = e.target.value; const r = main.querySelector('.acres'); if (r) r.innerHTML = aColHTML(aColQ); return; } });   // (the admin's color search: its results in place, the box keeping the cursor)
main.addEventListener('input', e => { if (e.target.id === 'imax') e.target.closest('.atw').classList.remove('bad'); if (e.target.classList && e.target.classList.contains('hcf')) { hpFieldInput(e.target); return; } if (e.target.classList && e.target.classList.contains('hcpx')) { hpPctInput(e.target); return; } const k = {wig: 'ig', wem: 'em', wmsg: 'msg', wun: 'un', wlhx: 'hx'}[e.target.id]; if (k) { wlDraft[k] = e.target.value; (k === 'ig' || k === 'un' ? e.target.parentElement : k === 'hx' ? e.target.closest('.atw') : e.target).classList.remove('bad'); }
  const ab = {au: '.atw', ap: '.field', ac: '.invrow'}[e.target.id]; if (ab) e.target.closest(ab).classList.remove('bad'); });   // the waitlist form remembers what's typed, and a red outline (there, on sign up and on log in) clears once its box is typed in
main.addEventListener('input', e => {
  const tg = e.target;
  if (tg.id === 'pcx') { colorInput(tg); return; }
  if (typeof extraInput === 'function' && extraInput(tg, false)) return;
  if (tg.id === 'wun') { const v = tg.value.toLowerCase().replace(/^@+/, '').replace(/[^a-z0-9]/g, '').slice(0, 20); if (v !== tg.value) tg.value = v; wlDraft.un = v; return; }
  if (tg.id === 'wlhx') { const raw = tg.value.toLowerCase().replace(/[^0-9a-f]/g, ''); if (raw.length === 6) { wlMorph(raw); return; }   // (autofill or a paste the paste handler missed)
    const v = raw.slice(0, 3); if (v !== tg.value) tg.value = v; tg.classList.remove('dnh'); wlHex(v); return; }
  if (tg.id === 'wig') { const v = tg.value.toLowerCase().replace(/^@+/, '').replace(/[^a-z0-9._]/g, '').slice(0, 30); if (v !== tg.value) tg.value = v; const e = document.getElementById('wlerr'); if (e) e.textContent = ''; return; }
  if (tg.id === 'imax') { const v = tg.value.replace(/[^0-9]/g, '').slice(0, 4); if (v !== tg.value) tg.value = v; return; }
  if (['au', 'sq', 'irn', 'nn'].includes(tg.id)) { const star = tg.id === 'sq' && ME && tg.value.replace(/^@/, '').startsWith('*') && !(tg.form && tg.form.dataset.pw === '1');   // (the search box, signed in: a "*" typed first is the search for everyone, alone in the box. anywhere else, and for anyone else, it is dropped as every symbol is)
    const v = star ? '*' : tg.value.toLowerCase().replace(/^@/, '').replace(/[^a-z0-9]/g, '').slice(0, 20); if (v !== tg.value) tg.value = v; if (tg.id === 'sq') { sq = v; const f = document.getElementById('sf'); if (!v && sRes) { sTop = true; clearSearch(); } if (f) { f.classList.toggle('filled', !!v || sTop); f.classList.toggle('star', v === '*'); } } return; }
});

let toastT;
// a copied vin or title number gets a light grey pill and "copied" after its icon (no message at the bottom); both go after the invite code's 2.5s.
// only the one just copied shows it: copying another one takes the first one's pill and word away at once.
// the word only where the line has room for it (the row's width right of the icon, less the gap): on a 360px phone the vin's line is too full, and there the pill alone says it
function vrowOff(r){ clearTimeout(r._ok); r.classList.remove('ok'); r.querySelectorAll('.cpd:not(.out)').forEach(w => { w.classList.add('out'); setTimeout(() => w.remove(), 150); }); }
function vrowOk(el){
  document.querySelectorAll('.vrow.ok').forEach(r => { if (r !== el) vrowOff(r); });
  clearTimeout(el._ok); el.querySelectorAll('.cpd').forEach(w => w.remove());
  const ic = el.querySelector('.cp'), cs = getComputedStyle(el), room = el.getBoundingClientRect().right - ic.getBoundingClientRect().right - (parseFloat(cs.columnGap) || 0) - (parseFloat(getComputedStyle(ic).marginRight) || 0);
  const c = document.createElement('span'); c.className = 'cpd'; c.textContent = 'copied'; c.style.cssText = 'position:absolute;visibility:hidden;animation:none'; el.appendChild(c);
  const fits = c.getBoundingClientRect().width - 4 <= room; c.style.cssText = ''; if (!fits) c.remove();
  el.classList.add('ok');
  el._ok = setTimeout(() => vrowOff(el), 2500);
}
// a dealer's car moved to another of their places: the card folds shut first (its details and the places under the plate, together, in the time a
// card takes to close: VEH_MS, VEH_EASE), then the new plate is drawn closed. the places' own fold is .25s, the card's 240ms: the card's height is set,
// so it ends where both have
function dplSoft(el, apply){
  const sec = el.closest('.veh'), head = sec && sec.querySelector('[data-act=veh]'), k = head && head.dataset.k, row = el.closest('.dplrow');
  const fin = () => { if (k) openVeh[k] = false; apply(); };
  dplOpen = '';
  if (!sec || SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches) return fin();
  const h0 = sec.getBoundingClientRect().height, body = k && openVeh[k] ? sec.querySelector('.vbody') : null, rh = row ? row.getBoundingClientRect().height : 0;
  const h1 = h0 - (body ? body.getBoundingClientRect().height : 0) - rh;
  if (row) { row.style.maxHeight = '0px'; row.classList.remove('open'); }
  const cur = sec.querySelector('.dplcur'); if (cur) cur.classList.remove('on');
  if (body) body.classList.add('vout');
  sec.style.height = h0 + 'px'; sec.getBoundingClientRect();
  sec.style.transition = `height ${VEH_MS}ms ${VEH_EASE}`; sec.style.height = h1 + 'px';
  let done = false; const end = () => { if (done) return; done = true; fin(); };
  sec.addEventListener('transitionend', e => { if (e.target === sec && e.propertyName === 'height') end(); });
  setTimeout(end, VEH_MS + 80);   // (in case the transition never reports back)
}
function toast(msg){ const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1800); }

// holding an empty plate (the + one) puts it away: see plateHide. still for HOLD_MS, a finger or the pointer moved less than HOLD_SLOP (the card's own hold, 13-garage-page.js); a scroll cancels it.
// on a touch screen the plate's hold takes the place of the card's (which would turn on delete mode at the same moment). the tap that would follow the release is swallowed, so letting go
// doesn't open the plate card (or bring the plate straight back)
{
  let plateHold = null, swallow = 0;
  const stop = () => { if (plateHold) { clearTimeout(plateHold.t); plateHold = null; } };
  document.addEventListener('pointerdown', e => {
    stop(); swallow = 0;
    if (e.pointerType === 'mouse' && e.button) return;
    const el = e.target.closest && e.target.closest('.plate.blank[data-act="plate"]:not(.hid)'); if (!el) return;
    cancelHold();
    plateHold = {x: e.clientX, y: e.clientY, t: setTimeout(() => {
      plateHold = null; const v = findVeh(el.dataset.car); if (!v || !el.isConnected || el.classList.contains('hid')) return;
      swallow = Infinity; plateHide(v, el, true);
    }, HOLD_MS)};
  });
  document.addEventListener('pointermove', e => { if (plateHold && Math.hypot(e.clientX - plateHold.x, e.clientY - plateHold.y) > HOLD_SLOP) stop(); });
  const up = () => { stop(); if (swallow === Infinity) swallow = performance.now() + 150; };
  document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
  document.addEventListener('click', e => { if (swallow && performance.now() < swallow) { e.stopPropagation(); e.preventDefault(); swallow = 0; } }, true);
  document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('.plate.blank')) e.preventDefault(); });   // (a long press's own menu, or a right click)
}

// a box marked data-tab (the transmission's) fills in its own example on tab: empty, or with the start of the example typed ("6-sp"), tab writes the whole of it
// and the cursor stays at its end; a second tab, or anything else typed, goes on as usual. shift-tab is left alone
document.addEventListener('keydown', e => {
  const t = e.target; if (e.key !== 'Tab' || e.shiftKey || e.altKey || e.metaKey || e.ctrlKey || !t || !t.matches || !t.matches('input[data-tab]')) return;
  const ex = t.dataset.full || t.placeholder || '', v = t.value;   // (data-full: the whole example, where the box shows a shorter one)
  if (!ex || v === ex || !ex.startsWith(v.toLowerCase())) return;   // (only the start of the example is finished by the key: anything else typed, an empty example or the whole of it already there, and tab moves on as it does anywhere. this line once sat inside the note above it, so tab put the example over whatever was typed and never left the box)
  e.preventDefault(); t.value = ex; t.setSelectionRange(ex.length, ex.length); t.dispatchEvent(new Event('input', {bubbles: true}));
}, true);
// (a paste longer than its box takes is cut at the box's end: the box is outlined in red until it's typed in again, so the cut isn't missed)
document.addEventListener('paste', e => {
  const t = e.target; if (!(t instanceof HTMLInputElement) || !(t.maxLength > 0)) return;
  if (t.id === 'wlhx' && /^#?[0-9a-f]{6}$/i.test(((e.clipboardData || window.clipboardData).getData('text') || '').trim())) return;   // (a six there folds to three: not too long)
  const add = ((e.clipboardData || window.clipboardData).getData('text') || '').length, sel = (t.selectionEnd || 0) - (t.selectionStart || 0);
  if (t.value.length - sel + add <= t.maxLength) return;
  const box = t.closest('.pdate, .field, .atw') || t;
  setTimeout(() => { box.classList.add('bad'); const off = () => { box.classList.remove('bad'); t.removeEventListener('input', off); }; t.addEventListener('input', off); }, 0);
}, true);
