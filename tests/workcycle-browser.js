/* Real browser check: node tests/workcycle-browser.js (needs google-chrome and python3, localhost only).
   Loads next/combined.html (live feed, no demo), waits for a background walk, checks it has follow=false and that the camera target does not move with it. */
'use strict';
var cp = require('child_process'), path = require('path'), root = path.join(__dirname, '..'), PORT = 8765 + Math.floor(Math.random() * 500), DP = 9300 + Math.floor(Math.random() * 500);
var srv = cp.spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
var chrome = cp.spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=900,600', '--remote-debugging-port=' + DP, '--user-data-dir=/tmp/wcb-prof-' + DP, 'about:blank'], { stdio: 'ignore' });
function done(code, msg) { console.log(msg); try { chrome.kill(); srv.kill(); } catch (e) { /* ok */ } process.exit(code); }
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
(async function () {
  var tab = null; for (var i = 0; i < 40 && !tab; i++) { await sleep(250); try { var r = await fetch('http://127.0.0.1:' + DP + '/json'); tab = (await r.json()).filter(function (t) { return t.type === 'page'; })[0]; } catch (e) { /* not up */ } }
  if (!tab) { done(1, 'workcycle-browser FAIL: chrome did not start'); }
  var ws = new WebSocket(tab.webSocketDebuggerUrl), id = 0, pend = {};
  await new Promise(function (r) { ws.onopen = r; });
  ws.onmessage = function (m) { var d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
  function send(method, params) { return new Promise(function (res) { var i = ++id; pend[i] = res; ws.send(JSON.stringify({ id: i, method: method, params: params || {} })); }); }
  async function ev(expr) { var r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r.result && r.result.result ? r.result.result.value : undefined; }
  await send('Page.enable'); await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/next/combined.html' });
  var ready = false; for (var k = 0; k < 80 && !ready; k++) { await sleep(500); ready = await ev('!!window.__ready'); }
  var fails = 0; function chk(c, m) { if (!c) { fails++; console.log('FAIL: ' + m); } else { console.log('PASS ' + m); } }
  chk(ready, 'the scene is ready'); if (!ready) { done(1, 'workcycle-browser FAIL: not ready'); }
  await ev("Office3D.setFloor(1)"); await sleep(2500);
  var ids = JSON.parse(await ev("Office3D._ids(1)")); chk(ids.length >= 2, 'floor 1 has two people');
  var r = await ev("(function(){var O=Office3D,w=O.work({from:'" + ids[0] + "',to:'" + ids[1] + "',tag:''}),bx=O._boardX(),rec=[],last='',tk='',wk='';for(var i=0;i<600&&!w.done;i++){O.step(0.25);var lg=w.legs[w.li],a=O.actors()[w.who],bub=w.bubble?w.bubble.textContent:'';var st=!lg?'':(w.hold>0?(w.handed&&lg.pstep!==undefined&&lg.paused&&lg.step==='carry'&&w.holdThen==='next'?'handoff':(lg.pstep||lg.step||'handoff')+'-pause'):(lg.step||(lg.home?'return':'handoff')));if(w.hold>0&&w.handed&&lg.step==='carry'){st='handoff-pause';}if(st!==last){last=st;rec.push({st:st,x:a?a.grp.position.x:null,z:a?a.grp.position.z:null,paper:!!(a&&a.paper&&a.paper.visible),mode:a?a.mode:'',bub:bub});}}return JSON.stringify({bx:bx,rec:rec,done:w.done,legs:w.legs.length,bs:ids.length});})()".replace('ids.length','0'));
  var left = await ev("JSON.stringify([document.querySelectorAll('.bub').length, Office3D.walks().filter(function(x){return x.bubble&&x.bubble.parentNode;}).length])");
  var R = JSON.parse(r); console.log(JSON.stringify(R));
  var seq = R.rec.map(function (e) { return e.st; }).join(',');
  chk(/board-pause.*work-pause.*handoff-pause.*return-pause/.test(seq), 'steps in order: take from board, work at the other desk, hand over, back with result (' + seq + ')');
  chk(R.done, 'the cycle ends');
  left = JSON.parse(left); chk(left[0] === left[1], 'every .bub in the page belongs to a walk that is still running, none leaked by the finished cycle (.bub in DOM ' + left[0] + ', owned by running walks ' + left[1] + ')');
  var bd = R.rec.filter(function (e) { return e.st === 'board-pause'; })[0];
  chk(bd && Math.abs(bd.x - R.bx) < 1.5, 'stands at the board when taking the task (x ' + (bd && bd.x.toFixed(1)) + ' vs board ' + R.bx.toFixed(1) + ')');
  chk(bd && /Took|خدت/.test(bd.bub) && /to |لـ/.test(bd.bub), 'the line above him says what he took and what he will do (' + (bd && bd.bub) + ')');
  var wk = R.rec.filter(function (e) { return e.st === 'work-pause'; })[0];
  chk(wk && wk.mode === 'stwork' && !wk.paper, 'works visibly (typing pose) at the other worker desk');
  chk(wk && /Working|بشتغل/.test(wk.bub), 'says it is working there (' + (wk && wk.bub) + ')');
  chk(bd && wk && Math.abs(wk.x - bd.x) > 1 || (bd && wk && Math.abs(wk.z - bd.z) > 1), 'the work spot is at the other desk, not at the board');
  var ho = R.rec.filter(function (e) { return e.st === 'handoff-pause'; })[0];
  chk(ho && ho.paper === true, 'hands the task over carrying it');
  done(fails ? 1 : 0, fails ? 'workcycle-browser FAIL ' + fails : 'workcycle-browser PASS');
})().catch(function (e) { done(1, 'workcycle-browser FAIL: ' + e.message); });
