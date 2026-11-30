/* R5 test. Run: node tests/stairchain-test.js  (CHAIN_BAD=1|2 must FAIL)
   Runs the real walk() chain from office3d.js with fake timers and stubbed movement. Aborting (view change) during the recipient
   pause (900 ms and 1100 ms windows) must leave: no speech bubble, bubbleFor null, recipient not received, sender seated and not away,
   and nothing comes back after the timers run. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm'), root = path.join(__dirname, '..');
var src = fs.readFileSync(path.join(root, 'office3d.js'), 'utf8');
if (process.env.CHAIN_BAD === '1') { src = src.replace("if (!alive()) { return Promise.reject('walk-cancelled'); } bubbleFor = to;", 'bubbleFor = to;'); }
if (process.env.CHAIN_BAD === '2') { src = src.replace('      if (r.xwalk.to) { r.xwalk.to.received = 0; }\n', ''); }
function cut(a, b) { var i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) { throw new Error('missing ' + a); } return src.slice(i, j); }
var ctx = { console: console }; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, '7-three.min.js'), 'utf8'), ctx);
var T = ctx.THREE, bad = [], n = 0; function chk(ok, t) { n++; if (!ok) { bad.push(t); } }
var code = cut('function abortCrossWalks()', 'function setBuilding(') + cut('function walk(item)', '// ---------- render loop');
function run(abortAtMs) {
  var timers = [], now = 0;
  function setT(f, ms) { timers.push({ f: f, at: now + ms }); }
  function advance(ms) { var end = now + ms; for (;;) { var nx = timers.filter(function (t) { return !t.done && t.at <= end; }).sort(function (a, b) { return a.at - b.at; })[0]; if (!nx) { break; } nx.done = true; now = nx.at; nx.f(); } now = end; }
  function mk(id, dept) { var pa = { legL: { rotation: {} }, legR: { rotation: {} }, armL: { rotation: {} }, armR: { rotation: {} }, head: { position: {} } }; var g = new T.Group(); return { id: id, dept: dept, person: { group: g, parts: pa }, seat: new T.Vector3(1, 0, 1), nameText: id, away: false, carry: false, received: 0, desk: { group: g } }; }
  var from = mk('a', 'trend'), to = mk('b', 'mgr'), people = { a: from, b: to };
  var homeGrp = new T.Group(); homeGrp.add(from.person.group); var dest = new T.Group();
  var bubbleEl = { textContent: '', hidden: true }, state = { sat: 0 };
  var f = new Function('THREE', 'people', 'bubbleEl', 'sendEnvelope', 'FLOOR', 'floorGroups', 'stairRoute', 'routeTo', 'standPose', 'sitPose', 'followPath', 'cineGo', 'cineEnd', 'wait', 'state', 'scene',
    'var buildOn = true, walkFor = null, walkRing = null, bubbleFor = null;' + code + ';return { walk: walk, abort: abortCrossWalks, bf: function () { return bubbleFor; } };')(
    T, people, bubbleEl, function () {}, { trend: 1, mgr: 4 }, { 4: dest }, function () { return { pts: [new T.Vector3(), new T.Vector3()], rel: 19.5 }; }, function () { return []; }, function () {}, function () { state.sat++; },
    function () { return Promise.resolve(); }, function () { return false; }, function () {}, function (ms) { return new Promise(function (r) { setT(r, ms); }); }, state, new T.Group());
  var done = false; f.walk({ from: 'a', to: 'b', label: 'x' }).then(function () { done = true; });
  return { f: f, from: from, to: to, bubbleEl: bubbleEl, advance: advance, state: state, homeGrp: homeGrp, tick: function () { return new Promise(function (r) { setImmediate(r); }); }, done: function () { return done; } };
}
async function scenario(abortAt, label) {
  var s = run(); await s.tick(); await s.tick(); await s.tick();
  chk(s.to.received === 1 && !s.bubbleEl.hidden, label + ': in the pause, recipient receiving and bubble shown');
  s.advance(abortAt); await s.tick(); await s.tick();
  s.f.abort();
  chk(s.to.received === 0, label + ': recipient received cleared on abort'); chk(s.bubbleEl.hidden && s.f.bf() === null, label + ': bubble hidden, bubbleFor null');
  chk(!s.from.away && s.state.sat >= 1 && s.from.person.group.parent === s.homeGrp, label + ': sender seated at home');
  s.advance(5000); for (var i = 0; i < 6; i++) { await s.tick(); }
  chk(s.to.received === 0 && s.bubbleEl.hidden && s.f.bf() === null, label + ': nothing returns after the timers run');
}
(async function () {
  await scenario(400, 'abort in 900ms window'); await scenario(1300, 'abort in 1100ms window');
  if (bad.length) { console.log('FAIL', bad); process.exit(1); } console.log('stairchain-test PASS ' + n + ' checks');
})();
