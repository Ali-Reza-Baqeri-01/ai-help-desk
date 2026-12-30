import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Hides the black "N" button that covers the menu while developing. Errors still appear.
  devIndicators: false,
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
