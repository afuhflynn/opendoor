import { type NextRequest, NextResponse } from "next/server";
import { api } from "@/convex/_generated/api";
import { inngest } from "@/inngest/client";
import { authServer } from "@/lib/auth-server";
import { profileDraftSchema } from "@/lib/contracts/profile";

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

  const body = await request.json().catch(() => null);
  const parsed = profileDraftSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Invalid profile data.",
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

  // Emit follow-up event (best-effort; profile completion already persisted).
  try {
    const user = await authServer.fetchAuthQuery(api.auth.getCurrentUser, {});
    const userId = user?._id ? String(user._id) : undefined;
    if (userId) {
      await inngest.send({
        name: "opendoor/onboarding.completed",
        data: {
          userId,
          firstMatchDropAt: result.firstMatchDropAt,
          completedAt: Date.now(),
        },
      });
    }
  } catch (error) {
    console.error("[onboarding] failed to emit onboarding.completed", error);
  }

  return NextResponse.json(result);
}
