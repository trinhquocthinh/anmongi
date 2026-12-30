import { useQuery } from "@tanstack/react-query";
import { KITCHEN_DISHES_QUERY_KEY } from "../../../shared/constants/kitchenDishesQueryKey";
import { KITCHEN_PROFILE_QUERY_KEY } from "../../../shared/constants/kitchenProfileQueryKey";
import type { DishCatalogApi } from "./dishCatalogPort";

const EMPTY_SET: ReadonlySet<string> = new Set();

export function useOpenPantryIngredients(
  api: DishCatalogApi,
  enabled: boolean,
): ReadonlySet<string> {
  const query = useQuery({
    queryKey: ["kitchen", "pantry-lot-ingredients"],
    enabled: enabled && Boolean(api.getOpenPantryIngredientIds),
    queryFn: ({ signal }) =>
      api.getOpenPantryIngredientIds
        ? api.getOpenPantryIngredientIds(signal)
        : Promise.resolve(EMPTY_SET),
    staleTime: 30_000,
  });
  return query.data ?? EMPTY_SET;
}

export function useDishCatalog(api: DishCatalogApi) {
  const dishesQuery = useQuery({
    queryKey: KITCHEN_DISHES_QUERY_KEY,
    queryFn: ({ signal }) => api.getDishes(signal),
  });
  const profileQuery = useQuery({
    queryKey: KITCHEN_PROFILE_QUERY_KEY,
    queryFn: ({ signal }) => api.getProfile(signal),
  });

  const dishes = dishesQuery.data?.dishes ?? null;
  const ingredients = dishesQuery.data?.ingredients ?? [];
  const profile = profileQuery.data?.profile ?? null;

  return {
    dishes,
    ingredients,
    profile,
    isLoading: dishesQuery.isPending && dishes === null,
    loadError: dishesQuery.error ?? profileQuery.error,
    retryLoad: () => {
      void dishesQuery.refetch();
      if (profileQuery.isError) void profileQuery.refetch();
    },
  };
}
