import { expect, test } from "@playwright/test";
import { PHONE } from "./feed-helpers";
import { joinAsNewMember, navTo } from "./helpers";

test.use(PHONE);

test("the menu shows a spinner while the next page loads", async ({ page }) => {
  await joinAsNewMember(page);

  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(
    (url) => url.pathname === "/streak",
    async (route) => {
      if (route.request().headers()["rsc"]) await held;
      await route.continue();
    },
  );

  await navTo(page, "Progress");
  const menu = page.getByRole("button", { name: "Menu" });
  await expect(menu.getByTestId("spinner")).toBeVisible();
  await expect(menu).toHaveAccessibleName(/loading/);
  await page.screenshot({ path: "test-results/nav-spinner-phone.png", clip: { x: 0, y: 0, width: 375, height: 200 } });

  release();
  await expect(page).toHaveURL(/\/streak/);
  await expect(menu.getByTestId("spinner")).toHaveCount(0);
});
