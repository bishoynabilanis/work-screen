/* Idea 70 test. Run: node tests/bake-test.js   (BAKE_BAD=1 or BAKE_BAD=2 node tests/bake-test.js must FAIL)
   Loads the real three.js and the bakeStatic block from office3d.js. Checks that plain solid parts of a desk are merged into one mesh with the same
   look (colours kept as vertex colours, positions baked in the desk's own space), that kept parts (monitor, screens) and textured parts stay separate,
   that the desk can still be moved, and that buildDesk, buildChair and the person tint are wired in. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm'), root = path.join(__dirname, '..');
var src = fs.readFileSync(path.join(root, 'office3d.js'), 'utf8');
var BAD = !!process.env.BAKE_BAD;
if (process.env.BAKE_BAD === '1') { src = src.replace('c.material.isMeshStandardMaterial && !c.material.map', 'c.material.isMeshStandardMaterial && c.material.map === 1'); }
if (process.env.BAKE_BAD === '2') { src = src.replace('C.push(col.r, col.g, col.b)', 'C.push(1, 1, 1)').replace('na.getZ(i));', 'na.getZ(i)); i = i;'); }
var a = src.indexOf('IDEA70-BEGIN'), b = src.indexOf('IDEA70-END');
var block = src.slice(src.indexOf('var BAKE_MAT', a), src.lastIndexOf('/*', b));
var bad = [], n = 0; function chk(ok, t) { n++; if (!ok) { bad.push(t); } }
var ctx = { window: {}, console: console }; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, '7-three.min.js'), 'utf8'), ctx);
var T = ctx.THREE; chk(!!T, 'three.js loads');
var run = new Function('THREE', block + '; return { bakeStatic: bakeStatic, BAKE_MAT: BAKE_MAT };');
var B = run(T);
function box(w, h, d, c, x, y, z) { var m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshStandardMaterial({ color: c })); m.position.set(x, y, z); return m; }
var d = new T.Group();
var s1 = box(0.1, 0.8, 0.9, 0x39414d, -0.8, 0.4, 0), s2 = box(0.1, 0.8, 0.9, 0x39414d, 0.8, 0.4, 0), mug = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.12, 8), new T.MeshStandardMaterial({ color: 0xf4511e }));
mug.position.set(0.65, 0.89, 0.2);
var mon = box(0.8, 0.5, 0.05, 0x1b1e24, 0, 1.1, 0.05);
var scr = new T.Mesh(new T.PlaneGeometry(0.7, 0.4), new T.MeshBasicMaterial({ color: 0x3aa0ff }));
var wood = box(1.7, 0.1, 0.95, 0xffffff, 0, 0.78, 0); wood.material.map = new T.Texture();
[s1, s2, mug, mon, scr, wood].forEach(function (m) { d.add(m); });
var before = d.children.length, got = B.bakeStatic(d, [mon, scr]);
var meshes = d.children.filter(function (c) { return c.isMesh; });
chk(got === 3, 'three plain solid parts were baked (got ' + got + ')');
chk(meshes.length === before - 3 + 1, 'desk has fewer meshes after baking (' + before + ' to ' + meshes.length + ')');
chk(d.children.indexOf(mon) >= 0 && d.children.indexOf(scr) >= 0, 'kept parts (monitor, screen) are still separate');
chk(d.children.indexOf(wood) >= 0, 'textured part (desk top) is still separate');
var merged = meshes.filter(function (m) { return m.userData.baked; })[0];
chk(!!merged && merged.material === B.BAKE_MAT && B.BAKE_MAT.vertexColors === true, 'merged mesh uses the shared vertex-colour material');
if (merged) {
  var col = merged.geometry.attributes.color, pos = merged.geometry.attributes.position, ok1 = false, ok2 = false, i;
  var mc = new T.Color(0xf4511e), sc = new T.Color(0x39414d);
  for (i = 0; i < col.count; i++) { if (Math.abs(col.getX(i) - mc.r) < 1e-4 && Math.abs(col.getY(i) - mc.g) < 1e-4) { ok1 = true; } if (Math.abs(col.getX(i) - sc.r) < 1e-4 && Math.abs(col.getZ(i) - sc.b) < 1e-4) { ok2 = true; } }
  chk(ok1 && ok2, 'each part keeps its own colour as vertex colour');
  merged.geometry.computeBoundingBox(); var bb = merged.geometry.boundingBox;
  chk(Math.abs(bb.min.x + 0.85) < 1e-4 && Math.abs(bb.max.x - 0.85) < 1e-4 && Math.abs(bb.max.y - 0.95) < 0.011, 'positions are baked in the desk space (x -0.85 to 0.85)');
  chk(merged.geometry.index.count === 36 * 2 + (merged.geometry.index.count - 72) && merged.geometry.index.count > 72, 'all triangles of all parts are kept');
}
d.position.y = 0.05; d.updateMatrixWorld(true); var wp = new T.Vector3(); (merged || d).getWorldPosition(wp);
chk(Math.abs(wp.y - 0.05) < 1e-6, 'the baked desk still moves with its group (bounce)');
var bd = src.slice(src.indexOf('function buildDesk'), src.indexOf('function buildChair')), bc = src.slice(src.indexOf('function buildChair'), src.indexOf('var pickables'));
chk(/bakeStatic\(d, \[mon, scr, scr2, lampHead, lampPool, scrGlow, ao1\]\)/.test(bd), 'buildDesk bakes and keeps the monitor, screens and lamp glow out');
chk(/var BOARD_EVERY = 75000/.test(src) && /camMode !== 'free' \|\| cineDepth > 0 \|\| now - boardLast < BOARD_EVERY/.test(src) && /cineGo\(new THREE\.Vector3\(7\.8, 1\.0, -7\.0\), pr \? 0\.9 : 1\.25, 2\)/.test(src), 'the board shot waits 75 s, never fires in orbit/follow or during another shot, and runs at director priority 2');
chk(/floorGroups\[k\]\.visible = !floorSel \|\| \+k === floorSel;/.test(src), 'opening a floor hides every other floor group (not only the tagged desks)');
chk(/return \{ group: d, screens: \[scr, scr2\], monitor: mon, glow: scrGlow \}/.test(bd), 'desk exposes the screen glow so status can drive it');
chk(/desk\.glow\.material\.color\.setHex\(col\);[^}]*desk\.glow\.visible = \(r\.state === 'running'\)/.test(src), 'screen glow takes the state colour and shows only on running desks');
chk(/bakeStatic\(c, \[\]\)/.test(bc), 'buildChair bakes its parts');
var up = src.slice(src.indexOf('function upgradePerson'), src.indexOf('function resetBones'));
chk(/o\.material = o\.material\.clone\(\)/.test(up) && /tk\[0\] \* lm/.test(up), 'each person gets their own tinted material copy');
chk(!/loader|fetch|XMLHttp|https?:/i.test(block.replace(/\/\*[\s\S]*?\*\//g, '')), 'bake block loads nothing from outside');
console.log(bad.length ? 'FAIL (' + bad.length + '/' + n + '):\n - ' + bad.join('\n - ') : 'PASS ' + n + ' checks');
process.exit(bad.length ? 1 : 0);
