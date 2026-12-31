import { DashboardView } from "@/components/dashboard/dashboard-view";
import { requireOnboarded } from "@/lib/auth/guards";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const profile = await requireOnboarded("/dashboard");
  return <DashboardView profile={profile} />;
}
