'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

// Exercise the lobby's real compatibility and resume checks with no server.
const source = fs.readFileSync(require.resolve('../lobby-ui.js'), 'utf8');
const section = (start, end) => {
  const a = source.indexOf(start);
  const b = source.indexOf(end, a + start.length);
  assert(a >= 0 && b > a, start);
  return source.slice(a, b);
};
let stored;
const api = vm.runInNewContext([
  section('const RACE_PROGRESS_KEY', 'function saveActiveRoomStorage'),
  section('function saveRaceProgressStorage', 'function readRaceProgressStorage'),
  section('function readRaceProgressStorage', '\n}') + '\n}',
  '({SIM_VERSION, incompatible, saveRaceProgressStorage, readRaceProgressStorage})'
].join('\n'), {
  currentUser: {id: 'local'},
  gameUI: {getLocalProgress: () => ({raceEpoch: 8, idx: 12})},
  sessionStorage: {
    setItem(key, data) { stored = data; },
    getItem() { return stored; }
  }
});
const peer = {user_id: 'remote', peer_id: api.SIM_VERSION + '-test'};
assert.equal(api.incompatible([peer]), false);
assert.equal(api.incompatible([peer, {user_id: 'old', peer_id: 'legacy'}]), true);
api.saveRaceProgressStorage('1234');
assert.equal(api.readRaceProgressStorage('1234', 8).idx, 12);
assert.equal(api.readRaceProgressStorage('1234', 9), null);
assert.equal(api.readRaceProgressStorage('4321', 8), null);
stored = JSON.stringify({code: '1234', raceEpoch: 8, idx: 12});
assert.equal(api.readRaceProgressStorage('1234', 8), null);
const accept = vm.runInNewContext(
  section('let latestRoomEpoch', '\n}') + '\n}\nacceptRoomEpoch'
);
assert(accept({status: 'racing', race_epoch: 1}));
assert(accept({status: 'lobby', race_epoch: 1}));
assert(!accept({status: 'racing', race_epoch: 1}), 'ignore a late race update');
assert(accept({status: 'racing', race_epoch: 2}), 'accept rematch');
assert(!accept({status: 'lobby', race_epoch: 1}), 'ignore an old lobby update');
console.log('Peer compatibility and progress invalidation passed');
