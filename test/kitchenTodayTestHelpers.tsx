import type {
  DefrostReminderDto,
  MarkDefrostDoneResponse,
  PlannedDishQueueDto,
  UseSoonViewDto,
} from "@trinhquocthinh/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { KitchenTodayPage } from "../src/features/kitchen-today/presentation/pages/KitchenTodayPage";
import { createHttpClient } from "../src/shared/api/httpClient";
import { makeTestLot } from "./pantryTestHelpers";
import {
  jsonResponse,
  makePlannedDish,
  makeQueue,
  PLANNED_ID_1,
  TEST_REQUEST_ID,
} from "./plannedDishesTestHelpers";

export {
  jsonResponse,
  makePlannedDish,
  makeQueue,
  makeTestLot,
  PLANNED_ID_1,
  TEST_REQUEST_ID,
};

export const REMINDER_ID_1 = "44444444-4444-4444-8444-444444444401";
export const LOT_ID_1 = "55555555-5555-4555-8555-555555555501";

export function makeDefrostReminder(
  overrides: Partial<DefrostReminderDto> = {},
): DefrostReminderDto {
  return {
    id: REMINDER_ID_1,
    plannedDishId: PLANNED_ID_1,
    plannedDishName: "Cá kho tộ",
    frozenIngredientLabels: ["Cá lóc"],
    frozenLotTokens: [{ lotId: LOT_ID_1, freezerGeneration: 1 }],
    status: "OPEN",
    updatedAt: "2026-12-25T08:00:00Z",
    ...overrides,
  };
}

export function makeMarkDefrostDoneResponse(
  reminder: DefrostReminderDto = makeDefrostReminder(),
): MarkDefrostDoneResponse {
  return {
    reminder: { ...reminder, status: "DONE" },
    updatedLots: [makeTestLot({ id: LOT_ID_1, storageZone: "CHILLER" })],
  };
}

export function todayEmptyResponse(url: string): Response | null {
  if (url === "/api/v1/kitchen/defrost-reminder") {
    return jsonResponse(200, { reminder: null });
  }
  if (url === "/api/v1/kitchen/planned-dishes") {
    return jsonResponse(200, makeQueue());
  }
  if (url === "/api/v1/kitchen/use-soon") {
    return jsonResponse(200, { items: [], overflowCount: 0 });
  }
  if (url === "/api/v1/kitchen/pantry-lots") {
    return jsonResponse(200, { lots: [] });
  }
  if (url.startsWith("/api/v1/kitchen/suggestions")) {
    return jsonResponse(200, {
      items: [],
      hiddenDislikedCount: 0,
      disclaimerText: "",
    });
  }
  return null;
}

export function makeErrorJson(
  status: number,
  code: string,
  message = "Lỗi thử nghiệm",
): Response {
  return jsonResponse(status, {
    error: { code, message, requestId: TEST_REQUEST_ID },
  });
}

export interface TodayFetchHandlers {
  onReminder?: () => Promise<Response> | Response;
  onMarkDone?: (
    url: string,
    body: Record<string, unknown>,
  ) => Promise<Response> | Response;
  onQueue?: () => Promise<Response> | Response;
  onUseSoon?: () => Promise<Response> | Response;
  onPantryLots?: () => Promise<Response> | Response;
  onSuggestions?: () => Promise<Response> | Response;
  onUnexpected?: (url: string) => Response;
}

export function createTodayFetchMock(
  handlers: TodayFetchHandlers = {},
): typeof fetch {
  const defaultQueue: PlannedDishQueueDto = makeQueue();
  const defaultUseSoon: UseSoonViewDto = { items: [], overflowCount: 0 };

  return async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();
    if (url === "/api/v1/kitchen/defrost-reminder") {
      return handlers.onReminder
        ? handlers.onReminder()
        : jsonResponse(200, { reminder: null });
    }
    if (
      url.startsWith("/api/v1/kitchen/defrost-reminders/") &&
      url.endsWith("/done") &&
      init?.method === "POST"
    ) {
      const body = JSON.parse(String(init.body)) as Record<string, unknown>;
      return handlers.onMarkDone
        ? handlers.onMarkDone(url, body)
        : jsonResponse(200, makeMarkDefrostDoneResponse());
    }
    if (url === "/api/v1/kitchen/planned-dishes") {
      return handlers.onQueue
        ? handlers.onQueue()
        : jsonResponse(200, defaultQueue);
    }
    if (url === "/api/v1/kitchen/use-soon") {
      return handlers.onUseSoon
        ? handlers.onUseSoon()
        : jsonResponse(200, defaultUseSoon);
    }
    if (url === "/api/v1/kitchen/pantry-lots") {
      return handlers.onPantryLots
        ? handlers.onPantryLots()
        : jsonResponse(200, { lots: [] });
    }
    if (url.startsWith("/api/v1/kitchen/suggestions")) {
      return handlers.onSuggestions
        ? handlers.onSuggestions()
        : jsonResponse(200, {
            items: [],
            hiddenDislikedCount: 0,
            disclaimerText: "",
          });
    }
    if (handlers.onUnexpected) {
      return handlers.onUnexpected(url);
    }
    throw new Error(`Unexpected fetch URL on /today: ${url}`);
  };
}

export function renderKitchenTodayPage(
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
        path: "/today",
        element: (
          <KitchenTodayPage
            request={request}
            isReadOnly={options.isReadOnly ?? false}
          />
        ),
      },
      { path: "/planned-dishes", element: <p>Trang Món sắp nấu</p> },
      { path: "/pantry", element: <p>Trang Bếp nhà</p> },
      { path: "/check-in/:plannedDishId", element: <p>Trang Check-in</p> },
    ],
    { initialEntries: ["/today"] },
  );
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { router, queryClient };
}
