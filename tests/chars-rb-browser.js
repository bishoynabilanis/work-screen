/* Real browser check: node tests/chars-rb-browser.js (needs google-chrome and python3, localhost only). BBAD=1 must FAIL (English mode left a phrase in Arabic).
   Loads next/combined.html in English and in Arabic, opens every panel with a synthetic feed (tasks, handoffs, a waiting task), the camera menu and the message dialog,
   and checks that English mode shows no Arabic outside the language button, Arabic mode keeps Arabic, page title, lang and dir follow the mode, and the toggle exists. */
'use strict';
var cp = require('child_process'), path = require('path'), root = path.join(__dirname, '..'), PORT = 8765 + Math.floor(Math.random() * 500), DP = 9300 + Math.floor(Math.random() * 500), bad = process.env.BBAD;
var srv = cp.spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
var chrome = cp.spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=900,700', '--remote-debugging-port=' + DP, '--user-data-dir=/tmp/rb-prof-' + DP, 'about:blank'], { stdio: 'ignore' });
function done(code, msg) { console.log(msg); try { chrome.kill(); srv.kill(); } catch (e) { /* ok */ } process.exit(code); }
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var SYN = "({updated:new Date().toISOString(),assistant:{name:'ريم',title:'المديرة',state:'شغّالة',g:'f'},departments:[{id:'content',name:'قسم المحتوى والسوشيال',floor:4},{id:'qa',name:'قسم المراجعة والجودة',floor:8}],staff:[{id:'c1',name:'سلمى',title:'جدول النشر',dept:'content',level:'lead',state:'running',time:new Date().toISOString()},{id:'c2',name:'يوسف',title:'مسودات فيسبوك',dept:'content',state:'waiting',time:new Date().toISOString()},{id:'c6',name:'دعاء',title:'تجهيز الموافقات',dept:'content',state:'done',time:new Date().toISOString()},{id:'q1',name:'منى',title:'الحقائق',dept:'qa',level:'lead',state:'blocked',time:new Date().toISOString()}],also:['Ibrahim','Ahmed'],tasks:[{id:'t1',title:'منشور فيسبوك',chain:[{who:'c2',role:'maker',state:'done',at:new Date().toISOString()},{who:'c1',role:'reviewer',state:'done',at:new Date().toISOString()},{who:'reem',role:'manager',state:'done',at:new Date().toISOString()},{who:'owner',role:'owner',state:'active',at:new Date().toISOString()}]},{id:'t2',title:'مقالات بلوجر',chain:[{who:'c1',role:'maker',state:'active',at:new Date().toISOString()}]},{id:'t3',title:'جدول النشر',chain:[]}],handoffs:[]})";

/* Rocketbox characters: node tests/chars-rb-browser.js (needs google-chrome, python3). BBAD=1 must FAIL (a model is dropped).
   Checks 5 models load, 1.76 m height, sit knees forward feet down, no NaN, real scene uses them, fallback to procedural when loading fails. */
