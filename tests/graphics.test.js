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
assert.equal(g.level(),4,'manual quality survives slow frames');
Object.assign(ctx,{
  scene:{fog:{}},weather:{settings:{}},
  camera:{updateProjectionMatrix(){}},camera2:{updateProjectionMatrix(){}},
  sun:{shadow:{mapSize:{setScalar(n){this.size=n}}}},THREE:{PCFSoftShadowMap:2}
});
ctx.renderer.shadowMap={};
g.apply();
assert.equal(g.stats.pressure,3);
assert.deepEqual([g.pixelRatio(),ctx.camera.far,ctx.sun.shadow.mapSize.size],[1.6,4800,2048]);
feed(200,16.67);
assert.equal(g.stats.pressure,3,'hold the reduced budget through brief headroom');
feed(2100,16.67);
g.apply();
assert.equal(g.stats.pressure,0);
assert.deepEqual([g.pixelRatio(),ctx.camera.far,ctx.sun.shadow.mapSize.size],[2,4800,4096]);
feed(45,850);
g.apply();
assert.equal(g.stats.pressure,3,'very slow visible frames still trigger adaptation');
assert.equal(g.stats.p95,850,'long stalls are reported without clamping');
g.begin();
g.apply();
assert.deepEqual([g.stats.pressure,g.pixelRatio(),ctx.sun.shadow.mapSize.size],[0,2,4096]);
g.prefs.quality='Epic';
assert.equal(g.level(),3);
g.apply();
assert.deepEqual([g.pixelRatio(),ctx.camera2.far,ctx.sun.shadow.mapSize.size],[1.6,3700,2048]);
ctx.weather={wet:true,settings:{near:36,far:390}};
g.apply();
assert.deepEqual([ctx.camera.far,ctx.camera2.far,ctx.scene.fog.far],[430,430,390]);
ctx.weather={settings:{}};
g.apply();
assert.equal(ctx.camera.far,3700);
assert.equal('master' in g.prefs,false);
assert.equal(boot().prefs.quality,'Ultra');
persisted='{"quality":"invalid","map":false,"timing":false,"mapView":"bogus"}';
const legacy=boot();
assert.equal(legacy.prefs.mapView,'circuit');
assert(!('map' in legacy.prefs||'timing' in legacy.prefs));
legacy.prefs.mapView='follow';legacy.save('mapView');
assert.equal(boot().prefs.mapView,'follow');
assert.equal(boot().prefs.quality,'Auto');
console.log('Adaptive graphics and persistence passed');
