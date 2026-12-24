// o.own: it's your garage (vin, title, editing) · o.hide: prices hidden · o.k: prefix so search and garage open separately
// where each state's own site takes a registration renewal online (looked up 2026-11-21, checked again 2026-11-30; every one is the state's own site, or the portal its site sends people to).
// a state that renews through its counties or towns (alabama, hawaii, iowa, mississippi, new hampshire, tennessee, wyoming) has the state's page that leads to them.
// manitoba has none: its registration is renewed in person, at an agent. these addresses move every few years: a dead one is fixed here
const RENEW = dict({
  alabama: "https://www.revenue.alabama.gov/motor-vehicle/vehicle-licensing-offices/",
  alaska: "https://dmv.alaska.gov/vehicle-services/renew-vehicle-registration/",
  arizona: "https://azdot.gov/mvd/services/vehicle-renewal-services",
  arkansas: "https://www.arstar.arkansas.gov/",
  california: "https://www.dmv.ca.gov/portal/vehicle-registration/vehicle-registration-renewal/",
  colorado: "https://dmv.colorado.gov/renew-vehicle-registration",
  connecticut: "https://portal.ct.gov/dmv/vehicle-services/renew-vehicle-registration",
  delaware: "https://dmv.de.gov/mydmv.ejs",
  "district of columbia": "https://dmv.dc.gov/service/vehicle-registration-renewals",
  florida: "https://mydmvportal.flhsmv.gov/Home/en/ExpressRenew/Landing",
  georgia: "https://dor.georgia.gov/motor-vehicles/vehicle-registration-license-plates/renew-vehicle-registration",
  hawaii: "https://portal.ehawaii.gov/residents/transportation-and-vehicles/",
  idaho: "https://itd.idaho.gov/dmv/registrations-plates-titles/",
  illinois: "https://apps.ilsos.gov/LicenseRenewal/",
  indiana: "https://www.in.gov/bmv/registration-plates/vehicle-registrations/",
  iowa: "https://iowadot.gov/registration-plates",
  kansas: "https://ikan.ks.gov/",
  kentucky: "https://drive.ky.gov/Pages/Online-Registration-Renewal.aspx",
  louisiana: "https://expresslane.la.gov/vehicleregistration",
  maine: "https://apps1.web.maine.gov/online/bmv/rapid-renewal/",
  maryland: "https://mva.maryland.gov/title-registration/renew-registration",
  massachusetts: "https://www.mass.gov/how-to/renew-your-vehicle-or-trailer-registration",
  michigan: "https://michigan.gov/sos/all-services/tab-and-plate-renewal",
  minnesota: "https://dps.mn.gov/divisions/dvs/vehicle/vehicle-registration/vehicle-registration-renewal",
  mississippi: "https://www.dor.ms.gov/motor-vehicle/motor-vehicle-online-tag-renewal",
  missouri: "https://dor.mo.gov/motor-vehicle/plates/renewal.html",
  montana: "https://cars.dojmt.gov/app/_/",
  nebraska: "https://dmv.nebraska.gov/dvr/reg/vehicle-registration",
  nevada: "https://dmv.nv.gov/regrenewal.htm",
  "new hampshire": "https://dmv.nh.gov/vehicles-boats-or-titles/registration-renewal",
  "new jersey": "https://www.nj.gov/mvc/vehicles/regrenew.htm",
  "new mexico": "https://www.mvd.newmexico.gov/vehicles/vehicle-registration/renew-a-vehicle-registration/",
  "new york": "https://dmv.ny.gov/registration/renew-registration",
  "north carolina": "https://www.ncdot.gov/dmv/offices-services/online/Pages/my-ncdmv-registration-renewal.aspx",
  "north dakota": "https://apps.nd.gov/dot/mv/mvrenewal/renewal.htm",
  ohio: "https://bmvonline.dps.ohio.gov/bmvonline/oplates",
  oklahoma: "https://navigate.ok.gov/web/?Link=VehicleRenewal",
  oregon: "https://www.oregon.gov/odot/DMV/Pages/Vehicle/Registration.aspx",
  pennsylvania: "https://www.pa.gov/services/dmv/renew-vehicle-registration.html",
  "rhode island": "https://dmv.ri.gov/registrations-plates-titles/registration/registration-renewal",
  "south carolina": "https://www.dmv.sc.gov/Vehicle-Owners/Registration/Renew-My-Registration",
  "south dakota": "https://my605drive.sd.gov/TAP/eServices/_/",
  tennessee: "https://www.tn.gov/revenue/title-and-registration/renewals.html",
  texas: "https://www.txdmv.gov/motorists/register-your-vehicle",
  utah: "https://dmv.utah.gov/register/renewal/",
  vermont: "https://dmv.vermont.gov/registrations/renew",
  virginia: "https://www.dmv.virginia.gov/vehicles/registration",
  washington: "https://dol.wa.gov/vehicles-and-boats/vehicles/renew-or-replace-vehicle-tabs",
  "west virginia": "https://apps.wv.gov/DMV/SelfService/VehicleRenewal",
  wisconsin: "https://wisconsindot.gov/Pages/online-srvcs/renew-licens/plate-default.aspx",
  wyoming: "https://www.dot.state.wy.us/home/titles_plates_registration.html",
  // canada's provinces and territories: each one's own page for it (ontario renews most cars by itself; the northwest territories and nunavut are mostly in person, these are their pages for it)
  "alberta": "https://eservices.alberta.ca/vehicle-registration-renewals",
  "british columbia": "https://www.icbc.com/insurance/buy-renew-cancel",
  "new brunswick": "https://www.gnb.ca/en/topic/driving-transportation/registration-inspection/motor-vehicle-registration.html",
  "newfoundland and labrador": "https://www.gov.nl.ca/motorregistration/vehicle-ownership/",
  "northwest territories": "https://www.idmv.inf.gov.nt.ca/Vehicles/Registration/Renew-or-cancel-a-vehicle-registration",
  "nova scotia": "https://novascotia.ca/sns/services/help/vehicle-plate-renewal/",
  "nunavut": "https://www.gov.nu.ca/en/service-nunavut/private-vehicle-registration-nunavut",
  "ontario": "https://services.ontario.ca/web/licence-plate-renewal/information",
  "prince edward island": "https://www.princeedwardisland.ca/en/service/renew-your-vehicle-registration",
  "quebec": "https://saaq.gouv.qc.ca/en/vehicle-registration/renewal-vehicle-registration",
  "saskatchewan": "https://www.mysgi.ca/",
  "yukon": "https://yukon.ca/en/renew-vehicle-registration"
});
// the stars a hidden number shows as: one drawn star per character (the zero-width space gives the line its height and its baseline, as the number's own text would)
const starsHTML = n => `<i class="vst" style="--n:${Math.max(1, n)}" aria-hidden="true">${'<b></b>'.repeat(Math.max(1, n))}\u200b</i>`;
// (so that no cell is left empty: a row with no price, on a card where some other row has one, holds the price column with a
// "-" at the prices' weight, muted. a card with no prices at all puts every age in the price column's place instead: see ha)
const PNONE = '<span class="pp pnone">-</span>';
// the 2011 911 gt3 rs 4.0's own stripe, on any card of that name whatever its accent: one centered stripe in gt silver with a thin guards red strip along its top and its bottom
const RS40C = (list, n) => hex6((list.find(x => x[0] === n) || [])[1] || '');   // (its two colors by name: gt silver metallic from the named paints, #e0e0e0; guards red from the 911's own list, #df021b (the named paints' is pure #ff0000))
const RS40 = v => /^2011 porsche 911 gt3 ?rs 4[.,]0\b/.test(String(v.name || '').toLowerCase().replace(/[\s\u00a0]+/g, ' ').trim());   // (by how the name starts, any run of spaces as one, so a stray space or a word after it doesn't lose the stripe. "gt3rs", written as one word, too)
// a build number as its plaque has it: a pill like the odometer's, a darker grey; the car's own number set into it, the run's size after it in white. "076/600", or "621" alone
const unitHTML = u => { const m = String(u || '').match(/^(\d{1,4})(?:\/(\d{1,5}))?$/); return m ? `<span class="unit" aria-label="unit ${m[1]}${m[2] ? ' of ' + m[2] : ''}"><b>${m[1]}</b>${m[2] ? `<i><span class="usl">/</span>${m[2]}</i>` : ''}</span>` : ''; };
// a dealer's own row named "market": a country its flag is known for wears the flag as its dot, in the flag's own colors (the 2006 pantone
// standard's for italy, the common srgb for poland's law: white over crimson)
const MARKET_FLAGS = dict({ poland: 'linear-gradient(#fff 50%, #dc143c 50%)', italy: 'linear-gradient(to right, #008c45 33.333%, #f4f9ff 33.333% 66.667%, #cd212a 66.667%)' });
// an item's name keeps a short part in brackets ("(234,815 miles)") on one line: when the line wraps, the brackets go down whole
// (up to 24 letters inside: a longer one wraps as any words do)
const keepParens = h => h.replace(/\([^()]{1,24}\)/g, m => `<span class="nwr">${m}</span>`);
let dlrPlaces = [];   // (the dealer's places, for someone else's garage: set as it's drawn)
// a card opened or closed is drawn again alone, in its place, from what it was last drawn from (CARD_LAST, by its open key): the whole page used to be drawn
// again for one tap, so a garage of 373 cars spent about 100ms building and laying out every card twice per open and close, and the more cars the slower each tap.
// anything else going on (a card or an item being edited, another page) still takes the whole redraw
const CARD_LAST = dict({});
function cardRedraw(k, sec){
  const c = CARD_LAST[k]; if (!c || !sec || !sec.isConnected || VED || IED || (view !== 'garage' && view !== 'user')) return false;
  const v = (c[1].own && findVeh(c[0].id)) || c[0], t = document.createElement('template'); t.innerHTML = vehCard(v, c[1]);
  const nc = t.content.querySelector('.card.veh'); if (!nc) return false;
  sec.replaceWith(nc); specFitCards(nc); requestAnimationFrame(() => specFitCards(nc)); fitPlates(nc);
  return true;
}
function vehCard(v, o){
  if (v && v.mk === undefined) v.mk = carMake(v.name);   // (its make, for the colors named by it: 14-colors.js)
  // any age on the card (sold, bought, an item) is a switch: tapped, the whole card shows dates instead (and back)
  const sw = (t, d) => ageSw(t, d).replace('<span class="agx">', `<span class="agx" data-act="agetog" data-k="${esc((o.k || '') + v.id)}">`);
  CARD_LAST[(o.k || '') + v.id] = [v, o];   // (what this card was last drawn from: cardRedraw draws it again alone)
  const bv = v.wrap ? {...v, paint: v.wrap, paint2: '', paintName: v.wrapName} : v, p2 = paintTwo(bv);   // (a wrapped car's bar is the wrap's color, two-tone too)   // (a two-tone paint: the bar's top half and bottom half; either half pale outlines the whole bar, as the dot's ring does)
  const key = (o.k || '') + v.id, open = !!openVeh[key], own = v.sold ? (v.soldOn ? ageOf(v.date, v.soldOn) : {txt: ''}) : ageOf(v.date), parts = v.parts, hp = !!o.hide;
  // no money anywhere on this vehicle (or prices hidden): ages sit on the right where the price would be
  const soldRow = v.sold;   // sold vehicles: a red "sold" row up top (when and how long ago; the price comes back for your own, and for anyone's where it was made public)
  // the sold price shows on the owner's own card, and on anyone's where its owner made it public: a garage's "hide prices" hides purchase and item prices, never a
  // price made public car by car. the card then keeps its price column, and a price it hides leaves its place empty (pHid), not a "-", which says there is none
  const spShow = soldRow && v.soldFor > 0 && (!hp || v.soldPub), pHid = hp && spShow ? '<span class="pp"></span>' : PNONE;
  const ha = (hp && !spShow) || (!(v.price > 0) && parts.every(x => !(x.price > 0)) && !spShow);
  // skip the empty stuff: owned under a day, no items, $0
  // (a car bought today reads "owned today" instead of nothing, so a date just picked shows on the card. a sold car owned under a day still shows none)
  const ownTxt = own.txt === 'not yet' ? '' : own.txt === '0d' ? (v.sold ? '' : 'today') : own.txt;
  // the bought row: on a sold vehicle, how long ago it was bought (the time owned is up top); still yours, the time owned
  const boughtTxt = !ownTxt ? '' : v.sold ? agoTxt(ageOf(v.date).txt) : 'owned ' + ownTxt;
  const subOwn = ownTxt && !o.noBuy ? 'owned ' + ownTxt : '', subItems = o.noItems || !parts.length ? '' : parts.length + ' item' + (parts.length === 1 ? '' : 's');   // sold: purchase date to sold date. (NO_BUY: no time owned either, just the items)
  const sub = [subOwn, subItems].filter(Boolean).join(' · ');
  // the purchase row only shows when it has an age or a price; with nothing to show,
  // other people can't open the card at all (you still can, to add items or edit)
  const baseRow = !o.noBuy && !(v.raw && v.raw.dealer) && (parts.length > 0 || o.demo) && !!(ownTxt || (v.price && !hp));   // (not on a dealer's listing: its price row is the asking price, and it has no purchase to show)
  //   // purchase line only alongside items (o.noBuy: never, see NO_BUY)
  // your own cards always open (add item, edit vehicle); other people's when there are items to see, a sold date, or a paint
  // name that isn't already showing under the vehicle's name (with nothing else to show there, it sits there instead)
  // (no money showing, and the exterior paint the card's only detail (no stripes, interior, specs, items or sale): its dot and name go on the time owned's line, and the card has no body to open for it)
  // (and whatever else the card has: with no money showing, the color line (the paint or the wrap, its stripes, "over" the interior) is the line under the name, shut or open, and the time owned
  // and the item count come after it where there is room. it was a row of the opened card only, the shut card saying "24 items" and nothing of its colors)
  const paintBeside = !(v.raw && v.raw.dealer) && !!sub && (hp || !v.total) && !!(v.paintName || v.wrap || v.accentName || v.interiorName);   // (a sold vehicle's too: its color line stayed a row of the card, under "owned")
  // (a black interior is the first thing a shut card's line gives up, see fitPaint: marked here)
  const intBlk = /^black\b/i.test(String(v.interiorName || '').trim()) && !/[\/&]/.test(v.interiorName) && !v.cxx, ib = intBlk ? ' data-ib="1"' : '';   // (by its name: "black", "black leather"; not a split "black/red", not a flagged one)
  const paintInHead = paintBeside || (!!(v.raw && v.raw.dealer) || (!sub && (hp || !v.total))) && !!(v.paintName || v.wrap || v.accentName || v.interiorName);
  // (PL: a dealer's places, where this card's plate picks between them right under it: the admin on a dealer's saved listings, or, a dealer on their own cars, in place of the plate card with every state)
  const PL = o.places || (o.own && v.raw && v.raw.dealer && ME && ME.dealer && (ME.dealer.places || []).length > 1 ? ME.dealer.places : null);
  // (a province: km and CAD) (counted by unitPlace, so the editor's mileage and an import's units agree with the card) (a dealer's car with no location of its own is still
  // counted at the dealer's first place, but isn't said to be there: v.state stays empty)
  const CA = isCA(v.raw && v.raw.dealer && !v.sample ? unitPlace(v.state, v.plate, true, o.own ? ME && ME.dealer && ME.dealer.places : dlrPlaces) : v.state);
  const plated = !!(v.plate && v.state), placeName = PL && v.state ? (PL.find(x => x[0] === v.state) || [])[1] || v.state : '';   // (a plate is drawn only with its state: see plateHTML)
  const dlr = v.raw && v.raw.dealer, lurl = dlr && /^https?:\/\//i.test(String(dlr.url || '')) ? dlr.url : '';   // (lurl: the listing's link, drawn only as a web address. the server keeps nothing else; this holds here whatever comes)
    // a dealer's listing: the face is the home page's card (name and colors); opened, it shows miles, the price and a link to the listing
  const spc = dlr ? null : v.raw && v.raw.specs && typeof v.raw.specs === 'object' ? v.raw.specs : v.intBasic || (v.wrap && v.paintName) ? {} : null;   // (a wrapped car's own paint is a row here too)   // (wheels, brakes, transmission, miles: anyone's car)
  const canOpen = !o.still && (!!dlr || !!spc || o.demo ||o.own || (!o.noItems && parts.length > 0) || (v.sold && !!v.soldOn) || spShow || (!!(v.paintName || v.wrap || v.accentName || v.interiorName) && !paintInHead));   // (o.still: never opens, as on the sign up screen)
  const reg = () => { const n = Math.round((fromISO(v.reg) - fromISO(todayISO())) / 864e5), d = fromISO(v.reg);
    // (in its last 30 days, or past them, the days left turn red, and a car whose plate has a state gets a "renew online" pill after them: that state's own renewal page, in a new tab. nothing about the car goes with it)
    const ru = n < 30 && v.state ? RENEW[String(v.state).toLowerCase()] : '', renew = ru ? `<a class="vrenew" href="${esc(ru)}" target="_blank" rel="noopener noreferrer">renew online</a>` : '';
    const date = `${MON[d.getMonth()].slice(0, 3)} ${d.getDate()}, ${d.getFullYear()}`, left = `<span class="left ${n < 30 ? 'soon' : ''}">${n < 0 ? 'expired ' + -n + ' day' + (n === -1 ? '' : 's') + ' ago' : n === 0 ? 'expires today' : n + ' day' + (n === 1 ? '' : 's') + ' left'}</span>`;
    // beside a vin or a title number, the registration is a column of its own at the right, on their two lines: "registration" and its date level with the first, the days left
    // level with the second (.vnums, where there's room: a phone keeps it a row of its own under them, named "reg"). with neither, it's one row as it was
    return side => side ? `<div class="vregs"><div class="vrow vreg1"><span class="k"><span class="rl">registration</span><span class="rs">reg</span></span><span class="num">${date}</span></div><div class="vrow vreg2">${left}</div>${renew}</div>`
      : `<div class="vrow vregrow"><span class="k">reg</span><span class="regv"><span class="num">${date}</span>${left}${renew}</span></div>`; };   // (.regv: the date, the days left and "renew online" are one run that wraps as a whole, so the pill stays on their line wherever it fits and only drops under the date when it doesn't)
  // the opened card, top to bottom: what only the owner sees (vin, title, registration: a part of their own, at the very top), then the paint line (exterior, stripes, interior),
  // then the specs (wheels, brakes, miles, transmission), then sold, purchase and the items. (a dealer's car keeps its own order: its specs first, the paint with its price and items)
  // the vin and the title number sit in a grey pill, hidden: a star for each character, nothing of the number itself. pressing the pill shows the whole number
  // (and again hides it); copying, anywhere else on the row, never shows it, so a number can be copied on a shared screen. the stars are drawn (starsHTML, .vst),
  // spread over exactly the number's own width (the pill's hidden copy of it keeps that room), so nothing moves when it's shown. a redraw hides it again
  const numRow = (k, x) => `<button class="vrow" data-act="copy" data-v="${esc(x)}"><span class="k">${k}</span><span class="num cap vmask" data-full="${esc(String(x).toUpperCase())}" aria-label="${k} hidden. press to show">${starsHTML(String(x).length)}</span>${CP}</button>`;
  // (a dealer's car shows none of these, except what the owner had locked before the account became a dealer's: the locked row, and once unlocked their vin,
  // title and registration, so a person's own car kept on a dealer account isn't cut off from its own records)
  const ownRows = () => !o.own || (dlr && !secLocked(v.raw) && !v.vin && !v.titleNo && !v.reg) ? '' : `${secLocked(v.raw) ? `<button class="vrow vlock" data-act="unl"><span class="lkp">${SLOCK_SVG}locked</span><span class="num">vin, title<span class="rl"> and registration</span><span class="rs">, reg</span></span><span class="left">unlock</span></button>` : ''}${(nums => v.reg && !v.sold ? (nums ? `<div class="vnums">${nums}${reg()(true)}</div>` : reg()(false)) : nums)((v.vin ? numRow('vin', v.vin) : '') + (v.titleNo && !v.sold ? numRow(titleWord(v.state), v.titleNo) : ''))}`;   // (a sold car shows its vin alone: its title no and registration are kept, in case it's marked unsold, but not shown. a dealer's car: none of them, nor the locked row)
  // a dealer's interior: the open card's interior row, above wheels (it used to be on the closed card's color line when cxx)
  const dIntFace = false;   // (a dealer's interior is always the open card's interior row, a cxx one too: never on the closed card's color line)
  const pRow = (v.paintName || v.wrap || v.accent || v.interiorName) && !paintInHead ? `<li class="prow base ppaint">${paintLine(v, dlr)}</li>` : '';
  // (the line under the name is one line and may have left a color out to stay one: the opened card then has the whole color line as its first row, as a card with money showing has. there but not shown (.pdup) until the line says it left something out, .cut)
  const pDup = !dlr && paintInHead && !!v.interiorName && !!(v.paintName || v.wrap || v.accentName) ? `<ul class="list parts pdup"><li class="prow base ppaint">${paintLine(v)}</li></ul>` : '';
  return `<section class="card veh ${dlr ? 'dlrc' : ''} ${open ? 'open' : ''} ${v.pending ? 'pending' : ''} ${SHOW_INTERIOR && v.interior ? 'has-int' : ''} ${o.grip ? 'gripped' : ''}${ageDates[key] ? ' dates' : ''}${o.site ? ' solid' + (hex6(v.paint) && lumOf(hex6(v.paint)) < .35 ? ' dk' : '') : ''}" ${o.site && v.paint ? `style="--sc:${esc(v.paint)}"` : ''} data-id="${esc(v.id)}">
    ${o.grip ? `<span class="grip" role="button" tabindex="${dragMode() ? 0 : -1}"${dragMode() ? '' : ' aria-hidden="true"'} aria-pressed="false" aria-describedby="gripHelp" aria-label="move ${esc(v.name || 'vehicle')}"><i></i><i></i><i></i></span>` : ''}
    <i class="paint ${(p2 ? p2.some(paleBar) : paleBar(bv.paint)) ? 'pw' : ''}${p2 ? ' two' : ''} ${RS40(v) ? 'acc acc40' : v.accent ? (v.stripes || String(v.name || '').trim().toLowerCase() === '2016 porsche 911 r' ? 'acc acc2' : /\bgt3 rs\b/.test(v.name) ? 'acc accb' : 'acc') + (v.trim ? ' trm' : '') : ''}" style="${p2 ? '--pc:' + p2[0] + ';--pc2:' + p2[1] : bv.paint ? '--pc:' + bv.paint + ';background:' + bv.paint : ''}${RS40(v) ? ';--ac:' + RS40C(PTS, 'gt silver metallic') + ';--ac2:' + RS40C(P911, 'guards red') : v.accent ? ';--ac:' + v.accent + (v.trim ? ';--tr:' + v.trim : '') : ''}"></i>${SHOW_INTERIOR && v.interior ? `<i class="intr" style="background:${v.interior}"></i>` : ''}
    <button class="vhead ${canOpen ? '' : 'still'}" ${o.fix ? `data-act="dfix" data-car="${esc(v.id)}"` : canOpen ? `data-act="veh" data-k="${esc(key)}"` : 'tabindex="-1"'}>
      <span class="vmid">${(() => {
          return `<b class="vn">${o.site ? '' : esc(v.label || v.name)}</b>`; })()}<span class="cps"> · </span>
        <span class="vs">${dlr ? (v.paintName || v.wrap || v.accentName || dIntFace ? `<small class="vpaint">${paintLine(dIntFace ? v : {...v, interior: '', interiorName: ''}, dlr)}</small>` : '') + (dlr.pending && !dlr.sold ? '<span class="dpendp"><b>pending</b></span>' : '') : hp || !v.total ? '' : `<span class="vc">${fmtP(v.total, CA)}</span>`}${dlr ? '' : sub ? `${hp || !v.total ? '' : '<span class="cps"> · </span>'}${paintBeside ? `<small class="vpaint vbes vone"${ib}>${paintLine(v)}</small><small class="vbsep" aria-hidden="true">·</small>` : ''}<small${paintBeside && !subOwn ? ' class="vsi"' : ''}>${paintBeside && subOwn && subItems ? `${subOwn}<span class="vsi"> · ${subItems}</span>` : sub}</small>`
          // nothing else to show under the name (no money, time owned or items): the paint name goes there, with its dot
          : !dlr && (hp || !v.total) && (v.paintName || v.wrap || v.accentName || v.interiorName) ? `<small class="vpaint vone"${ib}>${paintLine(v)}</small>` : ''}${agChip(v, o, dlr)}</span></span>
      ${PL && !plated ? `<span class="dplat" data-act="dplate" data-k="${esc(key)}" role="button" tabindex="0"${v.state ? ' aria-label="location: ' + esc(placeName) + '"' : ''}>${esc(placeName || 'select location')}</span>`   // (no plate to press: the place's name stands where the plate would, or "select location" while the car has none, and opens the dealer's places as the plate does)
        : (PL && placeName ? `<span class="dplcur ${dplOpen === key ? 'on' : ''}">${esc(placeName)}</span>` : '') + plateHTML(v, o.own && !PL, PL ? key : '')}
    </button>
    ${PL ? `<div class="dplrow ${plated ? '' : 'np'} ${dplOpen === key ? 'open' : ''}" data-k="${esc(key)}">${PL.filter(([st]) => st !== v.state).map(([st, pl]) => `<button class="dplalt" data-act="dplset" data-car="${esc(v.id)}" data-st="${esc(st)}"><span>${esc(pl)}</span>${plated ? plateHTML({...v, state: st, plateStyle: ''}) : ''}</button>`).join('')}${!o.own || !v.state ? '' : plated
        ? `<button class="dplalt" data-act="plate" data-car="${esc(v.id)}">edit plate</button><button class="dellink" data-act="dpldel" data-car="${esc(v.id)}">remove plate</button>`
        : `<button class="dplalt" data-act="plate" data-car="${esc(v.id)}">add plate</button><button class="dplalt" data-act="dplset" data-car="${esc(v.id)}" data-st="">no location</button>`}</div>` : ''}   ${''/* (a dealer with more than one place: a press on the plate, or on the place's name, opens the other places right in the card under it; a press on one puts the car there) (and, the dealer's own: a plate can be added, changed on the plate's own card, or taken off, and a car can have no location) */}
    ${open && canOpen ? `<div class="vbody">
      ${dlr ? (() => { const dn = (c, name, half, ring) => `<small class="vpaint"><span class="pline"><span class="ptsname">${c ? `<i class="${half ? 'half' : ''}" style="background:${esc(c)}${ring ? ';box-shadow:inset 0 0 0 1px ' + esc(ring) : ''}">${half ? '<svg viewBox="0 0 6 12" width="6" height="12" aria-hidden="true"><path d="M6 0A6 6 0 0 0 6 12Z"/></svg>' : ''}</i>` : ''}${esc(name)}</span></span></small>`;
        const HX = /^#[0-9a-f]{3,8}$/i, wc = Array.isArray(dlr.wheel) ? dlr.wheel[0] : null, bk = String(dlr.brakes || '').toLowerCase(), pm = bk.match(/^pccb ([a-z]+)$/), cb = Array.isArray(dlr.brake) && HX.test(String(dlr.brake[0] || '')) ? dlr.brake : null, bc = cb ? cb[0] : BRAKE_COLORS[pm ? (pm[1] === 'red' ? 's' : pm[1]) : bk], bword = cb ? String(cb[1] || '') || hexName(cb[0]) : pm ? 'pccb · ' + pm[1] : BRAKE_WORDS[bk] || bk;   // (cb: calipers in a color of their own, by its name)   // (ceramics with calipers in a color of their own, "pccb black": the dot is the calipers' color and the words "pccb · black")
        // (a two-tone wheel, two hexes: the dot is half and half, left and right)
        const wbg = typeof wc === 'string' && HX.test(wc) ? wc : Array.isArray(wc) && wc.length === 2 && wc.every(x => HX.test(x)) ? `linear-gradient(to right, ${wc[0]} 50%, ${wc[1]} 50%)` : '', wh = wbg || (Array.isArray(dlr.wheel) && dlr.wheel[1]) ? [wbg, dlr.wheel[1]] : null;   // (a wheel known only by its name: the name, no dot)
        const L = [v.wrap && v.paintName ? ['exterior', `<small class="vpaint">${paintLine({paint: v.paint, paint2: v.paint2, paintName: v.paintName, pts: v.pts, ptsW: v.ptsW, mk: v.mk}, dlr)}</small>`] : null   /* (a wrapped car: the paint under the wrap, the first color row, as on a person's card; with interior, wheels and brakes too it is a fourth row) */, v.interiorName && !dIntFace ? [intWord(v.name, v.state, v.plateStyle), `<small class="vpaint">${paintLine({interior: v.interior, interior2: v.interior2, interiorName: v.interiorName, cxx: v.cxx, cxxW: v.cxxW, mk: v.mk}, dlr)}</small>`] : null, wh ? ['wheels', dn(wh[0], wheelName(dlr.wheel.slice(0, 2)) || String(wh[1] || '').toLowerCase())] : null   /* (no outline any more: a saved one isn't drawn) */   /* (a third thing in a dealer's wheel is its outline: the dot's own 1px hairline, in that color (a 2px ring before, which was too thick; the hairline is the one every dot has, only its color is the dealer's)) */, bc ? ['brakes', dn(bc, bword, true)] : Array.isArray(dlr.x) && dlr.x[0] && dlr.x[1] ? [esc(dlr.x[0]), dlr.x[0] === 'market' && MARKET_FLAGS[dlr.x[1]] ? dn(MARKET_FLAGS[dlr.x[1]], dlr.x[1]) : (xc => xc ? dn(xc, dlr.x[1]) : esc(dlr.x[1]))(hex6(dlr.x[2]) || xHex(dlr.x[1], v.name))]   /* (the row's own color: a whole dot before its value, as the wheels' is) */   /* (with none of its own, a value that is a color's name takes that color: xHex) */ : null].filter(Boolean),   // (a market row's country with its flag for the dot)   // (no brakes: the dealer's own row there, its label in the labels' look)
          R = [dlr.miles != null ? [CA ? 'km' : 'miles', odoHTML(dlr.miles)] : null, !unitHTML(dlr.unit) && dlr.engine ? ['engine', `<span data-eng="${esc(dlr.engine)}">${esc(dlr.engine)}</span>`] : null, dlr.transmission ? ['trans', `<span data-trn="${esc(dlr.transmission)}">${esc(dlr.transmission)}</span>`] : null, unitHTML(dlr.unit) ? ['unit', unitHTML(dlr.unit)] : null].filter(Boolean);   // (the engine over the transmission, as on a person's card: one order everywhere)   // (a car's build number, under trans) (a car with no build number: its engine there instead)
        if (!L.length) L.push(...R.splice(0));   // (no colors at all, the bmw: miles and transmission take the left column instead of leaving it empty)
        const n = Math.max(L.length, R.length);
        // (a dealer's card, opened: the colors on the left (a wrapped car's exterior, interior, wheels, brakes), miles and transmission on the right, side by side row for row; each label in the vin row's look)
        const cell = c => c ? `<div class="dcell"><span class="k">${c[0]}</span><span class="num">${c[1]}</span></div>` : '<div class="dcell"><span class="k"></span><span class="num"></span></div>';
        return n ? `<div class="dspecs">${Array.from({length: n}, (_, i) => cell(L[i]) + cell(R[i])).join('')}</div>` : ''; })() : ''}
      ${dlr ? '' : ownRows() + (pRow ? `<ul class="list parts">${pRow}</ul>` : '') + pDup}
      ${spc ? (() => {   // (the card says "trans", a dealer's card too; the editor's pill and row keep "transmission")   // (the specs, in the dealer card's own two columns: the colors on the left, miles and transmission on the right)
        const HX = /^#[0-9a-f]{3,8}$/i, dn = (c, name, half) => `<small class="vpaint"><span class="pline"><span class="ptsname"><i class="${half ? 'half' : ''}" style="background:${esc(c)}">${half ? '<svg viewBox="0 0 6 12" width="6" height="12" aria-hidden="true"><path d="M6 0A6 6 0 0 0 6 12Z"/></svg>' : ''}</i>${esc(name || c)}</span></span></small>`, col = x => Array.isArray(x) && HX.test(String(x[0] || '')) ? x : null, w2 = Array.isArray(spc.wheel) && Array.isArray(spc.wheel[0]) && spc.wheel[0].length === 2 && spc.wheel[0].every(x => HX.test(String(x))) ? spc.wheel : null, wh = w2 ? [`linear-gradient(to right, ${w2[0][0]} 50%, ${w2[0][1]} 50%)`, wheelName(w2)] : col(spc.wheel), bk = col(spc.brake);   // (anyone's two-color wheels: the dot half and half, as a dealer's)
        const L = [v.wrap && v.paintName ? ['exterior', `<small class="vpaint">${paintLine({paint: v.paint, paint2: v.paint2, paintName: v.paintName, pts: v.pts, ptsW: v.ptsW, mk: v.mk})}</small>`] : null,   // (a wrapped car: the paint under the wrap, its dot and any program's pill, as the closed card's line would have it)
          v.intBasic ? [intWord(v.name, v.state, v.plateStyle), dn(v.interior, v.intBasic)] : null, wh ? ['wheels', dn(wh[0], wh[1])] : null, bk ? ['brakes', dn(bk[0], bk[1], true)] : null].filter(Boolean), R = [spc.engine ? ['engine', `<span data-eng="${esc(spc.engine)}">${esc(spc.engine)}</span>`] : null, spc.transmission ? ['trans', `<span data-trn="${esc(spc.transmission)}">${esc(spc.transmission)}</span>`] : null, (u => u ? ['unit', unitHTML(u)] : null)(unitFit(spc.unit, v.name))].filter(Boolean);   // (a numbered car's build number, under trans as on a dealer's card: only where the name is one of the numbered cars, 17u-numbered-cars.js)
        if (!L.length) L.push(...R.splice(0));
        const n = Math.max(L.length, R.length), cell = c => c ? `<div class="dcell"><span class="k">${c[0]}</span><span class="num">${c[1]}</span></div>` : '<div class="dcell"><span class="k"></span><span class="num"></span></div>';
        return n ? `<div class="dspecs">${Array.from({length: n}, (_, i) => cell(L[i]) + cell(R[i])).join('')}</div>` : ''; })() : ''}
      ${dlr && !dlr.sold ? `<ul class="list parts"><li class="prow base dprice"><span class="pn">price</span><span class="pa"></span><span class="pp${dlr.pending ? ' dpend' : ''}">${dlr.pending ? '<span class="dpendq">sale pending</span>' : v.price ? fmtP(v.price, CA) : dlr.phone ? `<span class="agx cfp ${cfpOn[key] ? 'on' : ''}" data-act="cfp" data-k="${esc(key)}"><span class="a1">call for price</span><span class="a2">${esc(dlr.phone)}</span></span>` : 'call for price'}</span></li></ul>` : ''}   ${''/* (a listing with no price says "call for price" in the price's own row and look; tapped, it fades to the dealer's phone number, and back, as an age fades to its date) */}
      ${dlr ? ownRows() : ''}
      ${(() => { const sAge = soldRow && v.soldOn ? sw(agoTxt(ageOf(v.soldOn).txt), v.soldOn) : '', sd = soldRow && v.soldOn ? fromISO(v.soldOn) : null;
        const sRow = soldRow ? `<li class="prow base psold"><span class="pn"><b>sold</b>${sd ? `<span class="son">on ${MON[sd.getMonth()].slice(0, 3)} ${sd.getDate()}, ${sd.getFullYear()}</span>` : ''}</span>${ha || (!spShow && !(!o.noItems && parts.some(x => x.price > 0))) ? `<span class="pp age">${sAge}</span>` : `<span class="pa">${sAge}</span>${spShow ? `<span class="pp">${fmtP(v.soldFor, CA)}</span>` : PNONE}`}</li>` : '';   // (no sold price to show (someone else's garage gets one only where it was made public): with no priced items under it, the age takes the price's place at the right; with priced items, the price column stays in line with theirs and holds a "-")
        const rows = `${sRow}${dlr ? pRow : ''}${baseRow ? `<li class="prow base ${v.date && ownTxt ? 'agetap' : ''}" ${v.date && ownTxt ? `data-act="agetog" data-k="${esc(key)}" tabindex="0"` : ''}><span class="pn">purchase</span>${ha ? `<span class="pp age">${sw(boughtTxt, v.date)}</span>` : `<span class="pa">${sw(boughtTxt, v.date)}</span>${v.price ? `<span class="pp">${fmtP(v.price, CA)}</span>` : pHid}`}</li>` : ''}
        ${parts.map(x => { const age = sw(agoTxt(ageOf(x.date).txt), x.date);   // (an item still saving shows its age as any other: no "saving…")
          // prices hidden: the age moves over to where the price would be
          // (a dealer's listing: a buyer looks at the car's price, not its items', so an item with no price has no "-": its age takes the price's place, and with no date either its name has the whole row)
          const inner = `<span class="pn">${keepParens(esc(x.label || x.name))}</span>${dlr && !(x.price > 0) ? (x.date ? `<span class="pp age">${age}</span>` : '') : ha ? `<span class="pp age">${age}</span>` : `<span class="pa">${age}</span>${x.price != null ? `<span class="pp">${fmtP(x.price, CA)}</span>` : pHid}`}`;
          return `<li class="prow ${x.pending ? 'pending' : ''}">${o.own ? `<button class="ptap" data-act="editpart" data-car="${esc(v.id)}" data-p="${esc(x.id)}">${inner}</button>` : inner}</li>`; }).join('')}`.trim(); return rows ? `<ul class="list parts">${rows}</ul>` : ''; })()}
      ${dlr && lurl && !o.own ? `<div class="vacts"><a class="addpart" href="${esc(lurl)}" target="_blank" rel="noopener">view listing</a>${o.fix ? `<button class="editveh dneed" data-act="dfix" data-car="${esc(v.id)}">add ${esc(o.fix.map(x => x.replace(/ \(.*$/, '')).join(', '))}</button>` : ''}</div>` : ''}
      ${''/* (a dealer's own card: one row, not two. no "+ add item" for dealer accounts for now; "view listing" has its place at the left, and what the car still needs to be shown ("add wheels") sits 8px before "edit vehicle" at the right) */}${o.own ? `<div class="vacts">${dlr && !DLR_ITEMS ? (lurl ? `<a class="addpart${vedBack && vedBack.id === v.id && !o.k && Date.now() - vedBack.t < VED_MS ? ' vfin" style="animation-delay:-' + (Date.now() - vedBack.t) + 'ms' : ''}" href="${esc(lurl)}" target="_blank" rel="noopener">view listing</a>` : '') : `<button class="addpart plus${vedBack && vedBack.id === v.id && !o.k && Date.now() - vedBack.t < VED_MS ? ' vfin" style="animation-delay:-' + (Date.now() - vedBack.t) + 'ms' : ''}" data-act="addpart" data-car="${esc(v.id)}">${PLUS}<span>add item</span></button>`}${VED && VED.id === v.id && !o.k ? `<button class="editveh" data-act="veddone" style="opacity:${VED.o == null ? 1 : VED.o}">done</button>` : `${dlr && (dlr.needs || []).length ? `<span class="dnote${vedBack && vedBack.id === v.id && !o.k && Date.now() - vedBack.t < VED_MS ? ' vfin" style="animation-delay:-' + (Date.now() - vedBack.t) + 'ms' : ''}" title="others don’t see this vehicle until it has these">needs ${esc(dlr.needs.join(', '))}</span>` : ''}<button class="editveh${vedBack && vedBack.id === v.id && !o.k && Date.now() - vedBack.t < VED_MS ? ' vfin" style="animation-delay:-' + (Date.now() - vedBack.t) + 'ms' : ''}" data-act="editveh" data-car="${esc(v.id)}">edit vehicle</button>`}</div>` : ''}
      </div>` : ''}
  </section>`;
}
function myVehicles(){
  if (!ME || !S.g || S.g.user !== ME.username) return null;
  // waiting-to-save things show dimmed, except a reorder: that saves quietly in the background
  const quiet = o => o.kind === 'vehicle' && !o.op && o.fields && Object.keys(o.fields).every(k => k === 'order');
  const pend = new Set(vOps().filter(o => !quiet(o)).map(o => o.id));
  return sortVeh(S.g.vehicles.map(x => normVeh(x, pend)));
}
// logged out: centered like the landing page. a few vehicles, drawn as the real cards, so you can see what a garage is; then the line, the two buttons, and the fine print.
// the cars are the admin's "home page" list (the site's saved 'homecars'; until one is saved, HOME_CARS in the admin's script): the ones in slots 1 and 2 first,
// then the one in slot 3, whose card opens with a price and items. each is given a year, a color and a plate from what its list allows, once per visit, so moving
// between pages doesn't reshuffle them
const gpick = a => a[Math.floor(Math.random() * a.length)];
// the 997.1 turbo coupe 6-speed's colors (every color has the same odds here)
const P911 = [['black', '#080808'], ['arctic silver metallic', '#dce2f0'], ['gt silver metallic', '#c6cad0'], ['carrara white', '#edeef0'],
  ['basalt black metallic', '#35332f'], ['meteor grey metallic', '#a6a8a8'], ['slate grey metallic', '#75899b'], ['guards red', '#df021b'],
  ['atlas grey metallic', '#62656f'], ['midnight blue metallic', '#123d6a'], ['speed yellow', '#ffdd52'], ['cobalt blue metallic', '#2c56bc'],
  ['paint to sample metallic', ''], ['lapis blue metallic', '#2c5ea8'], ['paint to sample non-metallic', ''], ['macadamia metallic', '#493322'],
  ['carmona red metallic', '#713d4a'], ['creme white', '#e8eade'], ['ruby red metallic', '#8f000c'], ['dark olive metallic', '#3e493f'],
  ['aqua blue metallic', '#214fbd'], ['forest green metallic', '#29522b'], ['porsche racing green metallic', '#2e695c'], ['dark teal metallic', '#1d5162'],
  ['malachite green metallic', '#518080'], ['nordic gold metallic', '#c36513']];
// colors a car never comes in, by its name: a 911 s/t is never shore blue metallic, a 911 r never plain white. the home page page won't add it to
// such a car, its list shows it crossed out, and a card is never drawn in it
const NO_COLOR = [[/\b911 s\/t\b/, /^shore blue( metallic)?$/], [/\b911 r$/, /^white$/]];   // (a 911 r: plain "white" only; any other white is fine)
const noColor = (car, n) => NO_COLOR.some(([c, x]) => c.test(String(car || '').toLowerCase()) && x.test(String(n || '').toLowerCase()));
const DARK = matchMedia('(prefers-color-scheme: dark)');
// a color in a car's list with no hex of its own, named "paint to sample" (or "... metallic" / "... non-metallic"): any paint from the paint to sample list, a metallic one or not, to match its name
const hcPtsOf = n => /non-metallic/.test(n) ? gpick(PTS.filter(x => !/metallic/.test(x[0]))) : /metallic/.test(n) ? gpick(PTS.filter(x => /metallic/.test(x[0]))) : gpick(PTS);
// what the third card cost, when it was bought, and its items, as a real card's data (every price in cents). its price: from its low to its high in steps of $50; bought on any day from
// its first date up to yesterday (the card works out "owned 2y 5m" from that date, like any other). its items, in their order, each on a later day than the one before, between the purchase
// and today, the last one always within the last year (so its age reads "3m 19d", never "1y 2m"). each item has its full name for a computer and, for a phone, shorter wordings, longest first:
// the longest that fits on one line is used (see gateBmwArm). the card's total is the price plus the items, like any card's
const HC_T0 = {lo: 350000, hi: 650000, since: '2023-01-01', items: []};
function hcBought(c){
  const t = {...HC_T0, ...(c && c.t || {})}, lo = Math.min(t.lo, t.hi), hi = Math.max(t.lo, t.hi), price = lo + 5000 * Math.floor(Math.random() * (Math.floor((hi - lo) / 5000) + 1));
  const day = d => iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + (d.getHours() >= 12 ? 1 : 0)));   // (the DST hour: round to the nearest midnight)
  const a = fromISO(/^\d{4}-\d\d-\d\d$/.test(t.since || '') ? t.since : HC_T0.since), now = fromISO(todayISO()), n = Math.max(0, Math.round((now - a) / 864e5) - 1);
  const bought = new Date(a.getFullYear(), a.getMonth(), a.getDate() + Math.floor(Math.random() * (n + 1)));
  const items = (Array.isArray(t.items) ? t.items : []).filter(x => x && x.n), ds = [];
  let top = now;
  for (let k = items.length - 1; k >= 0; k--) {   // (from the last item back: each one between the purchase and the day of the one after it)
    const yr1 = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate() + 1), from = k === items.length - 1 ? new Date(Math.max(bought, Math.min(yr1, top))) : bought;
    const d = new Date(+from + Math.floor(Math.random() * (Math.max(0, Math.round((top - from) / 864e5)) + 1)) * 864e5); ds[k] = d; top = d;
  }
  const parts = items.map((x, k) => { const alts = (Array.isArray(x.s) ? x.s : []).filter(Boolean), p = Math.max(0, Math.round(+x.p || 0));
    return {id: 'gate-' + k, name: GATE_DESK() || !alts.length ? x.n : alts[0], alts: alts.length ? alts : [x.n], price: p, date: day(ds[k])}; });
  return {price, total: price + parts.reduce((s, x) => s + x.price, 0), date: day(bought), parts};
}
// the third card's own details, shown opened where a computer's page has the room for them under the card and over the words (gateFullFit): its wheels, its brakes,
// its engine and transmission, and a black seat where its color came with none. by the vehicle's name, so a list saved before this has them too; a vehicle not named here opens as it did
const HC_FULL = {'bmw f650gs': ['silver', '19"/17" spoke', '652cc single-cylinder', '5-speed manual'], 'bmw f650gs dakar': ['silver', '21"/17" spoke', '652cc single-cylinder', '5-speed manual'],
  'bmw f800gs adventure': ['black', '21"/17" spoke', '798cc parallel twin', '6-speed manual'], 'bmw r1200gs adventure': ['black', '19"/17" tubeless spoke', '1170cc air/oil-cooled boxer twin', '6-speed manual']};
