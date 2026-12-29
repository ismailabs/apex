// Run from the repo root: node tests/multiplayer-bench.js
// Benchmarks real headless Edge + PeerJS/WebRTC full-mesh multiplayer across:
// - 2, 4, 6, and 8 players
// - 30 Hz vs 60 Hz vs 120 Hz vs Adaptive
// - Healthy, Weak Wi-Fi, High Latency, Jitter, Packet Loss, Bandwidth Cap, TURN Relay, and Reconnect
'use strict';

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
const BROWSER_BIN = EDGE_CANDIDATES.find(p => fs.existsSync(p));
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

const sleep = ms => new Promise(r => setTimeout(r, ms));
// Optional focused runs on low-memory hosts. Each driver still has a
// separate browser context, simulation, PeerJS identity and WebRTC mesh.
const counts = (process.env.APEX_BENCH_PLAYERS || '2,4,6,8').split(',').map(Number);
if (!counts.every(n => [2,4,6,8].includes(n))) throw new Error('Expected 2,4,6,8 players');
const focused = process.env.APEX_BENCH_FOCUSED === '1';
const reconnects = Number(process.env.APEX_BENCH_RECONNECTS || 1);
if (!Number.isInteger(reconnects) || reconnects < 1 || reconnects > 10) throw new Error('Expected 1 to 10 reconnects');
let disconnectStarted = 0;
// Optional control to isolate CPU contention from running eight independent
// Web Audio graphs on one computer. Normal measurements keep audio active.
const noAudio = process.env.APEX_BENCH_NO_AUDIO === '1';

function createSupabaseCoordinator() {
  const rooms = new Map();
  const playersByUser = new Map();
  const sseClients = new Map();
  let nextClientId = 1;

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

  async function handleRpc(user, fnName, args) {
    if (!user?.id) throw new Error('not authenticated');
    if (fnName === 'create_room') {
      const code = String(Math.floor(1000 + Math.random() * 9000));
      const existing = playersByUser.get(user.id);
      if (existing) await handleRpc(user, 'leave_room', {});
      rooms.set(code, {
        code, leader_id: user.id, map_id: args.p_map || 'classic', status: 'lobby',
        race_seed: null, start_at: null, finish_deadline: null, race_epoch: 0,
        created_at: new Date().toISOString(),
      });
      playersByUser.set(user.id, {
        room_code: code, user_id: user.id, display_name: String(args.p_name || 'Racer').slice(0, 20),
        car_id: args.p_car || 'mp44', peer_id: null, joined_at: new Date().toISOString(),
        ready: false, finish_time_ms: null, dnf: false, disconnected_at: null,
      });
      pushEvent(`room:${code}`, 'postgres_changes', { code });
      return code;
    }
    if (fnName === 'join_room') {
      const code = String(args.p_code || '');
      const room = rooms.get(code);
      if (!room) throw new Error('room not found');
      const existing = playersByUser.get(user.id);
      if (existing && existing.room_code === code) {
        existing.disconnected_at = null;
        pushEvent(`room:${code}`, 'postgres_changes', { code });
        return null;
      }
      if (room.status !== 'lobby') throw new Error('race already started');
      if (playersInRoom(code).length >= 8) throw new Error('room full');
      if (existing) await handleRpc(user, 'leave_room', {});
      playersByUser.set(user.id, {
        room_code: code, user_id: user.id, display_name: String(args.p_name || 'Racer').slice(0, 20),
        car_id: args.p_car || 'mp44', peer_id: null, joined_at: new Date().toISOString(),
        ready: false, finish_time_ms: null, dnf: false, disconnected_at: null,
      });
      pushEvent(`room:${code}`, 'postgres_changes', { code });
      return null;
    }
    if (fnName === 'leave_room') {
      const me = playersByUser.get(user.id);
      if (!me) return null;
      const code = me.room_code;
      playersByUser.delete(user.id);
      const rem = playersInRoom(code);
      if (!rem.length) rooms.delete(code);
      else {
        const room = rooms.get(code);
        if (room && room.leader_id === user.id) room.leader_id = rem[0].user_id;
        pushEvent(`room:${code}`, 'postgres_changes', { code });
      }
      return null;
    }
    if (fnName === 'update_me') {
      const me = playersByUser.get(user.id);
      if (!me) return null;
      if (args.p_car) me.car_id = args.p_car;
      if (args.p_peer) me.peer_id = args.p_peer;
      pushEvent(`room:${me.room_code}`, 'postgres_changes', { code: me.room_code });
      return null;
    }
    if (fnName === 'set_ready') {
      const me = playersByUser.get(user.id);
      const room = me ? rooms.get(me.room_code) : null;
      if (!room || room.status !== 'lobby') throw new Error('not in an active lobby');
      me.ready = Boolean(args.p_ready);
      pushEvent(`room:${room.code}`, 'postgres_changes', { code: room.code });
      return [{ user_id: me.user_id, ready: me.ready }];
    }
    if (fnName === 'start_race') {
      const me = playersByUser.get(user.id);
      const room = me ? rooms.get(me.room_code) : null;
      if (!room || room.leader_id !== user.id || room.status !== 'lobby') throw new Error('cannot start');
      const now = Date.now();
      room.status = 'racing';
      room.race_seed = 12345;
      room.start_at = new Date(now + 1200).toISOString();
      room.race_epoch += 1;
      pushEvent(`room:${room.code}`, 'postgres_changes', { code: room.code });
      return [{ server_now: new Date(now).toISOString(), start_at: room.start_at, race_epoch: room.race_epoch }];
    }
    if (fnName === 'get_race_clock') {
      const me = playersByUser.get(user.id);
      const room = me ? rooms.get(me.room_code) : null;
      return [{ server_now: new Date().toISOString(), start_at: room.start_at, finish_deadline: room.finish_deadline, race_epoch: room.race_epoch }];
    }
    if (fnName === 'return_to_lobby') {
      const me = playersByUser.get(user.id);
      const room = me ? rooms.get(me.room_code) : null;
      if (!room) return null;
      room.status = 'lobby';
      room.start_at = null;
      for (const p of playersInRoom(room.code)) { p.ready = false; p.finish_time_ms = null; p.dnf = false; }
      pushEvent(`room:${room.code}`, 'postgres_changes', { code: room.code });
      return null;
    }
    return null;
  }

  return {
    closeAll() {
      for (const c of sseClients.values()) try { c.res.end(); } catch (_) {}
      sseClients.clear();
    },
    handleHttp(req, res, baseUrl) {
      const url = new URL(req.url, baseUrl);
      if (url.pathname === '/__supa/events') {
        const clientId = String(nextClientId++);
        const topic = url.searchParams.get('topic') || '';
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
        res.write(`data: ${JSON.stringify({ topic, event: 'system', payload: { clientId } })}\n\n`);
        sseClients.set(clientId, { res, topic });
        req.on('close', () => sseClients.delete(clientId));
        return true;
      }
      if (url.pathname.startsWith('/__supa/')) {
        let body = '';
        req.on('data', c => { body += c; });
        req.on('end', async () => {
          const json = body ? JSON.parse(body) : {};
          const reply = (code, data) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); };
          try {
            if (url.pathname === '/__supa/rpc') return reply(200, { data: await handleRpc(json.user, json.fn, json.args || {}), error: null });
            if (url.pathname === '/__supa/select') {
              const me = playersByUser.get(json.user?.id);
              const code = json.code;
              if (!me || me.room_code !== code) return reply(200, { data: json.table === 'rooms' ? null : [], error: null });
              return reply(200, { data: json.table === 'rooms' ? (rooms.get(code) || null) : playersInRoom(code), error: null });
            }
            if (url.pathname === '/__supa/broadcast') {
              pushEvent(json.topic, 'broadcast', json.payload, json.clientId || null);
              return reply(200, { ok: true });
            }
            reply(404, { error: 'not found' });
          } catch (err) {
            reply(200, { data: null, error: { message: err.message } });
          }
        });
        return true;
      }
      return false;
    },
  };
}

