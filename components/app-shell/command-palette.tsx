"use client";

import { useQuery } from "convex/react";
import {
  Bookmark,
  Briefcase,
  Compass,
  Eye,
  LayoutDashboard,
  Plus,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Command,
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { api } from "@/convex/_generated/api";
import { stageMeta } from "@/lib/applications/stages";
import { categoryLabel, categoryMeta } from "@/lib/opportunities/category-ui";
import { NAV_ITEMS } from "./nav-config";
import { useShellActions } from "./shell-context";

const QUICK_LINKS = [
  { href: "/dashboard", label: "Go to dashboard", icon: LayoutDashboard },
  { href: "/opportunities", label: "Browse opportunities", icon: Compass },
  { href: "/saved", label: "Saved opportunities", icon: Bookmark },
  { href: "/applications", label: "Applications pipeline", icon: Briefcase },
  { href: "/watch", label: "Opportunity Watch", icon: Eye },
];

export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const { openSubmit } = useShellActions();
  const [query, setQuery] = useState("");
  const term = query.trim();

  const opportunities = useQuery(
    api.opportunities.search,
    open && term.length >= 2 ? { query: term, limit: 6 } : "skip",
  );
  const applications = useQuery(api.applications.listMine, open ? {} : "skip");

  function close() {
    onOpenChange(false);
    setQuery("");
  }

  function go(href: string) {
    close();
    router.push(href);
  }

  function submitUrl() {
    close();
    openSubmit();
  }

  const pageMatches = NAV_ITEMS.filter(
    (item) =>
      !item.soon &&
      term.length > 0 &&
      item.label.toLowerCase().includes(term.toLowerCase()),
  );

  return (
    <CommandDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setQuery("");
        onOpenChange(next);
      }}
      title="Command palette"
      description="Search opportunities, jump to a page, or submit a URL."
      className="sm:max-w-xl"
    >
      <Command shouldFilter={false}>
        <CommandInput
          value={query}
          onValueChange={setQuery}
          placeholder="Search opportunities, pages, actions…"
        />
        <CommandList className="max-h-[58vh]">
          {term.length < 2 ? (
            <>
              <CommandGroup heading="Quick actions">
                <CommandItem value="action-submit" onSelect={submitUrl}>
                  <Plus className="size-4 text-primary" />
                  <span>Submit an opportunity URL</span>
                </CommandItem>
                {QUICK_LINKS.map((link) => (
                  <CommandItem
                    key={link.href}
                    value={`quick-${link.href}`}
                    onSelect={() => go(link.href)}
                  >
                    <link.icon className="size-4 text-muted-foreground" />
                    <span>{link.label}</span>
                  </CommandItem>
                ))}
              </CommandGroup>

              {applications && applications.length > 0 && (
                <CommandGroup heading="Jump to application">
                  {applications
                    .slice(0, 5)
                    .map(({ application, opportunity }) =>
                      opportunity ? (
                        <CommandItem
                          key={application._id}
                          value={`app-${application._id}`}
                          onSelect={() =>
                            go(`/applications/${application._id}`)
                          }
                        >
                          <Briefcase className="size-4 text-muted-foreground" />
                          <span className="min-w-0 flex-1 truncate">
                            {opportunity.title}
                          </span>
                          <span className="font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
                            {stageMeta(application.stage).label}
                          </span>
                        </CommandItem>
                      ) : null,
                    )}
                </CommandGroup>
              )}
            </>
          ) : (
            <>
              <CommandGroup heading="Opportunities">
                {opportunities === undefined ? (
                  <PaletteMessage>Searching the index…</PaletteMessage>
                ) : opportunities.length === 0 ? (
                  <PaletteMessage>
                    No opportunities match “{term}”. Try a category or
                    organization name.
                  </PaletteMessage>
                ) : (
                  opportunities.map((opp) => {
                    const CategoryIcon = categoryMeta(opp.category).icon;
                    return (
                      <CommandItem
                        key={opp._id}
                        value={`opp-${opp._id}`}
                        onSelect={() => go(`/opportunities/${opp.slug}`)}
                      >
                        <CategoryIcon className="size-4 shrink-0 text-primary" />
                        <span className="min-w-0 flex-1 truncate">
                          {opp.title}
                        </span>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {categoryLabel(opp.category)}
                        </span>
                      </CommandItem>
                    );
                  })
                )}
              </CommandGroup>

              <CommandGroup heading="Pages & actions">
                <CommandItem value="action-submit-2" onSelect={submitUrl}>
                  <Plus className="size-4 text-primary" />
                  <span>Submit “{term}” as a URL</span>
                </CommandItem>
                {pageMatches.map((item) => (
                  <CommandItem
                    key={item.href}
                    value={`nav-${item.href}`}
                    onSelect={() => go(item.href)}
                  >
                    <item.icon className="size-4 text-muted-foreground" />
                    <span>{item.label}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </>
          )}
        </CommandList>
      </Command>
    </CommandDialog>
  );
}

function PaletteMessage({ children }: { children: React.ReactNode }) {
  return (
    <div className="px-3 py-6 text-center text-sm leading-6 text-muted-foreground">
      {children}
    </div>
  );
}
