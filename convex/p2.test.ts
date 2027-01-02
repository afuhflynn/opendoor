import rateLimiterTest from "@convex-dev/rate-limiter/test";
import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api, internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import * as applications from "./applications";
import * as eligibility from "./eligibility";
import * as notifications from "./notifications";
import * as opportunities from "./opportunities";
import * as profiles from "./profiles";
import * as saved from "./saved";
import schema from "./schema";
import * as seed from "./seed";

const modules = {
  "./_generated/api.ts": async () => ({}),
  "./applications.ts": async () => applications,
  "./eligibility.ts": async () => eligibility,
  "./notifications.ts": async () => notifications,
  "./opportunities.ts": async () => opportunities,
  "./profiles.ts": async () => profiles,
  "./saved.ts": async () => saved,
  "./seed.ts": async () => seed,
};

function setup() {
  const t = convexTest(schema, modules);
  rateLimiterTest.register(t, "rateLimiter");
  return t;
}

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

async function createOpportunity(
  t: ReturnType<typeof setup>,
  overrides: Partial<OpportunityCreateFields> & { slug: string },
): Promise<Id<"opportunities">> {
  return await t.mutation(internal.opportunities.create, {
    ...baseOpportunity,
    ...overrides,
  });
}

describe("opportunities queries", () => {
  it("lists only published opportunities and filters by category and work mode", async () => {
    const t = setup();
    const publishedId = await createOpportunity(t, {
      slug: "published-fellowship",
    });
    await createOpportunity(t, {
      slug: "draft-scholarship",
      category: "scholarship",
      status: "needs_review",
    });

    const list = await t.query(api.opportunities.list, {});
    expect(list).toHaveLength(1);
    expect(list[0]._id).toBe(publishedId);

    const grants = await t.query(api.opportunities.list, {
      category: "grant",
    });
    expect(grants).toHaveLength(0);

    const remote = await t.query(api.opportunities.list, {
      workMode: "online",
    });
    expect(remote).toHaveLength(1);

    const count = await t.query(api.opportunities.countPublished, {});
    expect(count).toBe(1);
  });

  it("searches published opportunities and hides unpublished slugs", async () => {
    const t = setup();
    await createOpportunity(t, { slug: "published-climate" });
    await createOpportunity(t, {
      slug: "draft-climate",
      status: "needs_review",
    });

    const results = await t.query(api.opportunities.search, {
      query: "climate",
    });
    expect(results).toHaveLength(1);
    expect(results[0].slug).toBe("published-climate");

    const published = await t.query(api.opportunities.getBySlug, {
      slug: "published-climate",
    });
    expect(published?.title).toBe(baseOpportunity.title);

    const draft = await t.query(api.opportunities.getBySlug, {
      slug: "draft-climate",
    });
    expect(draft).toBeNull();
  });

  it("rejects duplicate slugs", async () => {
    const t = setup();
    await createOpportunity(t, { slug: "duplicate-slug" });
    await expect(
      createOpportunity(t, { slug: "duplicate-slug" }),
    ).rejects.toThrow();
  });
});

