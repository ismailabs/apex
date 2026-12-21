'use strict';
const http = require('node:http');
const { randomBytes } = require('node:crypto');
const project = 'https://risraghcgwcokqqrqkkx.supabase.co';

// The renderer supplies only the SDK's S256 challenge. Neither URLs nor shell
// arguments from the renderer are accepted. The verifier stays with Supabase JS.
async function authorize(challenge, openBrowser, signal, timeout = 180000) {
  if (typeof challenge !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(challenge))
    return { error: 'Invalid sign-in request.' };
  const path = '/apexgp/' + randomBytes(24).toString('hex');
  const servers = [];
  let callback, finish;
  const result = new Promise(resolve => { finish = resolve; });
  let settled = false;
  function complete(value) {
    if (settled) return;
    settled = true;
    finish(value);
  }
  const cancel = () => complete({ error: 'Sign-in cancelled.' });
  function handle(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Connection', 'close');
    if (settled || !callback || req.method !== 'GET' || req.headers.host !== callback.host ||
        req.url.split('?')[0] !== path || req.url.length > 4096) {
      res.writeHead(404).end();
      return;
    }
    const params = new URL(req.url, callback).searchParams;
    if (params.has('error') || params.has('error_code')) {
      res.end('Sign-in was cancelled or failed. Return to ApexGP to retry.');
      complete({ error: 'Google sign-in did not complete. Please try again.' });
      return;
    }
    const codes = params.getAll('code');
    if (codes.length !== 1 || !/^[a-zA-Z0-9_-]{16,256}$/.test(codes[0])) {
      res.writeHead(400).end('Invalid sign-in response.');
      return;
    }
    res.end('Return to ApexGP to finish signing in. You can close this tab.');
    complete({ code: codes[0] });
  }

  function listen(host, port) {
    return new Promise((resolve, reject) => {
      const server = http.createServer({ maxHeaderSize: 16384 }, handle);
      servers.push(server);
      server.maxConnections = 8;
      server.setTimeout(5000, socket => socket.destroy());
      server.on('error', reject);
      server.listen({ host, port, exclusive: true }, () => resolve(server.address().port));
    });
  }

  signal.addEventListener('abort', cancel, { once: true });
  const timer = setTimeout(() => complete({ error: 'Sign-in timed out. Please try again.' }), timeout);
  try {
    const port = await listen('127.0.0.1', 0);
    // localhost may resolve to either family. Never bind a public interface.
    try { await listen('::1', port); }
    catch (e) { if (!['EAFNOSUPPORT', 'EADDRNOTAVAIL'].includes(e.code)) throw e; }
    if (signal.aborted || settled) return { error: 'Sign-in cancelled.' };
    callback = new URL('http://localhost:' + port + path);
    const url = new URL('/auth/v1/authorize', project);
    url.search = new URLSearchParams({
      provider: 'google', redirect_to: callback.href,
      code_challenge: challenge, code_challenge_method: 's256'
    });
    Promise.resolve(openBrowser(url.href)).catch(() => complete({ error: 'Could not open your browser.' }));
    return await result;
  } catch {
    return { error: 'Could not start local Google sign-in. Please try again.' };
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', cancel);
    for (const server of servers) {
      server.close();
      server.closeAllConnections();
    }
  }
}

module.exports = { authorize, project };
