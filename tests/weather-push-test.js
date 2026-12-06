/* Weather push test. Run: node tests/weather-push-test.js   (WXP_BAD=1 node tests/weather-push-test.js must FAIL)
   Failure on 2026-12-06 (run 52): a run checks out the commit it was triggered on. Another job (weather dispatch, feed) pushed
   in between, so the plain "git push" was rejected. This runs the commit step of weather.yml against a local remote
   that moves ahead after the checkout, and expects the push to land. */
'use strict';
var fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
var root = path.join(__dirname, '..');
var wf = fs.readFileSync(path.join(root, '.github/workflows/weather.yml'), 'utf8');
var m = wf.match(/- run: \|\n((?:          .*\n?)+)/);
if (!m) { console.log('FAIL: commit step not found'); process.exit(1); }
var step = m[1].replace(/^ {10}/gm, '');
if (process.env.WXP_BAD) { step = step.replace(/set \+e[\s\S]*exit 1\n?/, 'git push\n'); }
function sh(cmd, cwd) { return cp.execSync(cmd, { cwd: cwd, stdio: 'pipe', encoding: 'utf8', env: Object.assign({}, process.env, { GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' }) }); }
var tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wxp-')), bare = path.join(tmp, 'o.git'), a = path.join(tmp, 'a'), b = path.join(tmp, 'b');
sh('git init -q --bare -b main ' + bare);
sh('git clone -q ' + bare + ' ' + a); sh('git checkout -q -b main', a);
fs.writeFileSync(path.join(a, 'weather.json'), '{"temp":20}\n'); fs.writeFileSync(path.join(a, 'feed.json'), '{}\n');
sh('git add -A && git commit -q -m base && git push -q origin main', a);
sh('git clone -q ' + bare + ' ' + b, tmp);          /* the job's checkout, taken now */
fs.writeFileSync(path.join(a, 'feed.json'), '{"n":1}\n');    /* another job pushes after that */
sh('git add -A && git commit -q -m other && git push -q origin main', a);
fs.writeFileSync(path.join(b, 'weather.json'), '{"temp":21}\n');
var ok = true, err = '';
try { fs.writeFileSync(path.join(tmp, 's.sh'), step.replace(/sleep \$\(\(i \* 5\)\)/, 'sleep 0')); sh('bash -e ' + path.join(tmp, 's.sh'), b); } catch (e) { ok = false; err = String(e.stderr || e.message).trim().split('\n').slice(-2).join(' / '); }
var log = sh('git log --format=%s main', bare).trim().split('\n');
var landed = ok && log[0] === 'Update weather.json (coarse)' && log.indexOf('other') > 0;
console.log(landed ? 'PASS: weather commit landed after the remote moved ahead' : 'FAIL: push rejected (' + err + ')');
process.exit(landed ? 0 : 1);
