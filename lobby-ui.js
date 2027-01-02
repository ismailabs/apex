import {
  broadcastRoomControl,
  clearPlayerDisconnected,
  createRoom,
  DEFAULT_ICE_SERVERS,
  driverRpc,
  fetchRoomState,
  fetchTurnIceServers,
  finalizeDnf,
  getRaceClock,
  getUser,
  joinRoom,
  kickLobbyPlayer,
  leaveRoom,
  onAuth,
  reportPlayerDisconnected,
  returnToLobby,
  setActiveRoomContext,
  setMap,
  setRaceLaps,
  setRaceCondition,
  setReady,
  setRealtimeAuth,
  signInGoogle,
  signOut,
  startRace,
  subscribeRoom,
  updateMe,
} from './net.js?v=52';

const $ = id => document.getElementById(id);
const onlineButton = $('onlineBtn');
const onlineScreen = $('online');
const signInPanel = $('onlineSignIn');
const lobbyHome = $('lobbyHome');
const roomLobby = $('roomLobby');
const carList = $('carList');
const mapList = $('mapList');
const gameUI = window.APEX_MULTIPLAYER;
let currentUser = null;
let activeRoomCode = '';
let currentRoomStatus = 'lobby';
let unsubscribeRoom = null;
let lobbyPollTimer = null;
let lobbyPollInFlight = false;
let roomStateGeneration = 0;
let isLeader = false;
let currentRoomLeaderId = '';
let firstRoomUpdate = true;
let lastMapSent = '';
let operationPending = false;
let peer = null;
let peerInitPromise = null;
let peerReconnectTimer = null;
let peerReconnectAttempts = 0;
let localPeerId = '';
let peerIdPublished = false;
let publishPeerRetryTimer = null;
let iceHasTurn = false;
let iceProvider = 'stun-only';
let roomMessageBase = '';
let roomPlayers = [];
let onlineRaceActive = false;
let onlineRaceStartPending = false;
let onlineRaceStartAttempted = false;
let onlineRaceStartGeneration = 0;
let onlineRaceEpoch = 0;
let latestRoomEpoch = -1;
let closedRaceEpoch = -1;

// Polls and Realtime can finish out of order. A lobby update for epoch N
// retires that race. Only epoch N+1 or later can need a new clock.
function acceptRoomEpoch(room) {
  const epoch = Number(room.race_epoch);
  if (!Number.isSafeInteger(epoch) || epoch <= 0) return true;
  if (epoch < latestRoomEpoch) return false;
  if (room.status === 'racing' && epoch <= closedRaceEpoch) return false;
  latestRoomEpoch = epoch;
  if (room.status === 'lobby') closedRaceEpoch = epoch;
  return true;
}
let onlineClockOffsetMs = 0;
let pendingLeaderRaceClock = null;
let pendingReconnectClaim = false;
let startRacePending = false;
let readyPending = false;
let signOutPending = false;
let externalSignOutPending = false;
let realtimeSubscribed = false;
let progressSaveTimer = null;
let autoRejoinAttempted = false;
let autoRejoinInFlight = false;
let autoRejoinPromise = null;
const peerLinks = new Map();
const pendingConnections = new Map();
const watchedPeerConnections = new WeakSet();
const peerWatch = new Map();
const disconnectTimers = new Map();
const reportedDisconnected = new Set();

const ACTIVE_ROOM_KEY = 'apexActiveRoom';
const RACE_PROGRESS_KEY = 'apexRaceProgress';
const SIM_VERSION = 'apex26';
let conditionPending = false, mapPending = false, lapsPending = false;
let carSync = null;
const settingsPending = () => Boolean(carSync || mapPending || conditionPending || lapsPending);
const VERSION_WARNING = 'Game versions differ. Everyone must reload Apex GP before racing.';
const compatiblePeer = id => String(id).startsWith(SIM_VERSION + '-');
const incompatible = players => players.some(p => p.user_id !== currentUser?.id && p.peer_id && !compatiblePeer(p.peer_id));

function saveActiveRoomStorage(code, raceEpoch = onlineRaceEpoch) {
  try {
    if (code) sessionStorage.setItem(ACTIVE_ROOM_KEY, JSON.stringify({ code, raceEpoch }));
    else sessionStorage.removeItem(ACTIVE_ROOM_KEY);
  } catch (_) {}
}

