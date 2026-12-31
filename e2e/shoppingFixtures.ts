import type {
  ShoppingListResponse,
  SupplyNeedDto,
} from "@trinhquocthinh/contracts";
import { PLANNED_ID_1 } from "./apiBaseFixtures";
export function makeShoppingItem(
  patch: Partial<SupplyNeedDto> = {},
): SupplyNeedDto {
  return {
    id: "88888888-8888-4888-8888-888888888881",
    label: "Cá lóc",
    normalizedKey: "cá lóc",
    ingredientId: "ing_fish",
    aisle: "MEAT_SEAFOOD",
    status: "OPEN",
    sourceRefs: [
      {
        kind: "PLANNED_DISH",
        plannedDishId: PLANNED_ID_1,
        dishName: "Cá kho tộ",
        servings: 3,
        isMainIngredient: true,
      },
    ],
    totalServingsForMain: 3,
    pantryStockBadge: "NONE",
    hasUseSoonLot: false,
    storedLotId: null,
    isStorableCategory: true,
    defaultCategoryCode: "RAW_MEAT_SEAFOOD",
    defaultStorageZone: "CHILLER",
    defaultLotSize: "SINGLE_MEAL",
    ...patch,
  };
}
export function makeShoppingList(): ShoppingListResponse {
  const blank = () => ({
    MEAT_SEAFOOD: [],
    VEG_HERB: [],
    CHILLED_EGG_TOFU: [],
    DRY_SEASONING: [],
    OTHER: [],
  });
  return {
    toBuy: { ...blank(), MEAT_SEAFOOD: [makeShoppingItem()] },
    inStockCheck: {
      ...blank(),
      VEG_HERB: [
        makeShoppingItem({
          id: "88888888-8888-4888-8888-888888888882",
          label: "Rau cải",
          aisle: "VEG_HERB",
          ingredientId: "ing_greens",
          pantryStockBadge: "REVIEW_NEEDED",
          sourceRefs: [],
          totalServingsForMain: null,
          defaultCategoryCode: "LEAFY_VEG_TOFU",
        }),
      ],
    },
    boughtPendingStore: [
      makeShoppingItem({
        id: "88888888-8888-4888-8888-888888888883",
        label: "Thịt ba chỉ",
        ingredientId: "ing_pork",
        status: "BOUGHT",
        sourceRefs: [],
      }),
    ],
  };
}
