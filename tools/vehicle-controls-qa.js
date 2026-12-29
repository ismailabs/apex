// Playwright integration checks for held inputs, roof ownership and per-view car budgets.
// Serve the root on port 8000. REVIEW may point to a folder outside the checkout.
'use strict';
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.APEX_BROWSER});
 try{
  const p=await browser.newPage({viewport:{width:640,height:360},serviceWorkers:'block',isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const errors=[];
  p.setDefaultTimeout(90000);
  p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
  await p.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.pathname.endsWith('/three.min.js'))return r.fulfill({path:require.resolve('three'),contentType:'application/javascript'});
   if(u.pathname==='/lobby-ui.js')return r.fulfill({body:'',contentType:'application/javascript'});
   return u.hostname==='127.0.0.1'?r.continue():r.abort();
  });
  const shot=async name=>{
   if(process.env.REVIEW)await p.screenshot({path:path.join(process.env.REVIEW,name+'.jpg'),quality:94});
  };
  await p.goto('http://127.0.0.1:8000/',{waitUntil:'domcontentloaded'});
  const ready=()=>p.waitForFunction(()=>window.Garage&&!Loading.active);
  await ready();
  await p.evaluate(()=>{pick(3);pickMap(0)});
  await p.locator('#roof1').tap();
  await shot('roof-off');
  assert.equal(await p.evaluate(()=>openRoofs[0]),true);
  await p.reload({waitUntil:'domcontentloaded'});await ready();
  assert.deepEqual(await p.evaluate(()=>openRoofs),[true,false]);
  await p.evaluate(()=>{
   pick(3);pickMap(0);enableMobileUI();setMode(false);$('opponents').value='solo';
   Graphics.prefs.quality='Low';Graphics.save('quality');init();S='race';setCam(CAM_CHASE);autoFullPending=false;
  });
  const rects=()=>p.evaluate(()=>Object.fromEntries(TOUCH_BTNS.map(([id])=>{
   const {x,y,width,height}=$(id).getBoundingClientRect();return [id,[x+width/2,y+height/2,width,height]];
  })));
  const cdp=await p.context().newCDPSession(p);
  const send=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const state=()=>p.evaluate(()=>[T_IN.left,T_IN.right,T_IN.th,T_IN.br,T_IN.look,camMode]);
  for(const [width,height] of [[640,360],[844,390],[932,430]]){
   await p.setViewportSize({width,height});
   const a=await rects();
   for(const [x,y,w,h] of Object.values(a))assert(w>=44&&h>=44&&x>=w/2&&x+w/2<=width&&y>=h/2&&y+h/2<=height);
   const t=(id,k)=>({id,x:a[k][0],y:a[k][1]});
   const left=t(1,'tLeft'),gas=t(2,'tGas'),cam=t(3,'tCam');
   await send('touchStart',left,gas);
   assert.deepEqual(await state(),[true,false,true,false,false,0]);
   await send('touchStart',left,gas,cam);
   assert.deepEqual(await state(),[true,false,true,false,false,2]);
   await send('touchEnd',left,gas);
   await p.waitForFunction(()=>pl.m.cockpit?.root.visible);
   assert.deepEqual(await rects(),a);
   assert(await p.evaluate(()=>pl.m.roofParts.every(o=>!o.visible)));
   await shot('touch-'+width);
   await send('touchMove',{...left,x:(left.x+a.tRight[0])/2},gas);
   assert.equal((await state()).slice(0,2).filter(Boolean).length,1);
   await send('touchMove',t(1,'tRight'),t(2,'tBrake'));
   assert.deepEqual(await state(),[false,true,false,true,false,2]);
   await send('touchMove',t(1,'tCam'),gas);
   assert.equal((await state()).at(-1),2);
   await send('touchCancel');
   assert.deepEqual(await state(),[false,false,false,false,false,2]);
   await send('touchStart',cam);await send('touchEnd');
   assert.equal((await state()).at(-1),0);
   assert.deepEqual(await rects(),a);
   console.log('Multi-touch and camera anchors passed',width,height);
  }
  // Portrait should clear a held pedal and pause local play. Resuming must not reapply it.
  const pos=await rects();
  await send('touchStart',{id:1,x:pos.tGas[0],y:pos.tGas[1]});
  await p.setViewportSize({width:430,height:932});
  await p.waitForFunction(()=>paused&&!$('rotateWarn').hidden&&!T_IN.th);
  await send('touchCancel');
  await p.setViewportSize({width:932,height:430});
  await p.waitForFunction(()=>!paused&&$('rotateWarn').hidden&&!T_IN.th);
  assert.deepEqual(await rects(),pos);
  const gyro=await p.evaluate(async()=>{
   // Synthetic events only. Drive both responses without a device permission prompt.
   const permission=Object.getOwnPropertyDescriptor(DeviceOrientationEvent,'requestPermission');
   try{
    Object.defineProperty(DeviceOrientationEvent,'requestPermission',{configurable:true,value:async()=>'denied'});
    if(await GYRO.requestAccess()||GYRO.isActive())throw Error('gyro active after denial');
    Object.defineProperty(DeviceOrientationEvent,'requestPermission',{configurable:true,value:async()=>'granted'});
    if(!await GYRO.requestAccess())throw Error(GYRO.permission);
   }finally{
    if(permission)Object.defineProperty(DeviceOrientationEvent,'requestPermission',permission);
    else delete DeviceOrientationEvent.requestPermission;
   }
   GYRO.endCal();
   const orient=screen.orientation.angle;
   const [beta,gamma]=({0:[45,25],90:[25,-60],180:[-45,-25],270:[-25,60]})[orient];
   dispatchEvent(new DeviceOrientationEvent('deviceorientation',{beta,gamma}));
   const input=playerInput();
   setCam(CAM_COCKPIT);
   const inside=playerInput();
   setCam(CAM_CHASE);
   GYRO.toggle();
   return input.rate===22&&input.st>0&&inside.st===input.st;
  });
  assert(gyro,'synthetic gyro input survives a camera change');
  console.log('Portrait pause, rotation recovery and gyro passed');
  await p.evaluate(()=>{
   const rig=pl.m.cockpit;
   if(!rig?.compact)throw Error('Expected compact instrument pods');
   const check=window.rigCheck={rig,disposed:0,shared:0};
   rig.root.traverse(o=>{
    if(o.material?.map?.isCanvasTexture&&o.material.isMeshBasicMaterial)
     o.material.map.addEventListener('dispose',()=>check.disposed++);
    if(o.name==='upper1')o.geometry.addEventListener('dispose',()=>check.shared++);
   });
   quitToHome();
  });
  await p.setViewportSize({width:1024,height:560});
  await p.evaluate(()=>{setMode(true);pick(3);pickP2(3)});
  await shot('split-setup');
  const result=await p.evaluate(()=>{
   splitNoAi=false;init();S='race';paused=true;
   Graphics.prefs.quality='Ultra';Graphics.save('quality');
   setCamFor(0,CAM_COCKPIT);setCamFor(1,CAM_CHASE);
   const valid=()=>pl.m.roofParts.every(p=>!p.visible)&&pl2.m.roofParts.every(p=>p.visible);
   const independent=valid();
   renderer.info.reset();render(.016);
   const {rig,disposed,shared}=window.rigCheck;
   if(pl.m.cockpit.compact||rig.root.parent||!disposed||shared||
      pl.m.body.children.filter(o=>o.name==='cockpitRig').length!==1)
    throw Error('Stale cockpit layout or invalid resource disposal');
   const restored=valid();
   const count=cars.length,unique=new Set(cars.map(c=>c.m.group)).size;
   const ply=pl.m.ultra;
   const f=POOL_A.find(m=>m.carId==='f80');
   animateAero(f,0,false,0);const start=f.flap.position.y;
   animateAero(f,62,false,.3);const extended=f.flap.position.y;
   animateAero(f,39,true,.3);const braking=f.flap.rotation.z;
   animateAero(f,0,false,1);
   const wing=f.wings.every(w=>Math.abs(w.position.y-start)<.002)&&extended>start+.19&&braking<-.27;
   const mask=POOL_A.every(m=>m.helmet.visible&&m.visor.visible);
   return {count,unique,independent,restored,ply,wing,mask};
  });
  assert.deepEqual(result,{count:32,unique:32,independent:true,restored:true,ply:true,wing:true,mask:true});
  await shot('split-view');
  console.log(result);
  // Three floors the two viewport heights separately. Check the actual GL
  // buffer after scaling, including odd heights and a one-pixel remainder.
  for(const [width,height,quality] of [[1024,561,'Low'],[1350,630,'Low'],[1365,767,'Medium'],[2560,1080,'Low']]){
   await p.setViewportSize({width,height});
   const frame=await p.evaluate(quality=>{
    Graphics.prefs.quality=quality;Graphics.save('quality');
    const gl=renderer.getContext(),draw=renderer.render,clear=renderer.clear;
    const views=[],clears=[];
    renderer.render=function(layer,cam){
     if(layer===scene&&!this.getRenderTarget()){
      views.push({player:cam===camera?1:cam===camera2?2:0,
       viewport:[...gl.getParameter(gl.VIEWPORT)],box:[...gl.getParameter(gl.SCISSOR_BOX)],
       clipped:gl.isEnabled(gl.SCISSOR_TEST)});
     }
     return draw.apply(this,arguments);
    };
    renderer.clear=function(){
     if(!this.getRenderTarget())clears.push(gl.isEnabled(gl.SCISSOR_TEST));
     return clear.apply(this,arguments);
    };
    try{render(0)}finally{renderer.render=draw;renderer.clear=clear}
    return {views,clears,w:gl.drawingBufferWidth,h:gl.drawingBufferHeight,error:gl.getError()};
   },quality);
   const {views,clears,w,h}=frame;
   assert.equal(frame.error,0);
   assert.deepEqual(views.map(v=>v.player),[1,2]);
   for(const v of views){assert(v.clipped);assert.deepEqual(v.box,v.viewport)}
   const divider=views[1].viewport[3];
   assert.deepEqual(views[1].viewport,[0,0,w,divider]);
   assert.deepEqual(views[0].viewport,[0,divider,w,h-divider],'missing or overlapping split pixels at '+width+'x'+height);
   assert.deepEqual(clears,[false],'one full canvas clear per frame');
  }
  console.log('Split viewports and scissor boxes cover every row at all four sizes');
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
