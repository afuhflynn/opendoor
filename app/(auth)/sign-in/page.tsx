import { Suspense } from "react";
import { SignInForm } from "@/components/auth/sign-in-form";

export const metadata = {
  title: "Sign in",
};

export default function SignInPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse bg-muted/40" />}>
      <SignInForm />
    </Suspense>
  );
}
