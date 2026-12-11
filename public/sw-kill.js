/* Kando Japanese - EMERGENCY KILL-SWITCH service worker.
 *
 * When this file is served at /sw.js, every browser that already has a Kando worker will:
 *   1. install it immediately (skipWaiting) - the normal worker waits, this one deliberately does not,
 *   2. delete EVERY Cache Storage entry for this origin,
 *   3. unregister itself, and
 *   4. reload its open tabs so they load straight from the network with no worker.
 * It never answers a fetch, so nothing is served from a cache while it is active.
 *
 * How to deploy it: docs/pwa-and-store-wrapper.md, section "Emergency kill switch".
 */
self.addEventListener('install', function () { self.skipWaiting(); });

self.addEventListener('activate', function (event) {
  event.waitUntil((async function () {
    try {
      var keys = await caches.keys();
      await Promise.all(keys.map(function (k) { return caches.delete(k); }));
    } catch (e) { /* keep going: unregistering matters most */ }
    try { await self.registration.unregister(); } catch (e) { /* ignore */ }
    try {
      var clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      clients.forEach(function (c) { try { c.navigate(c.url); } catch (e) { /* ignore */ } });
    } catch (e) { /* ignore */ }
  })());
});

// No fetch handler on purpose: all requests go to the network.
