/* ---------- search box: the "username" placeholder types out a name now and then ---------- */
// after 5s with nothing going on, "username" deletes letter by letter, a name types in and stays 3s, then it deletes and
// "username" types back. the names it types are PH_NAMES
const PH_NAMES = ['dude'];
let phIdx = 0, phBusy = false, phStamp = Date.now();
const PH_BASE = 'username', PH_DEL = 55, PH_TYPE = 95, PH_HOLD = 3000, PH_IDLE = 5000;
const phDoor = () => { const f = document.getElementById('sf'); return !!(f && f.dataset.pw === '1'); };   // the easter-egg door is open: it only ever says 'password'
const phInput = () => { const i = document.getElementById('sq'); return i && view === 'search' && !i.value && !phDoor() ? i : null; };
function phSet(t){ const i = document.getElementById('sq'); if (i) i.placeholder = t; }
function phStep(steps, done){   // run [text, delay] steps one after another, stopping if the box is gone or someone typed
  const go = k => {
    if (k >= steps.length) return done();
    if (!phInput()) { if (!phDoor()) phSet(PH_BASE); phBusy = false; return; }
    phSet(steps[k][0]); setTimeout(() => go(k + 1), steps[k][1]);
  };
  go(0);
}
function phRun(){
  if (phBusy || !phInput() || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  phBusy = true;
  const name = PH_NAMES[phIdx++ % PH_NAMES.length], steps = [];
  for (let n = PH_BASE.length - 1; n >= 0; n--) steps.push([PH_BASE.slice(0, n), PH_DEL]);
  for (let n = 1; n <= name.length; n++) steps.push([name.slice(0, n), n === name.length ? PH_HOLD : PH_TYPE]);
  for (let n = name.length - 1; n >= 0; n--) steps.push([name.slice(0, n), PH_DEL]);
  for (let n = 1; n <= PH_BASE.length; n++) steps.push([PH_BASE.slice(0, n), PH_TYPE]);
  phStep(steps, () => { phBusy = false; phStamp = Date.now(); });
}
// anything the person does resets the 5s; a quiet search page starts the next round
['pointerdown', 'keydown', 'input', 'wheel', 'touchstart'].forEach(t => addEventListener(t, () => { phStamp = Date.now(); }, {capture: true, passive: true}));
setInterval(() => { if (!phBusy && Date.now() - phStamp >= PH_IDLE && phInput()) phRun(); else if (!phInput() && !phBusy) phStamp = Date.now(); }, 250);   // (off the search page, or something typed: the 5s starts over)

