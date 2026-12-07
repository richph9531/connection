import { expect, test, type Page } from "@playwright/test";
import { PHONE, insertPosts, newPhonePage } from "./feed-helpers";
import { joinAsNewMember, navTo, openMenu } from "./helpers";
import { setRole } from "./moderation-helpers";

test.use(PHONE);

function navLink(page: Page, label: string) {
  return page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: label });
}

test("menu shows red dots for new posts, partner requests and new members", async ({ page, browser }) => {
  const suffix = Date.now().toString(36).slice(-6);
  const ann = `Ann ${suffix}`;
  const ben = `Ben ${suffix}`;

  await joinAsNewMember(page, ann);
  setRole(ann, "moderator");

  const benPage = await newPhonePage(browser);
  await joinAsNewMember(benPage, ben);
  await insertPosts(ben, ["A good day today"]);
  await navTo(benPage, "Partner");
  await benPage.getByLabel("Partner's display name").fill(ann);
  await benPage.getByRole("button", { name: "Send request" }).click();
  await expect(benPage.getByRole("status")).toContainText(`Request sent to ${ann}`);

  await page.goto("/checkin");
  await expect(page.getByRole("button", { name: "Menu" }).getByTestId("new-dot")).toBeVisible();
  await openMenu(page);
  for (const label of ["Partner", "Community", "Moderation"]) {
    await expect(navLink(page, label).getByTestId("new-dot")).toBeVisible();
  }
  await expect(navLink(page, "Progress").getByTestId("new-dot")).toHaveCount(0);
  await page.screenshot({ path: "test-results/nav-dots-phone.png" });

  await navLink(page, "Partner").click();
  await expect(page).toHaveURL(/\/partner/);
  await openMenu(page);
  await expect(navLink(page, "Partner").getByTestId("new-dot")).toHaveCount(0);
});
