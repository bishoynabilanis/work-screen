/* Updates feed.json (state + time per worker) from the public status stream, on a GitHub runner every 15 minutes.
   Reads the ntfy topic named in app.js (STATUS_BASE). Takes only: which worker, done/blocked/running, and when.
   It never copies any text, job name or number from a message into feed.json (free text stays off). Writes only feed.json.
   Every run also stamps generatedAt with the generation wall-clock, so the file is written on every successful run, not only
   when content changed: a sweep reading the live URL can then tell a live-but-quiet pipeline (fresh generatedAt, old updated)
   from a stale one (old generatedAt). generatedAt is a generation time, not a publication time; publication is proven by the
   reader fetching this copy from the live site. */
'use strict';
var fs = require('fs'), path = require('path'), crypto = require('crypto');
var ROOT = path.join(__dirname, '..');
var AL = { 'scout': 't5', 'jessica-dev': 'j2', 'security': 'q14', 'yt-replies': 'c4', 'tiktok': 'v1', 'ideas': 't7', 'rasha': 'j4', 'walid': 'm5', 'yasmin': 'm1', 'salwa': 't4', 'majed': 't5', 'sherif': 'q14', 'omar': 't1', 'mahmoud': 'c4', 'tarek': 'j3', 'noha': 'j1', 'kamel': 'r2', 'dina': 'v1', 'tamer': 't6' } /* retired 2026-12-01: desk q15 removed (no agent owns the repair-review persona). Re-add 'repair-review': 'q15' here and the q15 desk in feed.json if a repair-QA agent ever exists. */; /* same map as AGENT_AL in app.js; tests/handoff-test.js keeps them equal */
var FUTURE_MS = 5 * 60000;
/* Signed status lines (Sharif's scheme). sig = hex(HMAC-SHA256(key, id|name|state|ts)) for a worker line and task|from|to|role|ts for a hop, ts in unix seconds,
   within SIG_WINDOW_S of the message time. The key comes only from the STATUS_HMAC_KEY environment variable (or the opts argument in tests), never from a file.
   REQUIRE_SIG false = log-only: lines are counted as signed, unsigned or bad and all are still accepted. true = enforce: only a good signature counts.
   With no key set and REQUIRE_SIG false nothing is checked (forks and tests keep working). With REQUIRE_SIG true and no key the script never accepts a line and never writes feed.json (fail closed).
   A field containing the separator "|" is always a bad signature (it would sign the same as a different split of the fields). */
var REQUIRE_SIG = false, SIG_WINDOW_S = 300;
function sigOf(key, parts, ts) { return crypto.createHmac('sha256', key).update(parts.concat([String(ts)]).join('|')).digest('hex'); }
/* 'ok' good signature, 'unsigned' no sig or ts, 'bad' wrong or stale. Both sides are compared as equal-length buffers. */
function sigCheck(key, parts, b, msgTime) {
  if (b.sig === undefined && b.ts === undefined) { return 'unsigned'; }
  if (typeof b.sig !== 'string' || !/^[0-9a-f]{64}$/.test(b.sig) || typeof b.ts !== 'number' || !isFinite(b.ts) || Math.floor(b.ts) !== b.ts) { return 'bad'; }
  if (Math.abs(msgTime - b.ts) > SIG_WINDOW_S) { return 'bad'; }
  var want = Buffer.from(sigOf(key, parts, b.ts), 'hex'), got = Buffer.from(b.sig, 'hex');
  return want.length === got.length && crypto.timingSafeEqual(want, got) ? 'ok' : 'bad';
}
/* Returns true when the line may count. opts: { key, require, counts }. */
function enforceNeedsKey(req, key) { return !!req && !key; }
function sigGate(opts, parts, b, msgTime) {
  var key = opts && typeof opts.key === 'string' ? opts.key : '';
  var req = opts && opts.require !== undefined ? !!opts.require : REQUIRE_SIG;
  if (!key) { if (opts && opts.counts && req) { opts.counts.nokey = (opts.counts.nokey || 0) + 1; } return !req; }
  var v = parts.some(function (x) { return typeof x === 'string' && x.indexOf('|') >= 0; }) ? 'bad' : sigCheck(key, parts, b, msgTime), c = opts.counts; if (c) { c[v === 'ok' ? 'signed' : v] = (c[v === 'ok' ? 'signed' : v] || 0) + 1; }
  return v === 'ok' || !req;
}
var STATES = Object.assign(Object.create(null), { work: 'running', start: 'running', running: 'running', done: 'done', blocked: 'blocked', error: 'blocked' }); /* no prototype: toString, constructor and __proto__ are not states */

