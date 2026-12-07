(function () {
  'use strict';
  var Q = new URLSearchParams(location.search), DEMO = Q.get('demo') === '1', SNAP = Q.get('snap') === '1';
  var host = document.getElementById('c'), lab = document.getElementById('lab');
  var COARSE = false; try { COARSE = !!(window.matchMedia && window.matchMedia('(pointer:coarse)').matches); } catch (e) { /* ok */ }
  var renderer = new THREE.WebGLRenderer({ antialias: !COARSE, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, COARSE ? 1.5 : 2)); renderer.shadowMap.enabled = !COARSE; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  host.appendChild(renderer.domElement);
  var ctxNote = document.createElement('div'); ctxNote.setAttribute('role', 'status'); ctxNote.hidden = true;
  ctxNote.style.cssText = 'position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:50;background:#222c;color:#fff;font:600 14px sans-serif;padding:6px 12px;border-radius:8px;direction:rtl';
  document.body.appendChild(ctxNote);
  var CTX = window.CtxLoss ? window.CtxLoss.create({ canvas: renderer.domElement, store: window.sessionStorage, reload: function () { location.reload(); },
    onChange: function (s) { ctxNote.hidden = !s.text; ctxNote.textContent = s.text; }, onRepeated: function () { renderer.setPixelRatio(1); if (QG) { QG.lockUp(); } /* lost the GPU context repeatedly: the governor must not raise the picture again */ } }) : null;
  var scene = new THREE.Scene(); scene.background = new THREE.Color(0xdfe7ee);
  /* Lighting pack, desktop tier only (touch devices keep the old look until it is measured on a phone): soft room reflections (RoomEnvironment through PMREM),
     warmer sun and cooler fill with less flat ambient, and sky-coloured fog for the far views. ?fx=0 turns it off, ?fx=1 forces it on (testing). */
  var FX = (!COARSE && Q.get('fx') !== '0') || Q.get('fx') === '1', PP = false, POST = null, POSTK = 1, postKey = '', ENVK = 0.28, ENV0 = 0.28, envTex = null, envPm = null, envT = 0;
  PP = !!window.O3Post && ((FX && !COARSE && Q.get('post') !== '0') || Q.get('post') === '1'); /* post.js: AO, low bloom, SMAA, tone mapping. desktop tier only, ?post=0 off, ?post=1 on */
  var LK = FX ? { hemi: 0.55, sun: 1.25, amb: 0.3, hemi9: 0.5 } : { hemi: 1.25, sun: 1.15, amb: 0.75, hemi9: 0.9 };
  function envBuild() {
    if (!FX || !window.RoomEnvironment) { return; }
    try { if (envTex) { envTex.dispose(); } if (!envPm) { envPm = new THREE.PMREMGenerator(renderer); } envTex = envPm.fromScene(new RoomEnvironment(renderer), 0.04).texture; scene.environment = envTex; }
    catch (e) { scene.environment = null; }
  }
  envBuild(); renderer.domElement.addEventListener('webglcontextrestored', function () { envPm = null; envBuild(); POST = null; postKey = ''; });
  if (FX) { scene.fog = new THREE.Fog(0xdfe7ee, 110, 560); }
  function fxTick() { if (FX && tAll - envT > 0.3) { envT = tAll; envTune(scene); } }
  function envTune(root) { /* r160 has no global environment intensity: set it on each standard material once */
    root.traverse(function (o) { if (!o.isMesh || !o.material) { return; } (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { if (m && m.isMeshStandardMaterial && m._envK !== ENVK) { m.envMapIntensity = ENVK; m._envK = ENVK; } }); });
  }
  var cam = new THREE.PerspectiveCamera(55, 1, 0.1, 300);
  var WH = 4.2, PXc = 3.0, PZ = 4.8;
  /* ---------- building: all floors stacked, shell, garden, street, big TV, camera views ---------- */
  var pend = [], ext = [], curGlass = null, shellLevels = [], shellUp = null, tvS = null, tvS2 = null, followOn = true, wasFollow = false;
  var EN = window.NextEn || { name: function (i, a) { return a || ''; }, title: function (a) { return a || ''; }, deptByName: function (a) { return String(a || '').replace(/^قسم /, ''); }, short: function (k, a) { return a || ''; }, status: function (a) { return a; }, floor: function (n) { return 'الدور ' + n; } };
  function statusOf(s) { var v = eff(s); return v === 'running' || v === 'working' ? ['شغّال دلوقتي', '#f4a340'] : (v === 'done' ? ['خلّص', '#4cc38a'] : (v === 'waiting' ? ['مستني', '#8aa4d6'] : (v === 'blocked' ? ['واقف', '#f87171'] : ['مفيش مستجدّ', '#7b8aa3']))); }
  /* Board motion: shapes only, no text. running = pulsing ring + bouncing dots (typing), waiting = turning arc + slow dots, blocked = blinking ring, done = check. tvPhase 0 draws everything still. */
  var tvPhase = 0, tvLast = 0, tvReduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  function tvMotion(x, v, cx, cy, fs, ph, col) {
    var run = v === 'running' || v === 'working', r = fs * 0.28; x.save(); x.strokeStyle = col; x.lineWidth = Math.max(3, fs * 0.07);
    if (run && ph) { var k = (ph * 1.4) % 1; x.globalAlpha = 0.75 * (1 - k); x.beginPath(); x.arc(cx, cy, r + k * fs * 0.32, 0, 7); x.stroke(); }
    else if (v === 'waiting' && ph) { x.beginPath(); x.arc(cx, cy, r + fs * 0.12, ph * 2.4, ph * 2.4 + 2.2); x.stroke(); }
    else if (v === 'blocked' && ph && Math.floor(ph * 2.5) % 2) { x.beginPath(); x.arc(cx, cy, r + fs * 0.14, 0, 7); x.stroke(); }
    else if (v === 'done') { x.strokeStyle = '#0b1426'; x.lineWidth = Math.max(3, fs * 0.09); x.beginPath(); x.moveTo(cx - r * 0.5, cy); x.lineTo(cx - r * 0.12, cy + r * 0.42); x.lineTo(cx + r * 0.55, cy - r * 0.4); x.stroke(); }
    x.restore();
  }
  function tvDots(x, v, dx, cy, fs, ph, col) {
    var run = v === 'running' || v === 'working'; if (!run && v !== 'waiting') { return; }
    x.save(); x.fillStyle = col; for (var i = 0; i < 3; i++) { var up = ph ? Math.max(0, Math.sin(ph * (run ? 9 : 3.5) - i * 0.9)) : 0; x.beginPath(); x.arc(dx + i * fs * 0.34, cy - up * fs * (run ? 0.22 : 0.1), fs * 0.09, 0, 7); x.fill(); } x.restore();
  }
  function tvAnimate(force) { if (tvS && !tvReduced && (force || (!document.hidden && curPreset !== 'building' && curPreset !== 'tower')) && tAll - tvLast > 0.125) { tvLast = tAll; tvPhase = tAll; drawTV(); } }
  /* Floor 9 (management): two boards side by side that list everybody who is working right now (all floors) and what each one is doing. Known fields only: name, title (or the title of the open task he holds), floor. */
  function hasAr(x) { return /[\u0600-\u06FF]/.test(x || ''); }
  function workItem(sf) {
    var E = window.NextEn, ar = !E || !E.isAr || E.isAr(), ti = '', ts = feed && Array.isArray(feed.tasks) ? feed.tasks : [];
    for (var i = 0; i < ts.length && !ti; i++) { var c = ts[i].chain || []; for (var j = 0; j < c.length; j++) { if (c[j].state === 'active' && String(c[j].who) === String(sf.id) && Date.now() - Date.parse(c[j].at || '') <= 7200000) { ti = ts[i].title || ''; break; } } }
    ti = ti || sf.title || ''; var out = E ? E.title(ti) : ti; return !ar && hasAr(out) ? '' : out;
  }
  /* a stale feed shows nothing: if feed.updated is older than 2 h no board lists anybody, rather than old titles */
  function feedFresh() { var u = Date.parse(feed && feed.updated || ''); return !!u && Date.now() - u <= 7200000; }
  function nowWorking() { var out = []; if (!feedFresh()) { return out; } Object.keys(staffBy).forEach(function (k) { var sf = staffBy[k]; if (sf.dept === 'exec' || !sf.floor) { return; } var v = eff(sf); if (v === 'running' || v === 'working') { out.push(sf); } }); return out.sort(function (a, b) { return a.floor - b.floor || String(a.id).localeCompare(String(b.id)); }); }
  var TV_ROWS = 8;
  /* board drawn on a 1500x572 grid; the canvas holds TV_S times more pixels so text stays sharp (2x desktop, 1.5x touch), and the board is 4.9 wide instead of 4.2 */
  var TV_W = 1500, TV_H = 572, TV_S = (typeof COARSE !== 'undefined' && COARSE) ? 1.5 : 2;
  function drawTV() { drawBoard(tvS); if (tvS2) { drawBoard(tvS2); } pagerSync(); }
  function drawBoard(t) {
    if (!t) { return; } var x = t.x, w = TV_W, h = TV_H, n = t.n, E9 = window.NextEn, ar9 = !E9 || !E9.isAr || E9.isAr();
    var all = n === 9 ? nowWorking() : null, PER = n === 9 ? Math.max(5, Math.min(TV_ROWS, Math.ceil(all.length / 2))) : 0, list = n === 9 ? all.slice(t.part * PER, (t.part + 1) * PER) : floorStaff(n);
    x.setTransform(TV_S, 0, 0, TV_S, 0, 0); x.fillStyle = '#0b1426'; x.fillRect(0, 0, w, h); x.fillStyle = '#22d3ee'; x.fillRect(0, 0, w, 10);
    x.direction = 'rtl'; x.textBaseline = 'middle'; x.textAlign = 'right'; x.fillStyle = '#ffffff'; x.font = '700 64px system-ui,"Noto Kufi Arabic"';
    if (n === 9) {
      x.fillText(ar9 ? 'شغّالين دلوقتي' : 'Working now', w - 40, 66); x.textAlign = 'left'; x.fillStyle = '#22d3ee'; if (!ar9) { x.direction = 'ltr'; } x.fillText(all.length ? (ar9 ? all.length + ' وكيل' : all.length + (all.length === 1 ? ' agent' : ' agents')) : '', 40, 66);
      var rh9 = Math.min(78, (h - 148) / PER), fs9 = Math.floor(rh9 * 0.72); x.fillStyle = '#1c2a45'; x.fillRect(40, 124, w - 80, 3); t.rows = [];
      if (!list.length) { x.textAlign = 'center'; x.fillStyle = '#9fb0c8'; x.font = '400 ' + Math.floor(fs9 * 1.1) + 'px system-ui,"Noto Kufi Arabic"'; if (t.part === 0) { x.fillText(ar9 ? 'مفيش حد شغّال دلوقتي' : 'Nobody is working right now', w / 2, h / 2 + 20); } }
      list.forEach(function (sf, i) {
        var y = 136 + i * rh9 + rh9 / 2, rx = w - 40, nm = E9 ? E9.name(sf.id, sf.name) : sf.name, it = workItem(sf);
        t.rows.push({ name: sf.name, item: it, floor: sf.floor });
        x.fillStyle = '#f4a340'; x.beginPath(); x.arc(rx - fs9 * 0.3, y, fs9 * 0.28, 0, 7); x.fill(); tvMotion(x, 'running', rx - fs9 * 0.3, y, fs9, tvPhase, '#f4a340');
        x.textAlign = 'right'; x.fillStyle = '#ffffff'; x.font = '700 ' + fs9 + 'px system-ui,"Noto Kufi Arabic"'; x.fillText(nm, rx - fs9 * 0.85, y); var nw9 = x.measureText(nm).width;
        x.fillStyle = '#9fb0c8'; x.font = '400 ' + Math.floor(fs9 * 0.78) + 'px system-ui,"Noto Kufi Arabic"'; x.fillText(it, rx - fs9 * 0.85 - nw9 - 24, y);
        x.textAlign = 'left'; x.fillStyle = '#22d3ee'; x.font = '700 ' + Math.floor(fs9 * 0.78) + 'px system-ui,"Noto Kufi Arabic"'; x.fillText(EN.floor(sf.floor), 40, y);
      });
      if (t.part === 1 && all.length > PER * 2) { x.textAlign = 'center'; x.fillStyle = '#9fb0c8'; x.font = '400 ' + Math.floor(fs9 * 0.8) + 'px system-ui,"Noto Kufi Arabic"'; x.fillText('+' + (all.length - PER * 2), w / 2, h - 18); }
      t.tex.needsUpdate = true; return;
    }
    x.fillText(EN.floor(n) + ' · ' + EN.short(floorDept(n), SHORT[floorDept(n)]), w - 40, 66);
    var run = list.filter(function (s) { var v = eff(s); return v === 'running' || v === 'working'; }).length;
    x.textAlign = 'left'; x.fillStyle = '#22d3ee'; x.fillText(EN.isAr && EN.isAr() ? (run ? 'شغّال ' + run + ' من ' + list.length : list.length + ' على الدور ده') : (run ? 'Working ' + run + ' of ' + list.length : list.length + ' on this floor'), 40, 66);
    var cols = list.length > 8 ? 2 : 1, per = Math.max(1, Math.ceil(list.length / cols)), top = 132, rh = Math.min(78, (h - top - 16) / per), cw = w / cols, fs = Math.floor(Math.min(56, rh * 0.74));
    x.fillStyle = '#1c2a45'; x.fillRect(40, top - 8, w - 80, 3);
    t.rows = [];
    list.forEach(function (s, i) {
      t.rows.push({ name: s.name, status: statusOf(s)[0] }); var enN = EN.name(s.id, s.name), enT = EN.title(s.title), stE = statusOf(s); stE = [EN.status(stE[0]), stE[1]];
      var c = Math.floor(i / per), r = i % per, rx = w - c * cw - 40, lx = w - (c + 1) * cw + 40, y = top + r * rh + rh / 2, st = stE;
      x.fillStyle = st[1]; x.beginPath(); x.arc(rx - fs * 0.3, y, fs * 0.28, 0, 7); x.fill(); tvMotion(x, eff(s), rx - fs * 0.3, y, fs, tvPhase, st[1]);
      x.textAlign = 'right'; x.fillStyle = '#ffffff'; x.font = '700 ' + fs + 'px system-ui,"Noto Kufi Arabic"'; x.fillText(enN, rx - fs * 0.85, y);
      if (cols === 1 && s.title) { var nw = x.measureText(enN).width; x.fillStyle = '#9fb0c8'; x.font = '400 ' + Math.floor(fs * 0.72) + 'px system-ui,"Noto Kufi Arabic"'; x.fillText(enT, rx - fs * 0.85 - nw - 28, y); }
      x.textAlign = 'left'; x.fillStyle = st[1]; x.font = '700 ' + fs + 'px system-ui,"Noto Kufi Arabic"'; x.fillText(st[0], lx, y); tvDots(x, eff(s), lx + x.measureText(st[0]).width + fs * 0.45, y, fs, tvPhase, st[1]);
    });
    t.tex.needsUpdate = true;
  }
  /* x of the board on the back glass: the middle of what the default camera frames (portrait centres on the desks, landscape on the floor) */
  function tvX(F) { if (F.v === 'exec') { return 21; } if (innerWidth / innerHeight < 1.1) { var sx = 0, m = Math.max(1, F.count); for (var i = 0; i < m; i++) { sx += F.zx0 + 1.9 + (i % F.cols) * PXc; } return sx / m; } return F.W * 0.5; }
  function tvPlace() { if (tvS && tvS.grp && tvS.F) { tvS.tx = tvX(tvS.F) - (tvS2 ? TV_GAP : 0); tvS.grp.position.x = tvS.tx; if (tvS2) { tvS2.tx = tvX(tvS.F) + TV_GAP; tvS2.grp.position.x = tvS2.tx; } } }
  var TV_GAP = 2.75;
  function buildTV(g, F) {
    var n = F.n, tw = 4.9, th = 4.9 * TV_H / TV_W, two = n === 9; tvS2 = null;
    function mk(part, tx) {
      var c = document.createElement('canvas'); c.width = Math.round(TV_W * TV_S); c.height = Math.round(TV_H * TV_S);
      var tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16;
      /* the board hangs on the back window glass, centred over the desks, above the seated heads, facing the default camera */
      var tz = 0.2, grp = new THREE.Group(); grp.position.set(tx, 2.5, tz); g.add(grp);
      B(grp, tw + 0.3, th + 0.3, 0.1, M(0x15181e, 0.5), 0, 0, -0.04);
      var scr = new THREE.Mesh(new THREE.PlaneGeometry(tw, th), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); scr.position.set(0, 0, 0.03); grp.add(scr);
      return { c: c, x: c.getContext('2d'), tex: tex, n: n, tz: tz, tx: tx, grp: grp, F: F, W: F.W, tw: tw, th: th, part: part };
    }
    var cx = tvX(F); tvS = mk(0, two ? cx - TV_GAP : cx); if (two) { tvS2 = mk(1, cx + TV_GAP); }
    ext.push(B(g, 0.3, WH, F.D + 1.2, M(0xeceae4, 0.8), F.W + 0.2, WH / 2, F.D / 2));
    drawTV(); if (document.fonts && document.fonts.ready) { document.fonts.ready.then(function () { if (tvS) { drawTV(); } }); }
  }
  var UW = 36;
  function uniD(F) { var d = F.D; for (var k = 1; k <= 8; k++) { d = Math.max(d, layoutFor(k, floorStaff(k).length).D); } return Math.max(d, 14); }
  function slabOf(par, F, UD, z0u, y, slabM, k) {
    var sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(UW, 0); sh.lineTo(UW, UD); sh.lineTo(0, UD); sh.lineTo(0, 0);
    holesOf(k).forEach(function (H) { var hole = new THREE.Path(); hole.moveTo(H.x0, H.z0 - z0u); hole.lineTo(H.x0, H.z1 - z0u); hole.lineTo(H.x1, H.z1 - z0u); hole.lineTo(H.x1, H.z0 - z0u); hole.lineTo(H.x0, H.z0 - z0u); sh.holes.push(hole); });
    var slab = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: false }), slabM); slab.rotation.x = Math.PI / 2; slab.position.set(0, y, z0u); par.add(slab); var ce = new THREE.Mesh(new THREE.ShapeGeometry(sh), ceilM); ce.rotation.x = Math.PI / 2; ce.position.set(0, y - 0.306, z0u); par.add(ce); return slab;
  }
  function glassBox(par, UD, z0u, y0, ht, glassM, colM) {
    var sub = new THREE.Group(); sub.position.set(0, y0, z0u); par.add(sub);
    B(sub, UW, ht, 0.1, glassM, UW / 2, ht / 2, UD); B(sub, UW, ht, 0.1, glassM, UW / 2, ht / 2, 0); B(sub, 0.1, ht, UD, glassM, 0, ht / 2, UD / 2); B(sub, 0.1, ht, UD, glassM, UW, ht / 2, UD / 2);
    [[0, 0], [UW, 0], [0, UD], [UW, UD]].forEach(function (p) { B(sub, 0.3, ht, 0.3, colM, p[0], ht / 2, p[1]); }); return sub;
  }
  function buildShell(g, n, F) {
    var up = new THREE.Group(), dn = new THREE.Group(); g.add(up, dn); shellUp = up; shellLevels = [];
    var slabM = M(0xd7dbe2, 0.9), glassM = new THREE.MeshStandardMaterial({ color: 0x9cc7ee, transparent: true, opacity: 0.2, roughness: 0.1, depthWrite: false, side: THREE.DoubleSide }), colM = M(0xb9c0cb, 0.7), deskM = M(0x8a95a8, 0.8);
    var UD = uniD(F), z0u = F.D / 2 - UD / 2;
    var floorM = floorMat(1 / 3);
    slabOf(g, F, UD, z0u, -0.02, floorM, n);
    curGlass = glassBox(g, UD, z0u, 0, WH - 0.3, glassM, colM); curGlass.visible = false;
    for (var k = 1; k <= 9; k++) {
      if (k === n) { continue; }
      var cnt = k === 9 ? 2 : floorStaff(k).length, Fk = layoutFor(k, cnt), Dk = Fk.D, y0 = (k - n) * WH, par = k > n ? up : dn, dz = (UD - Dk) / 2;
      slabOf(par, F, UD, z0u, y0, floorM, k);
      var sub = glassBox(par, UD, z0u, y0, WH - 0.3, glassM, colM); shellLevels.push({ k: k, y: y0 });
      var acc = ACC[floorDept(k)] || 0x3a7bd5, ac = M(acc, 0.6);
      for (var i = 0; i < cnt && i < 12; i++) { var cx = Fk.zx0 + 1.2 + (i % Fk.cols) * PXc + 0.7, cz = dz + Fk.zz0 + 0.8 + Math.floor(i / Fk.cols) * PZ; if (k === 9) { cx = 10.5 + i * 19.5; cz = UD / 2 - 2; } B(sub, 1.6, 0.08, 0.8, deskM, cx, 0.74, cz); B(sub, 0.55, 0.36, 0.05, ac, cx, 1.05, cz - 0.3); B(sub, 0.5, 0.06, 0.5, colM, cx, 0.5, cz + 0.75); }
      var num = cv(256, 128, function (x) { x.fillStyle = '#0b1426'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#f4511e'; x.fillRect(0, 0, 10, 128); x.fillStyle = '#fff'; x.font = '700 84px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(k), 128, 68); });
      var np = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), new THREE.MeshBasicMaterial({ map: num })); np.position.set(UW - 1.4, 1.2, UD + 0.08); sub.add(np);
      if (k < 9) { var ss = new THREE.Group(); ss.position.set(0, y0, 0); par.add(ss); stairBuild(ss, k); elevBuild(ss, k); }
    }
    if (n < 9) { B(up, UW, 0.3, UD, slabM, UW / 2, (10 - n) * WH + 0.15 - 0.3 + 0.3, z0u + UD / 2); }
  }
  function buildSurround(g, n, F) {
    var UDs = uniD(F), gy = -(n - 1) * WH - 0.04, fz = F.D / 2 + UDs / 2 + 4.6, bz = F.D / 2 - UDs / 2, grp = new THREE.Group(); g.add(grp);
    var cx0 = -16, cw = 76, cm = (cx0 + cx0 + cw) / 2;
    var street = M(0x3a3f47, 0.95), walk = M(0xcfd2d6, 0.95), grass2 = M(0x5f9e4f, 1), leaf1 = M(0x3f8a3f, 0.9), leaf2 = M(0x58a34a, 0.9), trunk = M(0x6b4a30, 0.9);
    B(grp, cw, 0.08, 3.2, walk, cm, gy + 0.05, fz + 2.2); B(grp, cw, 0.06, 9, street, cm, gy + 0.04, fz + 8.3); B(grp, cw, 0.08, 3.2, walk, cm, gy + 0.05, fz + 14.4);
    for (var d = cx0 + 2; d < cx0 + cw; d += 6) { B(grp, 2.6, 0.02, 0.22, M(0xf2efe8, 0.9), d, gy + 0.09, fz + 8.3); }
    B(grp, cw, 0.06, 1.2, grass2, cm, gy + 0.03, fz - 0.4);
    for (var lx = cx0 + 4; lx < cx0 + cw; lx += 14) { var lg = new THREE.Group(); lg.position.set(lx, gy, fz + 3.2); grp.add(lg); var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 4.4, 8), M(0x23262c, 0.5)); pole.position.y = 2.2; lg.add(pole); B(lg, 0.9, 0.12, 0.3, M(0x23262c, 0.5), 0.35, 4.4, 0); B(lg, 0.5, 0.08, 0.22, new THREE.MeshBasicMaterial({ color: 0xfff1c4 }), 0.5, 4.32, 0); }
    function tree(x, z, s, v) { var t = new THREE.Group(); t.position.set(x, gy, z); grp.add(t); var tr = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * s, 0.24 * s, 2.2 * s, 7), trunk); tr.position.y = 1.1 * s; t.add(tr); if (v) { var cr = new THREE.Mesh(new THREE.ConeGeometry(1.3 * s, 3.4 * s, 9), leaf1); cr.position.y = 3.4 * s; t.add(cr); } else { var c1 = new THREE.Mesh(new THREE.SphereGeometry(1.5 * s, 10, 8), leaf2); c1.position.y = 3.1 * s; t.add(c1); var c2 = new THREE.Mesh(new THREE.SphereGeometry(1.0 * s, 9, 7), leaf1); c2.position.set(0.8 * s, 3.9 * s, 0.3 * s); t.add(c2); } }
    function bush(x, z, s) { var b = new THREE.Mesh(new THREE.SphereGeometry(0.7 * s, 9, 7), leaf2); b.position.set(x, gy + 0.45 * s, z); b.scale.y = 0.75; grp.add(b); }
    for (var i = 0; i < 9; i++) { tree(cx0 + 4 + i * 8.2, fz - 0.4 + (i % 2) * 0.2, 0.9 + (i % 3) * 0.12, i % 3 === 0); }
    for (var j = 0; j < 7; j++) { tree(-9 - (j % 2) * 3, bz + 1 + j * 3.2, 1.0 + (j % 3) * 0.15, j % 2); tree(42 + (j % 2) * 3, bz + 1 + j * 3.2, 1.0 + (j % 3) * 0.15, (j + 1) % 2); }
    for (var q = 0; q < 8; q++) { tree(-6 + q * 7.5, bz - 5 - (q % 2) * 4, 1.1 + (q % 3) * 0.12, q % 2); }
    for (var b2 = 0; b2 < 14; b2++) { bush(-1.5 + b2 * 2.9, fz - 1.6, 1 + (b2 % 3) * 0.2); }
    [[8, 0xf4511e], [26, 0x1c2b44], [41, 0xeeeeee]].forEach(function (c, ci) { var car = new THREE.Group(); car.position.set(c[0] + ci, gy, fz + (ci % 2 ? 6.3 : 9.9)); grp.add(car); B(car, 4.2, 0.8, 1.8, M(c[1], 0.5), 0, 0.7, 0); B(car, 2.2, 0.7, 1.6, M(0x8fb7d9, 0.3), -0.2, 1.4, 0); [[-1.4, -0.85], [1.4, -0.85], [-1.4, 0.85], [1.4, 0.85]].forEach(function (p) { var wh = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.3, 10), M(0x15171c, 0.9)); wh.rotation.x = Math.PI / 2; wh.position.set(p[0], 0.38, p[1]); car.add(wh); }); });
  }
  /* one coordinated art direction (blue + orange identity); variety only inside it */
  var PAL = {
    suit: [0x1e2b44, 0x4a5a78, 0x2f343d, 0x6b7587, 0x3f5f8a, 0x56514c, 0x8d96a6, 0x28364f],
    shirtM: [0xf2f4f7, 0xdfe8f5, 0xcfe0f3, 0xf6ead9], shirtF: [0xf2f4f7, 0xf6d9c9, 0xdbe6f6, 0xf1e1ee],
    accent: [0xf0762a, 0xe8a53a, 0x3a7bd5, 0xf0762a],
    skin: [0xf4d3b3, 0xe9bd96, 0xd9a47a, 0xc58b62, 0xa86f48, 0x8a5a3a],
    hairM: [0x1c1a19, 0x2a1d16, 0x3a2a20, 0x5b4630, 0x2e2e32], hairF: [0x1c1a19, 0x2a1d16, 0x4a3526, 0x6b4a30, 0x2e2e32]
  };
  var ACC = { content: 0x2a9d8f, trend: 0x8e6bd8, video: 0xd9628f, jessica: 0x2bb0a0, seo: 0xe8a53a, tools: 0x3a7bd5, mail: 0x55b36a, qa: 0x3a7bd5, exec: 0xf0b44a };
  var DEFAULT_FLOOR = { trend: 1, video: 2, seo: 3, content: 4, jessica: 5, mail: 6, tools: 7, qa: 8 };
  var SHORT = { trend: 'تريند', video: 'فيديو', seo: 'SEO', content: 'محتوى', jessica: 'جيسيكا', mail: 'إيميل', tools: 'أدوات', qa: 'مراجعة', exec: 'الإدارة' };
  var FEMALE = ' سلمى ليلى دعاء آية دينا هالة نهى رشا مروة شهد هدى سلوى ياسمين سمر جيهان منى رنا هبة كوثر إيمان سارة لبنى نيرة ريم ';
  function hs(s) { var h = 7; for (var i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) % 100003; } return h; }
  function M(c, r, m) { return new THREE.MeshStandardMaterial({ color: c, roughness: r == null ? 0.8 : r, metalness: m || 0 }); }
  function cv(w, h, fn) { var c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
  /* premium procedural finishes: fine herringbone oak, walnut grain, plaster. All drawn here, no files. */
  function rnd(s) { var v = Math.sin(s * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }
  var woodTex = cv(1024, 1024, function (x) { x.fillStyle = '#b89874'; x.fillRect(0, 0, 1024, 1024);
    for (var j = 0; j < 64; j++) { for (var i = 0; i < 16; i++) { var s = (i + j) % 2, r = rnd(i * 31 + j * 17), l = 64 + r * 12, hue = 30 + rnd(i + j * 7) * 6; x.save(); x.translate(i * 64 + 32, j * 16 + 8); x.rotate(s ? Math.PI / 4 : -Math.PI / 4); x.fillStyle = 'hsl(' + hue + ',34%,' + l + '%)'; x.fillRect(-30, -7, 60, 14);
      for (var g = 0; g < 6; g++) { x.strokeStyle = 'rgba(' + (90 + g * 6) + ',55,25,' + (0.10 + rnd(g + i * 3 + j) * 0.12) + ')'; x.beginPath(); x.moveTo(-30, -6 + g * 2.4 + rnd(g + j) * 1.4); x.lineTo(30, -6 + g * 2.4 + rnd(g + i) * 1.4); x.stroke(); }
      x.strokeStyle = 'rgba(70,42,18,.32)'; x.lineWidth = 1; x.strokeRect(-30, -7, 60, 14); x.restore(); } } });
  woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping;
  var walnutTex = cv(256, 256, function (x) { x.fillStyle = '#946845'; x.fillRect(0, 0, 256, 256); for (var i = 0; i < 90; i++) { var xx = rnd(i) * 256, w = 1 + rnd(i + 5) * 5; x.fillStyle = 'rgba(' + Math.floor(60 + rnd(i + 9) * 40) + ',' + Math.floor(34 + rnd(i + 3) * 20) + ',14,' + (0.08 + rnd(i + 2) * 0.16) + ')'; x.fillRect(xx, 0, w, 256); } for (var k = 0; k < 14; k++) { x.strokeStyle = 'rgba(20,10,4,.18)'; x.beginPath(); x.ellipse(rnd(k) * 256, rnd(k + 20) * 256, 10 + rnd(k + 8) * 24, 2 + rnd(k + 1) * 3, 0, 0, 6.3); x.stroke(); } });
  walnutTex.wrapS = walnutTex.wrapT = THREE.RepeatWrapping;
  var plasterTex = cv(256, 256, function (x) { x.fillStyle = '#efece6'; x.fillRect(0, 0, 256, 256); for (var i = 0; i < 1400; i++) { var v = 225 + Math.floor(rnd(i) * 22); x.fillStyle = 'rgba(' + v + ',' + (v - 2) + ',' + (v - 7) + ',.35)'; x.fillRect(rnd(i + 1) * 256, rnd(i + 2) * 256, 2 + rnd(i + 3) * 5, 2 + rnd(i + 4) * 5); } });
  plasterTex.wrapS = plasterTex.wrapT = THREE.RepeatWrapping; plasterTex.repeat.set(3, 3);
  var deskTopM = new THREE.MeshPhysicalMaterial({ map: walnutTex, color: 0xffffff, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.35 });
  var metalM = new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.32, metalness: 0.85 });
  var walnutPanelM = new THREE.MeshStandardMaterial({ map: walnutTex, color: 0xb8a595, roughness: 0.6 });
  var ceilM = new THREE.MeshStandardMaterial({ map: plasterTex, color: 0xf7f4ee, roughness: 0.95 });
  function floorMat(rep) { var wt = woodTex.clone(); wt.needsUpdate = true; wt.repeat.set(rep, rep); return new THREE.MeshPhysicalMaterial({ map: wt, color: 0xe6dccb, roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.4 }); }
  var darkTex = cv(256, 256, function (x) { x.fillStyle = '#6b4a30'; x.fillRect(0, 0, 256, 256); for (var i = 0; i < 64; i++) { x.fillStyle = 'hsl(26,38%,' + (24 + (i * 7) % 10) + '%)'; x.fillRect((i % 8) * 32, Math.floor(i / 8) * 32, 31, 31); } });
  darkTex.wrapS = darkTex.wrapT = THREE.RepeatWrapping;
  /* city seen through the glass: three layers (far, mid, near) with haze between them, lit windows, varied roofs. Deterministic, no random. */
  /* the sky follows the Dubai clock (SkyClock). ?hour=N forces an hour for checks. */
  var SKY = window.SkyClock || null, skyHour = null, skyCtx = null, skyLast = 0, skyHemi = null, skySun = null;
  function nowHour() { var q = parseFloat(Q.get('hour')); return isFinite(q) ? q : (SKY ? SKY.dubaiHour(new Date()) : 12); }
  function skyNow() { return SKY ? SKY.at(skyHour == null ? nowHour() : skyHour) : null; }
  function paintSky(x, S) {
    var T = S ? { top: SKY.css(S.top), mid: SKY.css(S.mid), bot: SKY.css(S.bot), hz: SKY.mix(S.haze, S.haze, 0), lit: S.litThr, dim: S.dim, bld: S.bld, glass: S.glass } : { top: '#8fbbe6', mid: '#cfe3f4', bot: '#eef5fb', lit: 0.82, dim: 0, bld: 0, glass: 0xd2e6fa, hz: 0xeef5fb };
    function tint(c) { if (!S || !S.dim) { return c; } var n = parseInt(c.slice(1), 16); return SKY.css(SKY.mix(n, T.bld, T.dim)); }
    function rgb(n) { return ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255); }
    x.clearRect(0, 0, 1024, 512);
    var g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, T.top); g.addColorStop(0.6, T.mid); g.addColorStop(1, T.bot); x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
    function hz(n) { return (Math.sin(n * 127.1) * 43758.5453) % 1; } function r(n) { var v = hz(n); return v < 0 ? v + 1 : v; }
    [[0, 150, 0.35, '#9db6cf', 38, 70, 50], [1, 110, 0.55, '#7f9bb8', 46, 120, 85], [2, 80, 0.8, '#5f7c9c', 56, 190, 120]].forEach(function (L) {
      var layer = L[0], x0 = -20, i = 0; while (x0 < 1040) { var w = L[4] + r(i * 3 + layer * 71) * L[4] * 0.9, h = L[5] + r(i * 5 + layer * 13) * L[6] * 1.0 + (L[1] > 100 ? 0 : 0), bx = x0, by = 512 - h;
        x.fillStyle = tint(L[3]); x.fillRect(bx, by, w, h + 2);
        x.fillStyle = 'rgba(255,255,255,' + (0.1 + 0.08 * layer) + ')'; x.fillRect(bx, by, w * 0.18, h);                       /* sun-lit edge */
        x.fillStyle = 'rgba(20,40,70,.14)'; x.fillRect(bx + w * 0.82, by, w * 0.18, h);                                     /* shaded edge */
        if (r(i * 7 + layer) > 0.7) { x.fillStyle = tint(L[3]); x.fillRect(bx + w * 0.4, by - 14 - r(i) * 12, w * 0.08, 16 + r(i) * 12); }  /* antenna */
        var cols = Math.max(2, Math.floor(w / 11)), rows = Math.floor(h / 15);
        for (var rr = 1; rr < rows; rr++) { for (var cc = 0; cc < cols; cc++) { var on = r(i * 31 + rr * 7 + cc * 3 + layer) > T.lit; x.fillStyle = on ? 'rgba(255,226,150,' + (0.55 + 0.1 * layer) + ')' : 'rgba(' + rgb(T.glass) + ',' + (0.22 + 0.06 * layer) + ')'; x.fillRect(bx + 4 + cc * (w - 8) / cols, by + 6 + rr * 15, Math.max(3, (w - 8) / cols - 3), 7); } }
        x0 += w + 3 + r(i * 9) * 10; i++; }
      var hg = x.createLinearGradient(0, 512 - L[5] - L[6] - 20, 0, 512); hg.addColorStop(0, 'rgba(' + rgb(T.hz) + ',0)'); hg.addColorStop(1, 'rgba(' + rgb(T.hz) + ',' + (0.5 - 0.17 * layer) + ')'); x.fillStyle = hg; x.fillRect(0, 512 - L[5] - L[6] - 20, 1024, L[5] + L[6] + 20);   /* haze */
    });
  }
  skyHour = nowHour();
  var skyTex = cv(1024, 512, function (x) { skyCtx = x; paintSky(x, skyNow()); });

  /* base intensities are the daytime values, the clock only scales them (never below half) */
  var WARM = new THREE.Color(0xffd7a0), FILL = new THREE.Color(0xd5e4ff);
  /* With post.js the whole picture, background included, goes through the tone mapper (the direct path leaves the background untouched). So the background and fog colour are
     pre-compensated: find the linear value x whose ACES result is the wanted colour, and the sky shows the same colour as before. Same maths as three r160 ACESFilmicToneMapping. */
  function acesFwd(r, g, b, ex) {
    var k = ex / 0.6; r *= k; g *= k; b *= k;
    var x = 0.59719 * r + 0.35458 * g + 0.04823 * b, y = 0.07600 * r + 0.90834 * g + 0.01566 * b, z = 0.02840 * r + 0.13383 * g + 0.83777 * b;
    function f(v) { var a = v * (v + 0.0245786) - 0.000090537, d = v * (0.983729 * v + 0.4329510) + 0.238081; return a / d; }
    x = f(x); y = f(y); z = f(z);
    return [1.60475 * x - 0.53108 * y - 0.07367 * z, -0.10208 * x + 1.10813 * y - 0.00605 * z, -0.00327 * x - 0.07276 * y + 1.07602 * z];
  }
  function bgThroughAces(col) {
    var ex = renderer.toneMappingExposure, t = [col.r, col.g, col.b], x = t.slice(), i, c;
    for (i = 0; i < 40; i++) { var o = acesFwd(x[0], x[1], x[2], ex); for (c = 0; c < 3; c++) { x[c] = Math.max(0, x[c] + (t[c] - o[c]) * 1.2); } }
    col.setRGB(x[0], x[1], x[2]);
  }
  function skyApply() {
    var S = skyNow(); if (!S) { return; }
    POSTK = 0.25 + 0.75 * Math.max(0, Math.min(1, (S.hemiK - 0.5) / 0.5));
    ENVK = ENV0 * (0.25 + 0.75 * Math.max(0, Math.min(1, (S.hemiK - 0.5) / 0.5))); /* reflections follow the sky clock so night stays dark */
    if (skyHemi) { skyHemi.intensity = LK.hemi * S.hemiK; skyHemi.color.setHex(S.hemiHex); if (FX) { skyHemi.color.lerp(FILL, 0.3); } }
    if (skySun) { skySun.intensity = LK.sun * S.sunK; skySun.color.setHex(S.sunHex); if (FX) { skySun.color.lerp(WARM, 0.3); } }
    if (scene && scene.background && scene.background.setHex) { scene.background.setHex(S.bgHex); if (PP) { bgThroughAces(scene.background); } if (scene.fog) { scene.fog.copy ? scene.fog.color.copy(scene.background) : scene.fog.color.setHex(S.bgHex); } }
  }
  function skyRefresh(force) {
    if (!SKY || !skyCtx) { return; }
    var now = Date.now(); if (!force && now - skyLast < 60000) { return; } skyLast = now;
    var h = nowHour(); if (!force && skyHour != null && Math.abs(h - skyHour) < 0.01) { return; }
    skyHour = h; paintSky(skyCtx, skyNow()); skyTex.needsUpdate = true; skyApply();
  }
  /* Soft contact shadows and floor shading. Plain textured planes, so they cost almost nothing and show on phones where real shadows are off. */
  var softTex = cv(64, 64, function (x) { var g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(0,0,0,0.85)'); g.addColorStop(0.5, 'rgba(0,0,0,0.38)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  function blob(parent, x, z, sx, sz, op, y) {
    var m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: softTex, transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y == null ? 0.012 : y, z); m.scale.set(sx, sz, 1); m.userData.contact = true; parent.add(m); return m;
  }
  var aoTex = cv(512, 256, function (x) {
    x.fillStyle = '#fff'; x.fillRect(0, 0, 512, 256);
    for (var i = 0; i < 46; i++) { var cx = (Math.abs(Math.sin(i * 12.9)) * 512), cy = (Math.abs(Math.sin(i * 78.2)) * 256), rd = 40 + Math.abs(Math.sin(i * 3.7)) * 70, g = x.createRadialGradient(cx, cy, 0, cx, cy, rd), k = (i % 2 ? 0.07 : 0.05); g.addColorStop(0, i % 3 ? 'rgba(90,60,30,' + k + ')' : 'rgba(255,255,255,' + k * 1.4 + ')'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 512, 256); }
    var e = 34; [[0, 0, 512, e, 0, 0, 0, e], [0, 256 - e, 512, e, 0, 256, 0, 256 - e], [0, 0, e, 256, 0, 0, e, 0], [512 - e, 0, e, 256, 512, 0, 512 - e, 0]].forEach(function (b) { var g = x.createLinearGradient(b[4], b[5], b[6], b[7]); g.addColorStop(0, 'rgba(60,40,20,0.34)'); g.addColorStop(1, 'rgba(60,40,20,0)'); x.fillStyle = g; x.fillRect(b[0], b[1], b[2], b[3]); });   /* wall-edge occlusion */
  });
  /* Local observed completed handoffs only. Demo walks never persist. */
  var trafficStore = null, trafficView = null, trafficLast = 0;
  function trafficInit() {
    if (trafficStore || !window.OfficeTraffic) { return; }
    var storage; try { storage = window.localStorage; } catch (e) { storage = { getItem: function () { return null; }, setItem: function () {} }; }
    trafficStore = OfficeTraffic.createStore(storage, Date.now, function (id) { return Object.prototype.hasOwnProperty.call(staffBy, id); });
    trafficView = OfficeTraffic.createView(THREE, trafficStore, segPoints, document.body);
    trafficView.onchange = trafficRefresh;
    if (window.Office3D) { Office3D.addAvoid('#traffic-note'); }
  }
  function trafficRefresh() { if (trafficView && G && curFloor) { trafficView.rebuild(curFloor, G, DEMO); trafficLast = Date.now(); } }
  function trafficComplete(w) {
    if (DEMO || !w.trafficReal || !trafficStore || w.trafficRecorded) { return; }
    w.trafficRecorded = true;
    if (trafficStore.record(w.who, w.to, (w.main || w.legs[0]).segs)) { trafficRefresh(); }
  }
  /* ---------- data ---------- */
  var feed = null, floorOf = {}, staffBy = {};
  function loadFeed(cb) { fetch('../feed.json?t=' + Date.now()).then(function (r) { return r.json(); }).then(function (f) { return window.NextRoster ? NextRoster.load(f) : f; }).then(function (f) { if (window.NextLive) { NextLive.apply(f); } setFeed(f); if (cb) { cb(); } }).catch(function () { if (cb) { cb(); } }); }
  function isFem(s) { if (s.g) { return s.g === 'f'; } var n = String(s.name || '').replace(/\s*\(.*$/, ''); return FEMALE.indexOf(' ' + n + ' ') >= 0; }
  function setFeed(f) {
    feed = f; staffBy = {}; floorOf = {};
    (f.departments || []).forEach(function (d) { floorOf[d.id] = d.floor || DEFAULT_FLOOR[d.id] || 0; });
    f.staff.forEach(function (s) { staffBy[s.id] = s; s.floor = floorOf[s.dept] || DEFAULT_FLOOR[s.dept] || 1; });
    staffBy.reem = { id: 'reem', name: 'ريم', title: 'المديرة', dept: 'exec', floor: 9, g: 'f', state: '' };
    if (!f.roster) { staffBy.owner = { id: 'owner', name: 'المالك', title: 'صاحب الشغل', dept: 'exec', floor: 9, g: 'm', state: '' }; } /* roster mode: the owner seat stays empty */
    trafficInit(); buildPicker(); if (curFloor) { updateStates(); }
    if (!DEMO) { feedTasks(f); }
  }
  function eff(s) { if (!s.state) { return ''; } var t = Date.parse(s.time || ''); if (!t || Date.now() - t > (s.state === 'running' || s.state === 'waiting' ? 7200000 : 86400000)) { return ''; } return s.state; } /* same rule as ui-core: running and waiting need a sign in the last 2h; done and blocked last 24h */
  var seenDone = null, hopCount = 0;
  function doneOf(t) { var n = 0; (t.chain || []).forEach(function (c) { if (c && c.state === 'done') { n++; } }); return n; }
  function hopPhrase(role) { var r = String(role || ''); return r === 'manager' ? 'الشغل خلص، سلّمته للمديرة' : (/^review/.test(r) ? 'خلصت، راجعه لو سمحت' : 'خلصت، خد الشغل'); }
  /* no free text from the public feed on screen: bubbles use canned phrases, shown only when a handoff really happened */
  function canned(h) { return DEMO ? (h.say || '') : (h.to === 'owner' ? 'جاهز للاعتماد' : (h.to === 'reem' ? 'للمراجعة النهائية' : 'خلصت، راجع من فضلك')); }
  function feedTasks(f) {
    var tasks = Array.isArray(f.tasks) ? f.tasks : [], first = seenDone === null; if (first) { seenDone = {}; }
    var shown = null;
    tasks.forEach(function (t) {
      if (!t || !t.id || !Array.isArray(t.chain)) { return; }
      var n = doneOf(t), prev = seenDone[t.id]; seenDone[t.id] = n;
      var open = t.chain.some(function (c) { return c && c.state !== 'done'; }); if (open && !shown) { shown = t; }
      if (first || prev === undefined || n <= prev || n < 2) { return; }
      var a = t.chain[n - 2], b = t.chain[n - 1]; if (!a || !b || !staffBy[a.who] || !staffBy[b.who]) { return; }
      var say = hopPhrase(b.role);
      hopCount++; if (curFloor) { startWork({ trafficReal: true, from: a.who, to: b.who, say: say, tag: String(t.title || '') }); }
    });
    if (shown) { var names = shown.chain.map(function (c) { return (staffBy[c.who] || {}).name || String(c.who); }), act = doneOf(shown); showChain(String(shown.title || ''), names, Math.min(act, names.length - 1)); }
  }
  function floorStaff(n) { var out = []; Object.keys(staffBy).forEach(function (k) { var s = staffBy[k]; if (s.floor === n && s.dept !== 'exec') { out.push(s); } }); return out; }
  function floorDept(n) { var d = null; Object.keys(floorOf).forEach(function (k) { if (floorOf[k] === n) { d = k; } }); return n === 9 ? 'exec' : d; }

  /* ---------- characters: one family (Suit_Male / Suit_Female, same rig, same clips) ---------- */
  var charsReady = true, charWaiters = [];
  function initChars() { charWaiters.forEach(function (f) { f(); }); charWaiters = []; }
  function whenChars(f) { if (charsReady) { f(); } else { charWaiters.push(f); } }
  var looks = {};
  function lookOf(s, idx) { /* unique per person: distinct (skin, hair, suit, shirt, build) tuples within the shared palette */
    var f = isFem(s), h = hs(s.id), L0 = { f: f };
    L0.skin = PAL.skin[(idx * 7 + h % 2) % 6]; L0.hair = (f ? PAL.hairF : PAL.hairM)[(idx * 3 + (h >> 2)) % 5]; L0.suit = PAL.suit[(idx * 3 + (h >> 3)) % 8];
    L0.shirt = (f ? PAL.shirtF : PAL.shirtM)[(h >> 4) % 4]; L0.acc = PAL.accent[(h >> 5) % 4];
    L0.height = (f ? 1.60 : 1.74) + ((h >> 6) % 9) * 0.012; L0.wide = 0.86 + ((h >> 7) % 8) * 0.02;
    return L0;
  }
  function makeOwn(s, idx) {
    var f = isFem(s), lk = lookOf(s, idx || 0), h = hs(s.id), P = window.CharPalette;
    var suit = s.id === 'reem' ? 0x3a2342 : (s.id === 'owner' ? 0x14161b : P.SU[((idx || 0) * 3 + (h >> 3)) % P.SU.length]);
    var root = window.makeChar({ g: f ? 'f' : 'm', seed: (idx || 0) + (h % 3), fv: h % 7, skin: lk.skin, hair: lk.hair, suit: suit, hairStyle: (f ? ['long', 'bob', 'bun', 'pony'] : ['short', 'side', 'crop', 'wave'])[((idx || 0) + (h >> 2)) % 4] });
    var sc = (lk.height / 1.76) * 1.12; root.scale.set(sc * (0.94 + ((h >> 7) % 6) * 0.025), sc, sc * (0.94 + ((h >> 7) % 6) * 0.025));
    var grp = new THREE.Group(); grp.add(root); blob(grp, 0, 0, 1.15, 1.15, 0.55, 0.016); var a = { s: s, grp: grp, inst: root, own: true, acts: {}, mode: '', look: lk, el: null, t: 0, pm: 'stand' };
    a.mixer = { update: function (dt) { a.t += dt; root.pose(a.pm, a.t); }, stopAllAction: function () {} }; root.pose('stand', 0);
    return a;
  }
  function makeActor(s, idx) {
    return makeOwn(s, idx);
  }
  function setMode(a, mode) {
    if (a.mode === mode) { return; }
    if (true) { a.mode = mode; a.pm = mode === 'sit' ? 'sit' : (mode === 'stwork' ? 'stwork' : (mode === 'walkc' ? 'carry' : (mode === 'walk' ? 'walk' : 'stand'))); a.mixer.update(0); return; }
  }

  /* ---------- floor scene ---------- */
  var tvAsp = 0, curFloor = 0, G = null, actors = {}, slotsBy = {}, FL = null, ST = null, camS = { tx: 0, ty: 1, tz: 0, yaw: 0, pitch: 0.4, dist: 20, fov: 55 }, camT = null, camU = null, userT = -1e9, labels = [];
  function grabCam() { if (!camU) { camU = {}; for (var p in camS) { camU[p] = camS[p]; } } }
  var OFS = { y: -0.02, z: 0 };
  function B(par, w, h, d, mat, x, y, z) { var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = !COARSE; m.receiveShadow = true; par.add(m); return m; }
  function disposeG(g) { g.traverse(function (o) { if (o.geometry) { o.geometry.dispose(); } }); }
  function layoutFor(n, count) {
    var v = n === 9 ? 'exec' : 'rows', cols = Math.min(Math.max(count, 1), n === 8 ? 5 : 4);
        var rows = Math.ceil(Math.max(count, 1) / cols); if (v === 'pods' && rows % 2) { rows++; }
    var F = { n: n, v: v, cols: cols, rows: rows, count: count, windowLeft: false, glassBoth: n === 2, floorKind: n % 3 === 0 ? 'dark' : 'wood', zx0: 5.4, zz0: 3.0 };
    F.W = F.zx0 + cols * PXc + 2.6;
    F.D = v === 'pods' ? F.zz0 + (rows / 2) * 5.8 + 3.4 : F.zz0 + rows * PZ + 3.4; F.D = Math.max(F.D, 13.5);
    if (n === 9) { F.W = 36; F.D = 14; }
    return F;
  }
  function buildFloor(n) {
    var prevN = curFloor; pend = []; ext = []; curGlass = null; EL.doors = []; EL.car = null;
    if (G) { scene.remove(G); disposeG(G); }
    Object.keys(actors).forEach(function (k) { removeActorLabel(actors[k]); }); actors = {}; slotsBy = {};
    labels.forEach(rm); labels = [];
    G = new THREE.Group(); scene.add(G);
    var dept = floorDept(n), list = n === 9 ? [] : floorStaff(n), F = layoutFor(n, list.length); FL = F;
    var W = F.W, D = F.D, acc = ACC[dept] || 0x3a7bd5;
    stairGeom(F, n);
    /* floor with a hole where the flight from below comes up */
    var sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(W, 0); sh.lineTo(W, D); sh.lineTo(0, D); sh.lineTo(0, 0);
    var H0 = n > 1 ? holeOf(n) : null; holesOf(n).forEach(function (H) { var hole = new THREE.Path(); hole.moveTo(H.x0, H.z0); hole.lineTo(H.x0, H.z1); hole.lineTo(H.x1, H.z1); hole.lineTo(H.x1, H.z0); hole.lineTo(H.x0, H.z0); sh.holes.push(hole); });
    var fm = floorMat(1 / 3); fm.side = THREE.DoubleSide;
    var fl = new THREE.Mesh(new THREE.ShapeGeometry(sh), fm); fl.rotation.x = Math.PI / 2; fl.receiveShadow = true; G.add(fl);
    (function () { var at = aoTex.clone(); at.needsUpdate = true; at.wrapS = at.wrapT = THREE.ClampToEdgeWrapping; at.repeat.set(1 / W, 1 / D); var ao = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ map: at, transparent: true, blending: THREE.MultiplyBlending, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); ao.rotation.x = Math.PI / 2; ao.position.y = 0.004; ao.userData.floorShade = true; G.add(ao); })();
    if (H0) { var pit = new THREE.Mesh(new THREE.PlaneGeometry(H0.x1 - H0.x0, H0.z1 - H0.z0), M(0x15171c, 1)); pit.rotation.x = -Math.PI / 2; pit.position.set((H0.x0 + H0.x1) / 2, -WH, (H0.z0 + H0.z1) / 2); G.add(pit); }
    var ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), M(0x6aa85a, 1)); ground.rotation.x = -Math.PI / 2; ground.position.set(W / 2, -(n - 1) * WH - 0.06, D / 2); G.add(ground);
    var e0 = G.children.length;
    (function () { var pm = M(0xeceae4, 0.8), t = 0.35, h = 0.55, X0 = -0.6, X1 = W + 0.6, Z0 = -0.6, Z1 = D + 0.6;
      B(G, X1 - X0 + t, h, t, pm, (X0 + X1) / 2, h / 2 - 0.05, Z1); B(G, X1 - X0 + t, h, t, pm, (X0 + X1) / 2, h / 2 - 0.05, Z0); B(G, t, h, Z1 - Z0, pm, X0, h / 2 - 0.05, (Z0 + Z1) / 2); B(G, t, h, Z1 - Z0, pm, X1, h / 2 - 0.05, (Z0 + Z1) / 2);
      var ter = new THREE.Mesh(new THREE.PlaneGeometry(W + 1.2, D + 1.2), M(0xcfd3d8, 0.95)); ter.rotation.x = -Math.PI / 2; ter.position.set(W / 2, -0.04, D / 2); G.add(ter); })();
    for (var q0 = e0; q0 < G.children.length; q0++) { ext.push(G.children[q0]); }
    var wm = new THREE.MeshStandardMaterial({ map: plasterTex, color: 0xece8e0, roughness: 0.92 }), trim = M(0xf4f2ee, 0.6);
    function windowWall(len, mode) {
      var g = new THREE.Group(); G.add(g); var nw = Math.floor((len - 2) / 3.4);
      B(g, len, 0.9, 0.3, wm, len / 2, 0.45, 0); B(g, len, WH - 3.5, 0.3, wm, len / 2, WH - (WH - 3.5) / 2, 0);
      for (var i = 0; i <= nw; i++) { B(g, 0.18, 2.6, 0.3, trim, 1 + i * (len - 2) / nw, 2.2, 0.02); }
      var gl = new THREE.Mesh(new THREE.PlaneGeometry(len - 1.6, 2.6), new THREE.MeshBasicMaterial({ map: skyTex })); gl.position.set(len / 2, 2.2, -0.12); g.add(gl);
      var s2 = new THREE.Mesh(new THREE.PlaneGeometry(len + 60, 40), new THREE.MeshBasicMaterial({ map: skyTex })); s2.position.set(len / 2, 14, -30); g.add(s2);
      B(g, len, 0.12, 0.35, M(0x7a5a3a), len / 2, 0.06, 0.2);
      if (mode === 'back') { g.position.set(0, 0, 0); } else { g.rotation.y = -Math.PI / 2; g.position.set(0, 0, D); }
    }
    var e1 = G.children.length;
    if (F.glassBoth) { windowWall(W, 'back'); windowWall(D, 'left'); } else if (F.windowLeft) { windowWall(D, 'left'); B(G, W, WH, 0.3, wm, W / 2, WH / 2, 0); } else { windowWall(W, 'back'); B(G, 0.3, WH, D, wm, 0, WH / 2, D / 2); }
    for (var q1 = e1; q1 < G.children.length; q1++) { ext.push(G.children[q1]); }
    B(G, 0.3, WH, D, wm, W, WH / 2, D / 2);
    skyHemi = new THREE.HemisphereLight(0xf2f6ff, 0xc9a77c, LK.hemi); G.add(skyHemi);
    var sun = new THREE.DirectionalLight(0xfff4e2, LK.sun); skySun = sun; sun.position.set(W * 0.7, 14, -8); sun.target.position.set(W / 2, 0, D / 2); G.add(sun, sun.target); skyApply();
    if (!COARSE && !(QG && QG.tier() >= 4)) { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); var sc = sun.shadow.camera; sc.left = -W; sc.right = W; sc.top = D; sc.bottom = -D; sc.near = 1; sc.far = 60; sun.shadow.bias = -0.0004; }
    stairBuild(G, n); elevBuild(G, n); buildShell(G, n, F); buildSurround(G, n, F);
    if (F.v === 'exec') { buildExec(G, F); } else { buildDesks(G, F, list, acc, dept); buildLounge(G, F); buildExtras(G, F); }
    buildTV(G, F);
    if (prevN && prevN !== n && !SNAP) { camS.ty += (prevN - n) * WH; }
    curFloor = n; elevCar(G); elUpdate(0); updatePickerOn(); trafficRefresh();
    whenChars(function () { if (curFloor === n) { spawnFloorActors(n); resumeWalks(); } });
    logHead = 'الدور ' + n + ' · ' + (SHORT[dept] || ''); renderLog();
  }

  /* inner stairwell, same place on every floor. One straight flight per floor gap: base at z0 (floor f), top at z1 (floor f+1). */
  function stairGeom(F, n) {
    var cz = F.D / 2, x0 = 0.4, x1 = 3.4, z0 = cz - 3.2, z1 = cz + 3.2;
    ST = { x0: x0, x1: x1, z0: z0, z1: z1, cz: cz, rise: WH, fx: 1.7, lane: 2.7, bz: z0 + 0.4, tz: z1 - 0.4, door: { x: x1 + 0.6, z: cz }, corridorX: x1 + 1.4, n: n, wk: 3.05, el: { x0: 0.5, x1: 3.1, z0: z1 + 0.35, z1: z1 + 2.85, cz: z1 + 1.6 } };
  }
  /* one continuous zig-zag: the flight from floor k to k+1 runs bz->tz when k is odd and tz->bz when k is even, in its own lane, so each flight ends where the next one starts */
  function odd(k) { return k % 2 === 1; }
  function lane(k) { return odd(k) ? 0.95 : 2.2; }
  function endA(k) { return odd(k) ? ST.bz : ST.tz; }
  function endB(k) { return odd(k) ? ST.tz : ST.bz; }
  function outZ(z) { return z > ST.cz ? z + 0.2 : z - 0.2; }
  var EL = { f: 5, goal: 5, res: null, doors: [], car: null, speed: 0.55 };
  function elHole() { return { x0: ST.el.x0, x1: ST.el.x1, z0: ST.el.z0, z1: ST.el.z1 }; }
  function holesOf(k) { return k > 1 ? [holeOf(k), elHole()] : []; }
  function holeOf(k) { /* opening in the slab of floor k for the flight coming up from k-1 */
    var f = k - 1, x = lane(f), B = endB(f), za = B > ST.cz ? B - 2.4 : B + 2.4;
    return { x0: x - 0.55, x1: x + 0.55, z0: Math.min(za, B), z1: Math.max(za, B) };
  }
  function stairBuild(g, k) {
    var cm = M(0xf1efe9, 0.9), wood = M(0x8a5a3c, 0.6), rail = M(0x23262c, 0.4, 0.4), glass = new THREE.MeshPhysicalMaterial({ color: 0xcfeeff, transparent: true, opacity: 0.12, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false });
    var cz = ST.cz, steps = 20, zA = endA(k), zB = endB(k), sg = zB > zA ? 1 : -1, len = Math.abs(zB - zA), run = len / steps, fx = lane(k);
    var wallM = new THREE.MeshPhysicalMaterial({ color: 0xcfeeff, transparent: true, opacity: 0.16, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false }); B(g, 0.2, WH - 0.4, ST.z1 - ST.z0, wallM, ST.x0, WH / 2 - 0.2, cz); B(g, ST.x1 - ST.x0, WH - 0.4, 0.2, wallM, (ST.x0 + ST.x1) / 2, WH / 2 - 0.2, ST.z0); B(g, ST.x1 - ST.x0, WH - 0.4, 0.2, wallM, (ST.x0 + ST.x1) / 2, WH / 2 - 0.2, ST.z1);
    var gz0 = cz - 0.9, gz1 = cz + 0.9;
    B(g, 0.1, 1.1, gz0 - ST.z0, glass, ST.x1, 0.6, (ST.z0 + gz0) / 2); B(g, 0.1, 1.1, ST.z1 - gz1, glass, ST.x1, 0.6, (gz1 + ST.z1) / 2);
    B(g, 0.14, 1.3, 0.14, rail, ST.x1, 0.65, gz0); B(g, 0.14, 1.3, 0.14, rail, ST.x1, 0.65, gz1); B(g, 0.12, 0.08, gz0 - ST.z0, rail, ST.x1, 1.25, (ST.z0 + gz0) / 2); B(g, 0.12, 0.08, ST.z1 - gz1, rail, ST.x1, 1.25, (gz1 + ST.z1) / 2);
    B(g, 0.12, 0.45, 2.0, M(0xf0762a, 0.5), ST.x1, 3.0, cz);
    B(g, 3.0, 0.1, 6.4, M(0xb9bec6, 0.7), 1.9, 0.0, cz).visible = false;
    if (k < 9) {
      for (var i = 0; i < steps; i++) { var y = (i + 1) * ST.rise / steps, zc = zA + sg * (i + 0.5) * run; B(g, 1.0, 0.08, run * 1.02, wood, fx, y - 0.04, zc); B(g, 1.0, ST.rise / steps, 0.03, M(0x5b3a26), fx, y - ST.rise / steps / 2, zc - sg * run / 2); }
      var th = Math.atan2(ST.rise, len), sl = Math.sqrt(len * len + ST.rise * ST.rise), sm = M(0x9a8472, 0.8);
      var sb = B(g, 1.0, 0.16, sl, sm, fx, ST.rise / 2 - 0.15, cz); sb.rotation.x = -sg * th;
      [-0.52, 0.52].forEach(function (q) { var ss = B(g, 0.06, 0.3, sl, M(0xd9d4ca, 0.8), fx + q, ST.rise / 2 - 0.1, cz); ss.rotation.x = -sg * th; });
      B(g, 0.05, 0.05, len, rail, fx - 0.55, 1.0, cz); B(g, 0.05, 0.05, len, rail, fx + 0.55, 1.0, cz);
      B(g, 0.04, 1.0, 0.04, rail, fx - 0.55, 0.5, zA); B(g, 0.04, 1.0, 0.04, rail, fx + 0.55, 0.5, zA);
    }
    /* rails around the floor opening and the landing */
    if (k > 1) { var H = holeOf(k), far = endB(k - 1) > ST.cz ? H.z0 : H.z1;
      B(g, H.x1 - H.x0 + 0.2, 0.05, 0.05, rail, (H.x0 + H.x1) / 2, 0.95, far); B(g, 0.05, 0.05, H.z1 - H.z0, rail, H.x0 - 0.05, 0.95, (H.z0 + H.z1) / 2); B(g, 0.05, 0.05, H.z1 - H.z0, rail, H.x1 + 0.05, 0.95, (H.z0 + H.z1) / 2);
      B(g, 0.04, 0.95, 0.04, rail, H.x0 - 0.05, 0.48, far); B(g, 0.04, 0.95, 0.04, rail, H.x1 + 0.05, 0.48, far); }
    var sign = cv(256, 64, function (x) { x.fillStyle = '#23262c'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#fff'; x.font = '600 34px system-ui'; x.textAlign = 'center'; x.fillText(EN.isAr && EN.isAr() ? 'السلّم' : 'Stairs', 128, 44); });
    var sp = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.45), new THREE.MeshBasicMaterial({ map: sign })); sp.position.set(ST.x1 + 0.13, 2.2, cz); sp.rotation.y = Math.PI / 2; g.add(sp);
  }
  function elevBuild(g, k) {
    var e = ST.el, wm = new THREE.MeshPhysicalMaterial({ color: 0xcfeeff, transparent: true, opacity: 0.16, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false }), dm = new THREE.MeshPhysicalMaterial({ color: 0xdff3ff, transparent: true, opacity: 0.35, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false }), fr = M(0xf0762a, 0.5), h = WH - 0.4;
    B(g, 0.1, h, e.z1 - e.z0, wm, e.x0, h / 2, e.cz); B(g, e.x1 - e.x0, h, 0.1, wm, (e.x0 + e.x1) / 2, h / 2, e.z0); B(g, e.x1 - e.x0, h, 0.1, wm, (e.x0 + e.x1) / 2, h / 2, e.z1);
    B(g, 0.14, 0.14, e.z1 - e.z0 + 0.1, fr, e.x1, 2.8, e.cz); B(g, 0.14, 2.8, 0.14, fr, e.x1, 1.4, e.z0); B(g, 0.14, 2.8, 0.14, fr, e.x1, 1.4, e.z1);
    var a = B(g, 0.06, 2.6, 0.65, dm, e.x1, 1.3, e.cz - 0.33), b = B(g, 0.06, 2.6, 0.65, dm, e.x1, 1.3, e.cz + 0.33);
    EL.doors.push({ k: k, a: a, b: b, cz: e.cz });
  }
  function elevCar(g) {
    var e = ST.el, car = new THREE.Group(), gm = new THREE.MeshPhysicalMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.3, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false }), fr = M(0xf0762a, 0.5), steel = M(0xb9bec6, 0.4, 0.5), cx = 1.8, cz = e.cz;
    B(car, 2.2, 0.12, 2.1, steel, cx, 0.06, cz); B(car, 2.2, 0.1, 2.1, steel, cx, 2.6, cz); B(car, 0.06, 2.5, 2.1, gm, cx - 1.1, 1.3, cz); B(car, 2.2, 2.5, 0.06, gm, cx, 1.3, cz - 1.05); B(car, 2.2, 2.5, 0.06, gm, cx, 1.3, cz + 1.05);
    [[-1.1, -1.05], [-1.1, 1.05], [1.1, -1.05], [1.1, 1.05]].forEach(function (q) { B(car, 0.08, 2.6, 0.08, fr, cx + q[0], 1.3, cz + q[1]); });
    B(car, 1.4, 0.05, 0.05, new THREE.MeshBasicMaterial({ color: 0xfff1c4 }), cx - 0.4, 2.52, cz); B(car, 0.05, 0.9, 1.6, steel, cx - 1.05, 1.1, cz);
    car.position.y = (EL.f - curFloor) * WH; G.add(car); EL.car = car;
  }
  function elUpdate(dt) {
    if (EL.goal !== EL.f && !EL.ride) { var st = EL.speed * dt, d = EL.goal - EL.f; EL.f = Math.abs(d) <= st ? EL.goal : EL.f + Math.sign(d) * st; }
    if (EL.car) { EL.car.position.y = (EL.f - curFloor) * WH + 0.02; }
    EL.doors.forEach(function (d) { var o = elOpen(d.k); d.a.position.z = d.cz - 0.33 - o * 0.62; d.b.position.z = d.cz + 0.33 + o * 0.62; });
  }
  function elOpen(k) { return Math.max(0, Math.min(1, (0.55 - Math.abs(EL.f - k) * WH) / 0.4)); }
  function buildDesks(g, F, list, acc, dept) {
    var zx0 = F.zx0, zz0 = F.zz0, cols = F.cols, rows = F.rows;
    var zw = cols * PXc + 1.0, zd = F.v === 'pods' ? (rows / 2) * 5.8 : rows * PZ - 0.2;
    var zone = new THREE.Mesh(new THREE.PlaneGeometry(zw, zd), new THREE.MeshStandardMaterial({ color: 0xbfb5a2, transparent: true, opacity: 0.92, roughness: 0.92 })); zone.rotation.x = -Math.PI / 2; zone.position.set(zx0 - 0.4 + zw / 2, 0.012, zz0 - 0.4 + zd / 2); G.add(zone);
    var edge = new THREE.Mesh(new THREE.PlaneGeometry(zw, 0.14), new THREE.MeshStandardMaterial({ color: 0x3a7bd5, roughness: 0.7 })); edge.rotation.x = -Math.PI / 2; edge.position.set(zx0 - 0.4 + zw / 2, 0.014, zz0 - 0.4 + zd - 0.07); G.add(edge);   /* palette: walnut, warm stone, one blue accent */
    var title = (feed && feed.departments || []).filter(function (d) { return d.id === dept; })[0];
    var ztx = cv(768, 128, function (x) { var tt = EN.deptByName((title && title.name) || ''), fs = 60; x.direction = 'rtl'; x.textAlign = 'center'; x.fillStyle = 'rgba(255,255,255,.9)'; do { x.font = '700 ' + fs + 'px system-ui,"Noto Kufi Arabic"'; fs -= 4; } while (x.measureText(tt).width > 720 && fs > 20); x.fillText(tt, 384, 88); });
    /* floor name: a sign on the glass above the TV, centred (not on the floor) */
    var zt = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.4), new THREE.MeshBasicMaterial({ map: ztx, transparent: true, toneMapped: false })); zt.position.set(tvX(F), 3.74, 0.27); B(G, 2.6, 0.44, 0.05, M(0x15181e, 0.5), tvX(F), 3.74, 0.22); zt.userData.floorSign = true; G.add(zt);
    var slots = [];
    if (F.v === 'rows') { for (var j = 0; j < rows; j++) { for (var i = 0; i < cols; i++) { slots.push({ x: zx0 + 1.2 + i * PXc + 0.7, z: zz0 + 1.0 + j * PZ, yaw: Math.PI }); } } }
    else { for (var pj = 0; pj < rows / 2; pj++) { for (var pi = 0; pi < cols; pi++) { var bx = zx0 + 1.2 + pi * PXc + 0.7, bz = zz0 + 1.1 + pj * 5.8; slots.push({ x: bx, z: bz, yaw: 0 }); slots.push({ x: bx, z: bz + 3.3, yaw: Math.PI }); } } }
    slots.forEach(function (s, idx) { var dir = s.yaw === 0 ? 1 : -1; s.deskZ = s.z - dir * 1.0; s.lane = s.z + dir * 1.7; s.stand = { x: s.x, z: s.z + dir * 1.0 }; if (idx < Math.max(list.length, 1)) { deskAt(g, s); } });
    slotsBy = {}; list.forEach(function (st, i) { if (slots[i]) { slotsBy[st.id] = slots[i]; slots[i].id = st.id; } });
    FL.slots = slots;
    var seen = {}; slots.forEach(function (s) { if (!s.id) { return; } var k = s.lane.toFixed(1); if (seen[k]) { return; } seen[k] = 1; var a = new THREE.Mesh(new THREE.PlaneGeometry(cols * PXc + 1, 0.8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12 })); a.rotation.x = -Math.PI / 2; a.position.set(zx0 + cols * PXc / 2 - 0.1, 0.02, s.lane); g.add(a); });
    var ca = new THREE.Mesh(new THREE.PlaneGeometry(0.9, FL.D - 3), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12 })); ca.rotation.x = -Math.PI / 2; ca.position.set(ST.corridorX, 0.02, FL.D / 2); g.add(ca);
    slots.forEach(function (s) { if (!s.id) { return; } if (Math.abs(s.x - tvX(F)) < 3.4) { return; } pend.push(B(g, 0.02, 1.0, 0.02, M(0x222), s.x, WH - 0.5, s.deskZ)); var shd = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10, 0, Math.PI * 2, 0, Math.PI / 1.6), new THREE.MeshStandardMaterial({ color: 0xf6f2ea, emissive: 0xffe6b0, emissiveIntensity: 0.6, side: THREE.DoubleSide })); shd.position.set(s.x, WH - 1.1, s.deskZ); g.add(shd); pend.push(shd); });
  }
  /* One soft warm light pool per desk: additive gradient plane on the floor (a lamp over each seat), free on phones. */
  var poolTex = cv(128, 128, function (x) { var g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(255,238,205,0.9)'); g.addColorStop(0.55, 'rgba(255,230,190,0.32)'); g.addColorStop(1, 'rgba(255,230,190,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
  function lightPool(d) { var m = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 2.6), new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.rotation.x = -Math.PI / 2; m.position.set(0, 0.02, -0.35); m.userData.pool = true; d.add(m); }
  function deskAt(g, s) {
    var d = new THREE.Group(); d.position.set(s.x, 0, s.deskZ); d.rotation.y = s.yaw + Math.PI; g.add(d);
     blob(d, 0, 0.1, 2.2, 1.3, 0.62);
    B(d, 1.6, 0.08, 0.8, deskTopM, 0, 0.76, -0.12); B(d, 0.06, 0.74, 0.75, metalM, -0.73, 0.37, -0.12); B(d, 0.06, 0.74, 0.75, metalM, 0.73, 0.37, -0.12); B(d, 1.4, 0.3, 0.03, walnutPanelM, 0, 0.57, 0.26); lightPool(d);
    B(d, 0.62, 0.025, 0.42, M(0x2a2d33, 0.4, 0.5), 0, 0.82, 0.06);
    var lid = B(d, 0.5, 0.3, 0.02, M(0x9aa1ab), 0, 0.98, 0.2); lid.rotation.x = -0.35;
    var scr = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.36), new THREE.MeshBasicMaterial({ color: 0x4a90d9 })); scr.position.set(0, 1.04, 0.19); scr.rotation.x = -0.18; scr.rotation.y = Math.PI; d.add(scr); s.glowM = scr.material; scr.material.toneMapped = false; scr.material.color.setHex(0x23262c);
    /* the same colour on the back of the lid (a badge and a top edge), because the default camera sees laptops from behind */
    var bg = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.17), scr.material); bg.position.set(0, -0.01, 0.0115); lid.add(bg);
    var be = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.035), scr.material); be.position.set(0, 0.1325, 0.0115); lid.add(be);
    B(d, 0.52, 0.025, 0.19, M(0x15171b), 0, 0.83, -0.38); B(d, 0.075, 0.025, 0.12, M(0x15171b), 0.5, 0.83, -0.36);
    var lm = M(0xf0762a, 0.5); B(d, 0.1, 0.02, 0.1, lm, -0.62, 0.81, 0.15); var arm = B(d, 0.02, 0.45, 0.02, lm, -0.62, 1.02, 0.15); arm.rotation.z = 0.35; var hd = B(d, 0.22, 0.06, 0.12, lm, -0.5, 1.24, 0.15); hd.rotation.z = 0.35;
    var pot = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.1, 8), M(0xe8e4dc)); pot.position.set(0.62, 0.85, 0.15); d.add(pot); var lf = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), M(0x3f8f4a)); lf.position.set(0.62, 0.98, 0.15); d.add(lf);
    var cg = new THREE.Group(); cg.position.set(0, 0, -0.95); d.add(cg);
    var cs = M(0x6a7a94, 0.8), cb = M(0x4b5870, 0.8), cm = M(0xaab2bf, 0.4), bk = s.yaw === 0 ? 0.27 : -0.27;
    B(cg, 0.5, 0.07, 0.5, cs, 0, 0.43, 0); B(cg, 0.44, 0.36, 0.06, cb, 0, 0.7, bk); B(cg, 0.05, 0.1, 0.05, cm, 0, 0.5, bk * 0.9);
    [-1, 1].forEach(function (q) { B(cg, 0.04, 0.03, 0.3, cb, q * 0.27, 0.6, 0.0); B(cg, 0.03, 0.17, 0.03, cm, q * 0.27, 0.51, 0.0); });
    B(cg, 0.05, 0.3, 0.05, cm, 0, 0.25, 0); for (var sp = 0; sp < 5; sp++) { var spk = B(cg, 0.05, 0.03, 0.3, cm, 0, 0.07, 0); spk.position.x = Math.sin(sp * 1.2566) * 0.15; spk.position.z = Math.cos(sp * 1.2566) * 0.15; spk.rotation.y = sp * 1.2566; B(cg, 0.05, 0.04, 0.05, M(0x222), Math.sin(sp * 1.2566) * 0.29, 0.03, Math.cos(sp * 1.2566) * 0.29); }
  }
  function plant(g, x, z, s) { var p = new THREE.Group(); p.position.set(x, 0, z); g.add(p); var po = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * s, 0.22 * s, 0.5 * s, 12), M(0xe8e4dc)); po.position.y = 0.25 * s; po.castShadow = !COARSE; p.add(po); for (var i = 0; i < 6; i++) { var l = new THREE.Mesh(new THREE.SphereGeometry(0.28 * s, 10, 8), M(0x3f8f4a + i * 0x020200)); l.position.set(Math.cos(i * 1.1) * 0.2 * s, (0.7 + i * 0.12) * s, Math.sin(i * 1.1) * 0.2 * s); p.add(l); } }
  function buildLounge(g, F) {
    var LX = F.W - 4.0, LZ = F.D - 3.0; FL.lounge = { x: LX, z: LZ };
    var rug = new THREE.Mesh(new THREE.PlaneGeometry(6, 4.2), M(0xcfc5b4, 1)); rug.rotation.x = -Math.PI / 2; rug.position.set(LX, 0.015, LZ); g.add(rug);
    var tb = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.06, 24), M(0xf4f2ee, 0.4)); tb.position.set(LX, 0.72, LZ); g.add(tb); B(g, 0.1, 0.7, 0.1, M(0x333), LX, 0.36, LZ);
    [[-1.3, 0], [1.3, 0], [0, -1.3]].forEach(function (p) { var c = new THREE.Group(); c.position.set(LX + p[0], 0, LZ + p[1]); c.rotation.y = Math.atan2(-p[0], -p[1]) + Math.PI; g.add(c); B(c, 0.55, 0.08, 0.55, M(0xf2efe8), 0, 0.46, 0); B(c, 0.55, 0.6, 0.08, M(0xf2efe8), 0, 0.8, -0.28); });
    var sofa = new THREE.Group(); sofa.position.set(LX, 0, F.D - 0.9); g.add(sofa); var sm = M(0x2b3550); B(sofa, 2.8, 0.45, 1.0, sm, 0, 0.3, 0); B(sofa, 2.8, 0.7, 0.25, sm, 0, 0.7, 0.4); B(sofa, 0.28, 0.65, 1.0, sm, -1.4, 0.5, 0); B(sofa, 0.28, 0.65, 1.0, sm, 1.4, 0.5, 0);
    plant(g, F.W - 1, 1.4, 1.4); plant(g, 4.6, 1.6, 1.2);
  }
  function buildExtras(g, F) {
    var n = F.n;
    if (n % 3 === 0) { var sh = new THREE.Group(); sh.position.set(F.W - 0.5, 0, 2.4); g.add(sh); B(sh, 0.5, 2.2, 2.6, M(0x6b4a30), 0, 1.1, 0); for (var r = 0; r < 4; r++) { for (var k = 0; k < 8; k++) { B(sh, 0.3, 0.38, 0.2, M([0xd04a3a, 0x3a7bd0, 0xe0b040, 0x3fa070, 0x8a5ac0, 0xf2f2ec][(r + k * 2) % 6]), -0.16, 0.35 + r * 0.5, -1.0 + k * 0.3); } } }
    else if (n % 3 === 2) { B(g, 3.2, 1.6, 0.08, M(0xffffff, 0.3), F.W - 3, 1.7, 0.4); B(g, 3.3, 0.06, 0.12, M(0x555a66), F.W - 3, 0.88, 0.4); }
    else { B(g, 2.2, 0.95, 0.6, M(0xe9e4da), F.W - 3.2, 0.48, 0.8); B(g, 0.35, 0.35, 0.3, M(0x2b2b30), F.W - 3.6, 1.12, 0.8); }
   
  }
  /* Owner's office TV: four building cameras on one screen. Each tile is a live render of the 3D scene from a fixed camera (building, tower, top view, entrance), one tile refreshed every few seconds, only while floor 9 is shown. */
  var CCTV = { mesh: null, rt: null, cam: null, k: 0, t: 0 }, CCTV_VIEWS = ['building', 'tower', 'top', 'entrance'];
  function buildCctv(g) {
    CCTV.rt = new THREE.WebGLRenderTarget(1024, 576, { colorSpace: THREE.SRGBColorSpace }); CCTV.cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 300); CCTV.k = 0; CCTV.t = 0;
    var grp = new THREE.Group(); grp.position.set(30, 2.0, 0.3); g.add(grp);
    B(grp, 3.5, 2.0, 0.12, M(0x15181e, 0.5), 0, 0, -0.04);
    CCTV.mesh = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.8), new THREE.MeshBasicMaterial({ map: CCTV.rt.texture, toneMapped: false })); CCTV.mesh.position.z = 0.03; grp.add(CCTV.mesh);
    var oc = document.createElement('canvas'); oc.width = 1024; oc.height = 576; var ox = oc.getContext('2d'); ox.strokeStyle = 'rgba(255,255,255,.55)'; ox.lineWidth = 3; ox.strokeRect(2, 2, 1020, 572); ox.beginPath(); ox.moveTo(512, 0); ox.lineTo(512, 576); ox.moveTo(0, 288); ox.lineTo(1024, 288); ox.stroke();
    ox.font = '700 26px system-ui,monospace'; ox.textBaseline = 'top'; for (var i = 0; i < 4; i++) { var cx = (i % 2) * 512 + 14, cy = Math.floor(i / 2) * 288 + 12; ox.fillStyle = 'rgba(0,0,0,.55)'; ox.fillRect(cx - 6, cy - 4, 120, 34); ox.fillStyle = '#ffffff'; ox.fillText('CAM ' + (i + 1), cx, cy); ox.fillStyle = '#ef4444'; ox.beginPath(); ox.arc(cx + 150, cy + 14, 8, 0, 7); ox.fill(); }
    var ot = new THREE.CanvasTexture(oc); ot.colorSpace = THREE.SRGBColorSpace; var ov = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.8), new THREE.MeshBasicMaterial({ map: ot, transparent: true, toneMapped: false, depthWrite: false })); ov.position.z = 0.035; grp.add(ov);
    var scr = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.8), new THREE.MeshBasicMaterial({ color: 0x05070b })); scr.position.z = 0.02; grp.add(scr);
  }
  function cctvTick() {
    if (!CCTV.mesh || !CCTV.rt || !FL || FL.n !== 9) { return; }
    if (CCTV.k < 4) { while (CCTV.k < 4) { cctvShot(CCTV.k++); } CCTV.t = tAll; return; } /* first sight: fill all four tiles at once, no black squares */
    if (tAll - CCTV.t < (COARSE ? 6 : 2.5)) { return; } CCTV.t = tAll; cctvShot(CCTV.k++ % 4);
  }
  function cctvShot(k) {
    var nm = CCTV_VIEWS[k], W = FL.W, D = FL.D, T;
    if (nm === 'top') { T = { tx: W / 2 + 1, ty: 0, tz: D / 2, yaw: 0, pitch: 1.5, dist: Math.max(W * 0.66, D * 1.1), fov: 45 }; }
    else if (nm === 'tower') { T = { tx: 2.0, ty: (5.5 - FL.n) * WH + 1, tz: ST.cz, yaw: -1.45, pitch: 0.05, dist: 70, fov: 40 }; }
    else if (nm === 'building') { T = { tx: UW / 2, ty: (5.5 - FL.n) * WH + 3, tz: D / 2, yaw: 0.5, pitch: 0.14, dist: 118, fov: 45 }; }
    else { T = { tx: W * 0.62, ty: 1.2, tz: D * 0.45, yaw: -1.3, pitch: 0.2, dist: Math.min(W * 0.55, 15), fov: 62 }; }
    var c = CCTV.cam, cp = Math.cos(T.pitch); c.position.set(T.tx + Math.sin(T.yaw) * cp * T.dist, T.ty + Math.sin(T.pitch) * T.dist, T.tz + Math.cos(T.yaw) * cp * T.dist); c.fov = T.fov; c.updateProjectionMatrix(); c.lookAt(T.tx, T.ty, T.tz);
    var gv = curGlass ? curGlass.visible : false, su = shellUp ? shellUp.visible : false, mv = CCTV.mesh.parent.visible, ex = ext.map(function (m) { return m.visible; });
    if (curGlass) { curGlass.visible = nm === 'building' || nm === 'tower'; } if (shellUp) { shellUp.visible = nm !== 'top'; } ext.forEach(function (m) { m.visible = nm !== 'building' && nm !== 'tower'; }); CCTV.mesh.parent.visible = false;
    var ac = renderer.autoClear, tx = (k % 2) * 512, ty = (1 - Math.floor(k / 2)) * 288, pT = renderer.toneMapping;
    CCTV.rt.viewport.set(tx, ty, 512, 288); CCTV.rt.scissor.set(tx, ty, 512, 288); CCTV.rt.scissorTest = true; renderer.setRenderTarget(CCTV.rt); renderer.autoClear = true; renderer.render(scene, c);
    renderer.setRenderTarget(null); renderer.autoClear = ac; renderer.toneMapping = pT;
    if (curGlass) { curGlass.visible = gv; } if (shellUp) { shellUp.visible = su; } ext.forEach(function (m, i) { m.visible = ex[i]; }); CCTV.mesh.parent.visible = mv;
  }
  function buildExec(g, F) {
    /* floor 9: Reem's office | meeting hall | owner's office with glass partitions */
    var W = F.W, D = F.D, glass = new THREE.MeshPhysicalMaterial({ color: 0xcfeeff, transparent: true, opacity: 0.12, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false }), rail = M(0x23262c, 0.4, 0.4);
    g.add(new THREE.AmbientLight(0xffffff, LK.amb)); g.add(new THREE.HemisphereLight(0xffffff, 0xd8c7aa, LK.hemi9));
    var dk = M(0x2a1d14, 0.45), marble = M(0xe9e6e0, 0.25, 0.1);
    var rugA = new THREE.Mesh(new THREE.PlaneGeometry(7, 5), M(0x2b3550, 1)); rugA.rotation.x = -Math.PI / 2; rugA.position.set(10.5, 0.02, 6); g.add(rugA);
    var rugO = new THREE.Mesh(new THREE.PlaneGeometry(8, 6), M(0x4a1f2a, 1)); rugO.rotation.x = -Math.PI / 2; rugO.position.set(30, 0.02, 6); g.add(rugO);
    [16.2].forEach(function (px) { B(g, 0.1, 3.4, 4.6, glass, px, 1.7, 3.6); B(g, 0.1, 3.4, 4.4, glass, px, 1.7, D - 2.6); B(g, 0.12, 0.14, D - 2.4, rail, px, 3.45, D / 2 + 0.2); });
    /* the owner's office is closed: solid plaster walls from floor to ceiling on the hall side, one wooden door (closed) in the gap */
    var OW = 25.8, wallP = M(0xece7de, 0.9), doorW = D - 4.8 - 5.9, doorZ = 5.9 + doorW / 2, woodD = new THREE.MeshStandardMaterial({ map: walnutTex, color: 0x9a6a44, roughness: 0.55 }), frameM = M(0x4a2f1c, 0.5);
    B(g, 0.2, 3.4, 4.6, wallP, OW, 1.7, 3.6); B(g, 0.2, 3.4, 4.4, wallP, OW, 1.7, D - 2.6); B(g, 0.2, 3.4 - 2.45, doorW, wallP, OW, 2.45 + (3.4 - 2.45) / 2, doorZ);
    B(g, 0.26, 2.45, 0.1, frameM, OW, 1.225, 5.9 + 0.05); B(g, 0.26, 2.45, 0.1, frameM, OW, 1.225, D - 4.8 - 0.05); B(g, 0.26, 0.1, doorW, frameM, OW, 2.45, doorZ);
    B(g, 0.08, 2.35, doorW - 0.12, woodD, OW - 0.02, 1.175, doorZ); B(g, 0.1, 2.0, 0.5, M(0x7a4f30, 0.6), OW - 0.07, 1.2, doorZ - doorW * 0.25); B(g, 0.1, 2.0, 0.5, M(0x7a4f30, 0.6), OW - 0.07, 1.2, doorZ + doorW * 0.25);
    B(g, 0.12, 0.06, 0.28, M(0xb8924a, 0.3, 0.8), OW - 0.09, 1.05, doorZ + doorW * 0.38); B(g, 0.12, 0.28, 0.06, M(0xb8924a, 0.3, 0.8), OW + 0.09, 1.05, doorZ + doorW * 0.38);
    B(g, 0.14, 0.14, D - 2.4, rail, OW, 3.45, D / 2 + 0.2);
    function desk(cx, cz, w) { B(g, w, 0.1, 1.6, dk, cx, 0.9, cz); B(g, 0.14, 0.88, 1.5, dk, cx - w / 2 + 0.1, 0.45, cz); B(g, 0.14, 0.88, 1.5, dk, cx + w / 2 - 0.1, 0.45, cz); B(g, 0.5, 0.02, 0.34, M(0x2a2d33, 0.4), cx, 0.96, cz + 0.05); B(g, 0.5, 0.03, 0.18, M(0x15171b), cx, 0.97, cz - 0.3); B(g, 0.07, 0.03, 0.11, M(0x15171b), cx + 0.42, 0.97, cz - 0.3); var c = new THREE.Group(); c.position.set(cx, 0, cz - 1.1); g.add(c); B(c, 0.75, 0.14, 0.75, M(0x1f2430), 0, 0.55, 0); B(c, 0.75, 1.0, 0.14, M(0x1f2430), 0, 1.05, -0.38); }
    desk(10.5, 5.6, 3.2); desk(30, 5.6, 4.2);
    /* owner's desk: a monitor on a stand (faces the chair, screen is a fixed soft blue, no text) and a laptop next to the keyboard */
    (function () {
      var blk = M(0x15171b, 0.4, 0.3), scrM = new THREE.MeshBasicMaterial({ color: 0x2b4a78, toneMapped: false }), alu = M(0xb9bec6, 0.35, 0.7);
      var mon = new THREE.Group(); mon.position.set(29.4, 0.95, 5.95); mon.rotation.y = Math.PI; g.add(mon);
      B(mon, 0.5, 0.03, 0.3, alu, 0, 0.015, 0); B(mon, 0.08, 0.34, 0.06, alu, 0, 0.19, 0); B(mon, 1.12, 0.66, 0.04, blk, 0, 0.7, 0); var ms = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 0.58), scrM); ms.position.set(0, 0.7, 0.022); mon.add(ms);
      var lap = new THREE.Group(); lap.position.set(31.3, 0.95, 5.5); lap.rotation.y = 0.12; g.add(lap);
      B(lap, 0.62, 0.025, 0.42, M(0x2a2d33, 0.45, 0.5), 0, 0.0125, 0); B(lap, 0.5, 0.004, 0.2, M(0x101216, 0.6), 0, 0.027, -0.06); B(lap, 0.2, 0.004, 0.09, M(0x3a3e46, 0.5), 0, 0.027, 0.13); var lid = new THREE.Group(); lid.position.set(0, 0.025, 0.21); lid.rotation.x = -0.35; lap.add(lid); B(lid, 0.62, 0.4, 0.02, alu, 0, 0.2, 0); B(lid, 0.6, 0.015, 0.03, M(0x15171b, 0.4), 0, 0.395, 0); var lg = new THREE.Mesh(new THREE.CircleGeometry(0.04, 20), new THREE.MeshBasicMaterial({ color: 0xe8ecf2 })); lg.position.set(0, 0.2, 0.0105); lid.add(lg); var ls = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.35), scrM); ls.position.set(0, 0.2, -0.0115); ls.rotation.y = Math.PI; lid.add(ls);
    })();
    B(g, 4.6, 0.14, 1.8, marble, 21, 0.9, 7); for (var i = 0; i < 6; i++) { var cx = 19.2 + i * 0.72, cz = i % 2 ? 5.4 : 8.6; var c = new THREE.Group(); c.position.set(cx, 0, cz); g.add(c); B(c, 0.6, 0.12, 0.6, M(0x1f2430), 0, 0.5, 0); B(c, 0.6, 0.8, 0.12, M(0x1f2430), 0, 0.9, i % 2 ? -0.3 : 0.3); }
    var sh = new THREE.Group(); sh.position.set(W - 0.5, 0, 9); g.add(sh); B(sh, 0.5, 2.6, 3.6, dk, 0, 1.3, 0); for (var r = 0; r < 4; r++) { for (var k = 0; k < 11; k++) { B(sh, 0.3, 0.46, 0.2, M([0xd04a3a, 0x3a7bd0, 0xe0b040, 0x3fa070, 0x8a5ac0, 0xf2f2ec][(r + k) % 6]), -0.16, 0.45 + r * 0.6, -1.6 + k * 0.3); } }
    /* no plants on floor 9 (owner's request) */
    /* luxury touches for the manager's office (right side): walnut feature wall, brass trim, framed art, sofa, credenza, floor lamp, big desk top */
    var brass = M(0xb8924a, 0.3, 0.8), leather = M(0x2a2f3a, 0.55), wallW = new THREE.MeshStandardMaterial({ map: walnutTex, color: 0xb8a595, roughness: 0.6 });
    B(g, 9.4, 3.2, 0.12, wallW, 30, 1.6, 0.12); B(g, 9.4, 0.06, 0.14, brass, 30, 3.2, 0.12); B(g, 9.4, 0.06, 0.14, brass, 30, 0.05, 0.12);
    [27.6, 32.4].forEach(function (ax) { B(g, 1.5, 1.0, 0.05, brass, ax, 2.0, 0.22); B(g, 1.34, 0.84, 0.05, M(ax < 30 ? 0x1d3b5a : 0x5a2a1d, 0.7), ax, 2.0, 0.26); });
    buildCctv(g);
    B(g, 4.6, 0.62, 0.55, wallW, 30, 0.31, 1.0); B(g, 4.6, 0.05, 0.6, brass, 30, 0.64, 1.0);
    B(g, 2.8, 0.45, 0.95, leather, 34.2, 0.3, 8.6); B(g, 2.8, 0.55, 0.25, leather, 34.2, 0.75, 9.0); B(g, 0.25, 0.55, 0.95, leather, 32.9, 0.55, 8.6); B(g, 0.25, 0.55, 0.95, leather, 35.5, 0.55, 8.6);
    B(g, 1.2, 0.05, 0.7, brass, 34.2, 0.38, 7.4);
    B(g, 0.05, 1.7, 0.05, brass, 27, 0.85, 8.4); var shade = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 0.4, 16), new THREE.MeshStandardMaterial({ color: 0xfff1d0, emissive: 0x6a5a30, roughness: 0.9 })); shade.position.set(27, 1.85, 8.4); g.add(shade);
    B(g, 4.4, 0.04, 1.7, brass, 30, 0.865, 5.6);
    B(g, 0.06, 1.3, 2.4, M(0xf0762a), W - 0.2, 2.3, 4);
    var gap = 0; FL.slots = [{ id: 'reem', x: 10.5, z: 4.5, yaw: 0, deskZ: 5.6, lane: 2.4, stand: { x: 10.5, z: 3.4 } }, { id: 'owner', x: 30, z: 4.5, yaw: 0, deskZ: 5.6, lane: 2.4, stand: { x: 30, z: 3.4 } }];
    slotsBy = { reem: FL.slots[0], owner: FL.slots[1] }; FL.lounge = { x: 21, z: 7 };
    FL.corridorX = ST.corridorX;
  }

  /* ---------- actors ---------- */
  function placeSeated(a, slot) { a.grp.position.set(slot.x, 0, slot.z + OFS.z * (slot.yaw === 0 ? 1 : -1)); a.grp.rotation.y = slot.deskZ > slot.z ? 0 : Math.PI; a.inst.position.y = OFS.y + (slot.deskZ === 5.6 && FL && FL.v === 'exec' ? 0.14 : 0); setMode(a, 'sit'); a.seated = true; a.slot = slot; a.grp.visible = true; if (a.paper) { a.paper.visible = false; } }
  function spawnFloorActors(n) {
    var ids = n === 9 ? ['reem', 'owner'] : floorStaff(n).map(function (s) { return s.id; });
    ids.forEach(function (id, i) { var s = staffBy[id], slot = slotsBy[id]; if (!s || !slot) { return; } var a = makeActor(s, i); if (!a) { return; } G.add(a.grp); actors[id] = a; placeSeated(a, slot); a.el = mkPill(s, ids.length > 8); if (id === 'owner') { a.say = mkSay(); } });
  }
  function mkPill(s, compact) { var e = document.createElement('div'); e.className = 'pill ' + stCls(s) + (compact ? ' compact' : ''); e.dataset.cp = compact ? '1' : ''; e.dataset.id = String(s.id); var nb = document.createElement('b'); nb.textContent = EN.name(s.id, s.name); var ni = document.createElement('i'); ni.textContent = EN.title(s.title); e.appendChild(nb); e.appendChild(ni); lab.appendChild(e); labels.push(e); return e; }
  /* The owner's own words above his avatar. They live only in this browser's localStorage. Nothing here sends, saves or commits them anywhere. Shown with textContent only. */
  var SAY_KEY = 'ws.owner.say', SAY_MAX = 140;
  function getSay() { try { return String(localStorage.getItem(SAY_KEY) || '').replace(/\s+/g, ' ').trim().slice(0, SAY_MAX); } catch (e) { return ''; } }
  function setSay(t) { t = String(t == null ? '' : t).replace(/\s+/g, ' ').trim().slice(0, SAY_MAX); try { if (t) { localStorage.setItem(SAY_KEY, t); } else { localStorage.removeItem(SAY_KEY); } } catch (e) { return false; } return true; }
  function mkSay() { var e = document.createElement('div'); e.className = 'say'; e.style.display = 'none'; lab.appendChild(e); return e; }
  function sayPass() {
    var a = actors.owner; if (!a || !a.say) { return; } var t = getSay(), p = a.el;
    if (!t || !p || p.style.display === 'none' || !a.grp.visible) { a.say.style.display = 'none'; return; }
    if (a.say.textContent !== t) { a.say.textContent = t; } a.say.style.display = '';
    var h = a.say.offsetHeight, hw = a.say.offsetWidth / 2 + 6, px = Math.max(hw, Math.min(innerWidth - hw, parseFloat(p.style.left))), pt = parseFloat(p.style.top), ph = p.offsetHeight, lim = 0;
    [].forEach.call(document.querySelectorAll('#nx-ui .nx-bar,#nx-ui .nx-sheet'), function (e) { var r = e.getBoundingClientRect(); if (r.height > 0) { lim = Math.max(lim, r.bottom); } });
    var top = pt - ph - 6; if (top - h < lim + 4) { top = pt + 6 + h; }
    a.say.style.left = px + 'px'; a.say.style.top = top + 'px';
  }
  function stCls(s) { var v = eff(s); return v === 'done' ? 'done' : (v === 'waiting' ? 'wait' : (v === 'running' || v === 'working' ? 'run' : '')); }
  function rm(e) { if (e && e.parentNode) { e.parentNode.removeChild(e); } }
  function removeActorLabel(a) { rm(a.el); rm(a.say); }
  function updateStates() { Object.keys(actors).forEach(function (id) { var a = actors[id]; if (a.el) { a.el.className = 'pill ' + stCls(staffBy[id] || a.s) + (a.el.className.indexOf('compact') >= 0 ? ' compact' : ''); } }); buildPickerCounts(); drawTV(); }
  /* laptop screens show the person's state by colour (ScreenGlow, fixed colours, no text) */
  function glowScreens(dt) {
    var SG = window.ScreenGlow; if (!SG) { return; }
    Object.keys(actors).forEach(function (id) {
      var sl = slotsBy[id], st = staffBy[id]; if (!sl || !sl.glowM || !st) { return; }
      var v = eff(st), tg = SG.colorFor(v), pu = SG.pulse(v, tAll); sl.glowC = SG.step(sl.glowC || SG.colorFor(''), tg, dt);
      sl.glowM.color.setRGB(sl.glowC[0] * pu, sl.glowC[1] * pu, sl.glowC[2] * pu, THREE.SRGBColorSpace);
    });
  }
  var WX = new THREE.Vector3(1, 0, 0);
  function typing(a, t) {
    if (a.mode === 'stwork' && a.own) { a.inst.pose('stwork', t); return; }   /* a visitor working at someone else's desk */
    if (!a.seated || a.mode !== 'sit') { return; }
    if (a.own) { a.inst.pose('sit', t + a.t * 0); return; }
    if (!a.bonesInit) { a.bones = {}; a.inst.traverse(function (o) { if (o.isBone) { var n = o.name; if (/(lower|fore)arm/i.test(n) && /(l|left)$/i.test(n.replace(/[_.]?\d+$/, ''))) { a.bones.fL = o; } else if (/(lower|fore)arm/i.test(n) && /(r|right)$/i.test(n.replace(/[_.]?\d+$/, ''))) { a.bones.fR = o; } } }); a.base = {}; ['fL', 'fR'].forEach(function (k) { if (a.bones[k]) { a.base[k] = a.bones[k].quaternion.clone(); } }); a.bonesInit = true; }
    var run = (eff(a.s) === 'running' || eff(a.s) === 'working'), spd = run ? 11 : (eff(a.s) === 'waiting' ? 2.5 : 5), amp = run ? 0.1 : 0.05;
    ['fL', 'fR'].forEach(function (k, i) { var b = a.bones[k]; if (!b) { return; } b.quaternion.copy(a.base[k]); b.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(WX, Math.sin(t * spd + i * 1.9 + (hs(a.s.id) % 7)) * amp)); });
  }

  /* ---------- camera ---------- */
  function applyPreset(name, snap) {
    if ((name === 'owner' || name === 'door') && FL && FL.n !== 9) { buildFloor(9); }
    curPreset = name; var F = FL; if (!F) { return; } var W = F.W, D = F.D, T; if (shellUp) { shellUp.visible = name !== 'top' && name !== 'stairs'; } lab.style.visibility = (name === 'building' || name === 'tower' || name === 'tv') ? 'hidden' : ''; pend.forEach(function (m) { m.visible = name !== 'tv'; }); ext.forEach(function (m) { m.visible = name !== 'building' && name !== 'tower'; }); if (curGlass) { curGlass.visible = name === 'building' || name === 'tower'; }
    if (name === 'top') { T = { tx: W / 2 + 1, ty: 0, tz: D / 2, yaw: 0, pitch: 1.5, dist: Math.max(W * 0.66, D * 1.1), fov: 45 }; }
    else if (name === 'tower') { T = { tx: 2.0, ty: (5.5 - F.n) * WH + 1, tz: ST.cz, yaw: -1.45, pitch: 0.05, dist: 70, fov: 40 }; }
    else if (name === 'building') { T = { tx: UW / 2, ty: (5.5 - F.n) * WH + 3, tz: D / 2, yaw: 0.5, pitch: 0.14, dist: 118, fov: 45 }; }
    else if (name === 'tv' && tvS) { var asp = Math.min(innerWidth / innerHeight, 1.3), fv = 45, tww = tvS2 ? tvS.tw * 2.3 : tvS.tw, dd = Math.max(9, tww * 1.2 / (2 * Math.tan(fv * Math.PI / 360) * asp), tvS.th * 1.6 / (2 * Math.tan(fv * Math.PI / 360))); tvAsp = innerWidth / innerHeight; T = { tx: tvS2 ? (tvS.tx + tvS2.tx) / 2 : tvS.tx, ty: 2.7, tz: tvS.tz, yaw: 0, pitch: 0.04, dist: dd, fov: fv }; }
    else if (name === 'owner' && F.v === 'exec') { var op = innerWidth / innerHeight < 1.1; T = { tx: 30.4, ty: 1.4, tz: 2.8, yaw: 0.12, pitch: 0.2, dist: op ? 13.5 : 9.2, fov: op ? 68 : 56 }; }
    else if (name === 'door' && F.v === 'exec') { T = { tx: 25.8, ty: 1.35, tz: 7.5, yaw: -1.35, pitch: 0.1, dist: 8.5, fov: 58 }; }
    else if (name === 'stairs') { T = { tx: 1.8, ty: 2.2, tz: ST.cz + 3.0, yaw: 0.85, pitch: 0.28, dist: 17, fov: 55 }; }
    else if (name === 'lift' && ST) { var ee = ST.el; T = { tx: 1.8, ty: 1.5, tz: ee.cz, yaw: Math.PI / 2 - 0.35, pitch: 0.2, dist: 9, fov: 55 }; if (!EL.res && !EL.ride) { EL.goal = EL.f === F.n ? (F.n < 9 ? F.n + 1 : F.n - 1) : F.n; } }
    else if (name === 'lounge') { T = { tx: F.lounge.x, ty: 0.8, tz: F.lounge.z, yaw: 0.5, pitch: 0.38, dist: 9, fov: 55 }; }
    else if (name === 'entrance') { T = { tx: W * 0.62, ty: 1.2, tz: D * 0.45, yaw: -1.3, pitch: 0.2, dist: Math.min(W * 0.55, 15), fov: 62 }; }
    else if (name === 'tvside') { T = { tx: W * 0.5, ty: 1.1, tz: D * 0.68, yaw: Math.PI, pitch: 0.2, dist: D * 0.6, fov: 64 }; }
    else if (name === 'corner') { var cpx = W - 1.2, cpz = D - 1.4, ctx = W * 0.38, ctz = D * 0.32, cdx = cpx - ctx, cdz = cpz - ctz, cdy = 2.4 - 1.0, cdd = Math.sqrt(cdx * cdx + cdy * cdy + cdz * cdz); T = { tx: ctx, ty: 1.0, tz: ctz, yaw: Math.atan2(cdx, cdz), pitch: Math.asin(cdy / cdd), dist: cdd, fov: 66 }; }
    else if (name === 'desk') { var dsl = null; Object.keys(slotsBy).forEach(function (k) { if (!dsl) { dsl = slotsBy[k]; } }); dsl = dsl || { x: W / 2, z: D / 2 }; T = { tx: dsl.x, ty: 1.0, tz: dsl.z, yaw: 0.45, pitch: 0.32, dist: 4.6, fov: 52 }; }
    else { tvPlace(); T = workView(F); }
    camT = T; camU = null; if (snap || SNAP) { for (var p in T) { camS[p] = T[p]; } camT = null; } userT = -1e9;
  }
