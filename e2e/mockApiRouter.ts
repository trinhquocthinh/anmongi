import { handleApi } from "../dev/api";
import { createState, type MockState } from "../dev/state";
import { errorResult } from "../dev/errors";
import {
  createPantryLotBatchSchema,
  shelfLifeCategoryCodeSchema,
  storageZoneSchema,
} from "@trinhquocthinh/contracts";
import { computePreviewReviewDate } from "../src/features/pantry-lots/domain/pantryDates";
import { pantryProducts } from "../src/features/pantry-lots/domain/pantryVocabulary";
import { expect, type Page, type Route } from "@playwright/test";
import {
  makeCheckInPreview,
  makeDefrostReminder,
  makeDishList,
  makeMemberPreferences,
  makePantryLots,
  makePlannedQueue,
  makeProfile,
  makeStatus,
  makeSuggestions,
  makeSwapCandidates,
  makeUseSoon,
  PLANNED_ID_1,
} from "./apiFixtures";

export interface NetworkAndErrorGuard {
  assertClean: (contextLabel: string) => void;
}

const APP_ORIGIN = "http://localhost:4175";

function resolveApiFixture(
  method: string,
  pathname: string,
  hasKitchenProfile: boolean,
): unknown | undefined {
  if (method !== "GET") return undefined;

  const exactMap: Record<string, () => unknown> = {
    "/api/v1/kitchen/status": () => makeStatus(hasKitchenProfile),
    "/api/v1/kitchen/profile": () => makeProfile(hasKitchenProfile),
    "/api/v1/kitchen/member-preferences": makeMemberPreferences,
    "/api/v1/kitchen/dishes": makeDishList,
    "/api/v1/kitchen/defrost-reminder": makeDefrostReminder,
    "/api/v1/kitchen/planned-dishes": makePlannedQueue,
    "/api/v1/kitchen/use-soon": makeUseSoon,
    "/api/v1/kitchen/suggestions": makeSuggestions,
    "/api/v1/kitchen/pantry-lots": makePantryLots,
    ...Object.fromEntries(
      makePlannedQueue().items.map((dish) => [
        `/api/v1/kitchen/planned-dishes/${dish.id}/swap-candidates`,
        makeSwapCandidates,
      ]),
    ),
    [`/api/v1/kitchen/planned-dishes/${PLANNED_ID_1}/check-in-preview`]:
      makeCheckInPreview,
  };

  return exactMap[pathname]?.();
}

function batchFixture(body: unknown) {
  const input = createPantryLotBatchSchema.parse(body);
  return {
    createdLots: input.items.map((item) => ({
      ...makePantryLots().lots[0],
      label: item.label,
      categoryCode: shelfLifeCategoryCodeSchema.parse(item.categoryCode),
      storageZone: storageZoneSchema.parse(item.storageZone),
      lotSize: item.lotSize ?? "SINGLE_MEAL",
      packageExpiryDate: item.packageExpiryDate ?? null,
      id: crypto.randomUUID(),
      ingredientId:
        pantryProducts.find((p) => p.code === item.productCode)?.ingredientId ??
        null,
      originDate: "2027-05-10",
      reviewDate: computePreviewReviewDate({
        todayIso: "2027-05-10",
        categoryCode: shelfLifeCategoryCodeSchema.parse(item.categoryCode),
        storageZone: storageZoneSchema.parse(item.storageZone),
        packageExpiryDate: item.packageExpiryDate ?? null,
        product:
          pantryProducts.find((p) => p.code === item.productCode) ?? null,
      }),
    })),
    openDefrostReminder: null,
  };
}

async function handleInterceptedRoute(
  route: Route,
  hasKitchenProfile: boolean,
  externalRequests: string[],
  unexpectedApiRequests: string[],
  shoppingState: MockState,
): Promise<void> {
  const req = route.request();
  const url = new URL(req.url());

  if (url.origin !== APP_ORIGIN) {
    externalRequests.push(`${req.method()} ${url.href}`);
    await route.abort("blockedbyclient");
    return;
  }

  if (
    url.pathname === "/api/v1/me" ||
    url.pathname === "/api/v1/capture-commands" ||
    url.pathname.startsWith("/api/v1/kitchen/shopping-items") ||
    url.pathname === "/api/v1/kitchen/pantry-lots/store-from-bought"
  ) {
    try {
      const payload = handleApi(
        shoppingState,
        req.method(),
        url,
        req.postData() ? req.postDataJSON() : undefined,
        req.headers(),
      );
      await route.fulfill({ status: 200, json: payload });
    } catch (error) {
      const result = errorResult(error);
      await route.fulfill({ status: result.status, json: result.body });
    }
    return;
  }
  if (url.pathname.startsWith("/api/")) {
    const payload =
      req.method() === "POST" &&
      url.pathname === "/api/v1/kitchen/pantry-lots/batch"
        ? batchFixture(req.postDataJSON())
        : resolveApiFixture(req.method(), url.pathname, hasKitchenProfile);
    if (payload === undefined) {
      unexpectedApiRequests.push(
        `${req.method()} ${url.pathname}${url.search}`,
      );
      await route.abort("failed");
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(payload),
    });
    return;
  }

  await route.continue();
}

// Chặn mọi request ra ngoài origin, fail nếu gọi /api chưa khai báo hoặc có pageerror
export async function installStrictApiRoutes(
  page: Page,
  options: { hasKitchenProfile: boolean },
): Promise<NetworkAndErrorGuard> {
  const shoppingState = createState();
  const externalRequests: string[] = [];
  const unexpectedApiRequests: string[] = [];
  const pageErrors: string[] = [];

  page.on("pageerror", (error) => {
    pageErrors.push(error.message);
  });

  await page.route("**/*", (route) =>
    handleInterceptedRoute(
      route,
      options.hasKitchenProfile,
      externalRequests,
      unexpectedApiRequests,
      shoppingState,
    ),
  );

  return {
    assertClean: (contextLabel: string) => {
      expect(
        externalRequests,
        `[${contextLabel}] Phát hiện request ra ngoài origin`,
      ).toEqual([]);
      expect(
        unexpectedApiRequests,
        `[${contextLabel}] Phát hiện request /api chưa khai báo`,
      ).toEqual([]);
      expect(
        pageErrors,
        `[${contextLabel}] Phát hiện lỗi console pageerror`,
      ).toEqual([]);
    },
  };
}
