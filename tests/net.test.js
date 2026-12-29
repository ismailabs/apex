// Run from the repo root: node tests/net.test.js
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const codec = require('../net-codec.js');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const lobby = fs.readFileSync(path.join(root, 'lobby-ui.js'), 'utf8');
const net = fs.readFileSync(path.join(root, 'net.js'), 'utf8');

const extractFunction = (source, name) => {
  const match = source.match(new RegExp(`function ${name}\\([^)]*\\) \\{[\\s\\S]*?\\n\\}`));
  assert(match, `production ${name} function not found`);
  return match[0];
};
const assertFloats = (actual, expected, label) => {
  assert.strictEqual(actual.length, expected.length, `${label}: field count`);
  for (let i = 0; i < expected.length; i++) assert(Math.abs(actual[i] - expected[i]) < 1e-5, `${label}: field ${i}`);
};

// 1. Codec encode/decode normalization
assert.strictEqual(codec.SNAPSHOT_SIZE, 9, 'codec uses nine floats');
const packet = codec.createPacket();
codec.encodeInto(packet, 27, 12.5, 3.75, -8.25, 1.2, 44, -0.3, 2, 613);
const expected = [27, 12.5, 3.75, -8.25, 1.2, 44, -0.3, 2, 613];
assertFloats(Array.from(packet), expected, 'send codec preserves seq through idx order');
const buffer = packet.buffer.slice(0);

for (const input of [buffer, new Uint8Array(buffer), new DataView(buffer)]) {
  const normalized = codec.toSnapshot(input);
  assert(normalized instanceof Float32Array);
  assert.strictEqual(normalized.length, 9);
  assertFloats(Array.from(normalized), expected, 'normalized packet');
}
const padded = new ArrayBuffer(4 + buffer.byteLength + 4);
new Float32Array(padded, 4, 9).set(packet);
assertFloats(Array.from(codec.toSnapshot(new Uint8Array(padded, 4, buffer.byteLength))), expected,
  'byteOffset view normalizes without copying');
assert.strictEqual(codec.toSnapshot(new Uint8Array(32)), null, 'short packets are rejected');
assert.strictEqual(codec.toSnapshot(new Uint8Array(new ArrayBuffer(40), 1, 36)), null, 'unaligned packets are rejected');
assert.strictEqual(codec.toSnapshot([1, 2, 3]), null, 'unsupported input types are rejected');

// Visual flags stay separate from the integer progress value even at the
// highest representable route index and after a reconnect.
for(let flags=0;flags<1024;flags++){
 const car={brake:flags&1,hb:flags&2,thr:flags&4,onTrack:!(flags&8),vf:flags&16?-2:2,vl:((flags>>5)&15)*.8,boost:flags&512};
 const frame=codec.encodeInto(codec.createPacket(),1,1,2,3,.5,12,0,2,8191,car);
 const q=codec.createSnapshotBuffer(4),out=codec.createPacket();
 assert.equal(frame.byteLength,36);assert(q.push(frame,100));assert(q.sample(100,out));
 assert.equal(out[8],8191);assert.equal(q.latestIndex,8191);assert.equal(q.latestEffects,flags);
 q.reset();assert.equal(q.latestEffects,0);
}

// 2. Single PeerJS fast channel only (no ctrl DataConnection)
assert(!lobby.includes("label: 'ctrl'"), 'PeerJS uses only one fast DataConnection per peer');
assert(lobby.includes("label: 'fast', reliable: false, serialization: 'raw'"), 'PeerJS fast channel is unreliable raw');
assert(net.includes('copySnapshotToPool(buffer)') && net.includes('connection.send(packetBuffer)'), 'send path copies reused snapshot buffer via zero-alloc pool');
assert(net.includes('rateController.bufferDropBytes'), 'send path checks tight bufferedAmount drop threshold');

// 3. Production snapshot receiver + reconnect reset() behavior
const receiverStart = html.indexOf('function receiveOnlineSnapshot(');
const receiverEnd = html.indexOf('function setOnlineRemotePaused(', receiverStart);
assert(receiverStart >= 0 && receiverEnd > receiverStart, 'production snapshot receiver & reset exist');
const receiverSource = html.slice(receiverStart, receiverEnd);
let now = 1000;
const snapshots = codec.createSnapshotBuffer(10);
const marker = { visible: true };
const remote = { id: 'remote-user', snapshots, lastPacket: 0, disconnected: true, marker };
const names = [{ id: 'remote-user', laps: 0, idx: 0 }];
const debug = { remotes: {} };
const { receiveOnlineSnapshot, resetRemoteSnapshots } = new Function(
  'onlineRemoteCars', 'onlineNames', 'multiplayerDebug', 'performance', 'APEX_NET_CODEC',
  `${receiverSource}; return { receiveOnlineSnapshot, resetRemoteSnapshots };`,
)([remote], names, debug, { now: () => now }, codec);

