import { useReconnectErrorState } from "../../../shared/hooks/useOnReconnect";
import type {
  MarketIngredientGroup,
  PlannedDishDto,
  SuggestionItemDto,
} from "@trinhquocthinh/contracts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { getErrorMessage } from "../../../shared/utils/errors/getErrorMessage";
import {
  getOrCreateSwapCommand,
  isTargetGoneError,
  runSwapRequest,
  type PendingSwapCommand,
} from "./marketSwapActions";
import type { PlannedDishConflictState } from "./plannedDishCommands";
import {
  buildSwapCandidatesQueryKey,
  PLANNED_DISHES_QUERY_KEY,
  type PlannedDishesApi,
} from "./plannedDishesPort";

export interface UseMarketSwapCallbacks {
  onSwapSuccess: (statusText: string) => void;
  onSwapConflict: (conflict: PlannedDishConflictState) => void;
  onTargetGone: (message: string) => void;
}

function useSwapExecutor(
  api: PlannedDishesApi,
  callbacksRef: { current: UseMarketSwapCallbacks },
  onResetSheet: () => void,
  onClearSelection: () => void,
) {
  const queryClient = useQueryClient();
  const isSwappingRef = useRef(false);
  const pendingRef = useRef<PendingSwapCommand | null>(null);
  const [isSwapping, setIsSwapping] = useState(false);
  const [swapError, setSwapError] = useReconnectErrorState<string | null>(null);
  const [canRetrySwap, setCanRetrySwap] = useState(false);

  const clearError = () => {
    setSwapError(null);
    setCanRetrySwap(false);
  };
  const execute = async (cmd: PendingSwapCommand): Promise<boolean> => {
    if (isSwappingRef.current) return false;
    isSwappingRef.current = true;
    setIsSwapping(true);
    clearError();
    const res = await runSwapRequest(api, queryClient, cmd);
    isSwappingRef.current = false;
    setIsSwapping(false);
    if (res.ok) {
      pendingRef.current = null;
      onResetSheet();
      callbacksRef.current.onSwapSuccess(res.statusText);
      return true;
    }
    const fx = res.effects;
    pendingRef.current = fx.retryable ? cmd : null;
    if (fx.closeSheet) onResetSheet();
    if (fx.clearSelection) onClearSelection();
    setSwapError(fx.sheetError, res.error);
    setCanRetrySwap(fx.retryable);
    if (fx.conflict) callbacksRef.current.onSwapConflict(fx.conflict);
    if (fx.bannerError) callbacksRef.current.onTargetGone(fx.bannerError);
    return false;
  };
  return {
    isSwapping,
    isSwappingRef,
    pendingRef,
    swapError,
    canRetrySwap,
    clearError,
    clearPending: () => {
      pendingRef.current = null;
    },
    execute,
    retry: () =>
      pendingRef.current ? execute(pendingRef.current) : Promise.resolve(false),
  };
}

function useSwapCandidatesQuery(
  api: PlannedDishesApi,
  state: ReturnType<typeof useSwapSelectionState>,
  onTargetGone: (message: string) => void,
) {
  const { target, marketGroup, includeDisliked } = state;
  return useQuery({
    queryKey: buildSwapCandidatesQueryKey(
      target?.id ?? "",
      marketGroup,
      includeDisliked,
    ),
    queryFn: async ({ signal }) => {
      try {
        return await api.getSwapCandidates(
          target!.id,
          marketGroup ? { marketGroup, includeDisliked } : { includeDisliked },
          signal,
        );
      } catch (error) {
        if (isTargetGoneError(error)) onTargetGone(getErrorMessage(error));
        throw error;
      }
    },
    enabled: target !== null,
    staleTime: 0,
  });
}

function useSwapSelectionState() {
  const [target, setTarget] = useState<PlannedDishDto | null>(null);
  const [marketGroup, setMarketGroup] = useState<MarketIngredientGroup | null>(
    null,
  );
  const [includeDisliked, setIncludeDisliked] = useState(false);
  const [selectedDish, setSelectedDish] = useState<SuggestionItemDto | null>(
    null,
  );
  const [prevItems, setPrevItems] = useState<
    readonly SuggestionItemDto[] | null
  >(null);

  return {
    target,
    setTarget,
    marketGroup,
    setMarketGroup,
    includeDisliked,
    setIncludeDisliked,
    selectedDish,
    setSelectedDish,
    prevItems,
    setPrevItems,
  };
}

