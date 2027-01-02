'use strict';
// Run with a local HTTP server on :8000 and playwright-core + three r128 on NODE_PATH.
// An isolated browser profile keeps the developer's saves and network services untouched.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const out=path.join(os.tmpdir(),'apex-qa','world','solo-v58');fs.mkdirSync(out,{recursive:true});
const mode=process.argv[2]||'flow';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.APEX_BROWSER,args:['--disable-background-timer-throttling']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'}),errors=[];
  page.on('requestfailed',r=>console.error('Request failed',r.url(),r.failure()?.errorText));
  page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
  page.on('console',m=>{if(m.type()==='error'||m.type()==='warning'&&/webgl|THREE\./i.test(m.text())){console.error(m.location().url,m.text());errors.push(m.text())}});
  // The Windows Python HTTP/1.0 listener has a small accept queue.
  // Serialize picker thumbnail requests, preserving real HTTP failures.
  let thumbnails=Promise.resolve();
  await page.route('**/*',r=>{
   const url=new URL(r.request().url());
   if(url.pathname.endsWith('/three.min.js'))return r.fulfill({path:require.resolve('three'),contentType:'application/javascript'});
   if(url.origin!=='http://127.0.0.1:8000')return r.fulfill({body:'',contentType:'application/javascript'});
   if(url.pathname.startsWith('/assets/')&&url.pathname.endsWith('.svg')){
    const pending=thumbnails.then(async()=>{
     const response=await r.fetch();
     if(!response.ok())errors.push(response.status()+' '+url.pathname);
     await r.fulfill({response});await response.dispose()
    });
    thumbnails=pending.catch(e=>{errors.push(e.message);return r.abort()});
    return thumbnails
   }
   return r.continue()
  });
  page.setDefaultTimeout(45000);
  const snap=async name=>page.screenshot({path:path.join(out,name+'.jpg'),quality:89});
  const ready=async()=>page.waitForFunction(()=>!Loading.active&&window.Garage&&$('loading').hidden);
  await page.goto('http://127.0.0.1:8000/',{waitUntil:'domcontentloaded'});
  await ready();
  const gpu=await page.evaluate(()=>Graphics.stats.renderer);
  console.log(browser.version(),gpu);
  page.on('dialog',d=>{errors.push(d.message());return d.dismiss()});
  async function start(rivals='ai'){
   await page.evaluate(r=>{
    $('opponents').value=r;syncSplitAiUI();pickMap(WORLD_INDEX);
    const visible=[...$('gridSetup').children].filter(el=>el.getClientRects().length).map(el=>el.id);
    if(visible.join()!=='chooseMap,goBtn'||$('goBtn').textContent!=='New drive')throw Error('World controls '+visible)
   },rivals);
   await page.click('#goBtn');
   await page.waitForFunction(()=>!Loading.active&&world&&S!=='menu');
   await page.evaluate(()=>{
    paused=true;while(S==='count')step(STEP);render(.016);
    if(cars.length!==1||pl!==cars[0]||models.filter(Boolean).length!==1||!world.traffic.length||
       !$('rk').parentElement.hidden||!soloRace())throw Error('Expected only the player and civilian traffic')
   });
  }
  if(mode==='solo'){
   await page.setViewportSize({width:1006,height:599});
   await page.evaluate(()=>{
    localStorage['apex.world.1.ai']='old race';localStorage['apex.world.1.solo']='old drive';
    $('opponents').value='ai';syncSplitAiUI();pickMap(WORLD_INDEX);
    for(const id of ['worldMode','worldPreview','worldNav','worldAtlas','worldPlace','worldAlert','continueWorld'])
     if($(id))throw Error('Obsolete control '+id)
   });
   await page.waitForTimeout(350);await snap('garage');
   await start();
   await page.keyboard.press('g');
   for(const [name,m] of [['coast',-25],['dubai',8520],['summit',199960]]){
    await page.evaluate(m=>{
     if(document.querySelector('dialog[open]'))throw Error('Unexpected dialog');
     $('lights').textContent='';setCam(CAM_CHASE);
     pl.idx=station(m);pl.metres=m;pl.travel=1;respawn(pl);
     world.view.stream(pl);syncModel(pl);resetCameras();lastMapFrame=-1;updateHUD();renderer.info.reset();render(.016);
     if($('rk').getBoundingClientRect().width||$('msg').textContent)throw Error('Unexpected rank or message');
     if(world.view.live.size===0)throw Error('Missing scene');
     for(const group of world.view.live.values())group.traverse(o=>{
      if(o.userData.gantry==='gantry'+world.START||o.userData.gantry==='gantry'+world.FINISH)throw Error('Endpoint board')
     })
    },m);
    await snap(name)
   }
   await page.evaluate(()=>{
    if(!$('loginPrompt').hidden)throw Error('Sign-in reminder on World');
    for(let i=0;i<1300;i++)step(STEP);
    toggleSettings(true)
   });
   await page.click('#restartRaceBtn');
   await page.waitForFunction(()=>!Loading.active&&S==='race'&&raceT<2);
   assert.deepEqual(await page.evaluate(()=>[Journey.remaining(pl),cars.length,world.traffic.length>0]),['200.0',1,true]);
   await page.evaluate(()=>{Journey.suspend();quitToHome()});
   await page.reload({waitUntil:'domcontentloaded'});await ready();await start();
   assert.deepEqual(await page.evaluate(()=>{
    const fresh=[Journey.remaining(pl),raceT<1,localStorage['apex.world.1.ai'],localStorage['apex.world.1.solo']];
    quitToHome();pickMap(0);
    return [...fresh,$('opponents').value,$('opponents').disabled,$('diffLabel').disabled,$('goBtn').textContent]
   }),['200.0',true,'old race','old drive','ai',false,false,'Start race']);
   await page.click('#goBtn');await page.waitForFunction(()=>!Loading.active&&S!=='menu');
   assert.deepEqual(await page.evaluate(()=>[cars.length,$('rk').parentElement.hidden]),[32,false]);
   console.log('Fresh solo drive, no notices or prompts, no endpoint boards, untouched old saves and circuit AI restored')
  }
  if(mode==='drive'){
   await start('solo');
   // Feed inputs to the player's normal 120 Hz integration. Run every physics
   // tick on a clear road. Civilian interactions are tested separately.
   await page.evaluate(()=>{
    window.qa={resets:0,jumps:0,max:0,spots:0,seen:0};
    if(!world.traffic.some(o=>o.metres>165000&&o.travel<0))throw Error('no oncoming alpine traffic');
    world.traffic.length=0;pl.routeChoice=0;
    const old=respawn;
    respawn=c=>{qa.resets++;old(c)};
    Object.assign(pl,tuneAI(AI_CFG[0]||AI_SPEC[0]));
    playerInput=()=>ai(pl,STEP)
   });
   for(let km=1;km<=200;km++){
    const row=await page.evaluate(km=>{
     const start=raceT;
     while(S==='race'&&pl.metres<km*1000&&raceT<start+110){
      const old=pl.metres,x=pl.x,z=pl.z;step(STEP);
      // Station is held during off-road travel. Test the actual trajectory,
      // including re-entry, and independently bound station changes on asphalt.
      if(Math.hypot(pl.x-x,pl.z-z)>5||qa.paved&&pl.onTrack&&Math.abs(pl.metres-old)>5)qa.jumps++;
      qa.paved=pl.onTrack;
      qa.max=Math.max(qa.max,Math.abs(pl.lat));
      qa.seen|=1<<world.district[pl.idx];
      if(pl.recovering>0)throw Error('unexpected recovery at '+old)
     }
     world.view.stream(pl);for(const c of cars)syncModel(c);
     updateHUD();renderer.info.reset();render(.016);qa.spots=Math.max(qa.spots,world.view.live.size);
     return [S,raceT,pl.metres,pl.idx,pl.spd,order.length,qa,renderer.info.memory]
    },km);
    if(km%10===0||row[2]<km*1000)console.log(km,JSON.stringify(row));
    assert.ok(row[2]>=km*1000);
    if(km%20===0)await snap('drive'+km);
   }
   assert.ok(await page.isVisible('#summitCard'));
   assert.match(await page.innerText('#summitCard'),/8,000/);
   await snap('celebration');await page.click('#summitResults');
   const finish=await page.evaluate(()=>{
    return {state:S,order:order.length,place:order.indexOf(pl)+1,time:pl.finishT,slide:world.sim.events[1],qa}
   });
   console.log(finish);assert.equal(finish.state,'end');assert.equal(finish.qa.seen,2097151);
   assert.equal(finish.qa.resets,0);assert.equal(finish.qa.jumps,0);
   assert.ok(finish.time>finish.slide&&finish.slide>0);
   await snap('results');
   await page.click('#worldExplore');
   await page.evaluate(()=>{
    pl.planIndex=-1;pl.routeChoice=0;
    playerInput=()=>ai(pl,STEP)
   });
   for(let km=199;km>=0;km--){
    const row=await page.evaluate(km=>{
     const start=raceT;
     while(S==='race'&&pl.metres>km*1000&&raceT<start+120)step(STEP);
     if(pl.recovering>0)throw Error('unexpected return recovery at '+pl.metres);world.view.stream(pl);syncModel(pl);updateHUD();renderer.info.reset();render(.016);
     return [S,raceT,pl.metres,pl.idx,pl.spd,pl.travel,world.view.live.size,renderer.info.memory]
    },km);
    if(km%20===0||row[2]>km*1000)console.log('return',km,row);
    assert.ok(row[2]<=km*1000);assert.equal(row[0],'race');
   }
   assert.ok(await page.evaluate(()=>pl.exploring&&cars.length===1));await snap('return');
  }
  if(mode==='flow'){
   const settings=await page.evaluate(()=>{
    const a=Graphics.prefs.mapView;
    pickMap(WORLD_INDEX);
    const on=()=>[$('condition').disabled,$('lapCount').disabled,$('mapStyle').disabled,$('mapStyle').value];
    const locked=on();
    setMode(true);const split=$('m'+WORLD_INDEX).hidden&&selectedMap!==WORLD_INDEX;
    setMode(false);const other=on();
    return {a,locked,other,split}
   });
   console.log(settings);assert.deepEqual(settings.locked,[true,true,true,'follow']);
   assert.deepEqual(settings.other,[false,false,false,settings.a]);assert.ok(settings.split);
   await start('solo');
   const branch=await page.evaluate(()=>{
    const result=[];
    for(const b of world.branches){
     pl.idx=b.join;pl.metres=b.m;respawn(pl);
     const follow=(idx,dir)=>{
      [pl.x,pl.z]=P[idx];pl.a=T[idx]+(dir===1?0:Math.PI);
      pl.vx=dir*Math.cos(T[idx])*6;pl.vz=dir*Math.sin(T[idx])*6;pl.vf=pl.spd=6;
      trk(pl,STEP);
      if(Math.abs(pl.metres-arc[idx])>10)throw Error('incorrect progress at '+idx+' → '+pl.idx);
     };
     for(let i=b.first+1;i<b.last;i++)follow(i,1);
     const end=pl.idx;follow(b.last-2,-1);respawn(pl);
     const aligned=Math.cos(pl.a-T[pl.idx])<-.99;pl.idx=b.last-2;
     for(let i=b.last-3;i>=b.first;i--)follow(i,-1);
     follow(b.join-1,-1);result.push([b.name,end===b.last-1,aligned,pl.idx===b.join-1]);
    }
    return result
   });
   console.log(branch);assert.ok(branch.every(a=>a.slice(1).every(Boolean)));
   await page.evaluate(()=>{
    const b=world.branches[5];pl.idx=b.last-2;pl.travel=-1;pl.metres=b.m;respawn(pl);
    for(let i=0;i<1200;i++)step(STEP);
    if(Math.abs(Number(Journey.remaining(pl))-world.guide(pl.idx).metres/1000)>.06||raceT<9.99)throw Error('jetty clock');
   });
   assert.ok(await page.evaluate(()=>!Object.keys(localStorage).some(k=>k.startsWith('apex.world.'))));
   await page.evaluate(()=>{
    for(const m of [0,168840,179800,181160,197420,199999]){
     pl.idx=station(m);pl.metres=m;respawn(pl);
     if(arc[pl.idx]>m||Math.abs(arc[pl.idx]-m)>4)throw Error('wrong reset '+m);
     step(STEP);
     if(pl.done)throw Error('reset finished race')
    }
    pl.idx=station(184540);pl.metres=184540;respawn(pl);
    for(let i=0;i<472;i++)step(STEP);
   });
   assert.ok(await page.evaluate(()=>world.sim.events[1]>0));
   const end=await page.evaluate(()=>{
    // The jetty test used a reverse heading. Restore the outbound approach.
    pl.gates=WorldSim.gates.length;pl.idx=station(199996);pl.metres=199996;pl.travel=1;respawn(pl);pl.vx=pl.spd=pl.vf=68;
    for(let i=0;i<32;i++)step(STEP);
    if(S!=='summit')throw Error(JSON.stringify([S,pl.metres,pl.a,pl.travel,pl.gates,pl.recovering,pl.airborne]));
    return order.length
   });
   assert.equal(end,1);await page.click('#summitResults');assert.equal(await page.evaluate(()=>S),'end');
   await page.click('#worldExplore');
   await page.evaluate(()=>{
    paused=true;
    pl.vx=-35;pl.vf=pl.spd=35;
    for(let i=0;i<500;i++)step(STEP);
    if(pl.done||S!=='race'||pl.metres>200000)throw Error('exploration finish')
   });
   assert.ok(await page.evaluate(()=>pl.exploring&&!Object.keys(localStorage).some(k=>k.startsWith('apex.world.'))));
   await page.evaluate(()=>{quitToHome();pickMap(0);$('opponents').value='solo';startRace()});
   await page.waitForFunction(()=>S==='race'&&!Loading.active);
   assert.deepEqual(await page.evaluate(()=>[!!world,activeMap.id,$('lap').previousElementSibling.textContent]),[false,'classic','Lap']);
  }
  if(mode==='perf'){
   {
    await start();
    for(const m of [0,4300,8360,82000,128500,180700,184700]){
     console.log('solo',m,await page.evaluate(async m=>{
      pl.idx=station(m);pl.metres=m;respawn(pl);pl.metres=m;step(STEP);
      setCam(CAM_COCKPIT);MIR.single=true;
      paused=false;resetFrameClock();
      const t=performance.now(),frames=[],calls=[],triangles=[];
      let previous=lastDraw;
      while(frames.length<120&&performance.now()-t<20000){
       await new Promise(requestAnimationFrame);
       if(lastDraw!==previous){
        frames.push(lastDraw-previous);previous=lastDraw;
        calls.push(renderer.info.render.calls);triangles.push(renderer.info.render.triangles)
       }
      }
      paused=true;
      frames.splice(0,20);if(!MIR.on||frames.length!==100)throw Error('missing mirrors or samples at '+m);
      const fps=+(1000*frames.length/frames.reduce((n,ms)=>n+ms,0)).toFixed(1);
      frames.sort((a,b)=>a-b);
      const pct=q=>+frames[Math.min(frames.length-1,Math.floor(q*frames.length))]?.toFixed(1);
      return [frames.length,pct(.5),pct(.95),pct(.99),pct(1),Math.max(...calls),Math.max(...triangles),renderer.info.memory,Graphics.level(),Graphics.stats.target,renderer.shadowMap.enabled,fps]
     },m))
    }
    await page.evaluate(()=>quitToHome());
   }
  }
  if(mode==='controls'){
   await start('solo');
   const checks=await page.evaluate(()=>{
    const pad={id:'Test pad',index:0,mapping:'standard',connected:true,axes:[0,0,0,0],
     buttons:Array.from({length:17},()=>({value:0,pressed:false}))};
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});
    function run(n){
     for(let i=0;i<n;i++){GAMEPAD.poll(STEP);step(STEP)}
    }
    pad.buttons[7].value=1;run(100);const initial=pl.spd;
    pad.axes[0]=.6;run(10);const steering=playerInput().st;
    pad.buttons[7].value=0;pad.buttons[6].value=1;pad.axes[0]=0;run(35);
    const braking=pl.spd<initial;
    pad.buttons[6].value=0;pad.buttons[5].value=1;run(1);renderer.info.reset();render(.016);
    const rear=GAMEPAD.state.buttons.look;
    pad.buttons[5].value=0;pad.buttons[4].value=1;run(1);renderer.info.reset();render(.016);
    pad.buttons[4].value=0;run(1);
    const cockpit=camStates[0].mode===CAM_COCKPIT;
    delete navigator.getGamepads;GAMEPAD.poll(STEP);
    const disconnected=!GAMEPAD.state.connected;
    const car=world.traffic.find(o=>o.kind==='sedan'&&o.metres>5000&&o.metres<11000);
    pl.idx=car.idx;pl.metres=car.metres;respawn(pl);
    const gap=(car.spec.length+pl.spec.length)*.5-.18;pl.x=car.x-gap*Math.cos(car.a);pl.z=car.z-gap*Math.sin(car.a);pl.a=car.a;
    pl.idx=car.idx;pl.groundY=car.groundY;pl.vx=42*Math.cos(pl.a);pl.vz=42*Math.sin(pl.a);pl.spd=pl.vf=42;
    step(STEP);const contact=$('msg').textContent;
    const orderOK=cars.length===1&&order.length===0;
    if(pl.damage||pl.dents||pl.fire||!car.dents)throw Error('incorrect impact recipient');init();paused=true;while(S==='count')step(STEP);pl.idx=station(184528);pl.metres=184528;respawn(pl);
    for(let i=0;i<600;i++)step(STEP);
    renderer.info.reset();render(.016);const slow=world.sim.forecast(pl,{}).slide;
    return {initial,steering,braking,rear,cockpit,disconnected,contact,orderOK,slow}
   });
   console.log(checks);
   assert.ok(checks.initial>6&&checks.steering>.2&&checks.braking&&checks.rear&&checks.cockpit&&checks.disconnected);
   assert.ok(!checks.contact&&checks.orderOK&&checks.slow>0);
  }
  if(mode==='stress'||mode==='tiers'){
   const count=Number(process.env.WORLD_FRAMES||600),reps=Number(process.env.WORLD_RUNS||(mode==='stress'?3:1));
   const cases=mode==='stress'?['grid','city','forest','viaduct','storm','avalanche','fire','aurora']:['Auto','Low','Medium','High','Epic','Ultra'];
   const results=[];
   for(const title of cases){
    await start();
    for(let rep=0;rep<reps;rep++){
     const log=await page.evaluate(async ({title,count,rep,tiers})=>{
      if(rep){init();paused=true;while(S==='count')step(STEP)}
      Graphics.prefs.quality=tiers?title:'Auto';Graphics.save('quality');Graphics.begin();
      const m={city:8352,forest:79000,viaduct:179800,storm:108800,avalanche:184934,fire:96000,aurora:184300}[title];
      if(m){
       pl.idx=station(m);pl.metres=m;respawn(pl);
       if(title==='forest'){
        pl.routeChoice=0;Object.assign(pl,tuneAI(AI_CFG[0]||AI_SPEC[0]));
        playerInput=()=>world.sim.drive(pl)
       }
       if(title==='fire'){
        const sim=world.sim;
        const car=sim.spawn('suv',887,pl.idx+2,1,0,3.3);
        car.fire=.85;car.wreck=true;car.wreckTime=-60;sim.traffic.push(car)
       }
      }
      setCam(CAM_COCKPIT);MIR.single=true;resetCameras();
      const cold=performance.now();
      world.view.stream(pl);syncModel(pl);renderer.info.reset();render(.016);
      const build=performance.now()-cold;
      paused=false;resetFrameClock();
      let prev=lastDraw;
      const raw=[],begin=performance.now();
      while(raw.length<count+30&&performance.now()-begin<120000){
       await new Promise(requestAnimationFrame);
       if(S!=='race'||RaceHealth.blocked)throw Error(title+' interrupted '+S);
       if(lastDraw===prev)continue;
       prev=lastDraw;
       const s=Graphics.stats;
       raw.push([s.frameMs,s.calls,s.triangles,s.geometries,s.textures,world.view.live.size,world.view.tiles.size,
        Journey.voices(),s.level,s.scale,s.target,Graphics.worldBudget().q,world.view.poolSize(),+renderer.shadowMap.enabled])
      }
      paused=true;
      if(!MIR.on||raw.length!==count+30||raw.some(r=>!Number.isFinite(r[0])||!r[1]||!r[2]))throw Error('missing mirrors or samples '+title+' '+raw.length);
      return {title,rep,build,raw,metres:pl.metres}
     },{title,count,rep,tiers:mode==='tiers'});
     results.push(log);fs.writeFileSync(path.join(out,mode+'.json'),JSON.stringify(results));
     const warm=log.raw.slice(30),stats=warm[0].map((_,i)=>warm.map(v=>v[i]).sort((a,b)=>a-b));
     const pct=(i,q)=>+stats[i][Math.ceil(q*count)-1].toFixed(2);
     console.log(JSON.stringify({title,rep,build:Math.round(log.build),metres:Math.round(log.metres),
      ms:[.5,.95,.99,1].map(p=>pct(0,p)),miss:[16.7,33.3].map(x=>stats[0].filter(m=>m>x).length),
      calls:[pct(1,.5),pct(1,1)],tri:[pct(2,.5),pct(2,1)],peak:stats.slice(3).map(a=>a.at(-1)),min:stats.slice(8).map(a=>a[0])}));
    }
    await page.evaluate(()=>{quitToHome()});
    await page.reload({waitUntil:'domcontentloaded'});await ready()
   }
  }
  if(mode==='incidents'){
   await start();
   const live=await page.evaluate(()=>{
    setMute(false);$('lights').textContent='';
    pl.idx=station(608);pl.metres=608;respawn(pl);
    const sim=world.sim,sedan=sim.spawn('sedan',801,pl.idx+1,1,0,0);
    sim.traffic.push(sedan);
    const gap=(sedan.spec.length+pl.spec.length)/2+.2;
    sedan.x=pl.x+gap*Math.cos(pl.a)-.54*Math.sin(pl.a);sedan.z=pl.z+gap*Math.sin(pl.a)+.54*Math.cos(pl.a);
    sedan.a=pl.a;sedan.groundY=pl.groundY;pl.vx=65*Math.cos(pl.a);pl.vz=65*Math.sin(pl.a);pl.vf=pl.spd=65;
    for(let i=0;i<6;i++)step(STEP);
    world.view.stream(pl);resetCameras();setCam(CAM_CHASE);
    paused=false;syncModel(pl);updateHUD();renderer.info.reset();render(.016);paused=true;
    return [pl.spd,pl.m.crush?.size||0,Journey.voices(),sedan.damage,sedan.lift,sedan.spin,sedan.fire,particleCount,pl.damage||0]
   });
   console.log('impact',live);await snap('incident');
   const view=await page.evaluate(()=>{
    const o=world.traffic.at(-1);
    $('lights').textContent='';
    for(let i=0;i<20;i++)step(STEP);
    syncModel(pl);renderer.info.reset();render(.016);
    const xyz=pGeo.attributes.position;
    const p=new THREE.Vector3().fromBufferAttribute(xyz,particleCount-1);
    return [o.x,o.z,o.groundY,o.fire,particleCount,points.visible,pMat.uniforms.scale.value,p.toArray(),p.project(camera).toArray()]
   });
   console.log('Target',view);await snap('flames');
   assert.equal(await page.evaluate(()=>pGeo.drawRange.count),view[4]);
   // Three continuous wind layers plus the burning civilian.
   assert.ok(live[0]>61&&!live[1]&&live[2]===4&&live[3]>.4&&live[4]>0&&live[5]&&live[6]&&live[7]>20&&!live[8]);
   assert.equal(await page.evaluate(()=>{setMute(true);renderer.info.reset();render(.016);return Journey.voices()}),0);
   assert.equal(await page.evaluate(()=>$('msg').textContent),'');
   const results=await page.evaluate(()=>{
    const out=[];
    for(const [m,l] of [[4800,-20],[65600,-63],[800,-95]]){
     Object.assign(pl,{idx:station(m),metres:m,airborne:false});respawn(pl);
     [pl.x,pl.z]=world.at(pl.idx,l);step(STEP);
     const pending=pl.recovering;
     for(let i=0;i<98;i++)step(STEP);
     out.push([m,pending,pl.recoveries,pl.onTrack,!$('msg').textContent,S,!pl.damage&&!pl.fire])
    }
    return out
   });
   console.log('recovery',results);
   for(const [i,r] of results.entries())assert.ok(r[1]>0&&r[2]===i+1&&r[3]&&r[4]&&r[5]==='race'&&r[6]);
   await page.evaluate(()=>quitToHome());
   assert.equal(await page.evaluate(()=>Journey.voices()),0)
  }
  if(mode==='phase1'){
   await start('solo');
   const folder=path.join(out,'phase1-'+(process.argv[3]||'local'));
   fs.mkdirSync(folder,{recursive:true});
   for(const [name,m,t] of [['start',0,0],['beach',218,20],['bridge',4272,90],['skyline',7660,140],['approach',7780,145],
    ['red',8356,21],['green',9940,9],['street',10000,18],['lorry',4940,50],['cars',8112,90],
    ['solid',8140,61],['break',8180,72],['impact',608,12]]){
    console.log(name,await page.evaluate(([name,m,t])=>{
     const sim=world.sim;
     sim.traffic.length=0;$('lights').textContent='';
     Object.assign(pl,{idx:station(m),metres:m,travel:1,airborne:false,recovering:0,fade:0});respawn(pl);
     if(name==='street'){
      pl.idx=world.branches[10].mid-13;[pl.x,pl.z]=P[pl.idx];pl.a=T[pl.idx];pl.metres=arc[pl.idx]
     }
     const add=(kind,d,l,dir=1)=>sim.traffic.push(sim.spawn(kind,801+sim.traffic.length,station(m+d),dir,0,l));
     if(name==='cars'||name==='bridge'||name==='red'||name==='green'||name==='approach'){
      add('suv',name==='cars'?12:20,4.6);add('coupe',28,-1.8,-1);add('coach',60,-4.6,-1);
      add('pickup',48,4.6);add('sedan',88,1.7);add('lorry',124,-4.6,-1)
     }
     if(name==='lorry'){add('lorry',16,4.6);add('truck',20,-4.6,-1);add('van',52,1.7)}
     if(name==='beach'){add('sedan',24,-2.15,-1);add('pickup',92,2.1)}
     if(name==='solid'||name==='break'){
      const target=name==='solid'?'tower':'lamp';
      let p;
      for(let i=pl.idx;i<pl.idx+36&&!p;i++)p=world.terrain.obstacles(...world.at(i,target==='lamp'?10:32))?.find(q=>q.type===target&&q.s===1);
      if(!p)throw Error('missing '+target);
      const d=p.b+pl.spec.length*.5-.075;
      Object.assign(pl,{x:p.x+p.sin*d,z:p.z-p.cos*d,a:p.a+Math.PI/2,groundY:p.y,vx:-p.sin*28,vz:p.cos*28,spd:28,vf:28,idx:p.i,onTrack:false});
      sim.track(pl);
      if(pl.fire||pl.dents||(name==='solid'?pl.vf>=0:!sim.broken[p.id]))throw Error('contact '+name+' '+pl.vf);
      const ticks=name==='solid'?8:23;
      for(let k=0;k<ticks;k++)step(STEP)
     }
     if(name==='impact'){
      const sedan=sim.spawn('sedan',800,pl.idx+1,1,0,0);sim.traffic.push(sedan);
      const gap=(sedan.spec.length+pl.spec.length)/2+.2;
      sedan.x=pl.x+gap*Math.cos(pl.a)-.54*Math.sin(pl.a);sedan.z=pl.z+gap*Math.sin(pl.a)+.54*Math.cos(pl.a);
      sedan.a=pl.a;sedan.groundY=pl.groundY;pl.vx=65*Math.cos(pl.a);pl.vz=65*Math.sin(pl.a);pl.vf=pl.spd=65;
      for(let i=0;i<12;i++)step(STEP);
      if(!sedan.fire||pl.fire||!sedan.dents?.length)throw Error('civilian impact')
     }
     raceT=t;world.view.stream(pl);setCam(CAM_CHASE);syncModel(pl);resetCameras();
     updateHUD();lastMapFrame=-1;drawMap();renderer.info.reset();render(.016);
     return [pl.vf,Graphics.level(),renderer.info.render.calls,renderer.info.render.triangles]
    },[name,m,t]));
    await page.screenshot({path:path.join(folder,name+'.jpg'),quality:94})
   }
  }
  if(mode==='visual'){
   await page.evaluate(()=>pickMap(WORLD_INDEX));await snap('preview');
   await start('solo');
   const folder=path.join(out,'phase2-'+(process.argv[3]||'local'));
   fs.mkdirSync(folder,{recursive:true});
   const shots=[['palm',240,200],['city',8170,1770],['gate',4290,412],['isles',16500,330],
    ['cape',22120,1080],['shore',33200,770],['mesa',49400,910],['green',70560,1100],['grove',81200,420],
    ['town',95000,1480],['ember',107800,1190],['valley',123020,970],['paris',128276,1820],['arc',128642,1870],['eiffel',128470,1870],
    ['seine',128800,1900],['concorde',130746,21],['cafe',132900,1920],['pass',141632,2170],['vortex',32620,720],
    ['falls',81266,1220],['spiral',191220,3000],['cloud-sea',196000,3250],['lake',161800,900],['bell',167340,810],
    ['hanging',172400,1610],['stair',180840,1210],['glacier',184340,1200],['gallery',185290,930],
    ['peak',199898,120],['aurora',175120,2020],['cloud',187256,1280],
    ['above',193500,1250],['lookout',199984,1050],['start',0,0],['signal',8336,16],['split',1092,43],
    ['storm',109200,230],['observatory',200020,800],['sign',1148,20],['crosswalk',8360,21],
    ['snow',181600,700],['rain-cockpit',108800,80],['museum',12120,0],['lanterns',93240,1050]];
   const alternatives=await page.evaluate(()=>world.branches.map(b=>['alt-'+String(b.id).padStart(2,'0'),arc[Math.floor(b.first+(b.last-b.first)*.36)],b.id*101,b.id]));
   shots.push(...alternatives);
   for(const [name,m,t,id] of shots.slice(Number(process.argv[4]||0))){
    console.log(name,await page.evaluate(([m,t,name,id])=>{
     $('lights').textContent='';
     pl.idx=id?world.branches[id-1].first+Math.round((m-world.branches[id-1].m)/4):station(m);pl.metres=m;pl.travel=1;pl.recovering=0;pl.airborne=false;respawn(pl);
     if(id&&world.branch[pl.idx]!==id)throw Error('branch camera '+id);
     const sim=world.sim;
     const state={tick:t*120,events:{}};
     const view=WorldSim.create(world,WorldRoad,Dynamics,[pl],state,{traffic:false});
     sim.forecast=view.forecast;raceT=t;
     world.view.stream(pl);setCam(name==='rain-cockpit'?CAM_COCKPIT:CAM_CHASE);syncModel(pl);resetCameras();
     updateHUD();lastMapFrame=-1;drawMap();renderer.info.reset();render(.016);
     if(name==='falls'||name==='seine'||name==='cloud-sea'||name==='spiral'||name==='eiffel'){
      const x=pl.x,z=pl.z,y=pl.groundY;
      if(name==='falls'){
       const i=world.station(81320),[u,v]=world.at(i,25);
       camera.position.set(x,y+3,z);camera.lookAt(u,y+18,v)
      }
      if(name==='seine'){camera.position.set(x-110,y+9,z+25);camera.lookAt(x+100,y+54,z+160)}
      if(name==='eiffel'){camera.position.set(x-8,y+3,z+8);camera.lookAt(x+420,y+84,z+128)}
      if(name==='spiral'||name==='cloud-sea'){
       const a=pl.a-Math.PI*.5,r=name==='spiral'?210:4;
       camera.position.set(x+r*Math.cos(a),y+(r===4?7:140),z+r*Math.sin(a));
       const b=name==='spiral'?pl.a:a;
       camera.lookAt(x+220*Math.cos(b),y-55,z+220*Math.sin(b))
      }
      sky.position.copy(camera.position);renderer.info.reset();Graphics.renderScene(camera)
     }
     if(name==='start'&&($('lap').textContent!=='200.0'||weather.wet))throw Error('start distance or weather');
     if(name==='rain-cockpit'){
      for(let n=0;n<60;n++){
       raceT+=1/60;renderer.info.reset();render(1/60)
      }
      if(!weather.wet||!weather.lens.layer.children[0].material.uniforms.frame.value)throw Error('missing lens')
     }
     if(name==='aurora'&&!(weather.sky.material.uniforms.aurora.value>.5))throw Error('missing aurora')
     return [renderer.info.render.calls,renderer.info.render.triangles,world.view.live.size,world.view.tiles.size]
    },[m,t,name,id]));
    await page.screenshot({path:path.join(folder,name+'.jpg'),quality:93})
   }
   // Keep a portable, offline contact sheet alongside the browser captures.
   const W=require('../world-road'),prefix=path.basename(folder);
   const captions={palm:'Morning shoreline',city:'Downtown boulevard',gate:'Bridge cables',isles:'Viaduct',
    cape:'Passing shower',shore:'Desert highway',mesa:'Red cliffs',green:'Canyon crossing',grove:'Forest road',town:'Machiya street',
    ember:'Mountain storm',valley:'Golden hour',paris:'Champs-Élysées',arc:'Arc de Triomphe',eiffel:'Eiffel Tower',
    seine:'Seine quay',concorde:'Place de la Concorde',cafe:'Evening cafés',pass:'Twilight ascent',vortex:'Dust vortex',
    falls:'Redwood Falls',spiral:'Spiral from above', 'cloud-sea':'Cloud ocean',lake:'Lakeside drive',bell:'Forest in rain',
    hanging:'High crossing',stair:'Stacked viaduct',glacier:'Glacier road',gallery:'Snow shed',peak:'Summit arch',aurora:'Northern lights',
    cloud:'Mist pass',above:'Sunrise climb',lookout:'Lookout',start:'Starting line',signal:'Stop line',split:'First fork',storm:'Rain on asphalt',
    observatory:'Observatory',sign:'Route sign',crosswalk:'Crosswalk',snow:'Snowfall','rain-cockpit':'Cockpit droplets',museum:'Museum Avenue',lanterns:'Lanterns'};
   const item=(file,title,sub)=>'<a href="'+file+'"><img loading="lazy" src="'+file+'" alt="'+title+'"><strong>'+title+'</strong><small>'+sub+'</small></a>';
   const section=(label,group)=>'<h2>'+label+'</h2><section>'+group.join('')+'</section>';
   function views(alternate){
    return shots.filter(s=>!!s[3]===alternate).sort((a,b)=>a[1]-b[1]).map(([name,m,t,id])=>
     item(prefix+'/'+name+'.jpg',id?W.loops[id-1].name:captions[name],W.region(m).name+' · '+(m/1000).toFixed(2)+' km'))
   }
   const extra=[['speed','Radial blur'],['incident','Civilian contact'],
    ['flames','Fire and sparks'],['celebration','Summit celebration'],['panorama','Summit panorama'],['results','Journey result']];
   const html=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Apex GP · Around the World</title>
    <style>body{color:#eef8ff;background:#09111b;font:16px system-ui;margin:auto;padding:4vw;max-width:1700px}
    h1{font-size:clamp(34px,5vw,72px);letter-spacing:-.04em;margin:0}p,small{color:#b6c9d6}
    section{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(350px,100%),1fr));gap:1.6rem 1rem}
    a{color:inherit;text-decoration:none}a:hover,a:focus{color:#58e2f7}img{width:100%;aspect-ratio:16/9;object-fit:contain;background:#050b11}
    strong,small{display:block;margin-top:4px}h2{font-size:24px;letter-spacing:-.02em;margin:2em 0 1em;border-top:1px solid #354856;padding-top:1em}</style>
    <h1>Around the World</h1><p>Sunrise Coast to Crown Peak · 200 km · 8,000 m ascent</p>
    <p>Edge on Intel UHD · Select any view to open the capture at full size. Route stills use staged positions and weather times.</p>`
    +section('The climb',views(false))+section('Alternate roads',views(true))
    +section('Driving and navigation',extra.filter(([name])=>fs.existsSync(path.join(out,name+'.jpg'))).map(([name,title])=>item(name+'.jpg',title,'Gameplay check')))+ '</html>';
   if(!errors.length)fs.writeFileSync(path.join(out,'phase2-review.html'),html)
  }
  if(mode==='survey'){
   await start('solo');
   await page.setViewportSize({width:832,height:468});
   const points=[0,1480,3200,6480,7900,11500,13120,16120,18000,23600,29000,36000,43000,50400,58400,61600,64600,70800,81200,91600,96200,103800,111800,133200,161600,163600,168400,169900,173300,174200,179720,181200,185000,184660,184840,185280,193400,199800];
   const inspected=await page.evaluate(points=>{
    const findings=[];let samples=0;
    const survey=[...new Set([...Array.from({length:200},(_,i)=>i*1000),...points,...WorldRoad.regions.map(r=>r.start),...WorldRoad.bridges.flat(),...WorldRoad.tunnels.flat()])].sort((a,b)=>a-b);
    for(const m of survey){
     pl.idx=station(m);pl.metres=m;respawn(pl);pl.metres=m;step(STEP);
     world.view.stream(pl);syncModel(pl);
     for(const mode of [CAM_CHASE,CAM_COCKPIT]){
      setCam(mode);updateHUD();renderer.info.reset();render(.016);samples++;
      const p=camera.position,ground=roadHeight(p.x,p.z,pl.idx);
      if(!Number.isFinite(ground)||p.y<=ground||p.y>ground+7.9||!renderer.info.render.calls)findings.push([m,mode,p.y-ground]);
      if(renderer.getContext().isContextLost())throw Error('context lost')
     }
    }
    return {samples,findings}
   },points);
   console.log(inspected);assert.equal(inspected.findings.length,0);
   await page.evaluate(()=>{init();paused=true;while(S==='count')step(STEP);$('lights').textContent=''});
   for(const m of [...points,...Array.from({length:25},(_,j)=>j+1)]){
    await page.evaluate(m=>{
     const b=m>0&&m<=25?world.branches[m-1]:null;
     pl.idx=b?b.last-10:station(m);pl.metres=arc[pl.idx];respawn(pl);
     world.view.stream(pl);setCam(CAM_CHASE);step(STEP);syncModel(pl);updateHUD();lastMapFrame=-1;drawMap();renderer.info.reset();render(.016)
    },m);
    await snap('station-'+m)
   }
   await page.evaluate(()=>{
    paused=true;pl.gates=WorldSim.gates.length;pl.idx=station(199996);pl.metres=199996;respawn(pl);
    pl.vx=pl.spd=pl.vf=78;
    for(let i=0;i<30;i++)step(STEP);
    if(S!=='summit')throw Error('missed finish');
    syncModel(pl);renderer.info.reset();render(.016);$('summitView').click();Journey.cinematic(6.8);render(.016)
   });
   await snap('panorama');
   await page.click('#worldSkip');await page.click('#worldExplore');
   await page.evaluate(()=>{renderer.info.reset();render(.016)});
   assert.ok(await page.evaluate(()=>pl.exploring&&pl.travel<0));
   await page.evaluate(()=>{quitToHome()});
   await start('solo');
   await page.evaluate(()=>{
    pl.gates=WorldSim.gates.length;pl.idx=station(199996);pl.metres=199996;respawn(pl);
    pl.vx=pl.spd=pl.vf=70;for(let i=0;i<30;i++)step(STEP);
    syncModel(pl);world.view.stream(pl);renderer.info.reset();render(.016)
   });
   await snap('summit-banner');await page.click('#summitDrive');
   const parked=await page.evaluate(()=>{
    const initial=pl.metres;for(let n=0;n<1200;n++)step(STEP);
    return [pl.exploring,pl.onTrack,pl.travel,pl.metres-initial,S]
   });
   console.log('Lookout',parked);assert.deepEqual(parked,[true,true,-1,0,'race']);
  }
  if(mode==='layout'){
   await start('ai');
   await page.evaluate(()=>{step(STEP);quitToHome()});
   for(const [width,height] of [[640,360],[844,390],[1024,560],[1366,768],[2560,1080]]){
    await page.setViewportSize({width,height});
    const report=await page.evaluate(()=>{
     const bad=[];
     function check(el){
      const b=el.getBoundingClientRect();
      if(!b.width)return;
      if(b.bottom>innerHeight+1||b.top<0||b.left<0||b.right>innerWidth+1||el.scrollWidth>el.clientWidth+3||el.scrollHeight>el.clientHeight+4)
       bad.push([el.id,Math.round(b.left),Math.round(b.bottom),el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight])
     }
     for(const el of $('gridSetup').children)check(el);
     $('chooseMap').click();
     for(const el of $('mapList').querySelectorAll('button'))check(el);
     return bad
    });
    await snap('picker-'+width);await page.keyboard.press('Escape');await snap('garage-'+width);
    console.log(width,report);assert.deepEqual(report,[]);
   }
   await start('solo');
   for(const [width,height] of [[640,360],[844,390],[1024,560],[1280,720],[1920,1080],[2560,1080]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    const hud=await page.evaluate(()=>{
     paused=true;$('lights').textContent='';pl.idx=station(1120);pl.metres=1120;respawn(pl);
     world.view.stream(pl);syncModel(pl);resetCameras();updateHUD();renderer.info.reset();render(.016);
     const rect=id=>$(id).getBoundingClientRect();
     if(rect('rk').width||$('msg').textContent)throw Error('Unexpected rank or notice');
     const a=rect('hl'),b=rect('hr');
     return [a.left,a.right,a.bottom,b.left,b.right,b.bottom,innerWidth,innerHeight]
    });
    assert.ok(hud[0]>=0&&hud[1]<=width&&hud[2]<height*.35&&hud[3]>=0&&hud[4]<=width&&hud[5]<=height);
    await snap('hud-'+width);
    if(width>=1024&&width<=1280){
     const samples=await page.evaluate(async()=>{
      paused=true;
      const rows=[],copy=camera.clone(),before=renderer.autoClear;
      let prev=performance.now();
      try{
       for(let n=0;n<125;n++){
        await new Promise(requestAnimationFrame);
        renderer.info.reset();renderer.autoClear=false;renderer.clear();renderer.setScissorTest(true);
        for(const [j,cam] of [camera,copy].entries()){
         if(j)cam.lookAt(cam.position.x-Math.cos(pl.a)*30,cam.position.y-3,cam.position.z-Math.sin(pl.a)*30);
         cam.aspect=2*W/H;cam.updateProjectionMatrix();
         renderer.setViewport(0,j*H/2,W,H/2);renderer.setScissor(0,j*H/2,W,H/2);Graphics.renderScene(cam,j)
        }
        renderer.setScissorTest(false);renderer.setViewport(0,0,W,H);
        const now=performance.now();if(n>=5)rows.push([now-prev,renderer.info.render.calls,renderer.info.render.triangles]);prev=now
       }
      }finally{renderer.autoClear=before;camera.aspect=W/H;camera.updateProjectionMatrix()}
      return rows
     });
     console.log('two views',width,samples[0].map((_,i)=>[.5,.95,.99,1].map(q=>+samples.map(r=>r[i]).sort((a,b)=>a-b)[Math.ceil(q*samples.length)-1].toFixed(1))));
     await snap('two-'+width)
    }
   }
  }
  if(mode==='particles'){
   await start('solo');
   const samples=await page.evaluate(()=>{
    const sim=world.sim,log=[];
    const meshes=['leaves','vortex','debris','flakes','steamBank','cloudBank','cloudDeck','powder','slab','islands'];
    const active=name=>scene.getObjectByName('world-'+name);
    for(const [m,expected] of [[32800,['vortex','debris','leaves']],[81320,['steamBank','leaves']],[95000,['leaves']],
     [181600,['flakes','cloudBank']],[187256,['cloudBank']],[196000,['cloudDeck','cloudBank','islands']],[8496,[]]]){
     pl.idx=station(m);pl.metres=m;respawn(pl);world.view.stream(pl);syncModel(pl);resetCameras();
     const prior=new Map();let total=0;
     for(let f=0;f<5;f++){
      raceT=30+f*.13;renderer.info.reset();render(.13);
      for(const key of meshes){
       const o=active(key);
       if(!o.visible){if(expected.includes(key))throw Error('missing '+key+' at '+m);continue}
       if(m===8496)throw Error('stale '+key);
       if(!o.isInstancedMesh&&!o.isPoints)continue;
       const data=o.isInstancedMesh?o.instanceMatrix.array:o.geometry.attributes.position.array;
       const stride=o.isInstancedMesh?16:3,count=o.isInstancedMesh?o.count:o.geometry.drawRange.count;
       if(!count||count*stride>data.length)throw Error('invalid count '+key);
       const last=prior.get(key);
       let changed=0;
       for(let i=0;i<count*stride;i++){
        if(!Number.isFinite(data[i]))throw Error('non-finite '+key);
        if(last&&last[i]!==data[i])changed++
       }
       if(last&&!changed)throw Error('frozen '+key+' at '+m);
       prior.set(key,data.slice(0,count*stride));total+=count
      }
     }
     log.push([m,total])
    }
    // The powder source is a live body on the same 120 Hz timeline.
    pl.idx=station(184920);pl.metres=184920;respawn(pl);world.view.stream(pl);
    sim.events[1]=sim.time-4.3;step(STEP);render(.016);
    if(!sim.hazards.length||!active('slab').visible||!active('powder').visible)throw Error('missing avalanche');
    sim.events[1]=sim.time-16;step(STEP);render(.016);
    if(sim.hazards.length||active('slab').visible||active('powder').visible)throw Error('stale avalanche');
    return log
   });
   console.log('particle instances and points across five poses',samples)
  }
  if(mode==='motion'){
   await start('solo');
   const test=async speed=>page.evaluate(v=>{
    $('lights').textContent='';
    pl.idx=station(12340);pl.metres=12340;respawn(pl);
    pl.vx=v*Math.cos(pl.a);pl.vz=v*Math.sin(pl.a);pl.spd=pl.vf=v;
    setCam(CAM_CHASE);world.view.stream(pl);resetCameras();
    paused=false;
    for(let i=0;i<16;i++){
     step(STEP);step(STEP);syncModel(pl);updateHUD();renderer.info.reset();render(1/60)
    }
    paused=true;
    return Graphics.stats.blur
   },speed);
   const still=await test(0),slow=await test(31),fast=await test(61),max=await test(88);
   await snap('speed');
   const stopped=await page.evaluate(()=>{renderer.info.reset();render(.016);return Graphics.stats.blur});
   await page.emulateMedia({reducedMotion:'reduce'});
   const reduced=await test(88);
   console.log({still,slow,fast,max,stopped,reduced});
   assert.ok(!still&&!slow&&max>fast&&fast>0&&!stopped&&!reduced);
   await page.evaluate(()=>quitToHome());assert.equal(await page.evaluate(()=>Graphics.stats.blur),0)
  }
  if(mode==='signals'){
   await start('solo');
   const phases=await page.evaluate(()=>{
    const s=world.sim;
    pl.idx=station(8320);pl.metres=8320;respawn(pl);world.view.stream(pl);
    s.traffic.length=0;
    while(s.time<19)step(STEP);
    const car=s.spawn('sedan',756,station(8336),1,14,2.4);
    s.traffic.push(car);
    const readings=[];
    for(let n=0;n<15*120;n++){
     step(STEP);
     if(n%120===119)readings.push([s.time,car.metres,car.spd,car.stopping,WorldSim.signal(s.time)])
    }
    return readings
   });
   console.log('phases',phases);
   for(const [,m,v,stop] of phases.slice(6,10))assert.ok(stop&&m<8380&&m>8370&&v<.5);
   assert.ok(phases.at(-1)[1]>8400&&phases.at(-1)[2]>8)
  }
  if(mode==='moving'||mode==='city-grid'){
   const grid=mode==='city-grid';
   await start();
   const stations=process.env.WORLD_STATIONS?.split(',').map(Number);
   if(stations)assert.ok(stations.every(m=>Number.isFinite(m)&&m>=0&&m<=199250));
   for(const m of stations||(grid?[7820]:[380,4180,7820,79000,128440,179200,184260])){
    if(process.env.WORLD_QUALITY)await page.evaluate(q=>{
     Graphics.prefs.quality=q;Graphics.save('quality');Graphics.begin();
     if(Graphics.level()<0)throw Error('Unknown quality '+q)
    },process.env.WORLD_QUALITY);
    const stream=await page.evaluate(async ({m,grid})=>{
     pl.idx=station(m);pl.metres=m;respawn(pl);
     Object.assign(pl,tuneAI(AI_CFG[0]||AI_SPEC[0]));
     playerInput=()=>ai(pl,STEP);
     pl.spd=pl.vf=grid?24:58;pl.vx=pl.spd*Math.cos(pl.a);pl.vz=pl.spd*Math.sin(pl.a);
     setCam(CAM_COCKPIT);MIR.single=true;
     world.view.stream(pl);syncModel(pl);resetCameras();
     const frames=[],calls=[],triangles=[],live=[],begin=performance.now();
     const simulate=runLocalTicks,draw=render,cost=[],submit=[],caps=[];
     let cpu=0,gfx=0;
     if(grid){
      runLocalTicks=(...args)=>{const t=performance.now();simulate(...args);cpu+=performance.now()-t};
      render=(...args)=>{const t=performance.now();draw(...args);gfx+=performance.now()-t}
     }
     let previous=lastDraw;paused=false;resetFrameClock();
     while((pl.metres<m+750||frames.length<240)&&performance.now()-begin<65000){
      await new Promise(requestAnimationFrame);
      if(lastDraw!==previous){frames.push(lastDraw-previous);previous=lastDraw;calls.push(Graphics.stats.calls);triangles.push(Graphics.stats.triangles);live.push(world.view.live.size);
       if(grid){cost.push(cpu);submit.push(gfx);caps.push(Graphics.stats.target);cpu=gfx=0}
      }
     }
     paused=true;
     if(grid){runLocalTicks=simulate;render=draw}
     const slices=a=>[.5,.95,.99].map(q=>+a.slice(8).sort((x,y)=>x-y)[Math.floor(q*(a.length-8))].toFixed(2));
     const cold=frames.splice(0,8);if(!MIR.on)throw Error('mirrors off');
     frames.sort((a,b)=>a-b);
     const pct=q=>+frames[Math.min(frames.length-1,Math.floor(q*frames.length))]?.toFixed(1);
     if(grid&&cars.some(c=>c.fire||c.dents||c.wreck||c.damage))throw Error('Racer damage');
     return {n:frames.length,fps:+(1000*frames.length/frames.reduce((a,b)=>a+b,0)).toFixed(1),
      ...(grid?{cpu:slices(cost),submit:slices(submit),capped:caps.filter(t=>t===30).length}:{}),
      first:Math.min(...cars.map(c=>c.metres)),last:Math.max(...cars.map(c=>c.metres)),
      recoveries:cars.reduce((n,c)=>n+(c.recoveries||0),0),metres:pl.metres-m,cold:Math.max(...cold),p50:pct(.5),p95:pct(.95),p99:pct(.99),max:pct(1),calls:Math.max(...calls),triangles:Math.max(...triangles),cells:Math.max(...live),mem:renderer.info.memory}
    },{m,grid});
    console.log('stream',m,stream);assert.ok(stream.metres>=750&&stream.n>=232);
   }
  }
  if(mode==='events'){
   await start('solo');
   console.log('Connected roads',await page.evaluate(()=>{
    const done=[],control=playerInput;
    // Isolate steering and junctions. Traffic has separate live scenarios.
    world.traffic.splice(0);
    for(const b of world.branches){
     const directions=b.type==='oneway'?[1]:[1,-1];
     for(const dir of directions){
      const entry=dir>0?b.first:b.last,exit=dir>0?b.last:b.first,junction=dir>0?b.join:b.exit;
      pl.idx=junction;pl.metres=arc[junction];pl.travel=dir;respawn(pl);
      [pl.x,pl.z]=P[junction];pl.idx=junction;pl.a=T[entry]+(dir<0?Math.PI:0);
      playerInput=()=>{
       const j=world.branch[pl.idx]===b.id?pl.idx:clamp(b.first+pl.idx-b.join,b.first,b.last),k=world.next(j,dir*3);
       const dx=P[k][0]-pl.x,dz=P[k][1]-pl.z;
       const e=dA(Math.atan2(dz,dx),pl.a);
       return {st:clamp(2*Math.sin(e)*Math.max(8,pl.spd)/Math.max(2,Math.hypot(dx,dz))/maxYaw(pl.spd),-1,1),
        th:pl.spd<14?1:0,br:pl.spd>15?.33:0,hb:false}
      };
      const time=raceT;
      while(S==='race'&&Math.abs(pl.idx-exit)>3&&raceT<time+b.length/10+10){
       step(STEP);
       if(pl.recovering>0)throw Error('unexpected recovery '+JSON.stringify([b.name,dir,pl.idx,pl.metres,pl.lat,pl.spd,pl.groundY,pl.airTime,pl.vy]));
      }
      if(Math.abs(pl.idx-exit)>3)throw Error('route '+b.name+' '+pl.idx+' '+S+' '+pl.recoveries);
      done.push([b.name,dir,Math.round(raceT-time)])
     }
    }
    playerInput=control;return done
   }));
   const jetty=await page.evaluate(()=>{
    const b=world.branches[5];pl.idx=b.mid;pl.metres=arc[pl.idx];pl.travel=1;respawn(pl);
    const t=raceT;renderer.info.reset();render(.016);const m=pl.metres;
    const first=world.sim.forecast(pl,{}).journeyHour;
    for(let i=0;i<72000;i++)step(STEP);
    renderer.info.reset();render(.016);return [raceT-t,pl.metres-m,first,world.sim.forecast(pl,{}).journeyHour]
   });
   console.log('Jetty',jetty);assert.ok(Math.abs(jetty[0]-600)<.001);assert.ok(Math.abs(jetty[1])<.5);assert.notEqual(jetty[2],jetty[3]);
   assert.ok(await page.evaluate(()=>!Object.keys(localStorage).some(k=>k.startsWith('apex.world.'))));
   await page.evaluate(()=>{
    Graphics.prefs.quality=Graphics.presets[0];Graphics.save('quality');
    setMute(true);pl.idx=station(184500);pl.metres=184500;respawn(pl);
    window.savedInputs=playerInput;pl.vx=38*Math.cos(pl.a);pl.vz=38*Math.sin(pl.a);pl.spd=pl.vf=38;pl.routeChoice=0;playerInput=()=>world.sim.drive(pl);step(STEP)
   });
   for(let n=0;n<12;n++){
    const slide=await page.evaluate(n=>{
     for(let i=0;i<120;i++)step(STEP);
     syncModel(pl);setCam(n%2?CAM_COCKPIT:CAM_CHASE);updateHUD();renderer.info.reset();render(.016);
     return [pl.metres,world.sim.forecast(pl,{}).slide,world.sim.events[1],$('msg').textContent]
    },n);
    await snap('slide-'+n);if(n===0||n===4||n===11)console.log(slide);
    assert.equal(slide[3],'');if(n===4)assert.ok(slide[1]>0&&slide[1]<8)
   }
   assert.ok(await page.evaluate(()=>{
    const stamp=world.sim.events[1];pl.metres=184500;pl.idx=station(184500);respawn(pl);step(STEP);
    return stamp>0&&world.sim.events[1]===stamp
   }));
   await page.evaluate(()=>{playerInput=window.savedInputs;quitToHome();setMute(false)});
  }
  assert.equal(await page.evaluate(()=>!!RaceHealth.blocked),false);
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
