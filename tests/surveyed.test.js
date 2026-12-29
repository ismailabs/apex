'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {LIST,buildTrackData} = require('../maps');
const {timing,rankLap,rankIndex} = require('../circuits');

for(const [id,target] of Object.entries({nurburgring24h:25378,suzuka:5807,singapore:4940,shanghai:5451,bahrain:5412,cota:5513,interlagos:4309})){
  const def=LIST.find(m=>m.id===id);
  const t=buildTrackData(def),{N,P,Y}=t;
  test(id+' standings at the timing plane',()=>{
    const c={idx:0,laps:1,gate:63,lineSide:-.1};
    assert.equal(rankIndex(c,N),N-1);
    assert.equal(rankLap(c,N),1);
    Object.assign(c,{laps:2,gate:0,lineSide:.1});
    assert.equal(rankIndex(c,N),0);
    assert.equal(rankLap(c,N),2);
    Object.assign(c,{lineSide:-.1,idx:N-1});
    assert.equal(rankLap(c,N),1);
    assert.equal(c.laps,2);
  });
  test(id+' sampled road and rails',()=>{
    let horizontal=0,spatial=0;
    for(let i=0;i<N;i++){
      const j=(i+1)%N,dx=P[j][0]-P[i][0],dz=P[j][1]-P[i][1];
      horizontal+=Math.hypot(dx,dz);
      spatial+=Math.hypot(dx,dz,Y[j]-Y[i]);
      assert(Math.abs(t.slope[i])<.2);
      assert(t.width[i]>=3.5&&Math.abs(t.LINE[i])+2.79<t.width[i]);
      for(const side of [-1,1]){
        const rail=side<0?t.left:t.right;
        assert(rail[i]>t.width[i]+1);
        const a=t.at(i,side*rail[i]),b=t.at(j,side*rail[j]);
        assert((b[0]-a[0])*dx+(b[1]-a[1])*dz>0,'rail reverses at '+i);
      }
    }
    console.log(id,{horizontal,spatial});
    assert.equal(horizontal,t.LEN);
    assert(Math.abs(horizontal-target)<=target*.0025);
    if(def.turns){
      const [count,relief,directions]={
        shanghai:[16,7.4,'RRLLRRLRLLLRRRRL'],
        bahrain:[15,16.9,'RLRRLRLRLLLRRRR'],
        cota:[20,30.9,'LRLRLRLRLLLLRRLRRRLL'],
        interlagos:[15,43,'LRLLLRRRLRLLLLL']
      }[id];
      assert(Math.abs(horizontal-target)<1e-6);
      assert(Math.abs(Math.max(...Y)-Math.min(...Y)-relief)<1e-6);
      assert.equal(def.turns,count);
      const turns=Object.values(def.landmarks);
      assert.equal(turns.length,count);
      assert.equal(turns.map(d=>t.CURV[t.station(d)]>0?'R':'L').join(''),directions);
      assert(turns.every((d,k)=>d>(turns[k-1]||0)&&d<target));
      const svg=require('node:fs').readFileSync(require.resolve('../assets/'+id+'.svg'),'utf8');
      assert(svg.includes(require('../maps').outlinePath(def,210,130,9)));
    }
    if(id==='singapore'){
      assert(Math.abs(horizontal-4940)<1e-6);
      assert.equal(Object.keys(def.landmarks).length,19);
      assert.equal(def.sky.nightMode,true);
      assert(Math.abs(Math.max(...Y)-Math.min(...Y)-5.3)<.01);
      assert(t.CURV[t.station(def.landmarks.T1)]<0);
      assert(t.CURV[t.station(def.landmarks.T14)]>0);
    }
    if(id==='nurburgring24h'){
      assert(Math.max(...Y)-Math.min(...Y)>285);
      assert(t.bank[t.station(def.landmarks.Karussell)]>.14);
      assert(t.station(def.landmarks['GP return'])>N*.98);
    }
  });
  test(id+' ordered passage, reverse, reset and shortcut attempts',()=>{
    const car={idx:N-2,gate:0,maxLaps:0};
    function visit(i,forward=true){
      const prev=car.idx;
      car.idx=i;
      if(timing(car,prev,N,i>N/2?i-N:i,forward))car.maxLaps++;
    }
    visit(N-1);visit(0);
    assert.equal(car.maxLaps,1);
    visit(N-1,false);visit(0);
    assert.equal(car.maxLaps,1);
    for(let i=1;i<=t.station(4260);i++)visit(i);
    if(id==='nurburgring24h'){
      visit(t.station(24997));
      for(let i=car.idx+1;i<N;i++)visit(i);
    }
    visit(N-1);visit(0);assert.equal(car.maxLaps,1);
    for(let i=1;i<N;i++)visit(i);
    assert.equal(car.gate,63);
    car.lineSide=null;visit(0);
    assert.equal(car.maxLaps,1);
    visit(N-1,false);visit(0,false);
    assert.equal(car.maxLaps,1);
    visit(N-1,false);visit(0);
    assert.equal(car.maxLaps,2);
  });
}

test('Suzuka has one crossover, on separate drivable levels',()=>{
  const {sameDeck}=require('../circuits');
  const t=buildTrackData(LIST.find(m=>m.id==='suzuka'));
  const {P,N,Y}=t;
  const cross=([x,z],[a,b])=>x*b-z*a;
  const sub=([x,z],[a,b])=>[x-a,z-b];
  let crossings=0;
  for(let i=0;i<N;i++)for(let j=i+2;j<N;j++){
    if(i===0&&j===N-1)continue;
    const a=P[i],b=P[j],u=sub(P[(i+1)%N],a),v=sub(P[(j+1)%N],b);
    const det=cross(u,v);
    if(!det)continue;
    const p=cross(sub(b,a),v)/det,q=cross(sub(b,a),u)/det;
    if(p<0||p>=1||q<0||q>=1)continue;
    crossings++;
    assert(Math.abs(i*t.SEG-2550)<10&&Math.abs(j*t.SEG-4930)<10);
    const clearance=t.yAt(j,q)-t.yAt(i,p);
    console.log('Deck separation',clearance);
    assert(clearance>=5);
    assert(!sameDeck(i,j,N)&&!sameDeck(j,i,N));
    assert(sameDeck(i,i+1,N)&&sameDeck(0,N-1,N));
    for(let k=-3;k<=3;k++)assert(Y[j+k]-Y[i+k]>5);
  }
  assert.equal(crossings,1);
});
