import type { PlannedDishQueueDto } from "@trinhquocthinh/contracts";

export interface RetryableAddCommand {
  readonly dishId: string;
  readonly dishName: string;
  /** null: lúc bấm thêm chưa biết danh sách có gì, nên không suy ra được */
  readonly copiesBefore: number | null;
}

export function formatAddSuccessStatus(dishName: string): string {
  return `Đã thêm ${dishName} vào Món sắp nấu`;
}

export function countDishCopies(
  queue: PlannedDishQueueDto,
  dishId: string,
): number {
  return queue.items.filter((item) => item.dishId === dishId).length;
}

export function isRetryableAddLanded(
  retryableAdd: RetryableAddCommand | null,
  queue: PlannedDishQueueDto | null,
): boolean {
  if (!retryableAdd || !queue || retryableAdd.copiesBefore === null) {
    return false;
  }
  return (
    countDishCopies(queue, retryableAdd.dishId) > retryableAdd.copiesBefore
  );
}

export function shouldReuseAddCommandId(
  pending: RetryableAddCommand | null,
  dishId: string,
  queue: PlannedDishQueueDto | null,
): boolean {
  // Món đã xuất hiện trong hàng đợi thì phải sinh mã mới cho lần thêm kế tiếp
  return (
    pending !== null &&
    pending.dishId === dishId &&
    !isRetryableAddLanded(pending, queue)
  );
}
