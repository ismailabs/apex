'use strict';
// Only the QA process injects test doubles. No simulated users, shell hooks or
// coordinator are included in the installer. PeerJS and WebRTC remain real.
const { _electron: electron } = require('playwright-core');
const { createSupabaseCoordinator, buildSupabaseShimScript } = require('../tests/multiplayer-e2e.test.js');
const { project } = require('./oauth.cjs');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const coordinator = createSupabaseCoordinator(3000);
const executablePath = path.resolve(process.argv[2] || 'dist/win-unpacked/ApexGP.exe');
const apps = [], pages = [], problems = [];
const base = 'https://coordinator.invalid';

// Pass test-coordinator calls in memory. Do not relax the production CSP for QA.
async function mockServices(p, user) {
  const streams = new Map();
  await p.exposeFunction('fixture', (url, body, stream) => {
    if (!url) { streams.get(stream)?.emit('close'); streams.delete(stream); return; }
    assert(url.startsWith(base + '/__supa/'));
    return new Promise(resolve => {
      const req = Object.assign(new EventEmitter(), { url });
      if (stream) streams.set(stream, req);
      const res = {
        writeHead() {},
        write(chunk) {
          p.evaluate(([id, data]) => window.streams.get(id)?.onmessage?.({ data }),
            [stream, chunk.slice(6).trim()]).catch(() => {});
        },
        end: resolve
      };
      assert(coordinator.handleHttp(req, res, base));
      if (stream) resolve();
      else { req.emit('data', body); req.emit('end'); }
    });
  });
  await p.addInitScript(({ base, user }) => {
    window.streams = new Map();
    window.EventSource = class {
      constructor(url) {
        this.id = crypto.randomUUID();
        window.streams.set(this.id, this);
        window.fixture(url, null, this.id);
      }
      close() { window.streams.delete(this.id); window.fixture(null, null, this.id); }
    };
    window.fetch = async (url, options) => {
      if (url.startsWith(base)) return new Response(await window.fixture(url, options.body));
      if (url.includes('/auth/v1/token?grant_type=pkce')) {
        const { code_verifier, auth_code } = JSON.parse(options.body);
        const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code_verifier));
        const challenge = btoa(String.fromCharCode(...new Uint8Array(hash))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/, '');
        if (auth_code !== window.testCode || challenge !== window.testChallenge) throw Error('Invalid test exchange');
        window.pkceOK = true;
        return Response.json({ access_token: 'test-session', refresh_token: 'test-refresh', expires_in: 3600, token_type: 'bearer', user });
      }
      if (url.includes('/auth/v1/logout')) return new Response(null, {status: 204});
      throw Error('Unexpected SDK request ' + new URL(url).pathname);
    };
  }, {base, user});
  await p.addInitScript({ content: buildSupabaseShimScript(base) });
  await p.addInitScript(() => {
    // Keep the bundled SDK's real auth client. Replace only the room backend.
    const roomClient = window.supabase.createClient();
    Object.defineProperty(window, 'supabase', {
      configurable: true,
      set(sdk) {
        Object.defineProperty(window, 'supabase', { value: {
          createClient(...args) {
            const { auth } = sdk.createClient(...args);
            auth.onAuthStateChange((_event, session) => {
              window.__APEX_TEST_SUPA__.user = session?.user || null;
            });
            return { ...roomClient, auth };
          }
        } });
      }
    });
  });
}

