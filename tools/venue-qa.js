// Local browser regression for the four Grand Prix circuits. Drive the real
// player slots with AI inputs at 120 Hz. No network account or persistent DB.
'use strict';
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.APEX_BROWSER,headless:true});
 const errors=[];
 try{
  const page=await browser.newPage({viewport:{width:1024,height:560},serviceWorkers:'block'});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(/WebGLProgram|NaN|skipped:/.test(m.text()))errors.push(m.text().slice(0,250))});
  await page.route('**/lobby-ui.js*',r=>r.abort());
  await page.route('**/three.min.js',r=>r.fulfill({path:require.resolve('three'),contentType:'application/javascript'}));
  await page.goto('http://127.0.0.1:8000/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof S!=='undefined'&&!Loading.active);
  const venues=await page.evaluate(()=>{
   Graphics.prefs.quality='Low';Graphics.save('quality');Graphics.prefs.mapView='follow';
   return APEX_MAPS.LIST.filter(m=>m.turns).map(m=>m.id);
  });
  assert.equal(venues.length,4);
  const electric=process.argv.includes('--electric'),models=['evija','neverar','owl','fulminea'];
  for(const [slot,id] of venues.entries()){
   const first=electric&&models[slot],other=models[(slot+1)%models.length];
   for(const [mode,weatherId,count] of [
    ['solo','sunny',1],['solo','sunrise',1],['solo','rain',1],['solo','sunset',1],
    ['solo','night',1],['solo','nightRain',1],['duel','nightRain',2],
    ['grid','sunny',32],['split','rain',32]
   ]){
    const r=await page.evaluate(([id,mode,weatherId,first,second])=>{
     setMode(mode==='split'||mode==='duel');
     $('splitRivals').value=mode==='duel'?'duel':'ai';$('splitRivals').onchange();
     $('opponents').value=mode==='solo'?'solo':'ai';$('condition').value=weatherId;
     if(first){
      pick(CARS.findIndex(m=>m.id===first));Driver.setPaint(0,first,5);
      if(splitMode){pickP2(CARS.findIndex(m=>m.id===second));Driver.setPaint(1,second,2)}
     }
     pickMap(APEX_MAPS.LIST.findIndex(m=>m.id===id));
     LAPS=1;init();cd=.001;step(STEP);
     if(first){
      if(pl.spec.id!==first||pl.m.finish!==ApexDriver.colours[5])throw Error('P1 paint '+first);
      if(splitRace&&(pl2.spec.id!==second||pl2.m.finish!==ApexDriver.colours[2]))throw Error('P2 paint '+second);
     }
     const input=playerInput,reset=respawn;
     let resets=0;
     playerInput=n=>ai(n?pl2:pl,STEP);
     respawn=c=>{resets++;reset(c)};
     const sectors=cars.map(()=>new Set());
     try{
      function draw(){
       for(const c of cars)syncModel(c,1/60);
       updateHUD();render(1/60);
      }
      setCam(CAM_CHASE);draw();
      for(let tick=0;tick<N*30&&cars.some(c=>!c.done);tick++){
       step(STEP);
       if(tick%20===0)cars.forEach((c,i)=>{
        sectors[i].add(Math.floor(c.idx*64/N));
        if(c.spec.electric&&(c.m.outlets.length||c.heat||c.flow||c.fireId||c.gear!==1))
         throw Error('EV drivetrain '+c.spec.id);
       });
       if(tick===1800){setCam(CAM_COCKPIT);draw()}
      }
      return {id:activeMap.id,mode,car:pl.spec.id,second:splitRace?pl2.spec.id:null,weather:weather.id,resets,state:S,
        sectors:Math.min(...sectors.map(a=>a.size)),best:Driver.data.laps[id]?.ms,
        rows:$('table').hidden?$('pos').textContent:$('table').children.length,split:splitRace,
        finished:cars.filter(c=>c.done&&Number.isFinite(c.best)&&c.best>0).length,
        gl:renderer.getContext().getError()};
     }finally{
      playerInput=input;respawn=reset;setCam(CAM_CHASE);quitToHome();
     }
    },[id,mode,weatherId,first,mode==='duel'?first:other]);
    console.log(JSON.stringify(r));
    assert.deepEqual([r.id,r.weather,r.state,r.finished,r.rows,r.sectors,r.resets,r.split,r.gl],
      [id,weatherId,'end',count,mode==='solo'?'Solo complete':count,64,0,mode==='split'||mode==='duel',0]);
    assert(r.best>0);
    assert.deepEqual(errors,[]);
   }
  }
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof S!=='undefined'&&!Loading.active);
  await page.click('#profileBtn');
  assert.equal(await page.locator('#personalBests .bestRow').count(),12);
  const timed=await page.evaluate(()=>APEX_MAPS.LIST.filter(c=>Driver.data.laps[c.id]?.ms>0).map(c=>c.id));
  assert.deepEqual(timed,venues);
  await page.locator('.bestRow').last().click();
  assert.equal(await page.locator('.trackHero h3').textContent(),'Shanghai');
  assert.deepEqual(errors,[]);
  console.log('All guest records survived reload and the last profile row opened its leaderboard.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
