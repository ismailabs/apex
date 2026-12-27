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
  room.add(new THREE.HemisphereLight(0xeaf4ff,0x958275,.61));
  for(const [x,y,z,col,intensity] of [[5,5,-2,0xeaf4ff,.86],[-4,3,3,0xb6daff,.9],[-1,1,-6,0xffbba0,.33]]){
    const light=new THREE.DirectionalLight(col,intensity);light.position.set(x,y,z);room.add(light);
  }
  // Keep only transforms in the showroom. Race meshes own all GPU resources.
  const cache=POOL_A.map(m=>{
    const group=m.group.clone();
    group.position.set(0,0,0);group.rotation.set(0,0,0);
    group.visible=true;
    // Remove the driver on this clone only. Keep the bare wheel in its column.
    const driver=group.getObjectByName('raceSuit');
    const wheel=driver.getObjectByName('exteriorWheel');
    wheel.getObjectByName('gloves').visible=false;
    for(const child of driver.children)if(child!==wheel)child.visible=false;
    const cabin=group.children[m.group.children.indexOf(m.body)];
    for(const part of [m.helmet,m.visor])cabin.children[m.body.children.indexOf(part)].visible=false;
    group.children.forEach(o=>{o.visible=true});
    group.children[m.group.children.indexOf(m.midCar)].visible=false;
    group.children[m.group.children.indexOf(m.distant)].visible=false;
    return group;
  });
  const previews=cache.map((group,i)=>({group,carId:CARS[i].id}));
  function preparePreview(i,open){
    const model=previews[i],ultra=Graphics.level()>=3;
    if(ultra!==!!model.ultra){
      for(const detail of POOL_A[i].detail)exteriorResolution(model.group.children[POOL_A[i].group.children.indexOf(detail)],ultra);
      model.ultra=ultra;
    }
    setHardtop(model,open);
  }
  const zone=$('spinZone'),picker=$('picker');
  const shop=$('paintShop'),swatches=$('swatches');
  let paintSlot=0;
  const paintIndex=()=>paintSlot?selectedP2:selected;
  const panelOpen=()=>!shop.hidden?shop:window.Paddock?.active?$('driverPage'):null;
  function closePanel(){
    if(shop.hidden){window.Paddock?.close();return}
    shop.hidden=true;
    document.body.classList.remove('painting');
    refresh();
    $(paintSlot?'paintP2':'carLabel').focus({preventScroll:true});
  }
  function showColour(number){
    $('paintName').textContent=ApexDriver.names[number]||'Original';
    $('originalPaint').setAttribute('aria-pressed',number===null);
    for(const [i,b] of [...swatches.children].entries())b.setAttribute('aria-pressed',i===number);
    applyBodyPaint(previews[paintIndex()],number);dirty=true;
  }
  $('originalPaint').onclick=()=>{
    Driver.setPaint(paintSlot,CARS[paintIndex()].id,null);
    showColour(null);
  };
  for(const [n,name] of ApexDriver.names.entries()){
    const b=document.createElement('button');
    b.setAttribute('aria-label',name);b.title=name;b.style.setProperty('--colour',ApexDriver.colours[n]);
    b.onclick=()=>{
      Driver.setPaint(paintSlot,CARS[paintIndex()].id,n);
      showColour(n);
    };
    swatches.append(b);
  }
  function customise(slot){
    paintSlot=slot;
    const i=paintIndex(),car=CARS[i];
    if(!ApexDriver.paintable.has(car.id))return;
    hideInstallNotice();
    shop.hidden=false;document.body.classList.add('painting');
    room.remove(current);current=cache[i];room.add(current);
    angle=.18;idleAt=performance.now()+2100;
    $('paintModel').textContent=(splitMode?'P'+(slot+1)+'  /  ':'')+car.name;
    const n=Driver.paint(slot,car.id);
    $('originalPaint').style.setProperty('--factory',car.liv.m);
    showColour(n);(swatches.children[n]||$('originalPaint')).focus({preventScroll:true});
  }
  $('paintBack').onclick=closePanel;
  $('carLabel').onclick=()=>customise(0);
  $('paintP2').onclick=()=>customise(1);
  function paintControl(id,i){
    const b=$(id),locked=!ApexDriver.paintable.has(CARS[i].id);
    b.disabled=locked;b.title=locked?'This car has a fixed racing livery':'Choose a body colour';
    b.textContent='Customise';
    const n=Driver.paint(id==='paintP2'?1:0,CARS[i].id);
    b.style.setProperty('--finish',ApexDriver.colours[n]||'transparent');
  }
  addEventListener('apex-driver',()=>{
    if(!shop.hidden)showColour(Driver.paint(paintSlot,CARS[paintIndex()].id));
    else if(S==='menu')refresh();
  });
  let current,angle=0,drag=null,focus,dirty=true,idleAt=0,lastDraw=0;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  zone.onpointerdown=e=>{zone.setPointerCapture(e.pointerId);drag=e.clientX};
  zone.onpointermove=e=>{if(drag!==null){angle+=(e.clientX-drag)*.011;drag=e.clientX;dirty=true}};
  zone.onlostpointercapture=zone.onpointercancel=zone.onpointerup=()=>{
    drag=null;idleAt=performance.now()+2000;
  };
  const model=$('model'),title=model.firstElementChild,brand=$('brand');
  function fitTitle(){
    // Preserve the line box so the arrows never move between models.
    for(const line of [title,brand]){
      if(model.clientWidth&&line.offsetWidth)line.style.transform='scaleX('+Math.min(1,model.clientWidth/line.offsetWidth)+')';
    }
  }
  const titleSize=new ResizeObserver(fitTitle);
  titleSize.observe(model);titleSize.observe(title);titleSize.observe(brand);
  function refresh(){
    if(!shop.hidden){
      if(paintSlot&&!splitMode)closePanel();
      return;
    }
    const car=CARS[selected],spec=Dynamics.profiles[car.id],map=APEX_MAPS.LIST[selectedMap];
    if(current!==cache[selected]||!current){
      if(current)room.remove(current);
      current=cache[selected];
      room.add(current);angle=0;idleAt=performance.now()+2000;
    }
    dirty=true;
    updateRoof(0);updateRoof(1);
    preparePreview(selected,openRoofs[0]);
    if(me&&inspectId===me){inspect(me);refreshRoof(me)}
    applyBodyPaint(previews[selected],Driver.paint(0,car.id));
    $('brand').textContent=spec.make+(car.short?' / '+car.name.slice(-5,-1):'');
    const prefix=spec.make+' ';
    title.textContent=car.short||(car.name.startsWith(prefix)?car.name.slice(prefix.length):car.name);
    $('garageIndex').textContent='Garage   /   '+String(garageOrder.indexOf(selected)+1).padStart(2,'0')+'   —   '+CARS.length;
    paintControl('carLabel',selected);paintControl('paintP2',selectedP2);
    $('outline').src='assets/'+map.id+'.svg';
    $('circuit').textContent=map.name.split(',')[0];
    $('chooseMap').setAttribute('aria-label',map.name+' · '+circuitDistances[selectedMap]);
    $('chooseMap').querySelector('small').innerHTML=circuitFlag(map.id)+circuitDistances[selectedMap];
    $('rivalGlyph').innerHTML=raceIcon(rivalIcons[rivals.value]);
    $('diffLabel').innerHTML='<small>AI difficulty</small><strong>'+raceIcon(difficultyIcons[selectedDiff])+DIFFS[selectedDiff].name+'</strong>';
    $('diffLabel').style.setProperty('--c',selectedDiff===3?'#ff544a':DIFFS[selectedDiff].col);
    $('start').classList.toggle('splitMenu',splitMode);
    fitTitle();
  }
  // Render from the same scene and WebGL context as the garage. Only the large
  // preview changes during a drag. Each other angle is copied once per model.
  const studio=$('lobbyStudio'),thumbnails=new Map();
  const studioCam=new THREE.PerspectiveCamera(15,1,.1,40);
  let inspectId=null,me=null,drivers=[],studioAngle=0,pointer=null;
  let previewDirty=false,previewIndex=-1,thumbsDirty=false;
  function inspect(userId){
    const player=drivers.find(p=>p.user_id===userId)||drivers.find(p=>p.user_id===me);
    const idx=player?.user_id===me?selected:CARS.findIndex(car=>car.id===player?.car_id);
    const next=idx<0?selected:idx;
    if(inspectId!==player?.user_id||previewIndex!==next){
      studioAngle=0;previewDirty=true;
    }
    inspectId=player?.user_id;
    previewIndex=next;
    const car=CARS[next];
    $('lobbyModel').textContent=(inspectId===me?'You':player?.display_name||'Racer')+' / '+(car.short||car.name);
    for(const btn of $('roomPlayers').querySelectorAll('.previewCar')){
      btn.setAttribute('aria-pressed',btn.closest('li').dataset.userId===inspectId);
    }
  }
  function updateLobby(players,localId){
    drivers=players;me=localId;
    inspect(inspectId||me);
    thumbsDirty=true;
  }
  function clearLobby(){
    inspectId=pointer=me=null;drivers=[];previewIndex=-1;
    previewDirty=thumbsDirty=false;
  }
  studio.onpointerdown=e=>{
    if(pointer)return;
    studio.setPointerCapture(e.pointerId);
    pointer={id:e.pointerId,x:e.clientX};
  };
  studio.onpointermove=e=>{
    if(pointer?.id!==e.pointerId)return;
    studioAngle+=(e.clientX-pointer.x)*Math.PI*1.7/studio.clientWidth;
    pointer.x=e.clientX;previewDirty=true;
  };
  studio.onlostpointercapture=studio.onpointercancel=studio.onpointerup=e=>{
    if(pointer?.id===e.pointerId)pointer=null;
  };
  studio.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight','Home'].includes(e.key))return;
    e.preventDefault();
    studioAngle=e.key==='Home'?0:studioAngle+(e.key==='ArrowLeft'?-.28:.28);
    previewDirty=true;
  };
  function refreshRoof(id){
    thumbsDirty=true;
    if(id===inspectId)previewDirty=true;
  }
  function openFor(id){return id===me?openRoofs[0]:remoteRoofs.get(id)===true}
  const paintFor=(id,i)=>id===me?Driver.paint(0,CARS[i].id):remotePaints.get(id)??null;
  function captureCar(target,i,yaw,id){
    applyBodyPaint(previews[i],paintFor(id,i));
    preparePreview(i,openFor(id));
    const model=cache[i],ratio=renderer.getPixelRatio(),glCanvas=renderer.domElement;
    const scale=Math.min(1/ratio,W/target.width,H/target.height);
    const w=Math.floor(target.width*scale),h=Math.floor(target.height*scale);
    const prior=model.rotation.y;
    if(current!==model){room.remove(current);room.add(model)}
    model.rotation.y=yaw;
    studioCam.aspect=w/h;
    studioCam.fov=2*Math.atan(.301/studioCam.aspect)*180/Math.PI;
    studioCam.position.set(6.5,2.9,-7.7);studioCam.lookAt(0,.535,0);
    studioCam.updateProjectionMatrix();
    renderer.setScissorTest(false);renderer.setViewport(0,0,w,h);
    renderer.render(room,studioCam);
    const ph=Math.round(h*ratio);
    target.getContext('2d').drawImage(glCanvas,0,glCanvas.height-ph,Math.round(w*ratio),ph,0,0,target.width,target.height);
    model.rotation.y=prior;
    if(current===model){
      setHardtop(previews[i],openRoofs[0]);applyBodyPaint(previews[i],Driver.paint(0,CARS[i].id));
    }
    if(current!==model){room.remove(model);room.add(current)}
    dirty=true;
  }
  function drawLobby(){
    if(previewIndex<0||$('online').hidden||$('roomLobby').hidden)return;
    if(previewDirty){
      captureCar(studio,previewIndex,studioAngle,inspectId);
      studio.dataset.carId=CARS[previewIndex].id;
      previewDirty=false;
    }
    if(!thumbsDirty)return;
    for(const dest of $('roomPlayers').querySelectorAll('.previewCar canvas')){
      const i=CARS.findIndex(car=>car.id===dest.dataset.carId);
      if(i<0)continue;
      const id=dest.closest('li').dataset.userId,key=i+':'+paintFor(id,i)+(CARS[i].id==='jesko'&&openFor(id)?'-open':'');
      if(!thumbnails.has(key)){
        const thumb=document.createElement('canvas');thumb.width=160;thumb.height=72;
        captureCar(thumb,i,.26,id);
        thumbnails.set(key,thumb);
      }
      dest.getContext('2d').drawImage(thumbnails.get(key),0,0);
    }
    thumbsDirty=false;
  }
  function render(){
    if(previewDirty||thumbsDirty)drawLobby();
    if($('start').hidden||shop.hidden&&panelOpen())return;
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
    const portrait=aspect<1,painting=!shop.hidden;
    cam.fov=2*Math.atan(Math.max(painting?.344:portrait?.166:splitMode?.734:.463,(painting?.214:.26)*aspect)/aspect)*180/Math.PI;
    cam.setViewOffset(W,H,painting?0:W*(portrait?0:splitMode?.068:-.187),H*(painting?.082:portrait?-.06:.027),W,H);
    preparePreview(painting?paintIndex():selected,openRoofs[painting?paintSlot:0]);
    current.rotation.y=angle;
    renderer.setScissorTest(false);renderer.setViewport(0,0,W,H);renderer.render(room,cam);
  }
  function close(){
    picker.hidden=true;
    for(const el of picker.querySelectorAll('.lv'))el.style.removeProperty('display');
    for(const child of $('start').children)child.inert=false;
    focus?.focus({preventScroll:true});
  }
  for(const [id,show,title] of [['chooseMap','mapList','Select circuit'],['diffLabel','diffList','AI difficulty']]){
    $(id).onclick=()=>{
      focus=$(id);picker.dataset.list=show;picker.hidden=false;picker.classList.toggle('difficulty',show==='diffList');$('pickTitle').textContent=title;
      for(const child of $('start').children)child.inert=child!==picker;
      for(const el of picker.querySelectorAll('.lv'))el.style.display=el.id===show?'grid':'none';
      $('diffDesc').hidden=show!=='diffList';
      $(show).querySelector('.on')?.focus();
    };
  }
  $('closePicker').onclick=close;
  picker.addEventListener('keydown',e=>{
    if(e.key!=='Tab')return;
    const choices=[...picker.querySelectorAll('button,a[href]')].filter(b=>b.offsetWidth);
    const edge=e.shiftKey?choices[0]:choices.at(-1);
    if(document.activeElement===edge){e.preventDefault();(e.shiftKey?choices.at(-1):choices[0]).focus()}
  });
  picker.addEventListener('click',e=>{
    if(picker.dataset.list==='carList'&&e.target.closest('.lv button'))close();
  });
  // Inert controls cannot receive the click behind the backdrop. Require
  // both ends of the same pointer gesture outside before dismissing.
  let outside=null;
  document.addEventListener('pointerdown',e=>{
    outside=!picker.hidden&&!picker.contains(e.target)&&e.button===0?e.pointerId:null;
  },true);
  document.addEventListener('pointercancel',()=>{outside=null},true);
  document.addEventListener('pointerup',e=>{
    if(picker.contains(e.target)||e.pointerId!==outside)outside=null;
  },true);
  document.addEventListener('click',e=>{
    const dismiss=outside!==null&&!picker.hidden&&!picker.contains(e.target)&&picker.dataset.list!=='carList';
    outside=null;
    if(dismiss){e.preventDefault();e.stopPropagation();close()}
  },true);
  $('prevCar').onclick=()=>cycleGarage(-1);
  $('nextCar').onclick=()=>cycleGarage(1);
  document.addEventListener('keydown',e=>{
    if(!shop.hidden){
      e.stopPropagation();
      if(e.key==='Escape'){e.preventDefault();closePanel()}
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        e.preventDefault();
        const options=[$('originalPaint'),...swatches.children];
        const n=(Driver.paint(paintSlot,CARS[paintIndex()].id)??-1)+1;
        const button=options[(n+options.length+(e.key==='ArrowRight'?1:-1))%options.length];
        button.focus();button.click();
      }
      return;
    }
    if(panelOpen()||S!=='menu'||!$('settingsPanel').hidden||!$('online').hidden||!['ArrowLeft','ArrowRight'].includes(e.key)||e.target.tagName==='SELECT')return;
    e.preventDefault();
    const dir=e.key==='ArrowRight'?1:-1;
    if(picker.hidden)cycleGarage(dir);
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
    $('perf').hidden=!prefs.fps;qualityState();
  }
  for(const [name,ids,settings,help] of [
    ['Graphics',['fsSettingsBtn'],{quality:'Rendering quality'},'Choose Auto for smoother racing. Higher settings sharpen cars, reflections and shadows but need more GPU power.'],
    ['Controls',mobileUI?['tiltSection','gamepadSection','keyboardSection']:['keyboardSection','gamepadSection','tiltSection'],{},'Hold brake to reverse after stopping. Gears change automatically.'],
    ['Camera',['camToggle','mirrorSection'],{},'Press C or tap CAM to switch views. Turn off mirrors for smoother cockpit driving.'],
    ['HUD',[],{mapView:'Circuit map view',fps:'Performance monitor'},'Show the entire circuit or follow your car. The monitor shows FPS, graphics quality and frame time.']
  ]){
    const p=panels[name]=document.createElement('section'),b=p.button=document.createElement('button');
    p.dataset.options=name;
    b.dataset.tab=name;b.textContent=name;b.onclick=()=>tab(name);nav.append(b);box.insertBefore(p,$('raceActions'));
    p.setAttribute('aria-label',name);p.id='options'+name;b.setAttribute('aria-controls',p.id);
    const title=document.createElement('h3');title.textContent=({Graphics:'Display quality',Controls:'Driving controls',Camera:'View & mirrors',HUD:'Race information'})[name];p.append(title);
    const info=document.createElement('p');info.textContent=help;p.append(info);
    for(const [key,label] of Object.entries(settings)){
      const row=document.createElement('label');row.className='gopt';row.textContent=label;
      const input=inputs[key]=document.createElement(typeof prefs[key]==='string'?'select':'input');
      row.append(input);p.append(row);
      if(key==='quality')for(const v of ['Auto',...Graphics.presets])input.add(new Option(v,v));
      else if(key==='mapView'){
        input.add(new Option('Full circuit','circuit'));
        input.add(new Option('Follow driver','follow'));
      }else input.type='checkbox';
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
  const details=document.createElement('div');
  details.className='qualityLevels';details.setAttribute('role','group');details.setAttribute('aria-label','Rendering quality');
  const note=document.createElement('p');note.className='qualityNote';
  const tips=['Adapts detail during a race to target 60 FPS.','Prioritises speed and battery life.','Balances car detail and performance.','Adds richer track detail and shadows.','Detailed cars and richer track lighting.','Maximum car and cockpit detail. Best on a fast GPU.'];
  for(const [i,label] of ['Auto',...Graphics.presets].entries()){
    const b=document.createElement('button');b.textContent=label;
    b.onclick=()=>{inputs.quality.value=label;inputs.quality.dispatchEvent(new Event('change'))};
    details.append(b);
  }
  inputs.quality.parentElement.hidden=true;
  inputs.quality.parentElement.after(details,note);
  function qualityState(){
    for(const b of details.children)b.setAttribute('aria-pressed',b.textContent===prefs.quality);
    note.textContent=tips[inputs.quality.selectedIndex]||'';
  }
  // Direct links let touch users reach the gyro settings without scrolling past the key lists.
  const choices=document.createElement('div');choices.className='inputChoices';
  panels.Controls.querySelector('p').after(choices);
  for(const [id,label] of [['keyboardSection','Keyboard'],['gamepadSection','Gamepad'],['tiltSection','Gyro']]){
    const b=document.createElement('button');b.textContent=label;b.setAttribute('aria-controls',id);
    b.onclick=()=>chooseInput(id);choices.append(b);
  }
  function chooseInput(id){
    for(const b of choices.children){
      const target=b.getAttribute('aria-controls');
      $(target).hidden=id!==target;b.setAttribute('aria-pressed',id===target);
    }
    panels.Controls.scrollTop=0;
    panels.Controls.querySelector('p').textContent=id==='tiltSection'?'Tilt to steer. Hold the phone level and tap Set centre to calibrate.':'Hold brake to reverse after stopping. Gears change automatically.';
  }
  chooseInput(mobileUI?'tiltSection':'keyboardSection');
  $('startGyroBtn').addEventListener('click',()=>chooseInput('tiltSection'));
  tab('Graphics');reflect();
  return {panelOpen,closePanel,refresh,render,tab,refreshRoof,updateLobby,clearLobby,inspect,invalidate:()=>dirty=true};
})();
Garage.refresh();