function readActiveRoomStorage() {
  try {
    const raw = sessionStorage.getItem(ACTIVE_ROOM_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

function saveRaceProgressStorage(code) {
  try {
    const progress = gameUI.getLocalProgress?.();
    if (code && progress) sessionStorage.setItem(RACE_PROGRESS_KEY, JSON.stringify({ code, ...progress, version: SIM_VERSION }));
  } catch (_) {}
}

function readRaceProgressStorage(code, raceEpoch) {
  try {
    const raw = sessionStorage.getItem(RACE_PROGRESS_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (data?.version === SIM_VERSION && data.code === code && data?.raceEpoch === raceEpoch) return data;
    return null;
  } catch (_) {
    return null;
  }
}

function clearRaceProgressStorage() {
  try { sessionStorage.removeItem(RACE_PROGRESS_KEY); } catch (_) {}
}

function playerName(user) {
  const saved=Driver.id===user.id&&Driver.data.profile?.name;
  return saved || 'Racer';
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
    sent: 0, received: 0, rejected: 0, dropped: 0,
    bytesSent: 0, bytesReceived: 0, lastSnapshotAt: 0,
    txPerSecond: 0, rxPerSecond: 0, rejectPerSecond: 0,
    txKBps: 0, rxKBps: 0, targetHz: 120, bufferedAmount: 0,
    jitterMs: 0, playoutDelayMs: 40, ordered: null, maxRetransmits: null,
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
  const pc = connection?.peerConnection;
  if (!pc) return;
  const entry = peerLinks.get(userId);
  const dc = connection?.dataChannel;
  const bufferedAmount = dc?.bufferedAmount ?? 0;
  const debug = debugRemote(userId);
  if (debug) {
    debug.ice = pc.iceConnectionState || '—';
    debug.rtc = pc.connectionState || '—';
    debug.bufferedAmount = bufferedAmount;
    if (dc) {
      debug.ordered = dc.ordered;
      debug.maxRetransmits = dc.maxRetransmits;
    }
  }
  try {
    const stats = await pc.getStats();
    if (peerLinks.get(userId)?.fast !== connection) return;
    let selected = null;
    for (const report of stats.values()) {
      if (report.type === 'transport' && report.selectedCandidatePairId) {
        selected = stats.get(report.selectedCandidatePairId);
        break;
      }
      if (report.type === 'candidate-pair' && (report.selected || (report.nominated && report.state === 'succeeded'))) selected = report;
    }
    if (!selected) {
      if (debug) debug.candidate = '—';
      window.APEX_MULTIPLAYER_NET?.updatePeerNetworkStats?.(userId, { bufferedAmount });
      return;
    }
    const local = stats.get(selected.localCandidateId);
    const remote = stats.get(selected.remoteCandidateId);
    const candLabel = [local?.candidateType, remote?.candidateType].filter(Boolean).join('/') || '—';
    const rttMs = Number.isFinite(selected.currentRoundTripTime) ? Math.round(selected.currentRoundTripTime * 1000) : null;
    const isRelay = local?.candidateType === 'relay' || remote?.candidateType === 'relay';
    if (entry) {
      entry.candidateLabel = candLabel;
      entry.isRelay = isRelay;
      entry.rttMs = rttMs;
    }
    window.APEX_MULTIPLAYER_NET?.updatePeerNetworkStats?.(userId, { bufferedAmount, rttMs, isRelay });
    if (debug) {
      debug.candidate = candLabel;
      debug.path = entry?.isRelay ? 'turn-relay' : 'p2p';
      if (rttMs !== null) debug.rttMs = rttMs;
    }
  } catch (_) {
    window.APEX_MULTIPLAYER_NET?.updatePeerNetworkStats?.(userId, { bufferedAmount });
    if (debug) debug.candidate = 'stats unavailable';
  }
}

{
  let previousAt = performance.now();
  let lastStatsPollAt = 0;
  setInterval(() => {
    const now = performance.now();
    const debug = window.APEX_MULTIPLAYER_DEBUG;
    const elapsed = now - previousAt;
    if (debug && elapsed >= 900) {
      for (const [userId, remote] of Object.entries(debug.remotes)) {
        remote.txPerSecond = Math.round((remote.sent - (remote.previousSent || 0)) * 1000 / elapsed);
        remote.rxPerSecond = Math.round((remote.received - (remote.previousReceived || 0)) * 1000 / elapsed);
        remote.rejectPerSecond = Math.round((remote.rejected - (remote.previousRejected || 0)) * 1000 / elapsed);
        remote.txKBps = Number((((remote.bytesSent || 0) - (remote.previousBytesSent || 0)) / 1024 * 1000 / elapsed).toFixed(2));
        remote.rxKBps = Number((((remote.bytesReceived || 0) - (remote.previousBytesReceived || 0)) / 1024 * 1000 / elapsed).toFixed(2));
        remote.previousSent = remote.sent;
        remote.previousReceived = remote.received;
        remote.previousRejected = remote.rejected;
        remote.previousBytesSent = remote.bytesSent || 0;
        remote.previousBytesReceived = remote.bytesReceived || 0;
        const connection = peerLinks.get(userId)?.fast;
        remote.connOpen = Boolean(connection?.open);
        remote.bufferedAmount = connection?.dataChannel?.bufferedAmount ?? 0;
      }
      previousAt = now;
    }
    const pollIntervalMs = onlineRaceActive ? 450 : 1000;
    if (peerLinks.size && now - lastStatsPollAt >= pollIntervalMs) {
      lastStatsPollAt = now;
      for (const [userId, entry] of peerLinks) {
        const connection = entry?.fast;
        if (connection?.open && connection.peerConnection) {
          void updateDebugIce(userId, connection);
        }
      }
    }
  }, 500);
}

function setRoomMessage(message = '') {
  roomMessageBase = message;
  renderRoomMessage();
}

function renderRoomMessage() {
  const warnings = incompatible(roomPlayers) ? [VERSION_WARNING] : [];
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
  return Boolean(entry?.fast?.open);
}

function clearDisconnectTimer(userId) {
  const timer = disconnectTimers.get(userId);
  if (timer != null) clearTimeout(timer);
  disconnectTimers.delete(userId);
  reportedDisconnected.delete(userId);
}

function scheduleRaceDisconnectDnf(userId) {
  if (!onlineRaceActive || !activeRoomCode || userId === currentUser?.id) return;
  const player = roomPlayers.find(p => p.user_id === userId);
  if (!player || player.finish_time_ms != null || player.dnf) return;
  const localHealthy = Boolean(peer?.open && !peer.destroyed) && (typeof navigator === 'undefined' || navigator.onLine !== false);
  if (localHealthy && !reportedDisconnected.has(userId)) {
    reportedDisconnected.add(userId);
    void reportPlayerDisconnected(userId).catch(() => {});
  }
  if (disconnectTimers.has(userId)) return;
  gameUI.resetRemoteSnapshots?.(userId,true);
  const roomCode = activeRoomCode, epoch = onlineRaceEpoch;
  const timer = setTimeout(() => {
    disconnectTimers.delete(userId);
    if (roomCode !== activeRoomCode || epoch !== onlineRaceEpoch || !onlineRaceActive || peerLinkOpen(userId)) return;
    if (!(peer?.open && !peer.destroyed)) return;
    gameUI.markRemoteDnf?.(userId);
    void finalizeDnf(userId).then(res => {
      if (res?.allDone && roomCode === activeRoomCode && epoch === onlineRaceEpoch && onlineRaceActive) {
        broadcastRoomControl({ t: 'race_ended', epoch });
        gameUI.syncRoomFinishState?.(null, null, true);
      }
    }).catch(() => {});
  }, 30000);
  disconnectTimers.set(userId, timer);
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
    clearDisconnectTimer(player.user_id);
    const debug = debugRemote(player.user_id);
    if (debug) { debug.connectionState = 'open'; debug.warning = ''; }
    renderRoomMessage();
    return;
  }
  if (onlineRaceActive) scheduleRaceDisconnectDnf(player.user_id);
  if (state.timer !== null) return;
  const roomCode = activeRoomCode;
  state.timer = setTimeout(() => {
    state.timer = null;
    if (roomCode !== activeRoomCode || !roomPlayers.some(item => item.user_id === player.user_id) || peerLinkOpen(player.user_id)) return;
    state.failed = true;
    state.warning = iceHasTurn
      ? `Still trying to reach ${player.display_name || 'Racer'} (relay fallback active)…`
      : `Can't connect to ${player.display_name || 'Racer'}. Their network may block direct STUN connections.`;
    const debug = debugRemote(player.user_id);
    if (debug) { debug.connectionState = 'timed out'; debug.warning = state.warning; }
    renderRoomMessage();
    updateLobbyActionButtons();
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
  if (normalized.includes('not in an active lobby')) return 'The race has already started.';
  if (normalized.includes('race still in progress')) return 'Other racers are still finishing. Wait for them or the 30s finish timer.';
  if (normalized.includes('race not active')) return 'This race has already ended.';
  if (normalized.includes('all players must be ready')) return 'All players must be ready before starting.';
  if (normalized.includes('all players must be connected')) return 'All players must finish connecting before starting.';
  if (normalized.includes('not authenticated')) return 'Your sign-in expired. Please sign in again.';
  if (normalized.includes('could not connect to peer') || normalized.includes('peer-unavailable')) {
    return 'Peer is not reachable yet; retrying automatically…';
  }
  if (normalized.includes('failed to fetch') || normalized.includes('540') || normalized.includes('paused')) {
    return 'Multiplayer server unreachable. If the free Supabase project is waking from inactivity, wait a few seconds and retry.';
  }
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
      : Boolean(entry?.fast?.open);
    dot.classList.toggle('connected', connected);
    if (userId === currentUser?.id) {
      dot.title = connected
        ? `Signaling connected (${iceHasTurn ? `TURN: ${iceProvider}` : 'STUN only'})`
        : 'Connecting signaling…';
    } else if (connected) {
      const via = entry?.isRelay ? 'Relay (TURN)' : 'Direct P2P';
      const rtt = Number.isFinite(entry?.rttMs) ? ` · ${entry.rttMs}ms` : '';
      dot.title = `Connected (${via}${rtt})`;
    } else {
      dot.title = peerWatch.get(userId)?.failed ? 'Connection timed out (retrying)' : 'Connecting…';
    }
    dot.setAttribute('aria-label', dot.title);
    if (userId !== currentUser?.id && window.APEX_MULTIPLAYER_DEBUG) {
      const remote = debugRemote(userId);
      remote.connOpen = Boolean(entry?.fast?.open);
      const pc = entry?.fast?.peerConnection;
      if (pc) { remote.ice = pc.iceConnectionState || '—'; remote.rtc = pc.connectionState || '—'; }
      const watched = peerWatch.get(userId);
      remote.connectionState = entry?.fast?.open ? 'open' : watched?.failed ? 'timed out' : entry?.fast ? 'connecting' : playerPeerIdMissing(userId) ? 'waiting for peer ID' : 'waiting';
      remote.warning = watched?.warning || '';
      remote.path = entry?.isRelay ? 'turn-relay' : 'p2p';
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
    debug.iceProvider = iceProvider;
    let total = 0;
    let open = 0;
    for (const player of roomPlayers) {
      if (player.user_id === currentUser?.id) continue;
      total++;
      const entry = peerLinks.get(player.user_id);
      if (entry?.fast?.open) open++;
    }
    debug.peersOpen = open;
    debug.peersTotal = total;
  }
  updateLobbyActionButtons();
}

function clearEntryTimers(entry) {
  if (!entry) return;
  if (entry.fastRetryTimer !== null) {
    clearTimeout(entry.fastRetryTimer);
    entry.fastRetryTimer = null;
  }
  if (entry.openTimer !== null) {
    clearTimeout(entry.openTimer);
    entry.openTimer = null;
  }
}

function resetStalledConnection(userId, entry, conn) {
  clearEntryTimers(entry);
  if (peerLinks.get(userId) === entry && entry.fast === conn) entry.fast = null;
  try { conn?.close(); } catch (_) {}
  refreshConnectionDots();
  schedulePeerRetry(userId);
  if (onlineRaceActive) scheduleRaceDisconnectDnf(userId);
}

function watchIceConnectionState(userId, entry, connection) {
  const peerConnection = connection.peerConnection;
  if (!peerConnection || watchedPeerConnections.has(peerConnection)) return;
  watchedPeerConnections.add(peerConnection);
  const reportState = () => {
    const iceState = peerConnection.iceConnectionState;
    const rtcState = peerConnection.connectionState;
    console.info('[peer] iceConnectionState', connection.peer, iceState, rtcState || '');
    const debug = debugRemote(userId);
    if (debug) {
      debug.ice = iceState || '—';
      debug.rtc = rtcState || '—';
    }
    if (iceState === 'connected' || iceState === 'completed') {
      void updateDebugIce(userId, connection);
      refreshConnectionDots();
    } else if (iceState === 'failed' || rtcState === 'failed') {
      if (peerLinks.get(userId) === entry && entry.fast === connection) {
        resetStalledConnection(userId, entry, connection);
      }
    }
  };
  peerConnection.addEventListener('iceconnectionstatechange', reportState);
  peerConnection.addEventListener('connectionstatechange', reportState);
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
  window.APEX_MULTIPLAYER_NET?.removePeerRateState?.(userId);
  clearEntryTimers(entry);
  try { entry.fast?.close(); } catch (_) {}
  refreshConnectionDots();
}

function closePeerConnections() {
  for (const userId of peerLinks.keys()) closePeerLink(userId);
  for (const connections of pendingConnections.values()) {
    for (const connection of connections) {
      try { connection.close(); } catch (_) {}
    }
  }
  pendingConnections.clear();
  for (const userId of [...disconnectTimers.keys()]) clearDisconnectTimer(userId);
  refreshConnectionDots();
}

function peerLinkFor(userId, peerId) {
  let entry = peerLinks.get(userId);
  if (entry && entry.peerId !== peerId) {
    closePeerLink(userId);
    entry = null;
  }
  if (!entry) {
    entry = {
      peerId, fast: null, hasOpened: false, fastRetries: 0, fastRetryTimer: null, openTimer: null,
      candidateLabel: '—', isRelay: false, rttMs: null,
    };
    peerLinks.set(userId, entry);
  }
  return entry;
}

function schedulePeerRetry(userId) {
  if (!activeRoomCode || !currentUser?.id || currentUser.id >= userId) return;
  const entry = peerLinks.get(userId);
  if (!entry || entry.fast?.open || entry.fastRetryTimer !== null) return;
  const retryNumber = ++entry.fastRetries;
  // Give an established race link one prompt retry. If the path stays
  // down, resume the normal exponential backoff from 600 ms.
  const recovery = onlineRaceActive && entry.hasOpened;
  const attempt = recovery ? retryNumber - 1 : retryNumber;
  const delayMs = attempt === 0 ? 100 : Math.min(10000, 600 * (2 ** Math.min(attempt - 1, 4)));
  entry.fastRetryTimer = setTimeout(() => {
    entry.fastRetryTimer = null;
    const player = roomPlayers.find(item => item.user_id === userId);
    if (entry.fast || !player?.peer_id || !peer?.open || !peerIdPublished || peerLinks.get(userId) !== entry) return;
    connectPeerChannel(player);
  }, delayMs);
}

function bindPeerConnection(userId, peerId, connection) {
  if (!activeRoomCode || !userId || userId === currentUser?.id) {
    connection.close();
    return;
  }
  if (connection.label !== 'fast') {
    connection.close();
    return;
  }
  const entry = peerLinkFor(userId, peerId);
  if (entry.fast === connection) return;
  if (entry.fast) {
    if (entry.fast.open) {
      connection.close();
      return;
    }
    clearEntryTimers(entry);
    const superseded = entry.fast;
    entry.fast = null;
    try { superseded.close(); } catch (_) {}
  }
  entry.fast = connection;
  window.APEX_MULTIPLAYER_NET?.links.set(userId, entry);

  if (!connection.open) {
    clearEntryTimers(entry);
    // Only the dialler retries. A stalled first replacement should not
    // leave the car missing for six seconds. Keep the full window for
    // initial negotiation, inbound channels and subsequent slow attempts.
    const firstReplacement = onlineRaceActive && entry.hasOpened && entry.fastRetries === 1 && currentUser.id < userId;
    entry.openTimer = setTimeout(() => {
      entry.openTimer = null;
      if (peerLinks.get(userId) === entry && entry.fast === connection && !connection.open) {
        console.info('[conn] open timeout', connection.peer);
        resetStalledConnection(userId, entry, connection);
      }
    }, firstReplacement ? 2500 : 6000);
  }

  connection.on('data', data => {
    if (peerLinks.get(userId) !== entry || entry.fast !== connection) return;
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
    if (debug) {
      debug.packetsReceived++;
      debug.bytesReceived = (debug.bytesReceived || 0) + f32.byteLength;
    }
    if (remote) remote.bytesReceived = (remote.bytesReceived || 0) + f32.byteLength;
    gameUI.receiveSnapshot(userId, f32);
  });
  watchIceConnectionState(userId, entry, connection);
  let opened = false;
  const onOpen = () => {
    if (opened || peerLinks.get(userId) !== entry || entry.fast !== connection) return;
    opened = entry.hasOpened = true;
    console.info('[conn] open', connection.peer, 'fast');
    clearEntryTimers(entry);
    const remote = debugRemote(userId);
    if (remote) remote.connOpen = true;
    entry.fastRetries = 0;
    clearDisconnectTimer(userId);
    if (onlineRaceActive) void clearPlayerDisconnected(userId).catch(() => {});
    gameUI.resetRemoteSnapshots?.(userId);
    watchIceConnectionState(userId, entry, connection);
    void updateDebugIce(userId, connection).then(() => refreshConnectionDots());
    if (onlineRaceActive) gameUI.publishOnlinePause();
    refreshConnectionDots();
  };
  connection.on('open', onOpen);
  // The roster may have arrived after PeerJS emitted open.
  if (connection.open) onOpen();
  connection.on('close', () => {
    if (peerLinks.get(userId) !== entry || entry.fast !== connection) return;
    console.info('[conn] close', connection.peer, 'fast');
    clearEntryTimers(entry);
    const remote = debugRemote(userId);
    if (remote) remote.connOpen = false;
    if (peerLinks.get(userId) === entry && entry.fast === connection) entry.fast = null;
    refreshConnectionDots();
    schedulePeerRetry(userId);
    if (onlineRaceActive) scheduleRaceDisconnectDnf(userId);
  });
  connection.on('error', error => {
    console.info('[conn] error', connection.peer, 'fast', friendlyError(error));
    if (peerLinks.get(userId) === entry && entry.fast === connection) {
      resetStalledConnection(userId, entry, connection);
    } else {
      try { connection.close(); } catch (_) {}
    }
    if (activeRoomCode) setRoomMessage(`Peer connection issue: ${friendlyError(error)}`);
  });
  refreshConnectionDots();
}

function handleIncomingConnection(connection) {
  if (!compatiblePeer(connection.peer) || !activeRoomCode || connection.label !== 'fast') {
    connection.close();
    return;
  }
  const userId = connection.metadata?.userId;
  if (!userId || userId === currentUser?.id) { connection.close(); return; }
  const player = roomPlayers.find(item => item.user_id === userId && item.user_id !== currentUser?.id);
  if (player) {
    if (player.peer_id && player.peer_id !== connection.peer) {
      player.peer_id = connection.peer;
      void pollRoomState(activeRoomCode);
    }
    bindPeerConnection(userId, connection.peer, connection);
    return;
  }
  let waiting = pendingConnections.get(userId);
  if (!waiting) pendingConnections.set(userId, waiting = []);
  if (waiting.length >= 1) {
    try { waiting[0].close(); } catch (_) {}
    waiting[0] = connection;
  } else {
    waiting.push(connection);
  }
}

function connectPeerChannel(player) {
  if (!peer?.open || !peerIdPublished || !compatiblePeer(player.peer_id) || currentUser.id >= player.user_id) return;
  const entry = peerLinkFor(player.user_id, player.peer_id);
  if (entry.fast || entry.fastRetryTimer !== null) return;
  const options = { label: 'fast', reliable: false, serialization: 'raw', metadata: { userId: currentUser.id } };
  try {
    bindPeerConnection(player.user_id, player.peer_id, peer.connect(player.peer_id, options));
  } catch (error) {
    setRoomMessage(`Could not connect to ${player.display_name || 'a player'}: ${friendlyError(error)}`);
    schedulePeerRetry(player.user_id);
  }
}

function reconcilePeerMesh(players) {
  roomPlayers = players;
  const participants = players.filter(player => player.user_id !== currentUser?.id);

  for (const userId of [...peerLinks.keys()]) {
    const player = players.find(item => item.user_id === userId);
    if (!player?.peer_id || player.peer_id !== peerLinks.get(userId).peerId) closePeerLink(userId);
  }

  for (const [userId, connections] of pendingConnections) {
    const player = players.find(item => item.user_id === userId);
    if (!player) continue;
    pendingConnections.delete(userId);
    for (const connection of connections) {
      if (player.peer_id && player.peer_id !== connection.peer) {
        player.peer_id = connection.peer;
        void pollRoomState(activeRoomCode);
      }
      bindPeerConnection(userId, connection.peer, connection);
    }
  }

  if (peer?.open && peerIdPublished && currentUser?.id) {
    for (const player of participants) {
      if (currentUser.id < player.user_id && player.peer_id) {
        connectPeerChannel(player);
      }
    }
  }
  refreshConnectionDots();
}

function schedulePeerSignalingRecovery(delayMs = 1500) {
  if (!currentUser || peerReconnectTimer !== null) return;
  peerReconnectTimer = setTimeout(() => {
    peerReconnectTimer = null;
    if (!currentUser) return;
    if (!peer || peer.destroyed) {
      void ensurePeer();
      return;
    }
    if (peer.disconnected) {
      peerReconnectAttempts++;
      if (peerReconnectAttempts > 3) {
        destroyPeer();
        void ensurePeer();
        return;
      }
      try {
        peer.reconnect();
      } catch (_) {
        destroyPeer();
        void ensurePeer();
      }
    }
  }, delayMs);
}

async function publishPeerId(attempt = 0) {
  if (publishPeerRetryTimer !== null) {
    clearTimeout(publishPeerRetryTimer);
    publishPeerRetryTimer = null;
  }
  if (!peer?.open || !localPeerId || !currentUser) return;
  try {
    await updateMe(null, localPeerId);
    peerIdPublished = true;
    reconcilePeerMesh(roomPlayers);
  } catch (error) {
    peerIdPublished = false;
    if (activeRoomCode && attempt < 4) {
      publishPeerRetryTimer = setTimeout(() => {
        publishPeerRetryTimer = null;
        void publishPeerId(attempt + 1);
      }, 600 * (attempt + 1));
    } else if (activeRoomCode) {
      setRoomMessage(friendlyError(error));
    }
  }
}

function ensureFastDataChannelDefaults() {
  const proto = typeof window !== 'undefined' && window.RTCPeerConnection?.prototype;
  if (!proto || proto.__apexFastPatched) return;
  const origCreate = proto.createDataChannel;
  if (typeof origCreate !== 'function') return;
  proto.createDataChannel = function createDataChannel(label, options) {
    if (label === 'fast' && options && options.ordered === false && options.maxRetransmits === undefined && options.maxPacketLifeTime === undefined) {
      return origCreate.call(this, label, { ...options, ordered: false, maxRetransmits: 0 });
    }
    return origCreate.call(this, label, options);
  };
  proto.__apexFastPatched = true;
}

// Local races and profiles never need PeerJS, TURN credentials or ICE.
function loadPeerLibrary() {
  if (typeof window.Peer === 'function') return Promise.resolve(true);
  return new Promise(resolve => {
    const script = document.createElement('script');
    script.src = $('peerLibrary').dataset.src;
    script.onload = script.onerror = () => {
      script.remove();
      resolve(typeof window.Peer === 'function');
    };
    document.head.append(script);
  });
}

async function ensurePeer() {
  ensureFastDataChannelDefaults();
  if (peer && !peer.destroyed) return peer;
  if (peerInitPromise) return peerInitPromise;
  if (!currentUser) return null;
  peerInitPromise = (async () => {
    const [loaded, iceInfo] = await Promise.all([
      loadPeerLibrary(),
      fetchTurnIceServers().catch(() => ({
        iceServers: DEFAULT_ICE_SERVERS,
        hasTurn: false,
        provider: 'stun-fallback',
      })),
    ]);
    if (!loaded) {
      const report = activeRoomCode ? setRoomMessage : setLobbyMessage;
      report('PeerJS could not load. Check your connection and retry.');
      return null;
    }
    if ((peer && !peer.destroyed) || !currentUser) return peer;
    iceHasTurn = Boolean(iceInfo?.hasTurn);
    iceProvider = String(iceInfo?.provider || 'stun-only');
    const iceServers = Array.isArray(iceInfo?.iceServers) && iceInfo.iceServers.length
      ? iceInfo.iceServers
      : DEFAULT_ICE_SERVERS;
    try {
      const instance = new window.Peer(SIM_VERSION + '-' + Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(36)).join('-'), {
        config: {
          iceServers,
          // Gather for the actual offer. Pre-gathering two sets per link
          // produced intermittent stalls during repeated race reconnects.
          iceCandidatePoolSize: 0,
        },
      });
      peer = instance;
      instance.on('open', async peerId => {
        if (peer !== instance) return;
        console.info('[peer] open', peerId, `ice=${iceProvider}`);
        peerReconnectAttempts = 0;
        if (peerReconnectTimer !== null) {
          clearTimeout(peerReconnectTimer);
          peerReconnectTimer = null;
        }
        localPeerId = peerId;
        if (window.APEX_MULTIPLAYER_DEBUG) {
          window.APEX_MULTIPLAYER_DEBUG.peerOpen = true;
          window.APEX_MULTIPLAYER_DEBUG.peerId = peerId;
          window.APEX_MULTIPLAYER_DEBUG.iceProvider = iceProvider;
        }
        await publishPeerId();
        if (onlineRaceActive && activeRoomCode) {
          if (realtimeSubscribed) broadcastRoomControl({ t: 'reconnect_claim' });
          else pendingReconnectClaim = true;
        }
        reconcilePeerMesh(roomPlayers);
      });
      instance.on('connection', handleIncomingConnection);
      instance.on('disconnected', () => {
        console.info('[peer] disconnected', localPeerId || '(no id)');
        if (window.APEX_MULTIPLAYER_DEBUG) window.APEX_MULTIPLAYER_DEBUG.peerOpen = false;
        if (activeRoomCode) setRoomMessage('PeerJS signaling disconnected. Reconnecting…');
        refreshConnectionDots();
        try {
          instance.reconnect();
        } catch (error) {
          console.info('[peer] reconnect error', friendlyError(error));
        }
        schedulePeerSignalingRecovery(1800);
      });
      instance.on('error', error => {
        const errType = String(error?.type || '');
        console.info('[peer] error', errType, friendlyError(error));
        if (errType === 'peer-unavailable') {
          const msg = String(error?.message || '');
          let matched = false;
          for (const [userId, entry] of peerLinks) {
            if ((entry.peerId && msg.includes(entry.peerId)) || (entry.fast && !entry.fast.open)) {
              matched = true;
              resetStalledConnection(userId, entry, entry.fast);
            }
          }
          if (activeRoomCode) void pollRoomState(activeRoomCode);
          if (matched) return;
        }
        if (['network', 'server-error', 'socket-error', 'socket-closed', 'unavailable-id', 'disconnected'].includes(errType)) {
          schedulePeerSignalingRecovery(1500);
        }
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
      return instance;
    } catch (error) {
      setLobbyMessage(`PeerJS could not start: ${friendlyError(error)}`);
      return null;
    }
  })().finally(() => {
    peerInitPromise = null;
  });
  return peerInitPromise;
}

function destroyPeer() {
  if (peerReconnectTimer !== null) {
    clearTimeout(peerReconnectTimer);
    peerReconnectTimer = null;
  }
  if (publishPeerRetryTimer !== null) {
    clearTimeout(publishPeerRetryTimer);
    publishPeerRetryTimer = null;
  }
  peerReconnectAttempts = 0;
  const oldPeer = peer;
  peer = null;
  localPeerId = '';
  peerIdPublished = false;
  closePeerConnections();
  if (oldPeer && !oldPeer.destroyed) oldPeer.destroy();
}

function handleExternalSignOut() {
  if (signOutPending || externalSignOutPending) return;
  if (!activeRoomCode && onlineScreen.hidden) {
    destroyPeer();
    return;
  }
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
  window.Garage.online(true);
  signInPanel.hidden = false;
  lobbyHome.hidden = true;
  roomLobby.hidden = true;
}

function showLobbyHome(user, message = '') {
  void ensurePeer();
  window.Garage.online(true);
  signInPanel.hidden = true;
  lobbyHome.hidden = false;
  roomLobby.hidden = true;
  updateSignedInBars(user);
  setLobbyMessage(message);
}

function showRoomLobby() {
  window.Garage.online(true);
  signInPanel.hidden = true;
  lobbyHome.hidden = true;
  roomLobby.hidden = false;
  if (currentUser) updateSignedInBars(currentUser);

}

function returnToMenu() {
  window.Garage.online(false);
}

function restorePickers() {
  resetRoofs();
  window.Garage.clearLobby();

}

function closeRoomView(clearStorage = true) {
  latestRoomEpoch = closedRaceEpoch = -1;
  onlineRaceEpoch = 0;
  stopLobbyPolling();
  stopProgressSaver();
  closePeerConnections();
  onlineRaceStartGeneration++;
  onlineRaceStartPending = false;
  onlineRaceStartAttempted = false;
  pendingLeaderRaceClock = null;
  pendingReconnectClaim = false;
  startRacePending = false;
  readyPending = mapPending = conditionPending = lapsPending = false;
  carSync = null;
  realtimeSubscribed = false;
  currentRoomStatus = 'lobby';
  if (unsubscribeRoom) unsubscribeRoom();
  unsubscribeRoom = null;
  activeRoomCode = '';
  setActiveRoomContext('', currentUser?.id || '');
  if (publishPeerRetryTimer !== null) {
    clearTimeout(publishPeerRetryTimer);
    publishPeerRetryTimer = null;
  }
  peerIdPublished = false;
  if (onlineRaceActive) { gameUI.endOnlineRace(); onlineRaceActive = false; }
  if (clearStorage) {
    saveActiveRoomStorage('');
    clearRaceProgressStorage();
  }
  firstRoomUpdate = true;
  lastMapSent = '';
  roomPlayers = [];
  roomMessageBase = '';
  for (const state of peerWatch.values()) if (state.timer !== null) clearTimeout(state.timer);
  peerWatch.clear();
  renderRoomMessage();
  restorePickers();
}

function stopProgressSaver() {
  if (progressSaveTimer !== null) clearInterval(progressSaveTimer);
  progressSaveTimer = null;
}

function startProgressSaver(code) {
  stopProgressSaver();
  progressSaveTimer = setInterval(() => {
    if (!onlineRaceActive || activeRoomCode !== code) return;
    saveRaceProgressStorage(code);
    // Realtime can stay subscribed while missing the last finish. Reconcile
    // while waiting, then once more for times that arrived after race_ended.
    const ended = gameUI.isOnlineEndScreen();
    if (ended) stopProgressSaver();
    if (currentRoomStatus === 'racing' && (ended || gameUI.isOnlineSpectating())) void pollRoomState(code);
  }, 1000);
}

function stopLobbyPolling() {
  if (lobbyPollTimer !== null) clearInterval(lobbyPollTimer);
  lobbyPollTimer = null;
}

async function pollRoomState(code) {
  if (!code || code !== activeRoomCode || lobbyPollInFlight) return;
  lobbyPollInFlight = true;
  const gen = ++roomStateGeneration;
  try {
    const state = await fetchRoomState(code);
    if (gen === roomStateGeneration) renderRoomState(code, state);
  } catch (error) {
    if (gen === roomStateGeneration) renderRoomState(code, null, error);
  } finally {
    lobbyPollInFlight = false;
  }
}

function startLobbyPolling(code, intervalMs = 4000) {
  if (lobbyPollTimer !== null) return;
  lobbyPollTimer = setInterval(() => { void pollRoomState(code); }, intervalMs);
}

function updateLobbyActionButtons() {
  const readyBtn = $('readyBtn');
  const startBtn = $('startRaceBtn');
  const retryBtn = $('retryPeersBtn');
  const hint = $('startRaceHint');
  if (!readyBtn || !startBtn || !retryBtn || !hint) return;

  const me = roomPlayers.find(player => player.user_id === currentUser?.id);
  const myReady = Boolean(me?.ready);
  readyBtn.textContent = readyPending ? 'Syncing…' : myReady ? 'Not Ready' : 'Ready';
  readyBtn.classList.toggle('go', myReady && !readyPending);
  readyBtn.classList.toggle('sec', !myReady || readyPending);
  readyBtn.disabled = settingsPending() || incompatible(roomPlayers) || !activeRoomCode || readyPending || onlineRaceActive || onlineRaceStartPending || currentRoomStatus !== 'lobby';

  const localOpen = Boolean(peer?.open && !peer.destroyed);
  const anyUnconnected = !localOpen || roomPlayers.some(player => player.user_id !== currentUser?.id && !peerLinkOpen(player.user_id));
  retryBtn.hidden = !activeRoomCode || !anyUnconnected;

  if (!isLeader || onlineRaceActive || onlineRaceStartPending || currentRoomStatus !== 'lobby') {
    startBtn.hidden = true;
    hint.hidden = true;
    return;
  }
  const readiness = window.APEX_NET_CODEC.evaluateStartReadiness(
    roomPlayers,
    currentUser?.id,
    peerLinkOpen,
    localOpen,
    { readyPending, startPending: startRacePending, roomStatus: currentRoomStatus },
  );
  startBtn.hidden = false;
  startBtn.disabled = settingsPending() || incompatible(roomPlayers) || !readiness.canStart;
  hint.hidden = readiness.canStart;
  if (!readiness.canStart) hint.textContent = readiness.reason;
}

// Cosmetic only. The room roster is authoritative for eligibility. Never
// accept a previous session's open top for another driver or car.
let roofRoster = '';
const paintOwners=new Map();
const roofOwners = new Set();
// The profile is independent of the selected car. Use the same roster
// handshake as the other cosmetics, including on late joins and reconnect.
const roomBadges = new Map();
function driverBadge(player) {
  const saved = roomBadges.get(player.user_id);
  const profile = player.user_id === currentUser?.id ? Driver.profile :
    saved?.peer === player.peer_id ? saved : undefined;
  const icon = Paddock.badge(profile);
  icon.classList.toggle('pending', !profile);
  return icon;
}
function refreshDriverBadge(player) {
  const row = Array.from($('roomPlayers').children).find(li => li.dataset.userId === player.user_id);
  row?.querySelector('.badge')?.replaceWith(driverBadge(player));
}
function sendRoof(request = false) {
  if (!activeRoomCode || !realtimeSubscribed || !currentUser) return;
  const epoch = Math.max(0, latestRoomEpoch);
  const me = roomPlayers.find(p => p.user_id === currentUser.id);
  if (!me) return;
  // Attach the badge once, even when this car has both paint and roof options.
  const { icon, colour } = Driver.profile;
  let badge = currentRoomStatus === 'lobby' ? { peer: me.peer_id, icon, colour } : undefined;
  function send(t, options) {
    broadcastRoomControl({ t, epoch, phase: currentRoomStatus, badge, ...options });
    badge = undefined;
  }
  if (request) send('roof_request');
  if (me.car_id === gameUI.getSelectedCarId() && ApexDriver.paintable.has(me.car_id)) {
    send('paint', { car: me.car_id, paint: gameUI.getPaint() });
  }
  if (me.car_id === 'jesko' && gameUI.getSelectedCarId() === 'jesko') {
    send('roof', { car: 'jesko', open: gameUI.getOpenRoof() });
  }
  if (badge) send('badge');
}
function resetRoofs() {
  roomBadges.clear();
  for (const id of paintOwners.keys()) gameUI.setRemotePaint(id,null);
  paintOwners.clear();
  for (const id of roofOwners) gameUI.setRemoteRoof(id, null);
  roofOwners.clear();
  roofRoster = '';
}
function syncRoofs(players) {
  const signature = JSON.stringify([activeRoomCode, currentRoomStatus, latestRoomEpoch,
    ...players.map(p => [p.user_id, p.peer_id, p.car_id])]);
  if (signature === roofRoster) return;
  for (const [id, badge] of roomBadges) {
    if (!players.some(p => p.user_id === id && p.peer_id === badge.peer)) roomBadges.delete(id);
  }
  for (const [id,car] of paintOwners) {
    if (!players.some(p=>p.user_id===id&&p.car_id===car)) {
      paintOwners.delete(id);gameUI.setRemotePaint(id,null);
    }
  }
  for (const id of roofOwners) {
    if (!players.some(p => p.user_id === id && p.car_id === 'jesko')) {
      gameUI.setRemoteRoof(id, null);
      roofOwners.delete(id);
    }
  }
  roofRoster = signature;
  sendRoof(true);
}
window.addEventListener('apex-roof', () => {
  if (currentRoomStatus === 'lobby') sendRoof();
});
function receiveBadge({ userId, badge, phase, epoch }) {
  const { peer, icon, colour } = badge;
  const player = roomPlayers.find(p => p.user_id === userId && p.peer_id === peer);
  if (!player || currentRoomStatus !== 'lobby' || phase !== currentRoomStatus ||
      epoch !== Math.max(0, latestRoomEpoch) || !Number.isInteger(icon) ||
      icon < 0 || icon >= 20 || !ApexDriver.validPaint(colour)) return;
  const previous = roomBadges.get(userId);
  if (previous && previous.peer === peer && previous.icon === icon && previous.colour === colour) return;
  roomBadges.set(userId, { peer, icon, colour });
  refreshDriverBadge(player);
}
function handleRoomBroadcast(payload) {
  if (!payload || !activeRoomCode) return;
  if (payload.userId && payload.userId === currentUser?.id) return;
  if (payload.badge) receiveBadge(payload);
  if (payload.t === 'badge') return;
  if (payload.t === 'paint') {
    const player=roomPlayers.find(p=>p.user_id===payload.userId);
    if (player&&player.car_id===payload.car&&ApexDriver.paintable.has(payload.car)&&
        payload.epoch===Math.max(0,latestRoomEpoch)&&payload.phase===currentRoomStatus&&
        (payload.paint===null||ApexDriver.validPaint(payload.paint))) {
      paintOwners.set(player.user_id,payload.car);
      gameUI.setRemotePaint(player.user_id,payload.paint);
    }
    return;
  }
  if (payload.t === 'roof' || payload.t === 'roof_request') {
    const player = roomPlayers.find(p => p.user_id === payload.userId);
    if (!player || payload.epoch !== Math.max(0, latestRoomEpoch) || payload.phase !== currentRoomStatus) return;
    if (payload.t === 'roof_request') sendRoof();
    else if (payload.car === 'jesko' && player.car_id === 'jesko' && typeof payload.open === 'boolean') {
      roofOwners.add(player.user_id);
      gameUI.setRemoteRoof(player.user_id, payload.open);
    }
    return;
  }
  if (payload.t === 'ready' && payload.userId) {
    const player = roomPlayers.find(item => item.user_id === payload.userId);
    if (player) {
      player.ready = Boolean(payload.ready);
      renderPlayers({ leader_id: currentRoomLeaderId }, roomPlayers);
    }
    return;
  }
  if (payload.t === 'race_started') {
    if (!onlineRaceActive && !onlineRaceStartPending) {
      void pollRoomState(activeRoomCode);
    }
    return;
  }
  if (payload.t === 'paused' && payload.userId && typeof payload.paused === 'boolean') {
    const epoch = onlineRaceActive ? onlineRaceEpoch : Math.max(0, latestRoomEpoch);
    if (currentRoomStatus !== 'racing' || payload.epoch !== epoch ||
        !roomPlayers.some(p => p.user_id === payload.userId)) return;
    gameUI.setRemotePaused(payload.userId, payload.paused);
    const remote = debugRemote(payload.userId);
    if (remote) remote.paused = payload.paused;
    // The room does not replay events lost while disconnected. Only the
    // recovering client requests a reply, so responses never echo.
    if (payload.request === true && onlineRaceActive) gameUI.publishOnlinePause();
    return;
  }
  if (payload.t === 'finish' || payload.t === 'finish_timer' || payload.t === 'race_ended') {
    if (currentRoomStatus !== 'racing' || !roomPlayers.some(p => p.user_id === payload.userId)) return;
    if (payload.epoch == null) { void pollRoomState(activeRoomCode); return; }
    if (payload.epoch !== onlineRaceEpoch) return;
  }
  if (payload.t === 'finish' && payload.userId && Number.isFinite(payload.time)) {
    gameUI.receiveFinish(payload.userId, payload.time, payload.finishDeadlineMs, payload.serverNowMs);
    return;
  }
  if (payload.t === 'finish_timer' && Number.isFinite(payload.finishDeadlineMs)) {
    gameUI.setOnlineFinishDeadline?.(payload.finishDeadlineMs, payload.serverNowMs);
    return;
  }
  if (payload.t === 'reconnect_claim' && payload.userId) {
    clearDisconnectTimer(payload.userId);
    void clearPlayerDisconnected(payload.userId).catch(() => {});
    gameUI.resetRemoteSnapshots?.(payload.userId);
    reconcilePeerMesh(roomPlayers);
    return;
  }
  if (payload.t === 'race_ended') {
    // Read the finish times if this signal overtook a driver's finish.
    if (!gameUI.isOnlineEndScreen()) void pollRoomState(activeRoomCode);
  }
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
    let raceClock = null;
    if (
      pendingLeaderRaceClock &&
      pendingLeaderRaceClock.code === code &&
      (!room.race_epoch || pendingLeaderRaceClock.raceClock.raceEpoch === room.race_epoch)
    ) {
      raceClock = pendingLeaderRaceClock.raceClock;
    }
    pendingLeaderRaceClock = null;
    if (!raceClock) raceClock = await getRaceClock();
    if (generation !== onlineRaceStartGeneration || code !== activeRoomCode) return;

    onlineClockOffsetMs = Number.isFinite(raceClock.clockOffsetMs) ? raceClock.clockOffsetMs : 0;
    onlineRaceEpoch = raceClock.raceEpoch || room.race_epoch || 0;
    saveActiveRoomStorage(code, onlineRaceEpoch);
    const savedProgress = readRaceProgressStorage(code, onlineRaceEpoch);
    const isReconnect = Boolean(savedProgress) || raceClock.startAtPerf <= performance.now();
    if (window.APEX_MULTIPLAYER_DEBUG) {
      window.APEX_MULTIPLAYER_DEBUG.clockOffsetMs = Math.round(raceClock.clockOffsetMs);
      window.APEX_MULTIPLAYER_DEBUG.clockRttMs = Math.round(raceClock.roundTripMs);
    }
    const started = await gameUI.loadOnlineGrid(() => {
      if (generation !== onlineRaceStartGeneration || code !== activeRoomCode) return false;
      return gameUI.startOnlineRace(
        room.map_id,
        room.race_seed,
        players,
        currentUser.id,
        room.leader_id,
        raceClock.startAtPerf,
        {
          reconnect: isReconnect,
          savedProgress,
          finishDeadlinePerf: raceClock.finishDeadlinePerf,
          raceEpoch: onlineRaceEpoch,
          lapCount: room.lap_count,
          condition: room.condition || 'sunny',
          clockOffsetMs: onlineClockOffsetMs,
        },
      );
    });
    if (generation !== onlineRaceStartGeneration || code !== activeRoomCode) return;
    onlineRaceActive = Boolean(started);
    if (onlineRaceActive) {
      startProgressSaver(code);
      if (isReconnect) void pollRoomState(code);
      gameUI.publishOnlinePause(isReconnect);
      if (isReconnect) {
        if (realtimeSubscribed) broadcastRoomControl({ t: 'reconnect_claim' });
        else pendingReconnectClaim = true;
      }
      setRoomMessage('The race has started.');
    } else {
      onlineRaceStartAttempted = false;
      setRoomMessage('Could not initialize the online race.');
    }
  } catch (error) {
    if (generation === onlineRaceStartGeneration && code === activeRoomCode) {
      onlineRaceStartAttempted = false;
      setRoomMessage(friendlyError(error));
      setTimeout(() => {
        if (code === activeRoomCode && currentRoomStatus === 'racing' && !onlineRaceActive && !onlineRaceStartPending) {
          void pollRoomState(code);
        }
      }, 1500);
    }
  } finally {
    onlineRaceStartPending = false;
    updateLobbyActionButtons();
  }
}

function renderPlayers(room, players) {
  const list = $('roomPlayers');
  const previous = document.activeElement?.closest('.previewCar')?.closest('li')?.dataset.userId;
  list.replaceChildren();
  const leaderId = room?.leader_id;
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
      name.className = 'driverInfo';
      const car = document.createElement('small');
      car.textContent = gameUI.getCarName(player.car_id);
      const preview = document.createElement('button');
      preview.type = 'button';
      preview.className = 'previewCar';
      preview.title = 'Inspect ' + name.textContent + ' / ' + car.textContent;
      preview.setAttribute('aria-label', preview.title);
      preview.onclick = () => window.Garage.inspect(player.user_id);
      const picture = document.createElement('canvas');
      picture.width = 160;
      picture.height = 72;
      picture.dataset.carId = player.car_id;
      preview.append(picture);
      name.append(car);
      row.append(dot, preview, driverBadge(player), name);
      if (leaderId && player.user_id === leaderId) {
        const crown = document.createElement('span');
        crown.textContent = '♛';
        crown.title = 'Room leader';
        crown.setAttribute('aria-label', 'Room leader');
        row.append(crown);
      }
      const badge = document.createElement('span');
      badge.className = 'ready-pill';
      if (player.dnf) {
        badge.classList.add('dnf');
        badge.textContent = 'DNF';
      } else if (player.finish_time_ms != null) {
        badge.classList.add('ready');
        badge.textContent = 'Finished';
      } else if (player.ready) {
        badge.classList.add('ready');
        badge.textContent = 'Ready';
      } else {
        badge.textContent = 'Not Ready';
      }
      row.append(badge);
      if (isLeader && currentRoomStatus === 'lobby' && player.user_id !== currentUser?.id) {
        const kickBtn = document.createElement('button');
        kickBtn.type = 'button';
        kickBtn.className = 'kick-btn';
        kickBtn.textContent = 'Remove';
        kickBtn.title = `Remove ${player.display_name || 'Racer'} from lobby`;
        kickBtn.addEventListener('click', async () => {
          kickBtn.disabled = true;
          try {
            await kickLobbyPlayer(player.user_id);
            await pollRoomState(activeRoomCode);
          } catch (error) {
            kickBtn.disabled = false;
            setRoomMessage(friendlyError(error));
          }
        });
        row.append(kickBtn);
      }
    }
    list.append(row);
    if (previous && previous === row.dataset.userId) row.querySelector('.previewCar').focus({preventScroll:true});
  }
  if (currentRoomStatus === 'lobby') window.Garage.updateLobby(players, currentUser?.id);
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
    showLobbyHome(currentUser, 'This room is no longer available (it closed or you were removed).');
    return;
  }

  const { room, players } = state;
  if (!acceptRoomEpoch(room)) return;
  currentRoomStatus = room.status;
  if (!realtimeSubscribed) startLobbyPolling(code, 4000);
  else stopLobbyPolling();

  currentRoomLeaderId = room.leader_id;
  isLeader = room.leader_id === currentUser?.id;

  const amMember = players.some(player => player.user_id === currentUser?.id);
  if (!amMember) {
    closeRoomView();
    showLobbyHome(currentUser, 'You were removed from the lobby.');
    return;
  }

  reconcilePeerMesh(players);
  $('roomCode').textContent = String(room.code).trim();
  const lapCount = Number.isInteger(room.lap_count) && room.lap_count >= 1 && room.lap_count <= 50 ? room.lap_count : 3;
  if (!conditionPending) $('roomCondition').value = room.condition || 'sunny';
  $('roomCondition').disabled = conditionPending || !isLeader || room.status !== 'lobby';
  if (!lapsPending && (document.activeElement !== $('roomLapCount') || !isLeader)) $('roomLapCount').value = String(lapCount);
  lockLapControl(lapsPending || !isLeader || room.status !== 'lobby');
  $('roomMapName').textContent = gameUI.getMapName(room.map_id).split(',')[0];
  $('roomOutline').src = 'assets/' + room.map_id + '.svg';
  $('roomCircuit').disabled = !isLeader || room.status !== 'lobby' || mapPending;
  $('roomCircuit').title = isLeader ? 'Choose circuit' : 'The host chooses the circuit';
  // The live race HUD has its own standings. Rebuilding the hidden garage
  // allocates up to eight canvas previews on every room notification.
  if (!onlineRaceActive || room.status !== 'racing') renderPlayers(room, players);

  if (firstRoomUpdate) {
    const me = players.find(player => player.user_id === currentUser?.id);
    if (me && me.car_id !== gameUI.getSelectedCarId()) gameUI.selectCarId(me.car_id);
    firstRoomUpdate = false;
  }
  syncRoofs(players);
  if (!mapPending && isLeader && room.status === 'lobby' && room.map_id !== gameUI.getSelectedMapId()) {
    gameUI.selectMapId(room.map_id);
  }
  if (room.status === 'racing') {
    if (!$('paintShop').hidden) window.Garage.closePanel();
    if (!$('picker').hidden) $('closePicker').click();
    if (incompatible(players)) { setRoomMessage(VERSION_WARNING); return; }
    if (claimOnlineRaceStart(room.status)) {
      const generation = onlineRaceStartGeneration;
      void startOnlineRaceAfterPeers(code, room, sortRoomPlayers(players), generation);
    } else if (onlineRaceActive) {
      gameUI.setOnlineLeader(isLeader);
      const serverNowApprox = Date.now() + onlineClockOffsetMs;
      const deadlinePerf = room.finish_deadline
        ? performance.now() + Math.max(0, Date.parse(room.finish_deadline) - serverNowApprox)
        : null;
      gameUI.syncRoomFinishState?.(players, deadlinePerf, false);
    }
  } else if (onlineRaceActive && gameUI.isOnlineSpectating()) {
    // Another driver already returned the room to the lobby. Keep this
    // driver's standings visible until they choose a destination.
    gameUI.syncRoomFinishState(null, null, true);
  } else if (!gameUI.isOnlineEndScreen?.()) {
    onlineRaceStartGeneration++;
    onlineRaceStartPending = false;
    onlineRaceStartAttempted = false;
    pendingLeaderRaceClock = null;
    pendingReconnectClaim = false;
    stopProgressSaver();
    clearRaceProgressStorage();
    if (onlineRaceActive) { gameUI.endOnlineRace(); onlineRaceActive = false; }
    if (roomLobby.hidden || onlineScreen.hidden) showRoomLobby();
  }
  if (!mapPending) lastMapSent = room.map_id;
  if (room.status !== 'racing' && !startRacePending) setRoomMessage('');
  else if (onlineRaceActive) setRoomMessage('The race has started.');
  else if (onlineRaceStartPending) setRoomMessage('Waiting for the shared start time…');
  updateLobbyActionButtons();
}

async function openRoom(code) {
  const roomCode = String(code).trim();
  if (activeRoomCode && activeRoomCode !== roomCode) closeRoomView(false);
  else if (unsubscribeRoom) {
    unsubscribeRoom();
    unsubscribeRoom = null;
  }
  activeRoomCode = roomCode;
  currentRoomStatus = 'lobby';
  setActiveRoomContext(roomCode, currentUser?.id || '');
  saveActiveRoomStorage(roomCode, onlineRaceEpoch);
  firstRoomUpdate = true;
  lastMapSent = '';
  roomPlayers = [];
  realtimeSubscribed = false;
  $('roomCode').textContent = roomCode;
  setRoomMessage('Connecting to the lobby…');
  showRoomLobby();
  unsubscribeRoom = subscribeRoom(
    roomCode,
    (state, error) => {
      roomStateGeneration++;
      renderRoomState(roomCode, state, error);
    },
    handleRoomBroadcast,
    status => {
      realtimeSubscribed = status === 'SUBSCRIBED';
      if (realtimeSubscribed) {
        roofRoster = '';
        stopLobbyPolling();
        if (onlineRaceActive && activeRoomCode === roomCode) gameUI.publishOnlinePause(true);
        if (pendingReconnectClaim && onlineRaceActive && activeRoomCode === roomCode) {
          pendingReconnectClaim = false;
          broadcastRoomControl({ t: 'reconnect_claim' });
        }
      } else if (activeRoomCode === roomCode) {
        startLobbyPolling(roomCode, 4000);
      }
    },
  );
  try {
    renderRoomState(roomCode, await fetchRoomState(roomCode));
  } catch (error) {
    setRoomMessage(friendlyError(error));
  }
}

async function attemptReconnectSavedRoom(user) {
  if (autoRejoinInFlight) return autoRejoinPromise;
  const saved = readActiveRoomStorage();
  if (!saved?.code || activeRoomCode || !user) return false;
  autoRejoinInFlight = true;
  autoRejoinPromise = (async () => {
    try {
      void ensurePeer();
      await joinRoom(saved.code, playerName(user), gameUI.getSelectedCarId());
      await publishPeerId();
      await openRoom(saved.code);
      return true;
    } catch (_) {
      saveActiveRoomStorage('');
      clearRaceProgressStorage();
      return false;
    } finally {
      autoRejoinInFlight = false;
    }
  })();
  return autoRejoinPromise;
}

if (window.APEX_MULTIPLAYER_NET) {
  window.APEX_MULTIPLAYER_NET.backToLobbyFromEnd = async () => {
    const code = activeRoomCode, epoch = onlineRaceEpoch;
    const button = $('backToLobbyBtn'), message = $('endMessage');
    if (!code || button.disabled) return;
    const current = () => code === activeRoomCode && epoch === onlineRaceEpoch && onlineRaceActive;
    button.disabled = true;
    message.hidden = true;
    try {
      // The final broadcast may arrive just before record_finish commits.
      // return_to_lobby already applies the server's DNF deadline.
      for (let attempt = 0; current(); attempt++) {
        try {
          await returnToLobby();
          break;
        } catch (error) {
          if (attempt >= 3 || !/race still in progress/i.test(error?.message)) throw error;
          await new Promise(resolve => setTimeout(resolve, 400 * (attempt + 1)));
        }
      }
      if (!current()) return;
      closedRaceEpoch = Math.max(closedRaceEpoch, epoch);
    } catch (error) {
      if (current()) {
        message.textContent = friendlyError(error);
        message.hidden = false;
        void pollRoomState(code);
      }
      return;
    } finally {
      button.disabled = false;
    }
    onlineRaceStartGeneration++;
    onlineRaceStartPending = false;
    onlineRaceStartAttempted = false;
    pendingLeaderRaceClock = null;
    pendingReconnectClaim = false;
    stopProgressSaver();
    clearRaceProgressStorage();
    if (onlineRaceActive) { gameUI.endOnlineRace(); onlineRaceActive = false; }
    if (activeRoomCode) {
      showRoomLobby();
      await pollRoomState(code);
    } else {
      showLobbyHome(currentUser);
    }
  };
  window.APEX_MULTIPLAYER_NET.leaveAndClose = async () => {
    try { await leaveRoom(); } catch (_) {}
    closeRoomView(true);
    if (currentUser) showLobbyHome(currentUser);
    else showSignIn();
  };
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

window.addEventListener('apex-lap-state',()=>saveRaceProgressStorage(activeRoomCode));
Paddock.connect({signInGoogle,signOut,driverRpc});
let lastIdentity='';
window.addEventListener('apex-driver',()=>{
  if(!currentUser)return;
  const key=[currentUser.id,gameUI.getSelectedCarId(),gameUI.getPaint(),Driver.profile.icon,Driver.profile.colour,playerName(currentUser)].join('/');
  if(lastIdentity===key)return;
  lastIdentity=key;
  updateSignedInBars(currentUser);
  if(activeRoomCode){
    const me=roomPlayers.find(p=>p.user_id===currentUser.id);
    if(me)refreshDriverBadge(me);
    sendRoof();
  }
});
onAuth((user, event, session) => {
  currentUser = user;
  Paddock.session(user);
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
  if (activeRoomCode) void ensurePeer();
  let continueToLobby = false;
  try {
    continueToLobby = sessionStorage.getItem('apexOnlineSignIn') === '1';
    if (continueToLobby) sessionStorage.removeItem('apexOnlineSignIn');
  } catch (_) {}
  if (!autoRejoinAttempted && readActiveRoomStorage()?.code) {
    autoRejoinAttempted = true;
    void attemptReconnectSavedRoom(user).then(rejoined => {
      if (!rejoined && continueToLobby) showLobbyHome(user);
    });
    return;
  }
  if (continueToLobby) showLobbyHome(user);
});

onlineButton.addEventListener('click', async () => {
  $('onlineError').textContent = '';
  try {
    currentUser = await getUser();
    if (currentUser) {
      void ensurePeer();
      autoRejoinAttempted = true;
      if (await attemptReconnectSavedRoom(currentUser)) return;
      showLobbyHome(currentUser);
    } else showSignIn();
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
  void ensurePeer();
  setLobbyMessage('Creating room…');
  const code = await createRoom(playerName(currentUser), gameUI.getSelectedCarId(), gameUI.getSelectedMapId());
  await publishPeerId();
  await openRoom(code);
}));

$('roomCodeInput').addEventListener('input', event => {
  event.target.value = event.target.value.replace(/\D/g, '').slice(0, 4);
  $('joinRoomBtn').disabled = !isValidRoomCode(event.target.value) || operationPending;
});

$('joinForm').addEventListener('submit', event => event.preventDefault());
$('joinRoomBtn').addEventListener('click', () => runRoomAction(async () => {
  gameUI.prepareOnlineControls();
  const code = $('roomCodeInput').value;
  if (!isValidRoomCode(code)) return;
  currentUser = await getUser();
  if (!currentUser) { showSignIn(); return; }
  void ensurePeer();
  setLobbyMessage('Joining room…');
  await joinRoom(code, playerName(currentUser), gameUI.getSelectedCarId());
  await publishPeerId();
  await openRoom(code);
}));

$('copyRoom').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('roomCode').textContent);
    setRoomMessage('Room code copied.');
  } catch {
    setRoomMessage('Room code ' + $('roomCode').textContent);
  }
});

