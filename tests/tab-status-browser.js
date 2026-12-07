/* Real browser check of the tab title and favicon: node tests/tab-status-browser.js (needs google-chrome and python3, localhost only).
   agents.json is replaced by Chrome (Fetch domain) with injected last_active times: 3 agents active now = "Work Office · 3 working" and a green dot; all agents 5 h old (stale feed) = "Work Office" with no number and a grey dot. AR and EN. */
'use strict';
var cp = require('child_process'), path = require('path'), fs = require('fs'), root = path.join(__dirname, '..'), PORT = 9500 + Math.floor(Math.random() * 300), DP = 9800 + Math.floor(Math.random() * 300);
var srv = cp.spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
var chrome = cp.spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=900,600', '--remote-debugging-port=' + DP, '--user-data-dir=/tmp/tab-prof-' + DP, 'about:blank'], { stdio: 'ignore' });
function done(code, msg) { console.log(msg); try { chrome.kill(); srv.kill(); } catch (e) { /* ok */ } process.exit(code); }
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var MODE = 'fresh', AG = JSON.parse(fs.readFileSync(path.join(root, 'next/agents.json'), 'utf8'));
(async function () {
  var tab = null; for (var i = 0; i < 40 && !tab; i++) { await sleep(250); try { var r = await fetch('http://127.0.0.1:' + DP + '/json'); tab = (await r.json()).filter(function (t) { return t.type === 'page'; })[0]; } catch (e) { /* not up */ } }
  if (!tab) { done(1, 'tab-status-browser FAIL: chrome did not start'); }
  var ws = new WebSocket(tab.webSocketDebuggerUrl), id = 0, pend = {};
  await new Promise(function (r) { ws.onopen = r; });
  function send(method, params) { return new Promise(function (res) { var i = ++id; pend[i] = res; ws.send(JSON.stringify({ id: i, method: method, params: params || {} })); }); }
  ws.onmessage = function (m) {
    var d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; return; }
    if (d.method === 'Fetch.requestPaused') {
      if (!/next\/agents\.json/.test(d.params.request.url)) { send('Fetch.continueRequest', { requestId: d.params.requestId }); return; }
      var arr = (Array.isArray(AG) ? AG : AG.agents).map(function (a, k) { return Object.assign({}, a, { last_active: new Date(Date.now() - (MODE === 'fresh' && k < 3 ? 60000 : 5 * 3600000)).toISOString() }); });
      send('Fetch.fulfillRequest', { requestId: d.params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'application/json' }], body: Buffer.from(JSON.stringify(arr)).toString('base64') });
    }
  };
  async function ev(expr) { var r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r.result && r.result.result ? r.result.result.value : undefined; }
  await send('Page.enable'); await send('Fetch.enable', { patterns: [{ urlPattern: '*next/agents.json*' }] });
  var fails = 0; function chk(c, m) { if (!c) { fails++; console.log('FAIL: ' + m); } else { console.log('PASS ' + m); } }
  async function load(q) {
    await send('Emulation.setDeviceMetricsOverride', { width: 900, height: 600, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/next/combined.html' + q });
    var ok = false; for (var k = 0; k < 200 && !ok; k++) { await sleep(250); ok = await ev('!!window.__ready&&/Work Office|مكتب الشغل/.test(document.title)&&document.title.indexOf("(")<0'); }
    await sleep(300); return ok;
  }
  var info = async function () { return JSON.parse(await ev('JSON.stringify({t:document.title,h:decodeURIComponent(document.querySelector("link[rel=icon]").getAttribute("href"))})')); };
  var cases = [['fresh', 'en', 'Work Office · 3 working', '#3bd38c'], ['fresh', 'ar', 'مكتب الشغل · 3 شغّال', '#3bd38c'], ['stale', 'en', 'Work Office', '#94a3b8'], ['stale', 'ar', 'مكتب الشغل', '#94a3b8']];
  for (var j = 0; j < cases.length; j++) {
    MODE = cases[j][0]; var ok = await load('?hour=12&q=off&lang=' + cases[j][1]); var s = await info();
    chk(ok && s.t === cases[j][2] && s.h.indexOf('fill="' + cases[j][3] + '"') > 0 && s.h.indexOf('data:image/svg+xml,') === 0, cases[j].slice(0, 2).join(' ') + ': title "' + s.t + '", favicon fill ' + cases[j][3]);
  }
  done(fails ? 1 : 0, fails ? 'tab-status-browser FAIL ' + fails : 'tab-status-browser PASS');
})().catch(function (e) { done(1, 'tab-status-browser FAIL: ' + e.message); });
