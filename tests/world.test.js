'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const W=require('../world-road'),td=W.build();
const {P,Y,T,arc,station,START,FINISH,END}=td;
test('open 200 km, matching elevations and continuous road cross sections',()=>{
 let length=0;
 for(let i=START+1;i<=FINISH;i++){
  const j=i-1,dx=P[i][0]-P[j][0],dz=P[i][1]-P[j][1];
  length+=Math.hypot(dx,dz,Y[i]-Y[j]);
  for(const sign of [-1,1]){
   const a=td.at(i,sign*td.left[i]),b=td.at(j,sign*td.left[j]);
   assert.ok((a[0]-b[0])*dx+(a[1]-b[1])*dz>12,'fold at '+arc[i]);
  }
  assert.ok(Math.abs(td.slope[i])<.30&&Math.abs(td.slope[i]-td.slope[j])<.015);
  assert.ok(Math.abs(td.CURV[i])<1/25&&Math.abs(td.bank[i])<=.075);
 }
 assert.ok(Math.abs(length-200000)<.001);
 for(const {start,height} of W.regions)assert.ok(Math.abs(Y[station(start)]-height)<1e-6);
 assert.equal(Y[START],0);assert.equal(Y[FINISH],8000);assert.equal(td.next(0,-1),0);assert.equal(td.next(END,1),END);
});
test('no overlapping roads except the raised viaduct and branch mouths',()=>{
 const cells=new Map();
 for(let i=0;i<td.N;i++){
  const [x,z]=P[i],a=Math.floor(x/32),b=Math.floor(z/32);
  for(let u=a-1;u<=a+1;u++)for(let v=b-1;v<=b+1;v++)
   for(const j of cells.get(u*10000+v)||[]){
    if(i-j<12||td.branch[i]&&Math.abs(arc[i]-arc[j])<80&&td.junction[i]&&td.junction[j])continue;
    if(Math.hypot(x-P[j][0],z-P[j][1])<td.left[i]+td.right[j]+2)
     assert.ok(Y[i]-Y[j]>60&&td.deck[i]&&arc[i]>180820&&arc[i]<181400);
   }
  const key=a*10000+b;
  if(!cells.has(key))cells.set(key,[]);
  cells.get(key).push(i);
 }
});
test('connected routes have matched ends, real lengths, legal directions and the straight red span',()=>{
 assert.ok(td.branches.length>=25);
 assert.equal(td.branches.filter(b=>b.link).length,5);
 for(const b of td.branches){
  const {first,last,join,exit}=b;
  assert.notEqual(join,exit);
  for(const [i,j] of [[first,join],[last,exit]]){
   assert.deepEqual(P[i],P[j]);assert.equal(Y[i],Y[j]);
   if(b.type==='street')assert.ok(W.city(arc[j])&&Math.abs(Math.cos(T[i]-T[j]))<.01);
   else assert.ok(Math.cos(T[i]-T[j])>.99);
   assert.equal(td.ends.get(j),i)
  }
  let length=0;
  for(let i=first+1;i<=last;i++){
   length+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1],Y[i]-Y[i-1]);
   assert.ok(td.distance[i]>td.distance[i-1]&&Math.abs(td.slope[i])<.33);
   assert.ok(Math.abs(td.slope[i]-td.slope[i-1])<.015)
  }
  assert.ok(Math.abs(length-b.length)<.001);
  assert.ok(Number.isFinite(td.guide(b.mid).metres));
  assert.ok(Number.isFinite(td.guide(b.mid,td.beach).metres));
  if(b.type==='oneway')assert.ok(td.lanes(b.mid).every(d=>d===1));
  else assert.deepEqual(td.lanes(b.mid),[-1,1])
 }
 assert.ok(Math.abs(td.guide(START).metres-200000)<.001);
 assert.equal(td.guide(FINISH).metres,0);
 assert.equal(td.lanes(station(7570)).length,4);
 for(let i=START+113;i<=FINISH;i++){
  if(arc[i]>=3770&&arc[i]<=15400||arc[i]>=127300&&arc[i]<=138500)continue;
  let turn=0;
  for(let j=i-112;j<=i;j++)turn+=Math.abs(td.CURV[j])*4;
  assert.ok(turn>5*Math.PI/180,'straight ending at '+arc[i])
 }
});
test('race physics drives from the beach grid to the summit at 120 Hz',()=>{
 const r=require('../tools/grid-sim')(require('../net-codec'),require('../circuits'),require('../dynamics'),td,W.definition,3,{solo:true},1);
 assert.ok(r.times[0]>200000/90&&r.times[0]<5000);
 assert.equal(r.contacts,0);assert.equal(r.resets,0);assert.equal(r.report[0][2],0);assert.ok(r.report[0][7]>12);
});

