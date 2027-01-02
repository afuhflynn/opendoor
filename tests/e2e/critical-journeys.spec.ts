import { expect, test } from "@playwright/test";

/**
 * Critical P7 demo journeys (BUILD_PLAN/TODO).
 *
 * These require a running app connected to a seeded Convex dev deployment and a
 * verified demo account. They are skipped unless explicit E2E credentials are
 * provided to avoid flaky false-red runs in environments without live auth.
 */
const email = process.env.E2E_AUTH_EMAIL;
const password = process.env.E2E_AUTH_PASSWORD;
const hasAuth = Boolean(email && password);

test.describe("critical journeys (authenticated)", () => {
  test.skip(!hasAuth, "Set E2E_AUTH_EMAIL and E2E_AUTH_PASSWORD to run.");

  test("onboarding -> handoff -> dashboard 24h card", async ({ page }) => {
    const e = email ?? "";
    const p = password ?? "";
    await page.goto("/sign-in");
    await page.getByLabel("Email").fill(e);
    await page.getByLabel("Password", { exact: true }).fill(p);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/(dashboard|onboarding)/);
    // Full onboarding completion is account-state dependent; this smoke checks the
    // authenticated entry path and match-drop/dashboard surface.
    await page.goto("/dashboard");
    await expect(page.getByText(/match drop/i)).toBeVisible();
  });

  test("browse -> save -> apply path is reachable", async ({ page }) => {
    const e = email ?? "";
    const p = password ?? "";
    await page.goto("/sign-in");
    await page.getByLabel("Email").fill(e);
    await page.getByLabel("Password", { exact: true }).fill(p);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.goto("/opportunities");
    await expect(
      page.getByRole("heading", {
        name: /find the doors actually open to you/i,
      }),
    ).toBeVisible();
    await page.goto("/applications");
    await expect(page).toHaveURL(/\/applications/);
  });
});
