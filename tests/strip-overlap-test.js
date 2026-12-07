/* Real browser check: node tests/strip-overlap-test.js (needs google-chrome and python3, localhost only).
   The status strip (.nx-also) must never overlap the floor list (#fl), the handoff chain (#chain)
   or the keep-awake box (#wkBox). Regressions covered: at 1280x720 the strip wrapped to two lines
   and climbed over the floor "1" button; with the strip moved aside it then reached the active
   handoff chain and covered the "Owner" pill (1280x720, 800x600, 844x390 landscape).
   The demo starts a 5-step handoff chain ~1.5s in, so chain-active and chain-idle are both tested
   (idle by hiding #chain). Viewport metrics are always pinned: --window-size does not control the
   headless viewport (real viewport was 1280x577). */
'use strict';
var cp = require('child_process'), path = require('path'), root = path.join(__dirname, '..'), PORT = 8900 + Math.floor(Math.random() * 400), DP = 9400 + Math.floor(Math.random() * 400);
var srv = cp.spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
var chrome = cp.spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,720', '--remote-debugging-port=' + DP, '--user-data-dir=/tmp/so-prof-' + DP, 'about:blank'], { stdio: 'ignore' });
function done(code, msg) { console.log(msg); try { chrome.kill(); srv.kill(); } catch (e) { /* ok */ } process.exit(code); }
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
(async function () {
  var tab = null; for (var i = 0; i < 40 && !tab; i++) { await sleep(250); try { var r = await fetch('http://127.0.0.1:' + DP + '/json'); tab = (await r.json()).filter(function (t) { return t.type === 'page'; })[0]; } catch (e) { /* not up */ } }
  if (!tab) { done(1, 'strip-overlap FAIL: chrome did not start'); }
  var ws = new WebSocket(tab.webSocketDebuggerUrl), id = 0, pend = {};
  await new Promise(function (r) { ws.onopen = r; });
  ws.onmessage = function (m) { var d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
  function send(method, params) { return new Promise(function (res) { var i = ++id; pend[i] = res; ws.send(JSON.stringify({ id: i, method: method, params: params || {} })); }); }
  async function ev(expr) { var r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r.result && r.result.result ? r.result.result.value : undefined; }
  await send('Page.enable');
  var GA = !process.argv[2] || process.argv[2] === 'a', GB = !process.argv[2] || process.argv[2] === 'b';
  var fails = 0; function chk(c, m) { if (!c) { fails++; console.log('FAIL: ' + m); } else { console.log('PASS ' + m); } }
  var MEASURE = '(function(){function R(e){if(!e||e.hidden)return null;var r=e.getBoundingClientRect();return {l:r.left,t:r.top,r:r.right,b:r.bottom};}function OV(a,b){return !!(a&&b)&&!(a.r<=b.l+1||a.l>=b.r-1||a.b<=b.t+1||a.t>=b.b-1);}'
    + 'var s=R(document.querySelector(".nx-also"));if(!s)return null;'
    + 'var f=R(document.getElementById("fl")),c=R(document.getElementById("chain")),w=R(document.getElementById("wkBox")),cr=R(document.querySelector(".foot"));'
    + 'return JSON.stringify({s:s,fl:f,chain:c,wk:w,credit:cr,ovFl:OV(s,f),ovChain:OV(s,c),ovWk:OV(s,w),ovCredit:OV(s,cr),vw:innerWidth,vh:innerHeight});})()';
  async function measure() { return JSON.parse((await ev(MEASURE)) || 'null'); }
  function fmt(m) { return m ? ('strip[' + Math.round(m.s.l) + ',' + Math.round(m.s.t) + ' ' + Math.round(m.s.r) + 'x' + Math.round(m.s.b) + '] chain[' + (m.chain ? Math.round(m.chain.l) + ',' + Math.round(m.chain.t) : 'hidden') + '] wk.r=' + (m.wk ? Math.round(m.wk.r) : '-') + ' fl.b=' + (m.fl ? Math.round(m.fl.b) : '-')) : 'null'; }
  async function load(q, w, h) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 700 });
    await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/next/combined.html' + q });
    /* wait for the strip AND the demo handoff chain */
    var ready = false; for (var k = 0; k < 100 && !ready; k++) { await sleep(350); ready = await ev('!!(document.querySelector(".nx-also")&&document.querySelector(".nx-also").textContent.trim()&&!document.getElementById("chain").hidden&&document.getElementById("chain").textContent.trim())'); }
    if (!ready) { return null; }
    /* The bug needs a full 9-floor list; the demo feed is shorter, so pad #fl to 9 rows (deterministic layout stand-in for the live feed). */
    await ev('(function(){var f=document.getElementById("fl");while(f.children.length<9){f.appendChild(f.lastElementChild.cloneNode(true));}return f.children.length;})()');
    await sleep(250);
    return measure();
  }
  function noOv(m, label) { chk(m && !m.ovFl && !m.ovChain && !m.ovWk && !m.ovCredit, label + ': strip touches nothing (' + fmt(m) + ')'); }

  if (GA) {
  /* 1. 1280x720 AR, chain active */
  var ar = await load('?demo=1&lang=ar', 1280, 720);
  noOv(ar, '1280x720 AR chain-active');
  chk(ar && Math.abs(ar.s.l - 264) < 2 && Math.abs(ar.s.b - (ar.vh - 70)) < 2, '1280x720 AR chain-active: strip above the chain (left ' + (ar && Math.round(ar.s.l)) + ', bottom gap ' + (ar && Math.round(ar.vh - ar.s.b)) + ')');
  /* 2. 1280x720 EN, chain active: one line */
  var en = await load('?demo=1&lang=en', 1280, 720);
  noOv(en, '1280x720 EN chain-active');
  chk(en && (en.s.b - en.s.t) <= 26, '1280x720 EN chain-active: one line (height ' + (en && Math.round(en.s.b - en.s.t)) + ')');
  /* 3. worst-case long text, chain active */
  await ev('(function(){var s=document.querySelector(".nx-also");s.textContent="6 working \u00b7 0 waiting \u00b7 11 done \u00b7 32 idle \u00b7 Also working: Yasser, Salwa, Karim, Nader, Duaa, Laila";return 1;})()');
  await sleep(200);
  var lng = await measure();
  noOv(lng, '1280x720 EN worst-case long text chain-active');
  /* 4. chain idle (hidden): strip back to the corner, still clear */
  await ev('(function(){var c=document.getElementById("chain");c.hidden=true;c.remove();return 1;})()'); /* remove(): the demo chain loop cannot re-show a detached node */
  await sleep(200);
  var idle = await measure();
  noOv(idle, '1280x720 EN chain-idle');
  chk(idle && Math.abs(idle.s.l - 124) < 2 && Math.abs(idle.s.b - (idle.vh - 8)) < 2, '1280x720 EN chain-idle: corner spot (left ' + (idle && Math.round(idle.s.l)) + ', bottom gap ' + (idle && Math.round(idle.vh - idle.s.b)) + ')');
  }
  if (GB) {
  /* 5. 800x600 EN, chain active */
  var s600 = await load('?demo=1&lang=en', 800, 600);
  noOv(s600, '800x600 EN chain-active');
  /* 6. 844x390 landscape, chain active + idle */
  var land = await load('?demo=1&lang=en', 844, 390);
  noOv(land, '844x390 landscape chain-active');
  await ev('(function(){var c=document.getElementById("chain");c.hidden=true;c.remove();return 1;})()'); /* remove(): the demo chain loop cannot re-show a detached node */
  await sleep(200);
  var landIdle = await measure();
  noOv(landIdle, '844x390 landscape chain-idle');
  /* 7. 390x844 phone portrait */
  var mob = await load('?demo=1&lang=ar', 390, 844);
  noOv(mob, '390x844 phone');
  /* 8. 1920x993 tall desktop: placement kept; since TV mode (width >= 1600) the docked column starts at the 5% safe margin (96px) instead of 8px */
  var tall = await load('?demo=1&lang=en', 1920, 993);
  noOv(tall, '1920x993 tall desktop');
  chk(tall && tall.s.l >= 1920 * 0.05 - 1 && tall.s.l < 1920 * 0.05 + 4, '1920x993 tall desktop: strip stays in its docked column, now at the TV 5% safe margin (left ' + (tall && Math.round(tall.s.l)) + ', was 8 before TV mode)');
  }
  done(fails ? 1 : 0, fails ? 'strip-overlap FAIL ' + fails : 'strip-overlap PASS');
})().catch(function (e) { done(1, 'strip-overlap FAIL: ' + e.message); });
