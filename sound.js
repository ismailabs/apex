// Original four-stroke pulse synthesis. RPM comes from the gearbox, not the HUD.
let AC=null,master,muted=false,mix,audioRetryAt=0;
try{muted=localStorage.getItem('apexMute')==='1'}catch{}
function aud(){
 if(AC&&AC.state!=='closed'){resumeAudio();return}
 audioRetryAt=0;
 try{
   AC=new(window.AudioContext||window.webkitAudioContext)();
   const limiter=AC.createDynamicsCompressor();
   limiter.threshold.value=-8;limiter.ratio.value=14;limiter.attack.value=.003;limiter.connect(AC.destination);
   master=AC.createGain();master.gain.value=muted?0:.8;master.connect(limiter);
   mix=createMix(AC,master);
   resumeAudio();
 }catch{
   if(AC&&AC.state!=='closed')AC.close().catch(()=>{});
   AC=master=mix=null;
 }
}
// Collision and countdown sounds run inside a physics tick. Discard a
// broken graph and wait for input to rebuild it outside the simulation.
function audioFault(error){
 const failed=AC;
 AC=master=mix=null;
 if(!failed)return;
 if(failed.state!=='closed')failed.close().catch(()=>{});
 audioRetryAt=performance.now()+1000;
 RaceHealth.audioFault(error);
}
function resumeAudio(){
 if(!document.hidden&&!paused&&AC.state!=='running')AC.resume().catch(()=>{});
}
// A saved room can reopen before the browser grants audio playback.
function retryAudio(event){
 if((!AC&&!audioRetryAt)||!event.isTrusted||paused||document.hidden||RaceHealth.blocked)return;
 if((AC&&AC.state!=='running')||(audioRetryAt&&performance.now()>=audioRetryAt))aud();
}
for(const type of ['pointerdown','touchend','keydown'])
 document.addEventListener(type,retryAudio,{capture:true,passive:true});
// Generate short collision responses once per mixer. The first pulse is the
// chassis, followed by higher panel modes and irregular, damped fractures.
// Only the audio noise buffer is sampled here. No race RNG or physics state.
function collisionBuffer(ac,noise,wall,force){
 // The resonances are below 2 kHz. A 24 kHz one-shot leaves space for the
 // initial crack without doing full-rate synthesis on the first gesture.
 const rate=24000,buffer=ac.createBuffer(1,Math.ceil(rate*(.24+.38*force)),rate);
 const data=buffer.getChannelData(0),body=new Float32Array(data.length);
 const modes=wall?[[76,.82,.082],[157,.50,.052],[478,.29,.036],[1310,.14,.069]]
                 :[[92,.70,.065],[211,.54,.038],[316,.32,.058],[723,.19,.035]];
 const strikes=wall?[[0,1],[.014,.33],[.047,.25],[.121,.14],[.19,.07]]
                   :[[0,1],[.009,.56],[.033,.43],[.064,.32],[.103,.18],[.157,.12],[.246,.09]];
 // Make one pitch-dropping response and excite it again for each buckle.
 const fall=Math.exp(-1/(.012*rate)),tail=Math.exp(-1/(rate*(.018+.056*force)));
 const snap=Math.exp(-1/(.008*rate)),alpha=1-Math.exp(-2*Math.PI*(wall?1250:790)/rate);
 for(const [hz,level,decay] of modes){
   const fade=Math.exp(-1/(rate*decay*(.64+.61*force)));
   const freq=2*Math.PI*hz*(1-.12*force)/rate;
   let phase=0,bend=1/3,amp=level;
   for(let i=0;i<body.length&&amp>.0005;i++){
     body[i]+=amp*Math.sin(phase)*Math.min(1,i*1350/rate);
     phase+=freq*(1+bend);bend*=fall;amp*=fade;
   }
 }
 for(let j=0;j<strikes.length;j++){
   const [start,strength]=strikes[j],at=Math.round(rate*start);
   const weight=j?strength*(.16+1.08*force):1;
   const offset=(wall?0:rate)+j*1979;
   let low=0,mid=0,crack=.22+.19*force,crunch=1,ring=1;
   for(let i=at;i<data.length;i++){
     const n=noise[(offset+i)%noise.length];
     low+=alpha*(n-low);mid+=.65*(n-mid);
     const grit=(n-mid)*crack+(low*.86+(mid-low)*force*.39)*crunch;
     const k=Math.floor((i-at)*(1+.047*j));
     data[i]+=weight*((body[k]||0)*ring+grit*Math.min(1,(i-at)*4200/rate));
     crack*=snap;crunch*=tail;if(j)ring*=tail;
   }
 }
 let peak=0;
 for(let i=0;i<data.length;i++){
   data[i]*=Math.min(1,(data.length-1-i)/240);
   peak=Math.max(peak,Math.abs(data[i]));
 }
 for(let i=0;i<data.length;i++)data[i]*=.97/peak;
 return buffer;
}

