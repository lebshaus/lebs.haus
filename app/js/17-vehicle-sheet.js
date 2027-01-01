function vehSheet(v, o){
  const FIX = o && o.dlr || null;   // (the admin on a dealer's listing, see dlrFix: a dealer's editor, saved by FIX.save; no mark as sold, purchase rows, private rows or delete)
  const DLR = !!(ME && ME.kind === 'dealer') || !!FIX;   // (a dealer account: the card adds the listing's details)
  // ONE (everyone but dealer accounts): adding asks only for what's needed, year make model and the exterior, and nothing else. once it's added, its details are offered one time
  // (FRESH: the list of parts by name, headed "style" and "details", each opening right under its name, one at a time; "done" saves, a tap away skips it all).
  // "edit vehicle" is that same list with the name, the exterior, mark as sold and delete. the car's card never asks for anything
  const whNamed = h => ([...WHEEL_PTS, ...ptsAll(), ...P911, ...EXT_COLORS].find(c => hex6(c[1]) === h) || [])[0] || '';   // (the wheels' own finishes first, as their boxes search them)   // (a hex's name, where a named paint or a basic dot has that hex: for a dealer's second wheel color and outline)
  const OLD = DLR && (!VEH_WIP || !!FIX);   // (the dealer's older card over the page, its listing boxes in a grid: only the admin on a listing that isn't an account's car, see dlrFix. a dealer account's own cars are edited in the car's card like anyone's, with the listing's own parts: price, mileage, stock no., listing link; no title, no registration)
  const ONE = VEH_WIP && !OLD, FRESH = ONE && !!v && !!(o && o.fresh), AUTO = ONE && !!v && !!(o && o.auto),   // (AUTO: the editor opening by itself right after the car was added)
     BAS = '<button type="button" class="accx pkb" hidden>basic colors</button>';   // (basic colors: back to the dots from the square)
  // VEH_WIP: the in-garage add (cars merging into the card) and the side cards (named colors, more details). false turns both off (the old centered card)
  // (a phone adds in the garage too, the same card as a computer's, where it kept the old sheet from the bottom. the side cards stay a computer's:
  // a phone's named colors take the square's place, see twoUp)
  if (!v && VEH_WIP) { if (inlBusy || sheet.classList.contains('inl')) return; sheetInl = inlTarget(); }   // (already out, or on its way: a second tap does nothing)   // adding, in the garage: the cars merge into the add vehicle card right there
  const ed = !!v, r = ed ? Object.assign({}, v.raw, secOf(v.raw)) : {}, t = todayISO();   // (vin, title no, registration and sold price: opened from their locked blob)
  // (the mileage in km where the car is counted in a province, by the card's rule, unitPlace: its own state, or a dealer's listing with no plate typed and no state
  // on the dealer's first place. it read the car's state alone, so such a listing's row said miles while its card said km)
  const KM = isCA(unitPlace(r.state, r.plate, DLR, FIX ? dlrPlaces : ME && ME.dealer && ME.dealer.places));
  const slk = CRY.st === 'lost' || (ed ? secLocked(v.raw) : CRY.st === 'locked');   // (locked on this device: those four can't be shown or changed until it's unlocked)
  // (an open car with none of the four locked, on a device without the key (signed in with a link): nothing to unlock, so its boxes are offered as usual;
  // the first one wanted asks for the password, which the new ones are locked with, and then opens)
  const keyAsk = go => () => { if (CRY.st === 'locked' && ME && ME.dk && !CRY.key) crySheet('add', go); else go(); };
  // (go once this device has the key, where the account has one: the password to unlock, or the recovery key where the password was changed since)
  const keyFor = go => () => { if (CRY.key || !(ME && ME.dk)) go(); else if (CRY.st === 'lost') cryRecoverSheet(undefined, go); else crySheet(ed && secLocked(v.raw) ? 'unlock' : 'add', go); };
  let sold = r.status === 'sold', pend = r.status === 'pending';   // (pend: a dealer's sale under way)
  // purchase date can't be hidden from anyone, so it sits up top under the color: always when editing, and on desktop when adding too
  const dateUp = ed;   // adding: purchase date sits under purchase price in "add more details" (phones and computers alike)
  // who sees each field: a green dot (others see it) or red (only you), from the settings that actually control it
  const priv = !!(ME && ME.private), vdot = red => `<i class="vis ${red ? 'r' : 'g'}" title="${red ? 'only you' : 'others see it'}"></i>`;
  const priceRed = priv || !!(ME && ME.hide_prices), dateRed = priv || !!(ME && ME.hide_owned), soldRed = dateRed || !!(ME && ME.hide_sold);
  // the sold price: public (r.sold_pub: anyone who can see the car sees it, whatever "hide prices" says) or private (r.sold_for, opened from the locked blob). the
  // "public" pill in its box says which; its dot is green only where others can see it at all (not in a private garage, nor with sold vehicles hidden)
  const spPub0 = r.sold_pub != null, spAmt0 = spPub0 ? r.sold_pub : r.sold_for, spRed = pub => !pub || priv || !!(ME && ME.hide_sold);
  const vbRow = `<label class="pdate vbup"><span>${vdot(dateRed)}purchase date</span><input id="vb" type="date" value="${esc(r.bought || '')}" max="${t}" data-clear="1"></label>`;
  // editing: the public line sits over purchase date, sold date and price (all three are public), and on a wide screen they share rows
  const pubLine = `<div class="pgh st vleg"><b class="vhd">more details</b><span><i class="vis g"></i>others see it</span><span><i class="vis r"></i>only you</span></div>`;
  const priceRow = OLD ? '' : `<label class="pdate"><span>${vdot(priceRed)}${DLR ? 'price' : 'purchase price'}</span><input id="vpr" class="pin" inputmode="decimal" placeholder="$0" autocomplete="off" value="${r.price ? '$' + moneyTxt(r.price) : ''}"></label>`;
  // ("pts " before a paint's name and "cxx " before an interior's are the pills beside the name boxes: switched on or off there, not part of the name typed)
  // (any program's word, 14p-programs.js; the pill offers the saved one, or the one for the car's make and year)
  const pW0 = ONE ? progSplit(r.paint_name, r.name)[0] : '', aW0 = ONE ? progSplit(r.accent_name, r.name)[0] : '', iW0 = ONE ? progSplit(r.interior_name, r.name)[0] : '';
  const pW = pW0 || progFor(r.name, 'paint'), aW = aW0 || progFor(r.name, 'int'), iW = iW0 || progFor(r.name, 'int');
  const ptsF = !!pW0, pname = ONE ? progStrip(r.paint_name || '', r.name) : r.paint_name || '';
  const accF = !!aW0, aname = ONE ? progStrip(r.accent_name || '', r.name) : r.accent_name || '';   // (the stripes' or accent's "cxx", kept as the interior's is)
  const cxxF = !!iW0, iname = ONE ? progStrip(r.interior_name || '', r.name) : r.interior_name || '';
    let privHTML0 = [];
    const privHTML = (() => {   // vin, title no and registration: a filled one shows as its box; an empty one is a small "+ vin" bubble that opens the box when tapped
    const fs = [['vin', r.vin, `<label class="pdate"><span>${vdot(true)}vin</span><input id="vvin" class="pin up" placeholder="only you see this" value="${esc(r.vin || '')}" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>`],
      ['title no', r.title, `<label class="pdate"><span>${vdot(true)}title no</span><input id="vt" class="pin up" placeholder="only you see this" value="${esc(String(r.title || '').toUpperCase())}" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>`],
      ['registration expires', r.reg_expires, `<label class="pdate"><span>${vdot(true)}registration<span class="rx"> expires</span></span><input id="vr" type="date" value="${esc(r.reg_expires || '')}" data-clear="1"></label>`]];
    privHTML0 = fs.map(x => x[2]);   // (the three boxes on their own, for the editor's own parts)
    const chips = fs.map(([n, v], i) => v || ONE ? '' : `<button type="button" class="pchip plus" data-i="${i}">+ ${n}</button>`).join('');
    // (a new car, on a device without the key: nothing to unlock, so the chip says add, and the password it asks for locks the new ones)
    if (slk) return `<div class="privbox"><div class="pchips"><button type="button" class="pchip" id="unl"${ed ? '' : ' data-add="1"'}>${ed ? 'unlock' : 'add'} vin, title no and registration</button></div></div>`;   // (locked on this device)
    return `<div class="privbox">${fs.map(([n, v, h], i) => `<div class="pfold" data-i="${i}" ${v || ONE ? '' : 'hidden'}>${h}</div>`).join('')}${chips ? `<div class="pchips">${chips}</div>` : ''}</div>`; })();
  const oneHTML = !ONE ? '' : (() => {
    // (a dealer's car keeps these in its listing, `dealer`: its brakes by a word there, 'pccb', 's' (red) or a caliper color's name, here the picker's dot of that name)
    const dd = DLR ? r.dealer || {} : null, dpm = dd ? String(dd.brakes || '').match(/^pccb ([a-z]+)$/) : null, dbk = dd && dd.brakes ? BRK_COLORS.find(c => c[0] === (dpm ? dpm[1] : dd.brakes === 's' ? 'red' : dd.brakes)) : null;   // ("pccb black": the black dot; it stays ceramics unless another dot is picked, see the save)
    // (a dealer's wheels can be two colors: the first is the wheels' own picker, the second a row of the same dots under it, opened by "+ second color"; one name for both)
    // (everyone's wheels can be two colors now, a dealer's in `dealer`, anyone else's in `specs`; the outline is gone, for everyone)
    const w0 = dd ? dd.wheel : (r.specs || {}).wheel, tw = Array.isArray(w0) && Array.isArray(w0[0]) ? w0 : null, wh2v = tw ? hex6(tw[0][1]) : '';
    // (no basic dots for the second color or the outline, only a custom hex or a named paint: one box takes a hex or a named paint's name; a name typed lists the paints that match, as pills to press)
    const whRow = (x, t, cur, plain) => `<div class="wh2row" data-x="${x}" data-v="${cur}" ${cur ? '' : 'hidden'}><div class="wh2h">${t}<button type="button" class="accx whxrm">remove</button></div><div class="whin"><i class="cs whsw" style="${cur ? 'background:' + cur : ''}"></i><input class="field" placeholder="hex or color name" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="60" value="${esc(cur ? (plain ? '' : whNamed(cur)) || cur : '')}" aria-label="${t}: a hex or a color's name"></div><div class="pchips whm" hidden></div></div>`;
    const wh2HTML = `<div class="wh2">${whRow('2', 'second color', wh2v)}<div class="pchips wh2chips" ${wh2v ? 'hidden' : ''}><button type="button" class="pchip plus" data-x="2">+ second color</button></div></div>`;
    // the same row for an interior's second color (a two-tone interior: the dot's right half, saved with the car) and for the color of a dealer's own row
    // (a whole dot before its value on the card): opened by its pill, a hex or a named color's name, "remove" takes the color alone
    const i2v = r.interior ? hex6(r.interior2) : '', xcv = dd && Array.isArray(dd.x) ? hex6(dd.x[2]) : '';
    const e2v = r.paint ? hex6(r.paint2) : '';   // (a two-tone paint's second color: its row in the exterior's part, offered while the paint's name is two colors' names)
    const twoHTML = (t, cur) => `<div class="wh2">${whRow('2', t === 'color' ? 'color' : 'second color', cur, true)}<div class="pchips wh2chips" ${cur ? 'hidden' : ''}><button type="button" class="pchip plus" data-x="2">+ ${t}</button></div></div>`;
    const sp = dd ? {miles: dd.miles, transmission: dd.transmission, engine: dd.engine, wheel: tw ? [tw[0][0], tw[1]] : dd.wheel, brake: Array.isArray(dd.brake) && typeof dd.brake[0] === 'string' ? dd.brake : dbk ? [dbk[1], dbk[0]] : null} : (s => s.wheel && Array.isArray(s.wheel[0]) ? {...s, wheel: [s.wheel[0][0], s.wheel[1]]} : s)(r.specs || {})   /* (a two-color wheel: the picker takes its first color) (dd.brake: a dealer's calipers in a color of their own, [hex, name]) */, col = x => Array.isArray(x) && typeof x[0] === 'string' ? x : null, wh = col(sp.wheel), bk = col(sp.brake);
    const rm = k => `<button type="button" class="accx" data-r="${k}">remove</button>`, bas = BAS;
    // each details row wears its dot(s) before its name: green where others see it, the site red where only the owner does (the boxes' own dots). purchase price and purchase date are a row each, with their own; miles and transmission show with the car (red only in a private garage); vin, title and registration are always the owner's alone.
    // style rows have none: everything in style always shows with the car, so there is nothing to tell apart
    const DOT = {ppr: vdot(priceRed), pdt: vdot(dateRed), mil: vdot(priv), unt: DLR ? vdot(priv) : '', stk: vdot(true), lnk: vdot(priv),   /* (a stock number isn't on the card, and no one else is sent it) */   /* (transmission had a dot left from when it was in details; spec's rows have none) */ vin: vdot(true), tit: vdot(true), reg: vdot(true), prv: vdot(true), agn: vdot(priv || !!(ME && ME.hide_sold))};   // (again: others see it where they see sold vehicles, the earlier entry being one)
    const part = (k, t, h) => `<button type="button" class="rowbtn onerow" data-k="${k}" aria-expanded="false"><span>${DOT[k] || ''}${t}</span><span class="orv"><i hidden></i><small></small></span></button><div class="onep" data-k="${k}" hidden>${h}</div>`;
    // (the flags, pts for the paint and cxx for the interior, are pills at the right of their name boxes: see pickHTML)
    const P = {ext: ['exterior', ed ? twoHTML('second color', e2v).replace('class="wh2"', 'class="wh2 ext2"') : ''],   // (editing: the paint's second color, under the exterior's picker, which joins the part ahead of it)
      int: [intWord(r.name, r.state, r.plate_style), pickHTML('pint', bas + rm('int'), INT_COLORS, r.interior, '', iname, undefined, iW, cxxF) + twoHTML('second color', i2v)], str: [r.accent && r.accent_kind !== 'accent' ? 'stripes' : 'accent', pickHTML('pacc', bas + rm('str'), EXT_COLORS, r.accent, '', aname, undefined, aW, accF) + '<div class="pchips acck"><button type="button" class="pchip" data-ak="accent">accent</button><button type="button" class="pchip" data-ak="stripes">stripes</button></div>'],   // (the exterior's second color is an accent, which can be said to be stripes: see accKind)
      whl: ['wheels', pickHTML('pswh', bas + rm('whl'), EXT_COLORS, wh ? wh[0] : '', '', wh ? wh[1] || '' : '') + wh2HTML], brk: ['brakes', pickHTML('psbk', bas + rm('brk'), BRK_COLORS, bk ? bk[0] : '', '', bk ? bk[1] || '' : '')],
      trm: ['stripe trim', pickHTML('ptrm', bas + rm('trm'), EXT_COLORS, r.trim || '', '', r.trim_name || '')],
      wrp: ['wrap', pickHTML('pwrp', bas + rm('wrp'), EXT_COLORS, r.wrap || '', '', r.wrap_name || '')],   // (a wrap: its color is the card's bar and its name the card's line; the exterior stays the car's own paint)   // (the stripes' trim: a second color on their outer edges, drawn on the card's bar)   // (a pccb in a color of its own: its name box holds the color's name, "pccb" is put back before it when it's kept)
      // (a dealer's car: one row of its own naming, a label and its value ("market", "jdm"), in the brakes' place on the card: one or the other)
      cus: ['custom', `<label class="pdate"><span>label</span><input id="vdxk" class="pin" placeholder="market" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="12" value="${esc(dd && Array.isArray(dd.x) ? dd.x[0] || '' : '')}"></label><label class="pdate"><span>value</span><input id="vdxv" class="pin" placeholder="jdm" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="60" value="${esc(dd && Array.isArray(dd.x) ? dd.x[1] || '' : '')}"></label>${twoHTML('color', xcv)}`],
      ppr: [DLR ? 'price' : 'purchase price', priceRow],
      stk: ['stock no.', `<label class="pdate"><span>stock no.</span><input id="vdst" class="pin" placeholder="optional" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="20" value="${esc(dd ? dd.stock || '' : '')}"></label>`],
      unt: ['unit', `<label class="pdate"><span>unit</span><input id="vdun" class="pin" inputmode="numeric" placeholder="${DLR ? '076/600' : unitEg(r.name)}" autocomplete="off" spellcheck="false" maxlength="10" value="${esc(dd ? dd.unit || '' : sp.unit || '')}"></label>`],   // (a dealer's car: its build number) (a person's numbered car too, with the engine and transmission: see UNT)
      lnk: ['listing link', `<label class="pdate"><span>listing link</span><input id="vdu" class="pin" inputmode="url" placeholder="https://" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="300" value="${esc(dd ? dd.url || '' : '')}"></label>`], pdt: ['purchase date', vbRow],   // (a row each, each with its own dot: no "others see it / only you" line over them any more)
      mil: [KM ? 'km' : 'mileage', `<label class="pdate"><span>${DOT.mil}${KM ? 'km' : 'mileage'}</span><input id="vsm" class="pin" inputmode="numeric" placeholder="0" autocomplete="off" value="${sp.miles != null ? Number(sp.miles).toLocaleString('en-US') : ''}"></label>`],
      eng: ['engine', `<label class="pdate"><span>engine</span><input id="vse" class="pin" placeholder="4.0-liter flat six" data-tab autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="60" value="${esc(sp.engine || '')}"></label>`],   // (an engine, a spec of its own beside the transmission. the placeholder is an example, not a measured thing)
      trn: ['transmission', `<label class="pdate"><span>transmission</span><input id="vst" class="pin" placeholder="6-speed manual" data-tab autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="60" value="${esc(sp.transmission || '')}"></label>`],
      prv: ['vin, title, reg<span class="rgx">istration</span>', privHTML],
      // (again, a dealer's "alumni": the entry before this one, from this garage's sold vehicles. its choices are made as the editor opens and as the details change)
      agn: [agWord(DLR), `<label class="pdate"><span>${DOT.agn}${agWord(DLR)}</span><select id="vag"><option value="">none</option></select></label>`]};
    // vin, title and registration: each its own part and its own "+" pill (one "vin, title, registration" part only while they're locked on this device, for its unlock bubble)
    if (!slk) { delete P.prv; const [fv, ft, fr] = privHTML0; P.vin = ['vin', fv]; P.tit = [titleWord(r.state), ft.replace('title no</span>', titleWord(r.state) + '</span>')]; P.reg = ['registration', fr]; }
    const PRV = DLR ? [] : slk ? ['prv'] : ['vin', 'tit', 'reg'],   // (a dealer's car: no vin, title or registration at all, and so nothing locked to open)
          LST = DLR ? ['mil', 'unt', 'stk', 'lnk'] : [];   // (a dealer's car: no title, no registration; its listing's own parts)
    // (pills: the parts that are offered as "+ name" pills in one row under the list until they're wanted. a pill pressed becomes that part's own row, in its place in the list, opened;
    // a part with something in it is a row from the start, and one emptied or closed empty is a pill again)
    const list = (t, ks, opt, pills) => `<div class="pgh oneh" data-sec="${t}" role="button" tabindex="0" aria-expanded="true">${t}${opt ? '<span class="oopt">optional</span>' : ''}${t === 'details' ? '<span class="okey"><span><i class="vis g"></i>others see</span><span><i class="vis r"></i>only you see</span></span>' : ''}<small class="ohp" aria-hidden="true">+</small></div><div class="onelist">${ks.map(k => part(k, P[k][0], P[k][1])).join('')}${pills ? `<div class="pchips onechips" hidden>${pills.filter(k => ks.includes(k)).map(k => `<button type="button" class="pchip plus" data-pk="${k}" hidden><span class="chov" data-t="+ ${P[k][0].replace(/<[^>]*>/g, '')}">+ ${P[k][0]}</span></button>`).join('')}</div>` : ''}</div>`;
    if (!ed) return P.ext[1];   // (adding: only pts, which goes in with the exterior's square, hex and name)
    // ("style" is "spec" now, and holds the transmission and an engine with the colors (no others see / only you see dot on them, like the colors);
    // "details" is purchase price and date, vin, title and registration)
    // (no "+ stripes" pill among the spec's: six pills wrapped to two rows. the accent belongs to the paint: "+ accent" is in the exterior's own part,
    // and once there's one its row sits right under exterior's)
    // (engine before transmission, its pill and its row, as the car's card already shows them)
    const CUS = DLR ? ['cus'] : []; if (!DLR) delete P.cus;
    // (a person's car: "unit" is one of its specs, after the transmission, offered only while its name is a numbered car's (17u-numbered-cars.js). a dealer's is one of its listing's details)
    const UNT = DLR ? [] : ['unt'];
    return list('spec', FRESH ? ['wrp', 'str', 'trm', 'int', 'whl', 'brk', ...CUS, 'eng', 'trn', ...UNT] : ['ext', 'wrp', 'str', 'trm', 'int', 'whl', 'brk', ...CUS, 'eng', 'trn', ...UNT], false, FRESH ? ['wrp', 'str', 'trm', 'int', 'whl', 'brk', ...CUS, 'eng', 'trn', ...UNT] : ['trm', 'int', 'whl', 'brk', ...CUS, 'eng', 'trn', ...UNT]) + list('details', ['ppr', 'pdt', ...LST, ...PRV, 'agn'], false, [...(DLR ? ['ppr', 'pdt'] : []), ...LST, ...PRV, 'agn']); })();   // (mileage is a dealer's alone. transmission and vin / title / reg: "+" pills too until they're wanted, as the style parts)
  const HOST = o && o.host, shut = o && o.close ? o.close : closeSheet;   // (HOST: drawn inside the car's own card instead of a card over the page, see vedOpen)
  (HOST ? (html, mount) => { HOST.classList.toggle('vauto', AUTO); HOST.innerHTML = html; if (AUTO) { const h = HOST.querySelector('.oneh'); if (h) h.classList.add('otop'); } mount(HOST); fitPlates(HOST); deskControls(HOST); } : openSheet)(`
    <div class="sheet-h ${ed && !FRESH ? 'shrow' : ''}">${FRESH ? 'add details<span class="oopt">optional</span>' : ed && FIX ? 'edit vehicle' : ed ? `edit vehicle${''/* (a dealer's two pills are one word each, "pending" and "sold": with "mark as sold" the row ran past a phone's width, 365px of pills in 312) */}${DLR ? `<button type="button" class="soldbtn pendbtn dpill ${pend ? 'on' : ''}" id="pend" aria-pressed="${pend}" aria-label="mark as pending"><span class="s0">pending</span><span class="s1">pending</span></button>` : ''}<button type="button" class="soldbtn ${DLR ? 'dpill' : ''} ${sold ? 'on' : ''}" id="sold" aria-pressed="${sold}" aria-label="mark as sold"><span class="s0">${DLR ? 'sold' : 'mark as sold'}</span><span class="s1">sold</span></button>` : 'add vehicle'}</div>
    <div class="${FRESH ? 'frhide' : ONE && !ed ? 'onep addp' : 'vtop'}" ${FRESH ? 'hidden' : ''}><input id="vn" class="field" placeholder="year make model (2009 porsche 911 turbo)" value="${esc(r.name || '')}" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="80">
    ${pickHTML('pext', ONE && ed ? BAS : 'exterior' + (ONE ? BAS : ''), EXT_COLORS, r.paint, '', pname, undefined, ONE ? pW : '', ptsF)}</div>
    ${ONE ? '' : `<div class="pchips accchips" hidden><button type="button" class="pchip plus" data-f="int" ${r.interior ? 'hidden' : ''}>+ ${intWord(r.name, r.state, r.plate_style)}</button><button type="button" class="pchip plus" data-f="str" ${r.accent ? 'hidden' : ''}>+ stripes</button></div>
    <div class="accfold" data-f="str" ${r.accent ? '' : 'hidden'}>${pickHTML('pacc', 'stripes<button type="button" class="accx" data-f="str">remove</button>', EXT_COLORS, r.accent, '', r.accent_name || '')}</div>
    <div class="accfold" data-f="int" ${r.interior ? '' : 'hidden'}>${pickHTML('pint', intWord(r.name, r.state, r.plate_style) + '<button type="button" class="accx" data-f="int">remove</button>', INT_COLORS, r.interior, '', iname)}</div>`}
    ${OLD ? (() => {   // a dealer's car: its listing (price, miles, stock no., transmission, links, brakes) and wheels, drawn on its card
      const dd = r.dealer || {}, wh = Array.isArray(dd.wheel) && typeof dd.wheel[0] === 'string' ? dd.wheel : null, row = (id, t, val, ph, im) => `<label class="pdate"><span>${t}</span><input id="${id}" class="pin" ${im ? `inputmode="${im}"` : ''} placeholder="${ph}" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(val)}"></label>`;
      return `<div class="pgh apriv dlrh">listing</div><div class="pgrid">${row('vdp', 'price', r.price ? '$' + moneyTxt(r.price) : '', '$0', 'decimal')}${row('vdm', KM ? 'km' : 'miles', dd.miles != null ? Number(dd.miles).toLocaleString('en-US') : '', '0', 'numeric')}${row('vds', 'stock no.', dd.stock || '', 'optional')}${row('vdt', 'transmission', dd.transmission || '', '6-speed manual')}
        <label class="pdate"><span>brakes</span><select id="vdk">${[['', 'standard'], ['pccb', 'pccb'], ['s', 'red'], ...BRK_COLORS.filter(c => !['pccb', 'red'].includes(c[0])).map(c => [c[0], c[0]])].map(([k, t]) => `<option value="${k}" ${(dd.brakes || '') === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        ${row('vdu', 'listing link', dd.url || '', 'https://', 'url')}</div>
        <div class="pchips dwchips"><button type="button" class="pchip plus" id="dwadd" ${wh ? 'hidden' : ''}>+ wheels</button></div>
        <div class="accfold" data-f="whl" ${wh ? '' : 'hidden'}>${pickHTML('pwhl', 'wheels<button type="button" class="accx" data-f="whl">remove</button>', EXT_COLORS, wh ? wh[0] : '', '', wh ? wh[1] || '' : '')}</div>`; })() : ''}
    ${ed && !FIX ? `${ONE ? '' : pubLine + '<div class="pgrid">' + (sold ? vbRow + priceRow : priceRow + vbRow) + '</div>'}
    <div class="soldfold" ${sold ? '' : 'hidden'}><div class="pgrid">   ${''/* sold date and sold price: there when sold, slide in when "mark as sold" is tapped */}
      <label class="pdate"><span>${vdot(soldRed)}sold date</span><input id="vso" type="date" value="${esc(r.sold_on || '')}" max="${t}" data-clear="1"></label>${slk && !spPub0 ? '' : `<div class="pdate spbox"><label for="vsp">${vdot(spRed(spPub0))}<span class="spw">sold </span>price</label><button type="button" class="ptsp ptsflag spflag${spPub0 ? ' on' : ''}" aria-pressed="${spPub0}" aria-label="sold price public"><b>public</b></button><input id="vsp" class="pin" inputmode="decimal" placeholder="$0" autocomplete="off" value="${spAmt0 ? '$' + moneyTxt(spAmt0) : ''}"></div>`}</div></div>` : dateUp && !FIX ? vbRow : ''}
    ${OLD || ONE ? '' : (() => {   // wheels, brakes and transmission (what a dealer's listing has, for anyone's car; mileage is a dealer's alone): each a "+" bubble until it's wanted, then a part of its own
      const sp = r.specs || {}, col = x => Array.isArray(x) && typeof x[0] === 'string' ? x : null, wh = col(sp.wheel), bk = col(sp.brake), rm = k => `<button type="button" class="accx spx" data-s="${k}">remove</button>`;
      const parts = [['whl', 'wheels', !!wh, pickHTML('pswh', 'wheels' + rm('whl'), EXT_COLORS, wh ? wh[0] : '', '', wh ? wh[1] || '' : '')], ['brk', 'brakes', !!bk, pickHTML('psbk', 'brakes' + rm('brk'), EXT_COLORS, bk ? bk[0] : '', '', bk ? bk[1] || '' : '')],
        ['trn', 'transmission', !!sp.transmission, `<div class="pgh sph">transmission${rm('trn')}</div><label class="pdate"><span>transmission</span><input id="vst" class="pin" placeholder="6-speed manual" data-tab autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="60" value="${esc(sp.transmission || '')}"></label>`]];
      return `<div class="pchips spchips">${parts.map(([k, t, on]) => `<button type="button" class="pchip plus" data-s="${k}" ${on ? 'hidden' : ''}>+ ${t}</button>`).join('')}</div>${parts.map(([k, t, on, h]) => `<div class="accfold spfold" data-s="${k}" ${on ? '' : 'hidden'}>${h}</div>`).join('')}`; })()}
    ${FIX ? '' : oneHTML}
    <div class="savebar">${ed ? `<button class="primary" id="ok">${FRESH ? 'done' : 'save'}</button>` : `<button class="primary" id="ok">add to garage</button>`}</div>
    ${ed && !FRESH && !FIX ? `<button type="button" class="dellink" id="del">delete</button>` : ''}`, b => {
    const bp = id => b.querySelector('#' + id) ? bindPick(b, id) : Object.assign(() => '', {pts: () => '', flagOn: () => false, flagPaint(){}, clear(){}});   // (a picker that isn't in this card: nothing picked)
    const g = id => b.querySelector(id) || document.querySelector('#side ' + id), ext = bindPick(b, 'pext'),   // (price and date may have moved to the right card)
     int = bp('pint'), acc = bp('pacc'), whl = OLD ? bindPick(b, 'pwhl') : null;
    ['#pswh', '#pwhl'].forEach(id => { const w = g(id); if (w) w._names = wheelPts(); });   // (the wheels' list: their own finishes first, then every named color)
    // stripes and interior: "+ interior" and "+ stripes" under the exterior each open their own picker; its "remove" folds it away and drops it.
    // a bubble is only there while its picker is shut, and the row of bubbles only while the exterior's own-color panel (the white + dot) is open
    if (!ONE) { const chips = g('.accchips'), fold = k => b.querySelector(`.accfold[data-f="${k}"]`) || document.querySelector(`#side .accfold[data-f="${k}"]`), on = {str: !fold('str').hidden, int: !fold('int').hidden};
      const sync = () => chips.querySelectorAll('.pchip').forEach(c => { c.hidden = on[c.dataset.f]; }), any = () => !(on.str && on.int);
      chips.onclick = e => { const c = e.target.closest('.pchip'); if (!c) return; const k = c.dataset.f, h = chips.getBoundingClientRect().height;
        on[k] = true; foldSlide(k, true);   // (the opening one first: each measures its neighbours as they'll be)
        if (any()) sync(); else ptsSlide(chips, h, false); };
      b.querySelectorAll('.accx:not([data-f="whl"]):not(.spx)').forEach(x => x.onclick = e => { e.preventDefault(); const k = x.dataset.f, f = fold(k), h = f.getBoundingClientRect().height;
        on[k] = false;
        if (custOn()) { const was = chips.hidden; sync(); if (was) ptsSlide(chips, 0, true); }
        foldSlide(k, false, h); });
      const pe = g('#pext'), cust = pe.querySelector('.cust'), custOn = () => SIDE.on ? SIDE.ext : !cust.hidden;
      // a computer with room either side: the own-color panel is a card of its own that slides out to the right of this one ("custom exterior color"),
      // with + interior and + stripes in it; their pickers are cards that slide down out of it. otherwise all of it opens right here, as before
      const SIDE = sideSetup(b, pe, cust, chips, fold, on, sync, any); b._side = SIDE;
      const foldSlide = (k, show, h) => SIDE.on ? sideAnim(SIDE.w[k], show, 'y') : ptsSlide(fold(k), show ? 0 : h, show);
      pe.addEventListener('click', e => {
        if (SIDE.on) return;   // (the side card carries its own bubbles)
        const s = e.target.closest('.cs'); if (!s) return;
        const was = !cust.hidden, open = s.dataset.c === '+' ? !was : false;
        if (!any() || open === !chips.hidden) return;
        if (open) sync();
        ptsSlide(chips, chips.hidden ? 0 : chips.getBoundingClientRect().height, open);
      }, true);
      ext.addOn = k => on[k]; }
    // adding: the cursor goes in year make model. in the garage on a computer, once the cars have merged into the card (the merge's slide's end);
    // a phone gets it at once, inside the tap, or its keyboard won't come up
    // (inlShowQ: run by inlMerge when the card's words start to arrive, once the cars' copies have landed)
    if (!ed) { const inl = sheet.classList.contains('inl'); if (inl && DESK()) inlShowQ.push(() => { let n = 30; const go = () => { if (!sheet.classList.contains('inl') || !b.isConnected) return; const e = g('#vn'), a = document.activeElement; if (a && a !== e && sheet.contains(a)) return; e.focus({preventScroll: true}); if (document.activeElement !== e && n-- > 0) requestAnimationFrame(go); }; requestAnimationFrame(go); });
      // (a phone adding in the garage: a phone only raises its keyboard for a box that takes the cursor in the press itself, and the card isn't showing yet. a box
      // nobody sees takes it now, where the card's name box will be, and hands it on once the card is there: the keyboard is up as it was for the old sheet)
      else if (inl) { inlKb = true; inlPlace(0, true);   // (and the card starts up in the header's place, the keyboard on its way: see inlPlace)
        const r = sheet.getBoundingClientRect(), k = document.createElement('input'); k.setAttribute('aria-hidden', 'true'); k.tabIndex = -1; k.autocapitalize = 'none';
        Object.assign(k.style, {position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: '1px', height: '1px', opacity: 0, border: 0, padding: 0, fontSize: '16px', pointerEvents: 'none'});
        document.body.append(k); k.focus({preventScroll: true});
        inlShowQ.push(() => setTimeout(() => { const e = g('#vn'), a = document.activeElement; if (sheet.classList.contains('inl') && b.isConnected && (a === k || a === document.body)) e.focus({preventScroll: true}); k.remove(); }, 20)); }
      else g('#vn').focus(); }   // (the card is shown by a timer of the same length (inlMerge), and a box that isn't showing yet can't take the cursor: when this one ran first, about half the time, nothing happened. it tries each frame until the box has it, half a second at most, and leaves it alone if another box of the card has been pressed)   // (the frame the card itself opens, at the end of the cars' slide (inlMerge, its timer runs first); at .6s it was still hidden and the focus was lost)
    if (g('#vpr')) commaInput(g('#vpr'), '$');
    if (g('#vsm')) commaInput(g('#vsm'));
    if (OLD) {   // the listing: price and miles get their commas; "+ wheels" opens the wheels' picker, its "remove" folds it away
      commaInput(g('#vdp'), '$'); commaInput(g('#vdm'));
      const wf = b.querySelector('.accfold[data-f="whl"]'), wa = g('#dwadd');
      wa.onclick = () => { wa.hidden = true; ptsSlide(wf, 0, true); };
      wf.querySelector('.accx').onclick = e => { e.preventDefault(); const h = wf.getBoundingClientRect().height; ptsSlide(wf, h, false); wa.hidden = false; };
    }
    // the specs: a bubble opens its part. on a computer with room beside the card each is a white card of its own in the right column; otherwise it opens right here.
    // "remove" folds it away and brings the bubble back (and nothing of it is saved)
    const swh = OLD ? null : bp('pswh'), sbk = OLD ? null : bp('psbk'), strm = bp('ptrm'), swrp = bp('pwrp'), spOn = {};
    if (!OLD && !ONE) {
      const chips = b.querySelector('.spchips'), SIDE = b._side, sf = k => b.querySelector(`.spfold[data-s="${k}"]`) || document.querySelector(`#side .spfold[data-s="${k}"]`), cards = {};
      const show = (k, anim) => { const f = sf(k); spOn[k] = true; chips.querySelector(`[data-s="${k}"]`).hidden = true;
        if (SIDE && SIDE.wrap) { const w = cards[k] || (cards[k] = SIDE.wrap('sspec')); f.hidden = false; w.firstChild.append(f); if (anim) { w.hidden = true; sideAnim(w, true, 'x'); } else w.hidden = false; }
        else if (anim) ptsSlide(f, 0, true); else f.hidden = false;
        if (anim) { const i = f.querySelector('.pin, .ptsin'); if (i && !f.querySelector('.cswatch')) setTimeout(() => i.focus({preventScroll: true}), 60); } };
      const hide = k => { const f = sf(k); spOn[k] = false; chips.querySelector(`[data-s="${k}"]`).hidden = false;
        if (cards[k] && cards[k].contains(f)) sideAnim(cards[k], false, 'x'); else ptsSlide(f, f.getBoundingClientRect().height, false); };
      [...b.querySelectorAll('.spx')].forEach(x => x.onclick = e => { e.preventDefault(); hide(x.dataset.s); });   // (bound while they're still in this card: a part may move to the side next)
      ['whl', 'brk', 'trn'].forEach(k => { if (!sf(k).hidden) show(k, false); });   // (the ones this car already has)
      chips.onclick = e => { const c = e.target.closest('.pchip'); if (c) show(c.dataset.s, true); };
    }
    // one menu at a time (ONE): a list of the parts by name, down the card; a name opens its part right under it, and opening one closes the last (its own name closes it too)
    // the accent's kind: plain ("with orange"), the default for a new one, or stripes ("with orange stripes"). an accent saved before there were kinds has no kind and is stripes, as it read
    let agSel = () => null, agReset = null, agSentV = '';   // (again's pick, when its part is in the editor; agReset: it put back to what's saved; agSentV: the pick last sent)
    let int2 = () => '', cus2 = () => '', ext2 = () => '';   // (the interior's second color and the custom row's color, when their rows are open: set below) (and the paint's)
    let wh2 = () => '', wh2Name = () => '', whOut = () => '';   // (whOut: the wheels' outline color, a dealer's)   // (a dealer's second wheel color, when its row is open, and the two-color wheels' name: set below)
    let autoSoon = () => {};   // (set below, with the save: what the editor holds is saved a moment after something in it closes)
    let noExt = null, accKind = r.accent && r.accent_kind !== 'accent' ? 'stripes' : 'accent';
    if (ONE) {
      const pe = g('#pext'), cust = pe.querySelector('.cust'), P = {}, on = {str: true, int: true};
      b.querySelectorAll('.onep[data-k]').forEach(p => { P[p.dataset.k] = p; });
      const xc = b.querySelector('.extchips');
      // editing: the exterior's dots show only while the car's color is one of them. a color of its own (the square, a hex, a named color) is said in the "exterior color" row instead: its dot, then its name (or its hex, with no name)
      const own = () => { const h = hex6(ext() || ''); return !!h && !EXT_COLORS.some(c => hex6(c[1]) === h); };
      // (a basic color picked used to leave the basic colors at the top, above the exterior section, so two exterior sections showed:
      // editing, the exterior's dots and its square are both in its own part now, under its row, as interior's, stripes', wheels' and brakes' are: the row opens the
      // part on the dots (a basic color) or on the square (a color of its own), the dots' + goes to the square and "basic colors" back, and the row closes it)
      let dots = !P.ext && !AUTO;
      if (P.ext) { P.ext.prepend(pe); const ac = document.createElement('div'); ac.className = 'pchips onechips accadd'; ac.hidden = true;
        ac.innerHTML = '<button type="button" class="pchip plus" data-pk="str" hidden><span class="chov" data-t="+ accent">+ accent</span></button><button type="button" class="pchip plus" data-pk="wrp" hidden><span class="chov" data-t="+ wrap">+ wrap</span></button>'; P.ext.append(ac); }   // ("+ accent", under the exterior's dots or square: it opens the accent's own part, and goes once there is one; "+ wrap" beside it, a wrap going over the paint)
      else if (xc) cust.querySelector('.custin').after(xc);   // (adding: pts sits with the square, hex and name)
      if (ed) { ['whl', 'brk', 'trn', 'eng'].forEach(k => { spOn[k] = true; }); } ext.addOn = k => on[k];
      specHook(g('#vn'), g('#vse'), g('#vst'));
      // (the interior's row, its "+" pill and its name box say "seat" as soon as the name typed is a motorcycle's, and "interior" again when it isn't)
      { const nm = g('#vn'), say = () => { const w = intWord(nm.value, r.state, r.plate_style), row = b.querySelector('.onerow[data-k="int"] > span'), pill = b.querySelector('.pchip[data-pk="int"] .chov'), box = b.querySelector('.onep[data-k="int"] .dotn .ptsin');
          // (a program pill not taken from the saved name follows the make and year typed: designo on a 2019 mercedes, manufaktur on a 2023)
          b.querySelectorAll('.ptsflag[data-sug]').forEach(f => { if (f.classList.contains('on')) return; const pw = progFor(nm.value, f.closest('#pext') ? 'paint' : 'int'); if (f.textContent.trim() !== pw) { f.innerHTML = '<b>' + esc(pw) + '</b>'; f.setAttribute('aria-label', pw); } });
          if (row && row.textContent !== w) row.textContent = w; if (pill && pill.dataset.t !== '+ ' + w) { pill.dataset.t = '+ ' + w; pill.textContent = '+ ' + w; } if (box) box.setAttribute('aria-label', w + ' name'); };
        if (nm) nm.addEventListener('input', say); }
      // (a person's "unit": its example and its offer follow the name as it is typed, and a number that isn't one of the run's outlines its box)
      if (!DLR && g('#vdun')) { const nm = g('#vn'), ub = g('#vdun'), bad = () => { const t = nm ? nm.value : r.name, v = ub.value.trim(); ub.closest('.pdate').classList.toggle('bad', !!v && !!unitOf(t) && !unitFit(v, t)); };
        ub.addEventListener('input', bad); if (nm) nm.addEventListener('input', () => { ub.placeholder = unitEg(nm.value); bad(); purEval(); sync(); }); }
      // the pickers' named colors follow this car's make (14-colors.js, carMake): set now and as the name is typed
      { const vn = g('#vn'); colorMake = carMake(vn ? vn.value : r.name); if (vn) vn.addEventListener('input', () => { colorMake = carMake(vn.value); }); }   // (the engine and transmission examples follow the name: 17v-spec-guess.js)   // (nothing is switched off here: a part that's empty isn't saved)
      { const ip = g('#pint'); if (ip) ip._names = intAll(); }   // (the interior's square searches and lists the interior's own names, not the paints)
      let cur = ''; const NB = {};   // (NB: the color parts' name boxes, made further down)
      const chip = k => b.querySelector(`.onerow[data-k="${k}"]`), txt = id => { const e = g(id); return e ? e.value.trim() : ''; }, val = id => { const e = g(id); return !!(e && e.value.trim()); };
      // a name with something in its part shows it at the right: the color's dot, or what was typed (the price and date, the miles, the transmission); an empty one shows a +
      // purchase price and purchase date (a row each): each one's box is out, in place of its row, until it has something in it (pinK), so a folded row with a + never shows;
      // another part opening doesn't close an empty one. a filled one is a row ("purchase price   $45,000") that opens into its box when pressed. which of the two are out
      // (PUR) is worked out only when something is opened or closed (purEval), never while typing: a box doesn't fold under the cursor the moment it gets its first digit
      // (mileage, transmission, vin and title work the same way: open, their box stands in their row's place, with the row's own dot and name in it; a row only once they're
      // filled and closed. only purchase price and purchase date are held out while empty (PIN), the others are a "+" pill then)
      const PID = {ppr: '#vpr', pdt: '#vb', mil: '#vsm', unt: '#vdun', stk: '#vdst', lnk: '#vdu', trn: '#vst', eng: '#vse', vin: '#vvin', tit: '#vt', reg: '#vr', agn: '#vag'}, PUR = {}, PIN = DLR ? {} : {ppr: 1, pdt: 1};   // (a dealer's price and purchase date aren't held out as boxes or given the cursor: "+" pills like the rest until they're wanted)   // (registration too: its box, like the date's, in its row's place while its calendar is up)
      const pinK = k => !!(HOST && ed && PIN[k] && P[k]) && !val(PID[k]);
      const unOff = () => !DLR && !unitOf(g('#vn') ? g('#vn').value : r.name);   // (a person's car whose name isn't a numbered car's: no unit row, box or pill)
      const purEval = () => { for (const k in PID) PUR[k] = !!P[k] && (HOST && ed ? pinK(k) || cur === k : cur === k); if (PUR.unt && unOff()) PUR.unt = false; };
      // (a box right after another box (purchase price and date both empty, and registration's under them): 12px between them, see .oafter in the css)
      const oafter = () => b.querySelectorAll('.onelist').forEach(l => { let prev = null; [...l.children].forEach(e => { if (e.hidden || e.classList.contains('mghost')) return; e.classList.toggle('oafter', !!prev && e.classList.contains('onep') && prev.classList.contains('onep') && !!PID[e.dataset.k] && !!PID[prev.dataset.k]);
        if (e.classList.contains('onechips')) e.classList.toggle('pbox', !!prev && (prev.classList.contains('onep') || prev.classList.contains('onerow')) && !!PID[prev.dataset.k]); prev = e; }); });   // (pbox: the pills under a detail's grey box, held out empty or being typed in: see the css)   // (and under a detail's filled row, which its box stands in place of: the pills stay where they are as the box opens and shuts)
      // again (a dealer's "alumni", 17t-again.js): the entry before this one. its "+" pill is offered only while an earlier entry is likely (agCands); the open
      // "details" heading pressed offers it with every sold vehicle the rules allow, for one renamed, repainted or with details missing, and pressed again takes that back.
      // the choices are made from what the editor holds now (its name, colors, transmission, miles, purchase date and vin), and again whenever those change; a link already
      // saved is always one of them, whatever the details say now. "none" takes it off. nothing is ever picked for the owner, even where one entry is the only choice
      const agBox = g('#vag'), ag0 = typeof r.again === 'string' ? r.again : ''; let agAll = false, agK = '', agL = [], agV = ag0;   // (agV: the pick, kept apart from the box, whose choices are made again)
      const agCur = () => { const nm = g('#vn') ? g('#vn').value : r.name || '', vb = g('#vb') ? g('#vb').value : r.bought || '', mt = DLR && g('#vsm') ? parseAmt(g('#vsm').value) : null;
        return {id: v.id, name: nm, dlr: DLR, ext: agColorKey(agNamed(ext.pts(), ext(), [EXT_COLORS], nm.toLowerCase())), int: agColorKey(agNamed(int.pts(), int(), [INT_COLORS, EXT_COLORS], nm.toLowerCase())),
          trn: agKey(g('#vst') ? g('#vst').value : ''), mi: mt == null ? null : Math.round(mt / 100), bought: ISO_RE.test(vb) ? vb : '', vin: agVinOf(g('#vvin') ? g('#vvin').value : r.vin)}; };
      const agFill = () => { if (!agBox) return [];
        const c = agCur(), nk = agKey(c.name), list = agCands(c, agAll), have = new Set(list.map(x => x.id)), vs = (S.g && S.g.vehicles) || [];
        const keep = [...new Set([agV, ag0])].filter(id => id && !have.has(id)).map(id => vs.find(x => x.id === id)).filter(Boolean), all = [...keep, ...list];
        const t = all.map(x => [x.id, agText(x, nk)]), k = JSON.stringify(t);
        const fresh = k !== agK; if (fresh) { agK = k; agBox.innerHTML = '<option value="">none</option>' + t.map(([id, w]) => `<option value="${esc(id)}">${esc(w)}</option>`).join(''); }
        const want = all.some(x => x.id === agV) ? agV : ''; if (fresh || agBox.value !== want) { agBox.value = want; if (agBox._show) agBox._show(); }
        return agL = list; };
      const agStale = () => { const id = agBox ? agV : '', x = id && ((S.g && S.g.vehicles) || []).find(y => y.id === id); return !!x && x.status !== 'sold'; };   // (linked to an entry that isn't marked sold now)
      if (agBox) { agSel = () => agV; agReset = id => { agV = id; agK = ''; sync(); };
        const nm = g('#vn'), vb = g('#vb'), vv = g('#vvin'); if (nm) nm.addEventListener('input', () => sync()); if (vv) vv.addEventListener('input', () => sync()); if (vb) vb.addEventListener('change', () => sync());
        agBox.addEventListener('change', () => { agV = agBox.value; sync(); autoSoon(); }); }
      const agFlip = () => { if (!agBox || (agAll ? cur === 'agn' || !!agV : !agCands(agCur(), true).length)) return; morph(() => { agAll = !agAll; agK = ''; }); };
      const sync = () => { if (!HOST && !pe.isConnected) return;   // (the card has gone)
        agFill();
        for (const k in PID) { const r = chip(k); if (!P[k] || !r) continue; P[k].hidden = !PUR[k]; r.hidden = !!PUR[k]; r.classList.toggle('on', !!PUR[k]); }   // (!!: toggle with no second word flips the class, and a part not yet worked out is undefined)   // (its box in place of its row)
        const c = {ext: ext(), wrp: swrp ? swrp() : '', int: int(), str: acc(), trm: strm(), whl: swh(), brk: sbk()}, has = Object.assign({ppr: val('#vpr'), pdt: val('#vb'), mil: val('#vsm'), unt: val('#vdun'), stk: val('#vdst'), lnk: val('#vdu'), trn: val('#vst'), eng: val('#vse'), cus: val('#vdxk') && val('#vdxv'), prv: val('#vvin') || val('#vt') || val('#vr'), vin: val('#vvin'), tit: val('#vt'), reg: val('#vr'), agn: !!agBox && !!agV}, c);
        if (!c.int && int && int.pts()) has.int = true; if (!c.whl && swh && swh.pts()) has.whl = true;   // (an interior or wheels known only by name, from a csv: a row of its own, the name with no dot)
        const dotN = h => ([...EXT_COLORS, ...BRK_COLORS].find(x => x[1] === hex6(h)) || [])[0] || '';   // (a basic dot with no name of its own reads by the dot's name)
        const says = {ext: ed ? (own() ? ext.pts() || hex6(ext()) : ext.pts() || dotN(ext())) : '',   /* (a basic dot's exterior says its name too, "black", as wheels and the rest do; it was the dot alone) */ int: c.int || has.int ? int.pts() : '', str: c.str ? acc.pts() || dotN(c.str) : '', trm: c.trm ? strm.pts() || dotN(c.trm) : '', wrp: c.wrp ? swrp.pts() || dotN(c.wrp) : '', whl: c.whl ? (wh2() || whOut() ? wh2Name() : swh.pts() || dotN(c.whl)) : has.whl ? swh.pts() : '', brk: c.brk ? (pm => pm && dotN(c.brk) === pm[1] ? 'pccb · ' + pm[1] : sbk.pts() || dotN(c.brk))(DLR ? String((r.dealer || {}).brakes || '').match(/^pccb ([a-z]+)$/) : null) : '', ppr: txt('#vpr'), pdt: ISO_RE.test(txt('#vb')) ? dFmt(txt('#vb')) : '', mil: txt('#vsm') && KM ? txt('#vsm') + ' km' : txt('#vsm'), trn: txt('#vst').toLowerCase(), eng: txt('#vse').toLowerCase(), cus: txt('#vdxk') && txt('#vdxv') ? (txt('#vdxk') + ' · ' + txt('#vdxv')).toLowerCase() : '', unt: DLR ? txt('#vdun') : unitFit(txt('#vdun'), g('#vn') ? g('#vn').value : r.name) || txt('#vdun'), stk: txt('#vdst'), lnk: txt('#vdu').replace(/^https?:\/\/(www\.)?/i, '').split('/')[0].toLowerCase(),
          prv: [txt('#vvin'), txt('#vt')].filter(Boolean).map(x => '<span class="cap">*' + esc(x.toUpperCase().slice(-4)) + '</span>').concat(ISO_RE.test(txt('#vr')) ? [dFmt(txt('#vr'))] : []).join(' · '),
          vin: txt('#vvin') ? '<span class="cap">*' + esc(txt('#vvin').toUpperCase().slice(-4)) + '</span>' : '', tit: txt('#vt') ? '<span class="cap">*' + esc(txt('#vt').toUpperCase().slice(-4)) + '</span>' : '', reg: ISO_RE.test(txt('#vr')) ? dFmt(txt('#vr')) : '',
          agn: agBox && agV && agBox.value === agV ? (agBox.options[agBox.selectedIndex] || {}).text || '' : ''};   // (the entry picked, as its list says it)   // (vin and title no by their last 4 after one *, in capitals, then the registration's date)
        for (const k in has) { const ch = chip(k); if (!ch) continue; const d = ch.querySelector('.orv i'); ch.classList.toggle('has', !!has[k]); d.hidden = !c[k]; if (c[k]) d.style.background = k === 'whl' && wh2() ? `linear-gradient(to right, ${c[k]} 50%, ${wh2()} 50%)` : k === 'int' && int2() ? `linear-gradient(to right, ${c[k]} 50%, ${int2()} 50%)` : k === 'ext' ? (t2 => t2 ? `linear-gradient(${t2[0]} 50%, ${t2[1]} 50%)` : c[k])(paintTwo({mk: colorMake, paint: c[k], paint2: ext2(), paintName: progStrip(ext.pts() || '', g('#vn') ? g('#vn').value : r.name)})) : c[k]; if (k === 'cus') { const h = has.cus ? cus2() : ''; d.hidden = !h; if (h) d.style.background = h; } if (k === 'whl') d.style.boxShadow = c[k] && whOut() ? `inset 0 0 0 1px ${whOut()}` : ''; const sm = ch.querySelector('small'); if (k === 'vin' || k === 'tit') sm.innerHTML = says[k] || (has[k] || cur === k ? '' : '+'); else if (k === 'prv') { sm.innerHTML = says[k] || (has[k] || cur === k ? '' : '+');
            // (when its words don't fit beside the name (a phone), the name reads "vin, title, reg", the card's own word for it)
            prvFit(); } else sm.textContent = says[k] || (has[k] || cur === k ? '' : '+');
          const rmb = P[k] && P[k].querySelector('[data-r]'); if (rmb) rmb.hidden = !has[k]; }
        { const bd = chip('brk') && chip('brk').querySelector('.orv i'); if (bd && !bd.firstChild) { bd.classList.add('half'); bd.innerHTML = '<svg viewBox="0 0 8 16" width="8" height="16" aria-hidden="true"><path d="M8 0A8 8 0 0 0 8 16Z"/></svg>'; } }   // (the brakes' half dot drawn as the card's is, see the css)
        b.querySelectorAll('.onechips').forEach(pills => { let n = 0; pills.querySelectorAll('.pchip').forEach(x => { const k = x.dataset.pk, row = chip(k), isRow = !!has[k] || cur === k, off = (k === 'trm' && (!c.str || accKind !== 'stripes')) || (k === 'cus' && !!has.brk) || (k === 'brk' && DLR && !!has.cus) || (k === 'unt' && unOff()) || (k === 'agn' && !agL.length && !has.agn);   // (again's pill only while an earlier entry is offered; its row whenever one is linked)   // (a dealer's custom row and brakes share one place on the card: while one is there, the other's pill isn't offered)   // ("+ stripe trim" only while the car has stripes)
          if (row) row.hidden = !isRow || !!PUR[k] || off; x.hidden = isRow || off; if (!isRow && !off) n++; }); pills.hidden = !n; });   // (style's pills and details')
        for (const k in NB) { NB[k].box.hidden = !!(NB[k].el._slide && NB[k].el._slide.on()); NB[k].paint(); }
        { const w = P.ext && P.ext.querySelector('.wh2.ext2'); if (w) w.hidden = !paintTwoName(ext.pts()); }
        if (agBox) { const bad = agStale(), ch = chip('agn'); if (ch) ch.classList.toggle('agbad', bad); agBox.closest('.pdate').classList.toggle('bad', bad); }   // (linked to an entry that isn't sold now: said, not taken off)   // (the paint's second color is offered only while its name is two colors' names: a two-tone stays quiet)
        ext.flagPaint(); int.flagPaint();   // (the pills wear the colors as they are now, the exterior's the stripes' too)   // ("remove" only when there's something to remove)
        if (ext()) b.querySelectorAll('.hexrow.bad').forEach(x => x.classList.remove('bad'));
        // an open part's "remove" (and "basic colors") sit on its own row's line, 12px after its name, instead of taking a line of their own under it
        b.querySelectorAll('.onelist .onep').forEach(pp => { const ph = pp.querySelector('.pick-h'), row = chip(pp.dataset.k), nm = row && row.firstElementChild;
          const on = !!(ph && nm && pp.dataset.k === cur && !pp.hidden && [...ph.querySelectorAll('.accx')].some(a => !a.hidden)); pp.classList.toggle('phrow', on);
          { const kb = ph && ph.querySelector('.pkb'); if (row) row.classList.toggle('vpk', on && !!kb && !kb.hidden); }   // ("basic colors" takes the row's right end, where its color's dot and name are: those step aside while the square is open; the name and hex boxes say the color)
          if (!on || !ph) return;
          const op = ph.offsetParent || pp, o = op.getBoundingClientRect(), n = nm.getBoundingClientRect();
          ph.style.left = n.right - o.left + 12 + 'px'; ph.style.top = '';
          // ("basic colors" sits at the right, over the hex box, as it does in the add card; "remove" keeps the spot 12px after the name. the line reaches the part's
          // own right edge, its widest piece (the hex box, the dots), less the 2px the add card's heading keeps from the box under it)
          const rt = Math.max(...[...pp.children].filter(e => e !== ph && e.getClientRects().length).map(e => e.getBoundingClientRect().right)); if (isFinite(rt)) ph.style.right = o.right - rt + 2 + 'px';   // (its height is the css's: half a row over the part's top, never measured. measured, a reading taken while the row was still sliding left "basic colors" and "remove" under the name box)
          });
        // a part showing the custom picker (exterior open, or another part's + pressed) is all the editor shows, centered in the card (.vfocus): its row, its picker, nothing else
        if (HOST) { const pid = {ext: 'pext', wrp: 'pwrp', int: 'pint', str: 'pacc', trm: 'ptrm', whl: 'pswh', brk: 'psbk'}[cur], pk = pid && g('#' + pid), fk = pk && pk._slide && pk._slide.on() ? cur : '';
          HOST.classList.toggle('vfocus', !!fk && !DESK()); HOST.classList.toggle('vfd', false);   // (menus within menus open and close with as little movement as can be, or none: on a computer nothing else in the editor steps aside for a part's square any more (the rows over and under it vanished and the part's row jumped up into their place, 39px); the square opens under its row with everything where it was, and the editor scrolls to it if it must. a phone still shows the part alone)   // (vfd, a computer: the year make model box and the part's heading stay over it, the picker opens under its row, not centered: see the css)
          b.querySelectorAll('.onerow, .onep').forEach(x => x.classList.toggle('vfk', !!fk && x.dataset.k === fk)); }
        oafter(); };
      // ("vin, title, registration" reads "vin, title, reg" while its words at the right don't fit beside it. measured only while they show (an open row keeps its name as it was),
      // and again whenever the row changes size: it's drawn before the card has it on the page)
      const prvFit = () => { const ch = chip('prv'), sm = ch && ch.querySelector('small'); if (!sm || !sm.getClientRects().length) return; ch.classList.remove('short'); if (sm.scrollWidth > sm.clientWidth) ch.classList.add('short'); };
      if (chip('prv') && window.ResizeObserver) new ResizeObserver(prvFit).observe(chip('prv'));
      // (the accent's two kinds: the picked one filled like a chip that's on; the row over it reads "accent" or "stripes" to match)
      const akSync = () => { b.querySelectorAll('[data-ak]').forEach(x => { x.classList.toggle('on', x.dataset.ak === accKind); x.setAttribute('aria-pressed', x.dataset.ak === accKind); }); const row = chip('str'); if (row) row.firstElementChild.textContent = accKind; };
      b.querySelectorAll('[data-ak]').forEach(x => { x.onclick = () => { accKind = x.dataset.ak; akSync(); }; }); akSync();
      const tick = () => requestAnimationFrame(sync);
      [b, ...Object.values(P)].forEach(n => ['click', 'input', 'change', 'pointerup', 'keyup'].forEach(t => n.addEventListener(t, tick)));
      // the square, hex and name, laid out for a computer's card: the name box and the hex box on top; under them the square with its hue bar on the left, and on the right every
      // named color (in the hue bar's order, see ptsHue), which the name box filters as it's typed in and a click picks. the square and the list share the card's width evenly, and the
      // list is as tall as the square. a narrow card (a phone) keeps the square full width with the matches opening under the name box
      const twoUp = (el, at) => { at = at || el; const ci = at.querySelector('.custin'), hin = at.querySelector('.hexin'), sq = at.querySelector('.svbox'); if (!ci || !at.querySelector('.ptsrow')) return () => {};   // (at: where the picker's square, hex and name are, when they've been moved out of it (the editor's "exterior color"))
        const nl = document.createElement('div'); nl.className = 'nlist'; nl.hidden = true; ci.append(nl);
        // (a box that holds the picked color's own name, one the list has, isn't searching: every name, at that color, as after a click on it. the exterior opens with the
        // cursor in its box, and showed the car's own color alone, with none over or under it for the arrow keys to go to)
        const draw = (q, m) => { const t = (q || '').trim().toLowerCase(), cur = el.dataset.pts || '', own = t === cur && ptsHue(el._names).some(p => p[0] === t), all = t.length > 1 && !own ? m : ptsHue(el._names); nl._m = all; nl.scrollTop = 0;
          nl.innerHTML = all.map((p, i) => `<button type="button" class="ptsopt${p[0] === cur ? ' on' : ''}" data-i="${i}"><i style="background:${ptsDot(p)}"></i>${esc(p[0])}</button>`).join('') || '<p class="ptsnone">not on our list. you can still name it</p>'; mid(); };
        // the list always shows a whole number of names and half of the next one, whatever height the square leaves it: the half says there's more to scroll to, and nothing is
        // cut at a sliver. the names' rows give or take what that needs: the count is the one that keeps them nearest their own 42px (10 + 21 + 10 and the 1px line), so 37 to 47px
        // at four names and closer with more. the picked name is brought as near the middle as whole rows allow: the top row is never cut
        // an odd number of whole names comes first: the most that keep the half rows' own 37px floor, as long as they stay under 51.8px (37 x 7 / 5: where seven names take over from
        // five): the picked name then sits right in the middle and no half row shows. that covers every list from 185px inside; a shorter one (only three would fit, too tall) keeps the
        // half row. whole rows are rounded up and 1px over, so the window (which starts 1px past the top name's line, see mid) ends inside the last name's own bottom padding (at most
        // n px of it), never on the next name's line
        const rows = sv => { const inner = sv - 2, k = 2 * Math.floor((inner / 37 - 1) / 2) + 1, odd = k > 0 && inner / k <= 37 * 7 / 5 ? k : 0;
          if (odd) { nl._n = odd; nl.style.setProperty('--nr', Math.ceil((inner + 1) / odd) + 'px'); return; }
          const n = Math.max(1, Math.round(inner / 42 - .5)); nl._n = n; nl.style.setProperty('--nr', Math.round(inner / (n + .5)) + 'px'); };   // (whole pixels: a row's place is then a whole number, which is all a scroll can land on)   // (2: the list's own 1px border, top and bottom)
        const mid = () => { const on = nl.querySelector('.ptsopt.on'); if (!on || !nl.clientHeight) return; const top = nl.children[Math.max(0, +on.dataset.i - Math.floor((nl._n || 1) / 2))]; nl.scrollTop = top.offsetTop + (top.previousElementSibling ? 1 : 0); };   // (+1: past the top name's own line, which would sit under the list's edge as a sliver)   // (a name long enough to take two lines makes its row taller: the row to start at is found, not counted)
        nl.addEventListener('pointerdown', e => e.preventDefault());   // (the cursor stays in the name box)
        // the up and down arrows walk the list: the next name up or down is picked (the square, hex and name box follow) and shown in grey, kept in the middle as the list moves
        // under it. they walk the list as it stands: every name, or what's typed has narrowed it to. with the cursor in the picker's boxes, or nowhere (after a click on a name)
        const walk = e => { if (!nl.isConnected) return document.removeEventListener('keydown', walk);
          if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || e.altKey || e.metaKey || e.ctrlKey || nl.hidden || !nl.getClientRects().length || dPop || !el._choose) return;
          const a = document.activeElement; if (a && a !== document.body && !at.contains(a)) return;
          const l = nl._m || [], on = nl.querySelector('.ptsopt.on'); if (!l.length) return; e.preventDefault();
          const i = on ? +on.dataset.i : -1, ni = i < 0 ? (e.key === 'ArrowDown' ? 0 : l.length - 1) : Math.max(0, Math.min(l.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)));
          if (ni === i) return; el._choose(l[ni]); if (on) on.classList.remove('on'); const nx = nl.children[ni]; if (nx) nx.classList.add('on'); nl.classList.add('kb'); mid(); };
        walkAdd(nl, walk);
        nl.addEventListener('pointermove', () => nl.classList.remove('kb'));   // (the pointer back on the list: its own hover grey again)
        // (picked: the whole list again, at the color picked)
        nl.onclick = e => { const x = e.target.closest('.ptsopt'); if (!x || !el._choose) return; el._choose(nl._m[+x.dataset.i]); draw('', []); };
        // a narrow card (a phone): no room for the square and the list side by side, so they take turns in the same place at the same height, and nothing else
        // moves when they trade. a word beside "basic colors" trades them: "names" while the square shows, "square" while the list does. it opens on the list (what a
        // phone had no way to see), or on the square when the color is one of the owner's own making, a hex with no name. the height is the square's own on a phone (as wide as it is, 318px at most), less whatever the card would hang over: the add
        // card's reach past its place over the tab bar, or the editor's row past the editor's room; never under three names (SW_MIN)
        const bk = el.querySelector('.pkb'), pkl = document.createElement('button'), svp = at.querySelector('.svpick'); pkl.type = 'button'; pkl.className = 'accx pkl'; pkl.hidden = true; if (bk) bk.before(pkl);
        // (searching a color and naming one each keep to their own screen: the name box searches the list while the list shows and names the
        // color while the square does, and says which. typing with the square up no longer brings the list over it: a hex just made kept its square and got a name)
        const pin0 = at.querySelector('.ptsin'), ph0 = pin0 ? pin0.placeholder : '';
        // (the word is "custom", was "square": it says what the screen is for, not what's on it)
        const setL = (on, quiet) => { ci._swl = on; ci.classList.toggle('tk1l', on); nl.hidden = !on; pkl.textContent = on ? 'custom' : 'names'; if (pin0) pin0.placeholder = on ? 'search color' : 'name your own'; if (on) { if (!nl.firstChild) draw('', []); mid(); }
          if (!quiet && !(SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches)) (on ? nl : svp).animate([{opacity: 0}, {opacity: 1}], {duration: VEH_MS, easing: EASE}); };
        pkl.onclick = e => { e.stopPropagation(); setL(!ci._swl); };
        const swFit = (w, shrink) => { let h = Math.min(SV_MAX, w - 42.5);   // (42.5: the hue bar's 30px and the 12.5px of grey beside it: the colors' square is then as tall as it's wide inside the one grey card)
          const cs = el.querySelector('.cswatch'), ch = cs && cs.hidden, aa = HOST && HOST.contains(el) ? ci.closest('.onep').querySelector('.accadd') : null, ah = aa && aa.hidden; if (cs) cs.hidden = true; if (aa) aa.hidden = true;   // ("+ accent" steps aside while a phone's editor shows the exterior's picker alone, see the css)
          ci.classList.add('tk1'); ci.classList.remove('tk1l'); nl.hidden = true; ci.style.setProperty('--sv', h + 'px');
          const inl = sheet.classList.contains('inl') && sheet.contains(el); let over = 0;
          // (less what the gap over "add to garage" still has to give up on its way to the open picker's 12px)
          const apx = inl ? (ap => ap && ap.classList.contains('pkopen') ? parseFloat(getComputedStyle(ap).marginBottom) - 12 : 0)(el.closest('.onep.addp')) : 0;
          if (inl) over = inlOver(sheet.offsetHeight - apx);   // (the add card: what it's over its room by, with the card as far up as a phone lets it go, see inlPlace)
          else if (HOST && HOST.contains(el)) { const pp = ci.closest('.onep'), row = pp && chip(pp.dataset.k); const mg = e => { if (!e) return 0; const c = getComputedStyle(e); return e.getBoundingClientRect().height + (parseFloat(c.marginTop) || 0) + (parseFloat(c.marginBottom) || 0); }; if (pp) over = mg(pp) + mg(row) + SW_PAD - HOST.clientHeight; }
          if (over > 0) { h = Math.max(SW_MIN, h - over); ci.style.setProperty('--sv', h + 'px'); }
          // (no hex box on the list's screen. the list takes its room too, from the hex box's top to the square's bottom, so the picker is the same
          // height on both screens: measured here, with the square showing)
          { const hx = at.querySelector('.hexrow'); if (hx && hx.getClientRects().length && svp.getClientRects().length) ci._hx = svp.getBoundingClientRect().top - hx.getBoundingClientRect().top; }
          const hl = h + (ci._hx || 0); ci.style.setProperty('--svl', hl + 'px');
          const fh = inl ? sheet.offsetHeight - apx : 0;
          if (cs) cs.hidden = ch; if (aa) aa.hidden = ah;
          if (inl && shrink) inlPlace(fh);   // (the card goes up by what it's still over, as it opens)
          ci.style.setProperty('--sqw', Math.floor(w - 67.5) + 'px');   // (the square in whole pixels: the card's 12.5px of grey each side, the 12.5px gap and the 30px bar, 67.5, see the css)
          rows(hl); if (!nl.firstChild) draw('', []);
          setL(ci._swl == null ? !(el.dataset.v && !el.dataset.pts && !el.querySelector('.cs.on:not(.add)')) : ci._swl, true);
          el._list = Object.assign((q, m) => { if (ci._swl) draw(q, m); return true; }, {on: () => true}); };   // (the square showing: nothing to search, the box is the color's name)
        return shrink => { const w = ci.getBoundingClientRect().width; let sv = Math.min(SV_MAX, (w - 79) / 2);   // (79: the hue bar's box, 55px (its 30px and the box's 12.5px each side), and 12px either side of it: the square's box and the list get the rest, half each)
          const two = ONE_LINE.matches && sv >= SV_MIN;
          el._sw = !two; if (!two) { ci.classList.remove('two'); swFit(w, shrink); return; } ci.classList.remove('tk1', 'tk1l'); if (pin0) pin0.placeholder = ph0;
          if (two && shrink && sheet.classList.contains('inl') && sheet.contains(el)) {   // (the add card in the garage: the square gives up what the card hangs over the tab bar's edge, so the whole card is on screen)
            const nav = document.querySelector('nav'), gs = main.querySelector('.gbar .gsum'), over = sheet.getBoundingClientRect().bottom - (nav.getBoundingClientRect().top - (gs ? sheet.getBoundingClientRect().top - gs.getBoundingClientRect().bottom : 0));
            if (over > 0) sv = Math.max(SV_MIN, sq.getBoundingClientRect().width + 25 - over); else return; }
          ci.classList.toggle('two', two); nl.hidden = !two; el._list = two ? Object.assign((q, m) => { draw(q, m); return true; }, {on: () => true}) : null;
          if (two) { ci.style.setProperty('--sv', sv + 'px'); hin.placeholder = 'hex'; rows(sv); if (!nl.firstChild) draw('', []); mid(); } }; };   // (first shown: the list is at the color that's picked)
      const SW_MIN = 128, SW_PAD = 9;   // (three names of the list's 42px and its two 1px edges; the 4px the editor keeps over a part shown alone and the 5px under it, .vfocus)
      const SV_MAX = 318, SV_MIN = 168;   // (SV_MIN: the square and the list sit side by side only if each gets four of the list's 42px rows)   // [estimate] (SV_MAX, the tallest the square's box gets: it only comes into play where the editor is one column and wider than 360.5px, a tablet, and there the colors are 410 x 293, no longer square. a 390 phone's box is 265.5 and a 430's 305.5, measured. 318 was the square in an earlier sheet on a 390 phone)
      const fitExt = null;   // (the exterior's square is fitted as the other parts' are, in their loop below)
      // (the exterior's square, hex and name are laid out (side by side with the names, or stacked) by the room they have, measured. opened from the dots' + while
      // "style" was folded, they were measured inside the folded section (0 wide) and came up stacked; now they're measured again whenever their room changes size)
      if (fitExt && window.ResizeObserver) { const ci0 = cust.querySelector('.custin'); let w0 = -1; if (ci0) new ResizeObserver(() => { const w = ci0.getBoundingClientRect().width; if (w > 0 && Math.abs(w - w0) > .5 && cur === 'ext') { w0 = w; fitExt(); } }).observe(ci0); }
      const showP = k => ptsSlide(P[k], 0, true), hideP = k => ptsSlide(P[k], P[k].getBoundingClientRect().height, false);
      // every change to the list (a part opening or closing, a row turning back into a "+" pill on remove, the pills' row coming or going) is measured, not slid
      // piece by piece: where everything is before, the change made at once, where everything is after; then each piece that moved slides from its old place
      // (VEH_MS, VEH_EASE, the parts' own slide), a piece that's new fades in where it now is, and a piece that's gone fades out where it was, so nothing nudges
      const morph = fn => {
        const still = SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches; if (still) { fn(); return; }
        const root = HOST || b, items = () => [...root.querySelectorAll(':scope > *:not(.onelist), .onelist > *')].filter(e => !e.classList.contains('mghost'));
        const before = new Map(); items().forEach(e => { if (e.getClientRects().length) before.set(e, e.getBoundingClientRect()); });
        const pills0 = new Set([...root.querySelectorAll('.onechips > .pchip')].filter(x => x.getClientRects().length));
        // (what's going is copied as it is now, before the change: copied after it, a closing part's copy was already its closed self (its row showed the empty
        // part's "+", its dots moved), and that copy is what faded out)
        const snap = new Map(); before.forEach((r, e) => snap.set(e, e.cloneNode(true)));
        const ca = SITE.cardanim; SITE.cardanim = false; try { fn(); sync(); } finally { SITE.cardanim = ca; }
        const rr = root.getBoundingClientRect(), st = root.scrollTop; if (getComputedStyle(root).position === 'static') root.style.position = 'relative';
        const T = `${VEH_MS}ms ${VEH_EASE}`, after = new Set();
        items().forEach(e => { if (!e.getClientRects().length) return; after.add(e); const r1 = e.getBoundingClientRect(), r0 = before.get(e);
          if (!r0) { e.animate([{opacity: 0}, {opacity: 1}], {duration: VEH_MS, easing: EASE}); return; }   // (new: fades in where it is)
          const dy = r0.top - r1.top; if (Math.abs(dy) > .5) e.animate([{transform: `translateY(${dy}px)`}, {transform: 'none'}], {duration: VEH_MS, easing: VEH_EASE}); });
        root.querySelectorAll('.onechips > .pchip').forEach(x => { if (x.getClientRects().length && !pills0.has(x)) x.animate([{opacity: 0}, {opacity: 1}], {duration: VEH_MS, easing: EASE}); });   // (a pill back in its row fades in)
        // (a copy of something that was in the list goes in a stand-in for the list, at the editor's corner: so the list's own rules still draw it as it was)
        let wrap = null; const holder = e => { if (e.parentElement === root || !e.parentElement) return root;
          if (!wrap) { wrap = document.createElement('div'); wrap.className = e.parentElement.className + ' mghost'; Object.assign(wrap.style, {position: 'absolute', left: '0', top: '0', width: root.clientWidth + 'px', height: '0', margin: '0', padding: '0', pointerEvents: 'none', overflow: 'visible', zIndex: 0}); root.append(wrap);
            setTimeout(() => wrap.remove(), VEH_MS + 50); } return wrap; };
        before.forEach((r0, e) => { if (after.has(e)) return;   // (gone: a copy of it, as it was, fades out where it was)
          const gh = snap.get(e); gh.classList.add('mghost'); gh.removeAttribute('id'); gh.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')); gh.hidden = false;
          Object.assign(gh.style, {position: 'absolute', left: r0.left - rr.left + 'px', top: r0.top - rr.top + st + 'px', width: r0.width + 'px', height: r0.height + 'px', margin: '0', pointerEvents: 'none', overflow: 'hidden', zIndex: 0});
          holder(e).append(gh); gh.animate([{opacity: 1}, {opacity: 0}], {duration: VEH_MS, easing: EASE, fill: 'forwards'}).onfinish = () => gh.remove(); });
      };
      const open = (k, quiet, still) => morph(() => open0(k, quiet, still));
      // registration: pressed (its pill or its row), its grey box stands in its row's place (as the other details' do) and its calendar comes up under the box's date;
      // the box folds back to its row (or its pill, with no date) when the calendar goes. its hidden date box is what the calendar fills and what's saved
      // (purchase date too: pressed, its box comes up with its calendar already open, not a second press on the date)
      // (again on a computer too: its box comes up with the site's list of the earlier entries already open, and folds back when the list goes. a phone's own picker
      // opens from its box, as the state's does)
      const ROWCAL = k => (k === 'reg' || k === 'pdt' || k === 'agn') && !!P[k] && !!P[k].querySelector('.dbtn'); let calBusy = false;
      const rowCal = k => { const d = P[k].querySelector('.dbtn'); d._at = null; d._shut = () => { if (!calBusy && cur === k) morph(() => open0(k, true, true)); };
        // (opened a frame later: the list has just changed size, and an editor scrolled down gets its scroll put back inside it then, a scroll that would close a calendar already up)
        requestAnimationFrame(() => requestAnimationFrame(() => { if (cur === k && d.isConnected && d.getAttribute('aria-expanded') !== 'true') d.click(); })); };
      const open0 = (k, quiet, still) => { let kbPut = null; const was = cur; cur = was === k ? '' : k; calBusy = true; dClose(); calBusy = false;
        if (was) { if (!PID[was] && !ROWCAL(was)) hideP(was); chip(was).classList.remove('on'); chip(was).setAttribute('aria-expanded', 'false'); }
        // (a part whose color isn't one of its basic dots, a named or made color, opens on the square, hex and name, not on the dots: set at once, before the part slides open)
        { const pid = {ext: 'pext', wrp: 'pwrp', int: 'pint', str: 'pacc', trm: 'ptrm', whl: 'pswh', brk: 'psbk'}[cur], el = pid ? g('#' + pid) : null, ad = el && el.querySelector('.cs.add:not(.pcadd)');
          if (el && el._slide && !el._slide.on() && ad && ad.classList.contains('on')) { const ca = SITE.cardanim; SITE.cardanim = false; P[cur].hidden = false; try { el._slide(true); } finally { P[cur].hidden = true; SITE.cardanim = ca; } } }
        purEval();   // (which of purchase price and purchase date are out as boxes now)
        if (cur) { const rc = ROWCAL(cur); if (!PID[cur] && !rc && P[cur].hidden) showP(cur); chip(cur).classList.toggle('on', !rc); chip(cur).setAttribute('aria-expanded', 'true'); }
        if (cur === 'pdt') { const c = P.pdt.querySelector('.dinl'); if (c && c._lock) c._lock(); }
        const f = {ppr: '#vpr', mil: '#vsm', unt: '#vdun', stk: '#vdst', lnk: '#vdu', trn: '#vst', eng: '#vse', cus: '#vdxk', vin: '#vvin', tit: '#vt'}[cur]; if (f && !quiet) { const put = () => { const e = g(f); if (!e || cur !== k || document.activeElement === e) return; e.focus({preventScroll: DESK()}); try { const n = e.value.length; e.setSelectionRange(n, n); } catch (x) {}
            // (a phone moves the page itself for its keyboard when the box takes the cursor, so it isn't told not to; and once the keyboard is up, a box still under it is brought to the middle of what shows)
            if (!DESK()) setTimeout(() => { const vv = window.visualViewport; if (!vv || cur !== k || document.activeElement !== e) return; const r = e.getBoundingClientRect(); if (r.bottom > vv.offsetTop + vv.height || r.top < vv.offsetTop) e.scrollIntoView({block: 'center', behavior: 'smooth'}); }, 450); }; kbPut = put; setTimeout(put, 60); }   // (the cursor goes in during the press itself, after what is already there: a phone only raises its keyboard for a box that takes the cursor in the tap, so a pressed detail came out as a box with no keyboard. once more a moment later, for a box that wasn't ready)
        if (cur && !still && !ROWCAL(cur)) setTimeout(() => { if (cur !== k || !P[k].isConnected) return; if (!HOST) { P[k].scrollIntoView({block: 'nearest', behavior: 'smooth'}); return; }
          const over = P[k].getBoundingClientRect().bottom - HOST.getBoundingClientRect().bottom; if (over > 0) HOST.scrollBy({top: over, behavior: 'smooth'}); }, VEH_MS + 20);   // (once it has opened: all of it in view where the card scrolls)
        // (vin's box left "spec" open and title's folded it: whether both fit was measured before the parts were drawn as they'd be (sync), so the box
        // opening wasn't counted and the one closing still was. now it's measured after: the same answer whichever box it is)
        if (cur) sec = secOf(cur);
        sync(); secSync();
        if (kbPut) kbPut();   // (now that the list is drawn as it will be, the box is there to take the cursor: still inside the press)
        if (cur && ROWCAL(cur)) rowCal(cur);
        if (was) autoSoon(); };   // (what was open has closed, a detail back in its row or a color's part: saved, see auto)   // (after the list is as it will be: the calendar is placed under the row's own place, not where it's sliding from)
      // "style" and "details" take turns (in a car's card): the one holding the part being edited is open, the other folds to its name with a + at the right.
      // pressing a folded one opens it and folds the other, closing what was open there. before anything has been opened, both are open
      const secOf = k => ['ext', 'wrp', 'int', 'str', 'trm', 'whl', 'brk', 'cus', 'trn', 'eng', ...(DLR ? [] : ['unt'])].includes(k) ? 'spec' : 'details'; let sec = '';   // (a person's unit is one of the specs)
      // (style and details are open at the same time where they fit; only where they don't, a phone or a smaller computer screen, does the + close the other
      // group: both stay open whenever the editor holds them both, with whatever is open in them, inside its room (vedRoom: the card down to its place over the tab bar),
      // measured each time something opens or closes; only when they don't fit does the one being used fold the other)
      const secSync = () => { if (!HOST || !ed) return; const hs = [...b.querySelectorAll('.pgh.oneh[data-sec]')];
        const apply = s => hs.forEach((h, i) => { const shut = !!s && h.dataset.sec !== s, l = h.nextElementSibling; h.classList.toggle('shut', shut); h.classList.toggle('shutlast', shut && i === hs.length - 1); h.setAttribute('aria-expanded', !shut); if (l && l.classList.contains('onelist')) l.hidden = shut; });
        let s = sec; apply(''); const card = HOST.closest('.card.veh'), room = card && typeof vedRoom === 'function' ? vedRoom(card) : 0;
        if (room) s = HOST.scrollHeight <= room + .5 ? '' : s || 'spec';   // (with neither chosen yet the first one is the one kept open when they don't fit, not both)
        apply(s); };
      if (HOST && ed) HOST._secFit = secSync;   // (first drawn before it's in the card, where nothing can be measured: vedOpen calls this once it's there, before it opens)
      // (the "details" heading pressed while it's open: again's pill with every sold vehicle the rules allow, see agFlip)
      if (HOST && ed) b.querySelectorAll('.pgh.oneh[data-sec]').forEach(h => { const go = () => { if (!h.classList.contains('shut')) { if (h.dataset.sec === 'details') agFlip(); return; } morph(() => { if (cur) open0(cur, true, true); sec = h.dataset.sec; secSync(); }); };
        h.onclick = go; h.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }; });
      b.querySelectorAll('.onerow').forEach(x => { x.onclick = () => open(x.dataset.k); });
      b.querySelectorAll('.onechips .pchip').forEach(x => { const k = x.dataset.pk, go = () => open(k); x.onclick = ['vin', 'tit', 'reg'].includes(k) ? keyAsk(go) : go; });
      // editing in the card: an empty purchase price or purchase date starts out as its box, "details" the open section, the editor kept at its top (still: no scroll to it).
      // right after adding, the cursor goes in the price on a computer; otherwise no cursor, and a phone's keyboard stays down
      // (on a computer the cursor starts in an empty purchase price every time the editor opens, public or private, not only right after adding.
      // a phone's keyboard stays down: it would cover half the editor for someone who came to change something else)
      // (a dealer's editor opens on spec, with the first thing the car still needs to be shown (wheels, brakes, ...) opened; on a computer its name box gets the cursor)
      { const w = P.whl ? P.whl.querySelector('.wh2') : null; if (w) { const chips = w.querySelector('.wh2chips'), rowOf = x => w.querySelector(`.wh2row[data-x="${x}"]`), val = x => { const r = rowOf(x); return !r.hidden && swh() ? r.dataset.v || '' : ''; };
        wh2 = () => val('2');
        { const pk = P.whl.querySelector('#pswh'); if (pk) pk._two = h => { const r2 = rowOf('2'); morph(() => { r2.hidden = false; set('2', h); r2.querySelector('.whin input').value = whNamed(h) || h; pills(); sync(); }); autoSoon(); }; }   // (a two-color wheel picked by its name, fuchs: its second color comes with it)
        // (the name of two-color wheels: what was typed; with nothing typed, or only the first dot's own name there, the two dots' names, "silver/black")
        const dn = h => (EXT_COLORS.find(c => c[1] === hex6(h)) || [])[0] || whNamed(hex6(h)); wh2Name = () => { const t = (swh.pts() || '').toLowerCase(), ns = [swh(), wh2(), whOut()].filter(Boolean).map(dn).filter(Boolean), auto = [1, 2, 3].map(n => ns.slice(0, n).join('/'));   // (a name that is only these colors' names, in whole or its first part, wasn't typed: it's made again)
          return t && !auto.includes(t) ? t : ns.join('/'); };   // (an outline is named the same way, after the colors: "silver/red", "silver/gt silver/red")
        const set = (x, h) => { const r = rowOf(x); r.dataset.v = h; r.querySelector('.whsw').style.background = h || ''; };
        const pills = () => { let n = 0; chips.querySelectorAll('.pchip').forEach(c => { c.hidden = !rowOf(c.dataset.x).hidden; if (!c.hidden) n++; }); chips.hidden = !n; };
        chips.onclick = e => { const c = e.target.closest('.pchip'); if (c) morph(() => { rowOf(c.dataset.x).hidden = false; pills(); }); };
        w.querySelectorAll('.wh2row').forEach(r => { const x = r.dataset.x;
          r.querySelector('.whxrm').onclick = e => { e.preventDefault(); const auto = [swh(), wh2(), whOut()].filter(Boolean).map(dn).filter(Boolean).join('/');   // (a color or the outline removed: a name that was only the colors' names is made again from what's left)
            morph(() => { if ((swh.pts() || '').toLowerCase() === auto && NB.whl) NB.whl.clear(); set(x, ''); r.hidden = true; pills(); sync(); }); autoSoon(); };
          // (the box: six or three hex digits, with or without the #, are the color at once; anything else is looked up among the named paints, those starting with it first, six at most)
          const inp = r.querySelector('.whin input'), m = r.querySelector('.whm'), all = [...wheelPts(), ...P911];   // (the wheels' own finishes first, machined, polished..., then every named color with the site's corrections, as the wheels' own picker has them)
          inp.oninput = () => { const t = inp.value.trim().toLowerCase(), h = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/.test(t) ? hex6(t[0] === '#' ? t : '#' + t) : '';
            if (h) { m.hidden = true; m.innerHTML = ''; set(x, h); sync(); autoSoon(); return; }
            const seen = new Set(), hits = t.length < 2 ? [] : [...all.filter(c => c[0].startsWith(t)), ...all.filter(c => c[0].includes(t))].filter(c => !seen.has(c[0]) && seen.add(c[0])).slice(0, 6);
            m.innerHTML = hits.map(c => `<button type="button" class="pchip" data-c="${hex6(c[1])}" data-n="${esc(c[0])}"><i style="background:${hex6(c[1])}"></i>${esc(c[0])}</button>`).join(''); m.hidden = !hits.length; };
          m.onclick = e => { const c = e.target.closest('.pchip'); if (!c) return; inp.value = c.dataset.n; m.hidden = true; m.innerHTML = ''; set(x, c.dataset.c); sync(); autoSoon(); };
          r.querySelector('.whxrm').addEventListener('click', () => { inp.value = ''; m.hidden = true; m.innerHTML = ''; }); }); } }
      // (an interior's second color and a custom row's color: the second-color row's own workings, one row each. on: whether the part has what the color goes with)
      { const second = (w, on, pool) => { if (!w) return () => ''; const chips = w.querySelector('.wh2chips'), row = w.querySelector('.wh2row'), inp = row.querySelector('.whin input'), m = row.querySelector('.whm');
          const set = h => { row.dataset.v = h; row.querySelector('.whsw').style.background = h || ''; }, pills = () => { chips.hidden = !row.hidden; chips.querySelector('.pchip').hidden = !row.hidden; };
          chips.onclick = e => { if (e.target.closest('.pchip')) morph(() => { row.hidden = false; pills(); }); };
          row.querySelector('.whxrm').onclick = e => { e.preventDefault(); morph(() => { set(''); row.hidden = true; inp.value = ''; m.hidden = true; m.innerHTML = ''; pills(); sync(); }); autoSoon(); };
          inp.oninput = () => { const t = inp.value.trim().toLowerCase(), h = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/.test(t) ? hex6(t[0] === '#' ? t : '#' + t) : '';
            if (h) { m.hidden = true; m.innerHTML = ''; set(h); sync(); autoSoon(); return; }
            const all = pool(), seen = new Set(), hits = t.length < 2 ? [] : [...all.filter(c => c[0].startsWith(t)), ...all.filter(c => c[0].includes(t))].filter(c => hex6(c[1]) && !seen.has(c[0]) && seen.add(c[0])).slice(0, 6);
            m.innerHTML = hits.map(c => `<button type="button" class="pchip" data-c="${hex6(c[1])}" data-n="${esc(c[0])}"><i style="background:${hex6(c[1])}"></i>${esc(c[0])}</button>`).join(''); m.hidden = !hits.length; };
          m.onclick = e => { const c = e.target.closest('.pchip'); if (!c) return; inp.value = c.dataset.n; m.hidden = true; m.innerHTML = ''; set(c.dataset.c); sync(); autoSoon(); };
          return () => !row.hidden && on() ? row.dataset.v || '' : ''; };
        int2 = second(P.int && P.int.querySelector('.wh2'), () => !!int(), () => [...intAll(), ...INT_COLORS, ...ptsAll(), ...EXT_COLORS]);
        cus2 = second(P.cus && P.cus.querySelector('.wh2'), () => !!(g('#vdxk') && g('#vdxk').value.trim() && g('#vdxv').value.trim()), () => [...ptsAll(), ...EXT_COLORS, ...intAll()]);
        ext2 = second(P.ext && P.ext.querySelector('.wh2.ext2'), () => !!ext() && !!paintTwoName(ext.pts()), () => [...ptsAll(), ...EXT_COLORS]); }   // (the paint's second color: only beside a first, and only while the name is two colors' names)
      if (HOST && ed && DLR) { const k = {wheels: 'whl', brakes: 'brk', interior: 'int', transmission: 'trn', miles: 'mil', paint: 'ext'}[((r.dealer || {}).needs || [])[0]];
        if (k && P[k]) { open(k, !DESK(), !DESK()); requestAnimationFrame(() => { if (cur === k) sync(); }); setTimeout(() => { if (cur === k) sync(); }, VEH_MS + 60); }   // (opened as the editor opens: its "remove" placed again once the card is laid out, 12px after the row's name; it sat over the name)
        else morph(() => { sec = 'spec'; secSync(); }); }
      if (HOST && ed && (pinK('ppr') || pinK('pdt'))) { if (pinK('ppr')) open('ppr', !DESK(), !AUTO); else morph(() => { sec = 'details'; purEval(); secSync(); }); }
      // return in the price box: the cursor leaves it, and a price that's in folds to its row
      // return in a detail's box (miles, transmission, vin, title): the cursor leaves it and the detail folds to its row with the others, what was typed at its right (empty: back to its "+" pill)
      // (a listing link that isn't a web address is outlined when the box is left: the server keeps only a real one. typing in it clears the outline)
      { const lk = g('#vdu'); if (lk) { const lb = lk.closest('.pdate') || lk; lk.addEventListener('change', () => lb.classList.toggle('bad', !!lk.value.trim() && !webOk(lk.value))); lk.addEventListener('input', () => lb.classList.remove('bad')); } }
      if (HOST && ed) [['mil', '#vsm'], ['unt', '#vdun'], ['stk', '#vdst'], ['lnk', '#vdu'], ['trn', '#vst'], ['eng', '#vse'], ['cus', '#vdxv'], ['vin', '#vvin'], ['tit', '#vt']].forEach(([k, id]) => { const e = g(id); if (e) e.addEventListener('keydown', ev => { if (ev.key !== 'Enter' || ev.isComposing) return; ev.preventDefault(); e.blur(); if (cur === k) open(k, true, true); }); });
      // tab in the price box goes on to the purchase date and opens its calendar (where the date has the site's own calendar: its button; a phone's own date picker is left to the phone)
      // a date picked with the price in (or the price's return with the date in): both are in, so both fold to their rows at once, the next step plain (the other details' pills and save)
      { const vb = g('#vb'); if (vb && HOST && ed) { const fold = () => morph(() => { if (cur === 'pdt' || (cur === 'ppr' && val('#vpr'))) open0(cur, true, true); else { purEval(); sync(); } });
        // (a date picked folds to its row at once, the price in or not: an empty price alone stays out as its box. it was: the date's box stayed until the
        // price was in. a wrong day is one press on the row away, which opens the calendar again. a phone's own date picker changes the date while it's still up, so there
        // the date alone folds when the picker is put away, not under it)
        const own = () => !!(P.pdt && P.pdt.querySelector('.dbtn'));   // (the site's own calendar: its button is made after this, so it's looked for each time)
        vb.addEventListener('change', () => { if (val('#vb') && (own() || val('#vpr'))) fold(); });
        vb.addEventListener('blur', () => { if (!own() && val('#vb') && (PUR.pdt || cur === 'pdt')) fold(); }); } }
      { const pr = g('#vpr'); if (pr && HOST && ed) pr.addEventListener('keydown', e => { if (e.key !== 'Tab' || e.shiftKey || !P.pdt) return;
        const cal = () => { const d = P.pdt.querySelector('.dbtn'); if (d && d.getClientRects().length) { d.focus({preventScroll: true}); if (d.getAttribute('aria-expanded') !== 'true') d.click(); } };
        if (!P.pdt.hidden) { if (!P.pdt.querySelector('.dbtn')) return; e.preventDefault(); cal(); }
        else if (chip('pdt') && !chip('pdt').hidden && g('#vb')) { e.preventDefault(); open('pdt', true); setTimeout(cal, 60); } }); }
      { const pr = g('#vpr'); if (pr && HOST && ed) pr.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); pr.blur(); morph(() => { if (cur === 'ppr') open0('ppr', true, true); else purEval(); }); }); }
      // stripes, interior, wheels and brakes: the dots, and their + swaps them for the square, hex and name ("basic colors" swaps back)
      walkPrune();   // (the arrow keys of editors that have closed: see walkAdd)
      ['pext', 'pwrp', 'pacc', 'ptrm', 'pint', 'pswh', 'psbk'].filter(id => g('#' + id)).forEach(id => { const el = g('#' + id), s = el.querySelector('.cswatch'), c = el.querySelector('.cust'), bk = el.querySelector('.pkb'); let adv = false;
        const fit = twoUp(el);
        const go = show => { if (show === adv) return; adv = show; bk.hidden = !show;
          { const ap = el.closest('.onep.addp'); if (ap) ap.classList.toggle('pkopen', show); }   // (the add card's gap over "add to garage" is the picker's own while it's open: see the css)
          if (show) { const sh = s.hidden; c.hidden = false; fit();
            // (the add card in the garage, on a screen too short for the whole square: its smaller size is worked out here too, with the card laid out as it will end (the dots gone,
            // the square in), before anything slides. it used to slide open at the full size and only then drop to the one that fits)
            if (id === 'pext') { s.hidden = true; fit(true); s.hidden = sh; }
            c.hidden = true; }   // (measured as it will be, before it slides open)
          { const kl = el.querySelector('.pkl'); if (kl) kl.hidden = !show || !el._sw; }
          if (!show && sheet.classList.contains('inl') && sheet.contains(el)) setTimeout(() => inlPlace(), Math.max(INL_FADE, VEH_MS) + 60);   // (back to the dots: a phone's add card, shorter again, goes back down to its place)   // (a phone's "names" / "square": there with "basic colors")
          // the dots and the square trade places where they are: the one going fades out as a copy in its own place, the one coming fades in already in its final
          // place, and only the box's bottom edge slides from the one's height to the other's. (before, the dots folded up while the square grew under them, so the
          // square, the hue bar and their grey boxes rode up the whole dots' height into place)
          { const out = show ? s : c, inn = show ? c : s, h0 = out.getBoundingClientRect().height;
            const still = SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
            // (the copy sits beside the one it copies, in the same part, so every rule that draws it still applies: put on the page's body, the picker's name list lost
            // its height and flashed open in full. its list keeps the scroll it had)
            let gh = null;
            // (the copy is placed against the part it sits in, held relative for as long as it's there. it was placed against whatever was the nearest positioned
            // box, and going back to the dots that stopped being one (the line with "basic colors" on it goes), so the copy jumped 153px up the card and faded there)
            if (!still && h0 && out.getClientRects().length) { const op = out.parentElement, pos0 = op.style.position; op.style.position = 'relative'; const orr = op.getBoundingClientRect(), r = out.getBoundingClientRect(); gh = out.cloneNode(true);
              gh.removeAttribute('id'); gh.querySelectorAll('[id]').forEach(x => x.removeAttribute('id'));
              setTimeout(() => { if (!op.querySelector(':scope > [style*="absolute"]')) op.style.position = pos0; }, Math.max(INL_FADE, VEH_MS) + 60);
              Object.assign(gh.style, {position: 'absolute', left: r.left - orr.left - op.clientLeft + 'px', top: r.top - orr.top - op.clientTop + 'px', width: r.width + 'px', height: r.height + 'px', margin: 0, zIndex: 5, pointerEvents: 'none'});
              out.after(gh); const l0 = out.querySelector('.nlist'), l1 = gh.querySelector('.nlist'); if (l0 && l1) l1.scrollTop = l0.scrollTop;
              gh.animate([{opacity: 1}, {opacity: 0}], {duration: INL_FADE, easing: EASE, fill: 'forwards'}).onfinish = () => gh.remove(); }
            out.hidden = true;
            // (going back to the dots, at the same speed as opening them: as opening does, all at once: the square's copy fades out, the
            // box slides to the dots' height and the dots fade in, over the same times. the square's copy is cut by the box's moving bottom edge (its own height slides with
            // the box's), so what's under the box never rides up over it; the dots' grid keeps its rows at their own height while the box is taller (align-content: start),
            // so each dot is where it stays from the first frame, where the rows used to spread. before: the square out, then the box, then the dots, 840ms in all)
            if (!still && !show) { clearTimeout(inn._swap); inn.hidden = false; inn.style.height = 'auto'; const h1 = inn.getBoundingClientRect().height; inn.style.height = '';
              // (the picked dot's ring, 4px outside it, was cut on its right and bottom for the slide's .24s: the box is held to its height with
              // overflow hidden while it slides, which cuts both ways. going back, the box only shrinks onto dots that already sit at their own place, so nothing in it
              // reaches past its edge but the ring: it's left uncut)
              inn.style.alignContent = 'start'; ptsSlide(inn, h0, true); if (h0 >= h1) inn.style.overflowY = 'visible'; inn.animate([{opacity: 0}, {opacity: 1}], {duration: VEH_MS, easing: 'cubic-bezier(.45,0,.25,1)'});
              inn._swap = setTimeout(() => { inn.style.alignContent = ''; }, VEH_MS + 80);
              if (gh) { gh.style.overflow = 'hidden'; gh.animate([{height: h0 + 'px'}, {height: h1 + 'px'}], {duration: VEH_MS, easing: VEH_EASE, fill: 'forwards'}); } }
            else { clearTimeout(inn._swap); ptsSlide(inn, h0, true); if (!still) inn.animate([{opacity: 0}, {opacity: 1}], {duration: VEH_MS, easing: 'cubic-bezier(.45,0,.25,1)'}); } }
          if (show && id === 'pext') setTimeout(() => { if (adv) fit(true); }, VEH_MS + 40);
          if (show && id === 'pext' && DESK()) { const nb = c.querySelector('.ptsin'); if (nb) { nb.focus({preventScroll: true}); nb.setSelectionRange(nb.value.length, nb.value.length); } }   // (adding, on a computer: the cursor is in the name box, to type the color's name straight away; a name already there has it at its end, where more is typed. a phone's keyboard stays down)
          if (show && HOST) setTimeout(() => { const over = c.getBoundingClientRect().bottom - HOST.getBoundingClientRect().bottom; if (adv && over > 0) HOST.scrollBy({top: over, behavior: 'smooth'}); }, VEH_MS + 20); };   // (in the car's card: all of it in view)
        el._slide = Object.assign(go, {on: () => adv}); bk.onclick = e => { e.preventDefault(); go(false); }; });
      // each color part's name (interior, stripes, wheels, brakes), in a box of its own under its dots: a dot fills it with the dot's name ("saddle"), the cursor after it, to keep or to change,
      // and the interior's "cxx" pill at its right. return sets it and closes the part, the name in its row; a name typed and not set still counts when the car is saved.
      // (the + has the square's own name box, so this one steps aside)
      [['int', 'pint', int, INT_COLORS], ['str', 'pacc', acc, EXT_COLORS], ['trm', 'ptrm', strm, EXT_COLORS], ['wrp', 'pwrp', swrp, EXT_COLORS], ['whl', 'pswh', swh, EXT_COLORS], ['brk', 'psbk', sbk, BRK_COLORS]].forEach(([k, id, pkr, dots]) => { const el = g('#' + id); if (!el || !pkr) return;
        // (the brakes' basic dots: pccb first with its name under it, then a thin line, then the colors; the line and the name are grid cells of their own, so the dots keep the others' spacing)
        // pscb, a line, pccb, a line, then the colors and the +; "pscb" and "pccb" each under its own dot. the + for a pccb in any color is gone, to
        // keep it simple: a pccb in another color is the colors' own +, named "pccb <its color>" by hand (one saved that way before shows just so)
        if (k === 'brk') { const sw = el.querySelector('.cswatch'), ds = sw ? [...sw.querySelectorAll('.cs:not(.add)')] : [], add0 = sw && sw.querySelector('.cs.add'); if (ds[1] && add0 && !sw.querySelector('.csdiv')) {
          ds[0].insertAdjacentHTML('afterend', '<i class="csdiv" aria-hidden="true"></i>'); ds[1].insertAdjacentHTML('afterend', '<i class="csdiv" aria-hidden="true"></i>');
          ds.slice(2).concat(add0).forEach(d => d.classList.add('brk2')); ds.slice(0, 2).forEach(d => d.classList.add('brk0'));
          sw.insertAdjacentHTML('beforeend', `<small class="csl" aria-hidden="true">${esc(ds[0].title)}</small><small class="csl csl2" aria-hidden="true">${esc(ds[1].title)}</small>`);
          // (pscb and pccb are porsche's own brakes: their dots show for a porsche, as the name is typed too, or where one is already the car's)
          const vn = g('#vn'), own = () => el.classList.toggle('nopc', !!carMake(vn ? vn.value : r.name) && !sw.querySelector('.brk0.on')); own(); if (vn) vn.addEventListener('input', own); } }
        const what = {int: intWord((g('#vn') || {}).value, r.state, r.plate_style), str: 'accent', trm: 'stripe trim', wrp: 'wrap', whl: 'wheels', brk: 'brakes'}[k] + ' name', dot = h => dots.find(c => c[1] === h), box = document.createElement('div'); box.className = 'ptsbox dotn';
        box.innerHTML = `<input class="ptsin" placeholder="" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="60" aria-label="${what}">${k === 'int' || k === 'str' ? `<button type="button" class="ptsp ptsflag" hidden aria-label="${esc(k === 'int' ? iW : aW)}"${(k === 'int' ? iW0 : aW0) ? '' : ' data-sug="1"'}><b>${esc(k === 'int' ? iW : aW)}</b></button>` : ''}`;
        el.querySelector('.cswatch').after(box);
        const inp = box.firstChild, old = pkr.pts, val = () => inp.value.trim().toLowerCase(), basic = () => !el._slide.on() && !!dot(pkr());
        const paint = () => pkr.flagPaint();   // (the interior's cxx pill shows once the name has two letters)
        const fin = () => { if (!basic()) return; if (!val()) inp.value = dot(pkr())[0]; paint(); sync(); if (cur === k) open(k); };   // (return closes the part at once: a key press isn't made to wait)
        { const d = dot(pkr()); if (d) inp.value = old() || d[0]; else if (!pkr() && old()) inp.value = old(); }   // (a name with no color yet: in its box)
        { const fb = box.querySelector('.ptsflag'); if (fb) pkr.flagBtn(fb, () => basic() && val().length > 1); }
        // (instead of hover notes, a hover fills the empty box below in grey, and a click takes it to the ink:
        // a dot under the pointer puts its name in the empty box in the muted grey, fading in and out over .25s (the clear hover's own time), in place of the
        // browser's note (its title is gone; the name is still its aria-label). pressed, the name is the box's own and goes from that grey to the ink over the same .25s.
        // a box with a name in it already shows only its own)
        el.querySelectorAll('.cswatch .cs[title]').forEach(x => x.removeAttribute('title'));
        el.querySelector('.cswatch').addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const x = e.target.closest('.cs:not(.add)'), d = x && dot(x.dataset.c); if (!d || inp.value) return; inp.placeholder = d[0]; inp.classList.add('dnh'); });
        el.querySelector('.cswatch').addEventListener('pointerout', e => { const x = e.target.closest('.cs:not(.add)'); if (x && !x.contains(e.relatedTarget)) inp.classList.remove('dnh'); });
        el.querySelector('.cswatch').addEventListener('click', e => { const x = e.target.closest('.cs:not(.add)'), d = x && dot(x.dataset.c); if (!d) return;
          inp.classList.remove('dnh'); if (!inp.value || inp.classList.contains('dnfresh')) { inp.classList.add('dnfresh'); inp.getBoundingClientRect(); requestAnimationFrame(() => requestAnimationFrame(() => inp.classList.remove('dnfresh'))); }
          inp.value = d[0]; paint();
          if (DESK()) { inp.focus({preventScroll: true}); inp.setSelectionRange(inp.value.length, inp.value.length); } });   // (a phone: no keyboard jumping up at every dot; the box is there to tap)
        // the box under the dots is a search too: typing a name that isn't one of the dots offers the named colors (the wheels' finishes first for wheels, the
        // interiors for an interior), six at most, as chips under it; one picked is that color, under that name, as the square's own search would give it
        const sug = document.createElement('div'); sug.className = 'pchips whm dotsug'; sug.hidden = true; box.after(sug);
        const pool = () => k === 'int' ? intAll() : k === 'whl' ? wheelPts() : ptsAll();
        const offer = () => { const t = val(), hits = t.length < 2 || dots.some(c => c[0] === t) ? [] : ptsMatch(t, false, pool());
          sug.innerHTML = hits.map(c => `<button type="button" class="pchip" data-c="${hex6(c[1])}" data-c2="${c[2] ? hex6(c[2]) : ''}" data-n="${esc(c[0])}"><i style="background:${c[2] ? `linear-gradient(to right, ${hex6(c[1])} 50%, ${hex6(c[2])} 50%)` : hex6(c[1])}"></i>${esc(c[0])}</button>`).join(''); sug.hidden = !hits.length; };
        sug.addEventListener('pointerdown', e => e.preventDefault());
        sug.onclick = e => { const c = e.target.closest('.pchip'); if (!c) return; const n = c.dataset.n, h = c.dataset.c; sug.hidden = true; sug.innerHTML = '';
          morph(() => { if (el._choose) el._choose(c.dataset.c2 ? [n, h, c.dataset.c2] : [n, h]); inp.value = n; paint(); sync(); }); autoSoon(); };
        inp.addEventListener('input', () => { paint(); offer(); }); inp.addEventListener('blur', () => setTimeout(() => { sug.hidden = true; }, 150));
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const f = sug.querySelector('.pchip'); if (f && !sug.hidden) f.click(); else fin(); } });
        pkr.pts = () => basic() ? val() || dot(pkr())[0] : old();
        NB[k] = {el, box, paint, clear(){ inp.value = ''; paint(); }}; });
      // return in a row's name box closes the row: see el._row in bindPick
      [['ext', ed ? pe : null, ext], ['int', g('#pint'), int], ['str', g('#pacc'), acc], ['trm', g('#ptrm'), strm], ['wrp', g('#pwrp'), swrp], ['whl', g('#pswh'), swh], ['brk', g('#psbk'), sbk]].forEach(([k, el, pkr]) => { if (!el || !pkr || !pkr.named) return;
        el._row = {save: () => { sync(); if (cur === k) open(k); }}; pkr.named(); });
      // "remove" empties its part and closes it
      const pk = {str: acc, trm: strm, wrp: swrp, int, whl: swh, brk: sbk};
      b.querySelectorAll('.onep [data-r]').forEach(x => { x.onclick = e => { e.preventDefault(); const k = x.dataset.r; morph(() => { pk[k].clear(); if (NB[k]) NB[k].clear(); if (cur === k) open0(k); }); autoSoon(); }; });   // (remove: measured, see morph)
      // the flag pills: a change saves like any other (sync draws the card's words, autoSoon keeps the edit)
      pe._flagChange = () => { sync(); autoSoon(); }; if (g('#pint')) g('#pint')._flagChange = pe._flagChange; if (g('#pacc')) g('#pacc')._flagChange = pe._flagChange;
      noExt = () => { if (pe._slide && pe._slide.on()) (P.ext || pe).querySelector('.hexrow').classList.add('bad'); else { pe.classList.add('bad'); pe.scrollIntoView({block: 'center', behavior: 'smooth'}); } };
      sync();
    }
    if (g('#vsp')) commaInput(g('#vsp'), '$');
    // the profile link lands on the switch it's talking about (hide prices, or private garage when private) and flashes it
    // desktop: start typing in the first empty field after the color (purchase price)
    if (!ONE && ed && g('#vpr') && !g('#vpr').value && matchMedia('(hover: hover) and (pointer: fine)').matches) setTimeout(() => g('#vpr').focus(), 250);
    g('#vn').oninput = () => g('#vn').classList.remove('bad');
    // (where "year make model (2009 porsche 911 turbo)" doesn't fit the box (a phone: it was cut at "turb"), the example is a shorter car, "1988 bmw m3".
    // measured: the words in the box's own font against the room inside the box, each time the box changes width)
    // (and where "year make model (1988 bmw m3)" doesn't fit either, the smallest phones, just "1988 bmw m3")
    { const vn = g('#vn'), TRY = ['year make model (2009 porsche 911 turbo)', 'year make model (1988 bmw m3)', '1988 bmw m3'];
      const fit = () => { const cs = getComputedStyle(vn), room = vn.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); if (!(room > 0)) return;
        const m = document.createElement('span'); Object.assign(m.style, {position: 'absolute', visibility: 'hidden', whiteSpace: 'pre', font: cs.font, letterSpacing: cs.letterSpacing}); document.body.append(m);
        const ph = TRY.find(t => { m.textContent = t; return m.getBoundingClientRect().width <= room; }) || TRY[TRY.length - 1]; m.remove(); if (vn.placeholder !== ph) vn.placeholder = ph; };
      if (window.ResizeObserver) new ResizeObserver(fit).observe(vn); else fit(); }
    // (on a phone, return in the add card's year make model box with no color picked yet keeps the name and puts the keyboard away, as the check over
    // ios's keyboard does: it pressed "add to garage", which outlined the dots in red. with a color picked, return adds, as before. its key says which: "done"
    // or "go", set each time the box takes the cursor. a computer's too (its return added with no color, and outlined the dots))
    if (!ed) { const vn = g('#vn'), hint = () => { vn.enterKeyHint = ext() ? 'go' : 'done'; }; hint(); vn.addEventListener('focus', hint);
      vn.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.isComposing || ext()) return; e.preventDefault(); vn.blur(); }); }
    // return in the year make model box of a car being edited in its card: the cursor leaves the box
    if (HOST && ed) g('#vn').addEventListener('keydown', e => { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); const vn = g('#vn'), name = lc(vn.value.trim());
      if (!name) { vn.classList.add('bad'); return; }
      vn.blur(); });
    // (and whenever the cursor leaves the box, with the rest of what's in the editor: see auto. an empty box gets its outline and nothing is saved)
    if (HOST && ed) g('#vn').addEventListener('blur', () => { if (!g('#vn').value.trim()) g('#vn').classList.add('bad'); else autoSoon(); });
    // a car being edited in its card saves as it goes. what the editor holds is gathered (gather), and whenever it
    // isn't what was last saved it's sent (auto): when a detail's box folds back to its row or a color's part closes (open0), when the cursor leaves a box, when a date is
    // picked. the card's own top, over the editor, is drawn again from what was saved (vedPatch), so it shows the car as it will be. the green pill reads "done" and only
    // closes; a press off the card closes too, and neither loses anything. "mark as sold" still waits for the editor to close, and a delete is still its own two presses
    const wasSold = sold, rawNow = () => ed ? ((HOST && findVeh(v.id)) || v).raw : null;   // (the car as it's saved now: each save here changes it)
    // what this editor's sold price and private fields go from (B): the car as it opened, then what this editor last sent of them, and the server's sold price when
    // a change of it was left out. a save sends of those only what differs from B, and names B's sold price mark (srev): made over an older copy than the server's, it is left
    // out, never undoing what another device changed meanwhile (making public again a price made private there, say), and what wasn't changed here isn't sent at all
    const B = {tag: ed ? v.raw.sold_tag || '' : '', pub: spPub0, amt: spAmt0 == null ? null : spAmt0, vin: String(r.vin || '').trim().toUpperCase(), title: String(r.title || '').toUpperCase(), reg: r.reg_expires || ''};
    // (the "public" pill: on or off, and turned, its dot with it. quiet: set to what's saved, with no fade)
    const spPub = () => !!(g('.spflag') && g('.spflag').classList.contains('on'));
    const spSet = (on, quiet) => { const pb = g('.spflag'); if (!pb) return; if (!quiet) { pb.classList.add('tg'); clearTimeout(pb._tg); pb._tg = setTimeout(() => pb.classList.remove('tg'), 270); }
      pb.classList.toggle('on', on); pb.setAttribute('aria-pressed', on); const d = g('#vsp') && g('#vsp').closest('.pdate').querySelector('.vis'), red = spRed(on); if (d) { d.classList.toggle('r', red); d.classList.toggle('g', !red); d.title = red ? 'only you' : 'others see it'; } };
    const gather = (quiet, fin, open) => {   // (quiet: nothing is outlined or scrolled to for what's missing. fin: the editor is closing. open: what it opens with, a vehicle with no color yet too)
      const name = lc(g('#vn').value.trim());
      if (!name) { g('#vn').classList.add('bad'); if (!quiet) g('#vn').focus(); return null; }
      // (a dealer's car saved with a color's name and no color: the color the lists now have for exactly that name goes with the next save (nameHex). only where
      // there is none: a color picked or saved before is never changed. what's gathered as the editor opens has it too, so opening and closing sends nothing)
      const extFill = !ext() && DLR ? nameHex('e', ext.pts(), name) : '';
      if (!ext() && !extFill && !open) {
        if (quiet) return null;
        if (noExt) { noExt(); return null; }
        const hr = sheet.classList.contains('sidemode') && document.querySelector('#side .sx .hexrow');   // (no dots in the middle card: the custom card's hex box gets the outline)
        if (hr) { hr.classList.add('bad'); return null; }
        g('#pext').classList.add('bad'); g('#pext').scrollIntoView({block: 'center', behavior: 'smooth'}); return null; }
      const f = {name, paint: ext() || extFill, paint_name: ext.pts() ? (n => (w => w ? w + ' ' + n.slice(0, 59 - w.length) : n)(ext.flagOn() ? ext.flagWord() : progSplit(ext.pts(), name)[0]))(progStrip(ext.pts(), name)) : null};   // (the flag's word and its space keep the stored name inside its 60)
      { const on = ext.addOn('str') && !!acc(); f.accent = on ? acc() : null; f.accent_name = on && acc.pts() ? (n => (w => w ? w + ' ' + n.slice(0, 59 - w.length) : n)(acc.flagOn() ? acc.flagWord() : progSplit(acc.pts(), name)[0]))(progStrip(acc.pts(), name)) : null;   /* (a name that already starts with the pill's word keeps it once) */ f.accent_kind = on ? accKind : null;
        const t = on && accKind === 'stripes' && strm() ? strm() : null; f.trim = t; f.trim_name = t ? (strm.pts() || (EXT_COLORS.find(c => c[1] === t.toLowerCase()) || [])[0] || '').toLowerCase() || null : null; }
      if (ONE && g('#pwrp')) { const w = swrp() || null; f.wrap = w; f.wrap_name = w ? (swrp.pts() || (EXT_COLORS.find(c => c[1] === w.toLowerCase()) || [])[0] || '').toLowerCase().slice(0, 60) || null : null; }   // (the wrap: its color and name; removed, both empty)   // (the trim goes with the stripes: none without them)
      { const on = ext.addOn('int') && (!!int() || (DLR && !!int.pts())); f.interior = on ? int() || (DLR ? nameHex('i', int.pts(), name) : '') || colorWord(progStrip(int.pts(), name), INT_COLORS, EXT_COLORS) || null : null;   /* (a name with no color picked: its color word's dot, "black" in "black nappa leather") */ f.interior_name = on && int.pts() ?   /* (a dealer's interior known only by name keeps it) */ (n => (w => w ? w + ' ' + n.slice(0, 59 - w.length) : n)(int.flagOn() ? int.flagWord() : progSplit(int.pts(), name)[0]))(progStrip(int.pts(), name)) : null;
        f.interior2 = on && int() && int2() ? int2() : null; }   // (the second color, only beside a first: always sent, so one taken off is cleared)
      if (b.querySelector('.wh2.ext2')) f.paint2 = f.paint && paintTwoName(ext.pts()) && ext2() ? ext2() : null;   // (the paint's second color: sent whenever its row is in the editor, so one taken off, or a name no longer two colors', clears it)
      // sold date: the day it's marked sold; on a vehicle already sold, whatever the sold date box says
      if (ed) { f.status = sold ? 'sold' : pend ? 'pending' : 'active'; f.sold_on = !sold ? null : g('#vso').value || null; }   // (a cleared sold date stays cleared: marking sold fills in today itself, see #sold)
      // sold price: public (the "public" pill on: sold_pub, which anyone who can see the car sees) or private (sold_for, one of the four private fields locked below)
      // (sold_pub is sent only when the sold price changes, public or private: each change counts one (the server's applyOps), so a save of anything else never does.
      // spS: the price as the editor holds it, for the save's signature, which mustn't change once the save lands)
      const sc = {}, sa = {};   // (the four private fields: sc the ones changed here, from B, locked below and never sent in the clear; sa all of them, for the save's signature)
      let spS = null, spTo;
      if (sold && g('#vsp')) { const sp = parseAmt(g('#vsp').value), val = sp == null ? null : sp / 100, pub = spPub() && val != null; spS = [pub, val]; sa.sold_for = pub ? null : val;
        if (pub !== B.pub || cents(val) !== cents(B.amt)) { spTo = pub ? val : null; sc.sold_for = sa.sold_for; } }
      // (saving as it goes: "mark as sold" pressed, or pressed off, isn't part of it. the car stays as it was, sold or not, until the editor closes)
      if (!fin && ed && sold !== wasSold) { const R = rawNow(); f.status = wasSold ? 'sold' : pend ? 'pending' : 'active'; f.sold_on = wasSold ? R.sold_on || null : null; delete sc.sold_for; delete sa.sold_for; spS = null; spTo = undefined; }
      if (OLD) {   // (the listing's details; price is the car's own price field)
        const pr = parseAmt(g('#vdp').value), mi = parseAmt(g('#vdm').value), wf = b.querySelector('.accfold[data-f="whl"]'), wc = !wf.hidden && whl() ? whl() : '';
        f.price = pr == null ? null : pr / 100;
        f.dealer = {miles: mi == null ? null : Math.round(mi / 100), stock: g('#vds').value.trim(), transmission: lc(g('#vdt').value.trim()), url: g('#vdu').value.trim(),
          brakes: g('#vdk').value, wheel: wc ? [wc, (whl.pts() || '').toLowerCase()] : null};
      }
      if (!OLD) {   // (the specs that are open and filled in; a part that was removed, or left empty, isn't kept)
        const pc = (on, pk, l) => on && (pk() || (DLR && pk.pts())) ? [pk() || (l && DLR ? nameHex(l, pk.pts(), name) : '') || '', (pk.pts() || (EXT_COLORS.find(c => c[1] === (pk() || '').toLowerCase()) || [])[0] || '').toLowerCase()] : null,   // (a dealer's wheels known only by name keep it, no color yet) (a color picked from the dots goes by the dot's name)
           mi = null, tr = spOn.trn ? lc(g('#vst').value.trim()) : '', en = spOn.eng && g('#vse') ? lc(g('#vse').value.trim()) : '';
        // (a person's build number: kept as the run has it, "076/600". a box left empty takes it off; a number that isn't one of the run's, or a name that
        // isn't a numbered car's, leaves what's saved as it is. always sent, '' for none, so the server tells this page from one that doesn't know of it)
        const un0 = ed && rawNow().specs ? String(rawNow().specs.unit || '') : '', ut = unitOf(name), ub = !DLR && g('#vdun') ? g('#vdun').value.trim() : null,
           un = ub == null || !ut ? un0 : ub ? unitFit(ub, name) || un0 : '';
        const sp = {miles: null, transmission: tr, engine: en, unit: un,   // (miles: a dealer's alone)
           wheel: pc(spOn.whl, swh, 'w'), brake: pc(spOn.brk, sbk)};
        const none = !sp.transmission && !sp.engine && !sp.wheel && !sp.brake && !sp.unit;
        if (DLR) {   // (a dealer's car: these are its listing's, kept in `dealer`, never as specs. brakes go by the picker's dot: its name, red as 's'. a two-tone wheel, which the picker can't make, stays unless a color is picked)
          const R = ed ? rawNow().dealer || {} : {}, m = g('#vsm') ? parseAmt(g('#vsm').value) : null, bd = sp.brake ? BRK_COLORS.find(c => c[1] === String(sp.brake[0]).toLowerCase()) : null, bn = bd ? bd[0] : '';
          f.dealer = {miles: g('#vsm') ? (m == null ? null : Math.round(m / 100)) : R.miles == null ? null : R.miles, stock: g('#vdst') ? g('#vdst').value.trim() : R.stock || '', unit: g('#vdun') ? g('#vdun').value.replace(/\s+/g, '') : R.unit || '', transmission: tr, engine: en,
            x: g('#vdxk') ? (([a, b]) => a && b ? [a, b, cus2()] : null)([lc(g('#vdxk').value.trim()), lc(g('#vdxv').value.trim())]) : R.x || null,   // (always three parts: its color, or '' for none, so a color taken off is told from a page that never knew of one)   // (its custom row: both words or none)
            // (calipers in a color that isn't one of the dots, or a dot's color under a name of its own (speed yellow, pccb's hex): kept as [hex, name] in brake, brakes left empty)
            ...(cb => ({brake: cb ? [String(sp.brake[0]).toLowerCase(), String(sp.brake[1] || '').toLowerCase()] : null}))(sp.brake && (!bd || (sp.brake[1] && sp.brake[1] !== bd[0] && !/^pccb\b/.test(sp.brake[1])))),
            url: g('#vdu') ? g('#vdu').value.trim() : R.url || '', brakes: sp.brake && (!bd || (sp.brake[1] && sp.brake[1] !== bd[0] && !/^pccb\b/.test(sp.brake[1]))) ? '' : (pm => pm && bn === pm[1] ? R.brakes : bn === 'red' ? 's' : bn)(String(R.brakes || '').match(/^pccb ([a-z]+)$/)),   // (ceramics with calipers in a color stay that while the dot is still that color)
            wheel: sp.wheel && wh2() ? [[sp.wheel[0], wh2()], wh2Name()] : sp.wheel};   // (two colors: [[first, second], name]; an outline: a third thing, its hex)
        } else { if (sp.wheel && wh2()) sp.wheel = [[sp.wheel[0], wh2()], wh2Name()]; if (!none || (ed && rawNow().specs)) f.specs = none ? null : sp; }   // (anyone's two-color wheels: [[first, second], name])
      }
      if (g('#vpr')) {
        const pr = parseAmt(g('#vpr').value); f.price = pr == null ? null : pr / 100;
        if (g('#vr')) Object.assign(sa, {reg_expires: g('#vr').value || null, vin: g('#vvin').value.trim().toUpperCase(), title: g('#vt').value.trim().toUpperCase()});
        if (g('#vr') && ed && !r.dealer && (rawNow().reg_tag || REG_LOOKS.includes(rawNow().plate_style))) f.reg_tag = sa.reg_expires ? sa.reg_expires.slice(0, 7) : null;   // (a plate with stickers: they follow a changed registration date, start with a first one, and go with it)
        else if (DLR && g('#vvin')) sa.vin = g('#vvin').value.trim().toUpperCase();   // (a dealer's car has no title or registration here)
        for (const [k, b] of [['vin', 'vin'], ['title', 'title'], ['reg_expires', 'reg']]) if (k in sa && (sa[k] || '') !== (B[b] || '')) sc[k] = sa[k];   // (only what was changed here)
      }
      f.bought = g('#vb') ? g('#vb').value || null : null;   // no date picked: none saved (not today)
      // (again: sent only when the pick isn't what's saved, so a save of something else never sends the link again, and one to an entry no longer sold stays as it is)
      { const a = agSel(); if (a !== null && ed && a !== ((rawNow() || {}).again || '')) f.again = a || null; }
      const sig = JSON.stringify([f, sa, spS]); if (spTo !== undefined) f.sold_pub = spTo;
      return {f, sc, sig, spS};   // (sig: what's in the editor, to tell whether anything has changed since the last save)
    };
    // a public sold price being made private that can't be locked here (no key on this device, or the lock failed): it is taken off public view at once, and its
    // amount stays only in this editor (spHeld: memory, never the saved copy or the changes waiting to be sent) until it can be locked. the box is outlined, the next save
    // tries again (with the password asked for first where the key isn't here), and the editor asks before closing without it. false: not a public price being made private
    // the rest of the change goes with it (its other fields: only what has to be locked waits), but not the stickers' month, which follows a registration date
    // that waits too
    let spHeld = null;
    const spHold = (f, sc, vid, R, nokey) => {
      if (!(R && R.sold_pub != null && 'sold_pub' in f && f.sold_pub == null && sc.sold_for != null)) return false;
      spHeld = sc.sold_for; { const k = Object.assign({}, f, {sold_pub: null}); delete k.reg_tag; const o = {kind: 'vehicle', id: vid, fields: k, srev: B.tag}; gOp(o); bTag(o); B.pub = false; B.amt = null; }
      const bx = g('#vsp') && g('#vsp').closest('.pdate'); if (bx) bx.classList.add('bad');
      toast(nokey ? 'the sold price isn’t saved yet' : 'the sold price isn’t saved yet: try again');   // (short: the outlined box, the sheet that follows and the ask on closing say the rest)
      if (nokey) keyFor(() => flush(false))();
      return true;
    };
    const spDone = () => { if (spHeld == null) return; spHeld = null; const bx = g('#vsp') && g('#vsp').closest('.pdate'); if (bx) bx.classList.remove('bad'); };
    // (what the ask says: it's off public view only once the server has it so, never while the change is still waiting to be sent or was left out; and whatever
    // else of the private fields is waiting with the sold price, typed here but not locked, is named, since closing goes without it too)
    const spWhat = () => { const d = {vin: g('#vvin') ? g('#vvin').value.trim().toUpperCase() : B.vin, title: g('#vt') ? g('#vt').value.trim().toUpperCase() : B.title, reg: g('#vr') ? g('#vr').value || '' : B.reg};
      return ['sold price', ...[['vin', 'vin'], ['title', 'title number'], ['reg', 'registration date']].filter(([k]) => (d[k] || '') !== (B[k] || '')).map(([, n]) => n)]; };
    const spOff = () => (rawNow() || {}).sold_pub == null && !vOps().some(o => o.kind === 'vehicle' && o.id === v.id && o.fields && 'sold_pub' in o.fields);
    const spAsk = () => { const w = spWhat(), one = w.length === 1, list = w.length > 2 ? w.slice(0, -1).join(', ') + ' and ' + w[w.length - 1] : w.join(' and '), off = spOff();
      return askSheet({title: one ? 'the sold price isn’t saved' : 'the ' + list + ' aren’t saved',
        text: (one ? (off ? 'it’s off public view, but it couldn’t be locked on this device, so it isn’t saved anywhere' : 'it couldn’t be locked on this device, so it isn’t saved anywhere, and it’s still public until this change reaches ' + SITE_ID.name)
          : 'they couldn’t be locked on this device, so they aren’t saved anywhere' + (off ? '. the sold price is off public view' : ', and the sold price is still public until this change reaches ' + SITE_ID.name)) + '. keep editing to try again, or close without ' + (one ? 'it.' : 'them.'),
        yes: one ? 'close without it' : 'close without them', no: 'keep editing', danger: true}).then(y => { if (y) spDone(); return !!y; }); };
    const seal = async (f, sc, vid, fin) => {   // (the private fields, locked into the car's fields; false when they couldn't be)
      if (Object.keys(sc).length) {
        const R = rawNow();
        if (CRY.key && !(ed && secLocked(R))) {   // (locked here with the key, then sent: the clear copies are cleared)
          const d = Object.assign({}, secOf(R), sc);
          // (nothing private changed: the blob isn't locked again and sent. the server writes a change to the locked fields only while the vehicle's sold price mark
          // is the one this page knows, so a blob sent for nothing could be left out, and said to be, after the price changed on another device)
          if (!(ed && secSame(d, R))) {
            if (secEmpty(d)) { f.sec = null; SECV.delete(vid); }   // (none of the four filled in: no locked entry at all, so a device without the key shows no "locked" row for nothing)
            else { try { f.sec = await cSeal(CRY.key, cEnc.encode(JSON.stringify(d)), 'veh:' + vid); } catch (e) { if (!spHold(f, sc, vid, R)) toast('couldn’t lock them'); return false; } SECV.set(vid, {s: f.sec, d}); }
            Object.assign(f, {vin: null, title: null, reg_expires: null, sold_for: null}); }
        } else if (CRY.st === 'none' && !ME.dk) Object.assign(f, sc);   // (no key made yet on this account: the old way until they log in or lock them)
        // (a private field that can't be locked on this device: never sent in the clear, and never dropped without a word. the vin, title and registration
        // too, not the sold price alone: with the account's key changed on another device while the editor was open, they were taken as saved, and lost. the password is asked
        // for, and the change goes once it's typed)
        else if (sc.sold_for != null || sc.vin || sc.title || sc.reg_expires) {
          if (!spHold(f, sc, vid, R, true)) { if (CRY.key) toast('couldn’t lock them'); else { toast(sc.sold_for != null ? 'unlock to save the sold price' : 'unlock to save your changes'); keyFor(() => flush(false, fin))(); } } return false; }
      }
      return true;
    };
    // saving as it goes: one save at a time, in order (locking the private fields takes a moment), and only when the editor holds something that isn't saved yet
    // (lastF: all the editor held as it opened, then at its last save. a save sends only what differs from it, vChanged)
    const AUTOSV = !!(HOST && ed); let lastSig = null, lastF = null, autoQ = Promise.resolve(), autoT = 0;
    const flush = (quiet, fin) => autoQ = autoQ.then(async () => { clearTimeout(autoT); const c = gather(quiet, fin); if (!c) return false; if (c.sig === lastSig) return true;
      const all = c.f; c.f = vChanged(all, lastF); if (!await seal(c.f, c.sc, v.id, fin)) return false; lastSig = c.sig; lastF = all; if ('again' in c.f) agSentV = c.f.again || ''; if (Object.keys(c.f).length) sendB(c); spDone(); return true; }).catch(() => false);
    // (an edit's save: named with B's mark, and B moved on to what it sent. mineQ: the private fields each change sent from here carried, by its q, so a refused one's
    // are sent again)
    const mineQ = new Map();
    // (B's mark moves to the change's own as the car's saved copy's does: the copy here decides it (tagMoves, by its status before the change), as the server does)
    const bTag = o => { const x = ((S.g && S.g.vehicles) || []).find(y => y.id === v.id); if (o.q && x && x.sold_tag === o.q) B.tag = o.q; };
    function sendB(c){ const o = {kind: 'vehicle', id: v.id, fields: c.f, srev: B.tag}; gOp(o); bTag(o);
      if ('sold_pub' in c.f && c.spS) { B.pub = c.spS[0]; B.amt = c.spS[1]; } const ks = [];
      for (const [k, b] of [['vin', 'vin'], ['title', 'title'], ['reg_expires', 'reg']]) if (k in c.sc) { B[b] = c.sc[k] || ''; ks.push(b); } if (o.q && ks.length) mineQ.set(o.q, ks); }
    const auto = () => { if (AUTOSV && typeof VED !== 'undefined' && VED && VED.node === HOST && !VED.closing) flush(true); };
    // (a moment later: once the row that folded has finished moving (morph, VEH_MS), so the card's top changes after it, not with it)
    autoSoon = () => { if (!AUTOSV) return; clearTimeout(autoT); autoT = setTimeout(auto, VEH_MS + 60); };
    if (AUTOSV) { { const c = gather(true, false, true); g('#vn').classList.remove('bad'); lastSig = c && c.sig; lastF = c && c.f;
        // (a color filled in from its name as the page read the car isn't saved yet: it counts as changed, so it goes with the next save. a dealer's paint is filled in on the
        // car itself, hexWas: the server's own list of what the listing needs says it has none)
        if (lastF) { const x = v.raw, d = x.dealer || {}; if (!x.paint || (d.needs || []).includes('paint')) lastF.paint = null; if (!x.interior) lastF.interior = null; if (d.wheel && !d.wheel[0]) lastF.dealer = Object.assign({}, lastF.dealer, {wheel: d.wheel}); } }
      HOST.addEventListener('focusout', e => { if (e.target.matches && e.target.matches('#vpr, #vst, #vse, #vvin, #vt, #vsp, #vsm, #vdst, #vdu, #vdun, #vdxk, #vdxv')) autoSoon(); });
      HOST.addEventListener('change', e => { if (e.target.matches && e.target.matches('#vb, #vr, #vso')) autoSoon(); });
      // (closing: what's left unsaved goes first, "mark as sold" with it. kept even when a box is wrong (no name): the editor closes with the last good save)
      HOST._flush = () => flush(true, true);
      // (a sold price held here, not saved anywhere: the editor asks before it's closed some other way (vedDone, the tab bar). _spFix: a change to the sold price
      // the server left out, the box and pill set back to the server's)
      HOST._held = () => spHeld != null; HOST._heldAsk = spAsk;
      // (only for a refused change to this editor's vehicle. a held price the server didn't take off public view (it changed on another device) is held no more: the
      // box shows the server's; one it did take off stays held. the private fields a refused change from here carried count as unsent again, and what's typed here is saved
      // again at once, under the server's mark: they were taken as saved, so a vin typed with a refused sold price was never sent again, and was lost)
      // (sent again even where nothing in the editor has changed since: a refused vin or title, its sold price as it was, left what's in the editor the same as
      // what was last sent (lastSig), so flush took it as saved and sent nothing)
      HOST._spFix = ops => { const own = (ops || []).filter(o => o.id === v.id); if (!own.length) return; const sp = g('#vsp'), R = rawNow() || {}, s = secOf(R);
        if (spHeld != null) { if (R.sold_pub == null) return; spDone(); }
        const now = {vin: String(s.vin || '').trim().toUpperCase(), title: String(s.title || '').toUpperCase(), reg: s.reg_expires || ''}; let redo = false;
        for (const o of own) for (const k of mineQ.get(o.q) || []) { B[k] = now[k]; redo = true; }
        const pub = R.sold_pub != null, amt = pub ? R.sold_pub : s.sold_for;
        if (sp) { sp.value = amt ? '$' + moneyTxt(amt) : ''; spSet(pub, true); }
        Object.assign(B, {tag: R.sold_tag || '', pub, amt: amt == null ? null : amt}); if (redo) lastSig = null; flush(true); };
      // (a link the server refused, sent from here: the pick goes back to the link it kept, so the editor never shows one that isn't saved. a pick not sent yet stays)
      HOST._agFix = () => { if (!agReset) return; const was = (rawNow() || {}).again || '', now = agSel(); if (now === was || now !== agSentV) return; agReset(was); agSentV = was; const c = gather(true); if (c) lastSig = c.sig; }; }
    const save = async () => {
      if (FIX) { const c = gather(false); if (!c) return; shut(); FIX.save(c.f); return; }
      if (AUTOSV) { const c = gather(false, true); if (!c) return; await flush(false, true); if (spHeld != null && !(await spAsk())) return; if (typeof VED !== 'undefined' && VED && VED.node === HOST) VED.saved = true; shut(); return; }
      const c = gather(false); if (!c) return; const f = c.f, sc = c.sc;
      if (!ed) f.order = Math.max(0, ...(myVehicles() || []).map(x => ordOf(x) < 1e9 ? ordOf(x) : 0)) + 1;
      const vid = ed ? v.id : newId('v');
      if (!await seal(f, sc, vid)) return;
      const wasInl = sheet.classList.contains('inl');
      // adding in the garage itself (a computer): the add card doesn't fold back into the cars and reopen. it goes at once, the new car's card is drawn
      // in its place, and that card grows from the add card's height into the editor (vedOpen's from)
      const grow = !ed && ONE && wasInl && !HOST, from = grow ? sheet.getBoundingClientRect() : null;
      const wasUp = grow && inlUp > 0 ? inlUp : 0;
      // (the screen after "add to garage" used to pop open with no animation: the add card fades out where it is, a copy of it
      // over the new car's card, while the card's own head and editor fade in under it (vedOpen's fadeAt), the card growing from the add card's height as before)
      if (grow && !(SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches)) { const gh = sheet.cloneNode(true); gh.removeAttribute('id');   // (its insides keep their ids for these .3s: the add card's rules are written by id (#vn, #pext), and without them the copy's dots sat 16px higher. it's after the page in the document, so a look-up by id still finds the page's own first)
        gh.style.pointerEvents = 'none'; sheet.after(gh); gh.animate([{opacity: 1}, {opacity: 0}], {duration: INL_FADE, easing: EASE, fill: 'forwards'}).onfinish = () => gh.remove(); }
      if (grow) { sideClose(true); dClose(); if (document.activeElement && sheet.contains(document.activeElement)) document.activeElement.blur();
        document.querySelectorAll('.ighost').forEach(x => x.remove()); main.classList.add('gthold'); main.classList.remove('ghosted', 'inlmode', 'inlx', 'bodyoff'); main.style.minHeight = ''; inlBusy = false; inlReset(); if (wasUp) main.classList.add('kbfade', 'kbup'); }   // (gthold: the "+" and "sort", away while adding, stay away till the new car's editor has them put away itself (vedFocus): they showed for a moment in between)   // (the header stays away: see vedOpen's up)
      else if (!HOST) shut();
      if (ed) sendB(c); else gOp({kind: 'vehicle', id: vid, fields: f});   // (an edit: named with B's mark)
      if (HOST) { if (VED) VED.saved = true; shut(); }   // (saved, the card closes all the way once the editor has folded: see vedClose)   // (in the car's card: the card is redrawn with what was saved first, so the editor folds away to exactly what's left)
      if (grow) { const nv = findVeh(vid); if (nv && view === 'garage') { vedOpen(nv, true, from, wasUp); if (!VED) main.classList.remove('gthold'); return; } main.classList.remove('gthold'); if (wasUp) main.classList.remove('kbup', 'kbfade'); }
      // just added: once the card has gone (in the garage, once the cars have come back out of it), its details are offered, one time
      if (!ed && ONE) setTimeout(() => { const nv = findVeh(vid); if (nv && view === 'garage' && !sheet.classList.contains('open') && !inlBusy) vedOpen(nv, true); }, wasInl ? 1100 : 320);
    };
    g('#ok').onclick = save;
    // (the admin on a dealer's listing: the cursor goes to the first thing it still needs, once the card is up; wheels: their picker opens)
    if (FIX) setTimeout(() => { const n = FIX.need.join(' '), w = g('#dwadd');
      if (/wheels/.test(n) && w && !w.hidden) { w.click(); setTimeout(() => { const f = b.querySelector('.accfold[data-f="whl"]'); if (f) f.scrollIntoView({block: 'center', behavior: 'smooth'}); }, VEH_MS + 60); }   /* (once the picker has slid open) */ else { const t = /brakes/.test(n) ? g('#vdk') : /transmission/.test(n) ? g('#vdt') : /miles/.test(n) ? g('#vdm') : null; if (t) t.focus(); } }, 350);
    // "+ vin" and friends: the bubbles slide down as the full box opens above them, then the cursor (or the calendar) goes in
    { const u = b.querySelector('#unl'); if (u) u.onclick = () => CRY.st === 'lost' ? cryRecoverSheet() : crySheet(u.dataset.add ? 'add' : 'unlock'); }
    b.querySelectorAll('.privbox .pchip:not(#unl)').forEach(c => c.onclick = keyAsk(() => {
      const f = b.querySelector(`.pfold[data-i="${c.dataset.i}"]`), row = c.parentElement;
      c.remove(); if (!row.children.length) row.remove();
      ptsSlide(f, 0, true);
      const inp = f.querySelector('input');
      // a text box (vin, title no) takes the cursor right now, in the tap itself: a phone only raises its keyboard for that
      if (inp.type === 'date' || inp.dataset.dd) setTimeout(() => f.querySelector('label').click(), 60); else inp.focus({preventScroll: true});
    }));
    // (the sold price is locked the same way) (a public one isn't: it's typed in with no password)
    { const sp = g('#vsp'); if (sp) sp.addEventListener('focus', () => { if (!spPub()) keyAsk(() => sp.focus())(); }); }
    // the "public" pill in the sold price's box, after its words (the pts pill's look): on, the price is public and its dot green where others see the car; off, it's private, locked
    // with the other private fields. moving it into or out of the locked fields needs the key on this device: without it the password is asked for first, and the pill
    // only moves once it's in. the change saves as any other does, as it goes
    { const pb = g('.spflag'); if (pb) { pb.addEventListener('pointerdown', e => e.preventDefault());   // (the cursor stays in the price's box while it's typed in)
      pb.onclick = () => { const on = !spPub(), go = () => { spSet(on); autoSoon(); };
        if (ME && ME.dk && !CRY.key && (!on || !!(rawNow() || {}).sec)) keyFor(go)(); else go(); }; } }
    // mark as sold: light grey, tap and it turns bold red (tap again to undo). it takes effect when you save
    // (a dealer's "pending": the same pill beside it, sliding between its two widths the same way; it saves with the rest)
    { const pb = g('#pend'); if (pb) pb.onclick = () => { const w0 = pb.getBoundingClientRect().width; pend = !pend; pb.classList.toggle('on', pend); pb.setAttribute('aria-pressed', pend);
      if (pb.closest('.vacts') && pb.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) { const w1 = pb.getBoundingClientRect().width; if (Math.abs(w1 - w0) > .5) pb.animate([{width: w0 + 'px'}, {width: w1 + 'px'}], {duration: 250, easing: EASE}); } }; }
    { const sb = g('#sold'); if (sb) sb.onclick = () => {   // (held by reference: in a car's card it's moved out to the card's bottom row)
      const w0 = sb.getBoundingClientRect().width;
      sold = !sold; sb.classList.toggle('on', sold); sb.setAttribute('aria-pressed', sold);
      // (an earlier entry marked owned again: the entry after it still links back to it. said, and left linked: that link is changed only from the later entry)
      if (!sold && ed) { const nx = agNext(v.id); if (nx) toast('“' + lc(String(nx.name || '')) + '” still links back to this one as ' + agWord(DLR)); }
      // in a car's card it's a pill: it slides from the one width to the other, measured, its right edge still (.25s ease, the pills' own time)
      if (sb.closest('.vacts') && sb.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) { const w1 = sb.getBoundingClientRect().width; if (Math.abs(w1 - w0) > .5) sb.animate([{width: w0 + 'px'}, {width: w1 + 'px'}], {duration: 250, easing: EASE}); }
      // sold date and sold price slide (and fade) in under the purchase rows, or back out; a fresh sold date starts at today
      const f = g('.soldfold'); if (!f) return;
      if (sold && !g('#vso').value) { const d = g('#vso'); d.value = t; d.dispatchEvent(new Event('input', {bubbles: true})); d.dispatchEvent(new Event('change', {bubbles: true})); }   // (so the date box shows it)
      ptsSlide(f, sold ? 0 : f.getBoundingClientRect().height, sold);
      if (sold && DESK() && g('#vsp')) g('#vsp').focus({preventScroll: true});   // (marked sold: the cursor lands in sale price; phones skip it so the keyboard doesn't cover the card)
    }; }
    if (ed && !FRESH && !FIX) armDelete(g('#del'), v.parts.length ? `this also deletes its ${v.parts.length} item${v.parts.length === 1 ? '' : 's'}. it can’t be undone.` : 'this can’t be undone.',
      () => { const id = v.id; if (HOST && VED) vedDelete(id); else { shut(); gDelete(id); } });   // (in the card, it goes from where it is: vedDelete)
  });
}

