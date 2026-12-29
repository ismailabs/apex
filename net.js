const SUPABASE_URL = 'https://risraghcgwcokqqrqkkx.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_f6XZ8C5EEbPRsqQxsxMMTA_CvEt8FsC';

if (!window.supabase?.createClient) {
  throw new Error('Supabase JS did not load. Check your internet connection and reload.');
}

const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
});

export async function driverRpc(name, args={}) {
  const {data,error} = await client.rpc(name,args);
  if(error)throw error;
  return data;
}

const roomSubscriptions = new Set();
const roomChannels = new Map();
let activeCode = '';
let activeUserId = '';
let iceCache = null;

export const DEFAULT_ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

export async function fetchTurnIceServers(forceRefresh = false) {
  if (!forceRefresh && iceCache && Date.now() < iceCache.expiresAt) {
    return iceCache.value;
  }
  try {
    const { data: sessionData } = await client.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (!token) {
      return { iceServers: DEFAULT_ICE_SERVERS, hasTurn: false, provider: 'stun-only' };
    }
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 4500) : null;
    try {
      const resp = await fetch(`${SUPABASE_URL}/functions/v1/turn-credentials`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          apikey: SUPABASE_PUBLISHABLE_KEY,
          'Content-Type': 'application/json',
        },
        body: '{}',
        signal: controller?.signal,
      });
      if (!resp.ok) throw new Error(`ICE config HTTP ${resp.status}`);
      const payload = await resp.json();
      const servers = Array.isArray(payload?.iceServers) && payload.iceServers.length
        ? payload.iceServers
        : DEFAULT_ICE_SERVERS;
      const ttlMs = Math.max(60, Number(payload?.ttlSeconds) || 300) * 1000;
      const value = {
        iceServers: servers,
        hasTurn: Boolean(payload?.hasTurn),
        provider: String(payload?.provider || 'stun-only'),
        warning: payload?.warning || '',
      };
      iceCache = { value, expiresAt: Date.now() + Math.max(30_000, ttlMs - 30_000) };
      return value;
    } finally {
      if (timer != null) clearTimeout(timer);
    }
  } catch (error) {
    return {
      iceServers: DEFAULT_ICE_SERVERS,
      hasTurn: false,
      provider: 'stun-fallback',
      warning: error?.message || 'ICE lookup failed',
    };
  }
}

export async function signInGoogle() {
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: location.origin },
  });
  if (error) throw error;
}

export async function signOut() {
  const { error } = await client.auth.signOut();
  if (error) throw error;
}

export async function getUser() {
  const { data, error } = await client.auth.getSession();
  if (error) throw error;
  return data.session?.user ?? null;
}

export function onAuth(cb) {
  const { data } = client.auth.onAuthStateChange((event, session) => {
    cb(session?.user ?? null, event, session);
  });
  return () => data.subscription.unsubscribe();
}

export async function setRealtimeAuth(accessToken) {
  if (!accessToken) return;
  await client.realtime.setAuth(accessToken);
  for (const subscription of roomSubscriptions) subscription.resubscribeIfNeeded?.();
}

export async function createRoom(name, car, map) {
  const { data, error } = await client.rpc('create_room', {
    p_name: name,
    p_car: car,
    p_map: map,
  });
  if (error) throw error;
  return String(data).trim();
}

export async function joinRoom(code, name, car) {
  const { error } = await client.rpc('join_room', {
    p_code: code,
    p_name: name,
    p_car: car,
  });
  if (error) throw error;
}

export async function leaveRoom() {
  const { error } = await client.rpc('leave_room');
  if (error) throw error;
}

export async function updateMe(car = null, peer = null) {
  const { error } = await client.rpc('update_me', { p_car: car, p_peer: peer });
  if (error) throw error;
}

export async function setMap(map) {
  const { error } = await client.rpc('set_map', { p_map: map });
  if (error) throw error;
}

export async function setRaceCondition(condition) {
  const { error } = await client.rpc('set_race_condition', { p_condition: condition });
  if (error) throw error;
}

export async function setRaceLaps(lapCount) {
  if (!Number.isInteger(lapCount) || lapCount < 1 || lapCount > 20) {
    throw new RangeError('Lap count must be between 1 and 20.');
  }
  const { error } = await client.rpc('set_race_laps', { p_lap_count: lapCount });
  if (error) throw error;
}

export async function setReady(ready) {
  const { data, error } = await client.rpc('set_ready', { p_ready: !!ready });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  return row ? { userId: row.user_id, ready: Boolean(row.ready) } : { ready: !!ready };
}

