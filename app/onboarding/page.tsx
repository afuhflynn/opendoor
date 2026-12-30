import { redirect } from "next/navigation";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";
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
    <main className="grain min-h-screen bg-background px-6 py-10 md:px-10">
      <div className="mx-auto max-w-4xl space-y-8">
        <header className="space-y-3">
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
            OpenDoor / Onboarding
          </p>
          <h1 className="max-w-3xl font-display text-4xl tracking-tight sm:text-5xl">
            Build your eligibility profile.
          </h1>
          <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
            We use this to explain which opportunities fit, which ones are
            close, and which ones are not a match — with reasons.
          </p>
        </header>
        <OnboardingWizard />
      </div>
    </main>
  );
}
