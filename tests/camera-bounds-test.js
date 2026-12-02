/* camera bounds + drag-out + fitView checks. Extracts the real functions from next/office-next.js and runs them. */
var fs = require('fs'), src = fs.readFileSync(process.env.OFFICE_SRC || (__dirname + '/../next/office-next.js'), 'utf8'), bad = 0;
function ck(n, c) { console.log((c ? 'ok   ' : 'FAIL ') + n); if (!c) { bad++; } }
function grab(name) { var i = src.indexOf('function ' + name + '('); if (i < 0) { return null; } var j = src.indexOf('{', i), d = 0, k = j; for (; k < src.length; k++) { if (src[k] === '{') { d++; } else if (src[k] === '}') { d--; if (!d) { break; } } } return src.slice(i, k + 1); }
var WH = 4.2;
var clampSrc = grab('clampCam'), fitSrc = grab('fitView');
ck('clampCam present', !!clampSrc); ck('fitView present', !!fitSrc);
ck('pointermove grabs camU before use', /pointermove[^\n]*\n?[^\n]*userT = performance\.now\(\); grabCam\(\);/.test(src) || /grabCam\(\);\s*\n\s*if \(n0 === 1\)/.test(src));
ck('presets entrance/tvside/corner/desk', ['entrance', 'tvside', 'corner', 'desk'].every(function (n) { return src.indexOf("name === '" + n + "'") > 0; }));
ck('follow modes exposed', /followMode: function/.test(src) && /function modeTick/.test(src));
function mk(F, preset) { var st = { FL: F, curPreset: preset, camS: { tx: 12, ty: 1, tz: 5, yaw: 0, pitch: 0.3, dist: 9, fov: 52 }, camU: null, camT: null }; var f = new Function('st', 'WH', 'with (st) {' + clampSrc + '; clampCam(); }'); return { st: st, run: function () { f(st, WH); } }; }
function pos(c) { var cp = Math.cos(c.pitch); return [c.tx + Math.sin(c.yaw) * cp * c.dist, c.ty + Math.sin(c.pitch) * c.dist, c.tz + Math.cos(c.yaw) * cp * c.dist]; }
function inside(p, F) { var e = 0.02; return p[0] >= 0.6 - e && p[0] <= F.W - 0.6 + e && p[1] >= 0.5 - e && p[1] <= WH - 0.4 + e && p[2] >= 0.6 - e && p[2] <= F.D - 0.8 + e; }
[{ W: 24, D: 14.8 }, { W: 36, D: 14 }, { W: 48, D: 22 }].forEach(function (F, fi) {
  var allIn = true, seed = 7 + fi, r = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (var i = 0; i < 2000; i++) { var m = mk(F, 'work'); var c = m.st.camS; c.tx = -20 + r() * (F.W + 40); c.tz = -20 + r() * (F.D + 40); c.ty = -2 + r() * 10; c.yaw = (r() - 0.5) * 12; c.pitch = 0.12 + r() * 1.38; c.dist = 4 + r() * 56; m.run(); if (!inside(pos(m.st.camS), F)) { allIn = false; } }
  ck('drag-out: 2000 random drags never leave the building (floor ' + F.W + 'x' + F.D + ')', allIn);
});
var ex = mk({ W: 24, D: 14.8 }, 'building'); ex.st.camS.dist = 118; ex.run(); ck('building preset is exempt (outside view kept)', ex.st.camS.dist === 118);
var inx = mk({ W: 24, D: 14.8 }, 'work'); inx.run(); ck('in-bounds camera untouched', inx.st.camS.dist === 9 && inx.st.camS.tx === 12);
var fit = new Function(fitSrc + '; return fitView;')();
function slots(n) { var a = []; for (var i = 0; i < n; i++) { a.push({ x: 7.3 + (i % 5) * 4, z: 4 + Math.floor(i / 5) * 4.8 }); } return a; }
[[6, 14.8], [15, 22]].forEach(function (c) { [false, true].forEach(function (port) {
  var v = fit(slots(c[0]), port, port ? 390 / 844 : 1920 / 993, WH, c[1]); var cp = Math.cos(v.pitch);
  ck('fitView ' + c[0] + ' staff ' + (port ? 'phone' : 'desktop') + ': camera inside glass and below slab', v.ty + Math.sin(v.pitch) * v.dist <= WH - 0.39 && v.tz + cp * v.dist <= c[1] - 0.79 && v.dist >= 4);
  if (port) { ck('phone pitch raised (ceiling band shrinks)', v.pitch >= 0.18); ck('phone fit is solved, not the fallback (fov 78 is only the fallback)', v.fov !== 78); }
}); });
console.log(bad ? bad + ' FAIL' : 'PASS'); process.exit(bad ? 1 : 0);
