/* Real browser check: node tests/nxs-label-browser.js (needs google-chrome and python3, localhost only).
   Desktop (1280x720): opening an nx-ui panel (org/chat/log sheet) must make the sheet an obstacle for
   worker name pills. The sheet opens by losing its [hidden] attribute - ui.js never adds an .open class -
   so avoidSel must match '#nx-ui .nx-sheet' and let uiRects' visibility guard do the open/closed work. */
'use strict';
var cp = require('child_process'), path = require('path'), fs = require('fs'), root = path.join(__dirname, '..'), PORT = 8765 + Math.floor(Math.random() * 500), DP = 9300 + Math.floor(Math.random() * 500);
var srv = cp.spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
var chrome = cp.spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1300,800', '--remote-debugging-port=' + DP, '--user-data-dir=/tmp/nxs-prof-' + DP, 'about:blank'], { stdio: 'ignore', detached: true });
function done(code, msg) { console.log(msg); try { process.kill(-chrome.pid); } catch (e) { /* ok */ } try { srv.kill(); } catch (e) { /* ok */ } process.exit(code); }
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
function bad(msg) { done(1, 'nxs-label-browser FAIL: ' + msg); }
(async function () {
  var tab = null; for (var i = 0; i < 40 && !tab; i++) { await sleep(250); try { var r = await fetch('http://127.0.0.1:' + DP + '/json'); tab = (await r.json()).filter(function (t) { return t.type === 'page'; })[0]; } catch (e) { /* not up */ } }
  if (!tab) { bad('chrome did not start'); }
  var ws = new WebSocket(tab.webSocketDebuggerUrl), id = 0, pend = {};
  await new Promise(function (r) { ws.onopen = r; });
  ws.onmessage = function (m) { var d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
  function send(method, params) { return new Promise(function (res) { var i = ++id; pend[i] = res; ws.send(JSON.stringify({ id: i, method: method, params: params || {} })); }); }
  async function ev(expr) { var r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.result && r.result.exceptionDetails) { console.log('JS error: ' + JSON.stringify(r.result.exceptionDetails.exception && r.result.exceptionDetails.exception.description).slice(0, 200)); } return r.result && r.result.result ? r.result.result.value : undefined; }

  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await send('Page.enable');
  await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/next/combined.html?lang=en&adv=1' });
  var ready = false; for (var k = 0; k < 80 && !ready; k++) { await sleep(500); ready = await ev('!!window.__ready'); }
  if (!ready) { bad('page did not become ready'); }

  /* four seated people on floor 4 with quiet states, so their pills stay put */
  await ev("(async function(){var f=await (await fetch('../feed.json')).json();f.updated=new Date().toISOString();f.tasks=[];f.handoffs=[];f.staff.forEach(function(x){x.state='';});Office3D._setFeed(f);Office3D.setFloor(4);return 1;})()");

  /* open the org panel: the sheet loses [hidden], no .open class is ever added */
  var sh = JSON.parse(await ev("(function(){var b=document.querySelector('#nx-ui .nx-bar button[data-panel=\"org\"]');if(!b){return JSON.stringify({btn:false});}b.click();var s=document.querySelector('#nx-ui .nx-sheet');var r=s.getBoundingClientRect();return JSON.stringify({btn:true,hidden:s.hidden,openClass:s.className,clsList:String(s.classList),w:Math.round(r.width),h:Math.round(r.height),withOpen:document.querySelectorAll('#nx-ui .nx-sheet.open').length});})()"));
  console.log('sheet:', JSON.stringify(sh));
  if (!sh.btn) { bad('no org panel button in the nx-ui bar'); }
  if (sh.hidden || sh.w <= 0) { bad('the sheet did not open'); }
  if (sh.withOpen !== 0) { bad('ui.js added an .open class - this test premise is stale, re-check avoidSel'); }

  /* sweep the camera around every seated person: after each _labels() pass no visible pill may overlap the sheet */
  var res = JSON.parse(await ev("(function(){var O=Office3D,sheet=document.querySelector('#nx-ui .nx-sheet'),sR=sheet.getBoundingClientRect();var out={seen:0,configs:0,viol:null};var A=O.actors();Object.keys(A).forEach(function(id){var a=A[id];if(!a||!a.grp||!a.grp.parent){return;}var p=a.grp.position;for(var yi=0;yi<16;yi++){var yaw=yi*Math.PI/8;[2.5,4,6].forEach(function(dist){O._camSet({tx:p.x,ty:1.1,tz:p.z,yaw:yaw,pitch:0.25,dist:dist});O._labels();O._labels();out.configs++;Object.keys(A).forEach(function(k2){var el=A[k2]&&A[k2].el;if(!el||el.style.display==='none'){return;}var r=el.getBoundingClientRect();if(r.width<=0){return;}out.seen++;if(r.left<sR.right-2&&r.right>sR.left+2&&r.top<sR.bottom-2&&r.bottom>sR.top+2){if(!out.viol){out.viol={id:k2,yaw:Math.round(yaw*100)/100,dist:dist,pill:[Math.round(r.left),Math.round(r.top),Math.round(r.right),Math.round(r.bottom)],sheet:[Math.round(sR.left),Math.round(sR.top),Math.round(sR.right),Math.round(sR.bottom)]};}}});});}});return JSON.stringify(out);})()"));
  if (!res) { bad('no result from the camera sweep'); }
  console.log('configs', res.configs, 'visible pills checked', res.seen, 'viol', JSON.stringify(res.viol));
  if (res.seen === 0) { bad('no pill was visible in any camera position, the check is vacuous'); }
  if (res.viol) {
    var cs = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync('/tmp/nxs-overlap.png', Buffer.from(cs.result.data, 'base64'));
    bad('a visible pill sits under the open sheet: ' + JSON.stringify(res.viol) + ', screenshot /tmp/nxs-overlap.png');
  }
  done(0, 'nxs-label-browser PASS');
})().catch(function (e) { done(1, 'nxs-label-browser FAIL: ' + e.message); });
