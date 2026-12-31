import { isSavedLocally } from "../../../shared/utils/offline/SavedLocally";
import type {
  PlannedDishDto,
  PlannedDishQueueDto,
  SuggestionItemDto,
} from "@trinhquocthinh/contracts";
import type { QueryClient } from "@tanstack/react-query";
import { DEFROST_REMINDER_QUERY_KEY } from "../../../shared/constants/defrostReminderQueryKey";
import { KITCHEN_DISHES_QUERY_KEY } from "../../../shared/constants/kitchenDishesQueryKey";
import { SHOPPING_LIST_QUERY_KEY } from "../../../shared/constants/shoppingListQueryKey";
import { KITCHEN_STATUS_QUERY_KEY } from "../../../shared/constants/kitchenStatusQueryKey";
import {
  isCommandIdRejected,
  readErrorCode,
} from "../../../shared/utils/errors/commandErrors";
import { getErrorMessage } from "../../../shared/utils/errors/getErrorMessage";
import { createUuidV7 } from "../../../shared/utils/ids/createUuidV7";
import {
  isRetryableTransportError,
  parsePlannedDishConflict,
} from "../domain/plannedDishConflict";
import type { PlannedDishConflictState } from "./plannedDishCommands";
import {
  PLANNED_DISHES_QUERY_KEY,
  SUGGESTIONS_QUERY_KEY_PREFIX,
  SWAP_CANDIDATES_QUERY_KEY_PREFIX,
  type PlannedDishesApi,
} from "./plannedDishesPort";

export interface PendingSwapCommand {
  targetId: string;
  targetName: string;
  expectedVersion: number;
  fallbackServings: number;
  replacementDishId: string;
  replacementDishName: string;
  clientCommandId: string;
}

export interface SwapErrorResult {
  closeSheet: boolean;
  clearSelection: boolean;
  retryable: boolean;
  sheetError: string | null;
  bannerError: string | null;
  conflict: PlannedDishConflictState | null;
}

export function formatSwapSuccessStatus(replacementDishName: string): string {
  return `Đã đổi sang ${replacementDishName}. Đồ đã mua cho món cũ vẫn được giữ lại chờ cất tủ.`;
}

export function isTargetGoneError(error: unknown): boolean {
  const code = readErrorCode(error);
  return code === "ERR_PLANNED_DISH_NOT_PLANNED" || code === "ERR_NOT_FOUND";
}

export async function invalidateAfterSwap(
  queryClient: QueryClient,
): Promise<void> {
  await queryClient.cancelQueries({ queryKey: PLANNED_DISHES_QUERY_KEY });
  void queryClient.invalidateQueries({ queryKey: PLANNED_DISHES_QUERY_KEY });
  void queryClient.invalidateQueries({ queryKey: KITCHEN_STATUS_QUERY_KEY });
  await queryClient.cancelQueries({ queryKey: SHOPPING_LIST_QUERY_KEY });
  void queryClient.invalidateQueries({ queryKey: SHOPPING_LIST_QUERY_KEY });
  void queryClient.invalidateQueries({
    queryKey: SUGGESTIONS_QUERY_KEY_PREFIX,
  });
  void queryClient.invalidateQueries({
    queryKey: SWAP_CANDIDATES_QUERY_KEY_PREFIX,
  });
  void queryClient.invalidateQueries({ queryKey: DEFROST_REMINDER_QUERY_KEY });
}

function resolveSwapError(
  error: unknown,
  cmd: PendingSwapCommand,
  queryClient: QueryClient,
): SwapErrorResult {
  const code = readErrorCode(error);
  const message = getErrorMessage(error);
  const base: SwapErrorResult = {
    closeSheet: false,
    clearSelection: false,
    retryable: false,
    sheetError: null,
    bannerError: null,
    conflict: null,
  };

  if (code === "ERR_STALE_PLANNED_DISH_VERSION") {
    void queryClient.invalidateQueries({ queryKey: PLANNED_DISHES_QUERY_KEY });
    const parsed = parsePlannedDishConflict(error);
    if (!parsed) return { ...base, closeSheet: true, bannerError: message };
    return {
      ...base,
      closeSheet: true,
      conflict: {
        currentPlannedDish: parsed,
        fallbackDishName: cmd.targetName,
        fallbackServings: cmd.fallbackServings,
        intendedAction: {
          type: "swap",
          id: cmd.targetId,
          dishName: cmd.targetName,
          replacementDishId: cmd.replacementDishId,
          replacementDishName: cmd.replacementDishName,
        },
      },
    };
  }
  if (isTargetGoneError(error)) {
    void queryClient.invalidateQueries({ queryKey: PLANNED_DISHES_QUERY_KEY });
    return { ...base, closeSheet: true, bannerError: message };
  }
  if (code === "ERR_DISH_NOT_FOUND") {
    void queryClient.invalidateQueries({
      queryKey: SWAP_CANDIDATES_QUERY_KEY_PREFIX,
    });
    void queryClient.invalidateQueries({ queryKey: KITCHEN_DISHES_QUERY_KEY });
    return { ...base, clearSelection: true, sheetError: message };
  }
  const retryable =
    isRetryableTransportError(error) && !isCommandIdRejected(error);
  return { ...base, retryable, sheetError: message };
}

export function getOrCreateSwapCommand(
  pending: PendingSwapCommand | null,
  target: PlannedDishDto,
  selected: SuggestionItemDto,
): PendingSwapCommand {
  if (
    pending !== null &&
    pending.targetId === target.id &&
    pending.expectedVersion === target.version &&
    pending.replacementDishId === selected.dish.id
  ) {
    return pending;
  }
  return {
    targetId: target.id,
    targetName: target.dishSnapshot.name,
    expectedVersion: target.version,
    fallbackServings: target.servings,
    replacementDishId: selected.dish.id,
    replacementDishName: selected.dish.name,
    clientCommandId: createUuidV7(),
  };
}

export async function runSwapRequest(
  api: PlannedDishesApi,
  queryClient: QueryClient,
  cmd: PendingSwapCommand,
): Promise<
  | { ok: true; statusText: string }
  | { ok: false; effects: SwapErrorResult; error: unknown }
> {
  try {
    const result = await api.swapPlannedDish(cmd.targetId, {
      clientCommandId: cmd.clientCommandId,
      expectedVersion: cmd.expectedVersion,
      replacementDishId: cmd.replacementDishId,
    });
    if (isSavedLocally(result)) {
      queryClient.setQueryData<PlannedDishQueueDto>(
        PLANNED_DISHES_QUERY_KEY,
        (queue) =>
          queue
            ? {
                ...queue,
                items: queue.items.map((dish) =>
                  dish.id === cmd.targetId
                    ? {
                        ...dish,
                        dishId: cmd.replacementDishId,
                        dishSnapshot: {
                          ...dish.dishSnapshot,
                          name: cmd.replacementDishName,
                        },
                      }
                    : dish,
                ),
              }
            : queue,
      );
    } else await invalidateAfterSwap(queryClient);
    return {
      ok: true,
      statusText: isSavedLocally(result)
        ? "Đã lưu trên máy · Chờ gửi"
        : formatSwapSuccessStatus(cmd.replacementDishName),
    };
  } catch (error) {
    return {
      ok: false,
      effects: resolveSwapError(error, cmd, queryClient),
      error,
    };
  }
}
