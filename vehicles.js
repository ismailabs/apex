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
   HYPERCARS  -  Ferrari LaFerrari, Bugatti Chiron, Koenigsegg Jesko
   Procedural Three.js (r128) models for Apex GP. Conventions:
     +X = forward, +Y = up, Z = across the car, origin on the ground.
     Axle positions and overall dimensions calibrated in refineVehicle().
   Needs these game globals (already defined in index.html):
     THREE, UP, box(), loft(), strut(), tyreMat, visorMat, scene
   Every builder returns:
     { group, body, wheels, pivots, setLivery, rain, helmet, visor, tcam }
   ====================================================================== */
const HC = (() => {

const PH = (c, o) => new THREE.MeshPhongMaterial(Object.assign({ color: c, shininess: 60, specular: 0x333333, flatShading: false, side: THREE.DoubleSide }, o || {}));
const BA = c => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide });
const discMat = PH(0x20232a, { shininess: 80 });
const helmMat = PH(0xf2f2f2, { shininess: 90 });
const metal = PH(0xa4aab4, { shininess: 130, specular: 0xdddddd });

/* ---------- wheel: tyre + 5 (or 5 paired) spokes + brake disc, caliper kept off the spin group ---------- */
function wheel(r, w, side, o) {
  const spin = new THREE.Group(), face = side * (w / 2 + .014);
  o.rim.color.set(0x686f7a);o.rim.specular.set(0xa4afbf);
  const flip = m => { if (side < 0) m.rotation.y = Math.PI; return m; };
  const cyl = (rad, len, m, n = 24) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, len, n), m); q.rotation.x = Math.PI / 2; spin.add(q); return q; };
  cyl(r, w * .84, tyreMat).castShadow = true;
  const ring=(rad,tube,color,z)=>{
    const q=new THREE.Mesh(new THREE.TorusGeometry(rad,tube,5,o.ringSegments||40),color);
    q.position.z=z;spin.add(q);
  };
  ring(r*.794,.004,metal,face);
  ring(r*.89,.003,tyreMat,face);
  for(const offset of [-.24,0,.24])ring(r-.002,.004,tyreMat,w*offset);
  for(let i=0;i<20;i++){
    const hole=flip(new THREE.Mesh(new THREE.CircleGeometry(.009,5),tyreMat)),a=i*Math.PI/10;
    hole.position.set(Math.cos(a)*r*.59,Math.sin(a)*r*.59,face-side*.006);spin.add(hole);
  }
  for (const s of [-1, 1]) {
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(s > 0 ? r * .9 : r, s > 0 ? r : r * .9, w * .08, 36), tyreMat);
    sh.rotation.x = Math.PI / 2; sh.position.z = s * w * .46; spin.add(sh);
  }
  cyl(r * .52, w * .1, discMat, 18).position.z = side * w * .2;
  const disc = flip(new THREE.Mesh(new THREE.CircleGeometry(r * .64, 32), o.back || discMat)); disc.position.z = face - side * .01; spin.add(disc);
  const lip = flip(new THREE.Mesh(new THREE.RingGeometry(r * .74, r * .79, 28), o.rim)); lip.position.z = face; spin.add(lip);
  const n = o.n || 5, dbl = !!o.dbl;
  for (let k = 0; k < n; k++) {
    for (const d of dbl ? [-.16, .16] : [0]) {
      const a = k * Math.PI * 2 / n + d + (o.rot || 0);
      const sp = new THREE.Mesh(new THREE.BoxGeometry(r * .65, dbl ? r * .056 : r * .088, .027), o.rim);
      sp.position.set(Math.cos(a) * r * .43, Math.sin(a) * r * .43, face + side * .014); sp.rotation.order='ZXY'; sp.rotation.z = a;sp.rotation.y=.078*side;spin.add(sp);
      if(!dbl&&n===5){
        const fork=sp.clone();fork.scale.x=.66;fork.position.set(Math.cos(a+.132)*r*.55,Math.sin(a+.132)*r*.55,face+side*.012);
        fork.rotation.z+=.36;spin.add(fork);
      }
    }
  }
  for(let i=0;i<5;i++){
    const a=i*Math.PI*.4;const bolt=flip(new THREE.Mesh(new THREE.CircleGeometry(.009,6),metal));
    bolt.position.set(Math.cos(a)*r*.105,Math.sin(a)*r*.105,face+side*.034);spin.add(bolt);
  }
  const cap = flip(new THREE.Mesh(new THREE.CircleGeometry(r * .15, 14), o.rim)); cap.position.z = face + side * .028; spin.add(cap);
  const cal = new THREE.Mesh(new THREE.BoxGeometry(r * .44, r * .21, .018), o.cal);
  cal.position.set(r * .12, r * .52, face-side*.001); cal.rotation.z = -.7;
  return { spin, cal };
}

/* ---------- profile-driven body toolkit (smooth polylines, 8-pt loft, wheel-arch cuts) ---------- */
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
function profileSamples(x0, x1, step, arches) {
  const xs = [], addX = v => { if (v >= x0 - 1e-5 && v <= x1 + 1e-5) xs.push(Math.max(x0, Math.min(x1, v))); };
  for (let x = x0; x < x1 - 1e-4; x += step) addX(x);
  addX(x1);
  if (arches) for (const [ax, r] of arches) {
    const ar = r + .1;
    for (const k of [-1, -.78, -.48, 0, .48, .78, 1]) addX(ax + k * ar);
  }
  xs.sort((a, b) => a - b);
  return xs.filter((v, i) => i === 0 || v - xs[i - 1] > .018);
}
function loft8(secs, mat) {
  const pos = [], ring = s => {
    const [x, w, y0, y1, tw = w * .62, sh = .74] = s, h = y1 - y0;
    const yL = y0 + h * .3, yS = y0 + h * sh, ws = w * .52 + tw * .48;
    return [
      [x, y0, -w * .82], [x, yL, -w * .99], [x, yS, -ws], [x, y1, -tw],
      [x, y1, tw], [x, yS, ws], [x, yL, w * .99], [x, y0, w * .82]
    ];
  };
  const R = secs.map(ring), tri = (a, b, c) => pos.push(...a, ...b, ...c);
  for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < 8; k++) {
    const j = (k + 1) % 8;
    tri(R[i][k], R[i + 1][k], R[i + 1][j]);
    tri(R[i][k], R[i + 1][j], R[i][j]);
  }
  for (let k = 1; k < 7; k++) {
    tri(R[0][0], R[0][k], R[0][k + 1]);
    const e = R[R.length - 1];
    tri(e[0], e[k + 1], e[k]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  // Smooth across longitudinal seams, keeping the ends and sharp lips separate.
  g.computeVertexNormals();
  const normals=g.attributes.normal,accum=new Map();
  for(let i=0;i<normals.count;i++){
    const key=pos.slice(3*i,3*i+3).join(',');
    if(!accum.has(key))accum.set(key,new V3());
    accum.get(key).add(new V3().fromBufferAttribute(normals,i));
  }
  for(let i=0;i<normals.count;i++){
    const n=accum.get(pos.slice(3*i,3*i+3).join(',')).normalize();
    normals.setXYZ(i,n.x,n.y,n.z);
  }
  const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true;
  return m;
}
function makeBodyProfile(topPts, botPts, widPts, arches) {
  const topY = x => evalProfile(topPts, x);
  const halfWidth = x => evalProfile(widPts, x);
  const bottomY = x => {
    let y = evalProfile(botPts, x);
    if (arches) for (const [ax, r] of arches) {
      const ar = r + .1, d = Math.abs(x - ax);
      if (d < ar) {
        const u = d / ar, archY = (2 * r - .02) * Math.pow(Math.max(0, 1 - u * u), .55);
        y = Math.max(y, Math.min(topY(x) - .06, archY));
      }
    }
    return y;
  };
  const build = (mat, x0, x1, step, twFn, shFn) => {
    const xs = profileSamples(x0, x1, step || .15, arches);
    return loft8(xs.map(x => {
      const w = halfWidth(x), y0 = bottomY(x), y1 = topY(x);
      return [x, w, y0, y1, twFn ? twFn(x, w) : w * .68, shFn ? shFn(x) : .74];
    }), mat);
  };
  return { topY, bottomY, halfWidth, build };
}
function cabinGlass(roofPts, roofWPts, baseYPts, x0, x1, mat) {
  const xs = profileSamples(x0, x1, .14);
  return loft8(xs.map(x => {
    const w = evalProfile(roofWPts, x), y0 = evalProfile(baseYPts, x), y1 = evalProfile(roofPts, x);
    return [x, w, y0, Math.max(y0 + .03, y1), w * .72, .65];
  }), mat);
}

/* ---------- shared chassis: wheels, seats, driver, mirrors ---------- */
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

/* ---------- small helpers for details ---------- */
const lampStrip = (c, w, h, d, mat, x, y, z) => c.b(w, h, d, mat, x, y, z);
function tailpipes(c, xs, y, zs, rad, len) {
  for (const z of zs) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * .9, len, 12), metal); p.rotation.z = Math.PI / 2; p.position.set(xs, y, z); c.body.add(p);
    const h = new THREE.Mesh(new THREE.CircleGeometry(rad * .72, 12), PH(0x050505)); h.rotation.y = -Math.PI / 2; h.position.set(xs - len / 2 - .002, y, z); c.body.add(h);
  }
}
function finish(c, tcam, extra) {
  c.body.add(c.helmet, c.visor);
  const rain = BA(0x4a0000), run = BA(0xb01414);
  extra(rain, run);
  const out = {
    group: c.g, body: c.body, wheels: c.wheels, pivots: c.pivots, helmet: c.helmet, visor: c.visor, rain,
    tcam, flap:c.flap, cockpitHide: c.cockpitHide || [],
    setLivery: l => { c.M.color.set(l.m); c.D.color.set(l.d); c.A.color.set(l.a); }
  };
  scene.add(c.g);
  return out;
}

// 499P. Station sections run aft to forward, with the wheel arches cut
// into independent fenders so the channels beside the nose remain open.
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
  const {M,D,A,G,b,body}=c, black=BA(0x08090d),white=BA(0xf0fbff);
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
    cover(roof.slice(4,8),[0,.35,.6,.79],M);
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
    rod([1.16,.68,s*.797],[1.12,.842,s*.908],.024);
    const mirror=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),A);
    mirror.scale.set(.091,.043,.097);mirror.position.set(1.11,.854,s*.945);body.add(mirror);
    // Light blades, lower lamp recesses and the splitter.
    const lamp=[[2.421,.31,.393],[2.396,.319,.485],[2.364,.327,.657],[2.326,.341,.797],[2.277,.365,.908],[2.222,.402,.949]];
    skin([0,1].map(t=>lamp.slice(1,5).map(([x,y,z])=>[x+.024-.009*t,y+.017+.044*t,z*s]).sort((a,b)=>b[2]-a[2])),ink,false,3);
    skin(lamp.map(([x,y,z])=>[[x,y-.034,s*z],[x+.004,y+.016,s*z]]),black);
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
  b(.465,.093,.276,D,-.279,1.087,0);
  rod([-.315,1.124,0],[-.315,1.175,0],.011);
  b(.057,.033,.109,D,-.315,1.175,0);
  b(.02,.066,.237,black,-.04,1.089,0);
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

/* ======================================================================
   FERRARI LaFerrari  - low, cab-forward, black roof, round tail lamps, quad pipes
   ====================================================================== */
