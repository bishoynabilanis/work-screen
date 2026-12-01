/* Cinematic camera motion: a critically damped spring with velocity. Starts and ends softly (ease in, ease out), never overshoots, and a new target
   takes over without a jump because the speed carries on. Pure, tested in tests/camspring-test.js. */
(function (root) {
  'use strict';
  var KEYS = ['tx', 'ty', 'tz', 'yaw', 'pitch', 'dist', 'fov'], OMEGA = 3.4, DT_MAX = 1 / 30;
  function wrap(d) { return Math.atan2(Math.sin(d), Math.cos(d)); }
  function newV() { var v = { v: {}, m: null, mv: {} }; KEYS.forEach(function (k) { v.v[k] = 0; v.mv[k] = 0; }); return v; }
  function sub(k, a, b) { return k === 'yaw' ? wrap(a - b) : a - b; }
  /* Two springs in a row: the target is smoothed first, then the camera follows the smoothed target. That gives a true ease in (no push at the start) as well as an ease out.
     Long frames are cut into small steps so a slow phone stays stable. Returns true when settled. */
  function step(cur, tgt, V, dt, omega) {
    var w = omega || OMEGA, left = Math.max(0, Math.min(dt, 0.25)), settled = true;
    if (!V.m) { V.m = {}; KEYS.forEach(function (k) { V.m[k] = cur[k]; }); }
    while (left > 1e-6) {
      var h = Math.min(left, DT_MAX); left -= h;
      KEYS.forEach(function (k) {
        V.mv[k] += (w * w * sub(k, tgt[k], V.m[k]) - 2 * w * V.mv[k]) * h; V.m[k] += V.mv[k] * h;
        V.v[k] += (w * w * sub(k, V.m[k], cur[k]) - 2 * w * V.v[k]) * h; cur[k] += V.v[k] * h;
      });
    }
    KEYS.forEach(function (k) {
      var tol = k === 'yaw' || k === 'pitch' ? 0.002 : 0.02;
      if (Math.abs(sub(k, tgt[k], cur[k])) > tol || Math.abs(V.v[k]) > tol * 0.5 || Math.abs(V.mv[k]) > tol * 0.5) { settled = false; }
    });
    return settled;
  }
  var api = { step: step, newV: newV, KEYS: KEYS, OMEGA: OMEGA };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; } else { root.CamSpring = api; }
})(typeof self !== 'undefined' ? self : this);
