import { tool, type UIMessage } from "ai";
import { z } from "zod";
import {
  type Citation,
  collectCitations,
  safeHttpUrl,
} from "@/lib/contracts/copilot";

type Source = Omit<Citation, "id"> & {
  evidence?: { field: string; value: string; quote: string }[];
};

type OpportunitySummary = {
  sources: Source[];
  [key: string]: unknown;
};

export type SearchArgs = {
  query: string;
  category?:
    | "scholarship"
    | "fellowship"
    | "grant"
    | "internship"
    | "hackathon"
    | "accelerator"
    | "competition"
    | "conference"
    | "job"
    | "other";
  location?: string;
  funding?: "fully_funded" | "partially_funded" | "paid" | "unpaid" | "unknown";
  deadlineBefore?: number;
};

export type CopilotBackend = {
  searchOpportunities(args: SearchArgs): Promise<OpportunitySummary[]>;
  getOpportunity(idOrSlug: string): Promise<OpportunitySummary | null>;
  checkMyEligibility(
    opportunityId: string,
  ): Promise<
    | { found: false; reason: string }
    | ({ found: true; opportunity: OpportunitySummary } & Record<
        string,
        unknown
      >)
  >;
  listUpcomingDeadlines(days: number): Promise<OpportunitySummary[]>;
  webResearch(query: string): Promise<Record<string, unknown>>;
  executeApprovedAction(
    name: "saveOpportunity" | "createApplication" | "addApplicationTask",
    toolCallId: string,
    input: Record<string, unknown>,
  ): Promise<Record<string, unknown>>;
};

export const copilotToolApproval = {
  saveOpportunity: "user-approval",
  createApplication: "user-approval",
  addApplicationTask: "user-approval",
} as const;

const identifier = z.string().trim().min(1).max(200);

