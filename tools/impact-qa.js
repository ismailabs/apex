'use strict';
// Local solo only. APEX_URL can point to a deployed build. No network interception.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=process.env.APEX_URL||'http://localhost:8000/';
const dir=process.env.REVIEW||require('node:os').tmpdir();
const prefix=new URL(base).protocol==='http:'?'local':'live';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.APEX_BROWSER});
 try{
  const p=await b.newPage({viewport:{width:1280,height:720}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base))errors.push(r.url()+' '+r.status())});
  p.on('console',c=>{if(c.text().includes('THREE.WebGLProgram'))errors.push(c.text().slice(0,200))});
  p.setDefaultTimeout(70000);
  await p.goto(base,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>typeof Loading!=='undefined'&&!Loading.active);
  assert.equal(await p.evaluate(()=>cockpitPreview),'A');
  await p.evaluate(()=>{pick(4);pickMap(1);$('condition').value='night';$('opponents').value='solo';setCam(0)});
  await p.click('#goBtn');
  await p.waitForFunction(()=>!Loading.active&&S==='race'&&AC?.state==='running');
  await p.keyboard.down('w');
  await p.waitForFunction(()=>pl.spd>6);
  await p.keyboard.press('c');
  await p.waitForFunction(()=>camMode===2&&MIR.on&&MIR.last.c>0);
  await p.keyboard.up('w');
  const info=await p.evaluate(()=>{
   updateCameraFor(STEP,camera,pl,camStates[0]);
   const parts=pl.m.cockpitHide;
   const visible=parts.filter(o=>o.visible).length;
   restoreInterior(pl);
   return {car:pl.m.carId,parts:parts.length,visible,restored:parts.every(o=>o.visible),mirrors:document.querySelectorAll('#mirrors i.on').length,lights:!!mapGroup.getObjectByName('Circuit lights'),solo:cars.length,speed:pl.spd};
  });
  console.log(base,info);
  assert(info.solo===1&&info.car==='gt3rs'&&info.parts>=3&&!info.visible&&info.restored&&info.lights&&info.mirrors===3&&info.speed>0);
  await p.screenshot({path:path.join(dir,prefix+'-cockpit-A.jpg'),quality:92});
  await p.keyboard.press('c');await p.waitForFunction(()=>camMode===0&&!MIR.on);
  const events=await p.evaluate(()=>{
   const calls=[],old=mix.contacts.play,play=AudioBufferSourceNode.prototype.start;
   let started=0;
   AudioBufferSourceNode.prototype.start=function(...args){
    if(!this.loop)started++;return play.apply(this,args);
   };
   mix.contacts.play=function(...args){
    const [c,kind,normal,slide,side,split,shared]=args;
    calls.push({kind,normal:+normal.toFixed(2),slide:+slide.toFixed(2),side:+side.toFixed(2),split,shared});
    old(...args);
   };
   const wall=()=>{
    const i=station(-180),n=NR[i],[x,z]=at(i,rail(i,1));
    Object.assign(pl,{x,z,idx:i,a:T[i],vx:n[0]*2+Math.cos(T[i])*26,vz:n[1]*2+Math.sin(T[i])*26,gear:3,spd:26,st:.56});
    trk(pl,STEP);
   };
   const pair=speed=>{
    Object.assign(pl,{a:0,x:0,z:0,vx:speed,vz:0,spd:speed,st:0});
    const r={...pl,isP:false,playerIdx:-1,x:pl.spec.length-.12,vx:0,spd:0,hasSnapshot:true,lastPacket:performance.now()};
    return r;
   };
   try{
    wall();wall();
    cars=[pl,pair(13)];collide();
    const remote=pair(37);onlineRemoteCars=[remote];collideOnlineCars();
    remote.lastPacket=performance.now()-5000;collideOnlineCars();onlineRemoteCars=[];
    setMute(true);wall();
    const mutedCount=calls.length;
    setMute(false);
    const second=pair(9);second.isP=true;second.playerIdx=1;
    cars=[pl,second];pl2=second;splitRace=true;collide();
    return {calls,started,mutedCount};
   }finally{
    splitRace=false;cars=[pl];pl2=null;onlineRemoteCars=[];
    mix.contacts.play=old;AudioBufferSourceNode.prototype.start=play;
    respawn(pl);
   }
  });
  console.log('Physics contacts',JSON.stringify(events));
  const [tap,,mid,hard,both]=events.calls;
  assert(events.started===4&&events.mutedCount===4&&events.calls.length===5);
  assert(tap.kind==='wall'&&tap.normal<3&&tap.slide>24&&tap.side>.9);
  assert(mid.kind==='car'&&mid.normal===13&&hard.normal===37&&both.split&&both.shared);
  const levels=await p.evaluate(async()=>{
   const rows=[];
   for(const kind of ['wall','car'])for(const normal of [2,13,37]){
    const ac=new OfflineAudioContext(2,33600,48000);
    const noise=ac.createBuffer(1,96000,48000),samples=noise.getChannelData(0);
    let seed=7;
    for(let i=0;i<samples.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;samples[i]=seed/2147483648-1}
    const audio=createContactAudio(ac,ac.destination,noise);
    const c={...pl,gear:normal===2?1:normal===13?3:6,spd:normal,st:.35};
    audio.play(c,kind,normal,0,kind==='wall'?1:-1,false,false);
    const buf=await ac.startRendering();
    const rms=i=>{
     const x=buf.getChannelData(i).subarray(0,4800);
     return +Math.sqrt(x.reduce((n,s)=>n+s*s,0)/x.length).toFixed(5);
    };
    rows.push([kind,normal,rms(0),rms(1)]);
   }
   return rows;
  });
  console.log('Left and right RMS',JSON.stringify(levels));
  for(const [offset,channel] of [[0,3],[3,2]]){
   const [a,b,c]=levels.slice(offset,offset+3);
   assert(a[channel]>.001&&a[channel]<b[channel]&&b[channel]<c[channel]&&c[channel]>c[5-channel]*2);
  }
  await p.evaluate(()=>quitToHome());
  if(await p.evaluate(()=>('serviceWorker' in navigator)&&(location.protocol==='https:'||location.hostname==='localhost'))){
   await p.waitForFunction(async()=>!!navigator.serviceWorker.controller&&(await caches.keys()).includes('apex-v37'));
   const precache=await p.evaluate(async()=>{
    const c=await caches.open('apex-v37');
    return (await c.keys()).map(r=>new URL(r.url).pathname+new URL(r.url).search);
   });
   for(const file of ['/vehicles.js?v=37','/sound.js?v=36','/trackside.js?v=35','/maps.js?v=35','/net-codec.js?v=32','/effects.js?v=36','/garage.js?v=37','/graphics.js?v=32','/index.html'])assert(precache.includes(file),'cache missing '+file);
   console.log('apex-v37',precache.length,'cached resources');
  }
  assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
