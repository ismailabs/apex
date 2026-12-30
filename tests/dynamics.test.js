'use strict';
// Compare every physics tick against the original game when given an
// index.html from 3035016. A pinned digest also works in a shallow clone.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const Dynamics = require('../dynamics');
const source = fs.readFileSync(require.resolve('../index.html'), 'utf8');
const original = process.argv[2] && fs.readFileSync(process.argv[2], 'utf8');
function driver(html) {
  const start = html.indexOf('const VMAX=');
  const end = html.indexOf('function trk(', start);
  const slope = html.match(/const SLOPE_G=([0-9.]+);/)[1];
  assert(start > 0 && end > start);
  return new Function(`
    const clamp=(v,a,b)=>v<a?a:v>b?b:v,damp=(k,t)=>1-Math.exp(-k*t);
    const SLOPE_G=${slope},slopeAt=c=>c.grade;
    ${html.slice(start,end)}
    return phys;
  `)();
}
const dt=1/120;
function run(spec,phys) {
  const c={spec,pw:1,x:0,z:0,a:0,vx:0,vz:0,vf:0,vl:0,st:0,onTrack:true};
  const trace=[];
  function input(steps,th,br,st,hb=false,rate=0) {
    for(let i=0;i<steps;i++){
      const before=c.vf;
      phys(c,dt,{th,br,st,hb,rate});
      if(spec){
        Dynamics.telemetry(c,dt,before);
        assert(Number.isFinite(c.rpm)&&c.rpm>=spec.idle&&c.rpm<=spec.limit);
      }
      trace.push([c.x,c.z,c.a,c.spd,c.vx,c.vz,c.st,c.grip,c.brk]);
    }
  }
  c.grade=0;
  input(500,1,0,0);
  input(100,1,0,1);
  input(110,.7,.4,-1);
  input(50,0,0,.5,true);
  input(80,.5,0,0);
  c.grade=.12;
  input(120,1,0,-.45,false,18);
  c.onTrack=false;c.surf='gravel';c.grade=-.07;
  input(120,0,0,.4,false,12);
  c.onTrack=true;c.grade=0;
  input(350,0,1,0);
  assert(c.vf<0,'hold brake to reverse');
  input(90,1,0,0);
  assert(c.vf>0,'drive forward from reverse');
  return trace;
}
const reference=run(null,driver(original||source));
const hash=createHash('sha256').update(reference.map(row=>row.map(v=>v.toFixed(6)).join(',')).join('|')).digest('hex');
assert.equal(hash,'8fd88a8cfc869c686af137b096aa7e2c1e5725d50a4df5fe7c6053a5929b821b');
for(const spec of Object.values(Dynamics.profiles)){
  const current=run(spec,driver(source));
  for(let i=0;i<current.length;i++)assert.deepEqual(current[i],reference[i],spec.id+' tick '+i);
}
// Compare the same level road and driver inputs, including longitudinal
// stopping distance and the decay of a controlled lateral skid.
const phys=driver(source);
function measure(handling,water=0){
  const c={handling,water,spd:0,pw:1,x:0,z:0,a:0,vx:0,vz:0,st:0,onTrack:true,grade:0};
  const tick=(th,br)=>phys(c,dt,{th,br,st:0,hb:false});
  tick(1,0);
  const acceleration=c.vf/dt;
  c.vx=40;c.vz=8;c.spd=40;c.x=0;
  tick(0,1);
  const deceleration=(40-c.vf)/dt;
  for(let i=1;i<24;i++)tick(0,1);
  const slip=c.vl;
  for(let i=0;i<240&&c.vf>1;i++)tick(0,1);
  assert(c.vf<=1);
  return {acceleration,deceleration,slip,metres:c.x};
}
const {presets}=require('../environment');
const dry=measure(presets.sunny.handling),rain=measure(presets.rain.handling);
assert(rain.slip>dry.slip&&rain.metres>dry.metres);
assert(rain.acceleration<dry.acceleration&&rain.deceleration<dry.deceleration);
const puddle=measure(presets.rain.handling,1);
assert(puddle.slip>rain.slip&&puddle.metres>rain.metres);
console.log({dry,rain,puddle});
console.log('Original handling matched across all cars and '+reference.length+' ticks each');

// Model pose uses more front lock without feeding back into yaw.
const {wheelAngle}=require('../dynamics');
for(const speed of [0,35,70,88]){
  assert.equal(wheelAngle(0,speed),0);
  assert(wheelAngle(1,speed)>.42-Math.min(70,speed)*.0032);
  assert.equal(wheelAngle(-.4,speed),-wheelAngle(.4,speed));
  assert(wheelAngle(.4,speed)>.4*wheelAngle(1,speed));
}
