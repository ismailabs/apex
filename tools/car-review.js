// Serve the repository on localhost:8000. Set REVIEW to a folder outside the repo.
'use strict';
const {chromium}=require('playwright-core'), fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const dir=path.resolve(process.env.REVIEW||path.join(require('node:os').tmpdir(),'apex-review'),process.argv[2]||'after');
fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.APEX_BROWSER,headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block',reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
  page.on('console',m=>{if(m.text().includes('THREE.WebGLProgram'))errors.push(m.text().slice(0,220))});
  await page.route('**/*',r=>{
    const url=new URL(r.request().url());
    if(url.pathname.endsWith('/three.min.js'))return r.fulfill({path:require.resolve('three'),contentType:'application/javascript'});
    if(process.env.APEX_SOURCE&&['/index.html','/','/garage.js','/garage.css','/vehicles.js','/dynamics.js'].includes(url.pathname)){
      const name=url.pathname==='/'?'index.html':url.pathname.slice(1);
      return r.fulfill({body:fs.readFileSync(path.join(process.env.APEX_SOURCE,name),'utf8').replace('const zone=', 'window.studioQA={room,cam,cache};const zone='),contentType:name.endsWith('.css')?'text/css':name.endsWith('.html')?'text/html':'application/javascript'});
    }
    if(url.pathname==='/garage.js')return r.fulfill({body:fs.readFileSync('garage.js','utf8').replace('const zone=', 'window.studioQA={room,cam,cache};const zone='),contentType:'application/javascript'});
    if(['/lobby-ui.js','/net.js'].includes(url.pathname))return r.fulfill({body:'',contentType:'application/javascript'});
    if(url.hostname!=='127.0.0.1')return r.abort();
    return r.continue();
  });
  await page.goto('http://127.0.0.1:8000/',{waitUntil:'domcontentloaded',timeout:90000});
  await page.waitForFunction(()=>window.studioQA&&!Loading.active);
  console.log(await page.evaluate(()=>{
    const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
    Graphics.prefs.quality='Medium';Graphics.save('quality');
    return [gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),THREE.REVISION];
  }));
  const list=await page.evaluate(()=>CARS.map(c=>c.id));
  for(const [i,id] of list.entries()){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(id))continue;
    const result=await page.evaluate(i=>{
      pick(i);
      const {room,cache}=studioQA,cam=new THREE.PerspectiveCamera(19,16/9,.05,60);
      const car=cache[i],out={};
      renderer.setScissorTest(false);renderer.setViewport(0,0,W,H);
      const sheet=document.createElement('canvas'),ctx=sheet.getContext('2d');sheet.width=1120;sheet.height=630;
      for(const [j,[name,x,y,z]] of [['front',1,.121,0],['side',0,.139,-1],['rear',-1,.102,0],['high',-.68,1.25,.89],['hero',.89,.28,-1],['back',-.91,.26,-1]].entries()){
        const dir=new V3(x,y,z).normalize();
        cam.position.copy(dir.multiplyScalar(j===0||j===2?7.86:j===3?12.7:10.22));cam.position.y+=.55;
        cam.lookAt(0,.55,0);car.rotation.y=0;
        renderer.info.reset();renderer.render(room,cam);
        out[name]=renderer.domElement.toDataURL('image/jpeg',.95);
        if(j>1)ctx.drawImage(renderer.domElement,((j-2)%2)*560,Math.floor((j-2)/2)*315,560,315);
      }
      out.sheet=sheet.toDataURL('image/jpeg',.94);
      const levels={};
      {
        cam.position.set(.89,.28,-1).normalize().multiplyScalar(10.22);cam.position.y+=.55;
        cam.lookAt(0,.55,0);
        const m=POOL_A[i],proxy={midCar:null,distant:null,detail:[]};
        for(const key of ['midCar','distant'])proxy[key]=car.children[m.group.children.indexOf(m[key])];
        proxy.detail=m.detail.map(o=>car.children[m.group.children.indexOf(o)]);
        for(const [name,distance] of [['hero',0],['mid',37],['far',310],['restore',0]]){
          vehicleLOD(proxy,distance);
          renderer.info.reset();renderer.render(room,cam);
          const {calls,triangles}=renderer.info.render;
          levels[name]=[calls,triangles];
          if(name==='mid'||name==='far')out[name]=renderer.domElement.toDataURL('image/jpeg',.93);
        }
      }
      const {calls,triangles}=renderer.info.render;
      return {out,stats:{calls,triangles,levels}};
    },i);
    for(const [name,data] of Object.entries(result.out))fs.writeFileSync(path.join(dir,id+'-'+name+'.jpg'),Buffer.from(data.split(',')[1],'base64'));
    console.log(id,JSON.stringify(result.stats));
    if(process.argv.includes('--race')){
      await page.evaluate(()=>{pickMap(0);$('opponents').value='solo';init();cd=900;setCam(0)});
      for(const view of ['chase','driver']){
        if(view==='driver')await page.evaluate(()=>setCam(CAM_COCKPIT));
        await page.waitForTimeout(380);
        await page.screenshot({path:path.join(dir,id+'-'+view+'.jpg'),quality:92});
      }
      await page.evaluate(()=>quitToHome());
      if(id==='w11'||id==='w16'){
        await page.evaluate(()=>{
          pickMap(APEX_MAPS.LIST.findIndex(m=>m.id==='singapore'));
          $('opponents').value='solo';init();cd=900;setCam(0);
        });
        await page.waitForTimeout(750);
        await page.screenshot({path:path.join(dir,id+'-night.jpg'),quality:94});
        await page.evaluate(()=>quitToHome());
      }
    }
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
