/* Real browser check: node tests/label-walktag-phone-browser.js (needs google-chrome and python3, localhost only). Phone portrait 390x844 and landscape 667x375: a walking person carrying a task keeps their walk tag visible and fully inside the frame (the camera tracks the walker), and the tag is removed when the carry leg ends. The tag element itself (unique marker text) is the source of truth, so feed-chain walks for the same actor cannot confuse the check. */

'use strict';
var cp = require('child_process'), path = require('path'), root = path.join(path.join(__dirname, '..')), PORT = 8765 + Math.floor(Math.random() * 500), DP = 9300 + Math.floor(Math.random() * 500);
var srv = cp.spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
var chrome = cp.spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--remote-debugging-port=' + DP, '--user-data-dir=/tmp/wtg-prof-' + DP, 'about:blank'], { stdio: 'ignore', detached: true }); /* own process group, so done() can end Chrome and all its helpers */
function done(code, msg) { console.log(msg); try { process.kill(-chrome.pid, 'SIGKILL'); } catch (e0) { /* gone */ } try { chrome.kill(); srv.kill(); } catch (e) { /* ok */ } process.exit(code); }
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
(async function () {
  var tab = null; for (var i = 0; i < 40 && !tab; i++) { await sleep(250); try { var r = await fetch('http://127.0.0.1:' + DP + '/json'); tab = (await r.json()).filter(function (t) { return t.type === 'page'; })[0]; } catch (e) { /* not up */ } }
  if (!tab) { done(1, 'label-walktag-phone-browser FAIL: chrome did not start'); }
  var ws = new WebSocket(tab.webSocketDebuggerUrl), id = 0, pend = {};
  await new Promise(function (r) { ws.onopen = r; });
  var pageErrs = []; ws.onmessage = function (m) { var d = JSON.parse(m.data); if (d.method === 'Runtime.exceptionThrown') { var ed = d.params.exceptionDetails; pageErrs.push((ed.exception && ed.exception.description) || ed.text); } if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
  function send(method, params) { return new Promise(function (res) { var i = ++id; pend[i] = res; ws.send(JSON.stringify({ id: i, method: method, params: params || {} })); }); }
  async function ev(expr) { var r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.result && r.result.exceptionDetails) { console.log('JS error: ' + JSON.stringify(r.result.exceptionDetails.exception && r.result.exceptionDetails.exception.description).slice(0, 200)); } return r.result && r.result.result ? r.result.result.value : undefined; }
  await send('Page.enable');
  var fails = 0; function chk(c, m) { if (!c) { fails++; console.log('FAIL: ' + m); } }
  /* The tag is pinned in the frame callback (pin() projects with camera matrices that only a rendered frame refreshes), so after each simulated step wait for a real frame before sampling. */
  async function frameAfter(f0) { for (var t = 0; t < 20; t++) { await sleep(250); if (((await ev('Office3D._frames()')) || 0) > f0) { return true; } } return false; }
  var TAGS = "(function(){var vis=0,clipped=0;[].forEach.call(document.querySelectorAll('#lab > div.tag'),function(e){if(e.textContent!=='QAMARK'){return;}var r=e.getBoundingClientRect();var shown=e.style.display!=='none'&&e.offsetWidth>0&&getComputedStyle(e).visibility!=='hidden'&&+getComputedStyle(e).opacity>0.05;if(!shown){return;}if(r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight){vis++;}else{clipped++;}});return JSON.stringify({vis:vis,clipped:clipped});})()";
  var views = [{ w: 390, h: 844 }, { w: 667, h: 375 }];
  for (var vi = 0; vi < views.length; vi++) {
    var vw = views[vi], vn = vw.w + 'x' + vw.h;
    await send('Emulation.setDeviceMetricsOverride', { width: vw.w, height: vw.h, deviceScaleFactor: 1, mobile: true });
    await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/next/combined.html' });
    var ready = false; for (var k = 0; k < 80 && !ready; k++) { await sleep(500); ready = await ev('!!window.__ready'); }
    chk(ready, vn + ': the scene is ready');
    if (!ready) { continue; }
    /* find a walkable pair on the first floor that offers one */
    var floors = [7, 5, 6, 2], walker = null, floor = 0;
    for (var fi = 0; fi < floors.length && !walker; fi++) {
      await ev('Office3D.setFloor(' + floors[fi] + ');Office3D.step(8)');
      await frameAfter(0);
      var ids = JSON.parse((await ev('Office3D._ids(' + floors[fi] + ')')) || '[]');
      for (var a = 0; a < ids.length && !walker; a++) { for (var b = 0; b < ids.length && !walker; b++) { if (a !== b && await ev('!!Office3D.walk({from:' + JSON.stringify(ids[a]) + ',to:' + JSON.stringify(ids[b]) + ',tag:"QAMARK"})')) { walker = ids[a]; floor = floors[fi]; } } }
    }
    chk(!!walker, vn + ': a walk starts between two staff on one floor');
    if (!walker) { continue; }
    console.log(vn + ': walk on floor ' + floor + ', walker ' + walker);
    /* sample the carry leg: the tag must appear, stay fully inside the frame, then be removed when the carry ends */
    var visN = 0, clipN = 0, appeared = false, gone = false;
    for (var t2 = 0; t2 < 24 && !gone; t2++) {
      var f0 = (await ev('Office3D._frames()')) || 0;
      await ev('Office3D.step(1)'); await frameAfter(f0);
      var s = JSON.parse(await ev(TAGS));
      if (s.vis > 0) { appeared = true; visN++; }
      clipN += s.clipped;
      if (appeared && s.vis === 0 && s.clipped === 0) { gone = true; }
    }
    console.log(vn + ': tag fully in frame for ' + visN + ' samples, clipped in ' + clipN + ', removed after the carry: ' + gone);
    chk(visN >= 2, vn + ': the walking person keeps a visible walk tag inside the frame (' + visN + ' samples)');
    chk(clipN === 0, vn + ': the walk tag is never clipped by the frame edge (' + clipN + ' samples)');
    chk(gone, vn + ': the walk tag is removed when the carry leg ends');
  }
  done(fails ? 1 : 0, fails ? 'label-walktag-phone-browser FAIL ' + fails : 'label-walktag-phone-browser PASS');
})().catch(function (e) { done(1, 'label-walktag-phone-browser FAIL: ' + e.message); });
