// World-space effects for all cameras. Persistent smoke and short-lived
// contact fragments share one pool. Lamps and jets are sampled at draw time
// so even at 88 m/s their roots stay attached to the rendered chassis.
const MAXP=1800,fxCapacity=MAXP+640;
const pGeo=new THREE.BufferGeometry();
for(const [key,n] of [['position',3],['col',3],['style',4]]){
 pGeo.setAttribute(key,new THREE.BufferAttribute(new Float32Array(fxCapacity*n),n).setUsage(THREE.DynamicDrawUsage));
}
// Tileable value noise with five octaves, generated once. No external images.
function smokeTexture(){
 const side=128,field=new Float32Array(side*side),random=mkNoise();
 function mkNoise(){let v=8811;return ()=>((v=Math.imul(v,1664525)+1013904223>>>0)/4294967296)}
 for(let n=4;n<=64;n*=2){
  const samples=Float32Array.from({length:n*n},random),at=(x,y)=>samples[(y%n)*n+(x%n)];
  for(let i=0;i<field.length;i++){
   const x=(i%side)*n/side,y=Math.floor(i/side)*n/side,u=Math.floor(x),v=Math.floor(y);
   const a=x-u,b=y-v,tx=a*a*(3-2*a),ty=b*b*(3-2*b);
   field[i]+=(lerp(lerp(at(u,v),at(u+1,v),tx),lerp(at(u,v+1),at(u+1,v+1),tx),ty)-.5)*Math.pow(4/n,.72);
  }
 }
 const pixels=new Uint8Array(side*side*4);
 for(let i=0;i<field.length;i++)pixels[i*4]=clamp(127+field[i]*218,0,255);
 const t=new THREE.DataTexture(pixels,side,side);
 t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t;
}
const pMat=new THREE.ShaderMaterial({
 transparent:true,depthWrite:false,uniforms:{scale:{value:600},cloud:{value:smokeTexture()},detail:{value:1}},
 vertexShader:`
 attribute vec4 style;
 attribute vec3 col;
 varying vec4 ink;
 varying vec4 shape;
 uniform float scale;
 void main(){
  vec4 mv=modelViewMatrix*vec4(position,1.);
  gl_PointSize=min(320.,style.x*scale/max(.5,-mv.z));
  gl_Position=projectionMatrix*mv;
  ink=vec4(col,style.y*smoothstep(.35,2.8,-mv.z));shape=vec4(style.zw,cos(style.z),sin(style.z));
 }`,
 fragmentShader:`
 varying vec4 ink;
 varying vec4 shape;
 uniform sampler2D cloud;
 uniform float detail;
 void main(){
  vec2 p=gl_PointCoord*2.-1.;
  float a=shape.x;
  if(dot(p,p)>1.)discard;
  vec2 q=mat2(shape.z,shape.w,-shape.w,shape.z)*p;
  float r=length(q),opacity=ink.a;
  vec3 color=ink.rgb;
  if(shape.y<.5){
   float n=texture2D(cloud,q*.47+vec2(a,.1)).r;
   if(detail>1.5)n=.72*n+.28*texture2D(cloud,q*.97-vec2(.2,a)).r;
   opacity*=1.-smoothstep(.17,.98,r+.46*(.54-n));
   color*=.85+.26*n-.16*p.y;
  }else if(shape.y<1.5){
   opacity*=1.-smoothstep(.12,.96,length(q*vec2(1.,5.)));
  }else if(shape.y<2.5){
   float n=texture2D(cloud,q*.53+a).r;
   opacity*=1.-smoothstep(.09,.96,r+.6*(.5-n));
   color+=vec3(.3,.28,.13)*(1.-r);
  }else opacity*=exp(-5.*r*r);
  if(opacity<.012)discard;
  gl_FragColor=vec4(color,opacity);
 }`
});
const points=new THREE.Points(pGeo,pMat);
points.frustumCulled=false;points.renderOrder=10;scene.add(points);
const parts=[],freeParts=Array.from({length:MAXP},()=>({}));
const smokeBudget=[180,360,680,1050,1500],smokeRate=[13,22,32,43,55];
function clearParts(){while(parts.length)freeParts.push(parts.pop());pGeo.setDrawRange(0,0)}
function puff(x,y,z,vx,vy,vz,life,size,grow,rgb,alpha,type=0){
 if(!freeParts.length||(!type&&parts.length>=smokeBudget[Graphics.level()]))return;
 const p=freeParts.pop();
 p.x=x;p.y=y;p.z=z;p.vx=vx;p.vy=vy;p.vz=vz;p.l=p.m=life;p.s=size;p.g=grow;
 p.c=rgb;p.a=alpha;p.type=type;p.spin=Math.random()*6.28;p.twist=Math.random()*2.6-1.3;
 parts.push(p);
}
function fxDistance(c){
 if(c.isP)return 0;
 const focus=onlineSpectating?getSpectateTarget():pl;
 return Math.min(Math.hypot(c.x-focus.x,c.z-focus.z),pl2?Math.hypot(c.x-pl2.x,c.z-pl2.z):Infinity);
}
const smokeGrey=[.87,.9,.94],dustTan=[.72,.59,.41],ember=[1,.67,.14],chip=[.26,.24,.21];
function impact(c,x,z,nx,nz,speed){
 if(speed<3||!c.m||fxDistance(c)>115)return;
 const q=Graphics.level(),y=carY(c)+.36,force=Math.min(1,speed/26);
 const count=Math.ceil((8+7*q)*force);
 for(let i=0;i<count;i++){
  const lateral=(Math.random()-.5)*26,k=Math.random()*speed*.54;
  puff(x,y,z,c.vx*.38+nx*k+nz*lateral,2+Math.random()*7,c.vz*.38+nz*k-nx*lateral,
   .17+Math.random()*.39,.21+force*.45,0,i%4?ember:chip,1,1);
 }
 puff(x,y,z,c.vx*.21,1.3,c.vz*.21,.55+.1*q,.58,3.3,c.onTrack?smokeGrey:dustTan,force*.62);
}
function exhaustPulse(c,dt){
 const gear=c.gear,load=c.load||0,rev=c.rpm/c.spec.limit;
 const shift=gear>c.lastGear,lift=c.lastLoad>.72&&load<.2;
 c.lastGear=gear;c.lastLoad=load;c.cool=Math.max(0,(c.cool||0)-dt);c.burst=Math.max(0,(c.burst||0)-dt);
 if(gear<3||c.vf<28||c.done||Math.abs(c.st)>.37){c.burst=0;return}
 const power=Math.min(1,.28+(gear-3)*.18);
 if(shift||(!c.cool&&((lift&&rev>.67)||(load>.85&&rev>.84)))){
  c.burst=.066+.105*power;c.power=power*(c.spec.openWheel?.85:1);
  c.cool=.58+Math.random()*.65;
 }
}
let particleCount=0;
function putPoint(x,y,z,size,color,alpha,angle,type){
 if(particleCount>=fxCapacity)return;
 const a=pGeo.attributes,i=particleCount++;
 a.position.setXYZ(i,x,y,z);a.col.setXYZ(i,color[0],color[1],color[2]);
 a.style.setXYZW(i,size,alpha,angle,type);
}
const pipeTip=new V3(),hot=[1,.61,.09],blueCore=[.04,.32,1],flame=[1,.19,.01],lampRed=[1,.02,.04];
function attachedEffects(c,q,dt){
 const m=c.m;
 if(!m.group.visible||(!c.burst&&(!c.lit||q<2))||fxDistance(c)>80)return;
 const root=m.shell||m.body;
 root.updateWorldMatrix(true,false);
 if(c.lit&&q>=2){
  for(const anchor of m.lampCenters){
   pipeTip.copy(anchor).applyMatrix4(root.matrixWorld);
   putPoint(pipeTip.x,pipeTip.y,pipeTip.z,.56,lampRed,.46,0,3);
  }
 }
 if(!c.burst)return;
 const count=6+q*4,power=c.power*(.79+Math.random()*.28),length=.34+1.4*power;
 for(const [x,y,z,radius] of m.outlets){
  for(let k=0;k<count;k++){
   const t=k/count,flutter=t*t*.18*power;
   pipeTip.set(x-t*length,y+flutter*Math.random(),z+flutter*(Math.random()-.5)).applyMatrix4(root.matrixWorld);
   const size=(radius*2.8+.22*power)*(.68+.43*Math.sin(t*4.8))*(.8+Math.random()*.5);
   putPoint(pipeTip.x,pipeTip.y,pipeTip.z,size,t<.31?blueCore:t<.68?hot:flame,1-t*.64,Math.random()*6,2);
   if(q>=2&&k===1)putPoint(pipeTip.x,pipeTip.y,pipeTip.z,size*2.5,flame,.46,0,3);
  }
  if(Math.random()<dt*(6+q*3))puff(pipeTip.x,pipeTip.y,pipeTip.z,c.vx*.36,.85,c.vz*.36,.36+q*.06,.29,1.9,smokeGrey,.28);
 }
}
function updateParts(dt){
 const q=Graphics.level(),drag=Math.exp(-1.8*dt);
 pMat.uniforms.detail.value=q;particleCount=0;
 for(let i=parts.length-1;i>=0;i--){
  const p=parts[i];p.l-=dt;
  if(p.l<=0){parts[i]=parts[parts.length-1];parts.pop();freeParts.push(p);continue}
  p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.s+=p.g*dt;
  p.vx*=drag;p.vz*=drag;p.spin+=p.twist*dt;
  if(p.type===1)p.vy-=15*dt;
  else if(q>0){p.x+=Math.sin(p.spin)*dt*.64;p.z+=Math.cos(p.spin)*dt*.64}
  putPoint(p.x,p.y,p.z,p.s,p.c,p.a*Math.min(1,p.l/p.m*1.6),p.spin,p.type);
 }
 for(const c of cars)attachedEffects(c,q,dt);
 for(const c of onlineRemoteCars)attachedEffects(c,q,dt);
 pGeo.setDrawRange(0,particleCount);
 if(particleCount)for(const a of Object.values(pGeo.attributes)){a.updateRange.count=particleCount*a.itemSize;a.needsUpdate=true}
}
