/* Real browser check: node tests/label-floor1-browser.js (needs google-chrome and python3, localhost only). Phone portrait 390x844, floor 1: both labels are placed, none overlap each other or the floor chips. */

'use strict';
var cp = require('child_process'), path = require('path'), root = path.join(path.join(__dirname, '..')), PORT = 8765 + Math.floor(Math.random() * 500), DP = 9300 + Math.floor(Math.random() * 500);
var srv = cp.spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
var chrome = cp.spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=900,600', '--remote-debugging-port=' + DP, '--user-data-dir=/tmp/hrf-prof-' + DP, 'about:blank'], { stdio: 'ignore', detached: true }); /* own process group, so done() can end Chrome and all its helpers */
function done(code, msg) { console.log(msg); try { process.kill(-chrome.pid, 'SIGKILL'); } catch (e0) { /* gone */ } try { chrome.kill(); srv.kill(); } catch (e) { /* ok */ } process.exit(code); }
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
(async function () {
  var tab = null; for (var i = 0; i < 40 && !tab; i++) { await sleep(250); try { var r = await fetch('http://127.0.0.1:' + DP + '/json'); tab = (await r.json()).filter(function (t) { return t.type === 'page'; })[0]; } catch (e) { /* not up */ } }
  if (!tab) { done(1, 'label-floor1-browser FAIL: chrome did not start'); }
  var ws = new WebSocket(tab.webSocketDebuggerUrl), id = 0, pend = {};
  await new Promise(function (r) { ws.onopen = r; });
  var pageErrs = []; ws.onmessage = function (m) { var d = JSON.parse(m.data); if (d.method === 'Runtime.exceptionThrown') { var ed = d.params.exceptionDetails; pageErrs.push((ed.exception && ed.exception.description) || ed.text); } if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
  function send(method, params) { return new Promise(function (res) { var i = ++id; pend[i] = res; ws.send(JSON.stringify({ id: i, method: method, params: params || {} })); }); }
  async function ev(expr) { var r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.result && r.result.exceptionDetails) { console.log('JS error: ' + JSON.stringify(r.result.exceptionDetails.exception && r.result.exceptionDetails.exception.description).slice(0, 200)); } return r.result && r.result.result ? r.result.result.value : undefined; }
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }); await send('Page.enable'); await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/next/combined.html' });
  var ready = false; for (var k = 0; k < 80 && !ready; k++) { await sleep(500); ready = await ev('!!window.__ready'); }
  var fails = 0; function chk(c, m) { if (!c) { fails++; console.log('FAIL: ' + m); } }
  chk(ready, 'the scene is ready');
  /* floor 1 has two people with long names (Trend Radar package producer / breaking trends) at 390x844: both keep a label, no two labels overlap, none sits on the floor chips. Labels are positioned in the frame callback (pin() projects with camera matrices that only a rendered frame refreshes), and a slow headless frame rate is not a failure: wait until two real frames have rendered after the floor switch instead of a fixed sleep, then check. */
  await ev("Office3D.setFloor(1);Office3D.step(8)");
  var f0 = (await ev("Office3D._frames()")) || 0, placed = false;
  for (var t = 0; t < 60 && !placed; t++) {
    await sleep(500);
    placed = await ev("(function(){var fr=Office3D._frames();var n=[].filter.call(document.querySelectorAll('#lab > div'),function(e){var r=e.getBoundingClientRect();return e.offsetWidth>0&&e.style.display!=='none'&&getComputedStyle(e).visibility!=='hidden'&&+getComputedStyle(e).opacity>0.05&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight;}).length;return fr>=" + (f0 + 2) + "&&n===2;})()");
  }
  chk(placed, 'both floor-1 labels are placed once real frames have rendered');
  await ev("Office3D._labels()");
  var res = JSON.parse(await ev("(function(){function R(e){var r=e.getBoundingClientRect();return {l:r.left,r:r.right,t:r.top,b:r.bottom};}var chips=[].map.call(document.querySelectorAll('button[data-n]'),R);var labs=[].filter.call(document.querySelectorAll('#lab > div'),function(e){var r=R(e);return e.offsetWidth>0&&e.style.display!=='none'&&getComputedStyle(e).visibility!=='hidden'&&+getComputedStyle(e).opacity>0.05&&r.l>=0&&r.r<=innerWidth&&r.t>=0&&r.b<=innerHeight;});var ov=0,onchip=0;labs.forEach(function(e,i){var r=R(e);chips.forEach(function(c){if(r.l<c.r&&r.r>c.l&&r.t<c.b&&r.b>c.t){onchip++;}});labs.forEach(function(e2,j){if(j>i){var q=R(e2);if(r.l<q.r-1&&r.r>q.l+1&&r.t<q.b-1&&r.b>q.t+1){ov++;}}});});return JSON.stringify({n:labs.length,ov:ov,onchip:onchip,names:labs.map(function(e){return e.textContent;})});})()"));
  console.log('floor 1 labels ' + JSON.stringify(res));
  chk(res.n === 2, 'both people on floor 1 keep a label (' + res.n + ')');
  chk(res.ov === 0, 'no two labels overlap (' + res.ov + ')');
  chk(res.onchip === 0, 'no label sits on the floor chips (' + res.onchip + ')');
  done(fails ? 1 : 0, fails ? 'label-floor1-browser FAIL ' + fails : 'label-floor1-browser PASS');
})().catch(function (e) { done(1, 'label-floor1-browser FAIL: ' + e.message); });
