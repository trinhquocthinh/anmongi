import type {
  DishDto,
  PantryLotDto,
  PlannedDishDto,
  SuggestionItemDto,
} from "@trinhquocthinh/contracts";

export const HOUSEHOLD_ID = "99999999-9999-4999-8999-999999999901";
export const MEMBER_ID_1 = "22222222-2222-4222-8222-222222222201";
export const MEMBER_ID_2 = "22222222-2222-4222-8222-222222222202";
export const PLANNED_ID_1 = "11111111-1111-4111-8111-111111111101";
export const PLANNED_ID_2 = "11111111-1111-4111-8111-111111111102";
export const REMINDER_ID_1 = "44444444-4444-4444-8444-444444444401";
export const LOT_ID_1 = "55555555-5555-4555-8555-555555555501";
export const LOT_ID_2 = "55555555-5555-4555-8555-555555555502";
export const LOT_ID_3 = "55555555-5555-4555-8555-555555555503";

export function makeDish(overrides: Partial<DishDto> = {}): DishDto {
  return {
    id: "dish_seed_ca_kho",
    sourceType: "SEED",
    catalogVersion: "v1",
    name: "Cá kho tộ",
    role: "MAIN",
    regions: ["SOUTH"],
    cookMethod: "BRAISE",
    mainIngredientIds: ["ing_fish"],
    subIngredientIds: [],
    prepTags: ["SOFT"],
    prepAdjustments: [],
    isFavorite: true,
    ...overrides,
  };
}

export function makeLot(overrides: Partial<PantryLotDto> = {}): PantryLotDto {
  return {
    id: LOT_ID_1,
    ingredientId: "ing_pork",
    label: "Thịt ba chỉ",
    categoryCode: "RAW_MEAT_SEAFOOD",
    storageZone: "CHILLER",
    lotSize: "SINGLE_MEAL",
    freezerGeneration: 0,
    originDate: "2026-12-24",
    reviewDate: "2026-12-26",
    packageExpiryDate: null,
    derivedStatus: "USE_SOON",
    sourceSupplyNeedId: null,
    createdAt: "2026-12-24T08:00:00Z",
    ...overrides,
  };
}

export function makePlannedDish(
  overrides: Partial<PlannedDishDto> = {},
): PlannedDishDto {
  return {
    id: PLANNED_ID_1,
    dishId: "dish_seed_ca_kho",
    dishSnapshot: {
      name: "Cá kho tộ",
      role: "MAIN",
      mainIngredients: [
        { ingredientId: "ing_fish", label: "Cá lóc", aisle: "MEAT_SEAFOOD" },
      ],
      subIngredients: [],
    },
    servings: 3,
    sortOrder: 1,
    status: "PLANNED",
    version: 1,
    createdAt: "2026-12-25T10:00:00Z",
    updatedAt: "2026-12-25T10:00:00Z",
    ...overrides,
  };
}

export function makeSuggestion(
  overrides: Partial<SuggestionItemDto> = {},
): SuggestionItemDto {
  return {
    dish: makeDish({
      id: "dish_seed_thit_kho",
      name: "Thịt kho trứng",
      mainIngredientIds: ["ing_pork"],
    }),
    prepFitTier: "FITS_ALL",
    untaggedCustom: false,
    prepAdjustmentTips: [],
    prepMismatches: [],
    hasDislikedMember: false,
    dislikedByMembers: [],
    reasons: [{ code: "FAVORITE", text: "Món ruột của nhà" }],
    missingIngredientsToBuy: [],
    lastCookedDateHcm: null,
    score: 95,
    ...overrides,
  };
}
