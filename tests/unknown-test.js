/* Unknown-label test. Run: node tests/unknown-test.js   (UNK_BAD=1..12 must FAIL)
   Checks: a worker with no update for over an hour reads "مفيش تحديث" (never the raw word unknown, never واقف), has a visible dashed second cue,
   the 3D roster says the same, and the new developer is on the roster with no state claimed.
   BAD: 1 raw word unknown comes back, 2 unknown labelled واقف, 3 dashed cue removed, 4 no step label, 5 roster entry missing, 6 roster entry claims running, 7 ideas id not mapped (browser or script), 8 the Jessica باسل keeps the plain name, 9 roster header leaves out واقف, 10 the desk never shows the no-update text (step stripped by the guard), 11 the 3D label never shows it, 12 a real step is replaced on a working desk. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm'), root = path.join(__dirname, '..'), bad = process.env.UNK_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
function rd(f) { return fs.readFileSync(path.join(root, f), 'utf8'); }
function rep(s, a, b) { if (s.indexOf(a) < 0) { throw new Error('bad-mode anchor missing: ' + a); } return s.replace(a, b); }
var app = rd('app.js'), css = rd('style.css'), o3 = rd('office3d.js'), feed = JSON.parse(rd('feed.json')), upd = rd('scripts/update-feed.js');
if (bad === '1') { app = rep(app, " && raw.trim().toLowerCase() !== 'unknown'", ''); }
if (bad === '2') { app = rep(app, "unknown: 'مفيش تحديث'", "unknown: 'واقف'"); }
if (bad === '3') { css = rep(css, 'border:1px dashed rgba(201,210,224,.55)', 'border:0'); }
if (bad === '4') { app = rep(app, "s.state = 'unknown'; s.step = dutyText(s.title);", "s.state = 'unknown';"); }
if (bad === '5') { feed.staff = feed.staff.filter(function (s) { return s.name !== 'تامر'; }); }
if (bad === '7') { upd = rep(upd, "'ideas': 't7'", "'ideas': 'zz'"); app = rep(app, "'ideas': 't7'", "'ideas': 'zz'"); }
if (bad === '8') { feed.staff.forEach(function (s) { if (s.id === 'j6') { s.name = 'باسل'; } }); }
if (bad === '9') { o3 = rep(o3, "'، واقف ' + cnt.blocked", "''"); }
if (bad === '10') { app = rep(app, "(key === 'unknown' ? dutyText(person.title) : safeText(person.step, ''))", "safeText(person.step, '')"); }
if (bad === '11') { o3 = rep(o3, "(r.state === 'unknown' ? (r.roleText ? 'دوره: ' + String(r.roleText).slice(0, 26) : 'مفيش تحديث') : '')", "''"); }
if (bad === '12') { app = rep(app, "(key === 'unknown' ? dutyText(person.title) :", "(true ? STATE_LABEL.unknown :"); }
if (bad === '6') { feed.staff.forEach(function (s) { if (s.name === 'تامر') { s.state = 'running'; delete s.time; } }); }
function byName(nm) { return feed.staff.filter(function (s) { return s.name === nm; }); }
function byId(id) { return feed.staff.filter(function (s) { return s.id === id; })[0]; }
chk(byName('باسل (أفكار)').length === 1 && byId('t7') && byId('t7').name === 'باسل (أفكار)' && (byId('t7').time || byId('t7').state === 'unknown'), 'باسل (أفكار) is on the roster once, and claims no state without a post time');
chk(byId('j6') && byId('j6').name === 'باسل (جيسيكا)' && byName('باسل').length === 0, 'the Jessica-room باسل is relabelled and no plain باسل is left');
chk((app.match(/'ideas': 't7'/g) || []).length === 1 && /var AL = AGENT_AL;/.test(app) && /var AL2 = AGENT_AL;/.test(app) && /var AL3 = AGENT_AL/.test(app) && /'ideas': 't7'/.test(upd), 'the ideas id maps to t7 in the one shared app.js map (used by all three readers) and in update-feed.js');
chk(/'، واقف ' \+ cnt\.blocked/.test(o3), 'the roster header counts واقف too');
function grab(re, what) { var m = re.exec(app); chk(!!m, what + ' found in app.js'); return m ? m[0] : ''; }
var code = grab(/var STATE_LABEL = \{[\s\S]*?\};/, 'STATE_LABEL') + grab(/function normalizeState\(raw\) \{[\s\S]*?\n  \}\n/, 'normalizeState') + grab(/function stateLabel\(raw\) \{[\s\S]*?\n  \}\n/, 'stateLabel') + grab(/\/\* FEEDSTALE-BEGIN[\s\S]*?FEEDSTALE-END \*\//, 'FEEDSTALE');
var ctx = {}; vm.createContext(ctx); vm.runInContext(code + '\nthis.L = stateLabel; this.S = staleStaff;', ctx);
chk(ctx.L('unknown') === 'مفيش تحديث' && ctx.L(undefined) === 'مفيش تحديث' && ctx.L('') === 'مفيش تحديث', 'the plain word unknown, empty and missing all read مفيش تحديث');
chk(ctx.L('unknown') !== 'واقف' && ctx.L('unknown') !== 'unknown', 'unknown is never shown as stopped or as the raw English word');
chk(ctx.L('blocked') === 'واقف' && ctx.L('running') === 'شغّال', 'real states keep their labels');
var st = [{ id: 'a', state: 'running', step: 'x', time: '2026-11-27T10:00:00Z' }, { id: 'b', title: 'فحص الصحة', state: 'running', time: '2026-11-27T10:00:00Z' }]; ctx.S(st, Date.parse('2026-11-30T10:00:00Z'));
chk(st[0].state === 'unknown' && st[0].step === 'مفيش تحديث', 'a stale worker with no title shows the no-update text on its desk (and in the 3D label)');
chk(st[1].state === 'unknown' && st[1].step === 'دوره: فحص الصحة', 'a stale worker with a title shows its standing duty, state stays unknown');
chk(/\.desk\.state-unknown \.desk-step\{[^}]*border:1px dashed/.test(css), 'unknown desk text has a dashed outline as a second cue besides colour');
chk(/unknown: \['مفيش تحديث'/.test(o3) && o3.indexOf("'، مش شغال ' + (cnt.unknown + cnt.done)") < 0, 'the 3D roster says مفيش تحديث and no longer lumps unknown with done');
/* the real desk code, with the free-text guard in front: the step from the feed is stripped before the desk sees it */
var dk = grab(/function applyDesk\(btn, person, deptName, isManager\) \{[\s\S]*?\n  \}\n/, 'applyDesk');
var c3 = { make: function () { return { textContent: '' }; }, safeText: function (v, d) { return typeof v === 'string' && v ? v : d; } }; vm.createContext(c3);
vm.runInContext(code + '\n' + dk + '\nthis.D = applyDesk;', c3);
function mk() { return { __name: { textContent: '' }, __title: { textContent: '' }, __step: { textContent: '' }, classList: { remove: function () {}, add: function () {}, toggle: function () {} }, setAttribute: function () {} }; }
var b1 = mk(); c3.D(b1, { id: 'x', name: 'ن', title: 'ت', state: 'unknown' }, 'قسم', false); chk(b1.__step.textContent === 'دوره: ت', 'a stale desk shows its standing duty even though the guard stripped its step');
var b4 = mk(); c3.D(b4, { id: 'x', name: 'ن', state: 'unknown' }, 'قسم', false); chk(b4.__step.textContent === 'مفيش تحديث', 'a stale desk with no title keeps the plain no-update label');
var b2 = mk(); c3.D(b2, { id: 'x', name: 'ن', title: 'ت', state: 'running', step: 'شغلانة' }, 'قسم', false); chk(b2.__step.textContent === 'شغلانة', 'a working desk keeps its own step text');
var b3 = mk(); c3.D(b3, { id: 'm', name: 'ريم', title: 'م', state: 'unknown' }, 'قسم', true); chk(b3.__step.textContent === '', 'the manager desk is not given the label');
chk(/var stTxt = r\.step \|\| \(r\.state === 'unknown' \? \(r\.roleText \? 'دوره: ' \+ String\(r\.roleText\)\.slice\(0, 26\) : 'مفيش تحديث'\) : ''\);/.test(o3), 'the 3D label shows the duty (دوره: title) for an unknown worker, the no-update text when it has no title');
var t = feed.staff.filter(function (s) { return s.name === 'تامر'; })[0];
chk(!!t && t.dept === 'tools' && !!t.title, 'تامر is on the roster with a department and title');
chk(!!t && (t.time || t.state === 'unknown'), 'تامر claims no state without a post time');
chk(feed.staff.every(function (s) { return ['text', 'step', 'last', 'doing', 'next', 'msg', 'ask', 'options'].every(function (k) { return !(k in s); }); }), 'feed.json staff carry no free text');
console.log(fails ? 'unknown-test FAIL ' + fails + ' of ' + n : 'unknown-test PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
