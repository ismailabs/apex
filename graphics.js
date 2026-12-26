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
    if(ext&&/Intel.*UHD|SwiftShader/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)))auto=0;
  }
  let current=-1,frames=[],elapsed=0,good=0,bad=0,scale=1,initial=true;
  const stats={pressure:0,calls:0,triangles:0,geometries:0,textures:0,fps:0,p95:0,load:0,target:60};
  let fallbackMs=0;
  function fallback(duration=0){
    fallbackMs=duration;
    stats.target=duration>0?30:60;
  }
  const level=()=>prefs.quality==='Auto'?auto:presets.indexOf(prefs.quality);
  function viewDistance(){
    const limit=[1200,1800,2700,3700,4800][level()];
    // Don't submit invisible track sectors beyond the opaque rain curtain.
    return weather.wet?Math.min(limit,weather.settings.far+40):limit;
  }
  let currentRange=0;
  function view(){
    const range=currentRange=viewDistance();
    const p=weather.settings;
    // Retain a 512px sun shadow even on Low for the daylight presets.
    renderer.shadowMap.enabled=level()>0||(!weather.night&&!weather.wet);
    scene.fog.far=Math.min(range,p.far||range);
    scene.fog.near=p.near||range*.4;
    for(const c of [camera,camera2]){c.far=range;c.updateProjectionMatrix()}
  }
  function begin(){
    fallback();
    if(stats.pressure){current=-1;scale=1}
    stats.pressure=0;initial=true;frames.length=elapsed=good=bad=0;W=0;
  }
  function apply(){
    const q=level();
    if(q===current){
      if(viewDistance()!==currentRange)view();
      return;
    }
    if(typeof Garage!=='undefined')Garage.invalidate();
    current=q;view();
    renderer.shadowMap.type=q<3?THREE.PCFShadowMap:THREE.PCFSoftShadowMap;
    sun.shadow.mapSize.setScalar(q===4&&stats.pressure>=2?2048:[512,512,1024,2048,4096][q]);
    if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}
    W=0;
  }
  function save(key){
    try{localStorage.setItem('apexSettings2',JSON.stringify(prefs))}catch{}
    if(key&&key!=='quality')return;
    fallback();
    stats.pressure=0;scale=1;good=bad=0;current=-1;
  }
  function pixelRatio(){
    // The showroom caps idle redraws separately. Preserve clean edges
    // even when the driving renderer needs a smaller buffer.
    if(S==='menu')return Math.min(devicePixelRatio||1,1.5);
    const tier=level();
    return Math.min(devicePixelRatio||1,[.82,1,1.25,1.6,2][tier])*scale*(splitRace&&tier===0?.82:1);
  }
  function sample(ms){
    const info=renderer.info;
    stats.calls=info.render.calls;stats.triangles=info.render.triangles;
    stats.geometries=info.memory.geometries;stats.textures=info.memory.textures;
    if(S==="menu"){
      fallback();
      const monitor=document.getElementById('perf');
      if(monitor&&!monitor.hidden)monitor.hidden=true;
      initial=true;elapsed=good=bad=0;frames.length=0;return}
    if(document.hidden||ms<=0||!Number.isFinite(ms))return;
    // Limit how quickly a stall can trigger adaptation. The HUD still reports real frame times.
    elapsed+=Math.min(ms,500);frames.push(ms);
    if(elapsed<(initial?1400:2400))return;
    frames.sort((a,b)=>a-b);
    stats.fps=Math.round(1000*frames.length/frames.reduce((total,time)=>total+time,0));
    stats.p95=+frames[Math.floor(.95*frames.length)].toFixed(1);
    frames=[];elapsed=0;
    const out=document.getElementById('perf');
    if(out){out.hidden=!prefs.fps;out.textContent=stats.fps+' fps · '+presets[level()]+' · '+stats.p95+' ms p95'}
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
        if(stats.fps<27&&scale>.68){scale=Math.max(.68,scale-.12);W=0}
        if(fallbackMs<=0){fallback();initial=true}
        return;
      }
      bad=stats.fps<49?bad+1:0;
      good=stats.fps>=58&&stats.p95<19?good+1:0;
      if(bad>=(initial?1:2)){
        if(auto>0)auto=initial&&stats.fps<30?0:auto-1;
        else{
          if(scale>.68){scale=Math.max(.68,scale-.12);W=0}
          if(stats.fps<42)fallback(14400);
        }
        bad=0;
      }else if(good>=5){
        if(scale<1){scale=Math.min(1,scale+.1);W=0}
        else if(auto<4)auto++;
        good=0;
      }
    }
    initial=false;

  }
  // Divide repeaters into spatial cells with explicit r128 bounding spheres.
  const scenery=[];
  function batches(geo,mat,list,shadow){
    const cells=new Map(),size=300;
    for(const o of list){
      const key=list.length>180?Math.floor(o.x/size)+','+Math.floor(o.z/size):'one';
      if(!cells.has(key))cells.set(key,[]);
      cells.get(key).push(o);
    }
    let first;
    geo.computeBoundingSphere();
    for(const items of cells.values()){
      const g=cells.size===1?geo:geo.clone(),m=new THREE.InstancedMesh(g,mat,items.length);
      const bounds=new THREE.Box3(),sphere=new THREE.Sphere();
      items.forEach((it,i)=>{
        dummy.position.set(it.x,it.y,it.z);dummy.rotation.set(0,it.r||0,0);
        dummy.scale.set(it.sx||it.s||1,it.sy||it.s||1,it.sz||it.s||1);dummy.updateMatrix();
        m.setMatrixAt(i,dummy.matrix);
        if(it.c!==undefined)m.setColorAt(i,new THREE.Color(it.c));
        sphere.copy(geo.boundingSphere).applyMatrix4(dummy.matrix);
        bounds.expandByPoint(sphere.center.clone().addScalar(sphere.radius));
        bounds.expandByPoint(sphere.center.clone().addScalar(-sphere.radius));
      });
      g.boundingSphere=bounds.getBoundingSphere(new THREE.Sphere());
      m.frustumCulled=true;m.castShadow=!!shadow;m.matrixAutoUpdate=false;
      // Keep tall landmarks and structural meshes. Small props and crowds
      // use a tighter budget than road ribbons and barriers.
      if(items.length>8&&geo.boundingSphere.radius<6&&items.every(o=>Math.max(o.s||1,o.sy||1)<3)){
        m.layers.set(1);
        scenery.push(m);
      }
      mapGroup.add(m);disposeList.push(g,mat,m);first=first||m;
    }
    if(cells.size!==1)geo.dispose();
    return first||new THREE.Group();
  }
  // Cull continuous meshes by spatial chunks without splitting a ribbon into
  // hundreds of draws. Update only when the car crosses a 32 m grid line.
  const surfaces=[];
  let lastCell='';
  function surface(g){
    const p=g.attributes.position;
    if(p.count<900)return;
    const Index=p.count>65535?Uint32Array:Uint16Array;
    const chunks=[],ib=new THREE.BufferAttribute(new Index(p.count),1);
    for(let start=0;start<p.count;start+=96){
      const end=Math.min(start+96,p.count);
      let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
      for(let i=start;i<end;i++){
        const x=p.getX(i),z=p.getZ(i);
        l=Math.min(l,x);r=Math.max(r,x);b=Math.min(b,z);t=Math.max(t,z);
      }
      chunks.push({l,r,b,t,start,end});
    }
    ib.setUsage(THREE.DynamicDrawUsage);
    for(let i=0;i<p.count;i++)ib.array[i]=i;
    g.setIndex(ib);surfaces.push({g,ib,chunks});lastCell='';
  }
  function cull(a,b){
    // Ground strips beyond the far fog plane are fully opaque fog.
    // Skyline meshes keep their independent (longer) ranges.
    const distance=Math.min(viewDistance(),scene.fog.far+40),cell=c=>Math.floor(c.x/32)+','+Math.floor(c.z/32);
    // Preload small props only in the forward corridor. Quantize heading
    // with a wide margin so a small steering correction cannot reveal a cell.
    const sector=c=>cell(c)+':'+Math.round(c.a*4);
    const key=distance+':'+sector(a)+(b?'/'+sector(b):'');
    if(key===lastCell)return;
    lastCell=key;
    const detail=Math.min(distance,[350,520,820,1200,1650][level()]);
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
    const visible=(c,k)=>{
      const dx=Math.max(0,k.l-c.x,c.x-k.r),dz=Math.max(0,k.b-c.z,c.z-k.t);
      return dx*dx+dz*dz<range*range;
    };
    for(const {g,ib,chunks} of surfaces){
      let n=0;
      for(const k of chunks)if(visible(a,k)||(b&&visible(b,k))){
        for(let i=k.start;i<k.end;i++)ib.array[n++]=i;
      }
      if(n){ib.updateRange.count=n;ib.needsUpdate=true}
      g.setDrawRange(0,n);
    }
  }
  function dispose(root,owned){
    scenery.length=surfaces.length=0;lastCell='';
    const resources=new Set(owned);
    root.traverse(o=>{
      if(o.geometry)resources.add(o.geometry);
      if(o.isInstancedMesh)resources.add(o);
      if(o.material)for(const m of [].concat(o.material)){
        resources.add(m);
        for(const v of Object.values(m))if(v?.isTexture)resources.add(v);
      }
    });
    for(const o of resources){
      o?.dispose?.();
      // Release backing stores now, including textures never uploaded to GL.
      if(o?.isCanvasTexture&&o.image instanceof HTMLCanvasElement)o.image.width=o.image.height=1;
    }
    root.clear();
  }
  return {presets,prefs,defaults,level,detect,view,begin,surface,cull,stats,save,apply,sample,pixelRatio,batches,dispose};
})();