describe("auth and ownership", () => {
  it("requires authentication for saved opportunities and scopes by user", async () => {
    const t = setup();
    const opportunityId = await createOpportunity(t, { slug: "saved-opp" });

    await expect(
      t.mutation(api.saved.toggle, { opportunityId }),
    ).rejects.toThrow();

    const userOne = t.withIdentity({ subject: "user-one" });
    const userTwo = t.withIdentity({ subject: "user-two" });

    await expect(
      userOne.mutation(api.saved.toggle, { opportunityId }),
    ).resolves.toEqual({ saved: true });

    const userOneSaved = await userOne.query(api.saved.listMine, {});
    expect(userOneSaved).toHaveLength(1);
    expect(userOneSaved[0].opportunity._id).toBe(opportunityId);

    const userTwoSaved = await userTwo.query(api.saved.listMine, {});
    expect(userTwoSaved).toHaveLength(0);

    const userTwoSpecific = await userTwo.query(
      api.saved.getMineForOpportunity,
      { opportunityId },
    );
    expect(userTwoSpecific).toBeNull();

    await userOne.mutation(api.saved.setWatch, {
      opportunityId,
      watchEnabled: true,
      watchCadence: "daily",
    });
    const watched = await userOne.query(api.saved.getMineForOpportunity, {
      opportunityId,
    });
    expect(watched?.watchEnabled).toBe(true);
    expect(watched?.watchCadence).toBe("daily");

    await expect(
      userTwo.mutation(api.saved.updateNote, {
        opportunityId,
        note: "should fail",
      }),
    ).rejects.toThrow();

    await userOne.mutation(api.saved.updateNote, {
      opportunityId,
      note: "Check references early",
    });
    const noted = await userOne.query(api.saved.getMineForOpportunity, {
      opportunityId,
    });
    expect(noted?.note).toBe("Check references early");
  });

  it("enforces application ownership across updates and tasks", async () => {
    const t = setup();
    const opportunityId = await createOpportunity(t, { slug: "app-opp" });

    const userOne = t.withIdentity({ subject: "user-one" });
    const userTwo = t.withIdentity({ subject: "user-two" });

    await expect(
      t.mutation(api.applications.create, { opportunityId }),
    ).rejects.toThrow();

    const applicationId = await userOne.mutation(api.applications.create, {
      opportunityId,
      notes: "Initial notes",
    });
    expect(typeof applicationId).toBe("string");

    await expect(
      userTwo.mutation(api.applications.updateStage, {
        applicationId,
        stage: "submitted",
      }),
    ).rejects.toThrow();
    await expect(
      userTwo.mutation(api.applications.updateNotes, {
        applicationId,
        notes: "hacked",
      }),
    ).rejects.toThrow();

    const userTwoApplications = await userTwo.query(
      api.applications.listMine,
      {},
    );
    expect(userTwoApplications).toHaveLength(0);

    await userOne.mutation(api.applications.updateStage, {
      applicationId,
      stage: "submitted",
    });
    const userOneApplications = await userOne.query(
      api.applications.listMine,
      {},
    );
    expect(userOneApplications).toHaveLength(1);
    expect(userOneApplications[0].application.stage).toBe("submitted");
    expect(userOneApplications[0].application.submittedAt).toBeTypeOf("number");

    await expect(
      userTwo.mutation(api.applications.createTask, {
        applicationId,
        title: "Unauthorized task",
      }),
    ).rejects.toThrow();

    const taskId = await userOne.mutation(api.applications.createTask, {
      applicationId,
      title: "Update CV",
      type: "document",
    });

    const userTwoTasks = await userTwo.query(api.applications.listTasks, {
      applicationId,
    });
    expect(userTwoTasks).toHaveLength(0);

    await expect(
      userTwo.mutation(api.applications.updateTask, {
        taskId,
        completed: true,
      }),
    ).rejects.toThrow();

    await userOne.mutation(api.applications.updateTask, {
      taskId,
      completed: true,
      description: "Highlight climate projects",
    });
    const tasks = await userOne.query(api.applications.listTasks, {
      applicationId,
    });
    expect(tasks).toHaveLength(1);
    expect(tasks[0].completedAt).toBeTypeOf("number");
    expect(tasks[0].description).toBe("Highlight climate projects");

    await userOne.mutation(api.applications.deleteTask, { taskId });
    expect(
      await userOne.query(api.applications.listTasks, { applicationId }),
    ).toHaveLength(0);
  });

  it("scopes notifications and preferences to the authenticated user", async () => {
    const t = setup();
    const userOne = t.withIdentity({ subject: "user-one" });
    const userTwo = t.withIdentity({ subject: "user-two" });

    const notificationId = await t.mutation(
      internal.notifications.createInternal,
      {
        userId: "user-one",
        type: "system",
        title: "Welcome",
        body: "Your account is ready.",
        href: "/dashboard",
      },
    );

    expect(await userTwo.query(api.notifications.listMine, {})).toHaveLength(0);
    expect(await userTwo.query(api.notifications.unreadCount, {})).toBe(0);

    await expect(
      userTwo.mutation(api.notifications.markRead, { notificationId }),
    ).rejects.toThrow();

    await userOne.mutation(api.notifications.markRead, { notificationId });
    expect(await userOne.query(api.notifications.unreadCount, {})).toBe(0);
    expect(
      await userOne.query(api.notifications.listMine, { unreadOnly: true }),
    ).toHaveLength(0);

    await userOne.mutation(api.notifications.updatePreferences, {
      emailEnabled: false,
      deadlineLeadDays: [7, 1],
    });
    const preferences = await userOne.query(
      api.notifications.getPreferences,
      {},
    );
    expect(preferences?.emailEnabled).toBe(false);
    expect(preferences?.deadlineLeadDays).toEqual([7, 1]);
    expect(
      await userTwo.query(api.notifications.getPreferences, {}),
    ).toBeNull();
  });
});

