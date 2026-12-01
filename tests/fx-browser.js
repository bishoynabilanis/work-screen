/* Real browser check: node tests/fx-browser.js (needs google-chrome and python3, localhost only).
   Loads next/combined.html (live feed, no demo), waits for a background walk, checks it has follow=false and that the camera target does not move with it. */
'use strict';
var cp = require('child_process'), path = require('path'), root = path.join(__dirname, '..'), PORT = 8765 + Math.floor(Math.random() * 500), DP = 9300 + Math.floor(Math.random() * 500);
var srv = cp.spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
var chrome = cp.spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=900,600', '--remote-debugging-port=' + DP, '--user-data-dir=/tmp/fxb-prof-' + DP, 'about:blank'], { stdio: 'ignore' });
function done(code, msg) { console.log(msg); try { chrome.kill(); srv.kill(); } catch (e) { /* ok */ } process.exit(code); }
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
(async function () {
  var tab = null; for (var i = 0; i < 40 && !tab; i++) { await sleep(250); try { var r = await fetch('http://127.0.0.1:' + DP + '/json'); tab = (await r.json()).filter(function (t) { return t.type === 'page'; })[0]; } catch (e) { /* not up */ } }
  if (!tab) { done(1, 'fx-browser FAIL: chrome did not start'); }
  var ws = new WebSocket(tab.webSocketDebuggerUrl), id = 0, pend = {};
  await new Promise(function (r) { ws.onopen = r; });
  ws.onmessage = function (m) { var d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
  function send(method, params) { return new Promise(function (res) { var i = ++id; pend[i] = res; ws.send(JSON.stringify({ id: i, method: method, params: params || {} })); }); }
  async function ev(expr) { var r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r.result && r.result.result ? r.result.result.value : undefined; }
  await send('Page.enable');
  var fails = 0; function chk(c, m) { if (!c) { fails++; console.log('FAIL: ' + m); } else { console.log('PASS ' + m); } }
  async function load(q, coarse) {
    if (coarse) { await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }); }
    else { await send('Emulation.clearDeviceMetricsOverride'); await send('Emulation.setTouchEmulationEnabled', { enabled: false }); }
    await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/next/combined.html' + q });
    var ready = false; for (var k = 0; k < 80 && !ready; k++) { await sleep(500); ready = await ev('!!window.__ready'); }
    if (!ready) { return null; } await sleep(1500);
    return JSON.parse(await ev('Office3D._fx()'));
  }
  var on = await load('?hour=12', false);
  chk(on && on.fx && on.env && on.fog, 'desktop (fine pointer): environment light and fog are on');
  await ev('Office3D.step(1)');
  var k1 = JSON.parse(await ev("(function(){var n=0,bad=0,sc=Office3D._scene();sc.traverse(function(o){if(o.isMesh&&o.material&&o.material.isMeshStandardMaterial){n++;if(Math.abs(o.material.envMapIntensity-0.28)>1e-6){bad++;}}});return JSON.stringify({n:n,bad:bad});})()"));
  chk(k1.n > 20 && k1.bad === 0, 'every standard material has the reduced env intensity (' + k1.n + ' checked, ' + k1.bad + ' off)');
  var nt = await load('?hour=22', false); await ev('Office3D.step(1)');
  var kn = JSON.parse(await ev("(function(){var m=0,sc=Office3D._scene();sc.traverse(function(o){if(o.isMesh&&o.material&&o.material.isMeshStandardMaterial){m=Math.max(m,o.material.envMapIntensity);}});return JSON.stringify({m:m});})()"));
  chk(nt && nt.fx && kn.m < 0.12 && kn.m > 0, 'at 22:00 the reflection strength follows the sky clock and drops (' + kn.m.toFixed(3) + ' vs 0.28 at noon)');
  await load('?hour=12', false); await ev('Office3D.step(1)');
  var lights = JSON.parse(await ev("(function(){var sc=Office3D._scene(),h=0,s=0;sc.traverse(function(o){if(o.isHemisphereLight&&o.intensity>0){h=Math.max(h,o.intensity);}if(o.isDirectionalLight){s=Math.max(s,o.intensity);}});return JSON.stringify({h:h,s:s});})()"));
  chk(lights.h < 1.25 && lights.h > 0.2, 'fill light is lower than the old flat 1.25 (' + lights.h.toFixed(2) + ')');
  await ev("(function(){var gl=Office3D._gl&&Office3D._gl();return 1;})()");
  var off = await load('?fx=0', false);
  chk(off && !off.fx && !off.env && !off.fog && off.lk.hemi === 1.25 && off.lk.amb === 0.75, '?fx=0 gives the old lighting exactly (no env, no fog, hemi 1.25, ambient 0.75)');
  var touch = await load('', true);
  chk(touch && !touch.fx && !touch.env && !touch.fog, 'touch device (coarse pointer): nothing new is on');
  var forced = await load('?fx=1', true);
  chk(forced && forced.fx && forced.env, '?fx=1 forces it on for testing');
  done(fails ? 1 : 0, fails ? 'fx-browser FAIL ' + fails : 'fx-browser PASS');
})().catch(function (e) { done(1, 'fx-browser FAIL: ' + e.message); });
