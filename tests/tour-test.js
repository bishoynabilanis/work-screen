/* Run: node tests/tour-test.js   (TOUR_BAD=1..4 must FAIL)  1 stays on the same floor, 2 skips the TV board, 3 stops after the last floor, 4 visits people who stopped working */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.TOUR_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var src = fs.readFileSync(path.join(__dirname, '../next/tour.js'), 'utf8');
if (bad === '1') { src = src.replace('if (g.floors[i] > s.floor)', 'if (g.floors[i] >= s.floor)'); }
if (bad === '2') { src = src.replace("if (now - s.t >= HOLD || ", "if (false && "); src = src.replace("s.phase = 'tv'; s.entered = false; s.t = now; return tick(s, now, working, floorOf); }\n      return { state: s, act: null };", "s.phase = 'pick'; return tick(s, now, working, floorOf); }\n      return { state: s, act: null };").replace("(false && !working()", "(true || !working()"); }
if (bad === '3') { src = src.replace("nf = g.floors[0]; s.cycle++;", "return { state: s, act: { type: 'end' } };"); }
if (bad === '4') { src = src.replace("var g = byFloor(working(), floorOf);", "var g = byFloor(Object.keys({ a: 1, b: 1, c: 1, d: 1, e: 1 }), floorOf);"); }
var m = { exports: {} }; new Function('module', 'self', src)(m, {}); var T = m.exports;
var floors = { a: 2, b: 1, c: 1, d: 4, e: 4 }, work = { a: true, b: true, c: true, d: true, e: false };
function run(steps) { var s = T.start(0), acts = [], now = 0, r; for (var k = 0; k < steps; k++) { r = T.tick(s, now, function () { return Object.keys(work).filter(function (x) { return work[x]; }); }, function (x) { return floors[x]; }); s = r.state; if (r.act) { acts.push({ t: r.act.type, id: r.act.id, f: r.act.id ? floors[r.act.id] : null }); } now += 1000; } return acts; }
var a = run(120);
var vis = a.filter(function (x) { return x.t === 'visit'; });
chk(vis.length >= 6, 'the tour keeps going through many passes (' + vis.length + ' visits)');
chk(vis.slice(0, 3).map(function (x) { return x.f; }).join() === '1,2,4', 'floors are visited in order 1,2,4 (' + vis.slice(0, 3).map(function (x) { return x.f; }) + ')');
chk(vis.slice(3, 6).map(function (x) { return x.f; }).join() === '1,2,4', 'after the last floor it starts again (loop)');
var okAlt = true; for (var i = 1; i < vis.length; i++) { if (vis[i].f === vis[i - 1].f) { okAlt = false; } } chk(okAlt, 'never two visits in a row on the same floor');
var okTv = true; for (i = 0; i < a.length - 1; i++) { if (a[i].t === 'visit' && a[i + 1].t !== 'tv') { okTv = false; } if (a[i].t === 'tv' && a[i + 1].t !== 'visit') { okTv = false; } } chk(okTv, 'every worker visit is followed by the TV board, then the next worker');
chk(vis.every(function (x) { return x.id !== 'e'; }), 'a person who is not working is never visited');
chk(vis.filter(function (x) { return x.f === 1; }).map(function (x) { return x.id; }).slice(0, 2).join() === 'b,c', 'on a floor with two workers the second pass shows the other one (' + vis.filter(function (x) { return x.f === 1; }).map(function (x) { return x.id; }).slice(0, 2) + ')');
chk(a.every(function (x) { return x.t !== 'end'; }), 'there is no end action');
work = { a: false, b: false, c: false, d: false, e: false }; var none = run(30);
chk(none.length && none.every(function (x) { return x.t === 'tv'; }), 'nobody working: stays on the TV board, no visits');
console.log(fails ? 'tour-test FAIL ' + fails + ' of ' + n : 'tour-test PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
