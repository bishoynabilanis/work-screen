// Idea 60: the short-landscape CSS must stay inside its media query and must not shrink, hide or recolour anything.
// LAND_BAD=1 adds deliberate faults to a copy of the CSS: every check must be able to fail (rule 132).
const fs = require('fs'), path = require('path');
let css = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8');
if (process.env.LAND_BAD) {
  css += '\n.o3-cams { display: none; }\n@media screen and (orientation: landscape) and (max-height: 500px) {\n  .o3-floors button { font-size: 12px; height: 30px; padding: 2px; }\n  html.o3-on:not(.o3-fs) .o3-alertbar { visibility: hidden; color: #888; }\n}\n@media screen and (max-width: 900px) {\n  html.o3-on:not(.o3-fs) .o3-clock { top: 0; }\n}\n';
}
const marker = css.indexOf('/* Idea 60');
const tail = css.slice(marker);
let ok = 0, bad = 0;
function check(name, cond) { if (cond) { ok++; } else { bad++; console.log('FAIL', name); } }
// split the tail into blocks: media header + body
const blocks = []; const re = /@media([^{]+)\{([\s\S]*?\n)\}/g; let m;
while ((m = re.exec(tail))) { blocks.push({ head: m[1].trim(), body: m[2] }); }
check('has landscape blocks', blocks.length >= 1);
check('every block is landscape and under 500px tall', blocks.length >= 1 && blocks.every(b => /orientation:\s*landscape/.test(b.head) && /max-height:\s*500px/.test(b.head)));
const outside = tail.replace(re, '').replace(/\/\*[\s\S]*?\*\//g, '').trim();
check('no CSS outside the media blocks', outside === '');
const allBody = blocks.map(b => b.body).join('\n');
check('no rule outside .o3-on:not(.o3-fs) scope', allBody.split('}').map(s => s.trim()).filter(Boolean).every(r => /^html\.o3-on:not\(\.o3-fs\)/.test(r)));
check('nothing hidden', !/display:\s*none|visibility:\s*hidden|opacity:\s*0\b/.test(allBody));
check('no font-size set', !/font-size/.test(allBody));
check('no height or padding that shrinks controls', !/(^|[^-])height:\s*\d+px/.test(allBody.replace(/min-height:[^;]*;/g, '').replace(/\.o3-stage \{[^}]*\}/g, '')) && !/padding/.test(allBody));
check('no colour changes', !/(^|[^-])color\s*:|background/.test(allBody));
check('stage keeps at least 300px', /min-height:\s*300px/.test(allBody));
check('nothing before the marker was touched (no unscoped o3-cams hide)', !/\.o3-cams \{ display: none/.test(css.slice(0, marker)));
console.log('landscape ' + (bad ? 'BAD' : 'ok') + ': ' + ok + ' passed, ' + bad + ' failed');
process.exit(bad ? 1 : 0);
