var CACHE_NAME = "cft-calc-v6";
var ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./core.js",
  "./cloud.js",
  "./app.js",
  "./manifest.json",
  "./icons/icon.svg",
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(ASSETS);
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) { return caches.delete(k); })
      );
    })
  );
  self.clients.claim();
});

// Network-first: always fetch the latest deployed files when online, so the
// app updates immediately after every deploy. Cache is only a fallback for
// when the phone is offline (e.g. no signal on the yard/warehouse floor).
self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;
  // Firebase's own scripts and calls are left to the browser: caching them
  // buys nothing, and with no signal the app falls back to this phone's own
  // copy of the client list anyway.
  if (event.request.url.indexOf(self.location.origin) !== 0) return;
  // cache: "no-store" matters as much as network-first here. GitHub Pages
  // serves these files with max-age=600, so a plain fetch can be answered by
  // the browser's own HTTP cache — which is how a phone ended up running a
  // fresh index.html against a ten-minute-old app.js after a deploy.
  var fresh;
  try {
    fresh = fetch(event.request, { cache: "no-store" });
  } catch (e) {
    fresh = fetch(event.request);   // a browser that refuses the init must still work
  }
  event.respondWith(
    fresh
      .then(function (response) {
        var copy = response.clone();
        caches.open(CACHE_NAME).then(function (cache) {
          cache.put(event.request, copy);
        });
        return response;
      })
      .catch(function () {
        return caches.match(event.request);
      })
  );
});
