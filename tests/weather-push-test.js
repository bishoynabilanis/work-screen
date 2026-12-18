/* Weather publish step. Run: node tests/weather-push-test.js   (WXP_BAD=1, WXP_BAD=2 and WXP_BAD=3 must each FAIL)
   Two real incidents are covered here.
   2026-12-06 (run 52): another job pushed after the checkout, so a plain "git push" was rejected. The fix then was a
   pull-rebase loop, which works when the other job changed a different file.
   2026-12-18 (run 50383454220): the hourly cron and the watchdog dispatch landed in the same minute and both wrote
   weather.json, so that loop hit "CONFLICT (content): Merge conflict in weather.json" on all four tries and the run
   went red. The step now never rebases: it starts from the current main, lets the updater decide again on top of it,
   and only pushes when there is a real change.
   This runs the step from weather.yml against a local remote that moves ahead, for four cases. */
'use strict';
var fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
var root = path.join(__dirname, '..');
var wf = fs.readFileSync(path.join(root, '.github/workflows/weather.yml'), 'utf8');
var m = wf.match(/- run: \|\n((?:          .*\n?)+)/);
if (!m) { console.log('FAIL: the publish step is not the first run block in weather.yml'); process.exit(1); }
var step = m[1].replace(/^ {10}/gm, '');
if (step.indexOf('git pull --rebase') >= 0) { console.log('FAIL: the publish step still rebases'); process.exit(1); }
if (step.indexOf('timeout 30 git fetch') < 0) { console.log('FAIL: the fetch is not bounded, so one stalled attempt can eat the whole job'); process.exit(1); }
if (process.env.WXP_BAD === '1') {
  /* the code that failed on 2026-12-18 */
  step = 'node scripts/update-weather.js\n' +
    'git add weather.json\n' +
    'git diff --cached --quiet && exit 0\n' +
    'git commit -m "Update weather.json (coarse)"\n' +
    'for i in 1 2 3 4; do\n' +
    '  if git pull --rebase && git push; then exit 0; fi\n' +
    '  git rebase --abort 2>/dev/null || true\n' +
    '  sleep 0\n' +
    'done\n' +
    'exit 1\n';
} else if (process.env.WXP_BAD === '2') {
  step = step.split('git reset -q --hard origin/main').join(':'); /* regenerate on a stale checkout: the push can only be rejected */
} else if (process.env.WXP_BAD === '3') {
  /* the guard is gone: a failed fetch falls through and a stale snapshot gets published */
  step = step.split('if ! timeout 30 git fetch -q origin main; then echo "fetch attempt $i failed or timed out"; sleep $((i * 5)); continue; fi')
             .join('timeout 30 git fetch -q origin main || true');
}
step = step.replace(/sleep \$\(\(i \* 5\)\)/g, 'sleep 0');

