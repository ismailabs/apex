'use strict';
// Original street scenery. All positions are in the circuit's east/south frame.
// Fixed lights, window atlases and pools of light avoid per-lamp shadow passes.
function buildMarinaBay(ctx,common){
  const {THREE:G,scene,track:t,tex,instanced,disposeList,rand,ribbon}=ctx;
  const {N,T,Y,at,station,left,right,width}=t;
  const solid=[],lit=[],glass=[],seats=[],lamps=[],foliage=[],rails=[];
  const cube=()=>new G.BoxGeometry(1,1,1);
  const basic=(map,props)=>new G.MeshBasicMaterial({map:map||null,...props});
  function block(list,x,y,z,sx,sy,sz,c,r=0){list.push({x,y,z,sx,sy,sz,c,r})}
  function mesh(geo,mat,x,y,z){
    const o=new G.Mesh(geo,mat);o.position.set(x,y,z);scene.add(o);disposeList.push(geo,mat);return o;
  }
  function along(list,i,l,h,w,b,d,c){
    const [x,z]=at(i,l);
    block(list,x,Y[i]+h,z,w,b,d,c,-T[i]);
  }
  function beam(a,b,r,c){
    const A=new G.Vector3(...a),B=new G.Vector3(...b);
    const q=new G.Quaternion().setFromUnitVectors(new G.Vector3(0,1,0),B.clone().sub(A).normalize());
    rails.push({mid:A.clone().lerp(B,.5),q,r,length:A.distanceTo(B),c});
  }
  const panels=tex(1024,128,(g,w,h)=>{
    g.fillStyle='#0c1956';g.fillRect(0,0,w,h);
    g.fillStyle='#eff6ff';g.fillRect(0,0,w,6);
    g.fillStyle='#e0a333';g.fillRect(0,89,w,5);
    g.fillStyle='#fff';g.font='italic bold 54px Arial';g.textAlign='center';
    g.fillText('ApexGP',232,69);
    g.font='bold 42px Arial';g.fillText('S I N G A P O R E',742,66);
    for(let k=0;k<4;k++){g.fillStyle='#d3e3ff';g.fillRect(k*256,0,2,h)}
  },1,1);
  const {night}=ctx;
  common(ctx,{groundY:-3,wallOpts:{base:'#ffffff',texture:panels,emissive:night?0x323655:0}});
  for(const side of [-1,1]){
    ribbon(i=>side*(width[i]+.68),i=>side*(side<0?left[i]:right[i]),.005,
      {tint:0x153f94,layer:3,when:i=>i<station(660)||i>station(4600)});
    ribbon(i=>side*(width[i]+.78),i=>side*(width[i]+1.02),.015,
      {tint:0xffcd24,layer:4,when:i=>i<station(660)||i>station(4600)});
    ribbon(side*3.24,side*3.34,.027,{tint:0xf9f5df,opacity:.55,layer:5,
      when:i=>i%3===0&&i>station(920)&&i<station(4310)&&Math.abs(t.CURV[i])<.006});
    for(let i=side>0?0:3;i<N;i+=6){
      const l=side*((side>0?right:left)[i]+.36);
      along(solid,i,l,5.45,.16,11,.16,0x718199);
      along(solid,i,l-side*2.7,10.75,.15,.16,5.65,0x7c869c);
      along(solid,i,l-side*5,10.56,2.85,.36,1.1,0x29354b);
      along(night?lit:solid,i,l-side*5,10.34,2.72,.22,1.05,night?0xf5fcff:0x85909a);
      const [x,z]=at(i,l-side*5);
      lamps.push(x,Y[i]+10.15,z);
      if(i+6<N){
        const [a,b]=at(i+6,side*((side>0?right:left)[i+6]-4.64));
        beam([x,Y[i]+10.85,z],[a,Y[i+6]+10.85,b],.055,0x50607a);
      }
    }
  }
  ctx.lamps=[];
  for(let i=0;i<lamps.length;i+=3)ctx.lamps.push({x:lamps[i],y:lamps[i+1],z:lamps[i+2]});

  // Glass curtain walls, backlit office floors and roof lighting.
  const windows=tex(256,512,(g,w,h)=>{
    g.fillStyle=night?'#101931':'#6b8394';g.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=10){
      const bright=rand()>.34;
      g.fillStyle='#28314a';g.fillRect(0,y,w,1);
      for(let x=0;x<w;x+=8){
        const on=bright&&rand()>.31;
        g.fillStyle=on?(rand()>.57?'#fff1bd':'#c2e0ff'):'#324061';
        if(!night)g.fillStyle=on?'#a7bec8':'#476476';
        g.globalAlpha=.24+rand()*.75;g.fillRect(x+1,y+2,6,6);g.globalAlpha=1;
      }
    }
  },1,1);
  function tower(x,z,w,d,h,c,r=0){
    block(glass,x,h/2-2,z,w,h+4,d,c,r);
    block(solid,x,h+2,z,w*.84,5,d*.8,0x192336,r);
    block(lit,x,h,z,w+.3,1,d+.3,c,r);
    if(h>110){
      block(solid,x,h+10,z,1,18,1,0x46516c);
      block(lit,x,h+19,z,1.5,1.5,1.5,0xff3141);
    }
  }
  const tones=[0xfac781,0x86d2ff,0xfff6cc,0xb69eff,0x67b7ef];
  // Financial district, north of Raffles Boulevard, and hotels in the infield.
  for(const [x,z,n,dx,dz] of [[-1680,510,10,95,80],[-1580,730,11,78,41],
      [-1450,-355,15,79,-4],[-890,-560,10,82,2],[-1740,-130,8,0,78],
      [-844,-313,6,84,6],[-756,110,5,78,3]]){
    for(let j=0;j<n;j++){
      const X=x+j*dx,Z=z+j*dz,w=36+rand()*26;
      if(t.clearOf(X,Z)<w*.8+22)continue;
      tower(X,Z,w,w*.86,58+rand()*158,tones[Math.floor(rand()*5)],rand()*.35);
    }
  }
  // Hotels across the expressway and offices looking down the pit straight.
  for(const [x,z,h] of [[-39,-728,114],[84,-745,83],[170,-592,92],[-121,-564,122],
    [-308,-432,74],[-376,-250,100],[-508,-174,81],[-314,-117,62],[-233,-38,75],
    [-1100,-222,139],[-1415,22,100],[-1530,284,125],[-1450,425,108]]){
    tower(x,z,58,55,h,tones[Math.floor(rand()*5)],.15);
  }
  // Marina Bay Sands. Three splayed towers support a cantilevered SkyPark.
  for(let k=-1;k<=1;k++){
    const x=-390+k*47,z=925-k*98;
    tower(x,z,52,72,190,0xffdfa1,-.46);
    for(const s of [-1,1]){
      beam([x+s*47,0,z+s*20],[x+s*14,190,z+s*6],8,0xd8c4aa);
      beam([x+s*49,0,z+s*22],[x+s*16,190,z+s*8],1.2,0xffdf92);
    }
  }
  for(let i=-9;i<=10;i++){
    const f=i/10,x=-390+i*7.5,z=925-i*15.6,y=195+f*f*11;
    block(solid,x,y,z,49-16*f*f,12,19,0x9a876a,-.45);
    block(lit,x,y+6,z,50-15*f*f,2.5,19,0xffe6a4,-.45);
  }
  // The Flyer faces the bay. Twin rims, radial cables and 28 capsules.
  const X=-125,Z=249,R=75,theta=.42;
  const wheel=(u,v,w)=>[X+u*Math.cos(theta)+w*Math.sin(theta),90+v,Z-u*Math.sin(theta)+w*Math.cos(theta)];
  for(const s of [-1,1]){
    const rim=mesh(new G.TorusGeometry(R,.83,5,84),night?basic(null,{color:s<0?0x94e6ff:0xef92ff}):new G.MeshLambertMaterial({color:0xe0eaef}),...wheel(0,0,s*3));
    rim.rotation.y=theta;
    for(const side of [-1,1])beam(wheel(0,0,s*6),wheel(side*33,-91,s*21),1.65,0xe4f4ff);
    for(let k=0;k<28;k++){
      const a=k*Math.PI/14,pt=wheel(R*Math.cos(a),R*Math.sin(a),s*3);
      beam(wheel(0,0,-s*6),pt,.14,0xadb6fe);
      if(s>0)block(lit,...wheel(77*Math.cos(a),77*Math.sin(a),0),3.5,3.2,10,k%2?0xd6fbff:0xbc84ff,theta);
    }
  }
  beam(wheel(0,0,-10),wheel(0,0,10),3,0xfdf5ff);
  block(solid,X,5,Z,93,15,62,0x405575,theta);

  // The bay, river and Kallang waterfront sit below the road decks.
  const water=tex(512,512,(g,w,h)=>{
    g.fillStyle=night?'#070f24':'#376679';g.fillRect(0,0,w,h);
    for(let i=0;i<6500;i++){
      const x=rand()*w;
      g.globalAlpha=rand()**3*(night?1:.3)*(.1+.58*Math.pow(Math.cos(x*.046),16));
      g.fillStyle=x%148<75?'#ffbc66':'#5abaff';g.fillRect(x,rand()*h,rand()*20,1.4);
    }
    g.globalAlpha=1;
  },3,2);
  function bay(x,z,w,d,r=0){
    const o=mesh(new G.PlaneGeometry(w,d),basic(water),x,-.7,z);o.rotation.set(-Math.PI/2,r,0,'YXZ');
  }
  bay(-775,712,770,758);bay(330,20,520,1730);bay(-1250,463,380,93,-.32);
  // Esplanade's paired shells and the ArtScience Museum's petal roof.
  for(const x of [-943,-843]){
    const shell=mesh(new G.SphereGeometry(1,36,15,0,Math.PI*2,0,Math.PI/2),
      new G.MeshLambertMaterial({color:0x9a8b71,emissive:night?0x573113:0}),x,7,305);
    shell.scale.set(52.7,28.6,38.7);
    const dome=mesh(new G.SphereGeometry(1,42,15,0,Math.PI*2,0,Math.PI/2),basic(null,{color:night?0xf2c581:0xdacbb4,wireframe:true}),x,7,305);
    dome.scale.set(53,29,39);
    block(glass,x,5,305,82,14,70,0xfad59a);
  }
  for(let k=0;k<10;k++){
    const a=k*Math.PI/5;
    beam([-510,6,630],[-510+38*Math.cos(a),32+15*Math.cos(a),630+38*Math.sin(a)],8,0xffe6ff);
  }
  // Esplanade Drive and Anderson Bridge. Keep cross members above vehicles.
  for(const [lo,hi] of [[2890,2990],[3150,3430]]){
    for(let i=station(lo);i<=station(hi);i++){
      along(solid,i,0,-.75,4.25,1.25,19,0x80796f);
      if(i%9===0)along(solid,i,0,-5,3,8,18,0xbfb39d);
      for(const s of [-1,1])along(lit,i,s*8,-.3,4.2,.25,.24,0xffcd88);
    }
    const anderson=lo===2890;
    for(let d=lo;d<hi;d+=4){
      const i=station(d),j=i+1;
      const h=n=>2.4+7.1*Math.sin(Math.PI*(n-lo)/(hi-lo));
      const edge=(n,side,height)=>{
        const [x,z]=at(n,side*((side<0?left:right)[n]+.75));return [x,Y[n]+height,z]
      };
      for(const side of [-1,1]){
        const from=y=>edge(i,side,y),to=y=>edge(j,side,y);
        if(anderson){
          beam(from(h(d)),to(h(d+4)),.46,0xffebd1);
          beam(from(h(d)-1.1),to(h(d+4)-1.1),.19,0xecc89a);
          beam(from(.45),from(h(d)),.24,0xf0e9d6);
          beam(from(1.1),to(h(d+4)-.7),.12,0xffeac9);
          beam(from(h(d)-.7),to(1.1),.12,0xffeac9);
        }
        for(const y of [1.25,1.74])beam(from(y),to(y),.13,night?0xfeb962:0xb0b8bf);
        if(!anderson&&i%4===0)beam(from(-1),from(1.75),.21,0x96969f);
      }
      if(anderson&&h(d)>7.2&&h(d+4)>7.2){
        beam(edge(i,-1,h(d)),edge(i,1,h(d)),.24,0xf8dfbb);
        for(const side of [-1,1])beam(edge(i,side,h(d)),edge(j,-side,h(d+4)),.1,0xf0c899);
      }
    }
  }
  // A low quayside and stepped Fullerton colonnade at the hairpin.
  const historic=station(3020);
  for(let k=-5;k<=5;k++){
    const [x,z]=at(historic+k,42);
    if(t.clearOf(x,z)<24)continue;
    for(const y of [3,10,17,24]){
      along(solid,historic+k,42,y,4.25,7,19,0xcbbb9c);
      along(solid,historic+k,32,y+2.85,4.3,.78,4,0xeee3cf);
      along(solid,historic+k,31,y,.63,6,.62,0xf6e5c8);
      along(lit,historic+k,32.3,y,2.7,4,.35,k%3?0xffc679:0x544744);
    }
  }
  for(let k=0;k<48;k++){
    const a=-1030+k*10,b=398+Math.sin(k*.075)*23;
    if(t.clearOf(a,b)<23)continue;
    block(solid,a,-2,b,10.5,8,6,0x7a7974);
    block(lit,a,2.3,b,10.4,.25,4,0xe79b5d);
    if(k%3===0){
      block(solid,a,5,b,.21,7,.21,0x8496a4);
      block(lit,a,8.6,b,1,.77,1,0xffdda6);
    }
  }
  // Elevated boulevard over the last sector and the T1 approach.
  for(let k=0;k<37;k++){
    const x=-315+k*14,z=394-k*22;
    block(solid,x,20,z,22,2.4,26.6,0x635f66,-.567);
    block(lit,x,21.3,z,22.4,.36,26.6,0xffb447,-.567);
    if(k%2===0&&t.clearOf(x,z)>24&&Math.hypot(x-X,z-Z)>90)block(solid,x,9,z,4.8,22,5.2,0xa29486);
  }

  // Garage shutters, hospitality glazing, parapet and a continuous pit lane.
  const pitGlass=[];
  const glazing=tex(256,128,(g,w,h)=>{
    const grad=g.createLinearGradient(0,0,0,h);
    grad.addColorStop(0,'#152a4c');grad.addColorStop(.5,'#51788a');grad.addColorStop(1,'#111c36');
    g.fillStyle=grad;g.fillRect(0,0,w,h);
    for(let k=0;k<26;k++){
      g.fillStyle=rand()>.4?'#263045':'#8aa1b7';
      g.fillRect(rand()*256,67+rand()*32,3+rand()*14,40);
    }
    for(let k=0;k<8;k++){
      g.fillStyle='#c3cfd0';g.fillRect(k*32,0,2,h);
      g.fillStyle='#fff9c9';g.fillRect(k*32+5,14,23,4);
    }
    g.fillStyle='#86b9c9';g.fillRect(0,h-12,w,12);
  });
  for(let d=-100;d<370;d+=12){
    const i=station(d);
    along(solid,i,-18,-.28,12.4,.46,17,0x454855);
    along(solid,i,-30,6,12.2,15,14,0xbfcad7);
    along(solid,i,-22.8,2.3,11.2,4.6,.24,0x414966);
    for(let j=0;j<2;j++){
      along(pitGlass,i,-22.7,6.5+3.65*j,11.8,2.7,.28,0xffffff);
      along(lit,i,-22.3,7.9+3.65*j,12.2,.23,1.2,0xfffbea);
    }
    along(solid,i,-28,14,12.3,.7,20,0x879fad);
    along(lit,i,-18,13.65,12.2,.3,.4,0xffffff);
    along(lit,i,-11,.022,12,.035,.31,0xffd447);
  }
  instanced(cube(),basic(glazing),pitGlass,false);
  function stand(lo,hi,side,rows){
    for(let d=lo;d<hi;d+=12){
      const i=station(d),offset=Math.max(left[i],right[i])+5;
      if(t.clearOf(...at(i,side*(offset+rows)))<17)continue;
      for(let k=0;k<rows;k++){
        along(solid,i,side*(offset+k*1.32),.4+k*.38,12.1,3.7+k*.76,1.38,0x455265);
        along(seats,i,side*(offset+k*1.32),2.65+k*.76,11.6,.85,1.16,k%4===2?0xffda43:0x3e94de);
      }
      along(solid,i,side*(offset+rows*1.32),5,1,14,.8,0x75889b);
      along(lit,i,side*(offset+rows*1.32),4+rows*.76,12.1,.25,1.6,0xe1eaff);
    }
  }
  stand(-100,360,1,12);stand(485,555,1,8);stand(1770,1880,1,9);
  stand(2230,2500,-1,9);stand(3630,3770,-1,7);stand(4480,4630,1,9);
  const people=tex(256,64,(g,w,h)=>{
    g.fillStyle='#ccd7ff';g.fillRect(0,0,w,h);
    for(let k=0;k<w;k+=10){
      if(rand()<.12)continue;
      g.fillStyle=['#ffecdd','#363749','#5e769b','#d2ccd3'][Math.floor(rand()*4)];
      g.fillRect(k+1,21,8,37);g.fillStyle='#ffeecc';g.fillRect(k+2,9,6,12);
    }
  });
  const banner=tex(1024,128,(g,w,h)=>{
    g.fillStyle='#111e54';g.fillRect(0,0,w,h);g.fillStyle='#ffc52d';g.fillRect(0,h-10,w,10);
    g.fillStyle='#fff';g.font='italic 800 80px Arial';g.textAlign='center';g.fillText('ApexGP    /    SINGAPORE',w/2,90,w-10);
  });
  const sign=basic(banner);
  for(const d of [293,802,1570,2320,3410,4020,4600]){
    const i=station(d),w=Math.max(left[i],right[i])+1.6;
    for(const s of [-1,1])along(solid,i,s*w,4,.6,9,.6,0x788193);
    along(solid,i,0,8.4,2.6,2.7,w*2+.8,0x1f2648);
    const [x,z]=at(i,0);
    mesh(new G.PlaneGeometry(w*2,2.5),sign,x-1.32*Math.cos(T[i]),Y[i]+8.4,z-1.32*Math.sin(T[i])).rotation.y=-T[i]-Math.PI/2;
  }
  // Trees along the Padang and boulevard. Reject neighbouring road strands.
  for(let d=715;d<4250;d+=14){
    const i=station(d),s=rand()<.5?-1:1;
    if(d>2750&&d<3620||d>2130&&d<2520&&s<0)continue;
    const [x,z]=at(i,s*(18+rand()*14));
    if(t.clearOf(x,z)<17)continue;
    const h=7+rand()*5;
    block(solid,x,Y[i]+h/2-2,z,.47,h+4,.47,0x4a4141);
    for(let j=0;j<3;j++){
      const a=j*2.09;
      block(foliage,x+1.6*Math.cos(a),Y[i]+h-j*.65,z+1.6*Math.sin(a),3,3.5,3,rand()>.5?0x164935:0x23523a);
    }
  }
  const framework=new G.InstancedMesh(new G.CylinderGeometry(1,1,1,4,1,true),basic(),rails.length);
  const matrix=new G.Matrix4();
  rails.forEach(({mid,q,r,length,c},k)=>{
    framework.setMatrixAt(k,matrix.compose(mid,q,new G.Vector3(r,length,r)));
    framework.setColorAt(k,new G.Color(c));
  });
  framework.frustumCulled=false;scene.add(framework);disposeList.push(framework.geometry,framework.material,framework);
  instanced(cube(),new G.MeshLambertMaterial({color:0xffffff}),solid,false);
  instanced(cube(),night?basic():new G.MeshLambertMaterial({color:0x9baab9}),lit,false);
  instanced(cube(),night?basic(windows):new G.MeshLambertMaterial({map:windows}),glass,false);
  instanced(cube(),basic(people),seats,false);
  instanced(new G.IcosahedronGeometry(1,0),new G.MeshLambertMaterial(),foliage,false);
}
if(typeof module!=='undefined')module.exports=buildMarinaBay;

