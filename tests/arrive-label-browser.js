/* Real browser check: node tests/arrive-label-browser.js (needs google-chrome and python3, localhost only).
   Lift arrival on a phone (667x375): when the followed rider steps out and the floor rebuilds,
   the walker's tag must never float without its figure - a visible tag requires an anchored actor. */

'use strict';
var cp = require('child_process'), path = require('path'), fs = require('fs'), root = path.join(__dirname, '..'), PORT = 8765 + Math.floor(Math.random() * 500), DP = 9300 + Math.floor(Math.random() * 500);
var srv = cp.spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
var chrome = cp.spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=900,600', '--remote-debugging-port=' + DP, '--user-data-dir=/tmp/arl-prof-' + DP, 'about:blank'], { stdio: 'ignore', detached: true });
function done(code, msg) { console.log(msg); try { process.kill(-chrome.pid); } catch (e) { /* ok */ } try { srv.kill(); } catch (e) { /* ok */ } process.exit(code); }
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
function bad(msg) { done(1, 'arrive-label-browser FAIL: ' + msg); }
(async function () {
  var tab = null; for (var i = 0; i < 40 && !tab; i++) { await sleep(250); try { var r = await fetch('http://127.0.0.1:' + DP + '/json'); tab = (await r.json()).filter(function (t) { return t.type === 'page'; })[0]; } catch (e) { /* not up */ } }
  if (!tab) { done(1, 'arrive-label-browser FAIL: chrome did not start'); }
  var ws = new WebSocket(tab.webSocketDebuggerUrl), id = 0, pend = {};
  await new Promise(function (r) { ws.onopen = r; });
  ws.onmessage = function (m) { var d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
  function send(method, params) { return new Promise(function (res) { var i = ++id; pend[i] = res; ws.send(JSON.stringify({ id: i, method: method, params: params || {} })); }); }
  async function ev(expr) { var r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.result && r.result.exceptionDetails) { console.log('JS error: ' + JSON.stringify(r.result.exceptionDetails.exception && r.result.exceptionDetails.exception.description).slice(0, 200)); } return r.result && r.result.result ? r.result.result.value : undefined; }

  await send('Emulation.setDeviceMetricsOverride', { width: 667, height: 375, deviceScaleFactor: 1, mobile: true });
  await send('Page.enable');
  await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/next/combined.html?lang=en&adv=1' });
  var ready = false; for (var k = 0; k < 80 && !ready; k++) { await sleep(500); ready = await ev('!!window.__ready'); }
  if (!ready) { bad('page did not become ready'); }

  await ev("(async function(){var O=Office3D;var f=await (await fetch('../feed.json')).json();f.updated=new Date().toISOString();f.tasks=[];var fl={};f.departments.forEach(function(d){fl[d.id]=d.floor});var a=f.staff.filter(function(x){return fl[x.dept]===5})[0],b=f.staff.filter(function(x){return fl[x.dept]===2})[0];f.staff.forEach(function(x){x.state=''});a.state='running';a.time=new Date().toISOString();O._setFeed(f);O.setFloor(5);O.step(5);window.__a=a.id;window.__b=b.id;O.followMode('active');return a.id;})()");
  await ev("Office3D.walk({from:window.__a,to:window.__b,tag:'Improvement ideas',ret:false})");

  /* Step in one in-page loop (CDP round-trips are the slow part); stop on the first floating tag. */
  /* step(0.05) is one micro-step: _labels() then runs in the gap between the floor rebuild and the next leg's re-anchor, exactly where the real rAF loop would pin the tag. */
  var res = JSON.parse(await ev("(function(){var O=Office3D;var out={samples:0,ride:false,arrive:false,viol:null,done:false,lastSeg:''};for(var n=0;n<900;n++){O.step(0.05);O._labels();var w=O._walks().filter(function(x){return x.who===window.__a})[0];if(!w){if(out.ride){out.done=true;break;}continue;}out.samples++;out.lastSeg=w.leg+':'+w.seg;if(w.ride){out.ride=true;}if(out.ride&&!w.ride){out.arrive=true;}if(w.tagv&&!w.anchored){out.viol={n:n,seg:out.lastSeg};break;}}return JSON.stringify(out);})()"));
  if (!res) { bad('no result from the stepping loop'); }
  console.log('samples', res.samples, 'ride', res.ride, 'arrived', res.arrive, 'done', res.done, 'lastSeg', res.lastSeg, 'viol', JSON.stringify(res.viol));
  if (res.viol) {
    var cs = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync('/tmp/arl-ghost.png', Buffer.from(cs.result.data, 'base64'));
    bad('tag floated without its figure at step ' + res.viol.n + ' (' + res.viol.seg + '), screenshot /tmp/arl-ghost.png');
  }
  if (!res.ride) { bad('the lift ride never happened'); }
  done(0, 'arrive-label-browser PASS');
})();
