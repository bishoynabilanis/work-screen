/* Signed status lines test. Run: node tests/feed-sig-test.js   (SIG_BAD=1..6 must FAIL). The key is passed in as an argument, no secret needed.
   BAD: 1 bad signature accepted when enforcing, 2 stale ts accepted, 3 signature does not cover the state, 4 hop signature does not cover the role,
   5 unsigned accepted when enforcing, 6 no key still checks (forks and tests would break). */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto'), bad = process.env.SIG_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var src = fs.readFileSync(path.join(__dirname, '../scripts/update-feed.js'), 'utf8');
function rep(a, b) { if (src.indexOf(a) < 0) { throw new Error('bad-mode anchor missing: ' + a); } src = src.replace(a, b); }
if (bad === '1') { rep("want.length === got.length && crypto.timingSafeEqual(want, got) ? 'ok' : 'bad'", "'ok'"); }
if (bad === '2') { rep("if (Math.abs(msgTime - b.ts) > SIG_WINDOW_S) { return 'bad'; }", ''); }
if (bad === '3') { rep("[typeof b.id === 'string' ? b.id : '', typeof b.name === 'string' ? b.name : '', b.state]", "[typeof b.id === 'string' ? b.id : '', typeof b.name === 'string' ? b.name : '']"); }
if (bad === '4') { rep("[b.task, b.from, b.to, b.role]", "[b.task, b.from, b.to]"); }
if (bad === '5') { rep("return v === 'ok' || !req;", "return true;"); }
if (bad === '6') { rep("if (!key) { return true; }", "key = key || 'x';"); }
var m = { exports: {} }; new Function('require', 'module', 'exports', '__dirname', src)(require, m, m.exports, path.join(__dirname, '../scripts'));
var U = m.exports, KEY = 'test-key-not-a-secret-0123456789abcdef', NOW = 1800000000;
function sign(parts, ts, key) { return crypto.createHmac('sha256', key || KEY).update(parts.concat([String(ts)]).join('|')).digest('hex'); }
function line(body, time) { return JSON.stringify({ event: 'message', time: time || NOW, message: JSON.stringify(body) }); }
function wl(o, ts, key) { var b = Object.assign({ id: 't5', name: 'scout', state: 'done' }, o); if (ts !== null) { b.ts = ts === undefined ? NOW : ts; b.sig = sign([b.id, b.name, b.state], b.ts, key); } return b; }
function hl(o, ts, key) { var b = Object.assign({ task: 'task-1', from: 'omar', to: 'sara', role: 'maker', state: 'done' }, o); if (ts !== null) { b.ts = ts === undefined ? NOW : ts; b.sig = sign([b.task, b.from, b.to, b.role], b.ts, key); } return b; }
var enf = { key: KEY, require: true };
/* worker lines */
chk(U.parseStream(line(wl({})), enf).length === 1, 'valid signature accepted');
chk(U.parseStream(line(wl({ state: 'blocked' }, NOW, KEY).sig ? Object.assign(wl({}), { state: 'blocked' }) : {}), enf).length === 0, 'signature over another state is dropped (state is covered)');
chk(U.parseStream(line(Object.assign(wl({}), { sig: sign(['t5', 'scout', 'done'], NOW, 'other-key') })), enf).length === 0, 'signature from another key dropped');
chk(U.parseStream(line(wl({}, NOW - 700), NOW), enf).length === 0, 'stale ts dropped (700 s old)');
chk(U.parseStream(line(wl({}, NOW + 700), NOW), enf).length === 0, 'future ts dropped (700 s ahead)');
chk(U.parseStream(line(wl({}, NOW - 500), NOW), enf).length === 1, 'ts inside the window accepted');
chk(U.parseStream(line(wl({}, null)), enf).length === 0, 'unsigned line dropped when enforcing');
chk(U.parseStream(line(Object.assign(wl({}), { sig: 'zz' })), enf).length === 0, 'malformed sig dropped');
chk(U.parseStream(line(Object.assign(wl({}), { ts: 'x' })), enf).length === 0, 'non-numeric ts dropped');
chk(U.parseStream(line(Object.assign(wl({ id: 'q14' }), { id: 't5' })), enf).length === 0, 'signature over another id dropped (id is covered)');
chk(U.parseStream(line(Object.assign(wl({}), { name: 'jessica-dev' })), enf).length === 0, 'signature over another name dropped (name is covered)');
chk(U.parseStream(line(wl({}, null)), { key: KEY, require: false }).length === 1, 'log-only keeps unsigned lines');
chk(U.parseStream(line(Object.assign(wl({}), { sig: 'f'.repeat(64) })), { key: KEY, require: false }).length === 1, 'log-only keeps bad lines too');
var c = { signed: 0, unsigned: 0, bad: 0 }; U.parseStream([line(wl({})), line(wl({}, null)), line(Object.assign(wl({}), { sig: 'f'.repeat(64) }))].join('\n'), { key: KEY, require: false, counts: c });
chk(c.signed === 1 && c.unsigned === 1 && c.bad === 1, 'counts: one signed, one unsigned, one bad');
chk(U.parseStream(line(wl({}, null)), { key: '', require: true }).length === 1, 'no key set: nothing is checked (forks and tests keep working)');
chk(U.parseStream(line(wl({}, null)), undefined).length === 1, 'no opts: behaves as before');
/* hop lines */
chk(U.parseHops(line(hl({})), enf).length === 1, 'hop: valid signature accepted');
chk(U.parseHops(line(Object.assign(hl({}), { role: 'review1' })), enf).length === 0, 'hop: signature over another role dropped (role is covered)');
chk(U.parseHops(line(Object.assign(hl({}), { to: 'x' })), enf).length === 0, 'hop: signature over another to dropped');
chk(U.parseHops(line(hl({}, NOW - 700), NOW), enf).length === 0, 'hop: stale ts dropped');
chk(U.parseHops(line(hl({}, null)), enf).length === 0, 'hop: unsigned dropped when enforcing');
chk(U.parseHops(line(hl({}, null)), { key: KEY, require: false }).length === 1, 'hop: log-only keeps unsigned');
/* the scheme matches the one-line agent command */
var cl = require('child_process').spawnSync('sh', ['-c', "printf '%s' 't5|scout|done|1800000000' | openssl dgst -sha256 -hmac '" + KEY + "' -r | cut -d' ' -f1"]).stdout.toString().trim();
chk(!cl || cl === sign(['t5', 'scout', 'done'], 1800000000), 'openssl one-liner gives the same signature as the verifier' + (cl ? '' : ' (openssl missing, skipped)'));
chk(U.REQUIRE_SIG === false || U.REQUIRE_SIG === true, 'REQUIRE_SIG constant exists');
console.log(fails ? 'feed-sig-test FAIL ' + fails + ' of ' + n : 'feed-sig-test PASS ' + n + ' checks'); process.exitCode = fails ? 1 : 0;
