/* Run: node tests/tv9-test.js   (TVBAD=1..8 must FAIL)
   Floor 9 has two boards that list everybody working now. 1 the old Reem/Owner list is back, 2 the second board is missing, 3 a stale feed still shows people, 4 a task title with no fresh step is shown. */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.TVBAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var s = fs.readFileSync(path.join(__dirname, '../next/office-next.js'), 'utf8');
if (bad === '1') { s = s.replace('var all = n === 9 ? nowWorking() : null,', 'var all = n === 9 ? [staffBy.reem, staffBy.owner] : null,'); }
if (bad === '2') { s = s.replace('var two = n === 9;', 'var two = false;').replace('two = n === 9;', 'two = false;'); }
if (bad === '3') { s = s.replace('if (!feedFresh()) { return out; }', ''); }
if (bad === '4') { s = s.replace(' && Date.now() - Date.parse(c[j].at || \'\') <= 7200000', ''); }
if (bad === '5') { s = s.replace('tvPage = tvPage ? 0 : 1;', ''); }
chk(/var all = n === 9 \? nowWorking\(\) : null/.test(s) && !/var list = n === 9 \? \[staffBy\.reem, staffBy\.owner\]/.test(s), 'floor 9 lists everybody working now, not Reem and the owner');
chk(/two = n === 9/.test(s) && /tvS2 = mk\(1, cx \+ TV_GAP\)/.test(s), 'floor 9 builds a second board beside the first');
chk(/function nowWorking\(\) \{ var out = \[\]; if \(!feedFresh\(\)\) \{ return out; \}/.test(s) && /Date\.now\(\) - u <= 7200000/.test(s), 'a feed older than 2 h shows nobody');
chk(/Date\.now\(\) - Date\.parse\(c\[j\]\.at \|\| ''\) <= 7200000/.test(s), 'a task title is used only while its active step is under 2 h old');
chk(/if \(sf\.dept === 'exec' \|\| !sf\.floor\) \{ return; \} var v = eff\(sf\)/.test(s), 'only running or working people (same 2 h rule as the pills) are listed');
chk(/!ar && hasAr\(out\) \? '' : out/.test(s), 'English mode never shows untranslated Arabic text');
chk(/tvPg.onclick = function \(\) \{ tvPage = tvPage \? 0 : 1; applyPreset\('work'\)/.test(s) && /var bd = tvPage \? tvS2 : tvS/.test(s), 'portrait floor 9 has a pager button that moves the camera to the other board');
if (bad === '6') { s = s.replace('x.actor || (x.bubble && lg && lg.sit ? actors[lg.who] : null)', 'x.actor'); }
chk(/a = x\.actor \|\| \(x\.bubble && lg && lg\.sit \? actors\[lg\.who\] : null\); if \(!a \|\| !a\.grp\.parent\) \{ if \(x\.tagEl\) \{ x\.tagEl\.style\.display = 'none'; \} if \(x\.bubble\) \{ x\.bubble\.style\.display = 'none'; \} return; \} if \(x\.bubble\) \{ pin/.test(s), 'a seated worker bubble (own-desk leg has no walking actor) is pinned above his head; tag and bubble are hidden only while no anchored actor exists, never left floating');
if (bad === '7') { s = s.replace('chainLink(h.prev, h.from) && chainLink(h.from, h.to) ? recvText(h)', 'true ? recvText(h)'); }
if (bad === '8') { s = s.replace('say: chainLink(h.from, h.to) ? takeText(A, B) : workText(), face', 'say: takeText(A, B), face'); }
/* honesty: with feed.tasks empty no bubble may name a task or a person; only a real tasks[].chain a -> b allows it */
chk(/say: h\.ambient \? '' : \(h\.prev && staffBy\[h\.prev\] && chainLink\(h\.prev, h\.from\) && chainLink\(h\.from, h\.to\) \? recvText\(h\) : workText\(\)\)/.test(s), 'a named "got X from P, handing to B" bubble needs a real chain link; otherwise the fixed "working at my desk" phrase');
chk(/say: chainLink\(h\.from, h\.to\) \? takeText\(A, B\) : workText\(\), face/.test(s), 'the board take bubble names a task and the next person only when the feed chain has that link');
(function () { var m = /function chainLink\(a, b\) \{[\s\S]*?\n  \}\n/.exec(s); chk(!!m, 'chainLink exists'); if (!m) { return; }
  var mk = function (feed) { return new Function('feed', m[0] + '; return chainLink;')(feed); };
  chk(mk({ tasks: [] })('a', 'b') === null && mk({})('a', 'b') === null && mk(null)('a', 'b') === null, 'empty or missing feed.tasks gives no named link');
  var f = { tasks: [{ title: 'T', chain: [{ who: 'a' }, { who: 'b' }, { who: 'c' }] }] }, cl = mk(f);
  chk(cl('a', 'b') && cl('b', 'c') && !cl('a', 'c') && !cl('b', 'a'), 'only consecutive chain steps in order are named links'); })();
console.log(fails ? 'tv9-test FAIL ' + fails + ' of ' + n : 'tv9-test PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
