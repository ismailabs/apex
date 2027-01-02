'use strict';
// Build static landmark meshes in station coordinates. No physics or collision
// geometry here. One indexed colour batch, one sign atlas and optional lamps.
function buildTrackside(ctx){
 const {THREE:G,track:t,mapDef:{id},scene,tex,night,disposeList}=ctx;
 const {station,at,T,Y,left,right}=t;
 const steel=0x626d79,white=0xf1eee4,slate=0x27323e,glass=0x38586d,red=0xc8272b;
 const pos=[],rgb=[],finish=[],ix=[],labels=[],bulbs=[],lit=[],color=new G.Color();
 const V=G.Vector3,up=new V(0,1,0);
 function point(d,l,h,x=0){
  const i=station(d),[a,b]=at(i,l);
  return new V(a+x*Math.cos(T[i]),Y[i]+h,b+x*Math.sin(T[i]));
 }
 // Exact longitudinal spacing even on sections sampled every four metres.
 function frame(d,base=0){
  const p=(x,h,l)=>point(d,l,h+base,x);
  function block(x,h,l,w,b,z,c){
   const layer=y=>[p(x-w/2,y,l-z/2),p(x+w/2,y,l-z/2),p(x+w/2,y,l+z/2),p(x-w/2,y,l+z/2)];
   solid(layer(h-b/2),layer(h+b/2),c);
   if(night&&(c===glass||c===0x254259||c===0x435363)&&b>1.6&&
     (id!=='monaco'||d===1560))glazing(p,x,h,l,w,b,z,d+x+h);
  }
  return {p,block};
 }
 function quad(a,b,c,d,paint){
  const k=pos.length/3;color.setHex(paint);
  const pane=paint===glass||paint===0x254259||paint===0x435363||paint===0x24515e||paint===0x1b3148||paint===0x839eab;
  const metal=paint===steel||paint===0xb8c4c8||paint===0x687480||paint===0xc0c4c5;
  for(const v of [a,b,c,d]){
   pos.push(v.x,v.y,v.z);rgb.push(color.r,color.g,color.b);
   finish.push(pane?1:metal?.5:0);
  }
  ix.push(k,k+1,k+2,k,k+2,k+3);
 }
 function solid(a,b,c){
  quad(...a,c);quad(...b.slice().reverse(),c);
  for(let k=0;k<4;k++){const j=(k+1)%4;quad(a[k],b[k],b[j],a[j],c)}
 }
 function beam(a,b,r,c){
  const axis=b.clone().sub(a).normalize(),u=new V().crossVectors(axis,Math.abs(axis.y)>.99?new V(1,0,0):up).setLength(r*.5);
  const v=new V().crossVectors(axis,u);
  const ring=p=>[p.clone().add(u).add(v),p.clone().sub(u).add(v),p.clone().sub(u).sub(v),p.clone().add(u).sub(v)];
  solid(ring(a),ring(b),c);
 }
 function sign(d,l,h,w,b,text,bg,fg='#fff',side=0,x=0){
  const {p}=frame(d),v=(i,j)=>p(x-i*side*w/2,h+j*b/2,l+i*(side?0:1)*w/2);
  labels.push({text,bg,fg,corners:[v(-1,-1),v(1,-1),v(1,1),v(-1,1)]});
 }
 // Lighted trim and windows share a single unlit batch.
 function lightPane(a,b,c,d,paint){
  color.setHex(paint);
  for(const p of [a,b,c,a,c,d])lit.push(p.x,p.y,p.z,color.r,color.g,color.b);
 }
 // Project bays onto an existing glazed surface, keeping mullions and
 // unoccupied rooms dark. Same elevations in the rain and at every detail.
 function suites(surface,cols,floors,seed){
  if(!night)return;
  for(let i=0;i<cols;i++)for(let j=0;j<floors;j++){
   const n=Math.abs((seed*13+i*17+j*7+i*j*11)|0);
   if(n%7===0||n%11===2)continue;
   const p=(u,v)=>surface((i+u)/cols,(j+v)/floors);
   lightPane(p(.08,.21),p(.92,.21),p(.92,.81),p(.08,.81),
     [0xd7b080,0x7fa9b8,0x506980,0xa0cadd,0xf9da9e][n%5]);
   lightPane(p(.13,.77),p(.87,.77),p(.87,.85),p(.13,.85),0xfff9e4);
  }
 }
 function glazing(p,x,h,l,w,b,z,seed){
  const rows=Math.max(1,Math.round(b/3.5));
  for(const s of [-1,1]){
   if(w>1)suites((u,v)=>p(x+(u-.5)*w,h+(v-.5)*b,l+s*(z/2+.055)),Math.ceil(w/3.4),rows,seed+s);
   if(z>1)suites((u,v)=>p(x+s*(w/2+.055),h+(v-.5)*b,l+(u-.5)*z),Math.ceil(z/3.4),rows,seed-s);
  }
 }
 function mast(d,l,h,colors,vertical=false){
  const {block}=frame(d);
  block(0,h/2,l,.12,h,.12,white);
  colors.forEach((c,k)=>{
   if(vertical)block(.5+k,h-.95,l,1,1.9,.08,c);
   else block(1.4,h-.35-k*.63,l,2.8,.64,.08,c);
  });
 }
 function nationalFlag(d,l,h,country){
  const w=country==='GB'?4.8:3.6;
  frame(d).block(0,h/2,l,.106,h,.106,white);
  sign(d,l+w/2,h-1.2,w,2.4,{country},'#fff');
 }
 function paintFlag(g,w,top,country){
  const flag=venueFlag(country);
  if(flag.length){
   g.save();g.translate(0,top);g.scale(w/36,128/24);
   for(const [fill,pts] of flag){
    g.fillStyle=fill;g.beginPath();
    for(let i=0;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1]);
    g.fill();
   }
   g.restore();return;
  }
  g.save();g.translate(0,top);g.scale(w/(country==='GB'?60:45),128/30);
  g.beginPath();g.rect(0,0,60,30);g.clip();
  function rect(c,x,y,a,b){g.fillStyle=c;g.fillRect(x,y,a,b)}
  function disc(c,x,y,r){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,7);g.fill()}
  if(country==='JP')disc('#bc002d',22.5,15,9);
  if(country==='GB'){
   const blue='#012169',crimson='#c8102e';
   rect(blue,0,0,60,30);
   for(const [x,y,s,t] of [[0,0,1,1],[60,30,-1,-1],[60,0,-1,1],[0,30,1,-1]]){
    g.save();g.translate(x,y);g.scale(s,t);g.rotate(Math.atan(.5));
    rect('#fff',-2,-3,36,6);rect(crimson,-2,s===t?0:-2,36,2);g.restore();
   }
   rect('#fff',25,0,10,30);rect('#fff',0,10,60,10);
   rect(crimson,27,0,6,30);rect(crimson,0,12,60,6);
  }
  if(country==='SG'){
   rect('#ed2939',0,0,45,15);disc('#fff',8,7.5,5.65);disc('#ed2939',10.65,7.5,5.58);
   g.fillStyle='#fff';
   for(let i=0;i<5;i++){
    const a=i*2*Math.PI/5,x=11.9+Math.sin(a)*3.43,y=7.55-Math.cos(a)*3.43;
    g.beginPath();
    for(let j=0;j<10;j++){
     const b=j*Math.PI/5,r=j%2?.62:1.44;
     g.lineTo(x+r*Math.sin(b),y-r*Math.cos(b));
    }
    g.fill();
   }
  }
  g.restore();
 }
 function lamp(d,l,h){
  const {block}=frame(d),c=point(d,l,h);
  block(0,h+.15,l,3.3,.37,1.4,slate);
  block(0,h-.1,l,3,.21,1.2,night?white:0x6e7883);
  bulbs.push(c);
 }
 function pylon(d,l,h,name){
  const {block}=frame(d);
  block(0,h*.5,l,2.5,h,3.2,slate);
  block(0,h-1,l,3,3,4,red);
  sign(d,l,h-1,4,2.6,name,'#b91825','#fff',0,-1.54);
  for(let j=0;j<9;j++)block(-1.28,h-4-j*1.38,l,.13,.47,2.45,j%3?0xe5dfd2:0xff9944);
 }
 // Instanced spectator silhouettes are baked once as strips. Only heads
 // and shoulders move, with independent phases and no per-person objects.
 const crowd=[],jerseys=[0xd6dbe1,0x2d405e,0xaf2323,0xf5ac2a,0x315766,0x292931];
 function spectators(d,side,off,y,rows,len,rise=.68,depth=1.13){
  const {p}=frame(d),stride=ctx.quality==='low'?1.24:.85;
  for(let j=0;j<rows;j++)for(let x=-len/2;x<len/2;x+=stride){
   const n=Math.floor(Math.abs(Math.sin((x+d+j*23)*23.81))*1091);
   if(n%7===0)continue;
   const foot=y+j*rise,l=side*(off+j*depth),h=foot+.58+(n%13)*.017;
   function rect(a,b,w,c){
    color.setHex(c);if(night)color.multiplyScalar(.47);
    for(const [u,v] of [[-1,a],[1,a],[1,b],[-1,a],[1,b],[-1,b]]){
     const v3=p(x+u*w,v,l);
     crowd.push(v3.x,v3.y,v3.z,color.r,color.g,color.b,n,v-foot);
    }
   }
   rect(foot,h,.238,jerseys[n%6]);rect(h,h+.227,.123,n%3?0xd89b71:0x664132);
  }
 }
 function tribune(d,side,off,rows,length,color){
  const {block,p}=frame(d),l=side*off;
  for(let k=0;k<rows;k++)block(0,-1+k*.38,l+side*k*1.14,length,4+k*.76,1.16,k%2?color:steel);
  const y=rows*.76+5;
  for(let x=-length/2;x<=length/2;x+=length/6){
   block(x,y*.5,l+side*rows,.28,y+3,.28,steel);
   beam(p(x,y+1,l+side*rows),p(x,y-.7,l-2*side),.3,white);
   beam(p(x,y-2,l+side*rows),p(x,y-.7,l-2*side),.18,steel);
  }
  quad(p(-length/2,y-.6,l-2*side),p(length/2,y-.6,l-2*side),
    p(length/2,y+1.1,l+side*(rows+2)),p(-length/2,y+1.1,l+side*(rows+2)),white);
  block(0,y-.7,l-2*side,length,.93,.46,color);
  spectators(d,side,off,1.05,rows,length-1,.76,1.14);
 }
 function sepang(){
  spectators(-87,-1,19,3.1,7,180,.72,1.22);
  glazing(frame(-90).p,95,23.6,t.WALL+20,11,3.4,11,9);
  // Tension cables converge above the centre of each scallop.
  for(let d=-204;d<36;d+=30){
   const {p,block}=frame(d);
   block(0,12,-30,.72,29,.72,white);
   // Folded fabric under the canopy, with a dark leading edge and seams.
   for(let j=-3;j<3;j++){
    const edge=(k,z)=>p(5*k,13.32+1.4*Math.cos(k*.524)+(-16-z)*.094,z);
    quad(edge(j,-16.2),edge(j+1,-16.2),edge(j+1,-28),edge(j,-28),j%2?0xb9c9c7:0xf1eee2);
    beam(edge(j,-16.2),edge(j,-28),.13,steel);
    beam(edge(j,-16.2),edge(j+1,-16.2),.21,slate);
   }
   for(let k=-1;k<=1;k++)beam(p(0,26,-30),p(15*k,14.1,-16),.19,white);
   beam(p(0,26,-30),p(0,12,-43),.37,steel);
   if(night)for(let j=0;j<2;j++){
    const y=5.5+j*3.5;
    lightPane(p(-14,y,23),p(14,y,23),p(14,y+.47,23),p(-14,y+.47,23),j?0x98d9ea:0xffefa4);
    lightPane(p(-14,13,-16),p(14,13,-16),p(14,13.24,-16),p(-14,13.24,-16),0xb3d6df);
   }
  }
  // The fan of the double-sided stand is also visible from the back straight.
  const lotus=frame(4690);
  for(let k=0;k<18;k++){
   const rim=(a,n)=>lotus.p(Math.cos(a*Math.PI/9)*n,15+(23-n)*.31+Math.sin(a*3.14)*3,-53+Math.sin(a*Math.PI/9)*n);
   for(const j of [k,k+.5])quad(rim(j,22),rim(j+.5,22),rim(j+.5,2),rim(j,2),j===k?0xfcf9ec:0xc1d7d6);
   beam(rim(k,22),rim(k,2),.38,steel);
  }
  lotus.block(0,9,-53,4,29,4,white);
  lotus.block(0,4,-53,25,11,19,glass);
  // Scalloped tensile bays with a dark truss beneath each fabric seam.
  const {p,block}=frame(-90);
  for(let j=-8;j<8;j++){
   const x=j*15;
   for(let k=0;k<6;k++){
    const edge=(n,z)=>p(x+2.5*n,13.5+2.3*Math.sin(n*Math.PI/6)+z*.32,-16-z);
    quad(edge(k,0),edge(k+1,0),edge(k+1,12),edge(k,12),k%2?0xe0dfcd:white);
    beam(edge(k,0),edge(k+1,0),.31,white);
   }
   beam(p(x,13.45,-16),p(x,16.8,-28),.49,steel);
   beam(p(x,8,-25),p(x,13.45,-16),.31,steel);
   block(x,7.3,-25,.36,15,.36,white);
   // Shading fins, mullions and open gallery in front of pit glazing.
   block(x+7,6.9,24,14.8,3.6,.32,glass);
   // Carry the projecting gallery back to the garage body at l=28.5.
   block(x+7.5,5.2,25.55,15.06,.35,7.7,white);
   block(x+7.5,1.6,26.7,15.05,6.9,4.7,slate);
   for(const bay of [2.5,7.5,12.5]){
    block(x+bay,2.2,24.3,4.64,4.3,.26,0x485667);
    block(x+bay,4.61,24.1,4.77,.32,.37,0x008b83);
   }
   block(x,1.52,23.45,.5,7.25,.65,white);
   for(let k=0;k<5;k++)block(x+k*3,6.9,23.72,.14,3.6,.23,0xb9d5dc);
   beam(p(x,4.9,23),p(x+2.8,8.9,18),.36,white);
   block(x,3.44,20,.54,10.7,.54,steel);
   block(x+7.5,9.7,19,14.8,1.06,1.4,white);
  }
  for(let d=-330;d<=250;d+=32)for(const s of [-1,1]){
   const {p,block}=frame(d);
   block(0,6,s*15.5,.24,12,.24,steel);
   beam(p(0,12,s*15.5),p(0,11.6,s*10),.21,steel);
   beam(p(0,10,s*15.5),p(0,11.6,s*11),.15,steel);
   lamp(d,s*10.5,11.5);
  }
  for(let d=-187;d<14;d+=48)sign(d,18.19,9.7,29,1.5,'SEPANG   INTERNATIONAL   CIRCUIT','#075654','#ffffff',1);
  // Separate fronds over the tropical infield beyond the pit exit.
  for(let j=0;j<106;j++){
   const d=j<38?116+j*12:j<68?4180+(j-38)*19:890+(j-68)*17;
   const l=(j%5===1?1:-1)*(left[station(d)]+8+j%4*6),h=9+j%6;
   const {p}=frame(d);if(t.clearOf(...at(station(d),l))<18)continue;
   beam(p(0,-4,l),p(1,h,l),.43,0x695742);
   for(let k=0;k<10;k++){
    const a=k*2.4+j,r=3+k%3,dx=Math.cos(a),dz=Math.sin(a);
    const tip=p(1+r*dx,h-(k%3),l+r*dz),base=p(1,h,l);
    for(const s of [-1,1])quad(base,p(1+1.8*dx+s*.6*dz,h+1,l+1.8*dz-s*.6*dx),tip,p(1+2*dx,h+1.35,l+2*dz),k%2?0x54772d:0x285834);
   }
  }
 }
 function monaco(){
  spectators(115,1,20,2.2,5,68);
  spectators(2710,-1,23,1.5,5,46);
  // Terraced hotel at Portier. Set the entire frontage above the tunnel.
  const {block}=frame(1560);
  block(5,21,0,21,21,54,0xeadbc5);
  block(-5.4,10.8,0,1,4.2,38,0xd2bda7);
  for(let k=0;k<6;k++){
   const y=13.7+k*3.3;
   block(-5.7,y,0,.6,2.85,51,glass);
   block(-7.1,y-1.3,0,4,.48,53,white);
   block(-8.9,y-.5,0,.12,.98,52,0x9daeb3);
   for(let j=-6;j<=6;j++){
    block(-7.2,y,4*j,4,3.35,.32,white);
    if((j+k)%3===0)block(-8.45,y-.34,4*j+1.9,.84,.86,2.3,0x42612a);
   }
  }
  sign(1560,0,10.55,26,2.8,'MONTE CARLO    /    PORTIER','#912334','#fff',0,-6.1);
  for(const s of [-1,1]){
   block(-5,4,s*17,3,9,5,white);
   for(let j=0;j<13;j++)block(-6.55,1+j*.58,s*17,.17,.27,4.5,steel);
  }
  // Dropped soffit follows the bend, with recessed paired strips.
  for(let d=1560;d<2100;d+=8){
   const {block}=frame(d+4);
   block(0,9.1,0,9,1,30,0x535357);
   for(const side of [-1,1]){
    block(0,8.53,side*9.1,8.65,.19,1.22,0x272d38);
    block(0,8.44,side*4.85,8.48,.16,.21,steel);
    block(0,7.78,side*13.82,8.45,.22,.4,0x443c32);
    block(0,4.28,side*14.06,8.48,.12,.24,0xe2c499);
    if(d%24===0){
     block(0,5.8,side*13.98,1.8,.86,.15,0x08775e);
     block(0,5.8,side*13.87,1.12,.12,.12,white);
    }
    block(0,3.4,side*15,1.18,10,1.2,0xb8b0a1);
    block(0,4.5,side*15.38,8.32,9,.47,0x9d968b);
   }
  }
  // Service conduits, ochre tile courses and continuous lower rub rail.
  for(let d=1560;d<2100;d+=4)for(const side of [-1,1]){
   const v=(x,h)=>point(d+x,side*14.18,h);
   for(const [a,b,c] of [[.2,1.6,slate],[1.6,1.87,0xb97739],[1.87,4.85,0xb9afa1],[4.85,7.5,0x6e6b66]])
    quad(v(0,a),v(4,a),v(4,b),v(0,b),c);
   // Warm arcs from each luminaire fade between fixtures.
   const litTile=(x,y)=>point(d+x,side*14.14,y);
   const level=(d-1560)%16;
   quad(litTile(0,4.94),litTile(4,4.94),litTile(4,7.45),litTile(0,7.45),level===0?0xb29870:level===8?0x665e55:0x897962);
   if(d%16===0)lightPane(v(0,2),v(.45,2),v(.45,3.25),v(0,3.25),0xffc473);
   const k=(x,h)=>point(d+x,side*5.6,h);
   quad(k(0,8.33),k(4,8.33),k(4,8.53),k(0,8.53),slate);
  }
  // Stacked, projecting restaurant balconies face the hairpin.
  const hotel=frame(1330);
  for(let j=-1;j<=2;j++){
   const x=48+j*3,l=13+j*13;
   if(t.clearOf(...at(station(1330),l).map((a,k)=>a+x*(k?Math.sin:Math.cos)(T[station(1330)])))<26)continue;
   hotel.block(x,1,l,11,46,13,0xd8ceb5);
   for(let k=0;k<7;k++){
    const h=2+k*3.2;
    hotel.block(x-5.6,h,l,.28,2.7,12.7,glass);
    hotel.block(x-6.32,h-1.28,l,2.8,.48,13.5,white);
    for(let n=-1;n<=1;n++){
     hotel.block(x-6.44,h,l+n*4.3,2.6,3.2,.27,white);
     if(night&&(j*3+k+n)%3===1){
      const pane=(w,b)=>hotel.p(x-5.82,h+b,l+n*4.3+2+w);
      lightPane(pane(-1.5,-1),pane(1.5,-1),pane(1.5,.89),pane(-1.5,.89),k%2?0xc29167:0xebca8a);
     }
    }
   }
   hotel.block(x-6.6,23.3,l,3.2,1,13,0xb66048);
  }
  // Wall-mounted warm pools run along the quays and up the hairpin.
  for(let d=0;d<3337;d+=29){
   if(d>=1540&&d<2110)continue;
   const i=station(d),s=d>2100&&d<2750?1:d%2?1:-1,l=s*((s<0?left:right)[i]+.82);
   const {p,block}=frame(d);
   block(0,3.8,l,.17,8.5,.17,steel);
   beam(p(0,8,l),p(0,8.7,l-3*s),.18,steel);
   block(0,8.62,l-3*s,1.54,.23,.75,slate);
   if(night){
    bulbs.push(p(0,8.42,l-3*s));
    lightPane(p(-.7,8.46,l-3.3*s),p(.7,8.46,l-3.3*s),p(.7,8.46,l-2.7*s),p(-.7,8.46,l-2.7*s),0xffe2ac);
   }
  }
  // Port Hercule. A staggered row of masts, stays and deckhouses.
  for(let d=2150;d<2450;d+=32){
   const {p,block}=frame(d),l=-left[station(d)]-15,h=13+d%9;
   if(t.clearOf(...at(station(d),l))<19)continue;
   const deck=(y,w,len,c)=>block(0,y,l,len,.36,w,c);
   const hull=(y,w,len)=>[p(-len,y,l-w),p(len*.65,y,l-w),p(len*1.34,y,l),p(-len,y,l+w)];
   solid(hull(-4,3.5,11),hull(2,4.5,12),white);
   for(let k=0;k<3;k++){
    const y=2+k*2.3,w=8-k*1.4,len=18-k*4;
    block(0,y+1,l,len,2,w,k===2?white:glass);deck(y+2.1,w+1.4,len+2,white);
    for(let j=-2;j<=2;j++)block(j*len/5,y+1,l+w/2,.17,2,.22,white);
    if(night)lightPane(p(-len/2,y+1.6,l+w/2+.15),p(len/2,y+1.6,l+w/2+.15),p(len/2,y+1.86,l+w/2+.15),p(-len/2,y+1.86,l+w/2+.15),0xffca80);
   }
   beam(p(0,8,l),p(0,h,l),.21,white);deck(9,2.2,4,slate);
   for(const s of [-1,1])beam(p(0,h,l),p(s*9,3,l),.085,white);
   mast(d,l-2,h,[red,white]);
  }
 }
 function spa(){
  // Long stepped grandstand on the descent and a second, open
  // spectator bank beyond the left turn. Leave the sightline to Raidillon.
  tribune(760,-1,31,10,94,0xb82229);
  tribune(1140,1,38,8,64,0x373d46);
  for(let j=0;j<3;j++){
   const {p}=frame(865);
   const ridge=(k,y)=>p(610+j*130,y??(64+36*j+22*Math.sin(k*.34+j)+8*Math.sin(k*1.8)),k*49);
   for(let k=-14;k<14;k++){
    if(t.clearOf(ridge(k).x,ridge(k).z)<100)continue;
    quad(ridge(k,-90),ridge(k),ridge(k+1),ridge(k+1,-90),[0x32543c,0x476759,0x5f7770][j]);
   }
  }
  // Break up the straight ridge contour with two bands of fir crowns.
  for(let row=0;row<2;row++){
   const {p}=frame(865);
   for(let k=-140;k<140;k++){
    const x=610+row*130,z=k*4.9;
    const foot=58+row*36+22*Math.sin(k*.034+row)+8*Math.sin(k*.18),tip=foot+9+5*Math.sin(k*7.13);
    if(t.clearOf(p(x,foot,z).x,p(x,foot,z).z)<105)continue;
    quad(p(x,foot-2,z-4),p(x,tip,z),p(x,tip,z),p(x,foot-2,z+4),row?0x3f5c50:0x264b38);
   }
  }
  const pits=frame(0).p;
  glazing(pits,0,5.2,-t.WALL-20,140.4,2.4,11.4,12);
  glazing(pits,-52,22.5,-t.WALL-20,9.4,2.6,9.4,19);
  // Ardennes chalet with a steep half-timbered gable, verandah and forest edge.
  const {p,block}=frame(939);
  block(0,3,-38,24,20,15,0xeee0bf);
  for(const s of [-1,1]){
   quad(p(-14,12,-38+s*9),p(14,12,-38+s*9),p(14,20,-38),p(-14,20,-38),0x434b54);
   beam(p(-13,12,-38+s*9),p(-13,20,-38),.72,white);
   quad(p(-12,12,-38+s*8),p(-12,20,-38),p(-12,20,-38),p(-12,12,-38),white);
   beam(p(-12.2,12,-38+s*6),p(-12.2,18,-38),.34,0x4e3930);
  }
  for(let k=-3;k<=3;k++){
   block(-12.14,9.5,-38+k*2,.25,4.4,1.6,glass);
   block(k*3.5,9.5,-30.4,2.8,4,.4,glass);
  }
  block(0,7,-29.4,26,.6,4,white);
  sign(939,-38,6.3,16,2.5,'EAU ROUGE','#222832','#fff',0,-12.4);
  for(let d=825;d<1200;d+=12){
   const i=station(d),l=right[i]+3,{block}=frame(d);
   for(let k=0;k<3;k++)block(0,k*.68+.28,l+k*.24,12.5,.65,1.5,k%2?0xd9cdb7:0xa89b86);
   if(d<950)mast(d,-left[i]-2,7,[0x222222,0xfed740,0xce262d],true);
  }
 }
 function silverstone(){
  for(const d of [-28,12,52,92,3950,3980])nationalFlag(d,d<120?-25:-49,14,'GB');
  tribune(47,-1,26,11,164,0x214177);
  tribune(3950,-1,52,9,115,0x405771);
  // Open airfield. Low, barrel-roofed hangars, windsocks and safety
  // aprons keep the horizon low through the fast changes of direction.
  // The airfield folds back towards Wellington Straight. Reserve the
  // whole hangar (including its doors) against every stretch of track.
  const clearance=Math.hypot(24.25,24)+Math.max(...left,...right)+t.SEG/2;
  for(const d of [3640,4050,4490,4770]){
   const i=station(d);
   for(const l of [94,152]){
    const [x,z]=at(i,l);
    if(t.clearOf(x,z)<clearance)continue;
    const {p,block}=frame(d,ctx.terrainHeightAt(x,z)-Y[i]);
    const roof=(k,x)=>p(x,6+6*Math.sin(k*Math.PI/12),l-24+4*k);
    block(0,1,l,47,10,48,0x818987);
    for(let k=0;k<12;k++){
     quad(roof(k,-24),roof(k+1,-24),roof(k+1,24),roof(k,24),0xb5b9b5);
     quad(roof(k,-23),roof(k+1,-23),p(-23,6,l-20+4*k),p(-23,6,l-24+4*k),steel);
    }
    block(-24,3,l,.5,6.7,29,slate);
   }
   const l=right[i]+5,{block}=frame(d);
   block(0,5,l,.17,13,.17,white);
   for(let k=0;k<6;k++)block(k*.67,11.6-k*.21,l,.72,1-k*.12,1-k*.12,k%2?white:0xe04217);
  }
  for(let d=3620;d<4160;d+=4){
   const i=station(d),s=t.CURV[i]<0?1:-1,w=t.width[i]+1.65;
   const limit=(s<0?left:right)[i]-1;
   if(limit<w+.5)continue;
   const edge=(j,l)=>point(j,s*l,.012+t.bank[station(j)]*s*l);
   quad(edge(d,w),edge(d,limit),edge(d+4,limit),edge(d+4,w),d%24<4?white:0x237e70);
  }
  const {p,block}=frame(25);
  // Folded aluminium skin, tall upturned leading edge and sawtooth roof.
  const folds=[[-106,25],[-84,14],[-61,12],[-33,17],[-9,12],[28,16],[54,12],[96,15]];
  for(let j=1;j<folds.length;j++){
   const [a,y]=folds[j-1],[b,h]=folds[j];
   quad(p(a,y,21),p(b,h,21),p(b,h+2,48),p(a,y+2,48),white);
   quad(p(a,y,21),p(b,h,21),p(b,10,27),p(a,10,27),j%2?0x353b48:0x565e68);
   beam(p(a,y,20.9),p(b,h,20.9),.74,white);
   beam(p(a,y-.68,21.1),p(b,h-.68,21.1),.38,red);
   for(let k=0;k<6;k++){
    const t=k/6,x=a+(b-a)*t;
    beam(p(x,y+(h-y)*t,20.8),p(x,9,26.8),.16,steel);
   }
  }
  quad(p(-106,25,21),p(-106,27,48),p(-90,1,48),p(-90,1,27),0x414653);
  for(let j=-10;j<=10;j++){
   const x=j*8.6;
   block(x,6.1,30.5,8.5,6,1,glass);
   block(x,4.1,29,8.6,.6,3,white);
   beam(p(x,4,29),p(x+3,11,25),.29,red);
   block(x,7,29.75,.19,6,.45,white);
  }
  glazing(p,78,31.5,t.WALL+26,12,5,12,31);
  block(0,-1.75,t.WALL+26,180,3.6,13.6,slate);
  // Glazed bridge across Hamilton Straight.
  const bridge=frame(113);
  suites((u,v)=>bridge.p(-3.18,9.05+2.7*v,52*u-26),17,1,45);
  bridge.block(0,10.2,0,6,4,54,slate);
  bridge.block(-3,10.4,0,.24,2.7,52,0x839eab);
  for(let j=-25;j<=25;j+=2.5){
   bridge.block(-3.24,10.4,j,.14,2.8,.12,steel);
   bridge.block(0,8.12,j,6.1,.17,.24,0x596876);
  }
  for(const y of [9,11.8])bridge.block(-3.29,y,0,.26,.21,52,white);
  for(let j=-8;j<=8;j++)beam(bridge.p(-3.25,9,j*3),bridge.p(-3.25,11.8,j*3+(j%2?3:-3)),.21,white);
  bridge.block(0,12.3,0,7,.42,54,white);
  for(const s of [-1,1])bridge.block(0,4,s*24,5,9,3,steel);
  sign(113,0,10.5,21,2.9,'SILVERSTONE','#182435','#fff',0,-3.52);
 }
 function eifel(){
  // Concrete segment boundaries, outer red-white rail markers, timber
  // retaining steps and camp flags at the rim of the Karussell.
  for(let d=16264;d<16410;d+=4){
   const i=station(d),l=right[i]+1.4,{p,block}=frame(d);
   const floor=(x,z)=>p(x,t.bank[i]*z+.056,z);
   quad(floor(0,-t.width[i]+.33),floor(0,1.4),floor(.074,1.4),floor(.074,-t.width[i]+.33),0x363932);
   for(let k=0;k<4;k++)block(0,k*.55,l+k*.5,4.2,.58,1.6,k%2?0x665641:0x514736);
   if(d%16===0)block(0,1.64,l-.96,.36,2.5,.45,white);
   // Paired inner patches stay flush with the existing concrete.
   for(const z of [-3.85,-2.25]){
    const a=.18+.08*Math.sin(d*37);
    quad(floor(.3,z-a),floor(3.5,z-a*.55),floor(3.5,z+a),floor(.3,z+a*.74),d%8?0x5b5751:0x625d55);
   }
   if(d%32===0)mast(d,l+4,8,[0x15181a,red,0xffcd31]);
  }
  for(let d=-100;d<195;d+=36){
   const {p,block}=frame(d);
   block(0,11.7,16,36,2.15,9,steel);
   block(0,16,16,36,7,9,glass);
   for(let j=0;j<5;j++)beam(p(-18+j*8,12,11.3),p(-14+j*8,19,11.3),.32,white);
   block(0,19.7,16,36,.64,12,white);
   mast(d,13,23,[0x121518,red,0xffca2c]);
  }
  for(let d=-96;d<=192;d+=24)glazing(frame(d).p,0,9,20,24.1,2.8,16,d+1);
  // Suspension fans on the main tribune and a round race-control turret.
  for(let d=-96;d<=210;d+=48){
   const {p,block}=frame(d);
   block(0,10,-27,.71,23,.71,0xe5ac42);
   for(let j=-3;j<=3;j++){
    beam(p(0,21,-27),p(j*8,11,-13),.123,white);
    beam(p(j*8,11,-13),p(j*8,10.6,-28),.31,steel);
   }
   block(0,10.9,-13,48,.93,.48,0xe3af44);
   block(0,5,-26,47,10,1,slate);
   for(const x of [-18,-6,6,18]){
    block(x,3,11.9,11.6,5.5,.6,0x435363);
    block(x,6.6,11.8,11.6,1.65,.4,0xd2d4d6);
    block(x,7.8,11.6,11.8,.56,.73,red);
    for(const dx of [-4,0,4])block(x+dx,9.3,11.7,.26,2.74,.49,white);
   }
   block(0,1,-12,48,1.4,1,0x454c52);
  }
  const {p}=frame(13);
  for(let j=0;j<18;j++){
   const arc=(n,h,r)=>p(r*Math.cos(n*Math.PI/9),h,23+r*Math.sin(n*Math.PI/9));
   for(const [lo,hi,r,c] of [[9,19,7,white],[19,20,9,red],[20,26,8,glass],[26,27,9,white],[27,28,7,slate]])
    quad(arc(j,lo,r),arc(j,hi,r),arc(j+1,hi,r),arc(j+1,lo,r),c);
   suites((u,v)=>arc(j+u,20+6*v,8.12),1,2,j);
   beam(arc(j,20,8),arc(j,26,8),.24,white);
  }
  sign(13,23,16,13,3,'NÜRBURGRING','#15171e','#fff',0,-7.5);
  // Ring racer rails above the paddock, with lattice bents.
  const track=frame(96);
  for(let j=-8;j<9;j++){
   const rail=(n,l)=>track.p(n*12,19+11*Math.cos(n*.34),l);
   for(const l of [-34,-37])beam(rail(j,l),rail(j+1,l),.56,0x537994);
   beam(rail(j,-34),rail(j,-37),.6,steel);
   if(!(j%2))for(const k of [-1,1])beam(track.p(j*12+k*6,0,-36),rail(j,-34),.83,steel);
  }
  // Fan camps outside Brünnchen. Leave the Nordschleife unlit.
  for(let j=0;j<18;j++){
   const d=18366+j*13,l=right[station(d)]+7;
   if(t.clearOf(...at(station(d),l))<14)continue;
   const {p,block}=frame(d);
   block(0,1.2,l,8,5.6,4,white);block(0,3,l-2.1,6,.87,.2,glass);
   for(const s of [-1,1])quad(p(-5,4,l+3*s),p(5,4,l+3*s),p(5,5,l),p(-5,5,l),j%2?red:white);
   if(j%3===0)mast(d,l+2,10,[0x171717,red,0xf5ba26]);
  }
 }
 function suzuka(){
  // Open grandstand at the exit of the Esses, and the roller coaster
  // behind the wheel seen from the run to the Casio Triangle.
  tribune(1290,-1,34,7,68,0x408358);
  const park=frame(5490);
  for(let k=-14;k<13;k++){
   const rail=(j,z)=>park.p(j*10,16+8*Math.sin(j*.52)+4*Math.cos(j*.86),-161+z+16*Math.cos(j*.41));
   for(const z of [-1,1])beam(rail(k,z),rail(k+1,z),.47,0x028986);
   if(k%2===0)for(const z of [-1,1])beam(rail(k,0),park.p(k*10+z*5,-8,-161+16*Math.cos(k*.41)),.86,white);
  }
  for(const d of [6,64,130,926,990,1080])nationalFlag(d,d<200?15:-left[station(d)]-7,d<200?18:10,'JP');
  const bridge=frame(4930);
  for(let x=-17;x<19;x+=3){
   bridge.block(x,-1.31,0,.25,.4,16.7,0x33444b);
   for(const side of [-1,1]){
    bridge.block(x,-1.12,8.62*side,.51,.69,.24,0x5c9589);
    bridge.block(x,-1.42,8.66*side,.59,.1,.38,white);
   }
  }
  for(const s of [-1,1]){
   bridge.block(0,-.6,s*8.98,42,1,.28,0x207058);
   bridge.block(0,-1.11,s*8.97,42,.18,.4,white);
   for(let j=-20;j<=20;j+=4)bridge.block(j,-.63,s*9.17,.23,1,.18,white);
   // Outward facing fascia is read from the lower track.
   sign(4930,s*9.24,-.59,14,.91,'SUZUKA   •   JAPAN','#126047','#fff',-s);
  }
  // Projecting white V2 decks and the stacked red-and-white pit fascia.
  for(let d=-96;d<=192;d+=24){
   const {p,block}=frame(d);
   for(const x of [-8,8]){
    block(x,5,-26,.87,14,.85,steel);
    beam(p(x,2,-26),p(x,10,-15),.52,steel);
   }
   block(0,10.6,-23,24,2,18,slate);
   block(0,15.3,-29,24,9,12,glass);
   block(0,12.1,-23,24,.94,10,white);
   block(0,19.6,-23,24.2,1.3,20,white);
   block(0,18.6,-23,24,.62,18,steel);
   for(let k=-10;k<=10;k+=4)block(k,15.7,-22.9,.22,7,.6,white);
   beam(p(-9,10,-21),p(-9,19,-14),.45,white);
   block(0,11.3,21,23.8,1.2,17,white);
   if(d>=-24)block(0,4.2,12.36,23.9,.84,.41,white);
   if(d>=-24)for(const x of [-8,0,8]){
    block(x,2.2,12.53,7.6,3.5,.25,0x4a5058);
    block(x-3.9,2.2,12.41,.43,4.4,.57,white);
   }
   block(0,9.2,11.8,23.4,2.65,.3,glass);
   block(0,7.6,11.8,24,.6,1,red);
   for(let x=-9;x<=9;x+=6)block(x,9,11.6,.25,3,.37,white);
   if(d%48===0)sign(d,11.18,6.45,22,1.85,'SUZUKA   CIRCUIT','#bc1628','#fff',1);
  }
  const {block}=frame(-43);
  block(0,15,22,5,10,15,steel);block(0,21,22,5,8,18,slate);
  sign(-43,22,21,17,6,'SUZUKA','#db172d','#fff',0,-2.6);
  pylon(142,-15,24,'LAP');
  // Tiered spectator banks along the Esses.
  for(let d=980;d<1490;d+=24){
   const l=-left[station(d)]-7;
   if(t.clearOf(...at(station(d),l))<16)continue;
   const {block}=frame(d);
   for(let j=0;j<6;j++)block(0,j*.4-.45,l-j*2,24,2+j*.8,2.1,j%2?0x619442:0x78a64b);
   const {p}=frame(d);
   block(0,5,l-9,.12,10,.12,white);
   block(1.4,9,l-9,2.8,1.9,.08,white);
   for(let j=0;j<12;j++){
    const rim=a=>p(1.4+.56*Math.cos(a*Math.PI/6),9+.56*Math.sin(a*Math.PI/6),l-8.95);
    quad(rim(j),rim(j+1),p(1.4,9,l-8.95),p(1.4,9,l-8.95),red);
   }
  }
 }
 function singapore(){
  for(const d of [-18,20,58,100,155])nationalFlag(d,21,17,'SG');
  spectators(48,1,14.5,3.05,6,153,.76,1.32);
  // Two-level hospitality loggias, shade fins and roof marquees.
  for(let d=-96;d<=348;d+=12){
   const {p,block}=frame(d);
   block(0,12.9,-19.4,12.1,2.4,2,0xb6c3cc);
   for(const y of [5,8.7]){
    block(0,y,-20.5,12,.26,4.4,white);
    block(0,y+.5,-18.4,12,.9,.2,glass);
    block(0,y+1.02,-18.4,12,.14,.19,white);
   }
   for(const x of [-5,0,5])beam(p(x,4.6,-21),p(x,12.1,-18.6),.31,white);
   if(d%24===0){
    for(const s of [-1,1])quad(p(-12,14.5,-25+6*s),p(12,14.5,-25+6*s),p(7,17.9,-25),p(-7,17.9,-25),white);
   }
   const l=right[station(d)]+5;
   block(0,7,l+7.6,.8,1,16,0xa6b1b7);
   for(let k=0;k<12;k++)block(0,2.93+k*.76,l+k*1.32,1.46,.42,1.33,0xb6babe);
   block(0,13,l+15.8,12,.5,1.2,white);
  }
  // Stand canopy, front fascia and cantilevered tie rods.
  for(let d=-84;d<=336;d+=24){
   const {p,block}=frame(d),l=right[station(d)]+5;
   block(0,15.8,l+15.4,.52,6.5,.72,white);
   beam(p(0,18.6,l+15.4),p(0,15.1,l+1.5),.22,steel);
   beam(p(0,15.1,l+1.5),p(0,14,l+15.4),.26,white);
   quad(p(-12,15,l+1),p(12,15,l+1),p(12,14,l+18),p(-12,14,l+18),0xf0f2ee);
   block(0,15,l+1,24.1,.49,.29,red);
   if(night)lightPane(p(-11,14.71,l+.82),p(11,14.71,l+.82),p(11,14.95,l+.82),p(-11,14.95,l+.82),0xffefe3);
  }
  // Diagonal wall ties and landing rails on the back of the temporary stand.
  for(let d=-95;d<=348;d+=24){
   const {block,p}=frame(d),l=right[station(d)]+5;
   beam(p(-10,1,l+15),p(10,12.5,l+15),.45,steel);
   for(let j=0;j<12;j++)block(0,3.75+j*.76,l+j*1.32,.12,1.35,.13,white);
   beam(p(0,4.44,l),p(0,12.8,l+14.5),.15,white);
  }
  // Split-leg support for the pit building's cantilevered sign.
  for(const d of [-76,92,248]){
   const {p,block}=frame(d);
   block(0,17,-17.5,49,6.6,3,slate);
   for(const x of [-19,19])beam(p(x,9,-21),p(x,18,-17),1.4,white);
   sign(d,-15.9,17,46,5,'S I N G A P O R E     •     GRAND PRIX','#141f35','#ffd891',-1);
  }
  // Continuous lattice service rail over the lights along the straight.
  for(let d=-108;d<372;d+=12)for(const s of [-1,1]){
   const {p,block}=frame(d),l=s*4.7;
   block(0,11.6,l,12.2,.16,.3,steel);
   block(0,10.95,l,12.2,.15,.27,steel);
   for(let k=-6;k<6;k+=2)beam(p(k,10.9,l),p(k+2,11.6,l),.1,steel);
  }
 }
 const build={sepang,monaco,spa,silverstone,nurburgring24h:eifel,suzuka,singapore}[id];
 if(ctx.gp)buildVenue(ctx,{frame,point,quad,beam,solid,sign,lightPane,suites,lamp,pylon,tribune,spectators});
 else if(build)build();
 else return;
 // Break the bare sky line behind the GP paddocks. These distant ridges
 // stay outside the bounding box of the entire course.
 if(id==='nurburgring24h'||id==='suzuka'){
  const eifel=id==='nurburgring24h';
  const h=Y[0],r=650;
  for(const sign of [-1,1]){
   const ridge=(k,base)=>{
    const x=(t.BX[0]+t.BX[1])*.5+k*100;
    const z=(sign>0?t.BZ[1]:t.BZ[0])+sign*r;
    return new V(x,h+(base?-500:(eifel?166:76)+31*Math.sin(k*.63)+17*Math.sin(k*1.46)),z);
   };
   for(let k=-65;k<65;k++)quad(ridge(k,true),ridge(k,false),ridge(k+1,false),ridge(k+1,true),eifel?0x305447:0x516d66);
  }
 }
 // Bake the same pit fixtures into the stand, supports and glazing.
 if(night&&id==='sepang'){
  for(let i=0;i<pos.length;i+=3){
   let peak=0;
   for(const p of bulbs){
    const d=(p.x-pos[i])**2+(p.y-pos[i+1])**2+(p.z-pos[i+2])**2;
    if(d<1700)peak=Math.max(peak,1/(1+d/185));
   }
   rgb[i]*=1+peak*1.65;rgb[i+1]*=1+peak*1.9;rgb[i+2]*=1+peak*2.1;
  }
 }
 const geometry=new G.BufferGeometry();
 geometry.setAttribute('position',new G.Float32BufferAttribute(pos,3));
 geometry.setAttribute('color',new G.Float32BufferAttribute(rgb,3));
 geometry.setIndex(ix);geometry.computeVertexNormals();
 // One physically based material for the entire architecture batch. The
 // finish attribute distinguishes brushed metal, glass and rough masonry.
 geometry.setAttribute('finish',new G.Float32BufferAttribute(finish,1));
 const material=new G.MeshStandardMaterial({vertexColors:true,side:G.DoubleSide,roughness:.86});
 material.customProgramCacheKey=()=>night?'venue-night':'venue-day';
 material.onBeforeCompile=shader=>{
  shader.vertexShader='attribute float finish; varying float coating;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\ncoating=finish;');
  shader.fragmentShader='varying float coating;\n'+shader.fragmentShader
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(.86,.19,coating);')
   .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=.58*(1.-abs(coating*2.-1.));')
   .replace('#include <tonemapping_fragment>',`
    if(coating>.01){
     vec3 refl=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
     float skyMix=smoothstep(-.23,.35,refl.y);
     float edge=pow(max(0.,1.-abs(dot(normalize(vViewPosition),normal))),3.);
     vec3 skyTint=${night?'mix(vec3(.08,.12,.17),vec3(.2,.27,.42),skyMix)':'mix(vec3(.17,.23,.24),vec3(.58,.76,.89),skyMix)'};
     gl_FragColor.rgb=mix(gl_FragColor.rgb,skyTint,coating*(.23+.36*edge));
    }
    #include <tonemapping_fragment>`);
 };
 if(ctx.gp||id==='silverstone')ctx.surface(geometry);
 const landmark=new G.Mesh(geometry,material);landmark.name=id+' architecture';
 landmark.receiveShadow=true;scene.add(landmark);disposeList.push(geometry,material);
 if(labels.length){
  const pts=[],uv=[],indices=[];
  const atlas=tex(1024,128*labels.length,(g,w)=>{
   labels.forEach(({corners,bg,fg,text},i)=>{
    g.fillStyle=bg;g.fillRect(0,i*128,w,128);
    g.fillStyle=fg;g.font='800 79px Arial';g.textAlign='center';g.textBaseline='middle';
    if(text.country)paintFlag(g,w,i*128,text.country);
    else g.fillText(text,w/2,i*128+66,w-46);
    const k=pts.length/3;
    corners.forEach((p,j)=>{pts.push(p.x,p.y,p.z);uv.push(j===1||j===2?1:0,1-(i+(j<2?.98:.02))/labels.length)});
    indices.push(k,k+1,k+2,k,k+2,k+3);
   });
  });
  const panel=new G.BufferGeometry();
  panel.setAttribute('position',new G.Float32BufferAttribute(pts,3));
  panel.setAttribute('uv',new G.Float32BufferAttribute(uv,2));panel.setIndex(indices);
  const paint=new G.MeshBasicMaterial({map:atlas,side:G.DoubleSide,color:night?0xbcc9de:0xffffff});
  scene.add(new G.Mesh(panel,paint));disposeList.push(panel,paint);
 }
 if(lit.length){
  const glow=new G.BufferGeometry(),data=new G.InterleavedBuffer(new Float32Array(lit),6);
  glow.setAttribute('position',new G.InterleavedBufferAttribute(data,3,0));
  glow.setAttribute('color',new G.InterleavedBufferAttribute(data,3,3));
  const mat=new G.MeshBasicMaterial({vertexColors:true,side:G.DoubleSide});
  scene.add(new G.Mesh(glow,mat));disposeList.push(glow,mat);
 }
 if(crowd.length){
  const geo=new G.BufferGeometry(),buf=new G.InterleavedBuffer(new Float32Array(crowd),8);
  geo.setAttribute('position',new G.InterleavedBufferAttribute(buf,3,0));
  geo.setAttribute('color',new G.InterleavedBufferAttribute(buf,3,3));
  geo.setAttribute('motion',new G.InterleavedBufferAttribute(buf,2,6));
  const mat=new G.MeshBasicMaterial({vertexColors:true,side:G.DoubleSide});
  const phase={value:0};
  mat.onBeforeCompile=shader=>{
   shader.uniforms.phase=phase;
   shader.vertexShader='attribute vec2 motion; uniform float phase;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n transformed.y+=.094*motion.y*sin(motion.x+phase*(.8+fract(motion.x*.29)));');
  };
  // Keep the stands themselves as landmarks. Skip subpixel spectators
  // outside both drivers' ranges, including when drawing the second view.
  if(ctx.gp||id==='silverstone')ctx.surface(geo,ctx.quality==='low'?330:550);
  const fans=new G.Mesh(geo,mat);fans.name='Spectators';fans.layers.set(1);
  fans.onBeforeRender=()=>{if(CircuitFX.enabled('crowd'))phase.value=clock*3};
  scene.add(fans);disposeList.push(geo,mat);
 }
 lightCircuit(ctx,bulbs);
}

