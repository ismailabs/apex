// Run from the repo root: node tests/maps.test.js
const fs = require('fs'), path = require('path'), assert = require('assert');
const MAPS = require('../maps.js');

const EXPECTED_IDS = ['classic', 'sepang', 'monaco', 'spa', 'silverstone'];
assert.strictEqual(MAPS.LIST.length, 5, 'expected 5 maps');
assert.deepStrictEqual(MAPS.LIST.map(m => m.id), EXPECTED_IDS, 'map ids must match expected order');

for (const m of MAPS.LIST) {
  assert(m.sky && typeof m.sky === 'object', `${m.id} missing sky`);
  assert(m.ground && typeof m.ground === 'object', `${m.id} missing ground`);
  assert(m.weather && typeof m.weather === 'object', `${m.id} missing weather`);
  assert.strictEqual(typeof m.buildEnv, 'function', `${m.id} missing buildEnv function`);
}

// Monaco's authored circuit and profile must come from the current detailed layout.
{
  const monaco = MAPS.LIST.find(m => m.id === 'monaco');
  assert.strictEqual(monaco.cp.length, 156, 'Monaco control points must use the latest traced layout');
  assert.deepStrictEqual(monaco.startAt, [238.1, 453.4], 'Monaco start point must match the latest layout');
  assert.strictEqual(monaco.ox, 538);
  assert.strictEqual(monaco.oy, 526);
  const td = MAPS.buildTrackData(monaco);
  assert(td.LEN > 2700 && td.LEN < 2800, `Monaco lap length unexpected: ${td.LEN}`);
  assert(Math.max(...td.Y) > 30, 'Monaco elevation profile must include the Casino hill');
}

// loop() output finite
{
  const pts = MAPS.loop(16, [[2, 0.15, 0], [3, 0.1, 1]], 1.4, 0.5);
  assert.strictEqual(pts.length, 16);
  for (const [x, y] of pts) {
    assert(Number.isFinite(x) && Number.isFinite(y), 'loop() produced non-finite coordinate');
  }
}

// buildTrackData() valid for all 8 maps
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
