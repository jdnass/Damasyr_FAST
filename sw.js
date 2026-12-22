"use strict";
const PREFIX = "damasyr-fast-pwa-";
const CACHE = PREFIX + "expansion-v2";
const SHELL = ["./", "./index.html", "./styles.css?v=expansion-v2", "./course.js?v=expansion-v2", "./chapters-02-07.js?v=expansion-v2", "./chapters-17-20.js?v=expansion-v2", "./chapters-33-38.js?v=expansion-v2", "./chapters-49-54.js?v=expansion-v2", "./grammar-data.js?v=expansion-v2", "./grammar.js?v=expansion-v2", "./app.js?v=expansion-v2", "./pwa.js?v=expansion-v2", "./manifest.webmanifest", "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png"];
const scoped = url => url.origin === self.location.origin && url.href.startsWith(self.registration.scope);
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL.map(asset=>new Request(new URL(asset,self.registration.scope),{cache:"reload"})))).then(()=>self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== "GET" || !scoped(url) || request.headers.has("range")) return;
  if (request.mode === "navigate" || SHELL.some(asset => new URL(asset, self.registration.scope).href === url.href)) {
    event.respondWith(fetch(request,{cache:"no-cache"}).then(response => {
      if (response.ok) {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE).then(cache => cache.put(request, copy)).catch(()=>{}));
      }
      return response;
    }).catch(async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(request);
      if (cached) return cached;
      if (request.mode === "navigate") return await cache.match("./index.html") || Response.error();
      return Response.error();
    }));
  }
});

