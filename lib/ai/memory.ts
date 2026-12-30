import { Supermemory } from "supermemory";

export const memoryNamespace = (userId: string) => `opendoor_${userId}`;

/** Optional personalization. Failure never prevents a chat response. */
export async function getCopilotMemory(
  userId: string,
  query: string,
): Promise<string[] | null> {
  const apiKey = process.env.SUPERMEMORY_API_KEY;
  if (!apiKey) return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const controller = new AbortController();
  try {
    const client = new Supermemory({ apiKey });
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new Error("Memory timeout"));
      }, 2000);
    });
    const response = await Promise.race([
      client.search(
        memoryNamespace(userId),
        { query, limit: 5 },
        { maxRetries: 0, timeoutInSeconds: 2, abortSignal: controller.signal },
      ),
      timeout,
    ]);
    return response.results
      .slice(0, 5)
      .map((item) => JSON.stringify(item).slice(0, 600));
  } catch {
    console.warn(JSON.stringify({ event: "copilot.memory.degraded" }));
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