function laferrari(L) {
  const c = chassis(L, { fx: 1.10, fr: .33, fw: .26, rx: -1.68, rr: .357, rw: .34, track: .82, seat: 0x9c1010, seatX: -.2,
    wheel: { n: 5, rim: PH(0xcfd3da, { shininess: 120, specular: 0xffffff }), cap: BA(0xf2c200), cal: PH(0xd01010, { shininess: 80 }) } });
  const { M, D, A, G, b, body } = c;
  const arches = [[1.10, .33], [-1.68, .357]];
  const bp = makeBodyProfile(
    [[-2.52, .73], [-2.10, .86], [-1.68, .92], [-1.15, .88], [-.55, .79], [.25, .73], [.75, .71], [1.10, .74], [1.60, .62], [1.96, .498], [2.18, .397]],
    [[-2.52, .32], [-2.15, .20], [-1.20, .17], [.65, .17], [1.65, .19], [2.18, .22]],
    [[-2.52, .54], [-2.20, .86], [-1.68, .97], [-1.10, .92], [-.35, .84], [.55, .85], [1.10, .94], [1.60, .88], [1.96, .815], [2.18, .59]],
    arches
  );
  body.add(bp.build(M, -2.52, 2.18, .15, (x, w) => w * (x < -1.2 ? .72 : x > 1.3 ? .60 : .78)));
  // dark lower sill & tucked front splitter
  const sp = makeBodyProfile(
    [[-2.48, .28], [-2.0, .23], [-1.2, .22], [.7, .21], [1.6, .22], [2.16, .24]],
    [[-2.48, .17], [-1.2, .16], [.7, .16], [2.16, .19]],
    [[-2.48, .50], [-1.68, .72], [-.5, .81], [.7, .82], [1.6, .66], [2.16, .34]],
    arches
  );
  body.add(sp.build(D, -2.48, 2.16, .2, (x, w) => w * .90));
  b(.18, .022, .90, D, 1.98, .185, 0);
  b(.10, .10, .05, M, 2.12, .25, 0);
  // recessed dark hood duct + thin nose emblem
  b(.54, .014, .40, D, 1.48, bp.topY(1.48) - .002, 0).rotation.z = -.24;
  b(.07, .010, .07, A, 2.04, bp.topY(2.04) + .004, 0).rotation.z = -.26;
  // cabin glass & black roof panel + red A-pillars
  const rY = [[-1.42, .81], [-.95, .97], [-.45, 1.09], [-.05, 1.11], [.40, 1.03], [.78, .85], [1.06, .70]];
  const rW = [[-1.42, .26], [-.95, .42], [-.45, .47], [-.05, .47], [.40, .45], [.78, .43], [1.06, .39]];
  const gBase = [[-1.42, .75], [-.6, .70], [.3, .66], [1.06, .66]];
  body.add(cabinGlass(rY, rW, gBase, -1.42, 1.06, G));
  // black roof cap (raised slightly above glass to avoid z-fighting)
  const roofCap = makeBodyProfile([[-.62, 1.095], [-.25, 1.125], [.10, 1.115], [.34, 1.05]], [[-.62, 1.04], [-.25, 1.07], [.10, 1.06], [.34, 1.01]], [[-.62, .33], [-.25, .37], [.10, .37], [.34, .34]]);
  const roofMesh = roofCap.build(D, -.62, .34, .14, (x, w) => w * .84); body.add(roofMesh); c.cockpitHide.push(roofMesh);
  // red A-pillars, swept side intakes, flush headlamps
  for (const s of [-1, 1]) {
    c.cockpitHide.push(strut([1.02, .70, s * .42], [.34, 1.04, s * .35], .024, M, body));
  }
  // rear: mesh grille, low rear lip, diffuser fins, quad exhausts
  b(.03, .20, .86, D, -2.51, .50, 0);
  b(.14, .024, 1.02, M, -2.45, .735, 0).rotation.z = -.08;
  tailpipes(c, -2.45, .28, [-.58, -.45, .45, .58], .046, .14);
  for (let i = 0; i < 6; i++) b(.36, .12, .02, D, -2.34, .21, -.45 + i * .18);
  c.mirror(.68, .73);
  return finish(c, [-.50, 1.32, 0], (rain, run) => {
    for (const s of [-1, 1]) {
      const l = new THREE.Mesh(new THREE.CircleGeometry(.09, 16), run); l.rotation.y = -Math.PI / 2; l.position.set(-2.525, .62, s * .50); body.add(l);
      const l2 = new THREE.Mesh(new THREE.CircleGeometry(.065, 16), rain); l2.rotation.y = -Math.PI / 2; l2.position.set(-2.53, .62, s * .50); body.add(l2);
    }
    b(.02, .06, .14, rain, -2.52, .34, 0);
  });
}

/* ======================================================================
   BUGATTI Chiron  - tall, two-tone, horseshoe grille, C-line, LED tail bar, big wing
   livery: m = front/lower blue, d = dark navy rear/roof, a = silver C-line and trim
   ====================================================================== */
function chiron(L) {
  const c = chassis(L, { fx: 1.03, fr: .34, fw: .28, rx: -1.68, rr: .356, rw: .36, track: .82, seat: 0xb85a1e, seatX: -.25,
    wheel: { n: 5, dbl: true, rim: PH(0x525a68, { shininess: 110, specular: 0xbbbbbb }), cap: BA(0xb02020), cal: PH(0xc01818, { shininess: 60 }) } });
  const { M, D, A, G, b, body } = c;
  const arches = [[1.03, .34], [-1.68, .356]];
  const topPts = [[-2.50, .82], [-2.10, .92], [-1.68, .96], [-1.05, .94], [-.35, .89], [.35, .86], [1.03, .82], [1.53, .70], [1.88, .633], [2.05, .548]];
  const botPts = [[-2.50, .30], [-2.10, .20], [-1.20, .17], [.65, .17], [1.60, .19], [2.05, .22]];
  const widPts = [[-2.50, .58], [-2.15, .88], [-1.68, .99], [-1.05, .96], [-.30, .94], [.40, .95], [1.03, .97], [1.53, .91], [1.88, .802], [2.05, .56]];
  const bp = makeBodyProfile(topPts, botPts, widPts, arches);
  // two-tone body: dark navy rear (-2.50..0.12) and bright blue front (0.12..2.05)
  body.add(bp.build(D, -2.50, .14, .15, (x, w) => w * (x < -1.3 ? .74 : .78)));
  body.add(bp.build(M, .12, 2.05, .15, (x, w) => w * (x > 1.3 ? .64 : .78)));
  // blue lower sill under the C-line + tucked front splitter
  const sill = makeBodyProfile([[-.38, .42], [-.10, .42], [.14, .42]], [[-.38, .19], [-.10, .19], [.14, .19]], [[-.38, .92], [-.10, .935], [.14, .945]], arches);
  body.add(sill.build(M, -.38, .14, .14, (x, w) => w * .98));
  b(.18, .025, .92, D, 1.90, .19, 0);
  // cabin glass & dark roof panel
  const rY = [[-1.50, .86], [-1.00, 1.06], [-.40, 1.19], [.05, 1.21], [.45, 1.13], [.82, .94], [1.06, .80]];
  const rW = [[-1.50, .32], [-1.00, .46], [-.40, .52], [.05, .52], [.45, .50], [.82, .46], [1.06, .42]];
  const gBase = [[-1.50, .80], [-.50, .76], [.40, .74], [1.06, .74]];
  body.add(cabinGlass(rY, rW, gBase, -1.50, 1.06, G));
  const roofCap = makeBodyProfile([[-.82, 1.12], [-.35, 1.205], [.10, 1.215], [.40, 1.14]], [[-.82, 1.06], [-.35, 1.15], [.10, 1.16], [.40, 1.09]], [[-.82, .38], [-.35, .44], [.10, .44], [.40, .40]]);
  const roofMesh = roofCap.build(D, -.82, .40, .15, (x, w) => w * .84); body.add(roofMesh); c.cockpitHide.push(roofMesh);
  // flat inset silver C-line crescent + 4-LED headlamps
  for (const s of [-1, 1]) {
    c.cockpitHide.push(strut([1.02, .78, s * .44], [.38, 1.14, s * .40], .024, D, body));
    b(.38, .30, .016, D, -.14, .56, s * (bp.halfWidth(-.14) - .006));
  }
  // flush horseshoe grille on rounded nose
  const gd = PH(0x0b0e14, { shininess: 20 });
  const arch=new THREE.Shape();
  arch.moveTo(-.15,.207);arch.lineTo(-.19,.389);arch.bezierCurveTo(-.18,.562,.18,.562,.19,.389);
  arch.lineTo(.15,.207);arch.closePath();
  const grille=new THREE.Mesh(new THREE.ShapeGeometry(arch),gd);grille.rotation.y=Math.PI/2;grille.position.x=2.057;body.add(grille);
  const edge=arch.getPoints(18).map(v=>[2.065,v.y,-v.x]);
  line(c,edge,.011,A);
  b(.014,.028,.057,BA(0xcd1416),2.066,.465,0);
  // sleek retractable rear wing, central quad exhaust, diffuser
  c.flap=b(.34, .025, 1.28, D, -2.34, .95, 0); c.flap.rotation.z = -.08;
  for (const s of [-1, 1]) strut([-2.22, .85, s * .36], [-2.32, .94, s * .36], .022, D, body);
  tailpipes(c, -2.47, .30, [-.18, -.06, .06, .18], .044, .14);
  for (let i = 0; i < 6; i++) b(.38, .12, .02, D, -2.35, .21, -.45 + i * .18);
  c.mirror(.68, .78);
  return finish(c, [-.60, 1.48, 0], (rain, run) => {
    b(.02, .08, 1.06, PH(0x0b0e14), -2.495, .64, 0);
    b(.025, .032, 1.04, run, -2.502, .64, 0);
    b(.02, .045, .30, rain, -2.505, .56, 0);
  });
}

/* ======================================================================
   KOENIGSEGG Jesko  - teardrop cabin, huge wing on swan-neck struts, carbon splitter, centre exhaust
   livery: m = white, d = carbon, a = lime
   ====================================================================== */
function jesko(L) {
  const c = chassis(L, { fx: 1.12, fr: .34, fw: .26, rx: -1.68, rr: .357, rw: .34, track: .82, seat: 0x1b1d22, seatX: -.2,
    wheel: { n: 5, rim: PH(0x3a3f4a, { shininess: 100, specular: 0x999999 }), cap: BA(0x9dff1a), cal: PH(L.a, { shininess: 80 }) } });
  const { M, D, A, G, b, body } = c;
  const arches = [[1.12, .34], [-1.68, .357]];
  const bp = makeBodyProfile(
    [[-2.46, .76], [-2.05, .88], [-1.68, .92], [-1.10, .88], [-.40, .80], [.35, .75], [.85, .74], [1.12, .75], [1.62, .57], [1.96, .42], [2.14, .32]],
    [[-2.46, .30], [-2.05, .20], [-1.20, .17], [.65, .17], [1.65, .19], [2.14, .22]],
    [[-2.46, .54], [-2.10, .86], [-1.68, .97], [-1.05, .93], [-.30, .88], [.55, .88], [1.12, .94], [1.62, .71], [1.96, .52], [2.14, .34]],
    arches
  );
  body.add(bp.build(M, -2.46, 2.14, .15, (x, w) => w * (x < -1.2 ? .72 : x > 1.3 ? .60 : .78)));
  // carbon side skirts & tucked front splitter with lime ticks
  const sk = makeBodyProfile(
    [[-2.42, .26], [-1.95, .22], [-1.15, .21], [.75, .21], [1.65, .22], [2.18, .23]],
    [[-2.42, .16], [-1.15, .16], [.75, .16], [2.18, .18]],
    [[-2.42, .50], [-1.68, .72], [-.50, .89], [.75, .89], [1.65, .68], [2.18, .36]],
    arches
  );
  body.add(sk.build(D, -2.42, 2.18, .2, (x, w) => w * .92));
  b(.24, .022, .96, D, 2.04, .185, 0);
  b(.16, .016, .04, A, 2.12, .192, 0);
  // recessed hood vent outlined in lime
  b(.44, .014, .46, D, 1.16, bp.topY(1.16) - .002, 0).rotation.z = -.20;
  b(.03, .012, .48, A, 1.38, bp.topY(1.38) + .002, 0).rotation.z = -.22;
  for (const s of [-1, 1]) {
    b(.38, .012, .025, A, 1.18, bp.topY(1.18) + .002, s * .23).rotation.z = -.20;
    b(.14, .015, .04, A, 2.04, .195, s * .43);
    b(.22, .015, .035, A, -1.16, .20, s * .88);
  }
  // teardrop cabin glass + white roof with dark sunroof panel
  const rY = [[-1.30, .86], [-.85, 1.06], [-.40, 1.18], [-.05, 1.21], [.35, 1.13], [.78, .92], [1.08, .74]];
  const rW = [[-1.30, .28], [-.85, .40], [-.40, .46], [-.05, .46], [.35, .44], [.78, .42], [1.08, .38]];
  const gBase = [[-1.30, .78], [-.50, .74], [.35, .72], [1.08, .72]];
  body.add(cabinGlass(rY, rW, gBase, -1.30, 1.08, G));
  const roofCap = makeBodyProfile([[-.75, 1.09], [-.35, 1.195], [.05, 1.215], [.35, 1.14]], [[-.75, 1.04], [-.35, 1.14], [.05, 1.16], [.35, 1.09]], [[-.75, .30], [-.35, .38], [.05, .39], [.35, .35]]);
  const roofMesh = roofCap.build(M, -.75, .35, .14, (x, w) => w * .84); body.add(roofMesh); c.cockpitHide.push(roofMesh);
  c.cockpitHide.push(b(.42, .016, .42, D, -.12, 1.212, 0));
  // side intake recess + flush headlamps
  for (const s of [-1, 1]) {
    c.cockpitHide.push(strut([1.04, .74, s * .40], [.35, 1.12, s * .34], .022, M, body));
    const intake = makeBodyProfile([[-1.08, .62], [-.76, .60], [-.46, .54]], [[-1.08, .32], [-.76, .34], [-.46, .38]], [[-1.08, .02], [-.76, .03], [-.46, .02]]);
    const im = intake.build(D, -1.08, -.46, .15, (x, w) => w);
    im.position.z = s * (bp.halfWidth(-.76) - .005); body.add(im);
    const hl = b(.22, .020, .09, BA(0xeaf4ff), 1.68, bp.topY(1.68) - .002, s * .48);
    hl.rotation.y = s * .24; hl.rotation.z = -.24;
  }
  // rear: deep diffuser with fins, big central exhaust, large swan-neck wing
  for (let i = 0; i < 7; i++) b(.44, .14, .022, D, -2.30, .22, -.54 + i * .18);
  tailpipes(c, -2.42, .38, [0], .092, .18);
  const wing = b(.48, .030, 1.82, M, -2.26, 1.36, 0); wing.rotation.z = -.10;
  const flap = b(.20, .025, 1.82, A, -2.52, 1.42, 0); flap.rotation.z = -.32;
  for (const s of [-1, 1]) {
    // swept slim endplates
    const ep = b(.48, .20, .03, D, -2.30, 1.36, s * .91); ep.rotation.z = -.16;
    // swan-neck pylons from engine deck up and over wing
    strut([-1.58, .88, s * .32], [-1.96, 1.24, s * .40], .032, D, body);
    strut([-1.96, 1.24, s * .40], [-2.22, 1.38, s * .40], .032, D, body);
  }
  c.mirror(.68, .75);
  return finish(c, [-.55, 1.48, 0], (rain, run) => {
    for (const s of [-1, 1]) {
      const tl = b(.025, .035, .26, run, -2.445, .68, s * .34); tl.rotation.y = -s * .18;
    }
    b(.025, .04, .24, rain, -2.46, .58, 0);
  });
}

