/* Feed publish step. Run: node tests/feed-push-test.js   (FXP_BAD=1, FXP_BAD=2 and FXP_BAD=3 must each FAIL)
   feed.yml writes feed.json and weather.json, and weather.yml writes weather.json too, so the same same-file race
   that turned weather run 50383454220 red on 2026-12-18 waits here as well: two runs land in the same minute, one
   rebases its commit on top of the other's and hits "CONFLICT (content)". The step now never rebases: it starts from
   the current main, lets both updaters decide again on top of it, and only pushes when there is a real change.
   This runs the step from feed.yml against a local remote that moves ahead, for five cases. */
'use strict';
var fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
var root = path.join(__dirname, '..');
var wf = fs.readFileSync(path.join(root, '.github/workflows/feed.yml'), 'utf8');
var m = wf.match(/- run: \|\n((?:          .*\n?)+)/);
if (!m) { console.log('FAIL: the publish step is not a run block in feed.yml'); process.exit(1); }
var step = m[1].replace(/^ {10}/gm, '');
if (step.indexOf('git pull --rebase') >= 0) { console.log('FAIL: the publish step still rebases'); process.exit(1); }
if (step.indexOf('timeout 30 git fetch') < 0) { console.log('FAIL: the fetch is not bounded, so one stalled attempt can eat the whole job'); process.exit(1); }
if (step.indexOf('node scripts/update-feed.js') < 0) { console.log('FAIL: the publish step does not rerun the feed updater'); process.exit(1); }
if (process.env.FXP_BAD === '1') {
  /* the shape that fails on a same-file race */
  step = 'node scripts/update-feed.js\n' +
    'node scripts/update-weather.js || true\n' +
    'git add feed.json weather.json\n' +
    'git diff --cached --quiet && exit 0\n' +
    'git commit -m "Update feed.json (state and time only)"\n' +
    'for i in 1 2 3 4; do\n' +
    '  if git pull --rebase && git push; then exit 0; fi\n' +
    '  git rebase --abort 2>/dev/null || true\n' +
    '  sleep 0\n' +
    'done\n' +
    'exit 1\n';
} else if (process.env.FXP_BAD === '2') {
  step = step.split('git reset -q --hard origin/main').join(':'); /* regenerate on a stale checkout: every push is rejected */
} else if (process.env.FXP_BAD === '3') {
  /* the guard is gone: a failed fetch falls through and a stale snapshot gets published */
  step = step.split('if ! timeout 30 git fetch -q origin main; then echo "fetch attempt $i failed or timed out"; sleep $((i * 5)); continue; fi')
             .join('timeout 30 git fetch -q origin main || true');
}
step = step.replace(/sleep \$\(\(i \* 5\)\)/g, 'sleep 0');

