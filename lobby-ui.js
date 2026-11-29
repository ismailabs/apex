import {
  createRoom,
  fetchRoomState,
  getUser,
  joinRoom,
  leaveRoom,
  onAuth,
  setMap,
  signInGoogle,
  startRace,
  subscribeRoom,
  updateMe,
} from './net.js';

const $ = id => document.getElementById(id);
const onlineButton = $('onlineBtn');
const onlineScreen = $('online');
const signInPanel = $('onlineSignIn');
const lobbyHome = $('lobbyHome');
const roomLobby = $('roomLobby');
const carList = $('carList');
const mapList = $('mapList');
const gameUI = window.APEX_MULTIPLAYER;
const carHome = { parent: carList.parentNode, next: carList.nextSibling };
const mapHome = { parent: mapList.parentNode, next: mapList.nextSibling };

let currentUser = null;
let activeRoomCode = '';
let unsubscribeRoom = null;
let isLeader = false;
let firstRoomUpdate = true;
let lastMapSent = '';
let operationPending = false;
let peer = null;
let localPeerId = '';
let roomPlayers = [];
let onlineRaceActive = false;
const peerLinks = new Map();
const pendingConnections = new Map();

function playerName(user) {
  return user.user_metadata?.full_name || user.user_metadata?.name || user.email || 'Racer';
}

function setRoomMessage(message = '') {
  $('roomMessage').textContent = message;
}

function setLobbyMessage(message = '') {
  $('lobbyMessage').textContent = message;
}

function friendlyError(error) {
  const message = String(error?.message || error || 'Something went wrong.');
  const normalized = message.toLowerCase();
  if (normalized.includes('room not found')) return 'We couldn’t find that room. Check the four-digit code and try again.';
  if (normalized.includes('room full')) return 'That room is full. It already has 8 players.';
  if (normalized.includes('race already started')) return 'That race has already started.';
  if (normalized.includes('not authenticated')) return 'Your sign-in expired. Please sign in again.';
  return message;
}

function refreshConnectionDots() {
  for (const row of $('roomPlayers').children) {
    const userId = row.dataset.userId;
    const dot = row.querySelector('.conn-dot');
    if (!userId || !dot) continue;
    const entry = peerLinks.get(userId);
    const connected = userId === currentUser?.id
      ? Boolean(peer?.open && !peer.destroyed)
      : Boolean(entry?.fast?.open && entry?.ctrl?.open);
    dot.classList.toggle('connected', connected);
    dot.title = connected ? 'Connected' : 'Disconnected';
    dot.setAttribute('aria-label', dot.title);
  }
}

function closePeerLink(userId) {
  const entry = peerLinks.get(userId);
  if (!entry) return;
  peerLinks.delete(userId);
  window.APEX_MULTIPLAYER_NET?.links.delete(userId);
  entry.fast?.close();
  entry.ctrl?.close();
  refreshConnectionDots();
}

function closePeerConnections() {
  for (const userId of peerLinks.keys()) closePeerLink(userId);
  for (const connections of pendingConnections.values()) {
    for (const connection of connections) connection.close();
  }
  pendingConnections.clear();
  refreshConnectionDots();
}

function peerLinkFor(userId, peerId) {
  let entry = peerLinks.get(userId);
  if (entry && entry.peerId !== peerId) {
    closePeerLink(userId);
    entry = null;
  }
  if (!entry) {
    entry = { peerId, fast: null, ctrl: null };
    peerLinks.set(userId, entry);
  }
  return entry;
}

function bindPeerConnection(userId, peerId, connection) {
  if (!activeRoomCode || !userId || userId === currentUser?.id) {
    connection.close();
    return;
  }
  const field = connection.label === 'fast' ? 'fast' : connection.label === 'ctrl' ? 'ctrl' : null;
  if (!field) {
    connection.close();
    return;
  }
  const entry = peerLinkFor(userId, peerId);
  if (entry[field] && entry[field] !== connection) {
    connection.close();
    return;
  }
  entry[field] = connection;
  window.APEX_MULTIPLAYER_NET?.links.set(userId, entry);
  connection.on('data', data => {
    if (field === 'fast') {
      if (!(data instanceof ArrayBuffer) && !ArrayBuffer.isView(data)) return;
      const packet = ArrayBuffer.isView(data) ? data : new Float32Array(data);
      gameUI.receiveSnapshot(userId, packet);
    } else if (data?.t === 'finish' && Number.isFinite(data.time)) {
      gameUI.receiveFinish(userId, data.time);
    }
  });
  connection.on('open', refreshConnectionDots);
  connection.on('close', () => {
    if (peerLinks.get(userId) === entry && entry[field] === connection) entry[field] = null;
    refreshConnectionDots();
  });
  connection.on('error', error => {
    if (peerLinks.get(userId) === entry && entry[field] === connection) entry[field] = null;
    connection.close();
    refreshConnectionDots();
    if (activeRoomCode) setRoomMessage(`Peer connection issue: ${friendlyError(error)}`);
  });
  refreshConnectionDots();
}

