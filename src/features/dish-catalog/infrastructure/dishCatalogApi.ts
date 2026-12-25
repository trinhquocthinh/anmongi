import {
  dishListResponseSchema,
  kitchenProfileResponseSchema,
  upsertKitchenProfileSchema,
} from "@trinhquocthinh/contracts";
import type { HttpRequestFn } from "../../../shared/api/httpClient";
import type { DishCatalogApi } from "../application/dishCatalogPort";

function signalOption(signal?: AbortSignal): { signal?: AbortSignal } {
  return signal !== undefined ? { signal } : {};
}

export function createDishCatalogApi(request: HttpRequestFn): DishCatalogApi {
  return {
    getDishes: (signal) =>
      request({
        path: "/api/v1/kitchen/dishes",
        schema: dishListResponseSchema,
        ...signalOption(signal),
      }),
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
  };
}
