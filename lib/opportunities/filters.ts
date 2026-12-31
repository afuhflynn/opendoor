import {
  normalizeEducationLevel,
  normalizeWorkMode,
} from "../eligibility/normalize";

export type SortKey = "deadline" | "newest" | "relevance" | "az";
export type DeadlineWindow = "any" | "7" | "14" | "30";
export type EligibilityFilter =
  | "any"
  | "eligible"
  | "potentially_eligible"
  | "not_eligible";
export type ViewMode = "list" | "grid";

export interface OpportunityFilterState {
  q: string;
  categories: string[];
  funding: string[];
  locations: string[];
  modes: string[];
  education: string[];
  deadline: DeadlineWindow;
  eligibility: EligibilityFilter;
  sort: SortKey;
  view: ViewMode;
  page: number;
}

export const DEFAULT_FILTERS: OpportunityFilterState = {
  q: "",
  categories: [],
  funding: [],
  locations: [],
  modes: [],
  education: [],
  deadline: "any",
  eligibility: "any",
  sort: "deadline",
  view: "list",
  page: 1,
};

export const PAGE_SIZE = 9;

const DAY = 86_400_000;
const DEADLINE_WINDOWS: DeadlineWindow[] = ["any", "7", "14", "30"];
const ELIGIBILITY_VALUES: EligibilityFilter[] = [
  "any",
  "eligible",
  "potentially_eligible",
  "not_eligible",
];
const SORT_KEYS: SortKey[] = ["deadline", "newest", "relevance", "az"];

export interface ParamReader {
  get(name: string): string | null;
}

function readList(params: ParamReader, key: string): string[] {
  return (params.get(key) ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}

function clampPage(value: number): number {
  if (!Number.isFinite(value) || value < 1) return 1;
  return Math.floor(value);
}

export function parseFilters(params: ParamReader): OpportunityFilterState {
  const deadline = params.get("dl") as DeadlineWindow | null;
  const eligibility = params.get("elig") as EligibilityFilter | null;
  const sort = params.get("sort") as SortKey | null;
  const view = params.get("view");
  const pageRaw = Number.parseInt(params.get("page") ?? "1", 10);

  return {
    q: params.get("q") ?? "",
    categories: readList(params, "cat"),
    funding: readList(params, "fund"),
    locations: readList(params, "loc"),
    modes: readList(params, "mode"),
    education: readList(params, "edu"),
    deadline:
      deadline && DEADLINE_WINDOWS.includes(deadline) ? deadline : "any",
    eligibility:
      eligibility && ELIGIBILITY_VALUES.includes(eligibility)
        ? eligibility
        : "any",
    sort: sort && SORT_KEYS.includes(sort) ? sort : "deadline",
    view: view === "grid" ? "grid" : "list",
    page: clampPage(pageRaw),
  };
}

export function serializeFilters(filters: OpportunityFilterState): string {
  const params = new URLSearchParams();
  if (filters.q.trim()) params.set("q", filters.q.trim());
  if (filters.categories.length)
    params.set("cat", filters.categories.join(","));
  if (filters.funding.length) params.set("fund", filters.funding.join(","));
  if (filters.locations.length) params.set("loc", filters.locations.join(","));
  if (filters.modes.length) params.set("mode", filters.modes.join(","));
  if (filters.education.length) params.set("edu", filters.education.join(","));
  if (filters.deadline !== "any") params.set("dl", filters.deadline);
  if (filters.eligibility !== "any") params.set("elig", filters.eligibility);
  if (filters.sort !== "deadline") params.set("sort", filters.sort);
  if (filters.view !== "list") params.set("view", filters.view);
  if (filters.page > 1) params.set("page", String(filters.page));
  return params.toString();
}

export function toggleListValue(list: string[], value: string): string[] {
  return list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value];
}

/** Number of active facet filters (excludes sort/view/page). */
export function countActiveFilters(filters: OpportunityFilterState): number {
  return (
    (filters.q.trim() ? 1 : 0) +
    filters.categories.length +
    filters.funding.length +
    filters.locations.length +
    filters.modes.length +
    filters.education.length +
    (filters.deadline !== "any" ? 1 : 0) +
    (filters.eligibility !== "any" ? 1 : 0)
  );
}

export interface FilterableOpportunity {
  _id: string;
  _creationTime: number;
  title: string;
  organization: string;
  summary: string;
  description?: string;
  category: string;
  fundingType: string;
  locationScope: string;
  workModes?: string[];
  educationLevels?: string[];
  fieldsOfStudy?: string[];
  countries?: string[];
  deadlineAt?: number;
  discoveredAt?: number;
  updatedAt: number;
}

