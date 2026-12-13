import type { NextConfig } from "next";

// Everything in this app is private and per-request, so Cache Components is not used.
const nextConfig: NextConfig = {
  devIndicators: false,
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
