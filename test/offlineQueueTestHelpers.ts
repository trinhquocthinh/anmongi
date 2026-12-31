import type { ProcurementCaptureCommand } from "@trinhquocthinh/contracts";
import { createUuidV7 } from "../src/shared/utils/ids/createUuidV7";
import type { QueueRecord } from "../src/shared/offline/indexedDbQueue";
import { refreshIdentity } from "../src/shared/offline/identity";
export const accountId = "11111111-1111-4111-8111-111111111111";
export const householdId = "22222222-2222-4222-8222-222222222222";
export const itemId = "33333333-3333-4333-8333-333333333333";
export const me = {
  accountId,
  accountType: "GOOGLE",
  displayName: "An",
  email: "an@example.test",
  adultConfirmed: true,
  displayPreference: { largeText: false, showReminderContent: true },
  household: {
    householdId,
    displayName: "Nhà",
    role: "OWNER",
    status: "ACTIVE",
  },
};
export const operations: Array<
  Pick<ProcurementCaptureCommand, "type" | "payload">
> = [
  {
    type: "SHOPPING_ITEM_ADD",
    payload: { label: "Rau", sourceKind: "MANUAL" },
  },
  { type: "SHOPPING_ITEM_SET_BOUGHT", payload: { itemId } },
  {
    type: "LOT_STORE_FROM_BOUGHT",
    payload: { items: [{ supplyNeedId: itemId }] },
  },
  {
    type: "PLANNED_DISH_SWAP",
    payload: {
      plannedDishId: itemId,
      expectedVersion: 1,
      replacementDishId: "dish_seed_ga",
    },
  },
  {
    type: "PLANNED_DISH_CHECK_IN",
    payload: { plannedDishId: itemId, expectedVersion: 1, usedUpLotIds: [] },
  },
];
export function record(
  operation = operations[0]!,
  owner = accountId,
): QueueRecord {
  const id = createUuidV7();
  return {
    accountId: owner,
    label: "Thêm rau",
    state: "PENDING",
    command: {
      clientCommandId: id,
      actorAccountId: owner,
      householdId,
      domainAppKey: "procurement",
      createdAt: new Date(
        parseInt(id.replaceAll("-", "").slice(0, 12), 16),
      ).toISOString(),
      ...operation,
    } as ProcurementCaptureCommand,
  };
}
export function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Mô phỏng phiên trang đã xác nhận tài khoản qua `GET /api/v1/me`. */
export async function signIn(body: unknown = me) {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => response(body);
  try {
    await refreshIdentity();
  } finally {
    globalThis.fetch = realFetch;
  }
}