// Serialize changes. If the driver scrolls while a write is in flight, send
// only the latest selection next. A late response cannot revert a newer car.
carList.addEventListener('click', async event => {
  if (!activeRoomCode || currentRoomStatus !== 'lobby' || !event.target.closest('button')) return;
  window.Garage.inspect(currentUser.id);
  if (carSync) return;
  const request = carSync = { code: activeRoomCode };
  updateLobbyActionButtons();
  try {
    let sent;
    do {
      sent = gameUI.getSelectedCarId();
      await updateMe(sent);
      if (carSync !== request || currentRoomStatus !== 'lobby') return;
    } while (sent !== gameUI.getSelectedCarId());
    await pollRoomState(request.code);
  } catch (error) {
    if (carSync !== request) return;
    const me = roomPlayers.find(p => p.user_id === currentUser.id);
    if (me) gameUI.selectCarId(me.car_id);
    setRoomMessage(friendlyError(error));
  } finally {
    if (carSync === request) {
      carSync = null;
      updateLobbyActionButtons();
    }
  }
});

mapList.addEventListener('click', async event => {
  if (!activeRoomCode || !isLeader || mapPending || currentRoomStatus !== 'lobby' || !event.target.closest('button')) return;
  const mapId = gameUI.getSelectedMapId();
  if (mapId === lastMapSent) return;
  const code = activeRoomCode;
  mapPending = $('roomCircuit').disabled = true;
  updateLobbyActionButtons();
  try {
    await setMap(mapId);
    if (activeRoomCode === code) lastMapSent = mapId;
  } catch (error) {
    gameUI.selectMapId(lastMapSent);
    setRoomMessage(friendlyError(error));
  } finally {
    if (activeRoomCode === code) {
      mapPending = false;
      $('roomCircuit').disabled = !isLeader || currentRoomStatus !== 'lobby';
      updateLobbyActionButtons();
      void pollRoomState(code);
    }
  }
});

