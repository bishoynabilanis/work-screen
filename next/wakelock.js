/* New screen, "continuous display" button (idea 76). Keeps the screen on while the page is open, only after a tap.
   WakeLock.create({ nav, doc, battery, lowPow }) returns { toggle(), state() }. State words are plain Arabic and honest:
   off, on, unsupported (the browser or an iPhone home-screen app has no screen lock), battery (battery saver or low battery), hidden (page not in front), refused (the browser said no). Battery and hidden come back by itself when safe; refused needs a new tap. Rechecks run on the battery events when the browser has them, and on recheck().
   No libraries. The DOM part is mount(buttonEl, noteEl). */
(function (root) {
  'use strict';
  var WORDS = { off: 'العرض المستمر مقفول', on: 'العرض المستمر شغّال', unsupported: 'المتصفح ده مش بيسمح بإبقاء الشاشة منوّرة', battery: 'العرض المستمر واقف مؤقتًا (بطارية ضعيفة أو توفير طاقة)', hidden: 'العرض المستمر واقف مؤقتًا لحد ما ترجع للصفحة', refused: 'المتصفح رفض إبقاء الشاشة منوّرة، جرّب تضغط تاني' };
  function create(o) {
    var nav = o.nav, doc = o.doc, want = false, self, lock = null, st = 'off', LOW = 0.2;
    if (!nav || !nav.wakeLock || typeof nav.wakeLock.request !== 'function') { st = 'unsupported'; }
    function saver() { return (typeof o.lowPow === 'function' && o.lowPow() === true) || (o.battery && o.battery.charging === false && typeof o.battery.level === 'number' && o.battery.level <= LOW); }
    function release() { var l = lock; lock = null; if (l && typeof l.release === 'function') { try { l.release(); } catch (e) { /* already released */ } } }
    function acquire() {
      if (!want || st === 'unsupported' || lock) { return Promise.resolve(); }
      if (saver()) { st = 'battery'; return Promise.resolve(); }
      if (doc && doc.visibilityState === 'hidden') { st = 'hidden'; return Promise.resolve(); }
      return nav.wakeLock.request('screen').then(function (l) {
        if (!want) { try { l.release(); } catch (e) { /* already released */ } st = 'off'; return; }  /* the user tapped off before the browser answered */
        lock = l; st = 'on';
        if (l && l.addEventListener) { l.addEventListener('release', function () { if (lock === l) { lock = null; if (want) { st = 'hidden'; } } }); }
      }, function () { st = want ? 'refused' : 'off'; });
    }
    if (doc && doc.addEventListener) { doc.addEventListener('visibilitychange', function () { if (doc.visibilityState === 'visible') { acquire(); } else if (want && st === 'on') { release(); st = 'hidden'; } }); }
    if (o.battery && typeof o.battery.addEventListener === 'function') { ['levelchange', 'chargingchange'].forEach(function (e) { o.battery.addEventListener(e, function () { self.recheck(); }); }); }
    self = {
      toggle: function () { if (st === 'unsupported') { return Promise.resolve(); } want = !want; if (!want) { release(); st = 'off'; return Promise.resolve(); } return acquire(); },
      recheck: function () { if (want && saver()) { release(); st = 'battery'; } else { return acquire(); } return Promise.resolve(); },
      state: function () { return { state: st, text: WORDS[st], on: st === 'on' }; }
    };
    return self;
  }
  function mount(btn, note, w) {
    function paint() { var s = w.state(); btn.setAttribute('aria-pressed', s.on ? 'true' : 'false'); btn.textContent = s.on ? 'إيقاف العرض المستمر' : 'عرض مستمر'; if (note) { note.textContent = s.text; } if (s.state === 'unsupported') { btn.setAttribute('disabled', ''); } }
    btn.addEventListener('click', function () { w.toggle().then(paint); }); paint(); return paint;
  }
  var api = { create: create, mount: mount, WORDS: WORDS };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; } else { root.WakeLock = api; }
})(typeof self !== 'undefined' ? self : this);
