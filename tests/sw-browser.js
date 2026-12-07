/* Real Chrome: first visit installs next/sw.js and fills the cache; then the http server is stopped (really offline) and the page is reloaded.
   Expect the screen to load from the cache, feed.json not cached, the stale badge shown (no feed), next/sw.js still the controller after the root sw.js is registered and activated. node tests/sw-browser.js */
'use strict';
var cp = require('child_process'), path = require('path'), root = path.join(__dirname, '..'), PORT = 9500 + Math.floor(Math.random() * 300), DP = 9800 + Math.floor(Math.random() * 300);
var srv = cp.spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
var chrome = cp.spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=900,600', '--remote-debugging-port=' + DP, '--user-data-dir=/tmp/sw-prof-' + DP, 'about:blank'], { stdio: 'ignore' });
function done(c, m) { console.log(m); try { chrome.kill(); srv.kill(); } catch (e) { /* ok */ } process.exit(c); }
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
(async function () {
  var tab = null; for (var i = 0; i < 40 && !tab; i++) { await sleep(250); try { tab = (await (await fetch('http://127.0.0.1:' + DP + '/json')).json()).filter(function (t) { return t.type === 'page'; })[0]; } catch (e) { /* */ } }
  var ws = new WebSocket(tab.webSocketDebuggerUrl), id = 0, pend = {};
  await new Promise(function (r) { ws.onopen = r; });
  ws.onmessage = function (m) { var d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
  function send(method, params) { return new Promise(function (res) { var i = ++id; pend[i] = res; ws.send(JSON.stringify({ id: i, method: method, params: params || {} })); }); }
  async function ev(expr) { var r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r.result && r.result.result ? r.result.result.value : undefined; }
  var fails = 0; function chk(c, m) { if (!c) { fails++; console.log('FAIL: ' + m); } else { console.log('PASS ' + m); } }
  await send('Page.enable');
  await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/next/combined.html?sw=1&q=off' });
  var up = false; for (var k = 0; k < 120 && !up; k++) { await sleep(500); up = await ev('(async function(){var r=await navigator.serviceWorker.getRegistration();if(!r||!r.active)return false;var c=await caches.open("office-next-v1");return (await c.keys()).length>=30;})()'); }
  chk(up, 'first visit: next/sw.js active and the shell cached (>= 30 entries)');
  chk(await ev('(async function(){var r=await navigator.serviceWorker.getRegistration();return r.scope.slice(-6)==="/next/"})()'), 'scope is next/ only');
  chk(await ev('(async function(){var ks=await (await caches.open("office-next-v1")).keys();return ks.every(function(q){return !/(feed|agents|weather)\\.json/.test(q.url)})&&ks.some(function(q){return /models\\/f1\\.glb/.test(q.url)})&&ks.some(function(q){return /IBMPlexSansArabic-Bold/.test(q.url)})})()'), 'cache has models and fonts, no feed/agents/weather');
  // root sw coexists: register it and let it activate
  var rr = await ev('(async function(){var r=await navigator.serviceWorker.register("../sw.js",{scope:"../"});for(var i=0;i<40;i++){if(r.active&&r.active.state==="activated")break;await new Promise(function(x){setTimeout(x,250)})}await new Promise(function(x){setTimeout(x,800)});var rs=await navigator.serviceWorker.getRegistrations();var keys=await caches.keys();return JSON.stringify({scopes:rs.map(function(x){return x.scope}).sort(),keys:keys.sort()})})()');
  var o = JSON.parse(rr); console.log(rr);
  chk(o.scopes.length === 2 && o.keys.indexOf('office-next-v1') >= 0, 'root sw.js active beside it and office-next-v1 survived: ' + o.keys.join(','));
  // online but controlled by the worker: a 5 h old feed must still show the stale badge (the worker never answers feed/agents)
  var AG = JSON.parse(require('fs').readFileSync(path.join(root, 'next/agents.json'), 'utf8'));
  ws.addEventListener('message', function (m) { var d = JSON.parse(m.data); if (d.method === 'Fetch.requestPaused') { if (!/next\/agents\.json/.test(d.params.request.url)) { send('Fetch.continueRequest', { requestId: d.params.requestId }); return; } var arr = (Array.isArray(AG) ? AG : AG.agents).map(function (a) { return Object.assign({}, a, { last_active: new Date(Date.now() - 5 * 3600000).toISOString() }); }); send('Fetch.fulfillRequest', { requestId: d.params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'application/json' }], body: Buffer.from(JSON.stringify(arr)).toString('base64') }); } });
  await send('Fetch.enable', { patterns: [{ urlPattern: '*next/agents.json*' }] });
  await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/next/combined.html?sw=1&q=off' });
  var sb = false; for (var q = 0; q < 60 && !sb; q++) { await sleep(500); sb = await ev('!!document.querySelector(".nx-stale")&&!!navigator.serviceWorker.controller'); }
  chk(sb, 'controlled by the worker, feed 5 h old: stale badge still shown');
  await send('Fetch.disable');
  srv.kill(); await sleep(800);
  var off = false; try { await fetch('http://127.0.0.1:' + PORT + '/next/ui.js', { signal: AbortSignal.timeout(1500) }); } catch (e) { off = true; }
  chk(off, 'server is down (really offline)');
  await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/next/combined.html?sw=1&q=off' });
  var ok = false; for (var j = 0; j < 80 && !ok; j++) { await sleep(500); ok = await ev('!!window.__ready'); }
  var info = JSON.parse(await ev('JSON.stringify({t:document.title,ctl:navigator.serviceWorker.controller&&navigator.serviceWorker.controller.scriptURL.slice(-10),stale:!!document.querySelector(".nx-stale"),canvas:document.querySelectorAll("canvas").length,ready:!!window.__ready})'));
  console.log(JSON.stringify(info));
  chk(ok && info.canvas >= 1, 'offline reload: the screen loads from the cache and renders a canvas');
  chk(info.ctl === 'next/sw.js', 'controller is next/sw.js (not the root worker)');
  chk(!/\d/.test(info.t) && !info.stale && !(await ev('!!document.querySelector(".nx-count,.nx-run")')), 'offline: no feed was cached, so no staff or counts are shown (nothing fake, tab title has no number)');
  done(fails ? 1 : 0, fails ? 'sw-browser FAIL ' + fails : 'sw-browser PASS');
})().catch(function (e) { done(1, 'sw-browser FAIL ' + e.message); });
