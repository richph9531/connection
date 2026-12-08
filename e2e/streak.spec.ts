import { expect, test } from "@playwright/test";
import { todayIn } from "../src/lib/dates";
import { addDays } from "../src/lib/streak/streak";
import { joinAsNewMember, navTo } from "./helpers";
import { addCheckIn, countMilestonePosts, joinWithStartDate } from "./streak-helpers";

const TIME_ZONE = "Africa/Johannesburg";

test.use({ viewport: { width: 375, height: 812 }, timezoneId: TIME_ZONE });

test("a member sees their streak, calendar and can share a milestone", async ({ page }, testInfo) => {
  const today = todayIn(TIME_ZONE);
  const displayName = await joinWithStartDate(page, addDays(today, -8), TIME_ZONE);
  const cleanDay = addDays(today, -1);
  const freshStartDay = addDays(today, -10);
  addCheckIn(displayName, cleanDay, true);
  addCheckIn(displayName, freshStartDay, false);

  await navTo(page, "Progress");
  await expect(page.getByRole("heading", { name: "Your progress" })).toBeVisible();
  await expect(page.getByTestId("current-streak")).toHaveText("8 days");
  await expect(page.getByTestId("best-streak")).toHaveText("8 days");
  await expect(page.getByText("6 days to your 14-day milestone.")).toBeVisible();
  await expect(page.locator('[data-milestone="7"]')).toHaveAttribute("data-reached", "true");
  await expect(page.locator('[data-milestone="14"]')).toHaveAttribute("data-reached", "false");
  await expect(page.getByRole("heading", { name: "You reached 7 days!" })).toBeVisible();

  const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(pageWidth).toBeLessThanOrEqual(375);
  await page.screenshot({ path: testInfo.outputPath("streak-375.png"), fullPage: true });

  await page.goto(`/streak?month=${cleanDay.slice(0, 7)}`);
  await expect(page.locator(`[data-date="${cleanDay}"]`)).toHaveAttribute("data-status", "clean");
  await page.goto(`/streak?month=${freshStartDay.slice(0, 7)}`);
  await expect(page.locator(`[data-date="${freshStartDay}"]`)).toHaveAttribute("data-status", "fresh-start");

  await page.goto("/streak");
  await page.getByLabel("Your message").fill("Seven days today. Thank you all!");
  await page.getByRole("button", { name: "Share with the community" }).click();
  await expect(page.getByText("You shared this with the community.")).toBeVisible();
  expect(countMilestonePosts(displayName, 7)).toBe(1);

  await page.reload();
  await expect(page.getByText("You shared this with the community.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Share with the community" })).toHaveCount(0);
});

test("a member can say 'not now' to sharing a milestone", async ({ page }) => {
  const today = todayIn(TIME_ZONE);
  const displayName = await joinWithStartDate(page, addDays(today, -1), TIME_ZONE);
  await page.goto("/streak");
  await expect(page.getByTestId("current-streak")).toHaveText("1 day");
  await expect(page.getByRole("heading", { name: "You reached 1 day!" })).toBeVisible();
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(page.getByTestId("milestone-card")).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("milestone-card")).toHaveCount(0);
  expect(countMilestonePosts(displayName, 1)).toBe(0);
});

test("a new member on day one gets an encouraging start", async ({ page }) => {
  await joinAsNewMember(page);
  await page.goto("/streak");
  await expect(page.getByTestId("current-streak")).toHaveText("0 days");
  await expect(page.getByTestId("journey-days")).toHaveText("0 days");
  await expect(page.getByText("Day one. Welcome.")).toBeVisible();
  await expect(page.getByText("Your new streak starts tomorrow.")).toBeVisible();
  await expect(page.getByTestId("milestone-card")).toHaveCount(0);
  await expect(page.getByText("1 day to your first milestone.")).toBeVisible();
});

test("a member sees their journey, best streak, history and badges", async ({ page }) => {
  const today = todayIn(TIME_ZONE);
  await joinWithStartDate(page, addDays(today, -30), TIME_ZONE, addDays(today, -10));
  await page.goto("/streak");
  await expect(page.getByTestId("journey-days")).toHaveText("30 days");
  await expect(page.getByTestId("current-streak")).toHaveText("10 days");
  await expect(page.getByTestId("best-streak")).toHaveText("19 days");
  await expect(page.getByTestId("beat-best").getByRole("progressbar")).toHaveAccessibleName(
    "Progress toward beating your best streak",
  );
  await expect(page.getByTestId("beat-best")).toContainText("10 days to beat 19");
  const history = page.getByRole("list", { name: "Streaks, oldest first" });
  await expect(history.getByRole("listitem")).toHaveCount(2);
  await expect(history.getByRole("listitem").last()).toContainText("(current)");
  await expect(page.locator('[data-badge="journey-30"]')).toHaveAttribute("data-earned", "true");
  await expect(page.locator('[data-badge="journey-365"]')).toHaveAttribute("data-earned", "false");
  // A fall more than a week ago keeps the usual order: journey, current, best.
  await expect(page.getByTestId("fresh-start")).toHaveCount(0);
  const current = await page.getByTestId("current-streak").boundingBox();
  const best = await page.getByTestId("best-streak").boundingBox();
  expect(current!.y).toBeLessThan(best!.y);
  const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(pageWidth).toBeLessThanOrEqual(375);
});

test("after a fall the page leads with the journey and best streak, and badges stay", async ({ page }) => {
  const today = todayIn(TIME_ZONE);
  const displayName = await joinWithStartDate(page, addDays(today, -30), TIME_ZONE);
  addCheckIn(displayName, today, false);
  await page.goto("/streak");
  await expect(page.getByTestId("fresh-start")).toContainText("Your journey is 30 days. A fresh start is part of it.");
  await expect(page.getByTestId("journey-days")).toHaveText("30 days");
  await expect(page.getByTestId("current-streak")).toHaveText("0 days");
  await expect(page.getByTestId("best-streak")).toHaveText("29 days");
  const current = await page.getByTestId("current-streak").boundingBox();
  const best = await page.getByTestId("best-streak").boundingBox();
  expect(best!.y).toBeLessThan(current!.y);
  await expect(page.locator('[data-badge="journey-30"]')).toHaveAttribute("data-earned", "true");
  await expect(page.getByText(/\b(lost|failed|reset)\b/i)).toHaveCount(0);
});
