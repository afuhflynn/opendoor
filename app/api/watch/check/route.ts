import { ConvexError } from "convex/values";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { inngest } from "@/inngest/client";
import { authServer } from "@/lib/auth-server";
import { protectIfConfigured, submitUrlAj } from "@/lib/security/arcjet";

const bodySchema = z.object({
  opportunityId: z.string().min(1).max(100).optional(),
});

export async function POST(request: NextRequest) {
  if (!authServer) {
    return NextResponse.json({ error: "AUTH_NOT_CONFIGURED" }, { status: 503 });
  }
  const origin = request.headers.get("origin");
  if (origin) {
    let sameOrigin = false;
    try {
      sameOrigin =
        new URL(origin).host === request.nextUrl.host ||
        origin ===
          new URL(process.env.SITE_URL || request.nextUrl.origin).origin;
    } catch {
      sameOrigin = false;
    }
    if (!sameOrigin) {
      return NextResponse.json({ error: "INVALID_ORIGIN" }, { status: 403 });
    }
  }
  const user = await authServer
    .fetchAuthQuery(api.auth.getCurrentUser, {})
    .catch(() => null);
  if (!user?._id) {
    return NextResponse.json(
      { message: "Sign in to check opportunities." },
      { status: 401 },
    );
  }
  const denied = await protectIfConfigured(submitUrlAj, request, {
    userId: String(user._id),
  });
  if (denied) return denied;

  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid request." }, { status: 400 });
  }
  if ((process.env.WATCH_DRIVER || "inngest") !== "inngest") {
    return NextResponse.json(
      {
        message: "Manual checking is disabled for the configured watch driver.",
      },
      { status: 503 },
    );
  }
  if (!process.env.FIRECRAWL_API_KEY) {
    return NextResponse.json(
      {
        message:
          "Source checking is currently unavailable. Your saved timeline is still available.",
      },
      { status: 503 },
    );
  }
  try {
    const result = await authServer.fetchAuthMutation(api.watch.requestCheck, {
      ...(parsed.data.opportunityId
        ? { opportunityId: parsed.data.opportunityId as Id<"opportunities"> }
        : {}),
    });
    if (result.sources.length === 0) {
      return NextResponse.json({
        queued: 0,
        message: result.skipped
          ? "No sources are ready to check. They may have been checked recently or have no source page."
          : "Save or apply to an opportunity to start watching it.",
      });
    }
    await inngest.send({
      name: "opendoor/watch.refresh",
      data: { sources: result.sources },
    });
    return NextResponse.json(
      {
        queued: result.sources.length,
        message:
          "Checking " +
          result.sources.length +
          (result.sources.length === 1 ? " source." : " sources."),
      },
      { status: 202 },
    );
  } catch (error) {
    if (error instanceof ConvexError) {
      const data = error.data as { code?: string; message?: string };
      return NextResponse.json(
        { message: data?.message ?? "Could not check sources." },
        { status: data?.code === "RATE_LIMITED" ? 429 : 403 },
      );
    }
    return NextResponse.json(
      { message: "Could not queue the check. Please try again later." },
      { status: 503 },
    );
  }
}
