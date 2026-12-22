"use strict";
const PREFIX = "damasyr-fast-pwa-";
const CACHE = PREFIX + "pilot-v1";
const SHELL = ["./", "./index.html", "./styles.css?v=pilot-v1", "./course.js?v=pilot-v1", "./grammar-data.js?v=pilot-v1", "./grammar.js?v=pilot-v1", "./app.js?v=pilot-v1", "./pwa.js?v=pilot-v1", "./manifest.webmanifest", "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png"];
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

