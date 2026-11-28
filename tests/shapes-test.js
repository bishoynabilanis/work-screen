/* Idea 64 test. Run: node tests/shapes-test.js   (SHAPES_BAD=1 node tests/shapes-test.js must FAIL)
   Checks a11y.css: every status has its own shape (not only colour), shapes are big enough, the scene marker sits beside the name
   (never over the text), shape colours reach 3:1 on the navy background, and the contrast and forced-colours blocks exist. */
'use strict';
var fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
var css = fs.readFileSync(path.join(root, 'a11y.css'), 'utf8');
if (process.env.SHAPES_BAD) {
  css = css.replace(/clip-path: polygon\(50% 0, 100% 50%, 50% 100%, 0 50%\)/g, 'clip-path: none')
    .replace('inset-inline-start: -16px', 'inset-inline-start: -2px')
    .replace('@media (prefers-contrast: more)', '@media (prefers-contrast: nothing)')
    .replace('@media (forced-colors: active)', '@media (forced-colors: nothing)')
    .replace('html .op-dot { width: 14px; height: 14px;', 'html .op-dot { width: 6px; height: 6px;')
    .replace('background: #fbbf24; border-radius: 2px; }\n.o3-label[data-state="done"]', 'background: #4a3b10; border-radius: 2px; }\n.o3-label[data-state="done"]');
}
var bad = [], n = 0; function chk(ok, t) { n++; if (!ok) { bad.push(t); } }
var i64 = css.slice(css.indexOf('/* idea 64'));
function rule(sel) { var i = i64.indexOf(sel + ' {'); if (i < 0) { return ''; } return i64.slice(i, i64.indexOf('}', i)); }
/* org dots: circle (running), square (stale), diamond (done), ring (none) */
var base = rule('html .op-dot'), dS = rule('html .op-dot[data-state="stale"]'), dD = rule('html .op-dot[data-state="done"]'), dN = rule('html .op-dot[data-state="none"]');
chk(/width: 14px; height: 14px/.test(base), 'dots are 14px (12px inside chips)');
chk(/width: 12px; height: 12px/.test(rule('html .op-chip .op-dot')), 'dots inside chips are at least 12px');
chk(/border-radius: 2px/.test(dS) && !/clip-path/.test(dS), 'stale dot is a square');
chk(/clip-path: polygon\(50% 0, 100% 50%, 50% 100%, 0 50%\)/.test(dD), 'done dot is a diamond');
chk(/background: transparent; border: 2px solid/.test(dN), 'none dot is an empty ring');
/* scene labels and sheet state: five different shapes */
var L = {}; ['running', 'waiting', 'done', 'blocked', 'unknown'].forEach(function (s) { L[s] = rule('.o3-label[data-state="' + s + '"]::before'); });
chk(/background: #4ade80/.test(L.running) && !/clip-path|radius: 2px|border: 2px/.test(L.running), 'running label marker is the plain circle');
chk(/border-radius: 2px/.test(L.waiting), 'waiting label marker is a square');
chk(/clip-path: polygon\(50% 0, 100% 50%, 50% 100%, 0 50%\)/.test(L.done), 'done label marker is a diamond');
chk(/clip-path: polygon\(50% 0, 100% 100%, 0 100%\)/.test(L.blocked), 'blocked label marker is a triangle');
chk(/border: 2px solid #9ca3af/.test(i64.slice(i64.indexOf('.o3-label:not([data-state])::before'))), 'unknown label marker is an empty ring');
var sh = ['waiting', 'done', 'blocked', 'unknown'].map(function (s) { return rule('.sheet-state[data-state="' + s + '"]::before'); });
chk(sh.every(function (r) { return r.length > 0; }) && sh[1] !== sh[2], 'sheet state has its own shape for waiting, done, blocked and unknown');
/* marker never sits on the name text */
var mk = i64.slice(i64.indexOf('.o3-label::before { position'), i64.indexOf('}', i64.indexOf('.o3-label::before { position')));
chk(/position: absolute/.test(mk) && /inset-inline-start: -(1[2-9]|[2-9]\d)px/.test(mk) && /width: 12px; height: 12px/.test(mk), 'label marker is 12px and sits fully outside the name box, not over the text');
/* colours of the shapes: 3:1 against navy #070d18 */
function lum(h) { var c = [1, 3, 5].map(function (i) { var v = parseInt(h.substr(i, 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
['running', 'waiting', 'done', 'blocked'].forEach(function (s) {
  var col = (L[s].match(/background: (#[0-9a-f]{6})/) || [])[1];
  chk(!!col && ratio(col, '#070d18') >= 3, s + ' marker colour reaches 3:1 on navy (' + col + ')');
});
chk(ratio('#9ca3af', '#070d18') >= 3, 'ring colour reaches 3:1 on navy');
/* user modes */
chk(/@media \(prefers-contrast: more\) \{[\s\S]*--muted: #e5e7eb[\s\S]*animation: none/.test(css), 'prefers-contrast block raises muted text, removes glow and animation');
chk(/@media \(forced-colors: active\) \{[\s\S]*CanvasText[\s\S]*Canvas/.test(css), 'forced-colors block uses system colours');
chk(/html \.op-dot, html \.op-dot\[data-state\] \{ background: CanvasText/.test(css), 'forced-colors dots use CanvasText so shape carries the meaning');
chk(!/font-size: ?([0-9]|1[0-3])(\.\d+)?px/.test(i64), 'nothing in the idea 64 block sets text under 14px');
if (bad.length) { console.error('shapes test FAILED (' + bad.length + ' of ' + n + '):\n' + bad.join('\n')); process.exit(1); }
console.log('shapes ok: ' + n + ' of ' + n + ' checks');