export interface AssessmentLite {
  status: string;
  relevanceScore: number;
}

export type AssessmentMap = Map<string, AssessmentLite>;

/**
 * Sort rank for deadlines: open future dates first (soonest first),
 * then records with no stated deadline, then already-passed deadlines.
 */
function deadlineRank(opp: FilterableOpportunity, now: number): number {
  if (!opp.deadlineAt) return Number.POSITIVE_INFINITY;
  if (opp.deadlineAt < now) return Number.POSITIVE_INFINITY + 1;
  return opp.deadlineAt;
}

function deadlineComparator(
  now: number,
): (a: FilterableOpportunity, b: FilterableOpportunity) => number {
  return (a, b) => {
    const rankDiff = deadlineRank(a, now) - deadlineRank(b, now);
    if (rankDiff !== 0) return rankDiff;
    return b.updatedAt - a.updatedAt;
  };
}

function sortOpportunities<T extends FilterableOpportunity>(
  items: T[],
  sort: SortKey,
  assessments: AssessmentMap | undefined,
  now: number,
): T[] {
  const sorted = [...items];
  switch (sort) {
    case "newest":
      return sorted.sort(
        (a, b) =>
          (b.discoveredAt ?? b._creationTime) -
          (a.discoveredAt ?? a._creationTime),
      );
    case "az":
      return sorted.sort((a, b) => a.title.localeCompare(b.title));
    case "relevance":
      return sorted.sort((a, b) => {
        const aScore = assessments?.get(a._id)?.relevanceScore ?? -1;
        const bScore = assessments?.get(b._id)?.relevanceScore ?? -1;
        if (bScore !== aScore) return bScore - aScore;
        return deadlineComparator(now)(a, b);
      });
    default:
      // "deadline" and any future sort fallback use deadline order.
      return sorted.sort(deadlineComparator(now));
  }
}

/**
 * Pure discovery pipeline: text + facets + deadline window + eligibility,
 * then sort. All Convex rows are already bounded (<=100), so this keeps
 * URL state, filtering and rendering deterministic and unit-testable.
 */
export function filterOpportunities<T extends FilterableOpportunity>(
  items: T[],
  filters: OpportunityFilterState,
  assessments?: AssessmentMap,
  now: number = Date.now(),
): T[] {
  const query = filters.q.trim().toLowerCase();
  const deadlineCutoff =
    filters.deadline === "any" ? null : now + Number(filters.deadline) * DAY;

  const filtered = items.filter((opp) => {
    if (query) {
      const haystack = [
        opp.title,
        opp.organization,
        opp.summary,
        opp.description ?? "",
        ...(opp.fieldsOfStudy ?? []),
        ...(opp.countries ?? []),
        ...(opp.workModes ?? []),
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    if (
      filters.categories.length > 0 &&
      !filters.categories.includes(opp.category)
    ) {
      return false;
    }
    if (
      filters.funding.length > 0 &&
      !filters.funding.includes(opp.fundingType)
    ) {
      return false;
    }
    if (
      filters.locations.length > 0 &&
      !filters.locations.includes(opp.locationScope)
    ) {
      return false;
    }
    if (filters.modes.length > 0) {
      const modes = new Set(
        (opp.workModes ?? []).map((mode) => normalizeWorkMode(mode)),
      );
      const wanted = filters.modes.some((mode) =>
        modes.has(normalizeWorkMode(mode)),
      );
      if (!wanted) return false;
    }
    if (filters.education.length > 0) {
      const levels = (opp.educationLevels ?? [])
        .map((level) => normalizeEducationLevel(level))
        .filter((level): level is NonNullable<typeof level> => Boolean(level));
      // An empty education requirement means "no stated restriction" → keep.
      if (
        levels.length > 0 &&
        !filters.education.some((selected) =>
          levels.includes(selected as never),
        )
      ) {
        return false;
      }
    }
    if (deadlineCutoff !== null) {
      if (
        !opp.deadlineAt ||
        opp.deadlineAt < now ||
        opp.deadlineAt > deadlineCutoff
      ) {
        return false;
      }
    }
    if (filters.eligibility !== "any") {
      const assessment = assessments?.get(opp._id);
      if (!assessment || assessment.status !== filters.eligibility) {
        return false;
      }
    }
    return true;
  });

  return sortOpportunities(filtered, filters.sort, assessments, now);
}

export interface Page<T> {
  items: T[];
  total: number;
  totalPages: number;
  page: number;
  pageSize: number;
}

export function paginate<T>(
  items: T[],
  page: number,
  pageSize: number = PAGE_SIZE,
): Page<T> {
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), totalPages);
  const start = (current - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    total,
    totalPages,
    page: current,
    pageSize,
  };
}
