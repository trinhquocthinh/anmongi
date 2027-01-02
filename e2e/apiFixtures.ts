import type {
  CheckInPreviewResponse,
  DefrostReminderResponse,
  DishListResponse,
  KitchenProfileResponse,
  KitchenStatusDto,
  MemberPreferenceDto,
  PantryLotListResponse,
  PlannedDishQueueDto,
  SuggestionResponse,
  SwapCandidatesResponse,
  UseSoonViewDto,
} from "@trinhquocthinh/contracts";
import {
  HOUSEHOLD_ID,
  LOT_ID_1,
  LOT_ID_2,
  LOT_ID_3,
  makeDish,
  makeLot,
  makePlannedDish,
  makeSuggestion,
  MEMBER_ID_1,
  MEMBER_ID_2,
  PLANNED_ID_1,
  PLANNED_ID_2,
  REMINDER_ID_1,
} from "./apiBaseFixtures";

export { PLANNED_ID_1 };

export function makeDefrostReminder(): DefrostReminderResponse {
  return {
    reminder: {
      id: REMINDER_ID_1,
      plannedDishId: PLANNED_ID_1,
      plannedDishName: "Cá kho tộ",
      frozenIngredientLabels: ["Cá lóc"],
      frozenLotTokens: [{ lotId: LOT_ID_2, freezerGeneration: 1 }],
      status: "OPEN",
      updatedAt: "2026-12-26T07:00:00Z",
    },
  };
}

export function makeStatus(hasKitchenProfile: boolean): KitchenStatusDto {
  return {
    hasKitchenProfile,
    householdStatus: "ACTIVE",
    gateV1Level: 0,
    plannedDishCount: 2,
    openDefrostReminder: hasKitchenProfile
      ? makeDefrostReminder().reminder
      : null,
  };
}

export function makeProfile(
  hasKitchenProfile: boolean,
): KitchenProfileResponse {
  if (!hasKitchenProfile) return { profile: null, favoriteDishIds: [] };
  return {
    profile: {
      householdId: HOUSEHOLD_ID,
      region: "SOUTH",
      defaultServings: 3,
      queueVersion: 1,
      updatedAt: "2026-12-25T10:00:00Z",
    },
    favoriteDishIds: ["dish_seed_ca_kho"],
  };
}

export function makeMemberPreferences(): { members: MemberPreferenceDto[] } {
  return {
    members: [
      {
        memberId: MEMBER_ID_1,
        memberKind: "ACCOUNT",
        displayName: "Mẹ",
        prepTags: ["SOFT"],
        likedIngredientIds: ["ing_fish"],
        likedCookMethods: ["BRAISE"],
        dislikedIngredientIds: [],
        updatedAt: "2026-12-25T10:00:00Z",
      },
      {
        memberId: MEMBER_ID_2,
        memberKind: "NON_ACCOUNT",
        displayName: "Bé Bi",
        prepTags: ["NON_SPICY"],
        likedIngredientIds: ["ing_pork"],
        likedCookMethods: ["SOUP"],
        dislikedIngredientIds: [],
        updatedAt: null,
      },
    ],
  };
}

export function makeDishList(): DishListResponse {
  return {
    catalogVersion: "v1",
    mainSeedCount: 3,
    dishes: [
      makeDish(),
      makeDish({
        id: "dish_seed_canh_chua",
        name: "Canh chua cá lóc",
        role: "SIDE_SOUP_VEG",
        cookMethod: "SOUP",
        isFavorite: false,
      }),
      makeDish({
        id: "dish_seed_thit_kho",
        name: "Thịt kho trứng",
        mainIngredientIds: ["ing_pork"],
        isFavorite: false,
      }),
    ],
    ingredients: [
      { id: "ing_fish", name: "Cá lóc" },
      { id: "ing_pork", name: "Thịt ba chỉ" },
      { id: "ing_tomato", name: "Cà chua" },
    ],
  };
}

export function makePlannedQueue(): PlannedDishQueueDto {
  return {
    queueVersion: 2,
    items: [
      makePlannedDish(),
      makePlannedDish({
        id: PLANNED_ID_2,
        dishId: "dish_seed_canh_chua",
        dishSnapshot: {
          name: "Canh chua cá lóc",
          role: "SIDE_SOUP_VEG",
          mainIngredients: [
            {
              ingredientId: "ing_fish",
              label: "Cá lóc",
              aisle: "MEAT_SEAFOOD",
            },
          ],
          subIngredients: [],
        },
        sortOrder: 2,
      }),
    ],
    openDefrostReminder: makeDefrostReminder().reminder,
  };
}

// Đủ 4 món để dải "Cần dùng sớm" tràn ngang ở 360 px; món đầu trùng LOT_ID_1
export function makeUseSoon(): UseSoonViewDto {
  return {
    items: ["Thịt ba chỉ", "Cá lóc", "Tôm tươi", "Ức gà"].map((label, index) =>
      makeLot({ id: `${LOT_ID_1.slice(0, -1)}${index + 1}`, label }),
    ),
    overflowCount: 0,
  };
}

export function makeSuggestions(): SuggestionResponse {
  return {
    items: [
      makeSuggestion(),
      makeSuggestion({
        dish: makeDish({
          id: "dish_seed_dau_hu",
          name: "Đậu hũ sốt cà chua",
          mainIngredientIds: ["ing_tomato"],
          isFavorite: false,
        }),
        reasons: [{ code: "USE_SOON", text: "Dùng đồ cần dùng sớm trong tủ" }],
        score: 88,
      }),
    ],
    hiddenDislikedCount: 0,
    disclaimerText: "Mục 'không ăn' thể hiện sở thích ăn uống.",
  };
}

export function makeSwapCandidates(): SwapCandidatesResponse {
  return {
    items: [
      makeSuggestion({
        dish: makeDish({
          id: "dish_seed_ca_chien",
          name: "Cá chiên giòn",
          cookMethod: "FRY_PAN",
          isFavorite: false,
        }),
      }),
      makeSuggestion(),
    ],
    hiddenDislikedCount: 0,
  };
}

export function makePantryLots(): PantryLotListResponse {
  return {
    lots: [
      makeLot({
        id: LOT_ID_1,
        label: "Thịt ba chỉ",
        derivedStatus: "USE_SOON",
      }),
      makeLot({
        id: LOT_ID_2,
        ingredientId: "ing_fish",
        label: "Cá lóc",
        storageZone: "FREEZER",
        freezerGeneration: 1,
        derivedStatus: "STORED",
      }),
      makeLot({
        id: LOT_ID_3,
        ingredientId: "ing_tomato",
        label: "Cà chua",
        categoryCode: "HARDY_VEG_FRUIT",
        storageZone: "PANTRY_AMBIENT",
        lotSize: "MULTI_MEAL",
        derivedStatus: "STORED",
      }),
    ],
  };
}

export function makeCheckInPreview(): CheckInPreviewResponse {
  return {
    plannedDish: makePlannedDish(),
    matchedOpenLots: [
      {
        lot: makeLot({
          id: LOT_ID_2,
          ingredientId: "ing_fish",
          label: "Cá lóc",
          storageZone: "CHILLER",
          derivedStatus: "STORED",
        }),
        defaultAction: "REMAINING",
      },
      {
        lot: makeLot({
          id: LOT_ID_3,
          ingredientId: "ing_tomato",
          label: "Cà chua",
          storageZone: "PANTRY_AMBIENT",
          lotSize: "MULTI_MEAL",
          derivedStatus: "STORED",
        }),
        defaultAction: "REMAINING",
      },
    ],
  };
}
