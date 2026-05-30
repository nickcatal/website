"use client";

import { useEffect, useState } from "react";
import type { PostHog } from "posthog-js";
import { PostHogProvider as PHProvider } from "posthog-js/react/slim";
import { PostHogPageView } from "@/components/posthog-pageview";

// The ~190KB posthog-js core is dynamically imported (kept out of the initial bundle); no key = render children only (no-op).
export function PostHogProvider({
  children,
  posthogKey,
}: {
  children: React.ReactNode;
  posthogKey: string;
}) {
  const [client, setClient] = useState<PostHog | null>(null);

  useEffect(() => {
    if (!posthogKey || client) return;
    let cancelled = false;
    void import("posthog-js").then(({ default: posthog }) => {
      if (cancelled) return;
      posthog.init(posthogKey, {
        api_host: "/ingest",
        ui_host: "https://us.posthog.com",
        capture_pageview: false,
      });
      setClient(posthog);
    });
    return () => {
      cancelled = true;
    };
  }, [posthogKey, client]);

  if (!posthogKey || !client) return <>{children}</>;

  return (
    <PHProvider client={client}>
      <PostHogPageView />
      {children}
    </PHProvider>
  );
}
