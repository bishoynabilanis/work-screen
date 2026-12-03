/* Real browser check: node tests/label-floors-portrait-browser.js (needs google-chrome and python3, localhost only). Phone portrait 390x844, all eight floors: every person in the camera frame who is not walking keeps a label, no two labels overlap, none sits on the floor chips (one column at this size). People outside the portrait frame are exempt (inFrame false, by design). */

'use strict';
var cp = require('child_process'), path = require('path'), root = path.join(path.join(__dirname, '..')), PORT = 8765 + Math.floor(Math.random() * 500), DP = 9300 + Math.floor(Math.random() * 500);
var srv = cp.spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
var chrome = cp.spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=390,844', '--remote-debugging-port=' + DP, '--user-data-dir=/tmp/hrf3-prof-' + DP, 'about:blank'], { stdio: 'ignore', detached: true }); /* own process group, so done() can end Chrome and all its helpers */
function done(code, msg) { console.log(msg); try { process.kill(-chrome.pid, 'SIGKILL'); } catch (e0) { /* gone */ } try { chrome.kill(); srv.kill(); } catch (e) { /* ok */ } process.exit(code); }
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
(async function () {
  var tab = null; for (var i = 0; i < 40 && !tab; i++) { await sleep(250); try { var r = await fetch('http://127.0.0.1:' + DP + '/json'); tab = (await r.json()).filter(function (t) { return t.type === 'page'; })[0]; } catch (e) { /* not up */ } }
  if (!tab) { done(1, 'label-floors-portrait-browser FAIL: chrome did not start'); }
  var ws = new WebSocket(tab.webSocketDebuggerUrl), id = 0, pend = {};
  await new Promise(function (r) { ws.onopen = r; });
  var pageErrs = []; ws.onmessage = function (m) { var d = JSON.parse(m.data); if (d.method === 'Runtime.exceptionThrown') { var ed = d.params.exceptionDetails; pageErrs.push((ed.exception && ed.exception.description) || ed.text); } if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
  function send(method, params) { return new Promise(function (res) { var i = ++id; pend[i] = res; ws.send(JSON.stringify({ id: i, method: method, params: params || {} })); }); }
  async function ev(expr) { var r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.result && r.result.exceptionDetails) { console.log('JS error: ' + JSON.stringify(r.result.exceptionDetails.exception && r.result.exceptionDetails.exception.description).slice(0, 200)); } return r.result && r.result.result ? r.result.result.value : undefined; }
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }); await send('Page.enable'); await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/next/combined.html' });
  var ready = false; for (var k = 0; k < 80 && !ready; k++) { await sleep(500); ready = await ev('!!window.__ready'); }
  var fails = 0; function chk(c, m) { if (!c) { fails++; console.log('FAIL: ' + m); } }
  chk(ready, 'the scene is ready');
  /* Labels are positioned in the frame callback (pin() projects with camera matrices that only a rendered frame refreshes), and a slow headless frame rate is not a failure: wait until two real frames have rendered after the floor switch and at least one label is placed, then check. A walking person is exempt from the must-have-a-label check (they carry a walk tag instead); the read below is one evaluation, so frame, walk and label state are one consistent snapshot. */
  var floors = [1, 2, 3, 4, 5, 6, 7, 8];
  for (var fi = 0; fi < floors.length; fi++) {
    var f = floors[fi];
    await ev('Office3D.setFloor(' + f + ');Office3D.step(8)');
    var f0 = (await ev('Office3D._frames()')) || 0, placed = false;
    for (var t = 0; t < 60 && !placed; t++) {
      await sleep(500);
      placed = await ev("(function(){var fr=Office3D._frames();var n=[].filter.call(document.querySelectorAll('#lab > div'),function(e){var r=e.getBoundingClientRect();return e.offsetWidth>0&&e.style.display!=='none'&&getComputedStyle(e).visibility!=='hidden'&&+getComputedStyle(e).opacity>0.05&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight;}).length;return fr>=" + (f0 + 2) + '&&n>=1;})()');
    }
    chk(placed, 'floor ' + f + ': labels are placed once real frames have rendered');
    await ev('Office3D._labels()');
    var res = JSON.parse(await ev("(function(){function R(e){var r=e.getBoundingClientRect();return {l:r.left,r:r.right,t:r.top,b:r.bottom};}var chips=[].map.call(document.querySelectorAll('button[data-n]'),R);var labs=[].filter.call(document.querySelectorAll('#lab > div'),function(e){var r=R(e);return e.offsetWidth>0&&e.style.display!=='none'&&getComputedStyle(e).visibility!=='hidden'&&+getComputedStyle(e).opacity>0.05&&r.l>=0&&r.r<=innerWidth&&r.t>=0&&r.b<=innerHeight;});var have={};labs.forEach(function(e){have[e.dataset.id]=1;});var walking={};Office3D._walks().forEach(function(w){walking[w.who]=1;});var ids=JSON.parse(Office3D._ids(" + f + "));var missing=ids.filter(function(id){return !walking[id]&&Office3D._inFrame(id)&&!have[id];});var ov=0,onchip=0;labs.forEach(function(e,i){var r=R(e);chips.forEach(function(c){if(r.l<c.r&&r.r>c.l&&r.t<c.b&&r.b>c.t){onchip++;}});labs.forEach(function(e2,j){if(j>i){var q=R(e2);if(r.l<q.r-1&&r.r>q.l+1&&r.t<q.b-1&&r.b>q.t+1){ov++;}}});});return JSON.stringify({n:labs.length,staff:ids.length,missing:missing,ov:ov,onchip:onchip,names:labs.map(function(e){return e.textContent;})});})()"));
    console.log('floor ' + f + ' labels ' + JSON.stringify(res));
    chk(res.missing.length === 0, 'floor ' + f + ': every person in the frame keeps a label (missing: ' + (res.missing.join(', ') || 'none') + ')');
    chk(res.ov === 0, 'floor ' + f + ': no two labels overlap (' + res.ov + ')');
    chk(res.onchip === 0, 'floor ' + f + ': no label sits on the floor chips (' + res.onchip + ')');
  }
  done(fails ? 1 : 0, fails ? 'label-floors-portrait-browser FAIL ' + fails : 'label-floors-portrait-browser PASS');
})().catch(function (e) { done(1, 'label-floors-portrait-browser FAIL: ' + e.message); });
