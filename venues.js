'use strict';
// One vector drawing for both the inline menu icons and the trackside sign atlas.
function venueFlag(id){
 const shapes=[],white='#fff',red='#c51f36';
 const polygon=(c,...points)=>shapes.push([c,points]);
 const rect=(c,x=0,y=0,w=36,h=24)=>polygon(c,x,y,x+w,y,x+w,y+h,x,y+h);
 function star(c,x,y,r,angle=0){
  const pts=[];
  for(let k=0;k<10;k++){
   const a=angle+k*Math.PI/5,b=r*(k%2?.382:1);
   pts.push(x+b*Math.sin(a),y-b*Math.cos(a));
  }
  polygon(c,...pts);
 }
 if(id==='shanghai'){
  rect('#de2910');
  const gold='#ffde00';
  star(gold,6,6,3.6);
  for(const [x,y] of [[12,2.4],[14.4,4.8],[14.4,8.4],[12,10.8]])star(gold,x,y,1.2,Math.atan2(6-x,y-6));
 }else if(id==='bahrain'){
  rect('#ce1126');
  const teeth=[];
  for(let i=0;i<5;i++)teeth.push(9,i*4.8,14.4,i*4.8+2.4);
  polygon(white,0,0,...teeth,9,24,0,24);
 }else if(id==='cota'){
  rect(white);
  const h=24/13;
  for(let i=0;i<13;i+=2)rect(red,0,h*i,36,h);
  rect('#243468',0,0,15.6,7*h);
  for(let j=0;j<9;j++)for(let i=0;i<6-j%2;i++)star(white,1.3*(1+j%2+2*i),1.29*(1+j),.76);
 }else if(id==='interlagos'){
  rect('#009739');polygon('#ffdf00',18,2,33,12,18,22,3,12);
  const globe=[],band=[];
  for(let j=0;j<40;j++)globe.push(18+6.15*Math.cos(j*Math.PI/20),12+6.15*Math.sin(j*Math.PI/20));
  polygon('#012169',...globe);
  for(let k=-6;k<=5;k++)band.push(18+k,10.4+.036*(k+4)**2);
  for(let i=0;i<16;i++)star(white,14.4+i*1.53%7.1,12.1+i%4*.93,.28);
  for(let k=5;k>=-6;k--)band.push(18+k,11.4+.036*(k+4)**2);
  polygon(white,...band);
 }
 return shapes;
}

