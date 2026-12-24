/* ---------- desktop dropdowns + calendars ----------
   phones keep their own pickers (the iphone wheel and date picker are great). on a computer with a mouse, the plain
   <select> and date fields are swapped for our own list and calendar so they look the same on mac and windows.
   the real field stays in the page, hidden, and still holds the value; picking sets it and fires 'change' like before,
   so nothing else had to change. keyboard: arrows, enter, esc, home/end, typing a name jumps to it; page up/down for months. */
const DESK = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
let dPop = null;   // the open list or calendar: {el, owner, close}
function dClose(){ if (dPop) { const p = dPop; dPop = null; p.close(); } }
function dPlace(pop, btn){
  // (a list hangs from its row's grey box too, as a calendar does: its right edge on the box's, 6px under it)
  // (a calendar hangs from its row's box, the grey rectangle, when its date is in one: its edge on the box's edge, not the date's own, 14px in)
  const r = (btn._at || btn.closest('.pdate') || btn).getBoundingClientRect(), vh = innerHeight, w = +pop.dataset.w, cap = +(pop.dataset.cap || 9999);
  // (from a row's grey box a calendar stays inside the card: its right edge on the box's, or, where that would put it past the card's inside edge (a box
  // in the left half, as a sold date's), its left edge on the box's left)
  const box = pop.classList.contains('dcal') && !btn._at && btn.closest('.pdate'), inn = box && box.closest('.vedit, .vbody, .sheet, .card'), il = inn ? inn.getBoundingClientRect().left : -1e9;
  pop.style.width = w + 'px'; pop.style.left = Math.max(8, Math.min(box && r.right - w < il ? r.left : r.right - w, innerWidth - w - 8)) + 'px';
  const h = pop.offsetHeight, below = vh - r.bottom - 8, above = r.top - 8;
  // (a list or calendar that opens over its button comes in from just below its own place, the way one under its button comes in from just above: it always moves away from the button)
  // (set with no transition: the list's height was just read, so its first look is already drawn, and a change then would slide from the old start instead of beginning at the new one)
  const up = () => { const on = parseFloat(pop.style.top) < r.top; if (pop.classList.contains('up') === on) return; pop.style.transition = 'none'; pop.classList.toggle('up', on); pop.offsetWidth; pop.style.transition = ''; };
  if (pop.classList.contains('dcal')) {   // a calendar is never cut short (it doesn't scroll: "today" and "clear" were left outside it on a phone). where it fits neither under nor over its row, it slides up over the row, kept below the notch
    pop.style.maxHeight = 'none'; const t0 = 8 + inlSafe();
    pop.style.top = (h + 6 <= below ? r.bottom + 6 : h + 6 <= above ? r.top - 6 - h : Math.max(t0, Math.min(below >= above ? r.bottom + 6 : r.top - 6 - h, vh - 8 - h))) + 'px';
    if (parseFloat(pop.style.top) < t0) pop.style.top = t0 + 'px'; up(); return;
  }
  if (Math.min(h, cap) <= below || below >= above) { pop.style.maxHeight = Math.min(cap, Math.max(160, below - 6)) + 'px'; pop.style.top = (r.bottom + 6) + 'px'; }
  else { const mh = Math.min(cap, Math.max(160, above - 6)); pop.style.maxHeight = mh + 'px'; pop.style.top = Math.max(8, r.top - 6 - Math.min(h, mh)) + 'px'; }
  up();
}
function dOpen(btn, pop, onKey){
  dClose();
  document.body.appendChild(pop); dPlace(pop, btn); btn.setAttribute('aria-expanded', 'true'); btn.classList.add('open');
  requestAnimationFrame(() => pop.classList.add('in'));
  // (_at: something else the list or calendar hangs under and belongs to, when its own button isn't showing, as a row in a car's editor; _shut: told when it closes)
  // (a finger pressing something else: the list or calendar goes once the press has been given to what was pressed, not as the finger lands. closing as it
  // landed drew the page again under the finger (a row back in its box's place), and an iphone then takes the tap for a look and gives no press: it took two)
  let late = null;
  const outside = e => { if (pop.contains(e.target) || e.target === pop._tb || e.target === btn || btn.contains(e.target) || (btn._at && btn._at.contains(e.target))) return;
    if (e.pointerType !== 'touch') { dClose(); return; }
    if (late) return;
    const fin = () => { if (!late) return; document.removeEventListener('click', late.c, true); document.removeEventListener('pointerup', late.u, true); document.removeEventListener('pointercancel', fin, true); late = null; if (dPop && dPop.el === pop) dClose(); };
    late = {c: () => setTimeout(fin, 0), u: () => setTimeout(fin, VEH_MS)};
    document.addEventListener('click', late.c, true); document.addEventListener('pointerup', late.u, true); document.addEventListener('pointercancel', fin, true); };
  const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); dClose(); btn.focus(); } else if (onKey) onKey(e); };
  const away = () => dClose();
  document.addEventListener('pointerdown', outside, true); document.addEventListener('keydown', key, true);
  const scrolled = e => { if (!pop.contains(e.target)) dClose(); };   // (anything scrolling under it, a car's card being edited too: it would be left behind)
  sheet.addEventListener('scroll', away); addEventListener('resize', away); document.addEventListener('scroll', scrolled, true);
  dPop = {el: pop, owner: btn, close(){
    document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', key, true);
    sheet.removeEventListener('scroll', away); removeEventListener('resize', away); document.removeEventListener('scroll', scrolled, true);
    btn.setAttribute('aria-expanded', 'false'); btn.classList.remove('open'); pop.remove(); if (pop._off) pop._off(); if (btn._shut) btn._shut();
  }};
}
function deskControls(root){
  // dropdowns: a computer with a mouse gets the site's own list; a phone keeps its own wheel. dates: the site's calendar everywhere, phones too (being tried on phones: they had the phone's own date picker)
  if (DESK()) root.querySelectorAll('select:not(.dkeep)').forEach(dSelect);
  root.querySelectorAll('input[type=date]').forEach(dDate);
  // clicking the words on the left of a row (its label) would open the browser's own hidden picker: the site's opens instead
  root.querySelectorAll('.dhide').forEach(h => {
    const l = h.closest('label'), b = h.nextElementSibling;
    if (!l || !b || !b.classList.contains('dbtn') || l.dataset.dl) return;
    l.dataset.dl = '1';
    l.addEventListener('click', e => { if (b.contains(e.target) || e.target.classList.contains('dtype')) return; e.preventDefault(); b.click(); });   // (.dtype: the box a date is typed in, in the row while its calendar is up)
  });
}

