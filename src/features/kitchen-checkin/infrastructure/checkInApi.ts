import { captureWrite } from "../../../shared/offline/captureAction";
import {
  checkInPlannedDishRequestSchema,
  checkInPlannedDishResponseSchema,
  checkInPreviewResponseSchema,
} from "@trinhquocthinh/contracts";
import type { HttpRequestFn } from "../../../shared/api/httpClient";
import type { CheckInApi } from "../application/checkInPort";

function signalOption(signal?: AbortSignal): { signal?: AbortSignal } {
  return signal !== undefined ? { signal } : {};
}

export function createCheckInApi(request: HttpRequestFn): CheckInApi {
  return {
    getPreview: (plannedDishId, signal) =>
      request({
        path: `/api/v1/kitchen/planned-dishes/${encodeURIComponent(plannedDishId)}/check-in-preview`,
        schema: checkInPreviewResponseSchema,
        ...signalOption(signal),
      }),
    submitCheckIn: (plannedDishId, { clientCommandId, ...payload }) =>
      captureWrite(
        {
          type: "PLANNED_DISH_CHECK_IN",
          payload: { ...payload, plannedDishId },
          clientCommandId,
          label: "Check-in đã nấu",
        },
        () =>
          request({
            path: `/api/v1/kitchen/planned-dishes/${encodeURIComponent(plannedDishId)}/check-in`,
            method: "POST",
            body: checkInPlannedDishRequestSchema.parse({
              ...payload,
              clientCommandId,
            }),
            schema: checkInPlannedDishResponseSchema,
          }),
      ),
  };
}
