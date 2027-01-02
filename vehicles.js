/* ================= CARS ================= */
// Faceted body section: list of [x, halfWidth, yBottom, yTop, topHalfWidth].
function loft(secs,mat){
 const pos=[],ring=s=>{const[x,w,y0,y1,tw=w*.6]=s,ym=y0+(y1-y0)*.6;return[[x,y0,-w*.8],[x,ym,-w],[x,y1,-tw],[x,y1,tw],[x,ym,w],[x,y0,w*.8]]};
 const R=secs.map(ring),tri=(a,b,c)=>pos.push(...a,...b,...c);
 for(let i=0;i<R.length-1;i++)for(let k=0;k<6;k++){const j=(k+1)%6;tri(R[i][k],R[i+1][k],R[i+1][j]);tri(R[i][k],R[i+1][j],R[i][j])}
 for(let k=1;k<5;k++){tri(R[0][0],R[0][k],R[0][k+1]);const e=R[R.length-1];tri(e[0],e[k+1],e[k])}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();
 const m=new THREE.Mesh(g,mat);m.castShadow=true;m.receiveShadow=true;return m}
const UP=new V3(0,1,0);
function strut(a,b,r,mat,parent){const A=new V3(...a),B=new V3(...b),d=B.clone().sub(A),m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,d.length(),9),mat);m.position.copy(A).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(UP,d.normalize());parent.add(m);return m}
const tyreMat=new THREE.MeshLambertMaterial({color:0x16171b}),visorMat=new THREE.MeshPhongMaterial({color:0x0a1420,shininess:140,specular:0x99bbee});

/* ======================================================================
   APEX GP  -  Formula, endurance and road cars
   Procedural Three.js (r128) models for Apex GP. Conventions:
     +X = forward, +Y = up, Z = across the car, origin on the ground.
     Axle positions and visible dimensions are independent of driving profiles.
   Needs these game globals (already defined in index.html):
     THREE, UP, box(), loft(), strut(), tyreMat, visorMat, scene
   Every builder returns:
     { group, body, wheels, pivots, setLivery, rain, helmet, visor, tcam }
   ====================================================================== */
const cockpitPreview=typeof location!=='undefined'&&new URLSearchParams(location.search).get('cockpit')==='B'?'B':'A';
const HC = (() => {

const PH = (c, o) => new THREE.MeshPhongMaterial(Object.assign({ color: c, shininess: 60, specular: 0x333333, flatShading: false, side: THREE.DoubleSide }, o || {}));
const BA = c => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide });
const discMat = PH(0x20232a, { shininess: 80 });
const helmMat = PH(0xf2f2f2, { shininess: 90 });
const metal = PH(0x565b62, { shininess: 79, specular: 0x555762 });

// Small repeating materials are shared by the showroom, race and online clones.
function texture(w,h,draw) {
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  draw(canvas.getContext('2d'),w,h);
  const map=new THREE.CanvasTexture(canvas);
  map.anisotropy=4;
  return map;
}
const weave=texture(64,64,g=>{
  g.fillStyle='#585962';g.fillRect(0,0,64,64);
  for(let j=-2;j<10;j++)for(let i=-2;i<10;i++){
    const on=(i+j)&2;
    g.fillStyle=on?'#aaaab1':'#81828a';
    g.fillRect(i*8,j*8,on?7:8,on?8:7);
    g.fillStyle=on?'#cdced0':'#9899a3';
    g.fillRect(i*8,j*8,on?2:8,on?8:2);
  }
});
weave.wrapS=weave.wrapT=THREE.RepeatWrapping;
const carbon=PH(0x161920,{map:weave,shininess:27,specular:0x050608});
const rubber=PH(0x121318,{shininess:19,specular:0x101015});
const graphite=PH(0x20222a,{shininess:71,specular:0x202430});
const ink=PH(0x050609,{shininess:16,specular:0x08090b});
const lamp=PH(0xe9f6ff,{emissive:0xd6edff,emissiveIntensity:.35});
const lensGlass=PH(0x080f1a,{emissive:0x9accff,emissiveIntensity:0,shininess:120});
function headlights(on){
  lamp.emissiveIntensity=on?1.3:.35;
  lensGlass.emissiveIntensity=on?.68:0;
}
const tail=BA(0xff1530), ruby=BA(0x810310);
const screen=PH(0x080f1a,{shininess:120,specular:0x526277});
const seq=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n,i));
function addMesh(parent,geo,mat,p=[0,0,0]){
  const mesh=new THREE.Mesh(geo,mat);
  mesh.position.set(...p);parent.add(mesh);return mesh;
}
function oval(parent,p,size,mat){
  const m=addMesh(parent,new THREE.SphereGeometry(1,size[0]<.062?9:16,size[0]<.062?6:10),mat,p);
  m.scale.set(...size);return m;
}
function tube(parent,points,r,mat,segments=points.length<5?points.length*2:points.length+2){
  const path=new THREE.CatmullRomCurve3(points.map(p=>new V3(...p)));
  return addMesh(parent,new THREE.TubeGeometry(path,Math.ceil(segments*1.18),r,r<.01?4:6,false),mat);
}
// Rows follow a panel boundary. Shared indices keep specular lines continuous.
function panel(parent,rows,mat,uv){
  const v=[],tex=[],ix=[],n=rows[0].length;
  rows.forEach((row,i)=>row.forEach((p,j)=>{
    v.push(...p);
    const k=i*n+j;
    if(i&&j)ix.push(k-n-1,k-1,k,k-n-1,k,k-n);
    if(uv)tex.push(...uv(i/(rows.length-1),j/(n-1)));
  }));
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
  geo.userData.columns=n;
  if(tex.length)geo.setAttribute('uv',new THREE.Float32BufferAttribute(tex,2));
  geo.setIndex(ix);geo.computeVertexNormals();
  return addMesh(parent,geo,mat);
}
function plate(parent,pts,mat){
  const centre=pts.reduce((v,p)=>v.add(new V3(...p)),new V3()).divideScalar(pts.length).toArray();
  return panel(parent,[...pts,pts[0]].map(p=>[p,centre]),mat);
}
function ring(parent,r,t,z,mat,n=36){
  return addMesh(parent,new THREE.TorusGeometry(r,t,t<.005?3:5,n),mat,[0,0,z]);
}
// Original vector artwork. One shared atlas, also used for the embossed nose
// insignia and rear badges. Coordinates use a 100-unit wide design space.
function crest(g,id,x,y,w){
  g.save();g.translate(x,y);g.scale(w/100,w/100);
  const silver='#e4ecec',gold='#f4bc39',black='#10131a';
  const path=(d,fill,stroke,width=1.5)=>{
    const p=new Path2D(d);
    if(fill){g.fillStyle=fill;g.fill(p)}
    if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke(p)}
  };
  const text=(label,y,size,color,width)=>{
    g.fillStyle=color;g.textAlign='center';g.font='bold '+size+'px Arial';
    g.fillText(label,0,y,width);
  };
  const horse='M-11 28 L-5 15 Q-19 9 -11 -2 Q-18 -2 -20 -16 Q-16 -7 -8 -8 L2 -13 L-1 -23 L-12 -20 L-15 -24 L-7 -31 L-8 -37 L-3 -33 L6 -36 L3 -32 Q15 -25 12 -12 L22 -21 L27 -14 L23 -13 L21 -17 L16 -6 L28 -9 L25 2 L21 0 L22 -5 L9 0 L1 11 L8 21 L5 26 L1 22 L-6 18 L-6 28 L1 32 L-12 32 Z';
  if(id==='aston'){
    for(const s of [-1,1]){
      g.save();g.scale(s,1);
      path('M0 -8 L47 -9 Q51 -6 46 -3 L43 0 L39 1 L35 4 L30 5 L24 7 L15 8 L0 12 Z',silver,black,.8);
      for(let k=0;k<7;k++)path('M'+(3+k*2)+' 3 L'+(10+k*6)+' -8',null,'#485b55',.7);
      path('M0 10 L45 -5 M0 8 L37 1',null,'#485b55',.6);g.restore();
    }
    g.fillStyle='#00332b';g.fillRect(-17,-6,34,9);text('ASTON MARTIN',.6,5.2,silver,32);
  }else if(id==='chiron'){
    g.scale(1,.51);
    for(const [r,c] of [[49,silver],[45,'#c10b20']]){
      g.fillStyle=c;g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fill();
    }
    text('EB',-14,18,silver,20);text('BUGATTI',17,28,'white',77);
    for(let k=0;k<60;k++){g.rotate(Math.PI/30);g.fillRect(-.7,42,1.4,1.4)}
  }else if(id==='m720s'){
    path('M-47 7 Q-16 -22 41 -13 Q52 -9 33 15 Q25 -9 -47 7 Z','#ff4c13');
  }else if(id==='horse'){
    path(horse,silver,black,1);
  }else{
    const shape='M-38 -40 Q0 -52 38 -40 L36 0 Q35 31 0 46 Q-35 31 -36 0 Z';
    path(shape,id==='svj'?black:id==='jesko'?'#072546':id==='gt3rs'?gold:'#ffce00',black,5);
    path(shape,null,id==='jesko'?silver:gold,2);
    if(id==='gt3rs'){
      text('PORSCHE',-30,10,black,59);
      for(const d of [-1,1]){
        g.save();g.scale(d,d);
        for(let k=0;k<4;k++){g.fillStyle=k%2?black:'#b3000b';g.fillRect(4,k*6-24,29,5)}
        for(let k=0;k<3;k++)path('M-32 '+(7*k-21)+' l7 -3 l4 1 l6 -2',null,black,2.5);
        g.restore();
      }
      g.scale(.42,.46);path(shape,gold,black,3);path(horse,black);
    }else if(id==='jesko'){
      for(let j=0;j<5;j++)for(let k=0;k<5-j;k++){
        g.save();g.translate((k-(4-j)/2)*13,j*12-23);
        path('M0 -9 L6 0 L0 9 L-6 0 Z','#dd461c',gold,1);g.restore();
      }
    }else if(id==='svj'){
      text('LAMBORGHINI',-26,9,gold,63);
      path('M-27 0 L-15 -14 L9 -12 Q20 -16 26 -21 L21 -11 L27 -6 L21 5 L17 0 L12 16 L7 20 L8 4 L-7 4 L-19 18 L-14 4 L-22 -3 Z',gold);
      path('M-20 -8 Q-36 -19 -26 10',null,gold);
    }else{
      for(const [i,col] of ['#008249','white','#e62525'].entries()){g.fillStyle=col;g.fillRect(-33+22*i,-40,22,6)}
      g.scale(.83,.83);path(horse,black);text('S       F',37,13,black,47);
    }
  }
  g.restore();
}
const badgeKeys=['aston','chiron','m720s','horse','gt3rs','jesko','svj','ferrari'];
const badges=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,alphaTest:.28,map:texture(1024,512,g=>{
  badgeKeys.forEach((key,i)=>crest(g,key,128+256*(i%4),128+256*(i>>2),244));
})});
badges.userData.fine=true;
function badge(parent,key,at){
  const i=badgeKeys.indexOf(key);
  panel(parent,seq(6,t=>seq(6,q=>at(t-.5,q-.5))),badges,
    (u,v)=>[(i%4+u)/4,1-((i>>2)+v)/2]);
}
const sidewalls=new Map();
function lettering(colour,brand='PIRELLI'){
  const key=brand+colour;
  if(!sidewalls.has(key)){
    const map=texture(512,512,g=>{
      g.translate(256,256);g.textAlign='center';g.fillStyle=colour;
      g.strokeStyle=colour;g.lineWidth=4;g.beginPath();g.arc(0,0,222,0,Math.PI*2);g.stroke();
      for(const [word,theta] of [[brand,0],[brand==='PIRELLI'?'P ZERO':brand,Math.PI]]){
        if(brand==='MICHELIN'){
          g.save();g.rotate(theta);g.strokeStyle='#1762b2';g.lineWidth=26;
          g.beginPath();g.arc(0,0,234,-2.02,-1.12);g.stroke();g.restore();
        }
        g.font='italic 900 22px Arial';
        [...word].forEach((c,i)=>{
          g.save();g.rotate(theta+(i-(word.length-1)*.5)*.091);g.fillText(c,0,-227);g.restore();
        });
      }
    });
    const mat=new THREE.MeshBasicMaterial({map,alphaTest:.31,side:THREE.DoubleSide});
    mat.userData.sidewall=true;sidewalls.set(key,mat);
  }
  return sidewalls.get(key);
}
function wheel(r,w,s,o){
  const spin=new THREE.Group(), z=s*(w*.5+.002), race=o.compound, rr=r*(race?.622:.771);
  const lathe=(profile,mat,n=56)=>{
    const mesh=addMesh(spin,new THREE.LatheGeometry(profile.map(([a,b])=>new THREE.Vector2(a*r,w*b)),n),mat);
    mesh.rotation.x=Math.PI/2;return mesh;
  };
  const tyre=lathe([[.42,-.475],[.84,-.499],[.917,-.49],[.976,-.444],[1,-.355],[1,.355],[.976,.444],[.917,.49],[.84,.499],[.42,.475]],rubber);
  tyre.castShadow=true;
  const disk=(a,b,depth,mat)=>{
    const m=addMesh(spin,new THREE.RingGeometry(a,b,56),mat,[0,0,z+s*depth]);
    if(s<0)m.rotation.y=Math.PI;return m;
  };
  disk(0,rr,-.009,ink);
  if(race){
    disk(.79*r,r,.002,lettering(race));
    disk(.9*r,r,.001,rubber);
  }else{
    if(!o.slick)for(const offset of (o.cup?[-.18,.18]:[-.23,-.08,.08,.23]))lathe([[1.001,offset-.013],[1.001,offset+.013]],ink,32);
    ring(spin,.86*r,.002,z,rubber);
    if(o.brand)disk(.8*r,r,.002,lettering(o.brand==='MICHELIN'||o.brand==='P ZERO'?'#ffffff':'#fed63e',o.brand));
  }
  const cal=new THREE.Group();
  if(!o.capFront&&!race){
    disk(.19*rr,.88*rr,.001,discMat);
    for(const t of [.44,.71,.83])disk(rr*t-.002,rr*t+.002,.002,graphite);
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12;
      addMesh(spin,new THREE.CircleGeometry(.005,5),ink,[Math.sin(a)*rr*.76,Math.cos(a)*rr*.76,z+s*.003]);
    }
    oval(cal,[rr*.64,0,z+s*.005],[rr*.158,rr*.39,.009],o.cal);
  }
  const rim=o.rim||graphite;
  ring(spin,rr,race?.006:.011,z+s*.01,rim);
  ring(spin,rr*.96,.003,z+s*.013,metal);
  if(race||o.capFront){
    const cover=disk(0,rr*.96,.012,o.capFront?carbon:graphite);
    if(o.fixedCover){
      cover.material=graphite;cal.add(cover);
      // The Speedtail disc stays on the steering knuckle as the tyre spins.
      for(let j=0;j<3;j++){
        const arc=addMesh(cal,new THREE.RingGeometry(.82*rr,.884*rr,12,1,j*2*Math.PI/3,.79),metal,[0,0,z+s*.015]);
        if(s<0)arc.rotation.y=Math.PI;
      }
    }
    for(const t of [.52,.66,.8])disk(rr*t-.002,rr*t+.002,.014,ink);
  }else{
    const n=o.custom?0:o.n||5;
    for(let k=0;k<n;k++)for(const branch of o.dbl?[-1,1]:[0]){
      const a=k*2*Math.PI/n;
      const point=(u,v,d)=>[rr*(u*Math.cos(a)-v*Math.sin(a)),rr*(u*Math.sin(a)+v*Math.cos(a)),z+s*d];
      panel(spin,[[.1,.08,0,.014],[.42,.047,.053,.026],[.88,.039,.146,.029],[1,.067,.16,.015]].map(([u,h,v,d])=>{
        const t=v*branch+(o.sweep||0)*u*u;
        return [point(u,t-h,d-.013),point(u,t-h,d),point(u,t,d+.004),point(u,t+h,d),point(u,t+h,d-.013)];
      }),rim);
    }
  }
  disk(0,rr*.225,.029,ink);ring(spin,rr*.201,.006,z+s*.031,metal,20);
  disk(0,rr*.133,.035,o.cap||metal);
  if(!o.capFront){
    const bolts=race?6:5;
    for(let i=0;i<bolts;i++){
      const a=2*Math.PI*i/bolts;
      addMesh(spin,new THREE.CircleGeometry(.005,6),metal,
        [.17*rr*Math.cos(a),.17*rr*Math.sin(a),z+s*.037]);
    }
  }
  return {spin,cal};
}
function evalProfile(pts, x) {
  const n = pts.length;
  if (x <= pts[0][0]) return pts[0][1];
  if (x >= pts[n - 1][0]) return pts[n - 1][1];
  let i = 0;
  while (i < n - 2 && x > pts[i + 1][0]) i++;
  const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
  const dx = p2[0] - p1[0];
  if (dx <= 1e-6) return p1[1];
  const t = (x - p1[0]) / dx, t2 = t * t, t3 = t2 * t;
  const m1 = i === 0 ? (p2[1] - p1[1]) / dx : (p2[1] - p0[1]) / (p2[0] - p0[0]);
  const m2 = i + 1 === n - 1 ? (p2[1] - p1[1]) / dx : (p3[1] - p1[1]) / (p3[0] - p1[0]);
  return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * dx * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * dx * m2;
}
function chassis(L, o) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const M = paint(L.m), D = PH(L.d, { shininess: 55, specular: 0x333333 }), A = PH(L.a, { shininess: 80, specular: 0x555555 });
  const G = new THREE.MeshPhongMaterial({ color: 0x0c1a2a, shininess: 170, specular: 0xaac8ff, flatShading: false, transparent: true, opacity: .74, depthWrite: false, side: THREE.DoubleSide });
  const add = (secs, mat, z) => { const m = loft(secs, mat); if (z) m.position.z = z; body.add(m); return m; };
  const b = (w, h, d, mat, x, y, z) => box(w, h, d, mat, x, y, z, body);
  const wheels = [], pivots = [];
  for (const [ax, ra, wd, front] of [[o.fx, o.fr, o.fw, true], [o.rx, o.rr, o.rw, false]]) for (const s of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(ax, ra, s * o.track); g.add(piv);
    const wh = wheel(ra, wd, s, o.wheel);
    wh.spin.userData.r = ra; wh.spin.userData.rear = !front; // rear flag: lets syncModel lock rear wheels under handbrake
    piv.add(wh.spin); piv.add(wh.cal); wheels.push(wh.spin); if (front) pivots.push(piv);
  }
  const seatM = PH(o.seat, { shininess: 20 });
  for (const s of [-1, 1]) {
    b(.36, .1, .36, seatM, o.seatX, .44, s * .3);
    b(.08, .44, .36, seatM, o.seatX - .2, .68, s * .3).rotation.z = -.25;
  }
  const cockpitHide = [];
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(.13, 14, 10), helmMat); helmet.position.set(o.seatX - .06, .96, -.3); body.add(helmet);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(.134, 14, 8, -.9 + Math.PI, 1.8, 1.15, .5), visorMat); visor.position.copy(helmet.position); body.add(visor);
  const mirror = (x, y, mat) => { for (const s of [-1, 1]) { strut([x, y - .06, s * .82], [x + .03, y, s * .98], .018, D, body); b(.09, .06, .15, mat || M, x + .03, y, s * 1.02); } };
  return { g, body, M, D, A, G, add, b, wheels, pivots, helmet, visor, mirror, cockpitHide };
}

function tailpipes(c, xs, y, zs, rad, len) {
  for (const z of zs) {
    (c.outlets??=[]).push([xs-len/2-.002,y,z,rad]);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * .9, len, 12), metal); p.rotation.z = Math.PI / 2; p.position.set(xs, y, z); c.body.add(p);
    const h = new THREE.Mesh(new THREE.CircleGeometry(rad * .72, 12), PH(0x050505)); h.rotation.y = -Math.PI / 2; h.position.set(xs - len / 2 - .002, y, z); c.body.add(h);
  }
}
function finish(c, tcam, extra) {
  c.body.add(c.helmet, c.visor);
  const rain = BA(0x4a0000), run = BA(0xb01414);
  extra(rain, run);
  // Merge every rear strip, ring and endplate LED into one independent
  // material before batching. Brake calipers belong to the wheel groups.
  c.body.traverse(o=>{
    if(o.material===tail||o.material===ruby||o.material===run)o.material=rain;
  });
  run.dispose();
  rain.color.setHex(0x820818);
  const out = {
    group: c.g, body: c.body, wheels: c.wheels, pivots: c.pivots, helmet: c.helmet, visor: c.visor, rain,
    tcam, outlets:c.outlets, flap:c.flap, cockpitHide: c.cockpitHide || [],
    setLivery: l => { c.M.color.set(l.m); if(c.D!==carbon)c.D.color.set(l.d); c.A.color.set(l.a); }
  };
  scene.add(c.g);
  return out;
}

// 499P. Station sections run aft to forward, with the wheel arches cut
// into independent fenders so the channels beside the nose remain open.

function tagExterior(body,start,part){
  for(let i=start;i<body.children.length;i++)body.children[i].userData[part]=true;
}
function ferrari499(L){
  const rim=PH(0x323338,{shininess:125});
  const c=chassis(L,{fx:1.574,rx:-1.574,fr:.35,rr:.355,fw:.31,rw:.32,track:.832,
    seat:0x14151b,seatX:-.14,wheel:{n:6,slick:true,dbl:true,ringSegments:32,back:PH(0x15171c,{specular:0x101010}),rim,cap:metal,cal:discMat}});
  rim.color.setHex(0x272832);
  rim.specular.setHex(0x656878);
  const tyreBlue=BA(0x204382);
  for(const wheel of c.wheels){
    const s=Math.sign(wheel.parent.position.z);
    const ring=new THREE.Mesh(new THREE.RingGeometry(.301,.314,24,1,.1,2.45),tyreBlue);
    ring.position.z=s*(wheel.userData.rear?.166:.161);
    wheel.add(ring);
    const lower=ring.clone();lower.geometry=ring.geometry.clone();lower.rotation.z=Math.PI;wheel.add(lower);
  }
  const {M,D,A,G,b,body}=c, black=BA(0x08090d),white=lamp;
  for(const h of [c.helmet,c.visor])h.position.set(-.19,.87,-.16);
  G.opacity=.88;
  G.color.setHex(0x08101b);
  M.envMapIntensity=.42;
  M.roughness=.32;
  M.clearcoat=.61;
  G.specular.setHex(0x455568);
  D.specular.setHex(0x15151a);
  // Rows are longitudinal stations, columns follow the surface cross-section.
  function skin(rows,mat,flip=false,tile=null){
    const geo=new THREE.BufferGeometry(),indices=[],uv=[],n=rows[0].length;
    rows.forEach((row,i)=>row.forEach((p,j)=>{
      if(tile===null)uv.push(0,0);
      else uv.push((tile%2+j/(n-1))/2,1-(Math.floor(tile/2)+1-i/(rows.length-1))/4);
      const k=i*n+j;
      if(i&&j)indices.push(k-n-1,k-1,k,k-n-1,k,k-n);
    }));
    geo.setAttribute('position',new THREE.Float32BufferAttribute(rows.flat(2),3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.userData.columns=n;
    geo.setIndex(flip?indices.reverse():indices);
    geo.computeVertexNormals();
    const mesh=new THREE.Mesh(geo,mat);
    body.add(mesh);
    return mesh;
  }
  function plate(points,z,mat){
    const shape=new THREE.Shape(points.map(([x,y])=>new THREE.Vector2(x,y)));
    const mesh=new THREE.Mesh(new THREE.ShapeGeometry(shape),mat);
    mesh.position.z=z;body.add(mesh);
  }
  const rod=(a,b,r,mat=D)=>strut(a,b,r,mat,body);
  // Original #50 graphics. One atlas for all printed panels on this car.
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=1024;
  const ctx=canvas.getContext('2d'),gold='#ffca08',red='#da001c';
  ctx.scale(.5,.5);
  function print(tile,draw){
    ctx.save();ctx.translate(tile%2*512,Math.floor(tile/2)*512);
    ctx.textAlign='center';ctx.textBaseline='middle';
    const text=(word,size,y,color='white',font='italic 900')=>{
      ctx.fillStyle=color;ctx.font=font+' '+size+'px Arial';ctx.fillText(word,256,y,475);
    };
    draw(text);ctx.restore();
  }
  print(0,text=>{
    for(const [r,color] of [[250,gold],[238,red],[229,'white']]){
      ctx.fillStyle=color;ctx.beginPath();ctx.arc(256,256,r,0,Math.PI*2);ctx.fill();
    }
    ctx.fillStyle=red;ctx.fillRect(72,140,368,238);
    text('WEC',52,100,'#17171a');text('50',268,272);
    ctx.fillStyle=gold;ctx.fillRect(243,391,26,47);
  });
  print(1,text=>{
    ctx.fillStyle=red;ctx.fillRect(4,4,504,504);
    ctx.fillStyle='white';ctx.fillRect(4,418,504,90);
    text('50',420,244);text('WEC',87,468,'#14141c');
  });
  print(2,text=>{
    ctx.fillStyle=gold;ctx.fillRect(2,2,508,508);text('Ferrari',433,290,'#101014','bold');
  });
  print(3,text=>{
    ctx.fillStyle='#005399';ctx.fillRect(3,3,506,506);text('ADLER',414,290);
  });
  print(4,text=>text('VISTAJET',380,260));
  print(5,text=>text('RICHARD MILLE',395,260,'white','bold'));
  print(6,()=>crest(ctx,'ferrari',256,256,512));
  print(7,text=>{text('HYPER',222,146);text('CAR',244,366)});
  const map=new THREE.CanvasTexture(canvas);map.anisotropy=4;
  const ink=new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide,alphaTest:.45});
  // Shape-preserving cubic midpoints. Flatten the tangent at local extrema
  // so the interpolated surface cannot overshoot the wheel clearances.
  function rounded(rows){
    const result=[];
    const slope=(a,b,k)=>(b[k]-a[k])/(b[0]-a[0]);
    const tangent=(a,b)=>a*b>0?2*a*b/(a+b):0;
    for(let i=0;i<rows.length-1;i++){
      const a=rows[i],b=rows[i+1],width=b[0]-a[0];
      result.push(a,a.map((v,k)=>{
        const d=slope(a,b,k);
        const left=i?tangent(slope(rows[i-1],a,k),d):d;
        const right=i+2<rows.length?tangent(d,slope(b,rows[i+2],k)):d;
        return (v+b[k])*.5+width*(left-right)/8;
      }));
    }
    return result.concat([rows[rows.length-1]]);
  }
  const nose=[[-2.166,.505,.149],[-1.95,.56,.273],[-1,.57,.59],[0,.55,.715],[.95,.554,.61],[1.46,.526,.52],[1.86,.476,.59],[2.18,.404,.68],[2.36,.347,.61],[2.425,.318,.43],[2.44,.31,.22]];
  const deck=rounded(rounded(nose));
  skin(deck.map(([x,y,w])=>[-1,-.84,-.54,0,.54,.84,1].map(t=>[x-.105*t*t,y-.047*t*t,w*t])),M,true);
  const bonnet=(x,z)=>{
    const i=deck.findIndex(p=>p[0]>=x),a=deck[i-1],d=deck[i],t=(x-a[0])/(d[0]-a[0]);
    const w=a[2]+t*(d[2]-a[2]),q=(z/w)**2;
    return [x-.105*q,a[1]+t*(d[1]-a[1])-.047*q,z];
  };
  const band=deck.slice(16).map(([x])=>[-.061,.061].map(z=>{
    const p=bonnet(x,z);p[1]+=.007;return p;
  }));
  skin(band,A,true);
  badge(body,'ferrari',(u,v)=>{
    const p=bonnet(1.473-v*.096,-u*.096);p[1]+=.014;return p;
  });
  badge(body,'horse',(u,v)=>[-2.419,.492+v*.085,u*.085]);
  skin([1.568,1.685,1.802,1.919,2.036,2.153,2.27,2.387].map(x=>
    [.231,.115,0,-.115,-.231].map(z=>{const p=bonnet(x,z);p[1]+=.014;return p})).reverse(),ink,false,0);
  skin([[2.449,.316],[2.443,.278],[2.35,.218]].map(([x,y])=>[[x,y,-.061],[x,y,.061]]),A);

  b(4.12,.2,.86,black,0,.231,0);
  b(2.39,.046,1.994,D,0,.088,0);
  b(3.35,.16,1.07,black,-.345,.384,0);
  // Bubble canopy with a continuous curved windscreen and tapered engine cover.
  const roof=[[-2.11,.56,.18],[-1.55,.682,.304],[-1.16,.821,.416],[-.82,.962,.5],[-.59,1.025,.506],[-.35,1.062,.51],[-.05,1.062,.508],[.14,1.026,.501],[.32,.952,.484],[.56,.804,.455],[.78,.651,.422],[.92,.544,.367]];
  const canopy=([x,h,w],s,t)=>[x-(x>0?.31*x:0)*t*t,.526+(h-.526)*Math.sqrt(1-t**4),s*w*t];
  for(const s of [-1,1]){
    const side=s<0;
    const cover=(stations,ts,mat)=>skin(rounded(rounded(stations)).map(row=>ts.map(t=>canopy(row,s,t))),mat,!side);
    cover(roof.slice(0,5),[0,.35,.6,.79,.9,.97,.995,1],M);
    cover(roof.slice(4,8),[0,.35,.6,.79],M).userData.canopy=true;
    cover(roof.slice(4,8),[.79,.9,.97,.995,1],G);
    cover(roof.slice(7),[0,.35,.6,.79,.9,.97,.995,1],G);
    rod(canopy(roof[7],s,.79),[.615,.54,s*.405],.023);
    rod([-.46,.53,s*.505],[-.495,.946,s*.401],.018);
    // Yellow ribbon follows the roof shoulder down to the undercut.
    const ribbon=[[0,-.73,-.534],[.35,-.726,-.535],[.6,-.718,-.536],[.79,-.71,-.533],[.9,-.702,-.519],[.97,-.689,-.495],[.995,-.687,-.472],[1,-.705,-.461]];
    skin(ribbon.map(([t,a,d])=>[a,d].map(x=>{
      const h=.962+(x+.82)*.274;
      const p=canopy([x,h,.505],s,t);p[1]+=.008;p[2]+=.006*s*t;return p;
    })),A,side);
    // Pull in the waist while keeping the full track at the wheels.
    const inset=x=>.102*Math.max(0,1-((x+.113)/1.144)**2)**2;
    const panel=(x,y,w,h,z,tile)=>skin([y-h/2,y+h/2].map(v=>[x-s*w/2,x,x+s*w/2].map(u=>[u,v,s*(z-(tile===1||tile===7?inset(u):0))])),ink,false,tile);
    panel(.631,.322,.368,.351,1.008,1);
    panel(.921,.323,.143,.191,1.009,7);
    panel(1.078,.579,.087,.127,1.008,6);
    panel(-1.058,.691,.215,.041,.453,5);
    skin([[.901,.004],[.976,-.042]].map(([y,d])=>[[-2.484,y,s*.953],[-1.989+d*1.64,y,s*.953]]),A);
    // Curved sidepods and undercut floor.
    const pod=[[-1.182,.6,.16],[-1.13,.585,.21],[-.88,.558,.266],[-.45,.549,.295],[-.16,.551,.288],[.13,.564,.25],[.36,.588,.15],[.84,.607,.127],[1.178,.61,.125]];
    skin(rounded(pod).map(([x,h,l])=>{
      const z=.994-inset(x);
      return [[x,h-.024,s*.423],[x,h,s*.639],[x,h,s*(z-.091)],[x,h-.012,s*(z-.042)],
        [x,h-.039,s*(z-.012)],[x,h-.081,s*z],[x,l+.034,s*z],[x,l,s*(z-.018)],
        [x,l-.01,s*(z-.084)],[x,l,s*.726]];
    }),M,!side);
    const sash=[[.446,.57,-.705,-.461],[.695,.565,-.711,-.468],[.92,.565,-.731,-.484],[.982,.533,-.749,-.503],[1.003,.48,-.764,-.524],[1.004,.288,-.831,-.572]];
    const stripePoint=(x,y,z)=>[x,y,s*(z-inset(x)*Math.min(1,Math.max(0,(z-.65)/.26)))];
    skin(sash.map(([z,y,a,d])=>[a,(a+d)/2,d].map(x=>stripePoint(x,y,z))),A,side);
    skin(sash.map(([z,y,,d])=>[d+.017,d+.032].map(x=>stripePoint(x,y,z))),A,side);
    b(2.3,.2,.075,black,0,.216,s*.764);
    for(const x of [-.85,-.64,-.43])b(.021,.17,.18,D,x,.195,s*(.862-inset(x)));
    for(const ax of [-1.574,1.574]){
      const arc=Array.from({length:21},(_,j)=>{
        const t=j*Math.PI/20;
        return [.367,.383].map(r=>[ax+r*Math.cos(t),.354+r*Math.sin(t),s*.994]);
      });
      skin(arc,black);
      for(const sign of [-1,1])b(.034,.256,.334,black,ax+.368*sign,.234,s*.829);
    }
    // Fender crowns rise above the deck on either side of the air passages.
    for(const front of [true,false]){
      const ax=front?1.574:-1.574;
      const stations=front?[[.69,.604,.548],[.827,.614,.538],[.959,.652,.526],[1.084,.696,.514],[1.19,.74,.51]]:
        [[-2.322,.492,.63],[-2.227,.54,.611],[-2.133,.61,.586],[-2.04,.673,.56],[-1.96,.709,.55]];
      for(let j=0;j<=18;j++){
        const d=-.374*Math.cos(Math.PI*j/18);
        stations.push([ax+d,(front?.796:.787)-(front?.056:.083)*(d/.374)**2,.536+.032*Math.cos(j*Math.PI/9)]);
      }
      stations.push(...(front?[[2.03,.679,.558],[2.09,.626,.539],[2.15,.56,.513],[2.24,.459,.478],[2.31,.399,.454],[2.329,.348,.435]]:
        [[-1.12,.662,.545],[-1.026,.606,.536],[-.928,.567,.532],[-.821,.551,.54]]));
      skin(stations.map(([x,h,w])=>{
        const d=Math.abs(x-ax);
        const sill=front&&x<1.18?.127:!front&&x> -1.18?.128+.147*Math.min(1,(x+1.18)/.36):.119;
        const arch=d<=.37401?.355+Math.sqrt(Math.max(0,.374**2-d*d)):sill;
        const end=front&&x>2.02?Math.min(1,(x-2.02)/.35):0;
        const retreat=front?0:Math.max(0,(-x-1.96)/.362);
        const edge=1-.135*end**2-.115*retreat**1.65-inset(x);
        return [[x,Math.min(.494,h-.04),s*w],[x,h-.071,s*(w+.042)],[x,h-.022,s*(w+.112-.056*retreat)],
          [x,h,s*(edge-.177+.048*retreat)],[x,h-.009,s*(edge-.088)],[x,h-.032,s*(edge-.037)],
          [x,Math.max(arch,h-.081),s*edge],[x,arch+.121*retreat,s*(edge-.025*retreat)],[x,arch+.121*retreat-.003,s*(edge-.032-.025*retreat)]];
      }),M,!side);
      for(const sign of [-1,1])b(.075,.247,.31,D,ax+sign*.413,.234,s*.831);
    }
    skin([[.91,.54],[1.39,.492],[1.75,.462],[2.09,.37],[2.31,.286]].map(([x,y])=>[[x,y-.039,s*.366],[x,y,s*.537],[x,y+.031,s*.68]]),black);
    for(const ax of [-1.574,1.574]){
      const well=new THREE.Mesh(new THREE.CylinderGeometry(.376,.376,.34,32,1,true,Math.PI/2,Math.PI),black);
      well.rotation.x=Math.PI/2;well.position.set(ax,.355,s*.802);body.add(well);
    }
    const podStart=body.children.length;
    rod([1.16,.68,s*.797],[1.12,.842,s*.908],.024);
    const mirror=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),A);
    mirror.scale.set(.091,.043,.097);mirror.position.set(1.11,.854,s*.945);body.add(mirror);tagExterior(body,podStart,'pod');
    // Light blades, lower lamp recesses and the splitter.
    const lamp=[[2.421,.31,.393],[2.396,.319,.485],[2.364,.327,.657],[2.326,.341,.797],[2.277,.365,.908],[2.222,.402,.949]];
    skin([0,1].map(t=>lamp.slice(1,5).map(([x,y,z])=>[x+.024-.009*t,y+.017+.044*t,z*s]).sort((a,b)=>b[2]-a[2])),ink,false,3);
    skin(lamp.map(([x,y,z])=>[[x,y-.034,s*z],[x+.004,y+.016,s*z]]),lensGlass);
    skin(lamp.map(([x,y,z])=>[[x+.016,y-.007,s*z],[x+.016,y+.012,s*z]]),white);
    skin([[2.361,.63],[2.342,.829],[2.28,.94]].map(([x,z])=>[[x,.151,s*z],[x+.018,.327,s*z]]),black);
    for(let j=0;j<3;j++)for(let k=0;k<4;k++)b(.012,.012,.014,white,2.376-k*.009,.185+j*.029,s*(.731+.038*k));
    skin([[.62,2.38],[.79,2.358],[.939,2.3],[.986,2.216]].map(([z,x])=>
      [[x,.156,z*s],[x+.007,.096,z*s],[x-.229,.095,z*s]]),D);
    skin([[.655,2.385],[.806,2.374],[.948,2.297]].map(([z,x])=>[[x,.119,z*s],[x,.162,z*s]]),M);
    skin([[.92,2.293],[.965,2.241],[.985,2.148]].map(([z,x])=>[[x,.124,z*s],[x,.361,z*s]]),M);
    skin([[0,.056],[.41,.054],[.616,.097],[.78,.105],[1.009,.064]].map(([z,y])=>{
      const lip=2.5-.164*z**3;
      return [[2.058,.092,s*z],[lip-.103,y+.012,s*z],[lip,y,s*z],[lip,y-.018,s*z]];
    }),D);
    rod([2.42,.065,s*.195],[2.37,.298,s*.195],.016);
    // Slotted wing supports, tail and diffuser.
    plate([[-2.49,.814],[-2.49,1.06],[-2.454,1.104],[-2.15,1.104],[-1.89,.813]],s*.948,D);
    for(let i=0;i<4;i++)rod([-2.38+i*.092,.84,s*.948],[-2.217+i*.092,.491,s*.948],.021);
    // The rear haunches turn inboard below the light bridge. Leave the
    // channels between the wheel housings and exhaust spine open at the back.
    const fairing=[[-2.368,.844,.205,.46],[-2.316,.897,.16,.48],[-2.229,.951,.12,.5],[-2.102,.994,.101,.517],[-1.985,1.003,.103,.473]];
    skin(fairing.map(([x,z,low,high])=>[[x,low,s*(z-.109)],[x,low,s*(z-.02)],
      [x,low+.048,s*z],[x,high-.061,s*z],[x,high,s*(z-.047)]]),D,!side);
    skin([.261,.326].map(y=>fairing.slice(1,4).map(([x,z])=>[x,y,s*(z+.004)]).sort((a,b)=>s*(a[0]-b[0]))),ink,false,4);
    // Wrap the final fender section around the end of the wheel well.
    skin([[-2.212,.54,.597,.941],[-2.321,.496,.613,.888],[-2.359,.456,.637,.862],
      [-2.364,.401,.672,.85],[-2.348,.347,.71,.842],[-2.322,.289,.745,.829]]
      .map(([x,h,a,w])=>[[x+.062,h-.086,s*a],[x+.017,h-.034,s*(a+.02)],
        [x,h,s*(a+.056)],[x-.004,h+.007,s*(w-.049)],[x+.012,h-.023,s*w],
        [x+.045,h-.08,s*(w+.028)]]),M,side);
    skin([[.626,.145], [.705,.118],[.806,.104],[.871,.161]].map(([z,h])=>
      [[-2.28,h,s*z],[-2.334,h+.073,s*z],[-2.325,.347,s*z],[-2.274,.415,s*z]]),D);
    // Arch the diffuser exits around a deep central keel and roll their lips.
    const tunnels=[[0,.188],[.092,.226],[.207,.286],[.32,.305],[.422,.297],[.554,.255],[.689,.179],[.779,.11],[.848,.081]];
    skin(tunnels.map(([z,h])=>{
      const x=-2.49+.193*z*z;
      return [[x+.025,h-.029,s*z],[x,h-.012,s*z],[x+.01,h,s*z],
        [x+.126,h*.883,s*z],[-2.082,.108,s*z],[-1.879,.078,s*z]];
    }),D,side);
    for(const [z,h] of [tunnels[2],tunnels[4],tunnels[6]]){
      const x=-2.47+.193*z*z;
      plate([[x,h-.012],[x+.056,.066],[-1.91,.066],[-2.08,.111],[x+.096,h*.88]],s*z,D);
    }
    // Recessed carbon between the red shoulder and the central tail.
    skin([[-2.174,.407,.139,.746],[-2.017,.452,.218,.737],[-1.72,.512,.315,.699],[-1.317,.553,.362,.668],[-.92,.55,.431,.646]]
      .map(([x,h,a,d])=>[[x,h+.032,s*a],[x,h-.074,s*(a+.067)],[x,h-.106,s*(d-.065)],[x,h+.023,s*d]]),D,!side);
    skin([[.111,.532],[.262,.473],[.412,.412],[.563,.435],[.731,.524]]
      .map(([z,h])=>[[-2.065,.103,s*z],[-2.144,h*.63,s*z],[-2.106,h,s*z]]),black,side);
    rod([-2.33,.548,s*.753],[-2.225,.391,s*.786],.018);
  }
  c.cockpitHide.push(skin([roof[8],roof[7]].map(row=>[.79,.6,.35,0,-.35,-.6,-.79].map(t=>{
    const p=canopy(row,1,t);p[0]+=.005;p[1]+=.005;return p;
  })),ink,false,2));
  b(.311,.011,1.886,A,-2.306,.981,0).rotation.z=-.111;
  skin([[2.442,.31,.22],[2.435,.279,.226],[2.345,.216,.19],[2.06,.131,.146]].map(([x,y,w])=>[[x,y,-w],[x,y,w]]),M);
  // Rounded red spine descends between two hollows above the diffuser.
  skin([[-2.395,.139,.479,.345],[-2.334,.206,.546,.312],[-2.22,.246,.579,.306],
    [-2.065,.277,.598,.344],[-1.878,.328,.637,.411],[-1.615,.349,.677,.505]].map(([x,w,h,l])=>
    [[x,l,-w*.48],[x,h-.097,-w],[x,h-.029,-w*.84],[x,h,0],
      [x,h-.029,w*.84],[x,h-.097,w],[x,l,w*.48]]),M,true);
  b(.059,.022,1.959,D,-2.317,.908,0);
  skin([[.341,.056],[.363,.105],[.417,.133],[.463,.148],[.504,.116],[.526,.055]]
    .map(([y,w])=>[[-2.357,y,-w],[-2.392,y,-w*.62],[-2.399,y,0],[-2.392,y,w*.62],[-2.357,y,w]]),M);
  b(.038,.145,.04,D,-2.369,.298,0);
  // A separate tail blade spans the diffuser tunnels beneath the wing.
  for(const s of [-1,1]){
    const sweep=[[-2.437,.557,.167],[-2.404,.586,.434],[-2.329,.605,.776],[-2.211,.663,.963]];
    skin(sweep.map(([x,y,z])=>[[x+.137,y+.032,s*z],[x,y+.039,s*z],[x-.018,y-.018,s*z],[x+.079,y-.061,s*z]]),D);
    tube(body,sweep.map(([x,y,z])=>[x-.018,y+.009,s*z]),.014,tail);
    for(const z of [.341,.628,.866])skin([[-1.91,.127],[-2.245,.189],[-2.433,.291]].map(([x,h])=>
      [[x,.079,s*z],[x,h,s*z],[x,h,s*(z+.018)]]),D);
  }
  tailpipes(c,-2.365,.434,[-.079,.079],.054,.177);
  // Give the fin a top edge that remains visible from directly behind.
  skin([[-2.38,1.095],[-2.04,1.095],[-1.77,.924],[-1.56,.934],[-.32,1.105],[-.02,1.1]]
    .map(([x,y])=>[[x,y,-.016],[x,y,.016]]),D);
  b(.026,.372,.035,D,-2.106,.768,0);
  plate([[-2.38,.965],[-2.38,1.095],[-2.04,1.095],[-1.77,.924],[-1.56,.934],[-.32,1.105],[-.02,1.1],[-.1,1],[-1.87,.55],[-2.12,.547]],0,D);
  b(.32,.042,1.9,D,-2.306,.956,0).rotation.z=-.111;
  // The intake rolls over the canopy and tapers into the fin.
  skin([[-.649,1.028,.034,.032],[-.49,1.071,.084,.063],[-.28,1.084,.129,.069],[-.111,1.091,.145,.07],[-.038,1.094,.14,.059]]
    .map(([x,y,w,h])=>seq(16,t=>[x,y+h*Math.cos(t*Math.PI*2),w*Math.sin(t*Math.PI*2)])),carbon);
  oval(body,[-.043,1.094,0],[.014,.044,.124],black);
  const script=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,alphaTest:.33,map:texture(768,96,ctx=>{
    ctx.fillStyle='#ffcf17';ctx.font='bold 88px Georgia';ctx.textAlign='center';ctx.fillText('F E R R A R I',384,78,725);
  })});
  skin(seq(19,t=>{
    const z=1.88*t-.94;
    return [[-2.42,.95,z],[-2.474,1.047,z],[-2.439,1.055,z],[-2.357,.954,z]];
  }),carbon);
  panel(body,[[[-2.482,1.046,-.709],[-2.482,1.046,.709]],[[-2.43,.953,-.709],[-2.43,.953,.709]]],script,(u,v)=>[v,1-u]);
  for(const s of [-1,1]){
    for(const front of [true,false]){
      const ax=front?1.574:-1.574;
      const point=(d,z,h)=>[ax+d,(front?.796:.787)-(front?.056:.083)*(d/.374)**2+h,s*z];
      skin(seq(10,t=>[point(-.273+.376*t,.733,.004),point(-.273+.376*t,.874,.004)]),black);
      for(let j=0;j<7;j++){
        const d=-.252+j*.051;
        skin([.727,.786,.879].map(z=>[point(d,z,.006),point(d+.027,z,.019),point(d+.031,z,.013)]),carbon);
      }
    }
    tube(body,[[.939,.634,s*.545],[1.029,.642,s*.444],[1.271,.599,s*.372],[1.649,.528,s*.311],[2.077,.406,s*.222]],.007,A);
    skin([[.787,.475],[1.2,.396],[1.658,.349],[2.216,.197]].map(([x,y])=>[[x,y,s*.443],[x,y-.092,s*.495],[x,.116,s*.526]]),carbon);
    for(let j=0;j<4;j++)b(.018,.018,.183,graphite,2.379,.147+.036*j,s*.544);
    for(let j=0;j<3;j++)b(.019,.053,.019,tail,-2.383,.344+.048*j,s*.178);
    tube(body,[[-2.402,.358,s*.338],[-2.359,.375,s*.552],[-2.287,.404,s*.692]],.016,carbon);
  }
  for(const s of [-1,1]){
    // Trailing edge of the endplate, light fixings and paired fin foot rails.
    tube(body,[[-2.38,1.095,s*.949],[-2.387,.979,s*.949],[-2.34,.788,s*.949]],.01,carbon);
    tube(body,[[-2.11,.61,s*.037],[-1.795,.738,s*.04],[-1.39,.884,s*.038],[-.72,.994,s*.059]],.014,carbon);
    for(let j=0;j<4;j++){
      const z=s*(.3+j*.145);
      b(.012,.038,.015,metal,-2.403+.157*z**4,.538+.057*z*z,z);
    }
  }
  rod([-.315,1.124,0],[-.315,1.175,0],.011);
  b(.057,.033,.109,D,-.315,1.175,0);

  return finish(c,[0,1.15,0],(rain,run)=>{
    run.color.setHex(0xff2331);
    // One floating lamp, gently swept forward and up toward the tips.
    const bridge=Array.from({length:21},(_,i)=>{
      const t=(i-10)/10;
      return [-2.406+.157*t**4,.548+.057*t*t,.957*t];
    });
    skin(bridge.map(([x,y,z])=>[[x+.084,y-.02,z],[x,y-.022,z],[x,y+.019,z],[x+.076,y+.015,z]]),D);
    skin(bridge.map(([x,y,z])=>[[x-.004,y-.01,z],[x-.004,y+.011,z]]),run);
    b(.038,.09,.046,rain,-2.399,.307,0);
  });
}

function line(c, pts, r, mat, both) { // polyline tube; both=true mirrors across z
  const out = [];
  for (const s of both ? [-1, 1] : [1]) for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i]; out.push(strut([a[0], a[1], s * a[2]], [b[0], b[1], s * b[2]], r, mat, c.body));
  }
  return out;
}
function fins(c, n, span, x, y, len, h) { for (let i = 0; i < n; i++) c.b(len, h, .022, c.D, x, y, -span / 2 + i * span / (n - 1)); }
// Body stations in metres: x, deck centre height, fender crest, half width.
// Glass stations: x, canopy height, width at the beltline.
const roadProfiles={
 // Cross sections are [station, centre deck, wheel crown, half width].
 // Body stations [x, deck, fender crown, half beam]. Glass stations
 // [x, roof, half beam]. Axle offsets and heights are in metres.
 evija:{ax:.018,tyre:.348,rear:.364,bow:.225,proto:true,
  body:[[-2.155,.792,.84,.93],[-1.98,.812,.857,.974],[-1.68,.813,.865,.994],[-1.34,.799,.873,1],[-.96,.768,.828,.98],[-.61,.73,.735,.939],[-.15,.691,.671,.896],[.37,.663,.681,.901],[.83,.653,.735,.953],[1.12,.629,.806,.983],[1.35,.597,.818,.991],[1.61,.548,.763,.984],[1.87,.494,.625,.957],[2.064,.448,.492,.913],[2.178,.409,.436,.856]],
  glass:[[-1.87,.81,.275],[-1.51,.88,.439],[-1.09,.989,.567],[-.708,1.086,.629],[-.342,1.122,.667],[.115,1.102,.675],[.46,1.008,.682],[.79,.856,.668],[1.105,.65,.518]],roof:[3,5]},
 neverar:{ax:-.031,tyre:.35,rear:.365,bow:.304,proto:true,
  body:[[-2.278,.756,.817,.881],[-2.07,.79,.846,.967],[-1.79,.828,.883,.99],[-1.4,.838,.896,.993],[-1.01,.817,.859,.978],[-.655,.784,.789,.937],[0,.748,.711,.912],[.537,.726,.735,.923],[.96,.709,.798,.967],[1.342,.674,.838,.99],[1.632,.628,.772,.977],[1.9,.543,.665,.94],[2.123,.465,.526,.877],[2.31,.374,.402,.757]],
  glass:[[-1.994,.806,.379],[-1.624,.888,.456],[-1.037,1.057,.55],[-.659,1.163,.606],[-.297,1.207,.642],[.105,1.181,.659],[.478,1.043,.673],[.794,.859,.647],[1.035,.708,.562]],roof:[3,5]},
 owl:{ax:-.013,tyre:.347,rear:.352,bow:.363,proto:true,
  body:[[-2.329,.515,.575,.839],[-2.127,.567,.694,.903],[-1.812,.63,.782,.948],[-1.403,.674,.813,.968],[-1.099,.689,.773,.956],[-.742,.682,.686,.92],[-.339,.638,.609,.892],[.089,.617,.58,.887],[.555,.608,.643,.906],[.956,.594,.745,.941],[1.363,.549,.796,.966],[1.666,.493,.757,.956],[1.962,.394,.618,.899],[2.188,.315,.431,.837],[2.337,.263,.326,.739]],
  glass:[[-1.869,.635,.28],[-1.455,.748,.402],[-1.098,.865,.479],[-.703,.969,.559],[-.266,1,.61],[.093,.981,.638],[.457,.875,.646],[.784,.72,.637],[1.081,.594,.45]],roof:[3,5]},
 fulminea:{ax:.007,tyre:.35,rear:.373,bow:.309,proto:true,
  body:[[-2.236,.808,.85,.917],[-1.985,.827,.87,.969],[-1.702,.833,.887,1.014],[-1.392,.816,.883,1.026],[-1.08,.786,.838,1.003],[-.679,.74,.736,.961],[-.225,.701,.639,.932],[.222,.681,.655,.912],[.649,.661,.728,.956],[1.046,.634,.79,.989],[1.398,.596,.826,1.003],[1.714,.534,.751,.984],[2.02,.447,.562,.949],[2.198,.377,.426,.873],[2.281,.345,.369,.796]],
  glass:[[-1.986,.833,.24],[-1.58,.886,.363],[-1.03,1.013,.505],[-.683,1.109,.583],[-.338,1.148,.622],[.155,1.13,.666],[.527,1.022,.681],[.866,.843,.641],[1.158,.651,.52]],roof:[3,5]},
 terzo:{ax:.06,tyre:.368,rear:.386,bow:.33,proto:true,
  body:[[-2.38,.769,.742,.986],[-2.03,.779,.795,1.012],[-1.51,.791,.864,1.057],[-1.14,.797,.832,1.044],[-.65,.776,.779,.987],[-.11,.729,.678,.94],[.51,.655,.62,.934],[.99,.59,.666,.986],[1.38,.544,.795,1.047],[1.59,.505,.813,1.054],[1.81,.467,.772,1.036],[2.11,.391,.62,.996],[2.38,.334,.456,.928]],
  glass:[[-1.85,.785,.349],[-1.33,.889,.541],[-.86,1.012,.644],[-.48,1.067,.69],[-.11,1.077,.716],[.25,1.037,.74],[.78,.882,.73],[1.19,.72,.669],[1.58,.5,.487]],roof:[3,5]},
 bolide:{ax:.04,tyre:.334,rear:.351,bow:.284,proto:true,
  body:[[-2.23,.637,.773,.907],[-1.98,.689,.819,.987],[-1.44,.69,.838,1],[-1.16,.714,.804,.983],[-.84,.705,.72,.918],[-.46,.69,.621,.90],[.02,.626,.558,.889],[.54,.592,.575,.916],[.93,.539,.658,.988],[1.34,.512,.769,1],[1.65,.473,.734,.993],[1.92,.427,.612,.985],[2.26,.353,.391,.923]],
  glass:[[-1.42,.68,.244],[-.986,.794,.39],[-.699,.918,.465],[-.34,.983,.519],[.04,.979,.552],[.364,.93,.568],[.79,.785,.567],[1.103,.64,.521],[1.388,.501,.365]],roof:[3,5]},
 huayra:{ax:.042,tyre:.34,rear:.3625,bow:.244,proto:true,
  body:[[-2.49,.597,.635,.931],[-2.23,.61,.68,.986],[-1.92,.671,.769,1.019],[-1.42,.726,.836,1.038],[-1.07,.763,.82,1.012],[-.63,.792,.732,.955],[-.14,.736,.706,.947],[.47,.688,.662,.955],[1.01,.647,.744,1.007],[1.418,.581,.791,1.031],[1.69,.515,.768,1.017],[2.08,.404,.606,.974],[2.46,.296,.355,.919]],
  glass:[[-1.94,.651,.216],[-1.405,.807,.41],[-.921,.984,.56],[-.466,1.103,.655],[-.118,1.118,.679],[.294,1.082,.691],[.656,.931,.674],[.934,.804,.622],[1.246,.592,.455]],roof:[3,5]},
 m4gt3:{base:2.917,ax:-.01,tyre:.348,rim:10,seat:-.21,bow:.167,gt:true,
  body:[[-2.46,.887,.862,.914],[-2.2,.903,.878,.973],[-1.8,.879,.937,1.018],[-1.4,.876,.93,1.02],[-.94,.872,.864,.984],[-.52,.868,.85,.946],[.52,.85,.827,.943],[1,.839,.826,.994],[1.47,.808,.855,1.021],[1.92,.757,.818,1.013],[2.26,.71,.753,.995],[2.48,.676,.673,.933]],
  glass:[[-2.02,.896,.551],[-1.53,1.094,.663],[-1.04,1.257,.724],[-.69,1.303,.748],[-.32,1.326,.771],[.094,1.3,.773],[.33,1.212,.788],[.641,1.01,.802],[.974,.818,.764]],roof:[3,5]},
 z06gt3:{base:2.722,ax:.035,tyre:.347,rim:9,seat:.07,bow:.294,gt:true,
  body:[[-2.32,.746,.732,.915],[-2.07,.778,.814,.987],[-1.64,.805,.882,1.025],[-1.31,.825,.901,1.024],[-.945,.804,.813,.985],[-.515,.751,.765,.948],[.136,.759,.77,.899],[.787,.734,.762,.947],[1.4,.672,.815,1.016],[1.74,.579,.734,1.011],[2.061,.468,.638,.988],[2.35,.433,.498,.947]],
  glass:[[-1.959,.78,.383],[-1.41,.943,.483],[-.961,1.077,.606],[-.58,1.182,.678],[-.214,1.221,.73],[.267,1.208,.742],[.564,1.069,.768],[.921,.886,.763],[1.21,.657,.697]],roof:[3,5]},
 f80:{base:2.665,ax:.014,tyre:.349,rim:5,seat:.004,bow:.308,
  body:[[-2.38,.737,.741,.924],[-2.109,.757,.806,1.003],[-1.7,.78,.85,1.039],[-1.34,.808,.857,1.048],[-.82,.802,.792,1.007],[-.386,.749,.774,.953],[.518,.732,.748,.94],[.85,.732,.773,.981],[1.335,.626,.803,1.035],[1.68,.564,.755,1.033],[2.039,.492,.59,1.005],[2.46,.414,.467,.956]],
  glass:[[-1.78,.806,.332],[-1.12,.985,.413],[-.787,1.074,.531],[-.484,1.118,.644],[-.097,1.138,.676],[.284,1.107,.693],[.721,.934,.711],[1.185,.63,.694]],roof:[3,5]},
 rb17:{base:3.04,ax:-.047,tyre:.355,rim:10,seat:.216,bow:.321,proto:true,
  body:[[-2.52,.52,.515,.993],[-2.106,.61,.717,1.044],[-1.571,.708,.834,1.056],[-1.064,.759,.656,1.029],[-.65,.746,.578,.921],[-.298,.635,.523,.86],[.294,.558,.6,.774],[.836,.476,.613,1.015],[1.457,.44,.794,1.046],[1.845,.446,.716,1.034],[2.22,.374,.532,.982],[2.599,.311,.351,.851]],
  glass:[[-2.11,.643,.206],[-1.606,.833,.346],[-.948,1.008,.495],[-.332,1.097,.552],[.059,1.113,.56],[.43,1.047,.554],[.873,.787,.521],[1.291,.468,.46]],roof:[3,5]},
 solus:{base:2.94,ax:-.026,tyre:.35,rim:12,seat:.127,bow:.296,proto:true,
  body:[[-2.476,.568,.638,.949],[-2.073,.629,.75,1.004],[-1.53,.678,.82,1.03],[-1.133,.682,.709,1.009],[-.828,.667,.565,.869],[-.41,.645,.511,.812],[.265,.607,.508,.777],[.798,.536,.532,.959],[1.414,.47,.784,1.029],[1.845,.404,.714,1.008],[2.216,.355,.498,.965],[2.45,.32,.389,.875]],
  glass:[[-2.034,.67,.117],[-1.386,.832,.216],[-.863,.971,.309],[-.361,1.076,.432],[.019,1.113,.477],[.379,1.059,.51],[.861,.787,.492],[1.32,.461,.394]],roof:[3,5]},
 m720s:{base:2.67,ax:-.24,tyre:.351,rim:10,seat:.09,bow:.325,
  body:[[-2.645,.564,.539,.789],[-2.478,.574,.588,.846],[-2.29,.598,.644,.903],[-1.75,.694,.793,.986],[-1.39,.73,.798,.999],[-1,.744,.788,.975],[-.41,.741,.732,.937],[.39,.701,.694,.917],[.93,.63,.766,.98],[1.19,.605,.768,.99],[1.67,.556,.653,.957],[2.04,.484,.542,.907],[2.28,.409,.419,.799],[2.44,.371,.367,.678]],
  glass:[[-2.087,.631,.177],[-1.54,.822,.328],[-1.05,.988,.464],[-.55,1.095,.556],[-.18,1.138,.593],[.25,1.107,.628],[.54,1.014,.647],[1,.802,.645],[1.26,.607,.604]],roof:[3,5]},
 laferrari:{base:2.65,ax:-.07,tyre:.352,rim:5,dbl:true,seat:.02,bow:.282,
  body:[[-2.24,.664,.671,.84],[-2.04,.69,.747,.976],[-1.51,.724,.827,1.014],[-1.18,.756,.831,.993],[-.79,.75,.784,.949],[-.37,.7,.686,.881],[.29,.667,.665,.909],[.86,.651,.723,.955],[1.25,.601,.788,.994],[1.57,.543,.746,.993],[1.97,.439,.608,.955],[2.21,.391,.435,.913],[2.36,.342,.328,.843]],
  glass:[[-1.83,.706,.294],[-1.33,.848,.397],[-.83,1.038,.631],[-.51,1.076,.704],[-.33,1.09,.714],[.27,1.067,.737],[.44,1.011,.755],[.87,.813,.727],[1.13,.608,.607]],roof:[3,5],open:true},
 chiron:{base:2.71,ax:.01,tyre:.357,rim:5,dbl:true,seat:-.09,bow:.224,
  body:[[-2.29,.675,.646,.885],[-2.13,.731,.747,.988],[-1.87,.754,.819,1.012],[-1.32,.798,.875,1.032],[-.94,.792,.893,1.018],[-.55,.745,.826,.973],[.17,.748,.732,.948],[.72,.707,.757,.975],[1.37,.66,.827,1.015],[1.83,.61,.738,.995],[2.14,.556,.571,.954],[2.34,.53,.41,.861]],
  glass:[[-.74,.831,.62],[-.54,1.059,.678],[-.38,1.135,.691],[-.31,1.169,.706],[.28,1.164,.735],[.423,1.121,.758],[.749,.93,.765],[1.09,.663,.699]],roof:[3,4],open:true},
 jesko:{base:2.7,ax:.017,tyre:.351,rim:5,seat:-.02,bow:.266,
  body:[[-2.373,.656,.677,.872],[-2.21,.702,.736,.944],[-2.03,.675,.754,.987],[-1.57,.762,.859,1.03],[-1.25,.774,.823,1.031],[-.912,.79,.788,.975],[-.43,.741,.727,.946],[.224,.71,.708,.936],[.828,.679,.732,.968],[1.37,.592,.772,.998],[1.74,.491,.681,.983],[2.08,.369,.512,.949],[2.31,.318,.343,.893]],
  glass:[[-2.17,.693,.21],[-1.47,.883,.405],[-.969,1.01,.637],[-.63,1.165,.717],[-.16,1.192,.775],[.279,1.126,.797],[.593,.999,.801],[.968,.792,.797],[1.16,.623,.656]],roof:[3,5]},
 gt3rs:{base:2.507,ax:-.127,tyre:.351,rim:10,gt:true,seat:-.11,bow:.136,
  body:[[-2.195,.757,.706,.912],[-2.05,.804,.818,.983],[-1.75,.852,.912,1.009],[-1.29,.813,.897,1.015],[-.894,.79,.861,.94],[-.539,.775,.782,.886],[.18,.763,.764,.877],[.706,.731,.79,.911],[1.122,.686,.845,.955],[1.48,.637,.856,.953],[1.71,.595,.833,.947],[1.886,.568,.714,.94],[2.038,.546,.555,.925],[2.144,.528,.508,.908],[2.229,.51,.461,.872]],
  glass:[[-1.99,.801,.532],[-1.65,.998,.602],[-1.264,1.147,.676],[-.855,1.263,.714],[-.516,1.308,.743],[-.056,1.293,.743],[.243,1.233,.747],[.562,1.051,.769],[1.015,.69,.734]],roof:[3,6]},
 svj:{base:2.7,ax:-.04,tyre:.352,rim:7,dbl:true,seat:-.03,bow:.256,
  body:[[-2.35,.649,.646,.992],[-2.07,.718,.747,1.029],[-1.48,.783,.838,1.062],[-.967,.81,.821,1.023],[-.573,.783,.752,.973],[.235,.71,.696,.946],[.814,.636,.742,.998],[1.29,.568,.769,1.02],[1.61,.542,.739,1.008],[1.996,.487,.62,1.004],[2.233,.443,.477,.987],[2.424,.387,.42,.964]],
  glass:[[-1.913,.747,.489],[-1.54,.86,.612],[-1,.993,.681],[-.64,1.112,.743],[-.22,1.13,.766],[.175,1.106,.79],[.71,.896,.823],[1.257,.59,.765]],roof:[3,5]},
 valkyrie:{base:2.77,ax:-.045,tyre:.338,rim:8,seat:.097,bow:.31,
  body:[[-2.176,.531,.504,.856],[-1.984,.593,.631,.921],[-1.455,.66,.801,1],[-1.18,.693,.769,.995],[-.861,.623,.654,.917],[-.455,.513,.502,.766],[.319,.463,.482,.742],[.84,.461,.613,.895],[1.352,.427,.753,.983],[1.643,.375,.693,.981],[2.031,.309,.45,.94],[2.234,.266,.244,.85]],
  glass:[[-1.877,.621,.173],[-1.339,.806,.266],[-.853,.953,.382],[-.438,1.043,.478],[-.074,1.069,.536],[.235,1.045,.534],[.738,.803,.516],[1.131,.439,.477]],roof:[3,5]}
};
function roadCar(id,L){
  const o=roadProfiles[id],p=o.body,back=p[0][0],front=p.at(-1)[0];
  const speed=id==='m720s',aperta=id==='laferrari',bug=id==='chiron',jesko=id==='jesko',
    porsche=id==='gt3rs',lambo=id==='svj',valk=id==='valkyrie',
    bmw=id==='m4gt3',z06=id==='z06gt3',f80=id==='f80',rb=id==='rb17',solus=id==='solus',proto=o.proto;
  const M=paint(L.m),A=PH(L.a),D=carbon,G=new THREE.MeshStandardMaterial({color:0x122234,transparent:true,opacity:o.open?.55:.72,
    depthWrite:false,side:THREE.DoubleSide,metalness:.27,roughness:.18,envMap:reflection,envMapIntensity:.73});
  const g=new THREE.Group(),body=new THREE.Group();
  g.add(body);
  const c={g,body,M,D,A,G,wheels:[],pivots:[],cockpitHide:[]};
  const ball=(pos,size,mat)=>oval(body,pos,size,mat);
  const draw=(pts,w,mat)=>tube(body,pts,w,mat);
  const skin=(rows,mat,uv)=>panel(body,rows,mat,uv);
  const fx=o.ax+o.base/2,rx=o.ax-o.base/2;
  const profile=(data,col)=>{const a=data.map(q=>[q[0],q[col]]);return x=>evalProfile(a,x)};
  const deck=profile(p,1),crown=profile(p,2),width=profile(p,3);
  const axles=[[fx,o.tyre],[rx,o.tyre+.012]],xs=seq(76,t=>back+(front-back)*t);
  const rim=PH(solus?0xef6c0e:jesko||bmw||rb||f80||z06?0x17191f:porsche?0x404451:aperta?0x18191b:speed?0x83858a:0x393a43,{shininess:108,specular:0x4e525a});
  for(const [x,r] of axles){
    const rear=x===rx,w=rear?.326:.264;
    xs.push(...seq(32,t=>x-(r+.02)*Math.cos(t*Math.PI)),x-r-.021,x+r+.021);
    for(const s of [-1,1]){
      const pivot=new THREE.Group();
      pivot.position.set(x,r,s*(width(x)-w/2-.032));g.add(pivot);
      const wh=wheel(r,w,s,{rim,cup:o.gt||proto||valk,capFront:speed&&!rear,fixedCover:speed&&!rear,n:o.rim,dbl:o.dbl,sweep:bug?.176:0,
        brand:bmw?'PIRELLI':porsche?'MICHELIN':z06?'GOODYEAR':null,slick:!!(o.gt||proto),
        cap:aperta?A:metal,cal:aperta||speed||z06?tail:A});
      wh.spin.userData={r,rear};pivot.add(wh.spin,wh.cal);c.wheels.push(wh.spin);
      if(!rear)c.pivots.push(pivot);
    }
  }
  xs.sort((a,b)=>a-b);
  const stations=xs.filter((x,i)=>!i||x-xs[i-1]>.0001);
  const mix=(a,b,t)=>a+(b-a)*t,cl=t=>Math.min(1,Math.max(0,t));
  const smooth=t=>cl(t)**2*(3-2*cl(t));
  const arch=x=>Math.max(.113,...axles.map(([a,r])=>Math.abs(x-a)>r+.02001?0:r+Math.sqrt(Math.max(0,(r+.02)**2-(x-a)**2))));
  const endBlend=x=>Math.max(smooth((x-front+.58)/.58),smooth((back+.53-x)/.53));
  const sill=x=>Math.max(arch(x),speed?.12+.302*cl((rx-x-.346)/.595):valk?.121+.271*smooth(1-Math.abs(x)*.91):.122+.026*endBlend(x));
  const endX=(x,t)=>x-o.bow*t**(lambo?1.18:2.6)*smooth((x-front+.59)/.59)+
    (speed?.164:.145)*t*t*smooth((back+.55-x)/.55);
  const top=(x,z,h=0)=>{
    const t=Math.abs(z)/width(x),y=deck(x),f=crown(x);
    const ridge=f80?cl((t-.497)/.22):lambo?cl((t-.5)/.26):smooth((t-(valk?.51:porsche?.434:.31))/(valk?.235:porsche?.356:.49));
    const dip=(valk?.166:aperta?.038:bug?.032:.014)*Math.sin(Math.PI*cl(t/.793))**4;
    const roll=lambo?.053*cl((t-.88)/.12):.053*cl((t-.79)/.21)**2;
    return [endX(x,t),mix(y,f,ridge)-dip-roll+h,z];
  };
  const sideZ=(x,y)=>{
    const b=crown(x)-.054,t=cl((b-y)/Math.max(.001,b-.121));
    const door=smooth(Math.min(fx-x-.353,x-rx-.369)*2.9);
    return width(x)-(.015+.063*door+((porsche||lambo)?.018:.086)*endBlend(x))*smooth(t)
      -door*(valk?.225:proto?.18:f80?.113:lambo?.079:.068)*Math.sin(t*3.14)**2+.018*Math.sin(t*Math.PI)*(1-door);
  };
  const flank=(s,x,y,d=0)=>{
    const tuck=smooth((x-front+.564)/.55)-smooth((back+.544-x)/.55);
    return [endX(x,1)-tuck*(x<0&&speed?.36:(porsche||lambo)?.042:.126)*cl((crown(x)-.053-y)*2.42)**2,y,s*(sideZ(x,y)+d)];
  };
  const wiper=ink,wingBlue=bmw?PH(0x0869cd):null,navy=bmw?PH(0x023493):null,maroon=bmw?PH(0xb20b1d):null;
  const topStrip=(s,rows,mat,h=.008)=>skin(rows.map(([x,a,b])=>seq(5,t=>top(x,s*mix(a,b,t),h))),mat);
  function sideStrip(s,rows,mat,offset=.007){
    return skin(rows.map(([x,a,b])=>seq(5,t=>flank(s,x,mix(a,b,t),offset))),mat);
  }
  const wind=o.glass,roof=profile(wind,1),gw=profile(wind,2),left=wind[o.roof[0]][0],right=wind[o.roof[1]][0];
  const glassPt=(x,t,s)=>{
    const belt=deck(x)-.064,base=gw(x)*1.026,topY=roof(x);
    return [x-(x>right?.291*smooth((x-right)/(wind.at(-1)[0]-right)):0)*t*t,
      mix(belt,topY,Math.sqrt(Math.max(0,1-t**(lambo||bmw?6:proto?2.52:speed||jesko||f80?3.55:4)))),s*t*base];
  };
  // The opening between the belt rails is real. The roadsters have no lid or side windows.

  const cut=x=>x>=left-.11&&x<right+.394?(proto?.357:valk?.439:.622):0;
  stations.push(left-.112,left-.11,right+.392,right+.395);stations.sort((a,b)=>a-b);
  for(const s of [-1,1]){
    const bodyRows=stations.map(x=>{
      const w=width(x),low=sill(x),f=crown(x);
      const row=[0,.19,.37,.49,.608,.719,.794,.855,.917,.955].map(t=>top(x,s*mix(cut(x),w*.955,t/.955)));
      const z=endX(x,1),shoulder=Math.max(f-.053,low+.002);
      row.push([mix(row.at(-1)[0],z,.56),Math.max(f-.035,low),s*w*.985],[z,shoulder,s*w]);
      for(const t of [.16,.35,.55,.75,.89,1]){
        const y=mix(shoulder,low,t);
        row.push(flank(s,x,y));
      }
      row.push(flank(s,x,low-.007,-.054));
      return row;
    });
    if(proto)prototypeBody(s);
    else if(o.gt){
      // Planar side projection in metres keeps the type upright across curved panels.
      const wrap=raceWrap(s);
      skin(bodyRows,wrap,(u,v)=>{
        const row=bodyRows[Math.round(u*(bodyRows.length-1))],p=row[Math.round(v*(row.length-1))];
        return [(p[0]*s+2.56)/5.12,p[1]];
      }).castShadow=true;
    }else skin(bodyRows,M).castShadow=true;
    // Fold the sill back into the floor, including the open Valkyrie throat.
    if(!proto)skin(bodyRows.map((row,i)=>{
      const x=stations[i],a=row.at(-1),z=valk?.35:.61;
      return [a,[a[0],a[1]-.012,s*(Math.abs(a[2])-.026)],
        [x,Math.max(.117,a[1]-(valk?.047:.095)),s*z]];
    }).filter((row,i)=>stations[i]>rx+o.tyre+.04&&stations[i]<fx-o.tyre-.04),D);
    for(const [ax,r] of axles){
      const arc=seq(28,t=>[ax+(r+.02)*Math.cos(t*Math.PI),r+(r+.02)*Math.sin(t*Math.PI)]);
      arc.unshift([ax+r+.02,.115]);arc.push([ax-r-.02,.115]);
      skin(arc.map(([x,y])=>[flank(s,x,y,-.012),flank(s,x,y,-.34)]),ink);
      if(!lambo&&!o.gt&&!proto){
        skin(arc.map(([x,y])=>{
          const scale=1.052,u=ax+(x-ax)*scale,h=r+(y-r)*scale;
          return [flank(s,x,y,-.019),flank(s,x,y,.005),flank(s,u,h,.004)];
        }),M);
      }
      if(o.gt||lambo||proto)skin(arc.map(([x,y])=>[[x,y,s*width(x)],[x+(x-ax)*.036,y+(y-r)*.036,s*(width(x)+.004)]]),o.gt?carbon:M);
    }
    const sillXs=seq(16,t=>mix(rx+.39,fx-.38,t));
    if(!valk&&!proto)skin(sillXs.map(x=>[[x,sill(x)+.027,s*(width(x)-.065)],[x,.108,s*width(x)],[x,.082,s*(width(x)+.012)],[x,.076,s*.61]]),D);
    const rear=wind[0][0],nose=wind.at(-1)[0];
    const glass=(x0,x1,a,b,mat,n=12)=>skin(seq(n,t=>seq(10,j=>glassPt(mix(x0,x1,t),mix(a,b,Math.sin(j*Math.PI/2)),s))),mat);
    glass(right,nose,0,1,G);
    const edge=lambo?.845:porsche?.744:.772;
    if(!o.open){
      glass(rear,left,0,.7,speed||jesko||porsche||bmw||z06||f80?screen:M);
      if(jesko||f80)for(let j=0;j<6;j++){
        const x=mix(rear+.09,left-.202,j/7);
        draw(seq(9,t=>glassPt(x,t*.68,s).map((v,k)=>k===1?v+.012:v)),.014,D);
      }
      glass(rear,left,.7,1,speed?screen:M);
      const lid=glass(left,right,0,edge,speed||valk||f80||porsche?carbon:M,20);
      lid.userData.canopy=true;
      const lidStart=body.children.length-1;
      if(jesko){
        skin(seq(20,u=>seq(8,v=>glassPt(mix(left,right,u),.29*v,s).map((n,k)=>k===1?n+.006:n))),carbon);
        draw(seq(14,u=>glassPt(mix(left,right,u),.009,s).map((n,k)=>k===1?n+.01:n)),.005,M);
      }
      if(o.gt||speed||lambo){
        const start=left-(porsche?.59:bmw?.812:speed?.621:.374);
        const edgePts=seq(9,t=>glassPt(mix(start,left,t),.969-.143*t,s));
        skin(seq(10,t=>seq(6,u=>glassPt(mix(start,left,t),mix(.955-.165*t,1,u),s).map((v,k)=>k===2?v+s*.008:v))),screen);
        draw(edgePts,.013,ink);
      }
      glass(left,right,edge,1,G);
      draw(seq(10,t=>glassPt(mix(left,right,t),edge,s)),.017,ink);
      if(bmw){
        for(let i=0;i<6;i++)for(let j=0;j<4;j++){
          if(i>2+j%2)continue;
          const col=s<0&&j>1?A:(i+2*j)%3===0?navy:wingBlue;
          skin(seq(4,t=>seq(4,u=>{
            const p=glassPt(mix(left,right,(i+t)/6),edge*(j+u)/4,s);
            p[1]+=.007;return p;
          })),col);
        }
      }
      if(jesko)tagExterior(body,lidStart,'hardtop');
      draw(seq(8,t=>glassPt(left,mix(edge,1,Math.sin(t*Math.PI/2)),s)),.028,speed?ink:M);
    }else{
      glass(left-.095,left,0,1,D,3);
      glass(right-.041,right,0,1,ink,3).userData.canopy=true;
      skin(seq(10,t=>{const x=mix(left-.12,right+.401,t);return [[x,deck(x)+.017,s*.654],[x,deck(x),s*.62],[x,.329,s*.574]]}),ink);
      skin([[-.58,.359],[-.58,.736],[-.41,.946]].map(([x,y])=>[[x,y,0],[x,y,s*.634]]),D);
    }
    const header=body.children.length;
    if(o.gt||lambo||f80){
      // These coupes have a diagonal pillar between the screen and the door glass.
      const pillar=seq(12,t=>glassPt(mix(right-.03,nose-.061,t),mix(edge-.012,.996,t),s));
      draw(seq(10,t=>glassPt(right,t*edge,s)),.018,ink);
      draw(pillar,.04,ink);
      draw(pillar.map(([x,y,z])=>[x+.021,y+.015,z+s*.012]),.031,M);
    }else draw(seq(10,t=>glassPt(right,Math.sin(t*Math.PI/2),s)),.018,ink);
    body.children[header].userData.canopy=true;
    draw(seq(12,t=>glassPt(mix(right,nose,t),.981,s)),(porsche||lambo)?.018:.023,ink);
    draw(seq(10,t=>glassPt(nose-.026,t,s)),.016,ink);
    if(speed){
      // The stalk and camera follow the door shoulder, below the window.
      const anchor=flank(s,.448,.654);
      draw([anchor,[.451,.701,s*.954],[.429,.733,s*1.006]],.018,D);
      ball([.42,.731,s*1.009],[.061,.024,.043],M);
      ball([.367,.731,s*1.009],[.01,.017,.022],screen);
    }else if(!porsche&&!solus){
      const podStart=body.children.length;
      const x=rb?.951:valk?.69:.555,z=width(x);
      const y=crown(x)+(porsche?.102:.139);
      draw([[x,y-.143,s*(z-.115)],[x-.019,y-.066,s*z],[x-.038,y,s*(z+.043)]],.017,D);
      ball([x-.073,y+.018,s*(z+.056)],rb?[.079,.025,.049]:[.114,.049,.103],lambo||f80||rb?D:M);
      if(!rb)ball([x-.156,y+.017,s*(z+.058)],[.027,.035,.088],graphite);
      tagExterior(body,podStart,'pod');
    }
    if(proto)continue;
    // Door shut lines and rocker blades follow the waisted sections.
    const shut=[[.713,.658],[.776,.509],[.676,.258],[.47,.187],[-.265,.187],[-.474,.235],[-.587,.424],[-.573,.681]];
    if(!proto)draw(shut.map(([x,y])=>flank(s,x,Math.min(y,crown(x)-.065),.004)),.0035,ink);
    if(!valk&&!proto&&!z06)ball(flank(s,-.389,.593,.006),[.061,.012,.012],speed?M:graphite);
    const seam=seq(18,t=>top(mix(1.044,front-.119,t),s*(.5+.039*Math.sin(4*t)-.132*t**5),.007));
    draw(seam,.0036,wiper);
    draw(seq(7,t=>top(front-.119+.023*(1-t*t),s*t*.338,.007)),.0036,wiper);
  }
  // Bucket seats, harnesses, instrument binnacle and a centre driving position on the Speedtail.
  const seatZ=speed||solus?0:valk||rb?-.224:-.303,trim=bug?A:aperta||jesko?M:graphite;
  for(const z of solus||o.gt?[seatZ]:speed?[-.398,0,.398]:[seatZ,-seatZ]){
    const x=o.seat-(speed&&z?.18:0);
    ball([x-.204,.633,z],[.103,.313,.192],ink).rotation.z=.27;
    ball([x-.269,.905,z],[.067,.111,.122],trim);
    for(const s of [-1,1]){
      if(jesko)draw([[x-.048,.55,z+s*.149],[x-.066,.693,z+s*.148],[x-.134,.815,z+s*.142],[x-.206,.883,z+s*.105]],.003,A);
      ball([x-.138,.61,z+s*.155],[.097,.208,.036],trim).rotation.z=.237;
      draw([[x-.206,.865,z+s*.065],[x-.099,.687,z+s*.078],[x-.081,.501,z+s*.069]],.014,graphite);
    }
  }
  ball([.628,proto?.507:.62,0],[.223,.117,proto?.422:.676],ink);
  if(!o.open&&!proto)for(const s of [-1,1]){
    skin(seq(10,t=>{const x=mix(left-.119,right+.406,t);
      return [[x,deck(x)+.007,s*(valk?.457:.639)],[x,deck(x),s*(valk?.42:.61)],[x,.285,s*.417]]}),ink);
  }
  c.helmet=ball([o.seat-.05,roof(o.seat)-.175,seatZ],[.124,.132,.124],helmMat);
  c.visor=ball([o.seat+.021,roof(o.seat)-.164,seatZ],[.081,.048,.119],visorMat);
  box(front-back-.753,.045,proto?.626:valk?.78:1.34,ink,(front+back)*.5,.126,0,body);

  // Return panels curve around the corners. Intake rims, lights and the floor
  // are sampled from the same sections so none sit on a flat decal plane.
  const face=(f,z,y,d=0)=>{
    const x=f?front:back,t=Math.abs(z)/width(x);
    const recess=cl((top(x,z)[1]-y)*2.42);
    const roll=(f?(speed?.048:.035):.018)*Math.sin(Math.PI*cl((top(x,z)[1]-y)*4));
    return [endX(x,t)+(f?1:-1)*(d-((porsche||lambo)?.042:!f&&speed?.36:.126)*recess**2+roll*(1-t**3)),y,z+(sideZ(x,y)-width(x))*Math.sign(z)*t**4];
  };
  const band=(f,s,rows,mat,d=.013)=>{
    const points=rows.slice(1).flatMap(([z,a,b],i)=>{
      const [q,l,h]=rows[i],n=Math.ceil(Math.abs(q-z)/.06)||1;
      return seq(n,t=>[mix(q,z,t),mix(l,a,t),mix(h,b,t)]).slice(0,-1);
    });
    points.push(rows.at(-1));
    return skin(points.map(([z,a,b])=>seq(5,t=>face(f,s*z,mix(a,b,t),d))),mat);
  };
  const led=(f,s,pts,r,mat=tail)=>draw(pts.map(([z,y])=>face(f,s*z,y,.039)),r,mat);
  for(const f of [true,false]){
    const x=f?front:back,w=width(x);
    skin(seq(36,t=>{
      const z=(2*t-1)*w,y=top(x,z)[1];
      const floor=proto?Math.min(y-.015,.159+.45*Math.abs(z)):valk?.109+(f?.091:.255)*Math.sin(Math.PI*cl((Math.abs(z)-.164)/.667))**.65:.109;
      return [top(x,z),...seq(9,u=>face(f,z,mix(y,floor,u)))];
    }),f||aperta||bug||o.gt||jesko||f80?M:carbon);
    skin(seq(30,t=>{
      const z=(t*2-1)*w*1.018,y=.078+.034*(z/w)**2;
      return [face(f,z,y+.037,-.27),face(f,z,y+.026,f?.096:.014),face(f,z,y,f?.104:.008),face(f,z,y-.012,-.233)];
    }),D);
    // The return uses the same shoulder and sill contours as the flank.
    for(const s of [-1,1]){
      if(proto)continue;
      const lipX=f?fx+.377:rx-.398;
      skin(seq(18,t=>{
        const a=mix(lipX,x,t),h=sill(a);
        return [flank(s,a,h,.003),flank(s,a,h-.025,.008),flank(s,a,h-.038,-.072)];
      }),speed&&!f?M:D);
    }
  }
  // Composite ink over the physical paint in the same draw. Transparent texels
  // reveal the body colour so the Corvette needs no per-colour texture copies.
  function decalPaint(map){
    const material=paint(L.m);
    material.map=map;
    material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        vec4 decal = mapTexelToLinear(texture2D(map, vUv));
        diffuseColor.rgb = mix(diffuseColor.rgb, decal.rgb, decal.a);
      `);
    };
    return material;
  }
  // Original race graphics. The canvas is packed once at build time per flank.
  function raceWrap(s){
    const map=texture(2048,400,g=>{
      const dark='#101520',white='#f4f6ff',blue='#1676d7',red='#ed1526';
      const X=x=>1024+400*s*x,Y=y=>400*(1-y);
      function block(x,y,w,h,col){
        g.fillStyle=col;g.fillRect(X(x)-200*w,Y(y)-200*h,w*400,h*400);
      }
      function label(title,x,y,w,h,col=white){
        g.fillStyle=col;g.textAlign='center';g.textBaseline='middle';
        g.font='italic 900 '+h*400+'px Arial';g.fillText(title,X(x),Y(y),w*400);
      }
      function polygon(points,col){
        g.beginPath();for(const [x,y] of points)g.lineTo(X(x),Y(y));
        g.closePath();g.fillStyle=col;g.fill();
      }
      if(!z06){g.fillStyle=L.m;g.fillRect(0,0,2048,400)}
      if(porsche){
        for(const [offset,col] of [[.24,dark],[.21,blue],[.055,dark],[.027,red]]){
          polygon([[1.85,.91],[1.31+offset,.83],[.73+offset,.69],[.592+offset,.13],[-.139-offset,.13],
            [-.386-offset,.693],[-1.227-offset,.889],[-1.663,.955],[.674,.97]],col);
        }
        label('911',.174,.49,.56,.378);
        block(.028,.185,1.43,.101,dark);label('P O R S C H E',.028,.18,1.21,.105);
        label('Mobil 1',-.87,.284,.195,.048,dark);
      }else if(bmw){
        // The two sides have different transitions between carbon, alpine white and red.
        const blues=['#032773','#043993','#004dc2','#0869dc','#158af8','#2ba9fd'];
        for(let j=0;j<11;j++)for(let i=-16;i<17;i++){
          const x=i*.158,y=j*.093,k=(j*37+i*i*7+13*i+11)%19;
          const shade=Math.min(5,Math.max(0,Math.floor(y*6)+(k%3)-2));
          const col=x>1.19+.43*y?(s<0?dark:white):
            x>.81+.32*y?white:s>0&&x<-.72-.47*y||s<0&&x>.176&&y>.38+.12*x?
            ['#bf0c20',red,'#fe2434'][Math.abs(k%3)]:blues[shade];
          block(x+(k%4)*.014,y,.246,.114,col);
        }
        block(.496,.445,.461,.472,dark);
        block(.496,.556,.449,.004,white);block(.496,.301,.449,.004,white);
        label('bmw-m.com',.496,.619,.325,.046);label('1',.496,.431,.312,.263);
        label('M4 GT3',.496,.256,.287,.046,red);
        block(-.19,.161,1.365,.104,dark);label('/// M Motorsport',-.385,.16,.515,.05);
      }else{
        block(-.777,.451,.435,.414,dark);block(-.777,.451,.411,.39,'#00864c');
        label('33',-.777,.431,.382,.378);
        block(.707,.432,.383,.376,dark);
        label('LM',.706,.493,.279,.129,'#53ff69');label('GT3',.706,.353,.315,.136,'#53ff69');
        label('Keating',.176,.491,.615,.193,dark);
        label('CHEVROLET',.16,.392,.315,.05,dark);
        label('GOODYEAR',.165,.216,.48,.066,dark);
        label('DHL',.708,.683,.299,.084,'#b41c29');
        label('TF SPORT',-.693,.728,.396,.053,dark);
        for(const [r,col] of [[1,'#d13872'],[.89,white]]){
          g.fillStyle=col;g.beginPath();g.ellipse(X(-1.52),Y(.793),96*r,23*r,-s*.092,0,Math.PI*2);g.fill();
        }
        label("Wynn's",-1.52,.79,.395,.096,dark);
        label('GOODYEAR',1.932,.458,.285,.05,dark);
      }
    });
    return z06?decalPaint(map):PH(0xffffff,{map,shininess:92,specular:0x353740});
  }
  function marking(label,base,colour,at,aspect=5){
    const print=texture(768,144,ctx=>{
      if(base){ctx.fillStyle=base;ctx.fillRect(0,0,768,144)}
      ctx.textAlign='center';ctx.fillStyle=colour;ctx.font='italic 900 103px Arial';
      ctx.fillText(label,384,110,724);
    });
    const mat=base===null?decalPaint(print):PH(0xffffff,{map:print,alphaTest:.4});
    return skin(seq(Math.ceil(4*aspect),t=>seq(5,u=>at(t,u))),mat,(t,u)=>[t,u]);
  }
  function touringWing(){
    const x=porsche?-2.158:bmw?-2.197:-2.237,h=porsche?1.221:bmw?1.257:1.144;
    const span=porsche?.989:.975;
    const profile=(z,t)=>[x+.33*(t-.5)+.053*z*z,h+.073*(t-.73)**2+.025*z*z,z*span];
    for(const s of [-1,1]){
      const w=s*(porsche?.407:bmw?.525:.603);
      const mount=porsche?[[x+.37,.793],[x+.187,h],[x+.048,h],[x+.272,.757]]:
        [[x+.437,deck(x+.42)],[x+.34,h-.064],[x+.177,h+.097],[x-.036,h+.062],[x-.027,h],[x+.14,h+.038],[x+.237,h-.074],[x+.306,deck(x+.306)]];
      skin(mount.map(([a,b])=>[[a,b,w-.014],[a,b,w+.014]]),D);
      for(const k of [-1,1])plate(body,mount.map(([a,b])=>[a,b,w+.014*k]),porsche?A:D);
      const ends=[[-.219,-.089],[-.166,.131],[.145,.094],[.193,.03],[.127,-.124],[-.146,-.14]];
      plate(body,ends.map(([a,b])=>[x+a+.04,h+b,span*s]),bmw?D:M);
      if(bmw)skin(seq(10,t=>seq(6,v=>profile(s*t,v))),s>0?A:wingBlue);
    }
    skin(seq(28,t=>seq(8,u=>{const q=profile(t*2-1,u);q[1]-=.023;return q})),porsche?A:D);
    marking(porsche?'P O R S C H E':bmw?'/// M Motorsport':'TF SPORT',bmw?'transparent':'#16191f','#fafafa',
      (t,u)=>{const v=profile(2*t-1,u);v[1]+=.006;return v});
    const banner=marking(porsche?'P O R S C H E':bmw?'/// M Motorsport':'C O R V E T T E',
      z06?null:'#0b0f17',z06?'#181719':'#ffffff',(t,u)=>{
        const z=1-t*2,p=glassPt(right+.032+.172*(1-u),Math.abs(z)*.813,Math.sign(z));
        p[1]+=.012;return p;
      },8);
    c.cockpitHide.push(banner);
    draw([[wind.at(-1)[0]-.045,deck(wind.at(-1)[0])+.018,0],
      ...seq(9,u=>glassPt(mix(wind.at(-1)[0]-.08,right+.093,u),.067*u,1).map((n,k)=>k===1?n+.021:n))],.009,ink);
    if(z06){
      for(const z of [-.13,.07,.18])draw([[-.29,1.21,z],[-.323,1.269+z*.097,z]],.004,D);
      marking('33','#077a44','#fff',(t,u)=>top(1.867-.39*u,.704-.34*t,.03),1);
      marking("Wynn's",'#11131a','#fff',(t,u)=>top(1.636-.239*u,(.5-t)*.635,.029));
    }
    if(bmw){
      const roundel=texture(128,128,ctx=>{
        for(let j=0;j<4;j++){
          ctx.beginPath();ctx.moveTo(64,64);ctx.arc(64,64,55,j*Math.PI/2,(j+1)*Math.PI/2);
          ctx.fillStyle=j%2?'#fff':'#0084e7';ctx.fill();
        }
        ctx.strokeStyle='#101217';ctx.lineWidth=19;ctx.beginPath();ctx.arc(64,64,54,0,Math.PI*2);ctx.stroke();
      });
      const badgeMat=PH(0xffffff,{map:roundel,alphaTest:.45});
      for(const f of [true,false])skin(seq(6,t=>seq(4,u=>face(f,(t-.5)*.091,(f?.652:.788)+(u-.5)*.082,.036))),badgeMat,(t,u)=>[t,u]);
    }
  }
  // Both single-canopy prototypes have a narrow central tub and separate arches.
  // Do not bridge the space between the lower suspension and the wheel pods.
  function prototypeBody(s){
    skin(stations.map(x=>{
      const w=(solus?.454:.498)+.09*Math.cos(x*2.44);
      const from=Math.min(w-.01,cut(x));
      const trough=.155+smooth(1-Math.abs(x)*.86)*.13;
      return [...seq(11,t=>{
        const z=mix(from,w,t);
        return [endX(x,z/width(x)),deck(x)-.054*(z/w)**2,s*z];
      }),[x,deck(x)-.12,s*(w+.043)],[x,trough,s*w],[x,.136,s*.29]];
    }),M).castShadow=true;
    for(const [ax,r] of axles){
      const aft=ax<0, start=aft?back:ax-.632,end=aft?ax+.732:front;
      const shell=stations.filter(x=>x>=start&&x<=end);
      skin(shell.map(x=>{
        const u=Math.abs(x-ax),w=width(x),low=arch(x),h=Math.max(low+.047,crown(x));
        const inner=.575+.045*Math.cos(u*5);
        const lip=mix(.126,h-.038,smooth((u-.41)*4));
        return [[x,lip,s*inner],...seq(14,t=>{
          const z=mix(inner,w,t);return [endX(x,z/w),h-.047*(t*2-1)**2,s*z];
        }),[endX(x,1),low,s*w],[endX(x,1),low-.012,s*(w-.045)]];
      }),M).castShadow=true;
      skin(shell.map(x=>{
        const h=crown(x);
        return [top(x,s*.435),[x,h-.082,s*.585],[x,h-.056,s*.69]];
      }),M);
      for(const y of [.205,.414])for(const sign of [-1,1])
        draw([[ax+sign*.303,y,s*.33],[ax,y+.02,s*.75]],.016,D);
    }
    // Venturi floor, raised trailing lip and undercut side pods.
    skin(seq(30,t=>{
      const x=mix(rx+.29,fx-.324,t),w=.943-.083*Math.sin(Math.PI*t);
      return [[x,.11,s*.284],[x,.062,s*w],[x,.114,s*(w+.018)],[x,.139,s*(w-.066)]];
    }),D);
    skin(seq(21,t=>{
      const x=-1.23+1.82*t,z=.915-.264*t**3,h=.59+.072*Math.cos(t*5.1);
      return [[x,deck(x)-.017,s*.372],[x,h+.055,s*(z-.078)],[x,h,s*z],
        [x,h-.154,s*(z-.134)],[x,.214,s*(z-.223)],[x,.134,s*.448]];
    }),M);
    if(rb)for(let j=0;j<5;j++){
      const x=-.839+j*.163;
      skin(seq(11,t=>[0,1].map(k=>{
        const a=x+.061*t+.076*k*Math.sqrt(Math.sin(Math.PI*t)),u=(a+1.23)/1.82;
        return [a,.59+.072*Math.cos(5.1*u)-.154*(1-t),s*(.938-.264*u**3-.134*(1-t))];
      })),ink);
    }
    if(solus){
      skin(seq(17,t=>{
        const x=-.8+1.42*t,z=.915-.264*((x+1.23)/1.82)**3;
        return [[x,.201,s*(z-.202)],[x,.223+.133*t,s*(z-.179+.124*t)]];
      }),A);
      draw(seq(16,t=>{const x=mix(.954,2.47,t);return [endX(x,.603),crown(x)-.022,s*.628]}),.012,A);
    }
  }
  function prototypeAero(){
    const scoop=rb?1.198:1.173;
    const duct=[[-2.213,.698,.046],[-1.827,.84,.09],[-1.235,.987,.124],[-.71,1.114,.154],[-.363,scoop,.165],[-.19,scoop,.162]];
    skin(duct.map(([x,h,w])=>seq(16,t=>[x,h-.108+.108*Math.sin(t*Math.PI),w*Math.cos(t*Math.PI)])),rb?D:M);
    ball([-.194,scoop-.062,0],[.046,.078,.161],A);
    ball([-.155,scoop-.062,0],[.033,.062,.127],ink);
    const y=rb?.883:.986;
    skin(seq(44,t=>{
      const z=t*2-1,h=y-.045*Math.cos(z*5)+.123*z**8,x=-2.31+.149*z*z;
      return [[x-.137,h+.039,z],[x,h,z],[x+.126,h+.007,z],[x,h-.031,z],[x-.137,h+.022,z]];
    }),rb?D:A);
    for(const s of [-1,1]){
      plate(body,[[-2.39,.203,s],[-2.32,y+.085,s],[-2.08,y+.079,s],[-2.034,.599,s],[-2.21,.172,s]],D);
      draw([[-1.95,.678,s*.64],[-2.064,.71,s*.657],[-2.349,y+.05,s*.68]],.026,rb?D:M);
      const lip=[[.166,.082],[.194,.431],[.295,.508],[.649,.484],[.808,.428],[.921,.134]];
      skin(lip.map(([z,h])=>[[back-.045,h,s*z],[back+.46,h*.81,s*z]]),D);
      skin(lip.map(([z,h])=>[[back-.041,h,s*z],[back+.014,.099,s*z]]),ink);
      draw(lip.map(([z,h])=>[back-.048,h,s*z]),.012,solus?A:graphite);
      exhaust(s*.079,.56,.061);
      if(rb)marking('Red Bull','#091029','#ff2841',(t,u)=>{
        const x=-.829+.614*(s>0?t:1-t);return [x,roof(x)+.005+.105*u,s*.167];
      });
    }
    if(solus){
      skin(seq(30,t=>seq(6,v=>{const x=mix(1.199,front,t);return [x,deck(x)+.009,(v-.5)*.195]})),A);
      skin(seq(24,t=>seq(6,v=>{
        const z=2*v-1,p=glassPt(mix(left,right,t),.23*Math.abs(z),Math.sign(z));
        p[1]+=.011;return p;
      })),A).userData.canopy=true;
    }
  }
  function activeWing(){
    // One pivot animates both supports and the airfoil. Only the exposed span moves.
    const start=body.children.length;
    const airfoil=skin(seq(34,t=>{
      const z=(t*2-1)*.874;
      return [[-.161,.017,z],[0,.001,z],[.136,.024,z],[.014,-.022,z],[-.161,.01,z]];
    }),M);
    airfoil.position.set(-2.146,.815,0);
    c.flap=airfoil;
    for(const s of [-1,1]){
      const post=box(.108,.346,.033,D,0,-.186,s*.42,airfoil);
      post.rotation.z=.34;
    }
    tagExterior(body,start,'activeWing');
  }
  function raceDetails(s,mouth,tailPanel,beam,stripe){
    if(proto){
      const tip=solus?A:D;
      // Splitter, two open inlet channels and an elevated central nose.
      skin(seq(19,t=>{
        const z=t*.946,x=front-.34*t*t;
        return [[x-.34,.095,s*z],[x+.055,.09+.061*t**3,s*z],[x+.067,.069+.062*t**3,s*z],[x-.351,.061,s*z]];
      }),D);
      draw(seq(19,t=>[front+.069-.34*t*t,.087+.061*t**3,s*.946*t]),.01,tip);
      skin(seq(18,t=>{
        const z=t*.61,x=front-.127*t*t;
        return [[x-.39,deck(x-.39)-.018,s*z],[x,.324+.04*t,s*z],[x-.03,.28+.055*t,s*z],
          [x-.329,.241+.079*t,s*z]];
      }),M);
      draw(seq(12,t=>[front-.127*t*t,.312+.04*t,s*.607*t]),.012,tip);
      plate(body,[[front,.29,0],[front+.035,.084,0],[front-.373,.094,0],[front-.398,.317,0]],tip);
      draw([[front-.158,.363,s*.699],[front-.213,.383,s*.749],[front-.294,.404,s*.817]],.007,lamp);
      stripe([[.185,.518],[.555,.534],[.882,.587]],.01);
      if(rb)for(let k=0;k<3;k++){
        const x=1.484+k*.116;
        draw([[x,.552,s*.455],[x,crown(x)-.059,s*.611]],.018,D);
      }
    }else if(bmw){
      // Twin vertical kidneys have rolled edges, horizontal spars and inset slats.
      const contour=[[.029,.158],[.022,.486],[.058,.595],[.127,.628],[.274,.616],[.343,.543],
        [.369,.333],[.319,.207],[.234,.124],[.086,.121],[.029,.158]];
      const path=contour.map(([z,y])=>face(true,s*z,y,.048));
      plate(body,path,ink);draw(path,.014,graphite);
      for(let j=0;j<9;j++){
        const z=.064+j*.03;
        draw([face(true,s*z,.156+.078*(j/9)**3,.055),face(true,s*z,.59-.034*(j/9)**3,.055)],.004,graphite);
      }
      for(const h of [.36,.546])draw(seq(8,t=>face(true,s*(.048+.282*t),h,.07)),.018,D);
      const corner=s>0?wingBlue:A;
      band(true,s,[[.353,.097,.468],[.697,.104,.465],[.922,.134,.468]],corner,.011);
      for(let j=0;j<4;j++)for(let k=0;k<6;k++){
        const z=.362+k*.091,y=.122+j*.082;
        if((k+j*3)%5>1)continue;
        band(true,s,[[z,y,y+.087],[z+.092,y,y+.087]],s>0?navy:maroon,.015);
      }
      mouth([[.306,.117,.13],[.394,.103,.31],[.543,.118,.32],[.618,.116,.149]]);
      mouth([[.625,.39,.411],[.726,.369,.456],[.808,.207,.447],[.883,.209,.396]]);
      if(s<0){
        skin(seq(34,t=>seq(16,u=>{const x=mix(.989,front,t);return top(x,s*u*width(x)*.988,.01)})),D);
        band(true,s,[[.32,.464,.65],[.81,.456,.634],[.925,.428,.568]],D,.014);
      }
      band(true,s,[[.394,.532,.561],[.483,.491,.594],[.756,.486,.62],[.873,.554,.643]],lensGlass,.034);
      const amber=BA(0xffdc39);amber.userData.amber=true;
      for(const z of [.58,.766])led(true,s,[[z,.503],[z+.038,.594],[z+.075,.593]],.012,amber);
      topStrip(s,[[1.152,.205,.594],[1.468,.182,.527],[1.777,.259,.421]],ink,.027);
      for(let j=0;j<9;j++)draw(seq(5,t=>top(1.368+.05*j,s*(.756+.152*t),.024)),.009,D);
      vent(s,[[-1.043,.184,.506],[-.798,.262,.58],[-.634,.551,.558]]);
      tailPanel([[0,.112,.465],[.61,.114,.506],[.874,.166,.518]],D);
      tailPanel([[.243,.733,.78],[.644,.656,.808],[.887,.702,.781]]);
      stripe([[.292,.756],[.641,.761],[.839,.741],[.714,.699],[.571,.701]],.014);
      for(let k=0;k<3;k++)stripe([[.63+.056*k,.697],[.57+.052*k,.759]],.008);
      exhaust(s*.446,.217,.067);
    }else if(z06){
      head(s,[[1.718,.837,.871],[1.874,.717,.903],[2.115,.619,.802],[2.282,.513,.572]]);
      beam([[1.754,.854],[1.918,.778],[2.086,.682],[2.224,.563]],.012);
      for(let j=0;j<3;j++)ball(top(1.892+j*.071,s*(.848-.041*j),.034),[.022,.017,.034],metal);
      mouth([[0,.103,.404],[.394,.109,.414],[.517,.219,.353]]);
      mouth([[.501,.16,.399],[.606,.129,.42],[.854,.126,.438],[.912,.231,.349]],lensGlass);
      for(let i=0;i<3;i++)for(let k=0;k<3;k++)ball(face(true,s*(.65+k*.056),.207+i*.061,.062),[.018,.025,.025],lamp);
      for(let i=0;i<2;i++)draw([[2.26,.135+.07*i,s*.724],[2.141,.144+.061*i,s*.934],[1.953,.242+.078*i,s*.991]],.018,D);
      topStrip(s,[[1.139,0,.423],[1.477,0,.392],[1.72,0,.264]],ink,.022);
      vent(s,[[-.578,.591,.681],[-.438,.358,.644],[-.218,.204,.704],[-.098,.427,.695],[.164,.712,.713]]);
      draw([flank(s,.135,.682,.034),flank(s,-.201,.641,.058),flank(s,-.58,.699,.032)],.028,D);
      tailPanel([[0,.102,.394],[.771,.122,.402],[.913,.175,.281]]);
      tailPanel([[.36,.537,.686],[.779,.479,.719],[.91,.559,.695]]);
      for(let k=0;k<2;k++){
        const a=.394+.234*k;
        stripe([[a,.635],[a+.184,.662],[a+.147,.561],[a+.027,.567],[a,.635]],.014);
      }
      exhaust(s*.642,.291,.062);
    }else if(f80){
      topStrip(s,[[1.876,0,.813],[2.166,0,.856],[2.46,0,.774]],screen,.018);
      head(s,[[1.874,.736,.849],[2.066,.584,.883],[2.377,.489,.781],[2.423,.477,.676]]);
      beam([[2.391,.456],[2.354,.618],[2.308,.777]],.011);
      topStrip(s,[[1.1,.24,.426],[1.31,.186,.391],[1.638,.272,.421]],D);
      mouth([[0,.115,.337],[.346,.093,.36],[.829,.15,.398],[.863,.311,.359]]);
      for(let k=0;k<6;k++)draw(seq(8,t=>face(true,s*(.245+.517*t),.161+.031*k,.037)),.004,graphite);
      vent(s,[[1.879,.179,.401],[1.944,.171,.513],[1.986,.219,.468]]);
      vent(s,[[-.965,.166,.216],[-.573,.172,.427],[.521,.159,.326],[.822,.131,.201]]);
      plate(body,[[.721,.135,s*.942],[.72,.691,s*.945],[.938,.749,s*.986],[.924,.137,s*.988]],M);
      tailPanel([[0,.123,.478],[.556,.125,.418],[.901,.183,.359]]);
      tailPanel([[0,.512,.714],[.763,.526,.723],[.911,.586,.682]]);
      stripe([[.351,.601],[.612,.604],[.848,.639]],.016);
      exhaust(s*.088,.477,.073);
    }
  }
  const grille=PH(0x151821,{shininess:12,specular:0x070909});
  const lampLine=(s,pts,r,mat=lamp)=>draw(pts.map(([x,z])=>top(x,s*z,.027)),r,mat);
  const head=(s,rows)=>topStrip(s,rows,lensGlass,.015);
  const exhaust=(z,y,r,wide=1)=>{
    const [x]=face(false,z,y,.069);
    (c.outlets??=[]).push([x-.009,y,z,r]);
    const p=ring(body,r,.009,0,metal,22);p.rotation.y=Math.PI/2;p.position.set(x,y,z);p.scale.x=wide;
    ball([x+.008,y,z],[.016,r,r*wide],ink);
  };
  const vent=(s,rows)=>{sideStrip(s,rows,ink,.014);
    draw(rows.map(([x,,y])=>flank(s,x,y,.021)),.009,D)};
  function wing(x,y,span,chord,mat,style){
    const pos=t=>[x+.11*t*t,y+.028*t*t,span*t];
    skin(seq(20,u=>{
      const [a,h,z]=pos(u*2-1);
      return [[a-chord*.55,h+.047,z],[a,h,z],[a+chord*.45,h+.018,z],[a,h-.028,z],[a-chord*.55,h+.029,z]];
    }),mat);
    for(const s of [-1,1]){
      const [a,h,z]=pos(s),z0=s*(style==='swan'?.391:.519);
      if(style!=='lip')plate(body,[[a-.169,h-.089,z],[a-.156,h+.093,z],[a+.132,h+.056,z],[a+.089,h-.093,z]],D);
      const base=deck(x+.169)-.045;
      const support=style==='swan'?[[x+.266,base],[x+.318,base],[x+.179,y+.067],[x-.044,y+.076],[x-.029,y+.006],[x+.042,y+.01],[x+.102,y+.042]]:
        [[x-.088,base],[x-.044,y],[x+.125,y],[x+.261,base]];
      plate(body,support.map(([a,b])=>[a,b,z0]),style==='blade'?M:D);
    }
  }
  for(const s of [-1,1]){
    const v=(rows)=>vent(s,rows),topVent=rows=>topStrip(s,rows,ink,.011);
    const beam=(pts,r=.008)=>lampLine(s,pts,r);
    const mouth=(rows,mat=ink)=>band(true,s,rows,mat,mat===grille||mat===M?.033:.019);
    const tailPanel=(rows,mat=ink)=>band(false,s,rows,mat,.018);
    const stripe=(pts,r=.011,mat)=>led(false,s,pts,r,mat);
    if(proto||bmw||z06||f80){
      raceDetails(s,mouth,tailPanel,beam,stripe);
    }else if(speed){
      head(s,[[1.831,.832,.837],[1.904,.759,.865],[2.018,.672,.866],[2.127,.589,.788],[2.174,.548,.568]]);
      beam([[1.87,.844],[1.983,.835],[2.089,.791],[2.164,.561]],.006);
      for(let k=0;k<6;k++)ball(top(2.125-k*.037,s*(.658+.032*k),.029),[.018,.011,.013],metal);
      draw([top(1.864,s*.858,.02),top(2.024,s*.892,.017),[2.005,.389,s*.907],[2.085,.263,s*.821]],.013,ink);
      mouth([[0,.094,.214],[.461,.1,.196],[.629,.112,.134]]);
      topVent([[1.08,.432,.442],[1.211,.406,.476],[1.497,.463,.466]]);
      skin(seq(13,t=>{
        const x=-1.749+t*.787;return [glassPt(x,.43,s),glassPt(x,.501,s)];
      }),D);
      v([[-.924,.765,.771],[-.798,.666,.759],[-.644,.672,.717],[-.453,.688,.69]]);
      sideStrip(s,[[-.943,.232,.324],[-.473,.178,.314],[.198,.155,.259],[.607,.157,.16]],M,.026);
      skin(seq(12,t=>{
        const x=mix(back,-1.962,t),h=sill(x);
        return [flank(s,x,h+.001,-.015),[endX(x,1)+.082,.12+.251*(1-t),s*(width(x)-.082)],
          [endX(x,1)+.204,.126,s*(width(x)-.251)]];
      }),D);
      for(const z of [.13,.24]){
        const h=roof(-1.244);
        draw([[-1.568,roof(-1.568)+.012,s*z],[-1.244,h+.013,s*z],[-1.131,roof(-1.131)+.004,s*z]],.023,D);
      }
      draw(seq(20,t=>top(-2.162,s*width(-2.162)*t,.003)),.0035,graphite);
      tailPanel([[0,.149,.526],[.559,.131,.521],[.765,.244,.519]]);
      stripe([[.193,.493],[.497,.501],[.73,.511]],.013);
      // The flexible aileron is part of the skin. A rolled return and
      // perimeter seam trace its swept outline along each side of the tail.
      skin(seq(14,t=>{
        const z=s*(.17+.602*t);
        return [top(back+.28,z,.008),top(back+.092,z,.027),top(back,z,.019),face(false,z,.524,.036)];
      }),M);
      draw(seq(14,t=>top(back+.065+.24*t,s*(.173+.606*t),.027)),.005,graphite);
      draw(seq(14,t=>top(-2.48+t*.78,s*(.277+.258*t),.017)),.009,D);
      for(let j=0;j<5;j++)stripe([[.329,.235+j*.034],[.508,.239+j*.033],[.681,.263+j*.029]],.006,graphite);
    }else if(aperta){
      head(s,[[1.345,.844,.852],[1.566,.765,.852],[1.805,.666,.868],[1.957,.617,.815],[2.052,.631,.733],[2.059,.655,.677]]);
      beam([[1.38,.849],[1.619,.789],[1.824,.711],[1.993,.668]],.009);
      for(let j=0;j<8;j++)ball(top(1.493+.052*j,s*(.834-.014*j),.024),[.014,.012,.022],lamp);
      ball(top(1.931,s*.746,.031),[.066,.023,.048],metal).rotation.z=-.31;
      mouth([[.036,.124,.314],[.26,.111,.323],[.52,.117,.309],[.709,.131,.284],[.793,.15,.164]]);
      mouth([[.093,.154,.282],[.403,.134,.289],[.491,.143,.275]],grille);
      v([[-.931,.46,.517],[-.85,.342,.572],[-.615,.314,.623],[-.448,.379,.634],[-.281,.533,.604],[-.178,.562,.565]]);
      sideStrip(s,[[-.879,.225,.285],[-.47,.166,.337],[.13,.176,.327],[.623,.228,.239]],M,.024);
      topVent([[1.445,.001,.236],[1.607,.001,.214],[1.71,.001,.202]]);
      topStrip(s,[[1.467,0,.236],[1.551,0,.236]],M,.024);
      topVent([[-1.86,.645,.663],[-1.583,.571,.683],[-1.269,.624,.642]]);
      tailPanel([[.056,.112,.539],[.49,.106,.541],[.674,.116,.506],[.812,.167,.366]]);
      const pos=face(false,s*.677,.587,.039);
      ball(pos,[.043,.123,.123],ink);
      for(const [radius,mat] of [[.092,ruby],[.078,tail],[.039,metal]]){
        const q=ring(body,radius,.012,0,mat,28);q.position.set(pos[0]-.045,pos[1],pos[2]);q.rotation.y=Math.PI/2;
      }
      skin(seq(9,t=>{
        const z=s*(.091+t*.476),x=back+.161*t*t;
        return [[x+.181,.656+.057*t,z],[x-.051,.691-.004*t,z],[x-.069,.657,z],face(false,z,.592,.017)];
      }),M);
      for(const z of [.272,.431])draw([face(false,s*z,.129,.05),face(false,s*z,.311,.071),face(false,s*(z+.044),.505,.057)],.011,D);
      exhaust(s*.637,.252,.046);exhaust(s*.527,.249,.046);
      stripe([[.371,.331],[.581,.336]],.008);
    }else if(bug){
      head(s,[[1.669,.802,.811],[1.812,.683,.846],[2.037,.567,.839],[2.181,.551,.81],[2.24,.584,.733]]);
      for(let j=0;j<4;j++){
        const x=1.819+j*.106;beam([[x,.706-.04*j],[x+.012,.76-.022*j],[x+.024,.83-.01*j]],.016);
      }
      topVent([[1.063,.465,.473],[1.603,.463,.512],[2.176,.413,.429]]);
      mouth([[.306,.126,.321],[.517,.124,.366],[.763,.121,.394],[.841,.16,.356]]);
      v([[-.928,.322,.739],[-.796,.273,.758],[-.632,.314,.741],[-.52,.454,.691],[-.493,.564,.567]]);
      draw([flank(s,.482,.185,.019),flank(s,-.542,.216,.019),flank(s,-.879,.314,.017),flank(s,-.933,.686,.02),[-.812,.911,s*.797],[-.644,.979,s*.547]],.019,A);
      // Mistral roll hoops taper into the engine deck behind each seat.
      const ducts=[[-1.486,.775,.118,.069],[-1.293,.825,.158,.094],
        [-.924,.911,.196,.171],[-.631,.957,.201,.166],[-.544,.969,.187,.149],
        [-.525,.97,.164,.123]];
      const section=([x,h,w,r])=>seq(22,t=>{
        const a=t*2*Math.PI;
        return [x-.021*Math.cos(a),h+r*Math.cos(a),s*(.431+w*Math.sin(a))];
      });
      skin(ducts.map(section),M);
      const throat=section([-.703,.961,.144,.106]);
      skin([section(ducts.at(-1)),throat],D);
      plate(body,throat,ink);
      draw(section([-.532,.97,.167,.126]),.006,graphite);
      for(let j=0;j<9;j++)draw([[-1.071-j*.091,.857-j*.009,s*.04],[-1.077-j*.091,.841-j*.008,s*.264]],.02,graphite);
      tailPanel([[0,.121,.6],[.432,.124,.676],[.754,.163,.668],[.877,.25,.564]]);
      skin(seq(9,t=>{
        const z=s*(.123+.719*t);
        return [face(false,z,.456,.026),face(false,z,.483+.195*t,.07),top(back+.097,z,.015)];
      }),D);
      stripe([[.224,.481],[.484,.528],[.829,.639]],.017);
      stripe([[.225,.481],[.539,.426],[.844,.392]],.015);
      for(let j=0;j<4;j++)ball(face(false,s*(.039+.055*j),.478,.042),[.015,.021,.019],tail);
      exhaust(s*.098,.243,.052,1.55);
    }else if(jesko){
      head(s,[[1.52,.795,.817],[1.681,.741,.851],[1.829,.703,.84],[1.982,.714,.806],[2.021,.74,.769]]);
      beam([[1.562,.799],[1.769,.726],[1.938,.739],[1.982,.779],[1.844,.814],[1.681,.824]]);
      for(const x of [1.744,1.844])ball(top(x,s*.778,.026),[.026,.019,.033],lamp);
      mouth([[0,.098,.238],[.542,.105,.287],[.728,.134,.315],[.807,.147,.194]]);
      v([[-.934,.236,.48],[-.746,.213,.598],[-.56,.269,.624],[-.316,.419,.614],[-.08,.502,.588],[.288,.559,.56]]);
      sideStrip(s,[[-.691,.452,.46],[-.45,.412,.448],[-.205,.413,.442],[.647,.394,.405]],M,.033);
      // Exposed carbon bonnet inlet, fine centre line and floating canards.
      topStrip(s,[[1.038,.009,.288],[1.22,.009,.264],[1.48,.009,.223],[1.59,.009,.193]],D,.016);
      draw(seq(10,t=>top(1.035+.59*t,.005*s,.027)),.005,M);
      draw(seq(10,t=>flank(s,1.773+.34*t,.345-.132*Math.sin(t*1.57),.028)),.012,D);
      topStrip(s,[[-2.36,.29,.301],[-2.07,.39,.55],[-1.65,.475,.609],[-1.18,.601,.621]],D);
      for(let j=0;j<4;j++){
        const x=-2.08+.105*j;
        draw([top(x,s*(.4+j*.028),.019),top(x+.048,s*(.512+j*.028),.024)],.012,graphite);
      }
      for(const z of [.22,.44,.63]){
        const v=(x,y)=>[x,y,s*z];
        plate(body,[v(-2.22,.102),v(-2.48,.092),v(-2.46,.207),v(-2.34,.265)],graphite);
        draw([v(-2.48,.092),v(-2.46,.207),v(-2.34,.265)],.008,D);
      }
      tailPanel([[0,.117,.496],[.453,.113,.484],[.731,.116,.45],[.823,.26,.317]]);
      tailPanel([[.351,.532,.538],[.469,.488,.586],[.723,.477,.603],[.815,.539,.56]]);
      stripe([[.357,.549],[.49,.511],[.695,.518],[.789,.563],[.694,.587],[.527,.581],[.357,.549]],.014);
      stripe([[.445,.396],[.581,.394]],.008);
    }else if(porsche){
      // Oval lamp pockets straddle the steepest part of the raised fenders.
      const lens=(u,v,h)=>top(1.873+.148*u,s*(.725+.14*v-.021*u),h);
      const loop=(scale,h)=>seq(28,t=>lens(scale*Math.cos(2*Math.PI*t),scale*Math.sin(2*Math.PI*t),h));
      skin(seq(16,t=>{const a=t*2-1;return seq(6,u=>lens(a,(2*u-1)*Math.sqrt(Math.max(0,1-a*a)),.017))}),lensGlass);
      draw(loop(1.015,.021),.012,ink);
      draw(loop(.922,.028),.007,metal);
      draw(loop(.847,.03),.004,screen);
      ball(lens(0,0,.028),[.036,.039,.045],metal);
      ball(lens(.072,0,.043),[.025,.026,.032],screen);
      for(const a of [-1,1])for(const b of [-1,1])ball(lens(.38*a,.408*b,.033),[.015,.016,.019],lamp);
      topStrip(s,[[.904,0,.625],[1.295,0,.547],[1.691,0,.446],[2.129,0,.351]],A,.014);
      topStrip(s,[[.949,0,.556],[1.3,0,.48],[1.654,0,.39],[1.798,0,.304],[1.823,0,.23]],D,.025);
      mouth([[0,.105,.37],[.45,.103,.365],[.507,.108,.345],[.566,.123,.127]]);
      mouth([[.51,.369,.369],[.576,.106,.371],[.782,.118,.376],[.855,.155,.329]],grille);
      mouth([[.565,.15,.338],[.614,.119,.345],[.807,.151,.349]]);
      led(true,s,[[.545,.383],[.724,.382],[.816,.362]],.009,lamp);
      for(const z of [.313,.471,.716])draw([face(true,s*z,.129,.052),face(true,s*z,.344,.052)],.008,graphite);
      sideStrip(s,[[1.482,.174,.295],[1.512,.139,.509],[1.551,.154,.551],[1.634,.341,.556]],D,.011);
      v([[-.942,.646,.651],[-.816,.431,.688],[-.673,.382,.682],[-.599,.531,.646],[-.583,.613,.617]]);
      tailPanel([[0,.104,.318],[.617,.115,.341],[.796,.153,.273],[.868,.162,.189]]);
      tailPanel([[0,.558,.666],[.531,.559,.661],[.744,.564,.655],[.865,.618,.632]]);
      stripe([[0,.641],[.529,.639],[.76,.632],[.843,.626]],.009);
      stripe([[.469,.322],[.715,.316]],.008,ruby);
      sideStrip(s,[[-2.195,.198,.337],[-2.01,.183,.371],[-1.782,.18,.382],[-1.733,.174,.263]],D,.014);
      const corner=[face(false,s*.843,.626,.039),face(false,s*.875,.626,.026),flank(s,back,.625,.004),
        flank(s,-2.126,.631,.006),flank(s,-1.988,.644,.006)];
      draw(corner,.019,ink);
      draw(corner.map(([x,y,z])=>[x,y+.004,z+s*.012]),.007,tail);
      // The rennsport wing rises directly out of the rear deck.
      skin(seq(16,t=>{
        const z=s*.984*t,lift=.432*t**8;
        return [[-1.89,.779+lift,z],[-2.15,.807+lift,z],[-2.33,.796+lift,z],[-2.29,.738+lift,z]];
      }),M);
      for(let j=0;j<7;j++){
        const x=-1.96+j*.048;
        draw(seq(5,t=>glassPt(x,.09+.53*t,s).map((v,k)=>k===1?v+.012:v)),.009,graphite);
      }
      plate(body,[[.696,.123,s*.936],[.622,.597,s*.952],[.573,.462,s*.954],[.446,.141,s*.937]],D);
      exhaust(s*.097,.207,.076);
    }else if(lambo){
      // The outer edge crosses a sharp crease, so sample both sides of the fold.
      topStrip(s,[[1.652,.877,.895],[1.735,.816,.901],[1.849,.73,.91],[1.938,.673,.906],[2.024,.622,.904],
        [2.093,.577,.905],[2.141,.6,.862],[2.196,.626,.812],[2.227,.643,.74]],lensGlass,.021);
      beam([[1.702,.88],[1.942,.801],[2.034,.759],[2.154,.646]],.011);
      beam([[2.034,.759],[2.101,.877]],.011);
      ball(top(2.123,s*.762,.023),[.029,.021,.031],metal);
      topVent([[2.105,.127,.512],[2.159,.148,.505]]);
      mouth([[0,.109,.214],[.272,.116,.277],[.654,.141,.321],[.845,.141,.327],[.942,.219,.241]]);
      mouth([[.244,.107,.116],[.546,.097,.221],[.788,.102,.144]],M);
      mouth([[.425,.19,.202],[.568,.224,.255],[.784,.185,.233],[.889,.188,.192]],grille);
      sideStrip(s,[[1.719,.147,.151],[1.94,.129,.294],[2.361,.133,.298],[2.424,.142,.215]],D,.021);
      v([[-.972,.208,.684],[-.709,.181,.731],[-.527,.249,.641],[-.391,.661,.688],[-.181,.692,.696]]);
      sideStrip(s,[[-1.042,.336,.622],[-.892,.294,.608],[-.568,.177,.247],[-.324,.153,.154]],D,.035);
      for(let i=0;i<5;i++){
        const x=-1.923+i*.211;
        skin([[x,0],[x+.131,.025]].map(([a,h])=>[[a,roof(a)+.05+h,0],[a-.103,roof(a)+h+.036,s*.474],[a-.106,deck(a),s*.605]]),D);
        draw([[x,roof(x)+.059,0],[x-.103,roof(x)+.042,s*.474],[x-.106,deck(x),s*.605]],.018,M);
      }
      tailPanel([[0,.171,.579],[.361,.119,.582],[.774,.214,.603],[.963,.295,.594]]);
      band(false,s,[[0,.469,.491],[.355,.469,.487],[.552,.262,.293],[.843,.284,.321],[.99,.33,.454]],M,.032);
      band(false,s,[[.792,.143,.149],[.924,.147,.296],[.989,.163,.465]],M,.031);
      band(false,s,[[.432,.449,.608],[.847,.451,.612],[.973,.526,.605]],screen,.031);
      for(let j=0;j<3;j++)draw([face(false,s*(.331+.136*j),.081,.037),face(false,s*(.351+.136*j),.22,.044)],.016,graphite);
      for(let j=0;j<3;j++){
        const z=.45+j*.165;
        stripe([[z,.54],[z+.095,.54],[z+.153,.583]],.009);
        stripe([[z+.095,.54],[z+.153,.499]],.009);
      }
      // Paired high pipes and the V-shaped centre support of the ALA wing.
      plate(body,[[-2.29,.67,s*.19],[-2.118,.679,s*.269],[-1.928,1.018,s*.407],[-2.061,1.043,s*.294]],D);
      skin([[.068,.36],[.163,.335],[.314,.319],[.442,.414]].map(([z,y])=>
        [face(false,s*z,y+.035,.021),face(false,s*z,y+.066,.074),face(false,s*z,y+.001,.058)]),graphite);
      exhaust(s*.235,.397,.082);
    }else{
      head(s,[[1.659,.788,.799],[1.839,.699,.85],[2.056,.678,.818],[2.126,.687,.731]]);
      beam([[1.699,.784],[1.994,.721],[2.085,.738],[1.848,.817]]);
      mouth([[.144,.115,.206],[.418,.09,.216],[.787,.101,.18]]);
      // The tunnel roof climbs into the rear arch. Only the floor
      // blade crosses the area below it, leaving a real through opening.
      const winglet=[[-1.136,.213,.913],[-.944,.282,.976],[-.572,.363,.882],
        [-.001,.386,.805],[.564,.312,.872],[.949,.423,.931]];
      skin(winglet.map(([x,h,z])=>[[x,h,s*z],flank(s,x,Math.min(crown(x)-.06,h+.065)),[x,h-.04,s*(z-.18)]]),D);
      skin(winglet.map(([x,,z])=>[[x,.156,s*z],[x,.096,s*(z+.012)],[x,.084,s*.362]]),D);
      draw(winglet.map(([x,,z])=>[x,.142,s*z]),.01,A);
      topVent([[.726,.361,.481],[1.221,.327,.556],[1.673,.319,.517],[2.106,.363,.431]]);
      for(const z of [.235,.654]){
        skin([[-1.48,.12],[-1.83,.216],[-2.258,.397]].map(([x,y])=>[[x,.081,s*z],[x,y,s*z],[x,y,s*(z+.035)]]),D);
      }
      stripe([[.325,.433],[.625,.458],[.817,.484]],.016);
      exhaust(s*.082,.476,.062);
    }
    for(const z of [.224,.401,.579]){
      const x=face(false,z,.132)[0];
      plate(body,[[x-.04,.064,s*z],[x+.017,.209,s*z],[x+.531,.139,s*z],[x+.591,.057,s*z]],D);
    }
  }
  if(bug){
    const arch=seq(28,t=>[.244*Math.cos(t*Math.PI),.337+.224*Math.sin(t*Math.PI)]);
    const outline=[[.185,.112],[.244,.337],...arch.slice(1),[-.185,.112],[.185,.112]].map(([z,y])=>face(true,z,y,.059));
    plate(body,outline,ink);draw(outline,.015,A);
    for(let k=-8;k<=8;k++)draw([face(true,k*.021,.13,.067),face(true,k*.022,.337,.068),face(true,k*.022,.527-.0019*k*k,.065)],.004,graphite);
    badge(body,'chiron',(u,v)=>face(true,-u*.114,.474+v*.114,.083));
    skin(seq(24,t=>{
      const z=t*2-1;
      return [top(-1.981,z*.87,.008),top(-2.19,z*.868,.026),top(back,z*.853,.042)];
    }),M);
  }
  if(jesko){
    exhaust(0,.437,.074,2.26);
    wing(-2.014,1.04,.928,.266,D,'swan');
    skin(seq(34,t=>{const z=2*t-1,h=1.109+.052*z*z;
      return [[-2.297+.093*z*z,h+.037,z*.929],[-2.164+.092*z*z,h,z*.929],[-2.121+.09*z*z,h+.018,z*.929]];
    }),M);
    skin([-.018,.018].map(z=>[face(true,z,.082,.115),face(true,z,.115,.116),face(true,z,.212,.052)]),A);
  }
  if(porsche||bmw||z06)touringWing();
  if(proto)prototypeAero();
  if(f80)activeWing();
  if(lambo){
    wing(-2.01,1.049,.938,.277,M,'blade');
    const signature=new THREE.MeshBasicMaterial({map:texture(256,96,g=>{
      g.fillStyle='#171a20';g.font='italic 900 84px Arial';g.fillText('SV',28,82);
      g.fillStyle='#cf141c';g.fillText('J',144,82);
    }),side:THREE.DoubleSide,alphaTest:.34});
    for(const s of [-1,1])skin(seq(12,t=>seq(4,u=>flank(s,-1.683+s*(t-.5)*.457,.678+u*.109,.026))),signature,(u,v)=>[u,v]);
  }
  if(valk){
    wing(-2.079,.727,.866,.238,D,'lip');
    ball([-.669,1.001,0],[.568,.123,.154],D);
    ball([-.262,1.063,0],[.116,.06,.108],ink);
  }
  if(aperta||bug){
    for(const s of [-1,1]){
      const x0=aperta?-1.943:-1.979;
      skin(seq(18,t=>{
        const x=mix(x0,left-.096,t),y=deck(x)+.015+.243*t,w=.214+.279*t;
        return [[x,y,0],[x,y-.023,s*w],[x,deck(x)-.024,s*(w+.044)]];
      }),aperta?G:D);
      for(let j=0;j<6;j++)ball([-1.751+j*.136,deck(-1.751+j*.136)+.047+j*.018,s*.141],[.047,.038,.104],graphite);
      draw([[-1.881,.764,s*.023],[-1.464,.833,s*.024],[-.811,.932,s*.025]],.019,aperta?M:A);
      if(aperta){
        skin(seq(15,t=>{
          const x=mix(-1.93,-.593,t),y=deck(x)+.022+.278*t,w=.278+.324*t;
          return [[x,y-.064,s*(w-.026)],[x,y,s*w],[x,y-.018,s*(w+.101)],[x,deck(x)-.033,s*(w+.197)]];
        }),M);
      }
    }
  }
  // Trim and cooling hardware are fitted to the same curves as the body.
  for(const s of [-1,1]){
    if(porsche){
      // Roof fences and fillets at the base of the suspended wing supports.
      draw(seq(15,t=>glassPt(mix(left+.055,right-.04,t),.74,s)),.012,D);
    }else if(lambo){
      // Tapered airfoil supports and the centre feed on the ALA deck.
      skin(seq(8,t=>{
        const x=-1.824-.197*t,h=.744+.305*t,w=.085-.036*t;
        return [[x,h,0],[x,h,s*w],[x+.093,h,s*w],[x+.106,h,0]];
      }),D);
      draw([flank(s,-.94,.675,.011),flank(s,-.687,.719,.023),flank(s,-.38,.663,.024)],.012,D);
    }else if(jesko){
      skin(seq(10,t=>{const x=-2.202+.966*t,z=.487-.066*t;
        return [top(x,s*(z+.062),.008),[x,.638+.13*t,s*z],top(x,s*(z-.04),.005)];
      }),M);
    }else if(aperta){
      // Return along the inside of the flying buttress, plus a roll hoop.
      skin(seq(16,t=>{
        const x=-1.93+1.337*t,z=.278+.324*t;
        return [[x,deck(x)+.022+.278*t,s*z],[x,deck(x)+.009+.212*t,s*(z-.038)]];
      }),D);
      draw([[-.501,.699,s*.131],[-.488,.916,s*.18],[-.49,.971,s*.311],[-.49,.918,s*.46],[-.508,.704,s*.481]],.023,D);
    }else if(bug){
      skin(seq(21,t=>{
        const p=face(false,s*(.249+.534*t),.481-.215*t,.027);
        return [p,[p[0]-.018,p[1]+.022,p[2]],[p[0]-.017,p[1]+.044,p[2]]];
      }),D);
      for(let k=0;k<7;k++)draw(seq(9,t=>face(true,s*(.265+.197*t),.163+k*.022,.04)),.003,graphite);
    }else if(speed){
      // Continuous seam around the flexible tail panel.
      draw(seq(15,t=>top(-2.32+.128*t*t,s*(.179+t*.57),.011)),.004,graphite);
      skin(seq(20,t=>{const x=back+.12+1.288*t,z=.574+.194*t;
        return [top(x,s*z,.003),top(x,s*(z+.043),.01),top(x,s*(z+.064),.002)];
      }),M);
    }else if(valk){
      skin(seq(18,t=>{
        const x=-.978+1.93*t,h=sill(x),z=sideZ(x,h);
        return [[x,h,s*z],[x,h-.026,s*(z-.037)],[x,.146,s*.358],[x,.091,s*.394]];
      }),D);
      for(const x of [fx,rx])for(const d of [-.24,.24])
        strut([x+d,.25,s*.331],[x,.34,s*.765],.015,D,body);
    }
  }
  // Printed metal badges and recessed grilles follow the curvature of the bumpers.
  const name=bmw?'M4 GT3':z06?'C O R V E T T E':solus?'S O L U S':rb?'R B 1 7':f80?'Ferrari':aperta?'Ferrari':bug?'B U G A T T I':speed?'M c L a r e n':porsche?'P O R S C H E':jesko?'J E S K O':lambo?'Lamborghini':'VALKYRIE';
  const nameplate=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,alphaTest:.39,map:texture(512,96,ctx=>{
    ctx.fillStyle='#e0e0dd';ctx.font=(aperta||lambo?'italic bold 84px Georgia':'bold 72px Arial');
    ctx.textAlign='center';ctx.fillText(name,256,76,478);
  })});
  const ty=proto?.477:bmw?.733:z06?.63:f80?.639:speed?.515:aperta?.591:bug?.577:porsche?.586:jesko?.294:lambo?.552:.301;
  const tw=porsche?.317:bug?.222:.161;
  skin(seq(14,t=>seq(2,q=>face(false,(t*2-1)*tw,ty+.051*(q-.5),.052))),nameplate,(u,v)=>[u,v]);
  for(const s of [-1,1]){
    // Fitted aero fences between the arch and the splitter.
    for(const f of [true,false]){
      if(speed&&!f)continue;
      const sign=f?1:-1,x=f?front:back;
      const rows=seq(11,t=>{
        const p=mix(f?fx+.38:rx-.394,x,t);
        return [flank(s,p,.132,.017),flank(s,p,.082+.037*t,.026),[endX(p,1)+sign*.037,.092,s*(width(p)-.092)]];
      });
      skin(rows,D);
    }
    if(proto||bmw||z06||f80)continue;
    const low=speed?.224:bug?.304:lambo?.248:valk?.379:.226;
    for(let j=0;j<4;j++){
      const y=low+.019*j;
      const z0=aperta?.105:porsche?.236:lambo?.379:.33;
      const z1=aperta?.389:porsche?.565:lambo?.759:.749;
      draw(seq(7,t=>face(false,mix(z0,z1,t)*s,y,.042)),.004,grille);
    }
    if(!valk&&!speed&&!lambo&&!porsche){
      const h=aperta?.321:bug?.397:.315;
      draw(seq(9,t=>face(true,s*(.296+t*.445),h-.038*(1-t),.012)),.006,graphite);
    }
    if(porsche||lambo||jesko||bug||aperta){
      const z=width(front);
      const lip=seq(11,t=>face(true,s*z*t,.105+.044*t**3,.115));
      draw(lip,.014,D);
    }
  }
  if(speed)for(const side of [-1,1])exhaust(side*.138,.282,.049,1.45);
  if(!bug&&!bmw&&!proto&&!z06){
    const size=valk?.173:speed?.115:.091;
    badge(body,aperta||f80?'ferrari':valk?'aston':id,(u,v)=>top(front-.164-v*size,-u*size,.007));
    if(aperta||f80){
      badge(body,'horse',(u,v)=>face(false,u*.114,.448+v*.114,.049));
      for(const s of [-1,1])badge(body,'ferrari',(u,v)=>flank(s,.806+s*u*.093,.583+.093*v,.011));
    }
    if(valk)badge(body,'aston',(u,v)=>face(false,u*.202,.403+v*.202,.042));
  }
  return finish(c,[o.seat,roof(o.seat),seatZ],rain=>{
    const y=speed?.435:aperta?.496:bug?.349:valk?.296:.54;
    const pos=face(false,0,y,.044);
    ball(pos,[.014,.009,.16],rain);
  });
}

// Shared construction for the wheel-motor concept and the two track specials.
// Work in metres all the way down to the apertures, splitters and wheel lips.
// The same surface functions locate the paint breaks, lamps and fasteners.
// A common forged barrel, with a different spoke section, hub and rotor
// for each EV. Build one outboard face per axle. After batching, the
// opposite knuckle mirrors the finished buffers and spins independently.
function electricAxle(c,id,x,r,w,track,rear){
  const terzo=id==='terzo',owl=id==='owl',rimac=id==='neverar',disc=id==='fulminea';
  const rim=owl?PH(0xec9e26):rimac||disc||terzo?PH(0x11141b):PH(0x9ba6b2);
  const edge=owl?PH(0xffc84e):terzo?graphite:PH(rimac?0x747d84:0xcbd7df);
  const glow=terzo?BA(0xff4910):null;
  const wh=wheel(r,w,1,{custom:true,slick:terzo,capFront:terzo||disc,rim,cap:ink,
    brand:owl?'MICHELIN':terzo?'P ZERO':null,cal:owl?PH(0x0751ba):graphite});
  const hub=wh.spin,R=r*.771,Z=w*.5;
  const polar=(a,b,d)=>[R*b*Math.cos(a),R*b*Math.sin(a),Z+d];
  const strip=(a,b,r1,r2,z,m,n=12)=>panel(hub,seq(n,t=>{
    const angle=a+(b-a)*t;
    return [polar(angle,r1,z),polar(angle,r2,z)];
  }),m);
  const tau=2*Math.PI;
  if(terzo){
    // Five star-shaped forks frame ten channels. Each copper vane bends
    // over the lip, exposing a dark return in the gaps between coils.
    for(let k=0;k<5;k++){
      const a=k*tau/5;
      for(const side of [-1,1]){
        const rib=(t,b,d)=>polar(a+side*(.1+.078*t+.29*t**3)+b,.16+.84*t,d);
        panel(hub,seq(11,t=>{
          const h=.181/(1+t*4);
          return [rib(t,-h,.006),rib(t,-h,.027),rib(t,0,.033),rib(t,h,.027),rib(t,h,.006)];
        }),rim);
      }
      for(let j=0;j<24;j++){
        const theta=a+(j+.5)*tau/120;
        const start=.53+.158*Math.abs(Math.cos((theta-a)*5));
        const blade=(q,d)=>polar(theta+.019*q+.039*d,start+(.975-start)*d,
          .016+.012*Math.sin(Math.PI*d));
        panel(hub,[-1,1].map(q=>[polar(theta+.019*q,start,.002),blade(q,0),blade(q,.5),blade(q,1),polar(theta+.019*q+.039,.976,.004)]),glow);
      }
      for(const phase of [0,Math.PI/5]){
        panel(hub,seq(14,t=>{
          const b=a+phase+t*Math.PI/5,u=.53+.158*Math.abs(Math.cos((b-a)*5));
          return [polar(b,u-.027,.022),polar(b,u,.03)];
        }),rim);
      }
    }
    ring(hub,R*.997,.005,Z+.026,graphite,80);
  }else if(disc){
    // Recessed centre lock and spun carbon aerodynamic fairing.
    panel(hub,seq(80,t=>[[.14,.032],[.18,.024],[.224,.019],[.29,.023],[.49,.035],[.73,.033],[.815,.024],[.82,.014]].map(([b,d])=>polar(t*tau,b,d))),graphite);
    for(let k=0;k<16;k++)strip(k*tau/16,k*tau/16+.048,.812,.995,.014,rim,2);
    ring(hub,R*.822,.003,Z+.022,metal,72);
    addMesh(hub,new THREE.RingGeometry(R*.655,R*.814,64),lettering('#f5f6ff','O.Z RACING'),[0,0,Z+.036]);
  }else{
    const n=owl?10:rimac?5:6;
    for(let k=0;k<n;k++){
      const a=k*tau/n;
      for(const side of [-1,1]){
        // Stepped, machined Nevera spokes, bifurcated Owl spokes and
        // long swept Evija blades, each with a bevel along the ridge.
        const section=rimac?[[.16,.04,.14],[.39,.08,.105],[.55,.13,.076],[.64,.3,.067],[.84,.415,.07],[1,.45,.08]]:
          owl?[[.14,.084,.168],[.28,.05,.108],[.47,.064,.069],[.6,.11,.044],[.82,.195,.033],[1,.234,.029]]:
              [[.12,.12,.19],[.32,.15,.096],[.55,.161,.062],[.77,.184,.041],[1,.251,.046]];
        const arc=(b,p,h,u,d)=>polar(a+p*side+(owl?0:.132*b*b)+h*u,b,.014+.018*Math.sin(Math.PI*b)+d);
        panel(hub,section.map(([b,p,h])=>[[-1,-.016],[-1,0],[-.69,.004],[.69,.004],[1,0],[1,-.016]].map(([u,d])=>arc(b,p,h,u,d))),rim);
        panel(hub,section.map(([b,p,h])=>[arc(b,p,h,.69,.0044),arc(b,p,h,1,.001)]),edge);
      }
      if(rimac)strip(a+.519,a+.982,.918,1,.019,rim);
    }
    for(let i=0;i<30;i++)for(const offset of [0,.104]){
      const a=tau*i/30+offset;
      addMesh(hub,new THREE.CircleGeometry(.0036,6),ink,polar(a,offset?.821:.669,.006));
    }
    ring(hub,R*.958,.003,Z+.017,edge,72);
  }
  for(let j=0;j<5;j++){
    const p=polar(j*tau/5,.168,.04);
    addMesh(hub,new THREE.CircleGeometry(.009,8),ink,p);
    p[2]+=.001;addMesh(hub,new THREE.CircleGeometry(.005,6),edge,p);
  }
  ring(hub,.031,.002,Z+.041,edge,32);
  const centre=terzo||owl?0xffb63d:disc?0x318aff:rimac?0xb2c4cd:0xe1cc11;
  plate(hub,[[-.015,.014],[.015,.014],[.012,-.006],[0,-.02],[-.012,-.006]].map(([u,v])=>[u,v,Z+.043]),PH(centre));
  for(const s of [-1,1]){
    const pivot=new THREE.Group();pivot.position.set(x,r,s*track);c.g.add(pivot);
    const spin=s>0?hub:new THREE.Group(),cal=s>0?wh.cal:new THREE.Group();
    spin.userData={r,rear,width:w};
    if(s<0){spin.scale.z=cal.scale.z=-1;spin.userData.mirrored=true}
    pivot.add(spin,cal);c.wheels.push(spin);if(!rear)c.pivots.push(pivot);
  }
}

// Quarter ellipse at the top of the wheel arch, tangent to the deck
// at the crown and to the flank where the panel turns vertical.
function rolledEdge(t){
  const u=THREE.MathUtils.clamp((t-.798)/.202,0,1);
  return 1-Math.sqrt(1-u*u);
}

// Electric GT surface coordinates. Work on one half in metres, preserving
// the authored creases, then reflect the stations across the centre plane.
function electricGT(id,L){
  const o=roadProfiles[id],spec=Dynamics.profiles[id];
  const lotus=id==='evija',rimac=id==='neverar',owl=id==='owl',blue=id==='fulminea';
  const body=new THREE.Group(),g=new THREE.Group();g.add(body);
  const M=paint(L.m),A=paint(L.a);
  const c={g,body,M,A,D:carbon,wheels:[],pivots:[],outlets:[],cockpitHide:[]};
  const glass=new THREE.MeshStandardMaterial({color:0x0a1626,side:THREE.DoubleSide,metalness:.34,
    roughness:.135,envMap:reflection,envMapIntensity:.84,transparent:true,opacity:owl?.69:.82,depthWrite:false});
  const N=o.body.at(-1)[0],B=o.body[0][0],F=o.ax+spec.base/2,R=o.ax-spec.base/2;
  const field=(data,i)=>{const pts=data.map(row=>[row[0],row[i]]);return x=>evalProfile(pts,x)};
  const deck=field(o.body,1),crestY=field(o.body,2),width=field(o.body,3);
  const roof=field(o.glass,1),beam=field(o.glass,2);
  const lerp=(a,b,t)=>a+(b-a)*t,span=(a,b,n)=>seq(n,t=>lerp(a,b,t));
  const smooth=x=>{const u=Math.max(0,Math.min(1,x));return u*u*(3-2*u)};
  const bell=x=>Math.exp(-x*x);
  const skin=(rows,m=M)=>panel(body,rows,m);
  const patch=(n,k,at,m=M)=>skin(seq(n,u=>seq(k,v=>at(u,v))),m);
  const curve=(pts,r,m=ink,n)=>tube(body,pts,r,m,n);
  const line=(pts,r,m)=>{for(let j=1;j<pts.length;j++)strut(pts[j-1],pts[j],r,m,body)};
  const ball=(p,size,m)=>oval(body,p,size,m);
  const axles=[[F,o.tyre,.275],[R,o.rear,owl?.325:.341]];
  const open=-.575,close=.703,stations=span(B,N,102);
  for(const [x,r,w] of axles){
    electricAxle(c,id,x,r,w,width(x)-.033-w/2,x===R);
    stations.push(...seq(32,t=>x-(r+.021)*Math.cos(Math.PI*t)),x-r-.023,x+r+.023);
  }
  stations.push(open,close);
  const xs=stations.sort((a,b)=>a-b).filter((x,i)=>!i||x-stations[i-1]>.00001);
  const arch=x=>{
    for(const [axle,r] of axles)if(Math.abs(x-axle)<=r+.02101)
      return r+Math.sqrt(Math.max(0,(r+.021)**2-(x-axle)**2));
    // The diffuser rises aft of the rear wheel. Lift the outer corner
    // into the same curve to avoid a square trailing skirt.
    return .112+(owl?.071:rimac?.091:.055)*smooth((B+.416-x)/.416);
  };
  // Keep the fender lip concentric with the tyre. Only the overhang rolls
  // around in plan view. The shoulder comes tangent to the side panel.
  const warp=(x,t)=>x-o.bow*t**(owl?2:2.54)*smooth((x-N+.62)/.62)
    +(owl?.225:blue?.176:.14)*t*t*smooth((B+.54-x)/.54);
  const rounding=owl?.047:.057;
  function top(s,x,t,h=0){
    const f=crestY(x),rise=smooth((t-(owl?.23:rimac?.39:.32))/(owl?.54:rimac?.42:.46));
    const round=rounding*rolledEdge(t);
    const front=smooth((x-.81)/.55)*smooth((N-.06-x)/.36);
    const trench=lotus?.091*bell((t-.538)/.117):rimac?.036*bell((t-.631)/.068):
      owl?.024*bell((t-.29)/.09):.043*bell((t-.6)/.082);
    const aft=smooth((-x-.38)/.72)*smooth((x-B)/.41);
    const valley=(lotus?.078:owl?.058:blue?.047:.025)*bell((t-.52)/.174);
    const y=lerp(deck(x),f,rise)-round-front*trench-aft*valley;
    return [warp(x,t),y+h,width(x)*t*s];
  }
  function side(s,x,v,d=0){
    const y=lerp(crestY(x)-rounding,arch(x),v);
    // Parametrize the return by height, so the crease does not jump
    // where a vertical arch begins. Keep a rolled edge at the wheel.
    v=(crestY(x)-rounding-y)/(crestY(x)-rounding-.112);
    const waist=smooth(Math.min(F-x-.38,x-R-.415)*2.88);
    const cut=lotus?.182*bell((v-.333-.203*x)/.246)-.061*bell((v-.639+.089*x)/.142):
      rimac?.132*bell((v-.53-.158*x)/.389):
      owl?.091*bell((v-.705+.076*x)/.197)+.042*bell((v-.24)/.25):
      .175*bell((v-.55-.203*x)/.356);
    const returnLip=(.022+.022*smooth((x-N+.4)/.4)+.071*smooth((B+.51-x)/.51))*v*v;
    const z=width(x)+.014*Math.sin(Math.PI*v)-returnLip-cut*waist*smooth(v*8)*smooth((1-v)*6);
    return [warp(x,1)-.076*smooth((x-N+.444)/.444)*v*v+
      (owl?.122:.068)*smooth((B+.48-x)/.48)*v*v,y,s*(z+d)];
  }
  const rear=o.glass[0][0],rail=o.glass[o.roof[0]][0],header=o.glass[o.roof[1]][0],wind=o.glass.at(-1)[0];
  // Curved cowl and the dashboard liner beneath it share the same bow.
  const wrapX=(x,t)=>x-(owl?.145:lotus?.175:.146)*t*t*smooth((x-header)/(wind-header));
  function canopy(s,x,t,h=0){
    const z=t*beam(x),u=wrapX(x,t),shoulder=top(s,u,beam(x)/width(u))[1];
    const arc=Math.sqrt(Math.max(0,1-t**(owl?3.9:3.23)));
    const y=lerp(shoulder-.006,roof(x),arc);
    const contact=smooth(Math.min(x-rear,wind-x)*4.5);
    // Sweep the rear quarter glass back to a point at the belt.
    const sweep=(lotus?.242:owl?.349:blue?.284:.446)*smooth((t-.69)/.31)*bell((x-rail)/.52);
    // The lower windscreen wraps back at the edges. Keep its centre
    // forward, and carry the side windows around the rear buttresses.
    return [u-sweep,lerp(top(s,u,z/width(u))[1]-.004,y,contact)+h,s*z];
  }
  const marks=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,alphaTest:.32,map:texture(1024,512,ctx=>{
    ctx.textAlign='center';ctx.textBaseline='middle';
    const type=(y,text,font,colour)=>{ctx.fillStyle=colour;ctx.font=font;ctx.fillText(text,512,y,997)};
    type(62,lotus?'L O T U S':rimac?'R I M A C':owl?'A S P A R K':'E S T R E M A',
      'bold 117px Arial',lotus||rimac?'#11141b':'#eeeef3');
    type(193,lotus?'E V I J A':rimac?'NEVERA  R':owl?'O W L':'Fulminea',blue?'italic bold 122px Georgia':'bold 110px Arial','#f3f5f9');
    const emblem=lotus?'LOTUS':rimac?'R':owl?'A':'E';
    ctx.save();ctx.translate(512,320);ctx.font='italic bold 110px Arial';
    ctx.scale(771/ctx.measureText(emblem).width,1);ctx.fillStyle='#f5f6fc';
    ctx.fillText(emblem,0,0);ctx.restore();
    type(447,rimac?'R I M A C':'E S T R E M A','bold 98px Arial','#b3c1cc');
  })});
  const print=(row,at)=>panel(body,seq(14,u=>seq(3,v=>at(u-.5,.5-v))),marks,(u,v)=>[u,1-(row+v)/4]);
  const seatY=spec.height-.198,seatZ=owl?.229:.254;
  for(const s of [-1,1]){
    const p=(x,y,z)=>[x,y,s*z],pts=list=>list.map(q=>p(...q));
    const fin=(list,m=carbon)=>plate(body,pts(list),m);
    const bonnet=(x,t,h)=>top(s,x,t,h),door=(x,v,d)=>side(s,x,v,d),windowAt=(x,t,h)=>canopy(s,x,t,h);
    // Deck, cut-out cockpit and wheel returns. All adjacent edges sample
    // the same knots, including the near-vertical lower ends of each arch.
    // A continuous cross-section carries the normal through the shoulder
    // into the waist. Cluster samples where the radius is tightest.
    skin(xs.map(x=>[
      ...seq(24,t=>bonnet(x,.5+.5*t*(1.52-.52*t))),
      ...seq(20,t=>door(x,t)).slice(1)
    ])).castShadow=true;
    for(const run of [xs.filter(x=>x<=open),xs.filter(x=>x>=close)])
      skin(run.map(x=>seq(11,t=>bonnet(x,.5*t))),M).castShadow=true;
    skin(xs.filter(x=>x>=open&&x<=close).map(x=>[bonnet(x,.5),p(x,.241,.428)]),ink);
    for(const x of [open,close])skin(seq(11,t=>[bonnet(x,.5*t),p(x,.241,.428*t)]),ink);
    skin(xs.map(x=>{const [a,y,z]=door(x,1);return [[a,y,z],[a,y-.005,z-s*.012],[a,y-.009,z-s*.112]]}),ink);
    for(const [x,r] of axles){
      skin(seq(34,t=>{
        const a=x+(r+.023)*Math.cos(t*Math.PI),y=r+(r+.023)*Math.sin(t*Math.PI);
        // Follow the underside of the fender all the way to the tub.
        // A flat wheelhouse roof cuts through a low bonnet.
        return seq(9,v=>{
          const z=lerp(width(a)-.047,.542,v);
          return p(a,Math.min(y,bonnet(a,z/width(a))[1]-.032),z);
        });
      }),ink);
    }
    skin(span(R+.32,F-.31,33).map(x=>{
      const z=width(x)+.005,y=.092+.027*x*x;
      return [p(x,.136,z-.113),p(x,y+.017,z-.012),p(x,y,z),p(x,.071,z),p(x,.077,z-.32)];
    }),carbon);
    const start=body.children.length;
    const shell=(a,b,l,r,m,n=28)=>patch(n,19,(u,t)=>windowAt(lerp(a,b,u),lerp(l,r,t),m===glass?0:.001),m);
    const roofMat=lotus?screen:rimac?carbon:M;
    shell(rear,rail,0,1,owl?M:blue?carbon:screen,27);
    shell(rail,header,0,.745,roofMat);
    shell(rail,header,.745,1,glass);
    shell(header,wind,0,1,glass,38);
    // A-pillars follow the curved windscreen, tapering into the cowl.
    const pillar=t=>windowAt(lerp(header,wind-.19,t),lerp(.745,1,t**.72),.003);
    curve(seq(29,pillar),.021,roofMat===carbon?M:roofMat);
    curve(seq(20,t=>windowAt(header,t*.754,.003)),.009,roofMat);
    curve(span(rail,header,20).map(x=>windowAt(x,.745,.002)),.016,lotus?ink:M);
    curve(span(rail,wind-.19,30).map(x=>windowAt(x,.999,.007)),.009,blue?metal:ink);
    curve(seq(24,t=>windowAt(rail,.743+t*.255,.002)),.017,lotus?ink:carbon);
    curve(seq(30,t=>windowAt(wind-.016,t,.007)),.006,ink);
    if(blue){
      // Twin carbon buttresses divided by a narrow painted spine.
      patch(29,8,(u,v)=>windowAt(lerp(rear+.03,rail,u),(.19+.21*(1-u))*v,.008));
      // Blend into the exposed carbon sail without coincident glass.
      patch(24,12,(u,v)=>windowAt(lerp(rail-.006,-.395+.09*v,u),.746+.253*v,.016),carbon);
    }else if(!owl){
      patch(29,9,(u,v)=>windowAt(lerp(rear+.02,rail,u),.62+.38*v,.005));
      curve(span(rear+.04,rail,24).map(x=>windowAt(x,.62,.009)),.006,ink);
    }else{
      curve(span(rear+.04,rail,24).map(x=>windowAt(x,.48,.004)),.003,graphite);
      curve(span(rail+.05,header+.43,23).map(x=>windowAt(x,.875,.004)),.006,ink);
    }
    if((!lotus&&!owl)||s===-1){
      const sweep=lotus||owl;
      curve(seq(24,t=>windowAt(wind-.134-(sweep?.57:.05)*t,(sweep?.032:.046)+(sweep?.026:.744)*t,.012)),.007,ink);
    }
    tagExterior(body,start,'canopy');
    const inside=body.children.length;
    // Mask the painted deck beneath the screen with a dark parcel shelf,
    // inner door panels and dashboard cowl.
    for(const [a,b] of [[rear+.053,open],[close,wind-.027]]){
      patch(21,11,(u,v)=>{
        const x=lerp(a,b,u);
        const station=wrapX(x,v);
        return bonnet(station,v*beam(x)*.993/width(station),.006);
      },ink);
    }
    patch(21,8,(u,t)=>{
      const x=lerp(open,close,u);
      return bonnet(x,lerp(.492,beam(x)/width(x),t),.006);
    },graphite);
    ball(p(-.217,.48,seatZ),[.235,.078,.176],ink);
    ball(p(-.283,seatY-.121,seatZ),[.078,.221,.172],graphite).rotation.z=.29;
    ball(p(-.334,seatY+.024,seatZ),[.057,.091,.107],ink);
    for(const k of [-1,1]){
      curve(pts([[-.312,seatY+.053,seatZ+k*.082],[-.198,seatY-.067,seatZ+k*.15],[-.072,.52,seatZ+k*.154],[.145,.471,seatZ+k*.155]]),.018,graphite);
      curve(pts([[-.235,seatY-.028,seatZ+k*.072],[-.135,seatY-.142,seatZ+k*.043],[-.045,.519,seatZ+k*.049]]),.016,M);
    }
    tagExterior(body,inside,'pod');
    if(owl||rimac){
      const x=owl?.637:.56,y=owl?.723:.837,z=owl?.958:.982;
      curve([bonnet(x+.061,.895),p(x+.073,y-.06,z-.083),p(x,y,z)],.018,carbon);
      ball(p(x,y,z),[.083,.044,.101],rimac?carbon:graphite).rotation.y=-s*.38;
      ball(p(x-.056,y+.005,z-.001),[.027,.032,.084],metal).rotation.y=-s*.38;
    }
    // Side inlets and door shut lines follow the sculpted waist. Each row
    // describes x and the upper and lower edges in local panel coordinates.
    const inset=(rows,m,depth=.014)=>{
      const lo=field(rows,1),hi=field(rows,2);
      skin(span(rows[0][0],rows.at(-1)[0],33).map(x=>seq(10,t=>door(x,lerp(lo(x),hi(x),t),depth))),m);
    };
    const seam=(xy,r=.003,m=ink)=>{
      const path=new THREE.CatmullRomCurve3(xy.map(([a,b])=>new V3(a,b,0)));
      curve(path.getPoints(42).map(({x,y})=>door(x,y,.006)),r,m);
    };
    if(lotus){
      // The upper bridge and lower scallop meet at the forward point of the intake.
      const lip=t=>door(lerp(-.887,.839,t),.018+.259*t,.017+.039*Math.sin(Math.PI*t));
      skin(seq(35,t=>[door(lerp(-.887,.839,t),0),lip(t),door(lerp(-.887,.839,t),.077+.219*t,-.006)]));
      inset([[-.899,.138,.186],[-.807,.143,.357],[-.678,.176,.36],[-.572,.205,.222]],carbon);
      inset([[.451,.795,.811],[.535,.589,.778],[.638,.448,.699],[.719,.329,.583],[.822,.272,.4],[.855,.285,.305]],carbon,.013);
      // The ridge is part of the door surface so its highlight follows
      // the waist continuously into the lower edge of the opening.
      seam([[-.34,.029],[-.361,.315],[-.29,.687],[-.224,.912]],.0025);
    }else if(rimac){
      inset([[-.976,.332,.354],[-.762,.266,.533],[-.35,.191,.763],[.06,.199,.821],[.563,.302,.844],[.825,.368,.931],[.91,.565,.933]],carbon);
      seam([[-.952,.344],[-.587,.526],[-.206,.743],[.306,.828],[.774,.886]],.009,metal);
      skin(seq(38,t=>{
        const x=lerp(-.934,.864,t),k=Math.sin(t*Math.PI)**.68;
        return [door(x,.184+.118*t,.006),door(x,.151+.121*t,.031*k),door(x,.046,.004*k)];
      }));
      seam([[.584,.035],[.55,.262],[.596,.775],[.669,.867]]);
      seam([[-.6,.015],[-.689,.194],[-.695,.341]]);
      inset([[-.951,.329,.377],[-.794,.268,.394],[-.601,.283,.44],[-.516,.353,.355]],screen,.026);
      seam([[-.94,.363],[-.81,.354],[-.736,.377]],.006,metal);
    }else if(owl){
      inset([[-.914,.759,.784],[-.811,.547,.831],[-.679,.481,.824],[-.477,.541,.75],[-.317,.637,.655]],ink);
      inset([[-.024,.99,.997],[.216,.804,.989],[.516,.375,.515],[.718,.01,.066]],carbon,.012);
      seam([[-.552,.018],[-.516,.389],[-.322,.706],[.184,.79],[.381,.703],[.623,.227]]);
      curve(span(-.851,.513,33).map(x=>door(x,.894,.009)),.006,M);
    }else{
      inset([[-.927,.741,.75],[-.726,.453,.885],[-.505,.335,.691],[-.434,.359,.424]],carbon);
      inset([[-.112,.195,.216],[.042,.239,.381],[.248,.454,.71],[.49,.774,.931],[.637,.886,.942]],carbon);
      skin(seq(33,t=>{
        const x=lerp(-.894,.749,t);
        const fade=Math.sin(t*Math.PI)**.66;
        return [door(x,.973-.144*fade,.007),door(x,.984-.049*fade,.047*fade),p(x,.103,width(x)+.009)];
      }),carbon);
      patch(22,6,(u,v)=>{
        const x=-.807+.267*u-.075*v;
        return p(x,.187+.248*u+.027*v,.99-.065*u+.018*Math.sin(v*Math.PI));
      },carbon);
      seam([[-.25,.036],[-.418,.226],[-.467,.465],[-.351,.863]]);
      // Curved carbon end fence turning into the rear wheel opening.
      patch(21,8,(u,v)=>{
        const x=lerp(-2.205+.087*v,-1.848-.046*v,u);
        return door(x,lerp(.358-.092*Math.sin(u*Math.PI),.79+.109*u,v),.023+.036*Math.sin(Math.PI*u));
      },carbon);
    }
    // Headlight lenses, separate projectors and chrome edges are laid on
    // the compound curve itself. u travels from the wheel towards the nose.
    const lightShape=lotus?[[1.523,.834,.853],[1.651,.787,.874],[1.859,.748,.836],[2.054,.722,.745]]:
      rimac?[[1.448,.9,.908],[1.629,.764,.937],[1.787,.707,.917],[1.98,.626,.778],[2.183,.502,.511]]:
      owl?[[1.638,.888,.907],[1.784,.799,.939],[1.94,.744,.881],[2.067,.697,.761],[2.197,.538,.563]]:
      [[1.473,.802,.818],[1.591,.763,.882],[1.786,.724,.881],[1.905,.691,.725]];
    const inner=field(lightShape,1),outer=field(lightShape,2);
    const lens=(u,v,h=.009)=>{
      const x=lerp(lightShape[0][0],lightShape.at(-1)[0],u);
      return bonnet(x,lerp(inner(x),outer(x),v),h);
    };
    patch(30,9,lens,screen);
    for(const t of [0,1])curve(seq(28,u=>lens(u,t)),.004,graphite);
    for(const u of lotus?[.285,.59]:owl?[.22,.413]:[.29,.424,.532]){
      const r=lotus?.024:u<.4?.034:.018;
      ball(lens(u,.551,.014),[r,.018,r],metal);
      ball(lens(u,.551,.023),[r*.81,.017,r*.81],lensGlass);
    }
    if(lotus){
      for(const a of [.317,.642])curve(seq(12,u=>lens(a+.058*u,.04+u*.92,.034)),.0095,lamp);
      patch(19,7,(u,t)=>bonnet(lerp(1.23,1.895,u),.395+.25*(1-u)**2+.065*t*Math.sin(u*Math.PI),.008),graphite);
      curve(span(1.21,1.91,26).map(x=>bonnet(x,.387+.251*((1.91-x)/.7)**2,.009)),.008,M);
      curve(seq(22,t=>bonnet(2.041-.048*t*t,.528*t,.004)),.002,graphite);
    }else if(rimac){
      curve(seq(33,u=>lens(.057+.847*u,.102,.026)),.009,lamp);
      inset([[1.743,.371,.377],[1.777,.327,.558],[1.836,.264,.546],[1.948,.31,.354]],carbon,.009);
      curve(seq(22,q=>bonnet(1.991+.243*q,.935-.192*q,.006)),.004,graphite);
      for(let k=0;k<4;k++)curve([lens(.706+.045*k,.2,.016),lens(.733+.045*k,.91,.017)],.005,metal);
      const hood=t=>.495-.077*t-.184*t**9;
      patch(36,17,(u,t)=>bonnet(.91+.945*u-.084*t*t,hood(u)*t,.009),carbon);
      patch(12,19,(u,t)=>bonnet(1.477+.157*u-.064*t*t,.398*t,.014+.046*(1-u)*(1-t*t)),screen);
      curve(seq(26,t=>bonnet(1.477-.064*t*t,.395*t,.062-.046*t*t)),.006,graphite);
      curve(seq(28,t=>bonnet(1.034+.915*t,.635-.019*t,.008)),.009,M);
    }else if(owl){
      for(let k=0;k<2;k++)patch(10,2,(u,t)=>bonnet(1.733+.144*u+.012*t,.743-.056*u-.043*k+.023*t,.012),ink);
      curve(seq(29,u=>lens(.11+.811*u,.905,.02)),.007,lamp);
      curve(seq(33,t=>bonnet(.987+1.266*t,.383-.125*t-.183*t**8,.005)),.0028,graphite);
    }else{
      curve(seq(29,t=>bonnet(1.417+.785*t,.806+.103*Math.sin(t*Math.PI)-.277*t*t,.018)),.014,lamp);
      patch(25,3,(u,t)=>bonnet(1.873+.23*u,.956-.12*u+.034*t*Math.sin(Math.PI*u),.011),lamp);
      curve(span(1.353,2.176,28).map(x=>bonnet(x,.547,.004)),.003,graphite);
    }
    // Return the leading edge into a deep three-piece intake. The two
    // splitter skins join under a radiused leading edge.
    const edge=t=>bonnet(N,t);
    const nose=(t,y,d=0)=>{
      const [x,,z]=edge(t);return [x+d,y,z];
    };
    const upper=t=>edge(t)[1]-(owl?.05:blue?.036:lotus?.081:.073);
    const chin=t=>(owl?.129:.13)+(lotus?.01*Math.cos(6.28*t):rimac?.041*t**3:.016*t*t);
    const lip=t=>.051-(owl?.027:.022)*Math.sin(t*Math.PI);
    const end=lotus?.852:owl?.839:rimac?.907:.708;
    // Pull the tray and the chin back into the side wall at the last
    // station. The same boundary is shared by the bumper and splitter.
    const trim=(t,y,dx=0)=>{
      const q=nose(t,y,dx),v=Math.max(0,Math.min(1,(edge(1)[1]-y)/(edge(1)[1]-.112)));
      const a=door(N,v),k=smooth((t-end)/(1-end));
      q[0]+=k*(a[0]-edge(1)[0]-dx);
      q[2]+=k*(a[2]-edge(1)[2]);
      return q;
    };
    skin(seq(46,t=>{
      const y=edge(t)[1],a=upper(t);
      return [edge(t),trim(t,y-.014,.009),trim(t,a+.009,.003),trim(t,a,-.016),trim(t,a-.012,-.156)];
    }));
    skin(span(0,end,34).map(t=>[nose(t,upper(t),-.134),nose(t,chin(t),-.136)]),ink);
    skin(span(0,end,39).map(t=>[trim(t,chin(t)+.014,-.163),trim(t,chin(t),-.019),trim(t,.094,lip(t)-.006)]),lotus||blue?M:carbon);
    skin(seq(46,t=>[trim(t,.097,lip(t)-.035),trim(t,.092,lip(t)),trim(t,.076,lip(t)+.004),
      trim(t,.066,lip(t)-.021),p(N-.493,.066,t*(width(N)-.108))]),carbon);
    const post=(lo,hi,w,m)=>skin(seq(12,u=>{
      const at=(v,d)=>{
        const t=lerp(lo,hi,u)+w*v;
        return nose(t,lerp(chin(t)-.009,upper(t)+.012,u),d);
      };
      return [at(0,-.148),at(0,-.019),at(.097,-.006),at(.8,-.003),at(1,-.012),at(1,-.149)];
    }),m);
    skin(seq(19,v=>{
      const x=lerp(N-.394,N,v),[a,y,z]=door(x,1);
      return [[a,y,z],[a+.009,.089,z+.009*s],[a+.008,.074,z+.006*s],p(a,.07,.475)];
    }),carbon);
    // A rolled vertical fillet turns into the duct instead of leaving
    // the end of the aperture open when viewed from three quarters.
    skin(seq(20,v=>{
      const extremity=end-(lotus?.091:owl?.027:blue?.132:.039)*v+.021*Math.sin(v*Math.PI);
      const cheek=(t,d)=>{
        const y=lerp(edge(t)[1]-.016,.094,v);
        return trim(t,y,d);
      };
      const arch=seq(14,k=>cheek(lerp(extremity,1,k),
        .007+.014*Math.sin(Math.PI*k)-v*v*.019));
      return [cheek(extremity-.009,-.154),cheek(extremity-.009,-.034),...arch];
    }));
    if(lotus){
      post(.312,.526,.069,carbon);
      skin(seq(18,t=>[nose(.4+.43*t,.184,-.081),nose(.4+.43*t,.167,-.005)]),graphite);
    }else if(rimac){
      post(.425,.839,.078,carbon);
      skin(seq(24,t=>{
        const k=.414+.478*t;
        return [nose(k,.139+.025*t,.017),nose(k,.152+.041*t,.027),nose(k,.119+.033*t,.019)];
      }),M);
      for(const y of [.179,.221])curve(seq(20,t=>nose(.97*t,y+.054*t*t,-.082)),.006,graphite);
    }else if(owl){
      post(.315,.361,.129,M);post(.616,.658,.112,M);
      curve(seq(22,t=>nose(t*.49,.113,.032)),.006,metal);
    }else{
      post(.001,.084,.056,M);post(.448,.602,.087,M);
      line([nose(.025,.108,.021),nose(.111,.304,.015)],.012,lamp);
    }
    // Rear transom and rising diffuser. Apertures have a return wall
    // between the highlight at the edge and the inset dark back panel.
    const tailX=t=>warp(B,t),tailZ=width(B);
    const aft=(t,y,d=0)=>p(tailX(t)-d,y,t*tailZ);
    const diffuser=t=>lotus?.421-.245*smooth((t-.22)/.78):
      owl?.294-.105*t*t:blue?.337-.156*t*t:.393-.181*t*t;
    const base=t=>.083+.012*t;
    skin(seq(40,t=>[aft(t,diffuser(t),-.007),aft(t*.955,diffuser(t)-.025,-.094),
      aft(t*.886,.138,-.243),aft(t*.911,base(t),-.021),p(B+.704,.075,t*.774)]),carbon);
    for(const t of [.139,.329,.585,.808]){
      const h=diffuser(t);
      skin([0,.018].map(d=>[aft(t+d,h-.024),aft(t+d,.076,.009),aft(t+d,.069,-.534)]),graphite);
      fin([[tailX(t)-.012,h-.021,t*tailZ],[tailX(t)-.019,.068,t*tailZ],[B+.54,.074,t*tailZ],[B+.44,.181,t*tailZ]]);
    }
    const backSide=(t,v)=>aft(t,lerp(bonnet(B,t)[1],diffuser(t),v),
      (blue?-.163:rimac?-.031:.014)*Math.sin(Math.PI*v)*(.68+.32*Math.cos(Math.PI*t)));
    skin(seq(21,v=>{
      const a=door(B,v),b=backSide(1,v);
      return seq(8,t=>[lerp(a[0],b[0],t)-.019*v*Math.sin(Math.PI*t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)]);
    }));
    skin(seq(15,t=>{
      const [x,y,z]=door(lerp(B,B+.46,t),1);
      return [[x,y,z],[x+.012,y-.019,z-.014*s],[x+.062,y-.034,z-.218*s]];
    }),carbon);
    if(lotus){
      // Match four runs on the boundary to the rounded-triangular duct.
      // The return narrows and turns inboard, behind its continuous LED.
      const path=new THREE.CatmullRomCurve3([[.307,.701],[.473,.733],[.709,.763],[.842,.745],
        [.897,.631],[.91,.449],[.877,.321],[.775,.333],[.546,.421],[.34,.506],[.276,.584],[.261,.658]]
        .map(([t,y])=>new V3(t,y,0)),true);
      const ringAt=(i,k,d)=>{
        const {x,y}=path.getPoint(i%1);
        return aft(.556+(x-.556)*k,.584+(y-.584)*k,d);
      };
      const loop=(k,d)=>seq(72,t=>ringAt(t,k,d));
      const outer=i=>{
        const a=i*4;
        if(a<1)return bonnet(B,a);
        if(a<2)return backSide(1,a-1);
        if(a<3)return backSide(3-a,1);
        return backSide(0,4-a);
      };
      // Use a separate patch per corner to retain the painted shoulder.
      for(let j=0;j<4;j++)patch(24,8,(u,v)=>{
        const t=(j+u)*.25,a=outer(t),b=ringAt(t,1.048,.019);
        return [lerp(a[0],b[0],v)-.011*Math.sin(v*Math.PI),lerp(a[1],b[1],v),lerp(a[2],b[2],v)];
      });
      skin(seq(72,t=>[ringAt(t,1.048,.019),ringAt(t,1,.026),ringAt(t,.927,.008),
        ringAt(t,.81,-.085),ringAt(t,.649,-.207),ringAt(t,.489,-.359)]));
      plate(body,loop(.49,-.357),ink);
      curve(loop(1,.024),.019,ink,86);curve(loop(1,.034),.011,tail,86);
      for(let i=0;i<6;i++){
        const t=.423+.057*i;
        line([aft(t,.503,-.32),aft(t-.03,.665,-.318)],.01,graphite);
      }
      curve(seq(28,t=>aft(t,diffuser(t)-.012,.007)),.008,M);
      line([aft(.408,.273,-.023),aft(.791,.242,-.027)],.009,tail);
      for(let k=0;k<3;k++)curve(seq(6,t=>aft(t*.091,.504+k*.018,.038)),.003,graphite);
    }else{
      patch(36,13,backSide);
      const band=(n,start,end,high,low,d,m)=>skin(span(start,end,n).map(t=>
        [aft(t,high(t),d-.025),aft(t,high(t)-.013,d),aft(t,low(t)+.014,d),aft(t,low(t),d-.024)]),m);
      if(rimac){
        band(34,0,.986,t=>bonnet(B,t)[1]-.016,t=>.72-.127*bell((t-.615)/.333),.041,carbon);
        curve([[.32,.683],[.505,.634],[.787,.628],[.9,.643],[.957,.749],[.979,.761]].map(([t,y])=>aft(t,y,.049)),.016,tail);
        band(17,.397,.965,t=>.485-.085*t*t,t=>diffuser(t)-.011,.05,carbon);
        curve(span(.464,.88,19).map(t=>aft(t,.398-.053*t*t,.056)),.018,graphite);
        curve(span(.477,.831,13).map(t=>aft(t,.401-.053*t*t,.069)),.005,ruby);
      }else if(owl){
        const belt=t=>.498+.017*t**3;
        band(32,0,.993,belt,t=>.405+.039*t**3,.039,screen);
        curve(span(.203,.962,32).map(t=>aft(t,belt(t)-.019,.044)),.009,tail);
        curve(span(.351,.984,25).map(t=>aft(t,.422+.028*t**3,.041)),.005,ruby);
        for(let k=0;k<29;k++){
          const t=.216+.025*k;
          addMesh(body,new THREE.CircleGeometry(.007,7),tail,aft(t,belt(t)-.019,.051)).rotation.y=-Math.PI/2;
        }
        curve(span(0,1,27).map(t=>aft(t,diffuser(t),.033)),.022,carbon);
        line([aft(.567,.276,.037),aft(.746,.276,.037)],.009,tail);
        curve(seq(30,t=>bonnet(lerp(B,-1.06,t),.49+.17*t,.005)),.0028,graphite);
      }else{
        band(28,.051,.983,t=>bonnet(B,t)[1]-.025,t=>.705-.061*t,.043,screen);
        const light=[[.065,.773],[.091,.702],[.145,.671],[.5,.658],[.754,.658],[.838,.689],[.967,.789]];
        curve([...light.map(([t,y])=>aft(t,y,.055)),p(-1.974,.824,.966),p(-1.784,.841,1.008),p(-1.585,.852,1.014)],.01,tail,50);
        fin([[B-.051,.33,.012],[B-.039,.754,.022],[B-.03,.352,.141]],M);
        line([aft(.033,.363,.059),aft(.018,.718,.054)],.009,tail);
        curve(span(.072,.797,20).map(t=>aft(t,.448-.046*t,.022)),.009,ink);
      }
    }
  }
  box(F-R+.83,.047,1.259,carbon,.01,.099,0,body);
  ball([.58,seatY-.244,0],[.188,.073,.525],graphite).userData.pod=true;
  c.helmet=ball([-.094,seatY,-seatZ],[.12,.129,.12],helmMat);
  c.visor=ball([-.004,seatY,-seatZ],[.051,.055,.119],visorMat);
  // Nose enamel, backlit script and recessed model plaque.
  const emblem=(u,v,h)=>top(u<0?-1:1,N-.104+.086*v,Math.abs(u)*.105,h);
  skin(seq(32,t=>[.98,1.18].map(k=>emblem(Math.cos(t*2*Math.PI)*.44*k,Math.sin(t*2*Math.PI)*.47*k,.012))),metal);
  plate(body,seq(32,t=>emblem(.45*Math.cos(t*2*Math.PI),.48*Math.sin(t*2*Math.PI),.011)),ink);
  print(2,(u,v)=>emblem(-u*(lotus?.96:.499),v*(lotus?.389:.633),.016));
  const py=lotus?.302:rimac?.484:owl?.344:.213;
  box(.042,.119,.498,graphite,B-.029,py,0,body);
  box(.009,.102,.476,ink,B-.053,py,0,body);
  print(1,(u,v)=>[B-.06,py+.073*v,.399*u]);
  if(!blue)print(0,(u,v)=>[B-(owl?.051:.04),(lotus?.643:rimac?.607:.451)+.053*v,(owl?.258:.456)*u]);
  if(lotus||rimac||blue){
    const chord=rimac?.276:blue?.238:.215,half=lotus?.85:rimac?.903:.971;
    const wx=B+.053,wy=rimac?1.024:lotus?.993:1.006;
    const foil=(z,t)=>{
      const k=Math.abs(z)/half;
      return [wx+chord*(t-.5)+(rimac?.151:blue?.124:.073)*k*k,
        wy-.076*t+.055*(t-.41)**2+(lotus?.055:.029)*k**4,z];
    };
    for(const sign of [-1,1]){
      patch(44,11,(u,t)=>{
        const q=foil(half*(2*u-1),t);
        q[1]+=sign*.014*Math.sin(Math.PI*t)**.59;return q;
      },rimac?carbon:M).castShadow=true;
      const z=sign*(rimac?.467:blue?.45:.233);
      if(lotus){
        for(const a of [.047,.113]){
          strut([wx+a,.738,z],[wx+a-.031,wy-.05,z],.015,metal,body);
          strut([wx+a-.017,wy-.126,z],[wx+a-.038,wy-.036,z],.022,carbon,body);
        }
      }else{
        // Swept pylons with elliptical sections meet the rear deck and
        // the foil at both ends. The centre follows the wing's camber.
        const contact=foil(z,.5);
        patch(15,16,(t,u)=>{
          const a=u*2*Math.PI,q=1-t;
          return [contact[0]+.128*q+.061*Math.cos(a)*(1+.23*q*q),
            lerp(.681,contact[1],t)-.013*t*Math.cos(a),z+.021*Math.sin(a)];
        },carbon);
      }
      const tip=sign*half;
      skin(seq(15,t=>{const [x,y]=foil(tip,t),h=rimac?.098*Math.sin((t+.1)*2.77):.014*Math.sin(t*Math.PI)**.59;
        return [[x,y+h,tip],[x,y-.018,tip]];
      }),rimac?carbon:M);
    }
    if(!lotus)print(3,(u,v)=>{const p=foil(u*1.136,.5+v*.482);p[1]+=.018;return p});
  }
  if(blue){
    // Transparent longitudinal stabiliser with a narrow stop-light edge.
    const blade=new THREE.MeshPhongMaterial({color:0x90c6df,specular:0xffffff,shininess:87,
      transparent:true,opacity:.34,depthWrite:false,side:THREE.DoubleSide});
    plate(body,[[-.477,1.143,0],[-1.996,1.102,0],[-1.846,.892,0],[-1.512,.857,0]],blade);
    line([[-.477,1.143,0],[-1.996,1.102,0]],.006,metal);
    line([[-1.996,1.102,0],[-1.846,.892,0]],.009,tail);
  }
  return finish(c,[.061,seatY+.065,-seatZ],()=>{});
}

function specialCar(id,L){
  const o=roadProfiles[id],spec=Dynamics.profiles[id],terzo=id==='terzo',bolide=id==='bolide',pagani=id==='huayra';
  const body=new THREE.Group(),g=new THREE.Group();g.add(body);
  const M=paint(L.m),A=paint(L.a),D=carbon;
  const glass=new THREE.MeshStandardMaterial({color:0x0a1423,side:THREE.DoubleSide,
    metalness:.32,roughness:.135,envMap:reflection,envMapIntensity:.75,
    transparent:true,opacity:pagani?.56:.84,depthWrite:false});
  const c={g,body,M,D,A,wheels:[],pivots:[],outlets:[],cockpitHide:[]};
  const skin=(rows,m)=>panel(body,rows,m),face=(pts,m)=>plate(body,pts,m);
  const bead=(pts,r,m,n)=>tube(body,pts,r,m,n);
  const ball=(p,size,m)=>oval(body,p,size,m);
  const mix=(a,b,t)=>a+(b-a)*t;
  const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
  const span=(a,b,n)=>seq(n,t=>mix(a,b,t));
  const sample=(data,col)=>{const points=data.map(v=>[v[0],v[col]]);return x=>evalProfile(points,x)};
  const deck=sample(o.body,1),crown=sample(o.body,2),width=sample(o.body,3);
  const roof=sample(o.glass,1),half=sample(o.glass,2);
  const fx=o.ax+spec.base*.5,rx=o.ax-spec.base*.5;
  const front=o.body.at(-1)[0],back=o.body[0][0],wells=[[fx,o.tyre],[rx,o.rear]];
  const stations=span(back,front,terzo?108:60);
  if(terzo)stations.push(-.53,.705);
  const flagRed=bolide?BA(0xdd1636):null;
  for(const [x,r] of wells){
    const rear=x===rx,w=rear?.345:.28;
    stations.push(...seq(terzo?36:22,t=>x-(r+.02)*Math.cos(t*Math.PI)),x-r-.022,x+r+.022);
    if(terzo){electricAxle(c,id,x,r,w,width(x)-w*.5-.036,rear);continue}
    for(const s of [-1,1]){
      const pivot=new THREE.Group();pivot.position.set(x,r,s*(width(x)-w*.5-.034));g.add(pivot);
      const wh=wheel(r,w,s,{slick:true,capFront:!pagani,n:15,rim:pagani?A:graphite,cal:metal,cap:bolide?ruby:metal});
      const hub=wh.spin,z=s*(w*.5+.021),rr=r*.77;
      if(bolide){
        for(const t of [.26,.973])ring(hub,rr*t,.005,z,A);
        for(let j=0;j<3;j++)addMesh(hub,new THREE.RingGeometry(rr*.98,rr*1.057,10,1,j*2.094,.65),metal,[0,0,z]);
      }else{
        for(let j=0;j<15;j++){
          const m=addMesh(hub,new THREE.RingGeometry(rr*.85,rr*1.016,5,1,j*2*Math.PI/15,.33),carbon,[0,0,z+s*.012]);
          m.rotation.z=.056;
        }
      }
      hub.userData={r,rear};pivot.add(hub,wh.cal);c.wheels.push(hub);
      if(!rear)c.pivots.push(pivot);
    }
  }
  const ax=stations.sort((a,b)=>a-b).filter((x,i)=>!i||x-stations[i-1]>.00001);
  const arch=x=>Math.max(.11,...wells.map(([a,r])=>Math.abs(x-a)>r+.02001?0:r+Math.sqrt(Math.max(0,(r+.02)**2-(x-a)**2))));
  const warp=(x,t)=>x-o.bow*t**(terzo?1.35:2.32)*smooth((x-front+.57)/.57)+.134*t*t*smooth((back+.52-x)/.52);
  const shoulder=x=>crown(x)-.057;
  function top(s,x,t,h=0){
    const rise=smooth((t-(terzo?.48:.31))/(terzo?.286:.46));
    const round=terzo?.057*rolledEdge(t):smooth((t-.75)/.25)*.019+.038*Math.max(0,(t-.89)/.11)**2;
    const channel=smooth((x-1)/.49)*smooth((front-.105-x)/.43);
    const depth=channel*(terzo?.11:bolide?.117:.045)*smooth(1-Math.abs(t-(terzo?.4:.433))/(terzo?.146:.22));
    return [warp(x,t),mix(deck(x),crown(x),rise)-depth-round+h,s*width(x)*t];
  }
  // The sides curl back under the shoulder before returning to the sill.
  const waist=x=>smooth(Math.min(fx-x-.36,x-rx-.39)*2.55);
  const flank=(s,x,v,d=0)=>{
    const y=mix(shoulder(x),arch(x),v);
    if(terzo)v=(shoulder(x)-y)/(shoulder(x)-.11);
    const recess=waist(x)*(terzo?.213:bolide?.167:.058)*Math.sin(v*3.14159)**2;
    const aft=smooth((back+.55-x)/.55),fore=smooth((x-front+.46)/.46);
    const taper=(.023+(terzo?.048:.092)*fore+.057*aft)*v*v;
    const roll=terzo?(.075*aft-.061*fore)*v*v:0;
    return [warp(x,1)+roll,y,s*(width(x)-recess-taper+.014*Math.sin(Math.PI*v)+d)];
  };
  // A single per-car atlas keeps the small race markings in one batch.
  const decals=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,alphaTest:.28,map:texture(1024,512,ctx=>{
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#f8f9ff';
    const word=(row,str,font='900 110px Arial')=>{
      ctx.save();ctx.font=font;ctx.translate(512,64+128*row);
      if(str==='1'||str==='EB'||str==='63')ctx.scale(490/ctx.measureText(str).width,1);
      ctx.fillText(str,0,0,980);ctx.restore();
    };
    if(terzo){
      word(0,'Lamborghini','italic bold 112px Georgia');word(1,'63','italic 900 124px Arial');
      word(2,'T E R Z O    M I L L E N N I O','bold 82px Arial');
      ['#178651','#f9fafa','#c81b29'].forEach((colour,k)=>{
        ctx.fillStyle=colour;ctx.fillRect(8+k*341,393,325,110);
      });
    }else if(bolide){
      word(0,'B U G A T T I');ctx.fillStyle=L.m;
      word(1,'W16.4');word(2,'EB','900 132px Georgia');word(3,'B O L I D E');
    }else{
      word(0,'P A G A N I','bold 98px Arial');
      ctx.strokeStyle='#eeeeef';ctx.lineWidth=5;ctx.beginPath();ctx.ellipse(512,64,481,59,0,0,2*Math.PI);ctx.stroke();
      word(1,'1','bold 120px Arial');
      ctx.fillStyle=L.a;word(2,'Huayra     EVO','italic bold 114px Georgia');
      ctx.fillStyle='#b0110e';ctx.font='italic bold 130px Georgia';ctx.fillText('R',628,320);
    }
  })});
  const label=(row,at)=>panel(body,seq(12,u=>seq(4,v=>at(u-.5,.5-v))),decals,(u,v)=>[u,1-(row+v)/4]);
  const edge=(s,pts,m,r=.01)=>{for(let j=1;j<pts.length;j++){
    const pair=pts.slice(j-1,j+1).map(([x,y,z])=>[x,y,z*s]);
    strut(...pair,r,m,body);
  }};
  const sides=[-1,1];
  const start=-.53,end=.705;
  const cut=(a,b)=>[a,...ax.filter(x=>x>a+.00001&&x<b-.00001),b];
  const sillMaterial=terzo?M:carbon;
  for(const s of sides){
    // Leave a real opening between the two seats and the windscreen.
    // Join the two materials along a shared station so the painted nose
    // and woven fenders meet without overlapping at any resolution.
    const split=bolide?1.26:end;
    for(const [a,b,m] of [[back,start,bolide?carbon:M],[end,split,carbon],[split,front,M]]){
      if(b>a)skin(cut(a,b).map(x=>seq(terzo?16:9,q=>top(s,x,.5*q))),m).castShadow=true;
    }
    const outer=[...cut(back,start).slice(0,-1),...cut(start,end)];
    if(split>end)outer.push(...cut(end,split).slice(1));
    if(terzo){
      skin(ax.map(x=>[
        ...seq(24,t=>top(s,x,.5+.5*t*(1.52-.52*t))),
        ...seq(20,t=>flank(s,x,t)).slice(1)
      ]),M).castShadow=true;
    }else{
      skin(outer.map(x=>seq(12,q=>top(s,x,.5+.5*q))),bolide?carbon:M).castShadow=true;
      skin(cut(split,front).map(x=>seq(12,q=>top(s,x,.5+.5*q))),M).castShadow=true;
    }
    skin(cut(start,end).map(x=>[top(s,x,.5),[x,.24,s*.41]]),carbon);
    for(const x of [start,end])skin(seq(10,t=>[top(s,x,t*.5),[x,.24,s*.41*t]]),ink);
    const fender=bolide?carbon:M;
    if(!terzo)skin(ax.map(x=>seq(6,t=>flank(s,x,t))),fender).castShadow=true;
    skin(ax.map(x=>{
      const p=flank(s,x,1);
      return [p,[p[0],p[1]-.008,p[2]-.123*s]];
    }),carbon);
    skin(ax.map(x=>{
      const z=s*(width(x)-(arch(x)>.115?.435:terzo?.126:.042));
      return [[warp(x,1),.116,z],[warp(x,1),.071,z],[warp(x,1),.062,0]];
    }),carbon);
    // Deep triangular splitter with a swept return to the outer front tyre.
    skin(seq(28,t=>{
      const z=width(front)*1.088*t,x=warp(front,t)+.112-.046*Math.sin(t*6.28);
      return [[front-.42,.101,s*z],[x-.026,.092,s*z],[x,.073,s*z],[x-.019,.056,s*z],[front-.42,.067,s*z]];
    }),carbon);
    skin(span(rx+.27,fx-.28,28).map(x=>{
      const z=s*(width(x)+.017),h=.093+.038*(x*x);
      return [[x,.129,z-s*.191],[x,h+.022,z-s*.037],[x,h,z],[x,.058,z],[x,.067,z-.225*s]];
    }),sillMaterial);
    // Separate wheelhouse liners keep the view through the tyre gap dark.
    for(const [x,r] of wells){
      skin(seq(28,t=>{
        const u=x+(r+.023)*Math.cos(t*Math.PI),v=r+(r+.023)*Math.sin(t*Math.PI);
        return seq(9,t=>{
          const z=mix(width(u)-.052,.53,t);
          return [u,Math.min(v,top(s,u,z/width(u))[1]-.031),s*z];
        });
      }),ink);
    }
    const channels=pagani?[[.173,.567,1.349,1.488],[.212,.576,1.735,1.842]]:
      terzo?[[.27,.504,1.537,2.077]]:[[.274,.537,1.365,2.001],[.062,.176,1.32,1.653]];
    for(const [l,r,a,b] of channels){
      const vent=(u,v)=>{
        const x=mix(a,b,u),w=terzo?.46-.114*u:.046+.454*Math.sin(Math.PI*u)**.36;
        return top(s,x,mix(l,r,.5+(v-.5)*2*w+.146*(.5-u)),.008);
      };
      if(pagani){
        skin(seq(6,u=>seq(12,v=>top(s,mix(a,b,u),mix(l,r,v),.006))),carbon);
        skin(seq(12,t=>[top(s,a+.008,mix(l,r,t),.009),top(s,b-.028,mix(l,r,t),.033)]),M);
      }else skin(seq(terzo?32:14,u=>seq(terzo?15:8,v=>vent(u,v))),carbon);
      if(!pagani)for(let k=0;k<4;k++)bead(seq(6,t=>vent(.28+.085*k,.27+t*.46)),.006,metal);
    }
    // Return the nose and the rear valance into deep shadow behind the lights.
    for(const x of [front,back]){
      const nose=x===front,sign=nose?-1:1;
      const boundary=t=>top(s,x,t),drop=nose?.045:.057;
      skin(seq(30,t=>{
        const [u,y,z]=boundary(t);
        return [[u,y,z],[u,y-.014,z],[u+sign*.046,y-drop,z],[u+sign*.194,y-drop-.02,z]];
      }),nose&&!terzo||!nose&&pagani?M:carbon);
      skin(seq(30,t=>{
        const [u,y,z]=boundary(t);
        return [[u+sign*.186,y-.041,z],[u+sign*.19,.088,z]];
      }),ink);
      if(!nose){
        const grille=seq(18,t=>{
          const z=t*.86,h=pagani?.596:bolide?.592+.169*t:.657;
          const x=back+.132+.084*t*t;
          return [[x,h,s*z],[x,.301,s*z],[x,.098,s*z]];
        });
        skin(grille,carbon);
        for(let i=0;i<4;i++){
          const y=.374+i*.054;
          skin(seq(9,t=>[[back+.119+.087*t*t,y,s*t*.871],[back+.105+.087*t*t,y+.009,s*t*.871]]),graphite);
        }
        // Blend the quarter panel into the outer wall of the diffuser.
        skin(seq(12,t=>{
          const p=flank(s,x,t);
          const h=p[1],z=(pagani?.94:.926)-.132*t*t;
          return [p,[p[0]-.069,h,s*z],[p[0]-.088,h,s*(z-.033)],[p[0]+.134,h,s*(z-.064)]];
        }),fender);
      }
      skin(seq(10,t=>{
        const p=flank(s,x,t);
        return [p,[p[0]+sign*.084,p[1],p[2]-s*.067],[p[0]+sign*.21,p[1],p[2]-s*.091]];
      }),fender);
    }
    // Pressure recovery ramp and individual vertical diffuser fences.
    const lip=z=>pagani?.358-.079*z*z:bolide?.331-.183*z*z:.308-.112*z;
    skin(seq(18,t=>{
      const z=.926*t,h=lip(t),x=back+.107*t*t;
      return [[back+.899,.078,s*z],[x+.23,h-.104,s*z],[x,h,s*z],[x,h+.017,s*z],[x+.31,h+.049,s*z]];
    }),carbon);
    for(const z of [.129,.394,.65,.848]){
      const h=lip(z/.926);
      face([[back+.58,.084,s*z],[back+.068,.056,s*z],[back+.007,h,s*z],[back+.33,h-.073,s*z]],carbon);
      bead([[back+.068,.056,s*z],[back+.007,h,s*z]],.005,bolide?M:graphite);
    }
  }
  // The glass, seals and roof arch are one removable exterior layer in
  // cockpit view. Open roof panels on the Pagani expose both seat shells.
  const canopyStart=body.children.length;
  const windowPoint=(s,x,t,h=0)=>{
    const z=half(x)*t,y=top(s,x,half(x)/width(x))[1]-.005;
    const crownY=mix(y,roof(x),Math.sqrt(Math.max(0,1-t**(terzo?4.6:3.05))));
    const contact=smooth(Math.min(wind-x,x-rearScreen)*3.6);
    return [x,mix(top(s,x,z/width(x))[1]-.004,crownY,contact)+h,z*s];
  };
  const rearScreen=o.glass[0][0],header=o.glass[o.roof[1]][0],wind=o.glass.at(-1)[0];
  const rearRail=pagani?-.52:terzo?-.886:-.691;
  for(const s of sides){
    const canopy=(a,b,left,right,mat,n)=>skin(span(a,b,n).map(x=>seq(terzo?19:11,t=>windowPoint(s,x,mix(left,right,t)))),mat);
    canopy(rearScreen,rearRail,0,1,pagani||bolide?carbon:M,21);
    canopy(rearRail,header,.76,1,glass,19);
    if(!pagani)canopy(rearRail,header,0,.76,terzo?screen:carbon,18);
    canopy(header,wind,0,1,glass,terzo?39:22);
    for(const x of [header,rearRail])bead(seq(23,t=>windowPoint(s,x,t)),.013,graphite);
    for(const t of [.76,1])bead(span(rearRail,header,18).map(x=>windowPoint(s,x,t)),t===1?.009:.017,pagani?carbon:graphite);
    bead(seq(23,t=>windowPoint(s,mix(header,wind,t),mix(.76,.999,t))),.019,terzo?M:carbon);
    if(!terzo){
      // Ram-air scoop, including the lip above the roof and hollow mouth.
      const a=pagani?.453:.413,b=pagani?-1.676:-1.33;
      const intake=(u,t)=>{
        const x=mix(a,b,u),w=(pagani?.113:.175)*(1-.51*u);
        const h=(pagani?1.161:1.034)-(pagani?.338:.248)*smooth((u-.33)/.67);
        return [x,h-.012*t*t-.031*t**8-.048*Math.max(0,(t-.89)/.11),s*t*w];
      };
      skin(seq(31,u=>seq(10,t=>intake(u,t))),carbon);
      skin(seq(20,u=>[intake(u,1),windowPoint(s,mix(a,b,u),.21)]),carbon);
      skin(seq(10,t=>[intake(0,t),[a,roof(a)+.008,s*t*(pagani?.108:.169)]]),ink);
      skin(seq(3,u=>seq(9,t=>{const p=intake(u*.055,t);p[1]+=.004;return p})),pagani?metal:M);
      skin(seq(30,u=>seq(2,t=>{const p=intake(u,t*.124);p[1]+=.004;return p})),pagani?A:M);
    }
  }
  if(!terzo)bead(span(header+.043,wind-.03,22).map(x=>windowPoint(1,x,.039,.014)),.014,ink);
  tagExterior(body,canopyStart,'canopy');
  const cabinStart=body.children.length;
  const seatZ=pagani?.259:bolide?.212:.253,seatY=pagani?.918:bolide?.817:.867;
  for(const s of sides){
    const z=s*seatZ;
    ball([-.196,.515,z],[.234,.082,.192],ink);
    ball([-.275,.719,z],[.103,.263,.194],carbon).rotation.z=.29;
    ball([-.289,seatY,z],[.079,.113,.133],pagani?A:graphite);
    for(const k of [-1,1]){
      bead([[-.294,seatY+.056,z+k*.069],[-.17,.744,z+k*.136],[-.071,.512,z+k*.161],[.183,.471,z+k*.158]],.021,pagani?A:graphite);
      bead([[-.25,seatY,z+k*.074],[-.157,.726,z+k*.055],[-.057,.532,z+k*.041]],.014,pagani?A:M);
    }
  }
  ball([.672,.582,0],[.25,.085,.616],carbon);
  tagExterior(body,cabinStart,'pod');
  c.helmet=ball([-.094,seatY,-seatZ],[.12,.129,.12],helmMat);
  c.visor=ball([-.004,seatY,-seatZ],[.051,.055,.119],visorMat);
  for(const s of sides){
    const side=pts=>pts.map(([x,y,z])=>[x,y,s*z]);
    const fin=(pts,m)=>face(side(pts),m);
    const line=(pts,m,r)=>edge(s,pts,m,r);
    const curve=(pts,m,r)=>bead(side(pts),r,m);
    const ribbon=(a,b,at,mat,n=24)=>skin(span(a,b,n).map(x=>seq(6,t=>at(x,t))),mat);
    const blade=(a,b,f,t,w)=>ribbon(a,b,(x,q)=>top(s,x,mix(f,t,(x-a)/(b-a))+(q-.5)*w,.016),lamp);
    if(terzo){
      // A tapered return lip on the deep bonnet channels catches a
      // narrow highlight down each side of the windscreen.
      for(const t of [.28,.51])bead(span(1.513,2.091,24).map(x=>top(s,x,t,.006)),.009,M);
      // Sculpted deck. A smoked spine encloses pairs of copper bus bars
      // and the two silver rails climb onto the fastback in a V.
      const spine=(x,q,h)=>{
        const t=(x+2.29)/1.405,w=.155+.202*t;
        const p=windowPoint(s,x,w*q,h+.009);
        return x<rearScreen?top(s,x,w*q,h+.009):p;
      };
      skin(span(-2.29,-.885,44).map(x=>seq(10,t=>spine(x,t,0))),screen);
      for(const t of [.83,.982])bead(span(-2.239,-.901,32).map(x=>spine(x,t,.007)),t>.9?.012:.006,t>.9?graphite:metal);
      for(let k=0;k<8;k++){
        const x=-2.193+k*.043;
        skin(seq(9,t=>[spine(x,t*.64,.015),spine(x+.014,t*.64,.016)]),k<3?A:graphite);
      }
      skin(span(-1.816,-1.074,28).map(x=>[spine(x,.041,.009),spine(x,.087,.011)]),A);
      // Flush glazed scoops and machined eyebrows above the Y lamps.
      skin(span(1.823,2.147,25).map(x=>{
        const t=(x-1.823)/.324;
        return seq(9,u=>top(s,x,.66+.055*t+.264*u*(1-t*.56),.012));
      }),screen);
      bead(span(1.809,2.121,22).map(x=>top(s,x,.657+.16*(x-1.809),.019)),.008,M);
      // Arrowhead shoulders come to a point above the open side tunnel.
      // Recessed wall behind the three lower turning vanes.
      skin(seq(32,t=>{
        const x=mix(-1.08,.989,t);
        const edge=Math.min(.319+(x+1.08)*.574,.48+(.989-x)*.157);
        return [[x,edge,s*(1.006-.048*t)],[x,.279,s*.914],[x,.132,s*.971]];
      }),ink);
      skin([
        [[-.987,.793,s*.798],[-.672,.757,s*.962],[-1.045,.335,s*1.042]],
        [[-.439,.735,s*.771],[-.119,.692,s*.981],[-.634,.557,s*.995]],
        [[-.11,.696,s*.764],[.645,.608,s*.95],[.977,.482,s*.99]],
        [[.918,.66,s*.784],[1.062,.581,s*.988],[1.083,.462,s*.996]]
      ],M);
      // Rounded flying buttress converging to an arrow point.
      skin(seq(31,t=>{
        const x=mix(-1.108,-.112,t);
        const lower=.332+.368*t;
        return seq(9,q=>{
          const y=mix(lower,.797-.097*t,q);
          return [x,y,s*(1.052-.064*t-.024*q*q+.006*Math.sin(q*Math.PI))];
        });
      }),M);
      fin([[-1.048,.332,1.052],[-.753,.146,1.03],[-1.101,.128,1.039],[-1.108,.406,1.051]],M);
      fin([[-1.014,.337,1.043],[-.299,.467,.957],[.442,.128,1.004],[-.727,.143,1.036]],carbon);
      skin(seq(19,t=>{
        const x=-.954+.927*t;
        return [[x,.339+.146*t,s*(1.029-.161*t)],[x,.297+.086*t,s*(.972-.123*t)],[x,.24,s*.916]];
      }),graphite);
      label(3,(u,v)=>[.753-.21*u,.52+.031*u+.016*v,s*1.006]);
      for(const x of [.358,.567,.793]){
        const y=.393+(x-.358)*.13;
        skin([[ [x,y,s*.86],[x,y,s*.99],[x+.03,y,s*.998] ],
              [ [x-.296,.133,s*.88],[x-.342,.133,s*1.01],[x-.273,.128,s*1.014] ]],graphite);
      }
      line([[-1.062,.338,1.054],[-.73,.139,1.045],[.537,.126,1.036],[.985,.469,1.011]],graphite,.009);
      line([[-1.081,.333,1.049],[-1.041,.335,1.056],[-.829,.417,1.043]],A,.008);
      line([[.97,.481,.994],[.378,.569,.979],[-.117,.698,.99]],ink,.006);
      // Floating nose bridge, three-segment daytime running lights and tow eyes.
      skin([
        [[2.207,.338,s*.702],[2.16,.346,s*.763],[2.084,.175,s*.895]],
        [[2.139,.475,s*.821],[2.084,.48,s*.868],[2.049,.401,s*.922]],
        [[1.99,.598,s*.921],[1.965,.589,s*.943],[1.888,.56,s*.993]]
      ],carbon);
      fin([[2.206,.336,.714],[2.086,.471,.861],[2.08,.174,.904],[2.135,.112,.762],[2.282,.149,.518]],carbon);
      line([[2.377,.321,.244],[2.223,.337,.694]],lamp,.014);
      line([[2.212,.337,.718],[2.15,.474,.825],[1.998,.594,.922]],lamp,.014);
      line([[2.21,.322,.718],[2.139,.221,.868]],lamp,.01);
      for(const t of [.74,.823])blade(1.922,1.996,t,t+.037,.056);
      skin([[[2.302,.306,s*.575],[2.381,.093,s*.605]],[[2.11,.358,s*.566],[2.104,.086,s*.693]]],carbon);
      skin([[[2.383,.315,s*.023],[2.355,.31,s*.228]],[[2.332,.109,s*.115],[2.426,.079,s*.389]]],carbon);
      const loop=seq(6,t=>[2.389,.194+.058*Math.sin(t*6.283),.546+.048*Math.cos(t*6.283)]);
      line(loop,A,.011);
      skin(loop.map(([x,y,z])=>[[x,y,s*z],[x-.057,y,s*z]]),graphite);
      for(let j=0;j<3;j++){
        const y=.147+.049*j;
        skin(seq(10,t=>[[2.249,y,s*(.297+.226*t)],[2.222,y+.014,s*(.297+.226*t)]]),graphite);
      }
      line([[2.389,.251,.546],[2.24,.284,.546]],graphite,.016);
      skin(seq(14,t=>{
        const x=2.132-.162*t;
        return [[x,.145+.149*t,s*(.788+.15*t)],[x,.109,s*(.843+.111*t)],[x-.084,.078,s*(.881+.119*t)]];
      }),M);
      // The LEDs sit on the trailing edge of a shallow carbon bridge.
      skin(seq(14,t=>{
        const z=.152+.787*t,x=-2.431+.096*t;
        return [[x,.646,s*z],[x+.011,.609,s*z],[x+.19,.551,s*z]];
      }),carbon);
      skin([
        [[-2.346,.724,s*.967],[-2.31,.757,s*.951],[-2.205,.749,s*.914]],
        [[-2.361,.642,s*.795],[-2.332,.648,s*.965],[-2.226,.591,s*.923]],
        [[-2.327,.511,s*.922],[-2.308,.471,s*.946],[-2.213,.461,s*.922]]
      ],carbon);
      // Negative-space tail. Upper light blades fork at the fender edge.
      skin(seq(14,t=>{
        const z=.148+.802*t,x=-2.394+.102*t**2;
        return [[x,.627+.038*t,s*z],[x+.087,.686+.019*t,s*z],[x+.163,.738,s*z]];
      }),carbon);
      const fork=[-2.373,.641,.789];
      line([[-2.439,.629,.16],fork],tail,.012);
      line([fork,[-2.352,.728,.968]],tail,.012);
      line([fork,[-2.34,.507,.925]],tail,.011);
      skin([[[-2.413,.593,s*.057],[-2.384,.48,s*.164],[-2.327,.352,s*.466]],
        [[-2.396,.341,s*.376],[-2.343,.324,s*.594],[-2.295,.32,s*.844]],
        [[-2.285,.328,s*.832],[-2.304,.412,s*.916],[-2.311,.525,s*.934]]],M);
      // Twin hollow channels return over a full-width diffuser shelf.
      skin(seq(24,t=>{
        const z=.276+.65*t;
        return [[-2.37+.117*t,.524-.183*smooth(t*1.73),s*z],
          [-2.289+.142*t,.486-.167*smooth(t*1.73),s*z],[-2.179,.314,s*z]];
      }),graphite);
      skin(seq(31,t=>[[-2.403+.071*t,.243-.065*t*t,s*.951*t],
        [-2.413+.071*t,.221-.065*t*t,s*.951*t],[-2.089,.174,s*.92*t]]),carbon);
      skin(span(-2.31,-1.078,17).map(x=>[top(s,x,.306,.01),top(s,x,.433,.046),top(s,x,.534)]),M);
      skin(seq(10,t=>{
        const x=-1.948+.45*t;
        return [top(s,x,.578),[x,.834+.023*t,s*.622],top(s,x,.737)];
      }),M);
      const tab=[[-1.926,.757,.629],[-1.877,.89,.638],[-1.559,.897,.646],[-1.642,.738,.637]];
      fin(tab,carbon);
      skin([...tab,tab[0]].map(([x,y,z])=>[[x,y,s*z],[x,y-.005,s*(z-.017)]]),graphite);
      label(1,(u,v)=>[-1.736+s*.37*u,.854+.084*v,s*.649]);
      for(let k=0;k<4;k++){
        const x=-1.846+.049*k;
        ribbon(x,x+.021,(x,q)=>top(s,x,.727+.094*q,.01),graphite,2);
      }
    }else if(bolide){
      // Split colour at the front arch line and a blue flash above the doors.
      ribbon(-.971,.411,(x,q)=>top(s,x,mix(.503,.852-.31*(x+.971)/1.382,q),.009),M);
      ribbon(-2.23,-1.334,(x,q)=>top(s,x,mix(.43,.813-.38*(x+2.23)/.896,q),.008),M);
      fin([[-1.006,.699,.749],[-.65,.844,.581],[-.311,.696,.628],[-.231,.66,.779]],carbon);
      for(let k=0;k<3;k++){
        const x=.522+.123*k;
        skin([[[x,.522,s*.917],[x+.061,.524,s*.971],[x+.106,.488,s*.962]],
          [[x-.249,.133,s*.889],[x-.203,.129,s*.979],[x-.158,.152,s*.98]]],graphite);
      }
      fin([[-.96,.369,.97],[-1.26,.763,.996],[-.58,.672,.891],[-.083,.201,.915]],carbon);
      fin([[-.82,.138,.965],[-.312,.368,.879],[.453,.196,.879],[.371,.121,.965]],ink);
      curve([[1.207,.668,.982],[.85,.612,.991],[.571,.564,.972],[.362,.55,.904]],graphite,.024);
      // Long white slashes cross a shorter reverse stroke on each blue pod.
      blade(1.54,2.058,.956,.717,.044);
      blade(1.646,1.918,.73,.961,.051);
      fin([[2.111,.284,.687],[2.049,.308,.889],[2.074,.109,.831]],M);
      line([[2.108,.292,.668],[2.056,.317,.902],[2.084,.097,.847],[2.108,.292,.668]],carbon,.02);
      fin([[2.359,.088,.202],[2.31,.207,.2],[2.202,.305,.212],[2.054,.103,.203]],graphite);
      // Lower gill fairings and the racing tricolour behind each front disc.
      fin([[1.077,.107,.976],[1.033,.272,.984],[.657,.224,.984],[.541,.108,.981]],carbon);
      label(0,(u,v)=>[.828+s*.384*u,.169+.064*v,s*.994]);
      for(const [k,m] of [A,helmMat,flagRed].entries()){
        const a=.741+.07*k;
        skin([a,a+.07].map(x=>[[x,.217,s*.991],[x,.236,s*.991]]),m);
      }
      // Buttressed X lamp surrounds and the four pipes at the crossing.
      const xLamp=[[-2.117,.771,.939],[-2.167,.766,.823],[-2.274,.617,.26],[-2.28,.584,.211],
        [-2.281,.465,.21],[-2.269,.425,.252],[-2.201,.338,.727],[-2.177,.268,.824],[-2.116,.112,.899]];
      curve(xLamp,M,.022);
      for(const seg of [xLamp.slice(0,3),xLamp.slice(5,7)]){
        const path=seg.map(([x,y,z])=>[x-.021,y,z]);
        curve(path,ruby,.019);curve(path.map(([x,y,z])=>[x-.013,y+.002,z]),tail,.011);
      }
      fin([[-2.344,1.032,.989],[-2.056,1.021,.995],[-1.76,.808,1.006],[-1.523,.744,1.006],[-1.867,.64,.996],[-2.067,.372,.993]],carbon);
      line([[-2.347,1.032,.994],[-2.054,1.025,.998],[-1.843,.87,1.011]],M,.014);
      label(2,(u,v)=>[-2.094+s*u*.391,.923+v*.139,s*1.011]);
      label(1,(u,v)=>[-1.346+s*u*1.445,.951+.137*v,s*.025]);
      for(const [x,y,z,r,m] of [[-.626,.824,.54,.054,M],[-.626,.824,.546,.034,lamp],[-.626,.824,.554,.019,ruby]])
        ball([x,y,s*z],[r,r,.015],m);
      for(const t of [.924,.855])ribbon(1.224,1.453,(x,q)=>top(s,x,t+q*.026,.012),ink,4);
    }else{
      // Champagne wings and the tapered stripes behind each wheelhouse.
      for(const [a,b] of [[-2.49,-.643],[.932,2.46]]){
        ribbon(a,b,(x,q)=>{
          const w=smooth((Math.abs(x)-.74)/.48);
          const centre=.753+.053*Math.sin(3*x);
          return top(s,x,mix(.972,centre,w)+(q-.5)*(.046+.217*w),.008);
        },A);
      }
      for(const at of [-.688,.901]){
        ribbon(0,1,(t,q)=>flank(s,at-.261*t+.065*q,t,.009),A,12);
        bead(seq(16,t=>flank(s,at+.073-.261*t,t,.011)),.004,ink);
      }
      ribbon(1.213,2.46,(x,q)=>top(s,x,q*(.012+.035*(2.46-x)),.009),A);
      // Paired recessed almond lenses, polished bezels and white projectors.
      for(const t of [.697,.8]){
        const x=1.945+(t-.73)*.473;
        const ovalLens=(a,r,h)=>top(s,x+.181*Math.cos(a)*r,t+.042*Math.sin(a)*r+.023*r*Math.cos(a),h);
        skin(seq(24,u=>seq(4,v=>ovalLens(u*2*Math.PI,v,.019))),carbon);
        bead(seq(32,u=>ovalLens(u*2*Math.PI,1,.017)),.004,metal,34);
        const p=top(s,x-.04,t,.022);
        ball(p,[.041,.028,.03],metal);ball([p[0]+.017,p[1]+.012,p[2]],[.024,.023,.022],lamp);
      }
      // Splitter tunnels under the champagne-coloured pontoon tips.
      skin(seq(12,t=>{
        const p=top(s,front,.619+.316*t);
        return [p,[p[0]-.034,p[1]-.041,p[2]],[p[0]-.126,.156,p[2]-.064*s],[p[0]-.086,.086,p[2]-.017*s]];
      }),A);
      fin([[2.468,.29,.017],[2.379,.293,.114],[2.267,.1,.193],[2.415,.101,.048]],carbon);
      fin([[2.383,.268,.538],[2.29,.263,.622],[2.336,.083,.719],[2.461,.089,.409]],carbon);
      fin([[.893,.536,.976],[.737,.199,.961],[.48,.153,.96],[.614,.388,.948],[.581,.516,.942]],carbon);
      for(const y of [.132,.21]){
        skin(seq(12,t=>{
          const x=2.26-.407*t,v=y+.119*t*t;
          return [[x,v,s*(width(x)-.046)],[x,v-.011,s*(width(x)+.044)],[x,v+.021*t,s*(width(x)+.063)]];
        }),carbon);
      }
      // Dark sill behind the curved trailing edge of the door.
      skin(span(-.973,.568,19).map(x=>{
        const h=.183-.057*x,z=width(x);
        return [[x,h,s*(z-.03)],[x,h-.027,s*(z-.079)],[x,.108,s*(z-.007)]];
      }),carbon);
      // Curved mirror stems, tinted lenses, roof rail filler caps.
      curve([[.786,.669,.729],[.768,.792,.778],[.797,.879,.937],[.843,.891,.985]],carbon,.018);
      ball([.85,.901,s*1.019],[.092,.046,.123],M);
      ball([.811,.89,s*1.02],[.066,.041,.111],graphite);
      ball([-.677,.894,s*.565],[.059,.058,.019],metal);
      ball([-.677,.894,s*.576],[.044,.045,.013],ink);
      const number=(a,r)=>flank(s,-.456+.142*r*Math.cos(a),.437+.234*r*Math.sin(a),.009);
      skin(seq(24,u=>seq(4,v=>number(u*2*Math.PI,v))),A);
      label(1,(u,v)=>flank(s,-.455+s*u*.203,.44-v*.312,.016));
      label(2,(u,v)=>flank(s,.195+s*u*.686,.69-.189*v+s*.14*u,.014));
      line([[.76,.504,.962],[.44,.494,.934],[.076,.493,.905]],ink,.006);
      ball([.615,.408,s*.935],[.107,.018,.045],metal);
      // Long tail, turbine-shaped wing pylons, and inset C lights.
      fin([[-2.57,1.012,.793],[-2.114,.972,.824],[-1.668,.823,.879],[-1.369,.801,.888],
        [-1.853,.692,.861],[-2.27,.619,.82],[-2.416,.856,.797]],carbon);
      curve([[-2.57,1.012,.794],[-2.147,.985,.826],[-1.741,.849,.877],[-1.412,.822,.891]],graphite,.011);
      skin(seq(24,t=>{
        const a=2*Math.PI*t;
        const point=(x,h,z)=>[x,.488+h*Math.sin(a),s*(.818+z*Math.cos(a))];
        return [point(-2.221,.186,.155),point(-2.43,.143,.14),point(-2.477,.123,.13),point(-2.463,.095,.107)];
      }),A);
      ball([-2.406,.486,s*.816],[.065,.112,.121],carbon);
      const arc=seq(23,t=>[-2.484+.014*t,.49+.108*Math.sin(2.71-4.13*t),s*(.812+.115*Math.cos(2.71-4.13*t))]);
      bead(arc,.02,ruby,24);bead(arc.map(([x,y,z])=>[x-.014,y,z]),.011,tail,24);
      skin([[[-2.461,.495,s*.707],[-2.465,.32,s*.774],[-2.477,.081,s*.81]],
        [[-2.044,.51,s*.731],[-2.19,.216,s*.816],[-2.192,.063,s*.88]]],M);
    }
  }
  if(terzo){
    badge(body,'svj',(u,v)=>top(Math.sign(u),2.245+.125*v,Math.abs(u)*.129,.009));
    label(0,(u,v)=>[-2.44,.657+v*.063,u*.361]);
    face([[-2.417,.613,-.025],[-2.417,.613,.025],[-2.414,.226,.064],[-2.414,.226,-.064]],carbon);
    edge(1,[[-2.429,.607,0],[-2.428,.244,0]],tail,.007);
    label(2,(u,v)=>[-2.419,.178+v*.036,u*.299]);
  }else{
    // Cambered wing sections carry the spanwise lettering on their upper skin.
    const wingX=bolide?-2.169:-2.427,spanZ=bolide?.998:.94,chord=bolide?.333:.314;
    const wing=(z,t)=>{
      const tip=smooth((Math.abs(z)-.62)/.28);
      return [wingX+chord*(t-.5)+tip*.038,(bolide?.957:.997)+tip*.066-.092*t+.087*(t-.5)**2,z];
    };
    for(const h of [0,-.033])skin(span(-spanZ,spanZ,34).map(z=>seq(8,t=>{
      const p=wing(z,t);p[1]+=h*Math.sin(Math.PI*t)**.54;return p;
    })),carbon).castShadow=true;
    for(const t of [0,1])bead(span(-spanZ,spanZ,34).map(z=>wing(z,t)),.011,bolide?M:metal);
    label(0,(u,v)=>{const p=wing(u*(bolide?1.418:.99),.5+v*.69);p[1]+=.008;return p});
    // The fin meets the rear wing at the centre, clear of the exhaust outlets.
    const fin=bolide?[[-2.273,1.037],[-.505,.998],[-.939,.751],[-1.695,.698],[-1.997,.898]]:
      [[-2.54,1.002],[-2.268,.946],[-1.894,.876],[-1.052,1.002],[-1.468,.699],[-2.235,.58]];
    for(const s of sides)face(fin.map(([x,y])=>[x,y,s*.017]),carbon);
    const boundary=[...fin,fin[0]];
    skin(boundary.map(([x,y])=>[[x,y,-.017],[x,y,.017]]),bolide?M:carbon);
    const tx=bolide?-2.335:-2.561,ty=bolide?.534:.53,r=bolide?.069:.046;
    const shroud=bolide?.201:.128;
    skin(seq(28,t=>{
      const a=t*Math.PI*2;
      const point=(x,k)=>[x,ty+k*shroud*Math.sin(a),shroud*k*Math.cos(a)];
      return [point(tx+.008,.85),point(tx+.043,1),point(tx+.301,1.068)];
    }),carbon);
    for(const dy of [-1,1])for(const dz of [-1,1]){
      const y=ty+dy*r*1.089,z=dz*r*(bolide?1.37:1.068);
      skin(seq(20,t=>{
        const point=(x,d)=>[tx+x,y+d*r*Math.cos(t*2*Math.PI),z+d*r*Math.sin(t*2*Math.PI)];
        return [point(.186,1.1),point(.017,1),point(0,1.04),point(-.003,.87),point(.052,.83)];
      }),bolide?graphite:metal);
      addMesh(body,new THREE.CircleGeometry(r*.9,20),ink,[tx+.05,y,z]).rotation.y=-Math.PI/2;
      c.outlets.push([tx-.008,y,z,r]);
    }
    if(bolide){
      const shoe=seq(32,t=>{
        const a=(t-.5)*Math.PI;
        return [2.31,.202+.191*Math.cos(a),.228*Math.sin(a)];
      });
      shoe.unshift([2.348,.072,-.208]);shoe.push([2.348,.072,.208]);
      skin(shoe.map(([x,y,z])=>[[x,y,z],[x-.163,y,z]]),carbon);
      face(shoe.map(([x,y,z])=>[x-.022,y,z]),ink);
      bead(shoe,.019,graphite,40);
      badge(body,'chiron',(u,v)=>[2.317,.281+v*.123,u*.149]);
      skin(span(1.378,front,21).map(x=>[-1,1].map(s=>top(s,x,.022,.012))),carbon);
    }else{
      label(0,(u,v)=>top(Math.sign(u),1.312+v*.086,Math.abs(u)*.147,.021));
      skin(span(-2.303,-1.305,22).map(x=>[-1,1].map(s=>top(s,x,.028,.013))),A);
    }
  }
  return finish(c,[.052,seatY+.079,-seatZ],()=>{});
}

const alloy=new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide,shininess:81,specular:0x3b3e45});
// Keep rubber matte without a separate tyre draw per wheel. Alpha is unused
// on opaque wheel batches, so carry a specular weight as a vertex attribute.
const wheelFinish=alloy.clone();
wheelFinish.onBeforeCompile=shader=>{
  shader.vertexShader='attribute float sheenWeight; varying float sheenScale;\n'+
    shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsheenScale = sheenWeight;');
  shader.fragmentShader='varying float sheenScale;\n'+
    shader.fragmentShader.replace('#include <specularmap_fragment>','#include <specularmap_fragment>\nspecularStrength *= sheenScale;');
};
function mergeCar(car,id) {
  // Create a second index buffer from the same surface grids. Keep the boundaries
  // and normals, omit fine edging and replace moving hardware with simple hubs.
  car.midParts=[];
  const electric=!!Dynamics.profiles[id].electric;
  const sample=(o,transform)=>{
    const g=o.geometry,p=g.parameters,mat=o.material;
    // At this distance the windows are opaque. Omit the obscured
    // interior and the thin brightwork on the electric cars.
    if(electric&&(o.userData.pod||g.type==='CylinderGeometry'&&p.radiusTop<.018&&mat!==lamp&&mat!==car.rain))return;
    if(o.userData.hardtop||mat===lamp||mat.userData.amber||mat===lensGlass||mat===car.rain||(mat.map&&mat!==carbon))return; // these share the full-resolution livery
    if((g.type==='TubeGeometry'&&p.radius<.018&&mat!==tail&&mat!==lamp)||
       (g.type==='SphereGeometry'&&o.scale.x<(electric?.075:.09))||g.type==='TorusGeometry')return;
    const mesh=g.clone().applyMatrix4(transform);
    const cols=g.userData.columns||(g.type==='SphereGeometry'?p.widthSegments+1:
      g.type==='TubeGeometry'?p.radialSegments+1:0);
    if(cols&&cols>3&&mesh.attributes.position.count>=48){
      const indices=[],rows=mesh.attributes.position.count/cols;
      const step=electric&&rows>80?(cols>=40?4:6):rows>50?4:rows>20?3:2;
      const colStep=electric&&cols>=10&&cols<40?4:cols>=7?3:2;
      // Preserve both ends of vertical wheel cuts. Skipping across the
      // two closely spaced rows would put a diagonal through the tyre.
      const pos=mesh.attributes.position;
      for(let i=0,next;i<rows-1;i=next){
        next=Math.min(rows-1,i+step);
        if(electric&&rows>80){
          for(let k=i+1;k<=next;k++){
            const j=(k+1)*cols-1;
            if(Math.abs(pos.getY(j)-pos.getY(j-cols))>.13){
              next=k===i+1?k:k-1;break;
            }
          }
        }
        for(let j=0;j<cols-1;j+=colStep){
          const a=i*cols+j,b=next*cols+j,d=Math.min(cols-1-j,colStep);
          indices.push(a,b,b+d,a,b+d,a+d);
        }
      }
      mesh.setIndex(indices);
    }
    car.midParts.push({mesh,color:mat.color});
  };


  // Keep the exterior pods and the roof independently switchable after batching.
  // All other parts continue to share their original material batches.
  const skip = new Set([car.flap,car.helmet, car.visor, ...(car.cockpitHide || [])]);
  const bake = root => {
    root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), sets = new Map(), old = [];
    root.traverse(o => {
      if (!o.isMesh || skip.has(o) || o.parent===car.flap) return;
      const transform=new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld);
      if(root===car.body)sample(o,transform);
      const coloured=root!==car.body?!o.material.map:
        o.material===ink||o.material===graphite||o.material===metal||o.material===screen;
      const hide=o.userData.pod||(o.userData.canopy&&cockpitPreview==='A');
      const hardtop=!!o.userData.hardtop;
      const key=(coloured?'alloy':o.material.uuid)+(hide?'-interior':'')+(hardtop?'-roof':'');
      if (!sets.has(key)) sets.set(key, { mat: coloured?(root===car.body?alloy:wheelFinish):o.material, sheen:[], hide, hardtop, cast:false, pos:[], nor:[], uv:[], rgb:[], indices:[] });
      const s=sets.get(key),gg=o.geometry.clone();
      // Offset each source index into a shared buffer. Unrolling every face
      // here would duplicate normals and UVs in all views and shadow passes.
      const offset=s.pos.length/3,ix=gg.index;
      for(let i=0;i<(ix?ix.count:gg.attributes.position.count);i++)s.indices.push(offset+(ix?ix.getX(i):i));
      s.cast||=o.castShadow;
      gg.applyMatrix4(transform);
      if(coloured){
        const {r,g,b}=o.material.color;
        for(let i=0;i<gg.attributes.position.count;i++){
          s.rgb.push(r,g,b);
          if(root!==car.body)s.sheen.push(o.material===rubber?.052:o.material===ink?.08:.72);
        }
      }
      const p = gg.attributes.position.array, n = gg.attributes.normal.array;
      for (let i = 0; i < p.length; i++) { s.pos.push(p[i]); s.nor.push(n[i]); }
      if(s.mat===carbon){
        for(let k=0;k<p.length;k+=3)s.uv.push(5*(p[k]+p[k+2]+p[k+1]),5*(p[k]-p[k+2]-p[k+1]*1.26));
      }else if(s.mat.map){
        const uv=gg.attributes.uv.array;
        for(let k=0;k<uv.length;k++)s.uv.push(uv[k]);
      }
      gg.dispose(); old.push(o);
    });
    for (const o of old) { o.parent.remove(o); o.geometry.dispose(); }
    for (const s of sets.values()) {
      const gg = new THREE.BufferGeometry();
      gg.setIndex(s.indices);
      gg.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3));
      gg.setAttribute('normal', new THREE.Float32BufferAttribute(s.nor, 3));
      if(s.sheen.length)gg.setAttribute('sheenWeight',new THREE.Float32BufferAttribute(s.sheen,1));
      if(s.rgb.length)gg.setAttribute("color",new THREE.Float32BufferAttribute(s.rgb,3));
      if (s.uv.length) gg.setAttribute("uv",new THREE.Float32BufferAttribute(s.uv,2));
      const m = new THREE.Mesh(gg, s.mat); m.castShadow = s.cast; m.receiveShadow = true; root.add(m);
      if(s.hide)car.cockpitHide.push(m);
      if(s.hardtop)m.userData.hardtop=true;
    }
  };
  bake(car.body);
  for(const w of car.wheels){
    bake(w);
    const hub=w.parent.children[1];
    if(hub.children.length>1)bake(hub);
  }
  for(const [i,w] of car.wheels.entries()){
    if(!w.userData.mirrored)continue;
    const sibling=car.wheels[i+1];
    for(const child of sibling.children){
      const opposite=child.clone();
      // Reflected text needs a second flip to read from the outside.
      if(child.material.userData.sidewall)opposite.scale.x=-1;
      w.add(opposite);
    }
    for(const child of sibling.parent.children[1].children)w.parent.children[1].add(child.clone());
  }
  return car;
}

// Cross sections run from gearbox to nose. Dimensions are in metres.
// The livery is drawn once per model, with separate bands for pods, fin and wing.
function formulaGraphics(id, palette) {
  const bull=id==='rb20', aston=id==='w11',ferrari=id==='mp44';
  const canvas=document.createElement('canvas');
  canvas.width=1024; canvas.height=512;
  const ctx=canvas.getContext('2d');
  function title(text,x,y,size,width,color='#fff'){
    ctx.fillStyle=color;
    ctx.font='italic bold '+size+'px Arial';
    ctx.textAlign='center';
    ctx.fillText(text,x,y,width);
  }
  if(aston){
    title('cognizant',521,114,124,735);
    title('JUNIPER',124,129,23,115);
    title('aramco',522,305,150,713);
    title('ASTON MARTIN',528,352,23,291);
    title('JCB',892,133,34,102);
    title('18',114,310,98,143);
    title('COGNIZANT',430,486,96,746);
    title('18',949,489,112,136);
  }else if(ferrari){
    title('CEVA',522,106,49,119,'white');
    title('Ray-Ban',278,114,69,231);
    title('Santander',390,279,62,401);
    title('16',733,289,125,162);
    title('F E R R A R I',430,488,91,742,'#ffc600');
    title('16',949,487,98,138);
    ctx.fillStyle='#ffd214';ctx.strokeStyle='#b01419';ctx.lineWidth=6;
    ctx.beginPath();ctx.arc(705,91,81,0,Math.PI*2);ctx.fill();
    for(let i=0;i<9;i++){
      const a=(i-4)*.347;
      ctx.beginPath();ctx.moveTo(705+Math.sin(a)*24,148);
      ctx.lineTo(705+Math.sin(a)*80,93-Math.cos(a)*78);ctx.stroke();
    }
  }else{
  ctx.fillStyle=palette.a;
  ctx.beginPath();
  ctx.moveTo(0,8);
  ctx.bezierCurveTo(280,35,620,80,1024,126);
  ctx.lineTo(1024,135);
  ctx.bezierCurveTo(620,88,280,52,0,28);
  ctx.fill();
  title(bull?'ORACLE':'PETRONAS',481,132,89,547,'#fff');
  if(bull){
    ctx.fillStyle='#ffb500';ctx.beginPath();ctx.arc(444,278,83,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#ee1539';
    ctx.fill(new Path2D('M75 325 L120 304 105 278 166 282 Q216 212 325 239 L414 229 Q480 190 578 226 L675 272 723 250 690 288 737 319 678 333 631 317 576 324 528 353 421 359 486 323 466 298 339 314 248 300 203 337 128 351 180 315 196 290 165 295 128 291 140 314 Z'));
    title('Red Bull',839,249,64,289,'#ff2647');
  }else{
    for(let j=0;j<5;j++)for(let i=0;i<14;i++){
      const x=355+49*i+(j%2)*23,y=198+35*j;
      ctx.fillStyle='rgba(188,205,218,'+(.39+i*.038)+')';
      ctx.beginPath();
      for(let k=0;k<6;k++){
        const a=k*Math.PI/3,r=k%2?5:16;
        ctx.lineTo(x+r*Math.sin(a),y-r*Math.cos(a));
      }
      ctx.fill();
    }
    title('12',205,311,112,210,'#eeeeef');
  }
  if(id==='w16'){
    // The AMG strip is particularly visible from the chase camera at night.
    ctx.fillStyle='#c9d0d7';ctx.fillRect(73,382,712,120);
    title('/// AMG',430,480,106,579,'#101319');
    for(const x of [48,789]){ctx.fillStyle='#06dcc6';ctx.fillRect(x,381,20,122)}
  }else title(bull?'ORACLE':'PETRONAS',431,489,107,753);
  title(bull?'1':'12',947,485,103,122,bull?'#fa2844':palette.d);
  }
  const map=new THREE.CanvasTexture(canvas);
  map.anisotropy=4;
  return new THREE.MeshBasicMaterial({color:0xffffff,map,alphaTest:.31,side:THREE.DoubleSide});
}

function formula(id,L){
  const aston=id==='w11', bull=id==='rb20', silver=id==='w16',ferrari=id==='mp44';
  const g=new THREE.Group(),body=new THREE.Group();
  g.add(body);
  const M=paint(L.m), D=carbon, A=PH(L.a,{shininess:85});
  M.roughness=bull?.42:aston?.235:ferrari?.36:.31;
  M.clearcoat=bull?.08:1;
  M.metalness=silver?.6:.3;
  const trim=PH(bull?0xe31c39:aston?0x005347:silver?0x10131a:0xbc0a16);
  const rearWing=carbon;
  const labels=formulaGraphics(id,L);
  const block=(w,h,d,mat,x,y,z)=>box(w,h,d,mat,x,y,z,body);
  const c={g,body,M,D,A,b:block,wheels:[],pivots:[]};
  // Connect station rings, or open ribbons for wing blades and decals.
  function surface(rows,mat,closed=false,band,u){
    const p=[],ix=[],uv=[],n=rows[0].length;
    rows.forEach((row,i)=>row.forEach((v,j)=>{
      p.push(...v);
      const k=i*n+j;
      if(band)uv.push(u(i),1-band[j]/512);
      if(i&&(closed||j<n-1)){
        const next=i*n+(j+1)%n;
        ix.push(k-n,k,next,next,next-n,k-n);
      }
    }));
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    if(band)geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    if(closed)for(const end of [0,(rows.length-1)*n]){
      for(let j=1;j<n-1;j++)ix.push(end,end+j,end+j+1);
    }
    geo.setIndex(ix);geo.computeVertexNormals();
    const mesh=new THREE.Mesh(geo,mat);
    mesh.castShadow=!band;body.add(mesh);
    return mesh;
  }
  function hull(stations,mat){
    // More rounded shoulders on the monocoque and engine cover.
    const curves=[1,2,3].map(k=>stations.map(row=>[row[0],row[k]]));
    const samples=stations.slice(1).flatMap(([x],i)=>[0,.25,.5,.75].map(t=>stations[i][0]+(x-stations[i][0])*t)).concat(stations.at(-1)[0]);
    surface(samples.map(x=>{
      const [y,h,w]=curves.map(p=>evalProfile(p,x));
      return seq(23,t=>{
        const a=t*2*Math.PI*23/24,shape=v=>Math.sign(v)*Math.abs(v)**.65;
        return [x,y+h*(1+shape(Math.sin(a)))/2,w*shape(Math.cos(a))];
      });
    }),mat,true);
  }
  const r=.36;
  for(const front of [true,false])for(const s of [-1,1]){
    const x=front?1.8:-1.8,w=front?.30:.39,z=s*(1-w/2);
    const pivot=new THREE.Group();
    const {spin,cal}=wheel(r,w,s,{compound:silver?'#dedee6':'#f4dc25',n:10,cal:graphite,cap:aston?A:metal});
    pivot.position.set(x,r,z);pivot.add(spin,cal);g.add(pivot);
    spin.userData={r,rear:!front};c.wheels.push(spin);
    if(front)c.pivots.push(pivot);
    if(front){
      const duct=seq(12,t=>{
        const a=(.24+.51*t)*Math.PI;
        return [.379,.414].map(q=>[x+q*Math.cos(a),r+q*Math.sin(a),s*.702]);
      });
      surface(duct,D);
      surface(duct.map(([p])=>[p,[p[0],p[1],s*.794]]),D);
      strut([x-.171,.349,s*.681],[x-.269,.661,s*.704],.019,D,body);
    }
    for(const dx of [-.32,.27])for(const h of [.23,.46])
      strut([x+dx,h+.035,s*.18],[x,h,s*.72],.016,D,body);
    strut([x-.22,.54,s*.18],[x,.21,s*.7],.019,D,body);
  }
  hull([[-2.26,.12,.17,.53],[-1.36,.064,.058,.56],[-1.21,.06,.046,.87],[.54,.06,.055,.88],[.98,.09,.03,.28]],D);
  const nose=ferrari?[[1.31,.246,.273,.163],[1.82,.199,.181,.141],[2.277,.131,.116,.116],[2.62,.101,.074,.074],[2.746,.094,.046,.013]]:aston?[[1.3,.241,.284,.178],[1.74,.208,.208,.151],[2.12,.161,.152,.132],[2.43,.122,.109,.117],[2.635,.101,.077,.094],[2.68,.121,.036,.046]]:
    bull?[[1.35,.236,.258,.19],[2.17,.16,.147,.155],[2.59,.114,.084,.118],[2.63,.118,.062,.09]]:
    [[1.34,.28,.23,.176],[1.95,.216,.165,.143],[2.32,.149,.115,.124],[2.62,.103,.068,.086],[2.71,.11,.052,.042]];
  hull([[-1.98,.17,.26,.14],[-.64,.124,.5,.32],[.42,.152,.49,.305],[.91,.237,.36,.246],...nose],M);
  if(bull)hull([[2.13,.165,.159,.155],[2.59,.113,.09,.122],[2.635,.115,.067,.091],[2.64,.14,.01,.004]],A);
  if(silver)hull([[.22,.585,.064,.25],[.91,.534,.07,.21],...nose.map(([x,y,h,w])=>[x,y+h*.75,h*.29,w*.83])],M);
  surface([1,-1].map(s=>[[.92,.607,s*.088],[1.28,aston?.537:bull?.508:.533,s*.088]]),labels,false,[375,505],i=>(883+i*134)/1024);
  // The top of the tub and helmet trim are hidden inside the cockpit.
  c.cockpitHide=[block(.76,.035,.42,D,-.04,.64,0)];
  // Paint the competition markings onto the curved nose and individual wing blades.
  const print=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,alphaTest:.35,map:texture(512,512,ctx=>{
    const white='#f6f9fb';
    ctx.textAlign='center';
    const word=(str,y,h,w,col=white)=>{ctx.fillStyle=col;ctx.font='italic bold '+h+'px Arial';ctx.fillText(str,256,y,w)};
    if(ferrari){
      ctx.fillStyle='#ffd116';ctx.beginPath();ctx.arc(256,65,52,0,2*Math.PI);ctx.fill();
      ctx.lineWidth=5;ctx.strokeStyle='#d81617';
      for(let i=-3;i<=3;i++){
        ctx.beginPath();ctx.moveTo(256+6*i,108);ctx.lineTo(256+49*Math.sin(.42*i),65-49*Math.cos(.42*i));ctx.stroke();
      }
      crest(ctx,'ferrari',423,134,94);word('aws',161,48,160);word('Santander',215,44,218);word('VELAS',268,43,185);
    }else if(aston){
      word('aramco',59,58,219);word('JCB',119,53,146);word('PERONI',167,36,187);
      crest(ctx,'aston',256,226,179);
    }else if(bull){
      word('VISA',58,61,218);word('BYBIT',114,54,216);word('Mobil 1',161,44,202);word('HONDA',210,43,178);word('ORACLE',254,38,179);
    }else{
      const color=silver?'#111826':white;
      word('PETRONAS',52,55,230,color);word('AMG',109,53,163,color);word('IWC',157,42,148,color);
      ctx.strokeStyle=color;ctx.lineWidth=6;ctx.beginPath();ctx.arc(256,225,47,0,Math.PI*2);ctx.stroke();
      for(const t of [0,2.094,-2.094]){ctx.beginPath();ctx.moveTo(256,225);ctx.lineTo(256+Math.sin(t)*47,225-Math.cos(t)*47);ctx.stroke()}
    }
    word(aston?'aramco':bull?'Red Bull':ferrari?'Santander':'PETRONAS',384,104,460,bull?'#f92439':white);
    word(aston?'JCB':bull?'Mobil 1':ferrari?'V-Power':'IWC',496,81,396);
  })});
  const noseLines=[1,2,3].map(k=>nose.map(row=>[row[0],row[k]]));
  // Retain the game’s wet/night visibility strips recessed into carbon.
  for(const side of [-1,1]){
    const seam=seq(12,t=>{
      const x=1.41+.93*t,[y,h,w]=noseLines.map(a=>evalProfile(a,x));
      return [x,y+h*.69,side*w*.946];
    });
    tube(body,seam,.006,D);
    tube(body,seam.slice(7,11).map(([x,y,z])=>[x,y+.002,z+.004*side]),.003,lamp);
  }
  panel(body,seq(14,t=>{
    const x=1.327+t*(bull?.731:1.04);
    const [y,h,w]=noseLines.map(a=>evalProfile(a,x));
    return seq(6,q=>[x,y+h*(1-.095*Math.abs(2*q-1)**3)+.017,w*(.78-1.56*q)]);
  }),print,(u,v)=>[v,1-u*.55]);
  const cover=ferrari?[[-2.16,.371,.198,.052],[-1.64,.371,.367,.137],[-1.178,.379,.477,.231],[-.54,.41,.579,.164]]:aston?[[-2.18,.37,.23,.05],[-1.65,.38,.38,.153],[-1.19,.391,.498,.22],[-.52,.41,.596,.17]]:
    bull?[[-2.21,.34,.25,.045],[-1.65,.32,.39,.16],[-1.24,.33,.5,.238],[-.54,.39,.63,.184]]:
    [[-2.17,.35,.24,.035],[-1.63,.32,.402,.135],[-1.09,.36,.54,.228],[-.46,.42,.58,.189]];
  hull(cover,M);
  const fin=aston?.889:ferrari?.926:.873;
  plate(body,[[-2.034,.489,0],[-1.925,fin-.071,0],[-.528,.972,0],[-.602,.635,0]],bull?A:ferrari||aston?M:D);
  for(const s of [-1,1]){
    const channel=seq(10,t=>[-1.912+t*1.294,.67+t*.239,s*(.091+.084*Math.sin(t*Math.PI))]);
    if(!aston)tube(body,channel,.012,bull?trim:graphite);
  }
  const [airX,,,airW]=cover[3];
  const scoop=(x,y,z,mat,rx,ry,rz)=>{
    const m=new THREE.Mesh(new THREE.SphereGeometry(1,16,10),mat);
    m.scale.set(rx,ry,rz);m.position.set(x,y,z);body.add(m);return m;
  };
  // Rounded intake rim, inner lining and recessed opening at the roll hoop.
  const inlet=seq(24,t=>{
    const a=2*Math.PI*t,h=Math.sin(a);
    return [airX+.144,.926+.113*h,airW*Math.cos(a)*(bull?.91:1-.22*h)];
  });
  surface(inlet.map(([x,y,z])=>[[airX-.24,.87+(y-.926)*.78,z*.97],[x-.083,y,z],[x,y-.003,z],
    [x+.004,.923+(y-.926)*.815,z*.839]]),bull?A:ferrari||aston?M:D);
  surface(inlet.map(([x,y,z])=>[[x+.004,.923+(y-.926)*.815,z*.839],[x-.074,.924+(y-.926)*.67,z*.71]]),D);
  plate(body,inlet.map(([x,y,z])=>[x-.074,.924+(y-.926)*.67,z*.71]),ink);
  if(aston||silver)strut([airX+.142,.836,0],[airX+.142,1.021,0],.009,D,body);
  block(.034,.102,.034,D,airX,1.082,0);
  block(.084,.038,.23,bull?A:D,airX,1.134,0);
  c.helmet=scoop(-.075,.729,0,bull?A:ferrari?trim:aston?PH(0x003c34):metal,.143,.15,.133);
  c.visor=scoop(.008,.747,0,visorMat,.079,.052,.13);
  for(const s of [-1,1]){
    c.cockpitHide.push(tube(body,[[-.19,.786,.059*s],[-.097,.807,.119*s],[.018,.792,.107*s],[.064,.783,0]],.009,ferrari?BA(0xe9f6ff):A));
    tube(body,[[-.311,.656,.216*s],[-.194,.669,.231*s],[.101,.663,.218*s],[.361,.632,.128*s]],.021,D);
  }
  c.cockpitHide.push(strut([.36,.635,0],[.286,.843,0],.016,D,body));
  for(const s of [-1,1])c.cockpitHide.push(tube(body,[[-.41,.658,s*.246],[-.32,.803,s*.26],[-.14,.86,s*.258],[.112,.861,s*.222],[.245,.852,s*.14],[.286,.843,0]],.029,graphite));
  // x, upper edge, outside radius, lower edge, undercut
  const pods=ferrari?[[-1.565,.287,.358,.127,.069],[-1.222,.48,.682,.126,.142],[-.984,.591,.806,.132,.154],[-.59,.664,.869,.149,.151],[-.214,.681,.899,.156,.136],[.087,.675,.891,.197,.113],[.331,.662,.862,.236,.131],[.487,.599,.767,.29,.173]]:aston?[[-1.64,.32,.305,.184,.05],[-1.42,.493,.485,.204,.105],[-1.23,.606,.674,.221,.211],[-1,.652,.793,.244,.252],[-.73,.669,.842,.251,.302],[-.33,.675,.876,.259,.326],[.058,.671,.881,.278,.351],[.321,.652,.855,.311,.339],[.503,.617,.796,.343,.261]]:
    bull?[[-1.49,.25,.33,.146,.04],[-1,.39,.542,.132,.15],[-.55,.586,.785,.184,.26],[-.12,.664,.845,.24,.305],[.32,.652,.816,.342,.32]]:
    [[-1.61,.233,.279,.152,.02],[-1.1,.385,.56,.144,.126],[-.51,.516,.735,.185,.18],[.02,.589,.789,.204,.142],[.43,.612,.777,.272,.168]];
  // The front of the survival cell sweeps into the inlets on each side.
  for(const s of [-1,1]){
    const podColour=silver?trim:M;
    // Stay inboard of the intake lips, especially the RB20’s narrow duct.
    if(!aston)surface([[.029,.603,.441,.168],[.298,.571,.35,.178],[.46,.516,.31,.222],[.518,.379,.299,.229],[.677,.273,.251,.171]]
      .map(([x,h,w,l])=>[[x,.16,s*.164],[x,l,s*(w-.146)],[x,(h+l)*.43,s*w],[x,h-.027,s*w],[x,h,s*.176]]),podColour,true);
    // Leading edge of the floor and a slotted turning vane.
    for(let i=0;i<3;i++){
      const z=s*(.466+i*.125);
      plate(body,[[.05,.097,z],[.624,.097,z],[.74,.159,z],[.616,.232,z],[.424,.209,z]],D);
    }
  }
  const wingY=t=>aston?.791+.151*t**4:ferrari?.796+.144*Math.abs(t)**3:bull?.784+.159*t**4:.849+.084*t*t-.024*Math.sin(t*t*Math.PI);
  for(const s of [-1,1]){
    const flank=pods.map(([x,y,w,b,u])=>[
      [x,b,.162*s],[x,b,(w-u)*s],[x,y-(y-b)*(aston?.59:.62),(w-(aston?.012:.018))*s],
      [x,y-.061,w*s],[x,y-.019,(w-.032)*s],[x,y,(w-.089)*s],[x,y-(ferrari?.084:.027),(w*.67)*s],[x,y-(ferrari?.068:.013),.187*s]
    ]);
    surface(flank,silver?trim:M,true);
    if(ferrari)badge(body,'ferrari',(u,v)=>[.612+s*u*.102,.474+v*.102,s*(.288-.009*u*s-.01*v)]);
    if(silver){
      // A rolled shoulder merging with the upper engine cowl above the undercut.
      surface(flank.slice(1).map(row=>row.slice(4).map(([a,h,z])=>[a,h+.009,z])),M);
    }
    const decal=(rows,band)=>{
      if(s<0)rows.reverse();
      const start=rows[0][0][0],length=rows.at(-1)[0][0]-start;
      surface(rows,labels,false,band,i=>(rows[i][0][0]-start)/length);
    };
    decal(flank.map(row=>[row[3],row[2]].map(([x,y,z])=>[x,y,z+s*.012])),[0,179]);
    decal(cover.map(([x,y,h,w])=>[
      [x,y+h+.004,s*w*.69],[x,y+h*.83,s*(w*.978+.014)],[x,y+h*.45,s*(w+.011)]
    ]),[182,240,366]);
    const [x,y,w,b,u]=pods.at(-1);
    // Roll each intake lip down the inside wall to a dark throat.
    const intake=seq(42,t=>{
      const a=t*Math.PI*2,pow=v=>Math.sign(v)*Math.abs(v)**(aston?.46:bull?.54:silver?.62:.8);
      return [x+.054,y-(bull?.092:.127)+(bull?.039:aston?.077:.069)*pow(Math.sin(a)),
        s*(.525+(w-.342)*.49*pow(Math.cos(a)))];
    });
    const throat=intake.map(([a,h,z])=>[a-.049,h+.005,z*.95]);
    surface(intake.map((p,i)=>[p,throat[i]]),graphite);
    plate(body,throat,ink);tube(body,intake,.012,ferrari||aston?M:D);
    surface([[x-.201,y+.005],[x+.06,y-.019],[x+.067,y-.041]].map(([a,h])=>[[a,h,s*.204],[a-.037,h-.005,s*(w-.042)]]),ferrari||bull||aston?M:D);
    if(ferrari){
      for(let k=0;k<13;k++){
        const a=-.986+.072*k,h=.525+.09*Math.min(1,k*.17);
        surface([[a,h],[a+.023,h+.006]].map(([p,q])=>[[p,q+.013,s*.332],[p-.042,q+.003,s*.556]]),ink);
      }
      tube(body,[[-1.51,.286,s*.36],[-1.191,.492,s*.625],[-.69,.667,s*.775],[-.039,.682,s*.805],[.34,.655,s*.789]],.021,M);
    }else if(aston){
      // Launch AMR22. The long cooling banks follow the top of the shelf.
      const samplePod=k=>pods.map(row=>[row[0],row[k]]);
      const heights=samplePod(1), widths=samplePod(2);
      const louvre=(x,z,lift)=>{
        const w=evalProfile(widths,x),h=evalProfile(heights,x);
        const t=Math.max(0,(z-w*.67)/(w*.33-.089));
        return [x,h-.027+.027*t+lift,s*z];
      };
      for(let k=0;k<17;k++){
        const a=-1.112+k*.074,z=evalProfile(widths,a)-.133;
        const lines=seq(5,t=>{
          const x=a+.065*(1-t),v=.315+(z-.315)*t;
          return [louvre(x,v,.011),louvre(x+.036,v,.009),louvre(x+.045,v,.017)];
        });
        surface(lines,ink);surface(lines.map(row=>[row[2],louvre(row[2][0]+.011,Math.abs(row[2][2]),.006)]),M);
      }
      surface(flank.slice(1).map(row=>[0,.017].map(h=>[row[2][0],row[2][1]+h,row[2][2]+s*.011])),A);
      tube(body,[[.552,.393,s*.367],[.54,.394,s*.665],[.479,.423,s*.796],[.321,.449,s*.855]],.011,A);
      surface(pods.slice(1).map(([a,h,w,b,u])=>[[a,.104,s*(w-u)],[a,b+.01,s*(w-u+.045)],[a,b+.065,s*(w-u+.093)]]),D);
    }else if(bull){
      // Split roll-hoop ducts taper down into the cooling channels.
      surface([[-1.75,.536,.152,.018],[-1.14,.677,.248,.067],[-.73,.808,.26,.084],[-.454,.856,.222,.063]]
        .map(([a,h,z,d])=>[[a,h-d,s*(z-d)],[a,h-d,s*(z+d)],[a,h,s*(z+d)],[a,h+d*.53,s*z],[a,h,s*(z-d)]]),M,true);
      scoop(-.452,.839,s*.222,ink,.014,.046,.061);
      plate(body,[[x+.045,.34,s*.309],[x+.067,.637,s*.32],[x+.065,.632,s*.375],[x+.045,.32,s*.353]],ink);
    }else{
      line(c,[[-1.46,.315,s*.42],[-.51,.524,s*.67],[.416,.615,s*.687]],.014,A);
    }
    const podStart=body.children.length;
    strut([.344,.57,s*.24],[.37,.693,s*.616],.014,D,body);
    scoop(.37,.702,s*.637,ferrari||bull||aston?M:A,.069,.034,.105);
    scoop(.324,.705,s*.637,metal,.022,.023,.082);
    if(aston)tube(body,[[.414,.705,s*.56],[.436,.705,s*.636],[.413,.705,s*.714]],.006,A);
    tagExterior(body,podStart,'pod');
    // Independent wing sweep, camber and flap count for the three packages.
    for(let j=0;j<4;j++){
      const rows=[0,.21,.42,.66,.84,.986].map(t=>{
        const sweep=aston?.12*t+.077*t**4:bull?.177*t*t:ferrari?.224*t:.105*t+.156*t**4;
        const x=2.772-sweep-j*.12;
        const h=.088+.042*t+j*.047*(.66+.54*Math.sin(3*t))+(bull?.038*t**3:silver?.028*Math.sin(5*t):0);
        return [[x,h,s*t],[x-(j?.11:.17),h+.035+j*.006,s*t]];
      });
      surface(rows,D);
      if(j===0||j===2){
        const printRows=rows.slice(2,5).map(row=>row.map(([x,y,z])=>[x+.003,y+.006,z]));
        if(s>0)printRows.reverse();
        panel(body,printRows,print,(u,v)=>[u,(j===0?.227:.004)+v*.212]);
      }
      tube(body,rows.map(row=>row[0]),.007,bull&&j===3?trim:graphite);
    }
    plate(body,[[2.121,.081],[2.118,.265],[2.202,.321],[2.422,.277],[2.583,.139],[2.602,.086]].map(([x,y])=>[x,y,s*.989]),D);
    tube(body,[[2.119,.26],[2.231,.311],[2.422,.272],[2.573,.15]].map(([x,y])=>[x,y,s*.99]),.009,aston?A:bull?trim:ferrari?M:A);
    if(aston)tube(body,[[2.12,.081,.989*s],[2.37,.08,.989*s],[2.602,.086,.989*s]],.008,A);
    if(bull||silver)tube(body,[[.45,.61,s*.19],[1.31,aston?.487:bull?.467:.509,s*.118],[2.12,.307,s*.082]],.011,bull?trim:A);
    const span=aston?.601:bull?.612:.583;
    const wing=[0,.36,.69,.87,1].map(t=>{
      const z=t*span*s,y=wingY(t),x=-2.48+.078*t*t;
      return [[x+.294,y+.043,z],[x+.08,y,z],[x-.057,y+.053,z],[x-.131,y+.201,z]];
    });
    surface(wing,rearWing);
    line(c,wing.map(row=>row[0]),.018,D);
    tube(body,wing.map(row=>row[3]),.012,bull?trim:ferrari?graphite:A);
    surface(wing.at(-1).map(([x,y,z])=>[[x,y,z],[x+.089,.662,z*.95],[x+.206,.39,z*.88]]),D);
    strut([-2,.335,s*.124],[-2.344,.884,s*.124],.024,D,body);
    block(.37,.03,.019,A,-2.19,.41,s*.51);
  }
  const stations=[-1,-.87,-.69,-.36,0,.36,.69,.87,1];
  // Opposite wing faces need independent reading directions.
  for(const face of [-1,1])surface(stations.map(t=>{
    const z=t*(aston?.601:bull?.612:.583),x=-2.48+.078*t*t;
    return [[x-.131+face*.01,wingY(t)+.201,z],
            [x-.057+face*.01,wingY(t)+.053,z]];
  }),labels,false,[371,512],i=>.013+(1-face*stations[i])*.409);
  // Flared exhaust, spine and rear rain-light matrix between the beam wings.
  tailpipes(c,-2.304,.558,[0],.081,.367);
  for(const s of [-1,1]){
    tube(body,[[-1.974,.223,s*.204],[-2.213,.212,s*.248],[-2.346,.358,s*.482]],.021,D);
    const tip=s*(aston?.601:bull?.612:.583);
    const edge=-2.403;
    strut([edge,.544,tip],[edge,.738,tip],.016,D,body);
    for(let j=0;j<6;j++)block(.012,.016,.017,ruby,edge-.016,.574+j*.027,tip);
    for(let j=0;j<4;j++)strut([-.644-j*.141,.09,s*.807],[-.784-j*.141,.133,s*.852],.011,D,body);
  }
  for(const s of [-1,1]){
    surface(seq(12,t=>{
      const h=.47+(bull?.139:ferrari?.098:silver?.067:.027)*t*t,z=s*.514*t;
      return [[-2.08,h-.014,z],[-2.26,h,z],[-2.394,h+.071,z]];
    }),D);
  }
  fins(c,7,.89,-2.21,.155,.44,.147);
  return finish(c,[airX,1.16,0],rain=>{
    block(.091,.184,.103,graphite,-2.341,.315,0);
    for(let j=0;j<5;j++)for(let k=-1;k<=1;k++)block(.009,.021,.019,rain,-2.393,.259+j*.029,k*.027);
  });
}

// Driver parts are baked once in joint-local coordinates. A clone shares
// vertex buffers, while the pose uses only that car's transforms.
const fabric=new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide,shininess:17,specular:0x13151b});
function driverPart(draw,material=fabric){
  const pos=[],normal=[],index=[],rgb=[];
  function add(geo,colour,x,y,z){
    const base=pos.length/3,co=new THREE.Color(colour);
    geo.translate(x,y,z);
    const a=geo.attributes.position;
    pos.push(...a.array);normal.push(...geo.attributes.normal.array);
    for(let i=0;i<a.count;i++)rgb.push(co.r,co.g,co.b);
    for(const k of geo.index.array)index.push(base+k);
    geo.dispose();
  }
  draw((col,x,y,z,a,b,c,n=10)=>add(new THREE.SphereGeometry(1,n,Math.max(5,n>>1)).scale(a,b,c),col,x,y,z),
    (col,x,y,z,r1,r2,len)=>add(new THREE.CylinderGeometry(r1,r2,len,12),col,x,y,z),add);
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));geo.setIndex(index);
  return new THREE.Mesh(geo,material);
}
function sportWheel(id){
  return Dynamics.profiles[id].openWheel||Dynamics.profiles[id].electric||['499p','valkyrie','rb17','m4gt3','gt3rs','solus','z06gt3','f80','bolide','huayra'].includes(id);
}
function fitDriver(m){
  const id=m.carId,formula=Dynamics.profiles[id].openWheel;
  const sport=sportWheel(id),aston=id==='w11';
  const suit=aston?0x004337:id==='mp44'||id==='499p'?0x990812:id==='rb20'?0x111333:0x1c2029;
  const accent=aston?0xd6ef26:CARS.find(car=>car.id===id).ui;
  const white=0xeeeeed,dark=0x10121a,strap=0x242635;
  const head=driverPart((ball,band)=>{
    ball(aston?0x005d50:white,0,0,0,.135,.141,.124,22);
    ball(suit,.025,-.059,0,.126,.073,.117,16);
    band(dark,0,-.099,0,.117,.109,.024);
    band(accent,0,-.083,0,.118,.115,.009);
    ball(accent,0,.119,0,.086,.026,.064,12);
    ball(suit,0,.13,0,.068,.017,.036,12);
    ball(dark,.059,.013,0,.099,.061,.125,18);
    ball(white,.059,.064,0,.086,.013,.112,16);
    for(const s of [-1,1]){
      ball(accent,-.064,.033,s*.094,.064,.011,.019);
      ball(suit,-.043,.066,s*.097,.062,.014,.019);
      ball(0x909699,.019,.01,s*.123,.016,.016,.005);
      ball(dark,.021,.01,s*.128,.008,.008,.003);
      for(let j=0;j<3;j++)ball(dark,.143,-.053-j*.009,s*.026,.008,.0035,.023,6);
    }
  },alloy);
  head.position.copy(m.helmet.position);
  if(formula)head.position.y=.728;
  // A curved, tinted shield behind the tear-off fasteners.
  const visor=new THREE.Mesh(new THREE.SphereGeometry(1,20,8,Math.PI*.56,Math.PI*.88,1.02,1.13)
    .scale(.102,.086,.127).translate(.059,.015,0),visorMat);
  visor.position.copy(head.position);
  m.body.remove(m.helmet,m.visor);
  m.helmet.geometry.dispose();m.visor.geometry.dispose();
  m.helmet=head;m.visor=visor;
  const driver=new THREE.Group();
  driver.position.copy(head.position);driver.name='raceSuit';
  m.body.add(driver,head,visor);m.cockpitHide.push(driver);
  const torso=driverPart((ball,band,add)=>{
    ball(suit,.036,-.309,0,.119,.212,.181,16);
    band(dark,0,-.139,0,.085,.107,.088);
    ball(0x999da0,.159,-.369,0,.018,.034,.034);
    ball(0xa3090f,.175,-.369,0,.008,.022,.022);
    for(const s of [-1,1]){
      ball(suit,.014,-.187,s*.14,.084,.077,.078);
      add(new THREE.BoxGeometry(.032,.26,.052).rotateX(s*.21).rotateZ(.29),strap,.121,-.257,s*.081);
      add(new THREE.BoxGeometry(.013,.083,.04).rotateX(s*.21).rotateZ(.29),accent,.127,-.204,s*.087);
      ball(dark,.223,-.469,s*.096,.201,.074,.076);
    }
  });
  driver.add(torso);
  const wheel=new THREE.Group();wheel.name='exteriorWheel';
  wheel.position.set(formula?.346:.421,formula?-.117:-.198,0);
  wheel.rotation.order='ZXY';wheel.rotation.z=.21;driver.add(wheel);
  const radius=sport?.135:.151;
  wheel.add(driverPart((ball,band,add)=>{
    const rim=new THREE.TorusGeometry(radius,.015,6,28).rotateY(Math.PI/2);
    if(sport)rim.scale(1,.66,1);
    add(rim,dark,0,0,0);
    add(new THREE.BoxGeometry(.042,sport?.101:.062,radius*1.66),strap,0,0,0);
    ball(accent,0,radius*(sport?.66:1),0,.016,.016,.01);
  }));
  const gloves=driverPart((ball,band,add)=>{
    for(const s of [-1,1]){
      const z=s*radius;
      ball(suit,-.026,0,z,.04,.057,.039,16);
      // Stitched knuckle guards follow the outside curve of the curled fingers.
      for(let k=0;k<4;k++){
        const y=.035-.019*k,x=-.039-.01*Math.sin((k+.5)*Math.PI/4);
        ball(strap,x,y,z+s*.021,.01,.009,.012,10);
        ball(accent,x-.008,y,z+s*.023,.004,.005,.009,8);
      }
      ball(dark,.002,0,z,.033,.047,.033);
      ball(strap,-.061,.007,z,.008,.034,.021,14);
      for(let k=0;k<3;k++)add(new THREE.BoxGeometry(.004,.006,.026-.004*k)
        .rotateX(s*.48),accent,-.069,.021-.01*k,z);
      // The four fingertips curl over the outer edge, the thumb rests inside.
      for(let k=0;k<4;k++){
        const y=.033-.021*k,h=.035-.002*k;
        ball(suit,.006,y,z+s*.021,h,.012,.018,8);
        ball(k===0?white:strap,.027,y,z+.003*s,.015,.011,.023,8);
        ball(white,-.012,y,z+s*.037,.017,.002,.0026,6);
      }
      add(new THREE.SphereGeometry(1,10,6).scale(.027,.034,.014).rotateX(-s*.54),suit,-.025,.022,z-.031*s);
      ball(white,-.021,.048,z-.041*s,.019,.009,.011);
    }
  });
  gloves.name='gloves';wheel.add(gloves);
  const sleeve=driverPart((ball,band)=>{
    band(suit,0,.49,0,.042,.064,.99);ball(suit,0,.026,0,.063,.181,.063);
    band(strap,0,.877,0,.043,.052,.223);
    band(accent,0,.801,0,.051,.052,.029);band(white,0,.845,0,.051,.051,.014);band(suit,0,.948,0,.045,.047,.034);
  });
  const upper=driverPart((ball,band)=>{
    band(suit,0,.5,0,.059,.07,1);
    band(accent,0,.25,0,.07,.071,.047);
  });
  for(const s of [-1,1]){
    const a=upper.clone(),b=sleeve.clone();a.name='upper'+s;b.name='sleeve'+s;
    driver.add(a,b);
  }
  bindDriver(m);
  poseDriver(m,0,0,0);
}
// Two-link elbow solve with a downward/outward bend. The wrist is computed
// from the same wheel matrix as the gloves, including the column rake.
function armSolver(parent,wheel,centre,radius){
  const arms=[-1,1].map(s=>({
    s,upper:parent.getObjectByName('upper'+s),lower:parent.getObjectByName('sleeve'+s),
    shoulder:new V3(.024,-.192,s*.171).add(centre),grip:new V3(-.051,0,s*radius)
  }));
  const wrist=new V3(),dir=new V3(),bend=new V3(),elbow=new V3(),axis=new V3();
  function place(mesh,a,b){
    mesh.position.copy(a);axis.subVectors(b,a);
    mesh.scale.y=axis.length();mesh.quaternion.setFromUnitVectors(UP,axis.normalize());
  }
  return function update(pivot){
    wheel.updateMatrix();
    if(pivot)pivot.updateMatrix();
    for(const arm of arms){
      wrist.copy(arm.grip).applyMatrix4(wheel.matrix);
      if(pivot)wrist.applyMatrix4(pivot.matrix);
      dir.subVectors(wrist,arm.shoulder);
      const d=dir.length();dir.normalize();
      bend.set(-.15,-1,.52*arm.s);
      bend.addScaledVector(dir,-dir.dot(bend)).normalize();
      const side=Math.sqrt(Math.max(0,.283**2-(d*.5)**2));
      elbow.copy(arm.shoulder).addScaledVector(dir,d*.5).addScaledVector(bend,side);
      place(arm.upper,arm.shoulder,elbow);place(arm.lower,elbow,wrist);
    }
  };
}
function bindDriver(m){
  const driver=m.body.getObjectByName('raceSuit'),wheel=driver.getObjectByName('exteriorWheel');
  const radius=sportWheel(m.carId)?.135:.151;
  m.driver={wheel,pose:armSolver(driver,wheel,new V3(),radius)};
}
function poseDriver(m,angle,lateral,longitudinal){
  const d=m.driver;
  if(!d||m.midCar.visible||m.distant.visible)return;
  m.helmet.rotation.set(-lateral*.035,-angle*.081,-longitudinal*.047);
  m.visor.rotation.copy(m.helmet.rotation);
  if(d.last===angle)return;
  d.last=angle;d.wheel.rotation.x=angle;d.pose();
}
function onboardArms(m,root,pivot,wheel,r,sport){
  const source=m.driver.wheel.parent;
  for(const part of source.children)if(part.name.startsWith('upper')||part.name.startsWith('sleeve'))root.add(part.clone());
  const hands=m.driver.wheel.getObjectByName('gloves').clone();
  const grip=sport?.135:r;
  hands.scale.z=grip/(sport?.135:.151);wheel.add(hands);
  const solve=armSolver(root,wheel,cockpitEye(m),grip);
  let last;
  return ()=>{if(last!==wheel.rotation.x){last=wheel.rotation.x;solve(pivot)}};
}

const NEWCARS = [
  { id:'evija', name:'Lotus Evija', build:L=>electricGT('evija',L), ui:'#ffcc14', liv:{m:'#ffbd03',d:'#15171a',a:'#a9b3be'} },
  { id:'neverar', name:'Rimac Nevera R', build:L=>electricGT('neverar',L), ui:'#96d8c1', liv:{m:'#6d9c90',d:'#101520',a:'#bac9cd'} },
  { id:'owl', name:'Aspark Owl', build:L=>electricGT('owl',L), ui:'#ffbf40', liv:{m:'#c2cbde',d:'#161924',a:'#eb9e23'} },
  { id:'fulminea', name:'Estrema Fulminea', build:L=>electricGT('fulminea',L), ui:'#178aff', liv:{m:'#0256c2',d:'#090f1b',a:'#69c8ff'} },
  { id:'terzo', name:'Lamborghini Terzo Millennio', build:L=>specialCar('terzo',L), ui:'#ff7226', liv:{m:'#383f49',d:'#10131a',a:'#ff620f'} },
  { id:'bolide', name:'Bugatti Bolide', build:L=>specialCar('bolide',L), ui:'#18a8ff', liv:{m:'#0889f5',d:'#101319',a:'#139dff'} },
  { id:'huayra', name:'Pagani Huayra R Evo', build:L=>specialCar('huayra',L), ui:'#e6bc76', liv:{m:'#d9dfed',d:'#121317',a:'#b49561'} },
  { id:'m4gt3', name:'BMW M4 GT3 EVO', build:L=>roadCar('m4gt3',L), ui:'#238fff', liv:{m:'#f3f5ff',d:'#121420',a:'#e20d23'} },
  { id:'rb17', name:'Red Bull RB17', build:L=>roadCar('rb17',L), ui:'#305aff', liv:{m:'#123bc0',d:'#12152a',a:'#ffbe09'} },
  { id:'solus', name:'McLaren Solus GT', build:L=>roadCar('solus',L), ui:'#88dfff', liv:{m:'#7fd7fb',d:'#101620',a:'#ff810b'} },
  { id:'f80', name:'Ferrari F80', build:L=>roadCar('f80',L), ui:'#ff1a29', liv:{m:'#de0719',d:'#131218',a:'#ffbb14'} },
  { id:'z06gt3', name:'Corvette Z06 GT3.R', build:L=>roadCar('z06gt3',L), ui:'#d9a842', liv:{m:'#d7a442',d:'#111315',a:'#06864a'} },
  { id:'w11', name:'Aston Martin AMR22 #18 (2022)', short:'AMR22', build:L=>formula('w11',L), ui:'#00aa91', liv:{m:'#005347',d:'#f3ffff',a:'#c8f10b'} },
  { id:'rb20', name:'Red Bull Racing RB20 (2024)', short:'RB20', build:L=>formula('rb20',L), ui:'#ffb400', liv:{m:'#151e36',d:'#0a0c12',a:'#ffb400'} },
  { id:'w16', name:'Mercedes-AMG F1 W16 (2025)', short:'W16', build:L=>formula('w16',L), ui:'#9da6ac', liv:{m:'#9ca5ad',d:'#151C26',a:'#04ccbc'} },
  { id: 'mp44',     name: 'Ferrari F1-75 (2022)', short:'F1-75', build:L=>formula('mp44',L), ui: '#e82035', liv: { m: '#b80819', d: '#101117', a: '#ffcc16' } },
  { id: 'gt3rs',    name: 'Porsche 911 GT3 R rennsport',     build: L=>roadCar('gt3rs',L),    ui: '#d9dde5', liv: { m: '#e4e6e9', d: '#17181c', a: '#d5121e' } },
  { id: 'svj',      name: 'Aventador SVJ',  build: L=>roadCar('svj',L),      ui: '#ffda00', liv: { m: '#ffcc03', d: '#15171a', a: '#fff170' } },
  { id: 'valkyrie', name: 'Valkyrie',       build: L=>roadCar('valkyrie',L), ui: '#4f7dff', liv: { m: '#1b2f6b', d: '#14161c', a: '#c5ff2e' } },
  { id: 'm720s',    name: 'McLaren Speedtail',   build: L=>roadCar('m720s',L),    ui: '#ff8000', liv: { m: '#f24c04', d: '#15161a', a: '#cdd3dc' } }
];

/* ---------- registry used by the game's car selector ---------- */
const DEFS = [
  { id:'499p', name:'Ferrari 499P #50', build:ferrari499, ui:'#ffca13', liv:{m:'#bd0009',d:'#111218',a:'#ffae02'} },
  { id: 'laferrari', name: 'LaFerrari Aperta', build: L=>roadCar('laferrari',L), ui: '#e10600', liv: { m: '#d40000', d: '#101010', a: '#f2c200' } },
  { id: 'chiron',    name: 'W16 Mistral',    build: L=>roadCar('chiron',L),    ui: '#2f7bff', liv: { m: '#1f5fd0', d: '#22366b', a: '#16baff' } },
  { id: 'jesko',     name: 'Koenigsegg Jesko Attack',     build: L=>roadCar('jesko',L),     ui: '#ff6818', liv: { m: '#ff590c', d: '#15181d', a: '#f05307' } }
];
return { sportWheel, fitDriver, bindDriver, poseDriver, onboardArms, DEFS: [...DEFS, ...NEWCARS], carbon, roadProfiles, mergeCar, headlights, lamp, lensGlass };
})();

const LINEUP=['mp44','laferrari','chiron','jesko','gt3rs','svj','valkyrie','m720s','w11','rb20','w16','499p','m4gt3','rb17','solus','f80','z06gt3','terzo','bolide','huayra','evija','neverar','owl','fulminea'];
function tagCar(m,id){
 m.carId=id;m.glass=[]; refineVehicle(m,id);
 if(!Dynamics.profiles[id].openWheel){
   // Keep the driver and camera on the original body transform. The close-
   // fitting shell has only a few centimetres of travel over the slicks.
   const shell=m.shell=new THREE.Group();
   shell.rotation.order='ZYX';
   for(const part of [...m.body.children]){
     if(part!==m.helmet&&part!==m.visor)shell.add(part);
   }
   m.body.add(shell);
 }
 HC.fitDriver(m);
 m.body.traverse(o=>{if(o.isMesh&&o.material&&o.material.transparent&&o.material.opacity<.9&&o.material.side===THREE.DoubleSide)m.glass.push(o)});
 return m;
}
const CARS=LINEUP.map(id=>{const d=HC.DEFS.find(q=>q.id===id);return{id,name:d.name,short:d.short,liv:d.liv,ui:d.ui,
 build:()=>tagCar(HC.mergeCar(d.build(d.liv),id),id)}});

// An original strip-light panorama supplies clear-coat and windscreen highlights.
let reflection,paintTarget;
function buildPaintEnvironment(){
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;
    const g=canvas.getContext('2d'),grad=g.createLinearGradient(0,0,0,256);
    for(const [h,c] of [[0,'#6e8296'],[.41,'#dce8f2'],[.5,'#84909b'],[.51,'#141820'],[1,'#333942']])grad.addColorStop(h,c);
    g.fillStyle=grad;g.fillRect(0,0,512,256);
    for(let k=0;k<6;k++){
      g.fillStyle='#f3f6ff';g.fillRect(12+87*k,62,67,8);g.fillRect(15+87*k,74,64,2);
      g.fillStyle='#88939e';g.fillRect(16+87*k,153,65,2);
      g.fillStyle='#313c50';g.fillRect(15+87*k,103,64,12);
      g.fillStyle='#232937';g.fillRect(80+87*k,80,14,64);
    }
    const t=new THREE.CanvasTexture(canvas);t.mapping=THREE.EquirectangularReflectionMapping;
    const gen=new THREE.PMREMGenerator(renderer);
    try{
      paintTarget=gen.fromEquirectangular(t);
      reflection=paintTarget.texture;
    }finally{gen.dispose();t.dispose()}
}
function paint(color){
  if(!reflection)buildPaintEnvironment();
  return new THREE.MeshPhysicalMaterial({color,metalness:.42,roughness:.218,clearcoat:1,clearcoatRoughness:.185,
    envMap:reflection,envMapIntensity:.46,side:THREE.DoubleSide});
}
// Keep the major paint boundaries in the silhouette mesh, even in a small mirror.
// Each ribbon follows the actual width and crown samples. Everything is baked into
// one vertex-colour draw with the wheels, wing and lights below.
function distantShell(id,profile,primary,accent){
 const data=[],colors=[],indices=[],paint=new THREE.Color();
 const black=0x10131b,red=0xe21223,blue=0x126acc,light=0x30aaff;
 const bmw=id==='m4gt3',porsche=id==='gt3rs',corvette=id==='z06gt3';
 const points=profile.body;
 function quad(a,b,c,d,color){
  const start=data.length/3;
  data.push(...a,...b,...c,...d);
  paint.set(color);
  for(let j=0;j<4;j++)colors.push(paint.r,paint.g,paint.b);
  indices.push(start,start+1,start+2,start,start+2,start+3);
 }
 function panel(x,s,j,i){
  if(j===0)return black;
  if(bmw){
   if(x>1)return s<0?black:primary;
   if(s>0&&x<-.84)return red;
   if(x>.5)return s<0?red:primary;
   if(j<4&&(i+j)%4===0)return 0x052d83;
   return j>3?light:blue;
  }
  if(porsche){
   if(j>=5&&x>.97)return j===6&&x<1.83?black:red;
   if(j<5){
    const v=x-.11*j;
    if(v>-.78&&v<.15)return red;
    if(v>-.99&&v<.63)return light;
   }
  }
  if(corvette){
   if(j>=6&&x>.97&&x<1.9)return black;
   if(j<4&&x<-.23&&x>-.64)return black;
   if(j<4&&x<-.64&&x>-.99)return accent;
  }
  if(id==='bolide'&&x<1.26&&j!==5)return black;
  if(id==='terzo'&&Math.abs(x)<.85&&j<4)return black;
  if(id==='neverar'&&(Math.abs(x)<.89&&j===3||x>1&&x<1.82&&j>5))return black;
  if(id==='evija'&&Math.abs(x)<.91&&j>0)return primary;
  if(id==='owl'&&j>0)return primary;
  if(id==='huayra'&&j===5&&Math.abs(x)>.81)return accent;
  if(id==='f80'&&x>2&&j>=4)return black;
  if(profile.proto&&j<3&&Math.abs(x)<1.04)return black;
  if(id==='solus'&&j===7&&x>0)return accent;
  if(id==='jesko'&&j===7&&x>.94&&x<1.72)return black;
  return primary;
 }
 function section([x,y,f,w],s){
  const edge=w-.039;
  return [[x,.101,s*edge*.92],[x,.185,s*edge*.96],
   [x,.206+f*.22,s*edge*.97],[x,.107+f*.57,s*edge],
   [x,f*.93,s*edge],[x,f,s*w*.834],[x,(y+f)*.5,s*w*.529],[x,y,s*w*.166],[x,y,0]];
 }
 for(const s of [-1,1]){
  let a=section(points[0],s);
  for(let i=1;i<points.length;i++){
   const lo=points[i-1],hi=points[i];
   const count=Math.ceil((hi[0]-lo[0])/.275);
   for(let k=1;k<=count;k++){
    const b=section(hi.map((p,l)=>lo[l]+(p-lo[l])*k/count),s);
    for(let j=0;j<8;j++)quad(a[j],b[j],b[j+1],a[j+1],panel((a[j][0]+b[j][0])/2,s,j,i+k));
    a=b;
   }
  }
  for(const front of [false,true]){
   const e=section(front?points.at(-1):points[0],s);
   const center=p=>[p[0],p[1],0];
   for(let j=0;j<4;j++){
    let color=j<2?black:primary;
    if(bmw&&front)color=j===0?black:j<3?s<0?red:blue:s<0?black:primary;
    quad(center(e[j]),e[j],e[j+1],center(e[j+1]),color);
   }
   for(let j=4;j<8;j++)quad(e[j],e[j+1],[e[j+1][0],e[4][1],e[j+1][2]],[e[j][0],e[4][1],e[j][2]],front&&bmw&&s<0?black:primary);
  }
 }
 const geo=new THREE.BufferGeometry();
 geo.setIndex(indices);geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
 geo.setAttribute('position',new THREE.Float32BufferAttribute(data,3));geo.computeVertexNormals();
 return geo;
}
let contactTexture,gridBodyMaterial;
function refineVehicle(m,id){
  const spec=Dynamics.profiles[id],root=m.group;
  if(m.flap)m.flap.userData.rest=m.flap.rotation.z;
  const bounds=new THREE.Box3().setFromObject(root),size=bounds.getSize(new V3());
  // Body sections and wheel hubs use metres directly. Collision dimensions stay in Dynamics.
  // Keep a stable list before adding the shadows and distance representations.
  const detail=root.children.slice();
  if(!contactTexture){
    const c=document.createElement('canvas');c.width=128;c.height=64;
    const g=c.getContext('2d');g.scale(2,1);
    const fade=g.createRadialGradient(32,32,4,32,32,32);
    fade.addColorStop(0,'rgba(0,0,0,.92)');fade.addColorStop(.65,'rgba(0,0,0,.64)');fade.addColorStop(1,'transparent');
    g.fillStyle=fade;g.fillRect(0,0,64,64);
    // Soft contact beneath each wheel, including the cut-outs in the front floor.
    for(const x of [18,46])for(const z of [16,48]){
      const pad=g.createRadialGradient(x,z,1,x,z,5);
      pad.addColorStop(0,'rgba(0,0,0,.96)');pad.addColorStop(1,'transparent');
      g.fillStyle=pad;g.fillRect(x-5,z-5,10,10);
    }
    contactTexture=new THREE.CanvasTexture(c);
  }
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(size.x*1.45,size.z*1.55),
    new THREE.MeshBasicMaterial({map:contactTexture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-8}));
  shadow.rotation.x=-Math.PI/2;shadow.position.y=.06;root.add(shadow);m.contact=shadow;
  const distant=new THREE.Group();
  // Low-detail profile preserves each car's nose, roof and spoiler proportions.
  const palette=CARS.find(c=>c.id===id).liv;
  const primary=new THREE.MeshLambertMaterial({color:palette.m});
  const accent=new THREE.MeshLambertMaterial({color:palette.a});
  if(spec.openWheel){
    const aston=id==='w11',silver=id==='w16',bull=id==='rb20';
    const pod=silver?tyreMat:primary;
    distant.add(loft([[-2.3,.16,.16,.38],[-.6,.24,.12,1.01,.16],[.44,.29,.12,.64,.23]],pod));
    distant.add(loft([[.44,.29,.12,.64,.23],[1.7,.16,.23,.437],[2.63,.11,.12,.19]],primary));
    distant.add(loft([[-1.62,.27,.11,.34],[-.64,.79,.1,.61],[.39,aston?.856:.82,.12,.59]],pod));
    if(aston||silver)box(1.29,.037,1.531,accent,-.416,.428,0,distant);
    box(1.729,.048,1.593,tyreMat,-.267,.123,0,distant);
    box(.156,.09,1.588,tyreMat,1.79,.342,0,distant);
    box(.188,.14,1.498,tyreMat,-1.8,.351,0,distant);
    for(const sign of [-1,1])box(.073,.604,.045,tyreMat,-2.268,.622,sign*.163,distant).rotation.z=.321;
    box(.52,.15,1.96,tyreMat,2.42,.16,0,distant);
    box(.47,.17,1.16,tyreMat,-2.43,.94,0,distant);
    if(silver)box(.031,.083,.897,primary,-2.669,.935,0,distant);
    if(bull)box(.53,.11,.24,accent,2.38,.238,0,distant);
    if(aston||bull)box(.38,.218,.314,aston?primary:accent,-.57,.963,0,distant);
  } else if(id==='499p'){
    distant.add(loft([[-2.36,.95,.16,.54],[-1.58,1,.09,.74],[0,.96,.09,.5],[1.52,1,.08,.75],[2.42,.88,.1,.32]],primary));
    distant.add(loft([[-1.75,.4,.48,.62],[-.48,.49,.48,1.06,.31],[.18,.5,.48,1.05,.32],[1,.46,.48,.56]],tyreMat));
    box(1.66,.45,.04,tyreMat,-1.38,.83,0,distant);
    box(.34,.07,1.94,accent,-2.26,1,0,distant);
    box(.2,.28,1.86,accent,-.61,.48,0,distant);
  } else {
    const {body,glass,open,roof}=HC.roadProfiles[id];
    const profile=HC.roadProfiles[id];
    if(profile.gt||profile.proto||id==='f80'||id==='jesko')
      distant.add(new THREE.Mesh(distantShell(id,profile,primary.color,accent.color),primary));
    else distant.add(loft(body.map(([x,y,f,w])=>[x,w-.063,x<-1.8&&id==='m720s'?.365:.113,f,w*.83]),primary));
    const canopy=open?glass.slice(roof[1]):glass;
    const nose=body.at(-1),back=body[0];
    box(.115,.12,1.45,tyreMat,nose[0]-.028,.18,0,distant);
    box(.118,.24,1.525,tyreMat,back[0]+.044,.258,0,distant);
    for(const s of [-1,1]){
      const bmw=id==='m4gt3';
      if(bmw){
        box(.052,.506,.314,tyreMat,nose[0]+.015,.366,s*.182,distant);
        box(.064,.129,.473,tyreMat,nose[0]+.015,.548,s*.617,distant);
      }
      box(.07,.046,bmw?.225:.212,new THREE.MeshLambertMaterial({color:bmw?0xffda22:0xbeccde}),nose[0]+.027,nose[1]-.121,s*.621,distant);
      box(.392,.233,.074,tyreMat,-.725,.449,s*(body[4][3]-.043),distant);
    }
    if(id==='jesko'){
      for(const section of [glass.slice(0,roof[0]+1),glass.slice(roof[1])])
        distant.add(loft(section.map(([x,y,w])=>[x,w,.49,y,w*.74]),tyreMat));
    }else distant.add(loft(canopy.map(([x,y,w])=>[x,w,.49,y,w*.74]),tyreMat));
    if(open){
      box(.82,.142,1.27,tyreMat,-.155,.732,0,distant);
      for(const s of [-1,1])box(.29,.264,.239,tyreMat,-.293,.869,s*.31,distant);
    }
    if(id==='m4gt3'||id==='z06gt3'||profile.proto&&!['bolide','huayra','terzo','evija','neverar'].includes(id)){
      for(let i=roof[0];i<roof[1];i++){
        const [x,y,w]=glass[i],[u,v]=glass[i+1];
        const cover=box(Math.hypot(u-x,v-y)+.015,.029,w*1.5,id==='m4gt3'&&x<-.4?new THREE.MeshLambertMaterial({color:0x126acc}):primary,(x+u)*.5,(y+v)*.5,0,distant);
        cover.rotation.z=Math.atan2(v-y,u-x);
      }
    }
    if(['evija','neverar','fulminea'].includes(id)){
      const x=back[0]+.076,y=id==='evija'?.96:1;
      box(.218,.04,1.772,id==='neverar'?tyreMat:primary,x,y,0,distant);
      for(const s of [-1,1])box(.073,.241,.034,tyreMat,x+.057,y-.115,s*(id==='evija'?.233:.451),distant);
    }
    if(['gt3rs','svj','chiron','valkyrie','jesko','m4gt3','rb17','solus','z06gt3','bolide','huayra'].includes(id)){
      const height=({gt3rs:1.24,m4gt3:1.297,z06gt3:1.18,jesko:1.099,solus:.99,rb17:.901,svj:.999,bolide:.95,huayra:.98})[id]||.823;
      if(id==='m4gt3'){
        box(.31,.062,.99,accent,-2.18,height,.495,distant);
        box(.31,.062,.99,new THREE.MeshLambertMaterial({color:0x126acc}),-2.18,height,-.495,distant);
      }else if(id==='huayra'||id==='bolide'){
        const x=id==='huayra'?-2.43:-2.17;
        box(.325,.065,1.936,tyreMat,x,height,0,distant);
        box(1.35,.247,.039,tyreMat,x+.671,height-.122,0,distant);
        for(const side of [-1,1])box(.25,.314,.034,tyreMat,x+.134,height-.164,side*(id==='huayra'?.8:.97),distant).rotation.z=-.58;
      }else box(.26,.061,1.78,id==='svj'||id==='chiron'?primary:id==='solus'?accent:tyreMat,-1.98,height,0,distant);
      if(id!=='huayra'&&id!=='bolide')for(const side of [-1,1])box(.11,.4,.027,tyreMat,id==='m4gt3'?-2.13:-1.904,height-.21,side*.427,distant);
    }
    for(const s of [-1,1])box(.034,.062,.334,new THREE.MeshLambertMaterial({color:0xff1837}),body[0][0],body[0][1]-.071,s*.527,distant);
  }
  const tyres=new THREE.CylinderGeometry(1,1,1,18).rotateX(Math.PI/2);
  for(const wheel of m.wheels){
    const tyre=new THREE.Mesh(tyres,tyreMat),r=wheel.userData.r;
    tyre.position.copy(wheel.parent.position);tyre.scale.set(r,r,wheel.userData.rear?.364:.3);distant.add(tyre);
  }
  distant.visible=false;root.add(distant);
  const pos=[],rgb=[],norm=[],indices=[];
  function append(geo,color,matrix){
    const a=geo.attributes.position,n=geo.attributes.normal,ix=geo.index,v=new V3();
    const normal=matrix&&new THREE.Matrix3().getNormalMatrix(matrix);
    const remap=new Int32Array(a.count).fill(-1);
    for(let i=0;i<(ix?ix.count:a.count);i++){
      const k=ix?ix.getX(i):i;
      if(remap[k]>=0){indices.push(remap[k]);continue}
      indices.push(remap[k]=pos.length/3);
      v.fromBufferAttribute(a,k);
      if(matrix)v.applyMatrix4(matrix);
      pos.push(v.x,v.y,v.z);
      const tints=geo.attributes.color;
      if(tints)rgb.push(tints.getX(k),tints.getY(k),tints.getZ(k));
      else rgb.push(color.r,color.g,color.b);
      v.fromBufferAttribute(n,k);
      if(normal)v.applyNormalMatrix(normal);
      norm.push(v.x,v.y,v.z);
    }
  }
  for(const {mesh,color} of m.midParts){
    append(mesh,color);mesh.dispose();
  }
  delete m.midParts;
  if(spec.openWheel){
    m.helmet.updateMatrix();m.visor.updateMatrix();
    for(const part of [m.helmet,m.visor])append(part.geometry,part.material.color,part.matrix);
  }
  const mediumTyre=new THREE.CylinderGeometry(1,1,1,18).rotateX(Math.PI/2);
  const wheelLip=new THREE.RingGeometry(.94,1,18),spoke=new THREE.PlaneGeometry(1,.104);
  for(const w of m.wheels){
    const r=w.userData.r,hub=w.parent.position,d=w.userData.width||(w.userData.rear?.355:.289);
    append(mediumTyre,tyreMat.color,new THREE.Matrix4().makeScale(r,r,d).setPosition(hub));
    const covered=spec.openWheel||id==='fulminea'||id==='bolide'||id==='m720s'&&!w.userData.rear;
    const rr=r*(spec.openWheel?.622:.755);
    const z=hub.z+Math.sign(hub.z)*(d*.5+.006);
    const rim=new THREE.Color(id==='owl'?0xe6a339:id==='neverar'?0x202129:id==='terzo'?0xff6522:id==='bolide'?0x0991ef:id==='huayra'?0xad9262:id==='solus'?0xf47a0c:covered||id==='jesko'?0x292b31:0x6a6e78);
    append(wheelLip,rim,new THREE.Matrix4().makeScale(rr,rr,1).setPosition(hub.x,hub.y,z));
    const spokes=id==='owl'?10:id==='evija'?6:id==='huayra'?15:5;
    if(!covered)for(let k=0;k<spokes;k++){
      const a=k*Math.PI*2/spokes;
      const matrix=new THREE.Matrix4().makeRotationZ(a).scale(new V3(rr,spokes>=10?rr*.55:rr,1));
      append(spoke,rim,matrix.setPosition(hub.x+rr*.5*Math.cos(a),hub.y+rr*.5*Math.sin(a),z));
    }
  }
  function bake(){
    const geo=new THREE.BufferGeometry();
    geo.setIndex(indices);
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    geo.setAttribute('normal',new THREE.Float32BufferAttribute(norm,3));
    // All baked bodies use the same finish. Share the material so r128 can
    // keep its uniforms bound across cars. Paint lives in the colour buffer
    // and the brake lights remain separate meshes with per-car materials.
    gridBodyMaterial??=new THREE.MeshPhongMaterial({vertexColors:true,color:0xd1d2d6,side:THREE.DoubleSide,shininess:43,specular:0x16181c});
    const result=new THREE.Mesh(geo,gridBodyMaterial);
    indices.length=pos.length=rgb.length=norm.length=0;
    return result;
  }
  const midCar=bake();
  for(const part of m.body.children){
    if(part.userData.hardtop||part.userData.activeWing){
      midCar.add(part.clone());continue;
    }
    if(part.material?.userData.fine)continue;
    if(part.material===HC.lamp||part.material?.userData.amber||part.material===HC.lensGlass||part.material===m.rain||(part.material?.map&&part.material!==HC.carbon&&!m.cockpitHide.includes(part))){
      const label=part.clone();label.castShadow=false;midCar.add(label);
    }
  }
  // A single draw for the silhouette and four tyres in both split views.
  for(const part of distant.children){
    part.updateMatrix();
    append(part.geometry,part.material.color,part.matrix);
    part.geometry.dispose();
  }
  distant.clear();
  distant.add(bake());
  // Match the two small rear strips of the distant shell in a single draw.
  // Single-seaters have a central rain light below the rear wing.
  const back=HC.roadProfiles[id]?.body[0];
  const lightX=spec.openWheel?-2.34:id==='499p'?-2.38:back[0]-.02;
  const lightY=spec.openWheel?.36:id==='499p'?.51:back[1]-.071;
  const lenses=[],half=spec.openWheel?.07:.167,h=spec.openWheel?.067:.031;
  for(const z of spec.openWheel?[0]:[-.527,.527]){
    lenses.push(0,-h,z-half, 0,-h,z+half, 0,h,z+half, 0,h,z+half, 0,h,z-half, 0,-h,z-half);
  }
  const lensGeometry=new THREE.BufferGeometry();
  lensGeometry.setAttribute('position',new THREE.Float32BufferAttribute(lenses,3));
  const lights=new THREE.Mesh(lensGeometry,m.rain);
  lights.position.set(lightX,lightY,0);lights.visible=false;
  distant.add(lights);
  if(id==='jesko'){
    const lid=box(.908,.083,1.134,primary,-.174,1.136,0,distant);
    lid.userData.hardtop=true;
  }
  midCar.visible=false;midCar.castShadow=true;root.add(midCar);
  m.detail=detail;m.distant=distant;m.midCar=midCar;
  if(id==='f80')m.wings=[m.flap,midCar.children.find(p=>p.userData.activeWing)];
}
// Duplicate transforms and livery colours, sharing immutable vertex data.
// The shell, wheels and cockpit parts must move independently in split screen.
function secondLivery(source,original,alternate){
  const group=source.group.clone(),objects=new Map(),materials=new Map();
  const tones=new Map();
  if(alternate)for(const k of ['m','d','a']){
    if(original[k]!==alternate[k])tones.set(new THREE.Color(original[k]).getHex(),new THREE.Color(alternate[k]));
  }
  function match(a,b){
    objects.set(a,b);
    if(a.material){
      const material=a.material;
      if(!materials.has(material)){
        const replacement=tones.get(material.color?.getHex());
        const copy=replacement||material===source.rain?material.clone():material;
        if(replacement)copy.color.copy(replacement);
        materials.set(material,copy);
      }
      b.material=materials.get(material);
    }
    a.children.forEach((child,i)=>match(child,b.children[i]));
  }
  match(source.group,group);
  const midCar=objects.get(source.midCar);
  if(tones.size||alternate&&ApexDriver.paintable.has(source.carId))for(const mesh of [source.midCar,source.distant.children[0]]){
    const geo=new THREE.BufferGeometry();
    geo.setIndex(mesh.geometry.index);
    const colors=mesh.geometry.attributes.color.clone(),pixel=new THREE.Color();
    for(let i=0;i<colors.count;i++){
      pixel.fromBufferAttribute(colors,i);
      const replacement=tones.get(pixel.getHex());
      if(replacement)colors.setXYZ(i,replacement.r,replacement.g,replacement.b);
    }
    for(const key of ['position','normal'])geo.setAttribute(key,mesh.geometry.attributes[key]);
    geo.setAttribute('color',colors);objects.get(mesh).geometry=geo;
  }
  const copy={group,midCar,outlets:source.outlets,carId:source.carId,tcam:source.tcam,rain:materials.get(source.rain)||source.rain.clone()};
  for(const key of ['body','shell','flap','helmet','visor','distant','contact'])copy[key]=objects.get(source[key]);
  copy.contact.visible=true;
  for(const key of ['wheels','pivots','detail','glass','cockpitHide'])copy[key]=source[key].map(o=>objects.get(o)).filter(Boolean);
  // A pooled car may already have been driven or have a first-person rig.
  if(source.cockpit)copy.body.remove(objects.get(source.cockpit.root));
  for(const part of [copy.body,copy.shell,...copy.wheels,...copy.pivots])if(part)part.rotation.set(0,0,0);
  for(const part of [...copy.detail,...copy.glass,...copy.cockpitHide,copy.helmet,copy.visor])part.visible=true;
  copy.midCar.visible=copy.distant.visible=false;
  copy.ultra=source.ultra;
  if(source.wings)copy.wings=source.wings.map(p=>objects.get(p));
  HC.bindDriver(copy);HC.poseDriver(copy,0,0,0);
  scene.add(group);
  return copy;
}
// Bind once per model. Changing a swatch only updates the paint and the two
// baked colour buffers. The showroom, rivals and factory liveries stay independent.
function applyBodyPaint(model,number,base,restoreOriginal=false){
  if(!ApexDriver.paintable.has(model.carId))return;
  const colour=ApexDriver.validPaint(number)?ApexDriver.colours[number]:
    restoreOriginal?CARS.find(car=>car.id===model.carId).liv.m:null;
  if((model.finish??null)===colour&&(!model.remotePaint||model.paintParts))return;
  if(!model.paintParts){
    const factory=new THREE.Color(base||CARS.find(car=>car.id===model.carId).liv.m);
    const mats=new Map(),buffers=[];
    model.group.traverse(o=>{
      if(!o.material?.color?.equals(factory))return;
      if(!mats.has(o.material)){
        const copy=o.material.clone();
        copy.onBeforeCompile=o.material.onBeforeCompile;
        mats.set(o.material,copy);
      }
      o.material=mats.get(o.material);
    });
    // Showroom previews draw only the close meshes.
    if(model.midCar)for(const mesh of [model.midCar,model.distant.children[0]]){
      const g=mesh.geometry,src=g.attributes.color,indices=[],pixel=new THREE.Color();
      for(let i=0;i<src.count;i++){
        if(pixel.fromBufferAttribute(src,i).getHex()===factory.getHex())indices.push(i);
      }
      if(!indices.length)continue;
      // A remote's base geometry is shared with the pool. Own the copy that
      // will be released when that remote leaves.
      if(model.remotePaint)mesh.geometry=g.clone();
      buffers.push({attribute:mesh.geometry.attributes.color,indices});
    }
    model.paintParts={factory,mats,buffers};
  }
  const {factory,mats,buffers}=model.paintParts;
  const next=colour?new THREE.Color(colour):factory;
  for(const material of mats.values())material.color.copy(next);
  for(const {attribute,indices} of buffers){
    for(const i of indices)attribute.setXYZ(i,next.r,next.g,next.b);
    attribute.needsUpdate=true;
  }
  model.finish=colour;
}
function disposeRemoteGrid(remotes){
  if(!remotes.length)return;
  // Pool resources (including the shared contact shadow) outlive remote drivers.
  const shared=new Set();
  for(const m of builtModels)m.group.traverse(o=>{
    if(o.geometry)shared.add(o.geometry);
    if(o.material)shared.add(o.material);
    if(o.material?.map)shared.add(o.material.map);
  });
  const owned=new Set();
  for(const {model} of remotes){
    model.group.traverse(o=>{
      if(o.geometry&&!baseGeometry.has(o.geometry)&&!refinedGeometry.has(o.geometry))owned.add(o.geometry);
      if(o.material)owned.add(o.material);
      if(o.material?.map)owned.add(o.material.map);
    });
    scene.remove(model.group);
  }
  for(const resource of owned)if(!shared.has(resource))resource.dispose();
}
// Smooth the indexed close meshes once, on demand. Project the edge midpoint
// towards both tangent planes. Preserve creases, panel gaps and straight edges.
const refinedGeometry=new WeakMap(),baseGeometry=new WeakMap();
function subdivideVehicle(source){
 if(refinedGeometry.has(source))return refinedGeometry.get(source);
 const index=source.index?.array,attrs=source.attributes;
 if(!index||!attrs.normal||index.length<96)return source;
 const count=attrs.position.count,midpoints=new Map();
 const next=new THREE.BufferGeometry(),triangles=new Uint32Array(index.length*4);
 let size=count,at=0;
 function edge(a,b){
  const key=a<b?a*count+b:b*count+a;
  let k=midpoints.get(key);
  if(k===undefined){k=size++;midpoints.set(key,k)}
  return k;
 }
 for(let i=0;i<index.length;i+=3){
  const a=index[i],b=index[i+1],c=index[i+2],u=edge(a,b),v=edge(b,c),w=edge(c,a);
  triangles[at++]=a;triangles[at++]=u;triangles[at++]=w;
  triangles[at++]=u;triangles[at++]=b;triangles[at++]=v;
  triangles[at++]=w;triangles[at++]=v;triangles[at++]=c;
  triangles[at++]=u;triangles[at++]=v;triangles[at++]=w;
 }
 next.setIndex(new THREE.BufferAttribute(size<65535?new Uint16Array(triangles):triangles,1));
 for(const [name,attr] of Object.entries(attrs)){
  const n=attr.itemSize,old=attr.array,out=new Float32Array(size*n);
  out.set(old);
  for(const [key,k] of midpoints){
   const a=Math.floor(key/count)*n,b=key%count*n;
   for(let j=0;j<n;j++)out[k*n+j]=(old[a+j]+old[b+j])*.5;
  }
  next.setAttribute(name,new THREE.BufferAttribute(out,n));
 }
 const p=next.attributes.position,n=next.attributes.normal;
 const delta=new V3(),point=new V3(),na=new V3(),nb=new V3(),normal=new V3();
 for(const [key,k] of midpoints){
  const a=Math.floor(key/count),b=key%count;
  na.fromBufferAttribute(n,a);nb.fromBufferAttribute(n,b);
  normal.addVectors(na,nb).normalize();n.setXYZ(k,normal.x,normal.y,normal.z);
  const cosine=na.dot(nb);
  if(cosine<.45||cosine>.999999)continue;
  delta.fromBufferAttribute(p,b).sub(point.fromBufferAttribute(p,a));
  if(delta.lengthSq()>.045)continue;
  const da=delta.dot(na),db=delta.dot(nb);
  // A sign change identifies a convex or concave arc, not a skewed flat seam.
  if(da*db>=0)continue;
  point.fromBufferAttribute(p,k).addScaledVector(normal,THREE.MathUtils.clamp((db-da)*.121,-.0035,.0035));
  p.setXYZ(k,point.x,point.y,point.z);
 }
 refinedGeometry.set(source,next);baseGeometry.set(next,source);
 return next;
}
function exteriorResolution(group,ultra){
 // Cache by mesh, never by transform. Studio, network and split cars share buffers.
 group.traverse(o=>{
  if(!o.isMesh||o.userData.skipSubdivision)return;
  const base=baseGeometry.get(o.geometry)||o.geometry;
  o.geometry=ultra?subdivideVehicle(base):base;
 });
}
function setHardtop(m,open){
 if(m.carId!=='jesko')return;
 m.openRoof=!!open;
 if(!m.roofParts){
  m.roofParts=[];
  m.group.traverse(o=>{if(o.userData.hardtop)m.roofParts.push(o)});
 }
 for(const part of m.roofParts)part.visible=!open;
}
function animateAero(m,speed,braking,dt){
 if(!m.flap)return;
 if(m.carId!=='f80'){
  m.flap.rotation.z=m.flap.userData.rest-(braking&&speed>28?.48:0);
  return;
 }
 const target=THREE.MathUtils.smoothstep(speed,22,57);
 const lift=braking&&speed>24?1:target;
 m.extension=dt?THREE.MathUtils.lerp(m.extension||0,lift,1-Math.exp(-dt*6)):lift;
 const angle=-(.085+(braking?.24:0))*m.extension;
 for(const wing of m.wings){
  wing.position.y=.811+.267*m.extension;
  wing.rotation.z=angle;
 }
}
function vehicleLOD(m,distance,view=0){
 const q=Graphics.level(),load=q===4?Graphics.stats.pressure:0;
 const range=distance*(1+load*.72);
 const close=[5,11,19,28,39][q],far=[40,65,103,146,192][q];
 const last=m.levels?.[view];
 // Separate histories prevent a distant split-screen camera from changing
 // the other player's thresholds. Hysteresis damps oscillation at each boundary.
 const near=(threshold,tier)=>range<=threshold*(last>=tier?1.11:1);
 const tier=typeof world!=="undefined"&&world&&distance>0&&q===0?distance<20?1:0:distance===0?(q>=3?3:2):q===4&&!load&&near(7,3)?3:near(close,2)?2:near(far,1)?1:0;
 (m.levels??=[])[view]=tier;
 if(tier>=2&&!!m.ultra!==(tier===3)){
  for(const part of m.detail)exteriorResolution(part,tier===3);
  m.ultra=tier===3;
 }
 setVehicleDetail(m,tier>=2,tier===0);
}
function setVehicleDetail(m,detail,far){
  if(far===m.distant.visible&&(!detail&&!far)===m.midCar.visible)return;
  m.distant.visible=far;
  m.midCar.visible=!detail&&!far;
  for(const part of m.detail)part.visible=detail;
}

// World damage is local to the actor. Never edit the garage template or a
// shared geometry in place. Replay the compact hit history on LOD changes.
function resetWorldDents(model){
 if(!model?.crush)return;
 for(const [part,d] of model.crush){
  if(part.geometry===d.copy)part.geometry=d.base;
  d.copy.dispose()
 }
 model.crush.clear();model.crush=null;model.lastDents=null
}
function applyWorldDents(model,hits){
 if(!hits?.length||model.lastDents===hits.at(-1)&&model.dentTier===model.ultra)return;
 model.lastDents=hits.at(-1);model.dentTier=model.ultra;
 const cache=model.crush??=new Map(),root=model.group;
 root.updateWorldMatrix(true,true);
 const inverse=root.matrixWorld.clone().invert(),v=new THREE.Vector3();
 function panel(mesh){
  if(!mesh.isMesh||mesh.userData.fixed||mesh.userData.fine||mesh.material?.transparent||
    mesh.material?.userData?.fine||!mesh.geometry.attributes.position)return;
  const mat=inverse.clone().multiply(mesh.matrixWorld),back=mat.clone().invert();
  let record=cache.get(mesh);
  if(record&&record.copy!==mesh.geometry){record.copy.dispose();record=null;cache.delete(mesh)}
  if(record?.last===hits.at(-1))return;
  const base=record?.base||mesh.geometry;
  const attr=base.attributes.position;
  for(let j=0;j<attr.count;j++){
   v.fromBufferAttribute(attr,j).applyMatrix4(mat);
   let changed=false;
   for(const hit of hits){
    const d=((v.x-hit.x)*root.scale.x)**2+((v.z-hit.z)*root.scale.z)**2+(v.y-.65)**2;
    const f=Math.max(0,1-d/2.35)**2;
    if(!f)continue;
    const crush=hit.depth*f*(.87+.13*Math.cos(v.y*39+v.z*21));
    v.x-=hit.nx*crush;v.z-=hit.nz*crush;v.y+=Math.sin(v.x*17+v.z*8)*crush*.14;changed=true
   }
   if(!changed&&!record)continue;
   if(!record){
    record={base,copy:base.clone()};mesh.geometry=record.copy;cache.set(mesh,record)
   }
   v.applyMatrix4(back);record.copy.attributes.position.setXYZ(j,v.x,v.y,v.z)
  }
  if(record){
   record.last=hits.at(-1);record.copy.attributes.position.needsUpdate=true;
   record.copy.computeVertexNormals();record.copy.computeBoundingSphere()
  }
 }
 if(model.bodyPanel)panel(model.bodyPanel);
 else{
  const skip=new Set([...(model.wheels||[]),...(model.pivots||[]),...(model.glass||[]),model.cockpit?.root,model.contact]);
  function walk(obj){
   if(!obj||skip.has(obj))return;
   if(obj.isMesh)panel(obj);
   for(const child of obj.children)walk(child)
  }
  walk(model.body);walk(model.midCar);walk(model.distant?.children[0])
 }
}
function createWorldFleet(root){
 const materials=new Map(),geometries=new Map(),visible=new Map(),pool=new Map();
 const colors=[0x326492,0xba3c2a,0xc8cfd3,0x726c65,0xf3b62a,0x31434f];
 function material(color,lit=false){
  const k=color+':'+lit;
  if(!materials.has(k))materials.set(k,lit?new THREE.MeshBasicMaterial({color}):
   new THREE.MeshPhongMaterial({color,shininess:58,specular:0x383e45,side:THREE.DoubleSide}));
  return materials.get(k)
 }
 function geom(key,make){
  if(!geometries.has(key))geometries.set(key,make());
  return geometries.get(key)
 }
 // Bake rigid trim once per prototype. Keep the deformable shell, moving
 // wheel assemblies and switchable lamps independent of this static batch.
 const trimMaterial=new THREE.MeshPhongMaterial({vertexColors:true,shininess:48,side:THREE.DoubleSide});
 function trim(parent,key,keep){
  const pieces=parent.children.filter(o=>o.isMesh&&!keep.has(o)&&!o.material.isMeshBasicMaterial);
  if(pieces.length<2)return;
  const batch=geom('trim:'+key,()=>{
   const pos=[],colors=[],normals=[],idx=[],v=new THREE.Vector3(),normal=new THREE.Matrix3();
   for(const mesh of pieces){
    mesh.updateMatrix();normal.getNormalMatrix(mesh.matrix);
    const g=mesh.geometry,start=pos.length/3,{position,normal:n}=g.attributes;
    for(let i=0;i<position.count;i++){
     v.fromBufferAttribute(position,i).applyMatrix4(mesh.matrix);pos.push(v.x,v.y,v.z);
     v.fromBufferAttribute(n,i).applyNormalMatrix(normal);normals.push(v.x,v.y,v.z);
     const c=mesh.material.color;colors.push(c.r,c.g,c.b)
    }
    for(const i of g.index.array)idx.push(start+i)
   }
   const g=new THREE.BufferGeometry();
   for(const [k,a] of [['position',pos],['color',colors],['normal',normals]])g.setAttribute(k,new THREE.Float32BufferAttribute(a,3));
   g.setIndex(idx);g.computeBoundingSphere();return g
  });
  parent.remove(...pieces);parent.add(new THREE.Mesh(batch,trimMaterial))
 }
 function build(kind,tier,coat){
  const spec=Dynamics.street[kind],L=spec.length/2,W=spec.width/2,H=spec.height;
  const bus=kind==='coach',semi=kind==='lorry',truck=kind==='truck'||semi;
  const pickup=kind==='pickup',tall=bus||truck||kind==='van',fast=kind==='coupe';
  const key=kind+tier,group=new THREE.Group(),model={group,wheels:[],signals:[],rear:[],head:[]};
  const boxGeo=geom('box',()=>new THREE.BoxGeometry());
  function part(geo,color,x=0,y=0,z=0,lit=false,parent=group){
   const m=new THREE.Mesh(geo,material(color,lit));m.position.set(x,y,z);parent.add(m);return m
  }
  function box(x,y,z,l,h,w,color,lit=false,parent=group){
   const m=part(boxGeo,color,x,y,z,lit,parent);m.scale.set(l,h,w);return m
  }
  // Sample rounded rectangular cross sections along a cubic profile.
  function shell(name,sections){
   return geom(key+name,()=>{
    const n=[24,14,10][tier],rows=[26,13,8][tier],pos=[],idx=[];
    const spline=new THREE.CatmullRomCurve3(sections.map(([x,y,r])=>new THREE.Vector3(x,y,r)));
    for(let j=0;j<=rows;j++){
     const p=spline.getPoint(j/rows),bottom=name==='shell'?.21:H*.53;
     const curve=v=>Math.sign(v)*Math.pow(Math.abs(v),.3);
     for(let k=0;k<n;k++){
      const a=k*Math.PI*2/n,f=curve(Math.sin(a))*.5+.5;
      pos.push(p.x*L,bottom+(p.y*H-bottom)*f,p.z*W*curve(Math.cos(a))*(1-(name==='glass'?.13:.03)*f));
      const i=j*n+k,b=j*n+(k+1)%n;
      if(j<rows)idx.push(i,i+n,b,b,i+n,b+n)
     }
    }
    for(let k=1;k<n-1;k++)idx.push(0,k+1,k,n*rows,n*rows+k,n*rows+k+1);
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setIndex(idx);g.computeVertexNormals();return g
   })
  }
  const r=truck||bus?.51:tall||pickup||kind==='suv'?.405:fast?.35:.36;
  let axles=[-.65*L,.65*L];
  if(truck||bus){
   const cab=bus?2.4:semi?3.05:2.62,body=2*L-cab-.38;
   axles=semi?[-L+1.5,-L+2.76,-L+4.02,L-4.7,L-3.42,L-1.08]:bus?[-L+2.7,-L+3.99,L-2.2]:[-L+1.52,-L+2.84,L-1.18];
   box(0,.64,0,2*L-.21,.52,W*1.62,0x20252b);
   model.bodyPanel=box(L-cab/2,(H+.31)/2,0,cab,H-.57,W*1.95,coat);
   box(L-.04,H*.657,0,.14,H*.34,W*1.81,0x162c38).rotation.z=.1;
   box(L+.038,H*.32,0,.1,H*.27,W*1.3,0x101722);
   for(let k=0;k<5;k++)box(L+.092,H*(.218+k*.049),0,.028,.04,W*1.17,0x92a0a4);
   box(L,.53,0,.16,.22,W*1.89,0x535962);
   box(L-cab*.56,H-.12,0,cab*.92,.22,W*1.83,0xe5e5e2);
   const cx=-L+body/2;
   box(cx,(H+1)/2,0,body,H-1,W*1.96,bus?coat:0xe7e5dc);
   box(cx,.86,0,body,.23,W*1.99,0x59616b);
   box(-L,.55,0,.15,.21,W*1.8,0x383e43);
   for(const s of [-1,1]){
    box(L-cab*.42,H*.671,s*W*.984,cab*.73,H*.31,.04,0x203d51);
    box(L-.16,H*.61,s*(W+.095),.2,.47,.19,0x222735);
    box(L-cab*.64,H*.452,s*W,.31,.058,.04,0xadb3ad);
    box(cx,H-.06,s*W,body,.09,.08,0x989fa1);
    if(bus){
     box(cx,H*.675,s*W,body,H*.4,.08,0x183848);
     for(let j=0;j<9;j++)box(cx+body*(j/9-.5),H*.675,s*(W+.047),.069,H*.4,.03,0x141d28)
    }else{
     box(cx,1.24,s*W,body,.34,.044,0x164261);
     box(cx,1.52,s*W,body,.09,.044,0xef6a28);
     for(let j=0;j<3;j++)box(cx+j*.62-.62,2.58,s*W,.45,1.42,.06,j?0x13516a:0xff6024).rotation.z=-.58;
     box(-L-.042,2.44,s*W*.86,.07,H-1.1,.067,0x596371);
     box(-L-.055,2.41,s*.33,.083,H-1.22,.044,0x757e85);
     for(let j=0;j<3;j++)box(-L-.076,1.33+j*1.04,s*W*.74,.08,.094,.33,0x8c9ba5)
    }
    box(-L-.07,1.24,s*W*.64,.055,.15,.66,0xf84224)
   }
   box(-L-.05,2.48,0,.07,H-1,.057,0x4a5057);
   box(-L-.04,H-.095,0,.08,.13,W*1.98,0x344553)
  }else{
   model.bodyPanel=part(shell('shell',[[-1,.48,.89],[-.94,.59,.99],[-.6,.62,1],[.1,.59,.98],[.68,.56,1],[.96,fast?.37:.49,.93],[1,.34,.8]]),coat);
   const rear=pickup?-.34:tall||kind==='suv'?-.97:fast?-.82:-.74,front=tall?.94:.62;
   part(shell('glass',[[rear,.58,.88],[rear+.14,.94,.94],[rear+.26,1,.94],[front-.34,.98,.92],[front,.58,.84]]),0x19354a);
   const roofStart=rear+.19,roofEnd=front-.3;
   box((roofStart+roofEnd)*L*.5,H*.975,0,(roofEnd-roofStart)*L,.063,W*1.57,coat);
   if(pickup)box(-L*.655,H*.617,0,L*.61,.05,W*1.64,0x19222c);
   if(tall)box(-.33*L,(H+.49)/2,0,1.31*L,H-.53,W*1.91,coat);
   for(const s of [-1,1]){
    const pillars=fast?2:3;
    for(let j=0;j<pillars;j++)box(L*(roofStart+(roofEnd-roofStart)*j/(pillars-1)),H*.763,s*W*.84,.088,H*.405,.085,coat);
    box(L*(front-.13),H*.69,s*W,.19,.113,.24,coat);
    if(tall)box(-L,H*.746,s*.445,.055,.69,.81,0x233744);
    if(pickup)box(-L*.665,H*.67,s*W*.92,L*.62,.26,.13,coat);
    box(0,.28,s*W,L*.98,.115,.08,0x25272b);
    box(.33,H*.61,s*W,.235,.044,.046,0x989fa0);
    box(-L*.99,.31,s*W*.61,.11,.094,.17,0x161e25)
   }
   box(L,.38,0,.07,.208,W*1.2,0x10151b);
   if(tier<2)for(let j=-3;j<=3;j++)box(L+.041,.38,j*.126,.018,.174,.021,0x818890);
   box(-L,.32,0,.08,.143,W*1.64,0x25292e)
  }
  box(-L-.086,truck||bus?.6:.5,0,.045,.135,.48,0xffedbf);
  const lampH=truck||bus?.77:tall?.86:H*.433;
  for(const s of [-1,1]){
   for(const x of axles){
    const z=s*(W-.083);
    // Keep independent rolling assemblies up close. At distance the
    // subpixel spokes, arches, rubber and rims share the chassis draw.
    const wheel=tier?group:new THREE.Group();
    if(!tier){group.add(wheel);wheel.position.set(x,r,z);model.wheels.push(wheel)}
    const wx=tier?x:0,wy=tier?r:0,wz=tier?z:0;
    const tyre=geom('tire'+kind+tier,()=>new THREE.CylinderGeometry(r,r,.237,tier===0?24:tier===1?14:9));
    part(tyre,0x13171b,wx,wy,wz,false,wheel).rotation.x=Math.PI/2;
    part(geom('rim'+key,()=>new THREE.CylinderGeometry(r*.65,r*.65,.25,tier?11:20)),0x616c73,wx,wy,wz,false,wheel).rotation.x=Math.PI/2;
    if(tier<2){
     part(geom('arch'+key,()=>new THREE.TorusGeometry(r*1.073,.041,4,tier?8:14,Math.PI)),0x20232a,x,r,s*(W+.022));
     for(let j=0;j<5;j++)box(wx,wy,wz+s*.13,.038,r*1.22,.025,0xd0d5d7,false,wheel).rotation.z=j*Math.PI/5
    }
   }
   for(const end of [-1,1])model.signals.push({side:s,mesh:box(end*(L+.09),lampH,s*W*.86,.091,.096,.12,0xff9700,true)});
  }
  function pair(name,x,z,dx,dy,dz,color){
   const geometry=geom('lamps:'+name+kind,()=>{
    const src=boxGeo.attributes.position,idx=boxGeo.index.array,pos=[];
    for(const side of [-1,1])for(const k of idx)pos.push(src.getX(k)*dx,src.getY(k)*dy,src.getZ(k)*dz+side*z);
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));return g
   });
   model[name].push(part(geometry,color,x,lampH,0,true))
  }
  pair('head',L+.016,W*.61,.155,.113,W*.46,0xf2f6ff);
  pair('rear',-L-.064,W*.6,.103,.129,W*.48,0xed1722);
  const shadow=part(geom('shadow',()=>new THREE.PlaneGeometry()),0x14161a,0,.033,0,true);
  shadow.scale.set(spec.length*.97,spec.width*.93,1);shadow.rotation.x=-Math.PI/2;
  const keep=new Set([model.bodyPanel]);
  trim(group,key+':'+coat,keep);
  for(const wheel of model.wheels)trim(wheel,'wheel:'+key+':'+Math.sign(wheel.position.z),keep);
  return model
 }
 function release(id,m){
  visible.delete(id);root.remove(m.group);m.group.visible=false;resetWorldDents(m);
  if(!pool.has(m.key))pool.set(m.key,[]);
  if(pool.get(m.key).length<2)pool.get(m.key).push(m)
 }
 function update(c,traffic,w,b,h,t){
  const list=[];
  for(const car of traffic){
   const d=(car.x-c.x)**2+(car.z-c.z)**2+(car.groundY-c.groundY)**2;
   if(d<b.range*b.range)list.push({car,d:Math.sqrt(d)})
  }
  list.sort((a,b)=>a.d-b.d);
  for(const m of visible.values())m.used=false;
  for(const [index,{car,d}] of list.entries()){
   const tier=index<b.vehicles&&d<b.trafficNear?0:d<b.trafficMid?1:2;
   const coat=colors[car.id%colors.length];
   const key=car.kind+':'+tier+':'+coat;
   let m=visible.get(car.id);
   if(m&&m.key!==key){release(car.id,m);m=null}
   if(!m){
    m=pool.get(key)?.pop()||build(car.kind,tier,coat);m.key=key;root.add(m.group);visible.set(car.id,m)
   }
   m.used=m.group.visible=true;
   const i=car.idx;
   m.group.position.set(car.x,car.groundY+.025,car.z);
   m.group.rotation.set(Math.atan(w.bank[i])*car.travel,-car.a,Math.atan(w.slope[i])*car.travel,'YXZ');
   for(const wheel of m.wheels)wheel.rotation.z=-t*car.spd/wheel.position.y;
   for(const lamp of m.rear)lamp.material=material(car.brake||car.wreck?0xff3035:0x990819,true);
   for(const lamp of m.head)lamp.material=material(h.hour<7||h.hour>17||h.roof||h.rain>.25?0xf2f6ff:0xb8d4e2,true);
   for(const {mesh,side} of m.signals)mesh.visible=(car.wreck||car.signal===side)&&t%1<.5;
   if(car.airborne)m.group.rotation.set(car.airRoll,-car.a,car.airPitch,'YXZ');
   if(car.dents?.length)applyWorldDents(m,car.dents);else if(m.crush)resetWorldDents(m)
  }
  for(const [id,m] of visible)if(!m.used)release(id,m)
 }
 function dispose(){
  for(const [id,m] of visible)release(id,m);
  for(const list of pool.values())for(const m of list)root.remove(m.group);
  pool.clear();trimMaterial.dispose();for(const m of materials.values())m.dispose();for(const g of geometries.values())g.dispose()
 }
 return {update,dispose,visible,size:()=>visible.size+Array.from(pool.values()).reduce((n,a)=>n+a.length,0)}
}
