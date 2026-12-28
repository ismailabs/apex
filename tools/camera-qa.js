'use strict';
// Local HTTP. Start in chase, then switch both players on the same race frame.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.APEX_BROWSER});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.pathname.endsWith('/three.min.js'))return r.fulfill({path:require.resolve('three'),contentType:'application/javascript'});
   return u.hostname==='127.0.0.1'&&u.pathname!=='/lobby-ui.js'?r.continue():r.abort();
  });
  await page.goto('http://127.0.0.1:8000/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.APEX_MULTIPLAYER&&!Loading.active);
  const result=await page.evaluate(async quality=>{
   Graphics.prefs.quality=quality;Graphics.save('quality');
   setMode(true);pickMap(APEX_MAPS.LIST.findIndex(m=>m.id==='monaco'));pick(18);pickP2(19);
   $('condition').value='nightRain';MIR.p1=MIR.p2=true;
   setCamFor(0,CAM_CHASE);setCamFor(1,CAM_CHASE);
   const next=()=>new Promise(requestAnimationFrame);
   const samples=[],builds=[],start=performance.now(),build=buildCockpitRig;
   buildCockpitRig=function(...args){
    const t=performance.now(),rig=build(...args);
    builds.push({id:args[0].carId,loading:Loading.active,ms:+(performance.now()-t).toFixed(2)});
    return rig;
   };
   await loadRace();
   const loadMs=Math.round(performance.now()-start);
   if(camStates.some(cs=>cs.mode!==CAM_CHASE)||loadCamPrefs().mode!==CAM_CHASE||
      MIR.on||!$('mirrors').hidden||[pl,pl2].some(c=>c.m.cockpit.root.visible||!c.m.helmet.visible))
    throw Error('Covered frame changed starting view');
   if(cars.filter(c=>c.m.cockpit).length!==2)throw Error('Unexpected cockpit count');
   for(const c of [pl,pl2])c.m.cockpit.root.traverse(o=>{
    if(o.isMesh&&!o.geometry.index&&o.geometry.attributes.position.count>500&&o.name!=='gloves')
     throw Error('Unindexed cockpit batch '+o.name);
   });
   while(S==='count'&&!RaceHealth.blocked&&performance.now()-start<loadMs+10000)await next();
   if(S!=='race'||cars.length!==32)throw Error('No start');
   K.KeyW=K.ArrowUp=1;
   let renderMs=0;
   const draw=render;
   render=function(dt){
    const t=performance.now();draw(dt);renderMs=performance.now()-t;
   };
   for(let i=0;i<40;i++)await next();
   for(let i=0;i<4;i++){
    const mode=i%2?CAM_CHASE:CAM_COCKPIT;
    const shaders=renderer.info.programs.length,begin=lastDraw;
    setCam(mode);
    const frames=[],work=[];
    let stamp=begin;
    while(frames.length<18){
     await next();
     if(RaceHealth.blocked||performance.now()-begin>5000)throw Error('Blocked switch');
     if(lastDraw===stamp)continue;
     frames.push(+(lastDraw-stamp).toFixed(1));stamp=lastDraw;
     work.push(+renderMs.toFixed(2));
    }
    if(MIR.on!==(mode===CAM_COCKPIT)||!splitRace)throw Error('Mirror state');
    samples.push({mode,firstDrawMs:work[0],maxDrawMs:Math.max(...work),maxFrameMs:Math.max(...frames),
     newPrograms:renderer.info.programs.length-shaders,frames:frames.slice(0,5)});
   }
   for(const driver of [0,1]){
    setCamFor(driver,CAM_COCKPIT);
    setCamFor(1-driver,CAM_CHASE);
    const last=lastDraw;
    while(lastDraw===last&&performance.now()-last<2000)await next();
    if(!MIR.on||!MIR.quads[driver?'c1':'c'].visible||MIR.quads[driver?'c':'c1'].visible||
       loadCamPrefs().mode!==camStates[0].mode)throw Error('Mixed views');
   }
   const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
   return {loadMs,quality,gpu:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),builds,samples,
    gl:gl.getError(),fault:APEX_DIAGNOSTICS().lastFault};
  },process.env.APEX_QUALITY||'Auto');
  console.log(JSON.stringify(result));
  assert.deepEqual(errors,[]);assert.equal(result.gl,0);assert(!result.fault);
  assert.equal(result.builds.length,2);assert(result.builds.every(b=>b.loading));
  assert.equal(result.samples[0].newPrograms,0);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
