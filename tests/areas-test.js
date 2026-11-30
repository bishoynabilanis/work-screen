/* Idea 71 test (rest area + area tabs). Run: node tests/areas-test.js   (AREAS_BAD=1, 2, 3 or 4 node tests/areas-test.js must FAIL)
   Runs the real lounge block and the real tabs block from office3d.js with the real three.js and a small page stub. Checks: the lounge sits on the floor and clear of every desk block and
   the offices, costs only a handful of meshes (baked), has its label and zone entry; five tabs exist, each tap moves the camera to the right place, the chosen tab gets a tick and
   aria-selected, touching the scene clears it; the CSS keeps 44px touch size and 14px text. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm'), root = path.join(__dirname, '..');
var src = fs.readFileSync(path.join(root, 'office3d.js'), 'utf8'), css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
var M = process.env.AREAS_BAD;
if (M === '1') { src = src.replace("else if (k === 'mgr') { flyTo(new THREE.Vector3(11.5, 0, -3.6), 3.2); }", "else if (k === 'mgr') { flyTo(new THREE.Vector3(11.5, 0, 9), 3.2); }"); }
if (M === '2') { src = src.replace(/var LX = [\d.]+, LZ = [\d.]+/, 'var LX = 14.3, LZ = 12.0'); }
if (M === '4') { src = src.replace('floorBar.appendChild(areaBar);', "(host.querySelector('.o3-stage') || host).appendChild(areaBar);"); }
if (M === '5') { src = src.replace('sofa(1.0, 1.9, 0, 0x4a5a78); sofa(1.0, -1.9, Math.PI, 0xc2410c);', 'sofa(1.0, 1.9, Math.PI, 0x4a5a78); sofa(1.0, -1.9, 0, 0xc2410c);'); }
if (M === '3') { css = css.replace('min-height: 44px !important; min-width: 44px !important', 'min-height: 30px !important; min-width: 30px !important'); }
var bad = [], n = 0; function chk(ok, t) { n++; if (!ok) { bad.push(t); } }
function between(a, b) { var i = src.indexOf(a), j = src.indexOf(b); chk(i > 0 && j > i, 'marker ' + a); return i > 0 && j > i ? src.slice(i, src.lastIndexOf('/*', j)) : ''; }
var ctx = { window: {}, console: console }; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, '7-three.min.js'), 'utf8'), ctx);
var T = ctx.THREE; chk(!!T, 'three.js loads');
// pieces from the real file
var bakeBlock = src.slice(src.indexOf('var BAKE_MAT'), src.lastIndexOf('/*', src.indexOf('IDEA70-END')));
var loungeBlock = between('IDEA71-LOUNGE-BEGIN', 'IDEA71-LOUNGE-END').replace(/^[^\n]*\n/, '');
var tabsBlock = between('IDEA71-AREAS-BEGIN', 'IDEA71-AREAS-END').replace(/^[^\n]*\n/, '');
var FEED = JSON.parse(fs.readFileSync(path.join(root, 'feed.json'), 'utf8')), COUNT = {}; FEED.staff.forEach(function (m) { COUNT[m.dept] = (COUNT[m.dept] || 0) + 1; });
var FPm = /var FP = \{ x0: ([-\d.]+), x1: ([-\d.]+), z0: ([-\d.]+), z1: ([-\d.]+) \}/.exec(src), FP = { x0: +FPm[1], x1: +FPm[2], z0: +FPm[3], z1: +FPm[4] };
var LXZ = /var LX = ([\d.]+), LZ = ([\d.]+)/.exec(src), LXv = +LXZ[1], LZv = +LXZ[2];
var CELL = +/var CELL = ([\d.]+)/.exec(src)[1], ROW = +/ROW = ([\d.]+)/.exec(src)[1];
var BLOCKS = {}; /var BLOCKS = \{([\s\S]*?)\n  \};/.exec(src)[1].replace(/(\w+): \{ x: ([\d.]+), z: ([\d.]+), cols: (\d+) \}/g, function (m, k, x, z, c) { BLOCKS[k] = { x: +x, z: +z, cols: +c }; return m; });
chk(Object.keys(BLOCKS).length === 8, 'desk blocks read from the file: ' + Object.keys(BLOCKS).length);
// ---- lounge
var scene = new T.Scene(), zoneInfo = {}, plants = [], labels = [], flights = [], errs = [];
function mat(c) { return new T.MeshStandardMaterial({ color: c }); }
var fakeDoc = { createElement: function () { var e = { cls: '', attrs: {}, kids: [], on: {}, classList: { toggle: function (c, v) { e.cl = e.cl || {}; e.cl[c] = v; } }, setAttribute: function (k, v) { e.attrs[k] = String(v); }, getAttribute: function (k) { return e.attrs[k]; }, appendChild: function (k) { e.kids.push(k); }, addEventListener: function (t, f) { e.on[t] = f; } }; Object.defineProperty(e, 'className', { get: function () { return e.cls; }, set: function (v) { e.cls = v; } }); return e; } };
var labelLayer = fakeDoc.createElement();
function flyTo(v, z) { flights.push({ x: v.x, z: v.z, zoom: z }); }
var runL = new Function('THREE', 'document', 'scene', 'zoneInfo', 'mat', 'plant', 'labelLayer', 'flyTo', 'noteErr', bakeBlock + '\n' + 'var people = {}; var built = true;\n' + (function () { return ''; })() + loungeBlock);
runL(T, fakeDoc, scene, zoneInfo, mat, function (x, z) { plants.push([x, z]); }, labelLayer, flyTo, function (e, w) { errs.push(w + ': ' + (e && e.message)); });
chk(errs.length === 0, 'lounge builds without error ' + errs.join(' | '));
var Z = zoneInfo.lounge; chk(!!Z, 'zone entry for the lounge');
if (Z) {
  chk(Z.name === 'الاستراحة' && Z.el && Z.el.textContent === 'الاستراحة', 'lounge label text is الاستراحة');
  chk(Z.el && Z.el.cls === 'o3-zone', 'lounge label uses the zone label class');
  // on the floor: the footprint is read from FP in office3d.js (the carpet is 1 unit smaller each way)
  chk(Z.cx - Z.w / 2 >= FP.x0 + 0.5 && Z.cx + Z.w / 2 <= FP.x1 - 0.5 && Z.cz - Z.d / 2 >= FP.z0 + 0.5 && Z.cz + Z.d / 2 <= FP.z1 - 0.5, 'lounge is inside the floor');
  // clear of every desk block (block box = desks plus half a cell of margin) and of the offices (z < -1.5)
  var hit = [];
  Object.keys(BLOCKS).forEach(function (k) { var b = BLOCKS[k], rows = Math.ceil((COUNT[k] || 0) / b.cols), x0 = b.x - CELL / 2, x1 = b.x + (b.cols - 1) * CELL + CELL / 2, z0 = b.z - ROW / 2, z1 = b.z + (rows - 1) * ROW + ROW / 2; if (Z.cx + Z.w / 2 > x0 && Z.cx - Z.w / 2 < x1 && Z.cz + Z.d / 2 > z0 && Z.cz - Z.d / 2 < z1) { hit.push(k); } });
  chk(hit.length === 0, 'lounge does not overlap desk blocks: ' + hit.join(','));
  chk(Z.cz - Z.d / 2 > -1.5, 'lounge is clear of the offices');
}
var group = scene.children[0], meshes = 0; if (group) { group.traverse(function (o) { if (o.isMesh) { meshes++; } }); }
chk(!!group && meshes > 0 && meshes <= 8, 'lounge costs at most 8 meshes after baking (got ' + meshes + ')');
chk(plants.length === 2, 'two plants');
// sofas must face the coffee table (table at local z 0; the sofa back sits at local +z, so the back points to world z = cos(ry))
var sofaCalls = []; loungeBlock.replace(/sofa\(([-\d.]+), ([-\d.]+), (Math\.PI|0),/g, function (m, x, z, r) { sofaCalls.push({ z: +z, ry: r === '0' ? 0 : Math.PI }); return m; });
chk(sofaCalls.length === 2 && sofaCalls.every(function (c) { return c.z * Math.cos(c.ry) < 0 ? false : true; }) === true && sofaCalls.every(function (c) { return (c.z > 0) === (Math.cos(c.ry) > 0); }), 'both sofas face the coffee table (backs away from it)');
// plants keep clear of the ping-pong table (table centre x LX-2.4, half width 0.75, half length 1.35) by at least 0.8
chk(plants.every(function (q) { var dx = Math.max(0, Math.abs(q[0] - (LXv - 2.4)) - 0.75), dz = Math.max(0, Math.abs(q[1] - LZv) - 1.35); return Math.sqrt(dx * dx + dz * dz) >= 0.8; }), 'plants are not touching the ping-pong table');
chk(/IDEA71-LOUNGE-END/.test(src) && !/FLOOR\.lounge|FLOOR\['lounge'\]/.test(src), 'lounge has no floor number (always visible)');
// ---- tabs
var host = fakeDoc.createElement(); var stage = fakeDoc.createElement(); host.querySelector = function () { return stage; };
var canvasWrap = { clientWidth: 390, clientHeight: 800 }; var calls = [], el = fakeDoc.createElement();
function userTouch() { calls.push('touch'); } function setCamMode(m) { calls.push('mode:' + m); } function resetView() { calls.push('reset'); }
zoneInfo.meet = { cx: 17.1, cz: -4.25 };
var runT = new Function('THREE', 'document', 'host', 'canvasWrap', 'zoneInfo', 'flyTo', 'userTouch', 'setCamMode', 'resetView', 'el', 'window', 'floorBar', tabsBlock + '\nreturn { bar: areaBar, btns: areaBtns, tabs: AREA_TABS };');
var W = {}; var floorBar = fakeDoc.createElement(); var tb = runT(T, fakeDoc, host, canvasWrap, zoneInfo, flyTo, userTouch, setCamMode, resetView, el, W, floorBar);
chk(tb.tabs.map(function (t) { return t[0]; }).join() === 'all,work,lounge,meet,mgr', 'five tabs in order');
chk(tb.bar.attrs.role === 'tablist' && floorBar.kids.indexOf(tb.bar) >= 0, 'tab bar is a tablist inside the floors menu');
function tap(k) { flights.length = 0; calls.length = 0; tb.btns[k].on.click(); return flights[0]; }
var f = tap('lounge'); chk(f && Math.abs(f.x - LXv) < 0.01 && Math.abs(f.z - LZv) < 0.01 && f.zoom <= 2, 'lounge tab flies to the lounge (zoom ' + (f && f.zoom) + ')');
chk(tb.btns.lounge.attrs['aria-selected'] === 'true' && /^\u2713 /.test(tb.btns.lounge.textContent), 'chosen tab has aria-selected and a tick');
chk(tb.btns.work.attrs['aria-selected'] === 'false' && tb.btns.work.textContent === 'الشغل', 'other tabs have no tick');
f = tap('mgr'); chk(f && f.x === 11.5 && f.z === -3.6, 'manager tab flies to the manager office');
f = tap('meet'); chk(f && Math.abs(f.x - 17.1) < 0.01 && f.z === -3.6, 'meeting tab flies to the meeting room');
f = tap('work'); chk(f && f.x === 13.5 && f.z === 14, 'work tab flies to the desks');
tap('all'); chk(calls.indexOf('reset') >= 0 && flights.length === 0, 'overview tab resets the view');
chk(calls.indexOf('touch') >= 0 && calls.indexOf('mode:free') >= 0, 'a tap hands control to free camera');
tap('lounge'); el.on.pointerdown(); chk(tb.btns.lounge.attrs['aria-selected'] === 'false' && tb.btns.lounge.textContent === 'الاستراحة', 'touching the scene clears the chosen tab');
chk(typeof W.__o3Area === 'function', 'window.__o3Area exists for deep links');
chk(/floorBar\.appendChild\(areaBar\)/.test(src), 'tabs live inside the floors menu (which the labels already avoid), not loose over the scene');
// ---- css
var cs = css.slice(css.indexOf('IDEA71-AREAS-CSS')), mh = /\.o3-areas button \{[^}]*min-height: (\d+)px/.exec(cs), fs2 = /\.o3-areas button \{[^}]*font: 700 (\d+)px/.exec(cs);
chk(mh && +mh[1] >= 44, 'tab height at least 44px (got ' + (mh && mh[1]) + ')');
chk(fs2 && +fs2[1] >= 14, 'tab text at least 14px');
chk(/aria-selected="true"\]/.test(cs) && /font-weight: 800/.test(cs), 'chosen tab also changes weight and border, not colour only');
if (bad.length) { console.log('FAIL ' + bad.length + ' of ' + n + ':\n - ' + bad.join('\n - ')); process.exit(1); }
console.log('areas-test PASS ' + n + ' checks');
