import {
  plannedDishQueueSchema,
  type PlannedDishDto,
} from "@trinhquocthinh/contracts";
import { createHttpClient } from "../../api/httpClient";
import { refreshIdentity } from "../../offline/identity";
import {
  deleteRecord,
  retryRecord,
  type QueueRecord,
} from "../../offline/indexedDbQueue";
import { flushQueue } from "../../offline/flushQueue";

export function loadCurrentDishes() {
  return createHttpClient()({
    path: "/api/v1/kitchen/planned-dishes",
    schema: plannedDishQueueSchema,
  });
}

export async function reviewAction(
  record: QueueRecord,
  retry: boolean,
  setDishes: (dishes: PlannedDishDto[]) => void,
  invalidate: () => void,
): Promise<string | null> {
  const current = await refreshIdentity();
  if (current.accountId !== record.accountId)
    return "Tài khoản đã thay đổi. Vui lòng xem lại thao tác của tài khoản hiện tại.";
  if (current.status === "DELETION_PENDING")
    return "Hộ gia đình đang trong thời gian chờ xóa nên tạm khóa ghi dữ liệu mới.";
  if (!retry) {
    await deleteRecord(record.command.clientCommandId);
    return null;
  }
  let payload = record.command.payload;
  if (
    record.error?.code === "ERR_STALE_PLANNED_DISH_VERSION" &&
    "plannedDishId" in payload
  ) {
    const { items } = await loadCurrentDishes();
    const id = payload.plannedDishId;
    const dish = items.find((item) => item.id === id);
    setDishes(items);
    if (!dish)
      return "Món này không còn trong Món sắp nấu. Bạn chỉ có thể bỏ thao tác này.";
    payload = { ...payload, expectedVersion: dish.version };
  }
  await retryRecord(record, payload);
  await flushQueue(invalidate);
  return null;
}
