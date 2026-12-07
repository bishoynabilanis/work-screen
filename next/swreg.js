/* Registers next/sw.js (offline shell). Only on https, or on localhost with ?sw=1 so the other browser tests never get a service worker. Failure is silent: the screen works the same without it. */
(function () {
  if (!('serviceWorker' in navigator)) { return; }
  var ok = location.protocol === 'https:' || (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]sw=1(&|$)/.test(location.search));
  if (!ok) { return; }
  try { navigator.serviceWorker.register('sw.js', { scope: './' }).catch(function () { /* no offline shell, nothing else changes */ }); } catch (e) { /* ignore */ }
})();