test('recovery considers incoming cars, both decks and fractional finish progress',()=>{
 for(const m of [0,168800,179800,181160,193020,199999.9]){
  const idx=station(m),f=td.recover({idx,metres:m},[]);
  assert.equal(f,T[START+Math.floor(m/4)]);
  const c={idx,metres:m},o={idx:idx-10,x:P[idx-10][0],z:P[idx-10][1],vx:65*Math.cos(T[idx]),vz:65*Math.sin(T[idx])};
  td.recover(c,[o]);assert.ok(arc[c.idx]<=m);
  assert.ok(Math.abs(Y[idx]-Y[c.idx])<12);
  if(m===0)assert.ok(c.idx<o.idx);
 }
 const a=station(179800),b=station(181160),c={idx:b,metres:181160};
 td.recover(c,[{idx:a,x:P[a][0],z:P[a][1],vx:0,vz:0}]);assert.equal(c.idx,b)
});
test('independent one-metre measurement and wheel contact at every crest',()=>{
 const fs=require('node:fs'),html=fs.readFileSync(require.resolve('../index.html'),'utf8');
 const body=html.slice(html.indexOf('let P,N,LEN'),html.indexOf('function setTrack('));
 const height=new Function('td','activeMap',`const lerp=(a,b,t)=>a+(b-a)*t,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 ${body} applyTrack(td);return roadHeight`)(td,W.definition);
 let total=0,prev=[...P[START],Y[START]],maxError=0;
 for(let i=START;i<FINISH;i++){
  const j=i+1;
  for(let k=1;k<=4;k++){
   const q=P[i].map((x,u)=>x+(P[j][u]-x)*k/4);q.push(Y[i]+(Y[j]-Y[i])*k/4);
   total+=Math.hypot(...q.map((v,u)=>v-prev[u]));prev=q
  }
  for(const l of [-1.1,0,1.1]){
   const [x,z]=td.at(i,l);
   maxError=Math.max(maxError,Math.abs(height(x,z,i)-Y[i]-td.bank[i]*l-.02))
  }
 }
 assert.ok(Math.abs(total-200000)<.001);assert.ok(maxError<.001)
});
test('all cars launch on steepest grade, downhill braking and snow progression',()=>{
 const fs=require('node:fs'),html=fs.readFileSync(require.resolve('../index.html'),'utf8');
 const part=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
 const run=new Function('td','activeMap','spec','idx','start','grip','dir',`
 const lerp=(a,b,t)=>a+(b-a)*t,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),damp=(k,dt)=>1-Math.exp(-k*dt);
 ${part('let P,N,LEN','function setTrack(')}
 ${part('const SLOPE_G=','function contactVelocity(')}
 applyTrack(td);
 const a=T[idx]+dir,x=P[idx][0],z=P[idx][1];
 const c={idx,spec,x,z,a,vx:Math.cos(a)*start,vz:Math.sin(a)*start,vf:start,vl:0,spd:start,st:0,onTrack:true,pw:1,handling:{traction:grip,braking:grip,grip}};
 for(let n=0;n<120*4;n++){
  phys(c,1/120,{th:start?0:1,br:start?1:0,st:0,hb:false});
  const q=roadPoint(c.x,c.z,c.idx);c.idx=q.i;
  if(start&&c.vf<1)break
 }
 return {speed:c.vf,distance:Math.hypot(c.x-x,c.z-z)}
 `);
 const max=td.slope.reduce((p,v)=>Math.max(v,p),0),i=td.slope.indexOf(max);
 let distances;
 for(const spec of Object.values(require('../dynamics').profiles)){
  const go=(start,grip,dir=0)=>run(td,W.definition,spec,i,start,grip,dir);
  assert.ok(go(0,.68).speed>27);
  distances=[1,.86,.68].map(grip=>go(40,grip,Math.PI));
  assert.ok(distances.every(q=>q.speed<1));
  assert.ok(distances[0].distance<distances[1].distance&&distances[1].distance<distances[2].distance)
 }
 console.log('Grade',max,'downhill metres from 40 m/s',distances.map(q=>q.distance.toFixed(2)))
});

