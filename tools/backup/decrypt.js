#!/usr/bin/env node
// opens a sealed backup (a file named backup-YYYY-MM-DD.json.gz.enc) with the private key you saved when you turned encrypted backups on.
//
//   node tools/backup/decrypt.js <encryption key file> <backup.json.gz.enc> [out.json.gz]
//
// it also opens the check file admin tools gives when a new key is set, and shows the code to type in
//
// the result is the same compressed file a plain backup is (gunzip it to read the json). it never overwrites a file. nothing is sent anywhere:
// it needs only node and the two files: 16 or newer for a key made in the browser (LBK1), 24.7 or newer for the post-quantum key from key.js (LBK2). the file's layout is described in src/server/21-backup.js.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const fail = msg => { console.error(msg); process.exit(1); };
const [keyFile, inFile, outArg] = process.argv.slice(2);
if (!keyFile || !inFile) fail('usage: node decrypt.js <encryption key file> <backup.json.gz.enc> [out.json.gz]');

const keyText = (() => { try { return fs.readFileSync(keyFile, 'utf8'); } catch (e) { fail('couldn\'t read the key file: ' + e.message); } })();
const buf = fs.readFileSync(inFile), magic = buf.toString('latin1', 0, 4);
const dest = outArg || (inFile.endsWith('.enc') ? inFile.slice(0, -4) : inFile + '.out');
// a key check from admin tools (a short sealed message, not a backup): its code is shown, nothing is written
const done = (out, kid) => {
  const t = out.length < 200 ? out.toString('utf8') : '';
  if (t.startsWith('backup key check ')) { console.log('this key opens the check. the code to type in admin tools: ' + t.split(' ').pop()); return; }
  try { fs.writeFileSync(dest, out, { flag: 'wx', mode: 0o600 }); } catch (e) { fail(e.code === 'EEXIST' ? dest + ' already exists; give another name (nothing was overwritten).' : 'couldn\'t write ' + dest + ': ' + e.message); }   // (0600: the opened copy holds everything, so only its owner may read it, as with the key file)
  console.log('opened ' + path.basename(inFile) + ' (key ' + kid + ') -> ' + dest + ' (' + out.length + ' bytes). gunzip it to read the json.');
};
if (magic === 'LBK2') {
  // the post-quantum key (tools/backup/key.js): RSA-3072 and ML-KEM-1024, both needed; the layout is in src/server/21-backup.js. needs node 24.7 or newer
  const S = globalThis.crypto && globalThis.crypto.subtle, der = label => { const m = new RegExp('-----BEGIN ' + label + '-----([A-Za-z0-9+/=\\s]+)-----END ' + label + '-----').exec(keyText); return m && Buffer.from(m[1].replace(/\s+/g, ''), 'base64'); };
  const rd = der('LBK2 RSA PRIVATE KEY'), md = der('LBK2 ML-KEM-1024 PRIVATE KEY');
  if (!rd || !md) fail('this backup was sealed with a post-quantum key: give the key file tools/backup/key.js saved (encryption-key-....txt, or backup-key-....txt from before).');
  (async () => {
    let rsa, ml;
    try { ml = await S.importKey('pkcs8', md, { name: 'ML-KEM-1024' }, true, ['decapsulateBits']); } catch (e) { fail('this node can\'t open an ML-KEM key: it needs node 24.7 or newer (this is ' + process.version + ').'); }
    try { rsa = await S.importKey('pkcs8', rd, { name: 'RSA-OAEP', hash: 'SHA-256' }, true, ['decrypt']); } catch (e) { fail('couldn\'t read the key file\'s RSA part: ' + e.message); }
    // the key's id, from its two public halves, as the server makes it
    const pubOf = async k => { const j = await S.exportKey('jwk', k); delete j.d; delete j.p; delete j.q; delete j.dp; delete j.dq; delete j.qi; delete j.priv; j.key_ops = [k.algorithm.name === 'RSA-OAEP' ? 'encrypt' : 'encapsulateBits']; return new Uint8Array(await S.exportKey('spki', await S.importKey('jwk', j, k.algorithm, true, j.key_ops))); };
    const a = await pubOf(rsa), b = await pubOf(ml), both = new Uint8Array(a.length + b.length); both.set(a, 0); both.set(b, a.length);
    const kid = Buffer.from(new Uint8Array(await S.digest('SHA-256', both)).slice(0, 8)).toString('hex'), fileKid = buf.subarray(4, 12).toString('hex');
    if (kid !== fileKid) fail(`this backup was sealed with key ${fileKid}, but the key you gave is ${kid}. use the key file saved when that key was made.`);
    let out;
    try {
      const wl = buf.readUInt16BE(12), o = 14 + wl, cl = buf.readUInt16BE(o), headEnd = o + 2 + cl;
      const s1 = new Uint8Array(await S.decrypt({ name: 'RSA-OAEP' }, rsa, buf.subarray(14, o))), s2 = new Uint8Array(await S.decapsulateBits({ name: 'ML-KEM-1024' }, ml, buf.subarray(o + 2, headEnd)));
      const ikm = new Uint8Array(64); ikm.set(s1, 0); ikm.set(s2, 32);
      const aes = await S.deriveKey({ name: 'HKDF', hash: 'SHA-384', salt: buf.subarray(4, 12), info: Buffer.from('LBK2') }, await S.importKey('raw', ikm, 'HKDF', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      out = Buffer.from(await S.decrypt({ name: 'AES-GCM', iv: buf.subarray(headEnd, headEnd + 12), additionalData: buf.subarray(0, headEnd) }, aes, buf.subarray(headEnd + 12)));
    } catch (e) { fail('couldn\'t open the backup: the file was changed or damaged, or it isn\'t from this key (' + e.message + ').'); }
    done(out, kid);
  })();
} else {
let priv, spki;
try {
  priv = crypto.createPrivateKey(keyText);
  spki = crypto.createPublicKey(priv).export({ type: 'spki', format: 'der' });
} catch (e) { fail('couldn\'t read the key file (it should start with -----BEGIN PRIVATE KEY-----): ' + e.message); }
if (buf.length < 14 + 12 + 16 || magic !== 'LBK1') fail('that isn\'t a sealed backup (it should start with LBK1 or LBK2).');
const wl = buf.readUInt16BE(12), headEnd = 14 + wl;
if (buf.length < headEnd + 12 + 16) fail('that backup file is cut short.');
const kid = crypto.createHash('sha256').update(spki).digest().subarray(0, 8).toString('hex'), fileKid = buf.subarray(4, 12).toString('hex');
if (kid !== fileKid) fail(`this backup was sealed with key ${fileKid}, but the key you gave is ${kid}. use the key file saved when that key was made.`);
let out;
try {
  const aes = crypto.privateDecrypt({ key: priv, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, buf.subarray(14, headEnd));
  const d = crypto.createDecipheriv('aes-256-gcm', aes, buf.subarray(headEnd, headEnd + 12));
  d.setAAD(buf.subarray(0, headEnd)); d.setAuthTag(buf.subarray(buf.length - 16));
  out = Buffer.concat([d.update(buf.subarray(headEnd + 12, buf.length - 16)), d.final()]);
} catch (e) { fail('couldn\'t open the backup: the file was changed or damaged, or it isn\'t from this key (' + e.message + ').'); }
done(out, kid);
}
