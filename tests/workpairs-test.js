/* Run: node tests/workpairs-test.js. Handoff rule: a giver hands only to the next person on a task chain; a free task pair walks first; with none, the background chain still walks. */
var W = require('../next/workcycle.js'), bad = 0, n = 0;
function c(ok, m) { n++; if (!ok) { bad++; console.log('FAIL: ' + m); } }
var staff = [{ id: 'a', floor: 1, running: true }, { id: 'b', floor: 1, running: true }, { id: 'c', floor: 1, running: true }];
c(W.tick({ next: 0 }, 1e9, { staff: staff, curFloor: 1, busy: {}, active: 0, pairs: [] }) !== null, 'no pairs: the background chain still walks (live office)');
var r = W.tick({ next: 0 }, 1e9, { staff: staff, curFloor: 1, busy: {}, active: 0, pairs: [{ from: 'a', to: 'c' }], rnd: function () { return 0; } });
c(r && r.from === 'a' && r.to === 'c', 'walks exactly the task pair (a to c, not the next id b)');
var r2 = W.tick({ next: 0 }, 1e9, { staff: staff, curFloor: 1, busy: { c: true }, active: 0, pairs: [{ from: 'a', to: 'c' }] }); c(!r2 || r2.to !== 'c', 'busy receiver is skipped');
var r3 = W.tick({ next: 0 }, 1e9, { staff: staff, curFloor: 5, busy: {}, active: 0, pairs: [{ from: 'a', to: 'c' }] }); c(!r3 || r3.from !== 'a' || r3.to !== 'c', 'pair not on the viewed floor is not walked');
var on = require('fs').readFileSync(__dirname + '/../next/office-next.js', 'utf8');
c(/pairs: tp \}/.test(on) && /var WANDER_OFF = true;/.test(on) && /if \(el\) \{ return \[\{ floor: fa, kind: 'eleave'/.test(on), 'office uses task pairs, wandering is off, lift for every floor change');
console.log(bad ? 'workpairs-test FAIL ' + bad + ' of ' + n : 'workpairs-test PASS ' + n + ' checks'); process.exit(bad ? 1 : 0);
