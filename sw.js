'use strict';

const scope = self.registration.scope;
const prefix = 'ngabrag-pwa:' + scope + ':';
const release = 'edge-popup-20261214';
const cacheName = prefix + release;
const shell = new URL('./index.html', scope).href;
const refreshOnRead = new Set(['./firebase-config.js', './manifest.webmanifest']
  .map(path => new URL(path, scope).href));
// Critical game code must be cached as a complete, internally consistent
// release. Missing nonessential sounds/icons must not block the whole update.
const essentials = [
  './index.html',
  './pwa.js',
  './multiplayer.js',
  './multiplayer-fleet.js',
  './multiplayer-alliance.js',
  './multiplayer-combat.js',
  './multiplayer-world.js',
  './multiplayer-chat.js',
  './multiplayer-occupancy.js',
  './narrative.js',
  './economy-balance.js',
  './robot-system.js',
  './ui-icons.js',
  './reading.js',
  './reading.css',
  './learning-arena.js',
  './learning-arena.css',
  './combat-elements.js',
  './hero-style-catalog.js',
  './src/core/game-state.js',
  './src/visual/visual-remastered.js',
  './src/world/living-city.js',
  './src/world/pedestrian-navigation.js',
  './src/world/solid-collision.js',
  './src/world/advanced-physics.js',
  './src/world/living-traffic.js',
  './src/ui/full-world-map.js',
  './src/ui/hero-phone.js',
  './src/ui/hero-phone.css',
  './src/world/smart-society.js',
  './src/world/survival-life.js',
  './src/world/world-crisis.js',
  './src/audio/sound-engine.js',
  './src/combat/equipment-arsenal.js',
  './src/economy/shop-controller.js',
  './src/economy/business-empire.js',
  './src/hero/rig-factory.js',
  './src/hero/hero-controller.js',
  './src/hero/physique-system.js',
  './src/combat/combat-evolution.js',
  './src/combat/jurus-system.js',
  './src/combat/aerial-encounter.js',
  './src/combat/throwables.js',
  './src/ui/player-hints.js',
  './src/ui/edge-popups.js',
  './src/ui/edge-popups.css',
  './firebase-config.js',
  './manifest.webmanifest',
  './vendor/three-r128.min.js',
  './vendor/tailwind.min.js'
].map(path => new URL(path, scope).href);
const extras = [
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
].map(path => new URL(path, scope).href);
const files = new Set([...essentials, ...extras]);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    // If a required file is missing, reject installation. The old worker and
    // its working offline release remain available until a valid update exists.
    await cache.addAll(essentials.map(url => new Request(url, { cache: 'reload' })));
    await Promise.all(extras.map(async url => {
      try {
        const response = await fetch(new Request(url, { cache: 'reload' }));
        if (response.ok) await cache.put(url, response);
      } catch (error) { /* Extra media is optional, and remains network-fallback. */ }
    }));
    // Leave the new worker waiting while someone is playing. The page requests
    // activation when it can reload safely (or it activates when all tabs close).
    // One-time bridge: older deployed pwa.js versions cannot message a waiting
    // worker. This specific release takes over immediately so those clients can
    // reach the new updater; later releases do not automatically take over.
    if (release === 'pwa-safe-background-update-20261130') await self.skipWaiting();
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
  if (event.data === 'ngabrag-activate') event.waitUntil(self.skipWaiting());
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
