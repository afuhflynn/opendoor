import { describe, expect, it } from "vitest";
import {
  countActiveFilters,
  DEFAULT_FILTERS,
  type FilterableOpportunity,
  filterOpportunities,
  paginate,
  parseFilters,
  serializeFilters,
  toggleListValue,
} from "../../lib/opportunities/filters";

const NOW = new Date("2026-12-30T12:00:00Z").getTime();
const DAY = 86_400_000;

function opp(
  overrides: Partial<FilterableOpportunity> & { _id: string },
): FilterableOpportunity {
  return {
    _creationTime: NOW - 10 * DAY,
    title: `Opportunity ${overrides._id}`,
    organization: "Org",
    summary: "A summary about climate technology.",
    category: "fellowship",
    fundingType: "fully_funded",
    locationScope: "africa",
    workModes: ["remote"],
    educationLevels: ["undergraduate"],
    countries: ["Cameroon"],
    updatedAt: NOW - DAY,
    ...overrides,
  };
}

const FIXTURES: FilterableOpportunity[] = [
  opp({
    _id: "a",
    title: "Climate Fellowship",
    category: "fellowship",
    deadlineAt: NOW + 3 * DAY,
  }),
  opp({
    _id: "b",
    title: "Tech Scholarship",
    category: "scholarship",
    fundingType: "fully_funded",
    locationScope: "cameroon",
    workModes: ["onsite"],
    deadlineAt: NOW + 20 * DAY,
  }),
  opp({
    _id: "c",
    title: "Paid Internship",
    category: "internship",
    fundingType: "paid",
    locationScope: "worldwide",
    workModes: ["hybrid"],
    deadlineAt: NOW + 40 * DAY,
  }),
  opp({
    _id: "d",
    title: "Rolling Grant",
    category: "grant",
    deadlineAt: undefined,
  }),
  opp({
    _id: "e",
    title: "Closed Award",
    category: "competition",
    deadlineAt: NOW - 2 * DAY,
  }),
];

describe("URL filter state", () => {
  it("parses defaults from an empty query", () => {
    const filters = parseFilters(new URLSearchParams());
    expect(filters).toEqual(DEFAULT_FILTERS);
  });

  it("round-trips every facet through serialize/parse", () => {
    const filters = {
      ...DEFAULT_FILTERS,
      q: "climate",
      categories: ["fellowship", "grant"],
      funding: ["fully_funded"],
      locations: ["africa"],
      modes: ["remote"],
      education: ["undergraduate"],
      deadline: "14" as const,
      eligibility: "eligible" as const,
      sort: "newest" as const,
      view: "grid" as const,
      page: 3,
    };
    const serialized = serializeFilters(filters);
    const parsed = parseFilters(new URLSearchParams(serialized));
    expect(parsed).toEqual(filters);
  });

  it("ignores invalid enum values", () => {
    const parsed = parseFilters(
      new URLSearchParams("dl=999&elig=bogus&sort=hack&view=list&page=-4"),
    );
    expect(parsed.deadline).toBe("any");
    expect(parsed.eligibility).toBe("any");
    expect(parsed.sort).toBe("deadline");
    expect(parsed.page).toBe(1);
  });

  it("toggles list values immutably", () => {
    expect(toggleListValue(["a"], "b")).toEqual(["a", "b"]);
    expect(toggleListValue(["a", "b"], "a")).toEqual(["b"]);
  });

  it("counts active facets but not sort/view/page", () => {
    expect(countActiveFilters(DEFAULT_FILTERS)).toBe(0);
    expect(
      countActiveFilters({
        ...DEFAULT_FILTERS,
        q: "x",
        categories: ["a"],
        page: 4,
        sort: "az",
      }),
    ).toBe(2);
  });
});

