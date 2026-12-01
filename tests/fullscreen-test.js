/* Fullscreen toggle. Run: node tests/fullscreen-test.js   (FSBAD=1..3 must FAIL) */
var fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), bad = process.env.FSBAD, n = 0, fails = 0;
var src = fs.readFileSync(path.join(root, 'next', 'fullscreen.js'), 'utf8');
if (bad === '1') { src = src.replace("typeof de.requestFullscreen === 'function' || typeof de.webkitRequestFullscreen === 'function'", 'true'); }
if (bad === '2') { src = src.replace("if (isFs(doc)) { var ex", "if (false) { var ex"); }
if (bad === '3') { src = src.replace("doc.webkitfullscreenchange", "x").replace("['fullscreenchange', 'webkitfullscreenchange']", "['webkitfullscreenchange']"); }
var m = { exports: {} }; new Function('module', 'self', src)(m, undefined); var F = m.exports;
function chk(c, msg) { n++; if (!c) { fails++; console.log('FAIL: ' + msg); } }
function mkDoc(opts) {
  var calls = [], listeners = {}, d = { fullscreenElement: null, documentElement: {}, calls: calls, listeners: listeners,
    addEventListener: function (e, f) { (listeners[e] = listeners[e] || []).push(f); }, fire: function (e) { (listeners[e] || []).forEach(function (f) { f(); }); } };
  if (opts.std) { d.documentElement.requestFullscreen = function () { calls.push('enter'); d.fullscreenElement = d.documentElement; return Promise.resolve(); }; d.exitFullscreen = function () { calls.push('exit'); d.fullscreenElement = null; return Promise.resolve(); }; d.fullscreenEnabled = true; }
  if (opts.wk) { d.documentElement.webkitRequestFullscreen = function () { calls.push('wk-enter'); d.webkitFullscreenElement = d.documentElement; }; d.webkitExitFullscreen = function () { calls.push('wk-exit'); d.webkitFullscreenElement = null; }; }
  return d;
}
function mkBtn() { var b = { hidden: false, textContent: '', attrs: {}, cls: {}, handlers: [], setAttribute: function (k, v) { b.attrs[k] = v; }, classList: { toggle: function (c, on) { b.cls[c] = on; } }, addEventListener: function (e, f) { b.handlers.push(f); } }; return b; }
var none = mkDoc({}); chk(!F.supported(none) && F.toggle(none) === false, 'no Fullscreen API: not supported, toggle does nothing');
var b0 = mkBtn(); chk(F.mount(b0, none) === false && b0.hidden === true, 'no Fullscreen API (iPhone): the button is hidden');
var d = mkDoc({ std: true }), b = mkBtn(); chk(F.mount(b, d) === true && b.hidden === false && b.textContent === F.ON, 'with the API: button visible, label says enter');
b.handlers[0](); chk(d.calls.join() === 'enter' && F.isFs(d), 'first tap enters fullscreen');
d.fire('fullscreenchange'); chk(b.textContent === F.OFF && b.attrs['aria-pressed'] === 'true', 'label switches to exit after entering');
b.handlers[0](); chk(d.calls.join() === 'enter,exit' && !F.isFs(d), 'second tap exits fullscreen');
d.fire('fullscreenchange'); chk(b.textContent === F.ON && b.attrs['aria-pressed'] === 'false', 'label returns to enter');
var w = mkDoc({ wk: true }), bw = mkBtn(); chk(F.mount(bw, w) === true, 'webkit-only browsers get the button'); bw.handlers[0](); chk(w.calls.join() === 'wk-enter', 'webkit enter is used');
w.fire('webkitfullscreenchange'); chk(bw.textContent === F.OFF, 'webkit change event repaints the label');
var dd = mkDoc({ std: true }); dd.fullscreenEnabled = false; chk(!F.supported(dd), 'fullscreenEnabled false: not supported');
var rej = mkDoc({ std: true }); rej.documentElement.requestFullscreen = function () { return Promise.reject(new Error('no')); }; chk(F.toggle(rej) === true, 'a refused request does not throw');
chk(/fullscreen\.js/.test(fs.readFileSync(path.join(root, 'next', 'combined.html'), 'utf8')) && /id="vwFS"/.test(fs.readFileSync(path.join(root, 'next', 'combined.html'), 'utf8')), 'combined.html loads fullscreen.js and has the button');
console.log('fullscreen-test ' + (fails ? 'FAIL ' + fails + ' of ' + n : 'PASS ' + n + ' checks')); process.exit(fails ? 1 : 0);
