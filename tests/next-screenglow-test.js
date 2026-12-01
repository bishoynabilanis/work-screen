/* Laptop screen glow logic and wiring. Run: node tests/next-screenglow-test.js   (GLOW_BAD=1..6 must FAIL)
   Checks fixed colours per state, off for unknown, easing, pulse only for running, and that office-next.js and combined.html use it with no network. */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.GLOW_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var src = fs.readFileSync(path.join(__dirname, '..', 'next', 'screenglow.js'), 'utf8');
if (bad === '1') { src = src.replace("off: 0x23262c", "off: 0x4a90d9"); }
if (bad === '2') { src = src.replace("function key(s) { return typeof s === 'string' && Object.prototype.hasOwnProperty.call(HEX, s) && s !== 'off' ? s : 'off'; }", "function key(s) { return typeof s === 'string' && Object.prototype.hasOwnProperty.call(HEX, s) ? s : 'running'; }"); }
if (bad === '3') { src = src.replace("1 - Math.exp(-Math.max(0, dt) * 5)", "1"); }
if (bad === '4') { src = src.replace("state === 'running' || state === 'working' ? 0.85", "true ? 0.85"); }
var G = (new Function('module', 'self', src + '\nreturn module.exports || self.ScreenGlow;'))({ exports: {} }, {});
function hex(c) { return ((Math.round(c[0] * 255) << 16) | (Math.round(c[1] * 255) << 8) | Math.round(c[2] * 255)); }
chk(hex(G.colorFor('running')) === 0x3bd38c && hex(G.colorFor('working')) === 0x3bd38c, 'running and working are green, same as the pill dot');
chk(hex(G.colorFor('waiting')) === 0xe8a33a, 'waiting is amber');
chk(hex(G.colorFor('done')) === 0x4a90d9, 'done is blue');
chk(hex(G.colorFor('blocked')) === 0xfb923c, 'blocked is orange');
['', undefined, null, 'zzz', '<b>x</b>', 'toString', 'constructor'].forEach(function (s) { chk(hex(G.colorFor(s)) === 0x23262c, 'unknown state ' + String(s) + ' stays dark'); });
var off = G.colorFor(''), up = G.step(off, G.colorFor('running'), 0.05);
chk(up[1] > off[1] && up[1] < G.colorFor('running')[1], 'a step moves toward the target without jumping');
chk(G.step(off, G.colorFor('running'), 0)[1] === off[1], 'no time passed, no change');
var c = off; for (var i = 0; i < 200; i++) { c = G.step(c, G.colorFor('done'), 0.05); } chk(Math.abs(hex(c) - 0x4a90d9) < 0x030303, 'after enough time it reaches the target');
chk(G.pulse('running', 0.5) !== G.pulse('running', 1.5) && G.pulse('done', 0.5) === 1 && G.pulse('', 1) === 1 && G.pulse('waiting', 2) === 1, 'only running breathes');
var o = fs.readFileSync(path.join(__dirname, '..', 'next', 'office-next.js'), 'utf8'), h = fs.readFileSync(path.join(__dirname, '..', 'next', 'combined.html'), 'utf8');
if (bad === '5') { o = o.replace('glowScreens(dt);', ''); }
if (bad === '6') { h = h.replace('screenglow.js', 'x.js'); }
chk(/s\.glowM = scr\.material/.test(o) && /lid\.add\(bg\)/.test(o) && /lid\.add\(be\)/.test(o) && /glowScreens\(dt\);\s*\n\s*tvAnimate/.test(o), 'office-next.js keeps the screen material and updates it each frame');
chk(/chars\.js"><\/script>(?:<script src="[^"]*(?:o3loaders|chars-rb)\.js"><\/script>){0,2}<script src="screenglow\.js"><\/script><script src="traffic\.js"/.test(h) && h.indexOf("screenglow.js") < h.indexOf("office-next.js"), 'combined.html loads screenglow.js before the scene');
chk(!/fetch|XMLHttpRequest|sendBeacon/.test(fs.readFileSync(path.join(__dirname, '..', 'next', 'screenglow.js'), 'utf8')), 'no network in screenglow.js');
console.log(fails ? 'next-screenglow-test FAIL ' + fails + ' of ' + n : 'next-screenglow-test PASS ' + n + ' checks'); process.exitCode = fails ? 1 : 0;
