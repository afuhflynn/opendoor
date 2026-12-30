import { v } from "convex/values";
import { buildOpportunitySearchText } from "../lib/contracts/opportunity";
import type { Id } from "./_generated/dataModel";
import { internalMutation } from "./_generated/server";
import { recomputeAssessmentsForUser } from "./lib/assessments";

const DAY = 24 * 60 * 60 * 1000;

const AFRICAN_COUNTRIES = [
  "Cameroon",
  "Nigeria",
  "Ghana",
  "Kenya",
  "Rwanda",
  "Uganda",
  "Tanzania",
  "Ethiopia",
  "South Africa",
  "Senegal",
  "Cote d'Ivoire",
  "Zimbabwe",
  "Zambia",
  "Botswana",
  "Namibia",
];

function buildSeedOpportunities(now: number) {
  const deadlineIn = (days: number) => now + days * DAY;

  return [
    {
      slug: "mastercard-foundation-scholars-program",
      title: "Mastercard Foundation Scholars Program",
      organization: "Mastercard Foundation",
      category: "scholarship" as const,
      summary:
        "Fully funded secondary and university scholarships for academically talented young Africans facing financial barriers.",
      description:
        "The Mastercard Foundation Scholars Program supports young people from Africa with a demonstrated commitment to giving back to their communities. Scholars receive comprehensive financial support, leadership development, mentoring, and transition-to-work support at partner universities across Africa and beyond.",
      locationScope: "africa" as const,
      countries: AFRICAN_COUNTRIES,
      workModes: ["onsite"],
      fundingType: "fully_funded" as const,
      fundingDetails:
        "Covers tuition, accommodation, meals, learning materials, travel, and a stipend.",
      benefits: [
        "Full tuition and living costs",
        "Leadership development",
        "Mentorship and alumni network",
      ],
      requiredDocuments: [
        "Academic transcripts",
        "Personal statement",
        "Proof of financial need",
        "Recommendation letters",
      ],
      educationLevels: ["secondary", "undergraduate"],
      fieldsOfStudy: [],
      nationalityRules: {
        scope: "list" as const,
        countries: AFRICAN_COUNTRIES,
      },
      deadlineType: "fixed" as const,
      deadlineAt: deadlineIn(32),
      applicationUrl: "https://mastercardfdn.org/all/scholars/",
      instructions:
        "Check the list of partner universities and apply through the institution or programme page.",
      status: "published" as const,
      verificationStatus: "unverified" as const,
      isDemo: true,
    },
    {
      slug: "google-summer-of-code",
      title: "Google Summer of Code",
      organization: "Google Open Source",
      category: "internship" as const,
      summary:
        "Paid remote open-source mentorship programme for students and early-career developers worldwide.",
      description:
        "Google Summer of Code is a global programme focused on bringing new contributors into open source software development. Contributors work with an open source organization on a 12-week programming project under the guidance of mentors and receive a stipend.",
      locationScope: "worldwide" as const,
      countries: [],
      workModes: ["remote"],
      fundingType: "paid" as const,
      fundingDetails:
        "Stipend between $1,500 and $6,600 depending on project size and location.",
      benefits: [
        "Mentorship from open source maintainers",
        "Stipend",
        "Portfolio project",
      ],
      requiredDocuments: ["Project proposal", "Resume or GitHub profile"],
      educationLevels: ["undergraduate", "postgraduate", "graduate"],
      fieldsOfStudy: ["Computer Science", "Software Engineering", "STEM"],
      nationalityRules: { scope: "all" as const, countries: [] },
      deadlineType: "fixed" as const,
      deadlineAt: deadlineIn(44),
      applicationUrl: "https://summerofcode.withgoogle.com/",
      instructions:
        "Review participating organizations, discuss your idea with mentors, and submit a project proposal.",
      status: "published" as const,
      verificationStatus: "unverified" as const,
      isDemo: true,
    },
    {
      slug: "chevening-scholarships",
      title: "Chevening Scholarships",
      organization: "UK Government / FCDO",
      category: "scholarship" as const,
      summary:
        "Fully funded UK master's scholarships for emerging leaders with strong academic and leadership potential.",
      description:
        "Chevening Scholarships enable outstanding emerging leaders from around the world to pursue one-year master's degrees in the UK. The programme includes full tuition, a living allowance, travel, and access to a global alumni network.",
      locationScope: "worldwide" as const,
      countries: ["United Kingdom"],
      workModes: ["onsite"],
      fundingType: "fully_funded" as const,
      fundingDetails:
        "Full tuition, monthly stipend, return flights, and visa costs.",
      benefits: ["Full tuition", "Living stipend", "Global alumni network"],
      requiredDocuments: [
        "Degree certificates",
        "Three references",
        "Two essays",
        "English language evidence",
      ],
      educationLevels: ["undergraduate"],
      fieldsOfStudy: [],
      nationalityRules: {
        scope: "list" as const,
        countries: AFRICAN_COUNTRIES,
      },
      deadlineType: "fixed" as const,
      deadlineAt: deadlineIn(58),
      applicationUrl: "https://www.chevening.org/scholarships/",
      instructions:
        "Apply online through the Chevening portal before the national deadline.",
      status: "published" as const,
      verificationStatus: "unverified" as const,
      isDemo: true,
    },
    {
      slug: "daad-epos-scholarships",
      title: "DAAD EPOS Scholarships",
      organization: "German Academic Exchange Service (DAAD)",
      category: "scholarship" as const,
      summary:
        "Development-related postgraduate scholarships in Germany for professionals from partner countries.",
      description:
        "The DAAD EPOS programme funds master's and doctoral studies in development-related fields for professionals from developing and emerging countries. Applicants should have at least two years of relevant professional experience.",
      locationScope: "worldwide" as const,
      countries: ["Germany"],
      workModes: ["onsite"],
      fundingType: "fully_funded" as const,
      fundingDetails:
        "Tuition, monthly stipend, travel allowance, and health insurance.",
      benefits: [
        "Monthly stipend",
        "Travel allowance",
        "German language course",
      ],
      requiredDocuments: [
        "CV in Europass format",
        "Motivation letter",
        "Academic transcripts",
        "Employer reference",
      ],
      educationLevels: ["undergraduate", "postgraduate"],
      fieldsOfStudy: [
        "Engineering",
        "Computer Science",
        "Agriculture",
        "Public Health",
        "Economics",
      ],
      nationalityRules: {
        scope: "list" as const,
        countries: AFRICAN_COUNTRIES,
      },
      experienceYearsMin: 2,
      deadlineType: "fixed" as const,
      deadlineAt: deadlineIn(72),
      applicationUrl:
        "https://www.daad.de/en/study-and-research-in-germany/scholarships/",
      instructions:
        "Choose a participating EPOS course and apply through the DAAD portal.",
      status: "published" as const,
      verificationStatus: "unverified" as const,
      isDemo: true,
    },
    {
      slug: "fulbright-foreign-student-program",
      title: "Fulbright Foreign Student Program",
      organization: "U.S. Department of State",
      category: "fellowship" as const,
      summary:
        "Fully funded graduate study and research in the United States for international students.",
      description:
        "The Fulbright Foreign Student Program enables graduate students, young professionals, and artists from abroad to study and conduct research in the United States. Funding typically covers tuition, living stipend, airfare, and health insurance.",
      locationScope: "worldwide" as const,
      countries: ["United States"],
      workModes: ["onsite"],
      fundingType: "fully_funded" as const,
      fundingDetails: "Tuition, living stipend, airfare, and health insurance.",
      benefits: [
        "Graduate study in the US",
        "Cultural exchange network",
        "Alumni mentoring",
      ],
      requiredDocuments: [
        "Online application",
        "Study objectives essay",
        "Three references",
      ],
      educationLevels: ["undergraduate", "postgraduate"],
      fieldsOfStudy: [],
      nationalityRules: {
        scope: "list" as const,
        countries: AFRICAN_COUNTRIES,
      },
      deadlineType: "fixed" as const,
      deadlineAt: deadlineIn(88),
      applicationUrl: "https://foreign.fulbrightonline.org/",
      instructions:
        "Check your country's Fulbright commission or US embassy deadline and apply online.",
      status: "published" as const,
      verificationStatus: "unverified" as const,
      isDemo: true,
    },
    {
      slug: "y-combinator-accelerator",
      title: "Y Combinator Accelerator",
      organization: "Y Combinator",
      category: "accelerator" as const,
      summary:
        "Three-month startup accelerator for early-stage founders from anywhere in the world.",
      description:
        "Y Combinator funds early-stage startups twice a year. Founders receive seed funding, intensive mentoring, access to a large alumni network, and support preparing for Demo Day. Teams can participate remotely or in person.",
      locationScope: "worldwide" as const,
      countries: ["United States"],
      workModes: ["remote", "onsite"],
      fundingType: "paid" as const,
      fundingDetails:
        "$500,000 standard deal including equity financing and an uncapped MFN safe.",
      benefits: [
        "Seed funding",
        "Founder mentorship",
        "Demo Day and investor access",
      ],
      requiredDocuments: [
        "Online application",
        "Founder profiles",
        "Product description",
      ],
      educationLevels: [],
      fieldsOfStudy: [],
      nationalityRules: { scope: "all" as const, countries: [] },
      deadlineType: "rolling" as const,
      applicationUrl: "https://www.ycombinator.com/apply",
      instructions:
        "Apply online. Applications are reviewed on a rolling basis for the next batch.",
      status: "published" as const,
      verificationStatus: "unverified" as const,
      isDemo: true,
    },
    {
      slug: "tony-elumelu-foundation-entrepreneurship-programme",
      title: "Tony Elumelu Foundation Entrepreneurship Programme",
      organization: "Tony Elumelu Foundation",
      category: "accelerator" as const,
      summary:
        "Pan-African entrepreneurship programme offering seed capital, training, and mentoring to African founders.",
      description:
        "The Tony Elumelu Foundation Entrepreneurship Programme supports African entrepreneurs across all sectors with business training, mentoring, and non-refundable seed capital. The programme is open to founders with an early-stage business idea or existing venture.",
      locationScope: "africa" as const,
      countries: AFRICAN_COUNTRIES,
      workModes: ["remote", "hybrid"],
      fundingType: "paid" as const,
      fundingDetails:
        "$5,000 non-refundable seed capital plus training and mentorship.",
      benefits: [
        "Seed capital",
        "Business training",
        "Pan-African mentor network",
      ],
      requiredDocuments: [
        "Business plan summary",
        "Founder profile",
        "Application form",
      ],
      educationLevels: [],
      fieldsOfStudy: [],
      nationalityRules: {
        scope: "list" as const,
        countries: AFRICAN_COUNTRIES,
      },
      deadlineType: "fixed" as const,
      deadlineAt: deadlineIn(39),
      applicationUrl: "https://www.tonyelumelufoundation.org/",
      instructions:
        "Create an account on the TEF portal and complete the online application.",
      status: "published" as const,
      verificationStatus: "unverified" as const,
      isDemo: true,
    },
    {
      slug: "afdb-internship-program",
      title: "African Development Bank Internship Program",
      organization: "African Development Bank Group",
      category: "internship" as const,
      summary:
        "Paid internship at the African Development Bank for graduate students and recent graduates across Africa.",
      description:
        "The AfDB Internship Program provides students and recent graduates with practical experience in development finance and operations. Interns work in departments across the Bank's headquarters and regional hubs for up to six months.",
      locationScope: "africa" as const,
      countries: ["Cote d'Ivoire", "Kenya", "Tunisia", "South Africa"],
      workModes: ["hybrid", "onsite"],
      fundingType: "paid" as const,
      fundingDetails:
        "Monthly stipend and travel allowance for eligible interns.",
      benefits: [
        "Development finance experience",
        "Stipend",
        "Pan-African network",
      ],
      requiredDocuments: [
        "CV",
        "Cover letter",
        "Proof of enrollment",
        "Academic transcripts",
      ],
      educationLevels: ["undergraduate", "postgraduate"],
      fieldsOfStudy: [
        "Economics",
        "Finance",
        "Engineering",
        "Computer Science",
        "Development Studies",
      ],
      nationalityRules: {
        scope: "list" as const,
        countries: AFRICAN_COUNTRIES,
      },
      ageMax: 30,
      deadlineType: "fixed" as const,
      deadlineAt: deadlineIn(54),
      applicationUrl: "https://www.afdb.org/en/careers/internships",
      instructions:
        "Submit your application through the AfDB recruitment portal.",
      status: "published" as const,
      verificationStatus: "unverified" as const,
      isDemo: true,
    },
    {
      slug: "hult-prize",
      title: "Hult Prize Global Challenge",
      organization: "Hult Prize Foundation",
      category: "competition" as const,
      summary:
        "Global student competition for social impact startups addressing the United Nations Sustainable Development Goals.",
      description:
        "The Hult Prize challenges university students to build innovative social enterprises around pressing global problems. Teams progress through campus, regional, and global rounds and compete for seed funding and acceleration support.",
      locationScope: "worldwide" as const,
      countries: [],
      workModes: ["remote", "hybrid", "onsite"],
      fundingType: "paid" as const,
      fundingDetails:
        "Winning teams receive seed funding and accelerator support.",
      benefits: ["Seed funding", "Global mentorship", "Pitch competitions"],
      requiredDocuments: ["Team application", "Concept note", "Pitch deck"],
      educationLevels: ["undergraduate", "postgraduate"],
      fieldsOfStudy: [],
      nationalityRules: { scope: "all" as const, countries: [] },
      deadlineType: "fixed" as const,
      deadlineAt: deadlineIn(34),
      applicationUrl: "https://www.hultprize.org/",
      instructions:
        "Form a team, choose the current challenge, and apply through the Hult Prize portal.",
      status: "published" as const,
      verificationStatus: "unverified" as const,
      isDemo: true,
    },
    {
      slug: "mit-solve-global-challenges",
      title: "MIT Solve Global Challenges",
      organization: "MIT Solve",
      category: "competition" as const,
      summary:
        "Open innovation challenge seeking tech-based solutions to global health, climate, and education problems.",
      description:
        "MIT Solve runs global challenges that connect social impact entrepreneurs with funding, mentorship, and a global network. Solvers apply to a specific challenge track with a tech-based solution that can scale.",
      locationScope: "worldwide" as const,
      countries: [],
      workModes: ["remote"],
      fundingType: "paid" as const,
      fundingDetails:
        "Selected solutions share prize funding and receive partnership support.",
      benefits: ["Prize funding", "Mentorship", "MIT network access"],
      requiredDocuments: [
        "Solution overview",
        "Team profile",
        "Impact evidence",
      ],
      educationLevels: [],
      fieldsOfStudy: [],
      nationalityRules: { scope: "all" as const, countries: [] },
      deadlineType: "fixed" as const,
      deadlineAt: deadlineIn(49),
      applicationUrl: "https://solve.mit.edu/",
      instructions:
        "Choose an open challenge track and submit your solution through MIT Solve.",
      status: "published" as const,
      verificationStatus: "unverified" as const,
      isDemo: true,
    },
    {
      slug: "echoing-green-fellowship",
      title: "Echoing Green Fellowship",
      organization: "Echoing Green",
      category: "fellowship" as const,
      summary:
        "Fellowship and seed funding for early-stage social entrepreneurs with bold ideas for social change.",
      description:
        "Echoing Green supports emerging social entrepreneurs who are building organizations that address systemic challenges. Fellows receive unrestricted seed funding, leadership development, and a lifelong community of peers.",
      locationScope: "worldwide" as const,
      countries: [],
      workModes: ["remote"],
      fundingType: "fully_funded" as const,
      fundingDetails:
        "Unrestricted fellowship stipend and leadership development support.",
      benefits: [
        "Seed funding",
        "Leadership coaching",
        "Global fellow network",
      ],
      requiredDocuments: [
        "Online application",
        "Proposal narrative",
        "Budget summary",
      ],
      educationLevels: [],
      fieldsOfStudy: [],
      nationalityRules: { scope: "all" as const, countries: [] },
      experienceYearsMin: 2,
      deadlineType: "fixed" as const,
      deadlineAt: deadlineIn(69),
      applicationUrl: "https://echoinggreen.org/fellowship/",
      instructions:
        "Apply online during the open fellowship application window.",
      status: "published" as const,
      verificationStatus: "unverified" as const,
      isDemo: true,
    },
    {
      slug: "schwarzman-scholars",
      title: "Schwarzman Scholars",
      organization: "Schwarzman College, Tsinghua University",
      category: "scholarship" as const,
      summary:
        "Fully funded one-year master's programme in Beijing for future global leaders.",
      description:
        "Schwarzman Scholars is a fully funded master's programme in global affairs at Tsinghua University in Beijing. The programme develops leadership skills and understanding of China through rigorous coursework, internships, and mentorship.",
      locationScope: "worldwide" as const,
      countries: ["China"],
      workModes: ["onsite"],
      fundingType: "fully_funded" as const,
      fundingDetails:
        "Tuition, room and board, travel, and a personal stipend.",
      benefits: [
        "Fully funded master's",
        "Leadership development",
        "Global alumni network",
      ],
      requiredDocuments: [
        "Online application",
        "Essays",
        "Three recommendation letters",
        "Resume",
      ],
      educationLevels: ["undergraduate"],
      fieldsOfStudy: [],
      nationalityRules: { scope: "all" as const, countries: [] },
      ageMin: 18,
      ageMax: 28,
      deadlineType: "fixed" as const,
      deadlineAt: deadlineIn(79),
      applicationUrl: "https://www.schwarzmanscholars.org/",
      instructions:
        "Apply through the Schwarzman Scholars online application portal.",
      status: "published" as const,
      verificationStatus: "unverified" as const,
      isDemo: true,
    },
    {
      slug: "rhodes-scholarship",
      title: "Rhodes Scholarship",
      organization: "Rhodes Trust",
      category: "scholarship" as const,
      summary:
        "Fully funded postgraduate study at the University of Oxford for outstanding young leaders.",
      description:
        "The Rhodes Scholarship is a postgraduate award supporting exceptional students from around the world to study at the University of Oxford. Scholars are selected for academic excellence, leadership, and commitment to service.",
      locationScope: "worldwide" as const,
      countries: ["United Kingdom"],
      workModes: ["onsite"],
      fundingType: "fully_funded" as const,
      fundingDetails:
        "University and college fees, living stipend, and travel costs.",
      benefits: [
        "Full Oxford funding",
        "Global scholar community",
        "Leadership programme",
      ],
      requiredDocuments: [
        "Online application",
        "Personal statement",
        "Academic transcripts",
        "References",
      ],
      educationLevels: ["undergraduate"],
      fieldsOfStudy: [],
      nationalityRules: {
        scope: "list" as const,
        countries: AFRICAN_COUNTRIES,
      },
      ageMin: 18,
      ageMax: 24,
      deadlineType: "fixed" as const,
      deadlineAt: deadlineIn(64),
      applicationUrl: "https://www.rhodeshouse.ox.ac.uk/scholarships/",
      instructions:
        "Apply through your country or region's Rhodes constituency process.",
      status: "published" as const,
      verificationStatus: "unverified" as const,
      isDemo: true,
    },
    {
      slug: "africa-open-source-fellowship",
      title: "Africa Open Source Fellowship",
      organization: "OpenDoor Demo Network",
      category: "fellowship" as const,
      summary:
        "Demo fellowship for African developers contributing to open source projects with mentorship and a stipend.",
      description:
        "This demo record illustrates a remote, paid fellowship for African developers working on open source tools in climate, health, and civic technology. Fellows receive a monthly stipend and technical mentorship while contributing to public repositories.",
      locationScope: "africa" as const,
      countries: AFRICAN_COUNTRIES,
      workModes: ["remote"],
      fundingType: "paid" as const,
      fundingDetails: "Monthly stipend for a six-month part-time fellowship.",
      benefits: [
        "Monthly stipend",
        "Technical mentorship",
        "Open source portfolio",
      ],
      requiredDocuments: [
        "GitHub profile",
        "Short application",
        "Sample project",
      ],
      educationLevels: ["undergraduate", "postgraduate", "graduate"],
      fieldsOfStudy: ["Computer Science", "Software Engineering"],
      nationalityRules: {
        scope: "list" as const,
        countries: AFRICAN_COUNTRIES,
      },
      deadlineType: "fixed" as const,
      deadlineAt: deadlineIn(29),
      applicationUrl: "https://example.org/demo/africa-open-source-fellowship",
      instructions:
        "Demo listing — apply through the official programme page when available.",
      status: "published" as const,
      verificationStatus: "unverified" as const,
      isDemo: true,
    },
    {
      slug: "cameroon-climate-innovation-grant",
      title: "Cameroon Climate Innovation Grant",
      organization: "OpenDoor Demo Network",
      category: "grant" as const,
      summary:
        "Demo grant for Cameroonian students and early-career builders working on climate and agriculture solutions.",
      description:
        "This demo record illustrates a small grant for Cameroonian students and early-career builders developing climate adaptation or sustainable agriculture projects. Selected applicants receive project funding and mentorship.",
      locationScope: "cameroon" as const,
      countries: ["Cameroon"],
      workModes: ["hybrid", "onsite"],
      fundingType: "partially_funded" as const,
      fundingDetails: "Project grant of up to $2,000 plus mentorship.",
      benefits: ["Project funding", "Local mentorship", "Demo showcase"],
      requiredDocuments: [
        "Project summary",
        "Budget",
        "Student or builder profile",
      ],
      educationLevels: [],
      fieldsOfStudy: ["Environmental Science", "Agriculture", "STEM"],
      nationalityRules: { scope: "list" as const, countries: ["Cameroon"] },
      restrictions: [
        {
          criterion: "Residency",
          requirement: "Must be based in Cameroon",
          acceptedValues: ["Cameroon"],
        },
      ],
      deadlineType: "fixed" as const,
      deadlineAt: deadlineIn(19),
      applicationUrl:
        "https://example.org/demo/cameroon-climate-innovation-grant",
      instructions:
        "Demo listing — submit a project summary through the official page when available.",
      status: "published" as const,
      verificationStatus: "unverified" as const,
      isDemo: true,
    },
    {
      slug: "global-health-equity-grant",
      title: "Global Health Equity Grant",
      organization: "OpenDoor Demo Network",
      category: "grant" as const,
      summary:
        "Demo grant for early-career health innovators; nationality and eligibility rules need confirmation.",
      description:
        "This demo record illustrates an early-career grant for health innovation projects. Eligibility details are intentionally marked as needing confirmation so the deterministic engine demonstrates a potentially eligible verdict with missing information.",
      locationScope: "worldwide" as const,
      countries: [],
      workModes: ["remote", "hybrid"],
      fundingType: "partially_funded" as const,
      fundingDetails: "Project grant of up to $5,000.",
      benefits: ["Project funding", "Public health mentorship"],
      requiredDocuments: ["Project proposal", "CV", "Budget"],
      educationLevels: [],
      fieldsOfStudy: ["Public Health", "Medicine", "STEM"],
      nationalityRules: { scope: "unknown" as const, countries: [] },
      deadlineType: "rolling" as const,
      applicationUrl: "https://example.org/demo/global-health-equity-grant",
      instructions:
        "Demo listing — confirm eligibility rules on the official page before applying.",
      status: "published" as const,
      verificationStatus: "unverified" as const,
      isDemo: true,
    },
  ];
}

