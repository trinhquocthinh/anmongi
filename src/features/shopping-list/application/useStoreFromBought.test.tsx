import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { describe, expect, it, vi } from "vitest";
import {
  makeShoppingApiError,
  makeShoppingNetworkError,
} from "../../../../test/shoppingListTestHelpers";
import { DEFROST_REMINDER_QUERY_KEY } from "../../../shared/constants/defrostReminderQueryKey";
import {
  PANTRY_LOTS_QUERY_KEY,
  PANTRY_USE_SOON_QUERY_KEY,
} from "../../pantry-lots/application/pantryLotsPort";
import type { StoreBoughtDraftRow } from "../domain/storeBoughtDraft";
import {
  SHOPPING_LIST_QUERY_KEY,
  type ShoppingListApi,
} from "./shoppingListPort";
import { useStoreFromBought } from "./useStoreFromBought";

const ITEM_ID = "33333333-3333-4333-8333-333333333333";

const DRAFT_ROWS: StoreBoughtDraftRow[] = [
  {
    supplyNeedId: ITEM_ID,
    label: "Thịt heo",
    isStorableCategory: true,
    selected: true,
    defaultCategoryCode: "RAW_MEAT_SEAFOOD",
    defaultStorageZone: "CHILLER",
    defaultLotSize: "SINGLE_MEAL",
    categoryCode: "RAW_MEAT_SEAFOOD",
    storageZone: "CHILLER",
    lotSize: "SINGLE_MEAL",
  },
];

function setup(
  storeFromBought: ShoppingListApi["storeFromBought"],
  isReadOnly = false,
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");
  const api: ShoppingListApi = {
    getShoppingList: vi.fn(),
    addShoppingItem: vi.fn(),
    markShoppingItemBought: vi.fn(),
    deleteShoppingItem: vi.fn(),
    storeFromBought,
  };
  function wrapper({ children }: PropsWithChildren) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  }
  return {
    ...renderHook(() => useStoreFromBought(api, { isReadOnly }), { wrapper }),
    invalidate,
  };
}

describe("useStoreFromBought", () => {
  it("giữ nguyên clientCommandId khi thử lại sau lỗi mạng và làm mới đủ 4 query key", async () => {
    const response = { createdLots: [], openDefrostReminder: null };
    const storeFromBought = vi
      .fn<ShoppingListApi["storeFromBought"]>()
      .mockRejectedValueOnce(makeShoppingNetworkError("offline"))
      .mockResolvedValueOnce(response);
    const { result, invalidate } = setup(storeFromBought);

    await act(async () => {
      expect(await result.current.submitStoreFromBought(DRAFT_ROWS)).toBeNull();
    });
    expect(result.current.errorMessage).toBeTruthy();

    await act(async () => {
      expect(await result.current.submitStoreFromBought(DRAFT_ROWS)).toEqual(
        response,
      );
    });

    expect(storeFromBought).toHaveBeenCalledTimes(2);
    expect(storeFromBought.mock.calls[0]?.[0].clientCommandId).toBe(
      storeFromBought.mock.calls[1]?.[0].clientCommandId,
    );
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: SHOPPING_LIST_QUERY_KEY,
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: PANTRY_LOTS_QUERY_KEY,
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: PANTRY_USE_SOON_QUERY_KEY,
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: DEFROST_REMINDER_QUERY_KEY,
    });
  });

  it("map lỗi 409 ERR_BOUGHT_ITEM_ALREADY_STORED và không gửi khi chưa chọn nhóm", async () => {
    const storeFromBought = vi
      .fn<ShoppingListApi["storeFromBought"]>()
      .mockRejectedValueOnce(
        makeShoppingApiError({
          status: 409,
          code: "ERR_BOUGHT_ITEM_ALREADY_STORED",
          message: "already stored",
          requestId: null,
          hasServerMessage: true,
        }),
      );
    const { result } = setup(storeFromBought);

    await act(async () => {
      expect(
        await result.current.submitStoreFromBought([
          { ...DRAFT_ROWS[0]!, isStorableCategory: false, categoryCode: null },
        ]),
      ).toBeNull();
    });
    expect(storeFromBought).not.toHaveBeenCalled();

    await act(async () => {
      expect(await result.current.submitStoreFromBought(DRAFT_ROWS)).toBeNull();
    });
    expect(result.current.errorMessage).toBe(
      "Mục đã mua này đã được cất vào Tủ lạnh trước đó.",
    );
  });
  it("không gửi yêu cầu cất khi chỉ đọc", async () => {
    const store = vi.fn();
    const { result } = setup(store, true);
    await act(async () => {
      expect(await result.current.submitStoreFromBought(DRAFT_ROWS)).toBeNull();
    });
    expect(store).not.toHaveBeenCalled();
  });

  it("sinh lại mã bị từ chối và sinh mã mới khi nội dung cất thay đổi", async () => {
    const store = vi
      .fn<ShoppingListApi["storeFromBought"]>()
      .mockRejectedValueOnce(
        makeShoppingApiError({
          status: 422,
          code: "ERR_COMMAND_EXPIRED",
          message: "expired",
          requestId: null,
          hasServerMessage: true,
        }),
      )
      .mockRejectedValue(makeShoppingNetworkError("offline"));
    const { result } = setup(store);
    await act(async () => {
      await result.current.submitStoreFromBought(DRAFT_ROWS);
    });
    await act(async () => {
      await result.current.submitStoreFromBought(DRAFT_ROWS);
    });
    await act(async () => {
      await result.current.submitStoreFromBought([
        { ...DRAFT_ROWS[0]!, storageZone: "FREEZER" },
      ]);
    });
    expect(store.mock.calls[0]?.[0].clientCommandId).not.toBe(
      store.mock.calls[1]?.[0].clientCommandId,
    );
    expect(store.mock.calls[1]?.[0].clientCommandId).not.toBe(
      store.mock.calls[2]?.[0].clientCommandId,
    );
  });
});
