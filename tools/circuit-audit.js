'use strict';
// APEX_URL can point at an untouched copy of the working tree. Save output outside the repo.
// node tools/circuit-audit.js views|matrix|profile|endurance [circuit ids...]
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const [job,...filter]=process.argv.slice(2),env=process.env;
const out=path.resolve(env.REVIEW||path.join(require('node:os').tmpdir(),'apex-audit'));
const modes=(env.MODES||'Performance,Adaptive,Cinematic').split(',');
const skies=(env.SKIES||'sunny,sunrise,sunset,rain,night,nightRain').split(',');
const url=env.APEX_URL||'http://127.0.0.1:8000/';
const log=r=>console.log(JSON.stringify(r));
async function sample({id,mode,sky,kind,seconds,capture,loader,variant='default',review}){
  if(S!=='menu')quitToHome();
  const start=performance.now(),split=kind==='split';
  if(mode!=='Original'){
    CircuitFX.set('reset');CircuitFX.set('mode',mode);
  }
  if(mode!=='Original'&&window.auditShadow)CircuitFX.set('shadow',window.auditShadow);
  if(mode!=='Original'){
    if(variant==='noShadow')CircuitFX.set('shadow','Off');
    if(variant==='noReflection')CircuitFX.set('reflection','Off');
    if(variant==='rays')CircuitFX.set('rays','On');
    if(variant==='noBlur')CircuitFX.set('blur',0);
    if(variant==='noPost')for(const name of ['blur','bloom','ao','aa','shafts'])CircuitFX.set(name,name==='blur'?0:'Off');
  }
  setMode(split);pickMap(APEX_MAPS.LIST.findIndex(m=>m.id===id));
  $('condition').value=sky;$('opponents').value=kind==='solo'?'solo':'ai';
  $('splitRivals').value='ai';$('splitRivals').onchange();
  $('lapCount').value='3';pick(CARS.findIndex(c=>c.id==='evija'));
  if(split)pickP2(CARS.findIndex(c=>c.id==='neverar'));
  const saved=playerInput,random=Math.random;
  let seed=312;
  Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const frame=()=>new Promise(r=>requestAnimationFrame(r));
  const shots=[],effective={},times=[],early=[],cpu=[],stalls=[];
  const pct=(arr,p)=>arr.length?+arr[Math.ceil(arr.length*p)-1].toFixed(2):null;
  const summary=a=>{
    a.sort((x,y)=>x-y);
    return {n:a.length,fps:+(1000*a.length/a.reduce((a,b)=>a+b,0)).toFixed(1),
      p50:pct(a,.5),p95:pct(a,.95),p99:pct(a,.99),max:pct(a,1)};
  };
  const draw=render,gpu=[],gl=renderer.getContext();
  const timer=seconds&&gl.getExtension('EXT_disjoint_timer_query_webgl2');
  let query=null,tick=0,liveFrames=0;
  let cornerMs=0;
  try{
    if(loader){
      startRace();
      while(Loading.active||S==='menu'){
        await frame();
        if(performance.now()-start>120000)throw Error('load watchdog '+id);
      }
    }else init();
    S='race';MIR.single=MIR.p1=MIR.p2=variant!=='noMirror';
    const corner=Array.from(CURV).findIndex((k,i)=>i*SEG>100&&Math.abs(k)>.004);
    playerInput=n=>ai(n?pl2:pl,STEP);
    setCamFor(0,CAM_COCKPIT);if(split)setCamFor(1,CAM_COCKPIT);
    const loaded=performance.now()-start;
    render=dt=>{
      if(timer&&query&&gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE)){
        if(!gl.getParameter(timer.GPU_DISJOINT_EXT))gpu.push(gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6);
        gl.deleteQuery(query);query=null;
      }
      const probe=timer&&!query&&++tick%30===0;
      if(probe){query=gl.createQuery();gl.beginQuery(timer.TIME_ELAPSED_EXT,query)}
      const a=performance.now();
      try{draw(dt);cpu.push(performance.now()-a)}
      finally{if(probe)gl.endQuery(timer.TIME_ELAPSED_EXT)}
    };
    const entry=lastDraw;
    do{await frame()}while(lastDraw===entry);
    const first=performance.now()-start;
    let prev=lastDraw,began=prev,peak=0,frames=0,timed=0,post=0;
    do{
      await frame();
      if(performance.now()-start-loaded>seconds*1000+45000)throw Error('frame watchdog '+id);
      if(lastDraw===prev)continue;
      const ms=lastDraw-prev,t=prev-began,st=Graphics.stats;
      if(ms>100)stalls.push([Math.round(t),Math.round(ms),pl.idx]);
      if(t<5000&&seconds>5)early.push(ms);
      else {times.push(ms);timed+=ms}
      if(!cornerMs&&corner>=0&&pl.idx>=corner&&pl.idx<N/2)cornerMs=Math.round(t);
      if(st.rayBoxes)liveFrames++;
      post=Math.max(post,st.postBytes||0);
      peak=Math.max(peak,pl.spd);
      const key=[Graphics.level(),cv.width,cv.height,st.target,st.pressure,st.protection||0].join('/');
      effective[key]=(effective[key]||0)+ms;
      frames++;prev=lastDraw;
      if(!seconds&&frames===2)setCamFor(0,CAM_CHASE);
    }while(seconds?timed<seconds*1000:frames<5);
    const count=cars.length,s=Graphics.stats,info=renderer.info;
    for(const k in effective)effective[k]=Math.round(effective[k]);
    const result={id,sky:weather.id,mode,kind,count,loader,variant,cornerMs,liveFrames,gpu95:summary(gpu).p95,gpuSamples:gpu.length,loaded:Math.round(loaded),first:Math.round(first),
      post,...summary(times),start:summary(early),cpuRender95:summary(cpu).p95,effective,stalls,peak:Math.round(peak*3.6),
      calls:s.calls,tris:s.triangles,programs:info.programs.length,...info.memory,mirrors:MIR.on,shadow:renderer.shadowMap.enabled};
    if(activeMap.id!==id||weather.id!==sky||split!==splitRace||count!==(kind==='solo'?1:32)||!Number.isFinite(pl.x)||S!=='race')throw Error(JSON.stringify(result));
    if(seconds>5&&(MIR.on!==(variant!=='noMirror')||window.auditShadow&&mode!=='Original'&&renderer.shadowMap.enabled!==(variant!=='noShadow')))throw Error('Missing mirrors or shadows '+JSON.stringify(result));
    if(mode!=='Original'&&(!CircuitFX.active||CircuitRender.reason()||CircuitFX.prefs.mode!==mode))throw Error('wrong mode');
    if(capture){
      const fast=Array.from(CURV).findIndex((k,i)=>i*SEG>LEN*.33&&Math.abs(k)<.0005);
      for(const [tag,idx] of [['start',gridIdx(PLAYER_SLOT)],['brake',Math.max(0,corner-15)],['fast',fast>0?fast:Math.floor(N/2)]]){
        pl.idx=idx;pl.lineSide=null;respawn(pl);syncModel(pl,1/60);
        for(const view of [CAM_CHASE,CAM_COCKPIT]){
          setCamFor(0,view);camStates[0].snap=true;render(1/60);render(1/60);
          shots.push([tag+'-'+view,cv.toDataURL('image/jpeg',.9).split(',')[1]]);
        }
      }
    }
    if(review){
      // Same position, heading and shutter interval in both cameras. Advance
      // through each station before taking the last frame to exercise blur.
      const marks={
        classic:[-80,12,350,950],sepang:[-165,40,215,440],monaco:[1508,1600,2050,2135],
        spa:[735,870,1040,1210],silverstone:[-185,-30,71,165],
        nurburgring24h:[16220,16320,16410,LEN-220],suzuka:[2490,2540,4900,4970],
        singapore:[-60,2855,2950,3320],shanghai:[-275,-50,185,420],
        bahrain:[-52,118,326,490],cota:[720,940,4360,4540],interlagos:[20,220,355,565]
      };
      const sheet=document.createElement('canvas'),g=sheet.getContext('2d');
      sheet.width=1440;sheet.height=404;
      for(const [j,m] of marks[id].entries())for(const [row,view] of [CAM_CHASE,CAM_COCKPIT].entries()){
        const i=pl.idx=station(m);
        respawn(pl);pl.spd=pl.vf=60;
        pl.vx=Math.cos(T[i])*pl.spd;pl.vz=Math.sin(T[i])*pl.spd;
        setCamFor(0,view);
        for(let k=-4;k<=0;k++){
          pl.x=P[i][0]+k*Math.cos(T[i]);pl.z=P[i][1]+k*Math.sin(T[i]);
          syncModel(pl,1/60);updateHUD();render(1/60);
        }
        if(!Number.isFinite(camera.position.x)||!Number.isFinite(camera.position.y)||!Graphics.stats.blur)
          throw Error('camera or speed pass '+id+' '+m);
        g.drawImage(cv,j*360,row*202,360,202);
        g.fillStyle='#091421';g.fillRect(j*360,row*202,72,16);
        g.fillStyle='#fff';g.font='12px monospace';g.fillText(Math.round(m)+' m',j*360+5,row*202+12);
      }
      shots.push(['review',sheet.toDataURL('image/jpeg',.94).split(',')[1]]);
    }
    const err=renderer.getContext().getError();
    if(err||renderer.getContext().isContextLost())throw Error('GL error '+err);
    return {result,shots};
  }finally{if(query)gl.deleteQuery(query);Math.random=random;playerInput=saved;render=draw;quitToHome()}
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({executablePath:env.APEX_BROWSER,headless:true});
  try{
    const page=await browser.newPage({viewport:{width:+env.AUDIT_WIDTH||1366,height:+env.AUDIT_HEIGHT||768},serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.stack));
    page.on('console',m=>{if(/WebGLProgram|GL_INVALID|NaN|CONTEXT_LOST|skipped:/.test(m.text()))errors.push(m.text().slice(0,2000))});
    if(env.APEX_LOCAL_THREE)await page.route('**/three.min.js',r=>r.fulfill({path:require.resolve('three'),contentType:'application/javascript'}));
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>typeof Garage!=='undefined'&&!Loading.active,null,{timeout:90000});
    const meta=await page.evaluate(async()=>{
      const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
      const arr=[];
      for(let i=0;i<32;i++)arr.push(await new Promise(r=>requestAnimationFrame(r)));
      return {timers:!!gl.getExtension('EXT_disjoint_timer_query_webgl2'),gpu:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,
        cadence:Math.round(31000/(arr.at(-1)-arr[0])),maps:APEX_MAPS.LIST.map(m=>m.id)};
    });
    log({...meta,browser:browser.version(),url,job});
    if(env.AUDIT_SHADOW)await page.evaluate(v=>window.auditShadow=v,env.AUDIT_SHADOW);
    const ids=filter.length?filter:meta.maps;
    assert(ids.length&&ids.every(id=>meta.maps.includes(id)));
    async function run(id,mode,sky,kind='solo',seconds=0,capture=false,variant='default'){
      const {result,shots}=await page.evaluate(sample,{id,mode,sky,kind,seconds,capture,variant,review:job==='matrix'&&!!env.AUDIT_REVIEW,loader:!!env.AUDIT_LOADER});
      log(result);
      assert.deepEqual(errors,[]);
      for(const [tag,data] of shots)fs.writeFileSync(path.join(out,[id,sky,mode,tag].join('-')+'.jpg'),Buffer.from(data,'base64'));
    }
    if(job==='views'||job==='matrix'){
      for(const id of ids)for(const sky of job==='views'&&!env.SKIES?[id==='singapore'?'nightRain':'sunny']:skies)
        for(const mode of modes)await run(id,mode,sky,'solo',0,!env.REVIEW_ONLY&&(job==='views'||mode==='Adaptive'));
    }else if(job==='profile'){
      for(let i=0;i<+(env.REPEAT||1);i++)for(const id of ids)for(const mode of modes)
        for(const kind of (env.KINDS||'solo,grid,split').split(','))
          for(const variant of (env.VARIANTS||'default').split(','))await run(id,mode,env.SKIES|| (id==='classic'?'sunny':'nightRain'),kind,+(env.SECONDS_PER_RUN||60),false,variant);
    }else if(job==='endurance'){
      for(let i=0;i<24;i++)await run(ids[i%ids.length],'Adaptive',i%2?'sunny':'nightRain',i%3===1?'grid':'split',50);
    }else throw Error('Unknown audit '+job);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
