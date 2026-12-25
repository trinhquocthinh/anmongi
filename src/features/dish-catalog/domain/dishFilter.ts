import type { DishDto } from "@trinhquocthinh/contracts";

export type DishCatalogFilter = "ALL" | "MAIN" | "SIDE_SOUP_VEG" | "FAVORITE";

export const DISH_FILTER_OPTIONS: ReadonlyArray<{
  value: DishCatalogFilter;
  label: string;
}> = [
  { value: "ALL", label: "Tất cả" },
  { value: "MAIN", label: "Món mặn" },
  { value: "SIDE_SOUP_VEG", label: "Canh/Rau" },
  { value: "FAVORITE", label: "Món ruột" },
];

function normalizeDishSearch(text: string): string {
  return text
    .normalize("NFC")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
}

function matchesFilter(dish: DishDto, filter: DishCatalogFilter): boolean {
  if (filter === "MAIN") return dish.role === "MAIN";
  if (filter === "SIDE_SOUP_VEG") return dish.role === "SIDE_SOUP_VEG";
  if (filter === "FAVORITE") return dish.isFavorite;
  return true;
}

export function filterDishes(
  dishes: readonly DishDto[],
  query: string,
  filter: DishCatalogFilter,
): DishDto[] {
  const normalizedQuery = normalizeDishSearch(query);
  return dishes.filter((dish) => {
    if (!matchesFilter(dish, filter)) return false;
    if (normalizedQuery.length === 0) return true;
    return normalizeDishSearch(dish.name).includes(normalizedQuery);
  });
}

export function buildNextFavoriteIds(params: {
  latestFavoriteIds: readonly string[];
  validDishIds: ReadonlySet<string>;
  dishId: string;
  wantFavorite: boolean;
}): {
  nextFavoriteIds: string[];
  alreadyMatches: boolean;
  dishExists: boolean;
} {
  const dishExists = params.validDishIds.has(params.dishId);
  const seen = new Set<string>();
  const cleanIds: string[] = [];
  for (const id of params.latestFavoriteIds) {
    if (params.validDishIds.has(id) && !seen.has(id)) {
      seen.add(id);
      cleanIds.push(id);
    }
  }
  const currentlyFavorite = seen.has(params.dishId);
  const nextFavoriteIds = params.wantFavorite
    ? currentlyFavorite
      ? cleanIds
      : [...cleanIds, params.dishId]
    : cleanIds.filter((id) => id !== params.dishId);

  return {
    nextFavoriteIds,
    alreadyMatches: currentlyFavorite === params.wantFavorite,
    dishExists,
  };
}
