import type { DefrostReminderDto } from "@trinhquocthinh/contracts";
import {
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useRef, useState } from "react";
import { DEFROST_REMINDER_QUERY_KEY } from "../../../shared/constants/defrostReminderQueryKey";
import {
  isCommandIdRejected,
  readErrorCode,
} from "../../../shared/utils/errors/commandErrors";
import { getErrorMessage } from "../../../shared/utils/errors/getErrorMessage";
import {
  getOrCreateCommandId,
  type PendingCommand,
} from "../../../shared/utils/ids/pendingCommand";
import {
  PANTRY_LOTS_QUERY_KEY,
  PANTRY_USE_SOON_QUERY_KEY,
} from "../../pantry-lots/application/pantryLotsPort";
import { PLANNED_DISHES_QUERY_KEY } from "../../planned-dishes/application/plannedDishesPort";
import { isRetryableTransportError } from "../../planned-dishes/domain/plannedDishConflict";
import { pickNextPlannedDish } from "../domain/kitchenTodayMeta";
import type { KitchenTodayApi } from "./kitchenTodayPort";

const DEFROST_SUCCESS_TEXT = "Đã ghi nhận lấy đồ ra rã đông.";

function isReminderGoneError(error: unknown): boolean {
  const code = readErrorCode(error);
  return code === "ERR_INVALID_STATE" || code === "ERR_NOT_FOUND";
}

function invalidateAfterDefrostDone(queryClient: QueryClient): void {
  queryClient.setQueryData(DEFROST_REMINDER_QUERY_KEY, { reminder: null });
  void queryClient.invalidateQueries({ queryKey: DEFROST_REMINDER_QUERY_KEY });
  void queryClient.invalidateQueries({ queryKey: PLANNED_DISHES_QUERY_KEY });
  void queryClient.invalidateQueries({ queryKey: PANTRY_LOTS_QUERY_KEY });
  void queryClient.invalidateQueries({ queryKey: PANTRY_USE_SOON_QUERY_KEY });
}

interface MarkErrorState {
  cardError: unknown;
  canRetryCard: boolean;
  topError: string | null;
  clearStatus: boolean;
  focusFallback: boolean;
  clearPending: boolean;
}

function resolveDefrostError(
  error: unknown,
  queryClient: QueryClient,
): MarkErrorState {
  if (isReminderGoneError(error)) {
    void queryClient.invalidateQueries({
      queryKey: DEFROST_REMINDER_QUERY_KEY,
    });
    void queryClient.invalidateQueries({ queryKey: PLANNED_DISHES_QUERY_KEY });
    return {
      cardError: null,
      canRetryCard: false,
      topError: getErrorMessage(error),
      clearStatus: true,
      focusFallback: true,
      clearPending: true,
    };
  }
  if (isCommandIdRejected(error)) {
    return {
      cardError: error,
      canRetryCard: true,
      topError: null,
      clearStatus: false,
      focusFallback: false,
      clearPending: true,
    };
  }
  const retryable = isRetryableTransportError(error);
  return {
    cardError: error,
    canRetryCard: retryable,
    topError: null,
    clearStatus: false,
    focusFallback: false,
    clearPending: !retryable,
  };
}

interface CardFailure {
  reminderId: string;
  error: unknown;
  canRetry: boolean;
}

/** Lỗi gắn với đúng lời nhắc đã bấm, không hiện sang lời nhắc khác. */
function useCardFailure(reminderId: string | undefined) {
  const [failure, setFailure] = useState<CardFailure | null>(null);
  const current = failure?.reminderId === reminderId ? failure : null;
  return [current, setFailure] as const;
}