/* ======================================================================
   NEW CARS (v2 garage): McLaren MP4/4, Porsche 911 GT3 RS, Aventador SVJ,
   Aston Martin Valkyrie, McLaren 720S.  Paste INSIDE the HC IIFE.
   No logos or sponsor lettering by design.
   ====================================================================== */
/* ---------- surface helpers: panels that hug a loft8 body ---------- */
function shell(bp, mat, x0, x1, twK, step, parent) {
  bp.tw = twK; const m = bp.build(mat, x0, x1, step || .14, (x, w) => w * twK(x)); parent.add(m); return m;
}
function surfZ(bp, x, y) { // half-width of the body skin at height y
  const w = bp.halfWidth(x), y0 = bp.bottomY(x), y1 = bp.topY(x), h = Math.max(.01, y1 - y0), tw = w * (bp.tw ? bp.tw(x) : .68);
  const P_ = [[y0, w * .82], [y0 + h * .3, w * .99], [y0 + h * .74, w * .52 + tw * .48], [y1, tw]];
  if (y <= y0) return P_[0][1];
  for (let i = 1; i < 4; i++) if (y <= P_[i][0]) { const a = P_[i - 1], b = P_[i]; return a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0] || 1); }
  return tw;
}
function surfY(bp, x, z) { // height of the body skin (upper half) at offset z
  const w = bp.halfWidth(x), y0 = bp.bottomY(x), y1 = bp.topY(x), h = y1 - y0, tw = w * (bp.tw ? bp.tw(x) : .68), ws = w * .52 + tw * .48, a = Math.abs(z);
  if (a <= tw) return y1;
  if (a <= ws) return y1 - h * .26 * (a - tw) / (ws - tw || 1);
  return y0 + h * (.74 - .44 * Math.min(1, (a - ws) / (w * .99 - ws || 1)));
}
function mesh(tris, mat, parent) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); parent.add(m); return m;
}
/* strip between two edges given as [[x, lo, hi], ...]; subdivided so it follows the curve */
function strip(rows, mat, parent, toXYZ) {
  const tris = [], N_ = 4, M_ = 3;
  for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < N_; k++) {
    const at_ = (t, v) => { const a = rows[i], b = rows[i + 1], x = a[0] + (b[0] - a[0]) * t, lo = a[1] + (b[1] - a[1]) * t, hi = a[2] + (b[2] - a[2]) * t; return toXYZ(x, lo + (hi - lo) * v); };
    for (let j = 0; j < M_; j++) {
      const p = at_(k / N_, j / M_), q = at_((k + 1) / N_, j / M_), r = at_((k + 1) / N_, (j + 1) / M_), s = at_(k / N_, (j + 1) / M_);
      tris.push(...p, ...q, ...r, ...p, ...r, ...s);
    }
  }
  return mesh(tris, mat, parent);
}
/* rows [x, yLow, yHigh] painted on the flank, both sides */
function sidePatch(c, bp, rows, mat, lift) {
  for (const s of [-1, 1]) strip(rows, mat, c.body, (x, y) => [x, y, s * (surfZ(bp, x, y) + (lift || .012))]);
}
/* rows [x, zInner, zOuter] painted on the upper surface; mirror=true paints both sides */
function topPatch(c, bp, rows, mat, mirror, lift) {
  for (const s of mirror ? [-1, 1] : [1]) strip(rows, mat, c.body, (x, z) => [x, surfY(bp, x, z) + (lift || .013), s * z]);
}
function line(c, pts, r, mat, both) { // polyline tube; both=true mirrors across z
  const out = [];
  for (const s of both ? [-1, 1] : [1]) for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i]; out.push(strut([a[0], a[1], s * a[2]], [b[0], b[1], s * b[2]], r, mat, c.body));
  }
  return out;
}
const ink = PH(0x07090d, { shininess: 25 });
const lamp = BA(0xeaf4ff);
function disc(c, r, mat, x, y, z, ry, rz) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 20), mat); m.position.set(x, y, z);
  m.rotation.order = 'YZX'; m.rotation.y = ry; m.rotation.x = rz || 0; c.body.add(m); return m;
}
function fins(c, n, span, x, y, len, h) { for (let i = 0; i < n; i++) c.b(len, h, .022, c.D, x, y, -span / 2 + i * span / (n - 1)); }
/* greenhouse + body-colour or dark roof skin that sits just above the glass */
function canopy(c, roof, widths, base, roofMat, rx0, rx1) {
  const x0 = roof[0][0], x1 = roof[roof.length - 1][0];
  c.body.add(cabinGlass(roof, widths, base, x0, x1, c.G));
  const xs = profileSamples(rx0, rx1, .1);
  const rm = loft8(xs.map(x => {
    const y = evalProfile(roof, x), w = evalProfile(widths, x) * .75;
    return [x, w, y - .035, y + .012, w * .94, .8];
  }), roofMat);
  c.body.add(rm);
  if (c.cockpitHide) c.cockpitHide.push(rm);
}
/* A pillar, B pillar and window-line trim along the canopy edge */
function pillars(c, roof, widths, base, front, bx, mat) {
  const edge = x => [x, evalProfile(roof, x) - .012, evalProfile(widths, x) * .74];
  const x1 = roof[roof.length - 1][0];
  const p1 = line(c, [[x1, evalProfile(base, x1) + .03, evalProfile(widths, x1) * .93], edge((x1 + front) / 2), edge(front)], .022, mat, true);
  const p2 = line(c, [edge(bx), [bx - .1, evalProfile(base, bx) + .02, evalProfile(widths, bx) * 1.0]], .02, mat, true);
  if (c.cockpitHide) c.cockpitHide.push(...p1, ...p2);
}

/* ======================================================================
   McLAREN MP4/4 (1988) - the only open-wheeler. Very low turbo-era body.
   livery: m = white, d = carbon, a = red
   ====================================================================== */
