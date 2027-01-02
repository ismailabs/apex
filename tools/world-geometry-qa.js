'use strict';
// Scan the actual r128 geometry, including indexed and instanced meshes.
// Clip against both banked triangular prisms in each road interval. Edges
// and vertical triangles must be tested even when their XZ area is zero.
const THREE=require('three'),W=require('../world-road'),w=W.build(),fs=require('node:fs');
const assert=require('node:assert/strict');
const scene=new THREE.Group(),ctx={fillRect(){},strokeRect(){},fillText(){}};
const WorldScene=new Function('THREE','WorldRoad','WorldArt','WorldSim','document',
 fs.readFileSync(require.resolve('../world-scene.js'),'utf8')+'\nreturn WorldScene')(THREE,W,require('../world-art'),require('../world-sim'),{createElement:()=>({getContext:()=>ctx})});
const view=WorldScene.create(w,{scene});
const V=THREE.Vector3,box=new THREE.Box3(),matrix=new THREE.Matrix4(),other=new THREE.Matrix4();
const hits=new Map(),grid=new Map(),tiles=new Set(),seams=new Map(),missing=[],floats=[],levels=new Set();
const cell=x=>Math.floor(x/24),key=(i,j)=>i*100000+j;
let triangles=0,anchors=0,coverage=0,instances=0,stamp=0,peak=0;
function prism(a,b,c,i){
 const v=[a,b,c],planes=[];
 const normal=b.clone().sub(a).cross(c.clone().sub(a));
 if(normal.y<0)normal.negate();
 assert.ok(normal.y>0,'degenerate pavement '+i);normal.divideScalar(normal.y);
 for(let k=0;k<3;k++){
  const p=v[k],q=v[(k+1)%3],r=v[(k+2)%3];
  const n=new V(p.z-q.z,0,q.x-p.x).normalize();
  if(n.dot(r)<n.dot(p))n.negate();
  planes.push([n,n.dot(p)+.016])
 }
 planes.push([normal,normal.dot(a)+.12],[normal.clone().negate(),-normal.dot(a)-5.6]);
 const bounds=new THREE.Box3().setFromPoints(v);bounds.max.y+=5.61;
 const item={bounds,planes,i};
 for(let u=cell(bounds.min.x);u<=cell(bounds.max.x);u++)for(let z=cell(bounds.min.z);z<=cell(bounds.max.z);z++){
  const k=key(u,z);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(item)
 }
 return item
}
function intersects(points,planes){
 for(const [n,d] of planes){
  let count=0;
  for(const p of points)if(n.dot(p)>=d)count++;
  if(!count)return false;
  if(count===points.length)continue;
  const clipped=[];
  let a=points.at(-1),u=n.dot(a)-d;
  for(const b of points){
   const v=n.dot(b)-d;
   if((u>=0)!==(v>=0))clipped.push(a.clone().lerp(b,u/(u-v)));
   if(v>=0)clipped.push(b);
   a=b;u=v
  }
  points=clipped
 }
 return true
}
function point(i,s){
 const l=w.width[i]*s,[x,z]=w.at(i,l);return new V(x,w.Y[i]+w.bank[i]*l,z)
}
function interval(i){
 return i!==w.next(i,1)
}
function quad(i){return [point(i,-1),point(i+1,-1),point(i+1,1),point(i,1)]}
for(let i=0;i<w.N;i++){
 if(!interval(i))continue;
 const [a,b,c,d]=quad(i);prism(a,b,c,i);prism(a,c,d,i);
 for(let x=Math.floor((a.x-32)/256);x<=Math.floor((a.x+32)/256);x++)
  for(let z=Math.floor((a.z-32)/256);z<=Math.floor((a.z+32)/256);z++)tiles.add(key(x,z))
}
// A pole midway between samples must fail. A bridge over the same position must pass.
const fixture=prism(new V(0,0,0),new V(4,0,0),new V(0,0,4),-1);
const pole=[new V(1,0,1),new V(1,6,1),new V(1.05,0,1)];
assert.ok(intersects(pole,fixture.planes));
assert.ok(!intersects(pole.map(p=>p.clone().add(new V(0,6,0))),fixture.planes));
function visit(bounds,callback){
 ++stamp;
 for(let x=cell(bounds.min.x);x<=cell(bounds.max.x);x++)for(let z=cell(bounds.min.z);z<=cell(bounds.max.z);z++){
  const group=grid.get(key(x,z));if(!group)continue;
  for(const road of group){
   if(road.i<0||road.stamp===stamp)continue;
   road.stamp=stamp;
   if(road.bounds.intersectsBox(bounds)&&callback(road))return true
  }
 }
 return false
}
function scan(mesh,world,label){
 const geo=mesh.geometry,attr=geo.attributes.position,idx=geo.index?.array;
 const count=idx?.length??attr.count;triangles+=count/3;
 if(!geo.boundingBox)geo.computeBoundingBox();
 box.copy(geo.boundingBox).applyMatrix4(world);
 if(!visit(box,()=>true))return;
 const v=[new V(),new V(),new V()];
 for(let i=0;i<count;i+=3){
  for(let j=0;j<3;j++)v[j].fromBufferAttribute(attr,idx?idx[i+j]:i+j).applyMatrix4(world);
  box.setFromPoints(v);
  visit(box,road=>{
   if(intersects(v,road.planes)){
    const k=label+' '+road.i;
    if(!hits.has(k))hits.set(k,[label,road.i,Math.round(w.arc[road.i]),...v[0].toArray().map(Math.round), ...geo.attributes.color?[...Array(3)].map((_,j)=>Math.round(255*geo.attributes.color.array[(idx?idx[i]:i)*3+j])):[]]);
    return true
   }
  })
 }
}
function verifyMesh(o,cell){
 if(!o.isMesh)return;
 const {uv,position}=o.geometry.attributes;
 if(uv)assert.equal(uv.count,position.count,'UV coverage '+o.name);
 if(o.name==='pavement'){
  const p=o.geometry.attributes.position;
  let k=0;
  for(let i=cell.i;i<cell.end;i++){
   if(!interval(i))continue;
   const [a,b,c,d]=quad(i);
   for(const expected of [a,b,c,a,c,d])if(new V().fromBufferAttribute(p,k++).distanceTo(expected)>.01)missing.push(i);
   coverage++
  }
  assert.equal(k,p.count)
 }
 if(o.isInstancedMesh){
  levels.add(o.userData.level);
  for(let j=0;j<o.count;j++){
   const p=o.userData.anchors[j];instances++;
   o.getMatrixAt(j,other);matrix.multiplyMatrices(o.matrixWorld,other);
   const q=new V().setFromMatrixPosition(matrix);
   if(Math.abs(q.y-w.terrain.ground(p.x,p.z))>.005||Math.hypot(p.x-q.x,p.z-q.z)>.01)floats.push([p.type,p.i]);
   anchors++;
   scan(o,matrix,p.type+o.userData.level)
  }
 }else scan(o,o.matrixWorld,(o.name||'unclassified')+(o.name==='verge'||o.name==='structure'?cell.i:o.userData.sign||''))
}
let poses=0;
function supported(mesh){
 const p=mesh.position;
 if(mesh.name==='boat')return Math.abs(p.y-mesh.userData.level)<=.151&&w.terrain.ground(p.x,p.z)<p.y;
 if(mesh.name==='signal')return true; // lens attached to the overhead housing
 const floor=w.terrain.ground(p.x,p.z)+(mesh.name==='tram'?.11:0);
 return Math.abs(p.y-floor)<.01
}
assert.ok(!supported({name:'tram',position:new V(0,w.terrain.ground(0,0)+2,0)}));
for(const cell of view.cells){
 view.make(cell);const group=view.live.get(cell);
 group.traverse(o=>verifyMesh(o,cell));peak=Math.max(peak,group.children.length);
 for(const move of group.userData.motion||[]){
  for(const time of [0,3,8,15,20,22.77,23.45,30,45,60,68.3,70.33,85,95]){
   move(time);const mesh=move.mesh;mesh.updateMatrixWorld(true);
   if(!supported(mesh))floats.push(['moving '+mesh.name,cell.i,time]);
   scan(mesh,mesh.matrixWorld,'moving '+mesh.name);poses++
  }
 }
 view.remove(group);view.live.delete(cell)
}
// Include coarse siblings outside the driving corridor. All four-metre
// edge samples must agree across a change in the interior resolution.
const far=new Set();
for(const k of tiles){
 const a=Math.round(k/100000),b=k-a*100000;
 for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
  for(let n=1;n<=6;n++){
   const x=a+n*dx,z=b+n*dz;
   if(w.terrain.nearRoad(x*256,z*256))continue;
   far.add(key(x-dx,z-dz));far.add(key(x,z));break
  }
 }
 if(far.size>=8)break
}
assert.ok(far.size);
for(const k of far)tiles.add(k);
for(const k of tiles){
 const a=Math.round(k/100000),b=k-a*100000;
 view.makeLand(a,b);const mesh=view.tiles.get(k);
 scan(mesh,mesh.matrixWorld,'terrain');
 const attr=mesh.geometry.attributes.position;
 for(let i=0;i<attr.count;i++){
  const x=attr.getX(i),z=attr.getZ(i),y=attr.getY(i);
  if(x===0||x===256||z===0||z===256){
   const k=key((a*256+x)/w.terrain.step,(b*256+z)/w.terrain.step);
   if(seams.has(k))assert.equal(seams.get(k),y,'terrain seam');
   seams.set(k,y)
  }
 }
 view.remove(mesh);view.tiles.delete(k)
}
view.dispose();assert.equal(scene.children.length,0);
console.log({cells:view.cells.length,tiles:tiles.size,peak,poses,coverage,triangles,instances,anchors,seams:seams.size,levels:[...levels],
 holes:missing.length,floating:floats.length,obstructions:hits.size});
for(const [label,list] of Object.entries(Object.groupBy([...hits.values()],h=>h[0])))console.log(label,list.length,list.slice(0,6));
console.log('Floating',floats.slice(0,8),'holes',missing.slice(0,8));
assert.ok(coverage>w.END);assert.equal(levels.size,3);
assert.equal(missing.length,0);assert.equal(floats.length,0);assert.equal(hits.size,0);
