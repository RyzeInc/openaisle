// public/sw.js
// Version: 2026-12-27-v3 - Increment this to force SW update
const SW_VERSION = "2026-12-27-v3";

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

// Shown instead of a page when there's no signal.
const OFFLINE_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>No signal</title>
<style>body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;
padding:24px;box-sizing:border-box;text-align:center;font:17px/1.45 -apple-system,system-ui,sans-serif;background:#F4EFE6;color:#111}
h1{font-size:24px;margin:0 0 8px}p{margin:0 0 24px;max-width:300px;color:#555}
button{height:48px;padding:0 32px;border:0;border-radius:24px;background:#6c47ff;color:#fff;font:600 17px -apple-system,system-ui,sans-serif}</style></head>
<body><h1>No signal</h1><p>OpenAisle needs the internet to open. Receipts and prices you haven't finished are kept on this phone.</p>
<button onclick="location.reload()">Try again</button><script>addEventListener("online",()=>location.reload())</script></body></html>`;

// Always the network, never a saved copy.
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    fetch(event.request).catch(() =>
      event.request.mode === "navigate"
        ? new Response(OFFLINE_PAGE, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } })
        : Response.error(), // So the app can tell there was no answer.
    )
  );
});
