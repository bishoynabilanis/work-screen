/* Idea 67 test. Run: node tests/rounded-test.js   (ROUND_BAD=1 node tests/rounded-test.js must FAIL)
   Runs the IDEA67 block from office3d.js with the real bundled three.js. Checks: corners are really rounded (no vertex at the sharp corner),
   nothing sticks out of the box size, normals are unit length, no NaN with a too-big radius, one shared geometry per size, and that desks, monitors,
   chair backs and sofas use it. */
var fs = require('fs'), path = require('path'), vm = require('vm');
var root = path.join(__dirname, '..'), o3 = fs.readFileSync(path.join(root, 'office3d.js'), 'utf8'), three = fs.readFileSync(path.join(root, '7-three.min.js'), 'utf8');
var bad = [], n = 0; function chk(ok, t) { n++; if (!ok) { bad.push(t); } }
var m = o3.match(/\/\* IDEA67-BEGIN[\s\S]*?IDEA67-END \*\//); chk(!!m, 'IDEA67 block found'); if (!m) { console.error('FAIL: block not found'); process.exit(1); }
var code = m[0];
if (process.env.ROUND_BAD) { code = code.replace('var half = 0.5 / s,', 'var half = 0.5 / seg,').replace(/pos\.setXYZ\(i, [^;]*;/, 'pos.setXYZ(i, x * w, y * h, z * d);').replace('if (rbCache[key]) { return rbCache[key]; }', ''); }
var win = {}; var ctx = { window: win, console: { warn: function () {}, log: function () {} }, self: win, document: {}, navigator: {} };
vm.createContext(ctx); vm.runInContext(three, ctx); var T = ctx.THREE || win.THREE; chk(!!T && !!T.BoxGeometry, 'three.js loaded');
ctx.THREE = T; ctx.mat = function (c) { return new T.MeshStandardMaterial({ color: c }); };
vm.runInContext(code + '\nthis.G = roundedBoxGeo; this.R = rbox; this.SEG = RB_SEG;', ctx);
var g = ctx.G(1, 1, 1, 0.1, 2), p = g.attributes.position, nr = g.attributes.normal, maxSum = 0, maxAbs = 0, nanC = 0, unit = true, i;
for (i = 0; i < p.count; i++) { var x = p.getX(i), y = p.getY(i), z = p.getZ(i); maxSum = Math.max(maxSum, Math.abs(x) + Math.abs(y) + Math.abs(z)); maxAbs = Math.max(maxAbs, Math.abs(x), Math.abs(y), Math.abs(z)); if (!isFinite(x + y + z)) { nanC++; }
  var l = Math.sqrt(Math.pow(nr.getX(i), 2) + Math.pow(nr.getY(i), 2) + Math.pow(nr.getZ(i), 2)); if (Math.abs(l - 1) > 1e-3) { unit = false; } }
chk(maxSum < 1.5 - 0.05, 'the sharp corner is cut off (corner reach ' + maxSum.toFixed(3) + ' of 1.5)');
chk(maxAbs <= 0.5 + 1e-6, 'nothing sticks out of the box size (' + maxAbs.toFixed(4) + ')');
chk(nanC === 0 && unit, 'no NaN and unit normals');
var flat = 0, flatBad = 0; for (i = 0; i < p.count; i++) { if (Math.abs(Math.abs(p.getZ(i)) - 0.5) < 1e-6 && Math.abs(p.getX(i)) <= 0.4 + 1e-6 && Math.abs(p.getY(i)) <= 0.4 + 1e-6) { flat++; if (Math.abs(Math.abs(nr.getZ(i)) - 1) > 1e-3 || Math.abs(nr.getX(i)) > 1e-3 || Math.abs(nr.getY(i)) > 1e-3) { flatBad++; } } }
chk(flat > 0 && flatBad === 0, 'flat face: vertex normals equal the face axis (' + flat + ' checked, ' + flatBad + ' off)');
var big = ctx.G(0.1, 0.2, 0.3, 5, 2).attributes.position, nb = 0; for (i = 0; i < big.count; i++) { if (!isFinite(big.getX(i) + big.getY(i) + big.getZ(i))) { nb++; } } chk(nb === 0, 'too-big radius is clamped, no NaN');
chk(ctx.G(2, 1, 1, 0.05, 2) === ctx.G(2, 1, 1, 0.05, 2), 'one shared geometry per size');
chk(ctx.G(2, 1, 1, 0.05, 2) !== ctx.G(2, 1, 1, 0.05, 3), 'a different segment count is a different geometry');
var tri = (g.index ? g.index.count : p.count) / 3; chk(tri === 6 * 5 * 5 * 2, 'triangles per box with 2 segments: ' + tri + ' (expected 300)');
chk(ctx.SEG === 2 || ctx.SEG === 3, 'segments are 2 or 3');
chk(/var top = rbox\(1\.7, 0\.1, 0\.95/.test(o3) && /var side1 = rbox\(/.test(o3) && /var side2 = rbox\(/.test(o3), 'desk top and sides are rounded');
chk(/var mon = rbox\(/.test(o3), 'monitors are rounded'); chk(/var back = rbox\(/.test(o3), 'chair backs are rounded');
chk(/var sb = new THREE\.Mesh\(roundedBoxGeo\(/.test(o3) && /var sk = new THREE\.Mesh\(roundedBoxGeo\(/.test(o3) && /var ar = new THREE\.Mesh\(roundedBoxGeo\(/.test(o3), 'sofa seat, back and arms are rounded');
chk(!/var top = box\(/.test(o3), 'no sharp desk top left');
if (bad.length) { console.error('FAIL ' + bad.length + '/' + n + ': ' + bad.join('; ')); process.exit(1); }
console.log('PASS ' + n + '/' + n);
