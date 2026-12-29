'use strict';
// One full race client, up to seven simulated drivers on independent, local
// unreliable WebRTC channels. No public signalling or database connections.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.APEX_BROWSER});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(/GL_INVALID|WebGL: INVALID|Shader Error/.test(m.text()))errors.push(m.text().slice(0,150))});
  await page.route('**/*',r=>{
   const url=new URL(r.request().url());
   const script=body=>r.fulfill({body,contentType:'application/javascript'});
   if(url.pathname.endsWith('/three.min.js'))return r.fulfill({path:require.resolve('three'),contentType:'application/javascript'});
   if(url.pathname.endsWith('/supabase.js'))return script('window.supabase={createClient:()=>({})}');
   if(url.hostname!=='127.0.0.1')return script('');
   if(url.pathname==='/lobby-ui.js')return script("import './net.js?v=42'");
   return r.continue();
  });
  await page.goto('http://127.0.0.1:8000/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.APEX_MULTIPLAYER_NET&&window.APEX_MULTIPLAYER&&!Loading.active);
  const track=process.env.APEX_TRACK||'singapore',condition=process.env.APEX_WEATHER||'nightRain';
  const quality=process.env.APEX_QUALITY||'Medium',frames=Number(process.env.APEX_FRAMES||240);
  const recover=process.env.APEX_RECOVER==='1';
  const capped=process.env.APEX_CAP_TEST==='1';
  if(capped)assert.notEqual(quality,'Auto','use a fixed preset to isolate the 30 Hz fallback');
  console.log(await page.evaluate(()=>{
   const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
   return gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
  }));
  for(const count of (process.env.APEX_PLAYERS||'2,4,6,8,8').split(',').map(Number)){
   assert(count>=2&&count<=8);
   const result=await page.evaluate(async({count,track,condition,quality,frames,recover,capped})=>{
    const net=APEX_MULTIPLAYER_NET,game=APEX_MULTIPLAYER,codec=APEX_NET_CODEC;
    Graphics.prefs.quality=quality;Graphics.save('quality');
    const roster=Array.from({length:count},(_,i)=>({
     user_id:'local-'+i,car_id:CARS[(18+i)%CARS.length].id,display_name:'Driver '+i
    }));
    $('roomCondition').value=condition;
    await game.prepareOnlineMap(track,roster);
    let tx=0,rx=0,running=true;
    const pairs=[],roundTrips=[],sentAt=new Float64Array(512);
    const connections=roster.slice(1).map(async({user_id:id},slot)=>{
     const a=new RTCPeerConnection({iceServers:[]}),b=new RTCPeerConnection({iceServers:[]});
     pairs.push(a,b);
     const opts={negotiated:true,id:0,ordered:false,maxRetransmits:0};
     const local=a.createDataChannel('snapshot',opts),remote=b.createDataChannel('snapshot',opts);
     local.binaryType=remote.binaryType='arraybuffer';
     const ready=Promise.all([local,remote].map(dc=>new Promise(resolve=>{dc.onopen=resolve})));
     // Exchange complete descriptions so a candidate never arrives before the SDP.
     async function gather(pc,sdp){
      const done=new Promise(resolve=>pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')resolve()});
      await pc.setLocalDescription(sdp);await done;return pc.localDescription;
     }
     await b.setRemoteDescription(await gather(a,await a.createOffer()));
     await a.setRemoteDescription(await gather(b,await b.createAnswer()));
     await ready;
     net.links.set(id,{fast:{open:true,dataChannel:local,send:data=>{
      sentAt[new Float32Array(data)[0]%512]=performance.now();tx++;local.send(data);
     }}});
     const packet=codec.createPacket(),car={onTrack:true,vf:18,thr:1};
     remote.onmessage=({data})=>{
      if(!running)return;
      const seq=new Float32Array(data)[0],s=gridIdx(slot)+seq*car.vf/(120*SEG);
      const i=Math.floor(s)%N,j=(i+1)%N,f=s-Math.floor(s),lat=gridLat(slot),p=at(i,lat),q=at(j,lat);
      codec.encodeInto(packet,seq,lerp(p[0],q[0],f),lerp(Y[i],Y[j],f),lerp(p[1],q[1],f),
       T[i],car.vf,0,Math.floor(s/N),i,car);
      remote.send(packet);
     };
     local.onmessage=({data})=>{
      if(!running)return;
      const p=codec.toSnapshot(data);
      roundTrips.push(performance.now()-sentAt[p[0]%512]);rx++;
      game.receiveSnapshot(id,p);
     };
    });
    await Promise.race([Promise.all(connections),new Promise((_,reject)=>setTimeout(()=>reject(Error('WebRTC connection timeout')),15000))]);
    // Start at the back of the grid so the seven cars are in front of the camera.
    roster.push(roster.shift());
    const localId=roster.at(-1).user_id;
    game.startOnlineRace(track,419,roster,localId,localId,performance.now()+600,{condition,lapCount:3});
    setCam(CAM_COCKPIT);MIR.single=true;K.KeyW=1;
    const next=async()=>{
     await new Promise(requestAnimationFrame);
     if(RaceHealth.blocked||S==='menu')throw Error('Race stopped '+JSON.stringify(APEX_DIAGNOSTICS().lastFault));
    };
    while(S==='count')await next();
    if(capped)Graphics.stats.target=30;
    for(let i=0;i<35;i++)await next();
    // Measure the cost of the remote vehicles alone. Keep local steering,
    // 120 Hz collision sampling and the real data channels active.
    const update=updateOnlineRemoteCars,ground=groundModel,pose=HC.poseDriver;
    const work={callbacks:0,ground:0,pose:0,ms:0};
    if(capped){
     updateOnlineRemoteCars=function(...args){
      const t=performance.now();
      work.callbacks++;
      try{return update(...args)}finally{work.ms+=performance.now()-t}
     };
     groundModel=function(...args){
      if(args[0]!==pl.m)work.ground++;
      return ground(...args);
     };
     HC.poseDriver=function(...args){
      if(args[0]!==pl.m)work.pose++;
      return pose(...args);
     };
    }
    const start=performance.now(),before=APEX_DIAGNOSTICS().timing,intervals=[],poseError=[];
    let lastTime=lastDraw,calls=0;
    tx=rx=roundTrips.length=0;
    while(intervals.length<frames){
     await next();
     if(lastDraw===lastTime)continue;
     intervals.push(lastDraw-lastTime);lastTime=lastDraw;calls+=Graphics.stats.calls;
     // Compare each drawn chassis against the buffered pose for this frame.
     // Transit time and the jitter buffer itself are separate from this error.
     for(const r of onlineRemoteCars)if(r.visualReady&&!r.disconnected)
      poseError.push(1000*Math.hypot(r.visX-r.x,r.visZ-r.z));
    }
    const elapsed=performance.now()-start;
    if(capped){
     updateOnlineRemoteCars=update;groundModel=ground;HC.poseDriver=pose;
     work.ms=+work.ms.toFixed(2);
    }
    const timing=APEX_DIAGNOSTICS().timing;
    const hz=n=>+(n*1000/elapsed).toFixed(1);
    const pct=(values,q)=>+values[Math.ceil(values.length*q)-1]?.toFixed(1);
    roundTrips.sort((a,b)=>a-b);intervals.sort((a,b)=>a-b);poseError.sort((a,b)=>a-b);
    const sample={count,track,condition,quality,frames,work:capped?work:undefined,fps:hz(frames),p50:pct(intervals,.5),p95:pct(intervals,.95),
     p99:pct(intervals,.99),max:pct(intervals,1),calls:Math.round(calls/frames),
     poseErrorMm:[.5,.95,.99].map(q=>pct(poseError,q)),
     tickHz:hz(timing.steps-before.steps),tx:hz(tx/(count-1)),rx:hz(rx/(count-1)),roundTrip95:pct(roundTrips,.95),
     discardedMs:+(timing.discardedMs-before.discardedMs).toFixed(2),backlogMs:+timing.backlogMs.toFixed(2),
     visible:onlineRemoteCars.filter(r=>r.hasSnapshot&&!r.disconnected&&r.model.group.visible&&Number.isFinite(r.visX+r.visZ)).length,
     ...renderer.info.memory,programs:renderer.info.programs.length};
    if(APEX_DIAGNOSTICS().lastFault)throw Error('Unexpected fault before recovery test');
    if(recover){
     const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_lose_context');
     const pause=net.sendPaused,signals=[];
     net.sendPaused=(value,...args)=>{signals.push(value);pause(value,...args)};
     const event=name=>new Promise(resolve=>cv.addEventListener(name,resolve,{once:true}));
     const lost=event('webglcontextlost');ext.loseContext();await lost;
     const held=onlineTiming.steps;
     await new Promise(resolve=>setTimeout(resolve,200));
     if(held!==onlineTiming.steps||!RaceHealth.blocked)throw Error('Unexpected ticks during loss');
     const restored=event('webglcontextrestored');ext.restoreContext();await restored;
     const beforeRx=rx;
     for(let i=0;i<25;i++)await next();
     net.sendPaused=pause;
     if(onlineTiming.steps===held||rx===beforeRx||signals.join()!=='true,false'||gl.getError()||
        APEX_DIAGNOSTICS().lastFault?.kind!=='context-lost')throw Error('Online restore failed');
     sample.recovered=true;
     sessionStorage.removeItem('apexLastFault');
    }
    running=false;
    for(const pc of pairs)pc.close();
    for(const key of net.links.keys())net.removePeerRateState(key);
    net.links.clear();
    game.endOnlineRace();
    sample.released={...renderer.info.memory,programs:renderer.info.programs.length};
    if(onlineRemoteCars.length||onlineTickerActive||APEX_DIAGNOSTICS().lastFault||!Number.isFinite(pl.spd))throw Error('Bad state on exit');
    return sample;
   },{count,track,condition,quality,frames,recover,capped});
   console.log(JSON.stringify(result));
   assert.equal(result.visible,count-1);assert(result.rx>0&&result.tx>0);
   if(capped){
    assert.equal(result.work.ground,frames*(count-1),'one remote chassis fit per displayed frame');
    assert.equal(result.work.pose,result.work.ground,'driver and chassis share the same draw');
   }
   assert(result.poseErrorMm.every(Number.isFinite));
   assert.deepEqual(errors,[]);
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
