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
function strut(a,b,r,mat,parent){const A=new V3(...a),B=new V3(...b),d=B.clone().sub(A),m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,d.length(),5),mat);m.position.copy(A).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(UP,d.normalize());parent.add(m);return m}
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
  const m=addMesh(parent,new THREE.SphereGeometry(1,size[0]<.062?8:13,size[0]<.062?5:8),mat,p);
  m.scale.set(...size);return m;
}
function tube(parent,points,r,mat,segments=points.length<5?points.length*2:points.length+2){
  const path=new THREE.CatmullRomCurve3(points.map(p=>new V3(...p)));
  return addMesh(parent,new THREE.TubeGeometry(path,segments,r,r<.01?3:5,false),mat);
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
const sidewalls=new Map();
function lettering(colour){
  if(!sidewalls.has(colour)){
    const map=texture(512,512,g=>{
      g.translate(256,256);g.textAlign='center';g.fillStyle=colour;
      g.strokeStyle=colour;g.lineWidth=4;g.beginPath();g.arc(0,0,222,0,Math.PI*2);g.stroke();
      for(const [word,theta] of [['PIRELLI',0],['P ZERO',Math.PI]]){
        g.font='900 23px Arial';
        [...word].forEach((c,i)=>{
          g.save();g.rotate(theta+(i-(word.length-1)*.5)*.091);g.fillText(c,0,-227);g.restore();
        });
      }
    });
    sidewalls.set(colour,new THREE.MeshBasicMaterial({map,alphaTest:.31,side:THREE.DoubleSide}));
  }
  return sidewalls.get(colour);
}
function wheel(r,w,s,o){
  const spin=new THREE.Group(), z=s*(w*.5+.002), race=o.compound, rr=r*(o.classic?.49:race?.622:.771);
  const lathe=(profile,mat,n=36)=>{
    const mesh=addMesh(spin,new THREE.LatheGeometry(profile.map(([a,b])=>new THREE.Vector2(a*r,w*b)),n),mat);
    mesh.rotation.x=Math.PI/2;return mesh;
  };
  const tyre=lathe([[.42,-.475],[.84,-.499],[.917,-.49],[.976,-.444],[1,-.355],[1,.355],[.976,.444],[.917,.49],[.84,.499],[.42,.475]],rubber);
  tyre.castShadow=true;
  const disk=(a,b,depth,mat)=>{
    const m=addMesh(spin,new THREE.RingGeometry(a,b,36),mat,[0,0,z+s*depth]);
    if(s<0)m.rotation.y=Math.PI;return m;
  };
  disk(0,rr,-.009,ink);
  if(race){
    disk(.79*r,r,.002,lettering(race));
    disk(.9*r,r,.001,rubber);
  }else{
    for(const offset of [-.23,-.08,.08,.23])lathe([[1.001,offset-.013],[1.001,offset+.013]],ink,32);
    ring(spin,.86*r,.002,z,rubber);
  }
  const cal=new THREE.Group();
  if(!o.capFront&&(!race||o.classic)){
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
  if(race&&!o.classic||o.capFront){
    disk(0,rr*.96,.012,o.capFront?carbon:graphite);
    for(const t of [.52,.66,.8])disk(rr*t-.002,rr*t+.002,.014,ink);
  }else{
    const n=o.n||5;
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
  const oldWheel = b(.04, .2, .24, D, o.seatX + .55, .8, -.3); oldWheel.rotation.z = .5;
  const cockpitHide = [oldWheel];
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
    seat:0x14151b,seatX:-.14,wheel:{n:6,dbl:true,ringSegments:32,back:PH(0x15171c,{specular:0x101010}),rim,cap:metal,cal:discMat}});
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
  print(6,text=>{
    ctx.fillStyle=gold;ctx.beginPath();ctx.moveTo(31,38);ctx.lineTo(256,9);ctx.lineTo(481,38);
    ctx.quadraticCurveTo(484,397,256,503);ctx.quadraticCurveTo(28,397,31,38);ctx.fill();
    text('SF',239,205,'#111111','bold');
  });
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
  const deck=rounded(nose);
  skin(deck.map(([x,y,w])=>[-1,-.84,-.54,0,.54,.84,1].map(t=>[x-.105*t*t,y-.047*t*t,w*t])),M,true);
  const bonnet=(x,z)=>{
    const i=deck.findIndex(p=>p[0]>=x),a=deck[i-1],d=deck[i],t=(x-a[0])/(d[0]-a[0]);
    const w=a[2]+t*(d[2]-a[2]),q=(z/w)**2;
    return [x-.105*q,a[1]+t*(d[1]-a[1])-.047*q,z];
  };
  const band=deck.slice(8).map(([x])=>[-.061,.061].map(z=>{
    const p=bonnet(x,z);p[1]+=.007;return p;
  }));
  skin(band,A,true);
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
    const cover=(stations,ts,mat)=>skin(rounded(stations).map(row=>ts.map(t=>canopy(row,s,t))),mat,!side);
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
 m720s:{base:2.67,ax:-.24,tyre:.351,rim:10,seat:.09,bow:.325,
  body:[[-2.57,.552,.554,.838],[-2.29,.614,.628,.901],[-1.75,.685,.764,.978],[-1.39,.73,.798,.999],[-1,.744,.788,.975],[-.41,.741,.732,.937],[.39,.701,.694,.917],[.93,.63,.766,.98],[1.19,.605,.768,.99],[1.67,.556,.653,.957],[2.04,.484,.542,.907],[2.28,.409,.419,.799],[2.44,.371,.367,.678]],
  glass:[[-1.86,.696,.28],[-1.54,.796,.434],[-1.05,.964,.534],[-.58,1.07,.609],[-.18,1.119,.667],[.22,1.099,.714],[.54,1.012,.749],[1,.802,.721],[1.26,.607,.604]],roof:[3,5]},
 laferrari:{base:2.65,ax:-.07,tyre:.352,rim:5,dbl:true,seat:.02,bow:.282,
  body:[[-2.24,.664,.671,.84],[-2.04,.69,.747,.976],[-1.51,.724,.827,1.014],[-1.18,.756,.831,.993],[-.79,.75,.784,.949],[-.37,.7,.686,.881],[.29,.667,.665,.909],[.86,.651,.723,.955],[1.25,.601,.788,.994],[1.57,.543,.746,.993],[1.97,.439,.608,.955],[2.21,.391,.435,.913],[2.36,.342,.328,.843]],
  glass:[[-1.83,.706,.294],[-1.33,.848,.397],[-.83,1.038,.631],[-.51,1.076,.704],[-.33,1.09,.714],[.27,1.067,.737],[.44,1.011,.755],[.87,.813,.727],[1.13,.608,.607]],roof:[3,5],open:true},
 chiron:{base:2.71,ax:.01,tyre:.357,rim:5,dbl:true,seat:-.09,bow:.224,
  body:[[-2.29,.675,.646,.885],[-2.13,.731,.747,.988],[-1.87,.754,.819,1.012],[-1.32,.798,.875,1.032],[-.94,.792,.893,1.018],[-.55,.745,.826,.973],[.17,.748,.732,.948],[.72,.707,.757,.975],[1.37,.66,.827,1.015],[1.83,.61,.738,.995],[2.14,.556,.571,.954],[2.34,.53,.41,.861]],
  glass:[[-.74,.831,.62],[-.54,1.059,.678],[-.38,1.135,.691],[-.31,1.169,.706],[.28,1.164,.735],[.423,1.121,.758],[.749,.93,.765],[1.09,.663,.699]],roof:[3,4],open:true},
 jesko:{base:2.7,ax:.06,tyre:.351,rim:5,seat:-.02,bow:.266,
  body:[[-2.44,.597,.593,.828],[-2.13,.623,.686,.971],[-1.57,.757,.816,1.03],[-1.25,.774,.823,1.031],[-.912,.79,.788,.975],[-.43,.741,.727,.946],[.224,.71,.708,.936],[.828,.679,.732,.968],[1.37,.592,.772,.998],[1.74,.491,.681,.983],[2.08,.369,.512,.949],[2.31,.318,.343,.893]],
  glass:[[-2.06,.663,.285],[-1.47,.865,.455],[-.969,1.01,.637],[-.63,1.165,.717],[-.16,1.192,.775],[.279,1.126,.797],[.593,.999,.801],[.968,.792,.797],[1.16,.623,.656]],roof:[3,5]},
 gt3rs:{base:2.457,ax:-.12,tyre:.348,rim:10,dbl:true,seat:-.11,bow:.136,
  body:[[-2.195,.747,.682,.878],[-2.05,.777,.798,.919],[-1.75,.789,.875,.958],[-1.29,.813,.897,.976],[-.894,.79,.861,.94],[-.539,.775,.782,.886],[.18,.763,.764,.877],[.706,.731,.79,.911],[1.122,.686,.845,.955],[1.48,.637,.856,.953],[1.71,.595,.833,.947],[1.886,.568,.714,.94],[2.038,.546,.555,.925],[2.144,.528,.508,.908],[2.229,.51,.461,.872]],
  glass:[[-1.99,.765,.54],[-1.65,.94,.629],[-1.264,1.104,.705],[-.855,1.249,.732],[-.516,1.31,.747],[-.056,1.311,.746],[.243,1.256,.756],[.562,1.051,.769],[1.015,.69,.734]],roof:[3,6]},
 svj:{base:2.7,ax:-.04,tyre:.352,rim:7,dbl:true,seat:-.03,bow:.256,
  body:[[-2.35,.649,.646,.992],[-2.07,.718,.747,1.029],[-1.48,.783,.838,1.062],[-.967,.81,.821,1.023],[-.573,.783,.752,.973],[.235,.71,.696,.946],[.814,.636,.742,.998],[1.29,.568,.769,1.02],[1.61,.542,.739,1.008],[1.996,.487,.62,1.004],[2.233,.443,.477,.987],[2.424,.387,.42,.964]],
  glass:[[-1.913,.747,.489],[-1.54,.86,.612],[-1,.993,.681],[-.64,1.112,.743],[-.22,1.13,.766],[.175,1.106,.79],[.71,.896,.823],[1.257,.59,.765]],roof:[3,5]},
 valkyrie:{base:2.77,ax:-.045,tyre:.338,rim:8,seat:.097,bow:.31,
  body:[[-2.176,.467,.453,.856],[-1.984,.529,.599,.921],[-1.455,.66,.801,1],[-1.18,.693,.769,.995],[-.861,.623,.654,.917],[-.455,.485,.469,.82],[.319,.433,.46,.799],[.84,.461,.613,.895],[1.352,.427,.753,.983],[1.643,.375,.693,.981],[2.031,.309,.45,.94],[2.234,.266,.244,.85]],
  glass:[[-1.877,.54,.211],[-1.339,.796,.341],[-.853,.942,.439],[-.438,1.056,.523],[-.074,1.068,.559],[.235,1.029,.593],[.738,.781,.593],[1.131,.439,.477]],roof:[3,5]}
};
function roadCar(id,L){
  const o=roadProfiles[id],p=o.body,back=p[0][0],front=p.at(-1)[0];
  const speed=id==='m720s',aperta=id==='laferrari',bug=id==='chiron',jesko=id==='jesko',
    porsche=id==='gt3rs',lambo=id==='svj',valk=id==='valkyrie';
  const M=paint(L.m),A=PH(L.a),D=carbon,G=new THREE.MeshStandardMaterial({color:0x08111d,transparent:true,opacity:o.open?.58:.82,
    depthWrite:false,side:THREE.DoubleSide,metalness:.4,roughness:.14,envMap:reflection,envMapIntensity:.82});
  const g=new THREE.Group(),body=new THREE.Group();
  g.add(body);
  const c={g,body,M,D,A,G,wheels:[],pivots:[],cockpitHide:[]};
  const ball=(pos,size,mat)=>oval(body,pos,size,mat);
  const draw=(pts,w,mat)=>tube(body,pts,w,mat);
  const skin=(rows,mat,uv)=>panel(body,rows,mat,uv);
  const fx=o.ax+o.base/2,rx=o.ax-o.base/2;
  const profile=(data,col)=>{const a=data.map(q=>[q[0],q[col]]);return x=>evalProfile(a,x)};
  const deck=profile(p,1),crown=profile(p,2),width=profile(p,3);
  const axles=[[fx,o.tyre],[rx,o.tyre+.012]],xs=seq(57,t=>back+(front-back)*t);
  const rim=PH(porsche?0x606471:aperta?0x18191b:speed?0x83858a:0x393a43,{shininess:108,specular:0x4e525a});
  for(const [x,r] of axles){
    const rear=x===rx,w=rear?.326:.264;
    xs.push(...seq(22,t=>x-(r+.02)*Math.cos(t*Math.PI)),x-r-.021,x+r+.021);
    for(const s of [-1,1]){
      const pivot=new THREE.Group();
      pivot.position.set(x,r,s*(width(x)-w/2-.032));g.add(pivot);
      const wh=wheel(r,w,s,{rim,capFront:speed&&!rear||jesko&&rear,n:o.rim,dbl:o.dbl,sweep:bug?.176:0,
        cap:aperta?A:metal,cal:aperta||speed?tail:A});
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
  const sill=x=>Math.max(arch(x),speed?.12+.302*cl((rx-x-.346)/.595):valk?.121+.19*smooth(1-Math.abs(x)):.122+.026*endBlend(x));
  const endX=(x,t)=>x-o.bow*t**(lambo?1.18:2.6)*smooth((x-front+.59)/.59)+
    (speed?.164:.145)*t*t*smooth((back+.55-x)/.55);
  const top=(x,z,h=0)=>{
    const t=Math.abs(z)/width(x),y=deck(x),f=crown(x);
    const ridge=lambo?cl((t-.5)/.26):smooth((t-(valk?.51:porsche?.434:.31))/(valk?.235:porsche?.356:.49));
    const dip=(valk?.166:aperta?.038:bug?.032:.014)*Math.sin(Math.PI*cl(t/.793))**4;
    const roll=lambo?.053*cl((t-.88)/.12):.053*cl((t-.79)/.21)**2;
    return [endX(x,t),mix(y,f,ridge)-dip-roll+h,z];
  };
  const sideZ=(x,y)=>{
    const b=crown(x)-.054,t=cl((b-y)/Math.max(.001,b-.121));
    const door=smooth(Math.min(fx-x-.353,x-rx-.369)*2.9);
    return width(x)-(.015+.063*door+((porsche||lambo)?.018:.086)*endBlend(x))*smooth(t)
      -door*(valk?.225:lambo?.079:.068)*Math.sin(t*3.14)**2+.018*Math.sin(t*Math.PI)*(1-door);
  };
  const flank=(s,x,y,d=0)=>{
    const tuck=smooth((x-front+.564)/.55)-smooth((back+.544-x)/.55);
    return [endX(x,1)-tuck*(x<0&&speed?.36:(porsche||lambo)?.042:.126)*cl((crown(x)-.053-y)*2.42)**2,y,s*(sideZ(x,y)+d)];
  };
  const wiper=ink;
  const topStrip=(s,rows,mat,h=.008)=>skin(rows.map(([x,a,b])=>seq(5,t=>top(x,s*mix(a,b,t),h))),mat);
  function sideStrip(s,rows,mat,offset=.007){
    return skin(rows.map(([x,a,b])=>seq(5,t=>flank(s,x,mix(a,b,t),offset))),mat);
  }
  const wind=o.glass,roof=profile(wind,1),gw=profile(wind,2),left=wind[o.roof[0]][0],right=wind[o.roof[1]][0];
  const glassPt=(x,t,s)=>{
    const belt=deck(x)-.064,base=gw(x)*1.026,topY=roof(x);
    return [x-(x>right?.291*smooth((x-right)/(wind.at(-1)[0]-right)):0)*t*t,
      mix(belt,topY,Math.sqrt(Math.max(0,1-t**(lambo?6:speed||jesko?3.55:4)))),s*t*base];
  };
  // The opening between the belt rails is real. The roadsters have no lid or side windows.

  const cut=x=>x>=left-.11&&x<right+.394?(valk?.439:.622):0;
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
    skin(bodyRows,M).castShadow=true;
    for(const [ax,r] of axles){
      const arc=seq(28,t=>[ax+(r+.02)*Math.cos(t*Math.PI),r+(r+.02)*Math.sin(t*Math.PI)]);
      arc.unshift([ax+r+.02,.115]);arc.push([ax-r-.02,.115]);
      skin(arc.map(([x,y])=>[flank(s,x,y,-.012),flank(s,x,y,-.34)]),ink);
      if(!lambo&&!porsche){
        skin(arc.map(([x,y])=>{
          const scale=1.052,u=ax+(x-ax)*scale,h=r+(y-r)*scale;
          return [flank(s,x,y,-.019),flank(s,x,y,.005),flank(s,u,h,.004)];
        }),M);
      }
      if(porsche||lambo)skin(arc.map(([x,y])=>[[x,y,s*width(x)],[x+(x-ax)*.036,y+(y-r)*.036,s*(width(x)+.004)]]),porsche?carbon:M);
    }
    const sillXs=seq(16,t=>mix(rx+.39,fx-.38,t));
    skin(sillXs.map(x=>[[x,sill(x)+.027,s*(width(x)-.065)],[x,.108,s*width(x)],[x,.082,s*(width(x)+.012)],[x,.076,s*.61]]),D);
    const rear=wind[0][0],nose=wind.at(-1)[0];
    const glass=(x0,x1,a,b,mat,n=12)=>skin(seq(n,t=>seq(10,j=>glassPt(mix(x0,x1,t),mix(a,b,Math.sin(j*Math.PI/2)),s))),mat);
    glass(right,nose,0,1,G);
    const edge=lambo?.845:porsche?.744:.772;
    if(!o.open){
      glass(rear,left,0,.7,speed||jesko||porsche?screen:M);
      glass(rear,left,.7,1,speed?screen:M);
      glass(left,right,0,edge,speed||valk?carbon:M).userData.canopy=true;
      if(porsche||speed||lambo){
        const start=left-(porsche?.59:speed?.621:.374);
        const edgePts=seq(9,t=>glassPt(mix(start,left,t),.969-.143*t,s));
        skin(seq(10,t=>seq(6,u=>glassPt(mix(start,left,t),mix(.955-.165*t,1,u),s).map((v,k)=>k===2?v+s*.008:v))),screen);
        draw(edgePts,.013,ink);
      }
      glass(left,right,edge,1,G);
      draw(seq(10,t=>glassPt(mix(left,right,t),edge,s)),.017,ink);
      draw(seq(8,t=>glassPt(left,mix(edge,1,Math.sin(t*Math.PI/2)),s)),.028,speed?ink:M);
    }else{
      glass(left-.095,left,0,1,D,3);
      glass(right-.041,right,0,1,ink,3).userData.canopy=true;
      skin(seq(10,t=>{const x=mix(left-.12,right+.401,t);return [[x,deck(x)+.017,s*.654],[x,deck(x),s*.62],[x,.329,s*.574]]}),ink);
      skin([[-.58,.359],[-.58,.736],[-.41,.946]].map(([x,y])=>[[x,y,0],[x,y,s*.634]]),D);
    }
    const header=body.children.length;
    if(porsche||lambo){
      // These coupes have a diagonal pillar between the screen and the door glass.
      const pillar=seq(12,t=>glassPt(mix(right-.03,nose-.061,t),mix(edge-.012,.996,t),s));
      draw(seq(10,t=>glassPt(right,t*edge,s)),.018,ink);
      draw(pillar,.04,ink);
      draw(pillar.map(([x,y,z])=>[x+.021,y+.015,z+s*.012]),.031,M);
    }else draw(seq(10,t=>glassPt(right,Math.sin(t*Math.PI/2),s)),.018,ink);
    body.children[header].userData.canopy=true;
    draw(seq(12,t=>glassPt(mix(right,nose,t),.981,s)),(porsche||lambo)?.018:.023,ink);
    draw(seq(10,t=>glassPt(nose-.026,t,s)),.016,ink);
    if(!speed){
      const podStart=body.children.length;
      const x=valk?.69:porsche?.385:.555,z=width(x);
      const y=crown(x)+(porsche?.102:.139);
      draw([[x,y-.143,s*(z-.115)],[x-.019,y-.066,s*z],[x-.038,y,s*(z+.043)]],.017,D);
      ball([x-.073,y+.018,s*(z+.056)],[.114,.049,.103],lambo?D:M);
      ball([x-.156,y+.017,s*(z+.058)],[.027,.035,.088],graphite);
      tagExterior(body,podStart,'pod');
    }
    // Door shut lines and rocker blades follow the waisted sections.
    const shut=[[.713,.658],[.776,.509],[.676,.258],[.47,.187],[-.265,.187],[-.474,.235],[-.587,.424],[-.573,.681]];
    draw(shut.map(([x,y])=>flank(s,x,Math.min(y,crown(x)-.065),.004)),.0035,ink);
    if(!valk)ball(flank(s,-.389,.593,.006),[.061,.012,.012],speed?M:graphite);
    const seam=seq(18,t=>top(mix(1.044,front-.119,t),s*(.5+.039*Math.sin(4*t)-.132*t**5),.007));
    draw(seam,.0036,wiper);
    draw(seq(7,t=>top(front-.119+.023*(1-t*t),s*t*.338,.007)),.0036,wiper);
  }
  // Bucket seats, harnesses, instrument binnacle and a centre driving position on the Speedtail.
  const seatZ=speed?0:valk?-.224:-.303,trim=bug?A:aperta?M:graphite;
  for(const z of speed?[-.398,0,.398]:[seatZ,-seatZ]){
    const x=o.seat-(speed&&z?.18:0);
    ball([x-.204,.633,z],[.103,.313,.192],ink).rotation.z=.27;
    ball([x-.269,.905,z],[.067,.111,.122],trim);
    for(const s of [-1,1]){
      if(jesko)draw([[x-.048,.55,z+s*.149],[x-.066,.693,z+s*.148],[x-.134,.815,z+s*.142],[x-.206,.883,z+s*.105]],.003,A);
      ball([x-.138,.61,z+s*.155],[.097,.208,.036],trim).rotation.z=.237;
      draw([[x-.206,.865,z+s*.065],[x-.099,.687,z+s*.078],[x-.081,.501,z+s*.069]],.014,graphite);
    }
  }
  ball([.628,.62,0],[.223,.117,.676],ink);
  if(!o.open)for(const s of [-1,1]){
    skin(seq(10,t=>{const x=mix(left-.119,right+.406,t);
      return [[x,deck(x)+.007,s*(valk?.457:.639)],[x,deck(x),s*(valk?.42:.61)],[x,.285,s*.417]]}),ink);
  }
  const sw=ring(body,.134,.013,seatZ,graphite,26);sw.position.set(o.seat+.399,.721,seatZ);sw.rotation.y=Math.PI/2;c.cockpitHide.push(sw);
  c.helmet=ball([o.seat-.05,roof(o.seat)-.175,seatZ],[.124,.132,.124],helmMat);
  c.visor=ball([o.seat+.021,roof(o.seat)-.164,seatZ],[.081,.048,.119],visorMat);
  box(front-back-.753,.045,valk?.78:1.34,ink,(front+back)*.5,.126,0,body);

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
      return [top(x,z),...seq(9,u=>face(f,z,mix(y,.109,u)))];
    }),f||aperta||bug||porsche||jesko?M:carbon);
    skin(seq(30,t=>{
      const z=(t*2-1)*w*1.018,y=.078+.034*(z/w)**2;
      return [face(f,z,y+.037,-.27),face(f,z,y+.026,f?.096:.014),face(f,z,y,f?.104:.008),face(f,z,y-.012,-.233)];
    }),D);
    // The return uses the same shoulder and sill contours as the flank.
    for(const s of [-1,1]){
      const lipX=f?fx+.377:rx-.398;
      skin(seq(18,t=>{
        const a=mix(lipX,x,t),h=sill(a);
        return [flank(s,a,h,.003),flank(s,a,h-.025,.008),flank(s,a,h-.038,-.072)];
      }),speed&&!f?M:D);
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
    if(speed){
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
        const x=mix(-2.57,-1.962,t),h=sill(x);
        return [flank(s,x,h+.001,-.015),[endX(x,1)+.082,.12+.251*(1-t),s*(width(x)-.082)],
          [endX(x,1)+.204,.126,s*(width(x)-.251)]];
      }),D);
      for(const z of [.13,.24]){
        const h=roof(-1.244);
        draw([[-1.568,roof(-1.568)+.012,s*z],[-1.244,h+.013,s*z],[-1.131,roof(-1.131)+.004,s*z]],.023,D);
      }
      draw(seq(20,t=>top(-2.162,s*width(-2.162)*t,.003)),.0035,graphite);
      tailPanel([[0,.149,.526],[.559,.131,.521],[.765,.244,.519]]);
      stripe([[.253,.489],[.57,.495],[.727,.502]],.008);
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
      ball([-.942,.866,s*.41],[.441,.152,.185],D);
      ball([-.63,.929,s*.41],[.136,.098,.133],ink);
      for(let j=0;j<9;j++)draw([[-1.071-j*.091,.857-j*.009,s*.04],[-1.077-j*.091,.841-j*.008,s*.264]],.02,graphite);
      tailPanel([[0,.121,.6],[.432,.124,.676],[.754,.163,.668],[.877,.25,.564]]);
      stripe([[.224,.481],[.484,.528],[.829,.639]],.013);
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
      // Crystal White body with narrow lime detailing along the aero edges.
      draw(seq(16,t=>top(1.485-.534*t*t,s*.447*t,.011)),.006,A);
      draw(seq(12,t=>glassPt(mix(left,right,t),.245,s)),.004,A);
      draw(seq(12,t=>flank(s,mix(-.69,-.14,t),.46-.035*Math.sin(t*Math.PI),.041)),.006,A);
      draw(seq(8,t=>face(true,s*(.768+.128*t),.137+.038*t,.117)),.009,A);
      draw(seq(8,t=>flank(s,1.78+.24*t,.317-.083*t,.011)),.007,A);
      for(const x of [-.849,.699])draw([[x-.066,.103,s*width(x)],[x+.063,.1,s*width(x)]],.006,A);
      const fin=[[-1.119,.946,.257],[-1.464,1.059,.282],[-2.288,1.107,.333],[-2.302,1.072,.333],[-1.997,.848,.309],[-2.178,.648,.31],[-1.313,.755,.281]];
      plate(body,fin.map(([x,y,z])=>[x,y,s*z]),D);
      draw(fin.slice(0,3).map(([x,y,z])=>[x,y,s*z]),.009,graphite);
      tailPanel([[0,.117,.496],[.453,.113,.484],[.731,.116,.45],[.823,.26,.317]]);
      tailPanel([[.351,.532,.538],[.469,.488,.586],[.723,.477,.603],[.815,.539,.56]]);
      stripe([[.384,.543],[.5,.511],[.695,.509],[.786,.557],[.684,.578],[.53,.576],[.384,.543]],.009);
      stripe([[.445,.396],[.581,.394]],.008);
    }else if(porsche){
      // Oval lamp pockets straddle the steepest part of the raised fenders.
      const lens=(u,v,h)=>top(1.886+.131*u,s*(.736+.143*v-.014*u),h);
      const loop=(scale,h)=>seq(28,t=>lens(scale*Math.cos(2*Math.PI*t),scale*Math.sin(2*Math.PI*t),h));
      skin(seq(16,t=>{const a=t*2-1;return seq(6,u=>lens(a,(2*u-1)*Math.sqrt(Math.max(0,1-a*a)),.017))}),lensGlass);
      draw(loop(1.015,.021),.012,ink);
      draw(loop(.922,.028),.007,metal);
      draw(loop(.847,.03),.004,lamp);
      ball(lens(0,0,.028),[.036,.039,.045],metal);
      ball(lens(.072,0,.043),[.025,.026,.032],screen);
      for(const a of [-1,1])for(const b of [-1,1])ball(lens(.38*a,.408*b,.033),[.015,.016,.019],lamp);
      topVent([[1.027,.207,.368],[1.168,.153,.39],[1.59,.143,.366],[1.664,.178,.299]]);
      for(let j=0;j<3;j++)topStrip(s,[[1.179+j*.112,.169,.381],[1.192+j*.112,.164,.38]],graphite,.021);
      for(let j=0;j<4;j++)topVent([[.727+j*.057,.76,.859],[.757+j*.057,.767,.866]]);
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
      skin(seq(9,t=>{const z=s*.836*t;return [top(back+.074,z,.006),[back-.036+.137*t*t,.782-.045*t*t,z],face(false,z,.706-.051*t*t,.014)]}),M);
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
      exhaust(s*.235,.352,.082);
    }else{
      head(s,[[1.659,.788,.799],[1.839,.699,.85],[2.056,.678,.818],[2.126,.687,.731]]);
      beam([[1.699,.784],[1.994,.721],[2.085,.738],[1.848,.817]]);
      mouth([[.144,.115,.206],[.418,.09,.216],[.787,.101,.18]]);
      sideStrip(s,[[-.938,.233,.591],[-.62,.146,.527],[0,.173,.429],[.61,.171,.466],[.921,.235,.503]],D,.024);
      draw([[-1.143,.235,s*.827],[-.652,.203,s*.916],[0,.141,s*.897],[.835,.176,s*.894],[.977,.419,s*.893]],.011,A);
      topVent([[.726,.361,.481],[1.221,.327,.556],[1.673,.319,.517],[2.106,.363,.431]]);
      stripe([[.317,.386],[.632,.397],[.819,.443]],.016);
      exhaust(s*.082,.356,.062);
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
    ball(face(true,0,.474,.081),[.013,.028,.048],BA(0x810310));
    wing(-2.089,.855,.889,.21,M,'lip');
  }
  if(jesko){
    exhaust(0,.461,.062,2.43);
    skin([-.018,.018].map(z=>[face(true,z,.082,.115),face(true,z,.115,.116),face(true,z,.212,.052)]),A);
  }
  if(porsche){
    wing(-1.951,1.233,.925,.286,D,'swan');
  }
  if(lambo){
    wing(-2.01,1.049,.938,.277,M,'blade');
    const signature=new THREE.MeshBasicMaterial({map:texture(256,96,g=>{
      g.fillStyle='#171a20';g.font='italic 900 84px Arial';g.fillText('SV',28,82);
      g.fillStyle='#cf141c';g.fillText('J',144,82);
    }),side:THREE.DoubleSide,alphaTest:.34});
    for(const s of [-1,1])skin(seq(12,t=>seq(4,u=>flank(s,-1.683+s*(t-.5)*.457,.678+u*.109,.026))),signature,(u,v)=>[u,v]);
  }
  if(valk){
    wing(-2.079,.678,.871,.22,D,'lip');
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
  // Printed metal badges and recessed grilles follow the curvature of the bumpers.
  const name=aperta?'Ferrari':bug?'B U G A T T I':speed?'M c L a r e n':porsche?'P O R S C H E':jesko?'J E S K O':lambo?'Lamborghini':'VALKYRIE';
  const nameplate=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,alphaTest:.39,map:texture(512,96,ctx=>{
    ctx.fillStyle='#e0e0dd';ctx.font=(aperta||lambo?'italic bold 84px Georgia':'bold 72px Arial');
    ctx.textAlign='center';ctx.fillText(name,256,76,478);
  })});
  const ty=speed?.515:aperta?.591:bug?.577:porsche?.586:jesko?.294:lambo?.552:.301;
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
    const low=speed?.224:bug?.304:lambo?.248:valk?.198:.226;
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
  if(!bug)ball(top(front-.141,0,.019),[.044,.011,speed?.052:.029],lambo||aperta?BA(0xffca1a):graphite);
  return finish(c,[o.seat,roof(o.seat),seatZ],rain=>{
    const y=speed?.435:aperta?.496:bug?.349:valk?.296:.54;
    const pos=face(false,0,y,.044);
    ball(pos,[.014,.009,.16],rain);
  });
}

