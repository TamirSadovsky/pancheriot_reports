import type { NextConfig } from "next";

// Next.js 16 + Turbopack may infer ./app (App Router) as the workspace root on Azure.
// Pin the real project root (where package.json and node_modules live).
const projectRoot = process.cwd();

const nextConfig: NextConfig = {
  turbopack: {
    root: projectRoot,
  },
};

export default nextConfig;
