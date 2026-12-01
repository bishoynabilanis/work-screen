/* Run: node tests/carry-follow-test.js   (CFBAD=1..5 must FAIL)
   1 the follow camera only tracks the first leg of a cycle (loses the walker while he carries), 2 it frames only the walker (not the desk he walks to),
   3 the carried item is the old flat slab at 1.0 m instead of an upright folder at the chest. */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.CFBAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var s = fs.readFileSync(path.join(__dirname, '../next/office-next.js'), 'utf8');
if (bad === '1') { s = s.replace('!x.done && x.actor && x.follow !== false && x.pts', 'x.li === 0 && x.actor && x.follow !== false && x.pts && !x.hold'); }
if (bad === '2') { s = s.replace('if (dt2 && w.cycle)', 'if (false)'); }
if (bad === '3') { s = s.replace('m.position.set(0, 1.33, 0.4)', 'm.position.set(0, 1.0, 0.42)'); }
if (bad === '4') { s = s.replace('w.turned = ta', 'w.turned = null'); }
if (bad === '5') { s = s.replace('if (ta && (lg.stwork || lg.deliver) && ta !== pa)', 'if (false)'); }
chk(/if \(ta && \(lg\.stwork \|\| lg\.deliver\) && ta !== pa\)/.test(s) && /w\.turned = ta/.test(s), 'at the handoff the visitor and the seated worker turn to face each other');
chk(/if \(w\.turned\) \{ if \(w\.turned\.slot\) \{ placeSeated\(w\.turned, w\.turned\.slot\)/.test(s), 'the seated worker is turned back to his desk when the leg ends');
chk(/1\.05/.test(s), 'the visitor stops beside the seat, not behind it');
chk(/walks\.forEach\(function \(x\) \{ if \(!w && !x\.done && x\.actor && x\.follow !== false && x\.pts\)/.test(s), 'the follow camera tracks the walker on every leg of the cycle, including carrying and working at the desk');
chk(/if \(dt2 && w\.cycle\)/.test(s) && /mx = \(p\.x \+ dt2\.x\) \/ 2/.test(s), 'the follow camera frames the walker and the desk he goes to');
var c = s.match(/function carry\(a, on\) \{[^\n]*\}/)[0], pos = c.match(/m\.position\.set\(0, ([\d.]+), ([\d.]+)\)/);
chk(pos && +pos[1] >= 1.25 && +pos[1] <= 1.45 && +pos[2] >= 0.35 && +pos[2] <= 0.5 && /m\.rotation\.x = -1\.[0-9]+/.test(c), 'the carried item is held upright in front of the chest (centre 1.25 to 1.45 m high, 0.35 to 0.5 m forward), hands at its lower sides: ' + (pos && pos.slice(1)));
chk(/0xd9b66c/.test(c) && /BoxGeometry\(0\.28, 0\.022, 0\.36\)/.test(c), 'the carried item is a manila folder with sheets, folder width fits between the hands (0.28 m)');
console.log(fails ? 'carry-follow-test FAIL ' + fails + ' of ' + n : 'carry-follow-test PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
