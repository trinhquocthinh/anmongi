import type { SavedLocally } from "../../../shared/utils/offline/SavedLocally";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type {
  ShoppingListResponse,
  SupplyNeedDto,
} from "@trinhquocthinh/contracts";
import type { PropsWithChildren } from "react";
import { describe, expect, it, vi } from "vitest";
import {
  makeShoppingApiError,
  makeShoppingNetworkError,
} from "../../../../test/shoppingListTestHelpers";
import {
  SHOPPING_LIST_QUERY_KEY,
  type ShoppingListApi,
} from "./shoppingListPort";
import { useShoppingList } from "./useShoppingList";

const ITEM_ID = "22222222-2222-4222-8222-222222222222";

const MERGED_ITEM: SupplyNeedDto = {
  id: ITEM_ID,
  label: "Trứng gà",
  normalizedKey: "trứng gà",
  ingredientId: null,
  aisle: "CHILLED_EGG_TOFU",
  status: "OPEN",
  sourceRefs: [{ kind: "MANUAL" }],
  totalServingsForMain: null,
  pantryStockBadge: "NONE",
  hasUseSoonLot: false,
  storedLotId: null,
  isStorableCategory: true,
  defaultCategoryCode: "EGGS_DAIRY_CHILLED",
  defaultStorageZone: "CHILLER",
  defaultLotSize: "MULTI_MEAL",
};

const EMPTY_RESPONSE: ShoppingListResponse = {
  toBuy: {
    MEAT_SEAFOOD: [],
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

function makeApi(overrides: Partial<ShoppingListApi> = {}): ShoppingListApi {
  return {
    getShoppingList: vi.fn().mockResolvedValue(EMPTY_RESPONSE),
    addShoppingItem: vi.fn().mockResolvedValue(MERGED_ITEM),
    markShoppingItemBought: vi
      .fn()
      .mockResolvedValue({ ...MERGED_ITEM, status: "BOUGHT" }),
    deleteShoppingItem: vi.fn().mockResolvedValue(MERGED_ITEM),
    storeFromBought: vi
      .fn()
      .mockResolvedValue({ createdLots: [], openDefrostReminder: null }),
    ...overrides,
  };
}

function setup(api: ShoppingListApi, isReadOnly = false) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");
  function wrapper({ children }: PropsWithChildren) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  }
  return {
    ...renderHook(() => useShoppingList(api, { isReadOnly }), { wrapper }),
    invalidate,
  };
}

