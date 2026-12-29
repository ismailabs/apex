'use strict';
// Serve the checkout on port 8000. Optional comma-separated APEX_TRACKS,
// APEX_WEATHER, APEX_MODES, APEX_QUALITY and a count of drawn APEX_FRAMES.
// APEX_TRACE=1 instruments the draw calls. APEX_DRIVE=1 follows the racing
// line using AI steering inputs with the real countdown and local car physics.
// APEX_PROMOTE=1 tests the first Auto shadow upgrade with synthetic headroom.
// Use a cold browser and one wet split case for that check.
// APEX_ENGINE=firefox or webkit uses the installed Playwright browser.
// APEX_AUDIO=1 includes the engine, impact and weather audio graph.
// APEX_PASSES=1 splits the GPU timer into non-overlapping render passes.
// Compare frame pacing with this off. Extra queries can perturb GPU scheduling.
const playwright=require('playwright-core');
const assert=require('node:assert/strict');
const path=require('node:path');
const list=(name,fallback)=>process.env['APEX_'+name]?.split(',')||fallback;
(async()=>{
 const engine=process.env.APEX_ENGINE||'chromium';
 const audio=process.env.APEX_AUDIO==='1';
 assert(['chromium','firefox','webkit'].includes(engine));
 const browser=await playwright[engine].launch(engine==='chromium'?{
  executablePath:process.env.APEX_BROWSER,args:audio?['--autoplay-policy=no-user-gesture-required']:[]
 }:{});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('crash',()=>errors.push('renderer crashed'));
  page.on('console',m=>{
   if(m.type()==='error'&&m.text().startsWith('Apex GP'))console.error(m.text(),m.location());
  });
  page.on('console',m=>{if(/GL_INVALID|WebGL: INVALID|Shader Error|NaN/.test(m.text()))errors.push(m.text().slice(0,200))});
  await page.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.pathname.endsWith('/three.min.js'))return r.fulfill({path:require.resolve('three'),contentType:'application/javascript'});
   if(u.hostname!=='127.0.0.1'||u.pathname==='/lobby-ui.js')return r.fulfill({body:'',contentType:'application/javascript'});
   return r.continue();
  });
  await page.goto('http://127.0.0.1:8000/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.APEX_MULTIPLAYER&&!Loading.active||!document.getElementById('loadRetry').hidden,null,{timeout:90000});
  if(await page.isVisible('#loadRetry'))throw Error('Startup failed in '+engine+': '+errors.join(', '));
  console.log(await page.evaluate(()=>{
   const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
   return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
  }));
  const frames=Number(process.env.APEX_FRAMES||180);
  const tracks=list('TRACKS',['classic']),conditions=list('WEATHER',['rain','nightRain']);
  const modes=list('MODES',['solo','grid','duel','split']);
  for(const track of tracks)for(const condition of conditions)for(const mode of modes)
  for(const quality of list('QUALITY',['Medium'])){
   const promote=process.env.APEX_PROMOTE==='1';
   const passes=process.env.APEX_PASSES==='1';
   const run={track,condition,mode,quality,frames,trace:passes||promote||process.env.APEX_TRACE==='1',drive:process.env.APEX_DRIVE==='1',promote,engine,audio,passes};
   const result=await page.evaluate(async({track,condition,mode,quality,frames,trace,drive,promote,audio,passes})=>{
    if(S!=='menu')quitToHome();
    const idx=APEX_MAPS.LIST.findIndex(m=>m.id===track);
    if(idx<0||!['Auto',...Graphics.presets].includes(quality))throw Error('Invalid track or quality');
    const split=mode==='split'||mode==='duel';
    Graphics.prefs.quality=quality;Graphics.save('quality');
    setMode(split);pickMap(idx);pick(18);if(split)pickP2(19);
    $('splitRivals').value=mode==='duel'?'duel':'ai';$('splitRivals').onchange();
    $('opponents').value=mode==='solo'?'solo':'ai';$('condition').value=condition;
    if(!$('condition').value)throw Error('Invalid condition');
    if(audio){setMute(false);aud()}
    let seed=419;
    Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    MIR.single=MIR.p1=MIR.p2=true;
    if(drive){setCamFor(0,CAM_COCKPIT);if(split)setCamFor(1,CAM_COCKPIT)}
    const compile=renderer.compile,preparation=trace?{}:undefined;
    if(trace)renderer.compile=function(scene,camera){
     const t=performance.now(),before=renderer.info.programs.length;
     const value=compile.call(this,scene,camera),ms=performance.now()-t;
     let root=scene.children.at(-1);
     while(root.parent&&!root.parent.isScene)root=root.parent;
     const data=preparation[root===mapGroup?'track':'vehicles']??={calls:0,ms:0,longestMs:0,shaders:0};
     data.calls++;data.ms+=ms;data.longestMs=Math.max(data.longestMs,ms);data.shaders+=renderer.info.programs.length-before;
     return value;
    };
    const start=performance.now();
    try{await loadRace()}finally{renderer.compile=compile}
    if(trace)for(const p of Object.values(preparation)){p.ms=+p.ms.toFixed(2);p.longestMs=+p.longestMs.toFixed(2)}
    const loadMs=Math.round(performance.now()-start);
    // The local simulation counters include the lights and the first 30
    // draws. Attribute a hitch to the same interval as its frame sample.
    const phases={};
    let prevDraw=lastDraw,discarded=0;
    const recordDraw=phase=>{
     if(lastDraw===prevDraw)return;
     const entry=phases[phase]??={draws:0,maxMs:0,discardedMs:0};
     entry.draws++;
     entry.maxMs=Math.max(entry.maxMs,lastDraw-prevDraw);
     entry.discardedMs+=localTiming.discardedMs-discarded;
     discarded=localTiming.discardedMs;
     prevDraw=lastDraw;
    };
    K.KeyW=K.ArrowUp=1;
    const player=playerInput;
    if(drive){
     while(S==='count'){
      if(RaceHealth.blocked||performance.now()-start>loadMs+20000)throw Error('Countdown stopped');
      await new Promise(requestAnimationFrame);
      recordDraw('countdown');
     }
     if(S!=='race')throw Error('No green light');
     playerInput=(slot=0)=>ai(slot?pl2:pl,STEP);
    }else{S='race';setCam(CAM_COCKPIT)}
    const expected=mode==='solo'?1:mode==='duel'?2:32;
    if(cars.length!==expected||splitRace!==split||weather.id!==condition)throw Error('Wrong race setup');
    const times=[],totals={},wrapped=[],windows=[],before=APEX_DIAGNOSTICS().timing.steps;
    const audioStart=AC?.currentTime;
    let windowStart,windowPhysics,windowCpu=0;
    const slowPasses=[],programs=[],slowDraws=[],gpu=[],queries=[],changes=[],stalls=[],uploads=[],gpuStalls=[];
    // Keep warm-up diagnostics separate from the measured race percentiles.
    // GPU results can arrive after the transition between the two samples.
    const warmup=trace?Array.from({length:30},()=>({})):undefined;
    let canvasCount=0,canvasTotal=0;
    let level=Graphics.level(),ratio=renderer.getPixelRatio();
    const gl=renderer.getContext(),timer=trace&&renderer.capabilities.isWebGL2&&gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const byPass={};
    function collectGpu(){
     if(!queries.length)return;
     const disjoint=gl.getParameter(timer.GPU_DISJOINT_EXT);
     while(queries.length){
      const {parts,frame,early}=queries[0];
      if(!disjoint&&!gl.getQueryParameter(parts.at(-1).query,gl.QUERY_RESULT_AVAILABLE))break;
      if(!disjoint){
       // A frame can contain two reflections, several shadow passes and
       // both mirrors. Add them before taking percentiles across frames.
       let ms=0;
       const totals={};
       for(const {query,name} of parts){
        const duration=gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6;
        ms+=duration;
        if(passes)totals[name]=(totals[name]||0)+duration;
       }
       if(early)early.gpu=+ms.toFixed(2);
       else{
        gpu.push(ms);
        for(const [name,t] of Object.entries(totals))(byPass[name]??=[]).push(t);
        if(ms>=50&&gpuStalls.length<50)gpuStalls.push([frame,+ms.toFixed(2)]);
       }
      }
      for(const {query} of parts)gl.deleteQuery(query);
      queries.shift();
     }
    }
    let calls=0,triangles=0,lastTime=lastDraw,collect=false,draws=0;
    function profile(obj,key,label){
     const fn=obj[key];
     obj[key]=function(...args){
      if(!collect&&!trace)return fn.apply(this,args);
      const t=performance.now(),n=renderer.info.render.calls,resultDraw=lastDraw;
      const result=fn.apply(this,args);
      const name=label||key,duration=performance.now()-t;
      if(!collect){
       if(duration>=30||key==='advanceFrame')warmup[draws][name]=+duration.toFixed(2);
       return result;
      }
      const entry=totals[name]??={ms:0,calls:0};
      if(trace&&duration>=40&&slowPasses.length<60)slowPasses.push([times.length+1,name,Math.round(duration)]);
      if(key==='advanceFrame')windowCpu+=duration;
      entry.ms+=duration;
      if(key!=='advanceFrame'||resultDraw!==lastDraw)entry.calls+=renderer.info.render.calls-(key==='advanceFrame'?0:n);
      return result;
     };
     wrapped.push(()=>obj[key]=fn);
    }
    profile(window,'step');profile(window,'drawMirrors');profile(weather,'reflect');
    profile(weather.lens,'draw','lens');profile(renderer.shadowMap,'render','shadow');
    profile(window,'renderPrimary');profile(window,'renderExtraView');
    if(trace){
     for(const id of ['advanceFrame','syncModel','updateHUD','updateAudio','drawMap','updateParts','vehicleView'])profile(window,id);
     profile(Graphics,'cull');
     // A cached shader can still block on the first use of a canvas map.
     // Record the underlying upload and mip generation separately.
     for(const method of ['texImage2D','texSubImage2D','generateMipmap']){
      const original=gl[method];
      gl[method]=function(...args){
       const image=args.at(-1),t=performance.now(),value=original.apply(this,args);
       const ms=performance.now()-t;
       if(collect){
        const canvas=image instanceof HTMLCanvasElement;
        if(canvas){canvasCount++;canvasTotal+=ms}
        if(uploads.length<160&&(ms>=5||canvas&&(image.width!==640||image.height!==160)))
         uploads.push([times.length+1,method,image?.width||0,image?.height||0,+ms.toFixed(2)]);
       }
       return value;
      };
      wrapped.push(()=>gl[method]=original);
     }
     const buffer=renderer.renderBufferDirect;
     renderer.renderBufferDirect=function(camera,scene,geometry,material,object,group){
      const before=renderer.info.programs.length,t=performance.now();
      const value=buffer.call(this,camera,scene,geometry,material,object,group);
      const compiled=renderer.info.programs.length>before,ms=performance.now()-t;
      if(compiled||ms>=30){
       let root=object;
       // The shadow pass supplies a null scene.
       while(root.parent&&!root.parent.isScene)root=root.parent;
       const car=cars.find(c=>c.m.group===root);
       const event={frame:collect?times.length+1:draws+1,material:material.type,mesh:object.name||geometry.type,car:car?.m.carId,
        owner:root===mapGroup?'track':root.name,ms:+ms.toFixed(2),programs:renderer.info.programs.length,
        vertices:geometry.attributes.position?.count,instanced:!!object.isInstancedMesh,
        width:material.map?.image?.width,height:material.map?.image?.height};
       if(!collect)(warmup[draws].events??=[]).push({...event,compiled});
       else{
        if(compiled)programs.push(event);
        if(ms>=30&&slowDraws.length<64)slowDraws.push(event);
       }
      }
      return value;
     };
     wrapped.push(()=>renderer.renderBufferDirect=buffer);
     if(timer){
      const draw=render;
      let parts=null,active='';
      function segment(name){
       if(active===name)return;
       if(active)gl.endQuery(timer.TIME_ELAPSED_EXT);
       active=name;
       if(!name)return;
       const query=gl.createQuery();
       parts.push({query,name});
       gl.beginQuery(timer.TIME_ELAPSED_EXT,query);
      }
      function instrument(obj,key,label){
       const original=obj[key];
       obj[key]=function(...args){
        const next=parts&&label(...args);
        if(!next)return original.apply(this,args);
        // A shadow render can interrupt a view. Resume its timer afterwards.
        const previous=active;
        segment(next);
        try{return original.apply(this,args)}finally{segment(previous)}
       };
       wrapped.push(()=>obj[key]=original);
      }
      if(passes){
       instrument(Graphics,'renderScene',cam=>cam===MIR.cam?'mirror':cam===camera?'p1':'p2');
       instrument(renderer,'clear',()=>renderer.getRenderTarget()?null:'clear');
       instrument(renderer.shadowMap,'render',()=>renderer.shadowMap.enabled&&
        (renderer.shadowMap.autoUpdate||renderer.shadowMap.needsUpdate)?'shadow':null);
       instrument(weather,'reflect',cam=>cam===MIR.cam?null:'reflection');
       instrument(weather.lens,'draw',()=>'lens');
       instrument(renderer,'render',s=>s===MIR.scene?'mirrorOverlay':null);
      }
      render=function(dt){
       collectGpu();
       if(queries.length>=(passes?8:16))return draw(dt);
       parts=[];
       segment('other');
       // Keep the one-based submission number even when the result arrives
       // several callbacks later. A delayed swap can affect the next draw.
       try{return draw(dt)}finally{
        segment('');
        queries.push({parts,frame:times.length+1,early:collect?null:warmup[draws]});
        parts=null;
       }
      };
      wrapped.push(()=>{
       render=draw;collectGpu();
       for(const record of queries)for(const {query} of record.parts)gl.deleteQuery(query);
      });
     }
    }
    try{
     while(times.length<frames){
      await new Promise(requestAnimationFrame);
      if($('recovery').open||performance.now()-start>60000+frames*400)throw Error('Stopped '+JSON.stringify(APEX_DIAGNOSTICS()));
      if(lastDraw===lastTime)continue;
      recordDraw(collect?'race':'warmup');
      if(trace&&!collect)warmup[draws].interval=+(lastDraw-lastTime).toFixed(1);
      if(collect){
       times.push(lastDraw-lastTime);calls+=Graphics.stats.calls;triangles+=Graphics.stats.triangles;
       if(trace&&(level!==Graphics.level()||ratio!==renderer.getPixelRatio())){
        level=Graphics.level();ratio=renderer.getPixelRatio();
        changes.push([times.length,level,+ratio.toFixed(3),renderer.shadowMap.enabled]);
       }
       if(trace&&lastDraw-lastTime>=100&&stalls.length<50)stalls.push([times.length,Math.round(lastDraw-lastTime)]);
       if(trace&&(times.length%120===0||times.length===frames)){
        const recent=times.slice(Math.floor((times.length-1)/120)*120),n=recent.length;
        windows.push({frame:times.length,elapsed:Math.round(lastDraw-windowStart),physics:Math.round((raceT-windowPhysics)*1000),
         cpu:+(windowCpu/n).toFixed(2),worst:Math.round(Math.max(...recent)),target:Graphics.stats.target,
         level:Graphics.level(),ratio:+renderer.getPixelRatio().toFixed(2),heapMB:Math.round(performance.memory?.usedJSHeapSize/1048576),
         programs:renderer.info.programs.length,...renderer.info.memory});
        windowStart=lastDraw;windowPhysics=raceT;windowCpu=0;
       }
      }
      lastTime=lastDraw;
      if(++draws===30){
       collect=true;windowStart=lastDraw;windowPhysics=raceT;
       if(promote){
        if(quality!=='Auto'||Graphics.level()!==0||renderer.shadowMap.enabled)throw Error('Expected Auto with shadows off');
        Graphics.begin();
        // A slow warm-up may first need up to four 0.1 scale recoveries.
        // Each recovery and the actual upgrade require five good windows.
        preparation.simulatedFrames=0;
        while(preparation.simulatedFrames<3900&&Graphics.level()===0){
         Graphics.sample(1000/60,10);preparation.simulatedFrames++;
        }
        if(Graphics.level()!==1)throw Error('Failed to trigger shadow upgrade');
       }
      }
     }
    }finally{playerInput=player;for(const undo of wrapped.reverse())undo()}
    const diagnostics=APEX_DIAGNOSTICS();
    if(phases.warmup?.draws!==30||phases.race?.draws!==frames||
       Math.abs(discarded-diagnostics.localTiming.discardedMs)>.001)throw Error('Missing frame samples');
    for(const phase of Object.values(phases)){
     phase.maxMs=+phase.maxMs.toFixed(1);phase.discardedMs=+phase.discardedMs.toFixed(2);
    }
    if(audio&&(!mix||muted||AC.state!=='running'||!(AC.currentTime>audioStart)))throw Error('Audio mixer stopped');
    if(before!==diagnostics.timing.steps||diagnostics.lastFault||!MIR.on||!cars.every(c=>Number.isFinite(c.x+c.z+c.spd)))
     throw Error('Unexpected state '+JSON.stringify(diagnostics.lastFault));
    times.sort((a,b)=>a-b);
    const pct=q=>+times[Math.ceil(q*frames)-1].toFixed(1);
    function summary(samples){
     if(!samples.length)return null;
     samples.sort((a,b)=>a-b);
     const at=q=>+samples[Math.ceil(q*samples.length)-1].toFixed(3);
     return {frames:samples.length,p50:at(.5),p95:at(.95),p99:at(.99),max:at(1)};
    }
    const gpuMs=summary(gpu);
    const passGpuMs=passes?Object.fromEntries(Object.entries(byPass).map(([name,a])=>[name,summary(a)])):undefined;
    for(const entry of Object.values(totals)){
     entry.ms=+(entry.ms/frames).toFixed(2);entry.calls=+(entry.calls/frames).toFixed(1);
    }
    return {loadMs,preparation,cars:cars.length,fps:+(1000*frames/times.reduce((a,b)=>a+b,0)).toFixed(1),
     p50:pct(.5),p95:pct(.95),p99:pct(.99),max:pct(1),calls:Math.round(calls/frames),
     triangles:Math.round(triangles/frames),level:Graphics.level(),ratio:renderer.getPixelRatio(),target:Graphics.stats.target,
     shadows:renderer.shadowMap.enabled,...renderer.info.memory,heap:performance.memory?.usedJSHeapSize,
     drivers:cars.filter(c=>c.isP).map(c=>({lap:c.maxLaps,percent:lapPercent(c),speed:Math.round(c.spd*3.6)})),
     raceSeconds:+raceT.toFixed(2),audioSeconds:audio?+(AC.currentTime-audioStart).toFixed(2):0,
     localTiming:diagnostics.localTiming,phases,passCpuAndCalls:totals,windows,gpuMs,passGpuMs,slowPasses,programs,changes,stalls,uploads,
     gpuStalls,slowDraws,warmup,canvasUploads:trace?{count:canvasCount,totalMs:+canvasTotal.toFixed(1)}:undefined};
   },run);
   console.log(JSON.stringify({...run,...result}));
   if(promote){
    assert(result.changes.some(([,q,,shadows])=>q===1&&shadows),'shadows enabled');
    assert.deepEqual(result.programs.filter(p=>p.car||p.owner==='track'||p.material==='MeshDepthMaterial'),[],'new vehicle, track or shadow shader during upgrade');
   }
   assert.deepEqual(errors,[]);
   if(process.env.REVIEW)await page.screenshot({path:path.join(process.env.REVIEW,[track,condition,mode,quality].join('-')+'.jpg')});
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
