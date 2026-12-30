// Run from the repo root: node tests/multiplayer-e2e.test.js
// Launches real headless Microsoft Edge sessions over CDP, runs real PeerJS/WebRTC
// P2P DataChannels and Three.js game loops against a stateful Supabase test coordinator.
'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.join(__dirname, '..');
const EDGE_CANDIDATES = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
];
const BROWSER_BIN = process.env.APEX_BROWSER || EDGE_CANDIDATES.find(p => fs.existsSync(p));
if (!BROWSER_BIN) {
  console.error('BLOCKED: Microsoft Edge or Chrome executable not found.');
  process.exit(2);
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.webmanifest': 'application/manifest+json',
  '.json': 'application/json',
};

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

// ---------- Stateful Supabase SQL + Realtime + Edge Function Simulator ----------
function createSupabaseCoordinator(countdownMs = 2200) {
  const rooms = new Map(); // code -> room row
  const playersByUser = new Map(); // userId -> player row
  const sseClients = new Map(); // clientId -> { res, userId, channelTopic }
  let nextClientId = 1;
  let readyDelayMs = 0;
  let rpcErrors = [];

  function playersInRoom(code) {
    return [...playersByUser.values()]
      .filter(p => p.room_code === code)
      .sort((a, b) => Date.parse(a.joined_at) - Date.parse(b.joined_at) || a.user_id.localeCompare(b.user_id));
  }

  function pushEvent(topic, eventName, payload, excludeClientId = null) {
    const line = `data: ${JSON.stringify({ topic, event: eventName, payload })}\n\n`;
    for (const [cid, client] of sseClients) {
      if (cid === excludeClientId) continue;
      if (client.topic === topic) {
        try { client.res.write(line); } catch (_) {}
      }
    }
  }

  function notifyDbChange(code) {
    pushEvent(`room:${code}`, 'postgres_changes', { code });
  }

  const driverData=new Map();
  async function handleRpc(user, fnName, args) {
    if(fnName==='apex_leaderboard')return [];
    if(fnName==='apex_sync_driver'&&user?.id&&args.p_driver===user.id){
      const saved=driverData.get(user.id)||{profile:{name:user.user_metadata?.full_name||'Racer',colour:0,icon:0},paints:{},laps:{}};
      const merged=require('../driver').merge(saved,args.p_patch);
      driverData.set(user.id,merged);
      return merged;
    }
    if (!user?.id) throw new Error('not authenticated');
    if (fnName === 'create_room') {
      const code = String(Math.floor(1000 + Math.random() * 9000));
      const existing = playersByUser.get(user.id);
      if (existing) await handleRpc(user, 'leave_room', {});
      rooms.set(code, {
        code,
        leader_id: user.id,
        map_id: args.p_map || 'classic',
        lap_count: 3,
        condition: 'sunny',
        status: 'lobby',
        race_seed: null,
        start_at: null,
        finish_deadline: null,
        race_epoch: 0,
        created_at: new Date().toISOString(),
      });
      playersByUser.set(user.id, {
        room_code: code,
        user_id: user.id,
        display_name: String(args.p_name || 'Racer').slice(0, 20),
        car_id: args.p_car || 'mp44',
        peer_id: null,
        joined_at: new Date().toISOString(),
        ready: false,
        finish_time_ms: null,
        dnf: false,
        disconnected_at: null,
      });
      notifyDbChange(code);
      return code;
    }

    if (fnName === 'join_room') {
      const code = String(args.p_code || '');
      const room = rooms.get(code);
      if (!room) throw new Error('room not found');
      const existing = playersByUser.get(user.id);
      if (existing && existing.room_code === code) {
        if (room.status === 'racing') {
          if (existing.dnf || (existing.disconnected_at && Date.now() - Date.parse(existing.disconnected_at) > 30000)) {
            existing.dnf = true;
          }
          existing.disconnected_at = null;
        } else {
          existing.display_name = String(args.p_name || 'Racer').slice(0, 20);
          existing.disconnected_at = null;
        }
        notifyDbChange(code);
        return null;
      }
      if (room.status !== 'lobby') throw new Error('race already started');
      if (playersInRoom(code).length >= 8) throw new Error('room full');
      if (existing) await handleRpc(user, 'leave_room', {});
      playersByUser.set(user.id, {
        room_code: code,
        user_id: user.id,
        display_name: String(args.p_name || 'Racer').slice(0, 20),
        car_id: args.p_car || 'mp44',
        peer_id: null,
        joined_at: new Date().toISOString(),
        ready: false,
        finish_time_ms: null,
        dnf: false,
        disconnected_at: null,
      });
      notifyDbChange(code);
      return null;
    }

    if (fnName === 'leave_room') {
      const me = playersByUser.get(user.id);
      if (!me) return null;
      const code = me.room_code;
      playersByUser.delete(user.id);
      const remaining = playersInRoom(code);
      if (!remaining.length) {
        rooms.delete(code);
      } else {
        const room = rooms.get(code);
        if (room && room.leader_id === user.id) room.leader_id = remaining[0].user_id;
        notifyDbChange(code);
      }
      return null;
    }

    if (fnName === 'update_me') {
      const me = playersByUser.get(user.id);
      if (!me) return null;
      const room = rooms.get(me.room_code);
      if (room?.status === 'lobby' && args.p_car) me.car_id = args.p_car;
      if (args.p_peer) me.peer_id = args.p_peer;
      me.disconnected_at = null;
      notifyDbChange(me.room_code);
      return null;
    }

    if (fnName === 'set_map') {
      const me = playersByUser.get(user.id);
      const room = me ? rooms.get(me.room_code) : null;
      if (!room || room.leader_id !== user.id || room.status !== 'lobby') {
        throw new Error('not leader or race running');
      }
      room.map_id = args.p_map;
      notifyDbChange(room.code);
      return null;
    }

    if (fnName === 'set_race_condition') {
      const room = rooms.get(playersByUser.get(user.id)?.room_code);
      if (!room || room.leader_id !== user.id || room.status !== 'lobby') throw new Error('not leader or race running');
      if (!['sunny','sunrise','sunset','rain','night','nightRain'].includes(args.p_condition)) throw new Error('invalid condition');
      room.condition = args.p_condition;
      notifyDbChange(room.code);
      return null;
    }

    if (fnName === 'set_race_laps') {
      const me = playersByUser.get(user.id);
      const room = me ? rooms.get(me.room_code) : null;
      if (!Number.isInteger(args.p_lap_count) || args.p_lap_count < 1 || args.p_lap_count > 50) {
        throw new Error('lap count must be between 1 and 50');
      }
      if (!room || room.leader_id !== user.id || room.status !== 'lobby') {
        throw new Error('not leader or race running');
      }
      room.lap_count = args.p_lap_count;
      notifyDbChange(room.code);
      return null;
    }

    if (fnName === 'set_ready') {
      if (readyDelayMs > 0) await sleep(readyDelayMs);
      const me = playersByUser.get(user.id);
      const room = me ? rooms.get(me.room_code) : null;
      if (!room || room.status !== 'lobby') throw new Error('not in an active lobby');
      me.ready = Boolean(args.p_ready);
      notifyDbChange(room.code);
      return [{ user_id: me.user_id, ready: me.ready }];
    }

    if (fnName === 'kick_lobby_player') {
      const me = playersByUser.get(user.id);
      const room = me ? rooms.get(me.room_code) : null;
      if (!room || room.leader_id !== user.id || room.status !== 'lobby') {
        throw new Error('not leader or race running');
      }
      if (!args.p_target_user_id || args.p_target_user_id === user.id) {
        throw new Error('cannot kick yourself');
      }
      const target = playersByUser.get(args.p_target_user_id);
      if (target && target.room_code === room.code) {
        playersByUser.delete(target.user_id);
        notifyDbChange(room.code);
      }
      return null;
    }

    if (fnName === 'start_race') {
      const me = playersByUser.get(user.id);
      const room = me ? rooms.get(me.room_code) : null;
      if (!room || room.leader_id !== user.id || room.status !== 'lobby') {
        throw new Error('not leader or already racing');
      }
      const roster = playersInRoom(room.code);
      if (roster.length < 2) throw new Error('at least 2 players required');
      if (!roster.every(p => p.peer_id && p.peer_id.length > 0)) throw new Error('all players must be connected');
      if (!roster.every(p => p.ready)) throw new Error('all players must be ready');
      const now = Date.now();
      const startAt = now + countdownMs;
      room.status = 'racing';
      room.race_seed = 1;
      room.start_at = new Date(startAt).toISOString();
      room.finish_deadline = null;
      room.race_epoch += 1;
      for (const p of roster) {
        p.finish_time_ms = null;
        p.dnf = false;
        p.disconnected_at = null;
      }
      notifyDbChange(room.code);
      return [{
        server_now: new Date(now).toISOString(),
        start_at: room.start_at,
        race_epoch: room.race_epoch,
      }];
    }

    if (fnName === 'get_race_clock') {
      const me = playersByUser.get(user.id);
      const room = me ? rooms.get(me.room_code) : null;
      if (!room || room.status !== 'racing' || !room.start_at) {
        throw new Error('race clock unavailable');
      }
      return [{
        server_now: new Date().toISOString(),
        start_at: room.start_at,
        finish_deadline: room.finish_deadline,
        race_epoch: room.race_epoch,
      }];
    }

    if (fnName === 'record_finish') {
      const me = playersByUser.get(user.id);
      const room = me ? rooms.get(me.room_code) : null;
      if (!room || room.status !== 'racing') throw new Error('race not active');
      if (me.finish_time_ms == null) me.finish_time_ms = Math.max(0, Math.round(args.p_finish_ms));
      me.dnf = false;
      me.disconnected_at = null;
      const now = Date.now();
      if (!room.finish_deadline) room.finish_deadline = new Date(now + 30000).toISOString();
      const allDone = playersInRoom(room.code).every(p => p.finish_time_ms != null || p.dnf);
      notifyDbChange(room.code);
      return [{
        finish_deadline: room.finish_deadline,
        server_now: new Date(now).toISOString(),
        all_done: allDone,
      }];
    }

    if (fnName === 'report_player_disconnected') {
      const me = playersByUser.get(user.id);
      const room = me ? rooms.get(me.room_code) : null;
      if (!room || room.status !== 'racing') return null;
      const target = playersByUser.get(args.p_target_user_id);
      if (target && target.room_code === room.code && target.finish_time_ms == null && !target.dnf) {
        if (!target.disconnected_at) target.disconnected_at = new Date().toISOString();
      }
      return null;
    }

    if (fnName === 'clear_player_disconnected') {
      const me = playersByUser.get(user.id);
      const room = me ? rooms.get(me.room_code) : null;
      if (!room || room.status !== 'racing') return null;
      const target = playersByUser.get(args.p_target_user_id);
      if (target && target.room_code === room.code && target.finish_time_ms == null && !target.dnf) {
        target.disconnected_at = null;
      }
      return null;
    }

    if (fnName === 'finalize_dnf') {
      const me = playersByUser.get(user.id);
      const room = me ? rooms.get(me.room_code) : null;
      if (!room || room.status !== 'racing') return [{ all_done: true }];
      const now = Date.now();
      if (args.p_target_user_id) {
        const target = playersByUser.get(args.p_target_user_id);
        if (target && target.room_code === room.code && target.finish_time_ms == null && !target.dnf &&
            target.disconnected_at && now - Date.parse(target.disconnected_at) >= 30000) {
          target.dnf = true;
          target.disconnected_at = null;
        }
      }
      if (room.finish_deadline && now >= Date.parse(room.finish_deadline)) {
        for (const p of playersInRoom(room.code)) {
          if (p.finish_time_ms == null && !p.dnf) {
            p.dnf = true;
            p.disconnected_at = null;
          }
        }
      }
      const allDone = playersInRoom(room.code).every(p => p.finish_time_ms != null || p.dnf);
      notifyDbChange(room.code);
      return [{ all_done: allDone }];
    }

    if (fnName === 'return_to_lobby') {
      const me = playersByUser.get(user.id);
      const room = me ? rooms.get(me.room_code) : null;
      if (!room || room.status !== 'racing') return null;
      const roster = playersInRoom(room.code);
      const now = Date.now();
      for (const p of roster) {
        if (p.finish_time_ms == null && !p.dnf) {
          if ((room.finish_deadline && now >= Date.parse(room.finish_deadline)) ||
              (p.disconnected_at && now - Date.parse(p.disconnected_at) >= 30000)) {
            p.dnf = true;
            p.disconnected_at = null;
          }
        }
      }
      const allDone = roster.every(p => p.finish_time_ms != null || p.dnf);
      if (!allDone && room.leader_id !== user.id) {
        throw new Error('race still in progress');
      }
      room.status = 'lobby';
      room.start_at = null;
      room.finish_deadline = null;
      for (const p of roster) {
        p.ready = false;
        p.finish_time_ms = null;
        p.dnf = false;
        p.disconnected_at = null;
      }
      notifyDbChange(room.code);
      return null;
    }

    throw new Error(`Unknown RPC: ${fnName}`);
  }

  return {
    rooms,
    playersByUser,
    playersInRoom,
    setReadyDelay(ms) { readyDelayMs = ms; },
    getRpcErrors() { return rpcErrors; },
    clearRpcErrors() { rpcErrors = []; },
    closeAll() {
      for (const client of sseClients.values()) {
        try { client.res.end(); } catch (_) {}
      }
      sseClients.clear();
    },
    handleHttp(req, res, baseUrl) {
      const url = new URL(req.url, baseUrl);
      if (url.pathname === '/__supa/events') {
        const clientId = String(nextClientId++);
        const topic = url.searchParams.get('topic') || '';
        const userId = url.searchParams.get('userId') || '';
        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
        });
        res.write(`data: ${JSON.stringify({ topic, event: 'system', payload: { clientId } })}\n\n`);
        sseClients.set(clientId, { res, userId, topic });
        req.on('close', () => sseClients.delete(clientId));
        return true;
      }

      if (url.pathname.startsWith('/__supa/')) {
        let body = '';
        req.on('data', chunk => { body += chunk; });
        req.on('end', async () => {
          const json = body ? JSON.parse(body) : {};
          const reply = (code, data) => {
            res.writeHead(code, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(data));
          };
          try {
            if (url.pathname === '/__supa/rpc') {
              const data = await handleRpc(json.user, json.fn, json.args || {});
              reply(200, { data, error: null });
              return;
            }
            if (url.pathname === '/__supa/select') {
              const user = json.user;
              const me = playersByUser.get(user?.id);
              const code = json.code;
              if (!me || me.room_code !== code) {
                reply(200, { data: json.table === 'rooms' ? null : [], error: null });
                return;
              }
              if (json.table === 'rooms') {
                reply(200, { data: rooms.get(code) || null, error: null });
              } else {
                reply(200, { data: playersInRoom(code), error: null });
              }
              return;
            }
            if (url.pathname === '/__supa/broadcast') {
              pushEvent(json.topic, 'broadcast', json.payload, json.clientId || null);
              reply(200, { ok: true });
              return;
            }
            reply(404, { error: 'not found' });
          } catch (err) {
            rpcErrors.push({ fn: json.fn, message: err.message });
            reply(200, { data: null, error: { message: err.message } });
          }
        });
        return true;
      }
      return false;
    },
  };
}

