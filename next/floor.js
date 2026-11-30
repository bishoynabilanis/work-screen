(function () {
  var Q = new URLSearchParams(location.search), H = (location.hash || '').slice(1);
  var FLOORS = {
    4: { dept: 'content', title: 'Content', cols: 3, rows: 2, accent: 0x2a9d8f },
    8: { dept: 'qa', title: 'QA and review', cols: 5, rows: 3, accent: 0x3a7bd5 }
  };
  var FN = +(Q.get('f') || 4), F = FLOORS[FN];
  var host = document.getElementById('c'), lab = document.getElementById('lab');
  var renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  host.appendChild(renderer.domElement);
  var scene = new THREE.Scene(); scene.background = new THREE.Color(0xdfe7ee);
  var cam = new THREE.PerspectiveCamera(52, 1, 0.1, 200);
  function M(c, r, m) { return new THREE.MeshStandardMaterial({ color: c, roughness: r == null ? 0.8 : r, metalness: m || 0 }); }
  function B(w, h, d, mat, x, y, z, par) { var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; (par || scene).add(m); return m; }
  function cv(w, h, fn) { var c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), c); var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

  /* room size from the desk grid */
  var PX = 3.7, PZ = 4.2, W = F.cols * PX + 5, D = F.rows * PZ + 6.5;
  var X0 = 0, X1 = W, Z0 = 0, Z1 = D, WH = 4.2;

  /* herringbone wood floor */
  var wood = cv(512, 512, function (x) {
    x.fillStyle = '#b9824f'; x.fillRect(0, 0, 512, 512);
    for (var j = 0; j < 16; j++) for (var i = 0; i < 16; i++) {
      var s = (i + j) % 2, hue = 28 + ((i * 7 + j * 13) % 9), l = 44 + ((i * 5 + j * 11) % 12);
      x.save(); x.translate(i * 32 + 16, j * 32 + 16); x.rotate(s ? Math.PI / 4 : -Math.PI / 4);
      x.fillStyle = 'hsl(' + hue + ',48%,' + l + '%)'; x.fillRect(-22, -5, 44, 10); x.strokeStyle = 'rgba(60,30,10,.35)'; x.strokeRect(-22, -5, 44, 10); x.restore();
    }
  });
  wood.wrapS = wood.wrapT = THREE.RepeatWrapping; wood.repeat.set(W / 3, D / 3);
  var fl = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.55 }));
  fl.rotation.x = -Math.PI / 2; fl.position.set(W / 2, 0, D / 2); fl.receiveShadow = true; scene.add(fl);

  /* walls: back (windows, z=0), left (x=0) solid, right (x=W) solid, front open for the camera */
  var wallM = M(0xe9e6df, 0.95);
  function skyline() { return cv(512, 256, function (x) {
    var g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#9fc8ee'); g.addColorStop(1, '#e6f1fa'); x.fillStyle = g; x.fillRect(0, 0, 512, 256);
    for (var i = 0; i < 26; i++) { var w = 22 + (i * 17) % 30, h = 50 + (i * 53) % 130, bx = i * 21 - 10; x.fillStyle = 'hsl(212,' + (10 + i % 5 * 4) + '%,' + (58 + i % 4 * 6) + '%)'; x.fillRect(bx, 256 - h, w, h);
      x.fillStyle = 'rgba(255,255,255,.35)'; for (var k = 0; k < h / 14; k++) x.fillRect(bx + 4, 256 - h + 5 + k * 14, w - 8, 3); }
  }); }
  var sky = skyline(), skyM = new THREE.MeshBasicMaterial({ map: sky });
  var nw = Math.floor((W - 2) / 3.4);
  B(W, 0.9, 0.3, wallM, W / 2, 0.45, 0); B(W, WH - 3.5, 0.3, wallM, W / 2, WH - (WH - 3.5) / 2, 0);
  for (var i = 0; i <= nw; i++) { B(0.18, 2.6, 0.3, M(0xf4f2ee), 1 + i * (W - 2) / nw, 2.2, 0.02); }
  var glass = new THREE.Mesh(new THREE.PlaneGeometry(W - 1.6, 2.6), skyM); glass.position.set(W / 2, 2.2, -0.12); scene.add(glass);
  var sky2 = new THREE.Mesh(new THREE.PlaneGeometry(W + 60, 40), new THREE.MeshBasicMaterial({ map: sky })); sky2.position.set(W / 2, 14, -30); scene.add(sky2);
  B(0.3, WH, D, wallM, 0, WH / 2, D / 2); B(0.3, WH, D, wallM, W, WH / 2, D / 2);
  B(W, 0.12, 0.35, M(0x7a5a3a), W / 2, 0.06, 0.2);
  /* wall art */
  B(0.06, 1.3, 2.2, M(0x23262c), 0.2, 2.3, D * 0.55); B(0.05, 1.1, 2.0, M(0xf4511e), 0.24, 2.3, D * 0.55);
  /* ceiling beam hint + pendant lamps */
  for (var i = 0; i < F.cols; i++) for (var j = 0; j < F.rows; j++) {
    var px = 3.6 + i * PX + 0.9, pz = 4.5 + j * PZ;
    var cord = B(0.02, 1.2, 0.02, M(0x222), px, WH - 0.6, pz); var sh = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10, 0, Math.PI * 2, 0, Math.PI / 1.6), new THREE.MeshStandardMaterial({ color: 0xf6f2ea, emissive: 0xffe6b0, emissiveIntensity: 0.6, side: THREE.DoubleSide })); sh.position.set(px, WH - 1.3, pz); scene.add(sh);
  }
  /* lights */
  scene.add(new THREE.HemisphereLight(0xeef4ff, 0xb08a60, 0.85));
  var sun = new THREE.DirectionalLight(0xfff1d8, 1.7); sun.position.set(W * 0.7, 14, -8); sun.target.position.set(W / 2, 0, D / 2); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); var sc = sun.shadow.camera; sc.left = -W; sc.right = W; sc.top = D; sc.bottom = -D; sc.near = 1; sc.far = 60; sun.shadow.bias = -0.0004;

  /* desks, zone, laptops */
  var feedStaff = [], desks = [];
  function deskAt(x, z, accent) {
    var g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
    var top = B(2.6, 0.08, 1.1, M(0xc5cad0, 0.5), 0, 0.76, 0, g);
    B(0.08, 0.74, 1.0, M(0x6b7078), -1.2, 0.37, 0, g); B(0.08, 0.74, 1.0, M(0x6b7078), 1.2, 0.37, 0, g);
    B(2.4, 0.5, 0.04, M(0x8a9098), 0, 0.5, 0.5, g);
    /* laptop: base + screen */
    B(0.62, 0.025, 0.42, M(0x2a2d33, 0.4, 0.5), 0, 0.82, 0.12, g);
    var lid = B(0.62, 0.42, 0.02, M(0x1a1c20), 0, 1.04, -0.12, g); lid.rotation.x = -0.18;
    var scr = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.36), new THREE.MeshBasicMaterial({ color: 0x4a90d9 })); scr.position.set(0, 1.04, -0.105); scr.rotation.x = -0.18; scr.rotation.y = 0; g.add(scr);
    var scrB = scr.clone(); scrB.rotation.y = Math.PI; scrB.position.z = -0.135; g.add(scrB);
    /* keyboard + mouse, clearly visible */
    B(0.5, 0.02, 0.17, M(0x15171b), 0.0, 0.83, 0.38, g); B(0.07, 0.02, 0.11, M(0x15171b), 0.5, 0.83, 0.34, g);
    /* orange lamp */
    var lm = M(0xf0762a, 0.5); B(0.1, 0.02, 0.1, lm, -1.0, 0.81, 0.1, g); var arm = B(0.02, 0.45, 0.02, lm, -1.0, 1.02, 0.1, g); arm.rotation.z = 0.35; var hd = B(0.22, 0.06, 0.12, lm, -0.88, 1.24, 0.1, g); hd.rotation.z = 0.35;
    /* plant */
    var pot = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.1, 8), M(0xe8e4dc)); pot.position.set(1.0, 0.85, 0.1); g.add(pot); var lf = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), M(0x3f8f4a)); lf.position.set(1.0, 0.98, 0.1); g.add(lf);
    /* chair */
    var cg = new THREE.Group(); cg.position.set(0, 0, -0.95); g.add(cg);
    B(0.55, 0.08, 0.55, M(0x23262c), 0, 0.5, 0, cg); B(0.52, 0.65, 0.08, M(0x23262c), 0, 0.88, -0.28, cg); B(0.06, 0.45, 0.06, M(0x555a66), 0, 0.25, 0, cg); B(0.5, 0.05, 0.5, M(0x3a3e48), 0, 0.03, 0, cg);
    return g;
  }
  var zx0 = 3.0, zz0 = 3.2;
  var zone = new THREE.Mesh(new THREE.PlaneGeometry(F.cols * PX + 1.4, F.rows * PZ + 0.4), new THREE.MeshStandardMaterial({ color: F.accent, transparent: true, opacity: 0.55, roughness: 0.9 }));
  zone.rotation.x = -Math.PI / 2; zone.position.set(zx0 + (F.cols * PX + 1.4) / 2 - 0.4, 0.012, zz0 + (F.rows * PZ + 0.4) / 2 - 0.2); scene.add(zone);
  var ztx = cv(512, 128, function (x) { x.fillStyle = 'rgba(255,255,255,.85)'; x.font = '600 56px system-ui'; x.textAlign = 'left'; x.fillText(F.title, 12, 84); });
  var zt = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.05), new THREE.MeshBasicMaterial({ map: ztx, transparent: true })); zt.rotation.x = -Math.PI / 2; zt.position.set(zx0 + 2.4, 0.02, zz0 + F.rows * PZ - 0.5); scene.add(zt);

  /* lounge corner: round table, chairs, sofa */
  var LX = W - 4.2, LZ = D - 3.2;
  var rug = new THREE.Mesh(new THREE.PlaneGeometry(6, 4.4), M(0xcfc5b4, 1)); rug.rotation.x = -Math.PI / 2; rug.position.set(LX, 0.015, LZ); scene.add(rug);
  var tb = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.06, 24), M(0xf4f2ee, 0.4)); tb.position.set(LX, 0.72, LZ); tb.castShadow = true; scene.add(tb); B(0.1, 0.7, 0.1, M(0x333), LX, 0.36, LZ);
  [[-1.2, 0], [1.2, 0], [0, 1.2]].forEach(function (p, i) { var c = new THREE.Group(); c.position.set(LX + p[0], 0, LZ + p[1]); c.rotation.y = Math.atan2(-p[0], -p[1]); scene.add(c); B(0.55, 0.08, 0.55, M(0xf2efe8), 0, 0.46, 0, c); B(0.55, 0.6, 0.08, M(0xf2efe8), 0, 0.8, 0.28, c); [[-.22, -.22], [.22, -.22], [-.22, .22], [.22, .22]].forEach(function (l) { B(0.04, 0.44, 0.04, M(0x888), l[0], 0.22, l[1], c); }); });
  var sofa = new THREE.Group(); sofa.position.set(LX, 0, D - 0.9); scene.add(sofa); B(2.8, 0.45, 1.0, M(0x20242c), 0, 0.3, 0, sofa); B(2.8, 0.7, 0.25, M(0x20242c), 0, 0.7, 0.4, sofa); B(0.28, 0.65, 1.0, M(0x20242c), -1.4, 0.5, 0, sofa); B(0.28, 0.65, 1.0, M(0x20242c), 1.4, 0.5, 0, sofa);
  /* bookshelf with plants on the left wall */
  var sh = new THREE.Group(); sh.position.set(0.5, 0, 2.2); scene.add(sh); B(0.5, 2.2, 2.4, M(0x6b4a30), 0, 1.1, 0, sh);
  for (var r = 0; r < 4; r++) for (var k = 0; k < 8; k++) B(0.3, 0.38, 0.2, M([0xd04a3a, 0x3a7bd0, 0xe0b040, 0x3fa070, 0x8a5ac0, 0xf2f2ec][(r + k * 2) % 6]), 0.16, 0.35 + r * 0.5, -1.0 + k * 0.28, sh);
  function plant(x, z, s) { var p = new THREE.Group(); p.position.set(x, 0, z); scene.add(p); var po = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * s, 0.22 * s, 0.5 * s, 12), M(0xe8e4dc)); po.position.y = 0.25 * s; po.castShadow = true; p.add(po); for (var i = 0; i < 6; i++) { var l = new THREE.Mesh(new THREE.SphereGeometry(0.28 * s, 10, 8), M(0x3f8f4a + i * 0x020200)); l.position.set(Math.cos(i * 1.1) * 0.2 * s, (0.7 + i * 0.12) * s, Math.sin(i * 1.1) * 0.2 * s); l.castShadow = true; p.add(l); } }
  plant(W - 1, 1.2, 1.4); plant(1.2, D - 1.2, 1.2); plant(W - 8.5, 1.0, 1.0);

  /* coffee bar */
  B(2.2, 0.95, 0.6, M(0xe9e4da), W - 3.2, 0.48, 0.7); B(0.35, 0.35, 0.3, M(0x2b2b30), W - 3.6, 1.12, 0.7);

  /* people: real CC0 glb characters, seated */
  var FEMALE = ' سلمى ليلى دعاء آية دينا هالة نهى رشا مروة شهد هدى سلوى ياسمين سمر جيهان منى رنا هبة كوثر إيمان سارة لبنى نيرة ريم ';
  var staff = [];
  fetch('../feed.json').then(function (r) { return r.json(); }).then(function (f) { staff = f.staff.filter(function (s) { return s.dept === F.dept; }); layoutPeople(); }).catch(function () { staff = []; for (var i = 0; i < F.cols * F.rows; i++) staff.push({ id: 's' + i, name: 'موظف ' + (i + 1), title: 'مهمة', state: 'working' }); layoutPeople(); });
  var tpl = {}, people = [], L = null;
  function loadScr(src, ok) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = ok; document.head.appendChild(s); }
  function loadParts(key, n, cnt, ok) { if (n >= cnt) { ok(); return; } loadScr('../o3g_' + key + '_' + n + '.js?v=6', function () { loadParts(key, n + 1, cnt, ok); }); }
  var ARMX = +(Q.get('ax') || 0.2), FOREX = +(Q.get('fx') || -1.0);
  var WX = new THREE.Vector3(1, 0, 0), WZ = new THREE.Vector3(0, 0, 1);
  function wrot(g, bone, ax, ang) { if (!bone || !bone.parent) return; g.updateMatrixWorld(true); var pq = new THREE.Quaternion(); bone.parent.getWorldQuaternion(pq); var qw = new THREE.Quaternion().setFromAxisAngle(ax, ang); bone.quaternion.copy(pq.clone().invert().multiply(qw).multiply(pq).multiply(bone.quaternion)); }
  function seat(g, b) { ['Left', 'Right'].forEach(function (sd, i) { var sg = i === 0 ? 1 : -1; wrot(g, b[sd + 'UpLeg'], WX, -1.5); wrot(g, b[sd + 'Leg'], WX, 1.5); wrot(g, b[sd + 'Foot'], WX, -0.1); wrot(g, b[sd + 'Arm'], WZ, sg * -1.3); wrot(g, b[sd + 'Arm'], WX, ARMX); wrot(g, b[sd + 'ForeArm'], WX, FOREX); }); wrot(g, b.Spine, WX, -0.08); }
  function initChars(done) {
    loadScr('../o3loaders.js?v=1', function () {
      L = window.O3Loaders; var loader = new L.GLTFLoader(); loader.setMeshoptDecoder(L.MeshoptDecoder);
      var keys = [['businessman', 5], ['woman', 5], ['man', 5]], i = 0;
      (function nx() { if (i >= keys.length) { done(); return; } var k = keys[i++]; loadParts(k[0], 0, k[1], function () { var b64 = (window.O3Models || {})[k[0]]; if (!b64) { nx(); return; } var bin = atob(b64), u = new Uint8Array(bin.length); for (var q = 0; q < bin.length; q++) u[q] = bin.charCodeAt(q); loader.parse(u.buffer, '', function (gl) { tpl[k[0]] = gl; nx(); }, function () { nx(); }); }); })();
    });
  }
  var slots = [];
  for (var j = 0; j < F.rows; j++) for (var i = 0; i < F.cols; i++) slots.push({ x: zx0 + 1.2 + i * PX + 0.9, z: zz0 + 0.6 + j * PZ });
  slots.forEach(function (s) { deskAt(s.x, s.z + 1.0, F.accent); });
  function label(txt, role, st) { var e = document.createElement('div'); e.className = 'pill ' + st; e.innerHTML = '<b>' + txt + '</b><i>' + role + '</i>'; lab.appendChild(e); return e; }
  var v = new THREE.Vector3();
  function layoutPeople() {
    initChars(function () {
      staff.slice(0, slots.length).forEach(function (s, idx) {
        var fem = FEMALE.indexOf(' ' + s.name + ' ') >= 0, key = fem ? 'woman' : (idx % 2 ? 'businessman' : 'man'); var t = tpl[key] || tpl.businessman; if (!t) return;
        var inst = L.SkeletonUtils.clone(t.scene); var bb = new THREE.Box3().setFromObject(inst); var hgt = bb.max.y - bb.min.y; var sc2 = 1.7 / hgt; inst.scale.setScalar(sc2);
        var g = new THREE.Group(); g.add(inst); var sl = slots[idx]; g.position.set(sl.x, 0, sl.z + 0.05); g.rotation.y = 0; scene.add(g);
        var b = {}; inst.traverse(function (o) { if (o.isBone) b[o.name] = o; if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
        g.updateMatrixWorld(true); seat(g, b); g.updateMatrixWorld(true); var hp=new THREE.Vector3(); b.Hips.getWorldPosition(hp); inst.position.y -= (hp.y - 0.62); inst.position.z += 0.0; g.updateMatrixWorld(true);
        var bb2 = new THREE.Box3().setFromObject(inst); inst.position.y -= 0.0;
        people.push({ g: g, inst: inst, b: b, s: s, el: label(s.name, s.title, s.state === 'done' ? 'done' : (s.state === 'waiting' ? 'wait' : 'run')), sl: sl });
      });
      window.__ready = true;
    });
  }
  var stT = 0;
  function frame(t) {
    var w = innerWidth, h = innerHeight; if (renderer.domElement.width !== w) { renderer.setSize(w, h, false); renderer.domElement.style.width='100%'; renderer.domElement.style.height='100%'; cam.aspect = w / h; cam.updateProjectionMatrix(); }
    people.forEach(function (p, i) { var fa = [p.b.LeftForeArm, p.b.RightForeArm]; });
    var mode = H || 'work';
    if (mode === 'top') { cam.fov = 45; cam.position.set(W / 2, Math.max(W, D) * 1.18, D / 2 + 0.01); cam.lookAt(W / 2, 0, D / 2 - 0.3); }
    else if (mode === 'work') { cam.fov = 52; cam.position.set(W - 1.0, 3.4, D + 5.5); cam.lookAt(W * 0.38, 0.9, D * 0.3); }
    else { var p = mode.split(',').map(Number); cam.fov = p[0]; cam.position.set(p[1], p[2], p[3]); cam.lookAt(p[4], p[5], p[6]); }
    cam.updateProjectionMatrix();
    renderer.render(scene, cam);
    people.forEach(function (p) { v.set(p.sl.x, 1.95, p.sl.z + 0.0).project(cam); var vis = v.z < 1 && v.x > -1 && v.x < 1 && v.y > -1 && v.y < 1; p.el.style.display = vis ? '' : 'none'; p.el.style.left = ((v.x + 1) / 2 * innerWidth) + 'px'; p.el.style.top = ((1 - v.y) / 2 * innerHeight) + 'px'; });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  var fl2 = document.getElementById('fl'); [9, 8, 7, 6, 5, 4, 3, 2, 1].forEach(function (n) { var b = document.createElement('button'); b.textContent = n + (n === FN ? ' ●' : ''); if (n === FN) b.className = 'on'; fl2.appendChild(b); });
})();
