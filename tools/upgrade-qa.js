// OUT points outside the checkout. Use "before" with OUT/base containing the original runtime files.
const {chromium}=require('playwright-core'), fs=require('node:fs'), path=require('node:path');
const out=process.env.OUT, tag=process.argv[2]||'after', errors=[];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.APEX_BROWSER,headless:true});
 try{
 const p=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'});
 p.setDefaultTimeout(90000);
 p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,500))});
 const url=process.env.APEX_URL||'http://127.0.0.1:8000/';
 if(process.env.APEX_LOCAL_THREE)await p.route('**/three.min.js',r=>r.fulfill({path:require.resolve('three'),contentType:'application/javascript'}));
 if(tag==='before')await p.route(url+'**',r=>{
  const name=new URL(r.request().url()).pathname.slice(1)||'index.html',old=path.join(out,'base',name);
  return fs.existsSync(old)?r.fulfill({path:old}):r.continue();
 });
 await p.goto(url,{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>typeof S!=='undefined'&&!Loading.active);
 const info=await p.evaluate(quality=>{
  Graphics.prefs.quality=quality;Graphics.save('quality');
  const gl=renderer.getContext();
  return {quality,gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
   cars:CARS.map((c,i)=>[c.id,...POOL_A[i].helmet.position.toArray()]),maps:APEX_MAPS.LIST.map(m=>m.id)};
 },process.env.APEX_QUALITY||'Medium');
 console.log(info);
 const shot=async id=>p.screenshot({path:path.join(out,tag+'-'+id+'.png')});
 if(process.argv[3]==='sight'){
  await p.evaluate(()=>{
   pickMap(1);pick(8);setMode(false);$('opponents').value='solo';init();S='race';paused=true;
   // Pick a straight section, with the same sample and viewing direction in each build.
   let best=0,index=0;
   for(let i=0;i<N;i++){
    let n=0;
    while(n<N&&Math.abs(dA(T[(i+n)%N],T[i]))<.035)n++;
    if(n>best){best=n;index=i}
   }
   window.straight={index,best};
   window.probe=(view,quality)=>{
    Graphics.prefs.quality=quality;Graphics.save('quality');Graphics.apply();
    const rear=view==='back'||view==='reverse'||view==='mirror';
    pl.idx=(index+(rear?best-3:3))%N;respawn(pl);syncModel(pl);
    paused=false;K.KeyB=view==='back'||view==='reverse';setCam(view==='chase'||view==='back'?CAM_CHASE:CAM_COCKPIT);
    MIR.single=true;MIR.last.c=0;MIR.pref='low';
    clock+=1;renderer.info.reset();updateHUD();render(.016);paused=true;
    const cam=view==='mirror'?MIR.cam:camera;
    cam.updateMatrixWorld();
    const point=new V3(),screen=new V3();let last=0,contrast=0;
    for(let j=1;j<best-5;j++){
     const i=(pl.idx+N+(rear?-j:j))%N;
     point.set(P[i][0],Y[i],P[i][1]);
     screen.copy(point).project(cam);
     if(Math.max(Math.abs(screen.x),Math.abs(screen.y),Math.abs(screen.z))>1)continue;
     const depth=-point.applyMatrix4(cam.matrixWorldInverse).z;
     const fog=scene.fog;
     if(depth<Math.min(cam.far,fog.far))last=depth;
     if(depth<(fog.near+fog.far)*.5)contrast=depth;
    }
    return [view,quality,cam.far,scene.fog.far,Math.round(last),Math.round(contrast)];
   };
  });
  for(const view of ['chase','back','reverse','cockpit','mirror']){
   const data=await p.evaluate(v=>Graphics.presets.slice().reverse().map(q=>probe(v,q)),view);
   console.log(JSON.stringify(data));await shot('sepang-'+view);
  }
  if(errors.length)throw Error(errors.join('\n'));
  return;
 }
 if(process.argv[3]!=='bench'){
 for(let i=0;i<info.cars.length;i++){
  await p.evaluate(([i,verify])=>{
   if(S!=='menu')quitToHome();pickMap(0);pick(i);setMode(false);$('opponents').value='solo';init();
   S='race';paused=true;setCam(CAM_COCKPIT);MIR.single=true;
   window.drawQA=()=>{renderer.info.reset();clock+=.2;updateHUD();render(.016);};
   drawQA();drawQA();
   if(verify&&(getComputedStyle($('map')).display!=='none'||$('hudP1').querySelector('.dial').offsetWidth||!pl.m.cockpit.root.visible))
    throw Error('Cockpit HUD '+pl.m.carId);
  },[i,tag!=='before']);
  await shot(info.cars[i][0]);
  if(i===0){
   for(const view of ['reverse','chase','back']){
    await p.evaluate(view=>{paused=false;K.KeyB=view!=='chase';setCam(view==='reverse'?CAM_COCKPIT:CAM_CHASE);drawQA();paused=true},view);await shot(view);
   }
   console.log(await p.evaluate(()=>Graphics.presets.map(quality=>{
    Graphics.prefs.quality=quality;Graphics.apply();aimMirror('c',pl.m);
    return [quality,camera.far,camera2.far,scene.fog.near,scene.fog.far,MIR.cam.far]
   })));
   await p.evaluate(()=>{Graphics.prefs.quality='Medium';Graphics.save('quality')});
  }
 }
 }
 if(process.argv[3]==='shots'&&tag!=='before'){
  await p.setViewportSize({width:1024,height:560});
  for(const driver of [0,1]){
   await p.evaluate(driver=>{
    if(!driver){
     quitToHome();setMode(true);pickMap(1);pick(1);pickP2(9);
     $('condition').value='nightRain';init();S='race';paused=true;
    }
    setCamFor(driver,CAM_COCKPIT);setCamFor(1-driver,CAM_CHASE);
    for(let i=0;i<3;i++)drawQA();
    for(const i of [0,1]){
     const active=driver===i;
     const visible=el=>!!el.offsetWidth;
     const dial=$('hudP'+(i+1)).querySelector('.dial');
     if(visible(dial)===active||visible($(i?'map2':'map'))===active||visible($(i?'hr2':'hr'))===active)
      throw Error('Mixed camera HUD for player '+(i+1));
    }
   },driver);
   await shot('mixed-'+driver);
  }
 }
 const stress=process.env.APEX_STRESS==='1';
 if(process.argv[3]!=='shots')for(const mode of [stress?'chase':'solo','grid','split']){
  const result=await p.evaluate(async ([mode,condition,stress,carIndex,frames])=>{
   if(S!=='menu')quitToHome();paused=false;setMode(mode==='split');pick(carIndex);pickMap(stress?1:0);$('opponents').value=mode==='solo'?'solo':'ai';
   let seed=419;
   Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
   if($('condition')){
    $('condition').value=condition;
    if(!$('condition').value)throw Error('Unknown condition '+condition);
   }
   init();S='race';setCam(mode==='chase'?CAM_CHASE:CAM_COCKPIT);MIR.single=MIR.p1=MIR.p2=true;
   // In the old game duplicate 16 opponents using the existing independent clone path.
   if(mode!=='solo'&&cars.length===16)for(let s=16;s<32;s++){
    const c=mkCar((s-16)%12,false),i=gridIdx(s),lat=gridLat(s),[x,z]=at(i,lat);
    Object.assign(c,{slot:s,idx:i,x,z,lat,a:T[i],m:secondLivery(c.m)});
    c.m.group.visible=true;cars.push(c);syncModel(c);
   }
   K.KeyW=K.ArrowUp=1;
   let prev=lastDraw,ms=[],peak=0,draws=0,tris=0,impacts=0;
   const originalFx=fx;
   // Feed identical sustained rear-wheel slip to two opponents at 120 Hz.
   if(mode!=='solo')fx=c=>{
    if(c!==cars[10]&&c!==cars[11])return originalFx(c);
    const {vl,hb,spd}=c;
    c.vl=10;c.hb=true;c.spd=Math.max(36,spd);originalFx(c);
    c.vl=vl;c.hb=hb;c.spd=spd;
   };
   let n=0,nextHit=0;
   while(ms.length<frames){
    await new Promise(r=>requestAnimationFrame(r));if(lastDraw===prev)continue;
    if(n++>=Math.min(30,Math.ceil(frames/5))){ms.push(lastDraw-prev);draws+=Graphics.stats.calls;tris+=Graphics.stats.triangles}
    prev=lastDraw;
    if(mode!=='solo'){
     // Inject repeatable sliding wheel and contact loads next to the camera.
     const a=cars[10],b=cars[11];
     if(raceT>=nextHit){
      nextHit+=.25;impacts++;
      const f=Math.cos(pl.a),g=Math.sin(pl.a);
      for(const [c,d] of [[a,14],[b,18]]){
       const v=c===a?42:24;Object.assign(c,{idx:pl.idx,x:pl.x+f*d,z:pl.z+g*d,a:pl.a,vx:v*f,vz:v*g});
      }
      collide();
     }
    }
    peak=Math.max(peak,parts.length);
   }
   fx=originalFx;ms.sort((a,b)=>a-b);
   const pct=f=>+ms[Math.ceil(ms.length*f)-1].toFixed(1);
   return {mode,cars:cars.length,mirrors:MIR.on,shadows:renderer.shadowMap.enabled,peak,impacts,frames:ms.length,
     track:activeMap.id,condition,pressure:Graphics.stats.pressure,level:Graphics.level(),geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,
     fps:+(1000*ms.length/ms.reduce((a,b)=>a+b)).toFixed(1),p50:pct(.5),p95:pct(.95),p99:pct(.99),
     calls:Math.round(draws/ms.length),triangles:Math.round(tris/ms.length)};
  },[mode,process.argv[4]||'sunny',stress,Number(process.env.APEX_CAR||0),Number(process.env.APEX_FRAMES||150)]);
  console.log(JSON.stringify(result));
  if(process.argv[3]!=='bench')await shot(mode);
 }
 if(errors.length)throw Error(errors.join('\n'));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
