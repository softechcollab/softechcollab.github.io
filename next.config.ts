import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static HTML export to ./out — deployed to GitHub Pages.
  output: "export",
  images: { unoptimized: true },
};

export default nextConfig;
