'use strict';
// Exercise the user's file:// entry point with real local scripts and assets.
const {chromium}=require('playwright-core');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const folder=path.join(require('node:os').tmpdir(),'apex-qa');
fs.mkdirSync(folder,{recursive:true});

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.APEX_BROWSER,headless:true});
  try{
    const page=await browser.newPage({viewport:{width:1366,height:768}});
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    page.setDefaultTimeout(60000);
    await page.addInitScript(()=>{
      localStorage.setItem('apexSettings2',JSON.stringify({abs:true,manual:true,traction:true,stability:true,steering:true,master:52}));
    });
    let release;
    const held=new Promise(resolve=>{release=resolve});
    await page.route('**/three.min.js',async route=>{
      await held;
      if(process.env.APEX_LOCAL_THREE)await route.fulfill({path:require.resolve('three'),contentType:'application/javascript'});
      else await route.continue();
    });
    const file=pathToFileURL(path.resolve('index.html')).href;
    const loaded=page.goto(file,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForSelector('#loading');
    await page.screenshot({path:path.join(folder,'opening.jpg')});
    assert(await page.evaluate(()=>document.querySelector('#loading').getAnimations({subtree:true}).length===0&&document.querySelector('#loadProgress').value===0));
    release();
    await loaded;
    await page.waitForSelector('#loading',{state:'hidden'});
    const icon=await page.evaluate(async()=>{
      const i=new Image();
      i.src=document.querySelector('link[rel=icon]').href;
      await i.decode();
      return i.src;
    });
    assert.equal(icon,new URL('./favicon.svg',file).href);
    for(const selector of ['.wordmark img']){
      const src=await page.locator(selector).evaluate(async img=>{await img.decode();return img.src});
      assert.equal(src,icon);
    }
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.apexSettings2).master),undefined);
    assert.equal(await page.evaluate(()=>Object.hasOwn(JSON.parse(localStorage.apexSettings2),'manual')),false);
    await page.click('#settingsBtn');
    assert.deepEqual(await page.locator('#settingsPanel nav button').allTextContents(),['Graphics','Controls','Camera','HUD']);
    await page.screenshot({path:path.join(folder,'controls-restored.jpg')});
    await page.click('#settingsClose');
    await page.click('#profileBtn');
    assert.equal(await page.locator('#personalBests .bestRow').count(),12);
    assert.equal(await page.isVisible('#loginPrompt'),false);
    await page.click('#personalBests .bestRow');
    assert.equal(await page.locator('#trackRail button').count(),12);
    await page.click('#modeSingleBtn');
    assert.equal(await page.isVisible('#driverPage'),false);
    await page.click('#onlineBtn');
    await page.waitForSelector('#onlineError');
    await page.click('#onlineBack');
    await page.evaluate(()=>{pick(7);pickMap(0)});
    await page.click('#goBtn');
    assert.match(await page.locator('#loadingText').textContent(),/Preparing Classic/);
    await page.waitForFunction(()=>!Loading.active&&S==='race');
    await page.keyboard.down('w');
    await page.waitForFunction(()=>pl.spd>7);
    await page.keyboard.down('d');
    await page.waitForFunction(()=>pl.st>.35);
    await page.keyboard.up('d');
    await page.keyboard.up('w');
    await page.waitForFunction(()=>pl.st<.04);
    await page.keyboard.press('Escape');
    await page.click('#restartRaceBtn');
    await page.waitForFunction(()=>!Loading.active&&S==='count');
    await page.evaluate(()=>{quitToHome();pickMap(7);$('opponents').value='solo';startRace()});
    await page.waitForFunction(()=>!Loading.active&&S==='race');
    assert.deepEqual(await page.evaluate(()=>[activeMap.id,Math.round(LEN),cars.length]),['singapore',4940,1]);
    await page.keyboard.down('w');
    await page.waitForFunction(()=>pl.spd>7);
    await page.keyboard.up('w');
    for(const idx of [8,9,10,11]){
      await page.evaluate(i=>{quitToHome();pickMap(i);startRace()},idx);
      await page.waitForFunction(()=>!Loading.active&&S==='race');
      assert.deepEqual(await page.evaluate(()=>[activeMapIdx,Math.round(LEN)]),[idx,[5451,5412,5513,4309][idx-8]]);
    }
    await page.evaluate(()=>{quitToHome();$('opponents').value='ai';pickMap(WORLD_INDEX);startRace()});
    await page.waitForFunction(()=>!Loading.active&&S==='race');
    assert.deepEqual(await page.evaluate(()=>[activeMap.id,LEN,cars.length,$('mapStyle').disabled]),['world',200000,1,true]);
    await page.keyboard.down('w');
    await page.waitForFunction(()=>pl.spd>7);
    await page.keyboard.up('w');
    assert.ok(await page.evaluate(()=>world.traffic.length>0&&$('rk').parentElement.hidden&&
      !Object.keys(localStorage).some(k=>k.startsWith('apex.world.'))));
    assert.deepEqual(errors,[]);
    console.log('Around the World fresh drive and civilian traffic, Marina Bay and four new GP venues solo, direct file launch, static loader, original icon, settings migration, Classic driving and restart passed');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