function buildSupabaseShimScript(baseUrl) {
  return `
    (function() {
      const BASE = ${JSON.stringify(baseUrl)};
      window.__APEX_TEST_SUPA__ = {
        user: null,
        authListeners: new Set(),
        channels: new Map(),
        async rpc(fn, args = {}) {
          const response = await fetch(BASE + '/__supa/rpc', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user: this.user, fn, args }),
          });
          return response.json();
        },
        setTestUser(u) {
          this.user = u;
          sessionStorage.setItem('apexTestUser', JSON.stringify(u || null));
          const session = u ? { user: u, access_token: 'test-jwt-' + u.id } : null;
          for (const cb of this.authListeners) cb(u ? 'SIGNED_IN' : 'SIGNED_OUT', session);
        },
        triggerTokenRefresh() {
          if (!this.user) return;
          const session = { user: this.user, access_token: 'test-jwt-refreshed-' + this.user.id };
          for (const cb of this.authListeners) cb('TOKEN_REFRESHED', session);
        },
        simulateChannelError(code) {
          const ch = this.channels.get('room:' + code);
          if (ch && ch._statusCb) ch._statusCb('CHANNEL_ERROR');
        },
      };
      try {
        const saved = sessionStorage.getItem('apexTestUser');
        if (saved) window.__APEX_TEST_SUPA__.user = JSON.parse(saved);
      } catch (_) {}

      const realFetch = window.fetch.bind(window);
      window.fetch = function(input, init) {
        const url = typeof input === 'string' ? input : input?.url || '';
        if (url.includes('/functions/v1/turn-credentials')) {
          return Promise.resolve(new Response(JSON.stringify({
            iceServers: [
              { urls: 'stun:stun.l.google.com:19302' },
              { urls: 'stun:stun1.l.google.com:19302' },
            ],
            hasTurn: false,
            provider: 'stun-only',
            ttlSeconds: 600,
          }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
        }
        return realFetch(input, init);
      };

      window.supabase = {
        createClient() {
          const state = window.__APEX_TEST_SUPA__;
          const post = async (path, body) => {
            const r = await realFetch(BASE + path, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ ...body, user: state.user }),
            });
            return r.json();
          };
          return {
            auth: {
              async getSession() {
                const u = state.user;
                return { data: { session: u ? { user: u, access_token: 'test-jwt-' + u.id } : null }, error: null };
              },
              onAuthStateChange(cb) {
                state.authListeners.add(cb);
                setTimeout(() => {
                  const u = state.user;
                  cb('INITIAL_SESSION', u ? { user: u, access_token: 'test-jwt-' + u.id } : null);
                }, 0);
                return { data: { subscription: { unsubscribe: () => state.authListeners.delete(cb) } } };
              },
              async signInWithOAuth() { return { error: null }; },
              async signOut() { state.setTestUser(null); return { error: null }; },
            },
            realtime: {
              async setAuth() {},
            },
            async rpc(fn, args) {
              return post('/__supa/rpc', { fn, args });
            },
            from(table) {
              let eqVal = '';
              const query = {
                select() { return query; },
                eq(_col, val) { eqVal = val; return query; },
                order() { return query; },
                limit() { return post('/__supa/select', { table, code: eqVal }); },
                maybeSingle() { return post('/__supa/select', { table, code: eqVal }); },
              };
              return query;
            },
            channel(topic) {
              const pgHandlers = [];
              const bcHandlers = [];
              let es = null;
              let clientId = null;
              let closed = false;
              const ch = {
                _statusCb: null,
                on(type, _filter, handler) {
                  if (type === 'postgres_changes') pgHandlers.push(handler);
                  if (type === 'broadcast') bcHandlers.push(handler);
                  return ch;
                },
                subscribe(cb) {
                  ch._statusCb = cb;
                  state.channels.set(topic, ch);
                  const uid = state.user?.id || '';
                  es = new EventSource(BASE + '/__supa/events?topic=' + encodeURIComponent(topic) + '&userId=' + encodeURIComponent(uid));
                  es.onmessage = ev => {
                    if (closed) return;
                    const msg = JSON.parse(ev.data);
                    if (state.missFinish && (msg.event === 'postgres_changes' ||
                        ['finish','finish_timer','race_ended'].includes(msg.payload?.t))) {
                      state.missedUpdates++;
                      return;
                    }
                    if (msg.event === 'system') {
                      clientId = msg.payload.clientId;
                      cb?.('SUBSCRIBED');
                    } else if (msg.event === 'postgres_changes') {
                      for (const h of pgHandlers) h(msg.payload);
                    } else if (msg.event === 'broadcast') {
                      for (const h of bcHandlers) h({ payload: msg.payload });
                    }
                  };
                  return ch;
                },
                async send(msg) {
                  await post('/__supa/broadcast', { topic, payload: msg.payload, clientId });
                },
                _close() {
                  closed = true;
                  if (es) es.close();
                  if (state.channels.get(topic) === ch) state.channels.delete(topic);
                },
              };
              return ch;
            },
            async removeChannel(ch) {
              ch?._close?.();
            },
          };
        },
      };
    })();
  `;
}

