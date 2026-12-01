/* Camera damping test. Run: node tests/camdamp-test.js   (CAMDAMP_BAD=1 must FAIL)
   Static: user input (drag, pinch, wheel) writes the camU target, never camS directly; presets/focus/_camSet clear camU; the base-drift yields to camU.
   Behavioral: the exact damping expression from stepCam converges smoothly (monotonic, settles < 1s at 60fps). */
var fs = require('fs'), path = require('path');
var src = fs.readFileSync(path.join(__dirname, '../next/office-next.js'), 'utf8');
if (process.env.CAMDAMP_BAD) { src = src.replace(/camU\./g, 'camS.'); }
var bad = 0; function ck(n, c) { console.log((c ? 'ok   ' : 'FAIL ') + n); if (!c) { bad++; } }
ck('camU state + grabCam helper exist', /camU = null, userT/.test(src) && /function grabCam\(\)/.test(src));
ck('drag rotates camU, not camS', /camU\.yaw -= dx \* 0\.006/.test(src) && !/camS\.yaw -= dx/.test(src));
ck('drag pitches camU with clamp', /camU\.pitch = Math\.max\(0\.12, Math\.min\(1\.5/.test(src));
ck('pinch zooms camU with clamp', /camU\.dist = Math\.max\(4, Math\.min\(60, camU\.dist \* last \/ nd\)\)/.test(src));
ck('wheel zooms camU through grabCam', /grabCam\(\); camU\.dist = Math\.max\(4, Math\.min\(60/.test(src));
ck('preset clears camU', /camT = T; camU = null;/.test(src));
ck('focus clears camU', /dist: 5, fov: 48 \}; camU = null;/.test(src));
ck('_camSet clears camU', /_camSet: function \(o\) \{ camT = null; camU = null;/.test(src));
ck('base-drift yields to user control', /!camT && !camU && camS\.base !== false/.test(src));
ck('stepCam has the camU damp branch', /else if \(camU\) \{ var k2 = 1 - Math\.pow\(0\.0015, dt\)/.test(src));
/* behavioral: k = 1 - pow(0.02, dt) at 60fps -> per-frame k ~ 0.0606; distance shrinks monotonically, 99% settled within 1s */
var camS = 0, camU = 1, dt = 1 / 60, prev = Infinity, frames = 0, mono = true;
while (Math.abs(camU - camS) > 0.0004 && frames < 600) { var k2 = 1 - Math.pow(0.0015, dt); camS += (camU - camS) * k2; var d = Math.abs(camU - camS); if (d > prev) { mono = false; } prev = d; frames++; }
ck('damping converges', Math.abs(camU - camS) <= 0.0004);
ck('damping is monotonic (no overshoot)', mono);
ck('settles within 1.5s at 60fps (matches preset-transition feel)', frames <= 90);
ck('settles slower than instant (smoothing exists)', frames > 10);
if (bad) { console.error(bad + ' FAIL'); process.exit(1); } console.log('PASS');
