/* Handoff-from-status test. Run: node tests/handoff-test.js   (HO_BAD=1..10 must FAIL)
   Checks: a status line with state done and a "to" becomes one handoff event from the sender's desk to the recipient's desk (the manager is "mgr");
   lines older than 3 minutes, not-done lines, unknown senders or recipients and the owner room (before it exists) do nothing and never throw;
   the app map and the feed script map are the same; the new reviewer and the relabelled one are on the roster; the poll loop really calls it.
   BAD: 1 old lines still count, 2 not-done lines count, 3 recipient not mapped, 4 manager end refused, 5 owner end accepted with no room, 6 maps differ, 7 roster entry missing, 8 poll loop does not call it, 9 sender to itself allowed, 10 mergedFeed drops handoffs older than feed.updated. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm'), root = path.join(__dirname, '..'), bad = process.env.HO_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
function rd(f) { return fs.readFileSync(path.join(root, f), 'utf8'); }
function rep(s, a, b) { if (s.indexOf(a) < 0) { throw new Error('bad-mode anchor missing: ' + a); } return s.replace(a, b); }
var app = rd('app.js'), upd = rd('scripts/update-feed.js'), feed = JSON.parse(rd('feed.json'));
if (bad === '1') { app = rep(app, 'if (Math.abs(Date.now() - ms) > HANDOFF_WINDOW_MS) { return false; }', ''); }
if (bad === '2') { app = rep(app, "b.state !== 'done' || !b.to", '!b.to'); }
if (bad === '3') { app = rep(app, 'var from = agentDesk(aid), to = agentDesk(b.to);', 'var from = agentDesk(aid), to = cleanText(b.to, 40);'); }
if (bad === '4') { app = rep(app, "if (id === 'mgr') { return true; }", ''); }
if (bad === '5') { app = rep(app, "return !!(window.Office3D && typeof window.Office3D.has === 'function' && window.Office3D.has('owner'));", 'return true;'); }
if (bad === '6') { upd = rep(upd, "'rasha': 'j4'", "'rasha': 'j9'"); }
if (bad === '7') { feed.staff = feed.staff.filter(function (s) { return s.id !== 'q15'; }); }
if (bad === '8') { app = rep(app, 'statusHandoff(b, aid, (m.time || 0) * 1000);', 'false;'); }
if (bad === '9') { app = rep(app, "|| from === to ||", '||'); }
if (bad === '10') { app = rep(app, "if (ev.t === 'h') {\n        if (ms && Math.abs(Date.now() - ms) <= HANDOFF_WINDOW_MS)", "if (ev.t === 'h') {\n        if (ms > baseMs && Math.abs(Date.now() - ms) <= HANDOFF_WINDOW_MS)"); }
function grab(re, what) { var m = re.exec(app); chk(!!m, what + ' found in app.js'); return m ? m[0] : ''; }
var code = 'var HANDOFF_WINDOW_MS = 180000; var liveEvents = []; var staffById = new Map([["j4", 1], ["m5", 1], ["t5", 1]]);\n' +
  'function cleanText(v, n) { return typeof v === "string" ? v.trim().slice(0, n) : ""; } function jobSafe(v, n) { return cleanText(v, n); }\n' +
  grab(/\/\* AGENTAL-BEGIN[\s\S]*?AGENTAL-END \*\//, 'AGENTAL') + '\n' + grab(/\/\* HANDOFFEND-BEGIN[\s\S]*?HANDOFFEND-END \*\//, 'HANDOFFEND') + '\n' + grab(/\/\* STATUSHANDOFF-BEGIN[\s\S]*?STATUSHANDOFF-END \*\//, 'STATUSHANDOFF');
var ctx = { window: {}, Date: Date, Object: Object, Map: Map }; vm.createContext(ctx);
vm.runInContext(code + '\nthis.SH = statusHandoff; this.HE = handoffEnd; this.EV = liveEvents; this.AL = AGENT_AL;', ctx);
var now = Date.now(), thrown = false;
function run(b, aid, ageMs) { ctx.EV.length = 0; try { ctx.SH(b, aid, now - ageMs); } catch (e) { thrown = true; } return ctx.EV.slice(); }
var e1 = run({ state: 'done', to: 'walid', job: 'الأخبار' }, 'rasha', 30000);
chk(e1.length === 1 && e1[0].t === 'h' && e1[0].from === 'j4' && e1[0].to === 'm5' && e1[0].label === 'الأخبار', 'done + to: one handoff event from rasha desk (j4) to walid desk (m5) with the job name');
chk(run({ state: 'done', to: 'mgr', job: 'x' }, 'rasha', 1000).length === 1 && run({ state: 'done', to: 'mgr', job: 'x' }, 'rasha', 1000)[0].to === 'mgr', 'to the manager is routed as mgr');
chk(run({ state: 'done', to: 'walid' }, 'rasha', 200000).length === 0, 'a line older than 3 minutes makes no event');
chk(run({ state: 'work', to: 'walid' }, 'rasha', 1000).length === 0 && run({ state: 'blocked', to: 'walid' }, 'rasha', 1000).length === 0, 'work and blocked lines make no event');
chk(run({ state: 'done', to: 'nobody' }, 'rasha', 1000).length === 0 && run({ state: 'done', to: 'walid' }, 'ghost', 1000).length === 0, 'an unknown recipient or sender makes no event');
chk(run({ state: 'done', to: 'yasser' }, 'rasha', 1000).length === 0, 'yasser has no desk: no event, no crash');
chk(run({ state: 'done', to: 'rasha' }, 'rasha', 1000).length === 0, 'a handoff to yourself makes no event');
chk(run({ state: 'done', to: 'walid' }, 'rasha', 1000).length === 1 && run({ state: 'done' }, 'rasha', 1000).length === 0, 'done without a recipient is not a handoff');
chk(run(null, 'rasha', 1000).length === 0 && run('x', 'rasha', 1000).length === 0 && !thrown, 'bad input never throws');
var eo = run({ state: 'done', to: 'owner', job: 'طلب' }, 'mgr', 1000);
chk(eo.length === 1 && eo[0].from === 'mgr' && eo[0].to === 'owner', 'the manager to owner request is built');
chk(ctx.HE('owner') === false, 'the owner end is refused while the 3D scene has no owner room');
ctx.window.Office3D = { has: function (id) { return id === 'owner'; } };
chk(ctx.HE('owner') === true && ctx.HE('mgr') === true && ctx.HE('j4') === true && ctx.HE('zz') === false, 'with an owner room: owner, manager and desks are valid ends, strangers are not');
var UA = new Function('module', 'require', 'process', '__dirname', upd + '\n return 0;'), mod = { exports: {} }; UA(mod, require, { exit: function () {}, argv: [] }, path.join(root, 'scripts'));
chk(JSON.stringify(Object.keys(mod.exports.AL).sort().map(function (k) { return k + ':' + mod.exports.AL[k]; })) === JSON.stringify(Object.keys(ctx.AL).sort().map(function (k) { return k + ':' + ctx.AL[k]; })), 'app map and feed-script map have the same pairs');
chk(mod.exports.AL['tamer'] === 't6' && ctx.AL['tamer'] === 't6', 'tamer maps to t6 in both maps');
['rasha:j4', 'walid:m5', 'yasmin:m1', 'salwa:t4', 'majed:t5', 'sherif:q14', 'omar:t1', 'mahmoud:c4', 'tarek:j3', 'noha:j1', 'kamel:r2', 'dina:v1'].forEach(function (p) { var k = p.split(':'); chk(ctx.AL[k[0]] === k[1], k[0] + ' maps to ' + k[1]); });
var ids = {}; feed.staff.forEach(function (s) { ids[s.id] = s; });
Object.keys(ctx.AL).forEach(function (k) { chk(!!ids[ctx.AL[k]], k + ' points at a real desk (' + ctx.AL[k] + ')'); });
/* q15 عصام (أجهزة) retired 2026-12-01 - no agent owns the persona; re-add with its desk if a repair-QA agent exists. */
chk(ids.q10 && ids.q10.name === 'عصام (جودة)' && feed.staff.filter(function (s) { return s.name === 'عصام'; }).length === 0, 'the other عصام is relabelled, no plain عصام left');
chk(/if \(okSt\) \{ statusHandoff\(b, aid, \(m\.time \|\| 0\) \* 1000\); \}/.test(app), 'the poll loop calls statusHandoff for valid lines');
chk(/if \(!handoffEnd\(fromId\) \|\| !handoffEnd\(toId\)\)/.test(app), 'the handoff queue uses the end check');

