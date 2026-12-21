'use strict';
// Exercise the actual packaged executable with an isolated persistent profile.
const { _electron: electron } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'apexgp-windows-'));
const executablePath = path.resolve(process.argv[2] || 'dist/win-unpacked/ApexGP.exe');
console.log({ executablePath, profile });

async function run(reopen) {
  const args = ['--user-data-dir=' + profile];
  if (process.env.APEX_QA_ASAR) args.push(path.resolve(process.env.APEX_QA_ASAR));
  const app = await electron.launch({ executablePath, args, timeout: 90000 });
  const problems = [];
  try {
    const ctx = app.context();
    ctx.on('request', r => { if (/^(https?|wss?):/.test(r.url())) problems.push(r.url()); });
    ctx.on('response', r => { if (r.status() >= 400) { console.error(r.url()); problems.push(r.url()); } });
    await ctx.setOffline(true);
    const p = await app.firstWindow();
    p.on('pageerror', e => { console.error(e.message); problems.push(e.message); });
    p.on('console', m => { if (m.type() === 'error') console.error(m.text().slice(0, 300)); });
    p.setDefaultTimeout(60000);
    await p.waitForURL('apexgp://game/index.html');
    // Cold reload offline, including all scripts and fonts. Local responses use no-store.
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => typeof Loading !== 'undefined' && !Loading.active && S === 'menu');
    assert.deepEqual(await p.evaluate(() => [
      navigator.onLine, THREE.REVISION, typeof window.require, typeof window.Peer,
      document.querySelector('link[rel=manifest]'), !$('installNotice') && !$('downloadsBtn') && typeof window.apexUpdates?.check==='function'
    ]), [false, '128', 'undefined', 'function', null, true]);
    console.log('Offline menu', await p.evaluate(() => {
      const gl = renderer.getContext();
      return [innerWidth, innerHeight, gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)];
    }));
    await p.click('#settingsBtn');
    const quality = p.locator('section[aria-label="Graphics"] select');
    const map = p.locator('section[aria-label="HUD"] select');
    if (!reopen) {
      await quality.selectOption('Low');
      await p.click('[data-tab="HUD"]');
      await map.selectOption('follow');
    }
    assert.equal(await quality.inputValue(), 'Low');
    assert.equal(await map.inputValue(), 'follow');
    await p.click('#settingsClose');
    if (reopen) {
      assert.equal(await p.evaluate(() => camMode), 2);
      console.log('Persisted Low, Follow driver and Cockpit');
      await p.click('#modeSplitBtn');
      await p.click('#splitAiOffBtn');
      await p.evaluate(() => pickMap(7));
    } else {
      await p.click('#onlineBtn');
      await p.click('#googleSignIn');
      await p.waitForFunction(() => $('onlineError').textContent.includes('offline'));
      assert.equal(await p.isEnabled('#googleSignIn'), true);
      console.log('Offline sign-in message and retry passed');
      await p.click('#onlineBack');
      await p.evaluate(() => pickMap(0));
    }
    if (!reopen) await p.selectOption('#opponents', 'solo');
    await p.click('#goBtn');
    await p.waitForFunction(() => !Loading.active && S === 'race');
    assert.deepEqual(await p.evaluate(() => [activeMap.id, cars.length, splitRace]),
      reopen ? ['singapore', 2, true] : ['classic', 1, false]);
    await p.keyboard.down('w');
    await p.waitForFunction(() => pl.spd > 8);
    await p.keyboard.down('d');
    await p.waitForFunction(() => pl.st > .25);
    await p.keyboard.up('d');
    await p.keyboard.up('w');
    if (!reopen) {
      await p.keyboard.press('c');
      await p.waitForFunction(() => camMode === CAM_COCKPIT && MIR.single);
    }
    await p.waitForTimeout(1200);
    const times = await p.evaluate(() => new Promise(resolve => {
      const t = [];
      function sample(now) {
        t.push(now);
        if (t.length < 151) requestAnimationFrame(sample);
        else resolve(t.slice(1).map((x,i) => x-t[i]).sort((a,b) => a-b));
      }
      requestAnimationFrame(sample);
    }));
    console.log('Driving', await p.evaluate(() => [activeMap.id, cars.length, camMode, renderer.shadowMap.enabled]),
      'ms p50/95/99', [74,142,148].map(i => times[i].toFixed(1)));
    await p.screenshot({path: path.join(profile, reopen ? 'split.jpg' : 'solo.jpg')});
    await p.keyboard.press('Escape');
    await p.click('#quitRaceBtn');
    await p.waitForFunction(() => S === 'menu');
    assert.deepEqual(problems, []);
  } finally {
    await app.close();
  }
}

run(false).then(() => run(true)).then(() => console.log('PASS')).catch(e => {
  console.error(e);
  process.exitCode = 1;
});
