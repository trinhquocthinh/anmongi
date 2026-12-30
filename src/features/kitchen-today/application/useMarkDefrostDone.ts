import { useReconnectErrorState } from "../../../shared/hooks/useOnReconnect";
import type { DefrostReminderDto } from "@trinhquocthinh/contracts";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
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

interface DefrostStatus {
  id: number;
  text: string;
}

interface CardFailure {
  reminderId: string;
  error: unknown;
  canRetry: boolean;
}

function useCardFailure(reminderId: string | undefined) {
  const [failure, setFailure] = useReconnectErrorState<CardFailure | null>(
    null,
  );
  const current = failure?.reminderId === reminderId ? failure : null;
  return [current, setFailure] as const;
}

export function useMarkDefrostDone(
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
  const [status, setStatus] = useState<DefrostStatus | null>(null);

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
      setCardFailure(
        {
          reminderId: reminder.id,
          error: next.cardError,
          canRetry: next.canRetryCard,
        },
        error,
      );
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