export async function kickLobbyPlayer(targetUserId) {
  if (!targetUserId) return;
  const { error } = await client.rpc('kick_lobby_player', { p_target_user_id: targetUserId });
  if (error) throw error;
}

export async function clearPlayerDisconnected(targetUserId) {
  if (!targetUserId) return;
  const { error } = await client.rpc('clear_player_disconnected', { p_target_user_id: targetUserId });
  if (error) throw error;
}

export async function recordFinish(finishMs) {
  const perfBefore = performance.now();
  const { data, error } = await client.rpc('record_finish', {
    p_finish_ms: Math.max(0, Math.round(finishMs)),
  });
  const perfAfter = performance.now();
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  const serverNowMs = Date.parse(row?.server_now);
  const deadlineMs = Date.parse(row?.finish_deadline);
  const perfMidpoint = (perfBefore + perfAfter) / 2;
  return {
    allDone: Boolean(row?.all_done),
    serverNowMs: Number.isFinite(serverNowMs) ? serverNowMs : null,
    finishDeadlineMs: Number.isFinite(deadlineMs) ? deadlineMs : null,
    finishDeadlinePerf: Number.isFinite(serverNowMs) && Number.isFinite(deadlineMs)
      ? perfMidpoint + (deadlineMs - serverNowMs)
      : null,
  };
}

export async function reportPlayerDisconnected(targetUserId) {
  if (!targetUserId) return;
  const { error } = await client.rpc('report_player_disconnected', { p_target_user_id: targetUserId });
  if (error) throw error;
}

export async function finalizeDnf(targetUserId = null) {
  const { data, error } = await client.rpc('finalize_dnf', { p_target_user_id: targetUserId || null });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  return { allDone: Boolean(row?.all_done) };
}

export async function returnToLobby() {
  const { error } = await client.rpc('return_to_lobby');
  if (error) throw error;
}

async function getRaceClockFromRpc(rpcName) {
  const perfBefore = performance.now();
  const localBefore = Date.now();
  const { data, error } = await client.rpc(rpcName);
  const localAfter = Date.now();
  const perfAfter = performance.now();
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  const serverNowMs = Date.parse(row?.server_now);
  const startAtMs = Date.parse(row?.start_at);
  const deadlineMs = row?.finish_deadline ? Date.parse(row.finish_deadline) : NaN;
  if (!Number.isFinite(serverNowMs) || !Number.isFinite(startAtMs)) throw new Error('The server did not return the shared race start time.');
  const perfMidpoint = (perfBefore + perfAfter) / 2;
  return {
    startAtPerf: perfMidpoint + (startAtMs - serverNowMs),
    finishDeadlinePerf: Number.isFinite(deadlineMs) ? perfMidpoint + (deadlineMs - serverNowMs) : null,
    clockOffsetMs: serverNowMs - (localBefore + localAfter) / 2,
    roundTripMs: perfAfter - perfBefore,
    serverNowMs,
    startAtMs,
    raceEpoch: Number.isFinite(row?.race_epoch) ? row.race_epoch : 0,
  };
}

export async function startRace() {
  return getRaceClockFromRpc('start_race');
}

export async function getRaceClock() {
  return getRaceClockFromRpc('get_race_clock');
}

export async function endRace() {
  return returnToLobby();
}

export function setActiveRoomContext(code, userId) {
  activeCode = code || '';
  activeUserId = userId || '';
}

export function broadcastRoomControl(payload, code = activeCode) {
  if (!code || !payload) return;
  const channel = roomChannels.get(code);
  if (!channel) return;
  const message = activeUserId && !payload.userId ? { ...payload, userId: activeUserId } : payload;
  void channel.send({
    type: 'broadcast',
    event: 'ctrl',
    payload: message,
  }).catch(() => {});
}

const snapshotBytes = (window.APEX_NET_CODEC?.SNAPSHOT_SIZE || 9) * Float32Array.BYTES_PER_ELEMENT;
const sendPool = Array.from({ length: 8 }, () => new Uint8Array(snapshotBytes));
let sendPoolIdx = 0, sourceBytes;
let fallbackSendTick = 0;
const rateController = window.APEX_NET_CODEC?.createAdaptiveRateController
  ? window.APEX_NET_CODEC.createAdaptiveRateController({ bufferDropBytes: snapshotBytes*8, bufferWarnBytes: snapshotBytes*4 })
  : null;

