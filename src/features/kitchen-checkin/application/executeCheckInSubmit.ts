import type { CheckInPreviewResponse } from "@trinhquocthinh/contracts";
import type { QueryClient } from "@tanstack/react-query";
import { isSavedLocally } from "../../../shared/utils/offline/SavedLocally";
import {
  getOrCreateCommandId,
  type PendingCommand,
} from "../../../shared/utils/ids/pendingCommand";
import type { RouteNotice } from "../../../shared/utils/routeNotice";
import type { CheckInApi } from "./checkInPort";
import {
  buildCheckInCommandSignature,
  CHECK_IN_SUCCESS_TEXT,
  collectUsedUpLotIds,
  resolveSubmitError,
  syncCacheAfterCheckIn,
  type SubmitErrorOutcome,
} from "./checkInHelpers";

export async function executeCheckInSubmit(params: {
  api: CheckInApi;
  preview: CheckInPreviewResponse;
  usedUpByLotId: Readonly<Record<string, boolean>>;
  pendingRef: { current: PendingCommand | undefined };
  queryClient: QueryClient;
  isDishActive: (dishId: string) => boolean;
  onNavigateToToday: (notice: RouteNotice) => void;
}): Promise<SubmitErrorOutcome | null> {
  const { api, preview, usedUpByLotId, pendingRef, queryClient } = params;
  const usedUpLotIds = collectUsedUpLotIds(
    preview.matchedOpenLots,
    usedUpByLotId,
  );
  const sig = buildCheckInCommandSignature(
    preview.plannedDish.id,
    preview.plannedDish.version,
    usedUpLotIds,
  );
  const pending = getOrCreateCommandId(pendingRef.current, sig);
  pendingRef.current = pending;
  try {
    const res = await api.submitCheckIn(preview.plannedDish.id, {
      clientCommandId: pending.commandId,
      expectedVersion: preview.plannedDish.version,
      usedUpLotIds,
    });
    pendingRef.current = undefined;
    const savedLocally = isSavedLocally(res);
    if (!savedLocally)
      syncCacheAfterCheckIn(
        queryClient,
        preview.plannedDish.id,
        res.openDefrostReminder,
      );
    if (params.isDishActive(preview.plannedDish.id)) {
      params.onNavigateToToday({
        tone: "success",
        text: savedLocally
          ? "Đã lưu trên máy · Chờ gửi"
          : CHECK_IN_SUCCESS_TEXT,
      });
    }
    return null;
  } catch (error) {
    const out = resolveSubmitError(
      error,
      preview.plannedDish,
      queryClient,
      params.onNavigateToToday,
      params.isDishActive(preview.plannedDish.id),
    );
    if (out.clearPending) pendingRef.current = undefined;
    return out;
  }
}
