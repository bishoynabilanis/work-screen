/* Real browser check: node tests/handoff-reframe-browser.js (needs google-chrome and python3, localhost only).
   Phone portrait 390x844, floor 4: a handoff to the end desk used to play out of frame. Checks the camera reframes (walker and both desks on screen), user touch cancels it, and the work view returns after the handoff. */

'use strict';
var cp = require('child_process'), path = require('path'), root = path.join(__dirname, '..'), PORT = 8765 + Math.floor(Math.random() * 500), DP = 9300 + Math.floor(Math.random() * 500);
var srv = cp.spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
var chrome = cp.spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=900,600', '--remote-debugging-port=' + DP, '--user-data-dir=/tmp/hrf-prof-' + DP, 'about:blank'], { stdio: 'ignore' });
function done(code, msg) { console.log(msg); try { chrome.kill(); srv.kill(); } catch (e) { /* ok */ } process.exit(code); }
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
(async function () {
  var tab = null; for (var i = 0; i < 40 && !tab; i++) { await sleep(250); try { var r = await fetch('http://127.0.0.1:' + DP + '/json'); tab = (await r.json()).filter(function (t) { return t.type === 'page'; })[0]; } catch (e) { /* not up */ } }
  if (!tab) { done(1, 'handoff-reframe-browser FAIL: chrome did not start'); }
  var ws = new WebSocket(tab.webSocketDebuggerUrl), id = 0, pend = {};
  await new Promise(function (r) { ws.onopen = r; });
  ws.onmessage = function (m) { var d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
  function send(method, params) { return new Promise(function (res) { var i = ++id; pend[i] = res; ws.send(JSON.stringify({ id: i, method: method, params: params || {} })); }); }
  async function ev(expr) { var r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.result && r.result.exceptionDetails) { console.log('JS error: ' + JSON.stringify(r.result.exceptionDetails.exception && r.result.exceptionDetails.exception.description).slice(0, 200)); } return r.result && r.result.result ? r.result.result.value : undefined; }
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }); await send('Page.enable'); await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/next/combined.html' });
  var ready = false; for (var k = 0; k < 80 && !ready; k++) { await sleep(500); ready = await ev('!!window.__ready'); }
  var fails = 0; function chk(c, m) { if (!c) { fails++; console.log('FAIL: ' + m); } }
  var js = "(function(){var O=Office3D;O.setFloor(7);O.step(10);var ids=JSON.parse(O._ids(7)),A=O.actors();ids.sort(function(a,b){return A[a].grp.position.x-A[b].grp.position.x});window.__to=ids[ids.length-1];window.__from=ids[ids.length-2];window.__w=O.work({from:window.__from,to:window.__to,tag:''});return !!window.__w;})()";
  chk(await ev(js), 'a floor 4 handoff to the end desk started');
  var pre = await ev('Office3D._inFrame(window.__to)'); chk(pre === false, 'before the handoff the end desk is out of frame (' + pre + ')');
  var run = "(function(){var O=Office3D,w=window.__w,r={on:0,bad:0};for(var n=0;n<1200&&!w.done;n++){O.step(0.1);if(O._rf()){r.on++;if(!O._inFrame(w.who))r.bad++;}}return JSON.stringify(r);})()";
  var r = JSON.parse(await ev(run)); console.log('reframe steps ' + r.on + ', walker off-screen while reframed ' + r.bad);
  chk(r.on > 20, 'the camera reframed during the handoff'); chk(r.bad <= r.on * 0.25, 'the walker is on screen for at least 75% of the reframed steps (the spring needs a moment to arrive): ' + r.bad + ' off of ' + r.on);
  var mid = "(function(){var O=Office3D;O.setFloor(7);O.step(10);var ids=JSON.parse(O._ids(7)),A=O.actors();ids.sort(function(a,b){return A[a].grp.position.x-A[b].grp.position.x});var w=O.work({from:ids[ids.length-2],to:ids[ids.length-1],tag:''});for(var n=0;n<600;n++){O.step(0.1);if(O._rf())break;}for(n=0;n<20;n++)O.step(0.1);var ok=O._rf();document.querySelector('canvas').dispatchEvent(new PointerEvent('pointerdown',{pointerId:1,clientX:100,clientY:100,bubbles:true}));for(n=0;n<30;n++)O.step(0.1);return JSON.stringify({ok:ok,after:O._rf()});})()";
  var m = JSON.parse(await ev(mid)); chk(m.ok === true, 'reframe active before touch'); chk(m.after === false, 'a user touch cancels the reframe');
  var tail = "(function(){var O=Office3D;for(var n=0;n<400;n++)O.step(0.1);return JSON.stringify({rf:O._rf(),walks:O.walks().filter(function(x){return !x.done&&x.cycle&&!x.ambient;}).length});})()";
  var t = JSON.parse(await ev(tail)); chk(t.rf === false, 'no reframe left when no handoff runs');
  /* jumpiness: 4 consecutive handoffs on floor 4 (phone portrait), camera target sampled every 0.05 s of sim time */
  var seq = "(function(){var O=Office3D;O.setFloor(7);O.step(10);var ids=JSON.parse(O._ids(7)),A=O.actors();ids.sort(function(a,b){return A[a].grp.position.x-A[b].grp.position.x});var pairs=[[ids[ids.length-2],ids[ids.length-1]],[ids[0],ids[1]],[ids[ids.length-3],ids[ids.length-1]],[ids[1],ids[0]]],out=[];pairs.forEach(function(pr){var w=O.work({from:pr[0],to:pr[1],tag:''});if(!w)return;var xs=[],last=null,maxv=0,maxd=0,rf=0;for(var n=0;n<4000&&!w.done;n++){O.step(0.05);var c=O._cam()?JSON.parse(O._cam())[0]:null;if(O._rf())rf++;if(last){var v=Math.hypot(c.tx-last.tx,c.tz-last.tz,c.dist-last.dist)/0.05;if(v>maxv)maxv=v;}last={tx:c.tx,tz:c.tz,dist:c.dist};xs.push(c.tx);}var sw=0,dir=0,ref=xs[0];xs.forEach(function(x){if(Math.abs(x-ref)>1.0){var d=x>ref?1:-1;if(d!==dir){if(dir!==0)sw++;dir=d;}ref=x;}});out.push({rf:rf,maxSpeed:+maxv.toFixed(2),swings:sw});for(n=0;n<200;n++)O.step(0.05);});return JSON.stringify(out);})()";
  var sq = JSON.parse(await ev(seq)); console.log('sequence ' + JSON.stringify(sq));
  chk(sq.length >= 3, 'at least 3 consecutive handoffs measured (' + sq.length + ')');
  chk(sq.every(function (x) { return x.maxSpeed < 12; }), 'camera speed stays under 12 units/s in every handoff');
  chk(sq.every(function (x) { return x.swings <= 2; }), 'at most 2 direction swings (out and back) per handoff');
  /* the off switch */
  await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/next/combined.html?reframe=0' });
  await sleep(1500); var rdy = false; for (var k2 = 0; k2 < 80 && !rdy; k2++) { await sleep(500); rdy = await ev('!!window.__ready&&!!window.Office3D'); }
  await ev(js); var r0 = JSON.parse(await ev(run)); chk(r0.on === 0, '?reframe=0 turns the reframe off (' + r0.on + ' steps)');
  done(fails ? 1 : 0, fails ? 'handoff-reframe-browser FAIL ' + fails : 'handoff-reframe-browser PASS');
})().catch(function (e) { done(1, 'handoff-reframe-browser FAIL: ' + e.message); });
