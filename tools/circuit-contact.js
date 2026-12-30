// Run via playwright-cli run-code --filename=tools/circuit-contact.js.
// Compare actual transformed tyre contact points against the game surface.
// Check scenery triangles and instanced boxes above three lateral paths. Use a
// 12 m spatial index so the 25 km loop doesn't need an all-pairs scan.
async page=>{
 await page.goto('http://127.0.0.1:8000/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>typeof S!=='undefined'&&!Loading.active);
 const reports=[];
 for(const quality of ['Low','High'])reports.push(...await page.evaluate(quality=>{
 Graphics.prefs.quality=quality;
 const report=[];
 for(let k=0;k<APEX_MAPS.LIST.length;k++){
  loadMap(k);mapGroup.updateMatrixWorld(true);
  let max=0,m=0,n=0,over=0,hit=[],worst;
  const pt=new THREE.Vector3(),samples=new Map(),key=(x,z)=>Math.floor(x/12)*10000+Math.floor(z/12);
  for(let i=0;i<N;i++){
   for(const l of [-width[i]+1,0,width[i]-1]){
    const [x,z]=at(i,l),q=key(x,z);
    if(!samples.has(q))samples.set(q,[]);samples.get(q).push([x,z,roadHeight(x,z,i),i,l]);
   }
   for(const car of POOL_A){
    const [x,z]=at(i,i%2?1:-1);
    groundModel(car,x,z,T[i],i);car.group.updateWorldMatrix(false,false);
    for(const w of car.wheels){
      w.parent.updateWorldMatrix(false,false);pt.set(0,-w.userData.r/car.group.scale.y,0).applyMatrix4(w.parent.matrixWorld);
      const dy=Math.abs(pt.y-roadHeight(pt.x,pt.z,i));m+=dy;n++;
      if(dy>max){max=dy;worst=[i,car.carId,pt.y]}
    }
   }
  }
  mapGroup.traverse(o=>{
    if(o.isInstancedMesh){
      // Test even thin rotated supports against the drivable corridor.
      // Read the source cells once, ignoring render-time merged copies.
      const g=o.geometry;
      if(g.type!=='BoxGeometry'||o.userData.mask!==undefined)return;
      if(!g.boundingBox)g.computeBoundingBox();
      const world=new THREE.Matrix4(),inverse=new THREE.Matrix4(),bounds=new THREE.Box3(),local=new THREE.Vector3();
      for(let k=0;k<o.count;k++){
        o.getMatrixAt(k,world);world.premultiply(o.matrixWorld);
        bounds.copy(g.boundingBox).applyMatrix4(world);
        inverse.copy(world).invert();
        const {min,max}=bounds;
        for(let ix=Math.floor(min.x/12);ix<=Math.floor(max.x/12);ix++)
        for(let iz=Math.floor(min.z/12);iz<=Math.floor(max.z/12);iz++)
        for(const [x,z,y,i,l] of samples.get(ix*10000+iz)||[]){
          if(x<min.x||x>max.x||z<min.z||z>max.z||max.y<y+.24||min.y>y+2.5)continue;
          for(const h of [.24,1,1.75,2.5]){
            local.set(x,y+h,z).applyMatrix4(inverse);
            if(!g.boundingBox.containsPoint(local))continue;
            over++;if(hit.length<4)hit.push([i,l,h,'box',min.toArray(),max.toArray()]);
            break;
          }
        }
      }
      return;
    }
    if(!o.isMesh)return;
    // Include chase-camera clearance on the four GP venues and Silverstone.
    const clearance=activeMap.turns||o.name==='silverstone architecture'?6:2.5;
    const g=o.geometry,idx=g.index?.array;
    if(!g.attributes.position)return;
    const p=g.attributes.position;const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
    for(let j=0;j<(idx?idx.length:p.count);j+=3){
      a.fromBufferAttribute(p,idx?idx[j]:j).applyMatrix4(o.matrixWorld);
      b.fromBufferAttribute(p,idx?idx[j+1]:j+1).applyMatrix4(o.matrixWorld);
      c.fromBufferAttribute(p,idx?idx[j+2]:j+2).applyMatrix4(o.matrixWorld);
      const bx=b.x-a.x,bz=b.z-a.z,cx=c.x-a.x,cz=c.z-a.z,D=bx*cz-bz*cx;
      if(Math.abs(D)<.0001||Math.abs(D)>30000)continue;
      for(let u=Math.floor(Math.min(a.x,b.x,c.x)/12);u<=Math.floor(Math.max(a.x,b.x,c.x)/12);u++)for(let v=Math.floor(Math.min(a.z,b.z,c.z)/12);v<=Math.floor(Math.max(a.z,b.z,c.z)/12);v++)
      for(const [x,z,y,i,l] of samples.get(u*10000+v)||[]){
       const s=((x-a.x)*cz-(z-a.z)*cx)/D,t=(bx*(z-a.z)-bz*(x-a.x))/D;
       if(s<0||t<0||s+t>1)continue;
       const dh=a.y+s*(b.y-a.y)+t*(c.y-a.y)-y;
       if(dh>.08&&dh<clearance){over++;if(hit.length<4)hit.push([i,l,dh,p.count])}
      }
    }
  });
  report.push({quality,track:activeMap.id,n,mean:m/n,max,worst,over,hit});
 }
 return report;
},quality));
 for(const row of reports)if(row.over||!(row.max<.002))throw Error(JSON.stringify(row));
 return reports;
}

