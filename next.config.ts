import type { NextConfig } from "next";

// Every page is static, so the build writes plain files to out/ and
// Cloudflare serves them without running any server code.
// Response headers live in public/_headers, redirects in public/_redirects.
const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: "export",
};

export default nextConfig;
