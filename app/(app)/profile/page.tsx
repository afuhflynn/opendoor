import { redirect } from "next/navigation";
import { ProfileEditor } from "@/components/profile/profile-editor";
import { api } from "@/convex/_generated/api";
import { authServer } from "@/lib/auth-server";

export const metadata = { title: "Profile" };

export default async function ProfilePage() {
  const token = authServer
    ? await authServer.getToken().catch(() => null)
    : null;
  if (authServer && !token) {
    redirect("/sign-in?next=/profile");
  }

  const profile = authServer
    ? await authServer
        .fetchAuthQuery(api.profiles.getMine, {})
        .catch(() => null)
    : null;

  return (
    <main className="grain min-h-screen bg-background px-6 py-10 md:px-10">
      <div className="mx-auto max-w-4xl space-y-8">
        <header className="space-y-2">
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
            OpenDoor / Profile
          </p>
          <h1 className="font-display text-4xl tracking-tight sm:text-5xl">
            Eligibility profile
          </h1>
          <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
            Keep this accurate. OpenDoor uses it to compute eligibility and
            explain why an opportunity fits.
          </p>
        </header>
        <ProfileEditor initialProfile={profile} />
      </div>
    </main>
  );
}