function hcFull(v){
  const f = HC_FULL[String(v.name || '').replace(/^\d{4}(?: – \d{4})? /, '')]; if (!f) return {};
  const hx = n => (EXT_COLORS.find(x => x[0] === n) || [0, ''])[1];
  return {fullData: {raw: {specs: {wheel: [hx(f[0]), f[1]], brake: [hx('charcoal'), 'brembo'], engine: f[2], transmission: f[3]}}, ...(v.interiorName ? {} : {interior: (INT_COLORS.find(x => x[0] === 'black') || [0, '#111111'])[1], intBasic: 'black'})}};
}
// (the details put on the card's vehicle, or taken off again: the shut card is the same either way)
function hcFullSet(v, on){
  if (!v || !v.fullData) return;
  if (on) Object.assign(v, v.fullData, {full: true}); else { Object.keys(v.fullData).forEach(k => delete v[k]); v.full = false; }
}
// (drawn the first time the page is shown, once the paint lists further down have loaded)
let GATE_DEMO = null;
// the sample garage's dot: one of the house palette's colors (HOUSE_PAL, the waitlist's dots), picked once per visit; the name always reads @username
let GATE_USER = null;
const gateUser = () => GATE_USER || (GATE_USER = gpick(Object.values(HOUSE_PAL).flat()));
// on a screen too short for all three cards plus the words and buttons without scrolling (a first-gen se), only the first two show: the third is left out
let GATE_TWO = false, GATE_3H = 0;   // (GATE_3H: the third card's height and its gap, measured when it was left out)
// a phone can be measured while its screen is still short (an in-app browser like x's opening, its bars settling), and the third card stayed left out for the visit. so
// whenever the screen changes, and once the fonts are in, the room is looked at again: the words' room above (to the bottom card) and below (to the dock), with
// the words' height. if the left-out card fits with the same test gatePlace uses (the words between the cards and the dock with a card gap above and below), it's drawn again with three
function gateRecheck(){
  if (!GATE_TWO || !GATE_3H || ME || view !== 'garage' || GATE_DESK()) return;
  const g = document.querySelector('main .gate2'), d = g && g.querySelector('.gdemo'), n = document.querySelector('nav'), lead = g && g.querySelector('.glead'), fine = g && g.querySelector('.gfine');
  if (!d || !n || !lead || !fine || d.classList.contains('pre') || g.querySelector('.gdc.open, .gdc.bopen') || (typeof gateBusy !== 'undefined' && gateBusy)) return;
  const last = d.querySelector('.gdc:last-child'); if (!last || (last.getAnimations && last.getAnimations().length)) return;
  const els = [...g.children].filter(e => !e.classList.contains('gdemo') && !e.matches('.gdhead, .gbar')), was = els.map(e => [e.style.top, e.style.marginBottom]);
  els.forEach(e => { e.style.top = '0px'; e.style.marginBottom = ''; });
  const cb = last.getBoundingClientRect().bottom - (parseFloat(d.style.top) || 0), W = inkOf(fine).bottom - inkOf(lead).top, gap = parseFloat(getComputedStyle(d.querySelector('.gdc')).marginBottom) || 0;
  els.forEach((e, i) => { e.style.top = was[i][0]; e.style.marginBottom = was[i][1]; });
  if (n.getBoundingClientRect().top - (cb + GATE_3H) >= W + 2 * gap) { GATE_TWO = false; render(); }   // (gatePlace's own test, with the left-out card's height added)
}
let gateRecheckT = 0;
const gateRecheckSoon = () => { clearTimeout(gateRecheckT); gateRecheckT = setTimeout(gateRecheck, 300); };
addEventListener('resize', gateRecheckSoon);
if (window.visualViewport) visualViewport.addEventListener('resize', gateRecheckSoon);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(gateRecheckSoon);
const gateList = () => GATE_TWO ? gateDemo().slice(0, 2) : gateDemo();
// the cards come from the admin's "home page" page (the site's saved 'homecars') once that has been saved; until then from HOME_CARS.
// GATE_SIG is the saved list the cards were drawn from, so a newer list from the server (gateFresh) can be told apart
let GATE_SIG = null;
// (HOME_OWN, when there is one: a site's own starting cars, and how a list saved in an older shape is brought up to this one)
const homeOwn = () => typeof HOME_OWN !== 'undefined' ? HOME_OWN : null;
const homeSaved = () => typeof SITE !== 'undefined' && SITE && Array.isArray(SITE.homecars) && SITE.homecars.length ? SITE.homecars : null;
let HC_UP = null, HC_UP_REF, HC_DEF = null;
const homeCars = () => { const s = homeSaved(); if (!s) return HC_DEF || (HC_DEF = (d => (hcSlots(d), d))(hpDefault())); if (HC_UP && HC_UP_REF === s) return HC_UP;
  const o = homeOwn(); HC_UP_REF = s; const up = s.map(c => { const x = JSON.parse(JSON.stringify(c)); if (o && o.up) o.up(x); return x; }); hcSlots(up); return HC_UP = up; };
