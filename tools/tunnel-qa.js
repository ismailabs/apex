'use strict';
// Run against a real HTTP entry point. No network stubs or production writes.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const output=path.join(require('node:os').tmpdir(),'apex-qa');
fs.mkdirSync(output,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.APEX_BROWSER});
 try{
  const p=await browser.newPage({viewport:{width:1100,height:600}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))});
  await p.goto(process.argv[2]||'http://127.0.0.1:8000/',{waitUntil:'domcontentloaded',timeout:90000});
  await p.waitForFunction(()=>typeof S!=='undefined'&&!Loading.active,null,{timeout:60000});
  assert.equal(await p.locator('#roomCondition option[value=nightRain]').count(),1);
  for(const id of ['rain','nightRain']){
   await p.selectOption('#condition',id);
   await p.selectOption('#opponents','solo');
   const report=await p.evaluate(id=>{
    pickMap(2);pick(1);init();S='race';
    const rain=scene.children.find(o=>o.material?.uniforms?.portal);
    const mask=mapGroup.children.find(o=>o.geometry?.attributes.rainExposure).geometry.attributes.rainExposure;
    window.place=d=>{
     const i=station(d);
     Object.assign(pl,{idx:i,x:P[i][0],z:P[i][1],a:T[i],vx:0,vz:0,spd:0,onTrack:true});
     camStates[0].snap=true;weather.surface(pl);
     return pl.handling.grip;
    };
    window.rainView=()=>{
     const {origin,portal}=rain.material.uniforms;
     const dist=v=>v.x*portal.value.x+v.z*portal.value.y+portal.value.z;
     return [rain.visible,dist(camera.position),dist(origin.value)];
    };
    const transitions=[1560,2100].map(d=>{
     const i=station(d);
     return [-6,-2,0,2,6].map(k=>mask.getX(6*(i+k)));
    });
    const grip=[1530,1590,1800,2080,2130].map(place);
    place(1510);
    return {id:weather.id,transitions,grip,night:weather.night};
   },id);
   console.log(report);
   assert.equal(report.id,id);assert.equal(report.night,id==='nightRain');
   assert.deepEqual(report.grip,[.75,1,1,1,.75]);
   for(const row of [report.transitions[0],report.transitions[1].reverse()]){
    assert(row[0]===1&&row[1]>0&&row[1]<1&&row.slice(2).every(n=>n===0));
   }
   await p.waitForTimeout(850);
   const beads=await p.evaluate(()=>{
    const original=renderer.render,counts=[];
    // Count active droplets from the actual pane uniforms and instance seeds.
    renderer.render=function(layer,cam){
     const mesh=layer.children[0],u=mesh?.material?.uniforms;
     if(u?.dryStart){
      const a=mesh.geometry.attributes.seed;
      let count=0;
      for(let i=0;i<mesh.geometry.instanceCount;i++){
       const rate=.32+.73*a.getW(i);
       const birth=(Math.floor(a.getZ(i)+u.flow.value.x*rate)-a.getZ(i))/rate;
       if(birth<u.dryStart.value.x||birth>=u.dryEnd.value.x)count++;
      }
      counts.push(count);
     }
     return original.call(this,layer,cam);
    };
    try{
     const draw=dt=>weather.lens.draw(pl,null,dt);
     draw(.01);place(1580);draw(.017);draw(.8);draw(3.1);place(2130);draw(.1);draw(.9);
    }finally{renderer.render=original}
    return counts;
   });
   console.log('Droplet counts',beads);
   assert(beads[1]>.9*beads[0]&&beads[2]<beads[1]&&beads[3]===0&&beads[4]<beads[5]);
   for(const [d,back] of [[1580,true],[2080,false],[2105,false],[2150,false]]){
    await p.evaluate(([d,back])=>{place(d);K.KeyB=+back;camStates[0].look=+back},[d,back]);
    await p.waitForTimeout(500);
    const view=await p.evaluate(()=>rainView());
    console.log(id,d,view);
    if(d===1580||d===2080)assert(view[0]&&view[1]>0&&view[2]<0);
    await p.screenshot({path:path.join(output,id+'-portal-'+d+'.jpg')});
   }
   await p.evaluate(()=>quitToHome());
  }
  assert.deepEqual(errors,[]);
  console.log('Tunnel QA passed',p.url());
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
