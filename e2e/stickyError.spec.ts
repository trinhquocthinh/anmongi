import { expect, test } from "@playwright/test";
import { installStrictApiRoutes } from "./mockApiRouter";

test("hiển thị câu báo lỗi trong khung nhìn khi cuộn giữa trang /planned-dishes trên Mobile", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 360, height: 800 },
  });
  const page = await context.newPage();
  await installStrictApiRoutes(page, { hasKitchenProfile: true });
  // Chặn POST thêm món để tạo lỗi mạng khi người dùng đang cuộn ở gợi ý phía dưới
  await page.route("**/api/v1/kitchen/planned-dishes", async (route) => {
    if (route.request().method() === "POST") {
      await route.abort();
      return;
    }
    await route.fallback();
  });

  try {
    await page.goto("/planned-dishes");
    const addButtons = page.getByRole("button", {
      name: /Thêm vào Món sắp nấu:/i,
    });
    const lastAddButton = addButtons.last();
    await expect(lastAddButton).toBeVisible();
    await lastAddButton.scrollIntoViewIfNeeded();
    // Cuộn thêm xuống dưới để đỉnh trang (nơi banner lỗi tĩnh nằm) ra hẳn khỏi khung nhìn
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await lastAddButton.click();

    const alert = page.getByRole("alert").first();
    await expect(alert).toBeVisible();
    await expect(alert).toBeInViewport();
  } finally {
    await context.close();
  }
});

for (const isLargeText of [false, true]) {
  test(`hiển thị câu báo lỗi không bị che ở trang /today trên Mobile (${isLargeText ? "Chữ lớn" : "thường"})`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 360, height: 640 },
    });
    const page = await context.newPage();
    if (isLargeText) {
      await page.addInitScript(() =>
        window.localStorage.setItem("anmongi.largeText", "1"),
      );
    }
    await installStrictApiRoutes(page, { hasKitchenProfile: true });
    await page.route("**/api/v1/kitchen/planned-dishes", async (route) => {
      if (route.request().method() === "POST") {
        await route.abort();
        return;
      }
      await route.fallback();
    });

    try {
      await page.goto("/today");
      const addButton = page
        .getByRole("button", { name: /Cho vào mâm/i })
        .last();
      await expect(addButton).toBeVisible();
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await addButton.click();

      const alert = page.getByRole("alert").first();
      await expect(alert).toBeInViewport({ ratio: 1 });
      const isOnTop = await alert.evaluate((el) => {
        const box = el.getBoundingClientRect();
        const x = box.left + box.width / 2;
        return [box.top + 1, box.bottom - 1].every((y) =>
          el.contains(document.elementFromPoint(x, y)),
        );
      });
      expect(isOnTop, "câu báo không bị thanh đầu trang che").toBe(true);
    } finally {
      await context.close();
    }
  });
}
