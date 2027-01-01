// the server's own tests: what other people can see, who can change what, invites, sign in, the admin's routes and code, locked fields, a dealer and back, the backup.
// they run the real worker on this computer (wrangler, local only) on an empty database of their own, made for the run and thrown away after:
//   node tools/test.js            (this site)
//   node tools/test.js <dir>      (another copy of the app, in that folder)
// it needs node 22.12 or newer (wrangler 4 doesn't start on an older one) and npx (wrangler is fetched by npx the first time). nothing it does reaches cloudflare.
// exit 0: every check passed. exit 1: one or more failed (each is listed). a test that fails says what it expected and what came back.
'use strict';
const { spawn, execFileSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), zlib = require('zlib');

{ const [a, b] = process.versions.node.split('.').map(Number); if (a < 22 || (a === 22 && b < 12)) { console.log('the tests need node 22.12 or newer (wrangler 4 doesn’t start on an older one). this is node ' + process.versions.node + '.'); process.exit(1); } }
const DIR = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const PORT = 8790 + Math.floor(Math.random() * 100), BASE = `http://localhost:${PORT}`;
const STATE = fs.mkdtempSync(path.join(os.tmpdir(), 'site-test-'));
const ADMIN_CODE = crypto.randomBytes(16).toString('hex'), ADMIN_HASH = crypto.createHash('sha256').update(ADMIN_CODE).digest('hex');
const sleep = ms => new Promise(r => setTimeout(r, ms));
// (what this copy's server code says about itself: its body cap, and whether passwords come stretched (px) or as themselves, as older copies take them)
const SRC = fs.readFileSync(path.join(DIR, 'src/worker.js'), 'utf8');   // (the built server: a second site's is this source with its own files laid over)
const BODY_MAX = Number(([...SRC.matchAll(/^(?:let |const )?BODY_MAX = ([\d.e]+)/gm)].pop() || [])[1]) || 0,   // (the last one set: a second site may raise it)
  PX = /pxIn\(body\.px\)/.test(SRC), CODED = /adminCodeNo/.test(SRC);   // (CODED: this copy asks the admin code again for sign-in links, resets and deletes)

// ---------- the worker ----------
let wr = null, TEST_CONF = null;
async function start(){
  // (a copy set up without the backups' bucket is still tested with one, kept on this computer like the rest: the settings are read into a file of the run's own, the bucket added)
  let conf = [];
  try { const w = fs.readFileSync(path.join(DIR, 'wrangler.jsonc'), 'utf8');
    if (!/"r2_buckets"/.test(w) && /\n  "triggers"/.test(w)) { TEST_CONF = path.join(DIR, '.test-wrangler-' + PORT + '.jsonc'); fs.writeFileSync(TEST_CONF, w.replace(/\n  "triggers"/, '\n  "r2_buckets": [{ "binding": "BACKUPS", "bucket_name": "test-backups" }],\n  "triggers"')); conf = ['-c', TEST_CONF]; } } catch (e) {}
  wr = spawn('npx', ['--yes', 'wrangler@4', 'dev', ...conf, '--local', '--port', String(PORT), '--inspector-port', String(PORT + 1000), '--persist-to', STATE, '--var', 'ADMIN_CODE_SHA256:' + ADMIN_HASH, '--show-interactive-dev-session=false', '--test-scheduled'],   // (--test-scheduled: the nightly job can be run from here, at /__scheduled)
    { cwd: DIR, stdio: ['ignore', 'pipe', 'pipe'], env: Object.assign({}, process.env, { WRANGLER_SEND_METRICS: 'false' }), detached: true });
  let log = ''; wr.stdout.on('data', d => { log += d; }); wr.stderr.on('data', d => { log += d; });
  for (let i = 0; i < 120; i++) { await sleep(500); try { if ((await fetch(BASE + '/api/me')).ok) return; } catch (e) {} if (wr.exitCode != null) break; }
  throw new Error('the worker didn’t start:\n' + log.slice(-2000));
}
function stop(){ if (wr && wr.exitCode == null) { try { process.kill(-wr.pid, 'SIGTERM'); } catch (e) {} } }
process.on('exit', () => { stop(); try { fs.rmSync(STATE, { recursive: true, force: true }); } catch (e) {} if (TEST_CONF) { try { fs.rmSync(TEST_CONF, { force: true }); } catch (e) {} } });
process.on('SIGINT', () => process.exit(130));

// ---------- a person: a cookie jar and the site's own way of sending a password ----------
// (the words a password is stretched with, found as the page finds them: the built page's own SITE_ID (made from this copy's site.json), its "signin", or where it has none
// yet, the address's name and " sign-in:", which here is localhost's: pwX in app/js/08-locked-fields.js)
const SIGNIN = (() => { const dir = path.join(DIR, 'public/built'), f = fs.existsSync(dir) && fs.readdirSync(dir).find(n => /^app-[0-9a-f]+\.js$/.test(n));
  const js = f ? fs.readFileSync(path.join(dir, f), 'utf8') : '', at = js.indexOf('SITE_ID = {'); let id = null;
  if (at >= 0) for (let end = js.indexOf('}', at); end > 0 && !id; end = js.indexOf('}', end + 1)) { try { id = JSON.parse(js.slice(at + 10, end + 1)); } catch (e) {} }
  if (!id) { console.log('the tests read the sign-in words from the built page, and found no SITE_ID in ' + (f ? path.join(dir, f) : dir) + ': build first (node tools/build.js)'); process.exit(1); }
  return id.signin || 'localhost sign-in:'; })();
const pwX = (pw, name) => crypto.pbkdf2Sync(Buffer.from(String(pw).normalize('NFKC')), Buffer.from(SIGNIN + String(name).trim().toLowerCase()), 600000, 32, 'sha256').toString('hex');
class Person {
  constructor(label, ip){ this.label = label; this.ip = ip; this.jar = new Map(); }
  async call(p, body, opt = {}){
    for (let tries = 0; ; tries++) {
      const h = { 'cf-connecting-ip': this.ip };
      if (this.jar.size) h.cookie = [...this.jar].map(([k, v]) => k + '=' + v).join('; ');
      if (body !== undefined) { h['content-type'] = 'application/json'; h.origin = opt.origin || BASE; }
      Object.assign(h, opt.headers || {});   // (a header the page adds itself: x-framed)
      const r = await fetch(BASE + '/api/' + p, { method: body !== undefined ? 'POST' : 'GET', headers: h, body: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined, redirect: 'manual' });
      this.setCookies = r.headers.getSetCookie ? r.headers.getSetCookie() : [];   // (the last answer's own lines, for the checks on how the cookie is marked)
      for (const c of this.setCookies) { const [kv] = c.split(';'), i = kv.indexOf('='), k = kv.slice(0, i), v = kv.slice(i + 1); if (!v || /max-age=0/i.test(c)) this.jar.delete(k); else this.jar.set(k, v); }
      let j = null; try { j = await r.json(); } catch (e) { j = {}; }
      j.status = r.status;
      // (the site's pace limits: a check that isn't about them waits the gap out and sends again)
      if (r.status === 429 && !opt.raw && tries < 6 && /slow down|give it a moment|per second/.test(j.error || '')) { await sleep(2100); continue; }
      return j;
    }
  }
  async signup(username, password, code){ const j = await this.call('signup', Object.assign({ username, code }, PX ? { px: pwX(password, username) } : { password })); this.name = username; this.pw = password; return j; }
  async login(username, password, opt){ return this.call('login', PX ? { username, px: pwX(password, username) } : { username, password }, opt); }
}

// ---------- checks ----------
const fails = [], skipped = []; let passed = 0, group = '';
function ok(cond, what, got){ if (cond) passed++; else fails.push(`${group}: ${what}` + (got !== undefined ? `\n      got: ${JSON.stringify(got).slice(0, 300)}` : '')); }
const LOCKED = ['vin', 'title', 'reg_expires', 'sold_for', 'sec'];
const keysDeep = o => { const out = new Set(); const walk = x => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') for (const k in x) { out.add(k); walk(x[k]); } }; walk(o); return out; };
const car = (v, name) => (v || []).find(x => x.name === name);

// ---------- the tools themselves ----------
// nothing else runs the scripts in tools/ (the backup's key, opening and restore, the installers): one that doesn't parse would only be found on the day it is needed
function toolsCheck(){
  group = 'the tools';
  const walk = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]) : [];
  const files = walk(path.join(DIR, 'tools')), rel = f => path.relative(DIR, f);
  const run = (cmd, args) => { try { execFileSync(cmd, args, { stdio: ['ignore', 'ignore', 'pipe'] }); return ''; } catch (e) { return e.code === 'ENOENT' ? null : String(e.stderr || e.message).trim().split('\n').slice(0, 5).join(' / ') || 'failed'; } };
  for (const f of files.filter(f => f.endsWith('.js'))) { const err = run(process.execPath, ['--check', f]); ok(!err, rel(f) + ' parses', err); }
  for (const f of files.filter(f => f.endsWith('.sh'))) { const err = run('bash', ['-n', f]); if (err === null) skipped.push(rel(f) + ': no bash here to parse it'); else ok(!err, rel(f) + ' parses', err); }
  // (no powershell is assumed here. what can be read without one: a here-string joined to the next ("@ + @') leaves out its own last line break, so the two only land on
  //  separate lines of the file they make when the first ends with an empty line)
  for (const f of files.filter(f => f.endsWith('.ps1'))) { const t = fs.readFileSync(f, 'utf8'), m = /[^\r\n]\r?\n["']@[ \t]*\+[ \t]*@["']/.exec(t);
    ok(!m, rel(f) + ': two here-strings joined into one file each end with a line break', m && t.slice(Math.max(0, m.index - 60), m.index + 12)); }
}

