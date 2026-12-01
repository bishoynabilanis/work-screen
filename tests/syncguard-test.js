const fs=require('fs'),vm=require('vm');
const h=fs.readFileSync(__dirname+'/../next/combined.html','utf8');
const i=h.indexOf('function sync(){');let fail=0;
if(i<0){console.log('FAIL no sync');process.exit(1);}
const j=h.indexOf('}setInterval(sync',i);
const src=h.slice(i,j+1);
const mk=()=>({classList:{toggle(){}}});
const ctx={window:{},document:{getElementById:mk},F:mk(),F2:mk()};vm.createContext(ctx);
try{vm.runInContext(src+';sync();',ctx);console.log('PASS sync no throw without Office3D');}catch(e){console.log('FAIL sync throws: '+e.message);fail++;}
ctx.window.Office3D=ctx.Office3D={followMode:()=>'tour'};
try{vm.runInContext('sync();',ctx);console.log('PASS sync runs with Office3D');}catch(e){console.log('FAIL '+e.message);fail++;}
console.log(fail?'FAIL '+fail:'0 FAIL');process.exit(fail?1:0);
