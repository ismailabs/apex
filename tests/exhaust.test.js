'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {profiles}=require('../dynamics');
const effects=fs.readFileSync(require.resolve('../effects'),'utf8');
const pulse=new Function(`
 const lerp=(a,b,t)=>a+(b-a)*t,damp=(k,t)=>1-Math.exp(-k*t),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 ${effects.slice(effects.indexOf('function exhaustPulse'),effects.indexOf('let particleCount'))}
 return exhaustPulse;
`)();
for(const spec of Object.values(profiles)){
 const c={spec,gear:2,vf:40,load:0,rpm:spec.idle};
 const advance=(seconds,hz=120)=>{for(let i=0;i<Math.round(seconds*hz);i++)pulse(c,1/hz)};
 advance(1);
 assert(c.flow>0&&c.heat===0);
 c.load=1;c.rpm=spec.limit*.93;advance(1);
 assert(c.flow>.8);
 assert.equal(c.heat,0);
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
 c.load=0;advance(.025);assert(c.heat>steady);
 c.rpm=spec.idle;advance(.15);assert(c.heat>0&&c.heat<steady);
 advance(1);assert(c.heat<.001&&c.flow<.2);
 c.boost=.82;advance(.3);const peak=c.heat;
 advance(.25);assert(peak>.7&&Math.abs(c.heat-peak)<.001);
 advance(1);assert(c.heat<.002);
}
console.log('Idle, load, shift, lift and boost envelopes passed on all models');