function mp44(L) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const M = paint(L.m), D = PH(L.d, { shininess: 40 }), A = PH(L.a, { shininess: 90, specular: 0x666666 });
  const b = (w, h, d, mat, x, y, z) => box(w, h, d, mat, x, y, z, body);
  const wheels = [], pivots = [], arm = [];
  const rim = PH(0xb9bec7, { shininess: 120, specular: 0xffffff });
  for (const [x, z, r, w, front] of [[1.72, -.92, .39, .38, true], [1.72, .92, .39, .38, true], [-1.68, -.9, .45, .54, false], [-1.68, .9, .45, .54, false]]) {
    const s = Math.sign(z), piv = new THREE.Group(); piv.position.set(x, r, z); g.add(piv);
    const wh = wheel(r, w, s, { n: 8, rim, cap: BA(0xd8261c), cal: ink });
    wh.spin.userData.r = r; wh.spin.userData.rear = !front; piv.add(wh.spin); wheels.push(wh.spin); if (front) pivots.push(piv);
    arm.push([x, r, s, w, front]);
  }
  const c = { g, body, M, D, A, b, wheels, pivots };
  for (const [x, r, s, w, front] of arm) {
    const hz = s * (.91 - w * .5), iz = s * (front ? .22 : .3), ix = front ? x : x + .15;
    for (const [dx, y0, y1] of [[-.34, .25, r - .13], [.3, .25, r - .13], [-.24, .48, r + .12], [.22, .48, r + .12]]) strut([ix + dx, y0, iz], [x, y1, hz], .018, D, body);
    strut([ix, .55, iz], [x, r - .12, hz], .022, D, body);
  }
  // flat floor + diffuser
  const fl = makeBodyProfile([[-2.0, .24], [1.05, .22]], [[-2.0, .15], [1.05, .15]], [[-2.0, .56], [-1.25, .6], [-1.1, .82], [.55, .82], [1.05, .3]]);
  body.add(fl.build(D, -2.0, 1.05, .15, (x, w) => w * .98));
  // monocoque and long drooping needle nose: white
  const mono = makeBodyProfile(
    [[-.75, .70], [-.1, .69], [.45, .66], [1.1, .58], [1.75, .47], [2.35, .36], [2.66, .29]],
    [[-.75, .22], [1.0, .23], [2.2, .22], [2.66, .22]],
    [[-.75, .40], [.3, .38], [1.1, .30], [1.75, .22], [2.35, .13], [2.66, .06]]);
  shell(mono, M, -.75, 2.66, () => .58, .15, body);
  // red nose arrow + red flanks of the tub
  topPatch(c, mono, [[.5, .0, .17], [1.2, .0, .13], [1.9, .0, .06], [2.6, 0, .006]], A, true);
  sidePatch(c, mono, [[-.7, .23, .50], [.5, .23, .46], [1.3, .24, .36], [2.1, .23, .25]], A);
  // sidepods: long, low, flat topped, with black radiator mouths
  for (const s of [-1, 1]) {
    const pod = makeBodyProfile(
      [[-1.55, .40], [-1.0, .52], [-.2, .56], [.5, .55]],
      [[-1.55, .20], [.5, .21]],
      [[-1.55, .09], [-1.0, .21], [-.3, .27], [.5, .26]]);
    const pg = new THREE.Group(); pg.position.z = s * .52; body.add(pg);
    shell(pod, M, -1.55, .5, () => .84, .16, pg);
    const pc = { body: pg };
    sidePatch(pc, pod, [[-1.5, .22, .34], [-.4, .22, .44], [.48, .22, .46]], A);
    b(.03, .22, .40, ink, .505, .39, s * .52);
    topPatch(pc, pod, [[-.75, .03, .13], [-.3, .03, .13]], ink, true);
    // turbo snorkel
    const t = new THREE.Mesh(new THREE.CylinderGeometry(.085, .085, .42, 10), ink); t.rotation.z = Math.PI / 2; t.position.set(-.62, .63, s * .44); body.add(t);
    // mirrors
    strut([.5, .62, s * .32], [.55, .74, s * .5], .015, D, body); b(.08, .08, .19, M, .56, .76, s * .54);
    tailpipes(c, -2.0, .40, [s * .30], .05, .24);
  }
  // red engine cover, falling steeply to the gearbox
  const cov = makeBodyProfile(
    [[-2.05, .40], [-1.6, .54], [-1.15, .72], [-.72, .86], [-.52, .86]],
    [[-2.05, .26], [-.52, .24]],
    [[-2.05, .10], [-1.5, .24], [-.9, .34], [-.52, .36]]);
  shell(cov, A, -2.05, -.52, () => .5, .12, body);
  topPatch(c, cov, [[-1.3, 0, .09], [-.56, 0, .13]], M, true);
  b(.8, .16, .22, D, -2.0, .40, 0);
  // cockpit, windscreen, roll hoop, upright driver
  b(.72, .03, .40, ink, .0, .702, 0);
  for (const s of [-1, 1]) line(c, [[-.5, .76, s * .24], [.05, .75, s * .25], [.42, .69, s * .15]], .03, M);
  strip([[.38, -.2, .2], [.52, -.17, .17]], new THREE.MeshPhongMaterial({ color: 0x223a55, transparent: true, opacity: .6, side: THREE.DoubleSide, depthWrite: false }), body,
    (x, z) => [x - (.52 - x) * .2, x < .45 ? .80 - Math.abs(z) * .25 : .66, z]);
  line(c, [[-.52, .80, .17], [-.5, 1.04, .09], [-.5, 1.04, -.09], [-.52, .80, -.17]], .03, D);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(.165, 16, 12), PH(0xf2c40f, { shininess: 100, flatShading: false })); helmet.position.set(-.2, .86, 0); body.add(helmet);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(.169, 16, 8, -.9 + Math.PI, 1.8, 1.15, .5), visorMat); visor.position.copy(helmet.position); body.add(visor);
  // front wing
  b(.46, .035, 1.92, M, 2.52, .17, 0);
  b(.2, .028, 1.5, M, 2.34, .235, 0).rotation.z = -.28;
  for (const s of [-1, 1]) {
    b(.62, .22, .035, A, 2.46, .245, s * .975); b(.62, .035, .042, M, 2.46, .365, s * .975);
    b(.18, .09, .04, D, 2.5, .22, s * .09);
  }
  // rear wing: wide main plane, flap, tall red endplates with white tops and race number
  b(.46, .045, 1.20, M, -2.28, 1.04, 0).rotation.z = -.12;
  b(.22, .035, 1.20, A, -2.55, 1.13, 0).rotation.z = -.4;
  b(.28, .035, 1.06, D, -2.2, .62, 0);
  b(.14, .62, .07, D, -2.18, .72, 0);
  const seg = { 1: 'bc', 2: 'abged' };
  for (const s of [-1, 1]) {
    b(.78, .56, .035, A, -2.38, .98, s * .62); b(.78, .1, .045, M, -2.38, 1.29, s * .62);
    b(.34, .62, .03, D, -2.2, .5, s * .62);
    // "12" built from seven-segment bars, reading correctly on each side
    [1, 2].forEach((n, i) => {
      const cx = -2.38 + s * (i ? .085 : -.085), cy = 1.02;
      const S = { a: [0, .11, .11, .03], g: [0, 0, .11, .03], d: [0, -.11, .11, .03], b: [.045, .055, .03, .11], c: [.045, -.055, .03, .11], e: [-.045, -.055, .03, .11] };
      for (const k of seg[n]) b(S[k][2], S[k][3], .008, M, cx + s * S[k][0], cy + S[k][1], s * .644);
    });
  }
  fins(c, 5, .8, -2.03, .2, .36, .12);
  c.helmet = helmet; c.visor = visor;
  return finish(c, [-.66, 1.36, 0], (rain, run) => { b(.05, .12, .18, rain, -2.42, .40, 0); });
}

/* ======================================================================
   PORSCHE 911 GT3 RS (992) - raised front fenders, round lamps, fastback,
   hood nostrils, tall swan-neck wing, red wheels.
   livery: m = white, d = carbon, a = red
   ====================================================================== */
function gt3rs(L) {
  const c = chassis(L, { fx: 1.22, fr: .34, fw: .27, rx: -1.68, rr: .362, rw: .36, track: .82, seat: 0x15161a, seatX: -.22,
    wheel: { n: 10, rim: PH(L.a, { shininess: 110, specular: 0xaaaaaa }), cap: BA(0x111111), cal: PH(0xe8c010, { shininess: 70 }) } });
  const { M, D, A, b, body } = c;
  const arches = [[1.22, .34], [-1.68, .362]];
  const bp = makeBodyProfile(
    [[-2.38, .72], [-2.10, .86], [-1.68, .91], [-1.05, .86], [-.35, .80], [.45, .79], [.95, .76], [1.22, .73], [1.65, .62], [1.98, .49], [2.18, .37]],
    [[-2.38, .34], [-2.05, .21], [-1.2, .17], [.8, .17], [1.8, .19], [2.18, .22]],
    [[-2.38, .66], [-2.12, .90], [-1.68, .99], [-1.05, .92], [-.30, .85], [.60, .86], [1.22, .93], [1.70, .87], [1.98, .74], [2.18, .52]],
    arches);
  shell(bp, M, -2.38, 2.18, x => x > .9 ? .70 : x < -1.3 ? .66 : .76, .13, body);
  // the signature raised front fenders
  for (const s of [-1, 1]) {
    const f = makeBodyProfile([[.62, .74], [.9, .80], [1.22, .84], [1.62, .74], [1.94, .61], [2.06, .50]],
      [[.62, .70], [.9, .70], [1.22, .70], [1.62, .54], [1.94, .42], [2.06, .40]],
      [[.62, .05], [.9, .14], [1.22, .185], [1.62, .175], [1.94, .13], [2.06, .06]]);
    const m = f.build(M, .62, 2.06, .12, (x, w) => w * .55); m.position.z = s * .65; body.add(m);
    // oval headlamps laid into the leading face of each fender
    const hx = 1.86, rz = -Math.atan(.42);
    const ring = (r, mat, lift) => { const d = new THREE.Mesh(new THREE.CircleGeometry(r, 20), mat); d.scale.set(1.15, .82, 1); d.rotation.order = 'ZXY'; d.rotation.x = -Math.PI / 2; d.rotation.z = rz; d.position.set(hx, f.topY(hx) + lift, s * .65); body.add(d); };
    ring(.125, ink, .018); ring(.095, PH(0xaeb8c6, { shininess: 150 }), .022);
    for (const [dx, dz] of [[.035, .035], [.035, -.035], [-.035, .035], [-.035, -.035]]) b(.026, .008, .026, lamp, hx + dx, f.topY(hx + dx) + .027, s * .65 + dz).rotation.z = rz;
    // front-fender louvres, top
    for (let i = 0; i < 4; i++) b(.035, .014, .22, ink, .98 + i * .1, f.topY(.98 + i * .1) + .004, s * .65).rotation.z = -.05;
  }
  // hood nostrils and centre crease
  topPatch(c, bp, [[1.28, .07, .30], [1.52, .10, .30], [1.70, .20, .29]], ink, true);
  line(c, [[1.0, bp.topY(1.0) + .01, .46], [1.5, bp.topY(1.5) + .01, .45]], .012, D, true);
  // front fascia: three intakes, splitter, canards
  const gd = (w, d, y, z, x) => b(.05, w, d, ink, x, y, z);
  gd(.11, .62, .29, 0, 2.17); for (const s of [-1, 1]) gd(.10, .17, .29, s * .43, 2.15);
  b(.32, .028, 1.16, D, 2.12, .19, 0);
  for (const s of [-1, 1]) {
    b(.28, .022, .12, D, 1.98, .30, s * .74).rotation.set(0, s * .6, -.15);
    b(.012, .028, .2, lamp, 2.19, .365, s * .34);
  }
  // fastback greenhouse, body-colour roof with twin carbon ribs
  const roof = [[-1.72, .90], [-1.30, 1.03], [-.80, 1.17], [-.30, 1.24], [.20, 1.23], [.55, 1.12], [.98, .80]];
  const wid = [[-1.72, .40], [-1.30, .47], [-.80, .54], [-.30, .56], [.20, .56], [.55, .56], [.98, .55]];
  const base = [[-1.72, .84], [-1.0, .78], [.98, .73]];
  canopy(c, roof, wid, base, M, -.95, .34);
  pillars(c, roof, wid, base, .32, -.45, M);
  for (const s of [-1, 1]) c.cockpitHide.push(...line(c, [[-.9, 1.168, .14 * s], [-.35, 1.255, .15 * s], [.3, 1.235, .15 * s]], .016, D));
  // rear screen louvres
  for (let i = 0; i < 4; i++) { const x = -1.62 + i * .13; b(.05, .018, .52 + i * .03, D, x, evalProfile(roof, x) + .008, 0).rotation.z = .3; }
  // side intakes, mirrors, skirt, red side stripe
  sidePatch(c, bp, [[-1.28, .56, .58], [-1.10, .46, .66], [-.92, .52, .62]], ink);
  sidePatch(c, bp, [[-.95, .31, .37], [.74, .31, .37]], A);
  sidePatch(c, bp, [[-1.18, .19, .26], [.75, .19, .26]], D, .02);
  sidePatch(c, bp, [[.66, .42, .72], [.74, .46, .70]], ink);
  c.mirror(.76, .86);
  // engine deck, ducktail, lamp bar, exhausts, diffuser
  topPatch(c, bp, [[-2.12, 0, .36], [-1.80, 0, .40]], D, true);
  b(.2, .03, 1.34, M, -2.33, .775, 0).rotation.z = .16;
  b(.05, .20, 1.10, ink, -2.37, .44, 0);
  tailpipes(c, -2.36, .30, [-.09, .09], .062, .16);
  fins(c, 6, 1.0, -2.22, .21, .38, .13);
  // swan-neck wing, two elements, big endplates
  b(.44, .035, 1.78, D, -2.14, 1.34, 0).rotation.z = -.08;
  c.flap=b(.18, .025, 1.78, D, -2.42, 1.40, 0); c.flap.rotation.z = -.36;
  for (const s of [-1, 1]) {
    b(.60, .28, .03, D, -2.24, 1.34, s * .905); b(.4, .035, .036, M, -2.24, 1.43, s * .905);
    line(c, [[-1.72, .88, s * .36], [-1.84, 1.20, s * .36], [-1.98, 1.42, s * .36], [-2.14, 1.37, s * .36]], .034, D);
  }
  return finish(c, [-.55, 1.52, 0], (rain, run) => {
    b(.03, .045, 1.20, run, -2.395, .64, 0); b(.032, .016, 1.22, ink, -2.397, .64, 0);
    for (const s of [-1, 1]) b(.032, .05, .3, run, -2.398, .645, s * .52);
    b(.025, .05, .16, rain, -2.40, .46, 0);
  });
}

/* ======================================================================
   LAMBORGHINI AVENTADOR SVJ - hard-edged wedge, Y lamps, hex intakes,
   louvred engine deck, high exhausts, fixed wing on a centre stem.
   livery: m = verde, d = carbon, a = accent
   ====================================================================== */
