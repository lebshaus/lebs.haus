// again: a vehicle that comes back to the garage it was sold from (bought back, or taken in again on consignment) is a new entry of its own, with its own
// dates, prices, miles and items, linked to the entry before it (`again`: that entry's id). three or more entries make a chain, each linked to the one before it.
// the server keeps the link's rules (06-saves-and-accounts.js): the same garage, the earlier entry sold, one later entry each, never a loop. a dealer's garage says
// "alumni" for it, anyone else's "again"; the csv's column is "again" for both. nothing is ever linked without the owner picking the earlier entry themselves
const agWord = dlr => dlr ? 'alumni' : 'again';
// names and colors are compared without capitals, punctuation or spaces ("911 gt3", "911-gt3" and "911gt3" are one). a color also without a film named at its end
// ("seal grey metallic with satin ppf" is seal grey metallic), and gray read as grey. what's saved is never changed by this
const AG_K = new Map();
const agKey = s => { s = String(s || ''); let k = AG_K.get(s); if (k === undefined) { k = s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ''); if (AG_K.size > 5000) AG_K.clear(); AG_K.set(s, k); } return k; };
const agColorKey = s => agKey(String(s || '').toLowerCase().replace(/\s+with\s.*\bppf\s*$/, '').replace(/gray/g, 'grey'));
// a color's name as the card says it: its own name (a program's word left out), or a basic dot's name for a color picked from the dots
const agNamed = (n, hex, lists, car) => { const t = progStrip(String(n || '').toLowerCase(), car).trim(); if (t) return t; const h = hex6(hex || ''); if (h) for (const L of lists) { const c = L.find(x => hex6(x[1]) === h); if (c) return c[0]; } return ''; };
const agExtName = x => agNamed(x.paint_name, x.paint, [EXT_COLORS], String(x.name || '').toLowerCase());
const agIntName = x => agNamed(x.interior_name, x.interior, [INT_COLORS, EXT_COLORS], String(x.name || '').toLowerCase());
const agTrn = x => agKey((x.dealer && x.dealer.transmission) || (x.specs && x.specs.transmission) || '');
const agMi = x => x.dealer && x.dealer.miles != null && x.dealer.miles !== '' && isFinite(+x.dealer.miles) ? +x.dealer.miles : null;
// a whole vin (17 letters and digits) this device can read: kept in the clear (an account with no key yet), or opened here with the key. one locked and not opened here
// counts as none: matching never asks for the key, and never sees more than the page already does
const agVinOf = v => { v = String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return v.length === 17 ? v : ''; };
const agVin = x => { if (!x.sec) return agVinOf(x.vin); const sc = SECV.get(x.id); return sc && sc.s === x.sec ? agVinOf(sc.d && sc.d.vin) : ''; };
// the entries that can come before this one. cur: the vehicle as the editor holds it now ({id, name, ext, int, trn, mi, bought, vin: '' when none can be read, dlr}).
// every candidate is sold, isn't this vehicle, has no other entry after it, makes no loop, and has no whole vin different from this one's. the likely ones (all: false)
// also share this one's year make model, or its whole vin; a dealer's also an exterior or an interior by name (a dealer has many cars of one model); and where both
// purchase dates are known, the earlier entry wasn't bought after this one. all: every vehicle the rules allow (the owner's own choice), the likely ones first.
// in order: the same vin, both colors, the exterior, the interior, the transmission, fewer miles than this one's, then the latest sale
function agCands(cur, all){
  const vs = S.g && Array.isArray(S.g.vehicles) ? S.g.vehicles : [], by = new Map(vs.map(x => [x.id, x])), next = new Map();
  for (const x of vs) if (x.again && x.id !== cur.id) next.set(x.again, x.id);
  const loops = x => { for (let y = by.get(x.again), n = 0; y && n <= vs.length; y = by.get(y.again), n++) if (y.id === cur.id) return true; return false; };
  const nk = agKey(cur.name), out = [];
  for (const x of vs) {
    if (x.id === cur.id || x.status !== 'sold' || (next.has(x.id) && next.get(x.id) !== cur.id)) continue;
    const xv = cur.vin ? agVin(x) : '', vin = !!xv && xv === cur.vin; if (xv && !vin) continue;
    const e = !!cur.ext && agColorKey(agExtName(x)) === cur.ext, i = !!cur.int && agColorKey(agIntName(x)) === cur.int;
    const likely = (vin || (!!nk && agKey(x.name) === nk && (!cur.dlr || e || i))) && !(cur.bought && ISO_RE.test(x.bought || '') && x.bought > cur.bought);
    if (!likely && !all) continue;
    if (loops(x)) continue;
    const mi = agMi(x);
    out.push({x, likely, rank: [likely, vin, e && i, e, i, !!cur.trn && agTrn(x) === cur.trn, cur.mi != null && mi != null && mi < cur.mi]}); }
  const sold = c => c.x.sold_on || '';
  return out.sort((a, b) => { for (let k = 0; k < a.rank.length; k++) if (a.rank[k] !== b.rank[k]) return a.rank[k] ? -1 : 1; return sold(b).localeCompare(sold(a)) || String(a.x.name).localeCompare(String(b.x.name)); }).map(c => c.x);
}
// an entry as the picker lists it: its name where it isn't this vehicle's own (a vin's match, or one picked from every sold vehicle), its colors, a dealer's miles, and when
// it was owned ("jun 2016 – mar 2019"). nk: this vehicle's name, compared as above
function agText(x, nk){
  const mo = d => ISO_RE.test(d || '') ? DMON[+d.slice(5, 7) - 1].slice(0, 3) + ' ' + d.slice(0, 4) : '', b = mo(x.bought), s = x.status === 'sold' ? mo(x.sold_on) : '', mi = agMi(x);
  const t = [agKey(x.name) !== nk ? lc(String(x.name || '')) : '', agExtName(x), agIntName(x), mi != null ? mi.toLocaleString('en-US') + (isCA(unitPlace(x.state, x.plate, !!x.dealer, ME && ME.dealer && ME.dealer.places)) ? ' km' : ' mi') : '',   /* (km by the card's rule, unitPlace) */
    b && s ? b + ' – ' + s : s ? 'sold ' + s : b ? 'bought ' + b : '', x.status !== 'sold' ? 'not sold' : ''].filter(Boolean).join(' · ');
  return t || lc(String(x.name || ''));
}
// the entry that comes after this one, if one links to it
const agNext = id => ((S.g && S.g.vehicles) || []).find(x => x.again === id && x.id !== id) || null;
// the card's chip, at the end of the line under its name: only where the earlier entry is on the same page (a visitor is sent a link only to an entry they can see).
// the import's preview shows which of its vehicles will be linked, with nothing to press there
function agChip(v, o, dlr){
  if (!v.again) return '';
  const k = o.k || '', w = agWord(!!dlr);
  if (k === 'csv:') return `<span class="agp"><b>${w}</b></span>`;
  const list = k === 'u:' ? (uView && uView.p && uView.p.vehicles) || [] : o.own ? (S.g && S.g.vehicles) || [] : null;
  if (!list || !list.some(x => x.id === v.again)) return '';
  return `<span class="agp" data-act="again" data-car="${esc(v.again)}" data-k="${esc(k)}" role="button" tabindex="0" aria-label="${w}: the earlier entry"><b>${w}</b></span>`;
}
// the chip pressed: the earlier entry, opened, brought into view. sold, it's in the sold list: unfolded if it was folded away. on a dealer's page a place picked can
// leave it out: the filter goes back to every place. a car being edited closes its editor first, as a press on its top does
function agGo(id, k){
  if (typeof VED !== 'undefined' && VED && !VED.closing) { vedDone(true); setTimeout(() => agGo(id, k), VEH_MS * 2 + 60); return; }
  const list = k === 'u:' ? (uView && uView.p && uView.p.vehicles) || [] : (S.g && S.g.vehicles) || [], x = list.find(v => v.id === id); if (!x) return;
  if (k === 'u:') { if (uFilt && String(x.state || '').toLowerCase() !== uFilt) uFilt = ''; }
  else if (x.status === 'sold' && soldShut) { soldShut = false; try { localStorage.setItem('lebs.soldshut', '0'); } catch (e) {} }
  openVeh[k + id] = true; render();
  const c = main.querySelector(`.veh[data-id="${CSS.escape(id)}"]`); if (!c) return;
  c.scrollIntoView({block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
  if (KEYS) { const h = c.querySelector('.vhead'); if (h) h.focus({preventScroll: true}); }   // (the keyboard's place goes with it)
}
