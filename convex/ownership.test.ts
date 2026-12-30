import rateLimiterTest from "@convex-dev/rate-limiter/test";
import { convexTest } from "convex-test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api, internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import * as applications from "./applications";
import * as auth from "./auth";
import * as eligibility from "./eligibility";
import * as ingestion from "./ingestion";
import * as notifications from "./notifications";
import * as opportunities from "./opportunities";
import * as profiles from "./profiles";
import * as review from "./review";
import * as saved from "./saved";
import schema from "./schema";

const authState = vi.hoisted(() => ({
  user: null as null | {
    _id: string;
    email: string;
    emailVerified: boolean;
  },
}));

vi.mock("./auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./auth")>();
  return {
    ...actual,
    authComponent: {
      ...actual.authComponent,
      safeGetAuthUser: async () => authState.user,
    },
  };
});

const modules = {
  "./_generated/api.ts": async () => ({}),
  "./applications.ts": async () => applications,
  "./auth.ts": async () => auth,
  "./eligibility.ts": async () => eligibility,
  "./ingestion.ts": async () => ingestion,
  "./notifications.ts": async () => notifications,
  "./opportunities.ts": async () => opportunities,
  "./profiles.ts": async () => profiles,
  "./review.ts": async () => review,
  "./saved.ts": async () => saved,
};

type OpportunityCreateFields = Omit<
  Doc<"opportunities">,
  "_id" | "_creationTime" | "searchText" | "discoveredAt" | "updatedAt"
>;

const baseOpportunity: OpportunityCreateFields = {
  slug: "climate-tech-fellowship",
  title: "Climate Tech Fellowship",
  organization: "Green Africa Network",
  category: "fellowship",
  summary: "Paid remote fellowship for African climate technology builders.",
  description:
    "A six-month remote fellowship supporting developers and researchers building climate tools across Africa.",
  locationScope: "africa",
  countries: ["Cameroon", "Kenya", "Nigeria"],
  workModes: ["remote"],
  fundingType: "paid",
  fundingDetails: "Monthly stipend and project budget.",
  benefits: ["Stipend", "Mentorship", "Open source portfolio"],
  requiredDocuments: ["CV", "Short application"],
  educationLevels: ["undergraduate", "postgraduate"],
  fieldsOfStudy: ["Computer Science", "Software Engineering", "STEM"],
  nationalityRules: {
    scope: "list",
    countries: ["Cameroon", "Kenya", "Nigeria"],
  },
  deadlineType: "fixed",
  deadlineAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
  applicationUrl: "https://example.org/apply",
  instructions: "Apply through the official portal.",
  status: "published",
  verificationStatus: "unverified",
  isDemo: true,
};

const profileInput = {
  displayName: "Ada Nfor",
  headline: "Computer Science student building climate tools",
  countryOfResidence: "Cameroon",
  nationality: "Cameroonian",
  dateOfBirth: "2003-05-14",
  educationLevel: "undergraduate" as const,
  fieldOfStudy: "Computer Science",
  graduationYear: 2027,
  institution: "University of Buea",
  skills: ["React", "TypeScript", "Python"],
  interests: ["Climate", "AI", "Open source"],
  experienceYears: 2,
  careerGoals: "Find funded fellowships in climate technology and open source.",
  entrepreneurshipInterests: ["Climate tech"],
  preferredCategories: ["Fellowship", "Internship"],
  preferredFunding: ["Fully funded", "Paid"],
  preferredLocations: ["Cameroon", "Africa"],
  preferredWorkModes: ["Remote", "Hybrid"],
};

async function setup() {
  const t = convexTest(schema, modules);
  rateLimiterTest.register(t, "rateLimiter");
  const opportunityId = await t.mutation(internal.opportunities.create, {
    ...baseOpportunity,
  });
  return {
    t,
    opportunityId,
    alice: t.withIdentity({ subject: "alice" }),
    bob: t.withIdentity({ subject: "bob" }),
  };
}

afterEach(() => {
  authState.user = null;
  vi.unstubAllEnvs();
});

