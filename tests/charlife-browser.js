/* Real browser check: node tests/charlife-browser.js (needs google-chrome and python3, localhost only). CLB_BAD=1 must FAIL (the life call removed from the pose).
   Loads next/combined.html, takes a real Rocketbox person and checks the eyelid bones move at a forced blink (both eyes), the chest bone grows 1% at a forced breath peak,
   and both stay still when CharLife.on is false (the low tier). */
'use strict';
var fs0 = require('fs'), cp = require('child_process'), path = require('path'), root = path.join(__dirname, '..'), PORT = 8765 + Math.floor(Math.random() * 500), DP = 9300 + Math.floor(Math.random() * 500);
if (process.env.CLB_BAD === '1') { var tmp = '/tmp/clb-bad-' + process.pid; cp.execSync('rm -rf ' + tmp + ' && cp -r ' + root + ' ' + tmp); var f = tmp + '/next/chars-rb.js'; fs0.writeFileSync(f, fs0.readFileSync(f, 'utf8').replace('life(t || 0);', '')); root = tmp; }
var srv = cp.spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
var chrome = cp.spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=900,600', '--remote-debugging-port=' + DP, '--user-data-dir=/tmp/clf-prof-' + DP, 'about:blank'], { stdio: 'ignore' });
function done(code, msg) { console.log(msg); try { chrome.kill(); srv.kill(); } catch (e) { /* ok */ } process.exit(code); }
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
(async function () {
  var tab = null; for (var i = 0; i < 40 && !tab; i++) { await sleep(250); try { var r = await fetch('http://127.0.0.1:' + DP + '/json'); tab = (await r.json()).filter(function (t) { return t.type === 'page'; })[0]; } catch (e) { /* not up */ } }
  if (!tab) { done(1, 'charlife-browser FAIL: chrome did not start'); }
  var ws = new WebSocket(tab.webSocketDebuggerUrl), id = 0, pend = {};
  await new Promise(function (r) { ws.onopen = r; });
  ws.onmessage = function (m) { var d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
  function send(method, params) { return new Promise(function (res) { var i = ++id; pend[i] = res; ws.send(JSON.stringify({ id: i, method: method, params: params || {} })); }); }
  async function ev(expr) { var r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r.result && r.result.result ? r.result.result.value : undefined; }
  await send('Page.enable'); await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/next/combined.html' });
  var ready = false; for (var k = 0; k < 80 && !ready; k++) { await sleep(500); ready = await ev('!!window.__ready'); }
  var fails = 0; function chk(c, m) { if (!c) { fails++; console.log('FAIL: ' + m); } }
  chk(ready, 'the scene is ready'); if (!ready) { done(1, 'charlife-browser FAIL: not ready'); }
  var js = "(function(){try{var A=Office3D.actors(),ids=Object.keys(A).filter(function(k){return A[k].inst&&A[k].inst.userData.rb;});if(!ids.length){return JSON.stringify({err:'no rocketbox'});}var inst=A[ids[0]].inst,rb=inst.userData.rb;" +
        "var lids=[],chest=null;rb.scene.traverse(function(n){if(n.isBone){var k=n.name.replace(/[\\s_.]/g,'').toLowerCase();if(/eyeblinktop$/.test(k)){lids.push(n);}if(/^bip01spine2$/.test(k)){chest=n;}}});" +
    "var b0=CharLife.blink,r0=CharLife.breath,on0=CharLife.on;function snap(){return lids.map(function(n){return n.quaternion.toArray();}).concat([[chest.scale.x]]);}" +
    "function run(c,b,on){CharLife.on=on;CharLife.blink=function(){return on?c:0;};CharLife.breath=function(){return on?b:0;};inst.pose('sit',1.0);return snap();}" +
        "var rest=run(0,0,true),shut=run(1,0.01,true),off=run(1,0.01,false);CharLife.blink=b0;CharLife.breath=r0;CharLife.on=on0;" +
    "function dq(a,b){var m=0;for(var i=0;i<a.length;i++){for(var j=0;j<a[i].length;j++){m=Math.max(m,Math.abs(a[i][j]-b[i][j]));}}return m;}" +
    "return JSON.stringify({n:lids.length,chest:!!chest,l0:dq([rest[0]],[shut[0]]),l1:dq([rest[1]],[shut[1]]),ch:shut[lids.length][0],off:dq(rest,off)});}catch(e){return JSON.stringify({err:String(e&&e.stack||e)});}})()";
  var o = JSON.parse(await ev(js)); for (var tries = 0; tries < 30 && o.err === 'no rocketbox'; tries++) { await sleep(1000); o = JSON.parse(await ev(js)); } console.log('probe: ' + JSON.stringify(o));
  chk(!o.err, 'probe ran (' + (o.err || '') + ')');
  chk(o.n === 2 && o.chest, 'a Rocketbox person has two top-lid bones and a chest bone');
  chk(o.l0 > 0.3 && o.l1 > 0.3, 'both eyelid bones move at a forced blink');
  chk(Math.abs(o.ch - 1.01) < 1e-6, 'the chest bone is 1% larger at the breath peak');
  chk(o.off < 1e-9, 'with CharLife.on false the bones stay at rest');
  done(fails ? 1 : 0, fails ? 'charlife-browser FAIL ' + fails : 'charlife-browser PASS');
})().catch(function (e) { done(1, 'charlife-browser FAIL: ' + e.message); });
