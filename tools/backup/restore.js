#!/usr/bin/env node
// puts a backup back into a database on this computer, to look at it in the app: the drill that says a backup can really be restored.
//
//   node tools/backup/restore.js <backup.json.gz or .json> [folder]
//
// run it from the site's folder (where wrangler.jsonc is). a sealed backup (.enc) is opened first with decrypt.js. it makes a new local database in
// [folder] (default: a new folder under your temp folder; one that already has a database is refused, nothing is overwritten), fills it with every
// table in the backup, and prints how to open the site on it. nothing is sent anywhere: wrangler runs locally only.
//
// a backup leaves out passwords, sign-ins and login links, so every account comes back with no password. the admin gets a one-time sign-in link
// (printed at the end) to look around; to use a restore for real, the admin resets each person's password from admin.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), zlib = require('zlib'), crypto = require('crypto'), { spawn, execFileSync } = require('child_process');
const fail = msg => { console.error(msg); process.exit(1); };
const [inFile, outArg] = process.argv.slice(2);
if (!inFile) fail('usage: node tools/backup/restore.js <backup.json.gz or .json> [folder]');
if (/\.enc$/.test(inFile)) fail('this backup is sealed: open it first with node tools/backup/decrypt.js <key file> ' + inFile);
const SITE = process.cwd();
const conf = (() => { try { return fs.readFileSync(path.join(SITE, 'wrangler.jsonc'), 'utf8'); } catch (e) { fail('run this from the site\'s folder (no wrangler.jsonc here).'); } })();
const DB = (/"database_name":\s*"([^"]+)"/.exec(conf) || [])[1] || fail('no database_name in wrangler.jsonc');

let raw = fs.readFileSync(inFile);
if (raw[0] === 0x1f && raw[1] === 0x8b) raw = zlib.gunzipSync(raw);
let b; try { b = JSON.parse(raw.toString('utf8')); } catch (e) { fail('that isn\'t a backup (not json): ' + e.message); }
if (!b || !b.tables || typeof b.tables !== 'object') fail('that isn\'t a backup (no tables).');

