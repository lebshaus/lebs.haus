// an item added or changed in its car's own card, in place of the sheet over the page: "+ add item" turns into the item's boxes right where it is, and pressing
// an item's row turns that row into them. what was it, then the price and the date side by side, then "done" (and "delete item" for one already there). each box saves
// as it's left: the name once the cursor leaves it (tab, or a press on the price), the price the same way, the date as it's picked. a new item is made by its first
// save, today's date and no price until they're given. only one row is open at a time; a press anywhere off it, or "done", closes it. nothing else on the page moves
// but the rows under it. the open row is one node kept through the page's redraws (IED.li), put back after each (iedAfter); a save draws only its card (iedPatch)
let IED = null;   // {car, id (the item's, once it's made), li, sig (what was last saved), done (closing)}
const iedCard = () => IED && view === 'garage' ? main.querySelector(`.vlist .card.veh[data-id="${CSS.escape(IED.car)}"]`) : null;
const iedStill = () => SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
// where the row goes in the card: in place of its item's own row, or (a new one, not made yet) after the last item, in the items' list (made if the card has none)
// (the items' list: the last one that isn't the paint line's own, which sits above the specs. with no items yet there is none, and the row gets its own, under the specs)
const iedUls = root => [...root.querySelectorAll(':scope > ul.list.parts')].filter(u => !(u.children.length === 1 && u.firstElementChild.classList.contains('ppaint')));
function iedPlace(card){
  const body = card.querySelector(':scope > .vbody'), acts = body && body.querySelector(':scope > .vacts:last-child'); if (!acts) return false;
  const own = IED.id && body.querySelector(`.ptap[data-p="${CSS.escape(IED.id)}"]`), row = own && own.closest('li');
  if (row) { row.after(IED.li); row.remove(); }
  else { let ul = iedUls(body).pop(); if (!ul) { ul = document.createElement('ul'); ul.className = 'list parts'; acts.before(ul); } ul.append(IED.li); }
  if (IED.ok) acts.append(IED.ok);
  card.classList.add('iedon'); return true;
}
function iedAfter(){   // after a redraw: the row goes back into its card (or is let go, the card gone or closed)
  if (!IED) return; const card = iedCard();
  if (!card || !card.classList.contains('open') || !iedPlace(card)) { IED = null; }
}
// a save while the row is open: only its card is drawn again, around the row (moving the row out of the page and back would take the cursor out of it, and a phone's
// keyboard down). false: not done, draw the page
function iedPatch(){
  const card = iedCard(), v = IED && findVeh(IED.car); if (!card || !v || !IED.li.isConnected) return false;
  const t = document.createElement('template'); t.innerHTML = vedCardHTML(v);
  const nc = t.content.querySelector('.card.veh'), body = card.querySelector(':scope > .vbody'), nb = nc && nc.querySelector(':scope > .vbody'), ul = IED.li.parentElement; if (!nb || !body || !ul) return false;
  card.className = nc.className; card.classList.add('iedon');
  [...card.children].forEach(e => { if (e !== body) e.remove(); }); [...nc.children].forEach(e => { if (e !== nb) body.before(e); });
  const nul = iedUls(nb).pop();
  [...ul.children].forEach(e => { if (e !== IED.li) e.remove(); });
  if (nul) { const rows = [...nul.children], at = IED.id ? rows.findIndex(r => r.querySelector(`.ptap[data-p="${CSS.escape(IED.id)}"]`)) : -1;
    rows.forEach((r, i) => { if (i === at) return; if (at < 0 || i < at) IED.li.before(r); else ul.append(r); }); }
  // (everything else in the body, before and after the list, as it's drawn now)
  [...body.children].forEach(e => { if (e !== ul) e.remove(); });
  let past = false; [...nb.children].forEach(e => { if (e === nul) { past = true; return; } if (past) body.append(e); else ul.before(e); });
  if (!nul && !body.querySelector(':scope > .vacts:last-child')) return false;
  if (!nul) { const acts = body.querySelector(':scope > .vacts:last-child'); acts.before(ul); }
  // (and the line over the cards, "N vehicles · $ all in", as the garage draws it)
  { const sum = main.querySelector('.gbar .gsum'), act = (myVehicles() || []).filter(x => !x.sold), tot = act.reduce((t, x) => t + x.total, 0); if (sum) sum.innerHTML = vehCount(ME.username, act.length) + (tot && ME.kind !== 'dealer' ? ' · ' + fmtP(tot) + ' all in' : ''); }
  { const acts = body.querySelector(':scope > .vacts:last-child'); if (IED.ok && acts && IED.ok.parentElement !== acts) acts.append(IED.ok); }
  fitPlates(card); return true;
}
function iedVals(){
  const li = IED.li, name = lc(li.querySelector('.ien').value.trim()), raw = li.querySelector('.iepa').value.replace(/[$,\s]/g, ''), d = li.querySelector('.iepd').value;
  const c = raw === '' || /^0*\.?0*$/.test(raw) ? null : parseAmt(raw);
  return {name, price: c == null ? null : c / 100, bad: raw !== '' && c == null && !/^0*\.?0*$/.test(raw), date: ISO_RE.test(d) ? d : IED.undated ? null : todayISO()};   // (undated: an item saved with no date keeps none until one is picked. it was given today's the moment anything in it was saved)
}
// saved as it goes: what's in the row, when it isn't what was last saved. no name: nothing (a new item isn't made; one already there keeps its name, its box outlined)
function iedSave(quiet){
  if (!IED) return; const x = iedVals(), li = IED.li;
  if (!x.name) { if (IED.id && !quiet) li.querySelector('.ien').classList.add('bad'); return; }
  if (x.bad) { li.querySelector('.iepa').classList.add('bad'); return; }
  const f = {vehicle: IED.car, name: x.name, price: x.price, date: x.date}, sig = JSON.stringify(f); if (sig === IED.sig) return;
  if (!IED.id) IED.id = newId('i');
  else { const was = JSON.parse(IED.sig); for (const k of ['name', 'price', 'date']) if (f[k] === was[k]) delete f[k]; }   // (only what was changed here, as the vehicle's editor does: vChanged)
  IED.sig = sig; gOp({kind: 'item', id: IED.id, fields: f});
}
// the "+" and "sort" over the cards go while an item is open (the stylesheet hides them): they fade out as it opens and back in as it closes, not from one item's row to another's
function iedTools(show){ const g = main.querySelector('.gbar .gtools'); if (!g || iedStill()) return;
  g.animate(show ? [{opacity: 0}, {opacity: 1}] : [{opacity: 1, visibility: 'visible'}, {opacity: 0, visibility: 'visible'}], {duration: VED_MS, easing: EASE}); }
