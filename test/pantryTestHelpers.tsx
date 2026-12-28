import {
  createPantryLotBatchSchema,
  shelfLifeCategoryCodeSchema,
  storageZoneSchema,
  type PantryLotDto,
} from "@trinhquocthinh/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { vi } from "vitest";
import { PantryPage } from "../src/features/pantry-lots/presentation/pages/PantryPage";
import { createPantryLotsApi } from "../src/features/pantry-lots/infrastructure/pantryLotsApi";
import { createHttpClient } from "../src/shared/api/httpClient";

export function jsonRes(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export function makeTestLot(
  overrides: Partial<PantryLotDto> = {},
): PantryLotDto {
  return {
    id: "01955555-5555-7555-8555-555555555551",
    ingredientId: "ing_pork",
    label: "Thịt ba chỉ",
    categoryCode: "RAW_MEAT_SEAFOOD",
    storageZone: "CHILLER",
    lotSize: "SINGLE_MEAL",
    freezerGeneration: 0,
    originDate: "2026-12-24",
    reviewDate: "2026-12-26",
    packageExpiryDate: null,
    derivedStatus: "STORED",
    sourceSupplyNeedId: null,
    createdAt: "2026-12-24T08:00:00Z",
    ...overrides,
  };
}

export function makeDishesResponse(
  ingredients: Array<{ id: string; name: string }> = [
    { id: "ing_pork", name: "Thịt heo" },
    { id: "ing_tomato", name: "Cà chua" },
  ],
) {
  return {
    catalogVersion: "v1",
    mainSeedCount: 0,
    dishes: [],
    ingredients,
  };
}

export function makePantryFetch(
  options: {
    onBatchPost?: (
      body: Record<string, unknown>,
    ) => Promise<Response> | Response;
    onPost?: (body: Record<string, unknown>) => Promise<Response> | Response;
    onDishes?: () => Promise<Response> | Response;
  } = {},
) {
  return vi.fn<typeof fetch>(async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();
    if (
      url === "/api/v1/kitchen/pantry-lots/batch" &&
      init?.method === "POST"
    ) {
      const body = createPantryLotBatchSchema.parse(
        JSON.parse(String(init.body)),
      );
      return options.onBatchPost
        ? options.onBatchPost(body)
        : jsonRes(200, {
            createdLots: body.items.map((item) =>
              makeTestLot({
                id: crypto.randomUUID(),
                label: item.label,
                categoryCode: shelfLifeCategoryCodeSchema.parse(
                  item.categoryCode,
                ),
                storageZone: storageZoneSchema.parse(item.storageZone),
                lotSize: item.lotSize ?? "SINGLE_MEAL",
                packageExpiryDate: item.packageExpiryDate ?? null,
              }),
            ),
            openDefrostReminder: null,
          });
    }
    if (url === "/api/v1/kitchen/pantry-lots" && init?.method === "POST") {
      const body = JSON.parse(String(init.body)) as Record<string, unknown>;
      return options.onPost
        ? options.onPost(body)
        : jsonRes(201, makeTestLot({ label: String(body.label) }));
    }
    if (url === "/api/v1/kitchen/pantry-lots") {
      return jsonRes(200, { lots: [makeTestLot()] });
    }
    if (url === "/api/v1/kitchen/use-soon") {
      return jsonRes(200, { items: [], overflowCount: 0 });
    }
    return options.onDishes
      ? options.onDishes()
      : jsonRes(200, makeDishesResponse());
  });
}

export function renderPantryPage(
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
        path: "/pantry",
        element: (
          <PantryPage
            request={request}
            isReadOnly={options.isReadOnly ?? false}
          />
        ),
      },
      { path: "/dishes", element: <p>Sổ món</p> },
    ],
    { initialEntries: ["/pantry"] },
  );
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { router, queryClient };
}

export function makePantryApi(fetchMock: typeof fetch) {
  return createPantryLotsApi(createHttpClient({ fetch: fetchMock }));
}
