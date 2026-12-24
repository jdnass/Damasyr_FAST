"use strict";
const PREFIX = "damasyr-fast-pwa-";
const CACHE = PREFIX + "audio-v4-vocab-shuffle-audio-order-v1";
const SHELL = ["./", "./index.html", "./styles.css?v=audio-v4", "./course.js?v=audio-v4", "./chapters-02-07.js?v=audio-v4", "./chapters-08-10.js?v=audio-v4", "./chapters-11-13.js?v=audio-v4", "./chapters-14-16.js?v=audio-v4", "./chapters-17-20.js?v=audio-v4", "./chapters-21-26.js?v=audio-v4", "./chapters-27-32.js?v=audio-v4", "./chapters-33-38.js?v=audio-v4", "./chapters-39-44.js?v=audio-v4", "./chapters-45-48.js?v=audio-v4", "./chapters-49-54.js?v=audio-v4", "./chapters-55-64.js?v=audio-v4", "./grammar-data.js?v=audio-v4", "./grammar.js?v=audio-v4", "./audio-map.js?v=audio-v4", "./english-audio-male.js?v=audio-v4", "./english-audio-me.js?v=audio-v4", "./english-audio-vocab.js?v=audio-v4", "./english-audio-female.js?v=audio-v4", "./app.js?v=vocab-shuffle-audio-order-v1", "./pwa.js?v=audio-v4", "./manifest.webmanifest", "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png"];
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
