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

assert.strictEqual(codec.SNAPSHOT_SIZE, 9, 'codec uses nine floats');
const packet = codec.createPacket();
codec.encodeInto(packet, 27, 12.5, 3.75, -8.25, 1.2, 44, -0.3, 2, 613);
const expected = [27, 12.5, 3.75, -8.25, 1.2, 44, -0.3, 2, 613];
assertFloats(Array.from(packet), expected, 'send codec preserves seq through idx order');
const buffer = packet.buffer.slice(0);

// Receive normalization covers ArrayBuffer, Uint8Array, and DataView payloads.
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

// The actual game loop encodes all nine fields and copies the shared buffer before send.
assert(html.includes('APEX_NET_CODEC.encodeInto(netPacket,netSeq++,pl.x,carY(pl),pl.z,pl.a,pl.spd,pl.st,pl.laps,pl.idx)'));
assert(html.includes('sendSnapshot(netPacket.buffer)'));
assert(net.includes('connection.send(buffer.slice(0))'), 'send path must copy the reused game packet');
assert(net.includes("label: 'fast', reliable: false, serialization: 'raw'") === false,
  'PeerJS channel configuration is owned by lobby-ui.js');
assert(lobby.includes("{ label: 'fast', reliable: false, serialization: 'raw'"));
assert(lobby.includes("{ label: 'ctrl', reliable: true, serialization: 'json'"));
// Production snapshot receiver stores samples, rejects duplicate/out-of-order seq, and updates progress.
const receiverStart = html.indexOf('function receiveOnlineSnapshot(');
const receiverEnd = html.indexOf('function receiveOnlineFinish(', receiverStart);
assert(receiverStart >= 0 && receiverEnd > receiverStart, 'production snapshot receiver exists');
const receiverSource = html.slice(receiverStart, receiverEnd);
let now = 1000;
const snapshots = codec.createSnapshotBuffer(10);
const remote = { id: 'remote-user', snapshots, lastPacket: 0 };
const names = [{ id: 'remote-user', laps: 0, idx: 0 }];
const debug = { remotes: {} };
const receive = new Function('onlineRemoteCars', 'onlineNames', 'multiplayerDebug', 'performance', 'APEX_NET_CODEC',
  `${receiverSource}; return receiveOnlineSnapshot;`)([remote], names, debug, { now: () => now }, codec);
receive(remote.id, codec.toSnapshot(buffer));
assert.strictEqual(snapshots.count, 1);
assert.strictEqual(remote.lastPacket, 1000);
assertFloats(Array.from(snapshots.values.slice(0, 9)), expected, 'receiver ring stored snapshot');
assert.strictEqual(names[0].laps, 2);
assert.strictEqual(names[0].idx, 613);
now = 1100;
const old = codec.createPacket(); codec.encodeInto(old, 26, 1, 2, 3, 4, 5, 6, 7, 8);
receive(remote.id, old);
assert.strictEqual(snapshots.count, 1, 'old sequence is discarded');
receive(remote.id, codec.toSnapshot(buffer));
assert.strictEqual(snapshots.count, 1, 'duplicate sequence is discarded');
const invalid = codec.createPacket(); codec.encodeInto(invalid, 28, 1, 2, NaN, 4, 5, 6, 7, 8);
receive(remote.id, invalid);
assert.strictEqual(snapshots.count, 1, 'non-finite data is discarded');

// Ten-sample ring interpolation, wrapped yaw interpolation, capped extrapolation and hold.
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
assert.strictEqual(rendered[1], 105, 'render point between samples interpolates');
assert.strictEqual(rendered[0], 10, 'sequence remains the preceding snapshot during interpolation');
const yawRing = codec.createSnapshotBuffer(10);
yawRing.push(sample(0, 0, Math.PI - 0.1), 0);
yawRing.push(sample(1, 0, -Math.PI + 0.1), 100);
yawRing.sample(50, rendered);
assert(Math.abs(Math.abs(rendered[4]) - Math.PI) < 1e-5, 'yaw interpolation follows shortest angle');
assert(ring.sample(1150, rendered));
assert.strictEqual(rendered[1], 115, 'extrapolates from last two samples');
assert(ring.sample(1300, rendered));
assert.strictEqual(rendered[1], 125, 'holds after 150 ms extrapolation limit');

