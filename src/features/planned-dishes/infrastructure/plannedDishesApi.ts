import { captureWrite } from "../../../shared/offline/captureAction";
import {
  addPlannedDishRequestSchema,
  marketIngredientGroupSchema,
  patchPlannedDishRequestSchema,
  plannedDishDtoSchema,
  plannedDishQueueSchema,
  removePlannedDishHeaderSchema,
  removePlannedDishQuerySchema,
  reorderPlannedDishesRequestSchema,
  suggestionResponseSchema,
  swapCandidatesQuerySchema,
  swapCandidatesResponseSchema,
  swapPlannedDishRequestSchema,
  swapPlannedDishResponseSchema,
} from "@trinhquocthinh/contracts";
import type { HttpRequestFn } from "../../../shared/api/httpClient";
import type { PlannedDishesApi } from "../application/plannedDishesPort";

function signalOption(signal?: AbortSignal): { signal?: AbortSignal } {
  return signal !== undefined ? { signal } : {};
}

function createSwapApi(
  request: HttpRequestFn,
): Pick<PlannedDishesApi, "getSwapCandidates" | "swapPlannedDish"> {
  return {
    getSwapCandidates: (
      id,
      { marketGroup, ingredientId, includeDisliked },
      signal,
    ) => {
      const search = new URLSearchParams();
      if (marketGroup) {
        search.set(
          "marketGroup",
          marketIngredientGroupSchema.parse(marketGroup),
        );
      }
      if (ingredientId) search.set("ingredientId", ingredientId);
      search.set("includeDisliked", String(includeDisliked));
      swapCandidatesQuerySchema.parse(Object.fromEntries(search.entries()));
      return request({
        path: `/api/v1/kitchen/planned-dishes/${encodeURIComponent(id)}/swap-candidates?${search.toString()}`,
        schema: swapCandidatesResponseSchema,
        ...signalOption(signal),
      });
    },
    swapPlannedDish: (id, { clientCommandId, ...payload }) =>
      captureWrite(
        {
          type: "PLANNED_DISH_SWAP",
          payload: { ...payload, plannedDishId: id },
          clientCommandId,
          label: "Đổi món ngay tại chợ",
        },
        () =>
          request({
            path: `/api/v1/kitchen/planned-dishes/${encodeURIComponent(id)}/swap`,
            method: "POST",
            body: swapPlannedDishRequestSchema.parse({
              ...payload,
              clientCommandId,
            }),
            schema: swapPlannedDishResponseSchema,
          }),
      ),
  };
}

export function createPlannedDishesApi(
  request: HttpRequestFn,
): PlannedDishesApi {
  return {
    getQueue: (signal) =>
      request({
        path: "/api/v1/kitchen/planned-dishes",
        schema: plannedDishQueueSchema,
        ...signalOption(signal),
      }),
    addPlannedDish: (body) =>
      request({
        path: "/api/v1/kitchen/planned-dishes",
        method: "POST",
        body: addPlannedDishRequestSchema.parse(body),
        schema: plannedDishDtoSchema,
      }),
    patchPlannedDish: (id, body) =>
      request({
        path: `/api/v1/kitchen/planned-dishes/${encodeURIComponent(id)}`,
        method: "PATCH",
        body: patchPlannedDishRequestSchema.parse(body),
        schema: plannedDishQueueSchema,
      }),
    reorderPlannedDishes: (body) =>
      request({
        path: "/api/v1/kitchen/planned-dishes/reorder",
        method: "PUT",
        body: reorderPlannedDishesRequestSchema.parse(body),
        schema: plannedDishQueueSchema,
      }),
    removePlannedDish: (id, params) => {
      const query = removePlannedDishQuerySchema.parse({
        expectedVersion: params.expectedVersion,
      });
      const headers = removePlannedDishHeaderSchema.parse({
        "x-client-command-id": params.clientCommandId,
      });
      return request({
        path: `/api/v1/kitchen/planned-dishes/${encodeURIComponent(id)}?expectedVersion=${query.expectedVersion}`,
        method: "DELETE",
        headers,
        schema: plannedDishQueueSchema,
      });
    },
    getSuggestions: ({ role, includeDisliked }, signal) => {
      const search = new URLSearchParams();
      if (role) search.set("role", role);
      search.set("includeDisliked", String(includeDisliked));
      return request({
        path: `/api/v1/kitchen/suggestions?${search.toString()}`,
        schema: suggestionResponseSchema,
        ...signalOption(signal),
      });
    },
    ...createSwapApi(request),
  };
}
