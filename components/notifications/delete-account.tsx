"use client";

import { useAction } from "convex/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { authClient } from "@/lib/auth-client";
import { errorMessage } from "./settings-form";

function ConnectedDelete() {
  const deleteMine = useAction(api.account.deleteMine);
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    if (confirmation !== "DELETE" || busy) return;
    setBusy(true);
    setError("");
    try {
      await deleteMine({ confirmation });
      await authClient.signOut().catch(() => undefined);
      window.location.assign("/");
    } catch (err) {
      setError(
        errorMessage(err, "Could not delete your account. Please try again."),
      );
      setBusy(false);
    }
  }

  return (
    <section className="border border-border bg-card p-5 sm:p-6">
      <h2 className="font-display text-2xl">05. Delete account</h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        Permanently remove your account, profile, saved opportunities,
        applications, notifications, linked messaging channels and personal
        memory.
      </p>
      {open ? (
        <div className="mt-4 space-y-3">
          <label htmlFor="delete-confirmation" className="block text-sm">
            This cannot be undone. Type DELETE to confirm.
          </label>
          <input
            id="delete-confirmation"
            value={confirmation}
            autoComplete="off"
            disabled={busy}
            onChange={(e) => setConfirmation(e.target.value)}
            className="h-10 w-full max-w-sm rounded-md border border-border bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring"
          />
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button
              variant="destructive"
              size="lg"
              disabled={busy || confirmation !== "DELETE"}
              onClick={remove}
            >
              {busy ? "Deleting..." : "Permanently delete account"}
            </Button>
            <Button
              variant="outline"
              size="lg"
              disabled={busy}
              onClick={() => {
                setOpen(false);
                setConfirmation("");
                setError("");
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <Button
          variant="destructive"
          size="lg"
          className="mt-4"
          onClick={() => setOpen(true)}
        >
          Delete my account
        </Button>
      )}
    </section>
  );
}

export function DeleteAccount() {
  if (!process.env.NEXT_PUBLIC_CONVEX_URL) return null;
  return <ConnectedDelete />;
}
