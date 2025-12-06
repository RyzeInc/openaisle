import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      allowedOrigins: [
        "localhost:3000",
        "stunning-fortnight-x57vjpjp9xq7h6gr4-3000.app.github.dev",
      ],
    },
  },

  async redirects() {
    return [
      {
        source: "/",
        has: [
          {
            type: "host",
            value: "scan.openaisle.app",
          },
        ],
        destination: "/scan",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
