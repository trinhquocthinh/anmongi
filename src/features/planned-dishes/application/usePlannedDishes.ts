import { useReconnectErrorState } from "../../../shared/hooks/useOnReconnect";
import type {
  PlannedDishDto,
  PlannedDishQueueDto,
} from "@trinhquocthinh/contracts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { createUuidV7 } from "../../../shared/utils/ids/createUuidV7";
import {
  countDishCopies,
  formatAddSuccessStatus,
  isRetryableAddLanded,
  shouldReuseAddCommandId,
  type RetryableAddCommand,
} from "../domain/plannedDishAddRetry";
import { MAX_PLANNED_DISHES } from "../domain/plannedDishReorder";
import {
  buildRetryConflictCommand,
  handlePlannedDishError,
  runPlannedDishCommand,
  type CommandErrorEffects,
  type PlannedDishCommand,
  type PlannedDishConflictState,
} from "./plannedDishCommands";
import {
  PLANNED_DISHES_QUERY_KEY,
  type PlannedDishesApi,
} from "./plannedDishesPort";

interface FeedbackState {
  status: { id: number; text: string } | null;
  lastStatusId: number;
  bannerError: string | null;
  canRetryBanner: boolean;
  suggestionError: string | null;
  servingsError: { dishId: string; message: string } | null;
  conflict: PlannedDishConflictState | null;
  retryableAdd: RetryableAddCommand | null;
}

const INITIAL_FEEDBACK: FeedbackState = {
  status: null,
  lastStatusId: 0,
  bannerError: null,
  canRetryBanner: false,
  suggestionError: null,
  servingsError: null,
  conflict: null,
  retryableAdd: null,
};

function applyErrorEffects(
  lastStatusId: number,
  fx: CommandErrorEffects,
  cmd: PlannedDishCommand,
): FeedbackState {
  return {
    status: null,
    lastStatusId,
    bannerError: fx.bannerMessage,
    canRetryBanner: fx.retryable,
    suggestionError: fx.suggestionMessage,
    servingsError: fx.servingsError,
    conflict: fx.conflict,
    retryableAdd:
      fx.retryable && cmd.type === "add"
        ? {
            dishId: cmd.dishId,
            dishName: cmd.dishName,
            copiesBefore: cmd.copiesBefore,
          }
        : null,
  };
}

function buildStatusFeedback(prev: FeedbackState, text: string): FeedbackState {
  const nextId = prev.lastStatusId + 1;
  return {
    ...INITIAL_FEEDBACK,
    lastStatusId: nextId,
    status: { id: nextId, text },
  };
}

function resolveAddCommandId(
  pending: PlannedDishCommand | null,
  dishId: string,
  queue: PlannedDishQueueDto | null,
): string {
  return pending?.type === "add" &&
    shouldReuseAddCommandId(pending, dishId, queue)
    ? pending.clientCommandId
    : createUuidV7();
}

function resetFeedback(
  prev: FeedbackState,
  patch: Partial<FeedbackState>,
): FeedbackState {
  return { ...INITIAL_FEEDBACK, lastStatusId: prev.lastStatusId, ...patch };
}

function resolvePublicFeedback(
  feedback: FeedbackState,
  queue: PlannedDishQueueDto | null,
) {
  const { lastStatusId, retryableAdd, ...publicFeedback } = feedback;
  // Suy ra trạng thái đã vào hàng đợi lúc render thay vì xóa lỗi trong effect
  if (!isRetryableAddLanded(retryableAdd, queue)) return publicFeedback;
  return {
    ...publicFeedback,
    bannerError: null,
    canRetryBanner: false,
    status: {
      id: lastStatusId + 1,
      text: formatAddSuccessStatus(retryableAdd!.dishName),
    },
  };
}