receiveOnlineSnapshot(remote.id, codec.toSnapshot(buffer));
assert.strictEqual(snapshots.count, 1);
assert.strictEqual(remote.lastPacket, 1000);
assert.strictEqual(remote.disconnected,false,'fresh data clears stale state before another frame');
assert.strictEqual(marker.visible,false);
assertFloats(Array.from(snapshots.values.slice(0, 9)), expected, 'receiver ring stored snapshot');
assert.strictEqual(names[0].laps, 2);
assert.strictEqual(names[0].idx, 613);

now = 1100;
remote.disconnected=marker.visible=true;
const old = codec.createPacket(); codec.encodeInto(old, 26, 1, 2, 3, 4, 5, 6, 7, 8);
receiveOnlineSnapshot(remote.id, old);
assert.strictEqual(snapshots.count, 1, 'old sequence is discarded');
receiveOnlineSnapshot(remote.id, codec.toSnapshot(buffer));
assert.strictEqual(snapshots.count, 1, 'duplicate sequence is discarded');
const invalid = codec.createPacket(); codec.encodeInto(invalid, 28, 1, 2, NaN, 4, 5, 6, 7, 8);
receiveOnlineSnapshot(remote.id, invalid);
assert.strictEqual(snapshots.count, 1, 'non-finite data is discarded');
assert.strictEqual(remote.disconnected,true,'invalid and duplicate data cannot clear stale state');
assert.strictEqual(marker.visible,true);
assert.strictEqual(remote.lastPacket,1000);

// Reconnect sequence reset allows reconnected player starting at seq=0 to resume immediately
now = 5000;
resetRemoteSnapshots(remote.id);
assert.strictEqual(remote.disconnected, false);
assert.strictEqual(remote.marker.visible, false);
const reconnectedPkt = codec.createPacket();
codec.encodeInto(reconnectedPkt, 0, 14, 0, -2, 0.5, 30, 0, 2, 620);
receiveOnlineSnapshot(remote.id, reconnectedPkt);
assert.strictEqual(snapshots.count, 1, 'reconnected snapshot seq=0 accepted after reset');
assert.strictEqual(names[0].idx, 620);
resetRemoteSnapshots(remote.id,true);
assert(remote.linkLost&&remote.disconnected&&marker.visible);
receiveOnlineSnapshot(remote.id,reconnectedPkt);
assert(!remote.linkLost&&!remote.disconnected&&!marker.visible);

// A reordered packet may complete a future interpolation interval. It
// must never replace the live lap, connection time or newest effect flags.
{
 const dt=1000/120,ring=remote.snapshots=codec.createSnapshotBuffer(5,{tickMs:dt});
 const packet=(seq,brake=false,x=seq*.5)=>codec.encodeInto(codec.createPacket(),seq,x,0,0,0,60,0,
   seq>=10?2:1,seq,{brake,onTrack:true});
 const send=seq=>{now=1000+seq*dt;receiveOnlineSnapshot(remote.id,packet(seq))};
 for(const seq of [1,2,3,4,6,10])send(seq);
 const stamp=remote.lastPacket;
 remote.disconnected=marker.visible=true;
 now+=3;
 receiveOnlineSnapshot(remote.id,packet(8,true));
 receiveOnlineSnapshot(remote.id,packet(7));
 assert.equal(ring.getStats().backfilledCount,2);
 assert.equal(ring.getStats().receivedCount,8);
 assert.equal(ring.count,5);
 assert.equal(ring.lastSeq,10);assert.equal(ring.lastArrivalTime,stamp);
 assert.equal(ring.latestEffects,0);assert.equal(ring.latestLap,2);
 assert.equal(names[0].laps,2);assert.equal(names[0].idx,10);
 assert.equal(remote.lastPacket,stamp);assert(remote.disconnected&&marker.visible);
 const pose=codec.createPacket();
 for(const seq of [4,6,7,8]){
  assert(ring.sample(1000+(seq+.25)*dt,pose));
  assert.equal(pose[0],seq);assert.equal(pose[8],seq);
  assert.equal(ring.sampledEffects,seq===8?1:0);
 }
 assert(!ring.push(packet(8),now),'duplicate in history');
 assert(!ring.push(packet(5),now),'already shown');
 assert(!ring.push(packet(9,false,NaN),now),'invalid position');
 send(13);
 assert(!ring.push(packet(11,false,200),now),'invalid discontinuity');
 assert(!ring.push(packet(12),now+500),'expired history');
 assert(ring.push(packet(11),now+1));
 assert(ring.sample(1000+11.5*dt,pose));
 assert.equal(pose[0],11);
 assert.equal(ring.getStats().backfilledCount,3);
 ring.reset();
 assert.equal(ring.getStats().backfilledCount,0);
 assert(!ring.count);
}

