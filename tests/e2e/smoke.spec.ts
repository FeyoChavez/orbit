import { expect, test } from "@playwright/test";

import { signInAsTestUser } from "./helpers/session";

test("health endpoint reports ok", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ status: "ok", checks: { database: "ok" } });
});

test("signed-out visitors are sent to the login page", async ({ page }) => {
  await page.goto("/issues");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("button", { name: "Continue with GitHub" })).toBeVisible();
});

test("signed-in users see the app shell", async ({ page, context, baseURL }) => {
  await signInAsTestUser(context, baseURL!);
  await page.goto("/");

  await expect(page).toHaveURL(/\/issues$/);
  const nav = page.getByRole("navigation").or(page.locator("[data-sidebar=sidebar]"));
  for (const item of ["Issues", "Board", "Cycles", "Insights"]) {
    await expect(nav.getByRole("link", { name: item })).toBeVisible();
  }

  await page.getByRole("link", { name: "Board" }).click();
  await expect(page).toHaveURL(/\/board$/);
  await expect(page.getByRole("heading", { name: "Board", level: 1 })).toBeVisible();
});