function createContactAudio(ac,output,noise){
 const bank={};
 for(const kind of ['wall','car'])bank[kind]=[0,.5,1].map(f=>collisionBuffer(ac,noise.getChannelData(0),kind==='wall',f));
 const live=new Set(),drivers=[{},{},{}];
 function voice(buffer,pan,loop=false){
   const src=ac.createBufferSource(),level=ac.createGain(),stereo=ac.createStereoPanner();
   const filter=loop?ac.createBiquadFilter():null;
   src.buffer=buffer;src.loop=loop;stereo.pan.value=pan;
   if(filter){filter.type='bandpass';filter.Q.value=.92;src.connect(filter);filter.connect(level)}
   else src.connect(level);
   level.connect(stereo);stereo.connect(output);
   const v={src,level:level.gain,pan:stereo.pan,filter};
   live.add(v);
   src.onended=()=>{live.delete(v);src.disconnect();filter?.disconnect();level.disconnect();stereo.disconnect()};
   return v;
 }
 function clear(){
   if(!live.size)return;
   for(const v of live)v.src.stop();
   live.clear();for(let i=0;i<drivers.length;i++)drivers[i]={};
 }
 function play(c,kind,normal,slide,side,split,shared,distance=0){
   const t=ac.currentTime,second=c.playerIdx===1,state=drivers[distance?2:second?1:0];
   const gain=distance?.43/(1+distance*.16):1;
   // A single-speed motor has no gear-dependent pitch shift. Web Audio
   // throws on a non-finite parameter inside the collision physics step.
   const shifts=c.spec.gears.length-1;
   const wall=kind==='wall',gear=shifts>0?((c.gear||1)-1)/shifts:0;
   const turn=Math.abs(c.st||0),speed=Math.min(1,(c.spd||0)/90);
   const pan=shared?0:split?(second?.36:-.36)+side*.30:side*.69;
   const force=Math.min(1,normal/34);
   // Debounce solver contacts, but let a heavy hit break through a light tap.
   const prev=state[kind];
   const key=kind+'Rub',rubbing=state[key]?.until>t;
   if(normal>.48&&(!rubbing||normal>4)&&(!prev||t-prev.time>.19||normal>prev.normal*1.8+2)){
     state[kind]={time:t,normal};
     const v=voice(bank[kind][force<.18?0:force<.62?1:2],pan);
     v.level.value=gain*(.09+.73*Math.pow(force,.74))*(split&&!shared?.82:1);
     v.src.playbackRate.value=1.13-.23*force+.046*gear+.038*speed+.026*Math.sin(t*91);
     v.src.start(t);
   }
   // A sliding contact renews a single short release, independent of the hit.
   // Tangential speed drives rasp even on a fast, very shallow wall brush.
   if(slide<2||normal<=0)return;
   const slip=Math.min(1,slide/50);
   let v=state[key];
   if(!v||t>=v.until){
     v=state[key]=voice(noise,pan,true);v.level.value=0;
     v.src.start(t,t%1.9);
   }
   const pressure=Math.min(1,.2+normal*.13+turn*.36);
   const level=gain*(wall?.48:.32)*Math.sqrt(slip)*pressure;
   v.filter.frequency.setTargetAtTime((wall?890:460)+slip*1550+gear*330+turn*210,t,.018);
   v.src.playbackRate.setTargetAtTime(.67+slip*.63+gear*.10,t,.02);
   v.pan.setTargetAtTime(pan,t,.015);
   v.level.cancelScheduledValues(t);
   v.level.setTargetAtTime(level,t,.008);
   v.level.setTargetAtTime(0,t+.055,.034);
   v.until=t+.24;v.src.stop(v.until);
 }
 return {play,clear};
}