// 4. Ten-sample ring interpolation, wrapped yaw interpolation, capped extrapolation and hold
const ring = codec.createSnapshotBuffer(10);
const sample = (seq, x, yaw, lap = 1, idx = 100) => {
  const value = codec.createPacket();
  codec.encodeInto(value, seq, x, 0, 0, yaw, 10, 0, lap, idx);
  return value;
};
for (let seq = 0; seq < 12; seq++) assert.strictEqual(ring.push(sample(seq, seq * 10, 0), seq * 100), true);
assert.strictEqual(ring.count, 10, 'ring retains exactly ten samples');
const rendered = codec.createPacket();
assert(ring.sample(1050, rendered));
assert.strictEqual(rendered[1], 105);
assert.strictEqual(rendered[0], 10);
const yawRing = codec.createSnapshotBuffer(10);
yawRing.push(sample(0, 0, Math.PI - 0.1), 0);
yawRing.push(sample(1, 0, -Math.PI + 0.1), 100);
yawRing.sample(50, rendered);
assert(Math.abs(Math.abs(rendered[4]) - Math.PI) < 1e-5, 'yaw interpolation follows shortest angle');
assert.strictEqual(ring.sample(1150, rendered), true);
assert.strictEqual(rendered[1], 115);
assert.strictEqual(ring.sample(1300, rendered), true);
assert.strictEqual(rendered[1], 125);

// Burst arrival guard: packets arriving < 1ms apart must not teleport extrapolation
const burstRing = codec.createSnapshotBuffer(10);
burstRing.push(sample(0, 100, 0), 1000.0);
burstRing.push(sample(1, 102.5, 0), 1000.1);
assert.strictEqual(burstRing.sample(1150, rendered), true);
assert(rendered[1] >= 102.5 && rendered[1] <= 115, `burst extrapolation must stay bounded (got ${rendered[1]})`);

// Healthy Wi-Fi saves a frame of delay only after sustained delivery.
// Exercise the entire ring across wrap, then a burst and a cadence drop.
{
 const dt=1000/120, fast=codec.createSnapshotBuffer(48,{tickMs:dt,minDelayMs:24});
 for(let seq=1;seq<=250;seq++){
   fast.push(sample(seq,seq,0),2000+seq*dt);
   if(seq===16)assert(fast.recommendedDelayMs>=36);
 }
 assert(Math.abs(fast.recommendedDelayMs-24.5)<.01);
 for(let seq=203;seq<250;seq+=.25){
   assert(fast.sample(2000+seq*dt,rendered));
   assert(Math.abs(rendered[1]-seq)<.001,'wrapped interpolation at '+seq);
 }
 fast.push(sample(251,251,0),2000+251*dt+80);
 assert(fast.recommendedDelayMs>48);
 for(let seq=263;seq<500;seq+=4)fast.push(sample(seq,seq,0),2000+seq*dt);
 assert(fast.recommendedDelayMs>70);
 fast.reset();assert(fast.recommendedDelayMs>=36);
}

