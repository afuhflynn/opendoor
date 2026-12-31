import { redirect } from "next/navigation";
import { Suspense } from "react";
import { OnboardingFlow } from "@/components/onboarding/v2/onboarding-flow";
import { authServer } from "@/lib/auth-server";

export const metadata = { title: "Onboarding" };

export default async function OnboardingPage() {
  const token = authServer
    ? await authServer.getToken().catch(() => null)
    : null;
  if (authServer && !token) {
    redirect("/sign-in?next=/onboarding");
  }

  return (
    <main className="paper-grain min-h-screen bg-background">
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center">
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          </div>
        }
      >
        <OnboardingFlow />
      </Suspense>
    </main>
  );
}
