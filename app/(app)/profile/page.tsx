import { ProfileEditor } from "@/components/profile/profile-editor";
import { requireOnboarded } from "@/lib/auth/guards";

export const metadata = { title: "Profile" };

export default async function ProfilePage() {
  const profile = await requireOnboarded("/profile");

  return (
    <div className="mx-auto w-full max-w-4xl space-y-8">
      <header className="space-y-2">
        <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
          OpenDoor / Profile
        </p>
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
          Eligibility profile
        </h1>
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
          Keep this accurate. OpenDoor uses it to compute eligibility and
          explain why an opportunity fits.
        </p>
      </header>
      <ProfileEditor initialProfile={profile} />
    </div>
  );
}