// 4b. 120 Hz 48-slot jitter-smoothed buffer & adaptive rate transitions (120 -> 60 -> 30 Hz)
const defaultRing = codec.createSnapshotBuffer();
assert.strictEqual(defaultRing.capacity, 48, 'default snapshot buffer holds 48 samples (400ms at 120 Hz)');
const tickMs = 1000 / 120;
const ring120 = codec.createSnapshotBuffer(48, { tickMs });
const jitterOffsets = [0, 5.5, -1.0, 7.2, 0.5, 4.8, -0.5, 6.0, 1.2, 3.3, 0.0, 2.0];
for (let seq = 1; seq <= 12; seq++) {
  const arrival = 1000 + seq * tickMs + jitterOffsets[seq - 1];
  assert.strictEqual(ring120.push(sample(seq, seq * 0.5, 0), arrival), true);
}
assert(ring120.recommendedDelayMs >= 32 && ring120.recommendedDelayMs <= 130, 'recommended playout delay stays in [32, 130]ms');
assert.strictEqual(ring120.effectiveHz, 120, 'effectiveHz estimates 120 Hz from tick deltas');
// Verify timeline spacing between samples 5 and 6 is smooth (~8.33ms) despite arrival jitter
const span56 = ring120.times[5] - ring120.times[4];
assert(Math.abs(span56 - tickMs) < 1.5, `jitter-smoothed timeline preserves ~8.33ms spacing (got ${span56})`);
// Step down to 60 Hz (+2 ticks) and 30 Hz (+4 ticks) cleanly on same stream
ring120.push(sample(14, 7.0, 0), 1000 + 14 * tickMs);
ring120.push(sample(16, 8.0, 0), 1000 + 16 * tickMs);
assert(ring120.sample(ring120.times[11] + tickMs, rendered), 'samples across 120->60Hz transition');
assert(Math.abs(rendered[1] - 6.5) < 0.05, `interpolates smoothly across 120->60Hz transition (got ${rendered[1]})`);
assert(ring120.sample(ring120.times[12] + tickMs, rendered), 'samples 60Hz midpoint');
assert(Math.abs(rendered[1] - 7.5) < 0.05, `interpolates smoothly at 60Hz midpoint (got ${rendered[1]})`);

// Loss ratio stays near 0% under jittery ~60Hz cadence (1,3,1,3) and accurately detects ~10% real loss at 120Hz
const jitterNoLoss = codec.createSnapshotBuffer(48, { tickMs });
let jSeq = 1;
for (let i = 0; i < 60; i++) {
  jSeq += (i % 2 === 0 ? 1 : 3);
  jitterNoLoss.push(sample(jSeq, jSeq, 0), 1000 + jSeq * tickMs);
}
assert(jitterNoLoss.getStats().lossRatio < 0.02, `jittery cadence with 0% loss should not report phantom loss (got ${jitterNoLoss.getStats().lossRatio})`);
const realLoss = codec.createSnapshotBuffer(48, { tickMs });
for (let seq = 1; seq <= 100; seq++) {
  if (seq % 10 === 0) continue; // 10% packet loss
  realLoss.push(sample(seq, seq, 0), 1000 + seq * tickMs);
}
const realLossRatio = realLoss.getStats().lossRatio;
assert(realLossRatio >= 0.08 && realLossRatio <= 0.13, `10% dropped packets should report ~10% loss (got ${realLossRatio})`);

// 4c. Adaptive Rate Controller state machine (step-down, hysteresis cooldown, recovery, CPU cap)
const rc = codec.createAdaptiveRateController({ bufferDropBytes: 4096, bufferWarnBytes: 1536, baseCooldownMs: 4000 });
assert.strictEqual(rc.getEffectiveHz('p1'), 120, 'peers start at 120 Hz');
assert.strictEqual(rc.shouldSend('p1', 1), true);
assert.strictEqual(rc.shouldSend('p1', 2), true);
// Repeated drops trigger step-down to 60 Hz
rc.recordDrop('p1', 1000, 5000);
rc.recordDrop('p1', 1100, 5000);
assert.strictEqual(rc.recordDrop('p1', 1200, 5000), true, '3 drops trigger 120->60 step-down');
assert.strictEqual(rc.getEffectiveHz('p1'), 60);
assert.strictEqual(rc.shouldSend('p1', 1), false, '60 Hz skips odd ticks');
assert.strictEqual(rc.shouldSend('p1', 2), true, '60 Hz sends even ticks');
// High RTT steps 60 -> 30 Hz
assert.strictEqual(rc.updatePeerMetrics('p1', { bufferedAmount: 0, rttMs: 320, isRelay: false }, 2000), true, 'high RTT triggers 60->30 step-down');
assert.strictEqual(rc.getEffectiveHz('p1'), 30);
assert.strictEqual(rc.shouldSend('p1', 2), false);
assert.strictEqual(rc.shouldSend('p1', 4), true, '30 Hz sends every 4th tick');
// Does not oscillate immediately when RTT improves
assert.strictEqual(rc.updatePeerMetrics('p1', { bufferedAmount: 0, rttMs: 40, isRelay: false }, 3000), false, 'respects cooldown before stepping up');
// Recovers 30 -> 60 after sustained healthy cooldown, then 60 -> 120
assert.strictEqual(rc.updatePeerMetrics('p1', { bufferedAmount: 0, rttMs: 40, isRelay: false }, 7000), true, 'recovers 30->60 after healthy cooldown');
assert.strictEqual(rc.getEffectiveHz('p1'), 60);
assert.strictEqual(rc.updatePeerMetrics('p1', { bufferedAmount: 0, rttMs: 40, isRelay: false }, 12000), true, 'recovers 60->120 after second healthy cooldown');
assert.strictEqual(rc.getEffectiveHz('p1'), 120);
// Global CPU cap overrides without mutating peer target
rc.setGlobalMaxHz(60);
assert.strictEqual(rc.getEffectiveHz('p1'), 60);
rc.setGlobalMaxHz(120);
assert.strictEqual(rc.getEffectiveHz('p1'), 120);

