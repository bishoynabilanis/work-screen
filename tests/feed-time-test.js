/* update-feed.js writes one time format (UTC, Z). Run: node tests/feed-time-test.js */
var path = require('path'), fs = require('fs'), U = require(path.join(__dirname, '..', 'scripts', 'update-feed.js')), fails = 0;
function chk(c, m) { if (c) { console.log('PASS ' + m); } else { console.log('FAIL ' + m); fails++; } }
var f = { updated: '2026-12-01T07:02:08Z', staff: [{ id: 'a', time: '2026-11-26T17:56:00+04:00' }, { id: 'b', time: '2026-12-01T07:00:09Z' }, { id: 'c', time: '' }, { id: 'd' }, { id: 'e', time: 'garbage' }], tasks: [{ id: 't', chain: [{ who: 'a', at: '2026-11-27T13:16:35+04:00' }, { who: 'b', at: '' }] }] };
var r = U.normalizeTimes(f);
chk(r.changed, 'offset times change');
chk(r.feed.staff[0].time === '2026-11-26T13:56:00Z', '+04:00 becomes the same instant in Z');
chk(r.feed.tasks[0].chain[0].at === '2026-11-27T09:16:35Z', 'chain at normalized');
chk(r.feed.staff[1].time === f.staff[1].time && r.feed.updated === f.updated, 'Z times untouched');
chk(r.feed.staff[2].time === '' && !('time' in r.feed.staff[3]) && r.feed.staff[4].time === 'garbage', 'empty, missing and unparseable stay as they are (no invented times)');
chk(f.staff[0].time === '2026-11-26T17:56:00+04:00', 'input not mutated');
var r2 = U.normalizeTimes(r.feed);
chk(!r2.changed && JSON.stringify(r2.feed) === JSON.stringify(r.feed), 'second pass changes nothing');
var real = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'feed.json'), 'utf8')), rr = U.normalizeTimes(real);
chk(JSON.stringify(rr.feed).indexOf('+04:00') < 0, 'real feed.json has no +04:00 after normalizing');
chk(rr.feed.staff.every(function (s, i) { var a = Date.parse(s.time), b = Date.parse(real.staff[i].time); return a === b || (a !== a && b !== b); }), 'real feed: every instant unchanged');
chk(/normalizeTimes\(c\.feed\)/.test(fs.readFileSync(path.join(__dirname, '..', 'scripts', 'update-feed.js'), 'utf8')), 'the runner applies it before writing');
console.log(fails ? 'FAIL ' + fails : '0 FAIL'); process.exit(fails ? 1 : 0);
