'use strict';
// Run with node tests/audio-playwright.js and APEX_BROWSER set to Chromium or Edge.
// Allow time for both WebGL scenes to load before checking countdown audio.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const {startCoordinator}=require('./multiplayer-e2e.test.js');
(async()=>{
 const {baseUrl,shimScript,server,coordinator}=await startCoordinator(8000);
 const browser=await chromium.launch({executablePath:process.env.APEX_BROWSER,args:['--autoplay-policy=user-gesture-required','--enable-unsafe-swiftshader']});
 try{
  const errors=[];
  const pages=await Promise.all([false,true].map(async (mobile,i)=>{
    const p=await browser.newPage({viewport:{width:844,height:390},isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'});
    p.setDefaultTimeout(30000);
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)});
    await p.route(/supabase-js/,r=>r.fulfill({contentType:'application/javascript',body:shimScript}));
    await p.addInitScript(()=>{
      // Observe scheduled one-shots and tap master, driver and opponent gains.
      window.tones=[];
      window.contacts=0;
      const play=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(...args){
        if(!this.loop&&this.buffer?.duration<.7)contacts++;
        return play.apply(this,args);
      };
      const start=OscillatorNode.prototype.start;
      OscillatorNode.prototype.start=function(...args){
        const result=start.apply(this,args);
        tones.push(this.frequency.value);
        return result;
      };
      const connect=AudioNode.prototype.connect;
      window.probes=[];
      AudioNode.prototype.connect=function(dest,...rest){
        const result=connect.call(this,dest,...rest);
        if(this instanceof GainNode && (dest instanceof DynamicsCompressorNode || dest===probes[0]?.node && probes.length<3)){
          const a=this.context.createAnalyser();
          connect.call(this,a);
          probes.push({node:this,peak(){
            const data=new Float32Array(a.fftSize);
            a.getFloatTimeDomainData(data);
            return Math.max(...data.map(Math.abs));
          }});
        }
        return result;
      };
    });
    await p.goto(baseUrl+'/?debug=1',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.APEX_MULTIPLAYER_NET);
    await p.evaluate(i=>{
      renderer.setPixelRatio(.5);renderer.shadowMap.enabled=false;
      window.__APEX_TEST_SUPA__.setTestUser({id:'00000000-0000-4000-8000-00000000000'+(i+1),email:'user'+i+'@test.local',user_metadata:{full_name:'Racer'+i}});
      tones.length=0;
    },i);
    await p.click('#onlineBtn');
    return p;
  }));
  const [h,g]=pages;
  const both=fn=>Promise.all(pages.map(fn));
  await h.click('#createRoomBtn');
  await h.waitForFunction(()=>/^\d{4}$/.test($('roomCode').textContent.trim()));
  await g.fill('#roomCodeInput',(await h.textContent('#roomCode')).trim());
  await g.tap('#joinRoomBtn');
  await g.waitForSelector('#readyBtn');
  const audio=async p=>{
    await p.waitForFunction(()=>AC?.state==='running'&&probes.length===3&&probes.every(a=>a.peak()>0.00001));
    return p.evaluate(()=>probes.map(a=>a.peak()));
  };
  const start=async()=>{
    await h.click('#readyBtn');await g.tap('#readyBtn');
    await h.click('#startRaceBtn');
    await both(p=>p.waitForFunction(()=>S==='race'));
  };
  await both(p=>p.waitForFunction(()=>AC?.state==='running'));
  await start();
  console.log('master, local, opponents',await both(audio));
  await both(async p=>{
    const tones=await p.evaluate(()=>window.tones);
    console.log('countdown',tones.filter(f=>f===520||f===1040));
    assert(tones.includes(520)&&tones.includes(1040));
    await p.evaluate(()=>{
      window.originalContext=AC;
      const before=contacts;
      contactSound(pl,'wall',28,0,1,0);
      if(contacts!==before+1)throw Error('Wall impact was not scheduled');
      beep(920,.12,0,.1);
      pl.gear=2;updateAudio();
    });
    await p.waitForFunction(()=>[920,89].every(f=>tones.includes(f)));
  });
  await g.evaluate(()=>{
    window.oldLink=APEX_MULTIPLAYER_NET.links.values().next().value.fast;
    oldLink.close();
  });
  await g.waitForFunction(()=>APEX_MULTIPLAYER_NET.links.values().next().value?.fast!==oldLink);
  await both(p=>p.waitForFunction(()=>APEX_MULTIPLAYER_DEBUG.peersOpen===1));
  await both(audio);
  console.log('peer recovery');
  await h.evaluate(async()=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:true});
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await h.waitForFunction(()=>AC.state==='suspended');
  await h.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))});
  await audio(h);
  await g.evaluate(()=>AC.suspend());
  await g.touchscreen.tap(400,180);
  await audio(g);
  console.log('resumed');
  for(const p of pages){
    await p.evaluate(()=>{
      pl.laps=pl.maxLaps=LAPS;pl.idx=N-2;[pl.x,pl.z]=P[N-2];pl.a=T[N-2];
      pl.vx=Math.cos(pl.a)*40;pl.vz=Math.sin(pl.a)*40;
    });
    await p.waitForFunction(()=>pl.done);
  }
  await both(p=>p.waitForSelector('#backToLobbyBtn'));
  await both(p=>p.waitForFunction(()=>[660,880,1320].every(f=>tones.includes(f))));
  await both(p=>p.click('#backToLobbyBtn'));
  await both(p=>p.waitForFunction(()=>!$('roomLobby').hidden&&$('readyBtn').textContent==='Ready'));
  await start();
  await both(audio);
  await both(async p=>assert(await p.evaluate(()=>AC===originalContext)));
  console.log('rematch');
  await g.evaluate(()=>setMute(true));
  await g.waitForFunction(()=>probes[0].peak()<.00001);
  await g.reload({waitUntil:'domcontentloaded'});
  await g.waitForFunction(()=>onlineRaceMode&&S==='race'&&!!AC);
  assert(await g.evaluate(()=>muted&&master.gain.value===0&&localStorage.apexMute==='1'));
  await g.touchscreen.tap(400,180);
  await g.waitForFunction(()=>AC.state==='running');
  await g.evaluate(()=>setMute(false));
  console.log('saved room',await audio(g));
  assert.deepEqual(errors,[]);
 }finally{await browser.close();coordinator.closeAll();server.closeAllConnections();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
