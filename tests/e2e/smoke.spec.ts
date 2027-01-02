import { expect, test } from "@playwright/test";

test.describe("public smoke", () => {
  test("landing page renders the core CTA", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /find the doors that are/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /build your profile/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /browse opportunities/i }),
    ).toBeVisible();
  });

  test("sign-in page renders auth form", async ({ page }) => {
    await page.goto("/sign-in");
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Sign in", exact: true }),
    ).toBeVisible();
  });

  test("opportunities page renders discovery surface", async ({ page }) => {
    await page.goto("/opportunities");
    await expect(
      page.getByRole("heading", {
        name: /find the doors actually open to you/i,
      }),
    ).toBeVisible();
    await expect(
      page.getByPlaceholder("Search title, organization, field, country…"),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /submit url/i }),
    ).toBeVisible();
  });

  test("protected dashboard redirects anonymous users to sign-in", async ({
    page,
  }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/sign-in\?next=%2Fdashboard/);
    await expect(
      page.getByRole("button", { name: "Sign in", exact: true }),
    ).toBeVisible();
  });
});
