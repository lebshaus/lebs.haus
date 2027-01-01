const STATES = ['alabama', 'alaska', 'arizona', 'arkansas', 'california', 'colorado', 'connecticut', 'delaware', 'district of columbia', 'florida', 'georgia', 'hawaii',
  'idaho', 'illinois', 'indiana', 'iowa', 'kansas', 'kentucky', 'louisiana', 'maine', 'maryland', 'massachusetts', 'michigan', 'minnesota', 'mississippi', 'missouri',
  'montana', 'nebraska', 'nevada', 'new hampshire', 'new jersey', 'new mexico', 'new york', 'north carolina', 'north dakota', 'ohio', 'oklahoma', 'oregon',
  'pennsylvania', 'rhode island', 'south carolina', 'south dakota', 'tennessee', 'texas', 'utah', 'vermont', 'virginia', 'washington', 'west virginia', 'wisconsin', 'wyoming'];
// canada: its provinces and territories, a section of their own at the end of the state list. each one's registration paper by its own name, where a us state's is the title:
// ontario, nova scotia and newfoundland and labrador call it a permit, the rest a certificate. their miles are kilometers (the card says km; the number is kept as typed)
const PROVINCES = [['alberta', 'certificate'], ['british columbia', 'certificate'], ['manitoba', 'certificate'], ['new brunswick', 'certificate'], ['newfoundland and labrador', 'permit'],
  ['northwest territories', 'certificate'], ['nova scotia', 'permit'], ['nunavut', 'certificate'], ['ontario', 'permit'], ['prince edward island', 'certificate'], ['quebec', 'certificate'],
  ['saskatchewan', 'certificate'], ['yukon', 'certificate']];
