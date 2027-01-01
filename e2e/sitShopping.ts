import { randomUUID } from "node:crypto";
import { expect, type BrowserContext, type Page } from "@playwright/test";
import {
  shoppingListResponseSchema,
  supplyNeedDtoSchema,
} from "@trinhquocthinh/contracts";
import { createUuidV7 } from "../src/shared/utils/ids/createUuidV7";
import { sitURL } from "./sitSession";

export const itemsPath = "/api/v1/kitchen/shopping-items";
// API từ chối lệnh ghi thiếu Origin; request của Playwright không tự gắn như trình duyệt.
const writeHeaders = { origin: sitURL };
export const runLabel = () => `E2E-T3-${randomUUID()}`;

export async function shoppingItems(context: BrowserContext) {
  const response = await context.request.get(`${sitURL}${itemsPath}`);
  expect(response.status(), "Không đọc được danh sách đi chợ").toBe(200);
  const list = shoppingListResponseSchema.parse(await response.json());
  return [
    ...Object.values(list.toBuy).flat(),
    ...Object.values(list.inStockCheck).flat(),
    ...list.boughtPendingStore,
  ];
}

export async function seedItem(context: BrowserContext, label: string) {
  const response = await context.request.post(`${sitURL}${itemsPath}`, {
    headers: writeHeaders,
    data: {
      clientCommandId: createUuidV7(),
      label,
      sourceKind: "MANUAL",
      aisle: "OTHER",
    },
  });
  expect(response.ok(), "Không tạo được món kiểm thử").toBe(true);
  return supplyNeedDtoSchema.parse(await response.json());
}

export async function cleanup(context: BrowserContext, prefix: string) {
  await context.setOffline(false);
  for (const item of await shoppingItems(context)) {
    // Món đã mua không xóa được (BR-064); chỉ chạy bộ này trên Bếp nhà dành cho kiểm thử.
    if (!item.label.startsWith(prefix) || item.status !== "OPEN") continue;
    const response = await context.request.delete(
      `${sitURL}${itemsPath}/${encodeURIComponent(item.id)}`,
      {
        headers: { ...writeHeaders, "x-client-command-id": createUuidV7() },
      },
    );
    expect(response.ok(), "Không xóa được món kiểm thử").toBe(true);
  }
}

export async function addItem(page: Page, label: string) {
  await page.getByLabel("Đồ cần mua", { exact: true }).fill(label);
  await page
    .getByRole("button", { name: "+ Thêm đồ cần mua", exact: true })
    .click();
  await expect(page.getByText(label, { exact: true })).toBeVisible();
}
