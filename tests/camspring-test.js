/* Run: node tests/camspring-test.js   (CAMSPRING_BAD=1..3 must FAIL)
   1 no damping (overshoots), 2 yaw takes the long way round, 3 big frames blow up */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.CAMSPRING_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var src = fs.readFileSync(path.join(__dirname, '../next/camspring.js'), 'utf8');
if (bad === '1') { src = src.replace('- 2 * w * V.v[k]', '- 0.2 * w * V.v[k]'); }
if (bad === '2') { src = src.replace("return k === 'yaw' ? wrap(a - b) : a - b;", 'return a - b;'); }
if (bad === '3') { src = src.replace('Math.min(dt, 0.25)', 'dt').replace('Math.min(left, DT_MAX)', 'left'); }
var m = { exports: {} }; new Function('module', 'self', src)(m, {}); var S = m.exports;
function mk(o) { var c = { tx: 0, ty: 1, tz: 0, yaw: 0, pitch: 0.4, dist: 10, fov: 55 }; for (var k in o) { c[k] = o[k]; } return c; }
var cur = mk({}), tgt = mk({ tx: 6, dist: 5.5, pitch: 0.32 }), V = S.newV(), prev = cur.tx, maxv = 0, over = false, mono = true, fr = 0, pv = 0, accelJump = 0;
while (fr < 600 && !S.step(cur, tgt, V, 1 / 60)) { if (cur.tx > tgt.tx + 1e-6) { over = true; } if (cur.tx < prev - 1e-9) { mono = false; } prev = cur.tx;  if (fr === 0) { accelJump = Math.abs(V.v.tx); } pv = V.v.tx; fr++; }
chk(!over && mono, 'moves one way and never overshoots the target');
chk(fr > 120 && fr < 480, 'takes a slow cinematic 2 to 8 seconds, not a cut (' + fr + ' frames)');
chk(accelJump < 0.02, 'eases in: speed after the first frame is almost zero, no push (' + accelJump.toFixed(3) + ')');
var c2 = mk({ yaw: 3.0 }), t2 = mk({ yaw: -3.0 }), V2 = S.newV(), f2 = 0, maxd = 0;
while (f2 < 600 && !S.step(c2, t2, V2, 1 / 60)) { maxd = Math.max(maxd, Math.abs(c2.yaw - 3.0)); f2++; }
chk(maxd < 1.0 || maxd > 6, 'yaw turns the short way (3.0 to -3.0 is 0.28 rad, not 6)');
chk(Math.abs(Math.atan2(Math.sin(c2.yaw - t2.yaw), Math.cos(c2.yaw - t2.yaw))) < 0.01, 'yaw ends on the target');
var c3 = mk({}), t3 = mk({ tx: 6 }), V3 = S.newV(); S.step(c3, t3, V3, 0.6);
chk(isFinite(c3.tx) && c3.tx >= 0 && c3.tx <= 6.0001, 'a very long frame (0.6 s) stays stable');
var c4 = mk({}), V4 = S.newV(), a = mk({ tx: 6 }), b = mk({ tx: -6 }); for (var i = 0; i < 40; i++) { S.step(c4, a, V4, 1 / 60); } var vBefore = V4.v.tx, xBefore = c4.tx; S.step(c4, b, V4, 1 / 60);
chk(Math.abs(c4.tx - xBefore) < 0.2 && Math.abs(V4.v.tx - vBefore) < 0.5, 'a new target takes over without a jump (speed carries on)');
console.log(fails ? 'camspring-test FAIL ' + fails + ' of ' + n : 'camspring-test PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