const PROV = dict(Object.fromEntries(PROVINCES)), isCA = st => !!PROV[String(st || '').toLowerCase()], titleWord = st => PROV[String(st || '').toLowerCase()] || 'title';
// the place a car's mileage and price are counted in (a province's: km and CAD): its own state, with or without a plate. a dealer's listing with no plate
// typed and no state is shown on the dealer's first place (see vehCard), so it is counted there too. st, plate: the car's;
// dlr: a dealer's listing; places: that dealer's own ([state, name]). the card, the editor's mileage, an import's units and the again picker all read it here
const unitPlace = (st, plate, dlr, places) => String(st || '') || (dlr && !plate ? String(((places || []).find(x => x && x[0]) || [])[0] || '') : '');
// each one's two-letter postal code, in the same order (usps; canada post for the provinces): typed into the state list, "tx" goes to texas
const STATE_AB = 'al ak az ar ca co ct de dc fl ga hi id il in ia ks ky la me md ma mi mn ms mo mt ne nv nh nj nm ny nc nd oh ok or pa ri sc sd tn tx ut vt va wa wv wi wy'.split(' ');
const PROV_AB = 'ab bc mb nb nl nt ns nu on pe qc sk yt'.split(' ');
const stateOpts = cur => STATES.map((s, i) => `<option value="${s}" data-ab="${STATE_AB[i]}" ${s === cur ? 'selected' : ''}>${s}</option>`).join('') + `<optgroup label="canada">${PROVINCES.map(([s], i) => `<option value="${s}" data-ab="${PROV_AB[i]}" ${s === cur ? 'selected' : ''}>${s}</option>`).join('')}</optgroup>`;
const PLATE_NO_STATE = 'STATE';
// plate looks: [value, chip label, only for this state (or these states)]. oklahoma's sand plate (#f8f1de, black text) and okstar (solid #ac1e23 red, OKLAHOMA and the number in white, 3 letters ★ 3 letters). california's legacy plates: cablack (1963, gold on black), cablue (1970, gold on blue). oregon's pacific wonderland (orpacific): california's legacy blue plate in oregon's navy, #00285c, the same gold
const PLATE_STYLES_ALL = [['standard', 'default'], ['basic', 'basic'], ['california', 'california', ['oklahoma', 'california']], ['sand', 'sand', 'oklahoma'], ['okstar', 'oklahoma', 'oklahoma'], ['okbird', 'scissortail', 'oklahoma'], ['okmonarch', 'monarch', 'oklahoma'], ['montana', 'centennial', 'montana'], ['florida', 'florida', 'florida'], ['caregistration', 'registration', 'california'], ['coregistration', 'registration', 'colorado'], ['coadopt', 'adopt', 'colorado'], ['coski', 'ski country', 'colorado'], ['ondealer', 'dealer', 'ontario'], ['cablack', 'legacy black', 'california'], ['cablue', 'legacy blue', 'california'], ['orpacific', 'pacific wonderland', 'oregon'], ['capress', 'press', 'california'], ['caolympic', '1984', 'california'], ['njanimal', 'animal friendly', 'new jersey'], ['riwave', 'wave', 'rhode island'], ['nv2001', '2001 - 2016', 'nevada'], ['mdshield', 'shield', 'maryland'], ['inblackout', 'blackout', 'indiana'], ['vascenic', 'scenic', 'virginia'], ['cawhale', 'whale', 'california'], ['cagolden', 'golden state', 'california'], ['camoto', 'motorcycle', 'california'], ['txblack', 'black', 'texas'], ['txblackout', 'blackout', 'texas'], ['nvtahoe', 'lake tahoe', 'nevada'],
  // the plate a state had before its present one, under the state's own name for it where it has one: a state's new plate is its default, and the one it replaced stays a look to pick
  ['ohpride', 'pride', 'ohio'], ['albeach', 'beach', 'alabama'], ['pakeystone', 'keystone', 'pennsylvania'], ['scpalmetto', 'palmetto', 'south carolina'], ['scliberty', 'liberty', 'south carolina'], ['abrose', 'wild rose country', 'alberta'],
  // the plain plates a state issues beside its own: one flat color and the lettering, no picture. "blackout" is one look for every state whose black plate has the name along the top
  // (south carolina's has it along the bottom, so it is its own); a black plate a state calls something else (delaware's and utah's black and white, michigan's legacy black) is its own
  // look under that name and wears the same class (STYLE_CLS). each color is measured on the state's own sample picture (the css says which)
  ['blackout', 'blackout', ['alabama', 'colorado', 'iowa', 'kansas', 'minnesota', 'mississippi', 'nebraska', 'north dakota', 'wisconsin']], ['scblackout', 'blackout', 'south carolina'],
  ['coblue', 'blue', 'colorado'], ['cored', 'red', 'colorado'], ['cogreen', 'green', 'colorado'], ['deblack', 'black and white', 'delaware'],
  ['miblack', 'legacy black', 'michigan'], ['miblue', 'legacy blue', 'michigan'], ['miwater', 'water wonderland', 'michigan'], ['miwinter', 'water-winter wonderland', 'michigan'],
  ['nv1982', 'circa 1982', 'nevada'], ['nmturq', 'turquoise', 'new mexico'], ['okblue', 'blue', 'oklahoma'], ['okgray', 'gray', 'oklahoma'], ['okpink', 'pink', 'oklahoma'],
  ['okyellow', 'yellow', 'oklahoma'], ['utblack', 'black and white', 'utah'], ['wiretro', 'retro yellow', 'wisconsin'],
  // nebraska's colors, the older plates still on the road (massachusetts's green, new york's empire two), and the plates states give old cars, off-road and electric vehicles, each under its state's name
  // for it (arizona's is one look for its historic, classic and horseless carriage plates, oregon's for its antique, special interest and class plates: the same but for a legend)
  ['neblue', 'blue', 'nebraska'], ['negreen', 'green', 'nebraska'], ['nescarlet', 'scarlet and cream', 'nebraska'], ['magreen', 'green', 'massachusetts'], ['nyempire', 'empire', 'new york'], ['nygold', 'empire gold', 'new york'],
  ['azcopper', 'copper', 'arizona'], ['cahorseless', 'horseless carriage', 'california'], ['cohorseless', 'horseless carriage', 'colorado'], ['flantique', 'antique', 'florida'], ['flhorseless', 'horseless carriage', 'florida'],
  ['ilantique', 'antique', 'illinois'], ['ilexpanded', 'expanded-use antique', 'illinois'], ['mtvintage', 'vintage', 'montana'], ['orgold', 'gold', 'oregon'], ['rielectric', 'electric / hybrid', 'rhode island'],
  ['utohv', 'off-highway vehicle', 'utah'], ['vablack', 'antique black', 'virginia'], ['vayellow', 'antique yellow', 'virginia'], ['wicollector', 'collector', 'wisconsin'], ['wihobbyist', 'hobbyist', 'wisconsin'], ['wypioneer', 'pioneer', 'wyoming']];
