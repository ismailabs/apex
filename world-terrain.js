// Shared physical ground. All coordinates and offsets in metres. Geometry is
// queried independently of the renderer, so an AI can leave the road anywhere.
const WorldTerrain=(()=>{
 'use strict';
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t;
 function create(w,W){
  const {P,Y,bank,width,branch,deck,arc,NR,district,at}=w,{band,smooth}=W;
  const regions=new Map(),step=4,tiles=new Map(),coarse=new Map(),cache=new Map(),objects=new Map();
  const key=(a,b)=>a*100000+b;
  const tile=(x,z)=>key(Math.floor(x/128),Math.floor(z/128));
  function add(map,k,item){if(!map.has(k))map.set(k,[]);map.get(k).push(item)}
  // Sparse road samples for the broad elevation field. Dense samples only
  // participate in the road cut. Ignore elevated decks when shaping land.
  for(let i=0;i<w.N;i++){
   const [x,z]=P[i];
   add(tiles,tile(x,z),i);
   if(!(i%8))add(coarse,key(Math.floor(x/512),Math.floor(z/512)),i)
  }
  function cliff(i,s){
   const m=arc[i];
   if(w.junction[i]||branch[i]&&(i-w.bounds(i).first<12||w.bounds(i).last-i<12))return false;
   return s<0&&(m>21100&&m<27800||m>=46000&&m<73000||m>=138500&&m<158700||m>=169500&&m<199760)
  }
  function material(i){
   const id=district[i];
   return id>=18?'snow':id===0||id===5||id===6?'sand':id===4||id>=15?'gravel':
    id===2||id===9||id===10||id===11?'dirt':'grass'
  }
  const paris=P[w.station(128000)],seine={x:paris[0],z:paris[1],start:92,end:1084,near:37,far:97,y:32};
  function inRiver(x,z){
   const u=x-seine.x,v=z-seine.z;
   return u>=seine.start&&u<=seine.end&&v>=seine.near&&v<=seine.far
  }
  function water(i,x,z){
   if(inRiver(x,z))return seine.y;
   const m=arc[i];
   return W.basin(m)
  }
  function shore(i,s){
   const m=arc[i];
   return s<0&&(m<7320||m>=15600&&m<28000||m>=160960&&m<=163520)
  }
  function anchor(x,z){
   let k=key(x/32,z/32);
   if(cache.has(k))return cache.get(k);
   const a=Math.floor(x/512),b=Math.floor(z/512);
   let best=Infinity,i=0,sum=0,weight=0,valley=0;
   for(let u=a-1;u<=a+1;u++)for(let v=b-1;v<=b+1;v++){
    const list=coarse.get(key(u,v));
    if(!list)continue;
    for(const j of list){
     const d=(P[j][0]-x)**2+(P[j][1]-z)**2;
     if(d<best){best=d;i=j}
     if(d>260000)continue;
     const f=1/(d+3600)**2;
     sum+=Y[j]*f;weight+=f;
     // Blend both faces of a ravine. Using the side of the single nearest
     // sample produced a vertical wall halfway between parallel roads.
     if(district[j]===4||district[j]===6||district[j]===7||district[j]===13){
      const l=(x-P[j][0])*NR[j][0]+(z-P[j][1])*NR[j][1];
      valley+=f*(1-smooth(-92,64,l))
     }
    }
   }
   const base=weight?sum/weight:Y[i],r=Math.sqrt(best),id=district[i],m=arc[i];
   const lat=(x-P[i][0])*NR[i][0]+(z-P[i][1])*NR[i][1],s=Math.sign(lat);
   const noise=Math.sin(x*.017+z*.019)+.56*Math.cos(z*.036-x*.028)+.27*Math.sin(x*.085+z*.04);
   let y=base+(noise*.19+.32)*Math.min(460,r);
   if(W.city(m))y=Y[i]-.13;
   else if(deck[i]&&m<44000)y=-12;
   else if(deck[i])y=Math.min(y,base-120);
   else if((id===4||id===6||id===7||id===13)&&weight){
    const aspect=valley/weight,land=base+Math.min(r,280)*(.23+.124*noise);
    const low=id===4?-12:base-Math.min(187,r*(.74+.12*noise));
    y=mix(land,low,smooth(.09,.84,aspect))
   }
   else if(shore(i,s))y=m<44000?-10:2460;
   else if(id===3)y=mix(base,-6,smooth(38,164,r))+noise*3;
   else if(m>=186000){
    // The inner face of the helix rises into the massif. Preserve the
    // outer drop instead of repeating a thin floating shelf at each turn.
    const inward=Math.max(0,lat);
    y=base+Math.min(320,inward*(1.8+noise*.17))-Math.min(240,Math.max(0,-lat)*(1.07+.12*noise))
   }
   else if(cliff(i,s))y=base-Math.min(215,r*(.8+noise*.14));
   else if(id===2||id===9)y=base+noise*.6;
   else if(id===0||id===5)y=base+Math.abs(1+noise)*r*.12;
   else if(id>=16)y=base+Math.min(r,400)*(.46+.21*noise);
   // Lower the outer apron of each landscape into the foothills. A
   // neighbouring road or pass inside 250 m keeps its own elevation.
   if(!W.city(m)&&m<186000&&r>250)y=mix(y,Math.min(y,base-58),smooth(250,500,r));
   if(!Number.isFinite(y))y=0;
   if(cache.size>=10000){cache.clear();regions.clear()}
   regions.set(k,id);cache.set(k,y);return y
  }
  // Beyond the playable road corridor only the low-frequency elevation
  // field is needed. All bordering tiles still sample the same edge knots.
  function nearRoad(x,z){
   const u=Math.floor(x/128),v=Math.floor(z/128);
   for(let i=u-2;i<=u+3;i++)for(let j=v-2;j<=v+3;j++){
    const block=tiles.get(key(i,j));if(!block)continue;
    for(const idx of block){
     const dx=Math.max(0,Math.abs(P[idx][0]-x-128)-128);
     const dz=Math.max(0,Math.abs(P[idx][1]-z-128)-128);
     if(dx*dx+dz*dz<212*212)return true
    }
   }
   return false
  }
  const heights=new Map();
  function height(x,z){
   const k=key(x/step,z/step);
   if(heights.has(k))return heights.get(k);
   const a=Math.floor(x/128),b=Math.floor(z/128);
   let best=1e9,i=-1,cut=Infinity;
   for(let u=a-1;u<=a+1;u++)for(let v=b-1;v<=b+1;v++){
    const list=tiles.get(key(u,v));
    if(!list)continue;
    for(const j of list){
     const dx=x-P[j][0],dz=z-P[j][1],d=dx*dx+dz*dz;
     if(deck[j]){
      const m=arc[j],dist=Math.sqrt(d),range=W.bridges[deck[j]-1];
      const drop=Math.min(m-range[0],range[1]-m);
      const floor=m<44000?-12:m<92000?297:Y[j]-118;
      if(d<24576)cut=Math.min(cut,mix(Y[j]-.35,floor,smooth(0,48,drop))+Math.max(0,dist-26)*.7);
      continue
     }
     if(d<best){best=d;i=j}
     if(d<(width[j]+12)**2)cut=Math.min(cut,Y[j]+bank[j]*(dx*NR[j][0]+dz*NR[j][1])+w.slope[j]*(dx*NR[j][1]-dz*NR[j][0])-.32)
    }
   }
   const ax=Math.floor(x/32)*32,az=Math.floor(z/32)*32,u=(x-ax)/32,v=(z-az)/32;
   let y=mix(mix(anchor(ax,az),anchor(ax+32,az),u),mix(anchor(ax,az+32),anchor(ax+32,az+32),u),v);
   if(i>=0&&best<128**2){
    const dx=x-P[i][0],dz=z-P[i][1],lat=dx*NR[i][0]+dz*NR[i][1],s=Math.sign(lat);
    const d=Math.max(0,Math.sqrt(best)-width[i]),id=district[i];
    let near=Y[i]+(dx*NR[i][1]-dz*NR[i][0])*w.slope[i]+clamp(lat,-width[i],width[i])*bank[i]-.18;
    const noise=Math.sin(x*.12+z*.1)+Math.sin(z*.18-x*.067)*.44;
    if(arc[i]>=186000){
     const shelf=47*smooth(199860,200020,arc[i])*(1-smooth(200160,200310,arc[i]));
     near+=(s>0?1:-1)*Math.max(0,d-5-shelf)*(1.3+noise*.28)
    }
    else if(cliff(i,s))near-=Math.max(0,d-4)*(2.35+noise*.35);
    else if(shore(i,s))near=mix(near,water(i)-4,smooth(7,id===0?68:46,d));
    else if(id===2||id===12)near=Y[i]-.09;
    else if(id===9)near+=noise*.08;
    else if(id===5||id===0)near+=Math.max(0,d-10)*(.14+noise*.065);
    else near+=Math.max(0,d-10)*(id>=16?1.02+noise*.23:id===6?.7+noise*.35:.19+noise*.12);
    y=mix(near,y,smooth(arc[i]>199940?58:31,112,d))
   }
   y=Math.min(cut,y);
   if(i>=0&&W.city(arc[i])&&best<180**2)y=Y[i]-.06;
   if(inRiver(x,z))y=27;
   if(heights.size>280000)heights.clear();
   heights.set(k,y);return y
  }
  // The renderer uses the same diagonal. No bilinear approximation on slopes.
  function ground(x,z){
   const a=Math.floor(x/step)*step,b=Math.floor(z/step)*step,u=(x-a)/step,v=(z-b)/step;
   const p=height(a,b),q=height(a+step,b+step);
   return u>=v?p*(1-u)+q*v+height(a+step,b)*(u-v):p*(1-v)+q*u+height(a,b+step)*(v-u)
  }
  // Sample the same colour field on both sides of every tile boundary.
  function region(x,z){
   const u=Math.round(x/32)*32,v=Math.round(z/32)*32;
   anchor(u,v);return regions.get(key(u/32,v/32))
  }
  function verge(i,side){
   return deck[i]?0:cliff(i,side)?2:4
  }
  function edge(i,side){
   const p=at(i,side*(width[i]+verge(i,side)));
   return [p[0],ground(...p)-.06,p[1]]
  }
  function support(x,z,i,lat,y,off){
   const side=Math.sign(lat),d=verge(i,side);
   if(off<=0)return y;
   const g=ground(x,z);
   if(!d)return off<=1?y:g;
   if(off>d)return g;
   const e=edge(i,side);
   return Math.max(g,mix(y,e[1],off/d))
  }
  // Rendered posts and deflection use the same interval mask. Leave an
  // opening across the entire paved fork, including the crossover.
  function rail(i,s){
   return !!(deck[i]||!w.junction[i]&&cliff(i,s))
  }
  function outside(x,z,i,lat,y,off){
   if(off<=0)return false;
   return y<water(i,x,z)-.65||off>195||y<Y[i]-25||deck[i]&&off>1||cliff(i,Math.sign(lat))&&off>10
  }
  function clear(x,z,r,y=-Infinity,top=Infinity){
   const a=Math.floor(x/32),b=Math.floor(z/32),n=Math.ceil((r+12)/32);
   for(let u=a-n;u<=a+n;u++)for(let v=b-n;v<=b+n;v++){
    const list=w.cells.get(key(u,v));if(!list)continue;
    for(const i of list)if(y<Y[i]+7&&top>Y[i]-2&&(x-P[i][0])**2+(z-P[i][1])**2<(r+width[i]+1)**2)return false
   }
   return true
  }
  // Stream the contact grid by survey block. A physics-only drive and
  // every graphics preset use identical anchors, even behind the camera.
  const solids=new Map(),loaded=new Set();
  const dimensions={paris:[22.8,13,22.35],linden:[.6,.6,7],planter:[6.2,2.6,.64],lamp:[.29,.29,8],market:[5.2,3.4,3.45],parasol:[.18,.18,2.5],
   house:[14,10,6],tower:[22,18,86],rotunda:[20,20,104],terrace:[22,18,64],villa:[14,10,9.75],spire:[50,48,232],pine:[.047,.047,.96],
   redwood:[.079,.079,1],sakura:[.83,.83,5],palm:[.051,.051,1],
   rock:[2,2,1.3],butte:[29,29,62],ice:[8,8,31],crag:[15,15,27]};
  function insert(p,dims,breakable=false){
   const [l,b,h]=dims.map(v=>v*p.scale);
   const vertical=p.stretch||1;
   const o={...p,breakable,cos:Math.cos(p.a),sin:Math.sin(p.a),l:l/2,b:b/2,top:p.y+h*vertical};
   const r=Math.hypot(l,b)/2+10;
   for(let u=Math.floor((o.x-r)/32);u<=Math.floor((o.x+r)/32);u++)
    for(let v=Math.floor((o.z-r)/32);v<=Math.floor((o.z+r)/32);v++)add(solids,key(u,v),o)
  }
  function obstacles(x,z){
   const a=Math.floor(x/128),b=Math.floor(z/128),k=key(a,b);
   if(!loaded.has(k)){
    loaded.add(k);
    for(let u=a-1;u<=a+1;u++)for(let v=b-1;v<=b+1;v++){
     for(const i of tiles.get(key(u,v))||[]){
      const road=w.bounds(i),first=road?.first||0,idx=first+Math.floor((i-first)/32)*32;
      if(idx<(road?.last??w.END)&&!objects.has(idx))props(idx,Math.min(idx+32,road?.last??w.END))
     }
    }
   }
   return solids.get(w.key(x,z))
  }
  // The bridge, direction signs and monument bases share their dimensions
  // with the corresponding structure builders.
  function fixture(i,offset,dims,type,base=0,breakable=false){
   const [x,z]=at(i,offset);
   const y=type==='sign'&&deck[i]?Y[i]+bank[i]*offset-.7:ground(x,z)+base;
   insert({x,y,z,i,scale:1,a:w.T[i],type,id:type+i+':'+Math.sign(offset)},dims,breakable)
  }
  for(const m of [4540,6440])for(const s of [-1,1])fixture(w.station(m),s*(width[w.station(m)]+2.5),[4,4,180],'pylon',-1);
  fixture(w.station(200072),36,[40,40,70],'observatory',-15);
  const falls=[70736,81320,172380];
  for(const m of falls)fixture(w.station(m),34,[24,15,65],'waterfall',-8);
  const triomphe=w.station(128720),eiffel=w.station(128952);
  for(const side of [-1,1])fixture(triomphe,side*16.8,[19,14,42],'triomphe',-1);
  const [ex,ez]=at(eiffel,171);
  for(const x of [-48,48])for(const z of [-48,48]){
   const lx=ex+x,lz=ez+z;
   insert({x:lx,z:lz,y:ground(lx,lz)-2,i:eiffel,a:0,scale:1,type:'eiffel',id:'iron'+x+','+z},[18,18,17])
  }
  // Quay parapets have the same foundation as the visible coping. Keep
  // the river open at either end so the splash and recovery rules apply.
  for(const side of [seine.near,seine.far]){
   const z=seine.z+side;
   for(let u=seine.start;u<seine.end;u+=32){
    insert({x:seine.x+u+16,y:26,z,i:triomphe,a:0,scale:1,type:'quay',id:'quay'+side+'-'+u},[32,3.82,10.66])
   }
  }
  function sandstoneArch(i){
   if(district[i]!==6||i%116)return;
   const [x,z]=at(i,56);
   if(!clear(x,z,40))return;
   return {x,z,y:ground(x,z)}
  }
  const burj=w.station(8496);
  const [bx,bz]=at(burj,-154);
  // Clearance under an elevated crossing applies to the visible column
  // and its contact volume, including when the lower road streams first.
  function pierBase(i){
   if(deck[i]<=1||i%15!==0||deck[i]!==deck[i+1])return null;
   const y=ground(...P[i]);
   if(y>=Y[i]-1)return null;
   const cell=w.key(...P[i]);
   for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){
    const list=w.cells.get(cell+key(u,v));
    if(list)for(const k of list)if(Math.abs(i-k)>8&&Y[k]<Y[i]&&
      Math.hypot(P[k][0]-P[i][0],P[k][1]-P[i][1])<width[k]+6)return null
   }
   return y
  }
  function tunnelAt(i){
   const b=w.bounds(i),m=arc[i];
   return b?b.type==='alpine'&&m>=183840&&m<185360:W.tunnels.some(([a,b])=>m>=a&&m<b)
  }
  function signs(i){
   if(branch[i]){
    const b=w.bounds(i);
    return i===b.first+32||b.link&&Math.abs(i-b.mid)===45?'over':null
   }
   const m=arc[i],lo=w.ends.get(i-45),hi=i+45<w.END?w.ends.get(i+45):null;
   if(i===w.START||i===w.FINISH)return null;
   if(hi!=null&&hi!==w.bounds(hi).last||
    lo!=null&&lo!==w.bounds(lo).first&&w.bounds(lo).type!=='oneway')return 'over';
   return m>0&&(arc[i-1]<m&&district[i-1]!==district[i]||w.limit(i)&&w.limit(i)!==w.limit(i-1))?'side':null
  }
  function props(first,last){
   if(objects.has(first))return objects.get(first);
   const list=[];
   function place(i,s,off,type,r,h,scale,seed){
    const [x,z]=at(i,s*(width[i]+off));
    if(s>0&&!branch[i]&&falls.some(m=>Math.abs(m-arc[i])<50)&&off<53)return;
    if(type==='pine'||type==='redwood')r=Math.max(r,scale*(type==='pine'?.24:.19));
    if(!clear(x,z,r))return;
    const y=ground(x,z);
    if(y<water(i)+.1||Math.abs(y-Y[i])>8+off*.68)return;
    if(type==='tower'&&x<bx&&x>bx-655&&z<bz+154&&z>bz-29){
     if(z<bz+20+(bx-x)*.38&&z>bz-25+(bx-x)*.22)return;
     type='terrace';scale*=.54
    }
    if(type==='tower')type=['tower','rotunda','terrace'][(i+(s===1?1:0)+Math.floor(i/12))%3];
    if(district[i]===2&&type!=='spire'&&Math.hypot(x-bx,z-bz)<r+39)return;
    const angle=district[i]===2&&['tower','rotunda','terrace'].includes(type)?Math.round(w.T[i]*2/Math.PI)*Math.PI/2:w.T[i];
    const p={id:i*1000+seed,x,y,z,a:angle+(/pine|redwood|rock|sakura|palm/.test(type)?seed*2.51992:0),i,type,r,h,scale,s};
    if(['tower','rotunda','terrace'].includes(type))p.stretch=.87+.13*Math.sin(p.id*4.49);
    list.push(p);
    if(type==='eiffel')return;
    insert(p,dimensions[type],['lamp','market','parasol'].includes(type))
   }
   for(let i=first;i<last;i++){
    const arch=sandstoneArch(i);
    if(arch)for(const s of [-1,1]){
     const a=w.T[i],x=arch.x+31*s*Math.cos(a),z=arch.z+31*s*Math.sin(a);
     const y=Math.min(arch.y-5,ground(x,z)-8);
     insert({x,y,z,i,a,scale:1,type:'sandstone',id:'sandstone'+i+'-'+s},[19,19,arch.y+14-y])
    }
    const sign=signs(i);
    if(sign)for(const s of sign==='over'?[-1,1]:[1]){
     const d=s*(width[i]+(sign==='over'?1.7:5));
     fixture(i,d,[.28,.28,sign==='over'?11:5],'sign',0,true)
    }
    if(i===eiffel)place(i,1,171-width[i],'eiffel',83,276,1,950);
    if(i===burj)place(i,-1,154-width[i],'spire',37,232,1,900);
    const base=pierBase(i);
    if(base!==null)fixture(i,0,[3.6,6,Y[i]-base-.14],'support',-1);
    if(tunnelAt(i)){
     for(const s of [-1,1])if(district[i]===15||s>0||i%3===0){
      const l=s*(width[i]+1.25),[x,z]=at(i,l);
      insert({x,y:Y[i]-1,z,i,scale:1,a:w.T[i],type:'wall',id:'wall'+i+s},[4.1,.24,9.2])
     }
    }
    if(deck[i]||w.junction[i]&&district[i]!==2||branch[i]&&(i-w.bounds(i).first<6||w.bounds(i).last-i<6))continue;
    const id=district[i],m=arc[i];
    if(!branch[i]&&W.tunnels.some(([a,b])=>m>=a-12&&m<=b+12))continue;
    for(const s of [-1,1]){
     if(cliff(i,s)||m>199650)continue;
     let seed=(i*1889+s*173)>>>0,j=s<0?0:500;
     function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
     const drop=(off,type,r,h,scale=1)=>place(i,s,off,type,r,h,scale,++j);
     if(id===12){
      const plaza=Math.abs(m-128720)<46,quay=s>0&&m<129220;
      if(!plaza&&Math.abs(w.CURV[i])<.0001){
       if(!quay&&i%6===0)drop(20,'paris',14,24);
       if(!quay&&i%7===1)drop(51,'paris',17,28,1.13);
       if(i%6===3&&(!quay||m<128210||m>128978))drop(9.4,'linden',5,10,.8+random()*.28);
       if(i%8===0)drop(4.2,'lamp',1.4,9)
      }
     }else if(id===0||id===3||id===1){
      if(random()<.22)drop(9+random()*7,'palm',5,13,7+random()*6);
      if(s>0&&i%17===0)drop(24+random()*7,'villa',11,11,.8+random()*.42);
      if(s>0&&i%5===2)drop(12+random()*4,'palm',4,8,4+random()*5);
      if(id===0&&s<0&&i%8===0)drop(28+random()*7,'parasol',2,4)
     }else if(id===2||id===9){
      if(id===9&&i%9===0)drop(25+random()*6,'house',17,12,.54+random()*.76);
      if(id===2&&Math.abs(w.CURV[i])<.0001){
       if(i%12===0)drop(27+random()*6,'tower',22,130,.72+random()*.73);
       if(i%17===0)drop(76,'tower',27,190,1.1+random()*.85);
       if(i%8===2)drop(10,'palm',4,11,7+random()*4);
       if(i%4===2)drop(10,'planter',4,1)
      }
      if(i%7===0)drop(4,'lamp',1.4,9);
      if(id===9&&i%3===0)drop(7,'sakura',5.4,10,.75+random()*.32);
      if(id===9&&i%14===0)drop(12,'market',4,5)
     }else if(id===7||id===8||id===11||id===13||id===14||id===15||id===17){
      if(id===14&&s<0&&m>160840&&m<163700)continue;
      const density=id===8?1:id===17?5:3;
      if(i%density===0){
       const count=id===8?4:2;
       for(let n=0;n<count;n++){
        const h=(id===8?23:9)+random()*(id===8?26:13);
        drop(9+random()*5+n*13,id===8&&n%2===0?'redwood':'pine',6.5,h,h)
       }
      }
      if(id===14&&s>0&&i%36===0)drop(25,'house',12,10)
     }else if(id===6&&i%10===0)drop(25+random()*13,'butte',20,86,.58+random()*.58);
     else if(id===18&&i%4===0)drop(13+random()*19,'ice',8,42,.5+random()*.7);
     else if(id>=16&&i%4===0&&random()<.55)drop(23+random()*19,'crag',12,40,.45+random()*.65);
     if(id>=4&&id!==9&&id!==12&&random()<.28)drop(4+random()*6,'rock',2,3,.4+random()*1.1);
    }
   }
   objects.set(first,list);return list
  }
  return {ground,height,nearRoad,region,step,material,water,cliff,shore,edge,verge,support,outside,rail,clear,props,objects,obstacles,signs,pierBase,tunnelAt,seine,sandstoneArch,falls,triomphe,eiffel}
 }
 return {create}
})();
if(typeof module!=='undefined')module.exports=WorldTerrain;