// 5. Physical online car-to-car collisions behavior
const vel = codec.computeRemoteVelocity(20, 0);
assert(Math.abs(vel.vx - 20) < 1e-5 && Math.abs(vel.vz) < 1e-5);

const localCar = { x: 0, z: 0, a: 0, vx: 25, vz: 0, spd: 25, done: false };
const remoteCar = { x: 4.0, z: 0, a: 0, vx: -5, vz: 0, done: false, dnf: false }; // bumpers at +1.5 and 4.0-1.5=2.5 (dist=1.0 < 2.1)
const hitRes = codec.resolveCarCollision(localCar, remoteCar);
assert.strictEqual(hitRes.hit, true, 'overlapping bumpers trigger online physical collision');
assert(hitRes.relSpeed > 0, 'approaching cars produce positive impact relative speed');
assert(localCar.x <= -1.0 + 1e-5, 'local car is pushed clear of overlap');
assert(localCar.vx < 25, 'local car receives collision impulse');

// An offset side rub transfers only the closing component plus bounded
// friction. The contact point remains on the shared patch of the two flanks.
{
 const a={x:0,z:0,a:0,vx:34,vz:.7}, b={x:2,z:2.05,a:0,vx:12,vz:0};
 const hit=codec.resolveCarCollision(a,b,true);
 assert(hit.hit&&hit.relSpeed===.7&&hit.slide===22);
 assert(hit.x>0&&hit.x<2&&Math.abs(hit.z-1.025)<.001);
 assert(a.vx>33.8&&Math.abs(a.vx+b.vx-46)<1e-8);
 const next=codec.resolveCarCollision(a,b,true);
 assert(next.relSpeed===0&&Math.abs(a.vz-b.vz)<.02);
}
// Local solver converges even when a queue compresses between bumpers.
{
 const queue=[33,22,15,9,3].map((vx,i)=>({x:i*4.98,z:0,vx,vz:0,a:0}));
 for(let tick=0;tick<120;tick++){
  for(let i=1;i<queue.length;i++)codec.resolveCarCollision(queue[i-1],queue[i],true);
  for(const c of queue){assert(c.vx>=0&&c.vx<=33);c.x+=c.vx/120}
 }
 assert(Math.abs(queue.reduce((sum,c)=>sum+c.vx,0)-82)<1e-6);
 for(let i=1;i<queue.length;i++)assert(queue[i].x-queue[i-1].x>5.09);
}
{
 const a={x:0,z:0,a:.2,vx:20,vz:0};
 const peer=Object.freeze({x:4.8,z:0,a:0,vx:16,vz:0});
 assert(codec.resolveCarCollision(a,peer).hit);
 assert(a.vx<20&&a.vx>17,'local bumper slows without editing the peer');
}

// Re-solving the exact same interleaved peer sample must be idempotent.
{
 const {profiles}=require('../dynamics');
 for(let heading=0;heading<360;heading++){
  const a=heading*Math.PI/180,f=Math.cos(a),g=Math.sin(a);
  const b=Object.freeze({x:-435,z:-100,a,vx:21*f,vz:21*g,spec:profiles.w16});
  const gap=(b.spec.length+profiles.w11.length)/2-.08;
  const driver={x:b.x-gap*f,z:b.z-gap*g,vx:30*f,vz:30*g,a,spec:profiles.w11};
  assert(codec.resolveCarCollision(driver,b).hit);
  const once={...driver};
  assert(!codec.resolveCarCollision(driver,b).hit,'repeated peer contact at '+heading);
  assert.deepStrictEqual(driver,once);
 }
}

