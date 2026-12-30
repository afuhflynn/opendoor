import { Suspense } from "react";
import { SignUpForm } from "@/components/auth/sign-up-form";

export const metadata = {
  title: "Create account",
};

export default function SignUpPage() {
  return (
    <Suspense
      fallback={<div className="h-[28rem] animate-pulse bg-muted/40" />}
    >
      <SignUpForm />
    </Suspense>
  );
}
