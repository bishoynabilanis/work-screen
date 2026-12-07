/* node tests/manifest-browser.js: real Chrome loads next/index.html, reads the manifest link and fetches the manifest and every icon (all 200). */
'use strict';
var cp = require('child_process'), path = require('path'), root = path.join(__dirname, '..'), PORT = 9500 + Math.floor(Math.random() * 300), DP = 9800 + Math.floor(Math.random() * 300);
var srv = cp.spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
var chrome = cp.spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--remote-debugging-port=' + DP, '--user-data-dir=/tmp/man-prof-' + DP, 'about:blank'], { stdio: 'ignore' });
function done(c, m) { console.log(m); try { chrome.kill(); srv.kill(); } catch (e) { /* ok */ } process.exit(c); }
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
(async function () {
  var tab = null; for (var i = 0; i < 40 && !tab; i++) { await sleep(250); try { tab = (await (await fetch('http://127.0.0.1:' + DP + '/json')).json()).filter(function (t) { return t.type === 'page'; })[0]; } catch (e) { /* */ } }
  var ws = new WebSocket(tab.webSocketDebuggerUrl), id = 0, pend = {};
  await new Promise(function (r) { ws.onopen = r; });
  ws.onmessage = function (m) { var d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
  function send(method, params) { return new Promise(function (res) { var i = ++id; pend[i] = res; ws.send(JSON.stringify({ id: i, method: method, params: params || {} })); }); }
  await send('Page.enable'); await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/next/' + (process.env.PAGE || 'index.html') }); await sleep(3000);
  var r = await send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression: '(async function(){var l=document.querySelector("link[rel=manifest]");if(!l)return {err:"no link"};var u=l.href,o={manifest:u,res:[]};var a=await fetch(u);o.res.push([a.status,u]);var j=await a.json();for(var k=0;k<j.icons.length;k++){var iu=new URL(j.icons[k].src,u).href;var x=await fetch(iu);o.res.push([x.status,iu,x.headers.get("content-type")]);}o.apple=document.querySelector("link[rel=apple-touch-icon]")&&(await fetch(document.querySelector("link[rel=apple-touch-icon]").href)).status;o.theme=!!document.querySelector("meta[name=theme-color]");return o;})()' });
  var v = r.result.result.value; console.log(JSON.stringify(v));
  var ok = v && v.res && v.res.length >= 4 && v.res.every(function (x) { return x[0] === 200; }) && v.apple === 200 && v.theme;
  done(ok ? 0 : 1, ok ? 'manifest-browser PASS' : 'manifest-browser FAIL');
})().catch(function (e) { done(1, 'manifest-browser FAIL ' + e.message); });
