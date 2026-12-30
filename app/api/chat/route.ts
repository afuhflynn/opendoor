import { ConvexHttpClient } from "convex/browser";
import { after, type NextRequest } from "next/server";
import { api } from "@/convex/_generated/api";
import { inngest } from "@/inngest/client";
import { createChatHandler } from "@/lib/ai/chat-handler";
import { getCopilotMemory } from "@/lib/ai/memory";
import { getChatModels } from "@/lib/ai/provider";
import { authServer } from "@/lib/auth-server";
import { EVENT_NAMES } from "@/lib/contracts/events";
import { chatProtector } from "@/lib/security/chat-protection";

export const maxDuration = 120;

const handler = createChatHandler({
  authenticate: async () => {
    const url = process.env.NEXT_PUBLIC_CONVEX_URL;
    if (!authServer || !url) return { status: "unconfigured" };
    const token = await authServer.getToken().catch(() => null);
    if (!token) return { status: "unauthenticated" };

    // Capture the user's token so persistence still works if the browser
    // disconnects before the streamed response finishes.
    const db = new ConvexHttpClient(url);
    db.setAuth(token);
    const user = await db.query(api.auth.getCurrentUser, {}).catch(() => null);
    if (!user?._id) return { status: "unauthenticated" };
    return { status: "ok", userId: String(user._id), db };
  },
  protector: chatProtector,
  models: (task = "chat") => getChatModels(task),
  memory: getCopilotMemory,
  queueWebSearch: async (userId, db, query) => {
    if (!process.env.FIRECRAWL_API_KEY) {
      return {
        status: "unavailable",
        message: "Web research is not configured. Use the stored catalogue.",
      };
    }
    const searchId = await db.mutation(api.copilot.queueWebSearch, { query });
    try {
      await inngest.send({
        name: EVENT_NAMES.researchSearch,
        data: { searchId: String(searchId), query, userId },
      });
    } catch {
      await db.mutation(api.copilot.failMyWebSearch, { searchId });
      return {
        searchId: String(searchId),
        status: "failed",
        message: "The research queue is unavailable. Try again later.",
      };
    }
    return {
      searchId: String(searchId),
      status: "queued",
      message:
        "Web research is queued. New opportunities can be cited after they are published to the catalogue.",
    };
  },
  schedule: (task) => {
    after(task);
  },
});

export async function POST(request: NextRequest) {
  return handler(request);
}