function svj(L) {
  const c = chassis(L, { fx: 1.18, fr: .34, fw: .28, rx: -1.68, rr: .362, rw: .37, track: .82, seat: 0x16171b, seatX: -.05,
    wheel: { n: 5, dbl: true, rot: .3, rim: PH(0x2b2f37, { shininess: 100, specular: 0x999999 }), cap: BA(0xc9a227), cal: PH(0xd01515, { shininess: 70 }) } });
  const { M, D, A, b, body } = c;
  const arches = [[1.18, .34], [-1.68, .362]];
  const bp = makeBodyProfile(
    [[-2.40, .80], [-1.68, .90], [-1.20, .87], [-.50, .76], [.55, .72], [1.18, .74], [1.70, .54], [2.28, .31]],
    [[-2.40, .40], [-2.00, .20], [-1.2, .17], [.8, .17], [1.8, .19], [2.28, .23]],
    [[-2.40, .86], [-1.68, 1.00], [-1.05, .98], [-.45, .86], [.50, .86], [1.18, .98], [1.70, .84], [2.28, .42]],
    arches);
  shell(bp, M, -2.40, 2.28, x => x > 1.3 ? .72 : .80, .24, body);
  // carbon floor, blade splitter, skirts
  const fl = makeBodyProfile([[-2.3, .27], [-1.2, .24], [.8, .23], [2.2, .23]], [[-2.3, .16], [2.2, .16]],
    [[-2.3, .62], [-1.68, .74], [-.9, .96], [.7, .93], [1.18, .72], [1.9, .78], [2.2, .50]], arches);
  shell(fl, D, -2.3, 2.2, () => .94, .22, body);
  for (const s of [-1, 1]) {
    strut([2.36, .19, 0], [2.08, .19, s * .86], .026, D, body);
    mesh([2.34, .19, 0, 2.06, .19, s * .86, 1.8, .19, 0], D, body);
    b(.34, .13, .028, D, 1.98, .26, s * .84).rotation.y = s * .45;
    strut([2.27, .30, s * .12], [2.02, .24, s * .52], .02, A, body);
  }
  // nose: central Y crease and two angular intakes
  line(c, [[2.28, .32, 0], [1.9, bp.topY(1.9) + .008, 0], [1.3, bp.topY(1.3) + .008, .24]], .012, D, true);
  topPatch(c, bp, [[1.88, .20, .24], [2.10, .12, .30], [2.24, .08, .24]], ink, true);
  // headlamps: dark wedges carrying a Y-shaped light signature
  topPatch(c, bp, [[1.30, .52, .56], [1.52, .40, .64], [1.86, .40, .50]], ink, true);
  for (const s of [-1, 1]) {
    const p = (x, z) => [x, surfY(bp, x, z) + .026, s * z];
    line(c, [p(1.82, .45), p(1.60, .49), p(1.38, .54)], .014, lamp);
    line(c, [p(1.60, .49), p(1.50, .60)], .014, lamp);
  }
  // hexagonal side intake and rear shoulder scoop
  sidePatch(c, bp, [[-1.28, .56, .60], [-1.06, .38, .74], [-.62, .34, .68], [-.34, .40, .52]], ink);
  sidePatch(c, bp, [[-.34, .24, .34], [.55, .24, .28]], ink);
  sidePatch(c, bp, [[.66, .40, .64], [.76, .46, .60]], ink);
  for (const s of [-1, 1]) line(c, [[-.34, .55, surfZ(bp, -.34, .55) + .012], [-.7, .72, surfZ(bp, -.7, .72) + .014], [-1.18, .80, surfZ(bp, -1.18, .80) + .014]], .02, D, true);
  // low arrow-head cabin
  const roof = [[-1.30, .90], [-.78, 1.04], [-.30, 1.12], [.08, 1.12], [.45, 1.01], [1.14, .70]];
  const wid = [[-1.30, .40], [-.78, .46], [-.30, .48], [.08, .50], [.45, .52], [1.14, .56]];
  const base = [[-1.30, .80], [-.4, .70], [1.14, .67]];
  canopy(c, roof, wid, base, M, -.58, .24);
  pillars(c, roof, wid, base, .22, -.5, D);
  // engine deck: black hex panel with louvres, framed by body-colour buttresses
  for (let i = 0; i < 6; i++) { const x = -1.95 + i * .17; b(.1, .026, .50 - Math.abs(i - 2) * .02, D, x, Math.max(bp.topY(x), evalProfile(roof, Math.max(x, -1.3)) * (x > -1.3 ? 1 : 0)) + .016, 0).rotation.z = .12; }
  topPatch(c, bp, [[-2.30, 0, .26], [-1.35, 0, .32]], ink, true);
  for (const s of [-1, 1]) line(c, [[-.55, 1.07, s * .31], [-1.25, .93, s * .44], [-1.95, bp.topY(-1.95) + .02, s * .52]], .035, M);
  c.mirror(.74, .80);
  // rear: black mesh panel, twin high exhausts, huge diffuser
  b(.05, .34, 1.50, ink, -2.40, .60, 0);
  tailpipes(c, -2.41, .54, [-.15, .15], .105, .16);
  fins(c, 7, 1.3, -2.22, .25, .52, .2);
  // fixed wing with central stem + end blades
  b(.40, .035, 1.66, D, -2.20, 1.14, 0).rotation.z = -.1;
  b(.46, .30, .06, D, -2.08, .98, 0).rotation.z = .5;
  for (const s of [-1, 1]) {
    strut([-2.05, .86, s * .62], [-2.22, 1.13, s * .62], .03, D, body);
    b(.52, .17, .03, M, -2.22, 1.13, s * .845).rotation.z = -.14;
  }
  return finish(c, [-.50, 1.40, 0], (rain, run) => {
    for (const s of [-1, 1]) line(c, [[-2.432, .78, s * .72], [-2.432, .70, s * .55], [-2.432, .74, s * .36]], .018, run);
    for (const s of [-1, 1]) line(c, [[-2.432, .70, s * .55], [-2.432, .62, s * .68]], .018, run);
    b(.025, .05, .18, rain, -2.435, .38, 0);
  });
}

/* ======================================================================
   ASTON MARTIN VALKYRIE - narrow fuselage, separate wheel fenders, open
   venturi channels, teardrop canopy, spine fin.
   livery: m = deep navy, d = carbon, a = lime
   ====================================================================== */
function valkyrie(L) {
  const c = chassis(L, { fx: 1.20, fr: .34, fw: .27, rx: -1.68, rr: .362, rw: .36, track: .82, seat: 0x121316, seatX: -.12,
    wheel: { n: 10, rim: PH(0x1d2027, { shininess: 90, specular: 0x888888 }), cap: BA(0xc5ff2e), cal: PH(0xc5ff2e, { shininess: 60 }) } });
  const { M, D, A, b, body } = c;
  // fuselage: pointed nose, tight waist, tapering boat tail
  const bp = makeBodyProfile(
    [[-2.35, .58], [-1.80, .74], [-1.10, .80], [-.40, .74], [.55, .68], [1.20, .58], [1.80, .46], [2.32, .31]],
    [[-2.35, .46], [-1.60, .34], [-.90, .22], [.90, .22], [1.60, .30], [2.32, .26]],
    [[-2.35, .10], [-1.70, .34], [-.90, .58], [-.20, .62], [.60, .54], [1.20, .40], [1.80, .27], [2.32, .08]]);
  shell(bp, M, -2.35, 2.32, () => .66, .15, body);
  // wheel fenders: four separate arched blades, outboard of open channels
  for (const [ax, r, x0, x1, top] of [[1.20, .34, .42, 1.98, .79], [-1.68, .362, -2.34, -.72, .88]]) for (const s of [-1, 1]) {
    const mid = (x0 + x1) / 2;
    const f = makeBodyProfile(
      [[x0, .46], [x0 + .28, top - .09], [ax, top], [x1 - .3, top - .1], [x1, .40]],
      [[x0, .25], [x1, .27]],
      [[x0, .07], [x0 + .3, .17], [mid, .20], [x1 - .3, .18], [x1, .08]],
      [[ax, r]]);
    const fg = new THREE.Group(); fg.position.z = s * .78; body.add(fg);
    shell(f, M, x0, x1, () => .66, .12, fg);
  }
  // flat carbon floor and tunnel ramps visible through the channels
  const fl = makeBodyProfile([[-2.2, .21], [2.0, .21]], [[-2.2, .15], [2.0, .15]], [[-2.2, .52], [-1.2, .62], [-.8, .94], [.5, .94], [1.0, .6], [2.0, .55]]);
  body.add(fl.build(D, -2.2, 2.0, .2, (x, w) => w * .98));
  for (const s of [-1, 1]) {
    // sculpted sill pod and bridging arms
    const sp = makeBodyProfile([[-.78, .50], [-.2, .42], [.42, .34]], [[-.78, .17], [.42, .17]], [[-.78, .12], [-.2, .16], [.42, .07]]);
    const m = sp.build(M, -.78, .42, .15, (x, w) => w * .7); m.position.z = s * .76; body.add(m);
    strut([1.50, .62, s * .30], [1.46, .66, s * .70], .035, M, body);
    strut([.62, .55, s * .46], [.68, .62, s * .72], .03, D, body);
    strut([-1.20, .68, s * .42], [-1.32, .74, s * .72], .04, M, body);
    b(1.1, .03, .26, D, 1.0, .205, s * .52);
    // slim vertical lamps on the front fenders
    line(c, [[1.97, .43, s * .80], [1.84, .56, s * .80], [1.68, .66, s * .78]], .022, lamp);
    line(c, [[1.94, .40, s * .74], [1.78, .56, s * .74]], .01, lamp);
    // lime fender and sill pinstripes
    line(c, [[.55, .60, s * .915], [.9, .72, s * .955]], .012, A);
    line(c, [[-.75, .18, s * .955], [.45, .18, s * .955]], .016, A);
    // front splitter endplates
    b(.4, .17, .028, D, 2.16, .27, s * .86);
  }
  b(.46, .028, 1.74, D, 2.18, .19, 0);
  b(.2, .03, 1.5, D, 2.1, .25, 0).rotation.z = -.2;
  for (const s of [-1, 1]) strut([2.2, .20, s * .12], [2.2, .30, s * .1], .018, D, body);
  b(.05, .016, .1, A, 2.2, bp.topY(2.2) + .012, 0).rotation.z = -.25;
  // canopy: tall teardrop, glass nearly to the nose of the cabin
  const roof = [[-1.15, .84], [-.70, 1.03], [-.25, 1.11], [.15, 1.10], [.60, .95], [1.18, .62]];
  const wid = [[-1.15, .20], [-.70, .36], [-.25, .44], [.15, .45], [.60, .40], [1.18, .24]];
  const base = [[-1.15, .76], [-.3, .68], [.6, .62], [1.18, .55]];
  canopy(c, roof, wid, base, M, -.62, -.05);
  pillars(c, roof, wid, base, -.05, -.55, M);
  c.cockpitHide.push(...line(c, [[-.05, 1.12, 0], [.62, .965, 0]], .014, D));
  // roof snorkel and spine fin
  b(.34, .075, .17, ink, -.32, 1.14, 0);
  strip([[-2.28, .60, .74], [-1.7, .74, 1.02], [-1.05, .80, 1.14], [-.45, 1.06, 1.17]], M, body, (x, y) => [x, y, 0]);
  line(c, [[-2.28, .75, 0], [-1.7, 1.025, 0], [-1.05, 1.145, 0], [-.45, 1.175, 0]], .014, A);
  for (const s of [-1, 1]) {
    b(.3, .013, .09, ink, -1.35, bp.topY(-1.35) + .008, s * .17);
    // mirror stalks reach out from the cabin
    strut([.62, .72, s * .36], [.72, .84, s * .92], .014, D, body); b(.1, .05, .14, M, .73, .85, s * .96);
  }
  // rear: slim wing between fender tips, high centre exhaust, giant diffuser tunnels
  b(.28, .03, 1.46, D, -2.28, .86, 0).rotation.z = -.12;
  b(.1, .016, 1.46, A, -2.43, .885, 0).rotation.z = -.2;
  tailpipes(c, -2.32, .62, [0], .085, .2);
  for (const s of [-1, 1]) {
    b(.62, .035, .40, D, -2.10, .31, s * .34).rotation.z = -.32;
    b(.62, .26, .03, D, -2.08, .28, s * .56);
    b(.62, .22, .03, D, -2.08, .27, s * .13);
  }
  return finish(c, [-.55, 1.42, 0], (rain, run) => {
    for (const s of [-1, 1]) line(c, [[-2.36, .50, s * .70], [-2.36, .50, s * .86]], .018, run);
    b(.025, .05, .14, rain, -2.37, .47, 0);
  });
}

