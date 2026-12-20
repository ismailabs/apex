'use strict';
// Build static landmark meshes in station coordinates. No physics or collision
// geometry here. One indexed colour batch, one sign atlas and optional lamps.
function buildTrackside(ctx){
 const {THREE:G,track:t,mapDef:{id},scene,tex,night,disposeList}=ctx;
 const {station,at,T,Y,left,right}=t;
 const steel=0x626d79,white=0xf1eee4,slate=0x27323e,glass=0x38586d,red=0xc8272b;
 const pos=[],rgb=[],ix=[],labels=[],bulbs=[],color=new G.Color();
 const V=G.Vector3,up=new V(0,1,0);
 function point(d,l,h,x=0){
  const i=station(d),[a,b]=at(i,l);
  return new V(a+x*Math.cos(T[i]),Y[i]+h,b+x*Math.sin(T[i]));
 }
 // Exact longitudinal spacing even on sections sampled every four metres.
 function frame(d){
  const p=(x,h,l)=>point(d,l,h,x);
  function block(x,h,l,w,b,z,c){
   const layer=y=>[p(x-w/2,y,l-z/2),p(x+w/2,y,l-z/2),p(x+w/2,y,l+z/2),p(x-w/2,y,l+z/2)];
   solid(layer(h-b/2),layer(h+b/2),c);
  }
  return {p,block};
 }
 function quad(a,b,c,d,paint){
  const k=pos.length/3;color.setHex(paint);
  for(const v of [a,b,c,d]){pos.push(v.x,v.y,v.z);rgb.push(color.r,color.g,color.b)}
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
 function mast(d,l,h,colors,vertical=false){
  const {block}=frame(d);
  block(0,h/2,l,.12,h,.12,white);
  colors.forEach((c,k)=>{
   if(vertical)block(.5+k,h-.95,l,1,1.9,.08,c);
   else block(1.4,h-.35-k*.63,l,2.8,.64,.08,c);
  });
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
 function sepang(){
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
   block(x+7,5.2,23.2,15,.35,3,white);
   for(let k=0;k<5;k++)block(x+k*3,6.9,23.72,.14,3.6,.23,0xb9d5dc);
   beam(p(x,4.9,23),p(x+2.8,8.9,18),.36,white);
   block(x,4.1,20,.54,8.4,.54,steel);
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
  for(let j=0;j<29;j++){
   const d=186+j*12,l=-left[station(d)]-7-j%3*3,h=8+j%5;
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
    block(0,3.4,side*15,1.18,10,1.2,0xb8b0a1);
    block(0,4.5,side*15.38,8.32,9,.47,0x9d968b);
   }
  }
  // Port Hercule. A staggered row of masts, stays and deckhouses.
  for(let d=2230;d<2420;d+=24){
   const {p,block}=frame(d),l=right[station(d)]+14,h=14+d%9;
   if(t.clearOf(...at(station(d),l))<19)continue;
   block(0,.8,l,17,3.8,6,white);block(1,3,l,9,1.7,5,glass);
   block(1,4,l,11,.5,6,white);beam(p(0,4,l),p(0,h,l),.15,white);
   for(const s of [-1,1])beam(p(0,h,l),p(s*8,2,l),.06,steel);
  }
 }
 function spa(){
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
  // Deepen the tree line without a new vegetation draw call.
  for(let j=0;j<155;j++){
   const d=815+j*3,l=right[station(d)]+11+(j*17%24),{p}=frame(d);
   if(t.clearOf(...at(station(d),l))<18)continue;
   const h=10+j*23%12;
   for(let k=0;k<5;k++){
    const edge=a=>p(3.35*Math.cos(a*1.257),-3,l+3.35*Math.sin(a*1.257));
    quad(edge(k),p(0,h,l),p(0,h,l),edge(k+1),[0x184130,0x2e5335,0x21442b][j%3]);
   }
  }
 }
 function silverstone(){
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
  // Glazed bridge across Hamilton Straight.
  const bridge=frame(113);
  bridge.block(0,10.2,0,6,4,54,slate);
  bridge.block(-3,10.4,0,.24,2.7,52,0x839eab);
  for(let j=-8;j<=8;j++)beam(bridge.p(-3.25,9,j*3),bridge.p(-3.25,11.8,j*3+(j%2?3:-3)),.21,white);
  bridge.block(0,12.3,0,7,.42,54,white);
  for(const s of [-1,1])bridge.block(0,4,s*24,5,9,3,steel);
  sign(113,0,10.5,21,2.9,'SILVERSTONE','#182435','#fff',0,-3.52);
 }
 function eifel(){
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
 if(!build)return;
 build();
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
 const geometry=new G.BufferGeometry();
 geometry.setAttribute('position',new G.Float32BufferAttribute(pos,3));
 geometry.setAttribute('color',new G.Float32BufferAttribute(rgb,3));
 geometry.setIndex(ix);geometry.computeVertexNormals();
 const material=new G.MeshLambertMaterial({vertexColors:true,side:G.DoubleSide});
 const landmark=new G.Mesh(geometry,material);landmark.name=id+' architecture';
 landmark.receiveShadow=true;scene.add(landmark);disposeList.push(geometry,material);
 if(labels.length){
  const pts=[],uv=[],indices=[];
  const atlas=tex(1024,128*labels.length,(g,w)=>{
   labels.forEach(({corners,bg,fg,text},i)=>{
    g.fillStyle=bg;g.fillRect(0,i*128,w,128);
    g.fillStyle=fg;g.font='italic 800 79px Arial';g.textAlign='center';g.textBaseline='middle';
    g.fillText(text,w/2,i*128+66,w-46);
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
   let peak=0;
   if(night)for(const lamp of lamps){
    const r2=(x-lamp.x)**2+(z-lamp.z)**2;
    if(r2<3600)peak=Math.max(peak,1/(1+r2/(lamp.y-t.Y[i]>20?1040:310)));
   }
   levels[i*2+j]=tunnel?inside*(night?1.05*peak:-.39):peak*(id==='singapore'?1.48:1.68);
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