function handleIncomingConnection(connection) {
  if (!activeRoomCode) {
    connection.close();
    return;
  }
  const player = roomPlayers.find(item => item.peer_id === connection.peer && item.user_id !== currentUser?.id);
  if (player) {
    bindPeerConnection(player.user_id, connection.peer, connection);
    return;
  }
  let waiting = pendingConnections.get(connection.peer);
  if (!waiting) pendingConnections.set(connection.peer, waiting = []);
  if (waiting.length >= 2) connection.close();
  else waiting.push(connection);
}

function connectPeerChannel(player, label) {
  const entry = peerLinkFor(player.user_id, player.peer_id);
  if (entry[label]) return;
  const options = label === 'fast'
    ? { label: 'fast', reliable: false, serialization: 'raw' }
    : { label: 'ctrl', reliable: true, serialization: 'json' };
  try {
    bindPeerConnection(player.user_id, player.peer_id, peer.connect(player.peer_id, options));
  } catch (error) {
    setRoomMessage(`Could not connect to ${player.display_name || 'a player'}: ${friendlyError(error)}`);
  }
}

function reconcilePeerMesh(players) {
  roomPlayers = players;
  const participants = players.filter(player => player.user_id !== currentUser?.id && player.peer_id);
  const byPeerId = new Map(participants.map(player => [player.peer_id, player]));

  for (const userId of peerLinks.keys()) {
    const player = players.find(item => item.user_id === userId);
    if (!player?.peer_id || player.peer_id !== peerLinks.get(userId).peerId) closePeerLink(userId);
  }

  for (const [peerId, connections] of pendingConnections) {
    const player = byPeerId.get(peerId);
    if (!player) continue;
    pendingConnections.delete(peerId);
    for (const connection of connections) bindPeerConnection(player.user_id, peerId, connection);
  }

  if (peer?.open && currentUser?.id) {
    for (const player of participants) {
      if (currentUser.id < player.user_id) {
        connectPeerChannel(player, 'fast');
        connectPeerChannel(player, 'ctrl');
      }
    }
  }
  refreshConnectionDots();
}

function ensurePeer() {
  if (peer || !currentUser) return;
  if (typeof window.Peer !== 'function') {
    setLobbyMessage('PeerJS could not load. Check your connection and reload.');
    return;
  }
  try {
    const instance = new window.Peer();
    peer = instance;
    instance.on('open', async peerId => {
      if (peer !== instance) return;
      localPeerId = peerId;
      try {
        await updateMe(null, peerId);
      } catch (error) {
        if (activeRoomCode) setRoomMessage(friendlyError(error));
      }
      reconcilePeerMesh(roomPlayers);
    });
    instance.on('connection', handleIncomingConnection);
    instance.on('disconnected', () => {
      if (activeRoomCode) setRoomMessage('PeerJS signaling disconnected. Existing peer connections may remain open.');
      refreshConnectionDots();
    });
    instance.on('error', error => {
      if (activeRoomCode) setRoomMessage(`PeerJS connection issue: ${friendlyError(error)}`);
      else setLobbyMessage(`PeerJS connection issue: ${friendlyError(error)}`);
      refreshConnectionDots();
    });
    instance.on('close', () => {
      if (peer !== instance) return;
      peer = null;
      localPeerId = '';
      closePeerConnections();
    });
  } catch (error) {
    setLobbyMessage(`PeerJS could not start: ${friendlyError(error)}`);
  }
}

async function publishPeerId() {
  if (peer?.open && localPeerId) await updateMe(null, localPeerId);
}

function destroyPeer() {
  const oldPeer = peer;
  peer = null;
  localPeerId = '';
  closePeerConnections();
  if (oldPeer && !oldPeer.destroyed) oldPeer.destroy();
}

function showSignIn() {
  $('start').hidden = true;
  onlineScreen.hidden = false;
  signInPanel.hidden = false;
  lobbyHome.hidden = true;
  roomLobby.hidden = true;
}

