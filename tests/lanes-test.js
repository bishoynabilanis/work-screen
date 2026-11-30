/* R6c test. Run: node tests/lanes-test.js   (LANES_BAD=1..5 must FAIL)
   Uses the real feed.json roster, the real block/zone/lane/stair constants and the real laneRoute + stairRoute from office3d.js.
   For EVERY ordered pair of people (flat walks and cross-floor stair walks) it checks: every waypoint is on the floor slab; no segment crosses a zone's glass except through
   that zone's own front doorway (the walker's own department and the target's own department only); no painted lane stripe overlaps any department; the cross-floor route
   reaches the foot of the flight from the side and never walks through the steps. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm'), root = path.join(__dirname, '..');
var src = fs.readFileSync(path.join(root, 'office3d.js'), 'utf8');
var M = process.env.LANES_BAD;
if (M === '1') { src = src.replace("LANES_Z = [9.5, 21.5, 33.5]", "LANES_Z = [6.85, 16.25, 26.0]"); }                  // old lane positions (run through tools/QA)
if (M === '2') { src = src.replace("function stripZ(zi, corr) { return Math.max(corr, zi.cz + zi.d / 2 - 0.6); }", "function stripZ(zi, corr) { return corr; }"); } // cut the corner through the front desks / glass
if (M === '3') { src = src.replace("var LANE_SEG = { '19.4': [FP.z0 + 0.5, 21.9], '30.4': [FP.z0 + 0.5, 22.2] };", "var LANE_SEG = {};"); } // lanes x=19.4 / 30.4 run on through QA and the lounge
if (M === '4') { src = src.replace("pts.push(new V(SIDE, 0, lzF), new V(SIDE, 0, nodes[0][0]), new V(X, 0, nodes[0][0]));", "pts.push(new V(X, 0, lzF));"); } // walk through the steps
if (M === '5') { src = src.replace("return nearest(ok, cx);", "return nearest(LANES_X, cx);"); }                     // ignore lane segments
var ctx = { console: console }; ctx.window = ctx; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(root, '7-three.min.js'), 'utf8'), ctx);
var T = ctx.THREE, bad = [], n = 0; function chk(ok, t) { n++; if (!ok && bad.indexOf(t) < 0) { bad.push(t); } }
function cut(a, b) { var i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) { throw new Error('missing ' + a); } return src.slice(i, j); }
function line(re) { var m = re.exec(src); if (!m) { throw new Error('missing ' + re); } return m[0]; }
var zoneLines = line(/var cols = b\.cols, rows = Math\.ceil\(count \/ cols\);\s*var w = [^\n]*\n\s*var cx = [^\n]*/);
var code = cut('var CELL = ', 'var ACCENT') + cut('var LANES_X', 'function buildLanes') + line(/var FLOOR = \{[^\n]*\};/) + '\n' + line(/var STAIR_X = [^\n]*;/) + '\n' +
  line(/function stairStartZ\([^\n]*\n\s*function stairEndZ\([^\n]*/) + '\n' + cut('function slotFor(', 'function makePersonAt') +
  cut('function nearest(', 'function routeTo(') + cut('function stairRoute(', 'function followPath(') +
  'return { BLOCKS: BLOCKS, FP: FP, LANES_X: LANES_X, LANES_Z: LANES_Z, laneSeg: laneSeg, FLOOR: FLOOR, STAIR_X: STAIR_X, STAIR_Z0: STAIR_Z0, STAIR_Z1: STAIR_Z1, CELL: CELL, ROW: ROW, slotFor: slotFor, laneRoute: laneRoute, stairRoute: stairRoute, stairStartZ: stairStartZ, stairEndZ: stairEndZ, setZones: function (z) { zoneInfo = z; } };';
var feed = JSON.parse(fs.readFileSync(path.join(root, 'feed.json'), 'utf8')), count = {}; feed.staff.forEach(function (m) { count[m.dept] = (count[m.dept] || 0) + 1; });
var A = new Function('THREE', 'zoneInfo', code)(T, {});
// zones, built with the file's own formula
var zones = {}; Object.keys(A.BLOCKS).forEach(function (id) {
  if (!count[id]) { return; } var b = A.BLOCKS[id], CELL = A.CELL, ROW = A.ROW; var f = new Function('b', 'count', 'CELL', 'ROW', zoneLines + '\nreturn { cx: cx, cz: cz, w: w, d: d, rows: rows };'); zones[id] = f(b, count[id], CELL, ROW);
});
A.setZones(zones);
chk(Object.keys(zones).length === 8, 'eight departments from feed.json');
chk(zones.tools.rows === 3 && zones.qa.rows === 3, 'real roster: tools and qa have 3 rows (' + zones.tools.rows + ',' + zones.qa.rows + ')');
var FP = A.FP;
function rect(z) { return { x0: z.cx - z.w / 2, x1: z.cx + z.w / 2, z0: z.cz - z.d / 2, z1: z.cz + z.d / 2 }; }
var ids = Object.keys(zones);
// 1) zones never overlap each other, and sit on the slab
ids.forEach(function (a) { var ra = rect(zones[a]); chk(ra.x0 >= FP.x0 + 0.5 && ra.x1 <= FP.x1 - 0.5 && ra.z0 >= FP.z0 + 0.5 && ra.z1 <= FP.z1 - 0.5, a + ' sits on the slab');
  ids.forEach(function (b) { if (a >= b) { return; } var rb = rect(zones[b]); chk(!(ra.x0 < rb.x1 && ra.x1 > rb.x0 && ra.z0 < rb.z1 && ra.z1 > rb.z0), a + ' and ' + b + ' do not overlap'); }); });
// 2) painted lane stripes (1.4 wide) overlap no department (x lanes use their own segment)
A.LANES_X.forEach(function (lx) { var sg = A.laneSeg(lx); ids.forEach(function (id) { var r = rect(zones[id]); chk(!(lx - 0.7 < r.x1 && lx + 0.7 > r.x0 && sg[0] < r.z1 && sg[1] > r.z0), 'painted lane x=' + lx + ' runs through ' + id); }); });
A.LANES_Z.forEach(function (lz) { ids.forEach(function (id) { var r = rect(zones[id]); chk(!(lz - 0.7 < r.z1 && lz + 0.7 > r.z0 && A.LANES_X[0] - 0.7 < r.x1 && FP.x1 - 0.5 > r.x0), 'painted lane z=' + lz + ' runs through ' + id); }); });
// desks (1.7 x 0.95, centred on the slot) are solid for walkers
var DESKS = []; feed.staff.forEach(function (m) { if (!zones[m.dept]) { return; } var idx = DESKS.filter(function (d) { return d.dept === m.dept; }).length, pos = A.slotFor(m.dept, idx); DESKS.push({ dept: m.dept, x0: pos.x - 0.85, x1: pos.x + 0.85, z0: pos.z - 0.475, z1: pos.z + 0.475 }); });
function hitsDesk(a, b) { var len = Math.hypot(b.x - a.x, b.z - a.z), k = Math.max(1, Math.ceil(len / 0.05)); for (var i = 0; i <= k; i++) { var x = a.x + (b.x - a.x) * i / k, z = a.z + (b.z - a.z) * i / k; for (var j = 0; j < DESKS.length; j++) { var d = DESKS[j]; if (x > d.x0 + 0.03 && x < d.x1 - 0.03 && z > d.z0 + 0.03 && z < d.z1 - 0.03) { return true; } } } return false; }
// 3) every route
function segHitsGlass(a, b, id, own) {            // true when the xz segment a->b crosses a wall of the block (own blocks may be crossed through the front doorway only)
  var r = rect(zones[id]), gap = 0.9, cx = zones[id].cx, STEP = 0.05, len = Math.hypot(b.x - a.x, b.z - a.z), k = Math.max(1, Math.ceil(len / STEP)), prev = null;
  function inside(p) { return p.x > r.x0 + 0.03 && p.x < r.x1 - 0.03 && p.z > r.z0 + 0.03 && p.z < r.z1 - 0.03; }
  for (var i = 0; i <= k; i++) { var p = { x: a.x + (b.x - a.x) * i / k, z: a.z + (b.z - a.z) * i / k }, ins = inside(p);
    if (prev !== null && ins !== prev) { // crossed the boundary near p
      var onFront = Math.abs(p.z - r.z1) < 0.2 && Math.abs(p.x - cx) < gap - 0.05; if (!(own && onFront)) { return true; } }
    prev = ins; }
  return false;
}
var recs = []; feed.staff.forEach(function (m) { if (!zones[m.dept]) { return; } var idx = recs.filter(function (r) { return r.dept === m.dept; }).length, pos = A.slotFor(m.dept, idx);
  var gp = { position: { z: pos.z } }; recs.push({ id: m.id, dept: m.dept, seat: new T.Vector3(pos.x, 0.12, pos.z - 0.72), front: new T.Vector3(pos.x, 0, pos.z + 0.95), desk: { group: gp } }); });
chk(recs.length === feed.staff.length, 'seats for all ' + feed.staff.length + ' people');
var routes = 0, nulls = 0;
function checkRoute(a, b, pts, label, flatOnly) {
  routes++; var q = pts.map(function (p) { return { x: p.x, y: p.y, z: p.z }; });
  q.forEach(function (p, i) { chk(p.x >= FP.x0 + 0.5 && p.x <= FP.x1 - 0.5 && p.z >= FP.z0 + 0.5 && p.z <= FP.z1 - 0.5, label + ': waypoint ' + i + ' is on the slab'); });
  for (var i = 0; i < q.length - 1; i++) { var s0 = q[i], s1 = q[i + 1]; if (Math.abs(s0.y - s1.y) > 1e-6) { continue; }   // climbing segments are on the stairs
    chk(!hitsDesk(s0, s1), label + ': segment ' + i + ' walks through a desk');
    ids.forEach(function (id) { var own = id === a.dept || id === b.dept; chk(!segHitsGlass(s0, s1, id, own), label + ': segment ' + i + ' crosses ' + id + ' glass'); }); }
}
recs.forEach(function (a) { recs.forEach(function (b) {
  if (a.dept === b.dept) { return; }
  var f0 = A.FLOOR[a.dept], f1 = A.FLOOR[b.dept], label = a.id + '>' + b.id;
  var r = A.laneRoute(a, b); if (!r) { nulls++; chk(false, label + ': no lane route'); } else { checkRoute(a, b, r, label); }
  if (f0 !== f1) {
    var sr = A.stairRoute(a, b); if (!sr) { nulls++; chk(false, label + ': no stair route'); return; } checkRoute(a, b, sr.pts, label + ' (stairs)');
    // never through the steps: flat points at either end level must stay out of the flight footprint (shrunk 0.2 in z so the sideways foot step at the end line is allowed)
    var x0 = A.STAIR_X - 0.85 + 0.05, x1 = A.STAIR_X + 0.85 - 0.05, z0 = A.STAIR_Z0 + 0.2, z1 = A.STAIR_Z1 - 0.2;
    for (var i = 0; i < sr.pts.length - 1; i++) { var s0 = sr.pts[i], s1 = sr.pts[i + 1]; if (Math.abs(s0.y - s1.y) > 1e-6) { continue; }
      for (var t = 0; t <= 1.0001; t += 0.02) { var px = s0.x + (s1.x - s0.x) * t, pz = s0.z + (s1.z - s0.z) * t; chk(!(px > x0 && px < x1 && pz > z0 && pz < z1), label + ': flat segment ' + i + ' walks through the steps'); } }
    chk(sr.pts.some(function (p) { return Math.abs(p.x - A.LANES_X[0]) < 1e-6 && Math.abs(p.y) < 1e-6; }), label + ': leaves by the side lane');
  }
}); });
chk(routes > 300, 'covered many routes (' + routes + ')');
if (bad.length) { console.log('FAIL ' + bad.length + ' of ' + n + ' (first 12):\n - ' + bad.slice(0, 12).join('\n - ')); process.exit(1); }
console.log('lanes-test PASS ' + n + ' checks, ' + routes + ' routes');