function topicUrl(appSrc) {
  var m = /var STATUS_BASE = '(https:\/\/ntfy\.sh\/[A-Za-z0-9_-]{8,80})'/.exec(appSrc);
  return m ? m[1] + '/json?poll=1&since=24h' : null;
}
/* One line per message. Anything that is not a plain message with a JSON body is dropped. */
function parseStream(text, opts) {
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
    if (!sigGate(opts, [typeof b.id === 'string' ? b.id : '', typeof b.name === 'string' ? b.name : '', b.state], b, m.time)) { return; }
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
   {"task":"slug","from":"salwa","to":"ibrahim|reem|owner","role":"maker|review1..review5|manager","state":"done"}
   feed.json gets tasks[]: { id, title, chain: [ { who, role, state: pending|active|done, at } ] }.
   The topic name is public, so anyone could post a line. Nothing a line says is shown as text: the title is the maker's own roster title (never taken from the line),
   there is no say or job field, an unknown person or role drops the line, a sender may hold at most PER_SENDER tasks, and at most NEW_PER_RUN new tasks appear per run. ---- */
var ROLES = { maker: 0, review1: 1, review2: 2, review3: 3, review4: 4, review5: 5, manager: 6 };
var NEXT_ROLE = ['review1', 'review2', 'review3', 'review4', 'review5', 'manager'];
var TASK_ID = /^[a-z0-9][a-z0-9-]{0,39}$/;
var MAX_TASKS = 30, PER_SENDER = 5, NEW_PER_RUN = 10;
function parseHops(text, opts) {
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
    if (!sigGate(opts, [b.task, b.from, b.to, b.role], b, m.time)) { return; }
    out.push({ ms: m.time * 1000, task: b.task, role: b.role, from: from, to: to });
  });
  return out;
}
function whoId(staff, v) {
  if (v === 'reem' || v === 'mgr') { return 'reem'; }
  if (v === 'owner') { return 'owner'; }
  var s = findStaff(staff, { id: v, name: '' }); return s ? String(s.id) : '';
}
function isoS(ms) { return new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z'); }
/* Returns { feed, changed, n }. New hops are merged into the stored chain by who and role. A stored step is never removed because the stream window moved on. */
function applyChain(feed, hops, nowMs) {
  var out = JSON.parse(JSON.stringify(feed)), staff = Array.isArray(out.staff) ? out.staff : [], tasks = Array.isArray(out.tasks) ? out.tasks : [], before = JSON.stringify(tasks), fresh = 0;
  function find(id) { for (var k = 0; k < tasks.length; k++) { if (tasks[k].id === id) { return tasks[k]; } } return null; }
  function makerOf(t) { return t.chain.length && t.chain[0].role === 'maker' ? t.chain[0].who : ''; }
  function titleOf(t) { var w = makerOf(t), s = w ? findStaff(staff, { id: w, name: '' }) : null; return s && typeof s.title === 'string' ? s.title : ''; }
  hops.filter(function (h) { return h.ms <= nowMs + FUTURE_MS; }).sort(function (a, b) { return a.ms - b.ms; }).forEach(function (h) {
    var from = whoId(staff, h.from), to = whoId(staff, h.to);
    if (!from || !to || from === to || from === 'owner') { return; }
    var role = h.role === 'owner' ? 'manager' : h.role, t = find(h.task);
    if (!t) {
      if (role !== 'maker' || from === 'reem') { return; }          /* a task starts with a maker's finish */
      if (fresh >= NEW_PER_RUN) { return; }
      if (tasks.filter(function (x) { return makerOf(x) === from; }).length >= PER_SENDER) { return; }
      t = { id: h.task, title: '', chain: [] }; tasks.push(t); fresh++;
    }
    var i, e = null, f = null;
    for (i = 0; i < t.chain.length; i++) { if (t.chain[i].who === from && t.chain[i].role === role) { e = t.chain[i]; } }
    if (!e) { e = { who: from, role: role, state: 'done', at: '' }; t.chain.push(e); }
    if (!(e.state === 'done' && Date.parse(e.at) > h.ms)) { e.state = 'done'; e.at = isoS(h.ms); }
    var nr = to === 'owner' ? 'owner' : to === 'reem' ? 'manager' : NEXT_ROLE[Math.min(ROLES[role], 4)];
    for (i = 0; i < t.chain.length; i++) { if (t.chain[i].who === to && t.chain[i].role === nr) { f = t.chain[i]; } }
    if (!f) { t.chain.push({ who: to, role: nr, state: 'active', at: '' }); }
    t.title = titleOf(t);
  });
  if (tasks.length > MAX_TASKS) { tasks = tasks.slice(tasks.length - MAX_TASKS); }   /* oldest go first */
  out.tasks = tasks;
  var changed = JSON.stringify(tasks) !== before;
  return { feed: out, changed: changed, n: changed ? 1 : 0 };
}
/* Rewrites every stored time (updated, generatedAt, staff time, chain at) to one format, UTC with Z, same instant. A value that does not parse is left alone. Returns { feed, changed }. */
function normalizeTimes(feed) {
  var out = JSON.parse(JSON.stringify(feed)), changed = false;
  function fix(o, k) {
    var v = o && o[k]; if (typeof v !== 'string' || !v) { return; }
    var ms = Date.parse(v); if (!(ms > 0)) { return; }
    var z = isoS(ms); if (z !== v) { o[k] = z; changed = true; }
  }
  fix(out, 'updated');
  fix(out, 'generatedAt');
  (Array.isArray(out.staff) ? out.staff : []).forEach(function (s) { fix(s, 'time'); });
  (Array.isArray(out.tasks) ? out.tasks : []).forEach(function (t) { (Array.isArray(t.chain) ? t.chain : []).forEach(function (e) { fix(e, 'at'); }); });
  return { feed: out, changed: changed };
}
module.exports = { normalizeTimes: normalizeTimes, topicUrl: topicUrl, parseStream: parseStream, apply: apply, AL: AL, parseHops: parseHops, applyChain: applyChain, sigOf: sigOf, sigCheck: sigCheck, REQUIRE_SIG: REQUIRE_SIG, enforceNeedsKey: enforceNeedsKey, SIG_WINDOW_S: SIG_WINDOW_S };

if (require.main === module) {
  var file = path.join(ROOT, 'feed.json'), url = topicUrl(fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8'));
  if (!url) { console.log('feed: skipped (no status topic found)'); process.exit(0); }
  if (enforceNeedsKey(REQUIRE_SIG, process.env.STATUS_HMAC_KEY || '')) { console.error('feed: REFUSING to run. Signatures are required (REQUIRE_SIG) but STATUS_HMAC_KEY is not set. Nothing was read or written. Set the Actions secret, or set REQUIRE_SIG back to false.'); process.exit(1); }
  var ctl = new AbortController(), tm = setTimeout(function () { ctl.abort(); }, 20000);
  fetch(url, { signal: ctl.signal }).then(function (r) { if (!r.ok) { throw new Error('http ' + r.status); } return r.text(); }).then(function (t) {
    clearTimeout(tm);
    var old = JSON.parse(fs.readFileSync(file, 'utf8')), sg = { key: process.env.STATUS_HMAC_KEY || '', counts: { signed: 0, unsigned: 0, bad: 0 } }, hg = { key: sg.key, counts: { signed: 0, unsigned: 0, bad: 0 } }, r = apply(old, parseStream(t, sg), Date.now()), c = applyChain(r.feed, parseHops(t, hg), Date.now()), nz = normalizeTimes(c.feed);
    console.log('feed: signatures ' + (sg.key ? 'checked (' + (REQUIRE_SIG ? 'enforcing' : 'log-only') + '), worker lines signed ' + sg.counts.signed + ', unsigned ' + sg.counts.unsigned + ', bad ' + sg.counts.bad + '; hop lines signed ' + hg.counts.signed + ', unsigned ' + hg.counts.unsigned + ', bad ' + hg.counts.bad : 'not checked (no key set)'));
    console.log('feed: ' + (r.changed ? r.n + ' workers updated' : 'workers unchanged') + ', ' + (c.changed ? c.n + ' tasks updated' : 'tasks unchanged'));
    nz.feed.generatedAt = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    if (r.changed || c.changed || nz.changed || nz.feed.generatedAt !== old.generatedAt) { fs.writeFileSync(file, JSON.stringify(nz.feed, null, 2) + '\n'); }
  }).catch(function (e) { console.log('feed: skipped (' + (e && e.message ? e.message : 'error') + ')'); });
}
