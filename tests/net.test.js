// Run from the repo root: node tests/net.test.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const lobby = fs.readFileSync(path.join(root, 'lobby-ui.js'), 'utf8');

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

// The lobby enables joining only for exactly four decimal digits.
assert(lobby.includes(String.raw`!/^\d{4}$/.test`), 'lobby must use a four-digit room-code check');
const isFourDigitCode = value => /^\d{4}$/.test(value);
for (const code of ['0000', '0427', '9999']) assert.strictEqual(isFourDigitCode(code), true);
for (const code of ['', '123', '12345', '12a4', ' 1234']) assert.strictEqual(isFourDigitCode(code), false);

// Only the lexicographically smaller user id initiates both peer channels.
assert(lobby.includes('if (currentUser.id < player.user_id)'), 'peer mesh must compare user ids before connecting');
const initiates = (localId, otherId) => localId < otherId;
for (const [a, b] of [['00000000-a', '00000000-b'], ['a-user', 'z-user']]) {
  assert.strictEqual(Number(initiates(a, b)) + Number(initiates(b, a)), 1);
  assert.strictEqual(initiates(a, b), a < b);
}
assert.strictEqual(initiates('same-id', 'same-id'), false);

console.log('net tests passed');
