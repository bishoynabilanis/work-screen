/* Laptop screen glow (idea 89). The screen colour shows the person's state, with no text.
   ScreenGlow.colorFor(state) gives a fixed colour per state (same colours as the name pill dot). ScreenGlow.step(cur, target, dt) eases an [r,g,b] (0..1) toward it.
   ScreenGlow.pulse(state, t) gives a brightness factor, only "running" breathes. No network, no free text. */
(function (root) {
  'use strict';
  var HEX = { running: 0x3bd38c, working: 0x3bd38c, waiting: 0xe8a33a, done: 0x4a90d9, blocked: 0xfb923c, off: 0x23262c };
  function key(s) { return typeof s === 'string' && Object.prototype.hasOwnProperty.call(HEX, s) && s !== 'off' ? s : 'off'; }
  function colorFor(state) { var h = HEX[key(state)]; return [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]; }
  function step(cur, target, dt) {
    var k = 1 - Math.exp(-Math.max(0, dt) * 5), out = [], i;
    for (i = 0; i < 3; i++) { out.push(cur[i] + (target[i] - cur[i]) * k); }
    return out;
  }
  function pulse(state, t) { return state === 'running' || state === 'working' ? 0.85 + 0.15 * Math.sin(t * 3) : 1; }
  var api = { colorFor: colorFor, step: step, pulse: pulse, HEX: HEX };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; } else { root.ScreenGlow = api; }
})(typeof self !== 'undefined' ? self : this);
