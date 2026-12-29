'use strict';
// Compare the same stopped race from both cockpits. Only switch how the
// original terrain triangles, contact planes and landmarks are submitted.
// APEX_SCENERY=1 instead compares per-cell submissions with the view cache.
// APEX_MATERIALS=1 compares independent and shared baked vehicle finishes.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.APEX_BROWSER});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  // Keep the procedural rain field reproducible across comparisons.
  await page.addInitScript(()=>{
   let seed=419;
   Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
  await page.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.pathname.endsWith('/three.min.js'))return r.fulfill({path:require.resolve('three'),contentType:'application/javascript'});
   if(u.hostname!=='127.0.0.1'||u.pathname==='/lobby-ui.js')return r.fulfill({body:'',contentType:'application/javascript'});
   return r.continue();
  });
  await page.goto('http://127.0.0.1:8000/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.APEX_MULTIPLAYER&&!Loading.active);
  const materials=process.env.APEX_MATERIALS==='1',scenery=!materials&&process.env.APEX_SCENERY==='1';
  const defaults=scenery||materials?await page.evaluate(()=>APEX_MAPS.LIST.map(m=>m.id).join(',')):'sepang,monaco,spa,silverstone';
  for(const track of (process.env.APEX_TRACKS||defaults).split(',')){
   const result=await page.evaluate(async({track,frames,scenery,materials,quality})=>{
    const paired=scenery||materials;
    if(S!=='menu')quitToHome();
    const gl=renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    Graphics.prefs.quality=quality;Graphics.save('quality');
    setMode(true);pickMap(APEX_MAPS.LIST.findIndex(m=>m.id===track));pick(18);pickP2(19);
    $('condition').value='nightRain';$('splitRivals').value='ai';$('splitRivals').onchange();
    MIR.p1=MIR.p2=true;setCamFor(0,CAM_COCKPIT);setCamFor(1,CAM_COCKPIT);
    const singles=[],merged=[],combine=Graphics.batchLandmarks;
    if(!paired)Graphics.batchLandmarks=landmarks=>{
     const inputs=landmarks.groups.flatMap(root=>root.children.map(mesh=>({root,mesh})));
     combine(landmarks);
     for(const {root,mesh} of inputs)if(!mesh.parent){
      singles.push(mesh);root.add(mesh);mesh.visible=false;
     }
     for(const mesh of mapGroup.children)if(mesh.name==='Monaco masonry')merged.push(mesh);
    };
    try{await loadRace()}finally{Graphics.batchLandmarks=combine}
    paused=true;S='race';
    if(!paired&&track==='monaco'){
     const size=meshes=>meshes.reduce((sum,m)=>sum+(m.geometry.index||m.geometry.attributes.position).count,0);
     if(!merged.length||merged.length>=singles.length||size(merged)!==size(singles))throw Error('Landmark geometry changed');
    }
    let tiles,base;
    if(!paired){
     tiles=mapGroup.getObjectByName('Terrain');
     const first=tiles.children[0],original=disposeList.find(g=>g.attributes?.position===first.geometry.attributes.position);
     base=new THREE.Mesh(original,first.material);base.receiveShadow=true;
     mapGroup.add(base);base.updateMatrixWorld(true);
     const src=original.index.array,seen=new Map();
     for(let i=0;i<src.length;i+=6)seen.set(src[i],i);
     for(const t of tiles.children){
      const geo=t.geometry;
      if(geo.attributes.normal!==original.attributes.normal||geo.attributes.uv!==original.attributes.uv)throw Error('Changed attributes');
      const indices=geo.index.array,v=new THREE.Vector3();
      for(let i=0;i<indices.length;i+=6){
       const base=seen.get(indices[i]);
       if(base===undefined)throw Error('Duplicate or unknown cell');
       for(let j=0;j<6;j++){
        if(indices[i+j]!==src[base+j])throw Error('Changed triangle');
        v.fromBufferAttribute(geo.attributes.position,indices[i+j]);
        if(v.distanceTo(geo.boundingSphere.center)>geo.boundingSphere.radius+1e-4)throw Error('Invalid bounds');
       }
       seen.delete(indices[i]);
      }
     }
     if(seen.size)throw Error('Missing terrain cells');
    }
    const batch=updateGridShadows,individual=()=>{
     if(gridShadows)gridShadows.visible=false;
     for(const c of cars)c.m.contact.visible=true;
    };
    const cached=Graphics.renderScene,individualCells=cam=>renderer.render(scene,cam);
    function checkBatchRecovery(){
     const objects=mapGroup.children.filter(o=>o.isInstancedMesh);
     const state=objects.map(o=>[o.visible,o.instanceMatrix.version,o.instanceColor?.version]);
     const render=renderer.render,failure=Error('Test failed submission');
     let exercised=false;
     renderer.render=()=>{
      exercised=objects.some((o,i)=>o.visible!==state[i][0]);
      throw failure;
     };
     try{cached(camera)}catch(e){if(e!==failure)throw e}finally{renderer.render=render}
     for(const [i,o] of objects.entries()){
      if(o.visible!==state[i][0])throw Error('Scenery visibility leaked after failure');
      if(o.instanceMatrix.version!==state[i][1]||o.instanceColor?.version!==state[i][2])
       throw Error('Stationary camera uploaded unchanged instances');
     }
     return exercised;
    }
    const parts=materials?cars.flatMap(c=>[c.m.midCar,c.m.distant.children[0]]):[];
    const finish=parts[0]?.material,copies=parts.map(m=>m.material.clone());
    if(materials&&(parts.length!==64||parts.some(m=>m.material!==finish)))throw Error('Unshared grid finish');
    let bothMirrors=false;
    function draw(mode){
     if(paired){
      if(materials){
       for(let i=0;i<parts.length;i++)parts[i].material=mode?finish:copies[i];
      }else Graphics.renderScene=typeof mode==='function'?mode:mode?cached:individualCells;
      MIR.last.c=0;MIR.last.c1=bothMirrors?0:performance.now();
      renderer.info.reset();render(0);
      return;
     }
     for(const mesh of singles)mesh.visible=mode<4;
     for(const mesh of merged)mesh.visible=mode===4;
     if(mode===4)mode=3;
     tiles.visible=!!(mode&1);base.visible=!tiles.visible;
     updateGridShadows=(mode&2)?batch:individual;
     MIR.last.c=0;MIR.last.c1=performance.now();
     renderer.info.reset();render(0);
    }
    function pixels(mode){
     draw(mode);
     const rgba=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
     gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
     return rgba;
    }
    function compare(ref,rgba){
     let changed=0,worst=0,different=0;
     for(let i=0;i<ref.length;i+=4){
      const diff=Math.max(Math.abs(rgba[i]-ref[i]),Math.abs(rgba[i+1]-ref[i+1]),Math.abs(rgba[i+2]-ref[i+2]));
      if(diff>3)changed++;
      if(diff)different++;
      worst=Math.max(worst,diff);
     }
     return {changed,worst,different};
    }
    function checkVehicleViews(){
     // A car is distant for player one but directly in front of player two.
     // Change steering and pose after warming, so an old matrix is observable.
     const rival=cars.find(c=>!c.isP),i=Math.floor(P.length/3),j=rival.idx;
     Object.assign(pl,{idx:i,x:P[i][0],z:P[i][1],a:T[i]});
     Object.assign(pl2,{idx:j,x:rival.x-4*Math.cos(T[j]),z:rival.z-4*Math.sin(T[j]),a:T[j]});
     syncModel(pl);syncModel(pl2);camStates[0].snap=camStates[1].snap=true;
     draw(4);draw(4);
     rival.steerAngle=.21;rival.a+=.14;rival.roll=.04;syncModel(rival);
     const fast=updateRaceRoot,full=root=>root.updateMatrixWorld();
     const close=pixels(4),m=rival.m;
     if(m.levels[0]!==0||m.levels[1]<2)throw Error('Expected different detail for each driver');
     const before=m.wheels.map(o=>o.matrixWorld.clone());
     let comparison;
     try{
      updateRaceRoot=full;
      comparison=compare(close,pixels(4));
      if(m.wheels.some((o,k)=>!o.matrixWorld.equals(before[k])))throw Error('Stale wheel in second view');
     }finally{updateRaceRoot=fast}
     // Time only the primary grid update, separate from the complete frames above.
     const roots=cars.map(c=>c.m.group);
     const times=[[],[]];
     for(let k=0;k<24;k++){
      const side=(k>>1^k)&1,update=side?fast:full;
      const start=performance.now();
      for(let n=0;n<20;n++)for(const root of roots)update(root);
      times[side].push((performance.now()-start)/20);
     }
     const ms=times.map(a=>+a.sort((x,y)=>x-y)[5].toFixed(3));
     return {...comparison,ms};
    }
    const modes=paired?2:merged.length?5:4;
    const timings=Array.from({length:modes},()=>({cpu:[],gpu:[]})),pending=[];
    const flush=()=>{
     if(!pending.length)return;
     const disjoint=gl.getParameter(ext.GPU_DISJOINT_EXT);
     while(pending.length){
      const {query,mode}=pending[0];
      if(!disjoint&&!gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE))break;
      if(!disjoint)timings[mode].gpu.push(gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6);
      gl.deleteQuery(query);pending.shift();
     }
    };
    try{
     draw(3);draw(0);draw(3);
     const recovered=scenery&&checkBatchRecovery();
     const ref=pixels(0);
     for(let mode=0;mode<modes;mode++){
      // Count material switches outside the timed loop.
      const submit=renderer.renderBufferDirect;
      let last,changes=0;
      if(materials)renderer.renderBufferDirect=function(...args){
       if(args[3]!==last){last=args[3];changes++}
       return submit.apply(this,args);
      };
      try{
       Object.assign(timings[mode],compare(ref,pixels(mode)),{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles});
       if(materials)timings[mode].changes=changes;
      }finally{renderer.renderBufferDirect=submit}
     }
     for(let i=0;i<frames*modes;i++){
      await new Promise(requestAnimationFrame);
      flush();
      const k=i%(2*modes),mode=k<modes?k:2*modes-1-k,query=ext&&gl.createQuery();
      if(query)gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
      const t=performance.now();draw(mode);timings[mode].cpu.push(performance.now()-t);
      if(query){gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push({mode,query})}
     }
     for(let i=0;pending.length&&i<10;i++){await new Promise(requestAnimationFrame);flush()}
     for(const {query} of pending)gl.deleteQuery(query);
     for(const t of timings)for(const key of ['gpu','cpu']){
      const a=t[key].sort((x,y)=>x-y);
      t[key]=a.length?[.5,.95].map(q=>+a[Math.ceil(q*a.length)-1].toFixed(2)):null;
     }
     // Opposite headings, both nearby and half a lap apart.
     clock=10;
     const views=[];
     function instanceWrites(){
      let writes=0;
      for(const mesh of mapGroup.children)if(mesh.isInstancedMesh){
       writes+=mesh.instanceMatrix.version+(mesh.instanceColor?.version||0);
      }
      return writes;
     }
     bothMirrors=paired;
     if(paired||merged.length)for(let k=0;k<12;k++){
      for(const c of [pl,pl2]){
       const slot=c===pl?0:1,offset=paired&&k%2?Math.floor(P.length/2):5;
       const i=(Math.round(P.length*(k+.5)/12)+slot*offset)%P.length;
       Object.assign(c,{idx:i,x:P[i][0],z:P[i][1],a:T[i]+slot*Math.PI});
       syncModel(c);camStates[slot].snap=true;
      }
      if(paired){
       draw(0);draw(1);
       const first=pixels(0),n=renderer.info.render.triangles;
       const second=pixels(1),view=compare(first,second);
       views.push(view);
       if(renderer.info.render.triangles!==n)throw Error('Triangle count changed at '+track+' '+k);
       if(materials)continue;
       // The two mirrors share a camera object, but face different scenery.
       // Redrawing all four fixed views should reuse every instance buffer.
       const before=instanceWrites();
       if(view.worst){
        const repeat=pixels(1),control=pixels(0);
        view.control=compare(first,control);
        view.repeat=compare(second,repeat);
        view.pair=compare(control,repeat);
        const at=first.findIndex((v,i)=>i%4!==3&&v!==second[i]);
        view.pixel=[Math.floor(at/4)%gl.drawingBufferWidth,Math.floor(at/4/gl.drawingBufferWidth),first[at],second[at]];
        view.isolated=[0,1,2,3].map(id=>compare(first,pixels((cam,slot=0)=>
         slot===id?cached(cam,slot):individualCells(cam))));
       }else draw(1);
       view.uploads=instanceWrites()-before;
      }else{
       draw(4);draw(3);views.push(compare(pixels(3),pixels(4)));
      }
     }
     if(paired)return {track,quality,recovered,glError:gl.getError(),timings,views};
     const rigs=checkVehicleViews();
     return {track,tiles:tiles.children.length,landmarks:[singles.length,merged.length],glError:gl.getError(),timings,views,rigs};
    }finally{
     Graphics.renderScene=cached;
     for(const part of parts)part.material=finish;
     for(const m of copies)m.dispose();
     if(tiles){updateGridShadows=batch;tiles.visible=true;mapGroup.remove(base)}
     for(const mesh of singles){
      mesh.parent.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();
     }
     for(const mesh of merged)mesh.visible=true;
     paused=false;quitToHome();
    }
   },{track,frames:Number(process.env.APEX_FRAMES||40),scenery,materials,quality:process.env.APEX_QUALITY||'Medium'});
   console.log(JSON.stringify(result));
   assert.equal(result.glError,0);assert.deepEqual(errors,[]);
   for(const t of result.timings)assert(t.changed<100,'visible difference in '+track);
   if(materials){
    const [before,after]=result.timings;
    assert.equal(before.triangles,after.triangles);
    assert.equal(before.calls,after.calls);
    assert(after.changes<before.changes,'expected fewer material changes on '+track);
    // Changing the opaque sort order can break equal-depth ties differently.
    // Count all differing pixels, including single-level rounding.
    for(const v of [after,...result.views])assert(v.different<=3,'vehicle colour changed on '+track);
   }else if(scenery){
    const [before,after]=result.timings;
    assert.equal(before.triangles,after.triangles);
    assert(after.calls<=before.calls);
    if(track==='monaco'||track==='classic')assert(result.recovered,'failed render with active cell groups');
    assert.equal(after.worst,0,'starting scenery in '+track);
    for(const v of result.views){
     assert.equal(v.worst,0,'different scenery in '+track);
     assert.equal(v.uploads,0,'stationary scenery reuploaded in '+track);
    }
   }else{
    for(const v of result.views)assert(v.changed<100,'landmark difference in '+track);
    assert.equal(result.rigs.changed,0,'different car positions in '+track);
   }
  }
 // Exercise both sign bits, a partial last group and unchanged shadow casters.
 if(scenery)await page.evaluate(()=>{
  const material=new THREE.MeshLambertMaterial();
  const cells=Array.from({length:67},(_,i)=>({x:i-33,y:0,z:-10,c:i+1}));
  Graphics.batches(new THREE.BoxGeometry(),material,cells,true,1,true);
  const parts=mapGroup.children.filter(o=>o.material===material);
  const cam=new THREE.OrthographicCamera(-36,36,2,-2,.1,20);
  const {shadowMap,render}=renderer,{enabled,autoUpdate,needsUpdate}=shadowMap;
  let visible;
  renderer.render=()=>{visible=mapGroup.children.filter(o=>o.material===material&&o.visible)};
  function check(indices,counts){
   parts.forEach((o,i)=>{o.visible=indices.includes(i)});
   Graphics.renderScene(cam);
   if(visible.map(o=>o.count).join()!==counts.join())throw Error('Unexpected instance group sizes');
   const found=[];
   for(const mesh of visible)for(let i=0;i<mesh.count;i++){
    const index=mesh.instanceMatrix.array[16*i+12]+33;
    if(Math.round(mesh.instanceColor.getZ(i)*255)!==index+1)throw Error('Wrong scenery tint');
    found.push(index);
   }
   if(found.sort((a,b)=>a-b).join()!==indices.join())throw Error('Lost or duplicated scenery');
   if(parts.some((o,i)=>o.visible!==indices.includes(i)))throw Error('Lost cell visibility');
  }
  try{
   shadowMap.enabled=shadowMap.autoUpdate=true;
   const all=cells.map((_,i)=>i);
   check(all,all.map(()=>1));
   shadowMap.autoUpdate=false;
   shadowMap.needsUpdate=true;
   check(all,all.map(()=>1));
   shadowMap.needsUpdate=false;
   check(all,[32,32,3]);
   check([0,31,32,63,64,66],[2,2,2]);
   check([31,63,66],[1,1,1]);
   check([],[]);
  }finally{
   renderer.render=render;
   Object.assign(shadowMap,{enabled,autoUpdate,needsUpdate});
   Graphics.dispose(mapGroup,disposeList);
  }
 });
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
