/* Fullscreen toggle for the new screen. Uses the browser Fullscreen API (standard and webkit names).
   Where the browser has no Fullscreen API for pages (iPhone Safari), the button stays hidden: it never shows a button that cannot work. */
(function (root) {
  'use strict';
  var ON = 'ملء الشاشة', OFF = 'خروج من ملء الشاشة';
  function el(doc) { return doc.fullscreenElement || doc.webkitFullscreenElement || null; }
  function supported(doc) {
    var de = doc.documentElement;
    if (!de) { return false; }
    var can = typeof de.requestFullscreen === 'function' || typeof de.webkitRequestFullscreen === 'function';
    if (!can) { return false; }
    if (doc.fullscreenEnabled === false || doc.webkitFullscreenEnabled === false) { return false; }
    return true;
  }
  function isFs(doc) { return !!el(doc); }
  function label(doc) { return isFs(doc) ? OFF : ON; }
  function swallow(p) { if (p && typeof p.catch === 'function') { p.catch(function () { /* the browser said no: stay as we are */ }); } }
  function toggle(doc) {
    if (!supported(doc)) { return false; }
    try {
      if (isFs(doc)) { var ex = doc.exitFullscreen || doc.webkitExitFullscreen; if (ex) { swallow(ex.call(doc)); } }
      else { var de = doc.documentElement, rq = de.requestFullscreen || de.webkitRequestFullscreen; swallow(rq.call(de)); }
    } catch (e) { return false; }
    return true;
  }
  function mount(btn, doc, win) {
    if (!btn) { return false; }
    if (!supported(doc)) { btn.hidden = true; return false; }
    function paint() { btn.textContent = label(doc); btn.setAttribute('aria-pressed', isFs(doc) ? 'true' : 'false'); btn.classList.toggle('on', isFs(doc)); }
    btn.hidden = false; paint();
    btn.addEventListener('click', function () { toggle(doc); });
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (n) { doc.addEventListener(n, function () { paint(); if (win && win.dispatchEvent && typeof win.Event === 'function') { setTimeout(function () { win.dispatchEvent(new win.Event('resize')); }, 120); } }); });
    return true;
  }
  var api = { supported: supported, isFs: isFs, label: label, toggle: toggle, mount: mount, ON: ON, OFF: OFF };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; } else { root.NextFullscreen = api; }
})(typeof self !== 'undefined' ? self : this);
