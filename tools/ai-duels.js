// Put the previous pace reference on pole with full power. The challenger
// starts in the second grid slot and must make a real pass to win.
'use strict';
const drive=require('./grid-sim'),maps=require('../maps'),physics=require('../dynamics');
const codec=require('../net-codec'),circuits=require('../circuits');
const reference={raceLine:false,throttle:1,goal:1,pw:1,skill:1.18,bm:1.64,apex:1,wob:0,
 lane:0,react:1.5,mistake:0,steer:1.19,look:1.07,gap:5.5};
for(const def of maps.LIST){
 const track=maps.buildTrackData(def);
 const results=[];
 for(let tier=2;tier<=4;tier++){
  const {times,contacts,resets,defences}=drive(codec,circuits,physics,track,def,tier,null,2,null,reference);
  if(resets||!times.every(Number.isFinite))throw Error('Incomplete duel on '+def.id);
  if(times[1]>=times[0])throw Error('Lost duel on '+def.id+' at tier '+tier);
  if(tier===4&&contacts)throw Error('Contact on '+def.id);
  results.push({tier,margin:+(times[0]-times[1]).toFixed(2),contacts,defences});
 }
 console.log(def.id,JSON.stringify(results));
}