function buildBenchShimScript(baseUrl) {
  return `
    (function() {
      const BASE = ${JSON.stringify(baseUrl)};
      // Network impairment & per-packet telemetry instrumentation for benchmark runs only
      window.__APEX_BENCH__ = {
        profile: { oneWayMs: 0, jitterMs: 0, lossPct: 0, maxKBps: 0, isRelay: false },
        latencies: [],
        arrivals: [],
        simBuffered: 0,
        simMaxBuffered: 0,
        simDropped: 0,
        dcBytesOut: 0,
        dcBytesIn: 0,
        resetMetrics() {
          this.latencies.length = 0;
          this.arrivals.length = 0;
          this.simMaxBuffered = 0;
          this.simDropped = 0;
          this.dcBytesOut = 0;
          this.dcBytesIn = 0;
        },
      };

      // Skip SwiftShader software-rasterizer draw calls in multi-tab 2-8P network benchmark
      // so JS physics (120Hz), PeerJS/WebRTC DataChannels, and rAF (60Hz) are not starved by CPU rendering.
      for (const Ctx of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
        if (Ctx && Ctx.prototype) {
          Ctx.prototype.drawArrays = function() {};
          Ctx.prototype.drawElements = function() {};
          Ctx.prototype.readPixels = function() {};
        }
      }

      // Wrap RTCPeerConnection + DataChannel to record per-packet latency and simulate impairments
      const proto = window.RTCPeerConnection && window.RTCPeerConnection.prototype;
      if (proto && !proto.__benchWrapped) {
        const origCreate = proto.createDataChannel;
        const wrapDc = (dc) => {
          if (!dc || dc.__benchDcWrapped) return dc;
          dc.__benchDcWrapped = true;
          const origSend = dc.send.bind(dc);
          let tokenBucketBytes = 0, lastProfile;
          let lastBucketRefill = performance.now();
          let queuedBytes = 0;
          const origDesc = Object.getOwnPropertyDescriptor(RTCDataChannel.prototype, 'bufferedAmount');
          Object.defineProperty(dc, 'bufferedAmount', {
            configurable: true,
            get() {
              const nativeBuf = origDesc && origDesc.get ? origDesc.get.call(this) : 0;
              return Math.max(nativeBuf, queuedBytes);
            },
          });

          const findPeerUid = () => {
            const links = window.APEX_MULTIPLAYER_NET?.links;
            if (!links) return '';
            for (const [uid, entry] of links) {
              if (entry?.fast?.dataChannel === dc) return uid;
            }
            return '';
          };
          dc.addEventListener('message', ev => {
            if (!window.__BENCH_PROBE__?.active) return;
            const buf = ev.data instanceof ArrayBuffer ? ev.data : ev.data?.buffer;
            const off = ev.data instanceof ArrayBuffer ? 0 : (ev.data?.byteOffset || 0);
            const len = ev.data?.byteLength || 0;
            if (buf && len >= 36 && off % 4 === 0) {
              const seq = Math.round(new Float32Array(buf, off, 9)[0]);
              const rxWall = performance.timeOrigin + performance.now();
              const peerUid = findPeerUid();
              window.__BENCH_DC_RX__ = window.__BENCH_DC_RX__ || [];
              window.__BENCH_DC_RX__.push([peerUid, seq, rxWall]);
              if (window.__BENCH_DC_RX__.length > 2000) window.__BENCH_DC_RX__.shift();
            }
          });

          dc.send = function(data) {
            const bench = window.__APEX_BENCH__;
            const prof = bench.profile;
            const len = data.byteLength || data.length || 36;
            const now = performance.now();
            const rawBuf = data instanceof ArrayBuffer ? data : data?.buffer;
            const rawOff = data instanceof ArrayBuffer ? 0 : (data?.byteOffset || 0);
            if (rawBuf && len >= 36 && rawOff % 4 === 0 && window.__BENCH_PROBE__?.active) {
              const f = new Float32Array(rawBuf, rawOff, 9);
              const peerUid = findPeerUid();
              window.__APEX_BENCH_SENT_TIMES__ = window.__APEX_BENCH_SENT_TIMES__ || new Map();
              window.__APEX_BENCH_SENT_TIMES__.set(peerUid + ':' + Math.round(f[0]), performance.timeOrigin + now);
              if (window.__APEX_BENCH_SENT_TIMES__.size > 3000) {
                const firstKey = window.__APEX_BENCH_SENT_TIMES__.keys().next().value;
                window.__APEX_BENCH_SENT_TIMES__.delete(firstKey);
              }
            }
            if (prof.lossPct > 0 && Math.random() * 100 < prof.lossPct) {
              bench.simDropped++;
              return;
            }
            let extraDelay = 0;
            if (prof !== lastProfile) {
              lastProfile = prof;
              lastBucketRefill = now;
              tokenBucketBytes = 0;
              queuedBytes = 0;
            }
            if (prof.maxKBps > 0) {
              const elapsed = Math.max(0, (now - lastBucketRefill) / 1000);
              lastBucketRefill = now;
              tokenBucketBytes = Math.min(prof.maxKBps * 1024 * 0.25, tokenBucketBytes + elapsed * prof.maxKBps * 1024);
              const wireBytes = len + 64;
              // Every datagram consumes capacity, including those queued
              // behind earlier traffic. bufferedAmount counts payload bytes.
              tokenBucketBytes -= wireBytes;
              if (tokenBucketBytes < 0) {
                extraDelay = (-tokenBucketBytes / (prof.maxKBps * 1024)) * 1000;
                queuedBytes += len;
                bench.simMaxBuffered = Math.max(bench.simMaxBuffered, queuedBytes);
                setTimeout(() => {
                  if (prof === lastProfile) queuedBytes = Math.max(0, queuedBytes - len);
                }, Math.max(1, extraDelay));
              }
            }
            const delay = Math.max(0, prof.oneWayMs + (prof.jitterMs > 0 ? Math.random() * prof.jitterMs * 2 : 0) + extraDelay);
            bench.dcBytesOut += len;
            if (delay <= 0.5) {
              origSend(data);
            } else {
              // Native send takes a copy before returning. Match that for
              // views into pooled packets when the simulated route delays it.
              const copy = ArrayBuffer.isView(data)
                ? data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)
                : data instanceof ArrayBuffer ? data.slice(0) : data;
              setTimeout(() => {
                if (bench.profile === prof && dc.readyState === 'open') {
                  try { origSend(copy); } catch (_) {}
                }
              }, delay);
            }
          };
          return dc;
        };
        proto.createDataChannel = function(label, options) {
          return wrapDc(origCreate.call(this, label, options));
        };
        const origAddListener = proto.addEventListener;
        proto.addEventListener = function(type, fn, opts) {
          if (type === 'datachannel') {
            const wrapped = ev => { wrapDc(ev.channel); fn(ev); };
            return origAddListener.call(this, type, wrapped, opts);
          }
          return origAddListener.call(this, type, fn, opts);
        };
        const origGetStats = proto.getStats;
        proto.getStats = async function() {
          const realStats = await origGetStats.apply(this, arguments);
          const prof = window.__APEX_BENCH__?.profile;
          if (!prof || (!prof.oneWayMs && !prof.isRelay)) return realStats;
          const entries = Array.from(realStats.entries()).map(([k, v]) => [k, { ...v }]);
          const map = new Map(entries);
          for (const report of map.values()) {
            if (report.type === 'candidate-pair' && (report.selected || (report.nominated && report.state === 'succeeded'))) {
              report.currentRoundTripTime = (report.currentRoundTripTime || 0.002) + (prof.oneWayMs * 2) / 1000;
              if (prof.isRelay && report.localCandidateId && map.has(report.localCandidateId)) {
                map.get(report.localCandidateId).candidateType = 'relay';
              }
            }
          }
          return map;
        };
        proto.__benchWrapped = true;
      }

      window.__APEX_TEST_SUPA__ = {
        user: null,
        authListeners: new Set(),
        channels: new Map(),
        setTestUser(u) {
          this.user = u;
          const session = u ? { user: u, access_token: 'test-jwt-' + u.id } : null;
          for (const cb of this.authListeners) cb(u ? 'SIGNED_IN' : 'SIGNED_OUT', session);
        },
      };

      const realFetch = window.fetch.bind(window);
      window.fetch = function(input, init) {
        const url = typeof input === 'string' ? input : input?.url || '';
        if (url.includes('/functions/v1/turn-credentials')) {
          return Promise.resolve(new Response(JSON.stringify({
            iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
            hasTurn: false, provider: 'stun-only', ttlSeconds: 600,
          }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
        }
        return realFetch(input, init);
      };

      window.supabase = {
        createClient() {
          const state = window.__APEX_TEST_SUPA__;
          const post = async (p, body) => {
            const r = await realFetch(BASE + p, {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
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
            realtime: { async setAuth() {} },
            async rpc(fn, args) { return post('/__supa/rpc', { fn, args }); },
            from(table) {
              let eqVal = '';
              const q = {
                select() { return q; },
                eq(_c, v) { eqVal = v; return q; },
                order() { return q; },
                limit() { return post('/__supa/select', { table, code: eqVal }); },
                maybeSingle() { return post('/__supa/select', { table, code: eqVal }); },
              };
              return q;
            },
            channel(topic) {
              const pgHandlers = [], bcHandlers = [];
              let es = null, clientId = null, closed = false;
              const ch = {
                on(type, _f, h) { if (type === 'postgres_changes') pgHandlers.push(h); if (type === 'broadcast') bcHandlers.push(h); return ch; },
                subscribe(cb) {
                  state.channels.set(topic, ch);
                  es = new EventSource(BASE + '/__supa/events?topic=' + encodeURIComponent(topic));
                  es.onmessage = ev => {
                    if (closed) return;
                    const msg = JSON.parse(ev.data);
                    if (msg.event === 'system') { clientId = msg.payload.clientId; cb?.('SUBSCRIBED'); }
                    else if (msg.event === 'postgres_changes') { for (const h of pgHandlers) h(msg.payload); }
                    else if (msg.event === 'broadcast') { for (const h of bcHandlers) h({ payload: msg.payload }); }
                  };
                  return ch;
                },
                async send(msg) { await post('/__supa/broadcast', { topic, payload: msg.payload, clientId }); },
                _close() { closed = true; if (es) es.close(); },
              };
              return ch;
            },
            async removeChannel(ch) { ch?._close?.(); },
          };
        },
      };
    })();
  `;
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.openPromise = new Promise((res, rej) => {
      this.ws.addEventListener('open', res, { once: true });
      this.ws.addEventListener('error', rej, { once: true });
    });
    this.ws.addEventListener('message', ev => {
      const msg = JSON.parse(ev.data.toString());
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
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
  close() { try { this.ws.close(); } catch (_) {} }
}

async function launchBrowser() {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'apex-bench-'));
  const edge = spawn(BROWSER_BIN, [
    '--headless=new',
    // As in the E2E launcher, keep the diagnostic pipe on Windows when
    // Edge would otherwise relaunch through its compatibility layer.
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
    '--window-size=400,225',
    '--enable-webgl',
    '--use-gl=angle',
    ...(process.env.APEX_GPU ? [] : ['--use-angle=swiftshader','--enable-unsafe-swiftshader']),
    `--user-data-dir=${userDataDir}`,
    'about:blank',
  ], { windowsHide:true, stdio: ['ignore', 'pipe', 'pipe'] });

  const wsUrl = await new Promise((resolve, reject) => {
    let buf = '';
    const timer = setTimeout(() => {
      edge.kill();
      reject(new Error(`Edge launch timeout: ${buf}`));
    }, 60000);
    edge.once('error', error => { clearTimeout(timer); reject(error); });
    const exited = code => {
      clearTimeout(timer);
      reject(new Error(`Edge exited before opening DevTools (${code}): ${buf}`));
    };
    edge.once('exit', exited);
    const onChunk = d => {
      buf += d.toString();
      const m = buf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) { clearTimeout(timer); edge.off('exit', exited); resolve(m[1]); }
    };
    edge.stdout.on('data', onChunk);
    edge.stderr.on('data', onChunk);
  });
  const cdp = new CdpClient(wsUrl);
  return {
    cdp,
    async close() {
      try { await Promise.race([cdp.send('Browser.close'), sleep(2000)]); } catch (_) {}
      cdp.close();
      try { edge.kill(); } catch (_) {}
      await sleep(300);
      try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch (_) {}
    },
  };
}

