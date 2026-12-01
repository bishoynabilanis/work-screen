/* Window sky and light follow the real Dubai clock (idea 90). Pure functions, no network.
   SkyClock.dubaiHour(date) gives the hour (0..24, fractional) in Asia/Dubai.
   SkyClock.at(hour) gives { top, mid, bot, haze, glass, bld, dim, litThr, sunHex, sunK, hemiHex, hemiK, bgHex }.
   sunK and hemiK multiply the daytime light intensity. They never go below MIN_K (0.5), so night stays readable. */
(function (root) {
  'use strict';
  var MIN_K = 0.5;
  /* hour, sky top, mid, bottom, haze, window glass, building tint, dim of buildings 0..1, lit-window threshold (lower = more lit), sun colour, sun k, hemi colour, hemi k, background */
  var KEYS = [
    [0,    0x0b1530, 0x16254a, 0x24365f, 0x1a2a4e, 0x6f86b3, 0x0a1022, 0.55, 0.42, 0x8fa6d8, 0.5,  0xaebfe8, 0.5,  0x1a2440],
    [5,    0x0f1b3d, 0x2a3a66, 0x5a5f86, 0x3a4570, 0x7f93bd, 0x141a30, 0.5,  0.5,  0xa8b4e0, 0.5,  0xb4bfe6, 0.55, 0x2a3354],
    [6.25, 0x4a5f93, 0xe9a38a, 0xf6cfa4, 0xf0b79a, 0xd9c8c0, 0x6a5a66, 0.2,  0.74, 0xffc58f, 0.8,  0xf0d8cc, 0.85, 0xd9b9a8],
    [8,    0x8fbbe6, 0xcfe3f4, 0xeef5fb, 0xeef5fb, 0xd2e6fa, 0x000000, 0.0,  0.82, 0xfff4e2, 1,    0xf2f6ff, 1,    0xdfe7ee],
    [16.5, 0x8fbbe6, 0xcfe3f4, 0xeef5fb, 0xeef5fb, 0xd2e6fa, 0x000000, 0.0,  0.82, 0xfff4e2, 1,    0xf2f6ff, 1,    0xdfe7ee],
    [18,   0x5d78b0, 0xf0a070, 0xf8c890, 0xf3b890, 0xe3c4b0, 0x5a4a58, 0.22, 0.7,  0xffb070, 0.85, 0xf3d0bc, 0.88, 0xe0b8a0],
    [19.25, 0x1c2a58, 0x4a4a7a, 0xa06a7a, 0x6a5a80, 0x8a96c0, 0x1c1c36, 0.45, 0.5, 0xc09ab8, 0.6, 0xc0b0d8, 0.62, 0x4a4468],
    [20.5, 0x0b1530, 0x16254a, 0x24365f, 0x1a2a4e, 0x6f86b3, 0x0a1022, 0.55, 0.42, 0x8fa6d8, 0.5,  0xaebfe8, 0.5,  0x1a2440],
    [24,   0x0b1530, 0x16254a, 0x24365f, 0x1a2a4e, 0x6f86b3, 0x0a1022, 0.55, 0.42, 0x8fa6d8, 0.5,  0xaebfe8, 0.5,  0x1a2440]
  ];
  function lerp(a, b, t) { return a + (b - a) * t; }
  function mix(a, b, t) {
    var ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255, br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
    return (Math.round(lerp(ar, br, t)) << 16) | (Math.round(lerp(ag, bg, t)) << 8) | Math.round(lerp(ab, bb, t));
  }
  function norm(h) { h = +h; if (!isFinite(h)) { h = 12; } h = h % 24; return h < 0 ? h + 24 : h; }
  function at(hour) {
    var h = norm(hour), i = 0; while (i < KEYS.length - 2 && h >= KEYS[i + 1][0]) { i++; }
    var a = KEYS[i], b = KEYS[i + 1], t = (h - a[0]) / (b[0] - a[0]); t = t * t * (3 - 2 * t);
    var o = {
      top: mix(a[1], b[1], t), mid: mix(a[2], b[2], t), bot: mix(a[3], b[3], t), haze: mix(a[4], b[4], t), glass: mix(a[5], b[5], t), bld: mix(a[6], b[6], t),
      dim: lerp(a[7], b[7], t), litThr: lerp(a[8], b[8], t), sunHex: mix(a[9], b[9], t), sunK: lerp(a[10], b[10], t), hemiHex: mix(a[11], b[11], t), hemiK: lerp(a[12], b[12], t), bgHex: mix(a[13], b[13], t)
    };
    o.sunK = Math.max(MIN_K, o.sunK); o.hemiK = Math.max(MIN_K, o.hemiK);
    return o;
  }
  function dubaiHour(d) {
    d = d || new Date();
    try {
      var p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dubai', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d), h = 0, m = 0;
      p.forEach(function (x) { if (x.type === 'hour') { h = +x.value; } else if (x.type === 'minute') { m = +x.value; } });
      return h + m / 60;
    } catch (e) { return norm(d.getUTCHours() + 4 + d.getUTCMinutes() / 60); }  /* Dubai is UTC+4, no daylight saving */
  }
  function css(n) { return '#' + ('000000' + n.toString(16)).slice(-6); }
  var api = { at: at, dubaiHour: dubaiHour, mix: mix, css: css, MIN_K: MIN_K, KEYS: KEYS };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; } else { root.SkyClock = api; }
})(typeof self !== 'undefined' ? self : this);
