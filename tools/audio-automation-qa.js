'use strict';
// Compare the stereo output of two identical offline mixers, with and
// without caching repeated audio automation. No physical speaker required.
const assert=require('node:assert/strict');
const {chromium}=require("playwright-core"),fs=require("fs");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.APEX_BROWSER});
 try{
 const page=await browser.newPage();
 const results=await page.evaluate(async({code,specs})=>{
 async function run(cache,split,wet){
  let seed=77,calls=0,t=0;
  Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const original=AudioParam.prototype.setTargetAtTime;
  AudioParam.prototype.setTargetAtTime=function(...args){calls++;return original.apply(this,args)};
  const ac=new OfflineAudioContext(2,768*204,48000);
  const proxy=new Proxy(ac,{get(o,k){
   if(k==='currentTime')return t;
   const v=o[k];return typeof v==='function'?v.bind(o):v;
  }});
  const weather={wet,covered:()=>false,wetness:()=>wet?.87:0,storm:{rumble:0,clap:0,power:1}};
  // The reference mixer never finds an existing target in its own WeakMap.
  const Table=cache?WeakMap:class extends WeakMap {get(){return undefined}};
  const make=new Function("WeakMap","weather","clock","document","clamp","camStates","CAM_COCKPIT",code+
   "\n AC=clock;master=AC.createGain();master.connect(AC.destination);return createMix(AC,master);");
  const mix=make(Table,weather,proxy,{addEventListener(){}},(x,l,h)=>Math.max(l,Math.min(h,x)),[{mode:2},{mode:2}],2);
  const cars=['bolide','terzo','w16','gt3rs','jesko'].map((id,i)=>({spec:specs[id],x:i*3,z:i*4,a:0,playerIdx:i<2?i:-1,onTrack:true,gear:1,fireId:0}));
  for(let f=0;f<200;f++){
   t=f*.016;
   for(let i=0;i<cars.length;i++){
    const c=cars[i];
    c.spd=f<12?0:Math.min(80,f/2+i);c.thr=c.load=f>160?.3:.83;c.rpm=2000+c.spd*55;c.water=.46;
    c.tyreSlip=f>80&&f<110?.6:0;
    c.gear=c.spec.electric?1:f>110?3:f>60?2:1;
    if(f===26||f===136){c.fireId++;c.burst=.1;c.firePower=.56;c.fireLift=f===136}
   }
   if(f===89&&wet)weather.storm.clap++;
   if(f===100)cars[2].x=90;
   mix(f<186,cars[0],cars,f<12,f>120&&f<150,2,split?cars[1]:null);
  }
  const b=await ac.startRendering();
  AudioParam.prototype.setTargetAtTime=original;
  return {calls,b};
 }
 const res=[];
 for(const [split,wet] of [[false,false],[true,true]]){
  const a=await run(false,split,wet),b=await run(true,split,wet);
  let sq=0,peak=0,ref=0;
  for(let ch=0;ch<2;ch++){
   const x=a.b.getChannelData(ch),y=b.b.getChannelData(ch);
   for(let i=0;i<x.length;i++){const d=x[i]-y[i];sq+=d*d;peak=Math.max(peak,Math.abs(d));ref+=x[i]*x[i]}
  }
  res.push({split,wet,orig:a.calls,opt:b.calls,peak,err:Math.sqrt(sq/ref)});
 }
 return res;
 },{code:fs.readFileSync(require.resolve('../sound.js'),'utf8'),specs:require('../dynamics.js').profiles});
 console.log(JSON.stringify(results));
 for(const r of results){
  assert(r.opt<.7*r.orig,'expected fewer automation calls');
  assert(r.err<.0001&&r.peak<.0001,'unexpected change to stereo output');
 }
 } finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
