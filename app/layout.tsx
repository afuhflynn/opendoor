import type { Metadata } from "next";
import { Fraunces, Geist, Geist_Mono } from "next/font/google";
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

const fraunces = Fraunces({
  variable: "--font-display",
  subsets: ["latin"],
  axes: ["SOFT", "WONK", "opsz"],
});

export const metadata: Metadata = {
  title: {
    default: "OpenDoor",
    template: "%s | OpenDoor",
  },
  description:
    "Opportunity research and application intelligence for African students, graduates, and builders.",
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
        className={`${geistSans.variable} ${geistMono.variable} ${fraunces.variable} min-h-screen bg-background font-sans text-foreground antialiased`}
      >
        <Suspense fallback={<div className="min-h-screen bg-background" />}>
          <AuthenticatedProviders>{children}</AuthenticatedProviders>
        </Suspense>
      </body>
    </html>
  );
}
