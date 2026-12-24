#!/usr/bin/env node
// builds the files cloudflare runs from the readable source:
//
//   public/index.html  <-  app/index.html   the page's shell (head, body, the small scripts), with two marker lines
//   public/built/app-<hash>.css  <-  app/css/*.css  the styles, joined in name order; the shell's <!--@css--> line links the file
//   public/built/app-<hash>.js   <-  app/js/*.js    the app's script, joined in name order inside one function (so the files share
//                                           one scope: a name made in one file is there in every other one); the shell's <!--@js-->
//                                           line loads the file. the hash is of the file's own text: a file that changed has a new
//                                           name, so a browser keeps each one for good (public/_headers) and only fetches what changed
//   src/worker.js      <-  src/server/*.js  the server, joined in name order (the routes-* files are pieces of the one
//                                           function that answers /api/..., in the order the requests are checked)
//   public/<page>      <-  app/pages/<page> the pages served as they are (terms, privacy, manifest, robots.txt), and sw.js, whose
//                                           list of files to keep for offline gets the two built names (its /*@built*/ mark)
//
//   what goes in public/ has no notes in it: they're for whoever reads the source, and stay there (bareJs, below). src/worker.js, which no browser is sent, keeps them
//
//   the site's own name and contact are in site.json: the build puts {{name}} and {{contact}} into the shell and the pages,
//   and a constant SITE_ID (name, contact, house, lowercase, description: the home page's line for search engines) at the top of the app's script and of the server.
//
//   node tools/build.js           write the built files
//   node tools/build.js --with <folder>   build a second site on this source: the folder's own app/js, app/css, src/server and app/pages files join
//                                 the ones here (by name, in the same order; a page of the same name replaces this one's), its site.json is the
//                                 site's, and the built files go in the folder's own public/ and src/. files named *.private.* here are this
//                                 site's own and are left out of that build; site.json's "skip" there lists pages it doesn't want
//   node tools/build.js --check   write nothing; exit 1 if a built file isn't what the source builds (run before a commit)
//   node tools/build.js --copy    the build that makes the open-source copy: writes no "signin" into site.json (the copy's own first build writes its own)
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = path.join(__dirname, '..');
const check = process.argv.slice(2).includes('--check'), copyMode = process.argv.slice(2).includes('--copy');   // (--copy: the build that makes the open-source copy: site.json is left as it is)
const withAt = process.argv.indexOf('--with'), over = withAt > 0 ? path.resolve(process.argv[withAt + 1] || '') : null, out = over || root;   // (over: a second site's folder; out: where the built files go)
if (over && !fs.existsSync(path.join(over, 'site.json'))) { console.error('--with: no site.json in ' + over); process.exit(1); }
const fail = msg => { console.error(msg); process.exit(1); };

