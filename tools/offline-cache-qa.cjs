'use strict';
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const assert=require('node:assert/strict');
const {chromium}=require('../windows/node_modules/playwright-core');

async function run() {
  const server=spawn('python',['-u','-m','http.server','0','--bind','127.0.0.1'],
    {windowsHide:true,stdio:['ignore','pipe','ignore']});
  let browser;
  try {
    const address=String((await once(server.stdout,'data'))[0]);
    const base='http://127.0.0.1:'+address.match(/port (\d+)/)[1];
    browser=await chromium.launch({executablePath:process.env.APEX_BROWSER,headless:true});
    const page=await browser.newPage({viewport:{width:1024,height:560}});
    page.setDefaultTimeout(90000);
    await page.goto(base+'/version.json');
    await page.evaluate(async()=>{
      localStorage.apexInstallDismissed=String(Date.now());
      localStorage.apexSettingsTest='retained';
      await (await caches.open('apex-v37')).put('/version.json',new Response('stale'));
      await caches.open('another-cache');
    });
    await page.goto(base);
    await page.click('#installDismiss');
    await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
    const keys=await page.evaluate(()=>caches.keys());
    assert.deepEqual(keys.sort(),['another-cache','apex-v38']);
    assert.equal(await page.evaluate(()=>localStorage.apexSettingsTest),'retained');
    assert.equal(await page.evaluate(async()=>!!await caches.match('/version.json')),false);
    console.log('Browser cache migration, fresh prompt, storage and feed isolation passed');
    await page.context().setOffline(true);
    await page.reload({waitUntil:'domcontentloaded'});
    await page.click('#installDismiss');
    await page.selectOption('#opponents','solo');
    await page.click('#goBtn');
    await page.waitForFunction(()=>!Loading.active&&S==='race'&&cars.length===1);
    console.log('Offline browser Solo passed');
  }finally{server.kill();if(browser)await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
