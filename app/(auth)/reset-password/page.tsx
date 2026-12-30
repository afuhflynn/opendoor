import { Suspense } from "react";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata = { title: "Reset password" };

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="h-72 animate-pulse bg-muted/40" />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
