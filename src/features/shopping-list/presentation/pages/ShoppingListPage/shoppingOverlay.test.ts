import { expect, it } from "vitest";
import type { QueueRecord } from "../../../../../shared/offline/indexedDbQueue";
import { overlayShoppingQueue } from "./shoppingOverlay";

it("không hiển thị lệnh đã bị từ chối như đang chờ gửi", () => {
  const rejected = {
    accountId: "a",
    label: "Thêm Bí đỏ",
    state: "REJECTED",
    command: {
      type: "SHOPPING_ITEM_ADD",
      clientCommandId: "c",
      payload: { label: "Bí đỏ" },
    },
  } as unknown as QueueRecord;

  const overlay = overlayShoppingQueue(null, [rejected]);

  expect(overlay.data.toBuy.OTHER).toEqual([]);
  expect(overlay.pendingIds.size).toBe(0);
});
