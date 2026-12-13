import { expect, test } from "@playwright/test";

test("Login page renders without horizontal overflow across viewports", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Student Login" })).toBeVisible();

  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(hasOverflow).toBe(false);
});
