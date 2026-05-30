import type { Metadata, Viewport } from "next";
import { Fraunces } from "next/font/google";
import Script from "next/script";
import { PostHogProvider } from "@/components/posthog-provider";
import { GA_MEASUREMENT_ID, LINKS, PROFILE } from "@/lib/bio";
import "./globals.css";

const SITE_URL = "https://www.nickcatalano.com";

const display = Fraunces({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

const SITE_DESCRIPTION = `${PROFILE.name} - ${PROFILE.description}`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: PROFILE.name,
    template: `%s · ${PROFILE.name}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: PROFILE.name,
  authors: [{ name: PROFILE.name, url: SITE_URL }],
  creator: PROFILE.name,
  keywords: [
    "Nick Catalano",
    "engineering leader",
    "CTO",
    "product builder",
    "software engineering",
    "New York City",
  ],
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: PROFILE.name,
    title: PROFILE.name,
    description: SITE_DESCRIPTION,
    locale: "en_US",
  },
  twitter: {
    card: "summary",
    title: PROFILE.name,
    description: SITE_DESCRIPTION,
  },
};

export const viewport: Viewport = {
  themeColor: "#f6f2e9",
};

const personJsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: PROFILE.name,
  description: PROFILE.description,
  url: SITE_URL,
  image: `${SITE_URL}${PROFILE.image.src}`,
  sameAs: LINKS.filter((link) => link.external).map((link) => link.href),
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Server-only (no NEXT_PUBLIC_), so analytics only fire where the token is set.
  const posthogKey = process.env.POSTHOG_TOKEN ?? "";

  return (
    <html lang="en" className={display.variable}>
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            // Escape '<' so no value can close the <script> early.
            __html: JSON.stringify(personJsonLd).replace(/</g, "\\u003c"),
          }}
        />

        <PostHogProvider posthogKey={posthogKey}>{children}</PostHogProvider>

        {/* Production-only so dev traffic doesn't pollute GA. */}
        {process.env.NODE_ENV === "production" && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
              strategy="afterInteractive"
            />
            <Script id="google-analytics" strategy="afterInteractive">
              {`
                window.dataLayer = window.dataLayer || [];
                function gtag(){dataLayer.push(arguments);}
                gtag('js', new Date());
                gtag('config', '${GA_MEASUREMENT_ID}');
              `}
            </Script>
          </>
        )}
      </body>
    </html>
  );
}
