// Open the game in an isolated Playwright CLI session, then run
// playwright-cli run-code --filename=tools/lamps-qa.js
// Uses guest play only. Leaves the chase camera on the Evija in Bahrain.
async page=>{
 await page.waitForFunction(()=>window.Garage&&window.Paddock&&!Loading.active);
 const results=[];
 for(const condition of ['sunny','night']){
  results.push(await page.evaluate(condition=>{
   if(S!=='menu')quitToHome();
   setMode(false);
   pickMap(APEX_MAPS.LIST.findIndex(m=>m.id==='bahrain'));
   pick(CARS.findIndex(c=>c.id==='evija'));
   $('opponents').value='solo';$('condition').value=condition;
   Graphics.prefs.quality='High';init();paused=true;S='race';setCam(CAM_CHASE);
   const night=condition==='night';
   if(weather.night!==night||activeMap.id!=='bahrain')throw Error('Wrong race setup');
   const lamps=new Set();
   let checks=0;
   for(const [i,car] of CARS.entries()){
    const m=POOL_A[i],visible=m.group.visible;
    if(!(m.shell||m.body).children.some(o=>o.material===m.rain)||
       !m.midCar.children.some(o=>o.material===m.rain)||
       m.distant.children[1].material!==m.rain||lamps.has(m.rain))
      throw Error('Missing or shared lamp material on '+car.id);
    lamps.add(m.rain);
    m.group.visible=true;
    try{
     for(const distance of [0,45,130])for(const brake of [true,false]){
      const c={m,spec:Dynamics.profiles[car.id],x:pl.x+distance,z:pl.z,isP:!distance,
       vf:0,vl:0,spd:0,gear:1,brake,onTrack:true};
      fx(c);
      const expected=night?(brake?0xff7462:0xff0914):brake?0xff1831:0x820818;
      if(m.rain.color.getHex()!==expected||m.distant.children[1].visible!==(brake||night))
       throw Error('Lamp state on '+car.id);
      // One cold, stationary step has no exhaust jet or accumulated vapour.
      particleCount=0;attachedEffects(c,3,STEP);
      if(particleCount)throw Error('Unexpected light particles on '+car.id+' at '+distance+' m');
      checks++;
     }
    }finally{m.group.visible=visible}
   }
   pl.brake=true;fx(pl);syncModel(pl,STEP);
   renderer.info.reset();updateHUD();render(1/60);
   const gl=renderer.getContext();
   if(gl.isContextLost()||gl.getError()||particleCount||lamps.size!==24)throw Error('Race render failed');
   return {condition,cars:lamps.size,checks,particles:particleCount,calls:renderer.info.render.calls};
  },condition));
 }
 return results;
}