function iedOpen(car, pid){
  if (VED) return;
  const swap = !!IED;
  if (IED) { if (IED.car === car && IED.id === pid) return; iedClose(false, true); }
  const v = findVeh(car); if (!v) return; const part = pid ? v.parts.find(p => p.id === pid) : null; if (pid && !part) return;
  const t = todayISO(), undated = !!part && !part.date, card0 = main.querySelector(`.vlist .card.veh[data-id="${CSS.escape(car)}"]`), row0 = pid && card0 && card0.querySelector(`.ptap[data-p="${CSS.escape(pid)}"]`);
  const h0 = row0 ? row0.closest('li').getBoundingClientRect().height : 0;
  const li = document.createElement('li'); li.className = 'iedli';
  li.innerHTML = `<input class="field ien" placeholder="what was it? (tires, oil change, etc)" autocomplete="off" autocapitalize="none" enterkeyhint="next" maxlength="80" value="${part ? esc(part.label || part.name) : ''}" aria-label="what was it">
    <div class="iedrow"><label class="pdate nol"><span>price</span><input class="iepa" inputmode="decimal" placeholder="${matchMedia('(max-width: 600px)').matches ? 'price' : '$0'}" autocomplete="off" enterkeyhint="done" value="${part && part.price != null ? '$' + moneyTxt(part.price / 100) : ''}" aria-label="price"></label>
      <label class="pdate nol"><span>date</span><input class="iepd" type="date" value="${undated ? '' : part ? esc(part.date) : t}" max="${t}" aria-label="date"></label></div>`;
  // ("edit vehicle" isn't shown while an item is open, and "done" has its place at the right of the card's row, where a car's own "done" is)
  const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'ieddone'; ok.textContent = 'done';
  // (price, date and "done" on one line, "done" no longer a row of its own. "delete item" goes where "+ add item" is, at the left of the card's row
  // under the items, as "delete vehicle" does while a car is edited)
  // ("delete item" is in the item's own row now, under its price and date: on a car with a long list it was a scroll away, at the card's foot)
  let del = null; if (part) { del = document.createElement('button'); del.type = 'button'; del.className = 'dellink iedel'; del.textContent = 'delete item'; const da = document.createElement('div'); da.className = 'iedacts'; da.append(del); li.append(da); }
  IED = {car, id: pid || null, li, del, ok, undated, sig: part ? JSON.stringify({vehicle: car, name: part.label || part.name, price: part.price == null ? null : part.price / 100, date: part.date}) : null};
  openVeh[car] = true; render();
  const card = iedCard(); if (!card || !li.isConnected) { IED = null; return; }
  if (!swap) iedTools(false);
  deskControls(li); commaInput(li.querySelector('.iepa'), '$');
  const nm = li.querySelector('.ien'), pa = li.querySelector('.iepa'), pd = li.querySelector('.iepd');
  nm.addEventListener('input', () => nm.classList.remove('bad')); pa.addEventListener('input', () => pa.classList.remove('bad'));
  // (a box left by a press off the row isn't saved there: the save would draw the card again under the press, and what was pressed ("edit vehicle", another item) would be
  // gone before its click. the row's closing, as that click goes through, saves it: see iedOff below)
  nm.addEventListener('blur', () => { if (!iedOff && !iedOwn) iedSave(); }); pa.addEventListener('blur', () => { if (!iedOff && !iedOwn) iedSave(); }); pd.addEventListener('change', () => iedSave());
  nm.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); pa.focus(); });
  pa.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); iedClose(); });
  // (tab from the price opens the calendar, as a press on the date does; it only moved to the date's button, with nothing to show for it)
  pa.addEventListener('keydown', e => { if (e.key !== 'Tab' || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return; const db = li.querySelector('.pdate .dbtn'); if (!db) return; e.preventDefault(); db.focus({preventScroll: true}); db.click(); });
  ok.onclick = () => iedClose();
  { const d = del; if (d) armDelete(d, 'this can’t be undone.', () => { const id = IED && IED.id; if (!id) return;
    // (a deleted item went in one frame. the page is drawn without it at once, as before, and what was under it comes up from where it was (the
    // card's row measured before and after) with the card's own time and curve; "+ add item", "edit vehicle" and the "+" / "sort" fade back as after any close)
    const car = IED.car, nx = IED.li.nextElementSibling, np = nx && nx.querySelector('.ptap'), nid = np ? np.dataset.p : null;
    const cardOf = () => main.querySelector(`.vlist .card.veh[data-id="${CSS.escape(car)}"]`), rowB = () => { const c = cardOf(), a = c && c.querySelector('.vbody > .vacts:last-child'); return a ? a.getBoundingClientRect().bottom - c.getBoundingClientRect().top : null; }, b0 = rowB();
    iedClose(true, true); gDelHold = Date.now() + VEH_MS + VED_MS + 50; gOp({kind: 'item', id, op: 'del'});   // (the server's answer draws the page once this has run, not in the middle of it, as after a deleted car)
    const c = cardOf(), acts = c && c.querySelector('.vbody > .vacts:last-child'), b1 = rowB(); if (!acts || iedStill()) return;
    const nr = nid && c.querySelector(`.ptap[data-p="${CSS.escape(nid)}"]`), t = (nr && nr.closest('li')) || acts, d = b0 != null && b1 != null ? b0 - b1 : 0, m = parseFloat(getComputedStyle(t).marginTop) || 0;
    if (Math.abs(d) > .5) t.animate([{marginTop: m + d + 'px'}, {marginTop: m + 'px'}], {duration: VEH_MS, easing: VEH_EASE});
    acts.querySelectorAll(':scope > :is(.addpart, .editveh)').forEach(e => e.animate([{opacity: 0}, {opacity: 1}], {delay: VEH_MS, duration: VED_MS, easing: EASE, fill: 'backwards'}));
    iedTools(true); }); }
  // (opening: the row grows from its item's row (or from nothing, a new one) to its boxes, the card's own time and curve; the boxes fade in as it does)
  if (!iedStill()) { const h1 = li.getBoundingClientRect().height; li.style.overflow = 'hidden';
    li.animate([{height: h0 + 'px'}, {height: h1 + 'px'}], {duration: VEH_MS, easing: VEH_EASE}).onfinish = () => { li.style.overflow = ''; };
    // (the boxes fade in, not the row: the row's own line over it, the divider that was already there, faded out and in with it, a flash)
    [...li.children].forEach(e => e.animate([{opacity: 0}, {opacity: 1}], {duration: VEH_MS, easing: VEH_EASE})); }
  // (the cursor: in what was it, adding (a phone's keyboard comes up with the press); changing one, on a computer only, after its name)
  if (!part || DESK()) { nm.focus({preventScroll: true}); nm.setSelectionRange(nm.value.length, nm.value.length); }
  if (!DESK()) setTimeout(() => { if (IED && IED.li === li) li.scrollIntoView({block: 'nearest', behavior: 'smooth'}); }, 350);
}
// closing: what's in it is saved, and the row folds back to its item's row (or to nothing: a new one with no name), the rows under it coming up with it
function iedClose(gone, swap){
  if (!IED || IED.done) return; IED.done = true; dClose();
  if (!gone) iedSave(true);
  if (!swap && !iedStill()) gDelHold = Math.max(gDelHold || 0, Date.now() + VEH_MS + VED_MS + 50);   // (a save's answer waits for the fold and the fades: it drew the page in the middle of them)
  const li = IED.li, id = gone ? null : IED.id, h0 = li.isConnected ? li.getBoundingClientRect().height : 0, car = IED.car;
  const rowB = () => { const c = main.querySelector(`.vlist .card.veh[data-id="${CSS.escape(car)}"]`), a = c && c.querySelector('.vbody > .vacts:last-child'); return a ? a.getBoundingClientRect().bottom - c.getBoundingClientRect().top : null; }, b0 = rowB();
  if (document.activeElement && li.contains(document.activeElement)) document.activeElement.blur();
  IED = null; render(); if (!swap) iedTools(true);
  const card = main.querySelector(`.vlist .card.veh[data-id="${CSS.escape(car)}"]`); if (!card || iedStill() || !h0) return;
  // ("+ add item" and "edit vehicle", put away while the row was open, were back at once as it closed. they wait for the row to slide away (the
  // card's own time), then fade in over the .45s "edit vehicle" takes to come back after a car's "done")
  if (!swap) card.querySelectorAll('.vbody > .vacts:last-child > :is(.addpart, .editveh)').forEach(e => e.animate([{opacity: 0}, {opacity: 1}], {delay: VEH_MS, duration: VED_MS, easing: EASE, fill: 'backwards'}));
  const row = id && card.querySelector(`.ptap[data-p="${CSS.escape(id)}"]`), r = row && row.closest('li');
  if (r) { const h1 = r.getBoundingClientRect().height; r.style.overflow = 'hidden'; r.animate([{height: h0 + 'px'}, {height: h1 + 'px'}], {duration: VEH_MS, easing: VEH_EASE}).onfinish = () => { r.style.overflow = ''; };
    row.animate([{opacity: 0}, {opacity: 1}], {duration: VEH_MS, easing: VEH_EASE}); return; }
  // (no row to fold to: a gap of the row's height closes, under the last item)
  const acts = card.querySelector('.vbody > .vacts:last-child'); if (!acts) return;
  // (the card's row comes up by its own margin, from where it was (measured before and after the redraw), not by a block put in over it: in a card with
  // nothing else in its body the block made the row a second child, so it drew its line 4px under the body's own (two lines) and sat 5px low till the block was gone)
  const b1 = rowB(), d = b0 != null && b1 != null ? b0 - b1 : h0, m = parseFloat(getComputedStyle(acts).marginTop) || 0;
  if (Math.abs(d) > .5) acts.animate([{marginTop: m + d + 'px'}, {marginTop: m + 'px'}], {duration: VEH_MS, easing: VEH_EASE});
}
// a press anywhere off the open row (and its calendar) closes it
// (pressing "edit vehicle" while an item was open did nothing: the row was closed on the press, which draws the page again, so the button pressed was gone
// by the time its click came and nothing happened. the press only marks the row to close; it closes as the click goes through (before the click's own action, which
// then finds the page as it will be), or once the press is let go without one (a swipe))
let iedOff = false;
// (a press on the row's own "done" or "delete" doesn't save as the box loses the keys either (iedOwn): that save drew the page again under the pointer, the button pressed was gone
// before its click, and "done" took a second press. the row's closing saves it, as a press outside does)
let iedOwn = false;
addEventListener('pointerdown', e => { iedOff = false; iedOwn = !!(IED && !IED.done && ((IED.ok && IED.ok.contains(e.target)) || (IED.del && IED.del.contains(e.target)))); if (!IED || IED.done) return; if (IED.li.contains(e.target) || (IED.del && IED.del.contains(e.target)) || (IED.ok && IED.ok.contains(e.target)) ||   /* ("done" closes the row itself: closed on the press, the page was drawn again under the finger and a phone's click landed on "edit vehicle", back in done's place) */ e.target.closest('.dpop, .toast')) return; iedOff = true; }, true);
addEventListener('click', () => { if (iedOff) { iedOff = false; iedClose(); } }, true);
['pointerup', 'pointercancel'].forEach(t => addEventListener(t, () => { if (iedOff) setTimeout(() => { if (iedOff) { iedOff = false; iedClose(); } }, 0); }, true));
