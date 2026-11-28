/* Idea 65 test. Run: node tests/demo-test.js   (DEMO_BAD=1 node tests/demo-test.js must FAIL)
   ?demo=1 turns the live feeds off, never reads or saves the timeline or the late-time averages on the phone, shows a banner, and adds made-up working, done and late states.
   Without ?demo=1 nothing changes. Runs the DEMO67 block from app.js with stand-in data. */
var fs = require('fs'), path = require('path'), vm = require('vm');
var app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8'), m = app.match(/\/\* DEMO67-BEGIN[\s\S]*?DEMO67-END \*\//);
var bad = [], n = 0; function chk(ok, t) { n++; if (!ok) { bad.push(t); } }
chk(!!m, 'DEMO67 block found'); if (!m) { console.error('FAIL: block not found'); process.exit(1); }
var code = m[0], src = app;
if (process.env.DEMO_BAD) { code = code.replace("db.textContent = 'عرض تجريبي: الحالات دي مش حقيقية';", "db.textContent = '';").replace("line('start', base - 120000, 's'); line('done', base, 'd');", "line('done', base, 'd');"); code = code.replace('try { renderLog();', 'try { learnAvg(); renderLog();'); src = src.replace('lateT = 0;\n    if (DEMO) { return; }', 'lateT = 0;'); src = src.replace('if (DEMO) { demoStatus(done); return; }', '').replace('function startLive() {\n    if (DEMO) { return; }', 'function startLive() {').replace('function saveAvg() { if (DEMO) { return; }', 'function saveAvg() {'); }
function run(search) {
  var banner = null, lines = [], applied = 0, doneOut = [];
  var feed = { staff: [] }; for (var i = 0; i < 10; i++) { feed.staff.push({ id: 's' + i, name: 'n' + i, title: 'مهمة ' + i }); }
  var body = { insertBefore: function (el) { banner = el; }, firstChild: null };
  var ctx = { window: { location: { search: search } }, document: { createElement: function () { return { style: {}, setAttribute: function () {} }; }, body: body }, Date: Date, String: String, RegExp: RegExp, Array: Array,
    baseFeed: feed, statusLines: lines, jobSafe: function (t) { return t; }, renderLog: function () {}, renderCard: function () {}, applyMerged: function () { applied++; }, renderSummary: function () {} };
  vm.createContext(ctx); vm.runInContext(code + '\nthis.D = DEMO; this.S = demoStatus;', ctx);
  ctx.S(function (o) { doneOut.push(o); });
  return { ctx: ctx, banner: banner, lines: lines, applied: applied, out: doneOut };
}
var off = run('?hour=12'); chk(off.ctx.D === false, 'no ?demo=1: demo is off'); chk(off.banner === null, 'no ?demo=1: no banner');
var on = run('?hour=12&demo=1'); chk(on.ctx.D === true, '?demo=1: demo is on');
chk(on.banner && on.banner.textContent === 'عرض تجريبي: الحالات دي مش حقيقية', '?demo=1: banner says it is a demo');
var st = {}; on.lines.forEach(function (l) { st[l.state] = (st[l.state] || 0) + 1; });
chk(st.start >= 3 && st.done === 4, '?demo=1: working and done states exist (start ' + st.start + ', done ' + st.done + ')');
chk(on.lines.filter(function (l) { return l.state === 'done'; }).every(function (d) { return on.lines.some(function (s) { return s.id === d.id && s.state === 'start' && s.ms < d.ms; }); }), 'every done line has an earlier start line');
chk(on.lines.some(function (l) { return Date.now() - l.ms > 2 * 3600000; }), 'one line is old enough to show as late');
chk(on.lines.every(function (l) { return l.name !== 'إبراهيم' && l.name !== 'منى' && l.name !== 'أحمد' && l.name !== 'رنا'; }), 'no real reviewer names on the extra made-up entries');
chk(on.lines.every(function (l) { return l.result === '' || l.result === 'got'; }) && on.lines.every(function (l) { return !/[0-9A-Za-z]{20,}/.test(l.text); }), 'only plain job names and results');
chk(!/learnAvg/.test(code), 'the demo block does not call learnAvg (it would save fake averages)');
chk(!/localStorage/.test(code), 'the demo block never touches local storage');
chk(on.applied === 1 && on.out[0] === 'news', 'the screen is refreshed once');
var n1 = on.lines.length; on.ctx.S(function () {}); chk(on.lines.length === n1, 'a second poll adds nothing');
chk(/function pollStatus\(done\) \{\s*if \(DEMO\) \{ demoStatus\(done\); return; \}/.test(src), 'demo: the status feed is never fetched');
chk(/function startLive\(\) \{\s*if \(DEMO\) \{ return; \}/.test(src), 'demo: the live stream is never opened');
chk(/function saveTL\(\) \{ if \(DEMO\) \{ return; \}/.test(src) && /function restoreTL\(\) \{ if \(DEMO\) \{ return; \}/.test(src), 'demo: nothing is saved to or read from this phone');
chk(/function saveAvg\(\) \{ if \(DEMO\) \{ return; \}/.test(src), 'demo: the late-time averages are never saved');
chk(/function loadAvg\(\) \{\s*lateAvg = \{\}; lateT = 0;\s*if \(DEMO\) \{ return; \}/.test(src), 'demo: the late-time averages are never read');
if (bad.length) { console.error('FAIL ' + bad.length + '/' + n + ': ' + bad.join('; ')); process.exit(1); }
console.log('PASS ' + n + '/' + n);
