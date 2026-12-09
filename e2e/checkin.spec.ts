import { expect, test } from "@playwright/test";
import { joinWithRecoveryStart } from "./checkin-helpers";
import { joinAsNewMember, navTo } from "./helpers";

test.use({ viewport: { width: 375, height: 812 }, timezoneId: "UTC" });

test("a member checks in, edits it, sees history and a hard day keeps the journey going", async ({ page }) => {
  await joinWithRecoveryStart(page, 20);
  await expect(page.getByRole("heading", { name: "Daily check-in" })).toBeVisible();

  await page.getByText("Yes", { exact: true }).click();
  await page.getByRole("radio", { name: "Good", exact: true }).check({ force: true });
  await page.getByLabel("Urge level").fill("3");
  await page.getByText("Stress", { exact: true }).click();
  await page.getByText("Late-night phone", { exact: true }).click();
  await page.getByLabel("Private note").fill("Went for a walk instead.");
  await expect(page.getByLabel("Share with my accountability partner")).toBeChecked();
  await page.mouse.move(0, 0);
  await page.screenshot({ path: "test-results/checkin-375.png", fullPage: true, animations: "disabled" });
  await page.getByRole("button", { name: "Save check-in" }).click();
  await expect(page.getByRole("status")).toContainText("Check-in saved");
  await expect(page.getByRole("button", { name: "Update check-in" })).toBeVisible();

  // The saved values come back after a reload, ready to edit.
  await page.reload();
  await expect(page.getByLabel("Urge level")).toHaveValue("3");
  await expect(page.getByRole("radio", { name: "Good", exact: true })).toBeChecked();
  await expect(page.getByLabel("Private note")).toHaveValue("Went for a walk instead.");

  // Edit today's check-in: a hard day gets a compassionate message and starts a new streak tomorrow.
  await page.getByText("No", { exact: true }).click();
  await page.getByLabel("Share with my accountability partner").uncheck();
  await page.getByRole("button", { name: "Update check-in" }).click();
  const support = page.getByTestId("relapse-support");
  await expect(support).toContainText("Every day is a fresh start");
  await expect(support.getByRole("status")).toContainText("Your new streak starts tomorrow");
  await expect(support.getByRole("button", { name: "Start a fresh streak from today" })).toHaveCount(0);

  // History list and the per-day detail view.
  await page.getByRole("link", { name: "History" }).click();
  await expect(page.getByRole("heading", { name: "Check-in history" })).toBeVisible();
  const entries = page.getByRole("list", { name: "Your check-ins" }).getByRole("link");
  await expect(entries).toHaveCount(1);
  await expect(entries.first()).toContainText("Hard day");
  await entries.first().click();
  await expect(page.getByTestId("journal-note")).toHaveText("Went for a walk instead.");
  await expect(page.getByText("Late-night phone")).toBeVisible();
  await expect(page.getByText("Shared with partner")).toBeVisible();
  await page.getByRole("link", { name: "Edit today's check-in" }).click();
  await expect(page).toHaveURL(/\/checkin$/);

  // The hard day starts a new streak but never moves the journey start.
  await navTo(page, "Progress");
  await expect(page.getByTestId("journey-days")).toHaveText("20 days");
  await expect(page.getByTestId("current-streak")).toHaveText("0 days");
  await expect(page.getByTestId("best-streak")).toHaveText("19 days");
  await expect(page.getByTestId("fresh-start")).toContainText("Your journey is 20 days. A fresh start is part of it.");
});

test("check-in pages for other days are not found", async ({ page }) => {
  await joinAsNewMember(page);
  const missing = await page.goto("/checkin/2001-01-01");
  expect(missing?.status()).toBe(404);
  const invalid = await page.goto("/checkin/not-a-date");
  expect(invalid?.status()).toBe(404);
});

test("a form left open from a previous day is not saved onto today", async ({ page }) => {
  await joinAsNewMember(page);
  await page.goto("/checkin");
  await page.getByText("Yes", { exact: true }).click();
  await page.getByRole("radio", { name: "Good", exact: true }).check({ force: true });
  await page.locator('input[name="date"]').evaluate((input: HTMLInputElement) => {
    input.value = "2001-01-01";
  });
  await page.getByRole("button", { name: "Save check-in" }).click();
  await expect(page.getByText(/A new day has started/)).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Save check-in" })).toBeVisible();
});

