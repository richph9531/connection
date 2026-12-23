import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 375, height: 812 } });

test("breathing timer runs, pauses, resets and meets WCAG at 375px", async ({ page }) => {
  await page.goto("/help");
  await page.waitForLoadState("networkidle");

  const start = page.getByRole("button", { name: "Start" });
  await expect(start).toBeVisible();
  const box = await start.boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);
  await expect(page.getByTestId("breathing-remaining")).toHaveText("1:00");

  // The tips are the only list in the urge section, and they stay visible in every timer state.
  const urge = page.getByRole("region", { name: "If you are struggling with an urge" });
  const tip = urge.getByText("Urges rise and fall like a wave. You can ride this one out.");
  await expect(urge.getByRole("list")).toHaveCount(1);
  await expect(urge.getByRole("listitem")).toHaveCount(3);
  await expect(tip).toBeVisible();
  await expect(tip).toHaveCSS("text-align", "left");
  // Only the heading and the card: no guidance text sits outside the card.
  await expect(urge.locator(":scope > *")).toHaveCount(2);
  await expect(urge.locator(":scope > h2 + div").getByRole("listitem")).toHaveCount(3);

  await start.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("breathing-phase")).toHaveText("Breathe in");
  await expect(page.getByTestId("breathing-remaining")).not.toHaveText("1:00", { timeout: 3000 });

  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(violations.map((v) => v.id)).toEqual([]);

  await expect(tip).toBeVisible();

  await page.getByRole("button", { name: "Pause" }).click();
  await expect(tip).toBeVisible();
  const frozen = await page.getByTestId("breathing-remaining").textContent();
  await page.waitForTimeout(1500);
  await expect(page.getByTestId("breathing-remaining")).toHaveText(frozen!);
  await page.getByRole("button", { name: "Resume" }).click();
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();

  await page.getByRole("button", { name: "Reset" }).click();
  await expect(page.getByRole("button", { name: "Start" })).toBeVisible();
  await expect(page.getByTestId("breathing-remaining")).toHaveText("1:00");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("breathing timer completes with an encouraging message", async ({ page }) => {
  await page.goto("/help");
  await page.waitForLoadState("networkidle");
  await page.clock.install();
  await page.getByRole("button", { name: "Start" }).click();
  await page.clock.runFor(61_000);
  await expect(page.getByText("Well done — you rode out a full minute.")).toBeVisible();
  await expect(page.getByText("Urges rise and fall like a wave. You can ride this one out.")).toBeVisible();
  await page.getByRole("button", { name: "Go again" }).click();
  await expect(page.getByTestId("breathing-phase")).toHaveText("Breathe in");
});

test("breathing timer respects reduced motion and announces politely", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/help");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Start" }).click();
  const circle = page.getByTestId("breathing-circle");
  await expect(circle).toHaveCSS("transition-property", "none");
  const live = page.locator('p[role="status"][aria-live="polite"]');
  await expect(live).toHaveText("Breathe in");
});
