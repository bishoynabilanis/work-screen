/* node tests/roster-test.js : only the real agents are on the screen, state comes from their last activity, mutants must fail. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm'), fails = 0;
function chk(c, m) { if (!c) { fails++; console.log('FAIL: ' + m); } else { console.log('ok   ' + m); } }
function load(src) { var ctx = { module: { exports: {} }, self: {}, Date: Date, Array: Array, Object: Object }; ctx.exports = ctx.module.exports; vm.runInNewContext(src, ctx); return ctx.module.exports; }
var rsrc = fs.readFileSync(path.join(__dirname, '../next/roster.js'), 'utf8'), lsrc = fs.readFileSync(path.join(__dirname, '../next/live.js'), 'utf8');
function run(R, L, fix) {
  var feed = JSON.parse(fs.readFileSync(path.join(__dirname, '../feed.json'), 'utf8')), list = JSON.parse(fs.readFileSync(path.join(__dirname, '../next/agents.json'), 'utf8'));
  var now = Date.parse('2026-12-11T22:44:00Z'); if (fix) list = fix(list, now); var o = R.build(feed, list, now), r = {};
  r.n = o.staff.length; r.working = o.staff.filter(function (s) { return s.state === 'running'; }).length; r.idle = o.staff.filter(function (s) { return !s.state; }).map(function (s) { return s.name; });
  r.persona = o.staff.some(function (s) { return /^[cdjmqrstv]\d+$/.test(s.id); }); r.handoffs = o.handoffs.length + o.tasks.length;
  r.names = o.staff.map(function (s) { return s.name; }); r.byFloor = {}; o.staff.forEach(function (s) { r.byFloor[s.dept] = (r.byFloor[s.dept] || 0) + 1; });
  var l = JSON.parse(JSON.stringify(o)); L.overlay(l, [JSON.stringify({ event: 'message', time: now / 1000, message: JSON.stringify({ id: 'yasmin', state: 'work' }) })], now); r.liveAlso = (l.also || []).length;
  r.upd = o.updated; r.stale = R.build(feed, list, Date.parse('2026-12-12T01:14:00Z')); return r;
}
var r = run(load(rsrc), load(lsrc));
chk(r.n === 25, 'exactly the 25 real agents are staff (' + r.n + ')'); chk(r.persona === false, 'no feed persona (c1, r2, q7 ...) is on screen');
chk(r.working === 13 && r.idle.length === 12, 'working = last activity under 2 h (13 working, idle: ' + r.idle.join(', ') + ')');
chk(['Ibrahim', 'Ryan', 'B2', 'Sherif'].every(function (n) { return r.names.indexOf(n) >= 0; }), 'real names show as labels (Ibrahim, Ryan, B2, Sherif)');
chk(r.handoffs === 0, 'no persona handoffs or tasks carried over'); chk(r.liveAlso === 0, 'the old live stream adds no names in roster mode');
chk(r.stale.staff.every(function (s) { return !s.state; }), 'two hours later nobody is working');
chk(Object.keys(r.byFloor).length === 8, 'all eight floors have seats');
chk(!/agent-01/.test(fs.readFileSync(path.join(__dirname, '../next/agents.json'), 'utf8') + rsrc), 'no internal agent id in the public agents.json or roster.js');
var o = fs.readFileSync(path.join(__dirname, '../next/office-next.js'), 'utf8');
chk(/if \(!f\.roster\) \{ staffBy\.owner =/.test(o), 'the owner seat is not created in roster mode');
chk(/NextRoster\.load\(f\)/.test(o) && /NextRoster\.load\(f\)/.test(fs.readFileSync(path.join(__dirname, '../next/combined.html'), 'utf8')), 'both fetch paths go through the roster');
/* fixture: every agent active exactly 3 h before now - inside a 9 h window, outside the real 2 h one, independent of live data */
function active3h(list, now) { return list.map(function (a) { var c = JSON.parse(JSON.stringify(a)); c.last_active = new Date(now - 3 * 3600 * 1000).toISOString(); return c; }); }
var fx = run(load(rsrc), load(lsrc), active3h); chk(fx.n === 25 && fx.working === 0 && fx.stale.staff.every(function (s) { return !s.state; }), 'fixture alone stays idle under the real 2 h window');
/* mutants */
function mut(name, rs, ls, fix) { var m = run(load(rs), load(ls), fix); var bad = m.n !== 25 || m.persona || m.working !== 13 || m.liveAlso !== 0 || m.stale.staff.some(function (s) { return s.state; }); chk(bad, 'mutant "' + name + '" is caught'); }
mut('2 h window becomes 9 h', rsrc.replace('2 * 3600 * 1000', '9 * 3600 * 1000'), lsrc, active3h);
mut('live overlay not skipped', rsrc, lsrc.replace('if (feed && feed.roster) {', 'if (false) {'));
mut('feed personas kept as staff', rsrc.replace('staff: staff, handoffs', 'staff: staff.concat(feed.staff), handoffs'), lsrc);
console.log(fails ? 'roster-test FAIL ' + fails : 'roster-test PASS'); process.exit(fails ? 1 : 0);
