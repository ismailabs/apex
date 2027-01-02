// Apex GP circuit registry and procedural environments. Browser and Node compatible.
const GPData=typeof module!=='undefined'?require('./circuits.js'):ApexCircuits;
const APEX_MAPS = (() => {
  // ---- Circuit loop generator -------------------------------------------
  // Star-shaped polar loop r(theta) = 1 + sum(a_k cos(k*theta + phi_k)).
  // As long as sum|a_k| < 0.55 the loop can never self-intersect.
  // Output is normalised to [-1,1]; index.html scales it with sc/ox/oy
  // (match the Classic circuit's scale so physics/AI stay consistent).
  function loop(n, harmonics, aspect = 1.4, rot = 0) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const th = (i / n) * Math.PI * 2 + rot;
      let r = 1;
      for (const [k, a, ph] of harmonics) r += a * Math.cos(k * th + ph);
      pts.push([Math.cos(th) * r * aspect, Math.sin(th) * r]);
    }
    return pts;
  }

  const CLASSIC_CP = [[900,300],[1500,260],[2200,300],[2700,520],[2800,1000],[2500,1300],[2000,1200],[1700,1500],[1900,1750],[1300,1800],[700,1650],[400,1200],[600,800],[1000,900],[1100,600]];


  function grandPrix(id,name,fullName,desc,difficulty,base,curb,particle,horizon,top){
    return {id,name,fullName,desc,difficulty,weatherLabel:'Clear',...GPData.grandPrix(id),
      sky:{horizon,top,sunColor:0xffefd4,sunDir:[.37,.81,-.42],sunIntensity:1.16,
        hemiSky:0xe2f0ff,hemiGround:base,hemiIntensity:.65,ambientIntensity:.28,fogNear:240,fogFar:1250,nightMode:false},
      ground:{base,particle,road:0x393a3c,curb,barrier:0xe8ecef},
      weather:{type:'none',count:0,color:0xffffff,size:1,speed:0}};
  }

  // ---- Map definitions ---------------------------------------------------
  const LIST = [
    { id: 'classic', name: 'Classic', desc: 'Countryside circuit, grandstands and pines.',
      difficulty: 'Easy', weatherLabel: 'Clear', cp: CLASSIC_CP, sc: 0.28, ox: 1600, oy: 1030, elev: null,
      sky: { horizon: 0xbfd8ee, top: 0x4a8fd8, sunColor: 0xfff2d0, sunDir: [-0.5, 0.8, -0.3], sunIntensity: 1.2,
             hemiSky: 0xcfe6ff, hemiGround: 0x4a6b3a, hemiIntensity: 0.6, ambientIntensity: 0.3, fogNear: 200, fogFar: 900, nightMode: false },
      ground: { base: 0x3f7d36, particle: [158, 108, 65], road: 0x2a2a2e, curb: [0xd61f1f, 0xf4f4f4], barrier: 0xcccccc },
      weather: { type: 'none', count: 0, color: 0xffffff, size: 1, speed: 0 } },

    { id: 'sepang', name: 'Sepang, Malaysia', desc: 'Hot tropical GP circuit: layered umbrella grandstand, teal run-offs and hazy blue hills.',
      difficulty: 'Medium', weatherLabel: 'Sunny',
      ...GPData.layout('sepang'),
      sky: { horizon: 0xe5eeee, top: 0x3a8fe0, sunColor: 0xfff0d2, sunDir: [-0.2, 0.85, -0.3], sunIntensity: 1.2,
             hemiSky: 0xdcecf8, hemiGround: 0x4a7a3a, hemiIntensity: 0.72, ambientIntensity: 0.32, fogNear: 170, fogFar: 900, nightMode: false },
      ground: { base: 0x3f8a3a, particle: [165, 105, 62], road: 0x6e7178, curb: [0x00a99d, 0xffffff], barrier: 0xe8eef0 },
      weather: { type: 'none', count: 0, color: 0xffffff, size: 1, speed: 0 } },

    { id: 'monaco', tunnels:[[1560,2100]], name: 'Monte Carlo, Monaco', desc: 'Faithful street circuit: Sainte Devote, Casino hill, the Fairmont hairpin, the tunnel and the harbour chicane.',
      difficulty: 'Hard', weatherLabel: 'Sunny',
      ...GPData.layout('monaco'),
      sky: { horizon: 0xd2e7f5, top: 0x2f86d6, sunColor: 0xfff0cc, sunDir: [-0.3, 0.75, 0.4], sunIntensity: 1.1,
             hemiSky: 0xd0e8ff, hemiGround: 0x7a7260, hemiIntensity: 0.55, ambientIntensity: 0.25, fogNear: 240, fogFar: 1100, nightMode: false },
      ground: { base: 0x8a8372, particle: [138, 131, 114], road: 0x2b2b30, curb: [0xd61f1f, 0xf4f4f4], barrier: 0xe6e6e6 },
      weather: { type: 'none', count: 0, color: 0xffffff, size: 1, speed: 0 } },

    { id: 'spa', name: 'Spa Francorchamps, Belgium', desc: 'Ardennes classic: Eau Rouge climb, Kemmel straight and pine forests.',
      difficulty: 'Hard', weatherLabel: 'Clear',
      ...GPData.layout('spa'),
      sky: { horizon: 0xd3e3ec, top: 0x3d86cf, sunColor: 0xfff1d0, sunDir: [-0.3, 0.8, 0.3], sunIntensity: 1.1,
             hemiSky: 0xcfe4f5, hemiGround: 0x3f6a38, hemiIntensity: 0.65, ambientIntensity: 0.3, fogNear: 200, fogFar: 950, nightMode: false },
      ground: { base: 0x3a7a34, particle: [151, 102, 64], road: 0x2c2c30, curb: [0xd61f1f, 0xf4f4f4], barrier: 0xdfe3e6 },
      weather: { type: 'none', count: 0, color: 0xffffff, size: 1, speed: 0 } },

        { id: 'silverstone', name: 'Silverstone, UK', desc: 'Fast British GP circuit: Copse, Maggotts-Becketts, the Wing and Hangar Straight.',
      difficulty: 'Medium', weatherLabel: 'Cloudy',
      ...GPData.layout('silverstone'),
      sky: { horizon: 0xdde7ef, top: 0x4f8fd6, sunColor: 0xfff3d6, sunDir: [-0.25, 0.8, -0.3], sunIntensity: 1.05,
             hemiSky: 0xd6ecff, hemiGround: 0x4a7a3a, hemiIntensity: 0.68, ambientIntensity: 0.3, fogNear: 220, fogFar: 1000, nightMode: false },
      ground: { base: 0x4a8a3c, particle: [162, 112, 68], road: 0x2f2f33, curb: [0xd61f1f, 0xf4f4f4], barrier: 0xe6e9ec },
      weather: { type: 'none', count: 0, color: 0xffffff, size: 1, speed: 0 } },
    { id:'nurburgring24h',name:'Nürburgring 24h, Germany',desc:'GP circuit and Nordschleife through the Eifel forest.',
      difficulty:'Hard',weatherLabel:'Clear',
      ...GPData.surveyed(typeof module!=='undefined'?require('./assets/nurburgring24h.js'):nurburgring24hData,
        {'Yokohama-S':639,'Goodyear-Kehre':1910,'Schumacher-S':2290,'Veedol':4020,'Nordschleife entry':4261,
         Hatzenbach:5020,Hocheichen:5614,Flugplatz:6546,'Fuchsröhre':8380,'Adenauer Forst':9245,
         Wehrseifen:11495,Breidscheid:12266,Bergwerk:13146,Karussell:16340,'Hohe Acht':16880,
         'Brünnchen':18426,Pflanzgarten:19101,'Döttinger Höhe':22151,Hohenrain:24586,'GP return':24997}),
      sky:{horizon:0xdce8eb,top:0x538abb,sunColor:0xfff0cf,sunDir:[-.4,.74,.52],sunIntensity:1.21,
        hemiSky:0xe6f1ff,hemiGround:0x566446,hemiIntensity:.71,ambientIntensity:.26,fogNear:230,fogFar:1050,nightMode:false},
      ground:{base:0x51722f,particle:[149,101,63],road:0x383a3c,curb:[0xc7232c,0xeeeeea],barrier:0xb9c0c6},
      weather:{type:'none',count:0,color:0xffffff,size:1,speed:0}},
    { id:'suzuka',name:'Suzuka, Japan',desc:'The Esses, Spoon and 130R on a figure-eight course.',
      difficulty:'Hard',weatherLabel:'Clear',crossover:true,
      ...GPData.surveyed(typeof module!=='undefined'?require('./assets/suzuka.js'):suzukaData,
        {'First Turn':690,'S Curves':1180,'Gyaku Bank':1540,'Dunlop':1870,
         'Degner 1':2294,'Degner 2':2459,Underpass:2550,Hairpin:2926,
         '200R':3360,Spoon:3900,Overpass:4930,'130R':5050,'Casio Triangle':5426}),
      sky:{horizon:0xe2edf6,top:0x438cd4,sunColor:0xfff3dd,sunDir:[.34,.86,-.38],sunIntensity:1.15,
        hemiSky:0xe3f1ff,hemiGround:0x697647,hemiIntensity:.69,ambientIntensity:.26,fogNear:260,fogFar:1120,nightMode:false},
      ground:{base:0x769743,particle:[170,114,70],road:0x383a3c,curb:[0xc7232c,0xeeeeea],barrier:0xc2c5c8},
      weather:{type:'none',count:0,color:0xffffff,size:1,speed:0}},
    {id:'singapore',name:'Marina Bay, Singapore',desc:'19 turns under the floodlights on the 2024 waterfront street circuit.',
      difficulty:'Hard',weatherLabel:'Night',street:true,...GPData.marinaBay(),
      sky:{horizon:0x25274b,top:0x03071a,sunColor:0xeaf3ff,sunDir:[.14,.95,.28],sunIntensity:1.05,
        hemiSky:0xc1dcff,hemiGround:0x686581,hemiIntensity:.79,ambientIntensity:.38,fogNear:260,fogFar:1530,nightMode:true},
      ground:{base:0x161922,particle:[110,115,126],road:0x454754,curb:[0xd62340,0xf9fafa],barrier:0x162759},
      weather:{type:'none',count:0,color:0xffffff,size:1,speed:0}},
    grandPrix('shanghai','Shanghai, China','Shanghai International Circuit',
      'A tightening first turn, banked spiral exit and long back straight.','Hard',
      0x485c34,[0xcf242f,0xf7f7f0],[154,108,64],0xe2eaf0,0x629ac8),
    grandPrix('bahrain','Bahrain','Bahrain International Circuit',
      'Sakhir’s desert hairpins and the downhill braking zone into Turn 10.','Medium',
      0x9f8059,[0xc72231,0xfffcf8],[212,169,113],0xffe9cb,0x5594cb),
    grandPrix('cota','COTA, United States','Circuit of the Americas',
      'Climb to Turn 1, thread the Esses and sweep past the Austin observation tower.','Hard',
      0x5a612d,[0xcd2136,0xf9f8f6],[163,108,64],0xd8eaff,0x337fc9),
    grandPrix('interlagos','Interlagos, Brazil','Autódromo José Carlos Pace / Interlagos',
      'Dive into the Senna S and climb from Junção back to the São Paulo skyline.','Medium',
      0x3e632d,[0x15804e,0xfcd734,0xf2f3e7],[140,86,50],0xd3e4ef,0x4986c8)
  ];

  // ---- Shared track surface & furniture helper ----------------------------
  // Keep texture noise independent of the RNG used to place track objects.
  function weatheredPaint(ctx,desert=false){
    let seed=1729;
    const sample=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    return ctx.tex(512,512,(g,w,h)=>{
      g.fillStyle=desert?'#f1e8d6':'#f4f3ef';g.fillRect(0,0,w,h);
      for(let i=0;i<4600;i++){
        const x=sample()*w,y=sample()*h;
        g.fillStyle=sample()<.6?'#665a4b26':'#ffffff80';
        g.fillRect(x,y,1+sample()*8,sample()*1.6);
      }
      for(let j=0;j<35;j++){
        const x=sample()*w,y=sample()*h,a=desert?-.22+sample()*.06:sample()*6.28;
        g.save();g.translate(x,y);g.rotate(a);
        for(let i=0;i<24;i++){
          g.fillStyle=desert?'#ac814415':i%4?'#1519210a':'#28252133';
          g.fillRect(sample()*27,sample()*11,2+sample()*42,.3+sample()*1.6);
        }
        g.restore();
      }
    },1,1);
  }
  function finishRoad(ctx,road){
    const {THREE:G,track:t,mapDef:{id}}=ctx;
    const encoded=typeof CircuitLight!=='undefined'&&CircuitLight[id];
    const mask=encoded?atob(encoded):'';
    const uv=new Float32Array(6*t.N*3);
    const idx=[0,1,3,0,3,2],d=t.LEN/Math.max(1,Math.round(t.LEN/32));
    for(let i=0;i<t.N;i++)for(let k=0;k<6;k++){
      const j=(i+(idx[k]>>1))%t.N,s=idx[k]%2,off=(6*i+k)*3;
      uv[off]=(s?1:-1)*t.width[j]-t.LINE[j];
      uv[off+1]=(j===0&&i?t.LEN:j*t.SEG)/d;
      uv[off+2]=mask.length===2*t.N?mask.charCodeAt(j*2+s)/255:0;
    }
    road.geometry.setAttribute('pavement',new G.BufferAttribute(uv,3));
    const mat=road.material,old=mat.onBeforeCompile,key=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>key+'-pavement';
    mat.onBeforeCompile=function(shader,renderer){
      old.call(this,shader,renderer);
      shader.vertexShader='attribute vec3 pavement;varying vec3 lane; varying vec3 groundPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nlane=pavement;groundPoint=position;');
      shader.fragmentShader='varying vec3 lane;varying vec3 groundPoint;\n'+shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        float distToEye=distance(cameraPosition,groundPoint);
        float closeUp=1.-smoothstep(12.,95.,distToEye);
        float grain=texture2D(map,groundPoint.xz*.73).g-.22;
        float grit=texture2D(map,groundPoint.zx*.022).r-.22;
        float wash=sin(lane.y*6.283185+grit*6.);
        float strip=abs(lane.x+grain*.11+grit*.8);
        float polish=exp(-pow(abs(strip-.81)*2.6,2.));
        float lineWear=1.-smoothstep(1.1,2.3,strip);
        float seam=1.-smoothstep(.004,.018,abs(fract(lane.y+grit*.016)-.5));
        diffuseColor.rgb*=vec3(.97,.991,1.026)*(1.+clamp(grain*1.7,-.22,.24)*closeUp+clamp(grit*.91,-.15,.15)
          -.075*lineWear-.105*polish-.062*seam*closeUp+.019*wash);
      `).replace('#include <envmap_fragment>',`
        float grazing=1.-clamp(abs(normalize(cameraPosition-groundPoint).y),0.,1.);
        outgoingLight*=1.-lane.z*.39;
        outgoingLight+=vec3(.046,.053,.068)*grazing*grazing*(.35+.5*polish+.15*wash)*(1.-lane.z);
        #include <envmap_fragment>
      `);
    };
  }
  function buildCommonTrack(ctx, opts = {}) {
    const { THREE, scene, track, tex, speckle, lam, ribbon, wall, gantry, brakingBoards, disposeList, mapDef } = ctx;
    const { N, HW, WALL, CURB, GRAVEL } = track;
    const gCol = '#' + mapDef.ground.base.toString(16).padStart(6, '0');
    const rCol = '#' + mapDef.ground.road.toString(16).padStart(6, '0');
    const cA = '#' + (opts.curbA !== undefined ? opts.curbA : mapDef.ground.curb[0]).toString(16).padStart(6, '0');
    const cB = '#' + (opts.curbB !== undefined ? opts.curbB : mapDef.ground.curb[1]).toString(16).padStart(6, '0');

    const groundTex = opts.groundTex || tex(256, 256, speckle(gCol, 2200, 'rgba(255,255,255,.10)', 'rgba(0,0,0,.16)', 3), 220, 220);
    const tarTex = tex(256, 256, speckle(rCol, 5200, 'rgba(255,255,255,.08)', 'rgba(0,0,0,.22)', 2), 1, 1);

    const gMat = opts.groundMat || new THREE.MeshLambertMaterial({ map: groundTex });
    const gGeo = new THREE.PlaneGeometry(4400, 4400);
    const ground = new THREE.Mesh(gGeo, gMat);
    ground.rotation.x = -Math.PI / 2; ground.position.y = opts.groundY !== undefined ? opts.groundY : -0.06; ground.receiveShadow = true;
    // Draw the floor after the opaque road and vehicles to reject covered
    // pixels before sampling the ground texture and Classic's shadows.
    ground.renderOrder=4;
    if(mapDef.profile)ground.receiveShadow=false;
    scene.add(ground);
    disposeList.push(gGeo, gMat);

    const {width,left,right,LINE,bank}=track;
    const street=mapDef.street||mapDef.id==='monaco',spa=mapDef.id==='spa';
    const scuff=ctx.scuff=weatheredPaint(ctx,mapDef.id==='bahrain');
    const asphalt=tex(512,512,(g,w,h)=>{
      speckle('#373a40',48000,'rgba(240,233,213,.08)','rgba(12,15,22,.18)',1.35)(g,w,h);
      for(let j=0;j<120;j++){g.fillStyle='rgba(10,12,20,.06)';g.fillRect(randX(),randX(),randX()*.24,.8)}
      function randX(){return ctx.rand()*512}
    },1,1);
    ribbon(i=>-left[i],i=>right[i],-.04,opts.verge||{tint:street?0x43464a:0x61724a,map:street?null:tex(256,256,speckle("#839552",7500,"#a7ad6833","#31412355",3),1,1),layer:1});
    const road=ribbon(i=>-width[i],i=>width[i],.02,{map:asphalt,layer:3,asphalt:true});
    ctx.asphalt=road;finishRoad(ctx,road);
    ribbon(i=>LINE[i]-1.75,i=>LINE[i]+1.75,.024,{tint:0x151620,opacity:.043,layer:4});
    const post=[],booths=[];
    for(const s of [-1,1]){
      const wallAt=i=>s*(s<0?left:right)[i],edge=i=>s*width[i];
      const paint=spa?0xffce26:mapDef.id==='sepang'?0x169987:0x19835f;
      const curb=i=>edge(i)+s*(street?.65:1.25);
      const exit=i=>(mapDef.id!=='nurburgring24h'&&GRAVEL[i]===s)||(spa&&i*track.SEG>780&&i*track.SEG<1280);
      if(opts.runoff)opts.runoff(s,curb,wallAt,exit);
      else if(!street&&mapDef.id!=='nurburgring24h'){
        ribbon(curb,wallAt,0,{tint:mapDef.profile?0xb79474:0xffffff,map:opts.runoffTex,when:exit,layer:2});
        const stripe=f=>i=>curb(i)+(wallAt(i)-curb(i))*f;
        ribbon(curb,stripe(.35),.009,{map:scuff,tint:paint,when:exit,layer:3});
        ribbon(stripe(.35),stripe(.39),.01,{tint:0xffffff,when:exit,layer:4});
        if(spa)ribbon(stripe(.39),stripe(.74),.008,{tint:0xbd2630,when:exit,layer:3});
      }
      ribbon(i=>edge(i)-s*.22,edge,.032,{map:scuff,tint:0xf4f3ec,layer:5});
      ribbon(edge,curb,.045,{map:scuff,sub:2,color:i=>opts.kerbs?opts.kerbs[i%opts.kerbs.length]:
          i%2?spa?0xffce26:opts.curbB??0xf8f7f1:opts.curbA??0xc22a35,layer:6,
        when:i=>Math.abs(track.CURV[i])>.002||exit(i)});
      const rubber=i=>LINE[i]+s*.78;
      ribbon(i=>rubber(i)-.17,i=>rubber(i)+.17,.027,{tint:0x07080e,opacity:.16,layer:5,
        when:i=>Math.abs(track.CURV[(i+12)%N])>.013});
      for(let i=0;i<N;i+=2){
        const off=wallAt(i),[x,z]=track.at(i,off);
        post.push({x,z,y:Yvalue(i,off)+1.85,sx:.09,sy:3.9,sz:.09});
        if(i%100===0&&s===1&&!street&&track.clearOf(...track.at(i,off+4))>12){
          const [bx,bz]=track.at(i,off+4);
          booths.push({x:bx,z:bz,y:track.Y[i]+1,r:-track.T[i],sx:2.6,sy:2.5,sz:2});
        }
      }
      function Yvalue(i,off){return track.Y[i]+off*bank[i]}
    }
    ctx.instanced(new THREE.BoxGeometry(1,1,1),lam(0x49515a),post,false);
    if(booths.length)ctx.instanced(new THREE.BoxGeometry(1,1,1),lam(0xe36d32),booths,false);
    wall(1, opts.wallOpts);
    wall(-1, opts.wallOpts);
    gantry(opts.gantryOpts);
    brakingBoards();
    return [ground];
  }

  // ---- Classic builder (exact original countryside circuit) ---------------
  function buildClassic(ctx) {
    const { THREE, scene, track, tex, speckle, instanced, box, lam, ribbon, wall, gantry, brakingBoards, disposeList, rand } = ctx;
    const { P, N, T, NR, GRAVEL, HW, CURB, WALL, at, clearOf } = track;
    const HORIZON = ctx.mapDef.sky.horizon;
    const added = [];

    // Distant hills ring on the horizon.
    for (const [r, h, col] of [[820, 70, 0x6f93a8], [640, 40, 0x56805f]]) {
      const n=768,pos=[],colour=[],hs=[],knots=[];
      for(let i=0;i<96;i++)knots.push(h*(.35+rand()*.65));
      for(let i=0;i<n;i++){
        const j=i>>3,t=(i%8)/8;
        const ridge=k=>(knots[(k+95)%96]+2*knots[k%96]+knots[(k+1)%96])*.25;
        const scrub=Math.sin(i*31)*1.1+Math.cos(i*7.4)*.67;
        hs.push(ridge(j)+(ridge(j+1)-ridge(j))*t*t*(3-2*t)+scrub);
      }
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, j = (i + 1) % n;
        const A = [Math.cos(a) * r, -2, Math.sin(a) * r], B = [Math.cos(b) * r, -2, Math.sin(b) * r], C = [B[0], hs[j], B[2]], D = [A[0], hs[i], A[2]];
        pos.push(...A, ...B, ...C, ...A, ...C, ...D);
        const hz=new THREE.Color(HORIZON),top=new THREE.Color(col).lerp(hz,r>750?.37:.12);
        const foot=top.clone().lerp(hz,.35);
        for(const c of [foot,foot,top,foot,top,top])colour.push(c.r,c.g,c.b);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color',new THREE.Float32BufferAttribute(colour,3));
      const m = new THREE.MeshBasicMaterial({vertexColors:true,side: THREE.DoubleSide, fog: false });
      const mesh = new THREE.Mesh(g, m); scene.add(mesh); added.push(mesh); disposeList.push(g, m);
    }

    const grassTex = tex(256, 256, speckle('#37562e', 2600, 'rgba(180,220,110,.16)', 'rgba(0,30,0,.18)', 3), 220, 220);
    const gravTex = tex(128, 128, speckle('#b39a6c', 1500, 'rgba(255,240,200,.35)', 'rgba(60,40,15,.35)', 3), 1, 1);

    buildCommonTrack(ctx, {
      groundTex: grassTex,
      runoffTex: gravTex,
      shoulderA: '#4d8c3d',
      shoulderB: '#427d36',
      curbA: 0xd61f1f,
      curbB: 0xf4f4f4
    });

    // Grandstands with instanced crowd
    const crowd = [], colors = [0xe33b3b, 0xffc83d, 0x3d7bff, 0xffffff, 0x2fc28a, 0xff8000, 0x9b6bff, 0x20242c];
    const stands = [], placed = [];
    for (const [idx, side] of [[6, 1], [18, 1], [N - 12, 1], [6, -1], [N - 12, -1], [30, 1], [Math.floor(N * 0.17), -1], [Math.floor(N * 0.33), -1], [Math.floor(N * 0.5), 1], [Math.floor(N * 0.66), 1], [Math.floor(N * 0.82), -1]]) {
      const i = ((idx % N) + N) % N, c = at(i, side * (WALL + 8.5)), a = T[i], fx = Math.cos(a), fz = Math.sin(a), nx = NR[i][0] * side, nz = NR[i][1] * side;
      let ok = true;
      for (let u = -20; u <= 20; u += 5) for (let v = -4.5; v <= 4.5; v += 4.5) if (clearOf(c[0] + fx * u * 0.5 + nx * v, c[1] + fz * u * 0.5 + nz * v) < WALL + 2.5) ok = false;
      if (!ok || placed.some(q => Math.hypot(q[0] - c[0], q[1] - c[1]) < 22)) continue;
      placed.push(c);
      const part=(sx,sy,sz,color,u,y,v)=>stands.push({
        x:c[0]+fx*u-fz*v,y,z:c[1]+fz*u+fx*v,r:-a,sx,sy,sz,c:color
      });
      for (let r = 0; r < 5; r++) {
        part(20, 0.8 + r * 0.9, 1.5, 0x8c929c, 0, (0.8 + r * 0.9) / 2, side * (-3.2 + r * 1.5));
        for (let k = 0; k < 26; k++) {
          if (rand() < 0.14) continue;
          const u = -9.6 + k * 0.77 + rand() * 0.2, v = -3.2 + r * 1.5, y = 0.8 + r * 0.9 + 0.38;
          crowd.push({ x: c[0] + fx * u + nx * v, y, z: c[1] + fz * u + nz * v, r: -a, c: colors[Math.floor(rand() * colors.length)] });
        }
      }
      for (const u of [-9.6, 0, 9.6]) part(0.25, 8, 0.25, 0x3a3f47, u, 4, side * 4.4);
      part(21,.36,9,0xae2333,0,8,side*.5);
      part(21,.28,9,0x463c40,0,7.71,side*.5);
      for(const u of [-9.5,-4.75,0,4.75,9.5]){
        part(.18,.27,8.95,0x727a7c,u,7.5,side*.5);
        part(.16,1.2,.16,0xd5dad9,u,1.4,-side*3.9);
      }
      part(20,.1,.12,0xc2cacc,0,1.94,-side*3.9);
      for(let r=0;r<5;r++)part(19.9,.18,1.04,0x303444,0,.78+r*.9,side*(-3.2+r*1.5));
    }
    if(stands.length)added.push(instanced(new THREE.BoxGeometry(),lam(0xffffff),stands,true,128,true));
    added.push(instanced(new THREE.CylinderGeometry(.26,.185,.66,5),lam(0xd7d7d9),crowd,false));
    const heads=crowd.map((v,i)=>({...v,y:v.y+.455+(i%5)*.014,c:[0x714634,0xc6916f,0xe4bda0,0x493634][i%4]}));
    const fans=lam(0xffffff);sway(ctx,fans,.034);
    added.push(instanced(new THREE.IcosahedronGeometry(.172),fans,heads,false));

    // Light poles
    const poles = [], arms = [], lamps = [];
    for (let i = 5, k = 0; i < N; i += ctx.night ? 8 : 11, k++) {
      const s = k % 2 ? 1 : -1, p = at(i, s * (WALL + 1.4)); if (clearOf(p[0], p[1]) < WALL + 1) continue;
      const dx = -NR[i][0] * s, dz = -NR[i][1] * s, r = Math.atan2(-dz, dx);
      poles.push({ x: p[0], y: 5, z: p[1] }); arms.push({ x: p[0] + dx * 1.3, y: 9.9, z: p[1] + dz * 1.3, r }); lamps.push({ x: p[0] + dx * 2.6, y: 9.75, z: p[1] + dz * 2.6, r });
    }
    ctx.lamps=lamps;
    added.push(
      instanced(new THREE.CylinderGeometry(0.13, 0.2, 10, 6), lam(0x565d68), poles, true),
      instanced(new THREE.BoxGeometry(2.8, 0.14, 0.14), lam(0x565d68), arms, false),
      instanced(new THREE.BoxGeometry(0.8, 0.2, 0.5), lam(0xfff6d0, ctx.night ? 0xe3f5ff : 0x77704a), lamps, false)
    );

    // Trees
    const trunk = [], leafA = [], greens = [0x406044, 0x536938, 0x2d4937, 0x576d43];
    let tries = 0;
    while (trunk.length < 850 && tries++ < 7000) {
      const x = -470 + rand() * 940, z = -360 + rand() * 720, d = clearOf(x, z);
      if (d < WALL + 5 || (d > 90 && rand() < 0.55)) continue;
      if (d < WALL + 22 && Math.abs(x - P[0][0]) < 80 && Math.abs(z - P[0][1]) < 40) continue;
      const s = 0.75 + rand() * 0.8, c = greens[Math.floor(rand() * 4)], r = rand() * 6;
      trunk.push({ x, y: 1 * s, z, s }); leafA.push({ x, y: 3.6 * s, z, s, r, c });
    }
    // Soft ground contact under each pine. Batch the dark patches in the
    // same cells as the trunks and keep their edges outside the barriers.
    const shade=tex(64,64,g=>{
      const grad=g.createRadialGradient(32,32,1,32,32,31);
      grad.addColorStop(0,'rgba(9,18,7,.68)');grad.addColorStop(.57,'rgba(19,25,9,.35)');
      grad.addColorStop(1,'rgba(22,30,10,0)');g.fillStyle=grad;g.fillRect(0,0,64,64);
    },1,1);
    const contact=new THREE.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false});
    disposeList.push(contact);
    added.push(instanced(new THREE.PlaneGeometry(6,5).rotateX(-Math.PI/2),contact,
      leafA.map(v=>({...v,c:0xffffff,y:-.045})),false,220));
    const pine=leafA.map(v=>({...v,y:v.s*4.1,sx:v.s*4.8,sy:v.s*8.6,sz:1}));
    added.push(
      instanced(new THREE.CylinderGeometry(.16,.3,3.1,5),lam(0x4b3623),trunk,false),
      instanced(new THREE.PlaneGeometry(1,1),foliage(ctx,true),crossed(pine),false,220)
    );
    return added;
  }

  // ---- Shared terrain hills & obstacle helpers ----------------------------
  function addTerrainHills(ctx, color, count = 48, minH = 12, maxH = 34) {
    const { THREE, instanced, lam, track, rand } = ctx;
    const { WALL, clearOf } = track;
    const hills = [];
    let tries = 0;
    while (hills.length < count && tries++ < 1200) {
      const x = -720 + rand() * 1440, z = -540 + rand() * 1080;
      const d = clearOf(x, z);
      const r = 24 + rand() * 38;
      if (d < WALL + r + 8) continue;
      const h = minH + rand() * (maxH - minH);
      hills.push({ x, y: h * 0.35 - 1, z, sx: r, sy: h, sz: r * (0.75 + rand() * 0.5), r: rand() * 6.28 });
    }
    if (hills.length) instanced(new THREE.ConeGeometry(1, 1, 7), lam(color), hills, false);
  }

  function addBoostPad(ctx, idx, lat = 0, col = 0x00e5ff) {
    const { THREE, disposeList, addObstacle, track } = ctx;
    const geo = new THREE.BoxGeometry(4.5, 0.08, 3.2);
    const mat = new THREE.MeshBasicMaterial({ color: col });
    disposeList.push(geo, mat);
    const m = new THREE.Mesh(geo, mat);
    m.rotation.y = -track.T[((idx % track.N) + track.N) % track.N];
    addObstacle({ idx, lat, r: 2.0, type: 'boost', mesh: m, yOff: 0.06 });
  }

  function addSlickPatch(ctx, idx, lat = 0, col = 0x99e8ff) {
    const { THREE, disposeList, addObstacle } = ctx;
    const geo = new THREE.CircleGeometry(3.8, 14);
    const mat = new THREE.MeshPhongMaterial({ color: col, specular: 0xffffff, shininess: 140, transparent: true, opacity: 0.78 });
    disposeList.push(geo, mat);
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    addObstacle({ idx, lat, r: 3.4, type: 'ice', mesh: m, yOff: 0.06 });
  }

  function addMover(ctx, idx, mesh, r, speed, amp, yFn) {
    const { addObstacle, track } = ctx;
    const ob = addObstacle({
      idx, lat: 0, r, type: 'solid', mesh, phase: ctx.rand() * 6.28,
      update: (o, dt, t) => {
        o.lat = Math.sin(t * speed + o.phase) * amp;
        const p = track.at(o.idx, o.lat);
        o.x = p[0]; o.z = p[1];
        if (o.mesh) {
          o.mesh.position.set(o.x, track.Y[o.idx] + (yFn ? yFn(t, o.phase) : 0.8), o.z);
          o.mesh.rotation.y += dt * 2.5;
        }
      }
    });
    return ob;
  }

  // ---- Shared helpers for the real-circuit maps (Sepang, Monaco) -----------
  // Nearest track sample to a point given in the circuit's SVG coordinates.
  function svgIdx(ctx, sx, sy) {
    const { track, mapDef } = ctx;
    const x = (sx - mapDef.ox) * mapDef.sc, z = (sy - mapDef.oy) * mapDef.sc;
    let best = 0, bd = 1e18;
    for (let i = 0; i < track.N; i++) {
      const d = (track.P[i][0] - x) ** 2 + (track.P[i][1] - z) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  const svgWorld = (ctx, sx, sy) => [(sx - ctx.mapDef.ox) * ctx.mapDef.sc, (sy - ctx.mapDef.oy) * ctx.mapDef.sc];

  // Ring of distant hills / mountains on the horizon.
  function addHillRing(ctx, added, rings) {
    const { THREE, scene, disposeList, rand, mapDef } = ctx;
    for (const [r, h, col] of rings) {
      const n = 96, pos = [], hs = [];
      for (let i = 0; i < n; i++) hs.push(h * (0.35 + rand() * 0.65));
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, j = (i + 1) % n;
        const A = [Math.cos(a) * r, -2, Math.sin(a) * r], B = [Math.cos(b) * r, -2, Math.sin(b) * r], C = [B[0], hs[j], B[2]], D = [A[0], hs[i], A[2]];
        pos.push(...A, ...B, ...C, ...A, ...C, ...D);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(col).lerp(new THREE.Color(mapDef.sky.horizon), 0.35), side: THREE.DoubleSide, fog: false });
      const mesh = new THREE.Mesh(g, m); scene.add(mesh); added.push(mesh); disposeList.push(g, m);
    }
  }

  // Venue boards standing on the barriers along the straights.
  // brands: [{ text, bg, fg }]
  function addSponsorBoards(ctx,added,brands,every=7,skip=null){
    return addSponsorBoardsInst(ctx,added,brands,{every,maxCurv:1/120,skip,w:12});
  }

  // Tiered grandstands with instanced crowd. spots: [[trackIdx, side], ...]
  // A fixed offset from the centreline can put a whole row of spectators
  // inside a wide runoff. Clear the largest rail under the full stand.
  function standRail(track,i,side,len){
    const rail=side<0?track.left:track.right,n=Math.ceil(len/track.SEG/2)+1;
    let distance=track.WALL;
    for(let k=-n;k<=n;k++)distance=Math.max(distance,rail[(i+k+track.N)%track.N]);
    return distance;
  }
  function addStands(ctx, added, spots, o = {}) {
    const { THREE, track, instanced, lam, rand } = ctx;
    const { N, T, NR, WALL, Y, at, clearOf } = track;
    const len = o.len || 20, rows = o.rows || 5, step = o.step || 22;
    const colors = [0xe33b3b, 0xffc83d, 0x3d7bff, 0xffffff, 0x2fc28a, 0xff8000, 0x9b6bff, 0x20242c];
    const base = o.base || 0x8c929c, roof = o.roof || 0xd8262f;
    const stands = [], crowd = [], placed = [];
    for (const [idx, side] of spots) {
      const i = ((idx % N) + N) % N, c = at(i, side * (standRail(track,i,side,len) + 8.5)), a = T[i], fx = Math.cos(a), fz = Math.sin(a), nx = NR[i][0] * side, nz = NR[i][1] * side;
      let ok = true;
      for (let u = -len; u <= len; u += 5) for (let v = -4.5; v <= 4.5; v += 4.5) if (clearOf(c[0] + fx * u * 0.5 + nx * v, c[1] + fz * u * 0.5 + nz * v) < WALL + 2.5) ok = false;
      if (!ok || placed.some(q => Math.hypot(q[0] - c[0], q[1] - c[1]) < step)) continue;
      placed.push(c);
      const part=(sx,sy,sz,color,u,y,v)=>stands.push({
        x:c[0]+fx*u-fz*v,y:Y[i]+y,z:c[1]+fz*u+fx*v,r:-a,sx,sy,sz,c:color
      });
      for (let r = 0; r < rows; r++) {
        const h = 0.8 + r * 0.9;
        part(len, h, 1.5, base, 0, h / 2, side * (-3.2 + r * 1.5));
        for (let k = 0; k < len * 1.3; k++) {
          if (rand() < 0.14) continue;
          const u = -len / 2 + 0.4 + k * 0.77 + rand() * 0.2, v = -3.2 + r * 1.5;
          if (u > len / 2) break;
          crowd.push({ x: c[0] + fx * u + nx * v, y: Y[i] + h + 0.38, z: c[1] + fz * u + nz * v, r: -a, c: colors[Math.floor(rand() * colors.length)] });
        }
      }
      for (const u of [-len / 2 + 0.4, 0, len / 2 - 0.4]) part(0.25, 8, 0.25, 0x3a3f47, u, 4, side * 4.4);
      part(len + 1, 0.3, 9, roof, 0, 8, side * 0.5);
    }
    if(stands.length)added.push(instanced(new THREE.BoxGeometry(),lam(0xffffff),stands,false,128,true));
    if (crowd.length) added.push(instanced(new THREE.BoxGeometry(0.45, 0.75, 0.45), lam(0xffffff), crowd, false));
  }

  // ---- Sepang helpers (new; used by buildSepang only, other maps are not affected) ----------------
  // Needs the existing shared helpers makeNearest, mergeBoxes, svgIdx, addStands, addBoostPad, buildCommonTrack.
  const sepSS = t => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };

  // Preserve the original triangle winding, UVs and smooth boundary normals.
  // In rain the far plane is much closer than the full height field. Share
  // the vertex buffers and give each region an independent frustum test.
  function terrainMesh(ctx, geo, mat, nx, nz, cell) {
    const {THREE, scene, disposeList} = ctx;
    disposeList.push(geo,mat);
    if (!(ctx.mapDef.sky?.far<=450)) {
      const mesh=new THREE.Mesh(geo,mat);
      mesh.receiveShadow=true;scene.add(mesh);return mesh;
    }
    const root=new THREE.Group(),span=Math.ceil(460/cell);
    root.name='Terrain';
    const src=geo.index.array,p=geo.attributes.position,v=new THREE.Vector3();
    for(let row=0;row<nz;row+=span)for(let col=0;col<nx;col+=span){
      const height=Math.min(span,nz-row),width=Math.min(span,nx-col);
      const tile=new THREE.BufferGeometry(),indices=new src.constructor(width*height*6);
      const bounds=new THREE.Box3();
      for(let j=0;j<=height;j++){
        if(j<height){
          const start=((row+j)*nx+col)*6;
          indices.set(src.subarray(start,start+width*6),j*width*6);
        }
        const start=(row+j)*(nx+1)+col;
        for(let k=0;k<=width;k++)bounds.expandByPoint(v.fromBufferAttribute(p,start+k));
      }
      for(const [name,attribute] of Object.entries(geo.attributes))tile.setAttribute(name,attribute);
      tile.setIndex(new THREE.BufferAttribute(indices,1));
      tile.boundingBox=bounds;
      tile.boundingSphere=bounds.getBoundingSphere(new THREE.Sphere());
      const mesh=new THREE.Mesh(tile,mat);mesh.receiveShadow=true;
      mesh.renderOrder=3;root.add(mesh);
    }
    scene.add(root);return root;
  }
  // Level with the road near the track, flat zones (flatEx) under the stands
  // and pits, rolling hills further out, and a smooth edge at the ground plane.
  // o: { near, flatEx (extra width kept level), relief, cell, margin, floorY }
  // Returns { mesh, heightAt, surfaceAt, near }.
  function addSepangTerrain(ctx, o = {}) {
    const { THREE, scene, track, tex, speckle, disposeList } = ctx;
    const { N, Y, slope, WALL, BX, BZ } = track;
    const near = o.near || makeNearest(track), flatEx = o.flatEx || new Float32Array(N);
    const cell = o.cell || (ctx.quality==='low'?21:16), margin = o.margin || (ctx.quality==='low'?300:430), relief = o.relief === undefined ? 9 : o.relief, floorY = o.floorY === undefined ? -3 : o.floorY;
    const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
    const vnoise = (x, z) => {
      const xi = Math.floor(x), zi = Math.floor(z), fx = sepSS(x - xi), fz = sepSS(z - zi);
      const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
      return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
    };
    const heightAt = (x, z, nn) => {
      const n = nn || near(x, z), d = n.d, ex = flatEx[n.i];
      const sm = Math.abs(slope[n.i]) * cell * 0.6 * (1 - sepSS((d - 12) / 8));          // keeps the triangulated surface under the road on slopes
      const roadH = n.y - (.82 + sm + 0.1 * sepSS((d - (WALL + 4)) / 16));
      const out = sepSS((d - (WALL + 6 + ex)) / 24);
      if (out <= 0) return roadH;
      const base = n.y + (near.avgY(x, z) - n.y) * sepSS((d - 70) / 260);                // follows the road, relaxes to the lap mean far away
      const roll = relief * (vnoise(x / 260 + 3, z / 260 - 5) - 0.35) * sepSS((d - (WALL + 30 + ex)) / 120)
        + 2.2 * (vnoise(x / 70, z / 70) - 0.5) * sepSS((d - (WALL + 40 + ex)) / 60);
      const berm = 1.1 * sepSS((d - (WALL + 14 + ex)) / 10) * (1 - sepSS((d - (WALL + 34 + ex)) / 14));
      return roadH + (base + roll + berm - roadH) * out;
    };
    const C = { lush: [0.16, 0.38, 0.14], mid: [0.23, 0.49, 0.18], dry: [0.40, 0.55, 0.22], mown: [0.27, 0.57, 0.23], edge: [0.25, 0.54, 0.23] };
    const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const x0 = BX[0] - margin, z0 = BZ[0] - margin;
    const nx = Math.ceil((BX[1] - BX[0] + 2 * margin) / cell), nz = Math.ceil((BZ[1] - BZ[0] + 2 * margin) / cell), W = nx + 1;
    const pos = [], col = [], uv = [], idx = [], hv = new Float32Array(W * (nz + 1));
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = x0 + i * cell, z = z0 + j * cell, nn = near(x, z), d = nn.d;
      const eg = sepSS(1 - Math.min(1, Math.min(i, nx - i, j, nz - j) / 6));               // 1 at the outer edge
      const h = heightAt(x, z, nn) * (1 - eg) + (floorY + 0.05) * eg;
      pos.push(x, h, z); uv.push(i / nx, j / nz); hv[j * W + i] = h;
      let c = mix(C.lush, C.mid, vnoise(x / 55, z / 55));
      c = mix(c, C.dry, sepSS((vnoise(x / 150 + 9, z / 150 - 2) - 0.6) / 0.12) * 0.7);
      c = mix(c, C.mown, 1 - sepSS((d - (WALL + 6)) / 20));
      c = mix(c, C.edge, eg);
      col.push(c[0], c[1], c[2]);
    }
    // A coarse cell can span two nearby roads at different elevations.
    // Constrain its four vertices below the lower banked section.
    for(let i=0;i<N;i++){
      const edge=Math.max(track.left[i],track.right[i]);
      for(let off=-edge;off<=edge+1;off+=2){
        const [x,z]=track.at(i,off);
        const k=Math.floor((z-z0)/cell)*W+Math.floor((x-x0)/cell);
        const ceiling=Y[i]+off*track.bank[i]-.32;
        for(const v of [k,k+1,k+W,k+W+1]){
          if(hv[v]>ceiling)pos[3*v+1]=hv[v]=ceiling;
        }
      }
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; idx.push(a, c, b, b, c, d); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    const detail = tex(256, 256, speckle('#e8e8e8', 2600, 'rgba(255,255,255,.2)', 'rgba(0,0,0,.14)', 3), 150, 150);
    const mat = new THREE.MeshLambertMaterial({ map: detail, vertexColors: true });
    const mesh=terrainMesh(ctx,geo,mat,nx,nz,cell);
    const surfaceAt = (x, z) => {            // rendered (triangulated) surface height, same split as the index buffer
      const fi = (x - x0) / cell, fj = (z - z0) / cell, i = Math.max(0, Math.min(nx - 1, Math.floor(fi))), j = Math.max(0, Math.min(nz - 1, Math.floor(fj)));
      const u = Math.max(0, Math.min(1, fi - i)), v = Math.max(0, Math.min(1, fj - j));
      const ha = hv[j * W + i], hb = hv[j * W + i + 1], hc = hv[(j + 1) * W + i], hd = hv[(j + 1) * W + i + 1];
      return u + v <= 1 ? ha + (hb - ha) * u + (hc - ha) * v : hd + (hc - hd) * (1 - u) + (hb - hd) * (1 - v);
    };
    return { mesh, heightAt, surfaceAt, near };
  }

  // Layered hazy mountains: smooth periodic ridge lines, vertex colours fading into the sky horizon colour at the base
  // (tropical heat haze). One mesh per layer, no fog. layers: [{ r, h, col, haze }]
  function addSepangRidges(ctx, added, layers) {
    const { THREE, scene, disposeList, rand, mapDef } = ctx;
    const hz = new THREE.Color(mapDef.sky.horizon);
    for (const L of layers) {
      const n = 180, ph = [rand() * 6.28, rand() * 6.28, rand() * 6.28, rand() * 6.28], pos = [], col = [];
      const top = new THREE.Color(L.col).lerp(hz, L.haze);
      const hAt = a => L.h * (0.5 + 0.22 * Math.sin(3 * a + ph[0]) + 0.16 * Math.sin(7 * a + ph[1]) + 0.1 * Math.sin(13 * a + ph[2]) + 0.05 * Math.sin(31 * a + ph[3]));
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, ha = hAt(a), hb = hAt(b);
        const A = [Math.cos(a) * L.r, -6, Math.sin(a) * L.r], B = [Math.cos(b) * L.r, -6, Math.sin(b) * L.r];
        const C = [B[0], hb, B[2]], D = [A[0], ha, A[2]];
        pos.push(...A, ...B, ...C, ...A, ...C, ...D);
        for (const k of [0, 0, 1, 0, 1, 1]) col.push(k ? top.r : hz.r, k ? top.g : hz.g, k ? top.b : hz.b);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false });
      const mesh = new THREE.Mesh(g, m); scene.add(mesh); added.push(mesh); disposeList.push(g, m);
    }
  }

  // Raw arrays for a petal-style tensile canopy: elliptical sheet, raised centre, drooping scalloped rim.
  // Winding is upward (+y): white top uses FrontSide, dark underside uses BackSide. Pure function (tested in Node).
  function sepangCanopyData(o) {
    const rings = 7, seg = o.petals * 4, pos = [0, o.peak, 0], idx = [];
    for (let r = 1; r <= rings; r++) {
      const t = r / rings;
      for (let s = 0; s < seg; s++) {
        const th = s / seg * Math.PI * 2, lobe = 0.5 - 0.5 * Math.cos(o.petals * th);    // 0 on a rib, 1 in a valley
        const rr = t * (1 - o.scallop * lobe * t * t * t);
        const h = o.edge + (o.peak - o.edge) * (1 - Math.pow(t, 1.7)) - o.sag * lobe * t * t;
        pos.push(Math.cos(th) * o.rx * rr, h, Math.sin(th) * o.rz * rr);
      }
    }
    for (let s = 0; s < seg; s++) idx.push(0, 1 + (s + 1) % seg, 1 + s);
    for (let r = 1; r < rings; r++) {
      const a = 1 + (r - 1) * seg, b = 1 + r * seg;
      for (let s = 0; s < seg; s++) { const s1 = (s + 1) % seg; idx.push(a + s, a + s1, b + s, a + s1, b + s1, b + s); }
    }
    return { pos, idx };
  }
  // 2 draw calls (shared geometry): white top + dark underside. o: { cx, cy, cz, rx, rz, peak, edge, petals, scallop, sag, topMat, underMat }
  function addSepangCanopy(ctx, parent, o) {
    const { THREE, disposeList } = ctx;
    const d = sepangCanopyData(o), geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(d.pos, 3));
    geo.setIndex(d.idx); geo.computeVertexNormals();
    const top = new THREE.Mesh(geo, o.topMat), under = new THREE.Mesh(geo, o.underMat);
    top.position.set(o.cx, o.cy, o.cz); under.position.set(o.cx, o.cy - 0.22, o.cz);
    top.castShadow = true;
    parent.add(top); parent.add(under); disposeList.push(geo);
  }

  // Sloped seating plane with a tiled crowd texture, in a stand's local frame (x along the track, z = side * q, q = away from the track).
  function addSepangRake(ctx, parent, side, x0, x1, q0, y0, q1, y1, mat, tileX, tileQ) {
    const { THREE, disposeList } = ctx;
    const len = Math.hypot(q1 - q0, y1 - y0), ny = (q1 - q0) / len, nq = -(y1 - y0) / len;     // up and toward the track
    const pos = [x0, y0, side * q0, x1, y0, side * q0, x1, y1, side * q1, x0, y1, side * q1];
    const uv = [0, 0, (x1 - x0) / tileX, 0, (x1 - x0) / tileX, len / tileQ, 0, len / tileQ], nor = [];
    for (let k = 0; k < 4; k++) nor.push(0, ny, side * nq);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; parent.add(m); disposeList.push(g); return m;
  }

  // Flat strip on the road surface between two lateral offsets (functions of k = 0..n), optional vertex colours. One mesh.
  function addSepangStrip(ctx, i0, n, latA, latB, y, mat, o = {}) {
    const { THREE, scene, track, disposeList } = ctx;
    const { N, SEG, at, yAt } = track, tile = o.tile || 9;
    const pos = [], uv = [], col = [], nor = [], idx = [];
    for (let k = 0; k <= n; k++) {
      const i = (i0 + k) % N, a = at(i, latA(k)), b = at(i, latB(k)), h = yAt(i, 0) + y;
      pos.push(a[0], h, a[1], b[0], h, b[1]); uv.push(k * SEG / tile, 0, k * SEG / tile, 1); nor.push(0, 1, 0, 0, 1, 0);
      if (o.color) { const c = o.color(k); col.push(c[0], c[1], c[2], c[0], c[1], c[2]); }
      if (k < n) { const j = 2 * k; idx.push(j, j + 1, j + 3, j, j + 3, j + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    if (col.length) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m); disposeList.push(g); return m;
  }

  // Continuous vertical board strip standing on the barrier (sample range i0..i0+n, side +-1, heights y0..y1 above the road).
  function addSepangWallBoards(ctx, i0, n, side, y0, y1, mat, tile) {
    const { THREE, scene, track, disposeList } = ctx;
    const { N, SEG, WALL, at, yAt } = track;
    const pos = [], uv = [], idx = [];
    for (let k = 0; k <= n; k++) {
      const i=(i0+k)%N,p=at(i,side*((side<0?track.left:track.right)[i]+.15)),h=yAt(i,0);
      pos.push(p[0], h + y0, p[1], p[0], h + y1, p[1]); uv.push(-side * k * SEG / tile, 0, -side * k * SEG / tile, 1);
      if (k < n) { const j = 2 * k; idx.push(j, j + 1, j + 3, j, j + 3, j + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, mat); scene.add(m); disposeList.push(g); return m;
  }

  // Canvas texture factories shared by the Sepang stands and pits.
  function sepangTextures(ctx) {
    const { tex, rand } = ctx;
    const board = (bg, fg, text, font) => tex(512, 64, (g, w, h) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = font || 'bold 40px Arial, Helvetica, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 2);
    }, 1, 1);
    return {
      board,
      venuePanel: rx => tex(512, 64, (g, w, h) => {        // teal board, white lettering, dark green end cap
        g.fillStyle = '#00a19b'; g.fillRect(0, 0, w, h); g.fillStyle = '#006b66'; g.fillRect(0, 0, 14, h); g.fillRect(w - 14, 0, 14, h);
        g.fillStyle = '#ffffff'; g.font = 'bold 40px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ApexGP', w / 2, h / 2 + 2);
      }, rx, 1),
      crowd: tex(256, 64, (g, w, h) => {                // green and white seat blocks with scattered spectators
        for (let b = 0; b < 4; b++) {
          g.fillStyle = b % 2 ? '#e7eeee' : '#1fa88a'; g.fillRect(b * 64, 0, 64, h);
          g.fillStyle = b % 2 ? '#c4cfd1' : '#157a66'; g.fillRect(b * 64, h - 10, 64, 10);
        }
        const cs = ['#e33b3b', '#ffc83d', '#3d7bff', '#ffffff', '#2fc28a', '#ff8000', '#20242c'];
        for (let k = 0; k < 130; k++) { g.fillStyle = cs[Math.floor(rand() * cs.length)]; g.fillRect(rand() * w, rand() * (h - 14), 5, 7); }
      }, 1, 1),
      glass: rx => tex(256, 64, (g, w, h) => {          // dark glazing band with white mullions (upper floor / hospitality)
        const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2c4658'); gr.addColorStop(1, '#16232d');
        g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(190,225,240,.18)'; g.fillRect(0, 6, w, 8);
        if(ctx.night){
          for(let x=4;x<w;x+=64){
            g.fillStyle=x===132?'#203242':x===68?'#d5a66c':'#73b0c0';g.fillRect(x,5,58,39);
            g.fillStyle='#ffffe6';g.fillRect(x+4,6,50,4);
          }
        }
        g.fillStyle = '#eef3f4'; for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 4, h); g.fillRect(0, h - 5, w, 5);
      }, rx, 1),
      garage: rx => tex(256, 64, (g, w, h) => {         // ground floor: white piers, dark garage bays, small teal numbers
        g.fillStyle = '#eaf0f1'; g.fillRect(0, 0, w, h);
        const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#26323a'); gr.addColorStop(1, '#4a5860');
        g.fillStyle = gr; g.fillRect(18, 12, w - 36, h - 12);
        g.fillStyle = '#00a19b'; g.fillRect(w / 2 - 12, 3, 24, 7);
        g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(22, h - 14, w - 44, 4);
      }, rx, 1),
      wear: tex(256, 256, (g, w, h) => {                // soft tarmac wear patches (transparent), world-aligned
        g.clearRect(0, 0, w, h);
        for (let k = 0; k < 22; k++) {
          const x = rand() * w, y = rand() * h, r = 18 + rand() * 40, d = rand() < 0.7;
          const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, d ? 'rgba(0,0,0,.10)' : 'rgba(255,255,255,.07)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
        }
      }, 1, 1),
      flag: tex(256, 128, (g, w, h) => {                // Malaysian flag (simplified)
        for (let s = 0; s < 14; s++) { g.fillStyle = s % 2 ? '#ffffff' : '#cc0001'; g.fillRect(0, s * h / 14, w, h / 14 + 1); }
        g.fillStyle = '#010066'; g.fillRect(0, 0, w * 0.5, h * 0.5);
        g.fillStyle = '#ffcc00'; g.beginPath(); g.arc(w * 0.2, h * 0.25, h * 0.19, 0, 7); g.fill();
        g.fillStyle = '#010066'; g.beginPath(); g.arc(w * 0.235, h * 0.25, h * 0.155, 0, 7); g.fill();
        g.fillStyle = '#ffcc00'; g.beginPath();
        for (let k = 0; k < 28; k++) { const a = k / 28 * 6.2832 - 1.57, r = k % 2 ? h * 0.05 : h * 0.12; g.lineTo(w * 0.33 + Math.cos(a) * r, h * 0.25 + Math.sin(a) * r); }
        g.fill();
      })
    };
  }

  // Main grandstand: two seating tiers with a glazed hospitality band, layered petal canopies (large lower, smaller upper),
  // central mast with a waving Malaysian flag, tilted wing roofs, ApexGP boards on the front. About 16 draw calls, no instances.
  function addSepangMainStand(ctx, added, idx, side, T0) {
    const { THREE, scene, track, lam, onTick, disposeList } = ctx;
    const { T, WALL, Y, at } = track;
    const L = 240, X0 = -L / 2, X1 = L / 2, c = at(idx, side * (WALL + 16));
    const g = new THREE.Group(); g.position.set(c[0], Y[idx], c[1]); g.rotation.y = -T[idx]; scene.add(g); added.push(g);
    const q = v => side * v, face = side < 0 ? 4 : 5;                       // box face looking at the track
    const bm = (col, em) => { const m = new THREE.MeshLambertMaterial({ color: col, emissive: em || 0 }); disposeList.push(m); return m; };
    const crowdMat = new THREE.MeshLambertMaterial({ map: T0.crowd, side: THREE.DoubleSide }); disposeList.push(crowdMat);
    const boardMat = new THREE.MeshBasicMaterial({ map: T0.venuePanel(L / 12), side: THREE.DoubleSide }); disposeList.push(boardMat);

    // front boards and seating
    const bg = new THREE.PlaneGeometry(L, 1.8); disposeList.push(bg);
    const bd = new THREE.Mesh(bg, boardMat); bd.position.set(0, 0.95, q(-4.4)); g.add(bd);
    addSepangRake(ctx, g, side, X0, X1, -4, 1.9, 10, 7.4, crowdMat, 32, 2);
    addSepangRake(ctx, g, side, X0, X1, 20.8, 11.8, 36, 19.6, crowdMat, 32, 2);

    // glazed hospitality band between the tiers
    const gm = []; for (let k = 0; k < 6; k++) gm.push(k === face ? new (ctx.night?THREE.MeshBasicMaterial:THREE.MeshLambertMaterial)({ map: T0.glass(L / 12) }) : bm(0xdfe6e8));
    disposeList.push(...gm);
    const hg = new THREE.BoxGeometry(L, 4.4, 4.4); disposeList.push(hg);
    const hb = new THREE.Mesh(hg, gm); hb.position.set(0, 9.6, q(18.6)); g.add(hb);

    // concrete: concourse slab, rear wall, canopy columns, wing columns (one merged mesh)
    const conc = [[0, 7.1, q(13.2), L, 0.6, 6.4], [0, 10, q(36.3), L, 19.8, 0.5]];
    for (const x of [-60, -30, 0, 30, 60]) conc.push([x, 7.75, q(-8), 0.5, 15.5, 0.5]);
    for (const x of [-36, -18, 0, 18, 36]) conc.push([x, 11.65, q(41), 0.5, 23.3, 0.5]);
    for (const s of [-1, 1]) for (const x of [80, 100, 120]) { conc.push([s * x, 4.5, q(-2), 0.5, 9, 0.5]); conc.push([s * x, 11.1, q(36.6), 0.5, 22.2, 0.5]); }
    const cg = mergeBoxes(THREE, conc), cm = new THREE.Mesh(cg, bm(0xcfd6dc)); cm.castShadow = true; g.add(cm); disposeList.push(cg);

    // layered canopies: lower (large) over the first tier, upper (smaller, higher, set back) over the second
    const top = new THREE.MeshLambertMaterial({ color: 0xf3f5f2, emissive: 0x15171a }), under = new THREE.MeshLambertMaterial({ color: 0x232a31, emissive: 0x0c0f12, side: THREE.BackSide });
    disposeList.push(top, under);
    addSepangCanopy(ctx, g, { cx: 0, cy: 0, cz: q(5), rx: 70, rz: 17, peak: 18.4, edge: 14.2, petals: 14, scallop: 0.1, sag: 1.0, topMat: top, underMat: under });
    addSepangCanopy(ctx, g, { cx: 0, cy: 0, cz: q(28), rx: 44, rz: 15, peak: 27.2, edge: 22.6, petals: 10, scallop: 0.1, sag: 0.9, topMat: top, underMat: under });

    // tilted wing roofs either side of the umbrellas (rise toward the back, like the rake)
    const wg = new THREE.BoxGeometry(52, 0.5, 40); disposeList.push(wg);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(wg, top); w.position.set(s * 96, 15.5, q(17)); w.rotation.x = -side * 0.33; w.castShadow = true; g.add(w); }

    // mast, finial and waving flag
    const mg = new THREE.CylinderGeometry(0.35, 0.5, 33, 8), mm = new THREE.Mesh(mg, bm(0xe6ebee)); mm.position.set(0, 11.8 + 16.5, q(24)); g.add(mm);
    const fg = new THREE.SphereGeometry(0.9, 8, 6), fm = new THREE.Mesh(fg, bm(0xe6ebee)); fm.position.set(0, 45.2, q(24)); g.add(fm);
    const flg = new THREE.PlaneGeometry(11, 5.5, 10, 4), flm = new THREE.MeshBasicMaterial({ map: T0.flag, side: THREE.DoubleSide });
    const flag = new THREE.Mesh(flg, flm); flag.position.set(5.9, 41.4, q(24)); g.add(flag); disposeList.push(mg, fg, flg, flm);
    const fp = flg.attributes.position, fx = new Float32Array(fp.count); let tt = 0;
    for (let i = 0; i < fp.count; i++) fx[i] = fp.getX(i);
    onTick(dt => { tt += dt; for (let i = 0; i < fp.count; i++) fp.setZ(i, Math.sin(fx[i] * 0.9 - tt * 4) * (0.05 + 0.5 * (fx[i] + 5.5) / 11)); fp.needsUpdate = true; });
    return g;
  }

  // Long white two-storey pit building with glass-fronted upper floor, garage bays, projecting dark-soffit roof, control tower,
  // ApexGP teal boards on the barrier, and a tapered pit lane with yellow edge line, entry and exit signs.
  function addSepangPits(ctx, added, idx, side, T0) {
    const { THREE, scene, track, tex, lam, disposeList } = ctx;
    const { N, T, WALL, Y, at } = track;
    const L = 230, c = at(idx, side * (WALL + 20));
    const g = new THREE.Group(); g.position.set(c[0], Y[idx], c[1]); g.rotation.y = -T[idx]; scene.add(g); added.push(g);
    const face = side < 0 ? 4 : 5;
    const bm = col => { const m = new THREE.MeshLambertMaterial({ color: col }); disposeList.push(m); return m; };
    // Keep the UVs of the featured face and draw the five plain sides together.
    function pitBox(geo, special, mat) {
      const indices = Array.from(geo.index.array);
      const detail = indices.splice(special * 6, 6);
      geo.setIndex(indices.concat(detail));
      geo.clearGroups(); geo.addGroup(0, 30, 0); geo.addGroup(30, 6, 1);
      return new THREE.Mesh(geo, [white, mat]);
    }
    const white = bm(0xeef2f3), dark = bm(0x232a31);
    const gMat = new THREE.MeshLambertMaterial({ map: T0.garage(L / 12) }), uMat = new (ctx.night?THREE.MeshBasicMaterial:THREE.MeshLambertMaterial)({ map: T0.glass(L / 12) }); disposeList.push(gMat, uMat);
    const lo = new THREE.BoxGeometry(L, 4.4, 11), up = new THREE.BoxGeometry(L, 4.2, 11), roof = new THREE.BoxGeometry(L + 4, 0.5, 22), fas = new THREE.BoxGeometry(L + 4, 0.7, 0.6);
    disposeList.push(lo, up, roof, fas);
    const m1 = pitBox(lo, face, gMat); m1.position.set(0, 2.2, 0); g.add(m1);
    const m2 = pitBox(up, face, uMat); m2.position.set(0, 6.5, 0); g.add(m2);
    const m3 = pitBox(roof, 3, dark); m3.position.set(0, 9.0, -side * 5); m3.castShadow = true; g.add(m3);
    const m4 = new THREE.Mesh(fas, bm(0x00a99d)); m4.position.set(0, 9.1, -side * 16); g.add(m4);
    // control tower
    const tg = mergeBoxes(THREE, [[95, 11, 0, 9, 22, 9], [95, 23.6, 0, 11, 3.4, 11], [95, 25.6, 0, 12, 0.6, 12]]), tm = new THREE.Mesh(tg, bm(0xeef3f5)); tm.castShadow = true; g.add(tm); disposeList.push(tg);
    const ag = new THREE.CylinderGeometry(0.12, 0.2, 9, 5), am = new THREE.Mesh(ag, bm(0xb9c2c8)); am.position.set(95, 30, 0); g.add(am); disposeList.push(ag);

    // ApexGP boards continuously along the barrier in front of the pits
    const boardMat = new THREE.MeshBasicMaterial({ map: T0.venuePanel(1), side: THREE.DoubleSide }); disposeList.push(boardMat);
    const n = 64, i0 = ((idx - 32) % N + N) % N;
    addSepangWallBoards(ctx, i0, n, side, 1.25, 2.85, boardMat, 12);

    // pit lane (tapers in and out), yellow edge line, entry and exit signs
    const w = k => 8.6 * sepSS(Math.min(k, n - k) / 7), A = k => WALL + 1.0;
    const laneMat = new THREE.MeshLambertMaterial({ color: 0x575b63, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); disposeList.push(laneMat);
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xf0c400, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); disposeList.push(lineMat);
    added.push(addSepangStrip(ctx, i0, n, k => side * A(k), k => side * (A(k) + w(k)), 0.02, laneMat));
    added.push(addSepangStrip(ctx, i0, n, k => side * (A(k) + w(k) - 0.5), k => side * (A(k) + w(k) - 0.2), 0.03, lineMat));
    for (const [k, txt, bg] of [[9, 'PIT ENTRY', '#c9202a'], [n - 9, 'PIT EXIT', '#14933f']]) {
      const i = (i0 + k) % N, p = at(i, side * (WALL + 11)), sg = new THREE.PlaneGeometry(6, 1.5);
      const sm = new THREE.MeshBasicMaterial({ map: T0.board(bg, '#ffffff', txt, 'bold 44px Arial, Helvetica, sans-serif'), side: THREE.DoubleSide });
      const s = new THREE.Mesh(sg, sm); s.position.set(p[0], Y[i] + 3.2, p[1]); s.rotation.y = -T[i]; scene.add(s); added.push(s);
      const pg = new THREE.BoxGeometry(0.3, 3.2, 0.3), pm = new THREE.Mesh(pg, bm(0x3a3f47)); pm.position.set(p[0], Y[i] + 1.6, p[1]); scene.add(pm); added.push(pm);
      disposeList.push(sg, sm, pg);
    }
    return g;
  }

  // ---- Sepang builder ------------------------------------------------------
  function buildSepang(ctx) {
    const { THREE, scene, track, tex, speckle, instanced, lam, ribbon, disposeList, rand } = ctx;
    const { N, T, WALL, HW, CURB, CURV, GRAVEL, Y, SEG, at } = track;
    const added = [];
    const edge0 = i => Math.min(i, N - i);                                  // samples from the start line

    // Hazy layered mountains (3 layers fading into the horizon colour)
    addSepangRidges(ctx, added, [
      { r: 1010, h: 125, col: 0x8fb0cc, haze: 0.5 },
      { r: 940, h: 88, col: 0x74a0b6, haze: 0.38 },
      { r: 870, h: 52, col: 0x5f9486, haze: 0.25 }
    ]);

    // Textures
    const T0 = sepangTextures(ctx);
    const grassTex = tex(256, 256, speckle('#3f8a3a', 2600, 'rgba(180,230,110,.16)', 'rgba(0,40,0,.18)', 3), 220, 220);
    const tealTex = tex(128, 128, speckle('#17b3a6', 1500, 'rgba(255,255,255,.22)', 'rgba(0,60,55,.25)', 3), 1, 1);
    const sandTex = tex(128, 128, speckle('#c9b27c', 1500, 'rgba(255,245,215,.3)', 'rgba(90,70,40,.3)', 3), 1, 1);

    // Road surface, kerbs (teal/white), barrier, gantry. Ground plane sits below the terrain (it only shows past the terrain edge).
    buildCommonTrack(ctx, {
      groundTex: grassTex, groundY: -3,
      shoulderA: '#4a9a42', shoulderB: '#3f8a3a',
      curbA: 0x00a99d, curbB: 0xffffff,
      wallOpts: { colorA: '#00a99d', colorB: '#ffffff', base: '#e8eef0', emissive: 0x161c1e }
    });

    // Terrain that follows the road; flat zones under the stands, pits and corner stands
    const near = makeNearest(track), flatEx = new Float32Array(N);
    const mark = (i0, half, ex, soft) => {
      for (let k = -half - soft; k <= half + soft; k++) {
        const i = ((i0 + k) % N + N) % N, e = ex * (1 - sepSS((Math.abs(k) - half) / soft));
        if (e > flatEx[i]) flatEx[i] = e;
      }
    };
    const c0=track.station(-90);
    mark(c0, 34, 44, 14);
    const standSpots=[[290,-1],[1300,-1],[2850,1],[3930,-1],[4890,1]].map(([s,side])=>[track.station(s),side]);
    for (const [i] of standSpots) mark(i, 7, 14, 8);
    const terr = addSepangTerrain(ctx, { near, flatEx, floorY: -3 });
    added.push(terr.mesh);

    // Sponsor boards: continuous ApexGP runs at the pits and grandstand, discrete boards elsewhere (none inside the start zone)
    addSponsorBoards(ctx, added, [
      {text:'MALAYSIA',bg:'#063855',fg:'#fff'},
      {text:'ApexGP',bg:'#007c73',fg:'#fff'}
    ], 7, i => edge0(i) < 36);

    // Landmarks
    const T0b = T0;
    // Petal canopy at the head of the two parallel straights.
    const ti=track.station(-575), centre=track.at(ti,-34), flower=new THREE.Group();
    flower.position.set(centre[0],track.Y[ti],centre[1]);scene.add(flower);added.push(flower);
    const cream=new THREE.MeshLambertMaterial({color:0xfff6db,side:THREE.DoubleSide});
    addSepangCanopy(ctx,flower,{cx:0,cy:0,cz:0,rx:17,rz:17,peak:22,edge:15,petals:24,scallop:.12,sag:1,topMat:cream,underMat:cream});
    for(const [rt,rb,h,y,color] of [[2,2.7,26,9,0xdadbd2],[11,7,4,4,0x36675b],[8,5,2,9,0x839c99],[.12,.32,8,24,0xb6bec5]]){
      const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,36),new THREE.MeshLambertMaterial({color}));
      m.position.y=y;flower.add(m);
    }
    const fi=track.station(1260),fp=track.at(fi,-54);
    const banner=new THREE.Mesh(new THREE.PlaneGeometry(36,18),new THREE.MeshLambertMaterial({map:T0.flag,side:THREE.DoubleSide}));
    banner.position.set(fp[0],track.Y[fi]+7,fp[1]);banner.rotation.order='YXZ';banner.rotation.y=-track.T[fi];banner.rotation.x=-.52;
    scene.add(banner);added.push(banner);
    addSepangMainStand(ctx, added, c0, -1, T0b);       // south side of the main straight
    addSepangPits(ctx, added, c0, 1, T0b);             // north side: pit building, pit lane, control tower
    addStands(ctx, added, standSpots, { roof: 0x00a99d, base: 0x9aa3ad, len: 18, rows: 4 });

    // Floodlight pylons (tall, set well back) and light poles along the straights
    const poles = [], heads = [], lamps = [], lampH = [];
    for (let k = 0; k < 10; k++) {
      const i = (Math.floor((k + 0.5) * N / 10) + 7) % N; if (edge0(i) < 46) continue;
      let best = null;
      for (const s of [-1, 1]) { const p = at(i, s * (WALL + 36)), nn = near(p[0], p[1]); if (nn.d >= WALL + 25 && (!best || nn.d > best.d)) best = { p, d: nn.d }; }
      if (!best) continue;
      const h = terr.surfaceAt(best.p[0], best.p[1]);
      poles.push({ x: best.p[0], y: h + 15, z: best.p[1], sx: 1, sy: 30, sz: 1 });
      heads.push({ x: best.p[0], y: h + 30.6, z: best.p[1], r: -T[i] });
    }
    for (let i = 14, n = 0; i < N; i += 11, n++) {
      if (edge0(i) < 44 || Math.abs(CURV[i]) > 1 / 150) continue;
      const s = n % 2 ? 1 : -1, p = at(i, s * (WALL + 5.5)), h = terr.surfaceAt(p[0], p[1]);
      lamps.push({ x: p[0], y: h + 5.5, z: p[1], sx: 1, sy: 11, sz: 1 });
      lampH.push({ x: p[0], y: h + 11.2, z: p[1], r: -T[i] });
    }
    const steel = lam(0xaab2ba), lampMat = lam(0xb4bcc3, ctx.night?0xf1faff:0);
    ctx.lamps=[...heads,...lampH];
    if (poles.length) added.push(instanced(new THREE.CylinderGeometry(0.3, 0.6, 1, 6), steel, poles, false), instanced(new THREE.BoxGeometry(6, 1.7, 1.4), lampMat, heads, false));
    if (lamps.length) added.push(instanced(new THREE.CylinderGeometry(0.12, 0.2, 1, 5), steel, lamps, false), instanced(new THREE.BoxGeometry(2.2, 0.35, 0.8), lampMat, lampH, false));

    // Tropical trees on the terrain: coconut palms plus rounded broadleaf trees
    const palmT = [], palmF = [], treeT = [], treeC = [];
    const palmCols = [0x2f9a45, 0x3aa84e, 0x26883c], treeCols = [0x2c7a34, 0x358a3a, 0x24672d, 0x4a9a3c];
    let tries = 0;
    while ((palmT.length < 130 || treeT.length < 90) && tries++ < 7000) {
      const x = track.BX[0] - 200 + rand() * (track.BX[1] - track.BX[0] + 400), z = track.BZ[0] - 200 + rand() * (track.BZ[1] - track.BZ[0] + 400), nn = near(x, z);
      if (nn.d < WALL + 9 || nn.d > 190 || ((nn.i < 46 || nn.i > N - 46) && nn.d < 90)) continue;
      if (nn.d > 110 && rand() < 0.6) continue;
      const h = terr.surfaceAt(x, z), s = 0.9 + rand() * 0.8, r = rand() * 6.28;
      if (rand() < 0.58 && palmT.length < 130) {
        palmT.push({ x, y: h + 3.6 * s, z, s, r });
        palmF.push({ x, y: h + 7.2 * s, z, sx: s * 1.4, sy: s * 0.5, sz: s * 1.4, r, c: palmCols[Math.floor(rand() * 3)] });
      } else if (treeT.length < 90) {
        // Runoff varies on each side. Trim the crossed crown to the nearest
        // barrier, including adjacent straights and the wind displacement.
        let span=3.6*s;
        for(let i=0;i<N;i++){
          const dx=x-track.P[i][0],dz=z-track.P[i][1];
          if(Math.abs(dx)>70||Math.abs(dz)>70)continue;
          const cs=Math.cos(T[i]),sn=Math.sin(T[i]);
          if(Math.abs(dx*cs+dz*sn)>SEG+span*1.3)continue;
          const lat=dz*cs-dx*sn;
          const clearance=Math.abs(lat)-(lat<0?track.left[i]:track.right[i]);
          span=Math.min(span,Math.max(.8,(clearance-.5)/1.3));
        }
        treeT.push({ x, y: h + 1.9 * s, z, s, r });
        treeC.push({ x, y: h + 5.2 * s, z, sx: span, sy: 2.8 * s, sz: span, r, c: treeCols[Math.floor(rand() * 4)] });
      }
    }
    added.push(
      instanced(new THREE.CylinderGeometry(0.18, 0.32, 7.2, 6), lam(0x7c5a38), palmT, true),
      instanced(palmFronds(ctx),palmLeaves(ctx),palmF,false),
      instanced(new THREE.CylinderGeometry(0.25, 0.4, 3.8, 6), lam(0x6b4c30), treeT, true),
      instanced(new THREE.PlaneGeometry(2.4,2.4),foliage(ctx),crossed(treeC),false)
    );

    return added;
  }

  function addSponsorBoardsInst(ctx, added, brands, o = {}) {
    const { THREE, track, tex, instanced, disposeList } = ctx;
    const { N, T, CURV, WALL, Y, at } = track;
    const every = o.every || 4, maxCurv = o.maxCurv || 1 / 40, w = o.w || 9, h = o.h || 1.3, y0 = o.y0 || 1.2;
    const lists = brands.map(() => []);
    for (let i = 5, k = 0; i < N - 5; i += every, k++) {
      if (Math.abs(CURV[i]) > maxCurv || (o.skip && o.skip(i))) continue;
      for (const side of [-1, 1]) {
        const b = (k * 3 + (side > 0 ? 1 : 0)) % brands.length, p = at(i, side * ((side<0?track.left:track.right)[i]+.12));
        lists[b].push({ x: p[0], y: Y[i]+side*track.bank[i]*(side<0?track.left:track.right)[i] + y0 + h / 2, z: p[1], r: -T[i] + (side > 0 ? Math.PI : 0), sx: w, sy: h, sz: 1 });
      }
    }
    brands.forEach((b, n) => {
      if (!lists[n].length) return;
      const t = tex(512, 64, (g, cw, ch) => {
        g.fillStyle = b.bg; g.fillRect(0, 0, cw, ch);
        if (b.stripe) { g.fillStyle = b.stripe; g.fillRect(0, ch - 8, cw, 8); }
        g.fillStyle = b.fg; g.font = 'bold 40px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(b.text, cw / 2, ch / 2 + 1);
      }, 1, 1);
      const m = new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide });
      added.push(instanced(new THREE.PlaneGeometry(1, 1), m, lists[n], false));
    });
  }

  // Temporary tubular-steel grandstands with blue/white seat blocks. 5 InstancedMeshes in total.
  // spots: [[trackIdx, side], ...]. o: { len, rows, roofs, avoid(x,z) }
  function addSteelStands(ctx, added, spots, o = {}) {
    const { THREE, track, instanced, lam, rand } = ctx;
    const { N, T, NR, SEG, WALL, Y, at, clearOf } = track;
    const len = o.len || 22, rows = o.rows || 6, avoid = o.avoid || (() => false), depth = rows * 1.25 + 3;
    const seats = [], decks = [], posts = [], crowd = [], roofs = [], placed = [], report = [];
    const cc = [0xe33b3b, 0xf4f4f4, 0x2f5fb0, 0xffc83d, 0x20242c, 0x2fc28a, 0xff8000];
    for (const [idx, side, withRoof] of spots) {
      const i = ((idx % N) + N) % N;
      if (i < 14 || i > N - 36) { report.push([idx, 'near start']); continue; }
      const a = T[i], fx = Math.cos(a), fz = Math.sin(a), nx = NR[i][0] * side, nz = NR[i][1] * side, B = at(i, side * (standRail(track,i,side,len) + 3.2));
      const W = (u, v) => [B[0] + fx * u + nx * v, B[1] + fz * u + nz * v];
      let ok = true;
      for (let u = -len / 2; u <= len / 2; u += 4) for (const v of [0, depth / 2, depth]) {
        const q = W(u, v); if (clearOf(q[0], q[1]) < WALL + 2.2 || avoid(q[0], q[1])) ok = false;
      }
      if (!ok || placed.some(q => Math.hypot(q[0] - B[0], q[1] - B[1]) < len)) { report.push([idx, ok ? 'overlap' : 'blocked']); continue; }
      placed.push(B); report.push([idx, 'ok']);
      const yl = u => Y[(i + Math.round(u / SEG) + N) % N];
      const nSeg = Math.round(len / 4), sl = len / nSeg;
      for (let r = 0; r < rows; r++) {
        const v = 1.2 + r * 1.25, hg = 0.9 + r * 1.05;
        for (let k = 0; k < nSeg; k++) {
          const u = -len / 2 + sl * (k + 0.5), q = W(u, v), yb = yl(u);
          seats.push({ x: q[0], y: yb + hg + 0.18, z: q[1], r: -a, sx: sl * 0.96, sy: 0.35, sz: 1.0, c: rand() < 0.68 ? 0x2457b8 : 0xf2f2f2 });
          decks.push({ x: q[0], y: yb + hg - 0.12, z: q[1], r: -a, sx: sl, sy: 0.22, sz: 1.3, c: 0x7b8087 });
          for (let m = 0; m < 4; m++) {
            if (rand() > 0.58) continue;
            const uu = u - sl / 2 + (m + 0.5) * sl / 4, p = W(uu, v);
            crowd.push({ x: p[0], y: yb + hg + 0.36 + 0.38, z: p[1], r: -a, sx: 0.45, sy: 0.75, sz: 0.45, c: cc[Math.floor(rand() * cc.length)] });
          }
          if (r % 2 === 0 && k % 2 === 0) { const pp = W(u - sl / 2, v - 0.55); posts.push({ x: pp[0], y: yb + (hg - 0.2) / 2 - 0.1, z: pp[1], sx: 0.18, sy: hg + 0.1, sz: 0.18 }); }
        }
      }
      const top = 0.9 + (rows - 1) * 1.05;
      for (const u of [-len / 2, 0, len / 2]) { const pp = W(u, depth - 0.4); posts.push({ x: pp[0], y: yl(u) + (top + 3.4) / 2, z: pp[1], sx: 0.22, sy: top + 3.4, sz: 0.22 }); }
      if (withRoof) { const q = W(0, depth * 0.62); roofs.push({ x: q[0], y: yl(0) + top + 3.5, z: q[1], r: -a, sx: len + 1.5, sy: 0.3, sz: depth * 0.85 }); }
    }
    const unit = () => new THREE.BoxGeometry(1, 1, 1);
    if (seats.length) added.push(instanced(unit(), lam(0xffffff), seats, false), instanced(unit(), lam(0xffffff), decks, false), instanced(unit(), lam(0x9aa0a8), posts, false));
    if (crowd.length) added.push(instanced(unit(), lam(0xffffff), crowd, false));
    if (roofs.length) added.push(instanced(unit(), lam(0xf4f4f2), roofs, false));
    return report;
  }


  // ---- Updated Monaco builder and map-specific helpers --------------------
const MC_K = 1.45, MC_X0 = 394, MC_Y0 = 140, MC_CX = 540, MC_CY = 530;
const mcPx2Cp = (x, y) => [(x - MC_X0) * MC_K + MC_CX, (y - MC_Y0) * MC_K + MC_CY];
// Mediterranean (harbour + open sea) outline and the yacht mooring basin, in map pixels
const MC_SEA = [[262,140],[300,95],[345,100],[380,138],[440,168],[480,192],[545,206],[600,192],[660,170],[700,158],[1500,158],[1500,1500],[-200,1500],[-200,420],[100,370],[180,340],[195,300],[215,262],[255,215]];
const MC_HARBOUR = [[275,140],[330,128],[395,152],[470,188],[540,203],[600,192],[660,178],[690,205],[640,332],[330,342],[262,255]];
// Quality: 'low' | 'high'
function mcQuality(ctx) {
  let q = ctx.quality || (ctx.settings && ctx.settings.quality) || (ctx.opts && ctx.opts.quality) || null;
  try { if (!q && typeof window !== 'undefined') q = window.APEX_QUALITY || (window.localStorage && window.localStorage.getItem('apexQuality')); } catch (e) {}
  if (typeof q === 'string') { q = q.toLowerCase(); if (q === 'low' || q === 'high') return q; }
  try {
    if (typeof navigator !== 'undefined') {
      const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') || (navigator.maxTouchPoints > 1 && /Mac/i.test(navigator.userAgent || ''));
      if (mobile || (navigator.deviceMemory && navigator.deviceMemory <= 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4)) return 'low';
    }
  } catch (e) {}
  return 'high';
}
function mcPip(poly, x, z) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
function mcPolyDist(poly, x, z) {
  let m = 1e18;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)), ex = a[0] + dx * t - x, ez = a[1] + dz * t - z;
    const d = ex * ex + ez * ez; if (d < m) m = d;
  }
  return Math.sqrt(m);
}
// Triangular prism (gable roof / pediment): cross-section in x-y (width w, height h), extruded along z (depth d)
function mcPrism(THREE, w, h, d) {
  const a = w / 2, b = d / 2, v = [-a, 0, b, a, 0, b, 0, h, b, -a, 0, -b, 0, h, -b, a, 0, -b];
  const pos = [];
  const P = i => [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]];
  pos.push(...P(0), ...P(1), ...P(2), ...P(3), ...P(4), ...P(5));
  for (const q of [[0, 2, 4, 3], [1, 5, 4, 2], [0, 3, 5, 1]]) pos.push(...P(q[0]), ...P(q[1]), ...P(q[2]), ...P(q[0]), ...P(q[2]), ...P(q[3]));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}


  function buildMonaco(ctx) {
      const { THREE, scene, track, tex, speckle, instanced, lam, disposeList, rand, onTick } = ctx;
      const { N, P, T, Y, CURV, at, clearOf } = track;
      // Use the same corridor as the rails even when placing scenery on a nearby leg.
      const WALL = Math.max(...track.left,...track.right);
      const NR = track.NR || P.map((p, i) => [-Math.sin(T[i]), Math.cos(T[i])]);
      const slope = track.slope || new Float32Array(N);
      const added = [];
      const HI = mcQuality(ctx) === 'high';
      const ss = t => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
      const unit = () => new THREE.BoxGeometry(1, 1, 1);
      const lamCache = {}, L = c => lamCache[c] || (lamCache[c] = lam(c));
      const safe = (name, fn) => { try { fn(); } catch (e) { if (typeof console !== 'undefined') console.warn('[monaco] ' + name + ' skipped:', e); } };

      // Distant pale limestone ridges behind the town
      addHillRing(ctx, added, [[1250, 170, 0xb7b09f], [1000, 95, 0xa3ad92]]);

      buildCommonTrack(ctx, {
        groundTex: tex(256, 256, (g, w, h) => { g.fillStyle = '#8a8372'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1800; i++) { g.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,.10)' : 'rgba(0,0,0,.14)'; g.fillRect(rand() * w, rand() * h, 1 + rand() * 3, 1 + rand() * 3); } }, 220, 220),
        groundY: -4.5,
        curbA: 0xd61f1f, curbB: 0xf4f4f4,
        wallOpts: { colorA: '#d61f1f', colorB: '#f4f4f4', base: '#e4e6e9', emissive: 0x15171a }
      });

      // ---- map <-> world mapping (affine, measured from svgWorld so it can never disagree with the track) -------
      const o0 = svgWorld(ctx, 0, 0), e1 = svgWorld(ctx, 1, 0), e2 = svgWorld(ctx, 0, 1);
      const A = [e1[0] - o0[0], e2[0] - o0[0], e1[1] - o0[1], e2[1] - o0[1]], det = A[0] * A[3] - A[1] * A[2];
      const PXW = Math.hypot(A[0], A[2]) * MC_K;                       // world units per map pixel
      const pxW = (x, y) => { const c = mcPx2Cp(x, y); return svgWorld(ctx, c[0], c[1]); };
      const w2px = (x, z) => {
        const dx = x - o0[0], dz = z - o0[1], cx = (A[3] * dx - A[1] * dz) / det, cy = (-A[2] * dx + A[0] * dz) / det;
        return [(cx - MC_CX) / MC_K + MC_X0, (cy - MC_CY) / MC_K + MC_Y0];
      };
      const dirW = (dx, dy) => { const a = A[0] * dx + A[1] * dy, b = A[2] * dx + A[3] * dy, l = Math.hypot(a, b) || 1; return [a / l, b / l]; };
      const pxIdx = (x, y) => { const c = mcPx2Cp(x, y); return svgIdx(ctx, c[0], c[1]); };

      // Tunnel: entrance below the Fairmont/Portier, exit at the Nouvelle Chicane
      const [iS,iE]=ctx.mapDef.tunnels[0].map(d=>track.station(d));
      const span = ((iE - iS) % N + N) % N, TR = WALL + 3;
      const tunnelK = i => { const k = ((i - iS) % N + N) % N; return k <= span ? k : -1; };

      // ---- Terrain: hillside town, Rock of Monaco, Port Hercule carved to the real outline -----------------------
      const near = makeNearest(track);
      const relief = 70, cell = HI ? 9 : 13, margin = 520;
      const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
      const vnoise = (x, z) => {
        const xi = Math.floor(x), zi = Math.floor(z), fx = ss(x - xi), fz = ss(z - zi);
        const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
        return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
      };
      const seaW = MC_SEA.map(([a, b]) => pxW(a, b)), harbW = MC_HARBOUR.map(([a, b]) => pxW(a, b));
      const seaSD = (x, z) => mcPip(seaW, x, z) ? mcPolyDist(seaW, x, z) : -mcPolyDist(seaW, x, z);   // > 0 inside the water outline
      const rockC = pxW(118, 285), rockR = 80 * PXW, casC = pxW(512, 118), casR = 80 * PXW;
      const waterThr = nn => tunnelK(nn.i) >= 0 ? TR + 22 : WALL + 3.2;   // water never touches the road; tunnel keeps a land strip for its mound
      const heightAt = (x, z, nn) => {
        const n = nn || near(x, z), d = n.d;
        const sm = Math.abs(slope[n.i]) * cell * 0.6 * (1 - ss((d - 12) / 8));
        const roadH = n.y - (.82 + sm + 0.1 * ss((d - (WALL + 4)) / 16));
        const dsh = seaSD(x, z), sf = ss(Math.max(0, -dsh) / 90);
        const w = ss((d - (WALL + 4)) / 22);
        let hl = roadH;
        if (w > 0) {
          const qy = w2px(x, z)[1], northF = ss((130 - qy) / 230);
          const rise = relief * (0.5 + 0.9 * vnoise(x / 210 + 3, z / 210 - 5)) * (0.45 + 0.8 * northF) * ss((d - (WALL + 10)) / 140)
            + 4 * (vnoise(x / 48, z / 48) - 0.5) * ss((d - (WALL + 24)) / 40);
          const rk = Math.hypot(x - rockC[0], z - rockC[1]) / rockR;
          const rock = rk < 1 ? 44 * ss(1 - rk) * (0.82 + 0.36 * vnoise(x / 26, z / 26)) * ss((d - (WALL + 12)) / 26) : 0;
          const ch = Math.hypot(x - casC[0], z - casC[1]) / casR, casHill = ch < 1 ? 13 * ss(1 - ch) : 0;      // Casino hill: keeps the Place du Casino level with the road
          hl = roadH + (1 + (near.avgY(x, z) - 1) * sf + (rise * sf) + rock + casHill - roadH) * w;
        }
        const wm = ss((dsh + 3) / 9) * ss((d - waterThr(n)) / 5);
        return hl + (-3.6 - hl) * wm;
      };
      const inWater = (x, z, m = 0, nn) => { const n = nn || near(x, z); return seaSD(x, z) > -(m + 3) && n.d > waterThr(n); };
      const inHarbour = (x, z) => mcPip(harbW, x, z);
      const x0 = track.BX[0] - margin, z0 = track.BZ[0] - margin;
      const nx = Math.ceil((track.BX[1] - track.BX[0] + 2 * margin) / cell), nz = Math.ceil((track.BZ[1] - track.BZ[0] + 2 * margin) / cell), W = nx + 1;
      const hv = new Float32Array(W * (nz + 1));
      // A terrain cell can straddle the climb and the lower harbour road.
      // Keep all four corners below the lowest banked section touching it.
      const ceiling = new Float32Array(hv.length).fill(Infinity);
      for(let i=0;i<N;i++){
        const j=(i+1)%N;
        const corners=[at(i,-WALL),at(i,WALL),at(j,-WALL),at(j,WALL)];
        const xs=corners.map(p=>(p[0]-x0)/cell),zs=corners.map(p=>(p[1]-z0)/cell);
        const h=Math.min(Y[i]-WALL*Math.abs(track.bank[i]),Y[j]-WALL*Math.abs(track.bank[j]))-.25;
        for(let z=Math.floor(Math.min(...zs));z<=Math.ceil(Math.max(...zs));z++){
          for(let x=Math.floor(Math.min(...xs));x<=Math.ceil(Math.max(...xs));x++){
            ceiling[z*W+x]=Math.min(ceiling[z*W+x],h);
          }
        }
      }
      {
        const pos = [], col = [], uv = [], idx = [];
        const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
        const STONE = [0.62, 0.57, 0.48], GREEN = [0.27, 0.39, 0.21], ROCK = [0.74, 0.70, 0.60], PAVE = [0.47, 0.47, 0.48], BED = [0.10, 0.30, 0.36], SHORE = [0.80, 0.76, 0.66];
        for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
          const x = x0 + i * cell, z = z0 + j * cell, nn = near(x, z), d = nn.d;
          const h = Math.min(heightAt(x, z, nn), ceiling[j*W+i]);
          pos.push(x, h, z); uv.push(i / nx, j / nz); hv[j * W + i] = h;
          const dsh = seaSD(x, z), under = h < -0.2;
          let c;
          if (under) c = mix(SHORE, BED, ss((-0.2 - h) / 3));
          else {
            const rk = Math.hypot(x - rockC[0], z - rockC[1]) / rockR;
            c = mix(STONE, GREEN, ss((vnoise(x / 70 + 4, z / 70) - 0.42) / 0.3) * ss((d - (WALL + 24)) / 90) * 0.85);
            c = mix(c, ROCK, Math.max(ss((h - 60) / 45) * 0.55, rk < 1 ? ss(1 - rk) * 0.9 : 0));
            c = mix(c, SHORE, (1 - ss((-dsh) / 16)) * (dsh > -16 ? 1 : 0));
            c = mix(c, PAVE, 1 - ss((d - (WALL + 7)) / 14));
          }
          col.push(c[0], c[1], c[2]);
        }
        for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; idx.push(a, c, b, b, c, d); }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        geo.setIndex(idx); geo.computeVertexNormals();
        const detail = tex(256, 256, speckle('#e8e8e8', 2600, 'rgba(255,255,255,.2)', 'rgba(0,0,0,.14)', 3), 150, 150);
        const mat = new THREE.MeshLambertMaterial({ map: detail, vertexColors: true });
        added.push(terrainMesh(ctx,geo,mat,nx,nz,cell));
      }
      const surfaceAt = (x, z) => {
        const fi = (x - x0) / cell, fj = (z - z0) / cell, i = Math.max(0, Math.min(nx - 1, Math.floor(fi))), j = Math.max(0, Math.min(nz - 1, Math.floor(fj)));
        const u = Math.max(0, Math.min(1, fi - i)), v = Math.max(0, Math.min(1, fj - j));
        const ha = hv[j * W + i], hb = hv[j * W + i + 1], hc = hv[(j + 1) * W + i], hd = hv[(j + 1) * W + i + 1];
        return u + v <= 1 ? ha + (hb - ha) * u + (hc - ha) * v : hd + (hc - hd) * (1 - u) + (hb - hd) * (1 - v);
      };
      const terr = { heightAt, surfaceAt, nearest: near, inWater, inSea: (x, z, m) => inWater(x, z, m) };

      // ---- Water: one polygon (harbour + open sea), animated; stops at the shoreline so no blue shows through land --
      {
        const shp = new THREE.Shape(); seaW.forEach((p, k) => k ? shp.lineTo(p[0], -p[1]) : shp.moveTo(p[0], -p[1]));
        const wgeo = new THREE.ShapeGeometry(shp); wgeo.rotateX(-Math.PI / 2);
        const waterTex = tex(256, 256, (g, w, h) => {
          g.fillStyle = '#2a9bc2'; g.fillRect(0, 0, w, h);
          for (let i = 0; i < 140; i++) { g.fillStyle = rand() < 0.5 ? 'rgba(210,240,255,.22)' : 'rgba(10,80,130,.2)'; g.fillRect(rand() * w, rand() * h, 8 + rand() * 20, 1 + rand() * 3); }
        }, 1, 1);
        waterTex.repeat.set(1 / 60, 1 / 60);
        const wmat = new THREE.MeshPhongMaterial({ map: waterTex, color: 0x9fd8ee, specular: 0xffffff, shininess: 55, side: THREE.DoubleSide });
        const wm = new THREE.Mesh(wgeo, wmat); wm.position.y = -0.05; scene.add(wm); added.push(wm); disposeList.push(wgeo, wmat);
        onTick(dt => { waterTex.offset.x += dt * 0.0004; waterTex.offset.y += dt * 0.00025; });
      }

      // ---- Quay walls: stone face wherever the road runs along open water (Quai Antoine / Piscine / Rascasse) -----
      {
        const quay = [];
        for (let i = 0; i < N; i += 2) {
          if (tunnelK(i) >= 0) continue;
          const j = (i + 2) % N, sl = Math.hypot(P[j][0] - P[i][0], P[j][1] - P[i][1]) + 0.8;
          for (const side of [-1, 1]) {
            const p = at(i, side * (WALL + 7)); if (!inWater(p[0], p[1], 0)) continue;
            const q = at(i, side * (WALL + 3.0));
            quay.push({ x: q[0], y: (Y[i] - 0.1 - 3.4) / 2, z: q[1], sx: sl, sy: Y[i] + 3.3, sz: 1.3, r: -T[i], c: 0xd9d1c0 });
          }
        }
        if (quay.length) added.push(instanced(unit(), L(0xffffff), quay, false));
      }

      // ---- Placement helpers (everything lands on real ground, clear of road, water and other buildings) ---------
      const taken = [];                                              // [x, z, radius]
      const free = (x, z, r) => { for (const q of taken) if (Math.hypot(q[0] - x, q[1] - z) < q[2] + r) return false; return true; };
      const footRange = (x, z, r) => { let lo = 1e9, hi = -1e9; for (let k = 0; k < 9; k++) { const a = k * 0.7854, rr = k ? r * 0.75 : 0, h = surfaceAt(x + Math.cos(a) * rr, z + Math.sin(a) * rr); if (h < lo) lo = h; if (h > hi) hi = h; } return [lo, hi]; };
      const tryPlace = (px, py, r, fn, maxRing = 24) => {
        const [bx, bz] = pxW(px, py), step = Math.max(6, r * 0.4);
        for (let ring = 0; ring <= maxRing; ring++) {
          const cnt = ring ? 8 * ring : 1;
          for (let a = 0; a < cnt; a++) {
            const ang = a / cnt * 6.2832 + ring, x = bx + Math.cos(ang) * ring * step, z = bz + Math.sin(ang) * ring * step, nn = near(x, z);
            if (nn.d < WALL + r + 4 || inWater(x, z, r * 0.7, nn) || (tunnelK(nn.i) >= 0 && nn.d < TR + r + 12) || !free(x, z, r)) continue;
            const [lo, hi] = footRange(x, z, r); if (lo < -0.3 || hi - lo > 9) continue;
            taken.push([x, z, r]); fn(x, z, nn, lo, hi); return true;
          }
        }
        return false;
      };
      const yawToRoad = (x, z, nn) => Math.atan2(P[nn.i][0] - x, P[nn.i][1] - z);
      const gardenSpots = [];                                        // palms / pines planted at landmark gardens

      // Keep the original parts through reflection collection. Their source
      // dimensions are used for the wet road's building silhouettes.
      const masonry = new THREE.MeshLambertMaterial({vertexColors:true});
      const landmarks = [];
      ctx.landmarks = {groups:landmarks,material:masonry};
      disposeList.push(masonry);
      const newLM = (x, y, z, yaw) => {
        const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = yaw; scene.add(g); added.push(g);
        landmarks.push(g);
        const boxes = [], c = Math.cos(yaw), s = Math.sin(yaw);
        return {
          g,
          box(col, cx, cy, cz, sx, sy, sz) { boxes.push([cx, cy, cz, sx, sy, sz, 0, col]); },
          add(geo, mat, px, py, pz, rx, ry, rz) { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); if (rx) m.rotation.x = rx; if (ry) m.rotation.y = ry; if (rz) m.rotation.z = rz; g.add(m); disposeList.push(geo); return m; },
          toW(lx, lz) { return [x + lx * c + lz * s, z - lx * s + lz * c]; },
          done() {
            if (!boxes.length) return;
            const geo = mergeBoxes(THREE, boxes, true);
            g.add(new THREE.Mesh(geo, masonry)); disposeList.push(geo);
          }
        };
      };
      const landmark = (px, py, r, build) => tryPlace(px, py, r, (x, z, nn, lo, hi) => {
        const lm = newLM(x, lo - 0.2, z, yawToRoad(x, z, nn)), y0 = hi - lo;
        lm.box(0xcfc7b4, 0, y0 / 2 - 1.8, 0, r * 1.7, y0 + 3.6, r * 1.7);      // podium hides any slope under the footprint
        build(lm, y0, r); lm.done();
      });

      // ---- Textures -----------------------------------------------------------------------------------------------
      const signTex = (text, bg, fg, w = 256, h = 64, stripe) => tex(w, h, (g, Wd, Ht) => {
        g.fillStyle = bg; g.fillRect(0, 0, Wd, Ht);
        if (stripe) { g.fillStyle = stripe; g.fillRect(0, Ht - 8, Wd, 8); }
        g.fillStyle = fg; g.font = 'bold ' + Math.floor(Ht * 0.52) + 'px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, Wd / 2, Ht / 2 - (stripe ? 3 : 0));
      }, 1, 1);
      // White base so per-instance tints work. rows = floors, so window size stays right for each height class
      const windows = new WeakMap();
      const mkFacade = (rows, cols, style) => {
        const facade = tex(256, 512, (g, w, h) => {
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
        const cw = w / cols, rh = h / rows;
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
          const x = c * cw + cw * 0.2, y = r * rh + rh * 0.2, ww = cw * 0.6;
          if (style === 'belle') {
            g.fillStyle = 'rgba(38,52,72,.86)'; g.fillRect(x, y - rh * 0.02, ww, rh * 0.66);
            g.fillStyle = 'rgba(78,118,92,.8)'; g.fillRect(x - cw * 0.14, y - rh * 0.02, cw * 0.12, rh * 0.66); g.fillRect(x + ww + cw * 0.02, y - rh * 0.02, cw * 0.12, rh * 0.66);
            g.fillStyle = 'rgba(70,58,46,.42)'; g.fillRect(x - cw * 0.14, y + rh * 0.66, ww + cw * 0.3, rh * 0.06);
          } else if (style === 'glass') {
            g.fillStyle = 'rgba(40,70,100,.7)'; g.fillRect(c * cw, r * rh + rh * 0.08, cw, rh * 0.74);
            g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(c * cw, r * rh + rh * 0.82, cw, rh * 0.1);
          } else {
            g.fillStyle = 'rgba(38,52,72,.84)'; g.fillRect(x, y, ww, rh * 0.52);
            g.fillStyle = 'rgba(90,86,80,.4)'; g.fillRect(c * cw + cw * 0.04, y + rh * 0.56, cw * 0.92, rh * 0.09);
            if (rand() < 0.2) { g.fillStyle = rand() < 0.5 ? 'rgba(40,92,160,.88)' : 'rgba(176,52,42,.88)'; g.fillRect(x - cw * 0.05, y - rh * 0.07, ww + cw * 0.1, rh * 0.15); }
          }
        }
        for(let j=0;j<rows;j++){
          const y=(j+.76)*rh;
          const shade=g.createLinearGradient(0,y,0,y+rh*.28);
          shade.addColorStop(0,'rgba(24,22,27,.56)');shade.addColorStop(1,'rgba(30,27,25,0)');
          g.fillStyle=shade;g.fillRect(0,y,w,rh*.28);
          g.fillStyle='rgba(238,241,242,.72)';g.fillRect(0,y-rh*.04,w,rh*.045);
          for(let i=0;i<cols;i++){
            const x=(i+.2)*cw;
            g.fillStyle='rgba(220,234,246,.24)';g.fillRect(x,y-.55*rh,.56*cw,.18*rh);
            g.fillStyle='rgba(23,32,43,.74)';g.fillRect(x+.3*cw,y-.54*rh,1.5,.5*rh);
            if(style!=='glass'){
              g.fillRect(x-.14*cw,y-.19*rh,.88*cw,1.4);
              for(let k=0;k<8;k++)g.fillRect(x+(.117*k-.1)*cw,y-.19*rh,1,.17*rh);
            }
          }
        }
        g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(0, 0, w, 3); g.fillRect(0, h - 9, w, 9);
      }, 1, 1);
        if(ctx.night)windows.set(facade,tex(256,512,(g,w,h)=>{
          const cw=w/cols,rh=h/rows;
          g.fillStyle='#000';g.fillRect(0,0,w,h);
          for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
            const seed=(r*47+c*97+r*c*13+rows*53)%113;
            if(seed<(r===rows-1?19:54))continue;
            const x=(c+.2)*cw,y=(r+.2)*rh;
            g.fillStyle=['#ffd69b','#abd3ea','#f29a4e','#ffe7c3','#d4d8bf'][seed%5];
            g.globalAlpha=.34+.62*((seed*17)%23)/23;
            g.fillRect(x,y,.59*cw,.51*rh);
            g.globalAlpha=.11;g.fillRect(x-.13*cw,y-.09*rh,.86*cw,.79*rh);
            g.fillStyle='#000';g.globalAlpha=.8;g.fillRect(x+cw*.36,y,1.4,.54*rh);
          }
        },1,1));
        return facade;
      };
      const texMat = (map, color) => {
        const m = new THREE.MeshLambertMaterial({map,color:color??0xffffff});
        if(windows.has(map)){m.emissiveMap=windows.get(map);m.emissive.setHex(0xffffff)}
        disposeList.push(m);return m;
      };
      const facBox = (lm, map, color, cx, cy, cz, sx, sy, sz) => lm.add(new THREE.BoxGeometry(sx, sy, sz), texMat(map, color), cx, cy, cz);

      let oldTown = () => {}, flushTown = () => {}, genTown = () => {};
      // ---- Hillside town: street-aligned blocks in three height classes, each with its own floor count ------------
      {
        const fLow = texMat(mkFacade(5, 4, 'belle')), fMid = texMat(mkFacade(9, 4, 'modern')), fHigh = texMat(mkFacade(16, 4, 'modern')), fGlass = texMat(mkFacade(18, 5, 'glass'));
        const tones = [0xefe2c4, 0xe6c88a, 0xf0b894, 0xe9d3b5, 0xf3ead8, 0xd9a981, 0xe8c3a0, 0xd8cfc0, 0xf2ddb0, 0xe9b9a0];
        const pastel = [0xf2c9a0, 0xe9b6a4, 0xf0dca0, 0xd7cfa8, 0xe8cfc0, 0xf6e6c8, 0xdfa98a];
        const glassCols = [0xb9cde0, 0xa9c0d6, 0xc7d6e2];
        const bLow = [], bMid = [], bHigh = [], bGlass = [], roofPitch = [], roofFlat = [];
        const addBlock = (x, z, w, d, r, lo, hi, hg, belle, col) => {
          const base = lo - 0.8, top = hi + hg, it = { x, y: (base + top) / 2, z, sx: w, sy: top - base, sz: d, r, c: col };
          (belle || hg < 21 ? bLow : hg < 40 ? bMid : (rand() < 0.3 ? bGlass : bHigh)).push(it);
          if (belle || hg < 21) {
            const ridgeX = rand() < 0.5;
            roofPitch.push(ridgeX ? { x, y: top, z, sx: d + 0.8, sy: 2.4 + rand() * 1.4, sz: w + 0.8, r: r + Math.PI / 2, c: 0xb5532f } : { x, y: top, z, sx: w + 0.8, sy: 2.4 + rand() * 1.4, sz: d + 0.8, r, c: rand() < 0.8 ? 0xb5532f : 0xa84a2a });
          } else roofFlat.push({ x, y: top + 0.45, z, sx: w + 1.0, sy: 0.9, sz: d + 1.0, r, c: rand() < 0.5 ? 0x9a9a98 : 0xcfc8b8 });
        };
        const nBlocks = HI ? 620 : 390, bx0 = track.BX[0] - 300, bx1 = track.BX[1] + 300, bz0 = track.BZ[0] - 330, bz1 = track.BZ[1] + 300;
        genTown = () => {
          // Apartment terraces above the tunnel behind the Fairmont turn.
          // The portal roof remains clear even where the road doubles back.
          const i=track.station(1330);
          for(let j=-5;j<=6;j++){
            const depth=145+Math.abs(j%3)*14;
            const [a,b]=at(i,j*21);
            const x=a+Math.cos(T[i])*depth,z=b+Math.sin(T[i])*depth;
            if(near(x,z).d<28||inWater(x,z,4))continue;
            const h=surfaceAt(x,z);
            taken.push([x,z,14]);
            addBlock(x,z,19,18,-T[i],Math.min(h,-1),Math.max(h,11),26+(j*7+40)%32,false,tones[(j+5)%5]);
          }
          let tries = 0, made = 0;
          while (made < nBlocks && tries++ < 26000) {
            const x = bx0 + rand() * (bx1 - bx0), z = bz0 + rand() * (bz1 - bz0);
            const w = 12 + rand() * 14, d = 12 + rand() * 12, rad = Math.hypot(w, d) / 2;
            const nn = near(x, z);
            if (nn.d < WALL + rad + 6 || nn.d > 270) continue;
            { const qq = w2px(x, z); if (qq[0] > 165 && qq[0] < 265 && qq[1] > 118 && qq[1] < 262) continue; }   // keep the Piscine quay / standing area open
            if (inWater(x, z, 24, nn) || !free(x, z, rad + 1.5)) continue;
            if (tunnelK(nn.i) >= 0 && nn.d < TR + 26 + rad) continue;
            const r = -T[nn.i] + (rand() < 0.2 ? 0.35 : 0), cr = Math.cos(r), sr = Math.sin(r);
            let lo = 1e9, hi = -1e9;
            for (const [cx, cz] of [[0, 0], [w / 2, d / 2], [-w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]]) { const h = surfaceAt(x + cx * cr + cz * sr, z - cx * sr + cz * cr); lo = Math.min(lo, h); hi = Math.max(hi, h); }
            if (lo < -0.3 || hi - lo > 14) continue;
            const q = w2px(x, z), belle = Math.hypot(q[0] - 505, q[1] - 112) < 120, northF = ss((120 - q[1]) / 200);
            let hg = belle ? 11 + rand() * 9 : 10 + rand() * 16 + ss((hi - nn.y) / 55) * 14;
            if (!belle && rand() < 0.07 + 0.1 * northF) hg += 22 + rand() * 32;
            taken.push([x, z, rad]); made++;
            addBlock(x, z, w, d, r, lo, hi, hg, belle, belle ? tones[(rand() * 5) | 0] : (hg > 40 && rand() < 0.35 ? glassCols[(rand() * 3) | 0] : tones[(rand() * tones.length) | 0]));
          }
        };
        // Old town on the Rock (built after the Palace so it keeps clear of it)
        oldTown = () => {
          let tries = 0, made = 0; const want = HI ? 46 : 24;
          while (made < want && tries++ < 4000) {
            const a = rand() * 6.283, rr = Math.sqrt(rand()) * rockR * 0.62, x = rockC[0] + Math.cos(a) * rr, z = rockC[1] + Math.sin(a) * rr, w = 8 + rand() * 7, d = 8 + rand() * 6, rad = Math.hypot(w, d) / 2;
            const nn = near(x, z); if (nn.d < WALL + 12 + rad || inWater(x, z, 10, nn) || !free(x, z, rad + 1)) continue;
            const r = rand() * 1.4, [lo, hi] = footRangeRot(x, z, w, d, r); if (lo < 3 || hi - lo > 7) continue;
            taken.push([x, z, rad]); made++; addBlock(x, z, w, d, r, lo, hi, 7 + rand() * 7, true, pastel[(rand() * pastel.length) | 0]);
          }
        };
        flushTown = () => {
          genTown();
          const put = (geo, mat, arr) => { if (arr.length) added.push(instanced(geo, mat, arr, false)); };
          put(unit(), fLow, bLow); put(unit(), fMid, bMid); put(unit(), fHigh, bHigh); put(unit(), fGlass, bGlass);
          const pg = mcPrism(THREE, 1, 1, 1); disposeList.push(pg);
          put(pg, L(0xffffff), roofPitch); put(unit(), L(0xffffff), roofFlat);
        };
      }
      function footRangeRot(x, z, w, d, r) {
        const cr = Math.cos(r), sr = Math.sin(r); let lo = 1e9, hi = -1e9;
        for (const [cx, cz] of [[0, 0], [w / 2, d / 2], [-w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]]) { const h = surfaceAt(x + cx * cr + cz * sr, z - cx * sr + cz * cr); lo = Math.min(lo, h); hi = Math.max(hi, h); }
        return [lo, hi];
      }

      // ---- Landmarks (priority: Casino hill, then Rock, Piscine, Rascasse, Tabac, terraces) ------------------------
      const COPPER = 0x5aa592, CREAM = 0xefe3c8, STONE = 0xd8cfbb, GOLD = 0xc9a24a, OCHRE = 0xe6c39a;
      const crenel = (lm, col, cx, cy, cz, w, d, n) => { for (let k = 0; k < n; k++) lm.box(col, cx - w / 2 + (k + 0.5) * w / n, cy, cz, w / n * 0.55, 1.4, d); };
      const dome = (lm, r, x, y, z, col) => lm.add(new THREE.SphereGeometry(r, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), L(col), x, y, z);
      const belleHP = mkFacade(7, 12, 'belle'), belleSm = mkFacade(4, 6, 'belle');
      const archTex = tex(256, 64, (g, w, h) => {
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
        for (let k = 0; k < 11; k++) {
          const x = 10 + k * 22; g.fillStyle = 'rgba(40,55,75,.85)'; g.fillRect(x, 22, 12, 34); g.beginPath(); g.arc(x + 6, 22, 6, Math.PI, 0); g.fill();
          g.fillStyle = 'rgba(120,100,80,.5)'; g.fillRect(x - 3, 8, 2, 50); g.fillRect(x + 13, 8, 2, 50);
        }
        g.fillStyle = 'rgba(120,100,80,.5)'; g.fillRect(0, 4, w, 3); g.fillRect(0, 58, w, 4);
      }, 1, 1);
      const flagMonaco = tex(64, 32, (g, w, h) => { g.fillStyle = '#d61f1f'; g.fillRect(0, 0, w, h / 2); g.fillStyle = '#ffffff'; g.fillRect(0, h / 2, w, h / 2); }, 1, 1);
      const flagMat = new THREE.MeshLambertMaterial({ map: flagMonaco, side: THREE.DoubleSide }); disposeList.push(flagMat);

      safe('Casino de Monte-Carlo', () => landmark(505, 112, 32, (lm, y0) => {
        const zb = -9;                                                  // building sits at the back of the podium, gardens in front
        lm.box(CREAM, 0, y0 + 7.5, zb, 56, 15, 24); lm.box(CREAM, 0, y0 + 19, zb - 1, 44, 8, 18); lm.box(CREAM, 0, y0 + 11.5, zb + 13.5, 18, 23, 4);
        lm.box(STONE, 0, y0 + 0.9, zb + 19, 60, 1.8, 7); lm.box(STONE, 0, y0 + 15.4, zb, 58, 0.8, 26); lm.box(STONE, 0, y0 + 23.2, zb + 13.5, 20, 0.8, 6);
        for (let k = -27; k <= 27; k += 3) lm.box(STONE, k, y0 + 16.4, zb + 12.4, 0.8, 1.7, 0.8);
        lm.box(STONE, 0, y0 + 17.2, zb + 12.4, 56, 0.4, 0.5); lm.box(0x7fb4c4, 0, y0 + 6.8, zb + 18.4, 12, 0.5, 4.4);
        for (const s of [-24, 24]) { lm.box(CREAM, s, y0 + 17.5, zb, 9, 35, 9); lm.box(STONE, s, y0 + 35.3, zb, 10.8, 0.9, 10.8); lm.box(STONE, s, y0 + 20, zb + 4.8, 3, 7, 1); dome(lm, 5.4, s, y0 + 35.7, zb, COPPER); lm.add(new THREE.CylinderGeometry(0.9, 1.2, 3.4, 8), L(CREAM), s, y0 + 41.6, zb); lm.add(new THREE.ConeGeometry(0.9, 4, 8), L(GOLD), s, y0 + 45.2, zb); }
        lm.add(mcPrism(THREE, 18, 6, 5), L(CREAM), 0, y0 + 23.6, zb + 13.5);
        lm.add(new THREE.PlaneGeometry(56, 14), texMat(archTex, 0xf3ead6), 0, y0 + 7.5, zb + 12.06);
        lm.add(new THREE.PlaneGeometry(52, 12), L(0x5f9a4a), 0, y0 + 0.2, zb + 29, -Math.PI / 2);   // Place du Casino lawn
        lm.add(new THREE.CylinderGeometry(4.2, 4.2, 0.9, 20), L(0xe8e2d2), 0, y0 + 0.6, zb + 28);
        lm.add(new THREE.CylinderGeometry(3.4, 3.4, 0.95, 20), L(0x4fb4d0), 0, y0 + 0.65, zb + 28);
        for (const [lx, lz] of [[-20, 25], [20, 25], [-12, 33], [12, 33], [-26, 30], [26, 30]]) gardenSpots.push(lm.toW(lx, lz));
      }));
      safe('Hotel de Paris', () => landmark(466, 132, 32, (lm, y0) => {
        facBox(lm, belleHP, 0xf1e8d2, 0, y0 + 12, 0, 48, 24, 22); facBox(lm, belleSm, 0xf1e8d2, -30, y0 + 9, 2, 14, 18, 18); facBox(lm, belleSm, 0xf1e8d2, 30, y0 + 9, 2, 14, 18, 18);
        lm.add(mcPrism(THREE, 24, 8, 50), L(0x6a9a88), 0, y0 + 24, 0, 0, Math.PI / 2);
        for (const dx of [-12, 0, 12]) lm.box(0x7a9a90, dx, y0 + 27, 0, 3, 3, 3);
        lm.box(GOLD, 0, y0 + 5.2, 12.5, 14, 0.8, 5); for (const dx of [-6, -2, 2, 6]) lm.box(STONE, dx, y0 + 2.6, 14.2, 0.9, 5.2, 0.9);
        lm.box(STONE, 0, y0 + 24.2, 0, 50, 0.8, 23);
      }));
      safe('Cafe de Paris', () => landmark(522, 94, 16, (lm, y0) => {
        lm.box(0xf4efe4, 0, y0 + 5, -4, 26, 10, 10); lm.box(0xd61f1f, 0, y0 + 6.2, 3.4, 26, 0.6, 5);
        for (const dx of [-9, -3, 3, 9]) { lm.box(0xf5f5f5, dx, y0 + 2.6, 8, 0.4, 2.6, 0.4); lm.add(new THREE.ConeGeometry(2.1, 0.9, 8), L(dx % 6 ? 0xd61f1f : 0xf5f5f5), dx, y0 + 3.2, 8); }
        lm.add(new THREE.PlaneGeometry(14, 3), texMat(signTex('CAFE DE PARIS', '#7a1018', '#f3e3a3', 256, 64), 0xffffff), 0, y0 + 8.4, 1.05);
      }));
      safe('Hotel Hermitage', () => landmark(440, 96, 24, (lm, y0) => {
        facBox(lm, belleHP, 0xf3e9d3, 0, y0 + 14, 0, 38, 28, 20); lm.box(STONE, 0, y0 + 28.4, 0, 40, 0.8, 22);
        lm.add(new THREE.SphereGeometry(8, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x9fd0e0 }), 0, y0 + 28.8, 0);
        lm.add(new THREE.CylinderGeometry(8.2, 8.2, 1, 16), L(0xf5f5f5), 0, y0 + 28.8, 0);
      }));
      safe('Fairmont Monte Carlo', () => landmark(634, 126, 26, (lm, y0) => {
        facBox(lm, mkFacade(12, 5, 'modern'), 0xf0e6d2, 0, y0 + 24, 0, 30, 48, 20); facBox(lm, mkFacade(5, 8, 'modern'), 0xe9dcc2, -4, y0 + 9.5, 7, 44, 19, 22);
        lm.box(0xb5532f, 0, y0 + 48.6, 0, 31, 1.2, 21); lm.box(0xd61f1f, 0, y0 + 19.4, 18.2, 44, 0.8, 0.6);
        lm.add(new THREE.PlaneGeometry(18, 3), texMat(signTex('FAIRMONT', '#f3ead8', '#7a1018', 256, 48), 0xffffff), 0, y0 + 44, 10.06);
      }));
      safe('Hospitality terraces', () => {
        for (const [px, py, nm] of [[210, 36, 'CARAVELLES'], [323, 36, 'BEAU RIVAGE']]) landmark(px, py, 17, (lm, y0) => {
          lm.box(0xf6f6f6, 0, y0 + 4, 0, 26, 8, 14); lm.box(0xf6f6f6, 0, y0 + 10, 0, 22, 4, 12); lm.box(0xd61f1f, 0, y0 + 8.4, 7.6, 26, 0.6, 3.4); lm.box(0xd61f1f, 0, y0 + 12.2, 6.8, 22, 0.5, 2.4);
          lm.add(new THREE.PlaneGeometry(14, 2.4), texMat(signTex(nm + ' TERRACE', '#ffffff', '#b01c24', 256, 48), 0xffffff), 0, y0 + 5, 7.06);
        });
      });
      safe('Tabac', () => landmark(256, 82, 12, (lm, y0) => {
        lm.box(0xe9d3b5, 0, y0 + 6, 0, 16, 12, 14); lm.box(0xb5532f, 0, y0 + 12.5, 0, 17, 1.2, 15);
        lm.add(new THREE.PlaneGeometry(9, 2.4), texMat(signTex('TABAC', '#d61f1f', '#ffffff', 192, 48), 0xffffff), 0, y0 + 4.6, 7.06);
      }));
      safe('La Rascasse', () => landmark(160, 270, 14, (lm, y0) => {
        lm.box(0xe9d3a0, 0, y0 + 5, 0, 20, 10, 14); lm.box(0xb5532f, 0, y0 + 10.4, 0, 21, 1, 15); lm.box(0xd61f1f, 0, y0 + 5.8, 8.2, 20, 0.5, 3.4);
        lm.add(new THREE.PlaneGeometry(12, 2.2), texMat(signTex('LA RASCASSE', '#f6efe0', '#a01820', 256, 48), 0xffffff), 0, y0 + 7.6, 7.06);
      }));
      safe('Stade Nautique Rainier III', () => landmark(240, 178, 32, (lm, y0) => {
        const poolTex = tex(128, 64, (g, w, h) => { g.fillStyle = '#18b6cc'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.55)'; for (let k = 1; k < 8; k++) g.fillRect(0, k * h / 8 - 1, w, 2); g.fillStyle = 'rgba(0,70,110,.25)'; g.fillRect(0, 0, w, 4); }, 1, 1);
        lm.box(0xf0eee8, 0, y0 + 0.3, 0, 64, 0.6, 36);
        lm.add(new THREE.PlaneGeometry(52, 24), new THREE.MeshLambertMaterial({ map: poolTex }), 0, y0 + 0.7, 2, -Math.PI / 2);
        lm.add(new THREE.CylinderGeometry(6.2, 6.6, 18, 18), L(0xf4f4f2), 22, y0 + 9.3, -10);
        const ringTex = tex(128, 16, (g, w, h) => { for (let k = 0; k < 16; k++) { g.fillStyle = k % 2 ? '#f4f4f4' : '#d61f1f'; g.fillRect(k * 8, 0, 8, h); } }, 1, 1);
        lm.add(new THREE.CylinderGeometry(7.6, 7.6, 3.2, 18), new THREE.MeshLambertMaterial({ map: ringTex }), 22, y0 + 17.2, -10);
        lm.add(new THREE.CylinderGeometry(6, 6, 3, 18), new THREE.MeshLambertMaterial({ color: 0x6a8da6 }), 22, y0 + 20, -10);
        for (let k = 0; k < 8; k++) lm.box(0xe7e3d8, -20 + k * 5.5, y0 + 1.1, 15, 3.4, 0.8, 1.2);
      }));
      safe('Prince\'s Palace + old town', () => {
        landmark(118, 282, 34, (lm, y0) => {
          lm.box(OCHRE, 0, y0 + 8, 0, 54, 16, 28); lm.box(0xcb8f72, 0, y0 + 16.6, 0, 56, 1.4, 30); lm.box(OCHRE, -20, y0 + 22, -10, 10, 28, 10); lm.box(OCHRE, 22, y0 + 11, 12, 12, 22, 10);
          crenel(lm, STONE, -20, y0 + 36.4, -10, 11, 11, 6); crenel(lm, STONE, 0, y0 + 17.8, 14.4, 54, 1, 16);
          lm.add(new THREE.ConeGeometry(5.2, 9, 12), L(0xb5532f), 22, y0 + 26.5, 12); lm.add(new THREE.CylinderGeometry(4.8, 5.2, 22, 12), L(OCHRE), 22, y0 + 11, 12);
          lm.box(0xd9c19a, 0, y0 + 2, 22, 70, 4, 3); lm.box(0xd9c19a, 33, y0 + 2, 4, 3, 4, 40);
          lm.add(new THREE.CylinderGeometry(0.2, 0.2, 14, 6), L(0xdddddd), -20, y0 + 43, -10); lm.add(new THREE.PlaneGeometry(5, 3), flagMat, -17.5, y0 + 48, -10);
        });
        landmark(138, 304, 15, (lm, y0) => {
          lm.box(0xf4efe0, 0, y0 + 8, 0, 20, 16, 30); lm.add(mcPrism(THREE, 20, 7, 30), L(0xc8b9a0), 0, y0 + 16, 0); lm.box(0xf4efe0, 0, y0 + 14, 16, 7, 28, 7); lm.add(mcPrism(THREE, 7, 5, 7), L(0xb5532f), 0, y0 + 28, 16);
        });
        oldTown();
      });
      safe('Giant TV screens', () => {
        const scrTex = tex(256, 128, (g, w, h) => {
          g.fillStyle = '#0a0d12'; g.fillRect(0, 0, w, h); g.fillStyle = '#d61f1f'; g.fillRect(0, 0, w, 14);
          g.fillStyle = '#fff'; g.font = 'bold 11px Arial, sans-serif'; g.textBaseline = 'middle'; g.fillText('LAP 1/78', 8, 7);
          const cols = ['#d61f1f', '#1c3f94', '#f58020', '#00a19b', '#2f9e44', '#e8e8e8', '#6a4fb3', '#d6a800'];
          for (let k = 0; k < 18; k++) { g.fillStyle = cols[k % 8]; g.fillRect(6, 20 + k * 5.6, 5, 4); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(14, 21 + k * 5.6, 28 + (k % 3) * 6, 2); }
          g.fillStyle = '#5a7a9a'; g.fillRect(80, 24, 160, 90); g.fillStyle = '#7a7f85'; g.fillRect(80, 70, 160, 14); g.fillStyle = '#fff'; g.fillRect(150, 70, 2, 14);
        }, 1, 1), scrMat = new THREE.MeshBasicMaterial({ map: scrTex }), boardMat = new THREE.MeshBasicMaterial({ map: signTex('ApexGP', '#0d3b7a', '#ffffff', 256, 48) });
        disposeList.push(scrMat, boardMat);
        for (const [px, py] of [[252, 88], [200, 125], [238, 118], [200, 170], [150, 228], [186, 270], [550, 100], [330, 110]]) tryPlace(px, py, 9, (x, z, nn, lo) => {
          const lm = newLM(x, lo, z, yawToRoad(x, z, nn));
          lm.box(0x2a2d33, -7.5, 4.2, 0, 0.8, 8.4, 0.8); lm.box(0x2a2d33, 7.5, 4.2, 0, 0.8, 8.4, 0.8); lm.box(0x15171b, 0, 8.4, 0, 17, 10, 1.2);
          lm.add(new THREE.PlaneGeometry(15.6, 8.6), scrMat, 0, 8.4, 0.65); lm.add(new THREE.PlaneGeometry(17, 2.8), boardMat, 0, 2.6, 0.62); lm.done();
        }, 10);
      });
      safe('Skyline towers', () => {
        const gT = mkFacade(30, 5, 'glass');
        for (const [px, py, h, w] of [[720, -50, 150, 17], [600, -95, 96, 15], [330, -115, 84, 15], [150, -60, 78, 14]]) tryPlace(px, py, w, (x, z, nn, lo) => {
          const lm = newLM(x, lo - 1.5, z, 0); facBox(lm, gT, 0xbcd0e2, 0, h / 2, 0, w, h, w); lm.box(0xdfe3e6, 0, h + 3, 0, w * 0.6, 6, w * 0.6); lm.box(0xdfe3e6, 0, h + 12, 0, 0.8, 14, 0.8); lm.done();
        }, 6);
      });
      flushTown();

      // ---- Port Hercule: pontoons, yachts (big, medium, sail), cruise ship -------------------------------------
      safe('Harbour', () => {
        const hc = pxW(440, 250), pd = dirW(Math.cos(0.58), Math.sin(0.58)), qd = [-pd[1], pd[0]];
        const yawP = -Math.atan2(pd[1], pd[0]), yawQ = -Math.atan2(qd[1], qd[0]);
        const hulls = [], cabins = [], fly = [], tops = [], masts = [], pontoons = [];
        const okAt = (x, z) => inHarbour(x, z) && near(x, z).d > WALL + 12;
        const hullCols = [0xf6f8fa, 0xf6f8fa, 0xf6f8fa, 0xf6f8fa, 0xefe6d2, 0x23324f, 0x1b1b1d];
        const skip = HI ? 0.22 : 0.5;
        for (let k = -6; k <= 6; k++) {
          const v0 = k * 100;
          for (let u = -600; u < 600; u += 12) { const x = hc[0] + pd[0] * u + qd[0] * v0, z = hc[1] + pd[1] * u + qd[1] * v0; if (okAt(x, z)) pontoons.push({ x, y: 0.15, z, sx: 12.4, sy: 0.5, sz: 2.2, r: yawP, c: 0xe8e4da }); }
          for (const sd of [-1, 1]) {
            let u = -600 + rand() * 10;
            while (u < 600) {
              const big = rand() < 0.07, len = big ? 40 + rand() * 6 : 14 + rand() * 22, beam = len * (0.26 + rand() * 0.05);
              const off = v0 + sd * (len / 2 + 2.4), cx = hc[0] + pd[0] * (u + beam / 2) + qd[0] * off, cz = hc[1] + pd[1] * (u + beam / 2) + qd[1] * off;
              u += beam + 1.2 + rand() * 1.8;
              if (rand() < skip || !okAt(cx, cz) || !okAt(cx + qd[0] * len / 2, cz + qd[1] * len / 2) || !okAt(cx - qd[0] * len / 2, cz - qd[1] * len / 2)) continue;
              const c = hullCols[(rand() * hullCols.length) | 0], sail = !big && len < 26 && rand() < 0.4;
              hulls.push({ x: cx, y: 0.4, z: cz, sx: len, sy: 1.8, sz: beam, r: yawQ, c });
              if (sail) { masts.push({ x: cx, y: 1.2 + len * 0.45, z: cz, sx: 0.16, sy: len * 0.95, sz: 0.16, c: 0xdadfe4 }); continue; }
              cabins.push({ x: cx - qd[0] * len * 0.06, y: 2.05, z: cz - qd[1] * len * 0.06, sx: len * 0.52, sy: 1.4, sz: beam * 0.74, r: yawQ, c: 0xe9eef2 });
              if (len > 24) fly.push({ x: cx - qd[0] * len * 0.1, y: 3.35, z: cz - qd[1] * len * 0.1, sx: len * 0.3, sy: 1.2, sz: beam * 0.58, r: yawQ, c: 0xf4f6f8 });
              if (big) { tops.push({ x: cx - qd[0] * len * 0.12, y: 4.6, z: cz - qd[1] * len * 0.12, sx: len * 0.18, sy: 1.1, sz: beam * 0.42, r: yawQ, c: 0xf8f9fa }); masts.push({ x: cx - qd[0] * len * 0.12, y: 7.2, z: cz - qd[1] * len * 0.12, sx: 0.14, sy: 4.6, sz: 0.14, c: 0x9aa4ad }); }
            }
          }
        }
        if (pontoons.length) added.push(instanced(unit(), L(0xffffff), pontoons, false));
        added.push(instanced(unit(), L(0xffffff), hulls, false));
        if (cabins.length) added.push(instanced(unit(), L(0xffffff), cabins, false));
        if (fly.length) added.push(instanced(unit(), L(0xffffff), fly, false));
        if (tops.length) added.push(instanced(unit(), L(0xffffff), tops, false));
        if (masts.length) added.push(instanced(new THREE.CylinderGeometry(1, 1, 1, 6), L(0xffffff), masts, false));
        // MSC-style cruise ship anchored off the harbour mouth
        const sp = pxW(800, 240), ship = newLM(sp[0], 0, sp[1], yawP);
        ship.box(0xf3f5f7, 0, 9, 0, 190, 18, 26); ship.box(0x1d3f7a, 0, 1.6, 0, 190.4, 3.2, 26.4);
        for (const [yy, ww, hh, xo] of [[23, 160, 10, 5], [31, 130, 7, 5], [37.5, 95, 6, 10]]) ship.box(0xf8f9fa, xo, yy, 0, ww, hh, yy < 30 ? 23 : yy < 35 ? 20 : 16);
        for (const yy of [11, 13.6, 23, 26, 31, 33.4]) ship.box(0x2a3f5a, yy < 20 ? 0 : 5, yy, 0, yy < 20 ? 188 : yy < 30 ? 158 : 128, 0.8, yy < 20 ? 26.3 : yy < 30 ? 23.3 : 20.3);
        ship.box(0xf8f9fa, -72, 25, 0, 14, 9, 22); ship.box(0x1d3f7a, 30, 46, 0, 16, 9, 10); ship.box(0xf3f5f7, 30, 51.4, 0, 17, 2, 11);
        for (let k = -4; k <= 4; k++) ship.box(0xf08a1c, 18 + k * 12, 17.4, 0, 6, 2, 26.6);
        ship.done();
      });

      // ---- Tunnel: ONE continuous dark half-tube following the road (portals lighter), sodium lights, buried under the hill ----
      safe('Tunnel', () => {
        const segs = 12, pos = [], col = [], idx = [];
        for (let k = 0; k <= span; k++) {
          const i = (iS + k) % N, portal = k < 2 || k > span - 2;
          for (let s = 0; s <= segs; s++) {
            const phi = Math.PI * s / segs, p = at(i, TR * Math.cos(phi));
            pos.push(p[0], Y[i] + TR * Math.sin(phi), p[1]);
            const c = portal ? [0.62, 0.58, 0.52] : [0.24, 0.23, 0.22]; col.push(c[0], c[1], c[2]);
          }
        }
        for (let k = 0; k < span; k++) for (let s = 0; s < segs; s++) { const a = k * (segs + 1) + s, b = a + 1, c = a + segs + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        g.setIndex(idx); g.computeVertexNormals();
        const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
        scene.add(m); added.push(m); disposeList.push(g, m.material);
        const lights = [];
        for (let k = 2; k < span - 1; k += 2) {
          const i = (iS + k) % N;
          for (const phi of [Math.PI * 0.3, Math.PI * 0.7]) { const p = at(i, Math.sign(Math.cos(phi))*9.1); lights.push({ x: p[0], y: Y[i]+8.31, z: p[1], r: -T[i], sx: 6.9, sy: 0.22, sz: 0.58 }); }
        }
        ctx.lamps=lights;
        if (lights.length) added.push(instanced(unit(), lam(0x838991,ctx.night?0xffd690:0xffdbab), lights, false));
        // Hill over the tunnel: its own half-ellipse shell (terrain stays untouched, so nothing can rise into the road).
        const ea = TR + 20, eb = TR + 8, mp = [], mc = [], mi = [], row = segs + 1;
        for (let k = 0; k <= span; k++) {
          const i = (iS + k) % N;
          for (let s2 = 0; s2 <= segs; s2++) {
            const phi = Math.PI * s2 / segs, p = at(i, ea * Math.cos(phi));
            mp.push(p[0], Y[i] + eb * Math.sin(phi) - 0.4 * (s2 === 0 || s2 === segs ? 1 : 0), p[1]);
            const t = Math.sin(phi), c1 = [0.45, 0.49, 0.34], c2 = [0.62, 0.58, 0.52];
            mc.push(c1[0] + (c2[0] - c1[0]) * (1 - t) * 0.5, c1[1] + (c2[1] - c1[1]) * (1 - t) * 0.5, c1[2] + (c2[2] - c1[2]) * (1 - t) * 0.5);
          }
        }
        for (let k = 0; k < span; k++) for (let s2 = 0; s2 < segs; s2++) { const a = k * row + s2, b = a + 1, c = a + row, d = c + 1; mi.push(a, b, c, b, d, c); }
        for (const [k, flip] of [[0, false], [span, true]]) {          // portal faces: ring between tube (TR) and mound (ea, eb)
          const i = (iS + k) % N, base = mp.length / 3;
          for (let s2 = 0; s2 <= segs; s2++) {
            const phi = Math.PI * s2 / segs, po = at(i, ea * Math.cos(phi)), pi2 = at(i, TR * Math.cos(phi));
            mp.push(po[0], Y[i] + eb * Math.sin(phi) - 0.4 * (s2 === 0 || s2 === segs ? 1 : 0), po[1], pi2[0], Y[i] + TR * Math.sin(phi), pi2[1]);
            mc.push(0.64, 0.60, 0.53, 0.64, 0.60, 0.53);
          }
          for (let s2 = 0; s2 < segs; s2++) { const o0i = base + s2 * 2, i0 = o0i + 1, o1 = o0i + 2, i1 = o0i + 3; if (flip) mi.push(o0i, i0, o1, o1, i0, i1); else mi.push(o0i, o1, i0, o1, i1, i0); }
        }
        const mg = new THREE.BufferGeometry();
        mg.setAttribute('position', new THREE.Float32BufferAttribute(mp, 3)); mg.setAttribute('color', new THREE.Float32BufferAttribute(mc, 3));
        mg.setIndex(mi); mg.computeVertexNormals();
        const mm = new THREE.Mesh(mg, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
        scene.add(mm); added.push(mm); disposeList.push(mg, mm.material);
      });

      addSponsorBoardsInst(ctx, added, [
        {text:'MONACO',bg:'#ac1731',fg:'#fff'},
        {text:'ApexGP',bg:'#101827',fg:'#fff',stripe:'#e53a48'}
      ], { every: 4, maxCurv: 1 / 40, w: 9, h: 1.3, y0: 1.2, skip: i => { const k = tunnelK(i); return k >= 0 || i < 12 || i > N - 12; } });

      // ---- Grandstands, placed from the lettered map: K M L T N P A1 X1 X2 V B C (+ extras) ------------------------
      const idxAt = (px, py, dir) => {
        const [tx, tz] = pxW(px, py), dv = dir ? dirW(dir[0], dir[1]) : null; let best = 1e18, bi = 0;
        for (let i = 0; i < N; i++) {
          const ddx = P[i][0] - tx, ddz = P[i][1] - tz; let s = ddx * ddx + ddz * ddz;
          if (dv && Math.cos(T[i]) * dv[0] + Math.sin(T[i]) * dv[1] < 0.25) s += 1e7;
          if (s < best) { best = s; bi = i; }
        }
        return bi;
      };
      const sideOf = (i, px, py) => { const [tx, tz] = pxW(px, py); return ((tx - P[i][0]) * NR[i][0] + (tz - P[i][1]) * NR[i][1]) >= 0 ? 1 : -1; };
      const standAvoid = (x, z) => { if (inWater(x, z, 4)) return true; const q = near(x, z); return tunnelK(q.i) >= 0 && q.d < TR + 26; };
      safe('Grandstands', () => {
        const letters = [[232, 62, [1, -1], 1], [270, 38, [1, 0.1], 0], [213, 104, [0.8, -0.9], 0], [186, 134, [0.5, -0.9], 0], [233, 133, [-0.8, 0.6], 0], [216, 158, [-0.8, 0.4], 0], [113, 157, [0.4, -1], 0],
          [120, 180, [0.3, -1], 0], [118, 245, [-1, -0.5], 1], [547, 56, [1, -0.1], 1], [680, 102, [1, 0.6], 0], [332, 88, [-1, -0.7], 1], [405, 148, [-1, -0.5], 0], [600, 56, [1, 0], 0]];
        const spots = [];
        for (const [px, py, dir, big] of letters) { const i = idxAt(px, py, dir); spots.push(big ? [i, sideOf(i, px, py), true] : [i, sideOf(i, px, py)]); }
        for (const [i, sd] of spots) { const p = at(i, sd * (WALL + 14)); taken.push([p[0], p[1], 20]); }
        addSteelStands(ctx, added, spots, { len: 22, rows: 6, avoid: standAvoid });
        // Large hospitality grandstand T (Piscine), like the reference photos; K (start/finish) is a big steel stand above
        for (const [px, py, dir] of [[180, 192, [0, 1]]]) {
          const i = idxAt(px, py, dir), sd = sideOf(i, px, py), fr = mcHospitalityStand(ctx, added, i, sd, { len: 46 });
          if (fr) taken.push([fr.B[0] + fr.n[0] * fr.depth / 2, fr.B[1] + fr.n[1] * fr.depth / 2, 30]);
        }
      });

      // ---- Spectators behind the barriers (transparent crowd strips) -----------------------------------------------
      safe('Crowds', () => {
        const crowdTex = tex(256, 64, (g, w, h) => {
          g.clearRect(0, 0, w, h);
          const cols = ['#f4f4f4', '#e8e8e8', '#d8302f', '#1f3f8f', '#202428', '#f2c230', '#2fa66a', '#e8631a', '#8a8f98'];
          for (let r = 0; r < 2; r++) for (let k = 0; k < 26; k++) {
            const x = k * 9.8 + rand() * 4 + 3, y = h - r * 14;
            g.fillStyle = cols[(rand() * cols.length) | 0]; g.fillRect(x - 3.2, y - 26, 7, 20);
            g.fillStyle = rand() < 0.5 ? '#e0b08a' : '#8a5a3a'; g.beginPath(); g.arc(x, y - 30, 3.2, 0, 6.3); g.fill();
          }
        }, 1, 1);
        const mat = new THREE.MeshLambertMaterial({ map: crowdTex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }); disposeList.push(mat);
        const zones = [[268, 30, 55], [520, 95, 70], [640, 72, 45], [620, 122, 40], [165, 250, 50], [215, 135, 45], [270, 62, 40], [560, 70, 60], [676, 120, 30]];
        const pos = [], uv = [], ind = [];
        let acc = 0;
        for (let i = 0; i < N - 1; i++) {
          const q = w2px(P[i][0], P[i][1]);
          if (!zones.some(([zx, zy, zr]) => Math.hypot(q[0] - zx, q[1] - zy) < zr) || tunnelK(i) >= 0) continue;
          for (const sd of [-1, 1]) {
            const a = at(i, sd * (WALL + 3.6)), b = at(i + 1, sd * (WALL + 3.6));
            if (clearOf(...a)<WALL+2 || clearOf(...b)<WALL+2 || inWater(a[0], a[1], 5) || !free(a[0], a[1], 7)) continue;
            const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u0 = acc / 12, u1 = (acc + l) / 12, base = pos.length / 3;
            pos.push(a[0], Y[i] + 0.1, a[1], b[0], Y[i + 1] + 0.1, b[1], b[0], Y[i + 1] + 3.0, b[1], a[0], Y[i] + 3.0, a[1]);
            uv.push(u0, 0, u1, 0, u1, 1, u0, 1); ind.push(base, base + 1, base + 2, base, base + 2, base + 3);
          }
          acc += Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]);
        }
        if (!ind.length) return;
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        geo.setIndex(ind); geo.computeVertexNormals();
        const m = new THREE.Mesh(geo, mat); scene.add(m); added.push(m); disposeList.push(geo);
      });

      // ---- Monaco flags (Casino Square, hairpin, Sainte Devote) -------------------------------------------------------
      safe('Flags', () => {
        const poles = [], flags = [];
        for (let i = 0; i < N; i += HI ? 9 : 16) {
          const q = w2px(P[i][0], P[i][1]);
          if (![[520, 95, 80], [630, 100, 60], [268, 30, 50], [200, 150, 60]].some(([zx, zy, zr]) => Math.hypot(q[0] - zx, q[1] - zy) < zr) || tunnelK(i) >= 0) continue;
          const sd = (i / 9 | 0) % 2 ? 1 : -1, p = at(i, sd * (WALL + 6)); if (clearOf(...p)<WALL+4 || inWater(p[0], p[1], 4) || !free(p[0], p[1], 5)) continue;
          const y = surfaceAt(p[0], p[1]);
          poles.push({ x: p[0], y: y + 6, z: p[1], sx: 0.12, sy: 12, sz: 0.12, c: 0xe8e8e8 });
          for(const stripe of [0,1])flags.push({x:p[0]+Math.cos(T[i])*1.4,y:y+11.2-stripe*.8,z:p[1]+Math.sin(T[i])*1.4,sx:2.6,sy:.8,sz:.08,r:-T[i],c:stripe?0xffffff:0xce1836});
        }
        if (poles.length) { added.push(instanced(new THREE.CylinderGeometry(1, 1, 1, 5), L(0xffffff), poles, false)); added.push(instanced(unit(), L(0xffffff), flags, false)); }
      });

      // ---- Mediterranean vegetation: umbrella pines (Piscine), palms (Casino gardens), cypress, planters ----------------
      safe('Trees', () => {
        const trunks = [], crowns = [], cones = [];
        const pines = [0x3f6b36, 0x4a7a3e, 0x35602f, 0x567f43], palmG = [0x5b8a3a, 0x4c7a30];
        const plant = (x, z, kind) => {
          const y = surfaceAt(x, z); if (y < -0.2) return false;
          // Keep the entire root plate off the cut between the two roads.
          const skirt = [surfaceAt(x-2,z),surfaceAt(x+2,z),surfaceAt(x,z-2),surfaceAt(x,z+2)];
          if (skirt.some(h=>Math.abs(h-y)>1.25)) return false;
          const s = 0.8 + rand() * 0.5;
          if (kind === 0) { const h = (6 + rand() * 3) * s; trunks.push({ x, y: y + h / 2-.65, z, sx: 0.5 * s, sy: h+1.3, sz: 0.5 * s, c: 0x6b5a45 }); crowns.push({ x, y: y + h + 0.6, z, sx: 5.6 * s, sy: 1.9 * s, sz: 5.6 * s, c: pines[(rand() * 4) | 0] }); }
          else if (kind === 1) { const h = (8 + rand() * 4) * s; trunks.push({ x, y: y + h / 2-.65, z, sx: 0.36 * s, sy: h+1.3, sz: 0.36 * s, c: 0x8a7658 }); crowns.push({ x, y: y + h + 0.3, z, sx: 4.4 * s, sy: 1.1 * s, sz: 4.4 * s, c: palmG[(rand() * 2) | 0] }); }
          else if (kind === 2) { const h = (9 + rand() * 4) * s; cones.push({ x, y: y + h / 2, z, sx: 1.5 * s, sy: h, sz: 1.5 * s, c: 0x2f5a32 }); }
          else { const h = (3 + rand() * 2) * s; trunks.push({ x, y: y + h / 2-.65, z, sx: 0.4 * s, sy: h+1.3, sz: 0.4 * s, c: 0x6b5a45 }); crowns.push({ x, y: y + h + 1.4, z, sx: 3.4 * s, sy: 3.2 * s, sz: 3.4 * s, c: 0x4f8040 }); }
          return true;
        };
        for (const [x, z] of gardenSpots) plant(x, z, 1);
        const want = HI ? 420 : 120; let made = 0, tries = 0;
        while (made < want && tries++ < want * 25) {
          const i = (rand() * N) | 0, sd = rand() < 0.5 ? -1 : 1, off = WALL + 7 + rand() * 30, p = at(i, sd * off);
          if (tunnelK(i) >= 0) continue;
          const nn = near(p[0], p[1]); if (nn.d < WALL + 6 || inWater(p[0], p[1], 4, nn) || !free(p[0], p[1], 3)) continue;
          const q = w2px(p[0], p[1]), pis = Math.hypot(q[0] - 205, q[1] - 160) < 90, r = rand();
          if (plant(p[0], p[1], pis ? (r < 0.65 ? 0 : 2) : r < 0.35 ? 0 : r < 0.55 ? 1 : r < 0.75 ? 2 : 3)) { made++; taken.push([p[0], p[1], 2.2]); }
        }
        if (trunks.length) added.push(instanced(new THREE.CylinderGeometry(1, 1.4, 1, 5), L(0xffffff), trunks, false));
        const palms=crowns.filter(v=>palmG.includes(v.c)).map(v=>({...v,r:v.x,sx:v.sx*.34,sz:v.sz*.34,sy:v.sy*.63}));
        const canopy=crowns.filter(v=>!palmG.includes(v.c)).map(v=>({...v,r:v.x}));
        if(palms.length)added.push(instanced(palmFronds(ctx),palmLeaves(ctx),palms,false));
        if(canopy.length)added.push(instanced(new THREE.PlaneGeometry(2.24,2.72),foliage(ctx),crossed(canopy),false));
        if(cones.length)added.push(instanced(new THREE.PlaneGeometry(2.7,1.25),foliage(ctx,true),crossed(cones),false));
      });

      return added;
    }

  function mcHospitalityStand(ctx, added, idx, side, o = {}) {
    const { THREE, scene, track, tex, lam, rand, disposeList } = ctx;
    const { N, T, NR, WALL, Y, slope, at, clearOf } = track;
    const len = o.len || 58, rows = 12, rise = 0.95, run = 1.3, y0 = 8.6, v0 = 12, depth = 36;
    const i = ((idx % N) + N) % N, a = T[i], fx = Math.cos(a), fz = Math.sin(a), nx = NR[i][0] * side, nz = NR[i][1] * side;
    let B = null;
    for (let off = 3.4; off <= 14 && !B; off += 1) {      // push the block back until the whole footprint clears every strand
      const b = at(i, side * (WALL + off)); let ok = true;
      for (let u = -len / 2 - 3; u <= len / 2 + 3 && ok; u += 6) for (const v of [0, 10, 22, depth + 2]) if (clearOf(b[0] + fx * u + nx * v, b[1] + fz * u + nz * v) < WALL + 2.4) { ok = false; break; }
      if (ok) B = b;
    }
    if (!B) return null;
    const g = new THREE.Group(); g.position.set(B[0], Y[i], B[1]);
    g.rotation.order = 'YXZ'; g.rotation.y = -a + (side < 0 ? Math.PI : 0); g.rotation.z = (side < 0 ? -1 : 1) * Math.atan(slope[i]);
    scene.add(g); added.push(g);
    const put = (geo, mat, x, y, z, rx) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (rx) m.rotation.x = rx; g.add(m); disposeList.push(geo, mat); return m; };
    const L = len / 2, yTop = y0 + 0.6 + (rows - 1) * rise;
    // concrete: plinth sunk below the road, hospitality body, rear wall
    put(mergeBoxes(THREE, [[0, -2, 2 + depth / 2, len, 4, depth], [0, y0 / 2, 7, len, y0, 10], [0, (yTop + 1.2 - 3) / 2, v0 + rows * run + 0.3, len, yTop + 4.2, 0.6]]), lam(0xc9ced3), 0, 0, 0);
    // front facade: glazing bands, white fascia, sponsor panels along the base
    const brands = Array.from({length:8},(_,i)=>i%2?['MONACO','#ad1833','#fff']:['ApexGP','#152134','#fff']);
    const fac = tex(1024, 160, (c, w, h) => {
      c.fillStyle = '#d7dbde'; c.fillRect(0, 0, w, h);
      for (const [p, q] of [[14, 60], [72, 114]]) {
        const gr = c.createLinearGradient(0, p, 0, q); gr.addColorStop(0, '#47627b'); gr.addColorStop(1, '#1d2c3a');
        c.fillStyle = gr; c.fillRect(0, p, w, q - p);
        c.fillStyle = 'rgba(255,255,255,.08)'; for (let x = 0; x < w; x += 70) c.fillRect(x + 18, p, 24, q - p);
        c.fillStyle = '#eceff1'; for (let x = 0; x <= w; x += 32) c.fillRect(x - 1, p, 2, q - p);
      }
      c.fillStyle = '#d61f1f'; c.fillRect(0, 0, w, 24); c.fillStyle = '#f4f5f6'; c.fillRect(0, 60, w, 12); c.fillRect(0, 114, w, 6);
      c.font = 'bold 22px Arial, Helvetica, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      brands.forEach(([t, bg, fg], k) => { c.fillStyle = bg; c.fillRect(k * 128 + 2, 122, 124, 36); c.fillStyle = fg; c.fillText(t, k * 128 + 64, 141); });
    });
    put(new THREE.PlaneGeometry(len, y0), new THREE.MeshBasicMaterial({ map: fac }), 0, y0 / 2, 1.97).rotation.y = Math.PI;
    // stepped seating (treads + risers share the crowd texture) and the side plates
    const crowd = tex(128, 64, (c, w, h) => {
      c.fillStyle = '#3c4149'; c.fillRect(0, 0, w, h);
      const cols = ['#f4f4f4', '#f4f4f4', '#e8e8e8', '#d8302f', '#f2c230', '#2f5fb0', '#20242c', '#8a8f98', '#e8631a', '#2fa66a'];
      for (let r = 0; r < 2; r++) for (let k = 0; k < 17; k++) {
        const x = k * 7.6 + rand() * 2 + 2, y = r * 32;
        c.fillStyle = cols[Math.floor(rand() * cols.length)]; c.fillRect(x - 3, y + 14, 7, 16);
        c.fillStyle = rand() < 0.5 ? '#e0b08a' : '#8a5a3a'; c.beginPath(); c.arc(x, y + 9, 3.2, 0, 6.3); c.fill();
      }
    }, 1, 1);
    const sp = [], su = [], sn = [], ep = [], en = [];
    const quad = (P, n, U, pa, ua, na) => { for (const k of [0, 1, 2, 0, 2, 3]) { pa.push(...P[k]); na.push(...n); if (ua) ua.push(...U[k]); } };
    for (let r = 0; r < rows; r++) {
      const h = y0 + 0.6 + r * rise, hl = r ? h - rise : y0, va = v0 + r * run, vb = va + run;
      quad([[-L, h, va], [-L, h, vb], [L, h, vb], [L, h, va]], [0, 1, 0], [[0, 0], [0, 1], [len / 6, 1], [len / 6, 0]], sp, su, sn);
      quad([[L, hl, va], [-L, hl, va], [-L, h, va], [L, h, va]], [0, 0, -1], [[len / 6, 0], [0, 0], [0, 1], [len / 6, 1]], sp, su, sn);
      quad([[L, -2, va], [L, h, va], [L, h, vb], [L, -2, vb]], [1, 0, 0], null, ep, null, en);
      quad([[-L, -2, vb], [-L, h, vb], [-L, h, va], [-L, -2, va]], [-1, 0, 0], null, ep, null, en);
    }
    const seatGeo = new THREE.BufferGeometry();
    seatGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); seatGeo.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2)); seatGeo.setAttribute('normal', new THREE.Float32BufferAttribute(sn, 3));
    put(seatGeo, new THREE.MeshLambertMaterial({ map: crowd, side: THREE.DoubleSide }), 0, 0, 0);
    const endGeo = new THREE.BufferGeometry();
    endGeo.setAttribute('position', new THREE.Float32BufferAttribute(ep, 3)); endGeo.setAttribute('normal', new THREE.Float32BufferAttribute(en, 3));
    put(endGeo, new THREE.MeshLambertMaterial({ color: 0xb4babf, side: THREE.DoubleSide }), 0, 0, 0);
    // canopy: tilted white roof over a darker truss deck, pillars front and back
    const tilt = -Math.atan(4.5 / 28);
    put(new THREE.BoxGeometry(len + 6, 0.8, 28), lam(0xeef0f1), 0, 24.75, 22, tilt);
    put(new THREE.BoxGeometry(len + 4, 0.6, 26), lam(0x7b828a), 0, 24.0, 22, tilt);
    const pil = [];
    for (let k = 0; k < 6; k++) {
      const u = -L + 3 + k * (len - 6) / 5;
      pil.push([u, (y0 + 22.7) / 2, 9.5, 0.7, 22.7 - y0, 0.7], [u, (-3 + 25.9) / 2, 29, 0.9, 28.9, 0.9]);
    }
    put(mergeBoxes(THREE, pil), lam(0x9aa0a8), 0, 0, 0);
    return { B, f: [fx, fz], n: [nx, nz], len, depth };
  }


  // (continuous, so the terrain never steps between two strands at different heights).
  function makeNearest(track, cs = 48) {
    const { N, P, Y, BX, BZ } = track, x0 = BX[0] - 10, z0 = BZ[0] - 10;
    const gx = Math.ceil((BX[1] - BX[0] + 20) / cs) + 1, gz = Math.ceil((BZ[1] - BZ[0] + 20) / cs) + 1;
    const grid = Array.from({ length: gx * gz }, () => []);
    let ym = 0;
    for (let i = 0; i < N; i++) { grid[Math.floor((P[i][1] - z0) / cs) * gx + Math.floor((P[i][0] - x0) / cs)].push(i); ym += Y[i] / N; }
    const near = (x, z) => {
      const cx = Math.floor((x - x0) / cs), cz = Math.floor((z - z0) / cs);
      let b = 1e18, bi = 0;
      for (let k = 0; k < 90; k++) {
        for (let dz = -k; dz <= k; dz++) {
          const Z = cz + dz; if (Z < 0 || Z >= gz) continue;
          const step = Math.abs(dz) === k ? 1 : 2 * k;
          for (let dx = -k; dx <= k; dx += step) {
            const X = cx + dx; if (X < 0 || X >= gx) continue;
            for (const i of grid[Z * gx + X]) { const d = (P[i][0] - x) ** 2 + (P[i][1] - z) ** 2; if (d < b) { b = d; bi = i; } }
          }
        }
        if (b < 1e18 && Math.sqrt(b) <= k * cs) break;
      }
      return { d: Math.sqrt(b), i: bi, y: Y[bi] };
    };
    near.avgY = (x, z) => {   // compact-support weights (1 - d2/R2)^3: continuous, fades to the lap mean far from every strand
      const cx = Math.floor((x - x0) / cs), cz = Math.floor((z - z0) / cs), R = 7, R2 = 320 * 320;
      let sw = 0.02, sy = 0.02 * ym;
      for (let Z = Math.max(0, cz - R); Z <= Math.min(gz - 1, cz + R); Z++) for (let X = Math.max(0, cx - R); X <= Math.min(gx - 1, cx + R); X++) for (const i of grid[Z * gx + X]) {
        if (i & 1) continue;
        const d2 = (P[i][0] - x) ** 2 + (P[i][1] - z) ** 2; if (d2 >= R2) continue;
        const q = 1 - d2 / R2, w = q * q * q; sw += w; sy += w * Y[i];
      }
      return sy / sw;
    };
    return near;
  }

  // Merge axis-aligned boxes [cx, cy, cz, sx, sy, sz, rotZ?] into one BufferGeometry (flat normals): one draw call.
  function mergeBoxes(THREE, boxes, coloured = false) {
    const F = [
      [[1, 0, 0], [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]]], [[-1, 0, 0], [[-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]]],
      [[0, 1, 0], [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]]], [[0, -1, 0], [[-1, -1, 1], [-1, -1, -1], [1, -1, -1], [1, -1, 1]]],
      [[0, 0, 1], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]], [[0, 0, -1], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]]
    ];
    const pos = [], nor = [], indices = [], rgb = [], color = coloured && new THREE.Color();
    for (const [cx, cy, cz, sx, sy, sz, rz = 0, tint] of boxes) {
      if (coloured) color.set(tint);
      const co = Math.cos(rz), si = Math.sin(rz);
      for (const [n, cs] of F) {
        const nn = [n[0] * co - n[1] * si, n[0] * si + n[1] * co, n[2]];
        const i = pos.length / 3;
        indices.push(i, i+1, i+2, i, i+2, i+3);
        for (let k=0; k<4; k++) {
          if (coloured) rgb.push(color.r, color.g, color.b);
          const x = cs[k][0] * sx / 2, y = cs[k][1] * sy / 2, z = cs[k][2] * sz / 2;
          pos.push(cx + x * co - y * si, cy + x * si + y * co, cz + z); nor.push(nn[0], nn[1], nn[2]);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(indices);
    if (coloured) g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
    return g;
  }

  // Height-field terrain that follows the road (E2) with Ardennes valley sides. One mesh, vertex colours, built once.
  // o: { near, flatEx (Float32Array per sample: extra width kept level with the road), relief, cell, margin }
  // Returns { mesh, heightAt, surfaceAt, near }.
  function addArdennesTerrain(ctx, o = {}) {
    const { THREE, scene, track, tex, speckle, disposeList } = ctx;
    const { N, Y, slope, WALL, BX, BZ } = track;
    const near = o.near || makeNearest(track), flatEx = o.flatEx || new Float32Array(N);
    const cell = o.cell || (ctx.quality==='low'?18:14), margin = o.margin || (ctx.quality==='low'?260:400), relief = o.relief === undefined ? 32 : o.relief;
    const ss = t => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
    const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
    const vnoise = (x, z) => {
      const xi = Math.floor(x), zi = Math.floor(z), fx = ss(x - xi), fz = ss(z - zi);
      const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
      return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
    };
    const heightAt = (x, z, nn) => {
      const n = nn || near(x, z), d = n.d, ex = flatEx[n.i];
      const sm = Math.abs(slope[n.i]) * cell * 0.6 * (1 - ss((d - 12) / 8));       // keeps the triangulated surface under the road on slopes
      const roadH = n.y - (.82 + sm + 0.1 * ss((d - (WALL + 4)) / 16));
      const w = ss((d - (WALL + 4 + ex)) / 22);
      if (w <= 0) return roadH;
      const rise = relief * (0.5 + 0.9 * vnoise(x / 210 + 3, z / 210 - 5)) * ss((d - (WALL + 10 + ex)) / 140)
        + 4 * (vnoise(x / 48, z / 48) - 0.5) * ss((d - (WALL + 24 + ex)) / 40);
      return roadH + (near.avgY(x, z) + rise - roadH) * w;
    };
    const C = { floor: [0.12, 0.25, 0.13], moss: [0.2, 0.36, 0.17], meadow: [0.3, 0.5, 0.22], mown: [0.33, 0.56, 0.26] };
    const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const x0 = BX[0] - margin, z0 = BZ[0] - margin;
    const nx = Math.ceil((BX[1] - BX[0] + 2 * margin) / cell), nz = Math.ceil((BZ[1] - BZ[0] + 2 * margin) / cell), W = nx + 1;
    const pos = [], col = [], uv = [], idx = [], hv = new Float32Array(W * (nz + 1));
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = x0 + i * cell, z = z0 + j * cell, nn = near(x, z), h = heightAt(x, z, nn), d = nn.d;
      pos.push(x, h, z); uv.push(i / nx, j / nz); hv[j * W + i] = h;
      let c = mix(C.floor, C.moss, ss((vnoise(x / 60, z / 60) - 0.35) / 0.4));
      c = mix(c, C.meadow, ss((vnoise(x / 140 + 9, z / 140 - 2) - 0.62) / 0.1) * (1 - ss((d - (WALL + 120)) / 60)) * 0.9);
      c = mix(c, C.mown, 1 - ss((d - (WALL + 6)) / 22));
      col.push(c[0], c[1], c[2]);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; idx.push(a, c, b, b, c, d); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    const detail = tex(256, 256, speckle('#e8e8e8', 2600, 'rgba(255,255,255,.2)', 'rgba(0,0,0,.14)', 3), 150, 150);
    const mat = new THREE.MeshLambertMaterial({ map: detail, vertexColors: true });
    mat.color.setHex(0xd1bfbb);
    const mesh=terrainMesh(ctx,geo,mat,nx,nz,cell);
    const surfaceAt = (x, z) => {           // height of the rendered (triangulated) surface, same split as the index buffer
      const fi = (x - x0) / cell, fj = (z - z0) / cell, i = Math.max(0, Math.min(nx - 1, Math.floor(fi))), j = Math.max(0, Math.min(nz - 1, Math.floor(fj)));
      const u = Math.max(0, Math.min(1, fi - i)), v = Math.max(0, Math.min(1, fj - j));
      const ha = hv[j * W + i], hb = hv[j * W + i + 1], hc = hv[(j + 1) * W + i], hd = hv[(j + 1) * W + i + 1];
      return u + v <= 1 ? ha + (hb - ha) * u + (hc - ha) * v : hd + (hc - hd) * (1 - u) + (hb - hd) * (1 - v);
    };
    return { mesh, heightAt, surfaceAt, near };
  }

  // The big Eau Rouge grandstand (photos a and b): two-storey glazed hospitality block with sponsor panels, stepped seating
  // with crowd, long tilted steel canopy on tall pillars. 7 draw calls, follows the road slope. Returns the frame or null.
  function addEauRougeStand(ctx, added, idx, side, o = {}) {
    const { THREE, scene, track, tex, lam, rand, disposeList } = ctx;
    const { N, T, NR, WALL, Y, slope, at, clearOf } = track;
    const len = o.len || 58, rows = 12, rise = 0.95, run = 1.3, y0 = 8.6, v0 = 12, depth = 36;
    const i = ((idx % N) + N) % N, a = T[i], fx = Math.cos(a), fz = Math.sin(a), nx = NR[i][0] * side, nz = NR[i][1] * side;
    let B = null;
    for (let off = 3.4; off <= 14 && !B; off += 1) {      // push the block back until the whole footprint clears every strand
      const b = at(i, side * (WALL + off)); let ok = true;
      for (let u = -len / 2 - 3; u <= len / 2 + 3 && ok; u += 6) for (const v of [0, 10, 22, depth + 2]) if (clearOf(b[0] + fx * u + nx * v, b[1] + fz * u + nz * v) < WALL + 2.4) { ok = false; break; }
      if (ok) B = b;
    }
    if (!B) return null;
    const g = new THREE.Group(); g.position.set(B[0], Y[i], B[1]);
    g.rotation.order = 'YXZ'; g.rotation.y = -a + (side < 0 ? Math.PI : 0); g.rotation.z = (side < 0 ? -1 : 1) * Math.atan(slope[i]);
    scene.add(g); added.push(g);
    const put = (geo, mat, x, y, z, rx) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (rx) m.rotation.x = rx; g.add(m); disposeList.push(geo, mat); return m; };
    const L = len / 2, yTop = y0 + 0.6 + (rows - 1) * rise;
    // concrete: plinth sunk below the road, hospitality body, rear wall
    put(mergeBoxes(THREE, [[0, -2, 2 + depth / 2, len, 4, depth], [0, y0 / 2, 7, len, y0, 10], [0, (yTop + 1.2 - 3) / 2, v0 + rows * run + 0.3, len, yTop + 4.2, 0.6]]), lam(0xc9ced3), 0, 0, 0);
    // front facade: glazing bands, white fascia, sponsor panels along the base
    const brands = Array.from({length:8},(_,i)=>i%2?['BELGIUM','#efcb39','#15181f']:['ApexGP','#202739','#fff']);
    const fac = tex(1024, 160, (c, w, h) => {
      c.fillStyle = '#d7dbde'; c.fillRect(0, 0, w, h);
      for (const [p, q] of [[14, 60], [72, 114]]) {
        const gr = c.createLinearGradient(0, p, 0, q); gr.addColorStop(0, '#47627b'); gr.addColorStop(1, '#1d2c3a');
        c.fillStyle = gr; c.fillRect(0, p, w, q - p);
        c.fillStyle = 'rgba(255,255,255,.08)'; for (let x = 0; x < w; x += 70) c.fillRect(x + 18, p, 24, q - p);
        c.fillStyle = '#eceff1'; for (let x = 0; x <= w; x += 32) c.fillRect(x - 1, p, 2, q - p);
      }
      c.fillStyle = '#f4f5f6'; c.fillRect(0, 0, w, 12); c.fillRect(0, 60, w, 12); c.fillRect(0, 114, w, 6);
      c.font = 'bold 22px Arial, Helvetica, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      brands.forEach(([t, bg, fg], k) => { c.fillStyle = bg; c.fillRect(k * 128 + 2, 122, 124, 36); c.fillStyle = fg; c.fillText(t, k * 128 + 64, 141); });
    });
    put(new THREE.PlaneGeometry(len, y0), new THREE.MeshBasicMaterial({ map: fac }), 0, y0 / 2, 1.97).rotation.y = Math.PI;
    // stepped seating (treads + risers share the crowd texture) and the side plates
    const crowd = tex(128, 64, (c, w, h) => {
      c.fillStyle = '#3c4149'; c.fillRect(0, 0, w, h);
      const cols = ['#e8631a', '#e8631a', '#f26b21', '#d8302f', '#f2c230', '#2f5fb0', '#f4f4f4', '#20242c', '#2fa66a', '#8a8f98'];
      for (let r = 0; r < 2; r++) for (let k = 0; k < 17; k++) {
        const x = k * 7.6 + rand() * 2 + 2, y = r * 32;
        c.fillStyle = cols[Math.floor(rand() * cols.length)]; c.fillRect(x - 3, y + 14, 7, 16);
        c.fillStyle = rand() < 0.5 ? '#e0b08a' : '#8a5a3a'; c.beginPath(); c.arc(x, y + 9, 3.2, 0, 6.3); c.fill();
      }
    }, 1, 1);
    const sp = [], su = [], sn = [], ep = [], en = [];
    const quad = (P, n, U, pa, ua, na) => { for (const k of [0, 1, 2, 0, 2, 3]) { pa.push(...P[k]); na.push(...n); if (ua) ua.push(...U[k]); } };
    for (let r = 0; r < rows; r++) {
      const h = y0 + 0.6 + r * rise, hl = r ? h - rise : y0, va = v0 + r * run, vb = va + run;
      quad([[-L, h, va], [-L, h, vb], [L, h, vb], [L, h, va]], [0, 1, 0], [[0, 0], [0, 1], [len / 6, 1], [len / 6, 0]], sp, su, sn);
      quad([[L, hl, va], [-L, hl, va], [-L, h, va], [L, h, va]], [0, 0, -1], [[len / 6, 0], [0, 0], [0, 1], [len / 6, 1]], sp, su, sn);
      quad([[L, -2, va], [L, h, va], [L, h, vb], [L, -2, vb]], [1, 0, 0], null, ep, null, en);
      quad([[-L, -2, vb], [-L, h, vb], [-L, h, va], [-L, -2, va]], [-1, 0, 0], null, ep, null, en);
    }
    const seatGeo = new THREE.BufferGeometry();
    seatGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); seatGeo.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2)); seatGeo.setAttribute('normal', new THREE.Float32BufferAttribute(sn, 3));
    put(seatGeo, new THREE.MeshLambertMaterial({ map: crowd, side: THREE.DoubleSide }), 0, 0, 0);
    const endGeo = new THREE.BufferGeometry();
    endGeo.setAttribute('position', new THREE.Float32BufferAttribute(ep, 3)); endGeo.setAttribute('normal', new THREE.Float32BufferAttribute(en, 3));
    put(endGeo, new THREE.MeshLambertMaterial({ color: 0xb4babf, side: THREE.DoubleSide }), 0, 0, 0);
    // canopy: tilted white roof over a darker truss deck, pillars front and back
    const tilt = -Math.atan(4.5 / 28);
    put(new THREE.BoxGeometry(len + 6, 0.8, 28), lam(0xeef0f1), 0, 24.75, 22, tilt);
    put(new THREE.BoxGeometry(len + 4, 0.6, 26), lam(0x7b828a), 0, 24.0, 22, tilt);
    const pil = [];
    for (let k = 0; k < 6; k++) {
      const u = -L + 3 + k * (len - 6) / 5;
      pil.push([u, (y0 + 22.7) / 2, 9.5, 0.7, 22.7 - y0, 0.7], [u, (-3 + 25.9) / 2, 29, 0.9, 28.9, 0.9]);
    }
    put(mergeBoxes(THREE, pil), lam(0x9aa0a8), 0, 0, 0);
    return { B, f: [fx, fz], n: [nx, nz], len, depth };
  }

  function palmLeaves(ctx){
    const mat=new ctx.THREE.MeshLambertMaterial({side:ctx.THREE.DoubleSide,vertexColors:true});
    sway(ctx,mat,.068);ctx.disposeList.push(mat);return mat;
  }
  function palmFronds({THREE:G}){
    const geo=new G.BufferGeometry(),pos=[],col=[];
    for(let j=0;j<13;j++){
      const a=j*2.4,len=2.1+.6*Math.sin(j),lift=2.3+.9*Math.cos(j);
      const at=(t,s)=>[len*t*Math.cos(a)-s*Math.sin(a),lift*t*2-t*t*5-Math.abs(s),len*t*Math.sin(a)+s*Math.cos(a)];
      for(let k=0;k<9;k++)for(const side of [-1,1]){
        const t=k/9,w=.41*Math.sin((t+.06)*Math.PI);
        pos.push(...at(t,0),...at(t+.11,0),...at(t+.15,w*side));
        for(const v of [.72,.97,.85])col.push(v,v,v);
      }
    }
    geo.setAttribute('position',new G.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new G.Float32BufferAttribute(col,3));geo.computeVertexNormals();
    return geo;
  }
  // Alpha-tested, crossed foliage shares a single texture per species.
  function crossed(list){
    return list.concat(list.map(t=>({...t,r:(t.r||0)+Math.PI/2})));
  }
  function sway(ctx,mat,amplitude){
    const breeze={value:0};
    ctx.onTick?.((dt,time)=>{if(CircuitFX.enabled('crowd'))breeze.value=time});
    mat.customProgramCacheKey=()=> 'breeze'+amplitude;
    mat.onBeforeCompile=shader=>{
      shader.uniforms.breezeClock=breeze;
      shader.vertexShader='uniform float breezeClock;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n#ifdef USE_INSTANCING\n transformed.x+='+amplitude+'*smoothstep(-.44,.58,position.y)*sin(breezeClock*1.56+instanceMatrix[3].x*.29+instanceMatrix[3].z*.43);\n#endif');
    };
  }
  function foliage(ctx,conifer=false){
    const {tex,THREE}=ctx;
    let seed=573;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const map=conifer?tex(256,512,(g,w,h)=>{
      g.clearRect(0,0,w,h);
      g.fillStyle='#788673';g.fillRect(125,16,6,465);
      for(let j=0;j<390;j++){
        const y=432-rand()*415,sign=rand()<.5?1:-1;
        const x=128+sign*(5+Math.pow(y/425,.84)*(50+rand()*70));
        const tone=Math.floor(92+rand()*130);
        g.strokeStyle='rgb('+tone+','+tone+','+tone+')';
        g.lineWidth=3;g.beginPath();
        for(let k=0;k<27;k++){
          const t=k/27,X=128+(x-128)*t,Y=y+Math.abs(x-128)*.20*t+Math.sin(t*3)*7;
          g.moveTo(X,Y);g.lineTo(X+sign*8*rand(),Y+(rand()-.62)*(13+(1-t)*22));
        }
        g.stroke();
      }
    },1,1):tex(256,256,g=>{
      g.clearRect(0,0,256,256);
      for(let j=0;j<115;j++){
        const a=rand()*Math.PI*2,r=Math.sqrt(rand()),x=126+93*r*Math.cos(a),y=125+84*r*Math.sin(a);
        const tone=116+rand()*59+(225-y)*.34;
        for(let k=0;k<69;k++){
          const v=Math.floor(tone+rand()*36);
          g.fillStyle='rgb('+v+','+v+','+v+')';
          g.beginPath();g.arc(x+(rand()-.5)*43,y+(rand()-.5)*49,2+rand()*5,0,7);g.fill();
        }
      }
    },1,1);
    const mat=new THREE.MeshLambertMaterial({map,alphaTest:.37,side:THREE.DoubleSide});
    sway(ctx,mat,conifer?.009:.017);
    return mat;
  }

  function buildSpa(ctx) {
    const { THREE, scene, track, tex, speckle, instanced, lam, ribbon, disposeList, rand } = ctx;
    const { N, T, NR, SEG, WALL, HW, CURB, Y, CURV, GRAVEL, at, clearOf } = track;
    const added = [];
    const near = makeNearest(track);

    const st=track.station,LAS=[st(160),st(360)],EAU=[st(790),st(1270)],BUS=[st(6400),st(6750)],standSide=-1;
    const wrap = i => ((i % N) + N) % N;
    const inZ = (i, z) => i >= z[0] && i <= z[1];

    // Grandstand spots, resolved first so the terrain can stay level underneath them
    const flatEx = new Float32Array(N), mark = (a, b, w) => { for (let i = a; i <= b; i++) flatEx[wrap(i)] = Math.max(flatEx[wrap(i)], w); };
    mark(LAS[0], LAS[1], 22); mark(EAU[0], EAU[1], 22); mark(BUS[0], BUS[1], 22); mark(-60, 40, 72);
    for (let i = 0; i < N; i++) if (GRAVEL[i]) mark(i, i, 14);
    const smallStands=[[180,-1],[340,-1],[2250,-1],[2480,-1],[3730,1],[6540,-1],[6730,1]].map(([d,s])=>[st(d),s]);
    for (const s of smallStands) mark(s[0] - 14, s[0] + 14, 24);
    mark(...EAU,52);
    for (let p = 0; p < 2; p++) { const c = Float32Array.from(flatEx); for (let i = 0; i < N; i++) { let s = 0; for (let k = -4; k <= 4; k++) s += c[wrap(i + k)]; flatEx[i] = Math.max(c[i] * 0.5, s / 9); } }

    // Ardennes horizon and soft cloud deck (one merged mesh)
    addHillRing(ctx, added, [[1800, 225, 0x4d6f5c], [1510, 180, 0x34603c]]);
    {
      const ct = tex(256, 128, (c, w, h) => {
        for (let k = 0; k < 26; k++) {
          const x = 30 + rand() * (w - 60), y = 30 + rand() * (h - 60), r = 14 + rand() * 26, gr = c.createRadialGradient(x, y, 0, x, y, r);
          gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(x - r, y - r, 2 * r, 2 * r);
        }
      }, 1, 1);
      const pos = [], uv = [];
      for (let k = 0; k < 16; k++) {
        const an = rand() * 6.283, rr = 250 + rand() * 650, cx = Math.cos(an) * rr, cz = Math.sin(an) * rr, cy = 240 + rand() * 80, sx = 170 + rand() * 160, sz = sx * 0.55, r = rand() * 3.14, co = Math.cos(r), si = Math.sin(r);
        const V = [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]].map(([p, q, u, v]) => [cx + p * sx * co - q * sz * si, cy, cz + p * sx * si + q * sz * co, u, v]);
        for (const j of [0, 1, 2, 0, 2, 3]) { pos.push(V[j][0], V[j][1], V[j][2]); uv.push(V[j][3], V[j][4]); }
      }
      const gc = new THREE.BufferGeometry(); gc.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gc.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      const mc = new THREE.MeshBasicMaterial({ map: ct, transparent: true, opacity: 0.85, depthWrite: false, fog: false, side: THREE.DoubleSide });
      const cm = new THREE.Mesh(gc, mc); scene.add(cm); added.push(cm); disposeList.push(gc, mc);
    }

    // Track surface: pale sand run-off by default; the ground plane is only a far backstop under the terrain
    const grassTex = tex(256, 256, speckle('#3a7a34', 2600, 'rgba(170,220,110,.16)', 'rgba(0,35,0,.2)', 3), 220, 220);
    const sandTex = tex(128, 128, speckle('#cdb98c', 1500, 'rgba(255,245,215,.3)', 'rgba(90,70,40,.28)', 3), 1, 1);
    buildCommonTrack(ctx, {
      groundTex: grassTex, groundY: -60, runoffTex: sandTex,
      shoulderA: '#3f8038', shoulderB: '#377632', curbA: 0xd61f1f, curbB: 0xf4f4f4,
      wallOpts: { colorA: '#d61f1f', colorB: '#f4f4f4', base: '#cfd3d6', emissive: 0x15171a }
    });
    const terr = addArdennesTerrain(ctx, { near, flatEx, relief: 32 });
    added.push(terr.mesh);
    const gAt = terr.surfaceAt;

    // Sponsor boards (instanced, one draw call per brand)
    addSponsorBoardsInst(ctx, added, [
      {text:'BELGIUM',bg:'#192632',fg:'#fff'},
      {text:'ApexGP',bg:'#b71f30',fg:'#fff'}
    ], { every: 7, maxCurv: 1 / 60, y0: 1.2, w: 10, h: 1.4, skip: i => i < 8 || i > N - 30 });

    let frame=null;
    for(const d of [1060,1110,990,1160]){frame=addEauRougeStand(ctx,added,st(d),standSide,{len:90});if(frame)break}
    const steel = addSteelStands(ctx, added, smallStands, { len: 22, rows: 6 });

    // La Source pits: pit lane + paddock apron, long pit building with garage doors, tower, banner
    {
      const side = -1;
      const inPit = i => i >= N - 26 || i <= 24;
      ribbon(side * (WALL + 0.5), side * (WALL + 14.2), 0.003, { tint: 0x3a3b40, when: inPit, layer: 2 });
      ribbon(side * (WALL + 9.0), side * (WALL + 9.3), 0.006, { tint: 0xe8c000, when: inPit, layer: 4 });
      ribbon(side * (WALL + 26), side * (WALL + 70), 0.003, { tint: 0x80858b, when: i => i >= N - 40 || i <= 30, layer: 2 });
      const c = at(0, side * (WALL + 20)), g = new THREE.Group(); g.position.set(c[0], Y[0], c[1]); g.rotation.y = -T[0]; scene.add(g); added.push(g);
      const put = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); disposeList.push(geo, mat); return m; };
      put(mergeBoxes(THREE, [[0, 3.5, 0, 140, 7, 11], [-52, 12.5, 0, 8, 18, 8], [-52, 22.5, 0, 9, 4.5, 9]]), lam(0xdfe3e6), 0, 0, 0);
      put(mergeBoxes(THREE, [[0, 5.2, 0, 140.4, 2.4, 11.4], [-52, 22.5, 0, 9.4, 2.6, 9.4]]), lam(0x2d4156), 0, 0, 0);
      put(new THREE.BoxGeometry(142, 0.8, 15.5), lam(0xc4262b), 0, 7.6, 1.8);
      const ban = tex(1024, 56, (cc, w, h) => { cc.fillStyle = '#f4f4f4'; cc.fillRect(0, 0, w, h); cc.fillStyle = '#c4262b'; cc.fillRect(0, h - 10, w, 10); cc.fillStyle = '#16181c'; cc.font = 'bold 34px Arial, Helvetica, sans-serif'; cc.textAlign = 'center'; cc.textBaseline = 'middle'; cc.fillText('CIRCUIT DE SPA FRANCORCHAMPS', w / 2, h / 2 - 3); });
      put(new THREE.PlaneGeometry(64, 3.5), new THREE.MeshBasicMaterial({ map: ban }), 0, 9.6, 9.62);
      const teams = [0xe8002d, 0xb7bcc2, 0x1e41ff, 0xff8000, 0x00a19b, 0x006f62, 0xffffff, 0x0a1f44, 0x2b2b2b, 0xff87bc], doors = [];
      for (let k = 0; k < 14; k++) {
        const u = -65 + k * 10, ii = wrap(Math.round(u / SEG)), p = at(ii, side * (WALL + 14.55));
        doors.push({ x: p[0], y: Y[ii] + 2.0, z: p[1], r: -T[ii], sx: 7.4, sy: 3.8, sz: 0.3, c: teams[k % teams.length] });
      }
      added.push(instanced(new THREE.BoxGeometry(1, 1, 1), lam(0xffffff), doors, false));
      // Ferris wheel in the paddock (photo d)
      const wp = at(st(910), side * (WALL + 78)), W = new THREE.Group(); W.position.set(wp[0], gAt(wp[0], wp[1]), wp[1]); W.rotation.y = -T[st(910)]; scene.add(W); added.push(W);
      const R = 22, hub = R + 4, bx = [[0, 1.2, 0, 22, 2.4, 9]];
      for (const zz of [-3.5, 3.5]) bx.push([4.5, hub / 2, zz, 1.0, 27.5, 1.0, 0.333], [-4.5, hub / 2, zz, 1.0, 27.5, 1.0, -0.333]);
      for (let k = 0; k < 8; k++) { const an = k * Math.PI / 8; for (const zz of [-1.6, 1.6]) bx.push([0, hub, zz, 2 * R, 0.25, 0.25, an]); }
      for (let k = 0; k < 16; k++) { const an = k * Math.PI / 8; bx.push([Math.cos(an) * R, hub + Math.sin(an) * R - 1.6, 0, 2.6, 2.4, 2.4]); }
      const rm = lam(0xe9ecef), wm = new THREE.Mesh(mergeBoxes(THREE, bx), rm); W.add(wm); disposeList.push(wm.geometry);
      for (const zz of [-1.6, 1.6]) { const tg = new THREE.TorusGeometry(R, 0.4, 5, 36), tm = new THREE.Mesh(tg, rm); tm.position.set(0, hub, zz); W.add(tm); disposeList.push(tg); }
      // Campsite tents south of the paddock
      const tents = [], tc = [0xe8631a, 0xf2c230, 0x2f5fb0, 0xd8302f, 0x2fa66a, 0xf4f4f4, 0x7b4fb0];
      for (let k = 0, tries = 0; k < 80 && tries++ < 800;) {
        const ii = wrap(N - 70 + Math.floor(rand() * 110)), p = at(ii, side * (WALL + 90 + rand() * 70));
        if (clearOf(p[0], p[1]) < WALL + 60 || Math.hypot(p[0] - wp[0], p[1] - wp[1]) < 40) continue;
        tents.push({ x: p[0], y: gAt(p[0], p[1]) + 1.0, z: p[1], r: rand() * 3, s: 0.8 + rand() * 0.5, c: tc[Math.floor(rand() * tc.length)] }); k++;
      }
      added.push(instanced(new THREE.ConeGeometry(2.4, 2.0, 4), lam(0xffffff), tents, false));
    }

    // Taller Ardennes conifers, dense near the track and thinning out; a few autumn deciduous trees
    const camp = (x, z) => { const n = near(x, z), i = n.i; if (!(i >= N - 100 || i <= 60) || n.d > WALL + 170) return false; return ((x - track.P[i][0]) * NR[i][0] + (z - track.P[i][1]) * NR[i][1]) < 0; };
    const inStand = (x, z) => { if (!frame) return false; const dx = x - frame.B[0], dz = z - frame.B[1], u = dx * frame.f[0] + dz * frame.f[1], v = dx * frame.n[0] + dz * frame.n[1]; return Math.abs(u) < frame.len / 2 + 8 && v > -3 && v < frame.depth + 9; };
    const trunks = [], trees = [], greens = [0x1b3a24, 0x304832, 0x132c20, 0x405132];
    for (let tries = 0; trunks.length < (ctx.quality==="low"?3900:9300) && tries++ < 78000;) {
      const x = track.BX[0] - 330 + rand() * (track.BX[1] - track.BX[0] + 660), z = track.BZ[0] - 330 + rand() * (track.BZ[1] - track.BZ[0] + 660), nn = near(x, z), d = nn.d;
      if (d < Math.max(track.left[nn.i],track.right[nn.i])+8 || rand() > (d < WALL + 60 ? 1 : d < 180 ? 0.5 : 0.14) || (inZ(nn.i,EAU)&&d<105)||camp(x, z) || inStand(x, z)) continue;
      const s = 1.7 + rand() * 0.8, gy = gAt(x, z) - 0.3 * s, c = greens[Math.floor(rand() * greens.length)], r = rand() * 6;
      trunks.push({ x, y: gy + 1.5 * s, z, s });
      trees.push({x,y:gy,z,s,r,c});
    }
    // Fill the steep right bank without blocking the climb or the chalet.
    for(let j=0;j<185;j++){
      const i=track.station(795+j*3),l=track.right[i]+12+(j*17%26);
      const [x,z]=track.at(i,l);
      if(track.clearOf(x,z)<18)continue;
      const y=gAt(x,z)-1,s=1.22+rand()*.87;
      trees.push({x,y,z,s,r:rand()*6,c:greens[j%4]});
      trunks.push({x,y:y+1.5*s,z,s});
    }
    const crown=new THREE.PlaneGeometry(4.8,12).translate(0,6,0);
    const treeMat=foliage(ctx,true);
    added.push(
      instanced(new THREE.CylinderGeometry(.13,.27,3,5),lam(0x392a21),trunks,false),
      instanced(crown,treeMat,crossed(trees),false)
    );
    const aT = [], aB = [], autumn = [0x637d36,0x40592e,0x7f933b,0x426740,0x425d22];
    for (let tries = 0; aT.length < 130 && tries++ < 4000;) {
      const x = track.BX[0] - 100 + rand() * (track.BX[1] - track.BX[0] + 200), z = track.BZ[0] - 100 + rand() * (track.BZ[1] - track.BZ[0] + 200), d = near(x, z).d;
      if (d < WALL + 8 || d > WALL + 80 || camp(x, z) || inStand(x, z)) continue;
      const s = 1.3 + rand() * 0.7, gy = gAt(x, z);
      aT.push({ x, y: gy + 2 * s, z, s }); aB.push({ x, y: gy + 5.8 * s, z, sx:s*1.17,sy:s*.88,sz:s, c: autumn[Math.floor(rand() * autumn.length)] });
    }
    added.push(instanced(new THREE.CylinderGeometry(0.35, 0.5, 4, 5), lam(0x5a4632), aT, false), instanced(new THREE.PlaneGeometry(8,7.6),foliage(ctx),crossed(aB),false));

    return added;
  }


    // ---- Terrain that follows the road (E2). Opt-in helper, used by Silverstone. ----
  // Returns { mesh, heightAt(x, z[, nn]), nearest(x, z) }. One mesh, vertex colours, built once.
  function addTerrain(ctx, o = {}) {
    const { THREE, scene, track, disposeList } = ctx;
    const { N, P, Y, WALL, BX, BZ } = track;
    const cell = o.cell || (ctx.quality==='low'?20:14), margin = o.margin || 260, rough = o.rough === undefined ? 3.0 : o.rough;
    const ss = t => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
    const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
    const vnoise = (x, z) => {
      const xi = Math.floor(x), zi = Math.floor(z), fx = ss(x - xi), fz = ss(z - zi);
      const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
      return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
    };
    const nearest = o.nearest||((x, z) => {
      let b = 1e18, bi = 0;
      for (let i = 0; i < N; i++) { const d = (P[i][0] - x) ** 2 + (P[i][1] - z) ** 2; if (d < b) { b = d; bi = i; } }
      return { d: Math.sqrt(b), i: bi, y: Y[bi] };
    });
    // below the road edge near the track, rolling farmland further out; never above the road surface
    const heightAt = (x, z, nn) => {
      const n = nn || nearest(x, z), d = n.d;
      if(o.nearest){
        // Hold the terrain below the banked skirts, even at the Austin crest.
        const fall=ss((d-40)/92),swell=rough*(vnoise(x/115,z/115)-.33);
        return (n.y-3.2)*(1-fall)+(nearest.avgY(x,z)+swell)*fall;
      }
      const near = n.y - (.70 - 0.14 * ss((d - (WALL + 6)) / 20));
      const far = rough * vnoise(x / 230, z / 230) + 0.9 * vnoise(x / 75, z / 75);
      return near + (far - near) * ss((d - (WALL + 28)) / 90);
    };
    const x0 = BX[0] - margin, z0 = BZ[0] - margin;
    const nx = Math.ceil((BX[1] - BX[0] + 2 * margin) / cell), nz = Math.ceil((BZ[1] - BZ[0] + 2 * margin) / cell);
    const W = nx * cell, H = nz * cell, pos = [], col = [], uv = [], idx = [];
    const C = { base: [0.29, 0.54, 0.24], light: [0.40, 0.60, 0.27], dark: [0.22, 0.42, 0.20], wheat: [0.62, 0.61, 0.30], ploughed: [0.45, 0.36, 0.22] };
    const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = x0 + i * cell, z = z0 + j * cell, nn = nearest(x, z);
      pos.push(x, heightAt(x, z, nn), z); uv.push(i / nx, j / nz);
      let c = mix(C.dark, C.light, vnoise(x / 45, z / 45));
      if(o.colours)c=mix(...o.colours,.2+.8*vnoise(x/84,z/84));
      else if (nn.d > WALL + 70) {                       // patchwork of fields away from the circuit
        const f = vnoise(x / 170 + 7, z / 170 - 3), k = ss((f - 0.55) / 0.12), p = ss((vnoise(x / 130 - 5, z / 130 + 9) - 0.72) / 0.1);
        c = mix(mix(c, C.wheat, k * 0.75), C.ploughed, p * 0.7);
      } else c = mix(c, C.base, 0.5);
      col.push(c[0], c[1], c[2]);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    const mat = new THREE.MeshLambertMaterial({ map: o.map || null, vertexColors: true });
    const mesh=terrainMesh(ctx,geo,mat,nx,nz,cell);
    return { mesh, heightAt, nearest };
  }

    // ---- Silverstone ------------------------------------------------------------
  // Layout: clockwise on screen. Abbey (R), Farm (L), Village (R), The Loop (L), Aintree (R),
  // Wellington straight, Brooklands (L), Luffield (R), Woodcote (R), Copse (R), Maggotts-Becketts-Chapel,
  // Hangar straight, Stowe (R), Vale (L), Club (R), back onto the Hamilton straight with the Wing.
  function buildSilverstone(ctx) {
    const { THREE, scene, track, tex, speckle, instanced, lam, ribbon, disposeList, rand } = ctx;
    const { N, T, WALL, HW, CURB, Y, CURV, GRAVEL, BX, BZ, at, clearOf } = track;
    const added = [];
    const mk = (w, h, d, mat, x, y, z, g) => {
      const geo = new THREE.BoxGeometry(w, h, d), m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z); g.add(m); disposeList.push(geo); return m;
    };
    const c0=track.station(25),a0=T[c0];

    // Low English horizon
    addHillRing(ctx, added, [[1440, 47, 0x86a686], [1220, 32, 0x6c9967]]);

    const grassTex = tex(256, 256, speckle('#4a8a3c', 2600, 'rgba(190,230,120,.16)', 'rgba(0,40,0,.18)', 3), 220, 220);
    const detailTex = tex(256, 256, speckle('#e6e6e6', 2600, 'rgba(255,255,255,.2)', 'rgba(0,0,0,.14)', 3), 150, 150);
    const sandTex = tex(128, 128, speckle('#bf9e6c', 1500, 'rgba(255,240,200,.3)', 'rgba(80,55,30,.3)', 3), 1, 1);
    buildCommonTrack(ctx, {
      groundTex: grassTex, groundY: -4.5, runoffTex: sandTex,
      shoulderA: '#56a247', shoulderB: '#4b9140',
      curbA: 0xd61f1f, curbB: 0xf4f4f4,
      wallOpts: { colorA: '#d61f1f', colorB: '#f4f4f4', base: '#d9dde0', emissive: 0x15171a }
    });
    const terr = addTerrain(ctx, { map: detailTex });
    added.push(terr.mesh);
    const hAt = terr.heightAt;
    ctx.terrainHeightAt = hAt;

    addSponsorBoards(ctx, added, [
      {text:'UNITED KINGDOM',bg:'#192549',fg:'#fff'},
      {text:'ApexGP',bg:'#bc1635',fg:'#fff'}
    ]);

    // White grid boxes (positions match gridIdx / gridLat in index.html)
    {
      const g = [];
      for (let s = 0; s < 8; s++) {
        const i = N - 3 - s * 3, lat = s % 2 ? -3.6 : 3.6, p = at(i + 2, lat), y = Y[i] + 0.05, r = -T[i];
        g.push({ x: p[0], y, z: p[1], r, sx: 0.2, sy: 0.03, sz: 2.6, c: 0xffffff });
        for (const e of [-1.3, 1.3]) { const q = at(i + 1, lat + e); g.push({ x: q[0], y, z: q[1], r, sx: 1.4, sy: 0.03, sz: 0.16, c: 0xffffff }); }
      }
      added.push(instanced(new THREE.BoxGeometry(1, 1, 1), lam(0xffffff), g, false));
    }

    // Luffield lawn with gold ApexGP logo and mown stripes (centre = middle of the Luffield turn)
    let lawn = null;
    {
      const [x, z] = at(track.station(2210),52), r = Math.min(26, clearOf(x, z) - WALL - 3);
      if (r >= 8) {
        lawn = { x, z, r };
        const logoTex = tex(512, 512, (g, w, h) => {
          for (let k = 0; k < 16; k++) { g.fillStyle = k % 2 ? '#0c6a36' : '#12803f'; g.fillRect(0, k * h / 16, w, h / 16 + 1); }
          g.fillStyle = '#e2c46b'; g.font = 'bold 118px Arial, Helvetica, sans-serif';
          g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ApexGP', w / 2, h / 2);
        }, 1, 1);
        const geo = new THREE.CircleGeometry(r, 32), mat = new THREE.MeshBasicMaterial({ map: logoTex, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
        const m = new THREE.Mesh(geo, mat);
        m.rotation.x = -Math.PI / 2; m.position.set(x, hAt(x, z) + 0.08, z);
        scene.add(m); added.push(m); disposeList.push(geo, mat);
      }
    }

    // Grandstands on the outside of the Hamilton straight, very deep
    addStands(ctx, added, [[c0 - 45, -1], [c0 + 35, -1]], { roof: 0xf2f4f6, base: 0x9aa3ad, len: 50, rows: 8, step: 60 });

    // The Wing (inside of the start straight): glass front, angled solar-panel roof, timing tower, sign
    {
      const c = at(c0, WALL + 26), g = new THREE.Group();
      g.position.set(c[0], Y[c0], c[1]); g.rotation.y = -a0; scene.add(g); added.push(g);
      const glass = lam(0x2b3a48), white = lam(0xe9eef1), silver = lam(0xc9d0d6);
      const solarTex = tex(256, 64, (gg, w, h) => {
        gg.fillStyle = '#1b2a49'; gg.fillRect(0, 0, w, h); gg.strokeStyle = '#a9bbdc'; gg.lineWidth = 1;
        for (let x = 0; x <= w; x += 16) { gg.beginPath(); gg.moveTo(x, 0); gg.lineTo(x, h); gg.stroke(); }
        for (let y = 0; y <= h; y += 16) { gg.beginPath(); gg.moveTo(0, y); gg.lineTo(w, y); gg.stroke(); }
      }, 12, 2);
      const solar = new THREE.MeshLambertMaterial({ map: solarTex, emissive: 0x0b1226 }); disposeList.push(solar);
      mk(180, 4.2, 13, glass, 0, 2.1, 0, g);
      mk(180, 1.4, 12.4, white, 0, 4.9, 0, g);
      mk(180, 3.2, 12.4, glass, 0, 7.2, 0, g);
      const roof = mk(190, 0.5, 26, solar, 0, 10.6, -1, g); roof.rotation.x = -0.12;
      mk(190, 0.3, 0.5, silver, 0, 9.5, -13.6, g);
      mk(10, 30, 10, white, 78, 15, 0, g);
      mk(12, 5, 12, glass, 78, 31.5, 0, g);
      mk(14, 0.6, 14, silver, 78, 34.3, 0, g);
      mk(0.5, 10, 0.5, silver, 78, 39.5, 0, g);
      const signTex = tex(512, 64, (gg, w, h) => {
        gg.fillStyle = '#0f2a5e'; gg.fillRect(0, 0, w, h); gg.fillStyle = '#e10600'; gg.fillRect(0, h - 8, w, 8);
        gg.fillStyle = '#ffffff'; gg.font = 'italic bold 44px Arial, Helvetica, sans-serif'; gg.textAlign = 'center'; gg.textBaseline = 'middle';
        gg.fillText('Silverstone', w / 2, h / 2 - 3);
      }, 1, 1);
      const sGeo = new THREE.PlaneGeometry(70, 6), sMat = new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide });
      const sign = new THREE.Mesh(sGeo, sMat);sign.scale.x=-1; sign.position.set(-35, 9.3, -6.4); sign.rotation.y = Math.PI;
      g.add(sign); disposeList.push(sGeo, sMat);
    }

    // Corner stands: Abbey, Aintree, Copse, Becketts, Stowe, Club
    addStands(ctx, added, [
      ...[[430,-1],[1260,1],[3050,-1],[4000,-1],[5070,-1],[5760,-1]].map(([d,s])=>[track.station(d),s])
    ], { roof: 0xd8262f, base: 0x8c929c, len: 22, rows: 5 });

    // English oaks (on the terrain), kept clear of the grid area and the lawn
    {
      const trunks = [], crowns = [], decCols = [0x437a2e, 0x598f32, 0x3b6e28, 0x6a9a38];
      let tries = 0;
      while (trunks.length < 130 && tries++ < 6000) {
        const x = BX[0] - 140 + rand() * (BX[1] - BX[0] + 280), z = BZ[0] - 140 + rand() * (BZ[1] - BZ[0] + 280), nn = terr.nearest(x, z), d = nn.d;
        const di = Math.abs(nn.i - c0), nearStart = Math.min(di, N - di) < 110;
        if (d < WALL + 10 || (nearStart && d < WALL + 60) || (d > 160 && rand() < 0.5)) continue;
        if (lawn && Math.hypot(x - lawn.x, z - lawn.z) < lawn.r + 4) continue;
        const s = 0.9 + rand() * 0.8, y = hAt(x, z, nn);
        trunks.push({ x, y: y + 1.2 * s, z, s });
        crowns.push({ x, y: y + 4.1 * s, z, sx: s * 1.3, sy: s, sz: s * 1.3, r: rand() * 6.28, c: decCols[Math.floor(rand() * decCols.length)] });
      }
      added.push(
        instanced(new THREE.CylinderGeometry(0.3, 0.46, 2.4, 5), lam(0x5c3e24), trunks, true,320,true),
        instanced(new THREE.DodecahedronGeometry(2.1, 1), lam(0xffffff), crowns, true,320,true)
      );
    }

    // Hedgerows: straight dark-green chains marking the fields
    {
      const hedges = [];
      for (let k = 0, tries = 0; k < 12 && tries < 500; tries++) {
        const x = BX[0] - 120 + rand() * (BX[1] - BX[0] + 240), z = BZ[0] - 120 + rand() * (BZ[1] - BZ[0] + 240);
        const ang = (rand() < 0.5 ? 0 : Math.PI / 2) + (rand() - 0.5) * 0.3, seg = []; let ok = true;
        for (let u = 0; u < 8; u++) {
          const px = x + Math.cos(ang) * u * 12, pz = z + Math.sin(ang) * u * 12, nn = terr.nearest(px, pz);
          if (nn.d < WALL + 30) { ok = false; break; }
          seg.push({ x: px, y: hAt(px, pz, nn) + 0.8, z: pz, r: -ang, sx: 12.4, sy: 1.6, sz: 1.8, c: 0x2f5f2a });
        }
        if (ok) { hedges.push(...seg); k++; }
      }
      if (hedges.length) added.push(instanced(new THREE.BoxGeometry(1, 1, 1), lam(0xffffff), hedges, false));
    }

    // Broken cloud layer: 18 soft quads merged into one draw call
    {
      const pos = [], uv = [];
      for (let k = 0; k < 18; k++) {
        const cx = (rand() - 0.5) * 1800, cz = (rand() - 0.5) * 1800, cy = 190 + rand() * 70, w = 160 + rand() * 160, d = w * (0.5 + rand() * 0.4);
        pos.push(cx - w / 2, cy, cz - d / 2, cx + w / 2, cy, cz - d / 2, cx + w / 2, cy, cz + d / 2, cx - w / 2, cy, cz - d / 2, cx + w / 2, cy, cz + d / 2, cx - w / 2, cy, cz + d / 2);
        uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
      }
      const cloudTex = tex(128, 128, (g, w, h) => {
        const gr = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
        gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
      }, 1, 1);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      const mat = new THREE.MeshBasicMaterial({ map: cloudTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
      const m = new THREE.Mesh(geo, mat); m.frustumCulled = false;
      scene.add(m); added.push(m); disposeList.push(geo, mat);
    }

    return added;
  }

    // Small track outline for map cards (E4). Returns an SVG path string in a w x h box, start/finish marker included.
  function outlinePath(def, w, h, pad = 6) {
    const { P, N } = buildTrackData(def);
    let x0 = 1e18, x1 = -1e18, z0 = 1e18, z1 = -1e18;
    for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    const k = Math.min((w - 2 * pad) / (x1 - x0), (h - 2 * pad) / (z1 - z0));
    const ox = (w - (x1 - x0) * k) / 2 - x0 * k, oz = (h - (z1 - z0) * k) / 2 - z0 * k;
    const f = v => Math.round(v * 10) / 10;
    let d = '';
    for (let i = 0; i < N; i += 3) d += (i ? 'L' : 'M') + f(P[i][0] * k + ox) + ' ' + f(P[i][1] * k + oz);
    d += 'Z';
    const sx = f(P[0][0] * k + ox), sz = f(P[0][1] * k + oz);
    return d + 'M' + (sx - 2.5) + ' ' + sz + 'a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0Z';
  }


  // ---- Env builder registry -----------------------------------------------
  // Follow each embankment from its own rail. Clamp its outer edge to
  // neighbouring roads, especially the two halves of a hairpin.
  function addBanks(ctx,forest) {
    const {THREE,scene,track,rand,disposeList,instanced,lam}=ctx;
    const {N,P,at,SEG,T,Y,bank,left,right}=track,nearest=makeNearest(track);
    const crowns=[],trunks=[],boxes=[],people=[];
    const pos=[],colors=[],indices=[];
    const grass=new THREE.Color(forest?0x41592c:0x577937);
    const grassShade=new THREE.Color(forest?0x21321e:0x374f21);
    for(const side of [-1,1]){
      const rail=side<0?left:right;
      const start=pos.length/3;
      for(let i=0;i<N;i++){
        const s=i*SEG,off=side*rail[i],y=Y[i]+bank[i]*off;
        const wooded=forest&&s>4420&&s<24950;
        const open=wooded&&(s>11900&&s<12450||s>18370&&s<18790||s>22600&&s<23470);
        const hill=Math.sin(s*.012+side*1.9)*.45+Math.sin(s*.024)*.12;
        const rise=wooded&&!open?.36+hill:.09+hill*.14;
        const shades=[0,.08,.26,.66,.84];
        // Limit inward strips to the local radius so faces do not fan
        // across the asphalt on the inside of a bend.
        const maxOffset=.88/Math.max(.001,track.CURV[i]*side);
        // End the bank at the watershed between adjacent strands. A long
        // triangle to a distant low vertex can otherwise cut through the
        // other road even when both end points are clear.
        let span=Math.max(1,maxOffset-rail[i]);
        if(span>5){
          let previous=0;
          for(const d of [5,16,32,52,80,115]){
            const r=Math.min(span,d);
            if(nearest(...at(i,off+side*r)).d<rail[i]+r-2){
              let lo=previous,hi=r;
              for(let iter=0;iter<4;iter++){
                const mid=(lo+hi)/2;
                if(nearest(...at(i,off+side*mid)).d<rail[i]+mid-2)hi=mid;
                else lo=mid;
              }
              span=lo;break;
            }
            if(r===span)break;
            previous=r;
          }
        }
        let ridge=y;
        const grades=[];
        for(const [j,distance] of [0,5,16,44,115].entries()){
          const metres=Math.min(distance,span);
          const [x,z]=at(i,off+side*metres);
          // The steep Eifel cuttings level off beyond the trees. Extending
          // their grade to the full skirt would expose its underside.
          const run=forest?Math.min(24,metres):metres;
          let h=y-.14+rise*run;
          if(j>=2){
            const q=nearest(x,z);
            if(q.d<metres-2)h=Math.min(h,q.y-(q.d<22?8:3));
            if(j===4)h=forest?Math.min(h,y)-16:h-16;
          }
          grades.push([metres,h]);
          if(j===2)ridge=h;
          pos.push(x,h,z);
          const tint=grass.clone().lerp(grassShade,shades[j]+rand()*.085);
          colors.push(tint.r,tint.g,tint.b);
          if(j&&(forest||Math.abs(s-4930)>35)){
            const a=start+i*5+j-1,b=start+((i+1)%N)*5+j-1;
            if(side>0)indices.push(a,a+1,b,b,b+1,a+1);
            else indices.push(a,b,a+1,b,a+1,b+1);
          }
        }
        if(!wooded||open||ridge<y-6)continue;
        for(let row=0;row<3;row++){
          if(row===0&&rand()<.36)continue;
          const u=4+row*10+rand()*(6+row*6);
          const [x,z]=at(i,off+side*u);
          const q=nearest(x,z);
          if(u>=span||q.d<Math.max(left[q.i],right[q.i])+6.4)continue;
          // Sample the actual chord on this row of the bank, including
          // the flattened shoulder and the drop towards the next valley.
          const j=grades.findIndex(g=>g[0]>=u);
          const [a,ha]=grades[j-1],[b,hb]=grades[j];
          const base=ha+(hb-ha)*(u-a)/(b-a)-2.1,ht=12+rand()*9+row*2;
          const color=[0x1d3925,0x2c4528,0x25472b,0x385029,0x435b2f,0x233f2a][Math.floor(rand()*6)];
          crowns.push({x,z,y:base+ht*.5,r:rand()*6.28,sx:3+rand()*3,sy:ht,sz:3+rand()*3,c:color});
          if(row===0)trunks.push({x,z,y:base+ht*.18,sx:.36,sy:ht*.44,sz:.36});
        }
      }
    }
    const turf=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,emissive:ctx.night?0x030705:0x0c180c});
    disposeList.push(turf);
    // Limit the terrain submitted to each camera, including rear views.
    for(let k=0;k<indices.length;k+=24*112){
      const chunk=indices.slice(k,k+24*112),verts=[],tints=[],local=new Map();
      const faces=chunk.map(index=>{
        if(!local.has(index)){
          local.set(index,local.size);
          for(let j=0;j<3;j++){verts.push(pos[3*index+j]);tints.push(colors[3*index+j])}
        }
        return local.get(index);
      });
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
      g.setAttribute('color',new THREE.Float32BufferAttribute(tints,3));
      g.setIndex(faces);g.computeVertexNormals();
      const surface=new THREE.Mesh(g,turf);
      surface.renderOrder=3;
      scene.add(surface);disposeList.push(g);
    }
    if(crowns.length){
      const pines=new THREE.PlaneGeometry(2,1.08);
      instanced(pines,foliage(ctx,true),crossed(crowns),false);
      instanced(new THREE.BoxGeometry(1,1,1),lam(0x564639),trunks,false);
    }
    function block(i,lat,h,sx,sy,sz,c){
      const [x,z]=at(i,lat);
      boxes.push({x,z,y:Y[i]+h,r:-T[i],sx,sy,sz,c});
    }
    function stand(d,side,rows){
      const i=track.station(d),r=-T[i],extra=standRail(track,i,side,25)-track.WALL;
      for(let j=0;j<rows;j++){
        const off=side*(16+extra+j*1.5);
        block(i,off,j*.54,24,2+j*1.1,1.55,j%2?0xc9c9bf:0x77848f);
        const [cx,cz]=at(i,off);
        for(let k=-11;k<12;k++){
          if(rand()<.19)continue;
          people.push({x:cx+Math.cos(r)*k,z:cz-Math.sin(r)*k,y:Y[i]+1.4+j*1.09,r,
            sx:.5,sy:.85,sz:.46,c:[0xd9e4ec,0xe42e2a,0x214269,0x262934,0xf4bb33][Math.floor(rand()*5)]});
        }
      }
      block(i,side*(21+extra),rows*1.1+3,25,.45,14,0xe3e5df);
      for(const u of [-2,2])block((i+u+N)%N,side*(26+extra),5,.45,12,.45,0x3d4349);
    }
    for(let k=-4;k<9;k++){
      const i=track.station(k*24);
      block(i,21,3.6,24.1,10,16,0x9b9b94);
      block(i,20,9,24.1,2.8,16,0x344456);
      block(i,20,10.6,24.3,.65,18,0xd3d5d4);
      block(i,12.9,5.3,24,.7,.5,0xbd202e);
      for(let j=-2;j<=2;j+=2)block((i+j+N)%N,13,2.2,7,4.4,.38,0x222930);
      stand(k*24,-1,7);
    }
    if(!forest){
      for(const [d,side] of [[685,-1],[1220,-1],[2950,1],[5400,-1]])for(let k=-2;k<=2;k++)stand(d+k*24,side,5);
    }else{
      for(let k=0;k<5;k++)stand(18452+k*24,-1,3);
      for(let k=0;k<4;k++)stand(1900+k*24,-1,6);
      for(const d of [6160,21300,22500,23410]){
        const i=track.station(d);
        for(const sign of [-1,1])block(i,sign*11,3,1.4,8,1.2,0x42464c);
        block(i,0,7,3.8,2,24,0x253444);
        block(i,0,6,4,.28,24,0xcb1d29);
      }
    }
    instanced(new THREE.BoxGeometry(1,1,1),lam(0xffffff),boxes,true);
    // Rows face the racing surface. Two-sided cards retain the seat
    // colours while avoiding thousands of hidden box faces.
    const crowd=lam(0xffffff);
    crowd.side=THREE.DoubleSide;
    const phase={value:0},start=scene.children.length;
    crowd.onBeforeCompile=shader=>{
      shader.uniforms.phase=phase;
      shader.vertexShader='uniform float phase;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n transformed.y+=.1*(position.y+.5)*sin(phase+instanceMatrix[3].x*7.);');
    };
    instanced(new THREE.PlaneGeometry(1,1),crowd,people,false);
    for(const cell of scene.children.slice(start))cell.onBeforeRender=()=>{if(CircuitFX.enabled("crowd"))phase.value=clock*3};

  }

  function buildEifel(ctx){
    buildCommonTrack(ctx,{groundY:-8,wallOpts:{base:'#b8c4ca'}});
    addBanks(ctx,true);
    const {station,width}=ctx.track,lo=station(16265),hi=station(16412);
    ctx.ribbon(i=>-width[i]+.28,1.45,.036,{layer:5,when:i=>i>=lo&&i<hi,
      map:ctx.scuff,sub:2,color:i=>[0x706e67,0x79766a,0x716e62,0x67655e,0x6c6960][i%5]});
    // Polished lines left in the concrete bowl.
    for(const z of [-3.85,-2.25]){
      ctx.ribbon(z-.17,z+.17,.038,{layer:6,when:i=>i>=lo&&i<hi,map:ctx.scuff,tint:0x373631,opacity:.25});
    }
    addSponsorBoards(ctx,[],[{text:'GERMANY',bg:'#242932',fg:'#ffe9ad'},{text:'ApexGP',bg:'#9f1228',fg:'#fff'}],8,i=>i>station(3500)&&i<station(23800));
  }
  function addSuzukaPark(ctx){
    const {THREE,track,scene,lam,box,instanced,rand,disposeList}=ctx;
    const {at,station,Y,N,SEG,left,right}=track,nearest=makeNearest(track);
    // Place the wheel on the park side behind the final chicane.
    const origin=station(5490),[x,z]=at(origin,-125);
    const frame=new THREE.Group();
    frame.position.set(x,Y[origin]+34,z);frame.rotation.y=-.80;scene.add(frame);
    const white=lam(0xe5e6e2),red=lam(0xbe182d);
    if(ctx.night){red.emissive.setHex(0xe42042);white.emissive.setHex(0x67788b)}
    const rim=new THREE.TorusGeometry(29,.52,6,56);
    disposeList.push(rim);
    for(const dz of [-1.6,1.6]){
      const hoop=new THREE.Mesh(rim,red);
      hoop.position.z=dz;frame.add(hoop);
    }
    const spokes=[],gondolas=[];
    for(let i=0;i<32;i++){
      const a=i*Math.PI/16,c=Math.cos(a),s=Math.sin(a);
      spokes.push([14.5*c,14.5*s,0,29,.26,.26,a]);
      gondolas.push([29*c,29*s-1,0,2.45,2.4,4,0]);
    }
    for(const side of [-1,1])spokes.push([side*8,-19,0,2.1,42,3.7,side*.4]);
    for(const [parts,mat] of [[spokes,white],[gondolas,red]]){
      const geom=mergeBoxes(THREE,parts);
      frame.add(new THREE.Mesh(geom,mat));disposeList.push(geom);
    }
    box(6,6,6,red,0,0,0,frame,false);
    const trees=[],trunks=[];
    for(let i=0;i<N;i+=2){
      const d=i*SEG;
      if(d<800||d>5170||Math.abs(d-2550)<110||Math.abs(d-4930)<130)continue;
      for(const side of [-1,1]){
        const off=(side>0?right:left)[i]+9+rand()*20;
        const [tx,tz]=at(i,side*off);
        if(nearest(tx,tz).d<off-2||rand()<.28)continue;
        const h=5+rand()*6;
        const base=Y[i]+track.bank[i]*side*(side>0?right:left)[i]-.14+
          (.09+.14*(Math.sin(d*.012+side*1.9)*.45+Math.sin(d*.024)*.12))*
          (off-(side>0?right:left)[i]);
        trees.push({x:tx,z:tz,y:base+h*.62,sx:h*.55,sy:h*.59,sz:h*.54,
          c:rand()<.5?0x395b28:0x295434});
        trunks.push({x:tx,z:tz,y:base+1,sx:.65,sy:9,sz:.65});
      }
    }
    instanced(new THREE.PlaneGeometry(2.4,1.86),foliage(ctx),crossed(trees),false);
    instanced(new THREE.BoxGeometry(1,1,1),lam(0x534339),trunks,false);
  }

  function buildSuzuka(ctx){
    buildCommonTrack(ctx,{groundY:-5,wallOpts:{colorA:'#208751',colorB:'#eef1eb'}});
    addBanks(ctx,false);
    addSuzukaPark(ctx);
    addSponsorBoards(ctx,[],[{text:'JAPAN',bg:'#fcfaf7',fg:'#be1630'},{text:'ApexGP',bg:'#bb172b',fg:'#fff'}],8,i=>Math.abs(i-ctx.track.station(2550))<18);
    const {track,box,lam}=ctx,{at,Y,T,station}=track;
    const i=station(ctx.mapDef.landmarks.Overpass);
    const [x,z]=at(i,0),concrete=lam(0x85898a),girder=lam(0x243f48);
    const slab=box(42,.68,17.8,concrete,x,Y[i]-.51,z);
    slab.rotation.y=-T[i];
    for(const side of [-1,1]){
      const [a,b]=at(i,side*8.72);
      box(42,.85,.38,girder,a,Y[i]-.45,b).rotation.y=-T[i];
      const j=i+side*5,[cx,cz]=at(j,0);
      box(2,7,17.8,concrete,cx,Y[j]-3.6,cz).rotation.y=-T[i];
    }
  }
  // A common banked road mesh keeps the visual edge, contact patch and wet
  // surface on the same samples. Runoff paint follows the variable rail.
  function buildGrandPrix(ctx){
    const {THREE:G,track:t,mapDef:def,tex,speckle,ribbon,rand,instanced,lam}=ctx;
    const {id,ground}=def,desert=id==='bahrain',texas=id==='cota',brazil=id==='interlagos';
    const [base,accent,title,paint,bands]={
      shanghai:['#cc1530','#ffcc53','SHANGHAI','#408951',[[.43,0x148e70],[.49,0xfaf9ec],[1,0x38765c]]],
      bahrain:['#102044','#edbc72','BAHRAIN','#d2ad82',[[.14,0x26adad],[.2,0xeeeeed],[.7,0xae8868],[1,0xd4b27e]]],
      cota:['#193c78','#f42a44','AUSTIN','#829144',[[.28,0xc52038],[.36,0xffffff],[.65,0x254f98],[.73,0xffffff],[1,0xc52038]]],
      interlagos:['#006342','#fde047','SÃO PAULO','#488034',[[.1,0xf2d642],[.74,0x109060],[.79,0xffffff],[1,0x2d5640]]]
    }[id];
    const verge=tex(256,256,speckle(paint,9300,'#ffffff23','#27130a33',2.8),1,1);
    const wide=i=>Math.abs(t.CURV[i])>.002;
    function runoff(side,curb,wall,exit){
      const edge=i=>side*t.width[i],limit=side<0?t.left:t.right;
      const painted=i=>exit(i)||limit[i]-t.width[i]>6.25;
      const line=f=>i=>curb(i)+(wall(i)-curb(i))*f;
      let last=curb;
      for(const [f,tint] of bands){
        const to=line(f);
        ribbon(last,to,.001,{tint,map:ctx.scuff,when:painted,layer:2});
        last=to;
      }
      // Along the straight keep a continuous, narrow apron beyond the line.
      ribbon(edge,i=>edge(i)+side*(texas?2.7:1.65),-.018,
        {tint:bands[0][1],when:i=>!painted(i)&&!wide(i),layer:2});
    }
    buildCommonTrack(ctx,{groundY:-8,kerbs:ground.curb,verge:{map:verge,tint:0xb9b9b9,layer:1},runoff,
      wallOpts:{colorA:base,colorB:'#f7f5ed',base:'#e2e6e7',emissive:0x16191f}});
    addSponsorBoards(ctx,[],[
      {text:'ApexGP',bg:base,fg:'#fff',stripe:accent},
      {text:title,bg:'#121c2c',fg:'#fff',stripe:base},
      {text:'ApexGP',bg:'#faf9ee',fg:base,stripe:base},
      {text:'ApexGP',bg:base,fg:'#fff',stripe:'#fff'}
    ],6);
    const near=makeNearest(t);
    const c=new G.Color(ground.base);
    const {heightAt}=addTerrain(ctx,{nearest:near,rough:desert?23:texas?18:brazil?21:6,
      colours:[c.clone().multiplyScalar(.61).toArray(),c.clone().multiplyScalar(1.13).toArray()]});
    const trees=[],trunks=[];
    // Keep views from the grid and the tower unobstructed. Scatter farther
    // shelter belts in clumps, leaving open ground between groups of trees.
    if(!desert){
      for(let k=0;k<(texas?750:brazil?2200:1650);k++){
        const i=Math.floor(rand()*t.N),side=rand()<.5?-1:1,d=i*t.SEG;
        const offset=45+rand()*(texas?285:175);
        if(d<350||d>t.LEN-370||texas&&d>3980&&d<4800)continue;
        const [x,z]=t.at(i,side*offset),q=near(x,z);
        if(q.d<43||Math.sin(x*.029+z*.04)+Math.cos(z*.021)<(brazil?-.75:0))continue;
        const y=heightAt(x,z,q),h=(texas?5:9)+rand()*(brazil?13:7);
        trees.push({x,z,y:y+h*.76,r:rand()*6.28,sx:h*.49,sy:h*.58,sz:h*.49,
          c:[0x385729,0x254c2b,0x496032,0x2a593d][k%4]});
        trunks.push({x,z,y:y+h*.22,sx:.54,sy:h*.61,sz:.54});
      }
      instanced(new G.PlaneGeometry(2.3,1.9),foliage(ctx),crossed(trees),false);
      instanced(new G.BoxGeometry(),lam(0x594438),trunks,false);
    }
    if(brazil||id==='shanghai'){
      // Apartment clusters with setbacks, rooftop tanks and recessed windows.
      const palette=brazil?[0xf1d4b0,0xb7a39a,0xc8bfa8,0xb78563]:[0x859aa6,0x6b8799,0x9fa9aa,0xacb5bd];
      const facades=cityFacades(ctx),roofs=[],sites=[],plinths=[];
      for(let j=0;j<52;j++){
        const a=brazil?j*2.4+.13*Math.sin(j*.82):j*2.4,r=(brazil?515+97*Math.cos(a*4):820)+rand()*245;
        const x=r*Math.cos(a),z=r*.82*Math.sin(a);
        if(near(x,z).d<180)continue;
        for(let k=0;k<3;k++){
          const cx=x+k*36,cz=z+rand()*32,h=35+rand()*(brazil?70:99),paint=palette[(j+k)%4];
          const sx=brazil?17+k*5:19+k*3,sz=brazil?14:18,radius=Math.hypot(sx,sz)*.5;
          if(near(cx,cz).d<110+radius||sites.some(o=>Math.hypot(cx-o.x,cz-o.z)<radius+o.radius+2))continue;
          sites.push({x:cx,z:cz,radius});
          const ground=heightAt(cx,cz),top=ground+h+(brazil?17*Math.cos(a*3)+k*6:0);
          const base=ground+1.5;
          const foot=Math.min(-9,ground-6);
          plinths.push({x:cx,z:cz,r:a*.17,c:0x626c74,sx:sx+.7,sz:sz+.7,y:(base+foot)/2,sy:base-foot});
          const part={x:cx,z:cz,r:a*.17,c:paint};
          facades.tower({...part,sx,sz,y:(top+base)/2,sy:top-base},sites.length);
          roofs.push({...part,sx:sx+.7,sz:sz+.7,y:top,sy:1.3},
            {...part,sx:sx*.45,sz:10,y:top+2,sy:4,c:0x66717c});
        }
      }
      const trim=lam(0xffffff);
      const windows=facades.build();
      // In storms the camera ends just behind the fog. Fade the entire
      // skyline into the sky before the far plane slices the upper floors.
      if(ctx.mapDef.sky.far<500&&windows){
        trim.onBeforeCompile=windows.onBeforeCompile=shader=>{
          shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',`
            #include <fog_fragment>
            #if defined(USE_FOG) && !defined(FOG_EXP2)
              float haze=smoothstep(.73*fogFar,.98*fogFar,fogDepth);
              if(haze>fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711,.005837)))))discard;
            #endif
          `);
        };
      }
      instanced(new G.BoxGeometry(),trim,roofs.concat(plinths),false,0,true);
    }
    ctx.gp={base,accent,title,near,heightAt};
  }
  // All floors share one pair of tiled atlases. The UV origin changes by
  // elevation, even on the curved towers. Windows are the only emitters.
  function cityFacades(ctx){
    const {THREE:G,night,scene,tex,disposeList}=ctx;
    const pos=[],uv=[],colors=[],idx=[],paint=new G.Color();
    function atlas(lights){
      let seed=9257;
      const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      return tex(512,512,(g,w,h)=>{
        g.fillStyle=lights?'#000':night?'#1b2634':'#b4bfca';g.fillRect(0,0,w,h);
        for(let y=0;y<h;y+=16){
          const occupied=random(),warm=random()<.52;
          for(let x=0;x<w;x+=16){
            const on=random()<.09+occupied*.6,blind=random(),temp=random(),dim=random();
            if(lights&&!on)continue;
            g.fillStyle=lights?(warm!==(temp<.15)?'#ffd482':'#bce5ff'):
              (night?'#071528':blind<.35?'#4f7289':'#66889a');
            g.globalAlpha=lights ? .54+dim*.46 : 1;
            g.fillRect(x+1,y+2,14,11);
            g.fillStyle=lights?'#fff':'#98b1c0';g.fillRect(x+1,y+2,14,2);
            if(blind<.42){g.fillStyle=lights?'#140e0d':'#3b5466';g.fillRect(x+1,y+4,14,4)}
            if(x%64===0){g.fillStyle=lights?'#000':'#37485a';g.fillRect(x+7,y+2,1,11)}
          }
        }
        g.globalAlpha=1;
      },1,1);
    }
    // Corners run from bottom left to bottom right, then top right to top left.
    function face(a,b,c,d,tint,columns,rows,u=0,v=0){
      const k=pos.length/3;
      paint.setHex(tint);
      for(const p of [a,b,c,d]){pos.push(...p);colors.push(paint.r,paint.g,paint.b)}
      uv.push(u,v,u+columns,v,u+columns,v+rows,u,v+rows);
      idx.push(k,k+1,k+2,k,k+2,k+3);
    }
    function tower({x,y,z,sx,sy,sz,c,r=0},n){
      const dx=Math.cos(r),dz=-Math.sin(r);
      const v=(i,j,h)=>[x+dx*i*sx/2-dz*j*sz/2,y+h*sy/2,z+dz*i*sx/2+dx*j*sz/2];
      const sides=[[1,1],[-1,1],[-1,-1],[1,-1]];
      for(let i=0;i<4;i++){
        const a=sides[i],b=sides[(i+1)%4];
        face(v(...a,-1),v(...b,-1),v(...b,1),v(...a,1),c,
          Math.round((i%2?sz:sx)/2.6),Math.round(sy/3.6),n*7%32+i*3,n*11%32);
      }
    }
    function build(){
      if(!pos.length)return;
      const geo=new G.BufferGeometry();
      geo.setAttribute('position',new G.Float32BufferAttribute(pos,3));
      geo.setAttribute('uv',new G.Float32BufferAttribute(uv.map(f=>f/32),2));
      geo.setAttribute('color',new G.Float32BufferAttribute(colors,3));
      geo.setIndex(idx);geo.computeVertexNormals();
      const mat=new G.MeshLambertMaterial({map:atlas(false),vertexColors:true,side:G.DoubleSide,
        emissiveMap:night?atlas(true):null,emissive:night?(ctx.mapDef.id==='singapore'?0x829fc1:0xfff9ef):0});
      // Fade bright upper floors a little later in clear weather only.
      if(night&&ctx.mapDef.sky.far>700){
        mat.onBeforeCompile=skylineFog;
      }
      const mesh=new G.Mesh(geo,mat);mesh.name='City windows';scene.add(mesh);disposeList.push(geo,mat);
      return mat;
    }
    function skylineFog(shader){
      shader.vertexShader=shader.vertexShader.replace('#include <fog_vertex>',
        '#include <fog_vertex>\n#ifdef USE_FOG\nfogDepth *= 0.83;\n#endif');
    }
    return {tower,face,build,skylineFog};
  }

  const BUILDERS = {
    nurburgring24h:buildEifel,suzuka:buildSuzuka,
    shanghai:buildGrandPrix,bahrain:buildGrandPrix,cota:buildGrandPrix,interlagos:buildGrandPrix,
    singapore:ctx=>(typeof module!=='undefined'?require('./singapore.js'):buildMarinaBay)(ctx,buildCommonTrack,cityFacades),
    classic: buildClassic,
    sepang: buildSepang, monaco: buildMonaco, spa: buildSpa, silverstone: buildSilverstone
  };
  for (const m of LIST) m.buildEnv = BUILDERS[m.id];

  // ---- buildTrackData(mapDef) ---------------------------------------------
  function buildTrackData(mapDef) {
    const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
    const lerp = (a, b, t) => a + (b - a) * t;
    const dA = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
    const CP = mapDef.cp || CLASSIC_CP;
    const SC = mapDef.sc || 245;
    const OX = mapDef.ox || 0;
    const OY = mapDef.oy || 0;

    function cr(a, b, c, d, t) {
      const t2 = t * t, t3 = t2 * t;
      return [0, 1].map(i => 0.5 * (2 * b[i] + (-a[i] + c[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t2 + (-a[i] + 3 * b[i] - 3 * c[i] + d[i]) * t3));
    }
    function resample(pts, step) {
      const m = pts.length, L = [0];
      for (let i = 1; i <= m; i++) {
        const a = pts[i - 1], b = pts[i % m];
        L.push(L[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
      }
      const tot = L[m], n = Math.round(tot / step), out = [];
      for (let i = 0, j = 0; i < n; i++) {
        const d = i * tot / n;
        while (L[j + 1] < d) j++;
        const a = pts[j], b = pts[(j + 1) % m], t = (d - L[j]) / (L[j + 1] - L[j] || 1);
        out.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]);
      }
      return out;
    }
    const turnAt = (p, i, k) => {
      const n = p.length, a = p[(i + n - k) % n], b = p[i], c = p[(i + k) % n];
      return dA(Math.atan2(c[1] - b[1], c[0] - b[0]), Math.atan2(b[1] - a[1], b[0] - a[0]));
    };

    const raw = [], nCP = CP.length;
    for (let i = 0; !mapDef.length && i < nCP; i++) {
      for (let k = 0; k < 20; k++) {
        const pt = cr(CP[(i + nCP - 1) % nCP], CP[i], CP[(i + 1) % nCP], CP[(i + 2) % nCP], k / 20);
        raw.push([(pt[0] - OX) * SC, (pt[1] - OY) * SC]);
      }
    }
    let p=mapDef.length?GPData.path(mapDef):resample(raw,4);
    for(let it=0;!mapDef.length&&it<600;it++){
      const hot = new Set();
      for (let i = 0; i < p.length; i++) {
        if (Math.abs(turnAt(p, i, 2)) > 8 / 22) {
          for (let k = -3; k <= 3; k++) hot.add((i + k + p.length) % p.length);
        }
      }
      if (!hot.size) break;
      const q = p.map(v => v.slice());
      hot.forEach(i => {
        const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length];
        q[i] = [p[i][0] * 0.5 + (a[0] + b[0]) * 0.25, p[i][1] * 0.5 + (a[1] + b[1]) * 0.25];
      });
      p = q;
      if (it % 10 === 9) p = resample(p, 4);
    }
    if(!mapDef.length)p=resample(p,4);
    if(mapDef.id==='monaco'){
      // Round tight vertices until the inner rail offset can follow each bend.
      // Resample at a fixed count so timing, AI and distance markers stay aligned.
      const count=p.length;
      for(let pass=0;pass<48;pass++){
        const hot=new Set();
        for(let i=0;i<count;i++)if(Math.abs(turnAt(p,i,1))>.22){
          for(let j=-3;j<=3;j++)hot.add((i+j+count)%count);
        }
        if(!hot.size)break;
        const q=p.slice();
        for(const i of hot){
          const a=p[(i+count-1)%count],b=p[(i+1)%count];
          q[i]=p[i].map((v,k)=>v*.5+(a[k]+b[k])*.25);
        }
        const length=q.reduce((sum,[x,z],i)=>{
          const b=q[(i+1)%count];
          return sum+Math.hypot(x-b[0],z-b[1]);
        },0);
        p=resample(q,length/count).map(pt=>pt.map(v=>v*mapDef.length/length));
      }
    }
    const shift=mapDef.id==='classic'?65:0;
    const P = p.slice(shift).concat(p.slice(0, shift));
    const N = P.length;
    // Accumulate once for the minimap as well as total track length.
    const arc = new Float64Array(N + 1);
    for (let i = 0; i < N; i++) arc[i + 1] = arc[i] + Math.hypot(P[(i + 1) % N][0] - P[i][0], P[(i + 1) % N][1] - P[i][1]);
    const LEN = arc[N];
    const SEG = LEN / N;
    const T = P.map((_, i) => {
      const a = P[(i + N - 1) % N], b = P[(i + 1) % N];
      return Math.atan2(b[1] - a[1], b[0] - a[0]);
    });
    const NR = T.map(a => [-Math.sin(a), Math.cos(a)]);
    const smooth = (arr, r) => arr.map((_, i) => {
      let s = 0;
      for (let k = -r; k <= r; k++) s += arr[(i + k + N) % N];
      return s / (2 * r + 1);
    });
    const CURV = smooth(T.map((_, i) => dA(T[(i + 2) % N], T[(i + N - 2) % N]) / (4 * SEG)), 3);
    const VL = CURV.map(k => clamp(Math.sqrt(25 / (Math.abs(k) + 1e-5)), 17, 90));
    const LINE = smooth(CURV.map(k => clamp(k * 170, -5, 5)), 7);
    const GRAVEL = (() => {
      const g = new Array(N).fill(0);
      for (let i = 0; i < N; i++) if (Math.abs(CURV[i]) > 1 / 55) for (let k = -3; k <= 5; k++) g[(i + k + N) % N] = -Math.sign(CURV[i]);
      return g;
    })();
    const BX = [Math.min(...P.map(pt => pt[0])), Math.max(...P.map(pt => pt[0]))];
    const BZ = [Math.min(...P.map(pt => pt[1])), Math.max(...P.map(pt => pt[1]))];
    const at = (i, lat) => { i = ((i % N) + N) % N; return [P[i][0] + NR[i][0] * lat, P[i][1] + NR[i][1] * lat]; };
    const clearOf = (x, z) => {
      let b = 1e18;
      for (let i = 0; i < N; i++) { const d = (P[i][0] - x) ** 2 + (P[i][1] - z) ** 2; if (d < b) b = d; }
      return Math.sqrt(b);
    };
    const constant=v=>Array(N).fill(v);
    const section=mapDef.length?GPData.sections(mapDef,N,CURV,smooth):
      {Y:constant(0),width:constant(8),left:constant(14),right:constant(14),bank:constant(0),station:d=>Math.round(d/SEG+N)%N};
    if(mapDef.profile){
      // Narrow hairpins need a tighter approach than the wide GP defaults.
      for(let i=0;i<N;i++){
        const bend=Math.abs(dA(T[(i+1)%N],T[(i+N-1)%N]))/(2*SEG);
        VL[i]=Math.min(VL[i],Math.sqrt(18/Math.max(bend,.0001)));
      }
    }
    const {Y}=section,smooth2=!!mapDef.length;
    for(let i=0;i<N;i++)LINE[i]=clamp(LINE[i],2.8-section.width[i],section.width[i]-2.8);
    let slope;
    if (smooth2) {
      // central difference, lightly smoothed: no step at every 4-unit sample
      slope = smooth(Y.map((_, i) => (Y[(i + 1) % N] - Y[(i + N - 1) % N]) / (2 * SEG)), 2);
    } else slope = Y.map((_, i) => (Y[(i + 1) % N] - Y[i]) / SEG);
    const yAt = smooth2
      ? (i, f = 0) => {   // cubic Hermite through Y with central-difference tangents
          i = ((i % N) + N) % N; const j = (i + 1) % N, a = (i + N - 1) % N, b = (j + 1) % N;
          const m0 = (Y[j] - Y[a]) / 2, m1 = (Y[b] - Y[i]) / 2, f2 = f * f, f3 = f2 * f;
          return (2 * f3 - 3 * f2 + 1) * Y[i] + (f3 - 2 * f2 + f) * m0 + (-2 * f3 + 3 * f2) * Y[j] + (f3 - f2) * m1;
        }
      : (i, f = 0) => { i = ((i % N) + N) % N; return lerp(Y[i], Y[(i + 1) % N], f); };
    const racePath = planRacePath(P, NR, section.width, SEG);
    return { ...section, P, N, LEN, arc, SEG, T, NR, CURV, VL, LINE, racePath, GRAVEL, BX, BZ, Y, slope, at, clearOf, yAt };
  }

  // Relax a closed path from broad arcs down to individual samples. Move
  // each point only along its road normal. Smoothing changes of curvature
  // lets the driver use the outside on entry and exit without cutting corners.
  function planRacePath(P, NR, width, step) {
    const n=P.length, x=Float64Array.from(P,p=>p[0]), z=Float64Array.from(P,p=>p[1]);
    const offset=new Float32Array(n), radius=new Float32Array(n);
    for(const stride of [12,7,4,2,1]){
      for(let pass=0;pass<12;pass++)for(let i=0;i<n;i++){
        const a=(i+n-stride)%n,b=(i+stride)%n,c=(a+n-stride)%n,d=(b+stride)%n;
        const dx=4*(x[a]+x[b])-x[c]-x[d]-6*x[i];
        const dz=4*(z[a]+z[b])-z[c]-z[d]-6*z[i];
        const edge=width[i]-2.4;
        const shift=Math.max(-edge,Math.min(edge,offset[i]+(dx*NR[i][0]+dz*NR[i][1])/6));
        offset[i]=shift;
        x[i]=P[i][0]+shift*NR[i][0];
        z[i]=P[i][1]+shift*NR[i][1];
      }
    }
    // Menger curvature over a wheelbase-independent 24 m chord.
    const r=Math.round(12/step);
    for(let i=0;i<n;i++){
      const a=(i+n-r)%n,b=(i+r)%n;
      const u=x[i]-x[a],v=z[i]-z[a],w=x[b]-x[i],q=z[b]-z[i];
      const area=2*Math.abs(u*q-v*w);
      radius[i]=Math.min(400,Math.sqrt((u*u+v*v)*(w*w+q*q)*((u+w)**2+(v+q)**2))/Math.max(area,.001));
    }
    return {offset,radius};
  }

  const api = { LIST, loop, buildTrackData, outlinePath };
  if (typeof module !== 'undefined') module.exports = api;
  return api;
})();
