/* TV / 10-foot mode. On a wide screen (1600px and up) or with ?tv=1: html gets class nx-tv and --nx-s (1 at 1600px, up to 1.6 at 3840px),
   which tv.css uses to grow the overlay text, padding and tap targets; the panels keep a 5% safe margin; the mouse cursor hides after 5 s without movement.
   Phones and tablets under 1600px without ?tv=1 are untouched (no class, no variable). No libraries, no network, nothing stored. */
(function (root) {
  'use strict';
  var IDLE_MS = 5000;
  function scale(w) { return w <= 1600 ? 1 : Math.min(1.6, 1 + (w - 1600) / 2240 * 0.6); }
  function decide(w, search) { var forced = /[?&]tv=1(&|$)/.test(search || ''); return { on: forced || w >= 1600, s: Math.round(scale(w) * 1000) / 1000 }; }
  function mount(doc, win) {
    var el = doc.documentElement, timer = 0;
    function idle() { if (el.classList.contains('nx-tv')) { el.classList.add('nx-idle'); } }
    function wake() { el.classList.remove('nx-idle'); if (timer) { win.clearTimeout(timer); } timer = el.classList.contains('nx-tv') ? win.setTimeout(idle, IDLE_MS) : 0; }
    function apply() {
      var d = decide(win.innerWidth, win.location.search);
      el.classList.toggle('nx-tv', d.on);
      if (d.on) { el.style.setProperty('--nx-s', String(d.s)); } else { el.style.removeProperty('--nx-s'); el.classList.remove('nx-idle'); }
      wake();
    }
    apply();
    win.addEventListener('resize', apply);
    ['mousemove', 'mousedown', 'pointerdown', 'wheel', 'keydown', 'touchstart'].forEach(function (n) { doc.addEventListener(n, wake, { passive: true }); });
    return { apply: apply };
  }
  var api = { decide: decide, scale: scale, mount: mount, IDLE_MS: IDLE_MS };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; } else { root.NextTV = api; if (root.document) { mount(root.document, root); } }
})(typeof window !== 'undefined' ? window : this);
