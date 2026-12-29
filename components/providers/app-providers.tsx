"use client";

import type { ReactNode } from "react";
import { Toaster } from "sonner";
import { ConvexClientProvider } from "@/components/providers/convex-client-provider";
import { QueryProvider } from "@/components/providers/query-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <ConvexClientProvider>
        <QueryProvider>
          <TooltipProvider delay={200}>{children}</TooltipProvider>
          <Toaster richColors closeButton />
        </QueryProvider>
      </ConvexClientProvider>
    </ThemeProvider>
  );
}
