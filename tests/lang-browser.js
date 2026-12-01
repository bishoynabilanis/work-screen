/* Real browser check: node tests/lang-browser.js (needs google-chrome and python3, localhost only). BBAD=1 must FAIL (English mode left a phrase in Arabic).
   Loads next/combined.html in English and in Arabic, opens every panel with a synthetic feed (tasks, handoffs, a waiting task), the camera menu and the message dialog,
   and checks that English mode shows no Arabic outside the language button, Arabic mode keeps Arabic, page title, lang and dir follow the mode, and the toggle exists. */
'use strict';
var cp = require('child_process'), path = require('path'), root = path.join(__dirname, '..'), PORT = 8765 + Math.floor(Math.random() * 500), DP = 9300 + Math.floor(Math.random() * 500), bad = process.env.BBAD;
var srv = cp.spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
var chrome = cp.spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=900,700', '--remote-debugging-port=' + DP, '--user-data-dir=/tmp/lg-prof-' + DP, 'about:blank'], { stdio: 'ignore' });
function done(code, msg) { console.log(msg); try { chrome.kill(); srv.kill(); } catch (e) { /* ok */ } process.exit(code); }
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var SYN = "({updated:new Date().toISOString(),assistant:{name:'ريم',title:'المديرة',state:'شغّالة',g:'f'},departments:[{id:'content',name:'قسم المحتوى والسوشيال',floor:4},{id:'qa',name:'قسم المراجعة والجودة',floor:8}],staff:[{id:'c1',name:'سلمى',title:'جدول النشر',dept:'content',level:'lead',state:'running',time:new Date().toISOString()},{id:'c2',name:'يوسف',title:'مسودات فيسبوك',dept:'content',state:'waiting',time:new Date().toISOString()},{id:'c6',name:'دعاء',title:'تجهيز الموافقات',dept:'content',state:'done',time:new Date().toISOString()},{id:'q1',name:'منى',title:'الحقائق',dept:'qa',level:'lead',state:'blocked',time:new Date().toISOString()}],also:['Ibrahim','Ahmed'],tasks:[{id:'t1',title:'منشور فيسبوك',chain:[{who:'c2',role:'maker',state:'done',at:new Date().toISOString()},{who:'c1',role:'reviewer',state:'done',at:new Date().toISOString()},{who:'reem',role:'manager',state:'done',at:new Date().toISOString()},{who:'owner',role:'owner',state:'active',at:new Date().toISOString()}]},{id:'t2',title:'مسودات فيسبوك',chain:[{who:'c1',role:'maker',state:'active',at:new Date().toISOString()}]},{id:'t3',title:'جدول النشر',chain:[]}],handoffs:[]})";
(async function () {
  var tab = null; for (var i = 0; i < 40 && !tab; i++) { await sleep(250); try { var r = await fetch('http://127.0.0.1:' + DP + '/json'); tab = (await r.json()).filter(function (t) { return t.type === 'page'; })[0]; } catch (e) { /* not up */ } }
  if (!tab) { done(1, 'lang-browser FAIL: chrome did not start'); }
  var ws = new WebSocket(tab.webSocketDebuggerUrl), id = 0, pend = {};
  await new Promise(function (r) { ws.onopen = r; });
  ws.onmessage = function (m) { var d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
  function send(method, params) { return new Promise(function (res) { var i = ++id; pend[i] = res; ws.send(JSON.stringify({ id: i, method: method, params: params || {} })); }); }
  async function ev(expr) { var r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r.result && r.result.result ? r.result.result.value : undefined; }
  await send('Page.enable'); var fails = 0; function chk(c, m) { if (!c) { fails++; console.log('FAIL: ' + m); } }
  async function load(lang) {
    await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/next/combined.html?lang=' + lang });
    var ready = false; for (var k = 0; k < 80 && !ready; k++) { await sleep(500); ready = await ev('!!window.__ready'); } chk(ready, lang + ': scene ready');
    await ev("(function(){var h=document.createElement('div');h.id='lgSyn';document.body.appendChild(h);window.__u=NextUI.mount(h,{feed:" + SYN + "});['org','chat','log','meet','wait'].forEach(function(k){window.__u.open(k);});window.__u.open('chat');return 1;})()");
    await sleep(800);
  }
  var dump = "(function(){var out=[];function walk(n){if(n.nodeType===3){if(/[\\u0600-\\u06FF]/.test(n.nodeValue)){var p=n.parentNode;while(p&&!(p.hasAttribute&&p.hasAttribute('data-nolang'))){p=p.parentNode;}if(!p){out.push(n.nodeValue.slice(0,40));}}return;}if(n.nodeType!==1||/^(SCRIPT|STYLE)$/.test(n.nodeName)){return;}['aria-label','title','placeholder'].forEach(function(a){var v=n.getAttribute(a);if(v&&/[\\u0600-\\u06FF]/.test(v)&&!n.hasAttribute('data-nolang')){out.push('@'+a+':'+v.slice(0,40));}});for(var c=n.firstChild;c;c=c.nextSibling){walk(c);}}walk(document.documentElement);return JSON.stringify({left:out,title:document.title,lang:document.documentElement.lang,dir:document.documentElement.dir,toggle:(document.getElementById('lgT')||{}).textContent});})()";
  async function panels() {
    var all = { left: [] }, keys = ['org', 'chat', 'log', 'meet', 'wait'], res;
    for (var j = 0; j < keys.length; j++) { await ev("window.__u.open('" + keys[j] + "')"); await sleep(300); res = JSON.parse(await ev(dump)); all.left = all.left.concat(res.left); all.res = res; }
    await ev("document.getElementById('vwT').click();document.getElementById('sayD').hidden=false;"); await sleep(300); res = JSON.parse(await ev(dump)); all.left = all.left.concat(res.left); all.res = res; return all;
  }
  await load('en'); var en = await panels(); if (bad === '1') { en.left.push('simulated leftover'); }
  var uniq = en.left.filter(function (x, i, a) { return a.indexOf(x) === i; });
  chk(!uniq.length, 'English mode shows no Arabic: ' + JSON.stringify(uniq.slice(0, 10)));
  chk(en.res.lang === 'en' && en.res.dir === 'ltr' && /Work Office/.test(en.res.title) && en.res.toggle === 'عربي', 'English: html lang/dir, title and toggle (' + en.res.lang + ',' + en.res.dir + ',' + en.res.title + ',' + en.res.toggle + ')');
  await ev("window.__u.open('org')"); var txt = await ev("document.getElementById('lgSyn').innerText"); chk(/Salma/.test(txt) && /Publishing schedule/.test(txt), 'English panels show English names and titles: ' + txt.slice(0, 120).replace(/\n/g, ' | '));
  await load('ar'); var ar = await panels();
  chk(ar.res.lang === 'ar' && ar.res.dir === 'rtl' && /مكتب الشغل/.test(ar.res.title) && ar.res.toggle === 'English', 'Arabic: html lang/dir, title and toggle (' + ar.res.lang + ',' + ar.res.dir + ',' + ar.res.title + ',' + ar.res.toggle + ')');
  await ev("window.__u.open('org')"); var at = await ev("document.getElementById('lgSyn').innerText"); chk(/سلمى/.test(at) && !/Salma/.test(at), 'Arabic mode shows Arabic names only: ' + at.slice(0, 200).replace(/\n/g, ' | '));
  var nm = await ev("NextEn.name('c1','سلمى')+'|'+NextEn.floor(4)"); chk(nm === 'سلمى|الدور 4', 'scene labels are Arabic in Arabic mode: ' + nm);
  done(fails ? 1 : 0, fails ? 'lang-browser FAIL ' + fails : 'lang-browser PASS');
})().catch(function (e) { done(1, 'lang-browser FAIL: ' + e.message); });
