// a page left open (a tab, an app on the home screen) keeps running the copy it opened with, for days if it's never reloaded, and an older copy can
// show, or save, what a newer one has changed (a dealer's paint drawn in the list's color for its name, then saved that way). so when the page comes back into view,
// it asks for sw.js's tag (a few hundred bytes, changed with every release, as CACHE is); a different one means a newer copy is out, and the page reloads, but only
// while nothing is being typed or edited (no sheet, no car or item open in the editor, no box with the cursor), and the easter egg isn't up (a site's own extra may
// be holding it: eggHeld): otherwise it waits for the next time it comes back
let freshTag = null;
const freshAsk = () => fetch('/sw.js', {method: 'HEAD', cache: 'no-store'}).then(r => r.ok ? r.headers.get('etag') : null).catch(() => null);
const freshBusy = () => sheet.classList.contains('open') || !!VED || !!IED || !!houseKeep || !!(document.activeElement && document.activeElement.matches('input, textarea, select, [contenteditable]'));
freshAsk().then(t => { freshTag = t; });
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || !freshTag) return;
  const t = await freshAsk(); if (t && t !== freshTag && !freshBusy()) location.reload();
});
