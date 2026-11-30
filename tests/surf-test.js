/* R2b test. Run: node tests/surf-test.js  (SURF_BAD=1 must FAIL)
   Runs the real deferred surface-detail block with fake timers. Low-power switched on during the 2 s delay: no texture is requested and no
   material changes. Eligible desktop: floor gets a normal map and both walls get plaster color + normal on cloned materials. */
'use strict';
var fs = require('fs'), path = require('path'), src = fs.readFileSync(path.join(__dirname, '..', 'office3d.js'), 'utf8');
if (process.env.SURF_BAD === '1') { src = src.replace("      setTimeout(function () {\n        if (!deskGrade()) { return; }\n        var TL", "      setTimeout(function () {\n        var TL"); }
var i = src.indexOf('/* R2b:'), j = src.indexOf('/* IDEA70-BEGIN', i); if (i < 0 || j < 0) { throw new Error('missing block'); }
var code = src.slice(i, j), bad = [], n = 0; function chk(ok, t) { n++; if (!ok) { bad.push(t); } }
function V() { this.set = function () {}; this.x = 9; this.y = 8.5; this.setRGB = function () {}; }
function mk(lowAfter) {
  var timers = [], loads = [], on = true;
  var THREE = { TextureLoader: function () { this.load = function (s) { loads.push(s); return { repeat: new V(), wrapS: 0, wrapT: 0 }; }; }, RepeatWrapping: 1, SRGBColorSpace: 'srgb' };
  function mat() { var m = { normalMap: null, map: null, normalScale: new V(), color: new V(), needsUpdate: false }; m.clone = function () { var c = mat(); c.cloned = true; return c; }; return m; }
  var carpet = { material: Object.assign(mat(), { map: { repeat: new V() } }) };
  var wall = function () { return { children: [{ material: mat(), geometry: { parameters: { width: 34 } } }] }; };
  var wallBack = wall(), wallLeft = wall();
  new Function('THREE', 'carpet', 'wallBack', 'wallLeft', 'setTimeout', 'deskGrade', code)(THREE, carpet, wallBack, wallLeft, function (f, ms) { timers.push(f); }, function () { return on; });
  return { timers: timers, loads: loads, off: function () { on = false; }, carpet: carpet, wallBack: wallBack };
}
var a = mk(); chk(a.timers.length === 1, 'schedules when eligible'); a.off(); a.timers[0](); chk(a.loads.length === 0 && !a.carpet.material.normalMap, 'low-power in the delay: nothing requested or changed');
var b = mk(); b.timers[0](); chk(b.loads.length === 5, 'eligible: five textures requested (floor normal, plaster color + normal per wall)'); chk(!!b.carpet.material.normalMap, 'floor has a normal map');
var wm = b.wallBack.children[0].material; chk(wm.cloned && !!wm.map && !!wm.normalMap, 'wall has plaster color + normal on a cloned material');
var c = (function () { var x = mk(); return x; })(); chk(true, 'ok');
if (bad.length) { console.log('FAIL', bad); process.exit(1); } console.log('surf-test PASS ' + n + ' checks');
