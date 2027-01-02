// The studio shares the WebGL context and paint environment with the circuit.
window.Garage=(()=>{
  const room=new THREE.Scene(),cam=new THREE.PerspectiveCamera(32,1,.1,50);
  function createBackdrop(){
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
    dirty=true;
  }
  // Keep the model cache, but release the menu-only 1080p texture, mipmaps
  // and canvas while the circuit is active. Rebuild only on a visible frame.
  function park(){
    const backdrop=room.background;
    if(!backdrop)return;
    room.background=null;
    backdrop.dispose();
    backdrop.image.width=backdrop.image.height=1;
    thumbnails.clear();
    thumbsDirty=true;
  }
  room.add(new THREE.HemisphereLight(0xeaf4ff,0x958275,.61));
  for(const [x,y,z,col,intensity] of [[5,5,-2,0xeaf4ff,.86],[-4,3,3,0xb6daff,.9],[-1,1,-6,0xffbba0,.33]]){
    const light=new THREE.DirectionalLight(col,intensity);light.position.set(x,y,z);room.add(light);
  }
  // Keep only transforms in the showroom. Race meshes own all GPU resources.
  // One running-light material for the studio. The race controls its
  // brake lights independently, even after a return from a night session.
  const rearLED=new THREE.MeshBasicMaterial({color:0xff2035,side:THREE.DoubleSide});
  const cache=lazyList(CARS,(_,i)=>{
    const m=POOL_A[i];
    const group=m.group.clone();
    if(Dynamics.profiles[m.carId].electric)group.traverse(o=>{
      if(o.material===m.rain)o.material=rearLED;
    });
    group.position.set(0,0,0);group.rotation.set(0,0,0);
    group.visible=true;
    if(m.cockpit){
      const cabin=group.children[m.group.children.indexOf(m.body)];
      cabin.remove(cabin.children[m.body.children.indexOf(m.cockpit.root)]);
    }
    // A first visit after an AI race may inherit wheel and suspension poses.
    function copyOf(o){
      if(o===m.group)return group;
      return copyOf(o.parent).children[o.parent.children.indexOf(o)];
    }
    for(const part of [m.body,m.shell,...m.wheels,...m.pivots])if(part)copyOf(part).rotation.set(0,0,0);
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
  const previews=lazyList(CARS,(car,i)=>({group:cache[i],carId:car.id}));
  function preparePreview(i,open){
    const model=previews[i],ultra=Graphics.level()>=3;
    if(ultra!==!!model.ultra){
      for(const detail of POOL_A[i].detail)exteriorResolution(model.group.children[POOL_A[i].group.children.indexOf(detail)],ultra);
      model.ultra=ultra;
    }
    setHardtop(model,open);
  }
  const zone=$('spinZone'),picker=$('picker');
  const shop=$('paintShop'),bindings=$('bindings');
  let current,focus,dirty=true,lastDraw=0,secondIndex=-1;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const views=[0,1].map(slot=>({slot,angle:0,idleAt:0,pointer:null,x:0}));
  const carIndex=slot=>slot?selectedP2:selected;
  // Single player and online keep the full-screen shop. In split mode each
  // tray is independent, even when both drivers share one preview mesh.
  function paintTray(panel,slot,label){
    const original=panel.querySelector('.factoryPaint'),swatches=panel.querySelector('.bodyColours');
    const options=[original];
    for(const [n,name] of ApexDriver.names.entries()){
      const b=document.createElement('button');
      b.type='button';b.setAttribute('aria-label',name);b.title=name;b.style.setProperty('--colour',ApexDriver.colours[n]);
      swatches.append(b);options.push(b);
    }
    options.forEach((b,i)=>b.onclick=()=>{
      if(panel.hidden)return;
      // WebKit can leave focus outside a clicked button. Keep the next
      // arrow key or Escape in the tray that owns this colour.
      b.focus({preventScroll:true});
      Driver.setPaint(slot,CARS[carIndex(slot)].id,i?i-1:null);
    });
    function sync(){
      const car=CARS[carIndex(slot)],n=Driver.paint(slot,car.id),index=(n??-1)+1;
      original.style.setProperty('--factory',car.liv.m);
      label.textContent=ApexDriver.names[n]||'Original';
      options.forEach((b,i)=>b.setAttribute('aria-pressed',i===index));
      dirty=true;
      return index;
    }
    return {panel,slot,options,sync};
  }
  const fullPaint=paintTray(shop,0,$('paintName'));
  $('paintBack').onclick=()=>finishPaint(fullPaint,true);
  const bays=views.map(({slot})=>{
    const owner=$(slot?'splitSetup':'machine'),button=$(slot?'paintP2':'carLabel');
    const panel=$('splitPaintTemplate').content.firstElementChild.cloneNode(true);
    panel.id='splitPaint'+(slot+1);panel.setAttribute('aria-label','Player '+(slot+1)+' body colour');
    owner.after(panel);
    const tray=paintTray(panel,slot,panel.querySelector('strong'));
    panel.querySelector('.paintHeading button').onclick=()=>finishPaint(tray,true);
    button.onclick=()=>customise(slot);
    return Object.assign(tray,{owner,button,index:-1});
  });
  function finishPaint(tray,restoreFocus){
    if(tray.panel.hidden)return;
    tray.panel.hidden=true;dirty=true;
    if(tray===fullPaint){
      $('online').inert=false;document.body.classList.remove('painting');
      refresh();
    }else{
      tray.owner.querySelector('.arrows').hidden=false;
      tray.button.setAttribute('aria-expanded','false');
    }
    if(restoreFocus)bays[tray.slot].button.focus({preventScroll:true});
  }
  function closeSplitPaint(){
    for(const tray of bays)finishPaint(tray,false);
  }
  function activePaint(){
    if(!shop.hidden)return fullPaint;
    if(!splitMode||!picker.hidden||bindings.open||window.Paddock?.active||!$('settingsPanel').hidden)return null;
    return bays.find(t=>!t.panel.hidden&&t.panel.contains(document.activeElement));
  }
  const panelOpen=()=>bindings.open?bindings:window.Paddock?.active?$('driverPage'):activePaint()?.panel;
  function closePanel(){
    if(bindings.open){bindings.close();return}
    const tray=activePaint();
    if(tray)finishPaint(tray,true);
    else window.Paddock?.close();
  }
  function customise(slot){
    const i=carIndex(slot),car=CARS[i],view=views[slot];
    if(!ApexDriver.paintable.has(car.id))return;
    hideInstallNotice();
    const tray=splitMode?bays[slot]:fullPaint;
    if(splitMode){
      tray.index=i;tray.owner.querySelector('.arrows').hidden=true;
      tray.button.setAttribute('aria-expanded','true');
    }else{
      if(me)inspect(me);
      $('online').inert=true;document.body.classList.add('painting');
      $('paintModel').textContent=car.name;
      view.angle=.18;
    }
    view.idleAt=performance.now()+2100;
    tray.panel.hidden=false;
    tray.options[tray.sync()].focus({preventScroll:true});
  }
  function paintControl(slot){
    const {button:b,panel}=bays[slot],car=CARS[carIndex(slot)],locked=!ApexDriver.paintable.has(car.id);
    b.disabled=locked;b.title=locked?'This car has a fixed racing livery':'Choose a body colour';
    b.textContent='Customise';
    b.setAttribute('aria-controls',splitMode?panel.id:shop.id);
    if(splitMode)b.setAttribute('aria-expanded',!panel.hidden);
    else b.removeAttribute('aria-expanded');
    b.style.setProperty('--finish',ApexDriver.colours[Driver.paint(slot,car.id)]||'transparent');
  }
  addEventListener('apex-driver',()=>{
    if(!shop.hidden)fullPaint.sync();
    else if(S==='menu')refresh();
  });
  zone.onpointerdown=e=>{
    const view=views[splitMode&&e.clientX>=Math.floor(W/2)?1:0];
    if(view.pointer!==null)return;
    zone.setPointerCapture(e.pointerId);
    view.pointer=e.pointerId;view.x=e.clientX;
    if(!bays[view.slot].panel.hidden)e.preventDefault();
  };
  zone.onpointermove=e=>{
    const view=views.find(v=>v.pointer===e.pointerId);
    if(!view)return;
    view.angle+=(e.clientX-view.x)*.011;
    view.x=e.clientX;dirty=true;
  };
  zone.onlostpointercapture=zone.onpointercancel=zone.onpointerup=e=>{
    const view=views.find(v=>v.pointer===e.pointerId);
    if(view){view.pointer=null;view.idleAt=performance.now()+2000}
  };
  const titles=['','2'].map(suffix=>{
    const model=$('model'+suffix);
    return {model,title:model.firstElementChild,brand:$('brand'+suffix)};
  });
  function fitTitle(){
    for(const {model,title,brand} of titles){
      const width=model.clientWidth;
      if(!width)continue;
      for(const line of [title,brand]){
        if(line.offsetWidth)line.style.transform='scaleX('+Math.min(1,width/line.offsetWidth)+')';
      }
    }
  }
  const titleSize=new ResizeObserver(fitTitle);
  for(const row of titles)for(const el of Object.values(row))titleSize.observe(el);
  function describe(slot,i){
    const {model,title,brand}=titles[slot],car=CARS[i],spec=Dynamics.profiles[car.id];
    brand.textContent=spec.make+(car.short?' / '+car.name.slice(-5,-1):'');
    title.textContent=car.short||(car.name.startsWith(spec.make+' ')?car.name.slice(spec.make.length+1):car.name);
    model.setAttribute('aria-label','Choose '+(splitMode?'Player '+(slot+1)+' ':'')+'car, '+car.name);
  }
  function useCar(i){
    if(current===cache[i])return;
    if(current)room.remove(current);
    current=cache[i];room.add(current);
  }
  function refresh(){
    if(!shop.hidden)return;
    for(const tray of bays){
      if(tray.panel.hidden)continue;
      if(!splitMode||tray.index!==carIndex(tray.slot))finishPaint(tray,false);
      else tray.sync();
    }
    const car=CARS[selected],map=localMap(selectedMap);
    Journey.menu();
    if(current!==cache[selected]||!current){
      useCar(selected);views[0].angle=0;views[0].idleAt=performance.now()+2000;
    }
    dirty=true;
    updateRoof(0);updateRoof(1);
    preparePreview(selected,openRoofs[0]);
    if(me&&inspectId===me){inspect(me);refreshRoof(me)}
    applyBodyPaint(previews[selected],Driver.paint(0,car.id));
    describe(0,me&&inspectId!==me&&previewIndex>=0?previewIndex:selected);
    if(splitMode){
      describe(1,selectedP2);
      if(secondIndex!==selectedP2){secondIndex=selectedP2;views[1].angle=0}
    }
    $('garageIndex').textContent='Garage   /   '+String(garageOrder.indexOf(selected)+1).padStart(2,'0')+'   —   '+CARS.length;
    paintControl(0);paintControl(1);
    $('outline').src='assets/'+map.id+'.svg';
    $('circuit').textContent=map.name.split(',')[0];
    $('chooseMap').setAttribute('aria-label',map.name+' · '+circuitDistances[selectedMap]);
    $('chooseMap').querySelector('small').innerHTML=circuitFlag(map.id)+circuitDistances[selectedMap];
    const rivals=$(splitMode?'splitRivals':'opponents');
    if(richSelect)rivals.previousElementSibling.innerHTML=raceIcon(rivalIcons[rivals.value]);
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
    const visiting=!!player&&inspectId!==me;
    $('returnCar').hidden=!visiting;
    $('machine').classList.toggle('visiting',visiting);
    describe(0,next);fitTitle();
    $('lobbyModel').textContent=(inspectId===me?'You':player?.display_name||'Racer')+' / '+(car.short||car.name);
    for(const btn of $('roomPlayers').querySelectorAll('.previewCar')){
      btn.setAttribute('aria-pressed',btn.closest('li').dataset.userId===inspectId);
    }
  }
  function updateLobby(players,localId){
    drivers=players;me=localId;
    $('roomSize').textContent=players.length+' / 8';
    inspect(inspectId||me);
    thumbsDirty=true;
  }
  function clearLobby(){
    inspectId=pointer=me=null;drivers=[];previewIndex=-1;
    $('machine').classList.remove('visiting');describe(0,selected);
    previewDirty=thumbsDirty=false;thumbnails.clear();dirty=true;
    if(!picker.hidden)close();
    if(!shop.hidden)closePanel();
  }
  $('returnCar').onclick=()=>inspect(me);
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
    e.preventDefault();e.stopPropagation();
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
      studio.dataset.carId=CARS[previewIndex].id;
      dirty=true;previewDirty=false;
    }
    if(!thumbsDirty)return;
    for(const dest of $('roomPlayers').querySelectorAll('.previewCar canvas')){
      const i=CARS.findIndex(car=>car.id===dest.dataset.carId);
      if(i<0)continue;
      const id=dest.closest('li').dataset.userId,key=i+':'+paintFor(id,i)+(CARS[i].id==='jesko'&&openFor(id)?'-open':'');
      if(!thumbnails.has(key)){
        const thumb=document.createElement('canvas');thumb.width=160;thumb.height=72;
        captureCar(thumb,i,.26,id);
        if(thumbnails.size>=16)thumbnails.delete(thumbnails.keys().next().value);
        thumbnails.set(key,thumb);
      }
      dest.getContext('2d').drawImage(thumbnails.get(key),0,0);
    }
    thumbsDirty=false;
  }
  // Draw the full-size previews directly into the game canvas. A second
  // viewport costs no extra context, framebuffer copy or duplicate car asset.
  function draw(i,yaw,roof,paint,x,w,halfWidth,halfHeight,offsetX,offsetY){
    useCar(i);preparePreview(i,roof);applyBodyPaint(previews[i],paint);
    current.rotation.y=yaw;
    cam.aspect=w/H;
    cam.fov=2*Math.atan(Math.max(halfWidth/cam.aspect,halfHeight))*180/Math.PI;
    cam.setViewOffset(w,H,w*offsetX,H*offsetY,w,H);
    renderer.setViewport(x,0,w,H);
    renderer.setScissor(x,0,w,H);
    renderer.render(room,cam);
  }
  let lastHeight=0;
  function render(){
    if($('start').hidden||bindings.open||window.Paddock?.active)return;
    if(!room.background)createBackdrop();
    const painting=!shop.hidden,online=!$('online').hidden&&!painting;
    const lobby=online&&!$('roomLobby').hidden;
    if(lobby&&(previewDirty||thumbsDirty))drawLobby();
    const aspect=W/H,now=performance.now();
    const spin=!lobby&&!reduced.matches&&!document.hidden&&
      picker.hidden&&$('settingsPanel').hidden&&!Loading.active;
    if(spin){
      if(!dirty&&now-lastDraw<1000/30-1)return;
      const step=Math.min(100,now-lastDraw)*.00018;
      for(const view of views){
        if(view.slot&&!splitMode||view.pointer!==null||now<view.idleAt)continue;
        view.angle=(view.angle+step)%(2*Math.PI);dirty=true;
      }
    }
    lastDraw=now;
    if(!dirty&&cam.userData.w===W&&lastHeight===H)return;
    dirty=false;cam.userData.w=W;lastHeight=H;
    cam.position.set(5.7,1.94,-7.4);cam.lookAt(0,.57,0);
    const portrait=aspect<1;
    if(splitMode&&!painting&&!online){
      renderer.setScissorTest(true);
      const half=Math.floor(W/2);
      for(const {slot,angle} of views){
        const i=carIndex(slot);
        draw(i,angle,openRoofs[slot],Driver.paint(slot,CARS[i].id),slot?half:0,slot?W-half:half,
          .335,.34,0,bays[slot].panel.hidden?-.068:.041);
      }
      renderer.setScissorTest(false);renderer.setViewport(0,0,W,H);useCar(selected);
      return;
    }
    renderer.setScissorTest(false);
    if(lobby&&previewIndex>=0){
      draw(previewIndex,studioAngle,openFor(inspectId),paintFor(inspectId,previewIndex),0,W,
        portrait?.32:.62,portrait?.14:.26,portrait?0:W<=850?.175:.117,portrait?.153:-.002);
      return;
    }
    draw(selected,views[0].angle,openRoofs[0],Driver.paint(0,CARS[selected].id),0,W,
      painting?.344:portrait?.31:.463,painting?.214:.26,painting||portrait?0:-.187,painting?.082:portrait?-.06:.027);
  }
  function online(enabled){
    if(enabled&&selectedMap===WORLD_INDEX)pickMap(lastCircuit);
    $('m'+WORLD_INDEX).hidden=enabled||splitMode;
    if(!shop.hidden)closePanel();
    if(!picker.hidden)close();
    if(enabled){
      window.Paddock?.close();hideInstallNotice();
      if(splitMode)setMode(false);
    }
    $('start').hidden=false;$('online').hidden=!enabled;
    $('start').classList.toggle('network',enabled);
    for(const [id,active] of [['modeSingleBtn',!enabled],['onlineBtn',enabled]]){
      $(id).classList.toggle('on',active);$(id).setAttribute('aria-pressed',active);
    }
    dirty=true;
  }
  for(const id of ['modeSingleBtn','modeSplitBtn','boardBtn','profileBtn']){
    $(id).addEventListener('click',()=>{
      if(!$('online').hidden&&$('roomLobby').hidden)online(false);
    },true);
  }
  function close(){
    picker.hidden=true;$('online').inert=false;
    for(const el of picker.querySelectorAll('.lv'))el.style.removeProperty('display');
    for(const child of $('start').children)child.inert=false;
    focus?.focus({preventScroll:true});
  }
  for(const [id,show,title] of [
    ['chooseMap','mapList','Select circuit'],['roomCircuit','mapList','Select circuit'],
    ['model','carList','Choose car'],['model2','carListP2','Choose Player 2 car'],
    ['diffLabel','diffList','AI difficulty']
  ]){
    $(id).onclick=()=>{
      if(id==='model'&&me)inspect(me);
      $('online').inert=true;
      $('m'+WORLD_INDEX).hidden=splitMode||id==='roomCircuit'||!$('online').hidden;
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
    if(!picker.hidden&&e.target.closest('.lv button')&&(picker.dataset.list.startsWith('carList')||focus===$('roomCircuit')||e.target.closest('#m'+WORLD_INDEX)))close();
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
    const dismiss=outside!==null&&!picker.hidden&&!picker.contains(e.target);
    outside=null;
    if(dismiss){e.preventDefault();e.stopPropagation();close()}
  },true);
  $('prevCar').onclick=()=>cycleGarage(-1);
  $('nextCar').onclick=()=>cycleGarage(1);
  $('prevP2').onclick=()=>cycleGarage(-1,1);
  $('nextP2').onclick=()=>cycleGarage(1,1);
  document.addEventListener('keydown',e=>{
    const tray=activePaint();
    if(tray){
      e.stopPropagation();
      if(e.key==='Escape'){e.preventDefault();finishPaint(tray,true)}
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        e.preventDefault();
        const {options,slot}=tray;
        const n=(Driver.paint(slot,CARS[carIndex(slot)].id)??-1)+1;
        const button=options[(n+options.length+(e.key==='ArrowRight'?1:-1))%options.length];
        button.click();
      }
      return;
    }
    if(panelOpen()||S!=='menu'||!$('settingsPanel').hidden||!$('online').hidden&&$('roomLobby').hidden||!['ArrowLeft','ArrowRight'].includes(e.key)||e.target.tagName==='SELECT')return;
    e.preventDefault();
    const dir=e.key==='ArrowRight'?1:-1;
    if(picker.hidden)cycleGarage(dir,e.target.closest?.('#splitSetup')?1:0);
    else {
      const buttons=[...picker.querySelectorAll('.lv button')].filter(b=>b.offsetWidth);
      buttons[(buttons.indexOf(document.activeElement)+buttons.length+dir)%buttons.length]?.focus();
    }
  });

  const keyNames={gas:'Accelerate',brake:'Brake / reverse',left:'Steer left',right:'Steer right',drift:'Handbrake',reset:'Reset car',camera:'Camera',rear:'Look behind'};
  const keyboardRows=[...$('keyboardSection').querySelectorAll('.gpMap')].map(section=>[...section.querySelectorAll('.gpKey')]);
  const keyboardLabels=keyboardRows.map(row=>row.map(k=>k.textContent));
  function syncKeys(){
    keyboardRows.forEach((row,i)=>{
      const keys=splitKeys[i];
      const values=[keys.left,keys.right].map(keyLabel).join(' / ');
      const text=[values,...['gas','brake','drift','reset','camera','rear'].map(k=>keyLabel(keys[k]))];
      row.forEach((el,j)=>el.textContent=(splitMode||splitRace)&&customKeys(i)&&text[j]?text[j]:keyboardLabels[i][j]);
    });
  }
  let editingSlot=0,draft,waiting;
  function showKeys(message='Choose an action, then press a key.'){
    waiting=null;$('bindHelp').textContent=message;
    for(const b of $('bindList').children){
      b.lastChild.textContent=keyLabel(draft[b.dataset.action]);b.setAttribute('aria-pressed','false');
    }
  }
  for(const action of splitActions){
    const b=document.createElement('button');
    b.type='button';b.dataset.action=action;b.append(keyNames[action],document.createElement('kbd'));
    b.onclick=()=>{
      showKeys('Press a key for '+keyNames[action].toLowerCase()+'. Escape cancels.');
      waiting=action;b.setAttribute('aria-pressed','true');b.lastChild.textContent='…';
    };
    $('bindList').append(b);
  }
  bindings.onkeydown=e=>{
    if(!waiting||e.key==='Tab')return;
    e.preventDefault();e.stopPropagation();
    if(e.repeat)return;
    if(e.key==='Escape'){showKeys();return}
    const code=e.code==='Backslash'?'Slash':e.code;
    const owner=splitKeys.findIndex((row,i)=>Object.values(i===editingSlot?draft:row).includes(code));
    if(code!==draft[waiting]&&owner>=0){
      $('bindHelp').textContent=keyLabel(code)+' is in use by Player '+(owner+1)+'. Choose another key.';return;
    }
    const next={...draft,[waiting]:code};
    if(!validSplitKeys(splitKeys.map((row,i)=>i===editingSlot?next:row))){
      $('bindHelp').textContent='Use a letter, number, arrow, Shift, Space or punctuation. F and M are reserved.';return;
    }
    draft=next;showKeys();
  };
  for(const i of [0,1])$('bindP'+(i+1)).onclick=()=>{
    editingSlot=i;draft={...splitKeys[i]};
    $('bindTitle').textContent='Player '+(i+1)+' keyboard controls';
    showKeys();bindings.showModal();
  };
  $('bindCancel').onclick=()=>bindings.close();
  $('bindReset').onclick=()=>{draft={...splitDefaults[editingSlot]};showKeys()};
  $('bindSave').onclick=()=>{
    const next=splitKeys.map((row,i)=>i===editingSlot?draft:row);
    if(!validSplitKeys(next)){showKeys('The other player uses one of these keys. Change the duplicate before saving.');return}
    splitKeys=next;
    try{localStorage.setItem('apexSplitKeys',JSON.stringify(next))}catch{}
    syncSplitInputUI();syncKeys();bindings.close();
  };
  syncKeys();

  const nav=document.createElement('nav'),panels={},inputs={},prefs=Graphics.prefs;
  const box=document.querySelector('#settingsPanel .gbox');
  box.querySelector('.ghead').after(nav);
  function tab(name){
    for(const [k,p] of Object.entries(panels)){p.hidden=k!==name;p.button.setAttribute('aria-pressed',k===name)}
  }
  const circuitSelected=()=>S==='menu'?selectedMap!==WORLD_INDEX:!world;
  function reflect(){
    for(const [key,input] of Object.entries(inputs)){
      if(input.type==='checkbox')input.checked=prefs[key];else input.value=key==='mapView'&&selectedMap===WORLD_INDEX?'follow':prefs[key];
    }
    if(circuitSelected())inputs.fps.checked=CircuitFX.prefs.monitor;
    $('perf').hidden=!inputs.fps.checked;qualityState();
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
        input.id='mapStyle';input.add(new Option('Full circuit','circuit'));
        input.add(new Option('Follow driver','follow'));
      }else input.type='checkbox';
      input.addEventListener('change',()=>{
        if(key==='fps'&&circuitSelected()){
          CircuitFX.set('monitor',input.checked);reflect();graphicsUI();return;
        }
        prefs[key]=input.type==='checkbox'?input.checked:input.value;
        Graphics.save(key);reflect();dirty=true;
      });
    }
    for(const id of ids)p.append($(id));
    if(Object.keys(settings).length){
      const reset=document.createElement('button');reset.className='restore';reset.textContent='Restore defaults';
      reset.onclick=()=>{
        for(const key in settings){
          if(key==='fps'&&circuitSelected())CircuitFX.set('monitor',false);
          else if(key!=='mapView'||selectedMap!==WORLD_INDEX)prefs[key]=Graphics.defaults[key];
        }
        reflect();Graphics.save(circuitSelected()?'mapView':undefined);dirty=true;
      };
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
  // Preserve the existing controls and preferences when the open route is selected.
  const graphics=panels.Graphics,help=graphics.querySelector('p'),originalHelp=help.textContent;
  const resetGraphics=graphics.querySelector('.restore'),resetOriginal=resetGraphics.onclick;
  const modes=document.createElement('div'),advice=document.createElement('p'),advanced=document.createElement('details');
  modes.className='qualityLevels circuitModes';modes.setAttribute('role','group');modes.setAttribute('aria-label','Circuit graphics mode');
  advice.className='qualityNote';
  advanced.className='circuitOptions';
  const summary=document.createElement('summary');summary.textContent='Advanced Graphics';advanced.append(summary);
  const fields={},blurValue=document.createElement('output'),rayNote=document.createElement('p');
  rayNote.id='rayHelp';rayNote.className='rayHelp';
  for(const mode of CircuitFX.modes){
    const btn=document.createElement('button');
    btn.textContent=mode;btn.onclick=()=>{CircuitFX.set('mode',mode);graphicsUI()};
    modes.append(btn);
  }
  for(const [key,[title,options]] of Object.entries(CircuitFX.settings)){
    const row=document.createElement('label');row.className='gopt';
    const label=document.createElement('span');label.textContent=title;row.append(label);
    const input=fields[key]=document.createElement(options?'select':'input');
    input.id='circuit-'+key;
    if(options)for(const name of options)input.add(new Option(name,name));
    else{
      input.type='range';input.min=0;input.max=100;
      label.append(' ',blurValue);
      input.oninput=()=>blurValue.textContent=input.value==='0'?'Off':input.value+'%';
    }
    input.onchange=()=>{CircuitFX.set(key,options?input.value:Number(input.value));graphicsUI()};
    row.append(input);advanced.append(row);
  }
  advanced.append(rayNote);fields.rays.setAttribute('aria-describedby',rayNote.id);
  const monitor=document.createElement('input'),monitorRow=document.createElement('label');
  monitor.type='checkbox';monitorRow.className='gopt';monitorRow.append('Performance monitor',monitor);
  monitor.onchange=()=>{CircuitFX.set('monitor',monitor.checked);reflect()};
  advanced.append(monitorRow);
  help.after(modes,advice,advanced);
  resetGraphics.onclick=()=>{
    if(advanced.hidden)return resetOriginal();
    CircuitFX.set('reset');graphicsUI();
  };
  function graphicsUI(){
    const open=!circuitSelected();
    details.hidden=note.hidden=!open;
    modes.hidden=advice.hidden=advanced.hidden=open;
    help.textContent=open?originalHelp:'Choose a circuit mode. Tune individual effects in Advanced Graphics.';
    if(open){reflect();return}
    const fx=CircuitFX.prefs;
    for(const btn of modes.children)btn.setAttribute('aria-pressed',btn.textContent===fx.mode);
    for(const [key,input] of Object.entries(fields))input.value=fx[key];
    inputs.fps.checked=monitor.checked=fx.monitor;fields.blur.oninput();
    const reason=CircuitRender.reason();
    fields.rays.disabled=!!reason;
    rayNote.textContent=reason||(fx.reflection==='Off'?'Enable wet reflections to use experimental rays.':
      fx.rays==='On'&&S!=='menu'?(!weather.wet?'Available on wet circuits.':CircuitFX.rayReady?'Tracing nearby scenery on wet asphalt.':'Waiting for a steady frame rate.'):
      'Optional ray intersections for wet roads. Falls back under load.');
    advice.textContent=({Performance:'Prioritizes quick response and a high frame rate.',Adaptive:'Adjusts detail as you race. Under load, saved choices may be reduced temporarily.',Cinematic:'Richer lighting and reflections with a 30 FPS target.'})[fx.mode];
    if(S!=='menu'&&CircuitFX.active){
      const q=CircuitFX.tier('reflection');
      advice.textContent+=' Now running '+Graphics.presets[Graphics.level()]+' · '+Math.round(Graphics.pixelRatio()*100)+'% scale · '+(q<0?'Reflections off':Graphics.presets[q]+' reflections')+(CircuitFX.pressure?' · Protection active':'');
      if(CircuitFX.pressure){
        const reduced=[];
        for(const [key,[title]] of Object.entries(CircuitFX.settings)){
          if(fx[key]==='On'&&['ao','aa','shafts','bloom','crowd','rays'].includes(key)&&
             (key==='rays'||!CircuitFX.enabled(key)))reduced.push(title+' off');
          if(['shadow','distance','spray'].includes(key)&&Graphics.presets.indexOf(fx[key])>CircuitFX.tier(key))
            reduced.push(title+' '+Graphics.presets[CircuitFX.tier(key)]);
        }
        if(reduced.length)advice.textContent+=' · '+reduced.join(' · ');
      }
    }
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
  function gpuRoots(){
    const roots=[room];
    // Include parked previews without invoking lazy constructors during a reset.
    for(let i=0;i<cache.length;i++){
      const group=Object.getOwnPropertyDescriptor(cache,i).value;
      if(group)roots.push(group);
    }
    return roots;
  }
  return {panelOpen,closePanel,closeSplitPaint,syncKeys,online,refresh,render,park,tab,graphicsUI,refreshRoof,updateLobby,clearLobby,inspect,gpuRoots,invalidate:()=>dirty=true};
})();
Garage.refresh();
