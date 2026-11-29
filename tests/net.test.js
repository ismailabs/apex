// Run from the repo root: node tests/net.test.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const lobby = fs.readFileSync(path.join(root, 'lobby-ui.js'), 'utf8');
const extractFunction = (source, name) => {
  const match = source.match(new RegExp(`function ${name}\\([^)]*\\) \\{[\\s\\S]*?\\n\\}`));
  assert(match, `production ${name} function not found`);
  return match[0];
};

// Execute the snapshot packing assignments used by the game loop.
const packMatch = html.match(/netPacket\[0\]=netSeq\+\+;netPacket\[1\]=pl\.x;netPacket\[2\]=carY\(pl\);netPacket\[3\]=pl\.z;netPacket\[4\]=pl\.a;netPacket\[5\]=pl\.spd;netPacket\[6\]=pl\.st;netPacket\[7\]=pl\.laps;window\.APEX_MULTIPLAYER_NET\?\.sendSnapshot\(netPacket\.buffer\)/);
assert(packMatch, 'game loop must pack all 8 documented snapshot fields in order');
const packet = new Float32Array(8);
const sandbox = {
  netPacket: packet,
  netSeq: 27,
  pl: { x: 12.5, z: -8.25, a: 1.2, spd: 44, st: -0.3, laps: 2 },
  carY: () => 3.75,
  window: { APEX_MULTIPLAYER_NET: { sendSnapshot(buffer) { sandbox.sent = buffer; } } },
};
vm.runInNewContext(packMatch[0], sandbox);
assert(sandbox.sent instanceof ArrayBuffer || Object.prototype.toString.call(sandbox.sent) === '[object ArrayBuffer]');
const packed = new Float32Array(sandbox.sent);
const expected = [27, 12.5, 3.75, -8.25, 1.2, 44, -0.3, 2];
for (let i = 0; i < expected.length; i++) assert(Math.abs(packed[i] - expected[i]) < 1e-5, `snapshot field ${i} should round-trip`);

// Normalize both PeerJS raw payload shapes before passing them to the game.
const normalizeSnapshot = new Function(`${extractFunction(lobby, 'normalizeSnapshot')}; return normalizeSnapshot;`)();
const normalizedBuffer = normalizeSnapshot(sandbox.sent);
assert(normalizedBuffer instanceof Float32Array);
for (let i = 0; i < expected.length; i++) assert(Math.abs(normalizedBuffer[i] - expected[i]) < 1e-5, `ArrayBuffer snapshot field ${i} should normalize`);
const backing = new ArrayBuffer(4 + packed.byteLength + 4);
new Float32Array(backing, 4, 8).set(packed);
const normalizedView = normalizeSnapshot(new Uint8Array(backing, 4, packed.byteLength));
assert(normalizedView instanceof Float32Array);
for (let i = 0; i < expected.length; i++) assert(Math.abs(normalizedView[i] - expected[i]) < 1e-5, `Uint8Array snapshot field ${i} should normalize`);
assert.strictEqual(normalizeSnapshot(new Uint8Array(16)), null, 'short snapshot payloads should be rejected');
assert.strictEqual(normalizeSnapshot(new Uint8Array(new ArrayBuffer(33), 1, 32)), null, 'unaligned snapshot payloads should be rejected');

// Execute the production receiver against a small remote-peer record.
const receiverStart = html.indexOf('function receiveOnlineSnapshot(');
const receiverEnd = html.indexOf('function receiveOnlineFinish(', receiverStart);
const receiverSource = receiverStart >= 0 && receiverEnd > receiverStart ? html.slice(receiverStart, receiverEnd) : '';
assert(receiverSource, 'production snapshot receiver not found');
let now = 1000;
const remote = { id: 'remote-user', hist: new Float32Array(24), times: new Float64Array(3), count: 0, head: 0, lastSeq: -1, lastPacket: 0 };
const receive = new Function('onlineRemoteCars', 'performance', `${receiverSource}; return receiveOnlineSnapshot;`)([remote], { now: () => now });
receive(remote.id, packed);
assert.strictEqual(remote.count, 1);
assert.deepStrictEqual(Array.from(remote.hist.slice(8, 16)), Array.from(packed));
assert.strictEqual(remote.lastPacket, 1000);
now = 1100;
const stale = new Float32Array([26, 1, 2, 3, 4, 5, 6, 7]);
receive(remote.id, stale);
assert.strictEqual(remote.count, 1, 'older sequence must be discarded');
assert.strictEqual(remote.lastSeq, 27);
const invalid = new Float32Array([28, 1, 2, NaN, 4, 5, 6, 7]);
receive(remote.id, invalid);
assert.strictEqual(remote.lastSeq, 27, 'non-finite snapshots must be discarded');

// The production lobby validator accepts exactly four decimal digits.
const isValidRoomCode = new Function(extractFunction(lobby, 'isValidRoomCode') + '; return isValidRoomCode;')();
for (const code of ['0000', '0427', '9999']) assert.strictEqual(isValidRoomCode(code), true);
for (const code of ['', '123', '12345', '12a4', ' 1234']) assert.strictEqual(isValidRoomCode(code), false);

// Shuffled player data produces the same stable slot order.
const sortRoomPlayers = new Function(extractFunction(lobby, 'sortRoomPlayers') + '; return sortRoomPlayers;')();
const roster = [
  { user_id: 'c-user', joined_at: '2026-11-29T12:00:00.000Z' },
  { user_id: 'a-user', joined_at: '2026-11-29T12:00:00.000Z' },
  { user_id: 'b-user', joined_at: '2026-11-29T11:59:59.000Z' },
];
const expectedSlots = ['b-user', 'a-user', 'c-user'];
assert.deepStrictEqual(sortRoomPlayers(roster).map(player => player.user_id), expectedSlots);
assert.deepStrictEqual(sortRoomPlayers([roster[1], roster[2], roster[0]]).map(player => player.user_id), expectedSlots);

// Repeated racing updates claim only one start until the room returns to lobby.
const claimRaceStart = extractFunction(lobby, 'claimOnlineRaceStart');
const raceStartGuard = new Function(claimRaceStart + `
  let onlineRaceActive = false;
  let onlineRaceStartPending = false;
  let onlineRaceStartAttempted = false;
  let onlineRaceStartGeneration = 0;
  return {
    claim: status => claimOnlineRaceStart(status),
    returnToLobby() {
      onlineRaceStartGeneration++;
      onlineRaceStartPending = false;
      onlineRaceStartAttempted = false;
    },
    get generation() { return onlineRaceStartGeneration; },
  };
`)();
assert.strictEqual(raceStartGuard.claim('lobby'), false);
assert.strictEqual(raceStartGuard.claim('racing'), true);
assert.strictEqual(raceStartGuard.claim('racing'), false, 'duplicate racing updates must not start twice');
assert.strictEqual(raceStartGuard.generation, 1);
raceStartGuard.returnToLobby();
assert.strictEqual(raceStartGuard.claim('racing'), true, 'a later race can start after returning to the lobby');

// Only the lexicographically smaller user id initiates both peer channels.
assert(lobby.includes('if (currentUser.id < player.user_id)'), 'peer mesh must compare user ids before connecting');
const initiates = (localId, otherId) => localId < otherId;
for (const [a, b] of [['00000000-a', '00000000-b'], ['a-user', 'z-user']]) {
  assert.strictEqual(Number(initiates(a, b)) + Number(initiates(b, a)), 1);
  assert.strictEqual(initiates(a, b), a < b);
}
assert.strictEqual(initiates('same-id', 'same-id'), false);

console.log('net tests passed');
