// the backup file: every table as one gzipped JSON file (what /api/backup sends and what the nightly cloud copy saves)
async function makeBackup(db){
  const SKIP_T = ['sessions', 'logins', 'hits', 'fails', 'applied'], SKIP_C = { users: ['pw_hash', 'pw_salt'] }, SKIP_SET = ['backup_key', 'backup_new'];
  const tables = (await db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name NOT LIKE 'd1_%' ORDER BY name").all()).results.map(r => r.name).filter(t => !SKIP_T.includes(t));
  const out = { app: SITE_ID.name, format: 1, made: new Date().toISOString(), left_out: 'passwords, sign-in sessions, login links, rate-limit marks, the download key', tables: {} };
  // the tables are read one after another, so a car deleted while the copy was being made left its items in the file without it (and a person deleted, their
  // cars). they're read child first now (items, then vehicles, then the rest, people last), and a row whose car or person isn't in the copy is left out of it, as
  // deleting them leaves nothing (backupTrim): what goes while the copy is made goes whole. what comes meanwhile can come without its newest items, as it was when its
  // table was read. the file still lists the tables by name
  const at = t => t === 'items' ? 0 : t === 'vehicles' ? 1 : t === 'users' ? 3 : 2;
  for (const t of tables.slice().sort((a, b) => at(a) - at(b) || (a < b ? -1 : 1))) {
    const cols = (await db.prepare(`PRAGMA table_info("${t}")`).all()).results.map(c => c.name).filter(c => !(SKIP_C[t] || []).includes(c));
    const rows = [];
    // read in pages of 5,000 after the last row read (rowid > the last one), not by place (OFFSET): a row deleted while it was being read moved every row after it
    // up a place, so the next page started one row late and a row still there was left out
    for (let after = Number.MIN_SAFE_INTEGER; ;) {
      const page = (await db.prepare(`SELECT rowid, ${cols.map(c => `"${c}"`).join(', ')} FROM "${t}" WHERE rowid > ? ORDER BY rowid LIMIT 5000`).bind(after).raw());
      for (const r of page) { after = r[0]; const row = r.slice(1); if (!(t === 'settings' && SKIP_SET.includes(row[0]))) rows.push(row); }
      if (page.length < 5000) break;
    }
    out.tables[t] = { columns: cols, rows };
  }
  { const sorted = {}; for (const t of tables) sorted[t] = out.tables[t]; out.tables = sorted; const n = backupTrim(out.tables); if (n) out.trimmed = n; }
  return await new Response(new Blob([JSON.stringify(out)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
}
// what a backup leaves out because it was deleted while the copy was being made: rows whose person or car isn't in the copy, the way deleting an account (deleteUser)
// or a car leaves them. {table: how many}, or null when nothing was. a site's own tables aren't looked at
function backupTrim(T){
  const col = (t, c) => T[t] ? T[t].columns.indexOf(c) : -1, out = {}, keep = (t, ok) => { if (!T[t]) return; const n = T[t].rows.length; T[t].rows = T[t].rows.filter(ok); if (n - T[t].rows.length) out[t] = (out[t] || 0) + n - T[t].rows.length; };
  if (!T.users || col('users', 'id') < 0) return null;
  const ui = col('users', 'id'), ppl = new Set(T.users.rows.map(r => r[ui])), of = (t, c) => { const i = col(t, c); return i < 0 ? null : i; };
  { const i = of('vehicles', 'user_id'); if (i != null) keep('vehicles', r => ppl.has(r[i])); }
  { const vi = of('vehicles', 'id'), vu = of('vehicles', 'user_id'), cars = new Map(vi == null || vu == null ? [] : T.vehicles.rows.map(r => [r[vi], r[vu]])), iv = of('items', 'vehicle_id'), iu = of('items', 'user_id');
    if (iv != null && iu != null) keep('items', r => cars.has(r[iv]) && cars.get(r[iv]) === r[iu]); }
  for (const [t, c] of [['feedback', 'user_id'], ['invite_uses', 'user_id'], ['view_totals', 'owner_id']]) { const i = of(t, c); if (i != null) keep(t, r => ppl.has(r[i])); }
  { const o = of('views', 'owner_id'), v = of('views', 'visitor'); if (o != null) keep('views', r => ppl.has(r[o]) && !(v != null && /^u\d+$/.test(String(r[v])) && !ppl.has(+String(r[v]).slice(1)))); }
  { const i = of('invites', 'made_by'), p = of('invites', 'personal'), c = of('invites', 'code'), gone = new Set();   // (a person's own invite code goes with them, and who joined with it)
    if (i != null && p != null) keep('invites', r => { const out = r[p] === 1 && r[i] != null && !ppl.has(r[i]); if (out && c != null) gone.add(r[c]); return !out; });
    const uc = of('invite_uses', 'code'); if (gone.size && uc != null) keep('invite_uses', r => !gone.has(r[uc])); }
  { const i = of('plate_requests', 'user_id'); if (i != null) for (const r of T.plate_requests.rows) if (r[i] != null && !ppl.has(r[i])) r[i] = null; }   // (the request stays, without its name)
  return Object.keys(out).length ? out : null;
}
// the file's name carries a date: the nightly copy's is the day it runs, in utc. a download can say the day it is on the device that wants it (?d=, from the admin's
// own device), taken only when it's the utc day or the one either side of it (no place on earth is further off), so the name is that day exactly. (it was utc less five hours)
let BACKUP_PRE = 'backup';   // (the start of every backup's file name; let: a second site kept in the same account names its own)
const backupName = (d, ext = '.json.gz') => { const t = Date.now(), ok = [-1, 0, 1].map(k => new Date(t + k * 864e5).toISOString().slice(0, 10)); return `${BACKUP_PRE}-${ok.includes(d) ? d : ok[1]}${ext}`; };
// sealed backups. the admin makes an RSA key pair in the browser and keeps the private half; the server only ever holds the public half (settings backup_pub, and
// backup_kid, its short id). once one is set, every backup (the nightly copy and every download) leaves the server sealed: a fresh AES-256-GCM key encrypts the compressed
// file and the public key wraps that AES key. the file is
//   "LBK1" | key id (8 bytes) | wrapped key's length (2 bytes) | wrapped key (RSA-OAEP, SHA-256) | iv (12 bytes) | AES-GCM ciphertext and its 16-byte tag
// everything before the iv is also authenticated, so a header can't be swapped for another. tools/backup/decrypt.js opens one with the private key.
// [estimate] how long after a key is set the page may switch it back off without the admin code: the page does it straight after the answer that set it, so one minute is a slow connection's round trip with room to spare
const BACKUP_UNDO = 60000;
const BACKUP_BITS = 3072;   // the smallest RSA key the server accepts (about 128 bits of strength, the same as the AES key it wraps)
const unb64 = s => Uint8Array.from(atob(String(s)), c => c.charCodeAt(0));
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
async function sealBackup(spki, data){
  const kid = new Uint8Array(await crypto.subtle.digest('SHA-256', spki)).slice(0, 8);
  const pub = await crypto.subtle.importKey('spki', spki, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']);
  const aes = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
  const wrapped = new Uint8Array(await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, pub, await crypto.subtle.exportKey('raw', aes)));
  const head = new Uint8Array(14 + wrapped.length); head.set([0x4c, 0x42, 0x4b, 0x31], 0); head.set(kid, 4); head[12] = wrapped.length >> 8; head[13] = wrapped.length & 255; head.set(wrapped, 14);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: head }, aes, data));
  const out = new Uint8Array(head.length + 12 + ct.length); out.set(head, 0); out.set(iv, head.length); out.set(ct, head.length + 12);
  return out.buffer;
}
// a backup that has stopped, for the admin's red dot: its last copy is over two days old, so a night went by without one. key: the copies a computer fetches with the download
// key, which have also stopped as soon as that key is gone (a new admin password cancels it). past the days copies are kept (BACKUP_DAYS) it was given up, and stops asking.
// cloud: the nightly copy in the storage bucket. one that has never been made isn't late
const backupLate = (bk, env) => { const age = t => t ? now() - t : 0, k = age(+bk.backup_last), two = 2 * 864e5;
  return { key: k > 0 && k < BACKUP_DAYS * 864e5 && (!bk.backup_key || k > two), cloud: !!env.BACKUPS && age(+bk.backup_cloud_last) > two }; };
// post-quantum sealed backups (hybrid). the admin's key is two key pairs made by tools/backup/key.js on the admin's own computer: RSA-3072 (OAEP, SHA-256) and
// ML-KEM-1024 (FIPS 203, the NSA's CNSA 2.0 choice); the server holds only the two public halves (settings backup_pub and backup_pq). each backup gets a random 32 bytes
// wrapped with RSA and a 32-byte secret from ML-KEM, and its AES-256-GCM key is HKDF-SHA-384 of the two together, so it stays sealed while either of the two holds. the file is
//   "LBK2" | key id (8 bytes) | RSA part's length (2 bytes) | RSA part | ML-KEM part's length (2 bytes) | ML-KEM part | iv (12 bytes) | AES-GCM ciphertext and its 16-byte tag
// everything before the iv is authenticated too. the key id is the first 8 bytes of SHA-256 over the two public halves (RSA's spki, then ML-KEM's). tools/backup/decrypt.js opens it
const PQ_ALG = { name: 'ML-KEM-1024' };
const pqKid = async (spki, pq) => { const both = new Uint8Array(spki.length + pq.length); both.set(spki, 0); both.set(pq, spki.length); return new Uint8Array(await crypto.subtle.digest('SHA-256', both)).slice(0, 8); };
async function sealBackup2(spki, pq, data){
  const kid = await pqKid(spki, pq);
  const rsa = await crypto.subtle.importKey('spki', spki, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']), ml = await crypto.subtle.importKey('spki', pq, PQ_ALG, false, ['encapsulateBits']);
  const s1 = crypto.getRandomValues(new Uint8Array(32)), w1 = new Uint8Array(await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, rsa, s1));
  const e = await crypto.subtle.encapsulateBits(PQ_ALG, ml), s2 = new Uint8Array(e.sharedKey), c2 = new Uint8Array(e.ciphertext);
  const ikm = new Uint8Array(64); ikm.set(s1, 0); ikm.set(s2, 32);
  const base = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveKey']);
  const aes = await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-384', salt: kid, info: enc.encode('LBK2') }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const head = new Uint8Array(16 + w1.length + c2.length); head.set([0x4c, 0x42, 0x4b, 0x32], 0); head.set(kid, 4);
  head[12] = w1.length >> 8; head[13] = w1.length & 255; head.set(w1, 14); const o = 14 + w1.length; head[o] = c2.length >> 8; head[o + 1] = c2.length & 255; head.set(c2, o + 2);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: head }, aes, data));
  const out = new Uint8Array(head.length + 12 + ct.length); out.set(head, 0); out.set(iv, head.length); out.set(ct, head.length + 12);
  return out.buffer;
}
// the backup as it leaves the server: sealed once the admin has set a public key, else the plain gzip. a key that is set is never skipped: if it can't be used the backup fails
// (and says so in the log) rather than quietly leaving the server unsealed
async function backupFile(db){
  const gz = await makeBackup(db), ks = (await db.prepare("SELECT k, v FROM settings WHERE k IN ('backup_pub', 'backup_pq')").all()).results, kv = k => (ks.find(r => r.k === k) || {}).v;
  if (!kv('backup_pub')) return { body: gz, ext: '.json.gz', type: 'application/gzip', enc: false };
  return { body: kv('backup_pq') ? await sealBackup2(unb64(kv('backup_pub')), unb64(kv('backup_pq')), gz) : await sealBackup(unb64(kv('backup_pub')), gz), ext: '.json.gz.enc', type: 'application/octet-stream', enc: true };   // (an RSA-only key, set before the post-quantum kind was made, still seals as LBK1 until it's replaced)
}
