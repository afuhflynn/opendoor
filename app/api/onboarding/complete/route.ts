import { type NextRequest, NextResponse } from "next/server";
import { api } from "@/convex/_generated/api";
import { inngest } from "@/inngest/client";
import { authServer } from "@/lib/auth-server";
import { profileDraftSchema } from "@/lib/contracts/profile";
import { clampBoundedProfileStrings } from "@/lib/text";

export async function POST(request: NextRequest) {
  if (!authServer) {
    return NextResponse.json({ error: "AUTH_NOT_CONFIGURED" }, { status: 503 });
  }

  const token = await authServer.getToken().catch(() => null);
  if (!token) {
    return NextResponse.json(
      { error: "NOT_AUTHENTICATED", message: "Authentication required." },
      { status: 401 },
    );
  }

  const rawBody = await request.json().catch(() => null);
  // Never block completion on over-long single-line fields: smart-slice them
  // to their storage limits before validation. Free-form goals are unbounded.
  const body =
    rawBody && typeof rawBody === "object"
      ? clampBoundedProfileStrings(rawBody as Record<string, unknown>)
      : rawBody;
  const parsed = profileDraftSchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const fieldPath = issue?.path?.join(".") || "form";
    return NextResponse.json(
      {
        error: "INVALID_INPUT",
        message: issue
          ? `${fieldPath}: ${issue.message}`
          : "Invalid profile data.",
      },
      { status: 400 },
    );
  }

  const result = await authServer.fetchAuthMutation(
    api.profiles.completeOnboarding,
    {
      ...parsed.data,
      headline: parsed.data.headline || undefined,
      dateOfBirth: parsed.data.dateOfBirth || undefined,
      institution: parsed.data.institution || undefined,
    },
  );

  // Emit follow-up events (best-effort; profile completion already persisted).
  try {
    const user = await authServer.fetchAuthQuery(api.auth.getCurrentUser, {});
    const userId = user?._id ? String(user._id) : undefined;
    if (userId) {
      await inngest.send([
        {
          name: "opendoor/onboarding.completed",
          data: {
            userId,
            firstMatchDropAt: result.firstMatchDropAt,
            completedAt: Date.now(),
          },
        },
        {
          name: "opendoor/profile.updated",
          data: {
            userId,
            updatedAt: Date.now(),
          },
        },
      ]);
    }
  } catch (error) {
    console.error("[onboarding] failed to emit onboarding events", error);
  }

  return NextResponse.json(result);
}