$('readyBtn').addEventListener('click', async () => {
  if (!activeRoomCode || !currentUser || readyPending || onlineRaceActive || onlineRaceStartPending || currentRoomStatus !== 'lobby') return;
  const me = roomPlayers.find(player => player.user_id === currentUser.id);
  const nextReady = !me?.ready;
  if (nextReady) gameUI.prepareOnlineControls();
  readyPending = true;
  updateLobbyActionButtons();
  try {
    // Build the agreed route before advertising readiness. Both players get
    // the shared countdown even if one device takes several seconds to load.
    if (nextReady && lastMapSent) {
      const code = activeRoomCode;
      const map = lastMapSent, condition = $('roomCondition').value;
      await gameUI.prepareOnlineMap(map,roomPlayers);
      if (code !== activeRoomCode || currentRoomStatus !== 'lobby') return;
      if (map !== lastMapSent || condition !== $('roomCondition').value) {
        setRoomMessage('Race settings changed. Check the new settings and ready up again.');
        return;
      }
    }
    const confirmed = await setReady(nextReady);
    const confirmedReady = confirmed ? Boolean(confirmed.ready) : nextReady;
    if (me) me.ready = confirmedReady;
    broadcastRoomControl({ t: 'ready', ready: confirmedReady });
    void pollRoomState(activeRoomCode);
  } catch (error) {
    setRoomMessage(friendlyError(error));
    void pollRoomState(activeRoomCode);
  } finally {
    readyPending = false;
    renderPlayers({ leader_id: currentRoomLeaderId }, roomPlayers);
  }
});

