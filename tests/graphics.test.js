'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../graphics'),'utf8');
let persisted='';
const ctx=vm.createContext({
  localStorage:{getItem:()=>persisted,setItem:(_,v)=>{persisted=v}},
  renderer:{info:{memory:{},render:{}}},
  navigator:{hardwareConcurrency:8,deviceMemory:8},
  document:{hidden:false,getElementById:()=>null},
  devicePixelRatio:2,splitRace:false,S:'race',W:1366
});
function boot(){return vm.runInContext('(()=>{'+source+';return Graphics})()',ctx)}
const g=boot();
const feed=(n,ms)=>{for(let i=0;i<n;i++)g.sample(ms)};
assert.equal(g.level(),2);
feed(35,41);
assert.equal(g.level(),0,'slow first race sample should select Low');
const pixel=g.pixelRatio();
feed(135,40);
assert.equal(g.stats.target,30);
assert(g.pixelRatio()<pixel,'sustained slow frames should lower render resolution');
feed(540,16.67);
assert.equal(g.level(),0,'avoid raising quality on brief headroom');
feed(3200,16.67);
assert.equal(g.stats.target,60);
assert(g.level()>0,'restore detail after sustained headroom');
g.prefs.quality='Ultra';g.save('quality');feed(2000,54);
assert.equal(g.level(),3,'manual quality survives slow frames');
assert.equal(boot().prefs.quality,'Ultra');
persisted='{"quality":"invalid"}';
assert.equal(boot().prefs.quality,'Auto');
console.log('Adaptive graphics and persistence passed');
