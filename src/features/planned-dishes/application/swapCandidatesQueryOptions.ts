import { queryOptions } from "@tanstack/react-query";
import type { MarketIngredientGroup } from "@trinhquocthinh/contracts";
import {
  buildSwapCandidatesQueryKey,
  type PlannedDishesApi,
} from "./plannedDishesPort";

export function swapCandidatesQueryOptions(
  api: PlannedDishesApi,
  targetId: string,
  marketGroup: MarketIngredientGroup | null = null,
  includeDisliked = false,
) {
  return queryOptions({
    queryKey: buildSwapCandidatesQueryKey(
      targetId,
      marketGroup,
      includeDisliked,
    ),
    queryFn: ({ signal }) =>
      api.getSwapCandidates(
        targetId,
        marketGroup ? { marketGroup, includeDisliked } : { includeDisliked },
        signal,
      ),
    gcTime: 24 * 60 * 60 * 1000,
    staleTime: 0,
  });
}
