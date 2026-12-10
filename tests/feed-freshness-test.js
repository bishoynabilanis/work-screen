/* Feed freshness classifier test. Run: node tests/feed-freshness-test.js   (FEED_BAD=1..5 must FAIL)
   Guards the two-clock split: generatedAt (generation; fetched from the live URL it also proves publication) versus
   updated (newest worker activity). Quiet-but-live must never read as stale, and a stale pipeline must never read as live.
   BAD: 1 activity clock used as the generation clock  2 threshold 10x  3 missing marker reported live
        4 unreachable feed reported quiet  5 quiet-but-live merged into live */
'use strict';
var fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), bad = process.env.FEED_BAD, fails = 0;
function chk(c, m) { if (c) { console.log('PASS ' + m); } else { console.log('FAIL ' + m); fails++; } }
function rep(s, a, b) { if (s.indexOf(a) < 0) { throw new Error('bad-mode anchor missing: ' + a); } return s.replace(a, b); }
var src = fs.readFileSync(path.join(root, 'scripts', 'feed-freshness.js'), 'utf8');
if (bad === '1') { src = rep(src, 'var gen = parseT(o.generatedAt);', 'var gen = parseT(o.updated);'); }
if (bad === '2') { src = rep(src, '45 * 60000', '450 * 60000'); }
if (bad === '3') { src = rep(src, "if (!gen) { return { state: 'stale'", "if (!gen) { return { state: 'live'"); }
if (bad === '4') { src = rep(src, "state: 'unavailable'", "state: 'quiet-live'"); }
if (bad === '5') { src = rep(src, "state: 'quiet-live'", "state: 'live'"); }
var F = new Function('module', src + '; return module.exports;')({ exports: {} });
var NOW = Date.parse('2026-12-10T18:00:00Z');
function at(minAgo) { return new Date(NOW - minAgo * 60000).toISOString(); }
chk(F.classify({ fetched: true, generatedAt: at(2), updated: at(5), nowMs: NOW }).state === 'live', 'fresh generation + fresh activity = live');
chk(F.classify({ fetched: true, generatedAt: at(3), updated: at(180), nowMs: NOW }).state === 'quiet-live', 'fresh generation + 3 h old activity = quiet-but-live, NOT stale');
chk(F.classify({ fetched: true, generatedAt: at(120), updated: at(5), nowMs: NOW }).state === 'stale', 'generation 2 h old = stale even when the activity stamp looks fresh');
chk(F.classify({ fetched: false, nowMs: NOW }).state === 'unavailable', 'failed fetch = unavailable, never a freshness verdict');
chk(F.classify({ fetched: true, updated: at(5), nowMs: NOW }).state === 'stale', 'no generation marker (legacy file) = stale, conservatively');
var edge = F.classify({ fetched: true, generatedAt: at(46), updated: at(46), nowMs: NOW });
chk(edge.state !== 'live' && edge.state !== 'quiet-live', 'just past the 45 min threshold is stale, not live');
chk(F.classify({ fetched: true, generatedAt: at(44), updated: at(44), nowMs: NOW }).state === 'live', 'just inside the 45 min threshold is live');
var uf = fs.readFileSync(path.join(root, 'scripts', 'update-feed.js'), 'utf8');
chk(/^ *nz\.feed\.generatedAt = new Date\(\)/m.test(uf), 'the runner stamps generatedAt at generation time');
var U = require(path.join(root, 'scripts', 'update-feed.js'));
var r = U.apply({ updated: '2026-12-10T10:00:00Z', generatedAt: '2026-12-10T17:58:00Z', staff: [] }, [], NOW);
chk(r.feed.generatedAt === '2026-12-10T17:58:00Z', 'apply() preserves a pre-set generatedAt and never moves it (activity path untouched)');
var real = JSON.parse(fs.readFileSync(path.join(root, 'feed.json'), 'utf8'));
chk(isFinite(Date.parse(real.generatedAt)), 'the shipped feed.json carries a readable generatedAt');
console.log(fails ? 'FAIL ' + fails : '0 FAIL'); process.exit(fails ? 1 : 0);
