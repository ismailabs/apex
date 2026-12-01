/* maps.js — Apex GP map registry (SEED).
 * Data, loop generator and weather system are final. buildXxx(ctx) are
 * intentionally small stubs: implement each per MAPS_HANDOFF.md.
 * Loaded by index.html BEFORE the main <script>. Works in browser and Node (tests). */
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

  // ---- Real-circuit control points (traced from the track-map SVGs, simplified) ----
  // Sepang International Circuit (GP layout, clockwise). SVG viewBox 1200x900.
  const SEPANG_CP = [[1015,500],[760,500],[560,500],[470,500],[415,488],[405,445],[455,415],[525,420],[565,350],[610,275],[740,225],[860,188],[845,355],[915,425],[1020,365],[1112,490],[1070,640],[930,665],[820,660],[795,700],[790,810],[711,775],[628,745],[526,775],[459,704],[467,615],[720,585],[960,585],[1022,570],[1034,535],[1008,503]];
  // Circuit de Monaco (clockwise). SVG viewBox 1120x850.
  const MONACO_CP = [[260,660],[260,585],[260,454],[325,344],[520,263],[669,277],[781,362],[818,420],[800,462],[745,472],[675,493],[462,516],[416,540],[395,580],[418,640],[490,700],[520,745],[462,792],[380,795],[290,775],[260,730]];
  // Circuit de Spa-Francorchamps (GP layout, clockwise). SVG viewBox 1000x700. Start/finish on the La Source straight; Bus Stop reshaped to exit west.
  const SPA_CP = [[270,592],[225,585],[205,555],[227,492],[297,438],[300,380],[288,325],[330,255],[373,224],[502,168],[632,112],[695,103],[739,130],[777,207],[759,275],[822,326],[802,394],[752,462],[799,520],[818,571],[739,586],[675,563],[603,595],[520,554],[470,466],[410,455],[375,490],[378,540],[360,583],[320,592]];
  // Silverstone Circuit (GP layout, simplified). SVG viewBox 1000x680. The SVG outline overlaps itself near Club, so the return strand is routed around the south of the Hamilton straight.
  const SILVERSTONE_CP = [[419,170],[533,170],[647,170],[761,170],[876,170],[918,170],[947,170],[982,174],[1014,187],[1043,202],[1072,216],[1105,224],[1133,227],[1161,230],[1189,233],[1218,251],[1224,285],[1214,317],[1222,350],[1249,366],[1276,376],[1304,397],[1315,430],[1306,463],[1292,487],[1233,585],[1175,682],[1131,755],[1116,779],[1111,814],[1132,842],[1159,858],[1180,885],[1180,919],[1160,946],[1139,970],[1111,994],[1078,1008],[1050,1015],[942,1042],[860,1062],[833,1069],[799,1069],[769,1054],[749,1027],[742,996],[737,966],[732,936],[719,907],[699,883],[676,862],[662,835],[644,803],[612,784],[583,771],[560,752],[475,678],[389,603],[314,538],[293,520],[272,494],[261,462],[262,429],[274,398],[292,374],[337,323],[354,303],[367,278],[367,252],[365,228],[374,194],[401,173]];

  // ---- Map definitions ---------------------------------------------------
  const LIST = [
    { id: 'classic', name: 'Classic', desc: 'Countryside circuit, grandstands and pines.',
      difficulty: 'Easy', weatherLabel: 'Clear', cp: CLASSIC_CP, sc: 0.28, ox: 1600, oy: 1030, elev: null,
      sky: { horizon: 0xbfd8ee, top: 0x4a8fd8, sunColor: 0xfff2d0, sunDir: [-0.5, 0.8, -0.3], sunIntensity: 1.2,
             hemiSky: 0xcfe6ff, hemiGround: 0x4a6b3a, hemiIntensity: 0.6, ambientIntensity: 0.3, fogNear: 200, fogFar: 900, nightMode: false },
      ground: { base: 0x3f7d36, particle: [90, 130, 60], road: 0x2a2a2e, curb: [0xd61f1f, 0xf4f4f4], barrier: 0xcccccc },
      weather: { type: 'none', count: 0, color: 0xffffff, size: 1, speed: 0 } },

    { id: 'city', name: 'City', desc: 'Neon skyline, overpasses and glowing billboards.',
      difficulty: 'Hard', weatherLabel: 'Night',
      cp: loop(24, [[2, .20, 0], [3, .14, 1.1], [5, .10, .4], [7, .06, 2.1]], 1.65, 0.3), sc: 345, ox: 0, oy: 0,
      elev: { amp: 12, harmonics: [[2, 0.55, 0.3], [4, 0.45, 1.8]] },
      sky: { horizon: 0x1a1030, top: 0x05060f, sunColor: 0x8899ff, sunDir: [0.3, 0.5, 0.6], sunIntensity: 0.35,
             hemiSky: 0x3a3a6a, hemiGround: 0x15151f, hemiIntensity: 0.55, ambientIntensity: 0.35, fogNear: 120, fogFar: 700, nightMode: true },
      ground: { base: 0x1b1c22, particle: [70, 70, 85], road: 0x17171b, curb: [0x00e5ff, 0xff2bd6], barrier: 0x2b2d38 },
      weather: { type: 'mist', count: 120, color: 0x8899cc, size: 3, speed: 0.4 } },

    { id: 'desert', name: 'Desert', desc: 'Canyons, mesas and rock arches under a scorching sun.',
      difficulty: 'Medium', weatherLabel: 'Dust',
      cp: loop(26, [[2, .16, .5], [3, .19, 2.0], [5, .11, .2], [6, .06, 1.4]], 1.75, 1.1), sc: 350, ox: 0, oy: 0,
      elev: { amp: 16, harmonics: [[1, 0.45, 0.7], [3, 0.4, 2.1], [5, 0.25, 0.5]] },
      sky: { horizon: 0xf3c98b, top: 0x5aa8e0, sunColor: 0xffc060, sunDir: [0.6, 0.45, -0.4], sunIntensity: 1.5,
             hemiSky: 0xffdca0, hemiGround: 0xa0592b, hemiIntensity: 0.7, ambientIntensity: 0.3, fogNear: 150, fogFar: 820, nightMode: false },
      ground: { base: 0xd9a35b, particle: [217, 163, 91], road: 0x3a342d, curb: [0xe8d9b0, 0xb5522a], barrier: 0xc7a06a },
      weather: { type: 'dust', count: 350, color: 0xe7c48a, size: 1.6, speed: 6 } },

    { id: 'glacier', name: 'Glacier', desc: 'Frozen lakes, icebergs and tunnels of ice.',
      difficulty: 'Expert', weatherLabel: 'Snow',
      cp: loop(26, [[2, .14, 2], [3, .15, .3], [5, .11, 1.2], [7, .08, .5]], 1.55, 2.0), sc: 365, ox: 0, oy: 0,
      elev: { amp: 18, harmonics: [[2, 0.5, 1.0], [3, 0.35, 2.5], [6, 0.2, 0.4]] },
      sky: { horizon: 0xcfe8f7, top: 0x6fa8dc, sunColor: 0xeaf6ff, sunDir: [-0.4, 0.55, 0.5], sunIntensity: 1.0,
             hemiSky: 0xd8ecff, hemiGround: 0x9fb8cc, hemiIntensity: 0.8, ambientIntensity: 0.4, fogNear: 130, fogFar: 760, nightMode: false },
      ground: { base: 0xeaf4fb, particle: [230, 240, 250], road: 0x3b4a58, curb: [0x7fd4ff, 0xffffff], barrier: 0xaad8f0 },
      weather: { type: 'snow', count: 600, color: 0xffffff, size: 1.2, speed: 4 } },

    { id: 'volcano', name: 'Volcano', desc: 'Lava rivers, glowing cracks and erupting cones.',
      difficulty: 'Expert', weatherLabel: 'Embers',
      cp: loop(25, [[2, .21, 1], [3, .14, 2.6], [5, .10, .8], [7, .07, 1.9]], 1.5, 0.7), sc: 360, ox: 0, oy: 0,
      elev: { amp: 19, harmonics: [[1, 0.4, 1.2], [3, 0.45, 0.3], [5, 0.25, 2.1]] },
      sky: { horizon: 0x5a2410, top: 0x150808, sunColor: 0xff7a30, sunDir: [0.0, 0.3, -0.8], sunIntensity: 0.9,
             hemiSky: 0x7a3020, hemiGround: 0x1a0a08, hemiIntensity: 0.55, ambientIntensity: 0.3, fogNear: 100, fogFar: 680, nightMode: false },
      ground: { base: 0x1a1412, particle: [60, 40, 30], road: 0x201c1c, curb: [0xff5a1a, 0x222222], barrier: 0x3a2a26 },
      weather: { type: 'embers', count: 400, color: 0xff8a30, size: 1.4, speed: -3 } },

    { id: 'forest', name: 'Forest', desc: 'Dense woodland, timber bridges and dappled sun.',
      difficulty: 'Medium', weatherLabel: 'Sunbeams',
      cp: loop(26, [[2, .16, 0], [3, .17, 1.5], [4, .10, 3.0], [6, .08, .9]], 1.6, 2.6), sc: 355, ox: 0, oy: 0,
      elev: { amp: 15, harmonics: [[2, 0.5, 0.5], [4, 0.35, 2.2], [5, 0.2, 1.0]] },
      sky: { horizon: 0xcfe0c0, top: 0x5b9ccf, sunColor: 0xffe6a8, sunDir: [-0.35, 0.7, 0.3], sunIntensity: 1.3,
             hemiSky: 0xcde8b8, hemiGround: 0x2f4a22, hemiIntensity: 0.65, ambientIntensity: 0.3, fogNear: 110, fogFar: 680, nightMode: false },
      ground: { base: 0x2f5a26, particle: [70, 100, 50], road: 0x38352f, curb: [0x8a5a2b, 0xd8c9a0], barrier: 0x6b4a2a },
      weather: { type: 'mist', count: 150, color: 0xfff2c0, size: 2.5, speed: 0.3 } },

    { id: 'jungle', name: 'Jungle', desc: 'Palms, giant ferns, waterfalls and tropical rain.',
      difficulty: 'Hard', weatherLabel: 'Rain',
      cp: loop(26, [[2, .18, 2.4], [3, .14, .2], [5, .12, 1.7], [7, .07, 2.8]], 1.5, 1.6), sc: 360, ox: 0, oy: 0,
      elev: { amp: 16, harmonics: [[1, 0.35, 2.0], [3, 0.4, 0.8], [6, 0.25, 1.5]] },
      sky: { horizon: 0x9fc0a8, top: 0x4f8f9a, sunColor: 0xfff0c0, sunDir: [0.2, 0.6, 0.4], sunIntensity: 0.9,
             hemiSky: 0xa8d0b0, hemiGround: 0x123a1c, hemiIntensity: 0.7, ambientIntensity: 0.35, fogNear: 90, fogFar: 600, nightMode: false },
      ground: { base: 0x14502a, particle: [30, 80, 40], road: 0x2c2a26, curb: [0xffd23a, 0x1b6b2a], barrier: 0x4a5a3a },
      weather: { type: 'rain', count: 600, color: 0xbfe0ff, size: 0.8, speed: 28 } },

    { id: 'coastal', name: 'Coastal', desc: 'Cliff-top roads, beaches, lighthouse and turquoise sea.',
      difficulty: 'Easy', weatherLabel: 'Sunny',
      cp: loop(24, [[2, .16, 1.1], [3, .15, 0], [5, .10, 2.0], [6, .06, .7]], 1.7, 3.4), sc: 350, ox: 0, oy: 0,
      elev: { amp: 14, harmonics: [[2, 0.55, 1.4], [3, 0.35, 0.2], [5, 0.2, 2.6]] },
      sky: { horizon: 0xcfeaf5, top: 0x3d9be0, sunColor: 0xfff5d8, sunDir: [-0.2, 0.8, -0.5], sunIntensity: 1.4,
             hemiSky: 0xd0eaff, hemiGround: 0xd8c690, hemiIntensity: 0.7, ambientIntensity: 0.3, fogNear: 220, fogFar: 1050, nightMode: false },
      ground: { base: 0xe3cf94, particle: [227, 207, 148], road: 0x34343a, curb: [0xffffff, 0x1aa6c8], barrier: 0xf2f2f2 },
      weather: { type: 'none', count: 0, color: 0xffffff, size: 1, speed: 0 } },

    { id: 'sepang', name: 'Sepang, Malaysia', desc: 'Hot tropical GP circuit: twin-peak grandstand, teal run-offs and palms.',
      difficulty: 'Medium', weatherLabel: 'Sunny',
      cp: SEPANG_CP, sc: 1.1, ox: 749, oy: 527, startAt: [740, 500],
      elev: { amp: 7, harmonics: [[2, 0.4, 0.5], [3, 0.25, 1.7]] },
      sky: { horizon: 0xdcebf1, top: 0x3f95e0, sunColor: 0xfff3d6, sunDir: [-0.2, 0.85, -0.3], sunIntensity: 1.45,
             hemiSky: 0xd6ecff, hemiGround: 0x4a7a3a, hemiIntensity: 0.7, ambientIntensity: 0.3, fogNear: 220, fogFar: 1000, nightMode: false },
      ground: { base: 0x3f8a3a, particle: [70, 125, 55], road: 0x2f2f33, curb: [0x00a99d, 0xffffff], barrier: 0xe8eef0 },
      weather: { type: 'none', count: 0, color: 0xffffff, size: 1, speed: 0 } },

    { id: 'monaco', name: 'Monaco, France', desc: 'Tight street circuit: harbour yachts, Casino hill and a long tunnel.',
      difficulty: 'Hard', weatherLabel: 'Sunny',
      cp: MONACO_CP, sc: 1.25, ox: 499, oy: 541, startAt: [260, 560],
      elev: { amp: 1, v2: true, maxGrade: 0.07, harmonics: [[1, 0, 0]],
              knots: [[260,560,0],[260,500,0.6],[260,454,1.5],[300,380,9.5],[325,344,11.5],[420,290,14],[520,263,15],[669,277,14],[740,330,11],[781,362,8],[818,420,4],[745,472,2],[640,497,1],[462,516,0.4],[395,580,0.4],[520,745,0.4],[390,775,0.8],[262,670,0.3]] },
      sky: { horizon: 0xd2e7f5, top: 0x2f86d6, sunColor: 0xfff0cc, sunDir: [-0.3, 0.75, 0.4], sunIntensity: 1.1,
             hemiSky: 0xd0e8ff, hemiGround: 0x7a7260, hemiIntensity: 0.55, ambientIntensity: 0.25, fogNear: 240, fogFar: 1100, nightMode: false },
      ground: { base: 0x8a8372, particle: [138, 131, 114], road: 0x2b2b30, curb: [0xd61f1f, 0xf4f4f4], barrier: 0xe6e6e6 },
      weather: { type: 'none', count: 0, color: 0xffffff, size: 1, speed: 0 } },

    { id: 'spa', name: 'Spa, Belgium', desc: 'Ardennes classic: Eau Rouge climb, Kemmel straight and pine forests.',
      difficulty: 'Hard', weatherLabel: 'Clear',
      cp: SPA_CP, sc: 1.78, ox: 515, oy: 418, startAt: [270, 592],
      elev: { amp: 10, harmonics: [[1, 0.5, 0.3], [2, 0.3, 1.5], [3, 0.15, 0.8]] },
      sky: { horizon: 0xd3e3ec, top: 0x3d86cf, sunColor: 0xfff1d0, sunDir: [-0.3, 0.8, 0.3], sunIntensity: 1.15,
             hemiSky: 0xcfe4f5, hemiGround: 0x3f6a38, hemiIntensity: 0.65, ambientIntensity: 0.3, fogNear: 200, fogFar: 950, nightMode: false },
      ground: { base: 0x3a7a34, particle: [60, 115, 50], road: 0x2c2c30, curb: [0xd61f1f, 0xf4f4f4], barrier: 0xdfe3e6 },
      weather: { type: 'none', count: 0, color: 0xffffff, size: 1, speed: 0 } },

        { id: 'silverstone', name: 'Silverstone, UK', desc: 'Fast British GP circuit: Copse, Maggotts-Becketts, the Wing and Hangar Straight.',
      difficulty: 'Medium', weatherLabel: 'Cloudy',
      cp: SILVERSTONE_CP, sc: 1.0, ox: 835, oy: 566, startAt: [629, 170],
      elev: { amp: 2.2, v2: true, maxGrade: 0.04, harmonics: [[1, 0.5, 0.6], [2, 0.3, 2.1], [3, 0.12, 0.4]] },
      thumb: { img: 'assets/thumbs/silverstone.webp' },
      sky: { horizon: 0xdde7ef, top: 0x4f8fd6, sunColor: 0xfff3d6, sunDir: [-0.25, 0.8, -0.3], sunIntensity: 1.05,
             hemiSky: 0xd6ecff, hemiGround: 0x4a7a3a, hemiIntensity: 0.68, ambientIntensity: 0.3, fogNear: 220, fogFar: 1000, nightMode: false },
      ground: { base: 0x4a8a3c, particle: [74, 138, 60], road: 0x2f2f33, curb: [0xd61f1f, 0xf4f4f4], barrier: 0xe6e9ec },
      weather: { type: 'none', count: 0, color: 0xffffff, size: 1, speed: 0 } }
  ];

  // ---- Shared track surface & furniture helper ----------------------------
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
    const gGeo = new THREE.PlaneGeometry(2400, 2400);
    const ground = new THREE.Mesh(gGeo, gMat);
    ground.rotation.x = -Math.PI / 2; ground.position.y = opts.groundY !== undefined ? opts.groundY : -0.06; ground.receiveShadow = true;
    scene.add(ground);
    disposeList.push(gGeo, gMat);

    const shoulderA = opts.shoulderA || gCol;
    const shoulderB = opts.shoulderB || gCol;
    if (opts.shoulderA) ribbon(-WALL, WALL, -0.02, { color: i => (i >> 2) % 2 ? shoulderA : shoulderB, layer: 1 });
    if (opts.runoffTex) {
      for (const s of [-1, 1]) ribbon(s * (HW + CURB), s * (WALL - 0.2), 0.0, { map: opts.runoffTex, when: i => GRAVEL[i] === s, layer: 2 });
    }
    ribbon(-HW, HW, 0.02, { map: tarTex, layer: 3 });
    ribbon(-3.4, 3.4, 0.024, { tint: 0x000000, opacity: 0.1, layer: 4 });
    for (const s of [-1, 1]) {
      ribbon(s * (HW - 0.45), s * (HW - 0.1), 0.03, { tint: opts.edgeLine || 0xf2f2f2, layer: 5 });
      ribbon(s * HW, s * (HW + CURB), 0.045, { sub: 2, color: i => i % 2 ? cB : cA, layer: 6 });
    }
    ribbon(-0.09, 0.09, 0.03, { tint: opts.dashLine || 0xaab0ba, when: i => i % 3 === 0, layer: 5 });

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
      const n = 96, pos = [], hs = [];
      for (let i = 0; i < n; i++) hs.push(h * (0.35 + rand() * 0.65));
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, j = (i + 1) % n;
        const A = [Math.cos(a) * r, -2, Math.sin(a) * r], B = [Math.cos(b) * r, -2, Math.sin(b) * r], C = [B[0], hs[j], B[2]], D = [A[0], hs[i], A[2]];
        pos.push(...A, ...B, ...C, ...A, ...C, ...D);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(col).lerp(new THREE.Color(HORIZON), 0.35), side: THREE.DoubleSide, fog: false });
      const mesh = new THREE.Mesh(g, m); scene.add(mesh); added.push(mesh); disposeList.push(g, m);
    }

    const grassTex = tex(256, 256, speckle('#3f7a35', 2600, 'rgba(180,220,110,.16)', 'rgba(0,30,0,.18)', 3), 220, 220);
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
    const base = lam(0x8c929c), roof = lam(0xd8262f), post = lam(0x3a3f47), placed = [];
    for (const [idx, side] of [[6, 1], [18, 1], [N - 12, 1], [6, -1], [N - 12, -1], [30, 1], [Math.floor(N * 0.17), -1], [Math.floor(N * 0.33), -1], [Math.floor(N * 0.5), 1], [Math.floor(N * 0.66), 1], [Math.floor(N * 0.82), -1]]) {
      const i = ((idx % N) + N) % N, c = at(i, side * (WALL + 8.5)), a = T[i], fx = Math.cos(a), fz = Math.sin(a), nx = NR[i][0] * side, nz = NR[i][1] * side;
      let ok = true;
      for (let u = -20; u <= 20; u += 5) for (let v = -4.5; v <= 4.5; v += 4.5) if (clearOf(c[0] + fx * u * 0.5 + nx * v, c[1] + fz * u * 0.5 + nz * v) < WALL + 2.5) ok = false;
      if (!ok || placed.some(q => Math.hypot(q[0] - c[0], q[1] - c[1]) < 22)) continue;
      placed.push(c);
      const g = new THREE.Group(); g.position.set(c[0], 0, c[1]); g.rotation.y = -a; scene.add(g); added.push(g);
      for (let r = 0; r < 5; r++) {
        box(20, 0.8 + r * 0.9, 1.5, base, 0, (0.8 + r * 0.9) / 2, side * (-3.2 + r * 1.5), g);
        for (let k = 0; k < 26; k++) {
          if (rand() < 0.14) continue;
          const u = -9.6 + k * 0.77 + rand() * 0.2, v = -3.2 + r * 1.5, y = 0.8 + r * 0.9 + 0.38;
          crowd.push({ x: c[0] + fx * u + nx * v, y, z: c[1] + fz * u + nz * v, r: -a, c: colors[Math.floor(rand() * colors.length)] });
        }
      }
      for (const u of [-9.6, 0, 9.6]) box(0.25, 8, 0.25, post, u, 4, side * 4.4, g);
      box(21, 0.3, 9, roof, 0, 8, side * 0.5, g);
    }
    added.push(instanced(new THREE.BoxGeometry(0.45, 0.75, 0.45), lam(0xffffff), crowd, false));

    // Light poles
    const poles = [], arms = [], lamps = [];
    for (let i = 5, k = 0; i < N; i += 11, k++) {
      const s = k % 2 ? 1 : -1, p = at(i, s * (WALL + 1.4)); if (clearOf(p[0], p[1]) < WALL + 1) continue;
      const dx = -NR[i][0] * s, dz = -NR[i][1] * s, r = Math.atan2(-dz, dx);
      poles.push({ x: p[0], y: 5, z: p[1] }); arms.push({ x: p[0] + dx * 1.3, y: 9.9, z: p[1] + dz * 1.3, r }); lamps.push({ x: p[0] + dx * 2.6, y: 9.75, z: p[1] + dz * 2.6, r });
    }
    added.push(
      instanced(new THREE.CylinderGeometry(0.13, 0.2, 10, 6), lam(0x565d68), poles, true),
      instanced(new THREE.BoxGeometry(2.8, 0.14, 0.14), lam(0x565d68), arms, false),
      instanced(new THREE.BoxGeometry(0.8, 0.2, 0.5), lam(0xfff6d0, 0x77704a), lamps, false)
    );

    // Trees
    const trunk = [], leafA = [], leafB = [], greens = [0x2f6b2c, 0x3b7a2e, 0x25592a, 0x4a8434];
    let tries = 0;
    while (trunk.length < 850 && tries++ < 7000) {
      const x = -470 + rand() * 940, z = -360 + rand() * 720, d = clearOf(x, z);
      if (d < WALL + 5 || (d > 90 && rand() < 0.55)) continue;
      if (d < WALL + 22 && Math.abs(x - P[0][0]) < 80 && Math.abs(z - P[0][1]) < 40) continue;
      const s = 0.75 + rand() * 0.8, c = greens[Math.floor(rand() * 4)], r = rand() * 6;
      trunk.push({ x, y: 1 * s, z, s }); leafA.push({ x, y: 3.6 * s, z, s, r, c }); leafB.push({ x, y: 5.6 * s, z, s, r, c });
    }
    const lm = new THREE.MeshPhongMaterial({ color: 0xffffff, flatShading: true, shininess: 0, specular: 0x000000 });
    disposeList.push(lm);
    added.push(
      instanced(new THREE.CylinderGeometry(0.28, 0.4, 2, 5), lam(0x6a4a2c), trunk, true),
      instanced(new THREE.ConeGeometry(2.3, 3.8, 7), lm, leafA, true),
      instanced(new THREE.ConeGeometry(1.6, 3.2, 7), lm, leafB, true)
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

  // ---- City builder -------------------------------------------------------
  function buildCity(ctx) {
    const { THREE, scene, track, tex, instanced, box, lam, disposeList, rand, onTick, addObstacle } = ctx;
    const { P, N, T, NR, CURV, WALL, Y, at, clearOf } = track;
    const added = [];

    buildCommonTrack(ctx, {
      curbA: 0x00e5ff,
      curbB: 0xff2bd6,
      edgeLine: 0x88ccff,
      dashLine: 0x667799,
      wallOpts: { colorA: '#00e5ff', colorB: '#ff2bd6', base: '#2b2d38', emissive: 0x0d1020 },
      gantryOpts: { steel: 0x1c2030 }
    });

    // Procedural lit-window skyscraper texture
    const winTex = tex(128, 256, (g, w, h) => {
      g.fillStyle = '#0e111a'; g.fillRect(0, 0, w, h);
      const cols = ['#ffe699', '#88e8ff', '#ff88dd', '#ffffff'];
      for (let y = 8; y < h - 8; y += 12) {
        for (let x = 6; x < w - 6; x += 10) {
          if (rand() < 0.42) {
            g.fillStyle = cols[Math.floor(rand() * cols.length)];
            g.fillRect(x, y, 5, 7);
          }
        }
      }
    });
    const bMat = new THREE.MeshLambertMaterial({ map: winTex, emissive: 0x222a44, emissiveMap: winTex });
    disposeList.push(bMat);

    // Instanced skyscrapers
    const bldgs = [];
    let tries = 0;
    while (bldgs.length < 180 && tries++ < 3500) {
      const x = -560 + rand() * 1120, z = -420 + rand() * 840;
      const d = clearOf(x, z);
      if (d < WALL + 16) continue;
      const w = 14 + rand() * 18, dp = 14 + rand() * 18, h = 30 + rand() * 105;
      bldgs.push({ x, y: h / 2 - 0.1, z, sx: w, sy: h, sz: dp, r: Math.floor(rand() * 4) * Math.PI / 2 });
    }
    added.push(instanced(new THREE.BoxGeometry(1, 1, 1), bMat, bldgs, false));

    // Elevated highway overpass slabs spanning the track (2-3)
    const deckMat = lam(0x252834), railMat = lam(0x3a4052);
    let overpasses = 0;
    for (const frac of [0.22, 0.54, 0.80]) {
      if (overpasses >= 3) break;
      const idx = Math.floor(N * frac);
      if (Math.abs(CURV[idx]) > 1 / 70) continue;
      const p = P[idx], a = T[idx];
      const g = new THREE.Group(); g.position.set(p[0], 0, p[1]); g.rotation.y = -a;
      scene.add(g); added.push(g);
      box(11, 1.1, WALL * 2 + 26, deckMat, 0, 8.6, 0, g);
      box(0.5, 0.9, WALL * 2 + 26, railMat, -5.2, 9.6, 0, g);
      box(0.5, 0.9, WALL * 2 + 26, railMat, 5.2, 9.6, 0, g);
      for (const s of [-1, 1]) {
        box(2.2, 8.5, 2.2, railMat, 0, 4.25, s * (WALL + 6), g);
      }
      overpasses++;
    }
    // Shift overpasses to road height Y[idx]
    for (const obj of added) if (obj.isGroup) {
      let best = 0, bd = 1e18;
      for (let i = 0; i < N; i++) { const d = (P[i][0] - obj.position.x) ** 2 + (P[i][1] - obj.position.z) ** 2; if (d < bd) { bd = d; best = i; } }
      obj.position.y = Y[best];
    }

    // Chaotic city obstacles: chicane barriers, boost pads, patrolling hover-drones & sky blimps
    const coneGeo = new THREE.ConeGeometry(0.65, 1.5, 6), coneMat = lam(0xff6600, 0x662200);
    const droneGeo = new THREE.OctahedronGeometry(1.1, 0), droneMat = new THREE.MeshBasicMaterial({ color: 0xff2bd6 });
    disposeList.push(coneGeo, coneMat, droneGeo, droneMat);
    for (const [f, lat] of [[0.14, -4.5], [0.34, 4.5], [0.58, -4.8], [0.76, 4.4]]) {
      const m = new THREE.Mesh(coneGeo, coneMat);
      addObstacle({ idx: Math.floor(N * f), lat, r: 1.0, type: 'solid', mesh: m, yOff: 0.75 });
    }
    for (const f of [0.20, 0.48, 0.85]) addBoostPad(ctx, Math.floor(N * f), 0, 0x00e5ff);
    for (const f of [0.27, 0.42, 0.66, 0.90]) addMover(ctx, Math.floor(N * f), new THREE.Mesh(droneGeo, droneMat), 1.2, 1.5, 5.2, (t, ph) => 1.1 + Math.sin(t * 4 + ph) * 0.3);

    const blimpGeo = new THREE.SphereGeometry(6, 10, 8), blimpMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
    disposeList.push(blimpGeo, blimpMat);
    const blimps = [0, 1, 2].map(k => {
      const b = new THREE.Mesh(blimpGeo, blimpMat);
      b.scale.set(2.4, 0.8, 0.8); scene.add(b); added.push(b); return { m: b, ph: k * 2.1 };
    });
    onTick((dt, t) => {
      for (const b of blimps) {
        const a = t * 0.18 + b.ph;
        b.m.position.set(Math.cos(a) * 280, 75 + Math.sin(t + b.ph) * 8, Math.sin(a) * 190);
        b.m.rotation.y = -a;
      }
    });

    // Neon billboards & streetlamps
    const poles = [], lamps = [], neonCols = [0x00e5ff, 0xff2bd6, 0xffaa00];
    for (let i = 8, k = 0; i < N; i += 14, k++) {
      const s = k % 2 ? 1 : -1, p = at(i, s * (WALL + 1.5));
      if (clearOf(p[0], p[1]) < WALL + 1) continue;
      const dx = -NR[i][0] * s, dz = -NR[i][1] * s, r = Math.atan2(-dz, dx);
      poles.push({ x: p[0], y: Y[i] + 4.5, z: p[1] });
      lamps.push({ x: p[0] + dx * 2.1, y: Y[i] + 8.9, z: p[1] + dz * 2.1, r, c: neonCols[k % 3] });
      if (k % 5 === 0) {
        const bp = at(i, s * (WALL + 5));
        if (clearOf(bp[0], bp[1]) >= WALL + 4) {
          const bg = new THREE.Group(); bg.position.set(bp[0], Y[i], bp[1]); bg.rotation.y = -T[i];
          scene.add(bg); added.push(bg);
          box(0.5, 6, 0.5, railMat, 0, 3, 0, bg);
          const nCol = neonCols[(k / 5) % 3 | 0];
          const bMesh = box(0.3, 3.2, 7.5, new THREE.MeshBasicMaterial({ color: nCol }), 0, 6.2, 0, bg, false);
          disposeList.push(bMesh.material);
        }
      }
    }
    added.push(
      instanced(new THREE.CylinderGeometry(0.14, 0.2, 9, 6), lam(0x2f3444), poles, false),
      instanced(new THREE.BoxGeometry(1.4, 0.25, 0.5), new THREE.MeshBasicMaterial({ color: 0xffffff }), lamps, false)
    );
    return added;
  }

  // ---- Desert builder -----------------------------------------------------
  function buildDesert(ctx) {
    const { THREE, scene, track, tex, speckle, instanced, box, lam, disposeList, rand, onTick } = ctx;
    const { P, N, T, CURV, WALL, Y, clearOf } = track;
    const added = [];

    const sandTex = tex(256, 256, speckle('#d9a35b', 2800, 'rgba(255,235,190,.22)', 'rgba(130,75,25,.20)', 3), 200, 200);
    buildCommonTrack(ctx, {
      groundTex: sandTex,
      shoulderA: '#cfa05e',
      shoulderB: '#c5924f',
      curbA: 0xb5522a,
      curbB: 0xe8d9b0,
      wallOpts: { colorA: '#b5522a', colorB: '#e8d9b0', base: '#c7a06a', emissive: 0x221508 }
    });
    addTerrainHills(ctx, 0xc89250, 52, 10, 26);

    // Desert obstacles: rolling canyon boulders, boost pads, swirling dust devils
    const rockGeo = new THREE.DodecahedronGeometry(1.2, 0), rockMat = lam(0x9c5a32);
    disposeList.push(rockGeo, rockMat);
    for (const f of [0.16, 0.35, 0.52, 0.70, 0.88]) {
      addMover(ctx, Math.floor(N * f), new THREE.Mesh(rockGeo, rockMat), 1.25, 1.15, 6.8, (t, ph) => 1.1 + Math.abs(Math.sin(t * 3 + ph)) * 0.8);
    }
    for (const f of [0.22, 0.62]) addBoostPad(ctx, Math.floor(N * f), 0, 0xffaa00);
    const dvGeo = new THREE.ConeGeometry(4.5, 18, 8, 1, true), dvMat = new THREE.MeshBasicMaterial({ color: 0xe8c488, transparent: true, opacity: 0.35, side: THREE.DoubleSide });
    disposeList.push(dvGeo, dvMat);
    const devils = [0.25, 0.55, 0.82].map((f, k) => {
      const idx = Math.floor(N * f), p = track.at(idx, WALL + 12), m = new THREE.Mesh(dvGeo, dvMat);
      m.position.set(p[0], Y[idx] + 9, p[1]); m.rotation.x = Math.PI; scene.add(m); added.push(m); return { m, p, y: Y[idx], ph: k * 2 };
    });
    onTick((dt, t) => { for (const d of devils) { d.m.rotation.y += dt * 4; d.m.position.x = d.p[0] + Math.sin(t + d.ph) * 5; } });

    // Layered red-orange mesas / buttes
    const mesaCols = [0xc85a32, 0xa84422, 0xd97342];
    const mesaMats = mesaCols.map(c => lam(c));
    for (let m = 0; m < 16; m++) {
      const ang = (m / 16) * Math.PI * 2 + rand() * 0.25;
      const dist = 360 + rand() * 280;
      const x = Math.cos(ang) * dist, z = Math.sin(ang) * dist;
      if (clearOf(x, z) < WALL + 28) continue;
      const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g); added.push(g);
      const r0 = 28 + rand() * 26, h0 = 16 + rand() * 14;
      for (let tier = 0; tier < 3; tier++) {
        const geo = new THREE.CylinderGeometry(r0 * (0.78 - tier * 0.2), r0 * (1 - tier * 0.2), h0 * 0.45, 8);
        const mesh = new THREE.Mesh(geo, mesaMats[tier]);
        mesh.position.y = tier * h0 * 0.4 + h0 * 0.22 - 1;
        mesh.rotation.y = rand() * Math.PI;
        g.add(mesh); disposeList.push(geo);
      }
    }

    // 1-2 Sandstone rock arches spanning near/over the track
    const archMat = lam(0xb85b33);
    for (const frac of [0.28, 0.72]) {
      const idx = Math.floor(N * frac);
      if (Math.abs(CURV[idx]) > 1 / 60) continue;
      const p = P[idx], g = new THREE.Group();
      g.position.set(p[0], Y[idx], p[1]); g.rotation.y = -T[idx];
      scene.add(g); added.push(g);
      for (const s of [-1, 1]) {
        box(5.5, 11, 5.5, archMat, 0, 5.5, s * (WALL + 4.5), g);
        box(4.5, 4, 6.5, archMat, 0, 11.5, s * (WALL + 1.5), g);
      }
      box(4.8, 3.4, WALL * 2 + 6, archMat, 0, 13.5, 0, g);
    }

    // Instanced saguaro cacti + boulders
    const cacti = [], arms = [], boulders = [];
    let tries = 0;
    while (cacti.length < 220 && tries++ < 3500) {
      const x = -540 + rand() * 1080, z = -400 + rand() * 800, d = clearOf(x, z);
      if (d < WALL + 6) continue;
      const s = 0.8 + rand() * 0.9, r = rand() * 6.28;
      cacti.push({ x, y: 2.1 * s, z, s, r });
      arms.push({ x: x + Math.cos(r) * 0.55 * s, y: 2.4 * s, z: z + Math.sin(r) * 0.55 * s, s, r });
    }
    tries = 0;
    while (boulders.length < 150 && tries++ < 2500) {
      const x = -540 + rand() * 1080, z = -400 + rand() * 800, d = clearOf(x, z);
      if (d < WALL + 7) continue;
      const s = 1.2 + rand() * 3.5;
      boulders.push({ x, y: s * 0.4, z, sx: s * 1.3, sy: s * 0.8, sz: s, r: rand() * 6.28 });
    }
    const cacMat = lam(0x3b6e34), bldMat = lam(0xa8643a);
    added.push(
      instanced(new THREE.CylinderGeometry(0.32, 0.38, 4.2, 6), cacMat, cacti, true),
      instanced(new THREE.CylinderGeometry(0.22, 0.24, 1.8, 5), cacMat, arms, false),
      instanced(new THREE.DodecahedronGeometry(1, 0), bldMat, boulders, true)
    );
    return added;
  }

  // ---- Glacier builder ----------------------------------------------------
  function buildGlacier(ctx) {
    const { THREE, scene, track, tex, speckle, instanced, lam, disposeList, rand } = ctx;
    const { P, N, T, CURV, WALL, Y, clearOf } = track;
    const added = [];

    const snowTex = tex(256, 256, speckle('#eaf4fb', 2200, 'rgba(255,255,255,.45)', 'rgba(160,200,230,.25)', 3), 200, 200);
    buildCommonTrack(ctx, {
      groundTex: snowTex,
      shoulderA: '#d4ebf7',
      shoulderB: '#c3e0f2',
      curbA: 0x7fd4ff,
      curbB: 0xffffff,
      wallOpts: { colorA: '#7fd4ff', colorB: '#ffffff', base: '#aad8f0', emissive: 0x102230 }
    });
    addTerrainHills(ctx, 0xd8eef9, 46, 14, 38);

    // Glacier obstacles: slippery ice patches + rolling snowballs + ice crawler blocks
    for (const [f, lat] of [[0.15, 0], [0.33, -2.5], [0.51, 2.5], [0.72, 0], [0.87, -2.0]]) addSlickPatch(ctx, Math.floor(N * f), lat, 0x88e0ff);
    const sbGeo = new THREE.IcosahedronGeometry(1.3, 1), sbMat = lam(0xf4fbff);
    disposeList.push(sbGeo, sbMat);
    for (const f of [0.22, 0.44, 0.65, 0.81]) {
      addMover(ctx, Math.floor(N * f), new THREE.Mesh(sbGeo, sbMat), 1.3, 1.05, 6.2, () => 1.25);
    }

    // Faceted translucent/specular icebergs
    const iceMat = new THREE.MeshPhongMaterial({
      color: 0x99dcff, specular: 0xffffff, shininess: 95, flatShading: true, transparent: true, opacity: 0.86
    });
    disposeList.push(iceMat);
    const bergs = [];
    let tries = 0;
    while (bergs.length < 110 && tries++ < 2500) {
      const x = -540 + rand() * 1080, z = -400 + rand() * 800, d = clearOf(x, z);
      if (d < WALL + 12) continue;
      const w = 6 + rand() * 14, h = 10 + rand() * 26;
      bergs.push({ x, y: h * 0.35 - 1, z, sx: w, sy: h, sz: w * (0.8 + rand() * 0.5), r: rand() * 6.28 });
    }
    added.push(instanced(new THREE.IcosahedronGeometry(1, 0), iceMat, bergs, true));

    // Glossy frozen-lake patches
    const lakeMat = new THREE.MeshPhongMaterial({ color: 0xaee6ff, specular: 0xffffff, shininess: 140 });
    disposeList.push(lakeMat);
    for (let k = 0; k < 8; k++) {
      const x = -420 + rand() * 840, z = -300 + rand() * 600, r = 18 + rand() * 24;
      if (clearOf(x, z) < WALL + r + 8) continue;
      const geo = new THREE.CircleGeometry(r, 18);
      const mesh = new THREE.Mesh(geo, lakeMat);
      mesh.rotation.x = -Math.PI / 2; mesh.position.set(x, -0.02, z);
      scene.add(mesh); added.push(mesh); disposeList.push(geo);
    }

    // 1-2 Ice tunnel arches over straight track sections
    const archGeo = new THREE.CylinderGeometry(WALL + 1.5, WALL + 1.5, 24, 12, 1, true, 0, Math.PI);
    const archMat = new THREE.MeshPhongMaterial({
      color: 0xb8ebff, specular: 0xffffff, shininess: 100, flatShading: true, transparent: true, opacity: 0.68, side: THREE.DoubleSide
    });
    disposeList.push(archGeo, archMat);
    for (const frac of [0.24, 0.64]) {
      const idx = Math.floor(N * frac);
      if (Math.abs(CURV[idx]) > 1 / 60) continue;
      const p = P[idx], m = new THREE.Mesh(archGeo, archMat);
      m.position.set(p[0], Y[idx], p[1]);
      m.rotation.order = 'YXZ';
      m.rotation.y = -T[idx] + Math.PI / 2;
      m.rotation.z = Math.PI / 2;
      scene.add(m); added.push(m);
    }

    // Snow-dusted pines
    const trunks = [], foliage = [], snowCap = [];
    tries = 0;
    while (trunks.length < 240 && tries++ < 3500) {
      const x = -480 + rand() * 960, z = -360 + rand() * 720, d = clearOf(x, z);
      if (d < WALL + 7 || (d > 110 && rand() < 0.5)) continue;
      const s = 0.8 + rand() * 0.8;
      trunks.push({ x, y: s, z, s });
      foliage.push({ x, y: 3.6 * s, z, s, r: rand() * 6 });
      snowCap.push({ x, y: 5.1 * s, z, s: s * 0.72, r: rand() * 6 });
    }
    added.push(
      instanced(new THREE.CylinderGeometry(0.25, 0.38, 2, 5), lam(0x4a3728), trunks, true),
      instanced(new THREE.ConeGeometry(2.1, 4.2, 7), lam(0x1f4b3c), foliage, true),
      instanced(new THREE.ConeGeometry(1.5, 2.2, 7), lam(0xeaf6ff), snowCap, false)
    );
    return added;
  }

  // ---- Volcano builder ----------------------------------------------------
  function buildVolcano(ctx) {
    const { THREE, scene, track, tex, instanced, lam, ribbon, disposeList, rand, onTick, addObstacle } = ctx;
    const { N, WALL, clearOf } = track;
    const added = [];

    // Black basalt ground + emissive magma crack texture
    const crackTex = tex(256, 256, (g, w, h) => {
      g.fillStyle = '#181210'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#ff4800'; g.lineWidth = 2.2;
      for (let i = 0; i < 24; i++) {
        let x = rand() * w, y = rand() * h;
        g.beginPath(); g.moveTo(x, y);
        for (let k = 0; k < 5; k++) { x += (rand() - 0.5) * 60; y += (rand() - 0.5) * 60; g.lineTo(x, y); }
        g.stroke();
      }
    }, 90, 90);
    const groundMat = new THREE.MeshLambertMaterial({ map: crackTex, emissive: 0x330d00, emissiveMap: crackTex });

    buildCommonTrack(ctx, {
      groundMat,
      curbA: 0xff5a1a,
      curbB: 0x222222,
      wallOpts: { colorA: '#ff5a1a', colorB: '#2a2220', base: '#3a2a26', emissive: 0x220a04 }
    });

    // Lava ribbons beside the track with animated UV scroll
    const lavaTex = tex(128, 128, (g, w, h) => {
      g.fillStyle = '#ff3800'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 120; i++) {
        g.fillStyle = rand() < 0.5 ? '#ffaa00' : '#b81d00';
        g.fillRect(rand() * w, rand() * h, 6 + rand() * 14, 4 + rand() * 10);
      }
    }, 1, 1);
    const lavaMat = new THREE.MeshBasicMaterial({ map: lavaTex });
    disposeList.push(lavaMat);
    const lavaRib = ribbon(WALL + 3, WALL + 11, -0.02, { map: lavaTex, when: i => (i >> 4) % 2 === 0, layer: 1 });
    lavaRib.material = lavaMat;
    onTick(dt => { lavaTex.offset.x += dt * 0.16; lavaTex.offset.y += dt * 0.08; });

    // Volcanic cones with glowing craters (1-2 point lights max)
    const coneMat = lam(0x231b19), glowMat = new THREE.MeshBasicMaterial({ color: 0xff6600 });
    disposeList.push(glowMat);
    let lights = 0;
    for (let k = 0; k < 4; k++) {
      const ang = (k / 4) * Math.PI * 2 + 0.4, dist = 390 + rand() * 140;
      const x = Math.cos(ang) * dist, z = Math.sin(ang) * dist;
      if (clearOf(x, z) < WALL + 45) continue;
      const h = 75 + rand() * 45, r = 55 + rand() * 25;
      const cGeo = new THREE.CylinderGeometry(12, r, h, 10);
      const cone = new THREE.Mesh(cGeo, coneMat);
      cone.position.set(x, h / 2 - 2, z); scene.add(cone); added.push(cone); disposeList.push(cGeo);
      const crGeo = new THREE.CircleGeometry(11, 10);
      const crater = new THREE.Mesh(crGeo, glowMat);
      crater.rotation.x = -Math.PI / 2; crater.position.set(x, h - 1.5, z);
      scene.add(crater); added.push(crater); disposeList.push(crGeo);
      if (lights < 2) {
        const pl = new THREE.PointLight(0xff5500, 2.2, 220);
        pl.position.set(x, h + 12, z); scene.add(pl); added.push(pl); lights++;
      }
    }

    // Jagged basalt spires
    const spires = [];
    let tries = 0;
    while (spires.length < 180 && tries++ < 3000) {
      const x = -520 + rand() * 1040, z = -380 + rand() * 760, d = clearOf(x, z);
      if (d < WALL + 8) continue;
      const w = 1.5 + rand() * 4, h = 6 + rand() * 18;
      spires.push({ x, y: h / 2 - 0.5, z, sx: w, sy: h, sz: w, r: rand() * 6.28 });
    }
    added.push(instanced(new THREE.ConeGeometry(1, 1, 5), lam(0x2b2220), spires, true));

    // Volcano obstacles: erupting magma bombs, obsidian roadblocks & magma boost strips
    const bombGeo = new THREE.SphereGeometry(1.1, 8, 6), bombMat = new THREE.MeshBasicMaterial({ color: 0xff6a00 });
    const obGeo = new THREE.ConeGeometry(1.1, 3.0, 5), obMat = lam(0x1f1918);
    disposeList.push(bombGeo, bombMat, obGeo, obMat);
    for (const f of [0.18, 0.38, 0.56, 0.74, 0.89]) {
      addMover(ctx, Math.floor(N * f), new THREE.Mesh(bombGeo, bombMat), 1.15, 1.25, 5.5, (t, ph) => 1.0 + Math.abs(Math.sin(t * 1.8 + ph)) * 10);
    }
    for (const [f, lat] of [[0.25, -4.8], [0.46, 4.8], [0.66, -4.8], [0.83, 4.8]]) {
      addObstacle({ idx: Math.floor(N * f), lat, r: 1.2, type: 'solid', mesh: new THREE.Mesh(obGeo, obMat), yOff: 1.4 });
    }
    for (const f of [0.30, 0.70]) addBoostPad(ctx, Math.floor(N * f), 0, 0xff5500);
    return added;
  }

  // ---- Forest builder -----------------------------------------------------
  function buildForest(ctx) {
    const { THREE, scene, track, tex, speckle, instanced, box, lam, disposeList, rand, onTick, addObstacle } = ctx;
    const { P, N, T, CURV, WALL, Y, clearOf } = track;
    const HORIZON = ctx.mapDef.sky.horizon;
    const added = [];

    const mossTex = tex(256, 256, speckle('#2f5a26', 2600, 'rgba(130,175,80,.18)', 'rgba(10,30,10,.22)', 3), 210, 210);
    buildCommonTrack(ctx, {
      groundTex: mossTex,
      shoulderA: '#39692c',
      shoulderB: '#2d5723',
      curbA: 0x8a5a2b,
      curbB: 0xd8c9a0,
      wallOpts: { colorA: '#8a5a2b', colorB: '#d8c9a0', base: '#6b4a2a', emissive: 0x161008 }
    });
    addTerrainHills(ctx, 0x2a5222, 48, 12, 32);

    // Forest obstacles: fallen log chicanes, rolling woodland boulders & firefly swarms
    const logGeo = new THREE.CylinderGeometry(0.55, 0.65, 4.6, 7), logMat = lam(0x5a3b20);
    const bldGeo = new THREE.DodecahedronGeometry(1.15, 0), bldMat = lam(0x6e736b);
    disposeList.push(logGeo, logMat, bldGeo, bldMat);
    for (const [f, lat] of [[0.14, -4.6], [0.36, 4.6], [0.58, -4.6], [0.80, 4.6]]) {
      const m = new THREE.Mesh(logGeo, logMat);
      m.rotation.z = Math.PI / 2; m.rotation.y = -T[Math.floor(N * f)];
      addObstacle({ idx: Math.floor(N * f), lat, r: 1.5, type: 'solid', mesh: m, yOff: 0.55 });
    }
    for (const f of [0.24, 0.50, 0.74]) {
      addMover(ctx, Math.floor(N * f), new THREE.Mesh(bldGeo, bldMat), 1.2, 1.1, 5.8, () => 1.1);
    }
    const ffGeo = new THREE.BoxGeometry(0.45, 0.45, 0.45), ffMat = new THREE.MeshBasicMaterial({ color: 0xfff088 });
    disposeList.push(ffGeo, ffMat);
    const flies = Array.from({ length: 14 }, (_, k) => {
      const idx = Math.floor(N * ((k + 0.5) / 14)), p = track.at(idx, (k % 2 ? 1 : -1) * (WALL + 3));
      const m = new THREE.Mesh(ffGeo, ffMat); m.position.set(p[0], Y[idx] + 3, p[1]); scene.add(m); added.push(m);
      return { m, baseY: Y[idx] + 3, ph: k * 1.3 };
    });
    onTick((dt, t) => { for (const f of flies) f.m.position.y = f.baseY + Math.sin(t * 2.2 + f.ph) * 1.4; });

    // Rocky mountain backdrop ring
    const mPos = [], mHs = [], mn = 64, mr = 740;
    for (let i = 0; i < mn; i++) mHs.push(55 + rand() * 85);
    for (let i = 0; i < mn; i++) {
      const a = i / mn * Math.PI * 2, b = (i + 1) / mn * Math.PI * 2, j = (i + 1) % mn;
      const A = [Math.cos(a) * mr, -2, Math.sin(a) * mr], B = [Math.cos(b) * mr, -2, Math.sin(b) * mr];
      const C = [B[0], mHs[j], B[2]], D = [A[0], mHs[i], A[2]];
      mPos.push(...A, ...B, ...C, ...A, ...C, ...D);
    }
    const mGeo = new THREE.BufferGeometry(); mGeo.setAttribute('position', new THREE.Float32BufferAttribute(mPos, 3));
    const mMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x4b6254).lerp(new THREE.Color(HORIZON), 0.3), side: THREE.DoubleSide, fog: false });
    const mMesh = new THREE.Mesh(mGeo, mMat); scene.add(mMesh); added.push(mMesh); disposeList.push(mGeo, mMat);

    // Two instanced tree species: pines + rounded deciduous canopies
    const pTrunks = [], pCones = [], dTrunks = [], dCrowns = [];
    const pineCols = [0x214d20, 0x2b5f27, 0x1a3e1c];
    const decCols = [0x437a2e, 0x598f32, 0x7c8a2a, 0x3b6e28];
    let tries = 0;
    while (pTrunks.length + dTrunks.length < 720 && tries++ < 6000) {
      const x = -500 + rand() * 1000, z = -380 + rand() * 760, d = clearOf(x, z);
      if (d < WALL + 6 || (d > 100 && rand() < 0.45)) continue;
      if (d < WALL + 20 && Math.abs(x - P[0][0]) < 75 && Math.abs(z - P[0][1]) < 35) continue;
      const s = 0.8 + rand() * 0.9, r = rand() * 6.28;
      if (rand() < 0.62) {
        pTrunks.push({ x, y: s * 1.4, z, s });
        pCones.push({ x, y: s * 4.5, z, s, r, c: pineCols[Math.floor(rand() * pineCols.length)] });
      } else {
        dTrunks.push({ x, y: s * 1.2, z, s });
        dCrowns.push({ x, y: s * 4.1, z, sx: s * 1.2, sy: s * 1.0, sz: s * 1.2, r, c: decCols[Math.floor(rand() * decCols.length)] });
      }
    }
    const trunkMat = lam(0x5c3e24), leafMat = lam(0xffffff);
    added.push(
      instanced(new THREE.CylinderGeometry(0.26, 0.42, 2.8, 5), trunkMat, pTrunks, true),
      instanced(new THREE.ConeGeometry(2.3, 4.8, 7), leafMat, pCones, true),
      instanced(new THREE.CylinderGeometry(0.3, 0.48, 2.4, 5), trunkMat, dTrunks, true),
      instanced(new THREE.DodecahedronGeometry(2.1, 1), leafMat, dCrowns, true)
    );

    // 1-2 Timber bridge structures over straight track sections
    const woodMat = lam(0x6e4726), railMat = lam(0x4d3119);
    for (const frac of [0.26, 0.66]) {
      const idx = Math.floor(N * frac);
      if (Math.abs(CURV[idx]) > 1 / 60) continue;
      const p = P[idx], g = new THREE.Group();
      g.position.set(p[0], Y[idx], p[1]); g.rotation.y = -T[idx];
      scene.add(g); added.push(g);
      box(4.4, 0.7, WALL * 2 + 12, woodMat, 0, 7.6, 0, g);
      box(0.35, 1.1, WALL * 2 + 12, railMat, -2.0, 8.4, 0, g);
      box(0.35, 1.1, WALL * 2 + 12, railMat, 2.0, 8.4, 0, g);
      for (const s of [-1, 1]) {
        box(1.1, 7.6, 1.1, railMat, 0, 3.8, s * (WALL + 3.5), g);
      }
    }

    // Warm mist / sunbeam shafts
    const beamGeo = new THREE.ConeGeometry(7, 32, 8, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff0b8, transparent: true, opacity: 0.08, depthWrite: false, side: THREE.DoubleSide });
    disposeList.push(beamGeo, beamMat);
    for (let k = 0; k < 5; k++) {
      const idx = Math.floor(N * (0.12 + k * 0.19));
      const p = P[idx], b = new THREE.Mesh(beamGeo, beamMat);
      b.position.set(p[0], 14, p[1]); b.rotation.z = -0.35;
      scene.add(b); added.push(b);
    }
    return added;
  }

  // ---- Jungle builder -----------------------------------------------------
  function buildJungle(ctx) {
    const { THREE, scene, track, tex, speckle, instanced, box, lam, ribbon, disposeList, rand, onTick } = ctx;
    const { P, N, T, NR, WALL, Y, at, clearOf } = track;
    const added = [];

    const jgTex = tex(256, 256, speckle('#14502a', 2600, 'rgba(70,170,80,.2)', 'rgba(5,25,10,.25)', 3), 200, 200);
    buildCommonTrack(ctx, {
      groundTex: jgTex,
      shoulderA: '#1b5e30',
      shoulderB: '#144c26',
      curbA: 0xffd23a,
      curbB: 0x1b6b2a,
      wallOpts: { colorA: '#ffd23a', colorB: '#1b6b2a', base: '#3d4f32', emissive: 0x0a140a }
    });
    addTerrainHills(ctx, 0x124624, 48, 12, 34);

    // Jungle obstacles: rolling temple boulders, slick mud/water splashes & tropical bird flock
    const tbGeo = new THREE.DodecahedronGeometry(1.3, 0), tbMat = lam(0x5c6654);
    disposeList.push(tbGeo, tbMat);
    for (const f of [0.16, 0.38, 0.60, 0.82]) {
      addMover(ctx, Math.floor(N * f), new THREE.Mesh(tbGeo, tbMat), 1.35, 1.25, 6.2, () => 1.25);
    }
    for (const [f, lat] of [[0.22, -1.5], [0.48, 2.0], [0.71, 0], [0.90, -2.0]]) addSlickPatch(ctx, Math.floor(N * f), lat, 0x3b6648);

    const birdGeo = new THREE.ConeGeometry(0.7, 1.8, 4), birdMat = lam(0xffcc22);
    disposeList.push(birdGeo, birdMat);
    const birds = Array.from({ length: 8 }, (_, k) => {
      const m = new THREE.Mesh(birdGeo, birdMat); m.rotation.x = Math.PI / 2; scene.add(m); added.push(m);
      return { m, ph: k * 0.8, r: 160 + (k % 3) * 40 };
    });
    onTick((dt, t) => {
      for (const b of birds) {
        const a = t * 0.32 + b.ph;
        b.m.position.set(Math.cos(a) * b.r, 42 + Math.sin(t * 2 + b.ph) * 4, Math.sin(a) * b.r * 0.75);
        b.m.rotation.y = -a;
      }
    });

    // Turquoise river ribbon beside a section of the track + cliffside waterfall
    const waterTex = tex(128, 128, (g, w, h) => {
      g.fillStyle = '#1ca8b8'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) {
        g.fillStyle = rand() < 0.45 ? 'rgba(220,255,255,.45)' : 'rgba(10,110,130,.35)';
        g.fillRect(rand() * w, rand() * h, 4 + rand() * 8, 12 + rand() * 20);
      }
    }, 2, 2);
    const wMat = new THREE.MeshLambertMaterial({ map: waterTex, emissive: 0x0a3844 });
    disposeList.push(wMat);
    const river = ribbon(WALL + 3, WALL + 13, -0.02, { map: waterTex, when: i => i > Math.floor(N * 0.16) && i < Math.floor(N * 0.42), layer: 1 });
    river.material = wMat;
    onTick(dt => { waterTex.offset.y -= dt * 0.45; });

    // Cliff wall with scrolling waterfall
    const wfIdx = Math.floor(N * 0.29), wfPos = at(wfIdx, WALL + 24);
    if (clearOf(wfPos[0], wfPos[1]) >= WALL + 16) {
      const cg = new THREE.Group(); cg.position.set(wfPos[0], 0, wfPos[1]); cg.rotation.y = -T[wfIdx];
      scene.add(cg); added.push(cg);
      box(34, 30, 14, lam(0x3e443c), 0, 15, 0, cg);
      const wfGeo = new THREE.PlaneGeometry(10, 28);
      const wfMesh = new THREE.Mesh(wfGeo, wMat);
      wfMesh.position.set(0, 14, -7.2); wfMesh.rotation.y = Math.PI;
      cg.add(wfMesh); disposeList.push(wfGeo);
    }

    // Curved-trunk palms + giant fern / monstera clusters
    const pTrunks = [], pFronds = [], ferns = [];
    let tries = 0;
    while (pTrunks.length < 320 && tries++ < 4500) {
      const x = -480 + rand() * 960, z = -380 + rand() * 760, d = clearOf(x, z);
      if (d < WALL + 6 || (d > 110 && rand() < 0.45)) continue;
      const s = 0.85 + rand() * 0.85, r = rand() * 6.28;
      pTrunks.push({ x, y: 3.4 * s, z, s, r });
      pFronds.push({ x: x + Math.cos(r) * 0.4 * s, y: 6.8 * s, z: z + Math.sin(r) * 0.4 * s, sx: s * 1.4, sy: s * 0.55, sz: s * 1.4, r });
    }
    tries = 0;
    while (ferns.length < 280 && tries++ < 3500) {
      const x = -480 + rand() * 960, z = -380 + rand() * 760, d = clearOf(x, z);
      if (d < WALL + 4.5 || d > 85) continue;
      const s = 0.9 + rand() * 1.3;
      ferns.push({ x, y: 0.7 * s, z, sx: s * 1.5, sy: s * 0.55, sz: s * 1.5, r: rand() * 6.28, c: rand() < 0.5 ? 0x1b7a34 : 0x2a9442 });
    }
    added.push(
      instanced(new THREE.CylinderGeometry(0.18, 0.34, 7, 6), lam(0x6b4c30), pTrunks, true),
      instanced(new THREE.ConeGeometry(2.8, 1.4, 7), lam(0x278a3a), pFronds, true),
      instanced(new THREE.IcosahedronGeometry(1.5, 0), lam(0xffffff), ferns, false)
    );
    return added;
  }

  // ---- Coastal builder ----------------------------------------------------
  function buildCoastal(ctx) {
    const { THREE, scene, track, tex, speckle, instanced, box, lam, disposeList, rand, onTick, addObstacle } = ctx;
    const { N, WALL, clearOf } = track;
    const added = [];

    const sandTex = tex(256, 256, speckle('#e3cf94', 2200, 'rgba(255,250,225,.3)', 'rgba(180,150,90,.2)', 3), 180, 180);
    // Animated turquoise ocean plane at y = -0.55 around the coastal peninsula
    const oceanTex = tex(256, 256, (g, w, h) => {
      g.fillStyle = '#129bb8'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 160; i++) {
        g.fillStyle = rand() < 0.45 ? 'rgba(180,250,255,.35)' : 'rgba(10,115,145,.3)';
        g.fillRect(rand() * w, rand() * h, 10 + rand() * 24, 3 + rand() * 5);
      }
    }, 36, 36);
    const oceanGeo = new THREE.PlaneGeometry(2600, 2600);
    const oceanMat = new THREE.MeshPhongMaterial({ map: oceanTex, color: 0x1aa6c8, specular: 0xffffff, shininess: 80 });
    const ocean = new THREE.Mesh(oceanGeo, oceanMat);
    ocean.rotation.x = -Math.PI / 2; ocean.position.y = -0.55;
    scene.add(ocean); added.push(ocean); disposeList.push(oceanGeo, oceanMat);
    onTick(dt => { oceanTex.offset.x += dt * 0.04; oceanTex.offset.y += dt * 0.025; });

    // Sandy beach island plateau + white shoreline foam rim
    const islandGeo = new THREE.BoxGeometry(1480, 0.5, 920);
    const islandMat = new THREE.MeshLambertMaterial({ map: sandTex });
    const island = new THREE.Mesh(islandGeo, islandMat);
    island.position.set(25, -0.32, 0); island.receiveShadow = true;
    scene.add(island); added.push(island); disposeList.push(islandGeo, islandMat);

    const foamGeo = new THREE.BoxGeometry(1500, 0.12, 940);
    const foamMat = new THREE.MeshBasicMaterial({ color: 0xeafaff, transparent: true, opacity: 0.72 });
    const foam = new THREE.Mesh(foamGeo, foamMat);
    foam.position.set(25, -0.5, 0);
    scene.add(foam); added.push(foam); disposeList.push(foamGeo, foamMat);

    // Track ribbons + promenade barriers (transparent groundMat since island provides the beach)
    const dummyGroundMat = new THREE.MeshBasicMaterial({ visible: false });
    buildCommonTrack(ctx, {
      groundMat: dummyGroundMat,
      shoulderA: '#dcc688',
      shoulderB: '#d2bb7c',
      curbA: 0x1aa6c8,
      curbB: 0xffffff,
      wallOpts: { colorA: '#1aa6c8', colorB: '#ffffff', base: '#f2f2f2', emissive: 0x182228 }
    });

    // Coastal cliffs (inland side)
    const cliffMat = lam(0x9a8970);
    for (let k = 0; k < 14; k++) {
      const x = -480 + k * 72 + (rand() - 0.5) * 20, z = -340 - rand() * 60;
      if (clearOf(x, z) < WALL + 20) continue;
      box(48 + rand() * 30, 18 + rand() * 24, 34 + rand() * 20, cliffMat, x, 8, z);
    }

    // Coastal palms
    const pTrunks = [], pFronds = [];
    let tries = 0;
    while (pTrunks.length < 180 && tries++ < 3000) {
      const x = -460 + rand() * 960, z = -290 + rand() * 580, d = clearOf(x, z);
      if (d < WALL + 6) continue;
      const s = 0.8 + rand() * 0.7, r = rand() * 6.28;
      pTrunks.push({ x, y: 3.2 * s, z, s, r });
      pFronds.push({ x, y: 6.4 * s, z, sx: s * 1.3, sy: s * 0.5, sz: s * 1.3, r });
    }
    added.push(
      instanced(new THREE.CylinderGeometry(0.16, 0.3, 6.4, 6), lam(0x7c5a38), pTrunks, true),
      instanced(new THREE.ConeGeometry(2.6, 1.3, 7), lam(0x3a9644), pFronds, true)
    );

    // Lighthouse on headland
    const lx = 465, lz = 190;
    const lg = new THREE.Group(); lg.position.set(lx, 0, lz); scene.add(lg); added.push(lg);
    const wMat = lam(0xf4f4f4), rMat = lam(0xd8262f), beaconMat = new THREE.MeshBasicMaterial({ color: 0xfff2a0 });
    disposeList.push(beaconMat);
    for (let t = 0; t < 4; t++) {
      const cGeo = new THREE.CylinderGeometry(2.6 - t * 0.35, 2.95 - t * 0.35, 5.5, 12);
      const seg = new THREE.Mesh(cGeo, t % 2 ? rMat : wMat);
      seg.position.y = t * 5.5 + 2.75; lg.add(seg); disposeList.push(cGeo);
    }
    const bGeo = new THREE.CylinderGeometry(1.4, 1.4, 2.5, 10);
    const beacon = new THREE.Mesh(bGeo, beaconMat);
    beacon.position.y = 23; lg.add(beacon); disposeList.push(bGeo);

    // Mediterranean villas (white walls + terracotta roofs)
    const terraMat = lam(0xc95a38);
    let villas = 0; tries = 0;
    while (villas < 16 && tries++ < 800) {
      const x = -430 + rand() * 880, z = -270 + rand() * 540;
      if (clearOf(x, z) < WALL + 18) continue;
      const vg = new THREE.Group(); vg.position.set(x, 0, z); vg.rotation.y = rand() * 6.28;
      scene.add(vg); added.push(vg);
      const w = 9 + rand() * 6, h = 4.5 + rand() * 3, d = 7 + rand() * 5;
      box(w, h, d, wMat, 0, h / 2, 0, vg);
      box(w + 0.8, 1.2, d + 0.8, terraMat, 0, h + 0.6, 0, vg);
      villas++;
    }
    addTerrainHills(ctx, 0xd8c388, 36, 8, 22);

    // Coastal obstacles: bouncing beach balls, promenade bollards, boost pads & sailboats/seagulls
    const ballGeo = new THREE.SphereGeometry(1.15, 10, 8), ballMat = lam(0xff3366);
    const bolGeo = new THREE.CylinderGeometry(0.45, 0.55, 1.5, 8), bolMat = lam(0x1aa6c8);
    disposeList.push(ballGeo, ballMat, bolGeo, bolMat);
    for (const f of [0.18, 0.42, 0.65, 0.86]) {
      addMover(ctx, Math.floor(N * f), new THREE.Mesh(ballGeo, ballMat), 1.2, 1.35, 6.2, (t, ph) => 1.15 + Math.abs(Math.sin(t * 2.6 + ph)) * 2.4);
    }
    for (const [f, lat] of [[0.28, -4.6], [0.54, 4.6], [0.76, -4.6]]) {
      addObstacle({ idx: Math.floor(N * f), lat, r: 1.0, type: 'solid', mesh: new THREE.Mesh(bolGeo, bolMat), yOff: 0.75 });
    }
    for (const f of [0.22, 0.70]) addBoostPad(ctx, Math.floor(N * f), 0, 0x1aa6c8);

    const gullGeo = new THREE.ConeGeometry(0.6, 1.5, 4), gullMat = lam(0xffffff);
    disposeList.push(gullGeo, gullMat);
    const gulls = Array.from({ length: 8 }, (_, k) => {
      const m = new THREE.Mesh(gullGeo, gullMat); m.rotation.x = Math.PI / 2; scene.add(m); added.push(m);
      return { m, ph: k * 0.9, r: 220 + (k % 3) * 55 };
    });
    onTick((dt, t) => {
      for (const g of gulls) {
        const a = t * 0.25 + g.ph;
        g.m.position.set(Math.cos(a) * g.r, 38 + Math.sin(t * 1.8 + g.ph) * 4, Math.sin(a) * g.r * 0.7);
        g.m.rotation.y = -a;
      }
    });
    return added;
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

  // Real-brand sponsor boards standing on the barriers along the straights.
  // brands: [{ text, bg, fg }]
  function addSponsorBoards(ctx, added, brands, every = 7) {
    const { THREE, scene, track, tex, disposeList } = ctx;
    const { N, T, CURV, WALL, Y, at } = track;
    const mats = brands.map(b => {
      const t = tex(512, 64, (g, w, h) => {
        g.fillStyle = b.bg; g.fillRect(0, 0, w, h);
        g.fillStyle = b.fg; g.font = 'bold 40px Arial, Helvetica, sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(b.text, w / 2, h / 2 + 2);
      }, 1, 1);
      const m = new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide });
      disposeList.push(m); return m;
    });
    const geo = new THREE.PlaneGeometry(12, 1.5); disposeList.push(geo);
    for (let i = 3, k = 0; i < N; i += every, k++) {
      if (Math.abs(CURV[i]) > 1 / 120) continue;
      const side = k % 2 ? 1 : -1, p = at(i, side * (WALL + 0.15));
      const m = new THREE.Mesh(geo, mats[k % mats.length]);
      m.position.set(p[0], Y[i] + 2.0, p[1]);
      m.rotation.y = -T[i] + (side > 0 ? Math.PI : 0);
      scene.add(m); added.push(m);
    }
  }

  // Tiered grandstands with instanced crowd. spots: [[trackIdx, side], ...]
  function addStands(ctx, added, spots, o = {}) {
    const { THREE, scene, track, instanced, lam, rand } = ctx;
    const { N, T, NR, WALL, Y, at, clearOf } = track;
    const len = o.len || 20, rows = o.rows || 5, step = o.step || 22;
    const colors = [0xe33b3b, 0xffc83d, 0x3d7bff, 0xffffff, 0x2fc28a, 0xff8000, 0x9b6bff, 0x20242c];
    const base = lam(o.base || 0x8c929c), roof = lam(o.roof || 0xd8262f), post = lam(0x3a3f47);
    const crowd = [], placed = [];
    const mk = (w, h, d, mat, x, y, z, g) => {
      const geo = new THREE.BoxGeometry(w, h, d), m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z); g.add(m); ctx.disposeList.push(geo); return m;
    };
    for (const [idx, side] of spots) {
      const i = ((idx % N) + N) % N, c = at(i, side * (WALL + 8.5)), a = T[i], fx = Math.cos(a), fz = Math.sin(a), nx = NR[i][0] * side, nz = NR[i][1] * side;
      let ok = true;
      for (let u = -len; u <= len; u += 5) for (let v = -4.5; v <= 4.5; v += 4.5) if (clearOf(c[0] + fx * u * 0.5 + nx * v, c[1] + fz * u * 0.5 + nz * v) < WALL + 2.5) ok = false;
      if (!ok || placed.some(q => Math.hypot(q[0] - c[0], q[1] - c[1]) < step)) continue;
      placed.push(c);
      const g = new THREE.Group(); g.position.set(c[0], Y[i], c[1]); g.rotation.y = -a; scene.add(g); added.push(g);
      for (let r = 0; r < rows; r++) {
        const h = 0.8 + r * 0.9;
        mk(len, h, 1.5, base, 0, h / 2, side * (-3.2 + r * 1.5), g);
        for (let k = 0; k < len * 1.3; k++) {
          if (rand() < 0.14) continue;
          const u = -len / 2 + 0.4 + k * 0.77 + rand() * 0.2, v = -3.2 + r * 1.5;
          if (u > len / 2) break;
          crowd.push({ x: c[0] + fx * u + nx * v, y: Y[i] + h + 0.38, z: c[1] + fz * u + nz * v, r: -a, c: colors[Math.floor(rand() * colors.length)] });
        }
      }
      for (const u of [-len / 2 + 0.4, 0, len / 2 - 0.4]) mk(0.25, 8, 0.25, post, u, 4, side * 4.4, g);
      mk(len + 1, 0.3, 9, roof, 0, 8, side * 0.5, g);
    }
    if (crowd.length) added.push(instanced(new THREE.BoxGeometry(0.45, 0.75, 0.45), lam(0xffffff), crowd, false));
  }

  // ---- Sepang builder ------------------------------------------------------
  function buildSepang(ctx) {
    const { THREE, scene, track, tex, speckle, instanced, lam, disposeList, rand } = ctx;
    const { N, T, NR, WALL, Y, at, clearOf } = track;
    const added = [];

    addHillRing(ctx, added, [[860, 90, 0x5f8f78], [680, 45, 0x4c8a55]]);

    const grassTex = tex(256, 256, speckle('#3f8a3a', 2600, 'rgba(180,230,110,.16)', 'rgba(0,40,0,.18)', 3), 220, 220);
    const tealTex = tex(128, 128, speckle('#17b3a6', 1500, 'rgba(255,255,255,.22)', 'rgba(0,60,55,.25)', 3), 1, 1);
    buildCommonTrack(ctx, {
      groundTex: grassTex,
      runoffTex: tealTex,          // PETRONAS-teal painted run-off at the corners
      shoulderA: '#4a9a42',
      shoulderB: '#3f8a3a',
      curbA: 0x00a99d,
      curbB: 0xffffff,
      wallOpts: { colorA: '#00a99d', colorB: '#ffffff', base: '#e8eef0', emissive: 0x161c1e }
    });

    addSponsorBoards(ctx, added, [
      { text: 'PETRONAS', bg: '#ffffff', fg: '#00a19b' },
      { text: 'PIRELLI', bg: '#ffd400', fg: '#111111' },
      { text: 'ROLEX', bg: '#0a5c36', fg: '#f3e3a3' },
      { text: 'DHL', bg: '#ffcc00', fg: '#d40511' }
    ]);

    // Main grandstand with a peaked canopy (south side of the main straight)
    const c0 = svgIdx(ctx, 740, 500), a0 = T[c0];
    const mk = (w, h, d, mat, x, y, z, g, rz) => {
      const geo = new THREE.BoxGeometry(w, h, d), m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z); if (rz) m.rotation.z = rz; g.add(m); disposeList.push(geo); return m;
    };
    {
      const side = -1, c = at(c0, side * (WALL + 16));
      const g = new THREE.Group(); g.position.set(c[0], Y[c0], c[1]); g.rotation.y = -a0; scene.add(g); added.push(g);
      const base = lam(0x9aa3ad), roof = lam(0xf2f4f6), post = lam(0xcfd6dc), seatCols = [0x1fa88a, 0xf2f2f2, 0x1fa88a];
      const crowd = [], colors = [0xe33b3b, 0xffc83d, 0x3d7bff, 0xffffff, 0x2fc28a, 0xff8000, 0x20242c];
      const L = 240, fx = Math.cos(a0), fz = Math.sin(a0), nx = NR[c0][0] * side, nz = NR[c0][1] * side;
      for (let r = 0; r < 8; r++) {
        const h = 0.9 + r * 0.95;
        mk(L, h, 1.6, lam(seatCols[r % 3]), 0, h / 2, side * (-5.5 + r * 1.6), g);
        for (let k = 0; k < 300; k++) {
          if (rand() < 0.2) continue;
          const u = -L / 2 + 1 + k * 0.78, v = -5.5 + r * 1.6;
          if (u > L / 2 - 1) break;
          crowd.push({ x: c[0] + fx * u + nx * v, y: Y[c0] + h + 0.38, z: c[1] + fz * u + nz * v, r: -a0, c: colors[Math.floor(rand() * colors.length)] });
        }
      }
      mk(L + 2, 0.5, 22, roof, -L / 4, 13.2, side * 2.5, g, side * 0.07).scale.x = 0.5;
      mk(L + 2, 0.5, 22, roof, L / 4, 13.2, side * 2.5, g, -side * 0.07).scale.x = 0.5;
      for (const u of [-L / 2 + 2, -L / 4, 0, L / 4, L / 2 - 2]) mk(0.5, 12.5, 0.5, post, u, 6.2, side * 9.5, g);
      added.push(instanced(new THREE.BoxGeometry(0.45, 0.75, 0.45), lam(0xffffff), crowd, false));
    }

    // Pit building + control tower (north side of the main straight)
    {
      const side = 1, c = at(c0, side * (WALL + 20));
      const g = new THREE.Group(); g.position.set(c[0], Y[c0], c[1]); g.rotation.y = -a0; scene.add(g); added.push(g);
      mk(230, 7, 11, lam(0xdfe9ec), 0, 3.5, 0, g);
      mk(230, 2.4, 11.4, lam(0x2c4e5a), 0, 5.2, 0, g);
      mk(232, 0.6, 12, lam(0x00a99d), 0, 7.3, 0, g);
      mk(9, 24, 9, lam(0xeef3f5), 95, 12, 0, g);
      mk(11, 3.5, 11, lam(0x2c4e5a), 95, 25.5, 0, g);
    }

    // Extra hill-stands at a few corners
    addStands(ctx, added, [[svgIdx(ctx, 410, 468), -1], [svgIdx(ctx, 860, 200), 1], [svgIdx(ctx, 1100, 520), 1], [svgIdx(ctx, 790, 790), -1], [svgIdx(ctx, 520, 770), 1]], { roof: 0x00a99d, base: 0x9aa3ad, len: 18 });

    // Tropical palms
    const pTrunks = [], pFronds = [];
    let tries = 0;
    while (pTrunks.length < 220 && tries++ < 4000) {
      const x = -520 + rand() * 1040, z = -470 + rand() * 900, d = clearOf(x, z);
      if (d < WALL + 6 || (d > 150 && rand() < 0.6)) continue;
      const s = 0.9 + rand() * 0.8, r = rand() * 6.28;
      pTrunks.push({ x, y: 3.6 * s, z, s, r });
      pFronds.push({ x, y: 7.2 * s, z, sx: s * 1.4, sy: s * 0.5, sz: s * 1.4, r });
    }
    added.push(
      instanced(new THREE.CylinderGeometry(0.18, 0.32, 7.2, 6), lam(0x7c5a38), pTrunks, true),
      instanced(new THREE.ConeGeometry(2.8, 1.4, 7), lam(0x2f9a45), pFronds, true)
    );
    addTerrainHills(ctx, 0x4c8a4a, 26, 8, 20);

    // Boost pads on the main, back and lead-in straights
    for (const [sx, sy] of [[620, 500], [900, 665], [820, 585]]) {
      const i = svgIdx(ctx, sx, sy);
      if (Math.abs(track.CURV[i]) < 1 / 90) addBoostPad(ctx, i, 0, 0x00a99d);
    }
    return added;
  }

  // ---- Monaco builder ------------------------------------------------------
  // ---- Monaco helpers (new; used by buildMonaco only) ------------------------
  // Height-field hillside that follows the road: terrain = road height near the track, climbing
  // inland, sunk under the harbour and the open sea. One mesh, vertex colours, built once.
  // o: { hub:[x,z] (point the land rises away from), relief, water:{x0,x1,z0,z1}, sea:{x,z}, lift(nn,x,z), cell, margin }
  function addHillsideTerrain(ctx, o = {}) {
    const { THREE, scene, track, disposeList } = ctx;
    const { N, P, Y, WALL, BX, BZ } = track;
    const cell = o.cell || 16, margin = o.margin || 520, hub = o.hub || [0, 0];
    const relief = o.relief === undefined ? 75 : o.relief, water = o.water || null, sea = o.sea || null;
    const ss = t => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
    const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
    const vnoise = (x, z) => {
      const xi = Math.floor(x), zi = Math.floor(z), fx = ss(x - xi), fz = ss(z - zi);
      const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
      return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
    };
    const nearest = (x, z) => {
      let b = 1e18, bi = 0;
      for (let i = 0; i < N; i++) { const d = (P[i][0] - x) ** 2 + (P[i][1] - z) ** 2; if (d < b) { b = d; bi = i; } }
      return { d: Math.sqrt(b), i: bi, y: Y[bi] };
    };
    const rectDist = (x, z) => water ? Math.hypot(Math.max(water.x0 - x, 0, x - water.x1), Math.max(water.z0 - z, 0, z - water.z1)) : 1e9;
    const inWater = (x, z, pad = 0) => !!water && x > water.x0 - pad && x < water.x1 + pad && z > water.z0 - pad && z < water.z1 + pad;
    const inSea = (x, z, pad = 0) => !!sea && (z > sea.z - pad || x > sea.x - pad);
    const heightAt = (x, z, nn) => {
      const n = nn || nearest(x, z), d = n.d;
      const hd = Math.hypot(x - hub[0], z - hub[1]);
      let rise = relief * ss((hd - 150) / 520) * (0.65 + 0.7 * vnoise(x / 170 + 3, z / 170 - 5)) + 7 * (vnoise(x / 60, z / 60) - 0.5);
      if (rise > 14) rise = rise * 0.7 + Math.round(rise / 9) * 9 * 0.3;           // stepped terraces
      const sm = (track.slope ? Math.abs(track.slope[n.i]) : 0) * cell * 0.6 * (1 - ss((d - 12) / 8));   // keeps the triangulated surface under the road on slopes
      let h = n.y - (0.2 + sm + 0.6 * ss((d - (WALL + 4)) / 18)) + Math.max(rise, 0) * ss((d - (WALL + 10)) / 130);
      if (o.lift) h += o.lift(n, x, z);
      if (water) { const sw = (1 - ss(rectDist(x, z) / 8)) * ss((d - (WALL + 5)) / 8); h = h * (1 - sw) - 2.8 * sw; }
      if (sea) { const sw = Math.max(ss((z - sea.z) / 60), ss((x - sea.x) / 60)); h = h * (1 - sw) - 3.2 * sw; }
      return h;
    };
    const S = { pave: [0.33, 0.33, 0.35], stone: [0.64, 0.60, 0.53], town: [0.66, 0.60, 0.50], scrub: [0.45, 0.49, 0.34], garden: [0.31, 0.45, 0.27], rock: [0.62, 0.58, 0.52], quay: [0.70, 0.66, 0.60] };
    const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const x0 = BX[0] - margin, z0 = BZ[0] - margin;
    const nx = Math.ceil((BX[1] - BX[0] + 2 * margin) / cell), nz = Math.ceil((BZ[1] - BZ[0] + 2 * margin) / cell);
    const pos = [], col = [], idx = [], hv = new Float32Array((nx + 1) * (nz + 1));
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = x0 + i * cell, z = z0 + j * cell, nn = nearest(x, z), h = heightAt(x, z, nn), rel = h - nn.y;
      pos.push(x, h, z); hv[j * (nx + 1) + i] = h;
      let c = mix(S.scrub, S.rock, ss((rel - 14) / 40));
      c = mix(c, S.garden, ss((vnoise(x / 38 + 9, z / 38) - 0.58) / 0.12) * 0.8 * (1 - ss((rel - 50) / 20)));
      c = mix(c, S.town, (1 - ss((nn.d - (WALL + 30)) / 70)) * 0.75);
      c = mix(S.pave, c, ss((nn.d - (WALL + 2)) / 6));
      c = mix(c, S.stone, ss((nn.d - (WALL + 3)) / 3) * (1 - ss((nn.d - (WALL + 14)) / 6)) * 0.8);
      if (water && h > -0.6) { const rd = rectDist(x, z); c = mix(S.quay, c, ss((rd - 4) / 8)); }
      col.push(c[0], c[1], c[2]);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true;
    scene.add(mesh); disposeList.push(geo, mat);
    // height of the rendered (triangulated) surface, same split as the index buffer
    const surfaceAt = (x, z) => {
      const fi = (x - x0) / cell, fj = (z - z0) / cell, i = Math.max(0, Math.min(nx - 1, Math.floor(fi))), j = Math.max(0, Math.min(nz - 1, Math.floor(fj)));
      const u = Math.max(0, Math.min(1, fi - i)), v = Math.max(0, Math.min(1, fj - j)), W = nx + 1;
      const ha = hv[j * W + i], hb = hv[j * W + i + 1], hc = hv[(j + 1) * W + i], hd = hv[(j + 1) * W + i + 1];
      return u + v <= 1 ? ha + (hb - ha) * u + (hc - ha) * v : hd + (hc - hd) * (1 - u) + (hb - hd) * (1 - v);
    };
    return { mesh, heightAt, surfaceAt, nearest, inWater, inSea, rectDist };
  }

  // Sponsor boards on both barriers, one InstancedMesh per brand (a handful of draw calls in total).
  // brands: [{ text, bg, fg }]. o: { every, maxCurv, w, h, y0, skip(i) }. Old addSponsorBoards is unchanged.
  function addSponsorBoardsInst(ctx, added, brands, o = {}) {
    const { THREE, track, tex, instanced, disposeList } = ctx;
    const { N, T, CURV, WALL, Y, at } = track;
    const every = o.every || 4, maxCurv = o.maxCurv || 1 / 40, w = o.w || 9, h = o.h || 1.3, y0 = o.y0 || 1.2;
    const lists = brands.map(() => []);
    for (let i = 5, k = 0; i < N - 5; i += every, k++) {
      if (Math.abs(CURV[i]) > maxCurv || (o.skip && o.skip(i))) continue;
      for (const side of [-1, 1]) {
        const b = (k * 3 + (side > 0 ? 1 : 0)) % brands.length, p = at(i, side * (WALL + 0.15));
        lists[b].push({ x: p[0], y: Y[i] + y0 + h / 2, z: p[1], r: -T[i] + (side > 0 ? Math.PI : 0), sx: w, sy: h, sz: 1 });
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
      const a = T[i], fx = Math.cos(a), fz = Math.sin(a), nx = NR[i][0] * side, nz = NR[i][1] * side, B = at(i, side * (WALL + 3.2));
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

  // ---- Monaco ---------------------------------------------------------------------
  function buildMonaco(ctx) {
    const { THREE, scene, track, tex, instanced, lam, disposeList, rand, onTick } = ctx;
    const { N, P, T, HW, WALL, Y, CURV, at, clearOf } = track;
    const added = [];
    const ss = t => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
    const unit = () => new THREE.BoxGeometry(1, 1, 1);

    // Pale limestone ridge line far behind the town (lighter than the old dark ring)
    addHillRing(ctx, added, [[900, 150, 0xb7b09f], [740, 80, 0xa3ad92]]);

    buildCommonTrack(ctx, {
      groundTex: tex(256, 256, (g, w, h) => { g.fillStyle = '#8a8372'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1800; i++) { g.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,.10)' : 'rgba(0,0,0,.14)'; g.fillRect(rand() * w, rand() * h, 1 + rand() * 3, 1 + rand() * 3); } }, 220, 220),
      groundY: -4.5,
      curbA: 0xd61f1f, curbB: 0xf4f4f4,
      wallOpts: { colorA: '#d61f1f', colorB: '#f4f4f4', base: '#e4e6e9', emissive: 0x15171a }
    });

    // Harbour rectangle (Port Hercule) and tunnel span, both in cp coordinates
    const [wx0, wz0] = svgWorld(ctx, 600, 545), [wx1, wz1] = svgWorld(ctx, 1000, 800);
    const water = { x0: wx0, x1: wx1, z0: wz0, z1: wz1 };
    const iS = svgIdx(ctx, 640, 497), iE = svgIdx(ctx, 480, 514);
    const span = ((iE - iS) % N + N) % N, TR = WALL + 1.5;
    const tunnelK = i => { const k = ((i - iS) % N + N) % N; return k <= span ? k : -1; };
    const terr = addHillsideTerrain(ctx, { hub: [(wx0 + wx1) / 2, (wz0 + wz1) / 2], relief: 75, water, sea: { x: wx1 + 80, z: wz1 + 60 } });
    added.push(terr.mesh);
    const hAt = terr.heightAt;

    // Open sea beyond the harbour (two planes so no blue shows through the land)
    const seaMat = new THREE.MeshPhongMaterial({ color: 0x1f78a8, specular: 0x88bbdd, shininess: 40 }); disposeList.push(seaMat);
    for (const [cx, cz, w, d] of [[wx1 + 1200, 500, 2300, 2400], [(wx1 + 20) / 2 - 600, wz1 + 700, 2000, 1300]]) {
      const g = new THREE.PlaneGeometry(w, d), m = new THREE.Mesh(g, seaMat);
      m.rotation.x = -Math.PI / 2; m.position.set(cx, -0.7, cz); scene.add(m); added.push(m); disposeList.push(g);
    }

    // Calm, clear harbour water
    const waterTex = tex(256, 256, (g, w, h) => {
      g.fillStyle = '#2a9bc2'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 120; i++) { g.fillStyle = rand() < 0.5 ? 'rgba(210,240,255,.22)' : 'rgba(10,80,130,.2)'; g.fillRect(rand() * w, rand() * h, 8 + rand() * 20, 1 + rand() * 3); }
    }, 24, 16);
    const waterGeo = new THREE.PlaneGeometry(wx1 - wx0, wz1 - wz0), waterMat = new THREE.MeshPhongMaterial({ map: waterTex, color: 0x9fd8ee, specular: 0xffffff, shininess: 55 });
    const wm = new THREE.Mesh(waterGeo, waterMat); wm.rotation.x = -Math.PI / 2; wm.position.set((wx0 + wx1) / 2, -0.03, (wz0 + wz1) / 2);
    scene.add(wm); added.push(wm); disposeList.push(waterGeo, waterMat);
    onTick(dt => { waterTex.offset.x += dt * 0.02; waterTex.offset.y += dt * 0.012; });

    // Quay wall around the basin (only the edges that are clear of the road) + railing posts
    const quay = [];
    for (const [ax, az, bx, bz] of [[wx0, wz0, wx1, wz0], [wx0, wz1, wx1, wz1], [wx0, wz0, wx0, wz1], [wx1, wz0, wx1, wz1]]) {
      const L = Math.hypot(bx - ax, bz - az), horiz = Math.abs(bz - az) < 1;
      let clear = true; for (let s = 0; s <= L; s += 10) if (clearOf(ax + (bx - ax) * s / L, az + (bz - az) * s / L) < WALL + 4) clear = false;
      if (!clear) continue;
      quay.push({ x: (ax + bx) / 2, y: -1.2, z: (az + bz) / 2, sx: horiz ? L : 1.2, sy: 3.2, sz: horiz ? 1.2 : L });
    }
    if (quay.length) added.push(instanced(unit(), lam(0xcfc8b8), quay, false));

    // Yachts: varied sizes, hull + cabin (+ flybridge, + masts on sailboats), clear of the road
    const hulls = [], cabins = [], fly = [], masts = [];
    for (let x = wx0 + 16; x < wx1 - 10; x += 22) for (let z = wz0 + 14; z < wz1 - 10; z += 14) {
      if (rand() < 0.55) continue;
      const jx = x + (rand() - 0.5) * 5, jz = z + (rand() - 0.5) * 3;
      if (clearOf(jx, jz) < WALL + 10) continue;
      const big = rand() < 0.22, s = big ? 1.5 + rand() * 0.8 : 0.7 + rand() * 0.6, sail = !big && rand() < 0.25;
      hulls.push({ x: jx, y: 0.45, z: jz, sx: 7 * s, sy: 1.5, sz: 2.4 * s, r: 0 });
      if (sail) { masts.push({ x: jx, y: 8, z: jz, sx: 0.18, sy: 16 * s * 0.8, sz: 0.18 }); continue; }
      cabins.push({ x: jx - s, y: 1.8, z: jz, sx: 3.6 * s, sy: 1.3, sz: 1.8 * s, r: 0 });
      if (big) fly.push({ x: jx - s * 1.2, y: 3.1, z: jz, sx: 2.4 * s, sy: 1.1, sz: 1.5 * s, r: 0 });
    }
    added.push(instanced(unit(), lam(0xf6f8fa), hulls, false), instanced(unit(), lam(0xc9d4de), cabins, false));
    if (fly.length) added.push(instanced(unit(), lam(0xe9eef2), fly, false));
    if (masts.length) added.push(instanced(new THREE.CylinderGeometry(1, 1, 1, 6), lam(0xdadfe4), masts, false));

    // Barrier sponsor boards, both sides (UBS, TAG Heuer, AWS, Pirelli, Monaco GP Historique, Emirates, Rolex)
    addSponsorBoardsInst(ctx, added, [
      { text: 'TAG HEUER', bg: '#0e0e10', fg: '#ffffff', stripe: '#d61f1f' },
      { text: 'UBS', bg: '#ffffff', fg: '#e60000' },
      { text: 'aws', bg: '#232f3e', fg: '#ffffff', stripe: '#ff9900' },
      { text: 'PIRELLI', bg: '#ffd400', fg: '#111111' },
      { text: 'MONACO GRAND PRIX HISTORIQUE', bg: '#ffffff', fg: '#b01c24' },
      { text: 'FLY EMIRATES', bg: '#d71921', fg: '#ffffff' },
      { text: 'ROLEX', bg: '#0a5c36', fg: '#f3e3a3' }
    ], { every: 4, maxCurv: 1 / 40, w: 9, h: 1.3, y0: 1.2, skip: i => { const k = tunnelK(i); return k >= 0 || i < 12 || i > N - 12; } });

    // Temporary tubular-steel grandstands: harbour front, start straight, Sainte Devote, Casino, Mirabeau
    const standSpots = [
      [svgIdx(ctx, 600, 497), -1, true], [svgIdx(ctx, 560, 505), -1], [svgIdx(ctx, 262, 520), 1, true], [svgIdx(ctx, 262, 480), 1],
      [svgIdx(ctx, 300, 400), 1], [svgIdx(ctx, 420, 300), 1], [svgIdx(ctx, 740, 320), 1, true], [svgIdx(ctx, 440, 512), -1],
      [svgIdx(ctx, 700, 295), 1], [svgIdx(ctx, 800, 450), 1], [svgIdx(ctx, 430, 640), 1]
    ];
    const standReport = addSteelStands(ctx, added, standSpots, { len: 22, rows: 6, avoid: (x, z) => { if (terr.inWater(x, z, 4) || terr.inSea(x, z, 20)) return true; const q = terr.nearest(x, z); return tunnelK(q.i) >= 0 && q.d < TR + 26; } });

    // Hillside town: street-aligned apartment blocks that sit on the terrain, windows + balcony lines
    const facade = tex(128, 256, (g, w, h) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      const cols = 4, rows = 8, cw = w / cols, rh = h / rows;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const x = c * cw + cw * 0.2, y = r * rh + rh * 0.22;
        g.fillStyle = 'rgba(38,52,72,.82)'; g.fillRect(x, y, cw * 0.6, rh * 0.5);
        g.fillStyle = 'rgba(110,130,100,.55)'; g.fillRect(x - cw * 0.13, y, cw * 0.11, rh * 0.5); g.fillRect(x + cw * 0.62, y, cw * 0.11, rh * 0.5);
        g.fillStyle = 'rgba(60,50,40,.35)'; g.fillRect(x - cw * 0.12, y + rh * 0.5, cw * 0.84, rh * 0.07);
      }
      g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(0, 0, w, 3); g.fillRect(0, h - 10, w, 10);
    });
    const facadeMat = new THREE.MeshLambertMaterial({ map: facade });
    const tones = [0xefe2c4, 0xe6c88a, 0xf0b894, 0xe9d3b5, 0xf3ead8, 0xd9a981, 0xe8c3a0, 0xd8cfc0];
    const roofCols = [0xb5532f, 0xb5532f, 0xa84a2a, 0x9a9a98, 0x5d7d6a];
    const blocks = [], roofs = [], taken = [];
    const bx0 = track.BX[0] - 260, bx1 = track.BX[1] + 260, bz0 = track.BZ[0] - 300, bz1 = track.BZ[1] + 80;
    let tries = 0;
    while (blocks.length < 250 && tries++ < 16000) {
      const x = bx0 + rand() * (bx1 - bx0), z = bz0 + rand() * (bz1 - bz0);
      if (terr.inWater(x, z, 22) || terr.inSea(x, z, 40)) continue;
      const w = 12 + rand() * 14, d = 12 + rand() * 12, rad = Math.hypot(w, d) / 2;
      if (taken.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + rad + 1.5)) continue;
      const nn = terr.nearest(x, z);
      if (nn.d < WALL + 16 || nn.d > 260) continue;
      if ((nn.i < 60 || nn.i > N - 60) && nn.d < 80) continue;
      if (tunnelK(nn.i) >= 0 && nn.d < TR + 26 + rad) continue;   // keep clear of the tunnel mound
      const r = -T[nn.i] + (rand() < 0.2 ? 0.35 : 0), cr = Math.cos(r), sr = Math.sin(r);
      let lo = 1e9, hi = -1e9;
      for (const [cx, cz] of [[0, 0], [w / 2, d / 2], [-w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]]) {
        const h = terr.surfaceAt(x + cx * cr + cz * sr, z - cx * sr + cz * cr); lo = Math.min(lo, h); hi = Math.max(hi, h);
      }
      if (lo < -0.3) continue;
      const hg = 9 + rand() * 18 + ss((hi - nn.y) / 60) * 10 + (rand() < 0.05 ? 24 : 0), base = lo - 0.8, top = hi + hg;
      taken.push([x, z, rad]);
      blocks.push({ x, y: (base + top) / 2, z, sx: w, sy: top - base, sz: d, r, c: tones[Math.floor(rand() * tones.length)] });
      roofs.push({ x, y: top + 0.45, z, sx: w + 1.2, sy: 0.9, sz: d + 1.2, r, c: roofCols[Math.floor(rand() * roofCols.length)] });
    }
    added.push(instanced(unit(), facadeMat, blocks, false), instanced(unit(), lam(0xffffff), roofs, false));

    // Landmarks, simplified: Casino de Monte-Carlo, Hotel de Paris, Fairmont, Rascasse
    const place = (sx, sy, fn) => { const [x, z] = svgWorld(ctx, sx, sy); if (clearOf(x, z) > WALL + 22) fn(x, z, hAt(x, z)); };
    const part = (g, geo, mat, px, py, pz) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); g.add(m); disposeList.push(geo); };
    place(600, 205, (x, z, y) => {
      const g = new THREE.Group(); g.position.set(x, y - 0.8, z); scene.add(g); added.push(g);
      part(g, new THREE.BoxGeometry(46, 17, 24), lam(0xf1e6c8), 0, 8.5, 0);
      for (const sx of [-18, 18]) { part(g, new THREE.BoxGeometry(8, 28, 8), lam(0xf1e6c8), sx, 14, 0); part(g, new THREE.SphereGeometry(5, 10, 8), lam(0x4c9a86), sx, 30, 0); }
      part(g, new THREE.BoxGeometry(48, 1.2, 26), lam(0x4c9a86), 0, 17.6, 0);
    });
    place(520, 215, (x, z, y) => {
      const g = new THREE.Group(); g.position.set(x, y - 0.8, z); scene.add(g); added.push(g);
      part(g, new THREE.BoxGeometry(40, 26, 18), lam(0xeadfc6), 0, 13, 0); part(g, new THREE.BoxGeometry(42, 4, 20), lam(0x5f7d70), 0, 28, 0);
    });
    place(880, 385, (x, z, y) => {
      const g = new THREE.Group(); g.position.set(x, y - 0.8, z); scene.add(g); added.push(g);
      part(g, new THREE.BoxGeometry(34, 31, 20), lam(0xe8c9a4), 0, 15.5, 0); part(g, new THREE.BoxGeometry(35, 1.2, 21), lam(0xb5532f), 0, 31.6, 0);
      part(g, new THREE.BoxGeometry(40, 5, 26), lam(0xdcc9aa), 0, 2.5, 0);
    });
    place(470, 790, (x, z, y) => {
      const g = new THREE.Group(); g.position.set(x, y - 0.8, z); scene.add(g); added.push(g);
      part(g, new THREE.BoxGeometry(18, 9, 12), lam(0xe9d3b5), 0, 4.5, 0); part(g, new THREE.BoxGeometry(19, 0.8, 4), lam(0xb5252a), 0, 6.5, 7);
    });

    // Rocky headland behind the harbour (Tete de Chien style), pale and faceted
    {
      const g = new THREE.ConeGeometry(170, 270, 9, 3), pa = g.attributes.position;
      for (let i = 0; i < pa.count; i++) { const k = 0.82 + rand() * 0.36; pa.setX(i, pa.getX(i) * k); pa.setZ(i, pa.getZ(i) * k); pa.setY(i, pa.getY(i) + (rand() - 0.5) * 18); }
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0xb9b3a4, flatShading: true }));
      m.position.set(wx1 - 120, 110, wz0 - 640); scene.add(m); added.push(m); disposeList.push(g, m.material);
    }

    // Tunnel: ONE continuous dark half-tube following the road (portals lighter), orange lights, buried under the hill
    {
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
      for (let k = 3; k < span - 2; k += 3) {
        const i = (iS + k) % N;
        for (const phi of [Math.PI * 0.3, Math.PI * 0.7]) { const p = at(i, TR * 0.93 * Math.cos(phi)); lights.push({ x: p[0], y: Y[i] + TR * 0.93 * Math.sin(phi) - 0.2, z: p[1], r: -T[i], sx: 1.8, sy: 0.22, sz: 0.5 }); }
      }
      if (lights.length) added.push(instanced(unit(), new THREE.MeshBasicMaterial({ color: 0xffa23a }), lights, false));
      // Hill over the tunnel: its own half-ellipse shell (terrain stays untouched, so nothing can rise into the road).
      // Stone caps close the shell at both portals; the opening stays clear.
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
        for (let s2 = 0; s2 < segs; s2++) { const o0 = base + s2 * 2, i0 = o0 + 1, o1 = o0 + 2, i1 = o0 + 3; if (flip) mi.push(o0, i0, o1, o1, i0, i1); else mi.push(o0, o1, i0, o1, i1, i0); }
      }
      const mg = new THREE.BufferGeometry();
      mg.setAttribute('position', new THREE.Float32BufferAttribute(mp, 3)); mg.setAttribute('color', new THREE.Float32BufferAttribute(mc, 3));
      mg.setIndex(mi); mg.computeVertexNormals();
      const mm = new THREE.Mesh(mg, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
      scene.add(mm); added.push(mm); disposeList.push(mg, mm.material);
    }

    // Boost pads: Sainte Devote climb and inside the tunnel
    for (const [sx, sy] of [[300, 390], [560, 508]]) {
      const i = svgIdx(ctx, sx, sy);
      if (Math.abs(CURV[i]) < 1 / 90) addBoostPad(ctx, i, 0, 0xd61f1f);
    }
    return added;
  }

  // ---- Spa-Francorchamps builder -------------------------------------------
  function buildSpa(ctx) {
    const { THREE, scene, track, tex, speckle, instanced, lam, disposeList, rand } = ctx;
    const { N, T, WALL, Y, CURV, at, clearOf } = track;
    const added = [];
    const mk = (w, h, d, mat, x, y, z, g) => {
      const geo = new THREE.BoxGeometry(w, h, d), m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z); g.add(m); disposeList.push(geo); return m;
    };

    // Ardennes hills on the horizon
    addHillRing(ctx, added, [[900, 150, 0x41604c], [700, 60, 0x2f5a3a]]);

    const grassTex = tex(256, 256, speckle('#3a7a34', 2600, 'rgba(170,220,110,.16)', 'rgba(0,35,0,.2)', 3), 220, 220);
    // Painted red / yellow / grey asphalt run-off (Eau Rouge style)
    const runTex = tex(128, 128, (g, w, h) => {
      const cols = ['#b8312b', '#f2c230', '#9a9ea3', '#b8312b'];
      for (let i = 0; i < 8; i++) { g.fillStyle = cols[i % 4]; g.fillRect(0, i * h / 8, w, h / 8); }
      g.fillStyle = 'rgba(0,0,0,.12)';
      for (let i = 0; i < 400; i++) g.fillRect(rand() * w, rand() * h, 2, 2);
    }, 1, 1);
    buildCommonTrack(ctx, {
      groundTex: grassTex,
      runoffTex: runTex,
      shoulderA: '#3f8038',
      shoulderB: '#377632',
      curbA: 0xd61f1f,
      curbB: 0xf4f4f4,
      wallOpts: { colorA: '#d61f1f', colorB: '#f4f4f4', base: '#cfd3d6', emissive: 0x15171a }
    });

    addSponsorBoards(ctx, added, [
      { text: 'ROLEX', bg: '#0a5c36', fg: '#f3e3a3' },
      { text: 'PIRELLI', bg: '#ffd400', fg: '#111111' },
      { text: 'HEINEKEN', bg: '#00843d', fg: '#ffffff' },
      { text: 'ARAMCO', bg: '#00a3e0', fg: '#ffffff' },
      { text: 'DHL', bg: '#ffcc00', fg: '#d40511' },
      { text: 'QATAR AIRWAYS', bg: '#5c0632', fg: '#ffffff' }
    ]);

    // Grandstands: big canopy at Eau Rouge, plus La Source, Les Combes, Bruxelles, Bus Stop
    const eau = svgIdx(ctx, 297, 438);
    addStands(ctx, added, [[eau - 10, -1], [eau + 14, -1], [eau - 10, 1]], { roof: 0xb8bec4, base: 0x9aa3ad, len: 34, rows: 7, step: 30 });
    addStands(ctx, added, [
      [svgIdx(ctx, 205, 555), -1], [svgIdx(ctx, 205, 555), 1], [svgIdx(ctx, 700, 103), 1], [svgIdx(ctx, 700, 103), -1],
      [svgIdx(ctx, 759, 275), 1], [svgIdx(ctx, 378, 540), -1], [svgIdx(ctx, 440, 590), 1], [svgIdx(ctx, 330, 592), -1]
    ], { roof: 0xd8262f, base: 0x8c929c, len: 20, rows: 5 });

    // Pit building with red roof, south side of the start straight
    {
      const side = -1, c = at(0, side * (WALL + 20));
      const g = new THREE.Group(); g.position.set(c[0], Y[0], c[1]); g.rotation.y = -T[0]; scene.add(g); added.push(g);
      mk(120, 7, 11, lam(0xdfe3e6), 0, 3.5, 0, g);
      mk(120, 2.4, 11.4, lam(0x35475a), 0, 5.2, 0, g);
      mk(122, 0.8, 12.5, lam(0xc4262b), 0, 7.5, 0, g);
      mk(8, 18, 8, lam(0xeef1f3), -50, 9, 0, g);
    }

    // Dense Ardennes pines
    const trunks = [], coneA = [], coneB = [], greens = [0x1f4a2a, 0x2a5a30, 0x183d24, 0x34683a];
    let tries = 0;
    while (trunks.length < 700 && tries++ < 8000) {
      const x = -720 + rand() * 1440, z = -720 + rand() * 1200, d = clearOf(x, z);
      if (d < WALL + 6 || (d > 130 && rand() < 0.6)) continue;
      const s = 0.9 + rand() * 1.0, c = greens[Math.floor(rand() * greens.length)], r = rand() * 6;
      trunks.push({ x, y: 1.2 * s, z, s });
      coneA.push({ x, y: 4.4 * s, z, s, r, c });
      coneB.push({ x, y: 7.0 * s, z, s: s * 0.75, r, c });
    }
    const leafMat = lam(0xffffff);
    added.push(
      instanced(new THREE.CylinderGeometry(0.28, 0.4, 2.4, 5), lam(0x5a3e26), trunks, true),
      instanced(new THREE.ConeGeometry(2.4, 5.4, 7), leafMat, coneA, true),
      instanced(new THREE.ConeGeometry(1.7, 4.2, 7), leafMat, coneB, true)
    );
    addTerrainHills(ctx, 0x2d5a30, 26, 10, 26);

    // Boost pads: Kemmel straight (x2) and the Blanchimont run
    for (const [sx, sy] of [[502, 168], [440, 196], [610, 120]]) {
      const i = svgIdx(ctx, sx, sy);
      if (Math.abs(CURV[i]) < 1 / 90) addBoostPad(ctx, i, 0, 0xd61f1f);
    }
    return added;
  }

    // ---- Terrain that follows the road (E2). Opt-in helper, used by Silverstone. ----
  // Returns { mesh, heightAt(x, z[, nn]), nearest(x, z) }. One mesh, vertex colours, built once.
  function addTerrain(ctx, o = {}) {
    const { THREE, scene, track, disposeList } = ctx;
    const { N, P, Y, WALL, BX, BZ } = track;
    const cell = o.cell || 14, margin = o.margin || 260, rough = o.rough === undefined ? 3.0 : o.rough;
    const ss = t => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
    const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
    const vnoise = (x, z) => {
      const xi = Math.floor(x), zi = Math.floor(z), fx = ss(x - xi), fz = ss(z - zi);
      const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
      return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
    };
    const nearest = (x, z) => {
      let b = 1e18, bi = 0;
      for (let i = 0; i < N; i++) { const d = (P[i][0] - x) ** 2 + (P[i][1] - z) ** 2; if (d < b) { b = d; bi = i; } }
      return { d: Math.sqrt(b), i: bi, y: Y[bi] };
    };
    // below the road edge near the track, rolling farmland further out; never above the road surface
    const heightAt = (x, z, nn) => {
      const n = nn || nearest(x, z), d = n.d;
      const near = n.y - (0.20 - 0.14 * ss((d - (WALL + 6)) / 20));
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
      if (nn.d > WALL + 70) {                       // patchwork of fields away from the circuit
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
    const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true;
    scene.add(mesh); disposeList.push(geo, mat);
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
    const c0 = svgIdx(ctx, 629, 170), a0 = T[c0];

    // Low English horizon
    addHillRing(ctx, added, [[900, 34, 0x86a686], [730, 18, 0x6c9967]]);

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

    // Painted run-off at the corners (yellow then red), green painted edge on the straights
    for (const s of [-1, 1]) {
      ribbon(s * (HW + CURB), s * (HW + CURB + 3.4), 0.004, { tint: 0xf0c400, when: i => GRAVEL[i] === s, layer: 3 });
      ribbon(s * (HW + CURB + 3.4), s * (HW + CURB + 6.8), 0.004, { tint: 0xc9202a, when: i => GRAVEL[i] === s, layer: 3 });
      ribbon(s * (HW + CURB), s * (HW + CURB + 1.2), 0.004, { tint: 0x1f8f4e, when: i => GRAVEL[i] !== s, layer: 3 });
      // mown stripes parallel to the track (straights and easy bends only, so nothing folds on the inside of a corner)
      for (let k = 0; k < 3; k++) {
        const lo = k % 2 ? '#4d9a40' : '#62ad4f';
        ribbon(s * (WALL + 8 * k), s * (WALL + 8 * k + 8), -0.03, { color: () => lo, when: i => Math.abs(CURV[i]) < 1 / 70, layer: 1 });
      }
    }

    addSponsorBoards(ctx, added, [
      { text: 'DHL', bg: '#ffcc00', fg: '#d40511' },
      { text: 'LENOVO', bg: '#e2231a', fg: '#ffffff' },
      { text: 'QATAR AIRWAYS', bg: '#5c0632', fg: '#ffffff' },
      { text: 'PIRELLI', bg: '#ffd400', fg: '#111111' },
      { text: 'ROLEX', bg: '#0a5c36', fg: '#f3e3a3' },
      { text: 'HEINEKEN', bg: '#00843d', fg: '#ffffff' },
      { text: 'ARAMCO', bg: '#00a3e0', fg: '#ffffff' }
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

    // Luffield lawn with gold ROLEX logo and mown stripes (centre = middle of the Luffield turn)
    let lawn = null;
    {
      const [x, z] = svgWorld(ctx, 1133, 901), r = Math.min(26, clearOf(x, z) - WALL - 3);
      if (r >= 8) {
        lawn = { x, z, r };
        const logoTex = tex(512, 512, (g, w, h) => {
          for (let k = 0; k < 16; k++) { g.fillStyle = k % 2 ? '#0c6a36' : '#12803f'; g.fillRect(0, k * h / 16, w, h / 16 + 1); }
          g.fillStyle = '#e2c46b'; g.font = 'bold 118px Arial, Helvetica, sans-serif';
          g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ROLEX', w / 2, h / 2);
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
      const sign = new THREE.Mesh(sGeo, sMat); sign.position.set(-35, 9.3, -6.4); sign.rotation.y = Math.PI;
      g.add(sign); disposeList.push(sGeo, sMat);
    }

    // Corner stands: Abbey, Aintree, Copse, Becketts, Stowe, Club
    addStands(ctx, added, [
      [svgIdx(ctx, 1014, 187), 1], [svgIdx(ctx, 1304, 397), -1], [svgIdx(ctx, 749, 1027), 1],
      [svgIdx(ctx, 699, 883), -1], [svgIdx(ctx, 272, 494), 1], [svgIdx(ctx, 374, 194), -1]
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
        instanced(new THREE.CylinderGeometry(0.3, 0.46, 2.4, 5), lam(0x5c3e24), trunks, true),
        instanced(new THREE.DodecahedronGeometry(2.1, 1), lam(0xffffff), crowns, true)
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

    // Boost pads: Hamilton straight, Wellington straight, Hangar straight
    for (const [sx, sy] of [[790, 170], [1233, 585], [475, 678]]) {
      const i = svgIdx(ctx, sx, sy);
      if (Math.abs(CURV[i]) < 1 / 90) addBoostPad(ctx, i, 0, 0xd61f1f);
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
  const BUILDERS = {
    classic: buildClassic, city: buildCity, desert: buildDesert, glacier: buildGlacier,
    volcano: buildVolcano, forest: buildForest, jungle: buildJungle, coastal: buildCoastal,
    sepang: buildSepang, monaco: buildMonaco, spa: buildSpa, silverstone: buildSilverstone
  };
  for (const m of LIST) m.buildEnv = BUILDERS[m.id];

  // ---- Weather particles (final) ------------------------------------------
  const MAX_WEATHER = 600, BOX = 90; // camera-relative volume half-size
  function makeWeather(THREE, scene) {
    const pos = new Float32Array(MAX_WEATHER * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ size: 1, transparent: true, opacity: 0.8, depthWrite: false, sizeAttenuation: true });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false; pts.visible = false; scene.add(pts);
    let cfg = { type: 'none', count: 0, speed: 0 };
    const rnd = () => (Math.random() * 2 - 1) * BOX;
    return {
      set(w) {
        cfg = w; pts.visible = w.type !== 'none' && w.count > 0;
        mat.color.setHex(w.color || 0xffffff); mat.size = w.size || 1;
        for (let i = 0; i < MAX_WEATHER; i++) { pos[i*3] = rnd(); pos[i*3+1] = Math.random() * BOX; pos[i*3+2] = rnd(); }
        geo.attributes.position.needsUpdate = true;
      },
      // cam = THREE.Vector3 camera position, dt in seconds. Particles wrap around the camera.
      update(cam, dt) {
        if (!pts.visible) return;
        const n = Math.min(cfg.count, MAX_WEATHER), s = cfg.speed;
        for (let i = 0; i < n; i++) {
          let x = pos[i*3], y = pos[i*3+1], z = pos[i*3+2];
          y -= s * dt;
          if (cfg.type === 'snow') { x += Math.sin(y * .3 + i) * dt * 1.5; }
          if (cfg.type === 'dust') { x += s * dt * 1.2; y = Math.max(0.5, Math.min(25, y + Math.sin(i + x) * dt)); }
          if (y < 0) y += BOX; if (y > BOX) y -= BOX;
          if (x > BOX) x -= 2*BOX; if (x < -BOX) x += 2*BOX;
          if (z > BOX) z -= 2*BOX; if (z < -BOX) z += 2*BOX;
          pos[i*3] = x; pos[i*3+1] = y; pos[i*3+2] = z;
        }
        geo.setDrawRange(0, n);
        geo.attributes.position.needsUpdate = true;
        pts.position.set(cam.x, Math.max(0, cam.y - 10), cam.z);
      },
      dispose() { scene.remove(pts); geo.dispose(); mat.dispose(); },
    };
  }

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
    for (let i = 0; i < nCP; i++) {
      for (let k = 0; k < 20; k++) {
        const pt = cr(CP[(i + nCP - 1) % nCP], CP[i], CP[(i + 1) % nCP], CP[(i + 2) % nCP], k / 20);
        raw.push([(pt[0] - OX) * SC, (pt[1] - OY) * SC]);
      }
    }
    let p = resample(raw, 4);
    for (let it = 0; it < 600; it++) {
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
    p = resample(p, 4);

    let shift = 0;
    if (mapDef.id === 'classic') {
      shift = 65;
    } else if (mapDef.startAt) {
      // Explicit start/finish point (in the map's own cp coordinates)
      const sx = (mapDef.startAt[0] - OX) * SC, sy = (mapDef.startAt[1] - OY) * SC;
      let bd = Infinity;
      for (let i = 0; i < p.length; i++) {
        const d = (p[i][0] - sx) ** 2 + (p[i][1] - sy) ** 2;
        if (d < bd) { bd = d; shift = i; }
      }
    } else {
      let bestScore = Infinity;
      for (let i = 0; i < p.length; i++) {
        let s = 0;
        for (let k = -24; k <= 4; k++) s += Math.abs(turnAt(p, (i + k + p.length) % p.length, 2));
        if (s < bestScore) { bestScore = s; shift = i; }
      }
    }
    const P = p.slice(shift).concat(p.slice(0, shift));
    const N = P.length;
    let LEN = 0;
    for (let i = 0; i < N; i++) LEN += Math.hypot(P[(i + 1) % N][0] - P[i][0], P[(i + 1) % N][1] - P[i][1]);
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
        const Y = new Array(N).fill(0);
    const smooth2 = mapDef.elev && mapDef.elev.v2;   // opt-in: smooth height profile (E1)
    if (mapDef.elev) {
      const { amp, harmonics } = mapDef.elev;
      const rawY = new Array(N).fill(0);
      // opt-in: elev.knots = [[svgX, svgY, height], ...] in lap order; linear between knots (smoothed below)
      let knotY = null;
      if (smooth2 && mapDef.elev.knots) {
        const ks = mapDef.elev.knots.map(([kx, ky, kh]) => {
          const wx = (kx - OX) * SC, wz = (ky - OY) * SC; let bi = 0, bd = Infinity;
          for (let i = 0; i < N; i++) { const d = (P[i][0] - wx) ** 2 + (P[i][1] - wz) ** 2; if (d < bd) { bd = d; bi = i; } }
          return [bi, kh];
        }).sort((u, v) => u[0] - v[0]);
        knotY = new Array(N).fill(0);
        for (let q = 0; q < ks.length; q++) {
          const [i0, h0] = ks[q], [i1r, h1] = ks[(q + 1) % ks.length], i1 = q + 1 < ks.length ? i1r : i1r + N;
          for (let i = i0; i < i1; i++) { const t = (i - i0) / Math.max(1, i1 - i0); knotY[i % N] = h0 + (h1 - h0) * t; }
        }
      }
      for (let i = 0; i < N; i++) {
        const th = (i / N) * Math.PI * 2;
        let v = 0;
        for (const [k, a, ph] of harmonics) v += a * Math.sin(k * th + ph);
        // Flat envelope around start/finish grid (last 32 samples -> first 14 samples)
        const dStart = Math.min(i, N - i);
        const flatEnv = dStart < 18 ? 0 : dStart < 48 ? ((dStart - 18) / 30) ** 2 * (3 - 2 * ((dStart - 18) / 30)) : 1;
        if (smooth2 && knotY) { rawY[i] = knotY[i] * flatEnv; continue; }   // opt-in: explicit height knots
        if (smooth2) {
          // softplus floor instead of max(0, x): no kink where the raw sum crosses zero
          const x = (v + 0.55) * amp, kf = 0.18 * amp;
          rawY[i] = kf * Math.log(1 + Math.exp(x / kf)) * flatEnv;
        } else rawY[i] = Math.max(0, (v + 0.55) * amp * flatEnv);
      }
      let smY = rawY;
      if (smooth2) {
        for (let pass = 0; pass < 4; pass++) smY = smooth(smY, 6);          // roughly Gaussian, sigma about 12 samples
        const cap = (mapDef.elev.maxGrade || 0.07) * SEG;                    // slope cap per sample
        for (let it = 0; it < 40; it++) {                                    // relax any step above the cap
          let hit = false;
          for (let i = 0; i < N; i++) {
            const j = (i + 1) % N, d = smY[j] - smY[i];
            if (Math.abs(d) > cap) { const e = (Math.abs(d) - cap) / 2 * Math.sign(d); smY[i] += e; smY[j] -= e; hit = true; }
          }
          if (!hit) break;
        }
        smY = smooth(smooth(smY, 4), 4);                                     // soften the cap corners
        // keep the grid exactly level
        for (let i = 0; i < N; i++) { const dS = Math.min(i, N - i); if (dS < 18) smY[i] = smY[i] * (dS / 18) ** 2; }
      } else smY = smooth(smY, 4);
      for (let i = 0; i < N; i++) Y[i] = smY[i];
    }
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
    return { P, N, LEN, SEG, T, NR, CURV, VL, LINE, GRAVEL, BX, BZ, Y, slope, at, clearOf, yAt };
  }

  const api = { LIST, loop, makeWeather, buildTrackData, MAX_WEATHER, outlinePath };
  if (typeof module !== 'undefined') module.exports = api;
  return api;
})();