// ---------- a backup made while rows change: the built server's own makeBackup, on a stand-in database, no worker ----------
// the tables are read one after another: a car and its items deleted between the items' read and the cars' left the items in the file without their car,
// and a person deleted before the people's read left their cars. the stand-in runs a change once a table's last page has been read
async function backupCheck(){
  group = 'a backup while rows change';
  const f = path.join(STATE, 'server-copy.mjs'); fs.writeFileSync(f, SRC + '\nexport { makeBackup };\n');
  let mk = null; try { mk = (await import(require('url').pathToFileURL(f).href)).makeBackup; } catch (e) { ok(false, 'the built server loads in node', e.message); return; }
  const tables = () => { const T = { users: [['id', 'username', 'pw_hash', 'pw_salt'], [1, 'ana', 'h', 's'], [2, 'ben', 'h', 's']], vehicles: [['id', 'user_id', 'name'], ['va', 1, 'car a'], ['vb', 1, 'car b'], ['vc', 2, 'car c']],
      items: [['id', 'vehicle_id', 'user_id', 'name'], ...Array.from({ length: 999 }, (_, k) => ['ia' + k, 'va', 1, 'part ' + k]), ['ib', 'vb', 1, 'wipers'], ['ic', 'vc', 2, 'tires']],
      feedback: [['id', 'user_id', 'msg'], [1, 2, 'hello']], settings: [['k', 'v'], ['a', 'b']] };
    return Object.fromEntries(Object.entries(T).map(([t, [cols, ...rows]]) => [t, { cols, rows: rows.map((r, i) => ({ rowid: i + 1, r })) }])); };   // (a row keeps its rowid when others go)
  const stand = (T, after) => ({ prepare: sql => ({ a: [], bind(...a) { this.a = a; return this; },
    async all() { if (/sqlite_master/.test(sql)) return { results: Object.keys(T).sort().map(name => ({ name })) }; const t = /PRAGMA table_info\("(\w+)"\)/.exec(sql); return { results: t ? T[t[1]].cols.map(name => ({ name })) : [] }; },
    async raw() { const t = /FROM "(\w+)"/.exec(sql)[1], cols = /SELECT rowid, (.*) FROM/.exec(sql)[1].split(', ').map(c => c.replace(/"/g, ''));
      const page = T[t].rows.filter(x => x.rowid > this.a[0]).slice(0, 5000).map(x => [x.rowid, ...cols.map(c => x.r[T[t].cols.indexOf(c)])]);
      if (page.length < 5000 && after[t]) { const go = after[t]; delete after[t]; go(T); } return page; } }) });
  const gone = (T, t, test) => { T[t].rows = T[t].rows.filter(x => !test(x.r)); };
  const back = async (T, after) => { const b = JSON.parse(zlib.gunzipSync(Buffer.from(await mk(stand(T, after)))).toString()), rows = t => (b.tables[t] || { rows: [] }).rows; return { b, rows }; };
  let x = await back(tables(), {});
  ok(x.rows('items').length === 1001 && x.rows('vehicles').length === 3 && !x.b.trimmed && !x.b.tables.users.columns.includes('pw_hash'), 'nothing changing: every row, no passwords, nothing trimmed', x.b.trimmed);
  x = await back(tables(), { items: T => { gone(T, 'items', r => r[1] === 'va'); gone(T, 'vehicles', r => r[0] === 'va'); } });
  const cars = new Map(x.rows('vehicles').map(r => [r[0], r[1]]));
  ok(x.rows('items').every(r => cars.get(r[1]) === r[2]) && x.rows('items').length === 2 && x.b.trimmed && x.b.trimmed.items === 999, 'a car and its items deleted between the two reads: none of its items left without it', x.b.trimmed);
  x = await back(tables(), { vehicles: T => { gone(T, 'items', r => r[2] === 2); gone(T, 'vehicles', r => r[1] === 2); gone(T, 'feedback', r => r[1] === 2); gone(T, 'users', r => r[0] === 2); } });
  ok(!x.rows('vehicles').some(r => r[1] === 2) && !x.rows('items').some(r => r[2] === 2) && !x.rows('feedback').length && x.rows('users').length === 1, 'a person deleted before the people were read: nothing of theirs left', x.b.trimmed);
}

// ---------- the page's own code, outside a browser: the built app script in node's vm, with stand-ins for what a browser gives it ----------
// what was only ever checked in a browser by hand: the csv a garage downloads and reads back, and the changes waiting to be sent (each kept in its own entry,
// moved out of an older version's list, held in the page while storage refuses them). the script runs as it is built, its last call (boot: drawing the page and asking
// the server) left out and a line put in its place that hands the checked functions out. nothing it starts later runs: its timers never fire and a fetch never answers.
// a storage of its own stands in for the browser's (pageStore), and a second load on the same storage is a page opened again after the first one was closed
function pageStore(){
  const m = new Map(), s = { refuse: null,   // (the writes refused, as a full storage refuses them: a key prefix, or a test of the key)
    getItem: k => m.has(String(k)) ? m.get(String(k)) : null, removeItem: k => { m.delete(String(k)); }, key: i => [...m.keys()][i] ?? null, clear: () => m.clear(), get length(){ return m.size; },
    setItem(k, v){ if (s.refuse && (typeof s.refuse === 'function' ? s.refuse(String(k)) : String(k).startsWith(s.refuse))) { const e = new Error('the storage is full'); e.name = 'QuotaExceededError'; throw e; } m.set(String(k), String(v)); } };
  return s;
}
function pageLoad(storage, opt = {}){
  const dir = path.join(DIR, 'public/built'), f = fs.existsSync(dir) && fs.readdirSync(dir).find(n => /^app-[0-9a-f]+\.js$/.test(n));
  if (!f) throw new Error('no built page in ' + dir + ': build first (node tools/build.js)');
  let js = fs.readFileSync(path.join(dir, f), 'utf8'); const at = js.lastIndexOf('\nboot();');
  if (at < 0) throw new Error('the built page doesn’t end by calling boot()');
  const hand = ['freshBusy', 'pillLight', 'engSteps', 'trnSteps', 'csvGarage', 'garageCsv', 'garageVs', 'garageLocked', 'csvFit', 'CSV_BYTES', 'CSV_DEALER', 'vPushAll', 'vOps', 'vDone', 'vClear', 'saveNow', 'OPS_MEM', 'OPS_PRE', 'KEY', 'SITE_ID', 'plateTop', 'plateNum', 'plateCls', 'PLATE_STYLES_ALL', 'OPT_IN', 'allPlates', 'plateOn', 'plateKey', 'STATES', 'PROV', 'styleFor', 'normVeh', 'REG_CHIP', 'regChip', 'sugOf', 'ptsAll', 'ptsMatch', 'MAKE_PTS', 'PROG_WORDS', 'progFor', 'progSplit', 'intAll', 'wheelPts', 'makeOwn', 'csvFields', 'EXT_COLORS', 'INT_COLORS', 'WHEEL_PTS', 'PTS', 'nameHex', 'xHex', 'paintLine', 'unitOf', 'unitFit', 'unitEg', 'vehCard', 'openVeh', 'paintTwo', 'agCands', 'agText', 'agKey', 'agColorKey', 'agVinOf', 'agChip', 'agNext', 'csvLinks', 'csvOrder', 'applyLocal', 'garageOrder', 'sortVeh', 'saveOrder', 'unitPlace', 'csvView', 'isCA', 'userGet', 'uCache', 'U_AGAIN', 'U_SPREAD', 'openUser', 'csvTpl', 'tagMoves', 'vChanged', 'CRY', 'toggleSort', 'sortShut', 'dragMode', 'eggRoofs', 'H_WALLS', 'privHint', 'setMe', 'eggHousePool', 'eggHueGap', 'cdist', 'houseSVG', 'allIn'];   // (each by typeof: one an older copy lacks is missing, not an error)
  js = js.slice(0, at) + '\nglobalThis.__t = { ' + hand.map(n => `${n}: typeof ${n} === 'undefined' ? undefined : ${n}`).join(', ') + ', S: () => S, site: s => { SITE = s; }, egg: k => { houseKeep = k; } };' + js.slice(at + '\nboot();'.length);
  // (lower: the page as a site that lowercases (true) or keeps capitals (false), whatever this copy's own site.json says; left out, as this copy is built. it only
  // ever turned lowercase off, so on a copy that keeps capitals the checks of lowercasing failed)
  if (opt.lower !== undefined) { const at2 = js.indexOf('SITE_ID = {'), m = at2 < 0 ? null : /"lowercase":(true|false)/.exec(js.slice(at2));
    if (!m) throw new Error('the built page’s SITE_ID has no "lowercase"'); js = js.slice(0, at2 + m.index) + '"lowercase":' + !!opt.lower + js.slice(at2 + m.index + m[0].length); }
  const el = () => ({ style: new Proxy({ setProperty(){}, removeProperty(){}, getPropertyValue: () => '' }, { get: (t, k) => k in t ? t[k] : '', set: () => true }), dataset: {}, children: [],
    classList: { add(){}, remove(){}, toggle(){}, contains: () => false }, setAttribute(){}, getAttribute: () => null, removeAttribute(){}, appendChild: x => x, append(){}, prepend(){}, remove(){}, focus(){}, insertAdjacentHTML(){}, insertBefore: x => x, replaceWith(){}, scrollIntoView(){}, hasAttribute: () => false, matches: () => false, cloneNode: () => el(),
    addEventListener(){}, removeEventListener(){}, querySelector: () => null, querySelectorAll: () => [], closest: () => null, getBoundingClientRect: () => ({ top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }) });
  const ids = new Map(), doc = Object.assign(el(), { documentElement: el(), body: el(), head: el(), readyState: 'complete', visibilityState: 'visible', cookie: '', createElement: el, createElementNS: el, createTextNode: el,
    querySelector: q => /^#[\w-]+$/.test(q) ? (ids.get(q) || ids.set(q, el()).get(q)) : null, getElementById: id => doc.querySelector('#' + id) });   // (the page's own named parts are there; anything else isn't)
  const never = () => 0, g = { console, Promise, URL, URLSearchParams, TextEncoder, TextDecoder, Blob, structuredClone, queueMicrotask, crypto: globalThis.crypto, performance,
    setTimeout: never, setInterval: never, requestAnimationFrame: never, clearTimeout(){}, clearInterval(){}, cancelAnimationFrame(){}, fetch: () => new Promise(() => {}),
    document: doc, localStorage: storage, sessionStorage: pageStore(), navigator: { userAgent: 'node', language: 'en-US', onLine: false, maxTouchPoints: 0 },
    location: { protocol: 'https:', host: 'localhost', hostname: 'localhost', origin: 'https://localhost', pathname: '/', search: '', hash: '', href: 'https://localhost/' },
    history: { replaceState(){}, pushState(){} }, matchMedia: () => ({ matches: false, addEventListener(){}, addListener(){} }), getComputedStyle: () => ({ getPropertyValue: () => '' }), CSS: { supports: () => false, escape: x => String(x) },
    addEventListener(){}, removeEventListener(){}, innerWidth: 1280, innerHeight: 900, devicePixelRatio: 1, scrollTo(){},
    ResizeObserver: class { observe(){} disconnect(){} }, MutationObserver: class { observe(){} disconnect(){} }, IntersectionObserver: class { observe(){} disconnect(){} } };
  Object.assign(g, opt.g || {});   // (a check's own stand-ins: a fetch that answers, timers it fires itself)
  g.window = g.self = g.top = g.parent = g;
  require('vm').runInNewContext(js, g, { filename: f });
  return g.__t;
}
function pageCheck(){
  group = 'the page loads outside a browser';
  let t; try { t = pageLoad(pageStore(), { lower: true }); } catch (e) { ok(false, 'the built page’s script runs with stand-ins for a browser', e && e.stack && e.stack.split('\n').slice(0, 3).join(' / ')); return; }
  const missing = Object.entries(t).filter(([, v]) => v === undefined).map(([n]) => n);
  ok(!missing.length, 'the built page’s script runs with stand-ins for a browser, and has every function these checks call', missing);
  if (missing.length) return;

  group = 'the page: the csv';
  const read = text => { const g = t.csvGarage(text) || { cars: [], lost: [], bad: [], unread: [] }; return { cars: g.cars.map(c => [c.f.name, c.items.map(i => [i.name, i.date, i.price])]), lost: g.lost || [], bad: g.bad, unread: g.unread }; };
  const names = x => x.cars.map(c => [c[0], c[1].map(i => i[0])]), same = (a, b) => JSON.stringify(a) === JSON.stringify(b), rows = csv => csv.replace(/^﻿/, '').split('\r\n').filter(Boolean);
  const tpl = t.garageCsv([]);
  ok(tpl.startsWith('﻿vehicle,item,bought,price,status,'), 'the template’s columns start vehicle, item, bought, price, status', tpl.slice(0, 50));
  const file = t.garageCsv([{ name: '1990 honda civic', bought: '2020-05-01', price: 9000, items: [{ name: 'tires', date: '2024-01-02', price: 100 }, { name: 'oil, synthetic', date: '', price: 20 }, { name: 'wipers "pair"', date: '', price: null }] },
    { name: '2019 porsche 911 gt3', items: [{ name: 'track tires', date: '2023-06-07', price: 1500 }] }, { name: 'empty one', items: [] }]);
  ok(rows(file).length === 1 + 7 && !/\r\n\r\n/.test(file), 'a row for each vehicle and each item, and no blank rows', rows(file).length);
  ok(rows(file)[2].startsWith('1990 honda civic,tires,2024-01-02,100,'), 'an item’s row: its vehicle, then its own name, date and price', rows(file)[2]);
  let x = read(file);
  ok(same(x.cars, [['1990 honda civic', [['tires', '2024-01-02', 100], ['oil, synthetic', null, 20], ['wipers "pair"', null, null]]], ['2019 porsche 911 gt3', [['track tires', '2023-06-07', 1500]]], ['empty one', []]]), 'read back: the same vehicles and items, dates and prices, in order', x.cars);
  for (const st of ['owned', 'sold', 'pending']) { x = read(tpl + 'ford,,,,' + st + '\nbmw,,,,\n'); ok(same(names(x), [['ford', []], ['bmw', []]]), `the template filled in, "${st}" on one row and no status on the next: two vehicles`, names(x)); }
  x = read(tpl + 'ford\n\nbmw\naudi\n'); ok(same(names(x), [['ford', []], ['bmw', []], ['audi', []]]), 'names alone, blank rows or not: a vehicle each', names(x));
  x = read(tpl + 'ford\n,brake pads\n,rotors\nbmw\n,mats\n'); ok(same(names(x), [['ford', ['brake pads', 'rotors']], ['bmw', ['mats']]]), 'an item with its vehicle cell left empty: the vehicle above it', names(x));
  x = read(tpl + 'ford,brake pads\nbmw,mats\nford\nbmw\n'); ok(same(names(x), [['ford', ['brake pads']], ['bmw', ['mats']]]), 'sorted so an item comes before its vehicle: still on it', names(x));
  x = read(tpl + 'ford\nford,a\nford\nford,b\n'); ok(same(names(x), [['ford', ['a']], ['ford', ['b']]]), 'two vehicles of one name: each item on the nearest one above it', names(x));
  x = read(tpl + ',first\nford\naudi,part\n'); ok(same(names(x), [['ford', []]]) && same(x.lost, [2, 4]), 'items whose vehicle isn’t in the file: left out, their rows named', x);
  x = read(tpl + 'ford,,2024-02-30,,owned\nford,pads,2023-02-29,5,\nford,rotors,2024-02-29,9,\n'); ok(same(x.bad, [2, 3]) && x.cars[0]?.[1]?.[1]?.[1] === '2024-02-29', 'dates that aren’t days, a vehicle’s and an item’s: their rows named in order', x.bad);
  // a price is read only as a dollar price is written. anything else with a number in it is left empty and its row named, never guessed at
  { const P = v => { const g = t.csvGarage(tpl + `ford,,,"${v}",owned\n`); return [g.cars[0].f.price === undefined ? null : g.cars[0].f.price, g.unpriced.length]; };
    const good = [['45000', 45000], ['$45,000', 45000], ['$ 45,000.50', 45000.5], ['45,000 $', 45000], ['1,234,567', 1234567], ['45 000', 45000], ['45\u202f000', 45000], ['12 500.00', 12500], ['1234.567', 1234.567], ['45,000.000', 45000], ['0', 0], ['999999999', 999999999]];
    const bad = ['12 500,00 $', '45 000,00', '45.000,00', '45.000', '1.234.567', '12,50', '1,2345', '0,500', '45k', '$45,000 USD', 'CAD 45,000', 'US$45,000', '(500)', '-500', '~45000', '1000000000'];
    let w = good.filter(([v, n]) => !same(P(v), [n, 0])).map(([v]) => [v, P(v)]); ok(!w.length, 'prices written as dollars are, a $ in front or behind, commas or spaces between threes, cents or not: read as they are', w);
    w = bad.filter(v => !same(P(v), [null, 1])).map(v => [v, P(v)]); ok(!w.length, 'a price written another way ("12 500,00 $", "45.000", "45k", "CAD 45,000", ten digits): left empty and its row named, never turned into another number', w);
    w = ['', 'n/a', 'tbd', '$ -', '-'].filter(v => !same(P(v), [null, 0])).map(v => [v, P(v)]); ok(!w.length, 'a price cell with no number in it: empty, and nothing said', w);
    const g = t.csvGarage('vehicle,item,bought,price,status,sold on,sold for\nford,,,"45.000",sold,2024-05-01,"50 000,00"\nford,tires,,"1.200",\nbmw,,,"$9,000",sold,2024-05-01,12k\nbmw,mats,,40,\n'), [a, b] = g.cars;
    ok(same(g.unpriced, [2, 3, 4]) && a.f.price === undefined && a.sc.sold_for === undefined && a.items[0].price === null && b.f.price === 9000 && b.sc.sold_for === undefined && b.items[0].price === 40, 'a vehicle’s price, its sold price and an item’s: each row named once, in order, and the prices beside them kept', [g.unpriced, a.f, a.sc, a.items, b.f, b.sc, b.items]); }
  x = read(t.garageCsv([{ name: 'c'.repeat(120), items: [{ name: 'p'.repeat(130), date: '', price: 1 }, { name: 'q'.repeat(200), date: '', price: 2 }] }]));
  ok(x.cars.length === 1 && x.cars[0][0].length === 80 && same(x.cars[0][1].map(i => i[0].length), [130, 200]), 'items of 130 and 200 characters kept whole, a vehicle’s name cut at 80 and its items still on it', x.cars.map(c => [c[0].length, c[1].map(i => i[0].length)]));
  x = read(t.garageCsv([{ name: '=cmd', items: [{ name: '+sum', date: '', price: 1 }] }]));
  ok(file.indexOf("'=") < 0 && t.garageCsv([{ name: '=cmd', items: [] }]).includes("\r\n'=cmd,") && same(names(x), [['=cmd', ['+sum']]]), 'text a spreadsheet would run gets a \' in front, and reads back without it', names(x));
  x = read('item #,year,make,model,price\n101,2019,porsche,911,150000\n102,2020,bmw,m3,70000\n'); ok(same(names(x), [['2019 porsche 911', []], ['2020 bmw m3', []]]) && same(x.unread, ['item #']), 'a sheet with "item #" on every row: one vehicle a row, that column named as not read', x);
  x = read('vehicle,bought,price,status\n1990 honda civic,2020-05-01,9000,owned\ntires,2024-01-02,100,item\n\nempty one,,,owned\n'); ok(same(names(x), [['1990 honda civic', ['tires']], ['empty one', []]]), 'a file from before the item column, its items marked "item": read as it was', names(x));
  x = read('vehicle,bought,price,status\n1990 honda civic,2020-05-01,9000,owned\ntires,2024-01-02,100,\noil,,20,\n\nempty one,,,owned\n'); ok(same(names(x), [['1990 honda civic', ['tires', 'oil']], ['empty one', []]]), 'an older file, its items unmarked under their vehicle: read as it was', names(x));
  x = read('year,make,model\n2019,Porsche,911 GT3\n'); ok(same(names(x), [['2019 porsche 911 gt3', []]]), 'on a site that lowercases, a name with capitals is read lowercased, as typing it would be', names(x));
  // (astra's four: two vehicles of one name, a file sorted by its items, capitals between copies (the next group), and a full garage both ways)
  const twin = t.garageCsv([{ name: '2006 bmw f 650 gs', bought: '2010-04-01', items: [{ name: 'tank bag', date: '', price: 90 }, { name: 'heated grips', date: '', price: 120 }] }, { name: 'audi', items: [{ name: 'mats', date: '', price: 40 }] },
    { name: '2006 bmw f 650 gs', bought: '2019-08-01', items: [{ name: 'crash bars', date: '', price: 200 }] }]), tl = twin.replace(/^\ufeff/, '').split('\r\n').filter(Boolean), th = tl[0].split(','), iv = th.indexOf('item');
  const sorted = [tl[0], ...tl.slice(1).sort((a, b) => { const p = a.split(',')[iv], q = b.split(',')[iv]; return p < q ? -1 : p > q ? 1 : 0; })].join('\r\n') + '\r\n';
  ok(th[th.length - 1] === 'vehicle no.' && tl[2].endsWith(',1') && tl[6].endsWith(',3'), 'the download numbers each vehicle in its last column, "vehicle no.", on its own row and its items’ rows', [th[th.length - 1], tl[2], tl[6]]);
  x = read(sorted); ok(same(x.cars.map(c => [c[0], c[1].map(i => i[0]).sort()]), [['2006 bmw f 650 gs', ['heated grips', 'tank bag']], ['audi', ['mats']], ['2006 bmw f 650 gs', ['crash bars']]]) && x.cars[0][0] === x.cars[2][0], 'two vehicles of one name, the file sorted by item: each keeps its own items', x.cars);
  x = read(t.garageCsv([{ name: 'one', items: Array.from({ length: 1003 }, (_, i) => ({ name: 'part ' + i, date: '', price: 1 })) }]));
  ok(x.cars[0].length && x.cars[0][1].length === 1000 && t.csvGarage(t.garageCsv([{ name: 'one', items: Array.from({ length: 1003 }, (_, i) => ({ name: 'part ' + i, date: '', price: 1 })) }])).over === 1, 'a vehicle with more than 1,000 items: 1,000 read, and the file says one vehicle had more', x.cars[0] && x.cars[0][1].length);
  { const fit = t.csvFit([{ items: [1, 2, 3, 4, 5] }, { items: [6, 7, 8, 9, 10] }], 9995); ok(fit.cut === 5 && fit.cars[0].items.length === 5 && !fit.cars[1].items.length, 'a garage holding 9,995 items: the file’s first 5 fit, the other 5 are left out and counted', fit); }
  { const big = Array.from({ length: 1000 }, (_, v) => ({ name: 'car ' + v, bought: '2020-01-01', price: v, items: Array.from({ length: 10 }, (_, i) => ({ name: 'part ' + v + '.' + i, date: '2021-02-03', price: i })) }));
    const t0 = Date.now(), csv = t.garageCsv(big), g = t.csvGarage(csv), ms = Date.now() - t0;
    ok(g.cars.length === 1000 && g.items === 10000 && g.cars[999].f.name === 'car 999' && g.cars[999].items[9].name === 'part 999.9' && ms < 10000, 'a full garage (1,000 vehicles, 10,000 items) downloads and reads back whole', { cars: g.cars.length, items: g.items, ms }); }
  // (a dealer's template has its own three columns; anyone else's doesn't, and a file made from it reads back)
  { const plain = t.garageCsv([]).trim().split(','), dl = t.garageCsv([], t.CSV_DEALER).trim().split(','), has = h => ['unit', 'listing link', 'stock no.'].map(c => h.includes(c));
    const back = t.csvGarage(dl.join(',') + '\r\n' + dl.map(c => ({ vehicle: '2016 porsche 911 r', unit: '0123/991', 'listing link': 'https://example.com/r', 'stock no.': 'a12' })[c] || '').join(',') + '\r\n'), d = back.cars[0]?.f.dealer || back.cars[0]?.x || {};
    ok(same(has(plain), [false, false, false]) && same(has(dl), [true, true, true]) && dl[0] === 'vehicle' && dl[dl.length - 1] === 'vehicle no.' && d.unit === '0123/991' && d.url === 'https://example.com/r' && d.stock === 'a12', 'a dealer’s template has "unit", "listing link" and "stock no."; anyone else’s doesn’t; a row filled into it reads back with all three', { plain: has(plain), dl: has(dl), d }); }
  // (astra's fourth review: a filtered file, the largest file a garage makes, a download with locked fields)
  { const cut = [...tl.slice(0, 6), tl[7]].join('\r\n') + '\r\n'; x = read(cut);
    ok(same(names(x), [['2006 bmw f 650 gs', ['tank bag', 'heated grips']], ['audi', ['mats']]]) && same(x.lost, [7]), 'a vehicle’s row taken out of the file and its item kept: the item is left out and named, not put on the other vehicle of that name', x); }
  x = read('vehicle,item,status,vehicle no.\naudi,,owned,01\nbmw,,owned,1\nbmw,bag,,1\naudi,mats,,1.0\n');
  ok(same(names(x), [['audi', ['mats']], ['bmw', ['bag']]]), 'two downloads joined into one file, two vehicles of one number: the name chooses between them, the number read as a spreadsheet may write it back ("01", "1.0")', names(x));
  { // (every text at the longest the server keeps (a name or an item 200, a color's name, engine and transmission 60, a custom row 12 and 60, a link 500, a stock number 20),
    // in a letter of three bytes, as most letters outside the latin alphabet are: the largest file a full garage's download can be)
    const L = (n, c = '語') => c.repeat(n), hx = '#abcdef', most = 999999999.99, big = Array.from({ length: 1000 }, () => ({ name: L(200), plate: 'ABCDEFGH', state: 'newfoundland and labrador', vin: 'A'.repeat(17), title: L(200), reg: '2030-12-31', locked: false,
      pending: true, bought: '2030-12-31', price: most, soldOn: '2030-12-31', soldFor: most, exterior: L(60), interior: L(60), stripes: L(60), wheels: L(60), brakes: L(60), engine: L(60), transmission: L(60), miles: 9999999, custom: L(12) + ': ' + L(60),
      url: 'https://' + 'a'.repeat(492), stock: L(20), 'exterior hex': hx, wrap: L(60), 'wrap hex': hx, 'interior hex': hx, 'stripes hex': hx, accent: L(60), 'accent hex': hx, 'stripe trim': L(60), 'stripe trim hex': hx, 'wheels hex': hx + ' ' + hx, 'brakes hex': hx,
      'plate style': L(40, 'x'), 'registration sticker': '2030-12', unit: '9999/99999', items: Array.from({ length: 10 }, () => ({ name: L(200), date: '2030-12-31', price: most })) }));
    const csv = t.garageCsv(big), bytes = Buffer.byteLength(csv, 'utf8'), g = t.csvGarage(csv);
    ok(bytes <= t.CSV_BYTES && g.cars.length === 1000 && g.items === 10000, `the largest file a garage’s download can be (${(bytes / 1e6).toFixed(1)} mb) is under the most "add from a csv" reads (${t.CSV_BYTES / 1e6} mb), and reads back whole`, { bytes, most: t.CSV_BYTES, cars: g.cars.length, items: g.items }); }
  { const S = t.S(), was = S.g; S.meta.owner = 'tester';
    S.g = { vehicles: [{ id: 'lk1', name: 'locked one', sec: 'x'.repeat(40), status: 'sold', items: [] }, { id: 'op1', name: 'open one', vin: 'testvin0000000001', items: [] }] };
    const vs = t.garageVs(); ok(t.garageLocked(vs) === 1, 'a vehicle whose locked fields this device can’t open is found before the download is made (it asks first), and one with nothing locked isn’t', vs.map(v => [v.name, v.locked]));
    const back = t.csvGarage(t.garageCsv(vs)), lk = back.cars.find(c => c.f.name === 'locked one') || { sc: { x: 1 } };
    ok(back.locked === 1 && !back.bad.length && !Object.keys(lk.sc).length && back.cars.find(c => c.f.name === 'open one')?.sc.vin === 'TESTVIN0000000001', 'a file made without them: its "locked" cells read as empty and counted for the preview, not named as dates that couldn’t be read', { locked: back.locked, bad: back.bad, sc: lk.sc });
    S.g = was; }

  // a garage's download is in the order its page lists it with nothing picked under "sort": owned and pending vehicles by their saved places, then the sold ones
  // by theirs. it followed the order the server last sent, which mixes the sold ones in among the owned where the two lists share numbers (each list is numbered from 1
  // when its cards are dragged), so a vehicle's number in the file wasn't its place on the page. a person's garage and a dealer's alike
  if (t.garageOrder && t.saveOrder) { group = 'the page: a garage’s order in its download';
    const G = dlr => ({ user: 'tester', vehicles: [   // (as the server sends them: by place, then name, then id; the two lists share the numbers 1 and 2)
      { id: 'o-a1', name: '1988 mercedes 300ge', order: 1, status: 'active', items: [] },
      { id: 'o-s1', name: '1993 mercedes 230ge', order: 1, status: 'sold', sold_on: '2024-05-01', items: [{ id: 'o-i1', name: 'roof rack', date: '2023-01-02', price: 300 }] },
      { id: 'o-s2', name: '1979 mercedes 280ge', order: 2, status: 'sold', items: [] },
      { id: 'o-a2', name: '1990 mercedes 300ge', order: 2, status: dlr ? 'pending' : 'active', items: [] },
      { id: 'o-a3', name: '1993 puch 230ge', order: 3, status: 'active', bought: '2021-06-01', items: [{ id: 'o-i2', name: 'tires', date: '2024-02-03', price: 900 }] },
      { id: 'o-a4', name: '1995 land rover defender', order: 4, status: 'active', items: [] }].map(v => dlr ? Object.assign(v, { dealer: { miles: 61000 } }) : v) });
    const want = ['o-a1', 'o-a2', 'o-a3', 'o-a4', 'o-s1', 'o-s2'], fake = ids => ({ querySelectorAll: () => ids.map(id => ({ dataset: { id } })) });
    for (const dlr of [false, true]) {
      const who = dlr ? 'a dealer’s garage' : 'a person’s garage', st = pageStore(); st.setItem(t.KEY, JSON.stringify({ v: 1, meta: { owner: 'tester' }, g: G(dlr) }));
      let p = pageLoad(st, { lower: true });
      const got = () => p.garageVs().map(v => v.id), inFile = () => p.csvGarage(p.garageCsv(p.garageVs())).cars.map(c => c.f.name);
      const page = () => { const l = p.sortVeh(p.S().g.vehicles.map(x => p.normVeh(x))); return [...l.filter(v => !v.sold), ...l.filter(v => v.sold)].map(v => v.id); };   // (the page's two lists, as garageHTML draws them)
      ok(same(got(), want) && same(got(), page()), who + ': the download lists it as its page does, owned and pending by their places, then the sold ones by theirs, though the server sent them mixed', got());
      ok(inFile()[2] === '1993 puch 230ge', who + ': the puch, third on the page, is the file’s third vehicle', inFile());
      const op = { kind: 'vehicle', id: 'o-a3', fields: dlr ? { dealer: { miles: 61000, wheel: ['#1a1c25', 'black'] } } : { specs: { wheel: ['#1a1c25', 'black'] } } };
      p.vPushAll([op]); p.applyLocal(p.S().g.vehicles, op);
      ok(same(got(), want) && inFile()[2] === '1993 puch 230ge', who + ': the puch’s wheels changed, in the middle of the garage, and downloaded at once, the change still waiting to be sent: nothing moves', got());
      p.S().g = G(dlr); p.applyLocal(p.S().g.vehicles, Object.assign({}, op));   // (the server's answer, its own list in its own order with the change in it: flushG puts it in place of the page's)
      ok(same(got(), want), who + ': and once the server has it, its list in place of the page’s: nothing moves', got());
      p.saveNow(); p = pageLoad(st, { lower: true });
      ok(same(got(), want) && same(got(), page()) && inFile()[2] === '1993 puch 230ge', who + ': the page refreshed: nothing moves', got());
      p.S().meta.gsort = { by: 'year', asc: true };
      ok(same(got(), want), who + ': a sort picked on the page (year): the download is still in the saved order', got());
      p.S().meta.gsort = { by: 'custom' };
      const before = JSON.stringify(p.S().g.vehicles.map(v => [v.id, v.order])), waited = p.vOps().length;
      const moved = [p.saveOrder(fake(['o-a1', 'o-a2', 'o-a3', 'o-a4'])), p.saveOrder(fake(['o-s1', 'o-s2']))];
      ok(same(moved, [false, false]) && p.vOps().length === waited && JSON.stringify(p.S().g.vehicles.map(v => [v.id, v.order])) === before && same(got(), want), who + ': a card’s dots pressed and let go where it was, in either list: nothing is saved (it numbered the whole list again from 1)', { moved, ops: p.vOps().length - waited });
      // downloaded, added to an empty garage as an import numbers it (by its place in the file), and downloaded again
      const file = p.garageCsv(p.garageVs()), back = p.csvGarage(file);
      const made = { user: 'tester', vehicles: back.cars.map((c, i) => Object.assign(p.csvFields(c, dlr), { id: 'n-' + i, order: i + 1, items: c.items.map((x, k) => Object.assign({ id: 'n-' + i + '-' + k }, x)) })) };
      const st2 = pageStore(); st2.setItem(t.KEY, JSON.stringify({ v: 1, meta: { owner: 'tester' }, g: made })); const p2 = pageLoad(st2, { lower: true }), file2 = p2.garageCsv(p2.garageVs());
      ok(file2 === file && same(back.cars.map(c => [c.f.name, c.items.map(x => x.name)]), [['1988 mercedes 300ge', []], ['1990 mercedes 300ge', []], ['1993 puch 230ge', ['tires']], ['1995 land rover defender', []], ['1993 mercedes 230ge', ['roof rack']], ['1979 mercedes 280ge', []]]),
        who + ': downloaded, added to an empty garage and downloaded again: the same file, every vehicle in its place and every item on its own vehicle', file2 === file ? back.cars.map(c => c.f.name) : [file, file2]);
    }
    // two vehicles alike in place and name: the server's order decides between them (by id, see garageOf), and the page keeps it
    { const st = pageStore(); st.setItem(t.KEY, JSON.stringify({ v: 1, meta: { owner: 'tester' }, g: { user: 'tester', vehicles: [{ id: 'o-t1', name: '2006 bmw f 650 gs', order: 5, status: 'active', items: [] }, { id: 'o-t2', name: '2006 bmw f 650 gs', order: 5, status: 'active', items: [] }, { id: 'o-t0', name: '2001 audi tt', order: 5, status: 'active', items: [] }] } }));
      const p = pageLoad(st, { lower: true });
      ok(same(p.garageVs().map(v => v.id), ['o-t0', 'o-t1', 'o-t2']), 'vehicles sharing a place: by name, and two alike in name too in the order the server sent them', p.garageVs().map(v => v.id)); }
  }

  // a dealer's listing keeps its location (its state) with or without a plate, through a download and back, and its miles are counted where its card shows it:
  // its own state, or, with no plate and no state, the dealer's first place. it kept a state only beside a plate, so a car the dealer had placed came back with none.
  // a person's car takes a state only with its plate, as the plate card keeps it
  if (t.unitPlace && t.csvView) { group = 'the page: a listing’s place, with or without a plate';
    const CA1 = [['ontario', 'toronto'], ['oregon', 'portland']], US1 = [['oregon', 'portland'], ['ontario', 'toronto']];
    const D = () => ({ user: 'tester', vehicles: [   // (a dealer's listings: a us state, a province and no place, each with a plate typed and without)
      { id: 'l-us-p', name: '2001 test us plate', order: 1, status: 'active', plate: 'ABC123', state: 'oregon', dealer: { miles: 12000 }, items: [] },
      { id: 'l-us-n', name: '2002 test us no plate', order: 2, status: 'active', state: 'oregon', dealer: { miles: 15000, stock: 'A15' }, items: [] },
      { id: 'l-ca-p', name: '2003 test province plate', order: 3, status: 'active', plate: 'BXYZ123', state: 'ontario', dealer: { miles: 30000 }, items: [] },
      { id: 'l-ca-n', name: '2004 test province no plate', order: 4, status: 'active', state: 'british columbia', dealer: { miles: 40000, stock: 'B40' }, items: [{ id: 'l-i1', name: 'winter tires', date: '2025-11-01', price: 1400 }] },
      { id: 'l-no-p', name: '2005 test plate no place', order: 5, status: 'active', plate: 'XYZ999', dealer: { miles: 50000 }, items: [] },
      { id: 'l-no-n', name: '2006 test no place', order: 6, status: 'active', dealer: { miles: 60000, stock: 'C60' }, items: [] },
      { id: 'l-ca-s', name: '2007 test province sold', order: 1, status: 'sold', sold_on: '2025-06-01', state: 'quebec', dealer: { miles: 70000 }, items: [] }] });
    const P0 = () => ({ user: 'tester', vehicles: [   // (a person's cars: a plate on a us state, one on a province, and none)
      { id: 'p-us', name: '2011 test person us', order: 1, status: 'active', plate: 'OKC123', state: 'oklahoma', price: 20000, items: [] },
      { id: 'p-ca', name: '2012 test person province', order: 2, status: 'active', plate: 'QC45678', state: 'quebec', price: 30000, items: [] },
      { id: 'p-no', name: '2013 test person no plate', order: 3, status: 'active', price: 40000, items: [] }] });
    const km = (v, pl) => t.isCA(t.unitPlace(v.state, v.plate, !!v.dealer, pl));
    for (const [pl, where] of [[CA1, 'first place a province'], [US1, 'first place a us state']]) {
      const st = pageStore(); st.setItem(t.KEY, JSON.stringify({ v: 1, meta: { owner: 'tester' }, g: D() })); const p = pageLoad(st, { lower: true });
      const file = p.garageCsv(p.garageVs()), back = p.csvGarage(file), f = back.cars.map(c => p.csvFields(c, true, pl));
      const by = n => f.find(x => x.name === n) || {}, units = vs => vs.map(v => km(v, pl) ? 'km' : 'mi').join(' ');
      ok(same(f.map(x => [x.state || '', x.plate || '', x.dealer.miles]), [['oregon', 'ABC123', 12000], ['oregon', '', 15000], ['ontario', 'BXYZ123', 30000], ['british columbia', '', 40000], ['', 'XYZ999', 50000], ['', '', 60000], ['quebec', '', 70000]]),
        `a dealer (${where}): downloaded and read back, every listing keeps its place with or without a plate, and its miles as saved`, f.map(x => [x.state, x.plate, x.dealer.miles]));
      ok(units(D().vehicles) === units(f) && units(f) === (pl === CA1 ? 'mi mi km km mi km km' : 'mi mi km km mi mi km'), `a dealer (${where}): each counted in the same units before and after (a province: km, with or without a plate; no plate and no place: the dealer’s first place)`, [units(D().vehicles), units(f)]);
      const made = { user: 'tester', vehicles: back.cars.map((c, i) => Object.assign(p.csvFields(c, true, pl), { id: 'n-' + i, order: i + 1, items: c.items.map((x, k) => Object.assign({ id: 'n-' + i + '-' + k }, x)) })) };
      made.vehicles.forEach((v, i) => { if (v.status === 'sold') v.order = 1; });   // (the sold one first in its own list, as it was)
      const s2 = pageStore(); s2.setItem(t.KEY, JSON.stringify({ v: 1, meta: { owner: 'tester' }, g: made })); const p2 = pageLoad(s2, { lower: true }), file2 = p2.garageCsv(p2.garageVs());
      ok(file2 === file, `a dealer (${where}): downloaded, added to an empty garage and downloaded again: the same file`, file2 === file ? '' : [file, file2]);
      // the preview: a listing with no plate and no place drawn on the dealer's first place, in its units, as its card will be
      const cards = back.cars.map((c, i) => { p.openVeh['csv:csv' + i] = true; return p.vehCard(p.csvView(c, i, true, '', pl), { k: 'csv:' }); });
      const said = cards.map(h => />km</.test(h) ? 'km' : />miles</.test(h) ? 'mi' : '?').join(' ');
      ok(said === units(f), `a dealer (${where}): the import’s preview counts each in the units its card will`, said);
    }
    { const card = (v, o) => t.vehCard(t.normVeh(Object.assign({ status: 'active', items: [] }, v), new Set()), Object.assign({ k: 'np:' }, o)), D1 = { miles: 1200, stock: 'A15' };   //
      const none = card({ id: 'np1', name: '2008 test stock', state: 'oregon', dealer: D1 }), typed = card({ id: 'np2', name: '2009 test typed', state: 'oregon', plate: 'ABC123', dealer: D1 }), mine = card({ id: 'np3', name: '2010 test own', state: 'oregon', dealer: D1 }, { own: true });
      const two = card({ id: 'np4', name: '2011 test two places', state: 'ontario', dealer: D1 }, { own: true, places: US1 });
      ok(!/class="plate/.test(none) && !/A15/i.test(none) && /ABC123/.test(typed.replace(/<[^>]*>/g, '')) && !/A15/i.test(typed), 'a dealer’s stock number is never drawn as a plate: no plate typed, no plate; a typed one as typed', none.slice(0, 300));
      ok(/class="plate blank/.test(mine) && !/A15/i.test(mine) && /class="dplat" data-act="dplate"[^>]*>toronto</.test(two) && /class="dplrow np/.test(two) && !/class="plate/.test(two), 'the dealer’s own card: the empty plate to fill in; with two places, the car’s place by name, which opens the other', [mine.slice(0, 200), two.slice(0, 200)]); }
    { const card = (v, o) => { const h = t.vehCard(t.normVeh(Object.assign({ status: 'active', items: [] }, v), new Set()), Object.assign({ k: 'nl:' }, o)); return h; }, D2 = { miles: 900 }, own = { own: true, places: US1 };   //
      const none = card({ id: 'nl1', name: '2008 test nowhere', dealer: D2 }, own), here = card({ id: 'nl2', name: '2009 test here', state: 'oregon', dealer: D2 }, own), pl = card({ id: 'nl3', name: '2010 test plated', state: 'oregon', plate: 'ABC123', dealer: D2 }, own);
      const lost = [card({ id: 'nl4', name: '2011 test no state', plate: 'ABC123', dealer: D2 }, own), card({ id: 'nl5', name: '2011 test no state', plate: 'ABC123', dealer: D2 }), card({ id: 'nl6', name: '2011 test no state', plate: 'ABC123' }), card({ id: 'nl7', name: '2011 test no state', plate: 'ABC123' }, { own: true })];
      const sts = h => [...h.matchAll(/data-act="dplset"[^>]*data-st="([^"]*)"/g)].map(m => m[1]).join();
      ok(/>select location</.test(none) && sts(none) === 'oregon,ontario' && !/portland<\/span><\/button>\s*<div class="vbody|class="plate/.test(none) && !/dpldel|add plate|no location/.test(none), 'a dealer’s car with no location says "select location", not the first place, and lists every place', [sts(none)]);
      ok(/class="dplat"[^>]*>portland</.test(here) && sts(here) === 'ontario,' && /data-act="plate"[^>]*>add plate</.test(here) && />no location</.test(here), 'one with a location and no plate: its place’s name, and the others, "add plate" and "no location" under it', sts(here));
      ok(/class="plate /.test(pl) && /data-act="dpldel"[^>]*>remove plate</.test(pl) && /data-act="plate"[^>]*>edit plate</.test(pl) && sts(pl) === 'ontario' && !/dpldel|edit plate/.test(card({ id: 'nl3', name: '2010 test plated', state: 'oregon', plate: 'ABC123', dealer: D2 })), 'one with a plate: "edit plate" and "remove plate" under it, the dealer’s own card only', sts(pl));
      ok(lost.every(h => !/ABC123|nost/.test(h.replace(/<[^>]*>/g, m => /nost/.test(m) ? m : ''))) && />select location</.test(lost[0]) && !/class="plate/.test(lost[1] + lost[2]) && /class="plate blank/.test(lost[3]), 'a plate saved with no state is never drawn, a dealer’s or a person’s', lost.map(h => (h.match(/class="plate[^"]*"/) || [''])[0])); }
    { const st = pageStore(); st.setItem(t.KEY, JSON.stringify({ v: 1, meta: { owner: 'tester' }, g: P0() })); const p = pageLoad(st, { lower: true });
      const file = p.garageCsv(p.garageVs()), back = p.csvGarage(file), f = back.cars.map(c => p.csvFields(c, false));
      const made = { user: 'tester', vehicles: back.cars.map((c, i) => Object.assign(p.csvFields(c, false), { id: 'n-' + i, order: i + 1, items: [] })) };
      const s2 = pageStore(); s2.setItem(t.KEY, JSON.stringify({ v: 1, meta: { owner: 'tester' }, g: made })); const p2 = pageLoad(s2, { lower: true });
      ok(same(f.map(x => [x.state || '', x.plate || '']), [['oklahoma', 'OKC123'], ['quebec', 'QC45678'], ['', '']]) && p2.garageCsv(p2.garageVs()) === file, 'a person: plates on a us state and a province, and no plate: downloaded, added to an empty garage and downloaded again, the same file', f.map(x => [x.state, x.plate])); }
    { const row = t.csvGarage('vehicle,state,plate\r\n2014 test row,ontario,\r\n').cars[0];
      ok(t.csvFields(row, false).state === undefined && t.csvFields(row, true, US1).state === 'ontario', 'a row with a state and no plate: a dealer’s listing keeps it as its location; a person’s car leaves it out, as before (a person’s state is its plate’s)', [t.csvFields(row, false).state, t.csvFields(row, true, US1).state]); }
    // a file's own units, read into the place each listing is counted in
    { const rows = t.csvGarage('vehicle,state,plate,miles\r\n2015 a,ontario,,10000 km\r\n2015 b,ontario,,10000 mi\r\n2015 c,oregon,,10000 km\r\n2015 d,,,10000 km\r\n2015 e,,XYZ1,10000 km\r\n2015 f,on,,10000 km\r\n2015 g,bc,ABC 123,10000 mi\r\n').cars;
      const mi = pl => rows.map(c => t.csvFields(c, true, pl).dealer.miles);
      ok(same(mi(CA1), [10000, 16093, 6214, 10000, 6214, 10000, 16093]), 'a file’s “km” and “mi”: a province with no plate counts in km (“on” read as ontario), a us state in miles, no place on the dealer’s first place (a province here), a plate typed with no place in miles', mi(CA1));
      ok(same(mi(US1), [10000, 16093, 6214, 6214, 6214, 10000, 16093]), 'and with the dealer’s first place a us state: no place counts in miles', mi(US1)); }
  }

  // registration stickers: which looks wear them and when, what they say, and the year's and month's colors (a copy from before them has no REG_CHIP: left out)
  if (t.plateTop && t.plateCls && t.REG_CHIP) {
    group = 'the page: registration stickers';
    const top = (st, style, tag, more) => t.plateTop(st, t.plateCls(style === 'standard' ? '' : style, st), Object.assign({ regTag: tag || '' }, more)), has = h => /class="(crmo|wtag|cmtag)"/.test(h);
    const ca = t.REG_CHIP.california || [], wa = t.REG_CHIP.washington || [];
    ok(ca.length >= 7 && ca.every(s => has(top('california', s, '2026-09'))), 'every california look with the chip wears its stickers once a month and year are saved', ca.filter(s => !has(top('california', s, '2026-09'))));
    ok(ca.concat(['basic']).every(s => !has(top('california', s, ''))) && !has(top('california', 'basic', '2026-09')), 'none without a saved month and year, and never the basic plate');
    ok(!has(top('california', 'caregistration', '')) && has(top('california', 'caregistration', '', { sample: true })) && has(top('california', 'caregistration', '2026-09')), 'the registration look: stickers with a saved month and year or on a sample, not on a car without');
    { const h = top('california', 'standard', '2027-01'); ok(/>JAN</.test(h) && /#1daa7e[^>]*><i>2027</.test(h), 'a date 29 days into the next year shows that year and its color (january 2027, green)', h.slice(0, 200)); }
    { const h = top('california', 'standard', '2026-12'); ok(/>DEC</.test(h) && /#e54e48[^>]*><i>2026</.test(h), 'december 2026 is red', h.slice(0, 200)); }
    { const h = top('california', 'cablue', '1990-09'); ok(/>SEP</.test(h) && /#4ea26b/.test(h) && /<u>CA<\/u><b>90<\/b>/.test(h), 'a 1990 sticker is the green one that reads CA 90', h.slice(0, 260)); }
    ok(wa.includes('standard') && has(top('washington', 'standard', '2026-03')) && !has(top('washington', 'standard', '')) && !has(top('washington', 'basic', '2026-03')), 'washington: on its own plate with a saved month and year, not without, not on basic');
    { const q = ['2026-02', '2026-05', '2026-08', '2026-11'].map(d => (top('washington', 'standard', d).match(/class="wmo" style="background:(#[0-9a-f]+)/) || [])[1]);
      ok(q.length === 4 && new Set(q).size === 4 && q.every(Boolean), 'washington\'s month has a color for each quarter, and its number', q);
      const y = [2025, 2026, 2027, 2028, 2029, 2030].map(n => (top('washington', 'standard', n + '-07').match(/class="wyr" style="background:(#[0-9a-f]+)/) || [])[1]);
      ok(new Set(y.slice(0, 5)).size === 5 && y[5] === y[0] && y[0] === '#fff' && />12</.test(top('washington', 'standard', '2027-12')) && /<i>2027</.test(top('washington', 'standard', '2027-12')), 'washington\'s year goes round five colors (2025 and 2030 white) and shows four digits', y); }
    if (t.normVeh) { const n = x => t.normVeh(Object.assign({ id: 'rt1', name: '2016 porsche 911 r', state: 'california', plate: '8ABC123' }, x));
      ok(n({ reg_tag: '2026-09' }).regTag === '2026-09' && n({ reg_tag: '2026-13' }).regTag === '' && n({ reg_tag: 'on' }).regTag === '' && n({}).regTag === '', 'a saved month and year is read only when it is one');
      ok(n({ plate_style: 'caregistration', reg_tag: '2026-09' }).plateStyle === 'caregistration' && has(top('california', 'caregistration', n({ plate_style: 'caregistration', reg_tag: '2026-09' }).regTag)), 'a car saved with the old registration look still draws its stickers'); }
  }

  // a star typed before a california number, with a space after it, stands apart at the plate's left (.far); any other star stays where it was typed
  if (t.plateNum && t.plateCls) {
    group = 'the page: a star before a number';
    const num = (txt, st, style) => t.plateNum(txt, t.plateCls(style || '', st)), star = '<i class="pstar" aria-label="star"></i>';
    ok(num('★ 1234', 'california') === `<span class="far">${star}\u00a0</span>1234` && num('★ 1234', 'california', 'caregistration') === num('★ 1234', 'california'), 'on california\'s own plate it stands apart, the number after it as typed', num('★ 1234', 'california'));
    ok(num('★1234', 'california') === star + '1234' && num('AB★123', 'california') === `AB${star}123` && num('1234 ★', 'california') === `1234\u00a0${star}` && num('★', 'california') === star && num('8ABC123', 'california') === '8ABC123', 'with no space, in the middle, at the end or alone it stays beside the number');
    ok([['california', 'cablue'], ['california', 'basic'], ['texas', ''], ['oklahoma', 'okstar'], ['wisconsin', '']].every(([st, look]) => num('★ 1234', st, look) === `${star}\u00a01234`), 'and so it does on every other look and state');
    ok(num('★ 1<2', 'california').endsWith('</span>1&lt;2'), 'what follows it is escaped');
  }

  // every look a state can pick is drawn: its class has a rule in the stylesheet, and each picture the stylesheet names is there (basic is the plain white plate, and
  // california's registration look is its own plate with the stickers on: neither has a rule)
  if (t.PLATE_STYLES_ALL && t.plateCls) {
    group = 'the page: plate looks';
    const dir = path.join(DIR, 'public/built'), css = fs.readFileSync(path.join(dir, fs.readdirSync(dir).find(n => /^app-[0-9a-f]+\.css$/.test(n))), 'utf8'), places = t.STATES.concat(Object.keys(t.PROV));
    const cls = places.flatMap(st => t.PLATE_STYLES_ALL.filter(x => t.styleFor(x, st)).map(x => [st, x[0], t.plateCls(x[0], st).split(' ').pop()])), bare = [...new Set(cls.filter(x => x[2] && !['basic', 'caregistration'].includes(x[1]) && !new RegExp('\\.' + x[2] + '(?![\\w-])').test(css)).map(x => x.join(' ')))];
    ok(cls.length > 150 && !bare.length, 'each has a rule of its own in the stylesheet', bare);
    const pics = [...new Set(css.match(/\/plates\/[\w.-]+/g) || [])], gone = pics.filter(p => !fs.existsSync(path.join(DIR, 'public', p)));
    if (fs.existsSync(path.join(DIR, 'app/css/styles.css'))) ok(pics.length > 20 && !gone.length, 'and every picture it names is there', gone);   // (a build laid over this one keeps no pictures of its own)
    const rose = look => /psep rose/.test(t.plateNum('ABC 1234', t.plateCls(look, 'alberta')));
    ok(rose('') && !rose('abrose') && [['ohio', 'ohpride'], ['alabama', 'albeach'], ['pennsylvania', 'pakeystone'], ['south carolina', 'scpalmetto'], ['south carolina', 'scliberty'], ['alberta', 'abrose']].every(([st, k]) => t.plateCls(k, st) !== t.plateCls('', st)), 'a plate its state has replaced is a look apart from the present one (alberta’s rose is the present one’s alone)');
    // (the home page's random plates: the ones for old cars, off-road and electric vehicles and motorcycles are real looks, and out until they are checked in admin)
    const every = t.allPlates(true).map(([st, l]) => t.plateKey(st, l)), rand = t.allPlates().map(([st, l]) => t.plateKey(st, l)), k = 'wisconsin|wicollector';
    ok(t.OPT_IN.includes(k) && t.OPT_IN.every(x => every.includes(x) && !rand.includes(x) && !t.plateOn(x, {})) && t.plateOn(k, { onplates: [k] }) && t.plateOn('new york|nygold', {}), 'the home page’s random plates leave out the ones only some vehicles wear, until they are checked', t.OPT_IN.filter(x => !every.includes(x) || rand.includes(x)));
  }

  group = 'the page: a copy that keeps capitals';
  let k; try { k = pageLoad(pageStore(), { lower: false }); } catch (e) { ok(false, 'the page loads with "lowercase": false', e.message); }
  if (k) { const S = k.S(); S.meta.owner = 'copy'; S.g = { vehicles: [{ id: 'v1', name: '2016 Porsche 911 R', paint: '#4a6f8c', paint_name: 'pts meissen blue', specs: { engine: '4.0L Flat-6', transmission: '6-Speed Manual' }, items: [{ id: 'i1', name: 'Front PPF', price: 1800, date: '2017-03-01' }] }] };
    const csv = k.garageCsv(k.garageVs()), back = k.csvGarage(csv);
    ok(csv.includes('2016 Porsche 911 R,,') && csv.includes('2016 Porsche 911 R,Front PPF,2017-03-01,1800') && csv.includes('4.0L Flat-6') && csv.includes('pts meissen blue'), 'its download writes names, items, engine and transmission as they were typed, color names lowercase', rows(csv).slice(1));
    const b0 = back.cars[0] || { f: {}, items: [], x: {} }; ok(b0.f.name === '2016 Porsche 911 R' && b0.items[0]?.name === 'Front PPF' && b0.x.eng === '4.0L Flat-6', 'and reads them back as they were', [b0.f.name, b0.items.map(i => i.name), b0.x.eng]);
    const lo = t.csvGarage(csv); ok(lo.cars[0]?.f.name === '2016 porsche 911 r' && lo.cars[0].items[0]?.name === 'front ppf', 'its download added to a site that lowercases: lowercased there, as typing would be', [lo.cars[0]?.f.name, lo.cars[0]?.items.map(i => i.name)]);
    const cs = k.csvGarage(k.garageCsv([]) + 'Ford Mustang\nFORD MUSTANG,Belt\n'); ok(cs.cars.length === 1 && cs.cars[0].items.length === 1 && cs.cars[0].items[0]?.name === 'Belt', 'an item names its vehicle in other capitals: still that vehicle', cs.cars.map(c => [c.f.name, c.items.map(i => i.name)])); }
  // (the checks above make the page lowercase or keep capitals as each needs, whatever this copy's site.json says; this one is the copy's own setting)
  { let own = null; try { own = pageLoad(pageStore()); } catch (e) {} const sj = JSON.parse(fs.readFileSync(path.join(DIR, 'site.json'), 'utf8')), lower = sj.lowercase !== false;
    ok(own && own.SITE_ID && own.SITE_ID.lowercase === lower, 'the page as built follows this copy’s site.json: ' + (lower ? 'everything lowercase' : 'capitals kept as typed'), own && own.SITE_ID); }

  group = 'the page: changes waiting to be sent';
  const st = pageStore(), owner = { v: 1, meta: { owner: 'tester' } }, entries = () => { const out = []; for (let i = 0; i < st.length; i++) if (st.key(i).startsWith(t.OPS_PRE)) out.push(st.key(i)); return out; };
  st.setItem(t.KEY, JSON.stringify(owner)); let p = pageLoad(st);
  p.vPushAll([{ kind: 'vehicle', id: 'va', fields: { name: 'a' } }]);
  ok(entries().length === 1 && p.vOps().length === 1, 'a change waits in an entry of its own', entries());
  st.refuse = t.OPS_PRE; p.vPushAll([{ kind: 'vehicle', id: 'vb', fields: { name: 'b' } }]);
  ok(entries().length === 1 && p.OPS_MEM.size === 1 && p.vOps().map(o => o.id).join() === 'va,vb', 'with the storage full, the next one is held in the page and still waits, in order', p.vOps().map(o => o.id));
  p.vDone(p.vOps().map(o => o.q)); st.refuse = null;
  ok(!entries().length && !p.OPS_MEM.size && !p.vOps().length, 'once sent, nothing of either is left', entries());
  // (an older version kept every waiting change in one list: lebs.v2.ops, or before it the saved copy's meta.vOps. moved into entries as the page opens)
  for (const [kind, put] of [['the older list', ops => st.setItem(t.KEY + '.ops', JSON.stringify({ owner: 'tester', ops }))], ['the saved copy’s list', ops => st.setItem(t.KEY, JSON.stringify({ v: 1, meta: { owner: 'tester', vOps: ops.map(o => { const c = Object.assign({}, o); delete c.q; return c; }) } }))]]) {
    const older = () => kind === 'the older list' ? (JSON.parse(st.getItem(t.KEY + '.ops') || 'null') || { ops: [] }).ops : (JSON.parse(st.getItem(t.KEY)).meta.vOps || []);
    st.clear(); st.setItem(t.KEY, JSON.stringify(owner)); put([{ kind: 'vehicle', id: 'v1', fields: { name: 'one' }, q: 'aaaa.0.x1' }, { kind: 'vehicle', id: 'v2', fields: { name: 'two' }, q: 'aaaa.1.x2' }]);
    st.refuse = t.OPS_PRE; p = pageLoad(st);
    ok(older().length === 2 && !entries().length && p.vOps().length === 2, kind + ', and the storage full as the page opens: both changes stay in the list as they wait in the page', [older().length, entries().length, p.vOps().length]);
    p = pageLoad(st);   // (the page closed before anything was sent, and opened again)
    ok(older().length === 2 && p.vOps().length === 2, kind + ': the page opened again, still full: both still there', older().length);
    const q = p.vOps().map(o => o.q); p.vDone([q[0]]); p.saveNow();   // (the page saves its copy a moment later: here, at once)
    ok(older().length === 1 && older()[0].id === 'v2', kind + ': one sent, it comes out of the list and the other stays', older().map(o => o.id));
    p.vDone([q[1]]); p.saveNow();
    ok(!older().length && !(kind === 'the older list' ? st.getItem(t.KEY + '.ops') : JSON.parse(st.getItem(t.KEY)).meta.vOps), kind + ': the other sent, the list is gone', older());
    st.refuse = null; st.clear(); st.setItem(t.KEY, JSON.stringify(owner)); put([{ kind: 'vehicle', id: 'v3', fields: { name: 'three' }, q: 'aaab.0.x3' }]);
    p = pageLoad(st);
    ok(entries().length === 1 && !older().length && p.vOps().length === 1, kind + ', with room: moved into an entry, and the list taken away at once', [entries().length, older().length]);
  }
  // (astra's fourth review: the storage takes some of the older list's changes as entries and refuses the rest. the list kept every change, and the ones sent as
  // entries came back from it when the page opened again. the second time, the shortened list can't be written either, and each change sent comes out of it)
  for (const listToo of [false, true]) {
    const q = i => 'aaac.' + i.toString(36) + '.y' + i, last = t.OPS_PRE + q(100), list = () => (JSON.parse(st.getItem(t.KEY + '.ops') || 'null') || { ops: [] }).ops, how = listToo ? ', and the list can’t be shortened either' : '';
    st.refuse = null; st.clear(); st.setItem(t.KEY, JSON.stringify(owner)); st.setItem(t.KEY + '.ops', JSON.stringify({ owner: 'tester', ops: Array.from({ length: 101 }, (_, i) => ({ kind: 'vehicle', id: 'm' + i, fields: { name: 'car ' + i }, q: q(i) })) }));
    st.refuse = k => k === last || (listToo && k === t.KEY + '.ops'); p = pageLoad(st); st.refuse = k => k === last;
    ok(p.vOps().length === 101 && entries().length === 100 && list().length === (listToo ? 101 : 1), `the older list of 101, the storage taking 100 as entries and refusing the last${how}: all 101 wait` + (listToo ? '' : ', and the list keeps only the last'), [p.vOps().length, entries().length, list().length]);
    const qs = p.vOps().map(o => o.q); p.vDone(qs.slice(0, 100)); p.vDone(qs.slice(100)); p.saveNow();
    st.refuse = null; p = pageLoad(st);
    ok(!p.vOps().length && !st.getItem(t.KEY + '.ops') && !entries().length, `the same${how}: the 100 sent, then the last, and the page opened again: none of them comes back`, [p.vOps().length, list().length, entries().length]);
  }
}

// a garage being opened that the server turns away with a 429 (its one-a-half-second limit) is asked for once more, after 600ms and up to 500ms more at random;
// never twice, nothing but a 429, and not at all if the visitor has gone elsewhere, before the wait or after it. the page's fetch and timers are stand-ins driven here
async function retryCheck(){
  group = 'the page: a garage turned away is asked for again, once';
  const OK = { status: 200, body: { ok: true, profile: { username: 'dude', vehicles: [] } } }, SLOW = { status: 429, body: { ok: false, error: 'slow down a second' } }, GONE = { status: 404, body: { ok: false, error: 'not found' } };
  const run = async (answers, still) => {
    const calls = [], waits = []; let fire = null, armed = false;
    const fetch = url => { if (!armed) return new Promise(() => {}); calls.push(String(url)); const a = answers[calls.length - 1] || OK; return a === 'offline' ? Promise.reject(new Error('offline')) : Promise.resolve({ status: a.status, json: async () => a.body }); };
    const t = pageLoad(pageStore(), { g: { fetch, setTimeout: (fn, ms) => { if (armed) { waits.push(ms); fire = fn; } return 1; } } }); armed = true;   // (only the asks and waits made after the page has loaded: what it fetches as it loads never answers, as in the other checks)
    const p = t.userGet('dude', still || (() => true)); let done = false; p.then(() => { done = true; });
    for (let i = 0; i < 50 && !done; i++) { await new Promise(r => setImmediate(r)); if (fire) { const f = fire; fire = null; f(); } }   // (each wait passes as soon as it's set)
    return { j: await p, calls, waits, t };
  };
  let r = await run([SLOW, OK]);
  ok(r.j.ok && r.calls.length === 2 && r.calls.every(u => u === '/api/u/dude') && r.waits.length === 1 && r.waits[0] >= 600 && r.waits[0] < 1100, 'turned away once (429): asked for again once, after 600ms and up to 500ms more, and it arrives', [r.calls, r.waits, r.j.status]);
  r = await run([SLOW, SLOW]);
  ok(r.j.status === 429 && r.calls.length === 2 && r.waits.length === 1 && !r.t.uCache.has('dude'), 'turned away twice: asked for again only once, the page told as before, and nothing kept', [r.calls.length, r.waits, r.j.status]);
  for (const [a, what] of [[OK, 'there at once'], [GONE, 'no one by that name (404)'], ['offline', 'no connection']]) { r = await run([a]);
    ok(r.calls.length === 1 && !r.waits.length, 'a garage ' + what + ': asked for once, no wait', [r.calls.length, r.waits]); }
  r = await run([SLOW, OK], () => false);
  ok(r.j.status === 429 && r.calls.length === 1 && !r.waits.length, 'turned away when the visitor has already gone elsewhere: no wait and no second ask', [r.calls.length, r.waits]);
  { let n = 0; r = await run([SLOW, OK], () => n++ === 0);
    ok(r.j.status === 429 && r.calls.length === 1 && r.waits.length === 1, 'gone elsewhere during the wait: the second ask is never sent', [r.calls.length, r.waits]); }
  const ws = []; for (let i = 0; i < 8; i++) ws.push((await run([SLOW, OK])).waits[0]);
  ok(ws.every(w => w >= 600 && w < 1100) && new Set(ws).size > 1, 'the wait is 600ms and up to 500ms more at random, so garages opened together don’t ask again together', ws);
  ok(r.t.U_AGAIN === 600 && r.t.U_SPREAD === 500 && /userGet\(name, \(\) => uOpening === name && \(view === 'search' \|\| \(view === 'user' && uView && uView\.pending === name\)\)\)/.test(String(r.t.openUser)),
    'opening a garage (/@name, a garage’s own address, a search result) goes through the one retry, asked again only while that garage is still the one being opened', String(r.t.openUser).slice(0, 400));
}

// a sold price, two saves at once, and a device's changes in a row: the server's own save (applyOps, garageOf, from the built src/worker.js) and the page's own
// queue (vPushAll, applyLocal, vOps, vDone, from the built page), run here against one sqlite database (node's own, standing in for d1), so a save can wait between its
// reads and its writes while another goes through, and a save's answer can be lost. checked: a save that waited never writes over what the other just made private, a
// locked blob made from an older copy never takes the place of a newer one, and a device's change made after one that was left out is left out too
function serverLoad(){
  let js = fs.readFileSync(path.join(DIR, 'src/worker.js'), 'utf8'); const at = js.lastIndexOf('\nexport default worker;');
  if (at < 0) throw new Error('the built server doesn’t end with "export default worker;"');
  js = js.slice(0, at) + '\nglobalThis.__s = { applyOps, garageOf, ensureSchema, backupLate, worker };' + js.slice(at + '\nexport default worker;'.length);
  const g = { console, crypto: globalThis.crypto, TextEncoder, TextDecoder, URL, URLSearchParams, Response, Request, Headers, atob, btoa, structuredClone, setTimeout, clearTimeout, fetch: () => Promise.reject(new Error('no network here')) };
  g.globalThis = g; require('vm').runInNewContext(js, g, { filename: 'src/worker.js' });
  return g.__s;
}
// (d1 binds at most 100 values to one statement, where sqlite itself takes thousands: kept here too, and the most any statement bound is kept in d1Of.most)
// (and d1Of.left: how many more queries the request being checked may make, a batch being one. cloudflare's free plan gives a request 50. null: no limit)
const D1_BINDS = 100, D1_ASKS = 50;
const d1Of = (sq, hold) => {   // (d1's few calls over a sqlite database. hold: what a save's writes wait for; they're one transaction, as d1's batch)
  const run = (sql, args) => { if (args.length > D1_BINDS) throw new Error('too many sql variables: ' + args.length + ' bound to one statement, d1 takes ' + D1_BINDS); d1Of.most = Math.max(d1Of.most || 0, args.length);
    const results = sq.prepare(sql).all(...args.map(v => typeof v === 'boolean' ? +v : v === undefined ? null : v));
    return { success: true, results, meta: { changes: /^\s*(select|pragma|with)\b/i.test(sql) ? 0 : Number(sq.prepare('SELECT changes() AS c').get().c) } }; };
  const ask = () => { if (d1Of.left != null && --d1Of.left < 0) throw new Error('too many queries in one request: d1 takes ' + D1_ASKS + ' on the free plan'); }, one = (sql, args) => { ask(); return run(sql, args); };
  const st = (sql, args = []) => ({ bind: (...a) => st(sql, a), all: async () => one(sql, args), first: async () => one(sql, args).results[0] ?? null, run: async () => one(sql, args), now: () => run(sql, args) });
  return { prepare: sql => st(sql), exec: async sql => { ask(); sq.exec(sql); return {}; },
    batch: async list => { if (hold) await hold; ask(); sq.exec('BEGIN'); try { const out = list.map(s => s.now()); sq.exec('COMMIT'); return out; } catch (e) { sq.exec('ROLLBACK'); throw e; } } };
};
// when a backup counts as stopped (the admin's red dot): the built server's own backupLate, at different ages
function lateCheck(){
  group = 'a backup that has stopped';
  const sv = serverLoad(), t = Date.now(), H = 36e5, D = 24 * H, on = { BACKUPS: {} };
  const L = (key, last, cloud, env = on) => { const r = sv.backupLate({ backup_key: key ? 'h' : undefined, backup_last: last == null ? undefined : String(t - last), backup_cloud_last: cloud == null ? undefined : String(t - cloud) }, env); return (r.key ? 'K' : '-') + (r.cloud ? 'C' : '-'); };
  const got = { fresh: L(1, H, H), nearly: L(1, 47 * H, 47 * H), 'the computer': L(1, 49 * H, H), 'the bucket': L(1, H, 49 * H), 'no key since': L(0, H, H), never: L(1, null, null), 'by hand only': L(0, null, H), 'given up': L(1, 31 * D, H), 'given up, no key': L(0, 31 * D, H), 'the bucket, long ago': L(1, H, 90 * D), 'no bucket': L(1, H, 90 * D, {}) };
  const want = { fresh: '--', nearly: '--', 'the computer': 'K-', 'the bucket': '-C', 'no key since': 'K-', never: '--', 'by hand only': '--', 'given up': '--', 'given up, no key': '--', 'the bucket, long ago': '-C', 'no bucket': '--' };
  ok(JSON.stringify(got) === JSON.stringify(want), 'a copy over two days old has stopped, and so has one whose download key is gone; not one never made, nor a computer’s given up over 30 days ago, nor a site with no bucket', got);
}
async function raceCheck(){
  group = 'sold prices: two saves at once, and changes in a row';
  let Sql = null; { const w = process.emitWarning; process.emitWarning = (x, ...a) => /sqlite/i.test(String(x)) ? undefined : w.call(process, x, ...a); try { Sql = require('node:sqlite').DatabaseSync; } catch (e) {} finally { process.emitWarning = w; } }
  ok(!!Sql, 'node has its own sqlite to run these with (node 22.5 and up)', process.version); if (!Sql) return;
  const sv = serverLoad(), sq = new Sql(':memory:'), db = d1Of(sq), json = x => JSON.parse(JSON.stringify(x)), tick = () => new Promise(r => setImmediate(r));
  await sv.ensureSchema(db);
  let n = 0;
  const account = key => { const name = 'race' + (++n); sq.prepare("INSERT INTO users (username, pw_hash, pw_salt, color, created" + (key ? ', dk_wrapped' : '') + ") VALUES (?, 'x', 'x', ?, 1" + (key ? ", 'w'" : '') + ")").run(name, '#' + (100 + n)); return { name, id: sq.prepare('SELECT id FROM users WHERE username = ?').get(name).id }; };
  const row = id => sq.prepare('SELECT * FROM vehicles WHERE id = ?').get(id), seen = async u => json(await sv.garageOf(db, u.id, { owner: false }))[0] || {};
  // (key: the key this device holds, as the page knows it (CRY.fit). reopen: the page closed, and opened again on what the device kept. me: its saved copy's account)
  const device = (u, key, store = pageStore()) => { const t = pageLoad(store, { lower: true }), S = t.S(); S.meta.owner = u.name; if (key) t.CRY.fit = key;
    return { reopen: async me => { if (me) store.setItem(t.KEY, JSON.stringify({ v: 1, meta: { owner: u.name, me } })); const d = device(u, '', store); await d.pull(); return d; }, item: (id, fields) => { const o = { kind: 'item', id, fields }; t.vPushAll([o]); t.applyLocal(S.g.vehicles, o); return o; }, copy: id => ((S.g && S.g.vehicles) || []).find(v => v.id === id) || {}, pull: async () => { const list = json(await sv.garageOf(db, u.id, { owner: true })); t.vOps().forEach(o => t.applyLocal(list, o)); S.g = { user: u.name, vehicles: list }; },
      change: (id, fields) => { const o = { kind: 'vehicle', id, fields: json(fields) }; t.vPushAll([o]); t.applyLocal(S.g.vehicles, o); return o; },
      // a save as the page makes it (flushG): what's waiting, up to n, then the server's copy with what's still waiting laid over it. hold: the save waits between its reads
      // and its writes for it. lost: the server keeps the save and its answer never comes back
      sync: async (o = {}) => { const ops = t.vOps().slice(0, o.n || 100); if (!ops.length) return {}; const x = d1Of(sq, o.hold), skip = json(await sv.applyOps(x, u.id, json(ops)));
        if (o.lost) return {}; const list = json(await sv.garageOf(x, u.id, { owner: true })); t.vDone(ops.map(op => op.q)); t.vOps().forEach(op => t.applyLocal(list, op)); S.g = { user: u.name, vehicles: list }; return skip; } }; };
  const wait = () => { let go; const p = new Promise(r => { go = r; }); return { p, go }; }, waiting = async () => { for (let i = 0; i < 30; i++) await tick(); };
  const blob = s => 'v1.' + s[0].repeat(16) + '.' + s.padEnd(30, 'x'), PRIV1 = blob('Privatepriceandvinone'), PUB1 = blob('Nopriceandvinone'), PRIV2 = blob('Wprivatepriceandvintwo');
  const st = x => (x && x.stale) | 0, what = r => r && { sold_pub: r.sold_pub, sold_for: r.sold_for, sec: r.sec === PRIV1 ? 'private price, vin one' : r.sec === PUB1 ? 'no price, vin one' : r.sec === PRIV2 ? 'private price, vin two' : r.sec };
  const start = async (key, fields) => { const u = account(key), a = device(u), id = 'race' + n; await a.pull(); a.change(id, Object.assign({ name: '2005 ford gt', status: 'sold', sold_on: '2026-03-14', sold_pub: 310000 }, fields || {})); await a.sync(); return { u, id }; };

  for (const key of [false, true]) { const { u, id } = await start(key, key ? { sec: PUB1 } : {}), P = device(u), Q = device(u); await P.pull(); await Q.pull();
    Q.change(id, { sold_pub: 545000, name: '2005 ford gt heritage' }); P.change(id, key ? { sold_pub: null, sec: PRIV1 } : { sold_pub: null, sold_for: 310000 });
    const h = wait(), qs = Q.sync({ hold: h.p }); await waiting(); const ps = await P.sync(); h.go(); const qk = await qs, r = row(id), v = await seen(u);
    ok(r.sold_pub === null && (key ? r.sec === PRIV1 : r.sold_for === 310000), (key ? 'a locked account: ' : '') + 'two saves at once, one making the price private while the other (a new public amount) waits between its read and its write: the price stays private' + (key ? ', never public beside the private one in the blob' : ''), what(r));
    ok(!st(ps) && st(qk) === 1, (key ? 'a locked account: ' : '') + 'the save that waited is told its price was left out; the other is told nothing', [ps, qk]);
    ok(r.name === '2005 ford gt heritage' && v.sold_pub === undefined, (key ? 'a locked account: ' : '') + 'the rest of the save that waited is written, and a visitor gets no sold price', [r.name, v.sold_pub]); }
  { const { u, id } = await start(false), P = device(u), Q = device(u); await P.pull(); await Q.pull();
    P.change(id, { sold_pub: null, sold_for: 310000 }); Q.change(id, { sold_pub: 545000 });
    const h = wait(), ps = P.sync({ hold: h.p }); await waiting(); const qk = await Q.sync(); h.go(); const pk = await ps, r = row(id);
    ok(r.sold_pub === 545000 && r.sold_for === null && st(pk) === 1 && !st(qk), 'the other way round: the new public amount, written first, stands, and the save making it private (made from the copy before) is told it was left out', [what(r), pk, qk]); }
  for (const vinFirst of [true, false]) { const { u, id } = await start(true, { sold_pub: null, sec: PRIV1 }), A = device(u), B = device(u); await A.pull(); await B.pull();
    A.change(id, { sec: PRIV2 }); B.change(id, { sold_pub: 310000, sec: PUB1 });   // (a vin changed on one device; the price made public on another, its blob locked again from its own copy)
    const h = wait(), late = (vinFirst ? B : A).sync({ hold: h.p }); await waiting(); const firstK = await (vinFirst ? A : B).sync(); h.go(); const lateK = await late, r = row(id);
    if (vinFirst) ok(r.sec === PRIV2 && r.sold_pub === null && !st(firstK) && st(lateK) === 1, 'a vin changed while a price made public on another device (its blob locked from the older copy) waits: the newer blob stays, the price stays private, and the one that waited is told', [what(r), firstK, lateK]);
    else ok(r.sec === PUB1 && r.sold_pub === 310000 && !st(firstK) && st(lateK) === 1, 'the other way round: the price made public stands, and the vin change that waited (its blob holding the private price) is told it was left out, never a second price beside the public one', [what(r), firstK, lateK]); }
  for (const how of ['in one save', 'in two saves', 'after the first save’s answer was lost']) { const { u, id } = await start(false), D = device(u), E = device(u); await D.pull(); await E.pull();
    D.change(id, { sold_pub: 600000 }); D.change(id, { sold_pub: 610000 });   // (waiting: the device is offline)
    E.change(id, { sold_pub: null, sold_for: 310000 }); await E.sync();   // (another device makes the price private)
    let told = 0;
    if (how === 'in one save') told += st(await D.sync());
    else if (how === 'in two saves') { told += st(await D.sync({ n: 1 })); told += st(await D.sync({ n: 1 })); }
    else { await D.sync({ n: 1, lost: true }); told += st(await D.sync()); }
    const r = row(id), v = await seen(u);
    ok(r.sold_pub === null && r.sold_for === 310000 && v.sold_pub === undefined && told >= 1, 'an offline device’s two new public amounts, sent ' + how + ' after another device made the price private: neither is written, a visitor gets none, and the device is told', [what(r), v.sold_pub, told]); }
  { const { u, id } = await start(false), D = device(u), E = device(u); await D.pull(); await E.pull();
    D.change(id, { sold_pub: 600000 }); D.change(id, { name: '2005 ford gt heritage' });
    E.change(id, { sold_pub: null, sold_for: 310000 }); await E.sync();
    const k = await D.sync(), r = row(id);
    ok(r.sold_pub === null && r.name === '2005 ford gt heritage' && st(k) === 1, 'after a change left out, a later change of something else is written', [what(r), r.name, k]);
    D.change(id, { sold_pub: 650000 }); const k2 = await D.sync(), r2 = row(id);
    ok(r2.sold_pub === 650000 && !st(k2), 'and once the device has the server’s copy again, its next change of the price is written', [what(r2), k2]); }
  // a car taken out of sold, or saved with its status, by a change whose locked fields were left out: the mark it leaves (if any) is never that change's own, so the
  // change after it is left out too, sent in the same save, in a save of its own, or after an answer that was lost
  const D1 = blob('Dstaleone'), D2 = blob('Dstaletwo'), told = async (D, how) => { let n = 0;
    if (how === 'in one save') n += st(await D.sync());
    else if (how === 'in two saves') { n += st(await D.sync({ n: 1 })); n += st(await D.sync({ n: 1 })); }
    else { await D.sync({ n: 1, lost: true }); n += st(await D.sync()); }
    return n; }, HOWS = ['in one save', 'in two saves', 'after the first save’s answer was lost'];
  for (const how of HOWS) { const { u, id } = await start(true, { sold_pub: null, sec: PUB1 }), D = device(u), E = device(u); await D.pull(); await E.pull();
    E.change(id, { sold_pub: null, sec: PRIV1 }); await E.sync();   // (another device keeps a private price, in its locked fields)
    D.change(id, { status: 'active', sold_on: null, sec: D1 }); D.change(id, { status: 'sold', sold_on: '2026-03-14', sold_pub: 610000, sec: D2 });   // (offline: taken out of sold, then sold again with a public amount)
    const n = await told(D, how), r = row(id), v = await seen(u);
    ok(r.sold_pub === null && r.sec === PRIV1 && v.sold_pub === undefined && n >= 2, 'an offline device takes a sold car out of sold (its locked fields left out), then sells it again with a public amount, sent ' + how + ': the price stays private, the newer locked fields stay, a visitor gets none, and both are said', [what(r), v.sold_pub, n]); }
  for (const how of HOWS) { const { u, id } = await start(true, { status: 'active', sold_on: null, sold_pub: null, sec: PUB1 }), D = device(u), E = device(u); await D.pull(); await E.pull();
    E.change(id, { status: 'active', sec: PRIV2 }); await E.sync();   // (another device changes the vin)
    D.change(id, { status: 'active', sec: D1 }); D.change(id, { status: 'active', sec: D2 });   // (offline: two saves of the vin, each with its status, as the editor sends them)
    const n = await told(D, how), r = row(id);
    ok(r.sec === PRIV2 && n >= 2, 'a car that isn’t sold, two changes of its locked fields made from an older copy, sent ' + how + ': neither is written over the newer ones, and both are said', [what(r), n]); }
  { const { u, id } = await start(true, { status: 'active', sold_on: null, sold_pub: null, sec: PUB1 }), A = device(u), B = device(u); await A.pull(); await B.pull();
    A.change(id, { status: 'active', name: '2005 ford gt heritage' }); await A.sync();   // (a save of something else on one device, its status with it, as the editor's every save)
    B.change(id, { status: 'active', sec: PRIV2 }); const k = await B.sync(), r = row(id);
    ok(r.sec === PRIV2 && r.name === '2005 ford gt heritage' && !st(k), 'a car that isn’t sold, saved on one device with its status: its locked fields changed next on another device are written, not turned away', [what(r), r.name, k]); }
  // a change left out, its answer lost: sent again, it's said again, and the page is never left showing it as saved
  for (const kind of ['made private', 'given a new public amount']) { const { u, id } = await start(false), D = device(u), E = device(u); await D.pull(); await E.pull();
    if (kind === 'made private') { E.change(id, { sold_pub: 545000 }); await E.sync(); D.change(id, { sold_pub: null, sold_for: 310000 }); }
    else { E.change(id, { sold_pub: null, sold_for: 310000 }); await E.sync(); D.change(id, { sold_pub: 600000 }); }
    await D.sync({ lost: true }); const k = await D.sync(), r = row(id), mine = D.copy(id);
    ok(st(k) === 1 && (k.staleQ || []).length === 1 && mine.sold_pub === r.sold_pub && r.sold_pub === (kind === 'made private' ? 545000 : null), 'a price ' + kind + ' on a device whose copy was older, left out, its answer lost: sent again, it’s said to be left out again, and the device’s copy is the server’s', [k, what(r), mine.sold_pub]); }
  { const { u, id } = await start(true, { sold_pub: null, sec: PRIV1 }), D = device(u); await D.pull();
    D.change(id, { sold_pub: 610000 }); await D.sync({ lost: true }); const k = await D.sync(), r = row(id);   // (made public with no blob locked again: skipped.lock)
    ok(k.lock === 1 && (k.lockQ || []).length === 1 && r.sold_pub === null, 'a price made public over locked fields the device couldn’t lock again, its answer lost: sent again, it’s said again', [k, what(r)]); }
  // a save of many changes from the page's own queue, each with its mark: every statement it makes binds 100 values at most (d1's limit, kept by the stand-in
  // above), so 26, 30 or 100 changes are written whole, and sent again (the answer lost) are written once
  for (const n of [26, 30, 100]) { const u = account(false), D = device(u); await D.pull(); let err = '', k = {};
    for (let i = 0; i < n; i++) D.change('many' + n + 'x' + i + 'u' + u.id, { name: '2020 car ' + i });
    try { await D.sync({ lost: true }); k = await D.sync(); } catch (e) { err = String(e && e.message || e); }
    const rows = sq.prepare('SELECT COUNT(*) AS c FROM vehicles WHERE user_id = ?').get(u.id).c, marks = sq.prepare('SELECT COUNT(*) AS c FROM applied WHERE user_id = ?').get(u.id).c;
    ok(!err && rows === n && marks === n && !st(k), 'a save of ' + n + ' changes from the page’s own queue, its answer lost and sent again: all ' + n + ' written once, each mark kept', [err, rows, marks]); }

  // a save sends only what was changed: a page left open since before another device's change never takes that change back. what the editor holds now, against what it
  // held as it opened, is what a page sends (vChanged)
  group = 'a save sends only what was changed';
  const page = pageLoad(pageStore(), { lower: true }), jo = x => JSON.parse(x || 'null'), spec = o => Object.assign({ miles: null, transmission: '', engine: '', unit: '', wheel: null, brake: null }, o);
  const edit = (d, id, was, now) => d.change(id, page.vChanged(json(Object.assign({}, was, now)), json(was)));
  { const u = account(false), id = 'part' + n, P = device(u), Q = device(u), held = { name: '2009 porsche 911 turbo', paint: '#111111', paint_name: null, status: 'active', sold_on: null, price: 10000, bought: '2020-01-01', specs: spec({ transmission: '6-speed manual', wheel: ['#c0c0c0', 'silver'] }) };
    await P.pull(); P.change(id, held); await P.sync(); await Q.pull();
    edit(Q, id, held, { name: '2009 porsche 911 turbo cabriolet', price: 12500, bought: '2021-06-15', paint: '#df021b', paint_name: 'guards red', specs: spec({ transmission: '6-speed manual', wheel: ['#222222', 'black'] }) }); await Q.sync();
    const o = edit(P, id, held, { specs: spec({ transmission: '6-speed manual', wheel: ['#c0c0c0', 'silver'], engine: '3.8-liter flat six' }) });
    ok(JSON.stringify(o.fields) === '{"specs":{"engine":"3.8-liter flat six"}}' && P.copy(id).specs.wheel[1] === 'silver', 'an engine typed on a page left open: only the engine is sent, and the page still shows the rest', [o.fields, P.copy(id).specs]);
    await P.sync(); const r = row(id), s = jo(r.specs);
    ok(s.engine === '3.8-liter flat six' && s.wheel[1] === 'black' && s.transmission === '6-speed manual', 'the engine is saved, and the wheels another device had changed meanwhile stay', s);
    ok(r.name === '2009 porsche 911 turbo cabriolet' && r.price === 12500 && r.bought === '2021-06-15' && r.paint === '#df021b' && r.paint_name === 'guards red', 'so do the name, price, date and color changed there', [r.name, r.price, r.bought, r.paint, r.paint_name]);
    P.change(id, { specs: { wheel: ['#333333', 'graphite'] } }); P.change(id, { specs: { engine: null } }); await P.sync(); const s2 = jo(row(id).specs);
    ok(s2.wheel[1] === 'graphite' && s2.engine === '' && s2.transmission === '6-speed manual', 'two changes to the specs in one save: both kept, and one taken off is gone', s2);
    P.change(id, { specs: spec({ engine: 'flat six' }) }); await P.sync(); const s3 = jo(row(id).specs);
    ok(s3.engine === 'flat six' && s3.wheel === null && s3.transmission === '', 'specs sent whole, as an older page sends them, still take the place of the saved ones', s3);
    P.change(id, { specs: { engine: null } }); await P.sync(); ok(row(id).specs === null, 'the last one taken off leaves none', row(id).specs); }
  { const u = account(false); sq.prepare("UPDATE users SET kind = 'dealer' WHERE id = ?").run(u.id); const id = 'part' + n, P = device(u), Q = device(u), list = o => Object.assign({ miles: 1200, stock: 'a1', unit: '', transmission: 'pdk', engine: '', url: '', wheel: ['#222222', 'black'], brakes: 's', brake: null, x: ['roof', 'black', '#111111'] }, o);
    const held = { name: '2016 porsche 911 r', status: 'active', sold_on: null, price: null, dealer: list() }; await P.pull(); P.change(id, held); await P.sync(); await Q.pull();
    edit(Q, id, held, { price: 500000, dealer: list({ miles: 1500, brakes: '', brake: ['#abcdef', 'riviera blue'] }) }); await Q.sync();
    edit(P, id, held, { dealer: list({ engine: '4.0-liter flat six', x: ['roof', 'black', ''] }) }); await P.sync(); const d = jo(row(id).dealer);
    ok(d.engine === '4.0-liter flat six' && d.miles === 1500 && d.stock === 'a1' && d.wheel[1] === 'black' && d.brakes === '' && d.brake[1] === 'riviera blue' && d.x.length === 2 && row(id).price === 500000, 'a dealer’s listing the same way: the engine and the custom row’s color changed on one device, the miles, brakes and price on another, all kept', [d, row(id).price]); }
  { const u = account(false), id = 'part' + n, P = device(u), Q = device(u), it = () => sq.prepare('SELECT name, price, date, ord FROM items WHERE id = ?').get('i' + id), item = (d, fields) => { d.item('i' + id, Object.assign({ vehicle: id }, fields)); return d.sync(); };
    await P.pull(); P.change(id, { name: '2003 bmw m3' }); await item(P, { name: 'new clutch', price: 900, date: null }); await Q.pull();
    await item(Q, { price: 950 }); await item(P, { name: 'clutch and flywheel' }); await item(P, { ord: 2 });
    ok(JSON.stringify(it()) === '{"name":"clutch and flywheel","price":950,"date":null,"ord":2}', 'an item’s change keeps what it doesn’t name: the price another device changed, and no date where it had none', it());
    await item(P, { price: null }); await item(P, { date: '2024-05-06' }); ok(JSON.stringify(it()) === '{"name":"clutch and flywheel","price":null,"date":"2024-05-06","ord":2}', 'a price sent empty is taken off, and a date picked later is saved', it()); }

  // private fields locked with a key the account no longer has: another device started fresh while these changes waited here, on a page left open or closed and opened again
  group = 'private fields locked with an old key';
  const K1 = blob('Recoverykeyone'), K2 = blob('Fecoverykeytwo'), fresh = (u, k) => { sq.prepare('UPDATE users SET dk_recx = ? WHERE id = ?').run(k, u.id); sq.prepare('UPDATE vehicles SET sec = NULL, sold_tag = ? WHERE user_id = ?').run('fresh.' + (++n), u.id); };
  // (older: left waiting by a page from before changes named their key. as it opens, this version names the one the saved copy had when they were locked)
  for (const again of [false, true, 'older']) { const u = account(true), id = 'key' + n, add = 'new' + n, D = device(u, again === 'older' ? '' : K1); sq.prepare('UPDATE users SET dk_recx = ? WHERE id = ?').run(K1, u.id);
    await D.pull(); D.change(id, { name: '2005 ford gt', sec: PUB1 }); const k0 = await D.sync(); ok(!st(k0) && row(id).sec === PUB1, 'locked with the account’s key: saved' + (again === 'older' ? ' (by a page that names no key, then closed)' : again ? ' (then the page is closed)' : ''), [k0, what(row(id))]);
    D.change(id, { name: '2005 ford gt heritage', sec: PRIV1 }); D.change(add, { name: '1990 honda civic', sec: PRIV1 }); D.change(add, { price: 4000, sec: PRIV2 });   // (offline)
    fresh(u, K2); const E = again ? await D.reopen(again === 'older' && { username: u.name, dk: { recx: K1 } }) : D, k = await E.sync(), a = row(id), b = row(add);
    ok(a.sec === null && b.sec === null && st(k) === 3, (again === 'older' ? 'the changes left by an older version, the page opened again in this one' : again ? 'the page closed and opened again before it’s back online' : 'back online') + ' after a start fresh on another device: nothing locked with the old key is written, on a vehicle already there or one added offline, and all three are said', [what(a), what(b), k]);
    ok(a.name === '2005 ford gt heritage' && b.name === '1990 honda civic' && b.price === 4000, 'the rest of those changes is saved', [a.name, b.name, b.price]);
    const F = device(u, K2); await F.pull(); F.change(add, { sec: PRIV2 }); const k2 = await F.sync(); ok(!st(k2) && row(add).sec === PRIV2, 'and the new key locks them', [k2, what(row(add))]); }
  { const u = account(true), D = device(u); await D.pull(); const o = D.change('old' + n, { name: '1999 bmw m3', sec: PUB1 }); sq.prepare('UPDATE users SET dk_recx = ? WHERE id = ?').run(K1, u.id); const k = await D.sync();
    ok(!('key' in o) && !st(k) && row('old' + (n)).sec === PUB1, 'an account whose copy of its recovery key was first made after the change: the change names no key, and is saved', [o.key, k]); }

  // a garage of 122 made a dealer's, and back, through the admin's own route, with the 50 queries a request gets on cloudflare's free plan (a worker run on this
  // computer has no such limit). first with one of its writes refused: nothing may have changed, or the next press, finding the account switched, would leave the rest
  group = 'a large garage made a dealer’s';
  { const u = account(false), boss = account(false), key = crypto.randomBytes(32).toString('hex'), t0 = Date.now(), cars = Array.from({ length: 122 }, (_, i) => 'lot' + i + 'u' + u.id);
    sq.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(boss.id); sq.prepare('INSERT INTO sessions (token_hash, user_id, created, last_seen) VALUES (?, ?, ?, ?)').run(crypto.createHash('sha256').update(key).digest('hex'), boss.id, t0, t0);
    for (let i = 0; i < cars.length; i += 100) await sv.applyOps(db, u.id, cars.slice(i, i + 100).map(id => ({ kind: 'vehicle', id, fields: { name: '2016 bmw m4', specs: { engine: '3.0-liter twin-turbo inline six', transmission: '6-speed manual', wheel: ['#111111', 'black'] } } })));
    const press = async on => { const later = [], ce = console.error; d1Of.left = D1_ASKS; console.error = () => {};   // (a refused write is logged by the server: not a line of the tests')
      try { const r = await sv.worker.fetch(new Request('https://site.test/api/admin/dealer', { method: 'POST', headers: { 'content-type': 'application/json', cookie: '__Host-lh=' + key }, body: JSON.stringify({ username: u.name, on }) }), { DB: db }, { waitUntil: p => later.push(p) });
        const j = await r.json(); await Promise.all(later); return Object.assign({ asked: D1_ASKS - d1Of.left }, j); } finally { d1Of.left = null; console.error = ce; } };
    const now = () => ({ kind: sq.prepare('SELECT kind FROM users WHERE id = ?').get(u.id).kind, listed: cars.filter(id => { const d = jo(row(id).dealer); return d && /inline six/.test(d.engine) && d.transmission === '6-speed manual' && d.wheel[1] === 'black'; }).length }), specs = () => JSON.stringify(cars.map(id => row(id).specs)), was = specs();
    sq.exec("CREATE TEMP TRIGGER refused BEFORE UPDATE OF dealer ON vehicles WHEN NEW.id = '" + cars[60] + "' BEGIN SELECT RAISE(ABORT, 'refused'); END"); const no = await press(true), n0 = now(); sq.exec('DROP TRIGGER refused');
    ok(!no.ok && n0.kind === null && n0.listed === 0, 'one vehicle’s write refused: the admin is told it failed, and nothing has changed, neither the account nor any vehicle', [no, n0]);
    const yes = await press(true), n1 = now();
    ok(yes.ok && n1.kind === 'dealer' && n1.listed === 122, 'pressed again: a dealer’s, and all 122 vehicles have their engine, transmission and wheels in their listings, in ' + yes.asked + ' queries of the 50', [yes, n1]);
    const back = await press(false); ok(back.ok && now().kind === null && specs() === was, 'and turned back: all 122 as they were, in ' + back.asked + ' queries', [back, now()]); }

  ok(d1Of.most > 0 && d1Of.most <= D1_BINDS, 'no statement a save made in these checks binds more than d1’s 100 values (the most: ' + d1Of.most + ')', d1Of.most);
}

// the page's side of the shared colors: what the admin's review leaves out, each make's colors apart, wheels apart from paints, and a csv's colors
function colorCheck(){
  group = 'the page: shared colors';
  let t; try { t = pageLoad(pageStore(), { lower: true }); } catch (e) { ok(false, 'the page loads for the color checks', String(e)); return; }
  if (!t.sugOf || !t.site) { ok(false, 'the page has the color review’s functions', Object.keys(t).filter(k => t[k] === undefined)); return; }
  const hx = (L, n) => ((L.find(p => p[0] === n) || [])[1] || '').toLowerCase(), set = dc => t.site({ dcolors: dc }), red = hx(t.EXT_COLORS, 'red'), known = t.PTS.find(p => /^#[0-9a-f]{6}$/i.test(p[1]) && !t.EXT_COLORS.some(c => c[0] === p[0]));
  set({ e: [], i: [], w: [] });
  ok(t.sugOf(['e', '', known[0], known[1].toLowerCase()]) === null, 'a color the list has with that hex (one picked from the picker) is not offered', known);
  { const c = t.sugOf(['e', '', known[0], '#010203']); ok(c && c.cur === known[1].toLowerCase() && c.h === '#010203', 'a known name with another hex is offered beside the list’s hex', c); }
  { const c = t.sugOf(['e', 'testmake', 'a paint nobody has', '#010203']); ok(c && c.cur === '' && c.mk === 'testmake' && c.l === 'e', 'a new name is offered as new, for its make', c); }
  ok(red && t.sugOf(['e', '', 'arena red test', red]) === null && t.sugOf(['i', '', 'arena red test hide', hx(t.INT_COLORS, 'red') || red]) === null && t.sugOf(['w', '', 'arena red test', red]) === null, 'a name saved with only its color word’s basic dot (what an import gives a name it doesn’t know) is not offered', red);
  ok(t.sugOf(['e', '', 'red', '#990000']) === null && t.sugOf(['w', '', 'silver', '#c4c7c9']) === null && t.sugOf(['i', '', 'red', '#990000']) === null, 'a color named by a basic color word alone (a sampled "silver" wheel) is not offered');
  { const a = t.WHEEL_PTS[1]; ok(t.sugOf(['w', '', '20" ' + a[0], a[1].toLowerCase()]) === null && t.sugOf(['w', '', '20" ' + a[0], '#010203']) !== null, 'a wheel’s finish with its size, saved with the finish’s own hex, is not offered; with a hex of its own it is', a); }
  // a csv's colors
  { const csv = (h, r) => t.csvGarage(h.join(',') + '\r\n' + r.join(',') + '\r\n').cars[0], c1 = csv(['vehicle', 'exterior', 'exterior hex'], ['2020 testmake csv', known[0], '#0a0a0a']), c2 = csv(['vehicle', 'exterior'], ['2020 testmake csv', known[0]]), c3 = csv(['vehicle', 'exterior'], ['2020 testmake csv', 'arena red test']);
    ok(c1.f.paint === '#0a0a0a' && c1.f.paint_name === known[0], 'a csv’s own hex is the car’s color, whatever the lists have for that name', c1.f);
    ok(c2.f.paint.toLowerCase() === known[1].toLowerCase() && t.sugOf(['e', 'testmake', known[0], c2.f.paint.toLowerCase()]) === null, 'a csv’s name with no hex still takes the list’s, and that is not offered', c2.f);
    ok(c3.f.paint === red && c3.f.paint_name === 'arena red test' && t.sugOf(['e', 'testmake', 'arena red test', c3.f.paint]) === null, 'a csv’s name the lists don’t have keeps its color word’s dot, and that is not offered', c3.f); }
  // each make's own
  set({ e: [['iso test', '#111111', 'mercedes']], i: [], w: [] }); const b0 = hx(t.ptsAll('bmw'), 'iso test');
  set({ e: [['iso test', '#111111', 'mercedes'], ['iso test', '#222222', 'audi']], i: [], w: [] });
  ok(b0 === '#111111' && hx(t.ptsAll('bmw'), 'iso test') === '#111111' && hx(t.ptsAll('audi'), 'iso test') === '#222222' && hx(t.ptsAll('mercedes'), 'iso test') === '#111111', 'a color approved for one more make changes no other make’s: each of the two has its own, a third keeps what it had', [b0, hx(t.ptsAll('bmw'), 'iso test')]);
  { const own = t.makeOwn('bmw')[0]; if (own) { set({ e: [[own[0], '#123456', 'mercedes'], [own[0], '#654321']], i: [], w: [] });
      ok(hx(t.ptsAll('bmw'), own[0]) === own[1].toLowerCase() && hx(t.ptsAll('mercedes'), own[0]) === '#123456' && hx(t.ptsAll(''), own[0]) === '#654321', 'a make’s own paint keeps its hex when another make’s, or the main list’s, color of that name is approved', [own, hx(t.ptsAll('bmw'), own[0])]); } }
  set({ e: [[known[0], '#abcdef', 'mercedes']], i: [], w: [] });
  ok(hx(t.ptsAll(''), known[0]) === known[1].toLowerCase() && hx(t.ptsAll('bmw'), known[0]) === known[1].toLowerCase() && hx(t.ptsAll('mercedes'), known[0]) === '#abcdef', 'a make’s color under a main-list name is that make’s alone', known);
  // wheels apart
  { const a = t.WHEEL_PTS[1], p0 = hx(t.ptsAll(''), known[0]), i0 = JSON.stringify(t.intAll(''));
    set({ e: [], i: [], w: [[known[0], '#0f0f0f'], [a[0], '#0e0e0e', 'bmw'], ['a wheel finish of its own', '#0d0d0d']] });
    ok(hx(t.wheelPts(''), known[0]) === '#0f0f0f' && hx(t.ptsAll(''), known[0]) === p0 && JSON.stringify(t.intAll('')) === i0 && !t.ptsAll('').some(p => p[0] === 'a wheel finish of its own'), 'a wheel finish under a paint’s name is the wheels’ alone: the paint and the interiors are as they were', [hx(t.wheelPts(''), known[0]), p0]);
    ok(hx(t.wheelPts('bmw'), a[0]) === '#0e0e0e' && hx(t.wheelPts(''), a[0]) === a[1].toLowerCase() && hx(t.wheelPts('audi'), a[0]) === a[1].toLowerCase(), 'a make’s wheel finish is that make’s alone', a);
    const c = t.csvGarage('vehicle,exterior,wheels\r\n2020 testmake csv,' + known[0] + ',a wheel finish of its own\r\n').cars[0], f = t.csvFields(c, true);
    ok(f.dealer && f.dealer.wheel && f.dealer.wheel[0] === '#0d0d0d', 'an approved wheel finish is found by a csv’s wheels column at once', f.dealer); }
  // a dealer's car saved with a color's name and no color: what the editor fills in with its next save
  { const car = '2022 ferrari test', a = t.WHEEL_PTS[1];
    set({ e: [['ghost paint', '#aa0001', 'ferrari']], i: [['ghost hide', '#aa0002', 'ferrari']], w: [['ghost wheel', '#aa0003', 'ferrari']] });
    ok(t.nameHex('e', 'ghost paint', car) === '#aa0001' && t.nameHex('i', 'ghost hide', car) === '#aa0002' && t.nameHex('w', 'ghost wheel', car) === '#aa0003', 'a name the lists have for that make and kind gives its hex: paint, interior and wheels', [t.nameHex('e', 'ghost paint', car), t.nameHex('i', 'ghost hide', car), t.nameHex('w', 'ghost wheel', car)]);
    ok(t.nameHex('e', 'pts ghost paint', car) === '#aa0001' && t.nameHex('e', ' Ghost Paint ', car) === '#aa0001' && t.nameHex('w', '20" ghost wheel', car) === '#aa0003' && t.nameHex('w', '19" ' + a[0], car) === a[1].toLowerCase() && t.nameHex('e', known[0], car) === known[1].toLowerCase(), 'the name is read as an import reads it: without its program’s word, a wheel’s without its size, and the built-in lists too');
    ok(t.nameHex('e', 'arena red test', car) === '' && t.nameHex('i', 'black nappa test', car) === '' && t.nameHex('w', 'silver forged test', car) === '' && t.nameHex('e', '', car) === '' && t.nameHex('e', '#aa0001', car) === '', 'a name no list has gives nothing: never the basic dot of a color word in it', [t.nameHex('e', 'arena red test', car), t.nameHex('i', 'black nappa test', car)]);
    ok(t.nameHex('e', 'ghost paint metallic', car) === '' && t.nameHex('e', 'ghost', car) === '' && t.nameHex('i', 'ghost hide leather', car) === '', 'only the whole name: a longer or shorter one gives nothing');
    ok(t.nameHex('w', 'ghost paint', car) === '' && t.nameHex('e', 'ghost wheel', car) === '' && t.nameHex('i', 'ghost paint', car) === '' && t.nameHex('e', 'ghost hide', car) === '', 'a paint’s name gives wheels and interiors nothing, and theirs give a paint nothing');
    const ed = fs.readFileSync([DIR, path.join(DIR, '..')].map(d => path.join(d, 'app/js/17-vehicle-sheet.js')).find(f => fs.existsSync(f)), 'utf8');   // (a site laid over the main build has the editor in the folder above)
    ok(/paint: ext\(\) \|\| extFill/.test(ed) && /int\(\) \|\| \(DLR \? nameHex\('i'/.test(ed) && /pk\(\) \|\| \(l && DLR \? nameHex\(l/.test(ed), 'the editor asks for a name’s hex only where the car has no color of its own (a picked or saved color comes first), and only on a dealer’s car'); }
  // a dealer's custom row with no color of its own whose value is a color's name: the dot the card draws for it
  { const car = '2022 ferrari test', bl = hx(t.EXT_COLORS, 'black');
    set({ e: [['ghost roof', '#aa0004', 'ferrari'], ['ghost gray', '#aa0006', 'ferrari']], i: [['ghost top', '#aa0005', 'ferrari']], w: [] });
    if (!t.xHex) ok(false, 'the page has the custom row’s color lookup'); else {
      ok(/^#[0-9a-f]{6}$/.test(bl) && t.xHex('black', car) === bl && t.xHex(' Black ', car) === bl, 'a value that is a basic color’s name gives the basic dot (not a paint list’s color of that name)', [t.xHex('black', car), bl, t.nameHex('e', 'black', car)]);
      ok(t.xHex('gray', car) === hx(t.EXT_COLORS, 'grey') && t.xHex('grey', car) === hx(t.EXT_COLORS, 'grey') && t.xHex('ghost grey', car) === '#aa0006' && t.xHex('ghost gray', car) === '#aa0006', '"gray" and "grey" are read as one, for a basic color and a named one', [t.xHex('gray', car), t.xHex('ghost grey', car)]);
      ok(t.xHex(known[0], car) === known[1].toLowerCase() && t.xHex('ghost roof', car) === '#aa0004', 'a value that is a named exterior color (the built-in list, or an approved color of the car’s make) gives its hex', [known, t.xHex(known[0], car), t.xHex('ghost roof', car)]);
      ok(t.xHex('black canvas', car) === '' && t.xHex('oak wood', car) === '' && t.xHex('ghost top', car) === '' && t.xHex('', car) === '' && t.xHex('#aa0004', car) === '', 'a longer value, a name no paint list has, an interior’s name, nothing and a hex give no dot', [t.xHex('black canvas', car), t.xHex('oak wood', car), t.xHex('ghost top', car)]); }
    const cd = fs.readFileSync([DIR, path.join(DIR, '..')].map(d => path.join(d, 'app/js/11-vehicle-card.js')).find(f => fs.existsSync(f)), 'utf8');
    ok(/\(hex6\(dlr\.x\[2\]\) \|\| xHex\(dlr\.x\[1\], v\.name\)\)/.test(cd), 'the card draws a custom row’s own color first, then its value’s, and the market flags before both');
    set({ e: [], i: [], w: [] }); }
  // a dealer's wrapped car, opened: the paint under the wrap is the first color row, before the interior, wheels and brakes (with all three, a fourth row);
  // the wrap is the line under the name, with no paint name too. a car with no wrap has no exterior row (its paint is that line)
  { const dw = x => t.normVeh(Object.assign({ name: '2019 lamborghini urus', status: 'sold', dealer: { miles: 12000, wheel: ['#111111', '23" gloss black'], brake: ['#7cb518', 'verde test'], engine: '4.0-liter twin-turbo v8', transmission: '8-speed automatic' } }, x));
    const card = v => { t.openVeh[v.id] = true; const h = t.vehCard(v, {}), at = h.indexOf('<div class="vbody">'); return { head: at < 0 ? h : h.slice(0, at), body: at < 0 ? '' : h.slice(at), ks: [...h.matchAll(/<div class="dcell"><span class="k">([^<]*)<\/span>/g)].map(m => m[1]).join() }; };
    const a = card(dw({ id: 'dwrap1', paint: '#0b0b0d', paint_name: 'nero test', wrap: '#151515', wrap_name: '3m satin black', interior: '#c9b394', interior_name: 'sabbia test' }));
    ok(a.ks === 'exterior,miles,interior,engine,wheels,trans,brakes,' && /<span class="k">exterior<\/span><span class="num"><small class="vpaint">.*?background:#0b0b0d.*?nero test/.test(a.body), 'a dealer’s wrapped car: its paint is the first color row, a fourth beside interior, wheels and brakes', a.ks);
    ok(/3m satin black wrap/.test(a.head) && !/nero test/.test(a.head), 'and the line under its name is the wrap’s', a.head.slice(-300));
    const b = card(dw({ id: 'dwrap2', paint: '#ffffff', wrap: '#151515', wrap_name: '3m satin black' }));
    ok(/3m satin black wrap/.test(b.head) && !/exterior/.test(b.ks), 'a wrap over a paint with no name: the wrap still under the name, no exterior row', b.ks);
    const c = card(dw({ id: 'dwrap3', paint: '#0b0b0d', paint_name: 'nero test', interior: '#c9b394', interior_name: 'sabbia test' }));
    ok(c.ks === 'interior,miles,wheels,engine,brakes,trans' && /nero test/.test(c.head), 'a dealer’s car with no wrap: its paint under the name, no exterior row', c.ks); }
  // a garage's "all in": what its current vehicles and their items came to, said only where more than half of those vehicles have a purchase price
  if (t.allIn && t.normVeh) {
    const g = ps => t.allIn(ps.map((p, i) => t.normVeh({ id: 'va' + i, name: '2004 volvo v70r', status: 'active', price: p, items: i ? [] : [{ id: 'ia', name: 'tires', price: 400 }] })));
    const yes = [[1000], [1000, null, 2000], [null, 1000, 2000], [null, 1000, 1000, null, 1000]].map(g), no = [[], [null], [0], [1000, null], [1000, null, null], [1000, null, null, 2000, null], [null, 1000, 2000, null]].map(g);
    ok(JSON.stringify(yes) === JSON.stringify([' · $1,400 all in', ' · $3,400 all in', ' · $3,400 all in', ' · $3,400 all in']), 'a garage where more than half of the vehicles have a price says what they all came to, items too', yes);
    ok(no.every(x => x === ''), 'one where half of them or fewer have one says no total', no); }
  // a black interior is told by its dot, not its name: never on a shut card, always in the opened one's interior row
  if (t.normVeh && t.vehCard && t.openVeh) {
    const car = (interior, interior_name, x) => t.normVeh(Object.assign({ id: 'vblk', name: '2014 mercedes-benz g550', paint: '#b3b59f', paint_name: 'test green', interior, interior_name, bought: '2020-11-10', status: 'active', items: [] }, x || {}));
    const draw = (v, on) => { t.openVeh.vblk = on; const h = t.vehCard(v, {}); t.openVeh.vblk = false; return h; }, times = (h, n) => h.split('>' + n + '<').length - 1;
    for (const [hex, n, x] of [['#191c1d', 'ebony'], ['#121210', 'nero'], ['#0a0a0a', 'basalt black'], ['#111111', 'black dakota leather, blue stitching'], ['#3a3a3a', 'black leather'], [null, 'black nappa leather'], ['#191c1d', 'ebony/ebony'], ['#111111', 'black/black'], ['#111111', 'nero/ebony', { interior2: '#1a1a1a' }]]) {
      const v = car(hex, n, x), shut = draw(v, false), o = draw(v, true);
      ok(!shut.includes(n) && times(o, n) === 1 && o.includes('<span class="k">interior</span>'), `a black interior (${n}, ${hex}) isn’t on the shut card, and is the opened one’s interior row, once`, [shut.includes(n), times(o, n)]); }
    for (const [hex, n, x] of [['#38261e', 'truffle brown'], ['#0f1a3a', 'midnight blue'], ['#34363a', 'charcoal test'], ['#270c15', 'claret'], ['#001226', 'oxford blue'], ['#3b0d17', 'black cherry'], ['#111111', 'black/red'], ['#111111', 'nero/rosso', { interior2: '#b3202a' }]]) ok(draw(car(hex, n, x), false).includes('>' + n + '<'), `an interior that isn’t black (${n}, ${hex}) is still on the shut card`);
    ok(/designo<\/b><\/span>black</.test(draw(car('#111111', 'designo black'), false)), 'a black interior with a program’s pill is still on the shut card, its pill with it');
    const st = draw(car('#191c1d', 'ebony', { accent: '#f7822c', accent_name: 'epic orange', accent_kind: 'stripes' }), true), dup = (/<ul class="list parts pdup">.*?<\/ul>/s.exec(st) || [''])[0];
    ok(/epic orange/.test(dup) && !/ebony/.test(dup), 'the opened card keeps the whole color line for a shut one that left its stripes out, with no black interior in it', dup.slice(0, 200)); }
  // a two-tone interior's two saved colors, and the color of a dealer's own row: drawn, and through a csv and back
  { set({ e: [], i: [], w: [] });
    const raw = { id: 'vtwo', name: '2023 lamborghini urus performante', paint: '#f2c230', paint_name: 'giallo auge', interior: '#1c2731', interior2: '#fd3c41', interior_name: 'black/red', status: 'active' };
    const two = t.normVeh(raw), one = t.normVeh({ ...raw, interior2: null, interior: '#8a5a3a', interior_name: 'brown' }), byName = t.normVeh({ ...raw, interior2: null, interior: '#111111', interior_name: 'black/carmine red' }), lone = t.normVeh({ ...raw, interior: null });
    const lt = t.paintLine(two), lo = t.paintLine(one), ln = t.paintLine(byName);
    ok(two.interior2 === '#fd3c41' && /linear-gradient\(to right, #1c2731 50%, #fd3c41 50%\)/.test(lt), 'two colors saved with the car are the dot’s halves, the first on the left, whatever its name says', lt);
    ok(one.interior2 === '' && /background:#8a5a3a/.test(lo) && !/linear-gradient/.test(lo), 'an interior of one color is drawn as before', lo);
    ok(byName.interior2 === '' && /linear-gradient\(to right/.test(ln) && !/#fd3c41/.test(ln), 'a split name with no second color saved is still split by its names', ln);
    ok(lone.interior2 === '', 'a second color with no first is none');
    const csv = (h, r) => t.csvGarage(h.join(',') + '\r\n' + r.join(',') + '\r\n').cars[0];
    const c2 = csv(['vehicle', 'exterior', 'interior', 'interior hex'], ['2023 lamborghini urus performante', known[0], 'black/red', '#1c2731 #fd3c41']), c1 = csv(['vehicle', 'exterior', 'interior', 'interior hex'], ['2020 test one', known[0], 'tan test', '#aa8855']), c0 = csv(['vehicle', 'exterior', 'interior', 'interior hex'], ['2020 test bad', known[0], 'tan test', '#aa8855 red']);
    ok(c2.f.interior === '#1c2731' && c2.f.interior2 === '#fd3c41' && c2.f.interior_name === 'black/red', 'a csv’s interior hex cell with two hexes is a two-tone interior under the cell’s name', c2.f);
    ok(c1.f.interior === '#aa8855' && !('interior2' in c1.f) && c1.f.interior_name === 'tan test' && !c0.f.interior2, 'one hex is one color as before, and a cell that isn’t two hexes is never two', [c1.f, c0.f]);
    const cus = v => { const c = csv(['vehicle', 'exterior', 'custom'], ['1953 chevrolet c3100', known[0], v]); return c.x.custom; };
    ok(JSON.stringify(cus('bed: oak wood #e2973a')) === '["bed","oak wood","#e2973a"]' && JSON.stringify(cus('soft top: black #343B4A')) === '["soft top","black","#343b4a"]' && JSON.stringify(cus('roof: carbon fiber #292929')) === '["roof","carbon fiber","#292929"]', 'a custom cell’s color is the hex after its value', cus('bed: oak wood #e2973a'));
    ok(JSON.stringify(cus('market: italy')) === '["market","italy",""]' && JSON.stringify(cus('market: poland')) === '["market","poland",""]', 'a custom cell with no color is its label and value, as before');
    ok(JSON.stringify([cus('code: 123456'), cus('paint: #a1b2c3'), cus('trim: red #fff'), cus('trim: red#a1b2c3'), cus('trim: red #a1b2c3 x'), cus('trim: red #a1b2cg')].map(x => x[1] + '|' + x[2])) === '["123456|","#a1b2c3|","red #fff|","red#a1b2c3|","red #a1b2c3 x|","red #a1b2cg|"]' && cus('no colon here') === null, 'what isn’t a color after a value stays the value’s own words: digits, a hex alone, three digits, no space, not at the end, not a hex', [cus('paint: #a1b2c3'), cus('trim: red #fff')]);
    // through the download and back, as a dealer's garage
    const S = t.S(), was = S.g; S.meta.owner = 'tester';
    S.g = { vehicles: [{ ...raw, dealer: { miles: 4100, wheel: [['#d2d9e4', '#1f282e'], 'fuchs'], brake: ['#ffce30', 'yellow'], x: ['bed', 'oak wood', '#e2973a'] } }, { id: 'vone', name: '2014 audi r8', paint: '#c8ccd0', paint_name: 'ice silver test', interior: '#111111', interior_name: 'black', status: 'active', dealer: { wheel: ['#1a1c25', 'black'], x: ['market', 'italy'] } }], items: [] };
    const text = t.garageCsv(t.garageVs(), t.CSV_DEALER), head = text.split('\r\n')[0].split(','), back = t.csvGarage(text).cars.map(c => t.csvFields(c, true)); S.g = was;
    const b0 = back.find(f => /urus/.test(f.name)) || {}, b1 = back.find(f => /r8/.test(f.name)) || {};
    ok(b0.interior === '#1c2731' && b0.interior2 === '#fd3c41' && b0.interior_name === 'black/red' && JSON.stringify(b0.dealer.x) === '["bed","oak wood","#e2973a"]', 'a two-tone interior and a custom row’s label, value and color come back from a download as they went', [b0.interior, b0.interior2, b0.dealer && b0.dealer.x]);
    ok(JSON.stringify(b0.dealer.wheel) === '[["#d2d9e4","#1f282e"],"fuchs"]' && JSON.stringify(b0.dealer.brake) === '["#ffce30","yellow"]' && JSON.stringify(b1.dealer.wheel) === '["#1a1c25","black"]', 'a car’s own hexes for a named preset (fuchs wheels, black wheels, yellow brakes) come back as the car’s own, not the preset’s', [b0.dealer.wheel, b0.dealer.brake, b1.dealer.wheel]);
    ok(b1.interior === '#111111' && !b1.interior2 && JSON.stringify(b1.dealer.x) === '["market","italy",""]', 'a one-color interior and a market row come back as they went', [b1.interior, b1.interior2, b1.dealer.x]);
    const tpl = (t.csvTpl ? t.csvTpl(true) : t.garageCsv([], t.CSV_DEALER)).split('\r\n')[0].replace(/^\ufeff/, '').split(','), n0 = t.csvTpl ? 32 : 31;   // (its 31, and "sold price public")
    ok(tpl.length === n0 && tpl.includes('interior hex') && tpl.includes('custom') && !tpl.some(h => /interior 2|custom hex|custom color/.test(h)), 'a dealer’s template has its ' + n0 + ' columns: the second interior color and the custom row’s color use the ones there', tpl.length); }
  // a two-tone paint, every mix of a known color (a basic dot's, the paint list's) and one of the car's own: the dot and the bar split top and bottom
  { group = 'the page: a two-tone paint';
    const pv = (paint, name, x) => t.normVeh(Object.assign({ id: 'vtt', name: '1941 cadillac imperial series 75 limousine', paint, paint_name: name, status: 'sold', items: [] }, x || {}));
    const pt = v => JSON.stringify(t.paintTwo(v)), dotOf = v => (t.paintLine(v).match(/<i style="background:([^"]*)"/) || [])[1] || '', barOf = v => { t.openVeh.vtt = false; return (t.vehCard(v, {}).match(/--pc:(#[0-9a-f]{6});--pc2:(#[0-9a-f]{6})/) || []).slice(1).join(' '); };
    const gb = t.paintTwo(pv('#df021b', 'guards red/black')) || [], gr = gb[0] || '', blk = gb[1] || '', red = hx(t.EXT_COLORS, 'red'), wc = hx(t.EXT_COLORS, 'black'), own = '#6b1f2b', own2 = '#3c1f5a';
    ok(/^#[0-9a-f]{6}$/.test(gr) && /^#[0-9a-f]{6}$/.test(blk) && gr !== blk && /^#[0-9a-f]{6}$/.test(red) && pt(pv(red, 'red/black')) === JSON.stringify([red, blk]), 'default / default: two names the lists know are the halves, as before (a basic dot’s and the paint list’s)', [gb, t.paintTwo(pv(red, 'red/black'))]);
    const cd = pv(own, 'brandywine/black');
    ok(pt(cd) === JSON.stringify([own, blk]) && dotOf(cd) === `linear-gradient(${own} 50%, ${blk} 50%)` && barOf(cd) === own + ' ' + blk, 'custom / default: a first name the lists don’t have is the car’s own color, the second its name’s, on the dot and the bar', [t.paintTwo(cd), dotOf(cd), barOf(cd)]);
    const dc = pv(blk, 'black/brandywine', { paint2: own });
    ok(pt(dc) === JSON.stringify([blk, own]) && dotOf(dc) === `linear-gradient(${blk} 50%, ${own} 50%)` && pt(pv(own, 'black/brandywine')) === JSON.stringify([blk, own]), 'default / custom: the saved second color, or the car’s own color where it isn’t the known first’s', [t.paintTwo(dc), t.paintTwo(pv(own, 'black/brandywine'))]);
    const cc = pv(own, 'brandywine/plum test', { paint2: own2 });
    ok(pt(cc) === JSON.stringify([own, own2]) && dotOf(cc) === `linear-gradient(${own} 50%, ${own2} 50%)` && barOf(cc) === own + ' ' + own2, 'custom / custom: the car’s two saved colors are the halves', [t.paintTwo(cc), dotOf(cc), barOf(cc)]);
    ok(pt(pv(gr, 'guards red/black', { paint2: own2 })) === JSON.stringify([gr, own2]) && pt(pv(own, 'brandywine/black', { paint2: own2 })) === JSON.stringify([own, own2]), 'two saved colors come before the names, as a two-tone interior’s do', t.paintTwo(pv(gr, 'guards red/black', { paint2: own2 })));
    ok(t.paintTwo(pv('', 'brandywine/black')) === null && t.paintTwo(pv(wc, 'brandywine/black')) === null && !/linear-gradient/.test(dotOf(pv(wc, 'brandywine/black'))) && t.paintTwo(pv('', 'black/brandywine')) === null, 'a name with no color of its own (its color word’s dot, as a csv with no hex saves it) stays one color', [dotOf(pv('', 'brandywine/black')), dotOf(pv(wc, 'brandywine/black'))]);
    ok(t.paintTwo(pv(own, 'brandywine/plum test')) === null && t.paintTwo(pv(blk, 'black/brandywine')) === null && t.paintTwo(pv(own, 'brandywine', { paint2: own2 })) === null && t.paintTwo(pv(own, 'brandywine')) === null, 'two names the lists don’t have and one color saved, a saved color that is the known half’s own, and one name stay one color');
    const ww = pv('#df021b', 'guards red', { wrap: '#5a2a4a', wrap_name: 'plum wrap test/black', paint2: own2 });
    ok(barOf(ww) === '#5a2a4a ' + blk && dotOf(ww) === `linear-gradient(#5a2a4a 50%, ${blk} 50%)`, 'a wrap follows the same rule with its own color, and never takes the paint’s second color', [barOf(ww), dotOf(ww)]);
    { const v = pv(own, 'brandywine/plum test', { paint2: own2, wrap: '#5a2a4a', wrap_name: 'satin plum test' }); t.openVeh.vtt = true; const h = t.vehCard(v, {}); t.openVeh.vtt = false;
      ok(h.includes(`<span class="k">exterior</span>`) && h.includes(`linear-gradient(${own} 50%, ${own2} 50%)`) && !/--pc2/.test(h), 'under a wrap, the opened card’s exterior row is the two-tone paint; the bar is the wrap', h.slice(0, 200)); }
    const csv = (h, r) => t.csvGarage(h.join(',') + '\r\n' + r.join(',') + '\r\n').cars[0];
    const e2 = csv(['vehicle', 'exterior', 'exterior hex'], ['1941 cadillac test', 'brandywine/plum test', '#6b1f2b #3c1f5a']), e1 = csv(['vehicle', 'exterior', 'exterior hex'], ['1941 cadillac test', 'brandywine/black', '#6b1f2b']);
    ok(e2.f.paint === own && e2.f.paint2 === own2 && e2.f.paint_name === 'brandywine/plum test' && e1.f.paint === own && !('paint2' in e1.f) && e1.f.paint_name === 'brandywine/black', 'a csv’s exterior hex cell with two hexes is a two-tone paint under the cell’s name; one hex is one color, as before', [e2.f, e1.f]);
    const S = t.S(), was = S.g; S.meta.owner = 'tester';
    S.g = { vehicles: [{ id: 'vtt1', name: '1941 cadillac imperial series 75 limousine', paint: own, paint2: own2, paint_name: 'brandywine/plum test', status: 'active', items: [] }, { id: 'vtt2', name: '1941 cadillac test two', paint: own, paint_name: 'brandywine/black', status: 'active', items: [] }] };
    const back = t.csvGarage(t.garageCsv(t.garageVs())).cars.map(c => t.csvFields(c, false)); S.g = was;
    ok(back.length === 2 && back[0].paint === own && back[0].paint2 === own2 && back[0].paint_name === 'brandywine/plum test' && back[1].paint === own && !back[1].paint2 && back[1].paint_name === 'brandywine/black', 'a two-tone paint’s two colors come back from a download as they went', back.map(f => [f.paint, f.paint2, f.paint_name])); }
  // a name picked from the list never switches a program's pill on ("pts", "individual", "ad personam"...), on any make's car: a maker's list says what its program offers, not
  // how this car was ordered, so only its owner says it. a listed color brings its hex and its paint code, no program
  { group = 'the page: a color’s program'; set({ e: [], i: [], w: [] });
    const W = new Set(t.PROG_WORDS), mks = ['', ...Object.keys(t.MAKE_PTS)], by = mks.flatMap(mk => t.ptsAll(mk).filter(p => p.slice(1).some(x => W.has(x)) || t.progSplit(p[0], '2019 ' + (mk || 'porsche') + ' test')[0]).map(p => [mk, p[0]]));
    ok(mks.length > 10 && [['', 'speed yellow'], ['bmw', 'laguna seca blue'], ['audi', 'nogaro blue pearl effect'], ['lamborghini', 'viola pasifae'], ['mercedes', 'night black magno']].every(([mk, n]) => t.ptsAll(mk).some(p => p[0] === n)) && !by.length, 'no color in the list brings a program’s word with it, in its name or beside it, on any make’s car', by.slice(0, 5));
    const src = fs.readFileSync([DIR, path.join(DIR, '..')].map(d => path.join(d, 'app/js/14-colors.js')).find(f => fs.existsSync(f)), 'utf8'), pick = src.slice(src.indexOf('const choose = p =>'), src.indexOf('const own = () =>'));
    ok(pick.length > 200 && !/flagon|_flagBtns|_flagChange/.test(pick), 'and picking one leaves the pill as it was', pick.length);
    const w = n => t.progFor(n, 'paint'); ok([w('2002 bmw m3'), w('2000 – 2007 bmw f650gs'), w('2019 mercedes-benz g63'), w('2023 mercedes-benz g63'), w('1969 – 1973 porsche 911s')].join() === 'individual,individual,designo,manufaktur,pts', 'the pill to press offers the car’s own make’s word, a home page car with a range of years too', w('2000 – 2007 bmw f650gs'));
    const by1 = c => (t.ptsMatch(c)[0] || [])[0]; ok(by1('m2a') === 'lava orange' && by1('q0l4') === 'arancio anthaeus' && by1('448') === 'laguna seca blue', 'a paint code typed whole still finds its paint, on a car of another make too', ['m2a', 'q0l4', '448'].map(by1)); }
  // the color lists' arrow keys, with a stand-in for the page's keys: an editor's lists are made before it is on the page, and each keeps its own; closed, or another opened after it, none is left
  { group = 'the page: a color list’s arrow keys';
    const src = fs.readFileSync([DIR, path.join(DIR, '..')].map(d => path.join(d, 'app/js/09-vehicles.js')).find(f => fs.existsSync(f)), 'utf8'), at = src.indexOf('let WALKS = []');
    const on = new Set(), k = new Function('document', src.slice(at, src.indexOf('\n', src.indexOf('function walkAdd('))) + '\nreturn { walkAdd, walkPrune };')({ addEventListener: (e, f) => on.add(f), removeEventListener: (e, f) => on.delete(f) });
    const editor = () => { const l = ['exterior', 'interior', 'wheels', 'brakes'].map(() => ({ nl: { isConnected: false }, f: () => 0 })); k.walkPrune(); l.forEach(x => k.walkAdd(x.nl, x.f)); return l; }, show = (l, y) => l.forEach(x => { x.nl.isConnected = y; });
    const a = editor(), n0 = on.size; show(a, true); k.walkPrune(); ok(n0 === 4 && on.size === 4, 'every part of an editor keeps its arrow keys, not the last one made alone', [n0, on.size]);
    show(a, false); const b = editor(); ok(on.size === 4 && b.every(x => on.has(x.f)), 'one closed and another opened: only the open one’s are left', on.size);
    show(b, true); show(b, false); k.walkPrune(); ok(on.size === 0, 'and closed, none is left holding it', on.size);
    const ed = fs.readFileSync([DIR, path.join(DIR, '..')].map(d => path.join(d, 'app/js/17-vehicle-sheet.js')).find(f => fs.existsSync(f)), 'utf8'), i1 = ed.indexOf('walkPrune();'), i2 = ed.indexOf('const fit = twoUp(el)'); ok(i1 > 0 && i1 < i2, 'an editor clears the closed ones’ before its lists are made', [i1, i2]); }
  // the sort row goes when a vehicle is added or edited or an item is opened: left open on custom, a car just added was edited with its dots showing, and a press on them moved it
  { group = 'the page: sort, while something is added or edited';
    t.toggleSort(); const on = t.dragMode(); t.sortShut(); const off = t.dragMode(); t.sortShut(); ok(on === true && off === false && t.dragMode() === false, 'open on custom it has the dots, put away it has none, and putting it away again doesn’t open it', [on, off, t.dragMode()]);
    const fn = (f, n) => { const src = fs.readFileSync([DIR, path.join(DIR, '..')].map(d => path.join(d, 'app/js', f)).find(x => fs.existsSync(x)), 'utf8'), i = src.indexOf('\nfunction ' + n + '('), e = src.indexOf('\n}\n', i); return i < 0 ? '' : src.slice(i, e); };
    const add = fn('16-vehicle-side-cards.js', 'inlMerge').split('inlBusy = false; sortShut();').length - 1, ed = fn('17x-edit-in-the-card.js', 'vedOpen'), it = fn('17y-item-in-the-card.js', 'iedOpen'), at = ed.indexOf('sortShut();');
    ok(add === 2, 'adding a vehicle puts it away once the add card is up, with motion or without', add); ok(at > 0 && at < ed.indexOf('vedRun('), 'editing one does before the editor’s room is measured', at); ok(it.includes('sortShut();'), 'and so does opening an item'); }
  // the note under the profile's privacy switches: two lists, and nothing said twice or in the wrong one
  { group = 'the page: the privacy note';
    const names = { hide_prices: 'prices', hide_owned: 'time owned', hide_items: 'items', hide_plates: 'plates', hide_sold: 'sold vehicles' }, keys = Object.keys(names), bad = [];
    const say = h => h.replace(/<br>/g, '\n').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').split(/\n+/), has = (list, x) => new RegExp('(your|,|and) ' + x + '(,| and|$)').test(list);
    for (let n = 0; n < 32; n++) { const on = k => !!(n >> keys.indexOf(k) & 1); t.setMe({ username: 'note', ...Object.fromEntries(keys.map(k => [k, on(k)])) });
      const said = say(t.privHint(false)), [see, own] = said;
      if (said.length !== 2 || keys.some(k => has(on(k) ? see : own, names[k]) || !has(on(k) ? own : see, names[k])) || has(see, 'public sold prices') === on('hide_sold') || !['private sold prices', 'vin', 'title no', 'registration expiration date'].every(x => has(own, x) && !has(see, x))) bad.push(said); }
    ok(!bad.length, 'whatever is hidden, each thing is in the one list it belongs in, public sold prices with the sold vehicles they show with', bad.slice(0, 2));
    ok(say(t.privHint(true)).join() === 'others see: your color and username only', 'a private garage says the one line', say(t.privHint(true))); t.setMe(null); }
  // a page left open loads a newer version of itself when it's come back to, but not with the easter egg up: it took the egg away, and anything a site's own extra had on with it
  { group = 'the page: coming back to it'; const rest = t.freshBusy(); t.egg({}); const up = t.freshBusy(); t.egg(null);
    ok(rest === false && up === true && t.freshBusy() === false, 'a page doesn’t load a newer version of itself while the easter egg is up, and does once it’s gone', [rest, up]); }
  // the easter egg: the name turns into one color, and the gable over it was sometimes that same one
  { group = 'the page: the easter egg’s colors';
    const pal = t.eggHousePool(), near = (a, b) => t.cdist(a, b) <= 60, bad = [], pale = [];
    for (const one of pal) for (let i = 0; i < 60; i++) { const [g, r] = t.eggRoofs(one); if (!g || !r || near(g, one) || near(r, one) || near(g, r) || t.eggHueGap(g, one) < 30) bad.push([one, g, r]); }
    ok(!bad.length, 'whatever color the name becomes, its gable and its roof are clearly other ones, and not each other’s', bad.slice(0, 3));
    for (const wall of t.H_WALLS) for (let i = 0; i < 90; i++) { const f = [...t.houseSVG(i % 3 ? 130 : 80, 48.4, { roofH: 48.4, flatH: 40.6, gableW: 80, lap: 1, base: 38, family: 'inter', weight: 100, size: 44 }, 1, wall).matchAll(/fill="(#[0-9a-f]{6})"/g)].map(m => m[1]), rest = f.filter(c => c !== wall && !/^#(fff|33302e)/.test(c));
      if (f.length - rest.length < 1 || rest.length < 2 || rest.some(c => near(c, wall))) pale.push([wall, ...f].join(' ')); }
    ok(!pale.length, 'and a house of the street has no roof or door in its wall’s own color', pale.slice(0, 3)); }
  // a program's pill: white letters on a color, black on a light one and on a grey of the same lightness
  { group = 'the page: a pill’s letters';
    const L = t.pillLight;
    ok(!L('#fd7d01') && !L('#16bb66') && !L('#fd793f') && !L('#ff8a00') && !L('#fb8943') && !L('#4874e1') && !L('#111111'), 'an orange, rs green, a blue and black have white letters', ['#fd7d01', '#16bb66', '#ff8a00'].map(L));
    ok(L('#e8eade') && L('#ffdd52') && L('#04d767') && L('#01cc5f') && L('#c6cad0') && L('#ffffff'), 'creme white, a yellow, the bright greens, a silver and white have black letters', ['#e8eade', '#04d767'].map(L));
    ok(L('#a5a3a7') && L('#a6a8a8') && L('#a9a095') && !L('#9b9b9b'), 'a grey or a beige keeps black letters down to the old lightness, and white under it', ['#a5a3a7', '#9b9b9b'].map(L));
    ok(t.ptsAll('porsche').some(x => x[0] === 'orange' && x[1] === '#fd793f'), 'the paint list’s orange is #fd793f', t.ptsAll('porsche').find(x => x[0] === 'orange')); }
  // the ways a card says an engine that would take two lines: the cylinders' layout first, then the displacement, nothing else
  { group = 'the page: an engine said shorter';
    const E = s => t.engSteps(s).join(' | ');
    ok(E('3.0-liter twin-turbo inline six') === '3.0-liter twin-turbo inline six | 3.0-liter twin-turbo i6 | 3.0l twin-turbo i6', 'an inline six: the whole description, then i6, then 3.0l', E('3.0-liter twin-turbo inline six'));
    ok(E('3.6-liter mezger flat six') === '3.6-liter mezger flat six | 3.6-liter mezger flat-6 | 3.6l mezger flat-6', 'a flat six: flat-6, its maker’s word kept', E('3.6-liter mezger flat six'));
    ok(E('6.2-liter supercharged v8') === '6.2-liter supercharged v8 | 6.2l supercharged v8' && E('4.0-liter v8') === '4.0-liter v8 | 4.0l v8', 'a v8 has no layout to shorten: only its displacement, and only after the whole one', E('6.2-liter supercharged v8'));
    ok(['inline three', 'inline four', 'inline five', 'inline six', 'inline eight', 'flat four', 'flat six', 'flat eight', 'flat twelve'].map(x => t.engSteps('2.0-liter ' + x)[1].slice(10)).join(' ') === 'i3 i4 i5 i6 i8 flat-4 flat-6 flat-8 flat-12', 'every layout that has a short way', t.engSteps('2.0-liter flat twelve'));
    ok(E('2.00-liter turbo inline four').endsWith('2.00l turbo i4') && E('12.0-liter v12').endsWith('12.0l v12') && E('3-liter inline six').endsWith('3l i6'), 'a displacement keeps its digits as written', E('2.00-liter turbo inline four'));
    ok(E('3.0-Liter Twin-Turbo Inline Six').endsWith('3.0l Twin-Turbo i6'), 'capitals typed on a copy that keeps them: the short words are lowercase, the rest as typed', E('3.0-Liter Twin-Turbo Inline Six'));
    ok(['1,170cc boxer twin', '798cc parallel twin', 'dual-motor electric', 'electric', 'm178 v8 biturbo', '13b rotary', 'flat twin', 'straight six', 'inline 6', '5.0 v8', 'ls3'].every(x => t.engSteps(x).length === 1 && t.engSteps(x)[0] === x), 'cc, motors, codes and words with no short way are one way only: as written', ['flat twin', 'straight six'].map(E));
    ok(E('652cc single-cylinder') === '652cc single-cylinder | 652cc single', 'a single-cylinder is still a single before anything else', E('652cc single-cylinder'));
    const T = s => t.trnSteps(s).join(' | ');
    ok(T('8-speed automatic') === '8-speed automatic | 8-speed auto' && T('7-speed dual-clutch automatic') === '7-speed dual-clutch automatic | 7-speed dual-clutch auto', 'a transmission: the whole one, then auto for automatic', T('8-speed automatic'));
    ok(['6-speed manual', '7-speed pdk', '7-speed automated manual', '8-speed auto', 'single-speed', 'cvt'].every(x => t.trnSteps(x).length === 1 && t.trnSteps(x)[0] === x), 'a transmission with no automatic in it is one way only', T('7-speed automated manual')); }
  // a person's car has a build number only when its name is a numbered car's
  { group = 'the page: a numbered car’s unit';
    const of = t.unitOf, RS = '2011 porsche 911 gt3 rs 4.0', fit = (u, n) => t.unitFit(u, n || RS);
    ok(of('2011 Porsche 911 GT3 RS 4.0') === 600 && of('2011  porsche 911 gt3rs 4.0') === 600 && of('2012 porsche 911 gt3 rs 4,0 clubsport') === 600 && of('2011 porsche 911 gt2 rs') === 500 && of('2010 porsche 997 gt2 rs') === 500, 'a numbered car is known by its year, make and model, and its run’s size with it', [of('2011 Porsche 911 GT3 RS 4.0'), of('2011 porsche 911 gt2 rs')]);
    ok(of('2016 porsche 911 r') === 991 && of('2010 porsche 911 sport classic') === 250 && of('2023 porsche 911 sport classic') === 1250 && of('2011 porsche 911 speedster') === 356 && of('2019 porsche 911 speedster heritage design') === 1948 && of('2024 porsche 911 s/t') === 1963, 'the 911 r, both sport classics, both speedsters and the s/t are numbered cars, each generation with its own run', [of('2016 porsche 911 r'), of('2010 porsche 911 sport classic'), of('2023 porsche 911 sport classic'), of('2011 porsche 911 speedster'), of('2019 porsche 911 speedster'), of('2024 porsche 911 s/t')]);
    ok(['2011 porsche 911 gt3 rs', '2010 porsche 911 gt3 rs 3.8', '2018 porsche 911 gt2 rs', '2008 porsche 911 gt2', '2013 porsche 911 gt3 rs 4.0', '2011 honda civic', '2011 ferrari 911 gt2 rs', 'porsche 911 gt2 rs', '2011 porsche', '', '2016 porsche 911 rs', '2016 porsche 911 rsr', '1967 porsche 911 r', '1989 porsche 911 speedster', '1994 porsche 911 speedster', '2016 porsche 911 speedster', '1971 porsche 911 s/t', '2024 porsche 911 s', '2015 porsche 911 sport classic', '2023 porsche 911 sport'].every(n => of(n) === 0), 'another car isn’t: the model without its mark, a longer or shorter model, the earlier or later car of the same name, another make, a name with no year');
    ok(fit('76') === '76/600' && fit('076') === '076/600' && fit('007') === '007/600' && fit(' 076 / 600 ') === '076/600' && fit('076/500') === '076/600' && fit('600') === '600/600' && fit('0001', '2024 porsche 911 s/t') === '0001/1963' && fit('1', '2024 porsche 911 s/t') === '1/1963', 'a build number is kept exactly as typed, its leading zeros too, with the run’s own size after it', [fit('76'), fit('007'), fit('076/500')]);
    ok(fit('601') === '' && fit('0076') === '' && fit('seventy') === '' && fit('7/6/5') === '' && fit('') === '' && fit('76', '2011 honda civic') === '' && fit('992', '2016 porsche 911 r') === '' && fit('251', '2010 porsche 911 sport classic') === '', 'a number over the run’s size, with more digits than it, or on a car that isn’t numbered, is none');
    ok(fit('0') === '' && fit('000') === '' && fit('000/600') === '' && fit('000', '2016 porsche 911 r') === '' && fit('0000', '2024 porsche 911 s/t') === '' && fit('000', '2023 porsche 911 sport classic') === '' && fit('000', '2010 porsche 911 sport classic') === '000/250' && fit('001', '2010 porsche 911 sport classic') === '001/250', 'zero is no build number, but on the one run where a car numbered 000 is known', [fit('000'), fit('000', '2010 porsche 911 sport classic')]);
    ok(t.unitEg('2011 porsche 911 gt3 rs 4.0') === '001/600' && t.unitEg('2011 honda civic') === '', 'the box’s example is the run’s first number');
    const csv = (h, r) => t.csvGarage(h.join(',') + '\r\n' + r.join(',') + '\r\n').cars[0], H = ['vehicle', 'exterior', 'unit'];
    const a = t.csvFields(csv(H, ['2011 porsche 911 gt3 rs 4.0', known[0], '76/600']), false), b = t.csvFields(csv(H, ['2011 honda civic', known[0], '76/600']), false), c = t.csvFields(csv(H, ['2011 porsche 911 gt2 rs', known[0], '501']), false), d = t.csvFields(csv(H, ['2011 honda civic', known[0], '76/600']), true);
    ok(a.specs && a.specs.unit === '76/600' && !b.specs && !c.specs && d.dealer && d.dealer.unit === '76/600', 'a csv’s unit is kept on a person’s numbered car, left out on any other and where it isn’t one of the run’s; a dealer’s is kept on any car as before', [a.specs, b.specs, c.specs, d.dealer && d.dealer.unit]);
    const S = t.S(), was = S.g, own0 = S.meta.owner; S.meta.owner = 'tester';
    S.g = { vehicles: [{ id: 'vu1', name: '2011 porsche 911 gt2 rs', paint: '#111111', status: 'active', specs: { miles: null, transmission: '', engine: '', wheel: null, brake: null, unit: '313/500' } }, { id: 'vu2', name: '2011 honda civic', paint: '#111111', status: 'active', specs: { miles: null, transmission: '', engine: 'four', wheel: null, brake: null, unit: '313/500' } }], items: [] };
    const text = t.garageCsv(t.garageVs()), rows = text.split('\r\n').map(r => r.split(',')), ui = rows[0].indexOf('unit'), back = t.csvGarage(text).cars.map(x => t.csvFields(x, false));
    S.g = { vehicles: [{ id: 'vu2', name: '2011 honda civic', paint: '#111111', status: 'active', specs: { miles: null, transmission: '', engine: 'four', wheel: null, brake: null, unit: '313/500' } }], items: [] }; const none = t.garageCsv(t.garageVs()).split('\r\n')[0].split(','); S.g = was; S.meta.owner = own0;
    const urow = n => rows.find(r => r[0] === n) || [];
    ok(ui > 0 && urow('2011 porsche 911 gt2 rs')[ui] === '313/500' && urow('2011 honda civic')[ui] === '' && (back.find(f => /gt2 rs/.test(f.name)).specs || {}).unit === '313/500' && !none.includes('unit'), 'a download writes a person’s unit for a numbered car only, it comes back from the file, and a garage with none has no unit column', [rows[0], rows.map(r => [r[0], r[ui]])]);
    group = 'the page: shared colors'; }
  // again: the earlier entries the editor offers, how it lists them, the card's chip, and the csv's "again" column
  { group = 'the page: again';
    const S = t.S(), was = S.g, GT = '2004 porsche 911 gt3', ck = t.agColorKey, k = t.agKey;
    const car = (id, f) => Object.assign({ id, name: GT, status: 'sold', paint: '#8a8d8f', paint_name: 'seal grey metallic', interior: '#111111', interior_name: 'black', bought: '2016-06-01', sold_on: '2019-03-01' }, f);
    const cur = f => Object.assign({ id: 'now', name: GT, dlr: false, ext: ck('seal grey metallic'), int: ck('black'), trn: '', mi: null, bought: '2023-04-01', vin: '' }, f);
    const ids = (c, all) => t.agCands(cur(c), all).map(x => x.id).join(' '), set = vs => { S.g = { vehicles: vs }; };
    // the seal grey gt3, sold at 41,200 miles and back at 41,900: one likely earlier entry, a dealer's by its colors
    set([car('first', { dealer: { miles: 41200, transmission: '6-speed manual' } }), car('now', { status: 'active', sold_on: null, bought: '2023-04-01', dealer: { miles: 41900 } })]);
    ok(ids({ dlr: true, mi: 41900 }) === 'first', 'the seal grey gt3 sold at 41,200 miles and back at 41,900: its earlier entry is offered', ids({ dlr: true, mi: 41900 }));
    ok(ck('Seal Gray Metallic with satin PPF') === ck('seal grey metallic') && k('2004 Porsche 911-GT3') === k('2004 porsche 911 gt3') && k('2004 porsche 911gt3') === k(GT), 'names and colors match without capitals, punctuation or spaces; gray is grey; "with satin ppf" at a color’s end is left out');
    ok(ids({ dlr: true, ext: ck('seal gray metallic with satin ppf') }) === 'first' && ids({ dlr: true, ext: ck('guards red'), int: ck('black') }) === 'first' && ids({ dlr: true, ext: ck('guards red'), int: ck('tan') }) === '', 'a dealer’s needs the exterior or the interior by name too: a different color and interior isn’t offered', ids({ dlr: true, ext: ck('guards red'), int: ck('tan') }));
    ok(ids({ ext: ck('guards red'), int: ck('tan') }) === 'first', 'a person’s needs only the year make model (a repaint, a wrap or new seats change nothing)');
    ok(ids({ name: '2005 porsche 911 gt3' }) === '' && ids({ name: '' }) === '' && ids({ name: '', ext: '', int: '', dlr: true }) === '', 'another year isn’t offered, and two empty names or colors are never a match');
    ok(ids({ ext: '', int: '', dlr: true }) === '', 'a dealer’s car with no colors yet has nothing to match by');
    set([car('first', { status: 'active', sold_on: null }), car('now', { status: 'active' })]);
    ok(ids({}) === '' && ids({}, true) === '', 'an entry that isn’t sold is never offered');
    set([car('first'), car('other', { status: 'active', again: 'first' }), car('now', { status: 'active' })]);
    ok(ids({}) === '' && ids({}, true) === '', 'an entry that already has a later one isn’t offered');
    set([car('first'), car('now', { status: 'active', again: 'first' })]);
    ok(ids({}) === 'first', 'unless the later one is the vehicle being edited');
    ok(ids({ id: 'first' }) === '', 'a vehicle is never its own earlier entry');
    // vins: the same whole vin offers it whatever the name; two different ones, never, not even from every sold vehicle; a locked one not opened here counts as none
    const VA = 'TESTCAR0000000001', VB = 'TESTCAR0000000999';
    set([car('first', { name: '2004 porsche 911 gt3 clubsport', vin: VA }), car('dif', { vin: VB }), car('lock', { sec: 'v1.x', vin: null }), car('now', { status: 'active' })]);
    ok(ids({ vin: VA }).split(' ')[0] === 'first' && !ids({ vin: VA }).includes('dif') && !ids({ vin: VA }, true).includes('dif') && ids({ vin: VA }).includes('lock'), 'the same whole vin is offered first, renamed or not; two different whole vins never; a locked one this device can’t open is no vin (the name decides)', [ids({ vin: VA }), ids({ vin: VA }, true)]);
    ok(t.agVinOf('testcar0000000001') === VA && t.agVinOf('TESTCAR00') === '' && t.agVinOf('') === '', 'a vin counts only whole: 17 letters and digits');
    // dates: a likely earlier entry bought after this one isn't offered, but can still be picked; the same day or no date never stops one
    set([car('late', { bought: '2024-01-01' }), car('same', { bought: '2023-04-01' }), car('none', { bought: null }), car('now', { status: 'active' })]);
    ok(ids({}).split(' ').sort().join(' ') === 'none same', 'an earlier entry bought after this one isn’t offered; one bought the same day, or with no date, is', ids({}));
    ok(ids({}, true).split(' ').includes('late') && ids({ bought: '' }).split(' ').includes('late'), 'but every sold vehicle the rules allow can still be picked, and with no purchase date here the dates decide nothing', ids({}, true));
    // loops: an entry that comes after this one can't come before it too
    set([car('a1', { status: 'sold' }), car('a2', { again: 'now' }), car('a3', { again: 'a2' }), car('now', { status: 'sold' })]);
    ok(!ids({}, true).includes('a2') && !ids({}, true).includes('a3') && ids({}, true).includes('a1'), 'an entry after this one, or after that, is never offered before it', ids({}, true));
    // the order: the same vin, both colors, the exterior, the interior, the transmission, fewer miles, the latest sale
    set([car('c0', { paint_name: 'guards red', interior_name: 'tan', sold_on: '2022-01-01' }), car('c1', { paint_name: 'guards red', sold_on: '2021-01-01' }), car('c2', { interior_name: 'tan', sold_on: '2020-01-01' }), car('c3', { sold_on: '2018-01-01' }),
      car('c4', { paint_name: 'guards red', interior_name: 'tan', specs: { transmission: '6-speed manual' }, sold_on: '2017-01-01' }), car('c5', { paint_name: 'guards red', interior_name: 'tan', vin: VA, sold_on: '2016-01-01' }), car('now', { status: 'active' })]);
    ok(ids({ trn: k('6-speed manual'), vin: VA }) === 'c5 c3 c2 c1 c4 c0', 'several: the same vin first, then both colors, the exterior, the interior, the transmission, then the latest sale', ids({ trn: k('6-speed manual'), vin: VA }));
    set([car('m1', { dealer: { miles: 70000 }, sold_on: '2022-01-01' }), car('m2', { dealer: { miles: 50000 }, sold_on: '2019-01-01' }), car('now', { status: 'active' })]);
    ok(ids({ dlr: true, mi: 60000 }) === 'm2 m1', 'fewer miles than now before more, ahead of the latest sale', ids({ dlr: true, mi: 60000 }));
    // what the picker says of each: its name where it isn't this one's, its colors, a dealer's miles, when it was owned
    const tx = (x, n) => t.agText(x, k(n || GT));
    ok(tx(car('p', { dealer: { miles: 41200 } })) === 'seal grey metallic · black · 41,200 mi · jun 2016 – mar 2019' && tx(car('p', { name: '2004 porsche 911 gt3 rs' })) === '2004 porsche 911 gt3 rs · seal grey metallic · black · jun 2016 – mar 2019', 'the picker says an entry’s colors, miles and when it was owned, and its name where it isn’t this vehicle’s', [tx(car('p', { dealer: { miles: 41200 } })), tx(car('p', { name: '2004 porsche 911 gt3 rs' }))]);
    ok(tx(car('p', { paint_name: 'seal grey metallic with satin ppf', status: 'active', sold_on: null })) === 'seal grey metallic with satin ppf · black · bought jun 2016 · not sold', 'a color’s own saved name is kept as it is, and an entry not sold now says so', tx(car('p', { paint_name: 'seal grey metallic with satin ppf', status: 'active', sold_on: null })));
    // the card's chip: only where the earlier entry is on the page
    set([car('first'), car('now', { status: 'active', again: 'first' })]);
    const nv = { again: 'first' }, chip = (o, d) => t.agChip(nv, o, d);
    ok(/data-act="again"/.test(chip({ own: true })) && />again</.test(chip({ own: true })) && />alumni</.test(chip({ own: true }, { miles: 1 })), 'your own card’s chip says again, a dealer’s alumni, and opens the earlier entry', chip({ own: true }));
    ok(chip({ own: true }) && t.agChip({ again: 'gone1' }, { own: true }) === '' && t.agChip({ again: '' }, { own: true }) === '' && t.agChip(nv, { k: 'u:' }) === '' && t.agChip(nv, {}) === '', 'no chip where the earlier entry isn’t on the page (or for no link)');
    ok(/class="agp"/.test(t.agChip(nv, { k: 'csv:' })) && !/data-act|tabindex/.test(t.agChip(nv, { k: 'csv:' })), 'the import’s preview shows the chip with nothing to press');
    ok(t.agNext('first') && t.agNext('first').id === 'now' && t.agNext('now') === null, 'an entry’s later entry is found');
    // the csv: written on the later entry's row as the earlier one's vehicle no.; only when a vehicle has one; read back after every row
    S.g = { vehicles: [car('first', { items: [{ id: 'i1', name: 'ims bearing', price: 900, date: '2018-01-01' }] }), car('now', { status: 'active', again: 'first', items: [] })] };
    const text = t.garageCsv(t.garageVs()), rows = text.replace(/^\ufeff/, '').trim().split('\r\n').map(r => r.split(',')), ai = rows[0].indexOf('again'), ni = rows[0].indexOf('vehicle no.');
    ok(ai === ni + 1 && rows[1][ai] === '2' && rows[1][ni] === '1' && rows[2][ai] === '' && rows[3][ai] === '' && rows[3][ni] === '2', 'the download writes "again" after "vehicle no.", on the later entry’s row only (owned, so first, as its page lists it): never on an item’s row', rows.map(r => [r[0], r[ni], r[ai]]));
    ok(!t.garageCsv([]).includes('again') && !t.garageCsv([], t.CSV_DEALER).includes('again') && !t.garageCsv([{ name: 'one', items: [] }]).includes('again'), 'the templates and a garage with no links have no "again" column');
    const g1 = t.csvGarage(text), L1 = t.csvLinks(g1.cars, g1.cars);
    ok(g1.cars.length === 2 && L1.link.get(g1.cars[0]) === g1.cars[1] && !Object.keys(L1.why).length, 'read back, the later entry links to the earlier one: another copy of the site, with other ids, gets the same link', Object.keys(L1.why));
    const csv = body => { const g = t.csvGarage('vehicle,status,vin,vehicle no.,again\r\n' + body.join('\r\n') + '\r\n'); return { g, L: t.csvLinks(g.cars, g.cars) }; };
    let x = csv(['2004 porsche 911 gt3,owned,,35,80', '2004 porsche 911 gt3,sold,,80,']);
    ok(x.L.link.get(x.g.cars[0]) === x.g.cars[1] && !Object.keys(x.L.why).length, 'a later entry may come before the one it names: links are read once every row has been');
    ok(t.csvOrder(x.g.cars, x.L.link).map(([c]) => c.no).join(' ') === '80 35', 'the vehicles are sent earlier entries first, whatever the file’s order');
    x = csv(['a,owned,,1,9', 'b,owned,,2,2', 'c,owned,,3,4', 'd,owned,,4,', 'e,owned,,5,6', 'f,sold,,6,', 'g,owned,,7,6']);
    ok(!x.L.link.size && x.L.why.none.join() === '2' && x.L.why.loop.join() === '3' && x.L.why.sold.join() === '4' && x.L.why.two.join() === '6,8', 'a number no vehicle has, a vehicle naming itself, an entry not sold, and two naming one entry: each left out, its row named, never linked elsewhere', x.L.why);
    x = csv(['h,sold,,1,2', 'i,sold,,2,1', 'j,owned,TESTCAR0000000001,3,4', 'k,sold,TESTCAR0000000999,4,', 'l,owned,,5,7', 'm,sold,,7,', 'n,sold,,7,']);
    ok(!x.L.link.size && x.L.why.loop.join() === '2,3' && x.L.why.vin.join() === '4' && x.L.why.none.join() === '6', 'a loop, two different whole vins, and a number two vehicles have: left out and named', x.L.why);
    x = csv(['o,sold,,1,', 'p,owned,,2,1']); const L2 = t.csvLinks(x.g.cars, [x.g.cars[1]]);
    ok(!L2.link.size && L2.why.out.join() === '3', 'an earlier entry not being added (already in the garage) isn’t linked to: named', L2.why);
    x = { g: t.csvGarage('vehicle,status,vehicle no.\r\nq,sold,1\r\nr,owned,2\r\n') }; ok(x.g.cars.every(c => !c.ag) && !t.csvLinks(x.g.cars, x.g.cars).link.size, 'a file with no "again" column links nothing, as before');
    S.g = was; }
  if (t.csvTpl && t.tagMoves) { group = 'the page: public sold prices';   //
    const S = t.S(), was = S.g, same = (a, b) => JSON.stringify(a) === JSON.stringify(b); S.meta.owner = 'tester';
    const nv = x => t.normVeh(Object.assign({ id: 'vsp1', name: '2005 ford gt', status: 'sold', sold_on: '2026-03-14', price: 120000, bought: '2019-04-01', items: [] }, x));
    let v = nv({ sold_pub: 310000 }); ok(v.soldPub === true && v.soldFor === 31000000, 'a public sold price is the card’s sold price', [v.soldPub, v.soldFor]);
    v = nv({ sold_for: 500000 }); ok(v.soldPub === false && v.soldFor === 50000000, 'a private one, an account with no key yet’s, is the owner’s', [v.soldPub, v.soldFor]);
    v = nv({ sold_pub: 310000, sold_for: 500000 }); ok(v.soldPub && v.soldFor === 31000000, 'where a car somehow has both, the public one is the one shown', v.soldFor);
    const card = (x, o) => { t.openVeh[(o && o.k || '') + 'vsp1'] = true; return t.vehCard(nv(x), o || {}); }, priceOf = h => (h.match(/class="prow base psold">[\s\S]*?<\/li>/) || [''])[0];
    let h = card({ sold_pub: 310000 }); ok(/\$310,000/.test(priceOf(h)) && /\$120,000/.test(h), 'a visitor’s card where prices show: the public sold price in the sold row, the purchase price under it', priceOf(h));
    h = card({ sold_pub: 310000, price: undefined }, { hide: true });
    ok(/\$310,000/.test(priceOf(h)) && !/pnone/.test(h) && !/\$120,000/.test(h), 'where prices are hidden: the public sold price still, and an empty place where the purchase price was, never a "-"', h.match(/<li class="prow[\s\S]*?<\/li>/g));
    h = card({ sold_pub: 88000, price: undefined, sold_on: undefined, bought: undefined }, { hide: true });
    ok(/class="vbody"/.test(h) && /\$88,000/.test(priceOf(h)) && !/son/.test(priceOf(h)), 'with no sold date (hidden or none): the card opens to the price alone in the sold row', priceOf(h));
    h = card({ sold_pub: 0 }); ok(!/\$0\b/.test(priceOf(h)), 'a $0 public price shows none, as a $0 sold price', priceOf(h));
    h = card({ sold_pub: null, sold_for: undefined }, { hide: true }); ok(!/\$/.test(priceOf(h)), 'a car with no public price shows a visitor none', priceOf(h));
    h = card({ sold_pub: 310000 }); const pTot = t.normVeh({ id: 'vsp1', name: '2005 ford gt', status: 'sold', sold_pub: 310000, price: 120000, items: [{ id: 'i1', name: 'tires', price: 1000 }] }).total;
    ok(pTot === 12100000, 'a car’s total is its purchase price and items: the sold price never counts', pTot);
    // the server's rules, here too
    let list = [{ id: 'a', status: 'sold', sold_pub: 5, sold_tag: 'm1' }]; t.applyLocal(list, { kind: 'vehicle', id: 'a', q: 'm2', srev: 'm1', fields: { status: 'active' } });
    ok(list[0].sold_pub === null && list[0].sold_tag === 'm2', 'a car taken out of sold loses its public price here too, and takes the change’s mark', list[0]);
    list = [{ id: 'a', status: 'sold', sold_for: 9, sold_tag: '' }]; t.applyLocal(list, { kind: 'vehicle', id: 'a', q: 'm3', srev: '', fields: { sold_pub: 10 } });
    ok(list[0].sold_pub === 10 && list[0].sold_for === null && list[0].sold_tag === 'm3', 'a price made public takes the place of a clear private one, and the change’s mark', list[0]);
    list = [{ id: 'a', status: 'sold', sold_pub: 10, sold_tag: 'm3' }]; t.applyLocal(list, { kind: 'vehicle', id: 'a', q: 'm4', srev: 'm3', fields: { paint: '#111111' } });
    ok(list[0].sold_tag === 'm3', 'a save of something else leaves the mark as it was', list[0]);
    list = [{ id: 'a', status: 'sold', sold_tag: 'm3' }]; t.applyLocal(list, { kind: 'vehicle', id: 'a', q: 'm5', srev: 'm3', fields: { sec: 'v1.x' } });
    ok(list[0].sold_tag === 'm5', 'a change of the locked fields leaves its mark too', list[0]);
    ok(['sold_pub', 'sec', 'sold_for'].every(k => t.tagMoves({ [k]: null })) && t.tagMoves({ status: 'active' }, { status: 'sold' }) && t.tagMoves({ status: 'pending' }, { status: 'sold' }) && !t.tagMoves({ status: 'sold' }, { status: 'sold' }) && !t.tagMoves({ vin: 'x', name: 'y' }), 'what leaves a mark: the sold price, the locked fields, a clear sold price, or a sold car no longer sold', 0);
    // a car that wasn't sold: a save that sends its status (as the editor's every save does) leaves no mark, here or on the server
    ok(!t.tagMoves({ status: 'active' }, { status: 'active' }) && !t.tagMoves({ status: 'active', name: 'x' }, { status: 'pending' }) && !t.tagMoves({ status: 'active' }), 'an unsold car’s save that sends its status leaves no mark, nor a new car’s', 0);
    list = [{ id: 'a', status: 'active', sold_tag: 'm6' }]; t.applyLocal(list, { kind: 'vehicle', id: 'a', q: 'm7', srev: 'm6', fields: { status: 'active', name: 'renamed' } });
    ok(list[0].sold_tag === 'm6' && list[0].name === 'renamed', 'so here too, it keeps the mark it had', list[0]);
    { const st = pageStore(), p = pageLoad(st, { lower: true }), P = p.S(); P.meta.owner = 'tester'; P.g = { user: 'tester', vehicles: [{ id: 'c3', status: 'active', sold_tag: 'm0' }] };
      p.vPushAll([{ kind: 'vehicle', id: 'c3', fields: { status: 'sold', sold_on: '2026-12-01' } }, { kind: 'vehicle', id: 'c3', fields: { status: 'active' } }, { kind: 'vehicle', id: 'c3', fields: { sec: 'v1.x' } }]);
      const q = p.vOps(); ok(same(q.map(o => o.srev), ['m0', 'm0', q[1].q]), 'changes made in one go know what the one before did to the status: marked sold leaves no mark, then taken out of sold does, and the next names it', q.map(o => o.srev)); }
    // each change names the mark this page has, a second change to the same car the first's
    { const st = pageStore(), p = pageLoad(st, { lower: true }), P = p.S(); P.meta.owner = 'tester'; P.g = { user: 'tester', vehicles: [{ id: 'c1', status: 'sold', sold_pub: 1, sold_tag: 'm0' }] };
      p.vPushAll([{ kind: 'vehicle', id: 'c1', fields: { sold_pub: 2 } }, { kind: 'vehicle', id: 'c1', fields: { sold_pub: 3 } }, { kind: 'vehicle', id: 'c1', fields: { paint: '#000000' } }, { kind: 'vehicle', id: 'c2', fields: { name: 'new' } }, { kind: 'vehicle', id: 'c1', op: 'del' }, { kind: 'vehicle', id: 'c1', srev: 'given', fields: { sold_pub: 4 } }]);
      const q = p.vOps(); ok(same(q.map(o => o.srev), ['m0', q[0].q, q[1].q, '', undefined, 'given']), 'each vehicle change names the sold price mark the page has: the server’s, then that of the change before it that leaves one; none on a delete; one an editor named is kept', q.map(o => o.srev)); }
    // the csv: written, and read back
    S.g = { user: 'tester', vehicles: [
      { id: 'w1', name: '2005 ford gt', status: 'sold', sold_on: '2026-03-14', price: 120000, bought: '2019-04-01', sold_pub: 310000, items: [] },
      { id: 'w2', name: '1996 porsche 911 turbo', status: 'sold', sold_on: '2026-04-05', sold_pub: 88000, sec: 'v1.aaaaaaaaaaaaaaaa.bbbbbbbbbbbbbbbbbbbbbbbb', items: [] },
      { id: 'w3', name: '2011 porsche 911 gt3 rs 4.0', status: 'sold', sold_on: '2025-03-01', sold_for: 400000, items: [] },
      { id: 'w4', name: '2009 bmw m3', status: 'sold', sold_on: '2024-03-01', sec: 'v1.cccccccccccccccc.dddddddddddddddddddddddd', items: [] }], items: [] };
    const text = t.garageCsv(t.garageVs()), rowsOf = text.replace(/^\ufeff/, '').trim().split('\r\n').map(r => r.split(',')), hd = rowsOf[0], col = (r, k) => r[hd.indexOf(k)];
    ok(hd.indexOf('sold price public') === hd.indexOf('sold for') + 1, 'the download has "sold price public" right after "sold for" when a car has one', hd);
    const byName = Object.fromEntries(rowsOf.slice(1).map(r => [col(r, 'vehicle'), [col(r, 'sold for'), col(r, 'sold price public')]]));
    ok(same([byName['2005 ford gt'], byName['1996 porsche 911 turbo'], byName['2011 porsche 911 gt3 rs 4.0'], byName['2009 bmw m3']], [['310000', 'yes'], ['88000', 'yes'], ['400000', ''], ['locked', '']]), 'a public price is written with "yes", even where the locked fields are closed; a private one as before ("locked" where it can’t be opened)', byName);
    const back = Object.fromEntries(t.csvGarage(text).cars.map(c => [c.f.name, c])), fg = back['2005 ford gt'], tt = back['1996 porsche 911 turbo'], rs = back['2011 porsche 911 gt3 rs 4.0'], m3 = back['2009 bmw m3'];
    ok(fg.f.sold_pub === 310000 && !('sold_for' in fg.sc) && tt.f.sold_pub === 88000 && rs.sc.sold_for === 400000 && !('sold_pub' in rs.f) && m3.f.sold_pub === undefined && m3.sc.sold_for === undefined, 'read back: public stays public, private stays private, "locked" is never a price', [fg, tt, rs, m3].map(c => [c.f.sold_pub, c.sc.sold_for]));
    ok(same(t.csvFields(fg, true).sold_pub, 310000) && same(t.csvFields(fg, false).sold_pub, 310000), 'into a dealer’s garage or a person’s, the same', [t.csvFields(fg, true).sold_pub, t.csvFields(fg, false).sold_pub]);
    S.g = { user: 'tester', vehicles: [{ id: 'w5', name: 'x', status: 'sold', sold_for: 1, items: [] }], items: [] };
    ok(t.garageCsv(t.garageVs()).indexOf('sold price public') < 0, 'a garage with no public price writes no such column, as before', 0);
    const tp = t.csvTpl(false).replace(/^\ufeff/, '').trim().split(','), td = t.csvTpl(true).replace(/^\ufeff/, '').trim().split(',');
    ok(tp.indexOf('sold price public') === tp.indexOf('sold for') + 1 && td.indexOf('sold price public') === td.indexOf('sold for') + 1 && td.length === 32 && td.includes('stock no.') && !tp.includes('stock no.'), 'both templates have the column, after "sold for"', [tp.length, td.length]);
    const imp = t.csvGarage('name,status,sold on,sold for,sold price public\r\n2005 ford gt,sold,2026-03-14,310000,yes\r\n1996 porsche 911 turbo,sold,2026-04-05,88000,YES\r\nc,sold,,100,no\r\nd,sold,,200,\r\ne,sold,,300,maybe\r\nf,owned,,400,yes\r\ng,sold,,locked,true\r\nh,sold,,"$1,250.50",TRUE\r\ni,sold,,0,yes\r\n').cars;
    ok(imp[0].f.sold_pub === 310000 && imp[1].f.sold_pub === 88000 && !('sold_for' in imp[0].sc), 'a file’s yes (any capitals) makes the sold price public', imp.slice(0, 2).map(c => c.f.sold_pub));
    ok(imp[2].sc.sold_for === 100 && imp[3].sc.sold_for === 200 && imp[2].f.sold_pub === undefined && imp[3].f.sold_pub === undefined, 'no, or a blank, keeps it private', imp.slice(2, 4).map(c => [c.f.sold_pub, c.sc.sold_for]));
    ok(imp[4].x.spBad && imp[4].sc.sold_for === 300 && imp[4].f.sold_pub === undefined, 'anything else is named and kept private', imp[4].x);
    ok(imp[5].x.spNone && imp[5].f.sold_pub === undefined && imp[6].x.spNone && imp[6].f.sold_pub === undefined && imp[6].sc.sold_for === undefined, 'yes on a car not sold, or beside "locked": named, nothing made public, "locked" never a price', [imp[5].x.spNone, imp[6].x.spNone]);
    ok(imp[7].f.sold_pub === 1250.5 && imp[8].f.sold_pub === 0, 'a price written with a $ and commas, and a $0 one, read as the prices they are', [imp[7].f.sold_pub, imp[8].f.sold_pub]);
    ok(t.csvGarage('vehicle,status,sold for\r\na,sold,5\r\n').cars[0].sc.sold_for === 5, 'a file with no such column reads as before: private', 0);
    S.g = was; }
  { const dir = path.join(DIR, 'public/built'), js = fs.readFileSync(path.join(dir, fs.readdirSync(dir).find(n => /^app-[0-9a-f]+\.js$/.test(n))), 'utf8');
    ok(!/dcolorsLocal/.test(js) && !/SITE\.dcolors\s*=/.test(js), 'nothing on the page changes the shared colors when a car is saved'); }
}

(async () => {
  toolsCheck();
  await backupCheck();
  try { lateCheck(); } catch (e) { ok(false, 'the stopped backup checks ran to the end', e && e.message); }
  try { pageCheck(); } catch (e) { ok(false, 'the page checks ran to the end', e && e.stack && e.stack.split('\n').slice(0, 3).join(' / ')); }
  try { colorCheck(); } catch (e) { ok(false, 'the color checks ran to the end', e && e.stack && e.stack.split('\n').slice(0, 3).join(' / ')); }
  try { await retryCheck(); } catch (e) { ok(false, 'the retry checks ran to the end', e && e.stack && e.stack.split('\n').slice(0, 3).join(' / ')); }
  try { await raceCheck(); } catch (e) { ok(false, 'the sold price race checks ran to the end', e && e.stack && e.stack.split('\n').slice(0, 3).join(' / ')); }
  console.log('starting the worker in ' + (path.relative(process.cwd(), DIR) || 'this folder') + ' …');
  await start();
  const admin = new Person('admin', '10.0.0.1'), owner = new Person('owner', '10.0.0.2'), other = new Person('someone else', '10.0.0.3'), nobody = new Person('logged out', '10.0.0.4');

  group = 'sign up';
  let j = await admin.signup('tadmin', 'admin password 1', ADMIN_CODE);
  ok(j.ok && j.user.role === 'admin', 'the admin code makes the admin account', j);
  j = await other.signup('tother', 'other password 1', ADMIN_CODE);
  ok(!j.ok, 'the admin code works once only', j);
  const inv = async body => (await admin.call('admin/invite', body || {})).code;
  const c1 = await inv(), c2 = await inv(), c3 = await inv({ reserved_name: 'th' });
  ok(c1 && c2 && c3, 'the admin makes invites', [c1, c2, c3]);
  j = await owner.signup('towner', 'owner password 1', c1);
  ok(j.ok && j.user.role === 'user', 'an invite makes an account', j);
  ok(j.user && j.user.hide_prices === true && j.user.private === false, 'a new garage starts public with its prices hidden', j.user);
  const soldShown = !!(j.user && j.user.hide_sold === false);   // (sold vehicles showing by default: this copy's own choice, checked below as it says)
  j = await other.signup('tsecond', 'other password 1', c1);
  ok(!j.ok, 'an invite already used can’t be used again', j);
  j = await other.signup('ab', 'other password 1', c2);
  ok(!j.ok && /3–20/.test(j.error || ''), 'a two-letter name is refused, and says why', j);
  j = await other.signup('tnotheld', 'other password 1', c3);
  ok(!j.ok && /this invite is for @th/.test(j.error || ''), 'an invite holding a name is for that name alone', j);
  j = await other.call('signup', { username: 'tother', password: 'short', code: c2 });
  ok(!j.ok && /8 characters/.test(j.error || ''), 'a password under 8 characters is refused', j);
  j = await other.signup('tother', 'other password 1', c2);
  ok(j.ok, 'a second account', j);

  group = 'sign in';
  const fresh = new Person('fresh', '10.0.0.5');
  j = await fresh.login('towner', 'wrong password');
  ok(j.status === 401, 'a wrong password is refused', j);
  j = await fresh.login('nosuchname', 'wrong password');
  ok(j.status === 401 && j.error === 'wrong username or password', 'a name that doesn’t exist gets the same answer as a wrong password', j);
  j = await fresh.login('towner', 'owner password 1');
  ok(j.ok && (await fresh.call('me')).user.username === 'towner', 'the right password signs in', j);
  ok([...fresh.jar.keys()].join() === '__Host-lh', 'the sign-in cookie is __Host-lh, the only cookie set', [...fresh.jar.keys()]);
  { const embed = (JSON.parse((SRC.match(/^const SITE_ID = (\{.*\});/m) || [])[1] || '{}').embed || []).length;   // (the sign-in answer's own lines)
    const mark = sc => sc.filter(c => /^__Host-lh=[a-f0-9]{64};/.test(c));
    const ck = new Person('cookie', '10.0.0.9'); await ck.login('towner', 'owner password 1'); const own = mark(ck.setCookies);
    ok(own.length === 1 && /SameSite=Lax/.test(own[0]) && !/Partitioned/.test(own[0]), 'a sign-in on the site itself gets a SameSite=Lax cookie', ck.setCookies);
    const fr = new Person('in a frame', '10.0.0.9'); await fr.login('towner', 'owner password 1', { headers: { 'x-framed': '1' } }); const inf = mark(fr.setCookies);
    ok(inf.length === 1 && (embed ? /SameSite=None/.test(inf[0]) && /Partitioned/.test(inf[0]) : /SameSite=Lax/.test(inf[0]) && !/Partitioned/.test(inf[0])) && (await fr.call('me')).user,
      embed ? 'a sign-in inside another site\'s frame gets a SameSite=None, Partitioned cookie, and it signs in' : 'a site no other site may frame marks every sign-in cookie SameSite=Lax', fr.setCookies);
    const bye = new Person('log out', '10.0.0.8'); await bye.login('towner', 'owner password 1'); const jo = await bye.call('logout', {}), out = bye.setCookies, gone = out.filter(c => /^__Host-lh=;/.test(c) && /max-age=0/i.test(c));
    ok(jo.ok && !bye.jar.has('__Host-lh') && !(await bye.call('me')).user && (embed ? gone.some(c => /Partitioned/.test(c)) && gone.some(c => !/Partitioned/.test(c)) : gone.length === 1), embed ? 'logging out clears either kind of cookie' : 'logging out clears the cookie', out); }
  { const old = new Person('old cookie', '10.0.0.7'); old.jar.set('lh', fresh.jar.get('__Host-lh'));   // (a sign-in from before the cookie's name changed)
    j = await old.call('me');
    // (no longer read: any subdomain's page can set lh for the whole domain)
    ok(j.ok && !j.user && !old.jar.has('__Host-lh'), 'a cookie under the old name lh signs no one in, and isn’t moved to __Host-lh', [j.user, ...old.jar.keys()]);
    const both = new Person('both', '10.0.0.7'); both.jar.set('lh', 'f'.repeat(64)); both.jar.set('__Host-lh', fresh.jar.get('__Host-lh'));
    j = await both.call('me'); ok(j.user && j.user.username === 'towner', 'with both names sent, __Host-lh is the one read', j); }
  if (PX) { j = await fresh.call('login', { username: 'towner', password: 'owner password 1' });
  ok(j.status === 409, 'a sign in without the stretched password is refused', j); }
  j = await new Person('elsewhere', '10.0.0.6').call('login', { username: 'towner', password: 'owner password 1', px: pwX('owner password 1', 'towner') }, { origin: 'https://another-site.example' });
  ok(j.status === 403, 'a post sent from another site’s page is refused', j);
  ok(BODY_MAX > 0, 'the server has a body cap (BODY_MAX)', BODY_MAX);
  if (BODY_MAX) { j = await nobody.call('login', '{"username":"' + 'x'.repeat(BODY_MAX + 1000) + '"}');
  ok(j.status === 413, 'a body over the cap is refused', { status: j.status }); }
  // (the lockout: ten wrong tries from one address pause that address for the name, not everyone)
  const guesser = new Person('guesser', '10.0.9.1');
  for (let i = 0; i < 10; i++) await guesser.login('tother', 'guess ' + i);
  j = await guesser.login('tother', 'other password 1');
  ok(j.status === 429, 'ten wrong tries pause that address’s tries at that name', j);
  j = await new Person('the owner, elsewhere', '10.0.9.2').login('tother', 'other password 1');
  ok(j.ok, 'the paused name still signs in from another address', j);

  group = 'the owner’s garage';
  const V = 'v' + crypto.randomBytes(6).toString('hex'), VS = 'v' + crypto.randomBytes(6).toString('hex'), I = 'i' + crypto.randomBytes(6).toString('hex');
  j = await owner.call('garage', { ops: [
    { kind: 'vehicle', id: V, fields: { name: '2001 test car', price: 12345, bought: '2020-01-02', plate: 'TEST1', state: 'ca', vin: 'TESTVIN000000001', title: 'T1', reg_expires: '2027-01-01' } },
    { kind: 'vehicle', id: VS, fields: { name: '1999 sold car', price: 5000, bought: '2015-01-01', status: 'sold', sold_on: '2021-06-01', sold_for: 7000 } },
    { kind: 'item', id: I, fields: { vehicle: V, name: 'tires', price: 800, date: '2021-01-01' } }] });
  ok(j.ok && car(j.vehicles, '2001 test car') && car(j.vehicles, '2001 test car').vin === 'TESTVIN000000001', 'the owner saves a car, a sold car and an item, and sees their own vin', j);

  // what everyone else sees, as each switch changes it
  const view = async who => (await who.call('u/towner')).profile;
  const look = async (label, check) => { for (const who of [other, nobody]) { const p = await view(who); check(p, `${label} (${who.label})`); } };
  const noLocked = (p, label) => { const k = keysDeep(p.vehicles); ok(!LOCKED.some(x => k.has(x)), `${label}: no vin, title, registration, sold price or locked copy`, [...k].filter(x => LOCKED.includes(x))); };
  group = 'what others see';
  const pub = await other.call('u/towner');
  if (!pub.profile) skipped.push('what others see: this site shows no public garages (' + pub.status + ')');
  else {
  await look('new garage', (p, l) => { noLocked(p, l);
    const c = car(p.vehicles, '2001 test car'), s = car(p.vehicles, '1999 sold car');
    ok(c && c.price === undefined && c.items[0] && c.items[0].price === undefined, `${l}: prices hidden, the item’s too`, c);
    ok(c && c.plate === 'TEST1' && c.bought === '2020-01-02', `${l}: plate and purchase date shown`, c);
    ok(soldShown ? s && s.sold_on === '2021-06-01' && s.sold_for === undefined : !s, soldShown ? `${l}: a sold car shows when it sold, never for what` : `${l}: a sold car hidden, as the account says`, s); });
  // (an id carries the moment it was made: a visitor gets a stand-in for each, the same one while the garage doesn't change)
  await look('ids', (p, l) => { const c = car(p.vehicles, '2001 test car'), t = JSON.stringify(p);
    ok(c && c.id && c.id !== V && c.items[0] && c.items[0].id && c.items[0].id !== I && !t.includes(V) && !t.includes(VS) && !t.includes(I), `${l}: a vehicle's and an item's own ids aren't shown, each has a stand-in`, c && [c.id, c.items[0] && c.items[0].id]); });
  { const a = JSON.stringify((await view(nobody)).vehicles.map(v => [v.id, v.items.map(i => i.id)])), b = JSON.stringify((await view(other)).vehicles.map(v => [v.id, v.items.map(i => i.id)]));
    ok(a === b, 'the stand-ins are the same from one look to the next', [a, b]); }
  const set = async f => { const r = await owner.call('profile', f); ok(r.ok, 'the switch saves: ' + JSON.stringify(f), r); };
  await set({ hide_prices: false });
  await look('prices shown', (p, l) => { const c = car(p.vehicles, '2001 test car'); ok(c && c.price === 12345 && c.items[0].price === 800, `${l}: prices shown`, c); noLocked(p, l); });
  await set({ hide_sold: true });
  await look('sold hidden', (p, l) => ok(!car(p.vehicles, '1999 sold car'), `${l}: a sold car hidden`, p.vehicles.map(v => v.name)));
  await set({ hide_plates: true });
  await look('plates hidden', (p, l) => { const c = car(p.vehicles, '2001 test car'); ok(c && c.plate === undefined && c.state === undefined, `${l}: plate and state hidden`, c); });
  await set({ hide_items: true });
  await look('items hidden', (p, l) => { const c = car(p.vehicles, '2001 test car'); ok(c && c.items.length === 0, `${l}: items hidden`, c); });
  await set({ hide_owned: true, hide_sold: false, hide_items: false });
  await look('time owned hidden', (p, l) => { const c = car(p.vehicles, '2001 test car'), s = car(p.vehicles, '1999 sold car');
    ok(c && c.bought === undefined && c.items[0] && c.items[0].date === undefined && s && s.sold_on === undefined, `${l}: purchase, item and sold dates hidden`, [c, s]); });
  await set({ private: true });
  await look('private', (p, l) => ok(p.private === true && p.vehicles === undefined, `${l}: a private garage shows its name alone`, p));
  const ALL = /q === '\*'/.test(SRC);   // (a copy with the list of every garage)
  j = ALL ? await other.call('search?q=*') : {ok: true};
  if (ALL) ok(j.ok && !(j.results || []).some(r => r.username === 'towner'), 'a private garage isn’t in the list of every garage', j.results);
  j = await other.call('search?q=towner');
  const pr = (j.results || []).find(r => r.username === 'towner');
  ok(j.ok && pr && pr.private === true && pr.vehicles === undefined && pr.total === undefined, 'a private garage’s exact name finds it, with nothing else', j.results);
  await set({ private: false, hide_prices: true, hide_plates: false, hide_owned: false });
  j = await other.call('search?q=' + (ALL ? '*' : 'towner'));
  const row = (j.results || []).find(r => r.username === 'towner');
  ok(row && row.vehicles === 1 && row.total === null, 'search counts current cars only (not the sold one), with no total while prices are hidden', j.results);
  if (ALL) { j = await nobody.call('search?q=*');
  ok(j.ok && j.results.length === 0, 'the list of every garage is for people signed in', j); }
  // search's total by the garage page's own rule: only where more than half of the current vehicles have a purchase price (the sold one never counts, either way)
  { await set({ hide_prices: false });
    const W = [0, 1].map(() => 'v' + crypto.randomBytes(6).toString('hex')), got = [], see = async () => got.push(((await other.call('search?q=towner')).results || []).find(r => r.username === 'towner') || {}); await see();
    await owner.call('garage', { ops: [{ kind: 'vehicle', id: W[0], fields: { name: '2003 car with no price' } }] }); await see();
    await owner.call('garage', { ops: [{ kind: 'vehicle', id: W[1], fields: { name: '2004 car with one', price: 1000 } }] }); await see();
    ok(got[0].vehicles === 1 && got[0].total === 1314500 && got[1].vehicles === 2 && !got[1].total && got[2].vehicles === 3 && got[2].total === 1414500, 'search says a garage’s total only where more than half of its current cars have a purchase price', got);
    await owner.call('garage', { ops: W.map(id => ({ kind: 'vehicle', id, op: 'del' })) }); await set({ hide_prices: true }); }
  }

  group = 'who can change what';
  const mine = async () => (await owner.call('garage')).vehicles;
  const before = JSON.stringify(await mine());
  await other.call('garage', { ops: [
    { kind: 'vehicle', id: V, fields: { name: 'taken over', price: 1 } },
    { kind: 'vehicle', id: VS, op: 'del' },
    { kind: 'item', id: I, fields: { vehicle: V, name: 'changed', price: 1 } },
    { kind: 'item', id: 'i' + crypto.randomBytes(6).toString('hex'), fields: { vehicle: V, name: 'slipped in', price: 1 } },
    { kind: 'item', id: I, op: 'del' }] });
  ok(JSON.stringify(await mine()) === before, 'someone else can’t change, delete or add to another person’s car or items');
  j = await nobody.call('garage', { ops: [{ kind: 'vehicle', id: V, op: 'del' }] });
  ok(j.status === 401 && JSON.stringify(await mine()) === before, 'logged out, nothing is saved', j);
  j = await other.call('profile', { username: 'towner', private: true });
  if (pub.profile) ok((await view(nobody)).private === false, 'a profile change only ever changes your own');

  group = 'a numbered car’s unit';   // (a person's car: a build number among its specs)
  { const U = '2011 porsche 911 gt3 rs 4.0', uid = 'v' + crypto.randomBytes(6).toString('hex'), put = fields => owner.call('garage', { ops: [{ kind: 'vehicle', id: uid, fields }] }), got = async () => car(await mine(), U), seen = async () => car(((await view(nobody)) || {}).vehicles, U);
    await put({ name: U, paint: '#ffffff', specs: { unit: ' 076 / 600 ' } }); let m = await got(), p = await seen();
    ok(m && m.specs && m.specs.unit === '076/600' && p && p.specs && p.specs.unit === '076/600', 'a person’s car keeps a build number among its specs, and whoever can see the car gets it', [m, p]);
    await put({ specs: { miles: null, transmission: '6-speed manual', engine: 'flat six', wheel: null, brake: null } }); m = await got();
    ok(m.specs.unit === '076/600' && m.specs.engine === 'flat six' && m.specs.transmission === '6-speed manual', 'specs saved by a page that doesn’t know of it (no unit at all) keep it, and are saved', m.specs);
    await put({ specs: null }); m = await got();
    ok(m.specs && m.specs.unit === '076/600' && !m.specs.engine, 'and so do specs such a page has emptied', m.specs);
    await put({ price: 100 }); m = await got();
    ok(m.specs.unit === '076/600' && m.price === 100, 'a save of something else leaves it', m);
    await put({ specs: { engine: 'flat six', unit: '599/600' } }); const u1 = (await got()).specs.unit; await put({ specs: { engine: 'flat six', unit: 'no. 7 of 600' } }); m = await got();
    ok(u1 === '599/600' && m.specs.unit === '' && m.specs.engine === 'flat six', 'a save that names it changes it, and what isn’t a build number is none', [u1, m.specs]);
    await put({ specs: { unit: '599/600' } }); await put({ specs: { miles: null, transmission: '', engine: '', wheel: null, brake: null, unit: '' } }); m = await got();
    ok(m && !m.specs, 'a save that names it empty takes it off, and specs with nothing left are none', m);
    await owner.call('garage', { ops: [{ kind: 'vehicle', id: uid, op: 'del' }] }); }

  group = 'again: a vehicle back in the garage';   // (a sold vehicle's later entry, linked to it: the server's rules, what others see, deletes)
  { const rid = () => 'v' + crypto.randomBytes(6).toString('hex'), save = ops => owner.call('garage', { ops }), put = (id, fields) => save([{ kind: 'vehicle', id, fields }]), byId = async id => (await mine()).find(v => v.id === id);
    const GT = '2004 porsche 911 gt3', A = rid(), B = rid(), C = rid(), D = rid(), X = rid(), set = f => owner.call('profile', f); let theirs = '';
    // the later entry first in the save, its earlier entry after it: the link is set once the rest of the save is in
    j = await save([{ kind: 'vehicle', id: B, fields: { name: GT, paint: '#8a8d8f', paint_name: 'seal grey metallic', bought: '2023-04-01', again: A } },
      { kind: 'vehicle', id: A, fields: { name: GT, paint: '#8a8d8f', paint_name: 'seal grey metallic', bought: '2016-06-01', status: 'sold', sold_on: '2019-03-01' } }]);
    let a = await byId(A), b = await byId(B);
    ok(j.ok && !j.skipped && a && b && b.again === A && a.again === null, 'the seal grey gt3 sold, then back: its later entry links to the earlier one, both entries their own, set in one save whatever the order', [j.skipped, a && a.again, b && b.again]);
    if (pub.profile) { const p = await view(nobody), pa = car(p.vehicles.filter(v => v.bought === '2016-06-01'), GT), pb = car(p.vehicles.filter(v => v.bought === '2023-04-01'), GT);
      ok(pa && pb && pb.again === pa.id && pa.id !== A && !JSON.stringify(p).includes(A), 'others get the link as the earlier entry’s stand-in, never its own id', [pa && pa.id, pb && pb.again]);
      await set({ hide_sold: true }); const q = await view(nobody), qb = car(q.vehicles, GT);
      ok(qb && qb.again === null && !q.vehicles.some(v => v.status === 'sold'), 'with sold vehicles hidden, the link isn’t given (the earlier entry is sold, so hidden): nothing says it is there', qb);
      await set({ hide_sold: false }); }
    // a link the rules refuse is left out, the rest of the save kept, and the answer says so
    const refused = async (fields, label, id = C) => { j = await put(id, fields); const c = await byId(id); ok(j.ok && j.skipped && j.skipped.again === 1 && c && !c.again, label, [j.skipped, c && c.again]); };
    await save([{ kind: 'vehicle', id: C, fields: { name: GT, paint: '#8a8d8f' } }, { kind: 'vehicle', id: D, fields: { name: GT, paint: '#8a8d8f' } }]);
    await refused({ again: A, price: 5 }, 'an earlier entry that already has a later one can’t take another');
    ok((await byId(C)).price === 5, 'and the rest of that save is kept', (await byId(C)).price);
    await refused({ again: D }, 'an earlier entry that isn’t sold is refused');
    await refused({ again: C }, 'a vehicle can’t be its own earlier entry');
    await refused({ again: 'v' + 'nosuchcar0001' }, 'an id that is no vehicle is refused');
    theirs = rid(); await other.call('garage', { ops: [{ kind: 'vehicle', id: theirs, fields: { name: GT, status: 'sold', sold_on: '2018-01-01' } }] });
    await refused({ again: theirs }, 'another garage’s vehicle is refused');
    ok(!(await other.call('garage')).vehicles.some(v => v.again), 'and nothing changes in that garage');
    // a loop: A before B, B before C; A can't come after C
    await put(B, { status: 'sold', sold_on: '2024-01-01' }); j = await put(C, { again: B }); ok(j.ok && !j.skipped && (await byId(C)).again === B, 'three entries: each links to the one before it', (await byId(C)).again);
    await put(C, { status: 'sold', sold_on: '2025-01-01' }); await refused({ again: C }, 'a link that would make a loop is refused', A);
    // whole vins kept in the clear: two different ones are refused, the same one is linked
    const V1 = rid(), V2 = rid(), V3 = rid();
    await save([{ kind: 'vehicle', id: V1, fields: { name: '1999 vin test one', status: 'sold', sold_on: '2020-01-01', vin: 'TESTCAR0000000002' } }, { kind: 'vehicle', id: V2, fields: { name: '1999 vin test one', vin: 'TESTCAR0000000998' } }, { kind: 'vehicle', id: V3, fields: { name: '1999 vin test renamed', vin: 'testcar0000000002' } }]);
    await refused({ again: V1 }, 'two different whole vins can’t be one vehicle', V2);
    j = await put(V3, { again: V1 }); ok(j.ok && !j.skipped && (await byId(V3)).again === V1, 'the same vin links, whatever the names say', (await byId(V3)).again);
    // kept by saves that don't name it; changed only by one that does
    await put(B, { price: 9 }); await put(B, { name: GT, paint: '#123456', paint_name: 'repainted test' }); b = await byId(B);
    ok(b.again === A && b.price === 9, 'a save of other details (a page that doesn’t know of it, or a repaint) leaves the link', b.again);
    for (const bad of [5, ['x'], { a: 1 }, true]) { j = await put(B, { again: bad }); if (j.status !== 200 || (await byId(B)).again !== A) ok(false, 'anything but an id or empty is left out, with no server error', [bad, j.status]); }
    // the earlier entry marked owned again: the link stays (the page says so), never taken off by itself
    await put(A, { status: 'active', sold_on: null }); ok((await byId(B)).again === A, 'an earlier entry marked owned again keeps its later entry’s link', (await byId(B)).again);
    j = await put(B, { again: A }); ok(j.ok && j.skipped && j.skipped.again === 1 && (await byId(B)).again === A, 'sent again then, it is refused (not sold) and what was there stays', j.skipped);
    await put(A, { status: 'sold', sold_on: '2019-03-01' });
    j = await put(B, { again: null }); ok(j.ok && (await byId(B)).again === null && !!(await byId(A)), 'sent empty, the link is taken off, both entries kept', (await byId(B)).again);
    j = await put(B, { again: A }); ok(j.ok && !j.skipped && (await byId(B)).again === A, 'and it can be set again', j.skipped);
    // deletes: the earlier entry deleted takes no other vehicle with it, and leaves no link to nothing
    j = await save([{ kind: 'vehicle', id: B, op: 'del' }]); ok(j.ok && !(await byId(B)) && (await byId(A)) && (await byId(C)).again === null, 'a middle entry deleted: the one after it links to nothing (never on to the one before), the one before is kept', [(await byId(C)).again]);
    j = await save([{ kind: 'vehicle', id: V1, op: 'del' }]); ok(j.ok && (await byId(V3)) && (await byId(V3)).again === null, 'the earlier entry deleted: the later one is kept, linked to nothing', (await byId(V3)) && (await byId(V3)).again);
    await save([A, C, D, V2, V3, X].map(id => ({ kind: 'vehicle', id, op: 'del' }))); await other.call('garage', { ops: [{ kind: 'vehicle', id: theirs, op: 'del' }] }); }

  group = 'a garage’s order';   // (an edit never moves a vehicle, a person's or a dealer's; two alike in place and name come in one order every time; the admin's import reads each one's place)
  { const p = new Person('a garage’s order', '10.0.0.24'), rid = () => 'v' + crypto.randomBytes(6).toString('hex'), save = ops => p.call('garage', { ops }), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const listed = async () => ((await p.call('garage')).vehicles || []).map(v => [v.id, v.order]);
    j = await p.signup('torder', 'order password 1', await inv()); ok(j.ok, 'an account for these', j);
    // the owned list numbered from 1 and the sold list from 1 too, as a drag in each leaves them: the two lists share numbers
    const [A1, S1, S2, A2, A3, A4] = Array.from({ length: 6 }, rid);
    j = await save([{ kind: 'vehicle', id: A4, fields: { name: '1995 land rover defender', order: 4 } }, { kind: 'vehicle', id: A3, fields: { name: '1993 puch 230ge', order: 3 } },
      { kind: 'vehicle', id: S1, fields: { name: '1993 mercedes 230ge', order: 1, status: 'sold' } }, { kind: 'vehicle', id: A2, fields: { name: '1990 mercedes 300ge', order: 2 } },
      { kind: 'vehicle', id: S2, fields: { name: '1979 mercedes 280ge', order: 2, status: 'sold' } }, { kind: 'vehicle', id: A1, fields: { name: '1988 mercedes 300ge', order: 1 } }]);
    const was = [[A1, 1], [S1, 1], [S2, 2], [A2, 2], [A3, 3], [A4, 4]];
    ok(j.ok && same(await listed(), was), 'a garage is sent by each vehicle’s place, then its name', await listed());
    j = await save([{ kind: 'vehicle', id: A3, fields: { specs: { wheel: ['#1a1c25', 'black'] }, price: 41000 } }]);
    ok(j.ok && same(await listed(), was), 'the puch’s wheels and price changed, in the middle of the garage: nothing moves, and no place changes', await listed());
    j = await save([{ kind: 'vehicle', id: S1, fields: { sold_on: '2024-05-01', price: 18000 } }]);
    ok(j.ok && same(await listed(), was), 'a sold vehicle changed: nothing moves', await listed());
    // two alike in place and name, the one with the later id saved first: the id decides, every time
    const tw = rid(), T1 = tw + 'a', T2 = tw + 'b';
    await save([{ kind: 'vehicle', id: T2, fields: { name: '2006 bmw f 650 gs', order: 9 } }]); await save([{ kind: 'vehicle', id: T1, fields: { name: '2006 bmw f 650 gs', order: 9 } }]);
    const tl = async () => (await listed()).map(x => x[0]).filter(id => id === T1 || id === T2);
    ok(same(await tl(), [T1, T2]), 'two vehicles alike in place and name: sent in the order of their ids, not the order they were saved in', await tl());
    await save([{ kind: 'vehicle', id: T1, fields: { price: 4400 } }]); await save([{ kind: 'vehicle', id: T2, fields: { bought: '2020-01-01' } }]);
    ok(same(await tl(), [T1, T2]), 'and each changed: still in that order', await tl());
    j = await admin.call('admin/garage?u=torder');
    if (j.ok && Array.isArray(j.vehicles)) ok(j.vehicles.length === 8 && j.vehicles.every(v => typeof v.order === 'number') && j.vehicles.some(v => v.name === '1995 land rover defender' && v.order === 4) && same(j.places, []), 'the admin’s “add from a csv” is told each vehicle’s place (its cars go after the garage’s last), and no places for a person', [j.vehicles.map(v => [v.name, v.order]), j.places]);
    const dj = await admin.call('admin/dealer', { username: 'torder', on: true });
    if (dj.status !== 404) {   // (a copy with no dealers skips these)
      ok(dj.ok, 'the same garage made a dealer’s', dj);
      j = await save([{ kind: 'vehicle', id: A3, fields: { dealer: { miles: 61000, wheel: ['#1a1c25', 'black'] } } }]);
      const d = ((await p.call('garage')).vehicles || []).find(v => v.id === A3);
      ok(j.ok && d && d.dealer && d.dealer.miles === 61000 && same((await listed()).slice(0, 6), was), 'a dealer’s listing changed, in the middle of the garage: nothing moves', await listed());
      j = await save([{ kind: 'vehicle', id: A2, fields: { status: 'pending' } }]);
      ok(j.ok && same((await listed()).slice(0, 6), was), 'one marked pending: nothing moves', await listed());
      // a listing placed with no plate typed keeps its place, and the admin's import is told the dealer's places (a listing with no plate and no place is counted on the first)
      j = await p.call('profile', { dealer: { places: [['ontario', 'toronto'], ['oregon', 'portland']] } });
      const ap = await admin.call('admin/garage?u=torder');
      ok(j.ok && same(ap.places, [['ontario', 'toronto'], ['oregon', 'portland']]), 'the admin’s “add from a csv” is told a dealer’s places', ap.places);
      j = await save([{ kind: 'vehicle', id: A4, fields: { state: 'british columbia' } }]); const lp = ((await p.call('garage')).vehicles || []).find(v => v.id === A4);
      ok(j.ok && lp && lp.state === 'british columbia' && !lp.plate, 'a listing placed with no plate typed keeps its place', lp && [lp.state, lp.plate]);
    } }

  // the server's garage limit, which the page's one retry counts on and leaves as it is: one garage a half second from an address, a request turned away
  // doesn't restart the wait, and one asked again past it is let through
  group = 'a garage asked for too soon';
  { const v = new Person('two garages at once', '10.0.0.30'), a = await v.call('u/towner', undefined, { raw: true }); await sleep(200);
    const b = await v.call('u/towner', undefined, { raw: true }); await sleep(400); const c = await v.call('u/towner', undefined, { raw: true });
    ok(a.ok && b.status === 429 && /slow down/.test(b.error || '') && c.ok, 'from one address a second garage within half a second is turned away (429), and one asked again after the half second is let through, the turned-away one not restarting the wait', [a.status, b.status, c.status]); }

  // username subdomains: name.<base> is @name's garage as a signed-out visitor sees it, and nothing else; asked with a host of its own (node's fetch can't set one).
  // on a copy without "subdomains" in its site.json, a host like that is the site itself, as before
  { const SUBS = (() => { try { return JSON.parse(fs.readFileSync(path.join(DIR, 'site.json'), 'utf8')).subdomains || null; } catch (e) { return null; } })();
    let hn = 0;   // (each request from an address of its own, so the per-address limits on garage reads don't answer for these)
    const hreq = (host, p, o = {}) => new Promise(res => { hn++; const r = require('http').request({ host: '127.0.0.1', port: PORT, path: p, method: o.method || 'GET', headers: Object.assign({ host, 'cf-connecting-ip': '10.9.' + (hn >> 8 & 255) + '.' + (hn & 255) }, o.headers || {}) },
      x => { let b = ''; x.setEncoding('utf8'); x.on('data', d => { b += d; }); x.on('end', () => { let js = null; try { js = JSON.parse(b); } catch (e) {} res({ status: x.statusCode, h: x.headers, body: b, json: js }); }); });
      r.on('error', e => res({ status: 0, h: {}, body: String(e), json: null })); if (o.body) r.write(o.body); r.end(); });
    const titleOf = b => (/<title>([^<]*)<\/title>/.exec(b) || [])[1], canonOf = b => (/<link rel="canonical" href="([^"]*)">/.exec(b) || [])[1] || '', same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const ownerCookie = '__Host-lh=' + owner.jar.get('__Host-lh'), name = JSON.parse(fs.readFileSync(path.join(DIR, 'site.json'), 'utf8')).name;
    if (!SUBS) {
      group = 'username subdomains, off';
      const a = await hreq('towner.example.com', '/plates'), b = await hreq('towner.example.com', '/api/me', { headers: { cookie: ownerCookie } });
      ok(a.status === 200 && b.json && b.json.user && b.json.user.username === 'towner', 'a site without "subdomains": a subdomain’s host is the site itself, as before (its pages, its sign in)', [a.status, b.json && b.json.user]);
      { const nf = await hreq('towner.example.com', '/nothing/here'), back = (/<a class="back" href="([^"]*)"/.exec(nf.body) || [])[1];
        ok(nf.status === 404 && back === '/', 'a site without "subdomains": its not found page links back to its own front page, as before', [nf.status, back]); }
    } else {
      group = 'username subdomains';
      const B = SUBS.base, at = n => n + '.' + B, home = 'https://' + B;
      // the accounts: a person (towner), a dealer (torder, if this copy has dealers), a private garage and a short name
      const pv = new Person('a private garage', '10.0.0.26'), sh = new Person('a short name', '10.0.0.27');
      j = await pv.signup('tsubpriv', 'private password 1', await inv()); ok(j.ok, 'an account for a private garage', j);
      j = await pv.call('profile', { private: true }); ok(j.ok, 'made private', j);
      j = await sh.signup('q7', 'short password 1', await inv({ reserved_name: 'q7' })); ok(j.ok, 'an account with a short name, held for it by an invite', j);
      const torderDealer = ((await nobody.call('u/torder')).profile || {}).dealer;
      for (const [who, what] of [['towner', 'a person’s garage'], ...(torderDealer ? [['torder', 'a dealer’s garage']] : []), ['tsubpriv', 'a private garage'], ['q7', 'a short username']]) {
        const pg = await hreq(at(who), '/'), main = await nobody.call('u/' + who), sub = await hreq(at(who), '/api/u/' + who), subOwn = await hreq(at(who), '/api/u/' + who, { headers: { cookie: ownerCookie } });
        ok(pg.status === 200 && titleOf(pg.body) === '@' + who + ' on ' + name && canonOf(pg.body) === home + '/@' + who && /no-cache/.test(pg.h['cache-control'] || '') && !pg.h['set-cookie'],
          what + ': its subdomain is the app’s page, titled as /@' + who + ' is, with ' + home + '/@' + who + ' as its canonical address, never kept by a cache', [pg.status, titleOf(pg.body), canonOf(pg.body), pg.h['cache-control']]);
        ok(sub.status === 200 && main.ok && same(sub.json, { ok: true, profile: main.profile }) && same(subOwn.json, sub.json) && !sub.h['set-cookie'] && /no-store/.test(sub.h['cache-control'] || ''),
          what + ': its subdomain’s api gives exactly what anyone signed out gets at /@' + who + ', whatever cookie comes with it', [sub.status, sub.json && Object.keys(sub.json.profile || {})]);
      }
      if (torderDealer) { const d = await hreq(at('torder'), '/api/u/torder'); ok(!!(d.json && d.json.profile && d.json.profile.dealer), 'the dealer’s subdomain shows it as a dealer’s garage', d.status); }
      { const pp = await hreq(at('tsubpriv'), '/api/u/tsubpriv'); ok(pp.json && pp.json.profile && pp.json.profile.private === true && !pp.json.profile.vehicles, 'the private garage’s subdomain says it is private and shows nothing of it', pp.json); }
      { const pg = await hreq(at('tnosuch1'), '/'), api = await hreq(at('tnosuch1'), '/api/u/tnosuch1');
        ok(pg.status === 200 && titleOf(pg.body) === name && !canonOf(pg.body) && api.status === 404, 'a username no one has: the same page as /@ a name no one has (its title the site’s, no canonical address), and the api says no one by that name', [pg.status, titleOf(pg.body), api.status]); }
      { const me = await hreq(at('towner'), '/api/me', { headers: { cookie: ownerCookie } });
        ok(me.status === 200 && me.json && me.json.user === null && me.json.site && !me.h['set-cookie'], 'on a subdomain, /api/me is always signed out, whatever cookie comes, and sets none', me.json && me.json.user); }
      { const bad = []; for (const [p, o] of [['/api/garage', {}], ['/api/profile', {}], ['/api/admin', {}], ['/api/search?q=towner', {}], ['/api/u/tother', {}], ['/api/health', {}], ['/api/invite/abc', {}]]) { const r = await hreq(at('towner'), p, Object.assign({ headers: { cookie: ownerCookie } }, o)); if (r.status !== 404) bad.push([p, r.status]); }
        for (const p of ['/api/login', '/api/garage', '/api/logout', '/']) { const r = await hreq(at('towner'), p, { method: 'POST', headers: { cookie: ownerCookie, 'content-type': 'application/json', origin: 'https://' + at('towner') }, body: '{}' }); if (r.status !== 405) bad.push(['POST ' + p, r.status]); }
        ok(!bad.length, 'a subdomain answers nothing else of the api (404) and no post at all (405), signed in or not', bad); }
      { const bad = []; for (const p of ['/@tother', '/plates', '/style', '/admin', '/privacy', '/terms', '/about', '/404', '/404.html', '/beta', '/nothing/here']) { const r = await hreq(at('towner'), p + '?x=1', { headers: { 'x-forwarded-host': 'elsewhere.example' } }); if (r.status !== 302 || r.h.location !== home + p + '?x=1') bad.push([p, r.status, r.h.location]); }
        ok(!bad.length, 'every other page of a subdomain goes to the same page on ' + home + ' (the address made from site.json, never from the request)', bad); }
      // asked over plain http (cloudflare's x-forwarded-proto says so): the same garage's address over https; www to the site; a kept name still not found.
      // (the local dev server rewrites a redirect to the request's own address into its own scheme, http, so for those only the address after the scheme is checked)
      { const a = await hreq(at('towner'), '/@x?y=1', { headers: { 'x-forwarded-proto': 'http' } }), b = await hreq(at('towner'), '/', { headers: { 'x-forwarded-proto': 'http' } }), c = await hreq(at('towner'), '/@x?y=1', { headers: { 'x-forwarded-proto': 'https' } });
        const w = await hreq(at('www'), '/plates', { headers: { 'x-forwarded-proto': 'http' } }), k = await hreq(at('api'), '/', { headers: { 'x-forwarded-proto': 'http' } });
        const tail = l => String(l || '').replace(/^https?:/, '');
        ok(a.status === 301 && tail(a.h.location) === '//' + at('towner') + '/@x?y=1' && b.status === 301 && tail(b.h.location) === '//' + at('towner') + '/' && c.status === 302 && c.h.location === home + '/@x?y=1'
          && w.status === 301 && w.h.location === home + '/plates' && k.status === 404, 'a garage’s address asked over plain http goes to itself over https; www to the site over https; a kept name is still not found', [a.status, a.h.location, b.status, c.status, w.h.location, k.status]); }
      { const bad = []; for (const l of ['api', 'admin', 'mail', 'dev', 'staging', 'status', 'cdn', 'assets', ...(SUBS.skip || [])]) { const r = await hreq(at(l), '/'), a = await hreq(at(l), '/api/u/' + l); if (r.status !== 404 || a.status !== 404) bad.push([l, r.status, a.status]); }
        const w = await hreq(at('www'), '/plates?x=1');
        ok(!bad.length && w.status === 301 && w.h.location === home + '/plates?x=1', 'the subdomains kept for the site’s own addresses are never a garage (not found), and www goes to the site itself', [bad, w.status, w.h.location]); }
      // the not found page there: its link back goes to the site itself, never to that same address (whose front page is the not found page again)
      { const backOf = b => [...String(b).matchAll(/<a\b[^>]*\bhref="([^"]*)"/g)].map(m => m[1]), bad = [];
        for (const h of [at('admin'), at('api'), ...(SUBS.skip || []).map(at), 'a.' + at('towner'), 'a-b.' + B]) { const r = await hreq(h, '/'), l = backOf(r.body);
          if (r.status !== 404 || !/text\/html/.test(r.h['content-type'] || '') || !l.length || l.some(x => x !== home + '/')) bad.push([h, r.status, l]); }
        const own = await hreq(B, '/nothing/here'), ownBack = backOf(own.body);
        ok(!bad.length && own.status === 404 && ownBack.length && ownBack.every(x => x === '/'), 'a kept or impossible subdomain’s not found page (still a 404) links back to ' + home + '/; the site’s own not found page still links to /', [bad, own.status, ownBack]); }
      { const bad = []; for (const h of ['a.' + at('towner'), 'a-b.' + B, 'x'.repeat(21) + '.' + B, '_x.' + B]) { const r = await hreq(h, '/'); if (r.status !== 404) bad.push([h, r.status]); }
        const up = await hreq(at('TOWNER'), '/');
        ok(!bad.length && up.status === 200 && canonOf(up.body) === home + '/@towner', 'a subdomain a username can’t be (two levels down, a dash, 21 characters, an underscore) is not found; capitals in a host are the same garage', [bad, up.status]); }
      { const a = await hreq(at('towner'), '/api/u/towner'), b = await hreq(at('tsubpriv'), '/api/u/tsubpriv'), c = await hreq(at('tother'), '/');
        ok(a.json && b.json && a.json.profile.username === 'towner' && b.json.profile.username === 'tsubpriv' && titleOf(c.body) === '@tother on ' + name, 'each subdomain answers for its own garage only', 0); }
      // the site itself, as before
      { const pl = await hreq(B, '/plates'), u = await hreq(B, '/@towner'), me = await hreq(B, '/api/me', { headers: { cookie: ownerCookie } }), x = await hreq(B, '/api/profile', { method: 'POST', headers: { cookie: ownerCookie, 'content-type': 'application/json', origin: 'https://' + at('towner') }, body: '{}' });
        ok(pl.status === 200 && titleOf(u.body) === '@towner on ' + name && !canonOf(u.body) && me.json && me.json.user && me.json.user.username === 'towner' && x.status === 403,
          'the site itself is as before (its pages, /@towner with no canonical, signed in by its own cookie), and a post from a subdomain’s page to it is refused', [pl.status, me.json && !!me.json.user, x.status]); }
      // no name a subdomain is kept for can become a username, however it's asked
      { const s = await new Person('a kept name', '10.0.0.28').signup('status', 'kept password 1', await inv()), i = await admin.call('admin/invite', { reserved_name: 'cdn' }), w = await new Person('waitlist kept', '10.0.0.29').call('waitlist', { ig: 'someone', email: 'x@example.com', msg: 'let me in', name: 'assets' });
        ok(!s.ok && /isn’t available/.test(s.error) && !i.ok && w.status === 409, 'a kept name: sign up refuses it, the admin’s invite can’t hold it, the waitlist says it’s taken', [s.error, i.error, w.status]); }
    } }

  group = 'deleted stays deleted';   // (a save from a device that hadn't heard of a delete: astra 6.3's review, finding 2)
  { const p = new Person('two devices', '10.0.0.12'), rid = () => crypto.randomBytes(6).toString('hex');
    j = await p.signup('tgone', 'gone password 1', await inv());
    ok(j.ok, 'an account for these', j);
    const gv = 'v' + rid(), gi = 'i' + rid(), gv2 = 'v' + rid(), gi2 = 'i' + rid();
    j = await p.call('garage', { ops: [{ kind: 'vehicle', id: gv, fields: { name: '1970 ford torino', plate: 'ABC123' } }, { kind: 'item', id: gi, fields: { vehicle: gv, name: 'filter', price: 12 } }, { kind: 'vehicle', id: gv2, fields: { name: '1999 bmw m3' } }] });
    ok(j.ok && car(j.vehicles, '1970 ford torino') && car(j.vehicles, '1999 bmw m3') && !j.skipped, 'two cars, one with an item, and nothing left out', j);
    await p.call('garage', { ops: [{ kind: 'vehicle', id: gv, op: 'del' }] });
    j = await p.call('garage', { ops: [{ kind: 'vehicle', id: gv, fields: { name: 'renamed', price: 5 } }, { kind: 'vehicle', id: gv, fields: { price: 7 } }, { kind: 'item', id: gi, fields: { vehicle: gv, name: 'filter', price: 13 } }] });
    ok(j.ok && !car(j.vehicles, 'renamed') && !car(j.vehicles, '1970 ford torino') && j.skipped && j.skipped.gone === 3 && !j.skipped.full, 'an edit from a device that hadn’t heard of a delete doesn’t bring the car or its item back, and the answer says so', j.skipped);
    await p.call('garage', { ops: [{ kind: 'item', id: gi2, fields: { vehicle: gv2, name: 'wipers', price: 20 } }] });
    await p.call('garage', { ops: [{ kind: 'item', id: gi2, op: 'del' }] });
    j = await p.call('garage', { ops: [{ kind: 'item', id: gi2, fields: { vehicle: gv2, name: 'wipers', price: 21 } }] });
    ok(j.ok && car(j.vehicles, '1999 bmw m3').items.length === 0 && j.skipped && j.skipped.gone === 1, 'a deleted item doesn’t come back either', j.skipped);
    j = await p.call('garage', { ops: [{ kind: 'vehicle', id: 'v' + rid(), fields: { name: '2001 audi tt' } }] });
    ok(j.ok && car(j.vehicles, '2001 audi tt') && !j.skipped, 'a new car still saves', j.skipped);
  }
  group = 'a full garage';   // (finding 8: a car past the limit was left out and the save still taken as done)
  { const p = new Person('a full garage', '10.0.0.13'), rid = () => crypto.randomBytes(6).toString('hex');
    j = await p.signup('tfull', 'full password 1', await inv());
    for (let k = 0; k < 10; k++) j = await p.call('garage', { ops: Array.from({ length: 100 }, (_, n) => ({ kind: 'vehicle', id: 'v' + rid(), fields: { name: `car ${k * 100 + n}` } })) });
    ok(j.ok && (j.vehicles || []).length === 1000 && !j.skipped, 'a garage takes 1,000 vehicles', (j.vehicles || []).length);
    j = await p.call('garage', { ops: [{ kind: 'vehicle', id: 'v' + rid(), fields: { name: 'one too many' } }] });
    ok(j.ok && !car(j.vehicles, 'one too many') && j.skipped && j.skipped.full === 1, 'the 1,001st is left out, and the answer says so', j.skipped);
    // (astra 6.3's third review, finding 2: a car deleted and another added in the same save, at the limit: the delete wasn't counted)
    const old = j.vehicles[0].id, rep = 'v' + rid();
    j = await p.call('garage', { ops: [{ kind: 'vehicle', id: old, op: 'del' }, { kind: 'vehicle', id: rep, fields: { name: 'the replacement' } }] });
    ok(j.ok && (j.vehicles || []).length === 1000 && j.vehicles.some(v => v.id === rep) && !j.vehicles.some(v => v.id === old) && !j.skipped, 'one car deleted and one added in the same save, at the limit: the new one is kept', j.skipped);
    j = await p.call('garage', { ops: [{ kind: 'vehicle', id: 'v' + rid(), fields: { name: 'still too many' } }] });
    ok(j.ok && !car(j.vehicles, 'still too many') && j.skipped && j.skipped.full === 1, 'and the garage is full again after it', j.skipped);
  }

  group = 'a save of many changes, each with its mark';   // (each change's mark is kept in applied, four values a row: a statement holds 25 at most, d1 binding 100 values at most)
  { const p = new Person('a save of many changes', '10.0.0.19'), rid = () => crypto.randomBytes(6).toString('hex');
    j = await p.signup('tmany', 'many password 1', await inv());
    for (const n of [26, 30, 100]) { const ops = Array.from({ length: n }, (_, k) => ({ kind: 'vehicle', id: 'v' + rid(), q: 'tm' + rid() + '.' + k, srev: '', fields: { name: `car ${n} ${k}` } }));
      j = await p.call('garage', { ops }); const had = (j.vehicles || []).length, again = await p.call('garage', { ops });
      ok(j.ok && !j.skipped && ops.every(o => (j.vehicles || []).some(v => v.id === o.id)), 'a save of ' + n + ' changes, each with its page’s mark: every one is written', [j.ok, j.error, j.status, had]);
      ok(again.ok && !again.skipped && (again.vehicles || []).length === had, 'and sent again (its answer lost), none is written twice', [again.ok, again.error, (again.vehicles || []).length, had]); } }

  group = 'a garage’s items in all';   // (10,000 items to an account: the nightly backup is made whole in the server's memory, and a million rows would not fit)
  { const p = new Person('a garage of items', '10.0.0.15'), rid = () => crypto.randomBytes(6).toString('hex'), cars = Array.from({ length: 11 }, () => 'v' + rid());   // (ten filled to 1,000 each, the eleventh with room)
    j = await p.signup('titems', 'items password 1', await inv());
    j = await p.call('garage', { ops: cars.map((id, n) => ({ kind: 'vehicle', id, fields: { name: 'car ' + n } })) });
    const first = []; for (let k = 0; k < 100; k++) { const ops = Array.from({ length: 100 }, (_, n) => ({ kind: 'item', id: 'i' + rid(), fields: { vehicle: cars[k % 10], name: 'part ' + (k * 100 + n) } })); if (!k) first.push(...ops.map(o => o.id)); j = await p.call('garage', { ops }); }
    const all = v => (v || []).reduce((t, c) => t + (c.items || []).length, 0);
    ok(j.ok && all(j.vehicles) === 10000 && !j.skipped, 'an account takes 10,000 items in all', [all(j.vehicles), j.skipped]);
    j = await p.call('garage', { ops: [{ kind: 'item', id: 'i' + rid(), fields: { vehicle: cars[10], name: 'one too many' }, q: 'q-many' }] });
    ok(j.ok && all(j.vehicles) === 10000 && j.skipped && j.skipped.full === 1 && (j.skipped.fullQ || [])[0] === 'q-many', 'the 10,001st is left out though its car has room, and the answer gives its mark', j.skipped);
    j = await p.call('garage', { ops: [{ kind: 'item', id: first[0], op: 'del' }, { kind: 'item', id: 'i' + rid(), fields: { vehicle: cars[10], name: 'the new one' } }] });
    ok(j.ok && all(j.vehicles) === 10000 && !j.skipped, 'one deleted and one added in the same save, at the limit: the new one is kept', j.skipped);
    j = await p.call('garage', { ops: [{ kind: 'vehicle', id: cars[2], op: 'del' }, ...Array.from({ length: 50 }, (_, n) => ({ kind: 'item', id: 'i' + rid(), fields: { vehicle: cars[10], name: 'after ' + n } }))] });
    ok(j.ok && all(j.vehicles) === 9050 && !j.skipped, 'a car deleted makes room for as many items as it held, in the same save', [all(j.vehicles), j.skipped]);
  }

  group = 'a full car';   // (astra 6.3's second review, finding 5: deleting an item made no room on its car within the same save)
  { const p = new Person('a full car', '10.0.0.14'), rid = () => crypto.randomBytes(6).toString('hex'), cv = 'v' + rid();
    j = await p.signup('tfullcar', 'full car password 1', await inv());
    j = await p.call('garage', { ops: [{ kind: 'vehicle', id: cv, fields: { name: '1990 honda civic' } }] });
    const ids = Array.from({ length: 1000 }, () => 'i' + rid());
    for (let k = 0; k < 10; k++) j = await p.call('garage', { ops: ids.slice(k * 100, k * 100 + 100).map((id, n) => ({ kind: 'item', id, fields: { vehicle: cv, name: 'part ' + (k * 100 + n) } })) });
    ok(j.ok && (car(j.vehicles, '1990 honda civic') || { items: [] }).items.length === 1000 && !j.skipped, 'a car takes 1,000 items', j.skipped);
    j = await p.call('garage', { ops: [{ kind: 'item', id: ids[0], op: 'del' }, { kind: 'item', id: 'i' + rid(), fields: { vehicle: cv, name: 'the new one' }, q: 'q-new' }] });
    const items = (car(j.vehicles, '1990 honda civic') || { items: [] }).items;
    ok(j.ok && items.length === 1000 && items.some(i => i.name === 'the new one') && !j.skipped, 'one deleted and one added in the same save, at the limit: the new one is kept', j.skipped);
    j = await p.call('garage', { ops: [{ kind: 'item', id: 'i' + rid(), fields: { vehicle: cv, name: 'one too many' }, q: 'q-over' }] });
    ok(j.ok && j.skipped && j.skipped.full === 1 && (j.skipped.fullQ || [])[0] === 'q-over', 'one over: left out, and the answer gives its mark', j.skipped);
  }
  group = 'a save sent twice';   // (two tabs handing the sending over could both send the same changes; a repeated send is saved once)
  { const p = new Person('sent twice', '10.0.0.16'), rid = () => crypto.randomBytes(6).toString('hex'), v1 = 'v' + rid(), v2 = 'v' + rid();
    j = await p.signup('ttwice', 'twice password 1', await inv());
    const ops = [{ kind: 'vehicle', id: v1, fields: { name: 'here and gone' }, q: 'q1' }, { kind: 'vehicle', id: v1, op: 'del', q: 'q2' }, { kind: 'vehicle', id: v2, fields: { name: 'kept', price: 10 }, q: 'q3' }];
    j = await p.call('garage', { ops });
    ok(j.ok && !car(j.vehicles, 'here and gone') && car(j.vehicles, 'kept') && !j.skipped, 'the first send: added, deleted, added', j.skipped);
    await p.call('garage', { ops: [{ kind: 'vehicle', id: v2, fields: { price: 20 }, q: 'q4' }] });
    j = await p.call('garage', { ops });
    ok(j.ok && !car(j.vehicles, 'here and gone') && (car(j.vehicles, 'kept') || {}).price === 20 && !j.skipped, 'the same send again changes nothing and says nothing (no "deleted elsewhere", the later price kept)', [j.skipped, (car(j.vehicles, 'kept') || {}).price]);
  }
  group = 'a save for another account';   // (a tab still showing one account, after another signed in on the same browser, saved into the new one)
  { const p = new Person('one browser', '10.0.0.15'), rid = () => crypto.randomBytes(6).toString('hex');
    j = await p.signup('tsaveas', 'save as password 1', await inv());
    j = await p.call('garage', { ops: [{ kind: 'vehicle', id: 'v' + rid(), fields: { name: 'for someone else' } }], as: 'someoneelse' });
    ok(j.status === 409 && !car((await p.call('garage')).vehicles, 'for someone else'), 'a save made for another account is refused, and nothing in it kept', j);
    j = await p.call('garage', { ops: [{ kind: 'vehicle', id: 'v' + rid(), fields: { name: 'for this one' } }], as: 'tsaveas' });
    ok(j.ok && car(j.vehicles, 'for this one'), 'a save made for this account is kept', j.error);
  }

  group = 'odd values';
  { const odd = new Person('odd values', '10.0.0.11'), rid = () => crypto.randomBytes(6).toString('hex'), mine = async () => (await odd.call('garage')).vehicles || [];
    j = await odd.signup('toddvals', 'odd password 1', await inv());
    ok(j.ok, 'an account for these', j);
    // names every javascript object carries: fine as a vehicle's name, its state, its look or a color's name; never an id
    const vc = 'v' + rid();
    j = await odd.call('garage', { ops: [{ kind: 'vehicle', id: vc, fields: { name: 'constructor special', state: 'constructor', plate_style: '__proto__', paint: '#112233', paint_name: 'constructor', interior: '#445566', interior_name: '__proto__' } },
      { kind: 'vehicle', id: 'v' + rid(), fields: { name: '__proto__ 911' } }, { kind: 'item', id: 'i' + rid(), fields: { vehicle: vc, name: 'constructor', date: '2022-02-02' } }] });
    ok(j.ok && car(j.vehicles, 'constructor special') && car(j.vehicles, '__proto__ 911') && car(j.vehicles, 'constructor special').items.length === 1, 'a vehicle named "constructor ..." or "__proto__ ..." saves like any other', j);
    j = await nobody.call('u/toddvals');
    ok(j.ok && j.profile && car(j.profile.vehicles, 'constructor special'), 'and shows on its public garage', j);
    j = await odd.call('garage', { ops: [{ kind: 'vehicle', id: 'constructor', fields: { name: '2005 an id of that kind' } }, { kind: 'vehicle', id: '__proto__', fields: { name: '2005 another' } }, { kind: 'vehicle', id: 'toString', fields: { name: '2005 a third' } }] });
    ok(j.ok && !car(j.vehicles, '2005 an id of that kind') && !car(j.vehicles, '2005 another') && !car(j.vehicles, '2005 a third'), 'a new id can’t be one of those names', (j.vehicles || []).map(v => v.id));
    // a date is a day the calendar has
    j = await odd.call('garage', { ops: [{ kind: 'vehicle', id: 'v' + rid(), fields: { name: '2006 no such day', bought: '2024-13-45' } }, { kind: 'vehicle', id: 'v' + rid(), fields: { name: '2006 not a leap year', bought: '2023-02-29' } }, { kind: 'vehicle', id: 'v' + rid(), fields: { name: '2006 leap day', bought: '2024-02-29' } }] });
    ok(j.ok && car(j.vehicles, '2006 no such day') && car(j.vehicles, '2006 no such day').bought == null && car(j.vehicles, '2006 not a leap year').bought == null && car(j.vehicles, '2006 leap day').bought === '2024-02-29', 'a date that isn’t on the calendar isn’t kept (2024-13-45, 2023-02-29); a real one is', (j.vehicles || []).map(v => [v.name, v.bought]));
    // the wrong kind of value in a field is left out, never a server error
    j = await odd.call('garage', { ops: [{ kind: 'vehicle', id: 'v' + rid(), fields: { name: '2007 a list for a color', paint: ['#ffffff'], interior: { a: 1 }, accent: 5, trim: true, reg_tag: ['2027-08'], bought: ['2020-01-01'], price: ['x'], order: {}, state: ['ca'], specs: 'x', dealer: [1] } }] });
    ok(j.status === 200 && car(j.vehicles, '2007 a list for a color') && car(j.vehicles, '2007 a list for a color').paint == null, 'a color sent as a list is left out, with no server error', j);
    // a wrap: its color and name saved, shown to others, and cleared; a wrap color that isn't a hex is left out
    { const wc = 'v' + rid();
      j = await odd.call('garage', { ops: [{ kind: 'vehicle', id: wc, fields: { name: '2019 wrapped test car', paint: '#b3171f', paint_name: 'guards red', wrap: '#6b4f3a', wrap_name: 'mocha brown' } }] });
      const w = car(j.vehicles || [], '2019 wrapped test car');
      ok(j.ok && w && w.wrap === '#6b4f3a' && w.wrap_name === 'mocha brown' && w.paint_name === 'guards red', 'a wrap saves beside the paint, which stays the car’s own', w);
      j = await nobody.call('u/toddvals'); const wp = j.profile && car(j.profile.vehicles, '2019 wrapped test car');
      ok(wp && wp.wrap === '#6b4f3a' && wp.wrap_name === 'mocha brown', 'and others see it', wp);
      j = await odd.call('garage', { ops: [{ kind: 'vehicle', id: wc, fields: { wrap: 'url(x)', wrap_name: null } }] });
      const w2 = car(j.vehicles || [], '2019 wrapped test car');
      ok(j.ok && w2 && w2.wrap == null && w2.wrap_name == null && w2.paint === '#b3171f', 'a wrap taken off (or sent as anything but a hex) leaves none, the paint as it was', w2); }
    // a dealer's cars by those names, and their colors gathered for the lists
    j = await odd.call('garage', { ops: [{ kind: 'vehicle', id: 'v' + rid(), fields: { name: '2020 testmake one', paint: '#a1b2c3', paint_name: 'pts test paint one', interior: '#111111', interior_name: 'designo test hide' } }, { kind: 'vehicle', id: 'v' + rid(), fields: { name: '2021 testmake two', paint: '#c3b2a1', paint_name: 'individual test paint two' } }] });
    const dj = await admin.call('admin/dealer', { username: 'toddvals', on: true });
    if (dj.status !== 404) {   // (a copy with no dealers skips these)
      // the shared named colors change only when the admin approves one: never by a save, an import or the admin's page opening
      group = 'the shared colors, and the admin’s review of dealers’ colors';
      const shared = async () => ((await nobody.call('me')).site || {}).dcolors || {}, has = (dc, l, n, mk) => (dc[l] || []).find(x => x[0] === n && (x[2] || '') === (mk || ''));
      const sug = async () => (await admin.call('admin/colors/new')).rows || [], inSug = (rows, l, mk, n, h) => rows.filter(r => r[0] === l && r[1] === mk && r[2] === n && (!h || r[3] === h)).length;
      const dsave = async fields => { const id = 'v' + rid(), r = await odd.call('garage', { ops: [{ kind: 'vehicle', id, fields, q: 'q' + rid() }] }); return r.ok ? id : null; };
      const before = JSON.stringify(await shared());
      await admin.call('admin');
      let dc = await shared();
      ok(JSON.stringify(dc) === before && !has(dc, 'e', 'test paint one', 'testmake') && !has(dc, 'i', 'test hide', 'testmake'), 'the admin’s page opening gathers nothing from dealers’ cars', dc);
      const w1 = await dsave({ name: '2022 testmake three', paint: '#0a0b0c', paint_name: 'test paint three', interior: '#221100', interior_name: 'nero', dealer: { wheel: ['#c0c0c1', 'silver'] } });
      await dsave({ name: '2022 testmake three b', paint: '#0a0b0c', paint_name: 'test paint three', interior: '#221100', interior_name: 'nero', dealer: { wheel: ['#c0c0c1', 'silver'] } });
      await dsave({ name: '2022 testmake two tone', paint: '#0a0b0c', dealer: { wheel: [['#111111', '#dddddd'], 'two tone test'] } });
      j = await admin.call('admin/garage', { username: 'toddvals', ops: [{ kind: 'vehicle', id: 'v' + rid(), fields: { name: '2023 testmake imported', paint: '#0d0e0f', paint_name: 'test paint imported' } }] });
      dc = await shared();
      ok(w1 && j.ok && JSON.stringify(dc) === before, 'a dealer’s saves (queued ones too) and the admin’s import into a dealer’s garage leave the shared colors as they were', dc);
      let rows = await sug();
      ok(rows.length && rows.every(r => Array.isArray(r) && r.length === 4 && r.every(x => typeof x === 'string') && ['e', 'i', 'w'].includes(r[0]) && /^#[0-9a-f]{6}$/.test(r[3])), 'the review is sent a list, a make, a name and a hex for each color and nothing else (no vehicle, no account)', rows.slice(0, 3));
      ok(inSug(rows, 'e', 'testmake', 'test paint one', '#a1b2c3') === 1 && inSug(rows, 'e', 'testmake', 'test paint two') === 1 && inSug(rows, 'i', 'testmake', 'test hide') === 1 && inSug(rows, 'e', 'testmake', 'test paint imported') === 1, 'it holds dealers’ named colors under the name without the program’s word (pts, designo, individual), an imported car’s too', rows);
      ok(inSug(rows, 'e', 'testmake', 'test paint three') === 1 && inSug(rows, 'w', 'testmake', 'silver', '#c0c0c1') === 1 && inSug(rows, 'i', 'testmake', 'nero') === 1, 'a color on two cars is there once, and a wheel finish is a wheel’s, not a paint', rows);
      ok(!rows.some(r => r[2] === 'two tone test') && !rows.some(r => r[3] === '#0d0e0f' && !r[2]) && !rows.some(r => !r[2]), 'a two-tone wheel and a color with no name are never there', rows);
      { const a = await other.call('admin/colors/new'), b = await nobody.call('admin/colors/new'), c = await other.call('admin/colors/add', { l: 'e', mk: '', n: 'member paint', h: '#123123' }), d = await nobody.call('admin/colors/no', { l: 'e', mk: '', n: 'x', h: '#123123' }), e = await odd.call('admin/colors/add', { l: 'e', mk: '', n: 'dealer paint', h: '#123123' });
        ok([a, b, c, d, e].every(x => !x.ok && (x.status === 403 || x.status === 401) && !x.rows) && !has(await shared(), 'e', 'member paint') && !has(await shared(), 'e', 'dealer paint'), 'the review, approving and dismissing are the admin’s alone: a member, a dealer and someone logged out are refused', [a.status, b.status, c.status, d.status, e.status]); }
      for (const bad of [{ l: 'x', mk: '', n: 'a', h: '#123123' }, { l: 'e', mk: '', n: '', h: '#123123' }, { l: 'e', mk: '', n: 'a', h: 'red' }, { l: 'e', mk: '', n: '#123123', h: '#123123' }, { l: 'e', mk: '', n: 'a/b', h: '#123123' }, { l: 'e', mk: 'a|b', n: 'a', h: '#123123' }, { l: 'e', n: 'a', h: '#123123' }, { l: 'e', mk: '', n: 'x'.repeat(57), h: '#123123' }])
        if ((await admin.call('admin/colors/add', bad)).ok || (await admin.call('admin/colors/no', bad)).ok) ok(false, 'a color that isn’t right is refused', bad);
      j = await admin.call('admin/colors/add', { l: 'e', mk: 'testmake', n: 'test paint one', h: '#a1b2c3' }); dc = await shared();
      ok(j.ok && has(dc, 'e', 'test paint one', 'testmake')[1] === '#a1b2c3' && !has(dc, 'e', 'test paint one') && JSON.stringify(j.dcolors) === JSON.stringify(dc), 'an approved color is on the shared list, for its make', dc);
      rows = await sug();
      ok(!inSug(rows, 'e', 'testmake', 'test paint one'), 'and is no longer offered', rows);
      const o1 = await dsave({ name: '2024 testmake override', paint: '#000001', paint_name: 'test paint one' });
      dc = await shared(); rows = await sug();
      ok(o1 && has(dc, 'e', 'test paint one', 'testmake')[1] === '#a1b2c3' && inSug(rows, 'e', 'testmake', 'test paint one', '#000001') === 1, 'a dealer’s car saved with another hex for a name the list has changes nothing: the other hex is only offered', [dc.e, rows]);
      j = await admin.call('admin/colors/no', { l: 'e', mk: 'testmake', n: 'test paint one', h: '#000001' }); rows = await sug();
      ok(j.ok && !inSug(rows, 'e', 'testmake', 'test paint one') && !inSug(await sug(), 'e', 'testmake', 'test paint one'), 'a dismissed color stays dismissed', rows);
      await dsave({ name: '2024 testmake override 2', paint: '#000002', paint_name: 'test paint one' }); rows = await sug();
      ok(inSug(rows, 'e', 'testmake', 'test paint one', '#000002') === 1 && !inSug(rows, 'e', 'testmake', 'test paint one', '#000001'), 'the same name with a different hex is offered', rows);
      j = await admin.call('admin/colors/add', { l: 'e', mk: 'testmake', n: 'test paint 2 fixed', h: '#000003', of: ['test paint one', '#000002'] }); dc = await shared(); rows = await sug();
      ok(j.ok && has(dc, 'e', 'test paint 2 fixed', 'testmake')[1] === '#000003' && has(dc, 'e', 'test paint one', 'testmake')[1] === '#a1b2c3' && !inSug(rows, 'e', 'testmake', 'test paint one'), 'a color changed before it is approved is kept as changed, and the one on the car isn’t offered again', [dc.e, rows]);
      j = await admin.call('admin/colors/add', { l: 'e', mk: 'testmake', n: 'test paint one', h: '#b1b2b3' }); dc = await shared();
      { const mine = await odd.call('garage'), c1 = car(mine.vehicles, '2020 testmake one'), c2 = car(mine.vehicles, '2024 testmake override');
        ok(j.ok && has(dc, 'e', 'test paint one', 'testmake')[1] === '#b1b2b3' && c1 && c1.paint === '#a1b2c3' && c2 && c2.paint === '#000001', 'a replaced hex is the list’s from then on; the cars saved before keep their own', [c1 && c1.paint, c2 && c2.paint]); }
      // wheels, interiors and paints apart, and each make's own
      await admin.call('admin/colors/add', { l: 'e', mk: '', n: 'silver test', h: '#aaaaab' }); await admin.call('admin/colors/add', { l: 'e', mk: '', n: 'nero', h: '#010101' });
      j = await admin.call('admin/colors/add', { l: 'w', mk: '', n: 'silver test', h: '#c0c0c1' }); const j2 = await admin.call('admin/colors/add', { l: 'i', mk: '', n: 'nero', h: '#221100' }); dc = await shared();
      ok(j.ok && j2.ok && has(dc, 'w', 'silver test')[1] === '#c0c0c1' && has(dc, 'e', 'silver test')[1] === '#aaaaab' && has(dc, 'i', 'nero')[1] === '#221100' && has(dc, 'e', 'nero')[1] === '#010101' && !has(dc, 'i', 'silver test'), 'a wheel finish and an interior approved under a paint’s name leave the paint as it is: three lists', dc);
      j = await admin.call('admin/colors/add', { l: 'e', mk: 'othermake', n: 'test paint one', h: '#777777' }); dc = await shared();
      ok(j.ok && has(dc, 'e', 'test paint one', 'othermake')[1] === '#777777' && has(dc, 'e', 'test paint one', 'testmake')[1] === '#b1b2b3' && !has(dc, 'e', 'test paint one'), 'one make’s color approved leaves another make’s of that name, and the main list, as they were', dc.e);
      { const mine = await odd.call('garage'), tt = car(mine.vehicles, '2022 testmake two tone'); ok(tt && tt.dealer && Array.isArray(tt.dealer.wheel[0]) && tt.dealer.wheel[0].length === 2 && !(dc.w || []).some(x => x[0] === 'two tone test') && !dc.e.some(x => x[0] === 'two tone test'), 'a two-tone wheel is saved as two colors and is on no list', tt && tt.dealer); }
      // removed stays removed; an approved one outlives its car
      j = await admin.call('admin/site', { dcolordel: { l: 'e', n: 'test paint 2 fixed', mk: 'testmake' } }); dc = await shared();
      const r1 = await dsave({ name: '2024 testmake removed', paint: '#000003', paint_name: 'test paint 2 fixed' }); await admin.call('admin'); rows = await sug();
      ok(j.ok && r1 && !has(dc, 'e', 'test paint 2 fixed', 'testmake') && !has(await shared(), 'e', 'test paint 2 fixed', 'testmake') && !inSug(rows, 'e', 'testmake', 'test paint 2 fixed'), 'a color taken off the lists stays off: a car saved with it again doesn’t bring it back, and it isn’t offered', rows);
      j = await admin.call('admin/site', { dcolordel: { l: 'w', n: 'silver test', mk: '' } }); dc = await shared();
      ok(j.ok && !has(dc, 'w', 'silver test') && has(dc, 'e', 'silver test')[1] === '#aaaaab', 'a wheel finish taken off leaves the paint of that name', dc);
      j = await odd.call('garage', { ops: [{ kind: 'vehicle', id: o1, op: 'del' }, { kind: 'vehicle', id: w1, op: 'del' }] }); dc = await shared();
      ok(j.ok && !car(j.vehicles, '2024 testmake override') && has(dc, 'e', 'test paint one', 'testmake')[1] === '#b1b2b3' && has(dc, 'i', 'nero')[1] === '#221100', 'a car deleted takes nothing off the shared lists', dc);
      // many at once: none lost
      { const ns = Array.from({ length: 12 }, (_, i) => 'at once ' + i), rs = await Promise.all(ns.map((n, i) => admin.call('admin/colors/add', { l: i % 3 === 0 ? 'w' : i % 3 === 1 ? 'i' : 'e', mk: i % 2 ? 'testmake' : '', n, h: '#0000' + (10 + i) })));
        dc = await shared(); const got = ns.filter((n, i) => has(dc, i % 3 === 0 ? 'w' : i % 3 === 1 ? 'i' : 'e', n, i % 2 ? 'testmake' : ''));
        ok(rs.every(r => r.ok) && got.length === 12, 'twelve colors approved at the same moment: all twelve are kept', [rs.map(r => r.status), got.length]);
        const hs = Array.from({ length: 8 }, (_, i) => '#00ff' + (10 + i)); await odd.call('garage', { ops: hs.map((h, i) => ({ kind: 'vehicle', id: 'v' + rid(), fields: { name: '2025 testmake many ' + i, paint: h, paint_name: 'many at once ' + i } })) });
        const before8 = (await sug()).filter(r => /^many at once /.test(r[2])).length, ds = await Promise.all(hs.map((h, i) => admin.call('admin/colors/no', { l: 'e', mk: 'testmake', n: 'many at once ' + i, h })));
        const left = (await sug()).filter(r => /^many at once /.test(r[2])).length;
        ok(before8 === 8 && ds.every(r => r.ok) && left === 0, 'eight dismissed at the same moment: all eight stay dismissed', [before8, ds.map(r => r.status), left]); }
      // a dealer's car is shown to others by what is saved on it, before and after its color's name is approved
      { await dsave({ name: '2025 testmake name only', paint: '#0a0b0c', paint_name: 'test paint three', interior_name: 'name only hide', dealer: { wheel: ['#111111', 'black'] } });
        const seen = async () => !!car(((await nobody.call('u/toddvals')).profile || {}).vehicles, '2025 testmake name only'), s0 = await seen();
        j = await admin.call('admin/colors/add', { l: 'i', mk: 'testmake', n: 'name only hide', h: '#332211' }); const mine = car((await odd.call('garage')).vehicles, '2025 testmake name only');
        ok(j.ok && !s0 && !(await seen()) && mine && !mine.interior && mine.dealer.needs.includes('interior'), 'a car saved with an interior’s name and no color is not shown to others, before or after that name is approved: its record is not rewritten', mine); }
      // a two-tone interior's second color, and the color of a dealer's own row
      group = 'a two-tone interior, and a custom row’s color';
      { const mine = async n => car((await odd.call('garage')).vehicles, n), pub = async n => car(((await nobody.call('u/toddvals')).profile || {}).vehicles, n), put = (id, fields, q) => odd.call('garage', { ops: [Object.assign({ kind: 'vehicle', id, fields }, q ? { q } : {})] });
        const T = '2023 testmake two tone hide', tid = await dsave({ name: T, paint: '#f2c230', paint_name: 'test paint three', interior: '#1c2731', interior2: '#FD3C41', interior_name: 'black/red', dealer: { wheel: ['#1a1c25', 'black'], brake: ['#ffce30', 'yellow'] } });
        let m = await mine(T), p = await pub(T);
        ok(tid && m.interior === '#1c2731' && m.interior2 === '#fd3c41' && p && p.interior2 === '#fd3c41' && !m.dealer.needs.length, 'an interior saved with two colors keeps both, the owner and others get both, and the car is shown to others', [m, p]);
        { const N = '2024 testmake stock number', sid = await dsave({ name: N, paint: '#f2c230', interior: '#111111', interior_name: 'black', dealer: { miles: 9, stock: 'zq77', wheel: ['#111111', 'black'] } }), o = await mine(N), v = await pub(N);   //
          ok(sid && o.dealer.stock === 'zq77' && v && v.dealer.miles === 9 && !/zq77/i.test(JSON.stringify(v)), 'a dealer’s stock number is the dealer’s alone: kept in their garage, not sent to anyone else', [o && o.dealer, v && v.dealer]); }
        ok(JSON.stringify(m.dealer.wheel) === '["#1a1c25","black"]' && JSON.stringify(m.dealer.brake) === '["#ffce30","yellow"]', 'a car’s own hex under a preset’s name (black wheels, yellow brakes) is saved as sent', m.dealer);
        const O = '2023 testmake one hide', oid = await dsave({ name: O, paint: '#f2c230', interior: '#8a5a3a', interior_name: 'brown', dealer: { wheel: ['#111111', 'black'] } });
        ok(oid && (await mine(O)).interior2 === null && (await mine('2020 testmake one')).interior2 === null, 'an interior of one color, and a car saved before this, have no second');
        await put(tid, { price: 5 }); await put(tid, { interior: '#1c2731', interior_name: 'black/red' }); m = await mine(T);
        ok(m.interior2 === '#fd3c41' && m.price === 5, 'a save that doesn’t name the second color (another field, or the same interior from an older page) leaves it', m);
        { const q = 'q' + rid(); await put(tid, { interior2: '#00aa55' }, q); await put(tid, { interior2: '#fd3c41' }); await put(tid, { interior2: '#00aa55' }, q); m = await mine(T);
          ok(m.interior2 === '#fd3c41', 'a queued change sent a second time doesn’t undo a later one', m.interior2); }
        await put(tid, { interior2: null }); m = await mine(T); await put(tid, { price: 6 }); await put(tid, { interior: '#1c2731', interior_name: 'black/red' });
        ok(m.interior2 === null && m.interior === '#1c2731' && (await mine(T)).interior2 === null && (await pub(T)).interior2 === null, 'the second color sent empty is cleared and stays cleared; the first stays', m);
        await put(tid, { interior2: '#fd3c41' }); await put(tid, { interior: '#222222', interior_name: 'graphite test' }); m = await mine(T);
        ok(m.interior === '#222222' && m.interior2 === null, 'an older page changing the interior to another color takes the second with it', m);
        // (an older page renaming the interior on the same first color)
        await put(tid, { interior: '#1c2731', interior2: '#fd3c41', interior_name: 'black/red' }); await put(tid, { interior: '#1c2731', interior_name: 'black/red', price: 8 }); await put(tid, { interior_name: 'black/red' }); await put(tid, { interior: '#1c2731' }); m = await mine(T);
        ok(m.interior2 === '#fd3c41' && m.price === 8, 'an older page saving the same color and the same name, together or alone, with another field changed, leaves the second color and keeps the change', m);
        await put(tid, { interior: '#1c2731', interior_name: 'black/white', price: 9 }); m = await mine(T);
        ok(m.interior === '#1c2731' && m.interior_name === 'black/white' && m.interior2 === null && m.price === 9, 'an older page renaming the interior on the same first color ("black/red" to "black/white") takes the second color, and its other changes are kept', m);
        await put(tid, { interior: '#1c2731', interior2: '#fd3c41', interior_name: 'black/red' }); await put(tid, { interior_name: 'black/white' }); m = await mine(T);
        ok(m.interior2 === null && m.interior === '#1c2731', 'the name changed alone does the same', m);
        await put(tid, { interior: '#1c2731', interior2: '#ffffff', interior_name: 'black/white' }); m = await mine(T);
        ok(m.interior2 === '#ffffff' && m.interior_name === 'black/white', 'this page changing the name and naming the second color keeps what it names', m);
        await put(tid, { interior: '#1c2731', interior2: '#fd3c41', interior_name: 'black/red' }); await put(tid, { interior: null, interior_name: null, interior2: '#fd3c41' }); m = await mine(T);
        ok(m.interior == null && m.interior2 === null, 'an interior taken off takes its second color too, even one sent with it', m);
        for (const bad of ['red', '#fff', 'url(x)', '#12345g', ['#111111'], { a: 1 }, 7, '#1c2731 #fd3c41']) { j = await put(tid, { interior: '#1c2731', interior_name: 'black/red', interior2: bad }); m = await mine(T); if (j.status !== 200 || m.interior2 !== null) ok(false, 'a second color that isn’t a six-digit hex is left out, with no server error', [bad, j.status, m.interior2]); }
        j = await other.call('garage', { ops: [{ kind: 'vehicle', id: 'v' + rid(), fields: { name: '2021 a member’s two tone', paint: '#111111', interior: '#1c2731', interior2: '#fd3c41', interior_name: 'black/red' } }] });
        ok(j.ok && car(j.vehicles, '2021 a member’s two tone').interior2 === '#fd3c41', 'anyone’s garage keeps a second interior color, not only a dealer’s', j.vehicles && j.vehicles.length);
        // the custom row
        const C = '1953 testmake c3100', D = { miles: 61000, wheel: ['#2a2a2c', 'black'] }, cid = await dsave({ name: C, paint: '#3c6e58', interior: '#8a5a3a', interior_name: 'brown', dealer: { ...D, x: ['bed', 'oak wood', '#E2973A'] } });
        const xOf = async () => JSON.stringify((await mine(C)).dealer.x);
        ok(cid && (await xOf()) === '["bed","oak wood","#e2973a"]' && JSON.stringify((await pub(C)).dealer.x) === '["bed","oak wood","#e2973a"]', 'a custom row keeps its label, value and color, for others too', await xOf());
        await put(cid, { price: 7 }); await put(cid, { dealer: { ...D, miles: 61001, x: ['bed', 'oak wood'] } });
        ok((await xOf()) === '["bed","oak wood","#e2973a"]' && (await mine(C)).dealer.miles === 61001, 'an older page saving the listing with the same label and value (two parts) leaves the color', await xOf());
        await put(cid, { dealer: { ...D, x: ['bed', 'walnut'] } }); const x2 = await xOf();
        await put(cid, { dealer: { ...D, x: ['bed', 'oak wood', '#e2973a'] } }); await put(cid, { dealer: { ...D, x: ['bed', 'oak wood', ''] } }); const x3 = await xOf();
        ok(x2 === '["bed","walnut"]' && x3 === '["bed","oak wood"]', 'a changed value from an older page has no color, and a color sent empty is taken off with the label and value kept', [x2, x3]);
        for (const bad of ['red', '#fff', 'url(x)', ['#111111'], 7, '#e2973a;x']) { await put(cid, { dealer: { ...D, x: ['bed', 'oak wood', bad] } }); if ((await xOf()) !== '["bed","oak wood"]') ok(false, 'a custom color that isn’t a six-digit hex is left out', [bad, await xOf()]); }
        await put(cid, { dealer: { ...D, x: ['market', 'italy', ''] } }); const x4 = await xOf(); await put(cid, { dealer: { ...D, brake: ['#ffce30', 'yellow'], x: ['bed', 'oak wood', '#e2973a'] } }); m = await mine(C);
        ok(x4 === '["market","italy"]' && JSON.stringify(m.dealer.brake) === '["#ffce30","yellow"]' && JSON.stringify(m.dealer.x) === '["bed","oak wood","#e2973a"]', 'a market row is its two words, and brakes are kept beside a custom row (the card shows the brakes)', [x4, m.dealer]);
        await dsave({ name: '2023 testmake joined', paint: '#f2c230', interior: '#1c2731', interior_name: 'black & red test', dealer: { wheel: ['#111111', 'black'] } }); await put(tid, { interior: '#1c2731', interior2: '#fd3c41', interior_name: 'two tone hide test' });
        const before2 = JSON.stringify(await shared()); rows = await sug();
        ok(!rows.some(r => r[2] === 'two tone hide test' || r[2] === 'black & red test' || r[2] === 'oak wood' || r[3] === '#e2973a' || r[3] === '#fd3c41') && JSON.stringify(await shared()) === before2, 'a two-tone interior and a custom row’s color are never offered for the shared lists, and change nothing there', rows.filter(r => r[0] === 'i')); }
      // a two-tone paint's second color: kept by the rules a two-tone interior's is
      group = 'a two-tone paint';
      { const mine = async n => car((await odd.call('garage')).vehicles, n), pub = async n => car(((await nobody.call('u/toddvals')).profile || {}).vehicles, n), put = (id, fields) => odd.call('garage', { ops: [{ kind: 'vehicle', id, fields }] });
        const T = '1941 testmake two tone paint', pid = await dsave({ name: T, paint: '#6B1F2B', paint2: '#3C1F5A', paint_name: 'brandywine test/plum test', interior: '#8a5a3a', interior_name: 'brown', dealer: { wheel: ['#1a1c25', 'black'] } });
        let m = await mine(T), p = await pub(T);
        ok(pid && m.paint === '#6B1F2B' && m.paint2 === '#3c1f5a' && p && p.paint2 === '#3c1f5a', 'a paint saved with two colors keeps both, the owner and others get both', [m, p]);
        ok((await mine('2020 testmake one')).paint2 === null, 'a car saved before this has no second paint color');
        await put(pid, { price: 5 }); await put(pid, { paint: '#6B1F2B', paint_name: 'brandywine test/plum test' }); m = await mine(T);
        ok(m.paint2 === '#3c1f5a' && m.price === 5, 'a save that doesn’t name it (another field, or the same paint from an older page) leaves it', m);
        await put(pid, { paint: '#222222', paint_name: 'brandywine test/plum test' }); m = await mine(T);
        ok(m.paint === '#222222' && m.paint2 === null, 'an older page changing the paint’s color takes the second color with it', m);
        await put(pid, { paint: '#6b1f2b', paint2: '#3c1f5a', paint_name: 'brandywine test/plum test' }); await put(pid, { paint_name: 'brandywine test/black' }); m = await mine(T);
        ok(m.paint === '#6b1f2b' && m.paint2 === null, 'an older page renaming the paint does the same', m);
        await put(pid, { paint: '#6b1f2b', paint2: '#3c1f5a', paint_name: 'brandywine test/plum test' }); await put(pid, { paint2: null }); m = await mine(T);
        ok(m.paint === '#6b1f2b' && m.paint2 === null, 'sent empty, the second color is cleared and the paint stays', m);
        await put(pid, { paint: '#6b1f2b', paint2: '#3c1f5a', paint_name: 'brandywine test/plum test' }); await put(pid, { paint: null, paint_name: null, paint2: '#3c1f5a' }); m = await mine(T);
        ok(m.paint == null && m.paint2 === null, 'a paint taken off takes its second color too, even one sent with it', m);
        for (const bad of ['red', '#fff', 'url(x)', '#12345g', ['#111111'], { a: 1 }, 7, '#6b1f2b #3c1f5a']) { j = await put(pid, { paint: '#6b1f2b', paint_name: 'brandywine test/plum test', paint2: bad }); m = await mine(T); if (j.status !== 200 || m.paint2 !== null) ok(false, 'a second paint color that isn’t a six-digit hex is left out, with no server error', [bad, j.status, m.paint2]); }
        await put(pid, { paint: '#6b1f2b', paint2: '#3c1f5a', paint_name: 'plum hide test' }); const rows = await sug();
        ok(!rows.some(r => r[2] === 'plum hide test' || r[2] === 'brandywine test/plum test' || r[3] === '#3c1f5a'), 'a paint with a second color is never offered for the shared lists', rows.filter(r => r[0] === 'e'));
        j = await other.call('garage', { ops: [{ kind: 'vehicle', id: 'v' + rid(), fields: { name: '2021 a member’s two tone paint', paint: '#6b1f2b', paint2: '#3c1f5a', paint_name: 'brandywine/plum test' } }] });
        ok(j.ok && car(j.vehicles, '2021 a member’s two tone paint').paint2 === '#3c1f5a', 'anyone’s garage keeps a second paint color, not only a dealer’s', j.vehicles && j.vehicles.length); }
      { const w = fs.readFileSync(path.join(DIR, 'src/worker.js'), 'utf8'), fn = w.slice(w.indexOf('async function applyOps('), w.indexOf('\n}\n', w.indexOf('async function applyOps(')));
        ok(fn.length > 500 && !/dcolors|colno|coldel|coloff|settings/.test(fn) && !/dcolorRows|dcolors/.test(w.slice(w.indexOf("path === '/api/admin' && method === 'GET'"), w.indexOf("path === '/api/admin' && method === 'GET'") + 600)), 'a save reads and writes no setting, and the admin’s page reads no dealer’s car for its colors', fn.length); }
      group = 'odd values';
      j = await odd.call('garage', { ops: [{ kind: 'vehicle', id: 'v' + rid(), fields: { name: 'constructor dealer car', paint: '#010203', paint_name: 'constructor', interior: '#040506', interior_name: 'tan', dealer: { wheel: ['#111111', 'black'], x: ['constructor', '__proto__'] } } }] });
      ok(j.status === 200 && car(j.vehicles, 'constructor dealer car'), 'a dealer’s car named "constructor ..." saves too', j);
    }
    // the page's list of the makers' program words and the server's are one list
    { const words = f => { let t = ''; try { t = fs.readFileSync(path.join(DIR, f), 'utf8'); } catch (e) {} const m = /const PROG_WORDS = (\[[^\]]*\])/.exec(t); return m ? m[1].replace(/\s+/g, ' ') : null; };
      const a = words('app/js/14p-programs.js'), b = words('src/server/03-dealers.js');
      if (a && b) ok(a === b, 'the server takes the same program words off a color’s name as the page does', [a, b]); }
    // an address for the waitlist is an address alone
    j = await new Person('waitlist', '10.0.0.12').call('waitlist', { ig: 'someone', email: 'a@example.com?cc=b%40example.com&body=hello', msg: 'let me in' });
    ok(!j.ok, 'a waitlist email with more than an address in it is refused', j);
    j = await new Person('waitlist 2', '10.0.0.13').call('waitlist', { ig: 'someone', email: 'first.last+cars@example.com', msg: 'let me in' });
    ok(j.ok, 'a plain address is taken', j);
    // the username and color asked for: optional, checked, a taken one refused, the free colors answered
    { const tc = ((await odd.call('me')).user || {}).color;
      j = await new Person('waitlist 3', '10.0.0.14').call('waitlist', { ig: 'someone', email: 'x@example.com', msg: 'let me in', name: 'toddvals' });
      ok(j.status === 409 && /username is taken/.test(j.error), 'a username someone has is refused on the waitlist', j);
      j = await new Person('waitlist 4', '10.0.0.15').call('waitlist', { ig: 'someone', email: 'x@example.com', msg: 'let me in', color: '#025' });
      ok(j.status === 409, 'one of the site’s own colors is refused on the waitlist', j);
      j = await new Person('waitlist 5', '10.0.0.16').call('waitlist', { ig: 'someone', email: 'x@example.com', msg: 'let me in', name: 'ab' });
      ok(!j.ok && /username/.test(j.error), 'a username too short is refused', j);
      j = await new Person('waitlist 6', '10.0.0.17').call('waitlist/colors', { c: ['#025', tc, '#7a4', 'nope'] });
      ok(j.ok && j.free.join() === (tc === '#7a4' ? '' : '#7a4'), 'the free colors leave out the site’s own and a person’s', j);
      j = await new Person('waitlist 7', '10.0.0.18').call('waitlist', { ig: 'someone', email: 'x@example.com', msg: 'let me in', name: 'freename99', color: '#7a4' });
      ok(j.ok, 'a free username and color are taken', j);
      const al = (await admin.call('admin')).waitlist || [], w = al.find(x => x.name === 'freename99');
      ok(w && w.color === '#7a4', 'the admin sees the username and color asked for', al.slice(0, 2)); }
    // a HEAD gets what a GET would, without the page
    { const st = async (p, m) => (await fetch(BASE + p, { method: m, redirect: 'manual' })).status;
      const got = []; for (const p of ['/@toddvals', '/plates', '/style', '/admin', '/']) got.push([p, await st(p, 'GET'), await st(p, 'HEAD')]);
      ok(got.every(([, g, h]) => g === h), 'a HEAD to a page answers as a GET does', got); }
    // the home screen icon at each address phones try, and asked for again by one that has it (a second ask got another picture)
    { const one = fs.readFileSync(path.join(DIR, 'public/icon-180.png')), got = [];
      for (const p of ['/apple-touch-icon.png', '/apple-touch-icon.png?v=1', '/apple-touch-icon-precomposed.png', '/apple-touch-icon-180x180.png']) {
        const a = await fetch(BASE + p), b = Buffer.from(await a.arrayBuffer()), c = await fetch(BASE + p, { headers: { 'if-none-match': a.headers.get('etag') || 'none' } });
        got.push([p, a.status, b.equals(one) ? 'the icon' : 'another picture', c.status]); }
      ok(got.every(g => g[1] === 200 && g[2] === 'the icon' && g[3] === 304), 'the home screen icon is one picture, and a phone that has it is told it hasn’t changed', got); }
    // a search engine's line: the home page with a description keeps its own words out of it, and no other page does
    { const words = async p => { const h = await (await fetch(BASE + p)).text(), i = h.indexOf('<div data-nosnippet style="display:contents">'), k = h.indexOf('id="gripLive"'), at = s => h.indexOf(s);
        return i < 0 ? 'none' : i < at('<main id="main">') && at('id="tabs"') > i && at('id="gripHelp"') < k && /^[^<]*<\/div>\s*<\/div>/.test(h.slice(k)) ? 'boxed' : 'wrong'; };
      const d = JSON.parse(fs.readFileSync(path.join(DIR, 'site.json'), 'utf8')).description, got = [await words('/'), await words('/@toddvals'), await words('/plates')];
      ok(got[0] === (d ? 'boxed' : 'none') && got[1] === 'none' && got[2] === 'none', 'the home page’s own words are kept out of a search engine’s line where the site has a description; a garage’s and other pages’ are not', got); }
  }

  group = 'public sold prices';   // (a sold price its owner made public: who sees it, the one-price rule, stale and older saves, the admin's import, start fresh)
  if (/sold_pub/.test(SRC)) {
    const b64 = n => crypto.randomBytes(n).toString('base64url'), lockd = n => 'v1.' + b64(12) + '.' + b64(n), rid = () => 'v' + crypto.randomBytes(6).toString('hex');
    const dkNew = () => ({ salt: b64(16), wrapped: lockd(48), rec: lockd(48), recx: lockd(40) }), pwOf = (pw, name) => PX ? { px: pwX(pw, name) } : { password: pw };
    const seller = new Person('a seller', '10.0.3.1'); j = await seller.signup('tseller', 'seller password 1', await inv());
    ok(j.ok, 'an account to sell from', j);
    j = await seller.call('keys', Object.assign(pwOf('seller password 1', 'tseller'), { dk: dkNew() }));
    ok(j.ok && j.user.dk, 'with a key, as every account has once its page has locked anything', j);
    const mineS = async () => (await seller.call('garage')).vehicles, byIdS = async id => (await mineS()).find(v => v.id === id), seenS = async who => ((await (who || nobody).call('u/tseller')).profile || {});
    // (a change names the vehicle's sold price mark it was made from, srev: '' for a new car, else the mark the last write of the sold price or locked fields left,
    // which is that change's own q. put: a change of one vehicle, with a q of its own unless given; no srev, a page from before public prices)
    const send = ops => seller.call('garage', { ops }), tagOf = async id => (await byIdS(id)).sold_tag, Q = () => 'tq' + rid();
    const put = (id, fields, srev, q) => send([Object.assign({ kind: 'vehicle', id, fields, q: q || Q() }, srev === undefined ? {} : { srev })]);
    const FGT = rid(), TT = rid(), PRV = rid(), BOTH = rid(), qF0 = Q(), qP0 = Q();
    j = await send([{ kind: 'vehicle', id: FGT, srev: '', q: qF0, fields: { name: '2005 ford gt', price: 120000, bought: '2019-04-01', status: 'sold', sold_on: '2026-03-14', sold_pub: 310000 } },
      { kind: 'vehicle', id: TT, srev: '', q: Q(), fields: { name: '1996 porsche 911 turbo', price: 150000, bought: '2018-02-01', status: 'sold', sold_on: '2026-04-05', sold_pub: 88000 } },
      { kind: 'vehicle', id: PRV, srev: '', q: qP0, fields: { name: '2011 porsche 911 gt3 rs 4.0', price: 190000, bought: '2016-05-01', status: 'sold', sold_on: '2025-03-01', sold_pub: null, sec: lockd(60) } }]);
    let m = car(j.vehicles, '2005 ford gt'), m2 = car(j.vehicles, '2011 porsche 911 gt3 rs 4.0');
    ok(m && m.sold_pub === 310000 && m.sold_for == null && m.sold_tag === qF0 && m.price === 120000, 'a sold price saved public: the owner gets it with the purchase price beside it, and its mark is the change’s own', m);
    ok(m2 && m2.sold_pub === null && m2.sec && m2.sold_tag === qP0, 'a sold price kept private: only its locked blob, no public price', m2);
    await seller.call('profile', { hide_prices: false, hide_sold: false, hide_owned: false, private: false });
    let p = await seenS(), f = car(p.vehicles, '2005 ford gt'), pr = car(p.vehicles, '2011 porsche 911 gt3 rs 4.0');
    ok(f && f.sold_pub === 310000 && f.price === 120000 && f.sold_on === '2026-03-14', 'a visitor sees the public sold price, and the purchase price beside it where prices show', f);
    ok(pr && pr.sold_pub === undefined && !LOCKED.some(k => k in pr) && !('sold_tag' in pr), 'and never a private one: no sold price, no blob, no mark', pr);
    await seller.call('profile', { hide_prices: true }); p = await seenS();
    f = car(p.vehicles, '2005 ford gt'); const t2 = car(p.vehicles, '1996 porsche 911 turbo');
    ok(f && f.sold_pub === 310000 && f.price === undefined && t2 && t2.sold_pub === 88000 && t2.price === undefined, 'hide prices hides purchase prices, not a sold price made public', [f, t2]);
    ok(JSON.stringify(p).indexOf('190000') < 0, 'and hides the private car’s purchase price too', p.vehicles.map(v => v.price));
    await seller.call('profile', { hide_owned: true }); f = car((await seenS()).vehicles, '2005 ford gt');
    ok(f && f.sold_pub === 310000 && f.sold_on === undefined && f.bought === undefined, 'hide time owned takes the sold date, not the public price', f);
    await seller.call('profile', { hide_sold: true }); p = await seenS();
    ok(!car(p.vehicles, '2005 ford gt') && JSON.stringify(p).indexOf('310000') < 0, 'hide sold vehicles hides the car, and its price with it', p.vehicles.map(v => v.name));
    await seller.call('profile', { hide_sold: false, private: true }); p = await seenS();
    ok(p.private === true && !p.vehicles && JSON.stringify(p).indexOf('310000') < 0, 'a private garage shows no sold price at all', p);
    await seller.call('profile', { private: false, hide_owned: false });
    { const s0 = await other.call('search?q=tseller'), tx = JSON.stringify(s0); ok(s0.ok !== false && tx.indexOf('310000') < 0 && tx.indexOf('88000') < 0, 'search never carries a sold price, public or not', s0); }
    // one price at a time
    j = await put(BOTH, { name: '1990 honda nsx', status: 'sold', sold_pub: 80000, sold_for: 70000 }, ''); m = car(j.vehicles, '1990 honda nsx');
    ok(m && m.sold_pub === 80000 && m.sold_for == null, 'a save with a public and a clear private price keeps the public one alone', m);
    j = await put(PRV, { sold_pub: 300000 }, qP0); m = await byIdS(PRV);
    ok(j.skipped && j.skipped.lock === 1 && m.sold_pub === null && m.sold_tag === qP0, 'a price made public over a locked blob, without the blob locked again in the same save, is left out', [j.skipped, m]);
    const qP2 = Q(); j = await put(PRV, { sold_pub: 300000, sec: lockd(50) }, qP0, qP2); m = await byIdS(PRV);
    ok(!j.skipped && m.sold_pub === 300000 && m.sold_tag === qP2, 'with the blob locked again in the same save, it’s made public, and its mark is that change’s', [j.skipped, m]);
    { const K = rid(); j = await owner.call('garage', { ops: [{ kind: 'vehicle', id: K, srev: '', q: Q(), fields: { name: '1991 keyless test', status: 'sold', sold_for: 70000, sold_pub: 80000 } }] }); m = car(j.vehicles, '1991 keyless test');
      ok(m && m.sold_pub === 80000 && m.sold_for == null, 'an account with no key yet: a public price takes the place of a clear private one', m);
      j = await owner.call('garage', { ops: [{ kind: 'vehicle', id: K, q: Q(), fields: { sold_for: 60000 } }] }); m = car(j.vehicles, '1991 keyless test');
      ok(j.skipped && j.skipped.stale === 1 && m.sold_for == null && m.sold_pub === 80000, 'and an older page’s clear sold price on it is left out', [j.skipped, m]);
      await owner.call('garage', { ops: [{ kind: 'vehicle', id: K, op: 'del' }] }); }
    // stale saves: made from an older mark
    const qP3 = Q(); j = await put(PRV, { sold_pub: null, sec: lockd(60) }, qP2, qP3); m = await byIdS(PRV);
    ok(!j.skipped && m.sold_pub === null && m.sold_tag === qP3, 'made private again, with the mark it was made from: written, and the mark is that change’s', m);
    j = await put(PRV, { sold_pub: 300000, sec: lockd(50) }, qP2); m = await byIdS(PRV);
    ok(j.skipped && j.skipped.stale === 1 && m.sold_pub === null && m.sold_tag === qP3, 'a change made from the mark before can’t make public again a price made private on another device', [j.skipped, m]);
    p = await seenS(); ok(car(p.vehicles, '2011 porsche 911 gt3 rs 4.0').sold_pub === undefined, 'and a visitor gets none after it was made private', car(p.vehicles, '2011 porsche 911 gt3 rs 4.0'));
    const blobNow = m.sec; j = await put(PRV, { paint: '#222222', sec: lockd(70) }, qP2); m = await byIdS(PRV);
    ok(j.skipped && j.skipped.stale === 1 && m.sec === blobNow && m.paint === '#222222', 'a stale change of the locked fields is left out too (its blob could hold an older price), and the rest of that change is written', [j.skipped, m.sec === blobNow, m.paint]);
    j = await send([{ kind: 'vehicle', id: PRV, srev: 'anything', q: Q(), fields: { paint: '#123456' } }]); m = await byIdS(PRV);
    ok(!j.skipped && m.paint === '#123456' && m.sold_tag === qP3, 'a save of something else, with any mark, goes through and leaves the mark as it was', m);
    // a page from before public prices (no mark at all)
    j = await put(FGT, { paint: '#0a1f44', paint_name: 'midnight blue' }); m = await byIdS(FGT);
    ok(!j.skipped && m.paint === '#0a1f44' && m.sold_pub === 310000, 'an older page’s save of something else keeps the public price', m);
    j = await put(FGT, { sec: lockd(60), vin: 'X' }); m = await byIdS(FGT);
    ok(j.skipped && j.skipped.stale === 1 && !m.sec && m.sold_pub === 310000, 'an older page’s locked blob on a car with a public price is left out: it could hold a second price', [j.skipped, m]);
    j = await put(FGT, { sold_pub: 1 }); m = await byIdS(FGT);
    ok(m.sold_pub === 310000 && m.sold_tag === qF0, 'an older page can’t set a public price', m);
    j = await put(FGT, { sold_pub: 2 }, 3); m = await byIdS(FGT);
    ok(m.sold_pub === 310000, 'nor a page that numbered its changes (a number, no mark)', m);
    const qP4 = Q(); j = await put(PRV, { sec: lockd(60) }, undefined, qP4); m = await byIdS(PRV);
    ok(!j.skipped && m.sec && m.sold_pub === null && m.sold_tag === qP4, 'its locked blob on a car with no public price is saved, as before, and leaves its mark', [j.skipped, m.sold_pub, m.sold_tag]);
    // no longer sold
    const qT1 = Q(); j = await put(TT, { status: 'active' }, await tagOf(TT), qT1); m = await byIdS(TT);
    ok(m.status === 'active' && m.sold_pub === null && m.sold_tag === qT1, 'a car no longer sold loses its public price, and takes the change’s mark', m);
    j = await put(TT, { status: 'sold', sold_on: '2026-09-25' }, qT1); m = await byIdS(TT);
    ok(m.status === 'sold' && m.sold_pub === null, 'marked sold again, the old public price doesn’t come back', m);
    j = await put(FGT, { status: 'pending' }); m = await byIdS(FGT);
    ok(m.sold_pub === null && m.sold_tag !== qF0, 'an older page taking a car out of sold clears it too, and the mark moves', m);
    j = await put(FGT, { status: 'sold', sold_pub: 545000 }, qF0); m = await byIdS(FGT);
    ok(j.skipped && j.skipped.stale === 1 && m.sold_pub === null, 'and a change made from the mark before that is left out', [j.skipped, m]);
    const qF5 = Q(); j = await put(FGT, { status: 'sold', sold_pub: 310000 }, await tagOf(FGT), qF5); m = await byIdS(FGT);
    ok(!j.skipped && m.sold_pub === 310000 && m.sold_tag === qF5, 'with the mark it now has, it’s public again', m);
    j = await put(rid(), { name: '2020 not sold', status: 'active', sold_pub: 9 }, ''); m = car(j.vehicles, '2020 not sold');
    ok(m && m.sold_pub === null, 'a public price on a car that isn’t sold is none', m);
    // the same request: changes in a row
    { const Z = rid(), z1 = Q(), z2 = Q(), z3 = Q(), z4 = Q(), z5 = Q();
      j = await send([{ kind: 'vehicle', id: Z, srev: '', q: z1, fields: { name: '1970 test two', status: 'sold', sold_pub: 10 } }, { kind: 'vehicle', id: Z, srev: z1, q: z2, fields: { sold_pub: 12 } }, { kind: 'vehicle', id: Z, srev: z1, q: z3, fields: { sold_pub: 99 } }]);
      m = car(j.vehicles, '1970 test two'); ok(m && m.sold_pub === 12 && m.sold_tag === z2 && j.skipped && j.skipped.stale === 1 && j.skipped.staleQ[0] === z3, 'in one save, a second change names the first’s mark and is written; a third made from the first’s mark is left out', [m, j.skipped]);
      j = await send([{ kind: 'vehicle', id: Z, srev: z1, q: z4, fields: { sold_pub: 50 } }, { kind: 'vehicle', id: Z, srev: z4, q: z5, fields: { sold_pub: 60, paint: '#333333' } }]); m = await byIdS(Z);
      ok(m.sold_pub === 12 && m.paint === '#333333' && j.skipped && j.skipped.stale === 2, 'a change made after one that was left out is left out too, never written over the price as the server has it; its other fields are', [m.sold_pub, m.paint, j.skipped]); }
    // taken out of sold by a change whose locked fields were left out: the status is written, its mark isn't, so the change made after it is left out too; and
    // sent again, a change left out is said again
    { const Z = rid(), z0 = Q(), z1 = Q(), za = Q(), zb = Q(), bE = lockd(64);
      await put(Z, { name: '1999 test unsold', status: 'sold', sold_on: '2026-03-14', sold_pub: null, sec: lockd(60) }, '', z0);
      await put(Z, { sold_pub: null, sec: bE }, z0, z1);   // (another device: a private price, in its locked fields)
      j = await put(Z, { status: 'active', sold_on: null, sec: lockd(62) }, z0, za); m = await byIdS(Z);
      ok(j.skipped && j.skipped.stale === 1 && m.status === 'active' && m.sec === bE && m.sold_tag !== za && m.sold_tag !== z1, 'a car taken out of sold by a change made from an older mark: its status is written, its locked fields aren’t, and its mark becomes neither that change’s nor the one it replaced', [j.skipped, m.status, m.sec === bE, m.sold_tag]);
      const zbf = { status: 'sold', sold_on: '2026-03-14', sold_pub: 610000, sec: lockd(66) }; j = await put(Z, zbf, za, zb); m = await byIdS(Z);
      ok(j.skipped && j.skipped.stale === 1 && m.sold_pub === null && m.sec === bE && (car((await seenS()).vehicles, '1999 test unsold') || {}).sold_pub === undefined, 'so the change made after it, sold again with a public amount and its own locked fields, is left out: the price stays private and the newer locked fields stay', [j.skipped, m.sold_pub, m.sec === bE]);
      j = await put(Z, zbf, za, zb); m = await byIdS(Z);
      ok(j.skipped && j.skipped.stale === 1 && j.skipped.staleQ[0] === zb && m.sold_pub === null && m.sec === bE, 'sent again with the same mark (its answer lost), it’s said to be left out again, and nothing of it is written twice', [j.skipped, m.sold_pub]);
      const A = rid(), a0 = Q(); await put(A, { name: '2019 test unsold car', status: 'active', sec: lockd(60) }, '', a0);
      j = await put(A, { status: 'active', name: '2019 test unsold car two' }, a0); m = await byIdS(A);
      ok(!j.skipped && m.sold_tag === a0 && m.name === '2019 test unsold car two', 'a save of a car that isn’t sold, sent with its status as the editor sends every save, leaves its mark as it was', [j.skipped, m.sold_tag]);
      j = await put(A, { status: 'active', sec: lockd(62) }, a0); ok(!j.skipped, 'so its locked fields changed next on another device, from that mark, are written', j.skipped);
      const L = rid(), l0 = Q(), ql = Q(); await put(L, { name: '2001 test lock', status: 'sold', sold_on: '2026-03-14', sold_pub: null, sec: lockd(60) }, '', l0);
      j = await put(L, { sold_pub: 5000 }, l0, ql); const j2 = await put(L, { sold_pub: 5000 }, l0, ql); m = await byIdS(L);
      ok(j.skipped && j.skipped.lock === 1 && j2.skipped && j2.skipped.lock === 1 && j2.skipped.lockQ[0] === ql && m.sold_pub === null, 'a price made public over locked fields not locked again, sent again with the same mark: said to be left out again', [j.skipped, j2.skipped, m.sold_pub]);
      for (const id of [Z, A, L]) await send([{ kind: 'vehicle', id, op: 'del' }]); }
    // values
    { const Z = rid(), v0 = Q(), v1 = Q(), v2 = Q(), v3 = Q(); j = await put(Z, { name: '1980 zero', status: 'sold', sold_pub: 0 }, '', v0); m = car(j.vehicles, '1980 zero');
      ok(m && m.sold_pub === 0 && car((await seenS()).vehicles, '1980 zero').sold_pub === 0, 'a $0 public price is kept as 0 (the page shows none, as a $0 sold price)', m);
      j = await put(Z, { sold_pub: 1e12 }, v0, v1); m = await byIdS(Z); ok(m.sold_pub === 999999999, 'one past nine digits is kept at the most a price can be', m.sold_pub);
      j = await put(Z, { sold_pub: -5 }, v1, v2); m = await byIdS(Z); ok(m.sold_pub === 0, 'one under zero is zero', m.sold_pub);
      j = await put(Z, { sold_pub: 'abc' }, v2, v3); m = await byIdS(Z); ok(m.sold_pub === null, 'one that isn’t a number is none', m.sold_pub);
      j = await put(Z, { sold_pub: 12.346 }, v3); m = await byIdS(Z); ok(m.sold_pub === 12.35, 'to the cent', m.sold_pub); }
    // public, then private: gone from every answer anyone else gets
    const qF6 = Q(); j = await put(FGT, { sold_pub: null, sec: lockd(60) }, qF5, qF6); m = await byIdS(FGT);
    ok(m.sold_pub === null && m.sec && m.sold_tag === qF6, 'made private: the public price goes, the price is in the blob', m);
    for (const who of [other, nobody]) { const pp = await (who).call('u/tseller'), ff = car(pp.profile.vehicles, '2005 ford gt'); ok(ff && !('sold_pub' in ff) && JSON.stringify(pp).indexOf('310000') < 0, 'and no answer anyone else gets has it (' + who.label + ')', ff); }
    // start fresh keeps public prices, and gives every car the mark the page sends
    j = await put(FGT, { sold_pub: 310000, sec: lockd(40) }, qF6);
    j = await seller.call('keys', Object.assign(pwOf('seller password 1', 'tseller'), { dk: dkNew(), reset: true, tag: 'tfresh.1' })); m = await byIdS(FGT); m2 = await byIdS(PRV);
    ok(j.ok && m.sold_pub === 310000 && !m.sec && m.sold_tag === 'tfresh.1' && m2.sold_tag === 'tfresh.1', 'start fresh clears the locked fields, keeps a public sold price, and gives every car the page’s new mark', [m, m2.sold_tag]);
    j = await seller.call('keys', Object.assign(pwOf('seller password 1', 'tseller'), { dk: dkNew(), reset: true })); m = await byIdS(FGT);
    ok(j.ok && m.sold_tag && m.sold_tag !== 'tfresh.1', 'from a page that sends none, a new mark of the server’s own', m.sold_tag);
    // the password changed on a page left open since before a start fresh: the key it would lock again is the old one
    if (PX) { const k1 = dkNew(), k2 = dkNew(), pw = (nw, cur, dk) => seller.call('profile', { npx: pwX(nw, 'tseller'), cpx: pwX(cur, 'tseller'), dk });
      await seller.call('keys', Object.assign(pwOf('seller password 1', 'tseller'), { dk: k1, reset: true })); await seller.call('keys', Object.assign(pwOf('seller password 1', 'tseller'), { dk: k2, reset: true }));
      const a = await pw('seller password 2', 'seller password 1', k1), was = await new Person('the old password', '10.0.5.1').login('tseller', 'seller password 1'), kept = (await seller.call('me')).user.dk;
      ok(a.status === 409 && was.ok && kept.wrapped === k2.wrapped && kept.recx === k2.recx, 'a password change that brings a key the account no longer has: refused, the password and the new key as they were', [a.status, a.error, was.ok]);
      const b = await pw('seller password 2', 'seller password 1', Object.assign({}, k2, { salt: b64(16), wrapped: lockd(48) })), back = await pw('seller password 1', 'seller password 2', k2);
      ok(b.ok && back.ok, 'with the account’s own key it goes through', [b.error, back.error]); }
    // the admin's import into someone's garage: a public price kept, a private one never
    j = await admin.call('admin/garage', { username: 'tseller', ops: [{ kind: 'vehicle', id: rid(), fields: { name: '2008 audi r8', status: 'sold', sold_on: '2024-01-01', sold_pub: 98000 } }, { kind: 'vehicle', id: rid(), fields: { name: '2009 bmw m3', status: 'sold', sold_for: 31000, sec: lockd(40), vin: 'WBS' } }] });
    m = car(await mineS(), '2008 audi r8'); m2 = car(await mineS(), '2009 bmw m3');
    ok(j.ok && j.added === 2 && m && m.sold_pub === 98000 && m2 && m2.sold_pub === null && m2.sold_for == null && !m2.sec && !m2.vin, 'the admin’s import keeps a public sold price and drops a private one, its blob and vin', [m, m2]);
    // a sample account handed over with a sign-in link: its own key at its first password, only with nothing locked
    if (CODED && /fresh/.test(SRC)) {
      const sample = async (name, lock, mark) => { const who = new Person('sample ' + name, '10.0.4.' + (1 + Math.floor(Math.random() * 200))); await who.signup(name, 'admin password 2', await inv());
        const jk = await who.call('keys', Object.assign(pwOf('admin password 2', name), { dk: dkNew() })); if (lock) await who.call('garage', { ops: [{ kind: 'vehicle', id: rid(), srev: '', fields: { name: '2016 porsche 911 r', sec: lockd(50) } }] });
        await who.call('garage', { ops: [{ kind: 'vehicle', id: rid(), srev: '', fields: { name: '2005 ford gt', status: 'sold', sold_pub: 310000 } }] });
        if (mark) await admin.call('admin/sample', { username: name, on: true }); return jk.user.dk; };
      const claim = async (name, body) => { const l = await admin.call('admin/loginlink', { username: name, code: ADMIN_CODE }), to = new Person('given ' + name, '10.0.5.' + (1 + Math.floor(Math.random() * 200))); to.name = name;
        await to.call('claim', { token: l.token }); const nd = dkNew(), r = await to.call('profile', Object.assign(PX ? { npx: pwX('their own pw 1', name) } : { password: 'their own pw 1' }, { link: 1 }, body(nd)));
        return { r, nd, to }; };
      let old = await sample('tsampa', false, true), x = await claim('tsampa', nd => ({ dk: nd, fresh: 1, old: old.wrapped }));
      ok(x.r.ok && x.r.user.dk.wrapped === x.nd.wrapped && x.r.user.rec_new === true, 'a sample with nothing locked gets a key of its own and a new recovery key at its first password through a link', x.r.user && x.r.user.dk);
      ok((await new Person('after', '10.0.5.250').login('tsampa', 'their own pw 1')).ok && car((await x.to.call('garage')).vehicles, '2005 ford gt').sold_pub === 310000, 'the password signs in, and the public sold price is there', 0);
      old = await sample('tsampb', true, true); x = await claim('tsampb', nd => ({ dk: nd, fresh: 1, old: old.wrapped }));
      ok(x.r.ok && x.r.user.dk.wrapped === old.wrapped && car((await x.to.call('garage')).vehicles, '2016 porsche 911 r').sec, 'a sample with anything locked keeps its key (the password still changes), and its locked blob', x.r.user && x.r.user.dk);
      old = await sample('tsampc', false, false); x = await claim('tsampc', nd => ({ dk: nd, fresh: 1, old: old.wrapped }));
      ok(x.r.ok && x.r.user.dk.wrapped === old.wrapped, 'an account that isn’t a sample keeps its key', x.r.user && x.r.user.dk);
      old = await sample('tsampd', false, true); x = await claim('tsampd', nd => ({ dk: nd, fresh: 1, old: lockd(48) }));
      ok(x.r.ok && x.r.user.dk.wrapped === old.wrapped, 'a key replaced on another device since the page read it is kept', x.r.user && x.r.user.dk);
      old = await sample('tsampe', false, false); x = await claim('tsampe', nd => ({ dk: nd }));
      ok(x.r.ok && x.r.user.dk.wrapped === old.wrapped, 'a link’s password never replaces an account’s key otherwise', x.r.user && x.r.user.dk);
    }
  } else skipped.push('public sold prices: this copy has none');

  group = 'admin routes';
  const routes = [...SRC.matchAll(/path === '(\/api\/admin[a-z0-9/_-]*)' && method === '([A-Z]+)'/g)].map(m => [m[1], m[2]]);
  ok(routes.length > 5, 'admin routes found in the code', routes.length);
  const status = async (who, [p, m]) => (await who.call(p.replace(/^\/api\//, ''), m === 'POST' ? {} : undefined, { raw: true })).status;
  const asOther = [], asNobody = [];
  for (const r of routes) { if (await status(other, r) !== 403) asOther.push(r.join(' ')); if (await status(nobody, r) !== 401) asNobody.push(r.join(' ')); }
  ok(!asOther.length, `every admin route (${routes.length}) refuses a member`, asOther);
  ok(!asNobody.length, `every admin route (${routes.length}) refuses someone logged out`, asNobody);
  { const us = ((await admin.call('admin')).users || []).map(u => u.username), d = us.indexOf('dude');   // (the admin's row first, then the starting garage where a copy has one, then by joining)
    ok(us[0] === 'tadmin' && (d < 0 || d === 1), 'the people list starts with the admin, then the starting garage', us.slice(0, 4)); }
  { await admin.call('myinvite', {}); await other.call('myinvite', {}); const us = (await admin.call('admin')).users || [], code = n => !!(us.find(u => u.username === n) || {}).inv_code;   //
    ok(!code('tadmin') && code('tother'), 'a member’s row in the people list has their invite, the admin’s own row has none', [code('tadmin'), code('tother')]); }
  j = await admin.call('admin/garage', { username: 'tother', ops: [{ kind: 'vehicle', id: 'v' + crypto.randomBytes(6).toString('hex'), fields: { name: '2010 imported', vin: 'TESTVIN000000002', title: 'T2', reg_expires: '2027-01-01', sold_for: 1, sec: 'x' } }] });
  if (j.status !== 404) {   // (a copy with no admin import skips this)
    const g = (await other.call('garage')).vehicles, c = car(g, '2010 imported');
    ok(j.ok && c && !c.vin && !c.title && !c.reg_expires && c.sold_for == null && !c.sec, 'an admin import never writes the four locked fields', c);
    // only new vehicles, each with its own items: never a change to what is there
    const was = JSON.stringify((await other.call('garage')).vehicles), rid = () => crypto.randomBytes(6).toString('hex');
    j = await admin.call('admin/garage', { username: 'tother', ops: [
      { kind: 'vehicle', id: c && c.id, fields: { name: 'renamed by the admin', price: 1 } },
      { kind: 'item', id: 'i' + rid(), fields: { vehicle: c && c.id, name: 'slipped onto a car that was there' } }] });
    ok(j.ok && j.added === 0 && JSON.stringify((await other.call('garage')).vehicles) === was, 'an admin import can’t change a vehicle that is already there, or add an item to one', j);
    const nv = 'v' + rid();
    j = await admin.call('admin/garage', { username: 'tother', ops: [{ kind: 'vehicle', id: nv, fields: { name: '2011 imported with an item' } }, { kind: 'item', id: 'i' + rid(), fields: { vehicle: nv, name: 'its item', date: '2020-05-05' } }] });
    const c2 = car((await other.call('garage')).vehicles, '2011 imported with an item');
    ok(j.ok && j.added === 1 && c2 && c2.items.length === 1 && c2.items[0].name === 'its item', 'a new vehicle comes in with its own items', c2);
  }
  j = await admin.call('admin/reset', { username: 'tadmin', code: ADMIN_CODE });
  if (j.status !== 404) ok(!j.ok && !j.temp && (await admin.call('me')).user, 'the admin’s own password can’t be reset from the admin tools (nor the admin signed out by it)', j);

  // (a locked blob and an account's key as the page makes them: v1, a 12 byte iv, the locked bytes. made up here: the server only checks their shape)
  const b64u = n => crypto.randomBytes(n).toString('base64url'), blob = n => 'v1.' + b64u(12) + '.' + b64u(n), nid = () => 'v' + crypto.randomBytes(6).toString('hex');
  const clearOf = c => c && (c.vin || c.title || c.reg_expires || c.sold_for != null);

  group = 'locked fields';
  j = await other.call('keys', Object.assign(PX ? { px: pwX('other password 1', 'tother') } : { password: 'other password 1' }, { dk: { salt: b64u(16), wrapped: blob(48), rec: blob(48), recx: blob(40) } }));
  if (j.status !== 404) {   // (a copy with no locked fields skips this)
    ok(j.ok && j.user && j.user.dk, 'an account takes the key its page made', j);
    j = await other.call('garage', { ops: [{ kind: 'vehicle', id: nid(), fields: { name: '2002 locked car', vin: 'TESTVIN000000003', title: 'T3', reg_expires: '2027-01-01', sold_for: 5 } }] });
    ok(car(j.vehicles, '2002 locked car') && !clearOf(car(j.vehicles, '2002 locked car')), 'an account with a key never has the four fields kept in the clear', car(j.vehicles, '2002 locked car'));
    // (sent as written: an object made here with that key would take it as its prototype, and JSON.stringify would leave it out)
    j = await other.call('garage', '{"ops":[{"kind":"vehicle","id":"' + nid() + '","fields":{"name":"2003 nested car","__proto__":{"vin":"TESTVIN000000004","title":"T4","reg_expires":"2027-01-01","sold_for":7}}}]}');
    ok(car(j.vehicles, '2003 nested car') && !clearOf(car(j.vehicles, '2003 nested car')), 'nor when they come nested in "__proto__"', car(j.vehicles, '2003 nested car'));
  }

  group = 'a dealer, and back';
  { const sec = blob(60), own = async () => { const g = await owner.call('garage'); return { u: g.user || {}, c: car(g.vehicles, '2004 kept car') }; };
    await owner.call('profile', { hide_prices: true, hide_sold: true, hide_owned: true, hide_items: true });
    await owner.call('garage', { ops: [{ kind: 'vehicle', id: nid(), fields: { name: '2004 kept car', sec, specs: { engine: 'flat six', wheel: [['#111111', '#dddddd'], 'black/silver'], unit: '076/600' } } }] });
    j = await admin.call('admin/dealer', { username: 'towner', on: true });
    if (j.status !== 404) {   // (a copy with no dealers skips this)
      let d = await own();
      ok(j.ok && d.u.kind === 'dealer' && d.u.hide_prices === false && d.u.hide_sold === false, 'the admin makes an account a dealer’s: its prices and sold vehicles show', d.u);
      ok(d.c && d.c.sec === sec && d.c.dealer && d.c.dealer.unit === '076/600', 'a person made a dealer keeps their locked fields, and a build number goes to the listing', d.c);
      j = await admin.call('admin/dealer', { username: 'towner', on: false }); d = await own();
      ok(j.ok && d.u.kind === 'person' && d.u.hide_prices === true && d.u.hide_sold === true && d.u.hide_owned === true && d.u.hide_items === true, 'turned back, their own privacy switches are as they left them', d.u);
      ok(d.c && d.c.sec === sec && d.c.specs && d.c.specs.engine === 'flat six' && Array.isArray(d.c.specs.wheel) && Array.isArray(d.c.specs.wheel[0]) && d.c.specs.wheel[0].length === 2 && d.c.specs.unit === '076/600', 'and the car is as it was: its locked fields, its engine, its two-tone wheel, its build number', d.c);
    } }

  group = 'the backup';
  { const get = async (who, more) => { const h = Object.assign({ 'cf-connecting-ip': who.ip }, more || {}); if (who.jar.size) h.cookie = [...who.jar].map(([k, v]) => k + '=' + v).join('; ');
      const r = await fetch(BASE + '/api/backup', { headers: h }); return { status: r.status, sealed: r.headers.get('x-backup-encrypted'), body: Buffer.from(await r.arrayBuffer()) }; };
    const no = [await get(nobody), await get(other), await get(nobody, { authorization: 'Bearer ' + 'a'.repeat(64) })].map(r => r.status);
    ok(no.every(s => s === 403), 'the backup is refused to someone logged out, to a member, and to a download key that isn’t the one set', no);
    const got = await get(admin); let b = null; try { b = JSON.parse(zlib.gunzipSync(got.body).toString('utf8')); } catch (e) {}
    ok(got.status === 200 && (got.sealed === '1' || (b && b.tables)), 'the admin downloads it', { status: got.status, sealed: got.sealed });
    if (b && b.tables) ok(!['sessions', 'logins', 'hits', 'fails'].some(x => x in b.tables) && b.tables.users && !b.tables.users.columns.some(c => c === 'pw_hash' || c === 'pw_salt'),
      'it leaves out passwords, sign-ins, sign-in links and the limits’ marks', Object.keys(b.tables));
    // the nightly job, run by hand: it saves a copy into the site's storage bucket, and admin then says when (a copy with no bucket has no such job)
    j = await admin.call('admin');
    if (j.backup && j.backup.cloud) {
      const t0 = Date.now(); await fetch(BASE + '/__scheduled?cron=' + encodeURIComponent('17 9 * * *')).then(r => r.text()).catch(() => {});
      j = await admin.call('admin');
      ok(j.backup && j.backup.cloud && j.backup.cloud.last >= t0 - 1000 && j.backup.cloud.size > 0, 'the nightly job saves a copy, and admin says when it last did', j.backup && j.backup.cloud);
    } else skipped.push('the nightly job: this site has no storage bucket for it');
    // a download key ends when the admin's password changes: one made from a sign-in that wasn't the admin's kept downloading the copies after the change
    j = await admin.call('admin/backupkey', {});
    const byKey = async () => (await get(nobody, { authorization: 'Bearer ' + (j.key || '') })).status, k1 = await byKey();
    const pw = (nw, cur) => PX ? { npx: pwX(nw, 'tadmin'), cpx: pwX(cur, 'tadmin'), current: cur } : { password: nw, current: cur };
    const dot = async () => { const b = (await admin.call('admin')).backup || {}; return [b.late, ((await admin.call('me')).user || {}).waitlist_new || 0]; }, d1 = await dot();   // (admin is opened first, as it puts every other dot out)
    const c1 = await admin.call('profile', pw('admin password 2', 'admin password 1')), k2 = await byKey(), c2 = await admin.call('profile', pw('admin password 1', 'admin password 2')), d2 = [await dot(), await dot()];
    ok(j.ok && k1 === 200 && c1.ok && k2 === 403 && c2.ok, 'a download key works, and stops working once the admin’s password is changed', { made: j.ok, before: k1, changed: c1.ok, after: k2, back: c2.ok });
    // and the admin sees that it has stopped, until a copy is fetched again
    j = await admin.call('admin/backupkey', {}); const k3 = await byKey(), d3 = await dot();
    ok(JSON.stringify([d1, d2, k3, d3]) === JSON.stringify([[false, 0], [[true, 1], [true, 1]], 200, [false, 0]]) && !('waitlist_new' in (await other.call('me')).user), 'a new password lights the admin’s dot for the stopped copies, opening admin doesn’t put it out, a copy fetched with a new key does; nobody else is told', [d1, d2, k3, d3]); }

  group = 'the sample badge';
  {
    const no = await other.call('admin/sample', { username: 'tother', on: true }), out = await nobody.call('admin/sample', { username: 'tother', on: true });
    ok(no.status === 403 && !out.ok && !(await other.call('me')).user.sample, 'only the admin can mark a garage a sample', [no, out]);
    j = await admin.call('admin/sample', { username: 'tother', on: true });
    const p1 = (await nobody.call('u/tother')).profile, m1 = (await other.call('me')).user, a1 = ((await admin.call('admin')).users || []).find(u => u.username === 'tother');
    ok(j.ok && p1 && p1.sample === true && m1.sample === true && a1 && !!a1.sample, 'a garage marked a sample says so to a visitor, to its own account and in the admin\'s list', [j, p1, m1, a1]);
    j = await admin.call('admin/sample', { username: 'tother', on: false });
    ok(j.ok && (await nobody.call('u/tother')).profile.sample === false && (await admin.call('admin/sample', { username: 'no such name', on: true })).status === 404, 'and no longer once it is taken off; a name nobody has is a 404', j);
  }
  if (CODED) {
    group = 'the admin code, asked again';
    for (const r of ['loginlink', 'reset', 'deluser']) {
      j = await admin.call('admin/' + r, { username: 'tother' });
      const j2 = await admin.call('admin/' + r, { username: 'tother', code: 'not the code' });
      ok(j.status === 403 && j2.status === 403 && (await other.call('me')).user, `the admin's ${r} is refused without the admin code, and with a wrong one`, [j, j2]);
    }
    ok((await admin.call('admin/code', { code: ADMIN_CODE })).ok && !(await admin.call('admin/code', { code: 'no' })).ok, 'the code check says right from wrong');
    if (!/"source":\s*"https/.test(fs.readFileSync(path.join(DIR, 'site.json'), 'utf8'))) { j = await admin.call('admin/latest'); ok(j.ok && !j.v, 'a site with no "source" in site.json is told no newest version (nothing is fetched)', j); }
  }

  group = 'sign-in links';
  j = await admin.call('admin/loginlink', { username: 'tother', code: ADMIN_CODE });
  ok(j.ok && j.token, 'the admin makes a sign-in link', j);
  if (j.token) {
    const tok = j.token;
    const visitor = new Person('link', '10.0.0.7');
    j = await visitor.call('claim', { token: tok });
    ok(j.ok && (await visitor.call('me')).user.username === 'tother', 'a sign-in link signs in', j);
    j = await new Person('link again', '10.0.0.8').call('claim', { token: tok });
    ok(!j.ok, 'a sign-in link works once', j);
  }

  group = 'passwords';
  // (a password change as this copy sends it: stretched (npx / cpx) or as itself)
  const pwBody = (who, nw, cur) => PX ? Object.assign({ npx: pwX(nw, who.name) }, cur != null ? { cpx: pwX(cur, who.name), current: cur } : {}) : Object.assign({ password: nw }, cur != null ? { current: cur } : {});
  j = await other.call('profile', pwBody(other, 'taken over 123', c2));
  ok(j.status === 403, 'the invite code you signed up with doesn’t stand in for your password', j);
  j = await other.call('profile', pwBody(other, 'taken over 123', null));
  ok(j.status === 403, 'a password change needs the current one', j);
  j = await other.call('account/delete', PX ? { px: pwX(c2, 'tother'), password: c2 } : { password: c2 });
  ok(!j.ok && (await other.call('me')).user, 'the invite code doesn’t delete the account either', j);
  j = await admin.call('admin/loginlink', { username: 'tother', code: ADMIN_CODE });
  const linked = new Person('signed in by a link', '10.0.0.9');
  if (j.token) { await linked.call('claim', { token: j.token }); linked.name = 'tother';
    j = await linked.call('profile', pwBody(linked, 'a new password 1', null));
    ok(j.ok, 'a login a sign-in link opened sets a new password without the old one', j);
    j = await new Person('after', '10.0.0.10').login('tother', 'a new password 1');
    ok(j.ok, 'the new password signs in', j);
    j = await linked.call('profile', pwBody(linked, 'another password 1', null));
    ok(j.status === 403, 'once set, the link’s login needs the current password again', j); }

  { // an account deleted by its own person takes the invite it joined with along: that row held the account's id and the time it was used
    const cg = await inv(), gone = new Person('leaving', '10.0.0.11'); j = await gone.signup('tleaving', 'leaving password 1', cg);
    const had = ((await admin.call('admin')).invites || []).some(x => x.code === cg);
    j = await gone.call('account/delete', PX ? { px: pwX('leaving password 1', 'tleaving'), password: 'leaving password 1' } : { password: 'leaving password 1' });
    const a2 = await admin.call('admin');
    ok(had && j.ok && !(a2.invites || []).some(x => x.code === cg) && !(a2.users || []).some(u => u.username === 'tleaving'), 'deleting your account removes it and the invite it joined with', [had, j]); }

  if (CODED) {
    group = 'the admin code, tried too often';   // (last of all: it leaves the admin's tries used up)
    const tries = []; for (let i = 0; i < 11; i++) tries.push((await admin.call('admin/code', { code: 'wrong ' + i }, { raw: true })).status);
    ok(tries.slice(0, 10).every(s => s === 403) && tries[10] === 429, 'ten wrong admin codes are each refused, and the next is told to wait', tries);
    j = await admin.call('admin/code', { code: ADMIN_CODE }, { raw: true });
    ok(j.status === 429, 'after that the right code is refused too, until the wait is over', j);
    j = await admin.call('admin/loginlink', { username: 'tother', code: ADMIN_CODE }, { raw: true });
    ok(j.status === 429 && !j.token, 'and so is what it guards: no sign-in link is made', j);
  }

  stop();
  console.log(`\n${passed} passed, ${fails.length} failed` + (skipped.length ? `, skipped:\n  ${skipped.join('\n  ')}` : ''));
  if (fails.length) { console.log('\n' + fails.map(f => '✗ ' + f).join('\n')); process.exit(1); }
  process.exit(0);
})().catch(e => { console.log('the tests stopped: ' + (e && e.stack || e)); process.exit(1); });
