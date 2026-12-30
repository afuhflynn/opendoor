import { Supermemory } from "supermemory";

/** Same namespace as the research copilot; contains only the opaque user id. */
export const memoryNamespace = (userId: string) => `opendoor_${userId}`;

export type MemoryProfile = {
  fieldOfStudy?: string;
  skills?: string[];
  interests?: string[];
  careerGoals?: string;
  entrepreneurshipInterests?: string[];
  preferredCategories?: string[];
  preferredFunding?: string[];
  preferredLocations?: string[];
  preferredWorkModes?: string[];
};

/** Explicit allowlist: never includes name, contact details, DOB or nationality. */
export function buildProfileSummary(profile: MemoryProfile) {
  const clean = (values: string[] | undefined) =>
    (values ?? [])
      .map((v) => v.trim().slice(0, 100))
      .filter(Boolean)
      .slice(0, 20)
      .join(", ");
  const fields: [string, string][] = [
    [
      "Field of study",
      clean(profile.fieldOfStudy ? [profile.fieldOfStudy] : []),
    ],
    ["Skills", clean(profile.skills)],
    ["Interests", clean(profile.interests)],
    ["Career goals", (profile.careerGoals ?? "").trim().slice(0, 500)],
    ["Entrepreneurship", clean(profile.entrepreneurshipInterests)],
    ["Preferred categories", clean(profile.preferredCategories)],
    ["Preferred funding", clean(profile.preferredFunding)],
    ["Preferred locations", clean(profile.preferredLocations)],
    ["Preferred work modes", clean(profile.preferredWorkModes)],
  ];
  return (
    "Opportunity preferences\n" +
    fields
      .filter(([, value]) => value)
      .map(([label, value]) => `${label}: ${value}`)
      .join("\n")
  );
}

function client() {
  const apiKey = process.env.SUPERMEMORY_API_KEY;
  return apiKey ? new Supermemory({ apiKey, maxRetries: 0 }) : null;
}

async function withTimeout<T>(
  ms: number,
  run: (options: {
    maxRetries: number;
    timeoutInSeconds: number;
    abortSignal: AbortSignal;
  }) => PromiseLike<T>,
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve(
        run({
          maxRetries: 0,
          timeoutInSeconds: Math.ceil(ms / 1000),
          abortSignal: controller.signal,
        }),
      ),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error("Memory timeout"));
        }, ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function notFound(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const e = error as { statusCode?: number; name?: string };
  return e.statusCode === 404 || e.name === "NotFoundError";
}

export async function syncProfileMemory(
  userId: string,
  profile: MemoryProfile,
) {
  const c = client();
  if (!c) return { status: "skipped" as const };
  const ns = memoryNamespace(userId);
  const content = buildProfileSummary(profile);
  try {
    await withTimeout(8000, async (options) => {
      try {
        await c.documents.update(
          ns,
          "profile-summary",
          { content, metadata: { source: "opendoor-profile" } },
          options,
        );
      } catch (error) {
        if (!notFound(error)) throw error;
        await c.add(
          ns,
          {
            id: "profile-summary",
            content,
            metadata: { source: "opendoor-profile" },
          },
          options,
        );
      }
    });
    return { status: "synced" as const };
  } catch {
    console.warn(JSON.stringify({ event: "memory.sync.degraded" }));
    return { status: "degraded" as const };
  }
}

export async function retrieveMemoryContext(
  userId: string,
  query = "What opportunities, interests and skills matter to this person?",
): Promise<{ status: "ok" | "skipped" | "degraded"; context: string[] }> {
  const c = client();
  if (!c) return { status: "skipped", context: [] };
  try {
    const response = await withTimeout(2000, (options) =>
      c.search(
        memoryNamespace(userId),
        { query: query.slice(0, 1000), limit: 5 },
        options,
      ),
    );
    const context = response.results
      .filter((item) => item.isLatest !== false)
      .map((item) => (item.memory ?? item.chunk ?? "").slice(0, 1500))
      .filter(Boolean)
      .slice(0, 5);
    return { status: "ok", context };
  } catch {
    console.warn(JSON.stringify({ event: "memory.retrieve.degraded" }));
    return { status: "degraded", context: [] };
  }
}

export async function deleteUserMemory(userId: string) {
  const c = client();
  if (!c) return { status: "skipped" as const };
  try {
    await withTimeout(5000, (options) =>
      c.namespaces.delete(memoryNamespace(userId), {}, options),
    );
    return { status: "deleted" as const };
  } catch (error) {
    if (notFound(error)) return { status: "deleted" as const };
    console.warn(JSON.stringify({ event: "memory.delete.pending" }));
    return { status: "pending" as const };
  }
}

export { applyMemoryToRelevance } from "./ranking";
