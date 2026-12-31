import { mkdir } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { installStrictApiRoutes } from "./mockApiRouter";

const shots = "/private/tmp/claude-501/s/496669359813/scratchpad/shots";

async function addOffline(page: Page, label: string) {
  await page.getByLabel("Đồ cần mua", { exact: true }).fill(label);
  await page
    .getByRole("button", { name: "+ Thêm đồ cần mua", exact: true })
    .click();
  await expect(page.getByText(label, { exact: true })).toBeVisible();
  await expect(
    page.getByText("Chờ gửi", { exact: true }).first(),
  ).toBeVisible();
}

async function screenshot(page: Page, name: string) {
  await mkdir(shots, { recursive: true });
  await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true });
}

async function audit(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
}

for (const viewport of [
  { width: 1280, height: 900, name: "desktop" },
  { width: 390, height: 844, name: "mobile" },
]) {
  test(`offline queue, K09 and K11 — ${viewport.name}`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize(viewport);
    const guard = await installStrictApiRoutes(page, {
      hasKitchenProfile: true,
    });
    const identified = page.waitForResponse("**/api/v1/me");
    await page.goto("/settings");
    await identified;
    await page
      .getByRole("button", { name: "Đăng xuất khỏi anmongi", exact: true })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: "Hủy", exact: true }).click();
    // Chuyển màn trong app: offline chỉ mở lại được màn đã tải.
    await page
      .getByRole("link", { name: "Đi chợ", exact: true })
      .last()
      .click();
    await expect(page.getByLabel("Đồ cần mua", { exact: true })).toBeEnabled();
    await context.setOffline(true);
    await addOffline(page, "Bí đỏ ngoại tuyến");
    await screenshot(page, `shopping-pending-${viewport.name}`);
    await context.setOffline(false);
    await expect(page.getByText("Chờ gửi", { exact: true })).toHaveCount(0);
    await expect(
      page.getByText("Bí đỏ ngoại tuyến", { exact: true }),
    ).toBeVisible();

    await context.setOffline(true);
    await addOffline(page, "Rau chờ xác nhận");
    await page
      .getByRole("link", { name: "Cài đặt", exact: true })
      .last()
      .click();
    await page
      .getByRole("button", { name: "Đăng xuất khỏi anmongi", exact: true })
      .click();
    await expect(page.getByRole("dialog")).toContainText(
      "Vẫn đăng xuất & xóa 1 thao tác",
    );
    await screenshot(page, `logout-pending-${viewport.name}`);
    await audit(page);
    await page.getByRole("button", { name: "Hủy", exact: true }).click();

    await rejectPending(page, context);
    await page.goto("/capture/review");
    await expect(
      page.getByRole("button", { name: "Xác nhận thực hiện lại", exact: true }),
    ).toBeVisible();
    await screenshot(page, `capture-review-${viewport.name}`);
    await audit(page);
    guard.assertClean(viewport.name);
  });
}

async function rejectPending(
  page: Page,
  context: import("@playwright/test").BrowserContext,
) {
  await page.route("**/api/v1/capture-commands", async (route) => {
    const command = route.request().postDataJSON() as {
      clientCommandId: string;
    };
    await route.fulfill({
      status: 200,
      json: {
        clientCommandId: command.clientCommandId,
        status: "REJECTED",
        error: {
          code: "ERR_COMMAND_EXPIRED",
          message: "Lệnh thao tác đã quá cửa sổ đối chiếu 30 ngày.",
        },
      },
    });
  });
  await context.setOffline(false);
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const db = await new Promise<IDBDatabase>((resolve, reject) => {
          const request = indexedDB.open("anmongi-offline");
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
        try {
          return await new Promise<number>((resolve, reject) => {
            const request = db
              .transaction("commands")
              .objectStore("commands")
              .getAll();
            request.onsuccess = () =>
              resolve(
                (request.result as { state: string }[]).filter(
                  (r) => r.state === "REJECTED",
                ).length,
              );
            request.onerror = () => reject(request.error);
          });
        } finally {
          db.close();
        }
      }),
    )
    .toBe(1);
}