/* ======================================================================
   McLAREN 720S - smooth teardrop, dark "eye socket" lamps, glass canopy,
   channelled door intake, twin high exhausts.
   livery: m = orange, d = carbon/black roof, a = silver
   ====================================================================== */
function m720s(L) {
  const c = chassis(L, { fx: 1.17, fr: .34, fw: .27, rx: -1.68, rr: .36, rw: .36, track: .82, seat: 0x231a14, seatX: -.14,
    wheel: { n: 5, dbl: true, rim: PH(0xc4c9d2, { shininess: 130, specular: 0xffffff }), cap: BA(0x151515), cal: PH(L.m, { shininess: 80 }) } });
  const { M, D, A, b, body } = c;
  const arches = [[1.17, .34], [-1.68, .36]];
  const bp = makeBodyProfile(
    [[-2.40, .74], [-2.05, .84], [-1.68, .88], [-1.10, .84], [-.40, .76], [.50, .72], [1.17, .74], [1.60, .62], [1.98, .46], [2.22, .30]],
    [[-2.40, .42], [-2.00, .21], [-1.2, .17], [.8, .17], [1.7, .19], [2.22, .23]],
    [[-2.40, .64], [-2.10, .88], [-1.68, .98], [-1.05, .95], [-.30, .85], [.50, .86], [1.17, .96], [1.70, .84], [1.98, .66], [2.22, .30]],
    arches);
  shell(bp, M, -2.40, 2.22, x => x > 1.3 ? .66 : x < -1.3 ? .70 : .76, .12, body);
  const fl = makeBodyProfile([[-2.3, .26], [-1.2, .23], [.8, .22], [2.12, .23]], [[-2.3, .16], [2.12, .16]],
    [[-2.3, .58], [-1.68, .72], [-.9, .92], [.7, .90], [1.17, .70], [1.8, .74], [2.12, .42]], arches);
  shell(fl, D, -2.3, 2.12, () => .92, .2, body);
  b(.26, .026, 1.02, D, 2.12, .19, 0);
  // eye sockets: dark teardrops swallowing lamp + intake, thin lamp brow
  topPatch(c, bp, [[1.50, .57, .59], [1.68, .46, .66], [1.90, .36, .58], [2.06, .34, .46], [2.14, .35, .37]], ink, true);
  for (const s of [-1, 1]) {
    const p = (x, z) => [x, surfY(bp, x, z) + .027, s * z];
    line(c, [p(1.56, .585), p(1.70, .63), p(1.88, .555), p(2.02, .46)], .015, lamp);
    disc(c, .03, lamp, 1.80, surfY(bp, 1.8, .50) + .03, s * .50, 0).rotation.set(-Math.PI / 2, -.3, 0);
  }
  // nose seam and central intake
  b(.05, .08, .46, ink, 2.20, .26, 0);
  topPatch(c, bp, [[1.30, .26, .29], [1.95, .17, .20]], ink, true, .008);
  // door channel: the flowing black blade feeding the rear intake
  sidePatch(c, bp, [[-1.36, .62, .66], [-1.05, .46, .70], [-.55, .37, .52], [.05, .32, .39], [.62, .30, .32]], ink);
  for (const s of [-1, 1]) {
    const q = (x, y) => [x, y, s * (surfZ(bp, x, y) + .018)];
    line(c, [q(.74, .52), q(.30, .46), q(-.30, .56), q(-.90, .73), q(-1.36, .70)], .014, M);
  }
  sidePatch(c, bp, [[.66, .40, .68], [.76, .46, .64]], ink);
  // glass canopy with black roof
  const roof = [[-1.62, .88], [-1.10, 1.01], [-.55, 1.14], [-.05, 1.17], [.38, 1.07], [1.10, .70]];
  const wid = [[-1.62, .30], [-1.10, .42], [-.55, .50], [-.05, .52], [.38, .52], [1.10, .52]];
  const base = [[-1.62, .83], [-.6, .72], [1.10, .67]];
  canopy(c, roof, wid, base, D, -.72, .20);
  pillars(c, roof, wid, base, .18, -.62, D);
  for (const s of [-1, 1]) c.cockpitHide.push(...line(c, [[1.08, .72, s * .50], [.38, 1.068, s * .39], [-.05, 1.168, s * .39], [-.55, 1.138, s * .38], [-1.58, .90, s * .23]], .016, A));
  c.mirror(.76, .84);
  // engine window and deck vents
  topPatch(c, bp, [[-2.0, 0, .20], [-1.62, 0, .30]], ink, true);
  topPatch(c, bp, [[-2.12, .40, .44], [-1.45, .40, .58]], ink, true);
  // rear: active spoiler, open mesh, slim lamp blades, twin exhausts, diffuser
  c.flap=b(.26, .028, 1.34, D, -2.36, .79, 0); c.flap.rotation.z = .12;
  b(.05, .22, 1.04, ink, -2.40, .54, 0);
  tailpipes(c, -2.39, .55, [-.2, .2], .078, .16);
  fins(c, 6, 1.04, -2.20, .24, .48, .17);
  return finish(c, [-.52, 1.46, 0], (rain, run) => {
    for (const s of [-1, 1]) line(c, [[-2.432, .66, s * .66], [-2.432, .69, s * .46], [-2.432, .68, s * .30]], .017, run);
    b(.025, .05, .15, rain, -2.435, .36, 0);
  });
}

/* ---------- draw-call reducer: bake static meshes into one per material ---------- */
// Project running lights, vents and trim onto the curved shell before batching.
// A thin, triangulated strip follows each shoulder instead of floating above it.
function coachwork(c,id){
  if(!['laferrari','chiron','jesko','valkyrie','gt3rs','svj','m720s'].includes(id))return;
  const carbon=PH(0x080b10,{shininess:24}),led=BA(0xe6f6ff);
  const skins=[];
  c.body.updateMatrixWorld(true);
  c.body.traverse(o=>{if(o.isMesh&&!o.material.transparent)skins.push(o)});
  const ray=new THREE.Raycaster();
  function strip(side,axis,stations,mat,lift=.009){
    const points=[],indices=[];
    for(let k=0;k<stations.length;k++){
      const [a,b,width]=stations[k];
      const count=stations.some(q=>q[2]>.045)?7:2;
      for(let j=0;j<count;j++){
        const v=2*j/(count-1)-1,z=side*(b+v*width);
        const dir=axis==='top'?[0,-1,0]:axis==='front'?[-1,0,0]:[0,0,-side];
        const from=axis==='top'?[a,3,z]:axis==='front'?[4,a,z]:[a,b+v*width,side*2];
        ray.set(new V3(...from),new V3(...dir));
        const hit=ray.intersectObjects(skins,false)[0];
        if(!hit)return;
        points.push(...hit.point.addScaledVector(ray.ray.direction,-lift).toArray());
      }
      if(k)for(let j=0;j<count-1;j++){
        const n=count*k+j;
        indices.push(n-count,n,n-count+1,n,n+1,n-count+1);
      }
    }
    const geo=new THREE.BufferGeometry();geo.setIndex(indices);
    geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));geo.computeVertexNormals();
    c.body.add(new THREE.Mesh(geo,mat));
  }
  const seq=(n,fn)=>Array.from({length:n+1},(_,k)=>fn(k/n));
  for(const side of [-1,1]){
    if(id==='chiron'){
      const arc=seq(32,t=>[.33-1.07*Math.sin(t*Math.PI),.564+.31*Math.cos(t*Math.PI),.013]);
      line(c,arc.map(([x,y])=>[x,y,side*(.963-.195*Math.max(0,y-.70))]),.015,metal);
      strip(side,'top',seq(9,t=>[1.762+.129*t,.553,.181]),carbon);
      for(let k=0;k<4;k++)strip(side,'top',[[1.781,.421+k*.087,.032],[1.87,.421+k*.087,.031]],led,.016);
      strip(side,'front',[[.24,.39,.14],[.32,.41,.15],[.38,.42,.11]],carbon,.014);
    }
    if(['laferrari','jesko','valkyrie'].includes(id)){
      const ferrari=id==='laferrari',valk=id==='valkyrie';
      const lamp=t=>[1.91-t*(ferrari?.69:.54),valk?.776:ferrari?.562+.195*t:.419+.245*t,.012+.079*Math.sin(Math.PI*t)];
      strip(side,'top',seq(14,lamp),carbon);
      strip(side,'top',seq(13,t=>{const [x,z,w]=lamp(.08+t*.82);return [x,z-w*.58,.009]}),led,.018);
      for(let i=0;i<(ferrari?6:2);i++){
        const [x,z]=lamp(.24+.09*i);
        strip(side,'top',[[x,z+.018,.016],[x-.026,z+.024,.016]],led,.019);
      }
      if(!valk){
        if(ferrari){
          strip(side,'front',seq(7,t=>[.229+.144*t,.316+.032*t,.235-.041*t]),carbon,.014);
          strip(side,'front',[[.188,.295,.28],[.211,.295,.28]],carbon,.026);
        }else strip(side,'front',[[.232,.23,.145],[.27,.26,.155],[.32,.28,.131]],carbon,.021);
        strip(side,'side',seq(16,t=>[-1.119+.83*t,.51-.19*t,.014+.142*Math.sin(Math.PI*Math.sqrt(t))]),carbon,.022);
      }
    }
    if(['m720s','svj','gt3rs'].includes(id)){
      strip(side,'front',[[.231,.304,.201],[.291,.372,.239],[.338,.423,.131]],carbon,.021);
    }
  }
}
function mergeCar(car,id) {
  coachwork(car,id);
  const skip = new Set([car.flap,car.helmet, car.visor, ...(car.cockpitHide || [])]);
  const bake = root => {
    root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), sets = new Map(), old = [];
    root.traverse(o => {
      if (!o.isMesh || skip.has(o)) return;
      const key = o.material.uuid + (o.castShadow ? 'c' : '');
      if (!sets.has(key)) sets.set(key, { mat: o.material, cast: o.castShadow, pos: [], nor: [], uv: [] });
      const s = sets.get(key), gg = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      gg.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      const p = gg.attributes.position.array, n = gg.attributes.normal.array;
      for (let i = 0; i < p.length; i++) { s.pos.push(p[i]); s.nor.push(n[i]); }
      if (s.mat.map) s.uv.push(...gg.attributes.uv.array);
      gg.dispose(); old.push(o);
    });
    for (const o of old) { o.parent.remove(o); o.geometry.dispose(); }
    for (const s of sets.values()) {
      const gg = new THREE.BufferGeometry();
      gg.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3));
      gg.setAttribute('normal', new THREE.Float32BufferAttribute(s.nor, 3));
      if (s.uv.length) gg.setAttribute("uv",new THREE.Float32BufferAttribute(s.uv,2));
      const m = new THREE.Mesh(gg, s.mat); m.castShadow = s.cast; m.receiveShadow = true; root.add(m);
    }
  };
  bake(car.body); car.wheels.forEach(bake);
  return car;
}