let runBy = '';   // (who runs the site: site.json's "operator")
let skip = [];   // (pages a second site doesn't want built: its site.json's "skip")
// the site's identity (site.json). strict on purpose: these go into pages and scripts as they are
const site = (() => {
  let s; try { s = JSON.parse(fs.readFileSync(path.join(out, 'site.json'), 'utf8')); } catch (e) { fail('site.json is missing or isn\'t valid json: ' + e.message); }
  const need = (k, re, what) => { if (typeof s[k] !== 'string' || !re.test(s[k])) fail(`site.json: "${k}" must be ${what}`); };
  // a site.json with no name yet (the open-source copy starts that way) is given one on its first build, two words around a dot, picked at random and written in,
  // as "signin" is below: a stand-in nobody has to be embarrassed by, until the site is given its own. the second word is never one that is a top-level domain (the list at
  // data.iana.org/TLD, read 2026-12-15), so the name can't be a real site's address by accident. --check and --copy write nothing and build with one fixed pair
  if (s.name === '') {
    // (no word has a g, j or q, letters that hang under the line; the words with a p, and "clay" with its y, are kept on purpose)
    const W = 'aura balm bark beam bear bell bird blue book bowl cake calm care clay cool date dawn dear deer door dove down duck dusk ease fair farm fawn fern fine fish foam fond free full hare heal herb hill hold home hush iris kind kite lake lamb lamp land lane leaf life like lime live loaf loft look love luck lush mild milk mind mist moon moss nest nice open pale palm path pear pine pink plum poem pond pool pure rain rest room root rose safe sand seal seed silk snow sofa soft soil star swan tree vine warm wave well wind wood wool'.split(' ');
    const TLD = 'blue book care cool date farm fish free land life like live love rest room safe silk star open pink'.split(' '), W2 = W.filter(w => !TLD.includes(w));   // (the twenty of these words that are top-level domains, by the list of 2026-12-16)
    if (check || copyMode) s.name = 'life.sand';
    else { const { randomInt } = require('crypto'), b = W2[randomInt(W2.length)]; let a; do a = W[randomInt(W.length)]; while (a === b); s.name = a + '.' + b;
      const f = path.join(out, 'site.json'), t = fs.readFileSync(f, 'utf8'), t2 = t.replace(/("name"\s*:\s*)""/, '$1' + JSON.stringify(s.name)); if (t2 === t) fail('site.json: "name" is empty and couldn\'t be filled in: give the site a name'); fs.writeFileSync(f, t2);
      console.log('site.json: "name" was empty, so this site is ' + s.name + ' until you give it a name of its own.'); }
  }
  need('name', /^[a-z0-9][a-z0-9 ._-]{0,29}$/, 'up to 30 lowercase letters, numbers, spaces, dots, dashes or underscores (lowercase always, whatever "lowercase" is set to)');   // (an underscore goes everywhere a dash does: page text, the wordmark, file names, json)
  need('contact', /^[a-z0-9._+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/i, 'an email address');
  if (typeof s.house !== 'boolean') fail('site.json: "house" must be true or false (the logo\'s house)');
  if (s.house && !/^[^.\s]+\.[^.\s]+$/.test(s.name)) fail('site.json: "house" can only be true when the name is two parts around one dot, like lebs.haus (the house is drawn over them): set "house" to false');
  if ('beta' in s && typeof s.beta !== 'boolean') fail('site.json: "beta" must be true or false (true: "beta" beside the logo on the search page; false, or left out: nothing there)');
  if ('lowercase' in s && typeof s.lowercase !== 'boolean') fail('site.json: "lowercase" must be true or false (true, or left out: everything shows in lowercase, as lebs.haus does; false: capitals as typed)');
  skip = Array.isArray(s.skip) ? s.skip.map(String) : [];
  // "operator": who runs this site, a person's or a business's name, 80 characters at most. the written pages say it where they have {{runby}}; left out, they say nothing there
  if ('operator' in s && (typeof s.operator !== 'string' || s.operator.length > 80)) fail('site.json: "operator" must be a name, 80 characters at most: who runs this site, as the privacy notice and terms say it');
  runBy = (s.operator || '').trim();
  if ('description' in s && (typeof s.description !== 'string' || s.description.length > 160)) fail('site.json: "description" must be words, 160 characters at most (the line a search engine shows under the home page)');
  // "source": the address of the code this site is built from (a repository's page). admin's settings then show this site's version beside a link to it, and, for a
  // github.com repository, the newest version there (src/server/16-routes-admin.js). left out or empty, admin shows neither
  if ('source' in s && !(typeof s.source === 'string' && (s.source === '' || (/^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+(\/[\w.~\/-]*)?$/i.test(s.source) && s.source.length <= 200)))) fail('site.json: "source" must be an https address, like "https://github.com/you/your-copy", or left empty');
  // "embed": other sites whose pages may show this one's in a frame, besides its own (the pages' frame-ancestors: src/server/20-headers.js). each a plain https address,
  // nothing after the name: no path, port or wildcard. left out, only the site's own pages may frame it
  if ('embed' in s && !(Array.isArray(s.embed) && s.embed.every(o => typeof o === 'string' && /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(o)))) fail('site.json: "embed" must be a list of https addresses with nothing after the name, like ["https://example.com"]: the other sites that may show this site\'s pages in a frame');
  // "signin": the words a password is stretched with before it is sent (with the username: pwX in app/js/08-locked-fields.js), so one name and password don't send the same
  // value to two sites built from this code. every saved password depends on it: it never changes, even when the site is renamed. a site.json without one gets its own,
  // made at random and written in, on its first build (--check and --copy write nothing: the page then uses its own address in its place)
  // "subdomains": a garage at its username's own address (name.example.com, the same page as example.com/@name). off unless it's here. "base": the site's own
  // domain, whose subdomains are the garages; "skip": subdomains that are something else of the site's own (other sites, other workers), never a garage, besides
  // the ones every site keeps (www, api, admin, mail, dev, staging, status, cdn, assets). it needs a wildcard dns record and route of its own: README.md
  if ('subdomains' in s) { const d = s.subdomains, ok = d && typeof d === 'object' && !Array.isArray(d) && typeof d.base === 'string' && /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d.base) && d.base.length <= 100
      && (!('skip' in d) || (Array.isArray(d.skip) && d.skip.length <= 50 && d.skip.every(x => typeof x === 'string' && /^[a-z0-9-]{1,63}$/.test(x))));
    if (!ok) fail('site.json: "subdomains" must be { "base": "example.com" } (the site\'s own domain, lowercase, no https:// or path), with "skip": a list of its other subdomains if it has any'); }
  if ('signin' in s && (typeof s.signin !== 'string' || !s.signin.trim() || s.signin.length > 100)) fail('site.json: "signin" must be words, 100 characters at most, and must never change once people have passwords');
  if (!('signin' in s) && !check && !copyMode) {
    s.signin = 'sign-in ' + require('crypto').randomBytes(12).toString('hex') + ':';
    const f = path.join(out, 'site.json'), t = fs.readFileSync(f, 'utf8').replace(/\s*}\s*$/, ''); fs.writeFileSync(f, t + ',\n  "signin": ' + JSON.stringify(s.signin) + '\n}\n');
    console.log('site.json: added "signin", this site\'s own words for stretching passwords. commit site.json with the built files, and never change it: every password depends on it.');
  }
  return { name: s.name, contact: s.contact, house: s.house, beta: s.beta === true, lowercase: s.lowercase !== false, description: s.description || '', signin: s.signin || '', ...(s.embed && s.embed.length ? { embed: s.embed } : {}), ...(s.source ? { source: s.source } : {}), ...(s.subdomains ? { subdomains: { base: s.subdomains.base, skip: s.subdomains.skip || [] } } : {}) };
})();
if ([...site.name].length > 12) console.warn('note: a name over 12 characters may not fit the wordmark on a small phone. look at the search page at 320px wide.');
const siteConst = 'const SITE_ID = ' + JSON.stringify(site) + ';   // (made by tools/build.js from site.json)\n';
const fill = t => t.replace(/\{\{(name|contact|case|frames|samesite|runby)\}\}/g, (m, k) => k === 'runby' ? (runBy ? 'it is run by ' + runBy.replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';') + '. ' : '') : k === 'case' ? (site.lowercase ? 'lowercase' : 'none') : k === 'frames' ? frames() : k === 'samesite' ? samesite() : site[k]);   // ({{case}}: the text-transform every page's words take, from "lowercase")
// ({{frames}}: the privacy page's words on who may show the site in a frame, from "embed")
// ({{samesite}}: how the sign-in cookie is marked, which "embed" changes: src/server/02-sessions-and-limits.js)
const samesite = () => ' and <code>SameSite=Lax</code>' + (site.embed ? ` (signed in inside a frame on ${site.embed.map(o => `<code>${o}</code>`).join(' or ')}, it is marked <code>SameSite=None</code> and <code>Partitioned</code> instead: a browser keeps that one for that site alone)` : '');
const frames = () => site.embed ? `the site can't be shown inside another site's frame, other than on ${site.embed.map(o => `<code>${o}</code>`).join(', ')} (pages are sent without <code>x-frame-options</code> for that: it can only say "this site")` : `the site can't be shown inside another site's frame (<code>x-frame-options: sameorigin</code> says the same)`;

