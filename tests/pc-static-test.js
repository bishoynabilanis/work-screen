// PR C static checks. Run: node tests/pc-static-test.js [brk]
var fs=require('fs'),p=require('path');
var src=fs.readFileSync(p.join(__dirname,'../next/office-next.js'),'utf8');
var html=fs.readFileSync(p.join(__dirname,'../next/combined.html'),'utf8');
if(process.argv[2]==='brk'){src=src.replace('fz = F.D / 2 + UDs / 2 + 4.6','fz = F.D / 2 + 4.6').replace(/windowLeft: false/g,'windowLeft: true').replace("name === 'lift'","name === 'nolift'").replace('glassBoth: n === 2','glassBoth: false').replace('zt.userData.floorSign = true','').replace('0.57, 0.64','0.5, 0.5');html=html.replace('data-v="lift"','data-v="x"');}
var bad=0;function ck(n,c){console.log((c?'ok  ':'FAIL ')+n);if(!c)bad++;}
ck('surround uses building depth (floor 1 trees outside)',/fz = F\.D \/ 2 \+ UDs \/ 2 \+ 4\.6/.test(src));
ck('no floor has a left window',!/windowLeft: true/.test(src));
ck('lift preset exists',/name === 'lift'/.test(src));
ck('lift camera button exists',/data-v="lift"/.test(html));
ck('TV board width stays at or under 4.9 (the portrait fit itself is measured by tv-fit-test)',/tw = 4\.[0-9]\b/.test(src));
ck('floor 2 has glass on the stairs side too',/glassBoth: n === 2/.test(src));
ck('floor name is a sign above the TV, not on the floor',/zt.userData.floorSign = true/.test(src)&&!/zt.rotation.x = -Math.PI \/ 2/.test(src));
ck('desk front panel sits out and above the legs',/0\.57, 0\.26\)/.test(src));
ck('desk top is a real desk size (1.6 x 0.8, not the old 2.9 x 1.1)',/B\(d, 1\.6, 0\.08, 0\.8, deskTopM/.test(src)&&!/B\(d, 2\.9, 0\.08, 1\.1, deskTopM/.test(src));
ck('desk spacing is 3.0 m between desk centres',/PXc = 3\.0/.test(src));
ck('carpet is warm stone, not the department colour; one blue edge only',/color: 0xbfb5a2/.test(src)&&!/color: acc, transparent: true, opacity: 0\.85/.test(src));
ck('each desk has a light pool',/lightPool\(d\)/.test(src));
ck('pendant lamps keep 3.4 m clear of the TV board centre',/Math\.abs\(s\.x - tvX\(F\)\) < 3\.4\) \{ return; \} pend\.push/.test(src));
process.exit(bad?1:0);