describe("useShoppingList", () => {
  it("tải danh sách và trả về dòng đã gộp khi thêm mục trùng", async () => {
    const api = makeApi();
    const { result, invalidate } = setup(api);

    await waitFor(() => expect(result.current.data).toEqual(EMPTY_RESPONSE));

    let added: SupplyNeedDto | SavedLocally | null = null;
    await act(async () => {
      added = await result.current.addItem({ label: "Trứng gà" });
    });

    expect(added).toEqual(MERGED_ITEM);
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: SHOPPING_LIST_QUERY_KEY,
    });
  });

  it("giữ nguyên clientCommandId khi thử lại thêm mục sau lỗi mạng, sinh mã mới nếu mã bị từ chối", async () => {
    const addShoppingItem = vi
      .fn<ShoppingListApi["addShoppingItem"]>()
      .mockRejectedValueOnce(makeShoppingNetworkError("offline"))
      .mockRejectedValueOnce(
        makeShoppingApiError({
          status: 409,
          code: "ERR_COMMAND_ID_CONFLICT",
          message: "conflict",
          requestId: null,
          hasServerMessage: true,
        }),
      )
      .mockResolvedValueOnce(MERGED_ITEM);
    const api = makeApi({ addShoppingItem });
    const { result } = setup(api);

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      expect(await result.current.addItem({ label: "Trứng gà" })).toBeNull();
    });
    expect(result.current.errorMessage).toBeTruthy();

    await act(async () => {
      expect(await result.current.addItem({ label: "Trứng gà" })).toBeNull();
    });
    await act(async () => {
      expect(await result.current.addItem({ label: "Trứng gà" })).toEqual(
        MERGED_ITEM,
      );
    });

    const cmd1 = addShoppingItem.mock.calls[0]?.[0].clientCommandId;
    const cmd2 = addShoppingItem.mock.calls[1]?.[0].clientCommandId;
    const cmd3 = addShoppingItem.mock.calls[2]?.[0].clientCommandId;
    expect(cmd1).toBe(cmd2);
    expect(cmd3).not.toBe(cmd2);
  });

  it("đánh dấu đã mua và xóa mục đều giữ commandId khi thử lại sau lỗi mạng", async () => {
    const markShoppingItemBought = vi
      .fn<ShoppingListApi["markShoppingItemBought"]>()
      .mockRejectedValueOnce(makeShoppingNetworkError("offline"))
      .mockResolvedValueOnce({ ...MERGED_ITEM, status: "BOUGHT" });
    const deleteShoppingItem = vi
      .fn<ShoppingListApi["deleteShoppingItem"]>()
      .mockRejectedValueOnce(makeShoppingNetworkError("offline"))
      .mockResolvedValueOnce(MERGED_ITEM);
    const api = makeApi({ markShoppingItemBought, deleteShoppingItem });
    const { result } = setup(api);

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      expect(await result.current.markBought(ITEM_ID)).toBeNull();
    });
    await act(async () => {
      const bought = await result.current.markBought(ITEM_ID);
      expect(bought).toMatchObject({ status: "BOUGHT" });
    });
    expect(markShoppingItemBought.mock.calls[0]?.[1].clientCommandId).toBe(
      markShoppingItemBought.mock.calls[1]?.[1].clientCommandId,
    );

    await act(async () => {
      expect(await result.current.deleteItem(ITEM_ID)).toBeNull();
    });
    await act(async () => {
      const deleted = await result.current.deleteItem(ITEM_ID);
      expect(deleted).toMatchObject({ id: ITEM_ID });
    });
    expect(deleteShoppingItem.mock.calls[0]?.[1]).toBe(
      deleteShoppingItem.mock.calls[1]?.[1],
    );
  });
  it("khóa mọi lệnh ghi khi chỉ đọc, nhưng vẫn tải được danh sách", async () => {
    const api = makeApi();
    const { result } = setup(api, true);
    await waitFor(() => expect(result.current.data).toEqual(EMPTY_RESPONSE));
    await act(async () => {
      expect(await result.current.addItem({ label: "Cá" })).toBeNull();
      expect(await result.current.markBought(ITEM_ID)).toBeNull();
      expect(await result.current.deleteItem(ITEM_ID)).toBeNull();
    });
    expect(api.addShoppingItem).not.toHaveBeenCalled();
    expect(api.markShoppingItemBought).not.toHaveBeenCalled();
    expect(api.deleteShoppingItem).not.toHaveBeenCalled();
  });

  it("không gửi nhãn rỗng hoặc quá dài; đổi nội dung sau lỗi mạng dùng command mới", async () => {
    const api = makeApi({
      addShoppingItem: vi
        .fn()
        .mockRejectedValue(makeShoppingNetworkError("offline")),
    });
    const { result } = setup(api);
    await act(async () => {
      await result.current.addItem({ label: "  \n\u200B" });
      await result.current.addItem({ label: "a".repeat(201) });
    });
    expect(api.addShoppingItem).not.toHaveBeenCalled();
    await act(async () => {
      await result.current.addItem({ label: "Cá" });
    });
    await act(async () => {
      await result.current.addItem({ label: "Rau" });
    });
    const add = vi.mocked(api.addShoppingItem);
    expect(add.mock.calls[0]?.[0].clientCommandId).not.toBe(
      add.mock.calls[1]?.[0].clientCommandId,
    );
  });
});
