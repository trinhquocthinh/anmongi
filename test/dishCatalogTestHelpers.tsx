import type { DishDto } from "@trinhquocthinh/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { DishCatalogPage } from "../src/features/dish-catalog/presentation/pages/DishCatalogPage";
import { createHttpClient } from "../src/shared/api/httpClient";

export const TEST_HOUSEHOLD_A = "99999999-9999-4999-8999-999999999991";
export const TEST_HOUSEHOLD_B = "99999999-9999-4999-8999-999999999992";

export function jsonRes(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export function makeCatalogDish(overrides: Partial<DishDto> = {}): DishDto {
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
    isFavorite: false,
    ...overrides,
  };
}

export function makeProfileBody(
  overrides: {
    householdId?: string;
    region?: "SOUTH" | "NORTH" | "CENTRAL" | "MIXED";
    defaultServings?: number;
    favoriteDishIds?: string[];
  } = {},
) {
  return {
    profile: {
      householdId: overrides.householdId ?? TEST_HOUSEHOLD_A,
      region: overrides.region ?? "SOUTH",
      defaultServings: overrides.defaultServings ?? 3,
      queueVersion: 1,
      updatedAt: "2026-12-25T10:00:00Z",
    },
    favoriteDishIds: overrides.favoriteDishIds ?? [],
  };
}

export function renderDishCatalogPage(
  fetchMock: typeof fetch,
  options: { isReadOnly?: boolean } = {},
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const request = createHttpClient({ fetch: fetchMock });
  const router = createMemoryRouter(
    [
      {
        path: "/dishes",
        element: (
          <DishCatalogPage
            request={request}
            isReadOnly={options.isReadOnly ?? false}
          />
        ),
      },
    ],
    { initialEntries: ["/dishes"] },
  );
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { router, queryClient };
}
