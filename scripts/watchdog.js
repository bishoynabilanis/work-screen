/* Feed watchdog: GitHub's cron for feed.yml and weather.yml is unreliable (it can skip for hours), so this runs on its own
   schedule at off-peak minutes and, when a workflow has had no successful run for too long, starts it with workflow_dispatch.
   It reads run times from the Actions API, never the content of feed.json or weather.json (weather.json is rewritten only
   every ~2 h on a calm night, so its own time says nothing about the scheduler). It writes nothing to the repo. */
'use strict';
var TARGETS = [{ file: 'feed.yml', staleMin: 35 }, { file: 'weather.yml', staleMin: 75 }];
var REF = 'main', BUSY_MIN = 12, ACTIVE = ['queued', 'in_progress', 'waiting', 'requested', 'pending'];

/* A workflow is stale when its newest successful run is more than staleMin old. No run, or a time that does not parse, counts as stale. */
function isStale(lastIso, nowMs, staleMin) {
  var t = Date.parse(lastIso);
  if (!(t > 0)) { return true; }
  return nowMs - t > staleMin * 60000;
}
function api(repo, token, fetchFn, pathPart, init) {
  init = init || {}; init.headers = { authorization: 'Bearer ' + token, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'content-type': 'application/json' };
  return fetchFn('https://api.github.com/repos/' + repo + pathPart, init);
}
/* Pile-up guard: true when the newest run of ANY status is still queued or running, or was created less than BUSY_MIN minutes ago
   (a run that was just dispatched has not succeeded yet, and a failed run just now should not be hammered every slot). */
function isBusy(run, nowMs) {
  if (!run) { return false; }
  if (ACTIVE.indexOf(run.status) >= 0) { return true; }
  var t = Date.parse(run.created_at);
  return t > 0 && nowMs - t < BUSY_MIN * 60000;
}
/* Returns the list of workflow files it dispatched. */
async function run(repo, token, fetchFn, nowMs) {
  var sent = [];
  for (var i = 0; i < TARGETS.length; i++) {
    var t = TARGETS[i], r = await api(repo, token, fetchFn, '/actions/workflows/' + t.file + '/runs?status=success&per_page=1');
    if (!r.ok) { throw new Error('runs ' + t.file + ' http ' + r.status); }
    var j = await r.json(), last = j && j.workflow_runs && j.workflow_runs[0] ? j.workflow_runs[0].created_at : '';
    var any = null;
    if (isStale(last, nowMs, t.staleMin)) {
      var a = await api(repo, token, fetchFn, '/actions/workflows/' + t.file + '/runs?per_page=1');
      if (!a.ok) { throw new Error('runs ' + t.file + ' http ' + a.status); }
      var aj = await a.json(); any = aj && aj.workflow_runs && aj.workflow_runs[0] ? aj.workflow_runs[0] : null;
    }
    if (isStale(last, nowMs, t.staleMin) && isBusy(any, nowMs)) { console.log('watchdog: ' + t.file + ' stale but a run is active or very recent, skipped'); }
    else if (isStale(last, nowMs, t.staleMin)) {
      var d = await api(repo, token, fetchFn, '/actions/workflows/' + t.file + '/dispatches', { method: 'POST', body: JSON.stringify({ ref: REF }) });
      if (!d.ok) { throw new Error('dispatch ' + t.file + ' http ' + d.status); }
      sent.push(t.file); console.log('watchdog: ' + t.file + ' last success ' + (last || 'none') + ', dispatched');
    } else { console.log('watchdog: ' + t.file + ' last success ' + last + ', fine'); }
  }
  return sent;
}
module.exports = { isStale: isStale, isBusy: isBusy, BUSY_MIN: BUSY_MIN, run: run, TARGETS: TARGETS, REF: REF };

if (require.main === module) {
  run(process.env.GITHUB_REPOSITORY, process.env.GITHUB_TOKEN, fetch, Date.now()).catch(function (e) { console.error('watchdog: ' + e.message); process.exit(1); });
}
