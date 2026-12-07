'use strict';
/* Offline shell for the new screen (next/). Scope is next/ only: the root sw.js keeps the old screen.
   html, js, css: network first (a deploy is picked up on the next load), cache only when the network is down.
   models and fonts: cache first (they never change under the same name).
   feed.json, agents.json, weather.json and anything cross-origin: not touched at all, so the network answers and a stale feed is never served from a cache (the stale badge still works offline). */
var CACHE_NAME = 'office-next-v1';
var SHELL = ['./', './combined.html', './manifest.json', './ui.css', './tv.css', './lang.js', './roomenv.js', './quality.js', './remember.js', './post.js', './ctxloss.js', './chars.js', './chars-rb.js', './screenglow.js', './traffic.js', './skyclock.js', './live.js', './tour.js', './wander.js', './workcycle.js', './camspring.js', './fullscreen.js', './roster.js', './names-en.js', './office-next.js', './ui-core.js', './ui.js', './feedretry.js', './keys.js', './newver.js', './wakelock.js', './swreg.js', './tv.js', '../7-three.min.js', '../o3loaders.js', '../1-icon-180.png', './fonts/IBMPlexSansArabic-Regular.woff2', './fonts/IBMPlexSansArabic-Bold.woff2', './models/f1.glb', './models/f2.glb', './models/m1.glb', './models/m2.glb', './models/m3.glb'];
var NEVER = /\/(feed|agents|weather)\.json$/;
var SCOPE_PATH = new URL('./', self.location.href).pathname, ROOT_PATH = new URL('../', self.location.href).pathname;
var OUTSIDE = [ROOT_PATH + '7-three.min.js', ROOT_PATH + 'o3loaders.js', ROOT_PATH + '1-icon-180.png'];

function keyOf(url) { var u = new URL(url); return u.origin + u.pathname; }

self.addEventListener('install', function (event) {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE_NAME).then(function (cache) {
    return Promise.all(SHELL.map(function (u) { return cache.add(new Request(u, { cache: 'reload' })).catch(function () { return null; }); }));
  }));
});

self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) { return k.indexOf('office-next-') === 0 && k !== CACHE_NAME ? caches.delete(k) : null; }));
  }).then(function () { return self.clients.claim(); }));
});

function networkFirst(request) {
  var key = keyOf(request.url);
  return fetch(request).then(function (res) {
    if (res && res.ok && res.type === 'basic') { var copy = res.clone(); caches.open(CACHE_NAME).then(function (c) { return c.put(key, copy); }); }
    return res;
  }).catch(function () {
    return caches.match(key).then(function (hit) { if (hit) { return hit; } throw new Error('offline and not cached'); });
  });
}

function cacheFirst(request) {
  var key = keyOf(request.url);
  return caches.match(key).then(function (hit) {
    if (hit) { return hit; }
    return fetch(request).then(function (res) {
      if (res && res.ok && res.type === 'basic') { var copy = res.clone(); caches.open(CACHE_NAME).then(function (c) { return c.put(key, copy); }); }
      return res;
    });
  });
}

self.addEventListener('fetch', function (event) {
  var req = event.request, u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== self.location.origin || NEVER.test(u.pathname)) { return; }
  var inScope = u.pathname.indexOf(SCOPE_PATH) === 0;
  if (!inScope && OUTSIDE.indexOf(u.pathname) < 0) { return; }
  if (/\/(models|fonts)\//.test(u.pathname)) { event.respondWith(cacheFirst(req)); return; }
  event.respondWith(networkFirst(req));
});
