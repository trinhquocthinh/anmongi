import {
  createPantryLotBatchSchema,
  createPantryLotBatchResponseSchema,
  createPantryLotSchema,
  dishListResponseSchema,
  pantryLotDtoSchema,
  pantryLotListResponseSchema,
  useSoonViewDtoSchema,
} from "@trinhquocthinh/contracts";
import type { HttpRequestFn } from "../../../shared/api/httpClient";
import type { PantryLotsApi } from "../application/pantryLotsPort";

function signalOption(signal?: AbortSignal): { signal?: AbortSignal } {
  return signal !== undefined ? { signal } : {};
}

export function createPantryLotsApi(request: HttpRequestFn): PantryLotsApi {
  return {
    getPantryLots: (signal) =>
      request({
        path: "/api/v1/kitchen/pantry-lots",
        schema: pantryLotListResponseSchema,
        ...signalOption(signal),
      }),
    getUseSoon: (signal) =>
      request({
        path: "/api/v1/kitchen/use-soon",
        schema: useSoonViewDtoSchema,
        ...signalOption(signal),
      }),
    createPantryLot: (body) =>
      request({
        path: "/api/v1/kitchen/pantry-lots",
        method: "POST",
        body: createPantryLotSchema.parse(body),
        schema: pantryLotDtoSchema,
      }),
    createPantryLotBatch: (body) =>
      request({
        path: "/api/v1/kitchen/pantry-lots/batch",
        method: "POST",
        body: createPantryLotBatchSchema.parse(body),
        schema: createPantryLotBatchResponseSchema,
      }),
    getDishes: (signal) =>
      request({
        path: "/api/v1/kitchen/dishes",
        schema: dishListResponseSchema,
        ...signalOption(signal),
      }),
  };
}
