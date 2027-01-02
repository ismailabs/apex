'use strict';
// Circuit-only preferences. Never write temporary GPU decisions to apexSettings2.
const CircuitFX=(()=>{
  const modes=['Performance','Adaptive','Cinematic'];
  const tiers=['Low','Medium','High','Epic','Ultra'],auto=['Auto',...tiers];
  const switches=['Auto','Off','On'];
  const settings={
    quality:['Starting quality',auto],limit:['Frame limit',['Display','60','30']],
    scale:['Render scale',['Auto','70%','85%','100%','125%']],
    dynamic:['Dynamic resolution',['On','Off']],
    textures:['Texture detail · next load',auto],distance:['Draw distance',auto],
    crowd:['Scenery movement',switches],aa:['Edge smoothing',switches],
    shadow:['Shadows',['Auto','Off',...tiers]],reflection:['Wet reflections',['Auto','Off',...tiers]],
    ao:['Contact shading',switches],shafts:['Light shafts',switches],bloom:['Bloom',switches],
    blur:['Motion blur',null],fov:['Dynamic field of view',['On','Off']],
    spray:['Rain & spray',auto],rays:['Experimental wet rays',['Off','On']]
  };
  const defaults={mode:'Adaptive',monitor:false};
  for(const [k,[,options]] of Object.entries(settings))defaults[k]=options?options[0]:70;
  const valid=(k,v)=>k==='monitor'?typeof v==='boolean':k==='mode'?modes.includes(v):k==='blur'?Number.isInteger(v)&&v>=0&&v<=100:!!settings[k]?.[1]?.includes(v);
  function create(saved={},initial=0){
    const prefs={...defaults};
    for(const k of Object.keys(prefs))if(valid(k,saved?.[k]))prefs[k]=saved[k];
    let pressure,good,bad,fallback,base,probe,wasSplit,stable,retries;
    function reset(start=initial,split=false){
      initial=start;
      pressure=good=bad=fallback=probe=stable=retries=0;
      wasSplit=split;
      base=Math.max(0,Math.min(4,start));
    }
    reset();
    const cap=()=>prefs.mode==='Cinematic'||prefs.limit==='30'||fallback>0?30:prefs.limit==='60'?60:0;
    const start=()=>prefs.quality==='Auto'?
      (prefs.mode==='Performance'?0:prefs.mode==='Cinematic'?Math.min(4,base+1):base):tiers.indexOf(prefs.quality);
    const level=()=>Math.max(0,Math.min(4,start()-Math.floor(pressure/2)));
    function tier(k){
      if(prefs[k]==='Off')return -1;
      if(prefs[k]==='Auto')return Math.max(0,level()-(pressure>0?1:0));
      return Math.max(0,tiers.indexOf(prefs[k])-Math.max(0,pressure-2));
    }
    function enabled(k){
      const min=k==='ao'?0:k==='crowd'||prefs.mode==='Cinematic'?1:2;
      return prefs[k]!=='Off'&&(prefs[k]==='On'?pressure<4:pressure<=0&&level()>=min);
    }
    function ratio(dpr,split){
      const factor=prefs.scale==='Auto'?Math.min(dpr,[.82,1,1.12,1.25,1.5][level()]):parseInt(prefs.scale,10)/100;
      const reduce=prefs.dynamic==='On'?Math.max(0,pressure-(prefs.scale==='Auto'?0:2)):0;
      return Math.max(.48,factor*(split&&level()===0?.82:1)*(1-Math.min(.35,reduce*.085)));
    }
    // One change after repeated slow windows. Hold the 30 Hz fallback before probing again.
    function sample(stats,quick,split,ms){
      if(split!==wasSplit)reset(base,split);
      const thirty=cap()===30;
      const slow=stats.p75>(thirty?36:19)||stats.fps<(thirty?28:56)&&stats.p95>(thirty?37:21);
      const fast=stats.p95<=(thirty?34.5:18.5)&&stats.fps>=(thirty?29:58);
      bad=slow?bad+1:0;good=fast?good+1:0;
      stable=fast?stable+1:0;
      if(stable>8&&!fallback)retries=0;
      if(fallback>0){
        // The timer is a minimum recovery interval. A slow machine can stay
        // at 30 until there is evidence that trying full cadence is worthwhile.
        fallback=Math.max(1,fallback-ms);
        probe=quick&&fast?probe+1:0;
        if(fallback===1&&probe>=3){fallback=probe=good=bad=stable=0;return}
      }
      if(bad>=2){
        bad=good=0;
        retries=Math.min(3,retries+1);
        if(pressure<4)pressure++;
        else if(!thirty)fallback=21600;
      }else if(good>=5+retries&&!fallback){
        good=0;
        if(pressure>0)pressure--;
        // Raising Cinematic across the HDR boundary reallocates the colour and
        // depth attachments. Pick the format at race load on integrated GPUs.
        else if(prefs.quality==='Auto'&&prefs.mode!=='Performance'&&
          !(initial===0&&prefs.mode==='Cinematic')&&base<Math.min(4,initial+(split?0:1)))base++;
      }
    }
    return {prefs,reset,cap,level,tier,enabled,ratio,sample,get pressure(){return pressure},get rayReady(){return pressure===0&&stable>=1}};
  }
  let saved;
  try{saved=JSON.parse(localStorage.getItem('apexCircuitGraphics1'))}catch{}
  // Migrate the previous HUD choice once, without rewriting route settings.
  if(!saved)try{saved={monitor:JSON.parse(localStorage.getItem('apexSettings2'))?.fps}}catch{}
  const state=create(saved);
  let active=false,initial=0,loadedTexture=-1;
  const set=(key,value)=>{
    if(key==='reset')Object.assign(state.prefs,defaults);
    else if(valid(key,value))state.prefs[key]=value;
    else return;
    try{localStorage.setItem('apexCircuitGraphics1',JSON.stringify(state.prefs))}catch{}
    if(key==='mode'||key==='reset'||key==='quality')state.reset(initial,typeof splitRace!=='undefined'&&splitRace);
    if(active)sync();
  };
  function sync(){
    const s=Graphics.stats;
    s.target=state.cap()||60;
    s.protection=state.pressure;
    s.pressure=state.pressure;
  }
  function begin(on,split){
    if(!on&&!active)return;
    active=on;
    state.reset(initial,split);
    if(on)sync();
    else Object.assign(Graphics.stats,{protection:0,pressure:0,target:60,blur:0,blur2:0,rayBoxes:0,postBytes:0});
  }
  function loading(on,split){
    begin(on,split);loadedTexture=on?state.tier('textures'):-1;
  }
  function blur(kmh,strength=state.prefs.blur){
    const t=Math.max(0,Math.min(1,kmh/310));
    return strength/100*t*t*(3-2*t);
  }
  return {create,settings,defaults,modes,set,begin,loading,blur,sync,
    detect(q){initial=q;state.reset(q)},get active(){return active},
    get texture(){return loadedTexture},get pressure(){return state.pressure},
    get rayReady(){return state.rayReady},prefs:state.prefs,tier:state.tier,cap:state.cap,level:state.level,enabled:state.enabled,
    sample:state.sample,ratio:state.ratio};
})();
if(typeof module!=='undefined')module.exports=CircuitFX;
