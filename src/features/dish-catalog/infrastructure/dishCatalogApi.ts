import {
  dishListResponseSchema,
  kitchenProfileResponseSchema,
  pantryLotListResponseSchema,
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
    getOpenPantryIngredientIds: async (signal) => {
      try {
        const res = await request({
          path: "/api/v1/kitchen/pantry-lots",
          schema: pantryLotListResponseSchema,
          ...signalOption(signal),
        });
        const ids = new Set<string>();
        for (const lot of res.lots) {
          if (
            lot.ingredientId &&
            lot.derivedStatus !== "USED_UP" &&
            lot.derivedStatus !== "DISCARDED" &&
            lot.derivedStatus !== "REVIEW"
          ) {
            ids.add(lot.ingredientId);
          }
        }
        return ids;
      } catch {
        return new Set<string>();
      }
    },
  };
}
