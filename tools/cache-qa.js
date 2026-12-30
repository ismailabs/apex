// Exercise the real service worker lifecycle on a disposable loopback origin.
'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
(async()=>{
 const latest=fs.readFileSync('sw.js','utf8');
 const version=latest.match(/const CACHE_NAME = '([^']+)'/)[1];
 const browser=await chromium.launch({headless:true,executablePath:process.env.APEX_BROWSER});
 // Serve the unmodified current worker and the previously installed one when provided.
 let prior=process.env.APEX_SOURCE;
 const server=http.createServer((req,res)=>{
  const file=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html';
  if(file==='register'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>Cache test</title>');return}
  if(!/^[a-z\d_/.-]+$/i.test(file)||file.includes('..')){res.writeHead(404);res.end();return}
  const copy=prior&&path.join(prior,file);
  const name=copy&&fs.existsSync(copy)?copy:file;
  if(!fs.existsSync(name)||!fs.statSync(name).isFile()){res.writeHead(404);res.end();return}
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Type',({'.css':'text/css','.js':'text/javascript','.html':'text/html','.svg':'image/svg+xml','.woff2':'font/woff2'})[path.extname(file)]||'application/octet-stream');
  fs.createReadStream(name).pipe(res);
 });
 try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+server.address().port;
  for(const upgrade of prior?[true,false]:[false]){
   const ctx=await browser.newContext({reducedMotion:'reduce'});
   await ctx.route('**/three.min.js',r=>r.fulfill({path:require.resolve('three'),contentType:'application/javascript',headers:{'Access-Control-Allow-Origin':'*'}}));
   const page=await ctx.newPage();
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('requestfailed',r=>{if(r.url().startsWith(origin))console.warn(r.url(),r.failure())});
   await page.goto(origin+'/register');
   await page.evaluate(async()=>{await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready});
   if(upgrade){
    assert((await page.evaluate(()=>caches.keys())).includes(fs.readFileSync(path.join(prior,'sw.js'),'utf8').match(/const CACHE_NAME = '([^']+)'/)[1]));
    prior=null;
    await page.evaluate(async()=>{const reg=await navigator.serviceWorker.ready;await reg.update()});
   }
   const files=await page.evaluate(async v=>{
    for(let i=0;i<200;i++){
     const keys=await caches.keys();
     if(keys.length===1&&keys.includes(v)&&navigator.serviceWorker.controller){
      const urls=(await (await caches.open(v)).keys()).map(r=>r.url);
      if(urls.length>30)return urls;
     }
     await new Promise(resolve=>setTimeout(resolve,100));
    }
    throw Error('Worker activation timed out, caches '+JSON.stringify(await caches.keys()));
   },version);
   for(const file of ['index.html','circuits.js?v=48','singapore.js?v=50','venues.js?v=50','trackside.js?v=50','assets/shanghai.svg','assets/bahrain.svg','assets/cota.svg','assets/interlagos.svg','garage.js?v=49','vehicles.js?v=51','lobby-ui.js?v=52','graphics.js?v=48','effects.js?v=51','sound.js?v=42','dynamics.js?v=52','garage.css?v=52','driver.js?v=52','paddock.js?v=52','maps.js?v=52','environment.js?v=42','net-codec.js?v=46','net.js?v=52']){
    assert(files.includes(origin+'/'+file),'uncached '+file);
   }
   assert(files.some(u=>u.endsWith('/three.min.js')),'missing cached Three.js');
   await ctx.setOffline(true);
   await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>window.Garage&&!Loading.active,null,{timeout:60000}).catch(async error=>{
    console.error(await page.evaluate(()=>({three:!!window.THREE,garage:!!window.Garage,loading:document.getElementById('loading')?.innerText})));
    throw error;
   });
   assert.equal(await page.evaluate(()=>CARS.length),24);
   await page.click('#modeSplitBtn');
   await page.selectOption('#splitRivals','duel');
   assert(await page.evaluate(()=>splitNoAi&&$('diffLabel').hidden&&
    $('splitRivals').selectedOptions[0].textContent.endsWith('1v1')&&
    (!richSelect||$('splitRivals').previousElementSibling.querySelector('path')?.getAttribute('d')===rivalIcons.duel)));
   await page.click('#modeSingleBtn');
   await page.click('#onlineBtn');
   await page.waitForSelector('#onlineError');
   await page.click('#onlineBack');
   await page.click('#boardBtn');
   await page.waitForSelector('#trackRail button');
   assert.equal(await page.locator('#trackRail button').count(),12);
   assert.deepEqual(errors,[]);
   console.log(upgrade?'Upgrade':'Fresh install',version,files.length,'cached files, offline garage loaded');
   await ctx.close();
  }
 }finally{server.close();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
