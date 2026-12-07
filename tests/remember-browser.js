/* Real browser check of "remember the last floor and view": node tests/remember-browser.js   (REM_BAD=1..6 must FAIL; needs google-chrome and python3, localhost only).
   A tap on a floor and on a Camera view is stored (two checked values), a reload restores them, the URL (?f / ?v) always wins, corrupt storage falls back to floor 4 / view work.
   BAD: 1 floor not validated  2 view not validated  3 storage beats the URL  4 a floor tap is not stored  5 floor check is a prefix match (4.5 passes)  6 a view tap is not stored */
'use strict';
var cp = require('child_process'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), B = process.env.REM_BAD, PORT = 9000 + Math.floor(Math.random() * 400), DP = 9200 + Math.floor(Math.random() * 400);
var srv = cp.spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
var chrome = cp.spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=900,600', '--remote-debugging-port=' + DP, '--user-data-dir=/tmp/rem-prof-' + DP, 'about:blank'], { stdio: 'ignore' });
function done(code, msg) { console.log(msg); try { chrome.kill(); srv.kill(); } catch (e) { /* ok */ } process.exit(code); }
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
function rep(s, a, b) { if (s.indexOf(a) < 0) { throw new Error('bad-mode anchor missing: ' + a); } return s.replace(a, b); }
var MUT = { rem: fs.readFileSync(path.join(root, 'next/remember.js'), 'utf8'), off: fs.readFileSync(path.join(root, 'next/office-next.js'), 'utf8'), html: fs.readFileSync(path.join(root, 'next/combined.html'), 'utf8') };
if (B === '1') { MUT.rem = rep(MUT.rem, "typeof s === 'string' && /^[1-9]$/.test(s) ? +s : null", "s != null ? +s : null"); }
if (B === '2') { MUT.rem = rep(MUT.rem, "typeof s === 'string' && PRESETS.indexOf(s) >= 0 ? s : null", "s || null"); }
if (B === '3') { MUT.off = rep(MUT.off, "Q.get('f') || mem.floor || 4", "mem.floor || Q.get('f') || 4"); MUT.off = rep(MUT.off, "!Q.has('f') && !Q.has('v') && ", ""); MUT.off = rep(MUT.off, "applyPreset(Q.get('v') || mem.preset || 'work', true)", "applyPreset(mem.preset || Q.get('v') || 'work', true)"); }
if (B === '4') { MUT.off = rep(MUT.off, "window.Remember.save(n, 'work');", ''); }
if (B === '5') { MUT.rem = rep(MUT.rem, '/^[1-9]$/', '/^[1-9]/'); }
if (B === '6') { MUT.html = rep(MUT.html, "Remember.save(Office3D._floor(),b.dataset.v);", ''); }
(async function () {
  var tab = null; for (var i = 0; i < 40 && !tab; i++) { await sleep(250); try { var r = await fetch('http://127.0.0.1:' + DP + '/json'); tab = (await r.json()).filter(function (t) { return t.type === 'page'; })[0]; } catch (e) { /* not up */ } }
  if (!tab) { done(1, 'remember-browser FAIL: chrome did not start'); }
  var ws = new WebSocket(tab.webSocketDebuggerUrl), id = 0, pend = {};
  await new Promise(function (r) { ws.onopen = r; });
  function send(method, params) { return new Promise(function (res) { var i = ++id; pend[i] = res; ws.send(JSON.stringify({ id: i, method: method, params: params || {} })); }); }
  ws.onmessage = function (m) {
    var d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; return; }
    if (d.method === 'Fetch.requestPaused') {
      var u = d.params.request.url, body = /next\/remember\.js/.test(u) ? MUT.rem : (/next\/office-next\.js/.test(u) ? MUT.off : (/next\/combined\.html/.test(u) ? MUT.html : null));
      if (body == null) { send('Fetch.continueRequest', { requestId: d.params.requestId }); return; }
      send('Fetch.fulfillRequest', { requestId: d.params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: /\.html/.test(u) ? 'text/html' : 'application/javascript' }], body: Buffer.from(body).toString('base64') });
    }
  };
  async function ev(expr) { var r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r.result && r.result.result ? r.result.result.value : undefined; }
  await send('Page.enable'); await send('Fetch.enable', { patterns: [{ urlPattern: '*next/remember.js*' }, { urlPattern: '*next/office-next.js*' }, { urlPattern: '*next/combined.html*' }] });
  var fails = 0; function chk(c, m) { if (!c) { fails++; console.log('FAIL: ' + m); if (B) { done(1, 'remember-browser FAIL (bad mode ' + B + ', stopped at the first failure)'); } } else { console.log('PASS ' + m); } }
  async function load(q) {
    await send('Emulation.setDeviceMetricsOverride', { width: 900, height: 600, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/next/combined.html' + q });
    var ready = false; for (var k = 0; k < 180 && !ready; k++) { await sleep(250); ready = await ev('!!window.__ready&&!!window.Office3D&&Office3D._floor()>0'); }
    if (!ready) { return false; } await sleep(250); return true;
  }
  var state = async function () { return JSON.parse(await ev('JSON.stringify({f:Office3D._floor(),v:Office3D._preset(),on:(document.querySelector("#fl button.on")||{dataset:{}}).dataset.n||""})')); };
  var set = function (f, v) { return ev('localStorage.setItem("ws-floor",' + JSON.stringify(f) + ');localStorage.setItem("ws-preset",' + JSON.stringify(v) + ');1'); };
  var Q0 = '?hour=12&q=off';
  chk(await load(Q0), 'loaded'); await ev('localStorage.clear();1');
  var bads = [['abc', 'top'], ['99', 'top'], ['0', 'top'], ['4.5', 'top'], ['2', '<b>x</b>'], ['2', 'tower'], ['', 'x'.repeat(5000)]];
  for (var j = 0; j < bads.length; j++) {
    await set(bads[j][0], bads[j][1]); await load(Q0); var sb = await state();
    var expF = /^[1-9]$/.test(bads[j][0]) ? +bads[j][0] : 4, expV = ['building', 'work', 'tv', 'top', 'stairs', 'lounge', 'entrance', 'tvside', 'corner', 'owner', 'door', 'desk', 'lift'].indexOf(bads[j][1]) >= 0 ? bads[j][1] : 'work';
    chk(sb.f === expF && sb.v === expV, 'corrupt storage ' + JSON.stringify([bads[j][0], bads[j][1].slice(0, 12)]) + ' falls back to floor ' + expF + ' / view ' + expV + ' (' + JSON.stringify(sb) + ')');
  }
  await ev('localStorage.clear();1');
  await load(Q0); var s0 = await state(); chk(s0.f === 4 && s0.v === 'work', 'nothing stored: floor 4, view work (' + JSON.stringify(s0) + ')');
  await ev('document.querySelector("#fl button[data-n=\\"2\\"]").click()'); await sleep(500);
  chk(await ev('localStorage.getItem("ws-floor")+"|"+localStorage.getItem("ws-preset")') === '2|work', 'a floor tap alone is stored with view work: ' + await ev('localStorage.getItem("ws-floor")+"|"+localStorage.getItem("ws-preset")'));
  await ev('document.getElementById("vwT").click();document.querySelector("#vwL button[data-v=\\"top\\"]").click()'); await sleep(500);
  chk(await ev('localStorage.getItem("ws-floor")+"|"+localStorage.getItem("ws-preset")') === '2|top', 'a floor tap and a view tap are stored: ' + await ev('localStorage.getItem("ws-floor")+"|"+localStorage.getItem("ws-preset")'));
  await load(Q0); var s1 = await state(); chk(s1.f === 2 && s1.v === 'top' && s1.on === '2', 'reload restores floor 2 and view top (' + JSON.stringify(s1) + ')');
  await load(Q0 + '&f=5&v=lounge'); var s2 = await state(); chk(s2.f === 5 && s2.v === 'lounge', 'the URL wins: ?f=5&v=lounge (' + JSON.stringify(s2) + ')');
  await load(Q0 + '&f=6'); var s3 = await state(); chk(s3.f === 6 && s3.v === 'work', '?f alone: floor 6, default view, storage not mixed in (' + JSON.stringify(s3) + ')');
  await ev('localStorage.clear();1'); await load(Q0 + '&demo=1'); await set('2', 'top'); await load('?demo=1&hour=12&q=off'); var sd = await state(); chk(sd.f === 4, 'demo mode ignores the stored floor (' + JSON.stringify(sd) + ')');
  done(fails ? 1 : 0, fails ? 'remember-browser FAIL ' + fails : 'remember-browser PASS');
})().catch(function (e) { done(1, 'remember-browser FAIL: ' + e.message); });
