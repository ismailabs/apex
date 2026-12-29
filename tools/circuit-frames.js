// Run with NODE_PATH pointing to playwright-core and APEX_BROWSER set.
// Use a clean browser and the HTTP server on port 8000.
// Set APEX_SOURCE to a previous checkout for a matched vehicle comparison.
'use strict';
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.APEX_BROWSER,headless:true});
  try{
    const p=await browser.newPage({viewport:{width:1280,height:720}});
    if(process.env.APEX_SOURCE){
      const path=require('node:path');
      // Only substitute the vehicle update's files. The circuits, renderer,
      // browser settings and timing loop are identical in both measurements.
      await p.route(/^http:\/\/127\.0\.0\.1:8000\/(index\.html|vehicles\.js|dynamics\.js|garage\.(css|js)|lobby-ui\.js)?(\?.*)?$/,r=>{
        const name=new URL(r.request().url()).pathname.slice(1)||'index.html';
        return r.fulfill({path:path.join(process.env.APEX_SOURCE,name)});
      });
    }
    const errors=[];
    p.on('requestfailed',req=>console.warn(req.url(),req.failure()?.errorText));
    if(process.env.APEX_LOCAL_THREE){
      await p.route('**/three.min.js',r=>r.fulfill({path:require.resolve('three'),contentType:'application/javascript'}));
    }
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(process.env.APEX_URL||'http://127.0.0.1:8000/',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>typeof S!=='undefined'&&!Loading.active,null,{timeout:60000});
    const ids=await p.evaluate(()=>{
      const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
      Graphics.prefs.quality='Medium';Graphics.save('quality');
      return {gpu:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),maps:APEX_MAPS.LIST.map(d=>d.id)};
    });
    console.log(ids.gpu);
    const selected=process.argv.slice(2);
    const maps=[...ids.maps.entries()].filter(([,id])=>!selected.length||selected.includes(id));
    assert(maps.length>0,'no matching circuits');
    for(const [idx,id] of maps)for(const split of [false,true]){
      const row=await p.evaluate(async([idx,split])=>{
        if(S!=='menu')quitToHome();
        setMode(split);pickMap(idx);$('opponents').value=split?'ai':'solo';
        init();S='race';K.KeyW=K.ArrowUp=1;
        MIR.single=MIR.p1=MIR.p2=true;
        setCamFor(0,CAM_COCKPIT);if(split)setCamFor(1,CAM_COCKPIT);
        const wait=()=>new Promise(r=>requestAnimationFrame(r));
        await wait();
        const start=lastDraw,ms=[];let prev=start;
        do{
          await wait();
          if(lastDraw===prev)continue;
          if(prev-start>1500)ms.push(lastDraw-prev);
          prev=lastDraw;
        }while((lastDraw-start<4800||ms.length<48)&&lastDraw-start<20000);
        ms.sort((a,b)=>a-b);
        const pct=f=>+ms[Math.ceil(ms.length*f)-1].toFixed(1);
        const out={id:activeMap.id,split:splitRace,n:ms.length,fps:+(1000*ms.length/ms.reduce((a,b)=>a+b)).toFixed(1),
          p50:pct(.5),p95:pct(.95),p99:pct(.99),mirrors:MIR.on,shadows:renderer.shadowMap.enabled,
          cars:cars.length,speed:pl.spd,draws:Graphics.stats.calls,tris:Graphics.stats.triangles,
          geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures};
        setCamFor(0,CAM_CHASE);if(split)setCamFor(1,CAM_CHASE);
        await wait();await wait();
        if(!Number.isFinite(camera.position.y)||MIR.on)throw Error('camera swap');
        return out;
      },[idx,split]);
      console.log(JSON.stringify(row));
      assert(row.id===id&&row.split===split&&row.n>=30&&row.speed>0&&row.mirrors&&row.shadows);
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
