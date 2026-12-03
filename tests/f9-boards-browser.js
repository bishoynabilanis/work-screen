/* Real browser check: node tests/f9-boards-browser.js (needs google-chrome and python3, localhost only).
   Floor 9 on a phone: in portrait (390x844) each board page must fill the screen without clipping
   and stay clear of the floor-picker column; paging to board 2 must frame it the same way.
   In landscape (667x375) both boards must stay fully on screen side by side with no overlap. */

'use strict';
var cp = require('child_process'), path = require('path'), root = path.join(__dirname, '..'), PORT = 8765 + Math.floor(Math.random() * 500), DP = 9300 + Math.floor(Math.random() * 500);
var srv = cp.spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
var chrome = cp.spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=900,600', '--remote-debugging-port=' + DP, '--user-data-dir=/tmp/f9b-prof-' + DP, 'about:blank'], { stdio: 'ignore' });
function done(code, msg) { console.log(msg); try { chrome.kill(); srv.kill(); } catch (e) { /* ok */ } process.exit(code); }
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
function bad(msg) { done(1, 'f9-boards-browser FAIL: ' + msg); }
(async function () {
  var tab = null; for (var i = 0; i < 40 && !tab; i++) { await sleep(250); try { var r = await fetch('http://127.0.0.1:' + DP + '/json'); tab = (await r.json()).filter(function (t) { return t.type === 'page'; })[0]; } catch (e) { /* not up */ } }
  if (!tab) { done(1, 'f9-boards-browser FAIL: chrome did not start'); }
  var ws = new WebSocket(tab.webSocketDebuggerUrl), id = 0, pend = {};
  await new Promise(function (r) { ws.onopen = r; });
  ws.onmessage = function (m) { var d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
  function send(method, params) { return new Promise(function (res) { var i = ++id; pend[i] = res; ws.send(JSON.stringify({ id: i, method: method, params: params || {} })); }); }
  async function ev(expr) { var r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.result && r.result.exceptionDetails) { console.log('JS error: ' + JSON.stringify(r.result.exceptionDetails.exception && r.result.exceptionDetails.exception.description).slice(0, 200)); } return r.result && r.result.result ? r.result.result.value : undefined; }

  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await send('Page.enable');
  await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/next/combined.html?lang=en&adv=1' });
  var ready = false; for (var k = 0; k < 80 && !ready; k++) { await sleep(500); ready = await ev('!!window.__ready'); }
  if (!ready) { bad('page did not become ready'); }

  /* a fresh feed with 12 working agents so both floor-9 boards have rows and the pager shows */
  var FEED = "(async function(){var f=await (await fetch('../feed.json')).json();f.updated=new Date().toISOString();f.tasks=[];var n=0;f.staff.forEach(function(x){x.state='';if(x.dept!=='exec'&&n<12){x.state='running';x.time=new Date().toISOString();n++;}});window.__feed=f;Office3D._setFeed(f);return n;})()";
  var nw = await ev(FEED);
  if (nw < 12) { bad('synthetic feed only gave ' + nw + ' working agents'); }
  await ev("Office3D.setFloor(9);Office3D.step(8);for(var i=0;i<80;i++){Office3D._labels();}1");
  await sleep(700);

  var flr = await ev("(function(){var e=document.getElementById('fl');if(!e){return null;}var r=e.getBoundingClientRect();return JSON.stringify({l:r.left,r:r.right});})()");
  if (!flr) { bad('no floor picker element'); }
  flr = JSON.parse(flr);
  var pg = await ev("(function(){var p=document.getElementById('tvpg');return !!(p&&!p.hidden);})()");
  if (!pg) { bad('board pager is not visible on floor 9 portrait with working agents'); }

  async function settle() { await ev("Office3D.step(8);for(var i=0;i<140;i++){Office3D._labels();}1"); await sleep(600); }
  async function shot(nm) { var cs = await send('Page.captureScreenshot', { format: 'png' }); require('fs').writeFileSync(nm, Buffer.from(cs.result.data, 'base64')); }

  async function checkBoard(page, k) {
    var fit = await ev('Office3D._tvFit(' + k + ')');
    var rr = JSON.parse(await ev('Office3D._tvRectPx(' + k + ')'));
    if (!rr) { bad('page ' + page + ': board ' + k + ' has no projected rect'); }
    if (fit === null || fit > 1.0) { bad('page ' + page + ': board ' + k + ' spills off screen, fit ' + fit); }
    if (rr.left < flr.r - 2) { bad('page ' + page + ': board ' + k + ' left edge ' + Math.round(rr.left) + 'px is under the floor picker (picker ends ' + Math.round(flr.r) + 'px)'); }
    if (rr.right > 390 - 4) { bad('page ' + page + ': board ' + k + ' right edge ' + Math.round(rr.right) + 'px clips the screen (390)'); }
    if (rr.top < 0 || rr.bottom > 844) { bad('page ' + page + ': board ' + k + ' clips vertically ' + JSON.stringify(rr)); }
    console.log('page', page, 'board', k, 'fit', fit.toFixed(3), 'rect', Math.round(rr.left), Math.round(rr.right), Math.round(rr.top), Math.round(rr.bottom));
  }

  await checkBoard(0, 0);
  await shot('/tmp/f9b-page0.png');

  /* page to board 2 (re-set the feed first: the page reloads it every 30 s and could hide the pager) */
  await ev("(function(){if(window.__feed){Office3D._setFeed(window.__feed);Office3D.preset('work');}var p=document.getElementById('tvpg');if(!p||p.hidden){return 0;}p.click();return 1;})()").then(function (clicked) { if (!clicked) { bad('pager not clickable for board 2'); } });
  await settle();
  await checkBoard(1, 1);
  var hid = JSON.parse(await ev('Office3D._tvRectPx(0)'));
  if (hid.vis !== false) { bad('page 1: board 1 is still visible - its edge bleeds into the paged view'); }
  await shot('/tmp/f9b-page1.png');

  /* landscape regression: reload fresh at 667x375 (a metrics override alone leaves the camera aspect stale), then both boards side by side, fully on screen, no overlap */
  await send('Emulation.setDeviceMetricsOverride', { width: 667, height: 375, deviceScaleFactor: 1, mobile: true });
  await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/next/combined.html?lang=en&adv=1' });
  ready = false; for (var k2 = 0; k2 < 80 && !ready; k2++) { await sleep(500); ready = await ev('!!window.__ready'); }
  if (!ready) { bad('page did not become ready after landscape reload'); }
  await ev(FEED);
  await ev("Office3D.setFloor(9);Office3D.step(10);for(var i=0;i<200;i++){Office3D._labels();}1");
  await sleep(600);
  var f0 = await ev('Office3D._tvFit(0)'), f1 = await ev('Office3D._tvFit(1)');
  var r0 = JSON.parse(await ev('Office3D._tvRectPx(0)')), r1 = JSON.parse(await ev('Office3D._tvRectPx(1)'));
  if (f0 > 1.0 || f1 > 1.0) { bad('landscape: a board spills off screen, fits ' + f0 + ' / ' + f1); }
  if (r0.vis !== true || r1.vis !== true) { bad('landscape: a board is hidden, both must show side by side'); }
  if (r0.right > r1.left - 1) { bad('landscape: boards overlap, gap ' + (r1.left - r0.right).toFixed(1) + 'px'); }
  console.log('landscape fits', f0.toFixed(3), f1.toFixed(3), 'gap', Math.round(r1.left - r0.right) + 'px');

  done(0, 'f9-boards-browser PASS');
})();