const PLATE_STYLES = PLATE_STYLES_ALL.map(x => x[0]);
// the looks a "stickers" chip is offered on (REG_CHIP: a state's looks that can wear them, switched on and off in the plate's card; 'standard' is the state's own plate)
const REG_CHIP = dict({california: ['standard', 'cablack', 'cablue', 'cagolden', 'cawhale', 'caolympic', 'capress'], washington: ['standard']});
const regChip = (st, style) => (REG_CHIP[st] || []).includes(style);
const REG_LOOKS = ['caregistration', 'coregistration', 'camoto'];   // (the looks that carry registration stickers: see plateSheet)
const styleFor = (x, st) => !x[2] || [].concat(x[2]).includes(st);   // a look can belong to one state or a few
// a state can list its looks in its own order (anything not listed keeps the usual order, after these)
// ("basic": plain white, black lettering, for every state; always second, right after default)
const CHIP_ORDER = dict({california: ['standard', 'basic', 'cablack', 'cablue', 'cagolden', 'cawhale', 'caolympic', 'capress', 'camoto'], oklahoma: ['standard', 'basic', 'okbird', 'okmonarch', 'sand', 'okblue', 'okgray', 'okpink', 'okyellow', 'california'], montana: ['standard', 'basic', 'montana', 'california']});
// looks only the admin is offered for a state (california's plate on an oklahoma plate)
const ADMIN_ONLY = dict({oklahoma: ['california']});
// looks nobody can pick any more: one stays only on a garage that already wears it; it's out of the chips, the random plates, and /plates
const RETIRED = [];
const chipRank = (st, s) => { const o = CHIP_ORDER[st] || [], i = o.indexOf(s); return i < 0 ? o.length + PLATE_STYLES.indexOf(s) : i; };
// (california's "registration" look has no chip of its own since the "stickers" chip: it is the default plate with that chip on. the look stays, for cars saved with it and the plates page)
const plateChips = (st, style) => PLATE_STYLES_ALL.filter(x => styleFor(x, st) && x[0] !== STATE_OWN[st] && x[0] !== 'caregistration' && (!RETIRED.includes(x[0]) || style === x[0]) && (isAdmin() || !(ADMIN_ONLY[st] || []).includes(x[0]))).sort((a, b) => chipRank(st, a[0]) - chipRank(st, b[0])).map(([s, t]) => `<button class="chip ${style === s ? 'on' : ''}" data-s="${s}">${t}</button>`).join('');   // what the preview says before a state is picked ('' for blank)
// license plate card: state, number, style
function plateSheet(v){
  const r = v.raw, has = !!r.plate;
  const st0 = STATES.includes(r.state) || isCA(r.state) ? r.state : '';
  let style = PLATE_STYLES.includes(r.plate_style) ? r.plate_style : 'standard';
  { const f = PLATE_STYLES_ALL.find(x => x[0] === style); if (f && !styleFor(f, st0)) style = 'standard'; }
  if (style === STATE_OWN[st0]) style = 'standard';   // (a california plate saved as "california" is its default now)   // a state-only look needs its state
  // (california's "registration" look is its default plate with the stickers switched on: a car saved with it opens that way, and is saved that way)
  let stk = !!r.reg_tag || REG_LOOKS.includes(style); if (style === 'caregistration') style = 'standard';
  plateSel = v.id; render();
  sheetOnClose = () => { plateSel = null; render(); };
  // a look with registration stickers (REG_LOOKS): picking it is what shows them. the plate then carries the registration's month and year for everyone who
  // sees it (reg_tag, saved in the clear; the full date stays locked), from the car's own date (this device) or the month and year already shown. with no date, no
  // stickers until one is added in the editor (which keeps reg_tag in step). (since then the stickers are a chip of their own on the looks that can wear them, REG_CHIP below)
  const tagOf = v.reg ? v.reg.slice(0, 7) : v.regTag || '', dlrCar = !!r.dealer;
  const stkNow = st => !dlrCar && (REG_LOOKS.includes(style) || (stk && regChip(st, style))), stkRow = st => tagOf && !dlrCar && regChip(st, style);
  const pvV = st => Object.assign({}, v, {regTag: stkNow(st) ? tagOf : ''});
  openSheet(`
    <div class="sheet-h">license plate · ${esc(v.name)}</div>
    <div class="pprev"><span class="plate big ${plateCls(style, st0)} ${(r.plate || '').replace(/\s/g, '').length >= 8 ? 'p8' : ''}" id="pv"><small class="${st0 ? '' : 'ph'}">${st0 ? plateTop(st0, plateCls(style, st0), pvV(st0)) : esc(PLATE_NO_STATE || '\u00a0')}</small><b>${plateNum((r.plate || '').toUpperCase(), plateCls(style, st0))}</b></span></div>
    <label class="pdate"><span>state</span><select id="pst"><option value="" ${st0 ? '' : 'selected'} disabled>pick one</option>${stateOpts(st0)}</select></label>
    <label class="pdate"><span>plate number</span><input id="pnum" class="pin" placeholder="abc123" value="${esc((r.plate || '').toLowerCase())}" maxlength="8" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="done"></label>
    <div class="pgh"><b>style</b></div>
    <div class="chips" id="psty">${plateChips(st0, style)}</div>
    <div id="pstk" ${stkRow(st0) ? '' : 'hidden'}><div class="pgh"><b>registration</b></div><div class="chips"><button type="button" class="chip ${stk ? 'on' : ''}" id="pstkc" aria-pressed="${stk}">stickers</button></div></div>
    <button class="primary" id="ok">save plate</button>
    ${has ? `<button type="button" class="dellink" id="del">remove plate</button>` : ''}`, b => {
    const g = id => b.querySelector(id), pv = g('#pv');
    const draw = () => { pv.className = 'plate big ' + plateCls(style, g('#pst').value) + (g('#pnum').value.replace(/\s/g, '').length >= 8 ? ' p8' : '')   ; const sm = pv.querySelector('small'); sm.innerHTML = g('#pst').value ? plateTop(g('#pst').value, plateCls(style, g('#pst').value), pvV(g('#pst').value)) : esc(PLATE_NO_STATE || '\u00a0'); sm.classList.toggle('ph', !g('#pst').value); g('#pstk').hidden = !stkRow(g('#pst').value); pv.querySelector('b').innerHTML = plateNum(g('#pnum').value.trim().toUpperCase(), pv.className); fitPlates(pv.parentElement); };
    if (!has && DESK()) g('#pnum').focus();   // (a new plate: the cursor is in the number on a computer. a phone's keyboard stays down, so the whole card shows and the state can be picked first)
    // the number is typed in lowercase like every other field; only the plate itself shows capitals
    g('#pnum').oninput = () => { const x = g('#pnum').value.toLowerCase().replace(/[☆⭐✭✮✯✰★]/g, '★').replace(/[^a-z0-9 \-★#]/g, ''); if (x !== g('#pnum').value) g('#pnum').value = x; g('#pnum').closest('.pdate').classList.remove('bad'); draw(); };
    g('#pst').onchange = () => {
      g('#pst').closest('.pdate').classList.remove('bad');
      const st = g('#pst').value, f = PLATE_STYLES_ALL.find(x => x[0] === style);
      if ((f && !styleFor(f, st)) || style === STATE_OWN[st]) style = 'standard';   // a state-only look goes back to default when the state changes (and a state's own plate is its default)
      g('#psty').innerHTML = plateChips(st, style); draw();
    };
    g('#psty').onclick = e => { const c = e.target.closest('.chip'); if (!c) return; style = c.dataset.s; b.querySelectorAll('#psty .chip').forEach(x => x.classList.toggle('on', x === c)); draw(); };
    g('#pstkc').onclick = () => { stk = !stk; g('#pstkc').classList.toggle('on', stk); g('#pstkc').setAttribute('aria-pressed', stk); draw(); };
    const go = () => {
      const n = g('#pnum').value.trim().toUpperCase();
      if (!g('#pst').value) { g('#pst').closest('.pdate').classList.add('bad'); return; }
      if (!n) { g('#pnum').closest('.pdate').classList.add('bad'); g('#pnum').focus(); return; }
      closeSheet(); gOp({kind: 'vehicle', id: v.id, fields: {plate: n, state: g('#pst').value, plate_style: style, ...(dlrCar ? {} : {reg_tag: stkNow(g('#pst').value) && tagOf ? tagOf : null})}});
    };
    g('#ok').onclick = go;
    g('#pnum').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
    if (has) armDelete(g('#del'), 'the plate number, state and style all go.', () => { closeSheet(); gOp({kind: 'vehicle', id: v.id, fields: {plate: '', state: '', plate_style: '', reg_tag: null}}); }, 'confirm remove');   // (two taps, like deleting an item)
  });
}
// adding asks only for the basics; plate, items, vin, title and dates come later
function flashSwitch(p){
  const s = main.querySelector(`.switch[data-act=ptog][data-p=${p}]`); if (!s) return;
  const row = s.closest('.row'); row.scrollIntoView({block: 'center', behavior: 'smooth'});
  if (ME && ME.color) s.style.setProperty('--fc', ACC_OPT && ME.plain ? 'var(--accent)' : ME.color);   // (the ring in your own color: the site's accent when they've turned accents in their color off)
  s.classList.remove('flash'); void s.offsetWidth; s.classList.add('flash');
  setTimeout(() => s.classList.remove('flash'), 2000);
}
// a computer with room beside the vehicle card: the exterior's own-color panel moves into a card of its own to the right ("custom exterior color"),
// sliding out from behind the main card; + interior and + stripes sit in it, and their pickers are cards that slide down out of it.
// room: a 360px phone's sheet (the smallest the picker is laid out for), 12px from the main card and 16px from the window's edge, on each side
const VEH_WIP = true;   // (see vehSheet)
const SIDE_MIN = 360, SIDE_MAX = 390, SIDE_T = '.6s cubic-bezier(.45,0,.25,1)';   // (as wide as a 390 phone's sheet at most; things arriving: .6s)
let sideRO = null;
function sideRoom(){ const r = sheet.getBoundingClientRect(); return Math.min(SIDE_MAX, r.left - 12 - 16); }
function sidePos(){
  const sd = document.getElementById('side'); if (!sd || !sd.classList.contains('live')) return;
  const r = sheet.getBoundingClientRect(), w = Math.max(SIDE_MIN, sideRoom());
  const nv = document.querySelector('nav'), nb = nv && nv.getBoundingClientRect().height ? nv.getBoundingClientRect().top - 12 : innerHeight - 32;   // (in the garage: 12px above the tab bar, the gap between cards; over the dimmer: the main card's own 32px)
  const inl = sheet.classList.contains('inl'); sd.classList.toggle('pg', inl);
  const dx = inl ? scrollX : 0, dy = inl ? scrollY : 0;   // (in the garage they sit in the page, like the card, and scroll with it: no catching up after each scroll)
  Object.assign(sd.style, {left: r.right + dx + 'px', top: r.top + dy + 'px', width: w + 12 + 'px', maxHeight: inl ? 'none' : Math.max(0, innerHeight - 32 - r.top) + 'px'});   // (in the page nothing is cut: the page scrolls)
  sd.querySelectorAll('.scard').forEach(c => { c.style.paddingTop = getComputedStyle(sheet).paddingTop; });   // (its heading on the main card's heading line)
  const sl = document.getElementById('sidel'); if (sl && sl.classList.contains('live')) {
    const bot = inl ? nb : innerHeight - 32; sl.classList.toggle('pg', inl);   // (12px above the tab bar: the gap between cards)
    Object.assign(sl.style, {left: r.left - w - 12 + dx + 'px', top: r.top + dy + 'px', width: w + 12 + 'px', height: Math.max(inl ? r.height : 0, bot - r.top) + 'px'});   // (in the page: down to just above the tab bar, and never shorter than the main card)
    sl.querySelectorAll('.scard').forEach(c => { c.style.paddingTop = getComputedStyle(sheet).paddingTop; });
  }
}
function sideAnim(w, show, axis){
  sidePos(); const c = w.firstElementChild, still = SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
  clearTimeout(w._t); if (show) w.hidden = false;
  const done = () => { w.style.transition = w.style.height = c.style.transition = c.style.transform = ''; if (!show) w.hidden = true; if (sheet.classList.contains('inl')) inlFit(); };   // (the page grows to hold a taller column)
  if (still) { done(); return; }
  const r = c.getBoundingClientRect(), h = w.getBoundingClientRect().height || r.height + 12;
  const off = axis === 'x' ? `translateX(${-(r.width + 12)}px)` : axis === 'xl' ? `translateX(${r.width + 12}px)` : `translateY(${-(r.height + 12)}px)`;   // (xl: the left card, out to the left)   // (out from behind the main card / the card above, past the 12px between them)
  const tall = axis === 'y';   // (sideways, its height is there from the start: the side column clips what's past its own bottom, and growing would cut the card off while it slides)
  w.style.transition = c.style.transition = 'none';
  if (tall) w.style.height = (show ? 0 : h) + 'px'; c.style.transform = show ? off : 'none';
  w.getBoundingClientRect();
  w.style.transition = tall ? 'height ' + SIDE_T : ''; c.style.transition = 'transform ' + SIDE_T;
  if (tall) w.style.height = (show ? h : 0) + 'px'; c.style.transform = show ? 'none' : off;
  w._t = setTimeout(done, 600);
}
