/* Original procedural office characters (no external assets, no licence issue). Realistic ~7.5-head proportions.
   makeChar({g:'m'|'f', skin, hair, hairStyle, suit, shirt, accent, seed}) -> THREE.Group with .pose(name,t) and .parts */
(function () {
  var T = window.THREE;
  function mat(c, r) { return new T.MeshStandardMaterial({ color: c, roughness: r == null ? 0.8 : r, metalness: 0 }); }
  function mesh(geo, m, x, y, z, sx, sy, sz) { var o = new T.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); if (sx) { o.scale.set(sx, sy, sz); } o.castShadow = true; return o; }
  var SK = [0xf1c8a5, 0xe0ac86, 0xc68863, 0xa06a46, 0x7a4a30, 0x5a3724];
  var HC = [0x1a1512, 0x2b1d14, 0x3d2a1c, 0x5b3a22, 0x111111, 0x6b4a2e];
  var SU = [0x1f2a44, 0x2c4a7a, 0x4a6384, 0x2b2f38, 0x3b4252, 0x2f4a55, 0x6b7380, 0x233a63, 0x55688a, 0x3a3f4a];
  var SH = [0xffffff, 0xc9dcf2, 0xf6d9c4, 0xe6ebf2];
  window.CharPalette = { SK: SK, HC: HC, SU: SU };
  /* Idle life: a blink every 3 to 6 s (about 120 ms) and a 1% chest breath every 4 s. Pure functions of time, so they need no state and can be tested.
     CharLife.on = false (low quality tier) turns both off. */
  var CL = window.CharLife = { on: true, BLINK_S: 0.12, GAP: 4.5, SPREAD: 1.5, BREATH_S: 4, BREATH_K: 0.01, LID_TOP: 1.4, LID_BOT: 0 };
  function clh(k, seed) { var x = Math.sin(k * 12.9898 + (seed + 1) * 78.233) * 43758.5453; return x - Math.floor(x); }
  CL.blink = function (t, seed) { if (!CL.on) { return 0; } var tt = t + (seed || 0) * 1.37, k = Math.floor(tt / CL.GAP), st = k * CL.GAP + clh(k, seed || 0) * CL.SPREAD, u = (tt - st) / CL.BLINK_S; return u >= 0 && u <= 1 ? Math.sin(Math.PI * u) : 0; };
  CL.breath = function (t, seed) { if (!CL.on) { return 0; } return CL.BREATH_K * Math.sin(2 * Math.PI * (t + (seed || 0) * 0.9) / CL.BREATH_S); };
  window.makeChar = function (o) {
    o = o || {}; var f = o.g === 'f', s = (o.seed || 0);
    var skin = mat(o.skin != null ? o.skin : SK[s % SK.length], 0.7), hairM = mat(o.hair != null ? o.hair : HC[(s * 3 + 1) % HC.length], 0.6);
    var suit = mat(o.suit != null ? o.suit : SU[(s * 5 + 2) % SU.length], 0.85), pant = mat(o.pant != null ? o.pant : (o.suit != null ? o.suit : SU[(s * 5 + 2) % SU.length]), 0.85);
    var shirt = mat(o.shirt != null ? o.shirt : SH[(s * 3 + 1) % SH.length], 0.7), acc = mat(o.accent != null ? o.accent : 0xf0762a, 0.5);
    var dark = mat(0x15171c, 0.5), white = mat(0xffffff, 0.4), lip = mat(f ? 0xa8645c : 0x8f5c4c, 0.95);
    function rv(i) { var x = Math.sin((s + 1) * 12.9898 + i * 78.233 + (o.fv || 0) * 0.37) * 43758.5453; return x - Math.floor(x); }
    function rg(i, a, b) { return a + (b - a) * rv(i); }
    var root = new T.Group(), P = {};
    var sw = f ? 0.92 : 1.0;                       // shoulder width factor
    var hip = new T.Group(); hip.position.y = 0.92; root.add(hip); P.hip = hip;
    // torso (jacket): chest + waist
    var torso = new T.Group(); hip.add(torso); P.torso = torso;
    var tp = f ? [[0, -0.08], [0.17, -0.08], [0.175, 0.0], [0.135, 0.15], [0.132, 0.24], [0.15, 0.36], [0.158, 0.46], [0.14, 0.535], [0.07, 0.575], [0, 0.585]]
               : [[0, -0.08], [0.165, -0.08], [0.168, 0.0], [0.15, 0.14], [0.152, 0.24], [0.178, 0.37], [0.188, 0.46], [0.165, 0.535], [0.075, 0.575], [0, 0.585]];
    var tg = new T.LatheGeometry(tp.map(function (p) { return new T.Vector2(p[0], p[1]); }), 28), tm = mesh(tg, suit, 0, 0, 0, 1.12 * sw, 1, 0.70); torso.add(tm);
    torso.add(mesh(new T.CylinderGeometry(0.172, 0.172, 0.02, 24), dark, 0, 0.012, 0, 1.12 * sw, 1, 0.70));   // belt line
    // cloth folds: waist wrinkles, button crease, side pulls
    [-1, 1].forEach(function (d) { for (var q = 0; q < 3; q++) { var fw = mesh(new T.BoxGeometry(0.07, 0.006, 0.01), dark, d * (0.07 + q * 0.025), 0.085 + q * 0.02, 0.097, 0, 0, 0); fw.scale.set(1, 1, 1); fw.rotation.z = d * (0.35 - q * 0.1); fw.material = fw.material.clone ? fw.material : fw.material; torso.add(fw); } });
    torso.add(mesh(new T.BoxGeometry(0.004, 0.16, 0.01), dark, 0.0, 0.16, 0.103));
    // shirt V + tie/blouse
    var sv = mesh(new T.BoxGeometry(0.075, 0.17, 0.02), shirt, 0, 0.50, 0.125); torso.add(sv);
    var lapL = mesh(new T.BoxGeometry(0.045, 0.20, 0.02), suit, -0.062, 0.46, 0.13); lapL.rotation.z = -0.25; torso.add(lapL);
    var lapR = mesh(new T.BoxGeometry(0.045, 0.20, 0.02), suit, 0.062, 0.46, 0.13); lapR.rotation.z = 0.25; torso.add(lapR);
    var tieM = [acc, mat(0x2c4a7a, 0.5), acc, mat(0xffffff, 0.5)][s % 4]; if (!f) { torso.add(mesh(new T.BoxGeometry(0.03, 0.2, 0.012), tieM, 0, 0.42, 0.14)); torso.add(mesh(new T.BoxGeometry(0.036, 0.03, 0.014), tieM, 0, 0.53, 0.138)); } else if (s % 2 === 0) { torso.add(mesh(new T.TorusGeometry(0.055, 0.012, 8, 16), acc, 0, 0.545, 0.05, 1.15, 0.7, 1)); } else { torso.add(mesh(new T.BoxGeometry(0.03, 0.2, 0.012), tieM, 0, 0.42, 0.14)); }
    var pk = mesh(new T.BoxGeometry(0.04, 0.025, 0.01), acc, -0.1, 0.38, 0.13); torso.add(pk);
    // lanyard + badge (orange identity)
    var lan = mesh(new T.BoxGeometry(0.012, 0.26, 0.006), acc, 0.045, 0.45, 0.138); lan.rotation.z = 0.1; torso.add(lan); torso.add(mesh(new T.BoxGeometry(0.045, 0.06, 0.006), white, 0.06, 0.31, 0.142));
    // neck + head
    var neck = new T.Group(); neck.position.set(0, 0.58, 0.005); torso.add(neck); P.neck = neck;
    neck.add(mesh(new T.CylinderGeometry(rg(1, 0.05, 0.057), 0.075, 0.1, 16), skin, 0, 0.02, 0));
    var col1 = mesh(new T.CylinderGeometry(0.062, 0.07, 0.035, 18, 1, true), shirt, 0, 0.0, 0.0); col1.material = shirt.clone(); col1.material.side = T.DoubleSide; neck.add(col1);
    var col2 = mesh(new T.TorusGeometry(0.068, 0.011, 8, 20, Math.PI * 1.35), suit, 0, -0.015, -0.003); col2.rotation.x = Math.PI / 2; col2.rotation.z = Math.PI * 0.825; neck.add(col2);
    torso.add(mesh(new T.SphereGeometry(1, 16, 10), suit, 0, 0.545, -0.005, 0.14 * sw, 0.035, 0.085));          // trapezius slope
    var head = new T.Group(); head.position.set(0, 0.14, 0.01); head.scale.set(1.14, 1.14, 1.14); neck.add(head); P.head = head;
    var prof = [[0, -0.085], [0.03, -0.083], [0.052, -0.068], [0.072, -0.03], [0.085, 0.02], [0.09, 0.07], [0.086, 0.115], [0.068, 0.15], [0.038, 0.17], [0, 0.176]].map(function (p) { return new T.Vector2(p[0] * 0.92, p[1] * 0.95); });
    var hm = mesh(new T.LatheGeometry(prof, 32), skin, 0, -0.005, 0, (f ? 0.94 : 1.04) * rg(18, 0.95, 1.08), 1, 1.1);  head.add(hm);
    var hxs = (f ? 0.94 : 1.04) * 1, hzs = 1.1;
    function surf(x, y) { var pts = prof.map(function (p) { return [p.y - 0.005, p.x]; }), r = 0.0; for (var i = 0; i < pts.length - 1; i++) { var a = pts[i], b = pts[i + 1]; if (y >= a[0] && y <= b[0]) { r = a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]); break; } } var rx = r * hxs, k = Math.max(0, 1 - Math.pow(x / Math.max(rx, 1e-4), 2)); return r * hzs * Math.sqrt(k); }
    var eS = rg(2, 0.0135, 0.0185), eX = rg(3, 0.033, 0.041), eY = 0.052 + rg(4, -0.004, 0.005), bT = f ? rg(5, 0.006, 0.01) : rg(5, 0.009, 0.016), bA = rg(6, -0.22, 0.14), bY = eY + rg(7, 0.018, 0.03), arch = rg(8, 0.0, 0.012);
    var nW = rg(9, 0.011, 0.019), nL = rg(10, 0.017, 0.028), nF = rg(11, 0.012, 0.022), mW = rg(12, 0.024, 0.04), mT = rg(13, 0.0028, 0.0055), mS = rg(14, -0.18, 0.2), mY = -0.03 + rg(15, -0.006, 0.006);
    var lids = [];
    [-1, 1].forEach(function (d) {
      head.add(mesh(new T.SphereGeometry(1, 12, 10), white, d * eX, eY, surf(d * eX, eY) - 0.001, eS, eS * 0.7, 0.01));
      head.add(mesh(new T.SphereGeometry(1, 12, 10), mat(f ? 0x3b2a22 : [0x2a1a10, 0x2f3a2a, 0x3a2a1a, 0x1a1a1a][s % 4], 0.3), d * eX, eY, surf(d * eX, eY) + 0.006, eS * 0.52, eS * 0.52, 0.006));
      var lid = mesh(new T.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), skin, d * eX, eY + eS * 0.35, surf(d * eX, eY + eS * 0.35) - 0.001, eS * 1.1, eS * 0.62, 0.012); head.add(lid); lids.push({ m: lid, y0: lid.position.y, dy: eS * 0.62 });   // upper lid
      head.add(mesh(new T.BoxGeometry(eS * 2.1, 0.0032, 0.004), dark, d * eX, eY + eS * 0.62, surf(d * eX, eY + eS * 0.62) + 0.004));                          // lash line
      var b1 = mesh(new T.BoxGeometry(0.022, bT, 0.01), hairM, d * (eX - 0.009), bY + arch * 0.4, surf(d * (eX - 0.009), bY) + 0.002), b2 = mesh(new T.BoxGeometry(0.022, bT * 0.85, 0.01), hairM, d * (eX + 0.011), bY + arch * 0.2 - bA * 0.012, surf(d * (eX + 0.011), bY) + 0.001);
      b1.rotation.z = d * -bA * 0.7; b2.rotation.z = d * (-bA * 0.7 - 0.25); head.add(b1); head.add(b2);
      head.add(mesh(new T.SphereGeometry(1, 8, 8), skin, d * 0.092, 0.02, 0.0, 0.011 * rg(16, 0.9, 1.3), 0.026 * rg(17, 0.9, 1.25), 0.018));   // ears
    });
    head.add(mesh(new T.SphereGeometry(1, 12, 10), skin, 0, 0.018 + (nL - 0.02) * 0.2, surf(0, 0.018) + 0.003, nW * 0.62, nL, 0.017));                // nose bridge/body
    head.add(mesh(new T.SphereGeometry(1, 10, 8), skin, 0, 0.0 + (nL - 0.02) * 0.1, surf(0, 0.0) + 0.009, nW * 0.9, nW * 0.55, nF * 0.6));                 // nose tip
    [-1, 1].forEach(function (d) { head.add(mesh(new T.SphereGeometry(1, 8, 6), skin, d * nW * 0.85, -0.001, surf(0, -0.001) + 0.007, nW * 0.45, nW * 0.4, 0.01)); });   // nostril wings
    var mo = mesh(new T.CapsuleGeometry(mT, mW, 3, 8), lip, 0, mY, surf(0, mY) - 0.001); mo.rotation.z = Math.PI / 2 + mS * 0.12; head.add(mo);
    var up = mesh(new T.CapsuleGeometry(mT * 0.55, mW * 0.7, 3, 8), lip, 0, mY + mT * 1.1, surf(0, mY + mT * 1.1) - 0.001); up.rotation.z = Math.PI / 2; head.add(up);
    // hair
    var st = o.hairStyle || (f ? ['long', 'bob', 'bun', 'pony'][s % 4] : ['short', 'side', 'crop', 'wave'][s % 4]), hg = new T.Group(); head.add(hg);
    var cap = mesh(new T.SphereGeometry(1, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.43), hairM, 0, 0.055, -0.006, (f ? 0.086 : 0.094), 0.118, 0.112); hg.add(cap);
    if (st === 'side') { hg.add(mesh(new T.SphereGeometry(1, 12, 10), hairM, -0.03, 0.15, 0.06, 0.06, 0.03, 0.05)); }
    if (st === 'wave') { hg.add(mesh(new T.SphereGeometry(1, 12, 10), hairM, 0, 0.168, 0.03, 0.07, 0.035, 0.07)); }
    if (st === 'long') { hg.add(mesh(new T.SphereGeometry(1, 20, 16), hairM, 0, -0.1, -0.06, 0.098, 0.2, 0.07)); }
    if (st === 'bob') { hg.add(mesh(new T.SphereGeometry(1, 20, 16), hairM, 0, -0.02, -0.055, 0.097, 0.115, 0.07)); }
    if (st === 'bun') { hg.add(mesh(new T.SphereGeometry(1, 14, 12), hairM, 0, 0.17, -0.07, 0.045, 0.045, 0.045)); }
    if (st === 'pony') { var pt = mesh(new T.CylinderGeometry(0.02, 0.012, 0.26, 10), hairM, 0, -0.02, -0.12); pt.rotation.x = 0.35; hg.add(pt); }
    // arms
    function arm(d) {
      var sh = new T.Group(); sh.position.set(d * 0.185 * sw, 0.52, 0); torso.add(sh);
      sh.add(mesh(new T.SphereGeometry(0.054, 16, 12), suit, 0, -0.004, 0, 1, 0.78, 1));
      var dk = mat(0x000000, 1); dk.color.copy(suit.color).offsetHSL(0, 0, 0.1); dk.roughness = 0.9;
      sh.add(mesh(new T.CylinderGeometry(0.05, 0.041, 0.27, 16), suit, 0, -0.135, 0));
      var el = new T.Group(); el.position.set(0, -0.27, 0); sh.add(el);
      el.add(mesh(new T.SphereGeometry(0.042, 12, 10), suit, 0, 0, 0));
      var crease = mesh(new T.TorusGeometry(0.042, 0.009, 6, 14), mat(0x000000, 1), 0, 0.0, 0); crease.material.color.copy(suit.color).offsetHSL(0, 0, 0.1); crease.rotation.x = Math.PI / 2; el.add(crease);
      el.add(mesh(new T.CylinderGeometry(0.041, 0.033, 0.25, 16), suit, 0, -0.125, 0));
      el.add(mesh(new T.CylinderGeometry(0.0345, 0.0345, 0.022, 14), shirt, 0, -0.255, 0));
      for (var wq = 0; wq < 2; wq++) { var wr = mesh(new T.TorusGeometry(0.0395 - wq * 0.002, 0.0055, 5, 14), dk, 0, -0.2 + wq * 0.035, 0); wr.rotation.x = Math.PI / 2; el.add(wr); }
      for (var ef = 0; ef < 3; ef++) { var efm = mesh(new T.BoxGeometry(0.04, 0.007, 0.008), dk, 0, 0.0 - ef * 0.02, -0.04); efm.rotation.z = (ef - 1) * 0.35; el.add(efm); }
      var hd = new T.Group(); hd.position.set(0, -0.275, 0); hd.scale.set(1.3, 1.3, 1.3); el.add(hd);
      hd.add(mesh(new T.BoxGeometry(0.068, 0.07, 0.028), skin, 0, -0.037, 0.003));
      hd.add(mesh(new T.SphereGeometry(0.018, 8, 6), skin, 0, -0.005, 0.002));
      for (var fi = 0; fi < 4; fi++) { var fl = 0.05 - Math.abs(fi - 1.4) * 0.004, fg = new T.Group(); fg.position.set(-0.0255 + fi * 0.017, -0.07, 0.004); fg.add(mesh(new T.CapsuleGeometry(0.0085, fl, 3, 6), skin, 0, -fl * 0.5, 0)); var f2 = new T.Group(); f2.position.set(0, -fl, 0); f2.rotation.x = 0.35; f2.add(mesh(new T.CapsuleGeometry(0.0078, 0.03, 3, 6), skin, 0, -0.016, 0)); fg.add(f2); fg.rotation.x = 0.28; hd.add(fg); }
      var th2 = new T.Group(); th2.position.set(d * -0.034, -0.03, 0.01); th2.rotation.z = d * 0.55; th2.rotation.x = 0.2; th2.add(mesh(new T.CapsuleGeometry(0.0105, 0.045, 3, 6), skin, 0, -0.03, 0)); hd.add(th2);
      return { sh: sh, el: el, hd: hd };
    }
    P.aL = arm(-1); P.aR = arm(1);
    // legs
    var dk2 = mat(0x000000, 1); dk2.color.copy(suit.color).offsetHSL(0, 0, 0.1); dk2.roughness = 0.9;
    function leg(d) {
      var th = new T.Group(); th.position.set(d * 0.085, -0.02, 0); hip.add(th);
      th.add(mesh(new T.CylinderGeometry(0.093, 0.07, 0.43, 18), pant, 0, -0.215, 0, 1, 1, 1.05));
      var kn = new T.Group(); kn.position.set(0, -0.43, 0); th.add(kn);
      kn.add(mesh(new T.SphereGeometry(0.07, 12, 10), pant, 0, 0, 0));
      var kc = mesh(new T.TorusGeometry(0.068, 0.01, 6, 14), mat(0x000000, 1), 0, 0, 0.0); kc.material.color.copy(suit.color).offsetHSL(0, 0, 0.1); kc.rotation.x = Math.PI / 2; kn.add(kc);
      kn.add(mesh(new T.CylinderGeometry(0.068, 0.049, 0.42, 16), pant, 0, -0.21, 0));
      kn.add(mesh(new T.CylinderGeometry(0.044, 0.049, 0.05, 16), pant, 0, -0.395, 0));          // trouser hem flare (hides the tube ankle)
      var hr = mesh(new T.TorusGeometry(0.05, 0.006, 5, 14), dk2, 0, -0.36, 0); hr.rotation.x = Math.PI / 2; kn.add(hr);
      kn.add(mesh(new T.BoxGeometry(0.01, 0.4, 0.008), dk2, 0, -0.21, 0.05)); th.add(mesh(new T.BoxGeometry(0.01, 0.4, 0.008), dk2, 0, -0.215, 0.092 * 1.05));
      var ft = new T.Group(); ft.position.set(0, -0.44, 0); kn.add(ft);
      ft.add(mesh(new T.BoxGeometry(0.095, 0.055, 0.26), dark, 0, -0.025, 0.065)); ft.add(mesh(new T.SphereGeometry(0.047, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), dark, 0, -0.005, 0.19, 1, 0.55, 0.8));
      return { th: th, kn: kn, ft: ft };
    }
    P.lL = leg(-1); P.lR = leg(1);
    hip.add(mesh(new T.CylinderGeometry(0.15, 0.15, 0.12, 20), pant, 0, 0.0, 0, 1.25 * sw, 1, 0.8));
    root.P = P; root.userData.hipY = 0.92;
    // poses (angles in radians)
    root.pose = function (name, t) {
      t = t || 0;
      var A = P.aL, B = P.aR, L = P.lL, R = P.lR;
      function z() { [A, B].forEach(function (a) { a.sh.rotation.set(0, 0, 0); a.el.rotation.set(0, 0, 0); }); [L, R].forEach(function (l) { l.th.rotation.set(0, 0, 0); l.kn.rotation.set(0, 0, 0); l.ft.rotation.set(0, 0, 0); }); P.torso.rotation.set(0, 0, 0); P.head.rotation.set(0, 0, 0); P.neck.rotation.set(0, 0, 0); hip.position.y = 0.92; }
      z();
      if (name === 'sit') {                                   // upright, hands on keyboard
        hip.position.y = 0.50; [L, R].forEach(function (l) { l.th.rotation.x = -Math.PI / 2 + 0.05; l.kn.rotation.x = Math.PI / 2 - 0.05; l.ft.rotation.x = 0; });
        [A, B].forEach(function (a, i) { a.sh.rotation.set(-0.55, 0, (i ? -1 : 1) * 0.06); a.el.rotation.x = -1.15 + Math.sin(t * 9 + i * 2) * 0.05; });
        P.head.rotation.x = 0.04;
      } else if (name === 'walk') {
        var w = Math.sin(t * 6), c = Math.cos(t * 6); hip.position.y = 0.92 + Math.abs(c) * 0.012;
        L.th.rotation.x = w * 0.5; R.th.rotation.x = -w * 0.5; L.kn.rotation.x = Math.max(0, -w) * 0.8; R.kn.rotation.x = Math.max(0, w) * 0.8;
        A.sh.rotation.x = -w * 0.4; B.sh.rotation.x = w * 0.4; A.el.rotation.x = -0.25; B.el.rotation.x = -0.25; P.torso.rotation.y = w * 0.06;
      } else if (name === 'carry') {                            // walking with a paper held in front
        var w2 = Math.sin(t * 6); hip.position.y = 0.92 + Math.abs(Math.cos(t * 6)) * 0.012;
        L.th.rotation.x = w2 * 0.5; R.th.rotation.x = -w2 * 0.5; L.kn.rotation.x = Math.max(0, -w2) * 0.8; R.kn.rotation.x = Math.max(0, w2) * 0.8;
        [A, B].forEach(function (a, i) { a.sh.rotation.set(-0.75, 0, (i ? -1 : 1) * 0.12); a.el.rotation.x = -1.0; });
      } else if (name === 'stwork') {                           // standing at someone's desk, leaning in, both hands typing
        P.torso.rotation.x = 0.22; P.head.rotation.x = 0.18;
        [A, B].forEach(function (a, i) { a.sh.rotation.set(-0.85, 0, (i ? -1 : 1) * 0.1); a.el.rotation.x = -1.05 + Math.sin(t * 10 + i * 2.2) * 0.09; });
      } else { /* stand */ A.sh.rotation.z = 0.06; B.sh.rotation.z = -0.06; A.el.rotation.x = -0.12; B.el.rotation.x = -0.12; }
    };
    var pose0 = root.pose; root.pose = function (name, t) { pose0(name, t); var c = CL.blink(t || 0, s), b = CL.breath(t || 0, s); lids.forEach(function (l) { l.m.position.y = l.y0 - l.dy * c; }); torso.scale.set(1 + b, 1 + b, 1 + b); };
    root.traverse(function (n) { if (n.isMesh) { n.receiveShadow = false; } });
    return root;
  };
})();