const dir = path.resolve(outArg || fs.mkdtempSync(path.join(os.tmpdir(), 'restore-')));
if (fs.existsSync(path.join(dir, 'v3'))) fail(dir + ' already holds a database; give another folder (nothing was overwritten).');
fs.mkdirSync(dir, { recursive: true });
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx', W = ['--yes', 'wrangler@4'];
const ENV = Object.assign({}, process.env, { WRANGLER_SEND_METRICS: 'false' });   // (wrangler is run with its usage reports off, as the tests run it)
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  // 1. the site makes its own empty tables, as it does on its first request
  const port = 8700 + Math.floor(Math.random() * 80);
  const wr = spawn(npx, [...W, 'dev', '--local', '--port', String(port), '--inspector-port', String(port + 1000), '--persist-to', dir, '--show-interactive-dev-session=false'], { cwd: SITE, env: ENV, stdio: 'ignore', detached: process.platform !== 'win32' });
  let up = false;
  for (let i = 0; i < 120 && !up; i++) { await sleep(500); try { up = (await fetch(`http://localhost:${port}/api/me`)).ok; } catch (e) {} }
  try { process.platform === 'win32' ? wr.kill() : process.kill(-wr.pid, 'SIGTERM'); } catch (e) {}
  if (!up) fail('the site didn\'t start here (npx wrangler@4 dev). is node 22.12 or newer installed (wrangler 4 needs it)?');
  await sleep(1500);

  // 2. every row, as sql. the columns are the backup's, where this copy has them; a column the backup has that this copy doesn't is named at the end
  // (a table this copy doesn't have answers with no columns. a read that fails stops the restore: it used to answer the same as a missing table, and the backup's rows
  // for that table were left out with the restore still saying it was done)
  const have = t => { let out, j;
    try { out = execFileSync(npx, [...W, 'd1', 'execute', DB, '--local', '--persist-to', dir, '--json', '--command', `PRAGMA table_info("${t}")`], { cwd: SITE, env: ENV, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); }
    catch (e) { fail(`couldn't read the table ${t} in the new database (nothing was restored): ` + String(e.stderr || e.message).slice(-1500)); }
    try { j = JSON.parse(out); } catch (e) { fail(`wrangler's answer about the table ${t} wasn't json (nothing was restored): ` + String(out).slice(0, 500)); }
    if (!Array.isArray(j) || !j[0] || !Array.isArray(j[0].results)) fail(`wrangler's answer about the table ${t} had no results (nothing was restored): ` + String(out).slice(0, 500));
    return j[0].results.map(c => c.name); };
  const lit = v => v == null ? 'NULL' : typeof v === 'number' ? (Number.isFinite(v) ? String(v) : 'NULL') : typeof v === 'boolean' ? (v ? '1' : '0') : "'" + String(v).replace(/'/g, "''") + "'";
  const lines = ['PRAGMA defer_foreign_keys = true;'], counts = [], dropped = [];
  for (const [t, { columns, rows }] of Object.entries(b.tables)) {
    const cols = have(t); if (!cols.length) { dropped.push(t + ' (no such table here)'); continue; }
    const keep = columns.map((c, i) => [c, i]).filter(([c]) => cols.includes(c)); columns.filter(c => !cols.includes(c)).forEach(c => dropped.push(t + '.' + c));
    // (a backup has no passwords: an account comes back with one nothing can match, until the admin resets it)
    const fill = t === 'users' ? [['pw_hash', '-'], ['pw_salt', '00']].filter(([c]) => cols.includes(c) && !columns.includes(c)) : [];
    lines.push(`DELETE FROM "${t}";`);
    for (const r of rows) lines.push(`INSERT INTO "${t}" (${[...keep.map(([c]) => c), ...fill.map(([c]) => c)].map(c => `"${c}"`).join(', ')}) VALUES (${[...keep.map(([, i]) => lit(r[i])), ...fill.map(([, v]) => lit(v))].join(', ')});`);
    counts.push([t, rows.length]);
  }
  // 3. a one-time sign-in link for the admin (the app's own kind: only its hash is kept)
  const admin = (() => { const u = b.tables.users; if (!u) return null; const ri = u.columns.indexOf('role'), ii = u.columns.indexOf('id'), ni = u.columns.indexOf('username'); const r = u.rows.find(x => x[ri] === 'admin'); return r ? { id: r[ii], name: r[ni] } : null; })();
  const tok = crypto.randomBytes(16).toString('hex');
  if (admin && have('logins').length) lines.push(`INSERT INTO logins (token_hash, user_id, created) VALUES (${lit(crypto.createHash('sha256').update(tok).digest('hex'))}, ${lit(admin.id)}, ${Date.now()});`);
  const sql = path.join(dir, 'restore.sql'); fs.writeFileSync(sql, lines.join('\n'));
  try { execFileSync(npx, [...W, 'd1', 'execute', DB, '--local', '--persist-to', dir, '--file', sql, '--yes'], { cwd: SITE, env: ENV, stdio: ['ignore', 'ignore', 'pipe'] }); }
  catch (e) { fail('the rows didn\'t go in: ' + String(e.stderr || e.message).slice(-1500)); }
  fs.unlinkSync(sql);

  console.log(`restored ${path.basename(inFile)} (made ${b.made || 'on an unknown day'}) into ${dir}:`);
  for (const [t, n] of counts) console.log(`  ${t}: ${n}`);
  if (dropped.length) console.log('in the backup but not in this copy (left out): ' + dropped.join(', '));
  console.log(`\nto look at it: npx wrangler@4 dev --local --persist-to "${dir}"`);
  console.log(admin ? `then open http://localhost:8787/?login=${tok} (signs in as @${admin.name}, once, within 7 days)` : 'the backup has no admin account: sign up with your admin code.');
})().catch(e => fail('the restore stopped: ' + (e && e.message || e)));
