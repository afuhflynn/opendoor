import { api } from "@/convex/_generated/api";
import { getMemoryContext } from "@/lib/memory/supermemory";
import type { ResearchChatContext } from "./context-format";
import type { CopilotFetchQuery } from "./tools";

export type { ResearchChatContext } from "./context-format";
export { renderCopilotContext } from "./context-format";

/**
 * Server-side copilot context assembly. The pure renderer lives in
 * `lib/ai/context-format.ts` so prompts stay free of server-only imports.
 */

export async function getCopilotContext(
  fetchQuery: CopilotFetchQuery,
): Promise<ResearchChatContext | null> {
  try {
    return await fetchQuery(api.research.getChatContext, {});
  } catch (error) {
    console.warn("[ai] failed to load copilot context", {
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

export async function getCopilotMemoryContext(
  userId: string,
  query: string | undefined,
): Promise<string | null> {
  const trimmed = query?.trim();
  if (!trimmed) return null;
  try {
    return await getMemoryContext({ userId, query: trimmed });
  } catch (error) {
    console.warn("[ai] failed to load memory context", {
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

export async function loadCopilotContext(options: {
  userId: string;
  query: string | undefined;
  fetchQuery: CopilotFetchQuery;
}): Promise<{
  context: ResearchChatContext | null;
  memoryContext: string | null;
}> {
  const [context, memoryContext] = await Promise.all([
    getCopilotContext(options.fetchQuery),
    getCopilotMemoryContext(options.userId, options.query),
  ]);
  return { context, memoryContext };
}