describe("profile and eligibility ownership", () => {
  it("keeps profiles and drafts separate through onboarding", async () => {
    const { alice, bob } = await setup();
    await alice.mutation(api.profiles.saveDraft, {
      draft: { displayName: "Alice" },
    });
    expect(await bob.query(api.profiles.getMyDraft, {})).toBeNull();

    await bob.mutation(api.profiles.saveDraft, {
      draft: { displayName: "Bob" },
    });
    await bob.mutation(api.profiles.clearMyDraft, {});
    expect(await alice.query(api.profiles.getMyDraft, {})).toEqual({
      displayName: "Alice",
    });

    await bob.mutation(api.profiles.saveDraft, {
      draft: { displayName: "Bob" },
    });
    await alice.mutation(api.profiles.completeOnboarding, {
      ...profileInput,
      displayName: "Alice",
    });
    expect(await alice.query(api.profiles.getMyDraft, {})).toBeNull();
    expect(await bob.query(api.profiles.getMyDraft, {})).toEqual({
      displayName: "Bob",
    });

    await bob.mutation(api.profiles.upsert, {
      ...profileInput,
      displayName: "Bob",
    });
    expect((await alice.query(api.profiles.getMine, {}))?.displayName).toBe(
      "Alice",
    );
    expect((await bob.query(api.profiles.getMine, {}))?.displayName).toBe(
      "Bob",
    );
  });

  it("rejects a caller-supplied user ID on profile writes", async () => {
    const { t, bob } = await setup();
    const forged = { ...profileInput, userId: "alice" };
    await expect(bob.mutation(api.profiles.upsert, forged)).rejects.toThrow();
    expect(
      await t.run((ctx) => ctx.db.query("profiles").collect()),
    ).toHaveLength(0);
  });

  it("isolates eligibility assessments when two users assess the same opportunity", async () => {
    const { t, opportunityId, alice, bob } = await setup();
    await alice.mutation(api.profiles.completeOnboarding, profileInput);
    expect(
      await bob.query(api.eligibility.getForOpportunity, { opportunityId }),
    ).toBeNull();
    expect(
      await bob.query(api.eligibility.listMine, { status: "eligible" }),
    ).toEqual([]);
    await expect(
      bob.mutation(api.eligibility.assessOpportunity, { opportunityId }),
    ).rejects.toThrow(/Complete your profile/);

    await bob.mutation(api.profiles.completeOnboarding, {
      ...profileInput,
      nationality: "Brazilian",
      countryOfResidence: "Brazil",
      fieldOfStudy: "Law",
    });
    const before = await t.run((ctx) =>
      ctx.db
        .query("eligibilityAssessments")
        .withIndex("by_user_opportunity", (q) =>
          q.eq("userId", "alice").eq("opportunityId", opportunityId),
        )
        .unique(),
    );

    await bob.mutation(api.eligibility.assessOpportunity, { opportunityId });
    await bob.mutation(api.eligibility.recomputeMine, {});

    const after = await t.run((ctx) =>
      ctx.db
        .query("eligibilityAssessments")
        .withIndex("by_user_opportunity", (q) =>
          q.eq("userId", "alice").eq("opportunityId", opportunityId),
        )
        .unique(),
    );
    expect(before?.status).toBe("eligible");
    expect(after).toEqual(before);
    const bobList = await bob.query(api.eligibility.listMine, {});
    expect(bobList).toHaveLength(1);
    expect(bobList[0].assessment.userId).toBe("bob");
    expect(bobList[0].assessment.status).toBe("not_eligible");
  });
});

describe("saved opportunities, applications, and tasks ownership", () => {
  it("keeps independent saves when two users save the same opportunity", async () => {
    const { opportunityId, alice, bob } = await setup();
    await alice.mutation(api.saved.toggle, { opportunityId });
    await alice.mutation(api.saved.setWatch, {
      opportunityId,
      watchEnabled: true,
      watchCadence: "daily",
    });
    await alice.mutation(api.saved.updateNote, {
      opportunityId,
      note: "Alice note",
    });
    const before = await alice.query(api.saved.getMineForOpportunity, {
      opportunityId,
    });

    await bob.mutation(api.saved.setWatch, {
      opportunityId,
      watchEnabled: false,
    });
    await bob.mutation(api.saved.updateNote, {
      opportunityId,
      note: "Bob note",
    });
    expect(
      await alice.query(api.saved.getMineForOpportunity, { opportunityId }),
    ).toEqual(before);

    await bob.mutation(api.saved.toggle, { opportunityId });
    expect(await bob.query(api.saved.listMine, {})).toEqual([]);
    expect(
      await alice.query(api.saved.getMineForOpportunity, { opportunityId }),
    ).toEqual(before);
  });

  it("hides another user's application and prevents deleting their tasks", async () => {
    const { opportunityId, alice, bob } = await setup();
    const aliceApp = await alice.mutation(api.applications.create, {
      opportunityId,
      notes: "Alice private notes",
    });
    const taskId = await alice.mutation(api.applications.createTask, {
      applicationId: aliceApp,
      title: "Prepare documents",
    });

    expect(
      await bob.query(api.applications.getMineForOpportunity, {
        opportunityId,
      }),
    ).toBeNull();
    await expect(
      bob.mutation(api.applications.deleteTask, { taskId }),
    ).rejects.toThrow(/FORBIDDEN|do not have access/);

    const bobApp = await bob.mutation(api.applications.create, {
      opportunityId,
    });
    expect(bobApp).not.toBe(aliceApp);
    await bob.mutation(api.applications.updateNotes, {
      applicationId: bobApp,
      notes: "Bob notes",
    });

    const aliceApplication = await alice.query(
      api.applications.getMineForOpportunity,
      { opportunityId },
    );
    expect(aliceApplication?.notes).toBe("Alice private notes");
    expect(
      await alice.query(api.applications.listTasks, {
        applicationId: aliceApp,
      }),
    ).toHaveLength(1);
    expect(
      await bob.query(api.applications.listTasks, { applicationId: bobApp }),
    ).toEqual([]);
  });
});

