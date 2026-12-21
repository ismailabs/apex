'use strict';
// Exercises the APK assets in Chromium, without an emulator or remote website.
const { chromium } = require('../windows/node_modules/playwright-core');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'apex-android-'));
const apk = path.join(__dirname, 'dist/ApexGP-Android-0.4.0.apk');
execFileSync('python', ['-m', 'zipfile', '-e', apk, dir]);
const origin = 'https://appassets.androidplatform.net';
const profile = path.join(dir,'profile');
const policy = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; connect-src https://risraghcgwcokqqrqkkx.supabase.co wss://risraghcgwcokqqrqkkx.supabase.co https://0.peerjs.com wss://0.peerjs.com";
async function test(reopen) {
  const ctx = await chromium.launchPersistentContext(profile, {
    executablePath: process.env.APEX_BROWSER, headless: true, viewport:{width:844,height:390},
    isMobile:true,hasTouch:true,offline:true,serviceWorkers:'block'
  });
  try {
    const p = ctx.pages()[0];
    const errors=[];
    p.setDefaultTimeout(90000);
    p.on('pageerror',e=>{console.error(e.message);errors.push(e.message);});
    p.on('console',m=>{if(m.type()==='error') console.error(m.text().slice(0,180));});
    await p.route('**/*', r => {
      const u = new URL(r.request().url());
      if (u.origin !== origin) {errors.push(u.origin);return r.abort();}
      return r.fulfill({path:path.join(dir,'assets',u.pathname),headers:{'Content-Security-Policy':policy}});
    });
    await p.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.APEX_MULTIPLAYER_NET && !Loading.active && S==='menu');
    assert.deepEqual(await p.evaluate(()=>[navigator.onLine, mobileUI, !!window.apexLogin, $('fsBtn').hidden, !!document.querySelector('[rel=manifest]')]),
      [false,true,true,true,false]);
    assert(await p.evaluate(()=>!$('downloadsBtn')&&!$('installNotice')&&!!window.apexUpdates));
    await p.tap('#settingsBtn');
    const quality=p.locator('section[aria-label="Graphics"] select');
    if(!reopen)await quality.selectOption('Low');
    assert.equal(await quality.inputValue(),'Low');
    await p.evaluate(()=>window.androidBack());
    await p.waitForSelector('#settingsPanel',{state:'hidden'});
    if(reopen){ console.log('PASS settings after profile restart'); return; }
    for(const [width,height] of [[640,360],[844,390],[1024,560],[2560,1080],[844,390]]) {
      await p.setViewportSize({width,height});
      await p.waitForTimeout(250);
      const clipped=await p.evaluate(()=>[...document.querySelectorAll('#gridSetup select,#goBtn,#modeList button,#settingsBtn')].filter(e=>{
        const b=e.getBoundingClientRect();
        return b.width && (b.left < -1 || b.top < -1 || b.bottom > innerHeight+1 || b.right > innerWidth+1 || e.scrollWidth>e.clientWidth+2);
      }).map(e=>e.id));
      assert.deepEqual(clipped,[],width+' viewport: '+clipped);
    }
    await p.tap('#onlineBtn');
    await p.tap('#googleSignIn');
    await p.waitForFunction(()=>$('onlineError').textContent.includes('offline'));
    await p.tap('#onlineBack');
    await p.evaluate(()=>pickMap(0));
    await p.selectOption('#opponents','solo');
    await p.tap('#goBtn');
    await p.waitForFunction(()=>S==='race'&&!Loading.active&&cars.length===1);
    const cdp=await ctx.newCDPSession(p);
    const [gas,right]=await p.evaluate(()=>['tGas','tRight'].map((id,i)=>{
      const b=$(id).getBoundingClientRect();return {id:i+1,x:b.left+b.width/2,y:b.top+b.height/2};
    }));
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[gas]});
    await p.waitForFunction(()=>pl.spd>7);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[gas,right]});
    await p.waitForFunction(()=>pl.st>.25);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await p.tap('#tCam');
    await p.waitForFunction(()=>camMode===CAM_COCKPIT);
    await p.screenshot({path:path.join(dir,'race.jpg')});
    console.log('Offline touch drive, camera and layout passed',dir);
    await p.evaluate(()=>window.androidBack());
    await p.waitForSelector('#quitRaceBtn');
    await p.tap('#quitRaceBtn');
    await p.waitForFunction(()=>S==='menu');
    // Provide the Android MessagePort contract in Chromium. Do not launch a
    // browser or use any live account. The route above blocks external URLs.
    await ctx.setOffline(false);
    await p.evaluate(()=>{
      const pair=new MessageChannel();
      window.testRequests=[];
      pair.port1.onmessage=e=>{
        if(e.data==='check') {pair.port1.postMessage('update:null');return}
        window.testRequests.push(e.data);
        if(e.data==='cancel') pair.port1.postMessage(JSON.stringify({error:'Sign-in cancelled.'}));
      };
      window.postMessage('apexgp-login',location.origin,[pair.port2]);
    });
    await p.tap('#onlineBtn');
    await p.tap('#googleSignIn');
    await p.waitForFunction(()=>window.testRequests.length===1);
    assert(await p.evaluate(()=>/^[a-zA-Z0-9_-]{43}$/.test(window.testRequests[0])));
    await p.tap('#onlineBack');
    await p.waitForFunction(()=>window.testRequests[1]==='cancel'&&!$('googleSignIn').disabled);
    console.log('PASS Android bridge PKCE handoff and cancellation with a simulated native port');
    assert.deepEqual(errors,[]);
  }finally{await ctx.close();}
}
test(false).then(()=>test(true)).catch(e=>{console.error(e); process.exitCode=1;});