async function client(name) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'apexgp-online-'));
  const app = await electron.launch({ executablePath, timeout: 90000,
    args: ['--user-data-dir=' + profile, '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding',
      ...(process.env.APEX_QA_ASAR ? [path.resolve(process.env.APEX_QA_ASAR)] : [])] });
  apps.push(app);
  await app.evaluate(({shell, BrowserWindow}) => {
    shell.openExternal = async url => { global.lastURL = url; };
    const win = BrowserWindow.getAllWindows()[0];
    win.webContents.setBackgroundThrottling(false);
    win.unmaximize();
    win.setContentSize(900, 520);
  });
  const p = await app.firstWindow();
  pages.push(p);
  p.setDefaultTimeout(65000);
  p.on('pageerror', e => { problems.push(e.message); console.error(name, e.message); });
  p.on('console', m => {
    if (m.type() === 'error' || m.text().includes('[peer] error')) console.log(name, m.text().slice(0, 180));
  });
  await app.context().route(project + '/**', r => { problems.push('Unexpected live Supabase request'); return r.abort(); });
  await mockServices(p, { id: randomUUID(), user_metadata: { full_name: name }, email: name + '@example.invalid' });
  await p.reload({waitUntil: 'domcontentloaded'});
  await p.waitForFunction(() => window.APEX_MULTIPLAYER_NET && !Loading.active);
  await p.evaluate(() => pickMap(0));
  await p.click('#onlineBtn');
  async function start() {
    await app.evaluate(() => { global.lastURL = null; });
    await p.click('#googleSignIn');
    for (let i = 0; i < 60; i++) {
      const raw = await app.evaluate(() => global.lastURL);
      if (raw) {
        const url = new URL(raw);
        assert.equal(url.origin, project);
        assert.equal(url.searchParams.get('provider'), 'google');
        return url.searchParams;
      }
      await p.waitForTimeout(200);
    }
    throw Error('No browser handoff: ' + await p.textContent('#onlineError'));
  }
  if (name === 'Host') {
    const first = await start();
    await p.click('#onlineBack');
    await p.waitForFunction(() => !$('googleSignIn').disabled);
    await assert.rejects(fetch(first.get('redirect_to')));
    await p.click('#onlineBtn');
  }
  const params = await start();
  const callback = new URL(params.get('redirect_to'));
  assert.equal(callback.hostname, 'localhost');
  const code = randomUUID();
  await p.evaluate(([code, challenge]) => {
    window.testCode = code; window.testChallenge = challenge;
  }, [code, params.get('code_challenge')]);
  callback.searchParams.set('code', code);
  assert.equal((await fetch(callback)).status, 200);
  await p.waitForSelector('#lobbyHome');
  assert(await p.evaluate(() => window.pkceOK && !JSON.stringify(localStorage).includes('test-session')));
  console.log(name, 'SDK PKCE and lobby passed');
  return p;
}

async function run() {
  const host = await client('Host');
  const guest = await client('Guest');
  await host.click('#createRoomBtn');
  await host.waitForSelector('#roomLobby');
  const code = (await host.textContent('#roomCode')).trim();
  assert.match(code, /^\d{4}$/);
  await guest.fill('#roomCodeInput', code);
  await guest.click('#joinRoomBtn');
  await guest.waitForSelector('#roomLobby');
  await host.selectOption('#roomLapCount', '1');
  await guest.waitForFunction(() => $('roomLapCount').value === '1');
  console.log('Room created, joined and lap selection synchronized');
  for (const p of pages) {
    await p.waitForFunction(() => [...window.APEX_MULTIPLAYER_NET.links.values()].some(x => x.fast?.open));
    await p.click('#readyBtn');
    await p.waitForFunction(() => $('readyBtn').textContent === 'Not Ready');
  }
  console.log('WebRTC open and both ready');
  await host.click('#startRaceBtn');
  await Promise.all(pages.map(p => p.waitForFunction(() => S === 'race' && onlineRaceMode && !Loading.active)));
  await Promise.all(pages.map(p => p.keyboard.down('w')));
  await Promise.all(pages.map(p => p.waitForFunction(() => pl.spd > 5 && onlineRemoteCars[0]?.hasSnapshot)));
  for (const p of pages) await p.keyboard.up('w');
  assert.deepEqual(problems, []);
  assert.deepEqual(coordinator.getRpcErrors(), []);
  console.log('PASS: both packaged clients drove and received remote snapshots');
}
run().catch(async e => {
  console.error(e);
  for (const p of pages) {
    console.log(await p.evaluate(() => ['onlineError','lobbyMessage','roomMessage'].map(id => document.getElementById(id)?.textContent)).catch(() => []));
  }
  process.exitCode = 1;
}).finally(async () => {
  coordinator.closeAll();
  await Promise.all(apps.map(a => a.close().catch(() => {})));
});
