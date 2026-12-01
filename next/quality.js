/* New screen, frame-time quality governor (plan item 8). Watches how long frames take and steps the picture quality down when the screen is too slow.
   Quality.create({ steps, now, warmMs, windowMs, slowMs, cooldownMs, onStep }) returns { frame(nowMs), tier(), force(n), off() }.
   steps is a list of step names, cheapest loss first, e.g. ['pr', 'shadows', 'post']. tier() is how many steps are applied.
   Frames longer than gapMs are ignored (a hidden tab or a pause is not slowness). It measures windowMs of frames after warmMs, and if the average frame is
   slower than slowMs it applies the next step, then waits cooldownMs. It only steps down, never up, so it cannot flicker. No libraries, no network, no storage. */
(function (root) {
  'use strict';
  function create(o) {
    o = o || {};
    var steps = o.steps || [], warm = o.warmMs == null ? 3000 : o.warmMs, win = o.windowMs == null ? 2000 : o.windowMs, slow = o.slowMs || 28, cool = o.cooldownMs == null ? 3000 : o.cooldownMs, gap = o.gapMs || 250;
    var tier = 0, last = null, t0 = null, sum = 0, n = 0, holdUntil = 0, disabled = false, self;
    function apply(k) { while (tier < k && tier < steps.length) { tier++; if (typeof o.onStep === 'function') { try { o.onStep(steps[tier - 1], tier); } catch (e) { /* a failed step must not stop the screen */ } } } }
    self = {
      frame: function (nowMs) {
        if (disabled || tier >= steps.length) { last = nowMs; return tier; }
        var d = last == null ? 0 : nowMs - last; last = nowMs;
        if (t0 == null) { t0 = nowMs; }
        if (d > gap || d <= 0) { return tier; }
        if (nowMs < holdUntil || nowMs - t0 < warm) { return tier; }
        sum += d; n++;
        if (nowMs - t0 - warm >= win && n >= 10) {
          var avg = sum / n; sum = 0; n = 0; t0 = nowMs - warm;
          if (avg > slow) { apply(tier + 1); holdUntil = nowMs + cool; t0 = nowMs - warm; }
        }
        return tier;
      },
      tier: function () { return tier; },
      force: function (k) { disabled = true; apply(Math.max(0, Math.min(steps.length, k | 0))); return tier; },
      off: function () { disabled = true; }
    };
    return self;
  }
  root.Quality = { create: create };
  if (typeof module !== 'undefined' && module.exports) { module.exports = root.Quality; }
})(typeof window !== 'undefined' ? window : this);
