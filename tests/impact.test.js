'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
const ctx=vm.createContext({document:{addEventListener(){}}});
vm.runInContext(fs.readFileSync(require.resolve('../sound.js'),'utf8'),ctx);

// A fixed slice of white noise makes the transient and release checks repeatable.
let seed=7;
const noise=Float32Array.from({length:96000},()=>{
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return seed/2147483648-1;
});
const clip={getChannelData:()=>noise};
function mixer(){
  const param=()=>({
    get value(){return this.v??0},
    set value(n){assert(Number.isFinite(n),'Web Audio requires a finite AudioParam');this.v=n},
    setTargetAtTime(n){this.value=n},cancelScheduledValues(){}
  });
  const node=()=>({connect(dest){this.to=dest},disconnect(){}});
  const voices=[];
  const ac={
    currentTime:0,
    createBuffer(_,n,rate){
      const data=new Float32Array(n);
      return {getChannelData:()=>data,duration:n/rate};
    },
    createGain:()=>({...node(),gain:param()}),
    createStereoPanner:()=>({...node(),pan:param()}),
    createBiquadFilter:()=>({...node(),frequency:param(),Q:param()}),
    createBufferSource:()=>({...node(),playbackRate:param(),start(){voices.push(this)},stop(t=0){this.end=t}})
  };
  return {ac,voices,audio:ctx.createContactAudio(ac,{},clip)};
}
const car={gear:1,st:0,playerIdx:0,spd:12,spec:{gears:[80,150,210,260,310]}};

test('Every gearbox, including the single-speed Terzo, can hit and scrape walls and cars',()=>{
  const {profiles}=require('../dynamics');
  const {audio,ac,voices}=mixer();
  for(const spec of Object.values(profiles))for(const gear of new Set([1,spec.gears.length])){
    for(const distance of [0,8]){
      const c={...car,spec,gear,playerIdx:distance?-1:1};
      for(const kind of ['wall','car']){
        const count=voices.length;
        audio.play(c,kind,14,26,.6,true,false,distance);
        assert.equal(voices.length,count+2,spec.id);
        const [hit,rub]=voices.slice(-2);
        assert(hit.playbackRate.value>0&&rub.playbackRate.value>0&&rub.to.frequency.value>0,spec.id);
        ac.currentTime+=.5;
      }
    }
  }
});

test('Traffic contacts fall off with distance',()=>{
  const sample=d=>{
    const {audio,voices}=mixer();
    audio.play(car,'wall',17,0,.2,false,false,d);
    let v=voices[0];while(v&&!v.gain)v=v.to;
    return v.gain.value;
  };
  assert(sample(0)>sample(4)&&sample(4)>3*sample(32));
});

test('Wall and car contacts have separate, bounded responses at all three strengths',()=>{
  const {voices,ac,audio}=mixer();
  for(const normal of [2,13,37]){
    for(const material of ['wall','car'])audio.play(car,material,normal,0,0,false,false);
    const [a,b]=voices.slice(-2).map(v=>v.buffer.getChannelData(0));
    assert.notDeepEqual(a,b);
    for(const data of [a,b]){
      assert.equal(Math.abs(data[0]),0);
      assert.equal(Math.abs(data.at(-1)),0);
      const peak=data.reduce((v,x)=>Math.max(v,Math.abs(x)),0);
      assert(peak>.9&&peak<1);
    }
    ac.currentTime+=.5;
  }
  assert.equal(voices.length,6);
  assert(voices[0].buffer.duration<voices[2].buffer.duration&&voices[2].buffer.duration<voices[4].buffer.duration);
});

test('Repeated slides renew one scrape, while independent drivers and stronger hits remain audible',()=>{
  const {voices,ac,audio}=mixer();
  const slide=(c,n)=>audio.play(c,'wall',n,27,.8,true,false);
  slide(car,2);
  const rasp=voices[1],rate=rasp.playbackRate.value,until=rasp.end;
  assert(rasp.loop);
  ac.currentTime=.04;
  slide({...car,gear:4,st:.8},2);
  assert.equal(voices.length,2);
  assert(rasp.end>until&&rasp.playbackRate.value>rate);
  slide(car,31);
  assert.equal(voices.length,3);
  slide({...car,playerIdx:1},2);
  assert.equal(voices.length,5);
  audio.clear();
  assert(voices.every(v=>v.end===0));
});
