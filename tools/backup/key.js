#!/usr/bin/env node
// makes the key that seals the site's backups: two key pairs, RSA-3072 and ML-KEM-1024 (post-quantum, FIPS 203). a backup sealed with it stays sealed while either
// of the two holds (the layout is in src/server/21-backup.js).
//
//   node tools/backup/key.js [folder]
//
// it saves the private key as a file in that folder (this one if none is given) and prints the public key: paste that into admin tools → backup → encryption.
// keep the file somewhere safe, like a password manager: only it opens the backups, and the site never sees it. it never overwrites a file, and nothing is sent anywhere.
// it needs node 24.7 or newer (ML-KEM in its web crypto).
const fs = require('fs'), path = require('path'), S = globalThis.crypto && globalThis.crypto.subtle;
const fail = msg => { console.error(msg); process.exit(1); };
const b64 = u => Buffer.from(u).toString('base64');
const block = (label, der) => `-----BEGIN ${label}-----\n${b64(der).replace(/.{1,64}/g, '$&\n')}-----END ${label}-----\n`;
(async () => {
  let pq;
  try { pq = await S.generateKey({ name: 'ML-KEM-1024' }, true, ['encapsulateBits', 'decapsulateBits']); } catch (e) { fail('this node can’t make an ML-KEM key: it needs node 24.7 or newer (this is ' + process.version + ').'); }
  const rsa = await S.generateKey({ name: 'RSA-OAEP', hash: 'SHA-256', modulusLength: 3072, publicExponent: new Uint8Array([1, 0, 1]) }, true, ['encrypt', 'decrypt']);
  const spki = new Uint8Array(await S.exportKey('spki', rsa.publicKey)), pqs = new Uint8Array(await S.exportKey('spki', pq.publicKey));
  const both = new Uint8Array(spki.length + pqs.length); both.set(spki, 0); both.set(pqs, spki.length);
  const kid = Buffer.from(new Uint8Array(await S.digest('SHA-256', both)).slice(0, 8)).toString('hex');
  const text = `encryption key ${kid}. private: it opens the backups sealed with it, and nothing else can. open them with:\n  node tools/backup/decrypt.js <this file> <backup.json.gz.enc>\n\n`
    + block('LBK2 RSA PRIVATE KEY', await S.exportKey('pkcs8', rsa.privateKey)) + block('LBK2 ML-KEM-1024 PRIVATE KEY', await S.exportKey('pkcs8', pq.privateKey));
  const dest = path.join(process.argv[2] || '.', `encryption-key-${kid.slice(0, 8)}.txt`);
  try { fs.writeFileSync(dest, text, { flag: 'wx', mode: 0o600 }); } catch (e) { fail(e.code === 'EEXIST' ? dest + ' already exists (nothing was overwritten).' : 'couldn’t write ' + dest + ': ' + e.message); }
  console.log('saved the private key: ' + dest + '\nkeep it safe, then paste this public key into admin tools → backup → encryption:\n\nlbk2 ' + b64(spki) + ' ' + b64(pqs) + '\n');
})();
