import {
  createRoom,
  fetchRoomState,
  getRaceClock,
  getUser,
  joinRoom,
  leaveRoom,
  onAuth,
  setMap,
  setRealtimeAuth,
  signInGoogle,
  signOut,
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
let lobbyPollTimer = null;
let lobbyPollInFlight = false;
let isLeader = false;
let firstRoomUpdate = true;
let lastMapSent = '';
let operationPending = false;
let peer = null;
let localPeerId = '';
let peerIdPublished = false;
let roomMessageBase = '';
let roomPlayers = [];
let onlineRaceActive = false;
let onlineRaceStartPending = false;
let onlineRaceStartAttempted = false;
let onlineRaceStartGeneration = 0;
let startRacePending = false;
let signOutPending = false;
let externalSignOutPending = false;
const peerLinks = new Map();
const pendingConnections = new Map();
const watchedPeerConnections = new WeakSet();
const peerWatch = new Map();

function playerName(user) {
  return user.user_metadata?.full_name || user.user_metadata?.name || user.email || 'Racer';
}

function updateSignedInBars(user) {
  const label = `Signed in as ${playerName(user)}`;
  $('lobbyHomeSignedIn').textContent = label;
  $('roomLobbySignedIn').textContent = label;
}

function isValidRoomCode(value) {
  return /^\d{4}$/.test(value);
}

const normalizeSnapshot = data => window.APEX_NET_CODEC.toSnapshot(data);

function debugRemote(userId) {
  const debug = window.APEX_MULTIPLAYER_DEBUG;
  if (!debug) return null;
  return debug.remotes[userId] || (debug.remotes[userId] = {
    sent: 0, received: 0, rejected: 0, lastSnapshotAt: 0,
    txPerSecond: 0, rxPerSecond: 0, rejectPerSecond: 0,
    connOpen: false, connectionState: 'waiting', ice: '—', candidate: '—', warning: '', path: 'p2p',
  });
}

function packetShape(data) {
  const constructor = data?.constructor?.name || '(none)';
  const byteLength = data instanceof ArrayBuffer || ArrayBuffer.isView(data)
    ? data.byteLength
    : data?.buffer instanceof ArrayBuffer ? data.buffer.byteLength : '(none)';
  return { type: typeof data, constructor, byteLength };
}

async function updateDebugIce(userId, connection) {
  const debug = debugRemote(userId);
  if (!debug || !connection?.peerConnection) return;
  const pc = connection.peerConnection;
  debug.ice = pc.iceConnectionState || '—';
  debug.rtc = pc.connectionState || '—';
  try {
    const stats = await pc.getStats();
    let selected = null;
    for (const report of stats.values()) {
      if (report.type === 'transport' && report.selectedCandidatePairId) {
        selected = stats.get(report.selectedCandidatePairId);
        break;
      }
      if (report.type === 'candidate-pair' && (report.selected || (report.nominated && report.state === 'succeeded'))) selected = report;
    }
    if (!selected) { debug.candidate = '—'; return; }
    const local = stats.get(selected.localCandidateId);
    const remote = stats.get(selected.remoteCandidateId);
    debug.candidate = [local?.candidateType, remote?.candidateType].filter(Boolean).join('/') || '—';
  } catch (_) {
    debug.candidate = 'stats unavailable';
  }
}

if (window.APEX_MULTIPLAYER_DEBUG) {
  let previousAt = performance.now();
  setInterval(() => {
    const debug = window.APEX_MULTIPLAYER_DEBUG;
    const now = performance.now();
    const elapsed = now - previousAt;
    if (elapsed > 0) for (const [userId, remote] of Object.entries(debug.remotes)) {
      remote.txPerSecond = Math.round((remote.sent - (remote.previousSent || 0)) * 1000 / elapsed);
      remote.rxPerSecond = Math.round((remote.received - (remote.previousReceived || 0)) * 1000 / elapsed);
      remote.rejectPerSecond = Math.round((remote.rejected - (remote.previousRejected || 0)) * 1000 / elapsed);
      remote.previousSent = remote.sent;
      remote.previousReceived = remote.received;
      remote.previousRejected = remote.rejected;
      const connection = peerLinks.get(userId)?.fast;
      remote.connOpen = Boolean(connection?.open);
      if (connection?.peerConnection) void updateDebugIce(userId, connection);
    }
    previousAt = now;
  }, 1000);
}

function setRoomMessage(message = '') {
  roomMessageBase = message;
  renderRoomMessage();
}

function renderRoomMessage() {
  const warnings = [];
  for (const player of roomPlayers) {
    if (player.user_id === currentUser?.id) continue;
    const warning = peerWatch.get(player.user_id)?.warning;
    if (warning) warnings.push(warning);
  }
  $('roomMessage').textContent = [roomMessageBase, ...warnings].filter(Boolean).join('\n');
  gameUI.setConnectionWarning(warnings.join('\n'));
}

function peerLinkOpen(userId) {
  const entry = peerLinks.get(userId);
  return Boolean(entry?.fast?.open && entry?.ctrl?.open);
}

function watchPeer(player) {
  if (!player || player.user_id === currentUser?.id || !activeRoomCode) return;
  let state = peerWatch.get(player.user_id);
  if (!state) peerWatch.set(player.user_id, state = { timer: null, warning: '', failed: false });
  if (peerLinkOpen(player.user_id)) {
    if (state.timer !== null) clearTimeout(state.timer);
    state.timer = null;
    state.warning = '';
    state.failed = false;
    const debug = debugRemote(player.user_id);
    if (debug) { debug.connectionState = 'open'; debug.warning = ''; }
    renderRoomMessage();
    return;
  }
  if (state.timer !== null) return;
  const roomCode = activeRoomCode;
  state.timer = setTimeout(() => {
    state.timer = null;
    if (roomCode !== activeRoomCode || !roomPlayers.some(item => item.user_id === player.user_id) || peerLinkOpen(player.user_id)) return;
    state.failed = true;
    state.warning = `Can't connect to ${player.display_name || 'Racer'}. Their network may block direct connections.`;
    const debug = debugRemote(player.user_id);
    if (debug) { debug.connectionState = 'timed out'; debug.warning = state.warning; }
    renderRoomMessage();
  }, 8000);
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
    if (userId !== currentUser?.id && window.APEX_MULTIPLAYER_DEBUG) {
      const remote = debugRemote(userId);
      remote.connOpen = Boolean(entry?.fast?.open);
      const pc = entry?.fast?.peerConnection;
      if (pc) { remote.ice = pc.iceConnectionState || '—'; remote.rtc = pc.connectionState || '—'; }
      const watched = peerWatch.get(userId);
      remote.connectionState = entry?.fast?.open && entry?.ctrl?.open ? 'open' : watched?.failed ? 'timed out' : entry?.fast || entry?.ctrl ? 'connecting' : playerPeerIdMissing(userId) ? 'waiting for peer ID' : 'waiting';
      remote.warning = watched?.warning || '';
      remote.path = 'p2p';
    }
    if (userId !== currentUser?.id) {
      const player = roomPlayers.find(item => item.user_id === userId);
      if (player) watchPeer(player);
    }
  }
  const debug = window.APEX_MULTIPLAYER_DEBUG;
  if (debug) {
    debug.peerOpen = Boolean(peer?.open && !peer.destroyed);
    debug.peerId = localPeerId || '—';
    let total = 0;
    let open = 0;
  for (const player of roomPlayers) {
      if (player.user_id === currentUser?.id) continue;
      total++;
      const entry = peerLinks.get(player.user_id);
      if (entry?.fast?.open && entry?.ctrl?.open) open++;
    }
    debug.peersOpen = open;
    debug.peersTotal = total;
  }
}

