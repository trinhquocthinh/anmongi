import { expect, test, type Page } from "@playwright/test";
import { installStrictApiRoutes } from "./mockApiRouter";
import { PLANNED_ID_1 } from "./apiFixtures";

async function readPendingSwaps(page: Page) {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("anmongi-offline");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      return await new Promise<unknown[]>((resolve, reject) => {
        const request = db
          .transaction("commands")
          .objectStore("commands")
          .getAll();
        request.onsuccess = () =>
          resolve(
            (
              request.result as {
                state: string;
                command: { type: string; payload: unknown };
              }[]
            ).filter(
              (record) =>
                record.state === "PENDING" &&
                record.command.type === "PLANNED_DISH_SWAP",
            ),
          );
        request.onerror = () => reject(request.error);
      });
    } finally {
      db.close();
    }
  });
}

test("Đi chợ: mở đổi món lần đầu offline và giữ PLANNED_DISH_SWAP trên máy", async ({
  page,
  context,
}) => {
  const guard = await installStrictApiRoutes(page, { hasKitchenProfile: true });
  const identified = page.waitForResponse("**/api/v1/me");
  const warmed = page.waitForResponse(
    (response) =>
      response
        .url()
        .includes(`/planned-dishes/${PLANNED_ID_1}/swap-candidates`) &&
      response.ok(),
  );
  await page.goto("/shopping-list");
  await identified;
  const response = await warmed;
  await response.finished();
  await expect(
    page.getByRole("button", { name: "Đổi món", exact: true }),
  ).toBeEnabled();
  await context.setOffline(true);
  await page.getByRole("button", { name: "Đổi món", exact: true }).click();
  const dialog = page.getByRole("dialog", {
    name: "Đổi món Cá kho tộ ngay tại chợ",
  });
  await dialog
    .getByRole("button", { name: "Cá chiên giòn", exact: true })
    .click();
  await dialog
    .getByRole("button", { name: "Đổi sang món này", exact: true })
    .click();
  await expect(dialog).not.toBeVisible();
  await expect
    .poll(() => readPendingSwaps(page))
    .toEqual([
      expect.objectContaining({
        state: "PENDING",
        command: expect.objectContaining({
          type: "PLANNED_DISH_SWAP",
          payload: expect.objectContaining({
            plannedDishId: PLANNED_ID_1,
            replacementDishId: "dish_seed_ca_chien",
          }),
        }),
      }),
    ]);
  guard.assertClean("shopping swap offline");
});
