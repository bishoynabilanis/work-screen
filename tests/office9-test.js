/* Run: node tests/office9-test.js. Source checks for the owner's office (floor 9) and the TV boards. Browser renders are separate (see the PR). */
var fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), fails = 0, n = 0;
function chk(ok, m) { n++; if (!ok) { fails++; console.log('FAIL: ' + m); } }
var on = fs.readFileSync(path.join(root, 'next', 'office-next.js'), 'utf8'), html = fs.readFileSync(path.join(root, 'next', 'combined.html'), 'utf8'), lang = fs.readFileSync(path.join(root, 'next', 'lang.js'), 'utf8');
var ex = on.slice(on.indexOf('function buildExec(g, F)'), on.indexOf('function placeSeated'));
chk(ex.length > 1000, 'found buildExec');
chk(!/\bplant\(g,/.test(ex), 'floor 9 has no plants');
chk(/var OW = 25\.8/.test(ex) && /wallP/.test(ex) && /woodD/.test(ex), 'owner office has solid walls and a wooden door');
chk(!/\[16\.2, 25\.8\]/.test(ex), 'the owner side is no longer a glass partition');
chk(/buildCctv\(g\)/.test(ex), 'the owner office builds the camera TV');
chk(/CCTV\.rt\.viewport\.set\(/.test(on) && /CCTV\.rt\.scissor\.set\(/.test(on) && /while \(CCTV\.k < 4\)/.test(on), 'camera TV places 4 tiles on the render target and fills all at first sight');
chk(/CCTV_VIEWS = \['building', 'tower', 'top', 'entrance'\]/.test(on) && /FL\.n !== 9\) \{ return; \}/.test(on), 'camera TV shows 4 building views and renders only on floor 9');
chk(/name === 'owner' \|\| name === 'door'\) && FL && FL\.n !== 9\) \{ buildFloor\(9\)/.test(on) && /name === 'owner' && F\.v === 'exec'/.test(on) && /name === 'door' && F\.v === 'exec'/.test(on), 'owner and door camera views exist and switch to floor 9');
chk(/data-v="owner"/.test(html) && /data-v="door"/.test(html), 'camera menu has the owner and door buttons');
chk(/'مكتب المالك': "Owner's office"/.test(lang) && /'باب مكتب المالك': "Owner's office door"/.test(lang), 'English labels for the two buttons');
chk(/mon = new THREE\.Group\(\)/.test(ex) && /lap = new THREE\.Group\(\)/.test(ex) && /lap\.rotation\.y = 0\.12/.test(ex), 'owner desk has a monitor and a laptop facing the chair');
chk(/var TV_W = 1500, TV_H = 572, TV_S = /.test(on) && /Math\.round\(TV_W \* TV_S\)/.test(on) && /setTransform\(TV_S, 0, 0, TV_S, 0, 0\)/.test(on), 'TV board canvas is drawn at TV_S times the pixels');
chk(/tw = 4\.9/.test(on) && /var TV_GAP = 2\.75;/.test(on) && /anisotropy = 16/.test(on), 'TV board is 4.9 wide, the two boards do not overlap, anisotropy 16');
console.log(fails ? 'office9-test FAIL ' + fails + ' of ' + n : 'office9-test PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
