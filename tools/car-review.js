// Serve the repository on localhost:8000. Set REVIEW to a folder outside the repo.
'use strict';
const {chromium}=require('playwright-core'), fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const dir=path.resolve(process.env.REVIEW||path.join(require('node:os').tmpdir(),'apex-review'),process.argv[2]||'after');
fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.APEX_BROWSER,headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block',reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
  page.on('console',m=>{if(m.text().includes('THREE.WebGLProgram'))errors.push(m.text().slice(0,220))});
  await page.route('**/*',r=>{
    const url=new URL(r.request().url());
    if(url.pathname.endsWith('/three.min.js'))return r.fulfill({path:require.resolve('three'),contentType:'application/javascript'});
    if(process.env.APEX_SOURCE&&['/index.html','/','/garage.js','/garage.css','/vehicles.js','/dynamics.js'].includes(url.pathname)){
      const name=url.pathname==='/'?'index.html':url.pathname.slice(1);
      return r.fulfill({body:fs.readFileSync(path.join(process.env.APEX_SOURCE,name),'utf8').replace('const zone=', 'window.studioQA={room,cam,cache};const zone='),contentType:name.endsWith('.css')?'text/css':name.endsWith('.html')?'text/html':'application/javascript'});
    }
    if(url.pathname==='/garage.js')return r.fulfill({body:fs.readFileSync('garage.js','utf8').replace('const zone=', 'window.studioQA={room,cam,cache};const zone='),contentType:'application/javascript'});
    if(['/lobby-ui.js','/net.js'].includes(url.pathname))return r.fulfill({body:'',contentType:'application/javascript'});
    if(url.hostname!=='127.0.0.1')return r.abort();
    return r.continue();
  });
  await page.goto('http://127.0.0.1:8000/',{waitUntil:'domcontentloaded',timeout:90000});
  await page.waitForFunction(()=>window.studioQA&&!Loading.active);
  console.log(await page.evaluate(()=>{
    const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
    Graphics.prefs.quality='Medium';Graphics.save('quality');
    return [gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),THREE.REVISION];
  }));
  const list=await page.evaluate(()=>CARS.map(c=>c.id));
  for(const [i,id] of list.entries()){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(id))continue;
    const result=await page.evaluate(([i,checkRig])=>{
      Graphics.prefs.quality='Ultra';Graphics.stats.pressure=0;
      pick(i);
      if(!studioQA.room.background)Garage.render();
      const {room,cache}=studioQA,cam=new THREE.PerspectiveCamera(19,16/9,.05,60);
      const car=cache[i],out={};
      const suit=car.getObjectByName('raceSuit');
      if(!suit.getObjectByName('exteriorWheel').visible||suit.getObjectByName('gloves').visible||
        suit.children.some(p=>p.name!=='exteriorWheel'&&p.visible))throw Error('Showroom driver '+CARS[i].id);
      renderer.setScissorTest(false);renderer.setViewport(0,0,W,H);
      const sheet=document.createElement('canvas'),ctx=sheet.getContext('2d');sheet.width=1120;sheet.height=630;
      for(const [j,[name,x,y,z]] of [['front',1,.121,0],['side',0,.139,-1],['rear',-1,.102,0],['high',-.68,1.25,.89],['hero',.89,.28,-1],['back',-.91,.26,-1],['other',0,.139,1],['overhead',.02,1,0]].entries()){
        const dir=new V3(x,y,z).normalize();
        cam.position.copy(dir.multiplyScalar(j===0||j===2?7.86:j===3?12.7:j===7?16.4:10.22));cam.position.y+=.55;
        cam.lookAt(0,.55,0);car.rotation.y=0;
        renderer.info.reset();renderer.render(room,cam);
        out[name]=renderer.domElement.toDataURL('image/jpeg',.95);
        if(j>1&&j<6)ctx.drawImage(renderer.domElement,((j-2)%2)*560,Math.floor((j-2)/2)*315,560,315);
      }
      out.sheet=sheet.toDataURL('image/jpeg',.94);
      let modelTriangles=0;
      car.traverseVisible(o=>{
        if(o.isMesh)modelTriangles+=(o.geometry.index||o.geometry.attributes.position).count/3;
      });
      const levels={};
      {
        cam.position.set(.89,.28,-1).normalize().multiplyScalar(10.22);cam.position.y+=.55;
        cam.lookAt(0,.55,0);
        const m=POOL_A[i],proxy={midCar:null,distant:null,detail:[],ultra:true};
        for(const key of ['midCar','distant'])proxy[key]=car.children[m.group.children.indexOf(m[key])];
        proxy.detail=m.detail.map(o=>car.children[m.group.children.indexOf(o)]);
        for(const [name,distance] of [['hero',0],['close',15],['mid',60],['far',310],['restore',0]]){
          vehicleLOD(proxy,distance);
          renderer.info.reset();renderer.render(room,cam);
          const {calls,triangles}=renderer.info.render;
          levels[name]=[calls,triangles];
          if(name==='mid'||name==='far'||name==='close')out[name]=renderer.domElement.toDataURL('image/jpeg',.93);
        }
      }
      const {calls,triangles}=renderer.info.render;
      const {hero,close,mid,far,restore}=levels;
      if(!(hero[1]>close[1]&&close[1]>mid[1]&&mid[1]>far[1]&&restore[1]===hero[1]))throw Error('Detail tiers '+CARS[i].id);
      if(CARS[i].id==='jesko'){
        setHardtop({carId:'jesko',group:car},true);
        renderer.render(room,cam);
        out.open=renderer.domElement.toDataURL('image/jpeg',.95);
        setHardtop({carId:'jesko',group:car},false);
      }
      if(checkRig){
        if(!P?.length)loadMap(0);
        const car=POOL_A[i],other=POOL_B[i];
        if(['terzo','bolide','huayra','evija','neverar','owl','fulminea'].includes(car.carId)){
          const spec=Dynamics.profiles[car.carId],bounds=new THREE.Box3();
          car.group.updateMatrixWorld(true);
          const inverse=new THREE.Matrix4().copy(car.group.matrixWorld).invert(),p=new V3();
          for(const part of car.detail)part.traverse(o=>{
            if(!o.geometry)return;
            const positions=o.geometry.attributes.position;
            const local=new THREE.Matrix4().multiplyMatrices(inverse,o.matrixWorld);
            for(let j=0;j<positions.count;j++)bounds.expandByPoint(p.fromBufferAttribute(positions,j).applyMatrix4(local));
          });
          const size=bounds.getSize(new V3());
          if(![size.x/spec.length,size.y/spec.height,size.z/spec.width].every(t=>Math.abs(1-t)<.1))
            throw Error('Invalid dimensions '+car.carId+' '+size.toArray());
          if(car.wheels.length!==4||car.pivots.length!==2||
             Math.abs(car.wheels[0].parent.position.x-car.wheels[2].parent.position.x-spec.base)>.001)
            throw Error('Incorrect axles '+car.carId);
          if(car.distant.children[1].material!==car.rain||!car.midCar.children.some(o=>o.material===car.rain)||car.outlets.length!==(spec.electric?0:4)||
             car.outlets.some(([x,y,z])=>x>-2||y<.3||Math.abs(z)>.21))
            throw Error('Light or exhaust placement '+car.carId);
          for(const mesh of [car.midCar,car.distant.children[0]]){
            const {position,normal}=mesh.geometry.attributes;
            if(!position.array.every(Number.isFinite)||!normal.array.every(Number.isFinite))
              throw Error('Non-finite geometry '+car.carId);
          }
          applyBodyPaint(car,5);applyBodyPaint(other,0);
          for(const [model,n] of [[car,5],[other,0]]){
            const colour=new THREE.Color(ApexDriver.colours[n]),parts=model.paintParts;
            if(!parts.mats.size||parts.buffers.length!==2||
               [...parts.mats.values()].some(mat=>!mat.color.equals(colour))||
               parts.buffers.some(({indices,attribute})=>!indices.length||
                new THREE.Color().fromBufferAttribute(attribute,indices[0]).getHex()!==colour.getHex()))
              throw Error('Crossed paint slots '+model.carId);
          }
          applyBodyPaint(car,null);applyBodyPaint(other,null);
        }
        if(car.driver.wheel===other.driver.wheel||car.driver.wheel.children[1].geometry!==other.driver.wheel.children[1].geometry)
          throw Error('Driver sharing '+car.carId);
        const old=Graphics.prefs.quality;
        Graphics.prefs.quality='Ultra';vehicleLOD(car,900);
        if(car.midCar.visible||!car.distant.visible||car.body.visible)throw Error('Ultra '+car.carId);
        Graphics.prefs.quality=old;vehicleLOD(car,0);
        if(car.carId==='w11'&&(Dynamics.profiles.w11.make!=='Aston Martin'||CARS[i].short!=='AMR22'))throw Error('Bad Aston Martin identity');
        if(Dynamics.profiles[car.carId].openWheel||car.carId==='499p'){
          if(ALT_LIV[i].m!==CARS[i].liv.m||ALT_LIV[i].a!==CARS[i].liv.a)throw Error('Changed racing colours');
        }
        const initial=other.driver.wheel.rotation.x;
        ensureCockpit({m:car});
        const rig=car.cockpit;
        for(const st of [-1,1,0]){
          HC.poseDriver(car,st*WHEEL_LOCK,st,0);
          // Cockpit navigation needs a player even in this isolated studio.
          const previous=pl;
          try{
            pl={m:car,st,spec:Dynamics.profiles[car.carId],gear:1,spd:0,vf:0,rpm:1800,idx:0,
              x:P[0][0],z:P[0][1],a:0,isP:true,liv:CARS[i].liv,best:Infinity,maxLaps:1,lapStart:0};
            rig.update(pl);
          }finally{pl=previous}
          for(const root of [rig.root,car.driver.wheel.parent]){
            const hands=root.getObjectByName('gloves');
            if(!hands||hands.parent.rotation.x!==st*WHEEL_LOCK)throw Error('Hands off wheel '+car.carId);
            root.updateWorldMatrix(true,true);
            for(const s of [-1,1]){
              const upper=root.getObjectByName('upper'+s),lower=root.getObjectByName('sleeve'+s);
              const elbow=new V3(0,1,0).applyMatrix4(upper.matrixWorld);
              const wrist=new V3(0,1,0).applyMatrix4(lower.matrixWorld);
              const grip=new V3(-.051,0,s*(HC.sportWheel(car.carId)?.135:.151)).applyMatrix4(hands.matrixWorld);
              if(!(elbow.distanceTo(lower.getWorldPosition(new V3()))<.0001&&grip.distanceTo(wrist)<.0001))
                throw Error('Detached arm '+car.carId+' at '+st);
            }
          }
        }
        if(other.driver.wheel.rotation.x!==initial)throw Error('Crossed control inputs');
      }
      return {out,stats:{calls,triangles,modelTriangles,levels}};
    },[i,process.argv.includes('--rig')]);
    for(const [name,data] of Object.entries(result.out))fs.writeFileSync(path.join(dir,id+'-'+name+'.jpg'),Buffer.from(data.split(',')[1],'base64'));
    console.log(id,JSON.stringify(result.stats));
    if(process.argv.includes('--race')){
      await page.evaluate(()=>{
        Graphics.prefs.quality='Medium';Graphics.save('quality');pickMap(0);$('opponents').value='solo';
        init();S='race';paused=true;
      });
      for(const view of ['chase','driver']){
        // Draw a single deterministic full frame, including the DOM instruments.
        await page.evaluate(view=>{
          setCam(view==='driver'?CAM_COCKPIT:CAM_CHASE);camStates[0].snap=true;
          renderer.info.reset();syncModel(pl,.016);updateHUD();render(.016);
        },view);
        await page.screenshot({path:path.join(dir,id+'-'+view+'.jpg'),quality:92});
      }
      await page.evaluate(()=>{paused=false;quitToHome()});
      if(id==='w11'||id==='w16'){
        await page.evaluate(()=>{
          pickMap(APEX_MAPS.LIST.findIndex(m=>m.id==='singapore'));
          $('opponents').value='solo';init();cd=900;setCam(0);
        });
        await page.waitForTimeout(750);
        await page.screenshot({path:path.join(dir,id+'-night.jpg'),quality:94});
        await page.evaluate(()=>quitToHome());
      }
    }
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
