/* Button font test. Run: node tests/next-pill-font-test.js   (PILL_BAD=1 must FAIL)
   The rules used "font: 700 14px/1 inherit". "inherit" is not a font family, so the browser drops the whole line and the buttons
   fell back to the default: 13.33px, normal weight. The rules now set family, size and weight separately.
   BAD: 1 the pill rule goes back to the invalid shorthand. */
'use strict';
var fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), bad = process.env.PILL_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
function rep(s, a, b) { if (s.indexOf(a) < 0) { throw new Error('bad-mode anchor missing: ' + a); } return s.replace(a, b); }
var css = fs.readFileSync(path.join(root, 'next/ui.css'), 'utf8');
if (bad === '1') { css = rep(css, 'font-family: inherit; font-size: 14px; font-weight: 700; line-height: 1;', 'font: 700 14px/1 inherit; font-family: inherit;'); }
chk(!/font:\s*\d+\s+\d+px\/[\d.]+\s+inherit/.test(css), 'no rule uses the invalid font shorthand with "inherit" as the family');
['.nx-pill, .nx-wait', '.nx-chip', '.nx-go'].forEach(function (sel) {
  var line = css.split('\n').filter(function (l) { return l.indexOf(sel + ' {') === 0; })[0] || '';
  chk(/font-size:\s*1[45]px/.test(line) && /font-weight:\s*[78]00/.test(line) && /font-family:\s*inherit/.test(line), sel + ' sets family, size and weight on its own');
});
console.log(fails ? 'next-pill-font FAIL ' + fails + ' of ' + n : 'next-pill-font PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
