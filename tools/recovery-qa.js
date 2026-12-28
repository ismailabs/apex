'use strict';
// Real WebGL resets, including two split views, mirrors and wet targets.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.APEX_BROWSER});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)});
  page.on('console',m=>{if(/GL_INVALID|WebGL: INVALID|Shader Error/.test(m.text())&&errors.length<6){console.error(m.text());errors.push(m.text())}});
  page.setDefaultTimeout(60000);
  await page.route('**/three.min.js',r=>r.fulfill({path:require.resolve('three'),contentType:'application/javascript'}));
  await page.route('**/lobby-ui.js*',r=>r.fulfill({body:'',contentType:'application/javascript'}));
  await page.goto('http://127.0.0.1:8000/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.APEX_DIAGNOSTICS&&!Loading.active);
  const frames=n=>page.evaluate(async n=>{
   while(n-->0)await new Promise(requestAnimationFrame);
  },n);
  const reset=async()=>{
   await page.evaluate(()=>{
    window.previousPaint=reflection;
    window.resetGL=renderer.getContext().getExtension('WEBGL_lose_context');resetGL.loseContext();
   });
   await page.waitForSelector('#recovery[open]');
   const stopped=await page.evaluate(()=>raceT);
   await frames(6);
   assert.equal(await page.evaluate(()=>raceT),stopped);
   await page.evaluate(()=>resetGL.restoreContext());
   await page.waitForSelector('#recovery',{state:'hidden'});
   await frames(10);
   assert(await page.evaluate(()=>!RaceHealth.blocked&&!renderer.info.autoReset&&!renderer.getContext().isContextLost()));
   assert(await page.evaluate(()=>{
    if(!previousPaint)return true;
    let stale=false;
    for(const root of [scene,...Garage.gpuRoots()])root.traverse(o=>{if(o.material?.envMap===previousPaint)stale=true});
    return !stale&&reflection!==previousPaint&&!!renderer.properties.get(reflection).__webglTexture;
   }),'car environment map must be rebuilt');
   return stopped;
  };
  await reset();
  await page.evaluate(async()=>{
   Graphics.prefs.quality='Medium';Graphics.save('quality');
   setMode(true);pickMap(0);pick(18);$('opponents').value='ai';$('condition').value='nightRain';
   await loadRace();S='race';setCam(CAM_COCKPIT);MIR.p1=MIR.p2=true;
  });
  await page.keyboard.down('w');await frames(15);
  assert(await page.evaluate(()=>cars.length===32&&pl.spd>0&&MIR.on));
  for(let i=0;i<2;i++){
   const stopped=await reset();
   const state=await page.evaluate(()=>({raceT,mirrors:MIR.on&&!!MIR.last.c&&!!MIR.last.c1,calls:Graphics.stats.calls,
    error:renderer.getContext().getError(),released:!K.KeyW,finite:cars.every(c=>Number.isFinite(c.spd))}));
   assert(state.raceT>stopped&&state.mirrors&&state.calls>100&&!state.error&&state.released&&state.finite,JSON.stringify(state));
  }
  await page.keyboard.up('w');
  // Feed the Monaco gap to the live 32-car simulation without blocking the
  // browser or relying on machine load to reproduce the exact duration.
  const hitch=await page.evaluate(()=>{
   const time=raceT,before={...localTiming};
   const intervals=[.3164,1/30,1/30,1/30,1/30];
   let peak=0;
   for(const gap of intervals){
    const start=localTiming.steps;
    runLocalTicks(gap);
    peak=Math.max(peak,localTiming.steps-start);
   }
   const elapsed=intervals.reduce((a,b)=>a+b);
   return {peak,lost:localTiming.discardedMs-before.discardedMs,
    drift:Math.abs(raceT-time+(localTiming.backlogMs-before.backlogMs)/1000-elapsed),
    backlog:localTiming.backlogMs,finite:cars.length===32&&cars.every(c=>Number.isFinite(c.x+c.z+c.spd))};
  });
  assert(hitch.peak===12&&hitch.lost===0&&hitch.drift<1e-6&&hitch.backlog<1000/120&&hitch.finite,JSON.stringify(hitch));
  // Single-speed cars used to pass 0/0 as the pitch of an impact.
  // Exercise an actual wall strike, then force the browser audio sink to
  // reject a parameter during a second impact in the same race.
  await page.evaluate(async()=>{
   quitToHome();setMode(true);pickMap(APEX_MAPS.LIST.findIndex(m=>m.id==='monaco'));
   pick(CARS.findIndex(c=>c.id==='terzo'));pickP2(19);$('condition').value='rain';
   $('splitRivals').value='ai';$('splitRivals').onchange();
   setMute(false);aud();await loadRace();S='race';
  });
  await page.keyboard.press('w');
  await page.waitForFunction(()=>AC?.state==='running');
  const crash=await page.evaluate(()=>{
   if(pl.spec.id!=='terzo'||cars.length!==32)throw Error('Expected a Terzo and a full grid');
   const wall=()=>{
    const i=station(215),n=NR[i],[x,z]=at(i,rail(i,1));
    Object.assign(pl,{x,z,idx:i,a:T[i],vx:n[0]*14+Math.cos(T[i])*26,vz:n[1]*14+Math.sin(T[i])*26,gear:1,spd:30,st:.56});
    trk(pl,STEP);
   };
   const context=AC,play=mix.contacts.play;
   let calls=0;
   mix.contacts.play=(...args)=>{calls++;play(...args)};
   wall();
   if(calls!==1||AC!==context)throw Error('Electric wall audio failed');
   mix.contacts.play=()=>{throw TypeError('QA audio failure')};
   wall();
   return {time:raceT,closed:AC===null,fault:APEX_DIAGNOSTICS().lastFault};
  });
  assert(crash.closed&&crash.fault.kind==='audio-reset');
  assert.match(crash.fault.location,/^sound\.js:\d+:\d+$/);
  await page.waitForFunction(t=>raceT>t+.2&&performance.now()>=audioRetryAt,crash.time);
  await page.keyboard.press('w');
  await page.waitForFunction(()=>AC?.state==='running'&&!RaceHealth.blocked);
  assert.equal(await page.evaluate(()=>APEX_DIAGNOSTICS().events.filter(e=>e.kind==='audio-reset').length),1);
  // Old GL objects must also be safe to release after the context is replaced.
  await page.evaluate(async()=>{
   quitToHome();setMode(true);pickMap(1);$('condition').value='sunny';
   await loadRace();S='race';setCam(CAM_COCKPIT);
  });
  await frames(12);
  assert(await page.evaluate(()=>splitRace&&activeMapIdx===1&&!weather.wet&&renderer.getContext().getError()===0));
  // Throw midway through a secondary view, after viewport and shadow changes.
  await page.evaluate(()=>{
   const original=renderExtraView;
   renderExtraView=()=>{renderExtraView=original;throw Error('QA transient render fault')};
  });
  await frames(10);
  const history=await page.evaluate(()=>APEX_DIAGNOSTICS());
  assert.equal(history.events.filter(e=>e.kind==='context-restored').length,3);
  assert.equal(history.lastFault.kind,'render-retry');
  assert(await page.evaluate(()=>renderer.autoClear&&renderer.shadowMap.autoUpdate&&!RaceHealth.blocked&&Graphics.stats.calls>100));
  await page.evaluate(()=>{render=()=>{throw Error('QA persistent render fault')}});
  await page.waitForSelector('#recovery[open]');
  assert.equal(await page.evaluate(()=>APEX_DIAGNOSTICS().lastFault.kind),'frame');
  await page.click('#recovery button');
  await page.waitForFunction(()=>window.APEX_DIAGNOSTICS&&!Loading.active&&S==='menu');
  assert.equal(await page.evaluate(()=>APEX_DIAGNOSTICS().lastFault.kind),'frame');
  // A simulation step may have partially mutated the race. It must never
  // retry the failed step or continue to accept input behind the dialog.
  await page.setViewportSize({width:640,height:360});
  await page.evaluate(async()=>{
   $('opponents').value='solo';pickMap(0);await loadRace();S='race';
   window.faultCount=0;
   step=()=>{faultCount++;throw Error('QA simulation failure')};
  });
  await page.waitForSelector('#recovery[open]');
  await page.keyboard.press('Escape');
  await page.keyboard.press('w');
  await frames(8);
  assert(await page.evaluate(()=>{
   const b=$('recovery').querySelector('button').getBoundingClientRect();
   return faultCount===1&&RaceHealth.blocked&&$('recovery').open&&!K.KeyW&&$('settingsPanel').hidden&&
    APEX_DIAGNOSTICS().lastFault.phase==='simulation'&&b.top>=0&&b.bottom<=innerHeight&&b.left>=0&&b.right<=innerWidth;
  }));
  const historyOK=await page.evaluate(()=>{
   for(let i=0;i<70;i++)dispatchEvent(new ErrorEvent('error',{error:new Error('private-message-'+i)}));
   const {events}=APEX_DIAGNOSTICS();
   events[0].kind='modified';
   const fresh=APEX_DIAGNOSTICS();
   return fresh.events.length===64&&fresh.events[0].kind==='exception'&&!JSON.stringify(fresh).includes('private-message');
  });
  assert(historyOK);
  assert.deepEqual(errors,[]);
  console.log('Context recovery, paint, circuit swap, retry, reload, simulation stop and diagnostic history passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
