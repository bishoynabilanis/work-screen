/* New screen panel logic. Run: node tests/next-ui-test.js   (NEXTUI_BAD=1..6 must FAIL)
   1 chat shows a free "say" field, 2 a finished owner step counts as waiting, 3 a stale running person shows as running, 4 no-reviewer label missing,
   5 org chart not in floor order, 6 an unknown person's step shows in the chat */
'use strict';
var fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), bad = process.env.NEXTUI_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var src = fs.readFileSync(path.join(root, 'next/ui-core.js'), 'utf8');
if (bad === '1') { src = src.replace("text: phrase(e.role, c[i + 1].who)", "text: e.say || phrase(e.role, c[i + 1].who)"); }
if (bad === '2') { src = src.replace("l.who === 'owner' && l.state === 'active'; });\n  }\n  function hasReviewer", "l.who === 'owner'; });\n  }\n  function hasReviewer"); }
if (bad === '3') { src = src.replace("|| nowMs - t > STALE_MS && s.state === 'running'", ""); }
if (bad === '4') { src = src.replace("reviewer: hasReviewer(t) ? '' : 'لسه مفيش مراجع'", "reviewer: ''"); }
if (bad === '5') { src = src.replace(".sort(function (a, b) { return (a.floor || 99) - (b.floor || 99); })", ""); }
if (bad === '6') { src = src.replace("if (!from || !to) { return; }", ""); }
var mod = { exports: {} }; new Function('module', 'self', src)(mod, undefined); var C = mod.exports;
var NOW = Date.parse('2026-11-30T10:00:00Z');
var feed = { assistant: { name: 'ريم', title: 'المديرة' }, departments: [{ id: 'qa', name: 'قسم المراجعة', floor: 8 }, { id: 'trend', name: 'قسم تريند', floor: 1 }],
  staff: [{ id: 'a', name: 'سلمى', title: 'كاتبة', dept: 'trend', level: 'specialist', state: 'running', time: '2026-11-30T09:30:00Z' }, { id: 'b', name: 'ليلى', title: 'رئيسة', dept: 'trend', level: 'lead', state: 'running', time: '2026-11-28T09:30:00Z' }, { id: 'c', name: 'منى', title: 'مراجعة', dept: 'qa', level: 'specialist', state: 'done', time: '2026-11-30T09:00:00Z' }, { id: 'd', name: 'عمر', title: 'بدون', dept: 'qa', level: 'specialist', state: 'unknown' }],
  tasks: [
    { id: 't1', title: 'كاتبة', chain: [{ who: 'a', role: 'maker', state: 'done', at: '2026-11-30T09:00:00Z', say: 'نص حر' }, { who: 'c', role: 'review1', state: 'done', at: '2026-11-30T09:10:00Z' }, { who: 'reem', role: 'manager', state: 'done', at: '2026-11-30T09:20:00Z' }, { who: 'owner', role: 'manager', state: 'active', at: '' }] },
    { id: 't2', title: 'بدون', chain: [{ who: 'd', role: 'maker', state: 'done', at: '2026-11-30T09:40:00Z' }, { who: 'reem', role: 'manager', state: 'active', at: '' }] },
    { id: 't4', title: 'ب', chain: [{ who: 'a', role: 'maker', state: 'done', at: '2026-11-30T08:00:00Z' }, { who: 'owner', role: 'manager', state: 'done', at: '2026-11-30T08:30:00Z' }] },
    { id: 't3', title: 'x', chain: [{ who: 'a', role: 'maker', state: 'done', at: '2026-11-30T09:50:00Z' }, { who: 'ghost', role: 'review1', state: 'active', at: '' }] }
  ] };
var lines = C.chatLines(feed);
chk(lines.length === 5, 'five chat lines from the finished steps with a next person (' + lines.length + ')');
chk(lines[0].text === 'خلّصت وسلّمت لريم' && lines[0].fromName === 'عمر' && lines[0].toName === 'ريم', 'newest line: عمر finished and gave it to ريم');
chk(lines.some(function (l) { return l.fromName === 'ريم' && l.toName === 'بيشوي' && l.text === 'جاهز لبيشوي، مستني قرارك'; }), 'Reem to the owner uses the fixed ready phrase');
chk(lines.some(function (l) { return l.fromName === 'سلمى' && l.toName === 'منى' && l.text === 'خلّصت وسلّمت للمراجعة'; }), 'maker to reviewer uses the fixed hand-over phrase');
chk(lines.some(function (l) { return l.fromName === 'منى' && l.toName === 'ريم' && l.text === 'راجعت وسلّمت لريم'; }), 'reviewer to Reem uses the fixed review phrase');
chk(!JSON.stringify(lines).match(/نص حر/), 'a free "say" field is never shown');
chk(!lines.some(function (l) { return l.to === 'ghost'; }), 'a step to an unknown person is not shown');
chk(C.waitingForOwner(feed).length === 1 && C.waitingForOwner(feed)[0].id === 't1', 'one task waits for the owner: t1');
var wl = C.workLog(feed);
chk(wl.filter(function (x) { return x.id === 't1'; })[0].status === 'مستني قرار بيشوي' && wl.filter(function (x) { return x.id === 't1'; })[0].reviewer === '', 't1 waits for Bishoy and has a reviewer');
chk(wl.filter(function (x) { return x.id === 't2'; })[0].reviewer === 'لسه مفيش مراجع', 't2 has no reviewer step: plain label');
chk(wl.filter(function (x) { return x.id === 't2'; })[0].status === 'عند ريم', 't2 is at Reem');
var o = C.orgTree(feed, NOW);
chk(o.departments.map(function (d) { return d.floor; }).join() === '1,8', 'departments in floor order');
chk(o.departments[0].people[0].name === 'ليلى', 'lead first in a department');
var by = {}; o.departments.forEach(function (d) { d.people.forEach(function (p) { by[p.id] = p; }); });
chk(by.a.stateText === 'شغّال' && by.c.stateText === 'خلّص', 'fresh states in plain words');
chk(by.b.stateText === 'مفيش تحديث' && by.b.state === 'unknown', 'a person who said running two days ago shows no update, not running');
chk(by.d.stateText === 'مفيش تحديث', 'a person with no state shows no update');
console.log(fails ? 'next-ui-test FAIL ' + fails + ' of ' + n : 'next-ui-test PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