const ls = (base, dir) => fs.existsSync(path.join(base, dir)) ? fs.readdirSync(path.join(base, dir)).filter(f => !f.startsWith('.')) : [];
// a folder's source files, as [name, where it is], in name order: this source's, and with --with the second site's own among them (and none of this site's *.private.* ones)
const srcs = dir => { const m = new Map();
  for (const f of ls(root, dir)) if (!over || !f.includes('.private.')) m.set(f, path.join(root, dir, f));
  if (over) for (const f of ls(over, dir)) { if (m.has(f) && dir !== 'app/pages') fail(dir + '/' + f + ' is in both folders: give the second site\'s file another name'); m.set(f, path.join(over, dir, f)); }
  return [...m].sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0); };
const files = dir => srcs(dir).map(x => x[0]);
const parts = (dir, ext) => srcs(dir).filter(x => x[0].endsWith(ext)).map(x => fs.readFileSync(x[1], 'utf8'));
// the g2 corners (corner-shape: squircle, where a browser draws it) on every rounded corner, but round ends kept round: every rule whose corner is 50%, or 99px and up, or half
// its own px height and up, and the pills and circles the styles can't tell (PILLS) get corner-shape: round, written after, at the same (zero) weight. made from the styles
// themselves, so a new rounded box is g2 without a list. a rule that sets its height and a radius of half of it or more is a pill by its own numbers (a 32px bubble with
// a 16px corner): it is kept round without being listed. the invite code's bubble was such a pill, not on the list, and was drawn as a squircle beside the email's round one
const PILLS = ['.huebar', '.grab', '.switch', '.switch i', '.x', '.gadd', '.dday', '.vdel', 'nav', '.dnav', '.bgopt', '.emrow .emb', '.icon'];
function g2(css) {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, ''), round = new Set(PILLS), boxy = [];
  for (const m of plain.matchAll(/([^{}]+)\{([^{}]*)\}/g)) { const r = (m[2].match(/border-radius:\s*([^;}]+)/) || [])[1]; if (!r) continue;
    const v = r.trim().split(/\s+/)[0], h = (m[2].match(/(?:^|[;\s])height:\s*([\d.]+)px/) || [])[1];   // (the rule's own height, where it sets one in px)
    if (v === '50%' || (/^\d+px$/.test(v) && parseInt(v) >= 99) || (h && /^[\d.]+px$/.test(v) && parseFloat(v) >= h / 2)) m[1].split(',').map(x => x.trim()).filter(Boolean).forEach(x => round.add(x));
    else if (/^[\d.]+px$/.test(v) && parseFloat(v) > 0) m[1].split(',').map(x => x.trim()).filter(Boolean).forEach(x => boxy.push(x)); }
  // a round thing given a box's corners somewhere (a chip beside a text box takes the box's 12px): there it is a box, so it takes the g2 curve again, and loses its corners in
  // "square" as a box does. found by the rule's last part naming a round thing's own class: `.arow:has(> .atw) > .chip` under `.chip`. such a rule goes after its pill's in the styles
  const lastOf = x => x.split(/[\s>+~]+/).pop(), own = [...round].filter(x => /^\.[\w-]+$/.test(x));
  const boxes = [...new Set(boxy)].filter(x => !round.has(x) && !/::?(before|after)\b/.test(x) && own.some(c => new RegExp('\\' + c + '(?![\\w-])').test(lastOf(x))));
  for (const x of [...round]) if (x.includes('::-') || x.startsWith('@')) round.delete(x);   // (a browser's own scrollbar parts: not boxes it shapes)
  for (const x of [...round]) if (!/::?(before|after)\b/.test(x) && !x.includes(':is(') && !x.includes(':not(')) { round.add(x + '::before'); round.add(x + '::after'); }   // (their own layers, a 5c's inherited corner, round with them: the search bar's press was g2)
  const pe = [...round].filter(x => /::?(before|after)\b/.test(x)), el = [...round].filter(x => !pe.includes(x));
  // the admin's other two corners: g1 (html.cg1: every corner plain round again) and square (html.csq: no radius on anything but the round things above and plates, with or
  // without corner-shape, so it is the same boxes g2 reshapes that lose their corners). a round thing's own ::before / ::after stays round with it
  const keep = el.concat(['.plate', '.plate *']).join(','), host = k => pe.map(x => (x.match(new RegExp('^(.*?)::?' + k + '$')) || [])[1]).filter(Boolean).concat(['.plate', '.plate *']).join(',');
  const box = boxes.length ? ':where(' + boxes.join(',') + ')' : '';
  const sq = (box ? 'html.csq ' + box + '{border-radius:0!important}\n' : '') + 'html.csq *:not(:where(' + keep + ')){border-radius:0!important}\nhtml.csq *:not(:where(' + host('before') + '))::before{border-radius:0!important}\nhtml.csq *:not(:where(' + host('after') + '))::after{border-radius:0!important}';
  return '\n/* (made by tools/build.js: see g2 there) */\n@supports (corner-shape: squircle){*,*::before,*::after{corner-shape:squircle}\n:where(' + el.join(',') + '){corner-shape:round}\n' + pe.map(x => x + '{corner-shape:round}').join('\n') + (box ? '\n' + box + '{corner-shape:squircle}' : '') + '\nhtml.cg1 *,html.cg1 *::before,html.cg1 *::after{corner-shape:round}}\n' + sq;
}
// what a browser is sent, without the notes: they were about two fifths of the page's compressed size. nothing else is changed: no name is shortened, no line joined to
// another. a script's are found by a parser (tools/acorn: this file alone uses it, and it's never sent or deployed), so a "//" inside a text, a template or a regex is never
// taken for one, and what's left has to read as the same code: the same words, with a line break wherever one parted two of them. a note that starts with ! (a license's) stays
const { parse } = require('./acorn/acorn.js');
function cut(s, notes) {   // (a note alone on its lines takes them with it, one at a line's end the spaces before it. one inside a line leaves a space, or the line break it held)
  let out = '', at = 0; const runs = [];
  for (const n of notes) { const p = runs[runs.length - 1]; if (p && !s.slice(p.end, n.start).trim()) p.end = n.end; else runs.push({ ...n }); }
  for (const { start, end } of runs) { const a = s.lastIndexOf('\n', start - 1) + 1, n = s.indexOf('\n', end), z = n < 0 ? s.length : n, last = !s.slice(end, z).trim();
    if (last && !s.slice(a, start).trim()) { out += s.slice(at, a); at = Math.min(z + 1, s.length); continue; }
    out += s.slice(at, start).replace(/[ \t]+$/, '') + (last ? '' : s.slice(start, end).includes('\n') ? '\n' : ' '); at = last ? z : end + /^[ \t]*/.exec(s.slice(end, z))[0].length; }
  return out + s.slice(at);
}
function bareJs(js, what) {
  const read = s => { const words = [], notes = []; parse(s, { ecmaVersion: 'latest', onToken: words, onComment: (block, text, start, end) => { if (text[0] !== '!') notes.push({ start, end }); } });
    return { notes, code: words.map((w, i) => (i && s.slice(words[i - 1].end, w.start).includes('\n') ? '\n' : ' ') + s.slice(w.start, w.end)).join('\0') }; };
  const was = read(js), out = cut(js, was.notes); if (read(out).code !== was.code) fail(what + ': taking the notes out changed the code'); return out;
}
function bareCss(css) { const notes = [...css.matchAll(/\/\*(?!!)[\s\S]*?\*\//g)].map(m => ({ start: m.index, end: m.index + m[0].length })), tight = notes.find(n => /\S/.test(css[n.start - 1] || ' ') && /\S/.test(css[n.end] || ' '));
  if (tight) fail('a note in the styles needs a space beside it (a space put in its place could part a selector): ' + css.slice(tight.start - 20, tight.end + 20)); return cut(css, notes); }
const bareHtml = (html, what) => html.replace(/(<script\b(?![^>]*\ssrc=)[^>]*>)([\s\S]*?)(<\/script>)|(<style\b[^>]*>)([\s\S]*?)(<\/style>)|<!--[\s\S]*?-->/g, (m, a, js, b, c, css, d) => a ? a + bareJs(js, what) + b : c ? c + bareCss(css) + d : '');
const bare = (f, t) => f.endsWith('.js') ? bareJs(t, f) : f.endsWith('.css') ? bareCss(t) : f.endsWith('.html') ? bareHtml(t, f) : t;
const named = (text, ext) => 'built/app-' + crypto.createHash('sha256').update(text).digest('hex').slice(0, 12) + ext;
const appCss = bareCss((c => c + g2(c))(parts('app/css', '.css').join(''))), appJs = bareJs("(function(){\n'use strict';\n" + [siteConst, ...parts('app/js', '.js')].join('') + "})();\n", 'app/js');
// the styles are served from /built/, so a picture named from there (url(plates/x.svg)) would be looked for under /built/ and not found: every url starts at the site's top
{ const rel = (appCss.replace(/\/\*[\s\S]*?\*\//g, '').match(/url\(\s*(?!['"]?(?:\/|data:|#|%23|https?:))[^)]*\)/g) || []); if (rel.length) fail('a css url() must start with / (the styles are served from /built/): ' + [...new Set(rel)].slice(0, 5).join(' ')); }
const cssAt = named(appCss, '.css'), jsAt = named(appJs, '.js');
function page() {
  const shell = fill(fs.readFileSync(over && fs.existsSync(path.join(over, 'app/index.html')) ? path.join(over, 'app/index.html') : path.join(root, 'app/index.html'), 'utf8')).split('\n');
  if (!shell.includes('<!--@css-->') || !shell.includes('<!--@js-->')) fail('app/index.html is missing a marker line');
  return shell.map(l => l === '<!--@css-->' ? `<link rel="stylesheet" href="/${cssAt}">` : l === '<!--@js-->' ? `<script src="/${jsAt}"></script>` : l).join('\n');
}
// the files of a folder share one scope once joined, and a second function with a name already taken would silently replace the first: stop the build on one
// (a declaration at the start of a line: the shared scope's own. a const or let named twice is already a syntax error, caught by the parse below)
function oneName(dir) {
  const seen = {};
  for (const [f, at0] of srcs(dir).filter(x => x[0].endsWith('.js'))) fs.readFileSync(at0, 'utf8').split('\n').forEach((l, i) => {
    const m = /^(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)/.exec(l); if (!m) return;
    const at = dir + '/' + f + ':' + (i + 1);
    if (seen[m[1]]) fail('two functions are named ' + m[1] + ' (' + seen[m[1]] + ' and ' + at + '): the later one would replace the first. rename one.');
    seen[m[1]] = at;
  });
}
oneName('app/js'); oneName('src/server');
// both joined scripts must at least parse (nothing is run; the server's one export line is left out, a function body can't hold it)
const parses = (js, what) => { try { new Function('return async () => {' + js.replace(/^export default \w+;$/m, '') + '\n}'); } catch (e) { fail('the joined ' + what + ' files don\'t parse: ' + e.message); } };
parses([siteConst, ...parts('app/js', '.js')].join(''), 'app/js'); parses([siteConst, ...parts('src/server', '.js')].join(''), 'src/server');
const want = { 'public/index.html': bareHtml(page(), 'app/index.html'), ['public/' + cssAt]: appCss, ['public/' + jsAt]: appJs, 'src/worker.js': [siteConst, ...parts('src/server', '.js')].join('') };
for (const [f, at0] of srcs('app/pages')) if (!skip.includes(f)) want['public/' + f] = bare(f, fill(fs.readFileSync(at0, 'utf8')).replace('/*@built*/', `, './${cssAt}', './${jsAt}'`));
let stale = 0;
// public/built holds the two files of this build and nothing else: an older build's are deleted (they'd be served, and copied into an export)
fs.mkdirSync(path.join(out, 'public/built'), { recursive: true });
for (const f of ls(out, 'public/built')) if (!want['public/built/' + f]) { if (check) { stale++; console.error('public/built/' + f + ' is from an older build. run: node tools/build.js'); } else { fs.unlinkSync(path.join(out, 'public/built', f)); console.log('removed public/built/' + f); } }
for (const [f, text] of Object.entries(want)) {
  const at = path.join(out, f), have = fs.existsSync(at) ? fs.readFileSync(at, 'utf8') : '';
  if (check) { if (have !== text) { stale++; console.error(f + ' is not what its source builds. if it was edited by hand, move that change into the source, then run: node tools/build.js'); } }
  else if (have !== text) { fs.writeFileSync(at, text); console.log('wrote ' + f + ' (' + text.length + ' characters)'); }
}
if (check) { if (stale) process.exit(1); console.log('every built file matches its source'); }
else console.log('built (' + Object.keys(want).length + ' files, ' + site.name + ')');
