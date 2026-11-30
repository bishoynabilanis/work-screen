/* Unknown-label test. Run: node tests/unknown-test.js   (UNK_BAD=1..9 must FAIL)
   Checks: a worker with no update for over an hour reads "مفيش تحديث" (never the raw word unknown, never واقف), has a visible dashed second cue,
   the 3D roster says the same, and the new developer is on the roster with no state claimed.
   BAD: 1 raw word unknown comes back, 2 unknown labelled واقف, 3 dashed cue removed, 4 no step label, 5 roster entry missing, 6 roster entry claims running, 7 ideas id not mapped (browser or script), 8 the Jessica باسل keeps the plain name, 9 roster header leaves out واقف. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm'), root = path.join(__dirname, '..'), bad = process.env.UNK_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
function rd(f) { return fs.readFileSync(path.join(root, f), 'utf8'); }
function rep(s, a, b) { if (s.indexOf(a) < 0) { throw new Error('bad-mode anchor missing: ' + a); } return s.replace(a, b); }
var app = rd('app.js'), css = rd('style.css'), o3 = rd('office3d.js'), feed = JSON.parse(rd('feed.json')), upd = rd('scripts/update-feed.js');
if (bad === '1') { app = rep(app, " && raw.trim().toLowerCase() !== 'unknown'", ''); }
if (bad === '2') { app = rep(app, "unknown: 'مفيش تحديث'", "unknown: 'واقف'"); }
if (bad === '3') { css = rep(css, 'border:1px dashed rgba(201,210,224,.55)', 'border:0'); }
if (bad === '4') { app = rep(app, "s.state = 'unknown'; s.step = 'مفيش تحديث';", "s.state = 'unknown';"); }
if (bad === '5') { feed.staff = feed.staff.filter(function (s) { return s.name !== 'تامر'; }); }
if (bad === '7') { upd = rep(upd, "'ideas': 't7'", "'ideas': 'zz'"); app = rep(app, "'ideas': 't7'", "'ideas': 'zz'"); }
if (bad === '8') { feed.staff.forEach(function (s) { if (s.id === 'j6') { s.name = 'باسل'; } }); }
if (bad === '9') { o3 = rep(o3, "'، واقف ' + cnt.blocked", "''"); }
if (bad === '6') { feed.staff.forEach(function (s) { if (s.name === 'تامر') { s.state = 'running'; s.time = '2026-11-30T09:00:00Z'; } }); }
function byName(nm) { return feed.staff.filter(function (s) { return s.name === nm; }); }
function byId(id) { return feed.staff.filter(function (s) { return s.id === id; })[0]; }
chk(byName('باسل (أفكار)').length === 1 && byId('t7') && byId('t7').name === 'باسل (أفكار)' && byId('t7').state === 'unknown' && !byId('t7').time, 'باسل (أفكار) is on the roster once, no state claimed');
chk(byId('j6') && byId('j6').name === 'باسل (جيسيكا)' && byName('باسل').length === 0, 'the Jessica-room باسل is relabelled and no plain باسل is left');
chk((app.match(/'ideas': 't7'/g) || []).length === 3 && /'ideas': 't7'/.test(upd), 'the ideas id maps to t7 in all three app.js maps and in update-feed.js');
chk(/'، واقف ' \+ cnt\.blocked/.test(o3), 'the roster header counts واقف too');
function grab(re, what) { var m = re.exec(app); chk(!!m, what + ' found in app.js'); return m ? m[0] : ''; }
var code = grab(/var STATE_LABEL = \{[\s\S]*?\};/, 'STATE_LABEL') + grab(/function normalizeState\(raw\) \{[\s\S]*?\n  \}\n/, 'normalizeState') + grab(/function stateLabel\(raw\) \{[\s\S]*?\n  \}\n/, 'stateLabel') + grab(/\/\* FEEDSTALE-BEGIN[\s\S]*?FEEDSTALE-END \*\//, 'FEEDSTALE');
var ctx = {}; vm.createContext(ctx); vm.runInContext(code + '\nthis.L = stateLabel; this.S = staleStaff;', ctx);
chk(ctx.L('unknown') === 'مفيش تحديث' && ctx.L(undefined) === 'مفيش تحديث' && ctx.L('') === 'مفيش تحديث', 'the plain word unknown, empty and missing all read مفيش تحديث');
chk(ctx.L('unknown') !== 'واقف' && ctx.L('unknown') !== 'unknown', 'unknown is never shown as stopped or as the raw English word');
chk(ctx.L('blocked') === 'واقف' && ctx.L('running') === 'شغّال', 'real states keep their labels');
var st = [{ id: 'a', state: 'running', step: 'x', time: '2026-11-27T10:00:00Z' }]; ctx.S(st, Date.parse('2026-11-30T10:00:00Z'));
chk(st[0].state === 'unknown' && st[0].step === 'مفيش تحديث', 'a stale worker shows the no-update text on its desk (and in the 3D label)');
chk(/\.desk\.state-unknown \.desk-step\{[^}]*border:1px dashed/.test(css), 'unknown desk text has a dashed outline as a second cue besides colour');
chk(/unknown: \['مفيش تحديث'/.test(o3) && o3.indexOf("'، مش شغال ' + (cnt.unknown + cnt.done)") < 0, 'the 3D roster says مفيش تحديث and no longer lumps unknown with done');
var t = feed.staff.filter(function (s) { return s.name === 'تامر'; })[0];
chk(!!t && t.dept === 'tools' && !!t.title, 'تامر is on the roster with a department and title');
chk(!!t && t.state === 'unknown' && !t.time, 'تامر claims no state until he posts');
chk(feed.staff.every(function (s) { return ['text', 'step', 'last', 'doing', 'next', 'msg', 'ask', 'options'].every(function (k) { return !(k in s); }); }), 'feed.json staff carry no free text');
console.log(fails ? 'unknown-test FAIL ' + fails + ' of ' + n : 'unknown-test PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
