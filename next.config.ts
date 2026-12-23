import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async headers() {
    return [
      {
        // Every route except the embeddable tools may never be framed.
        source: "/((?!embeds/).*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(self), geolocation=()",
          },
        ],
      },
      {
        // Standalone tools embedded in our own tool pages via <iframe>.
        source: "/embeds/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        // Floor Plan Maker was retired and replaced by the Starmind simulator.
        source: "/tools/floor-plan-maker",
        destination: "/simulators/starmind-night-sky",
        permanent: true,
      },
      {
        // Starmind moved from Tools into the Simulators section.
        source: "/tools/starmind-sky-simulator",
        destination: "/simulators/starmind-night-sky",
        permanent: true,
      },
      {
        // The periodic table moved from Tools into the Simulators section.
        source: "/tools/periodic-table",
        destination: "/simulators/periodic-table",
        permanent: true,
      },
      {
        source: "/embeds/starmind-sky-simulator.html",
        destination: "/embeds/starmind-night-sky.html",
        permanent: true,
      },
      {
        source: "/embeds/starmind-sky-simulator",
        destination: "/embeds/starmind-night-sky.html",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
