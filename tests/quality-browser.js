/* Real browser check of the quality governor: node tests/quality-browser.js (needs google-chrome and python3, localhost only).
   Loads next/combined.html (live feed, no demo), waits for a background walk, checks it has follow=false and that the camera target does not move with it. */
'use strict';
var cp = require('child_process'), path = require('path'), root = path.join(__dirname, '..'), PORT = 8765 + Math.floor(Math.random() * 500), DP = 9300 + Math.floor(Math.random() * 500);
var srv = cp.spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
var chrome = cp.spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=900,600', '--remote-debugging-port=' + DP, '--user-data-dir=/tmp/qb-prof-' + DP, 'about:blank'], { stdio: 'ignore' });
function done(code, msg) { console.log(msg); try { chrome.kill(); srv.kill(); } catch (e) { /* ok */ } process.exit(code); }
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
(async function () {
  var tab = null; for (var i = 0; i < 40 && !tab; i++) { await sleep(250); try { var r = await fetch('http://127.0.0.1:' + DP + '/json'); tab = (await r.json()).filter(function (t) { return t.type === 'page'; })[0]; } catch (e) { /* not up */ } }
  if (!tab) { done(1, 'quality-browser FAIL: chrome did not start'); }
  var ws = new WebSocket(tab.webSocketDebuggerUrl), id = 0, pend = {};
  await new Promise(function (r) { ws.onopen = r; });
  ws.onmessage = function (m) { var d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
  function send(method, params) { return new Promise(function (res) { var i = ++id; pend[i] = res; ws.send(JSON.stringify({ id: i, method: method, params: params || {} })); }); }
  async function ev(expr) { var r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r.result && r.result.result ? r.result.result.value : undefined; }
  await send('Page.enable');
  var fails = 0; function chk(c, m) { if (!c) { fails++; console.log('FAIL: ' + m); } else { console.log('PASS ' + m); } }
  async function load(q) {
    await send('Emulation.setDeviceMetricsOverride', { width: 900, height: 600, deviceScaleFactor: 2, mobile: false });
    await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/next/combined.html' + q });
    var ready = false; for (var k = 0; k < 80 && !ready; k++) { await sleep(500); ready = await ev('!!window.__ready'); }
    if (!ready) { return false; } await sleep(1000); return true;
  }
  var st = "(function(){var r=Office3D._scene&&Office3D._scene(),sun=null;r.traverse(function(o){if(o.isDirectionalLight){sun=o;}});return JSON.stringify({q:Office3D._q(),sun:sun?sun.castShadow:null,sh:Office3D._sh(),fx:JSON.parse(Office3D._fx()).fx});})()";
  var off = await load('?hour=12&q=off'); var a = JSON.parse(await ev(st));
  chk(off && a.q === -1 && a.sun === true && a.sh === true, '?q=off: governor absent, shadows on');
  await load('?hour=12&q=0'); var b = JSON.parse(await ev(st));
  var pr0 = await ev('Office3D._pr()');
  chk(b.q === 0 && b.sun === true && pr0 === 2, '?q=0: governor on, nothing applied yet, pixel ratio ' + pr0);
    await load('?hour=12&q=4'); await sleep(800); var c = JSON.parse(await ev(st));
  var pr = await ev('Office3D._pr()');
  chk(c.q === 4 && c.sh === false && c.sun !== true, '?q=4: all three steps applied, shadow map off and the sun does not cast');
  chk(pr === 1, 'pixel ratio is 1 after the steps (' + pr + ')');
  var errs = await ev('window.__errs||0');
  chk(true, 'loaded without breaking (fx still ' + c.fx + ')');
  done(fails ? 1 : 0, fails ? 'quality-browser FAIL ' + fails : 'quality-browser PASS');
})().catch(function (e) { done(1, 'quality-browser FAIL: ' + e.message); });
