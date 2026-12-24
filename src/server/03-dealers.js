/* ---------- dealers ---------- */
// a dealer is an account like anyone's (made from an invite), turned into a dealer by the admin (admin → people → dealer). its profile is drawn as a dealer's:
// the listing card (miles, transmission, wheels, brakes, price, view listing), sort and a filter by location. its settings (users.dealer, json): the website
// (the "visit" pill) and its locations (a plate state and the place's name; a car's plate state says which location it's at). a car's listing details
// (vehicles.dealer, json): miles, stock no., transmission, the listing's link (the only link a dealer's car has: no buy buttons), wheels [hex, name] and brakes (pccb or s)
const isDealer = u => !!u && u.kind === 'dealer';
const jsonOf = t => { try { const o = JSON.parse(t || 'null'); return o && typeof o === 'object' ? o : null; } catch (e) { return null; } };
const urlOk = v => { const t = String(v || '').trim().slice(0, 300); if (!t) return ''; try { const x = new URL(/^https?:\/\//i.test(t) ? t : 'https://' + t); return /^https?:$/.test(x.protocol) && x.hostname.includes('.') ? x.href : ''; } catch (e) { return ''; } };
const hostOf = h => { try { return new URL(h).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
const phoneOk = v => { const t = String(v || '').trim().slice(0, 24); return /^[0-9+().\- ]{7,24}$/.test(t) ? t : ''; };   // (a dealer's phone number: a listing with no price says "call for price" and shows it when tapped)
// (miles, transmission and brakes are no longer needed: an electric car has no transmission to name, a new one may list no miles, and not every listing names its brakes; the card leaves out a row it has nothing for)
// a dealer's car for sale is shown to others only with everything a listing needs: its paint, interior and wheels.
// the dealer still sees every car in their own garage; a sold car shows as it is
const dealerNeeds = v => { const d = jsonOf(v.dealer) || {}; return [!v.paint && 'paint', !(v.interior && v.interior_name) && 'interior', !(Array.isArray(d.wheel) && d.wheel[0]) && 'wheels'].filter(Boolean); };
function dealerOf(u){
  const d = jsonOf(u.dealer) || {}, site = urlOk(d.site);
  return { site, label: site ? 'visit ' + hostOf(site) : '', phone: phoneOk(d.phone), color: dcolorOk(d.color), places: Array.isArray(d.places) ? d.places.filter(x => Array.isArray(x) && x[0] && x[1]).map(x => [String(x[0]), String(x[1])]) : [] };
}
// the dealer's website pill's color: a hex, three digits made six; anything else, none
const dcolorOk = c => { const t = String(c || '').trim().toLowerCase(), m = t.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/); return m ? '#' + (m[1].length === 3 ? m[1].split('').map(x => x + x).join('') : m[1]) : ''; };
const dealerIn = d => {   // (a dealer's settings, from their profile: cleaned before they're kept)
  d = d && typeof d === 'object' ? d : {};
  const places = (Array.isArray(d.places) ? d.places : []).slice(0, 12).map(x => Array.isArray(x) ? [String(x[0] || '').trim().toLowerCase().slice(0, 30), String(x[1] || '').trim().toLowerCase().slice(0, 40)] : null).filter(x => x && x[0] && x[1]);
  return JSON.stringify({ site: urlOk(d.site), places, phone: phoneOk(d.phone), color: dcolorOk(d.color) });
};
const HEX_RE = /^#[0-9a-f]{6}$/i;
const DEALER_BRAKES = ['pccb', 's', 'pscb', 'black', 'gunmetal', 'silver', 'yellow'];   // ('s' is red; the rest are the picker's caliper colors by name)
// a car's build number, off its plaque: "076/600", or the number alone where the run isn't known, "621"
const unitOk = v => { const m = String(v || '').replace(/\s+/g, '').match(/^(\d{1,4})(?:\/(\d{1,5}))?$/); return m ? m[1] + (m[2] ? '/' + m[2] : '') : ''; };
// (the longest engine, transmission or color name kept: 60 letters, the boxes stop there too. at 40 a long engine was cut mid-word after saving)
const TXT_MAX = 60;
const vdealerIn = d => {   // (a car's listing details, from the vehicle card)
  if (!d || typeof d !== 'object') return null;
  const wn = String((d.wheel || [])[1] || '').trim().toLowerCase().slice(0, TXT_MAX), w0 = Array.isArray(d.wheel) ? d.wheel[0] : null;
  // (a wheel: one hex, or two for a two-tone wheel)
  const mi = numOrNull(d.miles), w = HEX_RE.test(String(w0 || '')) ? [String(w0).toLowerCase(), wn] : Array.isArray(w0) && w0.length === 2 && w0.every(x => HEX_RE.test(String(x || ''))) ? [w0.map(x => String(x).toLowerCase()), wn] : wn ? ['', wn] : null;   // (a wheel known only by its name: kept, with no color, until one is picked)
  const o = { miles: mi == null || mi < 0 ? null : Math.min(Math.round(mi), 9999999), stock: String(d.stock || '').trim().slice(0, 20), transmission: lc(String(d.transmission || '').trim()).slice(0, TXT_MAX),
    url: urlOk(d.url), wheel: w, brakes: DEALER_BRAKES.includes(d.brakes) || /^pccb (black|red|silver|gunmetal|yellow)$/.test(String(d.brakes || '')) ? d.brakes : '',   /* ("pccb black": ceramics with calipers in that color) */ engine: lc(String(d.engine || '').trim()).slice(0, TXT_MAX), unit: unitOk(d.unit),
    brake: Array.isArray(d.brake) && HEX_RE.test(String(d.brake[0] || '')) ? [String(d.brake[0]).toLowerCase(), String(d.brake[1] || '').trim().toLowerCase().slice(0, TXT_MAX)] : null,
    x: Array.isArray(d.x) && String(d.x[0] || '').trim() && String(d.x[1] || '').trim() ? [lc(String(d.x[0]).trim()).slice(0, 12), lc(String(d.x[1]).trim()).slice(0, TXT_MAX), ...(typeof d.x[2] === 'string' && /^#[0-9a-f]{6}$/i.test(d.x[2]) ? [d.x[2].toLowerCase()] : [])] : null };   // (the row's own color, a third part, where it has one: that car's alone, never a color for the lists)   // (a row of the dealer's own naming, [label, value], in the brakes' place on the card)   // (calipers in a color of their own: [hex, name])
  return JSON.stringify(o);
};
// any car's own details, from its card (json in vehicles.specs): transmission, engine, and the wheels' and brakes' colors, each [hex, name]. miles: always null
// (a dealer's listing alone has miles, in vehicles.dealer)
const vspecsIn = d => {
  if (!d || typeof d !== 'object') return null;
  const col = x => Array.isArray(x) && HEX_RE.test(String(x[0] || '')) ? [String(x[0]).toLowerCase(), String(x[1] || '').trim().toLowerCase().slice(0, TXT_MAX)] : null;
  const o = { miles: null, transmission: lc(String(d.transmission || '').trim()).slice(0, TXT_MAX), engine: lc(String(d.engine || '').trim()).slice(0, TXT_MAX), wheel: col(d.wheel) || (Array.isArray(d.wheel) && Array.isArray(d.wheel[0]) && d.wheel[0].length === 2 && d.wheel[0].every(x => HEX_RE.test(String(x || ''))) ? [d.wheel[0].map(x => String(x).toLowerCase()), String(d.wheel[1] || '').trim().toLowerCase().slice(0, TXT_MAX)] : null), brake: col(d.brake), unit: unitOk(d.unit) };   // (unit: a numbered car's build number, "076/600"; the page offers it only for the cars it knows are numbered)   // (two-color wheels: [[hex, hex], name], as a dealer's)
  return !o.transmission && !o.engine && !o.wheel && !o.brake && !o.unit ? null : JSON.stringify(o);
};
const vdealerOut = (v) => { const o = Object.assign({ miles: null, stock: '', transmission: '', url: '', wheel: null, brakes: '', brake: null }, jsonOf(v.dealer) || {}, { sold: v.status === 'sold', pending: v.status === 'pending' }); delete o.buy; return o; };   // (pending: a sale under way. the listing stays with the cars for sale; its price isn't sent to anyone but the dealer, see garageOf)
//   // (a buy link saved by an earlier version is never sent)


// the site's shared named colors beside the built-in lists: settings `dcolors`, {e: paints and stripes, i: interiors, w: wheel finishes}, each [name, #rrggbb] or
// [name, #rrggbb, make], a name once per list and make. a color gets there only when the admin approves it (/api/admin/colors/add): saving, importing or deleting a
// vehicle never changes these lists, a dealer's too. the colors on a dealer's cars are read only when the admin asks to review them (/api/admin/colors/new), and
// nothing of that review is kept but what was approved (`dcolors`) and what was dismissed (`colno`).
// e and i also hold what dealers' cars brought before that, kept as they are: wheels saved then are in e, with the paints, and stay there.
// a color belongs to the car's make. the lists are porsche's, the main list every make uses; a color of another make's car is kept as [name, #rrggbb, make]: the page
// lists it for every make while no list has such a name, and where one does, the make's own hex is used for that make's cars only (two makes' "carmine red")
const MAKE_SAME = dict({ 'mercedes-benz': 'mercedes', benz: 'mercedes', vw: 'volkswagen', chevy: 'chevrolet' });
// a car's make from its name: the first word after the year ("2011 porsche 911" porsche, "2001 mercedes-benz sl500" mercedes). '' for porsche and for a name that starts
// with a model number ("2019 911 r"): the main list
const carMake = n => { const w = String(n || '').toLowerCase().replace(/\b(19|20)\d\d\b/g, ' ').trim().split(/\s+/)[0] || '', m = MAKE_SAME[w] || w; return !m || m === 'porsche' || /^\d/.test(m) || /^(boxster|cayman|cayenne|panamera|macan|taycan|carrera)$/.test(m) ? '' : m.slice(0, 24); };
// a maker's program word typed before a color's name ("pts", "designo", "individual"...) is the pill drawn beside it, not part of the name: the page's own
// list (PROG_WORDS in app/js/14p-programs.js, longest first), so a color is kept here under the same name the page lists it by. (only "pts" and "cxx" were taken off)
const PROG_WORDS = ['q by aston martin', 'sv bespoke', 'tailor made', 'ad personam', 'sonderwunsch', 'manufaktur', 'individual', 'fuoriserie', 'exclusive', 'mulliner', 'designo', 'bespoke', 'pts', 'cxx', 'mso', 'svo'];
const PROG_LEAD = new RegExp('^((' + PROG_WORDS.map(w => w.replace(/ /g, '\\s+')).join('|') + ')\\s+(?=\\S))+');
const progOff = n => String(n || '').replace(PROG_LEAD, '');
// a dealer's car's named colors, each [list, make, name, #rrggbb]: its paint (e), its interior (i) and its wheels' finish (w). only a name with a color of its own: no
// color without a name, no name that is a hex or several colors' names ("black/machined"), and never a two-tone wheel (its name is the pair's, not one color's).
// a stripes' or trim's name is that car's own, not a color for the lists
const dcolorRows = v => { const d = jsonOf(v.dealer) || {}, out = [], mk = carMake(v.name), one = (l, n, h) => { n = progOff(String(n || '').trim().toLowerCase()); h = String(h || '').toLowerCase(); if (n && n[0] !== '#' && !/[\/|]/.test(n) && n.length <= 56 && /^#[0-9a-f]{6}$/.test(h)) out.push([l, mk, n, h]); };
  if (!v.paint2) one('e', v.paint_name, v.paint); if (!v.interior2 && !/&/.test(String(v.interior_name || ''))) one('i', v.interior_name, v.interior);   // (a two-tone interior, two colors saved or two names joined, is that car's own) (a two-tone paint with two colors saved too)
  if (Array.isArray(d.wheel) && typeof d.wheel[0] === 'string') one('w', d.wheel[1], d.wheel[0]);
  return out; };
// a color sent by the admin to approve or dismiss: {l: list, mk: make ('' for the main list), n: name, h: #rrggbb}, or null when any part isn't right
const COL_LISTS = ['e', 'i', 'w'], COL_MAX = 1500, COLNO_MAX = 3000;
const colorIn = c => { if (!c || typeof c !== 'object' || !COL_LISTS.includes(c.l) || typeof c.mk !== 'string' || typeof c.n !== 'string' || typeof c.h !== 'string') return null;
  const mk = c.mk.trim().toLowerCase(), n = progOff(c.n.trim().toLowerCase()), h = c.h.toLowerCase();
  return mk.length <= 24 && !/[\s|\/]/.test(mk) && n && n.length <= 56 && n[0] !== '#' && !/[\/|]/.test(n) && /^#[0-9a-f]{6}$/.test(h) ? { l: c.l, mk, n, h } : null; };
const colorKey = c => c.l + '|' + c.mk + '|' + c.n + '|' + c.h;
const jsonList = t => { try { const a = JSON.parse(t || '[]'); return Array.isArray(a) ? a.filter(x => typeof x === 'string') : []; } catch (e) { return []; } };
// a settings value read, changed and written back only if no other request has written it in between; tried again on the newer value when one has. (two requests
// changing one list at the same moment would otherwise each write the list it read, and the first one's change would be gone.) `fn`: the old text → the new, or null
// for no change. false when it never got through
async function settingChange(db, k, fn) {
  for (let n = 0; n < 40; n++) {
    if (n) await new Promise(r => setTimeout(r, Math.random() * 15 * Math.min(n, 8)));   // (a short wait of an uneven length, longer each time: several at once don't keep meeting)
    const row = await db.prepare('SELECT v FROM settings WHERE k = ?').bind(k).first(), nv = fn(row ? row.v : null);
    if (nv == null || (row && nv === row.v)) return true;
    const r = row ? await db.prepare('UPDATE settings SET v = ? WHERE k = ? AND v IS ?').bind(nv, k, row.v).run() : await db.prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO NOTHING').bind(k, nv).run();
    if (r.meta && r.meta.changes) return true;
  }
  return false;
}
// a color the admin dismissed, kept in settings `colno` (COLNO_MAX of them at most: the oldest goes when a new one comes to a full list)
const colorNo = (db, c) => settingChange(db, 'colno', old => { const o = jsonList(old), k = colorKey(c); return o.includes(k) ? null : JSON.stringify(o.concat(k).slice(-COLNO_MAX)); });
// the kept dealer colors without what shouldn't be there: a name with a program's word before it ("pts ", "cxx ", "designo "...: the pill's word, not the color's), and a name that is several
// colors' names ("blue/yellow", a two-tone or outlined wheel's "black/machined"); a name kept twice (for the same make), once.
const dcolorsClean = o => { const out = { e: [], i: [], w: [] }; for (const k of COL_LISTS) for (const x of (o && Array.isArray(o[k]) ? o[k] : [])) { if (!Array.isArray(x)) continue;
  const n = progOff(String(x[0] || '').trim().toLowerCase()), mk = typeof x[2] === 'string' && x[2] ? x[2].slice(0, 24) : ''; if (!n || n.includes('/') || out[k].some(y => y[0] === n && (y[2] || '') === mk)) continue; out[k].push(mk ? [n, x[1], mk] : [n, x[1]]); } return out; };
