// Numerical World rules. No scene, browser state or rendering clock here.
const WorldSim=(()=>{
 'use strict';
 const dt=1/120,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t;
 const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
 const surfaces={road:[1,1,1],grass:[.74,.78,.69],dirt:[.82,.84,.83],sand:[.59,.64,.58],snow:[.58,.61,.64],gravel:[.68,.73,.71]};
 const zones=[{start:180900,centre:181300},{start:184500,centre:184960},{start:192000,centre:192400}];
 const gates=Array.from({length:99},(_,j)=>2000*(j+1));
 const isDriver=c=>!c.kind;
 const civilian=c=>!!c.kind&&!c.isP&&!c.static&&c.kind!=='slab'&&c.kind!=='boulder';
 const inactive=c=>c.done||c.recovering>0;
 const active=c=>!inactive(c)&&!c.wreck;
 function velocity(c){
  const f=Math.cos(c.a),g=Math.sin(c.a);
  c.vf=c.vx*f+c.vz*g;c.vl=c.vz*f-c.vx*g;c.spd=Math.hypot(c.vx,c.vz)
 }
 // Both signals have an all-red clearance period between movements.
 function signal(t,side=false){
  const p=t%30;
  return side?(p<19||p>=29?'red':p<26?'green':'amber'):(p<15?'green':p<18?'amber':'red')
 }
 function damage(c,delta,nx,nz,x,z){
  if(delta<2||!civilian(c))return;
  const f=Math.cos(c.a),g=Math.sin(c.a),front=nx*f+nz*g;
  const q=clamp((delta-1)/36,.04,1),dents=c.dents??=[];
  if(dents.length>=16)dents.shift();
  dents.push({x:clamp((x-c.x)*f+(z-c.z)*g,-c.spec.length/2,c.spec.length/2),
   z:clamp((z-c.z)*f-(x-c.x)*g,-c.spec.width/2,c.spec.width/2),depth:q*.63,
   nx:front,nz:nz*f-nx*g});
  c.damage=Math.min(1,(c.damage||0)+q*q*(.65+.35*Math.abs(front)));
  if(delta>=26||c.damage>.72)c.fire=Math.max(c.fire||0,clamp(delta/47,.38,1));
  if(c.damage>=1)c.wreck=true
 }
 function burn(c){
  if(!civilian(c))return;
  if(c.fire>0)c.fire=Math.min(1,c.fire+dt*.12);
  if(c.fire>=1)c.wreck=true;
  if(c.wreck){
   c.wreckTime=(c.wreckTime||0)+dt;
   if(c.wreckTime>12)c.recovering=.32
  }
 }
 // Continuous separating axes for upright, oriented bodies including the
 // vertical interval. Solve the contact impulse at the first touching face.
 function collide(a,b,feedback){
  const dx=b.x-a.x,dz=b.z-a.z;
  if(Math.abs(dx)>18||Math.abs(dz)>18)return false;
  const A=a.spec,B=b.spec,dy=b.groundY+B.height*.5-a.groundY-A.height*.5;
  const ax=Math.cos(a.a),az=Math.sin(a.a),bx=Math.cos(b.a),bz=Math.sin(b.a);
  const vx=b.vx-a.vx,vz=b.vz-a.vz,vy=(b.vy||0)-(a.vy||0);
  const dot=Math.abs(ax*bx+az*bz),cross=Math.abs(ax*bz-az*bx);
  let enter=-Infinity,exit=dt,depth=Infinity,nx=0,nz=0,ny=0,tx,tz,ty;
  function axis(x,z,y,r){
   const v=vx*x+vz*z+vy*y,p=dx*x+dz*z+dy*y,h=r-Math.abs(p);
   if(h<0&&Math.abs(v*dt)<-h)return false;
   if(h<depth){depth=h;const s=p<0?-1:1;nx=x*s;nz=z*s;ny=y*s}
   if(Math.abs(v)>1e-8){
    const t1=dt+(-r-p)/v,t2=dt+(r-p)/v,start=Math.min(t1,t2);
    if(start>enter){enter=start;const s=v>0?-1:1;tx=x*s;tz=z*s;ty=y*s}
    exit=Math.min(exit,Math.max(t1,t2))
   }
   return enter<=exit&&exit>=0
  }
  if(!axis(0,0,1,(A.height+B.height)*.5)||
   !axis(ax,az,0,(A.length+B.length*dot+B.width*cross)*.5)||
   !axis(-az,ax,0,(A.width+B.width*dot+B.length*cross)*.5)||
   !axis(bx,bz,0,(B.length+A.length*dot+A.width*cross)*.5)||
   !axis(-bz,bx,0,(B.width+A.width*dot+A.length*cross)*.5))return false;
  if(enter>=0){nx=tx;nz=tz;ny=ty}
  const im=a.static?0:1/A.mass,jm=b.static?0:1/B.mass;
  if(!im&&!jm)return false;
  const gap=Math.max(0,depth-.002)*.86/(im+jm);
  if(!a.isP){a.x-=gap*nx*im;a.z-=gap*nz*im}
  if(!b.isP){b.x+=gap*nx*jm;b.z+=gap*nz*jm}
  const speed=-(vx*nx+vz*nz+vy*ny);
  if(speed<=0)return true;
  const tangent=-nz*dx+nx*dz;
  const ra=clamp(tangent*.5,-A.length*.44,A.length*.44),rb=clamp(-tangent*.5,-B.length*.44,B.length*.44);
  const ia=im?1/(A.inertia||A.mass*(A.length**2+A.width**2)/12):0;
  const ib=jm?1/(B.inertia||B.mass*(B.length**2+B.width**2)/12):0;
  const impulse=1.14*speed/(im+jm+ra*ra*ia+rb*rb*ib);
  const friction=clamp((vz*nx-vx*nz)/(im+jm),-impulse*.34,impulse*.34);
  const jx=nx*impulse+nz*friction,jz=nz*impulse-nx*friction;
  const reach=.5*(A.length*Math.abs(nx*ax+nz*az)+A.width*Math.abs(nx*az-nz*ax));
  const x=a.x+nx*reach-nz*ra,z=a.z+nz*reach+nx*ra;
  function apply(c,sign,m,inertia,r){
   if(!m)return;
   if(c.isP){
    const other=c===a?b:a;
    if(other.kind==='slab'||other.kind==='boulder'){
     c.vx+=sign*jx*m*.38;c.vz+=sign*jz*m*.38;velocity(c)
    }
    return
   }
   if(!civilian(c)){
    // Race cars exchange a bounded nudge without disabling their controls.
    const dv=Math.min(4,impulse*m);
    c.vx+=sign*nx*dv;c.vz+=sign*nz*dv;velocity(c);return
   }
   c.vx+=sign*jx*m;c.vz+=sign*jz*m;const lateral=impulse*m;
   const launch=clamp(Math.max(0,lateral-19)*.22+sign*impulse*ny*m,0,14);
   if(launch>.6){if(c.airborne)c.vy+=launch;else c.kick=launch}
   c.spin=clamp((c.spin||0)-sign*r*impulse*inertia,-4,4);
   velocity(c);
   damage(c,impulse*m,-nx*sign,-nz*sign,x,z);
   if(speed>2)c.hitTime=Math.min(1.7,.08+lateral*.027)
  }
  apply(a,-1,im,ia,ra);apply(b,1,jm,ib,rb);
  if(speed>1.7)feedback?.(a,b,x,z,nx,nz,speed);
  return true
 }
 // Art-directed time zones keep sunrise at both ends of the drive.
 // A slow clock moves the light within a zone without cycling while parked.
 const day=[[0,6.07],[2450,6.45],[7000,8.3],[8000,9.55],[21000,11.1],[28700,12.4],
  [46000,14],[62000,15.2],[74000,16.05],[90000,16.85],[102000,17.32],[116000,17.84],
  [128000,18.21],[138000,19.27],[159000,21.75],[173000,23.8],[183000,26.6],
  [186000,28.24],[190000,29.65],[200000,30.45]];
 function climate(W,m,t,h={},branch=false,sunStation=m){
  const {band,smooth}=W;
  let j=1;while(j<day.length-1&&sunStation>day[j][0])j++;
  const a=day[j-1],b=day[j];
  h.journeyHour=mix(a[1],b[1],clamp((sunStation-a[0])/(b[0]-a[0]),0,1));
  // Daylight follows forward distance. A bounded elapsed component keeps
  // the clock moving while stopped and cannot reverse the route gradient.
  h.journeyHour+=Math.min(1,Math.max(0,t)/18000)*clamp(Math.min(sunStation,W.LENGTH-sunStation)/19000,0,1);
  h.hour=h.journeyHour%24;
  h.roof=!branch&&W.tunnels.some(([a,b])=>m>=a&&m<b)||branch==='alpine'&&m>183840&&m<185360;
  const exposure=h.roof?0:1,front=.73+.27*Math.sin(t*.013+m*.0012+Math.sin(t*.005)*2);
  h.rain=exposure*front*Math.max(band(m,21700,23400,700)*.76,band(m,106400,111600,1100),band(m,167500,169900,870));
  h.snow=exposure*front*Math.max(band(m,180700,182100,690),band(m,183840,185160,700));
  h.cover=exposure*smooth(179200,184200,m)*(.38+.45*h.snow);
  h.mist=band(m,186820,187860,460);
  h.fog=exposure*Math.max(.59*h.mist,band(m,20000,21600,540)*front*.37,h.rain*.32);
  const gust=.56*Math.sin(.21*t+.0008*m)+.34*Math.sin(.48*t-m*.002)+.1*Math.sin(t*.85+.003*m);
  const strength=2+9*smooth(12800,23200,m)+11*band(m,30000,62400,1300)+
   13*smooth(162900,185000,m)+16*band(m,4040,6940,420);
  const centre=29120+1840*Math.round((m-29120)/1840);
  h.vortex=band(m,28000,46000,450)*(1-smooth(40,370,Math.abs(m-centre)));
  h.wind=h.roof?0:strength*(1-.93*Math.max(band(m,7900,14900,500),band(m,128200,137800,500)))*(.18+.82*gust)+h.vortex*(13*Math.tanh((centre-m)/52)+5*Math.sin(t*3));
  return h
 }
 function create(w,W,D,racers,state={},hooks={}){
  const {P,Y,T,arc,width,NR,branch,terrain,at,next,bounds,station}=w;
  const traffic=[],actors=[],near=[],hazards=[],buckets=new Map();
  const events=state.events??={},tickState=state;
  let tick=state.tick||0,t=tick*dt;
  function init(c,id){
   c.actor=id;c.groundY??=Y[c.idx];c.metres??=arc[c.idx];c.travel??=1;
   c.gates??=0;c.vy??=0;if(civilian(c)){c.damage??=0;c.fire??=0}
   c.localGrip??={};
   return c
  }
  for(const c of racers)init(c,c.slot);
  function lane(i,dir,id){
   if(bounds(i)?.type==='oneway')return id%2?-1.9:1.9;
   const half=width[i];
   return dir*((!branch[i]&&W.divided(arc[i]))?(id%2?.29:.73)*half:half*.5)
  }
  function raceLane(i,c,dir){
   if(c.kind)return lane(i,dir,c.actor);
   if(bounds(i)?.type==='oneway')return lane(i,dir,c.actor);
   // On a boulevard the two streams must be a whole lane apart. The
   // regular two-way road uses one lane in each direction.
   const half=width[i];
   if(!branch[i]&&W.divided(arc[i]))return dir*half*(c.raceSide??(c.slot%2?.28:.73));
   return dir*half*.51
  }
  function spawn(kind,id,i,dir,v,l=lane(i,dir,id)){
   const [x,z]=at(i,l),a=T[i]+(dir<0?Math.PI:0);
   return init({kind,id,idx:i,spec:D.street[kind],travel:dir,x,z,lat:l,a,groundY:Y[i]+w.bank[i]*l,
    vx:Math.cos(a)*v,vz:Math.sin(a)*v,vf:v,vl:0,spd:v,st:0,pw:1,onTrack:true,cruise:v,mode:'cruise'},id)
  }
  function populate(){
   let id=100;
   function fill(a,b,n){
    for(let j=0;j<n;j++){
     const i=Math.round(mix(a,b,(j+.43)/n)),dir=bounds(i)?.type==='oneway'?1:(n===2?j===0?1:-1:j%4<2?1:-1);
     const fleet=['coupe','suv','van','sedan','pickup','truck','coach','sedan','lorry','suv','sedan','pickup','coupe'];
     const kind=fleet[id%(arc[i]>165000||branch[i]?5:13)];
     const v=Math.min(w.limit(i)/3.6||39,arc[i]>165000?15+id%5:25+id%11);
     const o=spawn(kind,id++,i,dir,v);
     // Keep the sparse high passes sparse during long races. Recycle a
     // district's through traffic only when both ends are out of view.
     o.zoneStart=a;o.zoneEnd=b;
     traffic.push(o)
    }
   }
   for(const [a,b,n] of W.civilZones)fill(station(Math.max(135,a)),station(b-50),n);
   for(const b of w.branches)fill(b.first+12,b.last-12,b.type==='street'||b.type==='oneway'?9:b.type==='town'?7:b.type==='alpine'?2:4)
  }
  if(hooks.traffic!==false)populate();
  function surface(c){
   // The recovery countdown owns this body until it reaches a clear lane.
   // Running the fire timer here would re-arm the countdown on every tick.
   if(c.recovering>0)return;
   const h=climate(W,c.metres,t,c.localGrip,bounds(c.idx)?.type);
   c.handling=h;c.water=mix(c.water||0,h.rain*.49,h.rain?.045:.012);
   const wet=c.water/.49,mat=surfaces[c.surf]||surfaces.road;
   h.grip=(1-.24*wet-.35*h.cover)*mat[0];h.braking=(1-.2*wet-.32*h.cover)*mat[1];
   h.traction=(1-.15*wet-.29*h.cover)*mat[2];
   const wind=h.wind*clamp(1350/c.spec.mass,.45,1.5);
   c.crosswind=wind;
   c.a+=dt*wind*.006*clamp(c.spd/70,0,1)*(.34*Math.cos(c.a)-Math.sin(c.a));
   if(c.spin){c.a+=c.spin*dt;c.spin*=.963}
   if(c.hitTime>0)c.hitTime-=dt;
   if(c.fade>0)c.fade-=dt;
   if(c.suspension>0)c.suspension*=.931;
   c.prevX=c.x;c.prevZ=c.z;c.prevY=c.groundY;
   burn(c)
  }
  // Recover to the last connected deck, never to a road crossing below.
  // The short fade is advanced by the simulation, even during recovery.
  function recover(c){
   const idx=c.safeIdx??c.idx;c.idx=idx;
   const heading=w.recover(c,actors);
   if(heading==null){c.recovering=.22;return}
   const l=c.kind?lane(c.idx,c.travel,c.actor):0;
   [c.x,c.z]=at(c.idx,l);
   c.lat=l;c.a=heading;c.groundY=Y[c.idx]+w.bank[c.idx]*l;c.metres=arc[c.idx];
   c.vx=c.vz=c.vf=c.vl=c.spd=c.st=c.spin=c.vy=c.lift=c.airTime=c.waited=c.hitTime=0;
   c.airborne=false;c.grounded=false;c.onTrack=true;c.surf='road';c.planIndex=-1;c.roadStation=c.metres;
   c.turn=null;c.passUntil=c.escapeUntil=c.scanAt=0;c.crossed=false;
   c.recoveries=(c.recoveries||0)+1;c.recovering=0;c.fade=.42;
   if(c.wreck){c.wreck=false;c.damage=.28;c.fire=c.wreckTime=0;c.dents=[]}
   hooks.recover?.(c)
  }
  const broken=state.broken??={};
  // Resolve horizontal oriented boxes only where the height intervals meet.
  // At 120 Hz the fastest World step is shorter than half a car's width.
  function property(c){
   const grid=terrain.obstacles(c.x,c.z);
   if(!grid)return;
   const u=Math.cos(c.a),v=Math.sin(c.a),l=c.spec.length*.5,b=c.spec.width*.5;
   for(const p of grid){
    if(broken[p.id]||(p.type==='sign'&&broken['gantry'+p.i])||
       c.groundY>=p.top||c.groundY+c.spec.height<=p.y-.5)continue;
    const dx=c.x-p.x,dz=c.z-p.z;
    if(Math.abs(dx)>p.l+p.b+l+b||Math.abs(dz)>p.l+p.b+l+b)continue;
    const dot=Math.abs(u*p.cos+v*p.sin),cross=Math.abs(u*p.sin-v*p.cos);
    let depth=Infinity,nx=0,nz=0;
    function axis(x,z,r){
     const d=x*dx+z*dz,overlap=r-Math.abs(d);
     if(overlap<=0)return false;
     if(overlap<depth){
      depth=overlap;nx=d<0?-x:x;nz=d<0?-z:z
     }
     return true
    }
    if(!axis(p.cos,p.sin,p.l+l*dot+b*cross)||!axis(-p.sin,p.cos,p.b+l*cross+b*dot)||
       !axis(u,v,l+p.l*dot+p.b*cross)||!axis(-v,u,b+p.l*cross+p.b*dot))continue;
    const closing=Math.max(0,-nx*c.vx-nz*c.vz);
    const reach=l*Math.abs(nx*u+nz*v)+b*Math.abs(nz*u-nx*v);
    const x=c.x-nx*(reach-depth),z=c.z-nz*(reach-depth);
    if(p.breakable){
     broken[p.id]={time:t,x:c.vx,z:c.vz};
     if(p.type==='sign')broken['gantry'+p.i]=true;
     hooks.breakProp?.(c,p,x,z);continue
    }
    c.x+=nx*(depth+.003);c.z+=nz*(depth+.003);
    if(closing>0){
     const push=closing+Math.min(11,.31*closing);
     c.vx+=nx*push;c.vz+=nz*push;velocity(c);
     if(closing>1){
      damage(c,closing,-nx,-nz,x,z);
      hooks.rail?.(c,x,z,-nx,-nz,closing)
     }
    }
   }
  }
  function track(c){
   if(c.done)return;
   if(c.recovering>0){
    c.recovering-=dt;
    if(c.recovering<=0)recover(c);
    return
   }
   if(!c.onTrack||Math.abs(c.lat)>width[c.idx]-1.5||c.spec.length>7||c.airborne)property(c);
   const i=w.route(c),n=NR[i],dx=c.x-P[i][0],dz=c.z-P[i][1],along=dx*n[1]-dz*n[0];
   const j=next(i,along>0?1:-1);
   const horizontal=Math.hypot(P[j][0]-P[i][0],P[j][1]-P[i][1]);
   const f=clamp(Math.abs(along)/(horizontal||4),0,1);
   let lat=dx*n[0]+dz*n[1];
   const m=mix(arc[i],arc[j],f),prev=c.metres,half=mix(width[i],width[j],f);
   const side=Math.sign(lat),edge=half-c.spec.width*.5+.19;
   const road=mix(Y[i],Y[j],f),bank=mix(w.bank[i],w.bank[j],f);
   // Exposed edges have a physical W-beam. Preserve tangential momentum.
   if(Math.abs(lat)>edge&&Math.abs(lat)<half+1.8&&terrain.rail(i,side)&&terrain.rail(j,side)&&
     (!c.airborne||c.groundY<road+lat*bank+.92)){
    const excess=lat-side*edge,normal=(n[0]*c.vx+n[1]*c.vz)*side;
    c.x-=n[0]*excess;c.z-=n[1]*excess;lat=side*edge;
    if(normal>0){
     const rebound=normal+Math.min(6,normal*.24);
     c.vx-=n[0]*side*rebound;c.vz-=n[1]*side*rebound;
     c.a+=angle(Math.atan2(c.vz,c.vx)-c.a)*Math.min(.72,normal*.065);
     velocity(c);
     if(normal>.15&&!(c.railTime>t)){
      hooks.rail?.(c,c.x+n[0]*side,c.z+n[1]*side,n[0]*side,n[1]*side,normal);c.railTime=t+.085
     }
    }
   }
   c.lat=lat;c.idx=i;
   const off=Math.abs(lat)-half,base=road+lat*bank;
   let support=off<=0?base:terrain.support(c.x,c.z,i,lat,base,off);
   // A steep rock face is a wall. Do not glue a grounded car to a near
   // vertical surface. A small rise, bank or airborne landing is still legal.
   if(off>0&&!c.airborne&&support>c.prevY+.04&&Number.isFinite(c.prevX)){
    const dx=c.x-c.prevX,dz=c.z-c.prevZ;
    if(Math.hypot(dx,dz)>0&&support-c.prevY>Math.hypot(dx,dz)*.96){
     const gx=terrain.ground(c.x+.4,c.z)-terrain.ground(c.x-.4,c.z);
     const gz=terrain.ground(c.x,c.z+.4)-terrain.ground(c.x,c.z-.4),mag=Math.hypot(gx,gz);
     if(mag>.77){
      const nx=gx/mag,nz=gz/mag,v=c.vx*nx+c.vz*nz;
      if(v>0){
       c.x=c.prevX;c.z=c.prevZ;support=c.prevY;
       c.vx-=nx*v*1.28;c.vz-=nz*v*1.28;velocity(c);
       if(v>1)hooks.rail?.(c,c.x,c.z,nx,nz,v)
      }
     }
    }
   }
   c.onTrack=off<=0;c.onCurb=false;c.surf=c.onTrack?'road':terrain.material(i);
   const grade=mix(w.slope[i],w.slope[j],f);
   const rise=grade*(c.vx*n[1]-c.vz*n[0])+bank*(c.vx*n[0]+c.vz*n[1]);
   const crest=c.grounded&&c.onTrack&&c.spd>28&&c.vy-rise>9.81*dt+.008&&Math.abs(m-prev)<2;
   if((crest||c.kick>0)&&!c.airborne){
    c.airborne=true;c.airTime=0;c.jumpStart=t;c.airDistance=0;
    c.airPitch=Math.atan2(c.vy,Math.max(1,c.spd));c.airRoll=Math.atan(bank);
    c.rollSpeed=clamp((c.spin||0)*.26+(c.st||0)*.09,-.8,.8);
    c.pitchSpeed=clamp(-9.81/Math.max(c.spd,26)+(c.kick||0)*.032,-.34,.4);
    c.vy+=c.kick||0;c.kick=0
   }
   if(c.airborne){
    c.groundY+=c.vy*dt-.5*9.81*dt*dt;c.vy-=9.81*dt;
    c.airPitch+=dt*c.pitchSpeed;c.airRoll+=dt*c.rollSpeed;
    c.airTime+=dt;c.airDistance+=dt*c.spd;
    if(c.groundY<=support&&c.vy<=rise||c.onTrack&&c.groundY<support-.05){
     const force=Math.max(0,rise-c.vy);
     if(c.airTime>.11){
      c.longestJump=Math.max(c.longestJump||0,c.airDistance);c.suspension=Math.min(.19,.026*force);
      hooks.land?.(c,force)
     }
     c.airborne=false;c.airTime=0
    }
   }
   if(!c.airborne){c.vy=rise;c.groundY=support}
   c.lift=Math.max(0,c.groundY-support);c.grounded=!c.airborne&&c.onTrack;
   const depth=terrain.water(i,c.x,c.z)-c.groundY;
   if(off>0&&!c.airborne&&depth>-.1){
    const drag=Math.exp(-dt*(.8+Math.min(4,Math.max(0,depth)*5)));
    c.vx*=drag;c.vz*=drag;velocity(c);
    if(!(c.splashAt>t)){hooks.splash?.(c,terrain.water(i,c.x,c.z));c.splashAt=t+.06}
   }
   if((terrain.outside(c.x,c.z,i,lat,c.groundY,off)&&(!c.airborne||c.groundY<road-18||c.groundY<terrain.water(i,c.x,c.z)-.65))||
     j===i&&Math.abs(along)>16||c.airTime>7){
    c.recovering=.32;c.crossed=false;return
   }
   if(c.onTrack){c.metres=m;if(c.grounded)c.safeIdx=i}
   if(isDriver(c)){
    if(c.vf>2&&Math.abs(Math.cos(c.a-T[i]))>.65)c.travel=Math.sign(Math.cos(c.a-T[i]));
    // An off-road excursion can straddle a survey gate. Follow the
    // continuous projection, while scoring the finish on pavement only.
    const prior=c.roadStation??prev;c.roadStation=m;
    if(!c.exploring){
     const gate=gates[c.gates];
     if(prior<gate&&m>=gate&&m-prior<130)c.gates++;
     if(c.onTrack&&(c.freeRoam||c.gates===gates.length)&&prev<w.LEN&&m>=w.LEN&&m-prev<18&&!branch[i]&&
      c.vx*Math.cos(T[w.FINISH])+c.vz*Math.sin(T[w.FINISH])>0)c.crossed=true
    }
   }
  }
  function contact(a,b,x,z,nx,nz,speed){
   hooks.hit?.(a,b,x,z,nx,nz,speed)
  }
  function avalanche(){
   hazards.length=0;
   for(const [id,zone] of zones.entries()){
    if(events[id]==null&&racers.some(c=>active(c)&&!c.exploring&&!branch[c.idx]&&c.metres>=zone.start&&c.metres<zone.centre+40)){
     events[id]=t;if(id===1)state.slide=t
    }
    if(events[id]==null)continue;
    const age=t-events[id];if(age<2||age>17)continue;
    for(let j=0;j<18;j++){
     const time=age-2-(j%6)*.29;
     if(time<0||time>10)continue;
     const i=station(zone.centre+Math.sin(j*5.17)*64),a=T[i];
     const l=37+8*Math.sin(j)-2.4*time*time;
     if(l< -75)continue;
     const p=at(i,l),size=j%3?1.7:3;
     const ground=terrain.ground(...p),y=Math.max(ground,Y[i]+w.bank[i]*l, Y[i]+52-4.905*time*time);
     const o={actor:5000+j+id*20,kind:j%3?'boulder':'slab',idx:i,x:p[0],z:p[1],groundY:y,a,
      spec:{length:size*1.5,width:size,height:size,mass:j%3?1700:3600},vx:-NR[i][0]*4.8*time,vz:-NR[i][1]*4.8*time,
      vy:y>Y[i]+.5?-9.81*time:0,spd:4.8*time,age:time};
     hazards.push(o)
    }
   }
  }
  function forecast(c,out){
   // Reversing, spinning out or being reset cannot rewind the sun.
   // Precipitation and crosswinds still depend on the actual road below.
   out.sunStation=Math.max(c.metres,tickState.skyM||0);
   climate(W,c.metres,t,out,bounds(c.idx)?.type,out.sunStation);out.slide=-1;out.powder=0;
   for(const [id,zone] of zones.entries()){
    if(events[id]==null||branch[c.idx]||Math.abs(c.metres-zone.centre)>900)continue;
    out.slide=t-events[id];
    out.powder=W.band(out.slide,4,7,2)*W.band(c.metres,zone.centre-420,zone.centre+200,290)*(out.roof?0:1)
   }
   return out
  }
  const cell=(x,z)=>Math.floor(x/72)*100000+Math.floor(z/72);
  function nearby(c,r,fn){
   const k=cell(c.x,c.z),n=Math.ceil(r/72);
   for(let a=-n;a<=n;a++)for(let b=-n;b<=n;b++){
    const bucket=buckets.get(k+a*100000+b);
    if(bucket)for(const o of bucket)if(o!==c&&!inactive(o)&&Math.abs(o.groundY-c.groundY)<(r>64?26:9)&&
     (o.x-c.x)**2+(o.z-c.z)**2<r*r)fn(o)
   }
  }
  function index(){
   for(const b of buckets.values())b.length=0;
   if(buckets.size>512)buckets.clear();
   for(const c of actors)if(!inactive(c)){
    const k=cell(c.x,c.z);
    if(!buckets.has(k))buckets.set(k,[]);
    buckets.get(k).push(c)
   }
  }
  function scan(c,dir){
   const i=c.idx,f=Math.cos(T[i])*dir,g=Math.sin(T[i])*dir;
   const civil=!!c.kind;
   let lead=null,distance=220,opposing=false,open=true,following=100;
   const dual=!civil&&!branch[i]&&W.divided(arc[i]);
   if(dual&&c.raceSide==null&&c.lat*dir>0){
    const r=c.lat*dir/width[i];
    if(r>.62||r<.35)c.raceSide=r>.62?.73:.28
   }
   const home=raceLane(i,c,dir)*dir;
   let left=Math.max(-width[i]+1.55,home-3.55);
   if(home<3&&!branch[i]&&W.divided(arc[i]))left=width[i]*.73;
   if(home>3&&!branch[i]&&W.divided(arc[i]))left=width[i]*.29;
   const longitudinal=(o,d)=>{
    if(branch[o.idx]!==branch[i]||Math.abs(o.idx-i)>48||Math.abs(d)<24)return d;
    return (w.distance[o.idx]-w.distance[i])*dir
   };
   // Look ahead in lane space, including around blind bends. Braking must
   // start before a faster vehicle changes lanes to pass a slow one.
   nearby(c,165,o=>{
    const dx=o.x-c.x,dz=o.z-c.z,shared=branch[i]===branch[o.idx]&&Math.abs(o.idx-i)<48;
    const d=longitudinal(o,f*dx+g*dz);
    if(d<-17||Math.abs(o.groundY-c.groundY)>Math.max(5,Math.abs(d)*.34))return;
    const l=shared?(o.lat??0)*dir:f*dz-g*dx+c.lat*dir;
    const ahead=shared?(o.vf??o.spd)*Math.cos(o.a-T[o.idx])*dir:o.vx*f+o.vz*g;
    const gap=d-(o.spec.length+c.spec.length)*.5,margin=(c.spec.width+o.spec.width)*.5+.46;
    if(ahead< -2&&d>0&&l<1)opposing=true;
    if(Math.abs(l-left)<margin&&d<Math.max(31,c.spd*.92)&&d>-13)open=false;
    if(gap< -2||d<.1)return;
    const current=Math.abs(l-c.lat*dir)<margin,blocking=Math.abs(l-home)<margin;
    if(blocking&&gap<distance){lead=o;distance=gap}
    if(!current&&!blocking)return;
    // Stay clear of oncoming vehicles by returning to the correct side.
    if(ahead< -1&&l<0&&home>0){opposing=true;return}
    const clearance=civil?5:3.25;
    const dv=Math.max(0,gap-clearance-c.spd*(civil?.65:.4));
    const stop=Math.max(0,ahead);
    const v=Math.sqrt(stop*stop+2*(civil?7:13)*dv);
    following=Math.min(following,gap<clearance&&stop<1?0:Math.min(v,stop+dv*.85))
   });
   const pass=lead&&(!civil||!W.city(arc[i]))&&(!civil||lead.wreck)&&open&&(!opposing||left>1.2)&&
    (lead.kind||lead.spd<c.spd-3||lead.spd<4)&&distance<Math.max(38,c.spd*1.85);
   if(!civil&&lead&&!pass&&!c.airborne&&lead.spd<c.spd+3&&distance<55&&!terrain.rail(i,dir)&&!w.junction[i]){
    // A broad, firm shoulder is preferable to a blind oncoming pass.
    const outer=width[i]+.45;
    // Check the whole return path before using the shoulder. A deck or
    // tunnel mouth can arrive well before a two-second pass is complete.
    const horizon=Math.ceil((c.spd*2.1+28)/4);
    let free=!W.city(arc[i]);
    for(let k=0;k<horizon&&free;k+=3){
     const j=next(i,k*dir);
     if(terrain.rail(j,dir)||w.junction[j]||width[j]<width[i]-.3||Math.abs(w.CURV[j])>.005)free=false
    }
    nearby(c,68,o=>{
     const d=(o.x-c.x)*f+(o.z-c.z)*g;
     if(d> -8&&Math.abs((o.lat||0)*dir-outer)<2.45)free=false
    });
    if(free&&outer-home>2.55&&Math.abs(w.CURV[i])<.006&&terrain.material(i)!=='snow'){
     c.escapeLane=outer*dir;c.escapeUntil=t+1.6
    }
   }
   if(dual){
    // Hold the new lane through the pass. Reverting on the first clear
    // scan brakes the whole pack beside the slower vehicle.
    c.passUntil=0;
    if(pass){
     c.raceSide=left/width[i];c.signal=left>home?1:-1;c.indicateUntil=t+1.15
    }
   }else if(pass){c.passUntil=t+1.15;c.signal=left>home?1:-1}
   if(opposing&&left<0)c.passUntil=0;
   c.avoid=c.passUntil>t||dual&&pass?left*dir:0;
   if(!c.avoid&&!(c.indicateUntil>t))c.signal=0;
   c.follow=c.avoid&&Math.abs(c.lat*dir-left)<.72&&open?100:following;
   // If the normal lane is blocked, find a slow path past the queue.
   // Only use a gap that clears both the nose and the other car's width.
   if(c.waited>(civil?2:.38)&&!c.stopping&&(!civil||lead?.wreck)){
    const offsets=[home,-1.8,width[i]-1.6,1.8,-width[i]+1.6];
    for(const offset of offsets){
     if(Math.abs(offset)>width[i]-1.2)continue;
     let free=true;
     nearby(c,28,o=>{
      const dx=o.x-c.x,dz=o.z-c.z,d=f*dx+g*dz;
      if(d<0||d>13&&o.spd<5)return;
      const l=f*dz-g*dx+c.lat*dir;
      if(Math.abs(offset-l)<(c.spec.width+o.spec.width)*.5+.33)free=false
     });
     if(free){c.escapeLane=offset*dir;c.escapeUntil=t+2.4;break}
    }
   }
   c.scanAt=t+(civil?.14:.082)
  }
  function choose(c,dir){
   const i=c.idx,b=bounds(i),e=w.edgeOf[i];
   const dest=dir>0?e.hi:e.lo,remaining=Math.abs(dest-i);
   if(b&&remaining<=28&&(dest===b.first||dest===b.last)){
    const out=dest===b.first?b.join:b.exit;
    return {dest,out,dir:dir}
   }
   if(remaining>28||!w.ends.has(dest))return;
   const out=w.ends.get(dest),side=bounds(out);
   if(!side||side===b||out!==side.first&&out!==side.last)return;
   if(side.type==='oneway'&&dir<0)return;
   const travel=out===side.first?1:-1;
   if(travel!==dir)return;
   const blocked=actors.some(o=>o.wreck&&Math.abs(o.idx-dest)<100&&o.idx>dest);
   const risk=(c.actor*17+side.id*31)%11;
   const adverse=(c.handling?.cover||0)+(c.handling?.rain||0);
   const delay=side.type==='town'?40:side.type==='alpine'?-15*adverse:8*adverse;
   const mainTime=(side.end-side.m)/Math.max(15,w.limit(i)/3.6||40);
   const viaTime=side.length/(side.type==='town'?13:37)+delay+5;
   const use=c.routeChoice===side.id||c.routeChoice==null&&(blocked||(
    risk<(viaTime<mainTime?4:2)&&(!c.kind||c.spec.length<6)));
   if(use)return {dest,out,dir:travel}
  }
  function drive(c){
   let dir=c.kind||c.exploring?c.travel:1;
   const i=c.idx,sp=c.spd,civil=!!c.kind;
   if(c.wreck||c.hitTime>0||c.recovering>0)return {st:0,th:0,br:c.wreck?.36:0,hold:true,hb:false};
   c.waited=sp<1.8?(c.waited||0)+dt:0;
   if(!(c.scanAt>t))scan(c,dir);
   if(c.planIndex!==i){
    c.planIndex=i;
    const turn=choose(c,dir);
    c.turn=turn||null;
    let square=88*88,spent=0;
    const skill=c.kind?1:clamp(c.skill||1,.76,1.08);
    for(let k=0;k<65&&spent<square;k++){
     const j=next(i,dir*k);
     const v=w.VL[j]*skill*(width[j]<4.8?.94:1);
     square=Math.min(square,v*v*(c.handling?.grip||1)+spent);
     spent+=4*(civil?13:40)*(c.handling?.braking||1)
    }
    c.limit=Math.sqrt(square)
   }
   let limit=Math.min(c.limit,c.follow),turn=c.turn;
   const legal=w.limit(i)/3.6;
   if(civil)limit=Math.min(limit,c.cruise,legal||39);
   if(!branch[i])for(let k=0;k<zones.length;k++){
    if(events[k]==null||t-events[k]>8.6)continue;
    const gap=(zones[k].centre-arc[i])*dir;
    if(gap>82&&gap<670)limit=Math.min(limit,Math.max(0,(gap-88)/(9.2-(t-events[k]))))
   }
   let look=clamp(6+sp*.31,6,34);
   let j=next(i,dir*Math.round(look/4)),l=c.avoid||raceLane(j,c,dir);
   if(!civil&&!turn&&c.follow<4&&c.spd<7&&!c.stopping){
    // Leave room to pull out from behind a stopped queue on a boulevard.
    const passing=c.avoid||((c.escapeUntil>t)&&c.escapeLane);
    if(passing&&Math.abs(passing-c.lat)>.65){
     j=next(i,dir);l=passing;
     if(c.avoid)limit=Math.max(3.6,limit)
    }
   }
   if(!c.kind&&!c.exploring&&arc[i]<310)l=mix((c.slot%2?-1:1)*Math.min(3.4,width[i]-1.3),l,W.smooth(60,310,arc[i]));
   if(c.escapeUntil>t&&!terrain.rail(j,Math.sign(c.escapeLane))){
    l=c.escapeLane;
    if(Math.abs(c.lat-l)<.85&&Math.abs(l)>width[i])limit=Math.min(c.limit,42);
    else limit=Math.max(limit,6)
   }
   if(turn){
    const d=Math.abs(turn.dest-i)*4;
    const speed=bounds(turn.out)?.type==='street'||bounds(i)?.type==='street'?7:24;
    limit=Math.min(limit,Math.sqrt(speed**2+Math.max(0,d-10)*(civil?12:35)));
    c.signal=Math.sign(Math.sin(T[turn.out]-T[i])*dir*turn.dir);
    if(d<look+2){
     j=next(turn.out,turn.dir*Math.max(1,Math.round((look+2-d)/4)));
     l=0
    }else if(d<32)l*=d/32
   }
   c.stopping=false;
   if(civil&&W.city(arc[i])){
    const side=bounds(i)?.type==='street';
    for(const crossing of W.crossings){
     const d=(crossing-c.metres)*dir-20-c.spec.length*.5;
     const phase=signal(t,side);
     if(d>-.7&&d<110&&(phase==='red'||phase==='amber'&&d>sp*sp/14+1)){
      c.stopping=true;limit=Math.min(limit,Math.sqrt(10*Math.max(0,d-1)));break
     }
    }
   }
   const x=P[j][0]+NR[j][0]*l,z=P[j][1]+NR[j][1]*l;
   const dx=x-c.x,dz=z-c.z,d=angle(Math.atan2(dz,dx)-c.a),dist=Math.max(2,Math.hypot(dx,dz));
   const yaw=Math.min(2.15,(34+sp*.2)/Math.max(sp,1)),slip=Math.atan2(c.vl,Math.max(10,c.vf));
   const st=clamp(2*Math.max(sp,8)*Math.sin(d-slip*.24)/dist/yaw*1.15,-1,1);
   const input=c.aiInput??={};
   if(c.waited>3&&!c.stopping&&c.escapeUntil>t)limit=Math.max(limit,5);
   input.st=Math.abs(d)>2?Math.sign(d):st;input.th=sp<limit?(civil?.39:c.throttle??1):0;
   input.br=sp>limit+.2?clamp((sp-limit)/6,0,1):0;input.hold=limit<.5;input.hb=false;
   if(civil)c.mode=c.wreck?'wreck':c.hitTime>0?'impact':limit<.5?'stop':c.avoid?'avoid':turn?'turn':c.follow<c.cruise?'follow':'cruise';
   return input
  }
  const occupied=new Set(),signalCells=new Set();
  // Pre-index approach lanes. Only run the full car-following controller
  // at a remote signal if it can be seen or reached by a racer. Outside
  // those cells the same 120 Hz lane model as the open road is enough.
  const approach=new Uint8Array(w.N);
  for(let i=0;i<w.N;i++)if(W.city(arc[i])&&W.crossings.some(m=>Math.abs(arc[i]-m)<136))approach[i]=1;
  let lastGrid=-1;
  function outOfView(i){
   for(const c of racers)if(!inactive(c)&&(c.x-P[i][0])**2+(c.z-P[i][1])**2<1250**2)return false;
   return true
  }
  function begin(phys){
   tickState.tick=++tick;t=tick*dt;
   avalanche();
   actors.length=near.length=0;
   for(const c of racers)if(!inactive(c)){
    actors.push(c);
   }
   // The extra cell on each side covers more than 200 m of lead time
   // even at maximum speed between broad-phase updates.
   if(lastGrid<0||tick-lastGrid>=12||actors.some(c=>!occupied.has(Math.floor(c.x/256)*100000+Math.floor(c.z/256)))){
    lastGrid=tick;occupied.clear();signalCells.clear();
    for(const c of actors){
     const k=Math.floor(c.x/256)*100000+Math.floor(c.z/256);
     for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)occupied.add(k+a*100000+b);
     if(W.city(c.metres)||c.metres>6600&&c.metres<16100||c.metres>126900&&c.metres<139100){
      for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++)signalCells.add(k+a*100000+b)
     }
    }
   }
   for(const o of traffic){
    if(o.zoneStart!=null&&!branch[o.idx]&&!branch[o.zoneStart]&&!o.wreck&&!o.recovering&&!o.airborne&&
      (o.travel>0&&o.idx>o.zoneEnd||o.travel<0&&o.idx<o.zoneStart)){
     const j=o.travel>0?o.zoneStart:o.zoneEnd;
     if(outOfView(o.idx)&&outOfView(j)){
      Object.assign(o,spawn(o.kind,o.id,j,o.travel,o.cruise),{offset:0,planIndex:-1,turn:null,scanAt:0,waited:0});
      continue
     }
    }
    const bucket=Math.floor(o.x/256)*100000+Math.floor(o.z/256);
    if(occupied.has(bucket)||o.hitTime>0||o.fire||o.wreck||o.turn||o.airborne||o.recovering>0||!o.onTrack||approach[o.idx]&&signalCells.has(bucket)){
     near.push(o);actors.push(o)
    }else{
     // Distant lane motion uses the same tick. Never overwrite crashed
     // bodies or a vehicle negotiating a junction.
     const i=o.idx,d=o.travel;
     let s=(o.offset??0)+o.cruise*dt;
     let j=next(i,d);
     if(i===j){
      const b=bounds(i);
      if(b){
       o.idx=i===b.first?b.join:b.exit;
       o.travel=d;
       o.planIndex=-1
      }else o.travel=-d;
      o.offset=0;continue
     }
     const span=Math.abs(w.distance[j]-w.distance[i]);
     if(s>=span){o.idx=j;s-=span}
     o.offset=s;
     const f=s/span,l=lane(i,d,o.id),end=next(o.idx,d);
     o.x=mix(P[o.idx][0],P[end][0],f)+NR[i][0]*l;
     o.z=mix(P[o.idx][1],P[end][1],f)+NR[i][1]*l;
     o.a=T[i]+(d<0?Math.PI:0);o.groundY=Y[i]+w.bank[i]*l;o.lat=l;
     o.metres=arc[o.idx];o.vx=NR[i][1]*d*o.cruise;o.vz=-NR[i][0]*d*o.cruise;o.spd=o.vf=o.cruise;o.vl=0
    }
   }
   actors.push(...hazards);
   index();
   for(const c of near){
    surface(c);
    if(c.waited>16&&!c.stopping&&!c.recovering)c.recovering=.32;
    const id=branch[c.idx],turn=c.turn;
    phys(c,dt,drive(c));track(c);
    if(branch[c.idx]!==id){
     c.travel=turn?.dir??(Math.cos(c.a-T[c.idx])>=0?1:-1);c.turn=null;c.planIndex=-1
    }
    if(c.idx<=1||c.idx>=w.END-1&&!branch[c.idx])c.travel=c.idx<=1?1:-1
   }
  }
  function finish(order){
   for(const c of actors){
    if(inactive(c))continue;
    nearby(c,18,o=>{if(o.actor>c.actor&&!inactive(c))collide(c,o,contact)})
   }
   for(const c of racers)if(!inactive(c)){
    if(!c.isP&&c.waited>8&&!c.lift&&!c.stopping)c.recovering=.32;
    if(c.crossed&&!c.recovering){c.done=true;c.finishT=t;c.crossed=false;order.push(c)}
   }
  }
  return {property,broken,track,surface,drive,begin,finish,forecast,traffic,hazards,actors,recover,spawn,events,
   get time(){return t},get tick(){return tick}}
 }
 return {create,collide,climate,damage,signal,burn,zones,gates,surfaces}
})();
if(typeof module!=='undefined')module.exports=WorldSim;