// Finished, DNF, paused, or disconnected remote cars do not physically block local car
const carClear = { x: 0, z: 0, a: 0, vx: 25, vz: 0, spd: 25, done: false };
assert.strictEqual(codec.resolveCarCollision(carClear, { x: 1, z: 0, a: 0, vx: 0, vz: 0, done: true, dnf: false }).hit, false);
assert.strictEqual(codec.resolveCarCollision(carClear, { x: 1, z: 0, a: 0, vx: 0, vz: 0, done: false, dnf: true }).hit, false);
assert.strictEqual(codec.resolveCarCollision(carClear, { x: 1, z: 0, a: 0, vx: 0, vz: 0, done: false, dnf: false, paused: true }).hit, false);
assert.strictEqual(codec.resolveCarCollision(carClear, { x: 1, z: 0, a: 0, vx: 0, vz: 0, done: false, dnf: false, disconnected: true }).hit, false);
assert.strictEqual(codec.resolveCarCollision(carClear, { x: 20, z: 0, a: 0, vx: 0, vz: 0, done: false, dnf: false }).hit, false);

// 6. Ready & P2P start gate validation
const openAll = () => true;
const closedRemote = id => id !== 'u2';
assert.strictEqual(codec.evaluateStartReadiness([{ user_id: 'u1', ready: true }], 'u1', openAll, true).canStart, false, 'needs >=2 players');
assert.strictEqual(codec.evaluateStartReadiness([
  { user_id: 'u1', ready: true }, { user_id: 'u2', ready: false, display_name: 'Bob' },
], 'u1', openAll, true).canStart, false, 'blocks when any player is not ready');
assert.strictEqual(codec.evaluateStartReadiness([
  { user_id: 'u1', ready: true }, { user_id: 'u2', ready: true, display_name: 'Bob' },
], 'u1', closedRemote, true).canStart, false, 'blocks when any peer link is not open');
assert.strictEqual(codec.evaluateStartReadiness([
  { user_id: 'u1', ready: true }, { user_id: 'u2', ready: true },
], 'u1', openAll, false).canStart, false, 'blocks when local peer is closed');
assert.strictEqual(codec.evaluateStartReadiness([
  { user_id: 'u1', ready: true }, { user_id: 'u2', ready: true },
], 'u1', openAll, true, { readyPending: true }).canStart, false, 'blocks while readyPending is true');
assert.strictEqual(codec.evaluateStartReadiness([
  { user_id: 'u1', ready: true }, { user_id: 'u2', ready: true },
], 'u1', openAll, true, { startPending: true }).canStart, false, 'blocks while startPending is true');
assert.strictEqual(codec.evaluateStartReadiness([
  { user_id: 'u1', ready: true }, { user_id: 'u2', ready: true },
], 'u1', openAll, true, { roomStatus: 'racing' }).canStart, false, 'blocks when room is not in lobby');
const eightPlayers = Array.from({ length: 8 }, (_, i) => ({ user_id: `u${i}`, ready: true, display_name: `P${i}` }));
assert.strictEqual(codec.evaluateStartReadiness(eightPlayers, 'u0', openAll, true).canStart, true, 'allows start for 8 ready & connected players');

// 7. Standings ranking & DNF / finish sorting behavior
assert.strictEqual(codec.compareProgress(2, 10, 1, 999), 1);
assert.strictEqual(codec.compareProgress(2, 11, 2, 10), 1);
assert.strictEqual(codec.compareProgress(2, 10, 2, 10), 0);
assert.strictEqual(codec.rankPosition(2, 10, [
  { latestLap: 2, latestIndex: 11 }, { latestLap: 1, latestIndex: 900 }, { latestLap: 2, latestIndex: 10 },
]), 2);

const sortedStart = html.indexOf('function sortedOnlineRows(');
const sortedEnd = html.indexOf('function renderSpectateStandings(', sortedStart);
assert(sortedStart >= 0 && sortedEnd > sortedStart, 'sortedOnlineRows exists');
const sortedFn = new Function('onlineNames', 'APEX_NET_CODEC', `${html.slice(sortedStart, sortedEnd)}; return sortedOnlineRows;`)([
  { id: 'dnf-car', finish: null, dnf: true, laps: 2, idx: 500 },
  { id: 'racer-slow', finish: null, dnf: false, laps: 2, idx: 100 },
  { id: 'fin-2', finish: 92.5, dnf: false, laps: 4, idx: 5 },
  { id: 'fin-1', finish: 89.1, dnf: false, laps: 4, idx: 10 },
  { id: 'racer-fast', finish: null, dnf: false, laps: 3, idx: 20 },
], codec);
assert.deepStrictEqual(sortedFn().map(r => r.id), ['fin-1', 'fin-2', 'racer-fast', 'racer-slow', 'dnf-car'],
  'standings place finishers by time, then active racers by progress, then DNF last');

