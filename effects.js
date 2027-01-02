// World-space effects for all cameras. Persistent smoke and short-lived
// contact fragments share one pool. Exhaust jets are sampled at draw time
// so even at 88 m/s their roots stay attached to the rendered chassis.
const MAXP=1800,fxCapacity=MAXP+2200;
const pGeo=new THREE.BufferGeometry();
for(const [key,n] of [['position',3],['col',3],['style',4],['velocity',3]]){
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
 attribute vec3 col,velocity;
 varying vec4 ink;
 varying vec4 shape;
 uniform float scale;
 void main(){
  vec4 mv=modelViewMatrix*vec4(position,1.);
  gl_PointSize=clamp(style.x*scale/max(.5,-mv.z),style.w>4.5?4.:1.,320.);
  gl_Position=projectionMatrix*mv;
  float angle=style.z;
  if(style.w==1.){
   // Perspective derivative of each fragment's flight in this camera.
   vec3 v=mat3(modelViewMatrix)*velocity;
   vec2 projected=v.xy+mv.xy*v.z/max(.5,-mv.z);
   angle=atan(projected.y,projected.x+.00001);
  }
  ink=vec4(col,style.y*smoothstep(.35,2.8,-mv.z));shape=vec4(angle,style.w,cos(angle),sin(angle));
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
   float streak=length(q*vec2(1.,11.));
   opacity*=(1.-smoothstep(.27,.99,streak))*(.7+.3*q.x)+.17*exp(-7.*r*r);
   color+=vec3(.36,.33,.19)*(1.-min(1.,streak));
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
function puff(x,y,z,vx,vy,vz,life,size,grow,rgb,alpha,type=0,fadeIn=type===0){
 if(!freeParts.length)return;
 const budget=smokeBudget[Graphics.level()];
 if((!type||type===5)&&parts.length>=budget||type>=6&&parts.length>=budget+96)return;
 const p=freeParts.pop();
 p.x=x;p.y=y;p.z=z;p.vx=vx;p.vy=vy;p.vz=vz;p.l=p.m=life;p.s=size;p.g=grow;
 p.c=rgb;p.a=alpha;p.type=type;p.fadeIn=fadeIn;p.spin=Math.random()*6.28;p.twist=Math.random()*2.6-1.3;
 parts.push(p);
}
function fxDistance(c){
 if(c.isP)return 0;
 const focus=onlineSpectating?getSpectateTarget():pl;
 return Math.min(Math.hypot(c.x-focus.x,c.z-focus.z),pl2?Math.hypot(c.x-pl2.x,c.z-pl2.z):Infinity);
}
const smokeGrey=[.87,.9,.94],dustTan=[.72,.59,.41],ember=[1,.67,.14],chip=[.26,.24,.21];
function impact(c,x,z,nx,nz,speed,slide=0){
 if(!c.m&&!c.kind||(c.m?fxDistance(c):Math.hypot(c.x-pl.x,c.z-pl.z))>95)return;
 const q=Graphics.level(),y=carY(c)+.32;
 if(slide>6&&speed>.025&&clock>=(c.scrapeTime||0)){
  c.scrapeTime=clock+.043;
  const along=c.vx*nz-c.vz*nx;
  for(let i=0;i<1+q;i++){
   const k=along*(.12+Math.random()*.41),out=Math.random()*1.7;
   puff(x,y,z,nz*k+nx*out,.3+Math.random()*2.3,-nx*k+nz*out,
    .12+Math.random()*.22,.15+Math.min(.48,slide*.011),0,ember,.94,1);
  }
 }
 if(speed<3||clock<(c.contactTime||0)&&speed<(c.lastImpact||0)*1.65)return;
 c.contactTime=clock+.16;c.lastImpact=speed;
 const force=Math.min(1,speed/32),count=Math.ceil((8+9*q)*force);
 for(let i=0;i<count;i++){
  const lateral=(Math.random()-.5)*21,k=Math.random()*Math.min(13,speed*.42);
  puff(x,y,z,c.vx*.22+nx*k+nz*lateral,1+Math.random()*6,c.vz*.22+nz*k-nx*lateral,
   .15+Math.random()*.26,.17+force*(.29+.42*Math.random()),0,i%5?ember:chip,1,1);
 }
 if(typeof world!=='undefined'&&world&&c.isP)return;
 if(speed>10)puff(x,y,z,c.vx*.17,1.3,c.vz*.17,.47+.06*q,.48,2.88,c.surf==='road'?smokeGrey:dustTan,force*.54);
 if(speed>31)for(let i=0;i<5;i++)
  puff(x,y,z,nx*1.45,1+i*.9,nz*1.45,.11+i*.019,.5,1.6,i<2?yellow:flame,.91,2);
}
function exhaustPulse(c,dt){
 if(c.spec.electric){c.flow=c.heat=c.plume=c.burst=c.boost=0;return}
 const load=c.load||0,rev=clamp((c.rpm||0)/c.spec.limit,0,1);
 const shift=c.gear>c.lastGear&&c.gear>=3&&c.vf>20&&Math.max(load,c.lastLoad)>.38;
 // Keep the lift detector armed through a progressive trigger release.
 if(load>.65&&rev>.63)c.liftArmed=.17;
 else c.liftArmed=Math.max(0,(c.liftArmed||0)-dt);
 const lift=c.gear>=3&&c.liftArmed>0&&load<.35&&rev>.58;
 if(lift||shift)c.liftArmed=0;
 c.lastGear=c.gear;c.lastLoad=load;
 c.boost=Math.max(0,(c.boost||0)-dt);
 c.cool=Math.max(0,(c.cool||0)-dt);
 c.burst=Math.max(0,(c.burst||0)-dt);
 if(!c.done&&(shift||lift&&!c.cool)){
  c.fireId=(c.fireId||0)+1;
  c.fireLift=!shift;
  c.firePower=clamp(.48+rev*.52,.55,1);
  c.burst=(shift?.099:.071)*(c.spec.turbo?1.13:1);
  c.cool=c.spec.openWheel?.55:.42;
 }
 // Separate slow gas flow from the fast attack and cooling of unburnt fuel.
 const flow=.11+rev*(.24+.65*load);
 c.flow=lerp(c.flow||.11,flow,damp(7,dt));
 const scale=c.spec.openWheel?.88:c.spec.turbo?1:.94;
 // Smooth the plume separately so shifts change length without popping.
 const stage=clamp(c.gear-3,0,4);
 c.plume=lerp(c.plume||0,stage,damp(8,dt));
 // The continuous jet follows the accelerator, including the RPM dip on
 // upshifts. The transient only adds a small shoulder to an already lit jet.
 const drive=c.vf>=0?Math.sqrt(clamp(load,0,1)):0;
 const base=drive*(.34+.23*rev+.052*clamp(c.gear-1,0,6));
 const pulse=Math.sin(clamp(c.burst*11,0,1)*Math.PI*.5)*(c.firePower||1);
 const firing=base+pulse*(c.fireLift?.77:.075);
 const heat=c.done?0:scale*Math.min(1,Math.max(clamp(c.boost*4,0,1),firing));
 const response=c.boost>0?28:heat>(c.heat||0)?19:11;
 c.heat=lerp(c.heat||0,heat,damp(response,dt));
 c.phase=((c.phase||0)+dt*(4.2+rev*6.8))%(Math.PI*2);
}
let particleCount=0;
function putPoint(x,y,z,size,color,alpha,angle,type){
 if(particleCount>=fxCapacity)return;
 const a=pGeo.attributes,i=particleCount++;
 a.position.setXYZ(i,x,y,z);a.col.setXYZ(i,color[0],color[1],color[2]);
 a.style.setXYZW(i,size,alpha,angle,type);
}
const pipeTip=new V3(),hot=[1,.61,.09],blueCore=[.04,.32,1],flame=[1,.19,.01],tipRed=[1,.046,.009],yellow=[1,.88,.26];
function attachedEffects(c,q,dt){
 const m=c.m;
 if(!m.group.visible||!m.outlets.length)return;
 const distance=fxDistance(c);
 if(distance>80)return;
 const root=m.shell||m.body,heat=c.heat||0,flow=c.flow||.11,phase=c.phase||0;
 const stage=c.plume||0,smoke=c.gear===2?1:c.gear===1?.38:.22;
 const vapor=distance<35||heat>.14;
 if(vapor)c.vapour=(c.vapour||0)+dt*(5+flow*(10+smoke*22))*(distance>12?.32:1);
 const emit=vapor&&c.vapour>=1;
 if(emit)c.vapour%=1;
 if(heat<.012&&!emit)return;
 root.updateWorldMatrix(true,false);
 const strength=heat*clamp((80-distance)/25,0,1);
 const length=(.16+(1.19+stage*.158)*strength)*(1+.028*Math.sin(phase)+.017*Math.sin(phase*2));
 const spread=.18+stage*.03;
 // Stable sample spacing keeps the tip from jumping between particle counts.
 const count=c.isP?14+q*2:distance<18?10:distance<30?7:4;
 for(const [x,y,z,radius] of m.outlets){
  if(emit){
   pipeTip.set(x,y,z).applyMatrix4(root.matrixWorld);
   const jet=1+flow*3;
   puff(pipeTip.x,pipeTip.y,pipeTip.z,c.vx*.55-Math.cos(c.a)*jet,.42+flow*.6,c.vz*.55-Math.sin(c.a)*jet,
    .37+flow*.18,radius*(1.9+smoke),.54+flow*(.48+smoke*.43),smokeGrey,(.032+flow*(.057+smoke*.14))*(weather.wet?1.35:1),0,false);
  }
  if(strength<.012)continue;
  for(let k=0;k<count;k++){
   const t=k/count,a=phase-t*6.4+z*17+y*3,wave=t*t*(.071+.025*stage)*strength;
   const rise=wave*(.75+.58*Math.sin(a)+.24*Math.sin(3*a));
   const side=wave*(.58*Math.cos(a*2)+.24*Math.sin(phase*3-t*10));
   pipeTip.set(x-t*length,y+rise,z+side).applyMatrix4(root.matrixWorld);
   const size=(radius*2.4+spread*strength)*(1.05+.14*Math.sin(t*5.9)-.48*t+.06*t*Math.sin(a*2));
   const alpha=(1-t*t)*Math.min(1,strength*3.2)*(.98+.02*Math.sin(a*2));
   const color=t<(c.spec.turbo?.26:.14)?blueCore:t<.39?yellow:t<.59?hot:t<.82?flame:tipRed;
   putPoint(pipeTip.x,pipeTip.y,pipeTip.z,size,color,alpha,a,2);
   if(k===1||k===count>>1)putPoint(pipeTip.x,pipeTip.y,pipeTip.z,size*2.35,color,strength*.36,0,3);
   if(stage>0&&distance<22&&k%2&&t>.32){
    pipeTip.set(x-t*length*.97,y+rise*.62+.042*Math.sin(a*3),z-side*.85).applyMatrix4(root.matrixWorld);
    putPoint(pipeTip.x,pipeTip.y,pipeTip.z,size*.55,t<.61?yellow:flame,alpha*stage*.19,-a,2);
   }
  }
 }
}
const charred=[.14,.145,.155],smoulder=[.43,.44,.46];
function worldParticles(q){
 const sim=world.sim,t=sim.time;
 function smoke(c){
  if(!c.kind||c.isP||c.damage<.4&&!c.fire||!c.spec||Math.abs(c.x-pl.x)+Math.abs(c.z-pl.z)>230)return;
  const f=Math.cos(c.a),g=Math.sin(c.a),offset=(c.kind?.31:-.32)*c.spec.length;
  const x=c.x+f*offset,z=c.z+g*offset,y=c.groundY+c.spec.height*.65;
  for(let k=0;k<8+3*q;k++){
   const p=(t*.67+k*.382)%1,size=.57+2.56*p;
   putPoint(x+Math.cos(k*32)*.24+(pl.crosswind||0)*p*.16,y+3.6*p,z+Math.sin(k)*.27,
    size,c.fire?charred:smoulder,(1-p)*(c.fire?.94:.49),t+k,0);
   if(!c.fire)continue;
   const age=(k*.72+t*2.4)%1,side=.44*Math.sin(k*2.39),height=1+c.fire*2.56;
   putPoint(x-g*side,y+height*age,z+f*side,(1.17-age)*1.65,
    age<.26?yellow:age<.76?flame:tipRed,1-age*.63,t*6+k,2);
   putPoint(x-g*side,y+.32,z+f*side,1.95,flame,.47,k,3)
  }
 }
 for(const c of sim.actors)if(c.damage>=.4||c.fire)smoke(c);
 if(world.district[pl.idx]===9){
  for(let j=0;j<64+q*24;j++){
   const d=(j*7.43)%40,wind=pl.crosswind||0;
   putPoint(pl.x+d*Math.cos(pl.a)+Math.sin(j+t*.7)*8,pl.groundY+9-(j*1.37+t*1.8)%9,
    pl.z+d*Math.sin(pl.a)+Math.cos(j)*10+Math.sin(t)*wind*.29,.087,[1,.59,.75],.92,j+t,0)
  }
 }
 for(const o of sim.hazards){
  if(Math.abs(o.x-pl.x)+Math.abs(o.z-pl.z)>230)continue;
  for(let j=0;j<6;j++)putPoint(o.x+Math.sin(j)*4,o.groundY+j*.8,o.z+Math.cos(j)*4,6+j,smokeGrey,.63,j+t,0)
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
  if(p.type===1){
   pGeo.attributes.velocity.setXYZ(particleCount,p.vx,p.vy,p.vz);
  }else p.spin+=p.twist*dt;
  if(p.type===1||p.type>=5)p.vy-=15*dt;
  else if(q>0){p.x+=Math.sin(p.spin)*dt*.64;p.z+=Math.cos(p.spin)*dt*.64}
  putPoint(p.x,p.y,p.z,p.s,p.c,p.a*Math.min(1,p.l/p.m*1.6)*(p.fadeIn?Math.min(1,(p.m-p.l)*18):1),p.spin,p.type);
 }
 if(typeof world!=="undefined"&&world?.sim)worldParticles(q);
 // Reserve both local cars' outlets before the rest of a full wet grid.
 for(const c of cars)if(c.isP)attachedEffects(c,q,dt);
 for(const c of cars)if(!c.isP)attachedEffects(c,q,dt);
 for(const c of onlineRemoteCars)attachedEffects(c,q,dt);
 pGeo.setDrawRange(0,particleCount);
 if(particleCount)for(const a of Object.values(pGeo.attributes)){a.updateRange.count=particleCount*a.itemSize;a.needsUpdate=true}
}