function watchIceConnectionState(connection) {
  const peerConnection = connection.peerConnection;
  if (!peerConnection || watchedPeerConnections.has(peerConnection)) return;
  watchedPeerConnections.add(peerConnection);
  const reportState = () => {
    console.info('[peer] iceConnectionState', connection.peer, peerConnection.iceConnectionState);
    for (const [userId, entry] of peerLinks) if (entry.fast === connection) {
      const debug = debugRemote(userId);
      if (debug) debug.ice = peerConnection.iceConnectionState || '—';
      if (peerConnection.iceConnectionState === 'connected' || peerConnection.iceConnectionState === 'completed') void updateDebugIce(userId, connection);
      break;
    }
  };
  peerConnection.addEventListener('iceconnectionstatechange', reportState);
  reportState();
}

function playerPeerIdMissing(userId) {
  return !roomPlayers.some(player => player.user_id === userId && player.peer_id);
}

function closePeerLink(userId) {
  const entry = peerLinks.get(userId);
  if (!entry) return;
  peerLinks.delete(userId);
  window.APEX_MULTIPLAYER_NET?.links.delete(userId);
  if (entry.fastRetryTimer !== null) clearTimeout(entry.fastRetryTimer);
  if (entry.ctrlRetryTimer !== null) clearTimeout(entry.ctrlRetryTimer);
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
    entry = { peerId, fast: null, ctrl: null, fastRetries: 0, ctrlRetries: 0, fastRetryTimer: null, ctrlRetryTimer: null };
    peerLinks.set(userId, entry);
  }
  return entry;
}

