// color picker: common colors, plus a white dot with a plus for any color (rainbow or hex)
const EXT_COLORS = [['white', '#f4f4f1'], ['pearl', '#e9e4d8'], ['silver', '#dfdfdf'], ['grey', '#8e9297'], ['gunmetal', '#55595e'], ['charcoal', '#34363a'],
  ['black', '#111111'], ['red', '#b3171f'], ['maroon', '#6b1a20'], ['orange', '#e2621b'], ['yellow', '#f2c230'], ['champagne', '#cdbb94'],
  ['tan', '#b89a6e'], ['brown', '#5b3a29'], ['bronze', '#876b42'], ['olive', '#5b6338'], ['green', '#2e6b3a'], ['dark green', '#1f3d2b'],
  ['teal', '#1f7a7a'], ['light blue', '#6fa3d8'], ['blue', '#2f5ccb'], ['navy', '#1c2a4a'], ['purple', '#5a3a7a']];
// the brakes' basic dots: pccb (ceramic brakes) in speed yellow, with "pccb" under it, a thin line after it, then black, the caliper red, yellow (racing yellow),
// silver (the basic dots' silver) and white (carrara white): red the calipers' red the dealer cards use.
// the brakes' white is the exterior's white, #f4f4f1, whiter than before but not as white as pscb (was carrara white's #eaeaea, 4 points of
// lightness from the new silver; now 7 over it and 3 under pscb's #fdfdfd).
// the brakes' yellow is #fae826 (#fffc00 before, which was too bright).
// the brakes' yellow was #fffc00 (was racing yellow's #fee205: changed to set the two yellows further apart, pccb's stays), and the basic
// silver, everywhere it's a dot, is lighter: #dfdfdf (was #c3c6c9). #e0e0e0 is gt silver metallic's own hex in the paint list, and a basic dot is
// told from a named paint by its hex: one step off keeps the two apart (no eye can tell them). a car saved with the old silver or the old brake yellow as a basic
// dot is read as the new one (HEX_WAS / BRK_WAS, in normVeh), and saved as it the next time it's saved
// white is gone from the dots (it's reserved for pscb) and gunmetal
// follows black, the exterior dots' own gunmetal, #55595e. a car saved with white brakes keeps them: it's still read by its name, and its editor shows it as a color of its own
// (silver right after gunmetal, the greys together)
const BRK_COLORS = [['pscb', '#fdfdfd'], ['pccb', '#ffdd52'], ['black', '#111111'], ['gunmetal', '#55595e'], ['silver', '#dfdfdf'], ['red', '#e73432'], ['yellow', '#fae826']];
// speed yellow is #ffdd52 everywhere, the paint, the interior and the home page's list, and pccb's yellow with it (the paint was #ffde00, the interior #f4c13e,
// then all of them #fdcb1d): a car saved under the name with an old hex reads as the new one
// carrara white is #edeef0 (was #eaeaea; the home page's list had #f6f6f6)
const HEX_WAS = dict({'#c3c6c9': ['silver', '#dfdfdf'], '#ffde00': ['speed yellow', '#ffdd52'], '#f4c13e': ['speed yellow', '#ffdd52'], '#fdcb1d': ['speed yellow', '#ffdd52'], '#eaeaea': ['carrara white', '#edeef0']}), BRK_WAS = dict({'#ffde00': ['pccb', '#ffdd52'], '#fdcb1d': ['pccb', '#ffdd52'], '#c3c6c9': ['silver', '#dfdfdf'], '#fee205': ['yellow', '#fae826'], '#fffc00': ['yellow', '#fae826'], '#eaeaea': ['white', '#f4f4f1']});
// a dealer's car: a paint that goes by the name of one of the site's named paints ("pts " before it or not) wears the site's hex for it, not the hex the listing came with
// (the site's hexes are the more accurate). by the exact name, so a paint the site doesn't have keeps its own. changed in place
// a hex's name: the basic dot of that hex, else a named paint of it; '' when none has it
const hexName = h => { h = hex6(h); return h ? ([...EXT_COLORS, ...WHEEL_PTS, ...ptsAll(''), ...P911].find(c => hex6(c[1]) === h) || [])[0] || '' : ''; };   // (the wheels' own finishes too, machined..., and the lists' corrections: a wheel's second color or outline picked by such a name is called by it)
// a dealer's wheels' name as the card says it: the colors' names in order, the outline last ("black/signal yellow"), whenever the saved name is empty or is only
// those names' first part (wheels saved before the outline joined the name, or with an outline added since); a name typed by hand is kept
const wheelName = w => { if (!Array.isArray(w)) return ''; const t = String(w[1] || '').toLowerCase(), ns = [...(Array.isArray(w[0]) ? w[0] : [w[0]]), w[2]].filter(Boolean).map(hexName).filter(Boolean);
  return !t || [1, 2, 3].some(n => ns.slice(0, n).join('/') === t) ? ns.join('/') || t : t; };
const namedHex = (n, mk = '') => { n = progStrip(String(n || '').toLowerCase()).trim(); const p = n && [...EXT_COLORS, ...ptsAll(mk), ...P911].find(x => x[0] === n); return p ? hex6(p[1]) : ''; };   // (ptsAll: the list with the admin's and dealers' corrections, so a dealer's own hex for a name is the one shown)   // (the site's hexes are used for everything, the plain words too. black, white, silver... are the basic dots' own hexes, what anyone picking that dot gets (black #111111), before the named lists)
function hexWas(x){   // (a server vehicle, changed in place)
  if (x && x.dealer && !hex6(x.paint)) { const h = namedHex(x.paint_name, carMake(x.name)); if (h) x.paint = h; }   // (only a dealer's car with no hex of its own takes its name's: a saved hex is the car's, never swapped back to the list's)
  if (!x || x.dealer) return x;
  ['paint', 'accent', 'interior'].forEach(k => { const w = HEX_WAS[String(x[k] || '').toLowerCase()], n = String(x[k + '_name'] || '').toLowerCase(); if (w && (!n || n === w[0])) x[k] = w[1]; });
  const sp = x.specs && typeof x.specs === 'object' ? x.specs : null;
  if (sp) [['wheel', HEX_WAS], ['brake', BRK_WAS]].forEach(([k, m]) => { const c = sp[k], w = Array.isArray(c) && m[String(c[0] || '').toLowerCase()]; if (w && (!c[1] || c[1] === w[0])) c[0] = w[1]; });
  return x;
}
// the interior's dots: what seats and trim come in. white and the greys, then cream into the tans and browns, black, then a red and a blue (eleven, so with the + they're one row of a computer's card)
const INT_COLORS = [['white', '#f4f4f4'], ['light grey', '#c9c9c9'], ['grey', '#8a8a8a'], ['cream', '#efe6d2'], ['beige', '#d9c9a8'],
  ['tan', '#b8935f'], ['saddle', '#8b5a2b'], ['brown', '#4e3423'], ['black', '#151515'], ['red', '#8e1b1b'], ['blue', '#2c3e66']];
// a color named in words with no hex of its own ("black nappa leather"): the basic dot its first color word names, from the lists given (the longest name first,
// so "light grey" before "grey"; "gray" read as "grey"). '' when no word is a color
const colorWord = (n, ...lists) => { const t = ' ' + String(n || '').toLowerCase().replace(/\bgray\b/g, 'grey').replace(/[^a-z0-9]+/g, ' ') + ' ';
  let best = null; for (const L of lists) for (const [w, h] of L) { const i = t.indexOf(' ' + w + ' '); if (i >= 0 && (!best || i < best[0] || (i === best[0] && w.length > best[1].length))) best = [i, w, h]; }
  return best ? best[2] : ''; };
