/* Real Chrome: the first feed.json answers 503 (Fetch domain), so the page shows its "can't load" line;
   with ?retryms=500 the retry fires, feed.json then answers normally, the page reloads itself and the screen comes up (window.__ready), without a manual reload.
   Also: while feed.json keeps failing there is no reload. node tests/feedretry-browser.js */
'use strict';
var cp = require('child_process'), path = require('path'), root = path.join(__dirname, '..'), PORT = 9500 + Math.floor(Math.random() * 300), DP = 9800 + Math.floor(Math.random() * 300);
var srv = cp.spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
var chrome = cp.spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=700,500', '--remote-debugging-port=' + DP, '--user-data-dir=/tmp/fr-prof-' + DP, 'about:blank'], { stdio: 'ignore' });
function done(c, m) { console.log(m); try { chrome.kill(); srv.kill(); } catch (e) { /* ok */ } process.exit(c); }
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
(async function () {
  var tab = null; for (var i = 0; i < 40 && !tab; i++) { await sleep(250); try { tab = (await (await fetch('http://127.0.0.1:' + DP + '/json')).json()).filter(function (t) { return t.type === 'page'; })[0]; } catch (e) { /* */ } }
  var ws = new WebSocket(tab.webSocketDebuggerUrl), id = 0, pend = {}, FAIL = true, hits = 0, loads = 0;
  await new Promise(function (r) { ws.onopen = r; });
  function send(method, params) { return new Promise(function (res) { var i = ++id; pend[i] = res; ws.send(JSON.stringify({ id: i, method: method, params: params || {} })); }); }
  ws.onmessage = function (m) {
    var d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; return; }
    if (d.method === 'Page.frameNavigated' && !d.params.frame.parentId) { loads++; }
    if (d.method === 'Fetch.requestPaused') {
      if (!/\/feed\.json/.test(d.params.request.url)) { send('Fetch.continueRequest', { requestId: d.params.requestId }); return; }
      hits++;
      if (FAIL) { send('Fetch.fulfillRequest', { requestId: d.params.requestId, responseCode: 503, responseHeaders: [{ name: 'Content-Type', value: 'text/plain' }], body: Buffer.from('down').toString('base64') }); } else { send('Fetch.continueRequest', { requestId: d.params.requestId }); }
    }
  };
  async function ev(expr) { var r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r.result && r.result.result ? r.result.result.value : undefined; }
  var fails = 0; function chk(c, m) { if (!c) { fails++; console.log('FAIL: ' + m); } else { console.log('PASS ' + m); } }
  await send('Page.enable'); await send('Fetch.enable', { patterns: [{ urlPattern: '*feed.json*' }] });
  await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/next/combined.html?q=off&hour=12&retryms=500&lang=ar' });
  var msg = false; for (var k = 0; k < 60 && !msg; k++) { await sleep(500); msg = await ev('(document.getElementById("nx-ui")||{}).textContent&&document.getElementById("nx-ui").textContent.indexOf("مش قادر")>=0'); }
  chk(msg, 'feed down: the "can\'t load" line is shown');
  var l0 = loads, h0 = hits; await sleep(4000);
  chk(hits > h0 + 2 && loads === l0, 'while the feed keeps failing: it keeps asking (' + (hits - h0) + ' requests in 4 s) and does not reload');
  FAIL = false;
  var up = false; for (var j = 0; j < 240 && !up; j++) { await sleep(500); up = await ev('!!window.__ready'); }
  chk(up && loads === l0 + 1, 'feed back: the page reloaded once by itself (' + (loads - l0) + ' reload) and the screen is up');
  chk(await ev('document.getElementById("nx-ui").textContent.indexOf("مش قادر")<0'), 'the error line is gone');
  done(fails ? 1 : 0, fails ? 'feedretry-browser FAIL ' + fails : 'feedretry-browser PASS');
})().catch(function (e) { done(1, 'feedretry-browser FAIL ' + e.message); });
