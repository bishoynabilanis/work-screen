/* Idea 61: writes weather.json (three coarse fields) from Open-Meteo. Runs on a GitHub runner, never in a visitor's browser.
   Sends only city-level Dubai coordinates. Reads and writes nothing else: no status feed, no work data. */
'use strict';
var fs = require('fs'), path = require('path');
var API = 'https://api.open-meteo.com/v1/forecast?latitude=25.2&longitude=55.3&current=temperature_2m,weather_code,cloud_cover&timezone=GMT';
var FILE = path.join(__dirname, '..', 'weather.json');
var CODES = [0, 1, 2, 3, 45, 48, 51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86, 95, 96, 99];
var HEARTBEAT_MIN = 100;

function parse(j) {
  var c = j && j.current;
  if (!c || typeof c !== 'object') { return null; }
  var code = c.weather_code, cloud = c.cloud_cover, t = c.temperature_2m;
  if (typeof code !== 'number' || CODES.indexOf(code) < 0) { return null; }
  if (typeof cloud !== 'number' || !(cloud >= 0 && cloud <= 100)) { return null; }
  if (typeof t !== 'number' || !(t > -30 && t < 70)) { return null; }
  return { code: code, cloud: Math.round(cloud), temp: Math.round(t) };
}
/* Write only when one of the three fields changed. One exception: a refresh when the file is older than HEARTBEAT_MIN,
   because the page treats a file older than about 3 hours as stale and would fall back to the plain sky on a calm night.
   100 rather than 120 on purpose: the workflow's hourly runs sit at :05, roughly 59.7 minutes after a write that landed
   at :05:46, so a 120-minute heartbeat is tested at 119.7 minutes and misses by seconds (2026-12-30, run 603: green,
   nothing published, the file reached 2h40m). At 100 the second hourly run always clears it and the file stays under 2h. */
function decide(existing, fresh, nowMs) {
  if (!fresh) { return { write: false, why: 'no valid data' }; }
  if (!existing || typeof existing !== 'object') { return { write: true, why: 'no file yet' }; }
  if (existing.code !== fresh.code || existing.cloud !== fresh.cloud || existing.temp !== fresh.temp) { return { write: true, why: 'changed' }; }
  var u = Date.parse(existing.updated);
  if (!(u > 0) || nowMs - u > HEARTBEAT_MIN * 60000) { return { write: true, why: 'heartbeat' }; }
  return { write: false, why: 'unchanged' };
}
function render(fresh, nowMs) {
  return JSON.stringify({ updated: new Date(nowMs).toISOString().replace(/\.\d+Z$/, 'Z'), code: fresh.code, cloud: fresh.cloud, temp: fresh.temp }, null, 2) + '\n';
}
module.exports = { parse: parse, decide: decide, render: render, API: API, CODES: CODES };

if (require.main === module) {
  var ctl = new AbortController(); var tm = setTimeout(function () { ctl.abort(); }, 20000);
  fetch(API, { signal: ctl.signal }).then(function (r) { if (!r.ok) { throw new Error('http ' + r.status); } return r.json(); }).then(function (j) {
    clearTimeout(tm);
    var fresh = parse(j), existing = null, now = Date.now();
    try { existing = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { existing = null; }
    var d = decide(existing, fresh, now);
    console.log('weather: ' + d.why);
    if (d.write) { fs.writeFileSync(FILE, render(fresh, now)); }
  }).catch(function (e) { console.log('weather: skipped (' + (e && e.message ? e.message : 'error') + ')'); });
}