function sh(cmd, cwd) {
  return cp.execSync(cmd, { cwd: cwd, stdio: 'pipe', encoding: 'utf8',
    env: Object.assign({}, process.env, { GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' }) });
}
/* Stand-ins for the two real updaters: each writes its file only when the value changed, like decide(). */
/* The real update-feed stamps generatedAt on every run, so this stub always writes: that is why the reset, not a
   no-op branch, is what makes a same-minute race safe here. */
var FEED_STUB = [
  "'use strict';",
  "var fs = require('fs'), path = require('path');",
  "var f = path.join(__dirname, '..', 'feed.json');",
  "var next = { generatedAt: new Date().toISOString().replace(/\\.\\d+Z$/, 'Z'), n: Number(process.env.FAKE_FEED || 1) };",
  "fs.writeFileSync(f, JSON.stringify(next, null, 2) + '\\n');"
].join('\n');
var WEATHER_STUB = [
  "'use strict';",
  "var fs = require('fs'), path = require('path');",
  "var f = path.join(__dirname, '..', 'weather.json');",
  "var temp = Number(process.env.FAKE_TEMP || 21);",
  "var now = Date.now();",
  "var old = null;",
  "try { old = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { old = null; }",
  "var stale = !old || !(Date.parse(old.updated) > 0) || now - Date.parse(old.updated) > 120 * 60000;",
  "if (!old || old.temp !== temp || stale) {",
  "  fs.writeFileSync(f, JSON.stringify({ updated: new Date(now).toISOString().replace(/\\.\\d+Z$/, 'Z'), code: 0, cloud: 80, temp: temp }, null, 2) + '\\n');",
  "}"
].join('\n');

function setup(opts) {
  var tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fxp-'));
  var bare = path.join(tmp, 'o.git'), a = path.join(tmp, 'a'), b = path.join(tmp, 'b');
  sh('git init -q --bare -b main ' + bare);
  sh('git clone -q ' + bare + ' ' + a); sh('git checkout -q -b main', a);
  fs.mkdirSync(path.join(a, 'scripts'), { recursive: true });
  fs.writeFileSync(path.join(a, 'scripts/update-feed.js'), FEED_STUB);
  fs.writeFileSync(path.join(a, 'scripts/update-weather.js'), WEATHER_STUB);
  fs.writeFileSync(path.join(a, 'feed.json'), JSON.stringify({ generatedAt: '2026-12-18T00:00:00Z', n: 0 }, null, 2) + '\n');
  fs.writeFileSync(path.join(a, 'weather.json'), JSON.stringify({ updated: new Date().toISOString().replace(/\.\d+Z$/, 'Z'), code: 0, cloud: 10, temp: 20 }, null, 2) + '\n');
  sh('git add -A && git commit -q -m base && git push -q origin main', a);
  sh('git clone -q ' + bare + ' ' + b, tmp);  /* the job's checkout, taken before anything else moves */
  if (opts.moves) {
    if (opts.moves.feed) {
      var n = opts.moves.feed;
      fs.writeFileSync(path.join(a, 'feed.json'), JSON.stringify({ generatedAt: '2026-12-19T00:00:00Z', n: n }, null, 2) + '\n');
    }
    if (opts.moves.weather) {
      fs.writeFileSync(path.join(a, 'weather.json'), JSON.stringify({ updated: new Date().toISOString().replace(/\.\d+Z$/, 'Z'), code: 0, cloud: 90, temp: 99 }, null, 2) + '\n');
    }
    sh('git add -A && git commit -q -m "other job" && git push -q origin main', a);
  }
  if (opts.brokenRemote) {
    /* only the fetch side is broken: if the step ignored the failed fetch it could still push a stale snapshot */
    sh('git remote set-url origin ' + path.join(tmp, 'missing.git'), b);
    sh('git remote set-url --push origin ' + bare, b);
  }
  if (opts.rejectPushes) {
    var hook = path.join(bare, 'hooks/pre-receive');
    fs.writeFileSync(hook, '#!/bin/sh\nn=$(cat "$GIT_DIR/reject-count" 2>/dev/null || echo 0)\nn=$((n+1))\necho $n > "$GIT_DIR/reject-count"\nif [ ' + opts.rejectPushes + ' -eq 0 ] || [ $n -le ' + opts.rejectPushes + ' ]; then echo "rejected on purpose" >&2; exit 1; fi\nexit 0\n');
    fs.chmodSync(hook, 0o755);
  }
  return { tmp: tmp, bare: bare, b: b };
}

function runStep(env) {
  var ctx = setup(env);
  if (env.fakeFeed) { process.env.FAKE_FEED = String(env.fakeFeed); }
  if (env.fakeTemp) { process.env.FAKE_TEMP = String(env.fakeTemp); }
  var script = path.join(ctx.tmp, 's.sh');
  fs.writeFileSync(script, step);
  var code = 0, out = '';
  try { out = sh('bash ' + script, ctx.b); } catch (e) { code = e.status === undefined ? 1 : e.status; out = String(e.stdout || '') + String(e.stderr || ''); }
  var log = sh('git log --format=%s main', ctx.bare).trim().split('\n');
  return { code: code, log: log, bare: ctx.bare, out: out,
    feed: JSON.parse(sh('git show main:feed.json', ctx.bare)),
    weather: JSON.parse(sh('git show main:weather.json', ctx.bare)) };
}

var fails = 0;
function check(ok, label, extra) { if (!ok) { fails++; console.log('FAIL: ' + label + (extra ? ' :: ' + extra : '')); } }

/* 1. The same-minute race: both runs write feed.json, each with its own generatedAt. */
var r1 = runStep({ moves: { feed: 1 }, rejectPushes: 0, fakeFeed: 2, fakeTemp: 20 });
check(r1.code === 0, 'the step succeeds when both runs write the same file (no rebase conflict)', 'exit ' + r1.code + ' ' + r1.out.slice(-300));
check(r1.log[0] === 'Update feed.json (state and time only)', 'our commit lands on top of the other job', r1.log.slice(0, 3).join(' / '));
check(r1.feed.n === 2, 'the published feed.json is ours', 'n ' + r1.feed.n);

/* 2. Another job moved weather.json after the checkout: the feed commit lands and their snapshot is kept. */
var r2 = runStep({ moves: { weather: true }, rejectPushes: 0, fakeFeed: 3, fakeTemp: 99 });
check(r2.code === 0, 'the step succeeds when the remote moved ahead with another file', 'exit ' + r2.code + ' ' + r2.out.slice(-200));
check(r2.feed.n === 3, 'the published feed.json is ours', 'n ' + r2.feed.n);
check(r2.weather.temp === 99, 'the weather snapshot the other job published is kept, not overwritten', 'temp ' + r2.weather.temp);

/* 3. One rejected push, then the retry lands. */
var r3 = runStep({ moves: { weather: true }, rejectPushes: 1, fakeFeed: 3, fakeTemp: 99 });
check(r3.code === 0, 'the step retries a rejected push and succeeds', 'exit ' + r3.code + ' ' + r3.out.slice(-200));
check(r3.log[0] === 'Update feed.json (state and time only)', 'the retried feed commit lands', r3.log.slice(0, 3).join(' / '));

/* 4. Every push rejected: the step must fail honestly, not pretend it published. */
var r4 = runStep({ moves: { weather: true }, rejectPushes: 99, fakeFeed: 3, fakeTemp: 99 });
check(r4.code !== 0, 'the step fails when the push never lands', 'exit ' + r4.code);

/* 5. The remote is unreachable for fetch but reachable for push: a step that ignored the failed fetch would publish
   a stale snapshot and exit green, so this is what makes the guard itself covered. */
var r5 = runStep({ brokenRemote: true, fakeFeed: 7, fakeTemp: 42 });
check(r5.code !== 0, 'the step fails honestly when it cannot reach the remote for fetch', 'exit ' + r5.code);
check(r5.feed.n === 0, 'nothing stale is published when the fetch never succeeds', 'n ' + r5.feed.n);

console.log(fails ? 'feed-push-test FAIL ' + fails : 'PASS: feed publish step survives the same-file race, publishes on top of another job without losing its file, retries a rejected push and fails honestly');
process.exit(fails ? 1 : 0);
