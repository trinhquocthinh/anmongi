import {
  dishListResponseSchema,
  kitchenProfileResponseSchema,
  memberPreferenceDtoSchema,
  memberPreferencesResponseSchema,
  putMemberPreferenceSchema,
  upsertKitchenProfileSchema,
} from "@trinhquocthinh/contracts";
import type { HttpRequestFn } from "../../../shared/api/httpClient";
import type { KitchenProfileApi } from "../application/kitchenProfilePort";

function signalOption(signal?: AbortSignal): { signal?: AbortSignal } {
  return signal !== undefined ? { signal } : {};
}

export function createKitchenProfileApi(
  request: HttpRequestFn,
): KitchenProfileApi {
  return {
    getProfile: (signal) =>
      request({
        path: "/api/v1/kitchen/profile",
        schema: kitchenProfileResponseSchema,
        ...signalOption(signal),
      }),
    putProfile: (body) =>
      request({
        path: "/api/v1/kitchen/profile",
        method: "PUT",
        body: upsertKitchenProfileSchema.parse(body),
        schema: kitchenProfileResponseSchema,
      }),
    getMemberPreferences: (signal) =>
      request({
        path: "/api/v1/kitchen/member-preferences",
        schema: memberPreferencesResponseSchema,
        ...signalOption(signal),
      }),
    putMemberPreference: (memberId, body) =>
      request({
        path: `/api/v1/kitchen/member-preferences/${encodeURIComponent(memberId)}`,
        method: "PUT",
        body: putMemberPreferenceSchema.parse(body),
        schema: memberPreferenceDtoSchema,
      }),
    getDishes: (signal) =>
      request({
        path: "/api/v1/kitchen/dishes",
        schema: dishListResponseSchema,
        ...signalOption(signal),
      }),
  };
}
