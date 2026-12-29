'use strict';

const CACHE_NAME = 'apex-v48';
const PRECACHE = [
  '/assets/barlow-condensed-500.woff2', '/assets/barlow-condensed-700.woff2', '/assets/barlow-condensed-800.woff2',
  '/assets/nurburgring24h.js?v=13', '/assets/suzuka.js?v=13', '/circuits.js?v=48', '/singapore.js?v=32', '/venues.js?v=48', '/trackside.js?v=48', '/maps.js?v=48', '/environment.js?v=42', '/dynamics.js?v=40', '/graphics.js?v=48', '/sound.js?v=42',
  '/driver.js?v=40', '/paddock.js?v=48', '/vehicles.js?v=43', '/effects.js?v=40', '/garage.js?v=42', '/garage.css?v=48', '/net-codec.js?v=46', '/lobby-ui.js?v=48', '/net.js?v=47',
  ...['classic', 'monaco', 'sepang', 'spa', 'silverstone', 'nurburgring24h', 'suzuka', 'singapore', 'shanghai', 'bahrain', 'cota', 'interlagos'].map(id => '/assets/' + id + '.svg'),
  '/CIRCUIT-LICENSE.md', '/', '/index.html', '/favicon.svg', '/google-logo.svg', '/manifest.webmanifest',
  '/icons/icon-192.png?v=2', '/icons/icon-512.png?v=2', '/icons/icon-maskable-512.png?v=2',
  '/apple-touch-icon.png?v=2'
];
const THREE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    let cache=null;
    try{cache=await caches.open(CACHE_NAME)}catch(_){}
    if(cache)await Promise.all([...PRECACHE, THREE_URL].map(url => cache.add(url).catch(() => null)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys().catch(()=>[]);
    await Promise.all(keys.filter(key => key.startsWith('apex-') && key !== CACHE_NAME).map(key => caches.delete(key).catch(()=>false)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (url.href === THREE_URL) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME).catch(()=>null);
      const cached = await cache?.match(request).catch(()=>null);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok && cache) await cache.put(request, response.clone()).catch(()=>{});
      return response;
    })());
    return;
  }

  if (url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      let cache=null;
      try{cache=await caches.open(CACHE_NAME)}catch(_){}
      try {
        const response = await fetch(request);
        if (!response.redirected && response.type !== 'opaqueredirect') {
          if (response.ok && cache) try{await cache.put(request, response.clone())}catch(_){}
          return response;
        }
      } catch (_) {}
      try{
        if(cache){
          const cached=await cache.match(request);
          if(cached&&!cached.redirected&&cached.type!=='opaqueredirect')return cached;
          const fallback=await cache.match('/index.html');
          if(fallback&&!fallback.redirected&&fallback.type!=='opaqueredirect')return fallback;
        }
      }catch(_){}
      return Response.error();
    })());
    return;
  }

  const isAppScript = /^\/(?:lobby-ui|net|net-codec|maps|circuits|dynamics|graphics|environment|sound|effects|vehicles|driver|paddock|garage)\.js$/.test(url.pathname);
  if (isAppScript || url.pathname === '/garage.css') {
    event.respondWith((async () => {
      let cache = null;
      try { cache = await caches.open(CACHE_NAME); } catch (_) {}
      try {
        const response = await fetch(request);
        if (response.ok && cache) try { await cache.put(request, response.clone()); } catch (_) {}
        return response;
      } catch (_) {
        if (cache) {
          const cached = await cache.match(request);
          if (cached) return cached;
        }
        return Response.error();
      }
    })());
    return;
  }

  const staticDestination = ['script', 'style', 'image', 'font', 'manifest'].includes(request.destination);
  const knownStaticPath = /^\/(?:favicon\.svg|manifest\.webmanifest|(?:icons\/.*)|(?:favicon-32|apple-touch-icon|og-image)\.(?:png|jpg)|(?:maps|net-codec)\.js)$/.test(url.pathname);
  if (!staticDestination && !knownStaticPath) return;
  // An exhausted or unavailable cache must never discard a successful
  // network response, especially on the first load after an update.
  const cachePromise = caches.open(CACHE_NAME).catch(()=>null);
  const updatePromise = cachePromise.then(cache => fetch(request).then(response => {
    if (response.ok && cache) return cache.put(request, response.clone()).catch(()=>{}).then(() => response);
    return response;
  }));
  event.waitUntil(updatePromise.then(() => {}, () => {}));
  event.respondWith(cachePromise.then(async cache => {
    const cached = await cache?.match(request).catch(()=>null);
    return cached || await updatePromise.catch(() => null) || Response.error();
  }));
});
