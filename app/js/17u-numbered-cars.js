// a numbered car: one of a run its maker counted, each with its own number on a plaque or badge in the car ("076/600"). a person's car has a "unit" only
// when its name is one of these: the row on its card, the "+ unit" pill in its editor and the csv's column all ask here, so a build number can't be put on
// a car that has none. (a dealer's listing has its own unit, on any car: 03-dealers.js.)
//
// to add a car, add a line. a car goes in only with a source for both things: how many were built, and that each one carries its own number (a small
// run alone isn't enough).
//   make   the make as it is written in a name, after the year
//   years  the first and the last year a name can start with
//   model  the words after the make, as people write them: one name or several. the name has to start with one, whole words ("911 r" isn't "911 rs")
//   built  the size of the run: the number after the slash
//   zero   true only where a car numbered 000 is documented; otherwise a number is 1 or more
const NUMBERED = [
  // porsche's own page on the 997's gt2: the rs limited to 500, 2011-12; a european car is listed as a 2010. each numbered
  { make: 'porsche', years: [2010, 2012], model: ['911 gt2 rs', '997 gt2 rs'], built: 500 },
  // 600 built, a numbered plaque over the glovebox (sale listings, each naming its car's number of 600)
  { make: 'porsche', years: [2011, 2012], model: ['911 gt3 rs 4.0', '997 gt3 rs 4.0'], built: 600 },
  // porsche's newsroom, march 2016: 991 units, an aluminium badge on the passenger's side with the car's number
  { make: 'porsche', years: [2016, 2016], model: ['911 r'], built: 991 },
  // the 997's: 250 built, a numbered plaque over the glovebox (sale listings). a magazine's road test was of the car numbered 000/250, so zero is one of its numbers
  { make: 'porsche', years: [2010, 2010], model: ['911 sport classic', '997 sport classic'], built: 250, zero: true },
  // the 992's: porsche's newsroom and its own page: 1,250, a badge on the dashboard over the glovebox with each car's number. a 2023 in north america, a 2022 elsewhere
  { make: 'porsche', years: [2022, 2023], model: ['911 sport classic', '992 sport classic'], built: 1250 },
  // the 997's: 356 built, a numbered plaque on the dashboard and on the sills (auction catalogues, 2011 cars; one listed as a 2012)
  { make: 'porsche', years: [2011, 2012], model: ['911 speedster', '997 speedster'], built: 356 },
  // the 991's: porsche's newsroom, may 2019: 1,948 units, a badge on the cross structure behind the seats with the car's serial number
  { make: 'porsche', years: [2019, 2019], model: ['911 speedster', '991 speedster'], built: 1948 },
  // porsche's newsroom: 1,963 built, the 911 badge on the passenger's side of the dashboard carries each car's number; shown 2023, delivered into 2025
  { make: 'porsche', years: [2023, 2025], model: ['911 s/t', '992 s/t'], built: 1963 }
];
// the list's line for the car a name says, or null. the name as it is typed: any capitals, any run of spaces as one, "4,0" as "4.0", "gt3rs" as "gt3 rs"
function unitRow(name){
  const m = String(name || '').toLowerCase().replace(/[\s\u00a0]+/g, ' ').trim().replace(/(\d),(\d)/g, '$1.$2').replace(/\b(gt\d)rs\b/g, '$1 rs').match(/^(\d{4}) (\S+) (.+)$/); if (!m) return null;
  const y = +m[1], rest = m[3];
  return NUMBERED.find(x => x.make === m[2] && y >= x.years[0] && y <= x.years[1] && x.model.some(w => rest === w || rest.startsWith(w + ' '))) || null;
}
// how many were built of the car a name says (0: not a numbered car)
const unitOf = name => (unitRow(name) || { built: 0 }).built;
// a build number as it is kept and shown for the car a name says: the car's own number exactly as it was typed, leading zeros and all ("76", "076",
// "076/600"), then the run's size, which is always the list's. '' when the car isn't numbered or the number isn't one of the run's: over the run's size,
// more digits than the size has, or zero where no car numbered zero is known
const unitFit = (u, name) => { const r = unitRow(name), m = String(u || '').replace(/\s+/g, '').match(/^(\d{1,4})(?:\/\d{1,5})?$/);
  return r && m && +m[1] <= r.built && (+m[1] > 0 || !!r.zero) && m[1].length <= String(r.built).length ? m[1] + '/' + r.built : ''; };
// the box's example for a name: the run's first number, as wide as the run's size ("001/600"); a name that isn't a numbered car's shows none
const unitEg = name => { const n = unitOf(name); return n ? String(1).padStart(String(n).length, '0') + '/' + n : ''; };
