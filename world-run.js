// Single-player rules. Weather and civilian trajectories are functions of the
// simulation clock. Pausing, loading or changing render quality cannot advance them.
const Journey=(()=>{
 'use strict';
 const {smooth,band}=WorldRoad;
 let run,audio,shot=0,sim,sweeping=false;
 const route=c=>c.exploring&&c.travel<0?world.beach:world.summit;
 const remaining=c=>(world.guide(c.idx,route(c)).metres/1000).toFixed(1);
 const altitude=c=>Math.round(c.groundY??Y[c.idx])+' m';
 function menu(){
  const enabled=!splitMode&&$('online').hidden;
  $('m'+WORLD_INDEX).hidden=!enabled;
  const on=enabled&&selectedMap===WORLD_INDEX;
  $('gridSetup').classList.toggle('world',on);
  $('opponents').disabled=$('diffLabel').disabled=$('condition').disabled=$('lapCount').disabled=on;
  for(const b of document.querySelectorAll('.lapStepper button'))b.disabled=on;
  const style=$('mapStyle');
  if(style){style.disabled=on;style.value=on?'follow':Graphics.prefs.mapView}
  $('goBtn').textContent=on?'New drive':'Start race';
 }
 function suspend(){stopSound();if(world)Graphics.releaseBlur()}
 addEventListener('pagehide',suspend);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()});
 function labels(on){
  for(const [id,a,b] of [['lap','Lap','km left'],['bt','Best lap','Altitude'],['lt','Lap time','Time']])
   $(id).previousElementSibling.textContent=on?b:a;
  $('eb').nextElementSibling.textContent=on?'Summit':'Best lap';
  $('homeBtn').textContent=on?'Return to Garage':'Return to Home';
  $('worldFade').hidden=$('summitCard').hidden=true;$('worldExplore').hidden=$('worldSkip').hidden=$('worldSummary').hidden=true;
 }
 function preload(){
  world.view.stream({x:P[world.START][0],z:P[world.START][1]})
 }
 function hit(a,b,x,z,nx,nz,speed){
  if(Dynamics.street[a.kind])impact(a,x,z,-nx,-nz,speed);
  if(Dynamics.street[b.kind])impact(b,x,z,nx,nz,speed);
  if(a===pl||b===pl){
   contactSound(pl,'car',speed,0,nx,nz);
   camStates[0].shake=Math.min(.8,speed*.024);
  }
 }
 function init(){
  labels(!!world);if(!world)return;
  stopSound();shot=0;sweeping=false;
  resetWorldDents(pl.m);pl.metres=arc[pl.idx];pl.freeRoam=true;
  run={tick:0,events:{},skyM:0,total:0,top:0,detours:0};
  sim=world.sim=WorldSim.create(world,WorldRoad,Dynamics,cars,run,{hit,
   splash(c,y){
    if(Math.hypot(c.x-pl.x,c.z-pl.z)>80)return;
    for(let i=0;i<16;i++)puff(c.x+Math.sin(i),y+.15,c.z+Math.cos(i),Math.sin(i)*5-c.vx*.12,2+i%5,Math.cos(i)*5-c.vz*.12,.38,.64,2,[.76,.93,1],.82,0)
   },
   breakProp(c,p,x,z){
    if(Math.hypot(c.x-pl.x,c.z-pl.z)>100)return;
    for(let i=0;i<18;i++)puff(x,c.groundY+.65,z,c.vx*.32+Math.sin(i)*5,2+i%5,c.vz*.32+Math.cos(i)*5,.15,.6,2,i%2?ember:dustTan,.95,i%2);
    if(c===pl)contactSound(c,'wall',Math.min(7,c.spd),0,0,0)
   },
   rail(c,x,z,nx,nz,v){
    if(!c.m&&!c.kind)return;
    impact(c,x,z,-nx,-nz,Math.min(22,v),c.spd);
    if(c===pl&&v>6){
     for(let k=0;k<14;k++)puff(x-nx*.25,c.groundY+.61,z-nz*.25,Math.sin(k)*8-nx*5,3+k%7,Math.cos(k)*8-nz*5,.29,.19,.16,ember,.98,1)
    }
    if(c===pl){contactSound(c,'wall',v,c.spd,nx,nz);camStates[0].shake=Math.min(.4,v*.016)}
   },
   land(c,v){
    if(!c.m)return;
    if(c===pl){camStates[0].shake=Math.min(.55,v*.052);contactSound(c,'wall',Math.max(4,v*2),0,0,0)}
    for(let i=0;i<9;i++)puff(c.x+Math.sin(i),c.groundY+.1,c.z+Math.cos(i),Math.sin(i)*3,1.6,Math.cos(i)*3,.26,.45,2,i%3?dustTan:ember,.74,i%3?0:1)
   },
   recover(c){
    if(c.m)resetWorldDents(c.m);
    if(c===pl)resetCameras()
   }
  });
  world.traffic=sim.traffic
 }
 function tick(){
  sim.begin(phys);
  weather.storm.step(sim.time);

 }
 function surface(c){sim.surface(c)}
 function afterStep(dt){
  sim.finish(order);
  if(!(pl.fade>.40||pl.recovering>0))run.total+=Math.hypot(pl.x-pl.prevX,pl.z-pl.prevZ,pl.groundY-pl.prevY);
  run.top=Math.max(run.top,pl.spd);
  run.skyM=Math.max(run.skyM,Math.min(LEN,pl.metres));
  if(world.branch[pl.idx])run.detours|=1<<(world.branch[pl.idx]-1);
  if(pl.done&&!run.finished){
   run.finished={top:run.top,detours:run.detours,jump:pl.longestJump||0};
   S='summit';shot=0;clearTimeout(goTimer);$('lights').textContent='';$('hud').hidden=$('touchUI').hidden=true;
   $('summitStats').textContent=highlights();$('summitCard').hidden=false;clearTouch();hideMirrors();restoreInterior(pl);
  }
 }
 function highlights(){
  const f=run.finished;
  const n=f.detours.toString(2).replaceAll('0','').length+1;
  return n+(n===1?' route':' routes')+' explored  ·  '+Math.round(f.top*3.6)+' km/h top speed  ·  '+f.jump.toFixed(1)+' m longest jump'
 }
 function cinematic(dt){
  if(shot===0){world.view.stream(pl);shot=.001}
  if(!sweeping&&S==='summit'){
   if((shot+=dt)>8){explore();return}
   // Frame the summit from the approach, including when the last
   // integration tick was several camera smoothing lengths from the car.
   const i=world.FINISH,x=P[i][0],y=Y[i],z=P[i][1],a=T[i];
   camera.position.set(x-47*Math.cos(a),y+4.2,z-47*Math.sin(a));
   camera.lookAt(x,y+5,z);sky.position.copy(camera.position);
   return
  }
  shot=S==='end'?8.5:shot+dt;
  const t=smooth(0,8,shot),i=world.FINISH;
  const dist=Math.min(102,pl.spd*1.5)*(1-(1-Math.min(1,shot/5))**2);
  const x=P[i][0]+dist*Math.cos(T[i]),z=pl.z+(P[i][1]-pl.z)*smooth(0,4,shot)+dist*Math.sin(T[i]),y=Y[i];
  pl.m.group.position.set(x,y+.02,z);pl.m.group.rotation.set(0,-T[i],0);pl.m.group.updateMatrixWorld(true);
  camera.position.set(x-(10+t*124)*Math.cos(t*2.98),y+4+t*72,z+Math.sin(t*2.98)*106);
  camera.lookAt(x,y+1+t*15,z);sky.position.copy(camera.position);
  if(shot>8.5)finish()
 }
 function finish(){
  if(S!=='summit')return;
  $('summitCard').hidden=$('worldSkip').hidden=true;endRace();
  $('worldExplore').hidden=$('worldSummary').hidden=false;
  $('eb').textContent='8,000 m';
  $('pos').textContent='Crown Peak';
  $('worldSummary').textContent=(run.total/1000).toFixed(2)+' km driven  ·  '+highlights();
  stopSound()
 }
 $('worldSkip').onclick=$('summitResults').onclick=finish;
 $('summitView').onclick=()=>{sweeping=true;shot=0;$('summitCard').hidden=true;$('worldSkip').hidden=false};
 $('summitDrive').onclick=explore;
 function explore(){
  order=[];pl.exploring=true;pl.done=false;
  $('summitCard').hidden=$('worldSkip').hidden=true;
  pl.airborne=false;pl.recovering=pl.lift=0;
  pl.idx=world.FINISH+14;pl.travel=-1;respawn(pl);pl.metres=arc[pl.idx];
  pl.a=T[pl.idx]+Math.PI;pl.vx=pl.vz=pl.spd=pl.vf=pl.vl=pl.vy=0;
  $('end').hidden=$('rk').parentElement.hidden=$('worldExplore').hidden=$('worldSummary').hidden=true;
  $('hud').hidden=false;$('touchUI').hidden=!mobileUI;
  document.body.classList.add('racing');S='race';resetCameras();syncDashVisibility();wrongT=0;
 }
 $('worldExplore').onclick=explore;
 function stopSound(){
  if(audio){audio.spatial.dispose();audio.src.stop();audio.src.disconnect();audio.filter.disconnect();audio.gain.disconnect();audio=null}
 }
 function sound(m,h){
  if(audio&&audio.gain.context!==AC)stopSound();
  if(!AC||S==='end'||muted||paused){stopSound();return}
  if(!audio){
   const src=AC.createBufferSource(),gain=AC.createGain(),filter=AC.createBiquadFilter();
   const b=AC.createBuffer(1,AC.sampleRate*3,AC.sampleRate),d=b.getChannelData(0);
   for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
   src.buffer=b;src.loop=true;src.connect(filter);filter.connect(gain);gain.connect(master);gain.gain.value=0;src.start();
   audio={src,gain,filter,spatial:worldAudio(AC,master,b)}
  }
  audio.spatial.update(pl,sim.actors,raceT,h);
  const rumble=band(h.slide,2,6,2),surf=band(m,0,4400,400)*(.5+.4*Math.sin(raceT*1.4));
  const joint=WorldRoad.bridges.some(([a,b])=>m>a&&m<b)&&pl.spd>4?Math.max(0,1-(m%32)/1.5):0;
  const steam=band(m,108200,113200,550)*.11;
  audio.filter.frequency.setTargetAtTime(lerp(420+h.rain*1850+steam*12000,105,rumble),AC.currentTime,.15);
  audio.gain.gain.setTargetAtTime((h.roof?.018:.04)+surf*.16+h.rain*.14+h.snow*.12+rumble*.84+steam+joint*.21+Math.abs(h.wind)*.003+(!pl.onTrack?Math.min(.14,pl.spd*.005):0),AC.currentTime,.2)
 }
 function leave(){
  if(run){
   stopSound();Graphics.releaseBlur();weather.lens.dispose();run=null;sim=null;
   for(const c of cars)resetWorldDents(c.m);
   world?.view?.dispose();if(world){world.view=null;world.sim=null;circuitReady=false}
   labels(false);menu()
  }
 }
 const air={};
 function render(c,dt){
  if(!run)return;
  const m=c.metres??arc[c.idx],h=sim.forecast(c,air);
  world.view.update(c,h,sim.traffic,dt);sound(m,h);
  const fade=c.recovering>0?1-c.recovering/.32:(c.fade||0)/.42;
  $('worldFade').hidden=fade<=0;$('worldFade').style.opacity=Math.max(0,fade)
 }
 function routeMap(ctx,c,n,s){
  // Clip by spatial cells so a nearby switchback appears even when its
  // station is many kilometres from the active leg.
  const r=Math.ceil(n*4/32),key=world.key(c.x,c.z);
  for(let a=-r;a<=r;a++)for(let b=-r;b<=r;b++){
   const list=world.cells.get(key+a*100000+b);if(!list)continue;
   let prev=-2;
   for(const i of list){
    if(i!==prev+1||world.branch[i]!==world.branch[prev])ctx.moveTo((P[i][0]-c.x)*s,(P[i][1]-c.z)*s);
    const j=world.next(i,1);ctx.lineTo((P[j][0]-c.x)*s,(P[j][1]-c.z)*s);prev=i
   }
  }
 }
 function highlight(ctx,c,n,s,r){
  if(!sim)return;
  const path=route(c);
  let i=c.idx,g=world.guide(i,path),j=g.end;
  ctx.beginPath();ctx.moveTo(0,0);
  for(let k=0;k<n;k++){
   ctx.lineTo((P[i][0]-c.x)*s,(P[i][1]-c.z)*s);
   if(i===j){
    const turn=path.turns.get(g.node);
    if(!turn)break;
    i=turn.start;j=turn.end;g={node:turn.to,dir:turn.dir}
   }else i+=g.dir
  }
  ctx.strokeStyle='#42def6';ctx.lineWidth=r*.046;ctx.stroke();
 }
 return {voices:()=>audio?.spatial.voices.size||0,preload,init,menu,suspend,leave,tick,surface,afterStep,routeMap,highlight,render,remaining,altitude,cinematic}
})();
