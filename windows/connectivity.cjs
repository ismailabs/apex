'use strict';
// Read-only provider checks. No Google account, room or application session.
const { _electron: electron } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { project } = require('./oauth.cjs');
async function probe() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'apexgp-connect-'));
  const app = await electron.launch({
    executablePath: path.resolve(process.argv[2] || 'dist/win-unpacked/ApexGP.exe'),
    args: ['--user-data-dir=' + profile], timeout: 90000
  });
  try {
    const p = await app.firstWindow();
    await p.waitForFunction(() => window.APEX_MULTIPLAYER_NET && !Loading.active, null, {timeout: 90000});
    const key = fs.readFileSync(path.join(__dirname, '../net.js'), 'utf8')
      .match(/SUPABASE_PUBLISHABLE_KEY = '([^']+)'/)[1];
    const status = await p.evaluate(async ([url, apikey]) => {
      const response = await fetch(url + '/auth/v1/settings', {headers: {apikey}, signal: AbortSignal.timeout(15000)});
      const google = (await response.json()).external?.google;
      const client = window.supabase.createClient(url, apikey, {
        auth: { persistSession: false, detectSessionInUrl: false, autoRefreshToken: false }
      });
      client.realtime.connect();
      const start = performance.now();
      while (!client.realtime.isConnected() && performance.now() - start < 15000)
        await new Promise(r => setTimeout(r, 100));
      const realtime = client.realtime.isConnected();
      await client.realtime.disconnect();
      return { google, realtime };
    }, [project, key]);
    console.log('Packaged app connectivity', status);
    assert.deepEqual(status, {google:true, realtime:true});
    await app.evaluate(({shell}) => { shell.openExternal = async url => { global.target = url; }; });
    await p.click('#onlineBtn');
    await p.click('#googleSignIn');
    await p.waitForFunction(() => $('googleSignIn').disabled);
    let target;
    for (let i=0; i<100 && !target; i++) {
      await p.waitForTimeout(100);
      target = await app.evaluate(() => global.target);
    }
    assert.equal(new URL(target).origin, project);
    const res = await fetch(target, {redirect: 'manual', signal: AbortSignal.timeout(15000)});
    assert.equal(res.status, 302);
    assert.equal(new URL(res.headers.get('location')).origin, 'https://accounts.google.com');
    await p.click('#onlineBack');
    await p.waitForFunction(() => !$('googleSignIn').disabled);
    console.log('PASS: actual authorization request returned a Google redirect. Stopped before account selection.');
  } finally { await app.close(); }
}
probe().catch(error => { console.error(error.message); process.exitCode = 1; });
