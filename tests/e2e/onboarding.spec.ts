import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { ConvexHttpClient } from "convex/browser";
import { api } from "../../convex/_generated/api";
import { e2eSkipReason } from "./env";

const skipReason = e2eSkipReason();

async function verificationCode(email: string): Promise<string> {
  let code = "";
  await expect
    .poll(
      () => {
        const log = readFileSync(process.env.E2E_CONVEX_LOG ?? "", "utf8");
        const position = log.indexOf(email);
        if (position === -1) return false;
        const match = log
          .slice(position, position + 1200)
          .match(/(\d{6}) is your OpenDoor verification code/);
        code = match?.[1] ?? "";
        return code.length === 6;
      },
      {
        message:
          "Local Convex should log a verification code when RESEND_API_KEY is unset",
        timeout: 20_000,
      },
    )
    .toBe(true);
  return code;
}

async function createVerifiedUser(page: Page, baseURL: string) {
  const email = `e2e-${randomUUID()}@example.test`;
  const password = randomBytes(24).toString("base64url");
  const headers = { Origin: new URL(baseURL).origin };

  const signup = await page.request.post("/api/auth/sign-up/email", {
    headers,
    data: { name: "End to End Student", email, password },
  });
  expect(signup.ok(), `Sign-up returned HTTP ${signup.status()}`).toBe(true);

  const verify = await page.request.post("/api/auth/email-otp/verify-email", {
    headers,
    data: { email, otp: await verificationCode(email) },
  });
  expect(
    verify.ok(),
    `Email verification returned HTTP ${verify.status()}`,
  ).toBe(true);

  return { email, password };
}

test.describe("onboarding to 24-hour handoff", () => {
  test.skip(Boolean(skipReason), skipReason ?? "");

  test("redirects signed-out visitors to sign in", async ({ page }) => {
    await page.goto("/onboarding");
    await expect(page).toHaveURL(/\/sign-in\?next=%2Fonboarding/);
    await expect(page.getByLabel("Email")).toBeVisible();
  });

  test("saves a draft, completes onboarding, and opens the dashboard", async ({
    page,
    baseURL,
  }) => {
    if (!baseURL) throw new Error("Playwright baseURL is required.");
    await page.context().route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (
        ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
        url.protocol === "data:" ||
        url.protocol === "blob:"
      ) {
        await route.continue();
      } else {
        await route.abort();
      }
    });

    const user = await createVerifiedUser(page, baseURL);
    await page.context().clearCookies();

    await page.goto("/sign-in?next=/onboarding");
    await page.getByLabel("Email").fill(user.email);
    await page.getByLabel("Password").fill(user.password);
    await page.locator('button[type="submit"]').click();
    await page.waitForURL((url) => url.pathname !== "/sign-in");
    await page.goto("/onboarding");

    const continueButton = page.getByRole("button", {
      name: "Continue",
      exact: true,
    });
    await expect(page.getByLabel("Full name")).toBeVisible();

    // Identity
    await continueButton.click();
    await expect(
      page.getByText("Name is too short", { exact: true }),
    ).toBeVisible();
    await page.getByLabel("Full name").fill("End to End Student");
    await page.getByLabel("Country of residence").fill("Cameroon");
    await page.getByLabel("Nationality").fill("Cameroonian");
    await continueButton.click();

    // Education, then reload to verify the saved draft.
    await expect(page.getByLabel("Field of study")).toBeVisible();
    await page.getByLabel("Education level").selectOption("undergraduate");
    await page.getByLabel("Field of study").fill("Computer Science");
    await continueButton.click();
    await expect(
      page.getByLabel("Years of experience (optional)"),
    ).toBeVisible();

    await page.reload();
    await expect(page.getByLabel("Full name")).toHaveValue(
      "End to End Student",
    );
    await continueButton.click();
    await expect(page.getByLabel("Field of study")).toHaveValue(
      "Computer Science",
    );
    await continueButton.click();

    // Skills
    await page.getByLabel("Years of experience (optional)").fill("1");
    await continueButton.click();

    // Goals
    await page
      .getByLabel("Career goals")
      .fill("Build climate technology and contribute to open source.");
    await continueButton.click();
    await expect(
      page.getByRole("button", { name: "Complete profile" }),
    ).toBeVisible();

    // A temporary server error should leave the user on review and allow retry.
    await page.route(
      "**/api/onboarding/complete",
      async (route) => {
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ message: "Temporary test failure." }),
        });
      },
      { times: 1 },
    );
    const complete = page.getByRole("button", { name: "Complete profile" });
    await complete.click();
    await expect(page.getByText("Temporary test failure.")).toBeVisible();

    const startedAt = Date.now();
    const responsePromise = page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/onboarding/complete") &&
        response.request().method() === "POST",
    );
    await complete.click();
    const response = await responsePromise;
    expect(response.ok()).toBe(true);

    await expect(
      page.getByText("You’re in. Your first match drop lands in 24 hours."),
    ).toBeVisible();
    await expect(
      page.getByText("24-hour handoff", { exact: true }),
    ).toBeVisible();

    // Verify persistence through the authenticated Convex API.
    const tokenResponse = await page.request.get("/api/auth/convex/token");
    expect(tokenResponse.ok()).toBe(true);
    const { token } = (await tokenResponse.json()) as { token?: string };
    if (!token) throw new Error("No Convex token for the signed-in test user.");
    const convex = new ConvexHttpClient(process.env.E2E_CONVEX_URL ?? "");
    convex.setAuth(token);
    const profile = await convex.query(api.profiles.getMine, {});
    expect(profile).toMatchObject({
      displayName: "End to End Student",
      countryOfResidence: "Cameroon",
      fieldOfStudy: "Computer Science",
    });
    const day = 24 * 60 * 60 * 1000;
    expect(profile?.firstMatchDropAt).toBeGreaterThanOrEqual(
      startedAt + day - 60_000,
    );
    expect(profile?.firstMatchDropAt).toBeLessThanOrEqual(
      Date.now() + day + 60_000,
    );
    expect(await convex.query(api.profiles.getMyDraft, {})).toBeNull();

    await page.getByRole("button", { name: "Go to dashboard" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(
      page.getByRole("heading", { name: "Welcome, End." }),
    ).toBeVisible();
  });
});
