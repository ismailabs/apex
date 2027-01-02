// Fixed for the race. The same preset owns light, visibility and handling.
const RaceEnvironment=(()=>{
 const dry={grip:1,braking:1,traction:1};
 const presets={
  sunny:{label:'Sunny',horizon:0xd3ebf8,band:0x78b9ea,top:0x205fae,cloud:0xfffcf6,
   dir:[-.43,.87,-.31],sun:0xfff1cf,power:1.39,sky:0xc3e2ff,ground:0x526243,hemi:.46,ambient:.13},
  sunrise:{label:'Dawn',horizon:0xffd9ac,band:0xcaafcb,top:0x466995,cloud:0xffd8d1,
   dir:[.94,.12,-.33],sun:0xffc089,power:1.16,sky:0xb0cfff,ground:0x79729c,hemi:.67,ambient:.16,near:68,far:880},
  sunset:{label:'Sunset',horizon:0xffaf49,band:0xde5240,top:0x492963,cloud:0xf79372,
   dir:[-.94,.154,.33],sun:0xff914a,power:1.48,sky:0xe49bbd,ground:0x71426d,hemi:.56,ambient:.15,near:210,far:1350},
  rain:{label:'Rain',horizon:0x9fb1bd,band:0x6c8198,top:0x283952,cloud:0x526174,
   dir:[-.32,.83,.25],sun:0xcedbff,power:.27,sky:0xbfd0e4,ground:0x5a655f,hemi:.64,ambient:.18,near:36,far:390,
   handling:{grip:.75,braking:.8,traction:.85}},
  night:{label:'Night',horizon:0x24365a,band:0x111d3c,top:0x040922,cloud:0x253458,
   dir:[.33,.72,.52],sun:0xb3caff,power:.48,sky:0x7289ca,ground:0x362d57,hemi:.39,ambient:.09,near:135,far:990}
 };
 presets.nightRain={...presets.night,label:'Night Rain',horizon:0x19263d,band:0x172339,cloud:0x46516b,near:36,far:390,handling:presets.rain.handling};
 // Tileable depth map, sampled bilinearly by both the tyres and GPU.
 const side=256,period=96;
 const depths=new Uint8Array(side*side);
 for(let i=0;i<depths.length;i++){
  const x=(i%side+.5)*Math.PI*2/side,z=((i>>8)+.5)*Math.PI*2/side;
  const f=Math.sin(7*x+3*z+1.3*Math.cos(4*z))+Math.cos(8*z-2*x+Math.sin(9*x))
   +.57*Math.sin(19*x-12*z)+.34*Math.cos(28*z+15*x)+.18*Math.sin(43*x+33*z);
  depths[i]=Math.round(255*Math.max(0,Math.min(1,(f-.82)*.82)));
 }
 function waterAt(x,z){
  const u=x*side/period-.5,v=z*side/period-.5,i=Math.floor(u),j=Math.floor(v);
  const a=(j&255)*side,b=((j+1)&255)*side,l=i&255,r=(i+1)&255;
  const f=u-i,g=v-j;
  return ((depths[a+l]*(1-f)+depths[a+r]*f)*(1-g)+(depths[b+l]*(1-f)+depths[b+r]*f)*g)/255;
 }
 // The room seed and race clock determine distant lightning, including after
 // reconnect. The storm never receives a car, a ranking or a network packet.
 function createStorm(reduced=false){
  let rng,next,at,delay,sounded,raceSeed;
  const random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);
  function reset(seed){
   raceSeed=rng=seed>>>0;next=8+random()*6;at=-Infinity;delay=0;sounded=true;
   api.flash=api.wind=api.rumble=api.bolt=0;api.power=1;
  }
  function step(t){
   // A corrected race clock must not run the exponential flash backwards.
   if(t<at)reset(raceSeed);
   api.wind=10+3*Math.sin(t*1.7)+2*Math.sin(t*.63);
   while(t>=next){
    at=next;delay=.7+random()*1.6;next+=15+random()*21;sounded=false;
    api.power=1.29-delay*.21;
    api.bearing=(at*2.783)%6.283;
   }
   const age=t-at,echo=age-delay;
   // A leader, a bright return stroke and diffuse light fading in the cloud.
   // Keep the reduced-motion version a single low-contrast wash.
   const stroke=age<.44?Math.exp(-age*14)+.74*Math.exp(-Math.abs(age-.156)*26):0;
   api.bolt=reduced?0:stroke*api.power;
   api.flash=age<1.6?(reduced?.085*Math.exp(-age*3.8):
     api.power*(.66*stroke+.44*Math.exp(-age*3.8))):0;
   if(!sounded&&echo>=0){sounded=true;if(echo<.45)api.clap++}
   api.rumble=echo>=0&&echo<6?api.power*Math.exp(-.77*echo)*
     (.73+.15*Math.cos(echo*8)+.12*Math.sin(echo*15)+.36*Math.exp(-Math.abs(echo-1.17)*4)):0;
  }
  const api={step,reset,power:1,bearing:0,bolt:0,flash:0,clap:0,rumble:0,wind:0,get next(){return next},get at(){return at}};
  reset(0);
  return api;
 }
 // Draw only the area covered by the beads. Copy the two viewports together
 // before rear-view mirrors and the DOM HUD, so neither is refracted.
 function createLens(covered){
  const layer=new THREE.Scene(),camera=new THREE.Camera(),origin=new THREE.Vector2();
  const geometry=new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3));
  geometry.setIndex([0,1,2,2,1,3]);
  const limit=420,seed=new Float32Array(2*limit*4);
  let state=545;
  for(let i=0;i<seed.length;i++){
   state=(Math.imul(1664525,state)+1013904223)>>>0;
   seed[i]=state/4294967296+(i%4===3&&i>=limit*4?1:0);
  }
  geometry.setAttribute('seed',new THREE.InstancedBufferAttribute(seed,4));
  const uniforms={frame:{value:null},px:{value:new THREE.Vector2()},split:{value:0},
   dryStart:{value:new THREE.Vector2()},dryEnd:{value:new THREE.Vector2()},flow:{value:new THREE.Vector2()},speed:{value:new THREE.Vector2()},spark:{value:0},cockpit:{value:new THREE.Vector2()}};
  const beads=new THREE.Mesh(geometry,new THREE.ShaderMaterial({
   uniforms,transparent:true,depthTest:false,depthWrite:false,
   vertexShader:`
    attribute vec4 seed;
    uniform vec2 px,speed,flow,cockpit,dryStart,dryEnd;
    uniform float split;
    varying vec2 p;
    varying vec4 lens;
    varying vec2 limits;
    void main(){
     float second=floor(seed.w),size=fract(seed.w);
     float pane=1.-.5*split;
     float cab=mix(cockpit.x,cockpit.y,second);
     float rate=.32+.73*size;
     float t=seed.z+mix(flow.x,flow.y,second)*rate;
     // Each bead finishes its existing run. Skip births during the dry interval.
     float birth=(floor(t)-seed.z)/rate;
     if(birth>=mix(dryStart.x,dryStart.y,second)&&birth<mix(dryEnd.x,dryEnd.y,second)){
      gl_Position=vec4(2.,2.,2.,1.);return;
     }
     float age=fract(t);
     vec2 center=fract(seed.xy+floor(t)*vec2(.573,.331));
     float air=mix(speed.x,speed.y,second),visor=step(1.5,cab);
     vec2 wind=vec2((center.x-.5)*(.09+air*(.48+.31*visor)),
       mix(-.19,.035+.19*min(1.,cab),air)-.08*(1.-size));
     float travel=age*age*size;
     center+=wind*travel+vec2(sin(seed.z*81.+age*8.)*.01*travel,0.);
     float clearPath=smoothstep(.10,.38,length((center-.5)*vec2(1.,1.6)));
     float glass=cab>.5?smoothstep(.26,.47,center.y):1.;
     float radius=(1.35+pow(size,4.)*9.4)*mix(.54,1.,clearPath)*clamp(.0014/px.y*pane,.75,1.65);
     radius*=1.-.19*visor;
     vec2 uv=vec2(center.x,center.y*pane+split*.5*(1.-second));
     limits=vec2(split*.5*(1.-second),1.-split*.5*second);
     vec2 axis=normalize(wind+vec2(.0001));
     float tail=smoothstep(.55,1.,size)*age*(2.2+5.2*air);
     p=position.xy;p.y-=tail*(1.-position.y)*.5;
     vec2 off=vec2(axis.y,-axis.x)*p.x+axis*p.y*(1.+travel*.5);
     gl_Position=vec4((uv+px*radius*off)*2.-1.,0.,1.);
     lens=vec4(axis,radius,glass*smoothstep(.0,.09,age)*(1.-smoothstep(.68,1.,age))*(.38+.56*clearPath));
    }`,
   fragmentShader:`
    uniform sampler2D frame;
    uniform float spark;
    uniform vec2 px;
    varying vec2 p;
    varying vec4 lens;
    varying vec2 limits;
    void main(){
     vec2 uv=gl_FragCoord.xy*px;
     if(uv.y<limits.x||uv.y>limits.y)discard;
     vec2 q=p;
     float trail=1.-smoothstep(-1.12,-.62,q.y);
     // A small bead joins the moving head. Its neck narrows to a wavy trail.
     q.x+=sin(5.2*q.y+lens.z)*(.043+.065*trail);
     float bead=length((q-vec2(.22,-1.04))*vec2(1.18,1.))/.38;
     q.x*=1.+trail*(4.4+sin(6.5*q.y));
     q.y=max(q.y,-.74);
     float r=min(length(q),bead);
     if(r>=1.)discard;
     vec2 n=lens.xy*q.y+vec2(lens.y,-lens.x)*q.x;
     vec2 sampleUV=uv-px*lens.z*(n*(2.65+1.7*r*r)+vec2(0.,.95));
     sampleUV.y=clamp(sampleUV.y,limits.x+px.y,limits.y-px.y);
     vec3 c=texture2D(frame,sampleUV).rgb;
     float rim=smoothstep(.48,.9,r);
     float glint=1.-smoothstep(.06,.28,length(n-vec2(-.24,.53)));
     c*=.94-.52*rim;
     float caustic=1.-smoothstep(.028,.19,abs(r-.74));
     c+=vec3(.76,.89,1.)*(glint*.94+max(0.,-n.y)*rim*.83+.04+caustic*(.14+spark*.63));
     gl_FragColor=vec4(c,lens.w*(1.-smoothstep(.74,1.,r))*(1.-.69*trail));
    }`
  }));
  layer.add(beads);beads.frustumCulled=false;
  const elapsed=[0,0];
  function dispose(){
   elapsed.fill(0);
   uniforms.dryStart.value.set(0,0);uniforms.dryEnd.value.set(0,0);
   uniforms.frame.value?.dispose();uniforms.frame.value=null;
   uniforms.flow.value.set(0,0);
  }
  function draw(a,b,dt){
   let visible=false;
   for(let i=0;i<(b?2:1);i++){
    const driver=i?b:a,inside=covered(driver),flow=uniforms.flow.value;
    const now=flow.getComponent(i);
    if(inside&&!elapsed[i])uniforms.dryStart.value.setComponent(i,now);
    elapsed[i]=inside?elapsed[i]+dt:0;
    // Airflow drains existing water faster at speed, even under cover.
    const rate=(inside?.82:.26)+Math.min(driver.spd,100)*.010;
    flow.setComponent(i,now+dt*rate);
    if(inside)uniforms.dryEnd.value.setComponent(i,now+dt*rate);
    if(elapsed[i]<4)visible=true;
    const inCar=camStates[i].mode===CAM_COCKPIT&&camStates[i].look<.35;
    uniforms.cockpit.value.setComponent(i,inCar?(driver.spec?.openWheel?2:1):0);
    uniforms.speed.value.setComponent(i,Math.min(1,driver.spd/60));
   }
   if(!visible)return;
   uniforms.spark.value=weather.storm.flash;
   const {width:w,height:h}=renderer.domElement;
   let frame=uniforms.frame.value;
   if(!frame||frame.image.width!==w||frame.image.height!==h){
    frame?.dispose();
    // The main canvas has no alpha channel.
    frame=uniforms.frame.value=new THREE.DataTexture(null,w,h,THREE.RGBFormat);
    frame.magFilter=frame.minFilter=THREE.LinearFilter;
    frame.needsUpdate=true;
    uniforms.px.value.set(1/w,1/h);
   }
   // r128 copyFramebufferToTexture redefines storage with copyTexImage2D.
   // Allocate once, then update the same RGB pixels across both views.
   const gl=renderer.getContext(),handle=renderer.properties.get(frame).__webglTexture;
   if(!handle)renderer.copyFramebufferToTexture(origin,frame);
   else{
    const state=renderer.state;
    state.activeTexture(gl.TEXTURE0);
    state.bindTexture(gl.TEXTURE_2D,handle);
    try{gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,w,h)}
    finally{state.unbindTexture()}
   }
   uniforms.split.value=+!!b;
   geometry.instanceCount=b?2*limit:[170,235,320,375,limit][Graphics.level()];
   const auto=renderer.autoClear;
   renderer.autoClear=false;
   try{renderer.render(layer,camera)}finally{renderer.autoClear=auto}
  }
  return {draw,dispose,layer};
 }
 function create(){
  const storm=createStorm(matchMedia('(prefers-reduced-motion: reduce)').matches),lens=createLens(covered);
  const pixels=new Uint8Array(side*side*4);
  for(let i=0;i<depths.length;i++){
   pixels[i*4]=depths[i];pixels[i*4+1]=Math.random()*256;
  }
  const field=new THREE.DataTexture(pixels,side,side);
  field.wrapS=field.wrapT=THREE.RepeatWrapping;
  field.magFilter=field.minFilter=THREE.LinearFilter;field.needsUpdate=true;
  // Bake the branching discharge once. The shared strike bearing anchors
  // the texture in world space, even when the drivers face different ways.
  const cloudBolt=document.createElement('canvas');
  cloudBolt.width=512;cloudBolt.height=512;
  const pen=cloudBolt.getContext('2d');
  let boltSeed=813;
  const jitter=()=>((boltSeed=Math.imul(1664525,boltSeed)+1013904223>>>0)/4294967296-.5);
  function branch(x,y,dx,steps,width){
   const path=new Path2D();path.moveTo(x,y);
   for(let i=0;i<steps;i++){
    x+=dx+jitter()*width*7;y+=4+jitter()*5;path.lineTo(x,y);
    if(width>1&&jitter()>.4)branch(x,y,jitter()*8,Math.floor(12+(jitter()+.5)*29),width*.46);
   }
   for(const [k,color] of [[16,'#627aff13'],[5,'#a1bbff55'],[1,'#f9ffff']]){
    pen.lineWidth=k*width;pen.strokeStyle=color;pen.stroke(path);
   }
  }
  branch(256,0,0,155,2.55);
  const boltMap=new THREE.CanvasTexture(cloudBolt);
  const uniforms={aurora:{value:0},strike:{value:new THREE.Vector2()},boltMap:{value:boltMap},
   field:{value:field},cloudTime:{value:0},stormDrift:{value:0},time:{value:0},flash:{value:0},dir:{value:SUN_DIR},hor:{value:new THREE.Color()},band:{value:new THREE.Color()},
   zenith:{value:new THREE.Color()},cloudTint:{value:new THREE.Color()},night:{value:0},wet:{value:0}};
  const sky=new THREE.Mesh(new THREE.SphereGeometry(1800,32,16),new THREE.ShaderMaterial({
   side:THREE.BackSide,depthWrite:false,fog:false,uniforms,
   vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}',
   fragmentShader:`uniform vec3 dir,hor,band,zenith,cloudTint;
   uniform float night,wet,time,cloudTime,stormDrift,flash,aurora;uniform sampler2D field;
   uniform vec2 strike;uniform sampler2D boltMap;
   varying vec3 d;
   float hash(vec2 p){
    vec3 v=fract(p.xyx*.1031);
    v+=dot(v,v.yzx+33.33);
    return fract((v.x+v.y)*v.z);
   }
   float noise(vec2 p){return texture2D(field,p/256.).g;}
   float stars(vec2 p){
    vec2 i=floor(p);
    float b=hash(i);
    vec2 r=fract(p)-.26-.48*vec2(hash(i+23.),hash(i-71.));
    return smoothstep(.923,1.,b)*(1.-smoothstep(.01,.16,length(r)));
   }
   void main(){
    vec3 n=normalize(d);
    float h=max(0.,n.y),s=max(dot(n,dir),0.);
    vec3 c=mix(mix(hor,band,smoothstep(.0,.15,h)),zenith,smoothstep(.09,.47,h));
    if(night>.5&&wet<.5){
     float az=atan(n.z,n.x);
     vec2 sg=vec2(az,asin(min(1.,h)));
     float veil=smoothstep(.01,.11,h);
     float gal=exp(-12.*abs(dot(n,vec3(.49,.34,.8))));
     vec2 p=sg*25.;
     float dust=noise(p)*noise(p*3.)+.34*noise(p*8.);
     c+=vec3(.15,.17,.29)*dust*gal*veil;
     c+=vec3(.82,.9,1.)*(stars(sg*92.)+(.38+gal)*stars(sg*206.))*veil;
     if(aurora>.001){
      for(int i=0;i<3;i++){
       float layer=float(i),phase=az*3.+time*.14+layer*1.7;
       float base=.088+.079*layer+.044*sin(phase)+.031*sin(3.*phase+.17*time);
       float vertical=h-base,threads=.52+.48*noise(vec2(az*164.+time*1.4,layer*9.+time*.21));
       float glow=smoothstep(-.032,.012,vertical)*exp(-max(0.,vertical)*8.)*threads;
       c+=aurora*glow*mix(vec3(.065,.67,.43),vec3(.39,.12,.68),smoothstep(.01,.23,vertical));
      }
     }
     // Thin moonlit cirrus above the horizon glow.
     vec2 drift=n.xz/(h+.12)*4.+cloudTime*vec2(.04,.015);
     float cirrus=noise(drift)*.65+noise(drift*vec2(3.,7.))*.35;
     c=mix(c,vec3(.18,.23,.33),smoothstep(.48,.82,cirrus)*.54*veil);
     float moon=smoothstep(.99961,.99968,s);
     float craters=noise(n.xy*360.)*.17+noise(n.xz*510.)*.14;
     c=mix(c,vec3(.98,1.,1.)-craters,moon);
     c+=vec3(.56,.72,1.)*(.23*pow(s,115.)+.29*pow(s,950.));
    }else{
     vec2 q=n.xz/(h+.11)*3.3+cloudTime*vec2(.055,.016)+stormDrift*vec2(.48,.12);
     float f=.48*noise(q)+.26*noise(q*2.37)+.15*noise(q*5.8)+.08*noise(q*13.4)+.03*noise(q*29.);
     float edge=smoothstep(.45,.68,f);
     float crest=noise(q+dir.xz*.76);
     float rim=smoothstep(.02,.28,f-crest);
     vec3 shade=mix(cloudTint*.56,cloudTint*1.15,edge);
     shade+=rim*mix(vec3(.34,.29,.23),vec3(.07,.10,.15),wet);
     float low=1.-smoothstep(.25,.7,dir.y);
     float haze=smoothstep(.012,.105,h);
     c=mix(c,shade,smoothstep(.44-.38*wet,.66-.2*wet,f)*haze*.85);
     float highCloud=noise(q*vec2(1.6,6.)+.12*time)*noise(q*vec2(.6,3.3));
     c=mix(c,cloudTint,smoothstep(.16,.72,highCloud)*haze*(.18+.19*low));
     // Low sun warms the cloud undersides and sends shafts through breaks.
     float azimuth=atan(n.z*dir.x-n.x*dir.z,n.y-dir.y+.0001);
     float rays=.65*noise(vec2(azimuth*17.,time*.04))+.35*noise(vec2(azimuth*52.,1.));
     float dawn=low*step(0.,dir.x);
     vec3 glow=mix(vec3(1.,.92,.72),mix(vec3(1.,.48,.13),vec3(1.,.73,.5),dawn),low);
     float underside=smoothstep(.42,.65,f)*smoothstep(.0,.32,h)*low;
     c=mix(c,mix(vec3(.28,.14,.34),vec3(.43,.48,.69),dawn),underside*.58);
     c+=low*glow*exp(-h*12.)*(.11+.24*s);
     c=mix(c,vec3(.92,.96,1.),(1.-low)*(1.-wet)*.23*smoothstep(.49,.63,f)*haze);
     c+=glow*low*(.28*rim*haze+.33*rays*pow(s,23.)*(1.-edge));
     c+=vec3(.22,.255,.28)*wet*pow(s,4.)*(1.-edge);
     c+=vec3(.18,.15,.09)*(1.-low)*(1.-wet)*pow(s,5.);
     c+=glow*(1.-wet)*(.32*pow(s,8.)+.38*pow(s,165.)+.72*pow(s,1350.));
     c=min(c,vec3(1.,.92,.82)+vec3(0.,.08,.18)*(1.-low));
     c=mix(c,vec3(1.,1.,.94),(1.-wet)*smoothstep(.99962,.99979,s));
     if(night>.5)c*=vec3(.18,.23,.36);
     if(flash>.002){
      float az=atan(n.z,n.x)-strike.x;
      float lateral=fract(az*.477465+.5)-.5;
      float distanceToFlash=length(vec2(lateral*3.4,(h-.17)*1.7));
      c+=vec3(.59,.72,1.)*flash*(.23+f*.89)*(.52+.94*exp(-distanceToFlash*3.8));
      if(strike.y>.01&&abs(lateral)<.119&&h<.51){
       vec4 bolt=texture2D(boltMap,vec2(.5+lateral*4.2,h*1.96));
       c+=bolt.rgb*bolt.a*strike.y*2.4*(1.-smoothstep(.32,.5,h))*smoothstep(.006,.04,h);
      }
     }
    }
    gl_FragColor=vec4(c,1.);
   }`
  }));
  sky.frustumCulled=false;sky.renderOrder=99;scene.add(sky);

  // One static buffer. Wrap the falling volume independently for every view.
  const count=6400,xyz=new Float32Array(count*6);
  let seed=81;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<xyz.length;i+=6){
   for(let j=0;j<3;j++)xyz[i+j]=xyz[i+j+3]=random();
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(xyz,3));
  const ends=new Float32Array(count*2);
  for(let i=1;i<ends.length;i+=2)ends[i]=1;
  geo.setAttribute('tip',new THREE.BufferAttribute(ends,1));
  const rain=new THREE.LineSegments(geo,new THREE.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:{breeze:{value:new THREE.Vector3()},time:uniforms.time,portal:{value:new THREE.Vector3(0,0,-1)},origin:{value:new THREE.Vector3()}},
   vertexShader:`uniform float time;uniform vec3 portal,origin,breeze;attribute float tip;varying float alpha;
   void main(){
    vec3 box=vec3(40.,16.,40.),v=vec3(10.+3.*sin(time*1.7)+2.*sin(time*.63),-26.,3.4);
    vec3 drift=vec3(10.*time-1.76*cos(1.7*time)-3.17*cos(.63*time),-26.*time,3.4*time);
    if(breeze.z>0.){
     v.xz=vec2(breeze.x,breeze.x*.34);drift.xz=vec2(breeze.y,breeze.y*.34);
    }
    vec3 p=mod(position*box+drift-origin+.5*box,box)-.5*box;
    float weight=fract(position.y*61.+position.x*223.);
    vec3 world=origin+p+v*(.008+.015*weight)*tip;
    alpha=(.07+.35*tip)*(.36+weight)*(1.-smoothstep(8.,20.,length(p)));
    alpha*=1.-smoothstep(-1.5,0.,dot(vec3(world.xz,1.),portal));
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
   fragmentShader:'varying float alpha;void main(){gl_FragColor=vec4(.81,.91,1.,alpha);}'
  }));
  rain.visible=false;rain.frustumCulled=false;rain.renderOrder=11;scene.add(rain);

  // The same small colour target holds inverted car and scenery silhouettes.
  // Use the existing distant mesh, oriented in each car's banked road plane.
  const reflectionScene=new THREE.Scene(),ghosts=[];
  const paint=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
  // Cache the outlines of trackside structures once per circuit. A single
  // instanced draw mirrors the nearest silhouettes in the local road plane.
  const blocks=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial(),192);
  blocks.frustumCulled=false;blocks.visible=false;reflectionScene.add(blocks);
  const cells=new Map(),matrix=new THREE.Matrix4(),size=new THREE.Vector3(),extent=new THREE.Vector3();
  const tileKey=(x,z)=>x*65536+z;
  function collectScenery(root){
   if(!api.wet)return;
   root.updateMatrixWorld(true);
   root.traverse(o=>{
    if(!o.isMesh||!o.material?.color||o.material.transparent||!o.visible)return;
    const g=o.geometry;
    if(!g.isBufferGeometry||(!g.parameters&&!o.isInstancedMesh))return;
    if(!g.boundingBox)g.computeBoundingBox();
    for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
     if(o.isInstancedMesh){o.getMatrixAt(i,matrix);matrix.premultiply(o.matrixWorld)}
     else matrix.copy(o.matrixWorld);
     size.setFromMatrixScale(matrix);
     const box=g.boundingBox;
     size.multiply(extent.subVectors(box.max,box.min));
     if(size.y<1.8||size.y>130||Math.max(size.x,size.z)>125)continue;
     const centre=box.getCenter(new THREE.Vector3()).applyMatrix4(matrix);
     const key=tileKey(Math.floor(centre.x/80),Math.floor(centre.z/80));
     if(!cells.has(key))cells.set(key,[]);
     const color=o.material.color.clone().multiplyScalar(.44);
     if(o.instanceColor)color.multiply(new THREE.Color().fromArray(o.instanceColor.array,3*i));
     const m=new THREE.Matrix4().extractRotation(matrix).scale(size).setPosition(centre);
     const bounds=new THREE.Box3(new THREE.Vector3(-.5,-.5,-.5),new THREE.Vector3(.5,.5,.5)).applyMatrix4(m);
     cells.get(key).push({centre,color,m,min:bounds.min,max:bounds.max});
    }
   });
  }
  const rayItems=[];
  function reflectScenery(driver,view){
   rayItems.length=0;
   const trace=typeof CircuitFX!=='undefined'&&CircuitFX.active&&CircuitFX.prefs.rays==='On'&&CircuitFX.rayReady;
   const x=Math.floor(driver.x/80),z=Math.floor(driver.z/80);
   let n=0;
   for(let i=x-1;i<=x+1;i++)for(let j=z-1;j<=z+1;j++){
    const list=cells.get(tileKey(i,j));
    if(!list)continue;
    for(const item of list){
     const {centre:p,m,color}=item;
     if(n>=blocks.instanceMatrix.count)break;
     if((p.x-driver.x)**2+(p.z-driver.z)**2>85*85||view[2]*p.x+view[6]*p.y+view[10]*p.z+view[14]>8)continue;
     if(trace){
      item.distance=(p.x-driver.x)**2+(p.z-driver.z)**2;
      rayItems.push(item);
     }
     blocks.setMatrixAt(n,m);blocks.setColorAt(n++,color);
    }
   }
   if(trace)CircuitRender.gather(rayItems.sort((a,b)=>a.distance-b.distance).slice(0,8));
   blocks.count=n;blocks.visible=n>0;
   if(n){
    blocks.scale.y=-1;blocks.position.y=2*carY(driver);
    blocks.instanceMatrix.needsUpdate=blocks.instanceColor.needsUpdate=true;
   }
  }
  let target;
  const reflected={value:null},showCars={value:0};
  function reflect(cam,driver){
   showCars.value=0;
   if(!api.wet||!driver)return;
   // Select rain independently before each main, split or mirror render.
   const {portal,origin}=rain.material.uniforms;
   const center=origin.value.copy(cam.position),plane=portal.value.set(0,0,-1);
   // The camera can be on the other side of a portal from its driver.
   const inside=roof&&roof[roadPoint(center.x,center.z,driver.idx,point).i];
   rain.visible=!inside;
   let nearest=inside?Infinity:36;
   for(const edge of portals){
    const distance=Math.hypot(cam.position.x-edge.x,cam.position.z-edge.z);
    if(distance>=nearest)continue;
    nearest=distance;plane.copy(edge.plane);
    if(inside){
     // Anchor the same world-space rain volume just beyond the opening.
     // The depth buffer hides it behind the roof and around blind bends.
     const blend=Math.min(1,distance/15);
     center.copy(cam.position).lerp(edge.anchor,blend);
     rain.visible=true;
    }
   }
   let count=0;
   // Mirrors already sample the lit wet road. Skip their second, tiny vehicle reflection pass.
   if(cam===MIR.cam)return;
   const circuit=typeof CircuitFX!=='undefined'&&CircuitFX.active;
   const detail=circuit?CircuitFX.tier('reflection'):Graphics.level();
   if(detail<0)return;
   const compact=splitRace&&detail<3;
   const cap=compact?3:detail<2?4:8;
   cam.updateMatrixWorld();
   const view=cam.matrixWorldInverse.elements;
   function add(c){
    if(c.dnf||!c.m.group.visible||count>=cap||(c.x-driver.x)**2+(c.z-driver.z)**2>42*42||!sameDeck(driver,c))return;
    const group=c.m.group,g=!compact&&detail>=2&&count<2?c.m.midCar.geometry:c.m.distant.children[0].geometry;
    const p=group.position;
    // Don't spend a reflection slot on a car behind this camera.
    if(view[2]*p.x+view[6]*p.y+view[10]*p.z+view[14]>3)return;
    if(!ghosts[count]){
     ghosts[count]=new THREE.Mesh(g,paint);
     reflectionScene.add(ghosts[count]);
    }
    const ghost=ghosts[count++];
    ghost.geometry=g;ghost.visible=true;
    ghost.position.copy(group.position);ghost.quaternion.copy(group.quaternion);
    ghost.scale.copy(group.scale);ghost.scale.y*=-1;
   }
   // The dashboard obscures the driver's own reflection.
   if(!compact||camStates[cam===camera2?1:0].mode!==CAM_COCKPIT)add(driver);
   for(const list of [cars,onlineRemoteCars])for(const c of list)if(c!==driver)add(c);
   for(let i=count;i<ghosts.length;i++)ghosts[i].visible=false;
   reflectScenery(driver,view);
   if(!count&&!blocks.visible)return;
   const w=compact?256:circuit?[256,384,448,512,640][detail]:384,h=compact?80:w*9/16;
   if(!target){
    target=new THREE.WebGLRenderTarget(w,h);
    reflected.value=target.texture;
   }
   if(target.width!==w||target.height!==h)target.setSize(w,h);
   const old=renderer.getRenderTarget(),alpha=renderer.getClearAlpha(),auto=renderer.autoClear;
   renderer.setRenderTarget(target);renderer.setClearAlpha(0);renderer.autoClear=true;
   try{renderer.render(reflectionScene,cam)}
   finally{renderer.setRenderTarget(old);renderer.setClearAlpha(alpha);renderer.autoClear=auto}
   showCars.value=1;
  }
  // Project headlight footprints directly onto the banked road. No extra
  // shadow cameras or full-screen reflection passes.
  const beams=[new THREE.Vector4(),new THREE.Vector4()];
  const heights=new THREE.Vector2();
  function road(material,geometry){
   if(!api.night&&!api.wet)return;
   const {wet,night}=api;
   if(wet){
    // A,B,C / A,C,D share endpoint weights across the ribbon seam.
    // Taper the last 16 m outdoors. The covered asphalt remains dry.
    const mask=new Float32Array(geometry.attributes.position.count);
    if(roof){
     exposure=new Float32Array(N);
     for(let i=0;i<N;i++){
      if(roof[i]||roof[(i+N-1)%N])continue;
      let distance=16;
      for(const edge of portals){
       const d=Math.abs(arc[i]-arc[edge.index]);
       distance=Math.min(distance,d,LEN-d);
      }
      exposure[i]=distance/16;
     }
     for(let i=0;i<N;i++){
      const a=exposure[i],b=exposure[(i+1)%N],k=i*6;
      mask[k]=mask[k+1]=mask[k+3]=a;
      mask[k+2]=mask[k+4]=mask[k+5]=b;
     }
    }else mask.fill(1);
    geometry.setAttribute('rainExposure',new THREE.BufferAttribute(mask,1));
   }
   material.customProgramCacheKey=()=> 'asphalt-'+Number(wet)+Number(night);
   material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{field:uniforms.field,time:uniforms.time,flash:uniforms.flash,reflected,showCars});
    shader.uniforms.beams={value:beams};shader.uniforms.heights={value:heights};
    shader.vertexShader=(wet?'attribute float rainExposure;varying float exposure;':'')+'varying vec4 projected;varying vec3 surface;\n'+shader.vertexShader.replace('#include <begin_vertex>',
     '#include <begin_vertex>\n'+(wet?'exposure=rainExposure;':'')+'surface=(modelMatrix*vec4(position,1.)).xyz;projected=projectionMatrix*viewMatrix*vec4(surface,1.);');
    const effect=(wet?`if(exposure>0.){
     vec2 tile=surface.xz/96.;
     float depth=texture2D(field,tile).r;
     vec2 ripple=vec2(texture2D(field,tile*10.+time*.033).g,texture2D(field,tile*18.-time*.047).g)-.5;
     float water=smoothstep(.03,.60,depth+ripple.x*.14);
     // Short circular wavefronts decay between impacts. Smooth standing
     // water holds a sharp reflection, rough wet aggregate scatters it.
     vec2 cells=surface.xz*2.;
     vec2 phases=texture2D(field,(floor(cells)+.5)/256.).gr;
     float age=fract(time*2.6+phases.x*13.);
     vec2 drop=fract(cells)-.5+(phases-.5)*.28;
     float radius=length(drop);
     float wave=(1.-smoothstep(.015,.052,abs(radius-age*.33)))*(1.-age);
     ripple+=drop*wave*3.2*water;
     ripple.y+=.17*texture2D(field,tile*vec2(9.,95.)+time*.08).g;
     vec3 viewDir=normalize(cameraPosition-surface);
     float grazing=1.-clamp(abs(viewDir.y)*1.35,0.,1.);
     vec3 ray=reflect(-viewDir,vec3(0.,1.,0.));
     float cloud=texture2D(field,ray.xz*.09/(.15+abs(ray.y))+time*.002+ripple*.004).g;
     vec3 skyColor=mix(vec3(.15,.22,.31),vec3(.62,.71,.8),cloud*.67+.22*grazing);
     ${night?'skyColor*=vec3(.16,.21,.34);':''}
     skyColor+=flash*vec3(.38,.48,.64);
     vec2 uvRoad=projected.xy/projected.w*.5+.5;
     vec2 jitter=ripple*mix(vec2(.014,.052),vec2(.003,.009),water);
     vec4 car=texture2D(reflected,uvRoad+jitter);
     vec4 bleed=texture2D(reflected,uvRoad+jitter*1.6+vec2(0.,.013));
     car=mix(car,bleed,.32-.23*water);
     float edge=1.-smoothstep(.46,.5,max(abs(uvRoad.x-.5),abs(uvRoad.y-.5)));
     float tail=max(0.,bleed.r-max(bleed.g,bleed.b)*1.6);
     vec3 reflection=mix(skyColor,car.rgb*.82,car.a*showCars*edge);
     reflection+=vec3(1.,.08,.04)*tail*.62*showCars+wave*water*.16;
     float sheen=min(.91,.095+.48*grazing*grazing+water*(.39+.08*grazing));
     float edgeNoise=depth-.5;
     float damp=smoothstep(0.,1.,exposure+edgeNoise*.65*exposure*(1.-exposure));
     outgoingLight=mix(outgoingLight,mix(outgoingLight*.55,reflection,sheen),damp);
     if(damp>.6&&water>.25)diffuseColor.a=.5;
    }`:'')+`
     for(int i=0;i<2;i++){
      vec2 delta=surface.xz-beams[i].xy;
      vec2 axis=beams[i].zw;
      float along=dot(delta,axis),side=abs(dot(delta,vec2(-axis.y,axis.x)));
      float cone=1.-smoothstep(.5,1.6+max(0.,along)*.22,abs(side-.78));
      float reach=smoothstep(1.7,5.,along)*(1.-smoothstep(10.,72.,along));
      float deck=1.-smoothstep(2.,4.+abs(along)*.12,abs(surface.y-heights[i]));
      outgoingLight+=diffuseColor.rgb*vec3(1.64,1.75,1.89)*cone*reach*deck;
     }`;
    shader.fragmentShader=(wet?'varying float exposure;':'')+'varying vec4 projected;uniform sampler2D field,reflected;uniform float time,flash,showCars;varying vec3 surface;uniform vec4 beams[2];uniform vec2 heights;\n'+
     shader.fragmentShader.replace('#include <envmap_fragment>',effect+'\n#include <envmap_fragment>');
   };
  }
  function beam(c,i){
   if(!c){beams[i].set(0,0,0,0);return}
   const a=c.visA??c.a;
   beams[i].set(c.visX??c.x,c.visZ??c.z,Math.cos(a),Math.sin(a));
   heights.setComponent(i,carY(c));
  }
  function journeyWeather(h,dt){
   api.journey=h;api.wet=h.rain>.055&&!h.roof;
   const b=rain.material.uniforms.breeze.value;
   b.set(h.wind,b.y+dt*h.wind,1);rain.visible=api.wet;
   storm.wind=h.wind;
   if(!api.wet){storm.flash=storm.bolt=storm.rumble=0}
  }
  function update(focus,second,dt){
   uniforms.time.value=api.journey||api.wet&&raceT>0?raceT:clock;
   uniforms.stormDrift.value=api.journey?0:uniforms.time.value*uniforms.wet.value;
   uniforms.cloudTime.value=api.journey?raceT*.016:uniforms.time.value;
   uniforms.flash.value=storm.flash;
   uniforms.strike.value.set(storm.bearing,storm.bolt);
   if(api.wet){
    ambLight.intensity=(api.journey?ambLight.intensity:api.settings.ambient)+storm.flash*.69;
    hemiLight.intensity=(api.journey?hemiLight.intensity:api.settings.hemi)+storm.flash*.68;
    geo.setDrawRange(0,2*Math.round((api.journey?api.journey.rain:1)*(splitRace?.62:1)*[2100,3000,4100,5300,count][typeof CircuitFX!=='undefined'&&CircuitFX.active?CircuitFX.tier('spray'):Graphics.level()]));
   }
   if(api.night||api.wet){
    // Use the spare split-screen beam for the nearest rival in solo or online.
    if(!second&&focus){
     let best=55*55;
     for(const car of onlineRaceMode?onlineRemoteCars:cars){
      if(car===focus||car.dnf||car.disconnected||!car.m?.group.visible)continue;
      const d=(car.x-focus.x)**2+(car.z-focus.z)**2;
      if(d<best){second=car;best=d}
     }
    }
    beam(focus,0);beam(second,1);
   }
  }
  let roof=null,exposure=null;
  const portals=[],point={};
  function covered(c){
   if(api.journey)return api.journey.roof;
   return !!(roof&&c&&roof[roadPoint(c.x,c.z,c.idx,point).i]);
  }
  function wetness(c){
   if(!exposure)return 1;
   const {i,j,t}=roadPoint(c.x,c.z,c.idx,point);
   const w=exposure[i]+(exposure[j]-exposure[i])*t;
   return w*w*(3-2*w);
  }
  function surface(c){
   const inside=covered(c);
   c.handling=inside?dry:api.handling;
   if(!c.isP){c.wetRoof=roof;c.rainGrip=api.handling}
   c.water=!inside&&c.onTrack?waterAt(c.x,c.z)*wetness(c):0;
   c.crosswind=inside?0:storm.wind;
  }
  function set(id,tunnels=[]){
   // Clear the outgoing circuit even when the next scene has no collection step.
   cells.clear();rayItems.length=0;blocks.visible=false;showCars.value=0;
   api.journey=null;rain.material.uniforms.breeze.value.set(0,0,0);uniforms.aurora.value=0;
   portals.length=0;exposure=null;
   roof=tunnels.length?new Uint8Array(N):null;
   for(const [start,end] of tunnels){
    const a=station(start),b=station(end);
    for(let i=a;i!==b;i=(i+1)%N)roof[i]=1;
    for(const i of [a,b]){
     const [x,z]=P[i],s=i===a?1:-1,dx=s*Math.cos(T[i]),dz=s*Math.sin(T[i]);
     portals.push({index:i,x,z,anchor:new THREE.Vector3(x-9*dx,Y[i]+3,z-9*dz),plane:new THREE.Vector3(dx,dz,-dx*x-dz*z)});
    }
   }
   const p=presets[id];
   storm.reset(0);lens.dispose();
   if(target&&!p.handling){
    target.dispose();target=null;reflected.value=null;
    for(const ghost of ghosts)reflectionScene.remove(ghost);ghosts.length=0;
   }
   api.id=id;api.settings=p;api.handling=p.handling||dry;
   api.night=id==='night'||id==='nightRain';api.wet=!!p.handling;
   rain.visible=api.wet;
   SUN_DIR.fromArray(p.dir).normalize();
   uniforms.hor.value.setHex(p.horizon);uniforms.band.value.setHex(p.band);
   uniforms.zenith.value.setHex(p.top);uniforms.cloudTint.value.setHex(p.cloud);
   uniforms.night.value=+api.night;uniforms.wet.value=+api.wet;
   scene.fog.color.setHex(p.horizon);renderer.setClearColor(p.horizon,1);
   hemiLight.color.setHex(p.sky);hemiLight.groundColor.setHex(p.ground);hemiLight.intensity=p.hemi;
   ambLight.intensity=p.ambient;sun.color.setHex(p.sun);sun.intensity=p.power;
  }
  const api={journeyWeather,reflected,showCars,sky,road,covered,wetness,surface,update,set,storm,reflect,collectScenery,lens,settings:presets.sunny,
   gpuResources:()=>[reflectionScene,lens.layer,field,boltMap,target]};
  return api;
 }
 return {create,presets,waterAt,createStorm};
})();
if(typeof module!=='undefined')module.exports=RaceEnvironment;