function showLobbyHome(user, message = '') {
  $('start').hidden = true;
  onlineScreen.hidden = false;
  signInPanel.hidden = true;
  lobbyHome.hidden = false;
  roomLobby.hidden = true;
  $('lobbyWelcome').textContent = `Signed in as ${playerName(user)}.`;
  setLobbyMessage(message);
}

function showRoomLobby() {
  $('start').hidden = true;
  onlineScreen.hidden = false;
  signInPanel.hidden = true;
  lobbyHome.hidden = true;
  roomLobby.hidden = false;
  $('lobbyCarHost').append(carList);
  $('lobbyMapHost').append(mapList);
}

function returnToMenu() {
  onlineScreen.hidden = true;
  $('start').hidden = false;
}

function restorePickers() {
  carHome.parent.insertBefore(carList, carHome.next);
  mapHome.parent.insertBefore(mapList, mapHome.next);
}

function closeRoomView() {
  if (unsubscribeRoom) unsubscribeRoom();
  unsubscribeRoom = null;
  activeRoomCode = '';
  if (onlineRaceActive) { gameUI.endOnlineRace(); onlineRaceActive = false; }
  firstRoomUpdate = true;
  lastMapSent = '';
  roomPlayers = [];
  closePeerConnections();
  restorePickers();
}

function renderPlayers(room, players) {
  const list = $('roomPlayers');
  list.replaceChildren();
  for (let slot = 0; slot < 8; slot++) {
    const player = players[slot];
    const row = document.createElement('li');
    if (!player) {
      row.className = 'empty';
      row.textContent = 'Open slot';
    } else {
      row.dataset.userId = player.user_id;
      const dot = document.createElement('i');
      dot.className = 'conn-dot';
      dot.setAttribute('aria-label', 'Disconnected');
      const name = document.createElement('span');
      name.textContent = `${player.display_name || 'Racer'}${player.user_id === currentUser?.id ? ' (You)' : ''}`;
      const car = document.createElement('span');
      car.textContent = gameUI.getCarName(player.car_id);
      row.append(dot, name, car);
      if (player.user_id === room.leader_id) {
        const crown = document.createElement('span');
        crown.textContent = '♛';
        crown.title = 'Room leader';
        crown.setAttribute('aria-label', 'Room leader');
        row.append(crown);
      }
    }
    list.append(row);
  }
  refreshConnectionDots();
}

function renderRoomState(code, state, error) {
  if (code !== activeRoomCode) return;
  if (error) {
    setRoomMessage(`Could not refresh the lobby: ${friendlyError(error)}`);
    return;
  }
  if (!state?.room) {
    closeRoomView();
    showLobbyHome(currentUser, 'This room has closed. You can create or join another room.');
    return;
  }

  const { room, players } = state;
  isLeader = room.leader_id === currentUser?.id;
  reconcilePeerMesh(players);
  $('roomCode').textContent = String(room.code).trim();
  $('roomMapName').textContent = gameUI.getMapName(room.map_id);
  $('roomMapLine').hidden = false;
  $('lobbyMapPicker').hidden = !isLeader || room.status !== 'lobby';
  $('startRaceBtn').hidden = !isLeader || room.status !== 'lobby';
  renderPlayers(room, players);

  if (firstRoomUpdate) {
    const me = players.find(player => player.user_id === currentUser?.id);
    if (me && me.car_id !== gameUI.getSelectedCarId()) gameUI.selectCarId(me.car_id);
    firstRoomUpdate = false;
  }
  if (isLeader && room.status === 'lobby' && room.map_id !== gameUI.getSelectedMapId()) {
    gameUI.selectMapId(room.map_id);
  }
  if (room.status === 'racing') {
    if (!onlineRaceActive) {
      onlineRaceActive = gameUI.startOnlineRace(room.map_id, room.race_seed, players, currentUser.id, room.leader_id);
    } else gameUI.setOnlineLeader(isLeader);
  } else {
    if (onlineRaceActive) { gameUI.endOnlineRace(); onlineRaceActive = false; }
    showRoomLobby();
  }
  lastMapSent = room.map_id;
  setRoomMessage(room.status === 'racing' ? 'The race has started.' : '');
}

async function openRoom(code) {
  const roomCode = String(code).trim();
  activeRoomCode = roomCode;
  firstRoomUpdate = true;
  lastMapSent = '';
  roomPlayers = [];
  $('roomCode').textContent = roomCode;
  setRoomMessage('Connecting to the lobby…');
  showRoomLobby();
  unsubscribeRoom = subscribeRoom(roomCode, (state, error) => renderRoomState(roomCode, state, error));
  try {
    renderRoomState(roomCode, await fetchRoomState(roomCode));
  } catch (error) {
    setRoomMessage(friendlyError(error));
  }
}

