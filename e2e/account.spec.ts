import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { countMemberRows, seedMemberContent, seedPastCheckIns, userIdFor } from "./account-helpers";
import { joinAsNewMember, navTo } from "./helpers";
import { todayIn } from "../src/lib/dates";
import { addDays } from "../src/lib/streak/streak";

test.use({ viewport: { width: 375, height: 812 } });

test("help and privacy pages are public and linked from the footer", async ({ page }) => {
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { name: "Privacy", level: 1 })).toBeVisible();
  await expect(page.getByText("No ads, no third-party analytics and no trackers.")).toBeVisible();
  await page.getByRole("contentinfo").getByRole("link", { name: "Get help now" }).click();
  await expect(page.getByRole("heading", { name: "Get help now" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "If you are in danger right now" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Call 0800 567 567" })).toHaveAttribute("href", "tel:0800567567");
  const hasHorizontalScroll = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(hasHorizontalScroll).toBe(false);
});

test("a member can download their data and then delete their account", async ({ browser, page }) => {
  const other = await browser.newPage();
  const { email: otherEmail } = await joinAsNewMember(other);
  seedMemberContent(userIdFor(otherEmail), "someone else's note");
  await other.close();

  const { email, displayName } = await joinAsNewMember(page);
  const userId = userIdFor(email);
  seedMemberContent(userId, "my private note");
  seedPastCheckIns(userId, 1200);

  await navTo(page, "Account");
  await expect(page.getByRole("heading", { name: "Your account", exact: true })).toBeVisible();
  await expect(page.getByText(email)).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download my data" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^connection-export-\d{4}-\d{2}-\d{2}\.json$/);
  const exported = JSON.parse(await readFile((await download.path())!, "utf8"));
  expect(exported.profile.display_name).toBe(displayName);
  expect(exported.format_version).toBe(2);
  expect(exported.recovery.journey_start_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(exported.recovery.current_streak).toBeGreaterThanOrEqual(0);
  expect(exported.profile).not.toHaveProperty("recovery_start_date");
  expect(exported.account.email).toBe(email);
  expect(exported.check_ins).toHaveLength(1201);
  expect(exported.check_ins.at(-1).note).toBe("my private note");
  expect(exported.posts.map((p: { body: string }) => p.body)).toEqual(["Grateful for this group"]);
  expect(exported.comments).toHaveLength(1);
  expect(JSON.stringify(exported)).not.toContain("someone else's note");

  await page.getByRole("button", { name: "Delete my account…" }).click();
  const confirm = page.getByRole("button", { name: "Permanently delete my account" });
  await expect(confirm).toBeDisabled();
  await page.getByRole("button", { name: "Keep my account" }).click();
  await expect(confirm).toHaveCount(0);

  await page.getByRole("button", { name: "Delete my account…" }).click();
  await page.getByLabel("Type DELETE to confirm").fill("DELETE");
  await confirm.click();
  await expect(page).toHaveURL(/\/help\?deleted=1/);
  await expect(page.getByRole("status").filter({ hasText: "Your account has been deleted" })).toBeVisible();
  expect(countMemberRows(userId)).toBe(0);

  await page.goto("/account");
  await expect(page).toHaveURL(/\/login$/);
});

test("the export link needs a signed-in member", async ({ request }) => {
  const response = await request.get("/account/export", { maxRedirects: 0 });
  expect([302, 307, 401]).toContain(response.status());
});

test.describe("recovery dates", () => {
  test.use({ timezoneId: "UTC" });

  test("a member can change their journey dates and see Progress update", async ({ page }) => {
    await joinAsNewMember(page);
    const today = todayIn("UTC");

    await navTo(page, "Account");
    await expect(page.getByRole("heading", { name: "Your recovery journey" })).toBeVisible();
    await expect(page.getByLabel("When did your recovery journey start?")).toHaveValue(today);
    await expect(page.getByLabel("When did you last fall?")).toHaveValue("");

    await page.getByLabel("When did your recovery journey start?").fill(addDays(today, -20));
    await page.getByLabel("When did you last fall?").fill(addDays(today, -5));
    await page.getByRole("button", { name: "Save dates" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Saved. Your Progress page is up to date." })).toBeVisible();

    await navTo(page, "Progress");
    await expect(page.getByTestId("journey-days")).toHaveText("20 days");
    await expect(page.getByTestId("current-streak")).toHaveText("5 days");
    await expect(page.getByTestId("best-streak")).toHaveText("14 days");
  });

  test("invalid dates show a gentle message and save nothing", async ({ page }) => {
    await joinAsNewMember(page);
    const today = todayIn("UTC");
    await navTo(page, "Account");

    await page.getByLabel("When did your recovery journey start?").fill(addDays(today, 3));
    await page.getByRole("button", { name: "Save dates" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "The date can't be in the future." })).toBeVisible();

    await page.getByLabel("When did your recovery journey start?").fill(addDays(today, -2));
    await page.getByLabel("When did you last fall?").fill(addDays(today, -9));
    await page.getByRole("button", { name: "Save dates" }).click();
    await expect(
      page.getByRole("alert").filter({ hasText: "Your last fall can't be before your journey start." }),
    ).toBeVisible();

    await navTo(page, "Progress");
    await expect(page.getByTestId("journey-days")).toHaveText("0 days");
  });
});
