/* Narrow-phone polish test. Run: node tests/next-mobile-polish-test.js   (MP_BAD=1..11 must FAIL)
   BAD: 1 keep-screen-on button back to a 31px tap target, 2 phone status strip back to 11px, 3 phone strip back to the 36% width (it wraps inside "0 done").
   4 ui.js no longer uses stripText (strip can start a line with a dot), 5 stripText leaves ordinary spaces before the dots, 6 a count can split between its number and its word,
   7 floor digits back to 12px, 8 keep-awake note and button back to 12/13px, 9 phone language/camera buttons back to 13px,
   10 the landscape strip offset goes back to 152px (it overlaps the 160px-wide Arabic keep-awake note),
   11 the strip stops riding above the 44px Open-Meteo credit on a 568x320 phone in landscape.
   Checks the source rules; the pixel and overlap checks are tests/strip-overlap-test.js and the 360/375/390 screenshots. */
'use strict';
var fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), bad = process.env.MP_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
function rd(f) { return fs.readFileSync(path.join(root, f), 'utf8'); }
function rep(s, a, b) { if (s.indexOf(a) < 0) { throw new Error('bad-mode anchor missing: ' + a); } return s.replace(a, b); }
var html = rd('next/combined.html'), css = rd('next/ui.css');
if (bad === '1') { html = rep(html, 'min-height:44px;padding:0 12px', 'padding:8px 12px'); }
if (bad === '2') { css = rep(css, 'max-width: calc(100% - 148px); font-size: 14px;', 'max-width: calc(100% - 148px); font-size: 11px;'); }
if (bad === '3') { css = rep(css, 'max-width: calc(100% - 148px);', 'max-width: 36%;'); }
if (bad === '7') { html = rep(html, '#fl b{font-size:16px}', ''); }
if (bad === '8') { html = rep(html, 'padding:2px 8px;font:14px system-ui', 'padding:2px 8px;font:12px system-ui'); }
if (bad === '9') { html = rep(html, '#vw button{padding:0 8px;font-size:14px}', '#vw button{padding:0 8px;font-size:13px}'); }
if (bad === '10') { css = rep(css, '.nx-also { left: 168px; }', '.nx-also { left: 152px; }'); }
if (bad === '11') { css = rep(css, '.nx-also { bottom: 56px; }', '.nx-also { bottom: 8px; }'); }
var core = rd('next/ui-core.js'), ui = rd('next/ui.js');
if (bad === '4') { ui = rep(ui, 'C.stripText(', '('); }
if (bad === '5') { core = rep(core, "'\\u00a0\\u00b7 '", "' \\u00b7 '"); }
if (bad === '6') { core = rep(core, 'i < 4 ?', 'i < 0 ?'); }
var mod = { exports: {} }; new Function('module', 'self', core)(mod, undefined); var C = mod.exports;
var btn = (html.match(/<button id="wkBtn"[^>]*style="([^"]*)"/) || [])[1] || '';
chk(/min-height:44px/.test(btn), 'the keep-screen-on button is at least 44px tall');
var ph = (css.match(/@media \(max-height: 780px\) and \(max-width: 480px\) \{ \.nx-also \{([^}]*)\}/) || [])[1] || '';
var f = /font-size:\s*(\d+)px/.exec(ph);
chk(f && +f[1] >= 14, 'on a narrow short phone the status strip text is at least 14px');
chk(/max-width:\s*calc\(100% - 148px\)/.test(ph), 'on a narrow short phone the status strip is wide enough for two even lines and keeps an 8px edge');
chk(/text-wrap:\s*balance/.test(ph), 'the phone status strip balances its two lines');
chk(/@media \(max-width:700px\)\{[^\n]*#fl b\{font-size:16px\}/.test(html), 'on a phone the floor digits are 16px');
chk(/id="wkNote" style="[^"]*font:14px/.test(html) && /id="wkBtn"[^>]*style="[^"]*font:14px/.test(html), 'the keep-awake button and its note are 14px');
chk(/@media \(max-width:400px\)\{#vw button\{padding:0 8px;font-size:14px\}\}/.test(html), 'on a phone the language and camera buttons are 14px');
var land = (css.match(/@media \(max-height: 500px\) \{ \.nx-also \{ left: (\d+)px;/) || [])[1];
chk(+land >= 168, 'in landscape (max-height 500) the status strip starts at left >= 168px, clear of the 160px Arabic keep-awake note (got ' + land + ')');
var up = (css.match(/@media \(max-height: 500px\) and \(max-width: 620px\) \{ \.nx-also \{ bottom: (\d+)px;/) || [])[1];
chk(+up >= 56, 'on a narrow landscape phone the strip rides at least 56px up, above the 44px Open-Meteo credit (got ' + up + ')');
var st = C.stripText('21 working \u00b7 0 waiting \u00b7 0 done \u00b7 4 idle \u00b7 Also working: Ibrahim, Sherif');
chk(!/ \u00b7/.test(st) && st.split('\u00a0\u00b7 ').length === 5, 'every dot has a no-break space before it, so no line can start with a dot');
chk(st.split('\u00a0\u00b7 ').slice(0, 4).every(function (x) { return x.indexOf(' ') < 0; }), 'each count (number and word) is held together');
chk(C.stripText('شغّال 2 · مستني 0 · خلّص 1 · فاضي 5').split('\u00a0\u00b7 ').every(function (x) { return x.indexOf(' ') < 0; }), 'Arabic counts are held together too');
chk(st.replace(/\u00a0/g, ' ') === '21 working \u00b7 0 waiting \u00b7 0 done \u00b7 4 idle \u00b7 Also working: Ibrahim, Sherif', 'the text is otherwise unchanged');
chk(/strip\.textContent = C\.stripText\(root\.NextLang \? root\.NextLang\.tr\(stripTxt\) : stripTxt\)/.test(ui), 'the status strip is set through stripText, after translation');
console.log(fails ? 'next-mobile-polish FAIL ' + fails + ' of ' + n : 'next-mobile-polish PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