function fitView(sl, port, asp, WH, D, cap) {
  /* sl: [{x,z}] points to frame. Keep the group nearest the centroid (phone 3, desktop 6), then search fov / pitch / distance
     for the tightest shot where every person (desk width, head + label height) is inside a safe window, the camera stays
     inside the glass and below the slab, and the ceiling leaves the frame as far as the room allows. */
  var pts = sl.slice(), cx = 0, i, fi, pi;
  for (i = 0; i < pts.length; i++) { cx += pts[i].x; } cx = pts.length ? cx / pts.length : 12;
  var lim = cap || (port ? 2 : 4);
  if (pts.length > lim) { pts.sort(function (a, b) { return Math.abs(a.x - cx) - Math.abs(b.x - cx); }); pts = pts.slice(0, lim); }
  var xs = 0, zs = 0; for (i = 0; i < pts.length; i++) { xs += pts[i].x; zs += pts[i].z; }
  var tx = pts.length ? xs / pts.length : 12, tz = pts.length ? zs / pts.length : D * 0.34, ty = port ? 1.0 : 1.3;
  var hw = 0.9, top = 0.88, bot = port ? -0.6 : -0.7, zcap = D - 0.8, ycap = WH - 0.4;
  var fovs = port ? [52, 58, 64, 70, 76, 80] : [48, 52, 56, 60, 64], pitches = port ? [0.42, 0.36, 0.30, 0.24, 0.18] : [0.30, 0.26, 0.22, 0.18], pick = null;
  for (pi = 0; pi < pitches.length && !pick; pi++) {
    var pitch = pitches[pi], sp = Math.sin(pitch), cp = Math.cos(pitch);
    for (fi = 0; fi < fovs.length && !pick; fi++) {
      var th = Math.tan(fovs[fi] * Math.PI / 360), d;
      for (d = 4; d <= 13.5; d += 0.1) {
        var py = ty + d * sp, pz = tz + d * cp, ok = true;
        if (pz > zcap || py > ycap) { break; }
        for (i = 0; i < pts.length && ok; i++) {
          (port ? [[-1.7, 0], [1.7, 0], [-1.3, 2.5], [1.3, 2.5], [0, 0], [0, 1.2]] : [[-2.6, 0], [2.6, 0], [-2.0, 2.5], [2.0, 2.5], [0, 0], [0, 1.2]]).forEach(function (c, j) {
            var rz = pts[i].z + (j === 5 ? 1.0 : 0) - pz, rx = pts[i].x + c[0] - tx, ry = c[1] - py;
            var depth = ry * -sp + rz * -cp, upv = ry * cp + rz * -sp;
            if (depth <= 0.1) { ok = false; return; }
            var nx = rx / (depth * th * asp), ny = upv / (depth * th);
            if (Math.abs(nx) > hw || ny > top || ny < bot) { ok = false; }
          });
        }
        if (ok) { pick = { fov: fovs[fi], dist: d, pitch: pitch }; break; }
      }
    }
  }
  if (!pick && port && pts.length > 1) { return fitView(pts, port, asp, WH, D, pts.length - 1); } /* phone: the desks do not fit side by side, frame one fewer instead of cutting people at the edges */
  if (!pick) { var pp = port ? 0.3 : 0.24, dd = Math.max(3, Math.min(13.5, (zcap - tz) / Math.cos(pp), (ycap - ty) / Math.sin(pp))); pick = { fov: port ? 78 : 62, dist: dd, pitch: pp }; }
  return { tx: tx, ty: ty, tz: tz, yaw: 0, pitch: pick.pitch, dist: pick.dist, fov: pick.fov };
}
  var tvPage = 0, tvPg = null;
  /* small screens: the 3D board is a few pixels wide when the camera has to stand back for 5+ people, so the same rows are also shown as a readable chip */
  var flbEl = null, flbKey = '';
  function flbSync() {
    var n = FL ? FL.n : 0, list = n && n < 9 ? floorStaff(n) : [], on = list.length >= 5 && innerWidth < 900 && innerWidth / innerHeight >= 1.1 && curPreset === 'work';
    if (!on) { if (flbEl) { flbEl.style.display = 'none'; } flbKey = ''; return; }
    if (!flbEl) { flbEl = document.createElement('div'); flbEl.id = 'flb'; flbEl.style.cssText = 'position:fixed;left:116px;top:8px;z-index:6;pointer-events:none;background:rgba(11,20,38,.82);color:#fff;border-radius:10px;padding:6px 9px;font:600 12px/1.45 system-ui,"Noto Kufi Arabic",sans-serif;max-width:38vw'; document.body.appendChild(flbEl); }
    var E9 = window.NextEn, ar = !E9 || !E9.isAr || E9.isAr(), rows = list.map(function (sf) { var st = statusOf(sf), nm = EN.name(sf.id, sf.name), tt = EN.title(sf.title), sx = EN.status(st[0]); return '<div><span style="color:' + st[1] + '">\u25CF</span> ' + esc9(nm) + (innerWidth < 760 ? '' : ' <span style="opacity:.7;font-weight:400">' + esc9(tt) + '</span>') + ' <span style="color:' + st[1] + '">' + esc9(sx) + '</span></div>'; });
    var key = n + '|' + ar + '|' + rows.join('');
    if (key !== flbKey) { flbKey = key; flbEl.dir = ar ? 'rtl' : 'ltr'; flbEl.innerHTML = '<div style="color:#22d3ee">' + esc9(EN.floor(n)) + '</div>' + rows.join(''); }
    flbEl.style.display = '';
  }
  function esc9(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function pagerSync() {
    flbSync();
    var on = !!(FL && FL.n === 9 && tvS2 && innerWidth / innerHeight < 1.1 && curPreset === 'work' && nowWorking().length > 0);
    if (!tvPg) { if (!on) { return; } tvPg = document.createElement('button'); tvPg.id = 'tvpg'; tvPg.type = 'button'; tvPg.style.cssText = 'position:fixed;left:50%;top:62%;transform:translateX(-50%);z-index:6;min-height:48px;min-width:140px;padding:6px 16px;border-radius:24px;border:2px solid #29d3e8;background:rgba(10,18,32,.9);color:#fff;font:600 16px system-ui,sans-serif';
      tvPg.onclick = function () { tvPage = tvPage ? 0 : 1; applyPreset('work'); }; document.body.appendChild(tvPg); }
    tvPg.hidden = !on; if (tvS && tvS2) { /* phone portrait: only the paged board shows, so the other board's edge never bleeds in with truncated rows */ tvS.grp.visible = !(on && tvPage); tvS2.grp.visible = !(on && !tvPage); } if (!on) { tvPage = 0; return; }
    var ar = hasAr(EN.floor(9)); tvPg.textContent = ar ? (tvPage ? '‹ اللوحة 2/2' : 'اللوحة 1/2 ›') : (tvPage ? '‹ Board 2/2' : 'Board 1/2 ›'); tvPg.setAttribute('aria-label', ar ? 'اللوحة التالية' : 'Switch TV board');
  }
  var _ap0 = applyPreset; applyPreset = function (n, sn) { var r = _ap0(n, sn); pagerSync(); return r; };
  function workView(F) {
    var W = F.W, D = F.D, port = innerWidth / innerHeight < 1.1;
    if (F.v === 'exec') {
      var tx = W * 0.5, tz = D * 0.3, px = W * 0.42, pz = D + 2.5, py = 2.2;
      if (port) { tx = 30; tz = 4.8; px = 30; pz = D - 3.8; py = 2.3; } else { px = W * 0.5; pz = D + 4.5; py = 3.4; tz = D * 0.4; }
      if (port && tvS && tvS2) { /* phone portrait: one board fills the screen (two do not fit side by side), the first one, readable. The 0.45 aim offset lifts the board's left rows clear of the floor-picker column; the distance grows to match so the whole board still fits the screen width instead of clipping the right edge */ var bd = tvPage ? tvS2 : tvS, ht9 = Math.tan(31 * Math.PI / 180) * innerWidth / innerHeight; return { tx: bd.tx - 0.45, ty: 2.45, tz: bd.tz, yaw: 0, pitch: 0.05, dist: Math.max(9.6, (0.45 + bd.tw / 2 + 0.25) / ht9), fov: 62, base: true }; }
      var dx = px - tx, dz = pz - tz, dy = py - 1.0, dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      return { tx: tx, ty: 1.0, tz: tz, yaw: Math.atan2(dx, dz), pitch: Math.asin(dy / dist), dist: dist, fov: port ? 72 : 58, base: true };
    }
    var sl = Object.keys(slotsBy).map(function (k) { return { x: slotsBy[k].x, z: slotsBy[k].z }; });
    var fv = fitView(sl, port, innerWidth / innerHeight, WH, D);
    fv.base = true; return fv;
  }
  /* the nx-ui sheet opens by losing its [hidden] attribute; ui.js never adds an .open class, so '.nx-sheet.open' never matches the real page - match the sheet itself and let uiRects' visibility guard do the open/closed work */
  var avoidSel = ['#fl button', '#flb', '#bar button', '.foot', '#chain', '#wait', '#log', '#test', '#nx-ui .nx-bar button', '#nx-ui .nx-sheet', '.nx-sheet.open', '#wkBox', '.nx-also'];
  var frameN = 0, ray = new THREE.Raycaster(), vtmp = new THREE.Vector3();
  function occluded(a) {
    var tgt = vtmp.set(a.grp.position.x, a.grp.position.y + 1.2, a.grp.position.z), dir = tgt.clone().sub(cam.position), dist = dir.length(); ray.set(cam.position, dir.normalize()); ray.far = dist;
    var objs = G.children.filter(function (c) { return !Object.keys(actors).some(function (k) { return actors[k].grp === c; }); });
    var h = ray.intersectObjects(objs, true); for (var i = 0; i < h.length; i++) { if (h[i].object.visible && h[i].object.material && !(h[i].object.material.transparent && h[i].object.material.opacity < 0.5)) { return h[i].distance < dist - 0.4; } } return false;
  }
  function scrOf(a) { var p = a.grp.position, d = p.distanceTo(cam.position), H = 1.7 / (2 * d * Math.tan(cam.fov * Math.PI / 360)) * innerHeight; function pt(y) { var v = new THREE.Vector3(p.x, p.y + y, p.z).project(cam); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; } return { d: d, H: H, pts: [pt(1.35), pt(0.95), pt(0.55)] }; }
  function coveredBy(i, j) { return j.d < i.d - 0.3 && i.pts.every(function (q, k) { return Math.abs(j.pts[0].x - q.x) < j.H * 0.2 && q.y > j.pts[0].y - j.H * 0.1 && q.y < j.pts[0].y + j.H * 0.95; }); }
  function uiRects() { var o = []; avoidSel.forEach(function (q) { [].forEach.call(document.querySelectorAll(q), function (e) { if (e.hidden) { return; } var cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') { return; } var r = e.getBoundingClientRect(); if (r.width > 0) { o.push(r); } }); }); return o; }
  /* a pinned label never sits under UI chrome: nudge it right of an obstacle, else below it */
  function nudgeOffUI(el) { var OB2 = uiRects(); for (var n = 0; n < 4 && OB2.length; n++) { var r = el.getBoundingClientRect(), ob = null; for (var q = 0; q < OB2.length; q++) { var R = OB2[q]; if (r.left < R.right - 2 && r.right > R.left + 2 && r.top < R.bottom - 2 && r.bottom > R.top + 2) { ob = R; break; } } if (!ob) { return; } var dx = ob.right + 4 - r.left; if (dx !== 0 && r.right + dx <= innerWidth - 6) { el.style.left = (parseFloat(el.style.left) + dx) + 'px'; continue; } var dy = ob.bottom + 4 - r.top; if (dy > 0 && r.bottom + dy <= innerHeight - 6) { el.style.top = (parseFloat(el.style.top) + dy) + 'px'; continue; } return; } }
  function declutter() {
    Object.keys(actors).forEach(function (k) { var a = actors[k]; if (a.visitor && a.el && a.el.style.display !== 'none' && occluded(a)) { a.el.style.display = 'none'; a.hidden = true; } else { a.hidden = false; } });
    var rs = []; Object.keys(actors).forEach(function (k) { var a = actors[k]; if (a.el && a.el.style.display !== 'none') { rs.push(a.el); } });
    rs.sort(function (p, q) { return parseFloat(p.style.left) - parseFloat(q.style.left); });
    /* The TV board on the glass is for reading: a worker label is never drawn over it. Its screen rectangle is projected and labels are moved just below it. */
    function tvRect(tvS) {
      if (!tvS || !tvS.grp || !tvS.grp.parent) { return null; }
      tvS.grp.updateWorldMatrix(true, false); var xs = [], ys = [], ok = true;
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (c) { var v = new THREE.Vector3(c[0] * (tvS.tw / 2 + 0.15), c[1] * (tvS.th / 2 + 0.15), 0.03).applyMatrix4(tvS.grp.matrixWorld).project(cam); if (v.z > 1) { ok = false; } xs.push((v.x + 1) / 2 * innerWidth); ys.push((1 - v.y) / 2 * innerHeight); });
      if (!ok) { return null; }
      var r = { left: Math.min.apply(null, xs), right: Math.max.apply(null, xs), top: Math.min.apply(null, ys), bottom: Math.max.apply(null, ys), width: 1, tv: true };
      return r.right < 0 || r.left > innerWidth || r.bottom < 0 || r.top > innerHeight ? null : r;
    }
    var OB = uiRects(), TVR = tvRect(tvS), TVR2 = tvRect(tvS2); if (TVR) { OB.push(TVR); } if (TVR2) { OB.push(TVR2); }
    var M6 = 6, placed = [];
    function fit(e, cx, t) { return fit0(e, cx, t, -1) || fit0(e, cx, t, 1); } /* a label that has no room above its neighbour goes below it, so nobody loses their name */
    function fit0(e, cx, t, dir) {
      var w = e.offsetWidth, h = e.offsetHeight + 2, l = Math.max(w / 2 + M6, Math.min(innerWidth - w / 2 - M6, cx)); t = Math.max(h + M6, Math.min(innerHeight - M6, t));
      for (var n = 0; n < 8; n++) {
        var ob = null; for (var q = 0; q < OB.length; q++) { var R = OB[q]; if (l + w / 2 > R.left - 2 && l - w / 2 < R.right + 2 && t > R.top - 2 && t - h < R.bottom + 2) { ob = R; break; } }
        if (ob && ob.tv) { var nt = ob.bottom + h + 3; if (nt > innerHeight - M6 || nt <= t) { return null; } t = nt; continue; }
        if (ob) { var nl = ob.right + 4 + w / 2; if (nl + w / 2 <= innerWidth - M6 && nl !== l) { l = nl; continue; } return null; }
        var hit = null; for (var k = 0; k < placed.length; k++) { var p = placed[k]; if (Math.abs(l - p.l) < (w + p.w) / 2 && Math.abs(t - p.t) < h) { hit = p; break; } } if (!hit) { return { l: l, t: t, w: w }; } t = dir < 0 ? hit.t - h : hit.t + h; if (t < h + M6 || t > innerHeight - M6) { return null; } }
      return null;
    }
    walks.forEach(function (x) { [x.bubble, x.tagEl].forEach(function (e) { if (e && e.style.display !== 'none' && e.offsetWidth) { placed.push({ l: parseFloat(e.style.left), t: parseFloat(e.style.top), w: e.offsetWidth }); } }); });
    var cover = []; Object.keys(actors).forEach(function (k) { var q = actors[k]; if (q.el && q.el.style.display !== 'none') { var sc = scrOf(q); sc.q = q; cover.push(sc); } });
    var hid = []; cover.forEach(function (i) { cover.forEach(function (j) { if (j !== i && coveredBy(i, j)) { hid.push(i.q.el); i.q.el.dataset.why = 'occluded'; } }); });
    var frontEl = null, fd = 1e9; cover.forEach(function (c) { var sx = c.pts[0].x, sy = c.pts[0].y; if (sx > 0 && sx < innerWidth && sy > 0 && sy < innerHeight && c.d < fd && hid.indexOf(c.q.el) < 0) { fd = c.d; frontEl = c.q.el; } });
    rs = rs.filter(function (e) { if (hid.indexOf(e) >= 0) { e.style.display = 'none'; return false; } if (e.dataset.why === 'occluded') { delete e.dataset.why; } return true; });
    rs.forEach(function (e) {
      var cx = parseFloat(e.style.left), t0 = parseFloat(e.style.top), off = cx < -20 || cx > innerWidth + 20 || t0 < -20 || t0 > innerHeight + 20;
      if (off) { e.style.display = 'none'; e.dataset.why = 'offscreen'; return; }
      if (!e.dataset.cp) { e.classList.remove('compact'); } var r = fit(e, cx, t0);
      if (!r) { e.classList.add('compact'); r = fit(e, cx, t0); }
      if (!r) { r = fit(e, cx, t0 + e.offsetHeight + 6); }
      if (!r && e === frontEl) { var w0 = e.offsetWidth, h0 = e.offsetHeight + 2; r = { l: Math.max(w0 / 2 + M6, Math.min(innerWidth - w0 / 2 - M6, cx)), t: Math.max(h0 + M6, Math.min(innerHeight - M6, t0)), w: w0 }; for (var fn = 0; fn < 6; fn++) { var fo = null; for (var fq = 0; fq < OB.length; fq++) { var FR = OB[fq]; if (FR.tv) { continue; } if (r.l + w0 / 2 > FR.left - 2 && r.l - w0 / 2 < FR.right + 2 && r.t > FR.top - 2 && r.t - h0 < FR.bottom + 2) { fo = FR; break; } } if (!fo) { break; } var nl2 = fo.right + 4 + w0 / 2; if (nl2 + w0 / 2 <= innerWidth - M6 && nl2 !== r.l) { r.l = nl2; continue; } var nt2 = fo.bottom + h0 + 3; if (nt2 <= innerHeight - M6 && nt2 > r.t) { r.t = nt2; continue; } var nl3 = fo.left - 4 - w0 / 2; if (nl3 - w0 / 2 >= M6 && nl3 !== r.l) { r.l = nl3; continue; } break; } } /* right, below, then left of the obstacle: a panel docked at the screen edge leaves no room on its right */
      if (!r) { e.style.display = 'none'; e.dataset.why = 'noroom'; return; }
      e.style.left = r.l + 'px'; e.style.top = r.t + 'px'; placed.push(r);
    });
    walks.forEach(function (x) { var a = x.actor; if (a && a.hidden) { if (x.bubble) { x.bubble.style.display = 'none'; } if (x.tagEl) { x.tagEl.style.display = 'none'; } } });
  }
  var followMode = 'off', fmT = 0, fmId = null, fmRode = false;
  var tourS = null, tourWant = '';
  function setFollowMode(m) { followMode = (m === 'team' || m === 'active' || m === 'tour') ? m : 'off'; followOn = followMode === 'active'; fmId = null; fmT = 0; tourS = null; tourWant = ''; if (followMode === 'tour') { tourS = NextTour.start(performance.now()); } if (followMode === 'off' && wasFollow) { wasFollow = false; applyPreset('work'); } return followMode; }
  function runningOf(id) { var s = staffBy[id]; return !!s && (eff(s) === 'running' || eff(s) === 'working'); }
  function walkOfWho(id) { for (var i = 0; i < walks.length; i++) { var x = walks[i]; if (!x.done) { var lg = curLeg(x); if (lg && lg.who === id) { return x; } } } return null; }
  function walkFloor(w) { var lg = curLeg(w), sg = lg && lg.segs[Math.max(0, w.i)]; return !sg ? -1 : sg.kind === 'ride' ? 0 : (sg.floor || -1); } /* 0 = riding the lift */
  function modeTick() {
    if (followMode === 'off' || !FL || !charsReady) { return; }
    var now = performance.now(), rideF = followMode === 'active' && EL.ride; if (rideF) { fmRode = true; } if ((now - fmT < 1000 && !rideF && !fmRode) || now - userT < 4000) { return; } fmT = now;
    var ids = Object.keys(staffBy).filter(runningOf);
    if (followMode === 'tour') {
      var tr = NextTour.tick(tourS, now, function () { return Object.keys(staffBy).filter(runningOf); }, function (id) { return staffBy[id] && staffBy[id].floor || 0; }); tourS = tr.state;
      if (tr.act) { if (tr.act.type === 'visit') { tourWant = tr.act.id; } else if (tr.act.type === 'tv') { tourWant = '__tv__'; } }
      if (tourWant === '__tv__') { if (curPreset !== 'tv') { applyPreset('tv'); if (camT) { camT.base = false; } } return; }
      if (tourWant) {
        var tn = staffBy[tourWant] && staffBy[tourWant].floor; if (tn && tn !== curFloor) { buildFloor(tn); return; }
        var ta = actors[tourWant]; if (!ta) { return; } var tp = ta.grp.position;
        curPreset = 'work'; camT = { tx: tp.x, ty: 1.1, tz: tp.z, yaw: camS.yaw, pitch: 0.32, dist: 5.5, fov: 50, base: false };
      }
      return;
    }
    if (followMode === 'active') {
      if (wasFollow) { return; }
      if (fmId && !staffBy[fmId] && !EL.ride) { fmId = null; } /* the followed person left the staff list (feed or roster refresh): pick again - but never mid-ride, the car still holds them */
      if (EL.ride && fmId && EL.res && EL.res.who === fmId && walkOfWho(fmId)) { /* riding the lift: stay on this walker, never rebuild the floor mid-ride */ } else if (fmId && !EL.ride && !runningOf(fmId)) { fmId = null; } /* a feed refresh can briefly drop the runner mid-ride; the car still holds them, so keep the shot */
      if (!fmId && ids.length && !EL.ride) { ids.sort(function (a, b) { return (Date.parse(staffBy[b].time) || 0) - (Date.parse(staffBy[a].time) || 0); }); fmId = ids[0]; }
      if (!fmId) { return; }
      var fw = walkOfWho(fmId), wf = fw ? walkFloor(fw) : -1, n = wf > 0 ? wf : (staffBy[fmId] ? staffBy[fmId].floor : 0); /* a walker on a handoff is followed to the floor it is on, and up or down the lift shaft while it rides */
      if (n && n !== curFloor && wf !== 0 && !EL.ride) { var oldF = curFloor, ty0 = camS.ty; buildFloor(n); if (fmRode) { var dy = (oldF - n) * WH; camS.ty = ty0 + dy; if (camV && camV.m) { camV.m.ty += dy; } } fmRode = false; return; } /* the ride ended: the new floor has its own frame, carry the camera over so it does not jump */
      if (fmRode && !EL.ride && n === curFloor) { fmRode = false; }
      var a = actors[fmId]; if (!a) { return; } var p = a.grp.position;
      curPreset = 'work';
      if ((wf === 0 || (EL.ride && EL.res && EL.res.who === fmId)) && ST && ST.el) { var lscape = innerWidth / innerHeight >= 1.1; camT = { tx: 1.8, ty: 1.0 + p.y + (lscape ? 0.05 : 0), tz: ST.el.cz, yaw: Math.PI / 2 - 0.35, pitch: lscape ? 0.2 : 0.12, dist: lscape ? 4.2 : 6.5, fov: 55, base: false }; camS.ty = camT.ty; if (camV && camV.m) { camV.m.ty = camT.ty; camV.v.ty = 0; camV.mv.ty = 0; } return; } /* on the lift: look at the car from inside the floor at its own height, level, so the figure is seen and no wall fills the frame; the height tracks the car exactly - a sprung chase lags floors behind and the slab hides the car */
      camT = { tx: p.x, ty: 1.1, tz: p.z, yaw: camS.yaw, pitch: 0.32, dist: 5.5, fov: 50, base: false }; return;
    }
    var cnt = {}; ids.forEach(function (id) { var f = staffBy[id].floor; cnt[f] = (cnt[f] || 0) + 1; });
    var best = curFloor, bc = cnt[curFloor] || 0; Object.keys(cnt).forEach(function (f) { if (cnt[f] > bc) { bc = cnt[f]; best = +f; } });
    if (best !== curFloor) { buildFloor(best); return; }
    var pts = []; Object.keys(actors).forEach(function (id) { if (runningOf(id)) { var q = actors[id].grp.position; pts.push({ x: q.x, z: q.z }); } });
    if (!pts.length) { Object.keys(slotsBy).forEach(function (k) { pts.push({ x: slotsBy[k].x, z: slotsBy[k].z }); }); }
    var F = FL, fv = fitView(pts, innerWidth / innerHeight < 1.1, innerWidth / innerHeight, WH, F.D, 8); fv.base = false; curPreset = 'work'; camT = fv;
  }
  /* handoff reframe: the phone work view frames only the 3 middle desks, so a handoff to or from an end desk used to play out of frame.
     While a walker goes between two desks and the walker or either desk is off screen, ease the camera to both desks, then return to the work view. ?reframe=0 turns it off. */
  var rfOn = false, rfT0 = 0, rfOff = Q.get('reframe') === '0';
  function offScr(x, y, z) { var v = vtmp.set(x, y, z).project(cam); return v.z > 1 || Math.abs(v.x) > 0.86 || v.y > 0.8 || v.y < -0.8; }
  function reframeTick(w) {
    var lg = w && w.cycle && !w.done && curLeg(w), A = lg && !lg.home && lg.who !== lg.to && slotsBy[lg.who], B = lg && slotsBy[lg.to], now = performance.now();
    if (rfOn && userT > rfT0) { rfOn = false; return false; }
    if (!A || !B || curPreset !== 'work' || FL == null || now - userT < 4000) { if (rfOn && !(A && B)) { rfOn = false; applyPreset('work'); } return rfOn; }
    var p = w.actor.grp.position;
    if (!rfOn && !(offScr(p.x, 1.2, p.z) || offScr(A.x, 1.2, A.z) || offScr(B.x, 1.2, B.z))) { return false; }
    var fv = fitView([{ x: A.x, z: A.z }, { x: B.x, z: B.z }], innerWidth / innerHeight < 1.1, innerWidth / innerHeight, WH, FL.D, 2); fv.base = false; camT = fv; if (!rfOn) { rfOn = true; rfT0 = now; } return true;
  }
  function trackWalker() {
    modeTick();
    var rfw = null; walks.forEach(function (x) { if (!rfw && !x.done && x.actor && x.cycle && !x.ambient) { rfw = x; } }); if (followMode === 'off' && !rfOff) { if (reframeTick(rfw)) { return; } } else { rfOn = false; }
    var w = null; walks.forEach(function (x) { if (!w && !x.done && x.actor && x.follow !== false && x.pts) { w = x; } });
    var base = FL ? workView(FL) : null; if (!base) { return; }
    if (EL.ride && EL.res && EL.res.who === fmId) { wasFollow = false; } /* a followed lift ride is shot by modeTick's lift camera; the walk-follow below would take the shot back to floor level while the car is between floors */
    if (w && followOn && !(EL.ride && EL.res && EL.res.who === fmId) && performance.now() - userT > 4000) {
      var a = w.actor, p = a.grp.position, want = a.grp.rotation.y + Math.PI + 0.45, dy = want - camS.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      var lg = curLeg(w), dt2 = lg && slotsBy[lg.to], mx = p.x, mz = p.z, dd = 8; if (dt2 && w.cycle) { /* frame the walker AND the desk he is going to (or standing at), not only the walker */ mx = (p.x + dt2.x) / 2; mz = (p.z + dt2.z) / 2; dd = Math.max(6, Math.min(9.5, 5 + Math.sqrt((p.x - dt2.x) * (p.x - dt2.x) + (p.z - dt2.z) * (p.z - dt2.z)) * 0.8)); }
      camT = { tx: mx, ty: p.y + 1.0, tz: mz, yaw: camS.yaw + dy, pitch: 0.5, dist: dd, fov: 50, base: false }; wasFollow = true; return;
    }
    if (wasFollow && !w && followOn) { wasFollow = false; applyPreset('work'); return; }
    var T = camT || camS;
    if (w && w.actor.grp.position.y > 0.3) { var p2 = w.actor.grp.position; T.ty = Math.max(1.0, p2.y + 0.8); T.tx = base.tx * 0.5 + p2.x * 0.5; if (!camT) { return; } }
    else if (!camT && !camU && camS.base !== false && Math.abs(camS.ty - base.ty) > 0.01 && FL && curPreset === 'work') { camS.ty += (base.ty - camS.ty) * 0.08; camS.tx += (base.tx - camS.tx) * 0.08; }
  }
  var curPreset = 'work';
  function clampCam() {
    /* the camera can never leave the building: target and camera position stay inside the glass box (building / tower / top views are the exception) */
    var F = FL; if (!F || curPreset === 'building' || curPreset === 'tower' || curPreset === 'top') { return; }
    var xmin = 0.6, xmax = F.W - 0.6, zmin = 0.6, zmax = F.D - 0.8, ymin = 0.5, ymax = WH - 0.4;
    [camS, camU, camT].forEach(function (c) { if (c) { c.tx = Math.max(xmin, Math.min(xmax, c.tx)); c.tz = Math.max(zmin, Math.min(zmax, c.tz)); c.ty = Math.max(0.3, Math.min(ymax - 0.6, c.ty)); } });
    var cp = Math.cos(camS.pitch), px = camS.tx + Math.sin(camS.yaw) * cp * camS.dist, py = camS.ty + Math.sin(camS.pitch) * camS.dist, pz = camS.tz + Math.cos(camS.yaw) * cp * camS.dist;
    var qx = Math.max(xmin, Math.min(xmax, px)), qy = Math.max(ymin, Math.min(ymax, py)), qz = Math.max(zmin, Math.min(zmax, pz));
    if (Math.abs(qx - px) + Math.abs(qy - py) + Math.abs(qz - pz) > 1e-6) {
      var wx = qx - camS.tx, wy = qy - camS.ty, wz = qz - camS.tz, dd = Math.sqrt(wx * wx + wy * wy + wz * wz);
      if (dd < 0.05) { camS.dist = 0.05; } else {
        var ny = Math.atan2(wx, wz), np = Math.asin(Math.max(-1, Math.min(1, wy / dd)));
        camS.yaw = ny; camS.pitch = np; camS.dist = dd;
        [camU, camT].forEach(function (c) { if (c) { c.yaw = ny; c.pitch = np; c.dist = Math.min(c.dist, dd); } });
      }
    }
  }
  var camV = CamSpring.newV(), camSig = '', camShotT = 0;
  function stepCam(dt) {
    if (!camT) { camV = CamSpring.newV(); }
    if (camT) {
      /* cinematic move: spring with speed, see camspring.js. A target that keeps the same numbers is the same shot; a shot that cannot be reached (walls) ends after 15 s. */
      var sig = ['tx', 'ty', 'tz', 'yaw', 'pitch', 'dist'].map(function (q) { return Math.round(camT[q] * 100); }).join(',');
      if (sig !== camSig) { camSig = sig; camShotT = performance.now(); }
      var fin = CamSpring.step(camS, camT, camV, dt * (followMode === 'active' && EL.ride ? 5 : 1), followMode === 'tour' && tourWant === '__tv__' ? 1.4 : 0);
      if (fin || (camT.base !== false && performance.now() - camShotT > 15000)) { camT = null; camSig = ''; camV = CamSpring.newV(); }
    }
    else if (camU) { var k2 = 1 - Math.pow(0.02, dt), done = true; ['tx', 'ty', 'tz', 'yaw', 'pitch', 'dist', 'fov'].forEach(function (p) { var d = camU[p] - camS[p]; if (Math.abs(d) > 0.0004) { done = false; } camS[p] += d * k2; }); if (done) { for (var pu in camU) { camS[pu] = camU[pu]; } camU = null; } }
    if (!(followMode === 'active' && EL.ride)) { clampCam(); } /* following a lift ride: the target runs up or down the shaft, outside this floor's height band */
    camApply();
  }
  (function pointers() {
    var el = renderer.domElement, ps = {}, last = null;
    function cnt() { return Object.keys(ps).length; }
    el.addEventListener('pointerdown', function (e) { ps[e.pointerId] = { x: e.clientX, y: e.clientY }; try { el.setPointerCapture(e.pointerId); } catch (x) { /* ok */ } userT = performance.now(); camT = null; grabCam(); });
    el.addEventListener('pointermove', function (e) { var p = ps[e.pointerId]; if (!p) { return; } var dx = e.clientX - p.x, dy = e.clientY - p.y, n0 = cnt(); p.x = e.clientX; p.y = e.clientY; userT = performance.now(); grabCam();
      if (n0 === 1) { camU.yaw -= dx * 0.006; camU.pitch = Math.max(0.12, Math.min(1.5, camU.pitch + dy * 0.005)); }
      else if (n0 === 2) { var ks = Object.keys(ps), a = ps[ks[0]], b = ps[ks[1]], nd = Math.hypot(a.x - b.x, a.y - b.y); if (last) { camU.dist = Math.max(4, Math.min(60, camU.dist * last / nd)); } last = nd; } });
    function up(e) { delete ps[e.pointerId]; last = null; }
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', function (e) { e.preventDefault(); grabCam(); camU.dist = Math.max(4, Math.min(60, camU.dist * (1 + e.deltaY * 0.001))); userT = performance.now(); camT = null; }, { passive: false });
  })();

  /* ---------- routes: seat -> back from the chair -> own lane -> corridor -> stair door ---------- */
  function P(x, z, y) { return { x: x, z: z, y: y || 0 }; }
  function toDoor(slot) { return [P(slot.stand.x, slot.stand.z), P(slot.stand.x, slot.lane), P(ST.corridorX, slot.lane), P(ST.corridorX, ST.cz), P(ST.door.x, ST.cz)]; }
  function fromDoor(slot) { return toDoor(slot).slice().reverse(); }
  function sameFloor(a, b) { var out = [P(a.stand.x, a.stand.z), P(a.stand.x, a.lane)]; if (Math.abs(a.lane - b.lane) > 0.05) { out.push(P(ST.corridorX, a.lane), P(ST.corridorX, b.lane)); } out.push(P(b.stand.x, b.lane), P(b.stand.x, b.stand.z)); return out; }
  function fl(k, from, to, dy) { /* points along flight k (floor k to k+1) between fractions of its run, y relative to the viewed floor (dy = -rise when seen from the floor above) */
    var A = endA(k), B = endB(k), pts = [], n = 8; for (var i = 0; i <= n; i++) { var f = from + (to - from) * i / n; pts.push(P(lane(k), A + (B - A) * f, ST.rise * f + (dy || 0))); } return pts;
  }
  function eA(n) { return outZ(endA(n)); }
  function segPoints(sg) {
    var s = slotsBy, n = ST.n, W = ST.wk, r = ST.rise;
    if (sg.kind === 'toboard' || sg.kind === 'fromboard') { /* desk -> the spot in the aisle in front of the task board and back */
      var bk = s[sg.kind === 'toboard' ? sg.from : sg.to]; if (!bk || !tvS) { return null; }
      var bx = Math.max(1, Math.min(tvS.W - 1, tvS.tx)), bp = [P(bk.stand.x, bk.stand.z), P(bk.stand.x, bk.lane), P(bx, bk.lane)];
      return sg.kind === 'toboard' ? bp : bp.slice().reverse();
    }
    if (sg.kind === 'boardto') { /* from the spot in front of the board to the other person's desk */
      var ba = s[sg.from], bb = s[sg.to]; if (!ba || !bb || !tvS) { return null; }
      var bx2 = Math.max(1, Math.min(tvS.W - 1, tvS.tx)), q2 = [P(bx2, ba.lane)];
      if (Math.abs(ba.lane - bb.lane) > 0.05) { q2.push(P(ST.corridorX, ba.lane), P(ST.corridorX, bb.lane)); }
      q2.push(P(bb.stand.x, bb.lane), P(bb.stand.x, bb.stand.z)); return q2;
    }
    if (sg.kind === 'direct') { return (s[sg.from] && s[sg.to]) ? sameFloor(s[sg.from], s[sg.to]) : null; }
    function goUp() { return fl(n, 0, 0.7); }
    function goDown() { return fl(n - 1, 1, 0.7, -r); }
    function fromBelow() { return fl(n - 1, 0.7, 1, -r); }
    function fromAbove() { return fl(n, 0.7, 0); }
    if (sg.kind === 'leave') { if (!s[sg.from]) { return null; } return toDoor(s[sg.from]).concat([P(W, ST.cz), P(W, eA(n))], sg.dir > 0 ? [P(lane(n), eA(n))].concat(goUp()) : [P(lane(n - 1), eA(n))].concat(goDown())); }
    if (sg.kind === 'pass') {
      if (sg.dir > 0) { return fromBelow().concat([P(lane(n - 1), eA(n)), P(lane(n), eA(n))], goUp()); }
      return fromAbove().concat([P(lane(n), eA(n)), P(lane(n - 1), eA(n))], goDown());
    }
    if (sg.kind === 'arrive') {
      if (!s[sg.to]) { return null; }
      var tail = fromDoor(s[sg.to]);
      if (sg.dir > 0) { return fromBelow().concat([P(lane(n - 1), eA(n)), P(W, eA(n)), P(W, ST.cz)], tail); }
      return fromAbove().concat([P(lane(n), eA(n)), P(W, eA(n)), P(W, ST.cz)], tail);
    }
    if (sg.kind === 'eleave') { var ea = s[sg.from]; if (!ea) { return null; } return [P(ea.stand.x, ea.stand.z), P(ea.stand.x, ea.lane), P(ST.corridorX, ea.lane), P(ST.corridorX, ST.el.cz), P(3.3, ST.el.cz), P(1.8, ST.el.cz)]; }
    if (sg.kind === 'earrive') { var eb = s[sg.to]; if (!eb) { return null; } return [P(1.8, ST.el.cz), P(3.3, ST.el.cz), P(ST.corridorX, ST.el.cz), P(ST.corridorX, eb.lane), P(eb.stand.x, eb.lane), P(eb.stand.x, eb.stand.z)]; }
    return null;
  }

  /* ---------- walks (handoffs) ---------- */
  var walks = [], logEl = document.getElementById('log'), logs = [];
  var logHead = ''; function renderLog() { logEl.textContent = ''; var h = document.createElement('div'); h.className = 'lh'; h.textContent = logHead; logEl.appendChild(h); logs.forEach(function (x) { var d = document.createElement('div'); var b = document.createElement('b'); b.textContent = x[0]; d.appendChild(b); d.appendChild(document.createTextNode(' سلّم إلى ' + x[1])); logEl.appendChild(d); }); }
  function logLine(t) { logs.unshift(t); logs = logs.slice(0, 8); renderLog(); }
  function legs(from, to, el) { /* floor segments for a trip from one person's desk to another's */
    var A = staffBy[from], Bz = staffBy[to]; if (!A || !Bz) { return null; }
    var fa = A.floor, fb = Bz.floor, segs = [];
    if (fa === fb) { segs.push({ floor: fa, kind: 'direct', from: from, to: to }); return segs; }
    var dir = fb > fa ? 1 : -1;
    if (el) { return [{ floor: fa, kind: 'eleave', from: from }, { floor: fa, kind: 'ride', from: fa, to: fb }, { floor: fb, kind: 'earrive', to: to }]; }
    segs.push({ floor: fa, kind: 'leave', from: from, dir: dir });
    for (var f = fa + dir; f !== fb; f += dir) { segs.push({ floor: f, kind: 'pass', dir: dir }); }
    segs.push({ floor: fb, kind: 'arrive', to: to, dir: dir }); return segs;
  }
  function startWalk(h) {
    var useE = !EL.res, out = legs(h.from, h.to, useE); if (!out) { return null; }
    var w = { id: 'w' + Math.random().toString(36).slice(2, 7), ambient: h.ambient === true, who: h.from, to: h.to, trafficReal: h.trafficReal === true, say: h.ambient === true ? '' : canned(h), tag: h.tag || '', legs: [{ who: h.from, to: h.to, segs: out, carry: h.ambient !== true }], li: 0, i: -1, done: false, handed: false, hold: 0, d: 0, pts: null, len: 1, actor: null, bubble: null, tagEl: null, started: performance.now() };
    w.main = w.legs[0];
    if (useE && out.some(function (q) { return q.kind === 'ride'; })) { EL.res = w; }
    if (h.ret !== false) { var back = legs(h.to, h.from, useE); if (useE && back && back.some(function (q) { return q.kind === 'ride'; })) { EL.res = w; } w.legs.push({ who: h.from, to: h.from, segs: back, carry: false, home: true, via: h.to }); }
    walks.push(w); return w;
  }
  /* A full work cycle: take a task from the board (a line above the worker says what he took and what he will do with it), carry it to the other person, work there at his desk where everybody can see it, hand it over, walk back with the result.
     The task name is the giver's job title from feed.json (the same text the name pills show); nothing from the live stream is shown. */
  var DO = { content: ['يراجعها', 'review it'], trend: ['يحلّلها', 'analyze it'], video: ['يحوّلها لفيديو', 'turn it into a video'], jessica: ['يختبرها', 'test it'], seo: ['يحسّن عناوينها', 'tune the titles'], tools: ['يجهّزها', 'prepare it'], mail: ['يبعتها', 'send it out'], qa: ['يراجعها ويعتمدها', 'check and approve it'] };
  function takeText(A, B) {
    var E = window.NextEn, ar = !E || E.isAr(), nm = E ? E.name(B.id, B.name) : B.name, ti = E ? E.title(A.title) : A.title, d = DO[B.dept] || ['يكمّلها', 'carry on with it'];
    return ar ? 'خدت «' + (A.title || 'الشغلة') + '» من اللوحة، هشتغل عليها على مكتبي وبعدين أوديها لـ' + B.name + ' عشان ' + d[0] : 'Took "' + (ti || 'the task') + '" from the board. Working on it at my desk, then it goes to ' + nm + ' to ' + d[1] + '.';
  }
  /* the worker works at his OWN desk; he only walks to another desk to pick work up or to hand finished work to the next person */
  /* a link in the chain: he knows what he got and from whom, and who gets it next */
  /* honesty: a named hand-over is only claimed when feed.tasks[].chain really has a -> b as consecutive steps; the cycle order itself is only a visual rhythm */
  function chainLink(a, b) {
    var ts = feed && Array.isArray(feed.tasks) ? feed.tasks : [];
    for (var i = 0; i < ts.length; i++) { var c = ts[i] && Array.isArray(ts[i].chain) ? ts[i].chain : []; for (var j = 0; j + 1 < c.length; j++) { if (c[j] && c[j + 1] && c[j].who === a && c[j + 1].who === b) { return ts[i]; } } }
    return null;
  }
  function recvText(h) {
    var E = window.NextEn, ar = !E || E.isAr(), P = staffBy[h.prev], B = staffBy[h.to], H = { title: (chainLink(h.prev, h.from) || {}).title || '' }, ti = H.title && (ar || !hasAr(H.title)) ? H.title : '', d = DO[B.dept] || ['يكمّلها', 'carry on with it'];
    return ar ? 'استلمت «' + (H.title || 'الشغلة') + '» من ' + P.name + '، هشتغل عليها على مكتبي وبعدين أسلّمها لـ' + B.name : 'Got ' + (ti ? '"' + ti + '"' : 'the task') + ' from ' + (E ? E.name(P.id, P.name) : P.name) + '. Working on it at my desk, then handing it to ' + (E ? E.name(B.id, B.name) : B.name) + '.';
  }
  function workText() { var E = window.NextEn, ar = !E || E.isAr(); return ar ? 'بشتغل عليها على مكتبي' : 'Working on it at my desk'; }
  function startWork(h) {
    var w = startWalk(h); if (!w) { return null; }
    var A = staffBy[h.from], B = staffBy[h.to], main = w.main, onBoard = A && B && A.floor === curFloor && tvS && slotsBy[h.from] && slotsBy[h.to] && !DEMO && !h.prev;
    var own = { who: h.from, to: h.from, segs: [], carry: false, handoff: false, pause: 6, sit: true, say: h.ambient ? '' : (h.prev && staffBy[h.prev] && chainLink(h.prev, h.from) && chainLink(h.from, h.to) ? recvText(h) : workText()), step: 'work', pstep: 'work' };
    if (B && !h.ambient) { Object.assign(main, { step: 'carry', pstep: 'handoff', pause: 1.2, deliver: main.segs.length === 1 && main.segs[0].kind === 'direct', faceSlot: h.to, say: '' }); }
    if (onBoard && main.segs.length === 1 && main.segs[0].kind === 'direct') {
      /* desk -> board (takes the task) -> back to his own desk, works there seated -> carries the finished work to the next person -> walks home */
      w.legs.unshift({ who: h.from, to: h.from, segs: [{ floor: A.floor, kind: 'fromboard', to: h.from }], carry: true, handoff: false, pause: 6, sit: true, say: workText(), step: 'work', pstep: 'work' });
      w.legs.unshift({ who: h.from, to: h.from, segs: [{ floor: A.floor, kind: 'toboard', from: h.from }], carry: false, handoff: false, pause: 3.4, say: chainLink(h.from, h.to) ? takeText(A, B) : workText(), face: Math.PI, step: 'board', pstep: 'board' });
      w.li = 0;
    } else if (B && !h.ambient) { w.legs.unshift(own); w.li = 0; }
    var back = w.legs[w.legs.length - 1]; if (back.home) { back.pause = 2.4; back.say = h.ambient ? '' : 'سلّمتها ورجعت'; back.sit = true; back.step = 'return'; back.pstep = 'return'; }
    w.cycle = true; return w;
  }
  function showStep(w, text) { rm(w.bubble); var e = document.createElement('div'); e.className = 'bub'; e.textContent = text; lab.appendChild(e); w.bubble = e; }
  /* Ambient movement (wander.js): somebody on the viewed floor visits a colleague now and then and walks back. No paper, no bubble, not counted as traffic. */
  var wander = null, wcyc = null;
  /* Real handoffs only: the next person after someone on a task's chain, as the feed lists it. No tasks in the feed means nobody walks. */
  function taskPairs() {
    var out = [], tasks = feed && Array.isArray(feed.tasks) ? feed.tasks : [];
    tasks.forEach(function (t) { if (!t || !Array.isArray(t.chain)) { return; } for (var i = 0; i + 1 < t.chain.length; i++) { var a = t.chain[i], b = t.chain[i + 1]; if (a && b && a.state === 'done' && a.who && b.who && a.who !== b.who && staffBy[a.who] && staffBy[b.who]) { out.push({ from: a.who, to: b.who, prev: i > 0 && t.chain[i - 1] ? t.chain[i - 1].who : null, head: t.chain[0].who }); } } });
    return out;
  }
  var WANDER_OFF = true; /* random wandering is off: only real handoffs walk */
  function ambientTick() {
    if (window.NextWork && charsReady && curFloor && !DEMO && !Q.get('adv') && !document.hidden && staffBy) {
      var nw = performance.now(); if (!wcyc) { wcyc = NextWork.start(nw); }
      var bz = {}, ac = 0; walks.forEach(function (w) { if (!w.done) { bz[w.who] = true; bz[w.to] = true; ac++; } });
      var sf = Object.keys(staffBy).filter(function (id) { return id !== 'reem' && id !== 'owner' && staffBy[id].dept !== 'exec'; }).map(function (id) { var e = eff(staffBy[id]); return { id: id, floor: staffBy[id].floor, dept: staffBy[id].dept, running: e === 'running' || e === 'working' }; });
      var tp = taskPairs(); var cr = NextWork.tick(wcyc, nw, { staff: sf, curFloor: curFloor, busy: bz, active: ac, pairs: tp });
      if (cr) { var isTask = tp.some(function (q) { return q.from === cr.from && q.to === cr.to; }); var cw = startWork({ from: cr.from, to: cr.to, prev: cr.prev, head: cr.head, tag: '' }); if (cw && !isTask) { cw.follow = false; } } /* only a real task walk is followed; a background chain walk never pulls the camera */ /* the camera follows the walker there and back (followMode decides) */
      return;
    }
    if (WANDER_OFF || !window.NextWander || !charsReady || !curFloor || DEMO || Q.get('adv') || document.hidden || !staffBy) { return; }
    var now = performance.now(); if (!wander) { wander = NextWander.start(now); }
    var busy = {}, act = 0; walks.forEach(function (w) { if (!w.done) { busy[w.who] = true; busy[w.to] = true; if (w.ambient) { act++; } } });
    var staff = Object.keys(staffBy).filter(function (id) { return id !== 'reem' && id !== 'owner' && staffBy[id].dept !== 'exec'; }).map(function (id) { return { id: id, floor: staffBy[id].floor }; });
    var r = NextWander.tick(wander, now, { staff: staff, curFloor: curFloor, busy: busy, active: act });
    if (r) { var aw = startWalk({ from: r.from, to: r.to, ambient: true, tag: '' }); if (aw) { aw.follow = false; } }  /* background walks never pull the camera or change the viewed floor */
  }
  function curLeg(w) { return w.legs[w.li]; }
  function beginSeg(w) {
    var lg = curLeg(w); w.i++; if (w.i >= lg.segs.length) { return endLeg(w); }
    var sg = lg.segs[w.i]; w.d = 0; w.pts = null; w.len = 14; w.gate = null; dropWalker(w, true);
    if (sg.kind === 'ride') { w.len = Math.abs(sg.to - sg.from) * 1.6 / EL.speed; w.rideOn = false; if (EL.ride && EL.res === w) { w.d = Math.min(w.len, Math.abs(EL.f - sg.from) * 1.6 / EL.speed); w.rideOn = true; } else { EL.goal = sg.from; } return; } /* a floor rebuild in the middle of a ride resumes it where the car is (it used to wait for a car that never moved) */
    if (sg.kind === 'eleave') { EL.goal = sg.floor; }
    if (w.follow !== false && followOn && w.li === 0 && sg.floor !== curFloor && !w.ownerMoved) { buildFloor(sg.floor); applyPreset('work'); w.ownerMoved = false; }
    if (sg.floor !== curFloor) { w.len = sg.kind === 'pass' ? 16 : 10; return; }
    var pts = segPoints(lg.home && sg.kind === 'direct' ? { kind: 'direct', from: lg.via, to: lg.who } : (lg.home && sg.kind === 'leave' ? { kind: 'leave', from: lg.via, dir: sg.dir } : (lg.home && sg.kind === 'arrive' ? { kind: 'arrive', to: lg.who, dir: sg.dir } : (lg.home && sg.kind === 'eleave' ? { kind: 'eleave', from: lg.via } : (lg.home && sg.kind === 'earrive' ? { kind: 'earrive', to: lg.who } : sg)))));
    if (!pts) { w.len = 8; return; }
    if ((lg.stwork || lg.deliver) && pts.length > 1) { /* stop beside the seated person (not behind his back) so the two can face each other */ var lp = pts[pts.length - 1], sdx = (FL && lp.x + 1.05 > FL.W - 0.9) ? -1.05 : 1.05; if (lp.x + sdx < 0.9) { sdx = 1.05; } pts[pts.length - 1] = Object.assign({}, lp, { x: lp.x + sdx }); }
    w.pts = pts; w.len = 0; for (var i = 1; i < pts.length; i++) { w.len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z, (pts[i].y - pts[i - 1].y)); if (sg.kind === 'eleave' && i === pts.length - 2) { w.gate = w.len; } }
  }
  function walkerId(w) { var lg = curLeg(w); return lg.home ? lg.who : lg.who; }
  function endLeg(w) {
    var lg = curLeg(w);
    if (lg.pause && !lg.paused) {
      lg.paused = true; var pa = actors[lg.who];
      if (lg.sit) { if (pa) { carry(pa, false); } finishSit(w); }
      else if (pa) {
        if (lg.face != null) { pa.grp.rotation.y = lg.face; }
        if (lg.faceSlot && slotsBy[lg.faceSlot]) {
          var fs = slotsBy[lg.faceSlot], ta = actors[lg.faceSlot];
          if (ta && (lg.stwork || lg.deliver) && ta !== pa) { /* the seated person swivels toward the visitor and the visitor looks at him: they face each other */ pa.grp.rotation.y = Math.atan2(ta.grp.position.x - pa.grp.position.x, ta.grp.position.z - pa.grp.position.z); ta.grp.rotation.y = Math.atan2(pa.grp.position.x - ta.grp.position.x, pa.grp.position.z - ta.grp.position.z); w.turned = ta; }
          else { pa.grp.rotation.y = Math.atan2(fs.x - pa.grp.position.x, fs.deskZ - pa.grp.position.z); }
        }
        if (lg.stwork) { carry(pa, false); }
        setMode(pa, lg.stwork ? 'stwork' : (lg.deliver ? 'walkc' : 'idle')); /* handing work over: the folder stays held at the chest */
      }
      w.hold = lg.pause; w.i--; if (lg.say) { showStep(w, lg.say); } w.holdThen = (lg.home || lg.handoff === false) ? 'next' : 'again'; return;
    }
    if (!lg.home && lg.handoff !== false && !w.handed) { var ha = w.cycle ? actors[lg.who] : null; if (ha) { setMode(ha, 'walkc'); carry(ha, true); } w.handed = true; if (!w.ambient) { trafficComplete(w); } w.hold = w.ambient ? 3.2 : 2.6; w.i--; showBubble(w); w.holdThen = 'next'; return; }
    nextLeg(w);
  }
  function nextLeg(w) { rm(w.bubble); w.bubble = null; if (w.turned) { if (w.turned.slot) { placeSeated(w.turned, w.turned.slot); } w.turned = null; } if (w.li + 1 >= w.legs.length) { w.done = true; if (EL.res === w) { EL.res = null; EL.ride = false; } dropWalker(w, false); finishSit(w); return; } w.li++; w.i = -1; dropWalker(w, false); beginSeg(w); }
  function finishSit(w) { var a = actors[w.who]; if (a && a.slot) { placeSeated(a, a.slot); } }
  function dropWalker(w, keepLabel) { var a = w.actor; if (!a) { return; } if (a.visitor) { G.remove(a.grp); rm(a.el); delete actors[a.s.id]; } w.actor = null; if (!keepLabel) { rm(w.tagEl); w.tagEl = null; } }
  function actorFor(id) { var a = actors[id]; if (a) { return a; } var s = staffBy[id]; if (!s) { return null; } /* a walk can outlive its person's staff record (feed or roster refresh mid-walk): no record, no actor */ var v = makeActor(s, 3); if (!v) { return null; } G.add(v.grp); actors[id] = v; v.visitor = true; v.el = mkPill(s, true); return v; }
  function showBubble(w) { rm(w.bubble); w.bubble = null; if (!w.say) { return; } var e = document.createElement('div'); e.className = 'bub'; e.textContent = w.say; lab.appendChild(e); w.bubble = e; var f = staffBy[w.who], t = staffBy[w.to]; if (f && t) { logLine([f.name, t.name, w.say]); } }
  function resumeWalks() { walks.forEach(function (w) { if (!w.done && w.i >= 0) { w.i--; beginSeg(w); } }); }
  function stepWalk(w, dt) {
    if (w.done) { return; }
    if (w.i < 0 && !w.hold) { beginSeg(w); if (w.done) { return; } }
    if (w.hold > 0) { w.hold -= dt; if (w.hold <= 0) { w.hold = 0; if (w.holdThen === 'next') { w.holdThen = ''; nextLeg(w); } else if (w.holdThen === 'again') { w.holdThen = ''; endLeg(w); } } return; }
    var lg = curLeg(w), sg = lg.segs[w.i]; if (!sg) { return; }
    if (sg.kind === 'ride') {
      if (!w.rideOn) { EL.goal = sg.from; if (Math.abs(EL.f - sg.from) > 0.02) { return; } w.rideOn = true; EL.ride = true; EL.f = sg.from; }
      w.d += 1.6 * dt; var pr = Math.min(1, w.d / w.len); EL.f = sg.from + (sg.to - sg.from) * pr; EL.goal = EL.f;
      var ra = w.actor; if (!ra) { ra = w.actor = actorFor(lg.who); if (ra) { ra.grp.visible = true; ra.seated = false; } }
      if (ra) { ra.grp.position.set(1.8, (EL.f - curFloor) * WH, ST.el.cz); ra.grp.rotation.y = Math.PI / 2; ra.inst.position.y = 0; setMode(ra, 'idle'); carry(ra, !!lg.carry); }
      if (w.d >= w.len) { EL.f = sg.to; EL.goal = sg.to; EL.ride = false; w.rideOn = false; return beginSeg(w); }
      return;
    }
    if ((sg.floor === curFloor) !== !!w.pts) { beginSeg2(w); sg = lg.segs[w.i]; if (!sg) { return; } }
    w.d += (sg.kind === 'pass' ? 1.4 : 1.6) * dt;
    if (sg.kind === 'eleave' && w.gate != null && w.d > w.gate && Math.abs(EL.f - sg.floor) > 0.02) { w.d = w.gate; EL.goal = sg.floor; return; }
    if (w.d >= w.len) { return beginSeg(w); }
    if (!w.pts) { return; }
    var a = w.actor; if (!a) { a = w.actor = actorFor(lg.who); if (!a) { return; } a.grp.visible = true; a.seated = false; }
    var q = w.d, p0 = w.pts[0], p1 = w.pts[1], k = 1;
    for (var i = 1; i < w.pts.length; i++) { var sl = Math.hypot(w.pts[i].x - w.pts[i - 1].x, w.pts[i].z - w.pts[i - 1].z, w.pts[i].y - w.pts[i - 1].y); if (q <= sl || i === w.pts.length - 1) { p0 = w.pts[i - 1]; p1 = w.pts[i]; k = sl > 0 ? Math.min(1, q / sl) : 1; break; } q -= sl; }
    var x = p0.x + (p1.x - p0.x) * k, z = p0.z + (p1.z - p0.z) * k, y = p0.y + (p1.y - p0.y) * k;
    if (Math.hypot(p1.x - p0.x, p1.z - p0.z) > 0.01) { a.grp.rotation.y = Math.atan2(p1.x - p0.x, p1.z - p0.z); }
    a.grp.position.set(x, y, z); a.inst.position.y = 0; a.seated = false;
    setMode(a, lg.carry ? 'walkc' : 'walk'); a.mixer.update(dt * 1.1);
    carry(a, lg.carry);
  }
  function beginSeg2(w) { w.i--; beginSeg(w); }
  function carry(a, on) { if (!a.paper) { var m = new THREE.Group(); /* a manila folder with a few sheets, held upright in front of the chest, a hand at each lower side edge (hands are at x +-0.16, y 1.21, z 0.39 in the carry pose) */ var fo = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.022, 0.36), M(0xd9b66c)); m.add(fo); var sh = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.012, 0.335), M(0xffffff, 0.6)); sh.position.set(0, 0.016, 0.012); m.add(sh); var tb = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.022, 0.028), M(0xd9b66c)); tb.position.set(0.07, 0, -0.194); m.add(tb); m.position.set(0, 1.33, 0.4); m.rotation.x = -1.45; a.paper = m; a.grp.add(m); } a.paper.visible = on; }

  /* ---------- picker + chain ---------- */
  var flEl = document.getElementById('fl');
  function buildPicker() { flEl.textContent = ''; [9, 8, 7, 6, 5, 4, 3, 2, 1].forEach(function (n) { var b = document.createElement('button'); b.dataset.n = n; ['b','span','small'].forEach(function (k, ix) { var q = document.createElement(k); q.textContent = ix === 0 ? String(n) : (ix === 1 ? (SHORT[floorDept(n)] || '') : ''); b.appendChild(q); }); b.onclick = function () { buildFloor(n); applyPreset('work'); if (window.Remember) { window.Remember.save(n, 'work'); } }; flEl.appendChild(b); }); buildPickerCounts(); updatePickerOn(); }
  function buildPickerCounts() { [].forEach.call(flEl.children, function (b) { var n = +b.dataset.n, c = n === 9 ? 0 : floorStaff(n).filter(function (s) { return eff(s) === 'running' || eff(s) === 'working'; }).length; b.querySelector('small').textContent = c ? '● ' + c : ''; }); }
  function updatePickerOn() { [].forEach.call(flEl.children, function (b) { b.classList.toggle('on', +b.dataset.n === curFloor); }); }
  var chainEl = document.getElementById('chain');
  function showChain(title, steps, active) { chainEl.hidden = false; chainEl.textContent = ''; function sp(c, t) { var q = document.createElement('span'); q.className = c; q.textContent = t; chainEl.appendChild(q); } sp('ti', title); steps.forEach(function (s, i) { sp('st ' + (i < active ? 'done' : (i === active ? 'act' : '')), s); if (i < steps.length - 1) { sp('ar', '←'); } }); }
  var chains = [];
  function runChain(task) {
    var names = task.chain.map(function (c) { return (staffBy[c.who] || {}).name || c.who; }), C = { task: task, names: names, i: 0, w: null, wait: 0, st: 'go' }; showChain(task.title, names, 0); chains.push(C); return C;
  }
  function chainStep(dt) {
    chains.forEach(function (C) {
      if (C.st === 'done') { return; }
      if (C.st === 'walk' && C.w && C.w.handed) { C.st = 'wait'; C.wait = 3.5; }
      else if (C.st === 'wait') { C.wait -= dt; if (C.wait <= 0) { C.st = 'go'; } }
      if (C.st === 'go') {
        var t = C.task; if (C.i >= t.chain.length - 1) { showChain(t.title, C.names, C.names.length); C.st = 'done'; return; }
        var a = t.chain[C.i], b = t.chain[C.i + 1]; C.w = startWalk({ from: a.who, to: b.who, say: b.say || a.say, tag: t.title }); showChain(t.title, C.names, C.i + 1); C.i++; C.st = C.w ? 'walk' : 'go'; if (!C.w) { C.i--; C.st = 'done'; }
      }
    });
    chains = chains.filter(function (C) { return C.st !== 'done'; });
  }
  window.Office3D = { _preset: function () { return curPreset; }, _floor: function () { return curFloor; }, _walk: function (a, b) { var w = startWalk({ from: a, to: b, tag: '' }); return !!w; }, _walks: function () { return walks.filter(function (w) { return !w.done; }).map(function (w) { var sg = w.legs[w.li] && w.legs[w.li].segs[Math.max(0, w.i)]; return { who: w.who, to: w.to, leg: w.li, seg: sg ? sg.kind : '', follow: w.follow, elev: EL.f, ride: !!EL.ride, tagv: !!(w.tagEl && w.tagEl.style.display !== 'none'), anchored: !!(w.actor && w.actor.grp.parent) }; }); }, _cctv: function () { return CCTV.mesh ? CCTV.k : -1; }, _rf: function () { return rfOn; }, _sky: function (h) { if (h !== undefined) { Q.set('hour', String(h)); } skyRefresh(true); return JSON.stringify({ h: skyHour, hemi: skyHemi ? skyHemi.intensity : null, sun: skySun ? skySun.intensity : null }); }, _glow: function (id) { var sl = slotsBy[id]; return sl && sl.glowM ? sl.glowM.color.getHexString() : null; }, setSay: setSay, getSay: getSay, _sayEl: function () { var a = actors.owner; return a && a.say ? { text: a.say.textContent, shown: a.say.style.display !== 'none', html: a.say.innerHTML } : null; }, _trip: function (a, b, e) { var q = legs(a, b, e !== false); return JSON.stringify(q ? q.map(function (s) { return s.kind; }) : null); }, _ids: function (n) { return JSON.stringify(floorStaff(n).map(function (s) { return s.id; })); }, _elev: function () { return JSON.stringify({ f: EL.f, goal: EL.goal, res: !!EL.res, ride: !!EL.ride, shaft: ST.el, hole: ST.n > 1 ? holeOf(ST.n) : null }); }, _setEl: function (f, g) { EL.f = f; EL.goal = g == null ? f : g; elUpdate(0); }, _tickEl: function (sec) { var D = 0.05, n = Math.round(sec / D); for (var i = 0; i < n; i++) { elUpdate(D); } return EL.f; }, _doors: function (k) { return elOpen(k); }, _inFrame: function (id) { var a = actors[id]; if (!a) { return false; } cam.updateMatrixWorld(); var v = new THREE.Vector3(a.grp.position.x, a.grp.position.y + 1.0, a.grp.position.z).project(cam); return v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95; }, addAvoid: function (sel) { if (typeof sel === 'string' && avoidSel.indexOf(sel) < 0) { avoidSel.push(sel); } }, _frames: function () { return frameN; }, _labels: function () { stepCam(0.01); labelsPass(); walkPins(); }, _tasks: feedTasks, _hops: function () { return hopCount; }, _scr: function (id) { var a = actors[id]; return a ? scrOf(a) : null; }, _pills: function () { var out = {}; Object.keys(actors).forEach(function (k) { var a = actors[k]; out[k] = { pill: a.el ? (a.el.style.display === 'none' ? 'hidden' : 'visible') : 'none', why: a.el ? (a.el.dataset.why || '') : '' }; }); return out; }, _says: function () { return walks.map(function (w) { return w.say; }); }, _setFeed: setFeed, _eff: eff, _counts: function () { return [].map.call(flEl.children, function (b) { return b.querySelector('small').textContent; }); }, _pill: function (s) { return mkPill(s, false); }, _log: function (a) { logLine(a); }, step: function (sec) { var D = sec > 40 ? 0.2 : 0.05, n = Math.round(sec / D); for (var i = 0; i < n; i++) { tAll += D; fxTick(); chainStep(D); walks.forEach(function (x) { stepWalk(x, D); }); walks = walks.filter(function (x) { return !x.done; }); if (EL.res && walks.indexOf(EL.res) < 0) { EL.res = null; EL.ride = false; } elUpdate(D); if (sec < 40) { trackWalker(); stepCam(D); camApply(); } } Object.keys(actors).forEach(function (k) { typing(actors[k], tAll); }); tvAnimate(true); }, focusFloor: function (n) { buildFloor(n); applyPreset('work'); }, floorOfPerson: function (id) { var p = staffBy[id]; return id === 'reem' || id === 'owner' ? 9 : (p ? p.floor : 0); }, focusPerson: function (id) { var n = (id === 'reem' || id === 'owner') ? 9 : (staffBy[id] && staffBy[id].floor); if (!n) { return false; } if (curFloor !== n) { buildFloor(n); } whenChars(function () { var a = actors[id]; if (!a) { return; } var p = a.grp.position; camT = { tx: p.x, ty: 1.1, tz: p.z, yaw: camS.yaw, pitch: 0.3, dist: 5, fov: 48 }; camU = null; userT = -1e9; }); return true; }, setFloor: function (n) { buildFloor(n); applyPreset('work'); }, preset: applyPreset, follow: function (b) { setFollowMode(b ? 'active' : 'off'); return followOn; }, isFollow: function () { return followOn; }, followMode: function (m) { return m === undefined ? followMode : setFollowMode(m); }, _clamp: function () { clampCam(); return [camS.tx, camS.ty, camS.tz, camS.dist]; }, _camU: function () { return camU; }, _stack: function () { return JSON.stringify(shellLevels); }, _scene: function () { return scene; }, _tvSnap: function () { return tvS ? tvS.c.toDataURL() : ''; }, _tvPhase: function (v) { tvPhase = v; drawTV(); return tvS ? tvS.c.toDataURL() : ''; }, _tv: function () { return JSON.stringify(tvS ? { n: tvS.n, rows: tvS.rows } : null); }, _seg: function (sg) { var q = segPoints(sg); return JSON.stringify(q); }, _stairInfo: function () { return JSON.stringify({ n: ST.n, rise: ST.rise, cz: ST.cz, hole: ST.n > 1 ? holeOf(ST.n) : null, door: ST.door, lanes: [lane(1), lane(2)], slots: Object.keys(slotsBy) }); }, _staffCount: function (n) { return n === 9 ? 2 : floorStaff(n).length; }, _camSet: function (o) { camT = null; camU = null; for (var k in o) { camS[k] = o[k]; } stepCam(0.001); }, _tvFit: function (k) { var t9 = k ? tvS2 : tvS; if (!t9 || !t9.grp) { return null; } stepCam(0.001); cam.updateMatrixWorld(); var m = 0, g = t9.grp.position; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { var v = new THREE.Vector3(g.x + c[0] * t9.tw / 2, g.y + c[1] * t9.th / 2, g.z).project(cam); m = Math.max(m, Math.abs(v.x), Math.abs(v.y)); }); return m; }, _tvRectPx: function (k) { var t9 = k ? tvS2 : tvS; if (!t9 || !t9.grp) { return null; } stepCam(0.001); cam.updateMatrixWorld(); var xs = [], ys = [], g = t9.grp.position; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (c) { var v = new THREE.Vector3(g.x + c[0] * (t9.tw / 2 + 0.15), g.y + c[1] * (t9.th / 2 + 0.15), g.z).project(cam); xs.push((v.x + 1) / 2 * innerWidth); ys.push((1 - v.y) / 2 * innerHeight); }); return JSON.stringify({ left: Math.min.apply(null, xs), right: Math.max.apply(null, xs), top: Math.min.apply(null, ys), bottom: Math.max.apply(null, ys), vis: t9.grp.visible }); }, _cam: function () { return JSON.stringify([camS, cam.position.toArray()]); }, tvInfo: function () { return tvS ? { n: tvS.n } : null; }, walk: startWalk, work: startWork, _post: function () { return JSON.stringify({ on: !!PP, built: !!POST, passes: POST ? POST.passes.length : 0, k: POSTK }); }, _q: function () { return QG ? QG.tier() : -1; }, _sh: function () { return renderer.shadowMap.enabled; }, _pr: function () { return renderer.getPixelRatio(); }, _fx: function () { return JSON.stringify({ fx: FX, env: !!scene.environment, fog: !!scene.fog, envK: ENVK, lk: LK }); }, _boardX: function () { return tvS ? tvS.tx : null; }, chain: runChain, actors: function () { return actors; }, walks: function () { return walks; }, nudge: function (y, z) { OFS.y = y; OFS.z = z; Object.keys(actors).forEach(function (k) { if (actors[k].slot) { placeSeated(actors[k], actors[k].slot); } }); }, shot: function () { return renderer.domElement.toDataURL('image/png'); } };
  document.getElementById('bTop').onclick = function () { applyPreset('top'); }; document.getElementById('bWork').onclick = function () { applyPreset('work'); };
  document.getElementById('bLounge').onclick = function () { applyPreset('lounge'); }; document.getElementById('bStairs').onclick = function () { applyPreset('stairs'); };
  if (DEMO) { document.getElementById('test').style.display = 'block'; }

  var clock = new THREE.Clock(), vv = new THREE.Vector3(), tAll = 0;
  function pin(el, x, y, z) { vv.set(x, y, z).project(cam); var vis = vv.z < 1 && Math.abs(vv.x) < 1.1 && Math.abs(vv.y) < 1.1; el.style.display = vis ? '' : 'none'; var px = (vv.x + 1) / 2 * innerWidth, hw = (el.offsetWidth || 0) / 2 + 6; px = Math.max(hw, Math.min(innerWidth - hw, px)); el.style.left = px + 'px'; el.style.top = ((1 - vv.y) / 2 * innerHeight) + 'px'; }
  function labelsPass() {
    Object.keys(actors).forEach(function (k) { var a = actors[k]; if (a.el) { if (!a.grp.visible) { a.el.style.display = 'none'; } else { pin(a.el, a.grp.position.x, a.grp.position.y + (a.mode === 'sit' ? 1.42 : 1.92), a.grp.position.z); } } });
    declutter(); sayPass(); frameN++;
  }
  function walkPins() { walks.forEach(function (x) { var lg = curLeg(x), a = x.actor || (x.bubble && lg && lg.sit ? actors[lg.who] : null); if (!a || !a.grp.parent) { if (x.tagEl) { x.tagEl.style.display = 'none'; } if (x.bubble) { x.bubble.style.display = 'none'; } return; } if (x.bubble) { pin(x.bubble, a.grp.position.x, a.grp.position.y + 2.75, a.grp.position.z); if (x.bubble.style.display !== 'none') { nudgeOffUI(x.bubble); } } if (lg && lg.carry && x.tag) { if (!x.tagEl) { x.tagEl = document.createElement('div'); x.tagEl.className = 'tag'; x.tagEl.textContent = '' + x.tag; lab.appendChild(x.tagEl); } pin(x.tagEl, a.grp.position.x, a.grp.position.y + 1.25, a.grp.position.z); if (x.tagEl.style.display !== 'none') { nudgeOffUI(x.tagEl); } } else if (x.tagEl) { rm(x.tagEl); x.tagEl = null; } if (a.hidden) { if (x.tagEl) { x.tagEl.style.display = 'none'; } if (x.bubble) { x.bubble.style.display = 'none'; } } }); }
  /* post-processing chain: render -> ambient occlusion -> low bloom -> SMAA -> tone mapping and sRGB (OutputPass replaces the renderer's own, so no double mapping) */
  function postFree() { if (POST) { try { POST.passes.forEach(function (p) { if (p.dispose) { p.dispose(); } }); if (POST.dispose) { POST.dispose(); } } catch (e) { /* freeing is best effort */ } POST = null; postKey = ''; } }
  function postBuild() {
    var P = window.O3Post, w = innerWidth, h = innerHeight, pr = renderer.getPixelRatio();
    var comp = new P.EffectComposer(renderer); comp.setPixelRatio(pr); comp.setSize(w, h);
    var ao = new P.GTAOPass(scene, cam, w * pr, h * pr);
    ao.updateGtaoMaterial({ radius: 0.4, distanceExponent: 1, thickness: 1.5, scale: 1, samples: 16, distanceFallOff: 1, screenSpaceRadius: false });
    ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 4, radiusExponent: 1, rings: 2, samples: 16 });
    var bl = new P.UnrealBloomPass(new THREE.Vector2(w * pr, h * pr), 0.15, 0.5, 4);
    comp.addPass(new P.RenderPass(scene, cam)); comp.addPass(ao); comp.addPass(bl); comp.addPass(new P.SMAAPass(w * pr, h * pr)); comp.addPass(new P.OutputPass());
    POST = comp; POST.ao = ao; POST.bloom = bl; postKey = w + 'x' + h + '@' + pr;
  }
  function postRender(dt, w, h) {
    if (!POST) { postBuild(); }
    var pr = renderer.getPixelRatio(), k = w + 'x' + h + '@' + pr;
    if (k !== postKey) { POST.setPixelRatio(pr); POST.setSize(w, h); postKey = k; }
    POST.ao.blendIntensity = 0.9 * POSTK; POST.bloom.strength = 0.15 * POSTK; /* both follow the sky clock so night keeps its mood */
    POST.render(dt);
  }
  /* frame-time quality governor (quality.js): steps the picture down on a slow screen. Recovery (phase 1): after 10 min of frames under 18 ms it undoes ONE of the pr / pr1 steps (pixel ratio, blink and breath), then waits 30 min; if it slows again it steps down and locks step-ups for the session. Post and shadows are never raised again. */
  var QG = null; (function () {
    if (!window.Quality || Q.get('q') === 'off') { return; }
    var basePR = renderer.getPixelRatio();
    QG = window.Quality.create({ steps: ['post', 'pr', 'pr1', 'shadows'], upSteps: ['pr', 'pr1'], upMs: 600000, upSlowMs: 18, upCooldownMs: 1800000, onUp: function (nm) {
      if (nm === 'pr1') { renderer.setPixelRatio(Math.min(basePR, 1.25)); }
      else if (nm === 'pr') { renderer.setPixelRatio(basePR); if (window.CharLife) { window.CharLife.on = true; } }
    }, onStep: function (nm) {
      if (nm === 'post') { PP = false; postFree(); if (scene.background && scene.background.setHex) { skyApply(); } }
      else if (nm === 'pr') { renderer.setPixelRatio(Math.min(basePR, 1.25)); if (window.CharLife) { window.CharLife.on = false; } }   /* idle blink and breath go off on the low tier */
      else if (nm === 'pr1') { renderer.setPixelRatio(1); }
      else if (nm === 'shadows') { renderer.shadowMap.enabled = false; if (skySun) { skySun.castShadow = false; } scene.traverse(function (o) { if (o.isMesh && o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { m.needsUpdate = true; }); } }); }
    } });
    var fq = Q.get('q'); if (fq !== null && /^[0-4]$/.test(fq)) { QG.force(+fq); }
  })();
  function camApply() {
    var cp = Math.cos(camS.pitch); cam.position.set(camS.tx + Math.sin(camS.yaw) * cp * camS.dist, camS.ty + Math.sin(camS.pitch) * camS.dist, camS.tz + Math.cos(camS.yaw) * cp * camS.dist);
    if (curPreset === 'tv' && tvAsp && Math.abs(innerWidth / innerHeight - tvAsp) > 0.01) { applyPreset('tv'); } cam.fov = camS.fov; cam.lookAt(camS.tx, camS.ty, camS.tz); cam.updateProjectionMatrix();
  }
  function frame() {
    if (CTX && CTX.state().paused) { setTimeout(frame, 250); return; }
    if (QG) { QG.frame(performance.now()); }
    var dt = Math.min(clock.getDelta(), 0.1); tAll += dt;
    var w = innerWidth, h = innerHeight; if (renderer.domElement.width !== Math.floor(w * renderer.getPixelRatio())) { renderer.setSize(w, h, false); cam.aspect = w / h; }
    trackWalker();
    stepCam(dt);
    if (!Q.get('adv')) { chainStep(dt); walks.forEach(function (x) { stepWalk(x, dt); }); walks = walks.filter(function (x) { return !x.done; }); }
    if (EL.res && walks.indexOf(EL.res) < 0) { EL.res = null; EL.ride = false; }
    elUpdate(dt); ambientTick();
    if (Date.now() - trafficLast > 60000) { trafficRefresh(); }
    skyRefresh(false);
    fxTick();
    Object.keys(actors).forEach(function (k) { typing(actors[k], tAll); });
    glowScreens(dt);
    tvAnimate(false);
    cctvTick();
    if (PP) { postRender(dt, w, h); } else { renderer.render(scene, cam); }
    labelsPass();
    walkPins();
    requestAnimationFrame(frame);
  }
  initChars();
  loadFeed(function () {
    var mem = window.Remember && !Q.has('f') && !Q.has('v') && !DEMO && !SNAP && !Q.get('fp') && !Q.get('walk') ? window.Remember.read() : {}; /* remember.js: the last floor and view, only when the address names neither (URL wins) */
    buildFloor(+(Q.get('f') || mem.floor || 4)); applyPreset(Q.get('v') || mem.preset || 'work', true);
    whenChars(function () { window.__ready = true; if (Q.get('fp')) { window.Office3D.focusPerson(Q.get('fp')); } });
    requestAnimationFrame(frame);
    if (DEMO) { whenChars(function () { setTimeout(function () { if (Q.get('walk')) { var pr = Q.get('walk').split(','); startWalk({ from: pr[0], to: pr[1], say: 'تمام، خد المنشور', tag: 'منشور' }); } else { startDemo(); } if (Q.get('adv')) { window.Office3D.step(+Q.get('adv')); } }, Q.get('adv') ? 200 : 1500); }); }
    setInterval(function () { loadFeed(); }, 30000);
  });
  function startDemo() {
    runChain({ title: 'منشور فيسبوك', chain: [{ who: 'c2' }, { who: 'c4', say: 'خلصت المسودة، راجعيها يا محمود' }, { who: 'c6', say: 'راجعتها، بعتها للتدقيق' }, { who: 'reem', say: 'تمام، هسلمها للمالك' }, { who: 'owner', say: 'اتفضل، المنشور جاهز' }] });
  }
})();
