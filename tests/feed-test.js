/* Auto-update test. Run: node tests/feed-test.js   (FEED_BAD=1..18 must FAIL)
   Checks scripts/update-feed.js (which messages count, what is copied, when it writes), the 1-hour "unknown" rule in app.js, and the workflow scope.
   BAD: 1 text copied into feed.json, 2 older message overwrites newer, 3 unknown worker added, 4 stale rule off, 5 workflow commits everything,
   6 future messages accepted, 7 name match removed, 8 id map broken, 9 always says changed, 10 worker with no time keeps its status,
   11 missing/unknown/waiting state counted as running, 12 recheck not run on the unchanged-feed path, 13 recheck not run on the failed-fetch path,
   14 recheck timer removed, 15 browser lets an unrecognised line drive a worker, 16 recheck refreshes the worker's time,
   17 state lookup on a plain object (toString, constructor, __proto__ accepted), 18 old cached line with no flag drives a worker. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm'), root = path.join(__dirname, '..'), bad = process.env.FEED_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
function rd(f) { return fs.readFileSync(path.join(root, f), 'utf8'); }
function rep(s, a, b) { if (s.indexOf(a) < 0) { throw new Error('bad-mode anchor missing: ' + a); } return s.replace(a, b); }
var script = rd('scripts/update-feed.js'), app = rd('app.js'), wf = rd('.github/workflows/feed.yml');
if (bad === '1') { script = rep(script, 's.state = e.state;', "s.state = e.state; s.step = 'text';"); }
if (bad === '2') { script = rep(script, 'if (e.ms <= t) { return; }', ''); }
if (bad === '3') { script = rep(script, 'if (!s || seen[s.id]) { return; }', "if (!s) { s = { id: e.id, state: 'running', time: '' }; staff.push(s); } if (seen[s.id]) { return; }"); }
if (bad === '4') { app = rep(app, 'STALE_STAFF_MS = 3600000', 'STALE_STAFF_MS = 1e15'); }
if (bad === '5') { wf = rep(wf, 'git add feed.json', 'git add -A'); }
if (bad === '6') { script = rep(script, 'if (e.ms > nowMs + FUTURE_MS) { return; }', ''); }
if (bad === '7') { script = rep(script, 'if (e.name) {', 'if (false) {'); }
if (bad === '8') { script = rep(script, "'scout': 't5'", "'scout': 'zz'"); }
if (bad === '9') { script = rep(script, 'changed: n > 0', 'changed: true'); }
if (bad === '10') { app = rep(app, '!isFinite(t) || ', ''); }
if (bad === '11') { script = rep(script, "if (typeof st !== 'string') { return; }", "if (typeof st !== 'string') { st = 'running'; }"); }
if (bad === '12') { app = rep(app, 'updateOffline(); recheckStale(); outcome = \'quiet\'', 'updateOffline(); outcome = \'quiet\''); }
if (bad === '13') { app = rep(app, 'updateOffline();\n        recheckStale();', 'updateOffline();'); }
if (bad === '14') { app = rep(app, 'window.setInterval(function () { recheckStale(); }, 30000);', ''); }
if (bad === '15') { app = rep(app, 'if (e.ok !== true) { return; }', ''); }
if (bad === '17') { script = rep(script, 'Object.assign(Object.create(null), {', 'Object.assign({}, {'); script = rep(script, "typeof b.state === 'string' ? STATES[b.state] : undefined;\n    if (typeof st !== 'string') { return; }", 'STATES[b.state];\n    if (!st) { return; }'); }
if (bad === '18') { app = rep(app, 'if (e.ok !== true) { return; }', 'if (e.ok === false) { return; }'); }
if (bad === '16') { app = rep(app, 'if (!baseFeed) { return; } var m = mergedFeed();', "if (!baseFeed) { return; } baseFeed.staff.forEach(function (s) { s.time = new Date(Date.now()).toISOString(); }); var m = mergedFeed();"); }
var mod = { exports: {} }; new Function('module', 'require', 'process', '__dirname', script)(mod, require, { exit: function () {}, argv: [] }, path.join(root, 'scripts'));
var F = mod.exports;
var NOW = Date.parse('2026-11-30T10:00:00Z'), sec = function (iso) { return Math.floor(Date.parse(iso) / 1000); };
function line(iso, body) { return JSON.stringify({ id: 'x' + Math.random(), time: sec(iso), event: 'message', topic: 't', message: typeof body === 'string' ? body : JSON.stringify(body) }); }
var feed = { updated: '2026-11-27T09:00:00Z', assistant: { name: 'ريم', state: 'شغّالة' }, departments: [], staff: [
  { id: 't5', name: 'عمر', state: 'waiting', time: '2026-11-27T09:00:00Z' }, { id: 't4', name: 'سلوى', state: 'done', time: '2026-11-27T09:00:00Z' },
  { id: 'm4', name: 'سمر', state: 'running', time: '2026-11-30T09:50:00Z' }, { id: 'c1', name: 'سلمى', state: 'waiting', time: '2026-11-27T09:00:00Z' }], handoffs: [] };
function by(f, id) { return f.staff.filter(function (s) { return s.id === id; })[0]; }
// topic
chk(F.topicUrl("var STATUS_BASE = 'https://ntfy.sh/wsfeed-abc123def456';") === 'https://ntfy.sh/wsfeed-abc123def456/json?poll=1&since=24h', 'topic is read from the STATUS_BASE line');
chk(F.topicUrl('nothing') === null, 'no topic line gives null, nothing is fetched');
chk(F.topicUrl(rd('app.js')) !== null, 'the shipped app.js has a status topic line');
// parse
var stream = [line('2026-11-30T09:30:00Z', { id: 'scout', name: 'x', state: 'start', text: 'secret job text', job: 'private job' }), 'not json', line('2026-11-30T09:31:00Z', 'plain words'), JSON.stringify({ event: 'open', time: 5 }), line('2026-11-30T09:32:00Z', { id: 'salwa', name: 'سلوى', state: 'done' }), line('2026-11-30T09:33:00Z', { id: 'c1', name: 'x', state: 'blocked' })].join('\n');
var ev = F.parseStream(stream);
chk(ev.length === 3, 'broken lines, plain words and non-message events are dropped (3 good messages)');
chk(ev.every(function (e) { return Object.keys(e).sort().join() === 'id,ms,name,state'; }), 'a parsed event keeps only id, name, state and time (no text or job)');
// schema: only recognised states count
var sch = F.parseStream([line('2026-11-30T09:01:00Z', { id: 'scout' }), line('2026-11-30T09:02:00Z', { id: 'scout', state: 'unknown' }), line('2026-11-30T09:03:00Z', { id: 'scout', state: 'waiting' }), line('2026-11-30T09:04:00Z', { id: 'scout', result: 'got', job: 'x' }), line('2026-11-30T09:05:00Z', { state: 'done' }), line('2026-11-30T09:06:00Z', ['scout']), line('2026-11-30T09:07:00Z', { id: 'scout', state: 'work' }), line('2026-11-30T09:08:00Z', { id: 'scout', state: 'error' })].join('\n'));
chk(sch.length === 2 && sch[0].state === 'running' && sch[1].state === 'blocked', 'missing, unknown, waiting, result-only, no-id and array lines are dropped; work and error are accepted');
chk(!F.apply(feed, F.parseStream(line('2026-11-30T09:40:00Z', { id: 'scout', state: 'waiting' })), NOW).changed, 'a waiting line never makes a worker running');
var odd = ['toString', 'constructor', '__proto__', 'hasOwnProperty', 'valueOf', 'prototype'].map(function (k, i) { return line('2026-11-30T09:1' + i + ':00Z', { id: 'scout', state: k }); }).concat([line('2026-11-30T09:20:00Z', { id: 'scout', state: 1 }), line('2026-11-30T09:21:00Z', { id: 'scout', state: ['done'] }), line('2026-11-30T09:22:00Z', { id: 'scout', state: { a: 1 } }), line('2026-11-30T09:23:00Z', { id: 'scout', state: null }), line('2026-11-30T09:24:00Z', { id: 'scout', state: true })]).join('\n');
chk(F.parseStream(odd).length === 0, 'inherited names (toString, constructor, __proto__...) and non-string states are all rejected');
var oddR = F.apply(feed, F.parseStream(odd), NOW); chk(!oddR.changed && JSON.stringify(oddR.feed) === JSON.stringify(feed), 'rejected states change nothing and refresh no time');
// apply
var r = F.apply(feed, ev, NOW);
chk(r.changed && r.n === 3, 'three workers updated');
chk(by(r.feed, 't5').state === 'running' && by(r.feed, 't5').time === '2026-11-30T09:30:00Z', 'scout id maps to worker t5, start means running, time is the message time');
chk(by(r.feed, 't4').state === 'done' && by(r.feed, 't4').time === '2026-11-30T09:32:00Z', 'a worker is matched by name when the id is unknown');
// name fallback with an id that matches nothing: only the name can find the worker (kills FEED_BAD=7)
var nm = F.apply(feed, F.parseStream(line('2026-11-30T09:55:00Z', { id: 'no-such-id', name: 'سمر', state: 'done' })), NOW);
chk(nm.changed && nm.n === 1 && by(nm.feed, 'm4').state === 'done' && by(nm.feed, 'm4').time === '2026-11-30T09:55:00Z', 'an event with an unknown id and a matching name updates that worker by name');
var nn = F.apply(feed, F.parseStream(line('2026-11-30T09:56:00Z', { id: 'no-such-id', name: 'غريب', state: 'done' })), NOW);
chk(!nn.changed && JSON.stringify(nn.feed) === JSON.stringify(feed), 'an unknown id and an unknown name change nothing');
chk(by(r.feed, 'c1').state === 'blocked', 'blocked stays blocked');
chk(by(r.feed, 'm4').state === 'running' && by(r.feed, 'm4').time === '2026-11-30T09:50:00Z', 'a worker with no message keeps what it had');
chk(r.feed.updated === '2026-11-30T09:33:00Z', 'updated moves to the newest message');
var banned = ['text', 'step', 'last', 'doing', 'next', 'msg', 'ask', 'options', 'job'];
chk(r.feed.staff.every(function (s) { return banned.every(function (k) { return !(k in s); }); }) && JSON.stringify(r.feed).indexOf('secret job text') < 0 && JSON.stringify(r.feed).indexOf('private job') < 0, 'no free text or job name ends up in feed.json');
// newest wins, older never overwrites
var two = F.parseStream([line('2026-11-30T09:10:00Z', { id: 'scout', state: 'done' }), line('2026-11-30T09:20:00Z', { id: 'scout', state: 'start' })].join('\n'));
chk(by(F.apply(feed, two, NOW).feed, 't5').state === 'running', 'the newest message of a worker wins');
var old = F.parseStream(line('2026-11-30T09:00:00Z', { id: 'm4', state: 'blocked' }));
chk(by(F.apply(feed, old, NOW).feed, 'm4').state === 'running', 'a message older than the recorded time never overwrites it');
var unk = F.apply(feed, F.parseStream(line('2026-11-30T09:40:00Z', { id: 'nobody', name: 'ghost', state: 'start' })), NOW);
chk(!unk.changed && unk.feed.staff.length === feed.staff.length, 'an unknown worker is ignored, nobody is added');
var fut = F.apply(feed, F.parseStream(line('2026-11-30T12:00:00Z', { id: 'scout', state: 'start' })), NOW);
chk(!fut.changed, 'a message from the future is ignored');
var none = F.apply(feed, [], NOW);
chk(!none.changed && JSON.stringify(none.feed) === JSON.stringify(feed), 'no messages: unchanged, nothing to write');
// stale rule in app.js
var blk = /\/\* FEEDSTALE-BEGIN[\s\S]*?FEEDSTALE-END \*\//.exec(app); chk(!!blk, 'FEEDSTALE block found in app.js');
if (blk) {
  var ctx = {}; vm.createContext(ctx); vm.runInContext(blk[0] + '\nthis.S = staleStaff;', ctx);
  var T = Date.parse('2026-11-30T10:00:00Z'), st = [{ id: 'a', state: 'running', step: 's', time: '2026-11-30T08:59:59Z' }, { id: 'b', state: 'done', time: '2026-11-30T09:30:00Z' }, { id: 'c', state: 'done', time: '2026-11-30T09:00:00Z' }, { id: 'd', state: 'running' }, { id: 'e', state: 'blocked', time: 'garbage' }];
  ctx.S(st, T);
  chk(st[0].state === 'unknown' && st[0].step === 'مفيش تحديث', 'no post for just over 1 hour: unknown, old step text replaced by the plain no-update label');
  chk(st[1].state === 'done', 'a post 30 minutes ago keeps its status');
  chk(st[2].state === 'done', 'exactly 1 hour is still fresh');
  chk(st[3].state === 'unknown' && st[4].state === 'unknown', 'a worker with no time or a broken time is unknown, never a made-up status');
  chk(ctx.S(null, T) === null, 'a missing staff list does not break it');
}
chk(/staleStaff\(staff, Date\.now\(\)\)/.test(app), 'mergedFeed calls the stale rule');
// integration: open screen, nothing new arrives, an hour passes
var i0 = app.indexOf('/* FEEDSTALE-BEGIN'), i1 = app.indexOf('/* RECHECKSTALE-END */');
chk(i0 > 0 && i1 > i0, 'merge and recheck blocks found in app.js');
if (i0 > 0 && i1 > i0) {
  var clock = Date.parse('2026-11-30T10:00:00Z'), RD = Date, FD = function () { var a = arguments; return a.length ? new (Function.prototype.bind.apply(RD, [null].concat([].slice.call(a))))() : new RD(clock); };
  FD.now = function () { return clock; }; FD.parse = RD.parse; FD.UTC = RD.UTC;
  var shown = [], timers = [], c2 = { Date: FD, JSON: JSON, Array: Array, Object: Object, isFinite: isFinite, console: console, window: { setInterval: function (f, ms) { timers.push({ f: f, ms: ms }); } },
    baseFeed: { updated: '2026-11-30T09:55:00Z', assistant: {}, departments: [], handoffs: [], staff: [{ id: 'a', name: 'أ', state: 'running', step: 'x', time: '2026-11-30T09:55:00Z' }, { id: 'b', name: 'ب', state: 'waiting', time: '2026-11-30T09:50:00Z' }] },
    liveEvents: [], statusLines: [], publicText: function (t) { return t; }, isObj: function (o) { return !!o && typeof o === 'object'; },
    applyFeed: function (m) { shown.push(m.staff.map(function (x) { return x.id + ':' + x.state; }).join(',')); }, renderLog: function () {} };
  vm.createContext(c2); vm.runInContext(/\/\* AGENTAL-BEGIN[\s\S]*?AGENTAL-END \*\/\n/.exec(app)[0] + app.slice(i0, i1 + 25).replace(/\n  var lastStaffSig/, '\n  var lastStaffSig') + '\nthis.AM = applyMerged; this.RS = recheckStale; this.SL = function () { return statusLines; };', c2);
  c2.AM(); chk(shown[shown.length - 1] === 'a:running,b:waiting', 'fresh running worker shows running');
  var before = shown.length; c2.RS(); chk(shown.length === before, 'recheck with nothing changed does not redraw');
  clock += 3 * 3600000 / 2 + 1; /* 1h30 later, feed unchanged, status quiet or failed: only the recheck runs */
  c2.RS(); chk(shown[shown.length - 1] === 'a:unknown,b:unknown', 'after an hour with an unchanged feed and quiet status, the screen shows unknown');
  chk(c2.baseFeed.staff[0].time === '2026-11-30T09:55:00Z' && c2.baseFeed.staff[0].state === 'running', 'the recheck does not refresh or edit the worker record');
  var again = shown.length; c2.RS(); chk(shown.length === again, 'a second recheck does not redraw again');
  chk(timers.some(function (t) { return t.ms <= 60000; }), 'a clock timer runs the recheck at least once a minute');
  /* an unrecognised live line must not drive a worker */
  clock = Date.parse('2026-11-30T10:00:00Z'); c2.baseFeed.staff[1].time = '2026-11-30T09:59:00Z'; c2.baseFeed.staff[1].state = 'done';
  c2.SL().push({ mid: 'm1', ok: false, id: 'b', name: 'ب', text: 't', state: 'start', ms: clock - 1000 }); c2.AM();
  chk(shown[shown.length - 1].indexOf('b:done') >= 0, 'a live line with an unrecognised state does not change the worker');
  c2.SL().length = 0; c2.SL().push({ mid: 'm0', id: 'b', name: 'ب', text: 't', state: 'start', ms: clock - 1000 }); c2.AM();
  chk(shown[shown.length - 1].indexOf('b:done') >= 0, 'an old cached line with no flag does not drive a worker');
  c2.SL().length = 0; c2.SL().push({ mid: 'm2', ok: true, id: 'b', name: 'ب', text: 't', state: 'start', ms: clock - 1000 }); c2.AM();
  chk(shown[shown.length - 1].indexOf('b:running') >= 0, 'a recognised live line still sets running');
}
chk(/updateOffline\(\); recheckStale\(\); outcome = 'quiet'/.test(app), 'the unchanged-feed (304) path runs the recheck');
chk(/updateOffline\(\);\n\s*recheckStale\(\);/.test(app), 'the failed-fetch path runs the recheck');
chk(/if \(!changed\) \{ recheckStale\(\); \}/.test(app) && /\.catch\(function \(\) \{ recheckStale\(\); return 'fail'; \}\)/.test(app), 'quiet and failed status polls run the recheck');
// workflow
chk(/cron: '13 \* \* \* \*'\n\s+- cron: '43 \* \* \* \*'/.test(wf) && (wf.match(/cron:/g) || []).length === 2, 'workflow runs twice an hour (:13 and :43), each its own single-minute cron line like the one that fires for weather');
chk(/git add feed\.json weather\.json\n/.test(wf) && !/git add (-A|\.|--all)/.test(wf), 'workflow adds only feed.json and weather.json');
chk((wf.match(/secrets\.[A-Za-z0-9_]+/g) || []).every(function (x) { return x === 'secrets.STATUS_HMAC_KEY'; }) && (wf.match(/secrets\./g) || []).length <= 1 && /node scripts\/update-feed\.js\n[\s\S]*?env:\n\s+STATUS_HMAC_KEY: \$\{\{ secrets\.STATUS_HMAC_KEY \}\}\n/.test(wf.replace(/secrets\.STATUS_HMAC_KEY/, 'secrets.STATUS_HMAC_KEY')) && /permissions:\s*\n\s*contents: write/.test(wf), 'workflow uses only the one status signing secret (on the publish step that runs update-feed) and the built-in contents permission');
chk(/node tests\/feed-test\.js/.test(wf) && wf.indexOf('node tests/feed-test.js') < wf.indexOf('node scripts/update-feed.js'), 'workflow runs the tests before it updates anything');
chk(/if git diff --cached --quiet; then echo "nothing to publish"; exit 0; fi/.test(wf), 'workflow commits only when something changed');
chk(/timeout-minutes: 10/.test(wf) && /timeout 30 git fetch/.test(wf) && /timeout 60 git push/.test(wf), 'workflow bounds every network step and gives the job 10 minutes, so one stalled fetch cannot kill the run');
console.log(fails ? 'feed-test FAIL ' + fails + ' of ' + n : 'feed-test PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
