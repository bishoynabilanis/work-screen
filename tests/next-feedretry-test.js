/* node tests/next-feedretry-test.js: next/feedretry.js with fake fetch, timers and storage. RETRY_BAD=1..5 mutate the source first.
   1 reload without checking staff, 2 no hidden-tab guard, 3 no reload cap, 4 reloads more than once, 5 retries on http errors as success. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm'), root = path.join(__dirname, '..');
var bad = +process.env.RETRY_BAD || 0, f = 0;
function chk(c, m) { if (!c) { f++; console.log('FAIL ' + m); } else console.log('PASS ' + m); }
function mut(s, a, b) { if (s.indexOf(a) < 0) { throw new Error('mutation anchor missing: ' + a); } return s.replace(a, b); }
var src = fs.readFileSync(path.join(root, 'next/feedretry.js'), 'utf8');
if (bad === 1) { src = mut(src, "if (!j || !j.staff) { return false; }", ''); }
if (bad === 2) { src = mut(src, "(o.doc && o.doc.hidden) || ", ''); }
if (bad === 3) { src = mut(src, ' || count() >= MAX_RELOADS', ''); }
if (bad === 4) { src = mut(src, 'busy || fired || ', 'busy || '); }
if (bad === 5) { src = mut(src, "if (!r.ok) { throw new Error('http ' + r.status); } ", ''); }
var m = { exports: {} }; vm.runInNewContext(src, { module: m }, {}); var R = m.exports;
chk(R.pickMs('') === 30000 && R.pickMs('?retryms=500') === 500 && R.pickMs('?retryms=5') === 30000 && R.pickMs('?retryms=999999') === 30000 && R.pickMs('?retryms=abc') === 30000, 'interval: 30 s default, retryms only between 200 and 60000');
function rig(resp, hidden, store) {
  var o = { reloads: 0, urls: [], timers: [], cleared: 0 };
  o.opts = { url: '../feed.json', now: function () { return 7; }, doc: { hidden: !!hidden }, store: store, ms: 30000, reload: function () { o.reloads++; }, fetch: function (u) { o.urls.push(u); var r = typeof resp === 'function' ? resp() : resp; return r === 'throw' ? Promise.reject(new Error('offline')) : Promise.resolve(r); }, setInterval: function (fn, ms) { o.timers.push([fn, ms]); return 1; }, clearInterval: function () { o.cleared++; } };
  return o;
}
function mem() { var d = {}; return { getItem: function (k) { return d[k] === undefined ? null : d[k]; }, setItem: function (k, v) { d[k] = v; }, d: d }; }
var good = { ok: true, json: function () { return Promise.resolve({ staff: [{}] }); } };
var r1 = rig('throw', false, mem()), h1 = R.start(r1.opts);
chk(r1.timers.length === 1 && r1.timers[0][1] === 30000, 'one 30 s timer');
h1.tick().then(function (x) {
  chk(x === false && r1.reloads === 0 && /feed\.json\?t=7/.test(r1.urls[0]), 'offline: no reload, only feed.json is requested');
  var r2 = rig({ ok: false, status: 503, json: function () { return Promise.resolve({ staff: [{}] }); } }, false, mem());
  return R.start(r2.opts).tick().then(function (y) { chk(y === false && r2.reloads === 0, 'http 503: no reload'); });
}).then(function () {
  var r3 = rig({ ok: true, json: function () { return Promise.resolve({ updated: 'x' }); } }, false, mem());
  return R.start(r3.opts).tick().then(function (y) { chk(y === false && r3.reloads === 0, 'answer without staff: no reload'); });
}).then(function () {
  var r4 = rig(good, true, mem());
  return R.start(r4.opts).tick().then(function (y) { chk(y === false && r4.urls.length === 0, 'hidden tab: no request at all'); });
}).then(function () {
  var st = mem(), r5 = rig(good, false, st), h = R.start(r5.opts);
  return h.tick().then(function (y) { chk(y === true && r5.reloads === 1 && st.d['nx-feed-retry'] === '1', 'feed back: reloads once and counts it'); return h.tick(); }).then(function () { chk(r5.reloads === 1, 'no second reload from the same page'); });
}).then(function () {
  var st = mem(); st.d['nx-feed-retry'] = '3'; var r6 = rig(good, false, st);
  return R.start(r6.opts).tick().then(function (y) { chk(y === false && r6.reloads === 0 && r6.urls.length === 0, 'after 3 reloads in the session: stops retrying'); });
}).then(function () {
  var r7 = rig(good, false, null); return R.start(r7.opts).tick().then(function (y) { chk(y === true && r7.reloads === 1, 'no storage available: still works'); });
}).then(function () { console.log(f ? 'next-feedretry FAIL ' + f : 'next-feedretry PASS'); process.exit(f ? 1 : 0); });
