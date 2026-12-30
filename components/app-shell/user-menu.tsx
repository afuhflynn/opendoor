"use client";

import { ChevronDown, LogOut, Settings, ShieldCheck, User } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Doc } from "@/convex/_generated/dataModel";
import { authClient } from "@/lib/auth-client";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

export function UserMenu({
  profile,
  reviewer = false,
  variant = "avatar",
}: {
  profile?: Doc<"profiles"> | null;
  reviewer?: boolean;
  variant?: "avatar" | "row";
}) {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const [pending, setPending] = useState(false);

  const name = profile?.displayName || session?.user?.name || "OpenDoor user";
  const email = session?.user?.email ?? "";
  const image = session?.user?.image ?? undefined;

  async function signOut() {
    setPending(true);
    try {
      await authClient.signOut();
      toast.success("Signed out. See you at the next door.");
      router.push("/sign-in");
      router.refresh();
    } catch {
      toast.error("Could not sign out. Try again.");
      setPending(false);
    }
  }

  const avatar = (
    <Avatar className="size-9">
      {image ? <AvatarImage src={image} alt={name} /> : null}
      <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
        {initials(name, email)}
      </AvatarFallback>
    </Avatar>
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Account menu"
        className={cn(
          "rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
          variant === "row" &&
            "flex w-full items-center gap-3 rounded-2xl p-2 text-left transition-colors hover:bg-sidebar-accent focus-visible:ring-offset-0",
        )}
      >
        {variant === "row" ? (
          <>
            {avatar}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-foreground">
                {name}
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                {email || "OpenDoor account"}
              </span>
            </span>
            <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
          </>
        ) : (
          avatar
        )}
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={10}
        className="w-64 rounded-2xl p-1.5 shadow-float"
      >
        <DropdownMenuLabel className="px-2.5 py-2">
          <span className="block truncate text-sm font-semibold text-foreground">
            {name}
          </span>
          {email ? (
            <span className="block truncate text-xs font-normal text-muted-foreground">
              {email}
            </span>
          ) : null}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => router.push("/profile")}>
          <User className="size-4" /> Profile
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => router.push("/settings/notifications")}
        >
          <Settings className="size-4" /> Notification settings
        </DropdownMenuItem>
        {reviewer ? (
          <DropdownMenuItem onClick={() => router.push("/review")}>
            <ShieldCheck className="size-4" /> Review queue
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          disabled={pending}
          onClick={() => void signOut()}
        >
          <LogOut className="size-4" />
          {pending ? "Signing out…" : "Sign out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
