/* R9 test. Run: node tests/boardshot-test.js  (BOARD_BAD=1 must FAIL)
   Runs the real cineGo, cineEnd and boardShot from office3d.js with stubs and a fake clock. A board shot must not start while a
   priority-3 handoff shot is active OR in its hold/return window, must not clear the handoff return timer, and must run when idle. */
'use strict';
var fs = require('fs'), path = require('path'), src = fs.readFileSync(path.join(__dirname, '..', 'office3d.js'), 'utf8');
if (process.env.BOARD_BAD === '1') { src = src.replace('cineDepth > 0 || cineHome || cine || shotPrio > 0 || now', 'cineDepth > 0 || now'); }
function cut(a, b) { var i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) { throw new Error('missing ' + a); } return src.slice(i, j); }
var code = cut('function cineGo(', '// ---------- floors') + cut('var BOARD_EVERY', 'setInterval(boardShot');
var clock = 100000, tweens = [], timers = [];
var env = {
  reduceMotion: false, idleOff: false, camMode: 'free', lastTouch: -1e9, cineDepth: 0, shotPrio: 0, shotStart: 0, lastShotEnd: -1e9, cine: null, cineHome: null, cineTimer: 0,
  desiredTarget: { clone: function () { return { c: 1 }; } }, desiredZoom: 1
};
var body = 'var performance = { now: function () { return E.clock(); } };' +
  'var reduceMotion = E.reduceMotion, idleOff = E.idleOff, camMode = "free", lastTouch = E.lastTouch, cineDepth = 0, shotPrio = 0, shotStart = 0, lastShotEnd = -1e9, cine = null, cineHome = null, cineTimer = 0;' +
  'var desiredTarget = E.desiredTarget, desiredZoom = 1, document = { hidden: false }, canvasWrap = { clientWidth: 1000, clientHeight: 600 };' +
  'var THREE = { Vector3: function (x, y, z) { this.x = x; } };' +
  'function startTween(t, z) { E.tweens.push([t, z]); } function clearTimeout(t) { E.cleared.push(t); } function setTimeout(f, ms) { E.timers.push({ f: f, at: E.clock() + ms }); return E.timers.length; }' +
  code + ';return { boardShot: boardShot, cineGo: cineGo, cineEnd: cineEnd, st: function () { return { depth: cineDepth, home: cineHome, prio: shotPrio }; }, setLast: function (v) { boardLast = v; } };';
env.clock = function () { return clock; }; env.tweens = tweens; env.cleared = []; env.timers = timers;
var api = new Function('E', body)(env), bad = [], n = 0; function chk(ok, t) { n++; if (!ok) { bad.push(t); } }
// priority-3 handoff shot, ends (hold/return pending)
chk(api.cineGo({}, 1.5, 3), 'handoff shot starts'); api.cineEnd(1500);
var st = api.st(); chk(st.depth === 0 && st.home && st.prio === 3, 'state after cineEnd: depth 0, home set, prio 3');
var tw = tweens.length, cl = env.cleared.length; api.setLast(-1e9); clock += 1000;
chk(api.boardShot() === false, 'board shot refused during handoff hold/return'); chk(tweens.length === tw, 'no tween started'); chk(env.cleared.length === cl, 'handoff return timer not cleared');
// handoff return fires, then board is allowed
clock += 5000; timers.forEach(function (t) { t.f(); }); chk(api.st().home === null, 'handoff returned home');
clock += 25000; api.setLast(-1e9); chk(api.boardShot() === true, 'board shot runs once idle');
var s2 = api.st(); chk(s2.prio === 2 && s2.home, 'board shot is priority 2 and has a home to return to');
if (bad.length) { console.log('FAIL', bad); process.exit(1); } console.log('boardshot-test PASS ' + n + ' checks');
