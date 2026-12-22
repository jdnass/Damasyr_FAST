"use strict";
const PREFIX = "damasyr-fast-pwa-";
const CACHE = PREFIX + "complete-v3";
const SHELL = ["./", "./index.html", "./styles.css?v=complete-v3", "./course.js?v=complete-v3", "./chapters-02-07.js?v=complete-v3", "./chapters-08-10.js?v=complete-v3", "./chapters-11-13.js?v=complete-v3", "./chapters-14-16.js?v=complete-v3", "./chapters-17-20.js?v=complete-v3", "./chapters-21-26.js?v=complete-v3", "./chapters-27-32.js?v=complete-v3", "./chapters-33-38.js?v=complete-v3", "./chapters-39-44.js?v=complete-v3", "./chapters-45-48.js?v=complete-v3", "./chapters-49-54.js?v=complete-v3", "./chapters-55-64.js?v=complete-v3", "./grammar-data.js?v=complete-v3", "./grammar.js?v=complete-v3", "./app.js?v=complete-v3", "./pwa.js?v=complete-v3", "./manifest.webmanifest", "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png"];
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

