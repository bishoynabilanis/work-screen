/* New screen panel logic. Run: node tests/next-ui-test.js   (NEXTUI_BAD=1..19 must FAIL)
   7 review phrase says approved, 8 meeting says running when the hook failed, 9 old done and waiting states stay, 10 waiting panel uses fixed text instead of the last step's person, 11 work log shows a percent
   1 chat shows a free "say" field, 2 a finished owner step counts as waiting, 3 a stale running person shows as running, 4 no-reviewer label missing,
   5 org chart not in floor order, 6 an unknown person's step shows in the chat */
'use strict';
var fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), bad = process.env.NEXTUI_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var src = fs.readFileSync(path.join(root, 'next/ui-core.js'), 'utf8');
if (bad === '1') { src = src.replace("text: phrase(e.role, c[i + 1].who)", "text: e.say || phrase(e.role, c[i + 1].who)"); }
if (bad === '2') { src = src.replace("return l && l.who === 'owner' && l.state === 'active'; });", "return l && l.who === 'owner'; });"); }
if (bad === '20') { src = src.replace("(s.state === 'done' || s.state === 'blocked' ? STALE_MS : LIVE_MS)", 'STALE_MS'); }
if (bad === '3') { src = src.replace("(s.state === 'done' || s.state === 'blocked' ? STALE_MS : LIVE_MS)", 'Infinity'); }
if (bad === '4') { src = src.replace("reviewer: hasReviewer(t) ? '' : 'لسه مفيش مراجع'", "reviewer: ''"); }
if (bad === '5') { src = src.replace(".sort(function (a, b) { return (a.floor || 99) - (b.floor || 99); })", ""); }
if (bad === '6') { src = src.replace("if (!from || !to) { return; }", ""); }
if (bad === '7') { src = src.replace("return 'راجعت وسلّمت للي بعدي';", "return 'راجعت واعتمدت وسلّمت للي بعدي';"); }
if (bad === '8') { src = src.replace("if (result === false) { return 'اتبعت للمشهد'; }", "if (result === false) { return 'الاجتماع شغّال'; }"); }
if (bad === '9') { src = src.replace("s.state === 'done' || s.state === 'blocked' ?", "s.state === 'done' ?"); }
if (bad === '10') { src = src.replace("from: prev ? nameOf(feed, prev.who) : ''", "from: 'ريم'"); }
if (bad === '11') { src = src.replace("doneText: dn ? 'خلّص ' + dn +", "doneText: dn ? Math.round(dn / c.length * 100) + '%' +"); }
if (bad === '12') { src = src.replace("if (result === 'none') { return 'الاجتماع مش متاح لسه'; }", ''); }
if (bad === '13') { src = src.replace("if (typeof f !== 'function') { return 'none'; }", "if (typeof f !== 'function') { return true; }"); }
if (bad === '14') { src = src.replace("catch (e) { return false; }", "catch (e) { return true; }"); }
if (bad === '15') { src = src.replace("var mk = c.filter(function (e) { return e.role === 'maker'; })[0];", "var mk = c[c.length - 1];"); }
if (bad === '16') { src = src.replace("(hooks && hooks[name]) || (scene && scene[name])", "(scene && scene[name]) || (hooks && hooks[name])"); }
if (bad === '17') { src = src.replace("holderId: l && l.state === 'active' ? l.who : (mk ? mk.who : '')", "holderId: mk ? mk.who : ''"); }
if (bad === '18') { src = src.replace("holderId: l && l.state === 'active' ? l.who :", "holderId: l ? l.who :"); }
if (bad === '19') { src = src.replace("name: DEPT_LABEL[d.id] || d.name,", "name: d.name,"); }
var mod = { exports: {} }; new Function('module', 'self', src)(mod, undefined); var C = mod.exports;
var NOW = Date.parse('2026-11-30T10:00:00Z');
var feed = { assistant: { name: 'ريم', title: 'المديرة' }, departments: [{ id: 'qa', name: 'قسم المراجعة', floor: 8 }, { id: 'trend', name: 'قسم تريند', floor: 1 }],
  staff: [{ id: 'a', name: 'سلمى', title: 'كاتبة', dept: 'trend', level: 'specialist', state: 'running', time: '2026-11-30T09:30:00Z' }, { id: 'b', name: 'ليلى', title: 'رئيسة', dept: 'trend', level: 'lead', state: 'running', time: '2026-11-28T09:30:00Z' }, { id: 'c', name: 'منى', title: 'مراجعة', dept: 'qa', level: 'specialist', state: 'done', time: '2026-11-30T09:00:00Z' }, { id: 'd', name: 'عمر', title: 'بدون', dept: 'qa', level: 'specialist', state: 'unknown' }],
  tasks: [
    { id: 't1', title: 'كاتبة', chain: [{ who: 'a', role: 'maker', state: 'done', at: '2026-11-30T09:00:00Z', say: 'نص حر' }, { who: 'c', role: 'review1', state: 'done', at: '2026-11-30T09:10:00Z' }, { who: 'reem', role: 'manager', state: 'done', at: '2026-11-30T09:20:00Z' }, { who: 'owner', role: 'manager', state: 'active', at: '' }] },
    { id: 't2', title: 'بدون', chain: [{ who: 'd', role: 'maker', state: 'done', at: '2026-11-30T09:40:00Z' }, { who: 'reem', role: 'manager', state: 'active', at: '' }] },
    { id: 't4', title: 'ب', chain: [{ who: 'a', role: 'maker', state: 'done', at: '2026-11-30T08:00:00Z' }, { who: 'owner', role: 'manager', state: 'done', at: '2026-11-30T08:30:00Z' }] },
    { id: 't5', title: 'ث', chain: [{ who: 'a', role: 'maker', state: 'done', at: '2026-11-30T08:10:00Z' }, { who: 'owner', role: 'manager', state: 'active', at: '' }] },
    { id: 't3', title: 'x', chain: [{ who: 'a', role: 'maker', state: 'done', at: '2026-11-30T09:50:00Z' }, { who: 'ghost', role: 'review1', state: 'active', at: '' }] }
  ] };
