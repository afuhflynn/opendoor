import arcjet, {
  detectBot,
  detectPromptInjection,
  fixedWindow,
  shield,
  slidingWindow,
  tokenBucket,
  validateEmail,
} from "@arcjet/next";
import type { NextRequest } from "next/server";
import { arcjetDenyResponse } from "@/lib/security/deny";

const ARCJET_KEY = process.env.ARCJET_KEY;
const isProd = process.env.NODE_ENV === "production";

type ArcjetMode = "LIVE" | "DRY_RUN";

function resolveMode(): ArcjetMode {
  if (process.env.ARCJET_MODE === "LIVE") return "LIVE";
  if (process.env.ARCJET_MODE === "DRY_RUN") return "DRY_RUN";
  return isProd ? "LIVE" : "DRY_RUN";
}

const mode = resolveMode();

const botAllowList = [
  "CATEGORY:SEARCH_ENGINE",
  "CATEGORY:MONITOR",
  "CATEGORY:PREVIEW",
] as const;

export const arcjetEnabled = Boolean(ARCJET_KEY);
let warnedMissingKey = false;

function makeBase() {
  return arcjet({
    key: ARCJET_KEY ?? "ajkey_000000000000000000000000000",
    rules: [shield({ mode }), detectBot({ mode, allow: [...botAllowList] })],
  });
}

export const baseAj = makeBase();

export const chatAj = baseAj
  .withRule(
    tokenBucket({
      mode,
      characteristics: ["userId"],
      refillRate: 30_000,
      interval: "1h",
      capacity: 60_000,
    }),
  )
  .withRule(detectPromptInjection({ mode }));

export const submitUrlAj = baseAj.withRule(
  fixedWindow({
    mode,
    characteristics: ["userId"],
    window: "1h",
    max: 10,
  }),
);

export const authAj = baseAj.withRule(
  slidingWindow({
    mode,
    characteristics: ["ip.src"],
    interval: 600,
    max: 20,
  }),
);

export const signupEmailAj = baseAj
  .withRule(
    slidingWindow({
      mode,
      characteristics: ["ip.src"],
      interval: 600,
      max: 10,
    }),
  )
  .withRule(
    validateEmail({ mode, deny: ["DISPOSABLE", "INVALID", "NO_MX_RECORDS"] }),
  );

export function getArcjetMode() {
  return mode;
}

export function assertArcjetConfiguredForProduction() {
  if (isProd && !ARCJET_KEY) {
    throw new Error("ARCJET_KEY is required in production");
  }
}

type ProtectOptions = {
  userId?: string;
  requested?: number;
  email?: string;
  detectPromptInjectionMessage?: string;
};

type ArcjetDecision = {
  isDenied: () => boolean;
  isErrored?: () => boolean;
  reason: {
    isRateLimit?: () => boolean;
    isBot?: () => boolean;
    isShield?: () => boolean;
    isEmail?: () => boolean;
    isPromptInjection?: () => boolean;
    isSensitiveInfo?: () => boolean;
  };
};

type ArcjetClientLike = {
  // Method syntax is intentionally bivariant: Arcjet's inferred `protect`
  // options differ per rule profile (e.g. required userId characteristic).
  protect(
    req: NextRequest,
    options?: Record<string, unknown>,
  ): Promise<ArcjetDecision>;
};

export async function protectIfConfigured(
  client: ArcjetClientLike,
  req: NextRequest,
  options: ProtectOptions = {},
) {
  if (!arcjetEnabled) {
    if (!warnedMissingKey && !isProd) {
      warnedMissingKey = true;
      console.warn(
        "[arcjet] ARCJET_KEY missing; skipping Arcjet protection in development.",
      );
    }
    if (isProd) {
      throw new Error("ARCJET_KEY is required in production");
    }
    return null;
  }

  const decision = await client.protect(
    req,
    options as Record<string, unknown>,
  );
  if (decision.isDenied()) {
    return arcjetDenyResponse(decision, {
      requestId: req.headers.get("x-request-id") ?? undefined,
    });
  }

  if (decision.isErrored?.()) {
    console.warn("[arcjet] decision error (fail-open)", {
      requestId: req.headers.get("x-request-id"),
      path: req.nextUrl.pathname,
    });
  }

  return null;
}
