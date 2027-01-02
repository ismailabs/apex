// Run from the repo root: node tests/meta-pwa.test.js
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const requiredMeta = [
  'property="og:type"', 'property="og:site_name"', 'property="og:title"',
  'property="og:description"', 'property="og:url"', 'property="og:image"',
  'property="og:image:secure_url"', 'property="og:image:type"',
  'property="og:image:width"', 'property="og:image:height"', 'property="og:image:alt"',
  'name="twitter:card"', 'name="twitter:title"', 'name="twitter:description"',
  'name="twitter:image"', 'name="twitter:image:alt"'
];
for (const tag of requiredMeta) assert(html.includes(tag), `missing metadata tag ${tag}`);
const iconLinks = [...html.matchAll(/<link\b[^>]*rel="icon"[^>]*>/g)];
assert.deepStrictEqual(iconLinks.map(match => match[0]), ['<link rel="icon" href="./favicon.svg" type="image/svg+xml" sizes="any">']);
assert(html.includes('<link rel="apple-touch-icon" href="./apple-touch-icon.png?v=2">'));

const imageUrl = html.match(/<meta property="og:image" content="([^"]+)"/);
assert(imageUrl, 'og:image URL missing');
const parsedImageUrl = new URL(imageUrl[1]);
assert.strictEqual(parsedImageUrl.origin, 'https://apex.ismailstudio.my');
assert.strictEqual(parsedImageUrl.pathname, '/og-image.png');
const ogImagePath = path.join(root, parsedImageUrl.pathname.slice(1));
assert(fs.existsSync(ogImagePath), 'referenced OG image file missing');
const pngSize = file => {
  const data = fs.readFileSync(file);
  assert(data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])), `${file} is not PNG`);
  return [data.readUInt32BE(16), data.readUInt32BE(20)];
};
assert.deepStrictEqual(pngSize(ogImagePath), [1200, 630], 'OG image dimensions do not match metadata');
assert(fs.statSync(ogImagePath).size < 300 * 1024, 'OG image exceeds 300 KB WhatsApp link-preview limit');
assert.strictEqual(html.match(/<meta property="og:image:width" content="(\d+)"/)?.[1], '1200');
assert.strictEqual(html.match(/<meta property="og:image:height" content="(\d+)"/)?.[1], '630');

