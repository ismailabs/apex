// Original, procedural scenery for the open road. Batches own only their
// buffers. Materials and road furniture are shared across streaming cells.
const WorldScene=(()=>{
 'use strict';
 const {bridges,tunnels,smooth,band,regions}=WorldRoad;
 const mix=(a,b,t)=>a+(b-a)*t,pi=Math.PI,sin=Math.sin,cos=Math.cos;
 const palette=[0xeac98e,0xc5ab7f,0x918878,0x739454,0x978458,0xbb8049,0xb25630,0x496444,0x38432b,0x596344,0x554946,0x7c9a47,0xa99686,0x56784b,0x567459,0x729543,0x685e57,0x797369,0xabbac6,0xd9e6f4,0xf2f6ff];
 function tint(a,b,f){
  const k=1-f;
  return (Math.round((a>>16)*k+(b>>16)*f)<<16)|(Math.round((a>>8&255)*k+(b>>8&255)*f)<<8)|Math.round((a&255)*k+(b&255)*f)
 }
 const shade=(a,k)=>k>1?tint(a,0xffffff,k-1):tint(0,a,k);
 class Batch{
  constructor(){this.v=[];this.c=[];this.uv=[]}
  tri(a,b,c,col){
   this.v.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2]);
   const r=(col>>16)/255,g=(col>>8&255)/255,l=(col&255)/255;
   this.c.push(r,g,l,r,g,l,r,g,l)
  }
  quad(a,b,c,d,col){this.tri(a,b,c,col);this.tri(a,c,d,col)}
  box([x,y,z],l,h,w,col,t=0){
   const u=cos(t)*l/2,v=sin(t)*l/2,p=-sin(t)*w/2,q=cos(t)*w/2;
   const corners=dy=>[[x-u-p,y+dy,z-v-q],[x+u-p,y+dy,z+v-q],[x+u+p,y+dy,z+v+q],[x-u+p,y+dy,z-v+q]];
   const a=corners(0),b=corners(h);
   this.quad(b[0],b[1],b[2],b[3],col);
   for(let k=0;k<4;k++){const j=(k+1)%4;this.quad(a[k],a[j],b[j],b[k],col)}
   this.quad(a[3],a[2],a[1],a[0],col)
  }
  cone([x,y,z],r,s,h,col,n=7,lean=0){
   const p=(j,rad,dy)=>[x+cos(j*2*pi/n)*rad+(dy?lean:0),y+dy,z+sin(j*2*pi/n)*rad];
   for(let j=0;j<n;j++){
    const a=p(j,r,0),b=p(j+1,r,0),c=p(j+1,s,h),d=p(j,s,h);
    this.tri(a,b,c,col);if(s){this.tri(a,c,d,col);this.tri(c,d,[x+lean,y+h,z],col)}
   }
  }
  mesh(mat){
   const g=new THREE.BufferGeometry();
   g.setAttribute('position',new THREE.Float32BufferAttribute(this.v,3));
   g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));
   if(this.uv.length)g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));
   g.computeVertexNormals();return new THREE.Mesh(g,mat)
  }
 }
 function create(w,env){
  const {P,T,NR,Y,width,bank,arc,branch,district,station,at}=w,root=env.scene;
  const opts={side:THREE.DoubleSide,vertexColors:true};
  const solid=new THREE.MeshLambertMaterial(opts),lamp=new THREE.MeshBasicMaterial(opts);
  const detail=typeof WorldArt==='undefined'?require('./world-art'):WorldArt;
  const maps=detail.textures(THREE);
  const mRoad=new THREE.MeshLambertMaterial(opts),snow={value:0},rain={value:0};
  const beamPose={value:new THREE.Vector4()},brightness={value:0},canopy={value:0};
  mRoad.onBeforeCompile=s=>{
   s.uniforms.aggregate={value:maps.grain};s.uniforms.carReflection=weather.reflected;s.uniforms.hasCars=weather.showCars;
   s.uniforms.canopy=canopy;s.uniforms.beamPose=beamPose;s.uniforms.brightness=brightness;s.uniforms.ice=snow;s.uniforms.rainFilm=rain;
   s.vertexShader='varying vec2 trail; varying vec2 pavement; varying float roadY; varying vec4 roadClip;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntrail=uv;pavement=position.xz;roadY=position.y;roadClip=projectionMatrix*modelViewMatrix*vec4(position,1.);');
   s.fragmentShader='varying vec2 trail; varying vec2 pavement; varying float roadY; varying vec4 roadClip; uniform sampler2D aggregate,carReflection;uniform float hasCars; uniform float ice,rainFilm,brightness,canopy;uniform vec4 beamPose;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec4 stone=texture2D(aggregate,trail/5.12);
    vec4 wear=texture2D(aggregate,trail*vec2(.105,.15625));
    float grit=stone.r;
    float laneWidth=clamp(length(dFdx(trail))*.04,0.,.25);
    float path=abs(trail.x);
    float wheel=min(abs(path-1.05),min(abs(path-2.85),abs(path-4.15)));
    float rubber=(1.-smoothstep(.04,.36+laneWidth,wheel))*(.44+wear.r);
    float repair=abs(path-3.53-.085*sin(trail.y*.54)-.19*(wear.r-.5));
    float seam=(1.-smoothstep(.009,.025+laneWidth,repair))*smoothstep(.38,.65,texture2D(aggregate,trail/32.).r);
    float lanes=1.-rubber;
    float tracks=mix(.38,.95,lanes)+.1*grit;
    float albedo=1.+(grit-.5)*.76+(wear.r-.5)*.19-.105*rubber-.44*seam;
    diffuseColor.rgb=mix(diffuseColor.rgb*albedo,vec3(.85,.90,.98),ice*tracks);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.39,.48,.56),rainFilm*(.08+.42*lanes));`).replace('#include <envmap_fragment>',`
    vec2 d=pavement-beamPose.xy;
    float ahead=dot(d,beamPose.zw);
    float off=abs(dot(d,vec2(-beamPose.w,beamPose.z)));
    float beam=smoothstep(1.,5.,ahead)*(1.-smoothstep(23.,74.,ahead))*
     (1.-smoothstep(1.+.07*ahead,3.+.18*ahead,off));
    vec3 eye=normalize(cameraPosition-vec3(pavement.x,roadY,pavement.y));
    float sheen=pow(1.-abs(eye.y),3.);
    vec3 micro=normalize(vec3(stone.g-.5,2.4,stone.b-.5));
    float spec=pow(1.-abs(dot(eye,micro)),4.)*(1.-stone.a*.74+rubber*.13+seam*.36);
    outgoingLight+=vec3(.107,.136,.155)*spec*(1.-ice)*(1.-brightness*.78);
    outgoingLight=mix(outgoingLight,vec3(.45,.59,.74),rainFilm*sheen*.54);
    if(rainFilm>.055&&hasCars>.5){
     vec2 sampleAt=roadClip.xy/roadClip.w*.5+.5;
     vec4 ghost=texture2D(carReflection,sampleAt+.006*vec2(grit-.5,sin(trail.y*13.)));
     outgoingLight=mix(outgoingLight,ghost.rgb,.68*ghost.a*rainFilm);
    }
    if(canopy>.01){
     vec2 p=pavement*.71;
     float shade=sin(p.x+p.y*1.5+sin(p.y*3.2))+.6*sin(dot(p,vec2(2.5,-1.4)))+.42*sin(7.*p.y+4.*p.x);
     outgoingLight*=1.-canopy*(.12+.19*smoothstep(-.75,.74,shade));
    }
    outgoingLight+=beam*brightness*vec3(.31,.32,.33);
    #include <envmap_fragment>`);
  };
  const mRamp=mRoad.clone();
  mRamp.onBeforeCompile=mRoad.onBeforeCompile;
  mRamp.polygonOffset=true;mRamp.polygonOffsetFactor=1;mRamp.polygonOffsetUnits=2;
  const mats=[solid,lamp,mRoad,mRamp],signs=new Map();
  function sign(text,point,t,parent){
   let mat=signs.get(text);
   if(!mat){
    const canvas=document.createElement('canvas');canvas.width=768;canvas.height=144;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#123e40';ctx.fillRect(0,0,768,144);
    ctx.strokeStyle='#d6f2da';ctx.lineWidth=6;ctx.strokeRect(7,7,754,130);
    ctx.fillStyle='white';ctx.font='bold 67px sans-serif';ctx.textAlign='center';ctx.fillText(text,384,94,704);
    mat=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(canvas),side:THREE.DoubleSide});
    mats.push(mat);signs.set(text,mat)
   }
   const panel=new THREE.Mesh(new THREE.PlaneGeometry(7.2,1.35),mat);
   signRefs.set(mat,(signRefs.get(mat)||0)+1);panel.userData.sign=text;panel.name='sign';
   panel.position.set(...point);panel.rotation.y=-pi/2-t;parent.add(panel)
  }
  function pt(i,l=0,h=0){const [x,z]=at(i,l);return [x,Y[i]+l*bank[i]+h,z]}
  const shift=([x,y,z],dy)=>[x,y+dy,z];
  const chest=(i,s,off,h=0)=>pt(i,s*(width[i]+off),h);
  const seed=n=>()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296);
  const cells=[],live=new Map(),shared=new Map(),signRefs=new Map();
  const terrain=w.terrain;
  const wind={value:0},time={value:0},dark={value:0};
  const flora=new THREE.MeshLambertMaterial(opts),landMat=new THREE.MeshLambertMaterial(opts);
  const cascade=new THREE.ShaderMaterial({
   side:THREE.DoubleSide,transparent:true,depthWrite:false,uniforms:{now:time,stone:{value:maps.grain},dusk:dark},
   vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 v;uniform sampler2D stone;uniform float now,dusk;
    void main(){
     float y=sqrt(max(.001,1.-v.y)),a=texture2D(stone,vec2(v.x*.43,y*.29-now*.13)).r;
     float b=texture2D(stone,vec2(v.x*.91,y*.8-now*.34)).r;
     float w=smoothstep(.0,.18,min(v.x,1.-v.x))*(.53+.5*a);
     vec3 c=mix(vec3(.26,.55,.64),vec3(.98,1.,1.),smoothstep(.34,1.6,a+b));
     gl_FragColor=vec4(c*(1.-.55*dusk),w);
    }`
  });
  mats.push(cascade);
  const facade=new THREE.MeshLambertMaterial(opts);
  const palmMat=new THREE.MeshLambertMaterial({...opts,map:maps.palm,alphaTest:.31});
  const leafMat=new THREE.MeshLambertMaterial({...opts,map:maps.canopy,alphaTest:.34});
  mats.push(palmMat,leafMat);
  mats.push(flora,landMat,facade);
  facade.onBeforeCompile=s=>{
   s.uniforms.glassTile={value:maps.glass};
   s.vertexShader='varying vec3 wallPos,wallN;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    mat4 building=modelMatrix*instanceMatrix;
    wallPos=(building*vec4(position,1.)).xyz;
    wallN=normalize(mat3(building)*normal);`);
   s.fragmentShader='uniform sampler2D glassTile;varying vec3 wallPos,wallN;\n'+s.fragmentShader.replace('#include <envmap_fragment>',`
    if(abs(wallN.y)<.6&&vColor.r<.86){
     vec3 eye=normalize(wallPos-cameraPosition),ray=reflect(eye,wallN);
     vec2 panel=vec2(abs(wallN.x)>.7?wallPos.z:wallPos.x,wallPos.y);
     vec4 pane=texture2D(glassTile,panel/vec2(28.8,29.6));
     vec3 sky=mix(vec3(.87,.88,.82),vec3(.23,.53,.8),smoothstep(.02,.76,ray.y));
     float skyline=.11+.17*sin(ray.x*19.+ray.z*8.)+.15*sin(ray.z*39.);
     sky+=vec3(.085)*smoothstep(.27,.75,sin(17.*ray.x+ray.z*36.)*sin(16.*ray.y));
     sky=mix(vec3(.12,.26,.36),sky,smoothstep(skyline,skyline+.03,ray.y));
     float fresnel=pow(1.-abs(dot(wallN,eye)),3.);
     outgoingLight=mix(outgoingLight*.65,sky,(.36+fresnel*.54)*pane.a)*(.38+pane.r*.9);
    }
    #include <envmap_fragment>`).replace('#include <fog_fragment>', `
     #ifdef USE_FOG
      float cityHaze=smoothstep(fogNear,fogFar*1.55,fogDepth);
      #ifdef LANDMARK
       cityHaze=smoothstep(140.,1220.,fogDepth);
      #endif
      gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,cityHaze*cityHaze);
     #endif`)
  };
  const landmarkGlass=facade.clone();
  landmarkGlass.defines={LANDMARK:1};
  landmarkGlass.onBeforeCompile=facade.onBeforeCompile;
  mats.push(landmarkGlass);
  flora.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{gust:wind,now:time,dusk:dark});
   s.vertexShader='attribute float bend; uniform float gust,now;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    #ifdef USE_INSTANCING
     if(bend>0. && (color.g>color.r*1.13 || color.r>0.8 && color.b>0.58 && color.g<0.85)){
      transformed.x+=.001*gust*sin(now*1.9+instanceMatrix[3].x*.23)*max(0.,position.y);
     }
    #endif`);
   s.fragmentShader='uniform float dusk;\n'+s.fragmentShader.replace('#include <envmap_fragment>',`
    if(vColor.r>.91&&vColor.g>.63&&vColor.b<.73)outgoingLight+=dusk*vColor*.85;
    #include <envmap_fragment>`)
  };
  palmMat.onBeforeCompile=flora.onBeforeCompile;
  leafMat.alphaTest=.27;
  leafMat.onBeforeCompile=s=>{
   flora.onBeforeCompile(s);
   s.fragmentShader=s.fragmentShader.replace('#include <envmap_fragment>',`
    // Translucent leaves scatter sunlight onto the back of the spray.
    if(vUv.x<.5||vUv.x>.75){
     vec3 diffuseSky=diffuseColor.rgb*mix(vec3(1.28,1.23,1.14),vec3(.26,.32,.42),dusk);
     outgoingLight=mix(outgoingLight,diffuseSky,.64)*(.76+.32*vUv.y);
    }
    #include <envmap_fragment>`)
  };
  // r128 selects USE_INSTANCING_COLOR on the material's first draw.
  // Keep tinted villas apart from plants with just vertex colors.
  const villaMat=flora.clone();
  villaMat.onBeforeCompile=flora.onBeforeCompile;
  const limestone=flora.clone();
  limestone.onBeforeCompile=s=>{
   flora.onBeforeCompile(s);
   s.uniforms.masonry={value:maps.grain};
   s.vertexShader='varying vec3 blockPoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nblockPoint=position;');
   s.fragmentShader='varying vec3 blockPoint;uniform sampler2D masonry;\n'+s.fragmentShader.replace('#include <envmap_fragment>',`
    vec2 wall=vec2(blockPoint.x+blockPoint.z,blockPoint.y);
    float mottling=texture2D(masonry,wall*.08).r;
    vec2 bond=wall*vec2(.83,2.8);
    bond.x+=.5*floor(mod(bond.y,2.));
    vec2 seam=abs(fract(bond)-.5);
    if(vColor.g>.57&&vColor.b>.43){
     outgoingLight*=.89+.18*mottling-.083*smoothstep(.452,.496,max(seam.x,seam.y));
    }
    if(blockPoint.y<3.3&&vColor.r>.79&&vColor.b<.48){
     float curtain=.5+.5*cos(wall.x*9.);
     outgoingLight*=.53+.087*curtain+.42*smoothstep(.2,2.9,wall.y);
    }
    if(blockPoint.y>4.7&&blockPoint.y<18.4&&vColor.b<.54){
     vec2 glass=vec2(fract(blockPoint.x/3.1+.5),fract((blockPoint.y-5.)/3.54));
     if(abs(glass.x-.5)<.014||abs(glass.y-.42)<.013)outgoingLight*=.42;
    }
    #include <envmap_fragment>`)
  };
  mats.push(limestone);
  const iron=flora.clone(),outcrop=flora.clone();
  iron.onBeforeCompile=s=>{
   flora.onBeforeCompile(s);
   s.fragmentShader=s.fragmentShader.replace('#include <fog_fragment>',
     'gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,.71*smoothstep(90.,1100.,fogDepth));')
  };
  outcrop.onBeforeCompile=s=>{
   s.uniforms.grit={value:maps.grain};
   s.vertexShader='varying vec3 cliff;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncliff=position;');
   s.fragmentShader='varying vec3 cliff; uniform sampler2D grit;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 q=vec2(cliff.x+cliff.z*.71,cliff.y+.1*cliff.x);
    float vein=texture2D(grit,q*.035).r-.5;
    float fleck=texture2D(grit,q*.25).r-.5;
    diffuseColor.rgb*=.92+vein*.44+fleck*.53+.115*sin(q.y*8.+vein*3.);`)
  };
  mats.push(villaMat,iron,outcrop);
  landMat.onBeforeCompile=s=>{
   s.uniforms.now=time;s.uniforms.soil={value:maps.grain};
   s.vertexShader='varying vec3 landPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlandPos=(modelMatrix*vec4(position,1.)).xyz;');
   s.fragmentShader='uniform sampler2D soil;uniform float now;varying vec3 landPos;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 p=landPos.xz;
    vec2 coord=p+landPos.y*vec2(.49,.66);
    vec4 soilDetail=texture2D(soil,coord*.148);
    float fine=soilDetail.r-.5,rough=texture2D(soil,coord*.046).r-.5;
    float large=texture2D(soil,coord*.006).r-.5;
    float sand=smoothstep(.12,.3,diffuseColor.r-diffuseColor.b);
    if(landPos.y>25.8&&landPos.y<26.1&&diffuseColor.r-diffuseColor.b<.14){
     vec2 joint=abs(fract(p*.4)-.5);
     diffuseColor.rgb*=.94+.11*smoothstep(.006,.024,min(joint.x,joint.y));
    }
    float ripple=sin(dot(p,vec2(4.4,1.3))+rough*2.+sin(p.y*.37)*2.);
    float strata=sin(landPos.y*2.4+sin(p.x*.034)*2.8+large*1.5);
    float rock=smoothstep(.32,1.25,length(vec2(dFdx(landPos.y),dFdy(landPos.y))));
    diffuseColor.rgb*=1.+fine*.39+rough*.27+large*.24+sand*ripple*.027+rock*strata*.078;
    diffuseColor.rgb+=smoothstep(.67,.88,diffuseColor.b)*smoothstep(.28,.54,fine)*.13*(1.+sin(now*2.+p.x));`)
  };
  const skyline=station(8496);
  function chain(a,b){
   for(let i=a;i<b;){
    const end=Math.min(i+64,b),j=(i+end)>>1;
    cells.push({i,end,x:P[j][0],z:P[j][1],skyline:[skyline,terrain.eiffel].some(k=>i<=k&&end>k)});i=end
   }
  }
  chain(0,w.END);for(const b of w.branches)chain(b.first,b.last);
  const matrix=new THREE.Object3D();
  function cluster(group,type,list){
   const lod=new THREE.LOD(),center=list[Math.floor(list.length/2)];
   lod.userData.skyline=type==='spire'||type==='eiffel';
   lod.position.set(center.x,center.y,center.z);
   const budget=quality();
   for(let l=0;l<3;l++){
    const key=type+l;
    if(!shared.has(key)){
     const geo=detail.shape(Batch,type,l).mesh(flora).geometry;
     const sway=new Uint8Array(geo.attributes.position.count);
     if(['palm','redwood','pine','sakura'].includes(type))sway.fill(1);
     geo.setAttribute('bend',new THREE.BufferAttribute(sway,1));
     geo.computeBoundingSphere();shared.set(key,geo)
    }
    const glazed=['tower','terrace','rotunda','spire'].includes(type);
    const geo=shared.get(key),mesh=new THREE.InstancedMesh(geo,type==='spire'?landmarkGlass:glazed?facade:type==='palm'?palmMat:['linden','redwood','pine','sakura'].includes(type)?leafMat:['butte','rock','crag','ice'].includes(type)?outcrop:type==='eiffel'?iron:type==='paris'?limestone:type==='villa'?villaMat:flora,list.length);
    mesh.userData.library=true;mesh.userData.anchors=list;mesh.userData.level=l;
    const box=new THREE.Box3(),sphere=new THREE.Sphere();
    for(const [j,p] of list.entries()){
     matrix.position.set(p.x-center.x,p.y-center.y,p.z-center.z);
     matrix.rotation.set(0,-p.a,0);matrix.scale.setScalar(p.scale);
     if(type==='paris')mesh.setColorAt(j,new THREE.Color([0xffebdb,0xfff7e8,0xf9ece4,0xebeef7,0xf9d6bd][p.i%5]));
     if(type==='villa')mesh.setColorAt(j,new THREE.Color([0xffc892,0xd6ebea,0xfffcf7,0xf8b397,0xe9e0b9][p.i%5]));
     if(type==='spire')mesh.setColorAt(j,new THREE.Color(0xffffff));
     if(glazed&&type!=='spire'){
      matrix.scale.y*=p.stretch;
      mesh.setColorAt(j,new THREE.Color([0xf0f6ff,0xa9d4ec,0xffe6c1,0xbed4ce,0xd0dfef][p.i%5]))
     }
     matrix.updateMatrix();
     mesh.setMatrixAt(j,matrix.matrix);sphere.copy(geo.boundingSphere).applyMatrix4(matrix.matrix);
     box.union(sphere.getBoundingBox(new THREE.Box3()))
    }
    mesh.userData.sphere=box.getBoundingSphere(new THREE.Sphere());
    mesh.castShadow=l===0&&budget.q>=2;mesh.userData.shade=['paris','linden','tower','rotunda','terrace','spire','palm','pine','redwood','sakura'].includes(type);
    lod.addLevel(mesh,l===0?0:l===1?budget.near:budget.mid)
   }
   lod.autoUpdate=false;group.add(lod)
  }
  function quality(){
   if(typeof Graphics!=='undefined'&&Graphics.worldBudget)return Graphics.worldBudget();
   return {q:2,near:80,mid:320,range:760}
  }
  const tiles=new Map(),tileSize=256;
  function makeLand(a,b){
   const side=tileSize/terrain.step,n=side+1,x=a*tileSize,z=b*tileSize;
   const positions=[],colors=[],indices=[];
   const normals=[],stride=terrain.nearRoad(x,z)?1:4;
   // A straight fan stitches each coarse boundary to four-metre neighbours.
   const vertices=new Map();
   function vertex(i,j){
    const index=j*n+i;
    if(vertices.has(index))return vertices.get(index);
    const k=positions.length/3;vertices.set(index,k);
    const step=terrain.step,u=x+i*step,v=z+j*step,y=terrain.height(u,v);
    positions.push(i*step,y,j*step);
    const id=terrain.region(u,v),base=palette[id];
    const dx=terrain.height(u-step,v)-terrain.height(u+step,v),dz=terrain.height(u,v-step)-terrain.height(u,v+step);
    const scale=1/Math.sqrt(dx*dx+dz*dz+4*step*step);
    normals.push(dx*scale,2*step*scale,dz*scale);
    const color=id>=17?tint(0x777887,0xe2f3ff,smooth(4390,5280,y+cos(u*.05)*135)):base;
    const f=(id>=17||id===0||id===6?.74:.89)+.057*sin(u*.17+v*.23)+.052*sin(u*.04-v*.038);
    colors.push((color>>16)/255*f,(color>>8&255)/255*f,(color&255)/255*f);
    return k
   }
   for(let j=0;j<side;j+=stride)for(let i=0;i<side;i+=stride){
    const u=i+stride,v=j+stride;
    const a=vertex(i,j),b=vertex(i,v),c=vertex(u,v),d=vertex(u,j);
    if(stride===1||i&&j&&u<side&&v<side){indices.push(a,b,c,a,c,d);continue}
    const points=[a];
    if(!i)for(let k=j+1;k<v;k++)points.push(vertex(i,k));
    points.push(b);
    if(v===side)for(let k=i+1;k<u;k++)points.push(vertex(k,v));
    points.push(c);
    if(u===side)for(let k=v-1;k>j;k--)points.push(vertex(u,k));
    points.push(d);
    if(!j)for(let k=u-1;k>i;k--)points.push(vertex(k,j));
    const centre=vertex((i+u)/2,(j+v)/2);
    for(let k=0;k<points.length;k++)indices.push(centre,points[k],points[(k+1)%points.length])
   }
   const geo=new THREE.BufferGeometry();
   geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
   geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex(indices);
   geo.setAttribute("normal",new THREE.Float32BufferAttribute(normals,3));
   const mesh=new THREE.Mesh(geo,landMat);mesh.position.set(x,0,z);
   mesh.userData.tile=[a,b];mesh.receiveShadow=true;root.add(mesh);mesh.updateMatrixWorld(true);tiles.set(a*100000+b,mesh)
  }
  function make(cell){
   const group=new THREE.Group(),g=new Batch(),lit=new Batch(),road=new Batch(),edge=new Batch();
   group.userData.span=cell;
   const items=new Map();
   for(let k=cell.i;k<cell.end;k+=32){
    for(const p of terrain.props(k,Math.min(k+32,cell.end))){
     const sector=WorldRoad.city(arc[p.i])?32:16;
     const key=p.type+':'+Math.floor((p.i-cell.i)/sector);
     if(!items.has(key))items.set(key,[]);
     items.get(key).push(p)
    }
   }
   for(const list of items.values())cluster(group,list[0].type,list);
   function beam(a,b,r,col,batch=g){
    const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),d=B.clone().sub(A).normalize();
    const u=new THREE.Vector3().crossVectors(d,Math.abs(d.y)>.91?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0)).normalize().multiplyScalar(r*.5);
    const v=new THREE.Vector3().crossVectors(d,u);
    const corner=(p,k)=>p.clone().addScaledVector(u,k===0||k===3?-1:1).addScaledVector(v,k<2?-1:1).toArray();
    for(let k=0;k<4;k++)batch.quad(corner(A,k),corner(A,(k+1)%4),corner(B,(k+1)%4),corner(B,k),col)
   }
   function foot(i,s,off){
    const [x,z]=at(i,s*(width[i]+off));return [x,terrain.ground(x,z)-.35,z]
   }
   function signpost(i,text,over=true,reverse=false){
    const metal=new Batch(),holder=new THREE.Group();
    holder.userData.gantry='gantry'+i;group.add(holder);
    const p=pt(i,0,over?8:3.4);
    if(over){
     for(const s of [-1,1]){
      const q=chest(i,s,1.7,8.3);
      beam(w.deck[i]?chest(i,s,1.7,-.7):foot(i,s,1.7),q,.27,0x657684,metal);
      beam(q,pt(i,0,8.3),.24,0x99a9af,metal)
     }
     const t=T[i]+(reverse?pi:0);
     sign(text,[p[0]-.26*cos(t),p[1],p[2]-.26*sin(t)],t,holder)
    }else{
     const q=chest(i,1,5,3.4);
     beam(foot(i,1,5),q,.19,0x9cabb4,metal);
     sign(text,[q[0]-.16*cos(T[i]),q[1],q[2]-.16*sin(T[i])],T[i],holder)
    }
    holder.add(metal.mesh(solid))
   }
   function landmark(i){
    const m=arc[i],t=T[i],id=district[i],side=-1;
    function animated(mesh,move){
     group.add(mesh);group.userData.motion??=[];move.mesh=mesh;group.userData.motion.push(move);move(0)
    }
    // Built-up waterfront. Deck piles are sunk to the local seabed.
    if(id===0&&(m===380||m===1840||m===3576)||id===14&&m===161600){
     const y=terrain.water(i)+3.8;
     for(let j=0;j<23;j++){
      const [x,z]=at(i,-18-j*4),bottom=terrain.ground(x,z)-1;
      if(!terrain.clear(x,z,4))continue;
      g.box([x,y-.48,z],5.45,.48,4.05,0x9b6442,t);
      for(const s of [-1,1]){
       const a=x+s*cos(t)*2.36,b=z+s*sin(t)*2.36;
       const base=Math.min(terrain.ground(a,b)-1,bottom,y-1);
       g.cone([a,base,b],.27,.22,y-base+.55,0x674536,10)
      }
     }
    }
    if(id===0&&m<3576){
     const p=chest(i,-1,12),q=chest(i+1,-1,12);
     const d=terrain.ground(p[0],p[2]),e=terrain.ground(q[0],q[2]);
     if(Math.abs(d-e)<1.7){
      for(let j=0;j<6;j++){
       const x=mix(p[0],q[0],j/6),z=mix(p[2],q[2],j/6);
       g.box([x,mix(d,e,j/6)-.18,z],.65,.48,2.5,j%2?0xa97046:0xc18d62,t)
      }
     }
    }
    if((id===0||id===3||id===1)&&i%94===0){
     const p=at(i,-124);
     if([-23,-11,0,11,23].every(d=>terrain.ground(p[0]+d,p[1])<terrain.water(i)-.85)&&terrain.clear(...p,28)){
      const hull=new Batch(),big=id===1,L=big?24:8;
      hull.box([0,-.7,0],L,1.63,L*.28,0x263f5b);
      hull.box([0,.93,0],L*.98,.4,L*.27,0xe3e6df);
      hull.box([-L*.18,1.33,0],L*.37,L*.11,L*.21,0xe9eef1);
      hull.box([-L*.18,1.81,0],L*.39,.39,L*.22,0x274d66);
      hull.box([0,1.33,0],.1,8,.1,0x454f58);
      if(!big)hull.tri([0,9,0],[0,2,0],[4,2,0],0xfff6ce);
      else for(let n=0;n<4;n++)hull.box([3+n*2,1.32,0],1.75,1.75,5,n%2?0xb7492f:0x1d8190);
      const boat=hull.mesh(solid);boat.name='boat';boat.userData.level=terrain.water(i);
      animated(boat,time=>{boat.position.set(p[0]+11*sin(time*.067),terrain.water(i)+.15*sin(time+i),p[1]);boat.rotation.set(.05*sin(time+i),-t,0)})
     }
    }
    const cross=w.bounds(i)?.type==='street';
    const junction=WorldRoad.crossings.find(v=>Math.abs(v-m)===20);
    if((id===2||id===12)&&junction){
     const dir=m<junction?1:-1,post=chest(i,dir,1.9,7.55);
     beam(foot(i,dir,1.9),post,.24,0x393f45);
     beam(post,pt(i,0,7.55),.19,0x394451);
     for(const l of cross?[2.2]:[1.7,4.65]){
      const p=pt(i,l*dir,6.85);
      g.box(shift(p,-.82),.45,1.6,.76,0x151a20,t);
      for(const dy of [-.48,0,.48]){
       const q=pt(i,l*dir,6.85+dy);
       g.box([q[0]-.23*cos(t)*dir,q[1]-.18,q[2]-.23*sin(t)*dir],.06,.36,.41,0x323337,t)
      }
      const bulb=new THREE.Mesh(new THREE.SphereGeometry(.205,10,6),new THREE.MeshBasicMaterial());
      bulb.userData.ownMaterial=true;bulb.name='signal';
      animated(bulb,time=>{
       const phase=WorldSim.signal(time,cross),red=phase==='red';
       bulb.position.set(p[0]-.3*cos(t)*dir,p[1]+(red?.48:phase==='amber'?0:-.48),p[2]-.3*sin(t)*dir);
       bulb.material.color.setHex(red?0xff2213:phase==='amber'?0xffac1a:0x25ff70)
      })
     }
    }
    if(i===terrain.triomphe){
     // Inset voussoirs over the axis of the Champs-Élysées. Both piers
     // sit outside the carriageway, with a clear vaulted opening.
     const stone=0xe4c79c,gold=0xffce74,shadow=0x896851;
     const p=(along,y,lat)=>[P[i][0]+along,Y[i]+y,P[i][1]+lat];
     const box=(x,y,z,l,h,d,c)=>g.box(p(x,y,z),l,h,d,c);
     for(const side of [-1,1]){
      box(0,-1,side*16.8,19,36,14,stone);
      for(const [y,h] of [[0,1.6],[2,.6],[18.9,.84],[32,.72]])box(0,y,side*16.8,20,h,14.5,0xeed3b0);
      for(const end of [-1,1]){
       box(end*9.62,3.1,side*16.8,.31,14,8.8,shadow);
       for(let k=0;k<8;k++){
        const z=side*16.8+(k-3.5)*.97;
        box(end*9.91,3.14,z,.54,11.6+1.8*sin(k*2.7),.87,k%2?0xd0ae86:0xbf996e)
       }
       for(const z of [11.45,22.2])box(end*9.65,2,side*z,.58,29,.78,0xf5daba);
       lit.box(p(end*9.99,2.5,side*16.8),.14,.13,8,gold)
      }
     }
     const vault=(k,x,r)=>p(x,19+r*sin(k*pi/32),r*cos(k*pi/32));
     for(let k=0;k<32;k++){
      g.quad(vault(k,-9.51,9.8),vault(k+1,-9.51,9.8),vault(k+1,9.51,9.8),vault(k,9.51,9.8),k%2?0x91795f:0x85654c);
      for(const side of [-1,1]){
       const a=vault(k,9.55*side,9.8),b=vault(k+1,9.55*side,9.8);
       g.quad(a,b,[b[0],Y[i]+34,b[2]],[a[0],Y[i]+34,a[2]],stone);
       g.quad(vault(k,9.81*side,9.8),vault(k+1,9.81*side,9.8),vault(k+1,9.81*side,11),vault(k,9.81*side,11),k%2?0xf6d8a4:0xe1b77c)
      }
     }
     box(0,33,0,20.5,1.26,49,0xffdcab);box(0,34.23,0,19.8,5.3,48,stone);
     box(0,39.5,0,20.65,.75,49,0xf8dbb5);box(0,40.2,0,18.9,1.1,47,0x927352);
     for(const end of [-1,1]){
      for(let k=-9;k<=9;k++)box(10*end,35.1,k*2.4,.4,3.5,1.92,k%2?0xcfa87b:0xb8936a);
      lit.box(p(10.2*end,34,0),.15,.18,48,gold)
     }
    }
    if(!branch[i]&&m>=128092&&m<129084&&(m-128092)%128===0){
     const r=terrain.seine,offset=m-128000,L=Math.min(128,r.end-offset),D=r.far-r.near;
     const river=new THREE.Mesh(new THREE.PlaneGeometry(L,D,14,10),waterMat);
     river.name='Seine';river.rotation.x=-pi/2;river.position.set(r.x+offset+L/2,r.y,r.z+r.near+D/2);group.add(river);
     for(const z of [r.near,r.far]){
      const side=z===r.near?-1:1;
      const q=(d,h,l=0)=>[r.x+offset+d,35+h,r.z+z+side*l];
      for(let k=0;k<L;k+=8){
       g.box(q(k+4,-9),8.01,9,3.6,k%24?0xc4ae94:0xad9d88);
       g.box(q(k+4,0),8.01,.55,3.82,0xe8d3b2);
       beam(q(k,.55),q(k,1.66),.13,0x222f37);
       beam(q(k,1.66),q(k+8,1.66),.12,0x27353c);
       if(k%32===0){
        beam(q(k,.2,2),q(k,5,2),.17,0x242c36);
        lit.cone(q(k,4.62,2),.28,.44,.97,0xffca5c,8);
        g.cone(q(k,5.6,2),.53,.09,.42,0x202932,8)
       }
      }
     }
     for(const u of [r.start,r.end])if(u===offset||u===offset+L)g.box([r.x+u,26,r.z+(r.far+r.near)*.5],6,9,D,0xa7927c)
    }
    if(id===9&&i%8===0&&!w.junction[i]){
     for(const s of [-1,1]){
      const p=chest(i,s,2.6,8.75);
      beam(foot(i,s,2.6),p,.19,0x59342b);
      beam(p,pt(i,0,7.9),.075,0x3f2926);
      for(let j=1;j<5;j++){
       const q=pt(i,s*j*2,7.93+j*.18);
       lit.cone(shift(q,-.91),.33,.3,.93,j%2?0xff483b:0xffd68a,12);
       g.cone(shift(q,-1.03),.18,.22,.14,0x442722,8)
      }
     }
    }
    if(!branch[i]&&terrain.falls.includes(m)){
     const [x,z]=at(i,34),base=terrain.ground(x,z),top=base+43;
     const rock=(u,y,d)=>[x+u*cos(t)+d*sin(t),y,z+u*sin(t)-d*cos(t)];
     for(let k=-4;k<=4;k++){
      const p=rock(k*3,0,0),low=terrain.ground(p[0],p[2])-11;
      const h=top-low+(Math.abs(k)>2?8+5*cos(k*3):1);
      g.cone(rock(k*3,low,0),7,6,h,k%2?0x766a60:0x615e56,9,k*.36);
      for(let j=0;j<5;j++){
       const a=rock(k*3,low+(h-5)*j/5,2);
       g.cone(a,5.6,4,5+3*sin(k+3*j),j%2?0x564f48:0x84786a,7)
      }
     }
     const falls=new Batch();
     for(let j=0;j<14;j++){
      const p=(u,v)=>rock(u*(14+8*(1-v)),base-8+v*52,7+6*(1-v)**.6);
      const a=j/14,b=(j+1)/14;
      falls.quad(p(-.5,a),p(.5,a),p(.5,b),p(-.5,b),0xffffff);
      falls.uv.push(0,a,1,a,1,b,0,a,1,b,0,b)
     }
     group.add(falls.mesh(cascade))
    }
    const site=terrain.sandstoneArch(i);
    if(site){
      const {x,y,z}=site;
      const arch=r=>[x+31*cos(r)*cos(t),y+40*sin(r),z+31*cos(r)*sin(t)];
      for(let n=0;n<22;n++)beam(arch(n*pi/22),arch((n+1)*pi/22),10+2*sin(n*.7),0xb65431);
      for(const p of [arch(0),arch(pi)]){
       const low=Math.min(y-5,terrain.ground(p[0],p[2])-8);
       g.cone([p[0],low,p[2]],11,6,y-low+7,0xa24b30,11)
      }
    }
    if(m===200072){
     // Summit observatory, a segmented copper dome on a rock plinth.
     const [x,z]=at(i,36),y=Y[i],ground=terrain.ground(x,z);
     g.cone([x,ground-15,z],21,16,y-ground+16,0x464655,36);
     for(let k=0;k<3;k++){
      g.cone([x,y+1+k*4,z],15-k,15-k,4,0x344968,48);
      lit.cone([x,y+3+k*4,z],15.08-k,15.08-k,1.2,0xffdd93,48);
      g.cone([x,y+4.3+k*4,z],16-k,16-k,.62,0xeaeaf3,48)
     }
     const dome=(a,h)=>[x+13*cos(a)*cos(h),y+13+13*sin(h),z+13*sin(a)*cos(h)];
     for(let j=0;j<52;j++){
      const a=j*pi/26,b=(j+1)*pi/26;
      for(let n=0;n<18;n++){
       const u=n*pi/36,v=(n+1)*pi/36;
       g.quad(dome(a,u),dome(a,v),dome(b,v),dome(b,u),j>=25&&j<28?0x1e2a3e:j%4?0xe5ae76:0xb88456);
       if(j%4===0)beam(dome(a,u),dome(a,v),.21,0x875934)
      }
      if(j%2===0)beam([x+15*cos(a),y,z+15*sin(a)],[x+13*cos(a),y+13,z+13*sin(a)],.53,0xd0d6e4)
     }
     beam([x-7,y+18,z],[x-19,y+30,z],3.6,0x263759);
     beam([x-18,y+29,z],[x-20,y+31,z],4.2,0xdba761)
    }
   }
   for(let i=cell.i;i<cell.end;i++){
    if(!w.branch[i]||w.bounds(i).type==='street')landmark(i);
    if(WorldRoad.city(arc[i])&&!w.gap(i)&&!w.gap(i+1)){
     for(const side of [-1,1]){
      const a=terrain.edge(i,side),b=terrain.edge(i+1,side);
      const u=chest(i,side,.23,.072),v=chest(i+1,side,.23,.072);
      if(terrain.clear(a[0],a[2],.4)&&terrain.clear(b[0],b[2],.4)){
       g.quad(u,v,shift(b,.12),shift(a,.12),i%2?0x928f87:0x96938b);
       g.quad(u,v,chest(i+1,side,.48,.075),chest(i,side,.48,.075),i%2?0xc4bba8:0x353b42);
       g.quad(u,v,shift(v,-.72),shift(u,-.72),0xc4c3b6)
      }
     }
    }
    const j=i+1,m=arc[i],id=district[i],t=T[i],b=w.bounds(i),a=width[i],e=width[j];
    const bridge=w.deck[i]&&w.deck[j]&&w.deck[i]===w.deck[j];
    const tunnel=terrain.tunnelAt(i);
    function strip(u,v,x,y,col,batch=g,h=.034){
     const p=pt(i,u,h),q=pt(j,x,h),r=pt(j,y,h),s=pt(i,v,h);
     // Split paint at the pavement diagonal. Otherwise a stripe floats
     // above the inner triangle when climbing through a banked hairpin.
     if(batch===g&&h>0&&h<.1&&Math.abs(w.slope[i])+Math.abs(w.bank[i])>.06){
      const lo=pt(i,-a,h),hi=pt(j,e,h);
      const diagonal=t=>lo.map((v,k)=>mix(v,hi[k],t));
      const l=diagonal((u+a)/(2*a)),b=diagonal((v+a)/(2*a));
      batch.quad(p,l,b,s,col);batch.quad(l,q,r,b,col)
     }else batch.quad(p,q,r,s,col)
    }
    strip(-a,a,-e,e,id===2||id===12?0x404249:id>=17?0x535e70:0x3b4049,road,0);
    const s=i%128*4;road.uv.push(-a,s,-e,s+4,e,s+4,-a,s,e,s+4,a,s);
    const highway=!b&&WorldRoad.divided(m),one=b?.type==='oneway';
    // Keep both directions free of longitudinal paint from stop to stop.
    const crossing=WorldRoad.city(m)?WorldRoad.crossings.find(v=>Math.abs(m+2-v)<21):null;
    if(crossing&&Math.abs(m+2-crossing)===14){
     const n=Math.floor((Math.min(a,e)-.48)/.96);
     for(let k=-n;k<=n;k++)strip(k*.96-.255,k*.96+.255,k*.96-.255,k*.96+.255,0xf7f7e9);
    }
    if(crossing&&Math.abs(m+2-crossing)===18){
     const k=m<crossing?i:i+1,dir=m<crossing?1:-1;
     const bar=pt(k,dir*a/2,.037);
     g.box(bar,.42,.02,a-.38,0xeeeeee,t)
    }
    if(!crossing&&!w.junction[i]&&!w.junction[j]){
     if(!one)for(const side of [-1,1]){
      const c=side*(highway?.165:.12);strip(c-.068,c+.068,c-.068,c+.068,0xffc558)
     }
     if(i%3===0){
      if(highway)for(const side of [-1,1])strip(side*a*.51-.075,side*a*.51+.075,side*e*.51-.075,side*e*.51+.075,0xfdfdf4);
      if(one)strip(-.08,.08,-.08,.08,0xffffff)
     }
    }
    for(const side of [-1,1]){
     const gap=w.gap(i)||w.gap(j)||!!crossing;
     if(!gap)strip(side*(a-.27),side*(a-.11),side*(e-.27),side*(e-.11),0xfffdf3);
     const p=pt(i,side*a),q=pt(j,side*e);
     if(terrain.rail(i,side)&&terrain.rail(j,side)){
      const rail=(k,h)=>chest(k,side,.32,h);
      for(const h of [.49,.62,.77])beam(rail(i,h),rail(j,h),.135,h===.62?0x788795:0xdbe5ea);
      const bottom=bridge?rail(i,-.68):foot(i,side,.32);
      beam(bottom,rail(i,.85),.145,0x566475);
      if(bridge)beam(bottom,pt(i,a*side,-.7),.22,0x536370);
      if(i%3===0)beam(rail(i,.82),rail(i,.98),.18,side<0?0xffba49:0xfff7e9,lit)
     }
     if(!bridge&&(!gap||!b&&terrain.clear(...at(i,side*(a+3)),.1))){
      const left=terrain.edge(i,side),right=terrain.edge(j,side);
      edge.quad(p,q,right,left,shade(palette[id],.88));
      edge.quad(left,right,shift(right,-4),shift(left,-4),shade(palette[id],.7))
     }
     if(bridge){
      g.quad(p,q,shift(q,-1.22),shift(p,-1.22),0x677384);
      if(id===1){
       const wire=k=>{const d=arc[k];return d<4540?5+91*((d-4040)/500)**2:d>6440?5+91*((6940-d)/500)**2:6+90*((d-5490)/950)**2};
       const post=k=>chest(k,side,2.5,wire(k));
       beam(post(i),post(j),.74,0xd2412b);
       if(i%5===0){
        beam(chest(i,side,2.5,-.7),post(i),.18,0xd54935);
        beam(chest(i,side,2.65,-.72),pt(i,0,-.72),.67,0x9b4534)
       }
       if(m===4540||m===6440){
        const f=foot(i,side,2.5);
        beam(f,chest(i,side,2.5,107),4,0xb33627);
        for(const y of [17,49,83])beam(chest(i,side,2.5,y),pt(i,0,y+12),1.2,0xd1412e);
        beam(chest(i,side,4.48,-.5),chest(i,side,4.48,107),.7,0xef6941)
        for(const y of [18,50,84,97])beam(chest(i,side,2.5,y),pt(i,0,y),3,0xe45235)
       }
      }
     }
     if(tunnel){
      const open=id!==15&&side===-1;
      if(!open||i%3===0){
       const u=chest(i,side,1.25,-1),v=chest(j,side,1.25,-1);
       g.quad(u,v,shift(v,9.2),shift(u,9.2),i%2?0x80858b:0x878d93)
      }
      if(i%3===0)beam(chest(i,side,1.3,7.8),pt(i,0,7.8),.7,0x485260);
      beam(chest(i,side,.95,7.1),chest(j,side,.95,7.1),.18,0xffedaf,lit)
     }
    }
    if(bridge){
     strip(-a,a,-e,e,id===7?0x69422a:0x5c6670,g,-1.22);
     const y=terrain.pierBase(i);
     if(y!==null){
       g.box([P[i][0],y-1,P[i][1]],3.6,Y[i]-y-.14,6,0x84888a,t);
       g.box([P[i][0],Y[i]-2.6,P[i][1]],4.1,1.47,a*1.7,0x677684,t);
       for(const s of [-1,1]){
        const pos=(k,h)=>pt(w.next(i,s*k),0,-1.55-h);
        for(let n=0;n<7;n++)beam(pos(n,10*(1-n/7)**2),pos(n+1,10*(1-(n+1)/7)**2),1.3,0xb6ad9b)
       }
     }
     if(id===7)strip(-a,a,-e,e,i%2?0x876445:0x916f50,g,.012)
    }
    if(tunnel)strip(-a-1.6,a+1.6,-e-1.6,e+1.6,0x747c87,g,8);
    if(!b&&m>=200056&&m<200144){
     // A pair of level parking terraces flanks the summit turnaround.
     for(const side of [-1,1]){
      strip(6.5*side,12*side,6.5*side,12*side,0x606975,g,.02);
      beam(pt(i,6.5*side,.045),pt(i,12*side,.045),.09,0xffffff);
      if(i%4===0){
       const q=pt(i,side*14.6,1.2);
       beam(foot(i,side,14.6-a),q,.16,0x5a6573);
       lit.cone(q,.25,.19,.42,0xffd483,12)
      }
     }
    }
    if(!b&&i!==w.START&&i!==w.FINISH&&regions.some(r=>r.start===m)){
     const suffix=w.limit(i)?w.limit(i)+' km/h':m/1000+' km';
     signpost(i,regions[id].name+'   '+suffix,false)
    }
    if(!b&&i+45<w.END&&w.ends.has(i+45)){
     const k=w.ends.get(i+45),dest=w.bounds(k);
     if(k!==dest.last){
      const name=k===dest.mid?dest.link:dest.name,s=k===dest.mid?-dest.side:dest.side;
      signpost(i,(s<0?'↖  ':'')+name+(s>0?'  ↗':'')+'   180 m')
     }
    }
    if(!b&&w.ends.has(i-45)){
     const k=w.ends.get(i-45),dest=w.bounds(k);
     if(k!==dest.first&&dest.type!=='oneway'){
      const name=k===dest.mid?dest.link:dest.name,s=dest.link&&k===dest.last?dest.side:-dest.side;
      signpost(i,(s<0?'↖  ':'')+name+(s>0?'  ↗':'')+'   180 m',true,true)
     }
    }
    if(!b&&w.limit(i)!==w.limit(i-1)&&w.limit(i)&&!regions.some(r=>r.start===m))signpost(i,w.limit(i)+' km/h   ·   SPEED ZONE',false);
    if(b?.link&&(i===b.mid-45||i===b.mid+45))signpost(i,b.link+'   180 m',true,i>b.mid);
    if(b&&i===b.first+32)signpost(i,b.name+'   '+(b.length/1000).toFixed(1)+' km')
   }
   for(const [batch,mat,name] of [[road,w.branch[cell.i]?mRamp:mRoad,'pavement'],[edge,landMat,'verge'],[g,solid,'structure'],[lit,lamp,'lighting']])if(batch.v.length){
    const mesh=batch.mesh(mat);mesh.name=name;mesh.receiveShadow=name==='pavement'||name==='verge';group.add(mesh)
   }
   group.updateMatrixWorld(true);root.add(group);live.set(cell,group)
  }
  const effects=new THREE.Group();root.add(effects);
  // Layered ridgelines surround the moving view beyond the detailed cuttings.
  const ridges=[],rand=seed(5903);
  // Horizon geometry has a fixed bearing. A secondary line of foothills
  // occludes the foot of each peak. Vary snow lines by aspect and strata.
  for(let layer=0;layer<2;layer++){
   const positions=[],colors=[],indices=[],n=368,r=layer?756:496,rows=9,points=[];
   for(let i=0;i<n;i++){
    const a=i*pi*2/n,L=layer*4;
    const peak=Math.pow(Math.max(0,1-Math.abs(sin(a*2.5+L+.13))),1.6);
    const h=54+peak*218+24*sin(a*6+L)+27*sin(a*14+L)+11*sin(a*31)+13*rand();
    const ridge=sin(a*16+L)*34+sin(a*23)*21;
    const row=[];
    for(let j=0;j<=rows;j++){
     const t=j/rows,angular=a+.038*(1-t)*sin(a*8+L);
     const radius=r+(ridge+(rand()-.5)*14)*(1-t*.62)-134*(1-t);
     const y=j===0?-380:j===rows?h:(t*t*.6+t*.4)*h+13*rand()-18*(1-t);
     row.push([cos(angular)*radius,y,sin(angular)*radius])
    }
    points.push(row)
   }
   for(let i=0;i<n;i++)for(let j=0;j<=rows;j++){
    const p=points[i][j],q=j/rows,rock=tint(0x425764,0x9da7ba,q);
    const cover=smooth(52,165,p[1]+20*sin(i*.25)+rand()*18);
    const c=tint(rock,0xfff7fc,cover);
    positions.push(...p);colors.push((c>>16)/255,(c>>8&255)/255,(c&255)/255);
    const a=i*(rows+1)+j,b=((i+1)%n)*(rows+1)+j;
    if(j<rows)indices.push(a,b,b+1,a,b+1,a+1)
   }
   const ridgeGeo=new THREE.BufferGeometry();
   ridgeGeo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
   ridgeGeo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
   ridgeGeo.setIndex(indices);ridgeGeo.computeVertexNormals();
   const mesh=new THREE.Mesh(ridgeGeo,new THREE.MeshLambertMaterial({...opts,fog:true}));
   mesh.material.onBeforeCompile=s=>{
    s.uniforms.lowHaze={value:scene.fog.color};
    s.vertexShader='varying float ridgeHeight;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nridgeHeight=position.y;');
    s.fragmentShader='varying float ridgeHeight;uniform vec3 lowHaze;\n'+s.fragmentShader.replace('#include <envmap_fragment>','outgoingLight=mix(lowHaze,outgoingLight,smoothstep(-58.,68.,ridgeHeight));\n#include <envmap_fragment>').replace('#include <fog_fragment>','gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,smoothstep(90.,max(980.,fogFar),fogDepth)*.8);')
   };
   mats.push(mesh.material);effects.add(mesh);ridges.push(mesh)
  }
  const cone=new Batch();
  for(let j=0;j<40;j++){
   const p=(i,r,h)=>[r*cos(i*pi/20),h,r*sin(i*pi/20)];
   for(const k of [0,1,2]){
    const rad=[245,148,82,22],h=[-100,32,84+12*sin(j*2),160];
    const hn=i=>k===1?84+12*sin(i*2):h[k+1],hb=i=>k===2?84+12*sin(i*2):h[k];
    cone.quad(p(j,rad[k],hb(j)),p(j+1,rad[k],hb(j+1)),p(j+1,rad[k+1],hn(j+1)),p(j,rad[k+1],hn(j)),shade(k===2?0xf5fbff:0x635f6b,.75+.23*rand()))
   }
  }
  const volcano=cone.mesh(solid);effects.add(volcano);
  const waterMat=new THREE.MeshPhongMaterial({color:0x215871,specular:0x365870,shininess:46});
  const tide={value:0},glint={value:new THREE.Color()};
  waterMat.onBeforeCompile=s=>{
   s.uniforms.tide=tide;s.uniforms.glint=glint;s.uniforms.waves={value:maps.grain};
   s.vertexShader='varying vec3 seaPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nseaPos=(modelMatrix*vec4(position,1.)).xyz;');
   s.fragmentShader='varying vec3 seaPos; uniform sampler2D waves; uniform float tide; uniform vec3 glint;\n'+s.fragmentShader.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',`
    vec2 p=seaPos.xz;
    vec2 swell=texture2D(waves,p*.008+vec2(.001,.003)*tide).rg-.5;
    vec2 surface=p+vec2(swell.r*.57,swell.g*.35);
    float ripple=texture2D(waves,surface*vec2(.024,.087)-vec2(.005,.017)*tide).r;
    float streak=texture2D(waves,surface*vec2(.012,.056)+vec2(.002,.01)*tide).r;
    float reflectivity=pow(1.-clamp(normalize(cameraPosition-seaPos).y,0.,1.),5.);
    outgoingLight*=.77+swell.r*.18;
    outgoingLight=mix(outgoingLight,glint,.53*reflectivity+.22*streak*ripple);
    outgoingLight+=vec3(.66,.72,.78)*smoothstep(.58,.89,streak*ripple);
    gl_FragColor = vec4( outgoingLight, diffuseColor.a );`)
  };
  mats.push(waterMat);
  const sea=new THREE.Mesh(new THREE.PlaneGeometry(2200,2200,85,85),waterMat);
  sea.rotation.x=-pi/2;effects.add(sea);
  const waves=sea.geometry.attributes.position;
  for(let k=0;k<waves.count;k++)waves.setZ(k,rand()*.17);
  sea.geometry.computeVertexNormals();
  let fleet;
  const dustMat=new THREE.MeshBasicMaterial({color:0xe6f1ff,transparent:true,depthWrite:false});
  const slab=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),dustMat,94);
  slab.frustumCulled=false;effects.add(slab);mats.push(dustMat);
  // Two scales of advected density below the high passes. Cloud colour
  // follows the sky rather than a light attached to the car.
  const mistSea=new THREE.ShaderMaterial({
   uniforms:{now:time,night:dark,rise:{value:0},fibres:{value:maps.grain}},
   side:THREE.DoubleSide,depthWrite:false,
   vertexShader:`varying vec3 p;
   void main(){
    p=(modelMatrix*vec4(position,1.)).xyz;
    p.y+=8.*sin(p.x*.035)+5.*sin(p.z*.039);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
   fragmentShader:`varying vec3 p;uniform float now,night,rise; uniform sampler2D fibres;
   float hash(vec2 a){
    vec3 b=fract(vec3(a.xyx)*.1031);b+=dot(b,b.yzx+33.33);return fract((b.x+b.y)*b.z);
   }
   float noise(vec2 a){
    vec2 u=fract(a),i=floor(a);u=u*u*(3.-2.*u);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),u.x),u.y);
   }
   void main(){
    vec2 uv=p.xz*.012-vec2(now*.0017,now*.0007);
    float base=noise(uv)+.57*noise(uv*2.7)+.29*noise(uv*6.2)+.15*noise(uv*12.);
    float loft=texture2D(fibres,uv*.32).r+.56*texture2D(fibres,uv*.97).r;
    vec3 cloud=mix(vec3(.42,.46,.64),vec3(.96,.94,.97),smoothstep(.48,1.63,base+.33*(loft-.7)));
    cloud=mix(cloud,cloud*vec3(1.14,.97,.88)+vec3(.08,.01,.03),rise);
    gl_FragColor=vec4(mix(cloud,cloud*vec3(.23,.36,.56),night),1.);
   }`
  });
  // Serrated nunataks with branching ridges. Summit snowfields break
  // through the lower layer, with the tallest arêtes lit by the dawn.
  const peaks=new Batch();
  for(let k=0;k<18;k++){
   const a=k*2.4,r=530+rand()*350,x=r*cos(a),z=r*sin(a);
   const n=21,h=100+rand()*145,w=90+rand()*122;
   const rings=[];
   for(let j=0;j<=6;j++){
    const f=j/6,row=[];
    for(let l=0;l<n;l++){
     const az=l*2*pi/n,d=w*(1-f)**.92*(.72+sin(l*7+k)*.24+rand()*.12);
     row.push([x+d*cos(az)+f*f*46,-123+h*f+(j===6?0:rand()*20),z+d*sin(az)+f*17])
    }
    rings.push(row)
   }
   for(let j=0;j<6;j++)for(let l=0;l<n;l++){
    const t=(l+1)%n,u=rings[j],v=rings[j+1];
    const light=cos(l*2*pi/n)+.36*sin(l*7);
    const snow=j>3||j>1&&sin(l*7+k)>.1;
    const c=light>.14?(snow?0xffebda:0xc69382):(snow?0xb5bfd7:0x766e7a);
    peaks.quad(u[l],v[l],v[t],u[t],c)
   }
  }
  const islands=peaks.mesh(new THREE.MeshBasicMaterial({...opts,fog:true}));
  islands.material.onBeforeCompile=s=>s.fragmentShader=s.fragmentShader.replace('#include <fog_fragment>',
   `gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,smoothstep(150.,1100.,fogDepth)*.8);`);
  effects.add(islands);mats.push(islands.material);
  const cloudDeck=new THREE.Mesh(new THREE.PlaneGeometry(2200,2200,62,62),mistSea);
  cloudDeck.rotation.x=-pi/2;cloudDeck.renderOrder=98;mistSea.depthWrite=true;
  effects.add(cloudDeck);mats.push(mistSea);
  const obj=new THREE.Object3D();
  // Every puff occupies a real world position, including in the mirror.
  // Keep a single instanced draw for each participating weather volume.
  function bankMesh(n){
   const mat=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{field:{value:maps.cloud},light:{value:new THREE.Color()},shade:{value:new THREE.Color()}},
    vertexShader:`varying vec2 v;varying float strength;
    void main(){
     vec4 center=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
     center.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
     v=uv;strength=instanceMatrix[2].z;
     gl_Position=projectionMatrix*center;
    }`,
    fragmentShader:`uniform vec3 light,shade;uniform sampler2D field;
    varying vec2 v;varying float strength;
    void main(){
     vec4 shape=texture2D(field,v);
     float a=strength*shape.a;
     if(a<.022)discard;
     vec3 tone=mix(shade,light,smoothstep(.21,.90,shape.g*.91+v.y*.18));
     gl_FragColor=vec4(tone*(.91+shape.b*.15),min(.98,a));
    }`
   });
   const o=new THREE.InstancedMesh(new THREE.PlaneGeometry(),mat,n);
   o.count=0;o.frustumCulled=false;o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
   o.renderOrder=3;effects.add(o);mats.push(mat);return o
  }
  const cloudBank=bankMesh(460),steamBank=bankMesh(68),vortex=bankMesh(310),powder=bankMesh(120);
  function puff(o,x,y,z,w,h,a){
   if(a<.02||o.count>=o.instanceMatrix.count)return;
   obj.matrix.makeScale(w,h,a);obj.matrix.setPosition(x,y,z);
   o.setMatrixAt(o.count++,obj.matrix)
  }
  function finishBank(o,low,high){
   o.visible=o.count>0;if(!o.visible)return;
   o.instanceMatrix.needsUpdate=true;
   const u=o.material.uniforms;u.light.value.setHex(high);u.shade.value.setHex(low)
  }
  const debris=new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1),new THREE.MeshLambertMaterial({color:0x844116}),170);
  mats.push(debris.material);debris.frustumCulled=false;effects.add(debris);
  function sandstorm(c,m){
   vortex.count=debris.count=0;
   if(m>28000&&m<46000){
    const i=station(29120+Math.round((m-29120)/1840)*1840);
    const [x,z]=at(i,49+sin(raceT*.23)*4),base=terrain.ground(x,z);
    const strength=1-smooth(460,810,Math.hypot(x-c.x,z-c.z));
    if(strength>.02&&terrain.clear(x,z,40)){
     const n=quality().q>=2?302:207;
     for(let k=0;k<n;k++){
      const h=(raceT*.092+k*.618034)%1;
      const r=(8+36*h*h+18*Math.exp(-h*32))*(.47+.62*sin(13*k)**2);
      const a=k*2.4+raceT*2.1-h*12;
      const u=x+r*cos(a)+h*(wind.value*1.25+13*sin(7*h+raceT*.35));
      const v=z+r*sin(a)+8*h*cos(h*5+raceT*.4);
      const y=base+h*159,d=19+46*h*h+12*Math.exp(-h*15);
      puff(vortex,u,y,v,d,d*.92,strength*(1-h**5)*(.52+.26*cos(a)));
      if(k<160){
       const radius=.032+.16*(1-h);
       obj.matrix.makeRotationY(a).scale(obj.scale.set(radius*1.8,radius,radius));
       obj.matrix.setPosition(u+r*cos(a),y,v+r*sin(a));debris.setMatrixAt(debris.count++,obj.matrix)
      }
     }
     for(let k=0;k<8;k++){
      const a=k*2.4+raceT*.86;
      puff(vortex,x+17*cos(a),base+5,z+17*sin(a),57,24,.36*strength)
     }
    }
   }
   debris.visible=debris.count>0;if(debris.visible)debris.instanceMatrix.needsUpdate=true;
   finishBank(vortex,0x835438,0xffdb98)
  }
  // A broken bank of vapour, advected through the high saddle. Keep
  // contrast at the vanishing point for braking and bend recognition.
  const bankFog=new THREE.ShaderMaterial({
   transparent:true,depthTest:false,depthWrite:false,uniforms:{time,opacity:{value:0}},
   vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:`varying vec2 v;uniform float time,opacity;
    float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,37.9)))*13912.235);}
    float density(vec2 p){
     vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
     return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
    }
    void main(){
     vec2 p=v*vec2(4.,6.)+vec2(time*.025,time*.008);
     float n=.55*density(p)+.3*density(p*2.1)+.15*density(p*5.);
     float fringe=smoothstep(.09,.58,length(v-vec2(.5,.43)));
     gl_FragColor=vec4(.83,.87,.98,opacity*(.10+n*(.24+fringe*.34)));
    }`
  });
  const bankView=new THREE.Mesh(new THREE.PlaneGeometry(2,2),bankFog);
  bankView.frustumCulled=false;bankView.renderOrder=110;effects.add(bankView);mats.push(bankFog);
  function atmosphere(c,m,y){
   const steam=band(m,106600,112800,720),rise=smooth(187840,190100,m);
   const altitude=smooth(2930,3620,y),ocean=smooth(6030,6500,y);
   islands.visible=ocean>.045;
   islands.position.set(c.x,y-210*(1-ocean),c.z);
   islands.material.color.setScalar(.48+.52*rise);
   cloudDeck.visible=ocean>.01;mistSea.uniforms.rise.value=rise;
   cloudDeck.position.set(c.x,y-147+ocean*72,c.z);
   steamBank.count=cloudBank.count=0;
   if(steam>.01){
    const i=w.branches[4].last;
    for(let k=0;k<61;k++){
     const f=(raceT*.083+k*.347)%1,vent=k%6;
     const [x,z]=at(w.next(i,vent*8),48+vent*3);
     puff(steamBank,x+f*9,terrain.ground(x,z)+f*37,z+sin(k)*5,9+f*27,15+f*30,.29*steam*(1-f))
    }
   }
   if(!branch[c.idx])for(const fall of terrain.falls)if(Math.abs(m-fall)<500){
    const i=station(fall),[x,z]=at(i,22),level=terrain.ground(x,z);
    for(let k=0;k<40;k++){
     const f=(raceT*.4+k*.317)%1;
     puff(steamBank,x+sin(k*4)*9+f*3,level+f*9,z+cos(k)*3,10+f*10,9+f*6,.54*(1-f))
    }
   }
   finishBank(steamBank,0x82979d,0xf6ffff);
   if(altitude>.001){
    // Stable rows of clustered towers. The camera reveals new rows
    // at the horizon instead of carrying a ring of clouds with it.
    const step=174,x0=Math.floor(c.x/step),z0=Math.floor(c.z/step),q=quality().q;
    const extent=q<2?4:5;
    for(let u=x0-extent;u<=x0+extent;u++)for(let v=z0-extent;v<=z0+extent;v++){
     const k=u*97+v*17,px=u*step+58*sin(k)+13*sin(k+raceT*.009),pz=v*step+48*cos(k*5);
     const distance=Math.hypot(px-c.x,pz-c.z);
     if(distance>step*extent||distance<66)continue;
     const alpha=altitude*smooth(66,156,distance)*(1-smooth(step*(extent-1.3),step*extent,distance));
     const climb=sin(k*.97)*38+cos(k*.32)*23;
     const level=y-78+climb*.66+ocean*23;
     for(let j=0;j<(q<2?4:6);j++){
      const a=k+j*2.399,d=j===0?0:62+sin(a)*18;
      const h=87+44*sin(k*23+j);
      puff(cloudBank,px+d*cos(a),Math.min(y-18,level+(j===0?19:-11)),pz+d*sin(a),214+54*cos(a),h*1.44,alpha*(.78+.20*ocean))
     }
    }
   }
   finishBank(cloudBank,0x677896,0xe9f3ff);
   const u=cloudBank.material.uniforms;
   u.light.value.lerp(tmp.setHex(0xffefc9),rise).lerp(tmp.setHex(0x7c91b1),dark.value);
   u.shade.value.lerp(tmp.setHex(0x9f91a9),rise).lerp(tmp.setHex(0x1d2a4a),dark.value);
   sandstorm(c,m)
  }
  function slide(age){
   const list=w.sim.hazards;slab.visible=list.length>0;slab.count=0;
   powder.count=0;
   for(const p of list)for(let k=0;k<6;k++){
    const f=(p.age*.65+k*.73)%1,d=5+f*16;
    puff(powder,p.x+sin(k)*4,p.groundY+d*.4,p.z+f*7,d*1.75,d,.61*(1-f))
   }
   finishBank(powder,0x8ca5c2,0xffffff);
   if(!slab.visible)return;
   dustMat.opacity=.96;
   for(const p of list){
    const r=p.spec.height*.65;
    obj.position.set(p.x,p.groundY+r*.75,p.z);obj.scale.set(r*1.3,r,r);
    obj.rotation.set(p.age,p.a,p.age*1.4);obj.updateMatrix();slab.setMatrixAt(slab.count++,obj.matrix);
    for(let j=0;j<3;j++){
     obj.position.x+=sin(p.actor+j)*r;obj.position.y+=r*.65;obj.position.z+=cos(p.actor+j)*r;
     obj.scale.multiplyScalar(.74);obj.updateMatrix();slab.setMatrixAt(slab.count++,obj.matrix)
    }
   }
   obj.rotation.set(0,0,0);slab.instanceMatrix.needsUpdate=true
  }
  // Local particles wrap over a world-space lattice, so stopping does not
  // freeze them and driving never drags the entire shower along with the car.
  const scatter=new THREE.PlaneGeometry(1,1,2,1);
  const blade=new THREE.MeshBasicMaterial({map:maps.petal,alphaTest:.24,color:0xffc5d4,side:THREE.DoubleSide,transparent:true,opacity:.84,depthWrite:false});
  const leaves=new THREE.InstancedMesh(scatter,blade,420);
  leaves.frustumCulled=false;effects.add(leaves);mats.push(blade);
  function drift(c,h){
   const id=district[c.idx],desert=id===0||id===5||id===6,ice=id>=18;
   leaves.visible=desert||ice||id===8||id===9;
   if(!leaves.visible)return;
   const speed=Math.abs(h.wind);
   blade.color.setHex(ice?0xe7fbff:desert?0xf6c581:id===9?0xffa5cd:0x69ae45);
   blade.opacity=desert?.38:ice?.64:.94;
   const breeze=windOffset,now=raceT;
   const wrap=x=>x-44*Math.floor(x/44+.5);
   const centerX=c.x+cos(c.a)*12,centerZ=c.z+sin(c.a)*12;
   const count=leaves.count=Math.min(420,Math.floor((quality().q+3)*(desert||ice?37+speed*2:28+speed)));
   for(let k=0;k<count;k++){
    const fall=(k*.379+now*(desert?.33:ice?.23:.14))%1;
    const dx=wrap(k*8.71+breeze*.71-centerX+.96*sin(k+now));
    const dz=wrap(k*19.72+breeze*.23-centerZ+.71*cos(k+now*.83));
    const rise=desert?.12+(.25+.15*speed)*sin(pi*fall):ice?.2+3.7*(1-fall):.24+9.7*(1-fall);
    const y=c.groundY+(dx*cos(c.a)+dz*sin(c.a)+12)*w.slope[c.idx]*(c.travel||1);
    obj.position.set(centerX+dx,y+rise,centerZ+dz);
    obj.rotation.set(k+now*3,k*.34+now*1.32,now*4.8+k);
    const r=(ice?.069:desert?.085:.136)*Math.min(1,fall*9,(1-fall)*8);
    obj.scale.set(r*(desert||ice?1+speed*.11:1.34),r*(desert?.33:.73),1);
    obj.updateMatrix();leaves.setMatrixAt(k,obj.matrix)
   }
   leaves.instanceMatrix.needsUpdate=true;obj.rotation.set(0,0,0)
  }
  let windOffset=0;
  const drops=new Float32Array(3600),particles=new THREE.BufferGeometry();
  particles.setAttribute('position',new THREE.BufferAttribute(drops,3));
  const flake=new THREE.PointsMaterial({map:maps.cloud,color:0xf3fbff,size:.09,transparent:true,depthWrite:false});
  const flakes=new THREE.Points(particles,flake);flakes.frustumCulled=false;effects.add(flakes);mats.push(flake);
  const dots=Array.from(drops,rand);
  for(const [name,mesh] of Object.entries({flakes,leaves,vortex,debris,powder,slab,steamBank,cloudBank,cloudDeck,islands}))mesh.name='world-'+name;
  function fall(c,h){
   flakes.visible=h.snow>0;
   if(!flakes.visible)return;
   flake.size=.19;flake.opacity=.94;
   const n=Math.floor(h.snow*1200);
   particles.setDrawRange(0,n);
   const x=c.x+cos(c.a)*10,z=c.z+sin(c.a)*10,y=c.groundY;
   const wrap=(v,n)=>v-n*Math.floor(v/n);
   flakes.position.set(x,y,z);
   for(let k=0;k<n*3;k+=3){
    drops[k]=wrap(dots[k]*40+windOffset*.68-x+20,40)-20+sin(raceT+k);
    drops[k+1]=18-wrap(dots[k+1]*22+raceT*5+y,22);
    drops[k+2]=wrap(dots[k+2]*40+windOffset*.23-z+20,40)-20
   }
   particles.attributes.position.needsUpdate=true
  }
  const keys=[[0,'night'],[4.6,'night'],[6.15,'sunrise'],[8.3,'sunny'],[15.4,'sunny'],[17.5,'sunset'],[19.3,'night'],[24,'night']];
  const tmp=new THREE.Color(),sunVec=new THREE.Vector3();
  function lighting(h,m){
   const u=weather.sky.material.uniforms,k=keys.findIndex(([t])=>t>h.hour),[a,x]=keys[k-1],[b,y]=keys[k];
   const presets=RaceEnvironment.presets,A=presets[x],B=presets[y],f=smooth(a,b,h.hour);
   const night=mix(+(x==='night'),+(y==='night'),f),cloud=Math.max(h.snow,h.rain);
   const blend=(target,key)=>target.setHex(A[key]).lerp(tmp.setHex(B[key]),f).lerp(tmp.setHex(presets.rain[key]),cloud*(1-night*.8));
   const mist=h.fog;bankView.visible=h.mist>.001;bankFog.uniforms.opacity.value=h.mist;
   dark.value=night;wind.value=h.wind;time.value=raceT;u.aurora.value=night*smooth(143000,159000,h.sunStation??m)*(1-cloud);
   blend(u.hor.value,'horizon');blend(u.band.value,'band');blend(u.zenith.value,'top');blend(u.cloudTint.value,'cloud');
   blend(hemiLight.color,'sky');blend(hemiLight.groundColor,'ground');blend(sun.color,'sun');
   hemiLight.intensity=mix(A.hemi,B.hemi,f)+cloud*.19;
   ambLight.intensity=mix(A.ambient,B.ambient,f)+night*.14;
   sun.intensity=mix(A.power,B.power,f)*(1-cloud*.56);
   SUN_DIR.fromArray(A.dir).lerp(sunVec.fromArray(B.dir),f).normalize();
   SUN_DIR.lerp(sunVec.set(1,.15,-.24).normalize(),Math.max(smooth(188000,197000,h.sunStation??m),1-smooth(2400,4900,h.sunStation??m))).normalize();
   weather.night=night>.38||h.roof;
   u.night.value=night;u.wet.value=cloud;
   snow.value=h.cover;rain.value=h.rain;
   const obscured=Math.max(mist,h.mist*.89,cloud*(.69-.48*band(m,184440,185240,340)),h.powder*.92);
   scene.fog.color.copy(u.hor.value).lerp(tmp.setHex(0xdeebff),Math.max(h.powder,h.snow*.48,mist));
   scene.fog.near=mix(130,13,obscured);scene.fog.far=mix(quality().range,108,obscured);
   const alpine=smooth(108000,160000,m),desert=band(m,31200,61600,2500);
   for(const [j,r] of ridges.entries()){
    r.scale.y=(.14+.16*desert+.62*alpine-.54*smooth(184000,191000,m)+.28*band(m,21000,27000,2000)+.47*band(m,64400,74400,1650))*(j?1.36:.56);
    r.material.color.setHex(0x83a491).lerp(tmp.setHex(0xf6b073),desert).lerp(tmp.setHex(0xe2eeff),alpine);
    r.material.color.lerp(scene.fog.color,obscured*.92);
    r.rotation.y=j?.02:1.8;
    r.material.color.lerp(tmp.setHex(0xffd8b1),.48*smooth(187600,190000,m))
   }
  }
  function remove(group){
   if(group.parent)group.parent.remove(group);
   group.traverse(o=>{
    if(o.userData.ownMaterial)o.material.dispose();
    if(!o.userData.library)o.geometry?.dispose();
    if(o.isInstancedMesh)o.dispose();
    if(o.userData.sign){
     const mat=o.material,n=signRefs.get(mat)-1;
     if(n)signRefs.set(mat,n);
     else{
      signs.delete(o.userData.sign);signRefs.delete(mat);mats.splice(mats.indexOf(mat),1);
      mat.map.dispose();mat.dispose()
     }
    }
   })
  }
  const frustum=new THREE.Frustum(),clip=new THREE.Matrix4(),sphere=new THREE.Sphere();
  const targetHeavy=o=>o.levels[0].object.geometry.attributes.position.count*o.levels[0].object.count>90000;
  function cull(cam,reduced=false){
   cam.updateMatrixWorld();
   frustum.setFromProjectionMatrix(clip.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
   const {near,mid,range,q}=quality();
   // The rear-view texture is small. Skip cells behind its haze, then
   // restore full distance for the main camera on the very next pass.
   const reach=reduced?Math.min(range,365):range;
   for(const tile of tiles.values()){
    const dx=cam.position.x-tile.position.x-128,dz=cam.position.z-tile.position.z-128;
    tile.visible=dx*dx+dz*dz<(reach+182)**2
   }
   for(const group of live.values()){
    const {x,z}=group.userData.span;
    group.visible=!reduced||(cam.position.x-x)**2+(cam.position.z-z)**2<(reach+190)**2;
    if(!group.visible)continue;
    for(const o of group.children)if(o.userData.gantry){
     o.visible=!w.sim?.broken[o.userData.gantry]
    }else if(o.isLOD){
     const d=cam.position.distanceTo(o.position),last=o.userData.last;
     const tier=reduced?2:q===0&&targetHeavy(o)?d<mid?1:2:d<near*(last===0?1.12:1)?0:d<mid*(last===1?1.1:1)?1:2;
     if(!reduced)o.userData.last=tier;
     const target=o.levels[tier].object;
     if(w.sim&&['lamp','market','parasol'].includes(target.userData.anchors[0].type)){
      for(const [j,p] of target.userData.anchors.entries()){
       const hit=w.sim.broken[p.id];
       if(!hit&&!target.userData.moved?.has(j))continue;
       const age=hit?w.sim.time-hit.time:0;
       if(age>1.3&&target.instanceMatrix.array[j*16+15]===0)continue;
       if(age>1.3)target.instanceMatrix.array.fill(0,j*16,j*16+16);
       else{
        const fall=Math.min(1,age*2.4),fly=fall*(1-.5*fall)*.31;
        matrix.position.set(p.x-o.position.x+(hit?.x||0)*fly,p.y-o.position.y+Math.sin(fall*pi)*1.35,p.z-o.position.z+(hit?.z||0)*fly);
        matrix.rotation.set(fall*1.56,-p.a+fall*2.3,fall*.5);
        matrix.scale.setScalar(p.scale*(1-smooth(.85,1.3,age)));matrix.updateMatrix();
        target.setMatrixAt(j,matrix.matrix)
       }
       (target.userData.moved??=new Set()).add(j);
       if(!hit)target.userData.moved.delete(j);
       target.instanceMatrix.needsUpdate=true
      }
     }
     sphere.copy(target.userData.sphere).applyMatrix4(target.matrixWorld);
     target.castShadow=!reduced&&target.userData.shade&&tier<2&&d<100&&(!targetHeavy(o)||q>1);
     o.visible=d<(o.userData.skyline?1220:reach)+sphere.radius&&(target.castShadow||frustum.intersectsSphere(sphere));
     for(const l of o.levels)l.object.visible=l.object===target
    }
   }
  }
  let streamX=Infinity,streamZ=Infinity,streamRange=0,pending=false;
  function stream(c,immediate=true){
   const {range}=quality(),limit=range+168;
   if(!immediate&&!pending&&streamRange===range&&Math.abs(streamX-c.x)+Math.abs(streamZ-c.z)<9)return;
   streamX=c.x;streamZ=c.z;streamRange=range;
   const queue=[];
   for(const cell of cells){
    const dx=c.x-cell.x,dz=c.z-cell.z,d=dx*dx+dz*dz;
    const reach=cell.skyline?1480:limit;
    if(d<(reach+80)**2&&!live.has(cell)){
     if(immediate||d<270**2)make(cell);
     else queue.push({d:d+2*(dx*(c.vx||0)+dz*(c.vz||0)),cell})
    }else if(d>(reach+165)**2&&live.has(cell)){remove(live.get(cell));live.delete(cell)}
   }
   const a=Math.floor(c.x/tileSize),b=Math.floor(c.z/tileSize),n=Math.ceil((range+250)/tileSize);
   for(let i=a-n;i<=a+n;i++)for(let j=b-n;j<=b+n;j++){
    const k=i*100000+j;if(tiles.has(k))continue;
    const d=((i+.5)*tileSize-c.x)**2+((j+.5)*tileSize-c.z)**2;
    if(d<(range+240)**2){
     if(immediate||d<305**2)makeLand(i,j);else queue.push({d,i,j})
    }
   }
   for(const [k,mesh] of tiles)if((mesh.position.x+128-c.x)**2+(mesh.position.z+128-c.z)**2>(range+370)**2){
    remove(mesh);tiles.delete(k)
   }
   pending=queue.length>1;
   if(queue.length){
    queue.sort((a,b)=>a.d-b.d);
    const job=queue[0];if(job.cell)make(job.cell);else makeLand(job.i,job.j)
   }
  }
  function update(c,h,traffic,dt){
   weather.journeyWeather(h,dt||0);
   const m=arc[c.idx],y=Y[c.idx];
   canopy.value=band(m,69600,89500,1300)+.58*band(m,90200,102000,340);
   lighting(h,m);stream(c,false);
   for(const group of live.values())if(group.userData.motion){for(const fn of group.userData.motion){fn(raceT);fn.mesh.updateMatrixWorld(true)}}
   beamPose.value.set(c.x,c.z,cos(c.a),sin(c.a));brightness.value=h.roof?1:weather.sky.material.uniforms.night.value;
   for(const [j,r] of ridges.entries())r.position.set(c.x,y-(j?25:36)-smooth(187600,193000,m)*286-smooth(0,150,y)*band(m,0,60800,2200)*95,c.z);
   volcano.visible=m>79000&&m<116000;
   if(volcano.visible){
    const i=station(103200),angle=Math.atan2(P[i][1]-c.z-210,P[i][0]-c.x);
    volcano.position.set(c.x+520*cos(angle),y-28,c.z+520*sin(angle));
    volcano.scale.y=1.12*band(m,88200,114200,1700)
   }
   sea.position.set(c.x,terrain.water(c.idx),c.z);
   sea.visible=sea.position.y>-100;
   waterMat.color.setHex(m<34000?0x135b77:m<168000?0x194854:0x8398ae);
   tide.value=raceT;glint.value.copy(scene.fog.color);
   fleet??=createWorldFleet(effects);
   fleet.update(c,traffic,w,quality(),h,raceT);
   windOffset=(windOffset+h.wind*(dt||0))%4000;
   slide(h.slide);drift(c,h);fall(c,h);atmosphere(c,m,y);
   effects.updateMatrixWorld(true)
  }
  function dispose(){
   for(const group of live.values())remove(group);
   live.clear();fleet?.dispose();fleet=null;remove(effects);
   for(const mesh of tiles.values())remove(mesh);tiles.clear();
   for(const map of Object.values(maps))map.dispose();
   for(const geo of shared.values())geo.dispose();shared.clear();
   for(const m of mats){if(m!==palmMat&&m!==blade&&m!==leafMat&&m!==flake)m.map?.dispose();m.dispose()}
  }
  return {update,dispose,stream,live,tiles,poolSize:()=>fleet?.size()||0,cull,makeLand,make,cells,remove}
 }
 return {create}
})();