function schedulePeerRetry(userId, field) {
  if (!activeRoomCode || !currentUser?.id || currentUser.id >= userId) return;
  const entry = peerLinks.get(userId);
  if (!entry) return;
  const timerKey = `${field}RetryTimer`, retriesKey = `${field}Retries`;
  if (entry[timerKey] !== null || entry[retriesKey] >= 3) return;
  const retryNumber = ++entry[retriesKey];
  entry[timerKey] = setTimeout(() => {
    entry[timerKey] = null;
    const player = roomPlayers.find(item => item.user_id === userId);
    if (entry[field] || !player?.peer_id || !peer?.open || !peerIdPublished || peerLinks.get(userId) !== entry) return;
    connectPeerChannel(player, field);
  }, retryNumber * 750);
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
      const debug = window.APEX_MULTIPLAYER_DEBUG;
      const remote = debugRemote(userId);
      if (remote) remote.received++;
      if (remote && !remote.firstPacketLogged) {
        remote.firstPacketLogged = true;
        console.info(`[snap] first packet from ${userId}`, packetShape(data));
      }
      const f32 = normalizeSnapshot(data);
      if (!f32) {
        if (remote) { remote.rejected++; remote.lastReject = 'payload shape/alignment/length'; }
        return;
      }
      if (debug) debug.packetsReceived++;
      gameUI.receiveSnapshot(userId, f32);
    } else if (data?.t === 'finish' && Number.isFinite(data.time)) {
      gameUI.receiveFinish(userId, data.time);
    } else if (data?.t === 'paused' && typeof data.paused === 'boolean') {
      gameUI.setRemotePaused(userId, data.paused);
      const remote = debugRemote(userId);
      if (remote) remote.paused = data.paused;
    }
  });
  watchIceConnectionState(connection);
  connection.on('open', () => {
    console.info('[conn] open', connection.peer, field);
    const remote = debugRemote(userId);
    if (remote && field === 'fast') remote.connOpen = true;
    if (entry) entry[`${field}Retries`] = 0;
    watchIceConnectionState(connection);
    if (field === 'fast') void updateDebugIce(userId, connection);
    else if (document.hidden) window.APEX_MULTIPLAYER_NET?.sendPaused(true);
    refreshConnectionDots();
  });
  connection.on('close', () => {
    console.info('[conn] close', connection.peer, field);
    const remote = debugRemote(userId);
    if (remote && field === 'fast') remote.connOpen = false;
    if (peerLinks.get(userId) === entry && entry[field] === connection) entry[field] = null;
    refreshConnectionDots();
    schedulePeerRetry(userId, field);
  });
  connection.on('error', error => {
    console.info('[conn] error', connection.peer, field, friendlyError(error));
    if (peerLinks.get(userId) === entry && entry[field] === connection) entry[field] = null;
    connection.close();
    refreshConnectionDots();
    schedulePeerRetry(userId, field);
    if (activeRoomCode) setRoomMessage(`Peer connection issue: ${friendlyError(error)}`);
  });
  refreshConnectionDots();
}