// --- dropdown ---
function dSelect(sel){
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'dbtn'; btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false');
  sel.classList.add('dhide'); sel.tabIndex = -1; sel.after(btn);
  const opts = () => [...sel.options].filter(o => !o.disabled);
  const show = () => { const o = sel.options[sel.selectedIndex]; const real = o && !o.disabled && o.value !== ''; btn.textContent = real ? o.text : (o ? o.text : 'pick one'); btn.classList.toggle('ph', !real); };
  const pick = o => { if (sel.value !== o.value) { sel.value = o.value; sel.dispatchEvent(new Event('change', {bubbles: true})); } show(); };
  show(); sel._show = show;   // (_show: its words again, for a list whose choices are made again while it's on the page)
  let buf = '', bufT = 0;
  // (two letters that are a choice's code, as a state's "tx", go to it first; otherwise the first name starting with what's typed, spaces left out, so "newy" is new york)
  const typeJump = (k, list) => { clearTimeout(bufT); buf += k.toLowerCase(); bufT = setTimeout(() => buf = '', 700); const sq = t => t.toLowerCase().replace(/\s+/g, '');
    const ab = buf.length === 2 ? list.findIndex(o => o.dataset.ab === buf) : -1; return ab >= 0 ? ab : list.findIndex(o => sq(o.text).startsWith(buf)); };
  const open = () => {
    const list = opts(), pop = document.createElement('div');
    pop.className = 'dpop dlist'; pop.setAttribute('role', 'listbox'); pop.dataset.w = 240; pop.dataset.cap = 320;   // a compact list under the value
    // (an <optgroup> is a section: its name over its first choice, as a heading that can't be picked: canada in the state list)
    pop.innerHTML = list.map((o, i) => { const gp = o.parentElement && o.parentElement.tagName === 'OPTGROUP' ? o.parentElement : null, first = gp && list[i - 1] && list[i - 1].parentElement === gp ? null : gp;
      return `${first ? `<div class="dgrp" role="presentation">${esc(first.label)}</div>` : ''}<div class="dopt ${o.value === sel.value ? 'sel' : ''}" role="option" aria-selected="${o.value === sel.value}" data-i="${i}">${esc(o.text)}</div>`; }).join('');
    const dopts = () => pop.querySelectorAll('.dopt');
    let act = Math.max(0, list.findIndex(o => o.value === sel.value));
    const mark = (i, scroll) => { act = Math.max(0, Math.min(list.length - 1, i)); pop.querySelectorAll('.dopt').forEach((d, j) => d.classList.toggle('act', j === act)); if (scroll) { const d = dopts()[act]; if (d) d.scrollIntoView({block: 'nearest'}); } };
    pop.addEventListener('pointermove', e => { const d = e.target.closest('.dopt'); if (d) mark(+d.dataset.i); });
    pop.addEventListener('click', e => { const d = e.target.closest('.dopt'); if (d) { pick(list[+d.dataset.i]); dClose(); btn.focus(); } });
    dOpen(btn, pop, e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); mark(act + (e.key === 'ArrowDown' ? 1 : -1), true); }
      else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); mark(e.key === 'Home' ? 0 : list.length - 1, true); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(list[act]); dClose(); btn.focus(); }
      else if (e.key === 'Tab') dClose();
      else if (e.key.length === 1 && /\S/.test(e.key)) { const i = typeJump(e.key, list); if (i >= 0) mark(i, true); }
    });
    mark(act); const cur = dopts()[act]; if (cur) pop.scrollTop = cur.offsetTop - pop.clientHeight / 2 + cur.offsetHeight / 2;   // open with your pick in the middle
  };
  btn.addEventListener('click', () => dPop && dPop.owner === btn ? dClose() : open());
  btn.addEventListener('keydown', e => {
    if (e.defaultPrevented || (dPop && dPop.owner === btn)) return;   // the open list already handled this key
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
    else if (e.key.length === 1 && /\S/.test(e.key)) { const list = opts(), i = typeJump(e.key, list); if (i >= 0) pick(list[i]); }   // like the real one: type to choose without opening
  });
}