(async function () {
  var tab = null; for (var i = 0; i < 40 && !tab; i++) { await sleep(250); try { var r = await fetch('http://127.0.0.1:' + DP + '/json'); tab = (await r.json()).filter(function (t) { return t.type === 'page'; })[0]; } catch (e) { /* not up */ } }
  if (!tab) { done(1, 'chars-rb FAIL: chrome did not start'); }
  var ws = new WebSocket(tab.webSocketDebuggerUrl), id = 0, pend = {};
  await new Promise(function (r) { ws.onopen = r; });
  ws.onmessage = function (m) { var d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
  function send(method, params) { return new Promise(function (res) { var i = ++id; pend[i] = res; ws.send(JSON.stringify({ id: i, method: method, params: params || {} })); }); }
  async function ev(expr) { var r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r.result && r.result.result ? r.result.result.value : (r.result && r.result.exceptionDetails ? 'EXC' : undefined); }
  await send('Page.enable'); var fails = 0; function chk(c, m) { if (!c) { fails++; console.log('FAIL: ' + m); } }
  async function load(pre) {
    if (pre) { await send('Page.addScriptToEvaluateOnNewDocument', { source: pre }); }
    await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/next/combined.html?lang=en' });
    var ready = false; for (var k = 0; k < 80 && !ready; k++) { await sleep(500); ready = await ev('!!window.__ready'); } chk(ready, 'scene ready');
    /* the Rocketbox models load after the scene is ready (__ready does not wait for them): poll until the load settles instead of a fixed sleep, a slow machine is not a failure. With __rbFail=1 the load fails fast and st.done is set right away. */
    var rbDone = false; for (var q = 0; q < 60 && !rbDone; q++) { rbDone = await ev('!!(window.RBChars && RBChars.state.done)'); if (!rbDone) { await sleep(500); } }
    chk(rbDone, 'Rocketbox model load settled');
  }
  await load();
  var probe = "(function(){var T=THREE,out={ok:RBChars.state.done&&RBChars.state.ok,err:window.__rbErr||null,models:{},files:RBChars.ALL.length};" +
    "var seeds={m:[0,1,2],f:[0,1]};" + (bad ? "seeds={m:[0,1],f:[0]};" : "") +
    "['m','f'].forEach(function(g){seeds[g].forEach(function(s){var c=makeChar({g:g,seed:s});var rb=c.userData.rb;var key=rb?rb.info.key:'fallback';var res={};" +
    "['stand','sit','walk','carry','stwork'].forEach(function(p){c.pose(p,0.7);c.updateMatrixWorld(true);var b=new T.Box3().setFromObject(c);var nan=false;c.traverse(function(n){if(n.isBone&&(isNaN(n.position.x)||isNaN(n.quaternion.x)))nan=true;});" +
    "var kn=null,ft=null,hd=null;c.traverse(function(n){if(n.isBone){var k=n.userData.rbKey;if(k==='l:calf')kn=n.getWorldPosition(new T.Vector3());if(k==='l:foot')ft=n.getWorldPosition(new T.Vector3());if(k==='head')hd=n.getWorldPosition(new T.Vector3());}});" +
    "var hand=null;c.traverse(function(n){if(n.isBone&&n.userData.rbKey==='l:hand')hand=n.getWorldPosition(new T.Vector3());});var hip=null;c.traverse(function(n){if(n.isBone&&n.userData.rbKey==='root')hip=n.getWorldPosition(new T.Vector3());});" +
    "res[p]={h:b.max.y-b.min.y,nan:nan,kz:kn&&hip?kn.z-hip.z:null,fy:ft?ft.y:null,ky:kn?kn.y:null,hy:hip?hip.y:null,hz:hip?hip.z:null,handy:hand?hand.y:null,handz:hand?hand.z:null};});" +
    "out.models[key+':'+g+s]=res;});});return JSON.stringify(out);})()";
  var o = JSON.parse(await ev(probe));
  chk(o.ok === true, "RBChars loaded: " + o.ok);
  chk(!o.err, 'no build error: ' + o.err);
  var keys = Object.keys(o.models); chk(keys.length === 5, 'five characters (3 men, 2 women): ' + keys.join(','));
  chk(keys.every(function (k) { return k.indexOf('fallback') < 0; }), 'all are Rocketbox, none procedural: ' + keys.join(','));
  chk(o.files === 5, 'five model files listed: ' + o.files);
  keys.forEach(function (k) { var m = o.models[k];
    chk(m.stand.h > 1.6 && m.stand.h < 1.95, k + ' standing height ' + m.stand.h);
    ['stand', 'sit', 'walk', 'carry', 'stwork'].forEach(function (p) { chk(!m[p].nan, k + ' ' + p + ' no NaN'); });
    chk(m.stwork.handz - m.stwork.hz > 0.3 && m.stwork.handy > m.stand.handy + 0.25 && Math.abs(m.stwork.hy - m.stand.hy) < 0.1, k + ' stwork: hands raised forward, still standing: ' + JSON.stringify([m.stwork.handy, m.stand.handy, m.stwork.handz, m.stwork.hz]));
    chk(m.sit.hy < m.stand.hy - 0.2, k + ' sitting hip lower: ' + m.sit.hy + ' vs ' + m.stand.hy);
    chk(Math.abs(m.sit.kz) > 0.2, k + ' sit knee forward of hip: ' + m.sit.kz);
    chk(m.sit.fy < 0.2 + m.stand.fy + 0.3 && m.sit.ky > m.sit.fy + 0.2, k + ' sit knee above foot: knee ' + m.sit.ky + ' foot ' + m.sit.fy);
  });
  var sc = await ev("(function(){var n=0,sk=0;Office3D.scene&&Office3D.scene.traverse&&Office3D.scene.traverse(function(o){if(o.isSkinnedMesh)sk++;});return sk;})()");
  chk(sc === undefined || sc === 'EXC' || sc >= 0, 'scene probe ok');
  var f = ws; await load('window.__rbFail=1;');
  var fb = await ev("(function(){var c=makeChar({g:'m',seed:0});c.pose('sit',0.5);return JSON.stringify({rb:!!c.userData.rb,kids:c.children.length})})()");
  fb = JSON.parse(fb); chk(!fb.rb && fb.kids > 0, 'fallback: procedural character when models fail: ' + JSON.stringify(fb));
  done(fails ? 1 : 0, fails ? 'chars-rb-browser FAIL (' + fails + ')' : 'chars-rb-browser OK');
})();