// 8. Lobby validation, slot sorting, and single-claim race start
const isValidRoomCode = new Function(extractFunction(lobby, 'isValidRoomCode') + '; return isValidRoomCode;')();
for (const code of ['0000', '0427', '9999']) assert.strictEqual(isValidRoomCode(code), true);
for (const code of ['', '123', '12345', '12a4', ' 1234']) assert.strictEqual(isValidRoomCode(code), false);

const sortRoomPlayers = new Function(extractFunction(lobby, 'sortRoomPlayers') + '; return sortRoomPlayers;')();
const roster = [
  { user_id: 'c-user', joined_at: '2026-11-29T12:00:00.000Z' },
  { user_id: 'a-user', joined_at: '2026-11-29T12:00:00.000Z' },
  { user_id: 'b-user', joined_at: '2026-11-29T11:59:59.000Z' },
];
const expectedSlots = ['b-user', 'a-user', 'c-user'];
assert.deepStrictEqual(sortRoomPlayers(roster).map(player => player.user_id), expectedSlots);
assert.deepStrictEqual(sortRoomPlayers([roster[1], roster[2], roster[0]]).map(player => player.user_id), expectedSlots);

// An incoming channel can open before its roster row reaches the lobby.
// Bind it after the fact and exercise late notifications from the old link.
{
  const {EventEmitter}=require('node:events');
  const connection=open=>Object.assign(new EventEmitter(),{open,label:'fast',close(){this.open=false;this.emit('close')}});
  const fixture=new Function(['bindPeerConnection','peerLinkFor','clearEntryTimers','schedulePeerRetry','resetStalledConnection']
    .map(name=>extractFunction(lobby,name)).join('\n')+`
    const activeRoomCode='room', currentUser={id:'a'}, peerLinks=new Map(), onlineRaceActive=true;
    const window={APEX_MULTIPLAYER_NET:{links:new Map()}}, console={info(){}};
    const events=[], gameUI={resetRemoteSnapshots(){events.push('reset')},publishOnlinePause(){events.push('pause')}};
    const setTimeout=(fn,ms)=>({fn,ms}),clearTimeout=id=>{id.cancelled=true};
    function watchIceConnectionState(){}
    function refreshConnectionDots(){}
    function debugRemote(){}
    function updateDebugIce(){return Promise.resolve()}
    function clearDisconnectTimer(){events.push('clear')}
    function clearPlayerDisconnected(){events.push('report');return Promise.resolve()}
    function scheduleRaceDisconnectDnf(){events.push('waiting')}
    return {bind:c=>bindPeerConnection('b','remote',c),entry:()=>peerLinks.get('b'),events};
  `)();
  const pending=connection(true);
  fixture.bind(pending);
  assert.deepStrictEqual(fixture.events,['clear','report','reset','pause'],'open before roster was missed');
  fixture.bind(pending);
  pending.emit('open');
  assert.strictEqual(fixture.events.length,4,'late open cannot wipe fresh snapshots');
  pending.close();
  const entry=fixture.entry();
  assert(entry.fastRetryTimer.ms<600,'established race link can retry promptly');
  const fresh=connection(false);
  fixture.bind(fresh);
  const opening=entry.openTimer;
  assert.strictEqual(opening.ms,2500);
  pending.emit('open');pending.emit('close');
  assert.strictEqual(entry.fast,fresh);
  assert(!opening.cancelled);
  fresh.open=true;fresh.emit('open');
  assert(opening.cancelled);
  assert.deepStrictEqual(fixture.events.slice(4),['waiting','clear','report','reset','pause']);
  fresh.close();
  fixture.bind(connection(false));
  entry.openTimer.fn();
  assert.strictEqual(entry.fastRetryTimer.ms,600);
  fixture.bind(connection(false));
  assert.strictEqual(entry.openTimer.ms,6000,'slow connections retain full negotiation time');
  entry.openTimer.fn();
  assert.strictEqual(entry.fastRetryTimer.ms,1200,'back off after a second failure');
}

