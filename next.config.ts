import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // posthog-node is Node-only; exclude it from the bundle so Node's resolver loads it directly.
  serverExternalPackages: ["posthog-node"],

  // First-party reverse proxy so ad/tracking blockers don't block PostHog analytics.
  async rewrites() {
    return [
      {
        source: "/ingest/static/:path*",
        destination: "https://us-assets.i.posthog.com/static/:path*",
      },
      {
        source: "/ingest/:path*",
        destination: "https://us.i.posthog.com/:path*",
      },
    ];
  },

  skipTrailingSlashRedirect: true,
};

export default nextConfig;
