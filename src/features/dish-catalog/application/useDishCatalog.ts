import { useQuery } from "@tanstack/react-query";
import { KITCHEN_DISHES_QUERY_KEY } from "../../../shared/constants/kitchenDishesQueryKey";
import { KITCHEN_PROFILE_QUERY_KEY } from "../../../shared/constants/kitchenProfileQueryKey";
import type { DishCatalogApi } from "./dishCatalogPort";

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
  const profile = profileQuery.data?.profile ?? null;

  return {
    dishes,
    profile,
    isLoading: dishesQuery.isPending && dishes === null,
    loadError: dishesQuery.error ?? profileQuery.error,
    retryLoad: () => {
      void dishesQuery.refetch();
      if (profileQuery.isError) void profileQuery.refetch();
    },
  };
}
