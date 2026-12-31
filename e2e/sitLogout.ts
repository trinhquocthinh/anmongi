import { expect, type Browser, type Page } from "@playwright/test";
import { procurementCaptureCommandSchema } from "@trinhquocthinh/contracts";
import { createUuidV7 } from "../src/shared/utils/ids/createUuidV7";
import { session, signIn } from "./sitSession";
import { runLabel } from "./sitShopping";
import type { QueueRecord } from "../src/shared/offline/indexedDbQueue";

export async function identityB(browser: Browser) {
  const { context, page } = await session(browser, "b");
  try {
    return await signIn(page);
  } finally {
    await context.close();
  }
}

export function dormantRecord(
  accountId: string,
  householdId: string,
): QueueRecord {
  const clientCommandId = createUuidV7();
  const label = runLabel();
  const command = procurementCaptureCommandSchema.parse({
    clientCommandId,
    actorAccountId: accountId,
    householdId,
    domainAppKey: "procurement",
    createdAt: new Date(
      parseInt(clientCommandId.replaceAll("-", "").slice(0, 12), 16),
    ).toISOString(),
    type: "SHOPPING_ITEM_ADD",
    payload: { label, sourceKind: "MANUAL", aisle: "OTHER" },
  });
  // REJECTED không tự xả trước khi hộp thoại đăng xuất mở.
  return {
    accountId,
    command,
    label,
    state: "REJECTED",
    error: { code: "ERR_COMMAND_EXPIRED", message: "Lệnh cần xác nhận lại." },
  };
}

export async function logoutUI(page: Page) {
  await page.getByRole("link", { name: "Cài đặt", exact: true }).last().click();
  await page
    .getByRole("button", { name: "Đăng xuất khỏi anmongi", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const deleted = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === "/api/v1/sessions/current" &&
      r.request().method() === "DELETE",
  );
  await dialog
    .getByRole("button", {
      name: "Vẫn đăng xuất & xóa 1 thao tác",
      exact: true,
    })
    .click();
  expect((await deleted).ok(), "Đăng xuất thất bại").toBe(true);
  await expect(
    page.getByRole("link", { name: "Đăng nhập bằng Google", exact: true }),
  ).toBeVisible();
}
