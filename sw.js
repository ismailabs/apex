'use strict';

const CACHE_NAME = 'apex-v41';
const PRECACHE = [
  '/assets/barlow-condensed-500.woff2', '/assets/barlow-condensed-700.woff2', '/assets/barlow-condensed-800.woff2',
  '/assets/nurburgring24h.js?v=13', '/assets/suzuka.js?v=13', '/circuits.js?v=17', '/singapore.js?v=32', '/trackside.js?v=35', '/maps.js?v=35', '/environment.js?v=36', '/dynamics.js?v=40', '/graphics.js?v=38', '/sound.js?v=41',
  '/driver.js?v=40', '/paddock.js?v=41', '/vehicles.js?v=41', '/effects.js?v=40', '/garage.js?v=41', '/garage.css?v=41', '/net-codec.js?v=41', '/lobby-ui.js?v=41', '/net.js',
  ...['classic', 'monaco', 'sepang', 'spa', 'silverstone', 'nurburgring24h', 'suzuka', 'singapore'].map(id => '/assets/' + id + '.svg'),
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
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('apex-') && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (url.href === THREE_URL) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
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
  const cachePromise = caches.open(CACHE_NAME);
  const updatePromise = cachePromise.then(cache => fetch(request).then(response => {
    if (response.ok) return cache.put(request, response.clone()).then(() => response);
    return response;
  }));
  event.waitUntil(updatePromise.then(() => {}, () => {}));
  event.respondWith(cachePromise.then(async cache => {
    const cached = await cache.match(request);
    return cached || await updatePromise.catch(() => null) || Response.error();
  }));
});