// All dimensions are metres in the local frame of a circuit station. Positive
// lateral offsets are on the driver's right. Trackside owns the GPU batches.
function buildVenue(ctx,kit){
 const {frame,quad,beam,sign,lightPane,suites,lamp,pylon,tribune,spectators}=kit;
 const {mapDef:{id},track:t,night,rand,gp:{title,base,near,heightAt}}=ctx;
 const {station,at,Y,left,right,SEG,N}=t;
 const china=id==='shanghai',desert=id==='bahrain',texas=id==='cota',brazil=id==='interlagos';
 const pit=china||desert?1:-1;
 const steel=0x687480,silver=0xb8c4c8,white=0xf5f2e9,slate=0x253042,glass=0x254259;
 const red=0xc71b34,blue=0x214881,gold=0xffbd46,green=0x07714e;
 const accent=china?red:desert?gold:texas?blue:green;
 const tau=Math.PI*2;
 const rail=(d,s)=>(s<0?left:right)[station(d)];
 function flag(d,l,h,w=7){
  const {block}=frame(d);
  const side=Math.sign(l);
  l=side*Math.max(Math.abs(l),rail(d,side)+1.4);
  block(0,h/2-2,l,.19,h+5,.19,white);
  sign(d,l+w/2,h-w/3,w,w*2/3,{country:id},'#fff');
 }
 // A tapered circular shell with alternating facets and a closed top.
 function drum(p,x,z,y,r,h,c,top=r,n=24){
  const v=(i,u,b)=>p(x+Math.cos(i*tau/n)*u,b,z+Math.sin(i*tau/n)*u);
  for(let i=0;i<n;i++){
   quad(v(i,r,y),v(i,top,y+h),v(i+1,top,y+h),v(i+1,r,y),c);
   quad(v(i,top,y+h),v(i+1,top,y+h),p(x,y+h,z),p(x,y+h,z),c);
  }
 }
 function roundSuites(p,z,r,y,h,rows){
  suites((u,v)=>p(r*Math.cos(tau*u),y+h*v,z+r*Math.sin(tau*u)),48,rows,z+y);
 }
 function trim(p,x,l,y,length,c){
  const a=p(x-length/2,y,l),b=p(x+length/2,y,l);
  (night?lightPane:quad)(a,b,p(x+length/2,y+.3,l),p(x-length/2,y+.3,l),c);
 }
 function banner(d,text,bg=base,fg='#fff'){
  const {p,block}=frame(d);
  const a=-(rail(d,-1)+1.5),b=rail(d,1)+1.5,m=(a+b)*.5;
  for(const l of [a,b]){
   block(0,3,l,.55,12,.6,slate);
   beam(p(0,4,l),p(0,7.5,l-Math.sign(l)*3),.32,steel);
  }
  block(0,8.55,m,1.45,3.2,b-a+1,slate);
  sign(d,m,8.55,b-a+.95,3.16,text,bg,fg,0,-.74);
  for(let i=0;i<6;i++){
   const l=a+(b-a)*i/6;
   beam(p(-.58,10.2,l),p(-.58,10.9,l+(b-a)/12),.11,silver);
   beam(p(-.58,10.9,l+(b-a)/12),p(-.58,10.2,l+(b-a)/6),.11,silver);
  }
  block(0,10.9,m,1.1,.12,b-a,steel);
 }
 // Two-level garages, pit apron, pit wall consoles and hospitality suites.
 // Construct short modules to follow the brow of the Brazilian straight.
 const lo=brazil?-218:-264,hi=texas?72:brazil?122:156;
 for(let d=lo;d<=hi;d+=24){
  const {p,block}=frame(d),s=pit;
  block(0,-2.35,23*s,24.5,4.4,20,0x656a6e);
  // Extend foundations through the service apron to the sloping turf.
  block(0,-3.25,38*s,24.1,6.5,17,steel);
  block(0,2.4,37*s,24,7.1,16,silver);
  for(let j=-8;j<=8;j+=8){
   block(j,2.15,28.9*s,7.5,4.4,.25,0x192131);
   block(j,2.5,28.65*s,.2,5,.3,steel);
   block(j,4.77,28.68*s,7.6,.57,.3,[red,blue,green,gold][(j/8+1+Math.round((d-lo)/24))%4]);
   trim(p,j,28.48*s,4.04,7.3,0xffe9bd);
  }
  block(0,5.65,35.5*s,24.04,1.05,19,white);
  block(0,8.6,36.5*s,24,4.9,17,glass);
  block(0,11.37,36*s,24.2,.78,19,white);
  block(0,6.7,26.1*s,24,.92,.21,accent);
  for(let x=-12;x<=12;x+=4)block(x,8.6,27.9*s,.17,4.9,.23,steel);
  trim(p,0,26.44*s,10.85,24,desert?0xffb443:0xd8edff);
  block(0,1.04,15.25*s,7.4,2.25,1.9,slate);
  block(0,2.4,15.25*s,8,.27,2.35,accent);
  if((d-lo)%96===0)sign(d,27.7*s,9,21,2.3,title+'   /   ApexGP',base,'#fff',s);
 }
 pylon(104,desert?-17:pit*18,22,'LAP');
 flag(-60,19*pit,19);
 // Repeating towers use baked illumination on the actual banked asphalt.
 for(let i=0,k=0;i<N;i+=desert?10:13,k++){
  const d=i*SEG,side=k%2?1:-1;
  if(d<12||Math.abs(t.CURV[i])>.038)continue;
  const l=side*(rail(d,side)+1.62),h=desert?24:18;
  const {p,block}=frame(d);
  block(0,h*.5-1,l,.25,h+5,.25,steel);
  beam(p(0,h-3,l),p(0,h,l-side*3.6),.22,silver);
  block(0,h,l-side*1.9,.26,.3,4.1,steel);
  lamp(d,l-side*3.4,h);
  if(night){
   const z=l-side*3.4;
   lightPane(p(-1.68,h-.22,z-.57),p(-1.68,h-.22,z+.57),
     p(-1.68,h+.32,z+.57),p(-1.68,h+.32,z-.57),0xedfaff);
  }
  if(desert){
   block(0,h+1.2,l,4.1,2.4,.27,slate);
   for(let j=0;j<3;j++){
    const y=h+.2+j*.71;
    const face=l-side*.16;
    (night?lightPane:quad)(p(-1.9,y,face),p(1.9,y,face),p(1.9,y+.48,face),p(-1.9,y+.48,face),night?0xfff5d7:0xc5c4b8);
   }
  }
 }
 // Packed outer grandstands along the pit wall.
 for(let d=lo;d<=hi;d+=40){
  const off=19,rows=china?17:desert?12:10;
  tribune(d,-pit,off,rows,39.8,accent);
  const {p,block}=frame(d),l=-pit*(off+rows);
  if(china){
   // Swept upper seating cantilever, deep overhang and red fascia.
   block(0,14,l-4,40,2,16,steel);
   for(let j=0;j<8;j++)block(0,15+j*.43,l+2-j*1.3,40,1+j*.86,1.32,j%3?red:gold);
   spectators(d,-1,-l-2,15.55,8,39,.86,1.3);
   for(let j=0;j<6;j++){
    const roof=(x,n)=>p(x,29+.5*n-.14*n*n,l-13+n*6);
    quad(roof(-20,j),roof(20,j),roof(20,j+1),roof(-20,j+1),j%2?0xd8dde1:white);
    beam(roof(0,j),roof(0,j+1),.6,steel);
   }
   block(0,27,l+23,40,1.15,.7,red);
   block(0,12,l-10,1.4,34,1.6,steel);
  }
  if(desert){
   const apex=p(0,24,l-3);
   for(let k=0;k<12;k++){
    const edge=i=>p(20*Math.cos(i*tau/12),16+.75*(i%2),l-3+13*Math.sin(i*tau/12));
    quad(edge(k),edge(k+1),apex,apex,k%2?white:0xe7c69a);
    if(k%3===0)beam(edge(k),apex,.22,white);
   }
   block(0,17,l-3,.25,22,.25,white);
   trim(p,0,-16.8,13.36,39.7,0xffad36);
  }
 }
 if(china)shanghai();
 if(desert)bahrain();
 if(texas)austin();
 if(brazil)interlagos();

 function shanghai(){
  // Twin wing-shaped bridges on cylindrical glass cores. The slim nose
  // stays above the main grandstand's cantilever.
  for(const d of [-188,124]){
   const {p,block}=frame(d);
   drum(p,0,38,-3,15,29,0x24515e);
   roundSuites(p,38,15.08,4,21,7);
   for(let h=4;h<26;h+=3)drum(p,0,38,h,15.4,.42,steel);
   for(let k=0;k<16;k++){
    const a=k*tau/16;
    block(15*Math.cos(a),13,38+15*Math.sin(a),.26,26,.3,silver);
   }
   const section=(z,f)=>{
    const w=3+10*Math.sqrt(Math.max(0,1-(z/61)**2)),y=29+.0012*z*z;
    return [p(-w,y-3.5*f,z),p(w,y-3.5*f,z),p(w*.91,y+3.5*f,z),p(-w*.91,y+3.5*f,z)];
   };
   for(let j=-10;j<10;j++){
    const a=section(j*6,1),b=section((j+1)*6,1);
    for(let k=0;k<4;k++)quad(a[k],b[k],b[(k+1)%4],a[(k+1)%4],k===0?0x84909c:white);
    beam(a[0],a[1],.35,silver);
    for(const side of [0,1]){
     beam(a[side],b[side],.56,steel);
     beam(a[side],b[3-side],.22,silver);
    }
   }
   block(-13,29,0,1,6.2,47,slate);
   sign(d,0,29,46,6,'ApexGP    上海','#bf122d','#fff',0,-13.6);
   trim(p,0,22.8,21.5,15,0x89ebf5);
  }
  // Tented "lotus leaf" stands framing the spiral and back-straight hairpin.
  for(const [d,s] of [[425,-1],[528,-1],[1456,-1],[3200,-1],[4530,-1],[4610,-1],[4680,-1],[4740,-1]]){
   const {p,block}=frame(d),off=39;
   tribune(d,s,off,10,55,red);
   for(const x of [-14,14]){
    const z=s*(off+5),rim=k=>p(x+15*Math.cos(k*tau/16),15,z+14*Math.sin(k*tau/16));
    block(x,12,z,.36,29,.36,white);
    for(let k=0;k<16;k++){
     quad(rim(k),rim(k+1),p(x,20,z),p(x,20,z),k%2?white:0xd7dfe0);
     beam(rim(k),rim(k+1),.24,steel);
     if(!(k%4))beam(rim(k),p(x,25,z),.14,white);
    }
   }
  }
  flag(290,-24,24,10);
  banner(1290,'SHANGHAI   /   上海');banner(2830,'ApexGP');banner(4410,'中国    SHANGHAI');
 }
 function bahrain(){
  // Stacked circular suites, blue illuminated balconies and a scalloped
  // tensile crown over the Sakhir tower.
  const d=216,z=50,{p,block}=frame(d);
  drum(p,0,z,-4,12,44,0x182237,15);
  for(let j=0;j<7;j++){
   const y=5+5*j,r=13.3+j*.55;
   drum(p,0,z,y,r,1.28,white);
   drum(p,0,z,y+1.3,r-.9,3.65,0x1b3148);
   roundSuites(p,z,r-.82,y+1.3,3.65,1);
   const edge=(i,h)=>p((r+.08)*Math.sin(i*tau/32),h,z+(r+.08)*Math.cos(i*tau/32));
   for(let k=0;k<32;k++){
    (night?lightPane:quad)(edge(k,y),edge(k+1,y),edge(k+1,y+.86),edge(k,y+.86),night?0x219bff:blue);
    if(k%2===0)beam(edge(k,y+1.1),edge(k,y+4.9),.17,silver);
   }
  }
  drum(p,0,z,40,17.7,1.25,white);
  for(let k=0;k<12;k++){
   const a=k*tau/12,x=14*Math.sin(a),l=z+14*Math.cos(a);
   drum(p,x,l,41,5,6,night?0xffc352:white,.1,8);
   block(x,46.8,l,.16,6,.16,white);
   const crown=(b,y)=>p(17*Math.sin(b),y,z+17*Math.cos(b));
   for(const s of [-1,1]){
    const tip=crown(a,49.5),foot=crown(a+s*tau/24,41);
    beam(foot,tip,.27,silver);
    if(night)lightPane(foot,tip,crown(a,49.76),crown(a+s*tau/24,41.34),0xffde95);
   }
  }
  flag(d,z,58,10);flag(4680,-36,22);
  // Palms cast distinct silhouettes against the sand and the evening sky.
  for(let k=0;k<107;k++){
   const s=rand()<.5?-1:1,d=rand()*t.LEN,l=s*(rail(d,s)+10+rand()*28);
   if(d<280||d>t.LEN-290)continue;
   const [x,b]=at(station(d),l),q=near(x,b);
   if(q.d<32)continue;
   const {p}=frame(d),h=8+rand()*8+heightAt(x,b,q)-Y[station(d)];
   beam(p(0,-6,l),p(1,h,l),.53,0x785336);
   for(let j=0;j<9;j++){
    const a=j*2.4,L=4+rand()*2;
    const leaf=(r,y,u)=>p(1+r*Math.cos(a)-u*Math.sin(a),h+y,l+r*Math.sin(a)+u*Math.cos(a));
    const root=leaf(0,0,0),tip=leaf(L,rand()*3-2.7,0),u=leaf(L*.5,1.25,.82),v=leaf(L*.5,1.25,-.82);
    quad(root,u,tip,v,j%2?0x435c27:0x687833);
   }
  }
  // Low, layered ridges
  // behind the circuit break the desert horizon without blocking sightlines.
  for(let j=0;j<3;j++){
   const rim=(k,low)=>{
    const a=tau*k/72,r=990+160*j+36*Math.cos(k*2);
    const h=29+22*j+12*Math.sin(a*7)+5*Math.cos(a*21);
    return new ctx.THREE.Vector3(Math.cos(a)*r,low?-12:h,Math.sin(a)*r);
   };
   for(let k=0;k<72;k++)quad(rim(k,true),rim(k,false),rim(k+1,false),rim(k+1,true),[0xb48860,0xb99679,0xceafa2][j]);
  }
  for(const [d,s] of [[424,-1],[540,-1],[1390,-1],[2110,-1],[3250,1],[3360,1],[4710,-1]])tribune(d,s,39,8,68,blue);
  banner(364,'BAHRAIN   /   SAKHIR');banner(1170,'ApexGP','#912133');banner(3040,'BAHRAIN');banner(4520,'ApexGP');
 }

 function austin(){
  // Inside the triple right. A white double stair winds through the truss
  // while the red tube array sweeps under the concert-stage canopy.
  const d=4476,z=74,{p,block}=frame(d);
  block(0,33,z,4.6,76,4.6,0xc0c4c5);
  for(const s of [-1,1]){
   for(const b of [-1,1]){
    const leg=(i,side)=>p(side*(7.7-i*.29),i*4,z+b*4.2);
    beam(leg(0,s),leg(17,s),.81,white);
    for(let i=0;i<17;i++)beam(leg(i,s),leg(i+1,-s),.31,white);
   }
   for(let i=0;i<66;i++){
    const a=i*Math.PI/6,x=s*5.9*Math.cos(a),l=z+s*5.9*Math.sin(a);
    block(x,3+i,l,3.5,.3,3.5,white);
    block(x,3.6+i,l,.15,1.32,.15,steel);
    if(i)beam(p(x,4.2+i,l),p(s*5.9*Math.cos(a-Math.PI/6),3.2+i,z+s*5.9*Math.sin(a-Math.PI/6)),.13,steel);
   }
  }
  block(0,68,z,16,3,17,slate);
  block(0,70,z,16,1.35,17,glass);
  suites((u,v)=>p(-8.06,69.36+1.28*v,z+(u-.5)*17),8,1,7);
  trim(p,0,z-8.7,68.9,16,0xd3e6fa);
  for(const x of [-6,6])block(x,72,z,.42,6,.42,white);
  const path=[[-12,74],[-4,76],[4,76],[8,73],[9,65],[10,47],[11,33],[13,25],[18,20],[26,18],[38,17],[55,17],[70,18]];
  for(let k=0;k<path.length-1;k++){
   const v=(i,x)=>p(x,path[i][1],z+path[i][0]);
   for(let x=-8;x<=8;x+=ctx.quality==='low'?2:1)beam(v(k,x),v(k+1,x),.52,0xe02132);
   if(k<3||k>=9)quad(v(k,-8),v(k,8),v(k+1,8),v(k+1,-8),red);
  }
  block(0,4,z+45,42,20,32,slate);
  suites((u,v)=>p((u-.5)*40,5+7*v,z+28.9),12,2,31);
  suites((u,v)=>p(-21.1,5+7*v,z+30+30*u),10,2,39);
  block(0,14,z+46,49,1.2,36,red);
  for(let j=-2;j<=2;j++)block(10*j,8,z+28,.6,15,.6,white);
  sign(d,z+28,10,31,3.7,'AUSTIN   •   TEXAS','#142653','#fff',1);
  flag(406,36,32,14);flag(3522,43,24,9);flag(4680,-30,26,10);
  for(const [m,s] of [[365,1],[439,1],[1124,1],[1880,-1],[2330,1],[3460,1],[3540,1],[3750,-1],[4480,-1],[4850,1],[5100,1]])
   tribune(m,s,41,m<500?14:8,64,blue);
  banner(234,'CIRCUIT OF THE AMERICAS','#a2172d');
  banner(1940,'ApexGP');banner(3310,'AUSTIN   ★   TEXAS');banner(4990,'ApexGP','#b81524');
 }
 function interlagos(){
  // Close, enclosed start, then an open view downhill across the infield.
  const d=150,{p,block}=frame(d);
  for(let j=0;j<5;j++){
   const y=4+j*3.5;
   block(0,y,-34,28,3.4,18,glass);
   block(0,y+1.8,-34,30,.46,20,white);
   trim(p,0,-24,y+1.3,30,0xfde4a0);
   for(let k=-4;k<=4;k++)block(k*3.3,y,-24.91,.19,3.4,.38,silver);
   block(0,y-1.24,-24.4,29,.32,1.3,green);
  }
  sign(d,-34,16,16,2.8,'SÃO PAULO',base,'#fff',0,-14.1);
  for(const m of [-260,-214,-166,-118,50,198,246,284])flag(m,18,14,5);
  for(const [m,s] of [[-368,1],[-304,1],[184,1],[250,1],[345,1],[548,1],[702,1],[1350,1],[1950,-1],[3180,1],[3490,1],[3600,1],[3710,1]])
   tribune(m,s,36,10,59,green);
  // Ribbed green pavilion on the approach to the Senna S.
  const tent=frame(634);
  tent.block(0,3,86,102,12,36,white);
  for(let j=0;j<16;j++){
   const arch=(x,k)=>tent.p(x,9+13*Math.sin(k*Math.PI/16),86+19*Math.cos(k*Math.PI/16));
   quad(arch(-52,j),arch(52,j),arch(52,j+1),arch(-52,j+1),j%2?0x148553:0x109558);
   for(let x=-52;x<=52;x+=13)beam(arch(x,j),arch(x,j+1),.34,silver);
  }
  // Water towers and low service buildings among the eucalyptus groves.
  for(const [m,l] of [[1180,82],[1820,-93],[3670,115]]){
   const {p,block}=frame(m);
   block(0,14,l,2.3,42,2.3,0x6291b1);
   drum(p,0,l,32,1.6,6,0x39759a,8);
   drum(p,0,l,38,8,2,white);
  }
  banner(194,'SÃO PAULO   ★   BRASIL');banner(1140,'ApexGP');
  banner(3070,'INTERLAGOS');banner(3830,'ApexGP    •    BRASIL');
 }
}
