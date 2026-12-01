/* Ambient (background) walks must not move the camera or switch the viewed floor. Run: node tests/ambient-nofollow-test.js   (ANF_BAD=1..3 must FAIL)
   The camera follow code only follows a walk whose follow flag is not false, and floor switching also checks it. */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.ANF_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var o = fs.readFileSync(path.join(__dirname, '..', 'next', 'office-next.js'), 'utf8');
if (bad === '1') { o = o.replace('aw.follow = false;', ''); }
if (bad === '2') { o = o.replace('x.follow !== false && ', ''); }
if (bad === '3') { o = o.replace('w.follow !== false && followOn && w.li === 0 && sg.floor !== curFloor', 'followOn && w.li === 0 && sg.floor !== curFloor'); }
var amb = o.slice(o.indexOf('function ambientTick()'), o.indexOf('function curLeg('));
chk(/startWalk\(\{[^}]*ambient: true[^}]*\}\)/.test(amb) && /aw\.follow = false/.test(amb), 'the ambient walk is started with follow switched off');
chk(/x\.follow !== false/.test(o.slice(o.indexOf('function trackWalker()'), o.indexOf('function trackWalker()') + 600)), 'the camera only follows walks that allow it');
chk(/w\.follow !== false && followOn && w\.li === 0 && sg\.floor !== curFloor/.test(o), 'a floor switch only happens for walks that allow following');
var sw = o.slice(o.indexOf('function startWalk(h)'), o.indexOf('walks.push(w); return w;'));
chk(!/follow\s*:/.test(sw), 'real handoff walks do not set follow, so they still follow as before');
chk(!/startWalk\([^)]*ambient: true[^)]*follow:\s*true/.test(o), 'no ambient walk asks to follow');
console.log(fails ? 'ambient-nofollow-test FAIL ' + fails + ' of ' + n : 'ambient-nofollow-test PASS ' + n + ' checks'); process.exitCode = fails ? 1 : 0;
