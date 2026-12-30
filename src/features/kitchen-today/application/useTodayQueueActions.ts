import { useReconnectErrorState } from "../../../shared/hooks/useOnReconnect";
import type {
  PlannedDishDto,
  PlannedDishQueueDto,
} from "@trinhquocthinh/contracts";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { DEFROST_REMINDER_QUERY_KEY } from "../../../shared/constants/defrostReminderQueryKey";
import { KITCHEN_STATUS_QUERY_KEY } from "../../../shared/constants/kitchenStatusQueryKey";
import { isCommandIdRejected } from "../../../shared/utils/errors/commandErrors";
import { getErrorMessage } from "../../../shared/utils/errors/getErrorMessage";
import { createUuidV7 } from "../../../shared/utils/ids/createUuidV7";
import { PLANNED_DISHES_QUERY_KEY } from "../../planned-dishes/application/plannedDishesPort";
import { isRetryableTransportError } from "../../planned-dishes/domain/plannedDishConflict";
import type { KitchenTodayApi } from "./kitchenTodayPort";

export interface TodayQueueActionResult {
  isMutatingQueue: boolean;
  addingDishId: string | null;
  queueStatus: { id: number; text: string } | null;
  queueActionError: string | null;
  reorderDish: (index: number, direction: "up" | "down") => Promise<void>;
  addSuggestion: (dishId: string, dishName: string) => Promise<void>;
}

function swapItems(
  items: readonly PlannedDishDto[],
  index: number,
  direction: "up" | "down",
): { next: PlannedDishDto[]; moved: PlannedDishDto; target: number } | null {
  const target = direction === "up" ? index - 1 : index + 1;
  if (target < 0 || target >= items.length) return null;
  const next = [...items];
  const [moved] = next.splice(index, 1);
  if (!moved) return null;
  next.splice(target, 0, moved);
  return { next, moved, target };
}

async function performReorder(
  api: KitchenTodayApi,
  queryClient: QueryClient,
  next: readonly PlannedDishDto[],
  queueVersion: number,
): Promise<void> {
  const updated = await api.reorderPlannedDishes({
    clientCommandId: createUuidV7(),
    expectedQueueVersion: queueVersion,
    orderedPlannedDishIds: next.map((d) => d.id),
  });
  queryClient.setQueryData<PlannedDishQueueDto>(
    PLANNED_DISHES_QUERY_KEY,
    updated,
  );
  void queryClient.invalidateQueries({ queryKey: DEFROST_REMINDER_QUERY_KEY });
}

async function performAddSuggestion(
  api: KitchenTodayApi,
  queryClient: QueryClient,
  dishId: string,
  clientCommandId: string,
): Promise<void> {
  await api.addPlannedDish({ clientCommandId, dishId });
  await queryClient.invalidateQueries({ queryKey: PLANNED_DISHES_QUERY_KEY });
  void queryClient.invalidateQueries({ queryKey: KITCHEN_STATUS_QUERY_KEY });
  void queryClient.invalidateQueries({ queryKey: DEFROST_REMINDER_QUERY_KEY });
}

function useGuardedAction() {
  const busyRef = useRef(false);
  const [isMutatingQueue, setIsMutatingQueue] = useState(false);
  const [addingDishId, setAddingDishId] = useState<string | null>(null);
  const [queueStatus, setQueueStatus] = useState<{
    id: number;
    text: string;
  } | null>(null);
  const [queueActionError, setQueueActionError] = useReconnectErrorState<
    string | null
  >(null);

  const runAction = async (
    work: () => Promise<string>,
    onError?: (error: unknown) => void,
    dishId: string | null = null,
  ) => {
    busyRef.current = true;
    setIsMutatingQueue(true);
    setAddingDishId(dishId);
    setQueueActionError(null);
    try {
      const text = await work();
      setQueueStatus((prev) => ({ id: (prev?.id ?? 0) + 1, text }));
    } catch (error) {
      setQueueActionError(getErrorMessage(error), error);
      onError?.(error);
    } finally {
      busyRef.current = false;
      setIsMutatingQueue(false);
      setAddingDishId(null);
    }
  };

  return {
    busyRef,
    isMutatingQueue,
    addingDishId,
    queueStatus,
    queueActionError,
    runAction,
  };
}

type PendingAdd = { dishId: string; commandId: string };

function consumePendingAddCommandId(
  pendingRef: { current: PendingAdd | null },
  items: readonly PlannedDishDto[],
  dishId: string,
): string {
  const pending = pendingRef.current;
  pendingRef.current = null;
  if (!pending || pending.dishId !== dishId) return createUuidV7();
  if (items.some((item) => item.dishId === pending.dishId)) {
    return createUuidV7();
  }
  return pending.commandId;
}

export function useTodayQueueActions(
  api: KitchenTodayApi,
  items: readonly PlannedDishDto[],
  queueVersion: number,
  isReadOnly: boolean,
): TodayQueueActionResult {
  const queryClient = useQueryClient();
  const state = useGuardedAction();
  const pendingAddRef = useRef<PendingAdd | null>(null);

  const reorderDish = async (index: number, direction: "up" | "down") => {
    const swapped =
      isReadOnly || state.busyRef.current
        ? null
        : swapItems(items, index, direction);
    if (!swapped) return;
    await state.runAction(
      async () => {
        await performReorder(api, queryClient, swapped.next, queueVersion);
        return `Đã chuyển ${swapped.moved.dishSnapshot.name} đến vị trí ${swapped.target + 1}.`;
      },
      () =>
        void queryClient.invalidateQueries({
          queryKey: PLANNED_DISHES_QUERY_KEY,
        }),
    );
  };

  const addSuggestion = async (dishId: string, dishName: string) => {
    if (isReadOnly || state.busyRef.current || items.length >= 7) return;
    const commandId = consumePendingAddCommandId(pendingAddRef, items, dishId);
    await state.runAction(
      async () => {
        await performAddSuggestion(api, queryClient, dishId, commandId);
        return `Đã thêm ${dishName} vào Món sắp nấu.`;
      },
      (error) => {
        pendingAddRef.current =
          isRetryableTransportError(error) && !isCommandIdRejected(error)
            ? { dishId, commandId }
            : null;
      },
      dishId,
    );
  };

  return {
    isMutatingQueue: state.isMutatingQueue,
    addingDishId: state.addingDishId,
    queueStatus: state.queueStatus,
    queueActionError: state.queueActionError,
    reorderDish,
    addSuggestion,
  };
}
