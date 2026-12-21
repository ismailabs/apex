'use strict';
const { app, BrowserWindow, Menu, protocol, session, shell, dialog, ipcMain } = require('electron');
const { authorize, project } = require('./oauth.cjs');
const path = require('node:path');
const fs = require('node:fs/promises');
const game = path.join(__dirname, 'game');
const types = {
  html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml',
  png: 'image/png', woff2: 'font/woff2', md: 'text/plain', txt: 'text/plain'
};
const home = 'apexgp://game/index.html';
const origins = [project, project.replace('https:', 'wss:'), 'wss://0.peerjs.com', 'https://0.peerjs.com'];
const policy = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
  "connect-src " + origins.join(' ') + "; " +
  "img-src 'self' data: blob:; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

// A stable origin keeps localStorage independent of the installation directory.
protocol.registerSchemesAsPrivileged([{
  scheme: 'apexgp', privileges: { standard: true, secure: true, supportFetchAPI: true }
}]);

async function serve(request) {
  const url = new URL(request.url);
  const match = /^\/(?:assets\/|vendor\/)?[a-z0-9_-]+(?:\.min)?\.([a-z0-9]+)$/i.exec(url.pathname);
  if (request.method !== 'GET' || url.host !== 'game' || !match || !Object.hasOwn(types, match[1]))
    return new Response(null, { status: 404 });
  try {
    const data = await fs.readFile(path.join(game, url.pathname.slice(1)));
    return new Response(data, { headers: {
      'Content-Type': types[match[1]] + (['html','js','css','md','txt'].includes(match[1]) ? '; charset=utf-8' : ''),
      'Content-Security-Policy': policy, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store'
    } });
  } catch {
    return new Response(null, { status: 404 });
  }
}

function installLogin(page) {
  let pending;
  const trusted = event => event.sender === page && event.senderFrame === page.mainFrame &&
    event.senderFrame.url === home;
  require('./updates.cjs')(ipcMain, trusted);
  const cancel = () => pending?.abort();
  page.on('did-start-navigation', details => {
    if (details.isMainFrame) cancel();
  });
  page.on('render-process-gone', cancel);
  page.on('destroyed', cancel);
  ipcMain.on('google:cancel', event => { if (trusted(event)) cancel(); });
  ipcMain.handle('google:start', async (event, challenge) => {
    if (!trusted(event) || pending) return { error: 'Sign-in unavailable. Please retry.' };
    pending = new AbortController();
    try {
      const result = await authorize(challenge, url => shell.openExternal(url), pending.signal);
      if (result.code && !main.isDestroyed()) {
        if (main.isMinimized()) main.restore();
        main.focus();
      }
      return result;
    } finally {
      pending = null;
    }
  });
}

let main;
function openGame() {
  Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([
    { role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }
  ]) : null);
  protocol.handle('apexgp', serve);
  const ses = session.defaultSession;
  ses.setPermissionRequestHandler((_contents, _permission, done) => done(false));
  ses.setPermissionCheckHandler(() => false);
  ses.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] },
    (details, done) => done({ cancel: !origins.includes(new URL(details.url).origin) }));
  main = new BrowserWindow({
    title: 'ApexGP', width: 1280, height: 720, minWidth: 640, minHeight: 360,
    useContentSize: true, backgroundColor: '#101218', show: false,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, webviewTag: false,
      preload: path.join(__dirname, 'preload.cjs') }
  });
  const page = main.webContents;
  installLogin(page);
  page.on('will-navigate', event => event.preventDefault());
  page.setWindowOpenHandler(({ url }) => {
    if (url === 'apexgp://game/CIRCUIT-LICENSE.md') {
      const credits = new BrowserWindow({ parent: main, title: 'Circuit credits', webPreferences: { sandbox: true } });
      credits.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
      credits.webContents.on('will-navigate', event => event.preventDefault());
      void credits.loadURL(url);
    } else if (url === 'https://www.openstreetmap.org/copyright') {
      void shell.openExternal('https://www.openstreetmap.org/copyright');
    }
    return { action: 'deny' };
  });
  main.once('ready-to-show', () => { main.maximize(); main.show(); });
  return main.loadURL(home);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  if (process.platform === 'win32') app.setAppUserModelId('my.ismailstudio.apexgp.playtest');
  app.on('second-instance', () => {
    if (main?.isMinimized()) main.restore();
    main?.focus();
  });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(openGame).catch(error => {
    if (main?.isDestroyed()) return;
    dialog.showErrorBox('ApexGP could not start', error.message);
    app.quit();
  });
}
