// the site's own look on the pages that aren't the app (terms, privacy, not found): the admin's background, shadows and corners,
// as the app has them. first what the app saved on this device (so the page opens in it with no flash), then checked with the site,
// so a first visit is right too. the defaults are the app's own (SITE_DEF in app/js/05x-version-and-names.js): #f6f5f3, shadows off
(function () {
  var h = document.documentElement;
  if (!/Mac|iPhone|iPad|iPod/.test(navigator.platform || '')) h.classList.add('ni');   // (not an apple device: inter, with its own tracking)
  var set = function (s) {
    s = s || {};
    var bg = ['#f8f8f8', '#f4f2ee', '#f6f5f3'].indexOf(s.bg) >= 0 ? s.bg : '#f6f5f3';
    h.classList.toggle('bgwarm', bg === '#f4f2ee'); h.classList.toggle('bgmid', bg === '#f6f5f3'); h.classList.toggle('bgcool', bg === '#f8f8f8');
    h.classList.toggle('noshadow', s.shadows == null ? true : s.shadows === false);
    h.classList.toggle('cg1', s.corners === 'g1'); h.classList.toggle('csq', s.corners === 'square');
  };
  // a look picked in the profile on this device (light or dark, kept under lebs.v2.theme) is these pages' too: every rule written for the device's dark or light
  // setting is made to follow the pick, as the app's own shell does. no pick, and the pages follow the device
  var pick = null; try { var k = localStorage.getItem('lebs.v2.theme'); if (k === 'light' || k === 'dark') pick = k; } catch (e) {}
  if (pick) {
    var done = [], fix = function (t) { return t.replace(/\(prefers-color-scheme:\s*(dark|light)\)/g, function (m, k) { return k === pick ? '(min-width: 0px)' : '(min-width: 99999px)'; }); };
    var walk = function (l) { for (var i = 0; i < l.length; i++) { var r = l[i]; if (r.media && /prefers-color-scheme/.test(r.media.mediaText) && done.indexOf(r) < 0) { done.push(r); r.media.mediaText = fix(r.media.mediaText); } if (r.cssRules) walk(r.cssRules); } };
    var all = function () { for (var i = 0; i < document.styleSheets.length; i++) { try { walk(document.styleSheets[i].cssRules); } catch (e) {} }
      document.querySelectorAll('meta[name=theme-color][media]').forEach(function (m) { if (/prefers-color-scheme/.test(m.media)) m.media = fix(m.media); }); };
    h.style.colorScheme = pick; all(); document.addEventListener('DOMContentLoaded', all);
  }
  var saved = {};
  try { var st = JSON.parse(localStorage.getItem('lebs.v2') || 'null'); if (st && st.meta && st.meta.site) saved = st.meta.site; } catch (e) {}
  set(saved);
  fetch('/api/me', { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (j) { if (j && j.site) set(j.site); }).catch(function () {});
})();
