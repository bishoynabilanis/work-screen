/* Dubai day/night sky logic and wiring. Run: node tests/next-skyclock-test.js   (SKY_BAD=1..7 must FAIL) */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.SKY_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var src = fs.readFileSync(path.join(__dirname, '..', 'next', 'skyclock.js'), 'utf8');
if (bad === '1') { src = src.replace('0x8fa6d8, 0.5,  0xaebfe8, 0.5,  0x1a2440],\n    [5,', '0x8fa6d8, 0.3,  0xaebfe8, 0.3,  0x1a2440],\n    [5,').replace('var MIN_K = 0.5;', 'var MIN_K = 0.2;'); }
if (bad === '2') { src = src.replace('[0,    0x0b1530', '[0,    0x8fbbe6'); }
if (bad === '3') { src = src.replace("timeZone: 'Asia/Dubai'", "timeZone: 'UTC'"); }
if (bad === '4') { src = src.replace('function norm(h) { h = +h; if (!isFinite(h)) { h = 12; }', 'function norm(h) { h = +h;'); }
var S = (new Function('module', 'self', src + '\nreturn module.exports || self.SkyClock;'))({ exports: {} }, {});
function hex(o) { return o; }
var noon = S.at(12);
chk(noon.top === 0x8fbbe6 && noon.mid === 0xcfe3f4 && noon.bot === 0xeef5fb && noon.sunHex === 0xfff4e2 && noon.sunK === 1 && noon.hemiK === 1, 'noon is the old fixed daytime look');
var night = S.at(2);
chk(night.top < noon.top && night.sunK <= 0.5 + 1e-9 && night.litThr < noon.litThr && night.dim > 0, 'night is darker with more lit windows');
chk(S.at(0).top < noon.top && S.at(23).top < noon.top && S.at(0).sunK >= 0.5 - 1e-9, 'midnight and 23:00 are dark but not below half the light');
for (var h = 0; h <= 24; h += 0.25) {
  var o = S.at(h), ok = true;
  ['top', 'mid', 'bot', 'haze', 'glass', 'bld', 'sunHex', 'hemiHex', 'bgHex'].forEach(function (k) { if (!(o[k] >= 0 && o[k] <= 0xffffff && o[k] === Math.round(o[k]))) { ok = false; } });
  ['dim', 'litThr', 'sunK', 'hemiK'].forEach(function (k) { if (!isFinite(o[k])) { ok = false; } });
  chk(ok, 'hour ' + h + ' gives valid colours');
  chk(o.sunK >= 0.5 - 1e-9 && o.hemiK >= 0.5 - 1e-9 && o.sunK <= 1 && o.hemiK <= 1, 'hour ' + h + ' light stays between half and full of the daytime value');
}
var a = S.at(0), b = S.at(24); chk(a.top === b.top && a.sunK === b.sunK, 'midnight wraps without a jump');
var worst = 0; for (var q = 0; q < 24; q += 0.05) { var x = S.at(q), y = S.at(q + 0.05); worst = Math.max(worst, Math.abs(x.sunK - y.sunK), Math.abs(x.hemiK - y.hemiK)); } chk(worst < 0.05, 'light changes smoothly (max step ' + worst.toFixed(3) + ')');
[NaN, undefined, null, 'x', -5, 100, Infinity].forEach(function (v) { var r = S.at(v); chk(isFinite(r.sunK) && r.sunK >= 0.5 - 1e-9 && r.top >= 0, 'bad hour ' + String(v) + ' is safe'); });
chk(S.dubaiHour(new Date('2026-12-01T00:00:00Z')) === 4, 'UTC midnight is 04:00 in Dubai');
chk(S.dubaiHour(new Date('2026-12-01T20:30:00Z')) === 0.5, 'UTC 20:30 is 00:30 in Dubai (next day)');
chk(S.dubaiHour(new Date('2026-07-01T09:15:00Z')) === 13.25, 'no daylight saving in July');
var o2 = fs.readFileSync(path.join(__dirname, '..', 'next', 'office-next.js'), 'utf8'), h2 = fs.readFileSync(path.join(__dirname, '..', 'next', 'combined.html'), 'utf8');
if (bad === '5') { o2 = o2.replace('skyRefresh(false);', ''); }
if (bad === '6') { h2 = h2.replace('skyclock.js', 'x.js'); }
if (bad === '7') { o2 = o2.replace('skySun.intensity = LK.sun * S.sunK;', ''); }
chk(/skyRefresh\(false\);/.test(o2) && /skyTex\.needsUpdate = true/.test(o2), 'office-next.js repaints the sky each minute');
chk(/skySun\.intensity = LK\.sun \* S\.sunK/.test(o2) && /skyHemi\.intensity = LK\.hemi \* S\.hemiK/.test(o2) && /ENVK = ENV0 \* /.test(o2), 'office-next.js scales the daytime light values');
chk(/skyclock\.js"><\/script>/.test(h2) && h2.indexOf('skyclock.js') < h2.indexOf('office-next.js'), 'combined.html loads skyclock.js before the scene');
chk(!/fetch|XMLHttpRequest|sendBeacon/.test(fs.readFileSync(path.join(__dirname, '..', 'next', 'skyclock.js'), 'utf8')), 'no network in skyclock.js');
console.log(fails ? 'next-skyclock-test FAIL ' + fails + ' of ' + n : 'next-skyclock-test PASS ' + n + ' checks'); process.exitCode = fails ? 1 : 0;
