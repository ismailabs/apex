'use strict';
// Run the lobby's own broadcast handlers with two independent, lossy inboxes.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../lobby-ui.js'), 'utf8');
const start = source.indexOf('let roofRoster =');
const end = source.indexOf('function sortRoomPlayers', start);
assert(start >= 0 && end > start);

function client(id, open) {
  const packets = [], remote = new Map();
  const state = {
    activeRoomCode: '1234', latestRoomEpoch: 1, currentRoomStatus: 'lobby',
    currentUser: {id}, realtimeSubscribed: true, packets, remote,
    ApexDriver: require('../driver'), paints:new Map(),
    roomPlayers: ['a', 'b'].map(user_id => ({user_id, car_id: 'jesko'})),
    gameUI: {
      getPaint:()=>id==='a'?6:4,
      setRemotePaint(key,value){if(value==null)state.paints.delete(key);else state.paints.set(key,value)},
      getOpenRoof: () => open,
      getSelectedCarId: () => 'jesko',
      setRemoteRoof(key, value) {
        if (value === null) remote.delete(key);
        else remote.set(key, value);
      },
    },
    window: {addEventListener(name, fn) { state[name] = fn; }},
    broadcastRoomControl(data) { packets.push({...data, userId: id}); },
  };
  vm.runInNewContext(source.slice(start, end), state);
  return state;
}

const a = client('a', true), b = client('b', false);
a['apex-roof']();
const paint = a.packets.shift();
assert.equal(paint.t,'paint');
const missed = a.packets.shift();
assert.equal(missed.open, true);
assert(!b.remote.has('a'));
// A roster refresh asks for the missed state, including after a changed peer ID.
for (const peer_id of ['first', 'reconnected']) {
  b.roomPlayers[0].peer_id = peer_id;
  b.syncRoofs(b.roomPlayers);
  const request = b.packets.shift();
  assert.equal(request.t, 'roof_request');
  a.handleRoomBroadcast(request);
  b.handleRoomBroadcast(a.packets.shift());
  assert.equal(b.paints.get('a'),6);
  b.handleRoomBroadcast(a.packets.shift());
  assert.equal(b.remote.get('a'), true);
  a.handleRoomBroadcast(b.packets.shift());
  assert.equal(a.paints.get('b'),4);
  a.handleRoomBroadcast(b.packets.shift());
  assert.equal(a.remote.get('b'), false);
  b.syncRoofs(b.roomPlayers);
  assert.equal(b.packets.length, 0);
}
for (const bad of [{epoch: 0}, {userId: 'stranger'}, {userId: 'b'},
  {phase: 'racing'}, {car: 'rb17'}, {open: 'false'}]) {
  b.handleRoomBroadcast({...missed, open: false, ...bad});
}
assert.deepEqual([...b.remote], [['a', true]]);
for(const bad of [{epoch:0},{phase:'racing'},{userId:'stranger'},{userId:'b'},{paint:10},{paint:'2'},{car:'f80'}]){
  b.handleRoomBroadcast({...paint,paint:3,...bad});
}
assert.deepEqual([...b.paints],[['a',6]]);
b.roomPlayers[0].car_id = 'f80';
b.syncRoofs(b.roomPlayers);
b.handleRoomBroadcast(missed);
assert.equal(b.remote.size, 0);
a.resetRoofs();
assert.equal(a.remote.size, 0);
assert.equal(a.paints.size+b.paints.size,0);
console.log('Jesko roof recovery, ownership, stale updates and room cleanup passed');
