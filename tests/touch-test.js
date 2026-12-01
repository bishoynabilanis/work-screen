/* Run: node tests/touch-test.js   (TBAD=1..4 must FAIL)  1 floor button under 48, 2 camera menu button under 48, 3 no icon link, 4 live strip not hidden while menu open
   Static check of the CSS: touch targets >= 48px with >= 8px gaps, an icon link, strip hidden while the camera menu is open. */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.TBAD, fails = 0;
function chk(c, m) { if (!c) { fails++; console.log('FAIL: ' + m); } }
var h = fs.readFileSync(path.join(__dirname, '../next/combined.html'), 'utf8'), u = fs.readFileSync(path.join(__dirname, '../next/ui.css'), 'utf8');
if (bad === '1') { h = h.replace('#fl button{background:#fff9;box-shadow:none;padding:3px 7px;min-height:48px}', '#fl button{background:#fff9;padding:3px 7px}').replace('text-align:right;min-height:48px', 'text-align:right'); }
if (bad === '2') { h = h.replace('#vw button{min-height:48px;min-width:48px;', '#vw button{min-height:44px;min-width:44px;'); }
if (bad === '3') { h = h.replace('<link rel="icon" href="data:,">', ''); }
if (bad === '5') { h = h.replace('@media (max-height:700px){#fl{top:44px;flex-wrap:wrap', '@media (max-height:700px){#fl{top:44px'); }
if (bad === '4') { h = h.replace('.vwOpen .nx-also{display:none}', ''); }
chk(/#fl button\{[^}]*min-height:48px/.test(h), 'floor buttons min-height 48');
chk(/@media \(max-width:700px\)\{[^\n]*#fl button\{[^}]*min-height:48px/.test(h), 'floor buttons min-height 48 on phone');
chk(/#fl\{[^}]*gap:8px/.test(h), 'floor gap 8');
chk(/#vw\{[^}]*gap:8px/.test(h), 'camera menu gap 8');
chk(/#vw button\{min-height:48px;min-width:48px/.test(h), 'camera menu buttons 48');
chk(/@media \(max-height:700px\)\{#fl\{top:44px;flex-wrap:wrap/.test(h), 'short screens wrap floors into columns, no scrolling');
chk(/@media \(max-height:500px\)\{#wkBox\{left:4px/.test(h), 'wake-lock box moves clear of the floor columns on short screens');
chk(/<link rel="icon" href="data:,">/.test(h), 'icon link');
chk(/\.vwOpen \.nx-also\{display:none\}/.test(h) && /classList\.toggle\('vwOpen'/.test(h), 'strip hidden while menu open');
['.nx-pill, .nx-wait', '.nx-chip', '.nx-card', '.nx-rowbtn', '.nx-x'].forEach(function (s) { var i = u.indexOf(s + ' {'); chk(i >= 0 && /min-(height|width): 48px/.test(u.slice(i, u.indexOf('}', i))), s + ' 48'); });
console.log(fails ? 'TOUCH FAIL ' + fails : 'TOUCH PASS');
process.exit(fails ? 1 : 0);
