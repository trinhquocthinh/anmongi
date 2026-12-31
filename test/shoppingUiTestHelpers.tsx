import { StrictMode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { vi } from "vitest";
import type { SupplyNeedDto } from "@trinhquocthinh/contracts";
import { ShoppingListPage } from "../src/features/shopping-list/presentation/pages/ShoppingListPage";
import { createHttpClient } from "../src/shared/api/httpClient";
import { makePlannedQueue, makeSwapCandidates } from "../e2e/apiFixtures";
export const item = (patch: Partial<SupplyNeedDto> = {}): SupplyNeedDto => ({
  id: "44444444-4444-4444-8444-444444444444",
  label: "Cá lóc",
  normalizedKey: "cá lóc",
  ingredientId: null,
  aisle: "MEAT_SEAFOOD",
  status: "OPEN",
  sourceRefs: [],
  totalServingsForMain: 3,
  pantryStockBadge: "NONE",
  hasUseSoonLot: false,
  storedLotId: null,
  isStorableCategory: true,
  defaultCategoryCode: "RAW_MEAT_SEAFOOD",
  defaultStorageZone: "CHILLER",
  defaultLotSize: "SINGLE_MEAL",
  ...patch,
});
interface UiShoppingData {
  toBuy: SupplyNeedDto[];
  inStockCheck: SupplyNeedDto[];
  boughtPendingStore: SupplyNeedDto[];
}
export const emptyShopping: UiShoppingData = {
  toBuy: [],
  inStockCheck: [],
  boughtPendingStore: [],
};
export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
export function renderShopping(
  options: {
    data?: UiShoppingData;
    isReadOnly?: boolean;
    isOnline?: boolean;
    url?: string;
    onWrite?: (
      path: string,
      body: Record<string, unknown>,
      init?: RequestInit,
    ) => Response | Promise<Response>;
    loadError?: boolean;
  } = {},
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const fetchMock = createShoppingFetch(options);
  const request = createHttpClient({ fetch: fetchMock });
  const router = createMemoryRouter(
    [
      {
        path: "/shopping-list",
        element: (
          <ShoppingListPage
            request={request}
            isReadOnly={options.isReadOnly ?? false}
            isOnline={options.isOnline ?? true}
          />
        ),
      },
    ],
    { initialEntries: [options.url ?? "/shopping-list"] },
  );
  const view = render(
    <StrictMode>
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </StrictMode>,
  );
  return { ...view, fetchMock, client, router };
}

function createShoppingFetch(
  options: NonNullable<Parameters<typeof renderShopping>[0]>,
) {
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const path = String(input);
    if (init?.method && init.method !== "GET")
      return (
        options.onWrite?.(path, JSON.parse(String(init.body ?? "{}")), init) ??
        json(item())
      );
    if (path.includes("swap-candidates")) return json(makeSwapCandidates());
    if (path.includes("planned-dishes")) return json(makePlannedQueue());
    if (options.loadError)
      return json(
        {
          error: {
            code: "ERR_UNAVAILABLE",
            message: "Chưa tải được danh sách.",
          },
        },
        503,
      );
    const data = options.data ?? emptyShopping;
    const group = (items: SupplyNeedDto[]) =>
      Object.fromEntries(
        [
          "MEAT_SEAFOOD",
          "VEG_HERB",
          "CHILLED_EGG_TOFU",
          "DRY_SEASONING",
          "OTHER",
        ].map((a) => [a, items.filter((i) => i.aisle === a)]),
      );
    return json({
      ...data,
      toBuy: group(data.toBuy),
      inStockCheck: group(data.inStockCheck),
    });
  });
  return fetchMock;
}