const alloy=new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide,shininess:81,specular:0x3b3e45});
function mergeCar(car) {
  // Create a second index buffer from the same surface grids. Keep the boundaries
  // and normals, omit fine edging and replace moving hardware with simple hubs.
  car.midParts=[];
  const sample=(o,transform)=>{
    const g=o.geometry,p=g.parameters,mat=o.material;
    if(mat===lamp||mat===lensGlass||mat===car.rain||(mat.map&&mat!==carbon))return; // these share the full-resolution livery
    if((g.type==='TubeGeometry'&&p.radius<.018&&mat!==tail&&mat!==lamp)||
       (g.type==='SphereGeometry'&&o.scale.x<.09)||g.type==='TorusGeometry')return;
    const mesh=g.clone().applyMatrix4(transform);
    const cols=g.userData.columns||(g.type==='SphereGeometry'?p.widthSegments+1:
      g.type==='TubeGeometry'?p.radialSegments+1:0);
    if(cols&&cols>3&&mesh.attributes.position.count>=48){
      const indices=[],rows=mesh.attributes.position.count/cols;
      const step=rows>50?4:rows>20?3:2,colStep=cols>=7?3:2;
      for(let i=0;i<rows-1;i+=step)for(let j=0;j<cols-1;j+=colStep){
        const a=i*cols+j,b=Math.min(rows-1,i+step)*cols+j,d=Math.min(cols-1-j,colStep);
        indices.push(a,b,b+d,a,b+d,a+d);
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
      if (!o.isMesh || skip.has(o)) return;
      const transform=new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld);
      if(root===car.body)sample(o,transform);
      const coloured=root!==car.body&&!o.material.map&&o.material!==rubber;
      const hide=o.userData.pod||(o.userData.canopy&&cockpitPreview==='A');
      const key=coloured?'alloy':o.material.uuid+(hide?'-interior':'');
      if (!sets.has(key)) sets.set(key, { mat: coloured?alloy:o.material, hide, cast:false, pos:[], nor:[], uv:[], rgb:[], indices:[] });
      const s=sets.get(key),gg=o.geometry.clone();
      // Offset each source index into a shared buffer. Unrolling every face
      // here would duplicate normals and UVs in all views and shadow passes.
      const offset=s.pos.length/3,ix=gg.index;
      for(let i=0;i<(ix?ix.count:gg.attributes.position.count);i++)s.indices.push(offset+(ix?ix.getX(i):i));
      s.cast||=o.castShadow;
      gg.applyMatrix4(transform);
      if(coloured){
        const {r,g,b}=o.material.color;
        for(let i=0;i<gg.attributes.position.count;i++)s.rgb.push(r,g,b);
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
      if(s.rgb.length)gg.setAttribute("color",new THREE.Float32BufferAttribute(s.rgb,3));
      if (s.uv.length) gg.setAttribute("uv",new THREE.Float32BufferAttribute(s.uv,2));
      const m = new THREE.Mesh(gg, s.mat); m.castShadow = s.cast; m.receiveShadow = true; root.add(m);
      if(s.hide)car.cockpitHide.push(m);
    }
  };
  bake(car.body); car.wheels.forEach(bake);
  return car;
}

// Cross sections run from gearbox to nose. Dimensions are in metres.
// The livery is drawn once per model, with separate bands for pods, fin and wing.
function formulaGraphics(id, palette) {
  const bull=id==='rb20', classic=id==='w11',ferrari=id==='mp44';
  const canvas=document.createElement('canvas');
  canvas.width=1024; canvas.height=512;
  const ctx=canvas.getContext('2d');
  function title(text,x,y,size,width,color='#fff'){
    ctx.fillStyle=color;
    ctx.font='italic bold '+size+'px Arial';
    ctx.textAlign='center';
    ctx.fillText(text,x,y,width);
  }
  if(ferrari){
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
  ctx.moveTo(0,classic?40:8);
  ctx.bezierCurveTo(280,classic?185:35,620,classic?190:80,1024,classic?56:126);
  ctx.lineTo(1024,classic?68:135);
  ctx.bezierCurveTo(620,classic?204:88,280,classic?204:52,0,classic?62:28);
  ctx.fill();
  title(bull?'ORACLE':'PETRONAS',481,classic?111:132,89,547,'#fff');
  if(bull){
    ctx.fillStyle='#ffb500';ctx.beginPath();ctx.arc(444,278,83,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#ee1539';
    ctx.fill(new Path2D('M75 325 L120 304 105 278 166 282 Q216 212 325 239 L414 229 Q480 190 578 226 L675 272 723 250 690 288 737 319 678 333 631 317 576 324 528 353 421 359 486 323 466 298 339 314 248 300 203 337 128 351 180 315 196 290 165 295 128 291 140 314 Z'));
    title('Red Bull',839,249,64,289,'#ff2647');
  }else{
    for(let j=0;j<5;j++)for(let i=0;i<14;i++){
      const x=355+49*i+(j%2)*23,y=198+35*j;
      ctx.fillStyle=(classic?'rgba(178,184,190,':'rgba(188,205,218,')+(.39+i*.038)+')';
      ctx.beginPath();
      for(let k=0;k<6;k++){
        const a=k*Math.PI/3,r=k%2?5:16;
        ctx.lineTo(x+r*Math.sin(a),y-r*Math.cos(a));
      }
      ctx.fill();
    }
    title(classic?'44':'12',205,311,112,210,'#eeeeef');
  }
  if(id==='w16'){
    // The AMG strip is particularly visible from the chase camera at night.
    ctx.fillStyle='#c9d0d7';ctx.fillRect(73,382,712,120);
    title('/// AMG',430,480,106,579,'#101319');
    for(const x of [48,789]){ctx.fillStyle='#06dcc6';ctx.fillRect(x,381,20,122)}
  }else title(bull?'ORACLE':'PETRONAS',431,489,107,753);
  title(classic?'44':bull?'1':'12',947,485,103,122,bull?'#fa2844':palette.d);
  }
  const map=new THREE.CanvasTexture(canvas);
  map.anisotropy=4;
  return new THREE.MeshBasicMaterial({color:0xffffff,map,alphaTest:.31,side:THREE.DoubleSide});
}

function formula(id,L){
  const classic=id==='w11', bull=id==='rb20', silver=id==='w16',ferrari=id==='mp44';
  const g=new THREE.Group(),body=new THREE.Group();
  g.add(body);
  const M=paint(L.m), D=carbon, A=PH(L.a,{shininess:85});
  M.roughness=bull?.42:classic?.235:ferrari?.36:.31;
  M.clearcoat=bull?.08:1;
  M.metalness=silver?.6:.3;
  const trim=PH(bull?0xe31c39:classic?0x900c2e:silver?0x10131a:0xbc0a16);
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
    const samples=stations.slice(1).flatMap(([x],i)=>[stations[i][0],(stations[i][0]+x)/2]).concat(stations.at(-1)[0]);
    surface(samples.map(x=>{
      const [y,h,w]=curves.map(p=>evalProfile(p,x));
      return seq(15,t=>{
        const a=t*2*Math.PI*15/16,shape=v=>Math.sign(v)*Math.abs(v)**.65;
        return [x,y+h*(1+shape(Math.sin(a)))/2,w*shape(Math.cos(a))];
      });
    }),mat,true);
  }
  const r=classic?.335:.36;
  for(const front of [true,false])for(const s of [-1,1]){
    const x=front?1.8:-1.8,w=front?.30:.39,z=s*(1-w/2);
    const pivot=new THREE.Group();
    const {spin,cal}=wheel(r,w,s,{compound:classic?'#f73349':silver?'#dedee6':'#f4dc25',classic,n:10,cal:graphite,cap:classic?A:metal});
    pivot.position.set(x,r,z);pivot.add(spin,cal);g.add(pivot);
    spin.userData={r,rear:!front};c.wheels.push(spin);
    if(front)c.pivots.push(pivot);
    if(front&&!classic){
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
  const nose=ferrari?[[1.31,.246,.273,.163],[1.82,.199,.181,.141],[2.277,.131,.116,.116],[2.62,.101,.074,.074],[2.746,.094,.046,.013]]:classic?[[1.3,.29,.253,.157],[2.29,.223,.112,.104],[2.55,.19,.093,.094],[2.62,.2,.06,.012]]:
    bull?[[1.35,.236,.258,.19],[2.17,.16,.147,.155],[2.59,.114,.084,.118],[2.63,.118,.062,.09]]:
    [[1.34,.28,.23,.172],[2.16,.188,.132,.119],[2.67,.103,.065,.064],[2.71,.11,.052,.028]];
  hull([[-1.98,.17,.26,.14],[-.64,.124,.5,.32],[.42,.152,.49,.305],[.91,.237,.36,.246],...nose],silver?D:M);
  if(bull)hull([[2.13,.165,.159,.155],[2.59,.113,.09,.122],[2.635,.115,.067,.091],[2.64,.14,.01,.004]],A);
  if(silver)hull([[.22,.585,.064,.25],[.91,.534,.07,.21],...nose.map(([x,y,h,w])=>[x,y+h*.75,h*.29,w*.83])],M);
  surface([1,-1].map(s=>[[.92,.607,s*.088],[1.28,classic?.555:bull?.508:.533,s*.088]]),labels,false,[375,505],i=>(883+i*134)/1024);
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
      word('aws',161,48,160);word('Santander',215,44,218);word('VELAS',268,43,185);
    }else if(bull){
      word('VISA',58,61,218);word('BYBIT',114,54,216);word('Mobil 1',161,44,202);word('HONDA',210,43,178);word('ORACLE',254,38,179);
    }else{
      const color=silver?'#111826':white;
      word('PETRONAS',52,55,230,color);word('AMG',109,53,163,color);word('IWC',157,42,148,color);
      ctx.strokeStyle=color;ctx.lineWidth=6;ctx.beginPath();ctx.arc(256,225,47,0,Math.PI*2);ctx.stroke();
      for(const t of [0,2.094,-2.094]){ctx.beginPath();ctx.moveTo(256,225);ctx.lineTo(256+Math.sin(t)*47,225-Math.cos(t)*47);ctx.stroke()}
    }
    word(bull?'Red Bull':ferrari?'Santander':'PETRONAS',384,104,460,bull?'#f92439':white);
    word(bull?'Mobil 1':ferrari?'V-Power':'IWC',496,81,396);
  })});
  const noseLines=[1,2,3].map(k=>nose.map(row=>[row[0],row[k]]));
  // Conform two narrow running lights to the shoulders of the Formula nose.
  for(const side of [-1,1]){
    const edge=seq(9,t=>{
      const x=1.93+.31*t,[y,h,w]=noseLines.map(a=>evalProfile(a,x));
      return [x,y+h*.71,side*w*.95];
    });
    tube(body,edge,.029,ink);
    tube(body,edge.map(([x,y,z])=>[x,y+.012,z+side*.016]),.019,lamp);
  }
  panel(body,seq(14,t=>{
    const x=1.327+t*(bull?.731:1.04);
    const [y,h,w]=noseLines.map(a=>evalProfile(a,x));
    return seq(6,q=>[x,y+h*(1-.095*Math.abs(2*q-1)**3)+.017,w*(.78-1.56*q)]);
  }),print,(u,v)=>[v,1-u*.55]);
  const cover=ferrari?[[-2.16,.371,.198,.052],[-1.64,.371,.367,.137],[-1.178,.379,.477,.231],[-.54,.41,.579,.164]]:classic?[[-2.18,.39,.32,.035],[-1.58,.36,.5,.17],[-1,.39,.57,.235],[-.485,.42,.59,.178]]:
    bull?[[-2.21,.34,.25,.045],[-1.65,.32,.39,.16],[-1.24,.33,.5,.238],[-.54,.39,.63,.184]]:
    [[-2.17,.35,.24,.035],[-1.63,.32,.48,.115],[-1.09,.36,.59,.20],[-.46,.42,.58,.163]];
  hull(cover,silver?trim:M);
  const fin=classic?.965:ferrari?.926:.873;
  plate(body,[[-2.034,.489,0],[-1.925,fin-.071,0],[-.528,.972,0],[-.602,.635,0]],bull?A:ferrari?M:D);
  for(const s of [-1,1]){
    const channel=seq(10,t=>[-1.912+t*1.294,.67+t*.239,s*(.091+.084*Math.sin(t*Math.PI))]);
    tube(body,channel,.012,bull?trim:classic?A:graphite);
  }
  const [airX,,,airW]=cover[3];
  const scoop=(x,y,z,mat,rx,ry,rz)=>{
    const m=new THREE.Mesh(new THREE.SphereGeometry(1,16,10),mat);
    m.scale.set(rx,ry,rz);m.position.set(x,y,z);body.add(m);return m;
  };
  scoop(airX,.927,0,bull?A:classic?trim:ferrari?M:D,.201,.124,airW);
  scoop(airX+.127,.92,0,ink,.103,.098,airW*.81);
  block(.034,.102,.034,D,airX,1.082,0);
  block(.084,.038,.23,bull?A:D,airX,1.134,0);
  c.helmet=scoop(-.075,.729,0,bull?A:ferrari?trim:classic?PH(0x633781):metal,.143,.15,.133);
  c.visor=scoop(.008,.747,0,visorMat,.079,.052,.13);
  for(const s of [-1,1]){
    c.cockpitHide.push(tube(body,[[-.19,.786,.059*s],[-.097,.807,.119*s],[.018,.792,.107*s],[.064,.783,0]],.009,ferrari?BA(0xe9f6ff):A));
    tube(body,[[-.311,.656,.216*s],[-.194,.669,.231*s],[.101,.663,.218*s],[.361,.632,.128*s]],.021,D);
  }
  c.cockpitHide.push(strut([.36,.635,0],[.286,.843,0],.016,D,body));
  for(const s of [-1,1])c.cockpitHide.push(tube(body,[[-.41,.658,s*.246],[-.32,.803,s*.26],[-.14,.86,s*.258],[.112,.861,s*.222],[.245,.852,s*.14],[.286,.843,0]],.029,graphite));
  // x, upper edge, outside radius, lower edge, undercut
  const pods=ferrari?[[-1.565,.287,.358,.127,.069],[-1.222,.48,.682,.126,.142],[-.984,.591,.806,.132,.154],[-.59,.664,.869,.149,.151],[-.214,.681,.899,.156,.136],[.087,.675,.891,.197,.113],[.331,.662,.862,.236,.131],[.487,.599,.767,.29,.173]]:classic?[[-1.53,.33,.32,.18,.03],[-1,.48,.58,.16,.09],[-.54,.604,.761,.17,.09],[.06,.612,.787,.21,.085],[.344,.55,.722,.277,.068]]:
    bull?[[-1.49,.25,.33,.146,.04],[-1,.39,.542,.132,.15],[-.55,.586,.785,.184,.26],[-.12,.664,.845,.24,.305],[.32,.652,.816,.342,.32]]:
    [[-1.61,.233,.279,.152,.02],[-1.1,.385,.56,.144,.126],[-.51,.516,.735,.185,.18],[.02,.589,.789,.204,.142],[.43,.612,.777,.272,.168]];
  // The front of the survival cell sweeps into the inlets on each side.
  for(const s of [-1,1]){
    const podColour=silver?trim:M;
    surface([[.029,.632,.764,.168],[.298,.609,.718,.178],[.46,.516,.639,.222],[.518,.379,.471,.229],[.677,.273,.251,.171]]
      .map(([x,h,w,l])=>[[x,.16,s*.164],[x,l,s*(w-.146)],[x,(h+l)*.43,s*w],[x,h-.027,s*w],[x,h,s*.176]]),podColour,true);
    // Leading edge of the floor and a slotted turning vane.
    for(let i=0;i<3;i++){
      const z=s*(.466+i*.125);
      plate(body,[[.05,.097,z],[.624,.097,z],[.74,.159,z],[.616,.232,z],[.424,.209,z]],D);
    }
  }
  const wingY=t=>classic?.879:ferrari?.796+.144*Math.abs(t)**3:bull?.784+.159*t**4:.87+.066*t*t;
  for(const s of [-1,1]){
    const flank=pods.map(([x,y,w,b,u])=>[
      [x,b,.162*s],[x,b,(w-u)*s],[x,y-(y-b)*.62,(w-.018)*s],
      [x,y-.061,w*s],[x,y-.019,(w-.032)*s],[x,y,(w-.089)*s],[x,y-(ferrari?.084:.027),(w*.67)*s],[x,y-(ferrari?.068:.013),.187*s]
    ]);
    surface(flank,silver?trim:M,true);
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
    const intake=seq(18,t=>[x+.014,y-.123+.072*Math.sin(t*Math.PI*2),s*(.525+(w-.312)*.51*Math.cos(t*Math.PI*2))]);
    plate(body,intake,ink);tube(body,intake,.014,ferrari?M:classic?A:D);
    surface([[x-.201,y+.005],[x+.06,y-.019],[x+.067,y-.041]].map(([a,h])=>[[a,h,s*.204],[a-.037,h-.005,s*(w-.042)]]),ferrari?M:bull?M:D);
    if(ferrari){
      for(let k=0;k<13;k++){
        const a=-.986+.072*k,h=.52+.094*Math.sin(.75+k*.142);
        surface([[a,h],[a+.023,h+.006]].map(([p,q])=>[[p,q+.013,s*.332],[p-.042,q+.003,s*.556]]),ink);
      }
      tube(body,[[-1.51,.286,s*.36],[-1.191,.492,s*.625],[-.69,.667,s*.775],[-.039,.682,s*.805],[.34,.655,s*.789]],.021,M);
    }else if(classic){
      for(let i=0;i<4;i++)block(.138,.25-i*.032,.018,D,.43+i*.13,.235,s*(.795-i*.065)).rotation.y=-s*.25;
      line(c,[[.45,.141,s*.81],[.47,.575,s*.82],[.28,.628,s*.701]],.024,M);
    }else if(bull){
      line(c,[[-1.53,.479,s*.195],[-1,.576,s*.296],[-.63,.64,s*.348],[-.35,.669,s*.33]],.039,M);
    }else{
      line(c,[[-1.46,.315,s*.42],[-.51,.524,s*.67],[.416,.615,s*.687]],.014,A);
    }
    const podStart=body.children.length;
    strut([.344,.57,s*.24],[.37,.693,s*.616],.014,D,body);
    scoop(.37,.702,s*.637,ferrari||bull?M:A,.067,.034,.098);
    tagExterior(body,podStart,'pod');
    // Independent wing sweep, camber and flap count for the three packages.
    for(let j=0;j<(classic?5:4);j++){
      const rows=[0,.21,.42,.66,.84,.986].map(t=>{
        const sweep=classic?.062*t:bull?.177*t*t:.224*t;
        const x=2.772-sweep-j*(classic?.092:.12);
        const h=.088+.042*t+j*(classic?.038:.047)*(.66+.54*Math.sin(3*t));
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
    plate(body,[[2.121,.081],[2.118,.265],[2.202,.321],[2.422,.277],[2.583,.139],[2.602,.086]].map(([x,y])=>[x+(classic?.123:0),y,s*.989]),D);
    tube(body,[[2.119,.26],[2.231,.311],[2.422,.272],[2.573,.15]].map(([x,y])=>[x+(classic?.123:0),y,s*.99]),.009,classic?A:bull?trim:ferrari?M:A);
    if(classic)block(.112,.132,.021,D,2.47,.167,s*.081);
    if(!ferrari)tube(body,[[.45,.61,s*.19],[1.31,classic?.527:bull?.467:.509,s*.118],[2.12,classic?.362:.307,s*.082]],.011,bull?trim:A);
    const span=classic?.554:bull?.612:.583;
    const wing=[0,.36,.69,.87,1].map(t=>{
      const z=t*span*s,y=wingY(t),x=-2.48+(classic?0:.078*t*t);
      return [[x+.294,y+.043,z],[x+.08,y,z],[x-.057,y+.053,z],[x-.131,y+.201,z]];
    });
    surface(wing,rearWing);
    if(!classic)line(c,wing.map(row=>row[0]),.018,D);
    tube(body,wing.map(row=>row[3]),.012,bull?trim:ferrari?graphite:A);
    if(classic)block(.582,.525,.031,D,-2.424,.824,s*span);
    else surface(wing.at(-1).map(([x,y,z])=>[[x,y,z],[x+.089,.662,z*.95],[x+.206,.39,z*.88]]),D);
    strut([-2,.335,s*.124],[-2.344,.884,s*.124],.024,D,body);
    block(.37,.03,.019,A,-2.19,.41,s*.51);
  }
  const stations=[-1,-.87,-.69,-.36,0,.36,.69,.87,1];
  // Opposite wing faces need independent reading directions.
  for(const face of [-1,1])surface(stations.map(t=>{
    const z=t*(classic?.554:bull?.612:.583),x=-2.48+(classic?0:.078*t*t);
    return [[x-.131+face*.01,wingY(t)+.201,z],
            [x-.057+face*.01,wingY(t)+.053,z]];
  }),labels,false,[371,512],i=>.013+(1-face*stations[i])*.409);
  // Flared exhaust, spine and rear rain-light matrix between the beam wings.
  tailpipes(c,-2.304,.558,[0],.081,.367);
  for(const s of [-1,1]){
    tube(body,[[-1.974,.223,s*.204],[-2.213,.212,s*.248],[-2.346,.358,s*.482]],.021,D);
    const tip=s*(classic?.554:bull?.612:.583);
    const edge=classic?-2.722:-2.403;
    strut([edge,.544,tip],[edge,.738,tip],.016,D,body);
    for(let j=0;j<6;j++)block(.012,.016,.017,ruby,edge-.016,.574+j*.027,tip);
    for(let j=0;j<4;j++)strut([-.644-j*.141,.09,s*.807],[-.784-j*.141,.133,s*.852],.011,D,body);
  }
  block(.31,.036,1.016,D,-2.24,.499,0).rotation.z=-.32;
  fins(c,7,.89,-2.21,.155,.44,.147);
  return finish(c,[airX,1.16,0],rain=>{
    block(.091,.184,.103,graphite,-2.341,.315,0);
    for(let j=0;j<5;j++)for(let k=-1;k<=1;k++)block(.009,.021,.019,rain,-2.393,.259+j*.029,k*.027);
  });
}

const NEWCARS = [
  { id:'w11', name:'Mercedes-AMG F1 W11 EQ Performance (2020)', short:'W11', build:L=>formula('w11',L), ui:'#00cfbd', liv:{m:'#0b0d11',d:'#eeeeef',a:'#00cfbd'} },
  { id:'rb20', name:'Red Bull Racing RB20 (2024)', short:'RB20', build:L=>formula('rb20',L), ui:'#ffb400', liv:{m:'#151e36',d:'#0a0c12',a:'#ffb400'} },
  { id:'w16', name:'Mercedes-AMG F1 W16 (2025)', short:'W16', build:L=>formula('w16',L), ui:'#00E5FF', liv:{m:'#DCE6EF',d:'#151C26',a:'#00E5FF'} },
  { id: 'mp44',     name: 'Ferrari F1-75 (2022)', short:'F1-75', build:L=>formula('mp44',L), ui: '#e82035', liv: { m: '#b80819', d: '#101117', a: '#ffcc16' } },
  { id: 'gt3rs',    name: '911 GT3 RS',     build: L=>roadCar('gt3rs',L),    ui: '#d9dde5', liv: { m: '#e4e6e9', d: '#17181c', a: '#d5121e' } },
  { id: 'svj',      name: 'Aventador SVJ',  build: L=>roadCar('svj',L),      ui: '#ffda00', liv: { m: '#ffcc03', d: '#15171a', a: '#fff170' } },
  { id: 'valkyrie', name: 'Valkyrie',       build: L=>roadCar('valkyrie',L), ui: '#4f7dff', liv: { m: '#1b2f6b', d: '#14161c', a: '#c5ff2e' } },
  { id: 'm720s',    name: 'McLaren Speedtail',   build: L=>roadCar('m720s',L),    ui: '#ff8000', liv: { m: '#f24c04', d: '#15161a', a: '#cdd3dc' } }
];

/* ---------- registry used by the game's car selector ---------- */
const DEFS = [
  { id:'499p', name:'Ferrari 499P #50', build:ferrari499, ui:'#ffca13', liv:{m:'#bd0009',d:'#111218',a:'#ffae02'} },
  { id: 'laferrari', name: 'LaFerrari Aperta', build: L=>roadCar('laferrari',L), ui: '#e10600', liv: { m: '#d40000', d: '#101010', a: '#f2c200' } },
  { id: 'chiron',    name: 'W16 Mistral',    build: L=>roadCar('chiron',L),    ui: '#2f7bff', liv: { m: '#1f5fd0', d: '#22366b', a: '#16baff' } },
  { id: 'jesko',     name: 'Jesko Absolut',     build: L=>roadCar('jesko',L),     ui: '#fafbff', liv: { m: '#fafbff', d: '#15181d', a: '#a5e328' } }
];
return { DEFS: [...DEFS, ...NEWCARS], carbon, roadProfiles, mergeCar, headlights, lamp, lensGlass };
})();

