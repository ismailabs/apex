'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { authorize, project } = require('./oauth.cjs');
const challenge = 'a'.repeat(43);
const code = '11111111-1111-4111-8111-111111111111';

function request(url, options = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(url, { family: 4, agent: false, ...options }, res => {
      let body = '';
      res.on('data', d => { body += d; });
      res.on('end', () => resolve({ status: res.statusCode, body, headers: res.headers }));
    });
    req.on('error', reject);
    req.end();
  });
}
async function start() {
  const controller = new AbortController();
  let opened;
  const url = new Promise(resolve => { opened = resolve; });
  const result = authorize(challenge, opened, controller.signal, 10000);
  const target = new URL(await Promise.race([url, result.then(r => { throw Error(r.error); })]));
  assert.equal(target.origin, project);
  assert.equal(target.pathname, '/auth/v1/authorize');
  assert.equal(target.searchParams.get('provider'), 'google');
  assert.equal(target.searchParams.get('code_challenge_method'), 's256');
  assert.equal(target.searchParams.get('code_challenge'), challenge);
  const callback = new URL(target.searchParams.get('redirect_to'));
  assert.equal(callback.hostname, 'localhost');
  assert.match(callback.pathname, /^\/apexgp\/[0-9a-f]{48}$/);
  return { result, callback, controller };
}

test('only valid S256 challenges can start a browser flow', async () => {
  for (const invalid of [null, 1, {}, 'file:///example', challenge + '&provider=other']) {
    const answer = await authorize(invalid, () => assert.fail(), new AbortController().signal);
    assert.match(answer.error, /Invalid/);
  }
});

test('only the expected host, path, method and a single well-formed code complete login', async () => {
  const { result, callback } = await start();
  const valid = callback + '?code=' + code;
  assert.equal((await request(valid, { headers: { host: 'example.invalid' } })).status, 404);
  assert.equal((await request(valid, { method: 'POST' })).status, 404);
  assert.equal((await request(callback + '/other?code=' + code)).status, 404);
  assert.equal((await request(callback + '?access_token=bad')).status, 400);
  assert.equal((await request(valid + '&code=bad')).status, 400);
  const response = await request(valid);
  assert.equal(response.status, 200);
  assert.equal(response.headers['cache-control'], 'no-store');
  assert(!response.body.includes(code));
  assert.deepEqual(await result, { code });
  await assert.rejects(request(valid));
});

test('provider errors, cancel, timeout and browser failure leave no listener', async () => {
  const first = await start();
  await request(first.callback + '?error=access_denied&error_description=private');
  assert.doesNotMatch((await first.result).error, /private/);
  const second = await start();
  assert.notEqual(first.callback.pathname, second.callback.pathname);
  second.controller.abort();
  assert.match((await second.result).error, /cancelled/);
  await assert.rejects(request(second.callback));
  const signal = new AbortController().signal;
  assert.match((await authorize(challenge, () => {}, signal, 100)).error, /timed out/);
  assert.match((await authorize(challenge, async () => { throw Error(); }, signal)).error, /browser/);
});