function useCommandRunner(api: PlannedDishesApi) {
  const queryClient = useQueryClient();
  const isSavingRef = useRef(false);
  const retryCommandRef = useRef<PlannedDishCommand | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] =
    useReconnectErrorState<FeedbackState>(INITIAL_FEEDBACK);

  const execute = async (cmd: PlannedDishCommand): Promise<boolean> => {
    if (isSavingRef.current) return false;
    isSavingRef.current = true;
    setIsSaving(true);
    setFeedback((prev) => resetFeedback(prev, { status: prev.status }));
    try {
      const text = await runPlannedDishCommand(api, queryClient, cmd);
      retryCommandRef.current = null;
      setFeedback((prev) => buildStatusFeedback(prev, text));
      return true;
    } catch (error) {
      const fx = await handlePlannedDishError(error, cmd, queryClient);
      retryCommandRef.current = fx.retryable ? cmd : null;
      setFeedback(
        (prev) => applyErrorEffects(prev.lastStatusId, fx, cmd),
        error,
      );
      return false;
    } finally {
      isSavingRef.current = false;
      setIsSaving(false);
    }
  };
  const clearAndSet = (patch: Partial<FeedbackState>) => {
    retryCommandRef.current = null;
    setFeedback((prev) => resetFeedback(prev, patch));
  };

  return {
    isSaving,
    feedback,
    execute,
    getRetryAddCommandId: (dishId: string, queue: PlannedDishQueueDto | null) =>
      resolveAddCommandId(retryCommandRef.current, dishId, queue),
    clearRetry: () => {
      retryCommandRef.current = null;
    },
    retryLastCommand: () =>
      retryCommandRef.current
        ? execute(retryCommandRef.current)
        : Promise.resolve(false),
    dismissConflict: () => setFeedback((prev) => ({ ...prev, conflict: null })),
    reportStatus: (text: string) => {
      retryCommandRef.current = null;
      setFeedback((prev) => buildStatusFeedback(prev, text));
    },
    reportBannerError: (message: string) =>
      clearAndSet({ bannerError: message }),
    reportConflict: (conflict: PlannedDishConflictState) =>
      clearAndSet({ conflict }),
  };
}

function buildQueueActions(
  queue: PlannedDishQueueDto | null,
  runner: ReturnType<typeof useCommandRunner>,
) {
  const runFresh = (cmd: PlannedDishCommand) => {
    runner.clearRetry();
    return runner.execute(cmd);
  };
  return {
    addDish: (dishId: string, dishName: string) =>
      runFresh({
        type: "add",
        clientCommandId: runner.getRetryAddCommandId(dishId, queue),
        dishId,
        dishName,
        copiesBefore: queue && countDishCopies(queue, dishId),
      }),
    updateServings: (item: PlannedDishDto, nextServings: number) =>
      runFresh({
        type: "servings",
        clientCommandId: createUuidV7(),
        id: item.id,
        dishName: item.dishSnapshot.name,
        expectedVersion: item.version,
        servings: nextServings,
        fallbackServings: item.servings,
      }),
    reorderDishes: (ids: string[], dishName: string, newPosition: number) =>
      queue
        ? runFresh({
            type: "reorder",
            clientCommandId: createUuidV7(),
            expectedQueueVersion: queue.queueVersion,
            orderedPlannedDishIds: ids,
            dishName,
            newPosition,
          })
        : Promise.resolve(false),
    removeDish: (item: PlannedDishDto) =>
      runFresh({
        type: "remove",
        clientCommandId: createUuidV7(),
        id: item.id,
        dishName: item.dishSnapshot.name,
        expectedVersion: item.version,
        fallbackServings: item.servings,
      }),
    retryConflict: () => {
      const current = runner.feedback.conflict;
      if (!current) return Promise.resolve(false);
      runner.dismissConflict();
      return runFresh(buildRetryConflictCommand(current, createUuidV7()));
    },
  };
}

export function usePlannedDishes(api: PlannedDishesApi) {
  const queueQuery = useQuery({
    queryKey: PLANNED_DISHES_QUERY_KEY,
    queryFn: ({ signal }) => api.getQueue(signal),
  });
  const runner = useCommandRunner(api);
  const queue = queueQuery.data ?? null;

  return {
    queue,
    isLoading: queueQuery.isPending && queue === null,
    loadError: queueQuery.error,
    retryLoad: () => void queueQuery.refetch(),
    isSaving: runner.isSaving,
    isQueueFull: queue !== null && queue.items.length >= MAX_PLANNED_DISHES,
    ...resolvePublicFeedback(runner.feedback, queue),
    dismissConflict: runner.dismissConflict,
    reportStatus: runner.reportStatus,
    reportBannerError: runner.reportBannerError,
    reportConflict: runner.reportConflict,
    retryLastCommand: runner.retryLastCommand,
    ...buildQueueActions(queue, runner),
  };
}