test("a member adds and removes triggers, and the list stays for later check-ins", async ({ page }) => {
  await joinAsNewMember(page);
  await page.getByText("Yes", { exact: true }).click();
  await page.getByRole("radio", { name: "Good", exact: true }).check({ force: true });

  await page.getByRole("button", { name: "Edit my triggers" }).click();
  await page.getByRole("button", { name: "Remove Conflict" }).click();
  await page.getByLabel("New trigger").fill("Social media");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByLabel("New trigger").fill("social MEDIA");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByText("That trigger is already on your list.")).toBeVisible();
  await page.getByText("Late-night phone").scrollIntoViewIfNeeded();
  await page.screenshot({ path: "test-results/custom-triggers-editing.png" });
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.getByLabel("Social media")).toBeChecked();
  await page.screenshot({ path: "test-results/custom-triggers.png", fullPage: true });

  await page.getByRole("button", { name: "Save check-in" }).click();
  await expect(page.getByRole("status")).toContainText("Check-in saved");

  await page.reload();
  await expect(page.getByLabel("Social media")).toBeChecked();
  await expect(page.getByText("Conflict", { exact: true })).toHaveCount(0);
  await expect(page.getByLabel("Stress")).not.toBeChecked();

  await page.getByRole("link", { name: "History" }).click();
  await page.getByRole("list", { name: "Your check-ins" }).getByRole("link").first().click();
  await expect(page.getByText("Social media")).toBeVisible();
});

test("saving from an older tab does not undo trigger list changes", async ({ page, context }) => {
  await joinAsNewMember(page);
  const older = await context.newPage();
  await older.goto("/checkin");

  await page.getByText("Yes", { exact: true }).click();
  await page.getByRole("radio", { name: "Good", exact: true }).check({ force: true });
  await page.getByRole("button", { name: "Edit my triggers" }).click();
  await page.getByRole("button", { name: "Remove Boredom" }).click();
  await page.getByRole("button", { name: "Save check-in" }).click();
  await expect(page.getByRole("status")).toContainText("Check-in saved");

  await older.getByText("No", { exact: true }).click();
  await older.getByLabel("A bit low").check({ force: true });
  await older.getByRole("button", { name: "Save check-in" }).click();
  await expect(older.getByText("Check-in saved", { exact: false })).toBeVisible();

  await page.reload();
  await expect(page.getByText("Boredom", { exact: true })).toHaveCount(0);
});

test("a half-filled check-in survives leaving the page and refreshing, with heart idols", async ({ page }) => {
  await joinAsNewMember(page);
  await page.getByText("No", { exact: true }).click();
  await page.getByLabel("A bit low").check({ force: true });
  await page.getByText("Boredom", { exact: true }).click();
  await page.getByText("Self-pity", { exact: true }).click();
  await page.getByText("Comfort", { exact: true }).click();
  await page.getByLabel("Private note").fill("Halfway through");

  await page.getByRole("link", { name: "History" }).click();
  await expect(page.getByRole("heading", { name: "Check-in history" })).toBeVisible();
  await page.goBack();
  await expect(page.getByLabel("Private note")).toHaveValue("Halfway through");
  await page.reload();
  await expect(page.getByLabel("Private note")).toHaveValue("Halfway through");
  await expect(page.getByLabel("Self-pity")).toBeChecked();
  await expect(page.getByLabel("Comfort")).toBeChecked();
  await expect(page.getByLabel("Boredom")).toBeChecked();
  await expect(page.getByLabel("No", { exact: true })).toBeChecked();
  // Full-page captures draw the sticky save button mid-page; pin it to the end for the screenshot.
  await page.addStyleTag({ content: "button[type=submit] { position: static !important; }" });
  await page.screenshot({ path: "test-results/heart-idols.png", fullPage: true });

  await page.getByRole("button", { name: "Save check-in" }).click();
  await expect(page.getByText("Check-in saved", { exact: false })).toBeVisible();
  await page.getByRole("link", { name: "History" }).click();
  await page.getByRole("list", { name: "Your check-ins" }).getByRole("link").first().click();
  await expect(page.getByText("Self-pity")).toBeVisible();
  await expect(page.getByText("Comfort")).toBeVisible();

  await page.goto("/checkin");
  await page.getByLabel("Private note").fill("Changed my mind");
  await page.reload();
  await expect(page.getByLabel("Private note")).toHaveValue("Changed my mind");
  await page.getByRole("button", { name: "Update check-in" }).click();
  await expect(page.getByText("Check-in saved", { exact: false })).toBeVisible();
  const stored = await page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.includes("checkin-draft")));
  expect(stored).toEqual([]);
});
