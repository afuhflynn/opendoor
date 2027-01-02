import type { Metadata } from "next";
import { Geist, Geist_Mono, Sora } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import { AppProviders } from "@/components/providers/app-providers";
import { authServer } from "@/lib/auth-server";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const sora = Sora({
  variable: "--font-display",
  subsets: ["latin"],
  display: "swap",
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  process.env.SITE_URL ??
  "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "OpenDoor — Opportunities actually open to you",
    template: "%s · OpenDoor",
  },
  description:
    "OpenDoor discovers scholarships, fellowships, grants and roles for African students and builders, explains eligibility with evidence from the source, and helps you act before the deadline.",
  applicationName: "OpenDoor",
  icons: {
    icon: "/favicon.ico",
  },
  openGraph: {
    type: "website",
    siteName: "OpenDoor",
    title: "OpenDoor — Opportunities actually open to you",
    description:
      "Evidence-backed opportunity discovery for African students and builders. See why you qualify, then act before the deadline.",
    images: [
      { url: "/opengraph-image", width: 1200, height: 630, alt: "OpenDoor" },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "OpenDoor — Opportunities actually open to you",
    description:
      "Evidence-backed opportunity discovery for African students and builders.",
    images: ["/opengraph-image"],
  },
};

async function AuthenticatedProviders({
  children,
}: {
  children: React.ReactNode;
}) {
  const initialToken = authServer
    ? await authServer.getToken().catch(() => null)
    : null;

  return <AppProviders initialToken={initialToken}>{children}</AppProviders>;
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${sora.variable} min-h-screen bg-background font-sans text-foreground antialiased`}
      >
        <Suspense fallback={<div className="min-h-screen bg-background" />}>
          <AuthenticatedProviders>{children}</AuthenticatedProviders>
        </Suspense>
      </body>
    </html>
  );
}
