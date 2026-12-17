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
  const hand = ['csvGarage', 'garageCsv', 'garageVs', 'garageLocked', 'csvFit', 'CSV_BYTES', 'CSV_DEALER', 'vPushAll', 'vOps', 'vDone', 'vClear', 'saveNow', 'OPS_MEM', 'OPS_PRE', 'KEY', 'SITE_ID', 'plateTop', 'plateCls', 'normVeh', 'REG_CHIP', 'regChip'];   // (each by typeof: one an older copy lacks is missing, not an error)
  js = js.slice(0, at) + '\nglobalThis.__t = { ' + hand.map(n => `${n}: typeof ${n} === 'undefined' ? undefined : ${n}`).join(', ') + ', S: () => S };' + js.slice(at + '\nboot();'.length);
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
    const back = t.csvGarage(t.garageCsv(vs)), lk = back.cars[0] || { sc: { x: 1 } };
    ok(back.locked === 1 && !back.bad.length && !Object.keys(lk.sc).length && back.cars[1]?.sc.vin === 'TESTVIN0000000001', 'a file made without them: its "locked" cells read as empty and counted for the preview, not named as dates that couldn’t be read', { locked: back.locked, bad: back.bad, sc: lk.sc });
    S.g = was; }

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

(async () => {
  toolsCheck();
  await backupCheck();
  try { pageCheck(); } catch (e) { ok(false, 'the page checks ran to the end', e && e.stack && e.stack.split('\n').slice(0, 3).join(' / ')); }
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
    ok(j.user && j.user.username === 'towner' && old.jar.get('__Host-lh') === fresh.jar.get('__Host-lh') && !old.jar.has('lh'), 'a cookie under the old name lh still signs in, and is moved to __Host-lh with the same login', [...old.jar.keys()]);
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
      await admin.call('admin');   // (the admin's page, opened: the colors of a dealer's cars saved before they were a dealer's are gathered now)
      const dc = ((await nobody.call('me')).site || {}).dcolors || { e: [], i: [] }, names = k => dc[k].map(x => x[0]);
      ok(names('e').includes('test paint one') && names('e').includes('test paint two') && names('i').includes('test hide'), 'a dealer’s named colors are gathered from every one of its cars, under the name without the program’s word (pts, designo, individual)', dc);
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
  }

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
    await owner.call('garage', { ops: [{ kind: 'vehicle', id: nid(), fields: { name: '2004 kept car', sec, specs: { engine: 'flat six', wheel: [['#111111', '#dddddd'], 'black/silver'] } } }] });
    j = await admin.call('admin/dealer', { username: 'towner', on: true });
    if (j.status !== 404) {   // (a copy with no dealers skips this)
      let d = await own();
      ok(j.ok && d.u.kind === 'dealer' && d.u.hide_prices === false && d.u.hide_sold === false, 'the admin makes an account a dealer’s: its prices and sold vehicles show', d.u);
      ok(d.c && d.c.sec === sec, 'a person made a dealer keeps their locked fields', d.c);
      j = await admin.call('admin/dealer', { username: 'towner', on: false }); d = await own();
      ok(j.ok && d.u.kind === 'person' && d.u.hide_prices === true && d.u.hide_sold === true && d.u.hide_owned === true && d.u.hide_items === true, 'turned back, their own privacy switches are as they left them', d.u);
      ok(d.c && d.c.sec === sec && d.c.specs && d.c.specs.engine === 'flat six' && Array.isArray(d.c.specs.wheel) && Array.isArray(d.c.specs.wheel[0]) && d.c.specs.wheel[0].length === 2, 'and the car is as it was: its locked fields, its engine, its two-tone wheel', d.c);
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
    const c1 = await admin.call('profile', pw('admin password 2', 'admin password 1')), k2 = await byKey(), c2 = await admin.call('profile', pw('admin password 1', 'admin password 2'));
    ok(j.ok && k1 === 200 && c1.ok && k2 === 403 && c2.ok, 'a download key works, and stops working once the admin’s password is changed', { made: j.ok, before: k1, changed: c1.ok, after: k2, back: c2.ok }); }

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
