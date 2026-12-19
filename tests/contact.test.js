'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test');
const maps=require('../maps'),circuits=require('../circuits');
const html=require('node:fs').readFileSync(require.resolve('../index.html'),'utf8');
function part(a,b){
  const i=html.indexOf(a),j=html.indexOf(b,i);
  assert(i>=0&&j>i,a);return html.slice(i,j);
}
// Execute the actual game routines against the same data as the renderer.
const probe=new Function('td','activeMap','ApexCircuits','assert',`
const damp=(k,t)=>1-Math.exp(-k*t),clamp=(x,l,h)=>Math.min(h,Math.max(l,x)),lerp=(a,b,t)=>a+(b-a)*t;
const dA=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
${part('let P,N,LEN','applyTrack(APEX_MAPS')}
applyTrack(td);
let events=0,skN=0,skDirty=false;
let raceT=0;
const lapEv=c=>{events++;c.lapStart=raceT},impact=()=>{},skPos=new Float32Array(18),MAXS=1;
${part('const SLOPE_G=','function lapEv(')}
${part('const rankLap=', 'const rankIndex=')}
${part('function lapPercent(', 'function drawMapFor(')}
${part('function skidSeg','function clearSkids')}
const c={spec:{width:2,length:5},x:0,z:0,vx:0,vz:0,st:0,idx:N-1,laps:0,maxLaps:0,gate:0,lineSide:null,onTrack:true};
const dt=1/120;
function cross(d,dir=1){
  const f=Math.cos(T[0]),g=Math.sin(T[0]);
  Object.assign(c,{x:P[0][0]+f*d,z:P[0][1]+g*d,a:T[0],vx:f*dir,vz:g*dir});
  trk(c,dt);
}
cross(-2);cross(-.25);assert.equal(events,0);assert.equal(lapPercent(c),0);
cross(.1);assert.equal(events,1);
cross(-.1,-1);assert.equal(lapPercent(c),0);cross(.2);assert.equal(events,1);
for(let i=0;i<N;i++){
  Object.assign(c,{x:P[i][0],z:P[i][1],a:T[i],vx:Math.cos(T[i]),vz:Math.sin(T[i])});
  trk(c,dt);
  assert.equal(lapPercent(c),Math.min(99,Math.round(100*arc[i]/arc[N])));
}
cross(-.1);cross(.1);assert.equal(events,2);assert.equal(lapPercent(c),100);
raceT+=.3;assert.equal(lapPercent(c),0);
for(const percent of [75,50,25,0]){
  const i=arc.findIndex(d=>d>=arc[N]*percent/100);
  Object.assign(c,{idx:i,x:P[i][0],z:P[i][1],gate:Math.floor(percent*.64),lineSide:null});
  assert.equal(lapPercent(c),percent);
}
c.done=true;assert.equal(lapPercent(c),100);c.done=false;
for(let i=0;i<N;i++){
  const j=(i+1)%N,pt=at(i,1),q=at(j,1);
  Object.assign(c,{idx:i,x:pt[0],z:pt[1],a:T[i],vx:0,vz:0});
  assert(Math.abs(carY(c)-Y[i]-bank[i]-.02)<1e-6);
  const grade=slopeAt(c);c.a+=Math.PI;
  assert(Math.abs(grade+slopeAt(c))<1e-7);
  phys(c,dt,{th:0,br:1,hold:true,st:0});
  assert.equal(c.spd,0);
  skidSeg(pt,[(pt[0]+q[0])/2,(pt[1]+q[1])/2],.2,i);
  for(let k=0;k<18;k+=3)assert(Math.abs(skPos[k+1]-roadHeight(skPos[k],skPos[k+2],i)-.012)<.001);
}
for(const side of [-1,1]){
  const i=10,p=at(i,side*(rail(i,side)-.25));
  Object.assign(c,{idx:i,x:p[0],z:p[1],a:T[i],vx:side*NR[i][0]*5,vz:side*NR[i][1]*5});
  trk(c,dt);
  assert(Math.hypot(c.x-p[0],c.z-p[1])>.6);
  assert((c.vx*NR[i][0]+c.vz*NR[i][1])*side<0);
}
`);
for(const m of maps.LIST)test(m.id+' timing plane, slopes, hold, skid edges and barriers',()=>{
  probe(maps.buildTrackData(m),m,circuits,assert);
});
