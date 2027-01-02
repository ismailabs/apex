'use strict';
// Run with the repository served over HTTP and playwright-core on NODE_PATH.
// Optional first argument limits checks to menu, matrix, mirrors or storms.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const out=process.env.REVIEW||path.join(require('node:os').tmpdir(),'apex-qa');
fs.mkdirSync(out,{recursive:true});
const only=process.argv[2],run=name=>!only||only===name;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.APEX_BROWSER,headless:true});
 const errors=[];
 try{
 const page=async touch=>{
  const p=await browser.newPage({hasTouch:touch,isMobile:touch,viewport:{width:1280,height:720},serviceWorkers:'block'});
  p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
  p.on('console',m=>{if(/THREE.WebGLProgram|NaN|skipped:/.test(m.text()))errors.push(m.text().slice(0,300))});
  if(process.env.APEX_LOCAL_THREE)await p.route('**/three.min.js',r=>r.fulfill({path:require.resolve('three'),contentType:'application/javascript'}));
  p.setDefaultTimeout(60000);
  await p.goto(process.env.APEX_URL||'http://127.0.0.1:8000/',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>typeof S!=='undefined'&&!Loading.active);
  await p.evaluate(mode=>{
   CircuitFX.set('mode',mode);
   if(CircuitFX.prefs.mode!==mode)throw Error('Unknown mode '+mode);
   window.startCheck=(idx,id,split=false,car=11)=>{
    if(S!=='menu')quitToHome();
    setMode(split);pickMap(idx);pick(car);if(split){pickP2(car);$('splitRivals').value='duel';$('splitRivals').onchange()}
    $('opponents').value='solo';$('condition').value=id;
    init();S='race';
    MIR.single=MIR.p1=MIR.p2=true;paused=true;setCam(2);
   };
   window.drawCheck=()=>{renderer.info.reset();for(const c of cars)syncModel(c,.016);clock+=.016;updateHUD();render(1/60)};
  },process.env.APEX_MODE||'Adaptive');
  return p;
 };
 const shot=(p,name)=>p.screenshot({path:path.join(out,name+'.jpg'),quality:90});
 if(run('menu'))for(const touch of [false,true]){
  const p=await page(touch),click=sel=>touch?p.tap(sel):p.click(sel);
  for(const [width,height] of (touch?[[640,360],[844,390]]:[[640,360],[808,587],[1024,560],[1366,768],[2560,1080]])){
   await p.setViewportSize({width,height});
   await p.selectOption('#opponents','ai');
   await click('#diffLabel');
   for(const k of [0,1,2,3,4]){
    await click('#d'+k);
    assert(await p.evaluate(k=>!$('picker').hidden&&selectedDiff===k&&$('d'+k).ariaPressed==='true'&&$('d'+k).querySelector('svg')!==null,k));
   }
   await shot(p,'menu'+width+(touch?'t':''));
   const bounds=()=>p.evaluate(()=>[...document.querySelectorAll('#gridSetup button,#gridSetup select,#picker,#picker button,#picker b,#picker small,#diffDesc')].filter(e=>{
    const r=e.getBoundingClientRect();
    return e.offsetWidth&&(r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5||e.scrollWidth>e.clientWidth+2||e.scrollHeight>e.clientHeight+2);
   }).map(e=>[e.id||e.textContent,e.clientWidth,e.scrollWidth,e.clientHeight,e.scrollHeight]));
   assert.deepEqual(await bounds(),[]);
   if(!touch){
    await p.keyboard.press('ArrowLeft');await p.keyboard.press('Enter');
    assert(await p.evaluate(()=>selectedDiff===3&&!$('picker').hidden));
    await p.keyboard.press('Escape');
    assert(await p.evaluate(()=>$('picker').hidden&&$('settingsPanel').hidden));
    assert(await p.evaluate(()=>$('picker').hidden&&document.activeElement===$('diffLabel')));
    await p.keyboard.press('Enter');
   }
   if(touch)await p.touchscreen.tap(8,8);else await p.mouse.click(8,8);
   assert(await p.evaluate(()=>$('picker').hidden));
   await p.selectOption('#opponents','solo');
   assert(await p.isHidden('#diffLabel'));
   assert.deepEqual(await bounds(),[]);
   await p.selectOption('#opponents','ai');
   await shot(p,'setup'+width+(touch?'t':''));
   await click('#chooseMap');
   assert(await p.evaluate(()=>{
    const order=[WORLD_INDEX,...circuitMenu],buttons=[...$('mapList').querySelectorAll('button')];
    return buttons.length===order.length&&buttons.every((b,i)=>
      b.id==='m'+order[i]&&b.querySelector('small').textContent===circuitDistances[order[i]]&&
      b.querySelector('img').height>10&&b.scrollHeight<=b.clientHeight+1&&
      !/\bturns?\b/i.test([b.textContent,b.title,b.getAttribute('aria-label')].join(' ')));
   }));
   await click('#m2');
   await p.keyboard.press('Escape');
   assert(await p.evaluate(()=>selectedMap===2&&$('picker').hidden&&$('settingsPanel').hidden));
   await click('#chooseMap');
   await shot(p,'circuit'+width+(touch?'t':''));
   const rect=await p.locator('#mapList').boundingBox();
   const x=rect.x+rect.width*.48,y=rect.y+rect.height*.8;
   if(touch){
    const cdp=await p.context().newCDPSession(p);
    const gesture=(type,dy)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y:y-dy}]});
    await gesture('touchStart',0);
    for(let i=1;i<=6;i++)await gesture('touchMove',i*14);
    await gesture('touchEnd',0);await cdp.detach();
   }else{
    await p.mouse.move(x,y);await p.mouse.wheel(0,240);
   }
   await p.waitForTimeout(240);
   assert(await p.evaluate(()=>!$('picker').hidden&&selectedMap===2&&
    ['picker','mapList'].every(id=>{const el=$(id);return el.scrollHeight<=el.clientHeight+1&&el.scrollWidth<=el.clientWidth+1&&el.scrollTop===0})));
   if(touch)await click('#closePicker');
   else{await p.focus('#closePicker');await p.keyboard.press('Enter')}
   assert(await p.evaluate(()=>$('picker').hidden&&document.activeElement===$('chooseMap')));
   await click('#chooseMap');
   // The final row must be reachable by both pointer and touch, even in landscape.
   await p.locator('#m8').scrollIntoViewIfNeeded();
   assert(await p.evaluate(()=>{
    const el=$('m8'),r=el.getBoundingClientRect();
    return r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1&&
      [r.top+5,r.bottom-5].every(y=>el.contains(document.elementFromPoint(r.left+r.width/2,y)));
   }));
   await click('#m8');
   assert(await p.evaluate(()=>selectedMap===8&&$('m8').ariaPressed==='true'&&!$('picker').hidden));
   const outside=await p.evaluate(()=>{
    const modal=$('picker').getBoundingClientRect();
    for(const id of ['goBtn','settingsBtn','prevCar','nextCar','diffLabel']){
     const r=$(id)?.getBoundingClientRect();if(!r?.width)continue;
     const x=r.left+r.width/2,y=r.top+r.height/2;
     if(x<modal.left||x>modal.right||y<modal.top||y>modal.bottom)return [x,y];
    }
    return [8,8];
   });
   const car=await p.evaluate(()=>selected);
   if(touch)await p.touchscreen.tap(...outside);else await p.mouse.click(...outside);
   assert(await p.evaluate(i=>S==='menu'&&!Loading.active&&$('settingsPanel').hidden&&$('picker').hidden&&selected===i,car));
   console.log('Menu',touch?'touch':'pointer and keys',width,height);
  }
  await p.reload({waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>typeof S!=='undefined'&&!Loading.active);
  assert.deepEqual(await p.evaluate(()=>[selectedMap,selectedDiff]),[8,touch?4:3]);
  await p.close();
 }
 if(run('matrix')){
  const p=await page(false);
  const count=await p.evaluate(()=>APEX_MAPS.LIST.length);
  for(let idx=0;idx<count;idx++)for(const id of ['sunny','sunrise','sunset','rain','night','nightRain']){
   const row=await p.evaluate(([idx,id])=>{
    startCheck(idx,id);setCam(0);drawCheck();drawCheck();
    let lampCount=0,peak=0;
    mapGroup.traverse(o=>{
     if(o.userData.fixtures)lampCount=o.userData.fixtures;
     const f=o.geometry?.attributes.fixture;
     if(f)for(const v of f.array)peak=Math.max(peak,v);
    });
    return [activeMap.id,weather.id,pl.handling.grip,!!mapGroup.getObjectByName('Circuit lights'),lampCount,+peak.toFixed(2),renderer.info.render.calls,renderer.getContext().getError()];
   },[idx,id]);
   console.log(...row);
   const night=id.startsWith('night');
   const lamps=idx>=8||[1,2,7].includes(idx)||(idx===0&&night);
   assert.equal(row[1],id);assert.equal(row[2],['rain','nightRain'].includes(id)?.75:1);
   assert.equal(row[3],lamps&&night);assert.equal(!!row[4],lamps);assert.equal(row[5]>0,lamps&&night);
   assert(row[6]>20&&!row[7]);
   if(idx===1)await shot(p,'weather-'+id);
  }
  await p.close();
 }
 if(run('mirrors')){
  const p=await page(false);
  for(const split of [false,true]){
   await p.evaluate(split=>{startCheck(1,'night',split);paused=false;K.KeyW=K.ArrowUp=1},split);
   await p.waitForFunction(()=>pl.spd>8&&MIR.on);
   for(const [width,height] of split?[[1280,720],[1024,560]]:[[1280,720],[640,360],[1280,720]]){
    await p.setViewportSize({width,height});
    await p.waitForFunction(w=>W===w&&MIR.key===(w<960?'mobile':splitRace?'split':'desktop'),width);
    const count=split?6:width<960?1:3;
    await p.waitForFunction(n=>document.querySelectorAll('#mirrors i.on').length===n,count);
    // Read the final composited pixels inside each frame, excluding the border.
    const result=await p.evaluate(async()=>{
     const read=()=>new Promise(resolve=>requestAnimationFrame(()=>{
      const gl=renderer.getContext(),scale=renderer.domElement.width/W;
      resolve([...document.querySelectorAll('#mirrors i.on')].map(e=>{
       const r=e.getBoundingClientRect(),a=new Uint8Array(60*24*4);
       gl.readPixels(Math.floor((r.x+r.width/2)*scale)-30,Math.floor((H-r.y-r.height/2)*scale)-12,60,24,gl.RGBA,gl.UNSIGNED_BYTE,a);
       return [e.id,a];
      }));
     }));
     const a=await read(),x=pl.x;
     await new Promise(r=>setTimeout(r,480));
     const b=await read();
     return {travel:Math.abs(x-pl.x),views:a.map(([id,v],i)=>[id,new Set(v).size,v.reduce((n,x,k)=>n+(Math.abs(x-b[i][1][k])>4),0)])};
    });
    console.log('Rear views',width,JSON.stringify(result));
    await shot(p,'rear-'+width+(split?'split':''));
    assert(result.travel>0&&result.views.length===count&&result.views.every(([,tones,changed])=>tones>10&&changed>80));
    await p.keyboard.press('c');
    await p.waitForFunction(()=>splitRace?document.querySelectorAll('#mirrors i.on').length===3:!MIR.on);
    await p.keyboard.press('c');await p.waitForFunction(n=>MIR.on&&document.querySelectorAll('#mirrors i.on').length===n,count);
   }
   await p.evaluate(()=>{paused=true;quitToHome()});
  }
  await p.close();
 }
 if(run('storms')){
  const p=await page(false);
  for(const split of [false,true])for(const id of ['rain','nightRain']){
   const result=await p.evaluate(([split,id])=>{
    startCheck(1,id,split,4);
    const storm=weather.storm;storm.reset(311);
    // Hold a continuous lead through the old trigger and the first thunder.
    K.KeyW=1;const first=storm.next,claps=storm.clap;
    let samples=0,flash=0,held=0;
    while(raceT<first+3){
     K.KeyD=+(raceT>first-.18&&raceT<first+.3);
     step(STEP);
     if(!pl2||score(pl)>score(pl2))held+=STEP;else held=0;
     if(pl.stunned||pl.struckUntil||pl.thr!==1)throw Error('Input interrupted at '+raceT);
     if(storm.flash>.25){
      if(pl.st<=0||!K.KeyD)throw Error('Missing steering during flash');
      flash++;if(flash===1)drawCheck();
     }
     samples++;
    }
    drawCheck();
    return [samples,flash,storm.clap-claps,held,weather.id,pl.handling.grip,MIR.on];
   },[split,id]);
   console.log('Lead',split,id,result);
   assert(result[1]>0&&result[2]===1&&result[3]>6&&result[4]===id&&result[5]===.75&&result[6]);
  }
  await p.close();
 }
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
