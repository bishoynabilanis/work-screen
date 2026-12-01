/* Run: node tests/autorefresh-test.js   (ABAD=1..3 must FAIL)  1 never refetches the feed, 2 redraws even when nothing changed, 3 polls while the tab is hidden
   The panel script in combined.html must pick up a changed feed.json by itself, without a reload. */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.ABAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var h = fs.readFileSync(path.join(__dirname, '../next/combined.html'), 'utf8');
var sc = h.split('<script>').map(function (x) { return x.split('</script>')[0]; }).filter(function (x) { return /NextUI\.mount/.test(x); })[0];
if (bad === '1') { sc = sc.replace('setInterval(poll,60000);', ''); }
if (bad === '2') { sc = sc.replace('if(j!==last){', 'if(true){'); }
if (bad === '3') { sc = sc.replace('if(document.hidden){return;}', ''); }
var fetches = [], hidden = false, timers = [], draws = [], feeds = [{ staff: [{ id: 'a', state: 'running' }] }], listeners = {};
function fetchF(u) { fetches.push(u); var f = feeds[Math.min(fetches.length - 1, feeds.length - 1)]; return Promise.resolve({ ok: true, json: function () { return Promise.resolve(JSON.parse(JSON.stringify(f))); } }); }
var doc = { hidden: false, getElementById: function () { return {}; }, addEventListener: function (t, f) { listeners[t] = f; } };
Object.defineProperty(doc, 'hidden', { get: function () { return hidden; } });
var ctx = { fetch: fetchF, document: doc, JSON: JSON, Date: Date, Promise: Promise, setInterval: function (f, ms) { timers.push({ f: f, ms: ms }); }, NextUI: { mount: function () { return { update: function (g) { draws.push(JSON.stringify(g)); } }; } }, NextLive: { start: function (cb) { cb(); }, apply: function () {} } };
new Function('fetch', 'document', 'JSON', 'Date', 'Promise', 'setInterval', 'NextUI', 'NextLive', sc)(ctx.fetch, ctx.document, ctx.JSON, ctx.Date, ctx.Promise, ctx.setInterval, ctx.NextUI, ctx.NextLive);
var tick = function () { return new Promise(function (r) { setTimeout(r, 20); }); };
(async function () {
  await tick(); var d0 = draws.length; chk(d0 === 1, 'first load draws once (' + d0 + ')');
  var pt = timers.filter(function (t) { return t.ms === 60000; })[0]; chk(!!pt, 'the page polls feed.json every 60 s');
  if (pt) {
    pt.f(); await tick(); chk(draws.length === d0, 'same feed: no redraw (no flicker)');
    feeds.push({ staff: [{ id: 'a', state: 'done' }] }); pt.f(); await tick();
    chk(draws.length === d0 + 1 && /done/.test(draws[draws.length - 1]), 'a changed feed is drawn without a reload');
    chk(fetches.slice(1).every(function (u) { return /feed\.json\?t=\d+/.test(u); }), 'every refresh is cache-busted');
    var before = fetches.length; hidden = true; pt.f(); await tick(); chk(fetches.length === before, 'no polling while the tab is hidden');
    hidden = false; listeners.visibilitychange && listeners.visibilitychange(); await tick(); chk(fetches.length === before + 1, 'coming back to the tab refreshes at once');
  } else { chk(false, 'no timer'); }
  console.log(fails ? 'autorefresh-test FAIL ' + fails + ' of ' + n : 'autorefresh-test PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
})();
