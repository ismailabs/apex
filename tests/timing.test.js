'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const codec=require('../net-codec');
const html=fs.readFileSync(require.resolve('../index.html'),'utf8');
function snapshotSender(){
 const net=fs.readFileSync(require.resolve('../net.js'),'utf8');
 const code=net.slice(net.indexOf('const snapshotBytes ='),net.indexOf('export async function fetchRoomState('));
 const window={APEX_NET_CODEC:codec};
 let now=0;
 const ctx=vm.createContext({window,performance:{now:()=>now},Uint8Array,Float32Array});
 for(const name of ['endRace','setRaceLaps','setRaceCondition','returnToLobby','recordFinish','reportPlayerDisconnected','finalizeDnf','broadcastRoomControl'])ctx[name]=()=>{};
 vm.runInContext(code,ctx);
 const api=window.APEX_MULTIPLAYER_NET,packet=codec.createPacket();
 const link=(id,blocked)=>{
  const queue=[],dc={bufferedAmount:0,readyState:'open'};
  api.links.set(id,{fast:{dataChannel:dc,open:true,send:data=>{
   queue.push(new Float32Array(data)[0]);
   if(blocked)dc.bufferedAmount+=data.byteLength;
  }}});
  return {dc,queue};
 };
 return {api,link,tick(seq){now=seq*1000/120;packet[0]=seq;api.sendSnapshot(packet.buffer,seq,seq-1)}};
}
test('a congested channel cannot queue a long history of obsolete positions or block a healthy peer',()=>{
 for(const hz of [120,60,30]){
  const s=snapshotSender(),slow=s.link('slow',true),fast=s.link('fast',false);
  s.api.setRateMode(hz);
  for(let i=1;i<=240;i++)s.tick(i);
  assert.equal(slow.queue.length,hz/15,'queued snapshots at '+hz+' Hz');
  assert.equal(fast.queue.length,2*hz);
  assert.equal(fast.queue.at(-1),240);
  slow.dc.bufferedAmount=0;
  for(let i=241;i<=244;i++)s.tick(i);
  assert.equal(slow.queue.at(-1),244,'newest state sent on drain');
 }
 const s=snapshotSender(),slow=s.link('slow',true),fast=s.link('fast',false);
 for(let i=1;i<=180;i++)s.tick(i);
 assert.equal(s.api.rateController.getEffectiveHz('slow'),30);
 assert.equal(fast.queue.length,180);
 assert.equal(slow.queue.length,8);
 slow.dc.bufferedAmount=0;
 for(let t=2000;t<=11500;t+=500)s.api.updatePeerNetworkStats('slow',{bufferedAmount:0,rttMs:20},t);
 assert.equal(s.api.rateController.getEffectiveHz('slow'),120);
});
test('pause recovery rejects prior races and unknown drivers and answers sync requests once',()=>{
 const lobby=fs.readFileSync(require.resolve('../lobby-ui.js'),'utf8');
 const fn=lobby.slice(lobby.indexOf('function handleRoomBroadcast('),lobby.indexOf('function sortRoomPlayers('));
 const received=[],replies=[];
 const ctx=vm.createContext({
  activeRoomCode:'1234',onlineRaceActive:true,onlineRaceEpoch:7,latestRoomEpoch:7,currentRoomStatus:'racing',
  currentUser:{id:'me'},roomPlayers:[{user_id:'me'},{user_id:'peer'}],debugRemote:()=>null,
  gameUI:{setRemotePaused:(id,flag)=>received.push([id,flag]),publishOnlinePause:request=>replies.push(request)}
 });
 const handle=vm.runInContext(fn+';handleRoomBroadcast',ctx);
 const payload={t:'paused',userId:'peer',epoch:7,paused:true,request:true};
 for(const change of [{epoch:6},{epoch:8},{userId:'me'},{userId:'unknown'},{paused:'false'}])handle({...payload,...change});
 assert.deepEqual(received,[]);assert.deepEqual(replies,[]);
 handle(payload);
 handle({...payload,paused:false,request:false});
 assert.deepEqual(received,[['peer',true],['peer',false]]);
 assert.deepEqual(replies,[undefined]);
 ctx.currentRoomStatus='lobby';ctx.onlineRaceActive=false;
 handle(payload);
 assert.equal(received.length,2);
});
const section=(from,to)=>{
 const a=html.indexOf(from),b=html.indexOf(to,a);
 assert(a>=0&&b>a,from);
 return html.slice(a,b);
};
function remoteView(delay={minDelayMs:40,maxDelayMs:40}){
 const r={snapshots:codec.createSnapshotBuffer(48,{tickMs:1000/120,...delay}),
  renderData:codec.createPacket(),playoutDelayMs:40,model:{},marker:{}};
 const calls={ground:0,driver:0,fx:0};
 const noop=()=>{};
 const context=vm.createContext({
  APEX_NET_CODEC:codec,onlineRemoteCars:[r],S:'race',raceT:1,activeMap:{crossover:true},N:900,
  clamp:(v,lo,hi)=>Math.max(lo,Math.min(v,hi)),damp:(k,dt)=>1-Math.exp(-k*dt),
  dA:(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b)),groundModel:()=>{calls.ground++;return r.renderData[2]},
  Dynamics:{telemetry:noop},fx:()=>calls.fx++,animateAero:noop,HC:{poseDriver:()=>calls.driver++},WHEEL_LOCK:2,multiplayerDebug:null
 });
 const {draw,tick}=vm.runInContext(section('function remoteStale(', 'function sameDeck(')+
  ';({draw:updateOnlineRemoteCars,tick:syncOnlineRemoteCollisionState})',context);
 const p=codec.createPacket();
 function send(seq,x,z,vf,y=0,yaw=0,arrival=seq*1000/120){
  codec.encodeInto(p,seq,x,y,z,yaw,Math.abs(vf),0,0,2,{vf,onTrack:true});
  r.lastPacket=arrival;
  assert(r.snapshots.push(p,r.lastPacket));
 }
 return {draw,tick,r,send,calls};
}
test('skipped draws preserve remote motion, spray, wheel travel and deck changes without fitting an invisible rig',()=>{
 const every=remoteView(),capped=remoteView();
 for(const {r} of [every,capped])r.model.wheels=[{userData:{r:.34},rotation:{z:0}}];
 for(let i=1;i<=120;i++){
  const t=i*1000/60;
  for(const sample of [every,capped]){
   sample.send(2*i,i*.5,0,30,i>=52?9:0);
   sample.tick(t);
   sample.draw(t,1/60,sample===every||i%2===0);
  }
  const {r}=capped;
  for(const key of ['x','z','a','visX','visZ','visA','visualTime','playoutDelayMs'])assert.equal(r[key],every.r[key],key);
  assert.equal(r.model.wheels[0].rotation.z,every.r.model.wheels[0].rotation.z);
  if(i%2===0)assert.equal(r.visY,every.r.visY);
 }
 assert.deepEqual(capped.calls,{ground:60,driver:60,fx:120});
});
test('a steady rival stays aligned with buffered contact at different render and send rates',()=>{
 for(const fps of [60,30,120])for(const stride of [1,2,4])for(const speed of [80,-12]){
  const {r,draw,tick,send}=remoteView();
  let max=0;
  for(let seq=1;seq<=180;seq++){
   const t=seq*1000/120;
   if(seq%stride===0)send(seq,seq*speed/120,0,speed);
   tick(t);
   if(seq%(120/fps))continue;
   const collisionX=r.x;
   draw(t,1/fps);
   if(seq>30)max=Math.max(max,Math.abs(r.visX-collisionX));
  }
  assert(max<.001,JSON.stringify({fps,stride,speed,max}));
 }
});
test('remote corrections still ease sideways, hold through packet loss and snap across decks',()=>{
 const {r,draw,send}=remoteView();
 send(1,0,0,60);draw(40+1000/120,1/120);
 send(2,.5,1,60);draw(40+2000/120,1/120);
 assert(r.visZ>0&&r.visZ<.5);
 send(3,1,1,60);draw(65,1/120);
 for(let t=75;t<=365;t+=10){
  draw(t,.01);
  assert(r.visX<=r.x+1e-6&&r.visX>=0,'never run ahead during a gap');
 }
 const hold=r.visX;draw(410,.045);
 assert(Math.abs(r.visX-hold)<1e-4);
 send(48,hold+1,1,0,8);draw(440,.03);
 assert.equal(r.visX,r.x);assert.equal(r.visY,8);
 send(49,hold+2,1,0,8);draw(440+1000/120,1/120);
 assert(r.visX>hold+1&&r.visX<hold+1.5,'stationary separation should still ease');
 r.visualReady=false;
 send(50,hold+3,1,0,8);draw(440+2000/120,1/120);
 assert.equal(r.visX,r.x,'first fresh pose after rejoin');
});
test('multiplayer FPS counts completed draws while the 30 Hz cap keeps servicing every callback',()=>{
 let ticks=0,draws=0,updates=0,poses=0;
 const noop=()=>{};
 const ctx=vm.createContext({
  multiplayerDebug:{remotes:{},packetsReceived:0,packetsSent:0},debugOverlay:{},debugFrameCount:0,debugWindowStart:0,
  debugSentStart:0,debugReceivedStart:0,debugBytesSentStart:0,debugBytesReceivedStart:0,
  last:0,lastDraw:0,nextDraw:0,RaceHealth:{drawn:noop},performance:{now:()=>0},
  Graphics:{stats:{target:30},sample:noop},GAMEPAD:{poll:noop},paused:false,
  onlineRaceMode:true,S:'race',onlineSpectating:false,runOnlineTick:()=>ticks++,
  updateOnlineRemoteCars:(now,dt,draw=true)=>{updates++;if(draw)poses++},
  renderer:{info:{reset:noop}},updateHUD:noop,updateAudio:noop,render:()=>draws++,cars:[]
 });
 const frame=vm.runInContext(section('function updateMultiplayerDebug(', 'function frame(')+
   section('function advanceFrame(', 'function syncSplitInputUI(')+';advanceFrame',ctx);
 for(let i=0;i<120;i++)frame(1000+i*1000/60);
 assert.equal(ticks,120);
 assert.equal(updates,120);
 assert.equal(poses,60);
 assert.equal(draws,60);
 assert.equal(ctx.multiplayerDebug.fps,30);
});
function localClock(){
 let steps=0;
 const ctx=vm.createContext({STEP:1/120,acc:0,step:dt=>{assert.equal(dt,1/120);steps++}});
 const api=vm.runInContext(section('const localTiming=', 'function resetFrameClock()')+'({localTiming,runLocalTicks})',ctx);
 return dt=>{
  const before=steps;
  api.runLocalTicks(dt);
  assert(steps-before<=12);
  assert.equal(api.localTiming.steps,steps);
  assert(api.localTiming.backlogMs<=250.001);
  return api.localTiming;
 };
}
test('local simulation catches up from a 250 ms hitch without a single long physics burst',()=>{
 const tick=localClock(),t=tick(.25);
 assert.equal(t.steps,12);
 assert(Math.abs(t.backlogMs-150)<.001);
 tick(1/60);tick(1/60);
 assert.equal(t.steps,34);assert.equal(t.discardedMs,0);
});
test('local wet grid hitches retain due steps while bounding catch-up after a long interruption',()=>{
 // A single Monaco-sized gap and a synthetic pair ending in the Classic gap.
 for(const gaps of [[.3164],[.204,.2331]]){
  const tick=localClock();
  for(const dt of gaps)tick(dt);
  for(let i=0;i<4;i++)tick(1/30);
  const t=tick(1/30),elapsed=gaps.reduce((a,b)=>a+b)+5/30;
  assert.equal(t.discardedMs,0);
  assert.equal(t.steps,Math.floor(elapsed*120));
  assert(Math.abs(t.steps/120+t.backlogMs/1000-elapsed)<1e-8);
 }
 const tick=localClock(),t=tick(2);
 assert.equal(t.steps,12);
 assert(Math.abs(t.discardedMs-1650)<.001);
 for(let i=0;i<4;i++)tick(1/30);
 assert(t.backlogMs<1000/120);
});
function ticker(){
 let now=1000,pending=null;
 const ticks=[],sent=[],samples=[];
 const ctx=vm.createContext({
  document:{hidden:false},RaceHealth:{blocked:false,fail(k,e){throw e}},
  performance:{now:()=>now},window:{APEX_MULTIPLAYER_NET:{
   setGlobalMaxHz(){},sendSnapshot(buffer,seq,prev){sent.push([seq,prev])}
  }},
  setTimeout(fn,ms){pending={fn,ms};return pending},
  clearTimeout(id){if(pending===id)pending=null},
  S:'race',pl:{},paused:false,multiplayerDebug:null,raceT:0,
  STEP:1/120,APEX_NET_CODEC:codec,carY:()=>0,rankLap:()=>0,rankIndex:()=>0,
  step:(dt,time)=>ticks.push(time),syncOnlineRemoteCollisionState:t=>samples.push(t)
 });
 const api=vm.runInContext(section('let onlineRaceMode=','const K={')+
  section('function stopOnlineTicker()', 'function remoteStale(')+
  'onlineRaceMode=true;onlineRemoteCars=[{}];startOnlineTicker();({startOnlineTicker,stopOnlineTicker,runOnlineTick,onlineTiming})',ctx);
 return {...api,ticks,sent,samples,ctx,get timer(){return pending},advance(ms){now+=ms;pending.fn()}};
}
test('short stalls retain 120 Hz motion, ordered collision samples and one transmission per wake',()=>{
 const t=ticker();
 t.advance(150);
 assert.equal(t.ticks.length,8);
 t.advance(0);t.advance(0);
 assert.equal(t.ticks.length,18);
 assert.deepEqual(t.samples,t.ticks);
 assert.deepEqual(t.sent,[[8,0],[16,8],[18,16]]);
 for(let i=0;i<18;i++)assert(Math.abs(t.ticks[i]-(1000+(i+1)*1000/120))<1e-6);
 assert.equal(t.onlineTiming.discardedMs,0);
 t.runOnlineTick();
 assert.equal(t.sent.length,3);
});
test('online clock schedules the next deadline, ignores suspension and cannot revive a stale timer',()=>{
 const t=ticker();
 for(let i=0;i<120;i++)t.advance(t.timer.ms);
 assert.equal(t.ticks.length,120);
 assert(Math.abs(t.ticks.at(-1)-2000)<.001);
 t.ctx.document.hidden=true;t.advance(5000);
 t.ctx.document.hidden=false;t.advance(9);
 assert.equal(t.ticks.length,121);
 t.advance(2000);
 assert(t.onlineTiming.discardedMs>=1750);
 assert(t.onlineTiming.backlogMs<190);
 const old=t.timer;t.startOnlineTicker();
 const current=t.timer;old.fn();assert.equal(t.timer,current);
 t.stopOnlineTicker();current.fn();assert.equal(t.timer,null);
});
test('invalid snapshots cannot poison sequence, heading or position',()=>{
 const ring=codec.createSnapshotBuffer(),p=codec.createPacket();
 for(const [field,value] of [[0,1.25],[0,1e10],[1,1e30],[3,-Infinity],[4,1e30],[5,1e18],[6,2],[7,2.5],[8,8192]]){
  p.fill(0);p[field]=value;assert.equal(ring.push(p,100),false);
 }
 p.fill(0);assert.equal(ring.push(p,NaN),false);
 assert.equal(ring.lastSeq,-1);
 assert.equal(codec.toSnapshot(new ArrayBuffer(40)),null);
 assert(ring.push(p,100));
});
test('reset and suspended remote do not extrapolate a jump across the track',()=>{
 const dt=1000/120,ring=codec.createSnapshotBuffer(48,{tickMs:dt}),out=codec.createPacket();
 const push=(seq,x,time)=>ring.push(codec.encodeInto(codec.createPacket(),seq,x,0,0,0,20,0,1,2),time);
 push(1,12,1000);push(2,12.2,1000+dt);push(3,60,1000+2*dt);
 ring.sample(1100,out);assert.equal(out[1],60);
 push(4,61,5000);push(5,61.2,5000+dt);
 ring.sample(5000+dt/2,out);assert(Math.abs(out[1]-61.1)<.001);
 assert.equal(ring.count,2);
 assert.equal(ring.getStats().receivedCount,5);
});

