window.__appOK = 1;
// what's typed into a free-text box (a vehicle's name, an item, engine, transmission, a dealer's own row), as it's saved: lowercased, unless site.json
// says "lowercase": false (a copy that keeps capitals). color names, usernames and searches stay lowercase either way: they're matched against lists
const lc = t => SITE_ID.lowercase ? String(t).toLowerCase() : String(t);
// a lookup table that holds its own entries and nothing else. a plain {} also answers to the names every object carries ("constructor", "__proto__", "toString"), so a
// vehicle named "constructor ..." or a state typed as one found javascript's own value where a table was asked. every table looked up by something a person typed
// (a make, a state, a plate's look, a color's name, a csv's heading, an id) is one of these
function dict(o){ return Object.assign(Object.create(null), o); }
const KEY = 'lebs.v2';   // (this device's saved copy, in the browser's storage)
// a username subdomain (site.json's "subdomains"): this page is that garage alone (HOST_USER, its username; '' anywhere else). the server answers only valid
// ones with this page. SUB_HOME: the site's own address, from site.json, where everything else is
const SUB_HOME = SITE_ID.subdomains ? 'https://' + SITE_ID.subdomains.base : '';
const HOST_USER = (() => { const s = SITE_ID.subdomains, h = String(location.hostname || '').toLowerCase(); if (!s || !h.endsWith('.' + s.base)) return ''; const l = h.slice(0, -s.base.length - 1); return /^[a-z0-9]{1,20}$/.test(l) ? l : ''; })();
const MON = ['january','february','march','april','may','june','july','august','september','october','november','december'];

const $ = s => document.querySelector(s);
const main = $('#main'), sheet = $('#sheet'), sheetBody = $('#sheetBody'), scrim = $('#scrim');
const pad = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const todayISO = () => iso(new Date());
const fromISO = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt$0 = c => '$' + Math.round(c / 100).toLocaleString('en-US');
const short = k => { const d = fromISO(k); return MON[d.getMonth()].slice(0, 3) + ' ' + d.getDate(); };
const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