async function createPage(cdp, shimScript, label) {
  const { browserContextId } = await cdp.send('Target.createBrowserContext');
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  await cdp.send('Page.enable', {}, sessionId);
  await cdp.send('Runtime.enable', {}, sessionId);
  await cdp.send('Performance.enable', {}, sessionId);
  await cdp.send('Fetch.enable', {
    patterns: [{ urlPattern: '*supabase-js*', requestStage: 'Request' }],
  }, sessionId);

  cdp.ws.addEventListener('message', async ev => {
    const msg = JSON.parse(ev.data.toString());
    if (msg.sessionId === sessionId && msg.method === 'Fetch.requestPaused') {
      try {
        await cdp.send('Fetch.fulfillRequest', {
          requestId: msg.params.requestId, responseCode: 200,
          responseHeaders: [{ name: 'Content-Type', value: 'application/javascript; charset=utf-8' }],
          body: Buffer.from(shimScript, 'utf8').toString('base64'),
        }, sessionId);
      } catch (err) {
        console.error(`[${label} Fetch error]`, err.message);
      }
    }
    if (msg.sessionId === sessionId && msg.method === 'Runtime.exceptionThrown') {
      console.error(`[${label} pageerror]`, msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text);
    }
    if (disconnectStarted && msg.sessionId === sessionId && msg.method === 'Runtime.consoleAPICalled') {
      const [event,,state] = msg.params.args;
      if (event?.value?.startsWith?.('[conn]') || event?.value === '[peer] iceConnectionState') {
        console.log(`  [${label} +${Date.now()-disconnectStarted}ms] ${event.value} ${state?.value || ''}`);
      }
    }
  });

  const evalFn = async expr => {
    const res = await cdp.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }, sessionId);
    if (res.exceptionDetails) throw new Error(`${label}: ${res.exceptionDetails.exception?.description || res.exceptionDetails.text}`);
    return res.result?.value;
  };
  const navigate = async url => {
    await cdp.send('Page.navigate', { url }, sessionId);
    await waitFor(() => evalFn('document.readyState === "complete"'), 90000, `${label} load`, 300);
  };
  const close = async () => { try { await cdp.send('Target.closeTarget', { targetId }); } catch (_) {} };
  return { label, evalFn, navigate, close, cdp, sessionId };
}