describe("notifications and ingestion ownership", () => {
  it("marks only the caller's notifications as read", async () => {
    const { t, alice, bob } = await setup();
    for (const userId of ["alice", "bob", "bob"]) {
      await t.mutation(internal.notifications.createInternal, {
        userId,
        type: "system",
        title: "Update",
        body: "Test notification",
      });
    }
    await alice.mutation(api.notifications.updatePreferences, {
      emailEnabled: false,
    });
    await bob.mutation(api.notifications.updatePreferences, {
      emailEnabled: true,
    });

    expect(await bob.mutation(api.notifications.markAllRead, {})).toBe(2);
    expect(await bob.query(api.notifications.unreadCount, {})).toBe(0);
    expect(await alice.query(api.notifications.unreadCount, {})).toBe(1);
    expect(
      (await alice.query(api.notifications.getPreferences, {}))?.emailEnabled,
    ).toBe(false);
  });

  it("returns ingestion jobs only to the user who created them", async () => {
    const { t, alice, bob } = await setup();
    const jobId = await alice.mutation(api.ingestion.createJob, {
      sourceUrl: "https://example.org/scholarship",
    });
    const systemJob = await t.mutation(internal.ingestion.createJobForService, {
      sourceUrl: "https://example.org/system",
    });

    expect((await alice.query(api.ingestion.getMine, { jobId }))?.userId).toBe(
      "alice",
    );
    expect(await bob.query(api.ingestion.getMine, { jobId })).toBeNull();
    expect(
      await alice.query(api.ingestion.getMine, { jobId: systemJob }),
    ).toBeNull();
  });
});

describe("anonymous access", () => {
  it("returns no private data to signed-out readers", async () => {
    const { t, opportunityId, alice } = await setup();
    await alice.mutation(api.profiles.completeOnboarding, profileInput);
    await alice.mutation(api.profiles.saveDraft, {
      draft: { displayName: "Private draft" },
    });
    await alice.mutation(api.saved.toggle, { opportunityId });
    const applicationId = await alice.mutation(api.applications.create, {
      opportunityId,
    });
    await alice.mutation(api.applications.createTask, {
      applicationId,
      title: "Private task",
    });
    await t.mutation(internal.notifications.createInternal, {
      userId: "alice",
      type: "system",
      title: "Private",
      body: "Private notification",
    });
    await alice.mutation(api.notifications.updatePreferences, {
      emailEnabled: false,
    });

    const results = await Promise.all([
      t.query(api.profiles.getMine, {}),
      t.query(api.profiles.getMyDraft, {}),
      t.query(api.eligibility.getForOpportunity, { opportunityId }),
      t.query(api.eligibility.listMine, {}),
      t.query(api.saved.listMine, {}),
      t.query(api.saved.getMineForOpportunity, { opportunityId }),
      t.query(api.applications.listMine, {}),
      t.query(api.applications.getMineForOpportunity, { opportunityId }),
      t.query(api.applications.listTasks, { applicationId }),
      t.query(api.notifications.listMine, {}),
      t.query(api.notifications.unreadCount, {}),
      t.query(api.notifications.getPreferences, {}),
    ]);
    expect(results).toEqual([
      null,
      null,
      null,
      [],
      [],
      null,
      [],
      null,
      [],
      [],
      0,
      null,
    ]);
  });

  const anonymousWrites: {
    name: string;
    run: (fixture: Awaited<ReturnType<typeof setup>>) => Promise<unknown>;
  }[] = [
    {
      name: "profiles.saveDraft",
      run: ({ t }) => t.mutation(api.profiles.saveDraft, { draft: {} }),
    },
    {
      name: "profiles.clearMyDraft",
      run: ({ t }) => t.mutation(api.profiles.clearMyDraft, {}),
    },
    {
      name: "profiles.completeOnboarding",
      run: ({ t }) => t.mutation(api.profiles.completeOnboarding, profileInput),
    },
    {
      name: "saved.setWatch",
      run: ({ t, opportunityId }) =>
        t.mutation(api.saved.setWatch, { opportunityId, watchEnabled: true }),
    },
    {
      name: "saved.updateNote",
      run: ({ t, opportunityId }) =>
        t.mutation(api.saved.updateNote, { opportunityId, note: "x" }),
    },
    {
      name: "eligibility.assessOpportunity",
      run: ({ t, opportunityId }) =>
        t.mutation(api.eligibility.assessOpportunity, { opportunityId }),
    },
    {
      name: "eligibility.recomputeMine",
      run: ({ t }) => t.mutation(api.eligibility.recomputeMine, {}),
    },
    {
      name: "ingestion.createJob",
      run: ({ t }) =>
        t.mutation(api.ingestion.createJob, {
          sourceUrl: "https://example.org/a",
        }),
    },
    {
      name: "ingestion.getMine",
      run: async ({ t, alice }) => {
        const jobId = await alice.mutation(api.ingestion.createJob, {
          sourceUrl: "https://example.org/a",
        });
        return await t.query(api.ingestion.getMine, { jobId });
      },
    },
    {
      name: "notifications.markAllRead",
      run: ({ t }) => t.mutation(api.notifications.markAllRead, {}),
    },
    {
      name: "notifications.updatePreferences",
      run: ({ t }) =>
        t.mutation(api.notifications.updatePreferences, {
          emailEnabled: false,
        }),
    },
    {
      name: "applications.updateNotes",
      run: async ({ t, alice, opportunityId }) => {
        const applicationId = await alice.mutation(api.applications.create, {
          opportunityId,
        });
        return await t.mutation(api.applications.updateNotes, {
          applicationId,
          notes: "x",
        });
      },
    },
  ];

  it.each(anonymousWrites)("rejects signed-out $name", async ({ run }) => {
    const fixture = await setup();
    const error = await run(fixture).then(
      () => null,
      (reason: unknown) => reason as { data?: { code?: string } },
    );
    expect(error).not.toBeNull();
    expect(error?.data?.code).toBe("NOT_AUTHENTICATED");
  });
});

