import type {
  PlannedDishDto,
  PlannedDishQueueDto,
  SuggestionItemDto,
  SuggestionResponse,
} from "@trinhquocthinh/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { PlannedDishesPage } from "../src/features/planned-dishes/presentation/pages/PlannedDishesPage";
import { createHttpClient } from "../src/shared/api/httpClient";
import { jsonRes, makeCatalogDish } from "./dishCatalogTestHelpers";

export const jsonResponse = jsonRes;
export const makeDish = makeCatalogDish;

export const PLANNED_ID_1 = "11111111-1111-4111-8111-111111111101";
export const PLANNED_ID_2 = "11111111-1111-4111-8111-111111111102";
export const PLANNED_ID_3 = "11111111-1111-4111-8111-111111111103";
export const MEMBER_ID_A = "22222222-2222-4222-8222-222222222201";
export const MEMBER_ID_B = "22222222-2222-4222-8222-222222222202";
export const TEST_REQUEST_ID = "33333333-3333-4333-8333-333333333301";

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

export function makeQueue(
  overrides: Partial<PlannedDishQueueDto> = {},
): PlannedDishQueueDto {
  return {
    queueVersion: 1,
    items: [],
    openDefrostReminder: null,
    ...overrides,
  };
}

export function makeSuggestionItem(
  overrides: Partial<SuggestionItemDto> = {},
): SuggestionItemDto {
  return {
    dish: makeDish(),
    prepFitTier: "FITS_ALL",
    untaggedCustom: false,
    prepAdjustmentTips: [],
    prepMismatches: [],
    hasDislikedMember: false,
    dislikedByMembers: [],
    reasons: [{ code: "FAVORITE", text: "Món ruột của nhà" }],
    missingIngredientsToBuy: [],
    lastCookedDateHcm: null,
    score: 100,
    ...overrides,
  };
}

export function makeSuggestionResponse(
  overrides: Partial<SuggestionResponse> = {},
): SuggestionResponse {
  return {
    items: [],
    hiddenDislikedCount: 0,
    disclaimerText: "Server disclaimer should not be used",
    ...overrides,
  };
}

export function makeSevenPlannedDishes(): PlannedDishDto[] {
  return Array.from({ length: 7 }, (_, i) =>
    makePlannedDish({
      id: `11111111-1111-4111-8111-11111111110${i + 1}`,
      dishId: `dish_seed_${i + 1}`,
      dishSnapshot: {
        name: `Món số ${i + 1}`,
        role: "MAIN",
        mainIngredients: [
          { ingredientId: "ing_fish", label: "Cá lóc", aisle: "MEAT_SEAFOOD" },
        ],
        subIngredients: [],
      },
      sortOrder: i + 1,
    }),
  );
}

export function makeRect(top: number, height = 60): DOMRect {
  return {
    top,
    height,
    bottom: top + height,
    left: 0,
    right: 300,
    width: 300,
    x: 0,
    y: top,
    toJSON: () => ({}),
  };
}

export function renderPlannedDishesPage(
  fetchMock: typeof fetch,
  { isReadOnly = false }: { isReadOnly?: boolean } = {},
) {
  const client = createHttpClient({ fetch: fetchMock });
  const router = createMemoryRouter(
    [
      {
        path: "/planned-dishes",
        element: <PlannedDishesPage request={client} isReadOnly={isReadOnly} />,
      },
      { path: "/check-in/:plannedDishId", element: <div>Check-in tạm</div> },
    ],
    { initialEntries: ["/planned-dishes"] },
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { router, queryClient };
}