async function waitFor(predicate, timeoutMs, label, intervalMs = 150) {
  const start = Date.now();
  let lastErr = '';
  while (Date.now() - start < timeoutMs) {
    try {
      const v = await predicate();
      if (v) return v;
    } catch (e) {
      lastErr = e?.message || String(e);
    }
    await sleep(intervalMs);
  }
  throw new Error(`Timeout (${timeoutMs}ms): ${label}${lastErr ? ` [lastErr: ${lastErr}]` : ''}`);
}

async function setupMeshAndStartRace(pages, baseUrl) {
  for (let i = 0; i < pages.length; i += 2) {
    const batch = pages.slice(i, i + 2);
    await Promise.all(batch.map(async p => {
      await p.navigate(`${baseUrl}/?debug=1`);
      await waitFor(() => p.evalFn('Boolean(window.APEX_MULTIPLAYER && window.APEX_MULTIPLAYER_NET && !Loading.active)'), 45000, `${p.label} boot`);
      await p.evalFn(`
        if (${noAudio}) aud = function() {};
        if (typeof renderer !== 'undefined') {
          renderer.shadowMap.enabled = false;
          renderer.compile = function() {};
          renderer.render = function() {};
          renderer.setRenderTarget = function() {};
        }
        if (typeof sun !== 'undefined') sun.castShadow = false;
        if (typeof MIR !== 'undefined') { MIR.pref = 'off'; MIR.on = false; if (typeof hideMirrors === 'function') hideMirrors(); }
        if (typeof drawMap === 'function') drawMap = function() {};
        if (typeof updateParts === 'function') updateParts = function() {};
      `);
    }));
  }

  console.log(`  [${pages.length}P setup] all pages booted; joining room...`);
  for (let i = 0; i < pages.length; i++) {
    const uid = `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`;
    await pages[i].evalFn(`window.__APEX_TEST_SUPA__.setTestUser({ id: ${JSON.stringify(uid)}, email: 'p${i}@test.local', user_metadata: { full_name: 'Racer${i + 1}' } })`);
    await pages[i].evalFn(`document.getElementById('onlineBtn').click()`);
  }
  await Promise.all(pages.map(p => waitFor(() => p.evalFn(`!document.getElementById('lobbyHome').hidden`), 15000, `${p.label} lobbyHome`)));

  await pages[0].evalFn(`document.getElementById('createRoomBtn').click()`);
  const code = await waitFor(async () => {
    const c = await pages[0].evalFn(`!document.getElementById('roomLobby').hidden && document.getElementById('roomCode').textContent.trim()`);
    return /^\d{4}$/.test(c) ? c : false;
  }, 15000, 'room code');

  for (let i = 1; i < pages.length; i++) {
    await pages[i].evalFn(`
      const inp = document.getElementById('roomCodeInput');
      inp.value = ${JSON.stringify(code)};
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('joinRoomBtn').click();
    `);
    await waitFor(() => pages[i].evalFn(`!document.getElementById('roomLobby').hidden && document.getElementById('roomCode').textContent.trim() === ${JSON.stringify(code)}`), 15000, `${pages[i].label} join`);
  }

  console.log(`  [${pages.length}P setup] waiting for ${pages.length - 1}-peer WebRTC mesh...`);
  const expectedPeers = pages.length - 1;
  await waitFor(async () => {
    const states = await Promise.all(pages.map(p => p.evalFn(`window.APEX_MULTIPLAYER_DEBUG?.peersOpen === ${expectedPeers}`)));
    return states.every(Boolean);
  }, 60000, `${pages.length}P mesh open`);

  console.log(`  [${pages.length}P setup] mesh open; readying & starting race...`);

  for (const p of pages) await p.evalFn(`document.getElementById('readyBtn').click()`);
  await Promise.all(pages.map(p => waitFor(() => p.evalFn(`document.getElementById('readyBtn').textContent === 'Not Ready'`), 15000, `${p.label} ready`)));
  await waitFor(() => pages[0].evalFn(`!document.getElementById('startRaceBtn').hidden && !document.getElementById('startRaceBtn').disabled`), 15000, 'start enabled');
  await pages[0].evalFn(`document.getElementById('startRaceBtn').click()`);
  try {
    await waitFor(async () => {
      const rs = await Promise.all(pages.map(p => p.evalFn(`S === 'race'`)));
      return rs.every(Boolean);
    }, 30000, 'all racing');
  } catch (err) {
    const diag = await Promise.all(pages.map(p => p.evalFn(`({ S, onlineRaceMode, roomMsg: $('roomMessage')?.textContent, peersOpen: window.APEX_MULTIPLAYER_DEBUG?.peersOpen })`)));
    throw new Error(`${err.message} | diag=${JSON.stringify(diag)}`);
  }

  // Install visual-jump & arrival-latency probe hooks in each page
  await Promise.all(pages.map((p, idx) => p.evalFn(`
    window.__BENCH_USER_ID__ = ${JSON.stringify(`00000000-0000-4000-8000-${String(idx + 1).padStart(12, '0')}`)};
    window.__BENCH_DC_RX__ = [];
    window.__BENCH_PROBE__ = {
      active: false, maxJump: 0, jumps: [], lastVis: new Map(), gaps: [],
      wrap() {
        if (this.wrapped) return;
        this.wrapped = true;
        setInterval(() => {
          if (!this.active) return;
          const now=performance.now();
          this.gaps.push(now-this.prev);
          this.prev=now;
        }, 16);
        // A timer can see two poses one callback apart after a long stall.
        // Measure displacement and time together at the actual pose update.
        const update=updateOnlineRemoteCars;
        updateOnlineRemoteCars=(now,dt,draw=true)=>{
          update(now,dt,draw);
          if(!this.active||!draw)return;
          for (const r of onlineRemoteCars) {
            if (!r.hasSnapshot || !r.snapshots.count) continue;
            const prev = this.lastVis.get(r.id);
            if (prev) {
              const d = Math.hypot(r.visX - prev.x, r.visZ - prev.z);
              this.jumps.push(d);
              if (d > this.maxJump) {
                this.maxJump = d;
                this.jumpAfterMs = now - prev.changed;
                this.jumpDetail = {
                  atMs: Math.round(now - window.__BENCH_START__.t),
                  speedMps: +r.spd.toFixed(2),
                  sampleDeltaMs: +(r.visualTime - prev.sample).toFixed(1),
                  packetAgeMs: +(now - r.lastPacket).toFixed(1),
                  tickDelta: r.snapshots.lastSeq - prev.seq,
                  delayMs: +r.playoutDelayMs.toFixed(1),
                  poseErrorM: +Math.hypot(r.visX-r.x,r.visZ-r.z).toFixed(3),
                };
              }
              if (!d) continue;
            }
            this.lastVis.set(r.id, { x: r.visX, z: r.visZ, changed:now, sample:r.visualTime, seq:r.snapshots.lastSeq });
          }
        };
      },
      reset() {
        this.maxJump = 0; this.jumps.length = 0; this.lastVis.clear();
        this.jumpAfterMs=0; this.jumpDetail=null; this.prev=performance.now(); this.gaps.length=0;
        window.__BENCH_DC_RX__.length = 0;
        if (window.__APEX_BENCH_SENT_TIMES__) window.__APEX_BENCH_SENT_TIMES__.clear();
        this.active = true;
      }
    };
    window.__BENCH_PROBE__.wrap();
    K.KeyW = 1;
  `)));
  return code;
}

