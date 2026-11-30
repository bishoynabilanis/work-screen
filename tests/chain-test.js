/* Task chain test (new screen). Run: node tests/chain-test.js   (CHAIN_BAD=1..5 must FAIL)
   1 titles with links or free text accepted, 2 unknown person kept, 3 unknown role accepted, 4 a "say" line copied into feed.json, 5 a reviewer hop leaves the reviewer active */
'use strict';
var fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), bad = process.env.CHAIN_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var src = fs.readFileSync(path.join(root, 'scripts/update-feed.js'), 'utf8');
if (bad === '1') { src = src.replace("var TITLE_OK = /^[\\u0600-\\u06FFA-Za-z0-9 ]{2,40}$/;", 'var TITLE_OK = /^.{2,200}$/;'); }
if (bad === '2') { src = src.replace("if (!from || !to || from === to || from === 'owner') { return; }\n    var t = by", "if (!from) { from = h.from; } if (!to) { to = h.to; }\n    var t = by"); }
if (bad === '3') { src = src.replace("if (typeof b.role !== 'string' || !(b.role in ROLES) && b.role !== 'owner') { return; }", "if (typeof b.role !== 'string') { return; }"); }
if (bad === '4') { src = src.replace("var next = { id: id, title: t.title, chain: t.chain }", "var next = { id: id, title: t.title, say: t.say, chain: t.chain }").replace("out.push({ ms: m.time * 1000, task: b.task,", "out.push({ say: b.say, ms: m.time * 1000, task: b.task,").replace("t.last = h.ms;", "t.last = h.ms; t.say = h.say;"); }
if (bad === '5') { src = src.replace("e.state = 'done'; e.at =", "e.state = 'active'; e.at ="); }
var mod = { exports: {} }; new Function('module', 'require', '__dirname', 'process', src.replace(/if \(require\.main === module\)[\s\S]*$/, ''))(mod, require, root + '/scripts', process);
var U = mod.exports, T0 = Date.parse('2026-11-30T10:00:00Z');
function line(o, off) { return JSON.stringify({ id: 'm' + Math.random(), time: Math.floor((T0 + (off || 0)) / 1000), event: 'message', message: JSON.stringify(o) }); }
var feed = JSON.parse(fs.readFileSync(path.join(root, 'feed.json'), 'utf8')); feed.tasks = [];
var staff = feed.staff;
/* roster facts the new screen relies on */
chk(feed.departments.length === 8 && feed.departments.every(function (d) { return d.floor >= 1 && d.floor <= 8; }) && new Set(feed.departments.map(function (d) { return d.floor; })).size === 8, 'eight departments, one floor each, 1 to 8');
chk(staff.every(function (s) { return s.g === 'f' || s.g === 'm'; }) && feed.assistant.g === 'f', 'every person has g f or m, Reem is f');
chk(feed.departments.filter(function (d) { return d.id === 'trend'; })[0].floor === 1 && feed.departments.filter(function (d) { return d.id === 'qa'; })[0].floor === 8, 'trend radar on floor 1, QA on floor 8');
var id1 = staff[0].id, id2 = staff[1].id, id3 = staff[2].id;
var txt = [
  line({ task: 'pkg47-quake', job: 'مقال الزلزال', from: id1, to: id2, role: 'maker', state: 'done' }, 0),
  line({ task: 'pkg47-quake', from: id2, to: id3, role: 'review1', state: 'done' }, 60000),
  line({ task: 'pkg47-quake', from: id3, to: 'reem', role: 'review2', state: 'done' }, 120000),
  line({ task: 'pkg47-quake', from: 'reem', to: 'owner', role: 'manager', state: 'done' }, 180000)
].join('\n');
var hops = U.parseHops(txt); chk(hops.length === 4, 'four good hop lines are read');
var r = U.applyChain(feed, hops, T0 + 600000), t = r.feed.tasks[0];
chk(r.changed && r.feed.tasks.length === 1 && t.id === 'pkg47-quake' && t.title === 'مقال الزلزال', 'one task with its plain title');
chk(t.chain.map(function (e) { return e.role; }).join() === 'maker,review1,review2,manager,owner', 'chain order: maker, review1, review2, Reem, owner');
chk(t.chain.map(function (e) { return e.who; }).join() === [id1, id2, id3, 'reem', 'owner'].join(), 'who is on each step');
chk(t.chain.map(function (e) { return e.state; }).join() === 'done,done,done,done,active', 'every step done, the owner step waits (active)');
chk(t.chain[0].at === '2026-11-30T10:00:00Z' && t.chain[4].at === '', 'done steps carry their time, the waiting step has none');
chk(!('say' in t) && !JSON.stringify(r.feed.tasks).match(/say|msg|text/), 'no free-text field in tasks');
/* mid-chain state */
var r2 = U.applyChain(feed, U.parseHops(txt.split('\n').slice(0, 2).join('\n')), T0 + 600000).feed.tasks[0];
chk(r2.chain.map(function (e) { return e.state; }).join() === 'done,done,active' && r2.chain[2].who === id3 && r2.chain[2].role === 'review2', 'after review1 the next reviewer is active as review2');
/* rerun on the same stream changes nothing */
chk(!U.applyChain(r.feed, hops, T0 + 600000).changed, 'the same stream again is unchanged');
/* refused lines */
function none(o, m) { chk(U.applyChain(feed, U.parseHops(line(o)), T0 + 600000).feed.tasks.length === 0, m); }
none({ task: 'a1', from: id1, to: 'nobody-here', role: 'maker' }, 'an unknown recipient drops the hop');
none({ task: 'a1', from: 'nobody-here', to: id2, role: 'maker' }, 'an unknown sender drops the hop');
none({ task: 'a1', from: id1, to: id2, role: 'boss' }, 'an unknown role is refused');
none({ task: 'A b/../x', from: id1, to: id2, role: 'maker' }, 'a task id that is not a plain slug is refused');
none({ task: 'a1', from: 'owner', to: id2, role: 'maker' }, 'a hop from the owner is refused');
none({ task: 'a1', from: id1, to: id1, role: 'maker' }, 'a hop to yourself is refused');
var tt = U.applyChain(feed, U.parseHops(line({ task: 'a2', job: 'see https://x.test/?k=1 @me', from: id1, to: id2, role: 'maker', say: 'كلام حر' })), T0 + 600000).feed.tasks[0];
chk(tt && tt.title === '' && !('say' in tt) && !JSON.stringify(tt).match(/x\.test|كلام حر/), 'a title with a link is dropped and a say line is never copied');
var many = []; for (var i = 0; i < 40; i++) { many.push(line({ task: 'k' + i, from: id1, to: id2, role: 'maker' }, i * 1000)); }
chk(U.applyChain(feed, U.parseHops(many.join('\n')), T0 + 600000).feed.tasks.length === 30, 'at most 30 tasks are kept');
console.log(fails ? 'chain-test FAIL ' + fails + ' of ' + n : 'chain-test PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
