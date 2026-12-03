/* Real browser check: node tests/follow-ride-browser.js (needs google-chrome and python3, localhost only).
   1) A floor rebuild in the middle of a lift ride must not leave the lift stuck (the ride resumes). 2) Follow mode: the followed walker stays on screen while it rides the lift (the camera runs down the shaft with it, no floor switch mid-ride). 3) The followed person leaving the staff list mid-ride (roster or feed refresh) neither throws nor drops the ride shot. */
'use strict';
var cp = require('child_process'), path = require('path'), root = path.join(path.join(__dirname, '..')), PORT = 8765 + Math.floor(Math.random() * 500), DP = 9300 + Math.floor(Math.random() * 500);
var srv = cp.spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
var chrome = cp.spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=900,600', '--remote-debugging-port=' + DP, '--user-data-dir=/tmp/hrf-prof-' + DP, 'about:blank'], { stdio: 'ignore', detached: true }); /* own process group, so done() can end Chrome and all its helpers */
function done(code, msg) { console.log(msg); try { process.kill(-chrome.pid, 'SIGKILL'); } catch (e0) { /* gone */ } try { chrome.kill(); srv.kill(); } catch (e) { /* ok */ } process.exit(code); }
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
(async function () {
  var tab = null; for (var i = 0; i < 40 && !tab; i++) { await sleep(250); try { var r = await fetch('http://127.0.0.1:' + DP + '/json'); tab = (await r.json()).filter(function (t) { return t.type === 'page'; })[0]; } catch (e) { /* not up */ } }
  if (!tab) { done(1, 'follow-ride-browser FAIL: chrome did not start'); }
  var ws = new WebSocket(tab.webSocketDebuggerUrl), id = 0, pend = {};
  await new Promise(function (r) { ws.onopen = r; });
  var pageErrs = []; ws.onmessage = function (m) { var d = JSON.parse(m.data); if (d.method === 'Runtime.exceptionThrown') { var ed = d.params.exceptionDetails; pageErrs.push((ed.exception && ed.exception.description) || ed.text); } if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
  function send(method, params) { return new Promise(function (res) { var i = ++id; pend[i] = res; ws.send(JSON.stringify({ id: i, method: method, params: params || {} })); }); }
  async function ev(expr) { var r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.result && r.result.exceptionDetails) { console.log('JS error: ' + JSON.stringify(r.result.exceptionDetails.exception && r.result.exceptionDetails.exception.description).slice(0, 200)); } return r.result && r.result.result ? r.result.result.value : undefined; }
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }); await send('Runtime.enable'); await send('Page.enable'); await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/next/combined.html' });
  var ready = false; for (var k = 0; k < 80 && !ready; k++) { await sleep(500); ready = await ev('!!window.__ready'); }

  var fails = 0; function chk(c, m) { if (!c) { fails++; console.log('FAIL: ' + m); } }
  var setup = "(async function(){var O=Office3D;var f=await (await fetch('../feed.json')).json();var fl={};f.departments.forEach(function(d){fl[d.id]=d.floor});var a=f.staff.filter(function(x){return fl[x.dept]===5})[0],b=f.staff.filter(function(x){return fl[x.dept]===2})[0];f.staff.forEach(function(x){x.state=''});a.state='running';a.time=new Date().toISOString();O._setFeed(f);O.setFloor(5);O.step(5);window.__a=a.id;window.__b=b.id;return a.id+' '+b.id;})()";
  await ev(setup);
  /* 1) rebuild mid-ride */
  await ev("Office3D.walk({from:window.__a,to:window.__b,tag:'',ret:false})");
  var rode = await ev("(function(){var O=Office3D;for(var n=0;n<600;n++){O.step(0.1);if(JSON.parse(O._elev()).ride){O.step(1.5);return true;}}return false;})()");
  chk(rode === true, 'the walker started a lift ride');
  await ev("Office3D.setFloor(5)");
  var fin = JSON.parse(await ev("(function(){var O=Office3D;for(var n=0;n<1500;n++){O.step(0.1);if(!JSON.parse(O._elev()).ride&&O.walks().filter(function(x){return !x.done}).length===0)break;}return JSON.stringify({ride:JSON.parse(O._elev()).ride,left:O.walks().filter(function(x){return !x.done}).length,f:JSON.parse(O._elev()).f});})()"));
  chk(fin.ride === false && fin.left === 0 && fin.f === 2, 'a floor rebuild mid-ride: the ride finishes and the walk ends (' + JSON.stringify(fin) + ')');
  /* 2) follow: the walker stays on screen during the ride */
  await ev(setup); await ev("Office3D.followMode('active')"); await ev("Office3D.walk({from:window.__a,to:window.__b,tag:'',ret:false})");
  var ride = 0, inF = 0, floorSw = 0, lastN = 5, pitchMax = 0;
  for (var n = 0; n < 40; n++) {
    var r = JSON.parse(await ev("(function(){var O=Office3D;O.step(1);return JSON.stringify({ride:JSON.parse(O._elev()).ride,fr:O._inFrame(window.__a),pitch:JSON.parse(O._cam())[0].pitch,n:JSON.parse(O._stairInfo()).n,left:O.walks().filter(function(x){return !x.done}).length});})()"));
    if (r.ride) { ride++; if (r.fr) { inF++; } if (r.pitch > pitchMax) { pitchMax = r.pitch; } if (r.n !== lastN) { floorSw++; } }
    lastN = r.n; if (r.left === 0) { break; } await sleep(1050);
  }
  console.log('ride steps ' + ride + ', walker on screen ' + inF + ', floor switches mid-ride ' + floorSw);
  chk(ride >= 3, 'a ride was sampled'); chk(inF >= ride * 0.7, 'the followed walker is on screen for at least 70% of the ride');
  chk(pitchMax <= 0.45, 'the lift camera looks at the car level (pitch stays low), max pitch ' + pitchMax.toFixed(2));
  chk(floorSw === 0, 'no floor rebuild during the ride');
  /* 3) the followed person leaves the staff list in the middle of a lift ride (a roster or feed refresh): the follow loop must not throw */
  await ev(setup); await ev("Office3D.followMode('active')"); await ev("Office3D.walk({from:window.__a,to:window.__b,tag:'',ret:false})");
  var inRide = await ev("(function(){var O=Office3D;for(var n=0;n<600;n++){O.step(0.1);if(JSON.parse(O._elev()).ride){return true;}}return false;})()");
  chk(inRide === true, 'a ride started for the refresh check');
  var thr = '';
  for (var q = 0; q < 3; q++) {
    thr += await ev("(async function(){try{var O=Office3D;var f=await (await fetch('../feed.json')).json();f.staff.forEach(function(x){x.state=''});f.staff=f.staff.filter(function(x){return x.id!==window.__a});O._setFeed(f);return 'set';}catch(e){return 'THROW ' + e.message;}})()");
    await sleep(1200); thr += await ev("(function(){try{Office3D.step(0.5);return ' stepped ';}catch(e){return ' THROW ' + e.message;}})()");
  }
  chk(!/THROW/.test(thr), 'the follow loop survives the followed person leaving the staff list mid-ride (' + thr + ')');
  /* and the camera must keep running down the shaft with the car, not climb back to the work view */
  var worst = -1, seen = 0, lastWy = null;
  for (var s2 = 0; s2 < 25; s2++) {
    var rr = JSON.parse(await ev("(function(){var O=Office3D;O.step(0.3);var e=JSON.parse(O._elev());var a=O.actors()[window.__a];var c=JSON.parse(O._cam())[0];return JSON.stringify({ride:e.ride,wy:a?a.grp.position.y:null,ty:c.ty});})()"));
    if (!rr.ride) { break; }
    if (rr.wy !== null && lastWy !== null && rr.wy < lastWy - 0.02) { seen++; var g = Math.abs(rr.ty - (1 + rr.wy)); if (g > worst) { worst = g; } } /* sample while the car is actually descending */
    if (rr.wy !== null) { lastWy = rr.wy; }
    await sleep(120);
  }
  chk(seen >= 2, 'the ride goes on after the followed person leaves the staff list (' + seen + ' descending samples)');
  chk(worst >= 0 && worst < 0.3, 'the camera keeps tracking the car after the followed person leaves the staff list mid-ride (worst height gap ' + worst.toFixed(2) + ')');
  chk(pageErrs.length === 0, 'page JS errors: ' + pageErrs.slice(0, 2).join(' | ').slice(0, 300));
  done(fails ? 1 : 0, fails ? 'follow-ride-browser FAIL' : 'follow-ride-browser OK');
})();
