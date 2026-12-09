import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Solo el hostname, sin esquema ni puerto: Radmin VPN y la IP Wi-Fi para probar en el móvil
  allowedDevOrigins: ["26.91.222.201", "192.168.1.161"],
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
