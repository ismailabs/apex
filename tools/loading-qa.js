// Local Chrome, identical bundled assets and no network variability.
// Optionally supply APEX_SOURCE to measure an earlier checkout.
'use strict';
const {chromium}=require('playwright-core');
const path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.APEX_BROWSER});
 try{
  for(let i=0;i<3;i++){
   const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block',reducedMotion:'reduce'});
   const errors=[];
   page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
   await page.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(u.pathname.endsWith('/three.min.js'))return r.fulfill({path:require.resolve('three'),contentType:'application/javascript'});
    if(u.hostname!=='127.0.0.1'||u.pathname==='/lobby-ui.js')return r.fulfill({body:'',contentType:'application/javascript'});
    return r.fulfill({path:path.resolve(process.env.APEX_SOURCE||'.',u.pathname.slice(1)||'index.html')});
   });
   await page.addInitScript(()=>{
    window.stages=[];window.opens=[];
    new MutationObserver(changes=>{
     for(const change of changes){
      if(change.target.id==='loading'&&change.target.hidden)opens.push(performance.now());
      if(change.target.id==='loadProgress')stages.push(+change.target.value);
     }
    }).observe(document,{subtree:true,attributes:true,attributeFilter:['hidden','value']});
   });
   const cdp=await page.context().newCDPSession(page);
   await cdp.send('Performance.enable');
   await page.goto('http://127.0.0.1:8000/',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>opens.length>0);
   const metrics=Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(({name,value})=>[name,value]));
   await cdp.send('HeapProfiler.collectGarbage');
   const heap=await cdp.send('Runtime.getHeapUsage');
   const boot=await page.evaluate(()=>({ms:Math.round(opens[0]),stages:[...new Set(stages)],models:scene.children.filter(o=>o.isGroup).length,gpu:renderer.info.memory}));
   console.log({boot,taskMs:Math.round(metrics.TaskDuration*1000),heapMB:Math.round(heap.usedSize/1e6),buffersMB:Math.round(heap.backingStorageSize/1e6)});
   if(!process.env.APEX_SOURCE){
    assert.equal(boot.stages.at(-1),100);assert(boot.models<6);
    assert.equal(await page.evaluate(()=>$('loading').getAnimations({subtree:true}).length),0);
   }
   for(const rivals of ['solo','ai']){
    await page.evaluate(rivals=>{
     if(S!=='menu')quitToHome();
     stages.length=0;pickMap(0);$('opponents').value=rivals;window.loadStart=performance.now();startRace();
    },rivals);
    await page.waitForFunction(()=>!Loading.active&&S==='count');
    const result=await page.evaluate(()=>({ms:Math.round(opens.at(-1)-loadStart),stages:[...new Set(stages)],count:cars.length}));
    console.log(rivals,result);
    assert.equal(result.count,rivals==='solo'?1:32);
    if(!process.env.APEX_SOURCE){
     assert.equal(result.stages[0],0);assert.equal(result.stages.at(-1),100);
     assert(result.stages.length>=3&&result.stages.every((v,j,a)=>!j||v>a[j-1]));
    }
   }
   assert.deepEqual(errors,[]);await page.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
