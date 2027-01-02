'use strict';
// Isolated Edge/Chromium session. The route checks exercise its existing entry point only.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),env=process.env;
const output=env.REVIEW||path.join(require('node:os').tmpdir(),'apex-controls');
const log=x=>console.log(JSON.stringify(x));
const selected=process.argv.slice(2);
const run=key=>!selected.length||selected.includes(key);
async function boot(browser){
  const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block',reducedMotion:'no-preference'});
  page.setDefaultTimeout(90000);
  const errors=page.errorsFound=[];
  page.on('pageerror',e=>errors.push(e.stack));
  page.on('console',m=>{if(/WebGLProgram|GL_INVALID|NaN|skipped:|Apex GP render/.test(m.text()))errors.push(m.text().slice(0,1000))});
  await page.route('**/three.min.js',r=>r.fulfill({path:require.resolve('three'),contentType:'application/javascript'}));
  await page.goto(env.APEX_URL||'http://127.0.0.1:8000/',{waitUntil:'domcontentloaded'});
  await ready(page);
  return page;
}
async function ready(p){await p.waitForFunction(()=>typeof Garage!=='undefined'&&!Loading.active&&!RaceHealth.blocked)}
async function start(p,id='classic',sky='sunny',split=false){
  await p.evaluate(([id,sky,split])=>{
    if(S!=='menu'){paused=false;quitToHome();render(0)}
    setMode(split);pickMap(id==='world'?WORLD_INDEX:APEX_MAPS.LIST.findIndex(m=>m.id===id));
    $('condition').value=sky;$('opponents').value='solo';$('splitRivals').value='duel';$('splitRivals').onchange();
    init();S='race';setCam(CAM_CHASE);paused=true;render(.016);
    if(activeMap.id!==id||splitRace!==split)throw Error('Entry failure '+id);
  },[id,sky,split]);
}
async function ui(p){
  await p.evaluate(()=>{setMode(false);pickMap(0);toggleSettings(true);Garage.tab('Graphics')});
  await p.locator('.circuitModes button',{hasText:'Cinematic'}).click();
  await p.locator('.circuitOptions summary').click();
  await p.selectOption('#circuit-reflection','High');
  await p.locator('#circuit-blur').press('Home');
  for(const [width,height] of [[640,360],[844,390],[1024,560],[1366,768],[2560,1080]]){
    await p.setViewportSize({width,height});
    const clipped=await p.evaluate(()=>{
      const clipped=[];
      for(const elem of document.querySelectorAll('#optionsGraphics :is(summary,select,input,button)')){
        if(!elem.getClientRects().length)continue;
        elem.scrollIntoView({block:'center',behavior:'instant'});
        const r=elem.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5);
        if(!elem.contains(hit)||r.left<0||r.top<0||r.right>innerWidth+1||r.bottom>innerHeight+1||elem.tagName==='BUTTON'&&elem.scrollWidth>elem.clientWidth+2)
          clipped.push([elem.id||elem.innerText,Math.round(r.x),Math.round(r.y),elem.scrollWidth,elem.clientWidth]);
      }
      return clipped;
    });
    log({width,height,clipped});
    await p.locator('.circuitOptions summary').scrollIntoViewIfNeeded();
    await p.screenshot({path:path.join(output,'graphics-'+width+'.jpg')});
    assert.deepEqual(clipped,[]);
  }
  await p.reload({waitUntil:'domcontentloaded'});await ready(p);
  const saved=await p.evaluate(()=>{
    const {mode,reflection,blur}=CircuitFX.prefs;
    setMode(false);pickMap(WORLD_INDEX);toggleSettings(true);Garage.tab('Graphics');
    const hidden=document.querySelector('.circuitModes').hidden;
    const legacy=!!document.querySelector('.qualityLevels:not(.circuitModes)').offsetWidth;
    toggleSettings(false);pickMap(0);toggleSettings(true);Garage.tab('Graphics');
    return {mode,reflection,blur,hidden,legacy};
  });
  assert.deepEqual(saved,{mode:'Cinematic',reflection:'High',blur:0,hidden:true,legacy:true});
  await p.click('#optionsGraphics .restore');assert.equal(await p.evaluate(()=>CircuitFX.prefs.blur),70);
  await p.evaluate(()=>toggleSettings(false));log({saved});
}
async function route(p){
  const inspect=()=>p.evaluate(()=>{
    const v=renderer.getViewport(new THREE.Vector4());
    return {id:activeMap.id,weather:weather.id,view:v.toArray(),res:[cv.width,cv.height],
      shadows:[renderer.shadowMap.enabled,renderer.shadowMap.type,sun.shadow.mapSize.x],
      quality:Graphics.level(),duration:Graphics.stats.target,prefs:Graphics.prefs,step:STEP,
      mode:camStates[0].mode,draw:!!world.view,targets:CircuitRender.resources().length,
      active:CircuitFX.active,post:Graphics.stats.postBytes||0,boards:CircuitRender.boards.length,
      scissor:renderer.getScissorTest(),cars:cars.length,auto:renderer.autoClear,lost:renderer.getContext().isContextLost()};
  });
  const wet=()=>p.evaluate(()=>{
    const m=108800,t=80;
    pl.idx=station(m);pl.metres=m;pl.travel=1;pl.recovering=0;pl.airborne=false;respawn(pl);
    const state={tick:t*120,events:{}};
    world.sim.forecast=WorldSim.create(world,WorldRoad,Dynamics,[pl],state,{traffic:false}).forecast;
    raceT=t;world.view.stream(pl);setCam(CAM_COCKPIT);syncModel(pl);resetCameras();render(.016);
    for(let i=0;i<6;i++){raceT+=1/60;render(1/60)}
    return [weather.wet,weather.reflected.value?.image?.width,weather.reflected.value?.image?.height,
      CircuitRender.resources().length,Graphics.stats.postBytes||0,CircuitFX.active];
  });
  await start(p,'world');const fresh=await inspect(),wetBefore=await wet();
  assert(!fresh.active&&!fresh.targets&&!fresh.post&&!fresh.boards&&!fresh.lost);
  await p.evaluate(()=>{CircuitFX.set('mode','Cinematic');CircuitFX.set('shadow','Off');CircuitFX.set('rays','On')});
  await start(p,'singapore','nightRain',true);
  const heavy=await p.evaluate(()=>[CircuitFX.active,CircuitRender.resources().length,Graphics.stats.postBytes,Graphics.stats.target]);
  assert(heavy[0]&&heavy[1]&&heavy[2]&&heavy[3]===30);
  await start(p,'world');const back=await inspect(),wetAfter=await wet();
  log({fresh,heavy,back,wetBefore,wetAfter});assert.deepEqual(back,fresh);assert.deepEqual(wetAfter,wetBefore);
  assert.deepEqual(wetAfter,[true,384,216,0,0,false]);
  await start(p);assert(await p.evaluate(()=>CircuitFX.active&&CircuitFX.prefs.rays==='On'&&Graphics.stats.target===30));
}
async function protection(p){
  await start(p,'singapore','nightRain');
  const report=await p.evaluate(()=>{
    CircuitFX.set('reflection','High');CircuitFX.set('blur',0);
    const simulated=slow=>{
      CircuitFX.sample(slow?{p75:46,p95:62,fps:19}:{p75:16.7,p95:16.8,fps:60},!slow,false,2400);
      CircuitFX.sync();
    };
    simulated(true);simulated(false);
    const stable=CircuitFX.pressure;
    for(let i=0;i<10;i++)simulated(true);
    const low=CircuitFX.tier('reflection'),cap=CircuitFX.cap();
    toggleSettings(true);Garage.tab('Graphics');
    const control=$('circuit-fov');control.value='Off';control.dispatchEvent(new Event('change'));
    const saved=JSON.parse(localStorage.apexCircuitGraphics1);
    const protectedText=document.querySelector('.circuitModes + p').textContent;
    for(let i=0;i<54;i++)simulated(false);
    return {stable,cap,low,saved:[saved.reflection,saved.blur,saved.fov],after:CircuitFX.tier('reflection'),
      rate:CircuitFX.cap(),protectedText};
  });
  log(report);assert.equal(report.stable,0);assert.equal(report.cap,30);
  assert.equal(report.low,0);assert.equal(report.after,2);assert.equal(report.rate,0);
  assert.match(report.protectedText,/Protection active/);assert.deepEqual(report.saved,['High',0,'Off']);
  await p.reload({waitUntil:'domcontentloaded'});await ready(p);await start(p,'spa','rain');
  assert.deepEqual(await p.evaluate(()=>[CircuitFX.prefs.reflection,CircuitFX.prefs.blur,CircuitFX.prefs.fov]),report.saved);
}
async function motion(p){
  await start(p,'classic','sunny',true);
  const curves=await p.evaluate(()=>{
    CircuitFX.set('reset');paused=false;
    const measure=(kmh,driver=pl2)=>{
      driver.spd=kmh/3.6;
      for(let j=0;j<2;j++){
        driver.x+=Math.cos(driver.a)*driver.spd/60;driver.z+=Math.sin(driver.a)*driver.spd/60;
        syncModel(driver,1/60);render(1/60);
      }
      return [Graphics.stats.blur,Graphics.stats.blur2];
    };
    const rows=[];
    for(const strength of [0,70,100]){
      CircuitFX.set('blur',strength);
      for(const kmh of [0,60,150,200,250,310]){
        const [one,two]=measure(kmh);
        rows.push({strength,kmh,one,two,expected:CircuitFX.blur(kmh)*.155});
      }
    }
    setCamFor(1,CAM_COCKPIT);render(1/60);const cut=Graphics.stats.blur2;
    K.KeyB=1;render(1/60);K.KeyB=0;render(1/60);
    respawn(pl2);render(1/60);const reset=Graphics.stats.blur2;
    const swapped=measure(260,pl);
    paused=true;render(1/60);
    return {cut,reset,swapped,paused:Graphics.stats.blur,rows};
  });
  log(curves);assert(!curves.cut&&!curves.reset&&!curves.paused&&curves.swapped[0]>0&&!curves.swapped[1]);
  for(const r of curves.rows){assert.equal(r.one,0);assert(Math.abs(r.two-r.expected)<1e-5)}
  await p.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await p.evaluate(()=>{
    paused=false;pl.spd=82;pl.x+=1;syncModel(pl,1/60);render(1/60);paused=true;return Graphics.stats.blur;
  }),0);
}
async function rays(p){
  await start(p,'singapore','nightRain');
  const result=await p.evaluate(()=>{
    CircuitFX.set('reset');CircuitFX.set('ao','On');
    CircuitFX.sample({p75:16.7,p95:16.7,fps:60},true,false,2400);
    const gl=renderer.getContext(),buf=new Uint8Array(cv.width*cv.height*4);
    const frame=k=>{
      CircuitFX.set('rays',k);render(0);
      gl.readPixels(0,0,cv.width,cv.height,gl.RGBA,gl.UNSIGNED_BYTE,buf);
      return buf.slice();
    };
    let changed=0,max=0,hit=0,boxes=0,control=0,idx=0;
    for(const metres of [0,180,420,880,1220,1740,2120,2920,3270,3650,4710]){
      pl.idx=Math.round(metres/SEG)%N;respawn(pl);syncModel(pl,.016);render(0);
      const off=frame('Off'),same=frame('Off'),on=frame('On');
      let count=0;
      boxes=Math.max(boxes,Graphics.stats.rayBoxes);
      for(let i=0;i<off.length;i+=4){
        if(off[i]!==same[i])control++;
        if(Math.abs(on[i]-same[i])+Math.abs(on[i+1]-same[i+1])+Math.abs(on[i+2]-same[i+2])>3)count++;
      }
      changed+=count;if(count)hit++;
      if(count>max){max=count;idx=pl.idx}
    }
    const shots=[];
    pl.idx=idx;respawn(pl);syncModel(pl,.016);render(0);
    for(const mode of ['Off','On']){frame(mode);shots.push(cv.toDataURL('image/png').split(',')[1])}
    return {changed,max,hit,boxes,control,idx,shots};
  });
  const {shots,...stats}=result;log(stats);
  shots.forEach((b,i)=>fs.writeFileSync(path.join(output,'rays-'+i+'.png'),Buffer.from(b,'base64')));
  assert(stats.boxes&&stats.changed>stats.control&&stats.hit);
}
async function resources(p){
  const logRows=[];
  for(let i=0;i<12;i++){
    const row=await p.evaluate(i=>{
      const wet=i%2===0,id=wet?'singapore':'classic',key=wet?'nightRain':'sunny';
      setMode(true);pickMap(APEX_MAPS.LIST.findIndex(m=>m.id===id));
      pick(CARS.findIndex(c=>c.id==='evija'));pickP2(CARS.findIndex(c=>c.id==='neverar'));
      $('splitRivals').value='ai';$('splitRivals').onchange();$('condition').value=key;
      CircuitFX.set('mode',wet?'Cinematic':'Adaptive');CircuitFX.set('shadow','Low');
      init();S='race';setCam(CAM_COCKPIT);MIR.p1=MIR.p2=true;
      for(const c of cars)syncModel(c,.016);
      for(let k=0;k<6;k++)render(.016);
      const result={id:activeMap.id,cars:cars.length,programs:renderer.info.programs.length,
        ...renderer.info.memory,models:builtModels.size??builtModels.length,post:Graphics.stats.postBytes,
        callbacks:mapTicks.length};
      quitToHome();render(.016);
      const gl=renderer.getContext();
      if(CircuitFX.active||CircuitRender.resources().length||gl.isContextLost()||gl.getError())throw Error('Unreleased race state');
      return result;
    },i);
    log(row);logRows.push(row);
    assert.equal(row.cars,32);
    if(i>=8)assert.deepEqual(row,logRows[i-2]);
  }
}
async function shadows(p){
  await p.evaluate(()=>CircuitFX.set('shadow','Low'));
  await start(p,'silverstone','sunny',true);
  const result=await p.evaluate(()=>{
    const shadow=renderer.shadowMap,original=shadow.render,model=pl.m;
    const silhouette=model.distant.children[0],fault=new Error('depth');
    const state=()=>[model.distant.visible,silhouette.castShadow,model.midCar.visible,...model.detail.map(o=>o.visible)];
    const before=state();
    let inside,thrown=false;
    const probe=()=>{inside=state();throw fault};
    shadow.render=probe;
    try{Graphics.renderScene(camera)}
    catch(err){if(err!==fault)throw err;thrown=true}
    finally{
      if(shadow.render!==probe)throw Error('shadow hook retained');
      shadow.render=original;
    }
    const after=state();
    render(.016);
    return {thrown,inside,before,after,original:shadow.render===original};
  });
  assert(result.thrown&&result.original&&result.before.slice(3).some(Boolean));
  assert.deepEqual(result.inside.slice(0,3),[true,true,false]);
  assert(!result.inside.slice(3).some(Boolean));
  assert.deepEqual(result.after,result.before);
}
async function faults(p){
  await start(p);
  const states=await p.evaluate(()=>{
    const gl=renderer.getContext(),log=[];
    const inject=(obj,key,fault)=>{
      const fn=obj[key];CircuitRender.restore();
      try{
        obj[key]=fault;render(.016);render(.016);
        log.push([key,CircuitRender.reason(),CircuitRender.resources().length,!!renderer.getRenderTarget(),renderer.info.render.calls]);
      }finally{obj[key]=fn;CircuitRender.restore()}
    };
    // Keep Three's internal WebGL2 state intact while simulating an incompatible
    // public capability for the circuit pass.
    inject(renderer,'capabilities',{...renderer.capabilities,isWebGL2:false});
    inject(gl,'checkFramebufferStatus',()=>gl.FRAMEBUFFER_INCOMPLETE_ATTACHMENT);
    const getProgram=gl.getProgramParameter.bind(gl);
    inject(gl,'getProgramParameter',function(program,key){
      if(key===gl.LINK_STATUS&&new Error().stack.split('\n')[2]?.includes('allocate ('))return false;
      return getProgram(program,key);
    });
    render(.016);
    return log;
  });
  log(states);for(const [,message,count,bound,calls] of states)assert(message&&!count&&!bound&&calls);
  await p.evaluate(()=>{window.loss=renderer.getContext().getExtension('WEBGL_lose_context');window.loss.loseContext()});
  await p.waitForFunction(()=>RaceHealth.blocked);
  await p.evaluate(()=>window.loss.restoreContext());
  await ready(p);
  const restored=await p.evaluate(()=>{render(.016);return !renderer.getContext().isContextLost()&&CircuitRender.resources().length&&Graphics.stats.postBytes});
  log({restored});assert(restored);
}
(async()=>{
  fs.mkdirSync(output,{recursive:true});
  const browser=await chromium.launch({executablePath:env.APEX_BROWSER,headless:true});
  let failures=0;
  try{
    for(const check of [ui,route,protection,motion,rays,shadows,faults,resources])if(run(check.name)){
      const p=await boot(browser);
      try{await check(p);assert.deepEqual(p.errorsFound,[]);log({pass:check.name})}
      catch(e){console.error(check.name,e,p.errorsFound);failures++}
      finally{await p.close()}
    }
  }finally{await browser.close()}
  if(failures)throw Error(failures+' failed checks');
})().catch(e=>{console.error(e);process.exitCode=1});