// Bake irradiance at the two road edges from the actual fixture positions.
// Interpolation follows the banked ribbon and costs no shadow or light passes.
function lightCircuit(ctx,bulbs){
 const {THREE:G,scene,asphalt,track:t,night,mapDef:{id},disposeList,tex}=ctx;
 const lamps=[...(ctx.lamps||[]),...bulbs];
 if(!lamps.length||!asphalt)return;
 const tunnel=id==='monaco',warm=tunnel?0xffdda4:0xe3f5ff;
 asphalt.userData.fixtures=lamps.length;
 if(night){
  const glow=tex(64,64,g=>{
   const q=g.createRadialGradient(32,32,0,32,32,32);
   for(const [f,c] of [[0,'#fff'],[.075,'#fffffff5'],[.16,'#effbff9f'],[.33,'#bbdfff34'],[1,'#96bfff00']])q.addColorStop(f,c);
   g.fillStyle=q;g.fillRect(0,0,64,64);
  });
  const geo=new G.BufferGeometry(),points=[];
  for(const l of lamps)points.push(l.x,l.y-.26,l.z);
  geo.setAttribute('position',new G.Float32BufferAttribute(points,3));
  const glowMat=new G.PointsMaterial({map:glow,color:warm,size:tunnel?3.2:8,transparent:true,depthWrite:false,blending:G.AdditiveBlending});
  const halos=new G.Points(geo,glowMat);halos.name='Circuit lights';
  scene.add(halos);disposeList.push(geo,glowMat);
 }
 if(!night&&!tunnel)return;
 const {N,station,at,width}=t,levels=new Float32Array(N*2),a=station(1560),b=station(2100);
 for(let i=0;i<N;i++){
  // Smooth adaptation at the portals, independent of tyre exposure.
  const inside=tunnel?Math.max(0,Math.min(1,(i-a+2)/5,(b-i+2)/5)):0;
  for(let j=0;j<2;j++){
   const [x,z]=at(i,width[i]*(j?1:-1));
   let peak=0,spill=0;
   if(night)for(const lamp of lamps){
    const r2=(x-lamp.x)**2+(z-lamp.z)**2;
    if(r2<3600){
      const energy=1/(1+r2/(lamp.y-t.Y[i]>20?1040:310));
      spill+=energy*energy;peak=Math.max(peak,energy);
    }
   }
   peak=peak*.8+.2*Math.min(1,Math.sqrt(spill*.51));
   levels[i*2+j]=tunnel?inside*(night?1.05*peak:-.29)+(1-inside)*peak*1.18:peak*(id==='singapore'?1.48:1.68);
  }
 }
 const values=new Float32Array(6*N);
 for(let i=0;i<N;i++){
  const l=i*2,n=(l+2)%(2*N);
  values.set([levels[l],levels[l+1],levels[n+1],levels[l],levels[n+1],levels[n]],6*i);
 }
 const {geometry,material}=asphalt;
 geometry.setAttribute('fixture',new G.BufferAttribute(values,1));
 const previous=material.onBeforeCompile,cacheKey=material.customProgramCacheKey();
 material.customProgramCacheKey=()=>cacheKey+'-fixtures-'+id;
 material.onBeforeCompile=function(shader,renderer){
  previous.call(this,shader,renderer);
  shader.vertexShader='attribute float fixture; varying float lux;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlux=fixture;');
  const tint=tunnel?'vec3(1.,.84,.64)':'vec3(.89,.965,1.)';
  shader.fragmentShader='varying float lux;\n'+shader.fragmentShader.replace('#include <envmap_fragment>',
   'outgoingLight *= 1.+min(0.,lux); outgoingLight+=diffuseColor.rgb*max(0.,lux)*'+tint+';\n#include <envmap_fragment>');
 };
}
