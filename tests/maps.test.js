// Run from the repo root: node tests/maps.test.js
const fs = require('fs'), path = require('path'), assert = require('assert');
const MAPS = require('../maps.js');

const EXPECTED_IDS = ['classic', 'sepang', 'monaco', 'spa', 'silverstone', 'nurburgring24h', 'suzuka', 'singapore', 'shanghai', 'bahrain', 'cota', 'interlagos'];
assert.strictEqual(MAPS.LIST.length, 12, 'expected 12 maps');
assert.deepStrictEqual(MAPS.LIST.map(m => m.id), EXPECTED_IDS, 'map ids must match expected order');

for (const m of MAPS.LIST) {
  assert(m.sky && typeof m.sky === 'object', `${m.id} missing sky`);
  assert(m.ground && typeof m.ground === 'object', `${m.id} missing ground`);
  if (['classic','sepang','spa','silverstone','nurburgring24h','suzuka'].includes(m.id)) {
    const [r,g,b] = m.ground.particle;
    assert(r > g && g > b, m.id+' grass should throw brown dirt');
  }
  assert(m.weather && typeof m.weather === 'object', `${m.id} missing weather`);
  assert.strictEqual(typeof m.buildEnv, 'function', `${m.id} missing buildEnv function`);
}

// Verify measured routes and the profile used by physics and the renderer.
for (const [id,length] of Object.entries({spa:7004,silverstone:5891,monaco:3337,sepang:5543})){
 const m=MAPS.LIST.find(d=>d.id===id),t=MAPS.buildTrackData(m);
 assert(Math.abs(t.LEN-length)<length*.005,id+' length');
 assert(t.width.every((w,i)=>w>4 && t.left[i]>w && t.right[i]>w && Math.abs(t.bank[i])<.06));
 const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 for(let i=0;i<t.N;i++){
   const a=t.P[i],b=t.P[(i+1)%t.N];
   for(let j=i+2;j<t.N;j++){
     const c=t.P[j],d=t.P[(j+1)%t.N];
     assert(!(turn(a,b,c)*turn(a,b,d)<0 && turn(c,d,a)*turn(c,d,b)<0),id+' crossed strands');
   }
 }
 for(const [name,distance] of Object.entries(m.landmarks)){
   const i=t.station(distance);
   assert(i>=0&&i<t.N);
   if(['La Source','Abbey','Copse','Sainte Dévote','Turn 1','Fairmont','The Loop'].includes(name)){
     const dir=['Fairmont','The Loop'].includes(name)?-1:1;
     assert(t.CURV.slice(i-10,i+11).reduce((a,b)=>a+b,0)*dir>.02,name+' turn direction');
   }
 }
 if(id==='spa')assert(Math.max(...t.Y)-Math.min(...t.Y)>100 && Math.max(...t.slope)>.12);
 if(id==='monaco'){
   assert(Math.max(...t.Y)>35);
   for(let i=0;i<t.N;i++){
     assert(t.width[i]===8 && t.left[i]===14 && t.right[i]===14);
     assert(Math.abs(t.LINE[i])<=t.width[i]-2.79);
     const next=(i+1)%t.N;
     for(const offset of [-14,14]){
       const a=t.at(i,offset),b=t.at(next,offset);
       assert((b[0]-a[0])*(t.P[next][0]-t.P[i][0])+
              (b[1]-a[1])*(t.P[next][1]-t.P[i][1])>0,'inner rail folds at '+i);
     }
     // Non-adjacent stretches must leave room for both walls, even near Tabac.
     for(let j=i+12;j<Math.min(t.N,i+t.N-11);j++){
       const distance=Math.hypot(t.P[i][0]-t.P[j][0],t.P[i][1]-t.P[j][1]);
       assert(distance>30,'Monaco rail clearance at '+i+' and '+j);
     }
   }
 }
}

// loop() output finite
{
  const pts = MAPS.loop(16, [[2, 0.15, 0], [3, 0.1, 1]], 1.4, 0.5);
  assert.strictEqual(pts.length, 16);
  for (const [x, y] of pts) {
    assert(Number.isFinite(x) && Number.isFinite(y), 'loop() produced non-finite coordinate');
  }
}

// buildTrackData() valid for all maps
for (const m of MAPS.LIST) {
  const td = MAPS.buildTrackData(m);
  assert(td.N >= 150, `${m.id}: N=${td.N} < 150`);
  assert(td.LEN > 0 && Number.isFinite(td.LEN), `${m.id}: invalid LEN=${td.LEN}`);
  assert.strictEqual(td.P.length, td.N, `${m.id}: P length mismatch`);
  assert.strictEqual(td.T.length, td.N, `${m.id}: T length mismatch`);
  assert.strictEqual(td.NR.length, td.N, `${m.id}: NR length mismatch`);
  assert.strictEqual(td.CURV.length, td.N, `${m.id}: CURV length mismatch`);
  assert.strictEqual(td.VL.length, td.N, `${m.id}: VL length mismatch`);
  assert.strictEqual(td.LINE.length, td.N, `${m.id}: LINE length mismatch`);
  assert.strictEqual(td.GRAVEL.length, td.N, `${m.id}: GRAVEL length mismatch`);
  assert.strictEqual(td.Y.length, td.N, `${m.id}: Y length mismatch`);
  assert.strictEqual(td.slope.length, td.N, `${m.id}: slope length mismatch`);
  for (let i = 0; i < td.N; i++) {
    assert(Number.isFinite(td.Y[i]) && Number.isFinite(td.slope[i]), `${m.id}: non-finite elevation`);
  }
  if (m.id === 'classic') {
    assert(td.Y.every(v => v === 0), 'classic must remain flat (Y=0)');
  } else {
    assert(td.LEN > 2400, `${m.id}: expected longer circuit (LEN=${td.LEN})`);
    if (m.elev && m.elev.amp > 5) {
      assert(Math.max(...td.Y) > 5, `${m.id}: expected hills/elevation`);
    }
  }
  for (const [x, z] of td.P) {
    assert(Number.isFinite(x) && Number.isFinite(z), `${m.id}: non-finite track point`);
  }
  const gap = Math.hypot(td.P[0][0] - td.P[td.N - 1][0], td.P[0][1] - td.P[td.N - 1][1]);
  assert(gap > 0 && gap < td.SEG * 2.5, `${m.id}: loop not closed cleanly (gap=${gap}, SEG=${td.SEG})`);
}

// index.html wiring check
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
assert(html.includes('maps.js'), 'index.html must reference maps.js');
assert(html.includes('mapList'), 'index.html must contain mapList');
assert(html.includes('pickMap'), 'index.html must contain pickMap');

console.log('maps tests passed');

// The garage skips building racing lines just to display track lengths.
{
 const source=fs.readFileSync(require.resolve('../index.html'),'utf8');
 const metres=Function('return '+source.match(/const pathMetres=(\{[^;]+\})/)[1])();
 for(const track of MAPS.LIST)assert.strictEqual(metres[track.id],Math.round(MAPS.buildTrackData(track).LEN));
}
