'use strict';

const CACHE_NAME = 'apex-v1';
const PRECACHE = [
  '/', '/index.html', '/favicon.svg', '/manifest.webmanifest',
  '/icons/icon-192.png', '/icons/icon-512.png', '/icons/icon-maskable-512.png',
  '/favicon-32.png', '/apple-touch-icon.png'
];
const THREE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(PRECACHE);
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
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request);
        if (response.ok) await cache.put(request, response.clone());
        return response;
      } catch (_) {
        return (await cache.match(request)) || (await cache.match('/index.html')) || Response.error();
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
