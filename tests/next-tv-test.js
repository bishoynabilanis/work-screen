/* node tests/next-tv-test.js: next/tv.js decisions and the idle cursor, with a fake document. TV_BAD=1..5 mutate the source first.
   1 scale not capped, 2 tv mode below 1600 without ?tv=1, 3 ?tv=1 ignored, 4 idle after 8 s, 5 phones get the class. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm'), root = path.join(__dirname, '..');
var bad = +process.env.TV_BAD || 0, f = 0;
function chk(c, m) { if (!c) { f++; console.log('FAIL ' + m); } else console.log('PASS ' + m); }
function mut(s, a, b) { if (s.indexOf(a) < 0) { throw new Error('mutation anchor missing: ' + a); } return s.replace(a, b); }
var src = fs.readFileSync(path.join(root, 'next/tv.js'), 'utf8');
if (bad === 1) { src = mut(src, 'Math.min(1.6, ', '(('); }
if (bad === 2) { src = mut(src, 'forced || w >= 1600', 'forced || w >= 1000'); }
if (bad === 3) { src = mut(src, "/[?&]tv=1(&|$)/.test(search || '')", 'false'); }
if (bad === 4) { src = mut(src, 'IDLE_MS = 5000', 'IDLE_MS = 8000'); }
if (bad === 5) { src = mut(src, 'forced || w >= 1600', 'true'); }
var m = { exports: {} }; vm.runInNewContext(src, { module: m, window: undefined, Math: Math, String: String }, {});
var T = m.exports;
chk(T.decide(1280, '').on === false && T.decide(360, '?lang=ar').on === false, 'phone and laptop widths: off');
chk(T.decide(1599, '').on === false && T.decide(1600, '').on === true, 'turns on at 1600');
chk(T.decide(1600, '').s === 1 && Math.abs(T.decide(3840, '').s - 1.6) < 1e-9, 'scale is 1 at 1600 and 1.6 at 3840');
chk(T.decide(7680, '').s === 1.6 && T.decide(2720, '').s > 1.2 && T.decide(2720, '').s < 1.4, 'scale is capped at 1.6 and grows in between');
chk(T.decide(1280, '?tv=1').on === true && T.decide(360, '?lang=en&tv=1').on === true && T.decide(1280, '?tv=1').s === 1, '?tv=1 forces the mode (scale stays 1 below 1600)');
chk(T.decide(360, '?tv=10').on === false && T.decide(360, '?xtv=1').on === false, 'only the exact tv=1 parameter');
// mount with a fake document and timers
var cls = {}, props = {}, ls = {}, timers = [], now = 0;
var el = { classList: { add: function (c) { cls[c] = 1; }, remove: function (c) { delete cls[c]; }, toggle: function (c, on) { if (on) { cls[c] = 1; } else { delete cls[c]; } }, contains: function (c) { return !!cls[c]; } }, style: { setProperty: function (k, v) { props[k] = v; }, removeProperty: function (k) { delete props[k]; } } };
var doc = { documentElement: el, addEventListener: function (n, fn) { ls[n] = fn; } };
var win = { innerWidth: 3840, location: { search: '' }, addEventListener: function (n, fn) { ls['w' + n] = fn; }, setTimeout: function (fn, ms) { timers.push({ fn: fn, at: now + ms, id: timers.length + 1 }); return timers.length; }, clearTimeout: function (id) { timers = timers.filter(function (t) { return t.id !== id; }); } };
function advance(ms) { now += ms; timers.filter(function (t) { return t.at <= now; }).forEach(function (t) { timers = timers.filter(function (x) { return x !== t; }); t.fn(); }); }
T.mount(doc, win);
chk(cls['nx-tv'] && props['--nx-s'] === '1.6', 'mount at 3840: class and --nx-s 1.6');
advance(4900); chk(!cls['nx-idle'], 'cursor still visible at 4.9 s');
advance(200); chk(cls['nx-idle'], 'cursor hidden after 5 s without movement');
ls.mousemove(); chk(!cls['nx-idle'], 'movement shows it again');
advance(5100); chk(cls['nx-idle'], 'and it hides again after 5 s');
win.innerWidth = 360; ls.wresize(); chk(!cls['nx-tv'] && !cls['nx-idle'] && props['--nx-s'] === undefined, 'resize to a phone width: class, variable and idle state removed');
advance(9000); chk(!cls['nx-idle'], 'no idle class on a phone');
console.log(f ? 'next-tv FAIL ' + f : 'next-tv PASS'); process.exit(f ? 1 : 0);