$('retryPeersBtn').addEventListener('click', async () => {
  if (!activeRoomCode || !currentUser) return;
  setRoomMessage('Retrying peer connections…');
  if (!peer || peer.destroyed) {
    await ensurePeer();
  } else if (peer.disconnected) {
    try { peer.reconnect(); } catch (_) { destroyPeer(); await ensurePeer(); }
  } else if (localPeerId && !peerIdPublished) {
    await publishPeerId();
  }
  for (const player of roomPlayers) {
    if (player.user_id === currentUser.id) continue;
    const state = peerWatch.get(player.user_id);
    if (state) { state.failed = false; state.warning = ''; }
    const entry = peerLinks.get(player.user_id);
    if (entry && !entry.fast?.open) {
      closePeerLink(player.user_id);
    }
  }
  reconcilePeerMesh(roomPlayers);
});

$('startRaceBtn').addEventListener('click', async () => {
  const readiness = window.APEX_NET_CODEC.evaluateStartReadiness(
    roomPlayers,
    currentUser?.id,
    peerLinkOpen,
    Boolean(peer?.open && !peer.destroyed),
    { readyPending, startPending: startRacePending, roomStatus: currentRoomStatus },
  );
  if (settingsPending() || !activeRoomCode || !isLeader || incompatible(roomPlayers) || !readiness.canStart) return;
  gameUI.prepareOnlineControls();
  startRacePending = true;
  updateLobbyActionButtons();
  setRoomMessage('Starting race…');
  try {
    const code = activeRoomCode;
    const raceClock = await startRace();
    if (code === activeRoomCode) {
      pendingLeaderRaceClock = { code, raceClock };
      broadcastRoomControl({ t: 'race_started', raceEpoch: raceClock.raceEpoch }, code);
      void pollRoomState(code);
    }
  } catch (error) {
    pendingLeaderRaceClock = null;
    setRoomMessage(friendlyError(error));
    void pollRoomState(activeRoomCode);
  } finally {
    startRacePending = false;
    updateLobbyActionButtons();
  }
});

