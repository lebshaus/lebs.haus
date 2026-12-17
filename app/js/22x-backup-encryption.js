/* ---------- encrypted backups (admin tools → backup → encryption) ---------- */
// the key is made on the admin's own computer by tools/backup/key.js: RSA-3072 and ML-KEM-1024 together (post-quantum; browsers can't make an ML-KEM key yet).
// the private half stays in the file it saves and is never sent anywhere; only the public line it prints is pasted here. the server keeps it aside and seals a short check
// file with it holding a code; tools/backup/decrypt.js opens the check with the saved key and shows the code, and only that code typed here turns the key on
// (src/server/21-backup.js has the file's layout). a key made in the browser before that (RSA alone, LBK1) keeps sealing until a new one replaces it
const bkUn = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
function bkSetup(code){   // (`code`: the admin code, when a key is already set and this one replaces it)
  const apc = view === 'admin' ? 'apc' : '', w = b => code ? {...b, code} : b;
  openSheet(`<div class="sheet-h">encrypted backups</div>
    <p class="hint asktxt">the key is made on your computer, so ${esc(SITE_ID.name)} never sees it. with node 24.7 or newer, run <span class="raw">node tools/backup/key.js</span> from the site’s code: it saves the private key as a file (keep it somewhere safe, like a password manager: only it opens the backups) and prints a public key. paste the public key here.</p>
    <textarea id="kpub" class="field raw wmsg fbm" placeholder="lbk2 …" aria-label="the public key" spellcheck="false" autocapitalize="none" autocomplete="off"></textarea>
    <button class="primary ${apc}" id="knext">next</button>`, b => {
    const t = b.querySelector('#kpub'), nx = b.querySelector('#knext');
    t.addEventListener('input', () => t.classList.remove('bad'));
    nx.onclick = async () => {
      const m = /^\s*lbk2\s+([A-Za-z0-9+/=]+)\s+([A-Za-z0-9+/=]+)\s*$/.exec(t.value);
      if (!m) { t.classList.add('bad'); t.focus(); return; }
      nx.disabled = true;
      const j = await adminDo('admin/backuppub', w({pub: m[1], pq: m[2]}));
      if (!j) { nx.disabled = false; t.classList.add('bad'); return; }
      const name = `${SITE_ID.name.replace(/ /g, '-')}-key-check-${j.kid.slice(0, 8)}.enc`;
      b.innerHTML = `<div class="sheet-h">check your key</div>
        <p class="hint asktxt">download the check file and open it with the key you saved: <span class="raw">node tools/backup/decrypt.js</span> then your key file, then the check file. it shows a code: type it here. nothing is turned on until it matches.</p>
        <button class="secondary ${apc}" id="kdl">download the check file</button>
        <input id="kcode" class="field raw" placeholder="the code" aria-label="the code from the check file" spellcheck="false" autocapitalize="none" autocomplete="off" maxlength="20">
        <button class="primary ${apc}" id="kon">turn on</button>`;
      const c = b.querySelector('#kcode'), on = b.querySelector('#kon');
      c.addEventListener('input', () => c.classList.remove('bad'));
      b.querySelector('#kdl').onclick = () => {
        const a = document.createElement('a'), url = URL.createObjectURL(new Blob([bkUn(j.sample)], {type: 'application/octet-stream'}));
        a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      };
      on.onclick = async () => {
        const v = c.value.trim().toLowerCase(); if (!/^[a-z]{8}$/.test(v)) { c.classList.add('bad'); c.focus(); return; }
        on.disabled = true;
        const k = await adminDo('admin/backuppub', w({confirm: v}));
        if (!k) { on.disabled = false; c.classList.add('bad'); return; }
        closeSheet();
      };
    };
    t.focus();
  });
}
