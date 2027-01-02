import { expect, test } from "@playwright/test";

const IGNORED = [
  /favicon/i,
  /Arcjet will use 127\.0\.0\.1/i,
  /Failed to load resource.*ERR_/i, // local dev assets occasionally
  /Convex/i, // unauthenticated local smoke may log Convex connection noise
];

test.describe("demo path console health", () => {
  test("landing and discovery have no unexpected console errors", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(`pageerror:${err.message}`));
    page.on("console", (msg) => {
      if (msg.type() !== "error") return;
      const text = msg.text();
      if (IGNORED.some((re) => re.test(text))) return;
      errors.push(text);
    });

    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /find the doors that are/i }),
    ).toBeVisible();

    await page.goto("/opportunities");
    await expect(
      page.getByRole("heading", {
        name: /find the doors actually open to you/i,
      }),
    ).toBeVisible();

    await page.goto("/sign-in");
    await expect(
      page.getByRole("button", { name: "Sign in", exact: true }),
    ).toBeVisible();

    expect(errors, `Unexpected console errors:\n${errors.join("\n")}`).toEqual(
      [],
    );
  });
});