function handleIncomingConnection(connection) {
  if (!activeRoomCode) {
    connection.close();
    return;
  }
  const userId = connection.metadata?.userId;
  if (!userId || userId === currentUser?.id) { connection.close(); return; }
  const player = roomPlayers.find(item => item.user_id === userId && item.user_id !== currentUser?.id);
  if (player) {
    if (player.peer_id && player.peer_id !== connection.peer) { connection.close(); return; }
    bindPeerConnection(userId, connection.peer, connection);
    return;
  }
  let waiting = pendingConnections.get(userId);
  if (!waiting) pendingConnections.set(userId, waiting = []);
  if (waiting.length >= 2) connection.close();
  else waiting.push(connection);
}

function connectPeerChannel(player, label) {
  if (!peer?.open || !peerIdPublished || !player.peer_id || currentUser.id >= player.user_id) return;
  const entry = peerLinkFor(player.user_id, player.peer_id);
  if (entry[label] || entry[`${label}RetryTimer`] !== null) return;
  const options = label === 'fast'
    ? { label: 'fast', reliable: false, serialization: 'raw', metadata: { userId: currentUser.id } }
    : { label: 'ctrl', reliable: true, serialization: 'json', metadata: { userId: currentUser.id } };
  try {
    bindPeerConnection(player.user_id, player.peer_id, peer.connect(player.peer_id, options));
  } catch (error) {
    setRoomMessage(`Could not connect to ${player.display_name || 'a player'}: ${friendlyError(error)}`);
    schedulePeerRetry(player.user_id, label);
  }
}