$('leaveRoomBtn').addEventListener('click', async () => {
  $('leaveRoomBtn').disabled = true;
  setRoomMessage('Leaving lobby…');
  try {
    await leaveRoom();
    closeRoomView(true);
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

$('roomCondition').addEventListener('change', async event => {
  const select = event.currentTarget;
  if (!isLeader || currentRoomStatus !== 'lobby' || conditionPending) return;
  conditionPending = select.disabled = true;
  updateLobbyActionButtons();
  try {
    await setRaceCondition(select.value);
  } catch (error) {
    setRoomMessage(friendlyError(error));
  } finally {
    conditionPending = false;
    updateLobbyActionButtons();
    if (activeRoomCode) void pollRoomState(activeRoomCode);
  }
});

function lockLapControl(disabled) {
  const input = $('roomLapCount');
  input.disabled = input.previousElementSibling.disabled = input.nextElementSibling.disabled = disabled;
}

$('roomLapCount').addEventListener('change', async event => {
  const select = event.currentTarget;
  const lapCount = Number(select.value);
  lapsPending = true;
  lockLapControl(true);
  updateLobbyActionButtons();
  setRoomMessage('Updating race laps…');
  try {
    await setRaceLaps(lapCount);
    setRoomMessage('');
  } catch (error) {
    setRoomMessage(friendlyError(error));
    void pollRoomState(activeRoomCode);
  } finally {
    lapsPending = false;
    updateLobbyActionButtons();
    lockLapControl(!isLeader || currentRoomStatus !== 'lobby');
  }
});

document.addEventListener('visibilitychange', () => {
  if (activeRoomCode) gameUI.publishOnlinePause();
});
