/* Run: node tests/tour-test.js   (TOUR_BAD=1..3 must FAIL)  1 skips nobody who stopped, 2 never returns to the TV, 3 visits idle people */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.TOUR_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var src = fs.readFileSync(path.join(__dirname, '../next/tour.js'), 'utf8');
if (bad === '1') { src = src.replace("while (s.i < s.list.length && !isWorking(s.list[s.i]))", "while (false)"); }
if (bad === '2') { src = src.replace("s.phase = 'tv'; s.t = now; s.entered = false; return tick(s, now, isWorking); }", "s.phase = 'idle'; return { state: s, act: { type: 'end' } }; }"); }
var m = { exports: {} }; new Function('module', 'self', src)(m, {}); var T = m.exports;
var floors = { a: 2, b: 1, c: 1, d: 4 }, times = { a: 1, b: 5, c: 9, d: 3 };
var ids = T.order(['a', 'b', 'c', 'd'], function (x) { return floors[x]; }, function (x) { return times[x]; });
chk(ids.join() === 'c,b,a,d', 'order: by floor, newest first within a floor (' + ids.join() + ')');
var work = { a: true, b: true, c: true, d: true }; if (bad === '3') { work = new Proxy({}, { get: function () { return true; } }); }
var s = T.start(ids, 0), acts = [], now = 0, r;
for (var k = 0; k < 40; k++) { r = T.tick(s, now, function (id) { return work[id]; }); s = r.state; if (r.act) { acts.push(r.act.type === 'visit' ? r.act.id : r.act.type); } if (k === 2) { work.b = false; } now += 2000; }
chk(acts.join() === 'c,a,d,tv,end' || acts.join() === 'c,b,a,d,tv,end', 'visits working people in order, then the TV, then ends (' + acts.join() + ')');
chk(acts.indexOf('b') < 0, 'a person who stopped working mid-tour is skipped');
chk(acts.slice(-2).join() === 'tv,end', 'the tour ends on the TV board');
var e = T.tick(T.start([], 0), 0, function () { return false; });
chk(e.act && e.act.type === 'tv', 'nobody working: goes straight to the TV board');
console.log(fails ? 'tour-test FAIL ' + fails + ' of ' + n : 'tour-test PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
