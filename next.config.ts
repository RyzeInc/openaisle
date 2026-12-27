import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Says which version of the site a reported problem came from.
  env: { NEXT_PUBLIC_VERSION: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local" },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.openfoodfacts.org" },
      { protocol: "https", hostname: "images.openpetfoodfacts.org" },
      { protocol: "https", hostname: "images.openbeautyfacts.org" },
      { protocol: "https", hostname: "images.openproductsfacts.org" },
      // Photos shoppers add.
      { protocol: "https", hostname: "*.convex.cloud", pathname: "/api/storage/**" },
    ],
    // Reduce timeout for remote image optimization to fail fast
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    // Increase minimumCacheTTL to cache successfully fetched images longer
    minimumCacheTTL: 3600 * 24 * 365, // 1 year for successful images
  },
  experimental: {
    serverActions: {
      allowedOrigins: [
        "localhost:3000",
        "stunning-fortnight-x57vjpjp9xq7h6gr4-3000.app.github.dev",
        "nonphonemic-carapaced-margarett.ngrok-free.dev",
      ],
    },
  },
  // Headers for WASM files (ONNX Runtime)
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: "default-src 'self'; script-src 'self' 'unsafe-eval' 'unsafe-inline' https://cdn.jsdelivr.net https://cdn.iselsurvey.net https://challenges.cloudflare.com https://clerk.openaisle.app https://*.clerk.accounts.dev https://accounts.clerk.dev; style-src 'self' 'unsafe-inline'; worker-src 'self' blob: https://cdn.jsdelivr.net; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https: wss:; frame-src 'self' https://challenges.cloudflare.com; frame-ancestors 'none';",
          },
        ],
      },
      {
        source: "/:path*.wasm",
        headers: [
          {
            key: "Content-Type",
            value: "application/wasm",
          },
          {
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin",
          },
          {
            key: "Cross-Origin-Embedder-Policy", 
            value: "require-corp",
          },
          {
            key: "Content-Security-Policy",
            value: "default-src 'self'; script-src 'self' 'unsafe-eval' https://cdn.jsdelivr.net https://cdn.iselsurvey.net https://challenges.cloudflare.com https://clerk.openaisle.app https://*.clerk.accounts.dev https://accounts.clerk.dev; style-src 'self' 'unsafe-inline'; worker-src 'self' blob: https://cdn.jsdelivr.net; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https: wss:; frame-src 'self' https://challenges.cloudflare.com; frame-ancestors 'none';",
          },
        ],
      },
      {
        source: "/models/:path*",
        headers: [
          {
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin",
          },
          {
            key: "Cross-Origin-Embedder-Policy",
            value: "require-corp",
          },
          {
            key: "Content-Security-Policy",
            value: "default-src 'self'; script-src 'self' 'unsafe-eval' https://cdn.jsdelivr.net https://cdn.iselsurvey.net https://challenges.cloudflare.com https://clerk.openaisle.app https://*.clerk.accounts.dev https://accounts.clerk.dev; style-src 'self' 'unsafe-inline'; worker-src 'self' blob: https://cdn.jsdelivr.net; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https: wss:; frame-src 'self' https://challenges.cloudflare.com; frame-ancestors 'none';",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