describe("reviewer authorization", () => {
  async function reviewSetup() {
    const fixture = await setup();
    const draftId = await fixture.t.mutation(internal.opportunities.create, {
      ...baseOpportunity,
      slug: "pending-review",
      status: "needs_review",
    });
    return { ...fixture, draftId };
  }

  it.each([
    {
      name: "signed-out visitor",
      user: null,
      code: "NOT_AUTHENTICATED",
    },
    {
      name: "unverified allowlisted user",
      user: {
        _id: "alice",
        email: "reviewer@example.test",
        emailVerified: false,
      },
      code: "NOT_AUTHENTICATED",
    },
    {
      name: "verified user outside the allowlist",
      user: { _id: "bob", email: "bob@example.test", emailVerified: true },
      code: "FORBIDDEN",
    },
  ])("denies review access to a $name", async ({ user, code }) => {
    const { t, draftId } = await reviewSetup();
    vi.stubEnv("REVIEWER_EMAILS", "reviewer@example.test");
    authState.user = user;

    const attempts = [
      () => t.query(api.review.listNeedsReview, {}),
      () => t.mutation(api.review.approve, { opportunityId: draftId }),
      () => t.mutation(api.review.reject, { opportunityId: draftId }),
    ];
    for (const attempt of attempts) {
      const error = await attempt().then(
        () => null,
        (reason: unknown) => reason as { data?: { code?: string } },
      );
      expect(error?.data?.code).toBe(code);
    }
    expect((await t.run((ctx) => ctx.db.get(draftId)))?.status).toBe(
      "needs_review",
    );
    expect((await t.query(api.review.reviewerStatus, {})).isReviewer).toBe(
      false,
    );
  });

  it("allows a verified allowlisted reviewer to approve and reject", async () => {
    const { t, draftId } = await reviewSetup();
    vi.stubEnv(
      "REVIEWER_EMAILS",
      " other@example.test, REVIEWER@example.test ",
    );
    authState.user = {
      _id: "alice",
      email: "reviewer@example.test",
      emailVerified: true,
    };
    expect(await t.query(api.review.listNeedsReview, {})).toHaveLength(1);
    await t.mutation(api.review.approve, { opportunityId: draftId });
    expect((await t.run((ctx) => ctx.db.get(draftId)))?.status).toBe(
      "published",
    );

    const second = await t.mutation(internal.opportunities.create, {
      ...baseOpportunity,
      slug: "second-pending-review",
      status: "needs_review",
    });
    await t.mutation(api.review.reject, { opportunityId: second });
    expect((await t.run((ctx) => ctx.db.get(second)))?.status).toBe("archived");
  });
});
