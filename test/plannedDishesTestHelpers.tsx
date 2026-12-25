import type {
  PlannedDishDto,
  PlannedDishQueueDto,
  SuggestionItemDto,
  SuggestionResponse,
  SwapCandidatesResponse,
  SwapPlannedDishResponse,
} from "@trinhquocthinh/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import type userEvent from "@testing-library/user-event";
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

export function makeSwapCandidates(
  overrides: Partial<SwapCandidatesResponse> = {},
): SwapCandidatesResponse {
  return {
    items: [
      makeSuggestionItem({
        dish: makeDish({ id: "dish_seed_ca_chien", name: "Cá chiên giòn" }),
      }),
      makeSuggestionItem({
        dish: makeDish({ id: "dish_seed_thit_kho", name: "Thịt kho trứng" }),
      }),
    ],
    hiddenDislikedCount: 0,
    ...overrides,
  };
}

export function makeSwapResponse(
  replacementName = "Cá chiên giòn",
  replacementDishId = "dish_seed_ca_chien",
): SwapPlannedDishResponse {
  return {
    swappedOut: makePlannedDish({
      id: PLANNED_ID_1,
      status: "SWAPPED",
      sortOrder: null,
    }),
    replacement: makePlannedDish({
      id: PLANNED_ID_2,
      dishId: replacementDishId,
      dishSnapshot: {
        name: replacementName,
        role: "MAIN",
        mainIngredients: [],
        subIngredients: [],
      },
    }),
    openDefrostReminder: null,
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
  {
    isReadOnly = false,
    staleTime,
  }: { isReadOnly?: boolean; staleTime?: number } = {},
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
    defaultOptions: {
      queries: {
        retry: false,
        ...(staleTime !== undefined ? { staleTime } : {}),
      },
    },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { router, queryClient };
}

export async function openSwapAndPickDish(
  user: ReturnType<typeof userEvent.setup>,
  targetName = "Cá kho tộ",
  candidateRe: string | RegExp = "Cá chiên giòn",
) {
  await user.click(
    await screen.findByRole("button", { name: `Đổi món ${targetName}` }),
  );
  const dialog = await screen.findByRole("dialog");
  await user.click(
    await within(dialog).findByRole("button", { name: candidateRe }),
  );
  return dialog;
}

export function createSwapFetchMock(handlers: {
  onQueue?: () => Promise<Response> | Response;
  onCandidates?: (url: string) => Promise<Response> | Response;
  onSwap?: (body: Record<string, unknown>) => Promise<Response> | Response;
}): typeof fetch {
  const defaultQueue = makeQueue({
    items: [makePlannedDish({ id: PLANNED_ID_1 })],
  });
  return async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();
    if (url.includes("/swap-candidates")) {
      return handlers.onCandidates
        ? handlers.onCandidates(url)
        : jsonResponse(200, makeSwapCandidates());
    }
    if (url.endsWith("/swap") && init?.method === "POST") {
      const body = JSON.parse(String(init.body)) as Record<string, unknown>;
      return handlers.onSwap
        ? handlers.onSwap(body)
        : jsonResponse(200, makeSwapResponse());
    }
    if (url.startsWith("/api/v1/kitchen/planned-dishes")) {
      return handlers.onQueue
        ? handlers.onQueue()
        : jsonResponse(200, defaultQueue);
    }
    return jsonResponse(200, makeSuggestionResponse());
  };
}