async function runRoomAction(action) {
  if (operationPending) return;
  operationPending = true;
  $('createRoomBtn').disabled = true;
  $('joinRoomBtn').disabled = true;
  try {
    await action();
  } catch (error) {
    setLobbyMessage(friendlyError(error));
  } finally {
    operationPending = false;
    $('createRoomBtn').disabled = false;
    $('joinRoomBtn').disabled = !/^\d{4}$/.test($('roomCodeInput').value);
  }
}

onAuth(user => {
  currentUser = user;
  if (!user) {
    destroyPeer();
    try { sessionStorage.removeItem('apexOnlineSignIn'); } catch (_) {}
    if (activeRoomCode) {
      closeRoomView();
      showSignIn();
    }
    return;
  }
  ensurePeer();
  let continueToLobby = false;
  try {
    continueToLobby = sessionStorage.getItem('apexOnlineSignIn') === '1';
    if (continueToLobby) sessionStorage.removeItem('apexOnlineSignIn');
  } catch (_) {}
  if (continueToLobby) showLobbyHome(user);
});

onlineButton.addEventListener('click', async () => {
  $('onlineError').textContent = '';
  try {
    currentUser = await getUser();
    if (currentUser) { ensurePeer(); showLobbyHome(currentUser); }
    else showSignIn();
  } catch (error) {
    $('onlineError').textContent = friendlyError(error);
    showSignIn();
  }
});

$('googleSignIn').addEventListener('click', async () => {
  $('googleSignIn').disabled = true;
  $('onlineError').textContent = '';
  try {
    try { sessionStorage.setItem('apexOnlineSignIn', '1'); } catch (_) {}
    await signInGoogle();
  } catch (error) {
    $('onlineError').textContent = friendlyError(error);
    $('googleSignIn').disabled = false;
  }
});

$('createRoomBtn').addEventListener('click', () => runRoomAction(async () => {
  currentUser = await getUser();
  if (!currentUser) { showSignIn(); return; }
  ensurePeer();
  setLobbyMessage('Creating room…');
  const code = await createRoom(playerName(currentUser), gameUI.getSelectedCarId(), gameUI.getSelectedMapId());
  await publishPeerId();
  await openRoom(code);
}));

$('roomCodeInput').addEventListener('input', event => {
  event.target.value = event.target.value.replace(/\D/g, '').slice(0, 4);
  $('joinRoomBtn').disabled = !/^\d{4}$/.test(event.target.value) || operationPending;
});

$('joinRoomBtn').addEventListener('click', () => runRoomAction(async () => {
  const code = $('roomCodeInput').value;
  if (!/^\d{4}$/.test(code)) return;
  currentUser = await getUser();
  if (!currentUser) { showSignIn(); return; }
  ensurePeer();
  setLobbyMessage('Joining room…');
  await joinRoom(code, playerName(currentUser), gameUI.getSelectedCarId());
  await publishPeerId();
  await openRoom(code);
}));

carList.addEventListener('click', async event => {
  if (!activeRoomCode || !event.target.closest('button')) return;
  try {
    await updateMe(gameUI.getSelectedCarId());
  } catch (error) {
    setRoomMessage(friendlyError(error));
  }
});

mapList.addEventListener('click', async event => {
  if (!activeRoomCode || !isLeader || !event.target.closest('button')) return;
  const mapId = gameUI.getSelectedMapId();
  if (mapId === lastMapSent) return;
  lastMapSent = mapId;
  try {
    await setMap(mapId);
  } catch (error) {
    lastMapSent = '';
    setRoomMessage(friendlyError(error));
  }
});

$('startRaceBtn').addEventListener('click', async () => {
  if (!activeRoomCode || !isLeader) return;
  $('startRaceBtn').disabled = true;
  setRoomMessage('Starting race…');
  try {
    await startRace();
  } catch (error) {
    setRoomMessage(friendlyError(error));
  } finally {
    $('startRaceBtn').disabled = false;
  }
});

$('leaveRoomBtn').addEventListener('click', async () => {
  $('leaveRoomBtn').disabled = true;
  setRoomMessage('Leaving lobby…');
  try {
    await leaveRoom();
    closeRoomView();
    showLobbyHome(currentUser);
  } catch (error) {
    setRoomMessage(friendlyError(error));
  } finally {
    $('leaveRoomBtn').disabled = false;
  }
});

$('onlineBack').addEventListener('click', returnToMenu);
$('lobbyBack').addEventListener('click', returnToMenu);
