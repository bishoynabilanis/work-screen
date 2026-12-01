/* Real browser check: node tests/ambient-nofollow-browser.js (needs google-chrome and python3, localhost only).
   Loads next/combined.html (live feed, no demo), waits for a background walk, checks it has follow=false and that the camera target does not move with it. */
'use strict';
var cp = require('child_process'), path = require('path'), root = path.join(__dirname, '..'), PORT = 8765 + Math.floor(Math.random() * 500), DP = 9300 + Math.floor(Math.random() * 500);
var srv = cp.spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
var chrome = cp.spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=900,600', '--remote-debugging-port=' + DP, '--user-data-dir=/tmp/anf-prof-' + DP, 'about:blank'], { stdio: 'ignore' });
function done(code, msg) { console.log(msg); try { chrome.kill(); srv.kill(); } catch (e) { /* ok */ } process.exit(code); }
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
(async function () {
  var tab = null; for (var i = 0; i < 40 && !tab; i++) { await sleep(250); try { var r = await fetch('http://127.0.0.1:' + DP + '/json'); tab = (await r.json()).filter(function (t) { return t.type === 'page'; })[0]; } catch (e) { /* not up */ } }
  if (!tab) { done(1, 'ambient-nofollow-browser FAIL: chrome did not start'); }
  var ws = new WebSocket(tab.webSocketDebuggerUrl), id = 0, pend = {};
  await new Promise(function (r) { ws.onopen = r; });
  ws.onmessage = function (m) { var d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
  function send(method, params) { return new Promise(function (res) { var i = ++id; pend[i] = res; ws.send(JSON.stringify({ id: i, method: method, params: params || {} })); }); }
  async function ev(expr) { var r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r.result && r.result.result ? r.result.result.value : undefined; }
  await send('Page.enable'); await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/next/combined.html' });
  var ready = false; for (var k = 0; k < 80 && !ready; k++) { await sleep(500); ready = await ev('!!window.__ready'); }
  var fails = 0; function chk(c, m) { if (!c) { fails++; console.log('FAIL: ' + m); } }
  chk(ready, 'the scene is ready'); if (!ready) { done(1, 'ambient-nofollow-browser FAIL: not ready'); }
  await ev("fetch('../feed.json').then(function(r){return r.json();}).then(function(f){var t=new Date().toISOString();f.staff.forEach(function(s){s.state='running';s.time=t;});Office3D._setFeed(f);return 1;})");
  var amb = null; for (var q = 0; q < 90 && !amb; q++) { await sleep(1000); amb = await ev('(function(){var w=Office3D.walks().filter(function(x){return (x.ambient||x.cycle)&&!x.done;})[0];return w?JSON.stringify({follow:w.follow,who:w.who}):null;})()'); }
  console.log('ambient walk seen: ' + amb);
  chk(!!amb, 'a background walk (work cycle) started within 90 s');
  if (amb) { chk(JSON.parse(amb).follow === false, 'the ambient walk has follow=false'); }
  var f0 = await ev('Office3D._cam()'); await sleep(3000); var f1 = await ev('Office3D._cam()');
  var c0 = JSON.parse(f0)[0], c1 = JSON.parse(f1)[0];
  chk(Math.abs(c0.tx - c1.tx) < 0.5 && Math.abs(c0.tz - c1.tz) < 0.5, 'the camera target stays put while the walk goes on (' + c0.tx.toFixed(1) + ',' + c0.tz.toFixed(1) + ' -> ' + c1.tx.toFixed(1) + ',' + c1.tz.toFixed(1) + ')');
  done(fails ? 1 : 0, fails ? 'ambient-nofollow-browser FAIL ' + fails : 'ambient-nofollow-browser PASS');
})().catch(function (e) { done(1, 'ambient-nofollow-browser FAIL: ' + e.message); });
