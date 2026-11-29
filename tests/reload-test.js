/* Idea 66 test. Run: node tests/reload-test.js   (RELOAD_BAD=1 node tests/reload-test.js must FAIL)
   Runs the RELOAD66 block with a fake clock: hidden 9:59 = no reload, hidden 10:00 = one reload, shown with no hide = none. */
var fs = require('fs'), path = require('path'), vm = require('vm');
var app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8'), m = app.match(/\/\* RELOAD66-BEGIN[\s\S]*?RELOAD66-END \*\//);
var bad = [], n = 0; function chk(ok, t) { n++; if (!ok) { bad.push(t); } }
chk(!!m, 'RELOAD66 block found'); if (!m) { console.error('FAIL: block not found'); process.exit(1); }
var code = m[0];
if (process.env.RELOAD_BAD) { code = code.replace('now - was >= LIMIT', 'now - was >= 1'); }
var now = 1000, hidden = false, reloads = 0, fn = null;
var win = { location: { reload: function () { reloads++; } } }, doc = { get hidden() { return hidden; }, addEventListener: function (e, f) { if (e === 'visibilitychange') { fn = f; } } };
var ctx = { window: win, document: doc, Date: { now: function () { return now; } } };
vm.createContext(ctx); vm.runInContext(code, ctx);
function hide() { hidden = true; fn(); } function show() { hidden = false; fn(); }
show(); chk(reloads === 0, 'shown with no hide: no reload');
hide(); now += 599999; show(); chk(reloads === 0, 'hidden 9:59: no reload');
hide(); now += 600000; show(); chk(reloads === 1, 'hidden 10:00: one reload');
hide(); now += 3600000; show(); chk(reloads === 2, 'hidden 1 hour: reload');
hide(); hide(); now += 60000; show(); chk(reloads === 2, 'double hide event, 1 minute: no reload');
show(); chk(reloads === 2, 'show twice: no extra reload');
if (bad.length) { console.error('FAIL ' + bad.length + '/' + n + ': ' + bad.join('; ')); process.exit(1); }
console.log('PASS ' + n + '/' + n);
