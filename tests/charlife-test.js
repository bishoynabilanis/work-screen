/* Idle life (blink + breath) unit test. Run: node tests/charlife-test.js   (CLF_BAD=1..4 must FAIL)
   Evaluates the pure CharLife helpers from next/chars.js and checks the wiring in chars-rb.js and office-next.js. */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.CLF_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var nx = path.join(__dirname, '..', 'next'), ch = fs.readFileSync(path.join(nx, 'chars.js'), 'utf8'), rb = fs.readFileSync(path.join(nx, 'chars-rb.js'), 'utf8'), on = fs.readFileSync(path.join(nx, 'office-next.js'), 'utf8');
if (bad === '1') { ch = ch.replace('GAP: 4.5, SPREAD: 1.5', 'GAP: 9, SPREAD: 3'); }
if (bad === '2') { ch = ch.replace('BREATH_K: 0.01', 'BREATH_K: 0.05'); }
if (bad === '3') { ch = ch.replace('if (!CL.on) { return 0; } var tt', 'var tt'); }
if (bad === '4') { on = on.replace('window.CharLife.on = false;', ''); }
var a = ch.indexOf('var CL = window.CharLife'), b = ch.indexOf('window.makeChar = function');
var win = {}; new Function('window', ch.slice(a, b))(win); var CL = win.CharLife;
for (var seed = 0; seed < 4; seed++) {
  var starts = [], prev = 0, peak = 0, bmax = 0;
  for (var t = 0; t < 120; t += 0.01) { var c = CL.blink(t, seed); if (c > 0 && prev === 0) { starts.push(t); } if (c > peak) { peak = c; } prev = c; bmax = Math.max(bmax, Math.abs(CL.breath(t, seed))); }
  var gaps = starts.slice(1).map(function (x, i) { return x - starts[i]; }), mn = Math.min.apply(null, gaps), mx = Math.max.apply(null, gaps);
  chk(mn >= 2.9 && mx <= 6.1, 'seed ' + seed + ': a blink every 3 to 6 s (gaps ' + mn.toFixed(2) + ' to ' + mx.toFixed(2) + ')');
  chk(peak > 0.95 && peak <= 1, 'seed ' + seed + ': the lids close fully at the blink peak (' + peak.toFixed(2) + ')');
  chk(bmax > 0.0095 && bmax <= 0.0101, 'seed ' + seed + ': breath moves the chest by 1% (' + bmax.toFixed(4) + ')');
}
var dur = 0; for (var t2 = 0; t2 < 4.5; t2 += 0.001) { if (CL.blink(t2, 0) > 0) { dur += 0.001; } } chk(dur > 0.11 && dur < 0.13, 'one blink lasts about 120 ms (' + dur.toFixed(3) + ' s)');
var per = null, z = []; for (var t3 = 0; t3 < 8; t3 += 0.01) { if (CL.breath(t3, 0) < 0 && CL.breath(t3 + 0.01, 0) >= 0) { z.push(t3); } } per = z.length > 1 ? z[1] - z[0] : 0; chk(Math.abs(per - 4) < 0.05, 'breath cycle is about 4 s (' + per.toFixed(2) + ')');
CL.on = false; var anyOn = false; for (var t4 = 0; t4 < 30; t4 += 0.01) { if (CL.blink(t4, 1) !== 0 || CL.breath(t4, 1) !== 0) { anyOn = true; } } chk(!anyOn, 'CharLife.on = false gives no blink and no breath');
chk(/eyeblinktop/.test(rb) && /life\(t \|\| 0\);/.test(rb) && /chest\.scale\.setScalar\(1 \+ b\)/.test(rb), 'the Rocketbox people blink with their lid bones and breathe through the chest bone');
chk(/lids\.forEach/.test(ch) && /torso\.scale\.set\(1 \+ b/.test(ch), 'the procedural fallback people blink and breathe too');
chk(/nm === 'pr'\) \{[^}]*window\.CharLife\.on = false/.test(on), 'the low quality tier turns blink and breath off');
console.log(fails ? 'charlife-test FAIL ' + fails + ' of ' + n : 'charlife-test PASS ' + n + ' checks'); process.exitCode = fails ? 1 : 0;