function sh(cmd, cwd) {
  return cp.execSync(cmd, { cwd: cwd, stdio: 'pipe', encoding: 'utf8',
    env: Object.assign({}, process.env, { GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' }) });
}
/* A stand-in for scripts/update-weather.js: it writes the snapshot only when the value changed or the published
   file is missing or older than the 120-minute heartbeat, exactly like the real updater's decide(). */
var STUB = [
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
  var tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wxp-'));
  var bare = path.join(tmp, 'o.git'), a = path.join(tmp, 'a'), b = path.join(tmp, 'b');
  sh('git init -q --bare -b main ' + bare);
  sh('git clone -q ' + bare + ' ' + a); sh('git checkout -q -b main', a);
  fs.mkdirSync(path.join(a, 'scripts'), { recursive: true });
  fs.writeFileSync(path.join(a, 'scripts/update-weather.js'), STUB);
  fs.writeFileSync(path.join(a, 'weather.json'), JSON.stringify({ updated: '2026-12-18T00:00:00Z', code: 0, cloud: 10, temp: 20 }, null, 2) + '\n');
  fs.writeFileSync(path.join(a, 'feed.json'), '{}\n');
  sh('git add -A && git commit -q -m base && git push -q origin main', a);
  sh('git clone -q ' + bare + ' ' + b, tmp);  /* the job's checkout, taken before anything else moves */
  if (opts.moves) {
    if (opts.moves.weather) { fs.writeFileSync(path.join(a, 'weather.json'), JSON.stringify({ updated: new Date().toISOString().replace(/\.\d+Z$/, 'Z'), code: 0, cloud: 90, temp: 99 }, null, 2) + '\n'); }
    if (opts.moves.feed) { fs.writeFileSync(path.join(a, 'feed.json'), '{"n":1}\n'); }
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
  if (env.fakeTemp) { process.env.FAKE_TEMP = String(env.fakeTemp); }
  var script = path.join(ctx.tmp, 's.sh');
  fs.writeFileSync(script, step);
  var code = 0, out = '';
  try { out = sh('bash ' + script, ctx.b); } catch (e) { code = e.status === undefined ? 1 : e.status; out = String(e.stdout || '') + String(e.stderr || ''); }
  var log = sh('git log --format=%s main', ctx.bare).trim().split('\n');
  var published = JSON.parse(sh('git show main:weather.json', ctx.bare));
  return { code: code, log: log, published: published, out: out };
}

var fails = 0;
function check(ok, label, extra) { if (!ok) { fails++; console.log('FAIL: ' + label + (extra ? ' :: ' + extra : '')); } }

/* 1. Another job pushed a different file after the checkout: the snapshot must still land. */
var r1 = runStep({ moves: { feed: true }, rejectPushes: 0 });
check(r1.code === 0, 'the step succeeds when the remote moved ahead with another file', 'exit ' + r1.code + ' ' + r1.out.slice(-200));
check(r1.log[0] === 'Update weather.json (coarse)', 'the snapshot commit lands on top of the other job', r1.log.slice(0, 3).join(' / '));
check(r1.published.temp === 21, 'the published file is ours', 'temp ' + r1.published.temp);

/* 2. The 2026-12-18 case: another run already published a fresher weather.json in the same minute. */
var r2 = runStep({ moves: { weather: true }, rejectPushes: 0, fakeTemp: 99 }); /* both runs read the same weather */
check(r2.code === 0, 'the step succeeds when a fresher snapshot already landed (no rebase conflict)', 'exit ' + r2.code + ' ' + r2.out.slice(-300));
check(r2.published.temp === 99, 'the fresher published snapshot is kept, not overwritten by a stale one', 'temp ' + r2.published.temp);
check(r2.log[0] === 'other job', 'no empty or duplicate commit is added', r2.log.slice(0, 3).join(' / '));

/* 3. One rejected push, then the retry lands. */
var r3 = runStep({ moves: { feed: true }, rejectPushes: 1 });
check(r3.code === 0, 'the step retries a rejected push and succeeds', 'exit ' + r3.code + ' ' + r3.out.slice(-200));
check(r3.log[0] === 'Update weather.json (coarse)', 'the retried snapshot lands', r3.log.slice(0, 3).join(' / '));

/* 4. Every push rejected: the step must fail honestly, not pretend it published. */
var r4 = runStep({ moves: { feed: true }, rejectPushes: 99 });
check(r4.code !== 0, 'the step fails when the push never lands', 'exit ' + r4.code);

/* 5. The remote is unreachable: a stalled or failing fetch must not publish anything or hang forever. */
var r5 = runStep({ brokenRemote: true, fakeTemp: 42 });
check(r5.code !== 0, 'the step fails honestly when it cannot reach the remote', 'exit ' + r5.code);
check(r5.published.temp === 20, 'nothing stale is published when the fetch never succeeds', 'temp ' + r5.published.temp);

console.log(fails ? 'weather-push-test FAIL ' + fails : 'PASS: weather publish step survives the same-file race, keeps a fresher snapshot, retries a rejected push and fails honestly');
process.exit(fails ? 1 : 0);
