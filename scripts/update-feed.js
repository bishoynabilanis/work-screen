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
/* ---- Task chains (new screen). A hop line on the status topic says: this person finished their step on this task and passed it on.
   {"task":"slug","job":"short job name","from":"salwa","to":"ibrahim|reem|owner","role":"maker|review1..review5|manager","state":"done"}
   feed.json gets tasks[]: { id, title, chain: [ { who, role, state: pending|active|done, at } ] }.
   Free text is not copied: the task id must be a plain slug, the title is a short job name that passes TITLE_OK, there is no "say" field, and an unknown person drops the hop. ---- */
var ROLES = { maker: 0, review1: 1, review2: 2, review3: 3, review4: 4, review5: 5, manager: 6 };
var NEXT_ROLE = ['review1', 'review2', 'review3', 'review4', 'review5', 'manager'];
var TASK_ID = /^[a-z0-9][a-z0-9-]{0,39}$/;
var TITLE_OK = /^[\u0600-\u06FFA-Za-z0-9 ]{2,40}$/;   /* letters, digits and spaces only: no links, @, slashes or punctuation that carries addresses or secrets */
var MAX_TASKS = 30;
function parseHops(text) {
  var out = [];
  String(text || '').split('\n').forEach(function (line) {
    var m; try { m = JSON.parse(line); } catch (e) { return; }
    if (!m || m.event !== 'message' || typeof m.message !== 'string' || !(m.time > 0)) { return; }
    var b; try { b = JSON.parse(m.message); } catch (e) { return; }
    if (!b || typeof b !== 'object' || Array.isArray(b)) { return; }
    if (typeof b.task !== 'string' || !TASK_ID.test(b.task)) { return; }
    if (typeof b.role !== 'string' || !(b.role in ROLES) && b.role !== 'owner') { return; }
    if (b.state !== undefined && b.state !== 'done') { return; }
    var from = typeof b.from === 'string' ? b.from.slice(0, 40) : '', to = typeof b.to === 'string' ? b.to.slice(0, 40) : '';
    if (!from || !to) { return; }
    var title = typeof b.job === 'string' && TITLE_OK.test(b.job.trim()) ? b.job.trim() : '';
    out.push({ ms: m.time * 1000, task: b.task, role: b.role, from: from, to: to, title: title });
  });
  return out;
}
function whoId(staff, v) {
  if (v === 'reem' || v === 'mgr') { return 'reem'; }
  if (v === 'owner') { return 'owner'; }
  var s = findStaff(staff, { id: v, name: '' }); return s ? String(s.id) : '';
}
/* Returns { feed, changed, n }. A task seen in the stream is rebuilt from its hops in time order; tasks not in the stream stay as they are. */
function applyChain(feed, hops, nowMs) {
  var out = JSON.parse(JSON.stringify(feed)), staff = Array.isArray(out.staff) ? out.staff : [], tasks = Array.isArray(out.tasks) ? out.tasks : [], by = {}, n = 0;
  hops.filter(function (h) { return h.ms <= nowMs + FUTURE_MS; }).sort(function (a, b) { return a.ms - b.ms; }).forEach(function (h) {
    var from = whoId(staff, h.from), to = whoId(staff, h.to);
    if (!from || !to || from === to || from === 'owner') { return; }
    var t = by[h.task] || (by[h.task] = { id: h.task, title: '', chain: [], first: h.ms, last: 0 });
    if (h.title) { t.title = h.title; }
    var role = h.role === 'owner' ? 'manager' : h.role, i, e = null;
    for (i = 0; i < t.chain.length; i++) { if (t.chain[i].who === from && t.chain[i].role === role) { e = t.chain[i]; } }
    if (!e) { e = { who: from, role: role, state: 'done', at: '' }; t.chain.push(e); }
    e.state = 'done'; e.at = new Date(h.ms).toISOString().replace(/\.\d+Z$/, 'Z');
    var nr = to === 'owner' ? 'owner' : to === 'reem' ? 'manager' : NEXT_ROLE[Math.min(ROLES[role], 4)];
    var f = null; for (i = 0; i < t.chain.length; i++) { if (t.chain[i].who === to && t.chain[i].role === nr) { f = t.chain[i]; } }
    if (!f) { t.chain.push({ who: to, role: nr, state: 'active', at: '' }); }
    t.last = h.ms;
  });
  Object.keys(by).forEach(function (id) {
    var t = by[id]; if (!t.title) { var old = tasks.filter(function (x) { return x.id === id; })[0]; t.title = old ? old.title : ''; }
    t.chain.forEach(function (e, i) { if (e.state === 'active') { e.at = ''; } });
    var next = { id: id, title: t.title, chain: t.chain }, k = -1;
    tasks.forEach(function (x, j) { if (x.id === id) { k = j; } });
    if (k >= 0) { if (JSON.stringify(tasks[k]) !== JSON.stringify(next)) { tasks[k] = next; n++; } } else { tasks.push(next); n++; }
  });
  if (tasks.length > MAX_TASKS) { tasks = tasks.slice(tasks.length - MAX_TASKS); }
  out.tasks = tasks;
  return { feed: out, changed: n > 0, n: n };
}
module.exports = { topicUrl: topicUrl, parseStream: parseStream, apply: apply, AL: AL, parseHops: parseHops, applyChain: applyChain };

if (require.main === module) {
  var file = path.join(ROOT, 'feed.json'), url = topicUrl(fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8'));
  if (!url) { console.log('feed: skipped (no status topic found)'); process.exit(0); }
  var ctl = new AbortController(), tm = setTimeout(function () { ctl.abort(); }, 20000);
  fetch(url, { signal: ctl.signal }).then(function (r) { if (!r.ok) { throw new Error('http ' + r.status); } return r.text(); }).then(function (t) {
    clearTimeout(tm);
    var old = JSON.parse(fs.readFileSync(file, 'utf8')), r = apply(old, parseStream(t), Date.now()), c = applyChain(r.feed, parseHops(t), Date.now());
    console.log('feed: ' + (r.changed ? r.n + ' workers updated' : 'workers unchanged') + ', ' + (c.changed ? c.n + ' tasks updated' : 'tasks unchanged'));
    if (r.changed || c.changed) { fs.writeFileSync(file, JSON.stringify(c.feed, null, 2) + '\n'); }
  }).catch(function (e) { console.log('feed: skipped (' + (e && e.message ? e.message : 'error') + ')'); });
}
