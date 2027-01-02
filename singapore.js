'use strict';
// Original street scenery. All positions are in the circuit's east/south frame.
// Fixed lights, window atlases and pools of light avoid per-lamp shadow passes.
function buildMarinaBay(ctx,common,cityFacades){
  const {THREE:G,scene,track:t,tex,instanced,disposeList,rand,ribbon}=ctx;
  const {N,T,Y,at,station,left,right,width}=t;
  const solid=[],lit=[],seats=[],lamps=[],foliage=[],rails=[];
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

  const tau=2*Math.PI,detail=ctx.quality==='high',city=cityFacades(ctx);
  const stone=0xb7b2a9,steel=0x99aabd,ink=0x253851;
  // Quays in map metres. The river cuts beneath both bridge decks. Build
  // land with real holes so the bay never covers a street or a podium.
  const bay=[[-2070,655],[-1580,525],[-1375,485],[-1280,446],[-1170,370],
    [-1148,293],[-1084,240],[-1057,275],[-1040,365],[-958,377],[-854,370],
    [-762,305],[-589,302],[-476,340],[-447,458],[-476,577],[-559,637],
    [-604,770],[-696,962],[-779,1060],[-967,1058],[-1140,886],[-1174,652],
    [-1170,587],[-1204,519],[-1340,576],[-1560,630],[-2070,734]];
  const basin=[[96,-720],[692,-950],[1128,-415],[1165,740],[752,1045],
    [170,758],[74,440],[92,213],[70,-187],[146,-342]];
  const shores=[bay,basin];
  function overWater(x,z,margin=0){
    return shores.some(loop=>{
      let inside=false;
      for(let i=0;i<loop.length;i++){
        const [a,b]=loop[i],[c,d]=loop[(i+1)%loop.length],u=c-a,v=d-b;
        const f=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v)));
        if((a+u*f-x)**2+(b+v*f-z)**2<margin*margin)return true;
        if((b>z)!==(d>z)&&x<a+(z-b)*u/v)inside=!inside;
      }
      return inside;
    });
  }
  const vectors=loop=>loop.map(p=>new G.Vector2(...p));
  const land=new G.Shape(vectors([[-2200,-2200],[2200,-2200],[2200,2200],[-2200,2200]]));
  land.holes=shores.map(loop=>new G.Path(vectors(loop)));
  const island=new G.ShapeGeometry(land);
  island.rotateX(Math.PI/2);
  const plaza=tex(256,256,ctx.speckle('#7d8881',1250,'rgba(255,255,255,.1)','rgba(0,0,0,.15)',4),.05,.05);
  mesh(island,new G.MeshLambertMaterial({map:plaza,side:G.DoubleSide}),0,1.48,0);
  const sea=new G.ShapeGeometry(shores.map(loop=>new G.Shape(vectors(loop))));
  sea.rotateX(Math.PI/2);
  const reflections=basic(null,{color:night?0x061329:0x317484,side:G.DoubleSide});
  // Project narrow trails towards the viewer from the lit waterfront.
  // No reflection camera, dynamic textures or extra lights.
  reflections.customProgramCacheKey=()=>night?'bay-night':'bay-day';
  const tide={value:0};
  ctx.onTick((dt,time)=>{tide.value=time});
  reflections.onBeforeCompile=shader=>{
    shader.uniforms.tide=tide;
    shader.vertexShader='varying vec2 bayPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nbayPoint=position.xz;');
    shader.fragmentShader=`varying vec2 bayPoint;
      uniform float tide;
      float sparkle(vec2 p){
        vec3 f=fract(vec3(p.xyx)*.1031);
        f+=dot(f,f.yzx+33.33);
        return fract((f.x+f.y)*f.z);
      }
      float trail(vec2 source,vec2 ray,float wobble){
        vec2 q=source-bayPoint;
        float t=dot(q,ray);
        float side=dot(q,vec2(ray.y,-ray.x))+wobble;
        return smoothstep(-8.,40.,t)*(1.-smoothstep(80.,560.,t)) /
          (1.+.004*side*side);
      }
      `+shader.fragmentShader.replace('#include <map_fragment>',`
        vec2 view=bayPoint-cameraPosition.xz;
        float range=max(1.,length(view));
        vec2 ray=view/range;
        vec2 uv=vec2(dot(bayPoint,vec2(.34,.13)),dot(bayPoint,vec2(-.5,1.4)));
        float swell=sin(uv.x+.81*tide+sin(.18*uv.y-.47*tide));
        float chop=sin(3.3*uv.y-1.9*tide+swell);
        float ripple=clamp(.52+.19*swell+.24*chop+.22*sparkle(floor(uv)),0.,1.);
        float bend=13.*swell+9.*chop;
        vec3 glint=vec3(.07,.14,.21);
        ${night?`
        glint+=vec3(1.,.58,.2)*(trail(vec2(-1300.,594.),ray,bend)+
          trail(vec2(-916.,320.),ray,bend)+trail(vec2(-476.,850.),ray,bend));
        glint+=vec3(.24,.67,1.)*(trail(vec2(-445.,676.),ray,bend)+
          trail(vec2(-1260.,707.),ray,bend)+trail(vec2(-385.,962.),ray,bend));
        glint+=vec3(.45,.65,.9)*(trail(vec2(-820.,1090.),ray,bend)+
          trail(vec2(-708.,996.),ray,bend)+trail(vec2(-977.,1060.),ray,bend));
        glint+=vec3(.95,.36,.78)*trail(vec2(-115.,249.),ray,bend);
        `:'glint+=vec3(.25,.39,.42);'}
        diffuseColor.rgb+=glint*pow(ripple,3.)*.85;
      `);
  };
  mesh(sea,reflections,0,.18,0);
  for(const loop of shores)for(let k=0;k<loop.length;k++){
    const [x,z]=loop[k],[a,b]=loop[(k+1)%loop.length];
    const len=Math.hypot(a-x,b-z),r=-Math.atan2(b-z,a-x);
    block(solid,(x+a)/2,.45,(z+b)/2,len+.9,2.4,2,stone,r);
    block(lit,(x+a)/2,1.64,(z+b)/2,len+.9,.15,2.1,0xf9b659,r);
    if(loop===basin&&x>300)continue;
    for(let d=8;d<len;d+=26){
      const u=x+d*Math.cos(r),v=z-d*Math.sin(r);
      if(t.clearOf(u,v)<18)continue;
      block(solid,u,3.8,v,.17,4.8,.17,ink);
      block(lit,u,6.2,v,1.12,.48,.86,0xffdfa0,r);
    }
  }
  // Close the exposed edges of the raised street outside the barriers.
  for(let i=0;i<N;i+=2){
    if((i>=station(2880)&&i<station(3000))||(i>=station(3140)&&i<station(3440)))continue;
    const h=Y[i]-1.28;
    for(const s of [-1,1])along(solid,i,s*(s<0?left[i]:right[i]),-h/2-.2,8.75,h,.66,0x746f6b);
  }

  // A single indexed batch for curved opaque panels and a second for
  // architectural lighting. Sample smooth ribs more finely up close.
  const metal={p:[],c:[],ix:[]},lights={p:[],c:[],ix:[]},colour=new G.Color();
  function panel(batch,nu,nv,pt,paint){
    const k=batch.p.length/3;
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
      const u=i/nu,v=j/nv;
      batch.p.push(...pt(u,v));
      colour.setHex(typeof paint==='function'?paint(u,v):paint);
      batch.c.push(colour.r,colour.g,colour.b);
      if(i<nu&&j<nv){
        const a=k+j*(nu+1)+i,b=a+nu+1;
        batch.ix.push(a,a+1,b+1,a,b+1,b);
      }
    }
  }
  function finish(batch,name){
    const geo=new G.BufferGeometry();
    geo.setAttribute('position',new G.Float32BufferAttribute(batch.p,3));
    geo.setAttribute('color',new G.Float32BufferAttribute(batch.c,3));
    geo.setIndex(batch.ix);geo.computeVertexNormals();
    const opts={vertexColors:true,side:G.DoubleSide};
    const mat=batch===lights&&night?basic(null,opts):new G.MeshLambertMaterial(opts);
    if(night&&ctx.mapDef.sky.far>700)mat.onBeforeCompile=city.skylineFog;
    mesh(geo,mat,0,0,0).name=name;
  }

  // Sands. Each tower splits into two legs towards the promenade. The
  // white fins trace the sweep. A continuous curved deck spans all three.
  const sands=(u,h,v)=>[-384+.434*u+.901*v,h,886-.901*u+.434*v];
  for(let k=-1;k<=1;k++){
    const axis=101*k;
    for(const side of [-1,1]){
      const leg=(u,v,w)=>{
        const depth=side*(12+(side<0?35:17)*(1-v)**2.5);
        return sands(axis+(u-.5)*(61+8*(1-v)),1.4+188*v,depth+12*w);
      };
      for(let j=0;j<9;j++){
        const a=j/9,b=(j+1)/9;
        for(const s of [-1,1]){
          city.face(leg(0,a,s),leg(1,a,s),leg(1,b,s),leg(0,b,s),0xadd7e2,21,6,k*9,j*6);
          const edge=(u,v)=>leg((s+1)/2,a+(b-a)*v,u*2-1);
          panel(metal,1,1,edge,0xe7dfd2);
        }
      }
      for(let j=1;j<=12;j++){
        panel(lights,1,1,(u,v)=>leg(u,(j+v*.095)/12.1,side*1.09),j%3?0xf0bc71:0x85f5ff);
      }
      for(let j=0;j<=10;j++){
        const f=j/10;
        panel(j%5?metal:lights,1,14,(u,v)=>leg(f+(u-.5)*.018,v,side*1.08),
          j%5?0xd3cac2:0xffdfa9);
      }
      for(const s of [0,1])panel(lights,1,12,(u,v)=>leg(s,v,(u-.5)*.2+side*.8),0xffdaa4);
    }
    const [x,,z]=sands(axis,0,0);
    block(solid,x,6,z,78,12,123,stone,1.122);
  }
  const deck=(u,v,h)=>{
    const tip=2*u-1;
    return sands(-167+345*u,189+h+6*Math.pow(tip,4),v*30*Math.sqrt(Math.max(0,1-tip**10)));
  };
  for(const s of [-1,1]){
    panel(metal,54,2,(u,v)=>deck(u,s*(.77+.23*v),v*11),0xa69472);
    for(const y of [1,8,11])panel(lights,54,1,(u,v)=>deck(u,s*(.795+.021*y),y+v*1.65),y===8?0x76ecff:0xffebad);
    panel(metal,54,1,(u,v)=>deck(u,(v*2-1)*(s>0?1:.77),s>0?11:0),s>0?0x57734d:stone);
  }
  for(let i=-14;i<=14;i++){
    const [x,y,z]=sands(i*10,202+5*(i/16)**4,15);
    block(foliage,x,y,z,3,3.4,3,0x385948);
  }
  // Ten asymmetrical, hollow lotus petals around the museum oculus.
  const museum=[-497,631];
  const petal=(k,u,v,h)=>{
    const a=(k+u*.95)*tau/10,r=8+v*(34+8*Math.cos(k*1.88))*(1-.37*u*u);
    return [museum[0]+Math.cos(a)*r,9+h+v**1.6*(25+10*Math.sin(k*2.51))+u*u*5*v,museum[1]+Math.sin(a)*r];
  };
  block(solid,museum[0],5,museum[1],23,10,23,ink);
  for(let k=0;k<10;k++){
    panel(lights,8,9,(u,v)=>petal(k,u-.5,v,0),(_,v)=>v<.3?0x7d86c4:v<.8?0xcfbce6:0xfff2fd);
    panel(metal,8,1,(u,v)=>petal(k,u-.5,1,v*2),0xdbd2df);
    for(const s of [-.5,.5])panel(metal,1,9,(u,v)=>petal(k,s,v,2*u),steel);
  }
  // The Flyer's 28 glazed gondolas are suspended across the two rims.
  // The triangulated inner ring and inclined legs meet at hub bearings.
  const X=-125,Z=239,R=74,theta=.42;
  const wheel=(u,v,w)=>[X+u*Math.cos(theta)+w*Math.sin(theta),90+v,Z-u*Math.sin(theta)+w*Math.cos(theta)];
  const rim=(i,s,r=R)=>wheel(r*Math.cos(i*tau/56),r*Math.sin(i*tau/56),s*3.15);
  for(const s of [-1,1]){
    const edge=s<0?0xb8a1ff:0x93daff;
    panel(lights,112,6,(u,v)=>rim(u*56,s+.21*Math.sin(v*tau),R+.68*Math.cos(v*tau)),edge);
    for(const side of [-1,1]){
      beam(wheel(0,0,s*6),wheel(side*33,-88,s*21),1.53,0xa3abc6);
      beam(wheel(0,0,s*6),wheel(side*32,-88,s*21),.45,0xc0eaff);
    }
    for(let i=0;i<56;i++){
      if(!(i%2))beam(wheel(0,0,-s*6),rim(i,s),.115,0x939cb8);
      beam(rim(i,s),rim(i+1,-s),.13,0xa9b8e7);
      if(s<0)continue;
      beam(rim(i,s),rim(i,-s),.17,edge);
      if(i%2)continue;
      const a=i*tau/56,light=i%6?0xc6e8ff:0xfaacff;
      const cabin=(u,v,r=1.76)=>wheel(77*Math.cos(a)+r*Math.sin(u*tau),
        77*Math.sin(a)+r*Math.cos(u*tau),v);
      panel(metal,detail?16:8,1,(u,v)=>cabin(u,(v-.5)*11),0x477697);
      for(const y of [-5.5,5.5]){
        panel(lights,12,1,(u,v)=>cabin(u,y,v*1.8),light);
        panel(lights,12,1,(u,v)=>cabin(u,y*(1-.14*v),1.85),0xe6d4ff);
      }
      for(const f of [.24,.76])beam(cabin(f,-5.5,1.8),cabin(f,5.5,1.8),.23,light);
    }
  }
  beam(wheel(0,0,-10),wheel(0,0,10),3,0xd6eaff);
  city.tower({x:X,y:5.8,z:Z,sx:94,sy:9,sz:59,c:0x87bee1,r:theta},12);
  block(solid,X,10.6,Z,96,1.1,61,0xb5bacb,theta);
  block(lit,X,10,Z,96,.43,61,0xdfbfff,theta);
  // Esplanade. Overlapping rows of projecting triangular sunshades on a
  // darker ellipsoid let amber light escape through the joints.
  for(const [x,z] of [[-946,297],[-834,284]]){
    const dome=(u,v,r=1)=>{
      const a=tau*u,b=Math.PI*.5*v;
      return [x+52*r*Math.cos(a)*Math.cos(b),9+30*r*Math.sin(b),z+40*r*Math.sin(a)*Math.cos(b)];
    };
    panel(lights,40,10,(u,v)=>dome(u,v),night?0xffb647:0x475973);
    const rows=detail?13:8;
    for(let j=0;j<rows;j++){
      const n=Math.ceil(rows*4.4*Math.cos(j*1.38/rows));
      for(let i=0;i<n;i++){
        const a=(i+(j%2)*.5)/n;
        for(const s of [-1,1])panel(night?lights:metal,1,1,(u,v)=>
          dome(a+s*u*.49*(1-v)/n,(j+.12+.92*v)/rows,1.009+.06*(1-u)*(1-v)),
          (u,v)=>v?0xa37b48:u?0x584932:s===1?0xd0a364:0xeec989);
      }
    }
    city.tower({x,y:5,z,sx:84,sy:8,sz:58,c:0x94bbcd},10);
    block(solid,x,9,z,91,.56,64,stone);
    block(lit,x,8.65,z,91,.25,64,0xffcf7c);
  }

  // East Coast Parkway. Swept parallel decks keep both carriageways
  // continuous across the circuit, with footings clear of the roads.
  const highway=z=>-137-.46*z+35*Math.sin(z*.0026);
  const lane=(z,u,h)=>[highway(z)+u,h+22-20*Math.max(0,(Math.abs(z)-670)/472),z];
  for(const s of [-1,1]){
    for(const h of [0,-2])panel(metal,1,92,(u,v)=>lane(v*2240-1120,s*(.5+u*13),h),h?0x6a7387:0x444951);
    for(const b of [.5,13.5]){
      panel(metal,1,92,(u,v)=>lane(v*2240-1120,s*b,3*u-2),steel);
      panel(lights,1,92,(u,v)=>lane(v*2240-1120,s*(b+.08),.76+.18*u),0xffc271);
    }
    for(let z=-1100;z<1110;z+=40){
      const [x,h]=lane(z,7*s,0);
      if(t.clearOf(x,z)<21||Math.hypot(x-X,z-Z)<76)continue;
      block(solid,x,h/2-1,z,3.1,h,3.1,stone);
      block(solid,x,h-3,z,12,2.35,4.3,stone);
    }
  }

  // Raffles Place, the civic district and the hotels along the back
  // straight. Reserve the WHOLE footprint, including the wider podium.
  const sites=[[-1306,590,83],[-946,297,67],[-834,284,67],[X,Z,96],
    [-497,631,58],[-384,886,194]];
  function free(x,z,r){
    return !overWater(x,z,r)&&Math.abs(highway(z)-x)>r*1.15+17&&
      t.clearOf(x,z)>r+21&&
      !sites.some(([a,b,m])=>(a-x)**2+(b-z)**2<(m+r+4)**2);
  }
  function tower(x,z,w,b,h,r,variant){
    const radius=Math.hypot(w+8,b+8)/2;
    if(!free(x,z,radius))return;
    sites.push([x,z,radius]);
    const palette=[0x93bad8,0xb8ac95,0xbad6dd,0xb1b8cc,0x80a3b2];
    const accent=[0x88e4ff,0xffc36c,0xbea8ff,0xe6f6ff,0x68c4d9][variant%5];
    const base=1.3,skirt=Math.min(h*.27,14);
    const tier=(width,depth,y,height,c)=>{
      city.tower({x,y:y+height/2,z,sx:width,sy:height,sz:depth,c,r},sites.length+variant);
      block(solid,x,y+height,z,width+.8,1.12,depth+.8,steel,r);
    };
    tier(w+7,b+7,base,skirt,0xb7b8b7);
    block(lit,x,base+skirt-.65,z,w+8,.45,b+8,accent,r);
    const n=h>95&&variant%3===1?3:1,step=(h-skirt)/n;
    for(let j=0;j<n;j++){
      const a=w*(1-.13*j),d=b*(1-.18*j),y=base+skirt+j*step;
      tier(a,d,y,step,palette[variant%5]);
      if(variant%4!==2)block(lit,x,y+step+.69,z,a+.95,1,d+.95,accent,r);
    }
    if(h>60){
      block(solid,x,h+4,z,w*.47,7,b*.46,ink,r);
      if(variant%3===0)for(const s of [-1,1]){
        const u=x+s*w*.49*Math.cos(r),v=z-s*w*.49*Math.sin(r);
        block(lit,u+Math.sin(r)*b*.5,base+h*.5,v+Math.cos(r)*b*.5,1.76,h,1.56,accent,r);
      }
      if(variant%4===2){
        block(solid,x,h+14,z,1.2,23,1.2,steel);
        block(lit,x,h+26,z,1.7,1.6,1.7,0xff4646);
      }
    }
  }
  // Staggered silhouettes and setbacks rather than an even perimeter ring.
  const districts=[
    [-1345,735,7,6,280,.38],[-1540,252,5,5,151,.61],
    [-1113,-258,7,4,128,-.24],[-486,-160,7,4,161,-.08],
    [-16,-620,7,4,118,.21],[-1580,1000,6,3,174,-.18],
    [-905,122,5,2,47,-.09],[-458,146,5,2,74,-.04],
    [-824,1180,6,2,181,-.16],[273,-425,4,3,94,-.42]
  ];
  for(const [cx,cz,n,m,max,a] of districts){
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      const dx=(i-(n-1)/2)*87,dz=(j-(m-1)/2)*86;
      tower(cx+dx*Math.cos(a)+dz*Math.sin(a),cz-dx*Math.sin(a)+dz*Math.cos(a),
        31+rand()*25,27+rand()*22,Math.round(max*(.37+.63*rand())),a,i+3*j);
    }
  }
  // Lower, finer-grained blocks enclose the city streets but keep the
  // Padang open and protect the view out over Marina Bay.
  for(let d=900;d<2740;d+=58){
    const i=station(d);
    for(const s of [-1,1]){
      if(s<0&&d>2100&&d<2540)continue;
      const [x,z]=at(i,s*(54+rand()*14));
      tower(x,z,32,19,18+rand()*34,-T[i],i);
    }
  }
  city.build();
  // Planting beds, walkways and low rail lighting behind the fence.
  for(let i=0;i<N;i+=3){
    const d=i*t.SEG;
    if(d<688||d>=4240||(d>=2780&&d<3580))continue;
    for(const s of [-1,1]){
      const r=(s<0?left:right)[i],offset=r+4;
      const [x,z]=at(i,s*offset);
      if(t.clearOf(x,z)<r+2||overWater(x,z,4))continue;
      const h=Y[i]-1.37;
      along(solid,i,s*(r+2),-h/2-.1,12.6,h,4.5,0x85847e);
      along(solid,i,s*offset,.17,12.15,.68,.7,0x465266);
      if(i%9===0)along(lit,i,s*offset,.57,6.4,.14,.32,0xffd691);
      if((i%12)&&d>1000&&d<2650)along(solid,i,s*(offset+1),.29,11.9,1.14,1.6,0x35614a);
    }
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
          beam(from(h(d)),to(h(d+4)),.46,0xdcecff);
          beam(from(h(d)-1.1),to(h(d+4)-1.1),.19,0x849bc4);
          beam(from(.45),from(h(d)),.24,0xf0e9d6);
          beam(from(1.1),to(h(d+4)-.7),.12,0x91a6c4);
          beam(from(h(d)-.7),to(1.1),.12,0x91a6c4);
        }
        if(anderson&&i%3===0)along(lit,i,side*((side<0?left:right)[i]+.75),h(d),1.4,.5,.52,0xffffff);
        for(const y of [1.25,1.74])beam(from(y),to(y),.13,night?0xfeb962:0xb0b8bf);
        if(!anderson&&i%4===0)beam(from(-1),from(1.75),.21,0x96969f);
        if(night){
          const led=side*((side<0?left:right)[i]+.75);
          along(lit,i,led,1.68,3.8,.06,.08,anderson?0xffe4aa:0xadeaff);
        }
      }
      if(anderson&&h(d)>7.2&&h(d+4)>7.2){
        beam(edge(i,-1,h(d)),edge(i,1,h(d)),.24,0xa2bdd9);
        for(const side of [-1,1])beam(edge(i,side,h(d)),edge(j,-side,h(d+4)),.1,0xf0c899);
      }
    }
  }
  // The Fullerton faces the river from the south bank, behind the
  // hairpin. Recessed windows sit behind two-storey Doric colonnades.
  const hotel=(list,x,y,z,w,h,b,c)=>block(list,-1306+x*.94+z*.341,y,604-x*.341+z*.94,w,h,b,c,.348);
  hotel(solid,0,5,0,118,9,42,0xb7a88a);
  hotel(solid,0,20,0,113,24,37,0xc5b499);
  hotel(solid,0,34,0,97,7,30,0x99866d);
  for(const s of [-1,1]){
    for(let k=-9;k<=9;k++){
      for(let j=0;j<6;j++){
        const y=6.2+j*4.72,l=s*(j?18.58:21.2);
        hotel(solid,k*6,y,l,3.68,3.72,.3,0x493d34);
        hotel(lit,k*6,y,l+s*.23,3.06,3.35,.22,(k+j*7)%5?0xffc766:0x694c43);
        hotel(solid,k*6,y,l+s*.44,.21,3.38,.31,stone);
      }
      for(const x of [k*6-2.48,k*6+2.48]){
        hotel(lit,x,19.2,21*s,.65,18,.86,0xffe2ac);
        for(const y of [10.8,27.6])hotel(solid,x,y,21*s,1.12,1.1,1.22,0xece2c7);
      }
    }
    for(const y of [9.5,28.3,32.2]){
      hotel(solid,0,y,s*20,120,1.28,5.5,0xdfd5be);
      hotel(lit,0,y+.6,s*22.85,120,.26,.27,0xffdb90);
    }
    hotel(solid,s*50,34,0,17,7,39,0xe6d2b1);
    hotel(lit,s*50,37.6,0,18,.47,40,0xffedbb);
  }


  // Garage shutters, hospitality glazing, parapet and a continuous pit lane.
  const pitGlass=[];
  const glazing=tex(256,128,(g,w,h)=>{
    const grad=g.createLinearGradient(0,0,0,h);
    grad.addColorStop(0,'#152a4c');grad.addColorStop(.5,'#51788a');grad.addColorStop(1,'#111c36');
    g.fillStyle=grad;g.fillRect(0,0,w,h);
    if(night)for(let k=0;k<8;k++){
      g.fillStyle=['#d89c63','#7496ab','#3d5578','#e2c18e'][k%4];g.fillRect(k*32,8,30,h-32);
    }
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
    along(solid,i,-30,4.5,12.35,18,14,0xbfcad7);
    along(solid,i,-22.8,2.3,11.2,4.6,.24,0x414966);
    for(let j=0;j<2;j++){
      along(pitGlass,i,-22.7,6.5+3.65*j,11.8,2.7,.28,0xffffff);
      along(lit,i,-22.3,7.9+3.65*j,12.2,.23,1.2,0xfffbea);
    }
    along(solid,i,-28,14,12.3,.7,20,0x879fad);
    along(lit,i,-18,13.65,12.2,.3,.4,0xffffff);
    along(lit,i,-11,.022,12,.035,.31,0xffd447);
    for(const dx of [-4,0,4]){
      const [x,z]=at(i,-22.46);
      block(solid,x+dx*Math.cos(T[i]),Y[i]+2.2,z+dx*Math.sin(T[i]),.35,4.6,.57,stone,-T[i]);
    }
    along(lit,i,-22.35,4.35,11.8,.14,.46,0xffe6ae);
  }
  instanced(cube(),basic(glazing),pitGlass,false);
  function stand(lo,hi,side,rows){
    for(let d=lo;d<hi;d+=12){
      const i=station(d),offset=Math.max(left[i],right[i])+5;
      if(t.clearOf(...at(i,side*(offset+rows)))<17)continue;
      for(let k=0;k<rows;k++){
        along(solid,i,side*(offset+k*1.32),-1.1+k*.38,12.3,6.7+k*.76,1.38,0x455265);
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
  // A riverside park and rows of palms between the Flyer and the
  // expressway. Reserve clear views through the crowns at street level.
  const planting=[];
  for(let k=0;k<370;k++){
    const x=-1420+rand()*1480,z=-285+rand()*770;
    if(!free(x,z,7)||t.clearOf(x,z)<37||planting.some(([a,b])=>(x-a)**2+(z-b)**2<84))continue;
    planting.push([x,z]);
    const h=6+rand()*7;
    block(solid,x,h/2+1,z,.56,h+1,.56,0x554536);
    block(foliage,x,h+1,z,4+rand(),3.5,4,0x23553d);
    block(foliage,x+1.7,h+3,z-.8,3,3,3,0x356542);
  }
  for(let k=0;k<18;k++){
    const x=-333+k*17,z=282+26*Math.sin(k*.18);
    if(t.clearOf(x,z)<20||Math.abs(highway(z)-x)<18||
      sites.some(([a,b,m])=>Math.hypot(x-a,z-b)<m-8))continue;
    const y=9+k%4;
    beam([x,1,z],[x+1,y,z],.22,0x675443);
    for(let j=0;j<9;j++){
      const a=j*tau/9+k;
      panel(metal,2,4,(u,v)=>{
        const w=(u-.5)*1.8*Math.sin(v*Math.PI);
        return [x+1+v*5*Math.cos(a)-w*Math.sin(a),y+2.8*Math.sin(v*3.7)-.34*Math.abs(w),
          z+v*5*Math.sin(a)+w*Math.cos(a)];
      },j%2?0x366c41:0x517833);
    }
  }
  // Trees along the Padang and boulevard. Reject neighbouring road strands.
  for(let d=715;d<4250;d+=14){
    const i=station(d),s=rand()<.5?-1:1;
    if(d>2750&&d<3620||d>2130&&d<2520&&s<0)continue;
    const [x,z]=at(i,s*(18+rand()*14));
    if(t.clearOf(x,z)<17||overWater(x,z,4)||sites.some(([a,b,m])=>Math.hypot(a-x,b-z)<m+3))continue;
    const h=7+rand()*5;
    block(solid,x,Y[i]+h/2-2,z,.47,h+4,.47,0x4a4141);
    for(let j=0;j<3;j++){
      const a=j*2.09;
      block(foliage,x+1.6*Math.cos(a),Y[i]+h-j*.65,z+1.6*Math.sin(a),3,3.5,3,rand()>.5?0x164935:0x23523a);
    }
  }
  finish(metal,'Marina Bay structures');finish(lights,'Marina Bay trim');
  const framework=new G.InstancedMesh(new G.CylinderGeometry(1,1,1,4,1,true),basic(),rails.length);
  const matrix=new G.Matrix4();
  rails.forEach(({mid,q,r,length,c},k)=>{
    framework.setMatrixAt(k,matrix.compose(mid,q,new G.Vector3(r,length,r)));
    framework.setColorAt(k,new G.Color(c));
  });
  framework.frustumCulled=false;scene.add(framework);disposeList.push(framework.geometry,framework.material,framework);
  instanced(cube(),new G.MeshLambertMaterial({color:0xffffff}),solid,false);
  instanced(cube(),night?basic():new G.MeshLambertMaterial({color:0x9baab9}),lit,false);
  instanced(cube(),basic(people),seats,false);
  instanced(new G.IcosahedronGeometry(1,detail?1:0),new G.MeshLambertMaterial(),foliage,false);
}
if(typeof module!=='undefined')module.exports=buildMarinaBay;

