/* R8 test. Run: node tests/typing-test.js  (TYPING_BAD=1 must FAIL)
   Runs the real wrot and the real seated-arm block from office3d.js on a small bone rig for 600 frames. Both forearms must move,
   stay within a bounded angle of the seated pose, and return to it (no accumulation). */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm'), root = path.join(__dirname, '..');
var src = fs.readFileSync(path.join(root, 'office3d.js'), 'utf8');
if (process.env.TYPING_BAD === '1') { src = src.replace("if (r.sitQ) { for (var qn in r.sitQ) { b[qn].quaternion.copy(r.sitQ[qn]); } }\n", ''); }
var w0 = src.indexOf('function wrot('), w1 = src.indexOf('function seatPose');
var s0 = src.indexOf("var b = r.bones, run = r.state === 'running';"), s1 = src.indexOf('if (b.Head) { b.Head.rotation.x = b.Head.userData.br.x; }');
var ctx = { console: console }; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, '7-three.min.js'), 'utf8'), ctx);
var T = ctx.THREE, bad = [], n = 0; function chk(ok, t) { n++; if (!ok) { bad.push(t); } }
var run = new Function('THREE', 'var WX = new THREE.Vector3(1,0,0);' + src.slice(w0, w1) + '; return function (r, tt) { ' + src.slice(s0, s1) + ' };');
var step = run(T);
function bone(par) { var o = new T.Object3D(); if (par) { par.add(o); } return o; }
var root3 = new T.Group(), hips = bone(root3), la = bone(hips), lf = bone(la), ra = bone(hips), rf = bone(ra);
la.quaternion.setFromAxisAngle(new T.Vector3(0, 0, 1), 0.4); ra.quaternion.setFromAxisAngle(new T.Vector3(0, 0, 1), -0.4);
lf.quaternion.setFromAxisAngle(new T.Vector3(1, 0, 0), -1.2); rf.quaternion.setFromAxisAngle(new T.Vector3(1, 0, 0), -1.2);
var r = { person: { group: root3 }, bones: { LeftArm: la, LeftForeArm: lf, RightArm: ra, RightForeArm: rf }, state: 'unknown', fidPh: 0.3, sitQ: {} };
['LeftArm', 'LeftForeArm', 'RightArm', 'RightForeArm'].forEach(function (k) { r.sitQ[k] = r.bones[k].quaternion.clone(); });
['unknown', 'running', 'blocked'].forEach(function (st) {
  r.state = st; var maxL = 0, maxR = 0, minL = 9, minR = 9;
  for (var f = 0; f < 600; f++) {
    step(r, f / 30);
    var al = lf.quaternion.angleTo(r.sitQ.LeftForeArm), ar = rf.quaternion.angleTo(r.sitQ.RightForeArm);
    maxL = Math.max(maxL, al); maxR = Math.max(maxR, ar);
  }
  chk(maxL > 0.02, st + ': left forearm moves'); chk(maxR > 0.02, st + ': right forearm moves');
  chk(maxL < 0.2 && maxR < 0.2, st + ': motion bounded (' + maxL.toFixed(3) + ',' + maxR.toFixed(3) + ')');
});
if (bad.length) { console.log('FAIL', bad); process.exit(1); }
console.log('typing-test PASS ' + n + ' checks');
