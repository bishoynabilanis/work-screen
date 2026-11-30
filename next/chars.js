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
  window.makeChar = function (o) {
    o = o || {}; var f = o.g === 'f', s = (o.seed || 0);
    var skin = mat(o.skin != null ? o.skin : SK[s % SK.length], 0.7), hairM = mat(o.hair != null ? o.hair : HC[(s * 3 + 1) % HC.length], 0.6);
    var suit = mat(o.suit != null ? o.suit : SU[(s * 5 + 2) % SU.length], 0.85), pant = mat(o.pant != null ? o.pant : (o.suit != null ? o.suit : SU[(s * 5 + 2) % SU.length]), 0.85);
    var shirt = mat(o.shirt != null ? o.shirt : SH[(s * 3 + 1) % SH.length], 0.7), acc = mat(o.accent != null ? o.accent : 0xf0762a, 0.5);
    var dark = mat(0x15171c, 0.5), white = mat(0xffffff, 0.4), lip = mat(f ? 0xb5524f : 0x9a5a4a, 0.6);
    var root = new T.Group(), P = {};
    var sw = f ? 0.92 : 1.0;                       // shoulder width factor
    var hip = new T.Group(); hip.position.y = 0.92; root.add(hip); P.hip = hip;
    // torso (jacket): chest + waist
    var torso = new T.Group(); hip.add(torso); P.torso = torso;
    var tp = f ? [[0, -0.08], [0.17, -0.08], [0.175, 0.0], [0.135, 0.15], [0.132, 0.24], [0.15, 0.36], [0.158, 0.46], [0.14, 0.535], [0.07, 0.575], [0, 0.585]]
               : [[0, -0.08], [0.165, -0.08], [0.168, 0.0], [0.15, 0.14], [0.152, 0.24], [0.178, 0.37], [0.188, 0.46], [0.165, 0.535], [0.075, 0.575], [0, 0.585]];
    var tg = new T.LatheGeometry(tp.map(function (p) { return new T.Vector2(p[0], p[1]); }), 28), tm = mesh(tg, suit, 0, 0, 0, 1.12 * sw, 1, 0.70); torso.add(tm);
    torso.add(mesh(new T.CylinderGeometry(0.172, 0.172, 0.02, 24), dark, 0, 0.012, 0, 1.12 * sw, 1, 0.70));   // belt line
    if (f) { torso.add(mesh(new T.CylinderGeometry(0.19, 0.2, 0.2, 24, 1, true), pant, 0, -0.1, 0, 1.12, 1, 0.74)); }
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
    neck.add(mesh(new T.CylinderGeometry(0.048, 0.055, 0.1, 14), skin, 0, 0.03, 0));
    var head = new T.Group(); head.position.set(0, 0.17, 0.01); neck.add(head); P.head = head;
    var prof = [[0, -0.085], [0.03, -0.083], [0.052, -0.068], [0.072, -0.03], [0.085, 0.02], [0.09, 0.07], [0.086, 0.115], [0.068, 0.15], [0.038, 0.17], [0, 0.176]].map(function (p) { return new T.Vector2(p[0] * 0.92, p[1] * 0.95); });
    var hm = mesh(new T.LatheGeometry(prof, 32), skin, 0, -0.005, 0, f ? 0.94 : 1.04, 1, 1.1); head.add(hm);
    [-1, 1].forEach(function (d) {
      head.add(mesh(new T.SphereGeometry(1, 10, 8), white, d * 0.036, 0.052, 0.088, 0.016, 0.011, 0.01));
      head.add(mesh(new T.SphereGeometry(1, 10, 8), dark, d * 0.036, 0.052, 0.097, 0.0085, 0.0085, 0.006));
      head.add(mesh(new T.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), skin, d * 0.036, 0.058, 0.088, 0.018, 0.012, 0.012));
      var br = mesh(new T.BoxGeometry(0.04, f ? 0.006 : 0.011, 0.01), hairM, d * 0.036, f ? 0.076 : 0.073, 0.093); br.rotation.z = d * -0.08; head.add(br);
      head.add(mesh(new T.SphereGeometry(1, 8, 8), skin, d * 0.092, 0.02, 0.0, 0.012, 0.026, 0.018));            // ears
    });
    head.add(mesh(new T.SphereGeometry(1, 10, 8), skin, 0, 0.012, 0.102, 0.012, 0.02, 0.016));                    // nose
    head.add(mesh(new T.CapsuleGeometry(0.006, f ? 0.03 : 0.026, 3, 8), lip, 0, -0.03, 0.095)); head.children[head.children.length - 1].rotation.z = Math.PI / 2;
    head.add(mesh(new T.SphereGeometry(1, 8, 6), skin, 0, 0.004, 0.106, 0.021, 0.008, 0.01));                     // mouth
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
      sh.add(mesh(new T.SphereGeometry(0.05, 12, 10), suit, 0, 0, 0));
      sh.add(mesh(new T.CapsuleGeometry(0.043, 0.20, 6, 12), suit, 0, -0.13, 0));
      var el = new T.Group(); el.position.set(0, -0.27, 0); sh.add(el);
      el.add(mesh(new T.CapsuleGeometry(0.038, 0.19, 6, 12), suit, 0, -0.12, 0));
      el.add(mesh(new T.CylinderGeometry(0.037, 0.037, 0.03, 12), shirt, 0, -0.245, 0));
      var hd = new T.Group(); hd.position.set(0, -0.28, 0); el.add(hd);
      hd.add(mesh(new T.BoxGeometry(0.07, 0.075, 0.03), skin, 0, -0.04, 0.005));
      for (var fi = 0; fi < 4; fi++) { var fg = mesh(new T.CapsuleGeometry(0.0085, 0.05, 3, 6), skin, -0.026 + fi * 0.0175, -0.115, 0.008); hd.add(fg); }
      var th2 = mesh(new T.CapsuleGeometry(0.0095, 0.04, 3, 6), skin, d * -0.04, -0.06, 0.012); th2.rotation.z = d * 0.5; hd.add(th2);
      return { sh: sh, el: el, hd: hd };
    }
    P.aL = arm(-1); P.aR = arm(1);
    // legs
    function leg(d) {
      var th = new T.Group(); th.position.set(d * 0.085, -0.02, 0); hip.add(th);
      th.add(mesh(new T.CapsuleGeometry(0.075, 0.30, 6, 12), pant, 0, -0.2, 0, 1, 1, 1.05));
      var kn = new T.Group(); kn.position.set(0, -0.43, 0); th.add(kn);
      kn.add(mesh(new T.CapsuleGeometry(0.058, 0.34, 6, 12), pant, 0, -0.22, 0));
      var ft = new T.Group(); ft.position.set(0, -0.47, 0); kn.add(ft);
      ft.add(mesh(new T.BoxGeometry(0.095, 0.06, 0.25), dark, 0, -0.02, 0.06));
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
      } else { /* stand */ A.sh.rotation.z = 0.06; B.sh.rotation.z = -0.06; A.el.rotation.x = -0.12; B.el.rotation.x = -0.12; }
    };
    root.traverse(function (n) { if (n.isMesh) { n.receiveShadow = false; } });
    return root;
  };
})();
