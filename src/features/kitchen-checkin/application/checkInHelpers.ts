import type {
  CheckInPreviewResponse,
  DefrostReminderDto,
  PlannedDishDto,
  PlannedDishQueueDto,
} from "@trinhquocthinh/contracts";
import type { QueryClient } from "@tanstack/react-query";
import { DEFROST_REMINDER_QUERY_KEY } from "../../../shared/constants/defrostReminderQueryKey";
import {
  isCommandIdRejected,
  readErrorCode,
} from "../../../shared/utils/errors/commandErrors";
import { getErrorMessage } from "../../../shared/utils/errors/getErrorMessage";
import type { RouteNotice } from "../../../shared/utils/routeNotice";
import {
  PANTRY_LOTS_QUERY_KEY,
  PANTRY_USE_SOON_QUERY_KEY,
} from "../../pantry-lots/application/pantryLotsPort";
import {
  PLANNED_DISHES_QUERY_KEY,
  SUGGESTIONS_QUERY_KEY_PREFIX,
  SWAP_CANDIDATES_QUERY_KEY_PREFIX,
} from "../../planned-dishes/application/plannedDishesPort";
import {
  isRetryableTransportError,
  parsePlannedDishConflict,
} from "../../planned-dishes/domain/plannedDishConflict";

export interface CheckInConflictState {
  readonly message: string;
  readonly viewingDishName: string;
  readonly viewingServings: number;
  readonly latestDishName: string | null;
  readonly latestServings: number | null;
  readonly hasParsedDetails: boolean;
}

export interface SubmitErrorOutcome {
  clearPending: boolean;
  lotClosedMessage: string | null;
  shouldRefetchPreview: boolean;
  conflict: CheckInConflictState | null;
  submitError: unknown;
}

export const CHECK_IN_SUCCESS_TEXT = "Đã ghi nhận đã nấu";

const POST_CHECKIN_INVALIDATE_KEYS = [
  PLANNED_DISHES_QUERY_KEY,
  SUGGESTIONS_QUERY_KEY_PREFIX,
  SWAP_CANDIDATES_QUERY_KEY_PREFIX,
  PANTRY_LOTS_QUERY_KEY,
  PANTRY_USE_SOON_QUERY_KEY,
  DEFROST_REMINDER_QUERY_KEY,
] as const;

export function isPlannedDishTerminalError(error: unknown): boolean {
  const code = readErrorCode(error);
  return (
    code === "ERR_PLANNED_DISH_ALREADY_COOKED" ||
    code === "ERR_PLANNED_DISH_NOT_PLANNED"
  );
}

export function collectUsedUpLotIds(
  matchedOpenLots: CheckInPreviewResponse["matchedOpenLots"],
  usedUpByLotId: Readonly<Record<string, boolean>>,
): string[] {
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const { lot } of matchedOpenLots) {
    if (usedUpByLotId[lot.id] && !seen.has(lot.id)) {
      seen.add(lot.id);
      ids.push(lot.id);
    }
  }
  return ids;
}

export function buildCheckInCommandSignature(
  plannedDishId: string,
  version: number,
  usedUpLotIds: readonly string[],
): string {
  return `${plannedDishId}:${version}:${[...usedUpLotIds].sort().join(",")}`;
}

export function leaveOnTerminalError(
  queryClient: QueryClient,
  error: unknown,
  onNavigateToToday: (notice: RouteNotice) => void,
  shouldNavigate: boolean,
): void {
  void queryClient.invalidateQueries({ queryKey: PLANNED_DISHES_QUERY_KEY });
  void queryClient.invalidateQueries({ queryKey: DEFROST_REMINDER_QUERY_KEY });
  if (shouldNavigate) {
    onNavigateToToday({ tone: "error", text: getErrorMessage(error) });
  }
}

export function syncCacheAfterCheckIn(
  queryClient: QueryClient,
  plannedDishId: string,
  openDefrostReminder: DefrostReminderDto | null,
): void {
  queryClient.setQueryData(DEFROST_REMINDER_QUERY_KEY, {
    reminder: openDefrostReminder,
  });
  queryClient.setQueryData<PlannedDishQueueDto>(
    PLANNED_DISHES_QUERY_KEY,
    (prev) =>
      prev
        ? {
            ...prev,
            items: prev.items.filter((item) => item.id !== plannedDishId),
            openDefrostReminder,
          }
        : prev,
  );
  for (const queryKey of POST_CHECKIN_INVALIDATE_KEYS) {
    void queryClient.invalidateQueries({ queryKey });
  }
}

function buildConflictState(
  error: unknown,
  plannedDish: PlannedDishDto,
): CheckInConflictState {
  const parsed = parsePlannedDishConflict(error);
  return {
    message: getErrorMessage(error),
    viewingDishName: plannedDish.dishSnapshot.name,
    viewingServings: plannedDish.servings,
    latestDishName: parsed?.dishSnapshot?.name ?? null,
    latestServings: parsed?.servings ?? null,
    hasParsedDetails: parsed !== null,
  };
}

export function resolveSubmitError(
  error: unknown,
  plannedDish: PlannedDishDto,
  queryClient: QueryClient,
  onNavigateToToday: (notice: RouteNotice) => void,
  shouldNavigate: boolean,
): SubmitErrorOutcome {
  const empty: SubmitErrorOutcome = {
    clearPending: true,
    lotClosedMessage: null,
    shouldRefetchPreview: false,
    conflict: null,
    submitError: null,
  };
  if (isPlannedDishTerminalError(error)) {
    leaveOnTerminalError(queryClient, error, onNavigateToToday, shouldNavigate);
    return empty;
  }
  const code = readErrorCode(error);
  if (code === "ERR_LOT_ALREADY_CLOSED") {
    void queryClient.invalidateQueries({ queryKey: PANTRY_LOTS_QUERY_KEY });
    void queryClient.invalidateQueries({ queryKey: PANTRY_USE_SOON_QUERY_KEY });
    return {
      ...empty,
      lotClosedMessage: getErrorMessage(error),
      shouldRefetchPreview: true,
    };
  }
  if (code === "ERR_STALE_PLANNED_DISH_VERSION") {
    return { ...empty, conflict: buildConflictState(error, plannedDish) };
  }
  const keepCommand =
    isRetryableTransportError(error) && !isCommandIdRejected(error);
  return { ...empty, clearPending: !keepCommand, submitError: error };
}