test('a collision correction cannot launch a stationary peer during a packet gap',()=>{
 const dt=1000/120,ring=codec.createSnapshotBuffer(48,{tickMs:dt}),out=codec.createPacket();
 const a={x:0,z:0,a:0,spd:0,vx:0,vz:0},b={...a,x:3.5};
 const push=seq=>assert(ring.push(codec.encodeInto(out,seq,a.x,0,a.z,a.a,a.spd,0,0,0,a),seq*dt));
 push(0);assert(codec.resolveCarCollision(a,b).hit);push(1);
 assert.equal(a.spd,0);assert(a.x<-1);
 ring.sample(dt+120,out);
 assert(Math.abs(out[1]-a.x)<1e-5,'expected '+a.x+' m, got '+out[1]+' m');
});
test('queued packets after a stall preserve the remote car timeline at 120, 60 and 30 Hz',()=>{
 const dt=1000/120,speed=60,packet=codec.createPacket(),out=codec.createPacket();
 // A 60 m/s car travels half a metre per simulation tick. Keep the target
 // delay fixed to isolate the clock mapping from the renderer's delay slew.
 for(const stride of [1,2,4])for(const hold of [20,32,44,48,72])for(const spacing of [0,.25]){
  const ring=codec.createSnapshotBuffer(48,{tickMs:dt,minDelayMs:24});
  const send=(seq,time)=>assert(ring.push(codec.encodeInto(packet,seq,seq*.5,0,0,0,speed,0,0,0),time));
  for(let seq=stride;seq<=240;seq+=stride)send(seq,seq*dt);
  const delay=ring.recommendedDelayMs,end=240+hold;
  let last;
  for(let seq=240+stride;seq<=end+24;seq+=stride){
   const now=Math.max(seq*dt,end*dt+spacing*(seq-240)/stride);
   send(seq,now);
   if(seq<end)continue;
   const target=now-delay;
   assert(ring.sample(target,out));
   const error=Math.abs(target*speed/1000-out[1]);
   assert(error<.25,`${120/stride} Hz, ${hold} queued ticks, ${error} m error`);
   if(last!==undefined){
    assert(out[1]>=last,'remote car reversed during recovery');
    assert(out[1]-last<=.55*stride,'remote car surged after the queue drained');
   }
   last=out[1];
  }
  assert.equal(ring.getStats().lostCount,0);
 }
});

