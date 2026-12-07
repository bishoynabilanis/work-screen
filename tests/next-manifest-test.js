/* node tests/next-manifest-test.js: next/manifest.json is valid, icons resolve to files, index.html links it, root manifest untouched in shape. MAN_BAD=1..4 mutate. */
'use strict';
var fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
var bad = +process.env.MAN_BAD || 0, f = 0;
function chk(c, m) { if (!c) { f++; console.log('FAIL ' + m); } else console.log('PASS ' + m); }
var m = JSON.parse(fs.readFileSync(path.join(root, 'next/manifest.json'), 'utf8'));
var html = fs.readFileSync(path.join(root, 'next/index.html'), 'utf8'), comb = fs.readFileSync(path.join(root, 'next/combined.html'), 'utf8');
if (bad === 1) m.icons[0].src = '../nope.png';
if (bad === 2) m.display = 'standalone';
if (bad === 3) html = html.replace('rel="manifest"', 'rel="x"');
if (bad === 5) comb = comb.replace('rel="manifest"', 'rel="x"');
if (bad === 4) m.start_url = '/';
chk(m.lang === 'ar' && m.dir === 'rtl' && m.name, 'name/lang/dir');
chk(m.start_url === './' && m.scope === './', 'start_url and scope are ./');
chk(m.display === 'fullscreen' && m.display_override.indexOf('standalone') > 0 && m.orientation === 'any', 'fullscreen with standalone fallback, orientation any');
chk(m.icons.length >= 3 && m.icons.every(function (i) { return /^\.\.\//.test(i.src) && fs.existsSync(path.join(root, 'next', i.src)); }), 'icons via ../ exist');
chk(/<link rel="manifest" href="manifest\.json">/.test(html), 'link rel=manifest');
chk(/rel="apple-touch-icon" href="\.\.\/1-icon-180\.png"/.test(html) && fs.existsSync(path.join(root, '1-icon-180.png')), 'apple-touch-icon');
chk(/name="theme-color"/.test(html) && /name="apple-mobile-web-app-capable" content="yes"/.test(html), 'theme-color and apple-capable');
chk(/<link rel="manifest" href="manifest\.json">/.test(comb) && /rel="apple-touch-icon" href="\.\.\/1-icon-180\.png"/.test(comb) && /name="theme-color"/.test(comb) && /name="apple-mobile-web-app-capable"/.test(comb), 'combined.html mirrors the manifest link and meta lines');
console.log(f ? 'next-manifest FAIL ' + f : 'next-manifest PASS'); process.exit(f ? 1 : 0);
