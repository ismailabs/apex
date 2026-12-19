// World-space effects for all cameras. Persistent smoke and short-lived
// contact fragments share one pool. Lamps and jets are sampled at draw time
// so even at 88 m/s their roots stay attached to the rendered chassis.
const MAXP=1800,fxCapacity=MAXP+2200;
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
  gl_PointSize=clamp(style.x*scale/max(.5,-mv.z),style.w>3.5?4.:1.,320.);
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
   float n=texture2D(cloud,q*.53+shape.zw*.35).r;
   opacity*=1.-smoothstep(.09,.96,r+.6*(.5-n));
   color+=vec3(.32,.28,.17)*(1.-r)*n;
  }else if(shape.y>5.5){
   float envelope=1.-smoothstep(.13,.96,r);
   float curl=texture2D(cloud,q*.71+shape.zw*.29).r;
   float foam=texture2D(cloud,q*4.7).r;
   float drops=smoothstep(.5,.73,foam+.37*(curl-.5));
   opacity*=envelope*(shape.y>6.5?.13+.74*curl:.08+.96*drops);
   color*=.83+.32*drops+.16*curl;
  }else if(shape.y>4.5){
   float droplets=texture2D(cloud,q*1.4).r;
   opacity*=(.16+.84*smoothstep(.43,.72,droplets))*(1.-smoothstep(.08,.96,r));
  }else if(shape.y>3.5){
   opacity*=exp(-4.5*r*r);
   color+=vec3(.15,.32,.22)*exp(-17.*r*r);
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
 if(!freeParts.length)return;
 const budget=smokeBudget[Graphics.level()];
 if((!type||type===5)&&parts.length>=budget||type>=6&&parts.length>=budget+96)return;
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
 const load=c.load||0,rev=clamp((c.rpm||0)/c.spec.limit,0,1);
 const shift=c.gear>c.lastGear&&c.gear>=3&&c.vf>20;
 const lift=c.gear>=3&&c.lastLoad>.65&&load<.35&&rev>.66;
 c.lastGear=c.gear;c.lastLoad=load;
 c.boost=Math.max(0,(c.boost||0)-dt);
 c.cool=Math.max(0,(c.cool||0)-dt);
 c.burst=Math.max(0,(c.burst||0)-dt);
 if(!c.done&&(shift||lift&&!c.cool)){
  c.burst=shift?.105:.065;c.cool=.72;
 }
 // Separate slow gas flow from the fast attack and cooling of unburnt fuel.
 const flow=.11+rev*(.24+.65*load);
 c.flow=lerp(c.flow||.11,flow,damp(7,dt));
 const scale=c.spec.openWheel?.72:c.spec.turbo?1:.82;
 // Smooth the plume separately so shifts change length without popping.
 const stage=clamp(c.gear-3,0,4);
 c.plume=lerp(c.plume||0,stage,damp(8,dt));
 const firing=c.gear<3?0:load*(clamp((rev-.67)*1.55,0,.52)+stage*.09*rev);
 const heat=c.done?0:scale*Math.max(clamp(c.boost*4,0,1),clamp(c.burst*9,0,1),
   firing);
 c.heat=lerp(c.heat||0,heat,damp(heat>(c.heat||0)?32:9,dt));
 c.phase=((c.phase||0)+dt*(13+rev*18))%(Math.PI*2);
}
let particleCount=0;
function putPoint(x,y,z,size,color,alpha,angle,type){
 if(particleCount>=fxCapacity)return;
 const a=pGeo.attributes,i=particleCount++;
 a.position.setXYZ(i,x,y,z);a.col.setXYZ(i,color[0],color[1],color[2]);
 a.style.setXYZW(i,size,alpha,angle,type);
}
const pipeTip=new V3(),headWhite=[.89,.95,1],hot=[1,.61,.09],blueCore=[.04,.32,1],flame=[1,.19,.01],tipRed=[1,.046,.009],yellow=[1,.88,.26],lampRed=[1,.006,.012];
function attachedEffects(c,q,dt){
 const m=c.m;
 if(!m.group.visible)return;
 const distance=fxDistance(c),night=weather.night;
 if(distance>80){
  if(night&&distance<420){
   m.group.updateWorldMatrix(true,false);
   pipeTip.copy(m.distant.children[1].position).applyMatrix4(m.group.matrixWorld);
   const fade=Math.min(1,(420-distance)/95);
   putPoint(pipeTip.x,pipeTip.y,pipeTip.z,c.lit?3.7:2,lampRed,(c.lit?1:.86)*fade,0,4);
   if(c.lit)putPoint(pipeTip.x,pipeTip.y,pipeTip.z,5.4,lampRed,.56*fade,0,4);
  }
  return;
 }
 const root=m.shell||m.body,heat=c.heat||0,flow=c.flow||.11,phase=c.phase||0;
 const stage=c.plume||0,smoke=c.gear===2?1:c.gear===1?.38:.22;
 const vapor=distance<35||heat>.14;
 if(vapor)c.vapour=(c.vapour||0)+dt*(5+flow*(10+smoke*22))*(distance>12?.32:1);
 const emit=vapor&&c.vapour>=1;
 if(emit)c.vapour%=1;
 if(!night&&!(c.lit&&q>=2)&&heat<.012&&!emit)return;
 root.updateWorldMatrix(true,false);
 if(night||c.lit&&q>=2){
  for(const anchor of m.lampCenters){
   pipeTip.copy(anchor).applyMatrix4(root.matrixWorld);
   if(night){
    const size=(c.lit?.96:.66)+distance*.014;
    putPoint(pipeTip.x,pipeTip.y,pipeTip.z,size*.33,lampRed,1,0,4);
    putPoint(pipeTip.x,pipeTip.y,pipeTip.z,size,lampRed,c.lit?.94:.55,0,3);
    if(c.lit)putPoint(pipeTip.x,pipeTip.y,pipeTip.z,size*1.85,lampRed,.37,0,3);
   }else putPoint(pipeTip.x,pipeTip.y,pipeTip.z,.64,lampRed,.58,0,3);
  }
 }
 if(night){
  const formula=c.spec.openWheel;
  for(let side=-1;side<=1;side+=2){
   pipeTip.set(formula?c.spec.base*.5+.36:c.spec.length*.46,formula?.32:.52,side*c.spec.width*.34).applyMatrix4(root.matrixWorld);
   putPoint(pipeTip.x,pipeTip.y,pipeTip.z,.36,headWhite,1,0,3);
   putPoint(pipeTip.x,pipeTip.y,pipeTip.z,1.2,headWhite,.36,0,3);
  }
 }
 const strength=heat*clamp((80-distance)/25,0,1);
 const length=(.14+(1.27+stage*.19)*strength)*(1+.063*Math.sin(phase*2)+.035*Math.sin(phase*5));
 const spread=.2+stage*.043;
 const count=distance>30?6:10+q*3;
 for(const [x,y,z,radius] of m.outlets){
  if(emit){
   pipeTip.set(x,y,z).applyMatrix4(root.matrixWorld);
   const jet=1+flow*3;
   puff(pipeTip.x,pipeTip.y,pipeTip.z,c.vx*.55-Math.cos(c.a)*jet,.42+flow*.6,c.vz*.55-Math.sin(c.a)*jet,
    .43+flow*.23,radius*(2.4+smoke),.67+flow*(.64+smoke*.66),smokeGrey,.07+flow*(.08+smoke*.29));
  }
  if(strength<.012)continue;
  for(let k=0;k<count;k++){
   const t=k/count,a=phase-t*7+z*7,wave=t*t*(.09+.042*stage)*strength;
   const rise=wave*(.75+.58*Math.sin(a)+.24*Math.sin(3*a));
   const side=wave*(.58*Math.cos(a*2)+.24*Math.sin(phase*3-t*10));
   pipeTip.set(x-t*length,y+rise,z+side).applyMatrix4(root.matrixWorld);
   const size=(radius*2.4+spread*strength)*(.86+.28*Math.sin(t*4.9)-.24*t+.08*Math.sin(a*2));
   const alpha=(1-t*t)*Math.min(1,strength*2.45);
   const color=t<.23?blueCore:t<.45?yellow:t<.61?hot:t<.81?flame:tipRed;
   putPoint(pipeTip.x,pipeTip.y,pipeTip.z,size,color,alpha,a,2);
   if(k===1||k===count>>1)putPoint(pipeTip.x,pipeTip.y,pipeTip.z,size*2.35,color,strength*.36,0,3);
   if(stage>0&&distance<22&&k%2&&t>.32){
    pipeTip.set(x-t*length*.97,y+rise*.62+.042*Math.sin(a*3),z-side*.85).applyMatrix4(root.matrixWorld);
    putPoint(pipeTip.x,pipeTip.y,pipeTip.z,size*.55,t<.61?yellow:flame,alpha*stage*.19,-a,2);
   }
  }
 }
}
function updateParts(dt){
 const q=Graphics.level(),drag=Math.exp(-1.8*dt);
 pMat.uniforms.detail.value=q;particleCount=0;
 for(let i=parts.length-1;i>=0;i--){
  const p=parts[i];p.l-=dt;
  if(p.l<=0){parts[i]=parts[parts.length-1];parts.pop();freeParts.push(p);continue}
  p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.s+=p.g*dt;
  if(p.type<6){p.vx*=drag;p.vz*=drag}
  p.spin+=p.twist*dt;
  if(p.type===1||p.type>=5)p.vy-=15*dt;
  else if(q>0){p.x+=Math.sin(p.spin)*dt*.64;p.z+=Math.cos(p.spin)*dt*.64}
  putPoint(p.x,p.y,p.z,p.s,p.c,p.a*Math.min(1,p.l/p.m*1.6),p.spin,p.type);
 }
 for(const c of cars)attachedEffects(c,q,dt);
 for(const c of onlineRemoteCars)attachedEffects(c,q,dt);
 pGeo.setDrawRange(0,particleCount);
 if(particleCount)for(const a of Object.values(pGeo.attributes)){a.updateRange.count=particleCount*a.itemSize;a.needsUpdate=true}
}
