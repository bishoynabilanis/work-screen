/* Real browser check: node tests/next-screenglow-browser.js (needs google-chrome and python3, localhost only).
   Loads next/combined.html?demo=1, waits, then checks laptop screen colours of seated people follow their state (running is green, unknown stays dark). */
'use strict';
var cp = require('child_process'), path = require('path'), root = path.join(__dirname, '..'), PORT = 8765 + Math.floor(Math.random() * 500), DP = 9300 + Math.floor(Math.random() * 500);
var srv = cp.spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
var chrome = cp.spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=900,600', '--remote-debugging-port=' + DP, '--user-data-dir=/tmp/glow-prof-' + DP, 'about:blank'], { stdio: 'ignore' });
function done(code, msg) { console.log(msg); try { chrome.kill(); srv.kill(); } catch (e) { /* ok */ } process.exit(code); }
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
(async function () {
  var tab = null; for (var i = 0; i < 40 && !tab; i++) { await sleep(250); try { var r = await fetch('http://127.0.0.1:' + DP + '/json'); tab = (await r.json()).filter(function (t) { return t.type === 'page'; })[0]; } catch (e) { /* not up */ } }
  if (!tab) { done(1, 'next-screenglow-browser FAIL: chrome did not start'); }
  var ws = new WebSocket(tab.webSocketDebuggerUrl), id = 0, pend = {};
  await new Promise(function (r) { ws.onopen = r; });
  ws.onmessage = function (m) { var d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
  function send(method, params) { return new Promise(function (res) { var i = ++id; pend[i] = res; ws.send(JSON.stringify({ id: i, method: method, params: params || {} })); }); }
  async function ev(expr) { var r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r.result && r.result.result ? r.result.result.value : undefined; }
  await send('Page.enable'); await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/next/combined.html?demo=1' });
  var ready = false; for (var k = 0; k < 80 && !ready; k++) { await sleep(500); ready = await ev('!!window.__ready'); }
  var fails = 0; function chk(c, m) { if (!c) { fails++; console.log('FAIL: ' + m); } }
  chk(ready, 'the scene is ready'); if (!ready) { done(1, 'next-screenglow-browser FAIL: not ready'); }
  await sleep(3000);
  /* the live feed.json goes stale when agents stop posting, so pin the states instead of relying on them: c2 running with a fresh time, c1 with no state. The pin sets the raw feed on purpose: the page's loadFeed runs it through NextRoster, which drops every fictional persona (c1 and c2 included) and shows only the live agents from agents.json. */
  var pin = "fetch('../feed.json').then(function(r){return r.json();}).then(function(f){var t=new Date().toISOString();f.staff.forEach(function(s){if(s.id==='c2'){s.state='running';s.time=t;}if(s.id==='c1'){s.state='';}});Office3D._setFeed(f);return 1;})";
  await ev(pin + ".then(function(){Office3D.setFloor(4);return 1;})");
  await sleep(1500);
  var out, j, dark = function (g) { return typeof g === 'string' && [16, 8, 0].every(function (sh) { return ((parseInt(g, 16) >> sh) & 255) <= 0x50; }); };
  var green = function (g) { if (typeof g !== 'string') { return false; } var r = parseInt(g.slice(0, 2), 16), gg = parseInt(g.slice(2, 4), 16), b = parseInt(g.slice(4, 6), 16); return gg > r + 30 && gg > b; };
  var gi = function (id) { var k = j.ids.indexOf(id); return k >= 0 ? j.glow[k] : null; };
  /* the colours ease one step per rendered frame, and a slow headless frame rate is not a failure: poll up to 30 s until the pinned people show their colours. The old loop broke on the dark condition, which the initial 23262c already satisfies, so on a slow render (zero frames in the fixed 1.5 s wait) the checks ran before any frame had eased the screens and the green check flaked. The wait and the checks name c1 and c2 specifically: a .some() over the floor passes on c4's live running state even when the pin never took, which a control run with pin 'idle' proved. */
  for (var tries = 0; tries < 60; tries++) {
    out = await ev('(function(){var ids=JSON.parse(Office3D._ids(4));return JSON.stringify({ids:ids,glow:ids.map(function(i){return Office3D._glow(i);})});})()');
    j = JSON.parse(out || '{"ids":[],"glow":[]}');
    if (dark(gi('c1')) && green(gi('c2'))) { break; }
    await ev(pin); /* the page's 30 s feed refresh replaces the staff list and can wipe the pin mid-poll: re-pin every pass, without setFloor so the eased colours are kept */
    await sleep(500);
  }
  console.log('floor 4 glows: ' + JSON.stringify(j));
  chk(j.ids.indexOf('c1') >= 0 && j.ids.indexOf('c2') >= 0, 'the pinned people c1 and c2 are seated on floor 4');
  chk(j.ids.length > 0 && j.glow.every(function (g) { return typeof g === 'string' && /^[0-9a-f]{6}$/.test(g); }), 'every seated person on the floor has a screen colour');
  chk(dark(gi('c1')), 'c1, pinned with no state, has a dark screen (near 23262c; the colour eases, so allow a slow headless frame rate)');
  chk(green(gi('c2')), 'c2, pinned running, has a green screen');
  done(fails ? 1 : 0, fails ? 'next-screenglow-browser FAIL ' + fails : 'next-screenglow-browser PASS');
})().catch(function (e) { done(1, 'next-screenglow-browser FAIL: ' + e.message); });
