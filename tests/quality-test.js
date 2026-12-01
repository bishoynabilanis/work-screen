/* Quality governor test. Run: node tests/quality-test.js   (QUALITY_BAD=1..4 must FAIL)
   Behavioral: slow frames step down once per window then wait; fast frames never step; paused/hidden gaps are ignored; it never steps up; force/off work.
   Static: office-next.js wires it into frame() and the three steps; combined.html loads quality.js before office-next.js. */
var fs = require('fs'), path = require('path'), bad = 0, B = process.env.QUALITY_BAD;
function ck(n, c) { console.log((c ? 'ok   ' : 'FAIL ') + n); if (!c) { bad++; } }
var src = fs.readFileSync(path.join(__dirname, '../next/quality.js'), 'utf8');
if (B === '1') { src = src.replace('avg > slow', 'avg < slow'); }
if (B === '2') { src = src.replace('if (d > gap || d <= 0) { return tier; }', ''); }
if (B === '3') { src = src.replace('holdUntil = nowMs + cool;', ''); }
if (B === '4') { src = src.replace('o.warmMs == null ? 3000', 'o.warmMs == null ? 0'); }
var Quality, W = {}; new Function('window', src.replace(/\}\)\(typeof window[^]*$/, '})(window);'))(W); Quality = W.Quality;
function run(ms, tick, opt) { var calls = []; var g = Quality.create(Object.assign({ steps: ['a', 'b', 'c'], onStep: function (n, t) { calls.push(n + ':' + Math.round(g._t)); } }, opt || {})); g._t = 0; for (var t = 0; t <= ms; t += tick) { g._t = t; g.frame(t); } return { g: g, calls: calls }; }
var f = run(30000, 16.7); ck('60fps never steps down', f.g.tier() === 0 && f.calls.length === 0);
var s = run(30000, 40); ck('25fps steps down through every step', s.g.tier() === 3 && s.calls.length === 3);
ck('no step before the 3 s warm-up and 2 s window', parseInt((s.calls[0]||'x:0').split(':')[1], 10) >= 5000);
ck('steps are spaced at least the cooldown + window apart', parseInt((s.calls[1]||'x:0').split(':')[1], 10) - parseInt((s.calls[0]||'x:0').split(':')[1], 10) >= 3000);
ck('steps come in the given order', s.calls.map(function (c) { return c.split(':')[0]; }).join('') === 'abc');
var g = Quality.create({ steps: ['a'], onStep: function () {} }), t = 0; for (var i = 0; i < 400; i++) { t += (i % 40 === 0 ? 5000 : 16); g.frame(t); } ck('long gaps (hidden tab) are not slowness', g.tier() === 0);
var h = run(60000, 40); var before = h.g.tier(); for (var u = 60000; u < 120000; u += 10) { h.g.frame(u); } ck('never steps back up when frames get fast', h.g.tier() === before);
var o = Quality.create({ steps: ['a', 'b'], onStep: function () {} }); o.off(); for (var j = 0; j < 3000; j++) { o.frame(j * 50); } ck('off() stops it', o.tier() === 0);
var fo = Quality.create({ steps: ['a', 'b', 'c'], onStep: function () {} }); ck('force(2) applies two steps at once', fo.force(2) === 2 && fo.force(9) === 3);
var bd = Quality.create({ steps: ['a'], onStep: function () { throw new Error('x'); } }); var thrown = false; try { bd.force(1); } catch (e) { thrown = true; } ck('a failing step does not throw into the frame loop', !thrown && bd.tier() === 1);
var o2 = fs.readFileSync(path.join(__dirname, '../next/office-next.js'), 'utf8'), h2 = fs.readFileSync(path.join(__dirname, '../next/combined.html'), 'utf8');
if (B === '5') { o2 = o2.replace('QG.frame(performance.now());', ''); }
ck('frame() feeds the governor', /if \(QG\) \{ QG\.frame\(performance\.now\(\)\); \}/.test(o2));
ck('steps: post-processing first, then pixel ratio, pixel ratio 1, shadows', /'post', 'pr', 'pr1', 'shadows'/.test(o2) && /nm === 'shadows'/.test(o2) && /nm === 'post'/.test(o2));
ck('?q=off disables it', /Q\.get\('q'\) === 'off'/.test(o2));
ck('combined.html loads quality.js before the scene', h2.indexOf('quality.js') > 0 && h2.indexOf('quality.js') < h2.indexOf('office-next.js'));
ck('no network or storage in quality.js', !/fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage/.test(fs.readFileSync(path.join(__dirname, '../next/quality.js'), 'utf8')));
console.log(bad ? 'quality-test FAIL ' + bad : 'quality-test PASS'); process.exitCode = bad ? 1 : 0;
