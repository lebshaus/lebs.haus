/* ---------- the site's settings (the admin's switches that change every page: shadows, the light background) ----------
   'var' on purpose: render() can run before this part of the script does. */
// site-wide shadows switch (admin): off takes every drop shadow away, keeping outlines and rings
function siteShadows(){
  { const c = SITE.corners; document.documentElement.classList.toggle('cg1', c === 'g1'); document.documentElement.classList.toggle('csq', c === 'square'); }   // (the admin's corners: g2 unless set; see g2 in tools/build.js)
  document.documentElement.classList.toggle('noshadow', (SITE.shadows == null ? SITE_DEF.shadows : SITE.shadows) === false); document.documentElement.classList.toggle('bgwarm', siteBg() === '#f4f2ee'); document.documentElement.classList.toggle('bgmid', siteBg() === '#f6f5f3'); document.documentElement.classList.toggle('bgcool', siteBg() === '#f8f8f8'); const m = document.querySelector('meta[name=theme-color][media*=light]'); if (m) m.content = siteBg(); }   // (also the light background: #f6f5f3 unless the admin picked the cooler #f8f8f8 or the earlier warm #f4f2ee)
function siteBg(){ return typeof SITE !== 'undefined' && SITE && ['#f8f8f8', '#f4f2ee', '#f6f5f3'].includes(SITE.bg) ? SITE.bg : SITE_DEF.bg; }   // (none saved yet: the default's, from the first paint)
var SITE = S.meta.site || {};
siteShadows();
function setSite(s){
  SITE = s || {}; S.meta.site = SITE; persist(); siteShadows(); if (view === 'search') baseHouse();
  if (typeof siteExtras === 'function') siteExtras();   // (a site's own extras that follow a setting)
}
