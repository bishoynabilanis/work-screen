/* Wake lock button logic. Run: node tests/next-wakelock-test.js   (WAKE_BAD=1..9 must FAIL)
   1 locks without a tap, 2 not re-requested when the page comes back, 3 stays on at low battery, 4 claims on when the browser has no wake lock, 5 stays on after the user turns it off */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.WAKE_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var src = fs.readFileSync(path.join(__dirname, '..', 'next/wakelock.js'), 'utf8');
if (bad === '1') { src = src.replace("var nav = o.nav, doc = o.doc, want = false", "var nav = o.nav, doc = o.doc, want = true"); }
if (bad === '2') { src = src.replace("if (doc.visibilityState === 'visible') { acquire(); }", "if (doc.visibilityState === 'visible') { }"); }
if (bad === '3') { src = src.replace("o.battery.level <= LOW", "false"); }
if (bad === '4') { src = src.replace("{ st = 'unsupported'; }\n    function saver", "{ st = 'off'; }\n    function saver"); }
if (bad === '5') { src = src.replace("if (!want) { release(); st = 'off'; return Promise.resolve(); }", "if (!want) { st = 'off'; return Promise.resolve(); }"); }
if (bad === '6') { src = src.replace("if (!want) { try { l.release(); } catch (e) { /* already released */ } st = 'off'; return; }", ""); }
if (bad === '7') { src = src.replace("st = want ? 'refused' : 'off'", "st = want ? 'battery' : 'off'"); }
if (bad === '8') { src = src.replace("['levelchange', 'chargingchange']", "[]"); }
if (bad === '9') { src = src.replace("hidden: 'العرض المستمر واقف مؤقتًا لحد ما ترجع للصفحة'", "hidden: 'العرض المستمر واقف مؤقتًا (بطارية ضعيفة أو توفير طاقة)'"); }
var mod = { exports: {} }; new Function('module', 'self', src)(mod, undefined); var W = mod.exports;
function fake() { var f = { requests: 0, released: 0, listeners: {}, wakeLock: { request: function (k) { f.requests++; f.k = k; var l = { release: function () { f.released++; }, addEventListener: function () {} }; return Promise.resolve(l); } } }; return f; }
function doc() { var d = { visibilityState: 'visible', l: {}, addEventListener: function (e, fn) { d.l[e] = fn; } }; return d; }
var finished = false;
process.on('exit', function () { if (!finished) { console.log('next-wakelock-test FAIL: the test stopped before it finished'); process.exitCode = 1; } });
(async function () {
  var nav = fake(), d = doc(), b = { charging: false, level: 0.8 }, w = W.create({ nav: nav, doc: d, battery: b });
  chk(w.state().state === 'off' && nav.requests === 0, 'nothing is locked before a tap');
  await w.toggle(); chk(w.state().state === 'on' && nav.requests === 1 && nav.k === 'screen', 'a tap requests the screen lock and shows on');
  d.visibilityState = 'hidden'; d.l.visibilitychange(); chk(w.state().state === 'hidden' && !/بطارية/.test(w.state().text), 'hidden page shows its own word, not battery, and not on');
  nav.wakeLock.request = function (k) { nav.requests++; return Promise.resolve({ release: function () { nav.released++; }, addEventListener: function () {} }); };
  var before = nav.requests; d.visibilityState = 'visible'; d.l.visibilitychange(); await new Promise(function (r) { setTimeout(r, 5); });
  chk(nav.requests === before + 1 && w.state().state === 'on', 'coming back to the page asks for the lock again');
  b.level = 0.1; await w.recheck(); chk(w.state().state === 'battery' && nav.released >= 1, 'low battery releases the lock and says battery');
  b.level = 0.8; await w.recheck(); chk(w.state().state === 'on', 'battery back to normal: it comes back on by itself');
  var lp = true, w2 = W.create({ nav: fake(), doc: doc(), lowPow: function () { return lp; } }); await w2.toggle(); chk(w2.state().state === 'battery', 'battery saver mode: paused, no lock requested');
  var nav3 = fake(), w3 = W.create({ nav: nav3, doc: doc() }); await w3.toggle(); await w3.toggle(); chk(w3.state().state === 'off' && nav3.released === 1, 'a second tap turns it off and releases the lock');
  var w4 = W.create({ nav: {}, doc: doc() }); await w4.toggle(); chk(w4.state().state === 'unsupported' && !w4.state().on && /مش بيسمح/.test(w4.state().text), 'no browser support: says so plainly and never shows on');
  var nav5 = fake(); nav5.wakeLock.request = function () { return Promise.reject(new Error('NotAllowed')); }; var w5 = W.create({ nav: nav5, doc: doc() }); await w5.toggle(); chk(w5.state().state === 'refused' && !w5.state().on && !/بطارية/.test(w5.state().text), 'a refused request has its own word, not the battery one');
  /* tap on then off before the browser answers: the late lock must be released, state stays off */
  var navD = fake(), pend; navD.wakeLock.request = function () { navD.requests++; return new Promise(function (r) { pend = r; }); };
  var wD = W.create({ nav: navD, doc: doc() }), p1 = wD.toggle(); await wD.toggle();
  pend({ release: function () { navD.released++; }, addEventListener: function () {} }); await p1; await new Promise(function (r) { setTimeout(r, 5); });
  chk(wD.state().state === 'off' && !wD.state().on && navD.released === 1, 'tap on then off before the browser answers: the late lock is released, state is off');
  /* battery events trigger the recheck without a manual call */
  var bl = {}, bat = { charging: false, level: 0.8, addEventListener: function (e, fn) { bl[e] = fn; } }, nB = fake(), wB = W.create({ nav: nB, doc: doc(), battery: bat }); await wB.toggle();
  bat.level = 0.1; bl.levelchange(); await new Promise(function (r) { setTimeout(r, 5); });
  chk(wB.state().state === 'battery' && nB.released === 1, 'a battery level event pauses the lock by itself');
  finished = true;
  console.log(fails ? 'next-wakelock-test FAIL ' + fails + ' of ' + n : 'next-wakelock-test PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
})();
