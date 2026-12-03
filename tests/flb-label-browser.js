/* Real browser check: node tests/flb-label-browser.js (needs google-chrome and python3, localhost only).
   Phone landscape (667x375): the floor-list chip (#flb) sits at top left. A walker's name pill
   must never be pinned under it (declutter treats the chip as an obstacle), and the carried-item
   orange tag must never sit under it either (walkPins nudges it off UI chrome). */

'use strict';
var cp = require('child_process'), path = require('path'), fs = require('fs'), root = path.join(__dirname, '..'), PORT = 8765 + Math.floor(Math.random() * 500), DP = 9300 + Math.floor(Math.random() * 500);
var srv = cp.spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
var chrome = cp.spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=900,600', '--remote-debugging-port=' + DP, '--user-data-dir=/tmp/flb-prof-' + DP, 'about:blank'], { stdio: 'ignore', detached: true });
function done(code, msg) { console.log(msg); try { process.kill(-chrome.pid); } catch (e) { /* ok */ } try { srv.kill(); } catch (e) { /* ok */ } process.exit(code); }
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
function bad(msg) { done(1, 'flb-label-browser FAIL: ' + msg); }
(async function () {
  var tab = null; for (var i = 0; i < 40 && !tab; i++) { await sleep(250); try { var r = await fetch('http://127.0.0.1:' + DP + '/json'); tab = (await r.json()).filter(function (t) { return t.type === 'page'; })[0]; } catch (e) { /* not up */ } }
  if (!tab) { done(1, 'flb-label-browser FAIL: chrome did not start'); }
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

  var n5 = JSON.parse(await ev("(async function(){var O=Office3D;var f=await (await fetch('../feed.json')).json();f.updated=new Date().toISOString();f.tasks=[];var fl={};f.departments.forEach(function(d){fl[d.id]=d.floor});var a=f.staff.filter(function(x){return fl[x.dept]===5})[0],b=f.staff.filter(function(x){return fl[x.dept]===2})[0];f.staff.forEach(function(x){x.state=''});a.state='running';a.time=new Date().toISOString();O._setFeed(f);O.setFloor(5);O.step(5);window.__a=a.id;window.__b=b.id;O.followMode('active');return JSON.stringify({a:a.id,n5:f.staff.filter(function(x){return fl[x.dept]===5}).length});})()"));
  console.log('walker', n5.a, 'floor5 staff', n5.n5);
  if (n5.n5 < 5) { bad('synthetic feed has under 5 staff on floor 5, the chip would not show'); }
  await ev("Office3D.walk({from:window.__a,to:window.__b,tag:'Improvement ideas',ret:false})");

  /* step(0.05) is one micro-step; _labels() runs the same pin + declutter passes as a real frame. */
  var res = JSON.parse(await ev("(function(){var O=Office3D;var out={steps:0,ride:false,flbSeen:false,pillSeen:false,tagSeen:false,viol:null,done:false};for(var n=0;n<900;n++){O.step(0.05);O._labels();var flb=document.getElementById('flb');var fr=(flb&&flb.style.display!=='none')?flb.getBoundingClientRect():null;if(fr&&fr.width>0){out.flbSeen=true;}var a=O.actors()[window.__a];var el=a&&a.el&&a.el.style.display!=='none'?a.el.getBoundingClientRect():null;if(el&&el.width>0){out.pillSeen=true;}var w=O._walks().filter(function(x){return x.who===window.__a})[0];if(w&&w.ride){out.ride=true;}var rw=O.walks().filter(function(x){return !x.done&&x.who===window.__a})[0];var tg=rw&&rw.tagEl&&rw.tagEl.style.display!=='none'?rw.tagEl.getBoundingClientRect():null;if(tg&&tg.width>0){out.tagSeen=true;}out.steps++;function hit(r2){return fr&&fr.width>0&&r2&&r2.width>0&&r2.left<fr.right-2&&r2.right>fr.left+2&&r2.top<fr.bottom-2&&r2.bottom>fr.top+2;}if(hit(el)){out.viol={n:n,what:'pill',pill:[Math.round(el.left),Math.round(el.top),Math.round(el.right),Math.round(el.bottom)],flb:[Math.round(fr.left),Math.round(fr.top),Math.round(fr.right),Math.round(fr.bottom)]};break;}if(hit(tg)){out.viol={n:n,what:'tag',tag:[Math.round(tg.left),Math.round(tg.top),Math.round(tg.right),Math.round(tg.bottom)],flb:[Math.round(fr.left),Math.round(fr.top),Math.round(fr.right),Math.round(fr.bottom)]};break;}if(!w){if(out.ride){out.done=true;break;}}}return JSON.stringify(out);})()"));
  if (!res) { bad('no result from the stepping loop'); }
  console.log('steps', res.steps, 'ride', res.ride, 'chip seen', res.flbSeen, 'pill seen', res.pillSeen, 'tag seen', res.tagSeen, 'done', res.done, 'viol', JSON.stringify(res.viol));
  if (!res.flbSeen) { bad('the floor-list chip never showed, the check is vacuous'); }
  if (!res.pillSeen) { bad('the walker pill never showed, the check is vacuous'); }
  if (!res.tagSeen) { bad('the carried tag never showed, the tag check is vacuous'); }
  if (res.viol) {
    var cs = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync('/tmp/flb-overlap.png', Buffer.from(cs.result.data, 'base64'));
    bad('walker ' + res.viol.what + ' under the floor chip at step ' + res.viol.n + ' ' + JSON.stringify(res.viol) + ', screenshot /tmp/flb-overlap.png');
  }
  done(0, 'flb-label-browser PASS');
})();