describe("filterOpportunities", () => {
  it("filters by free text across title/org/summary", () => {
    const result = filterOpportunities(
      FIXTURES,
      { ...DEFAULT_FILTERS, q: "scholarship" },
      undefined,
      NOW,
    );
    expect(result.map((o) => o._id)).toEqual(["b"]);
  });

  it("filters by category, funding, location and work mode", () => {
    expect(
      filterOpportunities(
        FIXTURES,
        { ...DEFAULT_FILTERS, categories: ["internship"] },
        undefined,
        NOW,
      ).map((o) => o._id),
    ).toEqual(["c"]);

    expect(
      filterOpportunities(
        FIXTURES,
        { ...DEFAULT_FILTERS, funding: ["paid"] },
        undefined,
        NOW,
      ).map((o) => o._id),
    ).toEqual(["c"]);

    expect(
      filterOpportunities(
        FIXTURES,
        { ...DEFAULT_FILTERS, locations: ["cameroon"] },
        undefined,
        NOW,
      ).map((o) => o._id),
    ).toEqual(["b"]);

    expect(
      filterOpportunities(
        FIXTURES,
        { ...DEFAULT_FILTERS, modes: ["onsite"] },
        undefined,
        NOW,
      ).map((o) => o._id),
    ).toEqual(["b"]);
  });

  it("matches education via normalization and keeps unrestricted records", () => {
    const withLevels = [
      opp({ _id: "u", educationLevels: ["undergraduate"] }),
      opp({ _id: "none", educationLevels: [] }),
    ];
    const result = filterOpportunities(
      withLevels,
      { ...DEFAULT_FILTERS, education: ["undergraduate"] },
      undefined,
      NOW,
    );
    expect(result.map((o) => o._id).sort()).toEqual(["none", "u"]);

    const postgradOnly = [opp({ _id: "p", educationLevels: ["postgraduate"] })];
    expect(
      filterOpportunities(
        postgradOnly,
        { ...DEFAULT_FILTERS, education: ["secondary"] },
        undefined,
        NOW,
      ),
    ).toHaveLength(0);
  });

  it("applies the deadline window to fixed future deadlines only", () => {
    const result = filterOpportunities(
      FIXTURES,
      { ...DEFAULT_FILTERS, deadline: "7" },
      undefined,
      NOW,
    );
    // a closes in 3 days; b (20d), c (40d), d (rolling), e (passed) excluded.
    expect(result.map((o) => o._id)).toEqual(["a"]);
  });

  it("filters by eligibility assessment status", () => {
    const assessments = new Map([
      ["a", { status: "eligible", relevanceScore: 80 }],
      ["b", { status: "potentially_eligible", relevanceScore: 55 }],
    ]);
    const result = filterOpportunities(
      FIXTURES,
      { ...DEFAULT_FILTERS, eligibility: "eligible" },
      assessments,
      NOW,
    );
    expect(result.map((o) => o._id)).toEqual(["a"]);
  });

  it("sorts future deadlines first, missing next, passed last", () => {
    const result = filterOpportunities(
      FIXTURES,
      { ...DEFAULT_FILTERS, sort: "deadline" },
      undefined,
      NOW,
    );
    // a (3d), b (20d), c (40d) future; d has no date; e already passed.
    expect(result.map((o) => o._id)).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("sorts by relevance score when assessments exist", () => {
    const assessments = new Map([
      ["a", { status: "eligible", relevanceScore: 40 }],
      ["b", { status: "eligible", relevanceScore: 95 }],
      ["c", { status: "potentially_eligible", relevanceScore: 70 }],
    ]);
    const result = filterOpportunities(
      FIXTURES,
      { ...DEFAULT_FILTERS, sort: "relevance" },
      assessments,
      NOW,
    );
    expect(result.slice(0, 3).map((o) => o._id)).toEqual(["b", "c", "a"]);
  });

  it("paginates with clamping", () => {
    const page1 = paginate(FIXTURES, 1, 2);
    expect(page1.items).toHaveLength(2);
    expect(page1.totalPages).toBe(3);
    const last = paginate(FIXTURES, 99, 2);
    expect(last.page).toBe(3);
    expect(last.items).toHaveLength(1);
  });
});