// Cross sections run from gearbox to nose. Dimensions are in metres.
// The livery is drawn once per model, with separate bands for pods, fin and wing.
function formulaGraphics(id, palette) {
  const bull=id==='rb20', classic=id==='w11';
  const canvas=document.createElement('canvas');
  canvas.width=1024; canvas.height=512;
  const ctx=canvas.getContext('2d');
  function title(text,x,y,size,width,color='#fff'){
    ctx.fillStyle=color;
    ctx.font='italic bold '+size+'px Arial';
    ctx.textAlign='center';
    ctx.fillText(text,x,y,width);
  }
  ctx.fillStyle=palette.a;
  ctx.beginPath();
  ctx.moveTo(0,classic?40:8);
  ctx.bezierCurveTo(280,classic?185:35,620,classic?190:80,1024,classic?56:126);
  ctx.lineTo(1024,classic?68:135);
  ctx.bezierCurveTo(620,classic?204:88,280,classic?204:52,0,classic?62:28);
  ctx.fill();
  title(bull?'ORACLE':'PETRONAS',460,classic?111:137,98,610,bull?'#fff':palette.d);
  if(bull){
    ctx.fillStyle='#ffb500';ctx.beginPath();ctx.arc(444,278,83,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#ee1539';
    ctx.fill(new Path2D('M75 325 L120 304 105 278 166 282 Q216 212 325 239 L414 229 Q480 190 578 226 L675 272 723 250 690 288 737 319 678 333 631 317 576 324 528 353 421 359 486 323 466 298 339 314 248 300 203 337 128 351 180 315 196 290 165 295 128 291 140 314 Z'));
    title('Red Bull',839,249,64,289,'#ff2647');
  }else{
    for(let j=0;j<5;j++)for(let i=0;i<14;i++){
      const x=355+49*i+(j%2)*23,y=198+35*j;
      ctx.fillStyle=(classic?'rgba(241,228,197,':'rgba(21,28,38,')+(.39+i*.038)+')';
      ctx.beginPath();
      for(let k=0;k<6;k++){
        const a=k*Math.PI/3,r=k%2?5:16;
        ctx.lineTo(x+r*Math.sin(a),y-r*Math.cos(a));
      }
      ctx.fill();
    }
    title(classic?'44':'12',205,311,112,210,palette.d);
  }
  title(bull?'BYBIT':'PETRONAS',495,489,111,736,bull?'#fff':classic?palette.m:palette.a);
  title(classic?'44':bull?'1':'12',947,485,103,122,bull?'#fa2844':palette.d);
  const map=new THREE.CanvasTexture(canvas);
  map.anisotropy=4;
  return PH(0xffffff,{map,alphaTest:.16,shininess:30,polygonOffset:true,polygonOffsetFactor:-.25});
}

function formula(id,L){
  const classic=id==='w11', bull=id==='rb20', silver=id==='w16';
  const g=new THREE.Group(),body=new THREE.Group();
  g.add(body);
  const M=paint(L.m), D=PH(L.d,{shininess:18}), A=PH(L.a,{shininess:85});
  M.roughness=bull?.78:classic?.21:.31;
  M.clearcoat=bull?.08:1;
  M.metalness=silver?.77:.32;
  const trim=PH(bull?0xe31c39:classic?L.a:L.m);
  const rimStripe=bull?trim:metal.clone();
  if(!bull)rimStripe.color.set(L.a);
  const rearWing=classic?A.clone():D;
  if(classic)rearWing.color.set(L.d);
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
    surface(stations.map(([x,y,h,w])=>[
      [x,y,-w*.72],[x,y,w*.72],[x,y+h*.34,w],[x,y+h*.83,w*.94],
      [x,y+h,w*.63],[x,y+h,-w*.63],[x,y+h*.83,-w*.94],[x,y+h*.34,-w]
    ]),mat,true);
  }
  const r=classic?.335:.36;
  for(const front of [true,false])for(const s of [-1,1]){
    const x=front?1.8:-1.8,w=front?.30:.39,z=s*(1-w/2);
    const pivot=new THREE.Group(),spin=new THREE.Group();
    pivot.position.set(x,r,z);pivot.add(spin);g.add(pivot);
    spin.userData={r,rear:!front};c.wheels.push(spin);
    if(front)c.pivots.push(pivot);
    const rim=classic?.163:.226;
    const profile=[[0,-.5],[.91,-.5],[.98,-.45],[1,-.36],[1,.36],[.98,.45],[.92,.5],[0,.5]];
    const tire=new THREE.Mesh(new THREE.LatheGeometry(profile.map(([a,b])=>new THREE.Vector2(r*a,w*b)),32),tyreMat);
    tire.rotation.x=s*Math.PI/2;tire.castShadow=true;spin.add(tire);
    const face=s*(w/2+.004);
    const hub=new THREE.Mesh(new THREE.CircleGeometry(rim,28),D);
    hub.position.z=face;spin.add(hub);
    for(const [rad,tube,mat] of [[r*.85,.007,classic?A:rimStripe],[rim,.009,classic?rimStripe:D],[.04,.012,A]]){
      const ring=new THREE.Mesh(new THREE.TorusGeometry(rad,tube,4,28),mat);
      ring.position.z=face+s*.003;spin.add(ring);
    }
    if(classic)for(let i=0;i<5;i++)box(.286,.012,.012,D,0,0,face+s*.005,spin).rotation.z=i*Math.PI/5;
    for(const dx of [-.32,.27])for(const h of [.23,.46])
      strut([x+dx,h+.035,s*.18],[x,h,s*.72],.016,D,body);
    strut([x-.22,.54,s*.18],[x,.21,s*.7],.019,D,body);
  }
  hull([[-2.26,.12,.17,.53],[-1.36,.064,.058,.56],[-1.21,.06,.046,.87],[.54,.06,.055,.88],[.98,.09,.03,.28]],D);
  const nose=classic?[[1.3,.29,.253,.157],[2.29,.223,.112,.104],[2.55,.19,.093,.094],[2.62,.2,.06,.012]]:
    bull?[[1.35,.236,.258,.19],[2.17,.16,.147,.155],[2.59,.114,.084,.118],[2.63,.118,.062,.09]]:
    [[1.34,.28,.23,.172],[2.16,.188,.132,.119],[2.67,.103,.065,.064],[2.71,.11,.052,.028]];
  hull([[-1.98,.17,.26,.14],[-.64,.124,.5,.32],[.42,.152,.49,.305],[.91,.237,.36,.246],...nose],silver?D:M);
  if(bull)hull([[2.13,.165,.159,.155],[2.59,.113,.09,.122],[2.635,.115,.067,.091],[2.64,.14,.01,.004]],A);
  if(silver)hull([[.22,.585,.064,.25],[.91,.534,.07,.21],...nose.map(([x,y,h,w])=>[x,y+h*.75,h*.29,w*.83])],M);
  surface([1,-1].map(s=>[[.92,.607,s*.088],[1.28,classic?.555:bull?.508:.533,s*.088]]),labels,false,[375,505],i=>(883+i*134)/1024);
  block(.76,.035,.42,D,-.04,.64,0);
  const cover=classic?[[-2.18,.39,.32,.035],[-1.58,.36,.5,.17],[-1,.39,.57,.235],[-.485,.42,.59,.178]]:
    bull?[[-2.21,.34,.25,.045],[-1.65,.32,.39,.16],[-1.24,.33,.5,.238],[-.54,.39,.63,.184]]:
    [[-2.17,.35,.24,.035],[-1.63,.32,.48,.115],[-1.09,.36,.59,.20],[-.46,.42,.58,.163]];
  hull(cover,silver?trim:M);
  const [airX,,,airW]=cover[3];
  const scoop=(x,y,z,mat,rx,ry,rz)=>{
    const m=new THREE.Mesh(new THREE.SphereGeometry(1,16,10),mat);
    m.scale.set(rx,ry,rz);m.position.set(x,y,z);body.add(m);return m;
  };
  scoop(airX,.927,0,bull?A:classic?trim:M,.215,.124,airW);
  scoop(airX+.127,.92,0,ink,.103,.098,airW*.81);
  block(.034,.102,.034,D,airX,1.082,0);
  block(.084,.038,.23,bull?A:D,airX,1.134,0);
  c.helmet=scoop(-.075,.729,0,bull?trim:metal,.143,.15,.133);
  c.visor=scoop(.008,.747,0,visorMat,.079,.052,.13);
  strut([.36,.635,0],[.286,.843,0],.023,D,body);
  line(c,[[-.41,.658,.246],[-.32,.803,.26],[-.14,.86,.258],[.112,.861,.222],[.245,.852,.14],[.286,.843,0]],.029,D,true);
  // x, upper edge, outside radius, lower edge, undercut
  const pods=classic?[[-1.53,.33,.32,.18,.03],[-1,.48,.58,.16,.09],[-.54,.604,.761,.17,.09],[.06,.612,.787,.21,.085],[.344,.55,.722,.277,.068]]:
    bull?[[-1.49,.25,.33,.146,.04],[-1,.39,.542,.132,.15],[-.55,.586,.785,.184,.26],[-.12,.664,.845,.24,.305],[.32,.652,.816,.342,.32]]:
    [[-1.61,.233,.279,.152,.02],[-1.1,.385,.56,.144,.126],[-.51,.516,.735,.185,.18],[.02,.589,.789,.204,.142],[.43,.612,.777,.272,.168]];
  const wingY=t=>classic?.879:bull?.784+.159*t**4:.87+.066*t*t;
  for(const s of [-1,1]){
    const flank=pods.map(([x,y,w,b,u])=>[
      [x,b,.162*s],[x,b,(w-u)*s],[x,y-(y-b)*.62,(w-.018)*s],
      [x,y-.041,w*s],[x,y,(w-.087)*s],[x,y-.035,.175*s]
    ]);
    surface(flank,silver?trim:M,true);
    const decal=(rows,band)=>{
      if(s<0)rows.reverse();
      const start=rows[0][0][0],length=rows.at(-1)[0][0]-start;
      surface(rows,labels,false,band,i=>(rows[i][0][0]-start)/length);
    };
    decal(flank.map(row=>[row[3],row[2]].map(([x,y,z])=>[x,y,z+s*.005])),[0,179]);
    decal(cover.map(([x,y,h,w])=>[
      [x,y+h+.004,s*w*.63],[x,y+h*.83,s*(w*.94+.006)],[x,y+h*.45,s*(w+.006)]
    ]),[182,240,366]);
    const [x,y,w,b,u]=pods[4];
    block(.024,y-b,w-u-.18,ink,x,(b+y)/2,s*(w-u+.18)/2);
    block(.25,.035,w-.15,bull?M:A,x-.04,y-.021,s*(w+.15)/2);
    if(classic){
      for(let i=0;i<4;i++)block(.138,.25-i*.032,.018,D,.43+i*.13,.235,s*(.795-i*.065)).rotation.y=-s*.25;
      line(c,[[.45,.141,s*.81],[.47,.575,s*.82],[.28,.628,s*.701]],.024,M);
    }else if(bull){
      line(c,[[-1.53,.479,s*.195],[-1,.576,s*.296],[-.63,.64,s*.348],[-.35,.669,s*.33]],.039,M);
    }else{
      line(c,[[-1.46,.315,s*.42],[-.51,.524,s*.67],[.416,.615,s*.687]],.014,A);
    }
    strut([.344,.57,s*.24],[.37,.693,s*.616],.014,D,body);
    block(.112,.059,.187,bull?M:A,.37,.702,s*.637);
    // Independent wing sweep, camber and flap count for the three packages.
    for(let j=0;j<(classic?5:4);j++){
      const rows=[0,.21,.42,.66,.84,.986].map(t=>{
        const sweep=classic?.062*t:bull?.177*t*t:.224*t;
        const x=2.772-sweep-j*(classic?.092:.12);
        const h=.088+.042*t+j*(classic?.038:.047)*(.66+.54*Math.sin(3*t));
        return [[x,h,s*t],[x-(j?.11:.17),h+.035+j*.006,s*t]];
      });
      surface(rows,j===3&&bull?trim:D);
    }
    block(.5,.206,.023,D,classic?2.48:2.34,.205,s*.988).rotation.z=-.16;
    block(.473,.019,.047,classic?trim:bull?trim:A,classic?2.47:2.33,.309,s*.988).rotation.z=-.16;
    if(classic)block(.112,.132,.021,D,2.47,.167,s*.081);
    line(c,[[.45,.621,s*.19],[1.31,.532,s*.118],[2.12,classic?.362:.321,s*.082]],.012,bull?trim:A);
    const span=classic?.554:bull?.612:.583;
    const wing=[0,.36,.69,.87,1].map(t=>{
      const z=t*span*s,y=wingY(t),x=-2.48+(classic?0:.078*t*t);
      return [[x+.294,y+.043,z],[x+.08,y,z],[x-.057,y+.053,z],[x-.209,y+.174,z]];
    });
    surface(wing,rearWing);
    if(!classic)line(c,wing.map(row=>row[0]),.018,D);
    line(c,wing.map(row=>row[3]),.013,bull?trim:A);
    if(classic)block(.582,.525,.031,D,-2.424,.824,s*span);
    else surface(wing.at(-1).map(([x,y,z])=>[[x,y,z],[x+.089,.662,z*.95],[x+.206,.39,z*.88]]),D);
    strut([-2,.335,s*.124],[-2.344,.884,s*.124],.024,D,body);
    block(.37,.03,.019,A,-2.19,.41,s*.51);
  }
  const stations=[-1,-.87,-.69,-.36,0,.36,.69,.87,1];
  // Opposite wing faces need independent reading directions.
  for(const face of [-1,1])surface(stations.map(t=>{
    const z=t*(classic?.554:bull?.612:.583),x=-2.48+(classic?0:.078*t*t);
    return [[x-.209+face*.009,wingY(t)+.174-face*.006,z],
            [x-.057+face*.009,wingY(t)+.053-face*.006,z]];
  }),labels,false,[371,512],i=>(1-face*stations[i])*.426);
  block(.31,.036,1.016,D,-2.24,.499,0).rotation.z=-.32;
  fins(c,7,.89,-2.21,.155,.44,.147);
  return finish(c,[airX,1.16,0],rain=>block(.065,.143,.079,rain,-2.33,.315,0));
}

