// Three r128. Budget all passes together, separately from the 120 Hz simulation.
const Graphics=(()=>{
  const presets=['Low','Medium','High','Epic','Ultra'];
  const defaults={quality:'Auto',mapView:'circuit',fps:false};
  const prefs={...defaults};
  try {
    const saved=JSON.parse(localStorage.getItem('apexSettings2')||'{}');
    for(const [k,v] of Object.entries(defaults))if(typeof saved[k]===typeof v)prefs[k]=saved[k];
  }catch{}
  if(!['Auto',...presets].includes(prefs.quality))prefs.quality='Auto';
  if(prefs.mapView!=='follow')prefs.mapView='circuit';
  // Rewrite older settings with only the controls that still exist.
  try {
    const stored=localStorage.getItem('apexSettings2');
    if(stored&&stored!==JSON.stringify(prefs))localStorage.setItem('apexSettings2',JSON.stringify(prefs));
  }catch{}
  let auto=(navigator.hardwareConcurrency<=4||navigator.deviceMemory<=4)?0:2;
  function detect(){
    const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
    stats.renderer=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
    stats.software=/SwiftShader|llvmpipe|Software Rasterizer/i.test(stats.renderer);
    if(ext&&/Intel.*UHD|SwiftShader/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)))auto=0;
    if(typeof CircuitFX!=='undefined')CircuitFX.detect(auto);
  }
  let current=-1,frames=[],elapsed=0,good=0,bad=0,scale=1,initial=true;
  const stats={pressure:0,calls:0,triangles:0,geometries:0,textures:0,fps:0,p50:0,p75:0,p95:0,p99:0,worst:0,load:0,target:60};
  let fallbackMs=0,headroom=0,quickFrames=0;
  function fallback(duration=0){
    fallbackMs=duration;headroom=quickFrames=0;
    stats.target=duration>0?30:60;
  }
  const circuit=()=>typeof CircuitFX!=='undefined'&&CircuitFX.active;
  const level=()=>circuit()?CircuitFX.level():prefs.quality==='Auto'?auto:presets.indexOf(prefs.quality);
  const distanceTier=()=>circuit()?CircuitFX.tier('distance'):level();
  const shadowTier=()=>circuit()?
    (stats.software&&CircuitFX.prefs.shadow==='Auto'?-1:CircuitFX.tier('shadow')):level();
  function viewDistance(){
    const limit=[1200,1800,2700,3700,4800][distanceTier()];
    // Don't submit invisible track sectors beyond the opaque rain curtain.
    return weather.wet?Math.min(limit,weather.settings.far+40):limit;
  }
  let currentRange=0;
  function view(){
    const range=currentRange=viewDistance();
    const p=weather.settings;
    // Retain a 512px sun shadow even on Low for the daylight presets.
    renderer.shadowMap.enabled=shadowTier()>0||shadowTier()===0&&(!weather.night&&!weather.wet||circuit()&&CircuitFX.prefs.shadow==='Low');
    scene.fog.far=Math.min(range,p.far||range);
    scene.fog.near=p.near||range*.4;
    for(const c of [camera,camera2]){c.far=range;c.updateProjectionMatrix()}
  }
  function begin(){
    fallback();
    if(stats.pressure){current=-1;scale=1}
    stats.pressure=0;initial=true;frames.length=elapsed=good=bad=0;W=0;
  }
  let appliedShadow='';
  function apply(){
    const q=level(),shadow=Math.max(0,shadowTier());
    const key=circuit()?'c'+shadowTier()+':'+CircuitFX.prefs.shadow:'legacy';
    if(q===current&&key===appliedShadow){
      if(viewDistance()!==currentRange)view();
      return;
    }
    if(typeof Garage!=='undefined')Garage.invalidate();
    const sameShadow=circuit()&&appliedShadow===key;
    current=q;appliedShadow=key;view();
    if(sameShadow&&sun.shadow.mapSize.x===[512,512,1024,2048,4096][shadow])return;
    renderer.shadowMap.type=shadow<3?THREE.PCFShadowMap:THREE.PCFSoftShadowMap;
    sun.shadow.mapSize.setScalar(shadow===4&&stats.pressure>=2?2048:[512,512,1024,2048,4096][shadow]);
    if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}
    W=0;
  }
  function save(key){
    try{localStorage.setItem('apexSettings2',JSON.stringify(prefs))}catch{}
    if(key&&key!=='quality')return;
    fallback();
    stats.pressure=0;scale=1;good=bad=0;current=-1;
  }
  function tierRatio(tier){
    return Math.min(devicePixelRatio||1,[.82,1,1.25,1.6,2][tier])*(splitRace&&tier===0?.82:1);
  }
  function pixelRatio(){
    // The showroom caps idle redraws separately. Preserve clean edges
    // even when the driving renderer needs a smaller buffer.
    if(S==='menu')return Math.min(devicePixelRatio||1,1.5);
    if(!circuit())return tierRatio(level())*scale;
    const ratio=CircuitFX.ratio(devicePixelRatio||1,splitRace);
    return stats.software&&CircuitFX.prefs.scale==='Auto'?Math.min(.5,ratio):ratio;
  }
  function sample(ms,workMs){
    const info=renderer.info;
    stats.frameMs=ms;stats.level=level();stats.scale=scale;stats.calls=info.render.calls;stats.triangles=info.render.triangles;
    stats.geometries=info.memory.geometries;stats.textures=info.memory.textures;
    if(S==="menu"){
      fallback();
      const monitor=document.getElementById('perf');
      if(monitor&&!monitor.hidden)monitor.hidden=true;
      initial=true;elapsed=good=bad=0;frames.length=0;return}
    if(document.hidden||ms<=0||!Number.isFinite(ms))return;
    // Limit how quickly a stall can trigger adaptation. The HUD still reports real frame times.
    elapsed+=Math.min(ms,500);frames.push(ms);
    if((fallbackMs>0||circuit())&&workMs>0&&workMs<=14)quickFrames++;
    if(elapsed<(initial?1400:2400))return;
    frames.sort((a,b)=>a-b);
    stats.fps=Math.round(1000*frames.length/frames.reduce((total,time)=>total+time,0));
    const pct=q=>+frames[Math.ceil(q*frames.length)-1].toFixed(1);
    stats.p50=pct(.5);stats.p75=pct(.75);stats.p95=pct(.95);stats.p99=pct(.99);stats.worst=pct(1);
    const quick=quickFrames>=frames.length*.9;
    const duration=elapsed;
    frames.length=0;elapsed=quickFrames=0;
    const out=document.getElementById('perf');
    if(out){out.hidden=!(circuit()?CircuitFX.prefs.monitor:prefs.fps);out.textContent=stats.fps+' fps · '+presets[level()]+' · '+stats.p95+' ms p95'}
    if(circuit()){
      CircuitFX.sample(stats,quick,splitRace,duration);
      CircuitFX.sync();initial=false;
      stats.scale=pixelRatio();
      if(out)out.textContent+=' · '+CircuitFX.prefs.mode+(stats.protection?' ↓'+stats.protection:'');
      return;
    }
    if(prefs.quality==='Ultra'){
      // Change one budget at a time. Avoid reacting to an isolated long frame.
      bad=stats.fps<49&&stats.p95>21?bad+1:0;
      good=stats.fps>=58&&stats.p95<19?good+1:0;
      if(bad>=2||good>=4){
        const was=stats.pressure;
        stats.pressure=Math.max(0,Math.min(3,was+(bad>=2?1:-1)));
        if(was!==stats.pressure){current=-1;scale=1-Math.max(0,stats.pressure-1)*.1}
        good=bad=0;
      }
    }
    if(prefs.quality==='Auto'){
      // Recheck full refresh after a sustained, stable fallback. Rendering
      // can skip frames, but input, simulation and WebRTC must keep ticking.
      if(fallbackMs>0){
        fallbackMs-=2400;
        // Probe full refresh earlier when 90% of complete CPU submissions
        // fit in 14 ms and presentation is steady for two sample windows.
        // GPU-bound clients still have to pass the normal 60 Hz check.
        headroom=quick&&stats.fps>=29&&stats.p95<=34?headroom+1:0;
        if(stats.fps<27&&stats.p75>35&&scale>.68){scale=Math.max(.68,scale-.12);W=0}
        if(fallbackMs<=0||headroom>=2){fallback();initial=true}
        return;
      }
      // Reallocating the canvas and wet lens is itself expensive. One
      // unusually long frame can lower the average even with steady draws.
      bad=stats.fps<49&&stats.p75>19?bad+1:0;
      good=stats.fps>=58&&stats.p95<19?good+1:0;
      if(bad>=(initial?1:2)){
        if(auto>0){auto=initial&&stats.fps<30?0:auto-1;scale=1}
        else{
          if(scale>.68){scale=Math.max(.68,scale-.12);W=0}
          // Give the new resolution a chance before capping the first race
          // window. A very slow device still gets an immediate fallback.
          // Initial World streaming can span many frames. If the typical
          // draw still fits 30 Hz, measure the reduced resolution before
          // committing to a long cap. Keep the stall in the reported fps.
          const loadingWorld=typeof world!=='undefined'&&world&&stats.worst>100&&stats.p50<=34;
          if(stats.fps<42&&(!initial||stats.fps<28&&!loadingWorld))fallback(14400);
        }
        bad=0;
      }else if(good>=(auto>0&&scale<1?2:5)){
        if(scale<1){scale=Math.min(1,scale+.1);W=0}
        else if(auto<4){
          // A split Low to Medium jump used to more than double the pixels
          // on the very frame that enabled shadows. Increase resolution
          // in stages, retaining the new tier's lighting, geometry and LOD.
          const previous=tierRatio(auto);
          auto++;
          scale=Math.min(1,previous*1.2/tierRatio(auto));
        }
        good=0;
      }
    }
    initial=false;

  }
  // Divide repeaters into spatial cells with explicit r128 bounding spheres.
  const scenery=[],repeaters=[];
  function batches(geo,mat,list,shadow,cellSize=0,structure=false){
    const cells=new Map(),size=cellSize||300;
    for(const o of list){
      const key=cellSize||list.length>180?Math.floor(o.x/size)+','+Math.floor(o.z/size):'one';
      if(!cells.has(key))cells.set(key,[]);
      cells.get(key).push(o);
    }
    let first;
    const compatible=new Map();
    geo.computeBoundingSphere();
    for(const items of cells.values()){
      const g=cells.size===1?geo:geo.clone(),m=new THREE.InstancedMesh(g,mat,items.length);
      const bounds=new THREE.Box3(),sphere=new THREE.Sphere(),corner=new THREE.Vector3(),color=new THREE.Color();
      items.forEach((it,i)=>{
        dummy.position.set(it.x,it.y,it.z);dummy.rotation.set(0,it.r||0,0);
        dummy.scale.set(it.sx||it.s||1,it.sy||it.s||1,it.sz||it.s||1);dummy.updateMatrix();
        m.setMatrixAt(i,dummy.matrix);
        if(it.c!==undefined)m.setColorAt(i,color.set(it.c));
        sphere.copy(geo.boundingSphere).applyMatrix4(dummy.matrix);
        bounds.expandByPoint(corner.copy(sphere.center).addScalar(sphere.radius));
        bounds.expandByPoint(corner.copy(sphere.center).addScalar(-sphere.radius));
      });
      g.boundingSphere=bounds.getBoundingSphere(new THREE.Sphere());
      m.frustumCulled=true;m.castShadow=!!shadow;m.receiveShadow=structure&&!!shadow;m.matrixAutoUpdate=false;
      // Keep tall landmarks and structural meshes. Small props and crowds
      // use a tighter budget than road ribbons and barriers.
      if(!structure&&items.length>8&&geo.boundingSphere.radius<6&&items.every(o=>Math.max(o.s||1,o.sy||1)<3)){
        m.layers.set(1);
        scenery.push(m);
      }
      mapGroup.add(m);disposeList.push(g,mat,m);first=first||m;
      // Only cells from this exact source can share geometry and material.
      // Preserve the detail layer and whether the shader uses instance tint.
      if(cells.size>=3&&!mat.transparent){
        const key=m.layers.mask*2+Number(!!m.instanceColor);
        if(!compatible.has(key))compatible.set(key,[]);
        compatible.get(key).push(m);
      }
    }
    // Each bit represents one cell. Long circuits use multiple groups.
    for(const group of compatible.values()){
      for(let i=0;i+2<group.length;i+=32){
        const parts=group.slice(i,i+32);
        repeaters.push({parts,capacity:parts.reduce((n,m)=>n+m.count,0),views:[]});
      }
    }
    if(cells.size!==1)geo.dispose();
    return first||new THREE.Group();
  }
  let frustum,clip;
  const hiddenCells=[],activeBatches=[];
  function drawCells(group,mask,view){
    const {parts,capacity,views}=group,first=parts[0];
    let mesh=views[view];
    if(!mesh){
      mesh=views[view]=new THREE.InstancedMesh(first.geometry,first.material,capacity);
      mesh.layers.mask=first.layers.mask;mesh.receiveShadow=first.receiveShadow;
      mesh.visible=mesh.matrixAutoUpdate=mesh.frustumCulled=false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if(first.instanceColor)mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(capacity*3),3).setUsage(THREE.DynamicDrawUsage);
      mapGroup.add(mesh);disposeList.push(mesh);
    }
    const changed=mesh.userData.mask!==mask;
    const matrix=mesh.instanceMatrix,tint=mesh.instanceColor;
    let n=0;
    for(let i=0;i<parts.length;i++)if(mask&(1<<i)){
      const cell=parts[i];
      hiddenCells.push(cell);cell.visible=false;
      if(changed){
        matrix.array.set(cell.instanceMatrix.array,n*16);
        if(tint)tint.array.set(cell.instanceColor.array,n*3);
        n+=cell.count;
      }
    }
    if(changed){
      matrix.updateRange.count=n*16;matrix.needsUpdate=true;
      if(tint){tint.updateRange.count=n*3;tint.needsUpdate=true}
      mesh.count=n;mesh.userData.mask=mask;
    }
    activeBatches.push(mesh);mesh.visible=true;
  }
  function worldBudget(){
    const q=Math.max(0,level()-stats.pressure);
    return {q,near:[58,72,90,110,145][q],mid:[175,230,320,430,550][q],trafficNear:[80,96,110,135,155][q],trafficMid:[245,300,355,445,560][q],
      range:[570,665,760,880,1030][q],vehicles:[7,9,11,14,18][q]}
  }
  // At 512 px the tyre/body silhouette covers the same sun texels as the
  // detailed cockpit rig. Swap casters only inside r128's depth pass. The
  // main draw list, contact patches and both mirror views keep their LOD.
  const hiddenParts=[],shells=[],casts=[];
  let depthPass;
  function castShell(m){
    if(!m?.group.visible||m.distant.visible||m.midCar.visible)return;
    const shell=m.distant.children[0];
    for(const part of m.detail)if(part.visible){
      hiddenParts.push(part);part.visible=false;
    }
    shells.push(m.distant);casts.push(shell.castShadow);
    shell.castShadow=m.distant.visible=true;
  }
  function renderDepth(lights,root,cam){
    try{
      for(const car of cars)castShell(car.m);
      for(const car of onlineRemoteCars)castShell(car.model);
      depthPass.call(this,lights,root,cam);
    }finally{
      for(const part of hiddenParts)part.visible=true;
      while(shells.length){
        const group=shells.pop();group.visible=false;group.children[0].castShadow=casts.pop();
      }
      hiddenParts.length=0;
    }
  }
  function drawScene(cam){
    const shadow=renderer.shadowMap;
    if(!circuit()||!shadow.enabled||!shadow.autoUpdate||shadowTier()>1||depthPass)
      return renderer.render(scene,cam);
    depthPass=shadow.render;
    try{shadow.render=renderDepth;renderer.render(scene,cam)}
    finally{shadow.render=depthPass;depthPass=null}
  }
  function renderScene(cam,view=0){
    if(typeof world!=='undefined'&&world?.view)world.view.cull(cam,view>=2);
    if(!repeaters.length)return drawScene(cam);
    frustum??=new THREE.Frustum();clip??=new THREE.Matrix4();
    cam.updateMatrixWorld();
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    const shadow=renderer.shadowMap,casting=shadow.enabled&&(shadow.autoUpdate||shadow.needsUpdate);
    try{
      for(const group of repeaters){
        const {parts}=group,first=parts[0];
        // The sun can see casters outside the driver's frustum.
        if(!cam.layers.test(first.layers)||first.castShadow&&casting)continue;
        let mask=0;
        for(let i=0;i<parts.length;i++){
          const cell=parts[i];
          if(cell.visible&&frustum.intersectsSphere(cell.geometry.boundingSphere))mask|=1<<i;
        }
        // A single visible cell already takes just one draw.
        if(mask&(mask-1))drawCells(group,mask,view);
      }
      drawScene(cam);
    }finally{
      for(const cell of hiddenCells)cell.visible=true;
      for(const mesh of activeBatches)mesh.visible=false;
      hiddenCells.length=activeBatches.length=0;
    }
  }
  // Static Monaco masonry, domes and trim use the same opaque Lambert
  // shading. Bake their rigid transforms and tints by neighbourhood. Keep
  // windows, emissive surfaces, signs and other materials independent.
  function batchLandmarks({groups,material}){
    const cells=new Map();
    for(const root of groups){
      const key=Math.floor(root.position.x/240)+','+Math.floor(root.position.z/240);
      for(const part of root.children){
        const m=part.material;
        if(!m?.isMeshLambertMaterial||m.map||m.transparent||m.emissive.getHex()||m.side!==THREE.FrontSide||
           part.castShadow||part.receiveShadow||!part.geometry.attributes.normal)continue;
        if(!cells.has(key))cells.set(key,[]);
        cells.get(key).push(part);
      }
    }
    const v=new THREE.Vector3();
    for(const parts of cells.values()){
      if(parts.length<2)continue;
      const pos=[],normal=[],color=[],indices=[];
      for(const part of parts){
        const {attributes:a,index}=part.geometry,tint=part.material.color;
        const base=pos.length/3,n=a.position.count;
        for(let i=0;i<n;i++){
          v.fromBufferAttribute(a.position,i).applyMatrix4(part.matrixWorld);
          pos.push(v.x,v.y,v.z);
          v.fromBufferAttribute(a.normal,i).transformDirection(part.matrixWorld);
          normal.push(v.x,v.y,v.z);
          if(a.color)color.push(a.color.getX(i)*tint.r,a.color.getY(i)*tint.g,a.color.getZ(i)*tint.b);
          else color.push(tint.r,tint.g,tint.b);
        }
        if(index)for(let i=0;i<index.count;i++)indices.push(base+index.getX(i));
        else for(let i=0;i<n;i++)indices.push(base+i);
        part.parent.remove(part);
      }
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      geo.setAttribute('color',new THREE.Float32BufferAttribute(color,3));
      geo.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));
      geo.setIndex(indices);geo.computeBoundingSphere();
      const mesh=new THREE.Mesh(geo,material);
      mesh.matrixAutoUpdate=false;mesh.name='Monaco masonry';
      mapGroup.add(mesh);disposeList.push(geo);
    }
  }
  // Cull continuous meshes by spatial chunks without splitting a ribbon into
  // hundreds of draws. Update only when the car crosses a 32 m grid line.
  const surfaces=[];
  let lastCell='';
  function surface(g,limit=Infinity){
    const p=g.attributes.position,source=g.index?.array;
    const count=source?source.length:p.count;
    if(count<900)return;
    const Index=p.count>65535?Uint32Array:Uint16Array;
    const chunks=[],ib=new THREE.BufferAttribute(new Index(count),1);
    for(let start=0;start<count;start+=96){
      const end=Math.min(start+96,count);
      let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
      for(let i=start;i<end;i++){
        const v=source?source[i]:i,x=p.getX(v),z=p.getZ(v);
        l=Math.min(l,x);r=Math.max(r,x);b=Math.min(b,z);t=Math.max(t,z);
        ib.array[i]=v;
      }
      chunks.push({l,r,b,t,start,end,active:true});
    }
    ib.setUsage(THREE.DynamicDrawUsage);
    g.setIndex(ib);g.setDrawRange(0,count);
    surfaces.push({g,ib,chunks,source,limit});lastCell='';
  }
  function cull(a,b){
    // Ground strips beyond the far fog plane are fully opaque fog.
    // Skyline meshes keep their independent (longer) ranges.
    const distance=Math.min(viewDistance(),scene.fog.far+40),cell=c=>Math.floor(c.x/32)+','+Math.floor(c.z/32);
    // Preload small props only in the forward corridor. Quantize heading
    // with a wide margin so a small steering correction cannot reveal a cell.
    const sector=c=>cell(c)+':'+Math.round(c.a*4);
    const key=level()+':'+distance+':'+sector(a)+(b?'/'+sector(b):'');
    if(key===lastCell)return;
    lastCell=key;
    const detail=Math.min(distance,[350,520,820,1200,1650][distanceTier()]);
    const ahead=Math.min(distance,scene.fog.far*.92,detail*1.65);
    const forward=c=>({x:Math.cos(c.a),z:Math.sin(c.a)});
    const fa=forward(a),fb=b&&forward(b);
    for(const mesh of scenery){
      const {center,radius}=mesh.geometry.boundingSphere,reach=(detail+radius+32)**2;
      const near=(c,f)=>{
        const x=center.x-c.x,z=center.z-c.z,d=x*x+z*z;
        return d<=reach||(d<=(ahead+radius+48)**2&&x*f.x+z*f.z>.36*Math.sqrt(d));
      };
      mesh.visible=near(a,fa)||!!(b&&near(b,fb));
    }
    const range=distance+Math.max(50,distance*.12);
    const visible=(c,k,r)=>{
      const dx=Math.max(0,k.l-c.x,c.x-k.r),dz=Math.max(0,k.b-c.z,c.z-k.t);
      return dx*dx+dz*dz<r*r;
    };
    for(const {g,ib,chunks,source,limit} of surfaces){
      const radius=Math.min(range,limit);
      // Turning changes prop visibility, but usually leaves every road
      // sector in range. Only resubmit a strip when its membership changes.
      let changed=false;
      for(const k of chunks){
        const active=visible(a,k,radius)||!!(b&&visible(b,k,radius));
        if(active!==k.active){k.active=active;changed=true}
      }
      if(!changed)continue;
      let n=0;
      for(const k of chunks)if(k.active){
        for(let i=k.start;i<k.end;i++)ib.array[n++]=source?source[i]:i;
      }
      if(n){ib.updateRange.count=n;ib.needsUpdate=true}
      g.setDrawRange(0,n);
    }
  }
  function collect(root,resources,reset=false){
    if(root.background?.isTexture)resources.add(root.background);
    root.traverse(o=>{
      if(o.geometry){
        resources.add(o.geometry);
        if(reset){
          const alternate=baseGeometry.get(o.geometry)||refinedGeometry.get(o.geometry);
          if(alternate)resources.add(alternate);
        }
      }
      if(o.isInstancedMesh)resources.add(o);
      if(o.material)for(const m of [].concat(o.material)){
        if(resources.has(m)&&reset)continue;
        resources.add(m);
        for(const v of Object.values(m))if(v?.isTexture)resources.add(v);
        if(reset&&m.uniforms)for(const u of Object.values(m.uniforms))if(u.value?.isTexture)resources.add(u.value);
      }
    });
  }
  // Three r128 recreates its renderer caches on restoration. Release the old
  // listeners while their context is lost, otherwise a later track change
  // tries to delete the old buffers and VAOs in the replacement context.
  // Off-screen colour only while the shutter is open. UI, mirrors and
  // windshield beads are rendered later, in their own coordinate spaces.
  const motion=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
  let shutter,lastX,lastY,lastZ;
  function releaseBlur(){
    if(shutter){
      shutter.target.dispose();shutter.quad.geometry.dispose();shutter.quad.material.dispose();
      shutter=null
    }
    lastX=lastY=lastZ=undefined;stats.blur=0
  }
  function worldFrame(cam,car,dt,draw){
    const p=cam.position;
    const travel=lastX===undefined?0:Math.hypot(p.x-lastX,p.y-lastY,p.z-lastZ)/Math.max(.001,dt);
    lastX=p.x;lastY=p.y;lastZ=p.z;
    const rate=Math.max(0,Math.min(1,(car.spd-120/3.6)/52));
    const enabled=S==='race'&&!paused&&!motion?.matches&&rate>0&&travel<190&&dt>0;
    const boost=car.airborne?1.42:1+Math.min(.38,Math.max(0,-car.vy*.026||0));
    const amount=stats.blur=enabled?rate*rate*(3-2*rate)*Math.min(1,travel/42)*.061*boost:0;
    if(amount<=0){draw(cam);return}
    const {width,height}=renderer.domElement;
    if(!shutter){
      const target=new THREE.WebGLRenderTarget(width,height,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
      const pass=new THREE.Scene(),view=new THREE.Camera();
      const uniforms={frame:{value:target.texture},amount:{value:0},focus:{value:new THREE.Vector2()}};
      const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
        depthTest:false,depthWrite:false,uniforms,
        vertexShader:'varying vec2 tex;void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader:`varying vec2 tex;uniform sampler2D frame;uniform float amount;uniform vec2 focus;
        void main(){
         vec2 radius=tex-focus;
         float weight=smoothstep(.18,.63,length(radius*vec2(1.24,.92)));
         vec2 shift=radius*amount*weight;
         vec3 col=texture2D(frame,tex).rgb*.32;
         col+=texture2D(frame,tex-shift*.2).rgb*.24;
         col+=texture2D(frame,tex-shift*.45).rgb*.2;
         col+=texture2D(frame,tex-shift*.72).rgb*.15;
         col+=texture2D(frame,tex-shift).rgb*.09;
         gl_FragColor=vec4(col,1.);
        }`
      }));
      quad.frustumCulled=false;pass.add(quad);shutter={quad,target,pass,view,uniforms}
    }
    const {target,pass,view,uniforms}=shutter,old=renderer.getRenderTarget();
    if(target.width!==width||target.height!==height)target.setSize(width,height);
    uniforms.amount.value=amount;
    uniforms.focus.value.set(.5+Math.max(-.12,Math.min(.12,car.vl*.007)),.55);
    renderer.setRenderTarget(target);
    try{draw(cam)}finally{renderer.setRenderTarget(old)}
    renderer.render(pass,view)
  }
  function releaseContext(){
    releaseBlur();
    const resources=new Set([sun.shadow.map,paintTarget,...Object.values(MIR.rt)]);
    for(const item of [scene,MIR.scene,...Garage.gpuRoots(),...weather.gpuResources()]){
      if(item?.isObject3D)collect(item,resources,true);
      else if(item)resources.add(item);
    }
    for(const item of resources)item?.dispose?.();
    // Retain the CPU geometry and canvas pixels for lazy re-upload.
  }
  function restoreContext(){
    if(!reflection)return;
    // A generated environment map has no CPU pixels to re-upload.
    const old=reflection;
    buildPaintEnvironment();
    for(const root of [scene,...Garage.gpuRoots()])root.traverse(o=>{
      if(o.material)for(const m of [].concat(o.material))if(m.envMap===old)m.envMap=reflection;
    });
  }
  function dispose(root,owned){
    scenery.length=surfaces.length=repeaters.length=0;lastCell='';
    const resources=new Set(owned);
    collect(root,resources);
    for(const o of resources){
      o?.dispose?.();
      // Release backing stores now, including textures never uploaded to GL.
      if(o?.isCanvasTexture&&o.image instanceof HTMLCanvasElement)o.image.width=o.image.height=1;
    }
    root.clear();
  }
  return {worldFrame,releaseBlur,worldBudget,presets,prefs,defaults,level,detect,view,begin,surface,cull,stats,save,apply,sample,pixelRatio,batches,renderScene,batchLandmarks,dispose,releaseContext,restoreContext};
})();
