// public/sw.js

self.addEventListener("install", () => {
  // Activate immediately
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  // Take control of all pages immediately
  event.waitUntil(self.clients.claim());
});

// Optional: basic "network first" handler.
// For now we just pass-through all requests so
// nothing breaks. You can add real caching later.
self.addEventListener("fetch", () => {
  // Intentionally empty - default browser behavior
});
