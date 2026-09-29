import { expect, test } from "@playwright/test";

import { deleteIssuesByTitle } from "./helpers/cleanup";
import { signInAsTestUser } from "./helpers/session";

// Titles of issues created by the current test, deleted afterwards even if the test fails,
// so runs don't leave "E2E board test" issues on the seeded board.
let createdTitles: string[] = [];
test.afterEach(async () => {
  await deleteIssuesByTitle(createdTitles);
  createdTitles = [];
});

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

  // Scoped to nav: an unscoped "Board" match also catches issue titles containing the word
  // (substring match), and gets ambiguous once enough of those exist.
  await nav.getByRole("link", { name: "Board" }).click();
  await expect(page).toHaveURL(/\/board$/);
  await expect(page.getByRole("heading", { name: "Board", level: 1 })).toBeVisible();
});

test("creates an issue, moves it on the board, and opens it in the detail panel", async ({ page, context, baseURL }) => {
  await signInAsTestUser(context, baseURL!);
  await page.goto("/issues");

  const title = `E2E board test ${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  createdTitles.push(title);
  await page.getByRole("button", { name: "New issue", exact: true }).first().click();
  await page.locator("#new-issue-title").fill(title);
  await page.keyboard.press("Control+Enter");

  // New issues default to Backlog; find it by its title link and read the identifier off the href
  // rather than parsing the toast, since the href is what the app itself uses to address it.
  const row = page.getByRole("link", { name: title });
  await expect(row).toBeVisible();
  const href = await row.getAttribute("href");
  const identifier = new URL(href!, baseURL).searchParams.get("issue")!;

  await page.goto("/board");
  const card = page.getByRole("button", { name: new RegExp(`^${identifier}:`) });
  await expect(card).toBeVisible();

  // dnd-kit's PointerSensor needs real incremental pointermove events past its activation
  // distance — Playwright's one-shot dragTo() doesn't generate enough of them to start the drag.
  const todoColumn = page.getByRole("region", { name: /^Todo,/ });
  const cardBox = (await card.boundingBox())!;
  const columnBox = (await todoColumn.boundingBox())!;
  const startX = cardBox.x + cardBox.width / 2;
  const startY = cardBox.y + cardBox.height / 2;
  const endX = columnBox.x + columnBox.width / 2;
  const endY = columnBox.y + 60;

  await page.mouse.move(startX, startY);
  await page.mouse.down();
  const steps = 12;
  for (let step = 1; step <= steps; step++) {
    await page.mouse.move(startX + ((endX - startX) * step) / steps, startY + ((endY - startY) * step) / steps, {
      steps: 3,
    });
    await page.waitForTimeout(30);
  }
  await page.waitForTimeout(150);

  // The drop fires an optimistic update immediately, then a Server Action persists it in the
  // background — wait for that specific round trip to finish before reloading, or the reload
  // can race ahead of it and the page would (correctly) show the pre-drag state.
  const persisted = page.waitForResponse((response) => response.request().method() === "POST" && response.ok());
  await page.mouse.up();
  await persisted;

  // Persisted server-side, not just the optimistic layer: reload and it is still in Todo.
  await page.reload();
  const movedCard = page
    .getByRole("region", { name: /^Todo,/ })
    .getByRole("button", { name: new RegExp(`^${identifier}:`) });
  await expect(movedCard).toBeVisible();

  await movedCard.click();
  await expect(page).toHaveURL(new RegExp(`\\?issue=${identifier}$`));
  await expect(page.getByRole("textbox", { name: "Issue title" })).toHaveValue(title);
});
