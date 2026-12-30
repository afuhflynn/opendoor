"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { otpErrorMessage } from "@/lib/auth/auth-errors";
import { authClient } from "@/lib/auth-client";

type Status = "idle" | "verifying" | "sending" | "ok" | "error";

function safeNext(next: string | null) {
  if (!next || !next.startsWith("/") || next.startsWith("//")) {
    return "/onboarding";
  }
  return next;
}

export function VerifyEmailState() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const linkEmail = searchParams.get("email");
  const linkCode = searchParams.get("code") ?? searchParams.get("otp");
  const next = safeNext(searchParams.get("next"));

  const [email, setEmail] = useState(linkEmail ?? "");
  const [code, setCode] = useState(linkCode ?? "");
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const attemptedRef = useRef(false);

  const autoTask = token
    ? { kind: "token", token }
    : linkEmail && linkCode
      ? { kind: "code", email: linkEmail, code: linkCode }
      : null;

  const finishVerification = useCallback(async () => {
    setStatus("ok");
    setMessage("Your email is verified.");
  }, []);

  const verifyToken = useCallback(
    async (tokenValue: string) => {
      setStatus("verifying");
      setMessage(null);
      try {
        const { error } = await authClient.verifyEmail({
          query: { token: tokenValue },
        });
        if (error) {
          setStatus("error");
          setMessage(
            error.message ?? "Verification failed. Request a new code.",
          );
          return;
        }
        await finishVerification();
      } catch {
        setStatus("error");
        setMessage("Verification failed. Request a new code.");
      }
    },
    [finishVerification],
  );

  const verifyCode = useCallback(
    async (emailValue: string, otpValue: string) => {
      setStatus("verifying");
      setMessage(null);
      try {
        const { error } = await authClient.emailOtp.verifyEmail({
          email: emailValue,
          otp: otpValue,
        });
        if (error) {
          setStatus("error");
          setMessage(otpErrorMessage(error) ?? "Verification failed.");
          return;
        }
        await finishVerification();
      } catch {
        setStatus("error");
        setMessage("Verification failed.");
      }
    },
    [finishVerification],
  );

  useEffect(() => {
    if (attemptedRef.current || !autoTask) return;
    attemptedRef.current = true;
    if (autoTask.kind === "token" && autoTask.token) {
      void verifyToken(autoTask.token);
    } else if (autoTask.kind === "code" && autoTask.email && autoTask.code) {
      void verifyCode(autoTask.email, autoTask.code);
    }
  }, [autoTask, verifyToken, verifyCode]);

  useEffect(() => {
    if (status !== "ok") return;
    const timer = setTimeout(() => {
      router.replace(next);
      router.refresh();
    }, 900);
    return () => clearTimeout(timer);
  }, [status, next, router]);

  async function resend() {
    const emailValue = email.trim();
    if (!emailValue || pending) return;
    setStatus("sending");
    setMessage(null);
    setPending(true);
    try {
      const { error } = await authClient.emailOtp.sendVerificationOtp({
        email: emailValue,
        type: "email-verification",
      });
      if (error) {
        setStatus("error");
        setMessage(otpErrorMessage(error) ?? "Could not resend the code.");
        return;
      }
      setStatus("idle");
      setMessage("A new verification code and link were sent for that email.");
    } catch {
      setStatus("error");
      setMessage("Could not resend the code.");
    } finally {
      setPending(false);
    }
  }

  function onVerify(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const emailValue = email.trim();
    const otpValue = code.trim();
    if (!/^\d{6}$/.test(otpValue) || !emailValue) return;
    void verifyCode(emailValue, otpValue);
  }

  const codeIsComplete = /^\d{6}$/.test(code.trim());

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
          {status === "sending" && "Sending a new code and link..."}
          {status === "ok" && (message ?? "Email verified.")}
          {status === "error" &&
            (message ?? "This verification is invalid or expired.")}
          {status === "idle" &&
            "Check your inbox for a 6-digit code and a verification link."}
        </p>
      </div>

      {status === "ok" ? (
        <p className="border border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
          {message}
        </p>
      ) : (
        <form onSubmit={onVerify} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="verify-email">Email</Label>
            <Input
              id="verify-email"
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
            <Label htmlFor="verify-code">Verification code</Label>
            <Input
              id="verify-code"
              name="code"
              inputMode="numeric"
              maxLength={6}
              autoComplete="one-time-code"
              pattern="[0-9]*"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ""))}
              placeholder="6-digit code"
            />
            <p className="text-xs text-muted-foreground">
              Or use the verification link from the same email.
            </p>
          </div>

          {status === "error" ? (
            <p className="border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              {message}
            </p>
          ) : null}

          <Button
            type="submit"
            className="w-full"
            disabled={pending || !codeIsComplete}
          >
            {pending ? "Verifying..." : "Verify email"}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="w-full"
            disabled={pending || !email.trim()}
            onClick={() => void resend()}
          >
            Resend code
          </Button>
        </form>
      )}

      <div className="flex gap-3">
        <Link
          href={next}
          className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-xs hover:bg-primary/90"
        >
          Continue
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
