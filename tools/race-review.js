// node tools/race-review.js with the game served on :8000 and OUT outside the checkout.
const {chromium}=require('playwright-core'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.APEX_BROWSER});
 try{
  const p=await b.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'});
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  p.on('console',m=>{if(m.type()==='error'&&m.text().includes('WebGL'))errors.push(m.text())});
  p.setDefaultTimeout(120000);
  const shot=id=>p.screenshot({path:path.join(process.env.OUT,'race-'+id+'.png')});
  await p.goto('http://127.0.0.1:8000/',{waitUntil:'domcontentloaded'});
  const ready=()=>p.waitForFunction(()=>typeof S!=='undefined'&&!Loading.active);
  await ready();await p.click('#settingsBtn');await p.click('button[data-tab="HUD"]');
  await p.getByLabel('Circuit map view').selectOption('follow');
  await shot('settings');
  await p.reload({waitUntil:'domcontentloaded'});await ready();
  assert.equal(await p.evaluate(()=>Graphics.prefs.mapView),'follow');
  await p.evaluate(()=>{
   window.startCheck=(car,map,mode,quality)=>{
    if(S!=='menu')quitToHome();setMode(mode==='split');pick(car);pickMap(map);
    if(mode==='split')pickP2(car);
    $('opponents').value=mode==='solo'?'solo':'ai';
    Graphics.prefs.quality=quality;Graphics.save('quality');init();S='race';paused=true;
    setCam(CAM_CHASE);MIR.single=MIR.p1=MIR.p2=true;
   };
   window.drawCheck=()=>{
    renderer.info.reset();for(const c of cars)syncModel(c,.016);
    clock+=.2;updateHUD();render(1/60);
   };
   window.accelerate=(v,c=pl)=>{
    c.vx=v*Math.cos(c.a);c.vz=v*Math.sin(c.a);c.vf=c.spd=v;
   };
   window.runInput=(frames,st,br,hb,th=br?0:1)=>{
    for(let k=0;k<frames;k++){
     const before=pl.vf;
     phys(pl,STEP,{th,st,br,hb});Dynamics.telemetry(pl,STEP,before);trk(pl,STEP);fx(pl);
     if(k%2)updateParts(2*STEP);
    }
    drawCheck();
   };
  });
  console.log(await p.evaluate(()=>{
   startCheck(0,0,'grid','High');
   const names=new Set(cars.map(c=>c.name)),lamps=new Set(cars.map(c=>c.m.rain));
   if(names.size!==32||lamps.size!==32||new Set(cars.map(c=>c.m.group)).size!==32)throw Error('shared driver state');
   for(const c of cars){
    const m=c.m;
    if((c.spec.electric?m.outlets.length:!m.outlets?.length)||m.distant.children[1].material!==m.rain||!m.midCar.children.some(o=>o.material===m.rain))throw Error('missing geometry '+m.carId);
    accelerate(5,c);
    for(const [br,hb,vl,vf,want] of [[1,false,0,5,true],[0,false,0,-2,true],[0,true,0,0,true],[0,false,6,30,true],[0,false,0,12,false]]){
     phys(c,STEP,{th:0,st:0,br,hb});c.vl=vl;c.vf=vf;c.spd=Math.abs(vf);fx(c);
     if(c.lit!==want||m.rain.color.getHex()!==(want?0xff1831:0x820818))throw Error('lamp '+m.carId);
    }
    for(let gear=1;gear<=Math.min(7,c.spec.gears.length);gear++){
     Object.assign(c,{gear,vf:58,st:0,load:1,rpm:c.spec.limit*.9});exhaustPulse(c,STEP);
     if(!!c.burst!==(!c.spec.electric&&gear>=3))throw Error('exhaust '+m.carId+' '+gear);
    }
   }
   return POOL_A.map(c=>[c.carId,c.outlets.length,c.distant.children[1].geometry.attributes.position.count/6]);
  }));
  await p.evaluate(()=>{startCheck(1,0,'solo','High');accelerate(58);runInput(9,0,0,false)});
  await shot('flame');
  await p.evaluate(()=>{runInput(18,0,1,false)});
  await shot('brake');
  console.log('drift',await p.evaluate(()=>{runInput(72,.82,0,true);if(parts.length<20||!skN)throw Error("no drift effects");return {n:parts.length,skN,slip:pl.vl,hb:pl.hb,pos:[pl.x,pl.z],latest:parts.at(-1),l:pl.lw,points:particleCount,geometry:pGeo.drawRange}}));
  await shot('slide');
  await p.evaluate(()=>{
   const f=Math.cos(pl.a),g=Math.sin(pl.a);
   camera.position.set(pl.x+6*f-7*g,carY(pl)+1.8,pl.z+6*g+7*f);
   camera.lookAt(pl.x-2*f,carY(pl)+.65,pl.z-2*g);renderer.render(scene,camera);
  });
  await shot('smoke');
  await p.evaluate(()=>{
   startCheck(3,0,'grid','High');
   const a=cars[10],b=cars[11];
   for(const [c,d,v] of [[a,7,48],[b,11,12]]){
    c.a=pl.a;c.idx=pl.idx;c.x=pl.x+Math.cos(c.a)*d;c.z=pl.z+Math.sin(c.a)*d;accelerate(v,c)
   }
   collide();updateParts(.085);drawCheck();
   if(!parts.some(o=>o.type===1))throw Error('missing contact');
  });
  await shot('impact');
  await p.evaluate(()=>{
   for(const c of cars){c.done=true;c.finishT=65+c.slot;order.push(c)}
   endRace();renderResults();render(.016);
   if($('table').children.length!==32||ord[20]!=='21st'||ord[31]!=='32nd')throw Error('rankings');
   $('table').scrollTop=$('table').scrollHeight;
  });await shot('result');
  const viewports=[[640,360],[844,390],[1024,560],[1366,768],[1920,1080],[2560,1080],[1280,720],[1366,768]];
  for(const [i,[width,height]] of viewports.entries()){
   await p.setViewportSize({width,height});
   console.log(await p.evaluate(i=>{
    const mode=['solo','grid','split','grid','solo','split','grid','split'][i];
    startCheck([0,7,3,9,6,10,11,2][i],i,mode,Graphics.presets[i%5]);
    if(cars.length!==(mode==='solo'?1:32))throw Error('grid size');
    for(const c of cars){
     if(Math.abs(c.lat)+c.spec.width*.5>windowWidth(c.idx))throw Error('off road spawn '+activeMap.id+' '+c.slot);
     if(cars.some(o=>o!==c&&Math.hypot(o.x-c.x,o.z-c.z)<5.5))throw Error('overlap');
    }
    function windowWidth(j){return width[j]}
    if(pl2){pl2.a+=.36;setCam(CAM_COCKPIT)}
    K.KeyW=K.ArrowUp=1;for(let k=0;k<24;k++)step(STEP);
    drawCheck();drawCheck();
    for(const selector of ['.dial','#map','#map2','#hl','#hr','#hl2','#hr2']){
     for(const el of document.querySelectorAll(selector)){
      const r=el.getBoundingClientRect();if(!r.width)continue;
      if(r.left<0||r.right>innerWidth+1||r.bottom>innerHeight+1||r.top<0)throw Error('clip '+selector);
     }
    }
    for(const c of [pl,pl2].filter(Boolean)){
     const n=c===pl?'':'2';
     if(+$('sp'+n).textContent!==Math.round(c.spd*3.6)||$('gear'+n).textContent!==String(c.gear)||parseInt($('rpm'+n).textContent)!==Math.round(c.rpm))throw Error('instruments '+[c.spd,c.gear,c.rpm,$('gear'+n).textContent]);
    }
    if(pl2&&$('map').toDataURL()===$('map2').toDataURL())throw Error('duplicate maps');
    return [activeMap.id,cars.length,Graphics.level(),camera.far,scene.fog.far,MIR.on,renderer.info.render.calls];
   },i));await shot('view'+i);
  }
  assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