const NEWCARS = [
  { id:'w11', name:'Mercedes-AMG F1 W11 EQ Performance (2020)', short:'W11', build:L=>formula('w11',L), ui:'#C5A052', liv:{m:'#004225',d:'#F1E4C5',a:'#C5A052'} },
  { id:'rb20', name:'Red Bull Racing RB20 (2024)', short:'RB20', build:L=>formula('rb20',L), ui:'#ffb400', liv:{m:'#151e36',d:'#0a0c12',a:'#ffb400'} },
  { id:'w16', name:'Mercedes-AMG F1 W16 (2025)', short:'W16', build:L=>formula('w16',L), ui:'#00E5FF', liv:{m:'#DCE6EF',d:'#151C26',a:'#00E5FF'} },
  { id: 'mp44',     name: 'McLaren MP4/4',  build: mp44,     ui: '#ee2a1b', liv: { m: '#f1f1ec', d: '#15161a', a: '#ee2a1b' } },
  { id: 'gt3rs',    name: '911 GT3 RS',     build: gt3rs,    ui: '#d9dde5', liv: { m: '#e6e8ea', d: '#17181c', a: '#d5121e' } },
  { id: 'svj',      name: 'Aventador SVJ',  build: svj,      ui: '#52c41a', liv: { m: '#3fae0f', d: '#15171a', a: '#8dff3a' } },
  { id: 'valkyrie', name: 'Valkyrie',       build: valkyrie, ui: '#4f7dff', liv: { m: '#1b2f6b', d: '#14161c', a: '#c5ff2e' } },
  { id: 'm720s',    name: 'McLaren 720S',   build: m720s,    ui: '#ff8000', liv: { m: '#f26100', d: '#15161a', a: '#cdd3dc' } }
];

/* ---------- registry used by the game's car selector ---------- */
const DEFS = [
  { id:'499p', name:'Ferrari 499P #50', build:ferrari499, ui:'#ffca13', liv:{m:'#bd0009',d:'#111218',a:'#ffae02'} },
  { id: 'laferrari', name: 'LaFerrari', build: laferrari, ui: '#e10600', liv: { m: '#d40000', d: '#101010', a: '#f2c200' } },
  { id: 'chiron',    name: 'Chiron',    build: chiron,    ui: '#2f7bff', liv: { m: '#1f5fd0', d: '#22366b', a: '#d8dde6' } },
  { id: 'jesko',     name: 'Jesko',     build: jesko,     ui: '#9dff1a', liv: { m: '#eef1f4', d: '#15181d', a: '#9dff1a' } }
];
return { DEFS: [...DEFS, ...NEWCARS], mergeCar };
})();

const LINEUP=['mp44','laferrari','chiron','jesko','gt3rs','svj','valkyrie','m720s','w11','rb20','w16','499p'];
function tagCar(m,id){
 m.carId=id;m.glass=[]; refineVehicle(m,id);
 if(id==='499p'){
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
 build:()=>tagCar(HC.mergeCar(d.build(d.liv),id),id)}});

// An original strip-light panorama supplies clear-coat and windscreen highlights.
let reflection;
function paint(color){
  if(!reflection){
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;
    const g=canvas.getContext('2d'),grad=g.createLinearGradient(0,0,0,256);
    for(const [h,c] of [[0,'#6e8296'],[.41,'#dce8f2'],[.5,'#84909b'],[.51,'#141820'],[1,'#333942']])grad.addColorStop(h,c);
    g.fillStyle=grad;g.fillRect(0,0,512,256);
    for(let k=0;k<6;k++){
      g.fillStyle='#fdfdff';g.fillRect(12+87*k,62,67,8);g.fillRect(15+87*k,74,64,2);
      g.fillStyle='#232937';g.fillRect(80+87*k,80,14,64);
    }
    const t=new THREE.CanvasTexture(canvas);t.mapping=THREE.EquirectangularReflectionMapping;
    const gen=new THREE.PMREMGenerator(renderer);
    reflection=gen.fromEquirectangular(t).texture;gen.dispose();t.dispose();
  }
  return new THREE.MeshPhysicalMaterial({color,metalness:.35,roughness:.23,clearcoat:1,clearcoatRoughness:.13,
    envMap:reflection,envMapIntensity:.74,side:THREE.DoubleSide});
}
let contactTexture;
function refineVehicle(m,id){
  const spec=Dynamics.profiles[id],root=m.group;
  if(m.flap)m.flap.userData.rest=m.flap.rotation.z;
  const bounds=new THREE.Box3().setFromObject(root),size=bounds.getSize(new V3());
  const sx=spec.length/size.x,sy=spec.height/size.y;
  root.scale.set(sx,sy,(spec.width+(spec.openWheel?0:.16))/size.z);
  const mid=(m.wheels[0].parent.position.x+m.wheels[2].parent.position.x)/2;
  for(const wheel of m.wheels){
    const hub=wheel.parent;
    hub.position.x=mid+(wheel.userData.rear?-.5:.5)*spec.base/sx;
    wheel.scale.x=sy/sx;
    wheel.userData.r*=sy;
  }
  // Use the measured centres after assembly to prevent floating wheels.
  const detail=root.children.slice();
  if(!contactTexture){
    const c=document.createElement('canvas');c.width=128;c.height=64;
    const g=c.getContext('2d');g.scale(2,1);
    const fade=g.createRadialGradient(32,32,4,32,32,32);
    fade.addColorStop(0,'rgba(0,0,0,.92)');fade.addColorStop(.65,'rgba(0,0,0,.64)');fade.addColorStop(1,'transparent');
    g.fillStyle=fade;g.fillRect(0,0,64,64);contactTexture=new THREE.CanvasTexture(c);
  }
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(size.x*1.45,size.z*1.55),
    new THREE.MeshBasicMaterial({map:contactTexture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-8}));
  shadow.rotation.x=-Math.PI/2;shadow.position.y=.06;root.add(shadow);
  const distant=new THREE.Group();
  // Low-detail profile preserves each car's nose, roof and spoiler proportions.
  const primary=new THREE.MeshLambertMaterial({color:m.body.children.find(o=>o.material?.isMeshPhysicalMaterial)?.material.color||CARS.find(c=>c.id===id).liv.m});
  const half=size.x*.5,w=spec.openWheel?.55:.97,h=size.y;
  if(spec.openWheel && id!=='mp44'){
    const accent=new THREE.MeshLambertMaterial({color:CARS.find(c=>c.id===id).liv.a});
    distant.add(loft([[-2.3,.16,.16,.38],[-.6,.35,.12,1.01,.16],[.44,.65,.12,.62,.27],[2.63,.11,.12,.19]],primary));
    box(.42,.12,1.96,id==='rb20'?accent:primary,2.44,.16,0,distant);
    box(.47,.17,1.16,id==='rb20'?primary:new THREE.MeshLambertMaterial({color:CARS.find(c=>c.id===id).liv.d}),-2.45,.94,0,distant);
  } else if(id==='499p'){
    distant.add(loft([[-2.36,.95,.16,.54],[-1.58,1,.09,.74],[0,.96,.09,.5],[1.52,1,.08,.75],[2.42,.88,.1,.32]],primary));
    distant.add(loft([[-1.75,.4,.48,.62],[-.48,.49,.48,1.06,.31],[.18,.5,.48,1.05,.32],[1,.46,.48,.56]],tyreMat));
    box(1.66,.45,.04,tyreMat,-1.38,.83,0,distant);
    box(.34,.07,1.94,tyreMat,-2.26,1,0,distant);
  } else distant.add(loft([[-half,w*.82,.18,h*.53],[-1.3,w,.13,h*.63],[-.45,w,.12,h*.88,.48],[.18,w,.12,h*.89,.52],[1.1,w,.12,h*.52],[half,w*.76,.16,h*.26]],primary));
  const tyres=new THREE.BoxGeometry(.68,.62,.31);
  for(const wheel of m.wheels){const tyre=new THREE.Mesh(tyres,tyreMat);tyre.position.copy(wheel.parent.position);distant.add(tyre)}
  distant.visible=false;root.add(distant);
  // One draw for mid-field cars. Bake the actual shell, glazing and livery,
  // substituting solid wheels for the rotating brake and spoke assemblies.
  const pos=[],rgb=[];
  function append(geo,color,matrix){
    const a=geo.attributes.position,ix=geo.index,v=new V3();
    for(let i=0;i<(ix?ix.count:a.count);i++){
      v.fromBufferAttribute(a,ix?ix.getX(i):i).applyMatrix4(matrix);
      pos.push(v.x,v.y,v.z);rgb.push(color.r,color.g,color.b);
    }
  }
  m.body.updateMatrixWorld(true);
  const inv=root.matrixWorld.clone().invert();
  m.body.traverse(o=>{
    if(o.isMesh&&o.material.color&&!o.material.map)append(o.geometry,o.material.color,new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld));
  });
  const rubber=new THREE.CylinderGeometry(1,1,.32,12).rotateX(Math.PI/2);
  for(const w of m.wheels){
    const r=w.parent.position.y;
    append(rubber,tyreMat.color,new THREE.Matrix4().makeScale(r,r,1).setPosition(w.parent.position));
  }
  function bake(){
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    geo.computeVertexNormals();
    const result=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
    pos.length=rgb.length=0;
    return result;
  }
  const midCar=bake();
  // A single draw for the silhouette and four tyres in both split views.
  for(const part of distant.children){
    part.updateMatrix();
    append(part.geometry,part.material.color,part.matrix);
    part.geometry.dispose();
  }
  distant.clear();
  distant.add(bake());
  midCar.visible=false;midCar.castShadow=true;root.add(midCar);
  m.detail=detail;m.distant=distant;m.midCar=midCar;
}
// Duplicate transforms and livery colours, sharing immutable vertex data.
// The shell, wheels and cockpit parts must move independently in split screen.
function secondLivery(source,original,alternate){
  const group=source.group.clone(),objects=new Map(),materials=new Map();
  const tones=new Map(['m','d','a'].map(k=>[new THREE.Color(original[k]).getHex(),new THREE.Color(alternate[k])]));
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
  for(const mesh of [source.midCar,source.distant.children[0]]){
    const geo=new THREE.BufferGeometry();
    const colors=mesh.geometry.attributes.color.clone(),pixel=new THREE.Color();
    for(let i=0;i<colors.count;i++){
      pixel.fromBufferAttribute(colors,i);
      const replacement=tones.get(pixel.getHex());
      if(replacement)colors.setXYZ(i,replacement.r,replacement.g,replacement.b);
    }
    for(const key of ['position','normal'])geo.setAttribute(key,mesh.geometry.attributes[key]);
    geo.setAttribute('color',colors);objects.get(mesh).geometry=geo;
  }
  const copy={group,midCar,carId:source.carId,tcam:source.tcam,rain:materials.get(source.rain)||source.rain.clone()};
  for(const key of ['body','shell','flap','helmet','visor','distant'])copy[key]=objects.get(source[key]);
  for(const key of ['wheels','pivots','detail','glass','cockpitHide'])copy[key]=source[key].map(o=>objects.get(o)).filter(Boolean);
  scene.add(group);
  return copy;
}
function disposeRemoteModel(model){
  // Pool resources (including the shared contact shadow) outlive remote drivers.
  const shared=new Set();
  for(const m of POOL_A)m.group.traverse(o=>{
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
  if(far===m.distant.visible&&(!detail&&!far)===m.midCar.visible)return;
  m.distant.visible=far;
  m.midCar.visible=!detail&&!far;
  for(const part of m.detail)part.visible=detail;
}
