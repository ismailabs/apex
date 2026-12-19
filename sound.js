// Original four-stroke pulse synthesis. RPM comes from the gearbox, not the HUD.
let AC=null,master,muted=false,mix;
try{muted=localStorage.getItem('apexMute')==='1'}catch{}
function aud(){
 if(AC&&AC.state!=='closed'){resumeAudio();return}
 try{
   AC=new(window.AudioContext||window.webkitAudioContext)();
   const limiter=AC.createDynamicsCompressor();
   limiter.threshold.value=-8;limiter.ratio.value=14;limiter.attack.value=.003;limiter.connect(AC.destination);
   master=AC.createGain();master.gain.value=muted?0:.8;master.connect(limiter);
   mix=createMix(AC,master);
   resumeAudio();
 }catch{AC=null}
}
function resumeAudio(){
 if(!document.hidden&&!paused&&AC.state!=='running')AC.resume().catch(()=>{});
}
// A saved room can reopen before the browser grants audio playback.
function retryAudio(event){
 if(event.isTrusted&&AC&&AC.state!=='running'&&!paused&&!document.hidden)aud();
}
for(const type of ['pointerdown','touchend','keydown'])
 document.addEventListener(type,retryAudio,{capture:true,passive:true});
function createMix(ac,output){
 const gain=(dest,v=0)=>{const g=ac.createGain();g.gain.value=v;g.connect(dest);return g};
 const set=(p,v,s=.028)=>p.setTargetAtTime(v,ac.currentTime,s);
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
 const air=texture(buses.wind,'lowpass',680,.55),rubber=texture(buses.tyres,'bandpass',1170,7);
 const rainHiss=texture(buses.environment,'highpass',3200,.6);
 const thunder=texture(buses.environment,'lowpass',155,1.25);
 // Reuse the noise buffer and let the master limiter handle the initial crack.
 const crack=texture(buses.environment,'lowpass',1650,.85);
 let heard=0;
 const ground=texture(buses.environment,'lowpass',180,.7);
 // Harmonic falloff, exhaust resonance, intake ratio, firing irregularity.
 const colours={
   '499p':[4.6,1460,.5,.19],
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
     const phase=n*(spec.base+spec.rear)+Math.sin(n*.87)*.34;
     re[n]=amp*Math.cos(phase);im[n]=amp*Math.sin(phase);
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
   if(bank){
     const wobble=ac.createBufferSource(),low=ac.createBiquadFilter();
     low.frequency.value=48;wobble.buffer=noiseBuffer;wobble.loop=true;
     wobble.connect(low);low.connect(gain(body.osc.detune,265));low.connect(gain(bank.osc.detune,-415));wobble.start();
   }
   let id='',last=1,prevLoad=0;
   return (c,pan=0,strength=1,count=false)=>{
     if(!c){set(level.gain,0);return}
     const m=c.spec;
     if(m.id!==id){id=m.id;body.osc.setPeriodicWave(exhaust(m));bank?.osc.setPeriodicWave(exhaust(m));peak.frequency.value=colours[id][1];last=c.gear||1}
     // Remote snapshots omit throttle. Idle those engines during countdown.
     const speed=c.spd,load=count?(c.thr??0):c.load??.65;
     const predicted=m.gears.find(n=>speed*3.6<n)||m.gears.at(-1);
     const rpm=count?m.idle+(m.limit*.74-m.idle)*load:c.rpm||Math.max(m.idle,m.limit*speed*3.6/predicted);
     const rev=rpm/m.limit,cut=c.shiftTime>0;
     const f=rpm/120*(1+.003*Math.sin(ac.currentTime*37));
     set(body.osc.frequency,f,.014);
     set(intake.osc.frequency,f*m.cyl*colours[id][2],.018);
     if(bank){
       set(bank.osc.frequency,f*(.498+.004*Math.sin(19*ac.currentTime)),.021);
       set(bank.volume.gain,.47+.28*load);
       if(prevLoad>.52&&load<.12&&rev>.52&&!cut){
         for(let j=0;j<3;j++)beep(105+43*j,.048+j*.016,j*.057,.075/(1+j),'sawtooth',bus);
       }
       prevLoad=load;
     }
     set(intake.volume.gain,.075+.12*load);
     if(whine){
       set(whine.osc.frequency,(m.turbo?630:260)+rev*(m.turbo?2550:1420),.07);
       set(whine.volume.gain,rev*load*(m.turbo?.055:.022));
     }
     set(filter.frequency,330+rev*(m.turbo?3400:5400)+load*1350);
     set(stereo.pan,clamp(pan,-1,1));
     set(level.gain,strength*(cut?.045:.18+.16*load+.09*rev),.012);
     if(extra&&last!==c.gear&&c.gear){
       const down=c.gear<last;last=c.gear;
       beep(down?f*m.cyl*1.24:89,down?.12:.066,0,.07,'triangle',bus);
     }
   };
 }
 const driver=voice(buses.engine,true),pass=Array.from({length:3},()=>voice(buses.opponents,false));
 // Both drivers keep their own harmonic and gear state, even far apart.
 let second;
 return function update(live,p,others,count,inTunnel,tier,p2=null){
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
       crack.linearRampToValueAtTime(3.8,t+.006);
       crack.exponentialRampToValueAtTime(.001,t+.62);
     }
   }
   set(air,live?.22*Math.min(1,p.spd/95)**2+(rain?.065:0):0);
   set(rainHiss,rain?.045+.04*(p.water||0)*Math.min(1,p.spd/45):0);
   set(thunder,storm?weather.storm.rumble*6:0,.018);
   set(rubber,live&&p.skid?.65:0);
   set(ground,live&&(!p.onTrack||p.onCurb)?Math.min(.6,p.spd/70):0);
   const near=live?others.filter(c=>c!==p&&c!==p2&&c.spec&&!c.dnf&&!c.disconnected)
    .map(c=>({c,d:Math.hypot(c.x-p.x,c.z-p.z)})).filter(v=>v.d<75).sort((a,b)=>a.d-b.d):[];
   pass.forEach((v,i)=>{
     const item=near[i];
     if(!item||i>tier)return v(null);
     const {c,d}=item;
     v(c,((c.z-p.z)*Math.cos(p.a)-(c.x-p.x)*Math.sin(p.a))/(d+1),.8/(1+d*.12),count);
   });
 };
}
function beep(f,d,t0=0,v=.14,type='sine',dest=master){
 if(!AC)return;
 const o=AC.createOscillator(),g=AC.createGain(),t=AC.currentTime+t0;
 o.type=type;o.frequency.value=f;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);
 o.connect(g);g.connect(dest);o.start(t);o.stop(t+d);
}
function thud(v){beep(95,.18,0,Math.min(.35,v),'triangle');beep(55,.25,0,Math.min(.3,v))}
function setMute(m){
 muted=m;if(master)master.gain.setTargetAtTime(m?0:.8,AC.currentTime,.02);
 $('soundToggle').textContent=m?'Sound off':'Sound on';$('soundToggle').classList.toggle('on',!m);
 $('soundToggle').setAttribute('aria-pressed',!m);
 try{localStorage.setItem('apexMute',m?'1':'0')}catch{}
}
function updateAudio(){
 if(!AC||!mix)return;
 mix(driving(),pl,onlineRaceMode?onlineRemoteCars:cars,S==='count',weather.covered(pl),Graphics.level(),splitRace?pl2:null);
}
