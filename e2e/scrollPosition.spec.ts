import { expect, test, type Page } from "@playwright/test";
import { makeProfile, makeStatus } from "./apiFixtures";
import { installStrictApiRoutes } from "./mockApiRouter";

const readScrollY = (page: Page) => page.evaluate(() => window.scrollY);

async function scrollToBottom(page: Page): Promise<number> {
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const scrollY = await readScrollY(page);
  expect(scrollY).toBeGreaterThan(200);
  return scrollY;
}

test.use({ viewport: { width: 360, height: 640 } });

test("lưu hồ sơ bếp ở cuối trang K02 thì màn gợi ý mở từ đầu trang", async ({
  page,
}) => {
  await installStrictApiRoutes(page, { hasKitchenProfile: false });
  let isSaved = false;
  await page.route("**/api/v1/kitchen/status", (route) =>
    route.fulfill({ json: makeStatus(isSaved) }),
  );
  await page.route("**/api/v1/kitchen/profile", (route) => {
    if (route.request().method() === "PUT") isSaved = true;
    return route.fulfill({ json: makeProfile(isSaved) });
  });

  await page.goto("/onboarding");
  const saveButton = page.getByRole("button", { name: "Lưu & Xem gợi ý món" });
  await expect(saveButton).toBeVisible();
  await scrollToBottom(page);
  await saveButton.click();

  await expect(page).toHaveURL(/\/planned-dishes$/);
  await expect(
    page.getByRole("button", { name: /Thêm vào Món sắp nấu:/i }).first(),
  ).toBeAttached();
  expect(await readScrollY(page)).toBe(0);
});

test("bấm Quay lại của trình duyệt thì về đúng chỗ đang xem", async ({
  page,
}) => {
  await installStrictApiRoutes(page, { hasKitchenProfile: true });
  await page.goto("/today");
  await expect(
    page.getByRole("button", { name: /Cho vào mâm/i }).last(),
  ).toBeVisible();
  const scrollY = await scrollToBottom(page);

  await page.locator('nav a[href="/pantry"]:visible').click();
  await expect(page).toHaveURL(/\/pantry$/);
  await expect.poll(() => readScrollY(page)).toBe(0);

  await page.goBack();
  await expect(page).toHaveURL(/\/today$/);
  await expect.poll(() => readScrollY(page)).toBe(scrollY);
});