function hslHex(h, s, l){
  s /= 100; l /= 100;
  const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = n => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))))).toString(16).padStart(2, '0');
  return '#' + f(0) + f(8) + f(4);
}
// any-color picker: a square (left to right: paler to richer, top to bottom: bright to dark) and a hue bar beside it
function hsvHex(h, s, v){
  const f = n => { const k = (n + h / 60) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, '0'); };
  return '#' + f(5) + f(3) + f(1);
}
function hexHsv(c){
  const n = parseInt(c.slice(1), 16), r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), d = mx - Math.min(r, g, b);
  const h = !d ? 0 : mx === r ? 60 * (((g - b) / d + 6) % 6) : mx === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
  return {h, s: mx ? d / mx : 0, v: mx};
}
// paint to sample: 585 named colors, porsche's and a few of other makes'. each hex is the site's own pick, most made by eye from photos of real cars; the list of names was put together with the help of the paint chips on rennbow.org (https://www.rennbow.org/paint-chips), a porsche color wiki, whose gallery many of those photos are in: thanks to them. type a name under the hex box and pick it; the exact hex fills in and the name is saved
const PTS = [["absolute red","#cc0000"],["acid green","#d4ec53"],["adria blue","#6797bf"],["adriatic blue","#1b96ec"],["aetna blue","#74a1ad"],["aga blue","#216ca5"],["agate grey metallic","#8793a1"],["alaska blue metallic","#017cb0"],["albert blue","#0e407f"],["alex grey","#b2b2b2"],["algarve blue metallic","#446daa"],["almond beige metallic","#c8b08e"],["alpine white","#edefec"],["amaranth red metallic","#ae2e43"],["amaranth violet","#6557a6"],["amazon green metallic","#005086"],["amazonas green metallic","#244e65"],["amethyst metallic","#483a5c"],["amethyst pearl","#441426"],["ancona blue metallic","#5d70b3"],["andorra red metallic","#5a3132"],["anthracite brown metallic","#574b41"],["anthracite metallic","#5a606e"],["apple green","#a1d433"],["apricot beige","#edcda7"],["aqua blue metallic","#214fbd"],["aquamarine","#446c9d"],["aquamarine blue","#1c4394"],["aquamarine metallic","#6595bd"],["arctic grey","#a8b2be"],["arctic silver metallic","#dce2f0"],["arena red metallic","#70293b"],["argus brown metallic","#857a73"],["arlo green metallic","#2c525c"],["arrow blue","#0093fd"],["arrow grey metallic","#92989e"],["ascari blue metallic","#14529b"],["ascot green","#51e051"],["ash gold metallic","#c9a35a"],["ashley green","#618653"],["atacama yellow","#e0a126"],["atlas grey metallic","#62656f"],["atoll blue metallic","#2888b5"],["aubergine","#631443"],["audrain green metallic","#3b6955"],["auratium green","#5ba989"],["avalon green metallic","#4e5d66"],["aventurine green metallic","#3d4c45"],["avocado green metallic","#355041"],["aztec silver","#d8d4d1"],["azure blue","#2e3a4c"],["azure metallic","#2c7abe"],["azurite blue","#233758"],["azzuro thetys metallic","#b1cee3"],["azzurro california metallic","#abcde9"],["bahama blue","#0857cd"],["bahama yellow","#ffa519"],["bahia red","#c42d4d"],["bali blue","#1f3d87"],["baltic blue metallic","#39568e"],["bamboo beige","#f7de9b"],["bamboo metallic","#d0cdc4"],["barents blue metallic","#12486e"],["barnato green","#313a3a"],["basalt black metallic","#35332f"],["beige grey","#e2e1d0"],["beluga brown metallic","#5f5049"],["berber yellow","#dfc413"],["beryll metallic","#3acac8"],["biarritz white","#eff4ee"],["birch green","#dbff4e"],["biscay blue metallic","#6e829d"],["bitter chocolate","#a3580d"],["black","#080808"],["black metallic","#1b1c1f"],["black olive","#434a3a"],["black pearl","#232325"],["black sapphire metallic","#1f2022"],["black stone","#1a1a1a"],["blood orange","#f43705"],["blue metallic","#1c4e97"],["blue turquoise","#0394eb"],["brewster green","#06371c"],["brilliant black","#112325"],["brilliant turquoise metallic","#1b4e5f"],["british racing green","#05520e"],["british racing green metallic","#2e5b53"],["brocade red","#5b2028"],["brown metallic","#573830"],["burgundy red","#551932"],["burgundy red metallic","#270c10"],["bush green","#699f5e"],["byzantine gold","#dd874a"],["camouflage green metallic","#5c696c"],["caramel brown","#e17041"],["carbon black metallic","#323749"],["carbon grey metallic","#666062"],["carbon steel grey metallic","#6e7985"],["carmine red","#bc020f"],["carmona red metallic","#713d4a"],["carrara white","#edeef0"],["carrara white metallic","#f6f8f7"],["cartagena yellow","#e6f1a5"],["casablanca beige metallic","#d8bc96"],["cashmere beige","#f4bc7f"],["cashmere grey metallic","#b2a7a4"],["cassis red metallic","#bc7f7a"],["centenaire silver","#d7d7d7"],["ceramic beige","#deb28a"],["chalk","#c7cbce"],["champagne yellow","#e5ce99"],["cherry black metallic","#060603"],["cherry metallic","#a12336"],["cherry red","#cb1a43"],["chestnut brown metallic","#86766a"],["chiffon white","#eaece4"],["china grey","#bdbdbd"],["chrome yellow","#f3ee48"],["classic red","#e31c23"],["classic silver metallic","#ece9e9"],["club blau","#0075e1"],["cobalt blue metallic","#2c56bc"],["coffee brown","#412810"],["coffee beige metallic","#ecdbc1"],["coffee black","#3c3733"],["cognac brown metallic","#a8715d"],["cognac metallic","#8b736a"],["colibri green metallic","#4f756d"],["colorado beige","#d0ccc2"],["conda green","#00a263"],["condor yellow","#f3db98"],["connaught green","#2e473e"],["continental orange","#fb5906"],["copenhagen blue","#024985"],["coppa florio blue","#a6e0f4"],["copper bronze metallic","#675348"],["copper brown metallic","#9e7966"],["copper metallic","#d1723a"],["copper ruby metallic","#490f1b"],["coral metallic","#b2786c"],["coral red metallic","#f95c53"],["cosmos blue metallic","#1e394a"],["creme white","#e8eade"],["crystal blue","#68b8cd"],["crystal green metallic","#91a499"],["crystal green pearl","#b8cfa8"],["crystal silver","#dfe5ea"],["crystal silver metallic","#dcdfe8"],["cuvée silver metallic","#e4e1d9"],["dalmatian blue","#212188"],["dark blue","#2a3856"],["dark blue metallic","#2b3d49"],["dark burgundy metallic","#453c3f"],["dark meteor grey metallic","#9e9d9f"],["dark night blue metallic","#31344a"],["dark olive metallic","#3e493f"],["dark sapphire metallic","#160e5d"],["dark sea blue","#101537"],["dark teal metallic","#1d5162"],["dawn blue metallic","#305a85"],["deep black","#141617"],["deep blue","#082848"],["deep blue metallic","#24324d"],["deep green metallic","#344943"],["delphi green metallic","#b9a427"],["desert beige metallic","#d5c18e"],["desert blue","#0849db"],["diamond beige metallic","#d5ccbd"],["diamond black metallic","#383a43"],["diamond blue metallic","#c3d2ef"],["diamond silver metallic","#a5c0de"],["dolomite grey metallic","#878d9f"],["dolomite silver metallic","#aabaca"],["dolphin grey","#e2e2d5"],["dove blue metallic","#526284"],["eberle green","#016838"],["eisblau","#71819e"],["electric silver metallic","#d6d5cc"],["elfenbein","#e1d19f"],["emerald green metallic","#04ab7f"],["espresso brown metallic","#6c6253"],["essmann green","#4d7a4b"],["estoril blue metallic","#6194b0"],["explosive gold chromaflair","#ddac2c"],["fashion gray","#cdd0d1"],["fashion grey","#c9d6df"],["fayence yellow","#fae635"],["felsengruen metallic","#a9b3ae"],["fern green","#01ce93"],["ferrari yellow","#f5d509"],["fire red","#e5091c"],["fish silver grey","#cdccd4"],["fish silver grey metallic","#c8c8c8"],["fjord green","#024642"],["flamingo metallic","#ece8de"],["flash green metallic","#77bfcf"],["forest green metallic","#29522b"],["fountain blue metallic","#bbcffa"],["fresco green metallic","#c8ded1"],["frozen berry metallic","#ccafb3"],["frozen blue metallic","#a2bbd2"],["gabon grey","#d9dade"],["gambia red","#c13349"],["garnet red metallic","#9c393c"],["gazelle metallic","#d2a379"],["gemini blue metallic","#75aef5"],["gemini grey metallic","#becad6"],["gentian blue metallic","#0438a1"],["geyser grey","#e8e5e0"],["geyser grey metallic","#c7bea2"],["glacier blue","#06bdeb"],["glacier metallic","#a7bdd4"],["glacier white","#d5e4be"],["glacier white metallic","#f0ece0"],["gold bronze metallic","#d0c8a8"],["gold metallic","#ffc046"],["golden green","#cebf62"],["golden yellow metallic","#fdb024"],["golf blue","#2971d5"],["gomera metallic","#094f4e"],["goodman grey","#656a6b"],["goodwood green metallic","#0b3c06"],["grand prix white","#f0f1eb"],["granite green metallic","#bbc9d8"],["graphite blue metallic","#6e94b9"],["graphite gray metallic","#3f3f3f"],["graphite green metallic","#6c706d"],["graphite grey","#454341"],["graphite grey metallic","#7c96a7"],["graphite metallic","#465165"],["green","#04d767"],["green yellow","#90df7a"],["grey black","#313743"],["grey blue metallic","#545d65"],["grigio campovolo","#d0d0d0"],["grigio granito metallic","#36343e"],["grigio telesto","#404a51"],["grigio telesto metallic","#404a51"],["grigio telesto pearl","#b1aea5"],["gt silver metallic","#c6cad0"],["gts red","#bd274a"],["guards red","#df021b"],["gulf blue","#96d0e5"],["gulf orange","#fb8943"],["havana black metallic","#3d3a3b"],["hellbronze metallic","#c1a573"],["heron grey","#e5e7e4"],["horizon blue metallic","#8fb1e1"],["hurricane grey metallic","#555555"],["ice green metallic","#d0dcd9"],["ice blue metallic","#789bc3"],["ice grey metallic","#d3dddf"],["ice white","#f8f8f8"],["iceberg silver metallic","#c8d2de"],["imola yellow","#e8d784"],["impulse red metallic","#ca6474"],["inari silver","#c2cbbb"],["indiana red metallic","#d95260"],["ipanema blue","#16adc8"],["ipanema blue metallic","#16adc8"],["ipanema brown metallic","#b26b30"],["iris blue metallic","#789eba"],["irish green","#0b430e"],["ivory","#efeeda"],["jade green","#01d8b9"],["java brown metallic","#745f51"],["java green metallic","#aedf5a"],["java pearl","#8e6a48"],["jazz brown metallic","#6c5644"],["jet black metallic","#040507"],["jet green metallic","#005150"],["kalahari beige metallic","#dccfbc"],["kalamata metallic matte","#6b5a32"],["kasbek green","#1f4b3a"],["kiln red metallic","#cb4238"],["lagoon green metallic","#abbdb2"],["laguna blue","#65c8f1"],["lapis blue","#192965"],["lapis blue metallic","#2c5ea8"],["lava grey metallic","#373737"],["lava orange","#ff4200"],["lava sand metallic","#c9a87a"],["lemon yellow","#fef56a"],["lhasa green metallic","#547a9e"],["lido gold","#ecf5e2"],["light blue metallic","#c6e7f7"],["light bronze metallic","#d1cdc2"],["light green","#d8e774"],["light ivory","#fefbe2"],["light oak green metallic","#757566"],["light oxford grey","#a9a9a9"],["light red","#fc034d"],["light yellow","#f3e898"],["lighter green","#36b98b"],["lime green","#88e816"],["lime gold metallic","#ede7c3"],["linden green","#d1d027"],["linen grey","#f8e5c4"],["liquid metal chrome blue","#bbc7d5"],["liquid metal silver","#9dadb9"],["lizard green","#01b520"],["lugano blue","#3682fb"],["lunar gold metallic","#d6b070"],["luxor beige metallic","#a9a095"],["macadamia metallic","#493322"],["magenta","#fa0d81"],["magic blue metallic","#172448"],["magma red","#cc0000"],["mahogany brown metallic","#a16f5f"],["mahogany metallic","#502f37"],["malachite green metallic","#518080"],["mamba black metallic","#393b44"],["mamba green metallic","#428031"],["manaus blue","#013576"],["maraschino red metallic","#47262a"],["marble grey","#d2e4f2"],["marine blue metallic","#516192"],["maritime blue","#4874e1"],["maroon","#7a242f"],["mars red","#b63122"],["marsalla metallic","#6f4b5b"],["mauritius blue","#132c4b"],["maya yellow pearl","#e8c200"],["medium grey","#adb9c5"],["medium ivory","#edeae5"],["meissen blue","#bfd7e2"],["merlin purple metallic","#533c67"],["metallic blue","#4689d7"],["metallic dark green","#2b3b39"],["metallic dark red","#771d40"],["metallic green","#5aa377"],["metallic red","#bb393c"],["meteor grey metallic","#a6a8a8"],["meteor metallic","#9fafc6"],["mexico blue","#0582e1"],["miami blue","#1bbfe8"],["midnight blue","#081832"],["midnight blue metallic","#123d6a"],["minerva blue metallic","#2a9be0"],["mint green","#6ef5e4"],["mistral green metallic","#3e6b50"],["mode grau","#cdd0d1"],["monaco blue","#78abec"],["monsoon grey metallic","#aeb3b8"],["montego blue metallic","#057d9c"],["moon gem","#d6ced9"],["moondust metallic","#bec4c8"],["moonlight blue metallic","#567096"],["moonshine blue metallic","#3d4b5b"],["moonstone","#e9e0ea"],["morning dew green metallic","#b2d2d4"],["moss green metallic","#416166"],["mugello blue metallic","#334779"],["murano green","#4a93b4"],["mystic silver metallic","#acb2c3"],["mystic stone metallic","#839c96"],["napali blue metallic","#4a83cb"],["nardo grey","#8a8f91"],["nashy blue","#45719b"],["mandarin yellow","#fcbf3f"],["nato olive","#5a5b4b"],["nato olive green","#707850"],["nepal orange","#f47838"],["neptune blue","#015fa0"],["night blue metallic","#3b5993"],["nile green metallic","#5f8588"],["nimbus grey metallic","#6d7175"],["nogaro blue metallic","#2e4a9c"],["nordic gold metallic","#c36513"],["north dakota grey metallic","#8e887c"],["northern lights blue metallic","#4c5158"],["nougat brown metallic","#c69e92"],["oak green metallic","#3b4a34"],["oak green metallic neo","#4f6f61"],["ocean blue","#1c4d8d"],["ocean blue metallic","#1c4d8d"],["ocean jade metallic","#3f9faf"],["olive green","#6e9858"],["olive neo","#a6a056"],["olympic blue","#48c7e8"],["opal metallic","#cdc6b4"],["orange","#fd793f"],["orange pearl","#ef740d"],["orient red metallic","#ca273a"],["oryx white pearl","#e3e3e1"],["oslo blue","#0078a9"],["ossi blue","#3b75f3"],["oxley green","#b0ccb6"],["palace blue metallic","#2c3a5b"],["palladium metallic","#c3b9b3"],["palm green","#3c665a"],["palma green metallic","#47a06e"],["panther black metallic","#453d44"],["pantone 296c","#003b5c"],["papaya metallic","#d14a32"],["parliament grey metallic","#616161"],["pascha red","#772539"],["passion red","#d9011f"],["pastel beige","#f3ebd6"],["pastel blue","#41a6ed"],["pastel orange","#fd7d01"],["pastel yellow","#fbea8b"],["pearl grey","#d6d3ce"],["pearl white metallic","#ebebe9"],["pebble grey metallic","#cccfbe"],["peridot metallic","#8aa748"],["peru red","#e45a54"],["petrol blue metallic","#1a6b8f"],["pewter metallic","#ebecdf"],["phoenix red","#cf4331"],["piedmont red metallic","#651f24"],["pine green metallic","#06363e"],["platinum silver metallic","#b5b6be"],["polar blue metallic","#cad4de"],["polar silver metallic","#bcbcbc"],["polo red","#f6232c"],["polyantha red","#8f2122"],["porsche racing green metallic","#2e695c"],["prussian blue","#4f6a92"],["pure blue","#0e88d8"],["pure green","#06a72c"],["pure orange","#fa6b03"],["pure red","#f70724"],["pure white","#ffffff"],["purple sky metallic","#8c3ffd"],["purpurit metallic","#20036b"],["purpurite metallic","#5e5e73"],["python green","#0da070"],["python green chromaflair","#a5b13a"],["quartz grey metallic","#a5a3a7"],["quartzite grey metallic","#979ba5"],["quercus verde","#3d4536"],["racing green metallic","#2c5d5a"],["racing red","#a61f1e"],["racing yellow","#fee205"],["radium green","#bbbfb1"],["rainforest green metallic","#043d28"],["raspberry red metallic","#c65050"],["ravenna green","#c4d226"],["reseda green metallic","#97b575"],["rhodamine red metallic","#9e4344"],["rhodium silver metallic","#e8eef7"],["ristretto brown metallic","#7b5e4c"],["riviera blue","#2d8bc5"],["rolex green","#3d684c"],["rose red","#d03c7a"],["rosewood metallic","#694e4e"],["rosso scuderia","#f30222"],["royal blue","#3180c5"],["royal blue metallic","#5c7a99"],["royal purple","#5d3f6c"],["rs green","#16bb66"],["rubin red","#ea264d"],["ruby red","#e41e30"],["ruby red metallic","#8f000c"],["ruby star","#d70769"],["ruby star neo","#ce2f81"],["rubystone red","#cd2761"],["sable brown metallic","#876857"],["saddle brown metallic","#393131"],["saffron yellow metallic","#f3c25b"],["sahara beige","#e1c881"],["salmon metallic","#da6a44"],["san marino blue","#010392"],["san marino blue metallic","#010392"],["sand beige","#e4caa9"],["sand beige metallic","#f3d9b2"],["sand grey","#bdb8b4"],["sand white","#dee4e2"],["sand yellow","#ffe497"],["santorin blue metallic","#1f3263"],["sapphire blue metallic","#0258bc"],["saturn metallic","#957465"],["saturn yellow","#bac181"],["scarab green metallic","#2e5c42"],["scarlet red","#e01f24"],["scuba blue metallic","#234071"],["sea foam green metallic","#587a95"],["sea green","#6bafa2"],["seal grey metallic","#a4a09d"],["sean peach","#ffcba4"],["seashell metallic","#e4d4be"],["sepang blue metallic","#355699"],["sepia brown","#945532"],["seville red metallic","#493133"],["shade green metallic","#bfdddd"],["shark blue","#0172ff"],["shiraz red metallic","#5f3a42"],["sholar blue","#2369ec"],["shore blue","#9abbcd"],["shore blue metallic","#8da9bf"],["siam beige metallic","#aaa49c"],["sienna metallic","#9f374e"],["sienna red metallic","#8b372d"],["signal green","#04e47b"],["signal orange","#ff8a00"],["signal red","#e60102"],["signal yellow","#ffb400"],["silver metallic","#c2cedc"],["silver rose","#d2d0d3"],["sky blue","#51acf2"],["slate blue metallic","#9cafc7"],["slate grey","#626f75"],["slate grey 6601","#4b4c49"],["slate grey 7015","#606168"],["slate grey metallic","#75899b"],["slate grey neo","#8f9ea9"],["smoke grey metallic matte","#919693"],["smyrna green","#4a9c8e"],["soho brown metallic","#7c7872"],["sonic blue metallic","#0054aa"],["south sea blue metallic","#2e87e2"],["speed yellow","#ffdd52"],["speedster blue","#0a6ea6"],["sport classic grey","#969e9d"],["sports classic grey","#adc2d7"],["steel blue metallic","#93bcdc"],["stone grey","#d2cbae"],["stone grey metallic","#959ead"],["strawberry red","#f10b46"],["summer yellow","#e7f667"],["sunflower yellow","#ffdc66"],["superior red metallic","#1e0606"],["surinam red metallic","#a54958"],["suzuka grey metallic","#c4c8cb"],["tactic green metallic","#676048"],["tahoe blue metallic","#298ece"],["talbot yellow","#fed855"],["tangerine","#fe6233"],["teak brown metallic","#6d5f55"],["teal blue metallic","#507dd2"],["terra cotta","#c69574"],["terra grey metallic","#a0a0a0"],["tin metallic","#e5e5e5"],["titan metallic","#5c7089"],["titan silver","#c5d1dd"],["titanium grey metallic","#6b6e70"],["titanium silver metallic","#9da29c"],["tobacco metallic","#755c39"],["togo brown","#885e48"],["topaz brown metallic","#8e8566"],["tornado grey metallic","#c6c9d2"],["tourmaline green metallic","#2d8092"],["triton blue metallic","#526268"],["truffle brown metallic","#715f55"],["turkish red","#63141b"],["turquoise blue","#0e81c9"],["ultra blue","#3454a1"],["ultraviolet","#61416b"],["umbra","#6d5644"],["underberg green","#2d4636"],["urban bamboo chromaflair","#97afbb"],["utopia blue metallic","#688097"],["vanadium grey metallic","#b5c0c6"],["velvet purple metallic","#352547"],["velvet red metallic","#ab2a49"],["venetian blue metallic","#286697"],["venetian red pearl","#942e40"],["venetian violet metallic","#3b2c50"],["verde british racing green","#004225"],["verde zeltweg metallic","#1e3a1e"],["vesuvio metallic","#686786"],["vesuvius grey metallic","#6d6c65"],["viola metallic","#48407c"],["viola purple metallic","#9181c3"],["violet blue metallic","#a8a2ea"],["viper green","#01cc5f"],["viper green metallic","#33db89"],["viridian snow metallic","#bdedd3"],["volcano grey metallic","#656969"],["voodoo blue","#295ca2"],["white","#fefefc"],["white gold metallic","#e0d6ca"],["willow green","#aad375"],["willow green metallic","#b0c09e"],["wimbledon green metallic","#49b9c1"],["wine red metallic","#9a1234"],["x blue","#333638"],["yachting blue metallic","#5a799a"],["yellow","#ffdd52"],["zambezi green","#4b5320"],["zanzibar red","#d9432c"],["zenith blue metallic","#2e3a78"],["zermatt silver","#d7d7d9"],["zyclam red pearl effect","#7d0e2e"]];
// the interior's own named colors (leathers and cloths: cognac, cohiba brown, chalk, ...), what its square's name box searches and lists in place of the paints.
// (eighteen of the hexes are measured from the maker's own leather color chart, the extended leather package's swatches: lizard green, slate grey, chalk, guards red, ... a leather's guards red isn't the paint's.
// speed blue is shark blue's hex, kalahari grey is kalahari beige metallic's)
// a name with no hex here is also a paint: its hex is the paint's (by that name, or that name with "metallic"); one the paint list doesn't have yet is left out until it does
const INT_PTS = [["pure black","#000000"],["black","#111111"],["marine blue","#1a3a5c"],["cedar green","#3d5c3a"],["champagne","#e8d5b5"],["agate","#6b6b6b"],["agate grey","#7a7a78"],["mahogany","#6b3a2a"],["lobster","#c45c4a"],["pigskin tan","#c4a882"],["dark blue","#1e2a4a"],["cashmere beige","#c8b89a"],["metropol blue","#2a4a6b"],["cinnamon","#a86a4a"],["natural brown","#8b6b4a"],["red","#a02020"],["iceland green","#a09b82"],["buckskin","#c4a070"],["chestnut","#6b4a30"],["linen","#e8e0d0"],["gray beige","#b8b0a0"],["dark brown","#4a3220"],["cobalt blue","#1a3a8b"],["burgundy","#6b1a2a"],["midnight blue","#0f1a3a"],["terracotta","#b86a4a"],["luxor beige","#d8c8a8"],["carrera red","#b02030"],["havanna","#6b4a30"],["mohave","#c4a070"],["mojave beige","#c3a886"],["palomino","#e0c8a0"],["hannibal","#a07050"],["cork","#c4a070"],["brown","#6b4a30"],["can can red","#c04040"],["silver","#c0c0c0"],["classic gray","#6b6b6b"],["raspberry","#a04060"],["savanna","#d8c0a0"],["savanna beige","#d8c0a0"],["boxster red","#c03030"],["sand beige","#ca956d"],["cocoa","#4a3220"],["espresso","#5c3a28"],["cocoa brown","#4a3220"],["pebble","#a8a098"],["graphite blue","#2a3a4a"],["chalk","#cfd1cf"],["crayon","#f5f0e0"],["bamboo","#c4a070"],["biscuit","#e0c8a0"],["navy blue","#1a2a4a"],["pearl white","#f8f8f0"],["magenta","#a04060"],["light tartufo","#c4a070"],["marble gray","#b0b0a8"],["graphite","#4a4a4a"],["space gray","#6b6b70"],["stone gray","#8a8a80"],["platinum","#c0c0c0"],["grey beige","#b8b0a0"],["cream","#f0e8d0"],["crema","#f0e8d0"],["bordeaux","#6b1a2a"],["bordeaux red","#782f2f"],["cohiba brown","#b96a4b"],["cognac","#c47a3a"],["cognac heritage","#8a4b25"],["classic cognac","#d4783a"],["truffle brown","#38261e"],["basalt black","#0a0a0a"],["agave green","#39392a"],["slate grey","#485257"],["slate grey neo",""],["limestone beige","#e0d0b0"],["atacama beige","#d8c8a8"],["atacama","#d5743c"],["island green","#3a5a3a"],["night green","#3a5a3a"],["mamba green","#408848"],["riviera blue",""],["aquamarine blue",""],["guards red","#bd2436"],["acid green","#7cba3a"],["anthrazit","#4a4a4a"],["apricot","#e8a060"],["armagnac","#a06030"],["ascot brown","#8b5a2b"],["bernstein orange","#e07030"],["blau","#1a3a6b"],["abyss blue","#0a2a4a"],["caramel","#c48a50"],["carrera grey","#6b6b70"],["flamenco red","#c04040"],["graphite grey","#4a4a4a"],["graffiti grey","#5a5a5a"],["himbeerrot","#a04060"],["kaschnmir beige","#c8b89a"],["kastanienbraun","#6b4a30"],["kieselgrau","#a8a098"],["kiwi","#6b8a3a"],["klassikgrau","#6b6b6b"],["kobaltblau","#1a3a8b"],["kreide","#f0f0e8"],["leinen","#e8e0d0"],["lichtgrau","#c0c0c0"],["lime gold","#c0d060"],["luxorbeige","#d8c8a8"],["mahagoni","#6b3a2a"],["marmorgrau","#b0b0a8"],["matador red","#a02020"],["moosgrün","#4a6b4a"],["nachtblau","#0f1a3a"],["natur grau","#8a8a80"],["nephritgrün","#3a5a3a"],["palmgrün","#4a6b4a"],["perlgrau","#c0c0c0"],["perlweiss","#f8f8f0"],["platingrau","#c0c0c0"],["provenceblau","#3a6a9a"],["rubicongrau","#6b6b70"],["samtrot","#a02030"],["sattelbraun","#8b5a2b"],["schiefergrau","#5a5a5a"],["seeblau","#2a5a8a"],["spacegrau","#6b6b70"],["stahlgrau","#5a5a5a"],["steingrau","#8a8a80"],["tarpan brown","#64473c"],["tartufo","#c4a070"],["titan blue","#2a4a6b"],["titan grey","#6b6b70"],["umbra","#5c3a28"],["venetian blue","#1a4a8a"],["weinrot","#6b1a2a"],["yachting blue","#2a5a8a"],["zeder","#3d5c3a"],["zimtbraun","#a86a4a"],["gt silver","#dadada"],["carmine red",""],["shark blue",""],["racing yellow","#fee205"],["lava orange","#d7361c"],["lugano blue",""],["python green",""],["gentian blue",""],["aventurine green",""],["white",""],["carrara white",""],["speed blue","#2491e4"],["kalahari grey","#d5d4b6"],["magnesium grey","#c6c9c1"],["lavender","#8b6f7a"],["blackberry","#5d4e64"],["lizard green","#80be41"],["orange","#ff7a14"],["speed yellow","#ffdd52"],["pebble grey","#dbdbdb"],["saffron","#d3ba9d"]].map(([n, h]) => [n, h || (PTS.find(p => p[0] === n) || PTS.find(p => p[0] === n + ' metallic') || [])[1] || '']).filter(p => p[1]).sort((a, b) => a[0] < b[0] ? -1 : 1);
// every color anyone can search by name: paint to sample, plus the colors on the home page page's cars that it doesn't have (flash green metallic, the bike's dakar blue, ...).
// the admin's home page page is where a color gets added; once it's on a car there (the saved list, or the cars it starts with), everyone's name search finds it.
// kept in name order, like PTS; rebuilt only when the saved cars change. (the random "any exterior color" pool stays PTS alone)
// the wheels' own finishes, darkest first: at the top of the wheels' list, over every named color (wheelPts). anthracite and machined are the two-tone wheel's hexes
// (its face and its recesses); titanium grey is the list's own titanium; platinum satin is the list's own platinum; polished is machined's hex
// wheels of two colors, named: first in the wheels' list, the dot half and half; picked, the second color comes with it
const WHEEL_TWO = [['fuchs', '#34363a', '#dfdfdf']];   // (charcoal and silver, the dots' own)
// a named color's dot in any list: half and half for a two-color one
const ptsDot = p => esc(p[2] ? `linear-gradient(to right, ${p[1]} 50%, ${p[2]} 50%)` : p[1]);   // (esc: a list's hex can be the server's, a dealer's or the admin's color. the server checks its shape; this keeps it a color here whatever comes)
const WHEEL_PTS = [['titanium grey', '#504f4f'], ['anthracite', '#535149'], ['platinum satin', '#c0c0c0'], ['machined', '#d5dadd'], ['polished', '#ece7e3']];
// the wheels' list for a make's car: the wheels' own finishes first (a shared wheel finish of that name, approved by the admin, gives its hex), then the shared
// wheel finishes they don't have, then every named paint. a shared wheel finish is the wheels' alone: it never changes a paint or an interior of the same name
let WHEEL_ALL = null, WHEEL_REF, WHEEL_DC;
const wheelOwn = (mk = colorMake) => { const w = dealerColors().w; if (!Array.isArray(w) || !w.length) return []; const m = new Map(); for (const x of w) if (!x[2]) m.set(x[0], x[1]); if (mk) for (const x of w) if (x[2] === mk) m.set(x[0], x[1]); return [...m]; };
const wheelPts = (mk = colorMake) => { const all = ptsAll(mk), dc = dealerColors(); if (WHEEL_ALL && WHEEL_REF === all && WHEEL_DC === dc) return WHEEL_ALL;
  const mine = wheelOwn(mk), fix = new Map(mine), top = WHEEL_PTS.map(x => fix.has(x[0]) ? [x[0], fix.get(x[0])] : x), own = new Set(WHEEL_PTS.map(x => x[0])), more = mine.filter(x => !own.has(x[0]));
  WHEEL_REF = all; WHEEL_DC = dc; WHEEL_ALL = WHEEL_TWO.concat(top, more, all.filter(x => !own.has(x[0]) && !fix.has(x[0]))); WHEEL_ALL._top = WHEEL_TWO.length + top.length + more.length; return WHEEL_ALL; };