function reconcilePeerMesh(players) {
  roomPlayers = players;
  const participants = players.filter(player => player.user_id !== currentUser?.id);

  for (const userId of peerLinks.keys()) {
    const player = players.find(item => item.user_id === userId);
    if (!player?.peer_id || player.peer_id !== peerLinks.get(userId).peerId) closePeerLink(userId);
  }

  for (const [userId, connections] of pendingConnections) {
    const player = players.find(item => item.user_id === userId);
    if (!player) continue;
    pendingConnections.delete(userId);
    for (const connection of connections) {
      if (player.peer_id && player.peer_id !== connection.peer) connection.close();
      else bindPeerConnection(userId, connection.peer, connection);
    }
  }

  if (peer?.open && peerIdPublished && currentUser?.id) {
    for (const player of participants) {
      if (currentUser.id < player.user_id) {
        if (player.peer_id) {
          connectPeerChannel(player, 'fast');
          connectPeerChannel(player, 'ctrl');
        }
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
    const instance = new window.Peer(undefined, { config: { iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
    ] } });
    peer = instance;
    instance.on('open', async peerId => {
      if (peer !== instance) return;
      console.info('[peer] open', peerId);
      localPeerId = peerId;
      if (window.APEX_MULTIPLAYER_DEBUG) { window.APEX_MULTIPLAYER_DEBUG.peerOpen = true; window.APEX_MULTIPLAYER_DEBUG.peerId = peerId; }
      try {
        await updateMe(null, peerId);
        peerIdPublished = true;
      } catch (error) {
        peerIdPublished = false;
        if (activeRoomCode) setRoomMessage(friendlyError(error));
      }
      reconcilePeerMesh(roomPlayers);
    });
    instance.on('connection', handleIncomingConnection);
    instance.on('disconnected', () => {
      console.info('[peer] disconnected', localPeerId || '(no id)');
      if (window.APEX_MULTIPLAYER_DEBUG) window.APEX_MULTIPLAYER_DEBUG.peerOpen = false;
      if (activeRoomCode) setRoomMessage('PeerJS signaling disconnected. Existing peer connections may remain open.');
      refreshConnectionDots();
      try { instance.reconnect(); } catch (error) { console.info('[peer] reconnect error', friendlyError(error)); }
    });
    instance.on('error', error => {
      console.info('[peer] error', friendlyError(error));
      if (activeRoomCode) setRoomMessage(`PeerJS connection issue: ${friendlyError(error)}`);
      else setLobbyMessage(`PeerJS connection issue: ${friendlyError(error)}`);
      refreshConnectionDots();
    });
    instance.on('close', () => {
      console.info('[peer] close');
      if (window.APEX_MULTIPLAYER_DEBUG) { window.APEX_MULTIPLAYER_DEBUG.peerOpen = false; window.APEX_MULTIPLAYER_DEBUG.peerId = '—'; }
      if (peer !== instance) return;
      peer = null;
      localPeerId = '';
      peerIdPublished = false;
      closePeerConnections();
    });
  } catch (error) {
    setLobbyMessage(`PeerJS could not start: ${friendlyError(error)}`);
  }
}

async function publishPeerId() {
  if (peer?.open && localPeerId) {
    await updateMe(null, localPeerId);
    peerIdPublished = true;
  }
}

function destroyPeer() {
  const oldPeer = peer;
  peer = null;
  localPeerId = '';
  peerIdPublished = false;
  closePeerConnections();
  if (oldPeer && !oldPeer.destroyed) oldPeer.destroy();
}

function handleExternalSignOut() {
  if (signOutPending || externalSignOutPending) return;
  externalSignOutPending = true;
  setTimeout(async () => {
    try {
      try { await leaveRoom(); } catch (_) {}
      destroyPeer();
      closeRoomView();
      try { sessionStorage.removeItem('apexOnlineSignIn'); } catch (_) {}
      showSignIn();
    } finally {
      externalSignOutPending = false;
    }
  }, 0);
}

async function signOutFromOnline() {
  if (signOutPending) return;
  signOutPending = true;
  $('lobbyHomeSignOut').disabled = true;
  $('roomLobbySignOut').disabled = true;
  try {
    try { await leaveRoom(); } catch (_) {}
    destroyPeer();
    closeRoomView();
    await signOut();
    currentUser = null;
    $('onlineError').textContent = '';
    showSignIn();
  } catch (error) {
    const message = friendlyError(error);
    $('onlineError').textContent = message;
    if (currentUser) showLobbyHome(currentUser, message);
    else showSignIn();
  } finally {
    signOutPending = false;
    $('lobbyHomeSignOut').disabled = false;
    $('roomLobbySignOut').disabled = false;
  }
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
  updateSignedInBars(user);
  setLobbyMessage(message);
}

function showRoomLobby() {
  $('start').hidden = true;
  onlineScreen.hidden = false;
  signInPanel.hidden = true;
  lobbyHome.hidden = true;
  roomLobby.hidden = false;
  if (currentUser) updateSignedInBars(currentUser);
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
  stopLobbyPolling();
  closePeerConnections();
  onlineRaceStartGeneration++;
  onlineRaceStartPending = false;
  onlineRaceStartAttempted = false;
  startRacePending = false;
  if (unsubscribeRoom) unsubscribeRoom();
  unsubscribeRoom = null;
  activeRoomCode = '';
  peerIdPublished = false;
  if (onlineRaceActive) { gameUI.endOnlineRace(); onlineRaceActive = false; }
  firstRoomUpdate = true;
  lastMapSent = '';
  roomPlayers = [];
  roomMessageBase = '';
  for (const state of peerWatch.values()) if (state.timer !== null) clearTimeout(state.timer);
  peerWatch.clear();
  renderRoomMessage();
  restorePickers();
}

function stopLobbyPolling() {
  if (lobbyPollTimer !== null) clearInterval(lobbyPollTimer);
  lobbyPollTimer = null;
}

async function pollRoomState(code) {
  if (code !== activeRoomCode || onlineRaceActive || lobbyPollInFlight) return;
  lobbyPollInFlight = true;
  try {
    renderRoomState(code, await fetchRoomState(code));
  } catch (error) {
    renderRoomState(code, null, error);
  } finally {
    lobbyPollInFlight = false;
  }
}

function startLobbyPolling(code) {
  if (lobbyPollTimer !== null) return;
  lobbyPollTimer = setInterval(() => { void pollRoomState(code); }, 2000);
}

function sortRoomPlayers(players) {
  return players.slice().sort((a, b) => {
    const joinedOrder = Date.parse(a.joined_at) - Date.parse(b.joined_at);
    if (Number.isFinite(joinedOrder) && joinedOrder !== 0) return joinedOrder;
    if (a.user_id < b.user_id) return -1;
    if (a.user_id > b.user_id) return 1;
    return 0;
  }).slice(0, 8);
}

function claimOnlineRaceStart(status) {
  if (status !== 'racing' || onlineRaceActive || onlineRaceStartPending || onlineRaceStartAttempted) return false;
  onlineRaceStartAttempted = true;
  onlineRaceStartPending = true;
  onlineRaceStartGeneration++;
  return true;
}

async function startOnlineRaceAfterPeers(code, room, players, generation) {
  try {
    const raceClock = await getRaceClock();
    if (generation !== onlineRaceStartGeneration || code !== activeRoomCode) return;
    if (window.APEX_MULTIPLAYER_DEBUG) {
      window.APEX_MULTIPLAYER_DEBUG.clockOffsetMs = Math.round(raceClock.clockOffsetMs);
      window.APEX_MULTIPLAYER_DEBUG.clockRttMs = Math.round(raceClock.roundTripMs);
    }
    onlineRaceActive = Boolean(gameUI.startOnlineRace(
      room.map_id, room.race_seed, players, currentUser.id, room.leader_id, raceClock.startAtPerf,
    ));
    setRoomMessage(onlineRaceActive ? 'The race has started.' : 'Could not initialize the online race.');
  } catch (error) {
    setRoomMessage(String(error?.message || error || 'Could not initialize the online race.'));
  } finally {
    onlineRaceStartPending = false;
  }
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
  if (room.status === 'lobby') startLobbyPolling(code);
  else stopLobbyPolling();
  isLeader = room.leader_id === currentUser?.id;
  reconcilePeerMesh(players);
  $('roomCode').textContent = String(room.code).trim();
  $('roomMapName').textContent = gameUI.getMapName(room.map_id);
  $('roomMapLine').hidden = false;
  $('lobbyMapPicker').hidden = !isLeader || room.status !== 'lobby';
  const canStartRace = isLeader && room.status === 'lobby';
  $('startRaceBtn').hidden = !canStartRace;
  $('startRaceBtn').disabled = !canStartRace || players.length < 2 || startRacePending;
  $('startRaceHint').hidden = !canStartRace || players.length >= 2;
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
    if (claimOnlineRaceStart(room.status)) {
      const generation = onlineRaceStartGeneration;
      void startOnlineRaceAfterPeers(code, room, sortRoomPlayers(players), generation);
    } else if (onlineRaceActive) gameUI.setOnlineLeader(isLeader);
  } else {
    onlineRaceStartGeneration++;
    onlineRaceStartPending = false;
    onlineRaceStartAttempted = false;
    if (onlineRaceActive) { gameUI.endOnlineRace(); onlineRaceActive = false; }
    showRoomLobby();
  }
  lastMapSent = room.map_id;
  if (room.status !== 'racing') setRoomMessage('');
  else if (onlineRaceActive) setRoomMessage('The race has started.');
  else if (onlineRaceStartPending) setRoomMessage('Waiting for the shared start time…');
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
    $('joinRoomBtn').disabled = !isValidRoomCode($('roomCodeInput').value);
  }
}