function buildSwapHandlers(
  state: ReturnType<typeof useSwapSelectionState>,
  executor: ReturnType<typeof useSwapExecutor>,
  visibleSelected: SuggestionItemDto | null,
  refetch: () => void,
) {
  return {
    openSwap: (item: PlannedDishDto) => {
      executor.clearPending();
      executor.clearError();
      state.setTarget(item);
      state.setMarketGroup(null);
      state.setIncludeDisliked(false);
      state.setSelectedDish(null);
    },
    closeSwap: () => {
      if (executor.isSwappingRef.current) return;
      executor.clearPending();
      executor.clearError();
      state.setTarget(null);
      state.setSelectedDish(null);
    },
    setMarketGroup: (next: MarketIngredientGroup | null) => {
      if (executor.isSwappingRef.current) return;
      state.setMarketGroup(next);
      executor.clearError();
    },
    setIncludeDisliked: (next: boolean) => {
      if (executor.isSwappingRef.current) return;
      state.setIncludeDisliked(next);
      executor.clearError();
    },
    selectDish: (item: SuggestionItemDto) => {
      if (executor.isSwappingRef.current) return;
      if (executor.pendingRef.current?.replacementDishId !== item.dish.id) {
        executor.clearPending();
      }
      executor.clearError();
      state.setSelectedDish(item);
    },
    confirmSwap: () => {
      if (!state.target || !visibleSelected) return Promise.resolve(false);
      return executor.execute(
        getOrCreateSwapCommand(
          executor.pendingRef.current,
          state.target,
          visibleSelected,
        ),
      );
    },
    retrySwap: executor.retry,
    retryLoad: refetch,
  };
}

export function useMarketSwap(
  api: PlannedDishesApi,
  callbacks: UseMarketSwapCallbacks,
) {
  const queryClient = useQueryClient();
  const state = useSwapSelectionState();
  const callbacksRef = useRef(callbacks);
  useEffect(() => {
    callbacksRef.current = callbacks;
  }, [callbacks]);

  const resetSheet = () => {
    state.setTarget(null);
    state.setSelectedDish(null);
  };
  const executor = useSwapExecutor(api, callbacksRef, resetSheet, () =>
    state.setSelectedDish(null),
  );
  const onTargetGone = (message: string) => {
    executor.clearPending();
    executor.clearError();
    resetSheet();
    void queryClient.invalidateQueries({ queryKey: PLANNED_DISHES_QUERY_KEY });
    callbacksRef.current.onTargetGone(message);
  };
  const query = useSwapCandidatesQuery(api, state, onTargetGone);
  const items = query.data?.items ?? null;

  if (items !== state.prevItems) {
    state.setPrevItems(items);
    if (
      items !== null &&
      state.selectedDish !== null &&
      !items.some((i) => i.dish.id === state.selectedDish!.dish.id)
    ) {
      state.setSelectedDish(null);
    }
  }
  const visibleSelected =
    state.selectedDish &&
    items?.some((i) => i.dish.id === state.selectedDish!.dish.id)
      ? state.selectedDish
      : null;

  return {
    target: state.target,
    marketGroup: state.marketGroup,
    includeDisliked: state.includeDisliked,
    items,
    hiddenDislikedCount: query.data?.hiddenDislikedCount ?? 0,
    isLoading: query.isPending && query.data === undefined,
    loadError:
      query.error && !isTargetGoneError(query.error) ? query.error : null,
    selectedDishId: visibleSelected?.dish.id ?? null,
    isSwapping: executor.isSwapping,
    swapError: executor.swapError,
    canRetrySwap: executor.canRetrySwap,
    ...buildSwapHandlers(state, executor, visibleSelected, () => {
      void query.refetch();
    }),
  };
}
