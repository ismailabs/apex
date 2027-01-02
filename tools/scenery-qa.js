// Use --laps for moving views and resource checks. Run against the local root. Example: node tools/scenery-qa.js <output dir> singapore shanghai
'use strict';
const {chromium}=require('playwright-core');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [dir,...filter]=process.argv.slice(2);
assert(dir,'supply a separate capture directory');
if(dir!=='--laps')fs.mkdirSync(dir,{recursive:true});
// Exercise actual solo lap physics with compact rendered samples. Make
// repeated visits to both skyline venues with different skies and LODs.
async function laps(page,maps,errors){
 const presets=['Low','Medium','High','Epic','Ultra','Auto'];
 const cities=['singapore','shanghai'];
 const runs=maps.filter(id=>!cities.includes(id)).map((id,i)=>[id,presets[i%6],i%2?'nightRain':'night']);
 for(const [i,q] of presets.entries())for(const id of cities)runs.push([id,q,['night','sunny','nightRain'][i%3]]);
 for(let i=0;i<3;i++)for(const id of cities)runs.push([id,'Medium','night']);
 const steady={};
 for(const [id,q,sky] of runs){
  const result=await page.evaluate(([id,q,sky])=>{
   CircuitFX.set('quality',q);
   setMode(false);$('opponents').value='solo';$('condition').value=sky;
   pick(CARS.findIndex(c=>c.id==='evija'));pickMap(APEX_MAPS.LIST.findIndex(m=>m.id===id));
   LAPS=1;init();cd=.001;step(STEP);
   if(window.previousAtlas?.width>1)throw Error('Old city atlas retained');
   const city=mapGroup.getObjectByName('City windows');
   if(['shanghai','interlagos','singapore'].includes(id)){
    const mask=city.material.emissiveMap;
    if(!!mask!==weather.night||mask===city.material.map)throw Error('Incorrect window mask '+id);
    if(mask){
     const g=mask.image.getContext('2d'),data=g.getImageData(0,0,mask.image.width,mask.image.height).data;
     let bright=0,black=0;
     for(let i=0;i<data.length;i+=4){
      if(data[i]+data[i+1]+data[i+2]>300)bright++;
      if(!(data[i]+data[i+1]+data[i+2]))black++;
     }
     if(bright<data.length*.01||black<data.length*.08)throw Error('No contrast in lit windows');
    }
   }
   window.previousAtlas=city?.material.map.image;
   const original=playerInput,reset=respawn;
   let resets=0,frame=0,peak=0;
   playerInput=()=>ai(pl,STEP);respawn=c=>{resets++;reset(c)};
   MIR.single=true;
   try{
    const seen=new Set();
    for(let k=0;k<N*30&&!pl.done;k++){
     step(STEP);
     if(!(k%20))seen.add(Math.floor(pl.idx*64/N));
     if(k%Math.max(120,Math.floor(N*.24))!==0)continue;
     if(!(frame%10))setCam(frame%20?CAM_COCKPIT:CAM_CHASE);
     K.KeyB=Number(frame%20===6);
     syncModel(pl,1/60);renderer.info.reset();render(1/60);frame++;
     peak=Math.max(peak,renderer.info.render.calls);
     if(!Number.isFinite(camera.position.y)||renderer.getContext().isContextLost())throw Error('Invalid camera or context');
    }
    return {id:activeMap.id,q:CircuitFX.prefs.quality,sky:weather.id,frame,peak,gl:renderer.getContext().getError(),
      done:pl.done,sectors:seen.size,resets,...renderer.info.memory};
   }finally{
    K.KeyB=0;playerInput=original;respawn=reset;setCam(CAM_CHASE);quitToHome();
   }
  },[id,q,sky]);
  console.log(JSON.stringify(result));
  assert.deepEqual(errors,[]);
  assert.deepEqual([result.id,result.q,result.sky,!!result.done,result.sectors,result.gl,result.resets],[id,q,sky,true,64,0,0]);
  assert(result.frame>=20&&result.peak>10);
  if(q==='Medium'&&sky==='night'&&cities.includes(id)){
   (steady[id]??=[]).push([result.geometries,result.textures]);
  }
 }
 for(const visits of Object.values(steady)){
  const [prev,last]=visits.slice(-2);
  assert(last[0]<=prev[0]+1&&last[1]<=prev[1]+1,'growing resource counts '+JSON.stringify(visits));
 }
}

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.APEX_BROWSER,headless:true});
 const errors=[];
 try{
  const p=await browser.newPage({viewport:{width:960,height:540},serviceWorkers:'block'});
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(/WebGLProgram|NaN|skipped:|GL_INVALID/.test(m.text()))errors.push(m.text().slice(0,1400))});
  await p.route('**/lobby-ui.js*',r=>r.abort());
  await p.route('**/three.min.js',r=>r.fulfill({path:require.resolve('three'),contentType:'application/javascript'}));
  await p.goto('http://127.0.0.1:8000/',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>typeof S!=='undefined'&&!Loading.active,null,{timeout:60000});
  await p.evaluate(mode=>CircuitFX.set('mode',mode),process.env.APEX_MODE||'Adaptive');
  const maps=await p.evaluate(()=>APEX_MAPS.LIST.map(d=>d.id));
  if(dir==='--laps')return await laps(p,filter.length?filter:maps,errors);
  const quality=process.env.QUALITY||'High';
  for(const id of filter.length?filter:maps)for(const condition of (process.env.WEATHER||'night,sunny,nightRain').split(',')){
   const result=await p.evaluate(({id,condition,quality,sample})=>{
    CircuitFX.set('quality',quality);
    setMode(false);$('opponents').value='solo';$('condition').value=condition;
    pick(CARS.findIndex(c=>c.id==='evija'));pickMap(APEX_MAPS.LIST.findIndex(m=>m.id===id));
    init();S='race';MIR.single=false;
    const views=sample?sample.split(',').map(Number):id==='singapore'?
      [0,410,880,1220,1740,2120,2550,2750,2845,2920,3025,3120,3270,3650,3850,4130,4340,4530,4710,4890]:
      Array.from({length:12},(_,i)=>Math.round(i*LEN/12));
    const shots=[],sheet=document.createElement('canvas'),g=sheet.getContext('2d');
    sheet.width=1280;sheet.height=180*Math.ceil(views.length/4);
    try{
     views.forEach((d,k)=>{
      pl.idx=station(d);pl.lineSide=null;respawn(pl);syncModel(pl,1/60);
      K.KeyB=Number(k%4===3);setCam(k%4===1?CAM_COCKPIT:CAM_CHASE);render(1/60);
      const x=k%4*320,y=Math.floor(k/4)*180;
      g.drawImage(cv,x,y,320,180);
      g.fillStyle='#10131e';g.fillRect(x,y,70,16);g.fillStyle='white';g.font='12px monospace';
      g.fillText(d+' '+(K.KeyB?'rear':k%4===1?'cab':'chase'),x+2,y+12);
      shots.push([d,cv.toDataURL('image/jpeg',.92)]);
     });
     const r=renderer.info.memory;
     return {shots,sheet:sheet.toDataURL('image/jpeg',.93),stats:{id:activeMap.id,condition:weather.id,quality,
      views:views.length,gl:renderer.getContext().getError(),geometries:r.geometries,textures:r.textures}};
    }finally{K.KeyB=0;quitToHome()}
   },{id,condition,quality,sample:process.env.METRES});
   console.log(JSON.stringify(result.stats));assert.deepEqual(errors,[]);
   assert.deepEqual([result.stats.id,result.stats.condition,result.stats.gl],[id,condition,0]);
   for(const [key,data] of [...result.shots,['sheet',result.sheet]]){
    fs.writeFileSync(path.join(dir,[id,condition,quality,key].join('-')+'.jpg'),Buffer.from(data.split(',')[1],'base64'));
   }
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