// Rank compares lap then track index; equal progress does not outrank.
assert.strictEqual(codec.compareProgress(2, 10, 1, 999), 1);
assert.strictEqual(codec.compareProgress(2, 11, 2, 10), 1);
assert.strictEqual(codec.compareProgress(2, 10, 2, 10), 0);
assert.strictEqual(codec.rankPosition(2, 10, [
  { latestLap: 2, latestIndex: 11 }, { latestLap: 1, latestIndex: 900 }, { latestLap: 2, latestIndex: 10 },
]), 2, 'position counts remotes ahead of the local progress');
assert.strictEqual(codec.rankPosition(2, 10, [
  { snapshots: { latestLap: 3, latestIndex: 0 } }, { snapshots: { latestLap: 2, latestIndex: 9 } },
]), 2, 'rank reads latest progress from production remote snapshot buffers');

// The production lobby validator accepts exactly four decimal digits.
const isValidRoomCode = new Function(extractFunction(lobby, 'isValidRoomCode') + '; return isValidRoomCode;')();
for (const code of ['0000', '0427', '9999']) assert.strictEqual(isValidRoomCode(code), true);
for (const code of ['', '123', '12345', '12a4', ' 1234']) assert.strictEqual(isValidRoomCode(code), false);

// Shuffled roster input yields stable lobby slot order.
const sortRoomPlayers = new Function(extractFunction(lobby, 'sortRoomPlayers') + '; return sortRoomPlayers;')();
const roster = [
  { user_id: 'c-user', joined_at: '2026-11-29T12:00:00.000Z' },
  { user_id: 'a-user', joined_at: '2026-11-29T12:00:00.000Z' },
  { user_id: 'b-user', joined_at: '2026-11-29T11:59:59.000Z' },
];
const expectedSlots = ['b-user', 'a-user', 'c-user'];
assert.deepStrictEqual(sortRoomPlayers(roster).map(player => player.user_id), expectedSlots);
assert.deepStrictEqual(sortRoomPlayers([roster[1], roster[2], roster[0]]).map(player => player.user_id), expectedSlots);

// Repeated room updates claim only one start until a return to lobby.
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

// Peer identity mapping, retry policy, timeout warning and shared clock contracts.
assert(lobby.includes('if (currentUser.id < player.user_id)'), 'smaller user ID initiates the connection');
assert(lobby.includes('metadata: { userId: currentUser.id }'));
assert(lobby.includes('connection.metadata?.userId'));
assert(lobby.includes("retryNumber * 750") && lobby.includes('>= 3'), 'peer retries are bounded to three');
assert(lobby.includes('}, 8000);'), 'unconnected peer warning starts after eight seconds');
assert(lobby.includes("Their network may block direct connections."));
assert(lobby.includes("gameUI.setConnectionWarning(warnings.join('\\n'))"), 'warning also appears during the race');
assert(net.includes("getRaceClockFromRpc('start_race')") && net.includes("getRaceClockFromRpc('get_race_clock')"));
assert(net.includes('startAtPerf: perfMidpoint + (startAtMs - serverNowMs)'));
assert(html.includes('performance.now())/1000'), 'online countdown uses the shared start target');
assert(!html.includes('onlineRaceMode?5:3.2'), 'online mode has no separate local five-second timer');

// Local inputs remain connected to the shared simulation input path in online race mode.
assert(html.includes("$('touchUI').hidden=!mobileUI"));
assert(html.includes('K.ArrowUp||T_IN.th') && html.includes('GYRO.isActive()'));
assert(html.includes('if(S===\'count\'){') && html.includes('pl.thr=playerInput().th'));

console.log('net tests passed');
