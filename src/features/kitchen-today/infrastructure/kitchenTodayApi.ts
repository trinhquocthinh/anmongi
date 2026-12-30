import {
  defrostReminderResponseSchema,
  markDefrostDoneRequestSchema,
  markDefrostDoneResponseSchema,
} from "@trinhquocthinh/contracts";
import type { HttpRequestFn } from "../../../shared/api/httpClient";
import { createPantryLotsApi } from "../../pantry-lots/infrastructure/pantryLotsApi";
import { createPlannedDishesApi } from "../../planned-dishes/infrastructure/plannedDishesApi";
import type { KitchenTodayApi } from "../application/kitchenTodayPort";

function signalOption(signal?: AbortSignal): { signal?: AbortSignal } {
  return signal !== undefined ? { signal } : {};
}

export function createKitchenTodayApi(request: HttpRequestFn): KitchenTodayApi {
  const plannedDishesApi = createPlannedDishesApi(request);
  const pantryLotsApi = createPantryLotsApi(request);

  return {
    getDefrostReminder: (signal) =>
      request({
        path: "/api/v1/kitchen/defrost-reminder",
        schema: defrostReminderResponseSchema,
        ...signalOption(signal),
      }),
    markDefrostDone: (reminderId, body) =>
      request({
        path: `/api/v1/kitchen/defrost-reminders/${encodeURIComponent(reminderId)}/done`,
        method: "POST",
        body: markDefrostDoneRequestSchema.parse(body),
        schema: markDefrostDoneResponseSchema,
      }),
    getQueue: (signal) => plannedDishesApi.getQueue(signal),
    getUseSoon: (signal) => pantryLotsApi.getUseSoon(signal),
    getPantryLots: (signal) => pantryLotsApi.getPantryLots(signal),
    getSuggestions: (params, signal) =>
      plannedDishesApi.getSuggestions(params, signal),
    reorderPlannedDishes: (body) => plannedDishesApi.reorderPlannedDishes(body),
    addPlannedDish: (body) => plannedDishesApi.addPlannedDish(body),
  };
}
