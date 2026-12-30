"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isEmailNotVerifiedError } from "@/lib/auth/auth-errors";
import { authClient } from "@/lib/auth-client";

function safeNext(next: string | null) {
  if (!next || !next.startsWith("/") || next.startsWith("//"))
    return "/dashboard";
  return next;
}

export function SignInForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = safeNext(searchParams.get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const result = await authClient.signIn.email({
        email,
        password,
      });

      if (result.error) {
        if (isEmailNotVerifiedError(result.error)) {
          // requireEmailVerification is on: the server sends a fresh
          // verification code + link and refuses the sign-in.
          toast.info(
            "Your email isn't verified yet. Check your inbox for a new code and link.",
          );
          router.push(
            `/verify-email?email=${encodeURIComponent(email.trim())}&next=${encodeURIComponent(next)}`,
          );
          return;
        }
        setError(result.error.message ?? "Could not sign in.");
        return;
      }

      toast.success("Welcome back.");
      router.push(next);
      router.refresh();
    } catch {
      setError("Could not sign in. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
          Account
        </p>
        <h2 className="font-display text-4xl leading-none tracking-tight">
          Sign in
        </h2>
        <p className="text-sm leading-6 text-muted-foreground">
          Return to your opportunity index and application desk.
        </p>
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-4">
            <Label htmlFor="password">Password</Label>
            <Link
              href="/forgot-password"
              className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Your password"
          />
        </div>

        {error ? (
          <p className="border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? "Signing in..." : "Sign in"}
        </Button>
      </form>

      <p className="text-sm text-muted-foreground">
        New to OpenDoor?{" "}
        <Link
          href={
            next !== "/dashboard"
              ? `/sign-up?next=${encodeURIComponent(next)}`
              : "/sign-up"
          }
          className="text-foreground underline-offset-4 hover:underline"
        >
          Create an account
        </Link>
      </p>
    </div>
  );
}
