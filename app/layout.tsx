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

export const metadata: Metadata = {
  title: {
    default: "OpenDoor — Opportunities actually open to you",
    template: "%s · OpenDoor",
  },
  description:
    "OpenDoor discovers scholarships, fellowships, grants and roles for African students and builders, explains eligibility with evidence from the source, and helps you act before the deadline.",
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