// Contact normal points from our car to the obstacle, in the road XZ plane.
function contactSound(c,kind,normal,slide,nx,nz,shared=false){
 if(!mix||muted||AC.state!=='running'||S!=='race'||c.done)return;
 const distance=fxDistance(c);
 if(distance>47)return;
 const side=c.isP?Math.cos(c.a)*nz-Math.sin(c.a)*nx:
   ((c.z-pl.z)*Math.cos(pl.a)-(c.x-pl.x)*Math.sin(pl.a))/(1+distance);
 try{mix.contacts.play(c,kind,normal,slide,Math.max(-1,Math.min(1,side)),splitRace,shared,distance)}
 catch(error){audioFault(error)}
}

function createMix(ac,output){
 const gain=(dest,v=0)=>{const g=ac.createGain();g.gain.value=v;g.connect(dest);return g};
 // Reissuing the same target with the same time constant continues the
 // same exponential curve. Leave it running instead of queuing another
 // event every frame. The master also receives direct mute commands.
 const targets=new WeakMap();
 function set(p,v,s=.028){
   const prev=targets.get(p);
   if(prev&&prev.v===v&&prev.s===s&&p!==output.gain)return;
   p.setTargetAtTime(v,ac.currentTime,s);
   if(prev){prev.v=v;prev.s=s}
   else targets.set(p,{v,s});
 }
 const buses={};
 for(const [name,volume] of Object.entries({engine:.88,opponents:.40,wind:.15,tyres:.42,environment:.55}))
   buses[name]=gain(output,volume);
 const echo=ac.createDelay(.25);echo.delayTime.value=.095;
 const wet=gain(output);echo.connect(wet);buses.engine.connect(echo);
 const noiseBuffer=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);
 const data=noiseBuffer.getChannelData(0);
 for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
 function texture(bus,type,freq,q){
   const source=ac.createBufferSource(),filter=ac.createBiquadFilter(),g=gain(bus);
   source.buffer=noiseBuffer;source.loop=true;filter.type=type;filter.frequency.value=freq;filter.Q.value=q;
   source.connect(filter);filter.connect(g);source.start(0,Math.random());return g.gain;
 }
 const contacts=createContactAudio(ac,output,noiseBuffer);
 const air=texture(buses.wind,'lowpass',680,.55);
 // A sliding tyre is a broad rasp underneath two narrow, wandering
 // resonances. Allocate the three voices once, independent of grid size.
 function tyreVoice(offset){
   const pan=ac.createStereoPanner(),level=gain(pan);
   pan.connect(buses.tyres);
   const resonances=[8,15,3].map((q,i)=>{
     const src=ac.createBufferSource(),filter=ac.createBiquadFilter();
     src.buffer=noiseBuffer;src.loop=true;src.connect(filter);
     filter.type='bandpass';filter.Q.value=q;filter.connect(gain(level,[1.2,1.65,.38][i]));
     src.start(0,.21*i+offset);return filter.frequency;
   });
   return (car,position,volume)=>{
     const slip=car?.tyreSlip||0,wet=car&&weather.wet?weather.wetness(car):0;
     const amount=car?.onTrack?Math.min(1,slip*1.3)*volume*(1-.76*wet):0;
     set(level.gain,amount,amount>level.gain.value?.038:.082);
     if(!amount)return;
     set(pan.pan,position);
     const hz=770+4*car.spd+245*slip+offset*80-180*wet+29*Math.sin(ac.currentTime*25);
     resonances.forEach((f,i)=>set(f,hz*[.83,1.32,1.97][i],.045));
   };
 }
 const tyreA=tyreVoice(0),tyreB=tyreVoice(.43),tyrePass=tyreVoice(.81);
 const rainHiss=texture(buses.environment,'highpass',3200,.6);
 // Stereo impacts on the screen. Bake a long, sparse pattern once instead
 // of scheduling individual raindrops on the audio thread every frame.
 const patter=ac.createBufferSource(),rainLevel=gain(buses.environment);
 patter.buffer=ac.createBuffer(2,ac.sampleRate*7,ac.sampleRate);
 for(let ch=0;ch<2;ch++){
   const samples=patter.buffer.getChannelData(ch);
   for(let j=0;j<850;j++){
     const length=.005+Math.random()*.039,start=Math.floor(Math.random()*(samples.length-ac.sampleRate*.05));
     const pitch=460+Math.random()*3600,volume=.05+.5*Math.random()**3;
     for(let k=0;k<length*ac.sampleRate;k++){
       const t=k/ac.sampleRate,attack=Math.min(1,t*2300);
       samples[start+k]+=volume*attack*Math.exp(-6*t/length)*(.42*Math.sin(t*pitch*6.28)+data[k+j]);
     }
   }
 }
 patter.loop=true;patter.connect(rainLevel);patter.start();
 const thunder=texture(buses.environment,'lowpass',135,1.25);
 const roll=texture(buses.environment,'bandpass',68,.83);
 // Reuse the noise buffer and let the master limiter handle the initial crack.
 const crack=texture(buses.environment,'lowpass',1650,.85);
 let heard=0;
 const ground=texture(buses.environment,'lowpass',180,.7);
 // Harmonic falloff, exhaust resonance, intake ratio, firing irregularity.
 const colours={
   bolide:[2.65,690,.25,.205],huayra:[7.8,2640,1,.065],
   '499p':[4.6,1460,.5,.19],
   rb17:[6.9,2240,1,.09],solus:[5.9,1930,1,.145],m4gt3:[3.45,1020,.5,.27],
   z06gt3:[4.2,1130,.5,.32],f80:[4.55,1530,.5,.175],
   w11:[5.9,2250,1,.21],rb20:[5.9,2250,1,.21],w16:[5.9,2250,1,.21],
   mp44:[5.9,2250,1,.21],laferrari:[4.2,1350,.5,.16],chiron:[1.8,430,.25,.25],
   jesko:[3.2,780,.5,.32],gt3rs:[4.8,980,.5,.30],svj:[5.4,1640,1,.15],
   valkyrie:[6.6,2100,1,.12],m720s:[3.7,1110,.5,.22]
 };
 const waves=new Map();
 function exhaust(spec){
   if(waves.has(spec.id))return waves.get(spec.id);
   // Two crank revolutions per cycle. Bank and firing harmonics give the
   // high scream, uneven lower orders keep the bass audible under load.
   const re=new Float32Array(129),im=new Float32Array(129);
   for(let n=1;n<129;n++){
     const order=n/spec.cyl,fire=n%spec.cyl===0,bank=n%(spec.cyl/2)===0;
     const [falloff,,,rough]=colours[spec.id];
     const amp=(fire?1:bank?.56:rough*(.6+.4*Math.cos(n*1.37)))*Math.exp(-order/falloff);
     // V12-R's six pulses per crank turn ring through equal-length headers.
     // Reinforce their second and third harmonics over the softer bank orders.
     const resonance=spec.id==='huayra'?(fire?(order===2?1.54:order===3?1.32:1):.56):1;
     const phase=n*(spec.base+spec.rear)+Math.sin(n*.87)*.34;
     re[n]=amp*resonance*Math.cos(phase);im[n]=amp*resonance*Math.sin(phase);
   }
   const w=ac.createPeriodicWave(re,im);waves.set(spec.id,w);return w;
 }
 function voice(bus,extra){
   const stereo=ac.createStereoPanner(),level=gain(stereo),filter=ac.createBiquadFilter();
   stereo.connect(bus);filter.type='lowpass';filter.Q.value=.68;filter.connect(level);
   function tone(type,amount){
     const osc=ac.createOscillator(),volume=gain(filter,amount);
     osc.type=type;osc.connect(volume);osc.start();return {osc,volume};
   }
   const body=tone('sine',.95),intake=tone('triangle',.26),whine=extra?tone('sine',0):null;
   const bank=extra?tone('sine',.56):null;
   const peak=ac.createBiquadFilter();peak.type='peaking';peak.Q.value=1.15;peak.gain.value=6;
   filter.disconnect();filter.connect(peak);peak.connect(level);
   // Continuous, band-limited combustion instability on the driver's voice.
   let crankNoise,bankNoise;
   if(bank){
     const wobble=ac.createBufferSource(),low=ac.createBiquadFilter();
     low.frequency.value=48;wobble.buffer=noiseBuffer;wobble.loop=true;
     wobble.connect(low);crankNoise=gain(body.osc.detune,265);bankNoise=gain(bank.osc.detune,-415);
     low.connect(crankNoise);low.connect(bankNoise);wobble.start();
   }
   // Reuse a low thump and a filtered spray of combustion noise per voice.
   const snap=texture(stereo,'bandpass',extra?1560:940,.66);
   const thump=texture(stereo,'lowpass',224,1.48);
   let id='',last=1,heardFire=0,owner=null;
   return (c,pan=0,strength=1,count=false)=>{
     if(!c){set(level.gain,0);set(snap,0);set(thump,0);owner=null;return}
     if(owner!==c){owner=c;heardFire=c.fireId||0;last=c.gear||1}
     const m=c.spec;
     if(m.id!==id){
       id=m.id;last=c.gear||1;
       if(bank){
         crankNoise.gain.value=m.electric?0:265;
         bankNoise.gain.value=m.electric?0:-415;
       }
       if(m.electric){
         body.osc.type='sine';if(bank)bank.osc.type='sine';
         peak.frequency.value=1460;
       }else{
         body.osc.setPeriodicWave(exhaust(m));bank?.osc.setPeriodicWave(exhaust(m));
         peak.frequency.value=colours[id][1];
       }
     }
     // During countdown the gearbox is stationary even if the driver blips.
     const speed=c.spd,load=count?(c.thr??0):c.load??.65;
     // Four wheel motors. Reuse the driver's oscillators for rotor orders,
     // inverter and reduction whine. Pitch follows wheel speed even on lift.
     if(m.electric){
       const drive=count?0:clamp(speed*3.6/m.gears[0],0,1),hz=53+drive*613;
       set(stereo.pan,clamp(pan,-1,1));set(filter.frequency,820+drive*3300+load*950);
       set(body.osc.frequency,hz,.025);
       set(intake.osc.frequency,hz*2.007);set(intake.volume.gain,.11+.16*load);
       if(bank){
         set(bank.osc.frequency,hz*.5);set(bank.volume.gain,.33);
         set(whine.osc.frequency,630+hz*3.5);set(whine.volume.gain,.026+.033*load);
       }
       set(level.gain,strength*(.008+.056*load+.041*drive),.034);
       return;
     }
     const predicted=m.gears.find(n=>speed*3.6<n)||m.gears.at(-1);
     const rpm=count?m.idle+(m.limit*.74-m.idle)*load:c.rpm||Math.max(m.idle,m.limit*speed*3.6/predicted);
     const rev=rpm/m.limit,cut=c.shiftTime>0;
     const f=rpm/120*(1+.003*Math.sin(ac.currentTime*37));
     set(body.osc.frequency,f,.014);
     set(intake.osc.frequency,f*m.cyl*colours[id][2],.018);
     if(bank){
       set(bank.osc.frequency,f*(id==='huayra'?1.003:.498+.004*Math.sin(19*ac.currentTime)),.021);
       set(bank.volume.gain,id==='huayra'?.28+.18*load:.47+.28*load);
     }
     set(intake.volume.gain,.075+.12*load);
     if(whine){
       set(whine.osc.frequency,(m.turbo?630:260)+rev*(m.turbo?2550:1420),.07);
       set(whine.volume.gain,rev*load*(m.turbo?.055:.022));
     }
     const cabin=extra&&camStates[c.playerIdx]?.mode===CAM_COCKPIT&&!m.openWheel;
     set(filter.frequency,(330+rev*(m.turbo?3400:5400)+load*1350)*(cabin?.61:1),.048);
     set(stereo.pan,clamp(pan,-1,1));
     if(c.fireId&&c.fireId!==heardFire){
       heardFire=c.fireId;
       if(!muted&&!count&&c.burst>0){
         const t=ac.currentTime,force=c.firePower*strength*(cabin?.58:1);
         for(const param of [snap,thump]){
           const base=param===snap?(m.turbo?.37:.26):1.12;
           targets.delete(param);
           param.cancelScheduledValues(t);param.setValueAtTime(.0001,t);
           for(let j=0;j<(c.fireLift?2:1);j++){
             const at=t+j*(.071+.002*m.cyl);
             param.linearRampToValueAtTime(base*force*(j?.37:1),at+.003);
             param.exponentialRampToValueAtTime(.0001,at+(param===snap?.054:.082));
           }
         }
       }
     }
     set(level.gain,strength*(cut?.045:.18+.16*load+.09*rev),.012);
     if(extra&&last!==c.gear&&c.gear){
       const down=c.gear<last;last=c.gear;
       if(down||c.gear<3)beep(down?f*m.cyl*1.24:89,down?.12:.066,0,.047,'triangle',bus);
     }
   };
 }
 const driver=voice(buses.engine,true),pass=Array.from({length:3},()=>voice(buses.opponents,false));
 // Both drivers keep their own harmonic and gear state, even far apart.
 let second;
 // Only three pass-by voices play at once. Keep their nearest drivers in
 // distance order without allocating and sorting a full grid every frame.
 const nearby=new Array(pass.length),distances=new Float64Array(pass.length);
 function update(live,p,others,count,inTunnel,tier,p2=null){
   if(!live)contacts.clear();
   if(p2&&!second)second=voice(buses.engine,true);
   set(output.gain,muted?0:.8);
   driver(live?p:null,p2?-.32:0,p2?.68:1,count);
   second?.(live?p2:null,.32,.68,count);
   set(wet.gain,inTunnel?.28:0,.09);
   const storm=live&&weather.wet;
   const rain=storm&&(!inTunnel||p2&&!weather.covered(p2));
   if(heard!==weather.storm.clap){
     heard=weather.storm.clap;
     if(storm&&!muted){
       const t=ac.currentTime;
       crack.cancelScheduledValues(t);
       crack.setValueAtTime(0,t);
       const strength=(inTunnel?.42:1)*weather.storm.power;
       crack.linearRampToValueAtTime(3.9*strength,t+.006);
       crack.exponentialRampToValueAtTime(.38*strength,t+.078);
       crack.linearRampToValueAtTime(1.24*strength,t+.122);
       crack.exponentialRampToValueAtTime(.001,t+.81);
     }
   }
   set(air,live?.22*Math.min(1,p.spd/95)**2+(rain?.065:0):0);
   const speed=live?Math.min(1,p.spd/72):0;
   set(rainHiss,rain?.048+.063*(p.water||0)*speed:0,.17);
   set(rainLevel.gain,rain?.21+.23*speed:0,.19);
   const echoLevel=storm?weather.storm.rumble*(inTunnel?.43:1):0;
   set(thunder,echoLevel*5.6,.021);set(roll,echoLevel*3.1,.072);
   tyreA(live?p:null,p2?-.39:0,p2?.78:1);
   tyreB(live?p2:null,.39,.78);
   set(ground,live&&(!p.onTrack||p.onCurb)?Math.min(.6,p.spd/70):0);
   nearby.fill(null);distances.fill(75*75);
   let skid=null,skidSq=75*75;
   if(live)for(const c of others){
     if(c===p||c===p2||!c.spec||c.dnf||c.disconnected)continue;
     const sq=(c.x-p.x)**2+(c.z-p.z)**2;
     if(c.tyreSlip>.1&&sq<skidSq){skid=c;skidSq=sq}
     let i=pass.length-1;
     if(!(sq<distances[i]))continue;
     while(i>0&&sq<distances[i-1]){
       nearby[i]=nearby[i-1];distances[i]=distances[i-1];i--;
     }
     nearby[i]=c;distances[i]=sq;
   }
   const cos=live?Math.cos(p.a):0,sin=live?Math.sin(p.a):0,dSkid=Math.sqrt(skidSq);
   tyrePass(skid,skid?Math.max(-1,Math.min(1,((skid.z-p.z)*cos-(skid.x-p.x)*sin)/(dSkid+1))):0,
     skid?.54/(1+dSkid*.16):0);
   for(let i=0;i<pass.length;i++){
     const c=nearby[i],v=pass[i];
     if(!c||i>tier){v(null);continue}
     const d=Math.sqrt(distances[i]);
     v(c,((c.z-p.z)*cos-(c.x-p.x)*sin)/(d+1),.8/(1+d*.12),count);
   }
 }
 update.contacts=contacts;
 return update;
}
function beep(f,d,t0=0,v=.14,type='sine',dest=master){
 if(!AC)return;
 try{
   const o=AC.createOscillator(),g=AC.createGain(),t=AC.currentTime+t0;
   o.type=type;o.frequency.value=f;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);
   o.onended=()=>{o.disconnect();g.disconnect()};
   o.connect(g);g.connect(dest);o.start(t);o.stop(t+d);
 }catch(error){audioFault(error)}
}
function setMute(m){
 if(m)mix?.contacts.clear();
 muted=m;if(master)master.gain.setTargetAtTime(m?0:.8,AC.currentTime,.02);
 $('soundToggle').textContent=m?'Sound off':'Sound on';$('soundToggle').classList.toggle('on',!m);
 $('soundToggle').setAttribute('aria-pressed',!m);
 try{localStorage.setItem('apexMute',m?'1':'0')}catch{}
}
function updateAudio(){
 if(!AC||!mix)return;
 try{mix(driving(),pl,onlineRaceMode?onlineRemoteCars:cars,S==='count',!!pl&&weather.covered(pl),Graphics.level(),splitRace?pl2:null)}
 catch(error){audioFault(error)}
}

