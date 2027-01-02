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
const recovery=boot();
for(let i=0;i<140;i++)recovery.sample(50,35);
assert.equal(recovery.stats.target,30);
for(let i=0;i<100;i++)recovery.sample(1000/30,11);
assert.equal(recovery.stats.target,30,'one fast sample does not release the cap');
for(let i=0;i<120;i++)recovery.sample(1000/30,11);
assert.equal(recovery.stats.target,60,'two steady samples with headroom permit an earlier 60 Hz probe');
assert.equal(recovery.level(),0,'refresh recovery keeps the current detail tier');
ctx.navigator.deviceMemory=4;
ctx.world={};
const city=boot();
city.sample(900);
for(let i=0;i<36;i++)city.sample(i%2?16.7:33.4);
assert.ok(city.stats.fps<28&&city.stats.worst===900);
assert.equal(city.stats.target,60,'give the streamed city a full window after the cold draw');
for(let i=0;i<150;i++)city.sample(33.4);
assert.equal(city.stats.target,30,'sustained city overload still caps');
const overloaded=boot();
overloaded.sample(900);
for(let i=0;i<20;i++)overloaded.sample(50);
assert.equal(overloaded.stats.target,30,'a slow median still requires immediate fallback');
delete ctx.world;
const cold=boot();
const hitch=boot(),initialRatio=hitch.pixelRatio();
hitch.sample(480);
for(let i=0;i<56;i++)hitch.sample(1000/60);
assert.equal(hitch.stats.worst,480);
assert.equal(hitch.stats.p75,16.7);
assert.equal(hitch.pixelRatio(),initialRatio,'a single stall must not force a drawing buffer reallocation');
for(let i=0;i<43;i++)cold.sample(33.34);
assert.equal(cold.stats.target,60,'check the first resolution adjustment before locking the grid to 30');
for(let i=0;i<150;i++)cold.sample(33.34);
assert.equal(cold.stats.target,30,'sustained overload still enables the fallback');
ctx.splitRace=true;
const splitAuto=boot(),base=splitAuto.pixelRatio();
for(let i=0;i<700&&splitAuto.level()===0;i++)splitAuto.sample(1000/60,10);
assert.equal(splitAuto.level(),1);
assert(splitAuto.pixelRatio()>base&&splitAuto.pixelRatio()<=base*1.2,'stage the first split resolution increase');
for(let i=0;i<600;i++)splitAuto.sample(1000/60,10);
assert.equal(splitAuto.pixelRatio(),1,'steady headroom restores full Medium resolution');
for(let i=0;i<155;i++)splitAuto.sample(1000/30,27);
assert.equal(splitAuto.level(),0);
assert.equal(splitAuto.pixelRatio(),base,'one demotion must not compound two resolution reductions');
splitAuto.prefs.quality='Medium';splitAuto.save('quality');
assert.equal(splitAuto.pixelRatio(),1,'manual choices always get their requested resolution');
// Two separated drivers must see the union of both sets of track sectors.
// Include reversed triangle winding in a wall and a non-indexed road.
ctx.THREE.BufferAttribute=class{
  constructor(array){this.array=array;this.updateRange={};this.version=0}
  setUsage(){}
  set needsUpdate(value){if(value)this.version++}
};
ctx.scene.fog.far=200;
const strips=boot();
function strip(indexed,limit){
  const stride=indexed?64:96;
  const src=[];
  if(indexed)for(let i=0;i<16*stride;i+=4)src.push(i,i+2,i+1,i,i+3,i+2);
  const geo={attributes:{position:{count:16*stride,getX:i=>Math.floor(i/stride)*1000,getZ:()=>0}},
    index:indexed?{array:new Uint16Array(src)}:null,
    setIndex(ib){this.index=ib},setDrawRange(start,count){this.count=count}};
  strips.surface(geo,limit);
  return {geo,expected:indexed?src:Array.from({length:16*stride},(_,i)=>i)};
}
const pair=[strip(true),strip(false)];
function sectors(a,b,expected){
  const car=i=>({x:i*1000,z:0,a:0});
  strips.cull(car(a),b==null?null:car(b));
  for(const {geo,expected:src} of pair){
    assert.deepEqual(Array.from(geo.index.array.slice(0,geo.count)),expected.flatMap(i=>src.slice(96*i,96*i+96)));
  }
}
sectors(0,15,[0,15]);
const versions=pair.map(p=>p.geo.index.version);
strips.cull({x:34,z:0,a:.5},{x:15000,z:0,a:1});
assert.deepEqual(pair.map(p=>p.geo.index.version),versions,'unchanged strips must not upload again');
sectors(7,3,[3,7]);
sectors(19,null,[]);
sectors(3,null,[3]);
sectors(15,0,[0,15]);
ctx.scene.fog.far=1800;
const crowd=strip(false,550).geo;
strips.cull({x:0,z:0,a:0},{x:2000,z:0,a:0});
assert.equal(crowd.count,192,'retain spectators near both drivers');
assert.equal(crowd.index.array[96],192);
assert(pair.every(p=>p.geo.count>crowd.count),'road remains visible beyond the crowd budget');
console.log('Adaptive graphics and persistence passed');
