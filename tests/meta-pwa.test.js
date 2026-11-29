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
assert.strictEqual(html.match(/<meta property="og:image:width" content="(\d+)"/)?.[1], '1200');
assert.strictEqual(html.match(/<meta property="og:image:height" content="(\d+)"/)?.[1], '630');

const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
assert.strictEqual(manifest.id, '/');
assert.strictEqual(manifest.name, 'Apex GP');
assert.strictEqual(manifest.short_name, 'Apex GP');
assert.strictEqual(manifest.start_url, '/');
assert.strictEqual(manifest.scope, '/');
assert.strictEqual(manifest.display, 'standalone');
assert.deepStrictEqual(manifest.display_override, ['fullscreen', 'standalone']);
assert.strictEqual(manifest.orientation, 'landscape');
assert.strictEqual(manifest.background_color, '#101318');
assert.strictEqual(manifest.theme_color, '#101318');
assert(manifest.categories.includes('games'));
assert.strictEqual(manifest.lang, 'en');
for (const icon of manifest.icons) {
  const iconPath = path.join(root, icon.src.replace(/^\//, ''));
  assert(fs.existsSync(iconPath), `manifest icon missing: ${icon.src}`);
  const expected = icon.sizes.split('x').map(Number);
  assert.deepStrictEqual(pngSize(iconPath), expected, `${icon.src} dimensions mismatch`);
}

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
