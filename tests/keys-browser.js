/* Real browser check of the keyboard shortcuts: node tests/keys-browser.js   (KEYS_BAD=1..8 must FAIL; needs google-chrome and python3, localhost only).
   Real key events go through Chrome (Input.dispatchKeyEvent); a few synthetic KeyboardEvents cover held keys and typing targets.
   Up/Down floors, Left/Right camera views (wraps), F, L, Esc, no action while typing / in the say dialog / with Ctrl / held key, floor aria-labels EN and AR, visible focus ring.
   BAD: 1 Up and Down swapped  2 typing guard removed  3 Ctrl guard removed  4 Esc does not close a panel  5 held-key guard removed  6 say-dialog guard removed
        7 floor aria-labels not set  8 focus ring removed from ui.css */
'use strict';
var cp = require('child_process'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), B = process.env.KEYS_BAD, PORT = 8800 + Math.floor(Math.random() * 400), DP = 9700 + Math.floor(Math.random() * 400);
var srv = cp.spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
var chrome = cp.spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=900,600', '--remote-debugging-port=' + DP, '--user-data-dir=/tmp/keys-prof-' + DP, 'about:blank'], { stdio: 'ignore' });
function done(code, msg) { console.log(msg); try { chrome.kill(); srv.kill(); } catch (e) { /* ok */ } process.exit(code); }
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
function rep(s, a, b) { if (s.indexOf(a) < 0) { throw new Error('bad-mode anchor missing: ' + a); } return s.replace(a, b); }
var MUT = {};
(function () {
  var k = fs.readFileSync(path.join(root, 'next/keys.js'), 'utf8'), c = fs.readFileSync(path.join(root, 'next/ui.css'), 'utf8');
  if (B === '1') { k = rep(k, "cur + (k === 'ArrowUp' ? -1 : 1)", "cur + (k === 'ArrowUp' ? 1 : -1)"); }
  if (B === '2') { k = rep(k, "if (sayOpen || typing(e.target)) { return ''; }", "if (sayOpen) { return ''; }"); }
  if (B === '3') { k = rep(k, 'e.ctrlKey || e.metaKey || e.altKey || ', ''); }
  if (B === '4') { k = rep(k, "return click(open) ? 'close-panel' : '';", "return '';"); }
  if (B === '5') { k = rep(k, ' || e.repeat', ''); }
  if (B === '6') { k = rep(k, "if (sayOpen || typing(e.target)) { return ''; }", "if (typing(e.target)) { return ''; }"); }
  if (B === '7') { k = rep(k, "b.setAttribute('aria-label', tr('الدور ' + b.getAttribute('data-n')));", ''); }
  if (B === '8') { c = rep(c, '#fl button:focus-visible { outline: 3px solid #0e7490;', '#nx-none:focus-visible { outline: 3px solid #0e7490;'); }
  MUT.keys = k; MUT.css = c;
})();
(async function () {
  var tab = null; for (var i = 0; i < 40 && !tab; i++) { await sleep(250); try { var r = await fetch('http://127.0.0.1:' + DP + '/json'); tab = (await r.json()).filter(function (t) { return t.type === 'page'; })[0]; } catch (e) { /* not up */ } }
  if (!tab) { done(1, 'keys-browser FAIL: chrome did not start'); }
  var ws = new WebSocket(tab.webSocketDebuggerUrl), id = 0, pend = {};
  await new Promise(function (r) { ws.onopen = r; });
  function send(method, params) { return new Promise(function (res) { var i = ++id; pend[i] = res; ws.send(JSON.stringify({ id: i, method: method, params: params || {} })); }); }
  ws.onmessage = function (m) {
    var d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; return; }
    if (d.method === 'Fetch.requestPaused') {
      var u = d.params.request.url, body = /next\/keys\.js/.test(u) ? MUT.keys : (/next\/ui\.css/.test(u) ? MUT.css : null);
      if (body == null) { send('Fetch.continueRequest', { requestId: d.params.requestId }); return; }
      send('Fetch.fulfillRequest', { requestId: d.params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: /\.css/.test(u) ? 'text/css' : 'application/javascript' }], body: Buffer.from(body).toString('base64') });
    }
  };
  async function ev(expr) { var r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r.result && r.result.result ? r.result.result.value : undefined; }
  await send('Page.enable'); await send('Fetch.enable', { patterns: [{ urlPattern: '*next/keys.js*' }, { urlPattern: '*next/ui.css*' }] });
  var fails = 0; function chk(c, m) { if (!c) { fails++; console.log('FAIL: ' + m); } else { console.log('PASS ' + m); } }
  async function load(q) {
    await send('Emulation.setDeviceMetricsOverride', { width: 900, height: 600, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/next/combined.html' + q });
    var ready = false; for (var k = 0; k < 90 && !ready; k++) { await sleep(500); ready = await ev('!!window.__ready&&document.querySelectorAll("#fl button[data-n]").length>3&&!!document.querySelector(".nx-pill")'); }
    if (!ready) { return false; } await sleep(800); return true;
  }
  var KEYS = { ArrowUp: [38, 'ArrowUp'], ArrowDown: [40, 'ArrowDown'], ArrowLeft: [37, 'ArrowLeft'], ArrowRight: [39, 'ArrowRight'], Escape: [27, 'Escape'], Tab: [9, 'Tab'], f: [70, 'KeyF'], l: [76, 'KeyL'] };
  async function press(key, mods) {
    var v = KEYS[key], txt = key.length === 1 ? key : undefined;
    await send('Input.dispatchKeyEvent', { type: txt ? 'keyDown' : 'rawKeyDown', key: key, code: v[1], windowsVirtualKeyCode: v[0], text: txt, modifiers: mods || 0 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: key, code: v[1], windowsVirtualKeyCode: v[0], modifiers: mods || 0 }); await sleep(250);
  }
  var floor = function () { return ev('(document.querySelector("#fl button.on")||{dataset:{}}).dataset.n||""'); };
  var ok = await load('?hour=12&q=off&lang=en');
  chk(ok, 'page loaded with the floor list and the panel pills');
  if (!ok) { done(1, 'keys-browser FAIL: not loaded'); }
  await ev('document.querySelector("#fl button[data-n=\\"4\\"]").click()'); await sleep(600);
  chk(await floor() === '4', 'start on floor 4');
  await press('ArrowUp'); chk(await floor() === '5', 'Up: floor 5 (the list reads 9 at the top), got ' + await floor());
  await press('ArrowDown'); await press('ArrowDown'); chk(await floor() === '3', 'Down twice from 5: floor 3, got ' + await floor());
  /* camera views: spy on Office3D.preset */
  await ev('window.__pre=[];var o=Office3D.preset;Office3D.preset=function(n){__pre.push(n);return o.apply(this,arguments);};1');
  await press('ArrowRight'); await press('ArrowRight'); await press('ArrowLeft'); await press('ArrowLeft');
  var pre = JSON.parse(await ev('JSON.stringify(__pre)')), last = await ev('[].slice.call(document.querySelectorAll("#vwL button[data-v]")).pop().dataset.v');
  chk(pre.length === 4 && pre[0] === 'building' && pre[1] === 'work' && pre[2] === 'building' && pre[3] === last, 'Right, Right, Left, Left: building, work, building, then Left wraps to the last view (' + last + '): ' + pre.join('>'));
  /* F and L click their buttons (spied, so the page is not reloaded) */
  await ev('window.__f=0;window.__l=0;var f=document.getElementById("vwFS");f.hidden=false;f.onclick=function(){__f++};var l=document.getElementById("lgT");l.onclick=function(){__l++};1');
  await press('f'); await press('l'); chk(await ev('__f') === 1 && await ev('__l') === 1, 'F clicks full screen once and L clicks the language button once');
  /* Esc closes the open panel, then the Camera list */
  await ev('document.querySelector(".nx-pill").click()'); await sleep(300);
  chk(await ev('document.querySelector(".nx-pill").getAttribute("aria-pressed")') === 'true' && await ev('!document.querySelector(".nx-sheet").hidden'), 'a panel is open');
  await press('Escape'); chk(await ev('document.querySelector(".nx-pill").getAttribute("aria-pressed")') === 'false' && await ev('document.querySelector(".nx-sheet").hidden'), 'Esc closes the panel');
  await ev('document.getElementById("vwT").click()'); await press('Escape'); chk(await ev('document.getElementById("vwL").hidden'), 'Esc closes the Camera list');
  /* guards */
  var f0 = await floor();
  await press('ArrowDown', 2); chk(await floor() === f0, 'Ctrl + Down does nothing');
  await ev('document.body.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowDown",repeat:true,bubbles:true}))'); await sleep(250); chk(await floor() === f0, 'a held key (repeat) does nothing');
  await ev('(function(){var i=document.createElement("input");i.id="tmpIn";document.body.appendChild(i);i.focus();return 1})()');
  await press('ArrowDown'); chk(await floor() === f0, 'Down while a text field has focus does nothing');
  await ev('document.getElementById("tmpIn").remove();document.activeElement&&document.activeElement.blur();document.getElementById("sayD").hidden=false;document.getElementById("sayT").focus();1');
  await press('ArrowDown'); await press('f'); chk(await floor() === f0 && await ev('__f') === 1, 'with the say dialog open and its box focused, Down and F do nothing');
  await ev('document.getElementById("sayT").blur();1'); await press('ArrowDown'); await press('f'); chk(await floor() === f0 && await ev('__f') === 1, 'with the say dialog open and focus elsewhere, Down and F still do nothing');
  await ev('document.getElementById("sayT").focus();1');
  await press('Escape'); chk(await ev('document.getElementById("sayD").hidden'), 'Esc closes the say dialog even from its text box');
  await ev('document.getElementById("sayD").hidden=true;1');
  /* a11y: labels and ring */
  var lab = await ev('document.querySelector("#fl button[data-n=\\"4\\"]").getAttribute("aria-label")');
  chk(lab === 'Floor 4', 'EN: floor button aria-label from lang.js is "Floor 4" (' + lab + ')');
  await ev('document.activeElement&&document.activeElement.blur();1'); await press('Tab');
  var ring = JSON.parse(await ev('(function(){var a=document.activeElement,cs=a?getComputedStyle(a):null;return JSON.stringify({tag:a&&a.tagName,id:a&&a.id,st:cs&&cs.outlineStyle,w:cs&&cs.outlineWidth,fv:a&&a.matches(":focus-visible")})})()'));
  /* walk Tab until a #fl, #vw or #bar button is focused (the Org pill has its own ring) */
  var tries = 0; while (!(await ev('!!document.activeElement.closest("#fl,#vw")')) && tries++ < 40) { await press('Tab'); }
  ring = JSON.parse(await ev('(function(){var a=document.activeElement,cs=getComputedStyle(a);return JSON.stringify({id:a.id||a.textContent.slice(0,8),st:cs.outlineStyle,w:cs.outlineWidth,fv:a.matches(":focus-visible")})})()'));
  chk(ring.fv && ring.st === 'solid' && ring.w === '3px', 'Tab shows a 3px focus ring on the floor / camera buttons (' + JSON.stringify(ring) + ')');
  var okAr = await load('?hour=12&q=off&lang=ar'); var labAr = await ev('document.querySelector("#fl button[data-n=\\"4\\"]").getAttribute("aria-label")');
  chk(okAr && labAr === 'الدور 4', 'AR: floor button aria-label is "الدور 4" (' + labAr + ')');
  done(fails ? 1 : 0, fails ? 'keys-browser FAIL ' + fails : 'keys-browser PASS');
})().catch(function (e) { done(1, 'keys-browser FAIL: ' + e.message); });
