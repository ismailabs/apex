'use strict';
// Exercise the exact race loop functions, without the renderer or a browser.
const assert=require('node:assert/strict');
const maps=require('../maps'),Dynamics=require('../dynamics'),drive=require('../tools/grid-sim');
// Same acceleration, grip and brakes as a human. The pace reference is
// a solo lap at a repeatable attack pace. Speed targets only affect inputs.
const master={raceLine:false,throttle:1,goal:1,pw:1,skill:1.18,bm:1.64,apex:1,wob:0,lane:0,react:1.5,mistake:0,steer:1.19,look:1.07,gap:5.5};
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
function median(values){
 const sorted=values.slice().sort((a,b)=>a-b);
 return (sorted[15]+sorted[16])/2;
}
// Standing starts from 5a9c0ba with the same grid, seeds and finish logic.
// The upgraded drivers must beat the previous winners and their own slower
// tiers, including the midfield. A narrow target gap would punish improvement.
const previous={
 classic:[42.5, 40.11, 39.17],
 sepang:[103.16, 96.97, 93.86],
 monaco:[72.26, 67.99, 66.07],
 spa:[121.63, 114.28, 110.73],
 silverstone:[106.26, 99.73, 97.03],
 nurburgring24h:[487.77, 460.29, 444.11],
 suzuka:[117.98, 111.41, 107.51],
 singapore:[103.62, 97.68, 94.42],
 shanghai:[108.69, 102.06, 98.73],
 bahrain:[102.88, 97.03, 94.31],
 cota:[113.97, 107.08, 103.61],
 interlagos:[85.86, 80.76, 77.94]
};
const mistakes=[0,0,0,0,0],spreads=mistakes.slice(),impacts=mistakes.slice();
for(const def of maps.LIST){
 if(process.argv[2]&&def.id!==process.argv[2])continue;
 const track=maps.buildTrackData(def);
 const race=(diff,pilot=null,laps=1)=>drive(require('../net-codec'),require('../circuits'),Dynamics,track,def,diff,pilot,laps);
 if(process.env.CHALLENGE){
  const result=race(4,{...master,skill:1.30,react:1.85,gap:4.3},Number(process.env.CHALLENGE));
  console.log(def.id,result.place,result.times[12],result.times.slice().sort((a,b)=>a-b).slice(0,2));
  continue;
 }
 if(process.env.APEX_P13){
  // Keep the same driver across all five fields. A useful comparison, not a human win rate.
  for(let diff=0;diff<5;diff++){
   const result=race(diff,master),sorted=result.times.slice().sort((a,b)=>a-b);
   assert(result.times.every(Number.isFinite));
   console.log(JSON.stringify({id:def.id,diff,place:result.place,
     first:+(result.times[12]-sorted[0]).toFixed(2),tenth:+(result.times[12]-sorted[9]).toFixed(2)}));
  }
  continue;
 }
 const ref=race(4,{...master,solo:true}).lap[0];
 const qualifying=race(4,{solo:true},2);
 assert.equal(qualifying.resets+qualifying.contacts+qualifying.off,0,def.id+' clean qualifying');
 assert(qualifying.lap[0]<ref,def.id+' previous reference');
 if(def.id==='classic')assert(qualifying.lap[0]<33.442,'Classic attacking lap');
 const field=[];
 for(let diff=0;diff<5;diff++){
  const {times,lap,errors,contacts,resets,off,defences}=race(diff);
  assert.equal(resets,0,def.id+' unexpected recovery');
  assert.equal(times.length,32);assert(times.every(Number.isFinite));
  const pace=median(lap),winner=Math.min(...times);
  if(diff<2)assert(Math.abs(winner/ref-1-[.330,.165][diff])<[.02,.015][diff],def.id+' leader gap at '+diff);
  else assert(winner<previous[def.id][diff-2]*.96,def.id+' improved winner at '+diff);
  const tenth=times.slice().sort((a,b)=>a-b)[9];
  if(diff)assert(tenth<field[diff-1].tenth,def.id+' top ten pace');
  const cv=Math.sqrt(mean(lap.map(t=>(t/mean(lap)-1)**2)));
  console.log(JSON.stringify({id:def.id,diff,ref,pace,winner,cv,errors,contacts,off,defences,flying:qualifying.lap[0],tenth}));
  if(diff){
   assert(pace<field[diff-1].pace,def.id+' pace');
   assert(winner<field[diff-1].winner,def.id+' winner');
  }
  spreads[diff]+=cv;mistakes[diff]+=errors;impacts[diff]+=contacts;
  field.push({pace,winner,tenth});
 }
}
if(!process.argv[2]&&!process.env.CHALLENGE&&!process.env.APEX_P13){
 const def=maps.LIST.find(m=>m.id==='monaco');
 const wet=drive(require('../net-codec'),require('../circuits'),Dynamics,maps.buildTrackData(def),def,2,master,1,require('../environment').presets.rain.handling);
 assert(wet.times.every(Number.isFinite)&&wet.portals>=64,'Monaco wet to dry braking and exit');
 console.log('Monaco grip transitions',wet.portals);
 for(let i=1;i<5;i++){
  assert(spreads[i]<spreads[i-1],'field consistency '+i);
  assert(mistakes[i]<mistakes[i-1],'driver mistakes '+i);
 }
 assert.equal(mistakes[4],0);
 // Same seeds and 3 m/s threshold as the pre-upgrade 32-car reference.
 for(const [tier,previousCount] of [[2,963],[3,1093],[4,1222]]){
  assert(impacts[tier]<previousCount,'traffic impacts at tier '+tier);
 }
}
