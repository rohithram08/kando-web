/* Kando Japanese service worker (G2). See docs/pwa-and-store-wrapper.md for the full policy.
 *
 * Summary of the policy (each rule has a unit test in src/pwa/__tests__/sw.test.ts):
 *  - Navigations: NETWORK-FIRST. The cached shell is only an offline/timeout fallback.
 *  - Precache: only /index.html, /offline.html, /manifest.json, /icons/icon-192.png (the minimal shell).
 *  - Runtime cache: only same-origin hashed /assets/* files the user actually loaded, bounded in size.
 *  - NEVER handled / never cached: /api/*, /storage/*, /data/* (stories), any non-GET, cross-origin,
 *    requests with Authorization, Range requests, and any response with Set-Cookie / Authorization /
 *    WWW-Authenticate / Cache-Control no-store|private, redirects, non-200 or non-basic responses.
 *  - Versioned caches (kando-shell-<v>, kando-assets-<v>); old ones deleted on activate.
 *  - NO skipWaiting on install and NO clients.claim: a new worker waits until the user accepts the
 *    "update available" prompt (message {type:'SKIP_WAITING'}) or all tabs close.
 *  - Emergency kill switch: see public/sw-kill.js and docs/pwa-and-store-wrapper.md.
 *
 * __SW_VERSION__ is replaced at build time by the kandoServiceWorker Vite plugin (vite.config.js).
 */
