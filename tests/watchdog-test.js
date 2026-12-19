/* Weather watchdog. Run: node tests/watchdog-test.js   (WD_BAD=1..18 must FAIL: 1 treats exactly-on-the-limit as stale, 2 treats an unparseable time as fresh, 3 uses 35 min for weather too, 4 restores status as a target, 5 never dispatches, 6 dispatches a wrong ref, 7 moves the cron to the busy :00/:15/:30/:45 minutes, 8 drops the actions: write permission, 16 merges the watchdog crons into one minute list, 17 puts feed.yml back on the every-15-minutes step, 18 drops one watchdog cron line, 9 ignores a queued or running run, 10 ignores a run created a few minutes ago, 11 treats a run 13 min old as busy, 12 drops status=success from the last-success query, 13 ignores an error reply on the last-success query, 14 ignores an error reply on dispatch, 15 ignores an error reply on the pile-up query) */
var fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), bad = process.env.WD_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (c) { console.log('PASS ' + m); } else { console.log('FAIL ' + m); fails++; } }
function rd(f) { return fs.readFileSync(path.join(root, f), 'utf8'); }
function mut(s, a, b) { if (s.indexOf(a) < 0) { throw new Error('mutation ' + bad + ' did not apply'); } return s.replace(a, b); }
var src = rd('scripts/watchdog.js'), wf = rd('.github/workflows/watchdog.yml'), feedwf = rd('.github/workflows/feed.yml'), weatherwf = rd('.github/workflows/weather.yml');
if (bad === '1') { src = mut(src, 'nowMs - t > staleMin', 'nowMs - t >= staleMin'); }
if (bad === '2') { src = mut(src, 'if (!(t > 0)) { return true; }', 'if (!(t > 0)) { return false; }'); }
if (bad === '3') { src = mut(src, 'staleMin: 75', 'staleMin: 35'); }
if (bad === '4') { src = mut(src, "{ file: 'weather.yml', staleMin: 75 }", "{ file: 'feed.yml', staleMin: 35 }, { file: 'weather.yml', staleMin: 75 }"); }
if (bad === '5') { src = mut(src, 'else if (isStale(last, nowMs, t.staleMin)) {', 'else if (false) {'); }
if (bad === '6') { src = mut(src, "var REF = 'main'", "var REF = 'master'"); }
if (bad === '7') { wf = mut(wf, "- cron: '23 * * * *'", "- cron: '30 * * * *'"); }
if (bad === '16') { wf = mut(wf, "    - cron: '23 * * * *'\n    - cron: '53 * * * *'", "    - cron: '23,53 * * * *'"); }
if (bad === '17') { feedwf = mut(feedwf, "- cron: '43 * * * *'", "- cron: '*/15 * * * *'"); }
if (bad === '18') { wf = mut(wf, "\n    - cron: '53 * * * *'", ''); }
if (bad === '8') { wf = mut(wf, '  actions: write\n', ''); }
if (bad === '9') { src = mut(src, 'if (ACTIVE.indexOf(run.status) >= 0) { return true; }', ''); }
if (bad === '10') { src = mut(src, 'return t > 0 && nowMs - t < BUSY_MIN * 60000;', 'return false;'); }
if (bad === '11') { src = mut(src, 'BUSY_MIN = 12', 'BUSY_MIN = 20'); }
if (bad === '12') { src = mut(src, "'/runs?status=success&per_page=1'", "'/runs?per_page=1'"); }
if (bad === '13') { src = mut(src, "if (!r.ok) { throw new Error('runs ' + t.file + ' http ' + r.status); }", ''); }
if (bad === '14') { src = mut(src, "if (!d.ok) { throw new Error('dispatch ' + t.file + ' http ' + d.status); }", ''); }
if (bad === '15') { src = mut(src, "if (!a.ok) { throw new Error('runs ' + t.file + ' http ' + a.status); }", ''); }
var m = { exports: {} }; new Function('module', 'require', 'process', 'fetch', src)(m, require, { env: {}, argv: [], exit: function () {} }, null);
var W = m.exports, NOW = Date.parse('2026-12-04T09:00:00Z');
function ago(min, sec) { return new Date(NOW - min * 60000 - (sec || 0) * 1000).toISOString(); }
chk(W.isStale(ago(36), NOW, 35) === true, '36 min old is stale for a 35 min limit');
chk(W.isStale(ago(34), NOW, 35) === false, '34 min old is fresh');
chk(W.isStale(ago(35), NOW, 35) === false, 'exactly 35 min is not yet stale');
chk(W.isStale(ago(35, 1), NOW, 35) === true, '35 min 1 s is stale');
chk(W.isStale('', NOW, 35) === true && W.isStale('garbage', NOW, 35) === true && W.isStale(undefined, NOW, 35) === true, 'no run, or an unparseable time, counts as stale');
chk(W.TARGETS.length === 1 && W.TARGETS[0].file === 'weather.yml' && W.TARGETS[0].staleMin === 75, 'only weather.yml at 75 min');
chk(W.REF === 'main', 'dispatches the main branch');
/* Mock both APIs. An accidental feed dispatch reproduces the disabled workflow's HTTP 422. */
async function sim(lastWeather, anyWeather) {
  var calls = [];
  var f = async function (url, init) {
    calls.push({ url: url, method: (init && init.method) || 'GET', body: init && init.body, auth: init.headers.authorization });
    var mm = /workflows\/([a-z.]+)\/(runs|dispatches)/.exec(url);
    if (mm[1] === 'feed.yml') { return mm[2] === 'dispatches' ? { ok: false, status: 422 } : { ok: true, json: async function () { return { workflow_runs: [] }; } }; }
    if (mm[2] === 'runs' && url.indexOf('status=success') < 0) { var x = anyWeather; return { ok: true, json: async function () { return { workflow_runs: x ? [{ status: x.status, created_at: ago(x.age) }] : [] }; } }; }
    if (mm[2] === 'runs') { return { ok: true, json: async function () { return { workflow_runs: lastWeather === null ? [] : [{ created_at: ago(lastWeather) }] }; } }; }
    return { ok: true };
  };
  var log = console.log; console.log = function () {}; var sent = [], error;
  try { sent = await W.run('o/r', 'TOK', f, NOW); } catch (e) { error = e; } finally { console.log = log; }
  return { sent: sent, calls: calls, error: error };
}
(async function () {
  var r = await sim(80);
  chk(!r.error && r.sent.join() === 'weather.yml' && r.calls.every(function (c) { return c.url.indexOf('/workflows/weather.yml/') >= 0; }), 'disabled status must never be queried or dispatched and cannot block stale weather' + (r.error ? ' (got: ' + r.error.message + ')' : ''));
  var d = r.calls.filter(function (c) { return c.method === 'POST'; });
  chk(d.length === 1 && d[0].body === '{"ref":"main"}' && d[0].auth === 'Bearer TOK' && d[0].url === 'https://api.github.com/repos/o/r/actions/workflows/weather.yml/dispatches', 'one dispatch posts ref main with the token to weather only');
  r = await sim(60);
  chk(!r.error && r.sent.length === 0 && r.calls.length === 1 && r.calls[0].method === 'GET', 'fresh weather: one read and no dispatch');
  r = await sim(75);
  chk(!r.error && r.sent.length === 0 && r.calls.length === 1, 'exactly 75 minutes is not stale');
  /* pile-up guard */
  chk(W.BUSY_MIN === 12, 'a run is "recent" for 12 min');
  chk(W.isBusy({ status: 'in_progress', created_at: ago(60) }, NOW) && W.isBusy({ status: 'queued', created_at: ago(60) }, NOW), 'a queued or running run is busy however old');
  chk(W.isBusy({ status: 'completed', created_at: ago(11) }, NOW) && !W.isBusy({ status: 'completed', created_at: ago(13) }, NOW) && !W.isBusy(null, NOW), 'a finished run is busy for 12 min only; no run is not busy');
  r = await sim(80, { status: 'in_progress', age: 50 });
  chk(!r.error && r.sent.length === 0, 'weather stale but its newest run is still running: no dispatch (got: ' + r.sent.join() + ')');
  r = await sim(80, { status: 'completed', age: 5 });
  chk(!r.error && r.sent.length === 0, 'weather stale but a run was created 5 min ago: no dispatch (got: ' + r.sent.join() + ')');
  r = await sim(80, { status: 'completed', age: 40 });
  chk(!r.error && r.sent.join() === 'weather.yml', 'weather stale and its newest run is an old failure: dispatched (got: ' + r.sent.join() + ')');
  /* the last-success query must filter on success (an unfiltered newest run could be a failure) */
  r = await sim(100);
  var q = r.calls.filter(function (c) { return c.method === 'GET' && /per_page=1$/.test(c.url); });
  chk(q.filter(function (c) { return c.url.indexOf('status=success') >= 0; }).length === 1 && q.filter(function (c) { return c.url.indexOf('status=success') < 0; }).length === 1, 'weather: one runs query with status=success, one without (the pile-up check)');
  /* API errors must surface, not be read as "no run" */
  async function fail403(where) {
    var f = async function (url, init) { var isRuns = /\/runs\?/.test(url), isOk = where === 'runs' ? isRuns && url.indexOf('status=success') >= 0 : where === 'runs-any' ? isRuns && url.indexOf('status=success') < 0 : !isRuns; return isOk ? { ok: false, status: 403, json: async function () { return {}; } } : { ok: true, json: async function () { return { workflow_runs: [] }; } }; };
    var log = console.log; console.log = function () {}; var err = null;
    try { await W.run('o/r', 'TOK', f, NOW); } catch (e) { err = e; } finally { console.log = log; }
    return err;
  }
  var e1 = await fail403('runs'), e2 = await fail403('dispatch'), e3 = await fail403('runs-any');
  chk(e1 && /runs weather\.yml http 403/.test(e1.message), 'a 403 on the runs query rejects, naming the workflow and status (got: ' + (e1 && e1.message) + ')');
  chk(e3 && /runs weather\.yml http 403/.test(e3.message), 'a 403 on the pile-up (any status) query rejects too, so stale weather is never dispatched blind');
  chk(e2 && /dispatch weather\.yml http 403/.test(e2.message), 'a 403 on dispatch rejects, naming the workflow and status (got: ' + (e2 && e2.message) + ')');
  r = await sim(null);
  chk(!r.error && r.sent.join() === 'weather.yml', 'no successful weather run yet: dispatch weather');
  /* GitHub did not fire the multi-minute crons (the every-15 step, a list of minutes) in this repo for hours; the single-minute hourly one (weather :17) fired. So each cron line here is ONE fixed minute, never a list or a step. */
  function crons(y) { return (y.match(/- cron: '([^']*)'/g) || []).map(function (x) { return /'([^']*)'/.exec(x)[1]; }); }
  var cw = crons(wf), cf = crons(feedwf), cx = crons(weatherwf), all = cw.concat(cf, cx), single = /^\d{1,2} \* \* \* \*$/;
  chk(cw.length === 2 && cf.length === 2 && all.every(function (c) { return single.test(c); }), 'watchdog.yml and feed.yml each have two cron lines, every line one fixed minute, no list or step (got: ' + cw.join(' / ') + ' ; ' + cf.join(' / ') + ')');
  var mins = all.map(function (c) { return Number(c.split(' ')[0]); });
  chk(new Set(mins).size === mins.length && mins.every(function (x) { return x % 15 !== 0; }), 'no workflow shares a minute, and none uses the busy :00/:15/:30/:45 (got minutes ' + mins.join(',') + ')');
  chk(cf.length === 2 && Math.abs(Number(cf[1].split(' ')[0]) - Number(cf[0].split(' ')[0])) === 30, 'feed.yml cron declarations remain 30 minutes apart');
  chk(/permissions:\s*\n\s+actions: write\s*\n\s+contents: read/.test(wf), 'workflow has actions: write and only read access to contents');
  chk(/workflow_dispatch:/.test(wf) && /run: node scripts\/watchdog\.js/.test(wf) && /GITHUB_TOKEN: \$\{\{ secrets\.GITHUB_TOKEN \}\}/.test(wf), 'workflow runs the script with the built-in token and can be started by hand');
  chk(/push:\n    branches: \[main\]/.test(wf) && /if: github\.event_name != 'push' \|\| github\.actor != 'github-actions\[bot\]'/.test(wf), 'workflow also runs on a push to main, and skips its own publish commits so the trigger cannot loop');
  chk(/repository_dispatch:\n    types: \[makkook-tick\]/.test(wf), 'workflow also accepts the hourly nudge from the Makkook job, so a dropped cron slot is not a multi-hour gap');
  chk(!/git (push|commit|add)/.test(wf + src) && !/writeFile/.test(src), 'it writes nothing to the repo');
  console.log(fails ? 'FAIL ' + fails + ' of ' + n : '0 FAIL (' + n + ' checks)'); process.exit(fails ? 1 : 0);
})();
