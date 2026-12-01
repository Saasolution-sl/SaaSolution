/* Keeps the player's own files available offline so a reload while the network is down still starts the player.
 * It never touches /api/ or media (those are handled by the player itself). Network-first: updates apply as soon as online. */
const SHELL = 'mn-player-shell-v1';
const FILES = ['./index.html', './core.js', './player.js'];

self.addEventListener('install', (e) => { e.waitUntil(caches.open(SHELL).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('mn-player-shell-') && k !== SHELL).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.pathname.startsWith('/media-network-player/')) return;
  e.respondWith(fetch(e.request).then((res) => { const copy = res.clone(); if (res.ok) caches.open(SHELL).then((c) => c.put(e.request, copy)); return res; }).catch(() => caches.match(e.request).then((m) => m || caches.match('./index.html'))));
});