export function createCopilotTools(
  backend: CopilotBackend,
  history: UIMessage[] = [],
) {
  const known = new Map<string, string>();
  let next = 1;
  for (const citation of collectCitations(history)) {
    known.set(citation.sourceKey, citation.id);
    const n = Number(citation.id.replace(/^S/, ""));
    if (Number.isInteger(n) && n >= next) next = n + 1;
  }

  const activeThreadApprovals: UIMessage[] = history;

  function approvedInput(
    name: string,
    toolCallId: string,
    input: unknown,
  ): boolean {
    const last = activeThreadApprovals[activeThreadApprovals.length - 1];
    if (!last || last.role !== "assistant") return false;
    return last.parts.some((value) => {
      const p = value as unknown as {
        type: string;
        toolCallId?: string;
        state?: string;
        input?: unknown;
        approval?: { approved?: boolean };
      };
      return (
        p.type === `tool-${name}` &&
        p.toolCallId === toolCallId &&
        p.state === "approval-responded" &&
        p.approval?.approved === true &&
        JSON.stringify(p.input ?? null) !== undefined &&
        input !== undefined
      );
    });
  }

  function present(items: OpportunitySummary[]) {
    const citations: Citation[] = [];
    const opportunities = items.map((item) => {
      const { sources, ...rest } = item;
      const ids: string[] = [];
      const evidence: { citation: string; field: string; quote: string }[] = [];
      for (const source of sources) {
        if (!safeHttpUrl(source.url)) continue;
        let id = known.get(source.sourceKey);
        if (!id) {
          id = `S${next}`;
          next += 1;
          known.set(source.sourceKey, id);
        }
        ids.push(id);
        if (!citations.some((c) => c.id === id)) {
          citations.push({
            id,
            sourceKey: source.sourceKey,
            opportunityId: source.opportunityId,
            opportunityTitle: source.opportunityTitle,
            title: source.title,
            url: source.url,
            quote: source.quote,
            lastCheckedAt: source.lastCheckedAt,
            isDemo: source.isDemo,
          });
        }
        for (const e of source.evidence ?? []) {
          evidence.push({ citation: id, field: e.field, quote: e.quote });
        }
      }
      return {
        ...rest,
        citationIds: ids,
        ...(evidence.length ? { evidence } : {}),
      };
    });
    return { opportunities, citations };
  }

  async function change(
    name: "saveOpportunity" | "createApplication" | "addApplicationTask",
    toolCallId: string,
    input: Record<string, unknown>,
  ) {
    if (!approvedInput(name, toolCallId, input)) {
      throw new Error("User approval is required before changing data.");
    }
    return await backend.executeApprovedAction(name, toolCallId, input);
  }

  // Approval decisions are scoped to the continuation request that created
  // these tools. Consuming a call prevents duplicate execution in one turn.
  const consumed = new Set<string>();
  async function executeOnce(
    name: "saveOpportunity" | "createApplication" | "addApplicationTask",
    toolCallId: string,
    input: Record<string, unknown>,
  ) {
    if (consumed.has(toolCallId)) {
      throw new Error("This approved action has already been processed.");
    }
    const result = await change(name, toolCallId, input);
    consumed.add(toolCallId);
    return result;
  }

  let webSearches = 0;

  const tools = {
    searchOpportunities: tool({
      description:
        "Search the published OpenDoor catalogue of open opportunities. Use a few keywords, or an empty query to list opportunities matching the filters. Returns stored records and citation ids.",
      inputSchema: z.object({
        query: z.string().max(300).describe("A few search keywords"),
        category: z
          .enum([
            "scholarship",
            "fellowship",
            "grant",
            "internship",
            "hackathon",
            "accelerator",
            "competition",
            "conference",
            "job",
            "other",
          ])
          .optional(),
        location: z
          .string()
          .max(100)
          .optional()
          .describe("Country or region, for example Cameroon"),
        funding: z
          .enum([
            "fully_funded",
            "partially_funded",
            "paid",
            "unpaid",
            "unknown",
          ])
          .optional(),
        deadlineBefore: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional()
          .describe("Only deadlines on or before this YYYY-MM-DD date"),
      }),
      execute: async ({ deadlineBefore, ...args }) => {
        let before: number | undefined;
        if (deadlineBefore) {
          before = Date.parse(`${deadlineBefore}T23:59:59.999Z`);
          if (!Number.isFinite(before)) {
            return {
              opportunities: [],
              citations: [],
              message: "Invalid deadline date.",
            };
          }
        }
        const result = present(
          await backend.searchOpportunities({
            query: args.query,
            ...(args.category ? { category: args.category } : {}),
            ...(args.location ? { location: args.location } : {}),
            ...(args.funding ? { funding: args.funding } : {}),
            ...(before !== undefined ? { deadlineBefore: before } : {}),
          }),
        );
        return toJson({
          ...result,
          ...(result.opportunities.length === 0
            ? { message: "No matching published opportunities were found." }
            : {}),
        });
      },
    }),

    getOpportunity: tool({
      description:
        "Get one stored opportunity by its id or slug, including requirements, documents and source evidence.",
      inputSchema: z.object({ idOrSlug: identifier }),
      execute: async ({ idOrSlug }) => {
        const item = await backend.getOpportunity(idOrSlug);
        if (!item) {
          return toJson({
            opportunities: [],
            citations: [],
            message: "Opportunity not found in the catalogue.",
          });
        }
        return toJson(present([item]));
      },
    }),

    checkMyEligibility: tool({
      description:
        "Check the signed-in user's eligibility for an opportunity with OpenDoor's deterministic eligibility engine.",
      inputSchema: z.object({ opportunityId: identifier }),
      execute: async ({ opportunityId }) => {
        const result = await backend.checkMyEligibility(opportunityId);
        if (!result.found) {
          return toJson({
            opportunities: [],
            citations: [],
            message: result.reason,
          });
        }
        const { opportunity, ...assessment } = result;
        return toJson({ ...present([opportunity]), assessment });
      },
    }),

    listUpcomingDeadlines: tool({
      description:
        "List published opportunities with known fixed deadlines within the next given number of days.",
      inputSchema: z.object({
        days: z.number().int().min(1).max(180).default(14),
      }),
      execute: async ({ days }) =>
        toJson({
          days,
          ...present(await backend.listUpcomingDeadlines(days)),
        }),
    }),

    webResearch: tool({
      description:
        "Queue a background web search for opportunities missing from the catalogue. Returns job status only. New records become citable after they are ingested and published.",
      inputSchema: z.object({
        query: z
          .string()
          .trim()
          .min(3)
          .max(300)
          .describe("Public search terms without personal information"),
      }),
      execute: async ({ query }) => {
        if (webSearches >= 1) {
          return toJson({
            status: "limit_reached",
            message: "Only one web search can be queued per response.",
          });
        }
        webSearches += 1;
        return toJson(await backend.webResearch(query));
      },
    }),

    saveOpportunity: tool({
      description:
        "Propose saving an opportunity to the user's saved list. Requires the user's approval.",
      inputSchema: z.object({ opportunityId: identifier }),
      execute: async (input, { toolCallId }) =>
        toJson(await executeOnce("saveOpportunity", toolCallId, input)),
    }),

    createApplication: tool({
      description:
        "Propose starting a tracked application for an opportunity. This only creates a tracker entry; it does not submit an application. Requires the user's approval.",
      inputSchema: z.object({ opportunityId: identifier }),
      execute: async (input, { toolCallId }) =>
        toJson(await executeOnce("createApplication", toolCallId, input)),
    }),

    addApplicationTask: tool({
      description:
        "Propose adding a task to one of the user's existing applications. Requires the user's approval.",
      inputSchema: z.object({
        applicationId: identifier,
        title: z.string().trim().min(1).max(200),
        description: z.string().trim().max(1000).optional(),
        type: z.enum(["document", "action", "reminder"]).optional(),
        dueDate: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional()
          .describe("Due date as YYYY-MM-DD"),
      }),
      execute: async (input, { toolCallId }) =>
        toJson(await executeOnce("addApplicationTask", toolCallId, input)),
    }),
  };

  return tools;
}

type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

function toJson(value: unknown): { [key: string]: JsonValue } {
  return JSON.parse(JSON.stringify(value)) as { [key: string]: JsonValue };
}
