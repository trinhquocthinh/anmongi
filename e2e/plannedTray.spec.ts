import { expect, test } from "@playwright/test";
import { installStrictApiRoutes } from "./mockApiRouter";

test("khay Món sắp nấu ở Chữ lớn bám sát đáy khung nhìn và không che nút thêm cuối trang", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 360, height: 640 },
  });
  const page = await context.newPage();
  await page.addInitScript(() =>
    window.localStorage.setItem("anmongi.largeText", "1"),
  );
  await installStrictApiRoutes(page, { hasKitchenProfile: true });

  try {
    await page.goto("/planned-dishes");
    const trayButton = page.getByRole("button", {
      name: /Món sắp nấu · Bấm để quản lý/i,
    });
    const lastAddButton = page
      .getByRole("button", { name: /Thêm vào Món sắp nấu:/i })
      .last();

    await expect(trayButton).toBeVisible();
    await expect(lastAddButton).toBeVisible();

    const trayBox = await trayButton.boundingBox();
    expect(trayBox).not.toBeNull();
    const distanceFromBottom = 640 - (trayBox!.y + trayBox!.height);
    expect(
      distanceFromBottom,
      "đáy khay Món sắp nấu cách đáy khung nhìn <= 24px",
    ).toBeLessThanOrEqual(24);

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const lastAddBox = await lastAddButton.boundingBox();
    const trayBoxAfterScroll = await trayButton.boundingBox();
    expect(lastAddBox).not.toBeNull();
    expect(trayBoxAfterScroll).not.toBeNull();
    expect(
      lastAddBox!.y + lastAddBox!.height,
      "nút Thêm cuối cùng nằm hoàn toàn phía trên mép trên của khay",
    ).toBeLessThanOrEqual(trayBoxAfterScroll!.y);
  } finally {
    await context.close();
  }
});
