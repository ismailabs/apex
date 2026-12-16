// The studio shares the WebGL context and paint environment with the circuit.
window.Garage=(()=>{
  const room=new THREE.Scene(),cam=new THREE.PerspectiveCamera(32,1,.1,50);
  const canvas=document.createElement('canvas'),g=canvas.getContext('2d');
  canvas.width=1920;canvas.height=1080;
  const wall=g.createLinearGradient(0,0,0,1080);
  for(const [y,c] of [[0,'#060710'],[.16,'#111823'],[.5,'#46505d'],[.54,'#212932'],[.55,'#59616b'],[.7,'#272f39'],[1,'#07090e']])wall.addColorStop(y,c);
  g.fillStyle=wall;g.fillRect(0,0,1920,1080);
  const glow=g.createRadialGradient(1280,400,40,1280,400,750);
  glow.addColorStop(0,'#afc3dc88');glow.addColorStop(1,'#7187a300');
  g.fillStyle=glow;g.fillRect(0,0,1920,850);
  g.fillStyle='#0003';
  for(let i=-2;i<12;i++){
    g.fillRect(186*i,0,2,589);g.fillRect(186*i+2,0,3,589);
    g.beginPath();g.moveTo(186*i,595);g.lineTo(186*i+2,595);g.lineTo(186*i+(i-7)*260+4,1080);g.lineTo(186*i+(i-7)*260,1080);g.fill();
  }
  for(let i=0;i<12;i++)g.fillRect(0,595+i*i*7,1920,2);
  for(const [y,c] of [[185,'#dcecff'],[517,'#ff263b']]){
    g.shadowColor=c;g.shadowBlur=26;g.fillStyle=c;
    for(let i=0;i<8;i++){g.fillRect(i*275,y,266,5);g.fillRect(i*275,y,266,2)}
    g.shadowBlur=0;
  }
  room.background=new THREE.CanvasTexture(canvas);
  room.add(new THREE.HemisphereLight(0xeaf4ff,0x958275,.88));
  for(const [x,y,z,col,intensity] of [[5,5,-2,0xeaf4ff,1.16],[-4,3,3,0xb6daff,1.7],[-1,1,-6,0xffbba0,.44]]){
    const light=new THREE.DirectionalLight(col,intensity);light.position.set(x,y,z);room.add(light);
  }
  // Keep only transforms in the showroom. Race meshes own all GPU resources.
  const cache=POOL_A.map(m=>{
    const group=m.group.clone();
    group.position.set(0,0,0);group.rotation.set(0,0,0);
    group.visible=true;
    group.children.forEach(o=>{o.visible=true});
    group.children[m.group.children.indexOf(m.midCar)].visible=false;
    group.children[m.group.children.indexOf(m.distant)].visible=false;
    const shell=group.children[m.group.children.indexOf(m.body)];
    if(!Dynamics.profiles[m.carId].openWheel){
      shell.children[m.body.children.indexOf(m.helmet)].visible=false;
      shell.children[m.body.children.indexOf(m.visor)].visible=false;
    }
    return group;
  });
  const zone=$('spinZone'),picker=$('picker');
  const ticks=CARS.map(()=>document.createElement('i'));
  $('garageMeter').append(...ticks);
  let current,angle=0,drag=null,focus,dirty=true,idleAt=0,lastDraw=0;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  zone.onpointerdown=e=>{zone.setPointerCapture(e.pointerId);drag=e.clientX};
  zone.onpointermove=e=>{if(drag!==null){angle+=(e.clientX-drag)*.011;drag=e.clientX;dirty=true}};
  zone.onlostpointercapture=zone.onpointercancel=zone.onpointerup=()=>{
    drag=null;idleAt=performance.now()+2000;
  };
  function refresh(){
    const car=CARS[selected],spec=Dynamics.profiles[car.id],map=APEX_MAPS.LIST[selectedMap];
    if(current!==cache[selected]||!current){
      if(current)room.remove(current);
      current=cache[selected];
      room.add(current);angle=0;idleAt=performance.now()+2000;
    }
    dirty=true;
    ticks.forEach((tick,i)=>tick.classList.toggle('active',i===selected));
    $('brand').textContent=spec.make+(car.short?' / '+car.name.slice(-5,-1):'');
    $('model').textContent=car.short||car.name.replace(spec.make+' ','');
    $('garageIndex').textContent='Garage   /   '+String(selected+1).padStart(2,'0')+'   —   '+CARS.length;
    $('carLabel').textContent=splitMode?'Player 1 car':'Choose car';
    $('outline').src='assets/'+map.id+'.svg';
    $('circuit').textContent=map.name.split(',')[0];
    $('chooseMap').querySelector('small').textContent=circuitDistances[selectedMap];
    $('diffLabel').innerHTML='<small>AI difficulty</small><strong>'+DIFFS[selectedDiff].name+'</strong>';
    $('start').classList.toggle('splitMenu',splitMode);
  }
  function render(){
    const aspect=W/H,now=performance.now();
    const spin=drag===null&&now>=idleAt&&!reduced.matches&&!document.hidden&&
      picker.hidden&&$('settingsPanel').hidden&&!$('start').hidden&&!Loading.active;
    if(spin){
      if(!dirty&&now-lastDraw<1000/30-1)return;
      angle=(angle+Math.min(100,now-lastDraw)*.00018)%(2*Math.PI);
      dirty=true;
    }
    lastDraw=now;
    if(!dirty&&cam.aspect===aspect&&cam.userData.w===W)return;
    dirty=false;cam.userData.w=W;cam.aspect=aspect;
    cam.position.set(5.7,1.94,-7.4);cam.lookAt(0,.57,0);
    const portrait=aspect<1;
    cam.fov=2*Math.atan(Math.max(portrait?.166:splitMode?.628:.437,.26*aspect)/aspect)*180/Math.PI;
    cam.setViewOffset(W,H,W*(portrait?0:splitMode?.102:-.151),H*(portrait?-.06:.027),W,H);
    current.rotation.y=angle;
    renderer.setScissorTest(false);renderer.setViewport(0,0,W,H);renderer.render(room,cam);
  }
  function close(){
    picker.hidden=true;
    for(const el of picker.querySelectorAll('.lv'))el.style.removeProperty('display');
    for(const child of $('start').children)child.inert=false;
    focus?.focus({preventScroll:true});
  }
  for(const [id,show,title] of [['chooseMap','mapList','Select circuit'],['diffLabel','diffList','AI difficulty'],['carLabel','carList','Select car']]){
    $(id).onclick=()=>{
      focus=$(id);picker.hidden=false;$('pickTitle').textContent=title;
      for(const child of $('start').children)child.inert=child!==picker;
      for(const el of picker.querySelectorAll('.lv'))el.style.display=el.id===show?'grid':'none';
      $('diffDesc').hidden=show!=='diffList';
      $(show).querySelector('.on')?.focus();
    };
  }
  $('closePicker').onclick=close;
  picker.addEventListener('keydown',e=>{
    if(e.key!=='Tab')return;
    const choices=[...picker.querySelectorAll('button')].filter(b=>b.offsetWidth);
    const edge=e.shiftKey?choices[0]:choices.at(-1);
    if(document.activeElement===edge){e.preventDefault();(e.shiftKey?choices.at(-1):choices[0]).focus()}
  });
  picker.addEventListener('click',e=>{if(e.target.closest('.lv button'))close()});
  $('prevCar').onclick=()=>pick((selected+CARS.length-1)%CARS.length);
  $('nextCar').onclick=()=>pick((selected+1)%CARS.length);
  document.addEventListener('keydown',e=>{
    if(S!=='menu'||!$('settingsPanel').hidden||!$('online').hidden||!['ArrowLeft','ArrowRight'].includes(e.key)||e.target.tagName==='SELECT')return;
    e.preventDefault();
    const dir=e.key==='ArrowRight'?1:-1;
    if(picker.hidden)pick((selected+CARS.length+dir)%CARS.length);
    else {
      const buttons=[...picker.querySelectorAll('.lv button')].filter(b=>b.offsetWidth);
      buttons[(buttons.indexOf(document.activeElement)+buttons.length+dir)%buttons.length]?.focus();
    }
  });

  const nav=document.createElement('nav'),panels={},inputs={},prefs=Graphics.prefs;
  const box=document.querySelector('#settingsPanel .gbox');
  box.querySelector('.ghead').after(nav);
  function tab(name){
    for(const [k,p] of Object.entries(panels)){p.hidden=k!==name;p.button.setAttribute('aria-pressed',k===name)}
  }
  function reflect(){
    for(const [key,input] of Object.entries(inputs)){
      if(input.type==='checkbox')input.checked=prefs[key];else input.value=prefs[key];
    }
    $('perf').hidden=!prefs.fps;
    document.body.classList.toggle('noMap',!prefs.map);
    document.body.classList.toggle('noTiming',!prefs.timing);
  }
  for(const [name,ids,settings,help] of [
    ['Graphics',['fsSettingsBtn'],{quality:'Rendering quality'},'Auto targets 60 FPS and reduces detail on slower devices. Ultra gives the longest view, highest resolution and sharpest shadows.'],
    ['Controls',['keyboardSection','gamepadSection','tiltSection'],{},'Use the throttle to accelerate. Hold the brake after stopping to reverse. Gears change automatically.'],
    ['Camera',['camToggle','mirrorSection'],{},'Switch views with C or the camera button. Mirrors use additional render passes.'],
    ['HUD',[],{map:'Circuit map',timing:'Lap timing',fps:'Performance monitor'},'The performance monitor shows frame rate, quality and 95th percentile frame time.']
  ]){
    const p=panels[name]=document.createElement('section'),b=p.button=document.createElement('button');
    b.dataset.tab=name;b.textContent=name;b.onclick=()=>tab(name);nav.append(b);box.insertBefore(p,$('raceActions'));
    p.setAttribute('aria-label',name);
    const info=document.createElement('p');info.textContent=help;p.append(info);
    for(const [key,label] of Object.entries(settings)){
      const row=document.createElement('label');row.className='gopt';row.textContent=label;
      const input=inputs[key]=document.createElement(key==='quality'?'select':'input');
      row.append(input);p.append(row);
      if(key==='quality')for(const v of ['Auto',...Graphics.presets])input.add(new Option(v,v));
      else input.type='checkbox';
      input.addEventListener('change',()=>{
        prefs[key]=input.type==='checkbox'?input.checked:input.value;
        Graphics.save(key);reflect();dirty=true;
      });
    }
    for(const id of ids)p.append($(id));
    if(Object.keys(settings).length){
      const reset=document.createElement('button');reset.className='restore';reset.textContent='Restore defaults';
      reset.onclick=()=>{for(const key in settings)prefs[key]=Graphics.defaults[key];reflect();Graphics.save();dirty=true};
      p.append(reset);
    }
  }
  tab('Graphics');reflect();
  return {refresh,render,tab,invalidate:()=>dirty=true};
})();
Garage.refresh();