async function measureWindow(pages, rateMode, profile, durationMs = 4000) {
  await Promise.all(pages.map(p => p.evalFn(`
    if (window.APEX_MULTIPLAYER_NET?.links) {
      for (const uid of window.APEX_MULTIPLAYER_NET.links.keys()) {
        window.APEX_MULTIPLAYER_NET.removePeerRateState(uid);
      }
    }
    window.APEX_MULTIPLAYER_NET.setRateMode(${JSON.stringify(rateMode)});
    window.__APEX_BENCH__.profile = ${JSON.stringify(profile)};
    window.__APEX_BENCH__.resetMetrics();
    window.__BENCH_PROBE__.reset();
    for (const r of onlineRemoteCars) r.snapshots.reset();
    if (${Boolean(profile.isRelay)}) {
      for (const uid of window.APEX_MULTIPLAYER_NET.links.keys()) {
        window.APEX_MULTIPLAYER_NET.updatePeerNetworkStats(uid, { isRelay: true, rttMs: ${(profile.oneWayMs || 55) * 2} });
      }
    }
    window.__BENCH_START__ = {
      t: performance.now(),
      timing: {...onlineTiming},
      sent: APEX_MULTIPLAYER_DEBUG.packetsSent,
      rec: APEX_MULTIPLAYER_DEBUG.packetsReceived,
      drop: APEX_MULTIPLAYER_DEBUG.packetsDropped || 0,
      bSent: APEX_MULTIPLAYER_DEBUG.bytesSent || 0,
      bRec: APEX_MULTIPLAYER_DEBUG.bytesReceived || 0,
    };
  `)));

  await sleep(durationMs);

  const perPage = await Promise.all(pages.map(p => p.evalFn(`(() => {
    window.__BENCH_PROBE__.active = false;
    const now = performance.now();
    if (RaceHealth.blocked || S !== 'race' || onlineRemoteCars.length !== ${pages.length-1} ||
        onlineRemoteCars.some(r=>!r.hasSnapshot || r.disconnected || !Number.isFinite(r.visX+r.visZ)))
      throw Error('Invalid race state '+JSON.stringify({S,blocked:RaceHealth.blocked,
        fault:APEX_DIAGNOSTICS().lastFault,timing:onlineTiming,
        peers:onlineRemoteCars.map(r=>({slot:r.slot,ready:r.hasSnapshot,stale:r.disconnected,lost:r.linkLost,
          age:Math.round(now-r.lastPacket),finite:Number.isFinite(r.visX+r.visZ)}))}));
    const s = window.__BENCH_START__;
    const secs = (now - s.t) / 1000;
    const sent = APEX_MULTIPLAYER_DEBUG.packetsSent - s.sent;
    const rec = APEX_MULTIPLAYER_DEBUG.packetsReceived - s.rec;
    const drop = (APEX_MULTIPLAYER_DEBUG.packetsDropped || 0) - s.drop + window.__APEX_BENCH__.simDropped;
    const bSent = (APEX_MULTIPLAYER_DEBUG.bytesSent || 0) - s.bSent;
    const bRec = (APEX_MULTIPLAYER_DEBUG.bytesReceived || 0) - s.bRec;
    const remotes = onlineRemoteCars.map(r => {
      const st = r.snapshots.getStats();
      const dr = APEX_MULTIPLAYER_DEBUG.remotes[r.id] || {};
      return {
        jitterMs: st.jitterMs,
        delayMs: r.playoutDelayMs,
        lossRatio: st.lossRatio,
        usableHz: st.receivedCount / secs,
        late: st.outOfOrderCount,
        filled: st.backfilledCount,
        rejected: dr.rejected || 0,
        targetHz: dr.targetHz || 120,
        effectiveHz: st.effectiveHz,
        buf: dr.bufferedAmount || 0,
      };
    });
    const {jumps,gaps,prev,jumpAfterMs} = window.__BENCH_PROBE__;
    gaps.push(now-prev);
    gaps.sort((a,b)=>a-b);
    const meanJump = jumps.length ? jumps.reduce((a, b) => a + b, 0) / jumps.length : 0;
    const heapMB = performance.memory ? (performance.memory.usedJSHeapSize / 1048576) : null;
    return {
      secs,
      txHzTotal: sent / secs,
      rxHzTotal: rec / secs,
      txHzPerLink: sent / secs / Math.max(1, onlineRemoteCars.length),
      rxHzPerLink: rec / secs / Math.max(1, onlineRemoteCars.length),
      txKBps: bSent / 1024 / secs,
      rxKBps: bRec / 1024 / secs,
      drop,
      maxSimBuf: window.__APEX_BENCH__.simMaxBuffered,
      cpuStepMs: APEX_MULTIPLAYER_DEBUG.cpuStepMs || 0,
      fps: APEX_MULTIPLAYER_DEBUG.fps || 0,
      heapMB,
      maxJump: window.__BENCH_PROBE__.maxJump,
      jumpAfterMs,
      jumpDetail: window.__BENCH_PROBE__.jumpDetail,
      timerP95Ms: gaps[Math.ceil(.95*gaps.length)-1],
      timerWorstMs: gaps[gaps.length-1],
      simulationHz: (onlineTiming.steps-s.timing.steps)/secs,
      mixing: AC?.state==='running',
      discardedMs: onlineTiming.discardedMs-s.timing.discardedMs,
      meanJump,
      remotes,
    };
  })()`)));

  // Cross-measure true sender->receiver one-way latency across pages using shared process timeOrigin
  const clockData = await Promise.all(pages.map(p => p.evalFn(`({
    uid: window.__BENCH_USER_ID__,
    sent: Array.from(window.__APEX_BENCH_SENT_TIMES__?.entries() || []).slice(-1800),
    rx: (window.__BENCH_DC_RX__ || []).slice(-1800),
  })`)));
  const byUid = new Map(clockData.map(c => [c.uid, new Map(c.sent)]));
  const latencies = [];
  for (const receiver of clockData) {
    for (const [senderUid, seq, rxMs] of receiver.rx) {
      const sMap = senderUid ? byUid.get(senderUid) : null;
      const txMs = sMap ? sMap.get(receiver.uid + ':' + seq) : undefined;
      if (txMs !== undefined) {
        const lat = rxMs - txMs;
        if (lat >= 0) latencies.push(lat);
      }
    }
  }
  latencies.sort((a, b) => a - b);
  const pct = p => latencies.length ? Number(latencies[Math.min(latencies.length - 1, Math.ceil(p * latencies.length) - 1)].toFixed(2)) : null;
  const avg = arr => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
  const allRemotes = perPage.flatMap(x => x.remotes);
  const jump = perPage.reduce((a,b)=>a.maxJump>=b.maxJump?a:b);
  return {
    players: pages.length,
    mixers: perPage.filter(p=>p.mixing).length,
    rateMode,
    txHzLink: Number(avg(perPage.map(x => x.txHzPerLink)).toFixed(1)),
    rxHzLink: Number(avg(perPage.map(x => x.rxHzPerLink)).toFixed(1)),
    usableHzLink: Number(avg(allRemotes.map(r => r.usableHz)).toFixed(1)),
    outOfOrder: allRemotes.reduce((total,r) => total + r.late, 0),
    backfilled: allRemotes.reduce((total,r) => total + r.filled, 0),
    txHzTotal: Number(avg(perPage.map(x => x.txHzTotal)).toFixed(1)),
    rxHzTotal: Number(avg(perPage.map(x => x.rxHzTotal)).toFixed(1)),
    latAvgMs: latencies.length ? Number(avg(latencies).toFixed(2)) : null,
    latMedMs: pct(0.5),
    latP95Ms: pct(0.95),
    txKBps: Number(avg(perPage.map(x => x.txKBps)).toFixed(2)),
    rxKBps: Number(avg(perPage.map(x => x.rxKBps)).toFixed(2)),
    drops: perPage.reduce((a, x) => a + x.drop, 0),
    maxBufB: Math.max(...perPage.map(x => x.maxSimBuf), ...allRemotes.map(r => r.buf)),
    jitterMs: Number(avg(allRemotes.map(r => r.jitterMs)).toFixed(2)),
    delayMs: Number(avg(allRemotes.map(r => r.delayMs)).toFixed(1)),
    lossPct: Number((avg(allRemotes.map(r => r.lossRatio)) * 100).toFixed(2)),
    targetHzAvg: Number(avg(allRemotes.map(r => r.targetHz)).toFixed(1)),
    cpuStepMs: Number(avg(perPage.map(x => x.cpuStepMs)).toFixed(2)),
    fps: Math.round(avg(perPage.map(x => x.fps))),
    heapMB: perPage[0].heapMB ? Number(avg(perPage.map(x => x.heapMB)).toFixed(1)) : null,
    maxJumpM: Number(jump.maxJump.toFixed(3)),
    jumpAfterMs: Number(jump.jumpAfterMs.toFixed(1)),
    jumpDetail: jump.jumpDetail,
    // Duration of local 16 ms probes. Browser dispatch contributes to the
    // sender-to-receiver measurement and can stall on the same host.
    scheduling: perPage.map(p=>({
      p95Ms: Number(p.timerP95Ms.toFixed(1)), worstMs: Number(p.timerWorstMs.toFixed(1)),
      tickHz: Number(p.simulationHz.toFixed(1)), discardedMs: Number(p.discardedMs.toFixed(1))
    })),
    latSamples: latencies.length,
  };
}