function copySnapshotToPool(buffer) {
  const dst = sendPool[sendPoolIdx];
  sendPoolIdx = (sendPoolIdx + 1) & 7;
  // The physics loop reuses its nine-float packet. Reuse the byte view too.
  if (buffer instanceof Uint8Array) {
    dst.set(buffer.byteLength <= snapshotBytes ? buffer : buffer.subarray(0, snapshotBytes));
  } else {
    if (sourceBytes?.buffer !== buffer) sourceBytes = new Uint8Array(buffer, 0, Math.min(snapshotBytes, buffer.byteLength));
    dst.set(sourceBytes);
  }
  return dst.buffer;
}

const fastSend = (userId, packetBuffer, now) => {
  const entry = window.APEX_MULTIPLAYER_NET?.links?.get(userId);
  const connection = entry?.fast;
  const dc = connection?.dataChannel;
  if (!connection?.open || !dc || dc.readyState !== 'open') return;
  const buffered = dc.bufferedAmount || 0;
  const debug = window.APEX_MULTIPLAYER_DEBUG;
  // This channel carries only fixed-size raw snapshots. Limit the unsent
  // history to 8, 4 or 2 positions (about 67 ms at the selected cadence).
  // Never wait for a slow peer. The next eligible tick has fresher data.
  const dropLimit = buffered && rateController
    ? Math.min(rateController.bufferDropBytes, snapshotBytes*Math.ceil(rateController.getEffectiveHz(userId)/15))
    : snapshotBytes*8;
  if (buffered + snapshotBytes > dropLimit) {
    rateController?.recordDrop(userId, now, buffered);
    if (debug) {
      debug.packetsDropped = (debug.packetsDropped || 0) + 1;
      const remote = debug.remotes[userId];
      if (remote) {
        remote.dropped = (remote.dropped || 0) + 1;
        remote.bufferedAmount = buffered;
        remote.targetHz = rateController?.getEffectiveHz(userId) || 120;
      }
    }
    return;
  }
  try {
    connection.send(packetBuffer);
    if (debug) {
      debug.packetsSent++;
      debug.bytesSent = (debug.bytesSent || 0) + packetBuffer.byteLength;
      const remote = debug.remotes[userId] || (debug.remotes[userId] = {
        sent: 0, received: 0, rejected: 0, dropped: 0, bytesSent: 0, bytesReceived: 0, lastSnapshotAt: 0,
        txPerSecond: 0, rxPerSecond: 0, rejectPerSecond: 0, txKBps: 0, rxKBps: 0,
        connOpen: Boolean(connection.open), ice: '—', candidate: '—',
        targetHz: rateController?.getEffectiveHz(userId) || 120, bufferedAmount: buffered,
      });
      remote.sent++;
      remote.bytesSent = (remote.bytesSent || 0) + packetBuffer.byteLength;
      remote.bufferedAmount = buffered;
      remote.targetHz = rateController?.getEffectiveHz(userId) || 120;
      remote.connOpen = Boolean(connection.open);
    }
  } catch (_) {
    rateController?.recordDrop(userId, now, buffered);
  }
};

window.APEX_MULTIPLAYER_NET = {
  links: new Map(),
  rateController,
  endRace,
  setRaceLaps,
  setRaceCondition,
  returnToLobby,
  recordFinish,
  reportPlayerDisconnected,
  finalizeDnf,
  broadcastControl: broadcastRoomControl,
  setRateMode(mode) {
    rateController?.setMode(mode);
  },
  setGlobalMaxHz(hz) {
    rateController?.setGlobalMaxHz(hz);
    if (window.APEX_MULTIPLAYER_DEBUG) window.APEX_MULTIPLAYER_DEBUG.globalMaxHz = rateController?.getGlobalMaxHz() || 120;
  },
  updatePeerNetworkStats(userId, metrics, now = performance.now()) {
    rateController?.updatePeerMetrics(userId, metrics, now);
    const remote = window.APEX_MULTIPLAYER_DEBUG?.remotes?.[userId];
    if (remote && rateController) {
      remote.targetHz = rateController.getEffectiveHz(userId);
      if (Number.isFinite(metrics?.bufferedAmount)) remote.bufferedAmount = metrics.bufferedAmount;
    }
  },
  removePeerRateState(userId) {
    rateController?.removePeer(userId);
  },
  sendSnapshot(buffer, tickIndex = null, prevTickIndex = null) {
    const links = this.links;
    if (!links.size) return;
    const tick = Number.isFinite(tickIndex) ? tickIndex : fallbackSendTick++;
    const prev = Number.isFinite(prevTickIndex) ? prevTickIndex : (tick - 1);
    const now = performance.now();
    let pooled = null;
    for (const id of links.keys()) {
      if (rateController && !rateController.shouldSend(id, tick, prev)) continue;
      if (!pooled) pooled = copySnapshotToPool(buffer);
      fastSend(id, pooled, now);
    }
  },
  sendPaused(paused, epoch, request = false) {
    broadcastRoomControl({ t: 'paused', paused: !!paused, epoch, request });
  },
  sendFinish(time, epoch) {
    broadcastRoomControl({ t: 'finish', time, epoch });
  },
};

