import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // linkedom parses students' HTML on the server to check exercises.
  serverExternalPackages: ["linkedom"],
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