test('a draining packet queue keeps collisions and visible cars together with adaptive delay',()=>{
 for(const fps of [30,60,120])for(const stride of [1,2,4])for(const frozen of [false,true])for(const release of [272,312]){
  const {r,tick,draw,send}=remoteView({minDelayMs:24});
  const dt=1000/120,step=120/fps;
  let last;
  for(let i=1;i<=480;i++){
   const now=i*dt;
   if(i===release){
    for(let j=240+stride;j<=i;j+=stride)send(j,j*.5,0,60,0,0,now);
   }else if(i>240&&i<release){
    if(frozen)continue;
   }else if(i%stride===0)send(i,i*.5,0,60);
   tick(now);
   if(i%step)continue;
   const collision=r.x;
   draw(now,frozen&&i===release?.1:1/fps);
   if(i<release)continue;
   assert(Math.abs(r.visX-collision)<.06,'chassis and contact positions diverged');
   assert(Math.abs(r.visX-(now-r.playoutDelayMs)*.06)<.1,'stale position after draining');
   // The first fresh pose must include the distance covered during the
   // gap. Later frames should follow the car without another correction.
   if(last!==undefined)assert(Math.abs(r.visX-last-step*.5)<.06,'post-recovery jump');
   last=r.visX;
  }
 }
});

