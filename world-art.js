// Original procedural models. A prototype is shared by all cells at a given
// level. Geometry is Y-up, with the long axis of buildings along the street.
const WorldArt=(()=>{
 const tau=2*Math.PI,{cos,sin}=Math;
 // Power-of-two tiles with independent albedo, slope and wear channels.
 // The noise wraps at each octave before mipmaps are generated.
 function textures(THREE){
  let seed=2397;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const size=1024,field=new Float32Array(size*size),bytes=new Uint8Array(field.length*4);
  for(let n=8;n<=size;n*=2){
   const grid=Float32Array.from({length:n*n},()=>rand()-.5);
   const scale=n/size,weight=n===size?1:n>128?.56:.23;
   for(let y=0;y<size;y++){
    const j=y*scale|0,v=y*scale-j,k=(j+1)%n*n;
    for(let x=0;x<size;x++){
     const i=x*scale|0,u=x*scale-i,h=(i+1)%n;
     field[y*size+x]+=weight*((1-v)*(grid[j*n+i]*(1-u)+grid[j*n+h]*u)+v*(grid[k+i]*(1-u)+grid[k+h]*u))
    }
   }
  }
  for(let i=0;i<field.length;i++){
   const h=field[i],x=i%size,y=i-x;
   bytes[i*4]=Math.max(0,Math.min(255,129+h*106));
   bytes[i*4+1]=128+(field[y+(x+1)%size]-h)*51;
   bytes[i*4+2]=128+(field[(i+size)%field.length]-h)*51;
   bytes[i*4+3]=Math.max(0,Math.min(255,180+h*69))
  }
  function texture(data,n){
   const map=new THREE.DataTexture(data,n,n,THREE.RGBAFormat);
   map.wrapS=map.wrapT=THREE.RepeatWrapping;map.generateMipmaps=true;
   map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;
   map.anisotropy=4;map.needsUpdate=true;return map
  }
  const glass=new Uint8Array(512*512*4);
  for(let row=0;row<8;row++)for(let col=0;col<16;col++){
   const tint=.7+rand()*.32,blind=rand()<.19?rand()*48:-1;
   for(let y=0;y<64;y++)for(let x=0;x<32;x++){
    const i=((row*64+y)*512+col*32+x)*4;
    const frame=x<2||y<3||y===11,light=frame?(x===1||y===1?202:50):
     y<10?86:y>63-blind?158:tint*(148+y*.73)+9*Math.sin(col*.4);
    glass[i]=light;glass[i+1]=light;glass[i+2]=light;glass[i+3]=frame?0:220
   }
  }
  // Kept in the same atlas at each LOD so the silhouette survives a swap.
  const blade=new Uint8Array(512*512*4);
  for(let y=0;y<512;y++)for(let x=0;x<512;x++){
   const i=(y*512+x)*4,t=x/512,v=Math.abs(y-256)/256;
   const leaf=t-.094*v-.03*v*v,band=leaf*48;
   const vein=.85+.11*sin(Math.floor(band)*8.8)+.08*(rand()-.5);
   const extent=vein*Math.pow(Math.max(0,sin(Math.PI*leaf)),.62);
   const edge=band-Math.floor(band);
   const visible=v<.035||leaf>0&&v<extent&&edge>.06+v*.27&&edge<.98-v*.18;
   const light=(v<.04?1:.74+.17*edge+.08*sin(band*6.28))*vein;
   blade[i]=Math.min(255,light*260);blade[i+1]=Math.min(255,light*245);
   blade[i+2]=Math.min(255,light*204);blade[i+3]=visible?255:0
  }
  // Paint a softly shaded density field from overlapping ellipsoids.
  // Red stores optical depth, green holds the light-facing gradient.
  const puffs=new Uint8Array(256*256*4),depth=new Float32Array(256*256);
  for(let k=0;k<168;k++){
   const u=(rand()-.5)*153,v=(rand()-.5)*(106-.69*Math.abs(u));
   const r=6+rand()**2*38,cx=128+u,cy=113+v+17*cos(u*.062);
   for(let y=Math.max(0,Math.floor(cy-r));y<=cy+r&&y<256;y++)for(let x=Math.max(0,Math.floor(cx-r));x<=cx+r&&x<256;x++){
    const d=1-((x-cx)**2+(y-cy)**2)/(r*r);
    if(d>0)depth[y*256+x]+=d*d*.65
   }
  }
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
   const k=y*256+x,i=k*4,weight=Math.min(1,Math.min(x,y,255-x,255-y)/13);
   const v=depth[k],shade=v-(depth[k+511]||0),detail=field[y*1024+x];
   puffs[i]=Math.min(255,v*182);
   puffs[i+1]=Math.min(255,Math.max(0,34+y*.78+shade*202+detail*9));
   puffs[i+2]=Math.max(0,Math.min(255,147+detail*51));
   puffs[i+3]=Math.min(255,Math.max(0,(1-Math.exp(-v*1.6))*(1+detail*.095)*255*weight))
  }
  const petals=new Uint8Array(64*64*4);
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
   const i=(y*64+x)*4,u=(x-32)/32,v=(y-32)/32;
   const a=1-u*u-(v-.2*u*u)**2*1.32;
   petals[i]=255;petals[i+1]=Math.max(88,215+v*48);petals[i+2]=212+32*v;petals[i+3]=a>.05&&v<.57+Math.abs(u)*1.5?255:0
  }
  // Clusters of leaves share a cutout atlas with an opaque strip of
  // fissured bark. Keep a gutter so filtered edges never show a box.
  const canopy=new Uint8Array(512*512*4);
  for(let y=0;y<512;y++)for(let x=256;x<381;x++){
   const i=(y*512+x)*4,u=x+5*sin(.033*y+x*.1)+2*sin(.084*y+x);
   const f=.6+.24*sin(u*.31)+.11*cos(u*1.7)+rand()*.15;
   const b=Math.min(255,238*f);
   canopy[i]=b;canopy[i+1]=b*.93;canopy[i+2]=b*.88;canopy[i+3]=255
  }
  function leaf(x,y,c){
   const i=(y*512+x)*4;
   canopy[i]=c;canopy[i+1]=c;canopy[i+2]=c;canopy[i+3]=255
  }
  // Broken silhouettes with small sprays of individually shaded leaves.
  for(let k=0;k<94;k++){
   const a=rand()*tau,r=rand()**.58*(.85+.11*cos(7*a));
   const x=127+101*r*cos(a),y=255+211*r*sin(a);
   for(let j=0;j<39;j++){
    const b=rand()*tau,d=rand()**.6,u=x+24*d*cos(b),v=y+52*d*sin(b);
    const rad=2+rand()*5.5,c=108+rand()*73+v*.15;
    for(let h=Math.floor(v-rad*1.45);h<=v+rad*1.45;h++)for(let l=Math.floor(u-rad);l<=u+rad;l++){
     if(l<2||l>250||h<2||h>509)continue;
     if((l-u)**2+(.67*(h-v)+.57*(l-u))**2<rad*rad*.61)leaf(l,h,c)
    }
   }
  }
  // A feathered fern frond in the narrow right-hand atlas strip.
  for(let y=5;y<505;y++){
   const f=y/510,u=444+Math.round(6*sin(f*6)),w=Math.floor(3-2*f);
   for(let x=u-w;x<=u+w;x++)leaf(x,y,221);
   if(y<70||y>477||y%18)continue;
   for(const sign of [-1,1]){
    const len=Math.floor(50*Math.sin(Math.PI*f)**.74);
    for(let j=0;j<len;j++){
     const h=5.7*Math.sin(Math.PI*j/len);
     for(let k=-Math.round(h);k<=h;k++)leaf(u+j*sign,Math.round(y+j*.59)+k,155+j*1.7)
    }
   }
  }
  return {canopy:texture(canopy,512),grain:texture(bytes,size),glass:texture(glass,512),palm:texture(blade,512),cloud:texture(puffs,256),petal:texture(petals,64)}
 }
 function shape(Batch,type,level){
  const g=new Batch(),near=level===0,far=level===2;
  const n=near?20:far?5:9;
  const random=(()=>{let a=387;return ()=>((a=Math.imul(a,1664525)+1013904223>>>0)/4294967296)})();
  function ring(cx,y,cz,r,h,r2,col,count=n,twist=0,jag=0){
   const p=(i,upper)=>{
    const a=i*tau/count+(upper?twist:0),rad=(upper?r2:r)*(1+jag*sin(i*tau*3/count));
    return [cx+cos(a)*rad,y+(upper?h:0),cz+sin(a)*rad]
   };
   for(let i=0;i<count;i++){
    const a=p(i,0),b=p(i+1,0),c=p(i+1,1),d=p(i,1);
    if(r2)g.quad(a,d,c,b,col);else g.tri(a,d,b,col)
   }
  }
  function crown(x,y,z,r,c){
   const rows=near?6:far?2:4;
   for(let k=0;k<rows;k++){
    const a=k*Math.PI/rows,b=(k+1)*Math.PI/rows;
    ring(x,y-r*cos(a),z,r*sin(a),r*(cos(a)-cos(b)),r*sin(b),c,n,.07,.09)
   }
  }
  function bark(){
   const from=g.uv.length/12,to=g.v.length/18;
   for(let k=from;k<to;k++){
    const u=.509+.222*((k%7)/7),v=u+.222/7;
    g.uv.push(u,.005,u,.995,v,.995,u,.005,v,.995,v,.005)
   }
  }
  function spray(x,y,z,a,r,h,lean,c,fern=false){
   const p=(i,v)=>[x+cos(a)*r*i-sin(a)*lean*v,y+h*v,z+sin(a)*r*i+cos(a)*lean*v];
   g.quad(p(-1,0),p(1,0),p(1,1),p(-1,1),c);
   const lo=fern?.75:.001,hi=fern?.998:.494;
   g.uv.push(lo,.001,hi,.001,hi,.999,lo,.001,hi,.999,lo,.999)
  }
  if(type==='paris'){
   const stone=0xe6caaa,slate=0x3b4354,rail=0x2b2a32;
   // A limestone apartment block with a broken roof slope, dormers,
   // piano nobile balcony, ironwork and striped ground-floor awnings.
   g.box([0,-2,0],22.8,21,13,stone);
   for(const y of [4.2,8,15.2,18.9])g.box([0,y,0],23.2,.32,13.5,0xffead0);
   g.box([0,22,0],19.9,.35,9.8,slate);
   for(const s of [-1,1]){
    g.quad([-11.7,19,s*6.95],[11.7,19,s*6.95],[10,22,s*5],[-10,22,s*5],slate);
    g.quad([11.7*s,19,6.95],[11.7*s,19,-6.95],[10*s,22,-5],[10*s,22,5],0x525464);
    for(let i=-3;i<=3;i++){
     const x=i*3.1;
     if(!far){
      g.box([x,19.24,s*6.06],1.43,1.72,1.06,0xdec6aa);
      g.box([x,19.46,s*6.61],.94,1.27,.05,i%3?0x483d42:0xffb551);
      if(near)g.box([x,20.97,s*6.05],1.75,.19,1.53,slate)
     }
     for(let f=0;f<4;f++){
      const y=5+f*3.54,glow=(i*13+f*5)%4;
      const glass=Math.abs(glow)===1?0xffb65a:glow?0x383543:0x604944;
      if(!near){
       const dx=.85,z=s*6.54;
       g.quad([x-dx,y,z],[x+dx,y,z],[x+dx,y+2.38,z],[x-dx,y+2.38,z],glass)
      }else{
       g.box([x,y,s*6.53],1.72,2.38,.14,glass);
       g.box([x,y+2.38,s*6.66],2.03,.16,.39,0xffdfb4);
       if(near)g.box([x,y,s*6.64],.081,2.38,.07,0xa89077)
      }
     }
    }
    for(const y of [4.57,15.13]){
     g.box([0,y,s*6.87],22.8,.17,1.18,0xffe8bf);
     g.box([0,y+.94,s*7.42],22.8,.086,.068,rail);
     if(!far)for(let x=-11;x<=11;x+=near?.4:1.25){
      const z=s*7.42;
      g.quad([x-.036,y,z],[x+.036,y,z],[x+.036,y+.96,z],[x-.036,y+.96,z],rail)
     }
    }
    for(let x=-8;x<=8;x+=8){
     g.box([x,.18,s*6.59],6.54,3.45,.2,0x35282a);
     g.box([x,.34,s*6.74],5.67,2.84,.11,x===0?0xd88746:0xffb761);
     if(near){
      g.box([x,2.3,s*6.87],5.8,.11,.16,rail);
      for(const a of [-1,1]){
       g.box([x+a*1.75,.05,s*7.84],.16,.91,.16,rail);
       g.box([x+a*1.75,.96,s*7.84],1.08,.08,.8,0xd8bba0);
       ring(x+a*1.75,1.04,s*7.84,.132,.25,.10,0xffeab4,6);
      }
     }
     const shade=x===0?0x125249:0x972439;
     g.box([x,2.84,s*7.61],6.8,.42,2.7,shade);
     if(!far)for(let j=-3;j<=3;j++){
      g.box([x+j*.91,2.81,s*7.66],.23,.47,2.73,0xffedc4);
      g.box([x+j*.91,.12,s*6.81],.08,2.73,.08,0x453234)
     }
    }
    for(let f=0;f<5;f++)for(let j=-1;j<=1;j++){
     const u=s*11.48,y=1+f*3.54,v=j*3;
     g.quad([u,y,v-.85],[u,y,v+.85],[u,y+2.27,v+.85],[u,y+2.27,v-.85],(j+f)%3?0x383644:0xffb65a)
    }
    for(let j=-1;j<=1;j++)g.box([s*8.2,21,j*1.31],.92,2.41,.92,0xae7150)
   }
  }else if(type==='linden'){
   ring(0,-1,0,.32,6,.19,0x67513c,7);
   bark();
   for(let k=0;k<(far?7:near?24:14);k++){
    const r=k<3?.72:1.98,a=k*2.4;
    spray(cos(a)*r,4+random()*2,sin(a)*r,a,2.35,4.14,.75,[0x586235,0x78883e,0x94a047][k%3])
   }
  }else if(type==='eiffel'){
   // Four splayed legs with diagonal ties, two public decks, tapering
   // cross-braced upper shaft and a narrow antenna above the lantern.
   const iron=0x8b5740,lit=0xffb64c;
   function bar(p,q,r,c=iron){
    const a=[r,0,r],b=[r,0,-r];
    const offset=(o,v,s)=>o.map((x,i)=>x+v[i]*s);
    for(const v of [a,b])g.quad(offset(p,v,1),offset(q,v,1),offset(q,v,-1),offset(p,v,-1),c)
   }
   const knots=[[0,48,7.7],[18,42,7],[50,29,5.6],[72,22,5],[101,14,4.1],[139,8.5,3.7],[188,5.6,2.6],[244,3.2,1.6]];
   for(let j=0;j<knots.length-1;j++){
    const [y,r,d]=knots[j],[v,u,h]=knots[j+1],n=Math.ceil((v-y)/(far?9:5));
    for(const sx of [-1,1])for(const sz of [-1,1]){
     const corner=(t,i,k)=>[sx*((r+d*i)*(1-t)+(u+h*i)*t),y+(v-y)*t,sz*((r+d*k)*(1-t)+(u+h*k)*t)];
     for(const a of [-1,1])for(const b of [-1,1]){
      bar(corner(0,a,b),corner(1,a,b),.3+d*.08,a===b?lit:iron)
     }
     for(let k=0;k<n;k++){
      const a=k%2?1:-1;
      for(const axis of [0,1]){
       const p=(t,s)=>axis?corner(t,1,s):corner(t,s,1);
       bar(p(k/n,a),p((k+1)/n,-a),.18+d*.056,k%3?iron:lit);
       if(!far||j<3)bar(p(k/n,-a),p((k+1)/n,a),.19+d*.038);
       bar(p(k/n,-1),p(k/n,1),.19+d*.044)
      }
     }
     if(!j)g.box([sx*r,-2,sz*r],18,5,18,0xc2a587)
    }
   }
   for(const [y,w,h] of [[49,75,4],[99,42,5],[241,14,9]]){
    g.box([0,y,0],w,h,w,iron);
    for(const f of [0,.71,1])g.box([0,y+h*f,0],w+2,.66,w+2,lit)
   }
   for(const s of [-1,1])for(const a of [0,1]){
    const p=t=>{const x=40*cos(t),z=s*(39-7*sin(t));return a?[x,10+36*sin(t),z]:[z,10+36*sin(t),x]};
    for(let j=0;j<26;j++)bar(p(j*Math.PI/26),p((j+1)*Math.PI/26),1.12,lit)
   }
   ring(0,249,0,4,9,2,lit,10);
   ring(0,258,0,1,18,.28,0xf2e1c3,8)
  }else if(type==='palm'){
   const count=near?19:far?10:14;
   for(let k=-1;k<(near?14:4);k++){
    const q=near?14:4;
    ring(0,k/q,0,.028-k/q*.012,1/q+.001,.024-k/q*.011,k%2?0x76523c:0x826047,n)
   }
   for(let i=0;i<g.v.length;i+=3)g.uv.push(.5,.5);
   for(let j=0;j<count;j++){
    const a=j*2.39996,h=.08+.15*random(),down=.018+.25*random(),r=.29+random()*.17;
    const frond=(t,l)=>[r*t*cos(a)-l*sin(a),.98+4*h*t*(1-t)-t*t*down,r*t*sin(a)+l*cos(a)];
    const col=[0x438246,0x86aa48,0x599b42,0x408552][j%4],parts=near?9:far?3:5;
    for(let k=0;k<parts;k++){
     const t=k/parts,u=(k+1)/parts;
     for(const s of [-1,1]){
      const a=frond(t,0),b=frond(u,0),c=frond(u,s*.081),d=frond(t,s*.081);
      c[1]-=.066;d[1]-=.066;g.quad(a,b,c,d,col);
      const edge=.5+.497*s;
      g.uv.push(t,.5,u,.5,u,edge,t,.5,u,edge,t,edge)
     }
    }
   }
  }else if(type==='pine'||type==='redwood'){
   const tall=type==='redwood',start=tall?.36:.12,rows=near?10:far?4:7;
   ring(0,-.16,0,tall?.039:.027,1.17,.006,tall?0x934f34:0x634633,n,.18,.11);
   if(tall&&!far)for(let j=0;j<7;j++){
    const a=j*tau/7;
    ring(.029*cos(a),-.05,.029*sin(a),.012,.48,.004,j%2?0x663820:0x91492a,4)
   }
   bark();
   for(let k=0;k<rows;k++){
    const t=k/rows,r=(tall?.129:.165)*(1-t*.77),y=start+t*(1-start);
    const count=near?6:far?3:4;
    for(let j=0;j<count;j++){
     const a=tau*j/count+k*2.4;
     const c=[0x306039,0x406c44,0x28503f,0x4c7943][(k+j)%4];
     spray(sin(a)*r*.92,y-r*(.64+random()*.38),-cos(a)*r*.92,a,r*.88,.10+r*.97,r*.94,c)
    }
   }
   if(!far)for(let j=0;j<(near?22:9);j++){
    const a=j*2.399,r=.032+random()*.057;
    spray(sin(a)*r,-.009,-cos(a)*r,a,.011,.025+random()*.029,-.035,j%2?0x87af35:0x508938,true)
   }
  }else if(type==='sakura'){
   ring(0,-2,0,.46,6,.18,0x513331);
   bark();
   for(let i=0;i<(near?19:far?6:12);i++){
    const a=i*2.39,r=random()*3.6;
    const x=cos(a)*r,z=sin(a)*r,y=6.4+random()*1.48-r*.38;
    const u=[-sin(a)*.14,0,cos(a)*.14];
    g.quad([u[0],2,u[2]],[-u[0],2,-u[2]],[x-u[0],y,z-u[2]],[x+u[0],y,z+u[2]],0x583322);
    bark();
    for(let j=0;j<(near?5:3);j++){
     const b=j*2.399+a;
     spray(x+cos(b)*.76,y-1.4+random(),z+sin(b)*.76,b,1.95,2.35+random(),.6,
      [0xffabc8,0xffc9dd,0xee92ae,0xffe6ed][(i+j)%4])
    }
   }
  }else if(type==='planter'){
   g.box([0,-.15,0],6.2,.67,2.6,0x987e64);
   g.box([0,.52,0],6.32,.12,2.7,0xe0c69f);
   g.box([0,.64,0],5.89,.014,2.36,0x503623);
   for(const x of [-2.1,-1.16,1.16,2.1]){
    for(let j=0;j<(far?8:24);j++){
     const a=j*2.39996,u=.26+random()*.57,h=random()*.65;
     g.tri([x-.17,.65,-.14],[x+.18,.65,.14],[x+u*cos(a),.89+h,u*sin(a)],j%3?0x557d3c:0x94ae43)
    }
   }
  }else if(type==='villa'){
   // White stucco, ochre awnings, inset glazing and wraparound balconies.
   g.box([0,-5,0],14,12,10,0xeee3cd);
   for(let floor=0;floor<2;floor++){
    const y=.44+floor*3.33;
    g.box([0,y+2.96,0],15,.29,11.5,0xf6ead6);
    for(const s of [-1,1]){
     for(let k=-1;k<=1;k++){
      g.box([s*7.02,y+.3,k*3],.12,1.95,2.04,0x30576b);
      g.box([s*7.16,y+2.29,k*3],.54,.17,2.42,0xb86641)
     }
     for(let k=-2;k<=2;k++)g.box([k*2.51,y+.18,s*5.02],1.98,2.36,.15,0x304a56);
     if(floor){
      g.box([0,y-.15,s*5.5],14.78,.25,1.2,0xe0d2ba);
      g.box([0,y+.83,s*6],14.78,.09,.08,0x393e42);
      for(let k=-6;k<=6;k++)g.box([k,y,s*6],.071,.85,.072,0x3e4950)
     }
    }
   }
   g.box([1,6.97,0],7,1.4,6,0xd5bb97);
   for(const s of [-1,1]){
    g.quad([-4.3,8.3,3.65*s],[6.3,8.3,3.65*s],[4.6,9.75,0],[-2.6,9.75,0],0xb1583b);
    g.tri([1+5.3*s,8.3,-3.65],[1+5.3*s,8.3,3.65],[1+3.6*s,9.75,0],0x98402e);
    if(!far){
     for(const u of [-1,1]){
      g.box([7.04*s,-.5,u*4.87],.34,7.45,.39,0xfff6dd);
      g.box([u*3.81,2.67,s*5.6],4.96,.18,1.24,0xb95e3d)
     }
     for(let k=-2;k<=2;k++)g.box([7.1*s,1.52,k*1.48],.08,.1,1.47,0xf7ddb0);
     for(let k=-2;k<=2;k++)g.box([k*2.51,5.1,s*5.14],.09,2.31,.1,0xdac8ac)
    }
   }
  }else if(type==='rotunda'){
   ring(0,-3,0,10,12,10,0x91b0b2,16);
   ring(0,9,0,8.9,79,8.2,0x72a6bb,20);
   for(let k=0;k<6;k++)ring(0,88+k*2.65,0,8-k,2.65,7-k,0xb4cdd5,16);
   for(let k=0;k<20;k+=far?4:1)ring(0,10+k*4,0,9-k*.035,.26,9-k*.035,0xe1e5db,far?10:16)
  }else if(type==='tower'||type==='terrace'||type==='spire'){
   // Chamfered podium, curtain walls and recessed mechanical floors.
   function storey(x,z,w,d,y,h,c,cut=1.4){
    const p=[[-w+cut,-d],[w-cut,-d],[w,-d+cut],[w,d-cut],[w-cut,d],[-w+cut,d],[-w,d-cut],[-w,-d+cut]];
    const a=p.map(([u,v])=>[u+x,y,v+z]),b=p.map(([u,v])=>[u+x,y+h,v+z]);
    for(let i=0;i<8;i++){
     const j=(i+1)%8;g.quad(a[i],b[i],b[j],a[j],c);g.tri(b[j],b[i],[x,y+h,z],0x92a2a8)
    }
   }
   if(!far&&type!=='spire'){
    for(const s of [-1,1]){
     g.box([0,4.85,s*9.76],16,.48,2.86,0xb69a6e);
     g.box([0,4.77,s*10.94],15,.09,.19,0xfde5b8);
     for(const x of [-6.4,-2.1,2.1,6.4]){
      g.box([x,0,s*10.58],.29,4.86,.29,0xb2a990);
      g.box([x,.1,s*9.05],3.88,4.55,.14,0x314652);
      g.box([x,0,s*9.13],.067,4.55,.07,0xabb6b2)
     }
    }
   }
   if(type==='terrace'){
    storey(0,0,11,9,-4,12,0xb0d5dd);
    for(let k=0;k<14;k+=far?2:1){
     const w=10-Math.floor(k/4)*1.3,h=far?7.55:3.55;
     storey(0,0,w,7.3,8+k*4,h,0x6596a7);
     storey(0,0,w+.8,8.2,8+k*4+h,.45,0xe0dac3)
    }
   }else if(type==='spire'){
    // Three setback wings spiral into a silver telescoping needle.
    storey(0,0,25,24,-4,17,0xb0d3df,8);
    for(let j=0;j<22;j++){
     const y=13+12*j,r=12-j*.42;
     ring(0,y,0,r,12.2,r-.31,0xa6d3e3,16);
     for(let k=0;k<3;k++){
      const a=k*tau/3,s=1-(j+(k+j)%3)/23;
      if(s<=0)continue;
      const x=r*1.03*cos(a),z=r*1.03*sin(a);
      ring(x,y,z,9*s,11.7,9*s,0xb4d6df,12);
      ring(x,y+11.7,z,9*s+.1,.4,9*s+.1,0xf1f3ed,12)
     }
    }
    ring(0,277,0,2.95,38,1.53,0xdce7e7,12);
    ring(0,315,0,1.6,53,.16,0xf8f4e4,10);
    for(let i=1;i<g.v.length;i+=3)g.v[i]*=.63
   }else{
    storey(0,0,11,9,-4,13,0xacc3c5);
    storey(0,0,11.3,9.3,8.7,.52,0xf1e4c7);
    storey(0,0,9,7,9,53,0x84bad3,2);
    storey(0,0,9.1,7.1,61.6,1,0xe3e4dc,2);
    storey(.6,0,8,6.7,62.4,13,0x92b7c9,2);
    storey(1,0,6,5,75,7,0xa4c6d5);
    storey(1.45,0,4,3.8,82,4,0xadd6dd);
    if(!far)for(const side of [-1,1])for(const end of [-1,1]){
     g.box([side*6.87,9,end*7],.26,53,.27,0xe3e8df);
     g.box([side*9,9,end*4.86],.25,53,.28,0xe3e8df)
    }
   }
  }else if(type==='house'||type==='market'){
   const shop=type==='market',x=shop?2.6:7,z=shop?1.7:5,h=shop?2.4:6;
   g.box([0,-5,0],x*2,h+5,z*2,shop?0xb07b43:0xe5c79e);
   for(const s of [-1,1]){
    const a=[-x-1,h,s*(z+.9)],b=[x+1,h,s*(z+.9)],c=[x+.5,h+z*.59,0],d=[-x-.5,h+z*.59,0];
    g.quad(a,b,c,d,shop?0xc03934:0x433843);
    g.tri([x*s,h,z],[x*s,h,-z],[x*s,h+z*.59,0],0xebd8ad);
    if(!shop){
     for(const level of [0,3,5.9])g.box([0,level,s*(z+.13)],x*2+.6,.25,.43,0x49322b);
     g.box([0,3.21,s*(z+.4)],x*2+.9,.19,1.4,0x373340);
     // Timber gable and a run of raised lattice windows on the short wall.
     g.box([s*(x+.04),.28,0],.17,2.52,9.1,0x623830);
     g.box([s*(x+.11),3.83,0],.12,1.63,7.17,0xbd6841);
     for(const l of [.17,3.12,5.79])g.box([s*(x+.1),l,0],.39,.22,z*2+.44,0x37232a);
     if(!far)for(let j=-6;j<=6;j++){
      g.box([s*(x+.19),0,j*.74],.11,5.8,.12,0x41262a);
      if(j%2)g.box([s*(x+.2),.76,j*.68],.1,1.71,.62,0xffbf73)
     }
     if(!far)for(let k=0;k<12;k++)g.box([k*1.2-6.6,3.6,s*(z+.16)],.78,1.72,.22,k%3?0x49312c:0xbf6940);
    }
    if(far)continue;
    for(let j=-x+.5;j<x;j+=2){
     g.box([j,h*.32,s*(z+.04)],1.55,h*.43,.1,0x674034);
     g.box([j,h*.36,s*(z+.115)],1.3,h*.36,.08,0xffde8b);
     if(near)g.box([j,h*.35,s*(z+.18)],.08,h*.4,.06,0x513027)
    }
    for(const u of [-1,1]){
     g.box([u*(x-.22),-.5,s*(z+.2)],.34,h+.5,.34,0x4a2c26);
     ring(u*(x-.25),h-1.35,s*(z+.61),.36,.99,.32,0xf54525)
    }
   }
  }else if(type==='lamp'){
   ring(0,-1,0,.15,9,.085,0x353e49);
   g.box([0,8,0],.25,.15,2.5,0x485566);
   g.box([0,7.86,1],.39,.17,.71,0xffeab0)
  }else if(type==='parasol'){
   ring(0,-1,0,.06,3.5,.06,0x6f5340);
   for(let k=0;k<12;k++){
    const rim=a=>[1.95*cos(a*tau/12),2.32,1.95*sin(a*tau/12)];
    g.tri(rim(k),[0,3.11,0],rim(k+1),k%2?0xff6532:0xfff0c9)
   }
  }else{
   const ice=type==='ice',clay=type==='butte',rock=type==='rock';
   const h=rock?1.3:ice?31:clay?62:27,r=rock?1:ice?4.5:clay?15:8;
   const rows=near?16:far?3:8,count=near?26:far?6:12;
   function point(i,k){
    const a=tau*i/count,t=k/rows;
    const rad=r*(1+.11*cos(5*a)+.065*sin(7*a+k*.41))*(1-(clay?.48:1)*t**(ice?1:3));
    return [rad*cos(a)+r*.19*t,k===0?-h*.74:h*(t+.045*cos(a*4)*(1-t)),rad*sin(a)]
   }
   for(let j=0;j<rows;j++)for(let k=0;k<count;k++){
    const col=ice?[0xbdeeff,0x71b8db,0xd8f7ff][k%3]:clay?[0x8a3d30,0xb95d35,0xe68d56,0xc2704b][j%4]:
     !rock&&j>rows*.7?0xe7f2fa:[0x756d69,0x686061,0x5c5860][k%3];
    g.quad(point(k,j),point(k,j+1),point(k+1,j+1),point(k+1,j),col);
    if(clay&&j===rows-1)g.tri(point(k,j+1),[0,h,0],point(k+1,j+1),col)
   }
  }
  return g
 }
 return {shape,textures}
})();
if(typeof module!=='undefined')module.exports=WorldArt;
