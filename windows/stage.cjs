'use strict';
// Stage the shared game for the installed apps. No website files are edited.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const game = path.join(__dirname, 'game');
const read = file => fs.readFileSync(file, 'utf8');
let html = read(path.join(root, 'index.html'));

function replace(pattern, value) {
  const next = html.replace(pattern, value);
  if (next === html) throw Error('Check desktop packaging for ' + pattern);
  html = next;
}

fs.rmSync(game, { recursive: true, force: true });
fs.mkdirSync(path.join(game, 'vendor'), { recursive: true });
for (const file of [
  'assets', 'CIRCUIT-LICENSE.md', 'favicon.svg', 'google-logo.svg', 'apple-touch-icon.png',
  'release.js', 'updates.css', 'updates.js', 'garage.css', 'garage.js', 'dynamics.js', 'graphics.js', 'net-codec.js', 'sound.js', 'lobby-ui.js',
  'vehicles.js', 'effects.js', 'circuits.js', 'singapore.js', 'maps.js', 'environment.js', 'trackside.js'
]) fs.cpSync(path.join(root, file), path.join(game, file), { recursive: true });

let notices = read(path.join(game, 'assets/NOTICES.txt'));
for (const [pkg, source, cdn] of [
  ['three', 'build/three.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'],
  ['@supabase/supabase-js', 'dist/umd/supabase.js', 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.0/dist/umd/supabase.js'],
  ['peerjs', 'dist/peerjs.min.js', 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js']
]) {
  const dir = path.join(__dirname, 'node_modules', pkg);
  const target = 'vendor/' + path.basename(source);
  replace(cdn, target);
  fs.copyFileSync(path.join(dir, source), path.join(game, target));
  const version = JSON.parse(read(path.join(dir, 'package.json'))).version;
  notices += '\n\n' + pkg + ' ' + version + ' (' + cdn + ')\n' + read(path.join(dir, 'LICENSE'));
}
fs.writeFileSync(path.join(game, 'NOTICES.txt'), notices);

replace(/<!--web-->[\s\S]*?<!--\/web-->/g, '');
if (/id="downloadsBtn"|installNotice|downloads\.(js|css)/.test(html)) throw Error('Web UI in app');
if (require('../release.js').version !== require('./package.json').version) throw Error('Check app version');
// Preserve the site's lobby, RPCs, Realtime and PeerJS code. Only replace web auth.
const net = read(path.join(root, 'net.js'));
if (!net.includes("const SUPABASE_URL = '" + require('./oauth.cjs').project + "';"))
  throw Error('Check the Supabase project before shipping');
const desktopNet = net
  .replace('  auth: {', '  global: { fetch: desktopFetch },\n  auth: {')
  .replace(/persistSession: true,\s*detectSessionInUrl: true,/, "persistSession: false, detectSessionInUrl: false, flowType: 'pkce',")
  .replace(/export async function signInGoogle\(\) \{[\s\S]*?\r?\n\}/,
    "import {signInDesktop, desktopFetch} from './login.js';\nexport function signInGoogle() { return signInDesktop(client); }")
  .replace('client.auth.signOut()', "client.auth.signOut({scope: 'local'})");
if (!desktopNet.includes("flowType: 'pkce'") || !desktopNet.includes('signInDesktop(client)') ||
    !desktopNet.includes("scope: 'local'")) throw Error('Check desktop authentication adapters');
fs.writeFileSync(path.join(game, 'net.js'), desktopNet);
fs.copyFileSync(path.join(__dirname, 'login.mjs'), path.join(game, 'login.js'));

// Externalize the classic scripts in document order so CSP can forbid inline JS.
replace(' onclick="location.reload()"', '');
replace('const Loading=(()=>{', "document.getElementById('loadRetry').onclick=()=>location.reload();\nconst Loading=(()=>{");
let n = 0;
html = html.replace(/<script( type="module")?>([\s\S]*?)<\/script>/g, (_, type, source) => {
  const file = 'entry-' + (++n) + '.js';
  fs.writeFileSync(path.join(game, file), source);
  return '<script' + (type || '') + ' src="' + file + '"></script>';
});
if (/<script[^>]+src="https?:|serviceWorker\.register|beforeinstallprompt/.test(html))
  throw Error('Unexpected network script or PWA entry point');
fs.writeFileSync(path.join(game, 'index.html'), html);