const claimRaceStart = extractFunction(lobby, 'claimOnlineRaceStart');
const guard = new Function(claimRaceStart + `
  let onlineRaceActive = false, onlineRaceStartPending = false, onlineRaceStartAttempted = false, onlineRaceStartGeneration = 0;
  return { claim: status => claimOnlineRaceStart(status), reset() { onlineRaceStartGeneration++; onlineRaceStartPending = false; onlineRaceStartAttempted = false; } };
`)();
assert.strictEqual(guard.claim('lobby'), false);
assert.strictEqual(guard.claim('racing'), true);
assert.strictEqual(guard.claim('racing'), false, 'duplicate racing updates cannot launch a second countdown');
guard.reset();
assert.strictEqual(guard.claim('racing'), true, 'a later race can start after returning to lobby');

// 9. Ready flow contract: never broadcast ready before DB confirmation & check mid-race leave DNF
assert(lobby.indexOf('await setReady(nextReady)') < lobby.indexOf("broadcastRoomControl({ t: 'ready'"),
  'ready handler must persist to DB before broadcasting ready');
assert(net.includes("export async function fetchTurnIceServers"), 'net.js exports TURN credential fetcher');
assert(net.includes("export async function kickLobbyPlayer"), 'net.js exports lobby kick RPC');
assert(net.includes("export async function clearPlayerDisconnected"), 'net.js exports disconnect clear RPC');

const syncStart = html.indexOf('function syncRoomFinishState(');
const syncEnd = html.indexOf('function receiveOnlineSnapshot(', syncStart);
assert(syncStart >= 0 && syncEnd > syncStart, 'syncRoomFinishState exists');
const syncNames = [
  { id: 'u1', finish: null, dnf: false },
  { id: 'u2', finish: null, dnf: false },
];
const syncRemotes = [{ id: 'u2', done: false, dnf: false, model: { group: { visible: true } } }];
const checkStart = html.indexOf('function checkOnlineAllDone(');
const checkEnd = html.indexOf('function finalizeOnlineRace(', checkStart);
const deadlineStart = html.indexOf('function applyFinishDeadline(');
const deadlineEnd = html.indexOf('function setOnlineFinishDeadline(', deadlineStart);
assert(checkStart > 0 && checkEnd > checkStart && deadlineStart > 0 && deadlineEnd > deadlineStart);
const local = {};
let syncFinalized = false, spectated = false, refreshed = false;
const syncRoomFinishState = new Function(
  'onlineNames', 'onlineRemoteCars', 'pl', 'enterOnlineSpectate', 'finish', 'renderResults',
  `const onlineRaceMode=true,onlineLocalSlot=0,onlineSpectating=false;
   let onlineDeadlineProvisional=false,onlineFinishDeadlinePerf=0,onlineFinalized=false;
   function finalizeOnlineRace(){onlineFinalized=true;finish()}
   ${html.slice(deadlineStart,deadlineEnd)}
   ${html.slice(checkStart,checkEnd)}
   ${html.slice(syncStart,syncEnd)}
   syncRoomFinishState.deadline=()=>onlineFinishDeadlinePerf;
   return syncRoomFinishState;`,
)(syncNames, syncRemotes, local, () => { spectated = true; }, () => { syncFinalized = true; }, () => { refreshed = true; });
const firstFinish = [{ user_id: 'u1', finish_time_ms: 42000 }, { user_id: 'u2' }];
const beforeFinish = performance.now();
syncRoomFinishState(firstFinish, null);
assert(spectated && !syncFinalized && local.done && local.finishT===42,'restored finisher waits for racing driver');
assert(syncRoomFinishState.deadline() >= beforeFinish+30000,'missing server response still starts the grace period');
const confirmed = beforeFinish+32000;
syncRoomFinishState(firstFinish, confirmed);
assert.equal(syncRoomFinishState.deadline(),confirmed,'server may extend the provisional deadline');
syncRoomFinishState([{ user_id: 'u1', finish_time_ms: 42000, dnf: false }], null, false);
assert.strictEqual(syncNames[0].finish, 42);
assert.strictEqual(syncNames[1].dnf, true, 'player removed from room mid-race is marked DNF');
assert.strictEqual(syncRemotes[0].model.group.visible, false);
assert.strictEqual(syncFinalized, true, 'race finalizes once remaining player finished and departed player is DNF');
syncRoomFinishState([{user_id:'u1',finish_time_ms:41000},{user_id:'u2',finish_time_ms:40000}],null,true);
assert(refreshed && local.finishT===41 && syncNames[1].finish===40 && !syncNames[1].dnf,'late times correct the final results');

console.log('net tests passed');
