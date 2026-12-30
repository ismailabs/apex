'use strict';
// Offline coordinate search in the real 120 Hz controller. Two laps include
// launch, the timing-line seam and a flying lap. Only clean runs qualify.
const drive=require('./grid-sim'),maps=require('../maps'),physics=require('../dynamics');
const codec=require('../net-codec'),circuits=require('../circuits');
const tracks=process.argv.slice(2);
for(const def of maps.LIST){
  if(tracks.length&&!tracks.includes(def.id))continue;
  const track=maps.buildTrackData(def),seen=new Set();
  let best,score=Infinity;
  function trial(setup){
    const key=JSON.stringify(setup);
    if(seen.has(key))return;
    seen.add(key);
    const r=drive(codec,circuits,physics,track,def,4,{...setup,solo:true},2);
    if(r.contacts||r.resets||r.off||!Number.isFinite(r.times[0]))return;
    const cost=r.times[0]+r.lap[0];
    if(cost<score){best=setup;score=cost}
  }
  for(const accel of [30,34,37,39,41,43,45,47,49,51])
    trial({accel,braking:43,apex:.9,steer:1.15,look:1});
  for(let pass=0;pass<2;pass++){
    for(const [key,values] of Object.entries({
      look:[.72,.82,.92,1,1.08,1.18,1.28,1.38,1.48],steer:[1,1.14,1.28,1.42,1.56,1.7,1.84],
      braking:[32,36,40,42,44,46,48],apex:[.65,.8,.9,1,1.08,1.2,1.32,1.44],
      accel:[-3,-1,0,1,2,3,4,5,6].map(x=>best.accel+x)
    })){
      const start=best;
      for(const v of values)trial({...start,[key]:v});
    }
  }
  const result=drive(codec,circuits,physics,track,def,4,{...best,solo:true},2);
  console.log(def.id,JSON.stringify(best),result.lap[0],seen.size);
}
