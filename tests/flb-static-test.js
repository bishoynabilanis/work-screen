/* small-screen floor chip: shown for 5+ staff under 900 px wide in the work view, same rows as the board */
var fs = require('fs'), src = fs.readFileSync(__dirname + '/../next/office-next.js', 'utf8'), bad = 0;
function ck(n, c) { console.log((c ? 'ok   ' : 'FAIL ') + n); if (!c) { bad++; } }
ck('chip function exists', /function flbSync\(\)/.test(src));
ck('chip shows only for 5+ staff, narrow LANDSCAPE screens (portrait would sit under the Org chart buttons), work preset', /list\.length >= 5 && innerWidth < 900 && innerWidth \/ innerHeight >= 1\.1 && curPreset === 'work'/.test(src));
ck('chip is called from pagerSync (runs with every board redraw and preset)', /function pagerSync\(\) \{\s*flbSync\(\);/.test(src));
ck('chip text is escaped', /function esc9\(/.test(src) && /esc9\(nm\)/.test(src));
ck('chip does not take taps', /pointer-events:none/.test(src));
console.log(bad ? 'FAIL ' + bad : 'flb-static-test PASS ' + 5 + ' checks'); process.exit(bad ? 1 : 0);
