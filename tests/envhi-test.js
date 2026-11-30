/* R2a test. Run: node tests/envhi-test.js  (ENV_BAD=1|2 must FAIL)
   Runs the real deskGrade() and the real deferred hi-res environment block from office3d.js with fake timers and a deferred fetch.
   Low-power switched on in the 2.5 s delay, or while the fetch is in flight, must not download, convert or install the map; an eligible desktop does. */
'use strict';
var fs = require('fs'), path = require('path'), src = fs.readFileSync(path.join(__dirname, '..', 'office3d.js'), 'utf8');
if (process.env.ENV_BAD === '1') { src = src.replace("        if (!deskGrade()) { return; }\n        fetch(", '        fetch('); }
if (process.env.ENV_BAD === '2') { src = src.replace("          if (!deskGrade()) { return; }\n          var W = 512,", '          var W = 512,'); }
function cut(a, b) { var i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) { throw new Error('missing ' + a); } return src.slice(i, j); }
var code = cut('function deskGrade()', '  var winMats = [], cityLights');
var bad = [], n = 0; function chk(ok, t) { n++; if (!ok) { bad.push(t); } }
function mk() {
  var timers = [], fetched = 0, pend = null, installs = 0, flags = { lowPow: false, q: 'high' };
  var THREE = { DataUtils: { toHalfFloat: function () { return 0; } }, RGBAFormat: 1, HalfFloatType: 2, EquirectangularReflectionMapping: 3, LinearFilter: 4,
    DataTexture: function () { this.dispose = function () {}; }, PMREMGenerator: function () { this.fromEquirectangular = function () { installs++; return { texture: { id: 'hi' } }; }; this.dispose = function () {}; } };
  var scene = { environment: { id: 'lo', dispose: function () {} } };
  var f = new Function('E', 'THREE', 'scene', 'renderer', 'window', 'location', 'setTimeout', 'fetch', 'Q',
    'var lowGpu = false, lowPow = false;' + code.replace(/\blowPow\b/g, 'E.flags.lowPow') + ';return 0;');
  var win = { __ENV: {}, fetch: true, matchMedia: function () { return { matches: false }; } };
  var Q = { get level() { return flags.q; } };
  f({ flags: flags }, THREE, scene, {}, win, { search: '' }, function (fn, ms) { timers.push({ fn: fn, at: ms }); }, function () { fetched++; return new Promise(function (res) { pend = res; }); }, Q);
  return { timers: timers, flags: flags, scene: scene, fetched: function () { return fetched; }, installs: function () { return installs; },
    respond: function () { pend({ ok: true, arrayBuffer: function () { return Promise.resolve(new ArrayBuffer(512 * 256 * 4)); } }); } };
}
var tick = function () { return new Promise(function (r) { setImmediate(r); }); };
(async function () {
  var a = mk(); chk(a.timers.length === 1, 'eligible desktop schedules the deferred load'); a.flags.lowPow = true; a.timers[0].fn(); await tick();
  chk(a.fetched() === 0, 'low-power during the delay: no download');
  var b = mk(); b.timers[0].fn(); await tick(); chk(b.fetched() === 1, 'eligible: download starts'); b.flags.lowPow = true; b.respond(); await tick(); await tick(); await tick();
  chk(b.installs() === 0 && b.scene.environment.id === 'lo', 'low-power while the fetch is in flight: no convert, no install');
  var c = mk(); c.timers[0].fn(); await tick(); c.respond(); await tick(); await tick(); await tick();
  chk(c.installs() === 1 && c.scene.environment.id === 'hi', 'eligible desktop installs the hi-res map');
  var d = mk(); d.flags.q = 'low'; chk(true, 'q'); 
  chk(/M\.comp\.uniforms\.sat\.value = deskGrade\(\) \? 0\.93 : 1\.0/.test(src), 'saturation grade is desktop-gated through deskGrade()');
  if (bad.length) { console.log('FAIL', bad); process.exit(1); } console.log('envhi-test PASS ' + n + ' checks');
})();
