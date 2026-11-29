/* 3D office scene (three.js). Plain-language statuses only. Data comes from app.js via Office3D.update(feed). */
(function () {
  'use strict';
  var host = document.getElementById('office3d');
  if (!host) { return; }
  function plainFallback(msg) {
    host.classList.remove('o3-active'); document.documentElement.classList.remove('o3-on');
    host.classList.add('o3-failed');
    var lv = document.getElementById('listView'); if (lv) { lv.open = true; }
    var h = host.querySelector('.o3-hint'); if (h) { h.hidden = false; h.textContent = msg; }
  }
  if (typeof THREE === 'undefined') { plainFallback('المشهد ثلاثي الأبعاد مش متاح دلوقتي، عرضنا القائمة بدله.'); return; }

  var CELL = 2.4, ROW = 3.0;
  var BLOCKS = {
    content: { x: 0, z: 0, cols: 3 },
    trend: { x: 9.6, z: 0, cols: 3 },
    video: { x: 19.2, z: 0, cols: 3 },
    jessica: { x: 0, z: 8, cols: 3 },
    seo: { x: 9.6, z: 8, cols: 3 },
    tools: { x: 19.2, z: 8, cols: 3 },
    mail: { x: 0, z: 16, cols: 3 },
    qa: { x: 9.6, z: 16, cols: 5 }
  };
  var ACCENT = { content: 0xf4511e, trend: 0x8e6bd8, video: 0xe0508b, jessica: 0x2bb0a0, seo: 0xe8a53a, tools: 0x4a8fe8, mail: 0x55b36a, qa: 0x35c6b4, mgr: 0xf4511e };
  var STATE_COLOR = { running: 0x3aa0ff, waiting: 0xf6c453, done: 0x4ade80, blocked: 0xf87171, unknown: 0x9aa0aa };
  var SHIRTS = [0x3b5b7a, 0x6b3f4f, 0x2f6b5b, 0x7a5a2f, 0x4b4a7a, 0x7d828c, 0xa3472f, 0x2e3a4b, 0x556b3a, 0x8a4b6b];
  var SKINS = [0xe3b08a, 0xd29a72, 0xc58b62, 0xedc29d, 0xb97d57];
  var HAIRS = [0x1c1a19, 0x2a1d16, 0x3a2a20, 0x161616, 0x4a3526];

  function hashStr(s) { var h = 7; for (var i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) % 100003; } return h; }

  var canvasWrap = host.querySelector('.o3-canvas');
  var labelLayer = host.querySelector('.o3-labels');
  var chipsEl = host.querySelector('.o3-chips');
  var hint = host.querySelector('.o3-hint');

  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  } catch (e) { plainFallback('المشهد ثلاثي الأبعاد مش شغال على جهازك، عرضنا القائمة بدله.'); return; }
  host.classList.add('o3-active'); document.documentElement.classList.add('o3-on');
  function setHH() { var hd = document.querySelector('header'); document.documentElement.style.setProperty('--hh', (hd ? hd.offsetHeight : 64) + 'px'); }
  setHH(); window.addEventListener('resize', setHH);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0xdfeaf5, 1);
  var lowGpu = (window.devicePixelRatio || 1) > 2 || /iPhone|iPod/.test(navigator.userAgent || '');
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  canvasWrap.appendChild(renderer.domElement);

  var scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xdfeaf5, 60, 120);
  var hemi = new THREE.HemisphereLight(0xffffff, 0xb8c4d0, 0.95);
  scene.add(hemi);

  /* Step 1 lighting: Poly Haven studio_small_09 (CC0) as image-based light */
  try {
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
    if (window.__ENV) {
      var E = window.__ENV, bin = atob(E.b64), u8 = new Uint8Array(bin.length), k;
      for (k = 0; k < bin.length; k++) { u8[k] = bin.charCodeAt(k); }
      var tex = new THREE.DataTexture(new Uint16Array(u8.buffer), E.w, E.h, THREE.RGBAFormat, THREE.HalfFloatType);
      tex.mapping = THREE.EquirectangularReflectionMapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
      var pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(tex).texture; tex.dispose(); pm.dispose();
      hemi.intensity = 0.8;
    }
  } catch (e) { /* lighting stays as before */ }
  var winMats = [], cityLights = [], lampGlows = [];
  /* Idea 61: weather overlays. All hidden until a valid, fresh weather.json is read from our own site. */
  var rainPlanes = [], tempShown = null, cloudSprites = [], rainMat = null;
  (function () {
    try {
      var rc = document.createElement('canvas'); rc.width = 128; rc.height = 256; var rx = rc.getContext('2d');
      rx.strokeStyle = 'rgba(235,245,255,0.75)'; rx.lineWidth = 2;
      for (var q = 0; q < 26; q++) { var x0 = (q * 53) % 128, y0 = (q * 97) % 256; rx.beginPath(); rx.moveTo(x0, y0); rx.lineTo(x0 - 5, y0 + 34 + (q % 4) * 8); rx.stroke(); }
      var rt = new THREE.CanvasTexture(rc);
      rainMat = new THREE.MeshBasicMaterial({ map: rt, transparent: true, opacity: 0.55, depthWrite: false });
    } catch (e) { rainMat = null; }
  })();
  var sun = new THREE.DirectionalLight(0xfff3dc, 1.9);
  sun.position.set(1.5, 24, 22.5);
  sun.target.position.set(11.5, 0, 8.5); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(lowGpu ? 1024 : 2048, lowGpu ? 1024 : 2048);
  sun.shadow.camera.left = -26; sun.shadow.camera.right = 26; sun.shadow.camera.top = 26; sun.shadow.camera.bottom = -26;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 90; sun.shadow.bias = -0.0006; sun.shadow.radius = 3;
  scene.add(sun);

  var camOrtho = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 200);
  var camPersp = new THREE.PerspectiveCamera(34, 1, 0.5, 260);
  var camera = camOrtho, perspMode = false;
  try { var pv = localStorage.getItem('o3-persp'); perspMode = true; void pv; } catch (e) { perspMode = false; }
  var target = new THREE.Vector3(9.5, 0, 10.5);
  var zoom = 1.55;
  var desiredTarget = target.clone();
  var desiredZoom = 1.55;
  var baseSpan = 30, initZoomDone = false;
  var floorSel = 0, deptObjs = {}, mgrWalls = [], camMode = 'free', followId = '', followT = 0, camBtns = {}, az = 0, azU = 0, azUT = 0, elU = 0.8, elUT = 0.8, camDir = { x: 0.7071, z: 0.7071 }, cine = null, cineHome = null, cineDepth = 0, cineTimer = 0, lastTouch = -1e9, firstFeedDone = false;

  function placeCamera() {
    var w = canvasWrap.clientWidth || 360, h = canvasWrap.clientHeight || 520;
    var aspect = w / h;
    var span = baseSpan / zoom;
    var th = Math.PI / 4 + az + azU, sT = Math.sin(th), cT = Math.cos(th);
    camDir.x = sT; camDir.z = cT;
    if (perspMode) {
      camera = camPersp; camera.aspect = aspect;
      var dd = 40 / zoom, ce = Math.cos(elU), se = Math.sin(elU);
      camera.position.set(target.x + sT * ce * dd, target.y + se * dd, target.z + cT * ce * dd);
    } else {
      camera = camOrtho;
      camera.left = -span * aspect / 2; camera.right = span * aspect / 2;
      camera.top = span / 2; camera.bottom = -span / 2;
      camera.position.set(target.x + 33.9 * sT, target.y + 22, target.z + 33.9 * cT);
    }
    camera.lookAt(target);
    camera.updateProjectionMatrix();
  }

  function resize() {
    var w = canvasWrap.clientWidth || 360, h = canvasWrap.clientHeight || 520;
    if (typeof Q !== 'undefined' && Q && typeof targetPR === 'function') { try { renderer.setPixelRatio(targetPR()); } catch (e) { /* keep ratio */ } }
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    var aspect = w / h;
    baseSpan = Math.max(34, 44 / aspect);
    if (!initZoomDone && aspect < 0.85) { initZoomDone = true; desiredZoom = zoom = (w < 500 ? 0.95 : 0.66); }
    placeCamera();
  }

  // ---------- environment ----------
  function mat(color, extra) { var m = new THREE.MeshStandardMaterial({ color: color, roughness: 0.88, metalness: 0.02, envMapIntensity: 0.35 }); if (extra) { Object.assign(m, extra); } return m; }
  function box(w, h, d, color) { var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color)); return m; }

  var floor = new THREE.Mesh(new THREE.BoxGeometry(34, 0.4, 32), mat(0xf4f1ea));
  floor.position.set(11.5, -0.2, 8.5);
  scene.add(floor);
  var tileTex = (function () {
    var c = document.createElement('canvas'); c.width = c.height = 256; var x = c.getContext('2d');
    var g = x.createLinearGradient(0, 0, 256, 256); g.addColorStop(0, '#d9dde3'); g.addColorStop(1, '#c4cad3'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    x.strokeStyle = 'rgba(70,80,95,0.35)'; x.lineWidth = 3; x.strokeRect(0, 0, 256, 256);
    x.fillStyle = 'rgba(255,255,255,0.18)'; x.fillRect(6, 6, 244, 60);
    var t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(11, 10.5); t.anisotropy = 4; return t;
  })();
  var carpet = new THREE.Mesh(new THREE.BoxGeometry(33, 0.05, 31), new THREE.MeshStandardMaterial({ color: 0xffffff, map: tileTex, roughness: 0.22, metalness: 0.12 }));
  carpet.position.set(11.5, 0.01, 8.5);
  scene.add(carpet);

  // back walls with windows
  function wallWithWindows(len, axis, skip) {
    var g = new THREE.Group();
    var wall = box(len, 5.2, 0.4, 0xf8f8f6);
    g.add(wall);
    var n = Math.floor(len / 4.2);
    for (var i = 0; i < n; i++) {
      if (skip && skip.indexOf(i) >= 0) { continue; }
      var win = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.2), new THREE.MeshBasicMaterial({ color: 0xbfe3ff }));
      win.position.set(-len / 2 + 2.4 + i * 4.2, 0.2, 0.22);
      g.add(win); winMats.push(win.material);
      for (var cl = 0; cl < 7; cl++) {
        var bld = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.3 + ((cl * 37 + i * 11) % 9) * 0.1), new THREE.MeshBasicMaterial({ color: 0xffd98a }));
        bld.position.set(win.position.x - 1.0 + cl * 0.33, -1.35 + 0.15 + ((cl * 37 + i * 11) % 9) * 0.05, 0.23);
        bld.visible = false; bld.userData.seed = (cl * 7 + i * 3) % 5; g.add(bld); cityLights.push(bld);
      }
      if (rainMat) { var rp = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.2), rainMat); rp.position.set(win.position.x, 0.2, 0.31); rp.visible = false; g.add(rp); rainPlanes.push(rp); }
      var frame = box(2.8, 3.4, 0.08, 0xffffff);
      frame.position.set(win.position.x, 0.2, 0.17);
      g.add(frame);
      var bar = box(0.07, 3.2, 0.1, 0xffffff); bar.position.set(win.position.x, 0.2, 0.24); g.add(bar);
      var bar2 = box(2.6, 0.07, 0.1, 0xffffff); bar2.position.set(win.position.x, 0.2, 0.24); g.add(bar2);
    }
    return g;
  }
  var wallBack = wallWithWindows(34, 'x', [1, 2, 3]);
  wallBack.position.set(11.5, 2.6, -7.3);
  scene.add(wallBack);
  var wallLeft = wallWithWindows(32, 'z');
  wallLeft.rotation.y = Math.PI / 2;
  wallLeft.position.set(-5.6, 2.6, 8.5);
  scene.add(wallLeft);

  var swayers = [], steams = [], ambStamp = -1;
  function ambientLife(t) {
    for (var i = 0; i < swayers.length; i++) { var s = swayers[i]; s.m.position.x = s.bx + Math.sin(t * 1.3 + s.ph) * 0.035; s.m.position.z = s.bz + Math.cos(t * 1.1 + s.ph) * 0.03; s.m.rotation.z = Math.sin(t * 1.3 + s.ph) * 0.08; }
    for (var j = 0; j < steams.length; j++) { var st = steams[j], p = ((t * 0.35 + st.ph) % 1); st.m.position.y = st.y0 + p * 0.55; st.m.position.x = st.x0 + Math.sin(t * 2 + st.ph * 9) * 0.05 * p; st.m.material.opacity = Math.sin(p * Math.PI) * 0.35; var sc = 0.18 + p * 0.28; st.m.scale.set(sc, sc, 1); }
  }
  function plant(x, z) {
    var g = new THREE.Group();
    var pot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.22, 0.45, 8), mat(0xb0643c)); pot.position.y = 0.22; g.add(pot);
    for (var i = 0; i < 4; i++) {
      var leaf = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 5), mat(i % 2 ? 0x3f8f4f : 0x57a863));
      leaf.position.set(Math.cos(i * 1.6) * 0.18, 0.7 + i * 0.12, Math.sin(i * 1.6) * 0.18); g.add(leaf);
      swayers.push({ m: leaf, bx: leaf.position.x, bz: leaf.position.z, ph: x * 0.7 + z * 0.4 + i * 0.9 });
    }
    g.position.set(x, 0, z); scene.add(g);
  }

  // zone floors + partitions
  var zoneInfo = {};
  function buildZone(id, count, name) {
    var b = BLOCKS[id]; if (!b) { return; }
    var cols = b.cols, rows = Math.ceil(count / cols);
    var w = cols * CELL + 0.8, d = rows * ROW + 0.6;
    var cx = b.x + (cols - 1) * CELL / 2, cz = b.z - 1.0 + (rows * ROW - 0.4) / 2 - 0.1;
    var tile = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), mat(ACCENT[id] || 0xcccccc));
    tile.material.transparent = true; tile.material.opacity = 0.22;
    tile.position.set(cx, 0.04, cz);
    scene.add(tile);
    var edge = new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, 0.12), mat(ACCENT[id] || 0xcccccc));
    edge.position.set(cx, 0.06, cz + d / 2); scene.add(edge);
    var edge2 = edge.clone(); edge2.position.set(cx, 0.06, cz - d / 2); scene.add(edge2);
    (function () {
      var H = 2.7, ac = ACCENT[id] || 0xcccccc;
      var gm = new THREE.MeshPhysicalMaterial({ color: 0xcfeeff, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0, side: THREE.DoubleSide, depthWrite: false });
      var fm = mat(ac);
      function pane(px, pz, pw, pd) { var m = new THREE.Mesh(new THREE.BoxGeometry(pw, H, pd), gm); m.position.set(px, H / 2 + 0.05, pz); m.renderOrder = 5; scene.add(m); }
      function rail(px, pz, pw, pd) { var r = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.1, pd), fm); r.position.set(px, H + 0.1, pz); scene.add(r); var r2 = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.08, pd), fm); r2.position.set(px, 0.1, pz); scene.add(r2); }
      var x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, gap = 0.9;
      pane(cx, z0, w, 0.06); rail(cx, z0, w, 0.12);
      pane(x0, cz, 0.06, d); rail(x0, cz, 0.12, d);
      pane(x1, cz, 0.06, d); rail(x1, cz, 0.12, d);
      pane((x0 + cx - gap) / 2, z1, (cx - gap) - x0, 0.06); pane((x1 + cx + gap) / 2, z1, x1 - (cx + gap), 0.06);
      rail((x0 + cx - gap) / 2, z1, (cx - gap) - x0, 0.12); rail((x1 + cx + gap) / 2, z1, x1 - (cx + gap), 0.12);
      [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [cx - gap, z1], [cx + gap, z1]].forEach(function (p) { var po = new THREE.Mesh(new THREE.BoxGeometry(0.14, H + 0.2, 0.14), fm); po.position.set(p[0], (H + 0.2) / 2, p[1]); scene.add(po); });
    })();
    (function () {
      var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d');
      var gr = x.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(255,236,200,0.55)'); gr.addColorStop(1, 'rgba(255,236,200,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
      var pool = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.25, d * 1.25), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55 }));
      pool.rotation.x = -Math.PI / 2; pool.position.set(cx, 0.09, cz); scene.add(pool);
    })();
    zoneInfo[id] = { cx: cx, cz: cz, w: w, d: d, name: name };
    var zl = document.createElement('button');
    zl.type = 'button'; zl.className = 'o3-zone'; zl.textContent = String(name).replace(/^قسم /, '');
    zl.style.borderColor = '#' + ('000000' + (ACCENT[id] || 0xcccccc).toString(16)).slice(-6);
    zl.addEventListener('click', function () { flyTo(new THREE.Vector3(cx, 0, cz), id === 'qa' ? 1.7 : 2.4); });
    labelLayer.appendChild(zl);
    zoneInfo[id].el = zl;
    plant(b.x - 1.35, b.z + rows * ROW - 1.8);
  }

  // ---------- people ----------
  var feedNewest = 0, staleShow = true;
  var people = {}; // id -> {id, group, deskPos, chairPos, parts, state, label, ...}
  var texLoader = new THREE.TextureLoader();
  texLoader.setCrossOrigin('anonymous');

  function makeLabel(p) {
    var el = document.createElement('div');
    el.className = 'o3-label';
    var n = document.createElement('b'); var r = document.createElement('span');
    el.appendChild(n); el.appendChild(r);
    el.__n = n; el.__r = r;
    labelLayer.appendChild(el);
    var st = document.createElement('div'); st.className = 'o3-status';
    var dots = document.createElement('i'); dots.className = 'o3-dots'; dots.innerHTML = '<u></u><u></u><u></u>';
    var tx = document.createElement('span'); tx.className = 'o3-st-text';
    st.appendChild(dots); st.appendChild(tx); labelLayer.appendChild(st);
    el.__s = st; el.__st = tx;
    var al = document.createElement('div'); al.className = 'o3-alert'; al.textContent = 'محتاج تدخل'; labelLayer.appendChild(al); el.__a = al;
    return el;
  }

  function buildPerson(id) {
    var h = hashStr(id);
    var shirt = SHIRTS[h % SHIRTS.length], skin = SKINS[hashStr(id + 'k') % SKINS.length], hair = HAIRS[hashStr(id + 'h') % HAIRS.length];
    var g = new THREE.Group();
    var body = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.8, 10), mat(shirt)); body.position.y = 0.95; g.add(body);
    var armL = new THREE.Group(), armR = new THREE.Group();
    [armL, armR].forEach(function (a, i) {
      var up = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.55, 6), mat(shirt));
      up.position.y = -0.27; a.add(up);
      var hand = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), mat(skin)); hand.position.y = -0.57; a.add(hand);
      a.position.set(i ? 0.42 : -0.42, 1.25, 0); g.add(a);
    });
    var legL = new THREE.Group(), legR = new THREE.Group();
    [legL, legR].forEach(function (l, i) {
      var leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.6, 6), mat(0x2b3140)); leg.position.y = -0.3; l.add(leg);
      var shoe = box(0.2, 0.1, 0.3, 0x15161a); shoe.position.set(0, -0.62, 0.05); l.add(shoe);
      l.position.set(i ? 0.16 : -0.16, 0.6, 0); g.add(l);
    });
    var neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 6), mat(skin)); neck.position.y = 1.4; g.add(neck);
    var headGroup = new THREE.Group(); headGroup.position.y = 1.78; g.add(headGroup);
    var sph = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), mat(skin)); headGroup.add(sph);
    var cap = new THREE.Mesh(new THREE.SphereGeometry(0.335, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(hair)); cap.position.y = 0.02; headGroup.add(cap);
    var disc = null;
    var parts = { body: body, armL: armL, armR: armR, legL: legL, legR: legR, head: headGroup, sph: sph, cap: cap };
    texLoader.load('faces/' + id + '.jpg', function (tex) {
      var m = new THREE.Mesh(new THREE.CircleGeometry(0.46, 24), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
      disc = m;
      headGroup.add(m);
      sph.visible = false; cap.visible = false;
      parts.disc = m;
    }, undefined, function () { /* keep the plain head */ });
    return { group: g, parts: parts };
  }

  var WOODM = null, FLOORT = null;
  (function () {
    if (!window.__TEX) { return; }
    function lt(src, rx, ry, srgb) { var t = new THREE.TextureLoader().load(src); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; if (srgb && THREE.SRGBColorSpace) { t.colorSpace = THREE.SRGBColorSpace; } return t; }
    WOODM = new THREE.MeshStandardMaterial({ color: 0xffffff, map: lt(window.__TEX.wood, 1, 1, true), roughnessMap: lt(window.__TEX.woodR, 1, 1, false), roughness: 1, metalness: 0.02, envMapIntensity: 0.35 });
    FLOORT = { map: lt(window.__TEX.floor, 9, 8.5, true), rmap: lt(window.__TEX.floorR, 9, 8.5, false) };
    carpet.material.map = FLOORT.map; carpet.material.roughnessMap = FLOORT.rmap; carpet.material.roughness = 1; carpet.material.metalness = 0.04; carpet.material.envMapIntensity = 0.4; carpet.material.color.setRGB(2.3, 2.3, 2.4); carpet.material.needsUpdate = true; WOODM.color.setRGB(1.7, 1.55, 1.4);
  })();
  /* IDEA70-BEGIN. Draw-call cut: the plain solid parts of one desk (or chair) are baked into one mesh with vertex colours, so a desk costs a handful of draw calls instead of fifteen. Parts that are looked up later (monitor, screens, lamp glow) and textured parts stay separate. Positions are baked in the group's own space, so the desk bounce and visibility still work. */
  var BAKE_MAT = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.88, metalness: 0.02, envMapIntensity: 0.35 });
  function bakeStatic(group, keep) {
    var items = group.children.filter(function (c) { return c.isMesh && keep.indexOf(c) < 0 && c.material && c.material.isMeshStandardMaterial && !c.material.map && c.geometry && c.geometry.index && c.geometry.attributes.uv; });
    if (items.length < 2) { return 0; }
    var P = [], N = [], U = [], C = [], I = [], off = 0;
    items.forEach(function (m) {
      m.updateMatrix(); var g = m.geometry.clone(); g.applyMatrix4(m.matrix);
      var pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv, col = m.material.color, ix = g.index, i;
      for (i = 0; i < pa.count; i++) { P.push(pa.getX(i), pa.getY(i), pa.getZ(i)); N.push(na.getX(i), na.getY(i), na.getZ(i)); U.push(ua.getX(i), ua.getY(i)); C.push(col.r, col.g, col.b); }
      for (i = 0; i < ix.count; i++) { I.push(ix.getX(i) + off); }
      off += pa.count; group.remove(m); g.dispose(); m.geometry.dispose(); m.material.dispose();
    });
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); geo.setIndex(I);
    var merged = new THREE.Mesh(geo, BAKE_MAT); merged.userData.baked = items.length; group.add(merged);
    return items.length;
  }
  /* IDEA70-END */
  function buildDesk(color) {
    var d = new THREE.Group();
    var top = box(1.7, 0.1, 0.95, 0xc08f62); if (WOODM) { top.material = WOODM; } top.position.y = 0.78; d.add(top);
    var side1 = box(0.08, 0.76, 0.9, 0x39414d); side1.position.set(-0.8, 0.38, 0); d.add(side1);
    var side2 = box(0.08, 0.76, 0.9, 0x39414d); side2.position.set(0.8, 0.38, 0); d.add(side2);
    var mon = box(0.78, 0.5, 0.05, 0x1b1e24); mon.position.set(0, 1.12, 0.05); d.add(mon);
    var scr = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.42), new THREE.MeshBasicMaterial({ color: 0x3aa0ff, side: THREE.DoubleSide }));
    scr.position.set(0, 1.12, 0.08); d.add(scr);
    var scr2 = scr.clone(); scr2.position.z = 0.02; scr2.rotation.y = Math.PI; d.add(scr2);
    var stand = box(0.08, 0.28, 0.08, 0x2a2d33); stand.position.set(0, 0.93, 0.05); d.add(stand);
    var kb = box(0.55, 0.03, 0.2, 0xdadde2); kb.position.set(0, 0.85, 0.3); d.add(kb);
    var mug = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.12, 8), mat(0xf4511e)); mug.position.set(0.65, 0.89, 0.2); d.add(mug);
    var lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.03, 8), mat(0x2a2d33)); lampBase.position.set(-0.62, 0.85, 0.15); d.add(lampBase);
    var lampArm = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.32, 5), mat(0x2a2d33)); lampArm.position.set(-0.62, 1.0, 0.15); d.add(lampArm);
    var lampHead = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.12, 8), new THREE.MeshBasicMaterial({ color: 0x777c86 })); lampHead.position.set(-0.62, 1.17, 0.15); d.add(lampHead);
    var lampPool = new THREE.Mesh(new THREE.CircleGeometry(0.5, 16), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.0, depthWrite: false }));
    lampPool.rotation.x = -Math.PI / 2; lampPool.position.set(-0.55, 0.845, 0.25); d.add(lampPool);
    lampGlows.push({ head: lampHead, pool: lampPool });
    try { bakeStatic(d, [mon, scr, scr2, lampHead, lampPool]); } catch (e) { /* keep the separate parts */ }
    return { group: d, screens: [scr, scr2], monitor: mon };
  }

  function buildChair() {
    var c = new THREE.Group();
    var seat = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.1, 10), mat(0x2a2d35)); seat.position.y = 0.5; c.add(seat);
    var back = box(0.62, 0.62, 0.1, 0x2a2d35); back.position.set(0, 0.92, -0.32); c.add(back);
    var stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 6), mat(0x555a66)); stem.position.y = 0.25; c.add(stem);
    var base = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 8), mat(0x3a3e48)); base.position.y = 0.03; c.add(base);
    try { bakeStatic(c, []); } catch (e) { /* keep the separate parts */ }
    return c;
  }

  var pickables = [];

  function slotFor(deptId, idx) {
    var b = BLOCKS[deptId]; if (!b) { return null; }
    var r = Math.floor(idx / b.cols), c = idx % b.cols;
    return { x: b.x + c * CELL, z: b.z + r * ROW };
  }

  function makePersonAt(id, pos, deptId, isMgr) {
    var d = buildDesk();
    d.group.position.set(pos.x, 0, pos.z);
    scene.add(d.group);
    var chair = buildChair();
    chair.position.set(pos.x, 0, pos.z - 0.72);
    scene.add(chair);
    var p = buildPerson(id);
    var seat = new THREE.Vector3(pos.x, 0.12, pos.z - 0.72);
    p.group.position.copy(seat);
    p.group.position.y = 0.0;
    scene.add(p.group);
    p.group.scale.setScalar(1);
    if (!window.__o3NoChars) { p.group.visible = false; setTimeout(function () { p.group.visible = true; }, 90000); }
    // stand/sit: lift body to seat, tuck legs
    var ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.78, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(pos.x, 0.125, pos.z - 0.72); scene.add(ring);
    var heat = new THREE.Mesh(new THREE.CircleGeometry(1.0, 32), new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0, depthWrite: false }));
    heat.rotation.x = -Math.PI / 2; heat.position.set(pos.x, 0.1, pos.z - 0.3); heat.visible = false; heat.renderOrder = 1; scene.add(heat);
    var heatEdge = new THREE.Mesh(new THREE.RingGeometry(0.96, 1.05, 32), new THREE.MeshBasicMaterial({ color: 0x070d18, transparent: true, opacity: 0.75, depthWrite: false })); heatEdge.position.z = 0.002; heatEdge.renderOrder = 2; heat.add(heatEdge);
    var beam = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 3.4, 8), new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.8, depthWrite: false }));
    beam.position.set(pos.x, 1.7, pos.z - 0.72); beam.visible = false; scene.add(beam);
    var rec = {
      beam: beam, last: Date.now(), alert: false, alertAt: 0, id: id, dept: deptId, desk: d, chair: chair, person: p, ring: ring, heat: heat, seat: seat, front: new THREE.Vector3(pos.x, 0, pos.z + 0.95),
      state: 'unknown', label: makeLabel(), away: false, time: Math.random() * 6, nameText: '', roleText: ''
    };
    // hit area
    var hit = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.8, 2.4), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(pos.x, 1.3, pos.z - 0.4); hit.userData.id = id; scene.add(hit); pickables.push(hit);
    rec.hit = hit;
    sitPose(rec);
    people[id] = rec;
    return rec;
  }

  function sitPose(rec) {
    var pa = rec.person.parts;
    pa.body.position.y = 0.95 - 0.12; pa.legL.rotation.x = -1.35; pa.legR.rotation.x = -1.35;
    pa.legL.position.set(-0.16, 0.5, 0.1); pa.legR.position.set(0.16, 0.5, 0.1);
    pa.armL.rotation.x = -0.9; pa.armR.rotation.x = -0.9;
  }
  function standPose(rec) {
    var pa = rec.person.parts;
    pa.body.position.y = 0.95; pa.legL.rotation.x = 0; pa.legR.rotation.x = 0;
    pa.legL.position.set(-0.16, 0.6, 0); pa.legR.position.set(0.16, 0.6, 0);
    pa.armL.rotation.x = 0; pa.armR.rotation.x = 0;
  }

  // ---------- build from feed ----------
  var gotFeed = false;
  var built = false, deptsBuilt = {};
  var errs = [];
  function noteErr(e, where) { errs.push(where + ': ' + (e && e.message ? e.message : e)); window.__o3err = errs.slice(0, 3).join(' | '); }
  var chipSig = '';
  var focusFns = {};
  window.__o3Focus = function (id) { var f = focusFns[id]; if (typeof f !== 'function') { return false; } var ready = (id === 'all' || id === 'manager') ? Object.keys(zoneInfo).length > 0 : !!zoneInfo[id]; if (!ready) { return false; } f(); return true; };

  function stateKey(s) {
    s = String(s || '').toLowerCase();
    if (s === 'running' || s === 'waiting' || s === 'done' || s === 'blocked') { return s; }
    return 'unknown';
  }

  function build(feed) {
    var staff = Array.isArray(feed.staff) ? feed.staff : [];
    var byDept = {};
    staff.forEach(function (s) { if (s && s.id && s.dept && BLOCKS[s.dept]) { (byDept[s.dept] = byDept[s.dept] || []).push(s); } });
    var depts = Array.isArray(feed.departments) ? feed.departments : [];
    var names = {}; depts.forEach(function (d) { if (d && d.id) { names[d.id] = d.name; } });
    Object.keys(byDept).forEach(function (id) {
      if (deptsBuilt[id]) { return; }
      var list = byDept[id].slice().sort(function (a, b) { return (a.level === 'lead' ? 0 : 1) - (b.level === 'lead' ? 0 : 1); });
      deptsBuilt[id] = list.length;
      var n0 = scene.children.length;
      try { buildZone(id, list.length, names[id] || id); } catch (e) { noteErr(e, 'zone ' + id); }
      list.forEach(function (s, i) { try { makePersonAt(String(s.id), slotFor(id, i), id, false); } catch (e) { noteErr(e, 'p ' + s.id); } });
      tagDept(id, n0);
    });
    if (!people['mgr']) {
      var nm0 = scene.children.length;
      var mp = makePersonAt('mgr', { x: 11.5, z: -3.6 }, 'mgr', true);
      var tile = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.06, 3.6), mat(ACCENT.mgr)); tile.material.transparent = true; tile.material.opacity = 0.22;
      tile.position.set(11.5, 0.04, -3.9); scene.add(tile);
      zoneInfo.mgr = { cx: 11.5, cz: -3.9, w: 5.2, d: 3.6, name: 'المديرة' };
      var ml = document.createElement('button'); ml.type = 'button'; ml.className = 'o3-zone'; ml.textContent = 'مكتب المديرة'; ml.addEventListener('click', function () { flyTo(new THREE.Vector3(11.5, 0, -3.6), 3.2); }); labelLayer.appendChild(ml); zoneInfo.mgr.el = ml;
      plant(8.9, -2.2); plant(14.1, -2.2);
      tile.visible = false;
      // separate closed office for the manager (solid walls, door, own furniture; near walls fade when the camera looks through them)
      function buildOffice(X0, X1, kind) {
        var Z0 = -7.0, Z1 = -1.5, cxm = 11.5, czm = (Z0 + Z1) / 2, H = 3.7, T = 0.22;
        var fl = new THREE.Mesh(new THREE.BoxGeometry(X1 - X0, 0.12, Z1 - Z0), mat(0x8a5a3c)); fl.position.set(cxm, 0.06, czm); fl.receiveShadow = true; scene.add(fl);
        var rug = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.03, 3.2), mat(0x2f3e5c)); rug.position.set(cxm, 0.14, -3.9); rug.receiveShadow = true; scene.add(rug);
        var rug2 = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.035, 2.5), mat(0xd9b77a)); rug2.position.set(cxm, 0.15, -3.9); scene.add(rug2);
        if (kind === 'mgr') { mgrWalls = []; }
        function wallM(nx, nz) { var m = new THREE.MeshLambertMaterial({ color: 0xcfeeff, transparent: true, opacity: 0.17, side: THREE.DoubleSide, depthWrite: false }); mgrWalls.push({ m: m, nx: nx, nz: nz }); return m; }
        function wall(cx, cz, w, d, nx, nz, h, y0) {
          var wm = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallM(nx, nz)); wm.position.set(cx, (y0 || 0) + h / 2, cz); wm.castShadow = false; scene.add(wm);
          return wm;
        }
        var trimM = mat(0x5b3a26), accentM = mat(0xf4511e);
        // side walls and front wall with a door gap (door gap 1.3 wide at cxm)
        wall(X0, czm, T, Z1 - Z0, -1, 0, H); wall(X1, czm, T, Z1 - Z0, 1, 0, H);
        var gx0 = cxm - 0.75, gx1 = cxm + 0.75;
        wall((X0 + gx0) / 2, Z1, gx0 - X0, T, 0, 1, H); wall((X1 + gx1) / 2, Z1, X1 - gx1, T, 0, 1, H);
        wall(cxm, Z1, gx1 - gx0, T, 0, 1, H - 2.7, 2.7);
        // baseboards, solid and always visible, so the room outline reads even when walls fade
        [[X0, czm, 0.3, Z1 - Z0], [X1, czm, 0.3, Z1 - Z0], [(X0 + gx0) / 2, Z1, gx0 - X0, 0.3], [(X1 + gx1) / 2, Z1, X1 - gx1, 0.3]].forEach(function (b) {
          var bb = new THREE.Mesh(new THREE.BoxGeometry(b[2], 0.4, b[3]), trimM); bb.position.set(b[0], 0.32, b[1]); scene.add(bb);
        });
        // door frame and open door leaf
        var f1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.75, 0.3), trimM); f1.position.set(gx0, 1.45, Z1); scene.add(f1);
        var f2 = f1.clone(); f2.position.x = gx1; scene.add(f2);
        var lin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.12, 0.3), trimM); lin.position.set(cxm, 2.82, Z1); scene.add(lin);
        var leaf = new THREE.Mesh(new THREE.BoxGeometry(1.35, 2.6, 0.07), mat(0xb8845a)); leaf.geometry.translate(0.675, 0, 0);
        leaf.position.set(gx0 + 0.05, 1.4, Z1 + 0.05); leaf.rotation.y = -1.15; leaf.castShadow = true; scene.add(leaf);
        var knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), mat(0xe8c15a)); knob.position.set(1.2, 0, 0.06); leaf.add(knob);
        var sign = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.42, 0.06), accentM); sign.position.set(cxm, 3.3, Z1 + 0.16); scene.add(sign);
        // furniture: bookshelf (left wall), sofa + coffee table (right side), credenza, wall art, floor lamp
        var shelf = new THREE.Group(); if (kind === 'meet') { shelf.visible = false; } var shBody = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.6, 3.2), mat(0x6b4a30)); shBody.position.set(0, 1.3, 0); shelf.add(shBody);
        var bc = [0xd04a3a, 0x3a7bd0, 0xe0b040, 0x3fa070, 0x8a5ac0, 0xf2f2ec];
        for (var r = 0; r < 4; r++) { for (var k = 0; k < 11; k++) { var bk = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.46, 0.2), mat(bc[(r * 3 + k) % bc.length])); bk.position.set(0.12, 0.45 + r * 0.6, -1.4 + k * 0.28); shelf.add(bk); } }
        shelf.position.set(X0 + 0.45, 0, -4.9); scene.add(shelf);
        var sofa = new THREE.Group(), sm = mat(0x4a5a78);
        var sb = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 1.0), sm); sb.position.y = 0.4; sofa.add(sb);
        var sk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.8, 0.28), sm); sk.position.set(0, 0.8, 0.4); sofa.add(sk);
        [-1.3, 1.3].forEach(function (x) { var ar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.7, 1.0), sm); ar.position.set(x, 0.55, 0); sofa.add(ar); });
        sofa.position.set(X1 - 0.9, 0, -5.6); sofa.rotation.y = -Math.PI / 2; scene.add(sofa); if (kind === 'meet') { sofa.visible = false; }
        var ctab = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.12, 20), mat(0xe9dfcf)); ctab.position.set(X1 - 2.5, 0.5, -5.6); scene.add(ctab);
        (function () {
          var mug = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.12, 10), mat(0xf4511e)); mug.position.set(X1 - 2.5, 0.62, -5.6); scene.add(mug);
          var c = document.createElement('canvas'); c.width = c.height = 64; var x2 = c.getContext('2d'); var gr = x2.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x2.fillStyle = gr; x2.fillRect(0, 0, 64, 64);
          var tex = new THREE.CanvasTexture(c);
          for (var q = 0; q < 3; q++) { var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false })); sp.position.set(X1 - 2.5, 0.7, -5.6); scene.add(sp); steams.push({ m: sp, ph: q / 3, y0: 0.7, x0: X1 - 2.5 }); }
        })();
        var cleg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 8), trimM); cleg.position.set(X1 - 2.5, 0.25, -5.6); scene.add(cleg);
        var cred = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.9, 0.5), mat(0x6b4a30)); cred.position.set(cxm + 0.3, 0.45, Z0 + 0.5); scene.add(cred);
        var art = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.2, 0.06), mat(0xf4511e)); art.position.set(cxm + 0.3, 2.3, Z0 + 0.35); scene.add(art);
        var art2 = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.9, 0.08), mat(0xffe9d2)); art2.position.set(cxm + 0.3, 2.3, Z0 + 0.33); scene.add(art2);
        var lampP = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.0, 6), mat(0x333333)); lampP.position.set(X1 - 0.6, 1.0, -2.4); scene.add(lampP);
        var lampH = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.4, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe0a8, side: THREE.DoubleSide })); lampH.position.set(X1 - 0.6, 2.1, -2.4); scene.add(lampH);
        var mt = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.1, 28), mat(0xf3ede2)); mt.position.set((X0 + 1.1), 0.85, -2.4); scene.add(mt);
        var mtl = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 0.75, 10), mat(0x2b2b30)); mtl.position.set((X0 + 1.1), 0.45, -2.4); scene.add(mtl);
        [1.4, 2.4].forEach(function (an) { var ch = new THREE.Group(); var cs = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 0.55), mat(0x2f3e5c)); cs.position.y = 0.55; ch.add(cs); var cb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.6, 0.1), mat(0x2f3e5c)); cb.position.set(0, 0.9, -0.25); ch.add(cb); var cl = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 6), mat(0x222226)); cl.position.y = 0.28; ch.add(cl); ch.position.set((X0 + 1.1) + Math.cos(an) * 1.05, 0, -2.4 + Math.sin(an) * 1.05); ch.rotation.y = -an - Math.PI / 2; scene.add(ch); });
        var tvS = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.2, 0.08), mat(0x111418)); tvS.position.set((X0 + 1.3), 2.0, Z0 + 0.3); scene.add(tvS);
        var tvG = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.0, 0.02), new THREE.MeshBasicMaterial({ color: 0x3a7bd0 })); tvG.position.set((X0 + 1.3), 2.0, Z0 + 0.36); scene.add(tvG);
        var exd = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 1.3), mat(0x5b3a26)); exd.position.set(cxm, 0.9, -3.15); scene.add(exd); if (kind === 'meet') { exd.visible = false; }
        [-1.05, 1.05].forEach(function (x) { var dl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.85, 1.2), mat(0x4a2f1e)); dl.position.set(cxm + x, 0.45, -3.15); scene.add(dl); if (kind === 'meet') { dl.visible = false; } });
        if (kind === 'owner') { var och = new THREE.Group(); var oc1 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 0.7), mat(0x1f2430)); oc1.position.y = 0.6; och.add(oc1); var oc2 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.95, 0.12), mat(0x1f2430)); oc2.position.set(0, 1.1, -0.34); och.add(oc2); och.position.set(cxm, 0, -3.95); scene.add(och); var omon = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.05), mat(0x111418)); omon.position.set(cxm, 1.3, -3.4); scene.add(omon); var oscr = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.45, 0.02), new THREE.MeshBasicMaterial({ color: 0x3a7bd0 })); oscr.position.set(cxm, 1.3, -3.36); scene.add(oscr); }
        var zl2 = document.createElement('button'); zl2.type = 'button'; zl2.className = 'o3-zone'; zl2.textContent = kind === 'meet' ? 'غرفة الاجتماعات' : (kind === 'owner' ? 'مكتب المالك' : 'مكتب المديرة'); if (kind !== 'mgr') { labelLayer.appendChild(zl2); zoneInfo[kind] = { cx: (X0 + X1) / 2, cz: czm, w: X1 - X0, d: Z1 - Z0, name: zl2.textContent, el: zl2 }; zl2.addEventListener('click', function () { flyTo(new THREE.Vector3((X0 + X1) / 2, 0, -3.6), 3.0); }); }
        plant(X0 + 0.8, -2.4);
        if (kind === 'meet') { var lt = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.1, 1.5), mat(0xf3ede2)); lt.position.set(cxm, 0.9, -4.2); scene.add(lt); [-1.4, 1.4].forEach(function (x) { var lg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.85, 1.2), mat(0x2b2b30)); lg.position.set(cxm + x, 0.45, -4.2); scene.add(lg); }); for (var ci = 0; ci < 6; ci++) { var chm = new THREE.Group(); var c1 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 0.55), mat(0x2f3e5c)); c1.position.y = 0.55; chm.add(c1); var c2 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.6, 0.1), mat(0x2f3e5c)); c2.position.set(0, 0.9, ci < 3 ? -0.25 : 0.25); chm.add(c2); chm.position.set(cxm - 1.3 + (ci % 3) * 1.3, 0, ci < 3 ? -5.2 : -3.2); scene.add(chm); } }
        var pl = new THREE.PointLight(0xffd9a8, 0.8, 9); pl.position.set(cxm, 3.2, czm); scene.add(pl);
      }
      buildOffice(8.3, 14.7, 'mgr'); buildOffice(14.7, 19.5, 'meet'); buildOffice(19.5, 25.9, 'owner');
      /* Note: the tools block gets a 4th row at 10+ staff and would then reach the lounge corner; move the lounge if that happens. */
      /* IDEA71-LOUNGE-BEGIN. A rest area in the free corner: two sofas, a coffee table, a ping-pong table, a coffee bar and two plants. No people sit here and nothing in it reads the feed. Always visible (it has no floor number). */
      try {
        (function () {
          var LX = 24.3, LZ = 20.0, g = new THREE.Group(); g.position.set(LX, 0, LZ);
          function box(par, w, h, d, c, x, y, z) { var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y, z); par.add(m); return m; }
          var rg = new THREE.Group(); box(rg, 7.4, 0.05, 5.8, 0x26354f, 0, 0.03, 0).receiveShadow = true; box(rg, 6.6, 0.06, 5.0, 0x3a4f73, 0, 0.05, 0).receiveShadow = true; box(rg, 6.6, 0.07, 0.18, 0xf4511e, 0, 0.06, 2.35); bakeStatic(rg, []); g.add(rg);
          function sofa(x, z, ry, c) {
            var sg = new THREE.Group(); box(sg, 2.6, 0.5, 1.0, c, 0, 0.4, 0); box(sg, 2.6, 0.8, 0.28, c, 0, 0.8, 0.4); box(sg, 0.28, 0.7, 1.0, c, -1.3, 0.55, 0); box(sg, 0.28, 0.7, 1.0, c, 1.3, 0.55, 0);
            bakeStatic(sg, []); sg.position.set(x, 0, z); sg.rotation.y = ry; g.add(sg);
          }
          sofa(1.0, 1.9, 0, 0x4a5a78); sofa(1.0, -1.9, Math.PI, 0xc2410c);
          var ct = new THREE.Group(); var top = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.1, 22), mat(0xe9dfcf)); top.position.y = 0.5; ct.add(top); var lg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.5, 8), mat(0x5b3a26)); lg.position.y = 0.25; ct.add(lg); bakeStatic(ct, []); ct.position.set(1.0, 0, 0); g.add(ct);
          var pp = new THREE.Group(); box(pp, 1.5, 0.08, 2.7, 0x1f7a5a, 0, 0.8, 0); box(pp, 1.4, 0.09, 0.05, 0xf3f3ee, 0, 0.8, 0); box(pp, 0.05, 0.09, 2.6, 0xf3f3ee, 0, 0.8, 0); box(pp, 1.6, 0.22, 0.03, 0xe8eef4, 0, 0.95, 0);
          [[-0.65, -1.2], [0.65, -1.2], [-0.65, 1.2], [0.65, 1.2]].forEach(function (q) { box(pp, 0.08, 0.76, 0.08, 0x2b2b30, q[0], 0.38, q[1]); });
          bakeStatic(pp, []); pp.position.set(-2.4, 0, 0); g.add(pp);
          var bar = new THREE.Group(); box(bar, 0.6, 0.9, 2.4, 0x6b4a30, 0, 0.45, 0); box(bar, 0.7, 0.06, 2.5, 0xe9dfcf, 0, 0.93, 0); box(bar, 0.3, 0.35, 0.32, 0x2b2b30, 0, 1.13, -0.6); box(bar, 0.12, 0.12, 0.12, 0xf4511e, 0, 1.06, 0.5);
          bakeStatic(bar, []); bar.position.set(3.4, 0, 0); g.add(bar);
          scene.add(g); plant(LX - 3.3, LZ + 2.6); plant(LX - 3.3, LZ - 2.6);
          var ll = document.createElement('button'); ll.type = 'button'; ll.className = 'o3-zone'; ll.textContent = 'الاستراحة';
          ll.addEventListener('click', function () { flyTo(new THREE.Vector3(LX, 0, LZ), 2.4); }); labelLayer.appendChild(ll);
          zoneInfo.lounge = { cx: LX, cz: LZ, w: 7.4, d: 5.8, name: 'الاستراحة', el: ll };
        })();
      } catch (e) { noteErr(e, 'lounge'); }
      /* IDEA71-LOUNGE-END */
    }
    if (nm0 !== undefined) { tagDept('mgr', nm0); }
    try { groupFloors(); } catch (e) { noteErr(e, 'floors'); }
    built = true;
    if (floorSel) { applyFloor(); }
  }

  function update(feed) {
    gotFeed = true;
    if (!feed || typeof feed !== 'object') { return; }
    if (!built || Object.keys(deptsBuilt).length === 0) { build(feed); }
    var staff = Array.isArray(feed.staff) ? feed.staff : [];
    staff.forEach(function (s) {
      if (s && s.id && !people[String(s.id)] && BLOCKS[s.dept] && deptsBuilt[s.dept]) {
        try { makePersonAt(String(s.id), slotFor(s.dept, deptsBuilt[s.dept]), s.dept, false); deptsBuilt[s.dept] += 1; } catch (e) { noteErr(e, 'new ' + s.id); }
      }
    });
    var nw = isFinite(Date.parse(feed.updated)) ? Date.parse(feed.updated) : 0;
    staff.forEach(function (s) { var t = s && s.time ? Date.parse(s.time) : NaN; if (isFinite(t) && t > nw) { nw = t; } });
    feedNewest = nw;
    staff.forEach(function (s) {
      var rec = people[String(s.id)]; if (!rec) { return; }
      var prevSt = rec.state; rec.state = stateKey(s.state);
      var stT = s.time ? Date.parse(s.time) : NaN; rec.last = isFinite(stT) ? stT : ((prevSt !== rec.state || rec.step !== String(s.step || '')) ? Date.now() : rec.last);
      if (firstFeedDone && prevSt && prevSt !== 'done' && rec.state === 'done' && !rec.away && cineDepth === 0) {
        if (cineGo(new THREE.Vector3(rec.seat.x, 0, rec.seat.z), (host.classList.contains('o3-portrait') ? 2.6 : 2.4))) { cineEnd(2500); }
      }
      rec.nameText = String(s.name || ''); rec.roleText = String(window.__roleOf ? window.__roleOf(s.title || '') : (s.title || ''));
      rec.step = String(s.step || '');
    });
    var mg = people['mgr'];
    if (mg && feed.assistant) {
      mg.state = /شغ|run/i.test(String(feed.assistant.state || '')) ? 'running' : 'waiting';
      mg.nameText = String(feed.assistant.name || 'ريم'); mg.roleText = String(feed.assistant.title || 'المديرة');
    }
    Object.keys(people).forEach(function (id) {
      var r = people[id];
      r.label.__n.textContent = r.nameText; r.label.__r.textContent = r.roleText;
      var stTxt = r.step || '';
      if (stTxt.length > 34) { stTxt = stTxt.slice(0, 33) + '…'; }
      r.label.__st.textContent = stTxt;
      r.label.__s.dataset.state = r.state;
      var col = STATE_COLOR[r.state] || STATE_COLOR.unknown;
      r.ring.material.color.setHex(col);
      r.desk.screens.forEach(function (sc) { sc.material.color.setHex(col); });
      r.label.dataset.state = r.state;
    });
    try { updateBoard(feed); } catch (e) { noteErr(e, 'board'); }
    try { applyShadows(); } catch (e) { noteErr(e, 'shadow'); }
    buildChips(feed);
    firstFeedDone = true;
    if (srch.on) { applySearch(false); }
  }

  function buildChips(feed) {
    var depts = Array.isArray(feed.departments) ? feed.departments : [];
    var sig = depts.map(function (d) { return d.id; }).join(',');
    if (sig === chipSig || !chipsEl) { return; }
    chipSig = sig;
    while (chipsEl.firstChild) { chipsEl.removeChild(chipsEl.firstChild); }
    focusFns = {};
    function chip(label, fn, id, kind) { var b = document.createElement('button'); b.type = 'button'; b.className = 'o3-chip'; b.textContent = label; b.addEventListener('click', function (ev) { fn(ev); if (id && window.__dlNote) { window.__dlNote(kind || 'focus', id); } }); if (id && !kind) { focusFns[id] = fn; } chipsEl.appendChild(b); }
    chip('آخر التسليمات', function () { var h = document.getElementById('handoffsHeading'); if (h) { h.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, 'handoffs', 'view');
    chip('الكل', function () { setFloor(0, true); flyTo(new THREE.Vector3(12.5, 0, 9), 1); }, 'all');
    chip('المديرة', function () { if (floorSel && floorSel !== 4) { setFloor(4, true); } flyTo(new THREE.Vector3(11.5, 0, -3.6), 3.2); }, 'manager');
    depts.forEach(function (d) {
      if (!BLOCKS[d.id]) { return; }
      chip(String(d.name || d.id).replace(/^قسم /, ''), function () {
        if (floorSel && FLOOR[d.id] && floorSel !== FLOOR[d.id]) { setFloor(FLOOR[d.id], true); }
        var z = zoneInfo[d.id]; if (z) { flyTo(new THREE.Vector3(z.cx, 0, z.cz), d.id === 'qa' ? 1.7 : 2.4); }
      }, d.id);
    });
  }

  function smooth(k) { return k * k * (3 - 2 * k); }
  function startTween(t, z, ms) {
    cine = { t0: performance.now(), dur: ms, fT: target.clone(), fZ: zoom, tT: t.clone(), tZ: z };
    desiredTarget.copy(t); desiredZoom = z;
  }
  function flyTo(t, z) { cineHome = null; startTween(t, z, 1200); }
  function userTouch() { lastTouch = performance.now(); cine = null; cineHome = null; cineDepth = 0; clearTimeout(cineTimer); }
  // cinematic: slide/zoom to an event (3s, smoothstep), hold, then slide back to the wide view
  function cineGo(t, z) {
    if (performance.now() - lastTouch < 15000) { return false; }
    clearTimeout(cineTimer);
    if (!cineHome) { cineHome = { t: desiredTarget.clone(), z: desiredZoom }; }
    cineDepth++;
    startTween(t, z, 3000);
    return true;
  }
  function cineEnd(holdMs) {
    if (!cineHome) { return; }
    cineDepth = Math.max(0, cineDepth - 1);
    if (cineDepth > 0) { return; }
    clearTimeout(cineTimer);
    cineTimer = setTimeout(function () {
      if (cineHome && cineDepth === 0) { var h = cineHome; cineHome = null; startTween(h.t, h.z, 3000); }
    }, holdMs || 1200);
  }

  // ---------- floors ----------
  var FLOOR = { mgr: 4, owner: 4, meet: 4, trend: 1, video: 1, content: 2, jessica: 2, seo: 3, tools: 3, mail: 3, qa: 3 };
  var FLOOR_VIEW = { 1: [18, 0, -1, 1.3], 2: [4, 0, 6, 1.2], 3: [12, 0, 14, 1.0], 4: [11.5, 0, -3.9, 2.3] };
  function tagDept(id, n0) {
    var arr = deptObjs[id] = deptObjs[id] || [];
    for (var i = n0; i < scene.children.length; i++) { arr.push(scene.children[i]); }
  }
  function deptVisible(id) { return !floorSel || !FLOOR[id] || FLOOR[id] === floorSel; }
  function applyFloor() {
    Object.keys(deptObjs).forEach(function (id) { var v = deptVisible(id); deptObjs[id].forEach(function (ob) { ob.visible = v; }); });
    Object.keys(people).forEach(function (pid) { var r = people[pid]; r.hidden = !deptVisible(r.dept); });
    Object.keys(zoneInfo).forEach(function (zid) { zoneInfo[zid].hidden = !deptVisible(zid); });
  }
  var FLOOR_DY = { 1: 0, 2: 6.5, 3: 13, 4: 19.5 }, floorGroups = {}, buildOn = false, glassObjs = [];
  function groupFloors() {
    [1, 2, 3, 4].forEach(function (f) {
      var g = floorGroups[f] = new THREE.Group(); scene.add(g);
      var slab = new THREE.Mesh(new THREE.BoxGeometry(33, 0.1, 31), new THREE.MeshStandardMaterial({ color: 0x9fd4ff, transparent: true, opacity: 0.22, roughness: 0.1, metalness: 0.3, depthWrite: false }));
      slab.position.set(11.5, -0.04, 8.5); g.add(slab);
      var shell = new THREE.Mesh(new THREE.BoxGeometry(33, 4.4, 31), new THREE.MeshStandardMaterial({ color: 0xbfe3ff, transparent: true, opacity: 0.07, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide }));
      shell.position.set(11.5, 2.2, 8.5); g.add(shell);
      var edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(33, 4.4, 31)), new THREE.LineBasicMaterial({ color: 0xe8f4ff, transparent: true, opacity: 0.8 }));
      edges.position.set(11.5, 2.2, 8.5); g.add(edges);
      g.userData.glass = [slab, shell, edges]; glassObjs.push(slab, shell, edges);
      slab.visible = shell.visible = edges.visible = false;
    });
    Object.keys(deptObjs).forEach(function (id) {
      var f = FLOOR[id]; var g = floorGroups[f]; if (!g) { return; }
      deptObjs[id].forEach(function (ob) { if (ob.parent === scene) { scene.remove(ob); g.add(ob); } });
    });
  }
  function setBuilding(on) {
    if (buildOn === on || !floorGroups[1]) { buildOn = on; return; }
    buildOn = on;
    [1, 2, 3, 4].forEach(function (f) { var g = floorGroups[f]; g.position.y = on ? FLOOR_DY[f] : 0; g.userData.glass.forEach(function (o) { o.visible = on; }); });
    if (typeof carpet !== 'undefined') { carpet.visible = !on; }
    if (typeof floor !== 'undefined') { floor.visible = !on; }
    wallBack.visible = !on; wallLeft.visible = !on;
  }
  function floorOff(dept) { return buildOn ? (FLOOR_DY[FLOOR[dept]] || 0) : 0; }
  function setFloor(f, noFly) {
    if (f === 5) { floorSel = 0; applyFloor(); setBuilding(true); Object.keys(floorBtns).forEach(function (k) { floorBtns[k].classList.toggle('on', +k === 5); }); if (!noFly) { flyTo(new THREE.Vector3(11.5, 10.5, 8.5), 0.46); } return; }
    setBuilding(false);
    floorSel = f; applyFloor();
    Object.keys(floorBtns).forEach(function (k) { floorBtns[k].classList.toggle('on', +k === f); });
    if (!noFly) { if (f === 4) { elUT = 1.0; } else if (f === 0) { elUT = 0.8; } var v = FLOOR_VIEW[f] || [12.5, 0, 9, 1]; flyTo(new THREE.Vector3(v[0], v[1], v[2]), v[3]); }
  }
  var floorBtns = {};
  // ---------- camera controls ----------
  var drag = null, pinch = null, moved = false, lastTap = null;
  var el = renderer.domElement;
  el.style.touchAction = 'none';
  var pointers = {};
  function ptCount() { return Object.keys(pointers).length; }
  el.addEventListener('pointerdown', function (e) {
    userTouch(); setCamMode('free');
    try { el.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    moved = false;
    if (ptCount() === 1) { drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, pan: e.button === 2 || e.shiftKey || e.button === 1 }; }
    if (ptCount() === 2) { var k = Object.keys(pointers); var a = pointers[k[0]], b = pointers[k[1]]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: desiredZoom }; }
  });
  function panBy(dx, dy) {
    var unit = (baseSpan / zoom) / (canvasWrap.clientHeight || 520);
    var fx = -camDir.x, fz = -camDir.z, rx = -fz, rz = fx;
    desiredTarget.x += -rx * dx * unit + fx * dy * unit * 1.1;
    desiredTarget.z += -rz * dx * unit + fz * dy * unit * 1.1;
    desiredTarget.x = Math.min(27, Math.max(-4, desiredTarget.x));
    desiredTarget.z = Math.min(24, Math.max(-8, desiredTarget.z));
    target.lerp(desiredTarget, 0.5);
  }
  function clampZ(z) { return Math.min(5, Math.max(0.6, z)); }
  el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  el.addEventListener('pointermove', function (e) {
    var prev = pointers[e.pointerId];
    if (!prev) { return; }
    var np = { x: e.clientX, y: e.clientY };
    if (ptCount() === 2 && pinch) {
      var k = Object.keys(pointers); var a = pointers[k[0]], b = pointers[k[1]];
      var cx0 = (a.x + b.x) / 2, cy0 = (a.y + b.y) / 2;
      pointers[e.pointerId] = np;
      a = pointers[k[0]]; b = pointers[k[1]];
      var d = Math.hypot(a.x - b.x, a.y - b.y);
      desiredZoom = clampZ(pinch.z * d / pinch.d);
      panBy((a.x + b.x) / 2 - cx0, (a.y + b.y) / 2 - cy0);
      moved = true; return;
    }
    pointers[e.pointerId] = np;
    if (drag && ptCount() === 1) {
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) > 6) { moved = true; }
      drag.x = e.clientX; drag.y = e.clientY;
      if (!moved) { return; }
      if (drag.pan) { panBy(dx, dy); }
      else {
        azUT += dx * 0.006; elUT = Math.min(1.35, Math.max(0.12, elUT + dy * 0.004));
        if (perspMode === false) { elUT = 0.8; }
      }
    }
  });
  function endPointer(e) {
    var had = pointers[e.pointerId];
    delete pointers[e.pointerId];
    if (ptCount() < 2) { pinch = null; }
    if (ptCount() === 0) {
      if (had && !moved) {
        var nowT = e.timeStamp;
        if (e.pointerType === 'touch' && lastTap && nowT - lastTap.t < 350 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) { lastTap = null; resetView(); }
        else { lastTap = { t: nowT, x: e.clientX, y: e.clientY }; pick(e.clientX, e.clientY); }
      }
      drag = null;
    }
  }
  el.addEventListener('pointerup', endPointer);
  el.addEventListener('pointercancel', function (e) { delete pointers[e.pointerId]; pinch = null; drag = null; });
  el.addEventListener('wheel', function (e) {
    e.preventDefault(); userTouch(); setCamMode('free');
    var dy = Math.max(-120, Math.min(120, e.deltaY)); if (e.deltaMode === 1) { dy *= 16; } desiredZoom = clampZ(desiredZoom * Math.exp(-dy * 0.0009));
  }, { passive: false });

  function resetView() { userTouch(); setCamMode('free'); azUT = 0; elUT = 0.8; desiredTarget.set(12.5, 0, 9); desiredZoom = (canvasWrap.clientWidth || 1) / (canvasWrap.clientHeight || 1) < 0.85 ? 0.66 : 1; var rm = false; try { rm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e2) { rm = false; } if (rm) { target.copy(desiredTarget); zoom = desiredZoom; az = azUT; azU = azUT; elU = elUT; } }
  el.addEventListener('dblclick', resetView);
  window.__o3Reset = resetView;
  var ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(cx, cy) {
    var r = el.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    var hits = ray.intersectObjects(pickables, false).filter(function (h) { var pr0 = people[h.object.userData.id]; return !(pr0 && pr0.hidden); });
    var bh = ray.intersectObject(boardMesh, false);
    if (bh.length && (!hits.length || bh[0].distance < hits[0].distance)) {
      var pr = (canvasWrap.clientWidth || 1) / (canvasWrap.clientHeight || 1) < 0.85;
      flyTo(new THREE.Vector3(2.46, 0, -9.9), pr ? 1.9 : 2.7);
      return;
    }
    if (!hits.length && typeof window.__closeCard === 'function') { window.__closeCard(); }     if (hits.length && typeof window.__openSheet === 'function') {
      var id = hits[0].object.userData.id;
      window.__openSheet(id === 'mgr' ? '__manager__' : id);
    }
  }

  // ---------- walking handoff ----------
  var walkers = 0;
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function routeTo(from, to) {
    var a = from.seat, bfront = to.front;
    var ax = a.x + 1.2, ay = a.z;
    var corrA = from.front.z + 0.3;
    var corrB = to.front.z + 0.3;
    var pts = [
      new THREE.Vector3(a.x, 0, a.z),
      new THREE.Vector3(a.x + 1.2, 0, a.z),
      new THREE.Vector3(a.x + 1.2, 0, corrA)
    ];
    var xa = to.seat.x + 1.2;
    pts.push(new THREE.Vector3(xa, 0, corrA));
    pts.push(new THREE.Vector3(xa, 0, corrB));
    pts.push(new THREE.Vector3(to.seat.x + 0.6, 0, corrB));
    pts.push(new THREE.Vector3(to.seat.x + 0.6, 0, to.desk.group.position.z + 0.75));
    return pts;
  }

  function followPath(rec, pts, speed) {
    return new Promise(function (resolve) {
      var seg = 0, t = 0, lastT = performance.now();
      var g = rec.person.group;
      function step() {
        var nowT = performance.now(); var dt = Math.min(0.1, (nowT - lastT) / 1000); lastT = nowT;
        if (seg >= pts.length - 1) { resolve(); return; }
        var a = pts[seg], b = pts[seg + 1];
        var len = a.distanceTo(b) || 0.0001;
        t += (speed * dt) / len;
        if (t >= 1) { t = 0; seg++; g.position.set(b.x, 0, b.z); }
        else { g.position.set(a.x + (b.x - a.x) * t, 0, a.z + (b.z - a.z) * t); }
        // face direction (camera sees +x/+z side): rotate group about y
        var dx = b.x - a.x, dz = b.z - a.z;
        g.rotation.y = Math.atan2(dx, dz);
        walkPhase += 0.22;
        var sw = Math.sin(walkPhase) * 0.7;
        var pa = rec.person.parts;
        pa.legL.rotation.x = sw; pa.legR.rotation.x = -sw;
        pa.armL.rotation.x = -sw * 0.8; pa.armR.rotation.x = sw * 0.8;
        pa.head.position.y = 1.78 + Math.abs(Math.sin(walkPhase)) * 0.04;
        requestAnimationFrame(step);
      }
      step();
    });
  }
  var walkPhase = 0;

  var avoidRects = [], avoidN = 0;
  function refreshAvoid() {
    
    var lr = labelLayer.getBoundingClientRect(); avoidRects = [];
    ['.o3-floors', '.o3-floors-toggle', '.o3-sound', '.o3-view', '.o3-clock', '.o3-temp', '.o3-cams', '.o3-fs-btn', '.o3-modes', '.o3-fsbtn'].forEach(function (sel) {
      var n = host.querySelectorAll(sel);
      for (var i = 0; i < n.length; i++) { var r = n[i].getBoundingClientRect(); if (r.width > 4 && r.height > 4) { avoidRects.push({ l: r.left - lr.left - 4, t: r.top - lr.top - 4, r: r.right - lr.left + 4, b: r.bottom - lr.top + 4 }); } }
    });
    avoidRects.push({ l: lr.width - 64, t: 0, r: lr.width + 10, b: 120 });
    if (alertBar && alertBar.classList.contains('on')) { var ar = alertBar.getBoundingClientRect(); avoidRects.push({ l: ar.left - lr.left - 4, t: ar.top - lr.top - 4, r: ar.right - lr.left + 4, b: ar.bottom - lr.top + 4 }); }
  }
  var placed = [];
  function placeEl(el, x, y, anchor, nocol) {
    var w = el.offsetWidth || 60, h = el.offsetHeight || 24, W = labelLayer.clientWidth || 300, H = labelLayer.clientHeight || 300;
    if (W < w + 16 || H < h + 16) { el.style.display = 'none'; return false; }
    var cx = Math.min(W - w / 2 - 8, Math.max(w / 2 + 8, x));
    var top = anchor === 'b' ? y - h : y - h / 2;
    top = Math.min(H - h - 8, Math.max(8, top));
    var l = cx - w / 2, r = cx + w / 2;
    for (var i = 0; i < avoidRects.length; i++) { var a = avoidRects[i]; if (l < a.r && r > a.l && top < a.b && top + h > a.t) { el.style.display = 'none'; return false; } }
    if (!nocol) {
      for (var pass = 0; pass < 8; pass++) {
        var moved = false;
        for (var k = 0; k < placed.length; k++) { var q = placed[k]; if (l < q.r - 1 && r > q.l + 1 && top < q.b - 1 && top + h > q.t + 1) { top = q.t - h - 2; moved = true; } }
        if (!moved) { break; }
        if (top < 8) { el.style.display = 'none'; return false; }
        for (var j = 0; j < avoidRects.length; j++) { var a2 = avoidRects[j]; if (l < a2.r && r > a2.l && top < a2.b && top + h > a2.t) { el.style.display = 'none'; return false; } }
      }
      for (var k2 = 0; k2 < placed.length; k2++) { var q2 = placed[k2]; if (l < q2.r - 1 && r > q2.l + 1 && top < q2.b - 1 && top + h > q2.t + 1) { el.style.display = 'none'; return false; } }
    }
    placed.push({ l: l, r: r, t: top, b: top + h });
    el.style.transform = 'translate(' + cx.toFixed(1) + 'px,' + (top + (anchor === 'b' ? h : h / 2)).toFixed(1) + 'px) translate(-50%,' + (anchor === 'b' ? '-100%' : '-50%') + ')';
    return true;
  }
  var bubbleEl = document.createElement('div');
  bubbleEl.className = 'o3-bubble'; bubbleEl.hidden = true;
  labelLayer.appendChild(bubbleEl);
  var bubbleFor = null;

  // ---------- envelope that travels along a curve ----------
  var envelopes = [];
  function makeEnvelope() {
    var g = new THREE.Group();
    var body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.42), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    g.add(body);
    var flap = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.2, 3), new THREE.MeshBasicMaterial({ color: 0xffd9c9 }));
    flap.rotation.x = Math.PI / 2; flap.rotation.z = Math.PI; flap.position.set(0, 0.04, -0.1); flap.scale.set(1.1, 1, 0.9);
    g.add(flap);
    var seal = new THREE.Mesh(new THREE.CircleGeometry(0.07, 12), new THREE.MeshBasicMaterial({ color: 0xf4511e, side: THREE.DoubleSide }));
    seal.rotation.x = -Math.PI / 2; seal.position.set(0, 0.075, 0.03); g.add(seal);
    var glow = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 20), new THREE.MeshBasicMaterial({ color: 0xf4511e, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
    glow.rotation.x = -Math.PI / 2; glow.position.y = -0.02; g.add(glow);
    g.scale.setScalar(2.4);
    return g;
  }
  function sendEnvelope(from, to) {
    var a = new THREE.Vector3(from.seat.x, 1.3, from.seat.z + 0.9);
    var b = new THREE.Vector3(to.seat.x, 1.3, to.seat.z + 0.9);
    var mid = a.clone().add(b).multiplyScalar(0.5); mid.y = 4.8 + a.distanceTo(b) * 0.12;
    var curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    var m = makeEnvelope(); m.position.copy(a); scene.add(m);
    var dur = Math.max(1600, Math.min(3200, 900 + a.distanceTo(b) * 90));
    return new Promise(function (resolve) {
      envelopes.push({ mesh: m, curve: curve, t0: performance.now(), dur: dur, done: function () { to.received = true; setTimeout(function () { to.received = false; }, 1200); resolve(); } });
    });
  }
  function stepEnvelopes() {
    if (!envelopes.length) { return; }
    var now = performance.now();
    envelopes = envelopes.filter(function (e) {
      var k = (now - e.t0) / e.dur;
      if (k >= 1) { scene.remove(e.mesh); e.done(); return false; }
      var ease = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      var pt = e.curve.getPoint(ease);
      e.mesh.position.copy(pt);
      var tg = e.curve.getTangent(ease);
      e.mesh.rotation.y = Math.atan2(tg.x, tg.z) + Math.PI / 2;
      e.mesh.rotation.z = Math.sin(k * Math.PI * 2) * 0.25;
      var sc = 2.4 * (k < 0.08 ? k / 0.08 : (k > 0.92 ? (1 - k) / 0.08 : 1));
      e.mesh.scale.setScalar(Math.max(0.01, sc));
      return true;
    });
  }

  // ---------- day / night by real Dubai time ----------
  var sunDisc = new THREE.Mesh(new THREE.CircleGeometry(2.4, 24), new THREE.MeshBasicMaterial({ color: 0xfff2b0, fog: false }));
  sunDisc.position.set(-14, 16, -22); sunDisc.lookAt(camera.position.x, camera.position.y, camera.position.z); scene.add(sunDisc);
  var clockEl = document.createElement('div'); clockEl.className = 'o3-clock'; (host.querySelector('.o3-stage') || host).appendChild(clockEl);
  var tempEl = document.createElement('div'); tempEl.className = 'o3-temp'; tempEl.hidden = true; (host.querySelector('.o3-stage') || host).appendChild(tempEl);
  function dubaiHour() {
    var m = /[?&]hour=([0-9.]+)/.exec(location.search); if (m) { return parseFloat(m[1]) % 24; }
    var d = new Date(Date.now() + 4 * 3600 * 1000); return d.getUTCHours() + d.getUTCMinutes() / 60;
  }
  function lerpC(a, b, k) { return new THREE.Color(a).lerp(new THREE.Color(b), k); }
  /* Idea 61: weather comes only from our own weather.json (written hourly by a server-side job). No third-party request here. */
  var wxData = null, WX_KEYS = ['cloud', 'code', 'temp', 'updated'], WX_MAX_AGE = 3 * 3600 * 1000;
  function wxValid(j) {
    if (!j || typeof j !== 'object' || Array.isArray(j)) { return null; }
    var ks = Object.keys(j).sort(); if (ks.join() !== WX_KEYS.join()) { return null; }
    if (typeof j.code !== 'number' || typeof j.cloud !== 'number' || typeof j.temp !== 'number' || typeof j.updated !== 'string') { return null; }
    if (!(j.cloud >= 0 && j.cloud <= 100) || !(j.temp > -30 && j.temp < 70) || !(j.code >= 0 && j.code <= 99)) { return null; }
    var ts = Date.parse(j.updated); if (!(ts > 0)) { return null; }
    return { code: j.code, cloud: j.cloud, temp: Math.round(j.temp), ts: ts };
  }
  window.__o3Wx = function () { var w = curWx(); return w ? { code: w.code, cloud: w.cloud, temp: w.temp, clouds: cloudSprites.filter(function (c) { return c.visible; }).length, rain: rainPlanes.length && rainPlanes[0].visible ? 1 : 0, bar: tempEl.hidden ? 0 : 1 } : null; }; /* read-only, coarse values, for tests */
  function curWx() { if (!wxData) { return null; } var age = Date.now() - wxData.ts; return (age > WX_MAX_AGE || age < -600000) ? null : wxData; }
  function loadWx() {
    try {
      fetch('weather.json?m=' + Math.floor(Date.now() / 60000), { cache: 'no-store' })
        .then(function (r) { return r && r.ok ? r.json() : null; })
        .then(function (j) { wxData = wxValid(j); applyTime(); })
        .catch(function () { /* no weather: keep the plain sky */ });
    } catch (e) { /* ignore */ }
  }
  function drawTemp(t) {
    if (tempShown === t) { return; }
    tempEl.innerHTML = '<span class="o3-temp-k">\u062d\u0631\u0627\u0631\u0629</span> <span class="o3-temp-v" dir="ltr">' + t + '\u00B0</span>';
    tempShown = t;
  }
  function placeTemp() { tempEl.style.top = (clockEl.offsetTop + clockEl.offsetHeight + 6) + 'px'; }
  function ensureClouds() {
    if (cloudSprites.length || !scene) { return; }
    try {
      var cc = document.createElement('canvas'); cc.width = 128; cc.height = 64; var cx = cc.getContext('2d');
      [[40, 36, 26], [66, 28, 30], [92, 38, 24], [64, 42, 34]].forEach(function (b) { var gr = cx.createRadialGradient(b[0], b[1], 2, b[0], b[1], b[2]); gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 128, 64); });
      var ct = new THREE.CanvasTexture(cc);
      var pos = [[-18, 17, -21.5], [-7, 20, -21.5], [3, 15, -21.5], [-13, 11, -21.5], [8, 19, -21.5], [-2, 24, -21.5], [13, 13, -21.5], [-24, 22, -21.5]];
      pos.forEach(function (q) { var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ct, transparent: true, opacity: 0.9, depthWrite: false, fog: false })); sp.position.set(q[0], q[1], q[2]); sp.scale.set(14, 7, 1); sp.visible = false; scene.add(sp); cloudSprites.push(sp); });
    } catch (e) { cloudSprites = []; }
  }
  function applyWeather(day, sky, glass) {
    var wx = curWx(), cl = wx ? wx.cloud / 100 : 0;
    var rain = !!wx && ((wx.code >= 51 && wx.code <= 67) || (wx.code >= 80 && wx.code <= 82) || wx.code >= 95);
    var haze = !!wx && (wx.code === 45 || wx.code === 48);
    if (wx) {
      ensureClouds();
      sky.lerp(lerpC(0x151b2b, 0x9aa7b8, day), Math.min(0.75, 0.45 * cl + (rain ? 0.2 : 0)));
      if (haze) { sky.lerp(lerpC(0x151b2b, 0xd8c39c, day), 0.55); }
      glass.lerp(lerpC(0x0b1738, 0x9aa7b8, day), 0.35 * cl + (haze ? 0.2 : 0));
    }
    var n = wx ? Math.round(cl * cloudSprites.length) : 0;
    cloudSprites.forEach(function (sp, i) { sp.visible = i < n; if (sp.visible) { sp.material.color.copy(lerpC(0x2a3350, 0xffffff, day)); } });
    rainPlanes.forEach(function (rp) { rp.visible = rain; });
    tempEl.hidden = !wx; if (wx) { drawTemp(wx.temp); placeTemp(); }
    sunDisc.material.transparent = !!wx; sunDisc.material.opacity = wx ? Math.max(0.2, 1 - 0.75 * cl - (haze ? 0.3 : 0)) : 1;
    sunDisc.material.needsUpdate = true;
    sun.intensity *= wx ? Math.max(0.35, 1 - 0.45 * cl - (rain ? 0.15 : 0)) : 1;
  }
  function applyTime() {
    var h = dubaiHour();
    // daylight 0..1: dark before 5:30, ramps to full by 7:30, falls from 17:00 to 19:00
    var day = h < 5.5 ? 0 : h < 7.5 ? (h - 5.5) / 2 : h < 17 ? 1 : h < 19 ? 1 - (h - 17) / 2 : 0;
    var warm = (h > 5.5 && h < 8) ? 1 - Math.abs(h - 6.7) / 1.3 : (h > 16.5 && h < 19.3) ? 1 - Math.abs(h - 17.9) / 1.4 : 0; warm = Math.max(0, Math.min(1, warm));
    var night = 1 - day;
    var sky = lerpC(0x0c1428, 0xdfeaf5, day); if (warm > 0) { sky.lerp(new THREE.Color(0xf0a878), warm * 0.55); }
    // (sky colour is set after weather is applied below)
    hemi.intensity = 0.42 + 0.53 * day; hemi.color.set(lerpC(0xb8c6ff, 0xffffff, day));
    sun.intensity = 0.1 + 0.65 * day; sun.color.set(lerpC(0xfff3dc, 0xffb070, warm));
    var glass = lerpC(0x0b1738, 0xbfe3ff, day); if (warm > 0) { glass.lerp(new THREE.Color(0xffc99a), warm * 0.6); }
    applyWeather(day, sky, glass);
    renderer.setClearColor(sky, 1); scene.fog.color.copy(sky);
    winMats.forEach(function (m) { m.color.copy(glass); });
    cityLights.forEach(function (b) { b.visible = night > 0.35 && ((b.userData.seed + Math.floor(h * 2)) % 5 !== 0); });
    lampGlows.forEach(function (l) { l.pool.material.opacity = 0.5 * night; l.head.material.color.set(night > 0.4 ? 0xffd27a : 0x777c86); });
    // sun by day, moon by night
    var isDay = h >= 6 && h < 18;
    var prog = isDay ? (h - 6) / 12 : ((h + 6) % 24) / 12;
    sunDisc.material.color.set(isDay ? lerpC(0xfff2b0, 0xffb070, warm) : 0xdfe6ff);
    sunDisc.position.set(-22 + prog * 26, 8 + Math.sin(prog * Math.PI) * 14, -22);
    sunDisc.lookAt(camera.position);
    var hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
    clockEl.textContent = (isDay ? '☀ ' : '☾ ') + 'دبي ' + (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
    clockEl.className = 'o3-clock' + (night > 0.5 ? ' is-night' : ''); if (!tempEl.hidden) { placeTemp(); }
  }
  applyTime(); setInterval(applyTime, 15000);
  loadWx(); setInterval(loadWx, 30 * 60000);

  var walkRing = null, walkFor = null;
  function walk(item) {
    var from = people[String(item.from)], to = people[String(item.to)];
    if (from && to && from !== to) { sendEnvelope(from, to); }
    if (!from || !to || from === to || from.away) { return Promise.resolve(); }
    from.away = true; walkFor = from;
    if (!walkRing) { walkRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.78, 40), new THREE.MeshBasicMaterial({ color: 0xffb020, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthTest: false })); walkRing.rotation.x = -Math.PI / 2; walkRing.renderOrder = 50; scene.add(walkRing); }
    var g = from.person.group;
    standPose(from);
    g.position.set(from.seat.x, 0, from.seat.z);
    var pts = routeTo(from, to);
    bubbleFor = from; bubbleEl.textContent = 'خلّصت ' + String(item.label || 'الشغل') + '، رايح أسلّمها لـ' + (to.nameText || 'زميلي'); bubbleEl.hidden = false;
    from.carry = true;
    var cineOn = cineGo(new THREE.Vector3((from.seat.x + to.seat.x) / 2, 0, (from.seat.z + to.seat.z) / 2), Math.max(1.5, Math.min(2.2, 40 / (from.seat.distanceTo(to.seat) + 8))));
    return followPath(from, pts, 3.4)
      .then(function () {
        g.rotation.y = Math.atan2(0, -1);
        var pa = from.person.parts; pa.legL.rotation.x = 0; pa.legR.rotation.x = 0; pa.armL.rotation.x = -1.2; pa.armR.rotation.x = -1.2;
        to.received = 1;
        bubbleEl.textContent = 'اتفضل يا ' + (to.nameText || 'زميلي'); return wait(900).then(function () { bubbleFor = to; bubbleEl.textContent = 'استلمت منك يا ' + (from.nameText || 'زميلي') + '، تمام'; return wait(1100); });
      })
      .then(function () {
        to.received = 0; bubbleFor = from; bubbleEl.textContent = 'تمام، راجع شغلي';
        from.carry = false;
        return followPath(from, pts.slice().reverse(), 3.4);
      })
      .then(function () {
        g.position.set(from.seat.x, 0, from.seat.z);
        g.rotation.y = 0;
        sitPose(from);
        from.away = false; bubbleEl.hidden = true; bubbleFor = null;
        if (cineOn) { cineEnd(1500); }
      });
  }

  // ---------- render loop ----------
  var vec = new THREE.Vector3();
  function project(obj3, yOff, out) {
    vec.set(obj3.x, yOff, obj3.z);
    vec.project(camera);
    var w = canvasWrap.clientWidth, h = canvasWrap.clientHeight;
    out.x = (vec.x * 0.5 + 0.5) * w; out.y = (-vec.y * 0.5 + 0.5) * h; out.vis = vec.z < 1;
  }
  var pt = { x: 0, y: 0, vis: true };
  var clock = new THREE.Clock();


  /* Step 3: post-processing (bloom + vignette) with automatic quality levels (high / med / low) */
  var COARSE = false; try { COARSE = !!(window.matchMedia && window.matchMedia('(pointer:coarse)').matches); } catch (e) { COARSE = false; }
  var Q = { level: /[?&]q=(low|med|high|ultra)/.test(location.search) ? RegExp.$1 : ((lowGpu || (COARSE && (window.devicePixelRatio || 1) < 2)) ? 'med' : 'high'), locked: /[?&]q=(low|med|high|ultra)/.test(location.search), fps: 60, okSince: 0, frames: 0, t0: performance.now() };
  var POST = { rt: null, a: null, b: null, quad: null, cam: null, mats: null, w: 0, h: 0 };
  function postSupported() { if (/[?&]nopost=1/.test(location.search)) { return false; } try { return !!(renderer.capabilities.isWebGL2 && renderer.extensions.get('EXT_color_buffer_float') || renderer.extensions.get('EXT_color_buffer_half_float')); } catch (e) { return false; } }
  function postBuild() {
    var sz = new THREE.Vector2(); renderer.getDrawingBufferSize(sz);
    var w = Math.max(2, sz.x | 0), h = Math.max(2, sz.y | 0);
    if (POST.rt && POST.w === w && POST.h === h) { return; }
    ['rt', 'a', 'b'].forEach(function (k) { if (POST[k]) { POST[k].dispose(); } });
    var o = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    POST.rt = new THREE.WebGLRenderTarget(w, h, Object.assign({}, o, { depthBuffer: true, samples: Math.min(4, (renderer.capabilities.maxSamples || 4)) }));
    POST.a = new THREE.WebGLRenderTarget(Math.max(2, w >> 2), Math.max(2, h >> 2), o);
    POST.b = new THREE.WebGLRenderTarget(Math.max(2, w >> 2), Math.max(2, h >> 2), o);
    POST.w = w; POST.h = h;
    if (!POST.quad) {
      var vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
      var mk = function (fs, u, tm) { return new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: fs, depthTest: false, depthWrite: false, toneMapped: !!tm }); };
      POST.mats = {
        bright: mk('uniform sampler2D t; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(0.75, 1.5, l), 1.0); }', { t: { value: null } }),
        blur: mk('uniform sampler2D t; uniform vec2 d; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv).rgb * 0.227; c += (texture2D(t, vUv + d * 1.38).rgb + texture2D(t, vUv - d * 1.38).rgb) * 0.316; c += (texture2D(t, vUv + d * 3.23).rgb + texture2D(t, vUv - d * 3.23).rgb) * 0.070; gl_FragColor = vec4(c, 1.0); }', { t: { value: null }, d: { value: new THREE.Vector2() } }),
        comp: mk('uniform sampler2D t; uniform sampler2D bl; uniform float bs; varying vec2 vUv;\nvoid main(){ vec3 c = texture2D(t, vUv).rgb + texture2D(bl, vUv).rgb * bs; vec2 q = vUv - 0.5; float v = smoothstep(0.95, 0.30, length(q * vec2(1.0, 1.0))); c *= mix(0.88, 1.0, v); gl_FragColor = vec4(c, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}', { t: { value: null }, bl: { value: null }, bs: { value: 0.55 } }, true)
      };
      POST.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), POST.mats.bright); POST.quad.frustumCulled = false;
      POST.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      POST.scene = new THREE.Scene(); POST.scene.add(POST.quad);
    }
  }
  function postPass(mat, target) { POST.quad.material = mat; renderer.setRenderTarget(target); renderer.render(POST.scene, POST.cam); }
  function renderFinal() {
    if (Q.level === 'low' || !postSupported()) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
    postBuild();
    renderer.setRenderTarget(POST.rt); renderer.render(scene, camera);
    var M = POST.mats, bloomOn = Q.level === 'high' || Q.level === 'ultra';
    if (bloomOn) {
      M.bright.uniforms.t.value = POST.rt.texture; postPass(M.bright, POST.a);
      M.blur.uniforms.t.value = POST.a.texture; M.blur.uniforms.d.value.set(1 / POST.a.width, 0); postPass(M.blur, POST.b);
      M.blur.uniforms.t.value = POST.b.texture; M.blur.uniforms.d.value.set(0, 1 / POST.a.height); postPass(M.blur, POST.a);
      M.blur.uniforms.t.value = POST.a.texture; M.blur.uniforms.d.value.set(1 / POST.a.width, 0); postPass(M.blur, POST.b);
      M.blur.uniforms.t.value = POST.b.texture; M.blur.uniforms.d.value.set(0, 1 / POST.a.height); postPass(M.blur, POST.a);
    }
    M.comp.uniforms.t.value = POST.rt.texture; M.comp.uniforms.bl.value = POST.a.texture; M.comp.uniforms.bs.value = bloomOn ? 0.55 : 0.0;
    postPass(M.comp, null);
  }
  /* Render resolution targets by long side of the drawing buffer, capped by pixel count (ultra 8.3 MP = 4K UHD, high 3.7 MP = 1440p, med 2.1 MP = 1080p): ultra ~3840 (4K), high ~2560 (2K+), med ~1920 (never below the device's own pixels up to 2x). Low keeps 1.5x max. */
  function hwLimits() {
    var gl = renderer.getContext(), tex = 4096, ms = 4;
    try { tex = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)); } catch (e) { /* default */ }
    try { ms = renderer.capabilities.maxSamples || 4; } catch (e) { /* default */ }
    return { tex: tex, ms: ms };
  }
  function ultraOk() { var h = hwLimits(); return !COARSE && h.ms >= 4 && h.tex >= 8192; }
  /* Estimated bytes per pixel of the scene target: MSAA half-float colour x samples + resolve + MSAA depth. */
  var BYTES_PER_PX = 8 * 4 + 8 + 4 * 4;
  function targetPR() {
    if (Q.level === 'ultra' && !ultraOk()) { Q.level = 'high'; }
    var dpr = window.devicePixelRatio || 1, w = canvasWrap.clientWidth || 360, h = canvasWrap.clientHeight || 520, long = Math.max(w, h);
    var cfg = { ultra: [3840, 3840, 3, 8294400], high: [2560, 3200, 3, 3686400], med: [1920, 2560, 2, 2073600] }[Q.level];
    if (!cfg) { return Math.min(dpr, 1.5); }
    var pr, area = cfg[3], mem = (COARSE ? 200e6 : 400e6) / BYTES_PER_PX;
    if (COARSE) { pr = Math.min(dpr, cfg[2]); }  /* phones and tablets: never above the device's own pixel ratio */
    else {
      pr = Math.min(dpr, cfg[2]);
      if (long * pr < cfg[0]) { pr = cfg[0] / long; }
      if (long * pr > cfg[1]) { pr = cfg[1] / long; }
    }
    area = Math.min(area, mem);
    if (w * h * pr * pr > area) { pr = Math.sqrt(area / (w * h)); }
    var hw = Math.min(hwLimits().tex, 8192);
    if (long * pr > hw) { pr = hw / long; }
    return Math.max(1, Math.min(pr, COARSE ? dpr : 4));
  }
  var anisoSet = 0;
  function setAniso(n) {
    var mx = 4; try { mx = renderer.capabilities.getMaxAnisotropy(); } catch (e) { /* default */ }
    var v = Math.max(1, Math.min(n, mx)); if (v === anisoSet) { return; } anisoSet = v;
    scene.traverse(function (o) { if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { ['map', 'normalMap', 'roughnessMap', 'aoMap', 'emissiveMap'].forEach(function (k) { var t = m[k]; if (t && t.anisotropy !== v) { t.anisotropy = v; t.needsUpdate = true; } }); }); } });
  }
  /* Idea 22: load heat map under each desk. Colour = lerp of pending / max pending over the screen's own colours (cyan, violet, orange). No data = no disc. */
  var HEAT_C = [new THREE.Color(0x22d3ee), new THREE.Color(0x8b5cf6), new THREE.Color(0xf4511e)];
  function heatColor(t, out) { t = Math.max(0, Math.min(1, t)); if (t < 0.5) { out.copy(HEAT_C[0]).lerp(HEAT_C[1], t * 2); } else { out.copy(HEAT_C[1]).lerp(HEAT_C[2], (t - 0.5) * 2); } return out; }
  var heatTmp = new THREE.Color(), heatKey = '';
  /* Idea 23: search and filter. Dims the others (labels, rings, heat discs), glows the matches, camera goes to them on user action. */
  var srch = { q: '', f: 'all', on: false };
  function srchKey() { return srch.on ? srch.f + ':' + srch.q + ':' + Object.keys(people).filter(function (k) { return people[k].match; }).join(',') : '-'; }
  function nrm(x) { return String(x || '').toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[\u0623\u0625\u0622]/g, '\u0627').replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647'); }
  function recMatch(r) {
    if (r.hidden) { return false; }
    var f = srch.f;
    if (f === 'running' && !(r.state === 'running' && !r.stale)) { return false; }
    if (f === 'waiting' && r.state !== 'waiting') { return false; }
    if (f === 'done' && r.state !== 'done') { return false; }
    if (f === 'late' && !(r.state === 'blocked' || r.stale)) { return false; }
    var toks = nrm(srch.q).split(/\s+/).filter(Boolean); if (!toks.length) { return true; }
    var hay = nrm((r.nameText || '') + ' ' + (r.roleText || '') + ' ' + (r.step || '') + ' ' + (r.label && r.label.__st ? r.label.__st.textContent : ''));
    return toks.every(function (t) { return hay.indexOf(t) > -1; });
  }
  function applySearch(fly) {
    var ids = Object.keys(people), n = 0, total = 0, pts = [], outB = 0;
    ids.forEach(function (id) {
      var r = people[id]; if (!r.hidden) { total++; }
      r.match = srch.on ? recMatch(r) : true;
      if (srch.on && !r.match && !r.hidden && r.state === 'blocked') { outB++; }
      if (r.match && srch.on && !r.hidden) { n++; pts.push(r.seat); if (!r.hl) { r.hl = new THREE.Mesh(new THREE.RingGeometry(1.08, 1.26, 40), new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide })); r.hl.rotation.x = -Math.PI / 2; r.hl.position.set(r.seat.x, 0.13, r.seat.z + 0.42); scene.add(r.hl); } }
      var dm = (srch.on && !r.match && r.state !== 'blocked') ? '0.25' : ''; r.label.style.opacity = dm; if (r.label.__s) { r.label.__s.style.opacity = dm; }
    });
    heatKey = '';
    if (fly && srch.on && pts.length) {
      var cx = 0, cz = 0; pts.forEach(function (q) { cx += q.x; cz += q.z; }); cx /= pts.length; cz /= pts.length;
      var sp = 0; pts.forEach(function (q) { sp = Math.max(sp, Math.hypot(q.x - cx, q.z - cz)); });
      userTouch(); flyTo(new THREE.Vector3(cx, 0, cz), pts.length === 1 ? 2.4 : Math.max(1, Math.min(2.2, 20 / (sp + 7))));
    }
    var res = { n: srch.on ? n : total, total: total, on: srch.on, outBlocked: outB, feedOld: feedNewest > 0 && (Date.now() - feedNewest) >= 1800000 };
    if (window.__o3SearchCb) { try { window.__o3SearchCb(res); } catch (e) {} }
    return res;
  }
  function updateHeat() {
    var L = window.__o3Load || {}, ids = Object.keys(people);
    var LM = window.__o3LoadMs || {}, key = JSON.stringify(L) + '|' + srchKey() + '|' + ids.length + '|' + Math.floor(Date.now() / 60000) + '|' + (Q.level === 'low' ? 'l' : 'n');
    if (key === heatKey) { return; } heatKey = key;
    ids.forEach(function (id) {
      var r = people[id], h = r && r.heat; if (!h) { return; }
      var v = L[id];
      if (Q.level === 'low' || typeof v !== 'number' || v < 0) { h.visible = false; return; }
      var t = Math.min(1, v / 8), old = LM[id] && (Date.now() - LM[id]) > 3600000;  /* absolute scale: 8 pending or more = full. Two cues: colour and disc size. Older than 1 h = dimmer. */
      heatColor(t, heatTmp); h.material.color.copy(heatTmp); h.material.opacity = (0.5 + 0.38 * t) * (old ? 0.55 : 1) * (srch.on && !r.match && r.state !== 'blocked' ? 0.25 : 1); var sc = 0.55 + 0.45 * t; h.scale.set(sc, sc, 1); h.visible = true;
    });
  }
  setInterval(function () { try { if (srch.on) { applySearch(false); } updateHeat(); } catch (e) { noteErr(e, 'heat'); } }, 1500);
  function arN(n, a) { return n === 1 ? a[0] : (n === 2 ? a[1] : n + ' ' + (n <= 10 ? a[2] : a[3])); }  /* Arabic counted nouns: 1 singular, 2 dual, 3-10 plural, 11+ singular (Rule 110) */
  var A_MIN = ['دقيقة', 'دقيقتين', 'دقايق', 'دقيقة'], A_EMP = ['موظف واحد', 'موظفين', 'موظفين', 'موظف'];
  function fmtAge(m) {
    if (m < 60) { return arN(m, A_MIN); }
    var d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), r = m % 60;
    function hw(n) { return n === 1 ? 'ساعة' : (n === 2 ? 'ساعتين' : (n <= 10 ? n + ' ساعات' : n + ' ساعة')); }
    if (d >= 1) { var dw = d === 1 ? 'يوم' : (d === 2 ? 'يومين' : (d <= 10 ? d + ' أيام' : d + ' يوم')); return h ? dw + ' و' + hw(h) : dw; }
    return r ? hw(h) + ' و' + arN(r, A_MIN) : hw(h);
  }
  function applyQuality() {
    var pr = targetPR();
    renderer.setPixelRatio(pr); setAniso(Q.level === 'high' || Q.level === 'ultra' ? 16 : 4); var shOn = Q.level !== 'low', shChanged = renderer.shadowMap.enabled !== shOn; renderer.shadowMap.enabled = shOn; sun.castShadow = shOn;
    if (shChanged) { scene.traverse(function (o) { if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { m.needsUpdate = true; }); } }); }
    POST.w = 0; resize();
  }
  function qualityReset() { Q.frames = 0; Q.t0 = performance.now(); Q.okSince = 0; Q.lowWin = 0; }
  document.addEventListener('visibilitychange', qualityReset);
  window.addEventListener('focus', qualityReset);
  var Q_BORN = performance.now();
  function qualityTick() {
    if (Q.locked) { return; }
    var now = performance.now();
    if (document.hidden) { qualityReset(); return; }
    if (now - Q_BORN < 5000) { qualityReset(); return; }
    if (Q.cap != null && now - Q.capAt > 600000) { Q.cap = null; }
    Q.frames++;
    if (now - Q.t0 < 3000) { return; }
    Q.fps = Q.frames * 1000 / (now - Q.t0); Q.frames = 0; Q.t0 = now;
    var order = ['low', 'med', 'high', 'ultra'], i = order.indexOf(Q.level);
    if (Q.fps < ((COARSE && i >= 2) ? 40 : 28) && i > 0) {
      Q.okSince = 0; Q.lowWin = (Q.lowWin || 0) + 1;
      if (Q.lowWin >= 2) { Q.level = order[i - 1]; Q.cap = i - 1; Q.capAt = now; Q.lowWin = 0; applyQuality(); }
    } else {
      Q.lowWin = 0;
      if (Q.fps > 55 && i < Math.min(ultraOk() ? 3 : 2, Q.cap == null ? 3 : Q.cap)) { Q.okSince = Q.okSince || now; if (now - Q.okSince >= 20000) { Q.level = order[i + 1]; Q.okSince = 0; applyQuality(); } }
      else { Q.okSince = 0; }
    }
  }
  [200, 3000, 9000].forEach(function (ms) { setTimeout(function () { anisoSet = 0; setAniso(Q.level === 'high' || Q.level === 'ultra' ? 16 : 4); try { renderer.setPixelRatio(targetPR()); resize(); } catch (e) { /* keep */ } }, ms); });
  window.__q = Q; Q.buf = function () { var c = renderer.domElement; return c.width + 'x' + c.height + ' pr=' + renderer.getPixelRatio().toFixed(2); };

  var alertBar = document.createElement('button'); alertBar.className = 'o3-alertbar'; alertBar.type = 'button'; labelLayer.appendChild(alertBar);
  var alertIds = [], alertKey = '', alertIdx = 0;
  alertBar.addEventListener('click', function () {
    if (!alertIds.length) { return; }
    var r = people[alertIds[alertIdx % alertIds.length]]; alertIdx++;
    if (r && !r.hidden) { userTouch(); flyTo(new THREE.Vector3(r.seat.x, 0, r.seat.z), host.classList.contains('o3-portrait') ? 2.6 : 2.4); }
  });
  function updateAlertBar(time) {
    if (Math.floor(time * 2) === alertBar.__t) { return; } alertBar.__t = Math.floor(time * 2);
    var ids = Object.keys(people).filter(function (k) { var r = people[k]; return r.alert && !r.hidden; });
    var nst = Object.keys(people).filter(function (k) { var r = people[k]; return r.stale && !r.alert && !r.hidden; }).length;
    staleShow = nst <= 3;
    var feedOld = feedNewest > 0 && (Date.now() - feedNewest) >= 1800000;
    var ageMin = feedNewest > 0 ? Math.floor((Date.now() - feedNewest) / 60000) : 0;
    var port = host.classList.contains('o3-portrait');
    var sst = window.__o3Stream, down = !!(sst && sst.down && Date.now() - sst.since > 10000);
    var key = ids.join(',') + '|' + nst + '|' + (port ? 'p' : 'd') + '|' + (feedOld ? ageMin : 'f') + '|' + (down ? 'x' : 'u');
    if (key !== alertKey) {
      alertKey = key; alertIds = ids; alertIdx = 0;
      if (!ids.length && nst <= 3 && !feedOld && !down) { alertBar.classList.remove('on'); alertBar.classList.remove('calm'); return; }
      alertBar.classList.toggle('calm', !ids.length);
      if (!ids.length) { alertBar.textContent = down ? 'الاتصال بالتيار واقف' + (feedOld ? ' وبيانات قديمة من ' + fmtAge(ageMin) : '') : (feedOld ? 'بيانات قديمة: آخر بيانات من ' + fmtAge(ageMin) : arN(nst, A_EMP) + ' في المشهد بدون تحديث من 30 دقيقة'); }
      else {
        var tail = nst ? ' وفيه ' + arN(nst, A_EMP) + ' بدون تحديث' : '';
        if (feedOld) { tail += ' وبيانات قديمة'; }
        if (down) { tail += ' والاتصال واقف'; }
        var nm = ids.slice(0, port ? 1 : 2).map(function (k) { return people[k].nameText || '؟'; }).join('، ');
        alertBar.textContent = '⚠ ' + ids.length + (ids.length === 1 ? ' محتاج تدخل' : ' محتاجين تدخل') + (tail && port ? '' : ': ' + nm + (ids.length > (port ? 1 : 2) ? '…' : '')) + tail;
      }
      alertBar.classList.add('on');
    }
  }
  function alertCam(r) {
    if (!firstFeedDone) { return; }
    setTimeout(function () {
      if (!r.alert || r.hidden || cineDepth !== 0) { return; }
      if (cineGo(new THREE.Vector3(r.seat.x, 0, r.seat.z), (host.classList.contains('o3-portrait') ? 2.6 : 2.4))) { cineEnd(4000); }
    }, 2000);
  }

  /* IDEA49. Stop the animation loop while the tab is hidden, restart it when visible. Low-power mode: low quality, about 30 frames a second. */
  var frameStopped = false, lowPow = false, lowSkip = 0;
  function setLowPower(on) {
    on = !!on; if (on === lowPow) { return; } lowPow = on;
    if (on) { Q.prevLevel = Q.level; Q.prevLocked = Q.locked; Q.level = 'low'; Q.locked = true; }
    else { Q.locked = !!Q.prevLocked; if (Q.prevLevel) { Q.level = Q.prevLevel; } }
    try { applyQuality(); } catch (e) { noteErr(e, 'lowpower'); }
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && frameStopped) { frameStopped = false; requestAnimationFrame(frame); } });
  function frame() {
    if (document.hidden) { frameStopped = true; return; }
    requestAnimationFrame(frame);
    if (lowPow && (lowSkip ^= 1)) { return; }
    qualityTick();
    var dt = Math.min(clock.getDelta(), 0.05), time = clock.elapsedTime;
    // camera easing
    if (cine) {
      var k = Math.min(1, (performance.now() - cine.t0) / cine.dur), sm = smooth(k);
      target.copy(cine.fT).lerp(cine.tT, sm); zoom = cine.fZ + (cine.tZ - cine.fZ) * sm;
      if (k >= 1) { cine = null; }
    } else {
      target.lerp(desiredTarget, 0.08);
      zoom += (desiredZoom - zoom) * Math.min(1, dt * 7);
    }
    if (camMode !== 'free' && !cine && ptCount() === 0) {
      var ct = clock.elapsedTime;
      if (camMode === 'orbit') {
        azUT += dt * 0.28; elUT = 0.5; desiredZoom = 1.15; desiredTarget.set(12.5, 0, 8);
      } else if (camMode === 'fly') {
        desiredTarget.set(12 + 10.5 * Math.sin(ct * 0.11), 0, 8 + 9 * Math.sin(ct * 0.07 + 1.2));
        desiredZoom = 1.3; elUT = 0.3; azUT = 0.55 * Math.sin(ct * 0.09);
      } else if (camMode === 'follow') {
        if (ct - followT > 9 || !followId || !people[followId]) {
          var run = Object.keys(people).filter(function (k) { return people[k].state === 'running' && k !== followId; });
          if (!run.length) { run = Object.keys(people).filter(function (k) { return people[k].state === 'running'; }); }
          if (run.length) { followId = run[Math.floor(Math.random() * run.length)]; followT = ct; }
        }
        var fp = people[followId];
        if (fp) { var pp = fp.away ? fp.person.group.position : fp.seat; desiredTarget.set(pp.x, 0, pp.z); desiredZoom = 2.6; elUT = 0.4; azUT += (0.9 - azUT) * dt * 0.3; }
      }
    }
    mgrWalls.forEach(function (w) { var v = (camDir.x * w.nx + camDir.z * w.nz) > 0.12 ? 0.04 : 0.17; w.m.opacity += (v - w.m.opacity) * Math.min(1, dt * 6); w.m.depthWrite = false; });
    azU += (azUT - azU) * Math.min(1, dt * 9); elU += (elUT - elU) * Math.min(1, dt * 9);
    // slow orbit when idle in the wide view
    var idle = !cine && !cineHome && ptCount() === 0 && performance.now() - lastTouch > 20000 && zoom < 2.2;
    var azT = idle ? Math.sin(clock.elapsedTime * 0.07) * 0.4 : 0;
    az += (azT - az) * (idle ? 0.012 : 0.05);
    placeCamera();
    var portrait = (canvasWrap.clientWidth || 1) / (canvasWrap.clientHeight || 1) < 0.85;
    var showRole = zoom > (portrait ? 3.4 : 2.4);
    var showNames = zoom > (portrait ? 2.6 : 1.7);
    if (host.classList.contains('o3-portrait') !== portrait) { host.classList.toggle('o3-portrait', portrait); }
    var zRects = [];
    (function () { /* keep labels clear of the floor menu, camera buttons and clock */
      var cw = canvasWrap.getBoundingClientRect();
      ['.o3-floors', '.o3-floors-toggle', '.o3-cams', '.o3-clock', '.o3-temp', '.o3-fs-btn'].forEach(function (sel) {
        var e = host.querySelector(sel); if (!e || e.hidden) { return; }
        var cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') { return; }
        var r = e.getBoundingClientRect(); if (!r.width) { return; }
        zRects.push({ x: r.left - cw.left + r.width / 2, y: r.top - cw.top + r.height / 2, w: r.width / 2 + 4, h: r.height / 2 + 4 });
      });
    })();
    var SHORT = { 'غرفة الاجتماعات': 'الاجتماعات', 'مكتب المالك': 'المالك', 'مكتب المديرة': 'المديرة' };
    refreshAvoid(); placed.length = 0;
    var zItems = [];
    Object.keys(zoneInfo).forEach(function (zid) {
      var zi = zoneInfo[zid]; if (!zi.el) { return; }
      if (zi.full === undefined) { zi.full = zi.el.textContent; }
      var want = (portrait && SHORT[zi.full]) ? SHORT[zi.full] : zi.full;
      if (zi.el.textContent !== want) { zi.el.textContent = want; }
      project({ x: zi.cx, z: zi.cz - zi.d / 2 + 0.6 }, 0.6 + floorOff(zid), pt);
      zItems.push({ zi: zi, zid: zid, px: pt.x, py: pt.y, vis: pt.vis });
    });
    zItems.sort(function (a, b) { return a.py - b.py; });
    var zWc = canvasWrap.clientWidth || 0;
    zItems.forEach(function (it) {
      var zi = it.zi;
      var zhw = (zi.el.offsetWidth || 0) / 2 + 14, zx = zWc > zhw * 2 ? Math.min(zWc - zhw - (it.py < 130 ? 58 : 0), Math.max(zhw, it.px)) : it.px;
      var zhh = (zi.el.offsetHeight || 24) / 2 + 3, zy = it.py;
      var zH = canvasWrap.clientHeight || 400; zy = Math.min(zH - zhh - 8, Math.max(zhh + 8, zy));
      for (var pass = 0; pass < 10; pass++) {
        var hit = false;
        for (var zr = 0; zr < zRects.length; zr++) { var q = zRects[zr]; if (Math.abs(zx - q.x) < zhw + q.w && Math.abs(zy - q.y) < zhh + q.h) { zy = q.y + q.h + zhh + 1; hit = true; } }
        if (!hit) { break; }
      }
      var show = !showNames && it.vis && !zi.hidden && !buildOn;
      if (show) { zRects.push({ x: zx, y: zy, w: zhw, h: zhh }); }
      zi.el.style.display = show ? '' : 'none';
      if (show && !placeEl(zi.el, zx, zy, 'c', true)) { show = false; }
      zi.rx = it.px; zi.ry = it.py; zi.rw = zi.el.offsetWidth || 90; zi.rh = zi.el.offsetHeight || 22; zi.rv = show;
    });
    Object.keys(people).forEach(function (id) {
      var r = people[id], pa = r.person.parts;
      if (!r.away) {
        var tt = time + r.time;
        if (r.state === 'running' && !r.stale) {
          pa.armL.rotation.x = -0.95 + Math.sin(tt * 9) * 0.18; pa.armR.rotation.x = -0.95 + Math.sin(tt * 9 + 1.6) * 0.18;
          pa.head.rotation.x = Math.sin(tt * 1.6) * 0.05;
        } else if (r.state === 'waiting') {
          pa.armL.rotation.x = -0.5; pa.armR.rotation.x = -0.5;
          pa.head.rotation.y = Math.sin(tt * 0.8) * 0.35; pa.head.rotation.x = 0;
        } else if (r.state === 'done') {
          pa.head.rotation.x = Math.max(0, Math.sin(tt * 1.4)) * 0.18; pa.head.rotation.y = 0;
        } else if (r.state === 'blocked') {
          pa.head.rotation.z = Math.sin(tt * 3) * 0.12;
        }
        r.ring.material.opacity = r.state === 'running' ? 0.55 + Math.sin(tt * 4) * 0.35 : 0.9;
      } else {
        r.ring.material.opacity = 0.25;
      }
      var feedFresh = feedNewest > 0 && (Date.now() - feedNewest) < 1800000;
      var stale = feedFresh && r.state === 'running' && !r.away && (Date.now() - r.last) > 1800000;
      var al = !r.away && r.state === 'blocked';
      r.stale = stale;
      if (al && !r.alert) { r.alert = true; r.alertAt = performance.now(); alertCam(r); }
      if (!al && r.alert) { r.alert = false; }
      r.beam.visible = al && !r.hidden;
      if (al) {
        var pu = 0.5 + 0.5 * Math.sin(time * 5);
        r.beam.material.opacity = 0.35 + 0.5 * pu;
        r.ring.material.color.setHex(0xef4444); r.ring.material.opacity = 0.5 + 0.5 * pu; r.ring.scale.setScalar(1 + 0.18 * pu);
      } else { r.ring.scale.setScalar(1); }
      if (srch.on) {
        if (!r.match && r.state !== 'blocked') { r.ring.material.opacity *= 0.25; }  /* Rule 92: alerts are never dimmed */
        if (r.hl) { r.hl.visible = !!r.match && !r.hidden; if (r.hl.visible) { var hp = 0.5 + 0.5 * Math.sin(time * 4); r.hl.material.opacity = 0.6 + 0.4 * hp; r.hl.scale.setScalar(1 + 0.1 * hp); } }
      } else if (r.hl && r.hl.visible) { r.hl.visible = false; }
      var mins = Math.max(30, Math.floor((Date.now() - r.last) / 60000)); var wantTxt = al ? 'محتاج تدخل' : 'آخر تحديث من ' + fmtAge(mins); if (r.label.__a.__txt !== wantTxt) { r.label.__a.__txt = wantTxt; r.label.__a.textContent = wantTxt; }  r.label.__a.classList.toggle('is-stale', !al);
      if (ambStamp !== time) { ambStamp = time; ambientLife(time); }
      updateChar(r, dt, tt);
      if (r.received) { r.desk.group.position.y = Math.abs(Math.sin(time * 8)) * 0.05; } else { r.desk.group.position.y = 0; }
      // label
      var headPos = r.away ? r.person.group.position : r.seat;
      var fo = floorOff(r.dept); if (fo) { headPos = new THREE.Vector3(headPos.x, headPos.y + fo, headPos.z); }
      project(headPos, 3.0 + fo, pt);
      var lb = r.label;
      lb.style.display = (pt.vis && !r.hidden && (showNames || r.away)) ? '' : 'none';
      if (lb.style.display !== 'none') { placeEl(lb, pt.x, pt.y, 'b'); }
      lb.classList.toggle('show-role', showRole);
      lb.classList.toggle('is-away', !!r.away);
      var sb = lb.__s;
      var showSt = pt.vis && !r.hidden && !r.away && (r.state === 'running' || r.state === 'blocked' || showNames);
      if (showSt && !showNames) {
        var bx = pt.x, by = pt.y - 4 - 6;
        for (var zk in zoneInfo) { var zz = zoneInfo[zk];
          if (zz.rv && Math.abs(bx - zz.rx) < zz.rw / 2 + 16 && Math.abs(by - zz.ry) < zz.rh / 2 + 10) { showSt = false; break; } }
      }
      sb.style.display = showSt ? 'flex' : 'none';
      if (showSt) {
        sb.classList.toggle('full', showNames);
        var lift = showNames ? (showRole ? 36 : 24) : 4;
        placeEl(sb, pt.x, pt.y - lift, 'b');
      }
      var ab = lb.__a, showAl = (al || (stale && staleShow)) && pt.vis && !r.hidden;
      ab.style.display = showAl ? 'block' : 'none';
      if (showAl) { var okAl = false, offs = [30, 54, 8, 78]; for (var oi = 0; oi < offs.length && !okAl; oi++) { ab.style.display = 'block'; okAl = placeEl(ab, pt.x, pt.y + offs[oi], 'b'); } if (!okAl) { ab.style.display = 'none'; } }
    });
    if (bubbleFor) {
      project(bubbleFor.person.group.position, 2.45, pt);
      if (walkRing) { walkRing.visible = !!(walkFor && walkFor.away); if (walkFor) { walkRing.position.set(walkFor.person.group.position.x, 0.06, walkFor.person.group.position.z); walkRing.rotation.z += dt * 2; } }
      bubbleEl.style.display = ''; if (!bubbleEl.hidden) { placeEl(bubbleEl, pt.x, pt.y, 'b'); }
    }
    updateAlertBar(time);
    stepEnvelopes();
    renderFinal();
  }

  window.addEventListener('resize', resize);
  if (typeof ResizeObserver !== 'undefined') { new ResizeObserver(resize).observe(canvasWrap); }
  resize();
  if (window.WSPower && window.WSPower.low) { setLowPower(true); }
  frame();

  function safeUpdate(feed) {
    try { update(feed); } catch (e) { noteErr(e, 'update'); }
    if (Object.keys(people).length < 5) { failScene(); }
  }
  function failScene() {
    host.classList.remove('o3-active'); document.documentElement.classList.remove('o3-on');
    host.classList.add('o3-failed');
    var lv = document.getElementById('listView'); if (lv) { lv.open = true; }
    if (hint) { hint.hidden = false; hint.textContent = 'المشهد ثلاثي الأبعاد مش شغال على جهازك، عرضنا القائمة بدله.' + (window.__o3err ? ' (' + window.__o3err.slice(0, 90) + ')' : ''); }
    window.Office3D.ready = false;
  }
  setTimeout(function () {
    if (!gotFeed) {
      fetch('feed.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (f) { safeUpdate(f); }).catch(function () { failScene(); });
    }
  }, 3500);
  // ---------- achievements board on the back wall ----------
  var boardCanvas = document.createElement('canvas'); boardCanvas.width = 1480; boardCanvas.height = 720;
  var boardTex = new THREE.CanvasTexture(boardCanvas);
  if (THREE.SRGBColorSpace) { boardTex.colorSpace = THREE.SRGBColorSpace; }
  var boardMesh = new THREE.Mesh(new THREE.PlaneGeometry(9.3, 4.52), new THREE.MeshBasicMaterial({ map: boardTex }));
  boardMesh.position.set(5.3, 2.6, -7.04); scene.add(boardMesh);
  var boardFrame = box(9.6, 4.8, 0.1, 0x2b2f38); boardFrame.position.set(5.3, 2.6, -7.1); scene.add(boardFrame);
  var boardSig = '';
  function dubaiDay(d) { try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dubai' }).format(d); } catch (e) { return d.toDateString(); } }
  function toArNum(n) { try { return new Intl.NumberFormat('ar-EG').format(n); } catch (e) { return String(n); } }
  function updateBoard(feed) {
    var today = dubaiDay(new Date());
    var staff = Array.isArray(feed.staff) ? feed.staff : [];
    var doneToday = 0;
    staff.forEach(function (st) {
      if (stateKey(st.state) === 'done') { var d = st.time ? new Date(st.time) : null; if (d && !isNaN(d) && dubaiDay(d) === today) { doneToday++; } }
    });
    var hs = (Array.isArray(feed.handoffs) ? feed.handoffs : []).filter(function (h) { var d = h && h.time ? new Date(h.time) : null; return d && !isNaN(d); });
    hs.sort(function (a, b) { return new Date(b.time) - new Date(a.time); });
    var hsToday = hs.filter(function (h) { return dubaiDay(new Date(h.time)) === today; });
    var cnt = {}, best = null;
    hsToday.forEach(function (h) { [String(h.from), String(h.to)].forEach(function (id) { cnt[id] = (cnt[id] || 0) + 1; }); });
    Object.keys(cnt).forEach(function (id) { if (people[id] && (!best || cnt[id] > cnt[best])) { best = id; } });
    var busiest = null;
    if (best) { busiest = { name: people[best].nameText, role: people[best].roleText, note: toArNum(cnt[best]) + ' تسليمات النهاردة' }; }
    else {
      var run = staff.filter(function (st) { return stateKey(st.state) === 'running' && st.time; });
      run.sort(function (a, b) { return new Date(b.time) - new Date(a.time); });
      if (run[0]) { busiest = { name: String(run[0].name || ''), role: String(run[0].title || ''), note: 'شغال دلوقتي' }; }
    }
    var last3 = hs.slice(0, 3).map(function (h) {
      var a = people[String(h.from)], b = people[String(h.to)];
      return (a ? a.nameText : '؟') + '  ←  ' + (b ? b.nameText : '؟') + (h.label ? '  ·  ' + String(h.label).slice(0, 22) : '');
    });
    var sig = [doneToday, hsToday.length, busiest ? busiest.name + busiest.note : '', last3.join('|'), today].join('#');
    if (sig === boardSig) { return; }
    boardSig = sig;
    drawBoard(doneToday, hsToday.length, busiest, last3);
  }
  function drawBoard(done, hsN, busiest, last3) {
    var c = boardCanvas.getContext('2d'), W = 1480, H = 720;
    c.clearRect(0, 0, W, H);
    var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1f2a3a'); g.addColorStop(1, '#141b27');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#f4511e'; c.lineWidth = 8; c.strokeRect(8, 8, W - 16, H - 16);
    c.direction = 'rtl'; c.textAlign = 'right'; c.textBaseline = 'alphabetic';
    var F = 'system-ui, "Segoe UI", Tahoma, Arial, sans-serif';
    c.fillStyle = '#ffd98a'; c.font = '800 54px ' + F; c.fillText('🏆 لوحة الإنجازات', W - 50, 90);
    c.fillStyle = '#4ade80'; c.beginPath(); c.arc(60, 68, 10, 0, 7); c.fill();
    c.textAlign = 'left'; c.direction = 'ltr'; c.fillStyle = '#8fa0b5'; c.font = '700 26px ' + F; c.fillText('LIVE', 82, 77);
    c.textAlign = 'right'; c.direction = 'rtl';
    function card(x, w, title) { c.fillStyle = 'rgba(255,255,255,0.07)'; c.beginPath(); if (c.roundRect) { c.roundRect(x, 125, w, 555, 22); } else { c.rect(x, 125, w, 555); } c.fill(); c.fillStyle = '#9fb3c8'; c.font = '700 32px ' + F; c.fillText(title, x + w - 26, 175); }
    // right card: done today
    card(790, 650, 'مهام خلصت النهاردة');
    c.fillStyle = '#4ade80'; c.font = '900 210px ' + F; c.textAlign = 'center'; c.fillText(toArNum(done), 1115, 400);
    c.fillStyle = '#cfe0f2'; c.font = '700 34px ' + F; c.fillText('تسليمات النهاردة: ' + toArNum(hsN), 1115, 480);
    c.textAlign = 'right';
    c.fillStyle = '#9fb3c8'; c.font = '700 30px ' + F; c.fillText('أنشط موظف', 1414, 560);
    c.fillStyle = '#ffd98a'; c.font = '800 44px ' + F; c.fillText(busiest ? busiest.name : '—', 1414, 618);
    c.fillStyle = '#cfe0f2'; c.font = '600 28px ' + F; c.fillText(busiest ? (busiest.role + ' · ' + busiest.note) : 'لسه محدش اتحرك', 1414, 660);
    // left card: last 3 handoffs
    card(40, 720, 'آخر 3 تسليمات');
    c.font = '700 34px ' + F;
    if (!last3.length) { c.fillStyle = '#7d8da1'; c.fillText('مفيش تسليمات لسه', 720, 300); }
    last3.forEach(function (t, i) {
      var y = 250 + i * 130;
      c.fillStyle = 'rgba(58,160,255,0.16)'; c.fillRect(70, y - 52, 660, 100);
      c.fillStyle = '#58b0ff'; c.font = '900 40px ' + F; c.fillText(toArNum(i + 1), 712, y + 10);
      c.fillStyle = '#ffffff'; c.font = '700 33px ' + F; c.fillText(t, 650, y + 10);
    });
    boardTex.needsUpdate = true;
  }
  drawBoard(0, 0, null, []);

  // ---------- optional ambient office sound (synthesized in the browser, no audio files) ----------
  var ambient = { ctx: null, on: false, nodes: null, timer: 0 };
  function startAmbient() {
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) { return false; }
    if (!ambient.ctx) { ambient.ctx = new AC(); }
    var ctx = ambient.ctx; if (ctx.state === 'suspended') { ctx.resume(); }
    var len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0), last = 0;
    for (var i = 0; i < len; i++) { var w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    var src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
    var gn = ctx.createGain(); gn.gain.value = 0.0; gn.gain.linearRampToValueAtTime(0.022, ctx.currentTime + 3);
    src.connect(lp); lp.connect(gn); gn.connect(ctx.destination); src.start();
    ambient.nodes = { src: src, gn: gn };
    var nb = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.05), ctx.sampleRate), nd = nb.getChannelData(0);
    for (var j = 0; j < nd.length; j++) { nd[j] = (Math.random() * 2 - 1) * Math.exp(-j / (nd.length * 0.18)); }
    (function click() {
      if (!ambient.on) { return; }
      var s2 = ctx.createBufferSource(); s2.buffer = nb; var hp = ctx.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 1400 + Math.random() * 900; hp.Q.value = 1.2;
      var g2 = ctx.createGain(); g2.gain.value = 0.006 + Math.random() * 0.008; s2.connect(hp); hp.connect(g2); g2.connect(ctx.destination); s2.start();
      ambient.timer = setTimeout(click, 500 + Math.random() * 2200);
    })();
    return true;
  }
  function stopAmbient() {
    clearTimeout(ambient.timer);
    if (ambient.nodes) { var n = ambient.nodes; ambient.nodes = null; try { n.gn.gain.linearRampToValueAtTime(0, ambient.ctx.currentTime + 0.4); setTimeout(function () { try { n.src.stop(); } catch (e) { /* ok */ } }, 500); } catch (e) { /* ok */ } }
  }
  var soundBtn = document.createElement('button'); soundBtn.type = 'button'; soundBtn.className = 'o3-sound'; soundBtn.textContent = '🔇'; soundBtn.setAttribute('aria-label', 'صوت المكتب');
  soundBtn.addEventListener('click', function () {
    if (!ambient.on) { ambient.on = true; if (startAmbient()) { soundBtn.textContent = '🔊'; soundBtn.classList.add('on'); } else { ambient.on = false; } }
    else { ambient.on = false; stopAmbient(); soundBtn.textContent = '🔇'; soundBtn.classList.remove('on'); }
  });
  (host.querySelector('.o3-stage') || host).appendChild(soundBtn);


  // ---------- CC0 characters (Quaternius, Ultimate Animated Character Pack) ----------
  var CHAR_KEYS = ['businessman', 'woman', 'man', 'scientist', 'doctor', 'nurse', 'teen', 'athlete'];
  var FEMALE = ' سلمى ليلى دعاء آية دينا هالة نهى رشا مروة شهد هدى سلوى ياسمين سمر جيهان منى رنا هبة كوثر إيمان سارة لبنى نيرة ريم ';
  var charTpl = {}, charLoader = null, CHAR_SCALE = 0.62;
  var CHAR_SIT = { y: -0.02, z: 0.0 };
  function loadScriptTag(src, ok, bad) {
    var sc = document.createElement('script'); sc.src = src; sc.async = true;
    sc.onload = ok; sc.onerror = function () { if (bad) { bad(); } };
    document.head.appendChild(sc);
  }
  function loadParts(key, n, ok, bad) {
    if (n >= ({businessman: 5, woman: 5, man: 5, scientist: 4, doctor: 5, nurse: 6, teen: 3, athlete: 3}[key])) { ok(); return; }
    loadScriptTag('o3g_' + key + '_' + n + '.js?v=6', function () { loadParts(key, n + 1, ok, bad); }, bad);
  }
  function charKeyFor(id) {
    var rec = people[id], nm = rec && rec.nameText ? rec.nameText.trim() : '';
    var fem = id === 'mgr' || (nm && FEMALE.indexOf(' ' + nm + ' ') >= 0);
    var hh = hashStr(id + 'c');
    if (!nm && id !== 'mgr') { return CHAR_KEYS[hh % 8]; }
    var FP = ['woman','scientist','nurse','athlete','woman'], MP = ['man','businessman','doctor','teen','man'];
    return fem ? (id === 'mgr' ? 'woman' : FP[hh % 5]) : MP[hh % 5];
  }
  function initCharacters() {
    if (window.__o3NoChars) { return; }
    loadScriptTag('o3loaders.js?v=1', function () {
      var L = window.O3Loaders; if (!L) { return; }
      charLoader = new L.GLTFLoader(); charLoader.setMeshoptDecoder(L.MeshoptDecoder);
      var i = 0;
      (function next() {
        if (i >= CHAR_KEYS.length) { return; }
        var key = CHAR_KEYS[i++];
        loadParts(key, 0, function () {
          try {
            var b64 = (window.O3Models || {})[key]; if (!b64) { next(); return; }
            var bin = atob(b64), u = new Uint8Array(bin.length);
            for (var k = 0; k < bin.length; k++) { u[k] = bin.charCodeAt(k); }
            delete window.O3Models[key];
            charLoader.parse(u.buffer, '', function (gltf) {
              var bb = new THREE.Box3().setFromObject(gltf.scene); charTpl[key] = { scene: gltf.scene, clips: gltf.animations, h: bb.max.y - bb.min.y, minY: bb.min.y };
              Object.keys(people).forEach(function (pid) { upgradePerson(people[pid]); });
              next();
            }, function (e) { noteErr(e, 'glb ' + key); next(); });
          } catch (e) { noteErr(e, 'char ' + key); next(); }
        }, next);
      })();
    });
  }
  var G_H = 1.7;
  function upgradePerson(rec) {
    if (rec.char) { return; }
    var key = charKeyFor(rec.id), tpl = charTpl[key]; if (!tpl) { return; }
    var L = window.O3Loaders, inst = L.SkeletonUtils.clone(tpl.scene);
    inst.traverse(function (o) { if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; o.receiveShadow = false; } });
    var h = hashStr(rec.id), wrap = new THREE.Group(); wrap.add(inst);
    if (!tpl.hh) { inst.updateMatrixWorld(true); var tb = {}; inst.traverse(function (o) { if (o.isBone) { tb[o.name] = o; } }); var vh = new THREE.Vector3(), vt = new THREE.Vector3(), vt2 = new THREE.Vector3(); if (tb.Head && tb.LeftToeBase) { tb.Head.getWorldPosition(vh); tb.LeftToeBase.getWorldPosition(vt); (tb.RightToeBase || tb.LeftToeBase).getWorldPosition(vt2); var ty = Math.min(vt.y, vt2.y); tpl.hh = (vh.y - ty) * 1.12; tpl.my = ty - (vh.y - ty) * 0.02; } else { tpl.hh = tpl.h; tpl.my = tpl.minY; } }
    var sc = G_H / tpl.hh * (0.93 + (h % 15) * 0.01), wd = 0.95 + (hashStr(rec.id + 'w') % 12) * 0.01; inst.scale.set(sc * wd, sc, sc * wd);
    /* variety: every person gets their own copy of the textured material with a small tint, so the same model does not look the same */
    try { var tn = hashStr(rec.id + 't'), tk = [[1, 1, 1], [1.12, 1.0, 0.92], [0.92, 1.02, 1.12], [1.06, 1.1, 0.9], [0.9, 0.92, 1.0], [1.1, 0.94, 1.1], [1.0, 1.08, 1.08]][tn % 7], lm = 0.88 + ((tn >> 3) % 6) * 0.04; inst.traverse(function (o) { if (o.isMesh && o.material && o.material.color) { o.material = o.material.clone(); o.material.color.setRGB(Math.min(1.2, tk[0] * lm), Math.min(1.2, tk[1] * lm), Math.min(1.2, tk[2] * lm)); } }); } catch (e) { /* keep the original look */ }
    var bones = {}; inst.traverse(function (o) { if (o.isBone) { bones[o.name] = o; o.userData.bp = o.position.clone(); o.userData.br = o.rotation.clone(); } });
    var g = rec.person.group;
    g.children.forEach(function (c) { c.visible = false; });
    g.add(wrap); g.visible = true;
    var mixer = new THREE.AnimationMixer(inst), acts = {};
    tpl.clips.forEach(function (cl) { acts[cl.name] = mixer.clipAction(cl); });
    rec.char = wrap; rec.inst = inst; rec.bones = bones; rec.mixer = mixer; rec.acts = acts; rec.cMode = ''; rec.lastPos = g.position.clone();
    rec.gh = tpl.hh * sc; rec.minY = tpl.my * sc;
    setCharMode(rec, 'sit', true);
  }
  function resetBones(r) { Object.keys(r.bones).forEach(function (k) { var b = r.bones[k]; b.position.copy(b.userData.bp); b.rotation.copy(b.userData.br); }); }
  var WX = new THREE.Vector3(1, 0, 0), WZ = new THREE.Vector3(0, 0, 1);
  function wrot(r, bone, ax, ang) {
    if (!bone || !bone.parent) { return; }
    r.person.group.updateMatrixWorld(true);
    var pq = new THREE.Quaternion(); bone.parent.getWorldQuaternion(pq);
    var qw = new THREE.Quaternion().setFromAxisAngle(ax, ang);
    bone.quaternion.copy(pq.clone().invert().multiply(qw).multiply(pq).multiply(bone.quaternion));
  }
  function seatPose(r) {
    resetBones(r); var b = r.bones; if (!b.Hips) { return; }
    ['Left', 'Right'].forEach(function (sd, i) {
      var sg = i === 0 ? 1 : -1;
      wrot(r, b[sd + 'UpLeg'], WX, -1.5); wrot(r, b[sd + 'Leg'], WX, 1.5); wrot(r, b[sd + 'Foot'], WX, -0.1);
      wrot(r, b[sd + 'Arm'], WZ, sg * -0.3); wrot(r, b[sd + "Arm"], WX, -0.5); wrot(r, b[sd + "ForeArm"], WX, -1.15);
    });
    wrot(r, b.Spine, WX, -0.08);
  }
  function setCharMode(r, mode, instant) {
    if (r.cMode === mode || !r.acts) { return; }
    var walking = mode === 'walk' || mode === 'walkc';
    r.mixer.stopAllAction();
    if (walking && r.acts.walk) { resetBones(r); r.acts.walk.reset().fadeIn(instant ? 0 : 0.2).play(); r.char.position.set(0, -r.minY, 0); }
    else if (mode === 'sit') { seatPose(r); r.sitQ = {}; ['RightArm', 'RightForeArm'].forEach(function (n) { if (r.bones[n]) { r.sitQ[n] = r.bones[n].quaternion.clone(); } }); r.char.position.set(0, 0, 0); r.person.group.updateMatrixWorld(true); if (r.bones.Hips) { var hw = new THREE.Vector3(), gw = new THREE.Vector3(); r.bones.Hips.getWorldPosition(hw); r.person.group.getWorldPosition(gw); r.char.position.set(-(hw.x - gw.x), 0.67 - (hw.y - gw.y), -(hw.z - gw.z) + CHAR_SIT.z); } r.sitBase = true; }
    else { resetBones(r); r.char.position.set(0, -r.minY, 0); }
    r.cMode = mode;
  }
  function updateChar(r, dt, tt) {
    if (!r.char) { return; }
    var g = r.person.group;
    var moved = g.position.distanceToSquared(r.lastPos) > 1e-6; r.lastPos.copy(g.position);
    var mode = r.away ? (moved ? (r.carry ? 'walkc' : 'walk') : 'idle') : 'sit';
    setCharMode(r, mode);
    if (mode === 'walk' || mode === 'walkc') { r.mixer.update(dt); r.char.rotation.y = 0; return; }
    if (mode === 'sit') {
      var b = r.bones, run = r.state === 'running';
      ['Left', 'Right'].forEach(function (sd, i) {
        var fa = b[sd + 'ForeArm']; if (!fa) { return; }
      });
      if (r.sitQ) { for (var qn in r.sitQ) { b[qn].quaternion.copy(r.sitQ[qn]); } }
      if (b.Head) { b.Head.rotation.x = b.Head.userData.br.x; }
      if (b.Head) { b.Head.rotation.y = r.state === 'waiting' ? Math.sin(tt * 0.8) * 0.3 : (run ? Math.sin(tt * 1.1) * 0.06 : 0); }
      if (b.Spine) { b.Spine.rotation.x = 0.08 + Math.sin(tt * 1.6 + (r.fidPh || 0)) * 0.012; }
      // idle fidget every 8-20s: look around, nod, sip, lean back
      var now = performance.now() / 1000;
      if (!r.fidNext) { r.fidNext = now + 4 + Math.random() * 14; r.fidPh = Math.random() * 6; }
      if (now > r.fidNext && !r.fid) { r.fid = { k: ['look', 'nod', 'sip', 'lean'][Math.floor(Math.random() * 4)], t0: now, d: 1.8 + Math.random() * 0.8, s: Math.random() < 0.5 ? 1 : -1 }; }
      if (r.fid) {
        var pr = (now - r.fid.t0) / r.fid.d;
        if (pr >= 1) { r.fid = null; r.fidNext = now + 8 + Math.random() * 12; }
        else {
          var e = Math.sin(pr * Math.PI), k = r.fid.k;
          if (k === 'look' && b.Head) { b.Head.rotation.y += r.fid.s * 0.55 * e; }
          else if (k === 'nod' && b.Head) { b.Head.rotation.x += Math.sin(pr * Math.PI * 4) * 0.12 * e; }
          else if (k === 'sip' && b.RightForeArm) { wrot(r, b.RightForeArm, WX, -0.9 * e); if (b.RightArm) { wrot(r, b.RightArm, WX, -0.3 * e); } if (b.Head) { b.Head.rotation.x -= 0.1 * e; } }
          else if (k === 'lean' && b.Spine) { b.Spine.rotation.x -= 0.14 * e; if (b.Head) { b.Head.rotation.x -= 0.05 * e; } }
        }
      }
    }
  }

  var shadowCount = -1;
  function applyShadows() {
    var n = Object.keys(people).length; if (n === shadowCount) { return; } shadowCount = n;
    scene.traverse(function (o) {
      if (!o.isMesh || !o.material) { return; }
      if (o.material.isMeshBasicMaterial) { return; }
      var g = o.geometry && o.geometry.type;
      if (g === 'PlaneGeometry') { return; }
      o.castShadow = true; o.receiveShadow = true;
    });
    floor.castShadow = false; carpet.castShadow = false; carpet.receiveShadow = true; floor.receiveShadow = true;
  }
  var viewBtn = document.createElement('button'); viewBtn.type = 'button'; viewBtn.className = 'o3-sound o3-view'; viewBtn.style.display = 'none'; viewBtn.textContent = '🎥'; viewBtn.setAttribute('aria-label', 'تبديل زاوية الكاميرا');
  function syncViewBtn() { viewBtn.classList.toggle('on', perspMode); }
  viewBtn.addEventListener('click', function () {
    perspMode = !perspMode; try { localStorage.setItem('o3-persp', perspMode ? '1' : '0'); } catch (e) { /* ok */ }
    syncViewBtn();
  });
  var camBar = document.createElement('div'); camBar.className = 'o3-cams';
  function setCamMode(m) {
    camMode = m;
    Object.keys(camBtns).forEach(function (k) { camBtns[k].classList.toggle('on', k === m); });
    if (m !== 'free') { cine = null; cineHome = null; cineDepth = 0; clearTimeout(cineTimer); followT = -99; if (m === 'orbit') { elUT = 0.5; } }
  }
  [['free', 'حرّ'], ['fly', 'طيران'], ['orbit', 'دوران'], ['follow', 'متابعة']].forEach(function (p) {
    var b = document.createElement('button'); b.type = 'button'; b.textContent = p[1]; b.addEventListener('click', function () { userTouch(); setCamMode(p[0]); });
    camBtns[p[0]] = b; camBar.appendChild(b);
  });
  var fsBtn = document.createElement('button'); fsBtn.type = 'button'; fsBtn.className = 'o3-fs-btn'; fsBtn.textContent = 'ملء الشاشة'; fsBtn.setAttribute('aria-label', 'ملء الشاشة');
  function isFs() { return document.documentElement.classList.contains('o3-fs'); }
  function setFs(on) {
    var de = document.documentElement;
    de.classList.toggle('o3-fs', on); fsBtn.textContent = on ? 'خروج' : 'ملء الشاشة';
    try {
      if (on) { var rq = de.requestFullscreen || de.webkitRequestFullscreen; if (rq && !document.fullscreenElement && !document.webkitFullscreenElement) { var pr = rq.call(de); if (pr && pr.catch) { pr.catch(function () { /* ok */ }); } } }
      else { var ex = document.exitFullscreen || document.webkitExitFullscreen; if ((document.fullscreenElement || document.webkitFullscreenElement) && ex) { var p2 = ex.call(document); if (p2 && p2.catch) { p2.catch(function () { /* ok */ }); } } }
    } catch (e) { /* ok */ }
    window.scrollTo(0, 0);
    setTimeout(function () { window.dispatchEvent(new Event('resize')); resize(); }, 120);
  }
  fsBtn.addEventListener('click', function () { setFs(!isFs()); });
  document.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement && isFs()) { setFs(false); } });
  (host.querySelector('.o3-stage') || host).appendChild(fsBtn);
  var floorBar = document.createElement('div'); floorBar.className = 'o3-floors';
  [[0, 'كل الأدوار'], [1, 'الدور 1'], [2, 'الدور 2'], [3, 'الدور 3'], [4, 'مكتب المديرة'], [5, 'المبنى الزجاجي']].forEach(function (p) {
    var b = document.createElement('button'); b.type = 'button'; b.textContent = p[1];
    b.title = p[0] === 5 ? 'كل الأدوار فوق بعض في مبنى زجاجي' : p[0] === 4 ? 'مكتب المديرة لوحدها، معزول عن الموظفين' : p[0] === 1 ? 'الترند، الفيديو' : p[0] === 2 ? 'المحتوى، جيسيكا' : p[0] === 3 ? 'السيو، الأدوات، الإيميل، المراجعة' : 'كل الأقسام';
    b.addEventListener('click', function () { userTouch(); setCamMode('free'); setFloor(p[0]); floorCap.textContent = p[0] ? b.title : ''; });
    floorBtns[p[0]] = b; floorBar.appendChild(b);
  });
  // ---------- live roster panel ----------
  var rosterBtn = document.createElement('button'); rosterBtn.type = 'button'; rosterBtn.className = 'o3-sound'; rosterBtn.textContent = '👥'; rosterBtn.setAttribute('aria-label', 'مين شغال دلوقتي'); rosterBtn.style.cssText = 'position:absolute;top:60px;left:12px;z-index:6;';
  var rosterPanel = document.createElement('div'); rosterPanel.style.cssText = 'position:absolute;top:100px;left:12px;z-index:7;width:230px;max-height:55%;overflow:auto;background:rgba(14,20,34,.92);color:#fff;border-radius:12px;padding:8px;font-size:12px;direction:rtl;display:none;box-shadow:0 6px 24px rgba(0,0,0,.4)';
  var STAT = { running: ['شغال', '#3aa0ff'], waiting: ['مستني', '#f6c453'], done: ['خلّص', '#4ade80'], blocked: ['واقف', '#f87171'], unknown: ['مش شغال', '#9aa0aa'] };
  function renderRoster() {
    var ids = Object.keys(people).filter(function (i) { return people[i].nameText; });
    var cnt = { running: 0, waiting: 0, done: 0, blocked: 0, unknown: 0 };
    var rows = ids.map(function (i) { var r = people[i], st = STAT[r.state] ? r.state : 'unknown'; cnt[st]++; return { st: st, n: r.nameText, role: r.roleText || '' }; });
    var ord = { running: 0, waiting: 1, blocked: 2, done: 3, unknown: 4 };
    rows.sort(function (a, b) { return ord[a.st] - ord[b.st]; });
    var h = '<div style="font-weight:700;margin-bottom:6px">الموظفين: شغال ' + cnt.running + '، مستني ' + cnt.waiting + '، مش شغال ' + (cnt.unknown + cnt.done) + '</div>';
    rows.forEach(function (x) { h += '<div style="display:flex;align-items:center;gap:6px;padding:3px 0;border-top:1px solid rgba(255,255,255,.08)"><span style="width:8px;height:8px;border-radius:50%;background:' + STAT[x.st][1] + ';flex:none"></span><b>' + x.n.replace(/</g, '') + '</b><span style="opacity:.65;flex:1">' + x.role.replace(/</g, '') + '</span><span style="color:' + STAT[x.st][1] + '">' + STAT[x.st][0] + '</span></div>'; });
    rosterPanel.innerHTML = h;
  }
  var rosterTimer = 0;
  rosterBtn.addEventListener('click', function () { var on = rosterPanel.style.display === 'none'; rosterPanel.style.display = on ? 'block' : 'none'; clearInterval(rosterTimer); if (on) { renderRoster(); rosterTimer = setInterval(renderRoster, 1500); } });
  (host.querySelector('.o3-stage') || host).appendChild(rosterBtn); (host.querySelector('.o3-stage') || host).appendChild(rosterPanel);
  window.__o3Roster = function () { rosterBtn.click(); };
  var floorCap = document.createElement('span'); floorCap.className = 'o3-floor-cap'; floorBar.appendChild(floorCap);
  floorBtns[0].classList.add('on');
  (host.querySelector('.o3-stage') || host).appendChild(floorBar);
  var floorTog = document.createElement('button'); floorTog.type = 'button'; floorTog.className = 'o3-floors-toggle'; floorTog.textContent = 'الأدوار ▾'; floorTog.setAttribute('aria-expanded', 'false');
  (host.querySelector('.o3-stage') || host).appendChild(floorTog);
  /* IDEA71-AREAS-BEGIN. Area tabs live inside the floors menu (the "الأدوار" button), so they never cover the scene by themselves and the labels already keep clear of that menu. One tap flies the camera to a place. The chosen tab shows a tick and aria-selected (a second cue besides colour); touching the scene clears it. */
  var AREA_TABS = [['all', 'الكل'], ['work', 'الشغل'], ['lounge', 'الاستراحة'], ['meet', 'الاجتماعات'], ['mgr', 'المديرة']];
  var areaBar = document.createElement('div'); areaBar.className = 'o3-areas'; areaBar.setAttribute('role', 'tablist'); areaBar.setAttribute('aria-label', 'أماكن المكتب'); var areaBtns = {};
  function areaMark(k) { Object.keys(areaBtns).forEach(function (id) { var on = id === k, b = areaBtns[id]; b.setAttribute('aria-selected', on ? 'true' : 'false'); b.classList.toggle('on', on); b.textContent = (on ? '\u2713 ' : '') + b.getAttribute('data-t'); }); }
  function areaGo(k) {
    userTouch(); setCamMode('free');
    if (k === 'all') { resetView(); }
    else if (k === 'work') { flyTo(new THREE.Vector3(12.5, 0, 9), (canvasWrap.clientWidth || 1) / (canvasWrap.clientHeight || 1) < 0.85 ? 0.9 : 1.2); }
    else if (k === 'mgr') { flyTo(new THREE.Vector3(11.5, 0, -3.6), 3.2); }
    else { var z = zoneInfo[k === 'meet' ? 'meet' : k]; if (!z) { return; } flyTo(new THREE.Vector3(z.cx, 0, k === 'meet' ? -3.6 : z.cz), k === 'meet' ? 3.0 : 1.5); }
    areaMark(k);
  }
  AREA_TABS.forEach(function (t) {
    var b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', 'false'); b.setAttribute('data-t', t[1]); b.setAttribute('data-area', t[0]); b.textContent = t[1];
    b.addEventListener('click', function () { areaGo(t[0]); }); areaBtns[t[0]] = b; areaBar.appendChild(b);
  });
  floorBar.appendChild(areaBar);
  el.addEventListener('pointerdown', function () { areaMark(''); });
  window.__o3Area = areaGo;
  /* IDEA71-AREAS-END */
  var phoneMQ = window.matchMedia ? window.matchMedia('(max-width: 600px)') : { matches: false };
  function syncFloorMenu(open) { var closed = phoneMQ.matches && !open; floorBar.classList.toggle('is-closed', closed); floorTog.setAttribute('aria-expanded', open ? 'true' : 'false'); floorTog.textContent = open ? 'الأدوار ▴' : 'الأدوار ▾'; }
  floorTog.addEventListener('click', function () { syncFloorMenu(floorBar.classList.contains('is-closed')); });
  floorBar.addEventListener('click', function (e) { if (phoneMQ.matches && e.target && e.target.tagName === 'BUTTON') { setTimeout(function () { syncFloorMenu(false); }, 60); } });
  syncFloorMenu(false);
  camBtns.free.classList.add('on');
  (host.querySelector('.o3-stage') || host).appendChild(camBar);
  syncViewBtn();
  (host.querySelector('.o3-stage') || host).appendChild(viewBtn);

  /* Idea 25: minimap. Plan view of the office (x right, z down). Dots = people by real state, polygon = what the camera sees, click = fly there. */
  (function () {
    var stage = host.querySelector('.o3-stage') || host, MX0 = -5.5, MX1 = 28.5, MZ0 = -7.5, MZ1 = 24.5, W = 136, H = Math.round(W * (MZ1 - MZ0) / (MX1 - MX0));
    var wrap = document.createElement('div'); wrap.className = 'o3-minimap'; wrap.setAttribute('dir', 'rtl');
    wrap.style.cssText = 'display:flex;flex-direction:column;gap:6px;align-items:center;margin:6px auto;width:min(560px,calc(100vw - 20px));box-sizing:border-box;padding:0 6px';
/* LEGEND-BEGIN. Idea 57: the "؟ شرح" button and its bottom sheet. Static Arabic text only: no data, no network, no storage. role=dialog, Arabic aria-label, ESC or the close button or a tap outside closes it. Every colour has a word next to it. */
    var LEGEND_ROWS = [
      ['الألوان (حلقة الموظف في المشهد ونقطته في الخريطة)', [['#3aa0ff', 'أزرق = شغّال'], ['#f6c453', 'أصفر = مستني'], ['#4ade80', 'أخضر = خلص'], ['#f87171', 'أحمر = واقف، ومعاه علامة محتاج تدخل'], ['#9aa0aa', 'رمادي = غير معروف، أو شغّال بس ماحدّثش من أكتر من 30 دقيقة، أو كل الحالات قديمة']]],
      ['العلامات', [['', '\u26A0 ممكن يتأخر: الشغلة بدأت وعدّى عليها وقت أطول من المعتاد ولسه ما خلصتش.'], ['', 'محتاج تدخل: موظف واقف ومحتاج حد يتدخل.'], ['', 'بيانات قديمة: مفيش تحديث حديث، فالألوان رمادي ومش مؤكدة، ما عدا الأحمر.'], ['', 'محتاج قرارك: كارت بيستنى قرارك. الرد بيتم برّه الشاشة دي.']]],
      ['الأرقام', [['', 'الأعداد اللي فوق بتعدّ اللي بعتوا تحديث في آخر 30 دقيقة بس.'], ['', 'ملخص اليوم: أرقام اليوم من اللي الجهاز ده شافه. "أمس: لسه مفيش" يعني الموبايل ده مالوش سجل لأمس لسه، مش إن أمس كان صفر.']]],
      ['اللمس', [['', 'اضغط على موظف أو مكتب تشوف شغله. اسحب بإصبع تدوّر المشهد، وبإصبعين قرّب وحرّك.'], ['', 'زر "ثبّت" على كارت الموظف بيحطه في شريط المثبّتين. بيتحفظ على موبايلك بس.']]]
    ];
    var legendEl = null, legendBack = null;
    function legendClose() { if (legendEl) { var f = legendEl.__from; if (legendEl.parentNode) { legendEl.parentNode.removeChild(legendEl); } if (legendBack && legendBack.parentNode) { legendBack.parentNode.removeChild(legendBack); } legendEl = null; legendBack = null; if (f && f.focus) { try { f.focus({ preventScroll: true }); } catch (e) { /* ignore */ } } } }
    function legendOpen(from) {
      if (legendEl) { return; }
      legendBack = document.createElement('div'); legendBack.style.cssText = 'position:fixed;left:0;right:0;top:0;bottom:0;background:rgba(0,0,0,.55);z-index:9998';
      legendBack.addEventListener('click', legendClose);
      var sh = document.createElement('div'); sh.id = 'o3-legend'; sh.setAttribute('dir', 'rtl'); sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); sh.setAttribute('aria-label', 'شرح الألوان والعلامات'); sh.__from = from || null;
      sh.style.cssText = 'position:fixed;left:0;right:0;bottom:0;max-height:80vh;overflow-y:auto;box-sizing:border-box;padding:14px 16px 18px;background:#070d18;color:#fff;border-top:2px solid #f4511e;border-radius:18px 18px 0 0;font:500 15px/1.8 "Noto Kufi Arabic",sans-serif;z-index:9999';
      var h = document.createElement('div'); h.textContent = 'شرح الألوان والعلامات'; h.style.cssText = 'font-size:17px;font-weight:800;margin-bottom:6px'; sh.appendChild(h);
      LEGEND_ROWS.forEach(function (g) {
        var t = document.createElement('div'); t.textContent = g[0]; t.style.cssText = 'color:#22d3ee;font-weight:700;margin:10px 0 2px'; sh.appendChild(t);
        g[1].forEach(function (r) {
          var row = document.createElement('div'); row.style.cssText = 'display:flex;gap:8px;align-items:flex-start;padding:2px 0';
          if (r[0]) { var d = document.createElement('span'); d.setAttribute('aria-hidden', 'true'); d.style.cssText = 'flex:0 0 14px;width:14px;height:14px;margin-top:8px;border-radius:50%;border:1px solid #fff;background:' + r[0]; row.appendChild(d); }
          var x = document.createElement('span'); x.textContent = r[1]; row.appendChild(x); sh.appendChild(row);
        });
      });
      var cb = document.createElement('button'); cb.type = 'button'; cb.textContent = 'تمام'; cb.style.cssText = 'min-height:48px;min-width:48px;margin-top:12px;padding:6px 22px;border-radius:999px;border:1px solid #c2410c;background:#c2410c;color:#fff;font:700 15px "Noto Kufi Arabic",sans-serif;cursor:pointer';
      cb.addEventListener('click', legendClose); sh.appendChild(cb);
      sh.addEventListener('keydown', function (e) { if (e.key === 'Escape') { legendClose(); } else if (e.key === 'Tab') { e.preventDefault(); try { cb.focus({ preventScroll: true }); } catch (x) { /* ignore */ } } });
      legendEl = sh; document.body.appendChild(legendBack); document.body.appendChild(sh);
      try { cb.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }
    var makeLegendBtn = function (css) { var b = document.createElement('button'); b.type = 'button'; b.id = 'o3-legendbtn'; b.textContent = '\u061F شرح'; b.setAttribute('aria-label', 'شرح الألوان والعلامات'); b.style.cssText = css; b.addEventListener('click', function () { legendOpen(b); }); return b; };
    /* LEGEND-END */
        var tg = document.createElement('button'); tg.type = 'button'; tg.style.cssText = 'min-height:48px;min-width:48px;padding:4px 14px;border-radius:999px;background:rgba(7,13,24,.9);border:1px solid #22d3ee;color:#fff;font:700 14px "Noto Kufi Arabic",sans-serif;cursor:pointer';
    var cv = document.createElement('canvas'); cv.tabIndex = 0; cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', 'خريطة المكتب. اضغط على مكان أو استخدم الأسهم عشان الكاميرا تروح هناك');
    cv.style.cssText = 'width:' + W + 'px;height:' + H + 'px;border-radius:10px;background:#070d18;border:1px solid rgba(34,211,238,.6);touch-action:none;cursor:pointer';
    var dpr = Math.min(3, window.devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr;
(function () {
  'use strict';
  var host = document.getElementById('office3d');
  if (!host) { return; }
  function plainFallback(msg) {
    host.classList.remove('o3-active'); document.documentElement.classList.remove('o3-on');
    host.classList.add('o3-failed');
    var lv = document.getElementById('listView'); if (lv) { lv.open = true; }
    var h = host.querySelector('.o3-hint'); if (h) { h.hidden = false; h.textContent = msg; }
  }
  if (typeof THREE === 'undefined') { plainFallback('المشهد ثلاثي الأبعاد مش متاح دلوقتي، عرضنا القائمة بدله.'); return; }

  var CELL = 2.4, ROW = 3.0;
  var BLOCKS = {
    content: { x: 0, z: 0, cols: 3 },
    trend: { x: 9.6, z: 0, cols: 3 },
    video: { x: 19.2, z: 0, cols: 3 },
    jessica: { x: 0, z: 8, cols: 3 },
    seo: { x: 9.6, z: 8, cols: 3 },
    tools: { x: 19.2, z: 8, cols: 3 },
    mail: { x: 0, z: 16, cols: 3 },
    qa: { x: 9.6, z: 16, cols: 5 }
  };
  var ACCENT = { content: 0xf4511e, trend: 0x8e6bd8, video: 0xe0508b, jessica: 0x2bb0a0, seo: 0xe8a53a, tools: 0x4a8fe8, mail: 0x55b36a, qa: 0x35c6b4, mgr: 0xf4511e };
  var STATE_COLOR = { running: 0x3aa0ff, waiting: 0xf6c453, done: 0x4ade80, blocked: 0xf87171, unknown: 0x9aa0aa };
  var SHIRTS = [0x3b5b7a, 0x6b3f4f, 0x2f6b5b, 0x7a5a2f, 0x4b4a7a, 0x7d828c, 0xa3472f, 0x2e3a4b, 0x556b3a, 0x8a4b6b];
  var SKINS = [0xe3b08a, 0xd29a72, 0xc58b62, 0xedc29d, 0xb97d57];
  var HAIRS = [0x1c1a19, 0x2a1d16, 0x3a2a20, 0x161616, 0x4a3526];

  function hashStr(s) { var h = 7; for (var i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) % 100003; } return h; }

  var canvasWrap = host.querySelector('.o3-canvas');
  var labelLayer = host.querySelector('.o3-labels');
  var chipsEl = host.querySelector('.o3-chips');
  var hint = host.querySelector('.o3-hint');

  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  } catch (e) { plainFallback('المشهد ثلاثي الأبعاد مش شغال على جهازك، عرضنا القائمة بدله.'); return; }
  host.classList.add('o3-active'); document.documentElement.classList.add('o3-on');
  function setHH() { var hd = document.querySelector('header'); document.documentElement.style.setProperty('--hh', (hd ? hd.offsetHeight : 64) + 'px'); }
  setHH(); window.addEventListener('resize', setHH);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0xdfeaf5, 1);
  var lowGpu = (window.devicePixelRatio || 1) > 2 || /iPhone|iPod/.test(navigator.userAgent || '');
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  canvasWrap.appendChild(renderer.domElement);

  var scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xdfeaf5, 60, 120);
  var hemi = new THREE.HemisphereLight(0xffffff, 0xb8c4d0, 0.95);
  scene.add(hemi);

  /* Step 1 lighting: Poly Haven studio_small_09 (CC0) as image-based light */
  try {
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
    if (window.__ENV) {
      var E = window.__ENV, bin = atob(E.b64), u8 = new Uint8Array(bin.length), k;
      for (k = 0; k < bin.length; k++) { u8[k] = bin.charCodeAt(k); }
      var tex = new THREE.DataTexture(new Uint16Array(u8.buffer), E.w, E.h, THREE.RGBAFormat, THREE.HalfFloatType);
      tex.mapping = THREE.EquirectangularReflectionMapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
      var pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(tex).texture; tex.dispose(); pm.dispose();
      hemi.intensity = 0.8;
    }
  } catch (e) { /* lighting stays as before */ }
  var winMats = [], cityLights = [], lampGlows = [];
  /* Idea 61: weather overlays. All hidden until a valid, fresh weather.json is read from our own site. */
  var rainPlanes = [], tempShown = null, cloudSprites = [], rainMat = null;
  (function () {
    try {
      var rc = document.createElement('canvas'); rc.width = 128; rc.height = 256; var rx = rc.getContext('2d');
      rx.strokeStyle = 'rgba(235,245,255,0.75)'; rx.lineWidth = 2;
      for (var q = 0; q < 26; q++) { var x0 = (q * 53) % 128, y0 = (q * 97) % 256; rx.beginPath(); rx.moveTo(x0, y0); rx.lineTo(x0 - 5, y0 + 34 + (q % 4) * 8); rx.stroke(); }
      var rt = new THREE.CanvasTexture(rc);
      rainMat = new THREE.MeshBasicMaterial({ map: rt, transparent: true, opacity: 0.55, depthWrite: false });
    } catch (e) { rainMat = null; }
  })();
  var sun = new THREE.DirectionalLight(0xfff3dc, 1.9);
  sun.position.set(1.5, 24, 22.5);
  sun.target.position.set(11.5, 0, 8.5); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(lowGpu ? 1024 : 2048, lowGpu ? 1024 : 2048);
  sun.shadow.camera.left = -26; sun.shadow.camera.right = 26; sun.shadow.camera.top = 26; sun.shadow.camera.bottom = -26;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 90; sun.shadow.bias = -0.0006; sun.shadow.radius = 3;
  scene.add(sun);

  var camOrtho = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 200);
  var camPersp = new THREE.PerspectiveCamera(34, 1, 0.5, 260);
  var camera = camOrtho, perspMode = false;
  try { var pv = localStorage.getItem('o3-persp'); perspMode = true; void pv; } catch (e) { perspMode = false; }
  var target = new THREE.Vector3(9.5, 0, 10.5);
  var zoom = 1.55;
  var desiredTarget = target.clone();
  var desiredZoom = 1.55;
  var baseSpan = 30, initZoomDone = false;
  var floorSel = 0, deptObjs = {}, mgrWalls = [], camMode = 'free', followId = '', followT = 0, camBtns = {}, az = 0, azU = 0, azUT = 0, elU = 0.8, elUT = 0.8, camDir = { x: 0.7071, z: 0.7071 }, cine = null, cineHome = null, cineDepth = 0, cineTimer = 0, lastTouch = -1e9, firstFeedDone = false;

  function placeCamera() {
    var w = canvasWrap.clientWidth || 360, h = canvasWrap.clientHeight || 520;
    var aspect = w / h;
    var span = baseSpan / zoom;
    var th = Math.PI / 4 + az + azU, sT = Math.sin(th), cT = Math.cos(th);
    camDir.x = sT; camDir.z = cT;
    if (perspMode) {
      camera = camPersp; camera.aspect = aspect;
      var dd = 40 / zoom, ce = Math.cos(elU), se = Math.sin(elU);
      camera.position.set(target.x + sT * ce * dd, target.y + se * dd, target.z + cT * ce * dd);
    } else {
      camera = camOrtho;
      camera.left = -span * aspect / 2; camera.right = span * aspect / 2;
      camera.top = span / 2; camera.bottom = -span / 2;
      camera.position.set(target.x + 33.9 * sT, target.y + 22, target.z + 33.9 * cT);
    }
    camera.lookAt(target);
    camera.updateProjectionMatrix();
  }

  function resize() {
    var w = canvasWrap.clientWidth || 360, h = canvasWrap.clientHeight || 520;
    if (typeof Q !== 'undefined' && Q && typeof targetPR === 'function') { try { renderer.setPixelRatio(targetPR()); } catch (e) { /* keep ratio */ } }
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    var aspect = w / h;
    baseSpan = Math.max(34, 44 / aspect);
    if (!initZoomDone && aspect < 0.85) { initZoomDone = true; desiredZoom = zoom = (w < 500 ? 0.95 : 0.66); }
    placeCamera();
  }

  // ---------- environment ----------
  function mat(color, extra) { var m = new THREE.MeshStandardMaterial({ color: color, roughness: 0.88, metalness: 0.02, envMapIntensity: 0.35 }); if (extra) { Object.assign(m, extra); } return m; }
  function box(w, h, d, color) { var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color)); return m; }

  var floor = new THREE.Mesh(new THREE.BoxGeometry(34, 0.4, 32), mat(0xf4f1ea));
  floor.position.set(11.5, -0.2, 8.5);
  scene.add(floor);
  var tileTex = (function () {
    var c = document.createElement('canvas'); c.width = c.height = 256; var x = c.getContext('2d');
    var g = x.createLinearGradient(0, 0, 256, 256); g.addColorStop(0, '#d9dde3'); g.addColorStop(1, '#c4cad3'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    x.strokeStyle = 'rgba(70,80,95,0.35)'; x.lineWidth = 3; x.strokeRect(0, 0, 256, 256);
    x.fillStyle = 'rgba(255,255,255,0.18)'; x.fillRect(6, 6, 244, 60);
    var t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(11, 10.5); t.anisotropy = 4; return t;
  })();
  var carpet = new THREE.Mesh(new THREE.BoxGeometry(33, 0.05, 31), new THREE.MeshStandardMaterial({ color: 0xffffff, map: tileTex, roughness: 0.22, metalness: 0.12 }));
  carpet.position.set(11.5, 0.01, 8.5);
  scene.add(carpet);

  // back walls with windows
  function wallWithWindows(len, axis, skip) {
    var g = new THREE.Group();
    var wall = box(len, 5.2, 0.4, 0xf8f8f6);
    g.add(wall);
    var n = Math.floor(len / 4.2);
    for (var i = 0; i < n; i++) {
      if (skip && skip.indexOf(i) >= 0) { continue; }
      var win = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.2), new THREE.MeshBasicMaterial({ color: 0xbfe3ff }));
      win.position.set(-len / 2 + 2.4 + i * 4.2, 0.2, 0.22);
      g.add(win); winMats.push(win.material);
      for (var cl = 0; cl < 7; cl++) {
        var bld = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.3 + ((cl * 37 + i * 11) % 9) * 0.1), new THREE.MeshBasicMaterial({ color: 0xffd98a }));
        bld.position.set(win.position.x - 1.0 + cl * 0.33, -1.35 + 0.15 + ((cl * 37 + i * 11) % 9) * 0.05, 0.23);
        bld.visible = false; bld.userData.seed = (cl * 7 + i * 3) % 5; g.add(bld); cityLights.push(bld);
      }
      if (rainMat) { var rp = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.2), rainMat); rp.position.set(win.position.x, 0.2, 0.31); rp.visible = false; g.add(rp); rainPlanes.push(rp); }
      var frame = box(2.8, 3.4, 0.08, 0xffffff);
      frame.position.set(win.position.x, 0.2, 0.17);
      g.add(frame);
      var bar = box(0.07, 3.2, 0.1, 0xffffff); bar.position.set(win.position.x, 0.2, 0.24); g.add(bar);
      var bar2 = box(2.6, 0.07, 0.1, 0xffffff); bar2.position.set(win.position.x, 0.2, 0.24); g.add(bar2);
    }
    return g;
  }
  var wallBack = wallWithWindows(34, 'x', [1, 2, 3]);
  wallBack.position.set(11.5, 2.6, -7.3);
  scene.add(wallBack);
  var wallLeft = wallWithWindows(32, 'z');
  wallLeft.rotation.y = Math.PI / 2;
  wallLeft.position.set(-5.6, 2.6, 8.5);
  scene.add(wallLeft);

  var swayers = [], steams = [], ambStamp = -1;
  function ambientLife(t) {
    for (var i = 0; i < swayers.length; i++) { var s = swayers[i]; s.m.position.x = s.bx + Math.sin(t * 1.3 + s.ph) * 0.035; s.m.position.z = s.bz + Math.cos(t * 1.1 + s.ph) * 0.03; s.m.rotation.z = Math.sin(t * 1.3 + s.ph) * 0.08; }
    for (var j = 0; j < steams.length; j++) { var st = steams[j], p = ((t * 0.35 + st.ph) % 1); st.m.position.y = st.y0 + p * 0.55; st.m.position.x = st.x0 + Math.sin(t * 2 + st.ph * 9) * 0.05 * p; st.m.material.opacity = Math.sin(p * Math.PI) * 0.35; var sc = 0.18 + p * 0.28; st.m.scale.set(sc, sc, 1); }
  }
  function plant(x, z) {
    var g = new THREE.Group();
    var pot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.22, 0.45, 8), mat(0xb0643c)); pot.position.y = 0.22; g.add(pot);
    for (var i = 0; i < 4; i++) {
      var leaf = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 5), mat(i % 2 ? 0x3f8f4f : 0x57a863));
      leaf.position.set(Math.cos(i * 1.6) * 0.18, 0.7 + i * 0.12, Math.sin(i * 1.6) * 0.18); g.add(leaf);
      swayers.push({ m: leaf, bx: leaf.position.x, bz: leaf.position.z, ph: x * 0.7 + z * 0.4 + i * 0.9 });
    }
    g.position.set(x, 0, z); scene.add(g);
  }

  // zone floors + partitions
  var zoneInfo = {};
  function buildZone(id, count, name) {
    var b = BLOCKS[id]; if (!b) { return; }
    var cols = b.cols, rows = Math.ceil(count / cols);
    var w = cols * CELL + 0.8, d = rows * ROW + 0.6;
    var cx = b.x + (cols - 1) * CELL / 2, cz = b.z - 1.0 + (rows * ROW - 0.4) / 2 - 0.1;
    var tile = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), mat(ACCENT[id] || 0xcccccc));
    tile.material.transparent = true; tile.material.opacity = 0.22;
    tile.position.set(cx, 0.04, cz);
    scene.add(tile);
    var edge = new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, 0.12), mat(ACCENT[id] || 0xcccccc));
    edge.position.set(cx, 0.06, cz + d / 2); scene.add(edge);
    var edge2 = edge.clone(); edge2.position.set(cx, 0.06, cz - d / 2); scene.add(edge2);
    (function () {
      var H = 2.7, ac = ACCENT[id] || 0xcccccc;
      var gm = new THREE.MeshPhysicalMaterial({ color: 0xcfeeff, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0, side: THREE.DoubleSide, depthWrite: false });
      var fm = mat(ac);
      function pane(px, pz, pw, pd) { var m = new THREE.Mesh(new THREE.BoxGeometry(pw, H, pd), gm); m.position.set(px, H / 2 + 0.05, pz); m.renderOrder = 5; scene.add(m); }
      function rail(px, pz, pw, pd) { var r = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.1, pd), fm); r.position.set(px, H + 0.1, pz); scene.add(r); var r2 = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.08, pd), fm); r2.position.set(px, 0.1, pz); scene.add(r2); }
      var x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, gap = 0.9;
      pane(cx, z0, w, 0.06); rail(cx, z0, w, 0.12);
      pane(x0, cz, 0.06, d); rail(x0, cz, 0.12, d);
      pane(x1, cz, 0.06, d); rail(x1, cz, 0.12, d);
      pane((x0 + cx - gap) / 2, z1, (cx - gap) - x0, 0.06); pane((x1 + cx + gap) / 2, z1, x1 - (cx + gap), 0.06);
      rail((x0 + cx - gap) / 2, z1, (cx - gap) - x0, 0.12); rail((x1 + cx + gap) / 2, z1, x1 - (cx + gap), 0.12);
      [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [cx - gap, z1], [cx + gap, z1]].forEach(function (p) { var po = new THREE.Mesh(new THREE.BoxGeometry(0.14, H + 0.2, 0.14), fm); po.position.set(p[0], (H + 0.2) / 2, p[1]); scene.add(po); });
    })();
    (function () {
      var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d');
      var gr = x.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(255,236,200,0.55)'); gr.addColorStop(1, 'rgba(255,236,200,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
      var pool = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.25, d * 1.25), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55 }));
      pool.rotation.x = -Math.PI / 2; pool.position.set(cx, 0.09, cz); scene.add(pool);
    })();
    zoneInfo[id] = { cx: cx, cz: cz, w: w, d: d, name: name };
    var zl = document.createElement('button');
    zl.type = 'button'; zl.className = 'o3-zone'; zl.textContent = String(name).replace(/^قسم /, '');
    zl.style.borderColor = '#' + ('000000' + (ACCENT[id] || 0xcccccc).toString(16)).slice(-6);
    zl.addEventListener('click', function () { flyTo(new THREE.Vector3(cx, 0, cz), id === 'qa' ? 1.7 : 2.4); });
    labelLayer.appendChild(zl);
    zoneInfo[id].el = zl;
    plant(b.x - 1.35, b.z + rows * ROW - 1.8);
  }

  // ---------- people ----------
  var feedNewest = 0, staleShow = true;
  var people = {}; // id -> {id, group, deskPos, chairPos, parts, state, label, ...}
  var texLoader = new THREE.TextureLoader();
  texLoader.setCrossOrigin('anonymous');

  function makeLabel(p) {
    var el = document.createElement('div');
    el.className = 'o3-label';
    var n = document.createElement('b'); var r = document.createElement('span');
    el.appendChild(n); el.appendChild(r);
    el.__n = n; el.__r = r;
    labelLayer.appendChild(el);
    var st = document.createElement('div'); st.className = 'o3-status';
    var dots = document.createElement('i'); dots.className = 'o3-dots'; dots.innerHTML = '<u></u><u></u><u></u>';
    var tx = document.createElement('span'); tx.className = 'o3-st-text';
    st.appendChild(dots); st.appendChild(tx); labelLayer.appendChild(st);
    el.__s = st; el.__st = tx;
    var al = document.createElement('div'); al.className = 'o3-alert'; al.textContent = 'محتاج تدخل'; labelLayer.appendChild(al); el.__a = al;
    return el;
  }

  function buildPerson(id) {
    var h = hashStr(id);
    var shirt = SHIRTS[h % SHIRTS.length], skin = SKINS[hashStr(id + 'k') % SKINS.length], hair = HAIRS[hashStr(id + 'h') % HAIRS.length];
    var g = new THREE.Group();
    var body = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.8, 10), mat(shirt)); body.position.y = 0.95; g.add(body);
    var armL = new THREE.Group(), armR = new THREE.Group();
    [armL, armR].forEach(function (a, i) {
      var up = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.55, 6), mat(shirt));
      up.position.y = -0.27; a.add(up);
      var hand = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), mat(skin)); hand.position.y = -0.57; a.add(hand);
      a.position.set(i ? 0.42 : -0.42, 1.25, 0); g.add(a);
    });
    var legL = new THREE.Group(), legR = new THREE.Group();
    [legL, legR].forEach(function (l, i) {
      var leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.6, 6), mat(0x2b3140)); leg.position.y = -0.3; l.add(leg);
      var shoe = box(0.2, 0.1, 0.3, 0x15161a); shoe.position.set(0, -0.62, 0.05); l.add(shoe);
      l.position.set(i ? 0.16 : -0.16, 0.6, 0); g.add(l);
    });
    var neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 6), mat(skin)); neck.position.y = 1.4; g.add(neck);
    var headGroup = new THREE.Group(); headGroup.position.y = 1.78; g.add(headGroup);
    var sph = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), mat(skin)); headGroup.add(sph);
    var cap = new THREE.Mesh(new THREE.SphereGeometry(0.335, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(hair)); cap.position.y = 0.02; headGroup.add(cap);
    var disc = null;
    var parts = { body: body, armL: armL, armR: armR, legL: legL, legR: legR, head: headGroup, sph: sph, cap: cap };
    texLoader.load('faces/' + id + '.jpg', function (tex) {
      var m = new THREE.Mesh(new THREE.CircleGeometry(0.46, 24), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
      disc = m;
      headGroup.add(m);
      sph.visible = false; cap.visible = false;
      parts.disc = m;
    }, undefined, function () { /* keep the plain head */ });
    return { group: g, parts: parts };
  }

  var WOODM = null, FLOORT = null;
  (function () {
    if (!window.__TEX) { return; }
    function lt(src, rx, ry, srgb) { var t = new THREE.TextureLoader().load(src); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; if (srgb && THREE.SRGBColorSpace) { t.colorSpace = THREE.SRGBColorSpace; } return t; }
    WOODM = new THREE.MeshStandardMaterial({ color: 0xffffff, map: lt(window.__TEX.wood, 1, 1, true), roughnessMap: lt(window.__TEX.woodR, 1, 1, false), roughness: 1, metalness: 0.02, envMapIntensity: 0.35 });
    FLOORT = { map: lt(window.__TEX.floor, 9, 8.5, true), rmap: lt(window.__TEX.floorR, 9, 8.5, false) };
    carpet.material.map = FLOORT.map; carpet.material.roughnessMap = FLOORT.rmap; carpet.material.roughness = 1; carpet.material.metalness = 0.04; carpet.material.envMapIntensity = 0.4; carpet.material.color.setRGB(2.3, 2.3, 2.4); carpet.material.needsUpdate = true; WOODM.color.setRGB(1.7, 1.55, 1.4);
  })();
  /* IDEA70-BEGIN. Draw-call cut: the plain solid parts of one desk (or chair) are baked into one mesh with vertex colours, so a desk costs a handful of draw calls instead of fifteen. Parts that are looked up later (monitor, screens, lamp glow) and textured parts stay separate. Positions are baked in the group's own space, so the desk bounce and visibility still work. */
  var BAKE_MAT = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.88, metalness: 0.02, envMapIntensity: 0.35 });
  function bakeStatic(group, keep) {
    var items = group.children.filter(function (c) { return c.isMesh && keep.indexOf(c) < 0 && c.material && c.material.isMeshStandardMaterial && !c.material.map && c.geometry && c.geometry.index && c.geometry.attributes.uv; });
    if (items.length < 2) { return 0; }
    var P = [], N = [], U = [], C = [], I = [], off = 0;
    items.forEach(function (m) {
      m.updateMatrix(); var g = m.geometry.clone(); g.applyMatrix4(m.matrix);
      var pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv, col = m.material.color, ix = g.index, i;
      for (i = 0; i < pa.count; i++) { P.push(pa.getX(i), pa.getY(i), pa.getZ(i)); N.push(na.getX(i), na.getY(i), na.getZ(i)); U.push(ua.getX(i), ua.getY(i)); C.push(col.r, col.g, col.b); }
      for (i = 0; i < ix.count; i++) { I.push(ix.getX(i) + off); }
      off += pa.count; group.remove(m); g.dispose(); m.geometry.dispose(); m.material.dispose();
    });
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); geo.setIndex(I);
    var merged = new THREE.Mesh(geo, BAKE_MAT); merged.userData.baked = items.length; group.add(merged);
    return items.length;
  }
  /* IDEA70-END */
  function buildDesk(color) {
    var d = new THREE.Group();
    var top = box(1.7, 0.1, 0.95, 0xc08f62); if (WOODM) { top.material = WOODM; } top.position.y = 0.78; d.add(top);
    var side1 = box(0.08, 0.76, 0.9, 0x39414d); side1.position.set(-0.8, 0.38, 0); d.add(side1);
    var side2 = box(0.08, 0.76, 0.9, 0x39414d); side2.position.set(0.8, 0.38, 0); d.add(side2);
    var mon = box(0.78, 0.5, 0.05, 0x1b1e24); mon.position.set(0, 1.12, 0.05); d.add(mon);
    var scr = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.42), new THREE.MeshBasicMaterial({ color: 0x3aa0ff, side: THREE.DoubleSide }));
    scr.position.set(0, 1.12, 0.08); d.add(scr);
    var scr2 = scr.clone(); scr2.position.z = 0.02; scr2.rotation.y = Math.PI; d.add(scr2);
    var stand = box(0.08, 0.28, 0.08, 0x2a2d33); stand.position.set(0, 0.93, 0.05); d.add(stand);
    var kb = box(0.55, 0.03, 0.2, 0xdadde2); kb.position.set(0, 0.85, 0.3); d.add(kb);
    var mug = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.12, 8), mat(0xf4511e)); mug.position.set(0.65, 0.89, 0.2); d.add(mug);
    var lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.03, 8), mat(0x2a2d33)); lampBase.position.set(-0.62, 0.85, 0.15); d.add(lampBase);
    var lampArm = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.32, 5), mat(0x2a2d33)); lampArm.position.set(-0.62, 1.0, 0.15); d.add(lampArm);
    var lampHead = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.12, 8), new THREE.MeshBasicMaterial({ color: 0x777c86 })); lampHead.position.set(-0.62, 1.17, 0.15); d.add(lampHead);
    var lampPool = new THREE.Mesh(new THREE.CircleGeometry(0.5, 16), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.0, depthWrite: false }));
    lampPool.rotation.x = -Math.PI / 2; lampPool.position.set(-0.55, 0.845, 0.25); d.add(lampPool);
    lampGlows.push({ head: lampHead, pool: lampPool });
    try { bakeStatic(d, [mon, scr, scr2, lampHead, lampPool]); } catch (e) { /* keep the separate parts */ }
    return { group: d, screens: [scr, scr2], monitor: mon };
  }

  function buildChair() {
    var c = new THREE.Group();
    var seat = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.1, 10), mat(0x2a2d35)); seat.position.y = 0.5; c.add(seat);
    var back = box(0.62, 0.62, 0.1, 0x2a2d35); back.position.set(0, 0.92, -0.32); c.add(back);
    var stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 6), mat(0x555a66)); stem.position.y = 0.25; c.add(stem);
    var base = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 8), mat(0x3a3e48)); base.position.y = 0.03; c.add(base);
    try { bakeStatic(c, []); } catch (e) { /* keep the separate parts */ }
    return c;
  }

  var pickables = [];

  function slotFor(deptId, idx) {
    var b = BLOCKS[deptId]; if (!b) { return null; }
    var r = Math.floor(idx / b.cols), c = idx % b.cols;
    return { x: b.x + c * CELL, z: b.z + r * ROW };
  }

  function makePersonAt(id, pos, deptId, isMgr) {
    var d = buildDesk();
    d.group.position.set(pos.x, 0, pos.z);
    scene.add(d.group);
    var chair = buildChair();
    chair.position.set(pos.x, 0, pos.z - 0.72);
    scene.add(chair);
    var p = buildPerson(id);
    var seat = new THREE.Vector3(pos.x, 0.12, pos.z - 0.72);
    p.group.position.copy(seat);
    p.group.position.y = 0.0;
    scene.add(p.group);
    p.group.scale.setScalar(1);
    if (!window.__o3NoChars) { p.group.visible = false; setTimeout(function () { p.group.visible = true; }, 90000); }
    // stand/sit: lift body to seat, tuck legs
    var ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.78, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(pos.x, 0.125, pos.z - 0.72); scene.add(ring);
    var heat = new THREE.Mesh(new THREE.CircleGeometry(1.0, 32), new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0, depthWrite: false }));
    heat.rotation.x = -Math.PI / 2; heat.position.set(pos.x, 0.1, pos.z - 0.3); heat.visible = false; heat.renderOrder = 1; scene.add(heat);
    var heatEdge = new THREE.Mesh(new THREE.RingGeometry(0.96, 1.05, 32), new THREE.MeshBasicMaterial({ color: 0x070d18, transparent: true, opacity: 0.75, depthWrite: false })); heatEdge.position.z = 0.002; heatEdge.renderOrder = 2; heat.add(heatEdge);
    var beam = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 3.4, 8), new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.8, depthWrite: false }));
    beam.position.set(pos.x, 1.7, pos.z - 0.72); beam.visible = false; scene.add(beam);
    var rec = {
      beam: beam, last: Date.now(), alert: false, alertAt: 0, id: id, dept: deptId, desk: d, chair: chair, person: p, ring: ring, heat: heat, seat: seat, front: new THREE.Vector3(pos.x, 0, pos.z + 0.95),
      state: 'unknown', label: makeLabel(), away: false, time: Math.random() * 6, nameText: '', roleText: ''
    };
    // hit area
    var hit = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.8, 2.4), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(pos.x, 1.3, pos.z - 0.4); hit.userData.id = id; scene.add(hit); pickables.push(hit);
    rec.hit = hit;
    sitPose(rec);
    people[id] = rec;
    return rec;
  }

  function sitPose(rec) {
    var pa = rec.person.parts;
    pa.body.position.y = 0.95 - 0.12; pa.legL.rotation.x = -1.35; pa.legR.rotation.x = -1.35;
    pa.legL.position.set(-0.16, 0.5, 0.1); pa.legR.position.set(0.16, 0.5, 0.1);
    pa.armL.rotation.x = -0.9; pa.armR.rotation.x = -0.9;
  }
  function standPose(rec) {
    var pa = rec.person.parts;
    pa.body.position.y = 0.95; pa.legL.rotation.x = 0; pa.legR.rotation.x = 0;
    pa.legL.position.set(-0.16, 0.6, 0); pa.legR.position.set(0.16, 0.6, 0);
    pa.armL.rotation.x = 0; pa.armR.rotation.x = 0;
  }

  // ---------- build from feed ----------
  var gotFeed = false;
  var built = false, deptsBuilt = {};
  var errs = [];
  function noteErr(e, where) { errs.push(where + ': ' + (e && e.message ? e.message : e)); window.__o3err = errs.slice(0, 3).join(' | '); }
  var chipSig = '';
  var focusFns = {};
  window.__o3Focus = function (id) { var f = focusFns[id]; if (typeof f !== 'function') { return false; } var ready = (id === 'all' || id === 'manager') ? Object.keys(zoneInfo).length > 0 : !!zoneInfo[id]; if (!ready) { return false; } f(); return true; };

  function stateKey(s) {
    s = String(s || '').toLowerCase();
    if (s === 'running' || s === 'waiting' || s === 'done' || s === 'blocked') { return s; }
    return 'unknown';
  }

  function build(feed) {
    var staff = Array.isArray(feed.staff) ? feed.staff : [];
    var byDept = {};
    staff.forEach(function (s) { if (s && s.id && s.dept && BLOCKS[s.dept]) { (byDept[s.dept] = byDept[s.dept] || []).push(s); } });
    var depts = Array.isArray(feed.departments) ? feed.departments : [];
    var names = {}; depts.forEach(function (d) { if (d && d.id) { names[d.id] = d.name; } });
    Object.keys(byDept).forEach(function (id) {
      if (deptsBuilt[id]) { return; }
      var list = byDept[id].slice().sort(function (a, b) { return (a.level === 'lead' ? 0 : 1) - (b.level === 'lead' ? 0 : 1); });
      deptsBuilt[id] = list.length;
      var n0 = scene.children.length;
      try { buildZone(id, list.length, names[id] || id); } catch (e) { noteErr(e, 'zone ' + id); }
      list.forEach(function (s, i) { try { makePersonAt(String(s.id), slotFor(id, i), id, false); } catch (e) { noteErr(e, 'p ' + s.id); } });
      tagDept(id, n0);
    });
    if (!people['mgr']) {
      var nm0 = scene.children.length;
      var mp = makePersonAt('mgr', { x: 11.5, z: -3.6 }, 'mgr', true);
      var tile = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.06, 3.6), mat(ACCENT.mgr)); tile.material.transparent = true; tile.material.opacity = 0.22;
      tile.position.set(11.5, 0.04, -3.9); scene.add(tile);
      zoneInfo.mgr = { cx: 11.5, cz: -3.9, w: 5.2, d: 3.6, name: 'المديرة' };
      var ml = document.createElement('button'); ml.type = 'button'; ml.className = 'o3-zone'; ml.textContent = 'مكتب المديرة'; ml.addEventListener('click', function () { flyTo(new THREE.Vector3(11.5, 0, -3.6), 3.2); }); labelLayer.appendChild(ml); zoneInfo.mgr.el = ml;
      plant(8.9, -2.2); plant(14.1, -2.2);
      tile.visible = false;
      // separate closed office for the manager (solid walls, door, own furniture; near walls fade when the camera looks through them)
      function buildOffice(X0, X1, kind) {
        var Z0 = -7.0, Z1 = -1.5, cxm = 11.5, czm = (Z0 + Z1) / 2, H = 3.7, T = 0.22;
        var fl = new THREE.Mesh(new THREE.BoxGeometry(X1 - X0, 0.12, Z1 - Z0), mat(0x8a5a3c)); fl.position.set(cxm, 0.06, czm); fl.receiveShadow = true; scene.add(fl);
        var rug = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.03, 3.2), mat(0x2f3e5c)); rug.position.set(cxm, 0.14, -3.9); rug.receiveShadow = true; scene.add(rug);
        var rug2 = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.035, 2.5), mat(0xd9b77a)); rug2.position.set(cxm, 0.15, -3.9); scene.add(rug2);
        if (kind === 'mgr') { mgrWalls = []; }
        function wallM(nx, nz) { var m = new THREE.MeshLambertMaterial({ color: 0xcfeeff, transparent: true, opacity: 0.17, side: THREE.DoubleSide, depthWrite: false }); mgrWalls.push({ m: m, nx: nx, nz: nz }); return m; }
        function wall(cx, cz, w, d, nx, nz, h, y0) {
          var wm = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallM(nx, nz)); wm.position.set(cx, (y0 || 0) + h / 2, cz); wm.castShadow = false; scene.add(wm);
          return wm;
        }
        var trimM = mat(0x5b3a26), accentM = mat(0xf4511e);
        // side walls and front wall with a door gap (door gap 1.3 wide at cxm)
        wall(X0, czm, T, Z1 - Z0, -1, 0, H); wall(X1, czm, T, Z1 - Z0, 1, 0, H);
        var gx0 = cxm - 0.75, gx1 = cxm + 0.75;
        wall((X0 + gx0) / 2, Z1, gx0 - X0, T, 0, 1, H); wall((X1 + gx1) / 2, Z1, X1 - gx1, T, 0, 1, H);
        wall(cxm, Z1, gx1 - gx0, T, 0, 1, H - 2.7, 2.7);
        // baseboards, solid and always visible, so the room outline reads even when walls fade
        [[X0, czm, 0.3, Z1 - Z0], [X1, czm, 0.3, Z1 - Z0], [(X0 + gx0) / 2, Z1, gx0 - X0, 0.3], [(X1 + gx1) / 2, Z1, X1 - gx1, 0.3]].forEach(function (b) {
          var bb = new THREE.Mesh(new THREE.BoxGeometry(b[2], 0.4, b[3]), trimM); bb.position.set(b[0], 0.32, b[1]); scene.add(bb);
        });
        // door frame and open door leaf
        var f1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.75, 0.3), trimM); f1.position.set(gx0, 1.45, Z1); scene.add(f1);
        var f2 = f1.clone(); f2.position.x = gx1; scene.add(f2);
        var lin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.12, 0.3), trimM); lin.position.set(cxm, 2.82, Z1); scene.add(lin);
        var leaf = new THREE.Mesh(new THREE.BoxGeometry(1.35, 2.6, 0.07), mat(0xb8845a)); leaf.geometry.translate(0.675, 0, 0);
        leaf.position.set(gx0 + 0.05, 1.4, Z1 + 0.05); leaf.rotation.y = -1.15; leaf.castShadow = true; scene.add(leaf);
        var knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), mat(0xe8c15a)); knob.position.set(1.2, 0, 0.06); leaf.add(knob);
        var sign = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.42, 0.06), accentM); sign.position.set(cxm, 3.3, Z1 + 0.16); scene.add(sign);
        // furniture: bookshelf (left wall), sofa + coffee table (right side), credenza, wall art, floor lamp
        var shelf = new THREE.Group(); if (kind === 'meet') { shelf.visible = false; } var shBody = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.6, 3.2), mat(0x6b4a30)); shBody.position.set(0, 1.3, 0); shelf.add(shBody);
        var bc = [0xd04a3a, 0x3a7bd0, 0xe0b040, 0x3fa070, 0x8a5ac0, 0xf2f2ec];
        for (var r = 0; r < 4; r++) { for (var k = 0; k < 11; k++) { var bk = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.46, 0.2), mat(bc[(r * 3 + k) % bc.length])); bk.position.set(0.12, 0.45 + r * 0.6, -1.4 + k * 0.28); shelf.add(bk); } }
        shelf.position.set(X0 + 0.45, 0, -4.9); scene.add(shelf);
        var sofa = new THREE.Group(), sm = mat(0x4a5a78);
        var sb = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 1.0), sm); sb.position.y = 0.4; sofa.add(sb);
        var sk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.8, 0.28), sm); sk.position.set(0, 0.8, 0.4); sofa.add(sk);
        [-1.3, 1.3].forEach(function (x) { var ar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.7, 1.0), sm); ar.position.set(x, 0.55, 0); sofa.add(ar); });
        sofa.position.set(X1 - 0.9, 0, -5.6); sofa.rotation.y = -Math.PI / 2; scene.add(sofa); if (kind === 'meet') { sofa.visible = false; }
        var ctab = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.12, 20), mat(0xe9dfcf)); ctab.position.set(X1 - 2.5, 0.5, -5.6); scene.add(ctab);
        (function () {
          var mug = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.12, 10), mat(0xf4511e)); mug.position.set(X1 - 2.5, 0.62, -5.6); scene.add(mug);
          var c = document.createElement('canvas'); c.width = c.height = 64; var x2 = c.getContext('2d'); var gr = x2.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x2.fillStyle = gr; x2.fillRect(0, 0, 64, 64);
          var tex = new THREE.CanvasTexture(c);
          for (var q = 0; q < 3; q++) { var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false })); sp.position.set(X1 - 2.5, 0.7, -5.6); scene.add(sp); steams.push({ m: sp, ph: q / 3, y0: 0.7, x0: X1 - 2.5 }); }
        })();
        var cleg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 8), trimM); cleg.position.set(X1 - 2.5, 0.25, -5.6); scene.add(cleg);
        var cred = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.9, 0.5), mat(0x6b4a30)); cred.position.set(cxm + 0.3, 0.45, Z0 + 0.5); scene.add(cred);
        var art = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.2, 0.06), mat(0xf4511e)); art.position.set(cxm + 0.3, 2.3, Z0 + 0.35); scene.add(art);
        var art2 = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.9, 0.08), mat(0xffe9d2)); art2.position.set(cxm + 0.3, 2.3, Z0 + 0.33); scene.add(art2);
        var lampP = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.0, 6), mat(0x333333)); lampP.position.set(X1 - 0.6, 1.0, -2.4); scene.add(lampP);
        var lampH = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.4, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe0a8, side: THREE.DoubleSide })); lampH.position.set(X1 - 0.6, 2.1, -2.4); scene.add(lampH);
        var mt = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.1, 28), mat(0xf3ede2)); mt.position.set((X0 + 1.1), 0.85, -2.4); scene.add(mt);
        var mtl = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 0.75, 10), mat(0x2b2b30)); mtl.position.set((X0 + 1.1), 0.45, -2.4); scene.add(mtl);
        [1.4, 2.4].forEach(function (an) { var ch = new THREE.Group(); var cs = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 0.55), mat(0x2f3e5c)); cs.position.y = 0.55; ch.add(cs); var cb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.6, 0.1), mat(0x2f3e5c)); cb.position.set(0, 0.9, -0.25); ch.add(cb); var cl = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 6), mat(0x222226)); cl.position.y = 0.28; ch.add(cl); ch.position.set((X0 + 1.1) + Math.cos(an) * 1.05, 0, -2.4 + Math.sin(an) * 1.05); ch.rotation.y = -an - Math.PI / 2; scene.add(ch); });
        var tvS = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.2, 0.08), mat(0x111418)); tvS.position.set((X0 + 1.3), 2.0, Z0 + 0.3); scene.add(tvS);
        var tvG = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.0, 0.02), new THREE.MeshBasicMaterial({ color: 0x3a7bd0 })); tvG.position.set((X0 + 1.3), 2.0, Z0 + 0.36); scene.add(tvG);
        var exd = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 1.3), mat(0x5b3a26)); exd.position.set(cxm, 0.9, -3.15); scene.add(exd); if (kind === 'meet') { exd.visible = false; }
        [-1.05, 1.05].forEach(function (x) { var dl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.85, 1.2), mat(0x4a2f1e)); dl.position.set(cxm + x, 0.45, -3.15); scene.add(dl); if (kind === 'meet') { dl.visible = false; } });
        if (kind === 'owner') { var och = new THREE.Group(); var oc1 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 0.7), mat(0x1f2430)); oc1.position.y = 0.6; och.add(oc1); var oc2 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.95, 0.12), mat(0x1f2430)); oc2.position.set(0, 1.1, -0.34); och.add(oc2); och.position.set(cxm, 0, -3.95); scene.add(och); var omon = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.05), mat(0x111418)); omon.position.set(cxm, 1.3, -3.4); scene.add(omon); var oscr = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.45, 0.02), new THREE.MeshBasicMaterial({ color: 0x3a7bd0 })); oscr.position.set(cxm, 1.3, -3.36); scene.add(oscr); }
        var zl2 = document.createElement('button'); zl2.type = 'button'; zl2.className = 'o3-zone'; zl2.textContent = kind === 'meet' ? 'غرفة الاجتماعات' : (kind === 'owner' ? 'مكتب المالك' : 'مكتب المديرة'); if (kind !== 'mgr') { labelLayer.appendChild(zl2); zoneInfo[kind] = { cx: (X0 + X1) / 2, cz: czm, w: X1 - X0, d: Z1 - Z0, name: zl2.textContent, el: zl2 }; zl2.addEventListener('click', function () { flyTo(new THREE.Vector3((X0 + X1) / 2, 0, -3.6), 3.0); }); }
        plant(X0 + 0.8, -2.4);
        if (kind === 'meet') { var lt = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.1, 1.5), mat(0xf3ede2)); lt.position.set(cxm, 0.9, -4.2); scene.add(lt); [-1.4, 1.4].forEach(function (x) { var lg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.85, 1.2), mat(0x2b2b30)); lg.position.set(cxm + x, 0.45, -4.2); scene.add(lg); }); for (var ci = 0; ci < 6; ci++) { var chm = new THREE.Group(); var c1 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 0.55), mat(0x2f3e5c)); c1.position.y = 0.55; chm.add(c1); var c2 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.6, 0.1), mat(0x2f3e5c)); c2.position.set(0, 0.9, ci < 3 ? -0.25 : 0.25); chm.add(c2); chm.position.set(cxm - 1.3 + (ci % 3) * 1.3, 0, ci < 3 ? -5.2 : -3.2); scene.add(chm); } }
        var pl = new THREE.PointLight(0xffd9a8, 0.8, 9); pl.position.set(cxm, 3.2, czm); scene.add(pl);
      }
      buildOffice(8.3, 14.7, 'mgr'); buildOffice(14.7, 19.5, 'meet'); buildOffice(19.5, 25.9, 'owner');
      /* Note: the tools block gets a 4th row at 10+ staff and would then reach the lounge corner; move the lounge if that happens. */
      /* IDEA71-LOUNGE-BEGIN. A rest area in the free corner: two sofas, a coffee table, a ping-pong table, a coffee bar and two plants. No people sit here and nothing in it reads the feed. Always visible (it has no floor number). */
      try {
        (function () {
          var LX = 24.3, LZ = 20.0, g = new THREE.Group(); g.position.set(LX, 0, LZ);
          function box(par, w, h, d, c, x, y, z) { var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y, z); par.add(m); return m; }
          var rg = new THREE.Group(); box(rg, 7.4, 0.05, 5.8, 0x26354f, 0, 0.03, 0).receiveShadow = true; box(rg, 6.6, 0.06, 5.0, 0x3a4f73, 0, 0.05, 0).receiveShadow = true; box(rg, 6.6, 0.07, 0.18, 0xf4511e, 0, 0.06, 2.35); bakeStatic(rg, []); g.add(rg);
          function sofa(x, z, ry, c) {
            var sg = new THREE.Group(); box(sg, 2.6, 0.5, 1.0, c, 0, 0.4, 0); box(sg, 2.6, 0.8, 0.28, c, 0, 0.8, 0.4); box(sg, 0.28, 0.7, 1.0, c, -1.3, 0.55, 0); box(sg, 0.28, 0.7, 1.0, c, 1.3, 0.55, 0);
            bakeStatic(sg, []); sg.position.set(x, 0, z); sg.rotation.y = ry; g.add(sg);
          }
          sofa(1.0, 1.9, 0, 0x4a5a78); sofa(1.0, -1.9, Math.PI, 0xc2410c);
          var ct = new THREE.Group(); var top = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.1, 22), mat(0xe9dfcf)); top.position.y = 0.5; ct.add(top); var lg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.5, 8), mat(0x5b3a26)); lg.position.y = 0.25; ct.add(lg); bakeStatic(ct, []); ct.position.set(1.0, 0, 0); g.add(ct);
          var pp = new THREE.Group(); box(pp, 1.5, 0.08, 2.7, 0x1f7a5a, 0, 0.8, 0); box(pp, 1.4, 0.09, 0.05, 0xf3f3ee, 0, 0.8, 0); box(pp, 0.05, 0.09, 2.6, 0xf3f3ee, 0, 0.8, 0); box(pp, 1.6, 0.22, 0.03, 0xe8eef4, 0, 0.95, 0);
          [[-0.65, -1.2], [0.65, -1.2], [-0.65, 1.2], [0.65, 1.2]].forEach(function (q) { box(pp, 0.08, 0.76, 0.08, 0x2b2b30, q[0], 0.38, q[1]); });
          bakeStatic(pp, []); pp.position.set(-2.4, 0, 0); g.add(pp);
          var bar = new THREE.Group(); box(bar, 0.6, 0.9, 2.4, 0x6b4a30, 0, 0.45, 0); box(bar, 0.7, 0.06, 2.5, 0xe9dfcf, 0, 0.93, 0); box(bar, 0.3, 0.35, 0.32, 0x2b2b30, 0, 1.13, -0.6); box(bar, 0.12, 0.12, 0.12, 0xf4511e, 0, 1.06, 0.5);
          bakeStatic(bar, []); bar.position.set(3.4, 0, 0); g.add(bar);
          scene.add(g); plant(LX - 3.3, LZ + 2.6); plant(LX - 3.3, LZ - 2.6);
          var ll = document.createElement('button'); ll.type = 'button'; ll.className = 'o3-zone'; ll.textContent = 'الاستراحة';
          ll.addEventListener('click', function () { flyTo(new THREE.Vector3(LX, 0, LZ), 2.4); }); labelLayer.appendChild(ll);
          zoneInfo.lounge = { cx: LX, cz: LZ, w: 7.4, d: 5.8, name: 'الاستراحة', el: ll };
        })();
      } catch (e) { noteErr(e, 'lounge'); }
      /* IDEA71-LOUNGE-END */
    }
    if (nm0 !== undefined) { tagDept('mgr', nm0); }
    try { groupFloors(); } catch (e) { noteErr(e, 'floors'); }
    built = true;
    if (floorSel) { applyFloor(); }
  }

  function update(feed) {
    gotFeed = true;
    if (!feed || typeof feed !== 'object') { return; }
    if (!built || Object.keys(deptsBuilt).length === 0) { build(feed); }
    var staff = Array.isArray(feed.staff) ? feed.staff : [];
    staff.forEach(function (s) {
      if (s && s.id && !people[String(s.id)] && BLOCKS[s.dept] && deptsBuilt[s.dept]) {
        try { makePersonAt(String(s.id), slotFor(s.dept, deptsBuilt[s.dept]), s.dept, false); deptsBuilt[s.dept] += 1; } catch (e) { noteErr(e, 'new ' + s.id); }
      }
    });
    var nw = isFinite(Date.parse(feed.updated)) ? Date.parse(feed.updated) : 0;
    staff.forEach(function (s) { var t = s && s.time ? Date.parse(s.time) : NaN; if (isFinite(t) && t > nw) { nw = t; } });
    feedNewest = nw;
    staff.forEach(function (s) {
      var rec = people[String(s.id)]; if (!rec) { return; }
      var prevSt = rec.state; rec.state = stateKey(s.state);
      var stT = s.time ? Date.parse(s.time) : NaN; rec.last = isFinite(stT) ? stT : ((prevSt !== rec.state || rec.step !== String(s.step || '')) ? Date.now() : rec.last);
      if (firstFeedDone && prevSt && prevSt !== 'done' && rec.state === 'done' && !rec.away && cineDepth === 0) {
        if (cineGo(new THREE.Vector3(rec.seat.x, 0, rec.seat.z), (host.classList.contains('o3-portrait') ? 2.6 : 2.4))) { cineEnd(2500); }
      }
      rec.nameText = String(s.name || ''); rec.roleText = String(window.__roleOf ? window.__roleOf(s.title || '') : (s.title || ''));
      rec.step = String(s.step || '');
    });
    var mg = people['mgr'];
    if (mg && feed.assistant) {
      mg.state = /شغ|run/i.test(String(feed.assistant.state || '')) ? 'running' : 'waiting';
      mg.nameText = String(feed.assistant.name || 'ريم'); mg.roleText = String(feed.assistant.title || 'المديرة');
    }
    Object.keys(people).forEach(function (id) {
      var r = people[id];
      r.label.__n.textContent = r.nameText; r.label.__r.textContent = r.roleText;
      var stTxt = r.step || '';
      if (stTxt.length > 34) { stTxt = stTxt.slice(0, 33) + '…'; }
      r.label.__st.textContent = stTxt;
      r.label.__s.dataset.state = r.state;
      var col = STATE_COLOR[r.state] || STATE_COLOR.unknown;
      r.ring.material.color.setHex(col);
      r.desk.screens.forEach(function (sc) { sc.material.color.setHex(col); });
      r.label.dataset.state = r.state;
    });
    try { updateBoard(feed); } catch (e) { noteErr(e, 'board'); }
    try { applyShadows(); } catch (e) { noteErr(e, 'shadow'); }
    buildChips(feed);
    firstFeedDone = true;
    if (srch.on) { applySearch(false); }
  }

  function buildChips(feed) {
    var depts = Array.isArray(feed.departments) ? feed.departments : [];
    var sig = depts.map(function (d) { return d.id; }).join(',');
    if (sig === chipSig || !chipsEl) { return; }
    chipSig = sig;
    while (chipsEl.firstChild) { chipsEl.removeChild(chipsEl.firstChild); }
    focusFns = {};
    function chip(label, fn, id, kind) { var b = document.createElement('button'); b.type = 'button'; b.className = 'o3-chip'; b.textContent = label; b.addEventListener('click', function (ev) { fn(ev); if (id && window.__dlNote) { window.__dlNote(kind || 'focus', id); } }); if (id && !kind) { focusFns[id] = fn; } chipsEl.appendChild(b); }
    chip('آخر التسليمات', function () { var h = document.getElementById('handoffsHeading'); if (h) { h.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, 'handoffs', 'view');
    chip('الكل', function () { setFloor(0, true); flyTo(new THREE.Vector3(12.5, 0, 9), 1); }, 'all');
    chip('المديرة', function () { if (floorSel && floorSel !== 4) { setFloor(4, true); } flyTo(new THREE.Vector3(11.5, 0, -3.6), 3.2); }, 'manager');
    depts.forEach(function (d) {
      if (!BLOCKS[d.id]) { return; }
      chip(String(d.name || d.id).replace(/^قسم /, ''), function () {
        if (floorSel && FLOOR[d.id] && floorSel !== FLOOR[d.id]) { setFloor(FLOOR[d.id], true); }
        var z = zoneInfo[d.id]; if (z) { flyTo(new THREE.Vector3(z.cx, 0, z.cz), d.id === 'qa' ? 1.7 : 2.4); }
      }, d.id);
    });
  }

  function smooth(k) { return k * k * (3 - 2 * k); }
  function startTween(t, z, ms) {
    cine = { t0: performance.now(), dur: ms, fT: target.clone(), fZ: zoom, tT: t.clone(), tZ: z };
    desiredTarget.copy(t); desiredZoom = z;
  }
  function flyTo(t, z) { cineHome = null; startTween(t, z, 1200); }
  function userTouch() { lastTouch = performance.now(); cine = null; cineHome = null; cineDepth = 0; clearTimeout(cineTimer); }
  // cinematic: slide/zoom to an event (3s, smoothstep), hold, then slide back to the wide view
  function cineGo(t, z) {
    if (performance.now() - lastTouch < 15000) { return false; }
    clearTimeout(cineTimer);
    if (!cineHome) { cineHome = { t: desiredTarget.clone(), z: desiredZoom }; }
    cineDepth++;
    startTween(t, z, 3000);
    return true;
  }
  function cineEnd(holdMs) {
    if (!cineHome) { return; }
    cineDepth = Math.max(0, cineDepth - 1);
    if (cineDepth > 0) { return; }
    clearTimeout(cineTimer);
    cineTimer = setTimeout(function () {
      if (cineHome && cineDepth === 0) { var h = cineHome; cineHome = null; startTween(h.t, h.z, 3000); }
    }, holdMs || 1200);
  }

  // ---------- floors ----------
  var FLOOR = { mgr: 4, owner: 4, meet: 4, trend: 1, video: 1, content: 2, jessica: 2, seo: 3, tools: 3, mail: 3, qa: 3 };
  var FLOOR_VIEW = { 1: [18, 0, -1, 1.3], 2: [4, 0, 6, 1.2], 3: [12, 0, 14, 1.0], 4: [11.5, 0, -3.9, 2.3] };
  function tagDept(id, n0) {
    var arr = deptObjs[id] = deptObjs[id] || [];
    for (var i = n0; i < scene.children.length; i++) { arr.push(scene.children[i]); }
  }
  function deptVisible(id) { return !floorSel || !FLOOR[id] || FLOOR[id] === floorSel; }
  function applyFloor() {
    Object.keys(deptObjs).forEach(function (id) { var v = deptVisible(id); deptObjs[id].forEach(function (ob) { ob.visible = v; }); });
    Object.keys(people).forEach(function (pid) { var r = people[pid]; r.hidden = !deptVisible(r.dept); });
    Object.keys(zoneInfo).forEach(function (zid) { zoneInfo[zid].hidden = !deptVisible(zid); });
  }
  var FLOOR_DY = { 1: 0, 2: 6.5, 3: 13, 4: 19.5 }, floorGroups = {}, buildOn = false, glassObjs = [];
  function groupFloors() {
    [1, 2, 3, 4].forEach(function (f) {
      var g = floorGroups[f] = new THREE.Group(); scene.add(g);
      var slab = new THREE.Mesh(new THREE.BoxGeometry(33, 0.1, 31), new THREE.MeshStandardMaterial({ color: 0x9fd4ff, transparent: true, opacity: 0.22, roughness: 0.1, metalness: 0.3, depthWrite: false }));
      slab.position.set(11.5, -0.04, 8.5); g.add(slab);
      var shell = new THREE.Mesh(new THREE.BoxGeometry(33, 4.4, 31), new THREE.MeshStandardMaterial({ color: 0xbfe3ff, transparent: true, opacity: 0.07, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide }));
      shell.position.set(11.5, 2.2, 8.5); g.add(shell);
      var edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(33, 4.4, 31)), new THREE.LineBasicMaterial({ color: 0xe8f4ff, transparent: true, opacity: 0.8 }));
      edges.position.set(11.5, 2.2, 8.5); g.add(edges);
      g.userData.glass = [slab, shell, edges]; glassObjs.push(slab, shell, edges);
      slab.visible = shell.visible = edges.visible = false;
    });
    Object.keys(deptObjs).forEach(function (id) {
      var f = FLOOR[id]; var g = floorGroups[f]; if (!g) { return; }
      deptObjs[id].forEach(function (ob) { if (ob.parent === scene) { scene.remove(ob); g.add(ob); } });
    });
  }
  function setBuilding(on) {
    if (buildOn === on || !floorGroups[1]) { buildOn = on; return; }
    buildOn = on;
    [1, 2, 3, 4].forEach(function (f) { var g = floorGroups[f]; g.position.y = on ? FLOOR_DY[f] : 0; g.userData.glass.forEach(function (o) { o.visible = on; }); });
    if (typeof carpet !== 'undefined') { carpet.visible = !on; }
    if (typeof floor !== 'undefined') { floor.visible = !on; }
    wallBack.visible = !on; wallLeft.visible = !on;
  }
  function floorOff(dept) { return buildOn ? (FLOOR_DY[FLOOR[dept]] || 0) : 0; }
  function setFloor(f, noFly) {
    if (f === 5) { floorSel = 0; applyFloor(); setBuilding(true); Object.keys(floorBtns).forEach(function (k) { floorBtns[k].classList.toggle('on', +k === 5); }); if (!noFly) { flyTo(new THREE.Vector3(11.5, 10.5, 8.5), 0.46); } return; }
    setBuilding(false);
    floorSel = f; applyFloor();
    Object.keys(floorBtns).forEach(function (k) { floorBtns[k].classList.toggle('on', +k === f); });
    if (!noFly) { if (f === 4) { elUT = 1.0; } else if (f === 0) { elUT = 0.8; } var v = FLOOR_VIEW[f] || [12.5, 0, 9, 1]; flyTo(new THREE.Vector3(v[0], v[1], v[2]), v[3]); }
  }
  var floorBtns = {};
  // ---------- camera controls ----------
  var drag = null, pinch = null, moved = false, lastTap = null;
  var el = renderer.domElement;
  el.style.touchAction = 'none';
  var pointers = {};
  function ptCount() { return Object.keys(pointers).length; }
  el.addEventListener('pointerdown', function (e) {
    userTouch(); setCamMode('free');
    try { el.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    moved = false;
    if (ptCount() === 1) { drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, pan: e.button === 2 || e.shiftKey || e.button === 1 }; }
    if (ptCount() === 2) { var k = Object.keys(pointers); var a = pointers[k[0]], b = pointers[k[1]]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: desiredZoom }; }
  });
  function panBy(dx, dy) {
    var unit = (baseSpan / zoom) / (canvasWrap.clientHeight || 520);
    var fx = -camDir.x, fz = -camDir.z, rx = -fz, rz = fx;
    desiredTarget.x += -rx * dx * unit + fx * dy * unit * 1.1;
    desiredTarget.z += -rz * dx * unit + fz * dy * unit * 1.1;
    desiredTarget.x = Math.min(27, Math.max(-4, desiredTarget.x));
    desiredTarget.z = Math.min(24, Math.max(-8, desiredTarget.z));
    target.lerp(desiredTarget, 0.5);
  }
  function clampZ(z) { return Math.min(5, Math.max(0.6, z)); }
  el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  el.addEventListener('pointermove', function (e) {
    var prev = pointers[e.pointerId];
    if (!prev) { return; }
    var np = { x: e.clientX, y: e.clientY };
    if (ptCount() === 2 && pinch) {
      var k = Object.keys(pointers); var a = pointers[k[0]], b = pointers[k[1]];
      var cx0 = (a.x + b.x) / 2, cy0 = (a.y + b.y) / 2;
      pointers[e.pointerId] = np;
      a = pointers[k[0]]; b = pointers[k[1]];
      var d = Math.hypot(a.x - b.x, a.y - b.y);
      desiredZoom = clampZ(pinch.z * d / pinch.d);
      panBy((a.x + b.x) / 2 - cx0, (a.y + b.y) / 2 - cy0);
      moved = true; return;
    }
    pointers[e.pointerId] = np;
    if (drag && ptCount() === 1) {
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) > 6) { moved = true; }
      drag.x = e.clientX; drag.y = e.clientY;
      if (!moved) { return; }
      if (drag.pan) { panBy(dx, dy); }
      else {
        azUT += dx * 0.006; elUT = Math.min(1.35, Math.max(0.12, elUT + dy * 0.004));
        if (perspMode === false) { elUT = 0.8; }
      }
    }
  });
  function endPointer(e) {
    var had = pointers[e.pointerId];
    delete pointers[e.pointerId];
    if (ptCount() < 2) { pinch = null; }
    if (ptCount() === 0) {
      if (had && !moved) {
        var nowT = e.timeStamp;
        if (e.pointerType === 'touch' && lastTap && nowT - lastTap.t < 350 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) { lastTap = null; resetView(); }
        else { lastTap = { t: nowT, x: e.clientX, y: e.clientY }; pick(e.clientX, e.clientY); }
      }
      drag = null;
    }
  }
  el.addEventListener('pointerup', endPointer);
  el.addEventListener('pointercancel', function (e) { delete pointers[e.pointerId]; pinch = null; drag = null; });
  el.addEventListener('wheel', function (e) {
    e.preventDefault(); userTouch(); setCamMode('free');
    var dy = Math.max(-120, Math.min(120, e.deltaY)); if (e.deltaMode === 1) { dy *= 16; } desiredZoom = clampZ(desiredZoom * Math.exp(-dy * 0.0009));
  }, { passive: false });

  function resetView() { userTouch(); setCamMode('free'); azUT = 0; elUT = 0.8; desiredTarget.set(12.5, 0, 9); desiredZoom = (canvasWrap.clientWidth || 1) / (canvasWrap.clientHeight || 1) < 0.85 ? 0.66 : 1; var rm = false; try { rm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e2) { rm = false; } if (rm) { target.copy(desiredTarget); zoom = desiredZoom; az = azUT; azU = azUT; elU = elUT; } }
  el.addEventListener('dblclick', resetView);
  window.__o3Reset = resetView;
  var ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(cx, cy) {
    var r = el.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    var hits = ray.intersectObjects(pickables, false).filter(function (h) { var pr0 = people[h.object.userData.id]; return !(pr0 && pr0.hidden); });
    var bh = ray.intersectObject(boardMesh, false);
    if (bh.length && (!hits.length || bh[0].distance < hits[0].distance)) {
      var pr = (canvasWrap.clientWidth || 1) / (canvasWrap.clientHeight || 1) < 0.85;
      flyTo(new THREE.Vector3(2.46, 0, -9.9), pr ? 1.9 : 2.7);
      return;
    }
    if (!hits.length && typeof window.__closeCard === 'function') { window.__closeCard(); }     if (hits.length && typeof window.__openSheet === 'function') {
      var id = hits[0].object.userData.id;
      window.__openSheet(id === 'mgr' ? '__manager__' : id);
    }
  }

  // ---------- walking handoff ----------
  var walkers = 0;
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function routeTo(from, to) {
    var a = from.seat, bfront = to.front;
    var ax = a.x + 1.2, ay = a.z;
    var corrA = from.front.z + 0.3;
    var corrB = to.front.z + 0.3;
    var pts = [
      new THREE.Vector3(a.x, 0, a.z),
      new THREE.Vector3(a.x + 1.2, 0, a.z),
      new THREE.Vector3(a.x + 1.2, 0, corrA)
    ];
    var xa = to.seat.x + 1.2;
    pts.push(new THREE.Vector3(xa, 0, corrA));
    pts.push(new THREE.Vector3(xa, 0, corrB));
    pts.push(new THREE.Vector3(to.seat.x + 0.6, 0, corrB));
    pts.push(new THREE.Vector3(to.seat.x + 0.6, 0, to.desk.group.position.z + 0.75));
    return pts;
  }

  function followPath(rec, pts, speed) {
    return new Promise(function (resolve) {
      var seg = 0, t = 0, lastT = performance.now();
      var g = rec.person.group;
      function step() {
        var nowT = performance.now(); var dt = Math.min(0.1, (nowT - lastT) / 1000); lastT = nowT;
        if (seg >= pts.length - 1) { resolve(); return; }
        var a = pts[seg], b = pts[seg + 1];
        var len = a.distanceTo(b) || 0.0001;
        t += (speed * dt) / len;
        if (t >= 1) { t = 0; seg++; g.position.set(b.x, 0, b.z); }
        else { g.position.set(a.x + (b.x - a.x) * t, 0, a.z + (b.z - a.z) * t); }
        // face direction (camera sees +x/+z side): rotate group about y
        var dx = b.x - a.x, dz = b.z - a.z;
        g.rotation.y = Math.atan2(dx, dz);
        walkPhase += 0.22;
        var sw = Math.sin(walkPhase) * 0.7;
        var pa = rec.person.parts;
        pa.legL.rotation.x = sw; pa.legR.rotation.x = -sw;
        pa.armL.rotation.x = -sw * 0.8; pa.armR.rotation.x = sw * 0.8;
        pa.head.position.y = 1.78 + Math.abs(Math.sin(walkPhase)) * 0.04;
        requestAnimationFrame(step);
      }
      step();
    });
  }
  var walkPhase = 0;

  var avoidRects = [], avoidN = 0;
  function refreshAvoid() {
    
    var lr = labelLayer.getBoundingClientRect(); avoidRects = [];
    ['.o3-floors', '.o3-floors-toggle', '.o3-sound', '.o3-view', '.o3-clock', '.o3-temp', '.o3-cams', '.o3-fs-btn', '.o3-modes', '.o3-fsbtn'].forEach(function (sel) {
      var n = host.querySelectorAll(sel);
      for (var i = 0; i < n.length; i++) { var r = n[i].getBoundingClientRect(); if (r.width > 4 && r.height > 4) { avoidRects.push({ l: r.left - lr.left - 4, t: r.top - lr.top - 4, r: r.right - lr.left + 4, b: r.bottom - lr.top + 4 }); } }
    });
    avoidRects.push({ l: lr.width - 64, t: 0, r: lr.width + 10, b: 120 });
    if (alertBar && alertBar.classList.contains('on')) { var ar = alertBar.getBoundingClientRect(); avoidRects.push({ l: ar.left - lr.left - 4, t: ar.top - lr.top - 4, r: ar.right - lr.left + 4, b: ar.bottom - lr.top + 4 }); }
  }
  var placed = [];
  function placeEl(el, x, y, anchor, nocol) {
    var w = el.offsetWidth || 60, h = el.offsetHeight || 24, W = labelLayer.clientWidth || 300, H = labelLayer.clientHeight || 300;
    if (W < w + 16 || H < h + 16) { el.style.display = 'none'; return false; }
    var cx = Math.min(W - w / 2 - 8, Math.max(w / 2 + 8, x));
    var top = anchor === 'b' ? y - h : y - h / 2;
    top = Math.min(H - h - 8, Math.max(8, top));
    var l = cx - w / 2, r = cx + w / 2;
    for (var i = 0; i < avoidRects.length; i++) { var a = avoidRects[i]; if (l < a.r && r > a.l && top < a.b && top + h > a.t) { el.style.display = 'none'; return false; } }
    if (!nocol) {
      for (var pass = 0; pass < 8; pass++) {
        var moved = false;
        for (var k = 0; k < placed.length; k++) { var q = placed[k]; if (l < q.r - 1 && r > q.l + 1 && top < q.b - 1 && top + h > q.t + 1) { top = q.t - h - 2; moved = true; } }
        if (!moved) { break; }
        if (top < 8) { el.style.display = 'none'; return false; }
        for (var j = 0; j < avoidRects.length; j++) { var a2 = avoidRects[j]; if (l < a2.r && r > a2.l && top < a2.b && top + h > a2.t) { el.style.display = 'none'; return false; } }
      }
      for (var k2 = 0; k2 < placed.length; k2++) { var q2 = placed[k2]; if (l < q2.r - 1 && r > q2.l + 1 && top < q2.b - 1 && top + h > q2.t + 1) { el.style.display = 'none'; return false; } }
    }
    placed.push({ l: l, r: r, t: top, b: top + h });
    el.style.transform = 'translate(' + cx.toFixed(1) + 'px,' + (top + (anchor === 'b' ? h : h / 2)).toFixed(1) + 'px) translate(-50%,' + (anchor === 'b' ? '-100%' : '-50%') + ')';
    return true;
  }
  var bubbleEl = document.createElement('div');
  bubbleEl.className = 'o3-bubble'; bubbleEl.hidden = true;
  labelLayer.appendChild(bubbleEl);
  var bubbleFor = null;

  // ---------- envelope that travels along a curve ----------
  var envelopes = [];
  function makeEnvelope() {
    var g = new THREE.Group();
    var body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.42), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    g.add(body);
    var flap = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.2, 3), new THREE.MeshBasicMaterial({ color: 0xffd9c9 }));
    flap.rotation.x = Math.PI / 2; flap.rotation.z = Math.PI; flap.position.set(0, 0.04, -0.1); flap.scale.set(1.1, 1, 0.9);
    g.add(flap);
    var seal = new THREE.Mesh(new THREE.CircleGeometry(0.07, 12), new THREE.MeshBasicMaterial({ color: 0xf4511e, side: THREE.DoubleSide }));
    seal.rotation.x = -Math.PI / 2; seal.position.set(0, 0.075, 0.03); g.add(seal);
    var glow = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 20), new THREE.MeshBasicMaterial({ color: 0xf4511e, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
    glow.rotation.x = -Math.PI / 2; glow.position.y = -0.02; g.add(glow);
    g.scale.setScalar(2.4);
    return g;
  }
  function sendEnvelope(from, to) {
    var a = new THREE.Vector3(from.seat.x, 1.3, from.seat.z + 0.9);
    var b = new THREE.Vector3(to.seat.x, 1.3, to.seat.z + 0.9);
    var mid = a.clone().add(b).multiplyScalar(0.5); mid.y = 4.8 + a.distanceTo(b) * 0.12;
    var curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    var m = makeEnvelope(); m.position.copy(a); scene.add(m);
    var dur = Math.max(1600, Math.min(3200, 900 + a.distanceTo(b) * 90));
    return new Promise(function (resolve) {
      envelopes.push({ mesh: m, curve: curve, t0: performance.now(), dur: dur, done: function () { to.received = true; setTimeout(function () { to.received = false; }, 1200); resolve(); } });
    });
  }
  function stepEnvelopes() {
    if (!envelopes.length) { return; }
    var now = performance.now();
    envelopes = envelopes.filter(function (e) {
      var k = (now - e.t0) / e.dur;
      if (k >= 1) { scene.remove(e.mesh); e.done(); return false; }
      var ease = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      var pt = e.curve.getPoint(ease);
      e.mesh.position.copy(pt);
      var tg = e.curve.getTangent(ease);
      e.mesh.rotation.y = Math.atan2(tg.x, tg.z) + Math.PI / 2;
      e.mesh.rotation.z = Math.sin(k * Math.PI * 2) * 0.25;
      var sc = 2.4 * (k < 0.08 ? k / 0.08 : (k > 0.92 ? (1 - k) / 0.08 : 1));
      e.mesh.scale.setScalar(Math.max(0.01, sc));
      return true;
    });
  }

  // ---------- day / night by real Dubai time ----------
  var sunDisc = new THREE.Mesh(new THREE.CircleGeometry(2.4, 24), new THREE.MeshBasicMaterial({ color: 0xfff2b0, fog: false }));
  sunDisc.position.set(-14, 16, -22); sunDisc.lookAt(camera.position.x, camera.position.y, camera.position.z); scene.add(sunDisc);
  var clockEl = document.createElement('div'); clockEl.className = 'o3-clock'; (host.querySelector('.o3-stage') || host).appendChild(clockEl);
  var tempEl = document.createElement('div'); tempEl.className = 'o3-temp'; tempEl.hidden = true; (host.querySelector('.o3-stage') || host).appendChild(tempEl);
  function dubaiHour() {
    var m = /[?&]hour=([0-9.]+)/.exec(location.search); if (m) { return parseFloat(m[1]) % 24; }
    var d = new Date(Date.now() + 4 * 3600 * 1000); return d.getUTCHours() + d.getUTCMinutes() / 60;
  }
  function lerpC(a, b, k) { return new THREE.Color(a).lerp(new THREE.Color(b), k); }
  /* Idea 61: weather comes only from our own weather.json (written hourly by a server-side job). No third-party request here. */
  var wxData = null, WX_KEYS = ['cloud', 'code', 'temp', 'updated'], WX_MAX_AGE = 3 * 3600 * 1000;
  function wxValid(j) {
    if (!j || typeof j !== 'object' || Array.isArray(j)) { return null; }
    var ks = Object.keys(j).sort(); if (ks.join() !== WX_KEYS.join()) { return null; }
    if (typeof j.code !== 'number' || typeof j.cloud !== 'number' || typeof j.temp !== 'number' || typeof j.updated !== 'string') { return null; }
    if (!(j.cloud >= 0 && j.cloud <= 100) || !(j.temp > -30 && j.temp < 70) || !(j.code >= 0 && j.code <= 99)) { return null; }
    var ts = Date.parse(j.updated); if (!(ts > 0)) { return null; }
    return { code: j.code, cloud: j.cloud, temp: Math.round(j.temp), ts: ts };
  }
  window.__o3Wx = function () { var w = curWx(); return w ? { code: w.code, cloud: w.cloud, temp: w.temp, clouds: cloudSprites.filter(function (c) { return c.visible; }).length, rain: rainPlanes.length && rainPlanes[0].visible ? 1 : 0, bar: tempEl.hidden ? 0 : 1 } : null; }; /* read-only, coarse values, for tests */
  function curWx() { if (!wxData) { return null; } var age = Date.now() - wxData.ts; return (age > WX_MAX_AGE || age < -600000) ? null : wxData; }
  function loadWx() {
    try {
      fetch('weather.json?m=' + Math.floor(Date.now() / 60000), { cache: 'no-store' })
        .then(function (r) { return r && r.ok ? r.json() : null; })
        .then(function (j) { wxData = wxValid(j); applyTime(); })
        .catch(function () { /* no weather: keep the plain sky */ });
    } catch (e) { /* ignore */ }
  }
  function drawTemp(t) {
    if (tempShown === t) { return; }
    tempEl.innerHTML = '<span class="o3-temp-k">\u062d\u0631\u0627\u0631\u0629</span> <span class="o3-temp-v" dir="ltr">' + t + '\u00B0</span>';
    tempShown = t;
  }
  function placeTemp() { tempEl.style.top = (clockEl.offsetTop + clockEl.offsetHeight + 6) + 'px'; }
  function ensureClouds() {
    if (cloudSprites.length || !scene) { return; }
    try {
      var cc = document.createElement('canvas'); cc.width = 128; cc.height = 64; var cx = cc.getContext('2d');
      [[40, 36, 26], [66, 28, 30], [92, 38, 24], [64, 42, 34]].forEach(function (b) { var gr = cx.createRadialGradient(b[0], b[1], 2, b[0], b[1], b[2]); gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 128, 64); });
      var ct = new THREE.CanvasTexture(cc);
      var pos = [[-18, 17, -21.5], [-7, 20, -21.5], [3, 15, -21.5], [-13, 11, -21.5], [8, 19, -21.5], [-2, 24, -21.5], [13, 13, -21.5], [-24, 22, -21.5]];
      pos.forEach(function (q) { var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ct, transparent: true, opacity: 0.9, depthWrite: false, fog: false })); sp.position.set(q[0], q[1], q[2]); sp.scale.set(14, 7, 1); sp.visible = false; scene.add(sp); cloudSprites.push(sp); });
    } catch (e) { cloudSprites = []; }
  }
  function applyWeather(day, sky, glass) {
    var wx = curWx(), cl = wx ? wx.cloud / 100 : 0;
    var rain = !!wx && ((wx.code >= 51 && wx.code <= 67) || (wx.code >= 80 && wx.code <= 82) || wx.code >= 95);
    var haze = !!wx && (wx.code === 45 || wx.code === 48);
    if (wx) {
      ensureClouds();
      sky.lerp(lerpC(0x151b2b, 0x9aa7b8, day), Math.min(0.75, 0.45 * cl + (rain ? 0.2 : 0)));
      if (haze) { sky.lerp(lerpC(0x151b2b, 0xd8c39c, day), 0.55); }
      glass.lerp(lerpC(0x0b1738, 0x9aa7b8, day), 0.35 * cl + (haze ? 0.2 : 0));
    }
    var n = wx ? Math.round(cl * cloudSprites.length) : 0;
    cloudSprites.forEach(function (sp, i) { sp.visible = i < n; if (sp.visible) { sp.material.color.copy(lerpC(0x2a3350, 0xffffff, day)); } });
    rainPlanes.forEach(function (rp) { rp.visible = rain; });
    tempEl.hidden = !wx; if (wx) { drawTemp(wx.temp); placeTemp(); }
    sunDisc.material.transparent = !!wx; sunDisc.material.opacity = wx ? Math.max(0.2, 1 - 0.75 * cl - (haze ? 0.3 : 0)) : 1;
    sunDisc.material.needsUpdate = true;
    sun.intensity *= wx ? Math.max(0.35, 1 - 0.45 * cl - (rain ? 0.15 : 0)) : 1;
  }
  function applyTime() {
    var h = dubaiHour();
    // daylight 0..1: dark before 5:30, ramps to full by 7:30, falls from 17:00 to 19:00
    var day = h < 5.5 ? 0 : h < 7.5 ? (h - 5.5) / 2 : h < 17 ? 1 : h < 19 ? 1 - (h - 17) / 2 : 0;
    var warm = (h > 5.5 && h < 8) ? 1 - Math.abs(h - 6.7) / 1.3 : (h > 16.5 && h < 19.3) ? 1 - Math.abs(h - 17.9) / 1.4 : 0; warm = Math.max(0, Math.min(1, warm));
    var night = 1 - day;
    var sky = lerpC(0x0c1428, 0xdfeaf5, day); if (warm > 0) { sky.lerp(new THREE.Color(0xf0a878), warm * 0.55); }
    // (sky colour is set after weather is applied below)
    hemi.intensity = 0.42 + 0.53 * day; hemi.color.set(lerpC(0xb8c6ff, 0xffffff, day));
    sun.intensity = 0.1 + 0.65 * day; sun.color.set(lerpC(0xfff3dc, 0xffb070, warm));
    var glass = lerpC(0x0b1738, 0xbfe3ff, day); if (warm > 0) { glass.lerp(new THREE.Color(0xffc99a), warm * 0.6); }
    applyWeather(day, sky, glass);
    renderer.setClearColor(sky, 1); scene.fog.color.copy(sky);
    winMats.forEach(function (m) { m.color.copy(glass); });
    cityLights.forEach(function (b) { b.visible = night > 0.35 && ((b.userData.seed + Math.floor(h * 2)) % 5 !== 0); });
    lampGlows.forEach(function (l) { l.pool.material.opacity = 0.5 * night; l.head.material.color.set(night > 0.4 ? 0xffd27a : 0x777c86); });
    // sun by day, moon by night
    var isDay = h >= 6 && h < 18;
    var prog = isDay ? (h - 6) / 12 : ((h + 6) % 24) / 12;
    sunDisc.material.color.set(isDay ? lerpC(0xfff2b0, 0xffb070, warm) : 0xdfe6ff);
    sunDisc.position.set(-22 + prog * 26, 8 + Math.sin(prog * Math.PI) * 14, -22);
    sunDisc.lookAt(camera.position);
    var hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
    clockEl.textContent = (isDay ? '☀ ' : '☾ ') + 'دبي ' + (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
    clockEl.className = 'o3-clock' + (night > 0.5 ? ' is-night' : ''); if (!tempEl.hidden) { placeTemp(); }
  }
  applyTime(); setInterval(applyTime, 15000);
  loadWx(); setInterval(loadWx, 30 * 60000);

  var walkRing = null, walkFor = null;
  function walk(item) {
    var from = people[String(item.from)], to = people[String(item.to)];
    if (from && to && from !== to) { sendEnvelope(from, to); }
    if (!from || !to || from === to || from.away) { return Promise.resolve(); }
    from.away = true; walkFor = from;
    if (!walkRing) { walkRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.78, 40), new THREE.MeshBasicMaterial({ color: 0xffb020, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthTest: false })); walkRing.rotation.x = -Math.PI / 2; walkRing.renderOrder = 50; scene.add(walkRing); }
    var g = from.person.group;
    standPose(from);
    g.position.set(from.seat.x, 0, from.seat.z);
    var pts = routeTo(from, to);
    bubbleFor = from; bubbleEl.textContent = 'خلّصت ' + String(item.label || 'الشغل') + '، رايح أسلّمها لـ' + (to.nameText || 'زميلي'); bubbleEl.hidden = false;
    from.carry = true;
    var cineOn = cineGo(new THREE.Vector3((from.seat.x + to.seat.x) / 2, 0, (from.seat.z + to.seat.z) / 2), Math.max(1.5, Math.min(2.2, 40 / (from.seat.distanceTo(to.seat) + 8))));
    return followPath(from, pts, 3.4)
      .then(function () {
        g.rotation.y = Math.atan2(0, -1);
        var pa = from.person.parts; pa.legL.rotation.x = 0; pa.legR.rotation.x = 0; pa.armL.rotation.x = -1.2; pa.armR.rotation.x = -1.2;
        to.received = 1;
        bubbleEl.textContent = 'اتفضل يا ' + (to.nameText || 'زميلي'); return wait(900).then(function () { bubbleFor = to; bubbleEl.textContent = 'استلمت منك يا ' + (from.nameText || 'زميلي') + '، تمام'; return wait(1100); });
      })
      .then(function () {
        to.received = 0; bubbleFor = from; bubbleEl.textContent = 'تمام، راجع شغلي';
        from.carry = false;
        return followPath(from, pts.slice().reverse(), 3.4);
      })
      .then(function () {
        g.position.set(from.seat.x, 0, from.seat.z);
        g.rotation.y = 0;
        sitPose(from);
        from.away = false; bubbleEl.hidden = true; bubbleFor = null;
        if (cineOn) { cineEnd(1500); }
      });
  }

  // ---------- render loop ----------
  var vec = new THREE.Vector3();
  function project(obj3, yOff, out) {
    vec.set(obj3.x, yOff, obj3.z);
    vec.project(camera);
    var w = canvasWrap.clientWidth, h = canvasWrap.clientHeight;
    out.x = (vec.x * 0.5 + 0.5) * w; out.y = (-vec.y * 0.5 + 0.5) * h; out.vis = vec.z < 1;
  }
  var pt = { x: 0, y: 0, vis: true };
  var clock = new THREE.Clock();


  /* Step 3: post-processing (bloom + vignette) with automatic quality levels (high / med / low) */
  var COARSE = false; try { COARSE = !!(window.matchMedia && window.matchMedia('(pointer:coarse)').matches); } catch (e) { COARSE = false; }
  var Q = { level: /[?&]q=(low|med|high|ultra)/.test(location.search) ? RegExp.$1 : ((lowGpu || (COARSE && (window.devicePixelRatio || 1) < 2)) ? 'med' : 'high'), locked: /[?&]q=(low|med|high|ultra)/.test(location.search), fps: 60, okSince: 0, frames: 0, t0: performance.now() };
  var POST = { rt: null, a: null, b: null, quad: null, cam: null, mats: null, w: 0, h: 0 };
  function postSupported() { if (/[?&]nopost=1/.test(location.search)) { return false; } try { return !!(renderer.capabilities.isWebGL2 && renderer.extensions.get('EXT_color_buffer_float') || renderer.extensions.get('EXT_color_buffer_half_float')); } catch (e) { return false; } }
  function postBuild() {
    var sz = new THREE.Vector2(); renderer.getDrawingBufferSize(sz);
    var w = Math.max(2, sz.x | 0), h = Math.max(2, sz.y | 0);
    if (POST.rt && POST.w === w && POST.h === h) { return; }
    ['rt', 'a', 'b'].forEach(function (k) { if (POST[k]) { POST[k].dispose(); } });
    var o = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    POST.rt = new THREE.WebGLRenderTarget(w, h, Object.assign({}, o, { depthBuffer: true, samples: Math.min(4, (renderer.capabilities.maxSamples || 4)) }));
    POST.a = new THREE.WebGLRenderTarget(Math.max(2, w >> 2), Math.max(2, h >> 2), o);
    POST.b = new THREE.WebGLRenderTarget(Math.max(2, w >> 2), Math.max(2, h >> 2), o);
    POST.w = w; POST.h = h;
    if (!POST.quad) {
      var vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
      var mk = function (fs, u, tm) { return new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: fs, depthTest: false, depthWrite: false, toneMapped: !!tm }); };
      POST.mats = {
        bright: mk('uniform sampler2D t; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(0.75, 1.5, l), 1.0); }', { t: { value: null } }),
        blur: mk('uniform sampler2D t; uniform vec2 d; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv).rgb * 0.227; c += (texture2D(t, vUv + d * 1.38).rgb + texture2D(t, vUv - d * 1.38).rgb) * 0.316; c += (texture2D(t, vUv + d * 3.23).rgb + texture2D(t, vUv - d * 3.23).rgb) * 0.070; gl_FragColor = vec4(c, 1.0); }', { t: { value: null }, d: { value: new THREE.Vector2() } }),
        comp: mk('uniform sampler2D t; uniform sampler2D bl; uniform float bs; varying vec2 vUv;\nvoid main(){ vec3 c = texture2D(t, vUv).rgb + texture2D(bl, vUv).rgb * bs; vec2 q = vUv - 0.5; float v = smoothstep(0.95, 0.30, length(q * vec2(1.0, 1.0))); c *= mix(0.88, 1.0, v); gl_FragColor = vec4(c, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}', { t: { value: null }, bl: { value: null }, bs: { value: 0.55 } }, true)
      };
      POST.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), POST.mats.bright); POST.quad.frustumCulled = false;
      POST.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      POST.scene = new THREE.Scene(); POST.scene.add(POST.quad);
    }
  }
  function postPass(mat, target) { POST.quad.material = mat; renderer.setRenderTarget(target); renderer.render(POST.scene, POST.cam); }
  function renderFinal() {
    if (Q.level === 'low' || !postSupported()) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
    postBuild();
    renderer.setRenderTarget(POST.rt); renderer.render(scene, camera);
    var M = POST.mats, bloomOn = Q.level === 'high' || Q.level === 'ultra';
    if (bloomOn) {
      M.bright.uniforms.t.value = POST.rt.texture; postPass(M.bright, POST.a);
      M.blur.uniforms.t.value = POST.a.texture; M.blur.uniforms.d.value.set(1 / POST.a.width, 0); postPass(M.blur, POST.b);
      M.blur.uniforms.t.value = POST.b.texture; M.blur.uniforms.d.value.set(0, 1 / POST.a.height); postPass(M.blur, POST.a);
      M.blur.uniforms.t.value = POST.a.texture; M.blur.uniforms.d.value.set(1 / POST.a.width, 0); postPass(M.blur, POST.b);
      M.blur.uniforms.t.value = POST.b.texture; M.blur.uniforms.d.value.set(0, 1 / POST.a.height); postPass(M.blur, POST.a);
    }
    M.comp.uniforms.t.value = POST.rt.texture; M.comp.uniforms.bl.value = POST.a.texture; M.comp.uniforms.bs.value = bloomOn ? 0.55 : 0.0;
    postPass(M.comp, null);
  }
  /* Render resolution targets by long side of the drawing buffer, capped by pixel count (ultra 8.3 MP = 4K UHD, high 3.7 MP = 1440p, med 2.1 MP = 1080p): ultra ~3840 (4K), high ~2560 (2K+), med ~1920 (never below the device's own pixels up to 2x). Low keeps 1.5x max. */
  function hwLimits() {
    var gl = renderer.getContext(), tex = 4096, ms = 4;
    try { tex = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)); } catch (e) { /* default */ }
    try { ms = renderer.capabilities.maxSamples || 4; } catch (e) { /* default */ }
    return { tex: tex, ms: ms };
  }
  function ultraOk() { var h = hwLimits(); return !COARSE && h.ms >= 4 && h.tex >= 8192; }
  /* Estimated bytes per pixel of the scene target: MSAA half-float colour x samples + resolve + MSAA depth. */
  var BYTES_PER_PX = 8 * 4 + 8 + 4 * 4;
  function targetPR() {
    if (Q.level === 'ultra' && !ultraOk()) { Q.level = 'high'; }
    var dpr = window.devicePixelRatio || 1, w = canvasWrap.clientWidth || 360, h = canvasWrap.clientHeight || 520, long = Math.max(w, h);
    var cfg = { ultra: [3840, 3840, 3, 8294400], high: [2560, 3200, 3, 3686400], med: [1920, 2560, 2, 2073600] }[Q.level];
    if (!cfg) { return Math.min(dpr, 1.5); }
    var pr, area = cfg[3], mem = (COARSE ? 200e6 : 400e6) / BYTES_PER_PX;
    if (COARSE) { pr = Math.min(dpr, cfg[2]); }  /* phones and tablets: never above the device's own pixel ratio */
    else {
      pr = Math.min(dpr, cfg[2]);
      if (long * pr < cfg[0]) { pr = cfg[0] / long; }
      if (long * pr > cfg[1]) { pr = cfg[1] / long; }
    }
    area = Math.min(area, mem);
    if (w * h * pr * pr > area) { pr = Math.sqrt(area / (w * h)); }
    var hw = Math.min(hwLimits().tex, 8192);
    if (long * pr > hw) { pr = hw / long; }
    return Math.max(1, Math.min(pr, COARSE ? dpr : 4));
  }
  var anisoSet = 0;
  function setAniso(n) {
    var mx = 4; try { mx = renderer.capabilities.getMaxAnisotropy(); } catch (e) { /* default */ }
    var v = Math.max(1, Math.min(n, mx)); if (v === anisoSet) { return; } anisoSet = v;
    scene.traverse(function (o) { if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { ['map', 'normalMap', 'roughnessMap', 'aoMap', 'emissiveMap'].forEach(function (k) { var t = m[k]; if (t && t.anisotropy !== v) { t.anisotropy = v; t.needsUpdate = true; } }); }); } });
  }
  /* Idea 22: load heat map under each desk. Colour = lerp of pending / max pending over the screen's own colours (cyan, violet, orange). No data = no disc. */
  var HEAT_C = [new THREE.Color(0x22d3ee), new THREE.Color(0x8b5cf6), new THREE.Color(0xf4511e)];
  function heatColor(t, out) { t = Math.max(0, Math.min(1, t)); if (t < 0.5) { out.copy(HEAT_C[0]).lerp(HEAT_C[1], t * 2); } else { out.copy(HEAT_C[1]).lerp(HEAT_C[2], (t - 0.5) * 2); } return out; }
  var heatTmp = new THREE.Color(), heatKey = '';
  /* Idea 23: search and filter. Dims the others (labels, rings, heat discs), glows the matches, camera goes to them on user action. */
  var srch = { q: '', f: 'all', on: false };
  function srchKey() { return srch.on ? srch.f + ':' + srch.q + ':' + Object.keys(people).filter(function (k) { return people[k].match; }).join(',') : '-'; }
  function nrm(x) { return String(x || '').toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[\u0623\u0625\u0622]/g, '\u0627').replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647'); }
  function recMatch(r) {
    if (r.hidden) { return false; }
    var f = srch.f;
    if (f === 'running' && !(r.state === 'running' && !r.stale)) { return false; }
    if (f === 'waiting' && r.state !== 'waiting') { return false; }
    if (f === 'done' && r.state !== 'done') { return false; }
    if (f === 'late' && !(r.state === 'blocked' || r.stale)) { return false; }
    var toks = nrm(srch.q).split(/\s+/).filter(Boolean); if (!toks.length) { return true; }
    var hay = nrm((r.nameText || '') + ' ' + (r.roleText || '') + ' ' + (r.step || '') + ' ' + (r.label && r.label.__st ? r.label.__st.textContent : ''));
    return toks.every(function (t) { return hay.indexOf(t) > -1; });
  }
  function applySearch(fly) {
    var ids = Object.keys(people), n = 0, total = 0, pts = [], outB = 0;
    ids.forEach(function (id) {
      var r = people[id]; if (!r.hidden) { total++; }
      r.match = srch.on ? recMatch(r) : true;
      if (srch.on && !r.match && !r.hidden && r.state === 'blocked') { outB++; }
      if (r.match && srch.on && !r.hidden) { n++; pts.push(r.seat); if (!r.hl) { r.hl = new THREE.Mesh(new THREE.RingGeometry(1.08, 1.26, 40), new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide })); r.hl.rotation.x = -Math.PI / 2; r.hl.position.set(r.seat.x, 0.13, r.seat.z + 0.42); scene.add(r.hl); } }
      var dm = (srch.on && !r.match && r.state !== 'blocked') ? '0.25' : ''; r.label.style.opacity = dm; if (r.label.__s) { r.label.__s.style.opacity = dm; }
    });
    heatKey = '';
    if (fly && srch.on && pts.length) {
      var cx = 0, cz = 0; pts.forEach(function (q) { cx += q.x; cz += q.z; }); cx /= pts.length; cz /= pts.length;
      var sp = 0; pts.forEach(function (q) { sp = Math.max(sp, Math.hypot(q.x - cx, q.z - cz)); });
      userTouch(); flyTo(new THREE.Vector3(cx, 0, cz), pts.length === 1 ? 2.4 : Math.max(1, Math.min(2.2, 20 / (sp + 7))));
    }
    var res = { n: srch.on ? n : total, total: total, on: srch.on, outBlocked: outB, feedOld: feedNewest > 0 && (Date.now() - feedNewest) >= 1800000 };
    if (window.__o3SearchCb) { try { window.__o3SearchCb(res); } catch (e) {} }
    return res;
  }
  function updateHeat() {
    var L = window.__o3Load || {}, ids = Object.keys(people);
    var LM = window.__o3LoadMs || {}, key = JSON.stringify(L) + '|' + srchKey() + '|' + ids.length + '|' + Math.floor(Date.now() / 60000) + '|' + (Q.level === 'low' ? 'l' : 'n');
    if (key === heatKey) { return; } heatKey = key;
    ids.forEach(function (id) {
      var r = people[id], h = r && r.heat; if (!h) { return; }
      var v = L[id];
      if (Q.level === 'low' || typeof v !== 'number' || v < 0) { h.visible = false; return; }
      var t = Math.min(1, v / 8), old = LM[id] && (Date.now() - LM[id]) > 3600000;  /* absolute scale: 8 pending or more = full. Two cues: colour and disc size. Older than 1 h = dimmer. */
      heatColor(t, heatTmp); h.material.color.copy(heatTmp); h.material.opacity = (0.5 + 0.38 * t) * (old ? 0.55 : 1) * (srch.on && !r.match && r.state !== 'blocked' ? 0.25 : 1); var sc = 0.55 + 0.45 * t; h.scale.set(sc, sc, 1); h.visible = true;
    });
  }
  setInterval(function () { try { if (srch.on) { applySearch(false); } updateHeat(); } catch (e) { noteErr(e, 'heat'); } }, 1500);
  function arN(n, a) { return n === 1 ? a[0] : (n === 2 ? a[1] : n + ' ' + (n <= 10 ? a[2] : a[3])); }  /* Arabic counted nouns: 1 singular, 2 dual, 3-10 plural, 11+ singular (Rule 110) */
  var A_MIN = ['دقيقة', 'دقيقتين', 'دقايق', 'دقيقة'], A_EMP = ['موظف واحد', 'موظفين', 'موظفين', 'موظف'];
  function fmtAge(m) {
    if (m < 60) { return arN(m, A_MIN); }
    var d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), r = m % 60;
    function hw(n) { return n === 1 ? 'ساعة' : (n === 2 ? 'ساعتين' : (n <= 10 ? n + ' ساعات' : n + ' ساعة')); }
    if (d >= 1) { var dw = d === 1 ? 'يوم' : (d === 2 ? 'يومين' : (d <= 10 ? d + ' أيام' : d + ' يوم')); return h ? dw + ' و' + hw(h) : dw; }
    return r ? hw(h) + ' و' + arN(r, A_MIN) : hw(h);
  }
  function applyQuality() {
    var pr = targetPR();
    renderer.setPixelRatio(pr); setAniso(Q.level === 'high' || Q.level === 'ultra' ? 16 : 4); var shOn = Q.level !== 'low', shChanged = renderer.shadowMap.enabled !== shOn; renderer.shadowMap.enabled = shOn; sun.castShadow = shOn;
    if (shChanged) { scene.traverse(function (o) { if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { m.needsUpdate = true; }); } }); }
    POST.w = 0; resize();
  }
  function qualityReset() { Q.frames = 0; Q.t0 = performance.now(); Q.okSince = 0; Q.lowWin = 0; }
  document.addEventListener('visibilitychange', qualityReset);
  window.addEventListener('focus', qualityReset);
  var Q_BORN = performance.now();
  function qualityTick() {
    if (Q.locked) { return; }
    var now = performance.now();
    if (document.hidden) { qualityReset(); return; }
    if (now - Q_BORN < 5000) { qualityReset(); return; }
    if (Q.cap != null && now - Q.capAt > 600000) { Q.cap = null; }
    Q.frames++;
    if (now - Q.t0 < 3000) { return; }
    Q.fps = Q.frames * 1000 / (now - Q.t0); Q.frames = 0; Q.t0 = now;
    var order = ['low', 'med', 'high', 'ultra'], i = order.indexOf(Q.level);
    if (Q.fps < ((COARSE && i >= 2) ? 40 : 28) && i > 0) {
      Q.okSince = 0; Q.lowWin = (Q.lowWin || 0) + 1;
      if (Q.lowWin >= 2) { Q.level = order[i - 1]; Q.cap = i - 1; Q.capAt = now; Q.lowWin = 0; applyQuality(); }
    } else {
      Q.lowWin = 0;
      if (Q.fps > 55 && i < Math.min(ultraOk() ? 3 : 2, Q.cap == null ? 3 : Q.cap)) { Q.okSince = Q.okSince || now; if (now - Q.okSince >= 20000) { Q.level = order[i + 1]; Q.okSince = 0; applyQuality(); } }
      else { Q.okSince = 0; }
    }
  }
  [200, 3000, 9000].forEach(function (ms) { setTimeout(function () { anisoSet = 0; setAniso(Q.level === 'high' || Q.level === 'ultra' ? 16 : 4); try { renderer.setPixelRatio(targetPR()); resize(); } catch (e) { /* keep */ } }, ms); });
  window.__q = Q; Q.buf = function () { var c = renderer.domElement; return c.width + 'x' + c.height + ' pr=' + renderer.getPixelRatio().toFixed(2); };

  var alertBar = document.createElement('button'); alertBar.className = 'o3-alertbar'; alertBar.type = 'button'; labelLayer.appendChild(alertBar);
  var alertIds = [], alertKey = '', alertIdx = 0;
  alertBar.addEventListener('click', function () {
    if (!alertIds.length) { return; }
    var r = people[alertIds[alertIdx % alertIds.length]]; alertIdx++;
    if (r && !r.hidden) { userTouch(); flyTo(new THREE.Vector3(r.seat.x, 0, r.seat.z), host.classList.contains('o3-portrait') ? 2.6 : 2.4); }
  });
  function updateAlertBar(time) {
    if (Math.floor(time * 2) === alertBar.__t) { return; } alertBar.__t = Math.floor(time * 2);
    var ids = Object.keys(people).filter(function (k) { var r = people[k]; return r.alert && !r.hidden; });
    var nst = Object.keys(people).filter(function (k) { var r = people[k]; return r.stale && !r.alert && !r.hidden; }).length;
    staleShow = nst <= 3;
    var feedOld = feedNewest > 0 && (Date.now() - feedNewest) >= 1800000;
    var ageMin = feedNewest > 0 ? Math.floor((Date.now() - feedNewest) / 60000) : 0;
    var port = host.classList.contains('o3-portrait');
    var sst = window.__o3Stream, down = !!(sst && sst.down && Date.now() - sst.since > 10000);
    var key = ids.join(',') + '|' + nst + '|' + (port ? 'p' : 'd') + '|' + (feedOld ? ageMin : 'f') + '|' + (down ? 'x' : 'u');
    if (key !== alertKey) {
      alertKey = key; alertIds = ids; alertIdx = 0;
      if (!ids.length && nst <= 3 && !feedOld && !down) { alertBar.classList.remove('on'); alertBar.classList.remove('calm'); return; }
      alertBar.classList.toggle('calm', !ids.length);
      if (!ids.length) { alertBar.textContent = down ? 'الاتصال بالتيار واقف' + (feedOld ? ' وبيانات قديمة من ' + fmtAge(ageMin) : '') : (feedOld ? 'بيانات قديمة: آخر بيانات من ' + fmtAge(ageMin) : arN(nst, A_EMP) + ' في المشهد بدون تحديث من 30 دقيقة'); }
      else {
        var tail = nst ? ' وفيه ' + arN(nst, A_EMP) + ' بدون تحديث' : '';
        if (feedOld) { tail += ' وبيانات قديمة'; }
        if (down) { tail += ' والاتصال واقف'; }
        var nm = ids.slice(0, port ? 1 : 2).map(function (k) { return people[k].nameText || '؟'; }).join('، ');
        alertBar.textContent = '⚠ ' + ids.length + (ids.length === 1 ? ' محتاج تدخل' : ' محتاجين تدخل') + (tail && port ? '' : ': ' + nm + (ids.length > (port ? 1 : 2) ? '…' : '')) + tail;
      }
      alertBar.classList.add('on');
    }
  }
  function alertCam(r) {
    if (!firstFeedDone) { return; }
    setTimeout(function () {
      if (!r.alert || r.hidden || cineDepth !== 0) { return; }
      if (cineGo(new THREE.Vector3(r.seat.x, 0, r.seat.z), (host.classList.contains('o3-portrait') ? 2.6 : 2.4))) { cineEnd(4000); }
    }, 2000);
  }

  /* IDEA49. Stop the animation loop while the tab is hidden, restart it when visible. Low-power mode: low quality, about 30 frames a second. */
  var frameStopped = false, lowPow = false, lowSkip = 0;
  function setLowPower(on) {
    on = !!on; if (on === lowPow) { return; } lowPow = on;
    if (on) { Q.prevLevel = Q.level; Q.prevLocked = Q.locked; Q.level = 'low'; Q.locked = true; }
    else { Q.locked = !!Q.prevLocked; if (Q.prevLevel) { Q.level = Q.prevLevel; } }
    try { applyQuality(); } catch (e) { noteErr(e, 'lowpower'); }
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && frameStopped) { frameStopped = false; requestAnimationFrame(frame); } });
  function frame() {
    if (document.hidden) { frameStopped = true; return; }
    requestAnimationFrame(frame);
    if (lowPow && (lowSkip ^= 1)) { return; }
    qualityTick();
    var dt = Math.min(clock.getDelta(), 0.05), time = clock.elapsedTime;
    // camera easing
    if (cine) {
      var k = Math.min(1, (performance.now() - cine.t0) / cine.dur), sm = smooth(k);
      target.copy(cine.fT).lerp(cine.tT, sm); zoom = cine.fZ + (cine.tZ - cine.fZ) * sm;
      if (k >= 1) { cine = null; }
    } else {
      target.lerp(desiredTarget, 0.08);
      zoom += (desiredZoom - zoom) * Math.min(1, dt * 7);
    }
    if (camMode !== 'free' && !cine && ptCount() === 0) {
      var ct = clock.elapsedTime;
      if (camMode === 'orbit') {
        azUT += dt * 0.28; elUT = 0.5; desiredZoom = 1.15; desiredTarget.set(12.5, 0, 8);
      } else if (camMode === 'fly') {
        desiredTarget.set(12 + 10.5 * Math.sin(ct * 0.11), 0, 8 + 9 * Math.sin(ct * 0.07 + 1.2));
        desiredZoom = 1.3; elUT = 0.3; azUT = 0.55 * Math.sin(ct * 0.09);
      } else if (camMode === 'follow') {
        if (ct - followT > 9 || !followId || !people[followId]) {
          var run = Object.keys(people).filter(function (k) { return people[k].state === 'running' && k !== followId; });
          if (!run.length) { run = Object.keys(people).filter(function (k) { return people[k].state === 'running'; }); }
          if (run.length) { followId = run[Math.floor(Math.random() * run.length)]; followT = ct; }
        }
        var fp = people[followId];
        if (fp) { var pp = fp.away ? fp.person.group.position : fp.seat; desiredTarget.set(pp.x, 0, pp.z); desiredZoom = 2.6; elUT = 0.4; azUT += (0.9 - azUT) * dt * 0.3; }
      }
    }
    mgrWalls.forEach(function (w) { var v = (camDir.x * w.nx + camDir.z * w.nz) > 0.12 ? 0.04 : 0.17; w.m.opacity += (v - w.m.opacity) * Math.min(1, dt * 6); w.m.depthWrite = false; });
    azU += (azUT - azU) * Math.min(1, dt * 9); elU += (elUT - elU) * Math.min(1, dt * 9);
    // slow orbit when idle in the wide view
    var idle = !cine && !cineHome && ptCount() === 0 && performance.now() - lastTouch > 20000 && zoom < 2.2;
    var azT = idle ? Math.sin(clock.elapsedTime * 0.07) * 0.4 : 0;
    az += (azT - az) * (idle ? 0.012 : 0.05);
    placeCamera();
    var portrait = (canvasWrap.clientWidth || 1) / (canvasWrap.clientHeight || 1) < 0.85;
    var showRole = zoom > (portrait ? 3.4 : 2.4);
    var showNames = zoom > (portrait ? 2.6 : 1.7);
    if (host.classList.contains('o3-portrait') !== portrait) { host.classList.toggle('o3-portrait', portrait); }
    var zRects = [];
    (function () { /* keep labels clear of the floor menu, camera buttons and clock */
      var cw = canvasWrap.getBoundingClientRect();
      ['.o3-floors', '.o3-floors-toggle', '.o3-cams', '.o3-clock', '.o3-temp', '.o3-fs-btn'].forEach(function (sel) {
        var e = host.querySelector(sel); if (!e || e.hidden) { return; }
        var cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') { return; }
        var r = e.getBoundingClientRect(); if (!r.width) { return; }
        zRects.push({ x: r.left - cw.left + r.width / 2, y: r.top - cw.top + r.height / 2, w: r.width / 2 + 4, h: r.height / 2 + 4 });
      });
    })();
    var SHORT = { 'غرفة الاجتماعات': 'الاجتماعات', 'مكتب المالك': 'المالك', 'مكتب المديرة': 'المديرة' };
    refreshAvoid(); placed.length = 0;
    var zItems = [];
    Object.keys(zoneInfo).forEach(function (zid) {
      var zi = zoneInfo[zid]; if (!zi.el) { return; }
      if (zi.full === undefined) { zi.full = zi.el.textContent; }
      var want = (portrait && SHORT[zi.full]) ? SHORT[zi.full] : zi.full;
      if (zi.el.textContent !== want) { zi.el.textContent = want; }
      project({ x: zi.cx, z: zi.cz - zi.d / 2 + 0.6 }, 0.6 + floorOff(zid), pt);
      zItems.push({ zi: zi, zid: zid, px: pt.x, py: pt.y, vis: pt.vis });
    });
    zItems.sort(function (a, b) { return a.py - b.py; });
    var zWc = canvasWrap.clientWidth || 0;
    zItems.forEach(function (it) {
      var zi = it.zi;
      var zhw = (zi.el.offsetWidth || 0) / 2 + 14, zx = zWc > zhw * 2 ? Math.min(zWc - zhw - (it.py < 130 ? 58 : 0), Math.max(zhw, it.px)) : it.px;
      var zhh = (zi.el.offsetHeight || 24) / 2 + 3, zy = it.py;
      var zH = canvasWrap.clientHeight || 400; zy = Math.min(zH - zhh - 8, Math.max(zhh + 8, zy));
      for (var pass = 0; pass < 10; pass++) {
        var hit = false;
        for (var zr = 0; zr < zRects.length; zr++) { var q = zRects[zr]; if (Math.abs(zx - q.x) < zhw + q.w && Math.abs(zy - q.y) < zhh + q.h) { zy = q.y + q.h + zhh + 1; hit = true; } }
        if (!hit) { break; }
      }
      var show = !showNames && it.vis && !zi.hidden && !buildOn;
      if (show) { zRects.push({ x: zx, y: zy, w: zhw, h: zhh }); }
      zi.el.style.display = show ? '' : 'none';
      if (show && !placeEl(zi.el, zx, zy, 'c', true)) { show = false; }
      zi.rx = it.px; zi.ry = it.py; zi.rw = zi.el.offsetWidth || 90; zi.rh = zi.el.offsetHeight || 22; zi.rv = show;
    });
    Object.keys(people).forEach(function (id) {
      var r = people[id], pa = r.person.parts;
      if (!r.away) {
        var tt = time + r.time;
        if (r.state === 'running' && !r.stale) {
          pa.armL.rotation.x = -0.95 + Math.sin(tt * 9) * 0.18; pa.armR.rotation.x = -0.95 + Math.sin(tt * 9 + 1.6) * 0.18;
          pa.head.rotation.x = Math.sin(tt * 1.6) * 0.05;
        } else if (r.state === 'waiting') {
          pa.armL.rotation.x = -0.5; pa.armR.rotation.x = -0.5;
          pa.head.rotation.y = Math.sin(tt * 0.8) * 0.35; pa.head.rotation.x = 0;
        } else if (r.state === 'done') {
          pa.head.rotation.x = Math.max(0, Math.sin(tt * 1.4)) * 0.18; pa.head.rotation.y = 0;
        } else if (r.state === 'blocked') {
          pa.head.rotation.z = Math.sin(tt * 3) * 0.12;
        }
        r.ring.material.opacity = r.state === 'running' ? 0.55 + Math.sin(tt * 4) * 0.35 : 0.9;
      } else {
        r.ring.material.opacity = 0.25;
      }
      var feedFresh = feedNewest > 0 && (Date.now() - feedNewest) < 1800000;
      var stale = feedFresh && r.state === 'running' && !r.away && (Date.now() - r.last) > 1800000;
      var al = !r.away && r.state === 'blocked';
      r.stale = stale;
      if (al && !r.alert) { r.alert = true; r.alertAt = performance.now(); alertCam(r); }
      if (!al && r.alert) { r.alert = false; }
      r.beam.visible = al && !r.hidden;
      if (al) {
        var pu = 0.5 + 0.5 * Math.sin(time * 5);
        r.beam.material.opacity = 0.35 + 0.5 * pu;
        r.ring.material.color.setHex(0xef4444); r.ring.material.opacity = 0.5 + 0.5 * pu; r.ring.scale.setScalar(1 + 0.18 * pu);
      } else { r.ring.scale.setScalar(1); }
      if (srch.on) {
        if (!r.match && r.state !== 'blocked') { r.ring.material.opacity *= 0.25; }  /* Rule 92: alerts are never dimmed */
        if (r.hl) { r.hl.visible = !!r.match && !r.hidden; if (r.hl.visible) { var hp = 0.5 + 0.5 * Math.sin(time * 4); r.hl.material.opacity = 0.6 + 0.4 * hp; r.hl.scale.setScalar(1 + 0.1 * hp); } }
      } else if (r.hl && r.hl.visible) { r.hl.visible = false; }
      var mins = Math.max(30, Math.floor((Date.now() - r.last) / 60000)); var wantTxt = al ? 'محتاج تدخل' : 'آخر تحديث من ' + fmtAge(mins); if (r.label.__a.__txt !== wantTxt) { r.label.__a.__txt = wantTxt; r.label.__a.textContent = wantTxt; }  r.label.__a.classList.toggle('is-stale', !al);
      if (ambStamp !== time) { ambStamp = time; ambientLife(time); }
      updateChar(r, dt, tt);
      if (r.received) { r.desk.group.position.y = Math.abs(Math.sin(time * 8)) * 0.05; } else { r.desk.group.position.y = 0; }
      // label
      var headPos = r.away ? r.person.group.position : r.seat;
      var fo = floorOff(r.dept); if (fo) { headPos = new THREE.Vector3(headPos.x, headPos.y + fo, headPos.z); }
      project(headPos, 3.0 + fo, pt);
      var lb = r.label;
      lb.style.display = (pt.vis && !r.hidden && (showNames || r.away)) ? '' : 'none';
      if (lb.style.display !== 'none') { placeEl(lb, pt.x, pt.y, 'b'); }
      lb.classList.toggle('show-role', showRole);
      lb.classList.toggle('is-away', !!r.away);
      var sb = lb.__s;
      var showSt = pt.vis && !r.hidden && !r.away && (r.state === 'running' || r.state === 'blocked' || showNames);
      if (showSt && !showNames) {
        var bx = pt.x, by = pt.y - 4 - 6;
        for (var zk in zoneInfo) { var zz = zoneInfo[zk];
          if (zz.rv && Math.abs(bx - zz.rx) < zz.rw / 2 + 16 && Math.abs(by - zz.ry) < zz.rh / 2 + 10) { showSt = false; break; } }
      }
      sb.style.display = showSt ? 'flex' : 'none';
      if (showSt) {
        sb.classList.toggle('full', showNames);
        var lift = showNames ? (showRole ? 36 : 24) : 4;
        placeEl(sb, pt.x, pt.y - lift, 'b');
      }
      var ab = lb.__a, showAl = (al || (stale && staleShow)) && pt.vis && !r.hidden;
      ab.style.display = showAl ? 'block' : 'none';
      if (showAl) { var okAl = false, offs = [30, 54, 8, 78]; for (var oi = 0; oi < offs.length && !okAl; oi++) { ab.style.display = 'block'; okAl = placeEl(ab, pt.x, pt.y + offs[oi], 'b'); } if (!okAl) { ab.style.display = 'none'; } }
    });
    if (bubbleFor) {
      project(bubbleFor.person.group.position, 2.45, pt);
      if (walkRing) { walkRing.visible = !!(walkFor && walkFor.away); if (walkFor) { walkRing.position.set(walkFor.person.group.position.x, 0.06, walkFor.person.group.position.z); walkRing.rotation.z += dt * 2; } }
      bubbleEl.style.display = ''; if (!bubbleEl.hidden) { placeEl(bubbleEl, pt.x, pt.y, 'b'); }
    }
    updateAlertBar(time);
    stepEnvelopes();
    renderFinal();
  }

  window.addEventListener('resize', resize);
  if (typeof ResizeObserver !== 'undefined') { new ResizeObserver(resize).observe(canvasWrap); }
  resize();
  if (window.WSPower && window.WSPower.low) { setLowPower(true); }
  frame();

  function safeUpdate(feed) {
    try { update(feed); } catch (e) { noteErr(e, 'update'); }
    if (Object.keys(people).length < 5) { failScene(); }
  }
  function failScene() {
    host.classList.remove('o3-active'); document.documentElement.classList.remove('o3-on');
    host.classList.add('o3-failed');
    var lv = document.getElementById('listView'); if (lv) { lv.open = true; }
    if (hint) { hint.hidden = false; hint.textContent = 'المشهد ثلاثي الأبعاد مش شغال على جهازك، عرضنا القائمة بدله.' + (window.__o3err ? ' (' + window.__o3err.slice(0, 90) + ')' : ''); }
    window.Office3D.ready = false;
  }
  setTimeout(function () {
    if (!gotFeed) {
      fetch('feed.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (f) { safeUpdate(f); }).catch(function () { failScene(); });
    }
  }, 3500);
  // ---------- achievements board on the back wall ----------
  var boardCanvas = document.createElement('canvas'); boardCanvas.width = 1480; boardCanvas.height = 720;
  var boardTex = new THREE.CanvasTexture(boardCanvas);
  if (THREE.SRGBColorSpace) { boardTex.colorSpace = THREE.SRGBColorSpace; }
  var boardMesh = new THREE.Mesh(new THREE.PlaneGeometry(9.3, 4.52), new THREE.MeshBasicMaterial({ map: boardTex }));
  boardMesh.position.set(5.3, 2.6, -7.04); scene.add(boardMesh);
  var boardFrame = box(9.6, 4.8, 0.1, 0x2b2f38); boardFrame.position.set(5.3, 2.6, -7.1); scene.add(boardFrame);
  var boardSig = '';
  function dubaiDay(d) { try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dubai' }).format(d); } catch (e) { return d.toDateString(); } }
  function toArNum(n) { try { return new Intl.NumberFormat('ar-EG').format(n); } catch (e) { return String(n); } }
  function updateBoard(feed) {
    var today = dubaiDay(new Date());
    var staff = Array.isArray(feed.staff) ? feed.staff : [];
    var doneToday = 0;
    staff.forEach(function (st) {
      if (stateKey(st.state) === 'done') { var d = st.time ? new Date(st.time) : null; if (d && !isNaN(d) && dubaiDay(d) === today) { doneToday++; } }
    });
    var hs = (Array.isArray(feed.handoffs) ? feed.handoffs : []).filter(function (h) { var d = h && h.time ? new Date(h.time) : null; return d && !isNaN(d); });
    hs.sort(function (a, b) { return new Date(b.time) - new Date(a.time); });
    var hsToday = hs.filter(function (h) { return dubaiDay(new Date(h.time)) === today; });
    var cnt = {}, best = null;
    hsToday.forEach(function (h) { [String(h.from), String(h.to)].forEach(function (id) { cnt[id] = (cnt[id] || 0) + 1; }); });
    Object.keys(cnt).forEach(function (id) { if (people[id] && (!best || cnt[id] > cnt[best])) { best = id; } });
    var busiest = null;
    if (best) { busiest = { name: people[best].nameText, role: people[best].roleText, note: toArNum(cnt[best]) + ' تسليمات النهاردة' }; }
    else {
      var run = staff.filter(function (st) { return stateKey(st.state) === 'running' && st.time; });
      run.sort(function (a, b) { return new Date(b.time) - new Date(a.time); });
      if (run[0]) { busiest = { name: String(run[0].name || ''), role: String(run[0].title || ''), note: 'شغال دلوقتي' }; }
    }
    var last3 = hs.slice(0, 3).map(function (h) {
      var a = people[String(h.from)], b = people[String(h.to)];
      return (a ? a.nameText : '؟') + '  ←  ' + (b ? b.nameText : '؟') + (h.label ? '  ·  ' + String(h.label).slice(0, 22) : '');
    });
    var sig = [doneToday, hsToday.length, busiest ? busiest.name + busiest.note : '', last3.join('|'), today].join('#');
    if (sig === boardSig) { return; }
    boardSig = sig;
    drawBoard(doneToday, hsToday.length, busiest, last3);
  }
  function drawBoard(done, hsN, busiest, last3) {
    var c = boardCanvas.getContext('2d'), W = 1480, H = 720;
    c.clearRect(0, 0, W, H);
    var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1f2a3a'); g.addColorStop(1, '#141b27');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#f4511e'; c.lineWidth = 8; c.strokeRect(8, 8, W - 16, H - 16);
    c.direction = 'rtl'; c.textAlign = 'right'; c.textBaseline = 'alphabetic';
    var F = 'system-ui, "Segoe UI", Tahoma, Arial, sans-serif';
    c.fillStyle = '#ffd98a'; c.font = '800 54px ' + F; c.fillText('🏆 لوحة الإنجازات', W - 50, 90);
    c.fillStyle = '#4ade80'; c.beginPath(); c.arc(60, 68, 10, 0, 7); c.fill();
    c.textAlign = 'left'; c.direction = 'ltr'; c.fillStyle = '#8fa0b5'; c.font = '700 26px ' + F; c.fillText('LIVE', 82, 77);
    c.textAlign = 'right'; c.direction = 'rtl';
    function card(x, w, title) { c.fillStyle = 'rgba(255,255,255,0.07)'; c.beginPath(); if (c.roundRect) { c.roundRect(x, 125, w, 555, 22); } else { c.rect(x, 125, w, 555); } c.fill(); c.fillStyle = '#9fb3c8'; c.font = '700 32px ' + F; c.fillText(title, x + w - 26, 175); }
    // right card: done today
    card(790, 650, 'مهام خلصت النهاردة');
    c.fillStyle = '#4ade80'; c.font = '900 210px ' + F; c.textAlign = 'center'; c.fillText(toArNum(done), 1115, 400);
    c.fillStyle = '#cfe0f2'; c.font = '700 34px ' + F; c.fillText('تسليمات النهاردة: ' + toArNum(hsN), 1115, 480);
    c.textAlign = 'right';
    c.fillStyle = '#9fb3c8'; c.font = '700 30px ' + F; c.fillText('أنشط موظف', 1414, 560);
    c.fillStyle = '#ffd98a'; c.font = '800 44px ' + F; c.fillText(busiest ? busiest.name : '—', 1414, 618);
    c.fillStyle = '#cfe0f2'; c.font = '600 28px ' + F; c.fillText(busiest ? (busiest.role + ' · ' + busiest.note) : 'لسه محدش اتحرك', 1414, 660);
    // left card: last 3 handoffs
    card(40, 720, 'آخر 3 تسليمات');
    c.font = '700 34px ' + F;
    if (!last3.length) { c.fillStyle = '#7d8da1'; c.fillText('مفيش تسليمات لسه', 720, 300); }
    last3.forEach(function (t, i) {
      var y = 250 + i * 130;
      c.fillStyle = 'rgba(58,160,255,0.16)'; c.fillRect(70, y - 52, 660, 100);
      c.fillStyle = '#58b0ff'; c.font = '900 40px ' + F; c.fillText(toArNum(i + 1), 712, y + 10);
      c.fillStyle = '#ffffff'; c.font = '700 33px ' + F; c.fillText(t, 650, y + 10);
    });
    boardTex.needsUpdate = true;
  }
  drawBoard(0, 0, null, []);

  // ---------- optional ambient office sound (synthesized in the browser, no audio files) ----------
  var ambient = { ctx: null, on: false, nodes: null, timer: 0 };
  function startAmbient() {
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) { return false; }
    if (!ambient.ctx) { ambient.ctx = new AC(); }
    var ctx = ambient.ctx; if (ctx.state === 'suspended') { ctx.resume(); }
    var len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0), last = 0;
    for (var i = 0; i < len; i++) { var w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    var src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
    var gn = ctx.createGain(); gn.gain.value = 0.0; gn.gain.linearRampToValueAtTime(0.022, ctx.currentTime + 3);
    src.connect(lp); lp.connect(gn); gn.connect(ctx.destination); src.start();
    ambient.nodes = { src: src, gn: gn };
    var nb = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.05), ctx.sampleRate), nd = nb.getChannelData(0);
    for (var j = 0; j < nd.length; j++) { nd[j] = (Math.random() * 2 - 1) * Math.exp(-j / (nd.length * 0.18)); }
    (function click() {
      if (!ambient.on) { return; }
      var s2 = ctx.createBufferSource(); s2.buffer = nb; var hp = ctx.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 1400 + Math.random() * 900; hp.Q.value = 1.2;
      var g2 = ctx.createGain(); g2.gain.value = 0.006 + Math.random() * 0.008; s2.connect(hp); hp.connect(g2); g2.connect(ctx.destination); s2.start();
      ambient.timer = setTimeout(click, 500 + Math.random() * 2200);
    })();
    return true;
  }
  function stopAmbient() {
    clearTimeout(ambient.timer);
    if (ambient.nodes) { var n = ambient.nodes; ambient.nodes = null; try { n.gn.gain.linearRampToValueAtTime(0, ambient.ctx.currentTime + 0.4); setTimeout(function () { try { n.src.stop(); } catch (e) { /* ok */ } }, 500); } catch (e) { /* ok */ } }
  }
  var soundBtn = document.createElement('button'); soundBtn.type = 'button'; soundBtn.className = 'o3-sound'; soundBtn.textContent = '🔇'; soundBtn.setAttribute('aria-label', 'صوت المكتب');
  soundBtn.addEventListener('click', function () {
    if (!ambient.on) { ambient.on = true; if (startAmbient()) { soundBtn.textContent = '🔊'; soundBtn.classList.add('on'); } else { ambient.on = false; } }
    else { ambient.on = false; stopAmbient(); soundBtn.textContent = '🔇'; soundBtn.classList.remove('on'); }
  });
  (host.querySelector('.o3-stage') || host).appendChild(soundBtn);


  // ---------- CC0 characters (Quaternius, Ultimate Animated Character Pack) ----------
  var CHAR_KEYS = ['businessman', 'woman', 'man', 'scientist', 'doctor', 'nurse', 'teen', 'athlete'];
  var FEMALE = ' سلمى ليلى دعاء آية دينا هالة نهى رشا مروة شهد هدى سلوى ياسمين سمر جيهان منى رنا هبة كوثر إيمان سارة لبنى نيرة ريم ';
  var charTpl = {}, charLoader = null, CHAR_SCALE = 0.62;
  var CHAR_SIT = { y: -0.02, z: 0.0 };
  function loadScriptTag(src, ok, bad) {
    var sc = document.createElement('script'); sc.src = src; sc.async = true;
    sc.onload = ok; sc.onerror = function () { if (bad) { bad(); } };
    document.head.appendChild(sc);
  }
  function loadParts(key, n, ok, bad) {
    if (n >= ({businessman: 5, woman: 5, man: 5, scientist: 4, doctor: 5, nurse: 6, teen: 3, athlete: 3}[key])) { ok(); return; }
    loadScriptTag('o3g_' + key + '_' + n + '.js?v=6', function () { loadParts(key, n + 1, ok, bad); }, bad);
  }
  function charKeyFor(id) {
    var rec = people[id], nm = rec && rec.nameText ? rec.nameText.trim() : '';
    var fem = id === 'mgr' || (nm && FEMALE.indexOf(' ' + nm + ' ') >= 0);
    var hh = hashStr(id + 'c');
    if (!nm && id !== 'mgr') { return CHAR_KEYS[hh % 8]; }
    var FP = ['woman','scientist','nurse','athlete','woman'], MP = ['man','businessman','doctor','teen','man'];
    return fem ? (id === 'mgr' ? 'woman' : FP[hh % 5]) : MP[hh % 5];
  }
  function initCharacters() {
    if (window.__o3NoChars) { return; }
    loadScriptTag('o3loaders.js?v=1', function () {
      var L = window.O3Loaders; if (!L) { return; }
      charLoader = new L.GLTFLoader(); charLoader.setMeshoptDecoder(L.MeshoptDecoder);
      var i = 0;
      (function next() {
        if (i >= CHAR_KEYS.length) { return; }
        var key = CHAR_KEYS[i++];
        loadParts(key, 0, function () {
          try {
            var b64 = (window.O3Models || {})[key]; if (!b64) { next(); return; }
            var bin = atob(b64), u = new Uint8Array(bin.length);
            for (var k = 0; k < bin.length; k++) { u[k] = bin.charCodeAt(k); }
            delete window.O3Models[key];
            charLoader.parse(u.buffer, '', function (gltf) {
              var bb = new THREE.Box3().setFromObject(gltf.scene); charTpl[key] = { scene: gltf.scene, clips: gltf.animations, h: bb.max.y - bb.min.y, minY: bb.min.y };
              Object.keys(people).forEach(function (pid) { upgradePerson(people[pid]); });
              next();
            }, function (e) { noteErr(e, 'glb ' + key); next(); });
          } catch (e) { noteErr(e, 'char ' + key); next(); }
        }, next);
      })();
    });
  }
  var G_H = 1.7;
  function upgradePerson(rec) {
    if (rec.char) { return; }
    var key = charKeyFor(rec.id), tpl = charTpl[key]; if (!tpl) { return; }
    var L = window.O3Loaders, inst = L.SkeletonUtils.clone(tpl.scene);
    inst.traverse(function (o) { if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; o.receiveShadow = false; } });
    var h = hashStr(rec.id), wrap = new THREE.Group(); wrap.add(inst);
    if (!tpl.hh) { inst.updateMatrixWorld(true); var tb = {}; inst.traverse(function (o) { if (o.isBone) { tb[o.name] = o; } }); var vh = new THREE.Vector3(), vt = new THREE.Vector3(), vt2 = new THREE.Vector3(); if (tb.Head && tb.LeftToeBase) { tb.Head.getWorldPosition(vh); tb.LeftToeBase.getWorldPosition(vt); (tb.RightToeBase || tb.LeftToeBase).getWorldPosition(vt2); var ty = Math.min(vt.y, vt2.y); tpl.hh = (vh.y - ty) * 1.12; tpl.my = ty - (vh.y - ty) * 0.02; } else { tpl.hh = tpl.h; tpl.my = tpl.minY; } }
    var sc = G_H / tpl.hh * (0.93 + (h % 15) * 0.01), wd = 0.95 + (hashStr(rec.id + 'w') % 12) * 0.01; inst.scale.set(sc * wd, sc, sc * wd);
    /* variety: every person gets their own copy of the textured material with a small tint, so the same model does not look the same */
    try { var tn = hashStr(rec.id + 't'), tk = [[1, 1, 1], [1.12, 1.0, 0.92], [0.92, 1.02, 1.12], [1.06, 1.1, 0.9], [0.9, 0.92, 1.0], [1.1, 0.94, 1.1], [1.0, 1.08, 1.08]][tn % 7], lm = 0.88 + ((tn >> 3) % 6) * 0.04; inst.traverse(function (o) { if (o.isMesh && o.material && o.material.color) { o.material = o.material.clone(); o.material.color.setRGB(Math.min(1.2, tk[0] * lm), Math.min(1.2, tk[1] * lm), Math.min(1.2, tk[2] * lm)); } }); } catch (e) { /* keep the original look */ }
    var bones = {}; inst.traverse(function (o) { if (o.isBone) { bones[o.name] = o; o.userData.bp = o.position.clone(); o.userData.br = o.rotation.clone(); } });
    var g = rec.person.group;
    g.children.forEach(function (c) { c.visible = false; });
    g.add(wrap); g.visible = true;
    var mixer = new THREE.AnimationMixer(inst), acts = {};
    tpl.clips.forEach(function (cl) { acts[cl.name] = mixer.clipAction(cl); });
    rec.char = wrap; rec.inst = inst; rec.bones = bones; rec.mixer = mixer; rec.acts = acts; rec.cMode = ''; rec.lastPos = g.position.clone();
    rec.gh = tpl.hh * sc; rec.minY = tpl.my * sc;
    setCharMode(rec, 'sit', true);
  }
  function resetBones(r) { Object.keys(r.bones).forEach(function (k) { var b = r.bones[k]; b.position.copy(b.userData.bp); b.rotation.copy(b.userData.br); }); }
  var WX = new THREE.Vector3(1, 0, 0), WZ = new THREE.Vector3(0, 0, 1);
  function wrot(r, bone, ax, ang) {
    if (!bone || !bone.parent) { return; }
    r.person.group.updateMatrixWorld(true);
    var pq = new THREE.Quaternion(); bone.parent.getWorldQuaternion(pq);
    var qw = new THREE.Quaternion().setFromAxisAngle(ax, ang);
    bone.quaternion.copy(pq.clone().invert().multiply(qw).multiply(pq).multiply(bone.quaternion));
  }
  function seatPose(r) {
    resetBones(r); var b = r.bones; if (!b.Hips) { return; }
    ['Left', 'Right'].forEach(function (sd, i) {
      var sg = i === 0 ? 1 : -1;
      wrot(r, b[sd + 'UpLeg'], WX, -1.5); wrot(r, b[sd + 'Leg'], WX, 1.5); wrot(r, b[sd + 'Foot'], WX, -0.1);
      wrot(r, b[sd + 'Arm'], WZ, sg * -0.3); wrot(r, b[sd + "Arm"], WX, -0.5); wrot(r, b[sd + "ForeArm"], WX, -1.15);
    });
    wrot(r, b.Spine, WX, -0.08);
  }
  function setCharMode(r, mode, instant) {
    if (r.cMode === mode || !r.acts) { return; }
    var walking = mode === 'walk' || mode === 'walkc';
    r.mixer.stopAllAction();
    if (walking && r.acts.walk) { resetBones(r); r.acts.walk.reset().fadeIn(instant ? 0 : 0.2).play(); r.char.position.set(0, -r.minY, 0); }
    else if (mode === 'sit') { seatPose(r); r.sitQ = {}; ['RightArm', 'RightForeArm'].forEach(function (n) { if (r.bones[n]) { r.sitQ[n] = r.bones[n].quaternion.clone(); } }); r.char.position.set(0, 0, 0); r.person.group.updateMatrixWorld(true); if (r.bones.Hips) { var hw = new THREE.Vector3(), gw = new THREE.Vector3(); r.bones.Hips.getWorldPosition(hw); r.person.group.getWorldPosition(gw); r.char.position.set(-(hw.x - gw.x), 0.67 - (hw.y - gw.y), -(hw.z - gw.z) + CHAR_SIT.z); } r.sitBase = true; }
    else { resetBones(r); r.char.position.set(0, -r.minY, 0); }
    r.cMode = mode;
  }
  function updateChar(r, dt, tt) {
    if (!r.char) { return; }
    var g = r.person.group;
    var moved = g.position.distanceToSquared(r.lastPos) > 1e-6; r.lastPos.copy(g.position);
    var mode = r.away ? (moved ? (r.carry ? 'walkc' : 'walk') : 'idle') : 'sit';
    setCharMode(r, mode);
    if (mode === 'walk' || mode === 'walkc') { r.mixer.update(dt); r.char.rotation.y = 0; return; }
    if (mode === 'sit') {
      var b = r.bones, run = r.state === 'running';
      ['Left', 'Right'].forEach(function (sd, i) {
        var fa = b[sd + 'ForeArm']; if (!fa) { return; }
      });
      if (r.sitQ) { for (var qn in r.sitQ) { b[qn].quaternion.copy(r.sitQ[qn]); } }
      if (b.Head) { b.Head.rotation.x = b.Head.userData.br.x; }
      if (b.Head) { b.Head.rotation.y = r.state === 'waiting' ? Math.sin(tt * 0.8) * 0.3 : (run ? Math.sin(tt * 1.1) * 0.06 : 0); }
      if (b.Spine) { b.Spine.rotation.x = 0.08 + Math.sin(tt * 1.6 + (r.fidPh || 0)) * 0.012; }
      // idle fidget every 8-20s: look around, nod, sip, lean back
      var now = performance.now() / 1000;
      if (!r.fidNext) { r.fidNext = now + 4 + Math.random() * 14; r.fidPh = Math.random() * 6; }
      if (now > r.fidNext && !r.fid) { r.fid = { k: ['look', 'nod', 'sip', 'lean'][Math.floor(Math.random() * 4)], t0: now, d: 1.8 + Math.random() * 0.8, s: Math.random() < 0.5 ? 1 : -1 }; }
      if (r.fid) {
        var pr = (now - r.fid.t0) / r.fid.d;
        if (pr >= 1) { r.fid = null; r.fidNext = now + 8 + Math.random() * 12; }
        else {
          var e = Math.sin(pr * Math.PI), k = r.fid.k;
          if (k === 'look' && b.Head) { b.Head.rotation.y += r.fid.s * 0.55 * e; }
          else if (k === 'nod' && b.Head) { b.Head.rotation.x += Math.sin(pr * Math.PI * 4) * 0.12 * e; }
          else if (k === 'sip' && b.RightForeArm) { wrot(r, b.RightForeArm, WX, -0.9 * e); if (b.RightArm) { wrot(r, b.RightArm, WX, -0.3 * e); } if (b.Head) { b.Head.rotation.x -= 0.1 * e; } }
          else if (k === 'lean' && b.Spine) { b.Spine.rotation.x -= 0.14 * e; if (b.Head) { b.Head.rotation.x -= 0.05 * e; } }
        }
      }
    }
  }

  var shadowCount = -1;
  function applyShadows() {
    var n = Object.keys(people).length; if (n === shadowCount) { return; } shadowCount = n;
    scene.traverse(function (o) {
      if (!o.isMesh || !o.material) { return; }
      if (o.material.isMeshBasicMaterial) { return; }
      var g = o.geometry && o.geometry.type;
      if (g === 'PlaneGeometry') { return; }
      o.castShadow = true; o.receiveShadow = true;
    });
    floor.castShadow = false; carpet.castShadow = false; carpet.receiveShadow = true; floor.receiveShadow = true;
  }
  var viewBtn = document.createElement('button'); viewBtn.type = 'button'; viewBtn.className = 'o3-sound o3-view'; viewBtn.style.display = 'none'; viewBtn.textContent = '🎥'; viewBtn.setAttribute('aria-label', 'تبديل زاوية الكاميرا');
  function syncViewBtn() { viewBtn.classList.toggle('on', perspMode); }
  viewBtn.addEventListener('click', function () {
    perspMode = !perspMode; try { localStorage.setItem('o3-persp', perspMode ? '1' : '0'); } catch (e) { /* ok */ }
    syncViewBtn();
  });
  var camBar = document.createElement('div'); camBar.className = 'o3-cams';
  function setCamMode(m) {
    camMode = m;
    Object.keys(camBtns).forEach(function (k) { camBtns[k].classList.toggle('on', k === m); });
    if (m !== 'free') { cine = null; cineHome = null; cineDepth = 0; clearTimeout(cineTimer); followT = -99; if (m === 'orbit') { elUT = 0.5; } }
  }
  [['free', 'حرّ'], ['fly', 'طيران'], ['orbit', 'دوران'], ['follow', 'متابعة']].forEach(function (p) {
    var b = document.createElement('button'); b.type = 'button'; b.textContent = p[1]; b.addEventListener('click', function () { userTouch(); setCamMode(p[0]); });
    camBtns[p[0]] = b; camBar.appendChild(b);
  });
  var fsBtn = document.createElement('button'); fsBtn.type = 'button'; fsBtn.className = 'o3-fs-btn'; fsBtn.textContent = 'ملء الشاشة'; fsBtn.setAttribute('aria-label', 'ملء الشاشة');
  function isFs() { return document.documentElement.classList.contains('o3-fs'); }
  function setFs(on) {
    var de = document.documentElement;
    de.classList.toggle('o3-fs', on); fsBtn.textContent = on ? 'خروج' : 'ملء الشاشة';
    try {
      if (on) { var rq = de.requestFullscreen || de.webkitRequestFullscreen; if (rq && !document.fullscreenElement && !document.webkitFullscreenElement) { var pr = rq.call(de); if (pr && pr.catch) { pr.catch(function () { /* ok */ }); } } }
      else { var ex = document.exitFullscreen || document.webkitExitFullscreen; if ((document.fullscreenElement || document.webkitFullscreenElement) && ex) { var p2 = ex.call(document); if (p2 && p2.catch) { p2.catch(function () { /* ok */ }); } } }
    } catch (e) { /* ok */ }
    window.scrollTo(0, 0);
    setTimeout(function () { window.dispatchEvent(new Event('resize')); resize(); }, 120);
  }
  fsBtn.addEventListener('click', function () { setFs(!isFs()); });
  document.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement && isFs()) { setFs(false); } });
  (host.querySelector('.o3-stage') || host).appendChild(fsBtn);
  var floorBar = document.createElement('div'); floorBar.className = 'o3-floors';
  [[0, 'كل الأدوار'], [1, 'الدور 1'], [2, 'الدور 2'], [3, 'الدور 3'], [4, 'مكتب المديرة'], [5, 'المبنى الزجاجي']].forEach(function (p) {
    var b = document.createElement('button'); b.type = 'button'; b.textContent = p[1];
    b.title = p[0] === 5 ? 'كل الأدوار فوق بعض في مبنى زجاجي' : p[0] === 4 ? 'مكتب المديرة لوحدها، معزول عن الموظفين' : p[0] === 1 ? 'الترند، الفيديو' : p[0] === 2 ? 'المحتوى، جيسيكا' : p[0] === 3 ? 'السيو، الأدوات، الإيميل، المراجعة' : 'كل الأقسام';
    b.addEventListener('click', function () { userTouch(); setCamMode('free'); setFloor(p[0]); floorCap.textContent = p[0] ? b.title : ''; });
    floorBtns[p[0]] = b; floorBar.appendChild(b);
  });
  // ---------- live roster panel ----------
  var rosterBtn = document.createElement('button'); rosterBtn.type = 'button'; rosterBtn.className = 'o3-sound'; rosterBtn.textContent = '👥'; rosterBtn.setAttribute('aria-label', 'مين شغال دلوقتي'); rosterBtn.style.cssText = 'position:absolute;top:60px;left:12px;z-index:6;';
  var rosterPanel = document.createElement('div'); rosterPanel.style.cssText = 'position:absolute;top:100px;left:12px;z-index:7;width:230px;max-height:55%;overflow:auto;background:rgba(14,20,34,.92);color:#fff;border-radius:12px;padding:8px;font-size:12px;direction:rtl;display:none;box-shadow:0 6px 24px rgba(0,0,0,.4)';
  var STAT = { running: ['شغال', '#3aa0ff'], waiting: ['مستني', '#f6c453'], done: ['خلّص', '#4ade80'], blocked: ['واقف', '#f87171'], unknown: ['مش شغال', '#9aa0aa'] };
  function renderRoster() {
    var ids = Object.keys(people).filter(function (i) { return people[i].nameText; });
    var cnt = { running: 0, waiting: 0, done: 0, blocked: 0, unknown: 0 };
    var rows = ids.map(function (i) { var r = people[i], st = STAT[r.state] ? r.state : 'unknown'; cnt[st]++; return { st: st, n: r.nameText, role: r.roleText || '' }; });
    var ord = { running: 0, waiting: 1, blocked: 2, done: 3, unknown: 4 };
    rows.sort(function (a, b) { return ord[a.st] - ord[b.st]; });
    var h = '<div style="font-weight:700;margin-bottom:6px">الموظفين: شغال ' + cnt.running + '، مستني ' + cnt.waiting + '، مش شغال ' + (cnt.unknown + cnt.done) + '</div>';
    rows.forEach(function (x) { h += '<div style="display:flex;align-items:center;gap:6px;padding:3px 0;border-top:1px solid rgba(255,255,255,.08)"><span style="width:8px;height:8px;border-radius:50%;background:' + STAT[x.st][1] + ';flex:none"></span><b>' + x.n.replace(/</g, '') + '</b><span style="opacity:.65;flex:1">' + x.role.replace(/</g, '') + '</span><span style="color:' + STAT[x.st][1] + '">' + STAT[x.st][0] + '</span></div>'; });
    rosterPanel.innerHTML = h;
  }
  var rosterTimer = 0;
  rosterBtn.addEventListener('click', function () { var on = rosterPanel.style.display === 'none'; rosterPanel.style.display = on ? 'block' : 'none'; clearInterval(rosterTimer); if (on) { renderRoster(); rosterTimer = setInterval(renderRoster, 1500); } });
  (host.querySelector('.o3-stage') || host).appendChild(rosterBtn); (host.querySelector('.o3-stage') || host).appendChild(rosterPanel);
  window.__o3Roster = function () { rosterBtn.click(); };
  var floorCap = document.createElement('span'); floorCap.className = 'o3-floor-cap'; floorBar.appendChild(floorCap);
  floorBtns[0].classList.add('on');
  (host.querySelector('.o3-stage') || host).appendChild(floorBar);
  var floorTog = document.createElement('button'); floorTog.type = 'button'; floorTog.className = 'o3-floors-toggle'; floorTog.textContent = 'الأدوار ▾'; floorTog.setAttribute('aria-expanded', 'false');
  (host.querySelector('.o3-stage') || host).appendChild(floorTog);
  /* IDEA71-AREAS-BEGIN. Area tabs live inside the floors menu (the "الأدوار" button), so they never cover the scene by themselves and the labels already keep clear of that menu. One tap flies the camera to a place. The chosen tab shows a tick and aria-selected (a second cue besides colour); touching the scene clears it. */
  var AREA_TABS = [['all', 'الكل'], ['work', 'الشغل'], ['lounge', 'الاستراحة'], ['meet', 'الاجتماعات'], ['mgr', 'المديرة']];
  var areaBar = document.createElement('div'); areaBar.className = 'o3-areas'; areaBar.setAttribute('role', 'tablist'); areaBar.setAttribute('aria-label', 'أماكن المكتب'); var areaBtns = {};
  function areaMark(k) { Object.keys(areaBtns).forEach(function (id) { var on = id === k, b = areaBtns[id]; b.setAttribute('aria-selected', on ? 'true' : 'false'); b.classList.toggle('on', on); b.textContent = (on ? '\u2713 ' : '') + b.getAttribute('data-t'); }); }
  function areaGo(k) {
    userTouch(); setCamMode('free');
    if (k === 'all') { resetView(); }
    else if (k === 'work') { flyTo(new THREE.Vector3(12.5, 0, 9), (canvasWrap.clientWidth || 1) / (canvasWrap.clientHeight || 1) < 0.85 ? 0.9 : 1.2); }
    else if (k === 'mgr') { flyTo(new THREE.Vector3(11.5, 0, -3.6), 3.2); }
    else { var z = zoneInfo[k === 'meet' ? 'meet' : k]; if (!z) { return; } flyTo(new THREE.Vector3(z.cx, 0, k === 'meet' ? -3.6 : z.cz), k === 'meet' ? 3.0 : 1.5); }
    areaMark(k);
  }
  AREA_TABS.forEach(function (t) {
    var b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', 'false'); b.setAttribute('data-t', t[1]); b.setAttribute('data-area', t[0]); b.textContent = t[1];
    b.addEventListener('click', function () { areaGo(t[0]); }); areaBtns[t[0]] = b; areaBar.appendChild(b);
  });
  floorBar.appendChild(areaBar);
  el.addEventListener('pointerdown', function () { areaMark(''); });
  window.__o3Area = areaGo;
  /* IDEA71-AREAS-END */
  var phoneMQ = window.matchMedia ? window.matchMedia('(max-width: 600px)') : { matches: false };
  function syncFloorMenu(open) { var closed = phoneMQ.matches && !open; floorBar.classList.toggle('is-closed', closed); floorTog.setAttribute('aria-expanded', open ? 'true' : 'false'); floorTog.textContent = open ? 'الأدوار ▴' : 'الأدوار ▾'; }
  floorTog.addEventListener('click', function () { syncFloorMenu(floorBar.classList.contains('is-closed')); });
  floorBar.addEventListener('click', function (e) { if (phoneMQ.matches && e.target && e.target.tagName === 'BUTTON') { setTimeout(function () { syncFloorMenu(false); }, 60); } });
  syncFloorMenu(false);
  camBtns.free.classList.add('on');
  (host.querySelector('.o3-stage') || host).appendChild(camBar);
  syncViewBtn();
  (host.querySelector('.o3-stage') || host).appendChild(viewBtn);

  /* Idea 25: minimap. Plan view of the office (x right, z down). Dots = people by real state, polygon = what the camera sees, click = fly there. */
  (function () {
    var stage = host.querySelector('.o3-stage') || host, MX0 = -5.5, MX1 = 28.5, MZ0 = -7.5, MZ1 = 24.5, W = 136, H = Math.round(W * (MZ1 - MZ0) / (MX1 - MX0));
    var wrap = document.createElement('div'); wrap.className = 'o3-minimap'; wrap.setAttribute('dir', 'rtl');
    wrap.style.cssText = 'display:flex;flex-direction:column;gap:6px;align-items:center;margin:6px auto;width:min(560px,calc(100vw - 20px));box-sizing:border-box;padding:0 6px';
/* LEGEND-BEGIN. Idea 57: the "؟ شرح" button and its bottom sheet. Static Arabic text only: no data, no network, no storage. role=dialog, Arabic aria-label, ESC or the close button or a tap outside closes it. Every colour has a word next to it. */
    var LEGEND_ROWS = [
      ['الألوان (حلقة الموظف في المشهد ونقطته في الخريطة)', [['#3aa0ff', 'أزرق = شغّال'], ['#f6c453', 'أصفر = مستني'], ['#4ade80', 'أخضر = خلص'], ['#f87171', 'أحمر = واقف، ومعاه علامة محتاج تدخل'], ['#9aa0aa', 'رمادي = غير معروف، أو شغّال بس ماحدّثش من أكتر من 30 دقيقة، أو كل الحالات قديمة']]],
      ['العلامات', [['', '\u26A0 ممكن يتأخر: الشغلة بدأت وعدّى عليها وقت أطول من المعتاد ولسه ما خلصتش.'], ['', 'محتاج تدخل: موظف واقف ومحتاج حد يتدخل.'], ['', 'بيانات قديمة: مفيش تحديث حديث، فالألوان رمادي ومش مؤكدة، ما عدا الأحمر.'], ['', 'محتاج قرارك: كارت بيستنى قرارك. الرد بيتم برّه الشاشة دي.']]],
      ['الأرقام', [['', 'الأعداد اللي فوق بتعدّ اللي بعتوا تحديث في آخر 30 دقيقة بس.'], ['', 'ملخص اليوم: أرقام اليوم من اللي الجهاز ده شافه. "أمس: لسه مفيش" يعني الموبايل ده مالوش سجل لأمس لسه، مش إن أمس كان صفر.']]],
      ['اللمس', [['', 'اضغط على موظف أو مكتب تشوف شغله. اسحب بإصبع تدوّر المشهد، وبإصبعين قرّب وحرّك.'], ['', 'زر "ثبّت" على كارت الموظف بيحطه في شريط المثبّتين. بيتحفظ على موبايلك بس.']]]
    ];
    var legendEl = null, legendBack = null;
    function legendClose() { if (legendEl) { var f = legendEl.__from; if (legendEl.parentNode) { legendEl.parentNode.removeChild(legendEl); } if (legendBack && legendBack.parentNode) { legendBack.parentNode.removeChild(legendBack); } legendEl = null; legendBack = null; if (f && f.focus) { try { f.focus({ preventScroll: true }); } catch (e) { /* ignore */ } } } }
    function legendOpen(from) {
      if (legendEl) { return; }
      legendBack = document.createElement('div'); legendBack.style.cssText = 'position:fixed;left:0;right:0;top:0;bottom:0;background:rgba(0,0,0,.55);z-index:9998';
      legendBack.addEventListener('click', legendClose);
      var sh = document.createElement('div'); sh.id = 'o3-legend'; sh.setAttribute('dir', 'rtl'); sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); sh.setAttribute('aria-label', 'شرح الألوان والعلامات'); sh.__from = from || null;
      sh.style.cssText = 'position:fixed;left:0;right:0;bottom:0;max-height:80vh;overflow-y:auto;box-sizing:border-box;padding:14px 16px 18px;background:#070d18;color:#fff;border-top:2px solid #f4511e;border-radius:18px 18px 0 0;font:500 15px/1.8 "Noto Kufi Arabic",sans-serif;z-index:9999';
      var h = document.createElement('div'); h.textContent = 'شرح الألوان والعلامات'; h.style.cssText = 'font-size:17px;font-weight:800;margin-bottom:6px'; sh.appendChild(h);
      LEGEND_ROWS.forEach(function (g) {
        var t = document.createElement('div'); t.textContent = g[0]; t.style.cssText = 'color:#22d3ee;font-weight:700;margin:10px 0 2px'; sh.appendChild(t);
        g[1].forEach(function (r) {
          var row = document.createElement('div'); row.style.cssText = 'display:flex;gap:8px;align-items:flex-start;padding:2px 0';
          if (r[0]) { var d = document.createElement('span'); d.setAttribute('aria-hidden', 'true'); d.style.cssText = 'flex:0 0 14px;width:14px;height:14px;margin-top:8px;border-radius:50%;border:1px solid #fff;background:' + r[0]; row.appendChild(d); }
          var x = document.createElement('span'); x.textContent = r[1]; row.appendChild(x); sh.appendChild(row);
        });
      });
      var cb = document.createElement('button'); cb.type = 'button'; cb.textContent = 'تمام'; cb.style.cssText = 'min-height:48px;min-width:48px;margin-top:12px;padding:6px 22px;border-radius:999px;border:1px solid #c2410c;background:#c2410c;color:#fff;font:700 15px "Noto Kufi Arabic",sans-serif;cursor:pointer';
      cb.addEventListener('click', legendClose); sh.appendChild(cb);
      sh.addEventListener('keydown', function (e) { if (e.key === 'Escape') { legendClose(); } else if (e.key === 'Tab') { e.preventDefault(); try { cb.focus({ preventScroll: true }); } catch (x) { /* ignore */ } } });
      legendEl = sh; document.body.appendChild(legendBack); document.body.appendChild(sh);
      try { cb.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }
    var makeLegendBtn = function (css) { var b = document.createElement('button'); b.type = 'button'; b.id = 'o3-legendbtn'; b.textContent = '\u061F شرح'; b.setAttribute('aria-label', 'شرح الألوان والعلامات'); b.style.cssText = css; b.addEventListener('click', function () { legendOpen(b); }); return b; };
    /* LEGEND-END */
        var tg = document.createElement('button'); tg.type = 'button'; tg.style.cssText = 'min-height:48px;min-width:48px;padding:4px 14px;border-radius:999px;background:rgba(7,13,24,.9);border:1px solid #22d3ee;color:#fff;font:700 14px "Noto Kufi Arabic",sans-serif;cursor:pointer';
    var cv = document.createElement('canvas'); cv.tabIndex = 0; cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', 'خريطة المكتب. اضغط على مكان أو استخدم الأسهم عشان الكاميرا تروح هناك');
    cv.style.cssText = 'width:' + W + 'px;height:' + H + 'px;border-radius:10px;background:#070d18;border:1px solid rgba(34,211,238,.6);touch-action:none;cursor:pointer';
    var dpr = Math.min(3, window.devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr;
    var tb = document.createElement('button'); tb.type = 'button'; tb.id = 'o3-tourbtn'; tb.textContent = 'الجولة'; tb.style.cssText = tg.style.cssText; tb.addEventListener('click', function () { if (window.__o3StartTour) { window.__o3StartTour(); } });
    var brow = document.createElement('div'); brow.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;justify-content:center'; var rb = document.createElement('button'); rb.type = 'button'; rb.id = 'o3-resetbtn'; rb.textContent = 'المنظر العام'; rb.setAttribute('aria-label', 'رجوع للمنظر العام للمكتب'); rb.style.cssText = tg.style.cssText; rb.addEventListener('click', function () { resetView(); }); brow.appendChild(tg); brow.appendChild(tb); brow.appendChild(rb); brow.appendChild(makeLegendBtn(tg.style.cssText)); wrap.appendChild(brow); var gh = document.createElement('div'); gh.id = 'o3-gesturehint'; gh.textContent = 'اضغط مرتين بسرعة على المشهد أو اضغط زر المنظر العام عشان ترجع للمنظر الكامل'; gh.style.cssText = 'font-size:14px;line-height:1.5;color:#c9d3e6;text-align:center;padding:2px 8px'; wrap.appendChild(gh); cv.title = 'اضغط مرتين بسرعة للرجوع للمنظر الكامل';
    var capEl = document.createElement('div'); capEl.style.cssText = 'font-size:14px;line-height:1.7;color:#b9cce2;text-align:center;display:none'; wrap.appendChild(capEl);
    var mrow = document.createElement('div'); mrow.style.cssText = 'display:none;gap:12px;align-items:flex-start;justify-content:center;flex-wrap:wrap'; mrow.appendChild(cv);
    var lg = document.createElement('div'); lg.setAttribute('dir', 'rtl'); lg.style.cssText = 'font-size:14px;line-height:1.7;color:#e6eef8;flex:1 1 170px;min-width:0;max-width:300px;text-align:right';
    [['#3aa0ff', 'شغال', 0], ['#f6c453', 'مستني', 0], ['#4ade80', 'خلّص', 0], ['#9aa0aa', 'مش شغال', 0], ['#f87171', 'واقف: نقطة أكبر بحلقة بيضا', 2], ['#9aa0aa', 'من غير تحديث: رمادي بحلقة', 1]].forEach(function (it) {
      var d = document.createElement('div'); var dot = document.createElement('span'); dot.setAttribute('aria-hidden', 'true');
      dot.style.cssText = 'display:inline-block;border-radius:50%;margin-inline-end:8px;vertical-align:middle;background:' + it[0] + ';width:' + (it[2] === 2 ? 14 : 10) + 'px;height:' + (it[2] === 2 ? 14 : 10) + 'px;' + (it[2] ? 'box-shadow:0 0 0 2px #fff;' : '');
      d.appendChild(dot); d.appendChild(document.createTextNode(it[1])); lg.appendChild(d);
    });
    var lq = document.createElement('div'); lq.textContent = 'المضلع السيان: اللي الكاميرا شايفاه'; lg.appendChild(lq);
    mrow.appendChild(lg); wrap.appendChild(mrow); host.parentNode.insertBefore(wrap, host);
    var open = false; try { open = localStorage.getItem('o3-mm-open') === '1'; } catch (e) { open = false; }
    function sync() { tg.textContent = open ? 'الخريطة ▴' : 'الخريطة ▾'; tg.setAttribute('aria-expanded', open ? 'true' : 'false'); mrow.style.display = open ? 'flex' : 'none'; capEl.style.display = open ? 'block' : 'none'; if (open) { draw(); } }
    tg.addEventListener('click', function () { open = !open; try { localStorage.setItem('o3-mm-open', open ? '1' : '0'); } catch (e) { /* ignore */ } sync(); });
    function px(x) { return (x - MX0) / (MX1 - MX0) * W; }
    function pz(z) { return (z - MZ0) / (MZ1 - MZ0) * H; }
    var rr = new THREE.Raycaster(), nn = new THREE.Vector2(), hit = new THREE.Vector3(), gp = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    function viewPoly() {
      var out = [];
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (c) { nn.set(c[0], c[1]); rr.setFromCamera(nn, camera); if (rr.ray.intersectPlane(gp, hit)) { out.push([hit.x, hit.z]); } });
      return out.length === 4 ? out : null;
    }
    function hex(n) { return '#' + ('000000' + n.toString(16)).slice(-6); }
    function draw() {
      var c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
      c.strokeStyle = 'rgba(185,204,226,.35)'; c.lineWidth = 1; c.strokeRect(0.5, 0.5, W - 1, H - 1);
      var fAge = feedNewest > 0 ? Date.now() - feedNewest : 0, fOld = feedNewest > 0 && fAge >= 1800000, fT = feedNewest > 0 ? new Date(feedNewest + 4 * 3600000) : null;
      var fHM = fT ? ('0' + fT.getUTCHours()).slice(-2) + ':' + ('0' + fT.getUTCMinutes()).slice(-2) : '';
      capEl.textContent = fT ? ('آخر حالة معروفة الساعة ' + fHM + ' بتوقيت دبي، من ' + fmtAge(Math.max(1, Math.round(fAge / 60000))) + (fOld ? '. كل الحالات أقدم من 30 دقيقة، فالنقط رمادي بحلقة، زي الأعداد اللي فوق (آخر 30 دقيقة).' : '. الألوان بتوري حالة كل موظف في المشهد حسب آخر حالة معروفة (بيشمل موظفين حالتهم من بيانات الفريق مش من خط الحالة الحي)، والأعداد اللي فوق بتعدّ اللي بعتوا تحديث في آخر 30 دقيقة بس.')) : 'لسه مفيش حالة وصلت.';
      var mc = { running: 0, waiting: 0, done: 0, blocked: 0, unknown: 0, stale: 0 };
      Object.keys(people).forEach(function (id) {
        var r = people[id]; if (!r || r.hidden || !r.seat) { return; }
        var st0 = r.stale || (fOld && r.state !== 'blocked'); if (st0) { mc.stale++; } else { mc[STATE_COLOR[r.state] ? r.state : 'unknown']++; }
        var x = px(r.seat.x), y = pz(r.seat.z), col = (r.stale || (fOld && r.state !== 'blocked')) ? '#9aa0aa' : hex(STATE_COLOR[r.state] || STATE_COLOR.unknown), dim = srch.on && !r.match && r.state !== 'blocked';
        c.globalAlpha = dim ? 0.3 : 1; c.fillStyle = col; c.beginPath(); c.arc(x, y, r.state === 'blocked' ? 4 : 3, 0, 6.2832); c.fill();
        if (r.state === 'blocked') { c.strokeStyle = '#ffffff'; c.lineWidth = 1.5; c.stroke(); }
        if (r.stale || (fOld && r.state !== 'blocked')) { c.strokeStyle = '#ffffff'; c.lineWidth = 1; c.beginPath(); c.arc(x, y, 4.5, 0, 6.2832); c.stroke(); }
      });
      c.globalAlpha = 1;
      var totP = mc.running + mc.waiting + mc.done + mc.blocked + mc.unknown + mc.stale;
      cv.setAttribute('aria-label', 'خريطة المكتب. ' + (fT ? 'آخر حالة معروفة الساعة ' + fHM + ' بتوقيت دبي. ' + (fOld ? 'كل الحالات أقدم من 30 دقيقة. ' : '') : '') + 'الأعداد اللي في أعلى الصفحة بتعدّ اللي بعتوا تحديث في آخر 30 دقيقة بس. الموظفين في المشهد حسب آخر حالة معروفة (بيشمل موظفين حالتهم من بيانات الفريق مش من خط الحالة الحي)، ' + totP + ' موظف، وكل موظف بيتعدّ مرة واحدة: شغال (حالته حديثة) ' + mc.running + '، مستني ' + mc.waiting + '، خلّص ' + mc.done + '، واقف ' + mc.blocked + '، مش شغال ' + mc.unknown + '، من غير تحديث من 30 دقيقة ' + mc.stale + '. اضغط على مكان أو استخدم الأسهم عشان الكاميرا تروح هناك');
      var vp = viewPoly();
      if (vp) { c.strokeStyle = '#22d3ee'; c.lineWidth = 2; c.beginPath(); vp.forEach(function (q, i) { var X = Math.max(-2, Math.min(W + 2, px(q[0]))), Y = Math.max(-2, Math.min(H + 2, pz(q[1]))); if (i) { c.lineTo(X, Y); } else { c.moveTo(X, Y); } }); c.closePath(); c.stroke(); }
    }
    function go(x, z) { userTouch(); flyTo(new THREE.Vector3(Math.max(MX0, Math.min(MX1, x)), 0, Math.max(MZ0, Math.min(MZ1, z))), zoom); }
    function fromEvent(e) { var b = cv.getBoundingClientRect(); go(MX0 + (e.clientX - b.left) / b.width * (MX1 - MX0), MZ0 + (e.clientY - b.top) / b.height * (MZ1 - MZ0)); }
    cv.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); fromEvent(e); });
    cv.addEventListener('keydown', function (e) {
      var d = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[e.key]; if (!d) { return; }
      e.preventDefault(); go(target.x + d[0], target.z + d[1]);
    });
    setInterval(function () { if (open && !document.hidden) { try { draw(); } catch (e) { noteErr(e, 'minimap'); } } }, 500);
    window.__o3Minimap = { draw: draw, poly: viewPoly };
    sync();
  })();
  window.__o3dbg = { live: function () { return { az: az, azU: azU, el: elU, zoom: zoom, tx: target.x, tz: target.z }; }, people: people, charTpl: charTpl, cam: function () { return { az: azUT, el: elUT, zoom: desiredZoom, tx: desiredTarget.x, tz: desiredTarget.z }; } };
  initCharacters();
  window.Office3D = { ready: true, snapshot: function () { try { renderFinal(); return renderer.domElement.toDataURL('image/png'); } catch (e) { return ''; } }, search: function (q, f, fly) { srch.q = String(q || ''); srch.f = f || 'all'; srch.on = !!srch.q.trim() || srch.f !== 'all'; return applySearch(!!fly); }, setFloor: setFloor, update: safeUpdate, walk: walk, flyTo: flyTo, setLowPower: setLowPower, focus: function (id) { var z = zoneInfo[id]; if (z) { flyTo(new THREE.Vector3(z.cx, 0, z.cz), id === 'qa' ? 1.7 : 2.4); } } };
  if (hint) { hint.hidden = false; }
})();