// ---------- Minimal CDP Browser Controller ----------
class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    this.openPromise = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', ev => {
      const msg = JSON.parse(ev.data.toString());
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method) {
        const key = `${msg.sessionId || ''}:${msg.method}`;
        for (const fn of this.listeners.get(key) || []) fn(msg.params);
      }
    });
  }

  async send(method, params = {}, sessionId = undefined) {
    await this.openPromise;
    const id = this.nextId++;
    const payload = sessionId ? { id, method, params, sessionId } : { id, method, params };
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify(payload));
    });
  }

  on(method, fn, sessionId = '') {
    const key = `${sessionId}:${method}`;
    if (!this.listeners.has(key)) this.listeners.set(key, new Set());
    this.listeners.get(key).add(fn);
  }

  close() {
    try { this.ws.close(); } catch (_) {}
  }
}

async function launchBrowser(windowSize = '640,360') {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'apex-e2e-'));
  const edge = spawn(BROWSER_BIN, [
    '--headless=new',
    // Keep Edge connected to the CDP pipes when Windows' compatibility layer relaunches it.
    '--edge-skip-compat-layer-relaunch',
    '--remote-debugging-port=0',
    '--no-first-run',
    '--disable-extensions',
    '--disable-background-networking',
    '--no-default-browser-check',
    '--autoplay-policy=no-user-gesture-required',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
    `--window-size=${windowSize}`,
    '--enable-webgl',
    '--use-gl=angle',
    ...(process.env.APEX_GPU ? [] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']),
    `--user-data-dir=${userDataDir}`,
    'about:blank',
  ], { windowsHide:true, stdio: ['ignore', 'pipe', 'pipe'] });

  const wsUrl = await new Promise((resolve, reject) => {
    let buf = '';
    const timer = setTimeout(() => {
      edge.kill();
      reject(new Error(`Browser failed to start: ${buf}`));
    }, 60000);
    edge.once('error',error=>{clearTimeout(timer);reject(error)});
    const onChunk = d => {
      buf += d.toString();
      const m = buf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) { clearTimeout(timer); resolve(m[1]); }
    };
    edge.stdout.on('data', onChunk);
    edge.stderr.on('data', onChunk);
  });
  const cdp = new CdpClient(wsUrl);
  let closed = false;
  return {
    cdp,
    async close() {
      if (closed) return;
      closed = true;
      // The guest closes before the solo checks. Never wait on a CDP
      // response after its browser process has already disconnected.
      try { await Promise.race([cdp.send('Browser.close'), sleep(2000)]); } catch (_) {}
      cdp.close();
      try { edge.kill(); } catch (_) {}
      await sleep(400);
      try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch (_) {}
    },
  };
}

async function createIsolatedPage(cdp, shimScript, label) {
  const { browserContextId } = await cdp.send('Target.createBrowserContext');
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  const errors = [];
  const consoleLogs = [];

  await cdp.send('Page.enable', {}, sessionId);
  await cdp.send('Runtime.enable', {}, sessionId);
  await cdp.send('Fetch.enable', {
    patterns: [{ urlPattern: '*supabase-js*', requestStage: 'Request' }],
  }, sessionId);

  cdp.on('Fetch.requestPaused', async params => {
    try {
      await cdp.send('Fetch.fulfillRequest', {
        requestId: params.requestId,
        responseCode: 200,
        responseHeaders: [{ name: 'Content-Type', value: 'application/javascript; charset=utf-8' }],
        body: Buffer.from(shimScript, 'utf8').toString('base64'),
      }, sessionId);
    } catch (_) {}
  }, sessionId);

  cdp.on('Runtime.exceptionThrown', params => {
    const text = params.exceptionDetails?.exception?.description || params.exceptionDetails?.text || 'Uncaught error';
    errors.push(`[${label} pageerror] ${text}`);
  }, sessionId);

  cdp.on('Runtime.consoleAPICalled', params => {
    const msg = (params.args || []).map(a => a.value ?? a.description ?? '').join(' ');
    consoleLogs.push(`[${label} ${params.type}] ${msg}`);
    if (params.type === 'error' && !msg.includes('PeerJS')) errors.push(`[${label} console.error] ${msg}`);
  }, sessionId);

  const evalFn = async expr => {
    const res = await cdp.send('Runtime.evaluate', {
      expression: expr,
      awaitPromise: true,
      returnByValue: true,
    }, sessionId);
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text || 'Eval failed');
    }
    return res.result?.value;
  };

  const navigate = async url => {
    await cdp.send('Page.navigate', { url }, sessionId);
    await waitFor(() => evalFn('document.readyState === "complete"'), 60000, `${label} load`, 400);
  };

  const closeTarget = async () => {
    try { await cdp.send('Target.closeTarget', { targetId }); } catch (_) {}
  };

  return { browserContextId, targetId, sessionId, evalFn, navigate, closeTarget, errors, consoleLogs };
}

async function waitFor(predicate, timeoutMs, label, intervalMs = 120) {
  const start = Date.now();
  let lastErr = null;
  while (Date.now() - start < timeoutMs) {
    try {
      const val = await predicate();
      if (val) return val;
    } catch (err) {
      lastErr = err;
    }
    await sleep(intervalMs);
  }
  throw new Error(`Timed out after ${timeoutMs}ms waiting for ${label}${lastErr ? ` (${lastErr.message})` : ''}`);
}