test('late brake lights and curved positions survive a minute of reordered arrivals',()=>{
 const dt=1000/120,packet=codec.createPacket(),pose=codec.createPacket();
 for(const [base,jitter,loss] of [[65,50,.04],[20,80,.01],[0,0,0]]){
  let seed=418;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const events=[],xs=[],zs=[],ring=codec.createSnapshotBuffer(48,{tickMs:dt,minDelayMs:24});
  let x=0,z=0,yaw=0;
  for(let i=0;i<7200;i++){
   if(random()>loss)events.push([i*dt+base+random()*jitter,i]);
   // 32 m/s through a sequence of left and right turns. A constant
   // climb gives an independent clock for the interpolated position.
   yaw+=.009*Math.sin(i/67);
   xs[i]=x+=Math.cos(yaw)*32/120;
   zs[i]=z+=Math.sin(yaw)*32/120;
  }
  events.sort((a,b)=>a[0]-b[0]);
  let e=0,delay=40,missed=0,latest=-1;
  const errors=[];
  for(let frame=1;frame<3600;frame++){
   const now=frame*2*dt;
   while(e<events.length&&events[e][0]<=now){
    const [arrival,i]=events[e++];
    ring.push(codec.encodeInto(packet,i,xs[i],i/256,zs[i],0,32,0,0,i,{onTrack:true,brake:i%120<18}),arrival);
    latest=Math.max(latest,i);
    assert.equal(ring.lastSeq,latest);
    assert.equal(ring.latestIndex,latest);
   }
   delay+=Math.max(-.5,Math.min(.5,ring.recommendedDelayMs-delay));
   if(frame<180)continue;
   assert(ring.sample(now-delay,pose));
   const s=pose[2]*256,k=Math.floor(s),f=s-k;
   const at=v=>v[k]+f*(v[k+1]-v[k]);
   errors.push(1000*Math.hypot(pose[1]-at(xs),pose[3]-at(zs)));
   if(Math.abs(s-Math.round(s))>.001&&!!(ring.sampledEffects&1)!==(k%120<18))missed++;
  }
  errors.sort((a,b)=>a-b);
  const p95=errors[Math.ceil(.95*errors.length)-1];
  const {outOfOrderCount,backfilledCount}=ring.getStats();
  assert.equal(errors.length,3420);
  assert(Number.isFinite(errors.at(-1))&&p95<.5,'position error in mm '+p95);
  assert(missed<=2,'wrong brake state on '+missed+' frames');
  if(jitter)assert(backfilledCount>outOfOrderCount*.95&&outOfOrderCount>3000);
  else assert.equal(backfilledCount,0);
 }
});

