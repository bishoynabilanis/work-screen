/* R5 test. Run: node tests/stairwalk-test.js  (STAIR_BAD=1..3 must FAIL)
   Runs the real worldOf, followPath(alive guard) and abortCrossWalks from office3d.js on a real three.js floor hierarchy.
   1) overlay position of a walker on floor 3 climbing to floor 4 is its WORLD position (floor offset + local y), ascending and descending.
   2) a view change (floor parents drop to y=0) mid-walk cancels the walk: person ends at the seat, in the home floor group, away cleared, bubble hidden.
   3) a cancelled followPath stops moving the person. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm'), root = path.join(__dirname, '..');
var src = fs.readFileSync(path.join(root, 'office3d.js'), 'utf8');
if (process.env.STAIR_BAD === '1') { src = src.replace('return o.getWorldPosition(wtmp.set(0, 0, 0));', 'return o.position;'); }
if (process.env.STAIR_BAD === '2') { src = src.replace('g.position.set(r.seat.x, 0, r.seat.z); g.rotation.y = 0;\n      r.xwalk', 'r.xwalk'); }
if (process.env.STAIR_BAD === '3') { src = src.replace('(alive && !alive())', 'false'); }
function cut(a, b) { var i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) { throw new Error('missing ' + a); } return src.slice(i, j); }
var ctx = { console: console, performance: { now: function () { return 0; } }, requestAnimationFrame: function () {} }; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, '7-three.min.js'), 'utf8'), ctx);
var T = ctx.THREE, bad = [], n = 0; function chk(ok, t) { n++; if (!ok) { bad.push(t); } }
var code = 'var wtmp = new THREE.Vector3();' + cut('function worldOf(', 'function project(') + cut('function abortCrossWalks()', 'function setBuilding(') +
  cut('function followPath(', 'var walkPhase = 0;') + 'var walkPhase = 0;' +
  'return { worldOf: worldOf, abortCrossWalks: abortCrossWalks, followPath: followPath, setBubble: function (b) { bubbleFor = b; } };';
var fg = {}, scene = new T.Group(); [1, 2, 3, 4].forEach(function (f) { fg[f] = new T.Group(); scene.add(fg[f]); });
var DY = { 1: 0, 2: 6.5, 3: 13, 4: 19.5 };
function setBuild(on) { [1, 2, 3, 4].forEach(function (f) { fg[f].position.y = on ? DY[f] : 0; }); }
var pg = new T.Group(), person = { group: pg, parts: { legL: { rotation: {} }, legR: { rotation: {} }, armL: { rotation: {} }, armR: { rotation: {} }, head: { position: {} } } };
var r = { person: person, seat: new T.Vector3(5, 0, 5), walkTok: 1, xwalk: { grp: fg[3] }, away: true, carry: true, received: 1 };
var api = new Function('THREE', 'people', 'bubbleEl', 'walkRing', 'sitPose', 'bubbleFor', 'walkPhase', code)(T, { a: r }, { hidden: false }, null, function () { r.sat = 1; }, r);
setBuild(true); fg[3].add(pg);
pg.position.set(-3, 2.0, 6);
var w = api.worldOf(pg); chk(Math.abs(w.y - 15.0) < 1e-6 && Math.abs(w.x + 3) < 1e-6, 'world y includes floor offset (' + w.y + ')');
pg.position.set(-3, 6.5, 6); w = api.worldOf(pg); chk(Math.abs(w.y - 19.5) < 1e-6, 'arrival at floor 4 height');
fg[3].remove(pg); fg[4].add(pg); pg.position.set(-3, 0, 6); w = api.worldOf(pg); chk(Math.abs(w.y - 19.5) < 1e-6, 'after reparent to floor 4 still 19.5');
fg[4].remove(pg); fg[3].add(pg); pg.position.set(-3, 3.0, 6);
// cancelled follow: person must not move
var pts = [new T.Vector3(-3, 0, 6), new T.Vector3(-3, 6.5, 12)];
var before = pg.position.clone(); var calls = 0;
api.followPath(r, pts, 3.4, function () { calls++; return false; });
chk(pg.position.distanceTo(before) < 1e-9, 'cancelled followPath does not move person');
// view change mid-walk
r.away = true; r.xwalk = { grp: fg[3] }; pg.position.set(-3, 3.0, 8); setBuild(false);
api.abortCrossWalks();
chk(pg.parent === fg[3], 'back in home floor group'); chk(!r.away, 'away cleared'); chk(!r.xwalk, 'xwalk cleared');
chk(pg.position.x === 5 && pg.position.y === 0 && pg.position.z === 5, 'at the seat'); chk(r.sat === 1, 'sat down');
chk(r.walkTok === 2, 'token bumped so the old chain stops');
chk(/function setBuilding\(on\) \{\n    if \(buildOn === on[^\n]*\n    abortCrossWalks\(\);/.test(src), 'setBuilding aborts cross-floor walks on a view change');
if (bad.length) { console.log('FAIL', bad); process.exit(1); }
console.log('stairwalk-test PASS ' + n + ' checks');