async function startCoordinator(countdownMs) {
  const [threeJs, peerJs] = await Promise.all([
    fetch('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js').then(r => r.text()),
    fetch('https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js').then(r => r.text()),
  ]);
  const coordinator = createSupabaseCoordinator(countdownMs);
  const server = http.createServer((req, res) => {
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    if (coordinator.handleHttp(req, res, baseUrl)) return;
    const reqPath = new URL(req.url, baseUrl).pathname;
    if (reqPath === '/__e2e/coordinator.js') {
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
      res.end(shimScript);
      return;
    }
    if (reqPath === '/__e2e/three.min.js') {
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
      res.end(threeJs);
      return;
    }
    if (reqPath === '/__e2e/peerjs.min.js') {
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
      res.end(peerJs);
      return;
    }
    const rel = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
    const filePath = path.join(ROOT, rel);
    if (!filePath.startsWith(ROOT) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    if (rel === 'index.html' || rel === 'tests/peer-loopback.html') {
      const html = fs.readFileSync(filePath, 'utf8')
        .replace('<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;700;800&display=swap" rel="stylesheet">', '')
        .replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@[^"]+/, '/__e2e/coordinator.js')
        .replace('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', '/__e2e/three.min.js')
        .replace('https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js', '/__e2e/peerjs.min.js');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  });

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const shimScript = buildSupabaseShimScript(baseUrl);

  return { coordinator, server, baseUrl, shimScript };
}

module.exports = { startCoordinator };

async function runTests() {
  const { coordinator, server, baseUrl, shimScript } = await startCoordinator();
  const browsers = [];
  try {
    // 1. PeerJS 5-second Loopback Test in real Edge
    console.log('[E2E 1/4] Running tests/peer-loopback.html (5s WebRTC loopback)...');
    const hostBrowser = await launchBrowser('640,360');
    browsers.push(hostBrowser);
    const loopPage = await createIsolatedPage(hostBrowser.cdp, shimScript, 'loopback');
    await loopPage.navigate(`${baseUrl}/tests/peer-loopback.html`);
    await loopPage.evalFn(`document.querySelector('#loopback5s').click()`);
    const loopOutput = await waitFor(async () => {
      const txt = await loopPage.evalFn(`document.querySelector('#output').textContent`);
      return txt.includes('RESULT (') ? txt : false;
    }, 25000, 'peer-loopback 5s result');
    const recMatch = loopOutput.match(/received=(\d+)[^;]*;.*rejected=(\d+)/);
    assert(recMatch && Number(recMatch[1]) >= 450, `loopback received too few packets for 120Hz: ${loopOutput}`);
    assert.strictEqual(Number(recMatch[2]), 0, `loopback rejected packets: ${loopOutput}`);
    console.log('  -> ' + loopOutput.split('\n').find(l => l.startsWith('RESULT')));
    assert.strictEqual(loopPage.errors.length, 0, `loopback errors: ${loopPage.errors.join('; ')}`);
    await loopPage.closeTarget();

    // 2. Full 2-Player Online Multiplayer Lifecycle across 2 Separate Browser Processes
    console.log('[E2E 2/4] Launching Host & Guest separate Edge processes...');
    const guestBrowser = await launchBrowser('640,360');
    browsers.push(guestBrowser);
    const host = await createIsolatedPage(hostBrowser.cdp, shimScript, 'host');
    const guest = await createIsolatedPage(guestBrowser.cdp, shimScript, 'guest');
    console.log('  -> Navigating Host & Guest...');
    // Separate shader compilation during boot on low-memory machines.
    await host.navigate(`${baseUrl}/?debug=1`);
    await guest.navigate(`${baseUrl}/?debug=1`);
    console.log('  -> Both pages loaded.');

    await waitFor(() => host.evalFn('Boolean(window.APEX_MULTIPLAYER && window.APEX_MULTIPLAYER_NET)'), 45000, 'host boot');
    await waitFor(() => guest.evalFn('Boolean(window.APEX_MULTIPLAYER && window.APEX_MULTIPLAYER_NET)'), 45000, 'guest boot');
    // Keep real WebGL rendering active in E2E while trimming SwiftShader CPU shadow/mirror overhead so 120Hz loop isn't starved
    await Promise.all([host, guest].map(p => p.evalFn(`
      if (!${Boolean(process.env.APEX_GPU)}) {
      if (typeof renderer !== 'undefined') { renderer.shadowMap.enabled = false; renderer.setPixelRatio(0.5); }
      if (typeof sun !== 'undefined') sun.castShadow = false;
      if (typeof MIR !== 'undefined') { MIR.pref = 'off'; MIR.on = false; if (typeof hideMirrors === 'function') hideMirrors(); }
      }
    `)));

    // Sign in both players with distinct UUIDs
    await host.evalFn(`window.__APEX_TEST_SUPA__.setTestUser({ id: '00000000-0000-4000-8000-000000000001', email: 'host@test.local', user_metadata: { full_name: 'HostRacer' } })`);
    await guest.evalFn(`window.__APEX_TEST_SUPA__.setTestUser({ id: '00000000-0000-4000-8000-000000000002', email: 'guest@test.local', user_metadata: { full_name: 'GuestRacer' } })`);

    await host.evalFn(`document.getElementById('onlineBtn').click()`);
    await guest.evalFn(`document.getElementById('onlineBtn').click()`);
    try {
      await waitFor(() => host.evalFn(`!document.getElementById('lobbyHome').hidden`), 5000, 'host lobbyHome');
    } catch (e) {
      const diag = await host.evalFn(`({ onlineHidden: $('online').hidden, signInHidden: $('onlineSignIn').hidden, lobbyHidden: $('lobbyHome').hidden, err: $('onlineError').textContent, user: Boolean(window.__APEX_TEST_SUPA__?.user) })`);
      console.error('HOST LOBBY DIAG:', diag, 'HOST ERRORS:', host.errors, 'HOST LOGS:', host.consoleLogs.slice(-10));
      throw e;
    }
    await waitFor(() => guest.evalFn(`!document.getElementById('lobbyHome').hidden`), 5000, 'guest lobbyHome');

    // Signed-in drivers keep their own profile in both copies of the roster.
    for(const [page,icon,colour] of [[host,19,2],[guest,13,9]]){
      await waitFor(()=>page.evalFn("Driver.status==='saved'"),10000,'initial test profile');
      assert(await page.evalFn(`Driver.setProfile(Driver.profile.name,${icon},${colour})`));
      await waitFor(()=>page.evalFn("Driver.status==='saved'"),10000,'test badge saved');
    }
    async function checkRoomBadges(){
      for(const source of [host,guest]){
        const profile=await source.evalFn(`({id:Driver.id,html:$('profileBtn').querySelector('.badge').outerHTML})`);
        for(const page of [host,guest]){
          await waitFor(()=>page.evalFn(`(() => {
            const row=Array.from($('roomPlayers').children).find(li=>li.dataset.userId===${JSON.stringify(profile.id)});
            const icon=row?.querySelector('.badge'),label=row?.querySelector('.driverInfo');
            return icon?.outerHTML===${JSON.stringify(profile.html)}&&icon.nextElementSibling===label&&
              label.clientWidth>0&&icon.offsetWidth>0&&row.scrollWidth<=row.clientWidth+1;
          })()`),10000,'matching profile beside each driver');
        }
      }
    }
    const circuit=process.env.APEX_E2E_TRACK||'monaco';
    await host.evalFn(`document.getElementById('m'+APEX_MAPS.LIST.findIndex(m=>m.id===${JSON.stringify(circuit)})).click()`);
    // Host creates room
    await host.evalFn(`document.getElementById('createRoomBtn').click()`);
    const roomCode = await waitFor(async () => {
      const code = await host.evalFn(`!document.getElementById('roomLobby').hidden && document.getElementById('roomCode').textContent.trim()`);
      return /^\d{4}$/.test(code) ? code : false;
    }, 10000, 'host room code');
    console.log(`  -> Room created: ${roomCode}`);
    const defaultLapCount = await host.evalFn("document.getElementById('roomLapCount').value");
    assert.strictEqual(defaultLapCount, '3', 'online rooms default to 3 laps');

    // Guest joins room
    await guest.evalFn(`
      const inp = document.getElementById('roomCodeInput');
      inp.value = ${JSON.stringify(roomCode)};
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('joinRoomBtn').click();
    `);
    await waitFor(() => guest.evalFn(`!document.getElementById('roomLobby').hidden && document.getElementById('roomCode').textContent.trim() === ${JSON.stringify(roomCode)}`), 10000, 'guest in roomLobby');
    await waitFor(() => guest.evalFn("document.getElementById('roomLapCount').disabled"), 5000, 'guest lap setting becomes read-only');
    await checkRoomBadges();
    assert(await guest.evalFn("Driver.setProfile(Driver.profile.name,13,4)"));
    await waitFor(()=>guest.evalFn("Driver.status==='saved'"),10000,'colour-only update');
    await checkRoomBadges();
    console.log('  -> Both drivers see matching profile badges after join and colour change.');
    assert.strictEqual(await guest.evalFn("document.getElementById('roomLapCount').disabled"), true, 'guests cannot change race laps');
    assert.equal(await guest.evalFn("document.getElementById('roomCircuit').disabled"),true);
    const additions=['shanghai','bahrain','cota','interlagos'].filter(id=>id!==circuit);
    for(const route of [...additions,circuit==='classic'?'spa':'classic',circuit]){
      await waitFor(()=>host.evalFn("!document.getElementById('roomCircuit').disabled"),5000,'host circuit unlocked');
      await host.evalFn(`document.getElementById('roomCircuit').click();document.getElementById('m'+APEX_MAPS.LIST.findIndex(m=>m.id==='${route}')).click()`);
      await waitFor(()=>guest.evalFn(`document.getElementById('roomOutline').src.endsWith('/${route}.svg')`),7000,'shared circuit '+route);
      if(route==='spa')for(const client of [host,guest]){
        assert.equal(await client.evalFn("document.getElementById('roomMapName').textContent"),'Spa Francorchamps');
      }
      assert.equal(await host.evalFn("document.getElementById('picker').hidden"),true);
    }
    const preset=process.env.APEX_E2E_WEATHER==='rain'?'rain':'nightRain';
    await host.evalFn(`document.getElementById('roomCondition').value='${preset}';document.getElementById('roomCondition').dispatchEvent(new Event('change'))`);
    await waitFor(() => guest.evalFn(`document.getElementById('roomCondition').disabled && document.getElementById('roomCondition').value==='${preset}'`), 5000, 'guest sees the host weather');
    const denied = await guest.evalFn("window.__APEX_TEST_SUPA__.rpc('set_race_condition',{p_condition:'night'})");
    assert.match(denied.error?.message || '', /not leader/);
    const invalidLapResult = await host.evalFn("window.__APEX_TEST_SUPA__.rpc('set_race_laps', { p_lap_count: 0 })");
    assert.match(invalidLapResult.error?.message || '', /between 1 and 50/, 'database rejects lap counts below 1');
    const excessiveLapResult = await host.evalFn("window.__APEX_TEST_SUPA__.rpc('set_race_laps', { p_lap_count: 51 })");
    assert.match(excessiveLapResult.error?.message || '', /between 1 and 50/, 'database rejects lap counts above 50');
    await host.evalFn("const laps=document.getElementById('roomLapCount');laps.value='49';laps.nextElementSibling.click()");
    await waitFor(() => guest.evalFn("document.getElementById('roomLapCount').value === '50'"), 5000, 'guest sees 50 laps');
    await host.evalFn("document.getElementById('roomLapCount').value = '1'; document.getElementById('roomLapCount').dispatchEvent(new Event('change', { bubbles: true }))");
    await waitFor(() => guest.evalFn("document.getElementById('roomLapCount').value === '1'"), 5000, 'guest sees host lap selection');
    const guestLapResult = await guest.evalFn("window.__APEX_TEST_SUPA__.rpc('set_race_laps', { p_lap_count: 5 })");
    assert.match(guestLapResult.error?.message || '', /not leader/, 'database rejects lap changes from guests');
    coordinator.clearRpcErrors();

    // Wait for real WebRTC PeerJS connection between Host and Guest
    try {
      await waitFor(async () => {
        const h = await host.evalFn(`window.APEX_MULTIPLAYER_DEBUG?.peersOpen === 1 && window.APEX_MULTIPLAYER_DEBUG?.peersTotal === 1`);
        const g = await guest.evalFn(`window.APEX_MULTIPLAYER_DEBUG?.peersOpen === 1 && window.APEX_MULTIPLAYER_DEBUG?.peersTotal === 1`);
        return h && g;
      }, 20000, 'WebRTC P2P mesh open');
    } catch (e) {
      const hDiag = await host.evalFn(`window.APEX_MULTIPLAYER_DEBUG`);
      const gDiag = await guest.evalFn(`window.APEX_MULTIPLAYER_DEBUG`);
      console.error('MESH DIAG HOST:', hDiag, 'LOGS:', host.consoleLogs.slice(-15), 'ERRS:', host.errors);
      console.error('MESH DIAG GUEST:', gDiag, 'LOGS:', guest.consoleLogs.slice(-15), 'ERRS:', guest.errors);
      throw e;
    }
    console.log('  -> Real PeerJS WebRTC DataChannel open on both Host and Guest.');

    async function selectModel(client,id) {
      await client.evalFn(`document.getElementById('model').click();document.querySelector('#carList #b'+CARS.findIndex(c=>c.id==='${id}')).click()`);
      // The local picker changes before the coordinator broadcasts the choice.
      for(const page of [host,guest]){
        await waitFor(()=>page.evalFn(`document.getElementById('roomPlayers').textContent.includes(
          CARS.find(c=>c.id==='${id}').name)`),5000,'roster shows '+id);
      }
    }
    const trio=process.env.APEX_TRIO_TEST==='1',ev=process.env.APEX_EV_TEST==='1';
    const firstHost=ev?'evija':'w11',firstGuest=ev?'neverar':'w16';
    const nextHost=ev?'owl':trio?'bolide':'rb20',rematchCar=ev?'fulminea':trio?'huayra':'499p';
    async function verifyModels(local,remote) {
      for(const [client,mine,theirs] of [[host,local,remote],[guest,remote,local]]) {
        assert.strictEqual(await client.evalFn('activeMap.id'),circuit);
        const lit=preset==='nightRain'&&['classic','monaco','sepang','singapore','shanghai','bahrain','cota','interlagos'].includes(circuit);
        assert.equal(await client.evalFn("!!mapGroup.getObjectByName('Circuit lights')"),lit,'client fixture state');
        const ids=await client.evalFn(`[pl.m.carId,onlineRemoteCars[0].model.carId,onlineRemoteCars[0].spec.id,onlineRemoteCars[0].model.group.visible]`);
        assert.deepStrictEqual(ids,[mine,theirs,theirs,true]);
        if(theirs===rematchCar)await waitFor(()=>client.evalFn("onlineRemoteCars[0].model.finish===ApexDriver.colours[5]"),8000,'paint on remote car');
      }
      console.log('  -> Verified local and visible remote models:',local,remote);
    }
    const lastChoice=await host.evalFn("for(let n=0;n<4;n++)document.getElementById('nextCar').click();CARS[selected].id");
    await waitFor(()=>guest.evalFn(`Array.from(document.querySelectorAll('.previewCar canvas')).some(c=>c.dataset.carId==='${lastChoice}')`),6000,'latest car after rapid changes');
    await selectModel(host,firstHost);
    await selectModel(guest,firstGuest);
    const preview=async id=>{
      await waitFor(()=>host.evalFn(`Boolean(document.querySelector('.previewCar canvas[data-car-id=${id}]'))`),6000,'thumbnail '+id);
      await host.evalFn(`document.querySelector('.previewCar canvas[data-car-id=${id}]').parentElement.click()`);
      await waitFor(()=>host.evalFn(`document.querySelector('#lobbyStudio').dataset.carId==='${id}'`),5000,'preview '+id);
      assert.equal(await host.evalFn('CARS[selected].id'),firstHost);
      assert.equal(await host.evalFn("document.querySelectorAll('.previewCar[aria-pressed=true]').length"),1);
    };
    await waitFor(()=>host.evalFn(`document.querySelector('#lobbyStudio').dataset.carId==='${firstHost}'`),5000,'local preview');
    await preview(firstGuest);
    await preview(firstHost);
    // Ready -> Start Race race-condition test (400ms DB delay on set_ready)
    coordinator.setReadyDelay(450);
    await host.evalFn(`document.getElementById('readyBtn').click()`);
    // A cold 3D circuit build runs before the Ready RPC. Time it separately
    // from the coordinator acknowledgement, especially on software WebGL.
    try {
      await waitFor(()=>host.evalFn("!Loading.active"),30000,'host circuit preparation');
      await waitFor(() => host.evalFn(`document.getElementById('readyBtn').textContent === 'Not Ready'`), 5000, 'host ready committed');
    } catch(error) {
      console.error('Readiness', await host.evalFn("[$('readyBtn').textContent,$('roomMessage').textContent,Loading.active,activeMap.id]"),host.errors,host.consoleLogs.slice(-5));
      throw error;
    }

    await preview(firstGuest);
    assert.equal(await host.evalFn("document.getElementById('readyBtn').textContent"),'Not Ready');
    if(process.env.REVIEW){
      await hostBrowser.cdp.send('Emulation.setDeviceMetricsOverride',{width:1366,height:768,deviceScaleFactor:1,mobile:false},host.sessionId);
      try{
        await host.evalFn("document.getElementById('apexNetDebug').hidden=true");
        await sleep(400);
        const shot=await hostBrowser.cdp.send('Page.captureScreenshot',{format:'jpeg',quality:92},host.sessionId);
        fs.writeFileSync(path.join(process.env.REVIEW,'lobby.jpg'),Buffer.from(shot.data,'base64'));
      }finally{
        await host.evalFn("document.getElementById('apexNetDebug').hidden=false");
        await hostBrowser.cdp.send('Emulation.clearDeviceMetricsOverride',{},host.sessionId);
      }
    }
    await guest.evalFn(`document.getElementById('readyBtn').click()`);
    // Immediately while Guest's set_ready is still delayed in DB, Host's Start Race MUST stay disabled!
    const hostStartDisabledDuringPending = await host.evalFn(`document.getElementById('startRaceBtn').disabled`);
    assert.strictEqual(hostStartDisabledDuringPending, true, 'Start Race must remain disabled while Guest ready is not DB-committed');

    await waitFor(()=>guest.evalFn("!Loading.active"),30000,'guest circuit preparation');
    // Once Guest DB commit completes, Host Start Race enables
    await waitFor(() => host.evalFn(`!document.getElementById('startRaceBtn').disabled`), 6000, 'host startRaceBtn enabled');
    coordinator.setReadyDelay(0);

    // Token refresh & Realtime channel resilience check
    await host.evalFn(`window.__APEX_TEST_SUPA__.triggerTokenRefresh()`);
    await sleep(100);

    // Host starts Race #1
    await host.evalFn(`document.getElementById('startRaceBtn').click()`);
    try {
      await waitFor(async () => {
        const hs = await host.evalFn(`document.getElementById('online').hidden && !document.getElementById('hud').hidden`);
        const gs = await guest.evalFn(`document.getElementById('online').hidden && !document.getElementById('hud').hidden`);
        return hs && gs;
      }, 10000, 'race countdown HUD');
    } catch (e) {
      const hDiag = await host.evalFn(`({ onlineHidden: $('online').hidden, hudHidden: $('hud').hidden, S, startBtnDisabled: $('startRaceBtn').disabled, roomMsg: $('roomMessage').textContent, dbg: window.APEX_MULTIPLAYER_DEBUG })`);
      const gDiag = await guest.evalFn(`({ onlineHidden: $('online').hidden, hudHidden: $('hud').hidden, S, roomMsg: $('roomMessage').textContent, dbg: window.APEX_MULTIPLAYER_DEBUG })`);
      console.error('COUNTDOWN DIAG HOST:', hDiag, 'ERRS:', host.errors, 'LOGS:', host.consoleLogs.slice(-10));
      console.error('COUNTDOWN DIAG GUEST:', gDiag, 'ERRS:', guest.errors, 'LOGS:', guest.consoleLogs.slice(-10));
      throw e;
    }
    assert.strictEqual(await host.evalFn('LAPS'), 1, 'host race uses selected lap count');
    assert.strictEqual(await guest.evalFn('LAPS'), 1, 'guest race uses selected lap count');
    for (const peer of [host,guest]) assert(await peer.evalFn(`weather.id==='${preset}' && weather.wet && pl.handling.grip===.75`), 'shared wet handling');
    const racingLapResult = await host.evalFn("window.__APEX_TEST_SUPA__.rpc('set_race_laps', { p_lap_count: 3 })");
    assert.match(racingLapResult.error?.message || '', /race running/, 'database rejects lap changes after a race starts');
    coordinator.clearRpcErrors();

    // Wait for countdown -> live racing and drive both cars to verify 120 Hz snapshots & movement
    // Pause SwiftShader software rasterizer during the 120 Hz network probe so GPU backlog doesn't throttle timers
    await Promise.all([host, guest].map(p => p.evalFn(`
      if (!${Boolean(process.env.APEX_GPU)}) {
        window.__e2eOrigRender = renderer.render;
        renderer.render = function() {};
        window.__e2eOrigDrawMap = drawMap; drawMap = function() {};
        window.__e2eOrigUpdateParts = updateParts; updateParts = function() {};
      }
    `)));
    await waitFor(async () => (await host.evalFn(`S === 'race'`)) && guest.evalFn(`S === 'race'`), 8000, 'race state GO');
    await verifyModels(firstHost,firstGuest);
    await Promise.all([
      host.evalFn(`K.KeyW = 1;`),
      guest.evalFn(`K.KeyW = 1;`),
    ]);
    await waitFor(async () => {
      const hOk = await host.evalFn(`APEX_MULTIPLAYER_DEBUG.packetsSent >= 50 && APEX_MULTIPLAYER_DEBUG.packetsReceived >= 50 && pl.spd > 5 && onlineRemoteCars[0]?.hasSnapshot`);
      const gOk = await guest.evalFn(`APEX_MULTIPLAYER_DEBUG.packetsSent >= 50 && APEX_MULTIPLAYER_DEBUG.packetsReceived >= 50 && pl.spd > 5 && onlineRemoteCars[0]?.hasSnapshot`);
      return hOk && gOk;
    }, 10000, 'live 120Hz snapshot exchange');

    // Measure acceleration before a barrier
    // can slow either car. The later telemetry window measures network rate.
    const moving = await Promise.all([host, guest].map(peer => peer.evalFn('pl.spd')));
    assert(moving.every(speed => speed > 5), 'both cars accelerated on track');
    if(process.env.APEX_GPU)await sleep(2400); // Allow the first graphics sampling window to settle.
    // Measure sustained 120 Hz snapshot rate over a clean 2s window
    await Promise.all([host, guest].map(p => p.evalFn(`
      window.APEX_MULTIPLAYER_NET?.setRateMode?.(120);
      window.APEX_MULTIPLAYER_NET?.setGlobalMaxHz?.(120);
    `)));
    await sleep(200);
    const rateStart = await Promise.all([
      host.evalFn(`({ t: performance.now(), sent: APEX_MULTIPLAYER_DEBUG.packetsSent, rec: APEX_MULTIPLAYER_DEBUG.packetsReceived })`),
      guest.evalFn(`({ t: performance.now(), sent: APEX_MULTIPLAYER_DEBUG.packetsSent, rec: APEX_MULTIPLAYER_DEBUG.packetsReceived })`),
    ]);
    await sleep(2000);
    const telemetry = await Promise.all([
      host.evalFn(`({ graphics: {...Graphics.stats}, t: performance.now(), sent: APEX_MULTIPLAYER_DEBUG.packetsSent, rec: APEX_MULTIPLAYER_DEBUG.packetsReceived, cap: APEX_MULTIPLAYER_DEBUG.globalMaxHz, cpu: APEX_MULTIPLAYER_DEBUG.cpuStepMs, targetHz: Object.values(APEX_MULTIPLAYER_DEBUG.remotes)[0]?.targetHz, rttMs: Object.values(APEX_MULTIPLAYER_DEBUG.remotes)[0]?.rttMs, txKBps: APEX_MULTIPLAYER_DEBUG.txKBps, rxKBps: APEX_MULTIPLAYER_DEBUG.rxKBps, ordered: Object.values(APEX_MULTIPLAYER_DEBUG.remotes)[0]?.ordered, maxRetransmits: Object.values(APEX_MULTIPLAYER_DEBUG.remotes)[0]?.maxRetransmits, x: pl.x, z: pl.z, spd: pl.spd, remoteCount: onlineRemoteCars.length, rx: onlineRemoteCars[0]?.x, rz: onlineRemoteCars[0]?.z, rejected: Object.values(APEX_MULTIPLAYER_DEBUG.remotes)[0]?.rejected || 0, candidate: Object.values(APEX_MULTIPLAYER_DEBUG.remotes)[0]?.candidate })`),
      guest.evalFn(`({ graphics: {...Graphics.stats}, t: performance.now(), sent: APEX_MULTIPLAYER_DEBUG.packetsSent, rec: APEX_MULTIPLAYER_DEBUG.packetsReceived, cap: APEX_MULTIPLAYER_DEBUG.globalMaxHz, cpu: APEX_MULTIPLAYER_DEBUG.cpuStepMs, targetHz: Object.values(APEX_MULTIPLAYER_DEBUG.remotes)[0]?.targetHz, rttMs: Object.values(APEX_MULTIPLAYER_DEBUG.remotes)[0]?.rttMs, txKBps: APEX_MULTIPLAYER_DEBUG.txKBps, rxKBps: APEX_MULTIPLAYER_DEBUG.rxKBps, ordered: Object.values(APEX_MULTIPLAYER_DEBUG.remotes)[0]?.ordered, maxRetransmits: Object.values(APEX_MULTIPLAYER_DEBUG.remotes)[0]?.maxRetransmits, x: pl.x, z: pl.z, spd: pl.spd, remoteCount: onlineRemoteCars.length, rx: onlineRemoteCars[0]?.x, rz: onlineRemoteCars[0]?.z, rejected: Object.values(APEX_MULTIPLAYER_DEBUG.remotes)[0]?.rejected || 0 })`),
    ]);
    await Promise.all([host, guest].map(p => p.evalFn(`
      window.APEX_MULTIPLAYER_NET?.setRateMode?.('adaptive');
      if (window.__e2eOrigRender) renderer.render = window.__e2eOrigRender;
      if (window.__e2eOrigDrawMap) drawMap = window.__e2eOrigDrawMap;
      if (window.__e2eOrigUpdateParts) updateParts = window.__e2eOrigUpdateParts;
    `)));
    telemetry[0].txHz = Math.round((telemetry[0].sent - rateStart[0].sent) * 1000 / Math.max(1, telemetry[0].t - rateStart[0].t));
    telemetry[0].rxHz = Math.round((telemetry[0].rec - rateStart[0].rec) * 1000 / Math.max(1, telemetry[0].t - rateStart[0].t));
    telemetry[1].txHz = Math.round((telemetry[1].sent - rateStart[1].sent) * 1000 / Math.max(1, telemetry[1].t - rateStart[1].t));
    telemetry[1].rxHz = Math.round((telemetry[1].rec - rateStart[1].rec) * 1000 / Math.max(1, telemetry[1].t - rateStart[1].t));
    console.log('  -> Telemetry Race #1:', JSON.stringify(telemetry));
    if (process.env.APEX_GPU) {
      for (const peer of telemetry) assert(peer.graphics.calls > 0 && peer.graphics.triangles > 0, 'online race rendered');
    }
    assert(telemetry[0].sent >= 100 && telemetry[0].rec >= 100, 'host sent/received snapshots');
    assert(telemetry[1].sent >= 100 && telemetry[1].rec >= 100, 'guest sent/received snapshots');
    assert.strictEqual(telemetry[0].ordered, false, 'fast DataChannel must be unordered');
    assert.strictEqual(telemetry[0].maxRetransmits, 0, 'fast DataChannel must have maxRetransmits=0');
    assert.strictEqual(telemetry[0].rejected, 0, 'host had 0 rejected packets');
    assert.strictEqual(telemetry[1].rejected, 0, 'guest had 0 rejected packets');
    console.log('  -> On-track speeds (m/s)', moving);

    // Each peer solves its own bumper contact against the live, read-only
    // snapshot. A second step with the same sample must not replay the hit.
    for(const peer of [host,guest]){
      const probe=await peer.evalFn(`(()=>{
        const r=onlineRemoteCars[0],saved={...pl},sound=contactSound;
        if(!r?.hasSnapshot)return null;
        const remote=()=>[r.x,r.z,r.vx,r.vz],before=remote(),f=Math.cos(r.a),g=Math.sin(r.a);
        const gap=(pl.spec.length+r.spec.length)*.5-.08;
        let hits=0;
        try{
          Object.assign(pl,{x:r.x-gap*f,z:r.z-gap*g,a:r.a,idx:r.idx,vx:r.vx+f*9,vz:r.vz+g*9});
          contactSound=(c,kind,speed,...args)=>{
            if(kind==='car'&&speed>.48)hits++;
            sound(c,kind,speed,...args);
          };
          collideOnlineCars();collideOnlineCars();
          return {hits,before,after:remote(),closing:(pl.vx-r.vx)*f+(pl.vz-r.vz)*g};
        }finally{Object.assign(pl,saved);contactSound=sound}
      })()`);
      assert(probe&&probe.hits===1&&probe.closing>0&&probe.closing<5,'one closing event on each peer');
      assert.deepStrictEqual(probe.after,probe.before,'remote remains under peer authority');
      console.log('  -> Online collision feedback',probe.hits,'remaining relative speed',probe.closing);
    }

    assert(await host.evalFn(`(() => {
      const r=onlineRemoteCars[0], saved={x:r.x,z:r.z,lastPacket:r.lastPacket};
      const x=pl.x,z=pl.z;
      Object.assign(r,{x:x+1,z,lastPacket:performance.now()-4000});
      collideOnlineCars();
      Object.assign(r,saved);
      return pl.x===x && pl.z===z;
    })()`),'stale peer cannot push player before render');
    // Hold steering and throttle across the shared flash. This recorder runs
    // on the simulation clock, including frames skipped by the GPU. A slow
    // setup can straddle a strike, leaving its 1.6 s tail on just one peer.
    // Arm both for the first future strike after the same race time.
    const flashAfter=1+Math.max(...await Promise.all([host,guest].map(peer=>peer.evalFn('raceT'))));
    await Promise.all([host,guest].map(peer=>peer.evalFn(`(()=>{
      K.KeyW=K.KeyD=1;
      const original=weather.storm.step;
      window.stormSample=null;
      weather.storm.step=t=>{
        original(t);
        if(weather.storm.flash>0&&weather.storm.at>=${flashAfter}){
          const at=weather.storm.at;
          weather.storm.step=original;
          queueMicrotask(()=>{window.stormSample={at,th:pl.thr,st:pl.st,penalty:[pl,...onlineRemoteCars].some(c=>c.stunned||c.struckUntil)}});
        }
      };
      MIR.pref='auto';MIR.single=true;setCam(2);
    })()`)));
    await waitFor(async()=> (await host.evalFn('!!window.stormSample'))&&(await guest.evalFn('!!window.stormSample')),45000,'both clients saw ambient flash');
    const flashes=[];
    for(const peer of [host,guest]){
      const sample=await peer.evalFn('window.stormSample');
      assert(sample.at>=flashAfter,'observed a future strike');
      assert(sample.th>0&&sample.st>0&&!sample.penalty,JSON.stringify(sample));
      // The simulation can record lightning between GPU frames. Wait for the
      // first completed cockpit render before checking the mirror target.
      await waitFor(()=>peer.evalFn('MIR.on&&MIR.last.c>0'),5000,'online rear view rendered');
      flashes.push(sample.at);
      await peer.evalFn('K.KeyD=K.KeyW=0;setCam(0)');
    }
    assert.equal(flashes[0],flashes[1]);console.log('  -> Shared ambient flash with steering and throttle',flashes);
    // Lose the resume broadcast in both directions during a Realtime
    // outage. WebRTC snapshots keep flowing independently of the room.
    const clients=[host,guest];
    await Promise.all(clients.map(p=>p.evalFn('toggleSettings(true)')));
    for(const p of clients)await waitFor(()=>p.evalFn('onlineRemoteCars[0].paused&&onlineInputPaused'),5000,'remote settings pause');
    for(const p of clients)assert.equal(await p.evalFn(`(()=>{
      const ch=window.__APEX_TEST_SUPA__.channels.get('room:'+ ${JSON.stringify(roomCode)});
      const send=ch.send;let dropped=0;
      ch.send=function(msg){
        if(msg.payload.t==='paused'&&!msg.payload.paused){dropped++;return Promise.resolve()}
        return send.call(this,msg);
      };
      try{toggleSettings(false)}finally{ch.send=send}
      return !onlineInputPaused&&dropped===1;
    })()`),true,'one resume lost');
    await host.evalFn(`window.__APEX_TEST_SUPA__.simulateChannelError(${JSON.stringify(roomCode)})`);
    for(const p of clients)await waitFor(()=>p.evalFn(`window.APEX_MULTIPLAYER_DEBUG?.realtime==='SUBSCRIBED'&&
      !onlineRemoteCars[0].paused&&onlineRemoteCars[0].hasSnapshot`),10000,'pause state restored after room reconnect');
    console.log('  -> Realtime resubscription restored missed resume messages on both peers.');

    // Test temporary PeerJS link disconnect & automatic recovery mid-race
    await guest.evalFn(`window.APEX_MULTIPLAYER_NET.links.get('00000000-0000-4000-8000-000000000001')?.fast?.close()`);
    await waitFor(() => guest.evalFn(`window.APEX_MULTIPLAYER_DEBUG?.peersOpen === 1 && onlineRemoteCars[0].hasSnapshot && !onlineRemoteCars[0].linkLost`), 15000, 'fresh guest snapshot after reconnect');
    await waitFor(() => host.evalFn(`window.APEX_MULTIPLAYER_DEBUG?.peersOpen === 1 && onlineRemoteCars[0].hasSnapshot`), 15000, 'PeerJS auto-reconnected mid-race');
    await verifyModels(firstHost,firstGuest);
    console.log('  -> Mid-race PeerJS disconnect recovered automatically.');

    // Finish Race #1: place Host and Guest just before finish line on lap LAPS and drive across
    const crossLine = `pl.laps = LAPS; pl.maxLaps = LAPS; pl.gate = 63; pl.idx = N - 2; pl.x = P[N - 2][0]; pl.z = P[N - 2][1]; pl.a = T[N - 2]; pl.vx = Math.cos(pl.a) * 40; pl.vz = Math.sin(pl.a) * 40;`;
    const resultsReady = `(() => {
      const clickable = id => {
        const el = document.getElementById(id), r = el.getBoundingClientRect();
        return r.width > 0 && el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      };
      return S==='end' && !onlineSpectating && $('spectateBar').hidden && $('spectateStandingsPanel').hidden &&
        !$('end').hidden && !$('end').inert && $('table').children.length===2 &&
        $('table').querySelectorAll('small').length===2 && !$('table').textContent.includes('DNF') &&
        $('table').querySelector('.me em').textContent===$('tt').textContent &&
        clickable('backToLobbyBtn') && clickable('endLeaveBtn');
    })()`;
    await host.evalFn(crossLine);
    await waitFor(() => host.evalFn(`Boolean(pl.done && !document.getElementById('spectateBar').hidden)`), 8000, 'host finished & spectating');
    await waitFor(() => host.evalFn(`camStates[0].target===onlineRemoteCars[0] && Math.hypot(camera.position.x-onlineRemoteCars[0].visX,camera.position.z-onlineRemoteCars[0].visZ)<12`),5000,'camera follows active guest');
    await waitFor(() => guest.evalFn(`onlineNames.some(n => n.finish != null)`), 8000, 'guest observed host finish');

    assert(await host.evalFn(`$('spectateStandingsBtn').click();!$('spectateStandingsPanel').hidden`));
    await host.evalFn(`__APEX_TEST_SUPA__.missedUpdates=0;__APEX_TEST_SUPA__.missFinish=true;toggleSettings(true)`);
    await guest.evalFn(crossLine);
    await waitFor(async () => (await host.evalFn(resultsReady)) && guest.evalFn(resultsReady), 10000, 'both on interactive results after lost updates');
    assert(await host.evalFn(`__APEX_TEST_SUPA__.missFinish=false;__APEX_TEST_SUPA__.missedUpdates>0`));
    assert.deepEqual(await host.evalFn('sortedOnlineRows().map(r=>r.finish)'),await guest.evalFn('sortedOnlineRows().map(r=>r.finish)'));
    for(const client of [host,guest]){
      await waitFor(()=>client.evalFn("!!Driver.data.laps[activeMap.id]&&Driver.status==='saved'"),5000,'online lap recorded');
    }
    console.log('  -> Race #1 finished, both laps saved and both players on Results screen.');

    // Return to Lobby & Race Again (Rematch)
    await host.evalFn(`document.getElementById('backToLobbyBtn').click()`);
    await guest.evalFn(`document.getElementById('backToLobbyBtn').click()`);
    await waitFor(async () => {
      const hl = await host.evalFn(`!document.getElementById('roomLobby').hidden && document.getElementById('readyBtn').textContent === 'Ready'`);
      const gl = await guest.evalFn(`!document.getElementById('roomLobby').hidden && document.getElementById('readyBtn').textContent === 'Ready'`);
      return hl && gl;
    }, 10000, 'both returned to lobby');
    await waitFor(()=>host.evalFn('window.APEX_MULTIPLAYER_DEBUG?.peersOpen === 1'),20000,'rematch peer');
    await checkRoomBadges();
    for(const peer of [host,guest])assert.equal(await peer.evalFn("document.getElementById('roomCondition').value"),preset);
    if(trio)await selectModel(host,'terzo');
    await selectModel(host,nextHost);
    await selectModel(guest,rematchCar);
    await guest.evalFn("document.getElementById('carLabel').click();document.getElementById('swatches').children[5].click();document.getElementById('paintBack').click()");
    assert.equal(await guest.evalFn("!document.getElementById('roomLobby').hidden && document.getElementById('paintShop').hidden"),true);
    await waitFor(()=>host.evalFn("Array.from(remotePaints.values()).includes(5)"),8000,'rematch paint in lobby');
    const openTop = process.env.APEX_ROOF_TEST === '1';
    if (openTop) {
      await selectModel(host,'jesko');
      await host.evalFn("document.getElementById('roof1').click()");
      await waitFor(() => guest.evalFn("Array.from(remoteRoofs.values()).includes(true)"), 8000, 'guest sees open Jesko');
    }

    await host.evalFn(`document.getElementById('readyBtn').click()`);
    await guest.evalFn(`document.getElementById('readyBtn').click()`);
    await waitFor(() => host.evalFn(`!document.getElementById('startRaceBtn').disabled`), 6000, 'host ready for Race #2');
    await host.evalFn(`document.getElementById('startRaceBtn').click()`);
    await waitFor(async () => (await host.evalFn(`S === 'race'`)) && guest.evalFn(`S === 'race'`), 10000, 'Race #2 started');
    for (const peer of [host,guest]) assert(await peer.evalFn(`weather.id==='${preset}'&&weather.wet&&pl.handling.grip===.75`), 'rematch preserves host weather');
    await verifyModels(openTop?'jesko':nextHost,rematchCar);
    if (openTop) {
      for (const [peer,model] of [[host,'pl.m'],[guest,'onlineRemoteCars[0].model']]) {
        assert(await peer.evalFn(model+'.roofParts.every(o=>!o.visible)'), 'rematch kept the roof off');
      }
    }
    console.log('  -> Race #2 (rematch) started cleanly!');

    await host.evalFn("APEX_MULTIPLAYER_NET.broadcastControl({t:'race_ended',epoch:onlineRaceEpoch-1})");
    await guest.evalFn(crossLine);
    await waitFor(()=>guest.evalFn("onlineSpectating && $('spectateStandingsBtn').textContent==='Live Standings'"),8000,'guest spectating in rematch');
    await host.evalFn(crossLine);
    await waitFor(async () => (await host.evalFn(resultsReady)) && guest.evalFn(resultsReady), 10000, 'rematch standings');
    await host.evalFn("$('backToLobbyBtn').click()");
    await waitFor(()=>host.evalFn("!$('online').hidden && !$('roomLobby').hidden && S==='menu'"),8000,'rematch host back in room');
    assert(await guest.evalFn(resultsReady),'guest keeps results after host returns');
    await guest.evalFn("$('endLeaveBtn').click()");
    await waitFor(()=>guest.evalFn("!$('online').hidden && !$('lobbyHome').hidden && S==='menu'"),8000,'guest leaves via results');
    await guest.evalFn(`$('roomCodeInput').value=${JSON.stringify(roomCode)};$('roomCodeInput').dispatchEvent(new Event('input',{bubbles:true}));$('joinRoomBtn').click()`);
    await waitFor(()=>host.evalFn("Boolean(document.querySelector('#roomPlayers .kick-btn'))"),10000,'guest rejoined');
    await host.evalFn(`document.querySelector('#roomPlayers .kick-btn')?.click()`);
    await waitFor(() => guest.evalFn(`!document.getElementById('lobbyHome').hidden && document.getElementById('roomLobby').hidden && document.getElementById('lobbyMessage').textContent.includes('removed')`), 8000, 'guest removed by leader kick');
    console.log('  -> Leader lobby kick verified.');

    // Verify 0 RPC errors like 'all players must be ready'
    assert.strictEqual(coordinator.getRpcErrors().length, 0, `unexpected RPC errors: ${JSON.stringify(coordinator.getRpcErrors())}`);
    assert.strictEqual(host.errors.length, 0, `host page/console errors: ${host.errors.join('; ')}`);
    assert.strictEqual(guest.errors.length, 0, `guest page/console errors: ${guest.errors.join('; ')}`);

    // 3. Single-player & Split-screen regression smoke test in real Edge
    console.log('[E2E 3/4] Checking single-player and split-screen modes...');
    await guest.closeTarget();
    await host.closeTarget();
    await guestBrowser.close();
    const solo = await createIsolatedPage(hostBrowser.cdp, shimScript, 'solo');
    await hostBrowser.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }, solo.sessionId);
    await solo.navigate(`${baseUrl}/`);
    await waitFor(() => solo.evalFn(`typeof init === 'function' && !Loading.active`), 45000, 'solo load');
    const cases=[[1,8,'w11',9,'rb20'],[3,9,'rb20',8,'w11'],[50,10,'w16',10,'w16'],[3,11,'499p',11,'499p'],[1,17,'terzo',18,'bolide'],[3,19,'huayra',19,'huayra'],[1,20,'evija',21,'neverar'],[2,22,'owl',23,'fulminea']];
    for (const [count,index,id] of cases) {
      await solo.evalFn(`document.getElementById('b${index}').click()`);
      await solo.evalFn("document.getElementById('lapCount').value = '" + count + "'; document.getElementById('goBtn').click()");
      await waitFor(() => solo.evalFn("!Loading.active && (S === 'count' || S === 'race')"), 30000, 'single-player ' + count + '-lap race start');
      assert.strictEqual(await solo.evalFn('pl.m.carId'),id);
      assert.strictEqual(await solo.evalFn('LAPS'), count, 'single-player uses ' + count + ' laps');
      assert.strictEqual(await solo.evalFn("document.getElementById('lap').textContent"), '1/' + count);
      await solo.evalFn('quitToHome()');
    }
    await solo.evalFn("document.getElementById('modeSplitBtn').click()");
    for (const [count,index,id,second,id2] of cases) {
      await solo.evalFn(`document.getElementById('b${index}').click()`);
      await solo.evalFn(`document.getElementById('p2car${second}').click()`);
      await solo.evalFn("document.getElementById('lapCount').value = '" + count + "'; document.getElementById('goBtn').click()");
      await waitFor(() => solo.evalFn("!Loading.active && splitRace === true && (S === 'count' || S === 'race') && Boolean(pl2)"), 30000, 'split-screen ' + count + '-lap race start');
      assert.deepStrictEqual(await solo.evalFn('[pl.m.carId,pl2.m.carId,pl.m.group!==pl2.m.group]'),
        [id,id2,true]);
      assert.strictEqual(await solo.evalFn('LAPS'), count, 'split-screen uses ' + count + ' laps');
      assert.strictEqual(await solo.evalFn("document.getElementById('lap').textContent"), '1/' + count);
      assert.strictEqual(await solo.evalFn("document.getElementById('lap2').textContent"), '1/' + count);
      await solo.evalFn('quitToHome()');
    }
    assert.strictEqual(solo.errors.length, 0, `solo/split errors: ${solo.errors.join('; ')}`);

    // Evaluate the original throughput gate last so a slow GPU cannot hide
    // functional failures during reconnect, rematch or the split-screen checks.
    assert(telemetry[0].txHz >= 45 && telemetry[0].rxHz >= 45, `host high-rate loop too low: tx=${telemetry[0].txHz} rx=${telemetry[0].rxHz}`);
    assert(telemetry[1].txHz >= 45 && telemetry[1].rxHz >= 45, `guest high-rate loop too low: tx=${telemetry[1].txHz} rx=${telemetry[1].rxHz}`);
    console.log('[E2E 4/4] All multiplayer E2E & regression checks PASSED!');
  } finally {
    coordinator.closeAll();
    server.closeAllConnections?.();
    server.close();
    await Promise.all(browsers.map(b => b.close()));
  }
}

if (require.main === module) runTests().then(() => process.exit(0)).catch(err => {
  console.error('MULTIPLAYER E2E FAILED:', err);
  process.exit(1);
});