describe("profiles and eligibility assessments", () => {
  it("computes deterministic assessments on onboarding and recomputes on profile edits", async () => {
    const t = setup();
    const opportunityId = await createOpportunity(t, {
      slug: "assessment-fellowship",
    });
    const user = t.withIdentity({ subject: "user-one" });

    const result = await user.mutation(
      api.profiles.completeOnboarding,
      profileInput,
    );
    expect(result.firstMatchDropAt).toBeGreaterThan(Date.now());

    const assessment = await user.query(api.eligibility.getForOpportunity, {
      opportunityId,
    });
    expect(assessment?.status).toBe("eligible");
    expect(assessment?.relevanceScore).toBeGreaterThan(0);
    expect(assessment?.checks.length).toBeGreaterThan(3);

    const list = await user.query(api.eligibility.listMine, {});
    expect(list).toHaveLength(1);
    expect(list[0].opportunity?._id).toBe(opportunityId);

    const anonymous = await t.query(api.eligibility.listMine, {});
    expect(anonymous).toHaveLength(0);

    await user.mutation(api.profiles.upsert, {
      ...profileInput,
      fieldOfStudy: "Law",
      graduationYear: 2032,
    });
    const updated = await user.query(api.eligibility.getForOpportunity, {
      opportunityId,
    });
    expect(updated?.status).toBe("not_eligible");

    const secondOpportunityId = await createOpportunity(t, {
      slug: "newly-published-scholarship",
      category: "scholarship",
      status: "published",
    });
    const second = await user.query(api.eligibility.getForOpportunity, {
      opportunityId: secondOpportunityId,
    });
    expect(second).not.toBeNull();
  });

  it("rejects unauthenticated profile writes", async () => {
    const t = setup();
    await expect(
      t.mutation(api.profiles.upsert, profileInput),
    ).rejects.toThrow();
    await expect(
      t.mutation(api.profiles.completeOnboarding, profileInput),
    ).rejects.toThrow();
  });
});

describe("seed data", () => {
  it("seeds idempotently and powers queries for the demo profile", async () => {
    const t = setup();

    const first = await t.mutation(internal.seed.seedDemoData, {});
    expect(first.opportunities).toBe(16);
    expect(first.savedSeeded).toBe(3);
    expect(first.applicationsSeeded).toBe(1);
    expect(first.tasksSeeded).toBe(3);
    expect(first.assessments).toBe(16);

    const second = await t.mutation(internal.seed.seedDemoData, {});
    expect(second.opportunities).toBe(16);
    expect(second.savedSeeded).toBe(3);
    expect(second.tasksSeeded).toBe(0);
    expect(second.assessments).toBe(16);

    const published = await t.query(api.opportunities.list, {});
    expect(published).toHaveLength(16);

    const climate = await t.query(api.opportunities.search, {
      query: "climate",
    });
    expect(climate.length).toBeGreaterThan(0);

    const grants = await t.query(api.opportunities.list, {
      category: "grant",
    });
    expect(grants).toHaveLength(2);

    const demo = t.withIdentity({ subject: "seed-demo-user" });
    const saved = await demo.query(api.saved.listMine, {});
    expect(saved).toHaveLength(3);

    const applications = await demo.query(api.applications.listMine, {});
    expect(applications).toHaveLength(1);
    const tasks = await demo.query(api.applications.listTasks, {
      applicationId: applications[0].application._id,
    });
    expect(tasks).toHaveLength(3);

    const assessments = await demo.query(api.eligibility.listMine, {
      limit: 100,
    });
    expect(assessments).toHaveLength(16);
    const eligible = assessments.filter(
      (entry: { assessment: { status: string } }) =>
        entry.assessment.status === "eligible",
    );
    expect(eligible.length).toBeGreaterThan(0);
    const potentially = assessments.filter(
      (entry: { assessment: { status: string } }) =>
        entry.assessment.status === "potentially_eligible",
    );
    expect(potentially.length).toBeGreaterThan(0);
  });
});
