/* Real browser check of context loss. Run: node tests/next-ctxloss-browser.js  (needs google-chrome and python3, serves the repo on localhost, no network)
   Loads next/combined.html, loses the WebGL context with WEBGL_lose_context, checks that drawing pauses with the note shown, then restores it and checks that drawing resumes. */
'use strict';
var cp = require('child_process'), path = require('path'), root = path.join(__dirname, '..'), PORT = 8765 + Math.floor(Math.random() * 500), DP = 9300 + Math.floor(Math.random() * 500);
var srv = cp.spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
var chrome = cp.spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=900,600', '--remote-debugging-port=' + DP, '--user-data-dir=/tmp/ctxloss-prof-' + DP, 'about:blank'], { stdio: 'ignore' });
function done(code, msg) { console.log(msg); try { chrome.kill(); srv.kill(); } catch (e) { /* ok */ } process.exit(code); }
/* software GL runs this scene at about 1 frame per second, so poll up to maxMs for the frame counter to move instead of counting frames in a fixed 3 s */
var pollRaf = async function (ev, from, n, maxMs) { var t0 = Date.now(), v = from; while (Date.now() - t0 < maxMs) { v = await ev('window.__raf'); if (v >= from + n) { break; } await new Promise(function (r) { setTimeout(r, 250); }); } return v; };
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
(async function () {
  var tab = null; for (var i = 0; i < 40 && !tab; i++) { await sleep(250); try { var r = await fetch('http://127.0.0.1:' + DP + '/json'); tab = (await r.json()).filter(function (t) { return t.type === 'page'; })[0]; } catch (e) { /* not up yet */ } }
  if (!tab) { done(1, 'next-ctxloss-browser FAIL: chrome did not start'); }
  var ws = new WebSocket(tab.webSocketDebuggerUrl), id = 0, pend = {};
  await new Promise(function (r) { ws.onopen = r; });
  ws.onmessage = function (m) { var d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
  function send(method, params) { return new Promise(function (res) { var i = ++id; pend[i] = res; ws.send(JSON.stringify({ id: i, method: method, params: params || {} })); }); }
  async function ev(expr) { var r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r.result && r.result.result ? r.result.result.value : undefined; }
  await send('Page.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__raf=0;var o=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=function(f){window.__raf++;return o(f);};' });
  await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/next/combined.html?demo=1&lang=ar' });
  var ready = false; for (var k = 0; k < 80 && !ready; k++) { await sleep(500); ready = await ev('!!window.__ready'); }
  var fails = 0; function chk(c, m) { if (!c) { fails++; console.log('FAIL: ' + m); } }
  chk(ready, 'the scene is ready'); if (!ready) { done(1, 'next-ctxloss-browser FAIL: scene never became ready'); }
  var a = await ev('window.__raf'); var b = await pollRaf(ev, a, 2, 15000); chk(b > a + 1, 'drawing runs before the loss (' + a + ' -> ' + b + ')');
  chk(await ev('!!document.querySelector("canvas").getContext("webgl2")||!!document.querySelector("canvas").getContext("webgl")'), 'the canvas has a WebGL context');
  await ev('(function(){var c=document.querySelector("canvas");var g=c.getContext("webgl2")||c.getContext("webgl");window.__lose=g.getExtension("WEBGL_lose_context");window.__lose.loseContext();return true;})()');
  await sleep(700); var p1 = await ev('window.__raf'); await sleep(1000); var p2 = await ev('window.__raf');
  chk(p2 - p1 <= 1, 'drawing stops while the context is lost (' + p1 + ' -> ' + p2 + ')');
  var note = await ev('(function(){var n=[].filter.call(document.querySelectorAll("div[role=status]"),function(x){return !x.hidden;})[0];return n?n.textContent:"";})()');
  chk(/تلقائي/.test(note || ''), 'the Arabic note is shown while lost: ' + note);
  await ev('window.__lose.restoreContext();true'); await sleep(1500); var q1 = await ev('window.__raf'); var q2 = await pollRaf(ev, q1, 2, 15000);
  chk(q2 > q1 + 1, 'drawing resumes after the context is restored (' + q1 + ' -> ' + q2 + ')');
  var note2 = await ev('(function(){var n=[].filter.call(document.querySelectorAll("div[role=status]"),function(x){return !x.hidden;})[0];return n?n.textContent:"";})()');
  chk(!note2, 'the note is gone after the restore');
  var errs = await ev('window.__ready'); chk(errs === true, 'the page still reports ready');
  done(fails ? 1 : 0, fails ? 'next-ctxloss-browser FAIL ' + fails : 'next-ctxloss-browser PASS');
})().catch(function (e) { done(1, 'next-ctxloss-browser FAIL: ' + e.message); });
