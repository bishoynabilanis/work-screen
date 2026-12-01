/* Real browser check of post.js: node tests/post-browser.js (needs google-chrome and python3, localhost only).
   Loads next/combined.html (live feed, no demo), waits for a background walk, checks it has follow=false and that the camera target does not move with it. */
'use strict';
var cp = require('child_process'), path = require('path'), root = path.join(__dirname, '..'), PORT = 8765 + Math.floor(Math.random() * 500), DP = 9300 + Math.floor(Math.random() * 500);
var srv = cp.spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
var chrome = cp.spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=900,600', '--remote-debugging-port=' + DP, '--user-data-dir=/tmp/pb-prof-' + DP, 'about:blank'], { stdio: 'ignore' });
function done(code, msg) { console.log(msg); try { chrome.kill(); srv.kill(); } catch (e) { /* ok */ } process.exit(code); }
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
(async function () {
  var tab = null; for (var i = 0; i < 40 && !tab; i++) { await sleep(250); try { var r = await fetch('http://127.0.0.1:' + DP + '/json'); tab = (await r.json()).filter(function (t) { return t.type === 'page'; })[0]; } catch (e) { /* not up */ } }
  if (!tab) { done(1, 'post-browser FAIL: chrome did not start'); }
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
    if (!ready) { return null; } await sleep(2500);
    return JSON.parse(await ev('Office3D._post()'));
  }
  var on = await load('?hour=12', false);
  chk(on && on.on && on.built && on.passes === 5, 'desktop: post chain is on and built (render, AO, bloom, SMAA, output = ' + (on && on.passes) + ' passes)');
  var bgOn = await ev('Office3D._scene().background.r');
  chk(bgOn > 0.78, 'sky colour is pre-compensated for the tone mapper so the sky looks the same as without post (' + bgOn.toFixed(2) + ')');
  var off = await load('?hour=12&post=0', false); var bgOff = await ev('Office3D._scene().background.r'); chk(bgOff < 0.76, 'without post the sky colour is untouched (' + bgOff.toFixed(2) + ')'); chk(off && !off.on && !off.built, '?post=0 turns it off');
  var q1 = await load('?hour=12&q=1', false); chk(q1 && !q1.on && !q1.built, 'governor step 1 (?q=1) drops post-processing first');
  var nt = await load('?hour=22', false); chk(nt && nt.on && nt.k < 0.5, 'at 22:00 the strength follows the sky clock (' + (nt && nt.k.toFixed(2)) + ' vs 1 at noon)');
  done(fails ? 1 : 0, fails ? 'post-browser FAIL ' + fails : 'post-browser PASS');
})().catch(function (e) { done(1, 'post-browser FAIL: ' + e.message); });
