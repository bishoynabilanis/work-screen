/* post-hop builds only lines the feed updater accepts, and a posted hop becomes a task chain in feed.json (the walk source). No network. */
'use strict';
var assert = require('assert'), U = require('../scripts/update-feed.js'), P = require(process.env.POSTHOP_MODULE || '../scripts/post-hop.js'), feed = JSON.parse(require('fs').readFileSync(__dirname + '/../feed.json', 'utf8'));
var ids = feed.staff.map(function (s) { return s.id; }), maker = ids[0], rev = ids[1];
var ok = P.build('post-1', maker, rev, 'maker'); assert(ok, 'valid maker hop builds');
assert.deepEqual(Object.keys(JSON.parse(ok)).sort(), ['from', 'role', 'state', 'task', 'to'], 'only the five fixed fields');
var wire = JSON.stringify({ event: 'message', message: ok, time: Date.parse('2026-12-01T05:00:00Z') / 1000 });
var out = U.applyChain({ staff: feed.staff, tasks: [] }, U.parseHops(wire), Date.parse('2026-12-01T05:01:00Z'));
assert(out.changed && out.feed.tasks.length === 1, 'task appears'); var c = out.feed.tasks[0].chain;
assert(c[0].who === maker && c[0].state === 'done' && c[1].who === rev && c[1].state === 'active', 'maker done, reviewer active');
['bad slug!', '', 'A B', '../x'].forEach(function (t) { assert.strictEqual(P.build(t, maker, rev, 'maker'), null, 'rejects task ' + t); });
assert.strictEqual(P.build('post-1', maker, rev, 'boss'), null, 'rejects unknown role'); assert.strictEqual(P.build('post-1', maker, maker, 'maker'), null, 'rejects self-hop'); assert.strictEqual(P.build('post-1', '', rev, 'maker'), null, 'rejects missing person');
console.log('PASS post-hop: fixed fields only, becomes a chain, rejects bad slug, role, self-hop, missing person');
