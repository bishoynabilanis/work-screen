/* Run: node tests/next-live-test.js   (NEXTLIVE_BAD=1..3 must FAIL)
   1 alias ignored, 2 free text kept, 3 old line overwrites a newer feed time */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.NEXTLIVE_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var src = fs.readFileSync(path.join(__dirname, '../next/live.js'), 'utf8');
if (bad === '1') { src = src.replace("if (id && Object.prototype.hasOwnProperty.call(ALIAS, id)) { slot = ALIAS[id]; }", ''); }
if (bad === '2') { src = src.replace("return { slot: slot, state: st, ms: ms };", "return { slot: slot, state: st, ms: ms, text: b.text };").replace("s.fromLive = true;", "s.fromLive = true; s.step = p.text;"); }
if (bad === '3') { src = src.replace("if (p.ms >= (Date.parse(s.time) || 0)) {", "if (true) {"); }
var m = { exports: {} }; new Function('module', 'self', src)(m, {}); var L = m.exports;
var NOW = Date.parse('2026-12-01T05:00:00Z');
function line(o, ageMin) { return JSON.stringify({ event: 'message', time: Math.floor((NOW - ageMin * 60000) / 1000), message: JSON.stringify(o) }); }
var feed = { staff: [{ id: 'q14', name: 'شريف', state: 'done', time: '2026-11-27T10:00:00Z' }, { id: 'c1', name: 'سلمى', state: 'done', time: '2026-12-01T04:59:00Z' }, { id: 'v1', name: 'دينا' }] };
var lines = [line({ id: 'security', name: 'x', state: 'work', text: 'SECRET free text' }, 5), line({ id: 'c1', state: 'work' }, 120), line({ name: 'دينا', state: 'start' }, 10), line({ id: 'zzz', state: 'work' }, 1), line({ id: 'c1', state: 'bogus' }, 1), line({ task: 't', state: 'done' }, 1), 'not json'];
var k = L.overlay(feed, lines, NOW), by = {}; feed.staff.forEach(function (s) { by[s.id] = s; });
chk(by.q14.state === 'running' && by.q14.fromLive, 'real agent id "security" lands on slot q14 and shows running');
chk(by.v1.state === 'running', 'a line matched by exact name lands on that person');
chk(by.c1.state === 'done', 'an older stream line never overwrites a newer feed time');
chk(k === 2, 'unknown ids, unknown states, task lines and junk change nobody (changed ' + k + ')');
chk(JSON.stringify(feed).indexOf('SECRET') < 0, 'no free text from the stream is kept');
chk(L.parseLine(line({ id: 'c1', state: 'work' }, 60 * 30), feed.staff, NOW) === null, 'a line older than a day is ignored');
var html = fs.readFileSync(path.join(__dirname, '../next/combined.html'), 'utf8');
if (bad === '4') { html = html.replace('if(!r.ok)', 'if(false)'); }
chk(/live\.js/.test(html) && /if\(!r\.ok\)/.test(html) && /مش قادر أحمّل/.test(html), 'page loads the live overlay, checks r.ok and shows an Arabic error line');
var scene = fs.readFileSync(path.join(__dirname, '../next/office-next.js'), 'utf8');
if (bad === '5') { scene = scene.replace('7200000', '86400000'); }
chk(/function eff\(s\)[^\n]*s\.state === 'running' \|\| s\.state === 'waiting' \? 7200000 : 86400000/.test(scene), 'the 3D scene uses the same 2h rule for running and waiting');
if (bad === '6') { scene = scene.replace('if (TVR) { OB.push(TVR); }', ''); }
chk(/function tvRect\(tvS\)/.test(scene) && /if \(TVR\) \{ OB\.push\(TVR\); \}/.test(scene) && /ob\.tv\) \{ var nt = ob\.bottom/.test(scene), 'worker labels treat the TV board as an obstacle and move below it');
console.log(fails ? 'next-live-test FAIL ' + fails + ' of ' + n : 'next-live-test PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