test('a sustained clock slip is absorbed without crushing consecutive packet intervals',()=>{
 const dt=1000/120,ring=codec.createSnapshotBuffer(48,{tickMs:dt}),packet=codec.createPacket();
 let previous;
 for(let seq=1;seq<=240;seq++){
  const offset=seq<=60?0:220;
  assert(ring.push(codec.encodeInto(packet,seq,seq*.5,0,0,0,60,0,0,0),seq*dt+offset));
  const stamp=ring.times[(seq-1)%ring.capacity];
  if(previous!==undefined)assert(Math.abs(stamp-previous-dt)<=dt*.251,'excessive clock correction');
  previous=stamp;
 }
 assert(240*dt+220-previous<=120,'clock offset never followed the new baseline');
});

test('peer prediction respects speed while retaining the direction of reverse and lateral motion',()=>{
 const dt=1000/120,out=codec.createPacket();
 for(const [dx,dz,speed] of [[.6,.8,5],[-.1,0,12],[0,-.15,18],[.03,.04,6]]){
  const ring=codec.createSnapshotBuffer(48,{tickMs:dt});
  for(const seq of [0,1])assert(ring.push(codec.encodeInto(out,seq,seq*dx,0,seq*dz,0,speed,0,0,0,{vf:dx/dt}),seq*dt));
  ring.sample(dt/2,out);
  assert(Math.hypot(out[1]-dx/2,out[3]-dz/2)<1e-6);
  for(const [gap,projected] of [[10,10],[120,86],[400,86]]){
   ring.sample(dt+gap,out);
   const scale=1+projected*speed/1000/Math.hypot(dx,dz);
   assert(Math.hypot(out[1]-dx*scale,out[3]-dz*scale)<1e-5);
  }
 }
});
test('reverse, brake, steering and speed stay aligned with the sampled car',()=>{
 const dt=1000/120,ring=codec.createSnapshotBuffer(48,{tickMs:dt}),out=codec.createPacket();
 const packet=(seq,v,st,car)=>codec.encodeInto(codec.createPacket(),seq,0,0,0,0,v,st,1,0,{onTrack:true,...car});
 ring.push(packet(1,5,.8,{vf:-5}),0);
 ring.push(packet(2,0,1,{vf:0,brake:true}),dt);
 ring.sample(dt/2,out);
 assert.equal(ring.sampledEffects,16);assert.equal(ring.latestEffects,1);
 const target={};
 assert.equal(codec.computeRemoteVelocity(out[5],out[4],ring.sampledEffects,target),target);
 assert.equal(target.vx,-2.5);
 ring.sample(120,out);
 assert.equal(ring.sampledEffects,1);assert.equal(out[5],0);assert.equal(out[6],1);
});

test('standings exclude DNF and the viewed driver, retaining finishers without a final snapshot',()=>{
 const rivals=[{slot:1,dnf:true,latestLap:3,latestIndex:12},{slot:2,done:true},
  {slot:3,latestLap:1,latestIndex:200},{slot:4,latestLap:1,latestIndex:100}];
 assert.equal(codec.rankPosition(1,150,rivals),3);
 assert.equal(codec.rankPosition(1,150,rivals,3),2);
});