export async function fetchRoomState(code) {
  const [roomResult, playersResult] = await Promise.all([
    client.from('rooms').select('*').eq('code', code).maybeSingle(),
    client.from('room_players').select('room_code,user_id,display_name,car_id,peer_id,joined_at,ready,finish_time_ms,dnf,disconnected_at')
      .eq('room_code', code).order('joined_at', { ascending: true }).limit(8),
  ]);
  if (roomResult.error) throw roomResult.error;
  if (playersResult.error) throw playersResult.error;
  return { room: roomResult.data, players: playersResult.data ?? [] };
}

export function subscribeRoom(code, cb, onBroadcast = null, onStatus = null) {
  let fetching = false;
  let fetchAgain = false;
  let channel = null;
  let channelGeneration = 0;
  let closed = false;
  let currentStatus = 'JOINING';
  let reconnectTimer = null;
  let reconnectAttempt = 0;
  const clearReconnect = () => {
    if (reconnectTimer !== null) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  };
  const scheduleReconnect = () => {
    if (closed || reconnectTimer !== null) return;
    const delayMs = Math.min(15000, 1000 * (2 ** Math.min(reconnectAttempt, 4)));
    reconnectAttempt++;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      if (!closed && currentStatus !== 'SUBSCRIBED') subscription.resubscribe();
    }, delayMs);
  };
  const refetch = async () => {
    if (closed) return;
    if (fetching) {
      fetchAgain = true;
      return;
    }
    fetching = true;
    try {
      do {
        fetchAgain = false;
        const state = await fetchRoomState(code);
        if (!closed) cb(state);
      } while (fetchAgain);
    } catch (error) {
      if (!closed) cb(null, error);
    } finally {
      fetching = false;
    }
  };
  const attach = () => {
    if (closed) return;
    const generation = ++channelGeneration;
    currentStatus = 'JOINING';
    const nextChannel = client.channel(`room:${code}`, { config: { broadcast: { self: false } } })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rooms', filter: `code=eq.${code}` }, refetch)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'room_players', filter: `room_code=eq.${code}` }, refetch)
      .on('broadcast', { event: 'ctrl' }, ({ payload }) => {
        if (!closed && generation === channelGeneration && payload) onBroadcast?.(payload);
      })
      .subscribe((status) => {
        console.info('[net] realtime', status);
        if (window.APEX_MULTIPLAYER_DEBUG) window.APEX_MULTIPLAYER_DEBUG.realtime = status;
        if (closed || generation !== channelGeneration) return;
        currentStatus = status;
        onStatus?.(status);
        if (status === 'SUBSCRIBED') {
          reconnectAttempt = 0;
          clearReconnect();
          refetch();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          scheduleReconnect();
          if (status !== 'CLOSED') cb(null, new Error(`Realtime subscription ${status.toLowerCase()}.`));
        }
      });
    channel = nextChannel;
    roomChannels.set(code, nextChannel);
  };
  const subscription = {
    resubscribeIfNeeded() {
      if (!closed && currentStatus !== 'SUBSCRIBED') subscription.resubscribe();
    },
    resubscribe() {
      if (closed) return;
      clearReconnect();
      const generation = ++channelGeneration;
      const previous = channel;
      channel = null;
      currentStatus = 'JOINING';
      if (roomChannels.get(code) === previous) roomChannels.delete(code);
      const removed = previous ? client.removeChannel(previous) : Promise.resolve();
      void removed.finally(() => {
        if (!closed && generation === channelGeneration) attach();
      });
    },
  };
  roomSubscriptions.add(subscription);
  attach();
  return () => {
    if (closed) return;
    closed = true;
    clearReconnect();
    channelGeneration++;
    roomSubscriptions.delete(subscription);
    if (roomChannels.get(code) === channel) roomChannels.delete(code);
    if (channel) void client.removeChannel(channel);
    channel = null;
  };
}
