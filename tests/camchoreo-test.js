/* Run: node tests/camchoreo-test.js   (CBAD=1..3 must FAIL)  1 tour ends again, 2 TV move is not slow, 3 the Kalami button is back */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.CBAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var o = fs.readFileSync(path.join(__dirname, '../next/office-next.js'), 'utf8'), h = fs.readFileSync(path.join(__dirname, '../next/combined.html'), 'utf8');
if (bad === '1') { o = o.replace("else if (tr.act.type === 'tv') { tourWant = '__tv__'; } }", "else if (tr.act.type === 'tv') { tourWant = '__tv__'; } else { setFollowMode('off'); } }"); }
if (bad === '2') { o = o.replace("? 1.3 : 0)", "? 0 : 0)"); }
if (bad === '3') { h = h.replace('<div id="vwL" hidden>', '<div id="vwL" hidden><button id="vwS">x</button>'); }
chk(!/\bid="vwS"/.test(h), 'the Kalami-above-character button is gone from the camera menu');
chk(/if\(B\)\{B\.onclick/.test(h), 'the dialog script does not break without that button');
chk(/NextTour\.tick\(tourS, now, function \(\) \{ return Object\.keys\(staffBy\)\.filter\(runningOf\); \}, function \(id\)/.test(o), 'tour gets the live working list and floors each tick');
var ts = o.indexOf("var tr = NextTour.tick"), tb = o.slice(ts, ts + 900);
chk(!/setFollowMode\('off'\)/.test(tb) && !/'end'/.test(tb), 'the tour never switches itself off');
chk(/followMode === 'tour' && tourWant === '__tv__' \? 1\.3 : 0\)/.test(o), 'the move to the TV board is slow (omega 1.3)');
chk(/applyPreset\('tv'\); if \(camT\) \{ camT\.base = false; \}/.test(o), 'the slow TV move is not cut short at 5 s');
console.log(fails ? 'camchoreo-test FAIL ' + fails + ' of ' + n : 'camchoreo-test PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