const homeSig = () => JSON.stringify(homeCars());
// where a car shows, its slot: 1 and 2 (on the page when it opens, in that order), 3 (the card under them, with a price and items), first in (the first to take
// a place after ten seconds), each one car; or rotation (the rest, in random order). an empty slot is filled from rotation
const HC_WHEN = [['slot 1', '1'], ['slot 2', '2'], ['slot 3', '3 · items'], ['first in', 'first in'], ['rotation', 'rotation']];
const hcSlot = c => /^slot ([12])$/.test(c.w) ? +RegExp.$1 : 0;
const hcStart = c => hcSlot(c) > 0, hcThird = c => c.w === 'slot 3', hcLead = c => c.w === 'first in';
// a list saved before slots: "on the page from the start" cars become slots 1 and 2 in their order (any more go to rotation), "always third" slot 3, "always the first
// to rotate in" first in (true when anything changed)
const hcSlots = cars => { let ch = false, n = 0;
  for (const c of cars) { const w = c.w;
    if (/always third/.test(w)) c.w = 'slot 3'; else if (/^on the page from the start/.test(w)) c.w = ++n <= 2 ? 'slot ' + n : 'rotation'; else if (/first to rotate/.test(w)) c.w = 'first in';
    if (c.w !== w) ch = true; }
  return ch; };
