/* Build guard (rule 122/123). Run: node tests/guard-free-text.js
   Fails if free text is switched on in app.js, or if feed.json carries free-text fields. */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var bad = [];
if (/FREE_TEXT_OK\s*=\s*true/.test(app)) { bad.push('FREE_TEXT_OK is switched on in app.js'); }
if (!/var FREE_TEXT_OK = false;/.test(app)) { bad.push('FREE_TEXT_OK default line is missing from app.js'); }
var uf = fs.readFileSync(path.join(root, 'scripts', 'update-feed.js'), 'utf8');
if (!/var REQUIRE_SIG = (true|false),/.test(uf)) { bad.push('update-feed.js must keep the REQUIRE_SIG flag (true = enforce signed status lines)'); }
if (!/process\.env\.STATUS_HMAC_KEY/.test(uf) || /STATUS_HMAC_KEY\s*=\s*['"]/.test(uf)) { bad.push('update-feed.js must read the HMAC key only from the environment'); }
/* Flip together with REQUIRE_SIG in scripts/update-feed.js: true once signed lines are enforced. A mismatch in either direction fails the build. */
var EXPECT_ENFORCED = false;
if (new RegExp('var REQUIRE_SIG = ' + EXPECT_ENFORCED + ',').test(uf) === false) { bad.push('REQUIRE_SIG is not ' + EXPECT_ENFORCED + ' in update-feed.js (flip the flag and EXPECT_ENFORCED in this guard together)'); }
if (!/function enforceNeedsKey/.test(uf) || !/if \(enforceNeedsKey\(REQUIRE_SIG/.test(uf)) { bad.push('update-feed.js must refuse to run when signatures are required but no key is set'); }
var feed = JSON.parse(fs.readFileSync(path.join(root, 'feed.json'), 'utf8'));
var banned = ['text', 'step', 'last', 'doing', 'next', 'msg', 'ask', 'options'];
(feed.staff || []).forEach(function (s) { banned.forEach(function (k) { if (k in s) { bad.push('feed.json staff ' + s.id + ' has field ' + k); } }); });
banned.forEach(function (k) { if (feed.assistant && k in feed.assistant) { bad.push('feed.json assistant has field ' + k); } });
(feed.staff || []).forEach(function (s) { if ('verified' in s && typeof s.verified !== 'boolean') { bad.push('feed.json staff ' + s.id + ' verified must be true or false only'); } });
if (!/b\.verified === true \|\| b\.verified === 'yes'/.test(app)) { bad.push('app.js verified flag must accept only yes/no values'); }
var stl = (app.match(/function saveTL\(\)[^\n]*/) || [''])[0];
if (!/ver: \(e\.ver === true \|\| e\.ver === false\) \? e\.ver : undefined/.test(stl)) { bad.push('saveTL must store verified only as true or false (normalized), never the raw value'); }
var sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
if (/SHELL\s*=\s*\[[^\]]*feed\.json/.test(sw)) { bad.push('sw.js pre-caches feed.json'); }
if (/cache\.put\(key, copy\)/.test(sw)) { bad.push('sw.js stores feed.json responses'); }
/* Idea 61: weather.json may hold only the three coarse fields plus its timestamp. */
var wxPath = path.join(root, 'weather.json');
if (fs.existsSync(wxPath)) {
  var wx = null; try { wx = JSON.parse(fs.readFileSync(wxPath, 'utf8')); } catch (e) { bad.push('weather.json is not valid JSON'); }
  if (wx) {
    if (Object.keys(wx).sort().join() !== 'cloud,code,temp,updated') { bad.push('weather.json keys must be exactly cloud, code, temp, updated'); }
    if (typeof wx.code !== 'number' || typeof wx.cloud !== 'number' || typeof wx.temp !== 'number') { bad.push('weather.json code, cloud and temp must be numbers'); }
    if (typeof wx.updated !== 'string' || !(Date.parse(wx.updated) > 0)) { bad.push('weather.json updated must be a date string'); }
  }
}
/* Task chains: only these keys, so no free-text field can ride along. */
(feed.tasks || []).forEach(function (t) {
  Object.keys(t).forEach(function (k) { if (['id', 'title', 'chain'].indexOf(k) < 0) { bad.push('feed.json task ' + t.id + ' has field ' + k); } });
  (t.chain || []).forEach(function (e) { Object.keys(e).forEach(function (k) { if (['who', 'role', 'state', 'at'].indexOf(k) < 0) { bad.push('feed.json task ' + t.id + ' chain step has field ' + k); } }); });
});
if (bad.length) { console.error('GUARD FAILED:\n' + bad.join('\n')); process.exit(1); }
console.log('guard ok: free text off, feed.json clean, service worker does not store feed.json');