const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
assert.strictEqual(manifest.id, '/');
assert.strictEqual(manifest.name, 'Apex GP');
assert.strictEqual(manifest.short_name, 'Apex GP');
assert.strictEqual(manifest.start_url, '/');
assert.strictEqual(manifest.scope, '/');
assert.strictEqual(manifest.display, 'fullscreen');
assert(!Object.hasOwn(manifest, 'display_override'));
assert.strictEqual(manifest.orientation, 'any');
assert.strictEqual(manifest.background_color, '#101318');
assert.strictEqual(manifest.theme_color, '#101318');
assert(manifest.categories.includes('games'));
assert.strictEqual(manifest.lang, 'en');
for (const icon of manifest.icons) {
  const parsedIcon = new URL(icon.src, 'https://apex.ismailstudio.my');
  assert.strictEqual(parsedIcon.search, '?v=2');
  const iconPath = path.join(root, parsedIcon.pathname.replace(/^\//, ''));
  assert(fs.existsSync(iconPath), `manifest icon missing: ${icon.src}`);
  const expected = icon.sizes.split('x').map(Number);
  assert.deepStrictEqual(pngSize(iconPath), expected, `${icon.src} dimensions mismatch`);
}

const serviceWorker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
assert(serviceWorker.split('const THREE_URL')[0].includes("'/google-logo.svg'"), 'precache the sign-in icon for offline reloads');
assert(html.includes('<title>ApexGP</title>'));
assert(serviceWorker.includes("const CACHE_NAME = 'apex-v60'"), 'service worker cache version must be bumped');
const worldRoad=require('../world-road');
assert.equal(worldRoad.LENGTH,200000);
assert.equal(worldRoad.revision,5);
assert(html.includes("circuitDistances.push('200 km')")&&serviceWorker.includes("'/assets/world.svg'"));
const lobby=fs.readFileSync(path.join(root,'lobby-ui.js'),'utf8');
assert(lobby.includes("from './net.js?v=52'")&&serviceWorker.includes("'/net.js?v=52'"),'cache the matching room transport');
for(const file of ['assets/nurburgring24h.js','assets/suzuka.js','assets/circuit-light.js','circuit-fx.js','circuit-render.js','maps.js','venues.js','trackside.js','singapore.js','circuits.js','environment.js','graphics.js','sound.js','effects.js','vehicles.js','dynamics.js','garage.js','garage.css','world-terrain.js','world-sim.js','world-art.js','world-road.js','world-scene.js','world-run.js','driver.js','paddock.js','lobby-ui.js','net-codec.js']){
  const version=['assets/circuit-light.js','circuit-fx.js','circuit-render.js','graphics.js','garage.js','garage.css','environment.js','maps.js','singapore.js','venues.js','trackside.js'].includes(file)?60:file.startsWith('assets/')?13:
    ['paddock.js','world-run.js','world-road.js','world-sim.js','world-terrain.js','world-scene.js'].includes(file)?58:
    file.startsWith('world-')||['vehicles.js','dynamics.js','sound.js','effects.js','lobby-ui.js'].includes(file)?57:
    file==='driver.js'?59:file==='circuits.js'?48:
    file==='net-codec.js'?46:
    null;
  assert(version,'missing expected version for '+file);
  const asset=file+'?v='+version;
  assert(html.includes(asset)&&serviceWorker.includes('/'+asset),'cache matches '+file);
}
for(const weight of [500,700,800]){
  const font='assets/barlow-condensed-'+weight+'.woff2';
  assert(serviceWorker.includes('/'+font)&&fs.existsSync(path.join(root,font)),font);
}
assert(serviceWorker.includes('cache.add(url).catch'), 'precache failures must not block service worker install');
assert(!serviceWorker.includes('cache.addAll('), 'one failed precache resource must not abort installation');
assert(serviceWorker.includes('!response.redirected'), 'navigation must not return redirected responses');
assert(serviceWorker.includes('return Response.error();'), 'navigation fallback must always return a Response');

const helper = html.match(/\/\*INSTALL-ELIGIBILITY-START\*\/([\s\S]*?)\/\*INSTALL-ELIGIBILITY-END\*\//);
assert(helper, 'install eligibility markers missing');
const shouldShowInstall = new Function(`${helper[1]}; return shouldShowInstall;`)();
const now = 2_000_000_000_000;
assert(shouldShowInstall({ ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', now }), 'iOS should show install instructions');
assert(shouldShowInstall({ ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X)', maxTouchPoints: 5, now }), 'iPadOS should be detected when it reports Macintosh');
assert(!shouldShowInstall({ ua: 'Mozilla/5.0 (iPhone)', standalone: true, now }), 'standalone app should suppress notice');
assert(!shouldShowInstall({ ua: 'Mozilla/5.0 (Windows NT 10.0)', dismissedAt: now - 13 * 86400000, now, hasPromptEvent: true }), '14-day dismissal cooldown should suppress notice');
assert(shouldShowInstall({ ua: 'Mozilla/5.0 (Windows NT 10.0)', dismissedAt: now - 15 * 86400000, now, hasPromptEvent: true }), 'expired dismissal should permit notice');
assert(shouldShowInstall({ ua: 'Mozilla/5.0 (Windows NT 10.0)', now, hasPromptEvent: true }), 'Chromium prompt event should permit notice');
assert(!shouldShowInstall({ ua: 'Mozilla/5.0 (Windows NT 10.0)', now }), 'desktop without prompt should not show notice');

console.log('meta and PWA tests passed');
