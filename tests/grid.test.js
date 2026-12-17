'use strict';
// Exercise the exact race loop functions, without the renderer or a browser.
const assert=require('node:assert/strict');
const html=require('node:fs').readFileSync(require.resolve('../index.html'),'utf8');
const maps=require('../maps'),Dynamics=require('../dynamics');
const part=(a,b)=>{const start=html.indexOf(a),end=html.indexOf(b,start);assert(start>=0&&end>start,a);return html.slice(start,end)};
const drive=new Function('ApexCircuits','Dynamics','td','activeMap','difficulty',`
const TOTAL_CARS=16,PLAYER_SLOT=12,STEP=1/120,puff=()=>{},splitRace=false,S='race',order=[],obstacles=[],LAPS=1;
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
const cars=Array.from({length:16},(_,s)=>{
  const idx=gridIdx(s),lat=gridLat(s),[x,z]=at(idx,lat);
  const c={...tuneAI(AI_CFG[s]||AI_SPEC[0]),spec:specs[s%specs.length],idx,lat,x,z,a:T[idx],vx:0,vz:0,vf:0,vl:0,spd:0,st:0,
    isP:false,onTrack:true,laps:0,maxLaps:0,gate:0,lineSide:null,best:Infinity,stuck:0,rng:mkRng(s+1),mist:0};
  Dynamics.reset(c);return c;
});
let raceT=0;
// Allow the same minimum average pace on the 25 km combined course.
const limit=activeMap.id==='nurburgring24h'?320*td.LEN/7004:320;
for(;raceT<limit&&order.length<16;raceT+=STEP){
  for(const c of cars)if(!c.done){phys(c,STEP,ai(c,STEP));trk(c,STEP)}
  collide();
}
return cars.map(c=>c.done?+c.finishT.toFixed(1):'stuck '+c.idx+' / '+N);
`);
for(const def of maps.LIST.slice(1)){
  if(process.argv[2]&&def.id!==process.argv[2])continue;
  const track=maps.buildTrackData(def);
  for(const diff of [2,0,1,3,4]){
    const times=drive(require('../circuits'),Dynamics,track,def,diff);
    console.log(def.id,diff,times.join(' '));
    assert(times.every(Number.isFinite));
  }
}
