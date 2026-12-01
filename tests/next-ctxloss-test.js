/* WebGL context-loss logic and wiring. Run: node tests/next-ctxloss-test.js   (CTX_BAD=1..7 must FAIL)
   1 no preventDefault (browser never gives the context back), 2 restore does not clear the pause, 3 reload without waiting, 4 reload loop (no limit),
   5 no hint after repeated losses, 6 restore does not cancel the reload timer, 7 office-next.js does not skip drawing while paused */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.CTX_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var root = path.join(__dirname, '..');
var src = fs.readFileSync(path.join(root, 'next/ctxloss.js'), 'utf8'), loop = fs.readFileSync(path.join(root, 'next/office-next.js'), 'utf8'), html = fs.readFileSync(path.join(root, 'next/combined.html'), 'utf8');
function rep(a, b) { if (src.indexOf(a) < 0) { throw new Error('mutation target missing: ' + a); } src = src.replace(a, b); }
if (bad === '1') { rep("e.preventDefault(); }", "}"); }
if (bad === '2') { rep("st = 'ok'; restores++;", "restores++;"); }
if (bad === '3') { rep("timer = setTimeout(giveUp, wait);", "giveUp();"); }
if (bad === '4') { rep("if (r.length >= MAXRELOAD)", "if (false)"); }
if (bad === '5') { rep("if (losses.length >= 2 && !repeated)", "if (false)"); }
if (bad === '6') { rep("if (timer) { clearTimeout(timer); timer = null; } st = 'ok';", "st = 'ok';"); rep("timer = null; if (st !== 'lost') { return; }", "timer = null;"); }
if (bad === '7') { loop = loop.replace("CTX.state().paused", "false"); }
var mod = { exports: {} }; new Function('module', 'self', src)(mod, undefined); var C = mod.exports;
function canvas() { var c = { l: {}, addEventListener: function (e, f) { c.l[e] = f; } }; return c; }
function store() { var m = {}; return { getItem: function (k) { return m[k] === undefined ? null : m[k]; }, setItem: function (k, v) { m[k] = String(v); } }; }
function ev() { var e = { prevented: false, preventDefault: function () { e.prevented = true; } }; return e; }
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var finished = false;
process.on('exit', function () { if (!finished) { console.log('next-ctxloss-test FAIL: the test stopped before it finished'); process.exitCode = 1; } });
(async function () {
  var c = canvas(), reloads = 0, t = 1000000, notes = [], hints = 0, st = store();
  var w = C.create({ canvas: c, store: st, reload: function () { reloads++; }, now: function () { return t; }, waitMs: 30, onChange: function (s) { notes.push(s.state); }, onRepeated: function () { hints++; } });
  chk(w.state().state === 'ok' && !w.state().paused, 'starts ok and not paused');
  var e = ev(); c.l.webglcontextlost(e);
  chk(e.prevented, 'the lost event is cancelled so the browser can restore the context');
  chk(w.state().state === 'lost' && w.state().paused && /تلقائي/.test(w.state().text), 'lost: paused with an Arabic note');
  c.l.webglcontextrestored(); await sleep(60);
  chk(w.state().state === 'ok' && !w.state().paused && w.state().text === '' && w.state().restores === 1, 'restored: drawing resumes and the note is gone');
  chk(reloads === 0, 'a context that came back never reloads the page');
  c.l.webglcontextlost(ev()); chk(hints === 1, 'second loss inside ten minutes asks for lower quality, once');
  c.l.webglcontextrestored(); c.l.webglcontextlost(ev()); c.l.webglcontextrestored(); chk(hints === 1, 'the quality hint is not repeated');
  /* never restored: reload once, then again, then stop */
  var c2 = canvas(), r2 = 0, st2 = store(), t2 = 5000000, w2 = C.create({ canvas: c2, store: st2, reload: function () { r2++; }, now: function () { return t2; }, waitMs: 20 });
  c2.l.webglcontextlost(ev()); chk(r2 === 0, 'no reload before the wait is over'); await sleep(50); chk(r2 === 1, 'not restored in time: reloads once');
  var w3 = C.create({ canvas: (c2 = canvas()), store: st2, reload: function () { r2++; }, now: function () { return t2; }, waitMs: 20 });
  c2.l.webglcontextlost(ev()); await sleep(50); chk(r2 === 2, 'second reload after the page came back lost again');
  var w4 = C.create({ canvas: (c2 = canvas()), store: st2, reload: function () { r2++; }, now: function () { return t2; }, waitMs: 20 });
  c2.l.webglcontextlost(ev()); await sleep(50); chk(r2 === 2 && w4.state().state === 'failed' && /حدّث/.test(w4.state().text) && w4.state().paused, 'third time in ten minutes: no reload loop, says so and stays paused');
  t2 += 700000; var w5 = C.create({ canvas: (c2 = canvas()), store: st2, reload: function () { r2++; }, now: function () { return t2; }, waitMs: 20 });
  c2.l.webglcontextlost(ev()); await sleep(50); chk(r2 === 3, 'ten minutes later the reload allowance is back');
  var w6 = C.create({ canvas: (c2 = canvas()), store: { getItem: function () { throw new Error('denied'); }, setItem: function () { throw new Error('denied'); } }, reload: function () { r2++; }, waitMs: 20 });
  c2.l.webglcontextlost(ev()); await sleep(50); chk(r2 === 4, 'storage that throws does not break the recovery');
  /* wiring: the loop pauses, the script is loaded before the scene, the note is not free text from a feed */
  chk(/CTX\.state\(\)\.paused\) \{ setTimeout\(frame, 250\); return; \}/.test(loop), 'office-next.js skips drawing while paused and keeps polling');
  chk(/ctxloss\.js"><\/script><script src="chars\.js"/.test(html) && html.indexOf('ctxloss.js') < html.indexOf('office-next.js'), 'combined.html loads ctxloss.js before office-next.js');
  chk(/wakelock\.js/.test(html) && /id="wkBtn"/.test(html) && html.indexOf('wakelock.js') > html.indexOf('office-next.js') - 1, 'combined.html loads wakelock.js and has the continuous display button');
  chk(/webglcontextlost/.test(src) && !/fetch|XMLHttpRequest|sendBeacon/.test(src), 'no network in the recovery code');
  finished = true; console.log(fails ? 'next-ctxloss-test FAIL ' + fails + ' of ' + n : 'next-ctxloss-test PASS ' + n + ' checks'); process.exitCode = fails ? 1 : 0;
})();
