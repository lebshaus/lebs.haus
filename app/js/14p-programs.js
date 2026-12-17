/* ---------- the makers' own programs for a color made to order ----------
   a program's word typed before a color's name is the pill drawn beside it, not part of the name: "pts maritime blue" is maritime blue with a "pts" pill. any word of
   the list works on any car and any of the three colors (paint, stripes or accent, interior); a car's make and year only choose the word its editor's pill offers. */
const PROG_WORDS = ['q by aston martin', 'sv bespoke', 'tailor made', 'ad personam', 'sonderwunsch', 'manufaktur', 'individual', 'fuoriserie', 'exclusive', 'mulliner', 'designo', 'bespoke', 'pts', 'cxx', 'mso', 'svo'];   // (longest first: "sv bespoke" before "bespoke")
const PROG_RE = new RegExp('^(' + PROG_WORDS.map(w => w.replace(/ /g, '\\s+')).join('|') + ')\\s+(?=\\S)', 'i');
// [word, the rest]; '' when the name doesn't start with one (a name that is only the word stays a name)
// with the car's name, only a word that is the car's own make's (or pts and cxx, any car's) is a pill: the rest stay part of the color's name. "exclusive
// manufaktur black leather" on a porsche is the interior's name, not audi's program
const progOk = (w, car) => { if (!w || car === undefined || w === 'pts' || w === 'cxx') return !!w; const mk = carMake(car);
  if (/^(mercedes|mercedes-amg|amg|maybach|mercedes-maybach)$/.test(mk)) return w === 'manufaktur' || w === 'designo';
  if (mk === 'range' || mk === 'land') return w === 'svo' || w === 'sv bespoke';
  return PROG_MAKES[mk] === w; };
// with the car's name the word can be anywhere in the name, as a maker writes it ("black designo nappa leather"): it comes out, the rest closes up
const PROG_MID = new RegExp('(^|\\s)(' + PROG_WORDS.map(w => w.replace(/ /g, '\\s+')).join('|') + ')\\s+(?=\\S)', 'gi');
const progSplit = (n, car) => { const s = String(n || ''), m = s.match(PROG_RE), w = m ? m[1].toLowerCase().replace(/\s+/g, ' ') : ''; if (w && progOk(w, car)) return [w, s.slice(m[0].length)];
  if (car !== undefined) for (const x of s.matchAll(PROG_MID)) { const v = x[2].toLowerCase().replace(/\s+/g, ' '); if (x.index && progOk(v, car)) return [v, (s.slice(0, x.index) + ' ' + s.slice(x.index + x[0].length)).replace(/\s+/g, ' ').trim()]; }
  return ['', s]; };
const progStrip = (n, car) => { let s = String(n || ''), p; while ((p = progSplit(s, car))[0]) s = p[1]; return s; };
// the word a car's editor offers: porsche's (and any make without its own) pts for paint, cxx for an interior or stripes; mercedes designo until 2021, manufaktur from the
// 2022 model year (the label replaced designo then); the rest one word for everything
const PROG_MAKES = dict({bmw: 'individual', audi: 'exclusive', ferrari: 'tailor made', lamborghini: 'ad personam', mclaren: 'mso', aston: 'q by aston martin', bentley: 'mulliner', 'rolls-royce': 'bespoke', rolls: 'bespoke', maserati: 'fuoriserie', range: 'svo', land: 'svo'});
// a sample card (the home page's) gets its program pills the way a saved car does (normVeh): a program's word in a color's name is its pill
function progCard(v){ const car = v.name || '';
  { const w = progSplit(v.paintName, car)[0]; if (w) { v.pts = true; v.ptsW = w; v.paintName = progStrip(v.paintName, car); } }
  { const w = progSplit(v.interiorName, car)[0]; if (w) { v.cxx = true; v.cxxW = w; v.interiorName = progStrip(v.interiorName, car); } }
  { const w = progSplit(v.accentName, car)[0]; if (w) { v.accCxx = true; v.accW = w; v.accentName = progStrip(v.accentName, car); } }
  return v; }
function progFor(name, slot){
  const mk = carMake(name), y = +((String(name || '').match(/\b(19|20)\d\d\b/) || [])[0] || 0);
  if (/^(mercedes|mercedes-amg|amg|maybach|mercedes-maybach)$/.test(mk)) return y >= 2022 ? 'manufaktur' : 'designo';
  return PROG_MAKES[mk] || (slot === 'paint' ? 'pts' : 'cxx');
}
