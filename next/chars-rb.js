/* Realistic office people: Microsoft Rocketbox "Business" avatars (MIT licence, github.com/microsoft/Microsoft-Rocketbox).
   Replaces window.makeChar from chars.js with the same small interface: makeChar(opts) -> THREE.Group with .pose(name, t) ('stand' | 'sit' | 'walk' | 'carry').
   The models load once (next/models/*.glb), each person is a skinned clone. Poses turn bones toward target directions (no animation files).
   If the models cannot load, the procedural people from chars.js are used, so the screen is never empty. Pure helpers are exposed on window.RBChars for tests. */
(function (root) {
  'use strict';
  var T = root.THREE, L = root.O3Loaders, orig = root.makeChar;
  if (!T || !L || !orig) { return; }
  var FILES = { m: ['m1', 'm3', 'm2'], f: ['f1', 'f2'] }, ALL = ['m1', 'm3', 'm2', 'f1', 'f2'], HEIGHT = 1.76;
  var BASE = (function () { var s = root.document && root.document.currentScript; return (s && s.src ? s.src.replace(/[^\/]*$/, '') : '') + 'models/'; })();
  var st = { done: false, ok: false, tpl: {}, waiters: [] };
  function finish(ok) { st.done = true; st.ok = ok; var w = st.waiters; st.waiters = []; w.forEach(function (f) { f(ok); }); }
  function ready(f) { if (st.done) { f(st.ok); } else { st.waiters.push(f); } }
  function load() {
    if (root.__rbFail) { finish(false); return; }
    var gl = new L.GLTFLoader(); gl.setMeshoptDecoder(L.MeshoptDecoder); var left = ALL.length, bad = false;
    ALL.forEach(function (k) {
      fetch(BASE + k + '.glb').then(function (r) { if (!r.ok) { throw new Error('http ' + r.status); } return r.arrayBuffer(); }).then(function (buf) {
        gl.parse(buf, '', function (g) { st.tpl[k] = g.scene; if (--left === 0) { finish(!bad); } }, function () { bad = true; if (--left === 0) { finish(false); } });
      }).catch(function () { bad = true; if (--left === 0) { finish(false); } });
    });
  }
  function norm(n) { return String(n || '').replace(/[\s_.]/g, '').toLowerCase(); }
  var SIDES = ['l', 'r'], KEYS = {};
  SIDES.forEach(function (s) { ['thigh', 'calf', 'foot', 'toe0', 'clavicle', 'upperarm', 'forearm', 'hand', 'finger2'].forEach(function (b) { KEYS['bip01' + s + b] = s + ':' + b; }); });
  KEYS.bip01pelvis = 'root'; KEYS.bip01head = 'head';
  var CHILD = { thigh: 'calf', calf: 'foot', foot: 'toe0', upperarm: 'forearm', forearm: 'hand', hand: 'finger2' };
  var V = function (x, y, z) { return new T.Vector3(x, y, z).normalize(); };
  /* Target bone directions for a pose, in person space: +Y up, +Z forward, sx = +1 on the person's left. null keeps the bone as in the T-pose. */
  function targets(name, t, sx) {
    var o = {};
    ['l', 'r'].forEach(function (sd) {
      var kk = sd === 'l' ? 1 : -1, ph = sd === 'l' ? 0 : Math.PI, d = kk * sx;
      if (name === 'sit') {
        o[sd + ':thigh'] = V(d * 0.1, -0.06, 1); o[sd + ':calf'] = V(d * 0.02, -1, -0.04); o[sd + ':foot'] = null;
        var ty = Math.sin(t * 9 + (sd === 'l' ? 0 : 2)) * 0.05;
        o[sd + ':upperarm'] = V(d * 0.2, -0.95, 0.22); o[sd + ':forearm'] = V(d * 0.1, -0.32 + ty, 0.94); o[sd + ':hand'] = V(d * 0.08, -0.3 + ty, 0.95);
      } else if (name === 'stwork') {
        var by2 = Math.sin(t * 10 + (sd === 'l' ? 0 : 2.2)) * 0.09;
        o[sd + ':thigh'] = null; o[sd + ':calf'] = null; o[sd + ':foot'] = null;
        o[sd + ':upperarm'] = V(d * 0.1, -0.66, 0.75); o[sd + ':forearm'] = V(d * 0.1, 0.32 + by2, 0.95); o[sd + ':hand'] = V(d * 0.08, 0.3 + by2, 0.95);
      } else if (name === 'walk' || name === 'carry') {
        var phi = t * 6 + ph, a = 0.5 * Math.sin(phi), flex = Math.max(0, Math.cos(phi)) * 0.8, c = a - flex;
        o[sd + ':thigh'] = V(d * 0.03, -Math.cos(a), Math.sin(a)); o[sd + ':calf'] = V(d * 0.02, -Math.cos(c), Math.sin(c)); o[sd + ':foot'] = null;
        if (name === 'walk') { var sw = -0.4 * Math.sin(phi); o[sd + ':upperarm'] = V(d * 0.12, -Math.cos(sw), Math.sin(sw)); o[sd + ':forearm'] = V(d * 0.1, -Math.cos(sw + 0.35), Math.sin(sw + 0.35)); o[sd + ':hand'] = V(d * 0.08, -Math.cos(sw + 0.35), Math.sin(sw + 0.35)); }
        else { o[sd + ':upperarm'] = V(d * 0.1, -0.85, 0.5); o[sd + ':forearm'] = V(-d * 0.3, -0.12, 0.95); o[sd + ':hand'] = V(-d * 0.3, -0.12, 0.95); }
      } else {
        o[sd + ':thigh'] = null; o[sd + ':calf'] = null; o[sd + ':foot'] = null;
        o[sd + ':upperarm'] = V(d * 0.1, -1, 0); o[sd + ':forearm'] = V(d * 0.06, -1, 0.1); o[sd + ':hand'] = V(d * 0.05, -1, 0.1);
      }
    });
    return o;
  }
  function build(o, g) {
    var list = FILES[o.g === 'f' ? 'f' : 'm'], key = list[Math.abs(o.seed | 0) % list.length];
    var scene = L.SkeletonUtils.clone(st.tpl[key]), m = new T.Group(); m.add(scene); g.add(m);
    scene.traverse(function (n) { if (n.isMesh) { n.frustumCulled = false; n.castShadow = true; n.receiveShadow = false; } });
    var bones = [], by = {};
    scene.traverse(function (n) { if (n.isBone) { bones.push(n); var kk = KEYS[norm(n.name)]; if (kk) { by[kk] = n; n.userData.rbKey = kk; } } });
    var gi = new T.Matrix4(), M = new T.Matrix4(), P = new T.Vector3(), Q = new T.Quaternion(), S = new T.Vector3();
    function rel(n) { g.updateWorldMatrix(true, true); gi.copy(g.matrixWorld).invert(); return M.multiplyMatrices(gi, n.matrixWorld); }
    /* size: head bone height + 0.11 m of head above it, scaled to HEIGHT */
    rel(by.head).decompose(P, Q, S); var k0 = HEIGHT / (P.y + 0.11); m.scale.setScalar(k0);
    function bind() {
      bones.forEach(function (n) { var r = n.userData.rb = n.userData.rb || {}; rel(n).decompose(P, Q, S); r.bp = P.clone(); r.bq = Q.clone(); r.lq = n.quaternion.clone(); r.lp = n.position.clone(); r.pq0 = null; if (!(n.parent && n.parent.isBone)) { rel(n.parent).decompose(P, Q, S); r.pq0 = Q.clone(); } if (n.userData.rbKey === 'root') { r.pinv = new T.Matrix4().copy(rel(n.parent)).invert(); } });
      Object.keys(by).forEach(function (kk) { var b = kk.split(':')[1], c = CHILD[b]; if (c) { var cb = by[kk.split(':')[0] + ':' + c]; by[kk].userData.rb.dir = cb.userData.rb.bp.clone().sub(by[kk].userData.rb.bp).normalize(); } });
    }
    bind();
    var la = by['l:upperarm'].userData.rb.bp, ra = by['r:upperarm'].userData.rb.bp, sx = la.x > ra.x ? 1 : -1;
    var hipBind = by.root.userData.rb.bp.y, footY = by['l:foot'].userData.rb.bp.y, calfLen = by['l:calf'].userData.rb.bp.distanceTo(by['l:foot'].userData.rb.bp);
    var sitY = footY + calfLen + 0.02, cur = {}, dq = new T.Quaternion(), wq = new T.Quaternion(), iq = new T.Quaternion(), tmp = new T.Vector3();
    /* idle life: the model has eyelid bones (EyeBlinkTop / EyeBlinkBottom) and a chest bone; CharLife (chars.js) gives the blink and breath amounts */
    var CL = root.CharLife, lidB = [], chest = null, seed = o.seed | 0, ZA = new T.Vector3(0, 0, 1), lq = new T.Quaternion();
    bones.forEach(function (n) { var nn = norm(n.name); if (/eyeblinktop$/.test(nn)) { lidB.push({ n: n, top: true, sd: 1 }); } else if (/eyeblinkbottom$/.test(nn)) { lidB.push({ n: n, top: false, sd: 1 }); } else if (/^bip01spine2$/.test(nn)) { chest = n; } });
    /* The two sides (and the models) have mirrored lid-bone axes, so the turn direction is found per bone: the top lid has to move down in front of the eye, the bottom lid up. */
    lidB.forEach(function (l) { rel(l.n).decompose(P, Q, S); var zx = new T.Vector3(0, 0, 1).applyQuaternion(Q).x, sg = zx < 0 ? -1 : 1; l.sd = l.top ? sg : -sg; });
    function life(t) {
      var c = CL ? CL.blink(t, seed) : 0, b = CL ? CL.breath(t, seed) : 0;
      lidB.forEach(function (l) { if (c > 0) { l.n.quaternion.multiply(lq.setFromAxisAngle(ZA, (l.top ? CL.LID_TOP : CL.LID_BOT) * l.sd * c)); } });
      if (chest) { chest.scale.setScalar(1 + b); }
    }
    var info = { key: key, height: HEIGHT, hip: hipBind, sitHip: sitY, sx: sx };
    /* Sit <-> stand/walk is eased over TRANS seconds on the character's own clock (no pop). Stand-up: pelvis rises first, then the legs and arms follow; sit-down is the reverse
       (legs first, pelvis lowers last). Other changes (stand <-> walk) stay instant, as before; so does the first pose of a new character (spawn). Pure maths on the bone targets; the pose itself is unchanged. */
    var TRANS = 0.8, tr = null, lastName = null, lastT = null, clk = 0, lastTg = null, lastDy = 0, lastDz = 0;
    function ss(x) { x = x < 0 ? 0 : (x > 1 ? 1 : x); return x * x * (3 - 2 * x); }
    function mixTg(a, b, k) { var o = {}; Object.keys(b).forEach(function (n) { var u = a[n], v = b[n]; var bd = by[n] && by[n].userData.rb.dir; if (u === null && bd) { u = bd; } if (v === null && bd) { v = bd; } /* null = the bone's bind direction, so it blends instead of snapping */
        o[n] = (u && v) ? tmp.copy(u).lerp(v, k).normalize().clone() : (k < 0.5 ? (u === undefined ? v : u) : v); }); return o; }
    function pose(name, t) {
      t = t || 0; var step = lastT === null ? 0 : Math.max(0, Math.min(0.1, t - lastT)); lastT = t; clk += step;
      var tg = targets(name, t, sx), dy = 0, dz = 0;
      if (name === 'sit') { dy = sitY - hipBind; } else if (name === 'stwork') { dz = 0.05; } else if (name === 'walk' || name === 'carry') { dy = Math.abs(Math.cos(t * 6)) * 0.012; }
      if (lastName !== null && name !== lastName && (name === 'sit' || lastName === 'sit') && lastTg && clk > 0.2) { tr = { t0: clk, up: lastName === 'sit', tg: lastTg, dy: lastDy, dz: lastDz }; }
      lastName = name; var rawTg = tg, rawDy = dy, rawDz = dz;
      if (tr) {
        var x = (clk - tr.t0) / TRANS;
        if (x >= 1) { tr = null; } else {
          var lim = ss(tr.up ? (x - 0.2) / 0.8 : x / 0.8), pel = ss(tr.up ? x / 0.8 : (x - 0.2) / 0.8);
          tg = mixTg(tr.tg, tg, lim); dy = tr.dy + (dy - tr.dy) * pel; dz = tr.dz + (dz - tr.dz) * pel;
        }
      }
      lastTg = rawTg; lastDy = rawDy; lastDz = rawDz;
      bones.forEach(function (n) {
        var r = n.userData.rb, pq = n.parent && n.parent.isBone ? cur[n.parent.id] : r.pq0, kk = n.userData.rbKey, spec = kk ? tg[kk] : undefined;
        if (spec !== undefined && r.dir) {
          if (spec === null) { wq.copy(r.bq); } else { dq.setFromUnitVectors(r.dir, spec); wq.copy(dq).multiply(r.bq); }
          iq.copy(pq).invert(); n.quaternion.copy(iq).multiply(wq);
        } else { n.quaternion.copy(r.lq); }
        if (kk === 'root') { tmp.copy(r.bp); tmp.y += dy; tmp.z += dz; tmp.applyMatrix4(r.pinv); n.position.copy(tmp); }
        cur[n.id] = (cur[n.id] || new T.Quaternion()).copy(pq).multiply(n.quaternion);
      });
      life(t || 0);
    }
    return { pose: pose, info: info, by: by, m: m, scene: scene };
  }
  root.makeChar = function (o) {
    o = o || {}; var g = new T.Group(), impl = null, pend = { n: 'stand', t: 0 };
    g.userData.hipY = 0.92;
    g.pose = function (n, t) { pend.n = n; pend.t = t || 0; if (impl) { impl.pose(n, pend.t); } };
    ready(function (ok) {
      if (ok) { try { impl = build(o, g); g.userData.rb = impl; } catch (e) { impl = null; root.__rbErr = String(e && e.stack || e); } }
      if (!impl) { var p = orig(o); g.add(p); g.P = p.P; impl = { pose: function (n, t) { p.pose(n, t); } }; }
      impl.pose(pend.n, pend.t);
    });
    return g;
  };
  root.RBChars = { targets: targets, ready: ready, state: st, FILES: FILES, ALL: ALL, HEIGHT: HEIGHT, norm: norm };
  load();
})(typeof self !== 'undefined' ? self : this);