test('water stays below pavement on every deck and shoreline',()=>{
 for(let i=0;i<td.N;i++)assert.ok(td.terrain.water(i)<Y[i]-2,'at '+arc[i]);
});
const Sim=require('../world-sim'),D=require('../dynamics');
function driver(m,l=0,v=0,slot=0){
 const idx=station(m),[x,z]=td.at(idx,l),a=T[idx];
 return {slot,idx,x,z,a,spd:v,vf:v,vl:0,vx:v*Math.cos(a),vz:v*Math.sin(a),spec:D.profiles.laferrari,
  isP:!slot,onTrack:true,st:0,pw:1,metres:m,lat:l,groundY:Y[idx]}
}
function make(c,state={},opts={}){return Sim.create(td,W,D,[c],state,{traffic:false,...opts})}

test('surface grip, rail contact, player feedback and automatic recovery',()=>{
 for(const m of [400,32400,80000,96000,167700,184260]){
  const c=driver(m,td.width[station(m)]+1.4),sim=make(c);
  sim.track(c);sim.surface(c);assert.ok(!c.onTrack&&!c.recovering);
  assert.ok(c.handling.grip<1&&Number.isFinite(c.groundY));
  assert.equal(c.surf,td.terrain.material(c.idx))
 }
 for(const m of [5200,16500,52000,181160,184900,197000]){
  let sparks=0;
  const i=station(m),n=td.NR[i],c=driver(m,-td.width[i],42),sim=make(c,{},{rail:()=>sparks++});
  c.vx-=10*n[0];c.vz-=10*n[1];sim.track(c);
  assert.ok(c.onTrack&&!c.recovering&&sparks===1);
  assert.ok(c.vx*n[0]+c.vz*n[1]>0&&!c.damage&&!c.fire);
  c.airborne=true;c.groundY=Y[i]+3;c.airTime=0;c.airDistance=0;c.airPitch=c.airRoll=c.pitchSpeed=c.rollSpeed=0;
  [c.x,c.z]=td.at(i,-td.width[i]-1);sim.track(c);assert.ok(!c.onTrack&&sparks===1)
 }
 for(const [m,l] of [[320,-75],[4540,-24],[197000,-60]]){
  for(const slot of [0,1]){
   const c=driver(m,l,0,slot),s=make(c);
   s.track(c);assert.ok(c.recovering>0,'recovery '+m);
   for(let j=0;j<50;j++)s.track(c);
   assert.equal(c.recoveries,1);assert.ok(c.onTrack&&!c.done&&!c.fire&&!c.damage);
   assert.ok(c.metres<=m)
  }
 }
 for(let i=0;i<td.N;i++)for(const s of [-1,1]){
  if(td.terrain.rail(i,s))assert.ok(td.deck[i]||td.terrain.cliff(i,s));
  if([0,5,11].includes(td.district[i])&&!td.deck[i]&&!td.terrain.cliff(i,s))assert.equal(td.terrain.rail(i,s),false)
 }
});
test('target-only impulses and dents, mass response, spin, launch, fire and deck isolation',()=>{
 function crash(speed,dy=0,reverse=false,kind){
  const a=driver(250),b=driver(250,0,0,1);
  if(kind){b.kind=kind;b.spec=D.street[kind]}
  Object.assign(a,{x:0,z:0,a:0,vx:speed,vz:0});
  Object.assign(b,{x:(a.spec.length+b.spec.length)*.5-.1,z:.4,a:Math.PI,vx:-speed,vz:0,groundY:a.groundY+dy});
  const hit=reverse?Sim.collide(b,a):Sim.collide(a,b);
  assert.equal(a.vx,speed);assert.equal(a.x,0);assert.ok(!a.dents&&!a.damage&&!a.fire&&!a.wreck);
  return {a,b,hit}
 }
 assert.equal(crash(48,10).hit,false);
 for(const reverse of [true,false])for(const kind of [undefined,'sedan']){
  const {b}=crash(12,0,reverse,kind);
  if(!kind){
   Sim.damage(b,90,1,0,0,0);Sim.burn(b);
   const hard=crash(50,0,reverse).b;
   for(const rival of [b,hard])assert.ok(!rival.dents&&!rival.damage&&!rival.wreck&&!rival.fire&&!rival.spin&&!rival.kick&&!rival.hitTime);
   continue
  }
  assert.ok(b.dents.length===1&&b.damage>0&&!b.fire&&b.spin);
  const hard=crash(50,0,reverse,kind).b;
  assert.ok(hard.fire>0&&hard.kick>3&&hard.vx>0&&hard.dents[0].depth>b.dents[0].depth)
 }
 assert.ok(crash(22,0,false,'coach').b.vx<crash(22,0,false,'sedan').b.vx);
});
test('spatial props stop the car, clear overhead flight and yield only for breakable furniture',()=>{
 const ground=td.terrain;
 for(const type of ['tower','house','spire','pylon','rock','crag','redwood','lamp','sign','market','parasol']){
  const m=({tower:8512,house:94800,spire:8496,pylon:4540,rock:50800,crag:173000,redwood:81200,lamp:8540,sign:arc[td.branches[0].join-45],market:94800,parasol:160})[type];
  let p;
  for(let i=station(m)-50;i<=station(m)+80&&!p;i+=4)
   for(let l=-170;l<170&&!p;l+=12)p=ground.obstacles(...td.at(i,l))?.find(p=>p.type===type);
  assert.ok(p,type);
  const c=driver(m),s=make(c);
  c.a=p.a;c.vx=p.cos*32;c.vz=p.sin*32;
  const d=p.l+c.spec.length/2-.18;
  c.x=p.x-p.cos*d;c.z=p.z-p.sin*d;
  c.groundY=p.top+1;s.property(c);assert.ok(Math.abs(c.vx*p.cos+c.vz*p.sin-32)<.01,type);
  c.groundY=p.y+.02;s.property(c);
  if(p.breakable)assert.ok(s.broken[p.id],type);
  else assert.ok(c.vx*p.cos+c.vz*p.sin<0,type);
  assert.ok(!c.damage&&!c.fire)
 }
});
test('no endpoint posts, breakable junction gantries and aligned viaduct columns',()=>{
 const post=td.branches[0].join-45;
 const c=driver(arc[post]),terrain=td.terrain;
 for(const i of [START,FINISH]){
  assert.equal(terrain.signs(i),null);
  for(const dir of [-1,1]){
   const p=td.at(i,dir*(td.width[i]+1.7));
   assert.ok(!terrain.obstacles(...p)?.some(o=>o.i===i&&o.type==='sign'))
  }
 }
 assert.equal(terrain.signs(post),'over');
 let hits=0;
 const s=make(c,{},{breakProp:()=>hits++});
 for(const dir of [-1,1]){
  const i=post,l=dir*(td.width[i]+1.7);
  [c.x,c.z]=td.at(i,l);c.groundY=terrain.ground(c.x,c.z);
  s.property(c);assert.equal(hits,1)
 }
 assert.ok(s.broken['gantry'+post]);
 let count=0;
 for(let i=0;i<td.END;i++){
  if(td.deck[i]<=1||i%15)continue;
  const base=terrain.pierBase(i),p=terrain.obstacles(...td.P[i])?.find(o=>o.type==='support'&&o.i===i);
  assert.equal(!!p,base!==null);
  if(p){count++;assert.ok(Math.abs(p.y-base+1)<.001&&p.top<Y[i]-1)}
 }
 assert.ok(count>10)
});
test('full street fleet, signal phases, braking and decisive rival passes',()=>{
 const c=driver(6500),sim=make(c,{},{traffic:true});
 assert.ok(sim.traffic.length>275);
 for(const m of [500,6200,11500,90000,170000]){
  for(const dir of [-1,1])assert.ok(sim.traffic.some(o=>td.district[o.idx]===td.district[station(m)]&&o.travel===dir))
 }
 for(const [t,color] of [[0,'green'],[16,'amber'],[18,'red'],[28,'red'],[30,'green']])assert.equal(Sim.signal(t),color);
 for(let j=0;j<30;j++)assert.ok(Sim.signal(j)!=='green'||Sim.signal(j,true)==='red');
 const solo=driver(8340),town=make(solo,{tick:20*120}),sedan=town.spawn('sedan',322,station(8376),1,13);
 town.traffic.push(sedan);let input;
 town.begin((o,dt,u)=>input=u);assert.ok(sedan.stopping&&input.br>0);
 for(let j=0;j<1230;j++)town.begin((o,dt,u)=>input=u);
 assert.ok(!sedan.stopping);
 const racer=driver(33400,4.52,36,1),s=make(racer);
 s.traffic.push(s.spawn('van',333,station(33433),1,12,4.52));
 s.begin(()=>{});s.surface(racer);s.drive(racer);assert.ok(racer.avoid&&racer.signal)
});
test('a rival passes a slower van without stopping or touching it',()=>{
 const fs=require('node:fs'),html=fs.readFileSync(require.resolve('../index.html'),'utf8');
 const part=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
 const step=new Function('td','activeMap',`
  const lerp=(a,b,t)=>a+(b-a)*t,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),damp=(k,dt)=>1-Math.exp(-k*dt);
  ${part('let P,N,LEN','function setTrack(')}
  ${part('const SLOPE_G=','function contactVelocity(')}
  applyTrack(td);return phys
 `)(td,W.definition);
 const c=driver(33400,4.52,36,1),s=make(c),van=s.spawn('van',334,station(33440),1,15);
 s.traffic.push(van);let min=c.spd,signalled=false;
 for(let n=0;n<120*6;n++){
  s.begin(step);s.surface(c);step(c,1/120,s.drive(c));s.track(c);s.finish([]);
  min=Math.min(min,c.spd);signalled||=!!c.signal
 }
 assert.ok(signalled&&min>6&&c.metres>van.metres+10&&!c.damage&&!van.damage&&!c.recoveries,
  JSON.stringify([signalled,min,c.metres,van.metres,c.damage,van.damage,c.recoveries]))
});
test('inland right-angle grid, no sea, consistent lane widths and traffic density',()=>{
 assert.deepEqual(W.regions.slice(0,3).map(r=>r.name),['Sunrise Coast','Golden Strait Bridge','Dubai Downtown']);
 assert.equal(td.terrain.step,4);
 for(const m of [40,800,1440,20500,67000,101120,164020,175000,194000])
  assert.ok(td.width[station(m)]>=3.75&&td.width[station(m)]<=4.75);
 for(const m of [4320,8950,13400,32400,117100])
  assert.ok(td.width[station(m)]>=5.5&&td.width[station(m)]<=6.5);
 for(let i=0;i<td.N;i++)if(W.city(arc[i])){
  assert.equal(Y[i],W.paris(arc[i])?35:26);assert.equal(td.bank[i],0);
  assert.ok(td.terrain.water(i)<-100&&!td.terrain.shore(i,-1));
  if(Math.abs(td.CURV[i])<1e-7)assert.ok(Math.abs(Math.sin(T[i]*2))<1e-6)
 }
 assert.deepEqual(W.crossings.map(m=>td.nodes.get(station(m)).length),[3,4,3,3,3,3,4,3,3,3,3,3]);
 const s=make(driver(0),{},{traffic:true}),cars=s.traffic;
 assert.deepEqual(new Set(cars.map(c=>c.kind)),new Set(['sedan','coupe','van','suv','pickup','truck','lorry','coach']));
 assert.ok(D.street.lorry.length>15&&D.street.lorry.mass>10000);
 assert.ok(cars.filter(c=>W.city(c.metres)).length>=90&&cars.filter(c=>c.metres>186000).length<5)
});
test('shallow water slows the approach and splashes before deep water recovery',()=>{
 let splashes=0;
 const c=driver(320,0,26),s=make(c,{},{splash:()=>splashes++});
 const sea=td.terrain.water(c.idx);
 let depth=0;
 for(let l=8;l<80;l+=.2){
  const p=td.at(c.idx,-l);depth=sea-td.terrain.ground(...p);
  if(depth>.08){[c.x,c.z]=p;break}
 }
 s.track(c);
 assert.ok(depth<.65&&splashes===1&&c.spd<26&&!c.recovering);
 [c.x,c.z]=td.at(c.idx,-78);s.track(c);
 assert.ok(c.recovering>0&&!c.fire&&!c.dents)
});
test('terminal speed changes with grade and a crest produces a ballistic landing',()=>{
 const html=require('node:fs').readFileSync(require.resolve('../index.html'),'utf8');
 const physics=html.slice(html.indexOf('const SLOPE_G='),html.indexOf('function contactVelocity('));
 const integrate=new Function('c','grade',`
  const world=true,slopeAt=()=>grade,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),damp=(k,dt)=>1-Math.exp(-k*dt);
  ${physics}
  for(let i=0;i<2400;i++)phys(c,1/120,{th:1,st:0,br:0,hb:false});
  return c.spd`);
 const speeds=[.18,0,-.18].map(g=>integrate(driver(0),g));
 console.log('Terminal m/s uphill, level and downhill',speeds.map(n=>n.toFixed(2)));
 assert.ok(speeds[1]-speeds[0]>3&&speeds[2]-speeds[1]>3);
 const c=driver(158900,0,79),lands=[],s=make(c,{},{land:(o,v)=>lands.push(v)});
 let high=0,flight=0;
 for(let i=0;i<580;i++){
  s.surface(c);c.x+=c.vx/120;c.z+=c.vz/120;s.track(c);
  if(c.airborne){
   assert.ok([c.airPitch,c.airRoll,c.vy].every(Number.isFinite));flight++;
   high=Math.max(high,c.lift)
  }
  if(lands.length)break
 }
 console.log('Crest',high,flight,lands,c.longestJump);assert.ok(high>1&&flight>40&&lands[0]>1&&c.suspension>0&&c.longestJump>20)
});
test('weather sequence, wind shelter and physical avalanche bodies',()=>{
 for(let t=0;t<14400;t+=223){
  for(const m of [0,240,2300,4996,5400,11800,81000,94400])assert.equal(Sim.climate(W,m,t).rain,0);
  assert.ok(Sim.climate(W,0,t).hour<6.4&&Sim.climate(W,200000,t).hour<6.5)
 }
 assert.ok(Sim.climate(W,42000,100).hour>13);
 assert.ok(Sim.climate(W,161200,0).hour>19);
 assert.ok(Sim.climate(W,108800,10).rain>.4);
 assert.ok(Sim.climate(W,187210,10).mist>.9);
 for(const [a,b] of W.tunnels)assert.equal(Sim.climate(W,(a+b)/2,10).wind,0);
 const wind=Array.from({length:300},(_,i)=>Sim.climate(W,4800,i).wind);
 assert.ok(Math.min(...wind)<-5&&Math.max(...wind)>9);
 const c=driver(184540,0,50),s=make(c);
 s.surface(c);assert.ok(c.crosswind!==0&&c.localGrip.snow>0&&c.handling.grip<1);
 for(let i=0;i<540;i++)s.begin(()=>{});
 assert.equal(s.time,4.5);assert.ok(s.hazards.some(o=>o.kind==='boulder'&&o.spd>0));
 assert.ok(s.forecast(c,{}).powder>0);assert.equal(s.events[1],1/120)
});
test('a burnt target recovers once and a continuous off-road crossing counts',()=>{
 const player=driver(1992,10,20),sim=make(player);
 sim.track(player);
 for(let i=station(1992)+1;i<=station(2152);i++){
  [player.x,player.z]=td.at(i,10);sim.track(player)
 }
 assert.equal(player.gates,1);
 assert.ok(!player.onTrack);
 const target=sim.spawn('sedan',774,station(2212),1,0);
 sim.traffic.push(target);
 Object.assign(target,{wreck:true,damage:1,fire:1,wreckTime:11.99});
 for(let i=0;i<150;i++){sim.begin(()=>{});sim.finish([])}
 assert.equal(target.recoveries,1);
 assert.ok(target.onTrack&&!target.wreck&&!target.fire&&!target.recovering);
 const rival=driver(2580,2,0,3),r=make(rival);
 Sim.damage(rival,80,1,0,0,0);
 for(let i=0;i<150;i++){r.begin(()=>{});r.surface(rival);r.track(rival);r.finish([])}
 assert.ok(!rival.recoveries);
 assert.ok(!rival.wreck&&rival.onTrack&&!rival.fire)
});
test('no progress from skipping gates or going over finish in reverse',()=>{
 const c=driver(199999),s=make(c),order=[];
 [c.x,c.z]=P[FINISH+1];c.vx=45;s.track(c);s.finish(order);assert.equal(order.length,0);
 c.gates=99;c.metres=199999;c.vx=-30;s.track(c);s.finish(order);assert.equal(order.length,0)
});
test('all directed forward paths are independently calibrated including crossover choices',()=>{
 const memo=new Map();
 function routes(i){
  if(i===END)return {min:0,max:0,count:1};
  if(memo.has(i))return memo.get(i);
  let min=Infinity,max=-Infinity,count=0;
  for(const turn of td.nodes.get(i))if(turn.dir>0){
   let length=0;
   for(let j=turn.start;j<turn.end;j++){
    length+=Math.hypot(P[j+1][0]-P[j][0],P[j+1][1]-P[j][1],Y[j+1]-Y[j])
   }
   const next=routes(turn.to);
   count+=next.count;min=Math.min(min,length+next.min);max=Math.max(max,length+next.max)
  }
  const result={min,max,count};memo.set(i,result);return result
 }
 const {min,max,count}=routes(0);console.log('forward paths',count,min-800,max-800);
 assert.ok(count===2**30&&min>200799.999&&max<200800.001);
 for(let i=station(4040);i<=station(6940);i++)assert.ok(Math.abs(P[i][1]-P[station(4040)][1])<.0001&&Y[i]===42)
});


