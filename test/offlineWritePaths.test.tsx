import { QueryClient } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { PLANNED_DISHES_QUERY_KEY } from "../src/features/planned-dishes/application/plannedDishesPort";
import {
  createCheckInFetchMock,
  makeQueue,
  makePlannedDish,
  renderCheckInFlow,
} from "./checkInTestHelpers";
import "fake-indexeddb/auto";
import { signIn } from "./offlineQueueTestHelpers";
import { clearPageIdentity } from "../src/shared/offline/identity";
import { act, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createHttpClient } from "../src/shared/api/httpClient";
import { createUuidV7 } from "../src/shared/utils/ids/createUuidV7";
import {
  clearAccountRecords,
  listRecords,
} from "../src/shared/offline/indexedDbQueue";
import { createShoppingListApi } from "../src/features/shopping-list/infrastructure/shoppingListApi";
import { createPlannedDishesApi } from "../src/features/planned-dishes/infrastructure/plannedDishesApi";
import { createCheckInApi } from "../src/features/kitchen-checkin/infrastructure/checkInApi";
import { renderShopping, emptyShopping, item } from "./shoppingUiTestHelpers";
import { overlayShoppingQueue } from "../src/features/shopping-list/presentation/pages/ShoppingListPage/shoppingOverlay";

const accountId = "11111111-1111-4111-8111-111111111111";
const itemId = item().id;

beforeEach(async () => {
  await clearAccountRecords(accountId);
  await signIn();
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
});
afterEach(async () => {
  await act(async () => clearAccountRecords(accountId));
  clearPageIdentity(accountId);
  vi.restoreAllMocks();
});

it("queues each direct write offline with exactly its REST body and the same command id", async () => {
  const fetch = vi.fn<typeof globalThis.fetch>();
  const request = createHttpClient({ fetch });
  const shopping = createShoppingListApi(request);
  const planned = createPlannedDishesApi(request);
  const checkIn = createCheckInApi(request);
  const ids = Array.from({ length: 5 }, () => createUuidV7());
  const add = await shopping.addShoppingItem({
    clientCommandId: ids[0]!,
    label: "Rau",
    sourceKind: "MANUAL",
    aisle: "VEG_HERB",
  });
  const bought = await shopping.markShoppingItemBought(itemId, {
    clientCommandId: ids[1]!,
  });
  const store = await shopping.storeFromBought({
    clientCommandId: ids[2]!,
    items: [{ supplyNeedId: itemId, storageZoneOverride: "CHILLER" }],
  });
  const swap = await planned.swapPlannedDish(itemId, {
    clientCommandId: ids[3]!,
    expectedVersion: 2,
    replacementDishId: "dish_seed_ga",
  });
  const cooked = await checkIn.submitCheckIn(itemId, {
    clientCommandId: ids[4]!,
    expectedVersion: 2,
    usedUpLotIds: [],
  });
  expect([add, bought, store, swap, cooked]).toEqual(
    Array.from({ length: 5 }, () => ({ savedLocally: true })),
  );
  expect(fetch).not.toHaveBeenCalled();
  const records = await listRecords(accountId);
  expect(records.map((r) => r.command.clientCommandId).sort()).toEqual(
    [...ids].sort(),
  );
  expect(
    records.find((r) => r.command.type === "PLANNED_DISH_CHECK_IN")?.command
      .payload,
  ).toEqual({ plannedDishId: itemId, expectedVersion: 2, usedUpLotIds: [] });
  expect(
    records.find((r) => r.command.type === "SHOPPING_ITEM_ADD")?.command
      .payload,
  ).not.toHaveProperty("clientCommandId");
});

it("renders an offline-added item immediately with a disabled checkbox and Chờ gửi badge", async () => {
  const api = createShoppingListApi(createHttpClient({ fetch: vi.fn() }));
  await api.addShoppingItem({
    clientCommandId: createUuidV7(),
    label: "Rau trên máy",
    sourceKind: "MANUAL",
  });
  renderShopping({ isOnline: false, data: emptyShopping });
  expect(await screen.findByText("Rau trên máy")).toBeInTheDocument();
  expect(screen.getByText("Chờ gửi")).toBeInTheDocument();
  expect(
    screen.getByRole("checkbox", { name: "Đã mua Rau trên máy" }),
  ).toBeDisabled();
});

it("overlays queued bought and stored items without changing cached server data", async () => {
  const api = createShoppingListApi(createHttpClient({ fetch: vi.fn() }));
  await api.markShoppingItemBought(itemId, { clientCommandId: createUuidV7() });
  await api.storeFromBought({
    clientCommandId: createUuidV7(),
    items: [{ supplyNeedId: itemId }],
  });
  const source = {
    toBuy: {
      MEAT_SEAFOOD: [item()],
      VEG_HERB: [],
      CHILLED_EGG_TOFU: [],
      DRY_SEASONING: [],
      OTHER: [],
    },
    inStockCheck: {
      MEAT_SEAFOOD: [],
      VEG_HERB: [],
      CHILLED_EGG_TOFU: [],
      DRY_SEASONING: [],
      OTHER: [],
    },
    boughtPendingStore: [],
  };
  const overlay = overlayShoppingQueue(source, await listRecords(accountId));
  expect(source.toBuy.MEAT_SEAFOOD).toHaveLength(1);
  expect(overlay.data.toBuy.MEAT_SEAFOOD).toHaveLength(0);
  expect(overlay.data.boughtPendingStore[0]?.storedLotId).toBeTruthy();
  expect(overlay.pendingIds.has(itemId)).toBe(true);
});

it("allows confirming offline check-in without a preview, queues no used-up lots and keeps the dish visible", async () => {
  const user = userEvent.setup();
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const dish = makePlannedDish();
  client.setQueryData(PLANNED_DISHES_QUERY_KEY, makeQueue({ items: [dish] }));
  renderCheckInFlow(
    createCheckInFetchMock({
      onPreview: () => Promise.reject(new TypeError("offline")),
    }),
    { queryClient: client },
  );
  await user.click(await screen.findByRole("button", { name: "Xong" }));
  expect(
    await screen.findByText("Đã lưu trên máy · Chờ gửi"),
  ).toBeInTheDocument();
  const records = await listRecords(accountId);
  expect(records[0]?.command).toMatchObject({
    type: "PLANNED_DISH_CHECK_IN",
    payload: {
      plannedDishId: dish.id,
      expectedVersion: dish.version,
      usedUpLotIds: [],
    },
  });
  expect(client.getQueryData(PLANNED_DISHES_QUERY_KEY)).toMatchObject({
    items: [{ id: dish.id }],
  });
});