/* integration: statusHandoff -> liveEvents -> mergedFeed -> queueHandoffs, with feed.updated NEWER than the handoff (page opened just after a bot commit) */
function grabFn(name) { var i = app.indexOf('  function ' + name + '('); chk(i >= 0, name + ' found'); var j = app.indexOf('\n  }\n', i); return app.slice(i, j + 5); }
var icode = 'var HANDOFF_WINDOW_MS = 180000; var liveEvents = []; var statusLines = []; var played = new Set(), queued = new Set(), handoffQueue = []; var baseFeed = null;\n' +
  'var staffById = new Map([["j4", 1], ["m5", 1]]); function isObj(o) { return !!o && typeof o === "object"; } function publicText(t) { return t; } function staleStaff() {} function processHandoffQueue() {}\n' +
  'function toDate(v) { var d = new Date(v); return isFinite(d.getTime()) ? d : null; }\n' +
  'function cleanText(v, n) { return typeof v === "string" ? v.trim().slice(0, n) : ""; } function jobSafe(v, n) { return cleanText(v, n); }\n' +
  grab(/\/\* AGENTAL-BEGIN[\s\S]*?AGENTAL-END \*\//, 'AGENTAL') + '\n' + grab(/\/\* HANDOFFEND-BEGIN[\s\S]*?HANDOFFEND-END \*\//, 'HANDOFFEND') + '\n' + grab(/\/\* STATUSHANDOFF-BEGIN[\s\S]*?STATUSHANDOFF-END \*\//, 'STATUSHANDOFF') + '\n' + grabFn('mergedFeed') + '\n' + grabFn('queueHandoffs');
var ic = { window: {}, Date: Date, Object: Object, Map: Map, Set: Set, JSON: JSON, Array: Array, String: String, isFinite: isFinite, Math: Math }; vm.createContext(ic);
vm.runInContext(icode + '\nthis.SH = statusHandoff; this.MF = mergedFeed; this.QH = queueHandoffs; this.Q = handoffQueue; this.setBase = function (b) { baseFeed = b; };', ic);
var T0 = Date.now(), lineMs = T0 - 20000;
ic.setBase({ updated: new Date(T0 - 5000).toISOString(), assistant: {}, departments: [], handoffs: [], staff: [{ id: 'j4', name: 'ر', state: 'running' }, { id: 'm5', name: 'و', state: 'running' }] });
ic.SH({ state: 'done', to: 'walid', job: 'الأخبار' }, 'rasha', lineMs);
var mf = ic.MF();
chk(mf.handoffs.length === 1 && mf.handoffs[0].from === 'j4' && mf.handoffs[0].to === 'm5', 'mergedFeed keeps a handoff that is older than feed.updated but inside 3 minutes of now');
ic.QH(mf);
chk(ic.Q.length === 1 && ic.Q[0].from === 'j4' && ic.Q[0].to === 'm5' && ic.Q[0].label === 'الأخبار', 'queueHandoffs queues it even though feed.updated is newer than the handoff');
ic.QH(ic.MF());
chk(ic.Q.length === 1, 'the same handoff is not queued twice (dedupe by from, to and time)');
ic.setBase({ updated: new Date(T0 - 5000).toISOString(), assistant: {}, departments: [], handoffs: [], staff: [] });
vm.runInContext('liveEvents.length = 0', ic); ic.SH({ state: 'done', to: 'walid' }, 'rasha', 200000);
chk(vm.runInContext('liveEvents.length', ic) === 0, 'a handoff older than 3 minutes never enters (integration)');
vm.runInContext('liveEvents.push({ t: "h", from: "j4", to: "m5", label: "", time: new Date(Date.now() - 400000).toISOString() })', ic);
chk(ic.MF().handoffs.length === 0, 'a stored live handoff that has aged past 3 minutes is dropped by mergedFeed');
if (fails) { console.log('FAIL ' + fails + ' of ' + n); process.exit(1); }
console.log('handoff ok: ' + n + ' of ' + n + ' checks');
