// public/sw.js
// Version: 2026-02-01-v2 - Increment this to force SW update
const SW_VERSION = "2026-02-01-v2";

self.addEventListener("install", () => {
  console.log(`[SW] Installing version ${SW_VERSION}`);
  // Activate immediately
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  console.log(`[SW] Activating version ${SW_VERSION}`);
  // Clear old caches if any
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          console.log(`[SW] Deleting old cache: ${cacheName}`);
          return caches.delete(cacheName);
        })
      );
    }).then(() => {
      // Take control of all pages immediately
      return self.clients.claim();
    })
  );
});

// Network-first strategy - always try network, no caching
self.addEventListener("fetch", (event) => {
  // Skip non-GET requests
  if (event.request.method !== "GET") return;
  
  // For API calls and page navigations, always go to network
  event.respondWith(
    fetch(event.request).catch(() => {
      // If network fails, you could return a cached fallback here
      // For now, just let the error propagate
      return new Response("Network error", { status: 503 });
    })
  );
});
