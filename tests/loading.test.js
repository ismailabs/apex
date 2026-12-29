'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(require.resolve('../index.html'),'utf8');
const start=html.indexOf('const Loading='),code=html.slice(start,html.indexOf('</script>',start));

// Run the real loader against a deterministic animation clock. A simulated
// result becomes available only after the loader has yielded to the browser.
async function launch({online=false,webgl2=true,delay=2,lost=false,replaced=false}={}){
 let now=0,lastPoll=0,created=0,polls=0,released=0,flushed=0,submitted=false;
 const nodes={},sync={};
 const gl={
  SYNC_GPU_COMMANDS_COMPLETE:1,TIMEOUT_EXPIRED:2,
  isContextLost:()=>lost&&polls>0,
  fenceSync(type,flags){
   assert(submitted);assert.equal(type,1);assert.equal(flags,0);
   created++;lastPoll=now;return sync;
  },
  flush(){flushed++},
  clientWaitSync(handle,flags,timeout){
   assert.equal(handle,sync);assert.equal(flags,0);assert.equal(timeout,0);
   assert(now>lastPoll);lastPoll=now;
   assert.equal(nodes.loading.hidden,false);
   if(++polls>100)throw Error('unbounded GPU wait');
   return polls<=delay?this.TIMEOUT_EXPIRED:0;
  },
  deleteSync(handle){assert.equal(handle,sync);released++}
 };
 const env={
  S:'count',onlineRaceMode:online,last:0,lastDraw:0,nextDraw:0,
  document:{getElementById:id=>nodes[id]??={}},window:{addEventListener(){}},
  performance:{now:()=>now},requestAnimationFrame(fn){
   now+=20;
   if(replaced&&polls===1)env.renderer.info={};
   fn(now);
  },
  renderer:{info:{reset(){}},capabilities:{isWebGL2:webgl2},getContext:()=>gl},
  primeCockpitViews(){},render(){submitted=true}
 };
 const loading=vm.runInNewContext(code+'\nLoading',env);
 const result=await loading.run('Test',[],()=>42);
 assert.equal(result,42);assert(submitted);assert(!loading.active);
 assert.equal(nodes.loadProgress.value,100);
 for(const stamp of [env.last,env.lastDraw,env.nextDraw])assert.equal(stamp,now);
 return {created,flushed,polls,released};
}

test('local countdown starts after the GPU signals without blocking an animation frame',async()=>{
 assert.deepEqual(await launch(),{created:1,flushed:1,polls:3,released:1});
});
test('an unresponsive fence cannot leave the loading screen open indefinitely',async()=>{
 const result=await launch({delay:Infinity});
 assert.equal(result.polls,75);assert.equal(result.released,1);
});
test('online starts and WebGL 1 do not depend on GPU fences',async()=>{
 for(const settings of [{online:true},{webgl2:false}]){
  assert.deepEqual(await launch(settings),{created:0,flushed:0,polls:0,released:0});
 }
});
test('a lost or restored context never receives an obsolete sync handle',async()=>{
 for(const settings of [{lost:true},{replaced:true}]){
  assert.deepEqual(await launch(settings),{created:1,flushed:1,polls:1,released:0});
 }
});

function gridLoader(){
 const calls=[],shadowMap={enabled:false,type:7};
 const root=name=>({traverse(visit){
  visit({name});
  for(const id of [1,2])visit({name:name+id,material:{}});
 }});
 const env={
  THREE:{Scene:class{children=[]},PCFShadowMap:7,PCFSoftShadowMap:8},
  Graphics:{prefs:{quality:'Auto'},level:()=>0},weather:{wet:true},
  mapGroup:root('track'),scene:{fog:{}},camera:{},hemiLight:{},ambLight:{},sun:{},
  disposeList:[],primeAutoShadows(){},
  renderer:{info:{},shadowMap,getContext:()=>({isContextLost:()=>false}),compile(scene){
   calls.push([scene.children.at(-1).name,shadowMap.enabled]);
  }}
 };
 const gridJobs=vm.runInNewContext(html.slice(html.indexOf('const warmedCars='),html.indexOf('// Ask for motion access first:'))+'\n gridJobs',env);
 const pool=[{group:root('car')}];
 function* tasks(){
  const jobs=[];
  gridJobs(jobs,[{pool,i:0},{pool,i:0}]);
  for(const job of jobs){
   const steps=job();
   if(steps)yield* steps;
  }
 }
 return {tasks,calls,env};
}

test('shadow variants yield with restored settings and refresh on track or GL replacement',()=>{
 const {tasks,calls,env}=gridLoader();
 for(const progress of tasks()){
  assert(progress>0&&progress<=1);
  assert.deepEqual(env.renderer.shadowMap,{enabled:false,type:7});
 }
 const expected=['track','car'].flatMap(name=>[true,false].flatMap(on=>[[name+'1',on],[name+'2',on]]));
 assert.deepEqual(calls,expected);
 calls.length=0;
 assert.deepEqual([...tasks()],[]);
 env.disposeList=[];
 assert.equal([...tasks()].length,4);
 assert.deepEqual(calls,expected.slice(0,4));
 calls.length=0;env.renderer.info={};
 assert.equal([...tasks()].length,8);
 assert.deepEqual(calls,expected);
});

test('an interrupted shader job never marks incomplete variants ready',()=>{
 const {tasks,env}=gridLoader(),{compile}=env.renderer;
 env.renderer.compile=()=>{throw Error('compile failed')};
 assert.throws(()=>tasks().next(),/compile failed/);
 assert.deepEqual(env.renderer.shadowMap,{enabled:false,type:7});
 env.renderer.compile=compile;
 const partial=tasks();
 assert(!partial.next().done);
 env.renderer.info={};
 partial.return();
 assert.equal([...tasks()].length,8);
});
