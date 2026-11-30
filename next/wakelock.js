/* New screen, "continuous display" button (idea 76). Keeps the screen on while the page is open, only after a tap.
   WakeLock.create({ nav, doc, battery, lowPow }) returns { toggle(), state() }. State words are plain Arabic and honest:
   off, on, unsupported (the browser or an iPhone home-screen app has no screen lock), paused (hidden, battery saver or low battery: it comes back by itself when safe).
   No libraries. The DOM part is mount(buttonEl, noteEl). */
(function (root) {
  'use strict';
  var WORDS = { off: 'العرض المستمر مقفول', on: 'العرض المستمر شغّال', unsupported: 'المتصفح ده مش بيسمح بإبقاء الشاشة منوّرة', paused: 'العرض المستمر واقف مؤقتًا (بطارية ضعيفة أو توفير طاقة)' };
  function create(o) {
    var nav = o.nav, doc = o.doc, want = false, lock = null, st = 'off', LOW = 0.2;
    if (!nav || !nav.wakeLock || typeof nav.wakeLock.request !== 'function') { st = 'unsupported'; }
    function saver() { return (typeof o.lowPow === 'function' && o.lowPow() === true) || (o.battery && o.battery.charging === false && typeof o.battery.level === 'number' && o.battery.level <= LOW); }
    function release() { var l = lock; lock = null; if (l && typeof l.release === 'function') { try { l.release(); } catch (e) { /* already released */ } } }
    function acquire() {
      if (!want || st === 'unsupported' || lock) { return Promise.resolve(); }
      if (saver()) { st = 'paused'; return Promise.resolve(); }
      if (doc && doc.visibilityState === 'hidden') { st = 'paused'; return Promise.resolve(); }
      return nav.wakeLock.request('screen').then(function (l) {
        lock = l; st = 'on';
        if (l && l.addEventListener) { l.addEventListener('release', function () { if (lock === l) { lock = null; if (want) { st = 'paused'; } } }); }
      }, function () { st = want ? 'paused' : 'off'; });
    }
    if (doc && doc.addEventListener) { doc.addEventListener('visibilitychange', function () { if (doc.visibilityState === 'visible') { acquire(); } else if (want && st === 'on') { release(); st = 'paused'; } }); }
    return {
      toggle: function () { if (st === 'unsupported') { return Promise.resolve(); } want = !want; if (!want) { release(); st = 'off'; return Promise.resolve(); } return acquire(); },
      recheck: function () { if (want && saver()) { release(); st = 'paused'; } else { return acquire(); } return Promise.resolve(); },
      state: function () { return { state: st, text: WORDS[st], on: st === 'on' }; }
    };
  }
  function mount(btn, note, w) {
    function paint() { var s = w.state(); btn.setAttribute('aria-pressed', s.on ? 'true' : 'false'); btn.textContent = s.on ? 'إيقاف العرض المستمر' : 'عرض مستمر'; if (note) { note.textContent = s.text; } if (s.state === 'unsupported') { btn.setAttribute('disabled', ''); } }
    btn.addEventListener('click', function () { w.toggle().then(paint); }); paint(); return paint;
  }
  var api = { create: create, mount: mount, WORDS: WORDS };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; } else { root.WakeLock = api; }
})(typeof self !== 'undefined' ? self : this);
