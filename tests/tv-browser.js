/* Real Chrome, one page load, resized through 1920, 3840, 1280 (+?tv=1 is checked in the unit test) and 360 wide.
   TV widths: html.nx-tv with --nx-s, every docked overlay inside the 5% safe margin, taps >= 44 x scale, no overlaps between the bottom stack,
   cursor none after 5 s idle and back on movement. 360 wide: no class, no variable (phones unchanged). node tests/tv-browser.js */
'use strict';
var cp = require('child_process'), path = require('path'), root = path.join(__dirname, '..'), PORT = 9500 + Math.floor(Math.random() * 300), DP = 9800 + Math.floor(Math.random() * 300);
var srv = cp.spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
var chrome = cp.spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--remote-debugging-port=' + DP, '--user-data-dir=/tmp/tv-prof-' + DP, 'about:blank'], { stdio: 'ignore' });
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
  async function size(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 0.4, mobile: false }); for (var q = 0; q < 60 && (await ev('innerWidth')) !== w; q++) { await sleep(500); } await sleep(1000); var cur = await ev('document.documentElement.className'), want = w >= 1600; for (var z = 0; z < 40 && /nx-tv/.test(cur) !== want || (want && Math.abs(parseFloat(await ev('getComputedStyle(document.documentElement).getPropertyValue("--nx-s")')) - Math.min(1.6, 1 + (w - 1600) / 2240 * 0.6)) > 0.01); z++) { await sleep(500); cur = await ev('document.documentElement.className'); } console.log('  [size ' + w + ' settled: ' + (await ev('innerWidth')) + ' ' + cur + ']'); await sleep(1500); }
  await send('Page.enable'); await size(1920, 1080);
  await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/next/combined.html?q=off&hour=12&lang=ar' });
  var ok = false; for (var k = 0; k < 240 && !ok; k++) { await sleep(500); ok = await ev('!!window.__ready'); }
  chk(ok, 'page ready');
  var measure = 'JSON.stringify((function(){var W=innerWidth,H=innerHeight,cs=getComputedStyle(document.documentElement);function R(q){var e=document.querySelector(q);if(!e||e.hidden)return null;var r=e.getBoundingClientRect();if(!r.width)return null;return {l:r.left,t:r.top,r:r.right,b:r.bottom}}var s=parseFloat(cs.getPropertyValue("--nx-s"))||1;var taps=["#vwT","#fl button",".nx-pill","#wkBtn"].map(function(q){var e=document.querySelector(q);return e?[q,e.getBoundingClientRect().height]:null}).filter(Boolean);return {W:W,cls:document.documentElement.className,s:cs.getPropertyValue("--nx-s"),fl:R("#fl"),vw:R("#vw"),wk:R("#wkBox"),foot:R(".foot"),also:R(".nx-also"),bar:R(".nx-bar"),taps:taps,pill:parseFloat(getComputedStyle(document.querySelector(".nx-pill")).fontSize),cur:getComputedStyle(document.body).cursor}})())';
  function hit(a, b) { return a && b && !(a.r <= b.l + 1 || b.r <= a.l + 1 || a.b <= b.t + 1 || b.b <= a.t + 1); }
  var cases = [[1920, 1080, 1.086], [3840, 2160, 1.6]];
  for (var c = 0; c < cases.length; c++) {
    var W = cases[c][0], H = cases[c][1], S = cases[c][2]; await size(W, H);
    var m = JSON.parse(await ev(measure)), sx = W * 0.05 - 1, sy = H * 0.05 - 1;
    chk(/nx-tv/.test(m.cls) && Math.abs(parseFloat(m.s) - S) < 0.01, W + ': nx-tv and --nx-s ' + m.s);
    chk(Math.abs(m.pill - 14 * S) < 0.6, W + ': pill font ' + m.pill.toFixed(1) + 'px = 14 x ' + S);
    chk(m.taps.every(function (t) { return t[1] >= 44 * S - 1; }), W + ': taps >= 44 x scale (' + m.taps.map(function (t) { return t[0] + ' ' + Math.round(t[1]); }).join(', ') + ')');
    chk((!m.fl || m.fl.l >= sx) && (!m.wk || m.wk.l >= sx) && (!m.foot || m.foot.l >= sx) && (!m.vw || m.vw.r <= W - sx), W + ': docked overlays inside the 5% side margin');
    chk((!m.foot || m.foot.b <= H - sy) && (!m.vw || m.vw.b <= H - sy) && (!m.wk || m.wk.b <= H - sy) && (!m.bar || m.bar.t >= sy) && (!m.fl || m.fl.t >= sy), W + ': inside the 5% top and bottom margin');
    chk(!hit(m.wk, m.foot) && !hit(m.also, m.wk) && !hit(m.also, m.foot) && !hit(m.also, m.vw) && !hit(m.vw, m.foot) && !hit(m.fl, m.wk) && !hit(m.fl, m.also), W + ': no overlaps in the bottom stack');
  }
  await sleep(5600); var idle = JSON.parse(await ev(measure)); chk(idle.cur === 'none' && /nx-idle/.test(await ev('document.documentElement.className')), 'cursor none after 5 s without movement');
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 100, y: 100 }); await sleep(300);
  chk(!/nx-idle/.test(await ev('document.documentElement.className')), 'mouse movement brings the cursor back');
  await size(1280, 720); var a = JSON.parse(await ev(measure)); chk(!/nx-tv/.test(a.cls) && a.s === '' && a.pill === 14, '1280 wide: no class, no variable, pill 14px (unchanged)');
  await size(360, 740); var p = JSON.parse(await ev(measure)); chk(!/nx-tv/.test(p.cls) && p.s === '' && p.pill === 14 && p.wk && p.wk.l === 8, '360 wide: unchanged (no class, no variable, wkBox still at left 8)');
  done(fails ? 1 : 0, fails ? 'tv-browser FAIL ' + fails : 'tv-browser PASS');
})().catch(function (e) { done(1, 'tv-browser FAIL ' + e.message); });
