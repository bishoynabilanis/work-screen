/* R6c minimap test. Run: node tests/minimap-test.js   (MINI_BAD=1..2 must FAIL)
   Every seat from feed.json (real roster) and the lounge must fall inside the minimap bounds MX0..MX1 x MZ0..MZ1 read from office3d.js, with the slab edge inside too,
   so dots, legend counts and click-to-fly can reach the whole building. */
'use strict';
var fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
var src = fs.readFileSync(path.join(root, 'office3d.js'), 'utf8');
if (process.env.MINI_BAD === '1') { src = src.replace('MZ1 = FP.z1 + 0.5', 'MZ1 = 28.5'); }
if (process.env.MINI_BAD === '2') { src = src.replace('MX0 = FP.x0', 'MX0 = -5.5'); }
var bad = [], n = 0; function chk(ok, t) { n++; if (!ok) { bad.push(t); } }
function need(re) { var m = re.exec(src); if (!m) { throw new Error('missing ' + re); } return m; }
var fpm = need(/var FP = \{ x0: ([-\d.]+), x1: ([-\d.]+), z0: ([-\d.]+), z1: ([-\d.]+) \}/), FP = { x0: +fpm[1], x1: +fpm[2], z0: +fpm[3], z1: +fpm[4] };
var mm = need(/MX0 = ([^,]+), MX1 = ([^,]+), MZ0 = ([^,]+), MZ1 = ([^,]+), W = /);
var M = new Function('FP', 'return [' + mm.slice(1, 5).join(',') + '];')(FP), MX0 = M[0], MX1 = M[1], MZ0 = M[2], MZ1 = M[3];
var CELL = +need(/var CELL = ([\d.]+)/)[1], ROW = +need(/ROW = ([\d.]+)/)[1], BLOCKS = {};
need(/var BLOCKS = \{([\s\S]*?)\n  \};/)[1].replace(/(\w+): \{ x: ([\d.]+), z: ([\d.]+), cols: (\d+) \}/g, function (m, k, x, z, c) { BLOCKS[k] = { x: +x, z: +z, cols: +c }; return m; });
var feed = JSON.parse(fs.readFileSync(path.join(root, 'feed.json'), 'utf8')), idx = {}, seats = 0;
feed.staff.forEach(function (m) { var b = BLOCKS[m.dept]; if (!b) { return; } var i = idx[m.dept] = (idx[m.dept] || 0) + 1, k = i - 1, x = b.x + (k % b.cols) * CELL, z = b.z + Math.floor(k / b.cols) * ROW - 0.72; seats++;
  chk(x >= MX0 && x <= MX1 && z >= MZ0 && z <= MZ1, 'seat ' + m.id + ' (' + x.toFixed(1) + ',' + z.toFixed(1) + ') inside the minimap'); });
chk(seats === feed.staff.length, 'all seats checked (' + seats + ')');
var lz = need(/var LX = ([\d.]+), LZ = ([\d.]+)/), LX = +lz[1], LZ = +lz[2];
chk(LX - 3.7 >= MX0 && LX + 3.7 <= MX1 && LZ - 2.9 >= MZ0 && LZ + 2.9 <= MZ1, 'lounge inside the minimap');
chk(MX0 <= FP.x0 && MX1 >= FP.x1 && MZ0 <= FP.z0 && MZ1 >= FP.z1, 'slab edge inside the minimap');
chk(MZ1 - FP.z1 <= 2 && MX1 - MX0 <= 45, 'no wasted space beyond 2 units');
if (bad.length) { console.log('FAIL ' + bad.length + ' of ' + n + ':\n - ' + bad.slice(0, 8).join('\n - ')); process.exit(1); }
console.log('minimap-test PASS ' + n + ' checks');
