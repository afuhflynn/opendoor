import { existsSync } from "node:fs";

const required = ["E2E_BASE_URL", "E2E_CONVEX_URL", "E2E_CONVEX_LOG"] as const;

export function e2eSkipReason(): string | undefined {
  const missing = required.filter((name) => !process.env[name]?.trim());
  if (missing.length > 0) {
    return `Skipped: set ${missing.join(", ")} to run against a local development environment.`;
  }
  if (!existsSync(process.env.E2E_CONVEX_LOG ?? "")) {
    return "Skipped: E2E_CONVEX_LOG does not point to an existing local Convex log file.";
  }
  return undefined;
}

export function assertLocalUrl(name: string, value: string): URL {
  const url = new URL(value);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
  ) {
    throw new Error(
      `${name} must be a localhost URL. End-to-end tests create accounts and data.`,
    );
  }
  return url;
}
