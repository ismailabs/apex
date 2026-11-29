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

const roomSubscriptions = new Set();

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
  for (const subscription of roomSubscriptions) subscription.resubscribe();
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
  if (!Number.isFinite(serverNowMs) || !Number.isFinite(startAtMs)) throw new Error('The server did not return the shared race start time.');
  const perfMidpoint = (perfBefore + perfAfter) / 2;
  return {
    startAtPerf: perfMidpoint + (startAtMs - serverNowMs),
    clockOffsetMs: serverNowMs - (localBefore + localAfter) / 2,
    roundTripMs: perfAfter - perfBefore,
    serverNowMs,
    startAtMs,
  };
}

export async function startRace() {
  return getRaceClockFromRpc('start_race');
}

export async function getRaceClock() {
  return getRaceClockFromRpc('get_race_clock');
}

export async function endRace() {
  const { error } = await client.rpc('end_race');
  if (error) throw error;
}

const fastSend = (userId, buffer) => {
  const connection = window.APEX_MULTIPLAYER_NET?.links?.get(userId)?.fast;
  if (!connection?.open || !connection.dataChannel || connection.dataChannel.bufferedAmount > 8 * 1024 * 1024 - 32) return;
  try {
    connection.send(buffer.slice(0));
    const debug = window.APEX_MULTIPLAYER_DEBUG;
    if (debug) {
      debug.packetsSent++;
      const remote = debug.remotes[userId] || (debug.remotes[userId] = {
        sent: 0, received: 0, rejected: 0, lastSnapshotAt: 0,
        txPerSecond: 0, rxPerSecond: 0, rejectPerSecond: 0,
        connOpen: Boolean(connection.open), ice: '—', candidate: '—',
      });
      remote.sent++;
      remote.connOpen = Boolean(connection.open);
    }
  } catch (_) {}
};

window.APEX_MULTIPLAYER_NET = {
  links: new Map(),
  endRace,
  sendSnapshot(buffer) { for (const id of this.links.keys()) fastSend(id, buffer); },
  sendPaused(paused) {
    const payload = { t: 'paused', paused: !!paused };
    for (const entry of this.links.values()) if (entry.ctrl?.open) {
      try { entry.ctrl.send(payload); } catch (_) {}
    }
  },
  sendFinish(time) {
    const payload = { t: 'finish', time };
    for (const entry of this.links.values()) if (entry.ctrl?.open) {
      try { entry.ctrl.send(payload); } catch (_) {}
    }
  },
};

export async function fetchRoomState(code) {
  const [roomResult, playersResult] = await Promise.all([
    client.from('rooms').select('*').eq('code', code).maybeSingle(),
    client.from('room_players').select('room_code,user_id,display_name,car_id,peer_id,joined_at')
      .eq('room_code', code).order('joined_at', { ascending: true }).limit(8),
  ]);
  if (roomResult.error) throw roomResult.error;
  if (playersResult.error) throw playersResult.error;
  return { room: roomResult.data, players: playersResult.data ?? [] };
}

export function subscribeRoom(code, cb) {
  let fetching = false;
  let fetchAgain = false;
  let channel = null;
  let channelGeneration = 0;
  let closed = false;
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
    const nextChannel = client.channel(`room:${code}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rooms', filter: `code=eq.${code}` }, refetch)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'room_players', filter: `room_code=eq.${code}` }, refetch)
      .subscribe((status) => {
        console.info('[net] realtime', status);
        if (window.APEX_MULTIPLAYER_DEBUG) window.APEX_MULTIPLAYER_DEBUG.realtime = status;
        if (closed || generation !== channelGeneration) return;
        if (status === 'SUBSCRIBED') refetch();
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          cb(null, new Error(`Realtime subscription ${status.toLowerCase()}.`));
        }
      });
    channel = nextChannel;
  };
  const subscription = {
    resubscribe() {
      if (closed) return;
      const generation = ++channelGeneration;
      const previous = channel;
      channel = null;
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
    channelGeneration++;
    roomSubscriptions.delete(subscription);
    if (channel) void client.removeChannel(channel);
    channel = null;
  };
}
