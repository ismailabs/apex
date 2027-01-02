'use strict';
// Exercise the exact race loop functions, without the renderer or a browser.
const assert=require('node:assert/strict');
const html=require('node:fs').readFileSync(require.resolve('../index.html'),'utf8');

const part=(a,b)=>{const start=html.indexOf(a),end=html.indexOf(b,start);assert(start>=0&&end>start,a);return html.slice(start,end)};
const drive=new Function('APEX_NET_CODEC','ApexCircuits','Dynamics','td','activeMap','difficulty','pilot','laps','rain','leader','WorldSim','WorldRoad',`
${part('const TOTAL_CARS=', '\n')}
const STEP=1/120,impact=(c,x,z,nx,nz,speed)=>{if(speed>3)contacts++},splitRace=false,S='race',order=[],obstacles=[],LAPS=laps;
const damp=(k,dt)=>1-Math.exp(-k*dt),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
${part('const dA=','let seed=')}
${part('let P,N,LEN','function setTrack(')}
applyTrack(td);
${part('const gridIdx=','\n')}
${part('const AI_SPEC=','const ALT_LIV=')}
${part('function respawn(c)','function newGrid')}
${part('function sameDeck(','function collideOnlineCars(')}
${part('const SLOPE_G=','function fx(c')}
${part('const rankLap=', 'const score=')}
selectedDiff=difficulty;
const specs=Object.values(Dynamics.profiles);
const cars=Array.from({length:pilot?.solo?1:leader?2:TOTAL_CARS+(world?1:0)},(_,s)=>{
  const idx=gridIdx(s),lat=gridLat(s),[x,z]=at(idx,lat);
  if(Math.abs(lat)+specs[s%specs.length].width/2>width[idx])throw Error("grid width "+s);
  const c={...tuneAI(AI_CFG[s]||AI_SPEC[0]),spec:specs[s%specs.length],idx,lat,x,z,a:T[idx],vx:0,vz:0,vf:0,vl:0,spd:0,st:0,
    slot:s,isP:false,onTrack:true,laps:0,maxLaps:0,gate:0,lineSide:null,best:Infinity,stuck:0,rng:mkRng(s+1),mist:0};
  if(pilot&&(pilot.solo||s===PLAYER_SLOT))Object.assign(c,pilot);
  if(leader&&s===0)Object.assign(c,leader);
  Dynamics.reset(c);return c;
});
if(world){
 world.sim=WorldSim.create(world,WorldRoad,Dynamics,cars,{},{
  traffic:!!pilot?.living,hit:(a,b,x,z,nx,nz,v)=>{contacts++;pilot?.onImpact?.(a.actor,b.actor,a.metres,a.lat,v)}
 });
 for(const [i,c] of cars.entries()){
  c.slot=i;c.actor=i;c.routeChoice=pilot?.routeChoice;
 }
 pilot?.arrange?.(world.sim,cars);
}
let raceT=0,contacts=0,portals=0,off=0,resets=0;
const resetCar=respawn;respawn=c=>{resets++;resetCar(c)};
const roof=new Uint8Array(N);
if(rain)for(const [start,end] of activeMap.tunnels||[]){
 for(let i=station(start);i!==station(end);i=(i+1)%N)roof[i]=1;
}
// Allow the same minimum average pace on the 25 km combined course.
const limit=world?(pilot?.seconds||5100):activeMap.id==='nurburgring24h'?320*td.LEN/7004:320;
for(;raceT<limit*laps&&order.length<cars.length;raceT+=STEP){
  if(world){
   world.sim.begin(phys);
   if(pilot?.progress&&world.sim.tick%(pilot.interval||12000)===0)pilot.progress(world.sim,cars,order)
  }
  for(const c of cars)if(!c.done){
   if(world){world.sim.surface(c);if(world.branch[c.idx])c.visits=(c.visits||0)|(1<<world.branch[c.idx])}
   if(rain){
    if(c.inside!==undefined&&!!roof[c.idx]!==c.inside)portals++;
    c.inside=!!roof[c.idx];c.wetRoof=roof;c.rainGrip=rain;
    c.handling=c.inside?null:rain;
   }
   phys(c,STEP,ai(c,STEP));trk(c,STEP);if(!c.onTrack)off++;
  }
  if(world){world.sim.finish(order);if(cars.every(c=>c.done))break}
  else collide();
}
return {report:world?cars.map(c=>[c.idx,c.gates,c.recoveries||0,c.spd,c.a,c.lat,Math.round(c.metres),c.longestJump||0,c.visits||0]):null,off,resets,contacts,portals,defences:cars.filter(c=>c.defendUntil).length,place:1+order.indexOf(cars[PLAYER_SLOT]),times:cars.map(c=>c.done?+c.finishT.toFixed(2):'stuck '+c.idx+' / '+N),
 errors:cars.reduce((n,c)=>n+(c.errors||0),0),lap:cars.map(c=>+c.best.toFixed(2))};
`);
module.exports=(...args)=>{
 args.length=10;
 return drive(...args,require('../world-sim'),require('../world-road'))
};
