/* Say-dialog (#sayD) test. Run: node tests/next-say-dialog-test.js   (SAY_BAD=1..4 must FAIL)
   Fixes: the textarea and buttons used "font: ... inherit" (invalid, dropped: 13.33px, so iOS zooms on focus, and no bold);
   "#sayD div" also matched the .r button row, so the three buttons stacked inside a second box and the dialog ran off a 320px-high screen.
   BAD: 1 textarea back to the invalid shorthand  2 button back to the invalid shorthand  3 "#sayD div" again (matches .r)
        4 no max-height on the dialog */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.SAY_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
function rep(s, a, b) { if (s.indexOf(a) < 0) { throw new Error('bad-mode anchor missing: ' + a); } return s.replace(a, b); }
var h = fs.readFileSync(path.join(__dirname, '../next/combined.html'), 'utf8');
if (bad === '1') { h = rep(h, 'font-family:inherit;font-size:16px;line-height:1.45;', 'font:16px/1.45 inherit;font-family:inherit;'); }
if (bad === '2') { h = rep(h, '#sayD button{flex:1;min-height:48px;border-radius:12px;border:2px solid #22d3ee;background:#070d18;color:#fff;font-family:inherit;font-size:14px;font-weight:700;line-height:1}', '#sayD button{flex:1;min-height:48px;border-radius:12px;border:2px solid #22d3ee;background:#070d18;color:#fff;font:700 14px/1 inherit;font-family:inherit}'); }
if (bad === '3') { h = rep(h, '#sayD>div{background', '#sayD div{background'); }
if (bad === '4') { h = rep(h, 'max-height:calc(100vh - 16px);overflow-y:auto;', ''); }
var css = h.split('\n').filter(function (l) { return l.indexOf('#sayD') >= 0 && l.indexOf('{') >= 0 && l.indexOf('<') !== 0; }).join('\n');
chk(!/font:\s*[\d.]+px\/[\d.]+\s+inherit|font:\s*\d+\s+[\d.]+px\/[\d.]+\s+inherit/.test(css), '#sayD has no invalid font shorthand');
chk(/#sayD textarea\{[^}]*font-size:16px/.test(css), 'textarea is 16px (no iOS focus zoom)');
chk(/#sayD button\{[^}]*font-size:14px;font-weight:700/.test(css), 'buttons are 14px bold');
chk(!/#sayD div\{/.test(css) && /#sayD>div\{/.test(css), 'the box rule only targets the dialog, not the button row');
chk(/#sayD>div\{[^}]*max-height:calc\(100vh - 16px\)[^}]*overflow-y:auto/.test(css), 'dialog fits a short screen and scrolls');
console.log(fails ? 'next-say-dialog FAIL ' + fails + ' of ' + n : 'next-say-dialog PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
