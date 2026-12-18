'use strict';
// Exercise the exact race loop functions, without the renderer or a browser.
const assert=require('node:assert/strict');
const html=require('node:fs').readFileSync(require.resolve('../index.html'),'utf8');
const maps=require('../maps'),Dynamics=require('../dynamics');
const part=(a,b)=>{const start=html.indexOf(a),end=html.indexOf(b,start);assert(start>=0&&end>start,a);return html.slice(start,end)};
const drive=new Function('ApexCircuits','Dynamics','td','activeMap','difficulty','pilot','laps',`
${part('const TOTAL_CARS=', '\n')}
const STEP=1/120,impact=(c,x,z,nx,nz,speed)=>{if(speed>3)contacts++},splitRace=false,S='race',order=[],obstacles=[],LAPS=laps;
const damp=(k,dt)=>1-Math.exp(-k*dt),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
${part('const dA=','let seed=')}
${part('let P,N,LEN','applyTrack(APEX_MAPS')}
applyTrack(td);
${part('const gridIdx=','\n')}
${part('const AI_SPEC=','const ALT_LIV=')}
${part('function respawn(c)','function newGrid')}
${part('function sameDeck(','function collideOnlineCars(')}
${part('const SLOPE_G=','function fx(c')}
selectedDiff=difficulty;
const specs=Object.values(Dynamics.profiles);
const cars=Array.from({length:pilot?.solo?1:TOTAL_CARS},(_,s)=>{
  const idx=gridIdx(s),lat=gridLat(s),[x,z]=at(idx,lat);
  if(Math.abs(lat)+specs[s%specs.length].width/2>width[idx])throw Error("grid width "+s);
  const c={...tuneAI(AI_CFG[s]||AI_SPEC[0]),spec:specs[s%specs.length],idx,lat,x,z,a:T[idx],vx:0,vz:0,vf:0,vl:0,spd:0,st:0,
    isP:false,onTrack:true,laps:0,maxLaps:0,gate:0,lineSide:null,best:Infinity,stuck:0,rng:mkRng(s+1),mist:0};
  if(pilot&&(pilot.solo||s===PLAYER_SLOT))Object.assign(c,pilot);
  Dynamics.reset(c);return c;
});
let raceT=0,contacts=0;
// Allow the same minimum average pace on the 25 km combined course.
const limit=activeMap.id==='nurburgring24h'?320*td.LEN/7004:320;
for(;raceT<limit*laps&&order.length<cars.length;raceT+=STEP){
  for(const c of cars)if(!c.done){phys(c,STEP,ai(c,STEP));trk(c,STEP)}
  collide();
}
return {contacts,place:1+order.indexOf(cars[PLAYER_SLOT]),times:cars.map(c=>c.done?+c.finishT.toFixed(2):'stuck '+c.idx+' / '+N),
 errors:cars.reduce((n,c)=>n+(c.errors||0),0),lap:cars.map(c=>+c.best.toFixed(2))};
`);
// Same acceleration, grip and brakes as a human. The pace reference is
// a solo lap at a repeatable attack pace. Speed targets only affect inputs.
const master={pw:1,skill:1.18,bm:1.64,apex:1,wob:0,lane:0,react:1.5,mistake:0,steer:1.19,look:1.07,gap:5.5};
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
function median(values){
 const sorted=values.slice().sort((a,b)=>a-b);
 return (sorted[15]+sorted[16])/2;
}
const margins=[0,0,0,0,0],spreads=margins.slice(),mistakes=margins.slice();
for(const def of maps.LIST){
 if(process.argv[2]&&def.id!==process.argv[2])continue;
 const track=maps.buildTrackData(def);
 const race=(diff,pilot=null,laps=1)=>drive(require('../circuits'),Dynamics,track,def,diff,pilot,laps);
 if(process.env.CHALLENGE){
  const result=race(4,{...master,skill:1.30,react:1.85,gap:4.3},Number(process.env.CHALLENGE));
  console.log(def.id,result.place,result.times[12],result.times.slice().sort((a,b)=>a-b).slice(0,2));
  continue;
 }
 const ref=race(4,{...master,solo:true}).lap[0];
 const field=[];
 for(let diff=0;diff<5;diff++){
  const {times,lap,errors,contacts}=race(diff);
  assert.equal(times.length,32);assert(times.every(Number.isFinite));
  const pace=median(lap),winner=Math.min(...times);
  const cv=Math.sqrt(mean(lap.map(t=>(t/mean(lap)-1)**2)));
  console.log(JSON.stringify({id:def.id,diff,ref,pace,winner,cv,errors,contacts,times,lap}));
  if(diff){
   assert(pace<field[diff-1].pace,def.id+' pace');
   assert(winner<field[diff-1].winner,def.id+' winner');
  }
  spreads[diff]+=cv;mistakes[diff]+=errors;
  field.push({pace,winner});
 }
 for(const [i,f] of field.entries())margins[i]+=(f.pace-ref)/field[1].pace;
}
if(!process.argv[2]&&!process.env.CHALLENGE){
 const difficulty=margins.map(m=>margins[1]/m);
 console.log('Inverse recovery margin',difficulty);
 for(let i=1;i<5;i++){
  assert(spreads[i]<spreads[i-1],'field consistency '+i);
  assert(mistakes[i]<mistakes[i-1],'driver mistakes '+i);
 }
 assert.equal(mistakes[4],0);
 for(const i of [2,3])assert(Math.abs(difficulty[i]/difficulty[i+1]-.5)<.04,'difficulty step '+i);
}
