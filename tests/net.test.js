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

// 2. Single PeerJS fast channel only (no ctrl DataConnection)
assert(!lobby.includes("label: 'ctrl'"), 'PeerJS uses only one fast DataConnection per peer');
assert(lobby.includes("label: 'fast', reliable: false, serialization: 'raw'"), 'PeerJS fast channel is unreliable raw');
assert(net.includes('connection.send(buffer.slice(0))'), 'send path copies reused snapshot buffer');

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
assertFloats(Array.from(snapshots.values.slice(0, 9)), expected, 'receiver ring stored snapshot');
assert.strictEqual(names[0].laps, 2);
assert.strictEqual(names[0].idx, 613);

now = 1100;
const old = codec.createPacket(); codec.encodeInto(old, 26, 1, 2, 3, 4, 5, 6, 7, 8);
receiveOnlineSnapshot(remote.id, old);
assert.strictEqual(snapshots.count, 1, 'old sequence is discarded');
receiveOnlineSnapshot(remote.id, codec.toSnapshot(buffer));
assert.strictEqual(snapshots.count, 1, 'duplicate sequence is discarded');
const invalid = codec.createPacket(); codec.encodeInto(invalid, 28, 1, 2, NaN, 4, 5, 6, 7, 8);
receiveOnlineSnapshot(remote.id, invalid);
assert.strictEqual(snapshots.count, 1, 'non-finite data is discarded');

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
let syncFinalized = false;
const syncRoomFinishState = new Function(
  'onlineRaceMode', 'onlineNames', 'onlineRemoteCars', 'onlineFinishDeadlinePerf', 'checkOnlineAllDone', 'finalizeOnlineRace', 'renderResults', 'S',
  `${html.slice(syncStart, syncEnd)}; return syncRoomFinishState;`,
)(true, syncNames, syncRemotes, 0, () => {
  if (syncNames.every(n => n.finish != null || n.dnf)) syncFinalized = true;
}, () => { syncFinalized = true; }, () => {}, 'race');
syncRoomFinishState([{ user_id: 'u1', finish_time_ms: 42000, dnf: false }], null, false);
assert.strictEqual(syncNames[0].finish, 42);
assert.strictEqual(syncNames[1].dnf, true, 'player removed from room mid-race is marked DNF');
assert.strictEqual(syncRemotes[0].model.group.visible, false);
assert.strictEqual(syncFinalized, true, 'race finalizes once remaining player finished and departed player is DNF');

console.log('net tests passed');
