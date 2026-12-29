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
    Driver: {profile: id==='a'?{icon:19,colour:2}:{icon:13,colour:9}},
    $:()=>({children:[]}),
    roomPlayers: ['a', 'b'].map(user_id => ({user_id, peer_id:user_id, car_id: 'jesko'})),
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
  state.badges=vm.runInNewContext(source.slice(start, end)+'\nroomBadges;', state);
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
  a.roomPlayers[0].peer_id = b.roomPlayers[0].peer_id = peer_id;
  b.syncRoofs(b.roomPlayers);
  assert.equal(b.badges.size,0,'discard the badge belonging to the old peer');
  const request = b.packets.shift();
  assert.equal(request.t, 'roof_request');
  a.handleRoomBroadcast(request);
  assert.deepEqual({...a.badges.get('b')},{peer:'b',icon:13,colour:9});
  b.handleRoomBroadcast(a.packets.shift());
  assert.deepEqual({...b.badges.get('a')},{peer:peer_id,icon:19,colour:2});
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
const packet={t:'badge',userId:'a',phase:'lobby',epoch:1,badge:{peer:'reconnected',icon:3,colour:1}};
for(const bad of [{epoch:0},{phase:'racing'},{userId:'stranger'},{userId:'b'}])b.handleRoomBroadcast({...packet,...bad});
for(const bad of [{peer:'first'},{icon:20},{icon:-1},{icon:'1'},{colour:null},{colour:10}]){
  b.handleRoomBroadcast({...packet,badge:{...packet.badge,...bad}});
}
assert.deepEqual({...b.badges.get('a')},{peer:'reconnected',icon:19,colour:2});
assert.equal(b.badges.size,1);
a.roomPlayers[0].car_id='w11';
a.gameUI.getSelectedCarId=()=> 'w11';
a.Driver.profile.icon=7;
a.sendRoof();
assert.equal(a.packets.length,1,'fixed livery broadcasts a standalone badge');
b.handleRoomBroadcast(a.packets.shift());
assert.equal(b.badges.get('a').icon,7);
b.roomPlayers[0].car_id = 'f80';
b.syncRoofs(b.roomPlayers);
b.handleRoomBroadcast(missed);
assert.equal(b.remote.size, 0);
a.resetRoofs();
assert.equal(a.badges.size,0);
assert.equal(a.remote.size, 0);
assert.equal(a.paints.size+b.paints.size,0);
console.log('Jesko roof recovery, ownership, stale updates and room cleanup passed');
