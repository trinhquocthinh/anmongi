import type { SavedLocally } from "../../../shared/utils/offline/SavedLocally";
import type {
  CheckInPlannedDishRequest,
  CheckInPlannedDishResponse,
  CheckInPreviewResponse,
} from "@trinhquocthinh/contracts";

export function buildCheckInPreviewQueryKey(plannedDishId: string) {
  return ["kitchen", "check-in-preview", plannedDishId] as const;
}

export interface CheckInApi {
  getPreview(
    plannedDishId: string,
    signal?: AbortSignal,
  ): Promise<CheckInPreviewResponse>;
  submitCheckIn(
    plannedDishId: string,
    body: CheckInPlannedDishRequest,
  ): Promise<CheckInPlannedDishResponse | SavedLocally>;
}
