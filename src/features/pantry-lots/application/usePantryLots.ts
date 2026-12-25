import { useQuery } from "@tanstack/react-query";
import { KITCHEN_DISHES_QUERY_KEY } from "../../../shared/constants/kitchenDishesQueryKey";
import {
  PANTRY_LOTS_QUERY_KEY,
  PANTRY_USE_SOON_QUERY_KEY,
  type PantryLotsApi,
} from "./pantryLotsPort";

export function usePantryLots(api: PantryLotsApi) {
  const lotsQuery = useQuery({
    queryKey: PANTRY_LOTS_QUERY_KEY,
    queryFn: ({ signal }) => api.getPantryLots(signal),
  });
  const useSoonQuery = useQuery({
    queryKey: PANTRY_USE_SOON_QUERY_KEY,
    queryFn: ({ signal }) => api.getUseSoon(signal),
  });
  const dishesQuery = useQuery({
    queryKey: KITCHEN_DISHES_QUERY_KEY,
    queryFn: ({ signal }) => api.getDishes(signal),
  });

  const lots = lotsQuery.data?.lots ?? null;
  const useSoon = useSoonQuery.data ?? null;

  return {
    lots,
    isLotsLoading: lotsQuery.isPending && lots === null,
    lotsError: lotsQuery.error,
    useSoonItems: useSoon?.items ?? [],
    useSoonOverflowCount: useSoon?.overflowCount ?? 0,
    useSoonError: useSoonQuery.error,
    ingredients: dishesQuery.data?.ingredients ?? [],
    retryLots: () => {
      void lotsQuery.refetch();
    },
    retryUseSoon: () => {
      void useSoonQuery.refetch();
    },
  };
}
