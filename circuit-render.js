'use strict';
// The two race cameras may reuse one scratch buffer. No previous-frame colour
// is sampled. The velocity history and protection masks belong to each view.
const CircuitRender=(()=>{
 const motion=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
 let target,pass,quad,eye,u,failed='',checked=false,hdr=false;
 const boards=[],history=[{},{}],nearby=[],masks=12,boxes=8;
 const vertex='varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}';
 const fragment=`
 varying vec2 st;
 uniform sampler2D colour,zbuf;
 uniform vec2 pixel,centre,pan;
 uniform float amount,aa,glow,haze,ao,wet,night,rays,ssr,cockpit;
 uniform mat4 invProjection,worldMatrix,projectView;
 uniform vec4 masks[12],boundsMin[8],boundsMax[8];
 uniform vec3 tint[8];
 uniform int shieldCount,boxCount;
 vec3 positionAt(vec2 p){
   vec4 a=invProjection*vec4(p*2.-1.,texture2D(zbuf,p).r*2.-1.,1.);
   return a.xyz/a.w;
 }
 // Intersect a reflected ray with a small set of actual scenery bounds.
 // Limit work to wet road fragments and fall through to the raster reflection on a miss.
 vec3 reflection(vec3 p,vec3 base){
   vec3 origin=(worldMatrix*vec4(p,1.)).xyz;
   vec3 dir=reflect(normalize(mat3(worldMatrix)*p),vec3(0.,1.,0.));
   if(dir.y<.018)return base;
   vec3 inverseDir=sign(dir+vec3(.000001))/max(abs(dir),vec3(.00001));
   float best=86.;
   vec3 c=base;
   if(rays>.5){
     for(int i=0;i<8;i++){
       if(i>=boxCount)break;
       vec3 a=(boundsMin[i].xyz-origin)*inverseDir,b=(boundsMax[i].xyz-origin)*inverseDir;
       vec3 lo=min(a,b),hi=max(a,b);
       float t=max(max(lo.x,lo.y),lo.z);
       if(t>.08&&t<=min(min(hi.x,hi.y),hi.z)&&t<best){
         best=t;c=mix(base,tint[i],.32*(1.-t/86.));
       }
     }
   }
   if(ssr>.5){
     float last=0.;
     for(int j=1;j<=8;j++){
       float d=float(j*j)*.42;
       vec4 h=projectView*vec4(origin+dir*d,1.);
       vec3 q=h.xyz/h.w*.5+.5;
       if(h.w<=0.||d>=best||min(q.x,q.y)<.01||max(q.x,q.y)>.99)break;
       float gap=-positionAt(q.xy).z-h.w;
       if(last>0.&&gap<=0.&&gap>-.6-.08*d){
         vec2 edge=min(q.xy,1.-q.xy);
         return mix(c,texture2D(colour,q.xy).rgb,.26*smoothstep(.01,.12,min(edge.x,edge.y)));
       }
       last=gap;
     }
   }
   return c;
 }
 float occ(float z,vec2 offset){
   float d=z+positionAt(st+offset).z;
   return smoothstep(.03,.32,d)*(1.-smoothstep(.45,1.5,d));
 }
 void main(){
   vec4 raw=texture2D(colour,st);
   vec3 p=positionAt(st),c=raw.rgb;
   float z=-p.z;
   vec2 r=st-centre;
   float cover=smoothstep(.19,.53,length(r*vec2(1.12,.76)));
   // Translation produces far less angular movement on the skyline than
   // on a barrier beside the car. Preserve strong near-field streaks.
   cover*=smoothstep(1.6,3.4,z)*min(1.,18./max(1.,z));
   if(cockpit>.5)cover*=smoothstep(.19,.36,st.y);
   if(amount>.0001&&cover>.001){
     for(int i=0;i<12;i++){
       if(i>=shieldCount)break;
       vec2 d=abs(st-masks[i].xy)/masks[i].zw;
       cover*=smoothstep(1.,1.3,max(d.x,d.y));
     }
     vec2 delta=(r*amount+pan)*cover;
     if(cover>.001){
       c=c*.30+texture2D(colour,st-delta*.23).rgb*.25+
         texture2D(colour,st-delta*.48).rgb*.20+texture2D(colour,st-delta*.72).rgb*.15+
         texture2D(colour,st-delta).rgb*.10;
     }
   }
   if(wet>.5&&abs(raw.a-.5)<.012&&z<70.&&(rays+ssr)>.5)c=reflection(p,c);
   if(aa>.5){
     vec3 a=texture2D(colour,st+pixel*vec2(.47,.47)).rgb;
     vec3 b=texture2D(colour,st-pixel*vec2(.47,.47)).rgb;
     c=mix(c,(a+b)*.5,.56*smoothstep(.13,.65,length(a-b)));
   }
   if(ao>.5&&z>1.&&z<40.){
     vec2 o=pixel*clamp(50./z,1.6,5.);
     float shade=occ(z,vec2(o.x,0.))+occ(z,vec2(-o.x,0.))+occ(z,vec2(0.,o.y))+occ(z,vec2(0.,-o.y));
     c*=1.-.043*shade;
   }
   if((glow+haze)>.5){
     vec3 light=vec3(0.);
     for(int j=1;j<=4;j++){
       vec2 offset=vec2(j,j*j)*pixel;
       light+=max(texture2D(colour,st+offset).rgb-.77,vec3(0.))+
              max(texture2D(colour,st+vec2(-offset.y,offset.x)).rgb-.77,vec3(0.));
     }
     c+=light*(glow*.058+haze*night*.047*smoothstep(7.,40.,z));
   }
   // Preserve midtones while gently rolling off bright wet highlights.
   vec3 excess=max(c-.83,vec3(0.));
   c=c-excess+excess/(1.+excess*3.);
   c=(c-.34)*1.035+.34;
   c*=mix(vec3(1.012,1.,.982),vec3(.982,1.,1.034),night);
   gl_FragColor=vec4(c,1.);
 }`;
 function reason(){
   if(failed)return failed;
   if(!renderer.capabilities.isWebGL2)return 'Requires WebGL 2. Standard wet reflections remain available.';
   return '';
 }
 function clear(index){
   if(index===undefined)for(const h of history)h.car=null;
   else history[index].car=null;
 }
 function release(){
   clear();target?.dispose();quad?.material.dispose();quad?.geometry.dispose();
   target=pass=quad=eye=u=null;checked=false;
 }
 function leave(){release();boards.length=nearby.length=0}
 function allocate(w,h){
   const rich=CircuitFX.prefs.mode==='Cinematic'&&Graphics.level()>=2&&renderer.extensions.has('EXT_color_buffer_float');
   if(target&&rich!==hdr)release();
   if(!target){
     hdr=rich;
     const opts={minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:true,
       format:THREE.RGBAFormat,type:hdr?THREE.HalfFloatType:THREE.UnsignedByteType};
     target=new THREE.WebGLRenderTarget(w,h,opts);
     target.depthTexture=new THREE.DepthTexture(w,h,THREE.UnsignedIntType);
     pass=new THREE.Scene();eye=new THREE.Camera();
     const vec4=n=>Array.from({length:n},()=>new THREE.Vector4());
     const data={colour:target.texture,zbuf:target.depthTexture,pixel:new THREE.Vector2(),
       centre:new THREE.Vector2(),pan:new THREE.Vector2(),invProjection:new THREE.Matrix4(),worldMatrix:new THREE.Matrix4(),
       projectView:new THREE.Matrix4(),masks:vec4(masks),boundsMin:vec4(boxes),boundsMax:vec4(boxes),
       tint:Array.from({length:boxes},()=>new THREE.Color()),boxCount:0,shieldCount:0,
       amount:0,night:0,wet:0,glow:0,haze:0,rays:0,ssr:0,aa:0,ao:0,cockpit:0};
     u=Object.fromEntries(Object.entries(data).map(([k,value])=>[k,{value}]));
     quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
       uniforms:u,depthTest:false,depthWrite:false,vertexShader:vertex,fragmentShader:fragment}));
     quad.frustumCulled=false;pass.add(quad);
     renderer.compile(pass,eye);
     const program=renderer.properties.get(quad.material).currentProgram?.program;
     const gl=renderer.getContext();
     if(program&&!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('effect shader');
   }
   if(target.width!==w||target.height!==h){
     target.setSize(w,h);checked=false;
   }
   renderer.setRenderTarget(target);
   if(!checked){
     const gl=renderer.getContext();
     if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('effect framebuffer');
     checked=true;
   }
   u.pixel.value.set(1/w,1/h);
 }
 function fail(error){
   failed='Circuit effects unavailable. Using the standard renderer.';
   console.warn(failed,error.message);release();
 }
 function warm(){
   if(!CircuitFX.active||reason()||target)return;
   const enabled=CircuitFX.enabled;
   if(!(CircuitFX.prefs.blur&&!motion?.matches||enabled('aa')||enabled('ao')||
     enabled('bloom')||enabled('shafts')&&weather.night||
     weather.wet&&(CircuitFX.tier('reflection')>=3||CircuitFX.prefs.rays==='On')))return;
   const old=renderer.getRenderTarget();
   try{allocate(8,8)}catch(e){fail(e)}finally{renderer.setRenderTarget(old)}
 }
 function shield(cam,driver){
   const matrix=u.projectView.value.elements;
   let n=0;
   function add(x,y,z,w,h){
     if(n===masks)return;
     const d=matrix[3]*x+matrix[7]*y+matrix[11]*z+matrix[15];
     if(d<.1||d>105)return;
     const a=.5+.5*(matrix[0]*x+matrix[4]*y+matrix[8]*z+matrix[12])/d;
     const b=.5+.5*(matrix[1]*x+matrix[5]*y+matrix[9]*z+matrix[13])/d;
     const scale=.5*cam.projectionMatrix.elements[5]/d;
     const iw=w*scale/cam.aspect+.012,ih=h*scale+.012;
     if(a+iw<0||a-iw>1||b+ih<0||b-ih>1)return;
     u.masks.value[n++].set(a,b,iw,ih);
   }
   for(const b of boards)if(Math.abs(b.x-driver.x)<110&&Math.abs(b.z-driver.z)<110)add(b.x,b.y,b.z,1.35,1);
   for(const list of [cars,onlineRemoteCars])for(const c of list){
     if(!c.m?.group.visible||c===driver&&u.cockpit.value)continue;
     const p=c.m.group.position;add(p.x,p.y+.65,p.z,c===driver?1.9:2.55,1.25);
   }
   u.shieldCount.value=n;
 }
 function gather(items){
   nearby.length=0;
   if(!items||CircuitFX.prefs.rays!=='On'||!CircuitFX.rayReady)return;
   for(const item of items)if(item)nearby.push(item);
 }
 function view(cam,driver,dt,draw,index=0){
   const hist=history[index],pos=cam.position,cs=camStates[index];
   const width=cv.width,height=splitRace?Math.ceil(cv.height/2):cv.height;
   const cockpit=cs.mode===CAM_COCKPIT;
   const travel=hist.car===driver&&hist.look===cs.look&&hist.mode===cs.mode&&dt>0?
     Math.hypot(pos.x-hist.x,pos.z-hist.z,pos.y-hist.y)/dt:0;
   cam.updateMatrixWorld();
   const yaw=cam.matrixWorld.elements[8],forward=cam.matrixWorld.elements[10];
   const turn=travel?(yaw*hist.forward-forward*hist.yaw)*(.0167/dt):0;
   Object.assign(hist,{x:pos.x,y:pos.y,z:pos.z,car:driver,look:cs.look,mode:cs.mode,yaw,forward});
   const moving=CircuitFX.active&&S==='race'&&!paused&&!motion?.matches&&travel>1&&travel<170&&dt<.1;
   const amount=moving?CircuitFX.blur(driver.spd*3.6)*.155:0;
   const ray=weather.wet&&CircuitFX.prefs.rays==='On'&&CircuitFX.rayReady&&CircuitFX.tier('reflection')>=0;
   const ssr=weather.wet&&CircuitFX.tier('reflection')>=3&&!CircuitFX.pressure;
   const aa=CircuitFX.enabled('aa'),glow=CircuitFX.enabled('bloom'),haze=CircuitFX.enabled('shafts')&&weather.night;
   const ao=CircuitFX.enabled('ao')&&(!splitRace||Graphics.level()>0);
   const s=Graphics.stats;
   if(!index){s.blur=s.blur2=s.rayBoxes=0;s.postBytes=0}
   if(!CircuitFX.active||reason()||CircuitFX.pressure>=4||!(amount>.001||ray||ssr||aa||glow||haze||ao))return draw(cam,driver);
   const old=renderer.getRenderTarget(),auto=renderer.autoClear;
   try{allocate(width,height)}catch(e){renderer.setRenderTarget(old);fail(e);return draw(cam,driver)}
   try{
     renderer.autoClear=true;draw(cam,driver);
   }finally{renderer.autoClear=auto;renderer.setRenderTarget(old)}
   s[index?'blur2':'blur']=amount;s.postBytes=width*height*(hdr?12:8);
   u.amount.value=amount;u.cockpit.value=Number(cockpit);
   u.centre.value.set(.5+Math.max(-.12,Math.min(.12,(driver.vl||0)*.006)),cockpit?.54:.56);
   u.pan.value.set(Math.max(-.006,Math.min(.006,turn*.15))*Math.min(1,amount*18),0);
   u.invProjection.value.copy(cam.projectionMatrixInverse);
   u.worldMatrix.value.copy(cam.matrixWorld);
   u.projectView.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
   u.aa.value=+aa;u.glow.value=+glow;u.haze.value=+haze;u.ao.value=+ao;
   u.wet.value=+weather.wet;u.night.value=+weather.night;
   u.rays.value=+ray;u.ssr.value=+ssr;
   u.boxCount.value=ray?Math.min(boxes,nearby.length):0;
   for(let i=0;i<u.boxCount.value;i++){
     const {min,max,color}=nearby[i];
     u.boundsMin.value[i].copy(min);u.boundsMax.value[i].copy(max);
     u.tint.value[i].copy(color).multiplyScalar(1.55);
   }
   s.rayBoxes+=u.boxCount.value;
   if(amount)shield(cam,driver);
   renderer.render(pass,eye);
 }
 return {reason,clear,release,leave,warm,view,boards,gather,
   restore(){failed='';release()},resources(){return target?[target,quad.geometry,quad.material]:[]}};
})();