test('the two summit turns tighten continuously while ascending to sunrise',()=>{
 let rotation=0,minimum=1,maximum=0;
 for(let i=station(186000)+1;i<=FINISH;i++){
  const delta=Math.atan2(Math.sin(T[i]-T[i-1]),Math.cos(T[i]-T[i-1]));
  assert.ok(delta>0&&delta<.006&&Y[i]>Y[i-1],'spiral at '+arc[i]);
  rotation+=delta;minimum=Math.min(minimum,delta);maximum=Math.max(maximum,delta);
  if(arc[i]<199740)assert.ok(td.terrain.rail(i,-1)&&!td.terrain.rail(i,1))
 }
 assert.ok(Math.abs(rotation-4*Math.PI)<.006&&maximum>minimum*1.8);
 for(const m of [120,2312,31500,40980,121800,134960])for(const s of [-1,1])assert.ok(!td.terrain.rail(station(m),s));
 for(const m of [64200,65580,67600,141300,176220,177516,182260]){
  const w=td.width[station(m)]*2;assert.ok(w>=7.5&&w<=8.5)
 }
});
test('continuous solar time never reverses in either slow or fast forward drives',()=>{
 for(const t of [0,1,18000,43200]){
  let last=-Infinity;
  for(let m=0;m<=W.LENGTH;m+=20){
   const h=Sim.climate(W,m,t+m/80);
   assert.ok(h.journeyHour>last&&h.hour>=0&&h.hour<24,'solar clock at '+m);last=h.journeyHour;
  }
 }
 const parked=driver(161600),state={skyM:185480,tick:10620*120};
 const at=make(parked,state).forecast(parked,{});
 assert.ok(Sim.climate(W,161600,11220,{},false,state.skyM).journeyHour>at.journeyHour+1/60);
 assert.equal(at.journeyHour,Sim.climate(W,185480,10620).journeyHour);
 assert.ok(Sim.climate(W,32820,32).vortex>.9);
 assert.equal(Sim.climate(W,2200,32).vortex,0)
});
test('remaining distance follows the drive in both directions, with no finish arch',()=>{
 for(const r of W.regions){
  const i=station(r.start);
  assert.ok(Math.abs(td.guide(i).metres-(td.LEN-r.start))<.01,r.name);
  assert.ok(Math.abs(td.guide(i,td.beach).metres-r.start)<.01,r.name)
 }
 const gate=station(199984);
 for(const side of [-1,1])assert.ok(!td.terrain.obstacles(...td.at(gate,side*19))?.some(p=>p.type==='arch'));
});
test('Seine quays and landmark collision bodies',()=>{
 const r=td.terrain.seine;
 assert.equal(td.terrain.water(station(128500),r.x+550,r.z+70),32);
 assert.ok(td.terrain.water(station(128500),r.x+550,r.z+120)<-100);
 for(const name of ['triomphe','eiffel','waterfall']){
  const [m,x,z]=name==='triomphe'?[128720,0,16.8]:name==='eiffel'?[128952,48,219]:[81320,0,34];
  const [u,v]=td.at(station(m),z);
  assert.ok(td.terrain.obstacles(u+x,v)?.some(p=>p.type===name&&!p.breakable),name)
 }
});
