"use client";

import { createContext, useContext } from "react";

export interface ShellActionsValue {
  openSubmit: () => void;
  openPalette: () => void;
}

export const ShellActionsContext = createContext<ShellActionsValue | null>(
  null,
);

export function useShellActions(): ShellActionsValue {
  const ctx = useContext(ShellActionsContext);
  if (!ctx) {
    throw new Error("useShellActions must be used within ShellActionsProvider");
  }
  return ctx;
}
