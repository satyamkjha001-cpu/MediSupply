import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Signed-in pages wait for the session in the browser on purpose, so only
    // validate segments that opt in with `export const instant = true`.
    instantInsights: { validationLevel: "manual-warning" },
  },
  async rewrites() {
    const backendOrigin =
      process.env.BACKEND_API_ORIGIN?.replace(/\/+$/, "") ??
      "http://localhost:4800";

    return [
      {
        source: "/api/:path*",
        destination: `${backendOrigin}/api/:path*`,
      },
    ];
  },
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
