'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {profiles}=require('../dynamics');
const effects=fs.readFileSync(require.resolve('../effects'),'utf8');
const pulse=new Function(`
 const lerp=(a,b,t)=>a+(b-a)*t,damp=(k,t)=>1-Math.exp(-k*t),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 ${effects.slice(effects.indexOf('function exhaustPulse'),effects.indexOf('let particleCount'))}
 return exhaustPulse;
`)();
assert.deepEqual(Object.keys(profiles).filter(id=>profiles[id].electric).sort(),['evija','fulminea','neverar','owl','terzo']);
for(const spec of Object.values(profiles)){
 const c={spec,gear:1,vf:0,load:0,rpm:spec.idle};
 const advance=(seconds,hz=120)=>{for(let i=0;i<Math.round(seconds*hz);i++)pulse(c,1/hz)};
 if(spec.electric){
  assert.deepEqual([spec.cyl,spec.idle,spec.gears.length],[0,0,1]);
  c.load=1;c.rpm=spec.limit;c.boost=1;advance(1);
  assert.equal(c.heat,0);assert.equal(c.flow,0);assert(!c.fireId);
  c.load=c.boost=0;advance(.05);
  assert.equal(c.heat,0);assert.equal(c.flow,0);assert(!c.fireId);
  continue;
 }
 advance(1);
 assert(c.flow>0&&c.heat===0);
 c.load=1;c.rpm=spec.limit*.93;advance(1);
 assert(c.flow>.8);
 const launch=c.heat;assert(launch>.35);
 c.gear=2;c.vf=40;advance(1);assert(c.heat>launch);
 c.gear=3;advance(1);
 const steady=c.heat;
 c.gear++;advance(.05);
 assert(c.heat>steady);
 // Holding full load must not strobe after the shift has subsided.
 advance(1);
 const fourth=c.heat;
 assert(fourth>steady);
 for(let i=0;i<240;i++){pulse(c,1/120);assert(Math.abs(c.heat-fourth)<.001)}
 for(let gear=5;gear<=Math.min(7,spec.gears.length);gear++){
  const before=c.heat;c.gear=gear;advance(1);
  assert(c.heat>before&&Math.abs(c.plume-(gear-3))<.01);
 }
 const pulses=c.fireId;
 c.load=.52;advance(.05);
 c.load=0;advance(.025);assert(c.heat>steady);
 assert(c.fireLift&&c.fireId===pulses+1,'one audible burst on a progressive lift');
 c.rpm=spec.idle;advance(.15);assert(c.heat>0&&c.heat<steady);
 advance(1);assert(c.heat<.001&&c.flow<.2);assert.equal(c.fireId,pulses+1);
 c.boost=.82;advance(.3);const peak=c.heat;
 advance(.25);assert(peak>.7&&Math.abs(c.heat-peak)<.001);
 advance(1);assert(c.heat<.002);
}
// Sweep every real automatic shift under sustained throttle. Each physics
// tick must keep a visible core, even immediately after the RPM drop.
const {reset,telemetry}=require('../dynamics');
for(const spec of Object.values(profiles)){
 const c={spec,thr:1,vf:0,vl:0,spd:0,st:0};reset(c);
 let shifts=0;
 for(let i=0;i<1800;i++){
  const previous=c.vf,gear=c.gear,heat=c.heat;
  c.vf=c.spd=i*.074;
  telemetry(c,1/120,previous);pulse(c,1/120);
  if(c.gear!==gear)shifts++;
  if(spec.electric){
   assert.equal(c.gear,1);assert.equal(c.heat,0);assert.equal(c.shiftTime,0);
   if(!c.vf)assert.equal(c.rpm,0);
  }else if(i>30){
   assert(c.heat>.35,spec.id+' flame dropout at '+i);
   assert(Math.abs(c.heat-heat)<.025,spec.id+' abrupt flash at '+i);
  }
 }
 assert.equal(shifts,spec.gears.length-1);
}
console.log('Continuous throttle through all gears, lift and cooling passed on all models');
