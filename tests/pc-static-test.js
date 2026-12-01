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
ck('TV board fits portrait (width <= 4.4)',/tw = 4\.2/.test(src)||/tw = 4\.[0-4]/.test(src));
ck('floor 2 has glass on the stairs side too',/glassBoth: n === 2/.test(src));
ck('floor name is a sign above the TV, not on the floor',/zt.userData.floorSign = true/.test(src)&&!/zt.rotation.x = -Math.PI \/ 2/.test(src));
ck('desk front panel sits out and above the legs',/0\.57, 0\.64/.test(src));
process.exit(bad?1:0);
