import { Supermemory } from "supermemory";
import { stripControlCharacters } from "@/lib/text";

/**
 * Supermemory v5 read-only helper for Research Copilot context.
 *
 * Full profile/memory sync and deletion remain P6. Here we only attempt a
 * bounded search and silently skip whenever the key is absent or the API
 * errors, so the copilot never depends on Supermemory being available.
 */

const SEARCH_TIMEOUT_SECONDS = 5;
const MAX_SNIPPETS = 4;
const MAX_CONTEXT_CHARS = 600;

let cachedClient: Supermemory | null = null;
let cachedKey: string | null = null;

export function isSupermemoryConfigured(): boolean {
  return Boolean(process.env.SUPERMEMORY_API_KEY?.trim());
}

function getClient(): Supermemory | null {
  const apiKey = process.env.SUPERMEMORY_API_KEY?.trim();
  if (!apiKey) return null;
  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new Supermemory({
      apiKey,
      timeoutInSeconds: SEARCH_TIMEOUT_SECONDS,
      maxRetries: 0,
    });
    cachedKey = apiKey;
  }
  return cachedClient;
}

export function memoryNamespaceForUser(userId: string): string {
  return `opendoor-user-${userId}`;
}

function flattenSnippet(value: string): string {
  return stripControlCharacters(value).replace(/\s+/g, " ").trim();
}

export async function getMemoryContext(input: {
  userId: string;
  query: string;
}): Promise<string | null> {
  const client = getClient();
  const userId = input.userId.trim();
  const query = input.query.trim().slice(0, 400);
  if (!client || !userId || !query) return null;

  try {
    const response = await client.search(memoryNamespaceForUser(userId), {
      query,
      limit: 5,
      searchMode: "hybrid",
    });

    const snippets: string[] = [];
    for (const result of response.results ?? []) {
      const raw = result.memory ?? result.chunk ?? "";
      const text = flattenSnippet(raw);
      if (text.length < 12) continue;
      snippets.push(text);
      if (snippets.length >= MAX_SNIPPETS) break;
    }
    if (snippets.length === 0) return null;

    const joined = snippets.map((snippet) => `- ${snippet}`).join("\n");
    if (joined.length <= MAX_CONTEXT_CHARS) return joined;
    return `${joined.slice(0, MAX_CONTEXT_CHARS - 1).trimEnd()}…`;
  } catch (error) {
    console.warn("[memory] supermemory search failed; continuing without it", {
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}
