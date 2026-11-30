'use strict';

const scope = self.registration.scope;
const prefix = 'ngabrag-pwa:' + scope + ':';
const release = 'multiplayer-shared-world-20261130';
const cacheName = prefix + release;
const shell = new URL('./index.html', scope).href;
const refreshOnRead = new Set(['./firebase-config.js', './manifest.webmanifest']
  .map(path => new URL(path, scope).href));
const files = new Set([
  './index.html',
  './pwa.js',
  './multiplayer.js',
  './multiplayer-combat.js',
  './multiplayer-world.js',
  './narrative.js',
  './reading.js',
  './reading.css',
  './learning-arena.js',
  './learning-arena.css',
  './combat-elements.js',
  './hero-style-catalog.js',
  './src/core/game-state.js',
  './src/audio/sound-engine.js',
  './src/economy/shop-controller.js',
  './src/hero/rig-factory.js',
  './src/hero/hero-controller.js',
  './src/hero/physique-system.js',
  './src/combat/jurus-system.js',
  './firebase-config.js',
  './manifest.webmanifest',
  './vendor/three-r128.min.js',
  './vendor/tailwind.min.js',
  './assets/ambient/rain-natural.mp3',
  './assets/voices/male-hurt-1.mp3',
  './assets/voices/male-hurt-2.mp3',
  './assets/voices/male-scream.mp3',
  './assets/voices/female-hurt-1.mp3',
  './assets/voices/female-hurt-2.mp3',
  './assets/voices/female-hurt-3.mp3',
  './assets/voices/female-hurt-4.mp3',
  './assets/voices/female-scream.mp3',
  './icons/ngabrag-favicon-64.png',
  './icons/ngabrag-logo-180.png',
  './icons/ngabrag-logo-192.png',
  './icons/ngabrag-logo-512.png',
  './icons/ngabrag-logo-maskable-512.png'
].map(path => new URL(path, scope).href));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll([...files].map(url => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data === 'ngabrag-release') event.ports[0]?.postMessage(release);
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const index = new URL(shell);
  const base = new URL(scope);
  const isLaunch = request.mode === 'navigate' && url.origin === base.origin &&
    (url.pathname === base.pathname || url.pathname === index.pathname);
  if (!isLaunch && !files.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const key = isLaunch ? shell : url.href;
    if (refreshOnRead.has(key)) {
      try {
        const response = await fetch(new Request(request, { cache: 'no-cache' }));
        if (response.ok) {
          await cache.put(key, response.clone());
          return response;
        }
      } catch (error) {
        // Fall back to the cached release while offline.
      }
    }
    return (await cache.match(key)) || fetch(request);
  })());
});
