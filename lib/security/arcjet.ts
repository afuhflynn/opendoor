import arcjet, {
  detectBot,
  fixedWindow,
  shield,
  slidingWindow,
  tokenBucket,
} from "@arcjet/next";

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

function makeBase() {
  return arcjet({
    key: ARCJET_KEY ?? "ajkey_000000000000000000000000000",
    rules: [shield({ mode }), detectBot({ mode, allow: [...botAllowList] })],
  });
}

export const baseAj = makeBase();

export const chatAj = baseAj.withRule(
  tokenBucket({
    mode,
    characteristics: ["userId"],
    refillRate: 30_000,
    interval: "1h",
    capacity: 60_000,
  }),
);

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

export function getArcjetMode() {
  return mode;
}

export function assertArcjetConfiguredForProduction() {
  if (isProd && !ARCJET_KEY) {
    throw new Error("ARCJET_KEY is required in production");
  }
}
