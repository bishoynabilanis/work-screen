/* Run: node tests/wander-test.js   (WBAD=1..6 must FAIL)  1 walker is not on the viewed floor, 2 never changes floor, 3 ignores the busy list, 4 no limit on walkers at once */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.WBAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var src = fs.readFileSync(path.join(__dirname, '../next/wander.js'), 'utf8');
if (bad === '1') { src = src.replace('p.floor === ctx.curFloor', 'true'); }
if (bad === '2') { src = src.replace('if (r < 0.55)', 'if (true)'); }
if (bad === '3') { src = src.replace('!ctx.busy[p.id]', 'true'); }
if (bad === '4') { src = src.replace('ctx.active >= MAX_ACTIVE ||', ''); }
var m = { exports: {} }; new Function('module', 'self', src)(m, {}); var W = m.exports;
var staff = []; [1, 2, 4, 5, 8].forEach(function (f) { for (var i = 0; i < 4; i++) { staff.push({ id: 'f' + f + 'p' + i, floor: f }); } });
var seed = 7; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
var s = W.start(0), picks = [], now = 0, busy = { f4p0: true, f4p1: true };
for (var k = 0; k < 4000; k++) { now += 1000; var r = W.tick(s, now, { staff: staff, curFloor: 4, busy: busy, active: 0, rnd: rnd }); if (r) { picks.push(r); } }
var fl = {}; staff.forEach(function (p) { fl[p.id] = p.floor; });
chk(picks.length > 300, 'visits keep coming (' + picks.length + ' in about 4000 s)');
chk(picks.every(function (p) { return fl[p.from] === 4; }), 'the walker is always someone on the floor being viewed');
chk(picks.every(function (p) { return p.from !== p.to; }), 'nobody visits themselves');
chk(picks.every(function (p) { return !busy[p.from] && !busy[p.to]; }), 'people already walking are left alone');
var same = picks.filter(function (p) { return fl[p.to] === 4; }).length, other = picks.filter(function (p) { return fl[p.to] !== 4; }).length, lifts = picks.filter(function (p) { return p.lift; }).length, stairs = other - lifts;
chk(same > 50 && stairs > 10 && lifts > 10, 'mix of same-floor walks (' + same + '), stairs (' + stairs + ') and lift trips (' + lifts + ')');
chk(picks.every(function (p) { return p.lift === (Math.abs(fl[p.to] - fl[p.from]) >= 3); }), 'lift flag matches a 3+ floor trip');
var s2 = W.start(0), t = 0, cnt = 0; for (k = 0; k < 200; k++) { t += 1000; if (W.tick(s2, t, { staff: staff, curFloor: 4, busy: {}, active: 2, rnd: rnd })) { cnt++; } }
chk(cnt === 0, 'never more than 2 walkers at once');
var gaps = [], s3 = W.start(0), last = 0; for (k = 0, t = 0; k < 600; k++) { t += 500; if (W.tick(s3, t, { staff: staff, curFloor: 4, busy: {}, active: 0, rnd: rnd })) { gaps.push(t - last); last = t; } }
chk(gaps.slice(1).every(function (g) { return g >= 6000 - 1; }), 'at least 6 s between starts');
var o = fs.readFileSync(path.join(__dirname, '../next/office-next.js'), 'utf8'), h = fs.readFileSync(path.join(__dirname, '../next/combined.html'), 'utf8');
if (bad === '5') { o = o.replace("w.hold = w.ambient ? 3.2 : 2.6", "w.hold = 2.6").replace("if (!w.ambient) { trafficComplete(w); }", "trafficComplete(w);"); }
if (bad === '6') { o = o.replace("elUpdate(dt); ambientTick();", "elUpdate(dt);"); }
chk(/say: h\.ambient === true \? '' : canned\(h\)/.test(o) && /carry: h\.ambient !== true/.test(o) && /if \(!w\.ambient\) \{ trafficComplete\(w\); \}/.test(o), 'ambient walks carry no paper, show no bubble and are not counted as traffic');
chk(/elUpdate\(dt\); ambientTick\(\);/.test(o), 'the frame loop runs the ambient mover');
chk(/<script src="wander\.js"><\/script>/.test(h), 'combined.html loads wander.js');
console.log(fails ? 'wander-test FAIL ' + fails + ' of ' + n : 'wander-test PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
