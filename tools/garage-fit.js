'use strict';
// Run after serving Apex GP on port 8000, optionally passing a deployment URL.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.APEX_BROWSER});
  try{
    const page=await browser.newPage({serviceWorkers:'block',reducedMotion:'reduce'});
    if(process.env.APEX_LOCAL_THREE)await page.route('**/three.min.js',r=>r.fulfill({path:require.resolve('three'),contentType:'application/javascript'}));
    await page.goto(process.argv[2]||'http://localhost:8000/',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>typeof S!=='undefined'&&!Loading.active);
    await page.evaluate(()=>document.fonts.ready.then(()=>true));
    for(const [width,height,split=false] of [[1352,630],[1360,630],[1024,560,true],[640,360],[390,844],[2560,1080]]){
      await page.setViewportSize({width,height});
      await page.evaluate(split=>setMode(split),split);
      await page.waitForTimeout(220);
      const result=await page.evaluate(()=>{
        return CARS.map((car,i)=>{
          pick(i);
          const el=document.querySelector('#model span'),rect=el.getBoundingClientRect();
          return {id:car.id,y:$('carLabel').getBoundingClientRect().top,
            fit:$('brand').getBoundingClientRect().width<=$('model').clientWidth+1&&rect.width>0&&rect.width<=$('model').clientWidth+1&&el.offsetHeight<=parseFloat(getComputedStyle(el).lineHeight)+1};
        });
      });
      console.log(width,split,result[1],result[3]);
      assert(result.every(r=>r.fit&&r.y>0&&Math.abs(r.y-result[3].y)<1),JSON.stringify(result));
      if(width===1352&&process.env.REVIEW){
        await page.evaluate(()=>pick(1));
        await page.waitForTimeout(450);
        await page.screenshot({path:path.join(process.env.REVIEW,'aperta-menu.jpg')});
      }
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
