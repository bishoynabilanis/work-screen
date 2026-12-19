/* Idea 61 test. Run: node tests/weather-test.js   (WX_BAD=1 node tests/weather-test.js must FAIL)
   Checks the hourly job script (parse, when it writes), the workflow (cron, permissions, scope), and that the page never calls a third party. */
'use strict';
var fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
function rd(f) { return fs.readFileSync(path.join(root, f), 'utf8'); }
var html = rd('next/combined.html'), oldHtml = rd('old.html'), readme = rd('README.md');
var a11y = rd('a11y.css'), script = rd('scripts/update-weather.js'), wf = rd('.github/workflows/weather.yml'), o3 = rd('office3d.js'), sw = rd('sw.js'), app = rd('app.js');
if (process.env.WX_BAD) {
  script = script.replace('latitude=25.2&longitude=55.3', 'latitude=25.204849&longitude=55.270783') + "\nrequire('fs').readFileSync('feed.json');";
  wf = wf.replace("cron: '19 * * * *'", "cron: '*/5 * * * *'").replace('contents: write', 'contents: write\n  actions: write\n  issues: write');
  html = html.replace('Weather data: Open-Meteo.com', 'Weather');
  readme = 'Static page.';
  o3 += "\nfetch('https://api.open-meteo.com/v1/forecast');";
  o3 = o3.replace("tempEl.hidden = !wx;", 'tempEl.hidden = false;').replace("className = 'o3-temp'", "className = 'o3-sign'");
  a11y = a11y.replace('font: 700 14px', 'font: 700 11px');
  sw = sw.replace("endsWith('/weather.json')", "endsWith('/nothing.json')");
}
var bad = [], n = 0; function chk(ok, t) { n++; if (!ok) { bad.push(t); } }
/* script logic, run from a copy so WX_BAD edits apply */
var tmp = path.join(require('os').tmpdir(), 'wx-script-' + process.pid + '.js'); fs.writeFileSync(tmp, script);
var W = require(tmp); fs.unlinkSync(tmp);
var ok = W.parse({ current: { temperature_2m: 31.4, weather_code: 2, cloud_cover: 41 } });
chk(ok && ok.code === 2 && ok.cloud === 41 && ok.temp === 31, 'parse keeps code, cloud and temp (rounded)');
chk(Object.keys(ok).sort().join() === 'cloud,code,temp', 'parse returns exactly three fields');
chk(W.parse({ current: { temperature_2m: 31, weather_code: 7, cloud_cover: 41 } }) === null, 'unknown weather code is refused');
chk(W.parse({ current: { temperature_2m: 31, weather_code: 2, cloud_cover: 140 } }) === null, 'cloud over 100 is refused');
chk(W.parse({ current: { temperature_2m: 300, weather_code: 2, cloud_cover: 40 } }) === null, 'impossible temperature is refused');
chk(W.parse({ current: { temperature_2m: '31', weather_code: 2, cloud_cover: 40 } }) === null, 'text instead of a number is refused');
chk(W.parse(null) === null && W.parse({}) === null, 'empty answer is refused');
var now = Date.parse('2026-11-28T10:00:00Z'), f = { code: 2, cloud: 41, temp: 31 };
chk(W.decide(null, f, now).write === true, 'writes when there is no file yet');
chk(W.decide({ updated: '2026-11-28T09:30:00Z', code: 2, cloud: 41, temp: 31 }, f, now).write === false, 'does not write when the three fields are the same and the file is fresh');
chk(W.decide({ updated: '2026-11-28T09:30:00Z', code: 2, cloud: 41, temp: 30 }, f, now).write === true, 'writes when temp changed');
chk(W.decide({ updated: '2026-11-28T09:30:00Z', code: 3, cloud: 41, temp: 31 }, f, now).write === true, 'writes when code changed');
chk(W.decide({ updated: '2026-11-28T09:30:00Z', code: 2, cloud: 42, temp: 31 }, f, now).write === true, 'writes when cloud changed');
chk(W.decide({ updated: '2026-11-28T07:00:00Z', code: 2, cloud: 41, temp: 31 }, f, now).write === true, 'refreshes an unchanged file older than 2 hours (page treats 3 hours as stale)');
chk(W.decide({ updated: '2026-11-28T09:30:00Z', code: 2, cloud: 41, temp: 31 }, null, now).write === false, 'never writes when the API answer is bad');
var out = JSON.parse(W.render(f, now));
chk(Object.keys(out).sort().join() === 'cloud,code,temp,updated', 'written file has exactly cloud, code, temp, updated');
/* scope: only Dubai city-level coordinates, nothing else sent or read */
var url = (script.match(/var API = '([^']+)'/) || [, ''])[1];
chk(/^https:\/\/api\.open-meteo\.com\/v1\/forecast\?latitude=25\.2&longitude=55\.3&current=temperature_2m,weather_code,cloud_cover/.test(url), 'API call is Open-Meteo with city-level Dubai coordinates (one decimal) and three variables');
chk(!/feed\.json|staff|assistant|handoff|process\.env|secrets/.test(script), 'script never touches feed.json, work data, env or secrets');
chk(!/cron:\s*'[^']*\*\/|cron:\s*'\*/.test(wf) && (function (m) { var mins = (wf.match(/cron: '(\d{1,2}) \* \* \* \*'/g) || []).map(function (x) { return Number(x.match(/(\d{1,2})/)[1]); }); return mins.length === 2 && Math.abs(mins[0] - mins[1]) === 30 && mins.every(function (x) { return x > 0 && x < 60 && x !== 0 && x !== 15 && x !== 30 && x !== 45; }); })(), 'workflow has two fixed cron minutes an hour, 30 minutes apart, both off the busy quarter-hours');
chk((wf.match(/^permissions:\n  contents: write\n(?!  )/m) || []).length === 1 && !/(actions|issues|pull-requests|packages|id-token): /.test(wf), 'only permission is contents: write');
chk(/runs-on: ubuntu-latest/.test(wf) && !/self-hosted/.test(wf), 'runs on a free GitHub-hosted runner');
chk(/git add weather\.json\n/.test(wf) && !/git add (-A|\.)/.test(wf) && !/feed\.json/.test(wf), 'workflow commits weather.json only');
chk(/git add weather\.json\n[\s\S]*if git diff --cached --quiet; then echo "nothing to publish"; exit 0; fi/.test(wf), 'workflow commits only when the file changed');
chk(/timeout-minutes: 10/.test(wf) && /timeout 30 git fetch/.test(wf) && /timeout 60 git push/.test(wf), 'workflow bounds every network step and gives the job 10 minutes, so one stalled fetch cannot kill the run');
chk(/push:\n    branches: \[main\]/.test(wf) && /if: github\.event_name != 'push' \|\| github\.actor != 'github-actions\[bot\]'/.test(wf), 'workflow also runs on a push to main, and skips its own publish commit so the trigger cannot loop');
chk(/repository_dispatch:\n    types: \[makkook-tick\]/.test(wf), 'workflow also accepts the hourly nudge from the Makkook job, so a dropped cron slot is not a multi-hour gap');
/* page: no third-party request from the visitor's browser */
chk(!/open-meteo/i.test(o3) && !/open-meteo/i.test(app), 'scene and app code never mention Open-Meteo');
var om = html.match(/open-meteo/gi) || [];
chk(om.length === 2 && /<a href="https:\/\/open-meteo\.com\/" rel="noopener noreferrer"[^>]*>Weather data: Open-Meteo\.com<\/a>/.test(html), 'combined.html (the live page) mentions Open-Meteo only in the credit link');
chk(!/<(script|link|img|iframe)[^>]*open-meteo/i.test(html), 'combined.html loads nothing from Open-Meteo');
chk(/Weather data: Open-Meteo\.com<\/a><\/footer>/.test(html) && /min-height:44px/.test(html.match(/<a href="https:\/\/open-meteo[^>]*>/)[0]), 'credit sits in the live page footer with a 44px touch area');
chk((oldHtml.match(/open-meteo/gi) || []).length === 2 && /Weather data: Open-Meteo\.com<\/a><\/footer>/.test(oldHtml), 'old.html keeps the same credit in its footer');
chk(/Open-Meteo/.test(readme) && /CC BY 4\.0/.test(readme), 'README credits Open-Meteo and the CC BY 4.0 licence');
var fetches = (o3.match(/fetch\(\s*['"][^'"]+['"]/g) || []);
chk(fetches.length >= 1 && fetches.every(function (x) { return !/https?:|\/\//.test(x); }), 'every fetch in office3d.js is a same-site relative address');
chk(/fetch\('weather\.json\?m='/.test(o3), 'reader fetches our own weather.json');
chk(/WX_MAX_AGE = 3 \* 3600 \* 1000/.test(o3), 'reader treats data older than 3 hours as missing');
chk(/ks\.join\(\) !== WX_KEYS\.join\(\)/.test(o3), 'reader refuses a file with extra or missing keys');
chk(/endsWith\('\/weather\.json'\)\) \{\n    return;/.test(sw), 'service worker does not store or answer weather.json');
/* v3: temperature is a DOM bar under the clock, not a 3D sign */
chk(/tempEl\.hidden = !wx;/.test(o3) && /tempEl\.hidden = true/.test(o3), 'temperature bar is hidden unless valid fresh weather exists');
chk(!/tempPlane|tempTex|CanvasTexture\(tc\)/.test(o3), 'no 3D temperature sign is left in the scene');
chk(/className = 'o3-temp'/.test(o3) && /'\.o3-clock', '\.o3-temp'/.test(o3) && /'\.o3-cams', '\.o3-clock', '\.o3-temp'/.test(o3), 'name labels keep clear of the temperature bar');
chk(/\.o3-temp \{[^}]*font: 700 14px/.test(a11y) && /\.o3-temp-v \{[^}]*font-size: 16px/.test(a11y) && /\.o3-temp\[hidden\] \{ display: none; \}/.test(a11y), 'bar text is at least 14px and the hidden state really hides it');
if (bad.length) { console.error('weather test FAILED (' + bad.length + ' of ' + n + '):\n' + bad.join('\n')); process.exit(1); }
console.log('weather ok: ' + n + ' of ' + n + ' checks');
