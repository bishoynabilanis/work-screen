/* Idea 68 test. Run: node tests/props-test.js   (PROPS_BAD=1 node tests/props-test.js must FAIL)
   Loads the real three.js and the props block from office3d.js. Checks: keyboards and mice are 2 instanced meshes with one per desk,
   no text is ever drawn on the props, a handoff lights the whiteboard glow and shows the sheet and both reset, nothing loads from outside,
   buildDesk has no per-desk keyboard box, and the hooks in ambientLife and walk exist. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm'), root = path.join(__dirname, '..');
var src = fs.readFileSync(path.join(root, 'office3d.js'), 'utf8');
var BAD = !!process.env.PROPS_BAD;
if (BAD) { src = src.replace("x.fillStyle = '#f4f7fb'; x.fillRect(0, 0, w, h);", "x.fillStyle = '#f4f7fb'; x.fillRect(0, 0, w, h); x.fillText('abc', 5, 5);").replace('out.handoff = function () { glowT = clockT; sheetT = clockT; };', 'out.handoff = function () { };').replace('kbI.count = n; msI.count = n;', 'kbI.count = 1; msI.count = 1;').replace('0.85 + g.position.y, g.position.z + 0.3); kbI', '0.85, g.position.z + 0.3); kbI'); }
var a = src.indexOf('IDEA68-BEGIN'), b = src.indexOf('IDEA68-END');
var block = src.slice(src.indexOf('function makeProps', a), src.indexOf('var props = null', a));
var bad = [], n = 0; function chk(ok, t) { n++; if (!ok) { bad.push(t); } }
var ctx = { window: {}, self: {}, console: console }; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, '7-three.min.js'), 'utf8'), ctx);
var T = ctx.THREE || ctx.window.THREE; chk(!!T, 'three.js loads');
var texts = 0;
var c2d = new Proxy({}, { get: function (t, k) { if (k === 'fillText' || k === 'strokeText') { return function () { texts++; }; } return function () {}; }, set: function () { return true; } });
var doc = { createElement: function () { return { width: 0, height: 0, getContext: function () { return c2d; } }; } };
var scene = new T.Scene(), people = {};
for (var i = 0; i < 7; i++) { var g = new T.Group(); g.position.set(i * 2, 0, -3 + i); people['p' + i] = { desk: { group: g } }; }
var mat = function (c) { return new T.MeshBasicMaterial({ color: c }); };
var mk = new Function('THREE', 'window', block + '; return makeProps;');
var props = mk(T, ctx)(T, scene, mat, doc, people);
props.tick(1);
chk(props.kb.isInstancedMesh && props.mouse.isInstancedMesh, 'keyboard and mouse are InstancedMesh');
chk(props.kb.count === 7 && props.mouse.count === 7, 'one keyboard and one mouse per desk (7 desks)');
var inst = 0; scene.traverse(function (o) { if (o.isInstancedMesh) { inst++; } }); chk(inst === 2, 'exactly 2 instanced meshes (2 draw calls)');
people.p7 = { desk: { group: new T.Group() } }; props.tick(2); chk(props.kb.count === 8, 'a new desk gets its own keyboard');
var me = new T.Matrix4(), yv = new T.Vector3(), q0 = new T.Quaternion(), s0 = new T.Vector3();
props.kb.getMatrixAt(0, me); me.decompose(yv, q0, s0); chk(Math.abs(yv.y - 0.85) < 1e-6, 'keyboard sits at 0.85 on a resting desk');
people.p0.desk.group.position.y = 0.05; props.tick(2.1);
props.kb.getMatrixAt(0, me); me.decompose(yv, q0, s0); chk(Math.abs(yv.y - 0.90) < 1e-6, 'keyboard follows a bouncing desk (y 0.90)');
props.mouse.getMatrixAt(0, me); me.decompose(yv, q0, s0); chk(Math.abs(yv.y - 0.90) < 1e-6, 'mouse follows a bouncing desk (y 0.90)');
people.p0.desk.group.position.y = 0; props.tick(2.2); props.kb.getMatrixAt(0, me); me.decompose(yv, q0, s0); chk(Math.abs(yv.y - 0.85) < 1e-6, 'keyboard returns to 0.85 when the desk settles');
chk(texts === 0, 'no text is drawn on any prop (fillText calls: ' + texts + ')');
chk(props.glow.material.opacity === 0 && props.sheet.visible === false, 'idle: glow off and no sheet');
props.tick(10); props.handoff(); props.tick(10.5);
chk(props.glow.material.opacity > 0, 'handoff lights the whiteboard glow');
chk(props.sheet.visible === true, 'handoff shows the printed sheet');
props.tick(17);
chk(props.glow.material.opacity === 0 && props.sheet.visible === false, 'glow and sheet reset after the handoff');
chk(!/loader|fetch|XMLHttp|https?:/i.test(block.replace(/\/\*[\s\S]*?\*\//g, '')), 'props block loads nothing from outside');
var bd = src.slice(src.indexOf('function buildDesk')); bd = bd.slice(0, bd.indexOf('\n  function ', 10) > 0 ? bd.indexOf('\n  function ', 10) : 4000);
chk(!/\bkb\b/.test(bd), 'buildDesk has no per-desk keyboard box');
chk(/props\.tick\(t\)/.test(src) && /props\.handoff\(\)/.test(src), 'hooks in ambientLife and walk exist');
if (BAD) { src = ''; }
console.log(bad.length ? 'FAIL (' + bad.length + '/' + n + '):\n - ' + bad.join('\n - ') : 'PASS ' + n + ' checks');
process.exit(bad.length ? 1 : 0);
