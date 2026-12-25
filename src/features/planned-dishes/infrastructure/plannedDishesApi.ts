import {
  addPlannedDishRequestSchema,
  patchPlannedDishRequestSchema,
  plannedDishDtoSchema,
  plannedDishQueueSchema,
  removePlannedDishHeaderSchema,
  removePlannedDishQuerySchema,
  reorderPlannedDishesRequestSchema,
  suggestionResponseSchema,
} from "@trinhquocthinh/contracts";
import type { HttpRequestFn } from "../../../shared/api/httpClient";
import type { PlannedDishesApi } from "../application/plannedDishesPort";

function signalOption(signal?: AbortSignal): { signal?: AbortSignal } {
  return signal !== undefined ? { signal } : {};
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
  };
}
