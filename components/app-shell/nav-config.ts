import {
  Bookmark,
  Briefcase,
  Compass,
  Eye,
  LayoutDashboard,
  type LucideIcon,
  Settings,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Prefix matching for the active state. */
  matchPrefix?: string;
  /** Render as a disabled "coming soon" entry instead of a link. */
  soon?: boolean;
  /** Only show for allowlisted reviewers. */
  reviewerOnly?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/opportunities", label: "Discover", icon: Compass },
  { href: "/saved", label: "Saved", icon: Bookmark },
  { href: "/applications", label: "Applications", icon: Briefcase },
  { href: "/watch", label: "Watch", icon: Eye },
  { href: "/research", label: "Research Copilot", icon: Sparkles, soon: true },
  {
    href: "/review",
    label: "Review queue",
    icon: ShieldCheck,
    reviewerOnly: true,
  },
];

export const SETTINGS_NAV_ITEMS: NavItem[] = [
  { href: "/profile", label: "Profile", icon: User },
  { href: "/settings/notifications", label: "Notifications", icon: Settings },
];

export function isNavActive(pathname: string, item: NavItem): boolean {
  if (item.href === "/dashboard") return pathname === "/dashboard";
  const prefix = item.matchPrefix ?? item.href;
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/** Human title + parent for the top bar breadcrumb. */
export function routeBreadcrumb(pathname: string): {
  parent?: string;
  current: string;
} {
  const segments = pathname.split("/").filter(Boolean);
  const root = segments[0] ?? "dashboard";

  const rootLabels: Record<string, string> = {
    dashboard: "Dashboard",
    opportunities: "Opportunities",
    saved: "Saved",
    applications: "Applications",
    watch: "Watch",
    research: "Research",
    profile: "Profile",
    settings: "Settings",
    review: "Review",
    onboarding: "Onboarding",
  };

  const current = rootLabels[root] ?? "OpenDoor";
  const isDetail = segments.length > 1;

  if (root === "settings") {
    return { parent: "Settings", current: "Notifications" };
  }
  if (isDetail && root === "opportunities") {
    return { parent: "Opportunities", current: "Opportunity" };
  }
  if (isDetail && root === "applications") {
    return { parent: "Applications", current: "Application" };
  }
  return { current };
}
