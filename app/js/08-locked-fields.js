/* ---------- the four private fields, locked in this browser ----------
   vin, title number, registration date and sold price are locked here, with a key that only this person's password (or their recovery key) can open, before they are sent:
   the site then holds only scrambled text for them (one locked blob per vehicle, `sec`). the key is made at sign up, or for an older account at its first log in with
   its password; until an account has one, the four are saved as typed (keyMissing: the red dot), and the first device that has the key locks them (cryMigrate). the key itself is made here too; the server keeps it locked by the password and
   locked by the recovery key (me.dk), and this device keeps a copy that can be used but not read back out (indexeddb). nothing about the other fields changes. */
const CRY = {key: null, st: 'none'};   // st: 'none' (no key made yet) · 'open' (this device has the key) · 'locked' (a key exists, this device doesn't have it yet) · 'lost' (the password was reset: needs the recovery key)
const SECV = new Map();   // a vehicle's id -> {s: the locked text it was opened from, d: what it holds ({vin, title, reg_expires, sold_for})}
const cEnc = new TextEncoder(), cDec = new TextDecoder(), C_ITER = 600000;   // (600,000 rounds of pbkdf2-sha256: the current recommendation for a password-made key; a browser has no limit like the server's)
const cB64 = u => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const cUn = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const cRnd = n => crypto.getRandomValues(new Uint8Array(n));
// the key that locks the data key is made from the password in one form (NFKC), as the sign-in's value always was (pwX): a password with an accent can be
// typed as one character on one keyboard and as two on another. the sign-in took either; the locked fields only opened where it was typed the way it was first.
// a data key locked before this was locked by the password as typed then (asTyped): cOpenPw tries the one form first and the typed letters after, so nothing that is
// locked stops opening; whatever is locked from now on (a new account, a changed password, a recovery) is locked by the one form
async function cKek(pw, salt, asTyped){
  const base = await crypto.subtle.importKey('raw', cEnc.encode(asTyped ? String(pw) : String(pw).normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({name: 'PBKDF2', hash: 'SHA-256', salt: cUn(salt), iterations: C_ITER}, base, {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']);
}
// the data key, opened with the password (throws when the password isn't the one that locked it)
async function cOpenPw(pw, dk){
  try { return await cOpen(await cKek(pw, dk.salt), dk.wrapped, 'key'); }
  catch (e) { if (String(pw).normalize('NFKC') === String(pw)) throw e; return await cOpen(await cKek(pw, dk.salt, true), dk.wrapped, 'key'); }
}
// the value a password is sent as (px): the password stretched here, PBKDF2-SHA-256 at the key's own 600,000 rounds, which the server's runtime can't run. its salt is its own
// (it carries the username), so it is never the key that locks the private fields. the server keeps only a hash of it
// the words at the start of the salt are the site's own ("signin" in site.json, written once at its first build): they are part of every saved sign-in value, so they never
// change, even when a site is renamed, and two sites built from this code never send the same value for one name and password. a site built without one uses its address
async function pwX(pw, name){
  const base = await crypto.subtle.importKey('raw', cEnc.encode(String(pw).normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt: cEnc.encode((SITE_ID.signin || location.hostname + ' sign-in:') + String(name).trim().toLowerCase()), iterations: C_ITER}, base, 256);
  return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
}
// what a password goes to the server as: px, and the password itself too while the account's hash is the first version (ME.pv, from the server)
async function pwSend(pw, name){ const o = {px: await pwX(pw, name || (ME && ME.username))}; if (!ME || ME.pv !== 2) o.password = pw; return o; }
const REC_ABC = 'abcdefghijkmnpqrstuvwxyz23456789';   // (32 characters, none that look alike: no l, o, 0 or 1; 25 of them are 125 bits)
const cRecNew = () => { const r = cRnd(25); let s = ''; for (let i = 0; i < 25; i++) s += REC_ABC[r[i] & 31] + (i % 5 === 4 && i < 24 ? '-' : ''); return s; };
const cRecKey = async rec => crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', cEnc.encode(String(rec).toLowerCase().replace(/[^a-z0-9]/g, ''))), 'AES-GCM', false, ['encrypt', 'decrypt']);
async function cSeal(key, bytes, aad){ const iv = cRnd(12); return 'v1.' + cB64(iv) + '.' + cB64(await crypto.subtle.encrypt({name: 'AES-GCM', iv, additionalData: cEnc.encode(aad)}, key, bytes)); }
async function cOpen(key, s, aad){ const [v, iv, ct] = String(s).split('.'); if (v !== 'v1' || !iv || !ct) throw new Error('bad'); return new Uint8Array(await crypto.subtle.decrypt({name: 'AES-GCM', iv: cUn(iv), additionalData: cEnc.encode(aad)}, key, cUn(ct))); }
// the copy of the key kept on this device: usable, not readable (a non-extractable key in indexeddb), forgotten at log out
const cIdb = () => new Promise((res, rej) => { const r = indexedDB.open('lebs.keys', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const cIdbDo = (mode, f) => cIdb().then(db => new Promise((res, rej) => { const t = db.transaction('k', mode), q = f(t.objectStore('k')); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }));
const cKeep = (name, key) => cIdbDo('readwrite', st => st.put(key, name)).catch(() => {});
const cLoad = name => cIdbDo('readonly', st => st.get(name)).catch(() => null);
const cForget = name => cIdbDo('readwrite', st => st.delete(name)).catch(() => {});
async function cryUse(raw){   // this device takes the key (kept, never shown again)
  CRY.key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']); CRY.st = 'open'; CRY.fit = ME && ME.dk ? ME.dk.recx || '' : '';
  if (ME) cKeep(ME.username, CRY.key);
}
// the recovery key's two copies: the data key locked by the recovery key (rec), and the recovery key locked by the data key (recx: so the profile can show it, on a device that has the key)
async function cRecPair(raw, rec){
  const k = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
  return {rec: await cSeal(await cRecKey(rec), raw, 'rec'), recx: await cSeal(k, cEnc.encode(rec), 'recx')};
}
async function cryMake(pw){   // a new key: locked by the password and by a new recovery key
  const salt = cB64(cRnd(16)), raw = cRnd(32), rec = cRecNew();
  return {raw, rec, dk: {salt, wrapped: await cSeal(await cKek(pw, salt), raw, 'key'), ...(await cRecPair(raw, rec))}};
}
// what a vehicle's four private fields hold now: opened from its locked blob; an account that hasn't locked them yet still has them in the clear
const secOf = x => { if (!x) return {}; if (!x.sec) return {vin: x.vin, title: x.title, reg_expires: x.reg_expires, sold_for: x.sold_for}; const c = SECV.get(x.id); return c && c.s === x.sec ? c.d : {}; };
const secEmpty = d => !d || (!d.vin && !d.title && !d.reg_expires && d.sold_for == null);   // (a locked entry with nothing in it)
const secLocked = x => !!(x && x.sec && !(SECV.get(x.id) && SECV.get(x.id).s === x.sec));   // (there is a locked blob and it hasn't been opened)
// whether a vehicle's private fields (d) are what it already holds, locked, and none of them still in the clear: then nothing needs locking again and sending
const secSame = (d, x) => !!x && !x.vin && !x.title && !x.reg_expires && x.sold_for == null && (x.sec ? !secLocked(x) && ['vin', 'title', 'reg_expires'].every(k => (d[k] || '') === (secOf(x)[k] || '')) && cents(d.sold_for) === cents(secOf(x).sold_for) : secEmpty(d));
async function cryDecryptAll(){
  const list = (S.g && S.g.vehicles) || []; let changed = false;
  for (const x of list) {
    if (!x.sec) { if (SECV.delete(x.id)) changed = true; continue; }
    const c = SECV.get(x.id); if (c && c.s === x.sec) continue;
    if (!CRY.key) continue;
    try { SECV.set(x.id, {s: x.sec, d: JSON.parse(cDec.decode(await cOpen(CRY.key, x.sec, 'veh:' + x.id)))}); changed = true; } catch (e) { SECV.delete(x.id); }
  }
  return changed;
}
async function cryBoot(){   // a page opens: take the key this device kept for the signed in person
  if (!ME) { CRY.key = null; CRY.st = 'none'; SECV.clear(); return; }
  const who = ME.username; let k = await cLoad(who);
  // (a key kept here that doesn't open the account's own copy of its recovery key (recx) is one the account no longer has: replaced on another device, by a start
  // fresh or a sample account's own key once it was handed over. it's forgotten, never used to lock anything the account couldn't open)
  if (k && ME && ME.username === who && ME.dk && ME.dk.recx && !(await cryFits(k, ME.dk.recx))) { cForget(who); k = null; }
  if (!ME || ME.username !== who) { CRY.key = null; CRY.st = 'none'; SECV.clear(); return; }   // (signed out, or someone else, while the key was being fetched)
  CRY.key = k || null; CRY.st = !ME.dk ? 'none' : k ? 'open' : 'locked'; if (k && ME.dk) CRY.fit = ME.dk.recx || '';
  if (view === 'profile' && !sheet.classList.contains('open') && !typingInMain()) render();
  if (await cryDecryptAll()) redrawGarage();
}
const redrawGarage = () => { if ((view === 'garage' || view === 'profile') && !typingInMain() && !sheet.classList.contains('open')) render(); };
// an account that already had vins and the rest in the clear: lock them as soon as the key is here (50 vehicles at a time)
async function cryMigrate(){
  if (!CRY.key || !S.g) return;
  { const blank = S.g.vehicles.filter(x => x.sec && SECV.get(x.id) && SECV.get(x.id).s === x.sec && secEmpty(SECV.get(x.id).d)).slice(0, 50);   // (locked entries that hold nothing, from an earlier version: dropped once this device can open them and see they're empty)
    if (blank.length) { const os = blank.map(x => ({kind: 'vehicle', id: x.id, fields: {sec: null}})); vPushAll(os); for (const o of os) { SECV.delete(o.id); applyLocal(S.g.vehicles, o); } persist(); flushG(); } }   // (queued first: each takes the mark the vehicle has before it)
  const todo = S.g.vehicles.filter(x => !x.sec && (x.vin || x.title || x.reg_expires || x.sold_for != null)).slice(0, 50); if (!todo.length) return;
  for (const x of todo) {
    const d = {vin: x.vin || null, title: x.title || null, reg_expires: x.reg_expires || null, sold_for: x.sold_for == null ? null : x.sold_for};
    const sec = await cSeal(CRY.key, cEnc.encode(JSON.stringify(d)), 'veh:' + x.id), o = {kind: 'vehicle', id: x.id, fields: {sec, vin: null, title: null, reg_expires: null, sold_for: null}};
    vPush(o); applyLocal(S.g.vehicles, o); SECV.set(x.id, {s: sec, d});
  }
  persist(); flushG();
}
// after a log in or sign up (the password is in hand): open the key, or make one
async function cryAfterAuth(pw){
  CRY.key = null; CRY.st = 'none'; SECV.clear();
  if (!ME) return;
  try {
    if (!ME.dk) { await crySetup(pw); return; }   // (no sheet: the recovery key waits in the profile)
    let raw; try { raw = await cOpenPw(pw, ME.dk); }
    catch (e) { await cForget(ME.username); CRY.st = 'lost'; return; }   // (the password was reset since: the profile's "unlock private fields" asks for the recovery key; no sheet)
    await cryUse(raw); await cryDecryptAll(); cryMigrate(); redrawGarage();
    if (!ME.dk.recx) {   // (an account locked before the profile could show the key: a new recovery key, which replaces the one shown once at the time)
      const j = await api('keys', {...(await pwSend(pw)), dk: {salt: ME.dk.salt, wrapped: ME.dk.wrapped, ...(await cRecPair(raw, cRecNew()))}, old: ME.dk.wrapped}).catch(() => null);
      if (j && j.ok) setMe(j.user);
    }
    if (view === 'profile' && !sheet.classList.contains('open') && !typingInMain()) render();   // (the password was reset since: the recovery key opens it)
  } catch (e) {}
}
// makes (or, after a start fresh, remakes) the key and sends its locked copies. 'bad' = wrong password, an object = done
async function crySetup(pw, reset){
  let m; try { m = await cryMake(pw); } catch (e) { toast('couldn’t lock them on this device'); return 'fail'; }
  const tag = reset ? qMark() : undefined;   // (a start fresh gives every vehicle a new sold price mark: this one, on the server and on the copies here)
  const j = await api('keys', {...(await pwSend(pw)), dk: m.dk, old: ME && ME.dk ? ME.dk.wrapped : undefined, reset: !!reset, tag}).catch(() => ({ok: false, error: NO_REACH}));
  if (!j.ok) { if (j.status === 403) return 'bad'; toast(j.error || 'couldn’t save'); return 'fail'; }
  setMe(j.user); await cryUse(m.raw);
  if (reset && S.g) { S.g.vehicles.forEach(x => { x.sec = null; x.vin = x.title = x.reg_expires = x.sold_for = null; x.sold_tag = tag; }); SECV.clear(); persist(); }   // (each car's sold price mark, as the server's)
  await cryDecryptAll(); await cryMigrate(); redrawGarage();
  return {rec: m.rec};
}
async function cryUnlock(pw){
  const dk = ME && ME.dk; if (!dk) return 'fail';
  let raw; try { raw = await cOpenPw(pw, dk); } catch (e) { return 'bad'; }
  await cryUse(raw); await cryDecryptAll(); await cryMigrate(); redrawGarage(); return 'ok';
}
const cryOff = () => { const n = ME && ME.username; CRY.key = null; CRY.st = 'none'; SECV.clear(); return n ? cForget(n) : null; };   // (log out: this device forgets the key)
// the profile's row: only "recovery key", and only on a device that has the key (as simple and quiet as possible; it's for the security-minded).
// a device without the key shows nothing here: the edit sheet's unlock button is where it's needed
// a new account's row has the red dot ("set password"'s, and the profile tab's) until its key has been copied or shown: rec_new, account-wide
// an account with no key yet (it hasn't typed its password since the private fields began to be locked): the editor saves those four as they are, and never
// asks for anything. instead the profile's tab and its password row carry the site red's dot until the password is changed, which makes the key (pwSheet)
const keyMissing = () => !!(ME && !ME.dk) && !pwFresh();
// whether a key opens the account's own copy of its recovery key: the same check a page makes of the key it holds whenever the account's key changes (cryRefit)
const cryFits = (k, recx) => cOpen(k, recx, 'recx').then(() => true, () => false);
function cryRefit(){ if (!ME || !ME.dk || !ME.dk.recx || !CRY.key || CRY.fit === ME.dk.recx) return; const who = ME.username, k = CRY.key, r = ME.dk.recx;
  return cryFits(k, r).then(ok => { if (!ME || ME.username !== who || CRY.key !== k) return; if (ok) { CRY.fit = r; return; } CRY.key = null; CRY.st = 'locked'; SECV.clear(); cForget(who); redrawGarage(); }); }
// a sample account (one the admin made to hand over), signed in with a sign-in link that can still set its password, with nothing locked yet: the password set now
// makes it a key of its own and a new recovery key (pwSheet), so whoever it was handed to never needs the admin's. the server checks the same as it saves the password
const freshKeyOk = () => !!(ME && ME.dk && ME.sample && pwFresh() && S.g && S.g.user === ME.username && Array.isArray(S.g.vehicles) && S.g.vehicles.every(x => !x.sec) && !vOps().some(o => o.fields && o.fields.sec));
const recNew = () => !!(ME && ME.rec_new && ME.dk && ME.dk.recx && CRY.st === 'open');
const cryRowHTML = () => ME && ME.dk && ME.dk.recx && CRY.st === 'open' ? `<div class="row"><button class="rowbtn" data-act="reckey">recovery key${ME.rec_new ? '<i class="rdot" aria-label="not saved yet"></i>' : ''}</button></div>` : '';
function recSeen(){ if (!ME || !ME.rec_new) return; ME.rec_new = false; persist(); render(); api('profile', {rec_seen: true}).catch(() => {}); }
async function cryRecShow(){
  if (CRY.st === 'lost') return cryRecoverSheet();
  if (CRY.st !== 'open') return crySheet('unlock');
  let rec; try { rec = cDec.decode(await cOpen(CRY.key, ME.dk.recx, 'recx')); } catch (e) { toast('couldn’t open it'); return; }
  cryRecSheet(rec);
}
function crySheet(mode, then){   // (then: what to do once it's open, in place of drawing the page again)
  if (mode === 'add' && freshKeyOk()) return pwSheet(then || null);   // (a sample account just handed over: its password, set now, makes its key, and then the details open)
  // ('add': nothing of this car's is locked, but the device has no key yet (signed in with a link), so the new ones can't be locked until the password is typed)
  const lock = mode === 'lock', add = mode === 'add';
  openSheet(`<div class="sheet-h">${lock ? 'lock your private fields' : add ? 'add private fields' : 'unlock your private fields'}</div>
    <p class="hint asktxt">${lock ? 'your vin, title numbers, registration dates and private sold prices get locked in your browser with your password, so ' + SITE_ID.name + ' only ever holds scrambled text for them. type your password to turn it on.' : add ? 'your vin, title numbers, registration dates and private sold prices are locked with your password before they leave this device. type it once here to add them.' : 'your vin, title numbers, registration dates and private sold prices are locked on this device. type your password to open them.'}</p>
    <input id="cp" class="field raw" type="password" placeholder="password" autocomplete="current-password" autocapitalize="none" spellcheck="false">
    <button class="primary" id="ok">${lock ? 'lock them' : add ? 'continue' : 'unlock'}</button>${lock ? '' : '<button class="ghostbtn" id="rk">use my recovery key</button>'}<button class="ghostbtn" id="no">not now</button>`, b => {
    const p = b.querySelector('#cp'), ok = b.querySelector('#ok'); p.focus();
    p.addEventListener('input', () => p.classList.remove('bad'));
    p.addEventListener('keydown', e => { if (e.key === 'Enter') ok.click(); });
    b.querySelector('#no').onclick = closeSheet;
    if (!lock) b.querySelector('#rk').onclick = () => cryRecoverSheet(undefined, then);
    ok.onclick = async () => {
      if (!p.value) { p.classList.add('bad'); p.focus(); return; }   // (an empty box gets the red outline, no message)
      ok.disabled = true; const r = await (lock ? crySetup(p.value) : cryUnlock(p.value)); ok.disabled = false;
      if (r === 'bad') { p.classList.add('bad'); p.focus(); return; }
      if (r === 'fail') return;
      closeSheet(); if (then) then(); else if (view === 'profile' || view === 'garage') render();   // (the garage: the card's locked row turns back into the vin and the rest)
    };
  });
}
// the recovery key (from the profile): the only way back in to the four fields if the password is forgotten or reset
function cryRecSheet(rec){
  openSheet(`<div class="sheet-h">your recovery key</div>
    <div class="pwwrap"><input id="sv" class="field raw mono secretv" type="password" readonly value="${esc(rec)}" aria-label="your recovery key" autocomplete="off"><button type="button" class="pweye" aria-label="show your recovery key">${EYE_SVG(false)}</button></div>
    <p class="hint asktxt">save this somewhere safe, like a password manager. if you ever forget your password, or it gets reset, this key is the only way to get your vin, title numbers, registration dates and private sold prices back. ${SITE_ID.name} can’t read it. you can see it here any time, on a device where your private fields are unlocked.</p>
    <button class="primary cpbtn" id="scopy">${cpBtn('copy')}</button><button class="ghostbtn" id="sdone">done</button>`, b => {
    // (the key opens hidden, as dots, for a screen someone else can see: the password box's own eye shows and hides it. copy works either way)
    const v = b.querySelector('#sv'), eye = b.querySelector('.pweye'); v.onfocus = () => v.select();
    eye.onclick = () => { const show = v.type === 'password'; if (show) recSeen(); v.type = show ? 'text' : 'password'; eye.innerHTML = EYE_SVG(show); eye.setAttribute('aria-label', show ? 'hide your recovery key' : 'show your recovery key'); };
    b.querySelector('#scopy').onclick = () => copyText(rec).then(() => { cpSay(b.querySelector('#scopy'), 'copy'); recSeen(); }, () => { recSeen(); if (v.type === 'password') b.querySelector('.pweye').click(); v.focus(); v.select(); toast('select it and copy'); });
    b.querySelector('#sdone').onclick = closeSheet;
  });
}
// the password was reset (or the key lost on every device): the recovery key opens it again and locks it with the password now in use; or start fresh, which clears just those four fields
function cryRecoverSheet(pw0, then){   // (then: what to do once it's open, as crySheet's)
  openSheet(`<div class="sheet-h">use your recovery key</div>
    <p class="hint asktxt">your password was changed since your private fields were locked, so they need your recovery key to open.</p>
    <input id="rk" class="field raw mono" placeholder="recovery key" autocomplete="off" autocapitalize="none" spellcheck="false">
    ${pw0 ? '' : '<input id="cp" class="field raw" type="password" placeholder="password" autocomplete="current-password" autocapitalize="none" spellcheck="false">'}
    <button class="primary" id="ok">open them</button><button class="ghostbtn" id="fresh">i don’t have it: start fresh</button><button class="ghostbtn" id="no">not now</button>`, b => {
    const rk = b.querySelector('#rk'), cp = b.querySelector('#cp'), ok = b.querySelector('#ok'); rk.focus();
    [rk, cp].forEach(e => e && e.addEventListener('input', () => e.classList.remove('bad')));
    b.querySelector('#no').onclick = closeSheet;
    const pwv = () => pw0 || (cp && cp.value);
    ok.onclick = async () => {
      const pw = pwv(); rk.classList.toggle('bad', !rk.value.trim()); if (cp) cp.classList.toggle('bad', !pw); if (!rk.value.trim()) { rk.focus(); return; } if (!pw) { cp.focus(); return; }
      ok.disabled = true;
      try {
        let raw; try { raw = await cOpen(await cRecKey(rk.value), ME.dk.rec, 'rec'); } catch (e) { rk.classList.add('bad'); rk.focus(); return; }
        const salt = cB64(cRnd(16)), wrapped = await cSeal(await cKek(pw, salt), raw, 'key');
        const j = await api('keys', {...(await pwSend(pw)), dk: {salt, wrapped, rec: ME.dk.rec, recx: ME.dk.recx}, old: ME.dk.wrapped}).catch(() => ({ok: false, error: NO_REACH}));
        if (!j.ok) { if (j.status === 403 && cp) { cp.classList.add('bad'); cp.focus(); } else toast(j.error || 'couldn’t save'); return; }
        setMe(j.user); await cryUse(raw); await cryDecryptAll(); await cryMigrate(); closeSheet(); redrawGarage(); if (view === 'profile') render(); if (then) then();
      } finally { ok.disabled = false; }
    };
    b.querySelector('#fresh').onclick = async () => {
      const pw = pwv(); if (cp) cp.classList.toggle('bad', !pw); if (!pw) { cp.focus(); return; }
      if (!(await askSheet({title: 'start fresh?', text: 'this clears your vins, title numbers, registration dates and private sold prices, which can’t be opened without the recovery key. the rest of your garage stays, public sold prices too. you’ll get a new recovery key.', yes: 'clear them and start fresh', danger: true}))) return;
      const r = await crySetup(pw, true);
      if (r === 'bad') { cp.classList.add('bad'); cp.focus(); return; }   // (the outline says it)
      if (r && r.rec) { closeSheet(); if (view === 'profile') render(); }   // (the new recovery key is in the profile)
    };
  });
}
