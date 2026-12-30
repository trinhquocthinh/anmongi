import type {
  CheckInPlannedDishResponse,
  CheckInPreviewResponse,
  DefrostReminderDto,
  PantryLotDto,
  PlannedDishDto,
  PlannedDishQueueDto,
} from "@trinhquocthinh/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { createCheckInApi } from "../src/features/kitchen-checkin/infrastructure/checkInApi";
import { CheckInModal } from "../src/features/kitchen-checkin/presentation/components/CheckInModal";
import { KitchenTodayPage } from "../src/features/kitchen-today/presentation/pages/KitchenTodayPage";
import type { RouteNotice } from "../src/shared/utils/routeNotice";
import {
  createHttpClient,
  type HttpRequestFn,
} from "../src/shared/api/httpClient";
import {
  jsonResponse,
  LOT_ID_1,
  makeDefrostReminder,
  makeErrorJson,
  makePlannedDish,
  makeQueue,
  makeTestLot,
  PLANNED_ID_1,
  TEST_REQUEST_ID,
} from "./kitchenTodayTestHelpers";

export {
  jsonResponse,
  LOT_ID_1,
  makeDefrostReminder,
  makeErrorJson,
  makePlannedDish,
  makeQueue,
  makeTestLot,
  PLANNED_ID_1,
  TEST_REQUEST_ID,
};

export const LOT_ID_2 = "55555555-5555-4555-8555-555555555502";
export const LOT_ID_3 = "55555555-5555-4555-8555-555555555503";
export const COOK_LOG_ID = "66666666-6666-4666-8666-666666666601";
export const HOUSEHOLD_ID = "77777777-7777-4777-8777-777777777701";
export const ACCOUNT_ID = "88888888-8888-4888-8888-888888888801";

export function makeCheckInPreview(
  overrides: {
    plannedDish?: Partial<PlannedDishDto>;
    lots?: PantryLotDto[];
  } = {},
): CheckInPreviewResponse {
  const defaultLots = [
    makeTestLot({
      id: LOT_ID_1,
      label: "Cá lóc",
      storageZone: "CHILLER",
      lotSize: "SINGLE_MEAL",
    }),
    makeTestLot({
      id: LOT_ID_2,
      label: "Hành lá",
      storageZone: "PANTRY_AMBIENT",
      lotSize: "MULTI_MEAL",
    }),
  ];
  const lots = overrides.lots ?? defaultLots;
  return {
    plannedDish: makePlannedDish(overrides.plannedDish),
    matchedOpenLots: lots.map((lot) => ({
      lot,
      defaultAction: "REMAINING" as const,
    })),
  };
}

export function makeCheckInResponse(
  overrides: {
    plannedDish?: PlannedDishDto;
    closedLotIds?: string[];
    remainingLotIds?: string[];
    openDefrostReminder?: DefrostReminderDto | null;
  } = {},
): CheckInPlannedDishResponse {
  const dish = overrides.plannedDish ?? makePlannedDish();
  return {
    cookLog: {
      id: COOK_LOG_ID,
      householdId: HOUSEHOLD_ID,
      plannedDishId: dish.id,
      dishId: dish.dishId,
      dishSnapshot: dish.dishSnapshot,
      cookedDateHcm: "2026-12-26",
      createdByAccountId: ACCOUNT_ID,
      createdAt: "2026-12-26T12:00:00Z",
    },
    closedLotIds: overrides.closedLotIds ?? [],
    remainingLotIds: overrides.remainingLotIds ?? [LOT_ID_1, LOT_ID_2],
    openDefrostReminder: overrides.openDefrostReminder ?? null,
  };
}

export interface CheckInFetchHandlers {
  onPreview?: (url: string) => Promise<Response> | Response;
  onSubmit?: (
    url: string,
    body: Record<string, unknown>,
  ) => Promise<Response> | Response;
  onReminder?: () => Promise<Response> | Response;
  onQueue?: () => Promise<Response> | Response;
  onUseSoon?: () => Promise<Response> | Response;
}

export function createCheckInFetchMock(
  handlers: CheckInFetchHandlers = {},
): typeof fetch {
  const defaultPreview = makeCheckInPreview();
  const defaultQueue: PlannedDishQueueDto = makeQueue();

  return async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();
    if (url.endsWith("/check-in-preview")) {
      return handlers.onPreview
        ? handlers.onPreview(url)
        : jsonResponse(200, defaultPreview);
    }
    if (url.endsWith("/check-in") && init?.method === "POST") {
      const body = JSON.parse(String(init.body)) as Record<string, unknown>;
      return handlers.onSubmit
        ? handlers.onSubmit(url, body)
        : jsonResponse(201, makeCheckInResponse());
    }
    if (url === "/api/v1/kitchen/defrost-reminder") {
      return handlers.onReminder
        ? handlers.onReminder()
        : jsonResponse(200, { reminder: null });
    }
    if (url === "/api/v1/kitchen/planned-dishes") {
      return handlers.onQueue
        ? handlers.onQueue()
        : jsonResponse(200, defaultQueue);
    }
    if (url === "/api/v1/kitchen/use-soon") {
      return handlers.onUseSoon
        ? handlers.onUseSoon()
        : jsonResponse(200, { items: [], overflowCount: 0 });
    }
    if (url.startsWith("/api/v1/kitchen/suggestions")) {
      return jsonResponse(200, {
        items: [],
        hiddenDislikedCount: 0,
        disclaimerText: "",
      });
    }
    throw new Error(`Unexpected fetch URL in check-in test: ${url}`);
  };
}

function CheckInHost({
  request,
  plannedDishId,
  isReadOnly,
}: {
  request: HttpRequestFn;
  plannedDishId: string;
  isReadOnly: boolean;
}) {
  const [open, setOpen] = useState(true);
  const [notice, setNotice] = useState<RouteNotice | null>(null);
  const api = useMemo(() => createCheckInApi(request), [request]);
  return (
    <>
      {notice ? (
        <p role={notice.tone === "error" ? "alert" : "status"}>{notice.text}</p>
      ) : null}
      <CheckInModal
        plannedDishId={open ? plannedDishId : null}
        api={api}
        isReadOnly={isReadOnly}
        onClose={() => setOpen(false)}
        onComplete={setNotice}
      />
    </>
  );
}

export function renderCheckInFlow(
  fetchMock: typeof fetch,
  options: {
    plannedDishId?: string;
    isReadOnly?: boolean;
    queryClient?: QueryClient;
    todayPage?: boolean;
  } = {},
) {
  const queryClient =
    options.queryClient ??
    new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
  const request = createHttpClient({ fetch: fetchMock });
  const isReadOnly = options.isReadOnly ?? false;
  const router = createMemoryRouter(
    [
      {
        path: "/today-host",
        element: options.todayPage ? (
          <KitchenTodayPage request={request} isReadOnly={isReadOnly} />
        ) : (
          <CheckInHost
            request={request}
            plannedDishId={options.plannedDishId ?? PLANNED_ID_1}
            isReadOnly={isReadOnly}
          />
        ),
      },
      { path: "/pantry", element: <p>Trang Tủ lạnh</p> },
    ],
    { initialEntries: ["/today-host"] },
  );
  const view = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...view, router, queryClient };
}
