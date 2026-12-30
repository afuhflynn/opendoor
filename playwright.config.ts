import { defineConfig } from "@playwright/test";
import { assertLocalUrl, e2eSkipReason } from "./tests/e2e/env";

const enabled = e2eSkipReason() === undefined;
const baseURL = enabled
  ? assertLocalUrl("E2E_BASE_URL", process.env.E2E_BASE_URL ?? "").origin
  : "http://localhost:3000";

if (enabled) {
  assertLocalUrl("E2E_CONVEX_URL", process.env.E2E_CONVEX_URL ?? "");
}

const url = new URL(baseURL);
const hostname = url.hostname.replace("[", "").replace("]", "");
const executablePath = process.env.E2E_CHROMIUM_EXECUTABLE || undefined;

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/*.spec.ts",
  outputDir: "./test-results",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 20_000 },
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: {
    baseURL,
    browserName: "chromium",
    trace: "off",
    screenshot: "only-on-failure",
    launchOptions: { executablePath },
  },
  webServer: enabled
    ? {
        command: `node node_modules/next/dist/bin/next dev -p ${url.port || "3000"} -H ${hostname}`,
        url: `${baseURL}/sign-in`,
        reuseExistingServer: true,
        timeout: 120_000,
      }
    : undefined,
});