var lines = C.chatLines(feed);
chk(lines.length === 6, 'six chat lines from the finished steps with a next person (' + lines.length + ')');
chk(lines[0].text === 'خلّصت وسلّمت لريم' && lines[0].fromName === 'عمر' && lines[0].toName === 'ريم', 'newest line: عمر finished and gave it to ريم');
chk(lines.some(function (l) { return l.fromName === 'ريم' && l.toName === 'بيشوي' && l.text === 'جاهز لبيشوي، مستني قرارك'; }), 'Reem to the owner uses the fixed ready phrase');
chk(lines.some(function (l) { return l.fromName === 'سلمى' && l.toName === 'منى' && l.text === 'خلّصت وسلّمت للمراجعة'; }), 'maker to reviewer uses the fixed hand-over phrase');
chk(lines.some(function (l) { return l.fromName === 'منى' && l.toName === 'ريم' && l.text === 'راجعت وسلّمت لريم'; }), 'reviewer to Reem uses the fixed review phrase');
chk(!JSON.stringify(lines).match(/نص حر/), 'a free "say" field is never shown');
chk(!lines.some(function (l) { return l.to === 'ghost'; }), 'a step to an unknown person is not shown');
chk(C.waitingForOwner(feed).map(function (x) { return x.id; }).join() === 't1,t5', 'two tasks wait for the owner: t1 and t5');
var wl = C.workLog(feed);
chk(wl.filter(function (x) { return x.id === 't1'; })[0].status === 'مستني قرار بيشوي' && wl.filter(function (x) { return x.id === 't1'; })[0].reviewer === '', 't1 waits for Bishoy and has a reviewer');
chk(wl.filter(function (x) { return x.id === 't2'; })[0].reviewer === 'لسه مفيش مراجع', 't2 has no reviewer step: plain label');
chk(wl.filter(function (x) { return x.id === 't2'; })[0].status === 'عند ريم', 't2 is at Reem');
var o = C.orgTree(feed, NOW);
chk(o.departments.map(function (d) { return d.floor; }).join() === '1,8', 'departments in floor order');
chk(o.departments[0].people[0].name === 'ليلى', 'lead first in a department');
var by = {}; o.departments.forEach(function (d) { d.people.forEach(function (p) { by[p.id] = p; }); });
chk(by.a.stateText === 'شغّال' && by.c.stateText === 'خلّص', 'fresh states in plain words');
chk(by.b.stateText === 'فاضي' && by.b.state === 'unknown', 'a person who said running two days ago shows no update, not running');
chk(by.d.stateText === 'فاضي', 'a person with no state shows no update');
chk(C.phrase('review1', 'x') === 'راجعت وسلّمت للي بعدي' && C.phrase('review1', 'reem') === 'راجعت وسلّمت لريم' && !/اعتمد/.test(JSON.stringify(C.chatLines(feed))), 'review hops say راجعت وسلّمت, never اعتمدت');
chk(C.meetingWord('none', 3) === 'الاجتماع مش متاح لسه' && !/شغّال|اتبعت/.test(C.meetingWord('none', 3)), 'no scene hook: its own word, never running or sent');
chk(C.meetingWord(true, 3) === 'الاجتماع شغّال' && C.meetingWord(false, 3) === 'اتبعت للمشهد' && C.meetingWord(null, 3) === 'ابدأ الاجتماع (3)', 'the meeting button says running only when the hook worked');
var oldfeed = { staff: [{ id: 'w', name: 'و', state: 'waiting', time: '2026-11-26T09:00:00Z' }, { id: 'x', name: 'ي', state: 'done', time: '2026-11-26T09:00:00Z' }], departments: [{ id: 'd', floor: 1 }] };
oldfeed.staff.forEach(function (s) { s.dept = 'd'; });
chk(C.stateWord(oldfeed.staff[0], NOW).key === 'unknown' && C.stateWord(oldfeed.staff[1], NOW).key === 'unknown', 'a waiting or done state older than a day shows no update');
var wi = C.waitingItems(feed); chk(wi.length === 2 && wi[0].from === 'ريم' && wi[1].from === 'سلمى', 'the waiting panel names the person of the last finished step (' + wi.map(function (x) { return x.from; }) + ')');
chk(!('state' in o.reem) && !('state' in o.owner), 'Reem and the owner have no invented status');
chk(wl.every(function (x) { return /^خلّص \d+ خطو|^خلّص خطوتين|^لسه ما خلّصش/.test(x.doneText) && !/%/.test(x.doneText); }), 'the work log says how many steps are done, never a percent');
var seen = [], stub = { focusPerson: function (id) { seen.push(id); return id !== 'ghost'; } };
chk(C.callHook({}, {}, 'focusPerson', ['a']) === 'none' && C.callHook(null, null, 'focusPerson', ['a']) === 'none', 'no scene hook: result none, no crash');
chk(C.callHook({}, stub, 'focusPerson', ['a']) === true && seen[0] === 'a', 'a scene hook is called with the person id');
chk(C.callHook({}, stub, 'focusPerson', ['ghost']) === false, 'an unknown id (hook returns false) is a failure');
chk(C.callHook({}, { focusPerson: function () { throw new Error('x'); } }, 'focusPerson', ['a']) === false, 'a hook that throws is a failure, never a crash');
chk(C.callHook({ focusPerson: function () { return 'page'; } }, { focusPerson: function () { return false; } }, 'focusPerson', ['a']) === true, 'a hook passed by the page wins over the scene object');
chk(C.focusNote('none') === 'المشهد لسه مش متوصّل' && C.focusNote(false) === 'المشهد مالقاش المكان ده' && C.focusNote(true) === '', 'plain note when the scene is missing or does not know the place, none on success');
chk(wl.every(function (x) { return x.makerId === x.makerId; }) && wl.some(function (x) { return x.makerId === 'a'; }) && C.workLog({ staff: [], tasks: [{ id: 'q', chain: [{ who: 'a', role: 'maker', state: 'done' }, { who: 'b', role: 'review1', state: 'active' }] }] })[0].makerId === 'a', 'a log row points to the maker of the task, not the latest person');
var hl = C.workLog({ staff: [], tasks: [{ id: 'h1', chain: [{ who: 'a', role: 'maker', state: 'done' }, { who: 'b', role: 'review1', state: 'active' }] }, { id: 'h2', chain: [{ who: 'a', role: 'maker', state: 'done' }, { who: 'b', role: 'review1', state: 'done' }] }] });
chk(hl[0].holderId === 'b', 'a log row focuses whoever holds the task now (active step)');
chk(hl[1].holderId === 'a', 'no one active: the log row falls back to the maker');
var lab = { trend: 'تريند', video: 'فيديو', seo: 'SEO', content: 'محتوى', jessica: 'جيسيكا', mail: 'إيميل', tools: 'أدوات', qa: 'مراجعة' };
var ot = C.orgTree({ staff: [], departments: Object.keys(lab).map(function (k, i) { return { id: k, name: 'قسم طويل ' + k, floor: i + 1 }; }) }, NOW);
chk(ot.departments.every(function (d) { return d.name === lab[d.id]; }) && C.deptLabels.exec === 'الإدارة', 'department names match the scene floor labels');
(function () {
  var f = { departments: [{ id: 'd', floor: 1 }], staff: [{ id: 'a', name: 'أ', dept: 'd', state: 'running', time: new Date(NOW - 3 * 3600000).toISOString() }, { id: 'b', name: 'ب', dept: 'd', state: 'done', time: new Date(NOW - 5 * 3600000).toISOString() }, { id: 'c', name: 'ج', dept: 'd', state: 'running', time: new Date(NOW - 600000).toISOString() }],
    tasks: [{ id: 't', title: 'مهمة', chain: [{ who: 'c', role: 'maker', state: 'active' }] }] };
  var q = {}; C.orgTree(f, NOW).departments[0].people.forEach(function (p) { q[p.id] = p; });
  chk(q.a.state === 'unknown' && q.a.stateText === 'فاضي', 'running with no sign for 3 hours shows idle');
  chk(q.b.state === 'done', 'done five hours ago still shows done');
  chk(C.stateWord({ state: 'blocked', time: new Date(NOW - 5 * 3600000).toISOString() }, NOW).key === 'blocked' && C.stateWord({ state: 'blocked', time: new Date(NOW - 30 * 3600000).toISOString() }, NOW).key === 'unknown', 'blocked stays visible for a day, then shows idle');
  chk(q.c.state === 'running' && q.c.doing === 'مهمة' && q.a.doing === '' && q.b.doing === '', 'a working person shows their task, others show none');
}());
console.log(fails ? 'next-ui-test FAIL ' + fails + ' of ' + n : 'next-ui-test PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
