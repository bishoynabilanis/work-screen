/* New screen, WebGL context-loss recovery (idea 88). A phone or tablet can take the GPU context away from a page that has been open for hours.
   CtxLoss.create({ canvas, reload, store, now, waitMs, onChange, onRepeated }) returns { state() }.
   Lost: the loop pauses and the page waits for the browser to give the context back (three.js rebuilds its own buffers and textures when it does).
   If the browser does not give it back within waitMs, the page reloads itself, at most twice in ten minutes. After that it says so and stops (no reload loop).
   Two losses inside ten minutes call onRepeated once, so the caller can lower the quality. No libraries, no network. */
(function (root) {
  'use strict';
  var KEY = 'office.ctxloss.v1', WIN = 600000, MAXRELOAD = 2;
  var WORDS = { ok: '', lost: 'الرسم وقف مؤقتًا ورجوعه شغّال تلقائي', failed: 'الرسم وقف وماقدرش يرجع. حدّث الصفحة' };
  function create(o) {
    var now = o.now || function () { return Date.now(); }, wait = o.waitMs || 5000, st = 'ok', timer = null, losses = [], repeated = false, restores = 0, self;
    function read() { try { var a = JSON.parse(o.store.getItem(KEY) || '[]'); return Array.isArray(a) ? a.filter(function (t) { return typeof t === 'number' && now() - t < WIN; }) : []; } catch (e) { return []; } }
    function write(a) { try { o.store.setItem(KEY, JSON.stringify(a)); } catch (e) { /* storage is optional */ } }
    function say() { if (typeof o.onChange === 'function') { try { o.onChange(self.state()); } catch (e) { /* the note is optional */ } } }
    function giveUp() {
      timer = null; if (st !== 'lost') { return; }
      var r = read(); if (r.length >= MAXRELOAD) { st = 'failed'; say(); return; }
      r.push(now()); write(r); if (typeof o.reload === 'function') { o.reload(); }
    }
    o.canvas.addEventListener('webglcontextlost', function (e) {
      if (e && typeof e.preventDefault === 'function') { e.preventDefault(); }  /* without this the browser never offers the context back */
      st = 'lost'; losses.push(now()); losses = losses.filter(function (t) { return now() - t < WIN; });
      if (losses.length >= 2 && !repeated) { repeated = true; if (typeof o.onRepeated === 'function') { try { o.onRepeated(); } catch (e2) { /* quality hint only */ } } }
      if (timer) { clearTimeout(timer); } timer = setTimeout(giveUp, wait); say();
    });
    o.canvas.addEventListener('webglcontextrestored', function () { if (timer) { clearTimeout(timer); timer = null; } st = 'ok'; restores++; say(); });
    self = { state: function () { return { state: st, paused: st !== 'ok', text: WORDS[st], losses: losses.length, restores: restores }; } };
    return self;
  }
  var api = { create: create, WORDS: WORDS };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; } else { root.CtxLoss = api; }
})(typeof self !== 'undefined' ? self : this);
