import { Suspense } from "react";
import { VerifyEmailState } from "@/components/auth/verify-email-state";

export const metadata = { title: "Verify email" };

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="h-40 animate-pulse bg-muted/40" />}>
      <VerifyEmailState />
    </Suspense>
  );
}