async function runBench() {
  console.log('Prefetching Three.js and PeerJS 1.5.5 for reliable multi-browser startup...');
  const [threeJs, peerJs] = await Promise.all([
    fetch('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js').then(r => r.text()),
    fetch('https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js').then(r => r.text()),
  ]);
  const cdnCache = { three: threeJs, peerjs: peerJs };

  const coordinator = createSupabaseCoordinator();
  const server = http.createServer((req, res) => {
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    if (coordinator.handleHttp(req, res, baseUrl)) return;
    const reqPath = new URL(req.url, baseUrl).pathname;
    if (reqPath === '/__bench/three.min.js') {
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
      res.end(cdnCache.three);
      return;
    }
    if (reqPath === '/__bench/peerjs.min.js') {
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
      res.end(cdnCache.peerjs);
      return;
    }
    const rel = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
    const filePath = path.join(ROOT, rel);
    if (!filePath.startsWith(ROOT) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404); res.end('Not found'); return;
    }
    if (rel === 'index.html') {
      let html = fs.readFileSync(filePath, 'utf8');
      html = html
        .replace('<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;700;800&display=swap" rel="stylesheet">', '')
        .replace('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', '/__bench/three.min.js')
        .replace('https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js', '/__bench/peerjs.min.js')
        .replace('\ndrawMapPreviews();', '\n/*bench*/')
        .replace('\ndrawPreviews();', '\n/*bench*/');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const shimScript = buildBenchShimScript(baseUrl);

  const results = [];
  const activeBrowsers = [];
  try {
    // Part A: Scaling Matrix (2, 4, 6, 8 players at 30 Hz, 60 Hz, 120 Hz)
    // Uses 1 dedicated Edge process per player up to 4P, and up to 4 Edge processes (2 isolated BrowserContexts each) for 6P/8P
    for (const playerCount of counts) {
      console.log(`\n=== Setting up ${playerCount}-player full mesh ===`);
      const browserCount = Math.min(playerCount, focused ? 1 : 4);
      const browsers = [];
      for (let i = 0; i < browserCount; i += 2) {
        const batchCount = Math.min(2, browserCount - i);
        const batchBrowsers = await Promise.all(Array.from({ length: batchCount }, () => launchBrowser()));
        for (const b of batchBrowsers) b.cdp._cdnCache = cdnCache;
        browsers.push(...batchBrowsers);
        activeBrowsers.push(...batchBrowsers);
      }
      const pages = [];
      for (let i = 0; i < playerCount; i++) {
        const b = browsers[i % browsers.length];
        pages.push(await createPage(b.cdp, shimScript, `P${i + 1}`));
      }
      await setupMeshAndStartRace(pages, baseUrl);
      const healthy = { oneWayMs: 0, jitterMs: 0, lossPct: 0, maxKBps: 0, isRelay: false };
      for (const mode of (focused ? ['adaptive'] : [30, 60, 120, 'adaptive'])) {
        const row = await measureWindow(pages, mode, healthy, 3500);
        row.scenario = 'Healthy LAN';
        results.push(row);
        console.log(`  [${playerCount}P | ${String(mode).padEnd(8)}] tx/rx=${row.txHzLink}/${row.rxHzLink} Hz/link (${row.txHzTotal}/${row.rxHzTotal} total) | lat=${row.latAvgMs}/${row.latMedMs}/${row.latP95Ms}ms | BW=${row.txKBps}/${row.rxKBps} KB/s | cpu=${row.cpuStepMs}ms | fps=${row.fps} | heap=${row.heapMB}MB | jit=${row.jitterMs}ms | dly=${row.delayMs}ms | jump=${row.maxJumpM}m`);
      }

      // Part B: Simulated Impaired Networks on 2P and 4P
      if (playerCount === 2 || playerCount === 4) {
        const impairments = [
          { name: 'Weak Wi-Fi', prof: { oneWayMs: 65, jitterMs: 25, lossPct: 4, maxKBps: 35, isRelay: false } },
          { name: 'High Latency (200ms)', prof: { oneWayMs: 100, jitterMs: 10, lossPct: 0, maxKBps: 0, isRelay: false } },
          { name: 'High Jitter (±40ms)', prof: { oneWayMs: 20, jitterMs: 40, lossPct: 1, maxKBps: 0, isRelay: false } },
          { name: 'Packet Loss (8%)', prof: { oneWayMs: 15, jitterMs: 5, lossPct: 8, maxKBps: 0, isRelay: false } },
          { name: 'BW Cap (15 KB/s)', prof: { oneWayMs: 15, jitterMs: 5, lossPct: 0, maxKBps: 15, isRelay: false } },
          { name: 'Constrained uplink (4 KB/s)', prof: { oneWayMs: 15, jitterMs: 5, lossPct: 0, maxKBps: 4, isRelay: false } },
          { name: 'TURN Relay', prof: { oneWayMs: 75, jitterMs: 15, lossPct: 2, maxKBps: 0, isRelay: true } },
        ];
        for (const imp of impairments) {
          for (const mode of (focused ? ['adaptive'] : [120, 'adaptive'])) {
            const row = await measureWindow(pages, mode, imp.prof, 4000);
            row.scenario = imp.name;
            results.push(row);
            console.log(`  [${playerCount}P | ${imp.name} | ${String(mode).padEnd(8)}] target=${row.targetHzAvg}Hz tx/rx=${row.txHzLink}/${row.rxHzLink} Hz/link | lat=${row.latAvgMs}/${row.latMedMs}/${row.latP95Ms}ms | drop=${row.drops} | buf=${row.maxBufB}B | jit=${row.jitterMs}ms | dly=${row.delayMs}ms | loss=${row.lossPct}% | jump=${row.maxJumpM}m`);
          }
        }
      }

      // Clean up pages, room, and processes before next player count
      for (let trial=0; playerCount===2 && trial<reconnects; trial++) {
        await Promise.all(pages.map(p=>p.evalFn(`
          window.__oldLink=Array.from(APEX_MULTIPLAYER_NET.links.values())[0].fast;
          window.__oldPacket=onlineRemoteCars[0].lastPacket;
          if(!__oldLink.open)throw Error('Channel was already closed');
        `)));
        disconnectStarted = Date.now();
        await pages[1-trial%2].evalFn('window.__oldLink.close()');
        await Promise.all(pages.map(p=>waitFor(()=>p.evalFn(`(()=>{
          const fast=Array.from(APEX_MULTIPLAYER_NET.links.values())[0]?.fast;
          const r=onlineRemoteCars[0];
          return fast!==__oldLink&&fast?.open&&r.hasSnapshot&&!r.linkLost&&r.lastPacket>__oldPacket;
        })()`),15000,'2P reconnect with a new channel and fresh state')));
        const reconnMs = Date.now() - disconnectStarted;
        disconnectStarted = 0;
        console.log(`  [2P | Reconnect] Mid-race DataChannel drop recovered in ${reconnMs} ms`);
      }
      await Promise.all(pages.map(p => p.evalFn(`window.APEX_MULTIPLAYER_NET.leaveAndClose()`).catch(() => {})));
      await Promise.all(pages.map(p => p.close()));
      await Promise.all(browsers.map(b => b.close()));
      activeBrowsers.length = 0;
    }

    if (focused) {
      console.log('Network-only run complete. Rendering disabled.',JSON.stringify(results));
      return;
    }
    // Part C: Peer-Loopback Latency & Jitter Precision Test (30 vs 60 vs 120 Hz, 5s each)
    console.log('\n=== Running PeerJS Loopback Latency & Jitter Comparison (30 vs 60 vs 120 Hz) ===');
    const lbBrowser = await launchBrowser();
    activeBrowsers.push(lbBrowser);
    lbBrowser.cdp._cdnCache = cdnCache;
    for (const hz of [30, 60, 120]) {
      const lp = await createPage(lbBrowser.cdp, shimScript, `loop-${hz}`);
      await lp.navigate(`${baseUrl}/tests/peer-loopback.html`);
      await lp.evalFn(`document.querySelector('#rateSelect').value = '${hz}'; document.querySelector('#loopback5s').click();`);
      const out = await waitFor(async () => {
        const t = await lp.evalFn(`document.querySelector('#output').textContent`);
        return t.includes('RESULT (') ? t : false;
      }, 25000, `loopback ${hz}Hz`);
      console.log(`  [${hz} Hz] ${out.split('\n').find(l => l.startsWith('RESULT'))}`);
      await lp.close();
    }

    console.log('\nBENCHMARK COMPLETE');
    console.log(JSON.stringify(results, null, 2));
  } finally {
    coordinator.closeAll();
    server.closeAllConnections?.();
    server.close();
    await Promise.all(activeBrowsers.map(b => b.close()));
  }
}

runBench().then(() => process.exit(0)).catch(err => {
  console.error('BENCHMARK FAILED:', err);
  process.exit(1);
});