// odds for a list of choices (a car's exterior colors, its stripes, its interiors): each can have a percent typed for it (o[i], 0 to 100); the ones left blank share what's left of 100 evenly.
// with none typed, all are as likely as each other; with all typed, they're taken in proportion (so 30 and 30 is half and half). an odds list of another length than the
// choices (a list changed since) counts as none typed
const hcShares = (n, o) => { const t = Array.isArray(o) && o.length === n ? o.map(x => typeof x === 'number' && x >= 0 && x <= 100 ? x : null) : Array(n).fill(null);
  const sum = t.reduce((a, x) => a + (x || 0), 0), blanks = t.filter(x => x == null).length;
  if (!blanks) return sum > 0 ? t.map(x => x * 100 / sum) : t.map(() => 100 / (n || 1));
  const each = Math.max(0, 100 - sum) / blanks, tot = sum + each * blanks; return t.map(x => (x == null ? each : x) * 100 / (tot || 1)); };
// one of the choices by those odds, from among the ones allowed (keep(x, i); all, when none is)
const hcPickW = (list, o, keep) => { const sh = hcShares(list.length, o); let ix = list.map((x, i) => i).filter(i => !keep || keep(list[i], i)); if (!ix.length) ix = list.map((x, i) => i);
  const tot = ix.reduce((a, i) => a + sh[i], 0); if (!(tot > 0)) return list[gpick(ix)];
  let r = Math.random() * tot; for (const i of ix) { r -= sh[i]; if (r < 0) return list[i]; } return list[ix[ix.length - 1]]; };
