'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const fx=require('../circuit-fx'),maps=require('../maps');
const repeated=(s,n,slow=false,split=false)=>{
  for(let i=0;i<n;i++)s.sample(slow?{fps:22,p75:42,p95:58}:{fps:60,p75:16.7,p95:16.9},!slow,split,2400);
};
test('default blend is bounded at speed, Off is absolute and refresh independent',()=>{
  const kmh=[0,60,150,200,250,300,310,420];
  for(const k of kmh){
    assert.equal(fx.blur(k,0),0);
    assert(Math.abs(fx.blur(k,100)*.7-fx.blur(k))<1e-12);
    for(const hz of [30,60,120,165]){
      const metres=k/3.6/hz;
      assert(Math.abs(fx.blur(metres*hz*3.6)-fx.blur(k))<1e-10);
    }
  }
  const curve=kmh.map(k=>fx.blur(k));
  assert.equal(curve[0],0);assert(curve[1]<.08);assert(curve[4]>.6);
  assert.deepEqual(curve,[...curve].sort((a,b)=>a-b));assert.equal(curve.at(-1),.7);
});
test('bounded promotion, costly ray pass waits, short hitches do not cause oscillation',()=>{
  const s=fx.create({rays:'On'},0);
  assert.equal(s.rayReady,false);repeated(s,1);assert(s.rayReady);
  repeated(s,1,true);assert.equal(s.pressure,0);assert(!s.rayReady);
  for(let i=0;i<50;i++)repeated(s,1,i%2===1);
  assert.equal(s.level(),0);assert.equal(s.pressure,0);
  repeated(s,25);assert.equal(s.level(),1);
  s.reset(0,true);repeated(s,25,false,true);assert.equal(s.level(),0);
});
test('a timer alone cannot force full refresh while frames remain slow',()=>{
  const s=fx.create();
  repeated(s,40,true);
  assert.equal(s.cap(),30);
  for(let i=0;i<12;i++)s.sample({fps:30,p75:33.3,p95:33.6},false,false,2400);
  assert.equal(s.cap(),30);
  repeated(s,2);assert.equal(s.cap(),30);
  repeated(s,1,true);assert.equal(s.cap(),30);
  repeated(s,3);assert.equal(s.cap(),0);
});
test('automatic changes precede temporary protection, fallback and gradual recovery',()=>{
  const s=fx.create({reflection:'High',shadow:'Off',blur:0,scale:'125%',ao:'On'},2);
  const saved=JSON.stringify(s.prefs);
  for(let p=1;p<=4;p++){
    repeated(s,2,true);assert.equal(s.pressure,p);assert.equal(s.tier('shadow'),-1);
    assert.equal(s.tier('reflection'),Math.min(2,4-p));assert.equal(s.cap(),0);
    if(p<=2)assert.equal(s.ratio(1,false),1.25);
  }
  assert(!s.enabled('ao'));repeated(s,2,true);assert.equal(s.cap(),30);
  assert.equal(JSON.stringify(s.prefs),saved);s.prefs.monitor=true;
  repeated(s,10);assert.equal(s.cap(),0);assert.equal(s.pressure,4);
  repeated(s,50);assert.equal(s.pressure,0);assert.equal(s.tier('reflection'),2);
  assert.equal(s.prefs.blur,0);assert(s.prefs.monitor);assert(s.enabled('ao'));
});
test('settings load safely with legacy and inaccessible storage, preserve route preferences',()=>{
  const code=fs.readFileSync(require.resolve('../circuit-fx'),'utf8')+'\nCircuitFX';
  const db=new Map([['apexSettings2','{"quality":"High","fps":true}']]);
  const ctx={localStorage:{getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)},Graphics:{stats:{}}};
  const s=vm.runInNewContext(code,ctx);
  assert.equal(s.prefs.mode,'Adaptive');assert.equal(s.prefs.monitor,true);
  s.set('reflection','High');s.set('blur',0);s.set('rays','On');s.set('blur',110);
  s.begin(true,false);repeated(s,8,true);s.set('fov','Off');s.begin(false,false);
  assert.equal(ctx.Graphics.stats.protection,0);assert.equal(s.active,false);
  const copy=vm.runInNewContext(code,{localStorage:ctx.localStorage});
  assert.equal(copy.prefs.reflection,'High');assert.equal(copy.prefs.blur,0);assert.equal(copy.prefs.fov,'Off');
  copy.set('reset');assert.equal(copy.prefs.mode,'Adaptive');assert.equal(copy.prefs.blur,70);
  assert.equal(db.get('apexSettings2'),'{"quality":"High","fps":true}');
  const blocked=vm.runInNewContext(code,{get localStorage(){throw Error('blocked')}});
  blocked.set('mode','Cinematic');assert.equal(blocked.cap(),30);
  assert.equal(fx.create({mode:'bogus',blur:Infinity,shadow:null}).prefs.shadow,'Auto');
});
test('display pacing, manual detail and resolution choices',()=>{
  const s=fx.create({mode:'Performance'},2);
  assert.equal(s.level(),0);assert.equal(s.cap(),0);s.prefs.limit='60';assert.equal(s.cap(),60);
  s.prefs.mode='Cinematic';assert.equal(s.cap(),30);assert.equal(s.level(),3);
  s.prefs.quality='Ultra';assert.equal(s.level(),4);
  s.prefs.dynamic='Off';s.prefs.scale='100%';repeated(s,8,true);assert.equal(s.ratio(2,false),1);
});
test('offline light data has two varying occlusion samples at every circuit station',()=>{
  const data=vm.runInNewContext(fs.readFileSync(require.resolve('../assets/circuit-light'),'utf8')+'\nCircuitLight');
  assert.deepEqual(Object.keys(data),maps.LIST.map(m=>m.id));
  for(const m of maps.LIST){
    const t=maps.buildTrackData(m),b=Buffer.from(data[m.id],'base64');
    assert.equal(b.length,2*t.N,m.id);assert(Math.max(...b)>Math.min(...b),m.id);
  }
});