// --- calendar ---
const DMON = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const dFmt = iso => { const [y, m, d] = iso.split('-').map(Number); return `${DMON[m - 1].slice(0, 3)} ${d}, ${y}`; };
// a date pasted in (with the calendar up): 10/19/2022, 10/19/22, 2022-10-19, oct 19, 2022 or october 19 2022. back as yyyy-mm-dd, or ''
function dParse(t){
  t = String(t || '').trim().toLowerCase().replace(/(\d)(?:st|nd|rd|th)(?=,? )/, '$1'); let y, m, d, x;   // ("1st", "22nd": the letters after a number only. taken off anywhere, "august 1st 2024" lost august's own "st" and wasn't read)
  if ((x = t.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4}|\d{2})$/))) { m = +x[1]; d = +x[2]; y = +x[3]; if (y < 100) y += y > 50 ? 1900 : 2000; }
  else if ((x = t.match(/^(\d{4})[\/.\-](\d{1,2})[\/.\-](\d{1,2})$/))) { y = +x[1]; m = +x[2]; d = +x[3]; }
  else if ((x = t.match(/^([a-z]{3,9})\.? (\d{1,2}),? (\d{4})$/))) { m = DMON.findIndex(n => n.startsWith(x[1].slice(0, 3))) + 1; d = +x[2]; y = +x[3]; }
  else return '';
  const dt = new Date(y, m - 1, d);
  return m >= 1 && dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d ? dIso(y, m - 1, d) : '';
}
const dIso = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
function dDate(inp){
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'dbtn'; btn.setAttribute('aria-haspopup', 'dialog'); btn.setAttribute('aria-expanded', 'false');
  inp.classList.add('dhide'); inp.tabIndex = -1; inp.after(btn);
  const show = () => { const v = ISO_RE.test(inp.value) ? inp.value : ''; btn.textContent = v ? dFmt(v) : (inp.dataset.ph || 'pick a date'); btn.classList.toggle('ph', !v); };
  const set = v => { if (inp.value !== v) { inp.value = v; inp.dispatchEvent(new Event('input', {bubbles: true})); inp.dispatchEvent(new Event('change', {bubbles: true})); } show(); };
  show(); inp.addEventListener('input', show);   // (a date filled in by code shows up too)
  const ok = iso => (!inp.min || iso >= inp.min) && (!inp.max || iso <= inp.max);
  const mOk = (yy, mm) => ok(dIso(yy, mm, 1)) || ok(dIso(yy, mm, new Date(yy, mm + 1, 0).getDate())) || (inp.min && inp.max && dIso(yy, mm, 1) < inp.min && dIso(yy, mm, 28) > inp.max);   // any day of that month allowed
  const yOk = yy => (!inp.min || yy >= +inp.min.slice(0, 4)) && (!inp.max || yy <= +inp.max.slice(0, 4));
  // (inl: a calendar that is always there, under its row, rather than one that opens: data-inline on the field)
  const inl = !!inp.dataset.inline;
  const open = () => {
    const today = todayISO(), cur = ISO_RE.test(inp.value) ? inp.value : (ok(today) ? today : (inp.max || inp.min || today));
    let [y, m, d] = cur.split('-').map(Number); m--;
    let mode = 'day', focus = dIso(y, m, d), yPage = y - (y % 12);
    const pop = document.createElement('div');
    pop.className = inl ? 'dcal dinl' : 'dpop dcal'; if (!inl) { pop.setAttribute('role', 'dialog'); pop.dataset.w = 300; }
    // (in a row's grey box the typing happens in the row itself, where the date reads: the box takes the date's place (the date in it, selected, or "type or paste
    // a date") while the calendar is up, so the calendar is only the calendar. a date field with no such box around it keeps the box over its calendar)
    // (a box over the calendar takes a typed or pasted date: 3/15/24, 2024-03-15, mar 15 2024; a year alone, or a month and a year, turns the calendar to it.
    // enter takes what's typed; one that isn't a date gets the red outline. the calendar below is drawn into its own part, so the box keeps its words and focus)
    const tb = inl ? null : document.createElement('input'), body = inl ? pop : document.createElement('div');
    const row = inl ? null : btn.closest('.pdate'), tbBad = on => (row || tb).classList.toggle('bad', on);
    if (tb) { tb.className = row ? 'pin dtype' : 'field dtype'; tb.type = 'text'; tb.autocomplete = 'off'; tb.spellcheck = false; tb.placeholder = 'type or paste a date'; tb.setAttribute('aria-label', 'type a date'); body.className = 'dbody';
      if (row) { pop.append(body); pop._tb = tb; if (ISO_RE.test(inp.value)) tb.value = dFmt(inp.value); btn.before(tb); btn.classList.add('typing'); pop._off = () => { tb.remove(); btn.classList.remove('typing'); row.classList.remove('bad'); }; }
      else pop.append(tb, body); }
    const fin = () => { if (inl) draw(); else { dClose(); btn.focus(); } };
    const draw = () => {
      const [fy, fm] = focus.split('-').map(Number);
      if (mode === 'day') {
        // always six weeks tall, so the arrows never move. the weeks are filled with the days of the months on either side, in grey (.out): no empty row in a five-week month. pressing one picks it
        const first = new Date(fy, fm - 1, 1).getDay(), cells = [];
        for (let i = 0; i < 42; i++) {
          const dt = new Date(fy, fm - 1, 1 - first + i), iso = dIso(dt.getFullYear(), dt.getMonth(), dt.getDate()), out = dt.getMonth() !== fm - 1;
          cells.push(`<button type="button" class="dday ${out ? 'out' : ''} ${iso === inp.value ? 'sel' : ''} ${iso === today ? 'now' : ''}" data-d="${iso}" ${ok(iso) ? '' : 'disabled'} tabindex="-1">${dt.getDate()}</button>`);
        }
        body.innerHTML = `<div class="dhead"><button type="button" class="dnav" data-n="-1" aria-label="previous month"><i class="chv" aria-hidden="true"></i></button><button type="button" class="dttl" data-mode="month">${DMON[fm - 1]} ${fy}</button><button type="button" class="dnav" data-n="1" aria-label="next month"><i class="chv r" aria-hidden="true"></i></button></div>
          <div class="dwk">${['s', 'm', 't', 'w', 't', 'f', 's'].map(x => `<span>${x}</span>`).join('')}</div><div class="dgrid">${cells.join('')}</div>
          <div class="dfoot">${ok(today) ? '<button type="button" class="dlink" data-today="1">today</button>' : '<span></span>'}${inp.dataset.clear ? '<button type="button" class="dlink" data-clear="1">clear</button>' : ''}</div>`;
      } else if (mode === 'month') {
        body.innerHTML = `<div class="dhead"><button type="button" class="dnav" data-y="-1" aria-label="previous year"><i class="chv" aria-hidden="true"></i></button><button type="button" class="dttl" data-mode="year">${fy}</button><button type="button" class="dnav" data-y="1" aria-label="next year"><i class="chv r" aria-hidden="true"></i></button></div>
          <div class="dmgrid">${DMON.map((mn, i) => `<button type="button" class="dmon ${i === fm - 1 ? 'act' : ''}" data-m="${i}" ${mOk(fy, i) ? '' : 'disabled'}>${mn.slice(0, 3)}</button>`).join('')}</div>`;
      } else {
        body.innerHTML = `<div class="dhead"><button type="button" class="dnav" data-p="-1" aria-label="earlier years"><i class="chv" aria-hidden="true"></i></button><span class="dttl">${yPage} – ${yPage + 11}</span><button type="button" class="dnav" data-p="1" aria-label="later years"><i class="chv r" aria-hidden="true"></i></button></div>
          <div class="dmgrid">${Array.from({length: 12}, (_, i) => yPage + i).map(yy => `<button type="button" class="dmon ${yy === fy ? 'act' : ''}" data-yy="${yy}" ${yOk(yy) ? '' : 'disabled'}>${yy}</button>`).join('')}</div>`;
      }
    };
    const move = (dy, dm, dd) => {
      const [fy, fm, fd] = focus.split('-').map(Number), t = new Date(fy + dy, fm - 1 + dm, 1);
      const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
      const nd = new Date(t.getFullYear(), t.getMonth(), Math.min(fd, last) + dd);
      focus = dIso(nd.getFullYear(), nd.getMonth(), nd.getDate()); draw();
    };
    // (what's typed so far, read as you go: a whole date shows its day in the calendar; a month and a year, or a year alone, turns it there)
    const typed = t => { t = String(t || '').trim().toLowerCase(); let x, iso = dParse(t);
      if (!iso && (x = t.match(/^(\d{1,2})[\/.\-](\d{1,2})$/))) iso = dParse(t + '/' + new Date().getFullYear());   // (a month and day: this year)
      if (iso) return {iso};
      if ((x = t.match(/^(\d{4})$/)) && +x[1] >= 1886) return {y: +x[1], m: +focus.slice(5, 7) - 1};   // (1886: the first car)
      if ((x = t.match(/^(\d{1,2})[\/.\-](\d{4})$/)) && +x[1] >= 1 && +x[1] <= 12) return {y: +x[2], m: +x[1] - 1};
      if ((x = t.match(/^([a-z]{3,9})\.?,? (\d{4})$/))) { const m = DMON.findIndex(n => n.startsWith(x[1].slice(0, 3))); if (m >= 0) return {y: +x[2], m}; }
      return null; };
    if (tb) {
      tb.addEventListener('input', () => { tbBad(false); const r = typed(tb.value); if (!r) return;
        const f = r.iso || dIso(r.y, r.m, 1); if (f.slice(0, 7) !== focus.slice(0, 7) || mode !== 'day') { focus = f; mode = 'day'; draw(); } else focus = f; });
      tb.addEventListener('paste', e => e.stopPropagation(), true);
    }
    pop.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      if (b.dataset.d) { set(b.dataset.d); focus = b.dataset.d; fin(); }
      else if (b.dataset.n) move(0, +b.dataset.n, 0);
      else if (b.dataset.y) move(+b.dataset.y, 0, 0);
      else if (b.dataset.p) { yPage += 12 * +b.dataset.p; draw(); }
      else if (b.dataset.mode) { mode = b.dataset.mode; const fy = +focus.slice(0, 4); yPage = fy - (fy % 12); draw(); }
      else if (b.dataset.m) { focus = dIso(+focus.slice(0, 4), +b.dataset.m, 1); mode = 'day'; draw(); }
      else if (b.dataset.yy) { focus = dIso(+b.dataset.yy, +focus.slice(5, 7) - 1, 1); mode = 'month'; draw(); }
      else if (b.dataset.today) { set(today); focus = today; fin(); }
      else if (b.dataset.clear) { set(''); fin(); }
      if (!inl) dPlace(pop, btn);
    });
    draw();
    if (inl) {   // (the row above shows the date picked; the six-week height is locked once it's on screen, so months and years don't change the card's size)
      btn.classList.add('dstat'); btn.tabIndex = -1; inp.closest('label').after(pop);
      pop._lock = () => { if (mode === 'day' && !pop.style.height && pop.getBoundingClientRect().height) pop.style.height = pop.getBoundingClientRect().height + 'px'; };
      inp.addEventListener('input', () => { if (ISO_RE.test(inp.value)) focus = inp.value; draw(); }); return; }
    // a date pasted while the calendar is up (⌘V): filled in, shown as "oct 19, 2022", and the calendar closes
    const take = t => { const iso = dParse(t); if (!iso || !ok(iso)) return false; set(iso); dClose(); btn.focus(); return true; };
    let pasted = false;
    const onPaste = e => { if (!(dPop && dPop.owner === btn)) return document.removeEventListener('paste', onPaste, true); pasted = true; if (e.target === tb) return; if (take((e.clipboardData || window.clipboardData).getData('text'))) e.preventDefault(); };
    document.addEventListener('paste', onPaste, true);
    dOpen(btn, pop, e => {
      const inTb = tb && document.activeElement === tb;
      if (inTb && e.key === 'Enter') { e.preventDefault(); const r = typed(tb.value);
        if (r && r.iso && ok(r.iso)) { set(r.iso); dClose(); btn.focus(); } else if (tb.value.trim() && !(r && !r.iso)) tbBad(true);   // (a year, or a month and a year, only turns the calendar: no outline)
        else if (ISO_RE.test(inp.value)) { dClose(); btn.focus(); } return; }
      if (inTb && tb.value && e.key !== 'Tab' && !/^(ArrowUp|ArrowDown|PageUp|PageDown)$/.test(e.key)) return;   // (typing in the box: its own keys, left and right move in its words)
      if (inTb && (e.key === ' ' || e.key === 'Backspace' || e.key.length === 1)) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'v') { if (inTb) return;   // (a browser that doesn't send a paste with nothing to type in: read the clipboard)
        pasted = false; setTimeout(() => { if (!pasted && navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then(take).catch(() => {}); }, 60); return;
      }
      if (mode !== 'day') return;
      const k = e.key, step = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7}[k];
      const pickNow = () => { if (ok(focus)) { set(focus); draw(); } };   // arrows move the filled day itself, and the field follows
      if (step) { e.preventDefault(); move(0, 0, step); pickNow(); }
      else if (k === 'PageUp' || k === 'PageDown') { e.preventDefault(); move(0, k === 'PageUp' ? -1 : 1, 0); pickNow(); }
      // (enter or space closes on the day already filled in. with none, nothing happens: it used to fill in the day the calendar opened on, today, without anyone choosing it)
      else if (k === 'Enter' || k === ' ') { e.preventDefault(); if (ISO_RE.test(inp.value)) { dClose(); btn.focus(); } }
      else if (k === 'Tab') dClose();
    });
    pop.style.height = pop.getBoundingClientRect().height + 'px';   // lock to the six-week size, so switching to months or years doesn't move the arrows
    // (the date is selected so typing replaces it, but that selection isn't painted: `.dq` clears its highlight until the box is pressed or a key is typed in it, and a selection made by hand shows as any other)
    if (tb && DESK()) { tb.focus({preventScroll: true}); tb.select(); tb.classList.add('dq'); const dq = () => tb.classList.remove('dq'); tb.addEventListener('pointerdown', dq, {once: true}); tb.addEventListener('keydown', dq, {once: true}); }   // (a computer: the box is ready for typing. a phone: no keyboard until the box is pressed)
  };
  if (inl) { open(); return; }
  btn.addEventListener('click', () => dPop && dPop.owner === btn ? dClose() : open());
  btn.addEventListener('keydown', e => { if (!e.defaultPrevented && !(dPop && dPop.owner === btn) && (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(); } });
}