export const seedDemoData = internalMutation({
  args: {
    demoUserId: v.optional(v.string()),
  },
  returns: v.object({
    opportunities: v.number(),
    demoUserId: v.string(),
    profileSeeded: v.boolean(),
    savedSeeded: v.number(),
    applicationsSeeded: v.number(),
    tasksSeeded: v.number(),
    assessments: v.number(),
  }),
  handler: async (ctx, args) => {
    const now = Date.now();
    const seedItems = buildSeedOpportunities(now);
    const ids: Record<string, Id<"opportunities">> = {};

    let opportunitiesCount = 0;
    for (const item of seedItems) {
      const existing = await ctx.db
        .query("opportunities")
        .withIndex("by_slug", (q) => q.eq("slug", item.slug))
        .unique();
      const searchText = buildOpportunitySearchText(item);
      if (existing) {
        await ctx.db.patch(existing._id, {
          ...item,
          deadlineAt:
            item.deadlineAt !== undefined
              ? (existing.deadlineAt ?? item.deadlineAt)
              : undefined,
          searchText,
          updatedAt: now,
        });
        ids[item.slug] = existing._id;
      } else {
        ids[item.slug] = await ctx.db.insert("opportunities", {
          ...item,
          searchText,
          discoveredAt: now,
          updatedAt: now,
        });
      }
      opportunitiesCount += 1;
    }

    const demoUserId = args.demoUserId ?? "seed-demo-user";
    const existingProfile = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", demoUserId))
      .unique();
    const profileData = {
      displayName: "Ada Nfor",
      headline: "Computer Science student building climate tools",
      countryOfResidence: "Cameroon",
      nationality: "Cameroonian",
      dateOfBirth: "2003-05-14",
      educationLevel: "undergraduate" as const,
      fieldOfStudy: "Computer Science",
      graduationYear: 2027,
      institution: "University of Buea",
      skills: ["React", "TypeScript", "Python", "Data analysis", "Research"],
      interests: ["Climate", "AI", "Education", "Open source"],
      experienceYears: 2,
      careerGoals:
        "Find funded fellowships and internships in climate technology and open source.",
      entrepreneurshipInterests: ["Climate tech", "Edtech"],
      preferredCategories: ["Fellowship", "Scholarship", "Internship"],
      preferredFunding: ["Fully funded", "Paid"],
      preferredLocations: ["Cameroon", "Africa", "Remote"],
      preferredWorkModes: ["Remote", "Hybrid"],
      onboardingCompletedAt: existingProfile?.onboardingCompletedAt ?? now,
      firstMatchDropAt:
        existingProfile?.firstMatchDropAt ?? now + 24 * 60 * 60 * 1000,
      createdAt: existingProfile?.createdAt ?? now,
      updatedAt: now,
    };

    let profileSeeded = false;
    if (existingProfile) {
      await ctx.db.patch(existingProfile._id, profileData);
    } else {
      await ctx.db.insert("profiles", { userId: demoUserId, ...profileData });
    }
    profileSeeded = true;

    const savedSlugs = [
      "chevening-scholarships",
      "google-summer-of-code",
      "tony-elumelu-foundation-entrepreneurship-programme",
    ];
    let savedSeeded = 0;
    for (const [index, slug] of savedSlugs.entries()) {
      const opportunityId = ids[slug];
      if (!opportunityId) continue;
      const existingSaved = await ctx.db
        .query("savedOpportunities")
        .withIndex("by_user_opportunity", (q) =>
          q.eq("userId", demoUserId).eq("opportunityId", opportunityId),
        )
        .unique();
      if (existingSaved) {
        await ctx.db.patch(existingSaved._id, {
          watchEnabled: index === 0,
          watchCadence: index === 0 ? "daily" : "weekly",
        });
      } else {
        await ctx.db.insert("savedOpportunities", {
          userId: demoUserId,
          opportunityId,
          savedAt: now - index * 60_000,
          watchEnabled: index === 0,
          watchCadence: index === 0 ? "daily" : "weekly",
          note:
            index === 0 ? "Check essay prompts and referees early." : undefined,
        });
      }
      savedSeeded += 1;
    }

    const applicationSlug =
      "tony-elumelu-foundation-entrepreneurship-programme";
    const applicationOpportunityId = ids[applicationSlug];
    let applicationsSeeded = 0;
    let tasksSeeded = 0;
    if (applicationOpportunityId) {
      const existingApplication = await ctx.db
        .query("applications")
        .withIndex("by_user_opportunity", (q) =>
          q
            .eq("userId", demoUserId)
            .eq("opportunityId", applicationOpportunityId),
        )
        .unique();
      let applicationId: Id<"applications">;
      if (existingApplication) {
        await ctx.db.patch(existingApplication._id, {
          stage: existingApplication.stage,
          updatedAt: now,
        });
        applicationId = existingApplication._id;
      } else {
        applicationId = await ctx.db.insert("applications", {
          userId: demoUserId,
          opportunityId: applicationOpportunityId,
          stage: "preparing",
          notes:
            "Drafting the business summary and gathering founder documents.",
          createdAt: now - 2 * 60 * 60 * 1000,
          updatedAt: now,
        });
      }
      applicationsSeeded = 1;

      const existingTasks = await ctx.db
        .query("applicationTasks")
        .withIndex("by_application", (q) =>
          q.eq("applicationId", applicationId),
        )
        .collect();
      if (existingTasks.length === 0) {
        const taskSeed = [
          {
            title: "Update CV and founder profile",
            description: "Highlight climate and open source projects.",
            type: "document" as const,
            dueAt: now + 3 * 60 * 60 * 1000,
            order: 0,
          },
          {
            title: "Draft business summary",
            description: "Keep it to one page with clear impact metrics.",
            type: "action" as const,
            dueAt: now + 5 * 60 * 60 * 1000,
            order: 1,
          },
          {
            title: "Request a reference letter",
            description: "Ask a mentor or lecturer for a short recommendation.",
            type: "reminder" as const,
            dueAt: now + 7 * 60 * 60 * 1000,
            order: 2,
          },
        ];
        for (const task of taskSeed) {
          await ctx.db.insert("applicationTasks", {
            applicationId,
            userId: demoUserId,
            ...task,
          });
          tasksSeeded += 1;
        }
      }
    }

    const existingNotification = await ctx.db
      .query("notifications")
      .withIndex("by_user_created", (q) => q.eq("userId", demoUserId))
      .first();
    if (!existingNotification) {
      await ctx.db.insert("notifications", {
        userId: demoUserId,
        type: "system",
        title: "Welcome to OpenDoor",
        body: "Your demo profile is ready. Explore your match drop and saved opportunities.",
        href: "/dashboard",
        createdAt: now,
        metadata: { extra: "seed" },
      });
    }

    const assessments = await recomputeAssessmentsForUser(ctx, demoUserId, now);

    return {
      opportunities: opportunitiesCount,
      demoUserId,
      profileSeeded,
      savedSeeded,
      applicationsSeeded,
      tasksSeeded,
      assessments,
    };
  },
});
