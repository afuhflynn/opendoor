"use client";

import { useConvexAuth, useQuery } from "convex/react";
import { Loader2, ShieldQuestion } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { BrandMark } from "@/components/app-shell/brand";
import { MobileNav } from "@/components/app-shell/mobile-nav";
import { PublicHeader } from "@/components/app-shell/public-header";
import { ShellActionsProvider } from "@/components/app-shell/shell-actions-provider";
import { Sidebar } from "@/components/app-shell/sidebar";
import { Topbar } from "@/components/app-shell/topbar";
import { buttonVariants } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import {
  isPublicCataloguePath,
  requiresOnboarding,
} from "@/lib/security/routes";
import { cn } from "@/lib/utils";

const MAIN_CLASS =
  "mx-auto w-full max-w-[1440px] px-4 pt-5 pb-24 sm:px-6 md:px-8 md:pt-7 md:pb-14 lg:pt-8";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <ShellActionsProvider>
      <ShellGate>{children}</ShellGate>
    </ShellActionsProvider>
  );
}

function ShellGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { isLoading: authLoading, isAuthenticated } = useConvexAuth();
  const profile = useQuery(api.profiles.getMine, {});
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const gated = requiresOnboarding(pathname);
  const publicCatalogue = isPublicCataloguePath(pathname);
  const profileResolved = profile !== undefined;
  const incomplete = profileResolved && !profile?.onboardingCompletedAt;

  // Client-side backstop for SPA navigation into gated routes.
  useEffect(() => {
    if (gated && !authLoading && isAuthenticated && incomplete) {
      router.replace(`/onboarding?next=${encodeURIComponent(pathname)}`);
    }
  }, [gated, authLoading, isAuthenticated, incomplete, pathname, router]);

  if (gated) {
    if (authLoading || (isAuthenticated && !profileResolved)) {
      return <GateLoader />;
    }
    if (!isAuthenticated) {
      return <GateAuthRequired next={pathname} />;
    }
    if (incomplete) {
      return <GateLoader label="Opening your onboarding…" />;
    }
    return (
      <AppFrame
        mobileNavOpen={mobileNavOpen}
        onMobileNavChange={setMobileNavOpen}
      >
        {children}
      </AppFrame>
    );
  }

  if (publicCatalogue) {
    // Authenticated visitors get the full app chrome (sidebar + counts);
    // anonymous visitors get the public marketing header.
    if (!authLoading && isAuthenticated) {
      return (
        <AppFrame
          mobileNavOpen={mobileNavOpen}
          onMobileNavChange={setMobileNavOpen}
        >
          {children}
        </AppFrame>
      );
    }
    return (
      <div className="min-h-dvh bg-background">
        <PublicHeader />
        <main className={cn(MAIN_CLASS, "pb-16")}>{children}</main>
      </div>
    );
  }

  return (
    <AppFrame
      mobileNavOpen={mobileNavOpen}
      onMobileNavChange={setMobileNavOpen}
    >
      {children}
    </AppFrame>
  );
}

function AppFrame({
  children,
  mobileNavOpen,
  onMobileNavChange,
}: {
  children: ReactNode;
  mobileNavOpen: boolean;
  onMobileNavChange: (open: boolean) => void;
}) {
  return (
    <div className="min-h-dvh bg-background">
      <Sidebar />
      <div className="lg:pl-[280px]">
        <Topbar onOpenMobileNav={() => onMobileNavChange(true)} />
        <main className={MAIN_CLASS}>{children}</main>
      </div>
      <MobileNav open={mobileNavOpen} onOpenChange={onMobileNavChange} />
    </div>
  );
}

function GateLoader({ label = "Opening your desk…" }: { label?: string }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-background px-6 text-center">
      <BrandMark className="size-14 animate-pulse rounded-2xl" />
      <div className="space-y-1.5">
        <p className="font-display text-xl font-bold tracking-tight">{label}</p>
        <p className="text-sm text-muted-foreground">
          One moment — opening the right door.
        </p>
      </div>
      <Loader2 className="size-5 animate-spin text-primary" />
    </div>
  );
}

function GateAuthRequired({ next }: { next: string }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-6">
      <div className="w-full max-w-md rounded-3xl border border-border bg-card p-8 text-center shadow-float">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary">
          <ShieldQuestion className="size-7" />
        </span>
        <h1 className="mt-5 font-display text-2xl font-bold tracking-tight">
          Sign in to continue
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Your eligibility profile, saved opportunities and applications are
          tied to your account.
        </p>
        <div className="mt-6 flex flex-col gap-2.5">
          <Link
            href={`/sign-in?next=${encodeURIComponent(next)}`}
            className={cn(
              buttonVariants({ size: "lg" }),
              "h-11 rounded-xl text-[15px] font-semibold",
            )}
          >
            Sign in
          </Link>
          <Link
            href="/sign-up"
            className={cn(
              buttonVariants({ variant: "outline", size: "lg" }),
              "h-11 rounded-xl text-[15px] font-semibold",
            )}
          >
            Create a free account
          </Link>
        </div>
      </div>
    </div>
  );
}
