'use strict';
// Check the actual transformed triangles against each local section of road.
// Include both decks at a crossing. Ignore pavement, background, decals and cars.
// APEX_SOURCE points at a full pre-change working copy, including local work.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const root=process.cwd(),base=path.resolve(process.env.APEX_SOURCE);
const maps=require('../maps'),before=require(path.join(base,'maps.js'));
const inspect=({id,detail})=>{
  const t=APEX_MAPS.LIST.findIndex(m=>m.id===id);
  if(typeof CircuitFX!=='undefined')CircuitFX.set('quality',detail);
  else {Graphics.prefs.quality=detail;Graphics.save('quality')}
  // The previous map cache keyed only on venue and sky. Always rebuild
  // both versions so the High comparison cannot reuse Low terrain heights.
  circuitReady=false;
  loadMap(t,'night');
  if(Graphics.level()!==(detail==='Low'?0:2))throw Error('Wrong detail '+id+' '+detail);
  mapGroup.updateMatrixWorld(true);
  const cells=new Map(),bounds=new THREE.Box3(),tri=new THREE.Triangle(),pt=new THREE.Vector3();
  const mid=new THREE.Vector3(),axis=new THREE.Vector3(),across=new THREE.Vector3(),matrix=new THREE.Matrix4();
  const key=(x,z)=>65536*x+z;
  function visit(box,fn){
    for(let x=Math.floor(box.min.x/32);x<=Math.floor(box.max.x/32);x++)
      for(let z=Math.floor(box.min.z/32);z<=Math.floor(box.max.z/32);z++)fn(key(x,z));
  }
  const segments=[];
  for(let i=0;i<N;i++){
    const j=(i+1)%N;
    mid.set((P[i][0]+P[j][0])/2,(Y[i]+Y[j])*.5,(P[i][1]+P[j][1])/2);
    axis.set(P[j][0]-P[i][0],0,P[j][1]-P[i][1]);
    const len=axis.length();axis.normalize();across.set(-axis.z,0,axis.x);
    const limit=Math.max(left[i],right[i],left[j],right[j])+len;
    bounds.setFromCenterAndSize(mid,pt.set(limit*2,6,limit*2));
    visit(bounds,k=>{if(!cells.has(k))cells.set(k,[]);cells.get(k).push(i)});
    // Work in the plane of the banked, sloped road. Leave space for kerbs and rails.
    const cross=bank[i],slope=(Y[j]-Y[i])/len;
    const transform=new THREE.Matrix4().set(
      axis.x,0,axis.z,0,
      -axis.x*slope-across.x*cross,1,-axis.z*slope-across.z*cross,0,
      across.x,0,across.z,0,0,0,0,1
    ).multiply(new THREE.Matrix4().makeTranslation(-mid.x,-mid.y,-mid.z));
    segments.push({transform,road:new THREE.Box3(new THREE.Vector3(-len/2,.22,-width[i]+.08),
      new THREE.Vector3(len/2,3,width[i]-.08)),
      walls:new THREE.Box3(new THREE.Vector3(-len/2,.22,-left[i]+.46),new THREE.Vector3(len/2,2.25,right[i]-.46))});
  }
  const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),hits=new Set();
  let triangles=0,objects=0;
  mapGroup.traverse(o=>{
    if(!o.isMesh||!o.visible)return;
    const g=o.geometry,pos=g.attributes.position;
    const place=o.name.endsWith(' architecture')||o.name==='Spectators'||o.name.startsWith('Marina Bay')||o.name==='City windows';
    if(!place&&!o.isInstancedMesh)return;
    const idx=g.index;
    const point=(p,i)=>p.fromBufferAttribute(pos,idx?idx.getX(i):i).applyMatrix4(matrix);
    for(let slot=0;slot<(o.isInstancedMesh?o.count:1);slot++){
      if(o.isInstancedMesh){o.getMatrixAt(slot,matrix);matrix.premultiply(o.matrixWorld)}
      else matrix.copy(o.matrixWorld);
      objects++;
      for(let k=0;k<(idx?.count||pos.count);k+=3){
        point(a,k);point(b,k+1);point(c,k+2);
        triangles++;
        bounds.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c);
        visit(bounds,key=>{
          const list=cells.get(key);if(!list)return;
          for(const i of list){
            if(bounds.max.y<Y[i]-3||bounds.min.y>Y[i]+6)continue;
            const {transform,road,walls}=segments[i];
            tri.set(a,b,c);tri.a.applyMatrix4(transform);tri.b.applyMatrix4(transform);tri.c.applyMatrix4(transform);
            if(!walls.intersectsTriangle(tri))continue;
            // Three r128 can label cloned primitives as BufferGeometry when
            // batching by cell. Compare the actual world-space triangle, so
            // a second intrusion of the same type cannot hide behind a first.
            const vertices=[a,b,c].map(v=>v.toArray().join(',')).sort().join('|');
            hits.add([road.intersectsTriangle(tri)?'road':'margin',i,o.name,vertices].join('/'));
          }
        });
      }
    }
  });
  return {objects,triangles,hits:[...hits],obstacles:obstacles.map(({type,idx,lat,r,x,y,z})=>({type,idx,lat,r,x,y,z}))};
};
(async()=>{
  assert.deepEqual(maps.LIST.map(m=>m.id),before.LIST.map(m=>m.id));
  for(const m of maps.LIST){
    const a=maps.buildTrackData(m),b=before.buildTrackData(before.LIST.find(q=>q.id===m.id));
    for(const k of Object.keys(b))if(typeof b[k]!=='function')assert.deepEqual(a[k],b[k],m.id+' '+k);
  }
  for(const file of ['circuits.js','dynamics.js','net.js','net-codec.js','vehicles.js','lobby-ui.js','effects.js']){
    assert(fs.readFileSync(file).equals(fs.readFileSync(path.join(base,file))),file);
  }
  const browser=await chromium.launch({executablePath:process.env.APEX_BROWSER});
  const original={},diffs=[];
  try{
    for(const dir of [base,root]){
      const p=await browser.newPage({serviceWorkers:'block',viewport:{width:960,height:540}});
      await p.route('**/*',r=>{
        const url=new URL(r.request().url());
        if(url.pathname.endsWith('/three.min.js'))return r.fulfill({path:require.resolve('three'),contentType:'application/javascript'});
        if(url.hostname!=='127.0.0.1')return r.abort();
        const file=path.join(dir,url.pathname==='/'?'index.html':url.pathname.slice(1));
        if(!file.startsWith(dir+path.sep)||!fs.existsSync(file))return r.abort();
        return r.fulfill({path:file});
      });
      await p.goto('http://127.0.0.1:8000/',{waitUntil:'domcontentloaded'});
      await p.waitForFunction(()=>typeof Garage!=='undefined'&&!Loading.active,null,{timeout:90000});
      for(const m of maps.LIST)for(const detail of ['Low','High']){
        if(process.argv.length>2&&!process.argv.slice(2).includes(m.id))continue;
        const k=m.id+'-'+detail,res=await p.evaluate(inspect,{id:m.id,detail});
        if(dir===base){original[k]=res;continue}
        assert.deepEqual(res.obstacles,original[k].obstacles,k+' collisions');
        const baseline=new Set(original[k].hits);
        const extra=res.hits.filter(s=>!baseline.has(s));
        console.log(JSON.stringify({k,objects:res.objects,triangles:res.triangles,old:original[k].hits.length,hits:res.hits.length,extra}));
        if(extra.length)diffs.push(k);
      }
      await p.close();
    }
    assert.deepEqual(diffs,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
