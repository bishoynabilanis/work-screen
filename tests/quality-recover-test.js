/* Quality recovery test. Run: node tests/quality-recover-test.js   (QREC_BAD=1..8 must FAIL)
   Frame times are injected (no browser). Rule: average frame under 18 ms for 10 minutes in a row -> undo ONE of the pr / pr1 steps, then 30 min cooldown;
   a slow patch resets the run; if the screen slows down again it steps down and locks further step-ups for the session; post and shadows are never undone.
   BAD: 1 steps up after 5 min  2 threshold is 28 ms, not 18  3 no 30 min cooldown  4 no lock after a second slowdown  5 undoes the shadows/post steps too
        6 hidden-tab time counts toward the 10 min  7 steps up two tiers at once  8 office-next.js does not wire onUp to the pixel ratio and CharLife */
'use strict';
var fs = require('fs'), path = require('path'), B = process.env.QREC_BAD, bad = 0, n = 0;
function ck(m, c) { n++; if (!c) { bad++; console.log('FAIL ' + m); } }
function rep(s, a, b) { if (s.indexOf(a) < 0) { throw new Error('bad-mode anchor missing: ' + a); } return s.replace(a, b); }
var src = fs.readFileSync(path.join(__dirname, '../next/quality.js'), 'utf8'), off = fs.readFileSync(path.join(__dirname, '../next/office-next.js'), 'utf8');
if (B === '1') { src = rep(src, 'runMs >= upMs', 'runMs >= upMs / 2'); }
if (B === '2') { src = rep(src, 'chunkSum / chunkN < upSlow', 'chunkSum / chunkN < 28'); }
if (B === '3') { src = rep(src, 'nextUpAt = nowMs + upCool;', ''); }
if (B === '4') { src = rep(src, 'if (ups > 0) { upLocked = true; }', ''); }
if (B === '5') { src = rep(src, 'upSteps.indexOf(steps[tier - 1]) < 0', 'false'); }
if (B === '6') { src = rep(src, 'if (d > gap || d <= 0) { return tier; }', 'if (d <= 0) { return tier; }'); }
if (B === '7') { src = rep(src, 'var nm = steps[tier - 1]; tier--;', 'var nm = steps[tier - 1]; tier = Math.max(0, tier - 2);'); }
if (B === '8') { off = rep(off, "nm === 'pr') { renderer.setPixelRatio(basePR); if", "nm === 'pr') { if"); }
var W = {}; new Function('window', src.replace(/\}\)\(typeof window[^]*$/, '})(window);'))(W); var Q = W.Quality;
var MIN = 60000;
function mk(extra) {
  var log = [], g = Q.create(Object.assign({ steps: ['post', 'pr', 'pr1', 'shadows'], upSteps: ['pr', 'pr1'], upMs: 10 * MIN, upSlowMs: 18, upCooldownMs: 30 * MIN,
    onStep: function (nm, t) { log.push('down:' + nm + ':' + Math.round(g._t / MIN)); }, onUp: function (nm, t) { log.push('up:' + nm + ':' + Math.round(g._t / MIN)); } }, extra || {}));
  g._t = 0; g._log = log;
  g.run = function (minutes, dt, gapEvery) { var end = g._t + minutes * MIN, k = 0; while (g._t < end) { g._t += dt; k++; if (gapEvery && k % gapEvery === 0) { g._t += 2000; } g.frame(g._t); } };
  return g;
}
/* start at tier 2 (post, pr applied) */
var g = mk(); g.force; g._t = 0;
function slowTo(g, k) { while (g.tier() < k) { g._t += 40; g.frame(g._t); } }
/* 1: slow screen steps down to tier 2, then fast frames for 9 min do nothing, minute 10 steps up exactly one tier */
g = mk(); slowTo(g, 2); var t2 = g._t / MIN; g._log.length = 0;
g.run(9, 16); ck('9 fast minutes: no step up yet', g._log.length === 0 && g.tier() === 2);
g.run(2, 16); ck('10 fast minutes: exactly one step up (pr undone, tier 1)', g._log.length === 1 && /^up:pr:/.test(g._log[0]) && g.tier() === 1);
g.run(20, 16); ck('cooldown: another 20 fast minutes, nothing more (post is never undone anyway)', g._log.length === 1 && g.tier() === 1);
/* 2: tier 3 (pr1 on top): up to tier 2 after 10 min, cooldown 30 min before the next */
g = mk(); slowTo(g, 3); g._log.length = 0; g.run(11, 16);
ck('tier 3 -> 2 after 10 fast minutes (pr1 undone)', g._log.length === 1 && /^up:pr1:/.test(g._log[0]) && g.tier() === 2);
g.run(25, 16); ck('no second step up inside the 30 min cooldown', g._log.length === 1);
g.run(10, 16); ck('after the cooldown and 10 more fast minutes it undoes pr (tier 1)', g._log.length === 2 && /^up:pr:/.test(g._log[1]) && g.tier() === 1);
/* 3: a slow patch resets the 10 minute run */
g = mk(); slowTo(g, 3); g._log.length = 0; g.run(6, 16); g.run(1.5, 24); g.run(6, 16);
ck('a slow patch in the middle resets the run (12 min total, no step up)', g._log.length === 0 && g.tier() === 3);
g.run(5, 16); ck('then 10 clean minutes step up', g._log.length === 1 && g.tier() === 2);
/* 4: slows again -> down and locked for the session */
g = mk(); slowTo(g, 3); g._log.length = 0; g.run(11, 16); g.run(0.5, 16);
var before = g._log.length; slowTo(g, 3);
ck('after a step up, a slowdown steps down again', g.tier() === 3 && /^down:/.test(g._log[g._log.length - 1]));
ck('and the governor is locked', g.locked() === true);
g._log.length = 0; g.run(120, 16); ck('locked: two hours of fast frames never step up again', g._log.length === 0 && g.tier() === 3);
/* 5: shadows (tier 4) and post (tier 1) are not undone */
g = mk(); slowTo(g, 4); g._log.length = 0; g.run(120, 16); ck('at tier 4 (shadows) nothing is undone', g._log.length === 0 && g.tier() === 4);
g = mk(); slowTo(g, 1); g._log.length = 0; g.run(120, 16); ck('at tier 1 (post) nothing is undone', g._log.length === 0 && g.tier() === 1);
/* 6: hidden tab gaps do not count as measured time */
g = mk(); slowTo(g, 3); g._log.length = 0; g.run(10.2, 16, 4); ck('with a 2 s gap every 4 frames, measured time is a small share, so no step up in 10.2 min', g._log.length === 0 && g.tier() === 3);
/* 7: off by default, force disables */
g = Q.create({ steps: ['a', 'b'] }); var ups = 0; for (var t = 0; t < 30 * MIN; t += 16) { g.frame(t); } ck('without upMs nothing is ever undone', g.tier() === 0);
g = mk(); slowTo(g, 3); g.force(3); g._log.length = 0; g.run(30, 16); ck('force() freezes the tier (no recovery)', g.tier() === 3 && g._log.length === 0);
/* wiring */
ck('office-next.js passes upSteps pr and pr1 only, 10 min, 18 ms, 30 min', /upSteps: \['pr', 'pr1'\], upMs: 600000, upSlowMs: 18, upCooldownMs: 1800000/.test(off));
ck('onUp pr1 restores min(basePR, 1.25); onUp pr restores basePR and CharLife.on', /nm === 'pr1'\) \{ renderer\.setPixelRatio\(Math\.min\(basePR, 1\.25\)\); \}/.test(off) && /nm === 'pr'\) \{ renderer\.setPixelRatio\(basePR\); if \(window\.CharLife\) \{ window\.CharLife\.on = true; \}/.test(off));
ck('a repeated GPU context loss locks recovery', /QG\.lockUp\(\)/.test(off));
console.log(bad ? 'quality-recover FAIL ' + bad + ' of ' + n : 'quality-recover PASS ' + n + ' checks'); process.exit(bad ? 1 : 0);
