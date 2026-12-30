// Local Edge check for the lap stepper, Classic light coverage and visible tyres.
'use strict';
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.APEX_BROWSER,headless:true});
 try{
  const errors=[];
  const p=await browser.newPage({viewport:{width:1366,height:768},serviceWorkers:'block',hasTouch:true});
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(/WebGLProgram|NaN|skipped:/.test(m.text()))errors.push(m.text().slice(0,250))});
  await p.route('**/lobby-ui.js*',r=>r.abort());
  await p.route('**/three.min.js',r=>r.fulfill({path:require.resolve('three'),contentType:'application/javascript'}));
  await p.goto('http://127.0.0.1:8000/',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>typeof S!=='undefined'&&!Loading.active);
  const input=p.locator('#lapCount');
  for(const [width,height,split] of [[640,360,false],[1024,560,true],[1366,768,false],[2560,1080,true]]){
   await p.setViewportSize({width,height});
   await p.evaluate(split=>setMode(split),split);
   await p.evaluate(()=>pickMap(3));
   const check=await p.evaluate(()=>{
    const game=$('chooseMap'),title=$('circuit');
    return {name:title.textContent,width:game.scrollWidth-game.clientWidth,height:game.scrollHeight-game.clientHeight};
   });
   console.log(width,check);
   assert.equal(check.name,'Spa Francorchamps');
   assert(check.width<=2&&check.height<=2);
   if(process.env.REVIEW)await p.screenshot({path:path.join(process.env.REVIEW,'spa-'+width+'.jpg'),quality:94});
   for(const [n,expected] of [[0,'1'],[51,'50'],[27,'27']]){
    await input.fill(String(n));await input.press('Enter');
    assert.equal(await input.inputValue(),expected);
   }
   await p.tap('#gridSetup .lapStepper button:last-child');
   assert.equal(await input.inputValue(),'28');
   await p.click('#gridSetup .lapStepper button:first-child');
   await input.press('ArrowUp');
   assert.equal(await input.inputValue(),'28');
   assert(await p.evaluate(()=>[...document.querySelectorAll('#gridSetup .lapStepper>*')].every(node=>{
    const r=node.getBoundingClientRect(),outer=node.closest('.lapControl').getBoundingClientRect();
    return r.left>=outer.left&&r.right<=outer.right&&r.bottom<=outer.bottom&&r.top>=outer.top&&node.scrollWidth<=node.clientWidth+1;
   })));
  }
  await p.setViewportSize({width:1366,height:768});
  await p.evaluate(()=>{setMode(false);pickMap(0);pick(8);$('opponents').value='solo'});
  for(const condition of ['night','nightRain','sunny']){
   const data=await p.evaluate(condition=>{
    if(S!=='menu')quitToHome();
    $('condition').value=condition;
    init();S='race';paused=true;setCam(CAM_CHASE);
    pl.st=1;Dynamics.telemetry(pl,STEP,pl.vf);
    syncModel(pl,STEP);render(1/60);
    let coverage=0,lamps=0;
    mapGroup.traverse(o=>{
     if(o.userData.fixtures){
      const a=o.geometry.getAttribute('fixture');
      if(a.count!==o.geometry.getAttribute('position').count)throw Error('Road vertex count');
      coverage=Math.min(...a.array);lamps=o.userData.fixtures;
     }
    });
    return {id:activeMap.id,condition:weather.id,coverage,lamps,
     glow:!!mapGroup.getObjectByName('Circuit lights'),tyres:pl.m.wheels.map(w=>w.parent.rotation.y)};
   },condition);
   console.log(data);
   assert.equal(data.id,'classic');assert.equal(data.condition,condition);
   assert.equal(data.glow,condition!=='sunny');assert.equal(data.coverage>0,data.glow);
   assert.deepEqual(data.tyres,[-.58,-.58,0,0]);
   if(process.env.REVIEW)await p.screenshot({path:path.join(process.env.REVIEW,'classic-'+condition+'.jpg'),quality:93});
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
