'use strict';
// Run the browser's 120 Hz controllers without a renderer or elapsed-time cap.
// The driver slot uses the same AI as the rest of the 33-car field.
const assert=require('node:assert/strict');
const W=require('../world-road'),w=W.build(),drive=require('./grid-sim');
const args=[require('../net-codec'),require('../circuits'),require('../dynamics'),w,W.definition,3];
if(process.argv[2]==='race'){
 const result=drive(...args,{
  living:true,seconds:6200,
  progress(sim,cars,order){
   const stations=cars.map(c=>c.metres);
   console.log('race',sim.time,order.length,Math.round(Math.min(...stations)),Math.round(Math.max(...stations)));
   assert.ok(!cars.some(c=>c.damage||c.fire||c.wreck||c.dents))
  }
 },1);
 console.log(JSON.stringify(result));
 assert.equal(result.times.length,33);
 assert.ok(result.times.every(Number.isFinite));
 assert.ok(result.report.every(r=>r[1]===99&&r[6]>=W.LENGTH));
}else for(const start of [119200,128100]){
 // Insert four slow vans in the outside lane. Check progress of both the
 // fastest and median driver so one breakaway cannot disguise a queue.
 let touched=0,slow=0,pack;
 const result=drive(...args,{
  living:true,seconds:88,interval:120,
  arrange(sim,cars){
   pack=cars;
   for(const [j,c] of cars.entries()){
    const i=w.station(start-j*12),l=w.width[i]*(j%2?.73:.27);
    Object.assign(c,{idx:i,metres:w.arc[i],a:w.T[i],groundY:w.Y[i],lat:l,vx:26,spd:26,vf:26,gates:Math.floor(w.arc[i]/2000)});
    [c.x,c.z]=w.at(i,l)
   }
   for(let k=0;k<4;k++)sim.traffic.push(sim.spawn('van',810+k,w.station(start+100+k*180),1,12,4.57))
  },
  onImpact(a,b,m,l,v){if(v>3)touched++},
  progress(sim,cars){
   for(const c of cars){
    if(c.spd<6)slow++;
    assert.ok(!c.damage&&!c.fire&&!c.wreck)
   }
  }
 },1);
 const gains=pack.map(c=>Math.round(c.metres-start)).sort((a,b)=>a-b);
 const recoveries=result.report.reduce((a,b)=>a+b[2],0);
 console.log({start,min:gains[0],median:gains[16],lead:gains[32],slow,touched,resets:result.resets,recoveries});
 assert.ok(gains[16]>1200&&gains[32]>3000);
 assert.equal(recoveries+result.resets,0)
}
