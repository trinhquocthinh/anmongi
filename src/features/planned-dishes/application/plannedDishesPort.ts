import type { SavedLocally } from "../../../shared/utils/offline/SavedLocally";
import type {
  AddPlannedDishRequest,
  DishRole,
  MarketIngredientGroup,
  PatchPlannedDishRequest,
  PlannedDishDto,
  PlannedDishQueueDto,
  ReorderPlannedDishesRequest,
  SuggestionResponse,
  SwapCandidatesResponse,
  SwapPlannedDishRequest,
  SwapPlannedDishResponse,
} from "@trinhquocthinh/contracts";
import type { SuggestionRoleFilter } from "../domain/suggestionMeta";

export const PLANNED_DISHES_QUERY_KEY = ["kitchen", "planned-dishes"] as const;
export const SUGGESTIONS_QUERY_KEY_PREFIX = ["kitchen", "suggestions"] as const;
export const SWAP_CANDIDATES_QUERY_KEY_PREFIX = [
  "kitchen",
  "swap-candidates",
] as const;

export function buildSuggestionsQueryKey(
  role: SuggestionRoleFilter,
  includeDisliked: boolean,
) {
  return ["kitchen", "suggestions", { role, includeDisliked }] as const;
}

export function buildSwapCandidatesQueryKey(
  plannedDishId: string,
  marketGroup: MarketIngredientGroup | null,
  includeDisliked: boolean,
) {
  return [
    "kitchen",
    "swap-candidates",
    plannedDishId,
    { marketGroup, includeDisliked },
  ] as const;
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
  getSwapCandidates(
    id: string,
    params: {
      marketGroup?: MarketIngredientGroup;
      ingredientId?: string;
      includeDisliked: boolean;
    },
    signal?: AbortSignal,
  ): Promise<SwapCandidatesResponse>;
  swapPlannedDish(
    id: string,
    body: SwapPlannedDishRequest,
  ): Promise<SwapPlannedDishResponse | SavedLocally>;
}
