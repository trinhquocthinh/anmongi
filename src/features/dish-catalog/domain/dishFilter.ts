import type { DishDto } from "@trinhquocthinh/contracts";
import {
  matchesMarketGroup,
  normalizeVietnameseText,
  resolveIngredientNames,
  type DishMarketGroup,
} from "./dishMarketGroup";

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

const EMPTY_INGREDIENTS: ReadonlyMap<string, string> = new Map();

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
  marketGroup: DishMarketGroup | null = null,
  ingredientNames: ReadonlyMap<string, string> = EMPTY_INGREDIENTS,
): DishDto[] {
  const normalizedQuery = normalizeVietnameseText(query);
  return dishes.filter((dish) => {
    if (!matchesFilter(dish, filter)) return false;
    if (
      marketGroup !== null &&
      !matchesMarketGroup(dish, marketGroup, ingredientNames)
    ) {
      return false;
    }
    if (normalizedQuery.length === 0) return true;
    const names = resolveIngredientNames(
      dish.mainIngredientIds,
      ingredientNames,
    );
    const searchable = normalizeVietnameseText([dish.name, ...names].join(" "));
    return searchable.includes(normalizedQuery);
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
