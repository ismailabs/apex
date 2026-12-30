// Optional browser QA. Node with playwright-core and three@0.128.0 on NODE_PATH.
// Offline fixture. Online transport and server lifecycle use multiplayer-e2e.test.js.
const pw=require('playwright-core');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const folder=path.join(require('node:os').tmpdir(),'apex-qa');
fs.mkdirSync(folder,{recursive:true});
(async()=>{
 const b=await pw.chromium.launch({executablePath:process.env.APEX_BROWSER,headless:true,args:['--enable-webgl','--disable-background-networking','--disable-extensions','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
 try{
  const mobile=process.argv.includes('--mobile');
  const p=await b.newPage({hasTouch:mobile,isMobile:mobile,viewport:mobile?{width:844,height:390}:{width:1366,height:768},serviceWorkers:'block'});
  const errors=[];
  p.on('console',m=>{if(m.text().includes('THREE.WebGLProgram'))errors.push(m.text().slice(0,300))});
  p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
  if(!process.env.APEX_URL)await p.route('**/*',r=>{
    const url=new URL(r.request().url());
    if(url.pathname.endsWith('/three.min.js'))return r.fulfill({path:require.resolve('three'),contentType:'application/javascript'});
    if(['/net.js','/lobby-ui.js'].includes(url.pathname))return r.fulfill({body:'',contentType:'application/javascript'});
    if(url.hostname!=='127.0.0.1')return r.abort();
    return r.fulfill({path:url.pathname.slice(1)||'index.html'});
  });
  await p.goto(process.env.APEX_URL||'http://127.0.0.1:8124/',{waitUntil:'domcontentloaded',timeout:120000});
  await p.waitForTimeout(800);
  const snap=async n=>{
    if(process.env.APEX_NOSNAP)return;
    await p.waitForTimeout(300);await p.screenshot({path:path.join(folder,n+'.jpg'),quality:88});
  };
  assert.deepEqual(errors,[]);
  await snap('menu');
  console.log(await p.evaluate(()=>{
    const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
    return [ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),gl.getContextAttributes().antialias,navigator.deviceMemory];
  }));
  if(process.argv.includes('--weather')){
    await p.waitForFunction(()=>!Loading.active);
    for(const [width,height] of [[640,360],[844,390],[1024,560],[1080,720],[1081,600],[1352,630],[2560,1080]]){
      await p.setViewportSize({width,height});
      const fit=await p.evaluate(()=>{
        pickMap(5);$('condition').value='nightRain';
        const controls=[...document.querySelectorAll('#gridSetup button,#gridSetup select,#modeList button,#circuit,#condition selectedcontent')];
        return controls.filter(e=>e.offsetWidth&&(e.scrollWidth>e.clientWidth+1||e.getBoundingClientRect().right>innerWidth+1||e.scrollHeight>e.clientHeight+2)).map(e=>[e.id||e.tagName,e.clientWidth,e.scrollWidth]);
      });
      assert.deepEqual(fit,[],'Navigation overflow at '+width+': '+JSON.stringify(fit));
      if(width===640||width===1352)await snap('weatherMenu'+width);
    }
    await p.setViewportSize(mobile?{width:640,height:360}:{width:1024,height:560});
    const lamps=await p.evaluate(mobile=>{
      setMode(!mobile);pickMap(2);pick(1);init();S='race';
      return POOL_A.map(m=>{
        const sides=[false,false];
        m.body.traverse(o=>{
          if(!o.isMesh||(o.material!==HC.lamp&&!o.material.userData.amber))return;
          const a=o.geometry.attributes.position;
          for(let i=0;i<a.count;i++)if(a.getX(i)>1)sides[+(a.getZ(i)>0)]=true;
        });
        return [m.carId,...sides];
      });
    },mobile);
    console.log('Lenses',lamps);
    assert(lamps.length===24&&lamps.every(([,l,r])=>l&&r));
    const states=await p.evaluate(()=>{
      if(!weather.night||!weather.wet)throw Error('Missing combined condition');
      window.moveDriver=d=>{
        const i=station(d);
        Object.assign(pl,{idx:i,x:P[i][0],z:P[i][1],a:T[i],vx:0,vz:0,onTrack:true});
        camStates[0].snap=true;weather.surface(pl);
        return [weather.covered(pl),pl.handling.grip,pl.water,pl.crosswind];
      };
      return [1530,1600,1800,2070,2130].map(moveDriver);
    });
    assert.deepEqual(states.map(s=>s[1]),[.75,1,1,1,.75]);
    assert(states.slice(1,4).every(s=>s[0]&&!s[2]&&!s[3]));
    await p.evaluate(()=>moveDriver(1800));
    await snap(mobile?'dryMobile':'drySplit');
    if(!mobile)assert(await p.evaluate(()=>pl2.handling.grip===.75&&!weather.covered(pl2)));
    await p.evaluate(()=>moveDriver(1490));
    await snap(mobile?'wetMobile':'wetSplit');
    const thunder=await p.evaluate(()=>{
      const storm=weather.storm;
      storm.reset(77);const before=storm.clap,at=storm.next;
      storm.step(at);storm.step(at);
      for(let i=1;i<40;i++)storm.step(at+i*.1);
      storm.reset(77);
      return storm.clap-before;
    });
    assert.equal(thunder,1);
    for(const id of ['rain','nightRain']){
     const audio=await p.evaluate(async id=>{
      if(weather.id!==id){quitToHome();$('condition').value=id;init();S='race'}
      if(weather.id!==id||!weather.wet)throw Error('Missing storm '+id);
      async function level(clap,silent){
        const ctx=new OfflineAudioContext(1,11025,44100),out=ctx.createGain();
        const limiter=ctx.createDynamicsCompressor();
        limiter.threshold.value=-8;limiter.ratio.value=14;limiter.attack.value=.003;
        limiter.connect(ctx.destination);out.connect(limiter);
        const update=createMix(ctx,out),previous=muted;
        const count=weather.storm.clap,rumble=weather.storm.rumble;
        try{
          muted=silent;out.gain.value=silent?0:.8;weather.storm.clap=clap;weather.storm.rumble=0;
          update(true,pl,[],false,false,0);
        }finally{muted=previous;weather.storm.clap=count;weather.storm.rumble=rumble}
        const samples=(await ctx.startRendering()).getChannelData(0).slice(300,2800);
        return Math.sqrt(samples.reduce((total,x)=>total+x*x,0)/samples.length);
      }
      return [await level(0,false),await level(1,false),await level(1,true)];
     },id);
     console.log(id,'ambient, thunder and muted RMS',audio);
     assert(audio[1]>audio[0]*1.5&&audio[2]===0);
    }
    if(!mobile){
      for(const id of ['sunny','sunrise','sunset','night','rain','nightRain']){
        const flags=await p.evaluate(id=>{
          quitToHome();setMode(false);pickMap(0);$('condition').value=id;init();
          return [weather.id,weather.night,weather.wet,weather.covered(pl)];
        },id);
        assert.deepEqual(flags,[id,['night','nightRain'].includes(id),['rain','nightRain'].includes(id),false]);
        await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      }
    }
    console.log('Combined weather, tunnel transitions and ambient thunder passed');
  }else if(mobile){
    await p.waitForSelector('#loading',{state:'hidden'});
    const full=()=>p.waitForFunction(()=>!!document.fullscreenElement);
    const exit=()=>p.evaluate(()=>document.exitFullscreen());
    assert(await p.evaluate(()=>mobileUI&&!document.fullscreenElement));
    await p.tap('#settingsBtn');
    await full();
    for(let i=0;i<3;i++){
      await p.tap('#fsSettingsBtn');
      await p.waitForFunction(()=>!document.fullscreenElement&&!fullRequestActive);
      assert.equal(await p.textContent('#fsSettingsBtn'),'Full screen');
      await p.tap('#fsSettingsBtn');
      await full();
      assert.equal(await p.textContent('#fsSettingsBtn'),'Exit full screen');
    }
    await exit();
    await p.evaluate(()=>document.documentElement.requestFullscreen=()=>Promise.reject(new Error('denied')));
    await p.tap('#fsSettingsBtn');
    assert(await p.evaluate(()=>!fullRequestActive&&!document.fullscreenElement));
    await p.evaluate(()=>delete document.documentElement.requestFullscreen);
    await p.tap('#fsSettingsBtn');
    await full();
    await p.tap('nav button:text("HUD")');
    await p.check('section:visible input[type=checkbox]');
    await exit();
    await p.tap('#settingsClose');
    assert(await p.evaluate(()=>!document.fullscreenElement));
    await p.tap('#goBtn');
    await full();
    await p.waitForFunction(()=>!Loading.active&&S==='race'&&!$('perf').hidden&&$('perf').textContent.includes('p95'));
    assert.deepEqual(await p.locator('#perf').evaluate(el=>{
      const css=getComputedStyle(el);
      return [css.backgroundColor,css.backgroundImage,css.textShadow!=='none'];
    }),['rgba(0, 0, 0, 0)','none',true]);
    await snap('mobile-hud');
    await exit();
    await p.tap('#settingsBtn');
    await p.tap('nav button:text("Graphics")');
    await p.tap('#fsSettingsBtn');
    await full();
    await p.tap('#fsSettingsBtn');
    await p.waitForFunction(()=>!document.fullscreenElement&&!fullRequestActive);
    await p.tap('#settingsClose');
    await p.tap('#tCam');
    assert(await p.evaluate(()=>!document.fullscreenElement));
    await p.tap('#settingsBtn');
    await p.tap('#restartRaceBtn');
    assert(await p.evaluate(()=>!document.fullscreenElement));
    await p.waitForFunction(()=>!Loading.active&&S==='count');
    console.log('Mobile first tap, repeated toggles, denial recovery, start, live HUD and windowed restart passed');
  }else if(process.argv.includes('--bench')){
    console.log('Circuit mode tier FPS p50ms p95ms p99ms draws triangles buildMs geometries textures speed state');
    for(const [idx,split] of [[3,false],[4,false],[1,false],[2,false],[0,false],[3,true],[4,true],[1,true],[2,true],[3,false]]){
 if(process.env.APEX_MAP&&Number(process.env.APEX_MAP)!==idx)continue;
 const result=await p.evaluate(async([idx,split,preset,cockpit])=>{
  if(S!=='menu')quitToHome();
  if(cockpit){Graphics.prefs.quality='Medium';Graphics.save('quality')}
  setMode(split);pickMap(idx);$('condition').value=preset;init();S='race';K.KeyW=1;K.ArrowUp=1;
  if(cockpit){MIR.single=MIR.p1=MIR.p2=true;setCam(CAM_COCKPIT)}
  const wait=()=>new Promise(r=>requestAnimationFrame(r));
  await wait();
  let t=lastDraw,start=t,ms=[];
  do{
    await wait();
    const n=lastDraw;
    if(n===t)continue;
    if(t-start>2900)ms.push(n-t);
    t=n;
  }while((t-start<6500||ms.length<30)&&performance.now()-start<30000);
  if(ms.length<30)throw Error('Not enough rendered frames');
  if(cockpit&&(!MIR.on||!renderer.shadowMap.enabled))throw Error('Missing mirror or shadow pass');
  ms.sort((a,b)=>a-b);
  return [activeMap.id,split?'split':'solo',Graphics.presets[Graphics.level()],(1000*ms.length/ms.reduce((a,b)=>a+b)).toFixed(1),...[.5,.95,.99].map(q=>ms[Math.floor(ms.length*q)].toFixed(1)),Graphics.stats.calls,Graphics.stats.triangles,Graphics.stats.load,Graphics.stats.geometries,Graphics.stats.textures,+pl.spd.toFixed(1),S];
 },[idx,split,process.env.APEX_WEATHER||"sunny",process.argv.includes("--cockpit")]);assert.equal(result.at(-1),'race');assert(result.at(-2)>0);console.log(result.join(' '));await snap('track'+idx+split);
}
  }else if(process.argv.includes('--views')){
    await p.setViewportSize({width:960,height:540});
    if(process.env.APEX_WEATHER)await p.selectOption('#condition',process.env.APEX_WEATHER);
    await p.evaluate(()=>{Graphics.prefs.quality='Medium';Graphics.save('quality')});
    const dims=await p.evaluate(()=>POOL_A.map(m=>{
      const bounds=new THREE.Box3();
      m.group.updateMatrixWorld(true);
      const inv=m.group.matrixWorld.clone().invert();
      const v=new THREE.Vector3();
      for(const obj of m.detail)obj.traverse(o=>{
        if(!o.geometry)return;
        const attr=o.geometry.attributes.position;
        for(let i=0;i<attr.count;i++){
          bounds.expandByPoint(v.fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld).applyMatrix4(inv).multiply(m.group.scale));
        }
      });
      const wh=m.wheels.map(w=>w.parent.position.x*m.group.scale.x);
      const size=bounds.getSize(v);
      // The old physics profiles for the replaced cars must not squash the new bodies.
      const [length,height,width,base]=({
        mp44:[5.46,1.15,2,3.6],chiron:[4.65,1.18,2.06,2.71],
        jesko:[4.8,1.19,2.03,2.7],m720s:[5.14,1.15,1.98,2.67]
      })[m.carId]||['length','height','width','base'].map(k=>Dynamics.profiles[m.carId][k]);
      const s={length,height,width,base};
      for(const wheel of m.wheels){
        if(Math.abs(wheel.parent.position.y-wheel.userData.r)>.001)throw Error('Floating wheel '+m.carId);
        if(!Number.isFinite(wheel.userData.r))throw Error('Bad tyre '+m.carId);
      }
      for(const [distance,lod] of [[0,0],[37,1],[310,2],[37,1],[0,0]]){
        vehicleLOD(m,distance);
        const levels=[m.detail.every(o=>o.visible),m.midCar.visible,m.distant.visible];
        if(!levels[lod]||levels.filter(Boolean).length!==1)throw Error('LOD '+m.carId);
      }
      if(!m.midCar.children.some(o=>o.material.map))throw Error('Missing middle livery '+m.carId);
      if(!Number.isFinite(size.x+size.y+size.z))throw Error('Bad bounds '+m.carId);
      return [m.carId,size.x/s.length,size.y/s.height,size.z/s.width,(Math.max(...wh)-Math.min(...wh))/s.base];
    }));
    for(const [name,length,height,width,base] of dims){
      console.log(name,'dimension ratios',length,height,width,base);
      assert(Math.abs(base-1)<.01&&Math.abs(length-1)<.06&&Math.abs(height-1)<.06&&Math.abs(width-1)<.13);
    }
    for(let i=0;i<24;i++){
      await p.evaluate(i=>pick(i),i);
      const expected=['F1-75','LaFerrari Aperta','W16 Mistral','Jesko Attack','911 GT3 R rennsport','Aventador SVJ','Valkyrie','Speedtail','AMR22','RB20','W16','499P #50','M4 GT3 EVO','RB17','Solus GT','F80','Corvette Z06 GT3.R','Terzo Millennio','Bolide','Huayra R Evo','Evija','Nevera R','Owl','Fulminea'];
      assert.equal(await p.textContent('#model'),expected[i]);
      await snap('studio-'+i);
      for(const [name,radians] of [['side',.656],['front',-1.57],['rear',Math.PI]]){
        await p.evaluate(t=>{
          const el=document.getElementById('spinZone');
          const capture=el.setPointerCapture;
          el.setPointerCapture=()=>{};
          const pointerId=1;
          el.onpointerdown({pointerId,clientX:0});el.onpointermove({pointerId,clientX:t/.011});el.onlostpointercapture({pointerId});
          el.setPointerCapture=capture;
        },radians);
        await snap(name+'-'+i);
      }
      await p.evaluate(()=>{pickMap(3);init();cd=900;setCam(0)});
      await snap('chase-'+i);
      if(process.env.APEX_WEATHER){
        await p.evaluate(()=>{S='race';K.KeyB=1;camStates[0].look=1;camStates[0].snap=true});
        await snap('headlights-'+i);
        await p.evaluate(()=>{K.KeyB=0;camStates[0].look=0});
      }
      await p.evaluate(()=>setCam(CAMN.findIndex(n=>/cockpit/i.test(n))));
      await snap('cockpit-'+i);
      await p.evaluate(()=>{setCam(0);quitToHome()});
    }
  }else if(process.argv.includes('--switch')){
    const previous=new Map();
    for(const idx of [3,4,1,2,3,4,1,2,3]){
      const info=await p.evaluate(async idx=>{
        if(S!=='menu')quitToHome();
        pickMap(idx);init();cd=900;
        for(let frame=0;frame<6;frame++)await new Promise(r=>requestAnimationFrame(r));
        return [renderer.info.memory.geometries,renderer.info.memory.textures,renderer.info.programs.length];
      },idx);
      console.log('Map',idx,'geometries textures programs',info);
      if(previous.has(idx)){
        const prev=previous.get(idx);
        assert(info[0]<=prev[0]+5&&info[1]<=prev[1]+2,'unexpected resource growth on map '+idx);
      }
      previous.set(idx,info);
    }
  }else if(process.argv.includes('--audio')){
   const rendered=await p.evaluate(async()=>{
 const out=[];
 for(const spec of Object.values(Dynamics.profiles)){
  const sr=22050,ctx=new OfflineAudioContext(1,sr*2,sr);
  let t=0;
  AC=new Proxy(ctx,{get(target,key){if(key==='currentTime')return t;const v=target[key];return typeof v==='function'?v.bind(target):v}});
  const bus=ctx.createGain();bus.connect(ctx.destination);
  const update=createMix(AC,bus);
  const c={spec,x:0,z:0,spd:0,gear:1,onTrack:true,thr:0,a:0,load:0,rpm:spec.idle};
  for(let i=0;i<120;i++){
    t=i/60;c.thr=c.load=t>=.25&&t<1.55?.99:0;
    if(!spec.electric){c.gear=t>=1&&t<1.8?2:1;c.shiftTime=i>=60&&i<65?.06:0;}
    c.rpm=spec.idle+(spec.limit-spec.idle)*Math.max(0,Math.min(1,t<1?(t-.25)/.75:t<1.55?.65+(t-1)*.6:1-(t-1.55)*2));
    // Motor pitch and level track road speed. Exercise the full reduction.
    if(spec.electric)c.spd=spec.gears[0]/3.6*c.rpm/spec.limit;
    update(true,c,[],false,false,0);
  }
  const data=(await ctx.startRendering()).getChannelData(0);
  const peak=Math.max(...data.map(Math.abs)),rms=Math.sqrt(data.reduce((s,x)=>s+x*x,0)/data.length);
  if(!Number.isFinite(peak)||peak>1||rms<.01)throw Error(spec.id+' peak '+peak+' RMS '+rms);
  if(spec.electric&&(peak>.17||rms>.06))throw Error(spec.id+' EV too loud, peak '+peak+' RMS '+rms);
  out.push({id:spec.id,peak:peak.toFixed(2),rms:rms.toFixed(3),data:Array.from(data,n=>Math.round(n*32767))});
 }
 // Measure stereo energy with the other driver across the circuit and no AI.
 const stereo=new OfflineAudioContext(2,22050,22050);
 AC=stereo;
 const masterSplit=stereo.createGain();masterSplit.connect(stereo.destination);
 const mixSplit=createMix(stereo,masterSplit);
 const player=(spec,x,rpm)=>({spec,x,z:0,a:0,spd:0,gear:2,onTrack:true,thr:1,load:1,rpm});
 const a=player(Dynamics.profiles.laferrari,0,3200),b=player(Dynamics.profiles.chiron,800,5100);
 mixSplit(true,a,[a,b],false,false,0,b);
 const buffer=await stereo.startRendering();
 const left=buffer.getChannelData(0),right=buffer.getChannelData(1);
 // Undo the equal-power pans. Each residual isolates one local engine.
 const bleed=Math.tan(.68*Math.PI/4);
 const residual=(a,b)=>Math.sqrt(a.reduce((s,v,i)=>s+(v-bleed*b[i])**2,0)/a.length);
 if(!(residual(left,right)>.005&&residual(right,left)>.005))throw Error('Missing split driver');
 AC=null;return out;
});
const samples=rendered.flatMap(o=>o.data),bytes=samples.length*2,wav=Buffer.alloc(44+bytes);
wav.write("RIFF");wav.writeUInt32LE(36+bytes,4);wav.write("WAVEfmt ",8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(22050,24);wav.writeUInt32LE(44100,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write("data",36);wav.writeUInt32LE(bytes,40);samples.forEach((n,i)=>wav.writeInt16LE(n,44+i*2));
require("node:fs").writeFileSync(path.join(folder,'audio.wav'),wav);
console.log(rendered.map(o=>[o.id,o.peak,o.rms]));
  }else{
    await p.waitForSelector('#loading',{state:'hidden'});
    if(!process.argv.includes('--lobby')){
    await p.click('#carLabel');await p.click('#swatches [aria-label="Blue"]');await p.click('#paintBack');
    await p.click('#nextCar');
    await p.click('#chooseMap');await p.click('#m4');await p.click('#closePicker');
    await p.click('#diffLabel');await p.click('#d1');await p.click('#closePicker');
    assert.deepEqual(await p.evaluate(()=>[selected,selectedMap,selectedDiff]),[2,4,1]);
    assert.deepEqual(await p.locator('#mapList small').allTextContents(),
      ['2.047 km','3.337 km','25.344 km','7.004 km','5.891 km','5.810 km','4.309 km','5.513 km','4.940 km','5.412 km','5.542 km','5.451 km']);
    await p.selectOption('#opponents','solo');
    assert(await p.isHidden('#diffLabel'));
    await p.evaluate(()=>{pickMap(0);LAPS=1;init()});
    assert.deepEqual(await p.evaluate(()=>[cars.length,pl.slot,$('rk').parentElement.hidden]),[1,0,true]);
    await p.evaluate(()=>{S='race';raceT=90;pl.laps=2;lapEv(pl)});
    await p.waitForSelector('#end');
    assert.deepEqual(await p.evaluate(()=>[$('pos').textContent,pl.best,$('table').hidden]),['Solo complete',90,true]);
    await p.click('#homeBtn');
    await p.selectOption('#opponents','ai');
    assert(await p.isVisible('#diffLabel'));
    await p.evaluate(()=>{init();if(cars.length!==32)throw Error('Missing AI');quitToHome()});
    await p.click('#settingsBtn');assert.deepEqual(await p.locator('#settingsPanel nav button').allTextContents(),['Graphics','Controls','Camera','HUD']);
    await p.click('nav button:text("HUD")');
    await p.check('section:visible input[type=checkbox]');
    await p.click('#settingsClose');
    assert(await p.evaluate(()=>JSON.parse(localStorage.apexSettings2).fps));
    for(const [w,h] of [[640,360],[844,390],[1024,560],[1024,768],[768,1024],[1366,768],[1920,1080],[2560,1080]]){
 await p.setViewportSize({width:w,height:h}); await p.waitForTimeout(150);
 await p.evaluate(()=>{setMode(false);pick(4)});
 if(w===640)await snap('small');
 if(w>=1024)await p.evaluate(()=>setMode(true));
 if(w===1024)await snap('split');
 assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('#start button, #start select')].filter(b=>{const {top,right,bottom,left,width}=b.getBoundingClientRect();return width&&(top<0||bottom>innerHeight||right>innerWidth||left<0||!b.contains(document.elementFromPoint((left+right)/2,(top+bottom)/2)))}).map(b=>b.id)),[],'controls at '+w);
 if(w===844){await p.evaluate(()=>toggleSettings(true));await snap('settings');await p.evaluate(()=>toggleSettings(false))}
}
await p.setViewportSize({width:900,height:510});
for(let i=0;i<24;i++){await p.evaluate(i=>{setMode(false);pick(i)},i);await snap('car'+i)}

    }
    await p.evaluate(()=>{
 $('roomCondition').value='nightRain';
 Garage.online(true);$('onlineSignIn').hidden=true;
 for(const id of ['roomLobby','startRaceBtn','retryPeersBtn'])$(id).hidden=false;
 $('roomCode').textContent='2034';$('roomLobbySignedIn').textContent='Signed in as Long user name';$('roomMapName').textContent='Spa Francorchamps';$('roomMessage').textContent='A player is reconnecting.';
 $('roomOutline').src='assets/spa.svg';
 const drivers=CARS.slice(0,8).map((c,i)=>({car_id:c.id,user_id:String(i),display_name:'Racer '+(i+1)}));
 $('roomPlayers').innerHTML=drivers.map(({car_id,user_id,display_name},i)=>'<li data-user-id="'+user_id+'"><i class="conn-dot connected"></i><button class="previewCar"><canvas width="160" height="72" data-car-id="'+car_id+'"></canvas></button><span class="driverInfo">'+display_name+'<small>'+CARS[i].name+'</small></span><span class="ready-pill">Not Ready</span><button class="kick-btn">Remove</button></li>').join('');
 pick(0);Garage.updateLobby(drivers,'0');
 window.fixtureDrivers=drivers;
});
for(const [width,height] of [[640,360],[844,390],[1024,560],[1024,768],[768,1024],[1366,768],[1920,1080],[2560,1080]]){
 await p.setViewportSize({width,height});
 const checks=await p.evaluate(()=>['onlineSignIn','lobbyHome','roomLobby'].map(id=>{
  for(const target of ['onlineSignIn','lobbyHome','roomLobby'])$(target).hidden=id!==target;
  const el=$(id),rect=el.getBoundingClientRect();
  return [id,rect.top.toFixed(),rect.bottom.toFixed(),$('online').scrollHeight-innerHeight,...[...el.querySelectorAll('button,select,input')].filter(b=>{
    const {top,bottom,right,left,width}=b.getBoundingClientRect();
    const row=b.closest('#roomPlayers li');
    if(row){
      const rail=$('roomPlayers'),r=rail.getBoundingClientRect();
      if(rail.scrollWidth>rail.clientWidth+1)return true;
      if(bottom>r.bottom||top<r.top){
        rail.scrollTop=row.offsetTop-rail.offsetTop;
        const pos=b.getBoundingClientRect();
        const hit=b.contains(document.elementFromPoint(pos.x+pos.width/2,pos.y+pos.height/2));
        rail.scrollTop=0;
        return !hit;
      }
    }
    return width&&(top<0||bottom>innerHeight||left<0||right>innerWidth||!b.contains(document.elementFromPoint((left+right)*.5,(top+bottom)*.5)));
  }).map(b=>b.id)];
 }));
 if([640,1024,1366,2560].includes(width))await snap('fit'+width);
 for(const [id,top,bottom,scroll,...bad] of checks){
   assert(+top>=0&&+bottom<=height&&!scroll&&!bad.length,JSON.stringify([width,id,top,bottom,scroll,bad]));
 }
 console.log('Menus passed',width,height);
 if(width===640||width===1366){
   await p.waitForFunction(()=>$('lobbyStudio').dataset.carId==='mp44');
   await snap("lobby"+width);
   const canvas=p.locator('#lobbyStudio'),rect=await canvas.boundingBox();
   const image=()=>p.screenshot({clip:rect});
   const initial=await image();
   await p.mouse.move(rect.x+20,rect.y+30);await p.mouse.down();
   await p.mouse.move(rect.x+rect.width*.45,rect.y+30,{steps:4});await p.mouse.up();
   await p.waitForTimeout(220);
   assert(!(await image()).equals(initial));
   await p.evaluate(()=>Garage.inspect('2'));
   await p.waitForFunction(()=>$('lobbyStudio').dataset.carId==='chiron');
   await p.evaluate(()=>Garage.updateLobby(window.fixtureDrivers.slice(0,2),'0'));
   await p.waitForFunction(()=>$('lobbyStudio').dataset.carId==='mp44');
   assert.equal(await p.evaluate(()=>selected),0);
   await p.evaluate(()=>Garage.updateLobby(window.fixtureDrivers,'0'));
 }
}
  }
  assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
