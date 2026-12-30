"use client";

import { type ReactNode, useEffect, useMemo, useState } from "react";
import { SubmitUrlDialog } from "@/components/opportunities/submit-url-dialog";
import { CommandPalette } from "./command-palette";
import { ShellActionsContext } from "./shell-context";

/**
 * Owns the two app-wide overlays so any shell control (sidebar CTA, topbar
 * search, empty states, command items) can open them via `useShellActions()`.
 */
export function ShellActionsProvider({ children }: { children: ReactNode }) {
  const [submitOpen, setSubmitOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const value = useMemo(
    () => ({
      openSubmit: () => setSubmitOpen(true),
      openPalette: () => setPaletteOpen(true),
    }),
    [],
  );

  return (
    <ShellActionsContext.Provider value={value}>
      {children}
      <SubmitUrlDialog open={submitOpen} onOpenChange={setSubmitOpen} />
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </ShellActionsContext.Provider>
  );
}
