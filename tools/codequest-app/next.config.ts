import type { NextConfig } from "next";

// Static export: the export is copied to tools/codequest/ and runs with no server.
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  assetPrefix: ".",
  images: { unoptimized: true },
  turbopack: { root: import.meta.dirname },
};

export default nextConfig;
