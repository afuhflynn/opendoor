"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import {
  type OpportunityFilterState,
  parseFilters,
  serializeFilters,
} from "@/lib/opportunities/filters";

/**
 * Discovery filter state mirrored to the URL (`?q=&cat=&fund=…`).
 * Every facet/search change resets to page 1; pagination uses `setPage`.
 */
export function useOpportunityFilters() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const filters = useMemo(() => parseFilters(searchParams), [searchParams]);

  const replace = useCallback(
    (next: OpportunityFilterState) => {
      const query = serializeFilters(next);
      router.replace(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      });
    },
    [pathname, router],
  );

  const update = useCallback(
    (patch: Partial<OpportunityFilterState>) => {
      const next: OpportunityFilterState = { ...filters, ...patch, page: 1 };
      replace(next);
    },
    [filters, replace],
  );

  const setPage = useCallback(
    (page: number) => {
      replace({ ...filters, page });
    },
    [filters, replace],
  );

  const reset = useCallback(() => {
    router.replace(pathname, { scroll: false });
  }, [pathname, router]);

  return { filters, update, setPage, reset };
}
