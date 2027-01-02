// Around the World. All stations are metres along the 3D road, measured from the beach.
// Source geometry is original. XZ is horizontal, heading increases to the right.
const WorldRoad=(()=>{
 'use strict';
 const revision=5;
 const LENGTH=200000, SEG=4, START=100, FINISH=START+LENGTH/SEG, END=FINISH+100;
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), mix=(a,b,t)=>a+(b-a)*t;
 function smooth(a,b,x){const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
 function band(x,a,b,fade){return smooth(a-fade,a,x)*(1-smooth(b,b+fade,x))}
 // Start, name, altitude, half width and typical distance between bends.
 const regions=[
  [0,'Sunrise Coast',0,4.65,390],[3900,'Golden Strait Bridge',42,6.4,700],
  [7680,'Dubai Downtown',26,6.4,260],[15000,'Florida Keys',26,4.7,420],
  [21000,'Big Sur',11,4.2,240],[28000,'Erg Chebbi Dunes',45,4.7,710],
  [46000,'Monument Valley',265,4.2,330],[62000,'Zion Narrows',560,4,225],
  [74000,'Sequoia Redwoods',340,4.15,255],[90000,'Kyoto Blossom District',1040,4.25,340],
  [102000,'Hakone Pass',1290,4.25,460],[116000,'Loire Valley',600,4.6,470],
  [128000,'Paris',35,6.3,340],[138000,'Great St Bernard Pass',35,4.2,300],
  [159000,'Lake Como',2490,4.3,320],[165000,'Swiss Alps',2810,4,265],
  [170000,'Grimsel Pass',3530,4,204],[176000,'Furka Switchbacks',4330,4,340],
  [183000,'Mont Blanc Glacier',5310,4,420],[186000,'Crown Peak Spiral',5800,4.55,960],
  [199600,'Crown Peak',7950,4.65,850]
 ].map(([start,name,height,width,period],id)=>({start,name,height,width,period,id}));
 // A leg leaves the main road, rejoins downstream and may have a
 // crossover where the two alternatives meet, letting drivers switch sides.
 const loops=[
  [12200,13800,1,'Museum Avenue',0,'street'],
  [23520,26160,-1,'Bixby Creek',1.12,'coast','Garrapata Bluff'],
  [52640,58080,1,'John Ford Point',1.12,'canyon','Merrick Butte'],
  [93120,98880,-1,'Gion Lantern Walk',.78,'town'],
  [108480,113600,1,'Owakudani',1.1,'pass'],
  [160960,163520,-1,'Bellagio Quay',.88,'lake'],
  [165400,167800,1,'Susten Pass',1.03,'pass'],
  [144000,148000,-1,'Valais Ridge',.82,'pass','Martigny'],
  [183640,185480,1,'Glacier des Bossons',.83,'alpine'],
  [1360,3064,1,'Lagoon Drive',.8,'coast'],
  [8400,11600,-1,'Sheikh Zayed Road',0,'street','Opera Square'],
  [21240,22920,1,'Point Sur',.92,'coast'],
  [36400,42000,1,'Merzouga',.74,'desert'],
  [79200,85120,-1,'General Sherman Trail',1.04,'forest'],
  [118000,122000,1,'Château de Chambord',.74,'valley'],
  [172000,173200,1,'Grimsel Panorama',.8,'alpine'],
  [129200,132400,-1,'Avenue Montaigne',0,'street','Place de la Concorde'],
  [133200,134800,1,'Boulevard Saint-Germain',0,'street'],
  [135600,137200,-1,'Rue de Rivoli',0,'street'],
  [149800,153000,1,'Col du Sanetsch',.75,'pass'],
  [124000,126600,-1,'Vouvray Vineyards',.73,'valley'],
  [43200,45200,-1,'Tafilalt Oasis',.75,'desert'],
  [87520,89360,1,'Giant Forest',.83,'forest'],
  [156000,158104,-1,'Lugano Pass',.75,'pass'],
  [29600,32000,-1,'Saharan Highway',.52,'desert']
 ].map(([m,end,side,name,angle,type,link],i)=>({m,end,side,name,angle,type,link,id:i+1}));
 const paris=m=>m>=128000&&m<138000;
 const city=m=>m>=7680&&m<15000||paris(m);
 const streets=loops.filter(b=>b.type==='street');
 const crossings=streets.flatMap(b=>b.link?[b.m,(b.m+b.end)/2,b.end]:[b.m,b.end]).sort((a,b)=>a-b);
 const blocks=streets.flatMap(b=>b.link?[[b.m,-b.side],[(b.m+b.end)/2,b.side]]:[[b.m,-b.side]]);
 const divided=m=>m>=3900&&m<15000||m>=28200&&m<=36200||m>=116400&&m<138000;
 const civilZones=regions.map(({start},i)=>[start,regions[i+1]?.start||LENGTH,
  [28,43,86,18,9,26,12,10,17,42,13,20,94,12,13,5,4,2,1,0,0][i]]);
 const bridges=[[4040,6940],[15360,15960],[16420,17100],[17600,18520],
  [19000,19620],[20160,20600],[70640,71360],[180820,181400],[184600,185240]];
 const tunnels=[[168200,169500],[171220,171580],[173600,174040],[185240,185384]];
 const station=m=>clamp(START+Math.round(m/SEG),0,END);
 const region=m=>regions.findLast(r=>m>=r.start)||regions[0];
 const definition={id:'world',name:'Around the World',street:true,ground:{particle:[168,154,131]}};

 // Each segment has a constant middle grade, joined by vertical curves of
 // finite length. Integrate the ramps to hit the surveyed endpoint exactly.
 function heights(){
  const nodes=regions.map(r=>[r.start,r.height]).concat([
   [600,2],[2100,21],[3280,11],[6940,42],[14600,26],
   [15680,32],[16200,11],[16800,29],[17320,10],[18100,48],[18800,12],
   [19320,23],[19800,9],[20400,18],[24500,185],[27700,36],[30300,17],
   [42600,197],[50200,353],[52000,322],[57600,505],[59000,477],
   [65600,433],[69200,404],[70960,367],[78400,481],[79800,463],
   [86800,906],[93200,953],[99800,1170],[106400,1530],[108160,1450],
   [113200,990],[120000,384],[124500,98],[127600,35],[137640,35],
   [142000,420],[147400,1060],[152600,1650],[156400,2180],[158620,2425],
   [161700,2470],[162800,2470],[168600,3410],[169500,3440],
   [175300,4350],[179000,4840],[179800,4790],[184000,5440],[200000,8000]
  ]).sort((a,b)=>a[0]-b[0]);
  const sec=i=>(nodes[i+1][1]-nodes[i][1])/(nodes[i+1][0]-nodes[i][0]);
  const grades=nodes.map((_,i)=>{
   if(!i||i===nodes.length-1)return 0;
   const a=sec(i-1),b=sec(i);
   return a*b<=0?0:2*a*b/(a+b)
  });
  let i=0;
  return m=>{
   if(m<=0)return 0;if(m>=LENGTH)return 8000;
   while(m>nodes[i+1][0])i++;
   const [x,y]=nodes[i],d=nodes[i+1][0]-x,s=m-x,r=Math.min(d*.22,x===158620?62:x===156400||x===178600?80:135);
   const a=grades[i],b=grades[i+1],v=(sec(i)*d-r*(a+b)/2)/(d-r);
   if(s<r)return y+a*s+(v-a)*s*s/(2*r);
   if(s>d-r)return nodes[i+1][1]-b*(d-s)-(v-b)*(d-s)**2/(2*r);
   return y+v*s+(a-v)*r/2
  }
 }
 // Author the turns as courses in degrees with eased transitions. A full
 // climbing loop crosses the approach on the viaduct above km 180.
 const courses=[
  [0,0],[850,0],[1350,27],[2020,-18],[2870,12],[3700,0],[15000,0],
  [15200,24],[16400,-16],[17500,16],[17800,25],[18350,-24],[19000,-16],
  [20100,23],[20900,0],[21600,-16],[22300,19],[23100,-12],[23900,0],
  [24900,19],[25800,-27],[26600,15],[28000,0],[33000,0],[34600,53],
  [39400,53],[41800,-10],[45600,12],[48000,-35],[50400,42],[53000,0],
  [55200,0],[56800,-36],[58600,40],[60800,-18],[62000,0],
  [62800,60],[63600,76],[64160,-82],[65360,-82],[65960,78],[67120,78],
  [68200,-15],[70000,0],[72000,0],[74000,-15],[77000,20],[80000,-25],
  [84000,24],[87000,-20],[90000,0],[91800,0],[93400,-30],[95000,0],
  [97600,0],[99400,42],[101400,-20],[102800,0],[105800,0],[108000,-36],
  [109200,0],[110800,0],[113000,38],[115200,0],[122144,-20],
  [123500,30],[126300,-17],[127400,0],[138000,0],[138800,22],[139600,-46],
  [140600,64],[140920,64],[141200,-72],[141880,-72],[142160,66],[143000,0],
  [146200,25],[148700,-20],[150500,42],[152600,-15],[154000,0],[155200,47],
  [156000,-22],[158800,0],[159200,0],[160100,30],[161400,0],[162500,0],[164000,-30],
  [165000,0],[166300,39],[167500,-25],[168200,-9],[169500,9],[170000,0],
  [171400,25],[172500,-28],[173600,18],[174700,-23],[175600,0],
  [176100,78],[176400,78],[176660,-82],[177400,-82],[177660,82],[178400,82],
  [178660,-82],[179100,-82],[179500,0],[180120,0],[180320,90],[180380,90],
  [180580,180],[180780,180],[180980,270],[181340,270],[181510,280],
  [181620,280],[181860,440],[182120,440],[182360,280],[182620,280],
  [182860,440],[183000,440],[183600,360],[184120,360],[185600,360],[200000,360]
 ];
 function bearings(){
  let k=0;
  return m=>{
   while(k<courses.length-2&&m>courses[k+1][0])k++;
   const [a,u]=courses[k],[b,v]=courses[k+1];
   const base=mix(u,v,smooth(a,b,m))*Math.PI/180;
   // Integrate a linearly increasing curvature over two complete turns.
   // Continuous heading and grade narrow the radius towards the lookout.
   if(m>=186000){
    const t=clamp((m-186000)/14000,0,1);
    return Math.PI*2*(1+2*t*(.6+.4*t))
   }
   const span=band(m,3770,15000,400)+band(m,127600,138000,400);
   // Each city block has four constant-radius quarter turns. Keeping the
   // centre of each junction straight makes all crossing axes perpendicular.
   if(m>=3770&&m<15000||m>=127600&&m<138000){
    for(const [start,side] of blocks){
     const d=m-start;
     if(d>=0&&d<1600){
      const quarter=x=>clamp(x/64,0,1);
      return side*Math.PI/2*(quarter(d-240)-quarter(d-496)-quarter(d-1040)+quarter(d-1296))
     }
    }
    return 0
   }
   // A succession of large curves followed by shorter offset turns. Leave
   // the start, summit runoff and the stacked viaduct on their surveyed axes.
   const wave=(1-band(m,158868,159164,96))*(.40*Math.sin(m*.0081)+.23*Math.sin(m*.0145+.35)+.071*Math.sin(m*.023))*
    smooth(60,420,m)*(1-smooth(185220,185900,m))*(1-band(m,175800,183240,460))*
    (1-span)*(1-.65*band(m,62000,68000,360));
   for(const b of loops){
    if(m<b.m-296||m>b.end+296)continue;
    const length=(b.end-b.m)/(b.link?2:1),offset=clamp(m-b.m,0,b.end-b.m);
    const second=b.link&&offset>length,t=(offset-(second?length:0))/length;
    const h=(second?1:-1)*b.side*(b.angle*Math.sin(2*Math.PI*t)+(length>4500?.105*Math.sin(16*Math.PI*t):0))*smooth(30,108,Math.min(t,1-t)*length);
    return mix(base+wave,h+(m>180000?2*Math.PI:0),band(m,b.m-36,b.end+36,260))
   }
   if(m>175800&&m<180100&&Math.abs(v-u)<1)return base+.13*Math.sin((m-a)*.012)*band(m,a+90,b-90,90);
   // Shorten the hairpin transition while keeping the approach and exit.
   const hair=Math.abs(v-u)>140&&b-a<=320&&!(m>179500&&m<181500);
   if(hair)return mix(u,v,smooth((a+b)/2-67,(a+b)/2+67,m))*Math.PI/180+wave;
   return base+wave
  }
 }
 // Only real bodies of water have a rendered surface. The Seine is
 // confined to a recessed channel in the city, never an ocean plane.
 function basin(m){
  if(m<7390||m>=15600&&m<28000)return -2.5;
  if(m>=64000&&m<73000)return 308;
  if(m>160000&&m<166000)return 2466;
  return -1000
 }
 function build(){
  const P=[],Y=[],width=[],arc=[],branch=[],district=[],branches=[],junction=[],ends=new Map();
  const h=heights(),course=bearings();
  const put=(x,z,m,y,w,id=0)=>{
   P.push([x,z]);Y.push(y);arc.push(m);width.push(w);branch.push(id);district.push(region(m).id);junction.push(0)
  };
  for(let i=0;i<=END;i++){
   const m=(i-START)*SEG,r=region(m),prev=regions[r.id-1]||r,alt=h(m);
   const w=r.id===1||r.id===12?r.width:mix(prev.width,r.width,smooth(r.start,r.start+240,m));
   put(-400,0,m,alt,w+7*band(m,200052,200148,48)+1.25*band(m,199880,200400,220)
    +1.65*band(m,28200,36200,230)+1.7*smooth(116100,116400,m)*(m<128000?1:0)+1.75*smooth(3660,3900,m)*(m<3900?1:0))
  }
  // Calibrate each independently selectable leg by surveyed 3D arc length.
  // The wide shared pavement at a merge is level. A branch never changes
  // the main route's station indices or borrows distance from another fork.
  const pad=68;
  for(const b of loops){
   for(const m of [b.m,b.end,...(b.link?[(b.m+b.end)/2]:[])]){
    const i=station(m);
    for(let j=-109;j<=109;j++){
     const k=i+j,s=Math.abs(j)*4;
     const reach=Math.min(436,...regions.map(r=>Math.abs(m-r.start)));
     const delta=s<=pad?s:s<148?s-(s-pad)**2/160:108*(1-smooth(148,reach,s));
     Y[k]=mix(Y[k],Y[i],delta/(s||1));
     if(b.type!=='street'&&!divided(arc[k]))width[k]=mix(width[k],4.75,1-smooth(48,152,s));
     if(s<=(b.type==='street'?12:96))junction[k]=b.id
    }
   }
  }
  for(let i=1;i<=END;i++){
   const a=course(arc[i]-2),ds=Math.sqrt(16-(Y[i]-Y[i-1])**2);
   P[i]=[P[i-1][0]+ds*Math.cos(a),P[i-1][1]+ds*Math.sin(a)]
  }
  function leg(b,i,j,side){
   const [x,z]=P[i],dx=P[j][0]-x,dz=P[j][1]-z,d=Math.hypot(dx,dz);
   const u=dx/d,v=dz/d,length=arc[j]-arc[i],n=j-i;
   const street=b.type==='street',alpine=b.type==='alpine';
   const rise=Y[j]-Y[i],valley=b.type==='canyon'?-62:b.type==='pass'?28:alpine?19:b.type==='forest'?-25:0;
   if(street){
    // The parallel avenue must cover exactly the same 3D length as
    // the dogleg. Solve the straight runs after sampling the two arcs.
    const angles=Array.from({length:16},(_,k)=>(k+.5)*Math.PI/32);
    const corner=angles.reduce((a,t)=>a+4*Math.cos(t),0);
    const across=d-2*corner,depth=(length-across-128)*.5;
    let px=x,pz=z,k=0;
    if(i===b.join)put(x,z,arc[i],Y[i],4.5,b.id);
    function advance(dx,dz){
     px+=dx;pz+=dz;++k;
     put(k===n?P[j][0]:px,k===n?P[j][1]:pz,arc[i]+k*4,Y[i],4.5,b.id)
    }
    const count=Math.round(depth/4),middle=n-32-count*2;
    for(let h=0;h<count;h++)advance(0,side*depth/count);
    for(const a of angles)advance(4*Math.sin(a),side*4*Math.cos(a));
    for(let h=0;h<middle;h++)advance(across/middle,0);
    for(const a of angles)advance(4*Math.cos(a),-side*4*Math.sin(a));
    for(let h=0;h<count;h++)advance(0,-side*depth/count);
    for(let h=0;h<=3;h++)junction[P.length-1-h]=junction[P.length-1-n+h]=b.id;
    return
   }
   const points=[];
   for(let k=0;k<=n;k++){
    const t=k/n,a=Math.PI*t,s=Math.sin(a),r=t;
    const bend=s*(.48+.52*s*s+.135*s*Math.sin(6*a+b.id));
    const flare=.12+.88*smooth(0,60,Math.min(t,1-t)*d);
    points.push([d*r,side*d*bend*flare])
   }
   function profile(m){
    const r=110,e=length-pad,q=m-pad;
    if(m<=pad)return Y[i];
    if(m>=e)return Y[j];
    const f=(q<r?q*q/(2*r):m>e-r?e-pad-r-(e-m)**2/(2*r):q-r/2)/(e-pad-r);
    return Y[i]+rise*f+valley*Math.sin(Math.PI*f)**2
   }
   const path=[],dist=[0];
   function survey(scale){
    for(let k=0;k<=n;k++){
     const [s,l]=points[k];
     path[k]=[x+u*s-v*l*scale,z+v*s+u*l*scale,profile(k*4)];
     if(k)dist[k]=dist[k-1]+Math.hypot(...path[k].map((a,h)=>a-path[k-1][h]))
    }
    // Equal arc samples keep lane speeds and steering lookahead in metres.
    const samples=[[x,z,Y[i]]];let h=1,total=0;
    for(let k=1;k<=n;k++){
     const m=k*dist[n]/n;
     while(h<n&&dist[h]<m)h++;
     const p=k===n?[...P[j],Y[j]]:path[h-1].map((a,f)=>mix(a,path[h][f],(m-dist[h-1])/(dist[h]-dist[h-1])));
     total+=Math.hypot(...p.map((a,f)=>a-samples[k-1][f]));samples.push(p)
    }
    return {samples,total}
   }
   let lo=0,hi=1,result;
   for(let k=0;k<31;k++){
    result=survey((lo+hi)/2);
    if(result.total<length)lo=(lo+hi)/2;else hi=(lo+hi)/2
   }
   if(Math.abs(result.total-length)>.001)throw Error('Route calibration '+b.name);
   for(let k=i===b.join?0:1;k<=n;k++){
    const [x,z,y]=result.samples[k],m=arc[i]+k*4;
    put(x,z,m,y,alpine?3.95:4.35,b.id);
    if(Math.min(k,n-k)<=24)junction[P.length-1]=b.id
   }
  }
  for(const def of loops){
   const join=station(def.m),exit=station(def.end),first=P.length,mid=(join+exit)/2;
   const b={...def,join,exit,first,mid:first+mid-join,last:first+exit-join};
   if(b.link){
    leg(b,join,mid,b.side);leg(b,mid,exit,-b.side)
   }else leg(b,join,exit,b.side);
   branches.push(b);
   for(const i of [join,exit,...(b.link?[mid]:[])]){
    const k=first+i-join;ends.set(i,k);ends.set(k,i)
   }
  }
  const N=P.length,series=()=>new Float64Array(N),NR=[],T=series(),bank=series(),
   left=series(),right=series(),slope=series(),CURV=series(),LINE=series(),VL=series(),radius=series(),
   distance=series(),deck=new Uint8Array(N);
  const bounds=i=>branches[branch[i]-1];
  const next=(i,d)=>{const b=bounds(i);return clamp(i+d,b?.first??0,b?.last??END)};
  for(let i=0;i<N;i++){
   const a=next(i,-1),b=next(i,1),dx=P[b][0]-P[a][0],dz=P[b][1]-P[a][1],l=Math.hypot(dx,dz);
   NR[i]=[-dz/l,dx/l];T[i]=Math.atan2(dz,dx);slope[i]=(Y[b]-Y[a])/l;
   if(i!==a)distance[i]=distance[a]+Math.hypot(P[i][0]-P[a][0],P[i][1]-P[a][1],Y[i]-Y[a]);
   if(!branch[i])deck[i]=bridges.findIndex(([s,e])=>arc[i]>=s&&arc[i]<=e)+1
  }
  for(let i=0;i<N;i++){
   const a=next(i,-1),b=next(i,1),da=T[b]-T[a];
   const k=CURV[i]=Math.atan2(Math.sin(da),Math.cos(da))/(distance[b]-distance[a]);
   radius[i]=1/(Math.abs(k)+1e-6);VL[i]=Math.min(89,Math.sqrt(18*radius[i]));
   // A blind crest leading into a bend cannot be steered in mid-air.
   // Limit the AI approach by vertical curvature, leaving straight jumps open.
   const drop=(slope[a]-slope[b])/(distance[b]-distance[a]);
   if(drop>.0008){
    let turn=0;
    for(let j=-24;j<=24;j+=3)turn+=Math.abs(Math.sin(T[next(i,j+3)]-T[next(i,j)]));
    if(turn>.13||junction[i])VL[i]=Math.min(VL[i],Math.sqrt(8/drop))
   }
   LINE[i]=clamp(115*k,-2,2);bank[i]=city(arc[i])?0:-clamp(5*k,-.075,.075);
   for(let j=0;j<18;j++)if(junction[next(i,-j)]||junction[next(i,j)]){bank[i]*=smooth(0,18,j);break}
   if(!city(arc[i])&&width[i]<4.5)width[i]=Math.min(4.25,width[i]+.32*smooth(.006,.022,Math.abs(k)));
   left[i]=right[i]=width[i];
   if(i===bounds(i)?.last)bounds(i).length=distance[i]
  }
  const at=(i,l=0)=>[P[i][0]+NR[i][0]*l,P[i][1]+NR[i][1]*l];
  const gap=i=>!!junction[i];
  const yAt=(i,f=0)=>mix(Y[i],Y[next(i,1)],f);
  const BX=[Math.min(...P.map(p=>p[0])),Math.max(...P.map(p=>p[0]))];
  const BZ=[Math.min(...P.map(p=>p[1])),Math.max(...P.map(p=>p[1]))];
  // Junctions share a graph vertex, including the mid-loop saddle roads.
  const vertex=i=>Math.min(i,ends.get(i)??i);
  const nodes=new Map(),edges=[],edgeOf=new Array(N);
  const vertices=new Set([...ends.keys(),START,FINISH]);
  function chain(first,last,oneWay){
   const cuts=[first,...[...vertices].filter(i=>i>first&&i<last).sort((a,b)=>a-b),last];
   for(let k=1;k<cuts.length;k++){
    const lo=cuts[k-1],hi=cuts[k],u=vertex(lo),v=vertex(hi),length=distance[hi]-distance[lo];
    if(!nodes.has(u))nodes.set(u,[]);
    if(!nodes.has(v))nodes.set(v,[]);
    const edge={lo,hi,u,v,length,oneWay,id:edges.length};
    nodes.get(u).push({edge,to:v,dir:1,start:lo,end:hi});
    if(!oneWay)nodes.get(v).push({edge,to:u,dir:-1,start:hi,end:lo});
    edges.push(edge);
    for(let i=lo;i<=hi;i++)edgeOf[i]=edge
   }
  }
  chain(0,END,false);
  for(const b of branches)chain(b.first,b.last,b.type==='oneway');
  function directions(target){
   const costs=new Map([[target,0]]),turns=new Map(),queue=[target];
   while(queue.length){
    const node=queue.shift();
    for(const [from,list] of nodes)for(const turn of list){
     if(turn.to!==node)continue;
     const d=costs.get(node)+turn.edge.length;
     if(d<(costs.get(from)??Infinity)){costs.set(from,d);turns.set(from,turn);queue.push(from)}
    }
   }
   return {costs,turns,target}
  }
  const summit=directions(END),beach=directions(0);
  function guide(i,nav=summit){
   const e=edgeOf[i],a=distance[i]-distance[e.lo],b=e.length-a;
   const rev=!e.oneWay&&a+nav.costs.get(e.u)+.001<b+nav.costs.get(e.v);
   const node=rev?e.u:e.v,remaining=rev?a:b;
   return {node,dir:rev?-1:1,end:rev?e.lo:e.hi,remaining,turn:nav.turns.get(node),
    metres:clamp(remaining+(nav.costs.get(node)??Infinity)-START*SEG,0,LENGTH)}
  }
  function lanes(i){
   const b=bounds(i),m=arc[i];
   if(b?.type==='oneway')return [1,1];
   return !b&&divided(m)?[-1,-1,1,1]:[-1,1]
  }
  function limit(i){
   const m=arc[i],b=bounds(i);
   return b?.type==='town'?40:paris(m)?50:city(m)?70:m>=90000&&m<102000?50:m>=161100&&m<162500?60:0
  }
  const cells=new Map(),key=(x,z)=>Math.floor(x/32)*100000+Math.floor(z/32);
  for(let i=0;i<N;i++){
   const k=key(...P[i]);
   if(!cells.has(k))cells.set(k,[]);
   cells.get(k).push(i)
  }
  // Search locally first. Use all nearby roads for off-road re-entry only
  // when the physical surface agrees, never jump vertically between decks.
  function nearest(x,z,hint,y,all=false){
   let best=Infinity,idx=hint;
   function consider(i){
    const d=(P[i][0]-x)**2+(P[i][1]-z)**2;
    if(d>=best||branch[i]!==branch[hint]&&Math.abs(Y[i]-y)>2.5)return;
    best=d;idx=i
   }
   for(let j=-3;j<=3;j++)consider(next(hint,j));
   if(all||junction[hint]||best>width[hint]**2||branch[hint]&&(hint-bounds(hint).first<6||bounds(hint).last-hint<6)){
    const k=key(x,z);
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
     const list=cells.get(k+a*100000+b);
     if(list)for(const i of list)if(Math.abs(Y[i]-y)<3)consider(i)
    }
   }
   return idx
  }
  function route(c){
   const i=c.idx,k=nearest(c.x,c.z,i,c.groundY??Y[i],!c.onTrack);
   // The nearest centreline alone would switch lanes twice as a driver
   // passes a perpendicular side road. Keep the through road on its pad.
   if(branch[i]!==branch[k]&&junction[i]&&Math.abs(Math.cos(c.a-T[i]))>=Math.abs(Math.cos(c.a-T[k]))&&(!branch[i]||i>bounds(i).first+1&&i<bounds(i).last-1)){
    let best=i,d=Infinity;
    for(let j=-3;j<=3;j++){
     const p=next(i,j),r=(P[p][0]-c.x)**2+(P[p][1]-c.z)**2;
     if(r<d){d=r;best=p}
    }
    if(d<width[best]**2)return best
   }
   return k
  }
  function recover(c,others){
   const b=bounds(c.idx);
   // A nearest sample can already be beyond the timing line. Always round
   // down in the original direction before looking for clear pavement.
   let start=c.idx;
   if(!b&&!c.exploring&&Number.isFinite(c.metres))start=Math.min(start,START+Math.floor(c.metres/SEG));
   const dir=(b||c.exploring||c.freeRoam)?c.travel||1:1;
   for(let k=0;k<64;k++){
    const i=clamp(start-k*dir,b?b.first+2:0,(b?.last??END)-1);
    if(others.some(o=>{
     if(o===c||o.done||o.recovering>0||Math.abs(Y[o.idx]-Y[i])>5)return false;
     const dx=P[i][0]-o.x,dz=P[i][1]-o.z;
     if(Math.abs(dx)>84||Math.abs(dz)>84)return false;
     const t=clamp((dx*o.vx+dz*o.vz)/((o.vx**2+o.vz**2)||1),0,.8);
     return dx*dx+dz*dz<64||Math.hypot(dx-t*o.vx,dz-t*o.vz)<5
    }))continue;
    c.idx=i;return T[i]+(dir<0?Math.PI:0);
   }
   return null
  }
  const road={P,N,LEN:LENGTH,SEG,T,NR,Y,bank,width,left,right,slope,CURV,LINE,VL,GRAVEL:new Int8Array(N),
   racePath:{offset:LINE,radius},BX,BZ,arc,at,station,yAt,next,bounds,branches,branch,junction,district,
   route,nearest,ends,gap,lanes,limit,nodes,edges,edgeOf,summit,beach,guide,cells,key,deck,distance,recover,START,FINISH,END};
  const terrain=typeof WorldTerrain!=="undefined"?WorldTerrain:require("./world-terrain");
  road.terrain=terrain.create(road,{band,smooth,tunnels,bridges,city,paris,basin});
  return road
 }
 return {revision,LENGTH,paris,SEG,START,FINISH,END,definition,basin,regions,loops,civilZones,city,crossings,divided,bridges,tunnels,station,region,build,smooth,band};
})();
if(typeof module!=='undefined')module.exports=WorldRoad;
