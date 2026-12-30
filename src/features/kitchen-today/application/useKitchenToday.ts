import type { DishRole, SuggestionItemDto } from "@trinhquocthinh/contracts";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { DEFROST_REMINDER_QUERY_KEY } from "../../../shared/constants/defrostReminderQueryKey";
import {
  PANTRY_LOTS_QUERY_KEY,
  PANTRY_USE_SOON_QUERY_KEY,
} from "../../pantry-lots/application/pantryLotsPort";
import {
  PLANNED_DISHES_QUERY_KEY,
  SUGGESTIONS_QUERY_KEY_PREFIX,
} from "../../planned-dishes/application/plannedDishesPort";
import { sortPlannedDishes } from "../domain/kitchenTodayMeta";
import type { KitchenTodayApi } from "./kitchenTodayPort";
import { useMarkDefrostDone } from "./useMarkDefrostDone";
import { useTodayQueueActions } from "./useTodayQueueActions";

export type TodaySuggestionFilter = "ALL" | DishRole;

function useTodayQueries(api: KitchenTodayApi, isReadOnly: boolean) {
  const defrostQuery = useQuery({
    queryKey: DEFROST_REMINDER_QUERY_KEY,
    queryFn: ({ signal }) => api.getDefrostReminder(signal),
    enabled: !isReadOnly,
  });
  const queueQuery = useQuery({
    queryKey: PLANNED_DISHES_QUERY_KEY,
    queryFn: ({ signal }) => api.getQueue(signal),
  });
  const useSoonQuery = useQuery({
    queryKey: PANTRY_USE_SOON_QUERY_KEY,
    queryFn: ({ signal }) => api.getUseSoon(signal),
  });
  const lotsQuery = useQuery({
    queryKey: PANTRY_LOTS_QUERY_KEY,
    queryFn: ({ signal }) => api.getPantryLots(signal),
  });
  const suggestionsQuery = useQuery({
    queryKey: [...SUGGESTIONS_QUERY_KEY_PREFIX, "today", false],
    queryFn: ({ signal }) =>
      api.getSuggestions({ includeDisliked: false }, signal),
    retry: false,
  });
  return {
    defrostQuery,
    queueQuery,
    useSoonQuery,
    lotsQuery,
    suggestionsQuery,
  };
}

function filterSuggestions(
  items: readonly SuggestionItemDto[] | undefined,
  filter: TodaySuggestionFilter,
): SuggestionItemDto[] {
  const raw = items ?? [];
  return (
    filter === "ALL" ? raw : raw.filter((item) => item.dish.role === filter)
  ).slice(0, 3);
}

function buildRetryHandlers(
  queries: ReturnType<typeof useTodayQueries>,
  isReadOnly: boolean,
) {
  return {
    retryReminder: () => void queries.defrostQuery.refetch(),
    retryQueue: () => void queries.queueQuery.refetch(),
    retryMain: () => {
      if (!isReadOnly) void queries.defrostQuery.refetch();
      void queries.queueQuery.refetch();
    },
    retryUseSoon: () => void queries.useSoonQuery.refetch(),
  };
}

function deriveTodayCore(
  queries: ReturnType<typeof useTodayQueries>,
  isReadOnly: boolean,
) {
  const { defrostQuery, queueQuery, useSoonQuery, lotsQuery } = queries;
  const reminder = isReadOnly ? null : (defrostQuery.data?.reminder ?? null);
  const reminderError = isReadOnly ? null : defrostQuery.error;
  const queueError = queueQuery.error;
  const isReminderLoading = !isReadOnly && defrostQuery.isPending;
  const isQueueLoading = queueQuery.isPending;
  const useSoonItems = useSoonQuery.data?.items ?? [];
  return {
    reminder,
    reminderError,
    queueError,
    isReminderLoading,
    isQueueLoading,
    useSoonItems,
    readinessLots: lotsQuery.data?.lots ?? useSoonItems,
    useSoonOverflowCount: useSoonQuery.data?.overflowCount ?? 0,
    useSoonError: useSoonQuery.error,
    isBothMainError: Boolean(reminderError && queueError),
  };
}

export function useKitchenToday(
  api: KitchenTodayApi,
  {
    isReadOnly,
    onFocusFallback,
  }: { isReadOnly: boolean; onFocusFallback: () => void },
) {
  const [suggestionFilter, setSuggestionFilter] =
    useState<TodaySuggestionFilter>("ALL");
  const queries = useTodayQueries(api, isReadOnly);
  const core = deriveTodayCore(queries, isReadOnly);
  const queueItems = useMemo(
    () =>
      queries.queueQuery.data
        ? sortPlannedDishes(queries.queueQuery.data.items)
        : [],
    [queries.queueQuery.data],
  );
  const nextDish = queueItems[0] ?? null;
  const rawSuggestions = queries.suggestionsQuery.data?.items;
  const suggestions = useMemo(
    () => filterSuggestions(rawSuggestions, suggestionFilter),
    [rawSuggestions, suggestionFilter],
  );

  return {
    ...core,
    nextDish,
    queueItems,
    suggestions,
    hasAnySuggestions: (rawSuggestions?.length ?? 0) > 0,
    suggestionFilter,
    setSuggestionFilter,
    isEmpty:
      !core.isReminderLoading &&
      !core.isQueueLoading &&
      !core.reminderError &&
      !core.queueError &&
      core.reminder === null &&
      nextDish === null,
    ...useMarkDefrostDone(api, core.reminder, onFocusFallback),
    ...useTodayQueueActions(
      api,
      queueItems,
      queries.queueQuery.data?.queueVersion ?? 0,
      isReadOnly,
    ),
    ...buildRetryHandlers(queries, isReadOnly),
  };
}