// a color's hex by its name alone, for a dealer's car saved with a name and no color (a csv's name the lists didn't have then): looked up the way an import
// looks a name up, in the lists a car of that make reads for that kind of color (e paint, i interior, w wheels). the name as it is or without its program's word, and a
// wheel's also without its size, exactly as a list has it: '' when none does. never the basic dot of a color word inside the name
const WHEEL_SIZE = /^\d{2}(\.\d)?\s*("|”|″|''|in\.?|inch)?\s+/;
function nameHex(l, n, car){
  n = String(n || '').trim().toLowerCase(); if (!n || n[0] === '#') return '';
  const mk = carMake(car), n2 = progStrip(n, car), lists = l === 'i' ? [intAll(mk), INT_COLORS] : l === 'w' ? [wheelOwn(mk), WHEEL_PTS, EXT_COLORS] : [ptsAll(mk), EXT_COLORS];
  for (const t of l === 'w' ? [[n, n2], [n.replace(WHEEL_SIZE, '')]] : [[n, n2]]) for (const L of lists) { const c = L.find(x => t.includes(x[0])); if (c && hex6(c[1])) return hex6(c[1]); }
  return '';
}
// the dot of a dealer's custom row that has no color of its own and whose value is a color's name ("soft top: black"): a basic color's name takes the basic
// dot, as picking it in that row would ("black" is the basic black, not a paint list's black), else the hex of that name exactly as one of the car's make's named
// exterior colors has it (nameHex's paint lists). "gray" and "grey" are read as one. drawn on the card, never saved; a longer value ("black canvas") or a name only
// the interiors have gives none
const xHex = (val, car) => { const n = String(val || '').trim().toLowerCase().replace(/\s+/g, ' ');
  for (const t of new Set([n, n.replace(/\bgray\b/g, 'grey'), n.replace(/\bgrey\b/g, 'gray')])) { const b = EXT_COLORS.find(x => x[0] === t); if (b) return b[1]; }
  for (const t of new Set([n, n.replace(/\bgray\b/g, 'grey'), n.replace(/\bgrey\b/g, 'gray')])) { const h = t ? nameHex('e', t, car) : ''; if (h) return h; }
  return ''; };
// the admin's own named colors, kept by the site: {e: paints and stripes, i: interiors}, each [name, #hex]. a name the lists here already have takes the admin's hex
// (a correction); a new name is added. they stay when the car they were added with leaves the home page
const NO_COLORS = {e: [], i: []};
const siteColors = () => typeof SITE !== 'undefined' && SITE && SITE.colors && Array.isArray(SITE.colors.e) && Array.isArray(SITE.colors.i) ? SITE.colors : NO_COLORS;
// the site's shared named colors beside the lists here ({e: paints, i: interiors, w: wheel finishes}): what the admin approved from dealers' cars, and what those
// cars brought before approval was asked for. a hex here for a name the lists have replaces theirs. only the server changes them, and only for the admin: a car saved on
// this page, a dealer's too, leaves every list as it was
const dealerColors = () => typeof SITE !== 'undefined' && SITE && SITE.dcolors && Array.isArray(SITE.dcolors.e) && Array.isArray(SITE.dcolors.i) ? SITE.dcolors : NO_COLORS;
// a color belongs to its car's make. the lists are porsche's: the main list, which every make uses. a dealer's color saved on another make's car is kept with that
// make ([name, hex, make], dcolorsAdd): listed for every make while the main list has no such name, and where it does, used for that make's cars only (porsche's "carmine
// red" #940000 and a mercedes' brighter one). `colorMake`: the make of the car the editor is open on, which the pickers' lists follow
const MAKE_SAME = dict({ 'mercedes-benz': 'mercedes', benz: 'mercedes', vw: 'volkswagen', chevy: 'chevrolet' });
const carMake = n => { const w = String(n || '').toLowerCase().replace(/\b(19|20)\d\d\b/g, ' ').trim().split(/\s+/)[0] || '', m = MAKE_SAME[w] || w; return !m || m === 'porsche' || /^\d/.test(m) || /^(boxster|cayman|cayenne|panamera|macan|taycan|carrera)$/.test(m) ? '' : m.slice(0, 24); };
let colorMake = '';
// a list with the admin's colors over it, then the home page cars' colors it still doesn't have (`rows`: those cars' [name, hex] rows)
const colorsOver = (base, own, rows, skip) => {
  const have = new Set(base.map(x => x[0])), fix = new Map(own.map(x => [x[0], x[1]])), more = [...fix].filter(([n]) => !have.has(n)).map(([n, h]) => [n, h]);   // (a name in two of the lists once, with the later list's hex)
  for (const x of more) have.add(x[0]);
  for (const x of rows) { const n = String(x[0] || '').toLowerCase(), h = hex6(x[1]); if (!n || n[0] === '#' || !h || x[4] || have.has(n) || skip.has(n)) continue; have.add(n); more.push([n, h]); }
  if (!more.length && !base.some(p => fix.has(p[0]) && fix.get(p[0]) !== p[1])) return base;
  return base.map(p => fix.has(p[0]) && fix.get(p[0]) !== p[1] ? [p[0], fix.get(p[0])] : p).concat(more);
};
// the built-in names the admin has taken off (settings coloff)
const colOff = () => typeof SITE !== 'undefined' && SITE && SITE.coloff && Array.isArray(SITE.coloff.e) && Array.isArray(SITE.coloff.i) ? SITE.coloff : NO_COLORS;
const offOut = (L, off) => off.length ? L.filter(x => !off.includes(x[0])) : L;
let PTS_ALL = new Map(), PTS_REF, PTS_REF2, PTS_REF3;
// a make's own paints (14m-make-paints.js): the make's key as carMake gives it, the paints with a hex, and the program word and code each of its names carries
const MK_KEY = dict({land: 'range', rolls: 'rolls-royce', 'mercedes-amg': 'mercedes', amg: 'mercedes', maybach: 'mercedes', 'mercedes-maybach': 'mercedes'});
const mkKey = mk => MK_KEY[mk] || mk || '';
const makeOwn = mk => (MAKE_PTS[mkKey(mk)] || []).filter(x => x[1]).map(x => [x[0], x[1]]);
const makeInfo = mk => { const k = mkKey(mk), m = new Map(); for (const [n, c] of Object.entries(PTS_CODES)) m.set(n, [k ? '' : c[1], c[0]]); for (const x of MAKE_PTS[k] || []) m.set(x[0], [x[2], x[3]]); return m; };   // (porsche's program only on a porsche: the main list is every make's)
const codeKey = c => String(c || '').toUpperCase().replace(/\s+/g, '');
// (the dealers' colors for the main list: those with no make, then another make's whose name the main list doesn't have; and the colors of make `mk` alone)
// (a color kept for one make never replaces another make's: one of another make is listed only where no list this car reads has that name (`base`: the main
// list, this make's own paints, the admin's colors; and the kept colors of the main list and of this make), the first kept where several makes have the name, so one
// approved later for yet another make changes nothing here. a main-list color leaves a make's own paint of that name (`own`) as it is. this make's kept colors: dcOf)
const dcMain = (l, base, mk, own = []) => { const have = new Set(base.map(x => x[0]).concat(l.filter(x => !x[2] || x[2] === mk).map(x => x[0]))), mine = new Set(own.map(x => x[0])), out = [];
  for (const x of l) { if (x[2] ? have.has(x[0]) : mine.has(x[0])) continue; if (x[2]) have.add(x[0]); out.push([x[0], x[1]]); } return out; };
const dcOf = (l, mk) => mk ? l.filter(x => x[2] === mk).map(x => [x[0], x[1]]) : [];
// (left out of the paints: the basic color words, and a color that puts a name of its own on the card: those are names for one model, not paints to look up)
// (a home page car's color with its program's word, "pts maritime blue": in the lists by its own name)
const hpBare = (x, c) => { const n = progStrip(x[0], c.n); return n === x[0] ? x : [n, ...x.slice(1)]; };
function ptsAll(mk = colorMake){
  const hc = homeCars(), sc = siteColors(), dc = dealerColors();
  if (PTS_REF !== hc || PTS_REF2 !== sc || PTS_REF3 !== dc || PTS_ALL._off !== colOff()) { PTS_ALL = new Map(); PTS_ALL._off = colOff(); PTS_REF = hc; PTS_REF2 = sc; PTS_REF3 = dc; }
  if (PTS_ALL.has(mk)) return PTS_ALL.get(mk);
  const basic = new Set(EXT_COLORS.map(x => x[0])), mo = makeOwn(mk), own = mo.concat(sc.e, dcMain(dc.e, PTS.concat(mo, sc.e), mk, mo).filter(x => !basic.has(x[0])), dcOf(dc.e, mk).filter(x => !basic.has(x[0])));   // (a dealer's hex for a name is a correction, as the admin's are; the latest saved is in both lists)   // (then this make's own, last, so theirs is the one used)
  const all = offOut(colorsOver(PTS, own, hc.flatMap(c => hpList(c).concat(Array.isArray(c.s) ? c.s : []).map(x => hpBare(x, c))), basic), colOff().e);   // (a name taken off is off whichever list brought it: the home page cars' too)
  const info = makeInfo(mk);   // (each name with its program word, for this make's car, and its code: [name, hex, second color, program, code])
  const out = (all === PTS ? PTS : all.slice().sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).map(p => { const f = info.get(p[0]); return f ? [p[0], p[1], p[2], f[0], f[1]] : p; }); PTS_ALL.set(mk, out); return out;
}
// the interiors' names the same way: the admin's, then the home page cars' interiors
let INT_ALL = new Map(), INT_REF, INT_REF2, INT_REF3;
function intAll(mk = colorMake){
  const hc = homeCars(), sc = siteColors(), dc = dealerColors();
  if (INT_REF !== hc || INT_REF2 !== sc || INT_REF3 !== dc || INT_ALL._off !== colOff()) { INT_ALL = new Map(); INT_ALL._off = colOff(); INT_REF = hc; INT_REF2 = sc; INT_REF3 = dc; }
  if (INT_ALL.has(mk)) return INT_ALL.get(mk);
  const out = offOut(colorsOver(INT_PTS, sc.i.concat(dcMain(dc.i, INT_PTS.concat(sc.i), mk), dcOf(dc.i, mk)), hc.flatMap(c => (Array.isArray(c.i) ? c.i : []).map(x => hpBare(x, c))), new Set()), colOff().i); INT_ALL.set(mk, out); return out;
}
// every named color in the hue bar's order, top to bottom, in twelve bands of 30 degrees of hue: reds on the pink side first, through purple, blue, green and yellow, down to the reds on the
// orange side. inside a band the brighter colors come first and the darker ones after (by how light the color reads, lumOf, whatever its exact hue or how strong it is), so a dark red is
// never above a bright one. then the ones with no color at all in their hex (equal red, green and blue): white, through the greys, to black, at the very bottom
let PTS_HUE = null, PTS_HUE_REF;
function ptsHue(list){
  if (list) return list._hue || (list._hue = list._top ? list.slice(0, list._top).concat(ptsHue._sort(list.slice(list._top))) : ptsHue._sort(list));   // (a list of its own, the interior's: sorted the same way, once; the wheels' own finishes stay on top, in their order)
  const all = ptsAll(); if (PTS_HUE && PTS_HUE_REF === all) return PTS_HUE;
  PTS_HUE_REF = all;
  return PTS_HUE = ptsHue._sort(all);
}
// colors like carbon grey metallic, havana black and panther black sit at the bottom with the greys, not with the pinks and reds:
// a color goes with the greys when it reads grey, not only when its hex has none at all. how much color it has is measured as the eye sees it (oklch's chroma,
// okC): under .02 it's a grey. carbon grey metallic is .008, havana black metallic .0045, panther black metallic .016; the first named colors over the line read as tinted
// (diamond blue metallic .022, triton blue metallic .022). near black the eye sees even less, so the line rises toward black (.08 more per unit of lightness under .25):
// black pearl (#0b0101, .031) and imperial black (#060000, .032) go with the greys. [estimate] the line is lebs.haus's own pick, set by those three examples.
// the greys run lightest to darkest, by the same measure's lightness
// a three-digit color's name, when it has one: the named paint (the 911's list, then paint to sample) that this color is the nearest three digits to, each of the paint's
// channels rounding to this color's digit (pastel orange #fd7d01 is #f70). several: the closest. a six-digit color: only the paint with that exact hex
const nearName = c => { const h = hex6(c); if (!h) return ''; const three = /^#[0-9a-f]{3}$/i.test(String(c || '').trim()), ch = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16)), t = ch(h);
  let best = '', bd = Infinity;
  for (const p of [...P911, ...PTS]) { const x = hex6(p[1]); if (!x) continue; const q = ch(x);
    if (three ? !q.every((v, i) => Math.round(v / 17) * 17 === t[i]) : x !== h) continue;
    const d = q.reduce((s, v, i) => s + (v - t[i]) * (v - t[i]), 0); if (d < bd) { bd = d; best = p[0]; } }
  return best; };
const okLC = hex => { const f = i => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); }, r = f(1), g = f(3), b = f(5);
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  const L = .2104542553 * l + .7936177850 * m - .0040720468 * s, A = 1.9779984951 * l - 2.4285922050 * m + .4505937099 * s, B = .0259040371 * l + .7827717662 * m - .8086757660 * s; return [L, Math.hypot(A, B)]; };
const okGrey = hex => { const [L, C] = okLC(hex); return C < .02 + .08 * Math.max(0, .25 - L); };
ptsHue._sort = all => all.map(p => { const h = hex6(p[1]), x = hexHsv(p[1]), g = !x.s || okGrey(h); return [p, g ? 1 : 0, g ? 0 : -Math.min(11, Math.floor(x.h / 30)), g ? -okLC(h)[0] : -lumOf(h)]; }).sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[3] - b[3]).map(x => x[0]);
// matches for what's typed: names starting with it first, then names with a word starting with it, then anywhere
function ptsMatch(q, all, list){   // (list: a picker's own names, the interior's, in place of the paints)
  q = q.trim().toLowerCase().replace(/\s+/g, ' '); if (q.length < 2) return [];
  const a = [], b = [], c = [];
  const qc = codeKey(q), isCode = p => !!p[4] && (codeKey(p[4]) === qc || codeKey(p[4]).replace(/^(F14|MCL\/)/, '') === qc), k0 = [];   // (a paint code typed whole, M2A, Q0L4: that paint first)
  const L = list || ptsAll();
  for (const p of L) { const n = p[0]; if (isCode(p)) k0.push(p); else if (n.startsWith(q)) a.push(p); else if ((' ' + n).includes(' ' + q)) b.push(p); else if (n.includes(q)) c.push(p); }
  if (!list) { const have = new Set(L.map(p => p[0])), k = mkKey(colorMake);   // (then every other make's paints the search reaches, after this car's own)
    for (const [mk, rows] of Object.entries(MAKE_PTS)) { if (mk === k) continue; for (const x of rows) { if (!x[1] || have.has(x[0])) continue; const p = [x[0], x[1], undefined, '', x[3]], n = x[0];
      if (isCode(p)) { k0.push(p); have.add(n); } else if (n.startsWith(q) || (' ' + n).includes(' ' + q) || n.includes(q)) { c.push(p); have.add(n); } } } }
  return all ? [...k0, ...a, ...b, ...c] : [...k0, ...a, ...b, ...c].slice(0, 6);   // (six where the list opens inside a sheet; every one on the home page page, which has the room)
}
// the suggestion list slides between heights (same timing as cards opening) unless 'smooth card open' is off
function ptsSlide(pl, h0, show){
  clearTimeout(pl._t); clearTimeout(pl._at); if (pl._ate) pl.removeEventListener('transitionend', pl._ate);
  const still = SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (show) pl.hidden = false;
  const h1 = show ? (pl.style.height = 'auto', pl.getBoundingClientRect().height) : 0;
  const reset = () => { pl.style.transition = ''; pl.style.height = ''; pl.style.opacity = ''; pl.style.paddingTop = ''; pl.style.paddingBottom = ''; pl.style.marginTop = ''; pl.style.overflowY = ''; };
  if (still || h0 === h1) { reset(); if (!show) pl.hidden = true; return; }
  // a box whose gap is its own padding has to fold that padding too, or it stops at the padding and jumps the rest at the end
  const cs = getComputedStyle(pl), pt = cs.paddingTop, pb = cs.paddingBottom, padded = parseFloat(pt) || parseFloat(pb);
  // opening from nothing or closing to nothing also fades (so its outline doesn't linger as a grey line); between sizes it just slides.
  // the top stays put: only the bottom moves (the paint list sits in a holder that owns the gap above it, and the box stretches with the holder)
  const fade = !h0 || !h1;
  pl.style.overflowY = 'hidden'; pl.style.transition = 'none'; pl.style.height = h0 + 'px'; if (fade) pl.style.opacity = h0 ? 1 : 0;
  if (fade && padded) { pl.style.boxSizing = 'border-box'; pl.style.paddingTop = h0 ? pt : '0px'; pl.style.paddingBottom = h0 ? pb : '0px'; }
  // a box that is there at zero height can still push what follows: it stops its neighbours' margins from collapsing into one another.
  // measured here (what follows, with the box hidden vs. there at zero height), and taken back with a margin that eases out as it opens
  let mt = '', dm = 0;
  if (fade) {
    const after = () => { for (let e = pl; e && e !== document.body; e = e.parentElement) for (let n = e.nextElementSibling; n; n = n.nextElementSibling) { const r = n.getBoundingClientRect(); if (r.height || r.width) return r.top; } return null; };
    const sv = [pl.style.height, pl.style.paddingTop, pl.style.paddingBottom, pl.style.boxSizing, pl.style.marginTop];
    pl.style.marginTop = ''; mt = cs.marginTop; pl.style.height = '0px'; if (padded) { pl.style.boxSizing = 'border-box'; pl.style.paddingTop = pl.style.paddingBottom = '0px'; }
    const y0 = after(); pl.hidden = true; const y1 = after(); pl.hidden = false;
    [pl.style.height, pl.style.paddingTop, pl.style.paddingBottom, pl.style.boxSizing, pl.style.marginTop] = sv;
    if (y0 != null && y1 != null) dm = y0 - y1;
    if (Math.abs(dm) > .01) { pl.style.marginTop = h0 ? mt : `calc(${mt} - ${dm}px)`; }
    else dm = 0;
  }
  pl.getBoundingClientRect();
  pl.style.transition = `height ${VEH_MS}ms ${VEH_EASE}` + (fade ? `, opacity ${VEH_MS}ms var(--ease)` : '') + (fade && padded ? `, padding ${VEH_MS}ms ${VEH_EASE}` : '') + (dm ? `, margin-top ${VEH_MS}ms ${VEH_EASE}` : ''); pl.style.height = h1 + 'px'; if (fade) pl.style.opacity = h1 ? 1 : 0;
  if (fade && padded) { pl.style.paddingTop = h1 ? pt : '0px'; pl.style.paddingBottom = h1 ? pb : '0px'; }
  if (dm) pl.style.marginTop = h1 ? mt : `calc(${mt} - ${dm}px)`;
  afterTrans(pl, 'height', () => { reset(); if (!show) pl.hidden = true; });
}
// the 5c emboss on the color dots: the strength runs between the two the buttons already use, .1 on a light surface and .3 on a dark one, by how dark the color is
// (white .1 ... black .3, by relative luminance), so a dark paint gets the deeper dent and a pale one the lighter
const csEm = h => +(.1 + .2 * (1 - lumOf(hex6(h)))).toFixed(3);
// (named: the home page page's picker. no dots, no square and hue bar: the hex box, always there, and the name box under it, whose list shows every match)
// a button's words changing ("copy" to "✓ copied"): the button slides to its new width and the new words fade in (.25s ease),
// instead of jumping. the first draw, a hidden bubble, or the same words: just set
function bubSay(b, html){
  if (b._say === html) return; const was = b._say; b._say = html;
  const still = SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (was == null || still || b.hidden || !b.getClientRects().length) { b.innerHTML = html; return; }
  const w0 = b.getBoundingClientRect().width; b.style.transition = 'none'; b.style.width = ''; b.innerHTML = `<span class="bsay">${html}</span>`;
  const w1 = b.getBoundingClientRect().width; b.style.width = w0 + 'px'; b.offsetWidth;
  b.style.transition = 'width .25s var(--ease)'; b.style.width = w1 + 'px';
  clearTimeout(b._sayT); b._sayT = setTimeout(() => { b.style.transition = ''; b.style.width = ''; }, 270);
}
// a button saying it worked in place of a message ("copy" to "✓ copied"), back after the invite code's 2.5s
function btnSay(b, back, html){ if (!b) return; bubSay(b, html); clearTimeout(b._back); b._back = setTimeout(() => bubSay(b, back), 2500); }
// every copy button copies as the vin does: its word, then the vin's copy symbol (CP); copied, the symbol shrinks away as a check draws itself in its place
// (the vin's css, .ok) and the word becomes "copied", fading in as the button slides to its new width; back after the invite code's 2.5s
const cpBtn = w => `<span class="cpw">${w}</span>${CP}`;
function cpSay(b, back){ if (!b) return; clearTimeout(b._back);
  const set = (on, txt) => { const w = b.querySelector('.cpw'); if (!w || w.textContent === txt) { b.classList.toggle('ok', on); return; }
    const still = SITE.cardanim === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const n = document.createElement('span'); n.className = 'cpw' + (still ? '' : ' bsay'); n.textContent = txt;
    if (still) { b.classList.toggle('ok', on); w.replaceWith(n); return; }
    // (the button's width at the new words, measured on a hidden copy first: growing, it widens before the longer words come in, so they never wrap
    // while it's still the shorter width; shrinking, the shorter words come in and it narrows to them, as before)
    // (a button whose width isn't its words' (a full-width one) keeps its width: the hidden copy at its present words is measured too, and when that isn't
    // the button's own width, only the words change)
    const w0 = b.getBoundingClientRect().width, gh = b.cloneNode(true); gh.style.cssText = 'position:absolute;visibility:hidden;width:auto;transition:none';
    b.parentNode.appendChild(gh); const wNow = gh.getBoundingClientRect().width; gh.querySelector('.cpw').textContent = txt; const w1 = gh.getBoundingClientRect().width; gh.remove();
    const swap = () => { b.classList.toggle('ok', on); const c = b.querySelector('.cpw'); if (c) c.replaceWith(n); };
    if (Math.abs(w1 - w0) < .5 || (!b.style.width && Math.abs(wNow - w0) > .5)) { swap(); return; }
    if (w1 < w0) swap();
    b.style.transition = 'none'; b.style.width = w0 + 'px'; b.offsetWidth; b.style.transition = 'width .25s var(--ease)'; b.style.width = w1 + 'px';
    clearTimeout(b._sayT); b._sayT = setTimeout(() => { if (w1 > w0) swap(); b.style.transition = ''; b.style.width = ''; }, 250); };
  set(true, 'copied'); b._back = setTimeout(() => set(false, back), 2500); }
