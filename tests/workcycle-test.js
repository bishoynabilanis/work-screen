/* Run: node tests/workcycle-test.js   (WCBAD=1..6 must FAIL)  1 walker is not on the viewed floor, 2 anybody starts a cycle (not only working people), 3 ignores busy, 4 no limit on cycles at once, 5 hands to the wrong person (not the next one in the chain), 6 the chain restarts every time (the receiver is not the next giver) */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.WCBAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var src = fs.readFileSync(path.join(__dirname, '../next/workcycle.js'), 'utf8');
if (bad === '1') { src = src.replace('p.floor === ctx.curFloor &&', ''); }
if (bad === '2') { src = src.replace('p.floor === ctx.curFloor && p.running', 'p.floor === ctx.curFloor'); }
if (bad === '3') { src = src.replace('ctx.busy[from.id] || ctx.busy[to.id] ||', ''); }
if (bad === '4') { src = src.replace('ctx.active >= MAX_ACTIVE ||', ''); }
if (bad === '5') { src = src.replace('((at >= 0 ? at : 0) + 1) % order.length', '0'); }
if (bad === '6') { src = src.replace('s.last = to.id;', 's.last = null;'); }
var m = { exports: {} }; new Function('module', 'self', src)(m, {}); var W = m.exports;
var staff = []; [1, 2, 4].forEach(function (f) { for (var i = 0; i < 5; i++) { staff.push({ id: 'f' + f + 'p' + i, floor: f, dept: 'd' + f, running: i < 2 }); } });
var seed = 7; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
var st = W.start(0), picks = [], t = 0;
for (var i = 0; i < 400; i++) { t += 15000; var r = W.tick(st, t, { staff: staff, curFloor: 2, busy: {}, active: 0, rnd: rnd }); if (r) { picks.push(r); } }
chk(picks.length > 100, 'cycles start often enough (' + picks.length + ')');
var by = {}; staff.forEach(function (p) { by[p.id] = p; });
chk(picks.every(function (r) { return by[r.from].floor === 2 && by[r.to].floor === 2; }), 'both people are on the viewed floor');
chk(picks.every(function (r) { return by[r.from].running; }), 'only working people start a cycle');
chk(picks.every(function (r) { return r.from !== r.to; }), 'never hands to self');
var ids = staff.filter(function (p) { return p.floor === 2 && p.running; }).map(function (p) { return p.id; }).sort();
chk(picks.every(function (r) { return ids.indexOf(r.to) === (ids.indexOf(r.from) + 1) % ids.length; }), 'it is a chain: each hands to the NEXT working person in the fixed order');
chk(picks.every(function (r, i) { return i === 0 || r.from === picks[i - 1].to; }), 'the receiver is the next giver (the work moves on, no random pairs)');
chk(picks.every(function (r, i) { return i === 0 || r.prev === picks[i - 1].from; }), 'each link knows who gave him the work (' + JSON.stringify(picks[1]) + ')');
var s2 = W.start(0), calm = [{ id: 'a', floor: 2, dept: 'x', running: false }, { id: 'b', floor: 2, dept: 'x', running: false }];
chk(W.tick(s2, 99999, { staff: calm, curFloor: 2, busy: {}, active: 0, rnd: rnd }) === null, 'nobody working means no walk');
var s3 = W.start(0); var busy = {}; staff.forEach(function (p) { busy[p.id] = true; });
chk(W.tick(s3, 99999, { staff: staff, curFloor: 2, busy: busy, active: 0, rnd: rnd }) === null, 'busy people are skipped');
var s4 = W.start(0); chk(W.tick(s4, 99999, { staff: staff, curFloor: 2, busy: {}, active: W.MAX_ACTIVE, rnd: rnd }) === null, 'at most ' + W.MAX_ACTIVE + ' cycles at once');
var s5 = W.start(0); chk(W.tick(s5, 1000, { staff: staff, curFloor: 2, busy: {}, active: 0, rnd: rnd }) === null, 'waits for the gap');
chk(W.STEPS.join() === 'board,carry,work,handoff,return', 'the five steps');
var h = fs.readFileSync(path.join(__dirname, '../next/combined.html'), 'utf8'), o = fs.readFileSync(path.join(__dirname, '../next/office-next.js'), 'utf8');
chk(/<script src="workcycle\.js"><\/script>/.test(h), 'combined.html loads workcycle.js');
chk(/'toboard'/.test(o) && /startWork\(\{ trafficReal: true/.test(o), 'real handoffs from the feed run the full cycle');
console.log(fails ? 'workcycle-test FAIL ' + fails + ' of ' + n : 'workcycle-test PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
