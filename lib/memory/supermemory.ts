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

export type ProfileMemoryInput = {
  userId: string;
  displayName?: string;
  countryOfResidence?: string;
  nationality?: string;
  educationLevel?: string;
  fieldOfStudy?: string;
  careerGoals?: string;
  interests?: string[];
  skills?: string[];
  preferredCategories?: string[];
  preferredFunding?: string[];
  preferredLocations?: string[];
  preferredWorkModes?: string[];
};

function buildProfileMemoryText(input: ProfileMemoryInput): string {
  const lines = [
    `OpenDoor user profile summary (user ${input.userId}).`,
    input.displayName ? `Name: ${input.displayName}.` : null,
    input.countryOfResidence || input.nationality
      ? `Location/nationality: ${[input.nationality, input.countryOfResidence].filter(Boolean).join(", ")}.`
      : null,
    input.educationLevel || input.fieldOfStudy
      ? `Education: ${[input.educationLevel, input.fieldOfStudy].filter(Boolean).join(" - ")}.`
      : null,
    input.careerGoals ? `Career goals: ${input.careerGoals}.` : null,
    input.interests?.length
      ? `Interests: ${input.interests.join(", ")}.`
      : null,
    input.skills?.length ? `Skills: ${input.skills.join(", ")}.` : null,
    input.preferredCategories?.length
      ? `Preferred categories: ${input.preferredCategories.join(", ")}.`
      : null,
    input.preferredFunding?.length
      ? `Preferred funding: ${input.preferredFunding.join(", ")}.`
      : null,
    input.preferredLocations?.length
      ? `Preferred locations: ${input.preferredLocations.join(", ")}.`
      : null,
    input.preferredWorkModes?.length
      ? `Preferred work modes: ${input.preferredWorkModes.join(", ")}.`
      : null,
  ].filter(Boolean);
  return flattenSnippet(lines.join(" ")).slice(0, 4000);
}

async function supermemoryFetch(path: string, init: RequestInit) {
  const apiKey = process.env.SUPERMEMORY_API_KEY?.trim();
  if (!apiKey) return null;
  const base = (
    process.env.SUPERMEMORY_API_URL?.trim() || "https://api.supermemory.ai"
  ).replace(/\/$/, "");
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  const json = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, json };
}

/**
 * Best-effort profile sync. Safe to call after onboarding/profile save.
 * No-ops when Supermemory is not configured.
 */
export async function syncProfileMemory(
  input: ProfileMemoryInput,
): Promise<{ ok: boolean; skipped?: boolean; reason?: string }> {
  if (!isSupermemoryConfigured()) {
    return { ok: false, skipped: true, reason: "SUPERMEMORY_API_KEY missing" };
  }
  const content = buildProfileMemoryText(input);
  if (!content) return { ok: false, skipped: true, reason: "empty_profile" };
  const containerTag = memoryNamespaceForUser(input.userId);
  const customId = `profile:${input.userId}`;
  try {
    const result = await supermemoryFetch("/v3/documents", {
      method: "POST",
      body: JSON.stringify({
        content,
        containerTag,
        customId,
        metadata: {
          type: "opendoor_profile",
          userId: input.userId,
          updatedAt: new Date().toISOString(),
        },
      }),
    });
    if (!result) return { ok: false, skipped: true, reason: "not_configured" };
    if (!result.ok) {
      return { ok: false, reason: `supermemory_${result.status}` };
    }
    return { ok: true };
  } catch (error) {
    console.warn("[memory] supermemory sync failed; continuing", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { ok: false, reason: "request_failed" };
  }
}

/**
 * Best-effort deletion for account/data removal flows.
 */
export async function deleteUserMemory(
  userId: string,
): Promise<{ ok: boolean; skipped?: boolean; reason?: string }> {
  if (!isSupermemoryConfigured()) {
    return { ok: false, skipped: true, reason: "SUPERMEMORY_API_KEY missing" };
  }
  const containerTag = memoryNamespaceForUser(userId.trim());
  try {
    // Attempt container-tag scoped deletion (API shape may vary; fail gracefully).
    const result = await supermemoryFetch(
      `/v3/documents?containerTag=${encodeURIComponent(containerTag)}`,
      { method: "DELETE" },
    );
    if (!result) return { ok: false, skipped: true, reason: "not_configured" };
    if (!result.ok) {
      return { ok: false, reason: `supermemory_${result.status}` };
    }
    return { ok: true };
  } catch (error) {
    console.warn("[memory] supermemory delete failed; continuing", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { ok: false, reason: "request_failed" };
  }
}