(function () {
  'use strict';

  var VERSION = '__SW_VERSION__';
  var PREFIX = 'kando-';
  var SHELL_CACHE = PREFIX + 'shell-' + VERSION;
  var ASSET_CACHE = PREFIX + 'assets-' + VERSION;
  var SHELL_KEY = '/index.html';
  var OFFLINE_KEY = '/offline.html';
  var PRECACHE = [SHELL_KEY, OFFLINE_KEY, '/manifest.json', '/icons/icon-192.png'];
  var MAX_ASSET_ENTRIES = 60;
  var NAV_TIMEOUT_MS = 8000;
  // Paths that are never SPA routes and must never be treated as the app shell.
  var NON_SPA_PREFIXES = ['/api/', '/storage/', '/assets/', '/data/', '/icons/', '/art/', '/docs/'];
  var ASSET_EXT = /\.(?:js|css|woff2?|png|jpe?g|webp|avif|svg|gif|ico|mp3|ogg|wav)$/i;

  // ---------- pure policy helpers (exported on self.kandoSwPolicy for tests) ----------

  function isSpaNavigationPath(pathname) {
    if (pathname === '/api' || pathname === '/storage') return false;
    for (var i = 0; i < NON_SPA_PREFIXES.length; i++) {
      if (pathname.indexOf(NON_SPA_PREFIXES[i]) === 0) return false;
    }
    var last = pathname.split('/').pop();
    return last.indexOf('.') === -1; // mirrors the vercel.json SPA rewrite: no dot in the last segment
  }

  /** Returns 'navigation' | 'asset' | 'precached' | null (null = do not touch, let the browser handle it). */
  function classifyRequest(request, origin) {
    if (request.method !== 'GET') return null;
    var url;
    try { url = new URL(request.url); } catch (e) { return null; }
    if (url.origin !== origin) return null;
    if (url.pathname === '/sw.js' || url.pathname === '/sw-kill.js') return null;
    if (request.headers && (request.headers.has('authorization') || request.headers.has('range'))) return null;
    if (request.mode === 'navigate') return isSpaNavigationPath(url.pathname) ? 'navigation' : null;
    if (url.pathname.indexOf('/assets/') === 0 && ASSET_EXT.test(url.pathname)) return 'asset';
    if (PRECACHE.indexOf(url.pathname) !== -1 && url.pathname !== SHELL_KEY) return 'precached';
    return null;
  }

  /** Can this response be stored? Browsers hide Set-Cookie from workers, so this is defence in depth;
   *  the real protection is that we only ever cache the URLs classified above. */
  function isCacheableResponse(response) {
    if (!response || response.status !== 200) return false;
    // fetch() of a same-origin URL yields 'basic'. 'default' is only ever a synthetic Response (never from the
    // network), accepted so the policy can be exercised in tests. cors/opaque/error are rejected.
    if (response.type && response.type !== 'basic' && response.type !== 'default') return false;
    if (response.redirected) return false;
    var h = response.headers;
    if (h.has('set-cookie') || h.has('set-cookie2') || h.has('authorization') || h.has('www-authenticate')) return false;
    var cc = (h.get('cache-control') || '').toLowerCase();
    if (cc.indexOf('no-store') !== -1 || cc.indexOf('private') !== -1) return false;
    if ((h.get('vary') || '').indexOf('*') !== -1) return false;
    return true;
  }

  function isHtml(response) {
    return (response.headers.get('content-type') || '').toLowerCase().indexOf('text/html') !== -1;
  }

  function assetUrlsInShell(html) {
    var out = [];
    var re = /(?:src|href)="(\/assets\/[^"#?]+)"/g;
    var m;
    while ((m = re.exec(html))) { if (out.indexOf(m[1]) === -1) out.push(m[1]); }
    return out;
  }

  // ---------- caches ----------

  async function storeShell(response) {
    var html = await response.text();
    if (html.indexOf('id="root"') === -1) return; // not the SPA shell: never store
    var cache = await caches.open(SHELL_CACHE);
    await cache.put(SHELL_KEY, new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } }));
  }

  async function trimAssets(cache) {
    var keys = await cache.keys();
    var extra = keys.length - MAX_ASSET_ENTRIES;
    for (var i = 0; i < extra; i++) await cache.delete(keys[i]); // oldest first
  }

  /** Cached shell is only usable offline if every hashed asset it references is cached too. */
  async function usableCachedShell() {
    var shells = await caches.open(SHELL_CACHE);
    var shell = await shells.match(SHELL_KEY);
    if (!shell) return null;
    var html = await shell.clone().text();
    var urls = assetUrlsInShell(html);
    if (urls.length === 0) return null;
    var assets = await caches.open(ASSET_CACHE);
    for (var i = 0; i < urls.length; i++) {
      if (!(await assets.match(urls[i]))) return null;
    }
    return shell;
  }

  async function offlineFallback() {
    var shell = await usableCachedShell();
    if (shell) return shell;
    var shells = await caches.open(SHELL_CACHE);
    var offline = await shells.match(OFFLINE_KEY);
    return offline || new Response('Offline', { status: 503, headers: { 'content-type': 'text/plain' } });
  }

  // ---------- handlers ----------

  function networkFirstNavigation(event) {
    var request = event.request;
    var timer;
    var timeout = new Promise(function (resolve) {
      timer = setTimeout(function () { resolve('timeout'); }, NAV_TIMEOUT_MS);
    });
    var network = fetch(request).then(function (res) {
      clearTimeout(timer);
      if (isCacheableResponse(res) && isHtml(res)) {
        event.waitUntil(storeShell(res.clone()).catch(function () {}));
      }
      return res;
    });
    return Promise.race([network, timeout]).then(function (winner) {
      if (winner === 'timeout') {
        network.catch(function () {}); // let the request finish in the background
        return offlineFallback();
      }
      return winner;
    }).catch(function () {
      clearTimeout(timer);
      return offlineFallback();
    });
  }

  async function cacheFirstAsset(event) {
    var cache = await caches.open(ASSET_CACHE);
    var hit = await cache.match(event.request);
    if (hit) return hit;
    var res = await fetch(event.request);
    // A missing chunk must stay a 404 for the page (stale-chunk prompt); never cache it, and never cache
    // an HTML body served for an asset URL.
    if (isCacheableResponse(res) && !isHtml(res)) {
      event.waitUntil(cache.put(event.request, res.clone()).then(function () { return trimAssets(cache); }).catch(function () {}));
    }
    return res;
  }

  async function cacheFirstPrecached(event) {
    var cache = await caches.open(SHELL_CACHE);
    var hit = await cache.match(event.request);
    return hit || fetch(event.request);
  }

  // ---------- lifecycle ----------

  self.addEventListener('install', function (event) {
    // No skipWaiting(): see header comment.
    event.waitUntil(
      caches.open(SHELL_CACHE).then(function (cache) {
        return cache.addAll(PRECACHE.map(function (u) { return new Request(u, { cache: 'reload' }); }));
      })
    );
  });

  self.addEventListener('activate', function (event) {
    // No clients.claim(): pages stay under the worker they loaded with until they reload.
    event.waitUntil(
      caches.keys().then(function (keys) {
        return Promise.all(keys.filter(function (k) {
          return k.indexOf(PREFIX) === 0 && k !== SHELL_CACHE && k !== ASSET_CACHE;
        }).map(function (k) { return caches.delete(k); }));
      })
    );
  });

  self.addEventListener('message', function (event) {
    var data = event.data || {};
    if (data.type === 'SKIP_WAITING') self.skipWaiting();
    else if (data.type === 'GET_VERSION' && event.source) event.source.postMessage({ type: 'VERSION', version: VERSION });
  });

  self.addEventListener('fetch', function (event) {
    var kind = classifyRequest(event.request, self.location.origin);
    if (kind === 'navigation') event.respondWith(networkFirstNavigation(event));
    else if (kind === 'asset') event.respondWith(cacheFirstAsset(event));
    else if (kind === 'precached') event.respondWith(cacheFirstPrecached(event));
    // else: no respondWith => the browser handles it normally (API, storage, stories, non-GET, cross-origin...)
  });

  self.kandoSwPolicy = {
    VERSION: VERSION, SHELL_CACHE: SHELL_CACHE, ASSET_CACHE: ASSET_CACHE, PRECACHE: PRECACHE,
    MAX_ASSET_ENTRIES: MAX_ASSET_ENTRIES, NAV_TIMEOUT_MS: NAV_TIMEOUT_MS,
    isSpaNavigationPath: isSpaNavigationPath, classifyRequest: classifyRequest,
    isCacheableResponse: isCacheableResponse, assetUrlsInShell: assetUrlsInShell,
  };
})();