onAuth((user, event, session) => {
  currentUser = user;
  if (user && (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION')) {
    void setRealtimeAuth(session?.access_token).catch(error => {
      if (activeRoomCode) setRoomMessage(`Realtime authentication failed: ${friendlyError(error)}`);
    });
  }
  if (!user) {
    if (event === 'SIGNED_OUT') {
      handleExternalSignOut();
      return;
    }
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
  gameUI.prepareOnlineControls();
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
  $('joinRoomBtn').disabled = !isValidRoomCode(event.target.value) || operationPending;
});

$('joinRoomBtn').addEventListener('click', () => runRoomAction(async () => {
  gameUI.prepareOnlineControls();
  const code = $('roomCodeInput').value;
  if (!isValidRoomCode(code)) return;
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
  if (!activeRoomCode || !isLeader || roomPlayers.length < 2 || startRacePending) return;
  gameUI.prepareOnlineControls();
  startRacePending = true;
  $('startRaceBtn').disabled = true;
  setRoomMessage('Starting race…');
  try {
    await startRace();
  } catch (error) {
    setRoomMessage(String(error?.message || error || 'Could not start the race.'));
  } finally {
    startRacePending = false;
    $('startRaceBtn').disabled = roomPlayers.length < 2;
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
$('lobbyHomeSignOut').addEventListener('click', signOutFromOnline);
$('roomLobbySignOut').addEventListener('click', signOutFromOnline);

document.addEventListener('visibilitychange', () => {
  if (activeRoomCode) window.APEX_MULTIPLAYER_NET?.sendPaused(document.hidden);
});