// one saved car as a card: a year from its years, a color from its colors by their odds (a color named only by a program's word is any of the make's paints in that program) (a color with years of its own only in a year both allow; a color with a name of its own puts
// that name on the card), a stripe from its stripes by their odds (only the ones that go with that color, or with any), an interior by its own odds, a plate from its plates (none = any checked plate).
// a pale paint (luminance over .9) isn't picked on the light page while there's another to pick: on the white card it's too hard to see
// a car's accent is the one stripe any card's accent is; a 911 r's is its two stripes (and a 4.0's silver and red come from its name)
const HC_TWO = /\b911 r$/;
function hcMake(c, key){
  const span = x => x && x[2] && x[3] ? [Math.max(c.y[0], x[2]), Math.min(c.y[1], x[3])] : c.y, fits = x => span(x)[0] <= span(x)[1];
  const list = Array.isArray(c.c) ? c.c : [], lite = !darkTheme();
  let col, ys = c.y, name = c.n, pick = null;
  if (!list.length) col = gpick(PTS.filter(x => !(lite && paleP(x[1])) && !noColor(c.n, x[0])));
  else { pick = hcPickW(list, c.o, x => fits(x) && !(lite && x[1] && paleP(x[1])) && !noColor(c.n, progStrip(x[0], c.n))); if (fits(pick)) ys = span(pick); if (pick[4]) name = pick[4]; col = pick[1] ? [pick[0], pick[1]] : hcPtsOf(progStrip(pick[0], c.n));
    if (!pick[1] && PROG_WORDS.includes(pick[0])) { const a = (MAKE_PTS[mkKey(carMake(c.n))] || []).filter(x => x[2] === pick[0] && x[1]), b = a.filter(x => !(lite && paleP(x[1])));
      if (a.length) { const x = gpick(b.length ? b : a); col = [pick[0] + ' ' + x[0], x[1]]; } }   // (a program's word alone, "individual": any of the car's make's paints of that program with a hex, the program's pill beside it)
    else if (!pick[1]) { const w = progFor(`${ys[0]} ${c.n}`, 'paint'); if (w && !progSplit(col[0], c.n)[0]) col = [w + ' ' + col[0], col[1]]; } }   // (a paint to sample entry's color wears its program's pill: "pts lava orange")
  const sl = Array.isArray(c.s) ? c.s : [], goes = x => !x[2] || (pick && x[2] === pick[0]);
  const stripe = sl.some(goes) ? hcPickW(sl, c.so, goes) : null;   // (c.sd: its accents only where the line fits them, accFit; on a computer only before)
  const [st, l] = c.p.length ? gpick(c.p) : anyPlate();
  // its interior, when it has been given any: by its own odds, among the ones that go with the color drawn (an interior may name its color, and that color's years when the
  // color is on the list twice); one that names none goes with any
  const gi = x => !x[2] || (!!pick && x[2] === pick[0] && (!x[3] || (pick[2] === x[3] && pick[3] === x[4])));
  const inr = Array.isArray(c.i) && c.i.some(gi) ? hcPickW(c.i, c.io, gi) : null;
  return progCard({key, hn: c.n, sample: true, name: `${yr(ys[0], ys[1])} ${name}`, paint: col[1], paintName: col[0], ...(stripe ? {accent: stripe[1], accentName: stripe[0], stripes: HC_TWO.test(c.n), ...(c.sd ? {accFit: true} : {})} : {}), ...(inr ? {interior: inr[1], interiorName: inr[0]} : {}), plate: sampleFor(l), state: st, plateStyle: l});   // (progCard: a program's word in a color's name is its pill)
}
// (a name with "cabriolet" in it may say "cab" instead, where that keeps it on one line)
const hcItem = (c, i) => ({c, key: hcThird(c) ? 'third' : 'hc' + i, make: () => hcMake(c, hcThird(c) ? 'third' : 'hc' + i), ...(/cabriolet/.test(c.n) ? {short: t => t.replace('cabriolet', 'cab')} : {})});
