import { expect, test } from "@playwright/test";

test("unauthenticated request to /dashboard redirects to /login", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Student Login" })).toBeVisible();
});
