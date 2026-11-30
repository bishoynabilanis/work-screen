/* Updates feed.json (state + time per worker) from the public status stream, on a GitHub runner every 15 minutes.
   Reads the ntfy topic named in app.js (STATUS_BASE). Takes only: which worker, done/blocked/running, and when.
   It never copies any text, job name or number from a message into feed.json (free text stays off). Writes only feed.json, only when something changed. */
'use strict';
var fs = require('fs'), path = require('path');
var ROOT = path.join(__dirname, '..');
var AL = { 'scout': 't5', 'jessica-dev': 'j2', 'security': 'q14', 'yt-replies': 'c4', 'tiktok': 'v1', 'ideas': 't7', 'rasha': 'j4', 'walid': 'm5', 'yasmin': 'm1', 'salwa': 't4', 'majed': 't5', 'sherif': 'q14', 'omar': 't1', 'mahmoud': 'c4', 'tarek': 'j3', 'noha': 'j1', 'kamel': 'r2', 'dina': 'v1', 'repair-review': 'q15' }; /* same map as AGENT_AL in app.js; tests/handoff-test.js keeps them equal */
var FUTURE_MS = 5 * 60000;
var STATES = Object.assign(Object.create(null), { work: 'running', start: 'running', running: 'running', done: 'done', blocked: 'blocked', error: 'blocked' }); /* no prototype: toString, constructor and __proto__ are not states */

function topicUrl(appSrc) {
  var m = /var STATUS_BASE = '(https:\/\/ntfy\.sh\/[A-Za-z0-9_-]{8,80})'/.exec(appSrc);
  return m ? m[1] + '/json?poll=1&since=24h' : null;
}
/* One line per message. Anything that is not a plain message with a JSON body is dropped. */
function parseStream(text) {
  var out = [];
  String(text || '').split('\n').forEach(function (line) {
    var m; try { m = JSON.parse(line); } catch (e) { return; }
    if (!m || m.event !== 'message' || typeof m.message !== 'string' || !(m.time > 0)) { return; }
    var b; try { b = JSON.parse(m.message); } catch (e) { return; }
    if (!b || typeof b !== 'object' || Array.isArray(b)) { return; }
    /* Only a recognised state counts. Missing, unknown, waiting or any other value is dropped, never turned into running. */
    var st = typeof b.state === 'string' ? STATES[b.state] : undefined;
    if (typeof st !== 'string') { return; }
    if (!(typeof b.id === 'string' && b.id) && !(typeof b.name === 'string' && b.name)) { return; }
    out.push({ ms: m.time * 1000, id: typeof b.id === 'string' ? b.id.slice(0, 40) : '', name: typeof b.name === 'string' ? b.name.slice(0, 40) : '', state: st });
  });
  return out;
}
function findStaff(staff, e) {
  var cid = AL[e.id] || e.id, i;
  if (cid) { for (i = 0; i < staff.length; i++) { if (String(staff[i].id) === String(cid)) { return staff[i]; } } }
  if (e.name) { for (i = 0; i < staff.length; i++) { if (staff[i].name === e.name) { return staff[i]; } } }
  return null;
}
/* Returns { feed, changed, n }. Newest message per worker wins; a message older than the worker's recorded time never overwrites it. */
function apply(feed, events, nowMs) {
  var out = JSON.parse(JSON.stringify(feed)), staff = Array.isArray(out.staff) ? out.staff : [], newest = Date.parse(out.updated) || 0, n = 0, seen = {};
  events.slice().sort(function (a, b) { return b.ms - a.ms; }).forEach(function (e) {
    if (e.ms > nowMs + FUTURE_MS) { return; }
    var s = findStaff(staff, e); if (!s || seen[s.id]) { return; }
    seen[s.id] = 1;
    var t = Date.parse(s.time) || 0;
    if (e.ms <= t) { return; }
    s.state = e.state; s.time = new Date(e.ms).toISOString().replace(/\.\d+Z$/, 'Z'); n++;
    if (e.ms > newest) { newest = e.ms; }
  });
  if (n) { out.updated = new Date(newest).toISOString().replace(/\.\d+Z$/, 'Z'); }
  return { feed: out, changed: n > 0, n: n };
}
module.exports = { topicUrl: topicUrl, parseStream: parseStream, apply: apply, AL: AL };

if (require.main === module) {
  var file = path.join(ROOT, 'feed.json'), url = topicUrl(fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8'));
  if (!url) { console.log('feed: skipped (no status topic found)'); process.exit(0); }
  var ctl = new AbortController(), tm = setTimeout(function () { ctl.abort(); }, 20000);
  fetch(url, { signal: ctl.signal }).then(function (r) { if (!r.ok) { throw new Error('http ' + r.status); } return r.text(); }).then(function (t) {
    clearTimeout(tm);
    var old = JSON.parse(fs.readFileSync(file, 'utf8')), r = apply(old, parseStream(t), Date.now());
    console.log('feed: ' + (r.changed ? r.n + ' workers updated' : 'unchanged'));
    if (r.changed) { fs.writeFileSync(file, JSON.stringify(r.feed, null, 2) + '\n'); }
  }).catch(function (e) { console.log('feed: skipped (' + (e && e.message ? e.message : 'error') + ')'); });
}
