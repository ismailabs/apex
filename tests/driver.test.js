'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {create,merge,paintable}=require('../driver');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function store(){
  const m=new Map();
  return {getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
}
const base=()=>({profile:{name:'Driver',icon:8,colour:1},paints:{},laps:{}});

test('Only approved models and slots accept the ten finishes',()=>{
  const d=create(store());
  assert.equal(paintable.size,18);
  for(const id of ['terzo','bolide','huayra','evija','neverar','owl','fulminea'])assert(paintable.has(id));
  for(const id of paintable)for(let n=0;n<10;n++){
    assert(d.setPaint(0,id,n));assert(d.setPaint(1,id,9-n));
    assert.equal(d.paint(0,id),n);assert.equal(d.paint(1,id),9-n);
  }
  for(const id of ['gt3rs','m4gt3','mp44','w11','rb20','w16'])assert(!d.setPaint(0,id,1));
  for(const n of [-1,10,2.5,undefined,'4'])assert(!d.setPaint(1,'svj',n));
  assert(!d.setPaint(2,'svj',4));
});

test('Original restores one car and carries a pending reset through reload and login',async()=>{
  const storage=store(),guest=create(storage);
  guest.setPaint(0,'solus',7);
  guest.setPaint(1,'solus',4);
  assert(guest.setPaint(0,'solus',null));
  const d=create(storage);
  assert.equal(d.paint(0,'solus'),null);
  let patch;
  d.connect(async(_,args)=>{patch=args.p_patch.paints['0:solus'];return {...base(),paints:{'1:solus':4}}});
  d.session({id:'a'});await tick();
  assert.equal(patch,null);
  assert.equal(d.paint(0,'solus'),null);assert.equal(d.paint(1,'solus'),4);
  assert(!d.setPaint(0,'m4gt3',null));
});

test('Guest import is persistent, takes the faster time and never migrates to another user',async()=>{
  const storage=store(),guest=create(storage);
  assert(guest.lap('spa','svj',124000));
  assert(guest.lap('spa','chiron',130000));
  assert.equal(guest.data.laps.spa.ms,124000);
  assert(!guest.setProfile('Driver',1,1));
  guest.setPaint(0,'svj',0);
  const d=create(storage);
  let cloud={...base(),paints:{'1:svj':4},laps:{spa:{ms:118000,car:'w16'}}};
  d.connect(async(_,args)=>cloud=merge(cloud,args.p_patch));
  d.session({id:'a'});await tick();
  assert.equal(d.data.laps.spa.ms,118000);
  assert.deepEqual(d.data.paints,{'0:svj':0,'1:svj':4});
  d.session(null);cloud=base();d.session({id:'b'});await tick();
  assert.deepEqual(d.data,base());
  for(const profile of [['\u200b',0,0],['   ',0,0],['x',20,2],['x',0,10],['x'.repeat(25),0,0]])assert(!d.setProfile(...profile));
  assert(d.setProfile('  Apex  ',19,9));await tick();
  assert.equal(cloud.profile.name,'Apex');
});

test('Concurrent laps during a save are retained and stale account responses are ignored',async()=>{
  const storage=store(),d=create(storage),calls=[];
  d.connect((_,args)=>new Promise(resolve=>calls.push({args,resolve})));
  d.session({id:'a'});d.lap('spa','499p',124000);await tick();
  d.lap('spa','w16',116000);d.setPaint(0,'svj',4);
  calls[0].resolve(merge(base(),calls[0].args.p_patch));await tick();
  assert.equal(calls[1].args.p_patch.laps.spa.ms,116000);
  d.session({id:'b'});await tick();
  calls[1].resolve(merge(base(),calls[1].args.p_patch));await tick();
  assert.deepEqual(d.data.laps,{});
  calls[2].resolve(base());await tick();
  const reload=create(storage);reload.session({id:'a'});
  assert.equal(reload.data.laps.spa.ms,116000);
});

test('Failed sync keeps pending changes until the same account retries',async()=>{
  const storage=store(),d=create(storage);
  d.setPaint(0,'laferrari',4);
  d.connect(async()=>{throw Error('offline')});d.session({id:'a'});await tick();
  assert.equal(d.status,'offline');
  d.session(null);
  const other=create(storage);
  assert.deepEqual(other.data.paints,{});
  other.connect(async(_,args)=>merge(base(),args.p_patch));
  other.session({id:'a'});await tick();
  assert.equal(other.paint(0,'laferrari'),4);assert.equal(other.status,'saved');
});

test('Guest and offline laps retain distinct lap times through reload and mid-save finishes',async()=>{
  const storage=store(),guest=create(storage);
  for(const ms of [33442,33600,35200])assert(guest.lap('classic','laferrari',ms));
  assert(!guest.lap('classic','laferrari',33600));
  const d=create(storage),calls=[];
  d.connect((_,args)=>new Promise(resolve=>calls.push({patch:args.p_patch,resolve})));
  d.session({id:'a'});await tick();
  assert.deepEqual(calls[0].patch.runs.classic.map(l=>l.ms),[33442,33600,35200]);
  d.lap('classic','w16',34000);
  const saved=merge(base(),calls[0].patch);
  calls[0].resolve(saved);await tick();
  assert.deepEqual(calls[1].patch.runs.classic,[{car:'w16',ms:34000}]);
  calls[1].resolve(saved);await tick();
  assert.equal(d.data.laps.classic.ms,33442);
  assert.equal(d.status,'saved');
  const reload=create(storage);
  reload.connect(async(_,args)=>{assert(!args.p_patch.runs?.classic);return saved});
  reload.session({id:'a'});await tick();
  assert.equal(reload.status,'saved');
});

test('A rejected name restores the registered profile without blocking other saves',async()=>{
  const d=create(store());
  d.connect(async(_,args)=>({...merge(base(),{laps:args.p_patch.laps}),nameTaken:!!args.p_patch.profile}));
  d.session({id:'a'});await tick();
  d.setProfile('Ismail Studio',1,1);d.lap('classic','laferrari',33600);await tick();
  assert.equal(d.nameTaken,'Ismail Studio');assert.equal(d.profile.name,'Driver');
  assert.equal(d.data.laps.classic.ms,33600);assert.equal(d.status,'saved');
});

test('A pre-upgrade guest record survives a faster lap before sign-in',async()=>{
  const storage=store(),previous={laps:{classic:{car:'laferrari',ms:33600}},paints:{}};
  storage.setItem('apexDriver1.guest',JSON.stringify({data:previous,pending:previous}));
  const d=create(storage);
  d.lap('classic','laferrari',33442);
  let runs;
  d.connect(async(_,args)=>{runs=structuredClone(args.p_patch.runs);return merge(base(),args.p_patch)});
  d.session({id:'a'});await tick();
  assert.deepEqual(runs.classic.map(lap=>lap.ms),[33442,33600]);
});

test('Offline lap history spans sync batches and retains one personal best',async()=>{
  const d=create(store()),sizes=[];
  for(let i=0;i<1000;i++)d.lap('classic','w16',33000+i);
  let saved=base();
  d.connect(async(_, {p_patch})=>{
    sizes.push(p_patch.runs.classic.length);
    return saved=merge(saved,p_patch);
  });
  d.session({id:'a'});await tick();
  assert.deepEqual(sizes,[500,500]);
  assert.equal(d.data.laps.classic.ms,33000);
});
