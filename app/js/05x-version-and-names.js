const APP_VER = '3.353';
// the site's name, a letter at a time: a mark that belongs to the sign before it (U+FE0E, which asks for a sign's plain text drawing) stays with it, so the wordmark's own letters draw the sign as the rest of the page does
const NAME_CH = [...SITE_ID.name].reduce((a, c) => { if (/[\ufe00-\ufe0f]/.test(c) && a.length) a[a.length - 1] += c; else a.push(c); return a; }, []);
// what the page says when the server can't be reached: the site's own name, from site.json (SITE_ID is made by tools/build.js)
const NO_REACH = 'couldn’t reach ' + SITE_ID.name;
// the site's settings before the admin changes any (a new copy of the site): smooth card open on, shadows and the rest off,
// the light background #f6f5f3
const SITE_DEF = {shadows: false, bg: '#f6f5f3'};
// whole dollars, but anything under $1 shows its cents so a 1¢ item doesn't read as $0
// vehicle count line. @dude's is a one-off big lebowski joke, set here in code so nobody else can do it
// a site's own profiles, whose garage is just their color and says so instead of counting: none unless the site names some (SITE_OWN_PROFILES, in a file of its own before this one)
const SITE_PROFILES = typeof SITE_OWN_PROFILES !== 'undefined' ? SITE_OWN_PROFILES : [];
// garages whose open cards list only their items, no purchase row (@dude's, set here)
const NO_BUY = ['dude'];
const vehCount = (user, n) => SITE_PROFILES.includes(user) ? 'a ' + SITE_ID.name + ' color' : n + ' vehicle' + (n === 1 ? '' : 's') + (user === 'dude' && n === 1 ? ' (burned)' : '');
// the words waiting in a dealer's empty website and place boxes
const DEALER_HINT = {site: 'your website (example.com)', place: 'location (seattle)'};
// a car on a canadian plate (a province) is in kilometers and canadian dollars: its card says km for miles and CAD after its prices (capitals: the government's own
// code, as a plate's are). fmtP(c, ca): ca, the car is canadian
const fmtP = (c, ca) => (c > 0 && c < 100 ? '$0.' + String(c).padStart(2, '0') : fmt$0(c)) + (ca ? ' <span class="cad">CAD</span>' : '');   // (its own span: the page's lowercase leaves it as written)
