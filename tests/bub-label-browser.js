/* Real browser check: node tests/bub-label-browser.js (needs google-chrome and python3, localhost only).
   Phone landscape (667x375): the handoff speech bubble (.bub) shows above the walker when he
   arrives. It must never sit under the floor-list chip (#flb) or other UI chrome. */

'use strict';
var cp = require('child_process'), path = require('path'), fs = require('fs'), root = path.join(__dirname, '..'), PORT = 8765 + Math.floor(Math.random() * 500), DP = 9300 + Math.floor(Math.random() * 500);
var srv = cp.spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
var chrome = cp.spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=900,600', '--remote-debugging-port=' + DP, '--user-data-dir=/tmp/bubt-prof-' + DP, 'about:blank'], { stdio: 'ignore', detached: true });
function done(code, msg) { console.log(msg); try { process.kill(-chrome.pid); } catch (e) { /* ok */ } try { srv.kill(); } catch (e) { /* ok */ } process.exit(code); }
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
function bad(msg) { done(1, 'bub-label-browser FAIL: ' + msg); }
(async function () {
  var tab = null; for (var i = 0; i < 40 && !tab; i++) { await sleep(250); try { var r = await fetch('http://127.0.0.1:' + DP + '/json'); tab = (await r.json()).filter(function (t) { return t.type === 'page'; })[0]; } catch (e) { /* not up */ } }
  if (!tab) { done(1, 'bub-label-browser FAIL: chrome did not start'); }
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

  var n5 = JSON.parse(await ev("(async function(){var O=Office3D;var f=await (await fetch('../feed.json')).json();f.updated=new Date().toISOString();f.tasks=[];var fl={};f.departments.forEach(function(d){fl[d.id]=d.floor});var a=f.staff.filter(function(x){return fl[x.dept]===2})[0],b=f.staff.filter(function(x){return fl[x.dept]===5})[0];f.staff.forEach(function(x){x.state=''});a.state='running';a.time=new Date().toISOString();O._setFeed(f);O.setFloor(5);O.step(5);window.__a=a.id;window.__b=b.id;return JSON.stringify({a:a.id,b:b.id,n5:f.staff.filter(function(x){return fl[x.dept]===5}).length});})()"));
  console.log('walker', n5.a, 'target', n5.b, 'floor5 staff', n5.n5);
  if (n5.n5 < 5) { bad('synthetic feed has under 5 staff on floor 5, the chip would not show'); }
  await ev("Office3D.walk({from:window.__a,to:window.__b,tag:'',ret:false})");

  /* step(0.05) is one micro-step; _labels() runs the same pin + declutter passes as a real frame. */
  var res = JSON.parse(await ev("(function(){var O=Office3D;var out={steps:0,flbSeen:false,bubSeen:false,viol:null,done:false};for(var n=0;n<900;n++){O.step(0.05);O._labels();var flb=document.getElementById('flb');var fr=(flb&&flb.style.display!=='none')?flb.getBoundingClientRect():null;if(fr&&fr.width>0){out.flbSeen=true;}var w=O.walks().filter(function(x){return !x.done&&x.who===window.__a})[0];var bb=w&&w.bubble&&w.bubble.style.display!=='none'?w.bubble.getBoundingClientRect():null;if(bb&&bb.width>0){out.bubSeen=true;}out.steps++;if(fr&&fr.width>0&&bb&&bb.width>0&&bb.left<fr.right-2&&bb.right>fr.left+2&&bb.top<fr.bottom-2&&bb.bottom>fr.top+2){out.viol={n:n,bub:[Math.round(bb.left),Math.round(bb.top),Math.round(bb.right),Math.round(bb.bottom)],flb:[Math.round(fr.left),Math.round(fr.top),Math.round(fr.right),Math.round(fr.bottom)]};break;}if(!w){if(out.bubSeen){out.done=true;break;}if(n>400){break;}}}return JSON.stringify(out);})()"));
  if (!res) { bad('no result from the stepping loop'); }
  console.log('steps', res.steps, 'chip seen', res.flbSeen, 'bubble seen', res.bubSeen, 'done', res.done, 'viol', JSON.stringify(res.viol));
  if (!res.flbSeen) { bad('the floor-list chip never showed, the check is vacuous'); }
  if (!res.bubSeen) { bad('the handoff bubble never showed, the check is vacuous'); }
  if (res.viol) {
    var cs = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync('/tmp/bub-overlap.png', Buffer.from(cs.result.data, 'base64'));
    bad('handoff bubble under the floor chip at step ' + res.viol.n + ' bub=' + JSON.stringify(res.viol.bub) + ' chip=' + JSON.stringify(res.viol.flb) + ', screenshot /tmp/bub-overlap.png');
  }
  done(0, 'bub-label-browser PASS');
})();