// a phone's simpler exterior dots (the full set's dots were too small there): fifteen of the twenty three and the +, two
// rows of eight at about a computer's size. these eight step aside there (.cs.xs): each has a near neighbor that stays (pearl by white, gunmetal by charcoal, champagne
// and bronze by tan and brown, olive and dark green by green, teal and light blue by blue). one of them that's the car's own color still shows
const EXT_XS = new Set(['pearl', 'gunmetal', 'champagne', 'bronze', 'olive', 'dark green', 'teal', 'light blue']);
// (flag: "pts" or "cxx", a pill at the right of the name box that is switched on or off: on, it is drawn as it is on the card, in the color being named; flagOn: where it starts)
function pickHTML(id, label, list, cur, hint, pts, named, flag, flagOn, car){
  const c = hex6(cur), known = list.some(x => x[1] === c);
  return `<div class="pick${named ? ' named' : ''}" id="${id}" data-v="${c}" data-pts="${esc(pts || '')}" data-ptsx="${pts ? c : ''}" data-flag="${flag || ''}" data-flagon="${flag && flagOn ? '1' : ''}"${car ? ` data-car="${esc(car)}"` : ''}>
    <div class="pick-h">${label}${hint ? `<small>${hint}</small>` : ''}</div>
    <div class="cswatch">${list.map(([n, h]) => `<button type="button" class="cs ${c === h ? 'on' : ''}${list === EXT_COLORS && EXT_XS.has(n) ? ' xs' : ''}" data-c="${h}" style="background:${h};--em:${csEm(h)}" title="${n}" aria-label="${n}"></button>`).join('')}
      <button type="button" class="cs add ${c && !known ? 'on filled' : ''}" data-c="+" style="${c && !known ? 'background:' + c : ''}" aria-label="any color">${PLUS}</button></div>
    <div class="cust"${named ? '' : ' hidden'}><div class="custin"><div class="svpick"><div class="svbox"><i class="svdot"></i></div><div class="hue"><i class="huebar"></i></div></div>
      <div class="hexrow"><span>#</span><input class="hexin raw" maxlength="7" placeholder="hex, like 2f5ccb" autocomplete="off" autocapitalize="none" spellcheck="false" value="${c && !known ? c.slice(1) : ''}"><i class="hexsw" style="background:${c || 'transparent'}"></i></div>${pts !== undefined ? `
      <div class="ptsrow"><div class="ptsbox"><input class="ptsin" placeholder="search color or name your own" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="60" value="${esc(pts || '')}" aria-label="paint name">${flag ? `<button type="button" class="ptsp ptsflag" hidden aria-pressed="${!!flagOn}" aria-label="${esc(flag)}"${flagOn ? '' : ' data-sug="1"'}><b>${esc(flag)}</b></button>` : ''}</div><div class="ptswrap" hidden><div class="ptslist"></div></div></div>` : ''}</div></div>
  </div>`;
}
const ONE_LINE = matchMedia('(hover: hover) and (pointer: fine) and (min-width: 560px)');   // (the same test as the css that puts the name and hex on one line)
function bindPick(root, id){
  const el = root.querySelector('#' + id), add = el.querySelector('.cs.add'), cust = el.querySelector('.cust'), hin = el.querySelector('.hexin'), hsw = el.querySelector('.hexsw');
  const pin = el.querySelector('.ptsin'), plist = el.querySelector('.ptslist'), pwrap = el.querySelector('.ptswrap');
  if (pin && el.closest('.sheet') && ONE_LINE.matches) hin.placeholder = 'hex';   // (the small hex box beside the name, on a computer: its long hint doesn't fit)
  const pslide = show => ptsSlide(pwrap, pwrap.hidden ? 0 : pwrap.getBoundingClientRect().height, show);
  // the square and hue bar follow whatever color is picked (a grey keeps the last hue, so the bar doesn't jump to red)
  const svbox = el.querySelector('.svbox'), sdot = el.querySelector('.svdot'), hue = el.querySelector('.hue'), hbar = el.querySelector('.huebar');
  // (nothing picked yet: the handles wait on your own profile color, where the square opens (it used to open on full red); that isn't a pick, the hex box stays empty until the square is touched)
  const mine = ME && hex6(ME.color);
  let hsv = el.dataset.v ? hexHsv(el.dataset.v) : mine ? hexHsv(mine) : {h: 0, s: 1, v: 1};
  const paint = () => {
    const pure = hsvHex(hsv.h, 1, 1);
    // (where the handles sit is handed to the styles as fractions, --sx / --sy and --hy: a box that keeps its handles inside its own edges (--pad) places them itself)
    svbox.style.setProperty('--hue', pure); hbar.style.background = pure; hue.style.setProperty('--hy', 1 - hsv.h / 360);
    svbox.style.setProperty('--sx', hsv.s); svbox.style.setProperty('--sy', 1 - hsv.v); sdot.style.background = hsvHex(hsv.h, hsv.s, hsv.v);
  };
  paint();
  // naming: a name typed for any color is kept with the car when it is saved (the editor's save, a tap off the part, return); nothing to press. what return does: see nameable
  const nameable = () => {
    if (!pin) return false;
    const t = pin.value.trim().toLowerCase(), c = el.dataset.v || '', fromList = ((el._names || ptsAll()).find(p => p[0] === t) || [])[1] === c, done = !!t && el.dataset.pts === t && el.dataset.ptsx === c;
    return (t.length > 1 && !done && !!c) || (done && !fromList);   // (a name picked from the list is already as it is)
  };
  const named = () => flagPaint();
  const set = (c, fromList, src) => {
    el.dataset.v = c; el.classList.remove('bad');
    // a name stays when its color is changed by hand (the picker, the hex box): the name is then that color's, a correction of the list's hex. a dot picked
    // from the basic colors takes the name away (below)
    if (el.dataset.pts && el.dataset.ptsx !== c && !fromList) el.dataset.ptsx = c;
    if (fromList && pin) { pin.value = ''; el.dataset.pts = ''; el.dataset.flagon = ''; }   // (a name cleared by picking a dot takes its flag with it)
    el.querySelectorAll('.cs').forEach(b => b.classList.toggle('on', fromList ? b.dataset.c === c : b === add));
    add.style.background = fromList ? '' : c; if (fromList) add.style.removeProperty('--em'); else add.style.setProperty('--em', csEm(c)); add.classList.toggle('filled', !fromList);
    hsw.style.background = c; if (!fromList && (src === 'pick' || document.activeElement !== hin)) hin.value = c.slice(1);   // (a drag of the square or the hue writes its hex even while the hex box still has the cursor, after a paste)
    if (pin && !pin.value.trim() && el._relist) el._relist();   // (an empty name box: the names card shows no last search's names for a color made by hand)
    if (src !== 'pick') { const x = hexHsv(c); if (!x.s || !x.v) x.h = hsv.h; if (!x.v) x.s = hsv.s; hsv = x; paint(); }
    named();
  };
  el.querySelector('.cswatch').onclick = e => {
    const b = e.target.closest('.cs'); if (!b) return;
    // the custom color panel slides open and closed like the cards (when 'smooth card open' is on)
    // (a computer with room on the side: the vehicle card hands the panel to a card of its own beside it, el._slide)
    const h0 = cust.hidden ? 0 : cust.getBoundingClientRect().height, on = el._slide ? el._slide.on() : !cust.hidden, slide = show => el._slide ? el._slide(show) : ptsSlide(cust, h0, show);
    if (b.dataset.c === '+') { slide(!on); return; }
    if (on) slide(false);
    el.dataset.mine = ''; set(b.dataset.c, true);
  };
  // drag across the rainbow: left to right is hue, top to bottom is light to dark
  // once pressed, the handle follows the pointer wherever it goes, on the box or off it (held to the nearest edge or corner), until it's let go anywhere on the page:
  // the moves and the release are listened for on the whole window, not on the box (a browser that drops the box's hold on the pointer once it leaves would stop
  // following there, and letting go outside wouldn't count: the corners couldn't be reached)
  const drag = (box, fn) => {
    // (--pad: how far in from the box's edges the handle's middle stops, where the box keeps the whole handle inside itself; the pointer is read the same way, so the handle is always under it)
    const at = e => { const r = box.getBoundingClientRect(); if (!r.width || !r.height) return; const p = parseFloat(getComputedStyle(box).getPropertyValue('--pad')) || 0;
      fn(Math.max(0, Math.min(1, (e.clientX - r.left - p) / Math.max(1, r.width - 2 * p))), Math.max(0, Math.min(1, (e.clientY - r.top - p) / Math.max(1, r.height - 2 * p)))); };
    box.onpointerdown = e => {
      if (e.button) return;
      try { box.setPointerCapture(e.pointerId); } catch (x) {}
      const end = x => { removeEventListener('pointermove', at, true); removeEventListener('pointerup', end, true); removeEventListener('pointercancel', end, true); if (x && x.type === 'pointerup') at(x); };
      addEventListener('pointermove', at, true); addEventListener('pointerup', end, true); addEventListener('pointercancel', end, true);
      at(e); e.preventDefault();
    };
  };
  // (a color you made yourself, by dragging or by hex: marked, so return in the name box names it rather than swapping in a listed one's)
  drag(svbox, (x, y) => { hsv.s = x; hsv.v = 1 - y; paint(); el.dataset.mine = '1'; set(hsvHex(hsv.h, hsv.s, hsv.v), false, 'pick'); });
  drag(hue, (x, y) => { hsv.h = Math.min(359.9, (1 - y) * 360); paint(); el.dataset.mine = '1'; set(hsvHex(hsv.h, hsv.s, hsv.v), false, 'pick'); });
  hin.oninput = () => {
    // the box already shows its own #: a typed or pasted # (or spaces) is dropped from what's in it, cursor kept in place
    const v = hin.value, x = v.replace(/[#\s]/g, '').slice(0, 6);
    if (x !== v) { const at = hin.selectionStart ?? v.length, cut = v.slice(0, at).replace(/[#\s]/g, '').length; hin.value = x; try { hin.setSelectionRange(cut, cut); } catch (e) {} }
    const c = hex6('#' + x); if (c) { el.dataset.mine = '1'; set(c, false); }
  };
  if (pin) {
    const blk = n => !!(el._block && el._block(String(n || '').trim().toLowerCase()));   // (a name this picker won't take: el._block)
    // a name picked from the list after a color was made by hand (the picker, the hex box) names that color: the hand-made hex stays
    const choose = p => { if (blk(p[0])) return; if (el.dataset.mine === '1' && el.dataset.v) { pin.value = p[0]; el.dataset.pts = p[0]; el.dataset.ptsx = el.dataset.v; named(); pslide(false); return; }
      el.dataset.mine = ''; pin.value = p[0]; el.dataset.pts = p[0]; el.dataset.ptsx = p[1]; set(p[1], false); hin.value = p[1].slice(1); named(); pslide(false); if (p[2] && el._two) el._two(p[2]); progOn(p[3]); };
    // a paint of this car's make that comes from its program (paint to sample, ad personam...) switches the pill on, with the program's word
    const progOn = w => { if (!w || !el._flagBtns || !el._flagBtns.length || el.dataset.flagon === '1') return; const vn = document.getElementById('vn'), cn = el.dataset.car || (vn && vn.value); if (/^(manufaktur|designo)$/.test(w) && cn) w = progFor(cn, 'paint');
      for (const b of el._flagBtns) { b.innerHTML = '<b>' + esc(w) + '</b>'; b.setAttribute('aria-label', w); delete b.dataset.sug; } el.dataset.flagon = '1'; flagPaint(); if (el._flagChange) el._flagChange(); };
    // your own name for the color you've made: saved with the vehicle like any paint name
    const own = () => { const t = pin.value.trim().toLowerCase(); if (t.length < 2 || !el.dataset.v || blk(t)) return; el.dataset.pts = t; el.dataset.ptsx = el.dataset.v; named(); pslide(false); };
    // a row of the edit list: return keeps the color as it stands, with what's typed as its name when it's a name of the owner's own, and the row closes (el._row.save)
    const rowSave = () => { const t = pin.value.trim().toLowerCase(), c = el.dataset.v; if (!c) return; if (t.length > 1 && el.dataset.pts !== t) { el.dataset.pts = t; el.dataset.ptsx = c; }
      named(); pslide(false); el._row.save(); };
    const list = () => {
      // nothing is picked just by typing (even a full name: "willow green" is on the way to "willow green metallic"); tap a name or press enter
      const q = pin.value, m = ptsMatch(q, el.classList.contains('named') || !!el._list, el._names);
      if (el.dataset.pts && el.dataset.pts !== q.trim().toLowerCase()) el.dataset.pts = '';
      if (el._list && el._list(q, m)) { plist._m = m; if (!pwrap.hidden) pslide(false); named(); return; }   // (a computer with the named colors card beside it: the card is the list)
      const h0 = pwrap.hidden ? 0 : pwrap.getBoundingClientRect().height;
      plist.innerHTML = m.map((p, i) => blk(p[0]) ? `<button type="button" class="ptsopt pblk" data-i="${i}" disabled><i style="background:${ptsDot(p)}"></i><s>${esc(p[0])}</s><span class="pbw">blocked</span></button>` : `<button type="button" class="ptsopt" data-i="${i}"><i style="background:${ptsDot(p)}"></i>${esc(p[0])}</button>`).join('') || (q.trim().length > 1 ? '<p class="ptsnone">not on our list. you can still name it</p>' : '');
      plist._m = m; ptsSlide(pwrap, h0, !!plist.innerHTML); named();
    };
    pin.oninput = () => { const vn0 = document.getElementById('vn'), [w, rest] = progSplit(pin.value, el.dataset.car || (vn0 ? vn0.value : undefined));   // (a home page car's picker: its own car)
        // (a program's word typed before the name moves onto the pill and switches it on: the same as picking the name and pressing the pill)
      if (w && el._flagBtns && el._flagBtns.length) { pin.value = rest; for (const b of el._flagBtns) { b.innerHTML = '<b>' + esc(w) + '</b>'; b.setAttribute('aria-label', w); delete b.dataset.sug; } el.dataset.flagon = '1'; flagPaint(); if (el._flagChange) el._flagChange(); }
      list(); }; el._choose = choose; el._relist = list; pin.addEventListener('focus', () => { if (el._list && el._list.on()) list(); });   // (the box you're in is the one the named colors card follows)
    // return: names your own color with what's typed (even a name that's on the list: your hex stays). otherwise it picks the list's first match
    pin.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault();
      // (in a row: a color already picked under this name, or the owner's own color, is saved and the row closes; a name still being searched picks the list's first match first)
      if (el._row) { const t = pin.value.trim().toLowerCase(), c = el.dataset.v, m0 = plist._m && plist._m[0] && (!pwrap.hidden || (el._list && el._list.on())) ? plist._m[0] : null;
        if (c && ((t && el.dataset.pts === t) || el.dataset.mine === '1' || !m0)) rowSave(); else if (m0) choose(m0); return; }
      const m1 = plist._m && plist._m.find(p => !blk(p[0])); if (el.dataset.mine === '1' && nameable()) own(); else if (m1 && (!pwrap.hidden || (el._list && el._list.on()))) choose(m1); else if (nameable()) own(); } };
    plist.addEventListener('pointerdown', e => e.preventDefault());   // keep the cursor in the box while picking
    plist.onclick = e => { const b = e.target.closest('.ptsopt'); if (b && !b.disabled) choose(plist._m[+b.dataset.i]); };
    pin.onblur = () => setTimeout(() => pslide(false), 150);
  }
  const get = () => el.dataset.v || '';
  // a name typed but not set still counts when you save (as long as there's a color for it)
  get.pts = () => { const t = pin ? pin.value.trim().toLowerCase() : ''; return el.dataset.pts || (t.length > 1 && el.dataset.v ? t : ''); };
  // (emptied: no color, no name, the dots back)
  get.clear = () => { el.dataset.v = el.dataset.pts = el.dataset.ptsx = el.dataset.mine = el.dataset.flagon = ''; el.querySelectorAll('.cs').forEach(x => x.classList.remove('on'));
    add.style.background = ''; add.style.removeProperty('--em'); add.classList.remove('filled'); hin.value = ''; hsw.style.background = 'transparent'; if (pin) pin.value = '';
    if (el._slide && el._slide.on()) el._slide(false); named(); };
  get.named = () => named();
  // the flag: its pills (the name box's own, and the dots' name box under the interior's dots) are tracked here, not looked up in the page: the custom panel can be handed to a card of its own
  // a pill shows once its box holds a name (two letters or more) and there is a color for it. on, it wears the color being named with black or white words by how light it is (the card's rule),
  // (never the stripes' color); off, a plain pill with muted words
  el._flagBtns = [];
  get.flagOn = () => el.dataset.flagon === '1';
  function flagPaint(){
    const on = el.dataset.flagon === '1', c = (el._flagHex && el._flagHex()) || hex6(el.dataset.v), light = !!c && pillLight(c);
    for (const b of el._flagBtns) {
      const show = !!c && !!b._show(); b.hidden = !show; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
      if (on) { b.style.setProperty('--bgt', c); b.style.backgroundColor = 'var(--bgt)'; } else { b.style.removeProperty('--bgt'); b.style.backgroundColor = ''; } b.style.color = on ? (light ? '#000' : '#fff') : ''; b.classList.toggle('lt', on && !light);
    }
  }
  get.flagPaint = flagPaint;
  get.flagWord = () => { const b = el._flagBtns && el._flagBtns[0]; return (b && b.textContent.trim()) || el.dataset.flag || ''; };   // (the word on its pill: the program's)
  get.flagBtn = (b, show) => {
    b._show = show; el._flagBtns.push(b);
    if (el.id === 'pint') el._flagHex = () => cxxHexOf([...el.querySelectorAll('.ptsin')].map(x => x.value).find(x => x.trim()) || '', el.dataset.v);   // (the interior's pill wears the color the card's will: a two-tone name's second one)
    b.addEventListener('pointerdown', e => e.preventDefault());   // keep the cursor in the box
    b.onclick = () => { el.dataset.flagon = el.dataset.flagon === '1' ? '' : '1'; b.classList.add('tg'); clearTimeout(b._tg); b._tg = setTimeout(() => b.classList.remove('tg'), 270); flagPaint(); if (el._flagChange) el._flagChange(); };
  };
  { const fb = el.querySelector('.ptsflag'); if (fb && pin) get.flagBtn(fb, () => pin.value.trim().length > 1); }
  named();
  return get;
}
