import { expect, test } from "@playwright/test";
import { getMagicLink, joinAsNewMember, openMenu, startJoining, uniqueEmail } from "./helpers";

test("public pages are reachable and protected pages redirect to login", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Connection" })).toBeVisible();
  await page.getByRole("link", { name: "Get help now" }).click();
  await expect(page.getByRole("heading", { name: "Get help now" })).toBeVisible();
  await page.getByRole("link", { name: "Back to Connection" }).click();
  await expect(page.getByRole("heading", { name: "Connection" })).toBeVisible();
  await page.goto("/feed");
  await expect(page).toHaveURL(/\/login$/);
});

test("an invalid invite code is rejected", async ({ page }) => {
  await page.goto("/login?mode=join");
  await page.getByLabel("Invite code").fill("NOT-A-REAL-CODE");
  await page.getByLabel("Email").fill(uniqueEmail());
  await page.getByRole("button", { name: "Join Connection" }).click();
  await expect(page.getByText("That invite code isn't valid")).toBeVisible();
});

test("a new member can join with an invite, onboard and log out", async ({ page }) => {
  const { displayName } = await joinAsNewMember(page);
  await expect(page.getByTestId("display-name")).toHaveText(displayName);
  await expect(page.getByRole("link", { name: "Moderation" })).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Main" })).toBeHidden();
  await openMenu(page);
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/127\.0\.0\.1:3000\/$/);
});

test("a login link works in a different browser from the one that asked for it", async ({ browser, page }) => {
  const { email, displayName } = await joinAsNewMember(page);
  await openMenu(page);
  await page.getByRole("button", { name: "Log out" }).click();
  await fetch(`${process.env.MAILPIT_URL ?? "http://127.0.0.1:54324"}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`, {
    method: "DELETE",
  });
  // Supabase ignores a login request made within a second of the previous email
  // (max_frequency), and the form says "Check your email" either way. So if no
  // email shows up, ask again instead of waiting for one that was never sent.
  let link: string | undefined;
  for (let attempt = 1; !link; attempt++) {
    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Email me a login link" }).click();
    await expect(page.getByRole("status")).toContainText("Check your email");
    try {
      link = await getMagicLink(email, 6_000);
    } catch (error) {
      if (attempt >= 4) throw error;
      await page.waitForTimeout(1_500);
    }
  }

  const otherBrowser = await browser.newContext();
  const other = await otherBrowser.newPage();
  await other.goto(link);
  await expect(other).toHaveURL(/\/checkin/);
  await expect(other.getByTestId("display-name")).toHaveText(displayName);
  await otherBrowser.close();
});

test("onboarding keeps the chosen date and time zone when the name is taken", async ({ browser, page }) => {
  const other = await browser.newPage();
  const { displayName } = await joinAsNewMember(other);
  await other.close();

  await startJoining(page);
  await page.getByLabel("Display name").fill(displayName.toUpperCase());
  await page.getByLabel("When did your recovery journey start?").fill("2026-01-15");
  await page.getByLabel("Your time zone").selectOption("Africa/Johannesburg");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("That name is already taken")).toBeVisible();
  await expect(page.getByLabel("When did your recovery journey start?")).toHaveValue("2026-01-15");
  await expect(page.getByLabel("Your time zone")).toHaveValue("Africa/Johannesburg");

  await page.getByLabel("Display name").fill(`${displayName} 2`);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/checkin/);
});
