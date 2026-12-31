import { type NextRequest, NextResponse } from "next/server";
import { authServer } from "@/lib/auth-server";
import {
  deterministicFollowUps,
  deterministicSummary,
  type OnboardingState,
} from "@/lib/onboarding/flow";

/**
 * Consolidated onboarding AI endpoint.
 * kind = "followups" | "synthesize" | "enrich"
 *
 * The adaptive question engine and profile synthesis are deterministic by
 * design (they must work with no AI key and never invent profile facts).
 * When OPENROUTER_API_KEY is configured these can be upgraded to model output
 * behind the same contract. Profile enrichment performs safe public lookups
 * (GitHub) and degrades gracefully for other networks.
 */
export async function POST(request: NextRequest) {
  if (!authServer) {
    return NextResponse.json({ error: "AUTH_NOT_CONFIGURED" }, { status: 503 });
  }
  const token = await authServer.getToken().catch(() => null);
  if (!token) {
    return NextResponse.json({ error: "NOT_AUTHENTICATED" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    kind?: "followups" | "synthesize" | "enrich";
    state?: OnboardingState;
    urls?: string[];
  } | null;

  if (!body?.kind) {
    return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });
  }

  try {
    if (body.kind === "followups") {
      const state = (body.state ?? {}) as OnboardingState;
      return NextResponse.json({
        questions: deterministicFollowUps(state),
        source: "deterministic",
      });
    }

    if (body.kind === "synthesize") {
      const state = (body.state ?? {}) as OnboardingState;
      return NextResponse.json({
        summary: deterministicSummary(state),
        source: "deterministic",
      });
    }

    if (body.kind === "enrich") {
      const urls = Array.isArray(body.urls) ? body.urls.slice(0, 5) : [];
      const skills = new Set<string>();

      await Promise.all(
        urls.map(async (rawUrl) => {
          try {
            const url = new URL(rawUrl);
            if (url.hostname.replace(/^www\./, "") === "github.com") {
              const user = url.pathname.split("/").filter(Boolean)[0];
              if (!user) return;
              const res = await fetch(
                `https://api.github.com/users/${encodeURIComponent(user)}/repos?per_page=100&sort=updated`,
                {
                  headers: {
                    Accept: "application/vnd.github+json",
                    "User-Agent": "OpenDoor-Onboarding",
                  },
                  signal: AbortSignal.timeout(6000),
                },
              );
              if (!res.ok) return;
              const repos = (await res.json()) as {
                language?: string | null;
                topics?: string[];
              }[];
              const counts = new Map<string, number>();
              for (const repo of repos) {
                if (repo.language) {
                  counts.set(
                    repo.language,
                    (counts.get(repo.language) ?? 0) + 1,
                  );
                }
                for (const topic of repo.topics ?? []) {
                  const label = topic
                    .split("-")
                    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
                    .join(" ");
                  counts.set(label, (counts.get(label) ?? 0) + 1);
                }
              }
              [...counts.entries()]
                .sort((a, b) => b[1] - a[1])
                .slice(0, 8)
                .forEach(([skill]) => {
                  skills.add(skill);
                });
            }
          } catch {
            /* ignore a single bad URL */
          }
        }),
      );

      return NextResponse.json({
        skills: [...skills].slice(0, 12),
        summary: "",
        source: "public-profiles",
      });
    }

    return NextResponse.json({ error: "UNKNOWN_KIND" }, { status: 400 });
  } catch {
    return NextResponse.json(
      { error: "ONBOARDING_AI_FAILED" },
      { status: 500 },
    );
  }
}
