'use strict';
// Exercise finish order and missing network messages without a live room.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.APEX_BROWSER});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:576},serviceWorkers:'block'});
  const capture=async name=>{
   if(process.env.APEX_RESULTS_OUT)await page.screenshot({path:require('node:path').join(process.env.APEX_RESULTS_OUT,name+'.png')});
  };
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>{
   const url=new URL(r.request().url());
   const script=body=>r.fulfill({body,contentType:'application/javascript'});
   if(url.pathname.endsWith('/three.min.js'))return r.fulfill({path:require.resolve('three'),contentType:'application/javascript'});
   if(url.hostname!=='127.0.0.1')return script('');
   if(url.pathname==='/lobby-ui.js')return script(`window.APEX_MULTIPLAYER_NET={
    sendSnapshot(){},sendFinish(){},recordFinish:()=>new Promise(()=>{}),finalizeDnf:async()=>({})
   }`);
   return r.continue();
  });
  await page.goto('http://127.0.0.1:8000/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.APEX_MULTIPLAYER_NET&&window.APEX_MULTIPLAYER&&!Loading.active);
  console.log(await page.evaluate(()=>{
   const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
   return gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
  }));
  await page.evaluate(async()=>{
   const game=APEX_MULTIPLAYER;
   const roster=Array.from({length:8},(_,i)=>({
    user_id:'id'+i,display_name:'Driver '+i,car_id:CARS[i%3].id
   }));
   await game.prepareOnlineMap('monaco',roster);
   let epoch=0;
   window.startGrid=(finished=false,savedProgress=null)=>{
    if(onlineRaceMode)game.endOnlineRace();
    const players=finished?roster.map((p,i)=>({...p,finish_time_ms:i===7?null:43000+i*1000,dnf:i===7})):roster;
    game.startOnlineRace('monaco',123,players,'id3','id0',performance.now()-50000,
     {raceEpoch:++epoch,lapCount:1,reconnect:true,savedProgress});
   };
   startGrid();
   Graphics.prefs.fps=true;MIR.single=true;setCam(CAM_COCKPIT);
   $('perf').hidden=false;$('perf').textContent='60 fps · Medium · 16.7 ms p95';
  });
  const gaps=[];
  for(const [width,height] of [[1280,576],[640,360],[1920,1080],[1024,560]]){
   await page.setViewportSize({width,height});
   await page.waitForFunction(w=>W===w&&MIR.on,width);
   gaps.push(await page.evaluate(()=>{
    render(0);
    const r=$('mirC').getBoundingClientRect(),p=$('perf').getBoundingClientRect();
    return p.height&&r.height&&p.top>=0?Math.max(p.top-r.bottom,r.top-p.bottom):-Infinity;
   }));
   if(width===1280||width===640)await capture('mirror-'+width);
  }
  const fallback=await page.evaluate(()=>{
   pl.laps=LAPS+1;lapEv(pl);
   $('spectateStandingsBtn').click();
   const delay=onlineFinishDeadlinePerf-performance.now();
   const waiting=onlineSpectating&&!$('spectateStandingsPanel').hidden&&!$('perf').getClientRects().length;
   step(STEP,performance.now()+31000);
   return {waiting,delay,ended:S==='end'&&$('spectateStandingsPanel').hidden};
  });
  const rejoined=await page.evaluate(()=>{
   startGrid(true);
   return {state:S,spectating:onlineSpectating,rows:$('table').children.length};
  });
  console.log({gaps,fallback,rejoined});
  assert.deepEqual(rejoined,{state:'end',spectating:false,rows:8});
  assert(gaps.every(g=>g>=6));
  assert(fallback.waiting&&fallback.delay>29000&&fallback.delay<=30000&&fallback.ended);
  for(const [width,height] of [[1280,576],[640,360],[2560,1080]]){
   await page.setViewportSize({width,height});
   await page.waitForFunction(w=>W===w,width);
   await page.evaluate(()=>$('table').scrollTop=0);
   if(width<=1280)await capture('results-'+width);
   const result=await page.evaluate(()=>{
    const visible=id=>{
     const el=$(id),r=el.getBoundingClientRect();
     return r.width>0&&r.top>=0&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    };
    const t=$('table'),fits=t.scrollHeight<=t.clientHeight+1;t.scrollTop=t.scrollHeight;
    return [visible('backToLobbyBtn'),visible('endLeaveBtn'),!$('perf').getClientRects().length,
     t.lastChild.getBoundingClientRect().bottom<=t.getBoundingClientRect().bottom+1,
     t.querySelectorAll('small').length,$('pos').textContent,$('tt').textContent,t.lastChild.lastChild.textContent,fits];
   });
   assert.deepEqual(result,[true,true,true,true,8,'4th','0:46.000','DNF',true]);
  }
  assert(await page.evaluate(()=>{
   const game=APEX_MULTIPLAYER;
   startGrid(false,{done:true,x:pl.x,z:pl.z,a:pl.a,finishT:48});
   if(!onlineSpectating||$('spectateStandingsBtn').textContent!=='Live Standings')return false;
   game.syncRoomFinishState(null,null,true);
   game.syncRoomFinishState(onlineNames.map((p,i)=>({user_id:p.id,finish_time_ms:42000+i*1000})),null,true);
   return S==='end'&&$('pos').textContent==='4th'&&$('tt').textContent==='0:45.000'&&!$('table').textContent.includes('DNF');
  }),'saved finish and late authoritative results');
  assert(await page.evaluate(()=>{
   startGrid();
   const game=APEX_MULTIPLAYER,players=onlineNames.map(p=>({user_id:p.id}));
   players[3].finish_time_ms=46000;
   game.syncRoomFinishState(players,performance.now()+20000);
   if(!onlineSpectating||!pl.done||pl.finishT!==46)return false;
   for(const p of players)if(p.user_id!=='id3')game.receiveFinish(p.user_id,47+Number(p.user_id.slice(2)));
   return game.isOnlineEndScreen()&&$('pos').textContent==='1st'&&$('table').children.length===8;
  }),'room restores local finish and last remote finish opens the final table');
  await page.setViewportSize({width:1024,height:560});
  await page.evaluate(async()=>{
   APEX_MULTIPLAYER.endOnlineRace();$('start').hidden=false;
   setMode(true);splitNoAi=false;await loadRace();
   MIR.p1=MIR.p2=true;setCam(CAM_COCKPIT);render(0);$('perf').hidden=false;
  });
  assert(await page.evaluate(()=>{
   const rect=id=>$(id).getBoundingClientRect(),p=rect('perf'),a=rect('mirC'),b=rect('mirC2');
   return splitRace&&cars.length===32&&a.height&&b.height&&p.height&&p.top>=0&&p.bottom<=a.top-6&&p.bottom<b.top;
  }),'monitor clears both mirrors at split minimum');
  await capture('split-mirrors');
  assert(await page.evaluate(()=>{
   for(const [i,c] of cars.entries()){c.done=true;c.finishT=46+i;order.push(c)}
   endRace();
   return !$('perf').getClientRects().length&&$('table').children.length===32&&
     !$('splitEnd').hidden&&!$('homeBtn').hidden&&$('backToLobbyBtn').hidden&&$('endLeaveBtn').hidden;
  }),'32-car split standings');
  assert.deepEqual(errors,[]);
  console.log('Online results and mirror clearance passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