function useMarkDefrostDone(
  api: KitchenTodayApi,
  reminder: DefrostReminderDto | null,
  onFocusFallback: () => void,
) {
  const queryClient = useQueryClient();
  const isMarkingRef = useRef(false);
  const pendingRef = useRef<PendingCommand | undefined>(undefined);
  const [isMarkingDone, setIsMarkingDone] = useState(false);
  const [cardFailure, setCardFailure] = useCardFailure(reminder?.id);
  const [topError, setTopError] = useState<string | null>(null);
  const [status, setStatus] = useState<{ id: number; text: string } | null>(
    null,
  );

  const markDefrostDone = async (): Promise<void> => {
    if (isMarkingRef.current || !reminder) return;
    isMarkingRef.current = true;
    setIsMarkingDone(true);
    setCardFailure(null);
    setTopError(null);
    const pending = getOrCreateCommandId(pendingRef.current, reminder.id);
    pendingRef.current = pending;

    try {
      await api.markDefrostDone(reminder.id, {
        clientCommandId: pending.commandId,
        moveFrozenLotsToChiller: true,
      });
      pendingRef.current = undefined;
      invalidateAfterDefrostDone(queryClient);
      setStatus((prev) => ({
        id: (prev?.id ?? 0) + 1,
        text: DEFROST_SUCCESS_TEXT,
      }));
      onFocusFallback();
    } catch (error) {
      const next = resolveDefrostError(error, queryClient);
      if (next.clearPending) pendingRef.current = undefined;
      if (next.clearStatus) setStatus(null);
      setCardFailure({
        reminderId: reminder.id,
        error: next.cardError,
        canRetry: next.canRetryCard,
      });
      setTopError(next.topError);
      if (next.focusFallback) onFocusFallback();
    } finally {
      isMarkingRef.current = false;
      setIsMarkingDone(false);
    }
  };

  return {
    isMarkingDone,
    cardError: cardFailure?.error ?? null,
    canRetryCard: cardFailure?.canRetry ?? false,
    topError,
    status,
    markDefrostDone,
  };
}

function useTodayQueries(api: KitchenTodayApi, isReadOnly: boolean) {
  const defrostQuery = useQuery({
    queryKey: DEFROST_REMINDER_QUERY_KEY,
    queryFn: ({ signal }) => api.getDefrostReminder(signal),
    enabled: !isReadOnly,
  });
  const queueQuery = useQuery({
    queryKey: PLANNED_DISHES_QUERY_KEY,
    queryFn: ({ signal }) => api.getQueue(signal),
  });
  const useSoonQuery = useQuery({
    queryKey: PANTRY_USE_SOON_QUERY_KEY,
    queryFn: ({ signal }) => api.getUseSoon(signal),
  });
  return { defrostQuery, queueQuery, useSoonQuery };
}

export function useKitchenToday(
  api: KitchenTodayApi,
  options: { isReadOnly: boolean; onFocusFallback: () => void },
) {
  const { isReadOnly, onFocusFallback } = options;
  const { defrostQuery, queueQuery, useSoonQuery } = useTodayQueries(
    api,
    isReadOnly,
  );

  const reminder = isReadOnly ? null : (defrostQuery.data?.reminder ?? null);
  const nextDish = queueQuery.data
    ? pickNextPlannedDish(queueQuery.data.items)
    : null;
  const reminderError = isReadOnly ? null : defrostQuery.error;
  const queueError = queueQuery.error;
  const isReminderLoading = !isReadOnly && defrostQuery.isPending;
  const isQueueLoading = queueQuery.isPending;
  const markAction = useMarkDefrostDone(api, reminder, onFocusFallback);

  return {
    reminder,
    nextDish,
    useSoonItems: useSoonQuery.data?.items ?? [],
    useSoonOverflowCount: useSoonQuery.data?.overflowCount ?? 0,
    isReminderLoading,
    isQueueLoading,
    isEmpty:
      !isReminderLoading &&
      !isQueueLoading &&
      !reminderError &&
      !queueError &&
      reminder === null &&
      nextDish === null,
    reminderError,
    queueError,
    useSoonError: useSoonQuery.error,
    isBothMainError: Boolean(reminderError && queueError),
    ...markAction,
    retryReminder: () => void defrostQuery.refetch(),
    retryQueue: () => void queueQuery.refetch(),
    retryMain: () => {
      if (!isReadOnly) void defrostQuery.refetch();
      void queueQuery.refetch();
    },
    retryUseSoon: () => void useSoonQuery.refetch(),
  };
}