// A bounded set of positional voices, owned by the active journey.
function worldAudio(ac,output,noise){
 const voices=new Map();
 function drop(id,v){
  v.source.stop();v.source.disconnect();v.filter.disconnect();v.level.disconnect();v.pan.disconnect();voices.delete(id)
 }
 function make(freq,q){
  const source=ac.createBufferSource(),filter=ac.createBiquadFilter();
  const level=ac.createGain(),pan=ac.createStereoPanner();
  source.buffer=noise;source.loop=true;filter.type='bandpass';filter.frequency.value=freq;filter.Q.value=q;
  level.gain.value=0;source.connect(filter);filter.connect(level);level.connect(pan);pan.connect(output);
  source.start();return {source,filter,level,pan}
 }
 function update(listener,actors,t,h={}){
  const used=new Set(),now=ac.currentTime,wind=listener.crosswind||0;
  function voice(id,hz,q,level,pan){
   used.add(id);
   if(!voices.has(id))voices.set(id,make(hz,q));
   const v=voices.get(id);
   v.pan.pan.setTargetAtTime(pan,now,.075);
   v.filter.frequency.setTargetAtTime(hz,now,.12);
   v.level.gain.setTargetAtTime(level,now,.095)
  }
  const gust=Math.min(1,Math.abs(wind)/20),p=Math.tanh(wind/13);
  voice('air',165+Math.abs(wind)*39,.7,.013+gust*.27,p*.53);
  const load=Math.min(1,listener.spd/80),buffet=.63+.27*Math.sin(t*5)+.1*Math.cos(t*13);
  const ridge=Math.min(1,listener.groundY/4600);
  voice('buffet',82+65*load+29*buffet,1.15,h.roof?0:buffet*(.23*gust+.09*load+.32*(h.vortex||0)),-p*.42);
  voice('ridge',274+gust*139+Math.sin(t*1.3)*24,10,(.38+ridge*.48)*gust**2,p*.83);
  for(const o of actors){
   if(!o.fire||o.isP||used.size>=6)continue;
   const dx=o.x-listener.x,dz=o.z-listener.z,d=Math.hypot(dx,dz,o.groundY-listener.groundY);
   if(d>58)continue;
   voice(o.actor,410+Math.sin(t*34)*250,1,.29*o.fire/(1+d*.045),
    (dz*Math.cos(listener.a)-dx*Math.sin(listener.a))/Math.max(2,d))
  }
  for(const [id,v] of voices)if(!used.has(id))drop(id,v)
 }
 return {update,voices,dispose(){for(const [id,v] of voices)drop(id,v)}}
}
