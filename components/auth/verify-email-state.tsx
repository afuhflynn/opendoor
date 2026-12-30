"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";

export function VerifyEmailState() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const [status, setStatus] = useState<"idle" | "verifying" | "ok" | "error">(
    token ? "verifying" : "idle",
  );
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    (async () => {
      const { error } = await authClient.verifyEmail({ query: { token } });
      if (cancelled) return;
      if (error) {
        setStatus("error");
        setMessage(error.message ?? "Verification failed.");
        return;
      }
      setStatus("ok");
      setMessage("Your email is verified.");
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
          Email verification
        </p>
        <h2 className="font-display text-4xl leading-none tracking-tight">
          Verify your email
        </h2>
        <p className="text-sm leading-6 text-muted-foreground">
          {status === "verifying" && "Verifying your email address..."}
          {status === "ok" && (message ?? "Email verified.")}
          {status === "error" &&
            (message ?? "This verification link is invalid or expired.")}
          {status === "idle" &&
            "Check your inbox for a verification link. If you opened this page from the email, the token may be missing."}
        </p>
      </div>
      <div className="flex gap-3">
        <Link
          href="/dashboard"
          className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-xs hover:bg-primary/90"
        >
          Go to dashboard
        </Link>
        <Link
          href="/sign-in"
          className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium shadow-xs hover:bg-accent hover:text-accent-foreground"
        >
          Sign in
        </Link>
      </div>
    </div>
  );
}
