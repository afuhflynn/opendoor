import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { api } from "@/convex/_generated/api";
import { inngest } from "@/inngest/client";
import { authServer } from "@/lib/auth-server";
import { EVENT_NAMES } from "@/lib/contracts/events";
import { inspectHttpUrl } from "@/lib/research/ssrf";
import { protectIfConfigured, submitUrlAj } from "@/lib/security/arcjet";

const submitBodySchema = z.object({
  url: z.string().trim().min(1, "Paste an opportunity URL.").max(2048),
});

export async function POST(request: NextRequest) {
  if (!authServer) {
    return NextResponse.json({ error: "AUTH_NOT_CONFIGURED" }, { status: 503 });
  }

  const token = await authServer.getToken().catch(() => null);
  if (!token) {
    return NextResponse.json(
      { error: "NOT_AUTHENTICATED", message: "Sign in to submit a URL." },
      { status: 401 },
    );
  }

  const user = await authServer
    .fetchAuthQuery(api.auth.getCurrentUser, {})
    .catch(() => null);
  const userId = user?._id ? String(user._id) : undefined;
  if (!userId) {
    return NextResponse.json(
      { error: "NOT_AUTHENTICATED", message: "Verified account required." },
      { status: 401 },
    );
  }

  // Arcjet fixed-window per user (10/hour); DRY_RUN in dev without key.
  const denied = await protectIfConfigured(submitUrlAj, request, { userId });
  if (denied) return denied;

  const json = await request.json().catch(() => null);
  const parsed = submitBodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Invalid request body.",
      },
      { status: 400 },
    );
  }

  const safety = inspectHttpUrl(parsed.data.url);
  if (!safety.ok) {
    return NextResponse.json(
      { error: "UNSAFE_URL", message: safety.reason },
      { status: 400 },
    );
  }
  const sourceUrl = safety.url.toString();

  const jobId = await authServer.fetchAuthMutation(api.ingestion.createJob, {
    sourceUrl,
    kind: "url",
  });

  // Best-effort event emission; the job row itself is the durable record.
  try {
    await inngest.send({
      name: EVENT_NAMES.opportunitySubmit,
      data: { jobId: String(jobId), sourceUrl, kind: "url", userId },
    });
  } catch (error) {
    console.error("[submit] failed to emit opportunity.submit", error);
    return NextResponse.json(
      {
        jobId: String(jobId),
        warning:
          "Job created but the workflow queue is unavailable; retry from the queue.",
      },
      { status: 202 },
    );
  }

  return NextResponse.json({ jobId: String(jobId) }, { status: 201 });
}
