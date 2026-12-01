/* Real browser check: node tests/strip-overlap-test.js (needs google-chrome and python3, localhost only).
   The status strip (.nx-also) must never overlap the floor list (#fl): at 1280x720 the strip
   used to wrap to two lines and climb over the floor "1" button. Checks AR + EN at 1280x720,
   a forced worst-case long text, the tall-desktop layout (1920x993 keeps left:8), and 390x844 phone. */
'use strict';
var cp = require('child_process'), path = require('path'), root = path.join(__dirname, '..'), PORT = 8900 + Math.floor(Math.random() * 400), DP = 9400 + Math.floor(Math.random() * 400);
var srv = cp.spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
var chrome = cp.spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,720', '--remote-debugging-port=' + DP, '--user-data-dir=/tmp/so-prof-' + DP, 'about:blank'], { stdio: 'ignore' });
function done(code, msg) { console.log(msg); try { chrome.kill(); srv.kill(); } catch (e) { /* ok */ } process.exit(code); }
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
(async function () {
  var tab = null; for (var i = 0; i < 40 && !tab; i++) { await sleep(250); try { var r = await fetch('http://127.0.0.1:' + DP + '/json'); tab = (await r.json()).filter(function (t) { return t.type === 'page'; })[0]; } catch (e) { /* not up */ } }
  if (!tab) { done(1, 'strip-overlap FAIL: chrome did not start'); }
  var ws = new WebSocket(tab.webSocketDebuggerUrl), id = 0, pend = {};
  await new Promise(function (r) { ws.onopen = r; });
  ws.onmessage = function (m) { var d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
  function send(method, params) { return new Promise(function (res) { var i = ++id; pend[i] = res; ws.send(JSON.stringify({ id: i, method: method, params: params || {} })); }); }
  async function ev(expr) { var r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r.result && r.result.result ? r.result.result.value : undefined; }
  await send('Page.enable');
  var fails = 0; function chk(c, m) { if (!c) { fails++; console.log('FAIL: ' + m); } else { console.log('PASS ' + m); } }
  var MEASURE = '(function(){var s=document.querySelector(".nx-also"),f=document.getElementById("fl");if(!s||!s.textContent.trim())return null;var a=s.getBoundingClientRect(),b=f.getBoundingClientRect();var ov=!(a.right<=b.left||a.left>=b.right||a.bottom<=b.top||a.top>=b.bottom);return JSON.stringify({x:a.x,y:a.y,w:a.width,h:a.height,ov:ov,flb:b.bottom});})()';
  async function load(q, w, h) {
    /* Always pin metrics: --window-size does not control the headless viewport (real viewport was 1280x577). */
    await send('Emulation.setDeviceMetricsOverride', { width: w || 1280, height: h || 720, deviceScaleFactor: 1, mobile: (w || 1280) < 700 });
    await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/next/combined.html' + q });
    var ready = false; for (var k = 0; k < 60 && !ready; k++) { await sleep(500); ready = await ev('!!(document.querySelector(".nx-also") && document.querySelector(".nx-also").textContent.trim())'); }
    if (!ready) { return null; }
    /* The bug needs a full 9-floor list; the demo feed is shorter, so pad #fl to 9 rows (deterministic layout stand-in for the live feed). */
    await ev('(function(){var f=document.getElementById("fl");while(f.children.length<9){f.appendChild(f.lastElementChild.cloneNode(true));}return f.children.length;})()');
    await sleep(300);
    return JSON.parse((await ev(MEASURE)) || 'null');
  }
  var ar = await load('?demo=1&lang=ar');
  chk(ar && !ar.ov, '1280x720 AR: strip does not touch the floor list (strip top ' + (ar && Math.round(ar.y)) + ', floor list bottom ' + (ar && Math.round(ar.flb)) + ')');
  chk(ar && ar.x >= 120, '1280x720: strip sits right of the floor list on short screens (left ' + (ar && Math.round(ar.x)) + ')');
  var en = await load('?demo=1&lang=en');
  chk(en && !en.ov && en.h <= 26, '1280x720 EN: one line, no overlap (height ' + (en && Math.round(en.h)) + ')');
  await ev('(function(){var s=document.querySelector(".nx-also");s.textContent="6 working \u00b7 0 waiting \u00b7 11 done \u00b7 32 idle \u00b7 Also working: Yasser, Salwa, Karim, Nader, Duaa, Laila";return 1;})()');
  var long = JSON.parse((await ev(MEASURE)) || 'null');
  chk(long && !long.ov, '1280x720 worst-case long text (two lines): still no overlap (top ' + (long && Math.round(long.y)) + ' vs floor bottom ' + (long && Math.round(long.flb)) + ')');
  var tall = await load('?demo=1&lang=en', 1920, 993);
  chk(tall && !tall.ov && tall.x < 10, '1920x993 tall desktop: original placement kept (left ' + (tall && Math.round(tall.x)) + '), no overlap');
  var mob = await load('?demo=1&lang=ar', 390, 844);
  chk(mob && !mob.ov, '390x844 phone: no overlap');
  done(fails ? 1 : 0, fails ? 'strip-overlap FAIL ' + fails : 'strip-overlap PASS');
})().catch(function (e) { done(1, 'strip-overlap FAIL: ' + e.message); });
