import type {
  MarketIngredientGroup,
  PlannedDishDto,
} from "@trinhquocthinh/contracts";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { getErrorMessage } from "../../../shared/utils/errors/getErrorMessage";
import { isTargetGoneError } from "./marketSwapActions";
import type { PlannedDishesApi } from "./plannedDishesPort";
import { swapCandidatesQueryOptions } from "./swapCandidatesQueryOptions";

export function useSwapCandidatesQuery(
  api: PlannedDishesApi,
  state: {
    target: PlannedDishDto | null;
    marketGroup: MarketIngredientGroup | null;
    includeDisliked: boolean;
  },
  onTargetGone: (message: string) => void,
) {
  const { target, marketGroup, includeDisliked } = state;
  const query = useQuery({
    ...swapCandidatesQueryOptions(
      api,
      target?.id ?? "",
      marketGroup,
      includeDisliked,
    ),
    enabled: target !== null,
  });
  const handledError = useRef<unknown>(null);
  useEffect(() => {
    if (!target) {
      handledError.current = null;
      return;
    }
    if (
      query.isError &&
      isTargetGoneError(query.error) &&
      handledError.current !== query.error
    ) {
      handledError.current = query.error;
      onTargetGone(getErrorMessage(query.error));
    }
  }, [target, query.isError, query.error, onTargetGone]);
  return query;
}
