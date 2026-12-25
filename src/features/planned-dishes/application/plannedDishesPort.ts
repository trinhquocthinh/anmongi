import type {
  AddPlannedDishRequest,
  DishRole,
  PatchPlannedDishRequest,
  PlannedDishDto,
  PlannedDishQueueDto,
  ReorderPlannedDishesRequest,
  SuggestionResponse,
} from "@trinhquocthinh/contracts";
import type { SuggestionRoleFilter } from "../domain/suggestionMeta";

export const PLANNED_DISHES_QUERY_KEY = ["kitchen", "planned-dishes"] as const;
export const SUGGESTIONS_QUERY_KEY_PREFIX = ["kitchen", "suggestions"] as const;

export function buildSuggestionsQueryKey(
  role: SuggestionRoleFilter,
  includeDisliked: boolean,
) {
  return ["kitchen", "suggestions", { role, includeDisliked }] as const;
}

export interface PlannedDishesApi {
  getQueue(signal?: AbortSignal): Promise<PlannedDishQueueDto>;
  addPlannedDish(body: AddPlannedDishRequest): Promise<PlannedDishDto>;
  patchPlannedDish(
    id: string,
    body: PatchPlannedDishRequest,
  ): Promise<PlannedDishQueueDto>;
  reorderPlannedDishes(
    body: ReorderPlannedDishesRequest,
  ): Promise<PlannedDishQueueDto>;
  removePlannedDish(
    id: string,
    params: { expectedVersion: number; clientCommandId: string },
  ): Promise<PlannedDishQueueDto>;
  getSuggestions(
    params: { role?: DishRole; includeDisliked: boolean },
    signal?: AbortSignal,
  ): Promise<SuggestionResponse>;
}
