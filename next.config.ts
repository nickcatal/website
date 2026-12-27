import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // posthog-node is Node-only; exclude it from the bundle so Node's resolver loads it directly.
  serverExternalPackages: ["posthog-node"],

  async rewrites() {
    return [
      // Pupscotch's privacy policy promises no cookies and no analytics, so its
      // pages are plain files in public/ that never go through the root layout.
      {
        source: "/pupscotch/:page(privacy|support)",
        destination: "/pupscotch/:page/index.html",
      },
      // First-party reverse proxy so ad/tracking blockers don't block PostHog analytics.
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