const LINEUP=['mp44','laferrari','chiron','jesko','gt3rs','svj','valkyrie','m720s','w11','rb20','w16','499p'];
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
 m.body.traverse(o=>{if(o.isMesh&&o.material&&o.material.transparent&&o.material.opacity<.9&&o.material.side===THREE.DoubleSide)m.glass.push(o)});
 return m;
}
const CARS=LINEUP.map(id=>{const d=HC.DEFS.find(q=>q.id===id);return{id,name:d.name,short:d.short,liv:d.liv,ui:d.ui,
 build:()=>tagCar(HC.mergeCar(d.build(d.liv)),id)}});

// An original strip-light panorama supplies clear-coat and windscreen highlights.
let reflection;
function paint(color){
  if(!reflection){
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
    reflection=gen.fromEquirectangular(t).texture;gen.dispose();t.dispose();
  }
  return new THREE.MeshPhysicalMaterial({color,metalness:.42,roughness:.218,clearcoat:1,clearcoatRoughness:.185,
    envMap:reflection,envMapIntensity:.46,side:THREE.DoubleSide});
}
let contactTexture;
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
  shadow.rotation.x=-Math.PI/2;shadow.position.y=.06;root.add(shadow);
  const distant=new THREE.Group();
  // Low-detail profile preserves each car's nose, roof and spoiler proportions.
  const palette=CARS.find(c=>c.id===id).liv;
  const primary=new THREE.MeshLambertMaterial({color:palette.m});
  const accent=new THREE.MeshLambertMaterial({color:palette.a});
  if(spec.openWheel){
    const classic=id==='w11',silver=id==='w16',bull=id==='rb20';
    const pod=silver?tyreMat:primary;
    distant.add(loft([[-2.3,.16,.16,.38],[-.6,.24,.12,1.01,.16],[.44,.29,.12,.64,.23]],pod));
    distant.add(loft([[.44,.29,.12,.64,.23],[1.7,.16,.23,.437],[2.63,.11,.12,.19]],primary));
    distant.add(loft([[-1.62,.27,.11,.34],[-.64,.79,.1,.61],[.39,classic?.68:.82,.12,.59]],pod));
    if(classic||silver)box(1.29,.037,1.531,accent,-.416,.428,0,distant);
    box(1.729,.048,1.593,tyreMat,-.267,.123,0,distant);
    box(.156,.09,1.588,tyreMat,1.79,.342,0,distant);
    box(.188,.14,1.498,tyreMat,-1.8,.351,0,distant);
    for(const sign of [-1,1])box(.073,.604,.045,tyreMat,-2.268,.622,sign*.163,distant).rotation.z=.321;
    box(.52,.15,1.96,tyreMat,2.42,.16,0,distant);
    box(.47,.17,1.16,tyreMat,-2.43,.94,0,distant);
    if(silver)box(.031,.083,.897,primary,-2.669,.935,0,distant);
    if(bull)box(.53,.11,.24,accent,2.38,.238,0,distant);
    if(classic||bull)box(.38,.218,.314,classic?new THREE.MeshLambertMaterial({color:0x900c2e}):accent,-.57,.963,0,distant);
  } else if(id==='499p'){
    distant.add(loft([[-2.36,.95,.16,.54],[-1.58,1,.09,.74],[0,.96,.09,.5],[1.52,1,.08,.75],[2.42,.88,.1,.32]],primary));
    distant.add(loft([[-1.75,.4,.48,.62],[-.48,.49,.48,1.06,.31],[.18,.5,.48,1.05,.32],[1,.46,.48,.56]],tyreMat));
    box(1.66,.45,.04,tyreMat,-1.38,.83,0,distant);
    box(.34,.07,1.94,accent,-2.26,1,0,distant);
    box(.2,.28,1.86,accent,-.61,.48,0,distant);
  } else {
    const {body,glass,open,roof}=HC.roadProfiles[id];
    distant.add(loft(body.map(([x,y,f,w])=>[x,w-.063,x<-1.8&&id==='m720s'?.365:.113,f,w*.83]),primary));
    const canopy=open?glass.slice(roof[1]):glass;
    const nose=body.at(-1),back=body[0];
    box(.115,.12,1.45,tyreMat,nose[0]-.028,.18,0,distant);
    box(.118,.24,1.525,tyreMat,back[0]+.044,.258,0,distant);
    for(const s of [-1,1]){
      box(.14,.054,.212,new THREE.MeshLambertMaterial({color:0xbeccde}),nose[0]-.023,nose[1]-.036,s*.621,distant);
      box(.392,.233,.074,tyreMat,-.725,.449,s*(body[4][3]-.043),distant);
    }
    distant.add(loft(canopy.map(([x,y,w])=>[x,w,.49,y,w*.74]),tyreMat));
    if(open){
      box(.82,.142,1.27,tyreMat,-.155,.732,0,distant);
      for(const s of [-1,1])box(.29,.264,.239,tyreMat,-.293,.869,s*.31,distant);
    }
    if(id==='jesko')for(const s of [-1,1])box(.72,.34,.031,tyreMat,-1.87,.921,s*.32,distant);
    if(['gt3rs','svj','chiron','valkyrie'].includes(id)){
      const height=id==='gt3rs'?1.24:id==='svj'?.999:.823;
      box(.26,.061,1.78,id==='svj'||id==='chiron'?primary:tyreMat,-1.98,height,0,distant);
      for(const side of [-1,1])box(.11,.4,.027,tyreMat,-1.904,height-.21,side*.427,distant);
    }
    for(const s of [-1,1])box(.034,.062,.334,new THREE.MeshLambertMaterial({color:0xff1837}),body[0][0],body[0][1]-.071,s*.527,distant);
  }
  const tyres=new THREE.CylinderGeometry(1,1,1,10).rotateX(Math.PI/2);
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
      pos.push(v.x,v.y,v.z);rgb.push(color.r,color.g,color.b);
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
    const r=w.userData.r,hub=w.parent.position,d=w.userData.rear?.355:.289;
    append(mediumTyre,tyreMat.color,new THREE.Matrix4().makeScale(r,r,d).setPosition(hub));
    const covered=spec.openWheel?id!=='w11':id==='m720s'&&!w.userData.rear||id==='jesko'&&w.userData.rear;
    const rr=r*(id==='w11'?.49:spec.openWheel?.622:.755);
    const z=hub.z+Math.sign(hub.z)*(d*.5+.006);
    const rim=new THREE.Color(covered?0x41434b:0x6a6e78);
    append(wheelLip,rim,new THREE.Matrix4().makeScale(rr,rr,1).setPosition(hub.x,hub.y,z));
    if(!covered)for(let k=0;k<5;k++){
      const a=k*Math.PI*.4;
      const matrix=new THREE.Matrix4().makeRotationZ(a).scale(new V3(rr,rr,1));
      append(spoke,rim,matrix.setPosition(hub.x+rr*.5*Math.cos(a),hub.y+rr*.5*Math.sin(a),z));
    }
  }
  function bake(){
    const geo=new THREE.BufferGeometry();
    geo.setIndex(indices);
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    geo.setAttribute('normal',new THREE.Float32BufferAttribute(norm,3));
    const result=new THREE.Mesh(geo,new THREE.MeshPhongMaterial({vertexColors:true,color:0xd1d2d6,side:THREE.DoubleSide,shininess:43,specular:0x16181c}));
    indices.length=pos.length=rgb.length=norm.length=0;
    return result;
  }
  const midCar=bake();
  m.lampCenters=[];
  for(const part of m.body.children){
    if(part.material===HC.lamp||part.material===HC.lensGlass||part.material===m.rain||(part.material?.map&&part.material!==HC.carbon&&!m.cockpitHide.includes(part))){
      if(part.material===m.rain){
        part.geometry.computeBoundingBox();
        const box=part.geometry.boundingBox,center=box.getCenter(new V3());
        center.x=box.min.x-.06;
        if(box.max.z>.5)for(const side of [-1,1])m.lampCenters.push(new V3(center.x,box.max.y-.04,side*box.max.z*.8));
        else m.lampCenters.push(center);
      }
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
  // At silhouette distances show a single low-poly light when active.
  const beacon=new THREE.Mesh(new THREE.BoxGeometry(.04,.13,size.z*.54),m.rain);
  beacon.position.set(bounds.min.x-.02,size.y*.38,0);beacon.visible=false;
  distant.add(beacon);
  midCar.visible=false;midCar.castShadow=true;root.add(midCar);
  m.detail=detail;m.distant=distant;m.midCar=midCar;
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
  if(tones.size)for(const mesh of [source.midCar,source.distant.children[0]]){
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
  const copy={group,midCar,outlets:source.outlets,lampCenters:source.lampCenters,carId:source.carId,tcam:source.tcam,rain:materials.get(source.rain)||source.rain.clone()};
  for(const key of ['body','shell','flap','helmet','visor','distant'])copy[key]=objects.get(source[key]);
  for(const key of ['wheels','pivots','detail','glass','cockpitHide'])copy[key]=source[key].map(o=>objects.get(o)).filter(Boolean);
  // A pooled car may already have been driven or have a first-person rig.
  if(source.cockpit)copy.body.remove(objects.get(source.cockpit.root));
  for(const part of [copy.body,copy.shell,...copy.wheels,...copy.pivots])if(part)part.rotation.set(0,0,0);
  for(const part of [...copy.detail,...copy.glass,...copy.cockpitHide,copy.helmet,copy.visor])part.visible=true;
  copy.midCar.visible=copy.distant.visible=false;
  scene.add(group);
  return copy;
}
function disposeRemoteModel(model){
  // Pool resources (including the shared contact shadow) outlive remote drivers.
  const shared=new Set();
  for(const m of POOL_A)m.group.traverse(o=>{
    if(o.geometry)shared.add(o.geometry);
    if(o.material)shared.add(o.material);
    if(o.material?.map)shared.add(o.material.map);
  });
  const owned=new Set();
  model.group.traverse(o=>{
    if(o.geometry)owned.add(o.geometry);
    if(o.material)owned.add(o.material);
    if(o.material?.map)owned.add(o.material.map);
  });
  scene.remove(model.group);
  for(const resource of owned)if(!shared.has(resource))resource.dispose();
}
function vehicleLOD(m,distance){
  const level=Graphics.level();
  const reduced=level===0&&(splitRace||Graphics.stats.target===30);
  const detail=distance<=[5,18,32,55,90][level],far=distance>(reduced?26:[42,80,130,180,260][level]);
  setVehicleDetail(m,detail,far);
}
function setVehicleDetail(m,detail,far){
  if(far===m.distant.visible&&(!detail&&!far)===m.midCar.visible)return;
  m.distant.visible=far;
  m.midCar.visible=!detail&&!far;
  for(const part of m.detail)part.visible=detail;
}
